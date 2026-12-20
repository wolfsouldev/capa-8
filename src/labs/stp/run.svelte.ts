// Animaciones del laboratorio de Spanning Tree: ping, broadcast (y tormenta), BPDU y la elección paso a paso.
import { move, wait } from '../shell/ui.svelte';
import { G, gev, eff, topo, pos, exitPt, nameOf, log, notePing, managed, sw, linkOf } from './store.svelte';
import { flood, path, hasLoop, bidLess, ifName, isSw, linkAt, type Hop, type SSw } from '../../engine/stp';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-st') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 16;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -8 L0 2 L12 -8" fill="none" stroke-width="1.8"/>${label ? `<g class="lb"><rect x="${-w / 2}" y="13" width="${w}" height="18" rx="9"/><text y="26" text-anchor="middle">${label}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
/** un sobre de un equipo a otro por su cable */
async function hop(a: string, b: string, k: string, label: string, ms: number, alive: () => boolean) {
  const g = env(k, label);
  const pa = exitPt(a, pos(b), 4),
    pb = exitPt(b, pos(a), 4);
  await move(g, [pa, pb], ms, alive);
  g.remove();
}
function begin() {
  cancel();
  const my = tok;
  G.busy = true;
  G.say = {};
  G.mark = {};
  G.bpdu = null;
  return () => my === tok;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};

// ---------- broadcast ----------
export async function bcast(src: string, quiet = false) {
  if (G.busy && !quiet) return null;
  const alive = quiet ? () => true : begin();
  const st = eff();
  const loop = hasLoop(G.S, st);
  const f = flood(G.S, st, src, loop ? 9 : 8);
  G.hot = [];
  G.got = {};
  G.frames = 0;
  beat(1, `<b>${nameOf(src)}</b> manda un <b>broadcast</b> (una pregunta ARP, a <code>FF:FF:FF:FF:FF:FF</code>). Cada switch lo copia por <b>todos</b> sus puertos que reenvían, menos por el que entró.`);
  let k = 0;
  for (const w of f.waves) {
    if (!alive()) return null;
    k++;
    const ms = loop ? Math.max(260, 760 - k * 70) : 760;
    const hs: Hop[] = w.hops.slice(0, 26);
    await Promise.all(hs.map((h) => hop(h.from, h.to, loop && k > 2 ? 'storm' : 'bc', '', ms, alive)));
    G.frames += w.total;
    for (const h of w.hops) if (!isSw(G.S, h.to) && !sw(h.to)) G.got = { ...G.got, [h.to]: (G.got[h.to] ?? 0) + 1 };
    if (loop && k === 3) {
      beat(2, 'Las copias vuelven a los switches por <b>otro puerto</b> y se vuelven a copiar. Una trama Ethernet <b>no tiene TTL</b>: nada la mata. Dará vueltas mientras el bucle exista.');
      G.hot = [...new Set(f.waves.slice(2).flatMap((x) => x.hops.map((h) => h.link)))].filter((id) => linkOf(id) && isSw(G.S, linkOf(id)!.a.dev) && isSw(G.S, linkOf(id)!.b.dev));
    }
  }
  if (!alive()) return null;
  if (f.storm) {
    for (const [d, ps] of Object.entries(f.flap)) if (ps.length > 1) G.say = { ...G.say, [d]: { k: 'bad', t: `MAC de ${nameOf(src)} en ${ps.map(ifName).join(' y ')}` } };
    beat('✕', `<b>Tormenta de broadcast.</b> ${G.frames} copias en ${f.waves.length} vueltas, y no paran: cada PC recibe la misma trama una y otra vez y la tabla MAC de los switches <b>salta</b> de un puerto a otro. En una red real, en segundos se satura todo. Enciende STP o quita el cable que cierra el bucle.`);
    gev.add('storm');
    log('bcast', `Broadcast de ${nameOf(src)}: tormenta (${G.frames} copias y subiendo).`, false);
  } else {
    beat('✓', `Cada equipo lo recibió <b>una sola vez</b>${hasBlocked() ? '. Los puertos bloqueados no lo dejan pasar: el broadcast recorre un <b>árbol</b>, sin vueltas' : ''}.`);
    gev.add('bcast-ok');
    log('bcast', `Broadcast de ${nameOf(src)}: llegó una vez a cada uno.`, true);
  }
  gev.add('bcast');
  gev.add('bcast-' + src);
  if (!quiet) G.busy = false;
  return f;
}
const hasBlocked = () => Object.entries(eff()).some(([k, s]) => s === 'blk' && linkAt(G.S, k.split(':')[0], +k.split(':')[1]));

