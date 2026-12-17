// Animación del ping entre redes: la decisión con la tabla de rutas, el ARP al gateway y la trama que cambia en cada router.
import { move, wait } from '../shell/ui.svelte';
import { G, gev, sceneOf, notePing, legRows, pos } from './store.svelte';
import { pingFlow, type GMove } from '../../engine/gw';

let tok = 0;
let seq = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-gw') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}

function env(m: GMove) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + m.k);
  const w = m.label.length * 6.6 + 16;
  g.innerHTML = `<rect class="bd" x="-15" y="-11" width="30" height="22" rx="4"/><path d="M-13 -9 L0 2 L13 -9" fill="none" stroke-width="1.8"/><g class="lb"><rect x="${-w / 2}" y="14" width="${w}" height="18" rx="9"/><text y="27" text-anchor="middle">${m.label}</text></g>`;
  layer()?.appendChild(g);
  return g;
}

/** ping animado de `srcId` a `dst` */
export async function ping(srcId: string, dst: string) {
  if (G.busy || !srcId || !dst) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.busy = true;
  G.mark = {};
  G.say = {};
  G.hdr = null;
  G.phdr = null;
  G.dec = null;
  G.lsel = null;
  G.src = srcId;
  const o = pingFlow(sceneOf(), srcId, dst, { count: 1 });
  G.legs = legRows(o);
  let n = 0;
  for (const b of o.beats) {
    G.capN = String(++n);
    G.cap = b.t;
    if (b.dec) G.dec = b.dec;
    if (b.moves?.length) {
      const h = b.moves.find((m) => m.hdr)?.hdr;
      if (h) {
        G.phdr = G.hdr;
        G.hdr = h;
      }
      await Promise.all(
        b.moves.map(async (m) => {
          const g = env(m);
          await move(g, m.path.map(pos), 560 * (m.path.length - 1), alive);
          g.remove();
        }),
      );
      if (!alive()) return;
    }
    if (b.say) G.say = { ...G.say, ...b.say };
    if (b.mark) G.mark = { ...G.mark, ...b.mark };
    await wait(b.moves?.length ? 900 : 1700);
    if (!alive()) return;
  }
  G.S.cache = o.cache;
  G.say = {};
  G.capN = o.res === 'ok' || o.res === 'self' ? '✓' : '✕';
  const e = o.echoes[0];
  G.hist = [...G.hist.slice(-6), { id: ++seq, src: srcId, dst, res: o.res, why: o.why, ttl: e?.ok ? e.ttl : undefined, from: e?.from, local: o.local, via: o.via }];
  notePing(srcId, dst, o);
  gev.add('anim-ping');
  G.busy = false;
}
