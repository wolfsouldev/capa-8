// Animaciones del laboratorio de VPN: el saludo, el paquete dentro de otro paquete, y lo que se pierde.
import { move, wait, UI } from '../shell/ui.svelte';
import { G, gev, log, pos, nameOf, edit } from './store.svelte';
import { trip, dstOf, host, handshake, running, tunnel, type Leg, type Res, type Trip, type Vpn, type What } from '../../engine/vpn';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-vpn') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const code = (s: string) => `<code>${esc(s)}</code>`;
type P = { x: number; y: number };
/** un sobre; si va cifrado lleva candado */
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 18;
  const lock = k === 'enc';
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/>${lock ? '<rect class="lk" x="-5" y="-2" width="10" height="8" rx="1.5"/><path class="lk" d="M-3 -2v-2a3 3 0 0 1 6 0v2" fill="none" stroke-width="1.8"/>' : '<path d="M-12 -8 L0 2 L12 -8" fill="none" stroke-width="1.8"/>'}${label ? `<g class="lb"><rect x="${-w / 2}" y="-34" width="${w}" height="20" rx="10"/><text y="-20" text-anchor="middle">${esc(label)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
export const ROUND = ['cafe', 'op', 'isp', 'r1', 'r2'];
export const half = (id: string): [number, number] => (id === 'r1' || id === 'r2' ? [60, 32] : id === 'isp' ? [62, 28] : id === 'cafe' || id === 'op' ? [58, 28] : id === 'web' ? [104, 30] : [136, 36]);
export function edge(id: string, to: P): P {
  const p = pos(id);
  const [hw, hh] = half(id);
  const dx = to.x - p.x,
    dy = to.y - p.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
async function go(a: string, b: string, k: string, label: string, ok: () => boolean, ms = 560) {
  const g = env(k, label);
  await move(g, [edge(a, pos(b)), edge(b, pos(a))], ms, ok);
  g.remove();
}
async function drop(id: string, ok: () => boolean) {
  const p = pos(id);
  const g = env('lost', 'tirado');
  await move(g, [{ x: p.x, y: p.y + 26 }, { x: p.x, y: p.y + 84 }], 700, ok);
  g.remove();
}
async function run(f: (ok: () => boolean) => Promise<void>) {
  cancel();
  const my = tok;
  const ok = () => my === tok;
  G.mark = {};
  if (UI.view !== 'lab') return;
  G.busy = true;
  await f(ok);
  if (!ok()) return;
  G.say = {};
  G.busy = false;
}
export const RES: Record<Res, string> = { ok: 'llega y vuelve', private: 'privada en Internet', nohost: 'no contesta nadie', clash: 'choque de redes', hs: 'WireGuard no contesta', allowed: 'AllowedIPs no lo admite', nofwd: 'el servidor no reenvía', noback: 'la respuesta se pierde', sleep: 'cliente no localizable', nokey: 'sin [Peer] para esa IP', tun: 'falla el túnel', refused: 'puerto cerrado', closed: 'cerrado desde fuera', self: 'es él mismo' };
export const WHAT: Record<What, string> = { ping: 'ping', http: 'http', ssh: 'ssh' };
const KN = { wg: 'WireGuard', esp: 'IPsec', gre: 'GRE' };
const look = (l: Leg): [string, string] => (l.wrap ? (l.wrap.enc ? ['enc', `${KN[l.wrap.k]}: ???`] : ['gre', `GRE: ${WHAT[l.what]}`]) : [l.reply ? 'ans' : 'req', l.reply ? 'respuesta' : WHAT[l.what]]);

export function test(from: string, to: string, what: What): Trip | null {
  if (from === to) return null;
  const dst = dstOf(G.S, to) ?? (/^[\d.]+$/.test(to) ? to : null);
  if (!dst) {
    G.last = null;
    const why = `${nameOf(to)} no está conectado a la VPN: no tiene dirección a la que llamar.`;
    gev.add('test-nodst');
    log('run', `${nameOf(from)} → ${nameOf(to)}: no está conectado.`, false);
    cancel();
    beat('!', why);
    return trip(G.S, from, '10.34.99.250', what);
  }
  const t = edit((N) => trip(N, from, dst, what, true));
  const key = host(to) ? to : (t.to ?? to);
  for (const e of ['test', `t-${from}-${key}-${what}`, `t-${from}-${key}-${what}-${t.res}`, `res-${t.res}`, ...(t.sub ? [`sub-${t.sub}`] : [])]) gev.add(e);
  if (t.ok) for (const e of [`ok-${from}-${key}`, `ok-${from}-${key}-${what}`, `ok-${from}-${key}-${[...new Set(t.go.legs.map((l) => l.wrap?.k).filter(Boolean))].join('+') || 'plano'}`]) gev.add(e);
  G.last = null;
  const fin = () => {
    G.last = t;
    log('run', `${nameOf(from)} → ${nameOf(key)} (${WHAT[what]}): ${RES[t.res]}.`, t.ok);
  };
  if (UI.view !== 'lab') fin();
  void run((ok) => anim(t, fin, ok));
  return t;
}
async function legs(ls: Leg[], ok: () => boolean, n: number, ms: number, tell: boolean) {
  let was: Leg | null = null;
  for (const l of ls) {
    if (!ok()) return n;
    if (tell && l.wrap && !was?.wrap) {
      beat(n++, l.wrap.enc ? `${nameOf(l.a)} <b>cifra</b> el paquete para ${code(l.dst)} y lo mete en otro para ${code(l.wrap.dst)}. Por el camino solo se ve el de fuera.` : `${nameOf(l.a)} mete el paquete en otro para ${code(l.wrap.dst)}, <b>sin cifrarlo</b>. Llega, pero cualquiera puede leerlo.`);
      G.say = { [l.a]: { t: l.wrap.enc ? 'cifra' : 'envuelve', k: l.wrap.enc ? 'ok' : 'warn' } };
      await wait(1100);
    } else if (tell && was?.wrap && !l.wrap) {
      beat(n++, `${nameOf(l.a)} ${was.wrap.enc ? 'descifra' : 'desenvuelve'} y sale el de dentro: de ${code(l.src)} para ${code(l.dst)}.`);
      G.say = { [l.a]: { t: was.wrap.enc ? 'descifra' : 'abre', k: 'ok' } };
      await wait(1000);
    } else if (tell && was && !l.wrap && was.src !== l.src && !l.reply) {
      G.say = { [l.a]: { t: `NAT: ${l.src}`, k: 'warn' } };
      await wait(500);
    }
    G.say = {};
    if (!ok()) return n;
    const [k, lab] = look(l);
    await go(l.a, l.b, k, lab, ok, ms);
    was = l;
  }
  return n;
}
async function anim(t: Trip, fin: () => void, ok: () => boolean) {
  const fail = async (at: string) => {
    if (!ok()) return;
    G.mark = { [t.from]: 'bad', ...(at !== t.from ? { [at]: 'bad' } : {}) };
    fin();
    beat('!', t.why);
    if (at !== t.from) await drop(at, ok);
    await wait(1500);
  };
  let n = 1;
  const w = t.go.legs.filter((l) => l.wrap?.k === 'wg');
  if (w.length && (t.from === 'casa' || t.from === 'movil')) {
    beat(n++, `${nameOf(t.from)} saluda al servidor: <b>soy yo, esta es mi clave</b>. Es un paquete UDP al puerto 51820.`);
    for (const l of w) if (ok()) await go(l.a, l.b, 'hs', 'saludo', ok, 330);
    if (t.res === 'hs') return fail(t.go.path.at(-1)!);
    for (const l of [...w].reverse()) if (ok()) await go(l.b, l.a, 'hs', 'te conozco', ok, 330);
    if (!ok()) return;
  }
  n = await legs(t.go.legs, ok, n, 540, true);
  if (!ok()) return;
  if (!t.back) return fail(t.go.path.at(-1)!);
  G.mark = { [t.go.path.at(-1)!]: 'ok' };
  await legs(t.back.legs, ok, n, 380, false);
  if (!ok()) return;
  if (!t.ok && t.res !== 'refused') return fail(t.back.path.at(-1)!);
  G.mark = { [t.back.path[0]]: t.ok ? 'ok' : 'warn', [t.from]: t.ok ? 'ok' : 'bad' };
  fin();
  beat(t.ok ? '✓' : '!', t.why);
  await wait(1200);
}
/** cómo está cada cliente, para los rótulos y los tubos del mapa */
export function cliSt(N: Vpn, id: 'casa' | 'movil'): 'off' | 'bad' | 'ok' {
  return !running(N, id) ? 'off' : handshake(N, id).ok ? 'ok' : 'bad';
}
export { tunnel };
