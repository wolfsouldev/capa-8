// Animaciones del laboratorio de HTTP y TLS: la consulta DNS, la conexión, el handshake TLS con su certificado,
// la petición (a la vista o cifrada) pasando junto al espía, el proxy hablando con el servidor de dentro y la respuesta.
import { move, wait, UI } from '../shell/ui.svelte';
import { G, log, noteNav, pos, nameOf } from './store.svelte';
import { fetch, whyTls, BROWSER_ERR, type Fetch, type Trace, type Step } from '../../engine/web';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-web') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  G.hot = [];
  const l = layer();
  if (l) l.innerHTML = '';
}
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 18;
  const lock = k === 'enc' ? '<rect x="-6" y="-2" width="12" height="9" rx="1.5" class="lk"/><path d="M-3.5 -2v-3a3.5 3.5 0 0 1 7 0v3" fill="none" class="lkp"/>' : '<path d="M-12 -8 L0 2 L12 -8" fill="none" stroke-width="1.8"/>';
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/>${lock}${label ? `<g class="lb"><rect x="${-w / 2}" y="-36" width="${w}" height="20" rx="10"/><text y="-22" text-anchor="middle">${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
export const BOX: Record<string, [number, number]> = { proxy: [96, 52], ap: [34, 34], inet: [74, 42], alumno: [78, 26], espia: [78, 26] };
const half = (id: string): [number, number] => BOX[id] ?? [80, 26];
function edge(id: string, to: { x: number; y: number }) {
  const p = pos(id);
  const [hw, hh] = half(id);
  const dx = to.x - p.x,
    dy = to.y - p.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
/** el camino entre dos cajas, pasando por el Wi-Fi e Internet */
export function path(ids: string[]) {
  const pts = ids.map((id) => pos(id));
  return [edge(ids[0], pts[1]), ...pts.slice(1, -1), edge(ids.at(-1)!, pts.at(-2)!)];
}
const TO_PROXY = ['alumno', 'ap', 'inet', 'proxy'];
const TO_DNS = ['alumno', 'ap', 'inet', 'dns'];
const SEGS_P = ['wifi', 'wan', 'web'];
const code = (s: string) => `<code>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code>`;
const VTXT: Record<string, string> = { expired: 'caducado', future: 'aún no vale', name: 'otro nombre', untrusted: 'CA desconocida', self: 'autofirmado', chain: 'falta el intermedio', nocert: 'sin certificado' };

async function go(ids: string[], segs: string[], k: string, label: string, alive: () => boolean, back = false) {
  G.hot = segs;
  const g = env(k, label);
  const pts = path(ids);
  await move(g, back ? pts.reverse() : pts, 380 * (ids.length - 1), alive);
  g.remove();
}

/** anima una navegación ya calculada */
async function animate(t: Trace, alive: () => boolean) {
  let n = 0;
  const known = new Set<string>();
  const conn = new Set<string>();
  for (const h of t.hops) {
    const host = h.u.host;
    for (const s of h.steps as Step[]) {
      if (!alive()) return;
      if (s.k === 'hsts') {
        G.say = { alumno: { k: 'ok', t: 'HSTS: solo https' } };
        beat(++n, `El navegador recuerda que <b>${host}</b> pidió <b>HSTS</b>: ni siquiera intenta <code>http://</code>. Cambia a <code>https://</code> él solo (307 Internal Redirect), sin que salga nada a la red.`);
        await wait(1700);
        G.say = {};
      } else if (s.k === 'dns') {
        if (known.has(host)) continue;
        known.add(host);
        beat(++n, `Primero, el <b>DNS</b>: ¿qué IP tiene ${code(host)}? La pregunta va sin cifrar: el espía también la ve.`);
        await go(TO_DNS, ['wifi', 'wan', 'dnsl'], 'dns', `¿${host}?`, alive);
        await go(TO_DNS, ['wifi', 'wan', 'dnsl'], s.ip ? 'pong' : 'bad', s.ip ?? 'NXDOMAIN', alive, true);
        if (!s.ip) G.mark = { dns: 'bad' };
      } else if (s.k === 'tcp') {
        const key = `${host}:${s.port}`;
        if (conn.has(key) && s.ok) continue;
        conn.add(key);
        beat(++n, `Conexión TCP con ${code(`${h.ip}:${s.port}`)} (el saludo de tres pasos).`);
        await go(TO_PROXY, SEGS_P, 'syn', `SYN :${s.port}`, alive);
        if (!s.ok) {
          G.mark = { proxy: 'bad' };
          G.say = { proxy: { k: 'bad', t: `nada en el ${s.port}` } };
          await wait(900);
        } else await go(TO_PROXY, SEGS_P, 'pong', 'SYN-ACK', alive, true);
      } else if (s.k === 'tls') {
        const key = `tls-${host}`;
        if (conn.has(key) && s.v === 'ok') continue;
        conn.add(key);
        beat(++n, `Empieza <b>TLS</b>. El navegador manda el <b>ClientHello</b> con el nombre que busca (<b>SNI</b>: ${code(s.sni)}). Ese nombre va a la vista.`);
        await go(TO_PROXY, SEGS_P, 'tls', `ClientHello SNI=${s.sni}`, alive);
        beat(n, s.cert ? `El proxy contesta con su <b>certificado</b> (${s.cert.names.join(', ')}) y su parte de la clave. El navegador lo comprueba: quién lo firma, las fechas y el nombre.` : 'El proxy no tiene ningún certificado que dar.');
        await go(TO_PROXY, SEGS_P, 'tls', s.cert ? 'ServerHello + certificado' : 'alert', alive, true);
        if (s.v === 'ok') {
          G.say = { alumno: { k: 'ok', t: s.aia ? 'válido (bajó el intermedio)' : 'certificado válido' } };
          beat(n, `Certificado <b>válido</b>${s.aia ? ' (al servidor le faltaba mandar el intermedio; el navegador lo descargó él solo, curl no lo haría)' : ''}. Los dos calculan la misma clave: a partir de aquí, <b>todo va cifrado</b>.`);
          await wait(1300);
        } else {
          G.mark = { alumno: 'bad' };
          G.say = { alumno: { k: s.bypass ? 'warn' : 'bad', t: VTXT[s.v] } };
          beat(s.bypass ? n : '✕', `${BROWSER_ERR[s.v]}: ${whyTls(s.v, s.cert, host, G.S.now)}.${s.bypass ? ' Ana ha pulsado <b>Continuar de todos modos</b>: va cifrado, pero no sabe con quién habla.' : ''}`);
          await wait(1800);
        }
        G.say = {};
      } else if (s.k === 'req') {
        beat(++n, s.enc ? `La petición ${code(s.line)} viaja <b>cifrada</b>. El espía solo ve bytes.` : `La petición ${code(s.line)} viaja <b>en claro</b>.${s.secret ? ' Lleva la <b>contraseña o la cookie</b>, y el espía la lee entera.' : ' El espía puede leerla.'}`);
        const g = go(TO_PROXY, SEGS_P, s.enc ? 'enc' : s.secret ? 'secret' : 'plain', s.enc ? 'cifrado' : s.line.replace(' HTTP/1.1', ''), alive);
        await wait(260);
        G.say = { espia: { k: s.enc ? 'ok' : 'bad', t: s.enc ? 'solo ve bytes' : s.secret ? '¡lo lee todo!' : 'lo lee' } };
        await g;
        G.say = {};
      } else if (s.k === 'up') {
        const to = s.back ?? (s.to.startsWith('10.34.1.20') ? 'notas' : 'moodle');
        beat(++n, `El proxy busca el sitio de ${code(host)}${s.def ? `: no tiene ninguno con ese nombre y usa el primero, <b>${s.site}</b>` : ''} y lo pasa a ${code(s.to)} (proxy_pass), con <code>X-Forwarded-For</code>: la IP de Ana.`);
        await go(['proxy', to], ['lan-' + to], 'plain', 'GET + X-Forwarded-For', alive);
        if (!s.ok) {
          G.mark = { [to]: 'bad' };
          G.say = { [to]: { k: 'bad', t: 'connection refused' } };
          await wait(1100);
        } else await go(['proxy', to], ['lan-' + to], 'pong', 'respuesta', alive, true);
        G.say = {};
      } else if (s.k === 'res') {
        const loc = h.res?.headers.find((x) => x[0] === 'Location')?.[1];
        beat(++n, `La respuesta: ${code(`${s.status} ${s.reason}`)}${loc ? ` con ${code('Location: ' + loc)}` : ''}${s.enc ? ', cifrada' : ''}.`);
        await go(TO_PROXY, SEGS_P, s.enc ? 'enc' : s.status >= 400 ? 'bad' : 'pong', s.enc ? 'cifrado' : `${s.status} ${s.reason}`, alive, true);
      }
    }
  }
}

