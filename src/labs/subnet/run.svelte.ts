// Animación de una prueba (ping) por el mapa de la escuela: el paquete recorre redes y routers y cada salto se explica.
import { move, wait } from '../shell/ui.svelte';
import { G, noteReach, placeName, seg, type Mark } from './store.svelte';
import { reach, owner } from '../../engine/subnet';

/** posiciones del mapa (viewBox 1200 × 600) */
export const X: Record<string, number> = { wifi: 120, aula: 335, lab: 550, dir: 765, taller: 1060 };
export const POS: Record<string, { x: number; y: number }> = {
  core: { x: 600, y: 62 },
  up: { x: 600, y: 140 },
  r1: { x: 600, y: 218 },
  enl: { x: 830, y: 218 },
  r2: { x: 1060, y: 218 },
  ...Object.fromEntries(Object.entries(X).map(([k, x]) => [k, { x, y: 478 }])),
};
export const pos = (id: string) => POS[id] ?? { x: 600, y: 300 };

let tok = 0;
let seq = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-sn') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  const l = layer();
  if (l) l.innerHTML = '';
}
function pkt(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.8 + 16;
  g.innerHTML = `<rect class="bd" x="-15" y="-11" width="30" height="22" rx="4"/><path d="M-13 -9 L0 2 L13 -9" fill="none" stroke-width="1.8"/><g class="lb"><rect x="${-w / 2}" y="14" width="${w}" height="18" rx="9"/><text y="27" text-anchor="middle">${label}</text></g>`;
  layer()?.appendChild(g);
  return g;
}

/** prueba animada desde una red (o un router) hasta una IP */
export async function probe(from: string, dst: string) {
  if (G.busy || !from || !dst) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.busy = true;
  G.mark = {};
  const r = reach(G.S.net, from, dst);
  const loop = r.res === 'loop';
  const path = loop ? r.path.slice(0, 9) : r.path;
  const hops = loop ? [...r.hops.slice(0, 3), r.hops[r.hops.length - 1]] : [...r.hops];
  let n = 0;
  const show = async (h: (typeof hops)[number]) => {
    G.capN = String(++n);
    G.cap = h.why;
    if (h.ok === false) G.mark = { ...G.mark, [h.at]: 'bad' };
    else if (h.ok) G.mark = { ...G.mark, [h.at]: 'ok' };
    else G.mark = { ...G.mark, [h.at]: 'in' as Mark };
    await wait(h.ok === false ? 600 : 1150);
  };
  const g = pkt('echo', dst);
  for (let i = 0; i < path.length; i++) {
    const e = path[i];
    while (hops.length && hops[0].at === e && !(loop && hops.length === 1)) {
      await show(hops.shift()!);
      if (!alive()) return g.remove();
    }
    if (i + 1 < path.length) {
      await move(g, [pos(e), pos(path[i + 1])], loop ? 380 : 620, alive);
      if (!alive()) return g.remove();
    }
  }
  g.remove();
  // la vuelta, si llega
  if (r.res === 'ok' && path.length > 1) {
    const back = pkt('pong', 'respuesta');
    await move(back, [...path].reverse().map(pos), 380 * (path.length - 1), alive);
    back.remove();
    if (!alive()) return;
  }
  while (hops.length) {
    await show(hops.shift()!);
    if (!alive()) return;
  }
  const o = owner(G.S.net, dst);
  G.capN = r.res === 'ok' ? '✓' : '✕';
  G.hist = [...G.hist.slice(-7), { id: ++seq, from, dst, res: r.res, txt: o?.seg ? (seg(o.seg.id)?.host?.name ?? dst) : o?.r ? placeName(o.r.id) : dst }];
  noteReach(from, dst, r, 'map');
  G.busy = false;
}
