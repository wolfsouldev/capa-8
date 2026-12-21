// Animaciones del laboratorio de rutas: el ping salto a salto, con la decisión de cada router a la vista,
// la respuesta (o el aviso ICMP) de vuelta, y el traceroute.
import { move, wait } from '../shell/ui.svelte';
import { G, gev, node, nameOf, log, notePing, edge, byIp } from './store.svelte';
import { ping as pingE, trace as traceE, matching, segOf, ifOf, codeOf, cidr, NULL0, type Walk, type Hop } from '../../engine/rt';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-rt') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  G.dec = null;
  G.hot = [];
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
function begin() {
  cancel();
  const my = tok;
  G.busy = true;
  G.mark = {};
  return () => my === tok;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
/** los puntos del tramo entre dos equipos, por su segmento */
function legPts(a: string, b: string, seg: string) {
  const A = node(a)!,
    B = node(b)!;
  const s = segOf(G.S, seg)!;
  if (s.kind === 'p2p') return [edge(A, B), edge(B, A)];
  const sw = { x: s.x!, y: s.y! };
  return [edge(A, sw), sw, edge(B, sw)];
}
const segBetween = (h: Hop, next: Hop) => ifOf(node(h.node)!, h.out!)!.seg ?? ifOf(node(next.node)!, next.in!)!.seg;

/** el texto de la decisión de un router */
function decide(h: Hop, dst: string): string {
  const n = node(h.node)!;
  const rows = matching(G.S, n, dst);
  G.dec = { node: h.node, dst, rows, end: h.out === NULL0 ? 'null0' : rows.length ? undefined : 'none' };
  if (!rows.length) return `<b>${n.name}</b> busca <code>${dst}</code> en su tabla y <b>no encuentra nada</b>: ni una ruta concreta ni una por defecto.`;
  const w = rows[0];
  const list = rows.map((e) => `<code>${cidr(e.dst, e.prefix)}</code> (${codeOf(e)})`).join(', ');
  const win = rows.length > 1 ? ` Gana la más larga, <b>/${w.prefix}</b>.` : '';
  if (h.out === NULL0) return `<b>${n.name}</b> busca <code>${dst}</code>: coinciden ${list}.${win} Esa ruta va a <b>Null0</b>: el paquete se tira y avisa al origen.`;
  if (w.code === 'C') return `<b>${n.name}</b> busca <code>${dst}</code>: coinciden ${list}.${win} Es una red <b>conectada</b>: se lo entrega directamente por ${h.out}.`;
  return `<b>${n.name}</b> busca <code>${dst}</code>: coinciden ${list}.${win} Sale por <b>${h.out}</b> hacia <code>${h.nh}</code>.`;
}
/** anima un camino; devuelve false si se cancela */
async function run(w: Walk, dst: string, k: string, label: string, alive: () => boolean, o: { explain?: boolean; max?: number } = {}) {
  const hs = w.hops;
  const max = o.max ?? 9;
  for (let i = 0; i < hs.length - 1 && i < max; i++) {
    if (!alive()) return false;
    const h = hs[i];
    const n = node(h.node)!;
    if (o.explain && n.kind === 'router') {
      beat(i + 1, decide(h, dst));
      G.say = { [h.node]: { k: 'ask', t: `TTL ${h.ttl}` } };
      await wait(1500);
      if (!alive()) return false;
    }
    const seg = segBetween(h, hs[i + 1]);
    G.hot = [seg];
    const g = env(k, i === 0 ? label : '');
    await move(g, legPts(h.node, hs[i + 1].node, seg), 620, alive);
    g.remove();
  }
  G.hot = [];
  return alive();
}

// ---------- ping ----------
export async function ping(a: string, dst: string) {
  if (G.busy) return;
  const alive = begin();
  const p = pingE(G.S, a, dst);
  const target = byIp(dst);
  const tn = target?.name ?? dst;
  if (p.res === 'self') {
    beat('i', `<code>${dst}</code> es una IP del propio <b>${nameOf(a)}</b>.`);
    G.busy = false;
    return;
  }
  beat(1, `<b>${nameOf(a)}</b> manda un ping a <b>${tn}</b> (<code>${dst}</code>) desde <code>${p.src}</code>. Cada router mira solo el <b>destino</b> y decide el siguiente salto con su tabla.`);
  await wait(1000);
  const loops = p.fwd.hops.length > 12;
  if (!(await run(p.fwd, dst, 'echo', 'echo', alive, { explain: true, max: loops ? 8 : 40 }))) return;
  const last = p.fwd.hops[Math.min(p.fwd.hops.length - 1, loops ? 8 : 40)];
  const e = p.fwd.end;
  if (e.k !== 'ok') {
    if (loops) beat('✕', `Y así sin parar: los routers se pasan el paquete el uno al otro. Es un <b>bucle de enrutamiento</b>; solo el <b>TTL</b> lo detiene: al llegar a 0, <b>${nameOf(e.k === 'self' ? a : e.at)}</b> lo tira.`);
    else if (e.k === 'arp') beat('✕', `<b>${nameOf(e.at)}</b> manda el paquete a <code>${e.ip}</code>, pero en esa red <b>nadie tiene esa IP</b>: el paquete no sale.`);
    else if (e.k === 'no-route' || e.k === 'null0') beat('✕', decide(last, dst));
    G.mark = { [e.k === 'self' ? a : e.at]: 'bad' };
    await wait(1600);
    if (!alive()) return;
    if (p.res !== 'timeout' && p.back) {
      beat('↩', `<b>${nameOf(p.from!)}</b> avisa al origen con un ICMP <b>${p.res === 'ttl' ? 'Time Exceeded' : 'Destination Unreachable'}</b> desde <code>${p.fromIp}</code>.`);
      if (!(await run(p.back, p.src, 'err', 'ICMP', alive))) return;
    } else if (p.back && e.k !== 'arp') {
      beat('✕', `<b>${nameOf(p.from ?? (e.k === 'self' ? a : e.at))}</b> intenta avisar, pero <b>su aviso tampoco vuelve</b>. El ping solo ve silencio: timeout.`);
      await run(p.back, p.src, 'err', 'ICMP', alive);
    }
    finish(a, dst, p.res, p.why);
    return;
  }
  G.mark = { [e.at]: 'ok' };
  beat(2, `Llega a <b>${tn}</b>. Ahora contesta: la respuesta va a <code>${p.src}</code> y hace <b>su propio camino</b>, con las tablas de los routers de vuelta.`);
  await wait(1200);
  if (!alive()) return;
  if (!(await run(p.back!, p.src, 'pong', 'reply', alive, { explain: true }))) return;
  if (p.res !== 'ok') {
    const b = p.back!.end;
    if (b.k !== 'ok' && b.k !== 'self') G.mark = { ...G.mark, [b.at]: 'bad' };
    beat('✕', `La ida llegó, pero <b>la vuelta no</b>: ${p.why.split(': ').slice(1).join(': ')}. Para el que hace ping, es un timeout.`);
  } else {
    G.mark = { [a]: 'ok', [e.at]: 'ok' };
    beat('✓', `Contesta. Ida y vuelta: <b>cada router del camino</b> sabía llegar al destino… y los de la vuelta, al origen.`);
  }
  finish(a, dst, p.res, p.why);
}
function finish(a: string, dst: string, res: ReturnType<typeof pingE>['res'], why: string) {
  G.dec = null;
  G.say = {};
  notePing(a, dst, res);
  log('ping', `${nameOf(a)} → ${byIp(dst)?.name ?? dst}: ${res === 'ok' ? 'contesta' : why}.`, res === 'ok');
  G.busy = false;
}

// ---------- traceroute ----------
export async function traceroute(a: string, dst: string) {
  if (G.busy) return;
  const alive = begin();
  const t = traceE(G.S, a, dst, 10);
  beat(1, `<b>traceroute</b> manda paquetes con TTL 1, 2, 3… Cada router que lo deja a 0 avisa, y así se descubre el camino.`);
  await wait(1100);
  const seen: string[] = [];
  for (const l of t.lines) {
    if (!alive()) return;
    if (l.node) {
      G.mark = { ...G.mark, [l.node]: l.mark ? 'bad' : 'ok' };
      seen.push(`${l.ttl} ${nameOf(l.node)}${l.mark ? ' (!N)' : ''}`);
    } else seen.push(`${l.ttl} * * *`);
    beat(l.ttl, `TTL ${l.ttl}: ${l.node ? `contesta <b>${nameOf(l.node)}</b> desde <code>${l.ip}</code>${l.mark ? ', con «red inalcanzable» (!N)' : ''}` : 'no contesta nadie (* * *)'}.`);
    await wait(900);
  }
  if (!alive()) return;
  beat(t.done ? '✓' : '✕', `Camino: ${seen.join(', ')}${t.done ? '' : '. A partir de ahí, silencio: el paquete o el aviso se pierden'}.`);
  gev.add('trace');
  gev.add(`trace-${a}-${byIp(dst)?.id ?? dst}`);
  if (t.lines.filter((x) => x.node).length >= 3 && new Set(t.lines.map((x) => x.node).filter(Boolean)).size < t.lines.filter((x) => x.node).length) gev.add('trace-loop');
  log('ping', `traceroute ${nameOf(a)} → ${byIp(dst)?.name ?? dst}: ${t.lines.length} saltos${t.done ? '' : ', sin llegar'}.`, t.done && !t.lines.some((x) => x.mark));
  G.busy = false;
}
