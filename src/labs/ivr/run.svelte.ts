// Animación del viaje entre VLAN: la trama sube por el troncal con una etiqueta y baja con otra.
import { move, wait } from '../shell/ui.svelte';
import { G, gev, noteFlow, pos, tone } from './store.svelte';
import { ivFlow, type IvMove } from '../../engine/ivr';

let tok = 0;
let seq = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-iv') as SVGGElement | null;
const col = (v: number | null) => {
  const t = tone(v);
  return t ? `var(--zone-${t}-ink)` : 'var(--mute)';
};

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}

function env(m: IvMove) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + m.k);
  const w = m.label.length * 6.6 + 16;
  g.innerHTML = `<g class="tg" style="display:none"><rect x="-44" y="-10" width="28" height="20" rx="4"/><text x="-30" y="4.5" text-anchor="middle"></text></g><rect class="bd" x="-15" y="-11" width="30" height="22" rx="4"/><path d="M-13 -9 L0 2 L13 -9" fill="none" stroke-width="1.8"/><g class="lb"><rect x="${-w / 2}" y="14" width="${w}" height="18" rx="9"/><text y="27" text-anchor="middle">${m.label}</text></g>`;
  const bd = g.querySelector('.bd') as SVGRectElement;
  if (m.k === 'echo' || m.k === 'syn' || m.k === 'arp') bd.style.stroke = col(m.vlan);
  bd.style.strokeWidth = '3';
  layer()?.appendChild(g);
  return g;
}
function setTag(g: SVGGElement, t: number | null, v: number | null) {
  const e = g.querySelector('.tg') as SVGGElement;
  if (t == null) {
    e.style.display = 'none';
    return;
  }
  e.style.display = '';
  (e.querySelector('rect') as SVGRectElement).style.fill = col(v);
  (e.querySelector('text') as SVGTextElement).textContent = String(t);
}
/** recorre el camino trozo a trozo, poniendo o quitando la etiqueta */
async function travel(m: IvMove, alive: () => boolean) {
  const g = env(m);
  // tramos seguidos con la misma etiqueta se recorren de una vez
  let k = 0;
  while (k < m.path.length - 1 && alive()) {
    const t = m.tags[k] ?? null;
    let j = k;
    while (j < m.path.length - 1 && (m.tags[j] ?? null) === t) j++;
    const pts = m.path.slice(k, j + 1).map(pos);
    let d = 0;
    for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    setTag(g, t, m.vlan);
    await move(g, pts, Math.max(260, d * 1.45), alive);
    k = j;
  }
  g.remove();
}

/** ping (o conexión TCP) animado de `srcId` a `dst` */
export async function send(srcId: string, dst: string, proto: 'icmp' | 'tcp' = 'icmp', port?: number) {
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
  G.verdict = null;
  G.lsel = null;
  G.src = srcId;
  const o = ivFlow(G.S, srcId, dst, { count: 1, proto, port });
  G.legs = o.legs;
  let n = 0;
  for (const b of o.beats) {
    G.capN = String(++n);
    G.cap = b.t;
    if (b.dec) G.dec = b.dec;
    if (b.verdict) G.verdict = b.verdict;
    if (b.moves?.length) {
      const h = b.moves.find((m) => m.hdr)?.hdr;
      if (h) {
        G.phdr = G.hdr;
        G.hdr = h;
      }
      await Promise.all(b.moves.map((m) => travel(m, alive)));
      if (!alive()) return;
    }
    if (b.say) G.say = { ...G.say, ...b.say };
    if (b.mark) G.mark = { ...G.mark, ...b.mark };
    await wait(b.moves?.length ? 900 : 1700);
    if (!alive()) return;
  }
  G.S.cache = o.cache;
  G.say = {};
  const good = proto === 'tcp' ? o.tcp === 'open' : o.res === 'ok' || o.res === 'self';
  G.capN = good ? '✓' : '✕';
  const e = o.echoes[0];
  G.hist = [
    ...G.hist.slice(-6),
    { id: ++seq, src: srcId, dst, proto, port, res: o.res, tcp: o.tcp, why: o.why, ttl: e?.ok ? e.ttl : undefined, from: e?.from, via: o.via, tags: o.tags, rule: o.p.verdict?.act === 'block' ? o.p.verdict.ifc : undefined },
  ];
  noteFlow(srcId, dst, o, proto, port);
  gev.add('anim-' + proto);
  G.busy = false;
}
