// Personalización de la credencial. Vive en localStorage (`capa8:tarjeta`, así entra en
// exportar/importar y se borra al cerrar sesión) y, con sesión, también en la cuenta, que es
// lo que enseña la página pública /tarjeta/<usuario>/.
import { cleanSettings, defaultSettings, MAX_NAME, MAX_TITLE, type CardSettings } from './data';

const KEY = 'capa8:tarjeta';
const API = '/api/tarjeta/';

class CardStore {
  s = $state<CardSettings>(defaultSettings());
  /** ¿la tarjeta tiene enlace público? */
  pub = $state(false);
  url = $state<string | null>(null);
  /** alta de la cuenta (para «Desde …») */
  since = $state<string | null>(null);
  busy = $state(false);
  error = $state('');

  #attached = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** lee lo guardado en este navegador */
  load() {
    if (typeof localStorage === 'undefined') return;
    try {
      this.s = cleanSettings(JSON.parse(localStorage.getItem(KEY) || 'null'));
    } catch {
      this.s = defaultSettings();
    }
  }
  #saveLocal() {
    try {
      localStorage.setItem(KEY, JSON.stringify($state.snapshot(this.s)));
    } catch {}
  }

  /** cambia opciones; el texto se guarda tal cual se escribe (se limpia al mostrarlo y en el servidor) */
  set(patch: Partial<CardSettings>) {
    const next = { ...$state.snapshot(this.s), ...patch };
    next.name = next.name.slice(0, MAX_NAME);
    next.title = next.title.slice(0, MAX_TITLE);
    this.s = next;
    this.#saveLocal();
    if (this.#attached) {
      clearTimeout(this.#timer);
      this.#timer = setTimeout(() => this.#put({ settings: $state.snapshot(this.s) }), 1200);
    }
  }

  /** con sesión: trae la tarjeta de la cuenta (o sube la local si la cuenta aún no tiene) */
  async attach() {
    if (this.#attached) return;
    this.#attached = true;
    try {
      const r = await fetch(API, { credentials: 'same-origin', headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      this.pub = !!j.public;
      this.url = j.url ?? null;
      this.since = j.since ?? null;
      if (j.settings) {
        this.s = cleanSettings(j.settings);
        this.#saveLocal();
      } else await this.#put({ settings: $state.snapshot(this.s) });
    } catch {
      this.#attached = false;
    }
  }
  /** sin sesión (o tras cerrarla): solo lo local */
  detach() {
    clearTimeout(this.#timer);
    this.#attached = false;
    this.pub = false;
    this.url = null;
    this.since = null;
    this.load();
  }

  setPublic(v: boolean) {
    return this.#put({ public: v, settings: $state.snapshot(this.s) });
  }

  async #put(body: { public?: boolean; settings?: CardSettings }) {
    this.busy = true;
    try {
      const r = await fetch(API, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      this.pub = !!j.public;
      this.url = j.url ?? null;
      this.error = '';
      return true;
    } catch {
      this.error = 'No se pudo guardar la tarjeta en tu cuenta. Inténtalo de nuevo.';
      return false;
    } finally {
      this.busy = false;
    }
  }
}

export const card = new CardStore();
