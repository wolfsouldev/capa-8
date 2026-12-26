// Animaciones y pruebas: abrir la página, ping, traceroute y mtr.
import { move, wait, UI } from '../shell/ui.svelte';
import { captured, ev, G, log, LOW, pos, type P } from './store.svelte';
import { END, ms, mtr, NN, ping, pmtu, trace, web, type Cfg, type Die, type End, type Flow, type Mode, type NId, type Page, type Ping, type Pkt, type Who } from '../../engine/dg';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-dg') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  const l = layer();
  if (l) l.innerHTML = '';
}
const cfg = () => $state.snapshot(G.S.c) as Cfg;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function env(k: string, text: string, big: boolean) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = text.length * 6.6 + 18, z = big ? 1.5 : 1;
  g.innerHTML = `<g transform="scale(${z})"><rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -7L0 3L12 -7" fill="none" stroke-width="1.8"/></g>${text ? `<g class="lb"><rect x="${-w / 2}" y="${-22 - 11 * z}" width="${w}" height="19" rx="9.5"/><text x="0" y="${-8.5 - 11 * z}" text-anchor="middle">${esc(text)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
let bn = 1;
const beat = (t: string, n: string | number = bn++) => { G.capN = String(n); G.cap = t; };
const len = (p: P[]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);
/** el enlace de reserva va por abajo */
const leg = (a: NId, z: NId): P[] => { const A = pos(a), Z = pos(z); return (a === 'r1' && z === 'r3') || (a === 'r3' && z === 'r1') ? [A, { x: A.x, y: LOW }, { x: Z.x, y: LOW }, Z] : [A, Z]; };
export const DIE: Record<Die, string> = { gw: 'nadie contesta', down: 'cable cortado', noroute: 'sin ruta', nohost: 'no hay nadie', ttl: 'caducado', big: 'no cabe', loss: 'perdido', fw: 'tirado', state: 'no lo conozco', echo: 'tirado' };
async function flyPkt(p: Pkt, text: string, ok: () => boolean) {
  // en un caso no se enseña dónde se pierde: solo sale y no vuelve
  const hide = G.S.blind && !!p.dead;
  if (hide && p.from !== 'ana' && p.from !== 'luis') return;
  const way = p.way.map((w) => w.n).slice(0, hide ? 2 : 7);
  const pts = way.slice(1).flatMap((z, i) => leg(way[i], z).slice(i ? 1 : 0));
  const k = hide ? 'lost' : p.dead ? 'spy' : p.to === 'ana' || p.to === 'luis' ? 'ans' : 'req';
  if (!ok()) return;
  const g = env(k, text, p.size > 1000);
  if (pts.length > 1) await move(g, pts, Math.min(1900, Math.max(260, len(pts) * 1.15)), ok);
  g.remove();
  if (p.dead && ok() && !G.S.blind) {
    G.mark = { ...G.mark, [p.dead.at]: 'bad' };
    const q = pos(p.dead.at);
    const d = env('lost', DIE[p.dead.code], p.size > 1000);
    await move(d, [q, { x: q.x, y: q.y + 62 }], 720, ok);
    d.remove();
  }
}
const SAY: Record<string, string> = { S: 'SYN', SA: 'SYN, ACK', R: 'RST', FA: 'FIN' };
const name = (p: Pkt) => (p.proto === 'ARP' ? '¿quién es la puerta?' : p.proto === 'DNS' ? (p.sp === 53 ? p.info.split(' ').at(-1)! : '¿notas?') : p.proto === 'ICMP' ? (p.icmp === 8 ? 'ping' : p.icmp === 0 ? 'respuesta' : p.icmp === 11 ? 'caducó' : 'aviso') : p.len ? (p.info === 'Client Hello' ? 'Client Hello' : `datos, ${p.size}`) : (SAY[p.f] ?? 'ACK'));
/** los paquetes que cuentan la historia, sin repetir */
function story(pk: Pkt[]): Pkt[] {
  const o: Pkt[] = [], n: Record<string, number> = {};
  for (const p of pk) {
    if (p.f === 'A' && !p.dead) continue;
    if (p.f === 'FA') continue;
    const k = `${p.from}|${p.proto}|${p.f}|${p.dead?.code ?? ''}|${p.icmp}|${p.info === 'Client Hello' ? 'h' : ''}`;
    n[k] = (n[k] ?? 0) + 1;
    if (n[k] > (p.dead ? 2 : 1)) continue;
    o.push(p);
    if (o.length >= 9) break;
  }
  return o;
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
  await wait(300);
  if (ok()) G.busy = false;
}
export const WHY: Record<End, string> = {
  ok: 'La página abre.', gw: 'Pregunta por su puerta de enlace y no contesta nadie. No sale ni del aula.', dns: 'No consigue la dirección. La web ni se ha enterado.', noroute: 'Un router no sabe por dónde seguir, y avisa.', nohost: 'El DNS le da una dirección donde no hay nadie.', loop: 'El paquete va y viene entre dos routers hasta que caduca.',
  timeout: 'Manda el primer SYN cuatro veces, y nadie contesta. <b>Silencio.</b>', refused: 'Le contestan al momento con un <b>RST</b>: el equipo está, pero en ese puerto no hay nadie.', stuck: 'El saludo va bien. Lo primero <b>grande</b> no llega, por mucho que se repita.', half: 'Recibe el SYN, ACK, pero nada de lo que manda después llega.', broken: 'Se pierden tantos que se rinde.', e500: 'La red lo ha entregado todo bien. Lo que falla es la aplicación.',
};
export function open(w: Who, page: Page = 'notas', byIp = false): Flow {
  const f = web(cfg(), w, page, { byIp });
  const pg = page === 'notas' ? 'https://notas' : 'http://notas/hola';
  captured(f.pk, `${NN[w]} abre ${pg}`, f);
  ev('open', `open-${w}`, `open-${w}-${page}-${f.code}`, `open-${page}-${f.code}`, ...(f.ok && f.t.total < 700 ? [`quick-${w}`] : f.ok ? [`slow-${w}`] : []));
  const good = f.ok && f.t.total < 700;
  const fin = () => { const t = `${NN[w]}, ${page}: ${END[f.code]}${f.ok ? ` en ${ms(f.t.total)}` : ''}`; G.last = { t, ok: good }; log(t + '.', good); };
  G.last = null;
  const ok = begin();
  if (!ok) return fin(), f;
  void (async () => {
    beat(`<b>${NN[w]}</b> abre <code>${pg}</code>.`);
    for (const p of story(f.pk)) { if (!ok()) return; await flyPkt(p, name(p), ok); }
    if (!ok()) return;
    G.mark = { ...G.mark, [w]: good ? 'ok' : 'bad' };
    fin();
    await finish(ok, (G.S.blind && (f.code === 'stuck' || f.code === 'half') ? 'El saludo va bien, y luego se queda esperando.' : WHY[f.code]) + (f.ok ? ` Ha tardado ${ms(f.t.total)}.` : ''), good);
  })();
  return f;
}
export function doPing(from: NId, to: NId, size = 56, df = false, count = 4): Ping {
  const c = cfg();
  const r = ping(c, from, to, { size, df, count });
  captured(r.pk, `ping de ${NN[from]} a ${NN[to]}`);
  const p = pmtu(c, from, to);
  const x = r.rows.find((k) => !k.ok);
  ev('ping', `ping-${from}`, `ping-${from}-${to}`, `ping-${from}-${to}-${r.ok ? 'ok' : 'no'}`, ...(df && size >= 1400 ? [`big-${r.ok ? 'ok' : 'no'}`] : []), ...(r.loss && r.ok ? ['ping-loss'] : []));
  if (df) { G.sizes = [...G.sizes.filter((s) => s.size !== size + 28), { size: size + 28, ok: r.ok, by: x?.by ?? '', mtu: x?.mtu ?? 0 }].sort((a, b) => a.size - b.size); if (r.ok && size + 28 === p && p < 1500) ev('mtu-found'); }
  const t = `Ping de ${NN[from]} a ${NN[to]}${size !== 56 ? `, ${size} bytes` : ''}: ${r.ok ? `${ms(r.avg)}${r.loss ? `, pierde el ${r.loss} %` : ''}` : x?.code === 'big' ? (x.by ? `no cabe, máximo ${x.mtu}` : 'sin respuesta') : 'sin respuesta'}`;
  const good = r.ok && !r.loss;
  const fin = () => { G.last = { t, ok: good }; log(t + '.', good); };
  G.last = null;
  const ok = begin();
  if (!ok || !r.pk.length) { fin(); if (ok) void finish(ok, 'Es más grande que la MTU de su propia tarjeta: no sale de aquí.', false); return r; }
  void (async () => {
    beat(`<b>${NN[from]}</b> manda un ping de ${size} bytes a <b>${NN[to]}</b>${df ? ', y pide que no lo partan' : ''}.`);
    for (const p of story(r.pk)) { if (!ok()) return; await flyPkt(p, p.icmp === 8 && size !== 56 ? `${p.size} bytes` : name(p), ok); }
    if (!ok()) return;
    G.mark = { ...G.mark, [from]: good ? 'ok' : 'bad' };
    fin();
    await finish(ok, r.ok ? (r.loss ? `Contesta, pero se pierde el ${r.loss} %.` : `Contesta en ${ms(r.avg)}.`) : x?.by ? `<b>${x.by}</b> avisa: ${DIE[x.code as Die]}${x.mtu ? `, como mucho ${x.mtu} bytes` : ''}.` : 'No contesta nadie, y nadie dice por qué.', good);
  })();
  return r;
}
export function doTrace(from: NId, to: NId, mode: Mode, long = false) {
  const c = cfg();
  const r = trace(c, from, to, mode);
  if (!long) captured(r.pk, `traceroute de ${NN[from]} a ${NN[to]}`);
  const m = long ? mtr(c, from, to) : null;
  G.tr = { from, to, mode: long ? 'icmp' : mode, hops: r.hops, m, ok: r.ok };
  const nodes = r.hops.map((h) => h.node).filter(Boolean);
  ev(long ? 'mtr' : 'trace', `${long ? 'mtr' : 'trace'}-${from}`, ...(long ? [] : [`trace-${mode}`, `trace-${mode}-${r.ok ? 'ok' : 'no'}`]), ...(new Set(nodes).size < nodes.length ? ['trace-loop'] : []), ...(r.ok && r.hops.some((h) => !h.node) ? ['trace-stars'] : []));
  return r;
}
