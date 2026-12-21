// Motor del módulo 16 (Rutas estáticas). TS puro, sin Svelte: testeable.
// Routers con interfaces, rutas conectadas, locales y estáticas (con distancia administrativa, Null0 y
// siguiente salto recursivo). El paquete se reenvía por el prefijo más largo, baja el TTL en cada router y la
// respuesta hace su propio camino de vuelta. Sobre eso: ping, traceroute y las salidas de Cisco y de Linux.
import { ip2n, n2ip, isIp, maskOf, netOf, sameNet } from './term/net';

export type Kind = 'router' | 'pc' | 'server' | 'isp' | 'web';
export interface RIf {
  name: string;
  ip: string;
  prefix: number;
  /** segmento (cable punto a punto o LAN con su switch) */
  seg: string;
  shut?: boolean;
}
export interface SRoute {
  dst: string;
  prefix: number;
  /** siguiente salto */
  via?: string;
  /** interfaz de salida (o Null0) */
  dev?: string;
  /** distancia administrativa: 1 por defecto */
  ad?: number;
}
export interface RNode {
  id: string;
  name: string;
  kind: Kind;
  ifs: RIf[];
  routes: SRoute[];
  x: number;
  y: number;
  /** no se puede configurar (el router del ISP, los equipos de Internet) */
  fixed?: boolean;
}
export interface RSeg {
  id: string;
  kind: 'lan' | 'p2p';
  down?: boolean;
  /** dónde se dibuja el switch de una LAN */
  x?: number;
  y?: number;
}
export interface RNet {
  nodes: RNode[];
  segs: RSeg[];
}

export const NULL0 = 'Null0';
export const isRouter = (n: RNode) => n.kind === 'router' || n.kind === 'isp';
export const nodeOf = (N: RNet, id: string) => N.nodes.find((n) => n.id === id);
export const segOf = (N: RNet, id: string) => N.segs.find((s) => s.id === id);
export const ifOf = (n: RNode, name: string) => n.ifs.find((i) => i.name.toLowerCase() === name.toLowerCase());
export const owner = (N: RNet, ip: string) => N.nodes.find((n) => n.ifs.some((i) => i.ip === ip));
export const longIf = (name: string) => (name === NULL0 ? NULL0 : name.replace(/^G/, 'GigabitEthernet'));
export const maskStr = (p: number) => n2ip(maskOf(p));
/** 255.255.254.0 → 23 (null si no es una máscara válida) */
export function prefixOf(mask: string): number | null {
  if (!isIp(mask)) return null;
  const n = ip2n(mask);
  const p = 32 - Math.log2((~n >>> 0) + 1);
  return Number.isInteger(p) && maskOf(p) === n ? p : null;
}
export const cidr = (d: string, p: number) => `${d}/${p}`;
export const isDefault = (r: { prefix: number }) => r.prefix === 0;
export const rkey = (r: { dst: string; prefix: number }) => cidr(r.dst, r.prefix);

/** una interfaz está arriba si no está apagada, su cable no está cortado y, en un punto a punto, el otro lado tampoco está apagado */
export function ifUp(N: RNet, i: RIf): boolean {
  if (i.shut) return false;
  const s = segOf(N, i.seg);
  if (!s || s.down) return false;
  if (s.kind === 'p2p') return N.nodes.some((n) => n.ifs.some((j) => j !== i && j.seg === i.seg && !j.shut));
  return true;
}

// ---------- la tabla de rutas ----------
export type Code = 'C' | 'L' | 'S';
export interface Entry {
  code: Code;
  dst: string;
  prefix: number;
  ad: number;
  via?: string;
  dev?: string;
  /** la ruta estática de la que sale */
  src?: SRoute;
}
export interface Off {
  r: SRoute;
  why: string;
}
export interface Rib {
  on: Entry[];
  /** estáticas que no están en la tabla, y por qué */
  off: Off[];
}
const ord = (a: Entry, b: Entry) => ip2n(a.dst) - ip2n(b.dst) || a.prefix - b.prefix || (a.code === 'C' ? -1 : 1);

