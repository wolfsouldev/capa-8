// Animaciones: mensajes de la gente, peticiones de DHCP y ataques.
import { move, wait, UI } from '../shell/ui.svelte';
import { BUS, doAttack, doRenew, G, gev, log, pos, type P } from './store.svelte';
import { ATK, BYN, CN, HN, hostOf, send, TN, type AId, type HId, type Judge, type Lease, type PId, type Res, type Sec, type To } from '../../engine/sec';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-se') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function env(k: string, text: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = text.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -7L0 3L12 -7" fill="none" stroke-width="1.8"/>${text ? `<g class="lb"><rect x="${-w / 2}" y="-33" width="${w}" height="19" rx="9.5"/><text x="0" y="-19.500" text-anchor="middle">${esc(text)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
let bn = 1;
const beat = (t: string, n: string | number = bn++) => {
  G.capN = String(n);
  G.cap = t;
};
/** entre dos puertos se va por el bus de dentro del switch */
function leg(a: string, z: string): P[] {
  const A = pos(a), Z = pos(z);
  return a.startsWith('p:') && z.startsWith('p:') && a !== z ? [A, { x: A.x, y: BUS }, { x: Z.x, y: BUS }, Z] : [A, Z];
}
const len = (p: P[]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);
async function fly(st: string[], k: string, text: string, ok: () => boolean, slow = 1) {
  const pts = st.slice(1).flatMap((z, i) => leg(st[i], z).slice(i ? 1 : 0));
  if (pts.length < 2 || !ok()) return;
  const g = env(k, text);
  await move(g, pts, Math.min(2600, Math.max(260, len(pts) * 1.9)) * slow, ok);
  g.remove();
}
async function fall(id: string, ok: () => boolean) {
  const p = pos(id);
  const g = env('lost', 'tirado');
  await move(g, [p, { x: p.x, y: p.y + 46 }], 700, ok);
  g.remove();
}
function begin(): (() => boolean) | null {
  cancel();
  G.mark = {};
  if (UI.view !== 'lab') return null;
  const my = tok;
  G.busy = true;
  bn = 1;
  return () => my === tok;
}
async function finish(ok: () => boolean, t: string, good: boolean) {
  if (!ok()) return;
  beat(t, good ? '✓' : '!');
  await wait(400);
  if (ok()) G.busy = false;
}
export const SPY = { arp: 'lo lee el intruso', dhcp: 'lo lee el intruso', flood: 'el intruso tiene copia', mac: 'se lo queda el intruso', '': '' } as const;

