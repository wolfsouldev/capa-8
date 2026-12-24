// Motor del módulo 22 (OSPF). TS puro, sin Svelte: testeable.
// Seis routers del campus. Cada uno saluda (hello) por sus interfaces, se hace vecino de quien encaja,
// reparte sus LSA, guarda el mismo mapa que los demás (LSDB) y calcula sus rutas con Dijkstra (SPF).
// Con DR/BDR sin apropiación, coste y ancho de banda de referencia, áreas, resumen, ruta por defecto (tipo 5),
// autenticación, MTU, router-id repetido y un intruso que quiere ser vecino.
import { ip2n, n2ip, isIp, netOf, sameNet } from './term/net';
import { prefixOf, maskStr } from './rt';

// ---------- la red ----------
export interface OIf {
  name: string;
  ip: string;
  prefix: number;
  seg: string;
  /** Mb/s */
  bw: number;
  loop?: boolean;
  shut?: boolean;
  /** ip ospf N area A */
  area?: number;
  cost?: number;
  prio?: number;
  hello?: number;
  dead?: number;
  ntype?: 'p2p';
  mtu?: number;
  auth?: boolean;
  key?: string;
}
export interface NetSt { ip: string; wc: string; area: number }
export interface OProc {
  pid: number;
  /** el configurado */
  rid?: string;
  /** el que está usando el proceso */
  ridNow: string;
  nets: NetSt[];
  passDef?: boolean;
  passive: string[];
  /** no passive-interface, cuando el defecto es pasivo */
  active: string[];
  ref: number;
  defOrig?: 'yes' | 'always';
  ranges: { area: number; ip: string; prefix: number }[];
}
export interface StRoute { dst: string; prefix: number; via?: string; dev?: string; ad: number }
export interface ORouter {
  id: string;
  name: string;
  label: string;
  ifs: OIf[];
  p: OProc | null;
  st: StRoute[];
  mode: string;
}
export interface OLog { t: number; r: string; m: string }
export interface ONet {
  v: 1;
  R: ORouter[];
  /** cables cortados: el id del segmento (punto a punto) o segmento:router (una pata de la troncal) */
  cuts: string[];
  dr: Record<string, { dr?: string; bdr?: string }>;
  lsa: Record<string, { seq: number; h: string }>;
  adj: string[];
  log: OLog[];
  t: number;
  term: string;
}
export interface Seg { id: string; kind: 'p2p' | 'lan' | 'isp'; bw: number; label: string; net: string }
export const SEGS: Seg[] = [
  { id: 'a', kind: 'p2p', bw: 1000, label: 'R1 a R2', net: '10.34.255.0/30' },
  { id: 'b', kind: 'p2p', bw: 1000, label: 'R1 a R3', net: '10.34.255.4/30' },
  { id: 'c', kind: 'p2p', bw: 100, label: 'R2 a R3', net: '10.34.255.8/30' },
  { id: 'd', kind: 'p2p', bw: 100, label: 'R5 a R6', net: '10.34.255.12/30' },
  { id: 't', kind: 'lan', bw: 1000, label: 'la troncal', net: '10.34.254.0/28' },
  { id: 'srv', kind: 'lan', bw: 1000, label: 'servidores', net: '10.34.30.0/24' },
  { id: 'prof', kind: 'lan', bw: 1000, label: 'profesores', net: '10.34.20.0/24' },
  { id: 'aul', kind: 'lan', bw: 1000, label: 'aulas', net: '10.34.10.0/24' },
  { id: 'sed', kind: 'lan', bw: 1000, label: 'la sede', net: '10.34.60.0/24' },
  { id: 'wif', kind: 'lan', bw: 1000, label: 'la Wi-Fi de la sede', net: '10.34.61.0/24' },
  { id: 'isp', kind: 'isp', bw: 1000, label: 'R4 a Internet', net: '203.0.113.0/30' },
];
export const segOf = (id: string) => SEGS.find((s) => s.id === id)!;
/** los cables que unen routers (los que se pueden cortar en el laboratorio) */
export const CORES = ['a', 'b', 'c', 'd'];
export const USERLAN = ['srv', 'prof', 'aul', 'sed', 'wif'];
export interface OHost { id: string; name: string; ip: string; seg: string; kind: string }
export const HOSTS: OHost[] = [
  { id: 'aula', name: 'PC del aula', ip: '10.34.10.21', seg: 'aul', kind: 'pc' },
  { id: 'profe', name: 'PC de un profesor', ip: '10.34.20.15', seg: 'prof', kind: 'laptop' },
  { id: 'moodle', name: 'Moodle', ip: '10.34.30.20', seg: 'srv', kind: 'server' },
  { id: 'sede', name: 'PC de la sede', ip: '10.34.60.15', seg: 'sed', kind: 'pc' },
  { id: 'wifi', name: 'Portátil en la Wi-Fi', ip: '10.34.61.30', seg: 'wif', kind: 'wifi' },
  { id: 'web', name: 'Una web de Internet', ip: '93.184.215.14', seg: 'isp', kind: 'cloud' },
];
export const host = (id: string) => HOSTS.find((h) => h.id === id);
export const INNER = ['aula', 'profe', 'moodle', 'sede', 'wifi'];
export const ISP = '203.0.113.1';
const F = (name: string, ip: string, prefix: number, seg: string, bw = 1000): OIf => ({ name, ip, prefix, seg, bw });
export function routers(): ORouter[] {
  const r = (id: string, label: string, ifs: OIf[], st: StRoute[] = []): ORouter => ({ id, name: id.toUpperCase(), label, ifs, p: null, st, mode: 'exec' });
  return [
    r('r1', 'Núcleo', [F('Gi0/0', '10.34.255.1', 30, 'a'), F('Gi0/1', '10.34.255.5', 30, 'b'), F('Gi0/2', '10.34.254.1', 28, 't'), F('Gi0/3', '10.34.30.1', 24, 'srv')]),
    r('r2', 'Docentes', [F('Gi0/0', '10.34.255.2', 30, 'a'), F('Gi0/1', '10.34.20.1', 24, 'prof'), F('Fa1/0', '10.34.255.9', 30, 'c', 100)]),
    r('r3', 'Aulas', [F('Gi0/0', '10.34.255.6', 30, 'b'), F('Gi0/1', '10.34.10.1', 24, 'aul'), F('Fa1/0', '10.34.255.10', 30, 'c', 100)]),
    r('r4', 'Borde', [F('Gi0/0', '10.34.254.4', 28, 't'), F('Gi0/1', '203.0.113.2', 30, 'isp')], [{ dst: '0.0.0.0', prefix: 0, via: ISP, ad: 1 }]),
    r('r5', 'Enlace', [F('Gi0/0', '10.34.254.5', 28, 't'), F('Fa1/0', '10.34.255.13', 30, 'd', 100)]),
    r('r6', 'Sede', [F('Fa1/0', '10.34.255.14', 30, 'd', 100), F('Gi0/1', '10.34.60.1', 24, 'sed'), F('Gi0/2', '10.34.61.1', 24, 'wif')]),
  ];
}
/** un portátil con software de router enchufado en un aula: se anuncia como si fuera Moodle */
export const ROGUE = (): ORouter => ({
  id: 'r7', name: 'Intruso', label: 'portátil de un aula', st: [], mode: 'exec',
  ifs: [F('Gi0/0', '10.34.10.66', 24, 'aul'), { ...F('Lo0', '10.34.30.20', 32, 'lo7'), loop: true }],
  p: { pid: 1, rid: '10.34.10.66', ridNow: '10.34.10.66', nets: [{ ip: '0.0.0.0', wc: '255.255.255.255', area: 0 }], passive: [], active: [], ref: 100, ranges: [] },
});
export const rt = (N: ONet, id: string) => N.R.find((r) => r.id === id)!;
export const ifN = (r: ORouter, name: string) => r.ifs.find((i) => i.name === name);
export const longIf = (n: string) => n.replace(/^Gi/, 'GigabitEthernet').replace(/^Fa/, 'FastEthernet').replace(/^Lo/, 'Loopback');
export const clone = (N: ONet): ONet => JSON.parse(JSON.stringify(N));

// ---------- interfaces ----------
export const legId = (r: ORouter, i: OIf) => (segOf(i.seg)?.kind === 'lan' ? `${i.seg}:${r.id}` : i.seg);
export function ifUp(N: ONet, r: ORouter, i: OIf): boolean {
  if (i.shut) return false;
  if (i.loop) return true;
  if (N.cuts.includes(legId(r, i))) return false;
  // en un cable directo, si el otro extremo está apagado este también cae
  if (segOf(i.seg).kind === 'p2p') return N.R.every((o) => o === r || o.ifs.every((j) => j.seg !== i.seg || !j.shut));
  return true;
}
const wmatch = (n: NetSt, ip: string) => ((ip2n(n.ip) ^ ip2n(ip)) & ~ip2n(n.wc)) === 0;
const bits = (n: number) => n.toString(2).split('1').length - 1;
/** el network que mete la interfaz en OSPF: gana el más concreto */
export function netFor(r: ORouter, i: OIf): NetSt | null {
  return r.p?.nets.filter((n) => wmatch(n, i.ip)).sort((a, b) => bits(ip2n(a.wc)) - bits(ip2n(b.wc)))[0] ?? null;
}
export const areaOf = (r: ORouter, i: OIf): number | null => (!r.p ? null : (i.area ?? netFor(r, i)?.area ?? null));
export const isPassive = (r: ORouter, i: OIf) => !!r.p && (r.p.passDef ? !r.p.active.includes(i.name) : r.p.passive.includes(i.name));
export const helloOf = (i: OIf) => i.hello ?? 10;
export const deadOf = (i: OIf) => i.dead ?? helloOf(i) * 4;
export const mtuOf = (i: OIf) => i.mtu ?? 1500;
export const costOf = (r: ORouter, i: OIf) => i.cost ?? (i.loop ? 1 : Math.max(1, Math.min(65535, Math.floor((r.p?.ref ?? 100) / i.bw))));
/** la interfaz manda y escucha hellos */
export const speaks = (N: ONet, r: ORouter, i: OIf) => !i.loop && ifUp(N, r, i) && areaOf(r, i) !== null && !isPassive(r, i);
const authKey = (i: OIf) => (i.auth ? 'md5:' + (i.key ?? '') : '');
/** lo que tiene que coincidir en los dos hellos */
const params = (r: ORouter, i: OIf) => [areaOf(r, i), netOf(i.ip, i.prefix), i.prefix, helloOf(i), deadOf(i), authKey(i)].join('|');
export const autoRid = (N: ONet, r: ORouter) => {
  const up = r.ifs.filter((i) => ifUp(N, r, i));
  const pool = up.some((i) => i.loop) ? up.filter((i) => i.loop) : up;
  return pool.map((i) => i.ip).sort((a, b) => ip2n(b) - ip2n(a))[0] ?? '0.0.0.0';
};