function bestMatch(list: Entry[], ip: string): Entry | null {
  let best: Entry | null = null;
  for (const e of list) if (sameNet(ip, e.dst, e.prefix) && (!best || e.prefix > best.prefix)) best = e;
  return best;
}
export function rib(N: RNet, n: RNode): Rib {
  const conn: Entry[] = [];
  for (const i of n.ifs)
    if (i.ip && ifUp(N, i)) {
      conn.push({ code: 'C', dst: netOf(i.ip, i.prefix), prefix: i.prefix, ad: 0, dev: i.name });
      if (isRouter(n)) conn.push({ code: 'L', dst: i.ip, prefix: 32, ad: 0, dev: i.name });
    }
  const off: Off[] = [];
  const valid: Entry[] = [];
  // estáticas con interfaz de salida (o Null0): solo dependen de esa interfaz
  const pend: SRoute[] = [];
  for (const r of n.routes) {
    const e: Entry = { code: 'S', dst: r.dst, prefix: r.prefix, ad: r.ad ?? 1, via: r.via, dev: r.dev, src: r };
    if (r.dev === NULL0) valid.push(e);
    else if (r.dev) {
      const i = ifOf(n, r.dev);
      if (i && ifUp(N, i)) valid.push(e);
      else off.push({ r, why: `${r.dev} está caída` });
    } else pend.push(r);
  }
  // estáticas con siguiente salto: el salto tiene que poder alcanzarse con lo que ya hay (búsqueda recursiva)
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of [...pend]) {
      const pool = winners([...conn, ...valid]);
      // el siguiente salto se resuelve por rutas concretas, no por la ruta por defecto
      const m = bestMatch(pool.filter((x) => x.src !== r && !isDefault(x)), r.via!);
      if (m && m.dev !== NULL0) {
        valid.push({ code: 'S', dst: r.dst, prefix: r.prefix, ad: r.ad ?? 1, via: r.via, src: r });
        pend.splice(pend.indexOf(r), 1);
        changed = true;
      }
    }
  }
  for (const r of pend) off.push({ r, why: `no sabe llegar a ${r.via}` });
  const all = [...conn, ...valid];
  const on = winners(all);
  for (const e of all) if (e.src && !on.includes(e)) off.push({ r: e.src, why: `de reserva: distancia ${e.ad}, la de la tabla tiene ${on.find((x) => x.dst === e.dst && x.prefix === e.prefix)?.ad}` });
  return { on: on.sort(ord), off };
}
/** por cada red, la de menor distancia administrativa (si empatan, se quedan todas) */
function winners(all: Entry[]): Entry[] {
  const best = new Map<string, number>();
  for (const e of all) best.set(rkey(e), Math.min(best.get(rkey(e)) ?? 999, e.ad));
  return all.filter((e) => e.ad === best.get(rkey(e)));
}
/** todas las rutas que coinciden con un destino, la ganadora primero */
export function matching(N: RNet, n: RNode, ip: string): Entry[] {
  return rib(N, n).on.filter((e) => sameNet(ip, e.dst, e.prefix)).sort((a, b) => b.prefix - a.prefix);
}
export const lookup = (N: RNet, n: RNode, ip: string): Entry | null => matching(N, n, ip)[0] ?? null;
export const gwLast = (R: Rib) => R.on.find((e) => isDefault(e));