export function test(from: HId, to: To): Res | null {
  if (from === to) return null;
  const S = $state.snapshot(G.S) as Sec;
  const r = send(S, from, to);
  const good = r.ok && !r.spy;
  for (const e of ['send', `send-${from}-${to}`, `send-${from}-${to}-${r.ok ? (r.spy ? 'spy' : 'ok') : r.code}`, ...(r.spy ? ['spy-' + r.spy] : []), ...(good ? ['clean-' + from] : [])]) gev.add(e);
  const fin = () => {
    const t = `${HN[from]} → ${TN(to)}: ${r.spy ? SPY[r.spy] : CN[r.code]}`;
    G.last = { t, ok: good };
    log('run', t + '.', good);
  };
  G.last = null;
  const ok = begin();
  if (!ok) return fin(), r;
  void (async () => {
    beat(`<b>${HN[from]}</b> llama a <b>${TN(to)}</b>.`);
    const lost = !r.ok && r.code !== 'stolen';
    const X = hostOf(S, 'x');
    if (r.spy === 'flood') void fly(['p:' + hostOf(S, from).at, 'p:' + X.at, 'h:x'], 'spy', 'copia', ok, 1.3);
    await fly(r.st, r.spy && r.spy !== 'flood' ? 'spy' : 'req', '', ok);
    if (!ok()) return;
    const end = r.st.at(-1)!;
    if (lost) { G.mark = { [end]: 'bad', ['h:' + from]: 'bad' }; await fall(end, ok); }
    else if (r.ok) { G.mark = { [end]: r.spy ? 'bad' : 'ok', ...(r.spy ? { 'h:x': 'bad' as const } : {}) }; await fly([...r.st].reverse(), r.spy && r.spy !== 'flood' ? 'spy' : 'ans', 'respuesta', ok, 0.8); if (ok()) G.mark = { ...G.mark, ['h:' + from]: r.spy ? 'bad' : 'ok' }; }
    else G.mark = { 'h:x': 'bad', ['h:' + from]: 'bad' };
    if (ok()) fin();
    await finish(ok, r.why, good);
  })();
  return r;
}
export function ask(id: HId): Lease {
  const ok = begin();
  const r = doRenew(id);
  if (!ok) return r;
  void (async () => {
    beat(`<b>${HN[id]}</b> pregunta a toda la VLAN: ¿alguien me da una dirección?`);
    await fly(r.code === 'drop' ? r.st.slice(0, -2) : r.st, 'req', 'DHCP', ok);
    if (r.ok) await fly([...r.st].reverse(), r.who === 'x' ? 'spy' : 'ans', 'oferta', ok);
    else if (r.code === 'drop') await fly(r.st.slice(-3), 'ans', 'oferta', ok);
    if (!ok()) return;
    if (!r.ok) { G.mark = { ['h:' + id]: 'bad' }; await fall(r.st.at(-1)!, ok); } else G.mark = { ['h:' + id]: r.who === 'x' ? 'bad' : 'ok' };
    await finish(ok, r.why, r.who === 'srv');
  })();
  return r;
}
const WAY: Record<AId, { to: string[][]; t: string; n?: number }> = {
  toma: { to: [['h:toma', 'p:p6', 'p:up', 'sw2', 'srv']], t: 'DHCP' }, cdp: { to: [['@', 'h:x']], t: 'CDP: soy SW1' }, flood: { to: [['h:x', '@']], t: 'MAC inventada', n: 4 }, mac: { to: [['h:x', '@']], t: 'soy la MAC de Ana' },
  rogue: { to: [['h:x', '@', 'p:p1', 'h:ana']], t: 'oferta DHCP' }, starve: { to: [['h:x', '@', 'p:up', 'sw2', 'srv']], t: 'DHCP, otra MAC', n: 3 }, arp: { to: [['h:x', '@', 'p:p1', 'h:ana'], ['h:x', '@', 'p:up', 'sw2', 'r1']], t: 'soy el otro' },
  ip: { to: [['h:x', '@', 'p:up', 'sw2', 'r1']], t: 'de 10.34.10.22' }, dtp: { to: [['h:x', '@', 'h:x']], t: '¿hacemos un trunk?' }, dtag: { to: [['h:x', '@', 'p:up', 'sw2', 'srv']], t: '10 | 30' }, bpdu: { to: [['h:x', '@', 'p:up', 'sw2']], t: 'soy la raíz' },
};
export function hit(id: AId): Judge {
  const at = id === 'toma' ? 'p6' : hostOf(G.S, 'x').at;
  const ok = begin();
  const r = doAttack(id);
  const fin = () => log('run', `${ATK[id].t}: ${r.ok ? 'le ha salido bien' : `no pasa, ${BYN[r.by]}`}.`, !r.ok);
  if (!ok || !at) { fin(); if (ok) void finish(ok, r.why, true); return r; }
  void (async () => {
    beat(`El intruso intenta <b>${ATK[id].t.toLowerCase().replace('mac', 'MAC').replace('ana', 'Ana').replace('luis', 'Luis')}</b>.`);
    const w = WAY[id];
    const ways = w.to.map((l) => l.map((x) => (x === '@' ? 'p:' + at : x)));
    if (r.ok) {
      for (let i = 0; i < (w.n ?? 1); i++) for (const l of ways) await fly(l, 'spy', w.t, ok, w.n ? 0.6 : 1);
      if (ok()) G.mark = { [id === 'toma' ? 'h:toma' : 'h:x']: 'bad', [ways[0].at(-1)!]: 'bad' };
    } else if (id !== 'cdp') {
      const stop = ['native', 'allowed', 'tag'].includes(r.by) ? 3 : 2;
      await fly(ways[0].slice(0, stop), 'spy', w.t, ok);
      const last = ways[0][stop - 1];
      if (ok()) G.mark = { [last]: 'ok' };
      await fall(last, ok);
    }
    if (ok()) fin();
    await finish(ok, r.why, !r.ok);
  })();
  return r;
}
export const portOf = (id: HId) => hostOf(G.S, id).at as PId;
