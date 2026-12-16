// Animación de las señales por el medio y del tester de cables.
import { UI, move, wait, RM } from '../shell/ui.svelte';
import { MS, mev, BITS, link, site, cableTest, phaseOf, endOf } from './store.svelte';
import { evalLink, receive, MEDIA, fmt } from '../../engine/media';

let token = 0;
export function cancel() {
  token++;
  MS.busy = false;
  MS.led = null;
  document.getElementById('pk-media')?.replaceChildren();
}
const NS = 'http://www.w3.org/2000/svg';
const el = (tag: string, at: Record<string, string | number>, cls?: string) => {
  const e = document.createElementNS(NS, tag);
  for (const k in at) e.setAttribute(k, String(at[k]));
  if (cls) e.setAttribute('class', cls);
  return e;
};

/** dibuja los bits como señal del medio, en horizontal, centrada en 0,0 */
function signal(kind: 'copper' | 'fiber' | 'radio', bits: string) {
  const g = el('g', {});
  const w = 11,
    x0 = -(bits.length * w) / 2;
  if (kind === 'copper') {
    let d = `M${x0} ${bits[0] === '1' ? -9 : 9}`;
    for (let i = 0; i < bits.length; i++) {
      const y = bits[i] === '1' ? -9 : 9;
      d += `V${y}H${x0 + (i + 1) * w}`;
    }
    g.append(el('rect', { x: x0 - 6, y: -16, width: bits.length * w + 12, height: 32, rx: 6 }, 'sg-bg'));
    g.append(el('path', { d }, 'sg-cu'));
  } else if (kind === 'fiber') {
    g.append(el('rect', { x: x0 - 6, y: -11, width: bits.length * w + 12, height: 22, rx: 11 }, 'sg-bg dark'));
    for (let i = 0; i < bits.length; i++) g.append(el('circle', { cx: x0 + i * w + w / 2, cy: 0, r: bits[i] === '1' ? 4.2 : 2 }, bits[i] === '1' ? 'sg-ph on' : 'sg-ph'));
  } else {
    for (let i = 0; i < 3; i++) g.append(el('path', { d: `M${-6 - i * 9} -${10 + i * 5}a${12 + i * 7} ${12 + i * 7} 0 0 1 0 ${20 + i * 10}`, transform: 'scale(-1 1)' }, 'sg-wave'));
    for (let i = 0; i < bits.length; i++) g.append(el('circle', { cx: 18 + i * 7, cy: 0, r: bits[i] === '1' ? 3 : 1.4 }, 'sg-rd'));
  }
  return g;
}

export async function send(id: string) {
  const l = link(id);
  if (!l || !l.medium || MS.busy) return;
  cancel();
  const my = ++token;
  const alive = () => my === token;
  const a = site(l.a)!,
    b = site(l.b)!;
  const m = MEDIA[l.medium];
  const e = evalLink(l);
  const rx = receive(BITS, e, MS.hist.length + 1);
  MS.busy = true;
  MS.cap =
    m.kind === 'copper'
      ? `Por el cobre los bits viajan como <b>cambios de voltaje</b>: un 1 es tensión alta y un 0 tensión baja.`
      : m.kind === 'fiber'
        ? `Por la fibra los bits viajan como <b>pulsos de luz</b>: luz encendida es un 1, apagada es un 0.`
        : `Por el aire los bits viajan en una <b>onda de radio</b>: el emisor cambia la onda para cada bit.`;
  const layer = document.getElementById('pk-media');
  const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const flip = ang > 90 || ang < -90 ? 180 : 0;
  const outer = el('g', {}, 'sg ' + m.kind);
  const inner = signal(m.kind, BITS);
  inner.setAttribute('transform', `rotate(${ang + flip})`);
  outer.append(inner);
  if (m.kind === 'radio') {
    const ring = el('g', { transform: `translate(${a.x} ${a.y})` }, 'rings');
    for (let i = 0; i < 3; i++) ring.append(el('circle', { cx: 0, cy: 0, r: 20, style: `animation-delay:${i * 0.35}s` }, 'radio-ring'));
    layer?.append(ring);
  }
  layer?.append(outer);
  const ms = (m.kind === 'fiber' ? 1100 : m.kind === 'radio' ? 1500 : 1700) + Math.min(800, l.dist * 3);
  if (!e.up) {
    const mid = { x: a.x + (b.x - a.x) * 0.55, y: a.y + (b.y - a.y) * 0.55 };
    outer.style.transition = RM ? 'none' : `opacity ${ms / 1000 / UI.speed}s linear`;
    requestAnimationFrame(() => (outer.style.opacity = '0.15'));
    await move(outer, [a, mid], ms * 0.6, alive);
    if (!alive()) return;
    outer.remove();
    const x = el('path', { d: `M${mid.x - 10} ${mid.y - 10}l20 20m0-20l-20 20` }, 'xm');
    layer?.append(x);
    MS.cap = `<b>La señal no llega.</b> ${e.reasons[0] ?? ''}`;
  } else {
    await move(outer, [a, b], ms, alive);
    if (!alive()) return;
    outer.remove();
    const ok = e.ok;
    MS.cap = ok
      ? `<b>Llegan los 8 bits bien</b>, a ${fmt(e.speed)}.`
      : rx.flipped.length
        ? `<b>Llegan ${8 - rx.flipped.length} de 8 bits bien</b>: los marcados en rojo se han dado la vuelta por el camino. La tarjeta lo detecta con el CRC y tira la trama.`
        : `<b>Llega, pero no cumple:</b> ${e.reasons.find((r) => !r.startsWith('Enlace limpio')) ?? ''}`;
  }
  await wait(400);
  if (!alive()) return;
  document.querySelector('#pk-media .rings')?.remove();
  const s = { id: MS.hist.length + 1, link: id, ok: e.ok, up: e.up, speed: e.speed, errors: e.errors, bits: BITS, rx: rx.bits, flipped: rx.flipped, medium: l.medium };
  MS.hist.push(s);
  MS.last[id] = s;
  mev.add('sent-' + id);
  mev.add('sent-' + m.kind);
  if (e.ok) mev.add('ok-' + id);
  MS.busy = false;
}

/** el tester enciende los LED de 1 a 8 en el equipo principal y en el remoto */
export async function runTester() {
  if (MS.busy) return;
  cancel();
  const my = ++token;
  const alive = () => my === token;
  // un extremo a medio hacer no se puede enchufar al tester
  const unfinished = ([0, 1] as const).filter((k) => endOf(k).some(Boolean) && phaseOf(k) !== 'crimpado');
  if (unfinished.length) {
    MS.tested = null;
    MS.pend = `El extremo ${unfinished.map((k) => k + 1).join(' y el ')} todavía no tiene el conector crimpado: no se puede enchufar al tester.`;
    mev.add('tested-pending');
    return;
  }
  MS.pend = '';
  MS.busy = true;
  MS.tested = null;
  const t = cableTest();
  for (let i = 0; i < 8; i++) {
    MS.led = [i, t.map[i]];
    await wait(330);
    if (!alive()) return;
  }
  MS.led = null;
  MS.tested = t;
  MS.busy = false;
  mev.add('tested');
  mev.add('tested-' + t.kind);
}