function summary(t: Trace) {
  const f = t.final;
  if (t.res === 'ok') return { ok: true, t: `Funciona: ${code(`${f!.status} ${f!.reason}`)}, ${t.why}.${t.hops.length > 1 ? ` Ha hecho ${t.hops.length} peticiones (siguiendo las redirecciones).` : ''}` };
  if (t.res === 'http') return { ok: false, t: `El servidor contesta ${code(`${f!.status} ${f!.reason}`)}: ${t.why}.` };
  if (t.res === 'tls') return { ok: false, t: `${t.v ? BROWSER_ERR[t.v] : 'Error TLS'}: ${t.why}.` };
  if (t.res === 'dns') return { ok: false, t: `DNS_PROBE_FINISHED_NXDOMAIN: ${t.why}.` };
  if (t.res === 'refused') return { ok: false, t: `ERR_CONNECTION_REFUSED: ${t.why}.` };
  return { ok: false, t: t.why };
}

/** el navegador de Ana abre una URL (o manda el formulario) */
export async function nav(url: string, o: Omit<Fetch, 'url' | 'agent'> = {}) {
  if (G.busy) return null;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  const spy0 = G.S.spy.length;
  G.spyFrom = spy0;
  G.mark = {};
  const t = fetch(G.S, { url, agent: 'browser', ...o });
  G.br = { ...G.br, trace: t, input: t.url, sel: Math.max(0, t.hops.length - 1), pop: false };
  noteNav(t, 'browser', spy0);
  const s = summary(t);
  log('nav', `${o.method === 'POST' ? 'POST ' : ''}${url}: ${t.final ? `${t.final.status} ${t.final.reason}` : s.t.split(':')[0]}`, s.ok);
  if (UI.view === 'lab') {
    G.busy = true;
    await animate(t, alive);
    if (!alive()) return t;
    G.hot = [];
    G.say = {};
    if (s.ok) G.mark = { alumno: 'ok' };
    G.busy = false;
  }
  beat(s.ok ? '✓' : '✕', s.t);
  return t;
}
/** curl, desde el terminal: sin animación */
export function curlRun(f: Omit<Fetch, 'agent'>) {
  const spy0 = G.S.spy.length;
  G.spyFrom = spy0;
  const t = fetch(G.S, { ...f, agent: 'curl' });
  noteNav(t, 'curl', spy0);
  return t;
}
export const target = nameOf;
