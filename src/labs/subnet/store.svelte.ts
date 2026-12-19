// Estado del laboratorio de subredes (módulo 11): el plano del bloque, la calculadora, los routers de la escuela
// y el terminal de cada equipo.
import { SvelteSet } from 'svelte/reactivity';
import { SimNet, type NetSpec } from '../../engine/term/net';
import type { RunResult, Line, Seg as TSeg } from '../../engine/term/shell';
import { kindOf } from '../../engine/ipv4';
import {
  splitLeaf, joinLeaf, contains, has, leavesFrom, vlsm, checkPlan, planOk, planWorks, free, freeCount, key, parent, sibling, size, usable, firstHost, lastHost, bcast, maskTxt,
  subnets, count, aggregate, parseBlock, prefixFor, reach, owner, table, lpm, overlaps, isIp, netOf, sameNet, aligned, rtrOf, segOf, n2ip, ip2n,
  type Block, type Leaf, type Need, type Net, type Router, type Reach, type Route,
} from '../../engine/subnet';
import { BASE, NEEDS, bareNet, applyPlan, planOf, goodNet, right, routeTxt, needsWith, bigDrill, type DQ } from './scene';
import { toast } from '../shell/ui.svelte';

export interface SnS {
  v: 1;
  base: Block;
  needs: Need[];
  /** el bloque partido: cada hoja, con su dueño si lo tiene */
  leaves: Leaf[];
  calc: { net: string; p: number; np: number };
  drill: DQ[] | null;
  /** respuestas comprobadas de los ejercicios */
  ans: Record<number, string>;
  net: Net;
  /** las necesidades son las de la escuela: el plano se puede llevar a los routers */
  school: boolean;
  /** equipo cuyo terminal se ve: dir (PC de Dirección), r1, r2 o core */
  term: string;
  /** se puede usar el botón «Repartir con VLSM» */
  auto: boolean;
}
export function blank(): SnS {
  return { v: 1, base: { ...BASE }, needs: structuredClone(NEEDS), leaves: [{ ...BASE }], calc: { net: '192.168.10.0', p: 24, np: 26 }, drill: null, ans: {}, net: bareNet(), school: true, term: 'dir', auto: true };
}
/** estado con cambios: o = campos de SnS */
export const make = (o: Partial<SnS> = {}): SnS => ({ ...blank(), ...o });
/** la escuela con el plano bueno hecho y llevado a los routers */
export function done(o: Partial<SnS> = {}): SnS {
  const s = blank();
  s.leaves = leavesFrom(s.base, vlsm(s.base, s.needs).map((x) => ({ b: x.b!, own: x.id })));
  s.net = goodNet();
  return { ...s, ...o };
}

// ---------- estado vivo ----------
export type Mark = 'ok' | 'bad' | 'in' | 'warn';
export interface Probe {
  id: number;
  from: string;
  dst: string;
  res: Reach['res'];
  txt: string;
}
export const G = $state({
  S: blank(),
  /** hoja elegida en el plano */
  sel: null as string | null,
  /** trozo del plano que se ve de cerca (null: el bloque entero) */
  zoom: null as string | null,
  /** subred elegida en la calculadora */
  row: 0,
  /** equipo o router elegido en el mapa */
  node: null as string | null,
  /** router que se ve en el panel y pestaña */
  rtr: 'r1',
  tab: 'ifs' as 'ifs' | 'routes' | 'hosts',
  busy: false,
  cap: '',
  capN: 'i',
  mark: {} as Record<string, Mark>,
  hist: [] as Probe[],
  /** resultado de «Comprobar todo»: [desde, hacia, ok] */
  grid: null as null | { from: string; to: string; res: Reach['res'] }[],
  evlog: [] as string[],
});
export const gev = new SvelteSet<string>();
export function ev(e: string) {
  gev.add(e);
  G.evlog.push(e);
  if (G.evlog.length > 600) G.evlog.splice(0, 200);
}
/** ¿pasó `b` después de la última vez que pasó `a`? */
export function after(a: string, b: string) {
  const i = G.evlog.lastIndexOf(a);
  return i >= 0 && G.evlog.lastIndexOf(b) > i;
}
export function resetLive() {
  G.sel = null;
  G.zoom = null;
  G.row = 0;
  G.node = null;
  G.rtr = 'r1';
  G.tab = 'ifs';
  G.busy = false;
  G.cap = '';
  G.capN = 'i';
  G.mark = {};
  G.hist = [];
  G.grid = null;
  G.evlog = [];
  gev.clear();
}