// ---------- ping ----------
export async function ping(a: string, b: string) {
  if (G.busy || a === b) return;
  const st = eff();
  if (hasLoop(G.S, st)) {
    const f = await bcast(a);
    if (!f) return;
    beat('✕', `El ping no sale: su primer paso, el ARP, es un broadcast, y con el bucle se convierte en una <b>tormenta</b>. La red entera deja de funcionar, no solo este ping.`);
    notePing(a, b, false);
    log('ping', `${nameOf(a)} → ${nameOf(b)}: sin respuesta (tormenta).`, false);
    return;
  }
  const alive = begin();
  const p = path(G.S, st, a, b);
  if (!p) {
    beat('✕', `<b>${nameOf(a)}</b> no llega a <b>${nameOf(b)}</b>: no hay ningún camino con todos los puertos en <b>Forwarding</b>. ${G.run ? 'La red está convergiendo: espera a que los puertos pasen a reenviar.' : 'Mira qué cable o puerto falta.'}`);
    G.mark = { [a]: 'bad' };
    notePing(a, b, false);
    log('ping', `${nameOf(a)} → ${nameOf(b)}: sin camino.`, false);
    G.busy = false;
    return;
  }
  const via = p.slice(1, -1).map(nameOf);
  beat(1, `<b>${nameOf(a)}</b> manda el ping a <b>${nameOf(b)}</b>. Va por el único camino que deja el árbol: ${via.join(', ')}.`);
  for (let i = 0; i < p.length - 1 && alive(); i++) await hop(p[i], p[i + 1], 'echo', i ? '' : 'echo', 620, alive);
  if (!alive()) return;
  beat(2, `<b>${nameOf(b)}</b> contesta por el mismo camino.`);
  for (let i = p.length - 1; i > 0 && alive(); i--) await hop(p[i], p[i - 1], 'pong', i === p.length - 1 ? 'reply' : '', 620, alive);
  if (!alive()) return;
  beat('✓', `Contesta. Camino: ${p.map(nameOf).join(' → ')}.${p.length > 4 ? ' Fíjate si da un rodeo: el árbol no siempre coge el camino más corto, sino el que sale de la raíz.' : ''}`);
  G.mark = { [a]: 'ok', [b]: 'ok' };
  notePing(a, b, true);
  for (const d of p.slice(1, -1)) gev.add('via-' + d);
  gev.add(`path-${a}-${b}-${p.slice(1, -1).join('-')}`);
  log('ping', `${nameOf(a)} → ${nameOf(b)}: contesta, por ${via.join(', ')}.`, true);
  G.busy = false;
}

// ---------- BPDU ----------
export async function hello() {
  if (G.busy) return;
  const alive = begin();
  if (G.S.mode === 'off') {
    beat('i', 'STP está <b>apagado</b>: los switches no mandan BPDU y nadie bloquea nada.');
    G.busy = false;
    return;
  }
  const t = topo();
  beat(1, `Cada <b>${2} segundos</b> la raíz manda una <b>BPDU</b> (hello) por sus puertos designados. Cada switch la reenvía por los suyos, sumando su coste.`);
  const order = managed().sort((x, y) => t.br[x.id].cost - t.br[y.id].cost);
  const levels = [...new Set(order.map((s) => t.br[s.id].cost))];
  for (const c of levels) {
    if (!alive()) return;
    const moves: Promise<void>[] = [];
    for (const s of order.filter((x) => t.br[x.id].cost === c)) {
      for (const p of s.ports) {
        const pi = t.ports[`${s.id}:${p.n}`];
        if (pi.role !== 'desig' || !pi.peer || !(isSw(G.S, pi.peer.dev) || sw(pi.peer.dev))) continue;
        moves.push(hop(s.id, pi.peer.dev, 'bpdu', `coste ${pi.send!.cost}`, 900, alive));
      }
    }
    await Promise.all(moves);
  }
  if (!alive()) return;
  const blk = Object.values(t.ports).filter((p) => p.role === 'alt' || p.role === 'backup');
  for (const p of blk) G.say = { ...G.say, [p.dev]: { k: 'warn', t: `${ifName(p.n)}: la oye, no reenvía` } };
  const show = blk[0] ?? Object.values(t.ports).find((p) => p.recv);
  if (show?.recv) G.bpdu = { ...show.recv, at: `${nameOf(show.dev)} ${ifName(show.n)}` };
  beat('✓', blk.length
    ? `Los puertos bloqueados <b>siguen recibiendo BPDU</b>: así saben que el camino principal vive. Si dejan de oírlas, se activan. Abajo tienes la BPDU que llega a ${nameOf(blk[0].dev)} ${ifName(blk[0].n)}.`
    : 'No hay puertos bloqueados: no hay bucles que cortar.');
  gev.add('bpdu');
  G.busy = false;
}

