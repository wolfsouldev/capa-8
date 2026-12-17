// Animación del DHCP: los sobres del DORA, el relay, las renovaciones y el paso del tiempo.
import { move, wait } from '../shell/ui.svelte';
import { G, gev, node, pos, noteFlow, histOf, logTick, clients } from './store.svelte';
import { dhcpFlow, renewFlow, releaseFlow, tick, clock, nextAt, type DBeat, type DMove, type DFlow } from '../../engine/dhcp';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-dh') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}

function env(m: DMove) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + m.k);
  const w = m.label.length * 6.6 + 16;
  g.innerHTML = `<rect class="bd" x="-15" y="-11" width="30" height="22" rx="4"/><path d="M-13 -9 L0 2 L13 -9" fill="none" stroke-width="1.8"/>${m.label ? `<g class="lb"><rect x="${-w / 2}" y="14" width="${w}" height="18" rx="9"/><text y="27" text-anchor="middle">${m.label}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}

async function play(beats: DBeat[], alive: () => boolean, fast = false) {
  let n = 0;
  for (const b of beats) {
    G.capN = String(++n);
    G.cap = b.t;
    if (b.msg) {
      G.msg = b.msg;
      G.msel = b.msg.n;
    }
    if (b.moves?.length) {
      // un broadcast se ve como muchos sobres: la etiqueta solo en el primero
      await Promise.all(
        b.moves.map(async (m, i) => {
          const g = env(i === 0 ? m : { ...m, label: '' });
          await move(g, m.path.map(pos), (fast ? 380 : 520) * (m.path.length - 1), alive);
          g.remove();
        }),
      );
      if (!alive()) return false;
    }
    if (b.say) G.say = { ...G.say, ...b.say };
    if (b.mark) G.mark = { ...G.mark, ...b.mark };
    await wait(fast ? (b.moves?.length ? 500 : 900) : b.moves?.length ? 900 : 1700);
    if (!alive()) return false;
  }
  return true;
}

async function runOne(act: 'ask' | 'renew' | 'release', id: string, make: () => DFlow) {
  if (G.busy || !node(id)) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.busy = true;
  G.mark = {};
  G.say = {};
  G.msg = null;
  G.msel = null;
  G.cli = id;
  const f = make();
  G.msgs = f.msgs;
  if (!(await play(f.beats, alive))) return;
  G.S.sc = f.sc;
  G.say = {};
  G.capN = f.res === 'bound' || f.res === 'renewed' || f.res === 'released' ? '✓' : '✕';
  noteFlow(act, id, f);
  histOf(act, id, f);
  gev.add('anim-' + act);
  G.busy = false;
}

export const ask = (id: string) => runOne('ask', id, () => dhcpFlow(G.S.sc, id));
export const renew = (id: string) => runOne('renew', id, () => renewFlow(G.S.sc, id));
export const release = (id: string) => runOne('release', id, () => releaseFlow(G.S.sc, id));

/** cuánto falta para lo próximo que pasa con alguna concesión */
export function nextIn() {
  const ts = clients()
    .filter((h) => h.on && h.lease)
    .map((h) => nextAt(h.lease!));
  return ts.length ? Math.max(1, Math.min(...ts) - G.S.sc.now) : 0;
}

/** avanza el reloj y enseña lo que pasa: renovaciones, rebinds y concesiones que caducan */
export async function advance(secs: number) {
  if (G.busy || secs <= 0) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.busy = true;
  G.mark = {};
  G.msg = null;
  const from = G.S.sc.now;
  const { sc, evs } = tick(G.S.sc, secs);
  gev.add('tick');
  gev.add('tick-' + secs);
  for (const e of evs) {
    const h = sc.hosts.find((x) => x.id === e.who);
    const nm = node(e.who)?.name ?? e.who;
    gev.add('ev-' + e.k);
    gev.add(`ev-${e.k}-${e.who}`);
    if (e.k === 'expire') {
      G.cap = `${clock(e.at)}. A <b>${nm}</b> se le acaba la concesión y nadie se la ha renovado: <b>suelta la IP</b>.${h?.apipa ? ` Como es Windows, se pone ${h.ip} (APIPA).` : ' Se queda sin red.'}`;
      G.capN = '!';
      G.mark = { ...G.mark, [e.who]: 'bad' };
      logTick(`${nm}: la concesión caducó y soltó la IP`, false, e.who);
      await wait(1800);
      if (!alive()) return;
      continue;
    }
    const f = e.flow!;
    G.msgs = f.msgs;
    G.cli = e.who;
    G.cap = `${clock(e.at)}. ${e.k === 'renew' || e.k === 'renew-fail' ? 'Llega T1' : 'Llega T2'} para <b>${nm}</b>.`;
    G.capN = '⏱';
    await wait(900);
    if (!alive()) return;
    if (!(await play(f.beats, alive, true))) return;
    logTick(`${nm}: ${e.k === 'renew' ? 'renovó a T1 (unicast)' : e.k === 'rebind' ? 'renovó a T2 (rebind)' : e.k === 'renew-nak' ? 'recibió NAK al renovar' : e.k === 'renew-fail' ? 'el servidor no contestó a T1' : 'nadie contestó a T2'}`, e.k === 'renew' || e.k === 'rebind', e.who);
  }
  G.S.sc = sc;
  G.say = {};
  if (!evs.length) {
    G.cap = `Pasan ${secs >= 3600 ? Math.round(secs / 360) / 10 + ' h' : Math.round(secs / 60) + ' min'}: de ${clock(from)} a ${clock(sc.now)}. No le toca renovar a nadie todavía.`;
    G.capN = '⏱';
    logTick(`${clock(from)} → ${clock(sc.now)}: nada que hacer`, true);
  } else {
    G.cap = `Ya son las <b>${clock(sc.now)}</b>. ${evs.length === 1 ? 'Ha pasado una cosa' : `Han pasado ${evs.length} cosas`} con las concesiones: lo tienes en el historial.`;
    G.capN = '⏱';
  }
  G.busy = false;
}