// ---------- el plano ----------
export const needOf = (id?: string) => G.S.needs.find((n) => n.id === id);
export const leafOf = (k: string | null) => (k ? G.S.leaves.find((l) => key(l) === k) : undefined);
export const checks = () => checkPlan(G.S.needs, G.S.leaves);
export const freeAddr = () => freeCount(G.S.base, G.S.leaves.filter((l) => l.own));
function afterPlan() {
  const ls = G.S.leaves;
  if (planWorks(G.S.needs, ls)) ev('plan-works');
  if (planOk(G.S.needs, ls)) ev('plan-ok');
  if (planOk(G.S.needs, ls) && ls.every((l) => l.own)) ev('plan-full');
}
export function selLeaf(k: string) {
  G.sel = k;
  ev('sel-leaf');
  ev('sel-leaf-' + k);
}
export function split(k: string) {
  const l = leafOf(k);
  if (!l) return;
  if (l.p >= 30) return toast('Un /30 ya es lo más pequeño que se usa: 2 direcciones útiles, para unir dos routers.', 'e');
  const out = splitLeaf(G.S.leaves, k);
  if (!out) return;
  G.S.leaves = out;
  G.sel = key({ net: l.net, p: l.p + 1 });
  ev('split');
  ev('split-' + k);
  ev('split-p' + (l.p + 1));
  afterPlan();
}
export function join(k: string) {
  const l = leafOf(k);
  if (!l) return;
  const out = joinLeaf(G.S.leaves, k);
  if (!out) {
    const s = key(sibling(l));
    return toast(`Solo se junta con su pareja, ${s}, y esa está partida. Junta antes sus trozos.`, 'e');
  }
  G.S.leaves = out;
  G.sel = key(parent(l));
  ev('join');
  ev('join-' + G.sel);
  afterPlan();
}
export function give(k: string, need: string) {
  const l = leafOf(k);
  const nd = needOf(need);
  if (!l || !nd) return;
  for (const x of G.S.leaves) if (x.own === need) delete x.own;
  l.own = need;
  ev('give');
  ev('give-' + need);
  ev(`give-${need}-${k}`);
  if (usable(l.p) < nd.n) ev('give-small');
  afterPlan();
}
export function unown(k: string) {
  const l = leafOf(k);
  if (!l?.own) return;
  delete l.own;
  ev('unown');
  afterPlan();
}
export function autoPlan() {
  const r = vlsm(G.S.base, G.S.needs);
  if (r.some((x) => !x.b)) return toast('No cabe: el bloque es demasiado pequeño para todo lo que se pide.', 'e');
  G.S.leaves = leavesFrom(G.S.base, r.map((x) => ({ b: x.b!, own: x.id })));
  G.sel = null;
  ev('auto-vlsm');
  afterPlan();
}
export function resetPlan() {
  G.S.leaves = [{ ...G.S.base }];
  G.sel = key(G.S.base);
  ev('plan-reset');
}
/** parte todo el bloque en trozos iguales de /p (y quita los dueños); como mucho 256 trozos */
export const EQUAL_MAX = 8;
export function equal(p: number) {
  if (p < G.S.base.p || p > 30 || p > G.S.base.p + EQUAL_MAX) return;
  G.zoom = null;
  G.S.leaves = subnets(G.S.base, p, 4096);
  G.sel = null;
  ev('equal-' + p);
}

/** otro bloque para la escuela (las mismas seis redes, con estos tamaños): el plano, los routers y el mapa empiezan de cero */
export function setBlock(txt: string, sizes: Record<string, number>): string | null {
  const b = parseBlock(txt, false);
  if (!b) return 'Escribe el bloque con su prefijo, por ejemplo 10.34.0.0/16.';
  if (!parseBlock(txt, true)) return `${txt.trim()} no es el principio de su bloque: el bloque es ${b.net}/${b.p}.`;
  if (b.p < 8 || b.p > 28) return 'Usa un bloque entre /8 y /28.';
  if (has(b, '10.255.0.1') || has(b, '10.255.0.2')) return 'Ese bloque pisa 10.255.0.0/30, el enlace de R1 con el nodo. Elige otro.';
  const needs = needsWith(sizes);
  if (needs.some((n) => !Number.isFinite(n.n) || n.n < 1)) return 'Cada red necesita al menos 1 dirección.';
  G.S = { ...G.S, base: b, needs, leaves: [{ ...b }], net: bareNet(b), school: true, auto: true };
  G.sel = key(b);
  G.zoom = null;
  G.grid = null;
  G.hist = [];
  G.mark = {};
  ev('base-set');
  ev('base-' + key(b));
  if (b.p < 24) ev('base-big');
  const want = needs.reduce((a, n) => a + size(prefixFor(n.n)), 0);
  if (want > size(b.p)) toast(`Ojo: hacen falta ${want.toLocaleString('es')} direcciones en bloques y ${key(b)} tiene ${size(b.p).toLocaleString('es')}. Algo no va a caber.`, 'e');
  else toast(`Bloque ${key(b)}: ${size(b.p).toLocaleString('es')} direcciones para repartir. El mapa y los routers empiezan de cero con él.`, 'g');
  return null;
}
/** vuelve al bloque y los tamaños de la escuela */
export const schoolBlock = () => setBlock(`${BASE.net}/${BASE.p}`, Object.fromEntries(NEEDS.map((n) => [n.id, n.n])));

/** deja ese trozo como hoja del plano, partiendo lo que haga falta, y lo elige */
export function carve(txt: string): string | null {
  const b = parseBlock(txt, false);
  const base = G.S.base;
  if (!b) return `Escribe el trozo con su prefijo, por ejemplo ${n2ip(ip2n(base.net) + size(Math.min(30, base.p + 2)))}/${Math.min(30, base.p + 2)}.`;
  if (!parseBlock(txt, true)) return `${txt.trim()} no es el principio de un trozo: con /${b.p} sería ${b.net}/${b.p}.`;
  if (!contains(base, b)) return `${key(b)} no está dentro del bloque ${key(base)}.`;
  if (b.p > 30) return 'Lo más pequeño que se reparte es un /30.';
  let l = G.S.leaves.find((x) => contains(x, b));
  if (!l) return `${key(b)} ya está partido en trozos más pequeños. Júntalos o elige uno de ellos.`;
  if (l.own && l.p < b.p) return `${key(b)} está dentro de ${key(l)}, que es de ${needOf(l.own)?.name}. Quítaselo antes de partirlo.`;
  let leaves = G.S.leaves;
  while (l.p < b.p) {
    leaves = splitLeaf(leaves, key(l))!;
    l = leaves.find((x) => contains(x, b))!;
  }
  G.S.leaves = leaves;
  G.sel = key(b);
  G.zoom = b.p - G.S.base.p > 4 ? key(parent(parent(b))) : null;
  ev('carve');
  ev('carve-' + key(b));
  afterPlan();
  return null;
}
/** ver de cerca un trozo (k) o el bloque entero (null) */
export function zoomTo(k: string | null) {
  G.zoom = k && k !== key(G.S.base) ? k : null;
  ev('zoom');
  if (k) ev('zoom-' + k);
}

