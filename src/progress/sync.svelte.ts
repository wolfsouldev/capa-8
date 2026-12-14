// Sincronización del progreso con la cuenta de GitHub (opcional).
//
// - Sin sesión, nada cambia: el progreso vive solo en este navegador.
// - Al entrar, se junta lo del navegador con lo de la cuenta (merge.ts) y queda igual en los dos.
// - Cada guardado se sube a los pocos segundos; el servidor fusiona y devuelve lo que tenga de
//   otros dispositivos, que se junta aquí. Al salir de la página se sube lo pendiente.
// - Al cerrar sesión se borra el progreso de este navegador (pensado para ordenadores compartidos):
//   queda en la cuenta.
// - La última cuenta conocida (con el avatar en miniatura) se recuerda en `capa8-cuenta-ui` para
//   pintarla al instante en cada página mientras se comprueba la sesión (sin parpadeo). Hasta
//   que esa comprobación termina no se sube nada.
import { store } from './store.svelte';
import { merge, same, sanitize } from './merge';
import { avatarAt } from '../card/data';

export interface Account {
  id: number;
  login: string;
  name: string | null;
  avatar: string | null;
}
export type SyncStatus = 'cargando' | 'off' | 'anon' | 'in';

const API = '/api/progreso/';
/** id de la cuenta dueña del progreso local (fuera del prefijo capa8: para no exportarla ni borrarla) */
const OWNER = 'capa8-cuenta';
const DELAY = 3000;
const RETRY = 30000;
/** caché para pintar la cuenta sin esperar a la red (la lee también un script en Base.astro) */
export const UI_CACHE = 'capa8-cuenta-ui';
interface UiCache {
  s: 'in' | 'anon';
  id?: number;
  login?: string;
  name?: string | null;
  av?: string | null;
  /** avatar de 72 px como data: URL */
  avd?: string | null;
}
function readUi(): UiCache | null {
  try {
    const c = JSON.parse(localStorage.getItem(UI_CACHE) || 'null');
    return c && (c.s === 'in' || c.s === 'anon') ? c : null;
  } catch {
    return null;
  }
}
function writeUi(c: UiCache | null) {
  try {
    if (c) localStorage.setItem(UI_CACHE, JSON.stringify(c));
    else localStorage.removeItem(UI_CACHE);
    const d = document.documentElement;
    if (c) d.dataset.acct = c.s;
    else delete d.dataset.acct;
  } catch {}
}

class Sync {
  status = $state<SyncStatus>('cargando');
  user = $state<Account | null>(null);
  busy = $state(false);
  error = $state('');
  /** última vez que la cuenta guardó cambios */
  at = $state<string | null>(null);
  /** avatar en miniatura guardado en el navegador (data: URL) */
  avatarData = $state<string | null>(null);

  #started = false;
  /** la sesión ya se comprobó con el servidor (antes no se sube nada) */
  #verified = false;
  #dirty = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** avatar para la cabecera: el guardado en el navegador o el de GitHub */
  get avatarSmall() {
    return this.avatarData ?? avatarAt(this.user?.avatar, 72);
  }

  start() {
    if (this.#started || typeof window === 'undefined') return;
    this.#started = true;
    store.init();
    store.onSave = () => this.schedule();
    const flush = () => this.#dirty && this.status === 'in' && this.push(true);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
    window.addEventListener('pagehide', flush);
    // pinta ya la última cuenta conocida; pull() la confirma o la corrige
    const c = readUi();
    if (c?.s === 'in' && c.id && c.login) {
      this.user = { id: c.id, login: c.login, name: c.name ?? null, avatar: c.av ?? null };
      this.avatarData = c.avd ?? null;
      this.status = 'in';
    } else if (c?.s === 'anon') this.status = 'anon';
    this.pull();
  }

  loginHref() {
    const next = typeof location === 'undefined' ? '/perfil/' : location.pathname + location.search;
    return `/api/auth/login/?next=${encodeURIComponent(next)}`;
  }

  async pull() {
    try {
      const r = await fetch(API, { credentials: 'same-origin', headers: { accept: 'application/json' } });
      // sitio servido sin API (p. ej. un dist/ estático): no se ofrece cuenta
      if (r.status === 503) return this.#offline();
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) {
        writeUi(null);
        return void (this.status = 'off');
      }
      const j = await r.json();
      if (!j.enabled) {
        writeUi(null);
        return void (this.status = 'off');
      }
      this.#verified = true;
      if (!j.user) {
        writeUi({ s: 'anon' });
        this.user = null;
        this.avatarData = null;
        this.status = 'anon';
        return;
      }

      const remote = sanitize(j.data);
      const owner = localStorage.getItem(OWNER);
      // si lo local es de otra cuenta (sesión caducada en un PC compartido), no se mezcla
      const local = owner && owner !== String(j.user.id) ? remote : merge(sanitize($state.snapshot(store.p)), remote);
      localStorage.setItem(OWNER, String(j.user.id));
      if (!same(local, sanitize($state.snapshot(store.p)))) store.replace(local);
      const prev = readUi();
      const avd = prev?.s === 'in' && prev.id === j.user.id && prev.av === j.user.avatar ? (prev.avd ?? null) : null;
      writeUi({ s: 'in', id: j.user.id, login: j.user.login, name: j.user.name, av: j.user.avatar, avd });
      this.user = j.user;
      this.avatarData = avd;
      this.at = j.updatedAt;
      this.status = 'in';
      if (!avd) this.#cacheAvatar(j.user);
      if (!same(local, remote) || this.#dirty) this.push();
    } catch {
      this.#offline();
    }
  }

  /** sin conexión o servidor caído: si ya había una cuenta en pantalla se mantiene y se reintenta */
  #offline() {
    if (this.status === 'in' || this.status === 'anon') {
      setTimeout(() => this.pull(), RETRY);
      return;
    }
    this.status = 'off';
  }

