// Animaciones del laboratorio de NAT: el paquete con su cabecera a la vista, la reescritura en el router
// y la respuesta deshaciendo el camino.
import { move, wait } from '../shell/ui.svelte';
import { G, nameOf, log, noteSend, pos, APPS } from './store.svelte';
import { send as sendE, hstr, hostOf, type Hdr, type Step, type Proto } from '../../engine/nat';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-nat') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  G.rw = null;
  G.hot = [];
  const l = layer();
  if (l) l.innerHTML = '';
}
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.5 + 16;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -8 L0 2 L12 -8" fill="none" stroke-width="1.8"/>${label ? `<g class="lb"><rect x="${-w / 2}" y="-36" width="${w}" height="20" rx="10"/><text y="-22" text-anchor="middle">${label}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
// medidas de las cajas, para que el paquete salga del borde
export const BOX: Record<string, [number, number]> = { borde: [100, 42], isp: [64, 32] };
const half = (id: string): [number, number] => BOX[id] ?? [58, 26];
function edge(id: string, to: { x: number; y: number }) {
  const p = pos(id);
  const [hw, hh] = half(id);
  const dx = to.x - p.x,
    dy = to.y - p.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
const LAN = ['aulas', 'srv', 'inet'];
export function legPts(a: string, b: string, seg: string) {
  if (LAN.includes(seg)) {
    const sw = pos(seg);
    return [edge(a, sw), sw, edge(b, sw)];
  }
  return [edge(a, pos(b)), edge(b, pos(a))];
}
const code = (s: string) => `<code>${s}</code>`;
const HOW: Record<string, string> = { static: 'NAT estático 1:1', port: 'redirección de puerto', pool: 'NAT dinámico (pool)', pat: 'PAT (overload)' };
function natText(s: Extract<Step, { k: 'nat' }>) {
  const b = s.before,
    a = s.after;
  const ch = (x: string, y: string) => (x === y ? code(x) : `${code(x)} → <b>${code(y)}</b>`);
  switch (s.kind) {
    case 'snat':
      return `<b>R-Borde</b> cambia el <b>origen</b> (${HOW[s.how]}): ${ch(b.proto === 'icmp' ? b.src : `${b.src}:${b.sp}`, a.proto === 'icmp' ? a.src : `${a.src}:${a.sp}`)}.${s.isNew ? ' Apunta la traducción en su tabla para reconocer la respuesta.' : ''}${a.sp !== b.sp ? ' El puerto ya estaba cogido por otro equipo: <b>le da otro</b>.' : ''}`;
    case 'un-snat':
      return `Vuelve la respuesta a ${code(b.proto === 'icmp' ? b.dst : `${b.dst}:${b.dp}`)}. R-Borde la busca en su <b>tabla</b> y cambia el <b>destino</b>: ${ch(b.dst, a.dst)}${a.dp !== b.dp ? `, puerto ${a.dp}` : ''}.`;
    case 'dnat':
      return `Llega a ${code(`${b.dst}:${b.dp}`)}. Hay una <b>${HOW[s.how]}</b>: R-Borde cambia el <b>destino</b> a ${code(`${a.dst}:${a.dp}`)}.`;
    case 'un-dnat':
      return `La respuesta de ${code(`${b.src}:${b.sp}`)} sale: R-Borde le pone el <b>origen público</b> ${code(`${a.src}:${a.sp}`)}, el que conoce el de fuera.`;
  }
}

export async function send(from: string, dst: string, proto: Proto, dport?: number, o: { sport?: number; open?: boolean } = {}) {
  if (G.busy) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.busy = true;
  G.mark = {};
  const t = sendE(G.S, { from, dst, proto, dport, sport: o.sport, open: o.open });
  noteSend(from, dst, dport, proto, t);
  const H = hostOf(G.S, from)!;
  const what = proto === 'icmp' ? 'un ping' : `una petición ${proto.toUpperCase()} al puerto ${dport}`;
  beat(1, `<b>${H.name}</b> manda ${what} a ${code(dst)}. Fíjate en la cabecera: ${code(hstr(t.h0))}.`);
  await wait(1100);
  let n = 1;
  for (const s of t.steps) {
    if (!alive()) return;
    if (s.k === 'leg') {
      G.hot = [s.seg];
      const g = env(s.back ? 'pong' : 'echo', hstr(s.h));
      await move(g, legPts(s.a, s.b, s.seg), 560, alive);
      g.remove();
    } else if (s.k === 'nat') {
      G.hot = [];
      G.rw = { kind: s.kind, how: HOW[s.how], before: s.before, after: s.after, isNew: s.isNew };
      G.flash = `${s.before.proto}-${s.kind.includes('snat') ? (s.kind === 'snat' ? s.before.src : s.after.dst) : ''}`;
      beat(++n, natText(s));
      G.say = { borde: { k: 'ask', t: s.kind === 'snat' || s.kind === 'un-dnat' ? 'cambia el origen' : 'cambia el destino' } };
      await wait(2300);
      G.say = {};
      G.rw = null;
    } else if (s.k === 'note') {
      beat(++n, `<b>${nameOf(s.at)}</b>: ${s.t}.`);
      G.say = { [s.at]: { k: 'warn', t: 'no traduce' } };
      await wait(1500);
      G.say = {};
    } else {
      G.hot = [];
      G.mark = { [s.at]: 'bad' };
      G.say = { [s.at]: { k: 'bad', t: 'lo tira' } };
      beat('✕', `<b>${nameOf(s.at)}</b>: ${s.why}.`);
      await wait(1800);
    }
  }
  if (!alive()) return;
  G.hot = [];
  G.say = {};
  const ok = t.res === 'ok';
  if (ok) G.mark = { [from]: 'ok' };
  const seen = t.seen ? ` El otro lado vio la conexión desde ${code(t.seen.port && proto !== 'icmp' ? `${t.seen.ip}:${t.seen.port}` : t.seen.ip)}.` : '';
  beat(ok ? '✓' : '✕', ok ? `Funciona: ${t.why}.${seen}` : `${t.res === 'refused' ? 'Rechazado' : t.res === 'exhausted' ? 'Pool agotado' : 'Timeout'}: ${t.why}.${seen}`);
  log('send', `${H.name} → ${dst}${proto === 'icmp' ? ' (ping)' : `:${dport}`}: ${ok ? 'responde' : t.why}`, ok);
  G.busy = false;
}
export const appOf = (id: string) => APPS.find((a) => a.id === id)!;
export type { Hdr };