// ---------- calculadora ----------
export function setCalc(net: string, p: number, np: number) {
  if (!isIp(net) || p < 0 || p > 30) return;
  np = Math.max(p, Math.min(30, np));
  G.S.calc = { net: netOf(net, p), p, np };
  G.row = 0;
  ev('calc');
  ev(`calc-${p}-${np}`);
  ev('calc-np' + np);
}
export function pickRow(k: number) {
  G.row = k;
  ev('row');
  ev('row-' + k);
}
/** elige en la tabla la subred en la que cae esa IP */
export function findIp(ip: string): string | null {
  const c = G.S.calc;
  const ipt = ip.trim();
  if (!isIp(ipt)) return 'Escribe una IPv4, por ejemplo ' + n2ip(ip2n(c.net) + 77 * Math.max(1, size(c.p) / 256)) + '.';
  if (!has({ net: c.net, p: c.p }, ipt)) return `${ipt} no está dentro de ${c.net}/${c.p}.`;
  G.row = Math.floor((ip2n(ipt) - ip2n(c.net)) / size(c.np));
  ev('find-ip');
  return null;
}
/** ejercicios nuevos, con bloques grandes */
export function newDrill() {
  G.S.drill = bigDrill();
  G.S.ans = {};
  ev('drill-new');
}
export function answer(i: number, txt: string) {
  const q = G.S.drill?.[i];
  if (!q) return false;
  const ok = right(q, txt);
  if (ok) {
    G.S.ans = { ...G.S.ans, [i]: txt.trim() };
    ev('drill-ok');
    ev('drill-ok-' + i);
    if (G.S.drill!.every((_, k) => G.S.ans[k] != null)) ev('drill-done');
  } else ev('drill-miss');
  return ok;
}

// ---------- routers ----------
export const rtr = (id: string) => rtrOf(G.S.net, id);
export const seg = (id: string) => segOf(G.S.net, id);
/** nombre corto de un sitio del mapa (red o router) */
export const placeName = (id: string) => (id === 'core' ? 'Nodo UMCC' : (rtr(id)?.name ?? seg(id)?.host?.name ?? seg(id)?.name ?? id));
export function applyNow() {
  if (!G.S.school) return;
  const plan = planOf(G.S.leaves);
  const miss = G.S.needs.filter((n) => !plan[n.id]);
  G.S.net = applyPlan(G.S.net, plan);
  G.grid = null;
  ev('apply-plan');
  if (miss.length) toast(`Aplicado. Sin red en el plano: ${miss.map((m) => m.name).join(', ')}. Esas interfaces quedan sin IP.`, 'e');
  else toast('Plano aplicado: cada interfaz con la primera útil de su red y cada equipo con la última.', 'g');
}
/** IP y prefijo de una interfaz; '' la deja sin IP */
export function setIf(rid: string, name: string, ip: string, p: number): string | null {
  const r = rtr(rid);
  const i = r?.ifs.find((x) => x.name === name);
  if (!r || !i) return 'No existe esa interfaz.';
  if (ip && !isIp(ip)) return 'Esa IP no es válida.';
  if (ip && (p < 8 || p > 30)) return 'Usa un prefijo entre /8 y /30.';
  if (ip && (ip === netOf(ip, p) || ip === n2ip(ip2n(netOf(ip, p)) + size(p) - 1))) return `${ip} es la dirección de red o de broadcast de ${netOf(ip, p)}/${p}: no vale para una interfaz.`;
  i.ip = ip;
  i.p = p;
  G.grid = null;
  ev('if-save');
  ev(`if-${rid}-${name}`);
  const ov = overlaps(r);
  if (ov.length) ev('overlap');
  return null;
}
export function setHost(sid: string, ip: string, p: number, gw: string): string | null {
  const s = seg(sid);
  if (!s?.host) return 'Esa red no tiene equipo.';
  if (ip && !isIp(ip)) return 'Esa IP no es válida.';
  if (gw && !isIp(gw)) return 'El gateway no es una IP válida.';
  s.host.ip = ip;
  s.host.p = p;
  s.host.gw = gw;
  G.grid = null;
  ev('host-save');
  ev('host-' + sid);
  return null;
}
export function addRoute(rid: string, dst: string, via: string): string | null {
  const r = rtr(rid);
  if (!r) return 'No existe ese router.';
  const d = dst.trim() === 'default' || dst.trim() === '0.0.0.0/0' ? { net: '0.0.0.0', p: 0 } : parseBlock(dst, true);
  if (!d) {
    const loose = parseBlock(dst, false);
    return loose ? `${dst} no es el principio de su red: la red es ${loose.net}/${loose.p}.` : 'Escribe la red así: 192.168.10.0/24 (o default).';
  }
  via = via.trim();
  if (via !== 'blackhole') {
    if (!isIp(via)) return 'El siguiente salto tiene que ser una IP (o blackhole).';
    if (!r.ifs.some((i) => isIp(i.ip) && sameNet(i.ip, via, i.p))) return `Nexthop has invalid gateway: ${via} no está en ninguna red de ${r.name}.`;
  }
  if (r.routes.some((x) => x.net === d.net && x.p === d.p)) return `Ya hay una ruta para ${d.p === 0 ? 'default' : `${d.net}/${d.p}`}: bórrala antes (File exists).`;
  r.routes.push({ net: d.net, p: d.p, via });
  G.grid = null;
  ev('route-add');
  ev('route-add-' + rid);
  ev(`route-add-${rid}-${d.net}/${d.p}`);
  if (via === 'blackhole') ev('bh-' + rid);
  return null;
}
export function delRoute(rid: string, k: number) {
  const r = rtr(rid);
  if (!r || !r.routes[k]) return;
  const x = r.routes.splice(k, 1)[0];
  G.grid = null;
  ev('route-del');
  ev('route-del-' + rid);
  ev(`route-del-${rid}-${x.net}/${x.p}`);
}
/** a quién se le puede hacer una prueba: los equipos de prueba con IP */
/** direcciones de ejemplo del bloque de ahora: en 192.168.10.0/24 son las de siempre (.77, .200, .253…) */
export function sample() {
  const b = G.S.base;
  const f = ip2n(b.net);
  const N = size(b.p);
  const at = (x: number) => n2ip(f + Math.floor((N * x) / 256));
  const host = (id: string, x: number) => {
    const h = seg(id)?.host;
    return h && isIp(h.ip) ? h.ip : at(x);
  };
  return {
    B: key(b),
    halves: `${b.net}/${b.p + 1} ${n2ip(f + N / 2)}/${b.p + 1}`,
    p2: Math.min(30, b.p + 2),
    sizes: G.S.needs.map((n) => n.n).join(' '),
    ex: `${at(77)}/${Math.min(30, b.p + 3)}`,
    get: at(200),
    hole: n2ip(f + N - 3),
    wifi: host('wifi', 126),
    aula: host('aula', 190),
    taller: host('taller', 246),
  };
}
export const targets = () => G.S.net.segs.filter((s) => s.host && isIp(s.host.ip));
/** anota los eventos de una prueba */
export function noteReach(from: string, dst: string, r: Reach, via = 'map') {
  const o = owner(G.S.net, dst);
  const to = o?.seg?.id ?? o?.r?.id ?? 'x';
  ev('ping');
  ev(`ping-${r.res}`);
  ev(`ping-${from}-${r.res}`);
  ev(`ping-${from}-${to}-${r.res}`);
  ev(`ping-to-${to}-${r.res}`);
  ev('via-' + via);
}
export function checkAll() {
  const n = G.S.net;
  const hs = n.segs.filter((s) => s.host);
  const out: { from: string; to: string; res: Reach['res'] }[] = [];
  for (const a of [...hs.map((h) => h.id), 'core'])
    for (const b of hs) {
      if (a === b.id) continue;
      out.push({ from: a, to: b.id, res: isIp(b.host!.ip) ? reach(n, a, b.host!.ip).res : 'no-host' });
    }
  G.grid = out;
  ev('check-all');
  if (out.every((x) => x.res === 'ok')) ev('check-all-ok');
}