  /** guarda el avatar pequeño como data: URL para pintarlo al instante en la siguiente página */
  async #cacheAvatar(u: Account) {
    const src = avatarAt(u.avatar, 72);
    if (!src) return;
    try {
      const b = await (await fetch(src)).blob();
      if (b.size > 40_000 || !/^image\/(png|jpeg|webp|gif)$/.test(b.type)) return;
      const d = await new Promise<string>((ok, ko) => {
        const fr = new FileReader();
        fr.onload = () => ok(String(fr.result));
        fr.onerror = ko;
        fr.readAsDataURL(b);
      });
      const c = readUi();
      if (c?.s === 'in' && c.id === u.id) writeUi({ ...c, avd: d });
      if (this.user?.id === u.id) this.avatarData = d;
    } catch {}
  }

  schedule(ms = DELAY) {
    if (this.status !== 'in') return;
    this.#dirty = true;
    if (!this.#verified) return; // se sube en cuanto pull() confirme la sesión
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.push(), ms);
  }

  /** sube el progreso; true si quedó guardado en la cuenta */
  async push(keepalive = false): Promise<boolean> {
    if (this.status !== 'in') return false;
    clearTimeout(this.#timer);
    this.#dirty = false;
    this.busy = true;
    try {
      const r = await fetch(API, {
        method: 'PUT',
        credentials: 'same-origin',
        keepalive,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ data: $state.snapshot(store.p) }),
      });
      if (r.status === 401) {
        writeUi({ s: 'anon' });
        this.status = 'anon';
        this.user = null;
        this.avatarData = null;
        return false;
      }
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      // lo que llegue de otros dispositivos se junta con lo que haya ahora mismo aquí
      const cur = sanitize($state.snapshot(store.p));
      const m = merge(cur, sanitize(j.data));
      if (!same(m, cur)) store.replace(m);
      this.at = j.updatedAt;
      this.error = '';
      return true;
    } catch {
      this.error = 'No se pudo guardar en tu cuenta. Se reintentará.';
      this.schedule(RETRY);
      return false;
    } finally {
      this.busy = false;
    }
  }

  /** cierra sesión y deja este navegador limpio; no hace nada si no se pudo guardar antes */
  async logout(): Promise<boolean> {
    if (this.status === 'in' && !(await this.push())) {
      this.error = 'No se pudo guardar tu progreso en la cuenta; revisa la conexión antes de cerrar sesión.';
      return false;
    }
    try {
      await fetch('/api/auth/logout/', { method: 'POST', credentials: 'same-origin' });
    } catch {}
    clearTimeout(this.#timer);
    this.#dirty = false;
    this.user = null;
    this.avatarData = null;
    this.status = 'anon';
    this.error = '';
    localStorage.removeItem(OWNER);
    writeUi({ s: 'anon' });
    store.wipe();
    return true;
  }

  /** «Borrar todo»: este navegador y, con sesión, también la cuenta */
  async wipe(): Promise<boolean> {
    clearTimeout(this.#timer);
    this.#dirty = false;
    store.wipe();
    if (this.status !== 'in') return true;
    try {
      const r = await fetch(API, { method: 'DELETE', credentials: 'same-origin' });
      if (!r.ok) throw new Error(String(r.status));
      this.at = null;
      return true;
    } catch {
      this.error = 'Se borró este navegador, pero no la copia de tu cuenta. Inténtalo de nuevo.';
      return false;
    }
  }
}

export const sync = new Sync();
