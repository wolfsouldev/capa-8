// Animación del ping en la red del aula: la petición ARP inundando el switch, la respuesta y el echo.
import { move, wait } from '../shell/ui.svelte';
import { A, aev, host, sceneOf, capture, applyLearn, notePing, newPing, pos } from './store.svelte';
import { pingFlow, type Move } from '../../engine/arp';

let tok = 0;
let seq = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-arp') as SVGGElement | null;

export function cancel() {
  tok++;
  A.busy = false;
  A.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}

function env(m: Move) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + m.k);
  const w = m.label.length * 6.6 + 16;
  g.innerHTML = `<rect class="bd" x="-15" y="-11" width="30" height="22" rx="4"/><path d="M-13 -9 L0 2 L13 -9" fill="none" stroke-width="1.8"/><g class="lb"><rect x="${-w / 2}" y="14" width="${w}" height="18" rx="9"/><text y="27" text-anchor="middle">${m.label}</text></g>`;
  layer()?.appendChild(g);
  return g;
}

/** ping animado de `srcId` a `dst` */
export async function ping(srcId: string, dst: string) {
  if (A.busy || !srcId || !dst) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  A.busy = true;
  A.mark = {};
  A.say = {};
  A.fresh = '';
  A.src = srcId;
  newPing();
  const o = pingFlow(sceneOf(), srcId, dst, { count: 1 });
  let n = 0;
  for (const b of o.beats) {
    A.capN = String(++n);
    A.cap = b.t;
    if (b.moves?.length) {
      await Promise.all(
        b.moves.map(async (m) => {
          const g = env(m);
          await move(g, m.path.map(pos), 620 * (m.path.length - 1), alive);
          g.remove();
        }),
      );
      if (!alive()) return;
    }
    if (b.frames) capture(b.frames);
    if (b.say) A.say = { ...A.say, ...b.say };
    if (b.mark) A.mark = { ...A.mark, ...b.mark };
    for (const l of b.learn ?? []) applyLearn(l.who, l.e);
    await wait(b.moves?.length ? 900 : 1600);
    if (!alive()) return;
  }
  A.S.cache = o.cache;
  A.say = {};
  A.capN = o.res === 'ok' || o.res === 'self' ? '✓' : '✕';
  const e = o.echoes[0];
  A.hist = [...A.hist.slice(-6), { id: ++seq, src: srcId, dst, res: o.res, ttl: e?.ttl, arp: o.frames.some((f) => f.arp?.op === 1 && f.src === host(srcId)?.mac), dup: o.dup, mitm: !!o.mitm }];
  notePing(srcId, dst, o);
  aev.add('anim-ping');
  A.busy = false;
}