// ---------- terminal ----------
const MAC = (rid: string, k: number) => `52:54:00:${(0x10 + rid.length).toString(16)}:${(0x20 + rid.charCodeAt(0)).toString(16).slice(-2)}:${(0x30 + k).toString(16)}`;
export const TERMS: { id: string; name: string }[] = [
  { id: 'dir', name: 'PC de Dirección' },
  { id: 'r1', name: 'R1 (router de la escuela)' },
  { id: 'r2', name: 'R2 (router del taller)' },
  { id: 'core', name: 'Nodo UMCC' },
];
const HN: Record<string, string> = { dir: 'pc-direccion', r1: 'r1', r2: 'r2', core: 'nodo-umcc' };
export function termNet(): SimNet {
  const id = G.S.term;
  const r = rtr(id);
  const h = seg('dir')?.host;
  const ip = r ? (r.ifs[0]?.ip ?? '') : (h?.ip ?? '');
  const spec: NetSpec = {
    hostname: HN[id] ?? id,
    user: r ? 'admin' : 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: MAC(id, 0), ip, prefix: r ? r.ifs[0].p : (h?.p ?? 24), up: true, carrier: true, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true, dhcp: false },
    gw: r ? '' : (h?.gw ?? ''),
    dns: [],
    search: 'escuela.lab',
    lan: [],
    internet: false,
    wan: [],
    zone: {},
    hosts: {},
    lanMs: 0.4,
  };
  return new SimNet(spec);
}

const Lx = (...s: (string | TSeg)[]): Line => s.map((x) => (typeof x === 'string' ? [x] : x));
const pl = (t: string): Line => [[t]];
const er = (t: string): Line => [[t, 'err']];
const mu = (t: string): Line => [[t, 'mute']];
const one = (cmd: string, args: string[], lines: Line[], ok = true): RunResult => ({ cmd, args, chunks: [{ lines }], ok });
const pad = (s: string, n: number) => s + ' '.repeat(Math.max(1, n - s.length));
const tag = (ip: string) => (kindOf(ip) === 'privada' ? 'Private Internet' : '');
const cls = (ip: string) => {
  const a = +ip.split('.')[0];
  return a < 128 ? 'A' : a < 192 ? 'B' : a < 224 ? 'C' : 'D';
};

