// Animaciones del laboratorio de IPv4: el AND bit a bit y el ping por la red del aula.
import { move, wait } from '../shell/ui.svelte';
import { IP, iev, host, sceneOf, SW, INET } from './store.svelte';
import { pingSim, info } from '../../engine/ipv4';

let tok = 0;
let seq = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-ip') as SVGGElement | null;

export function cancel() {
  tok++;
  IP.busy = false;
  const l = layer();
  if (l) l.innerHTML = '';
}

/** IP AND máscara, columna a columna */
export async function calc() {
  if (IP.busy) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  const { ip, prefix } = IP.S.calc;
  IP.busy = true;
  IP.andAt = -1;
  for (let i = 0; i < 32; i++) {
    IP.andAt = i;
    IP.cap = i < prefix ? 'Parte de <b>red</b>: la máscara tiene un 1, así que el bit de la IP pasa tal cual.' : 'Parte de <b>host</b>: la máscara tiene un 0, así que el resultado es 0.';
    await wait(i === prefix ? 700 : 70);
    if (!alive()) return;
  }
  IP.andAt = 32;
  const I = info(ip, prefix);
  IP.cap = `Resultado: la red es <b>${I.net}/${prefix}</b>. Caben ${I.usable.toLocaleString('es')} equipos, de ${I.first} a ${I.last}.`;
  IP.calcs = [...IP.calcs.slice(-5), { id: ++seq, ip, prefix }];
  iev.add('calc');
  iev.add('calc-p' + prefix);
  iev.add(`calc-${ip}/${prefix}`);
  IP.busy = false;
}

const NAMES: Record<string, string> = { sw: 'el switch', inet: 'Internet' };
function pos(id: string) {
  if (id === 'sw') return SW;
  if (id === 'inet') return INET;
  const h = host(id);
  return h ? { x: h.x, y: h.y } : SW;
}
function env(rep: boolean, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt' + (rep ? ' rep' : ''));
  g.innerHTML = `<rect x="-15" y="-11" width="30" height="22" rx="4"/><path d="M-13 -9 L0 2 L13 -9" fill="none" stroke-width="1.8"/><g class="lb"><rect x="${-label.length * 3.3 - 8}" y="14" width="${label.length * 6.6 + 16}" height="18" rx="9"/><text y="27" text-anchor="middle">${label}</text></g>`;
  layer()?.appendChild(g);
  return g;
}

/** ping de `srcId` a `dst` con cada decisión contada */
export async function ping(srcId: string, dst: string) {
  if (IP.busy || !srcId || !dst) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  IP.busy = true;
  IP.mark = {};
  IP.look = null;
  const o = pingSim(sceneOf(), srcId, dst);
  let n = 0;
  for (const b of o.beats) {
    if (b.look) IP.look = b.look;
    IP.capN = String(++n);
    IP.cap = b.t;
    if (b.path && b.path.length > 1) {
      const rep = b.dir === 'rep';
      const g = env(rep, rep ? 'respuesta' : '→ ' + dst);
      await move(g, b.path.map(pos), 650 * (b.path.length - 1), alive);
      if (!alive()) return;
      g.remove();
    }
    if (b.mark) IP.mark = { ...IP.mark, ...b.mark };
    await wait(b.path ? 700 : 1700);
    if (!alive()) return;
  }
  IP.capN = o.res === 'ok' || o.res === 'self' ? '✓' : '✕';
  IP.hist = [...IP.hist.slice(-6), { id: ++seq, src: srcId, dst, res: o.res, to: o.to, via: o.via, dup: o.dup.length > 1 }];
  iev.add('ping');
  iev.add('ping-' + o.res);
  iev.add(`ping-${srcId}-${o.res}`);
  if (o.to) iev.add('reply-' + o.to);
  if (o.via) iev.add('via');
  if (o.dup.length > 1) iev.add('dup-seen');
  IP.busy = false;
}

export const placeName = (id: string) => NAMES[id] ?? host(id)?.name ?? id;