/** por dónde sale de verdad: interfaz y siguiente salto (resolviendo recursivamente) */
export interface Egress {
  dev: string;
  nh: string;
  entry: Entry;
}
export function egress(N: RNet, n: RNode, ip: string): Egress | null | 'null0' {
  const R = rib(N, n).on;
  let e = bestOf(R, ip);
  if (!e) return null;
  const first = e;
  let nh = e.via ?? ip;
  for (let k = 0; k < 6; k++) {
    if (e.dev === NULL0) return 'null0';
    if (e.dev) return { dev: e.dev, nh: e.code === 'C' ? ip : nh, entry: first };
    const nx = bestOf(R, e.via!);
    if (!nx) return null;
    if (nx.code === 'C') return { dev: nx.dev!, nh: e.via!, entry: first };
    nh = nx.via ?? nh;
    e = nx;
  }
  return null;
}
const bestOf = (R: Entry[], ip: string) => R.filter((e) => sameNet(ip, e.dst, e.prefix)).sort((a, b) => b.prefix - a.prefix)[0] ?? null;

// ---------- el viaje ----------
export interface Hop {
  node: string;
  /** interfaz por la que entró (vacía en el origen) */
  in?: string;
  out?: string;
  nh?: string;
  entry?: Entry;
  ttl: number;
}
export type End =
  | { k: 'ok'; at: string }
  | { k: 'no-route'; at: string }
  | { k: 'null0'; at: string }
  | { k: 'ttl'; at: string }
  | { k: 'arp'; at: string; ip: string }
  | { k: 'self' };
export interface Walk {
  hops: Hop[];
  end: End;
}
/** el paquete desde un equipo hasta una IP: no mira la vuelta */
export function walk(N: RNet, from: string, dst: string, ttl = 64): Walk {
  const hops: Hop[] = [];
  let cur = nodeOf(N, from)!;
  let inIf: string | undefined;
  let t = ttl;
  for (let guard = 0; guard < 80; guard++) {
    if (cur.ifs.some((i) => i.ip === dst && (ifUp(N, i) || guard === 0))) {
      hops.push({ node: cur.id, in: inIf, ttl: t });
      return { hops, end: guard === 0 ? { k: 'self' } : { k: 'ok', at: cur.id } };
    }
    if (guard > 0) {
      if (!isRouter(cur)) {
        hops.push({ node: cur.id, in: inIf, ttl: t });
        return { hops, end: { k: 'no-route', at: cur.id } };
      }
      t--;
      if (t <= 0) {
        hops.push({ node: cur.id, in: inIf, ttl: t });
        return { hops, end: { k: 'ttl', at: cur.id } };
      }
    }
    const eg = egress(N, cur, dst);
    if (eg === 'null0') {
      hops.push({ node: cur.id, in: inIf, ttl: t, entry: lookup(N, cur, dst) ?? undefined, out: NULL0 });
      return { hops, end: { k: 'null0', at: cur.id } };
    }
    if (!eg) {
      hops.push({ node: cur.id, in: inIf, ttl: t });
      return { hops, end: { k: 'no-route', at: cur.id } };
    }
    hops.push({ node: cur.id, in: inIf, out: eg.dev, nh: eg.nh, entry: eg.entry, ttl: t });
    const oi = ifOf(cur, eg.dev)!;
    const next = N.nodes.find((x) => x !== cur && x.ifs.some((i) => i.seg === oi.seg && i.ip === eg.nh && ifUp(N, i)));
    if (!next) return { hops, end: { k: 'arp', at: cur.id, ip: eg.nh } };
    inIf = next.ifs.find((i) => i.seg === oi.seg && i.ip === eg.nh)!.name;
    cur = next;
  }
  return { hops, end: { k: 'ttl', at: cur.id } };
}
/** la IP con la que un equipo origina un paquete hacia dst (la de su interfaz de salida) */
export function srcIp(N: RNet, n: RNode, dst: string): string | null {
  const eg = egress(N, n, dst);
  if (!eg || eg === 'null0') return n.ifs.find((i) => i.ip && ifUp(N, i))?.ip ?? null;
  return ifOf(n, eg.dev)?.ip ?? null;
}