// ---------- vecinos ----------
export type NState = 'FULL' | '2WAY' | 'EXSTART';
export interface Nbr { i: OIf; o: ORouter; oi: OIf; state: NState; role: 'DR' | 'BDR' | 'DROTHER' | '-' }
const drKey = (r: ORouter, i: OIf) => `${i.seg}|${params(r, i)}`;
export const drOf = (N: ONet, r: ORouter, i: OIf) => (i.ntype === 'p2p' ? undefined : N.dr[drKey(r, i)]);
export function roleOf(N: ONet, r: ORouter, i: OIf): 'DR' | 'BDR' | 'DROTHER' | 'P2P' {
  if (i.ntype === 'p2p') return 'P2P';
  const d = drOf(N, r, i);
  return d?.dr === r.id ? 'DR' : d?.bdr === r.id ? 'BDR' : 'DROTHER';
}
export function nbrs(N: ONet, r: ORouter): Nbr[] {
  const out: Nbr[] = [];
  for (const i of r.ifs) {
    if (!speaks(N, r, i)) continue;
    for (const o of N.R) {
      if (o === r) continue;
      for (const oi of o.ifs) {
        if (oi.seg !== i.seg || !speaks(N, o, oi) || params(r, i) !== params(o, oi) || o.p!.ridNow === r.p!.ridNow) continue;
        const me = roleOf(N, r, i),
          it = roleOf(N, o, oi);
        const p2p = i.ntype === 'p2p' || oi.ntype === 'p2p';
        const adj = p2p || me === 'DR' || me === 'BDR' || it === 'DR' || it === 'BDR';
        const state: NState = !adj ? '2WAY' : mtuOf(i) !== mtuOf(oi) ? 'EXSTART' : 'FULL';
        out.push({ i, o, oi, state, role: i.ntype === 'p2p' || it === 'P2P' ? '-' : it });
      }
    }
  }
  return out;
}
/** por qué dos interfaces del mismo cable no son vecinas (o no llegan a FULL) */
export function whyNot(N: ONet, r: ORouter, i: OIf, o: ORouter, oi: OIf): string[] {
  const w: string[] = [];
  if (!ifUp(N, r, i) || !ifUp(N, o, oi)) return ['el enlace está caído'];
  for (const [x, xi] of [[r, i], [o, oi]] as const) {
    if (!x.p) w.push(`${x.name} no tiene OSPF encendido`);
    else if (areaOf(x, xi) === null) w.push(`${x.name} no mete ${xi.name} en OSPF: ningún network la cubre`);
    else if (isPassive(x, xi)) w.push(`${xi.name} de ${x.name} es pasiva: no manda hellos`);
  }
  if (w.length) return w;
  if (areaOf(r, i) !== areaOf(o, oi)) w.push(`áreas distintas: ${r.name} dice ${areaOf(r, i)} y ${o.name} dice ${areaOf(o, oi)}`);
  if (helloOf(i) !== helloOf(oi) || deadOf(i) !== deadOf(oi)) w.push(`temporizadores distintos: hello/dead ${helloOf(i)}/${deadOf(i)} en ${r.name} y ${helloOf(oi)}/${deadOf(oi)} en ${o.name}`);
  if (authKey(i) !== authKey(oi)) w.push('la autenticación no coincide');
  if (r.p!.ridNow === o.p!.ridNow) w.push(`los dos usan el mismo router-id, ${r.p!.ridNow}`);
  if (!w.length && mtuOf(i) !== mtuOf(oi)) w.push(`MTU distinta: ${mtuOf(i)} en ${r.name} y ${mtuOf(oi)} en ${o.name}. Se quedan en EXSTART`);
  if (!w.length && (i.ntype ?? '') !== (oi.ntype ?? '')) w.push('un lado es point-to-point y el otro broadcast: son vecinos, pero el enlace no sirve para calcular rutas');
  return w;
}
export interface LinkSt { st: 'full' | '2way' | 'exstart' | 'none' | 'down'; why: string[] }
export function linkState(N: ONet, x: string, y: string, seg: string): LinkSt {
  const r = rt(N, x),
    o = rt(N, y);
  const i = r.ifs.find((k) => k.seg === seg)!,
    oi = o.ifs.find((k) => k.seg === seg)!;
  if (!ifUp(N, r, i) || !ifUp(N, o, oi)) return { st: 'down', why: ['el enlace está caído'] };
  const n = nbrs(N, r).find((k) => k.o === o && k.i === i);
  const why = whyNot(N, r, i, o, oi);
  return n ? { st: n.state === 'FULL' ? 'full' : n.state === '2WAY' ? '2way' : 'exstart', why } : { st: 'none', why };
}

/** elección de DR y BDR: quien ya lo es, sigue siéndolo aunque llegue otro mejor */
function elect(N: ONet, skip?: string) {
  const groups = new Map<string, { r: ORouter; i: OIf }[]>();
  for (const r of N.R)
    if (r.id !== skip) for (const i of r.ifs) if (speaks(N, r, i) && i.ntype !== 'p2p') groups.set(drKey(r, i), [...(groups.get(drKey(r, i)) ?? []), { r, i }]);
  const next: ONet['dr'] = {};
  for (const [k, m] of groups) {
    const can = m.filter((x) => (x.i.prio ?? 1) > 0).sort((a, b) => (b.i.prio ?? 1) - (a.i.prio ?? 1) || ip2n(b.r.p!.ridNow) - ip2n(a.r.p!.ridNow));
    const has = (id?: string) => (id && can.some((x) => x.r.id === id) ? id : undefined);
    let dr = has(N.dr[k]?.dr),
      bdr = has(N.dr[k]?.bdr);
    if (!dr) {
      dr = bdr ?? can[0]?.r.id;
      bdr = undefined;
    }
    if (!bdr || bdr === dr) bdr = can.find((x) => x.r.id !== dr)?.r.id;
    next[k] = { dr, bdr };
  }
  N.dr = next;
}
const hex = (n: number) => (0x80000000 + n).toString(16).toUpperCase();
/** después de cualquier cambio: DR, avisos de vecinos y números de secuencia de las LSA */
export function settle(N: ONet, o: { clear?: string; why?: string } = {}) {
  if (o.clear) elect(N, o.clear);
  elect(N);
  const now: string[] = [];
  for (const r of N.R) if (r.p) for (const n of nbrs(N, r)) if (n.state === 'FULL') now.push(`${r.id}>${n.o.id}>${n.i.name}>${n.o.p!.ridNow}`);
  const say = (k: string, up: boolean) => {
    const [r, , dev, rid] = k.split('>');
    const R = rt(N, r);
    if (!R) return;
    const i = ifN(R, dev);
    N.log.push({ t: N.t, r, m: `%OSPF-5-ADJCHG: Process ${R.p?.pid ?? 1}, Nbr ${rid} on ${longIf(dev)} from ${up ? 'LOADING to FULL, Loading Done' : `FULL to DOWN, Neighbor Down: ${i && !ifUp(N, R, i) ? 'Interface down or detached' : 'Dead timer expired'}`}` });
  };
  if (o.clear) for (const k of N.adj.filter((x) => x.startsWith(o.clear + '>') || x.split('>')[1] === o.clear)) say(k, false), (N.adj = N.adj.filter((x) => x !== k));
  for (const k of N.adj) if (!now.includes(k)) say(k, false);
  for (const k of now) if (!N.adj.includes(k)) say(k, true);
  N.adj = now;
  const K = solve(N);
  for (const r of N.R)
    for (const l of K.own[r.id] ?? []) {
      const k = lkey(l),
        h = JSON.stringify(l);
      const p = N.lsa[k];
      if (!p) N.lsa[k] = { seq: 1, h };
      else if (p.h !== h) N.lsa[k] = { seq: p.seq + 1, h };
    }
  if (N.log.length > 60) N.log = N.log.slice(-60);
}
/** reinicia el proceso OSPF de un router: toma el router-id nuevo y suelta el puesto de DR */
export function clearProc(N: ONet, id: string) {
  const r = rt(N, id);
  if (!r.p) return;
  r.p.ridNow = r.p.rid ?? autoRid(N, r);
  settle(N, { clear: id });
}
/** corta o repara un cable; devuelve los segundos que tardan los demás en enterarse */
export function cutLeg(N: ONet, leg: string, down: boolean): number {
  const lan = leg.includes(':');
  let sec = 1;
  if (down && lan) {
    const [seg, who] = leg.split(':');
    const cut = rt(N, who);
    const vs = nbrs(N, cut).filter((n) => n.i.seg === seg);
    sec = Math.max(1, ...vs.map((n) => deadOf(n.oi)));
  }
  N.cuts = N.cuts.filter((c) => c !== leg);
  if (down) N.cuts.push(leg);
  N.t += sec;
  settle(N);
  return sec;
}

// ---------- LSA ----------
export type RLink = { t: 'transit'; net: string; self: string; cost: number } | { t: 'p2p'; rid: string; self: string; cost: number } | { t: 'stub'; dst: string; prefix: number; cost: number };
export type Lsa =
  | { k: 1; area: number; id: string; adv: string; links: RLink[]; abr: boolean; asbr: boolean }
  | { k: 2; area: number; id: string; adv: string; prefix: number; att: string[] }
  | { k: 3; area: number; id: string; adv: string; prefix: number; cost: number }
  | { k: 4; area: number; id: string; adv: string; cost: number }
  | { k: 5; area: -1; id: string; adv: string; prefix: number; cost: number };