/** cosas del equipo cuyo terminal se ve: sus interfaces y su tabla */
interface TIf {
  name: string;
  ip: string;
  p: number;
  seg?: string;
}
function myIfs(id: string): TIf[] {
  const r = rtr(id);
  if (r) return r.ifs;
  const h = seg(id)?.host;
  return h ? [{ name: 'eth0', ip: h.ip, p: h.p, seg: id }] : [];
}
type TRt = { net: string; p: number; dev?: string; via?: string; src?: string };
function myTable(id: string): TRt[] {
  const r = rtr(id);
  if (r) return table(r);
  const h = seg(id)?.host;
  if (!h || !isIp(h.ip)) return [];
  const t: TRt[] = [{ net: netOf(h.ip, h.p), p: h.p, dev: 'eth0', src: h.ip }];
  if (h.gw && sameNet(h.gw, h.ip, h.p)) t.push({ net: '0.0.0.0', p: 0, via: h.gw });
  return t;
}
const devFor = (id: string, via: string) => myIfs(id).find((i) => isIp(i.ip) && sameNet(i.ip, via, i.p))?.name ?? 'eth0';
function routeLines(id: string): Line[] {
  const t = myTable(id);
  const out: Line[] = [];
  const st = t.filter((r) => !r.dev);
  const con = t.filter((r) => r.dev);
  for (const r of st.filter((x) => x.p === 0)) out.push(r.via === 'blackhole' ? Lx(['blackhole default', 'key']) : Lx(['default', 'key'], ' via ', [r.via!, 'val'], ` dev ${devFor(id, r.via!)}`));
  const rest = [...con, ...st.filter((x) => x.p !== 0)].sort((a, b) => ip2n(a.net) - ip2n(b.net) || a.p - b.p);
  for (const r of rest) {
    if (r.via === 'blackhole') out.push(Lx(['blackhole ', 'bad'], [`${r.net}/${r.p}`, 'key']));
    else if (r.dev) out.push(Lx([`${r.net}/${r.p}`, 'key'], ` dev ${r.dev} proto kernel scope link src `, [r.src!, 'val']));
    else out.push(Lx([`${r.net}/${r.p}`, 'key'], ' via ', [r.via!, 'val'], ` dev ${devFor(id, r.via!)}`));
  }
  return out.length ? out : [mu('(la tabla está vacía: este equipo no tiene IP)')];
}
function addrLines(id: string, brief: boolean): Line[] {
  const ifs = myIfs(id);
  if (brief) return [Lx([pad('lo', 17), 'key'], [pad('UNKNOWN', 15), 'mute'], ['127.0.0.1/8', 'val']), ...ifs.map((i) => Lx([pad(i.name, 17), 'key'], [pad('UP', 15), 'ok'], [i.ip ? `${i.ip}/${i.p}` : '', 'val']))];
  const out: Line[] = [Lx('1: ', ['lo', 'key'], ': <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN'), pl('    inet 127.0.0.1/8 scope host lo')];
  ifs.forEach((i, k) => {
    out.push(Lx(`${k + 2}: `, [i.name, 'key'], ': <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state ', ['UP', 'ok']));
    out.push(pl(`    link/ether ${MAC(id, k)} brd ff:ff:ff:ff:ff:ff`));
    if (i.ip) out.push(Lx('    inet ', [`${i.ip}/${i.p}`, 'val'], ` brd ${n2ip(ip2n(netOf(i.ip, i.p)) + size(i.p) - 1)} scope global ${i.name}`));
  });
  return out;
}
/** IP de cada router por el que pasa un camino (la de la interfaz por la que entra) */
function hopIps(path: string[], from: string): string[] {
  const n = G.S.net;
  const ips: string[] = [];
  path.forEach((id, k) => {
    const r = rtrOf(n, id);
    if (!r || (k === 0 && id === from)) return;
    const prev = path[k - 1];
    ips.push(r.ifs.find((i) => i.seg === prev)?.ip ?? r.ifs[0].ip);
  });
  return ips;
}
function srcIp(from: string) {
  const r = rtr(from);
  return r ? (r.ifs.find((i) => isIp(i.ip))?.ip ?? '') : (seg(from)?.host?.ip ?? '');
}
/** ¿puede salir el paquete del propio equipo? (si no, el sistema ni lo envía) */
function localFail(from: string, dst: string): string | null {
  const t = myTable(from);
  if (!t.length) return 'connect: Network is unreachable';
  if (myIfs(from).some((i) => i.ip === dst)) return null;
  const r = lpm(t, dst);
  if (!r) return 'connect: Network is unreachable';
  if (r.via === 'blackhole') return 'connect: Invalid argument';
  return null;
}