// ---------- elección paso a paso ----------
export async function elect() {
  if (G.busy) return;
  const alive = begin();
  if (G.S.mode === 'off') {
    beat('i', 'STP está <b>apagado</b>: no hay elección. Enciéndelo en el Panel del switch.');
    G.busy = false;
    return;
  }
  const t = topo();
  const bs = managed();
  const bid = (s: SSw) => `${s.prio}.${s.mac.toLowerCase().replace(/:/g, '').replace(/(.{4})(?=.)/g, '$1.')}`;
  beat(1, 'Al encenderse, cada switch <b>cree que es la raíz</b> y lo anuncia en sus BPDU: «raíz: yo».');
  for (const s of bs) G.say = { ...G.say, [s.id]: { k: 'ask', t: `raíz: ${bid(s)}` } };
  const moves: Promise<void>[] = [];
  for (const l of G.S.links.filter((x) => !x.down && isSw(G.S, x.a.dev) && isSw(G.S, x.b.dev)))
    moves.push(hop(l.a.dev, l.b.dev, 'bpdu', 'soy raíz', 1000, alive), hop(l.b.dev, l.a.dev, 'bpdu', 'soy raíz', 1000, alive));
  await Promise.all(moves);
  if (!alive()) return;
  await wait(900);
  const sorted = [...bs].sort((x, y) => (bidLess(x, y) ? -1 : 1));
  const win = sorted[0];
  const samePrio = sorted.length > 1 && sorted[1].prio === win.prio;
  beat(2, `Comparan las <b>BID</b> (prioridad, y si empatan, la MAC): gana la más baja. ${sorted.map((s) => `${s.name} <code>${bid(s)}</code>`).join(', ')}. ${samePrio ? 'Todas tienen la misma prioridad, así que decide la <b>MAC</b>: la del switch más viejo, casi siempre.' : 'Decide la <b>prioridad</b>.'}`);
  G.say = Object.fromEntries(bs.map((s) => [s.id, s.id === win.id ? { k: 'ok', t: 'RAÍZ' } : { k: 'no', t: `pierde: ${bid(s)}` }]));
  G.mark = { [win.id]: 'ok' };
  await wait(2600);
  if (!alive()) return;
  beat(3, 'Cada switch que no es raíz elige su <b>puerto raíz</b>: el de menor <b>coste</b> hasta la raíz (1 Gb/s cuesta 4; 100 Mb/s, 19). Empate: la BID del vecino, y luego el número de puerto.');
  G.say = Object.fromEntries(bs.map((s) => [s.id, s.id === win.id ? { k: 'ok', t: 'RAÍZ' } : { k: 'ask', t: `coste ${t.br[s.id].cost} por ${t.br[s.id].rp ? ifName(t.br[s.id].rp!) : 'ninguno'}` }]));
  G.mark = { [win.id]: 'ok', ...Object.fromEntries(Object.values(t.ports).filter((p) => p.role === 'root').map((p) => [p.key, 'ok'])) };
  await wait(2800);
  if (!alive()) return;
  beat(4, 'En cada cable entre switches, <b>un solo puerto designado</b>: el del switch que está más cerca de la raíz (empate: la BID más baja). Todos los puertos de la raíz son designados.');
  G.mark = { ...G.mark, ...Object.fromEntries(Object.values(t.ports).filter((p) => p.role === 'desig' && p.peer && isSw(G.S, p.peer.dev)).map((p) => [p.key, 'in'])) };
  await wait(2800);
  if (!alive()) return;
  const alt = Object.values(t.ports).filter((p) => p.role === 'alt' || p.role === 'backup');
  beat('✓', alt.length
    ? `Los puertos que no son raíz ni designados se <b>bloquean</b>: ${alt.map((p) => `${nameOf(p.dev)} ${ifName(p.n)}`).join(', ')}. Siguen oyendo BPDU, pero no pasan tramas. Ya no hay bucles.`
    : 'No sobra ningún puerto: esta red no tiene bucles.');
  G.mark = { ...G.mark, ...Object.fromEntries(alt.map((p) => [p.key, 'bad'])) };
  G.say = Object.fromEntries(bs.map((s) => [s.id, s.id === win.id ? { k: 'ok', t: 'RAÍZ' } : { k: 'no', t: `coste ${t.br[s.id].cost}` }]));
  gev.add('elect');
  G.busy = false;
}