export type Res = 'ok' | 'timeout' | 'unreach' | 'ttl' | 'self';
export interface Ping {
  res: Res;
  /** quién avisa (unreach / ttl) */
  from?: string;
  fromIp?: string;
  fwd: Walk;
  back?: Walk;
  /** explicación corta, en castellano */
  why: string;
  src: string;
}
/** IP de la interfaz por la que le entró el paquete a un router (la que usa para contestar con un error ICMP) */
const inIp = (N: RNet, h: Hop) => {
  const n = nodeOf(N, h.node)!;
  return (h.in && ifOf(n, h.in)?.ip) || n.ifs.find((i) => i.ip)?.ip || '';
};
export function ping(N: RNet, fromId: string, dst: string, o: { ttl?: number; src?: string } = {}): Ping {
  const n = nodeOf(N, fromId)!;
  const s = o.src ?? srcIp(N, n, dst) ?? '';
  const fwd = walk(N, fromId, dst, o.ttl ?? 64);
  const nm = (id: string) => nodeOf(N, id)?.name ?? id;
  if (fwd.end.k === 'self') return { res: 'self', fwd, why: 'es su propia IP', src: s };
  if (fwd.end.k === 'ok') {
    const d = nodeOf(N, fwd.end.at)!;
    const back = walk(N, d.id, s);
    if (back.end.k === 'ok' && back.end.at === fromId) return { res: 'ok', fwd, back, why: 'llega y vuelve', src: s };
    return { res: 'timeout', fwd, back, why: `llega a ${d.name}, pero la respuesta no vuelve: ${backWhy(N, back)}`, src: s };
  }
  if (fwd.end.k === 'arp') return { res: 'timeout', fwd, why: `${nm(fwd.end.at)} manda a ${fwd.end.ip}, pero ahí no contesta nadie`, src: s };
  // un router avisa con ICMP: tiene que poder llegar ese aviso
  const at = fwd.end.at;
  const last = fwd.hops[fwd.hops.length - 1];
  const rep = at === fromId ? s : inIp(N, last);
  const kind: Res = fwd.end.k === 'ttl' ? 'ttl' : 'unreach';
  const why = fwd.end.k === 'ttl' ? `el TTL se agota en ${nm(at)}` : fwd.end.k === 'null0' ? `${nm(at)} lo tira a Null0` : `${nm(at)} no tiene ruta a ${dst}`;
  if (at === fromId) return { res: kind, from: at, fromIp: rep, fwd, why, src: s };
  if (!isRouter(nodeOf(N, at)!)) return { res: 'timeout', fwd, why, src: s };
  const back = walk(N, at, s);
  if (back.end.k === 'ok' && back.end.at === fromId) return { res: kind, from: at, fromIp: rep, fwd, back, why, src: s };
  return { res: 'timeout', fwd, back, why: `${why}, y su aviso tampoco vuelve`, src: s };
}
function backWhy(N: RNet, w: Walk): string {
  const e = w.end;
  const nm = (id: string) => nodeOf(N, id)?.name ?? id;
  if (e.k === 'no-route') return `${nm(e.at)} no tiene ruta de vuelta`;
  if (e.k === 'null0') return `${nm(e.at)} la tira a Null0`;
  if (e.k === 'ttl') return `da vueltas hasta agotar el TTL`;
  if (e.k === 'arp') return `${nm(e.at)} la manda a ${e.ip} y no contesta nadie`;
  return 'se pierde';
}
export const reach = (N: RNet, a: string, dst: string) => ping(N, a, dst).res === 'ok';

export interface TraceLine {
  ttl: number;
  ip: string | null;
  node?: string;
  /** !N, !H, o nada */
  mark?: string;
}
export function trace(N: RNet, fromId: string, dst: string, max = 12): { lines: TraceLine[]; done: boolean } {
  const lines: TraceLine[] = [];
  let stars = 0;
  for (let t = 1; t <= max; t++) {
    const p = ping(N, fromId, dst, { ttl: t });
    if (p.res === 'ok') {
      lines.push({ ttl: t, ip: dst, node: p.fwd.end.k === 'ok' ? p.fwd.end.at : undefined });
      return { lines, done: true };
    }
    if (p.res === 'ttl') {
      lines.push({ ttl: t, ip: p.fromIp ?? null, node: p.from });
      stars = 0;
      continue;
    }
    if (p.res === 'unreach') {
      lines.push({ ttl: t, ip: p.fromIp ?? null, node: p.from, mark: '!N' });
      return { lines, done: true };
    }
    lines.push({ ttl: t, ip: null });
    if (++stars >= 3) break;
  }
  return { lines, done: false };
}