export const lkey = (l: Lsa) => `${l.area}|${l.k}|${l.id}|${l.adv}`;
export const lseq = (N: ONet, l: Lsa) => '0x' + hex(N.lsa[lkey(l)]?.seq ?? 1);
export interface NH { dev: string; via?: string }
export interface Ospf { type: 'O' | 'IA' | 'E2'; dst: string; prefix: number; cost: number; nh: NH[]; area: number; fwd?: number }
export interface Entry { code: 'C' | 'L' | 'S' | 'O' | 'O IA' | 'O E2'; dst: string; prefix: number; ad: number; metric: number; nh: NH[] }
type Vtx = { d: number; nh: NH[]; par: string[] };
export interface Know {
  N: ONet;
  nb: Record<string, Nbr[]>;
  /** las LSA que origina cada router */
  own: Record<string, Lsa[]>;
  areas: Record<string, number[]>;
  abr: Record<string, boolean>;
  asbr: Record<string, boolean>;
  spf: Record<string, Map<string, Vtx>>;
  rib: Record<string, Entry[]>;
}
const pk = (d: string, p: number) => `${d}/${p}`;
const addNh = (a: NH[], b: NH[]) => [...a, ...b.filter((x) => !a.some((y) => y.dev === x.dev && y.via === x.via))];
const better = (m: Map<string, Ospf>, e: Ospf) => {
  const k = pk(e.dst, e.prefix),
    p = m.get(k);
  if (!p || e.cost < p.cost || (e.cost === p.cost && (e.fwd ?? 0) < (p.fwd ?? 0))) m.set(k, e);
  else if (e.cost === p.cost && (e.fwd ?? 0) === (p.fwd ?? 0)) m.set(k, { ...p, nh: addNh(p.nh, e.nh) });
};

/** todos los routers a los que llegan las LSA de r dentro de un área */
export function flood(K: Know, id: string, area: number): string[] {
  const seen = [id];
  for (let q = 0; q < seen.length; q++) for (const n of K.nb[seen[q]] ?? []) if (n.state === 'FULL' && areaOf(rt(K.N, seen[q]), n.i) === area && !seen.includes(n.o.id)) seen.push(n.o.id);
  return seen;
}
/** el mapa que tiene un router de un área: lo que originan todos los que alcanza la inundación */
export function lsdb(K: Know, id: string, area: number): Lsa[] {
  const m = new Map<string, Lsa>();
  for (const x of [...flood(K, id, area).filter((y) => y !== id), id]) for (const l of K.own[x] ?? []) if (l.area === area) m.set(lkey(l), l);
  return [...m.values()].sort((a, b) => a.k - b.k || ip2n(a.id) - ip2n(b.id));
}
/** las externas (tipo 5) no son de ningún área: llegan a todas */
export function externals(K: Know, id: string): Lsa[] {
  const seen = [id];
  for (let q = 0; q < seen.length; q++) for (const n of K.nb[seen[q]] ?? []) if (n.state === 'FULL' && !seen.includes(n.o.id)) seen.push(n.o.id);
  return seen.flatMap((x) => (K.own[x] ?? []).filter((l) => l.k === 5));
}
function dijkstra(K: Know, id: string, area: number): Map<string, Vtx> {
  const me = rt(K.N, id);
  const db = lsdb(K, id, area);
  const RL = new Map(db.filter((l) => l.k === 1).map((l) => [l.adv, l as Extract<Lsa, { k: 1 }>]));
  const NL = new Map(db.filter((l) => l.k === 2).map((l) => [l.id, l as Extract<Lsa, { k: 2 }>]));
  const root = 'R:' + me.p!.ridNow;
  const done = new Map<string, Vtx>();
  const cand = new Map<string, Vtx>([[root, { d: 0, nh: [], par: [] }]]);
  while (cand.size) {
    // a igual distancia, primero las redes: así se juntan todos los caminos iguales
    const [v, x] = [...cand].sort((a, b) => a[1].d - b[1].d || (a[0][0] === 'N' ? -1 : 1) - (b[0][0] === 'N' ? -1 : 1))[0];
    cand.delete(v);
    done.set(v, x);
    const push = (w: string, d: number, nh: NH[]) => {
      if (done.has(w)) return;
      const p = cand.get(w);
      if (!p || d < p.d) cand.set(w, { d, nh, par: [v] });
      else if (d === p.d) cand.set(w, { d, nh: addNh(p.nh, nh), par: [...p.par, v] });
    };
    if (v[0] === 'R') {
      const l = RL.get(v.slice(2));
      if (!l) continue;
      for (const e of l.links) {
        if (e.t === 'transit') {
          const n = NL.get(e.net);
          if (!n || !n.att.includes(l.adv)) continue;
          const dev = me.ifs.find((i) => i.ip === e.self)?.name ?? '?';
          push('N:' + e.net, x.d + e.cost, v === root ? [{ dev }] : x.nh);
        } else if (e.t === 'p2p') {
          const o = RL.get(e.rid);
          if (!o?.links.some((q) => q.t === 'p2p' && q.rid === l.adv)) continue;
          const nb = v === root ? K.nb[id].find((q) => q.i.ip === e.self && q.o.p!.ridNow === e.rid) : null;
          push('R:' + e.rid, x.d + e.cost, v === root ? [{ dev: nb?.i.name ?? '?', via: nb?.oi.ip }] : x.nh);
        }
      }
    } else {
      const n = NL.get(v.slice(2))!;
      for (const a of n.att) {
        const o = RL.get(a);
        const back = o?.links.find((q) => q.t === 'transit' && q.net === n.id) as Extract<RLink, { t: 'transit' }> | undefined;
        if (!back) continue;
        push('R:' + a, x.d, x.nh.map((h) => (h.via ? h : { dev: h.dev, via: back.self })));
      }
    }
  }
  return done;
}
function intra(K: Know, id: string, area: number): Map<string, Ospf> {
  const m = new Map<string, Ospf>();
  const db = lsdb(K, id, area);
  for (const [v, x] of K.spf[`${id}|${area}`] ?? []) {
    if (v[0] === 'N') {
      const n = db.find((l) => l.k === 2 && l.id === v.slice(2)) as Extract<Lsa, { k: 2 }>;
      better(m, { type: 'O', dst: netOf(n.id, n.prefix), prefix: n.prefix, cost: x.d, nh: x.nh, area });
    } else {
      const l = db.find((q) => q.k === 1 && q.adv === v.slice(2)) as Extract<Lsa, { k: 1 }> | undefined;
      for (const e of l?.links ?? []) if (e.t === 'stub') better(m, { type: 'O', dst: e.dst, prefix: e.prefix, cost: x.d + e.cost, nh: x.nh, area });
    }
  }
  return m;
}
const distR = (K: Know, id: string, area: number, rid: string) => K.spf[`${id}|${area}`]?.get('R:' + rid);
function interA(K: Know, id: string, areas: number[]): Map<string, Ospf> {
  const m = new Map<string, Ospf>();
  const me = rt(K.N, id).p!.ridNow;
  for (const a of areas)
    for (const l of lsdb(K, id, a))
      if (l.k === 3 && l.adv !== me) {
        const v = distR(K, id, a, l.adv);
        if (v) better(m, { type: 'IA', dst: l.id, prefix: l.prefix, cost: v.d + l.cost, nh: v.nh, area: a });
      }
  return m;
}
/** lo que un ABR cuenta de un área a otra, aplicando los area range */
function summarize(r: ORouter, from: Map<string, Ospf>, area: number, into: Map<string, { dst: string; prefix: number; cost: number }>) {
  for (const e of from.values()) {
    const g = r.p!.ranges.find((x) => x.area === area && e.prefix >= x.prefix && sameNet(e.dst, x.ip, x.prefix));
    const d = g ? { dst: g.ip, prefix: g.prefix, cost: e.cost } : { dst: e.dst, prefix: e.prefix, cost: e.cost };
    const p = into.get(pk(d.dst, d.prefix));
    if (!p || d.cost < p.cost) into.set(pk(d.dst, d.prefix), d);
  }
}
function statics(N: ONet, r: ORouter): StRoute[] {
  return r.st.filter((s) => {
    if (s.dev === 'Null0') return true;
    const i = r.ifs.find((k) => (s.dev ? k.name === s.dev : sameNet(s.via!, k.ip, k.prefix)));
    return !!i && ifUp(N, r, i);
  });
}
/** calcula todo lo que saben los routers: vecinos, LSA, árboles y tablas */
export function solve(N: ONet): Know {
  const K: Know = { N, nb: {}, own: {}, areas: {}, abr: {}, asbr: {}, spf: {}, rib: {} };
  const on = N.R.filter((r) => r.p);
  for (const r of on) {
    K.nb[r.id] = nbrs(N, r);
    K.areas[r.id] = [...new Set(r.ifs.filter((i) => ifUp(N, r, i)).map((i) => areaOf(r, i)).filter((a): a is number => a !== null))].sort((a, b) => a - b);
    K.abr[r.id] = K.areas[r.id].length > 1 && K.areas[r.id].includes(0);
    K.asbr[r.id] = r.p!.defOrig === 'always' || (r.p!.defOrig === 'yes' && statics(N, r).some((s) => s.prefix === 0));
  }
  // tipos 1 y 2
  for (const r of on) {
    const rid = r.p!.ridNow;
    const L: Lsa[] = [];
    for (const area of K.areas[r.id]) {
      const links: RLink[] = [];
      for (const i of r.ifs) {
        if (!ifUp(N, r, i) || areaOf(r, i) !== area) continue;
        const cost = costOf(r, i);
        const stub: RLink = { t: 'stub', dst: netOf(i.ip, i.prefix), prefix: i.prefix, cost };
        const full = K.nb[r.id].filter((n) => n.i === i && n.state === 'FULL');
        if (i.ntype === 'p2p') {
          for (const n of full) links.push({ t: 'p2p', rid: n.o.p!.ridNow, self: i.ip, cost });
          links.push(stub);
          continue;
        }
        const d = drOf(N, r, i)?.dr;
        const dn = full.find((n) => n.o.id === d);
        if (speaks(N, r, i) && full.length && (d === r.id || dn)) {
          links.push({ t: 'transit', net: d === r.id ? i.ip : dn!.oi.ip, self: i.ip, cost });
          if (d === r.id) L.push({ k: 2, area, id: i.ip, adv: rid, prefix: i.prefix, att: [rid, ...full.map((n) => n.o.p!.ridNow)] });
        } else links.push(stub);
      }
      L.unshift({ k: 1, area, id: rid, adv: rid, links, abr: K.abr[r.id], asbr: K.asbr[r.id] });
    }
    if (K.asbr[r.id]) L.push({ k: 5, area: -1, id: '0.0.0.0', adv: rid, prefix: 0, cost: 1 });
    K.own[r.id] = L;
  }
  const O: Record<string, Map<string, Ospf>[]> = {};
  for (const r of on) {
    for (const a of K.areas[r.id]) K.spf[`${r.id}|${a}`] = dijkstra(K, r.id, a);
    O[r.id] = K.areas[r.id].map((a) => intra(K, r.id, a));
  }
  // tipo 3: primero hacia el área 0, y con lo que llega por la 0, hacia las demás
  const abrs = on.filter((r) => K.abr[r.id]);
  const inject = (r: ORouter, area: number, m: Map<string, { dst: string; prefix: number; cost: number }>) => {
    for (const e of m.values()) K.own[r.id].push({ k: 3, area, id: e.dst, prefix: e.prefix, adv: r.p!.ridNow, cost: e.cost });
  };
  for (const r of abrs) {
    const m = new Map();
    K.areas[r.id].forEach((a, k) => a !== 0 && summarize(r, O[r.id][k], a, m));
    inject(r, 0, m);
  }
  const ia0: Record<string, Map<string, Ospf>> = {};
  for (const r of abrs) ia0[r.id] = interA(K, r.id, [0]);
  for (const r of abrs)
    for (const x of K.areas[r.id].filter((a) => a !== 0)) {
      const m = new Map();
      K.areas[r.id].forEach((a, k) => a !== x && summarize(r, O[r.id][k], a, m));
      const own = new Set(O[r.id].flatMap((q) => [...q.keys()]));
      for (const e of ia0[r.id].values()) if (!own.has(pk(e.dst, e.prefix)) && !m.has(pk(e.dst, e.prefix))) m.set(pk(e.dst, e.prefix), e);
      inject(r, x, m);
    }
  // camino hasta un ASBR: dentro del área, o a través de un ABR (tipo 4)
  const toAsbr = (id: string, rid: string, depth: number): Vtx | null => {
    let best: Vtx | null = null;
    const add = (d: number, nh: NH[]) => {
      if (!best || d < best.d) best = { d, nh, par: [] };
      else if (d === best.d) best = { ...best, nh: addNh(best.nh, nh) };
    };
    for (const a of K.areas[id]) {
      const v = distR(K, id, a, rid);
      if (v) add(v.d, v.nh);
    }
    if (best || !depth) return best;
    for (const a of K.abr[id] ? [0] : K.areas[id])
      for (const b of abrs) {
        if (b.id === id) continue;
        const v = distR(K, id, a, b.p!.ridNow);
        const w = v && toAsbr(b.id, rid, depth - 1);
        if (v && w) add(v.d + w.d, v.nh);
      }
    return best;
  };
  const asb = on.filter((r) => K.asbr[r.id]);
  for (const b of abrs)
    for (const s of asb) {
      if (s === b) continue;
      const w = toAsbr(b.id, s.p!.ridNow, 1);
      if (w) for (const x of K.areas[b.id]) if (!distR(K, b.id, x, s.p!.ridNow)) K.own[b.id].push({ k: 4, area: x, id: s.p!.ridNow, adv: b.p!.ridNow, cost: (w as Vtx).d });
    }
  // las tablas
  for (const r of N.R) {
    const best = new Map<string, Entry>();
    const put = (e: Entry) => {
      const k = pk(e.dst, e.prefix),
        p = best.get(k);
      if (!p || e.ad < p.ad) best.set(k, e);
    };
    for (const i of r.ifs)
      if (ifUp(N, r, i)) {
        put({ code: 'C', dst: netOf(i.ip, i.prefix), prefix: i.prefix, ad: 0, metric: 0, nh: [{ dev: i.name }] });
        if (!i.loop) put({ code: 'L', dst: i.ip, prefix: 32, ad: 0, metric: 0, nh: [{ dev: i.name }] });
      }
    for (const s of statics(N, r)) put({ code: 'S', dst: s.dst, prefix: s.prefix, ad: s.ad, metric: 0, nh: [{ dev: s.dev ?? '', via: s.via }] });
    if (r.p) {
      const m = new Map<string, Ospf>();
      for (const a of O[r.id]) for (const e of a.values()) better(m, e);
      const ia = interA(K, r.id, K.abr[r.id] ? [0] : K.areas[r.id]);
      for (const [k, e] of ia) if (!m.has(k)) m.set(k, e);
      const ex = new Map<string, Ospf>();
      if (!K.asbr[r.id])
        for (const s of asb) {
          if (s === r) continue;
          const w = toAsbr(r.id, s.p!.ridNow, 2);
          if (w) better(ex, { type: 'E2', dst: '0.0.0.0', prefix: 0, cost: 1, nh: w.nh, area: -1, fwd: w.d });
        }
      for (const [k, e] of ex) if (!m.has(k)) m.set(k, e);
      for (const e of m.values()) if (e.nh.length) put({ code: e.type === 'O' ? 'O' : e.type === 'IA' ? 'O IA' : 'O E2', dst: e.dst, prefix: e.prefix, ad: 110, metric: e.cost, nh: e.nh });
      // el resumen deja una ruta a Null0 para no hacer bucles
      if (K.abr[r.id]) for (const g of r.p.ranges) if ([...m.values()].some((e) => e.type === 'O' && e.area === g.area && e.prefix > g.prefix && sameNet(e.dst, g.ip, g.prefix))) put({ code: 'O', dst: g.ip, prefix: g.prefix, ad: 110, metric: 0, nh: [{ dev: 'Null0' }] });
    }
    K.rib[r.id] = [...best.values()].sort((a, b) => ip2n(a.dst) - ip2n(b.dst) || a.prefix - b.prefix);
  }
  return K;
}

