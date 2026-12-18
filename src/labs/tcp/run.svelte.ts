// Animación de TCP y UDP: cada segmento baja por el diagrama de escalera, de un lado al otro.
import { move, wait } from '../shell/ui.svelte';
import { G, ALL, ev, host, conn, progFor, segKind, noteFlow, histFlow } from './store.svelte';
import { connect, send, big, close, reset, udp, tick, clock, type TFlow, type Conn } from '../../engine/tcp';
import { layout, ends } from './ladder';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-tcp') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.shown = ALL;
  const l = layer();
  if (l) l.innerHTML = '';
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = Math.min(190, label.length * 7.4 + 18);
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -8 L0 1 L12 -8" fill="none" stroke-width="1.7"/><g class="lb"><rect x="${-w / 2}" y="-32" width="${w}" height="19" rx="9.5"/><text y="-18.5" text-anchor="middle">${esc(label)}</text></g>`;
  layer()?.appendChild(g);
  return g;
}
const LBL: Record<string, string> = { syn: 'SYN', synack: 'SYN, ACK', ack: 'ACK', 'data-c': 'datos', 'data-s': 'datos', fin: 'FIN', rst: 'RST', udp: 'UDP', icmp: 'ICMP' };

async function animate(c: Conn, from: number, alive: () => boolean) {
  const L = layout(c.segs);
  const fast = c.segs.length - from > 7;
  for (let k = from; k < c.segs.length; k++) {
    const s = c.segs[k];
    if (s.gap) {
      G.shown = k;
      G.capN = 'reloj';
      G.cap = `<b>${s.gap}</b>.`;
      await wait(fast ? 700 : 1100);
      if (!alive()) return false;
    }
    G.shown = k;
    G.capN = String(s.n);
    G.cap = s.note;
    const e = ends(s, L.y[k]);
    const kind = s.lost ? 'lost' : segKind(s);
    const g = env(kind, s.proto === 'tcp' ? s.flags.join(', ') + (s.len ? ` ${s.len} B` : '') : LBL[segKind(s)]);
    await move(g, [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], fast ? 560 : 900, alive);
    g.remove();
    if (!alive()) return false;
    G.shown = k + 1;
    G.seg = s.n;
    await wait(fast ? 420 : 900);
    if (!alive()) return false;
  }
  return true;
}

type Op = 'conn' | 'udp' | 'send' | 'big' | 'close-c' | 'close-s' | 'rst-c' | 'rst-s';
async function start(f: TFlow, op: Op, how: string) {
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.busy = true;
  G.S.sc = f.sc;
  G.cid = f.conn.id;
  G.shown = f.from;
  G.seg = null;
  const c = conn(f.conn.id)!;
  if (c.segs.length > f.from && !(await animate(c, f.from, alive))) return;
  G.shown = ALL;
  noteFlow(f, op);
  histFlow(f, how);
  G.capN = f.res === 'ok' || f.res === 'closed' || f.res === 'reset' ? '✓' : '✕';
  G.cap = f.txt;
  ev('anim-' + op);
  G.busy = false;
}

const ipOf = (id: string) => host(id)?.ip ?? id;
/** el botón de la consola: conectar (TCP) o mandar un datagrama (UDP) */
export function go() {
  if (G.busy) return;
  const lose = G.lose;
  G.lose = 'none';
  const prog = progFor(G.cli, G.port, G.proto);
  if (G.proto === 'udp') return start(udp(G.S.sc, G.cli, ipOf(G.dst), G.port, { lose, prog }), 'udp', '');
  return start(connect(G.S.sc, G.cli, ipOf(G.dst), G.port, { lose, prog }), 'conn', '');
}
function take() {
  const lose = G.lose;
  G.lose = 'none';
  return lose;
}
export const sendA = () => G.cid != null && !G.busy && start(send(G.S.sc, G.cid, { lose: take() }), 'send', 'datos');
export const bigA = () => G.cid != null && !G.busy && start(big(G.S.sc, G.cid, { lose: take() }), 'big', 'descarga');
export const closeA = (side: 'c' | 's' = 'c') => G.cid != null && !G.busy && start(close(G.S.sc, G.cid, side), side === 'c' ? 'close-c' : 'close-s', 'cierre');
export const resetA = (side: 'c' | 's' = 'c') => G.cid != null && !G.busy && start(reset(G.S.sc, G.cid, side), side === 'c' ? 'rst-c' : 'rst-s', 'RST');

export function pickSeg(n: number) {
  G.seg = n;
  const s = conn(G.cid)?.segs.find((x) => x.n === n);
  if (!s) return;
  const k = segKind(s);
  ev('pick');
  ev('pick-' + k);
  if (s.lost) ev('pick-lost');
  if (s.retx) ev('pick-retx');
  if (s.dup) ev('pick-dup');
  if (k === 'ack' && s.seq === 1 && s.ack === 1) ev('pick-ack3');
  if (s.opts) ev('pick-opts');
}
export function pickConn(id: number) {
  if (G.busy) return;
  const c = conn(id);
  if (!c) return;
  G.cid = id;
  G.shown = ALL;
  G.seg = c.segs.at(-1)?.n ?? null;
  G.cap = '';
  ev('conn-pick');
}

/** avanza el reloj: los TIME-WAIT que acaban */
export async function advance(secs: number) {
  if (G.busy) return;
  cancel();
  const from = G.S.sc.now;
  const { sc, exp } = tick(G.S.sc, secs);
  G.S.sc = sc;
  ev('tick');
  ev('tick-' + secs);
  for (const c of exp) ev('tw-exp'), ev(`tw-exp-${c.twSide === 'c' ? c.cli : c.srv}`);
  G.capN = 'reloj';
  G.cap = `Pasan ${secs >= 60 ? `${secs / 60} min` : `${secs} s`}: de ${clock(from)} a <b>${clock(sc.now)}</b>. ${exp.length ? `Acaba el TIME-WAIT de ${exp.length === 1 ? 'una conexión' : `${exp.length} conexiones`}: ya no queda ni rastro de ${exp.length === 1 ? 'ella' : 'ellas'} en ss.` : 'No caduca nada.'}`;
  await wait(200);
}