// ---------- configuración ----------
export const sameRoute = (a: SRoute, b: SRoute) => a.dst === b.dst && a.prefix === b.prefix && (a.via ?? '') === (b.via ?? '') && (a.dev ?? '') === (b.dev ?? '');
/** valida y normaliza una ruta (la red se ajusta a la máscara, como hace IOS si no coincide: lo rechaza) */
export function checkRoute(n: RNode, r: SRoute): string | null {
  if (!isIp(r.dst)) return 'la red no es una IP';
  if (!(r.prefix >= 0 && r.prefix <= 32)) return 'máscara no válida';
  if (netOf(r.dst, r.prefix) !== r.dst) return `${r.dst} no es una dirección de red para /${r.prefix} (sería ${netOf(r.dst, r.prefix)})`;
  if (!r.via && !r.dev) return 'falta el siguiente salto o la interfaz de salida';
  if (r.via && !isIp(r.via)) return 'el siguiente salto no es una IP';
  if (r.via && n.ifs.some((i) => i.ip === r.via)) return 'el siguiente salto es una IP de este mismo router';
  if (r.dev && r.dev !== NULL0 && !ifOf(n, r.dev)) return `no existe la interfaz ${r.dev}`;
  if (r.ad != null && !(r.ad >= 1 && r.ad <= 255)) return 'la distancia va de 1 a 255';
  return null;
}
export function addRoute(n: RNode, r: SRoute): string | null {
  const e = checkRoute(n, r);
  if (e) return e;
  const old = n.routes.find((x) => sameRoute(x, r));
  if (old) old.ad = r.ad;
  else n.routes.push({ ...r, dev: r.dev ? (r.dev === NULL0 ? NULL0 : ifOf(n, r.dev)!.name) : undefined });
  return null;
}
export function delRoute(n: RNode, r: Partial<SRoute> & { dst: string; prefix: number }): number {
  const before = n.routes.length;
  n.routes = n.routes.filter((x) => !(x.dst === r.dst && x.prefix === r.prefix && (r.via == null || x.via === r.via) && (r.dev == null || x.dev === r.dev)));
  return before - n.routes.length;
}
export const clone = (N: RNet): RNet => JSON.parse(JSON.stringify(N));

// ---------- texto ----------
/** una línea de show ip route */
export function ciscoLine(e: Entry): string {
  const net = cidr(e.dst, e.prefix);
  if (e.code === 'C' || e.code === 'L') return `${net} is directly connected, ${longIf(e.dev!)}`;
  if (e.dev === NULL0 || (e.dev && !e.via)) return `${net} is directly connected, ${longIf(e.dev!)}`;
  return `${net} [${e.ad}/0] via ${e.via}${e.dev ? `, ${longIf(e.dev)}` : ''}`;
}
export const codeOf = (e: Entry) => (e.code === 'S' && isDefault(e) ? 'S*' : e.code);
/** la orden de IOS que crea una estática */
export function ciscoCmd(r: SRoute): string {
  return `ip route ${r.dst} ${maskStr(r.prefix)}${r.dev ? ' ' + r.dev : ''}${r.via ? ' ' + r.via : ''}${r.ad && r.ad !== 1 ? ' ' + r.ad : ''}`;
}
/** la red con clase (para la cabecera «is variably subnetted») */
export function classful(ip: string): [string, number] {
  const a = +ip.split('.')[0];
  const p = a < 128 ? 8 : a < 192 ? 16 : 24;
  return [netOf(ip, p), p];
}