// ---------- SPF para mirar, paso a paso (solo routers) ----------
export interface SNode { id: string; d: number; via: string | null }
export interface SpfStep { pick: SNode; cand: SNode[] }
export interface SEdge { a: string; b: string; cost: number }
/** quién ve a quién dentro del área y a qué coste, según el mapa del router raíz */
export function graph(K: Know, root: string, area: number): SEdge[] {
  const db = lsdb(K, root, area);
  const byRid = (rid: string) => K.N.R.find((r) => r.p?.ridNow === rid)?.id;
  const out: SEdge[] = [];
  for (const l of db) {
    if (l.k !== 1) continue;
    const a = byRid(l.adv)!;
    for (const e of l.links) {
      if (e.t === 'p2p') out.push({ a, b: byRid(e.rid)!, cost: e.cost });
      if (e.t === 'transit') for (const x of (db.find((q) => q.k === 2 && q.id === e.net) as Extract<Lsa, { k: 2 }> | undefined)?.att ?? []) if (x !== l.adv) out.push({ a, b: byRid(x)!, cost: e.cost });
    }
  }
  return out.filter((e) => e.b && out.some((q) => q.a === e.b && q.b === e.a));
}
export function spfSteps(K: Know, root: string, area: number): { steps: SpfStep[]; edges: SEdge[] } {
  const edges = graph(K, root, area);
  const done = new Set<string>();
  let cand: SNode[] = [{ id: root, d: 0, via: null }];
  const steps: SpfStep[] = [];
  while (cand.length) {
    cand.sort((a, b) => a.d - b.d || a.id.localeCompare(b.id));
    const pick = cand.shift()!;
    done.add(pick.id);
    for (const e of edges.filter((x) => x.a === pick.id && !done.has(x.b))) {
      const d = pick.d + e.cost;
      const p = cand.find((c) => c.id === e.b);
      if (!p) cand.push({ id: e.b, d, via: pick.id });
      else if (d < p.d) (p.d = d), (p.via = pick.id);
    }
    steps.push({ pick, cand: cand.map((c) => ({ ...c })) });
  }
  return { steps, edges };
}

/** el estado de Dijkstra después de sacar los nodos en este orden (el primero es la raíz) */
export function spfRun(edges: SEdge[], order: string[]): { done: SNode[]; cand: SNode[] } {
  const done: SNode[] = [];
  let cand: SNode[] = [{ id: order[0], d: 0, via: null }];
  for (const id of order) {
    const pick = cand.find((c) => c.id === id);
    if (!pick) break;
    cand = cand.filter((c) => c !== pick);
    done.push(pick);
    for (const e of edges.filter((x) => x.a === id && !done.some((q) => q.id === x.b))) {
      const d = pick.d + e.cost;
      const p = cand.find((c) => c.id === e.b);
      if (!p) cand.push({ id: e.b, d, via: id });
      else if (d < p.d) (p.d = d), (p.via = id);
    }
  }
  return { done, cand: cand.sort((a, b) => a.d - b.d || a.id.localeCompare(b.id)) };
}