function doPing(args: string[], from: string): RunResult {
  const a = args.filter((x) => !x.startsWith('-') && !/^\d+$/.test(x));
  const ci = args.indexOf('-c');
  const c = Math.max(1, Math.min(5, ci >= 0 ? +args[ci + 1] || 4 : 4));
  const dst = a[0];
  if (!dst) return one('ping', args, [pl('ping: usage error: Destination address required')], false);
  if (!isIp(dst)) return one('ping', args, [er(`ping: ${dst}: Name or service not known`)], false);
  const lf = localFail(from, dst);
  if (lf) {
    noteReach(from, dst, { res: 'no-route', path: [from], hops: [] }, 'term');
    return one('ping', args, [er(`ping: ${lf}`)], false);
  }
  const r = reach(G.S.net, from, dst);
  noteReach(from, dst, r, 'term');
  const me = srcIp(from);
  const ips = hopIps(r.path, from);
  const chunks: RunResult['chunks'] = [{ lines: [pl(`PING ${dst} (${dst}) 56(84) bytes of data.`)] }];
  const routersOnPath = ips.length;
  let got = 0;
  for (let k = 1; k <= c; k++) {
    let line: Line | null = null;
    if (r.res === 'ok') {
      const ttl = 64 - Math.max(0, routersOnPath - (owner(G.S.net, dst)?.r ? 1 : 0));
      line = Lx(`64 bytes from ${dst}: icmp_seq=${k} `, [`ttl=${ttl}`, 'key'], ` time=${(0.4 + routersOnPath * 0.35 + (k % 3) * 0.07).toFixed(2)} ms`);
      got++;
    } else if (r.res === 'loop') line = Lx(`From ${ips.at(-1) ?? me} icmp_seq=${k} `, ['Time to live exceeded', 'err']);
    else if (r.res === 'no-route') line = Lx(`From ${ips.at(-1) ?? me} icmp_seq=${k} `, ['Destination Net Unreachable', 'err']);
    else if (r.res === 'no-host' || r.res === 'wrong-if' || r.res === 'no-gw') line = k % 3 === 0 || c === 1 || k === c ? Lx(`From ${r.res === 'no-gw' || !ips.length ? me : ips.at(-1)} icmp_seq=${k} `, ['Destination Host Unreachable', 'err']) : null;
    if (line) chunks.push({ lines: [line], wait: k === 1 ? 250 : 900 });
    else chunks.push({ lines: [], wait: 900 });
  }
  const loss = Math.round(((c - got) / c) * 100);
  chunks.push({
    lines: [pl(''), pl(`--- ${dst} ping statistics ---`), Lx(`${c} packets transmitted, ${got} received, `, [`${loss}% packet loss`, loss ? 'err' : 'ok'], `, time ${(c - 1) * 1001}ms`)],
    wait: 300,
  });
  return { cmd: 'ping', args, chunks, ok: r.res === 'ok' };
}
function doTrace(args: string[], from: string): RunResult {
  const dst = args.filter((x) => !x.startsWith('-'))[0];
  if (!dst || !isIp(dst)) return one('traceroute', args, [pl('Usage: traceroute [-n] <IP>')], false);
  const lf = localFail(from, dst);
  if (lf) return one('traceroute', args, [er(`traceroute: ${lf.replace('connect: ', '')}`)], false);
  const r = reach(G.S.net, from, dst);
  noteReach(from, dst, r, 'trace');
  ev('trace');
  ev('trace-' + r.res);
  const ips = hopIps(r.path, from);
  const chunks: RunResult['chunks'] = [{ lines: [pl(`traceroute to ${dst} (${dst}), 30 hops max, 60 byte packets`)] }];
  const t = (k: number) => `${(0.3 + k * 0.31).toFixed(3)} ms  ${(0.32 + k * 0.3).toFixed(3)} ms  ${(0.29 + k * 0.33).toFixed(3)} ms`;
  let k = 0;
  const hop = (ip: string, extra = '') => chunks.push({ lines: [Lx(` ${String(++k).padStart(2)}  `, [ip, 'val'], `  ${t(k)}${extra}`)], wait: 280 });
  const stars = (n: number) => {
    for (let i = 0; i < n; i++) chunks.push({ lines: [Lx(` ${String(++k).padStart(2)}  `, ['* * *', 'mute'])], wait: 420 });
  };
  const fwd = r.res === 'ok' || r.res === 'no-back' ? ips.slice(0) : ips;
  if (r.res === 'loop') {
    for (let i = 0; i < 30; i++) hop(ips[i % ips.length] ?? '?');
    chunks.push({ lines: [mu('(30 saltos alternando los mismos routers: un bucle)')] });
  } else {
    for (const ip of fwd) if (ip !== dst) hop(ip);
    if (r.res === 'ok') hop(dst);
    else if (r.res === 'no-route') chunks[chunks.length - 1].lines = chunks[chunks.length - 1].lines.map((l) => [...l, [' !N', 'err']]);
    else if (r.res === 'no-host' || r.res === 'wrong-if') {
      if (ips.length) stars(1), chunks.push({ lines: [Lx(` ${String(++k).padStart(2)}  `, [ips.at(-1)!, 'val'], '  ', ['!H  !H  !H', 'err'])], wait: 600 });
      else stars(3);
    } else {
      stars(5);
      chunks.push({ lines: [mu('^C')] });
    }
  }
  return { cmd: 'traceroute', args, chunks, ok: r.res === 'ok' };
}
function block(addr: string, p: number): Line[] {
  const b = { net: netOf(addr, p), p };
  const L: Line[] = [Lx(['Address:   ', 'mute'], [addr, 'hl']), Lx(['Netmask:   ', 'mute'], [`${maskTxt(p)} = ${p}`, 'hl']), Lx(['Wildcard:  ', 'mute'], [n2ip(size(p) - 1), 'hl']), mu('=>')];
  return [...L, ...sub(b)];
}
function sub(b: Block, withMask = false): Line[] {
  const L: Line[] = [];
  if (withMask) L.push(Lx(['Netmask:   ', 'mute'], [`${maskTxt(b.p)} = ${b.p}`, 'hl']));
  L.push(Lx(['Network:   ', 'mute'], [`${b.net}/${b.p}`, 'key']));
  if (b.p <= 30) L.push(Lx(['HostMin:   ', 'mute'], [firstHost(b), 'hl']), Lx(['HostMax:   ', 'mute'], [lastHost(b), 'hl']), Lx(['Broadcast: ', 'mute'], [bcast(b), 'hl']));
  L.push(Lx(['Hosts/Net: ', 'mute'], [pad(String(usable(b.p)), 21), 'ok'], [`Class ${cls(b.net)}${tag(b.net) ? ', ' + tag(b.net) : ''}`, 'mute']));
  return L;
}
function doIpcalc(args: string[]): RunResult | null {
  const si = args.findIndex((x) => x === '-s' || x === '--split');
  const pos = args.filter((x, k) => !x.startsWith('-') && (si < 0 || k < si));
  if (!pos.length) return null;
  const m = pos[0].match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (si >= 0) {
    if (!m || !isIp(m[1])) return one('ipcalc', args, [er('Escribe la red con su prefijo: ipcalc 192.168.10.0/24 -s 100 50 25')], false);
    const b = { net: netOf(m[1], +m[2]), p: +m[2] };
    const sizes = args.slice(si + 1).filter((x) => /^\d+$/.test(x)).map(Number);
    if (!sizes.length) return one('ipcalc', args, [er('Faltan los tamaños: ipcalc 192.168.10.0/24 -s 100 50 25')], false);
    ev('ipcalc-split');
    const needs: Need[] = sizes.map((n, i) => ({ id: String(i), name: String(n), n, kind: 'lan' }));
    const res = vlsm(b, needs).map((x, i) => ({ ...x, n: sizes[i] })).sort((x, y) => y.n - x.n);
    const L: Line[] = [...block(m[1], +m[2]), pl('')];
    let k = 0;
    for (const x of res) {
      L.push(Lx([`${++k}. Requested size: ${x.n} hosts`, 'key']));
      if (x.b) L.push(...sub(x.b, true));
      else L.push(er('   No cabe en lo que queda.'));
      L.push(pl(''));
    }
    const used = res.filter((x) => x.b).map((x) => x.b!);
    const need = used.reduce((a, x) => a + size(x.p), 0);
    L.push(Lx(['Needed size:  ', 'mute'], [`${need} addresses.`, 'hl']), Lx(['Used network: ', 'mute'], [`${b.net}/${b.p}`, 'key']), mu('Unused:'));
    for (const f of aggregate(free(b, used))) L.push(Lx([`${f.net}/${f.p}`, 'val']));
    if (res.some((x) => !x.b)) ev('ipcalc-split-fail');
    return one('ipcalc', args, L, res.every((x) => x.b));
  }
  if (pos.length < 2 || !m) return null;
  const np = +pos[1].replace(/^\//, '');
  if (!Number.isInteger(np) || np > 32) return one('ipcalc', args, [er(`INVALID MASK2: ${pos[1]}`)], false);
  const b = { net: netOf(m[1], +m[2]), p: +m[2] };
  const L: Line[] = [...block(m[1], +m[2]), pl('')];
  if (np < b.p) {
    ev('ipcalc-super');
    L.push(Lx(['Supernet', 'key']), pl(''), ...sub({ net: netOf(b.net, np), p: np }, true));
    return one('ipcalc', args, L);
  }
  ev('ipcalc-sub');
  ev('ipcalc-sub-' + np);
  L.push(Lx([`Subnets after transition from /${b.p} to /${np}`, 'key']), pl(''), Lx(['Netmask:   ', 'mute'], [`${maskTxt(np)} = ${np}`, 'hl']), Lx(['Wildcard:  ', 'mute'], [n2ip(size(np) - 1), 'hl']), pl(''));
  const all = subnets(b, np, 64);
  all.forEach((x, i) => L.push(mu(` ${i + 1}.`), ...sub(x), pl('')));
  const c = count(b, np);
  if (c > all.length) L.push(mu(`(se muestran ${all.length} de ${c})`));
  L.push(Lx(['Subnets:   ', 'mute'], [String(c), 'ok']), Lx(['Hosts:     ', 'mute'], [String(c * usable(np)), 'ok']));
  return one('ipcalc', args, L);
}

const HELP_PC: [string, string][] = [
  ['ipcalc 192.168.10.0/24 26', 'parte la red en subredes /26 y las lista'],
  ['ipcalc 192.168.10.0/24 -s 100 50 25', 'VLSM: reparte la red para esos tamaños'],
  ['ipcalc 192.168.10.77/27', 'red, broadcast y rango de una dirección'],
  ['echo 10.0.0.0/25 10.0.0.128/25 | aggregate', 'junta redes en el mínimo de rutas'],
  ['ip -br a', 'tus IP, en una línea por interfaz'],
  ['ip route', 'tu tabla de rutas'],
  ['ping -c 2 <ip>', '¿llega y vuelve?'],
  ['traceroute <ip>', 'por qué routers pasa'],
];
const HELP_R: [string, string][] = [
  ['ip -br a', 'las IP de cada interfaz'],
  ['ip route', 'la tabla de rutas'],
  ['ip route get <ip>', 'qué ruta usaría para esa IP'],
  ['sudo ip addr add <ip>/<p> dev ethN', 'pone una IP a una interfaz (del para quitarla)'],
  ['sudo ip route add <red>/<p> via <ip>', 'ruta estática'],
  ['sudo ip route add blackhole <red>/<p>', 'tira lo que vaya a esa red'],
  ['sudo ip route del <red>/<p>', 'borra una ruta'],
  ['ping / traceroute <ip>', 'probar el camino'],
  ['ipcalc', 'también aquí'],
];

export function termPre(lineIn: string, net: SimNet): RunResult | null {
  void net;
  const line = lineIn.trim();
  const id = G.S.term;
  const isR = !!rtr(id);
  // tubería: echo/printf … | aggregate
  const ag = line.match(/^(?:echo|printf)\s+(?:-e\s+)?["']?(.+?)["']?\s*\|\s*aggregate\s*$/);
  if (ag) {
    const bs = ag[1].split(/\\n|\s+/).filter(Boolean).map((x) => parseBlock(x, false));
    if (bs.some((x) => !x)) return one('aggregate', [], [er('aggregate: línea mal formada (escribe redes como 10.0.0.0/24)')], false);
    ev('aggregate');
    const out = aggregate(bs as Block[]);
    if (out.length === 1) ev('aggregate-one');
    return one('aggregate', [], out.map((b) => Lx([`${b.net}/${b.p}`, 'key'])));
  }
  if (/^aggregate\b/.test(line)) return one('aggregate', [], [mu('aggregate lee las redes de la entrada: echo 10.0.0.0/25 10.0.0.128/25 | aggregate')], false);
  const words = line.split(/\s+/).filter(Boolean);
  let [cmd, ...args] = words;
  if (!cmd) return null;
  let sudo = false;
  if (cmd === 'sudo') {
    sudo = true;
    [cmd, ...args] = args;
    if (!cmd) return null;
  }
  switch (cmd) {
    case 'help':
      return one('help', args, [mu(isR ? 'Órdenes de este router (Linux):' : 'Órdenes de este equipo:'), ...(isR ? HELP_R : HELP_PC).map(([c, d]) => Lx([pad(c, 44), 'key'], [d, 'mute'])), mu('clear limpia la pantalla. ↑ y ↓ repiten órdenes.')]);
    case 'hostname':
      return one('hostname', args, [pl(HN[id] ?? id)]);
    case 'ipcalc': {
      const r = doIpcalc(args);
      if (!r) ev('ipcalc-one');
      return r;
    }
    case 'ping':
      return doPing(args, id);
    case 'traceroute':
    case 'tracepath':
      return doTrace(args, id);
    case 'sysctl':
      if (args.join(' ').includes('ip_forward')) return one('sysctl', args, [pl(`net.ipv4.ip_forward = ${isR ? 1 : 0}`)]);
      return null;
    case 'ip':
      return doIp(args, sudo, id);
  }
  return null;
}

function doIp(args: string[], sudo: boolean, id: string): RunResult {
  const brief = args.includes('-br') || args.includes('-brief');
  const a = args.filter((x) => !x.startsWith('-'));
  const obj = a[0] ?? '';
  const verb = a[1] ?? 'show';
  const deny = () => one('ip', args, [er('RTNETLINK answers: Operation not permitted'), mu('Para cambiar la configuración hace falta sudo.')], false);
  if (/^a(d(d(r(e(s(s)?)?)?)?)?)?$/.test(obj)) {
    if (verb === 'show' || verb === 'list' || verb === 's' || verb === 'ls') {
      ev('ip-a');
      return one('ip', args, addrLines(id, brief));
    }
    if (verb === 'add' || verb === 'del' || verb === 'flush') {
      if (!sudo) return deny();
      const di = a.indexOf('dev');
      const dev = di >= 0 ? a[di + 1] : verb === 'flush' ? a[2] : undefined;
      const ifs = myIfs(id);
      const i = ifs.find((x) => x.name === dev);
      if (!dev || !i) return one('ip', args, [er(`Cannot find device "${dev ?? ''}"`)], false);
      const r = rtr(id);
      if (verb === 'flush' || verb === 'del') {
        if (verb === 'del' && a[2]?.split('/')[0] !== i.ip) return one('ip', args, [er('RTNETLINK answers: Cannot assign requested address')], false);
        const e = r ? setIf(id, dev, '', 24) : setHost(id, '', 24, seg(id)!.host!.gw);
        if (e) return one('ip', args, [er(e)], false);
        ev('term-ip-del');
        return one('ip', args, []);
      }
      const c = a[2]?.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?:\/(\d{1,2}))?$/);
      if (!c || !isIp(c[1])) return one('ip', args, [er(`Error: any valid prefix is expected rather than "${a[2] ?? ''}".`)], false);
      const p = c[2] ? +c[2] : 32;
      const before = i.ip;
      const e = r ? setIf(id, dev, c[1], p) : setHost(id, c[1], p, seg(id)!.host!.gw);
      if (e) return one('ip', args, [er(e)], false);
      ev('term-ip-add');
      const L: Line[] = [];
      if (before && before !== c[1]) L.push(mu(`(en el laboratorio cada interfaz lleva una sola IP: ${before} se quita)`));
      if (!c[2]) L.push(mu('Sin prefijo, Linux pone /32: una red de un solo equipo.'));
      return one('ip', args, L);
    }
  }
  if (/^r(o(u(t(e)?)?)?)?$/.test(obj)) {
    if (verb === 'show' || verb === 'list' || a.length === 1) {
      ev('ip-route');
      ev('ip-route-' + id);
      return one('ip', args, routeLines(id));
    }
    if (verb === 'get') {
      const dst = a[2];
      if (!dst || !isIp(dst)) return one('ip', args, [er(`Error: any valid prefix is expected rather than "${dst ?? ''}".`)], false);
      ev('route-get');
      const t = myTable(id);
      if (myIfs(id).some((i) => i.ip === dst)) return one('ip', args, [Lx('local ', [dst, 'key'], ' dev lo src ', [dst, 'val'])]);
      const r = lpm(t, dst);
      if (!r) return one('ip', args, [er('RTNETLINK answers: Network is unreachable')], false);
      if (r.via === 'blackhole') return one('ip', args, [er('RTNETLINK answers: Invalid argument'), mu(`(gana la ruta blackhole ${r.net}/${r.p})`)], false);
      const dev = r.dev ?? devFor(id, r.via!);
      const src = myIfs(id).find((i) => i.name === dev)?.ip ?? '';
      return one('ip', args, [Lx([dst, 'key'], r.via ? ` via ` : '', r.via ? [r.via, 'val'] : '', ` dev ${dev} src ${src}`), mu(`    (gana ${r.p === 0 ? 'la ruta por defecto' : `${r.net}/${r.p}`}: el prefijo más largo que cubre ${dst})`)]);
    }
    if (verb === 'add' || verb === 'del' || verb === 'replace') {
      if (!sudo) return deny();
      const r = rtr(id);
      let rest = a.slice(2);
      const bh = rest[0] === 'blackhole';
      if (bh) rest = rest.slice(1);
      const dst = rest[0];
      const vi = rest.indexOf('via');
      const via = bh ? 'blackhole' : vi >= 0 ? rest[vi + 1] : '';
      if (!dst) return one('ip', args, [er('Error: destination is missing.')], false);
      if (!r) {
        // el PC: solo la ruta por defecto
        const h = seg(id)!.host!;
        if (dst !== 'default') return one('ip', args, [mu('En este equipo solo se cambia la ruta por defecto (el gateway).')], false);
        if (verb === 'del') {
          setHost(id, h.ip, h.p, '');
          return one('ip', args, []);
        }
        if (!isIp(via)) return one('ip', args, [er('Error: inet address is expected rather than "' + via + '".')], false);
        if (!isIp(h.ip) || !sameNet(via, h.ip, h.p)) return one('ip', args, [er('Error: Nexthop has invalid gateway.')], false);
        setHost(id, h.ip, h.p, via);
        ev('term-gw');
        return one('ip', args, []);
      }
      const d = dst === 'default' ? '0.0.0.0/0' : dst.includes('/') ? dst : `${dst}/32`;
      if (verb === 'del') {
        const b = dst === 'default' ? { net: '0.0.0.0', p: 0 } : parseBlock(d, false);
        const k = b ? r.routes.findIndex((x) => x.net === b.net && x.p === b.p) : -1;
        if (k < 0) return one('ip', args, [er('RTNETLINK answers: No such process')], false);
        delRoute(id, k);
        return one('ip', args, []);
      }
      if (!bh && !via) return one('ip', args, [er('Error: falta «via <siguiente salto>» (o usa blackhole).')], false);
      if (verb === 'replace') {
        const b = parseBlock(d, true);
        const k = b ? r.routes.findIndex((x) => x.net === b.net && x.p === b.p) : -1;
        if (k >= 0) delRoute(id, k);
      }
      const e = addRoute(id, d, via);
      if (e) return one('ip', args, [er(e.startsWith('Ya hay') ? 'RTNETLINK answers: File exists' : e.startsWith('Nexthop') ? 'Error: Nexthop has invalid gateway.' : `Error: ${e}`)], false);
      return one('ip', args, []);
    }
  }
  if (obj === 'link' || obj === 'l') return one('ip', args, addrLines(id, brief).filter((l) => !l.some((s) => s[0].includes('inet'))));
  return one('ip', args, [er(`Object "${obj}" is unknown, try "ip help".`)], false);
}
export function termRan(r: RunResult) {
  ev('term-' + r.cmd);
}

export { routeTxt, usable, key, size, firstHost, lastHost, bcast, maskTxt, prefixFor, aligned, overlaps, table };
export type { Block, Leaf, Need, Net, Router, Route, Reach };