// ---------- paquetes ----------
export type End = 'ok' | 'noroute' | 'nohost' | 'null' | 'loop' | 'hijack' | 'down';
export interface Walk { path: string[]; end: End; at: string }
export const lookup = (K: Know, r: string, ip: string): Entry | null => {
  let b: Entry | null = null;
  for (const e of K.rib[r]) if (sameNet(ip, e.dst, e.prefix) && (!b || e.prefix > b.prefix)) b = e;
  return b;
};
const priv = (ip: string) => ip.startsWith('10.') || ip.startsWith('192.168.') || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
export function walkFrom(K: Know, start: string, src: string, dst: string): Walk {
  const path = [start];
  const N = K.N;
  while (path.length < 24) {
    const id = path.at(-1)!;
    const r = rt(N, id);
    if (r.ifs.some((i) => i.ip === dst && ifUp(N, r, i))) return { path, end: HOSTS.some((h) => h.ip === dst) ? 'hijack' : 'ok', at: id };
    const e = lookup(K, id, dst);
    if (!e) return { path, end: 'noroute', at: id };
    const h = e.nh.length > 1 ? e.nh[((ip2n(src) & 255) + (ip2n(dst) & 255)) % e.nh.length] : e.nh[0];
    if (h.dev === 'Null0') return { path, end: 'null', at: id };
    const nxt = h.via ?? dst;
    if (nxt === ISP) return { path, end: dst === ISP || !priv(dst) ? 'ok' : 'nohost', at: id };
    const o = N.R.find((x) => x.id !== id && x.ifs.some((i) => i.ip === nxt && !i.loop && ifUp(N, x, i)));
    if (o) {
      path.push(o.id);
      continue;
    }
    if (h.via) return { path, end: 'nohost', at: id };
    return { path, end: HOSTS.some((x) => x.ip === dst && x.seg === ifN(r, h.dev)?.seg) ? 'ok' : 'nohost', at: id };
  }
  return { path, end: 'loop', at: path.at(-1)! };
}
export interface Trip { ok: boolean; src: string; dst: string; from: string; go: Walk; back: Walk | null; res: 'ok' | End | 'back'; why: string }
const gwRouter = (N: ONet, h: OHost) => N.R.find((r) => r.id !== 'r7' && r.ifs.some((i) => i.seg === h.seg))!;
/** ping de verdad: la ida y la vuelta. from es un equipo o un router */
export function trip(K: Know, from: string, dst: string): Trip {
  const N = K.N;
  const h = host(from);
  const r0 = h ? gwRouter(N, h) : rt(N, from);
  const c = (s: string) => `<code>${s}</code>`;
  const nm = (id: string) => rt(N, id).name;
  const down: Walk = { path: [], end: 'down', at: r0.id };
  const gi = h ? r0.ifs.find((i) => i.seg === h.seg)! : null;
  if (gi && !ifUp(N, r0, gi)) return { ok: false, from, src: h!.ip, dst, go: down, back: null, res: 'down', why: `La interfaz ${gi.name} de ${r0.name}, su puerta de enlace, está caída.` };
  let src = h?.ip ?? '';
  if (!h) {
    const e = lookup(K, from, dst);
    src = ifN(r0, e?.nh[0].dev ?? '')?.ip ?? r0.ifs.find((i) => e?.nh[0].via && sameNet(e.nh[0].via, i.ip, i.prefix))?.ip ?? r0.ifs[0].ip;
  }
  const go = walkFrom(K, r0.id, src, dst);
  const T = (o: Partial<Trip>): Trip => ({ ok: false, from, src, dst, go, back: null, res: go.end, why: '', ...o });
  if (go.end === 'noroute') return T({ why: `${nm(go.at)} no tiene ninguna ruta para ${c(dst)}: tira el paquete y avisa (destino inalcanzable).` });
  if (go.end === 'null') return T({ why: `En ${nm(go.at)} coincide el resumen, que apunta a Null0: esa red concreta no existe.` });
  if (go.end === 'loop') return T({ why: `El paquete da vueltas entre ${[...new Set(go.path)].map(nm).join(' y ')} hasta que se le acaba el TTL.` });
  if (go.end === 'nohost') return T({ why: `${nm(go.at)} no encuentra a nadie con esa IP al otro lado.` });
  if (go.end === 'hijack') return T({ why: `¡Contesta el <b>intruso</b>! Anuncia ${c(dst + '/32')}, que es más concreta que la red de los servidores, y todos los routers se lo creen.` });
  const dh = HOSTS.find((x) => x.ip === dst);
  const back = walkFrom(K, go.at, dst, src);
  if (back.end !== 'ok') return T({ back, res: 'back', why: `Llega a ${dh?.name ?? dst}, pero la respuesta se pierde en ${nm(back.at)}: ${back.end === 'noroute' ? `no tiene ruta de vuelta a ${c(src)}` : back.end === 'loop' ? 'entra en un bucle' : 'no encuentra el destino'}.` });
  return T({ ok: true, back, res: 'ok', why: `Llega por ${go.path.map(nm).join(' → ')}${back.path.join() !== [...go.path].reverse().join() ? ` y vuelve por ${back.path.map(nm).join(' → ')}` : ' y vuelve por el mismo camino'}.` });
}
export const reach = (K: Know, a: string, b: string) => trip(K, a, host(b)!.ip).ok;
export const allInner = (K: Know, set = INNER) => set.every((a) => set.every((b) => a === b || reach(K, a, b)));
/** la red después de cortar un cable, sin tocar la de verdad */
export function after(N: ONet, leg: string): Know {
  const M = clone(N);
  cutLeg(M, leg, true);
  return solve(M);
}

// ---------- lo que enseña un router ----------
export type Tone = 'err' | 'mute' | 'ok' | 'val' | 'key';
export type OLine = [string, Tone?][];
export interface IosOut { out: OLine[]; mode: string; ev: string[]; ok: boolean }
const P = (s: string | number, n: number) => String(s).padEnd(n);
const T1 = (s: string, k?: Tone): OLine => [[s, k]];
export function showRoute(K: Know, id: string, only = false): OLine[] {
  const E = K.rib[id];
  const def = E.find((e) => e.prefix === 0);
  const out: OLine[] = [T1('Codes: C - connected, L - local, S - static, O - OSPF,', 'mute'), T1('       IA - OSPF inter area, E2 - OSPF external type 2, * - candidate default', 'mute'), T1('')];
  out.push(T1(def ? `Gateway of last resort is ${def.nh[0].via ?? '0.0.0.0'} to network 0.0.0.0` : 'Gateway of last resort is not set'), T1(''));
  for (const e of E) {
    if (only && !e.code.startsWith('O')) continue;
    const code = e.prefix === 0 ? (e.code === 'S' ? 'S*' : e.code.replace('O ', 'O*')) : e.code;
    const pre = P(code, 6);
    const tone: Tone | undefined = e.code.startsWith('O') ? 'ok' : e.code === 'S' ? 'val' : undefined;
    if (e.code === 'C' || e.code === 'L') out.push([[pre, tone], [`${pk(e.dst, e.prefix)} is directly connected, ${longIf(e.nh[0].dev)}`]]);
    else if (e.nh[0].dev === 'Null0') out.push([[pre, tone], [`${pk(e.dst, e.prefix)} is a summary, Null0`]]);
    else
      e.nh.forEach((h, k) => {
        const head = k ? ' '.repeat(pk(e.dst, e.prefix).length + 1) : pk(e.dst, e.prefix) + ' ';
        out.push([[k ? P('', 6) : pre, tone], [head], [`[${e.ad}/${e.metric}]`, 'key'], [` via ${h.via}${h.dev ? ', ' + longIf(h.dev) : ''}`]]);
      });
  }
  return out;
}
export function showNbr(K: Know, id: string): OLine[] {
  const nb = K.nb[id] ?? [];
  const out: OLine[] = [T1(P('Neighbor ID', 16) + P('Pri', 6) + P('State', 17) + P('Dead Time', 12) + P('Address', 16) + 'Interface', 'mute')];
  for (const n of nb) {
    const s = n.state === 'EXSTART' ? 'EXSTART/' : `${n.state}/`;
    out.push([[P(n.o.p!.ridNow, 16)], [P(n.i.ntype === 'p2p' ? 0 : (n.oi.prio ?? 1), 6)], [P(s + (n.role === '-' ? '  -' : n.role), 17), n.state === 'FULL' ? 'ok' : n.state === '2WAY' ? 'key' : 'err'], [P(`00:00:${String(Math.min(59, Math.max(1, deadOf(n.i) - 4))).padStart(2, '0')}`, 12)], [P(n.oi.ip, 16)], [longIf(n.i.name)]]);
  }
  return out;
}
const KN = { 1: 'Router Link States', 2: 'Net Link States', 3: 'Summary Net Link States', 4: 'Summary ASB Link States', 5: 'Type-5 AS External Link States' } as const;
export const KSAY = { 1: 'Router', 2: 'Red (la hace el DR)', 3: 'Resumen de otra área', 4: 'Dónde está el ASBR', 5: 'Externa' } as const;
export function showDb(K: Know, id: string): OLine[] {
  const r = rt(K.N, id);
  const out: OLine[] = [T1(`            OSPF Router with ID (${r.p!.ridNow}) (Process ID ${r.p!.pid})`)];
  const block = (title: string, ls: Lsa[]) => {
    if (!ls.length) return;
    out.push(T1(''), T1(`                ${title}`, 'key'), T1(P('Link ID', 16) + P('ADV Router', 16) + P('Seq#', 12), 'mute'));
    for (const l of ls) out.push(T1(P(l.id, 16) + P(l.adv, 16) + P(lseq(K.N, l), 12) + (l.k === 1 ? `Link count ${l.links.length}` : '')));
  };
  for (const a of K.areas[id]) {
    const db = lsdb(K, id, a);
    for (const k of [1, 2, 3, 4] as const) block(`${KN[k]} (Area ${a})`, db.filter((l) => l.k === k));
  }
  block(KN[5], externals(K, id));
  return out;
}
export function runCfg(r: ORouter): string[] {
  const L = [`hostname ${r.name}`, '!'];
  for (const i of r.ifs) {
    L.push(`interface ${longIf(i.name)}`, ` ip address ${i.ip} ${maskStr(i.prefix)}`);
    if (i.mtu) L.push(` ip mtu ${i.mtu}`);
    if (i.auth) L.push(' ip ospf authentication message-digest');
    if (i.key) L.push(` ip ospf message-digest-key 1 md5 ${i.key}`);
    if (i.ntype) L.push(' ip ospf network point-to-point');
    if (i.hello) L.push(` ip ospf hello-interval ${i.hello}`);
    if (i.dead) L.push(` ip ospf dead-interval ${i.dead}`);
    if (i.prio !== undefined) L.push(` ip ospf priority ${i.prio}`);
    if (i.area !== undefined) L.push(` ip ospf ${r.p?.pid ?? 1} area ${i.area}`);
    if (i.cost) L.push(` ip ospf cost ${i.cost}`);
    if (i.shut) L.push(' shutdown');
    L.push('!');
  }
  return [...L, ...ospfCfg(r), ...r.st.map((s) => `ip route ${s.dst} ${maskStr(s.prefix)} ${s.via ?? s.dev}${s.ad !== 1 ? ' ' + s.ad : ''}`), '!', 'end'];
}
export function ospfCfg(r: ORouter): string[] {
  const p = r.p;
  if (!p) return [];
  const L = [`router ospf ${p.pid}`];
  if (p.rid) L.push(` router-id ${p.rid}`);
  if (p.ref !== 100) L.push(` auto-cost reference-bandwidth ${p.ref}`);
  for (const g of p.ranges) L.push(` area ${g.area} range ${g.ip} ${maskStr(g.prefix)}`);
  if (p.passDef) L.push(' passive-interface default', ...p.active.map((x) => ` no passive-interface ${longIf(x)}`));
  else L.push(...p.passive.map((x) => ` passive-interface ${longIf(x)}`));
  for (const n of p.nets) L.push(` network ${n.ip} ${n.wc} area ${n.area}`);
  if (p.defOrig) L.push(` default-information originate${p.defOrig === 'always' ? ' always' : ''}`);
  return [...L, '!'];
}

// ---------- la consola IOS ----------
export function promptOf(r: ORouter) {
  const m = r.mode;
  return `${r.name}${m === 'exec' ? '' : m === 'config' ? '(config)' : m === 'router' ? '(config-router)' : '(config-if)'}#`;
}
const is = (tok: string | undefined, word: string, min = 2) => !!tok && tok.length >= Math.min(min, word.length) && word.startsWith(tok.toLowerCase());
export function ifParse(r: ORouter, s: string): OIf | null {
  const m = s.toLowerCase().match(/^([a-z]+)(\d+(?:\/\d+)?)$/);
  if (!m) return null;
  return r.ifs.find((i) => longIf(i.name).toLowerCase().startsWith(m[1]) && i.name.replace(/^[A-Za-z]+/, '') === m[2]) ?? null;
}
interface Tok { t: string; at: number }
class Bad extends Error { constructor(public at: number, public hint: string) { super(hint); } }

export function ios(N: ONet, id: string, line: string): IosOut {
  const r = rt(N, id);
  const mode = r.mode;
  const ts: Tok[] = [...line.matchAll(/\S+/g)].map((m) => ({ t: m[0], at: m.index! }));
  const w = (k: number) => ts[k]?.t.toLowerCase();
  const ev: string[] = [];
  const o = (out: OLine[] = [], m = r.mode, ok = true): IosOut => {
    r.mode = m;
    return { out, mode: m, ev, ok };
  };
  const bad = (k: number, hint: string): never => {
    throw new Bad(ts[k]?.at ?? -1, hint);
  };
  /** algo ha cambiado: la red se recoloca y la consola enseña los avisos de este router */
  const done = (e: string[], extra: OLine[] = [], m = r.mode) => {
    ev.push('cfg', `cfg-${id}`, ...e.flatMap((x) => [x, `${x}-${id}`]));
    N.t += 2;
    const before = N.log.length;
    settle(N);
    const nu = N.log.length >= before ? N.log.slice(before) : N.log.slice(-6);
    return o([...extra, ...nu.filter((l) => l.r === id).map((l) => T1(l.m, l.m.includes('to DOWN') ? 'err' : 'ok'))], m);
  };
  const ipAt = (k: number, what: string) => (isIp(w(k) ?? '') ? w(k)! : bad(k, `Aquí va ${what}.`));
  const numAt = (k: number, lo: number, hi: number, what: string) => {
    const n = +(w(k) ?? NaN);
    return Number.isInteger(n) && n >= lo && n <= hi ? n : bad(k, `Aquí va ${what}, de ${lo} a ${hi}.`);
  };
  const areaAt = (k: number) => (isIp(w(k) ?? '') ? ip2n(w(k)!) : numAt(k, 0, 4294967295, 'el número de área'));
  const ifAt = (k: number) => ifParse(r, (w(k) ?? '') + (/^[a-z]+$/.test(w(k) ?? '') ? (w(k + 1) ?? '') : '')) ?? bad(k, `${r.name} no tiene esa interfaz. Tiene: ${r.ifs.map((i) => i.name).join(', ')}.`);
  try {
    if (!ts.length) return o();
    if (w(0) === '?' || w(0) === 'help') return o(helpOf(mode));
    if (mode !== 'exec') {
      if (is(w(0), 'end', 3)) return o([], 'exec');
      if (w(0) === 'do') {
        r.mode = 'exec';
        const x = ios(N, id, line.slice(ts[1]?.at ?? line.length));
        r.mode = mode;
        return { ...x, mode };
      }
      if (is(w(0), 'exit', 2)) return o([], mode === 'config' ? 'exec' : 'config');
    }
    if (mode === 'exec') return exec();
    const no = w(0) === 'no';
    const k = no ? 1 : 0;
    if (mode === 'router') {
      const x = router(no, k);
      if (x) return x;
    }
    if (mode.startsWith('if:')) {
      const x = iface(no, k, ifN(r, mode.slice(3))!);
      if (x) return x;
    }
    return config(no, k);
  } catch (e) {
    if (!(e instanceof Bad)) throw e;
    ev.push('cli-err');
    r.mode = mode;
    const caret = e.at >= 0 ? ' '.repeat(promptOf(r).length + 1 + e.at) + '^' : '';
    return { out: [...(caret ? [T1(caret, 'err')] : []), T1(e.at >= 0 ? "% Invalid input detected at '^' marker." : '% Incomplete command.', 'err'), T1(e.hint, 'mute')], mode, ev, ok: false };
  }

  function config(no: boolean, k: number): IosOut {
    if (is(w(k), 'router', 4)) {
      if (!is(w(k + 1), 'ospf', 2)) bad(k + 1, 'Aquí solo está OSPF: router ospf 1.');
      const pid = numAt(k + 2, 1, 65535, 'el número de proceso');
      if (no) {
        r.p = null;
        for (const i of r.ifs) delete i.area;
        return done(['ospf-off'], [], 'config');
      }
      if (r.p && r.p.pid !== pid) bad(k + 2, `${r.name} ya tiene el proceso ${r.p.pid}. Aquí usamos uno por router: router ospf ${r.p.pid}.`);
      if (!r.p) {
        r.p = { pid, ridNow: '', nets: [], passive: [], active: [], ref: 100, ranges: [] };
        r.p.ridNow = autoRid(N, r);
        return done(['ospf-on'], [], 'router');
      }
      return o([], 'router');
    }
    if (is(w(k), 'interface', 3)) {
      const i = ifAt(k + 1);
      ev.push(`if-${id}-${i.name}`);
      return o([], 'if:' + i.name);
    }
    if (w(k) === 'ip' && is(w(k + 1), 'route', 3)) {
      const dst = ipAt(k + 2, 'la red de destino');
      const pfx = prefixOf(ipAt(k + 3, 'la máscara')) ?? bad(k + 3, 'Eso no es una máscara. En ip route va la máscara normal, no la wildcard.');
      const nh = w(k + 4) ?? bad(k + 4, 'Falta el siguiente salto (una IP) o Null0.');
      const via = isIp(nh) ? nh : undefined;
      const dev = via ? undefined : nh === 'null0' ? 'Null0' : ifAt(k + 4).name;
      const ad = w(k + 5) ? numAt(k + 5, 1, 255, 'la distancia administrativa') : 1;
      if (no) {
        const n0 = r.st.length;
        r.st = r.st.filter((s) => !(s.dst === dst && s.prefix === pfx && s.via === via && s.dev === dev));
        if (r.st.length === n0) return o([T1('%No matching route to delete', 'err')], r.mode, false);
        return done(['static-del']);
      }
      if (netOf(dst, pfx) !== dst) return o([T1('%Inconsistent address and mask', 'err')], r.mode, false);
      r.st = [...r.st.filter((s) => !(s.dst === dst && s.prefix === pfx && s.via === via && s.dev === dev)), { dst, prefix: pfx, via, dev, ad }];
      return done(['static-add']);
    }
    if (is(w(k), 'network', 3) || is(w(k), 'passive-interface', 4) || is(w(k), 'router-id', 8)) bad(k, 'Eso va dentro del proceso: primero router ospf 1.');
    return bad(k, `No conozco esa orden en este modo. Escribe ? para ver las que hay.`);
  }

  function router(no: boolean, k: number): IosOut | null {
    const p = r.p!;
    if (w(k)?.startsWith('router-')) {
      const old = p.rid;
      if (no) delete p.rid;
      else p.rid = ipAt(k + 1, 'el router-id, con forma de IP (por ejemplo 1.1.1.1)');
      if (p.rid === old) return o();
      if (nbrs(N, r).some((n) => n.state === 'FULL')) {
        ev.push('cfg', 'rid-wait', `rid-wait-${id}`);
        return o([T1('% OSPF: Reload or use "clear ip ospf process" command, for this to take effect', 'key')]);
      }
      p.ridNow = p.rid ?? autoRid(N, r);
      return done(['rid']);
    }
    if (is(w(k), 'network', 3)) {
      const ip = ipAt(k + 1, 'la dirección de la red');
      let wc = ipAt(k + 2, 'la wildcard (por ejemplo 0.0.0.255)');
      if (!is(w(k + 3), 'area', 2)) bad(k + 3, 'Falta el área: network 10.34.0.0 0.0.255.255 area 0.');
      const area = areaAt(k + 4);
      const extra: OLine[] = [];
      if (wc !== '255.255.255.255' && prefixOf(wc) !== null && prefixOf(wc)! > 0) {
        wc = n2ip(~ip2n(wc) >>> 0);
        extra.push(T1(`(Eso era una máscara: IOS la guarda como wildcard, ${wc})`, 'mute'));
      }
      const n: NetSt = { ip: n2ip((ip2n(ip) & ~ip2n(wc)) >>> 0), wc, area };
      const same = (x: NetSt) => x.ip === n.ip && x.wc === n.wc;
      if (no) {
        if (!p.nets.some((x) => same(x) && x.area === area)) return o([T1('% No hay ningún network así. Míralos con do show running-config', 'err')], r.mode, false);
        p.nets = p.nets.filter((x) => !same(x));
        return done(['net-del']);
      }
      const hit = r.ifs.filter((i) => wmatch(n, i.ip));
      p.nets = [...p.nets.filter((x) => !same(x)), n];
      if (!hit.length) extra.push(T1('(Ninguna interfaz de este router cae ahí: no hace nada)', 'mute'));
      return done(['net-add', `net-area${area}`], extra);
    }
    if (is(w(k), 'passive-interface', 4)) {
      if (w(k + 1) === 'default') {
        p.passDef = !no;
        p.passive = [];
        p.active = [];
        return done([no ? 'active' : 'passive']);
      }
      const nm = ifAt(k + 1).name;
      if (no) (p.passive = p.passive.filter((x) => x !== nm)), p.passDef && !p.active.includes(nm) && p.active.push(nm);
      else (p.active = p.active.filter((x) => x !== nm)), !p.passDef && !p.passive.includes(nm) && p.passive.push(nm);
      return done([no ? 'active' : 'passive']);
    }
    if (is(w(k), 'default-information', 5)) {
      if (!no && !is(w(k + 1), 'originate', 3)) bad(k + 1, 'default-information originate');
      if (no) delete p.defOrig;
      else p.defOrig = is(w(k + 2), 'always', 2) ? 'always' : 'yes';
      return done([no ? 'def-off' : 'def-on']);
    }
    if (is(w(k), 'auto-cost', 4)) {
      p.ref = no ? 100 : numAt(k + 2, 1, 4294967, 'el ancho de banda de referencia en Mb/s');
      return done(['ref'], no ? [] : [T1('% OSPF: Reference bandwidth is changed.', 'key'), T1('        Please ensure reference bandwidth is consistent across all routers.', 'key')]);
    }
    if (is(w(k), 'area', 2)) {
      const area = areaAt(k + 1);
      if (!is(w(k + 2), 'range', 2)) bad(k + 2, 'En este laboratorio: area N range RED MÁSCARA.');
      const ip = ipAt(k + 3, 'la red del resumen');
      const pfx = prefixOf(ipAt(k + 4, 'la máscara (normal, no wildcard)')) ?? bad(k + 4, 'En area range va la máscara normal: 255.255.254.0.');
      const n = netOf(ip, pfx);
      p.ranges = p.ranges.filter((g) => !(g.area === area && g.ip === n && g.prefix === pfx));
      if (!no) p.ranges.push({ area, ip: n, prefix: pfx });
      return done([no ? 'range-del' : 'range']);
    }
    return null;
  }

  function iface(no: boolean, k: number, i: OIf): IosOut | null {
    if (is(w(k), 'shutdown', 3)) {
      if (no) delete i.shut;
      else i.shut = true;
      return done([no ? 'noshut' : 'shut'], [T1(`%LINK-5-CHANGED: Interface ${longIf(i.name)}, changed state to ${no ? 'up' : 'administratively down'}`, no ? 'ok' : 'err')]);
    }
    if (w(k) === 'ip' && w(k + 1) === 'mtu') {
      if (no) delete i.mtu;
      else i.mtu = numAt(k + 2, 68, 1500, 'la MTU');
      if (i.mtu === 1500) delete i.mtu;
      return done(['mtu']);
    }
    if (w(k) !== 'ip' || !is(w(k + 1), 'ospf', 2)) return null;
    const a = w(k + 2);
    const set = (key: 'cost' | 'prio' | 'hello' | 'dead', lo: number, hi: number, what: string) => {
      if (no) delete i[key];
      else i[key] = numAt(k + 3, lo, hi, what);
      return done([key]);
    };
    if (is(a, 'cost', 2)) return set('cost', 1, 65535, 'el coste');
    if (is(a, 'priority', 2)) return set('prio', 0, 255, 'la prioridad');
    if (is(a, 'hello-interval', 3)) {
      if (!no && +w(k + 3)! === 10) delete i.dead;
      return set('hello', 1, 65535, 'los segundos entre hellos');
    }
    if (is(a, 'dead-interval', 3)) return set('dead', 1, 65535, 'los segundos sin hellos para dar por muerto al vecino');
    if (is(a, 'network', 3)) {
      const v = w(k + 3);
      if (!no && !is(v, 'point-to-point', 9) && !is(v, 'broadcast', 2)) bad(k + 3, 'point-to-point o broadcast.');
      if (!no && is(v, 'point-to-point', 9)) i.ntype = 'p2p';
      else delete i.ntype;
      return done(['ntype']);
    }
    if (is(a, 'authentication', 2)) {
      if (!no && !is(w(k + 3), 'message-digest', 3)) bad(k + 3, 'ip ospf authentication message-digest');
      i.auth = !no;
      if (no) delete i.auth;
      return done(['auth']);
    }
    if (is(a, 'message-digest-key', 9)) {
      if (no) delete i.key;
      else {
        numAt(k + 3, 1, 255, 'el número de clave');
        if (w(k + 4) !== 'md5') bad(k + 4, 'ip ospf message-digest-key 1 md5 CLAVE');
        i.key = (ts[k + 5] ?? bad(k + 5, 'Falta la clave.')).t;
      }
      return done(['key']);
    }
    if (/^\d+$/.test(a ?? '')) {
      if (!r.p) bad(k + 2, 'Primero enciende el proceso: router ospf 1.');
      if (+a! !== r.p!.pid) bad(k + 2, `El proceso de este router es el ${r.p!.pid}.`);
      if (!is(w(k + 3), 'area', 2)) bad(k + 3, 'ip ospf 1 area 0');
      if (no) delete i.area;
      else i.area = areaAt(k + 4);
      return done(['if-area']);
    }
    return bad(k + 2, 'Aquí: cost, priority, hello-interval, dead-interval, network, authentication, message-digest-key o 1 area N.');
  }

  function exec(): IosOut {
    const K = solve(N);
    const need = () => {
      if (!r.p) throw new Bad(-1, `${r.name} no tiene OSPF encendido: conf t, router ospf 1.`);
    };
    const E = (e: string) => ev.push(e, `${e}-${id}`);
    if (is(w(0), 'configure', 4)) {
      ev.push('conf');
      return o([T1('Enter configuration commands, one per line.  End with CNTL/Z.', 'mute')], 'config');
    }
    if (is(w(0), 'enable', 2) || is(w(0), 'exit', 3)) return o();
    if (is(w(0), 'write', 2) || is(w(0), 'copy', 4)) return o([T1('Building configuration...'), T1('[OK]', 'ok')]);
    if (is(w(0), 'clear', 2)) {
      if (w(1) !== 'ip' || !is(w(2), 'ospf', 2) || !is(w(3), 'process', 2)) bad(1, 'clear ip ospf process');
      need();
      N.t += 5;
      const n0 = N.log.length;
      clearProc(N, id);
      E('clear-proc');
      return o([T1('Reset ALL OSPF processes? [no]: yes', 'mute'), ...N.log.slice(Math.min(n0, N.log.length)).filter((l) => l.r === id).map((l) => T1(l.m, l.m.includes('to DOWN') ? 'err' : 'ok'))]);
    }
    if (w(0) === 'ping' || is(w(0), 'traceroute', 5)) {
      const ip = ipAt(1, 'la IP de destino');
      const t = trip(K, id, ip);
      E(w(0) === 'ping' ? 'rping' : 'rtrace');
      if (w(0) === 'ping') return o([T1('Type escape sequence to abort.', 'mute'), T1(`Sending 5, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:`), T1(t.ok ? '!!!!!' : t.res === 'noroute' && t.go.at !== id ? 'U.U.U' : '.....', t.ok ? 'ok' : 'err'), T1(`Success rate is ${t.ok ? 100 : 0} percent (${t.ok ? 5 : 0}/5)`)], mode, t.ok);
      return o([T1(`Tracing the route to ${ip}`), ...traceLines(K, t)], mode, t.ok);
    }
    if (is(w(0), 'debug', 3)) {
      need();
      if (w(1) !== 'ip' || !is(w(2), 'ospf', 2)) bad(1, 'debug ip ospf hello');
      E('debug');
      const out: OLine[] = [T1('OSPF hello debugging is on', 'mute')];
      for (const i of r.ifs) {
        if (!speaks(N, r, i)) continue;
        out.push(T1(`OSPF-${r.p!.pid} HELLO ${i.name}: Send hello to 224.0.0.5 area ${areaOf(r, i)} from ${i.ip}`));
        for (const x of N.R)
          for (const j of x.ifs) {
            if (x === r || j.seg !== i.seg || !speaks(N, x, j)) continue;
            out.push(T1(`OSPF-${r.p!.pid} HELLO ${i.name}: Rcv hello from ${x.p!.ridNow} area ${areaOf(x, j)} ${j.ip}`));
            if (areaOf(x, j) !== areaOf(r, i)) out.push(T1(`%OSPF-4-ERRRCV: Received invalid packet: mismatched area ID from ${j.ip}, ${longIf(i.name)}`, 'err'));
            else if (authKey(i) !== authKey(j)) out.push(T1(`OSPF-${r.p!.pid} ADJ ${i.name}: Rcv pkt from ${j.ip} : Mismatched Authentication ${i.auth === j.auth ? 'Key' : 'type'}`, 'err'));
            else if (helloOf(i) !== helloOf(j) || deadOf(i) !== deadOf(j)) out.push(T1(`OSPF-${r.p!.pid} HELLO ${i.name}: Mismatched hello parameters from ${j.ip}`, 'err'), T1(`OSPF-${r.p!.pid} HELLO ${i.name}: Dead R ${deadOf(j)} C ${deadOf(i)}, Hello R ${helloOf(j)} C ${helloOf(i)}`, 'err'), T1('(R es lo recibido, C lo configurado aquí)', 'mute'));
            else if (x.p!.ridNow === r.p!.ridNow) out.push(T1(`%OSPF-4-DUP_RTRID_NBR: OSPF detected duplicate router-id ${x.p!.ridNow} from ${j.ip} on interface ${longIf(i.name)}`, 'err'));
            else if (mtuOf(i) !== mtuOf(j)) out.push(T1(`OSPF-${r.p!.pid} ADJ ${i.name}: Nbr ${x.p!.ridNow} has ${mtuOf(j) > mtuOf(i) ? 'larger' : 'smaller'} interface MTU`, 'err'));
          }
      }
      return o(out);
    }
    if (!is(w(0), 'show', 2)) return bad(0, 'En este modo: show ..., ping, traceroute, debug ip ospf hello, clear ip ospf process o conf t.');
    if (is(w(1), 'running-config', 3)) {
      E('show-run');
      return o((ts.length > 2 ? ospfCfg(r) : runCfg(r)).map((l) => T1(l, l === '!' ? 'mute' : undefined)));
    }
    if (is(w(1), 'logging', 3)) {
      E('show-log');
      const L = N.log.filter((l) => l.r === id).slice(-12);
      return o(L.length ? L.map((l) => T1(`*${String(Math.floor(l.t / 60)).padStart(2, '0')}:${String(l.t % 60).padStart(2, '0')}: ${l.m}`, l.m.includes('to DOWN') ? 'err' : undefined)) : [T1('(vacío)', 'mute')]);
    }
    if (w(1) !== 'ip') return bad(1, 'show ip route, show ip ospf neighbor, show ip ospf database, show ip ospf interface brief, show ip interface brief, show ip protocols, show running-config…');
    if (is(w(2), 'route', 2)) {
      E('show-route');
      if (isIp(w(3) ?? '')) {
        const e = lookup(K, id, w(3)!);
        return o(e ? [T1(`Routing entry for ${pk(e.dst, e.prefix)}`), T1(`  Known via "${e.code[0] === 'O' ? `ospf ${r.p!.pid}` : e.code === 'S' ? 'static' : 'connected'}", distance ${e.ad}, metric ${e.metric}`), ...e.nh.map((h) => T1(`  * ${h.via ?? 'directly connected'}${h.dev ? ', via ' + longIf(h.dev) : ''}`))] : [T1('% Network not in table', 'err')], mode, !!e);
      }
      return o(showRoute(K, id, is(w(3), 'ospf', 2)));
    }
    if (is(w(2), 'interface', 3)) {
      E('show-ipint');
      return o([T1(P('Interface', 22) + P('IP-Address', 16) + P('Status', 23) + 'Protocol', 'mute'), ...r.ifs.map((i): OLine => {
        const up = ifUp(N, r, i);
        return [[P(longIf(i.name), 22)], [P(i.ip, 16)], [P(i.shut ? 'administratively down' : up ? 'up' : 'down', 23), up ? 'ok' : 'err'], [up ? 'up' : 'down', up ? 'ok' : 'err']];
      })]);
    }
    if (is(w(2), 'protocols', 2)) {
      need();
      E('show-proto');
      const p = r.p!;
      return o([T1(`Routing Protocol is "ospf ${p.pid}"`, 'key'), T1(`  Router ID ${p.ridNow}`), T1(`  Number of areas in this router is ${K.areas[id].length}`), T1('  Routing for Networks:'), ...p.nets.map((n) => T1(`    ${n.ip} ${n.wc} area ${n.area}`)), T1(`  Reference bandwidth unit is ${p.ref} mbps`), T1('  Passive Interface(s):'), ...r.ifs.filter((i) => isPassive(r, i)).map((i) => T1(`    ${longIf(i.name)}`)), T1('  Distance: (default is 110)')]);
    }
    if (is(w(2), 'ospf', 2)) {
      need();
      if (!w(3)) {
        E('show-ospf');
        const p = r.p!;
        return o([T1(` Routing Process "ospf ${p.pid}" with ID ${p.ridNow}`, 'key'), ...(K.abr[id] ? [T1(' It is an area border router')] : []), ...(K.asbr[id] ? [T1(' It is an autonomous system boundary router')] : []), T1(` Reference bandwidth unit is ${p.ref} mbps`), ...K.areas[id].flatMap((a) => [T1(`    Area ${a === 0 ? 'BACKBONE(0)' : a}`), T1(`        Number of interfaces in this area is ${r.ifs.filter((i) => areaOf(r, i) === a).length}`)])]);
      }
      if (is(w(3), 'neighbor', 1)) {
        E('show-nbr');
        return o(showNbr(K, id));
      }
      if (is(w(3), 'database', 2)) {
        E('show-db');
        return o(showDb(K, id));
      }
      if (is(w(3), 'interface', 3)) {
        E('show-ospfint');
        const on = r.ifs.filter((i) => areaOf(r, i) !== null);
        if (!w(4) || is(w(4), 'brief', 1)) return o([T1(P('Interface', 11) + P('PID', 6) + P('Area', 6) + P('IP Address/Mask', 20) + P('Cost', 6) + P('State', 7) + 'Nbrs F/C', 'mute'), ...on.map((i) => {
          const nb = K.nb[id].filter((n) => n.i === i);
          return T1(P(i.name, 11) + P(r.p!.pid, 6) + P(areaOf(r, i)!, 6) + P(`${i.ip}/${i.prefix}`, 20) + P(costOf(r, i), 6) + P(!ifUp(N, r, i) ? 'DOWN' : { DR: 'DR', BDR: 'BDR', DROTHER: 'DROTH', P2P: 'P2P' }[isPassive(r, i) ? 'DR' : roleOf(N, r, i)], 7) + `${nb.filter((n) => n.state === 'FULL').length}/${nb.length}`);
        })]);
        const i = ifAt(4);
        if (areaOf(r, i) === null) return o([T1(`%OSPF: OSPF not enabled on ${longIf(i.name)}`, 'err')], mode, false);
        const d = drOf(N, r, i);
        const rid = (x?: string) => (x ? rt(N, x).p?.ridNow : 'ninguno');
        return o([T1(`${longIf(i.name)} is ${ifUp(N, r, i) ? 'up' : 'down'}, line protocol is ${ifUp(N, r, i) ? 'up' : 'down'}`), T1(`  Internet Address ${i.ip}/${i.prefix}, Area ${areaOf(r, i)}`), T1(`  Process ID ${r.p!.pid}, Router ID ${r.p!.ridNow}, Network Type ${i.ntype ? 'POINT_TO_POINT' : 'BROADCAST'}, Cost: ${costOf(r, i)}`), ...(i.ntype || isPassive(r, i) ? [] : [T1(`  State ${roleOf(N, r, i)}, Priority ${i.prio ?? 1}`), T1(`  Designated Router (ID) ${rid(d?.dr)}`), T1(`  Backup Designated router (ID) ${rid(d?.bdr)}`)]), T1(`  Timer intervals configured, Hello ${helloOf(i)}, Dead ${deadOf(i)}, Wait ${deadOf(i)}, Retransmit 5`), T1(isPassive(r, i) ? '    No Hellos (Passive interface)' : `    Hello due in 00:00:0${Math.min(9, helloOf(i) - 1)}`), ...(i.auth ? [T1('  Cryptographic authentication enabled')] : [])]);
      }
    }
    return bad(ts.length > 3 ? 3 : 2, 'Prueba: show ip route, show ip ospf neighbor, show ip ospf database, show ip ospf interface brief.');
  }
}
export function traceLines(K: Know, t: Trip): OLine[] {
  const N = K.N;
  const L: OLine[] = [];
  let n = 1;
  const own = !host(t.from);
  t.go.path.slice(own ? 1 : 0).forEach((id, k, a) => {
    const prev = k ? a[k - 1] : own ? t.go.path[0] : null;
    const r = rt(N, id);
    // contesta con la IP de la interfaz por donde le entra el paquete
    const pi = prev ? r.ifs.find((i) => !i.loop && rt(N, prev).ifs.some((j) => j.seg === i.seg)) : r.ifs.find((i) => i.seg === host(t.from)?.seg);
    if (n <= 12) L.push(T1(`  ${n++} ${pi?.ip ?? r.ifs[0].ip} (${r.name})  ${k + 1} ms`));
  });
  if (t.ok) {
    if (host(t.dst) || HOSTS.some((h) => h.ip === t.dst)) L.push(T1(`  ${n} ${t.dst}  ${n + 1} ms`, 'ok'));
  } else L.push(T1(t.res === 'loop' ? '  … y así hasta el salto 30: es un bucle' : t.res === 'hijack' ? `  (contesta el intruso haciéndose pasar por ${t.dst})` : `  ${n} * * *${t.res === 'noroute' ? '  !H (sin ruta)' : ''}`, 'err'));
  return L;
}
function helpOf(mode: string): OLine[] {
  const H: Record<string, [string, string][]> = {
    exec: [['show ip route [ospf]', 'la tabla de rutas'], ['show ip ospf neighbor', 'los vecinos y su estado'], ['show ip ospf database', 'el mapa (LSDB)'], ['show ip ospf interface brief', 'área, coste y papel de cada interfaz'], ['show ip protocols', 'router-id, networks, pasivas'], ['show running-config', 'la configuración'], ['show logging', 'los avisos'], ['debug ip ospf hello', 'qué hellos llegan y qué no encaja'], ['ping IP / traceroute IP', 'probar el camino'], ['clear ip ospf process', 'reiniciar OSPF'], ['configure terminal', 'configurar']],
    config: [['router ospf 1', 'encender OSPF'], ['interface g0/0', 'configurar una interfaz'], ['ip route RED MÁSCARA SALTO', 'una ruta estática'], ['no ...', 'deshacer'], ['do show ...', 'mirar sin salir'], ['end', 'salir']],
    router: [['router-id 1.1.1.1', 'el nombre del router en OSPF'], ['network RED WILDCARD area N', 'qué interfaces entran, y en qué área'], ['passive-interface g0/1', 'anunciar la red sin buscar vecinos'], ['auto-cost reference-bandwidth 1000', 'cambiar cómo se calcula el coste'], ['default-information originate', 'repartir la ruta por defecto'], ['area 1 range RED MÁSCARA', 'resumir un área (en el ABR)'], ['exit', 'volver']],
    if: [['ip ospf cost N', 'poner el coste a mano'], ['ip ospf priority N', 'para la elección de DR (0: nunca)'], ['ip ospf hello-interval N', 'cada cuánto se saluda'], ['ip ospf network point-to-point', 'sin DR en un cable de dos'], ['ip ospf 1 area N', 'meter la interfaz en OSPF'], ['ip ospf authentication message-digest', 'pedir clave'], ['ip ospf message-digest-key 1 md5 CLAVE', 'la clave'], ['ip mtu N', 'la MTU'], ['shutdown / no shutdown', 'apagar o encender']],
  };
  return H[mode.startsWith('if:') ? 'if' : mode].map(([a, b]) => [[P(a, 40), 'key'], [b, 'mute']]);
}
