// Subredes, VLSM y resumen de rutas: partir bloques, repartirlos, comprobar un plano y el camino de un paquete
// por el router de la escuela y el nodo central. TS puro, testeable.
import { ip2n, n2ip, isIp, maskOf, netOf, bcastOf, sameNet } from './term/net';

export { ip2n, n2ip, isIp, netOf, bcastOf, sameNet };

// ---------- bloques ----------
export interface Block {
  net: string;
  p: number;
}
export const size = (p: number) => 2 ** (32 - p);
export const key = (b: Block) => `${b.net}/${b.p}`;
export const blk = (ip: string, p: number): Block => ({ net: netOf(ip, p), p });
export const first = (b: Block) => ip2n(b.net);
export const last = (b: Block) => ip2n(b.net) + size(b.p) - 1;
/** ¿la dirección es el principio de un bloque de ese tamaño? */
export const aligned = (ip: string, p: number) => isIp(ip) && netOf(ip, p) === ip;
/** «192.168.10.64/26» → bloque, o null si no es una red bien escrita */
export function parseBlock(s: string, strict = true): Block | null {
  const m = s.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\s*\/\s*(\d{1,2})$/);
  if (!m || !isIp(m[1]) || +m[2] > 32) return null;
  if (strict && !aligned(m[1], +m[2])) return null;
  return { net: netOf(m[1], +m[2]), p: +m[2] };
}
/** ¿a contiene entero a b? */
export const contains = (a: Block, b: Block) => a.p <= b.p && sameNet(a.net, b.net, a.p);
export const overlap = (a: Block, b: Block) => contains(a, b) || contains(b, a);
export const has = (b: Block, ip: string) => isIp(ip) && sameNet(b.net, ip, b.p);
export function halves(b: Block): [Block, Block] {
  const p = b.p + 1;
  return [{ net: b.net, p }, { net: n2ip(first(b) + size(p)), p }];
}
export const parent = (b: Block): Block => ({ net: netOf(b.net, b.p - 1), p: b.p - 1 });
export const sibling = (b: Block): Block => ({ net: n2ip(ip2n(b.net) ^ size(b.p)), p: b.p });
export const sortB = (a: Block, b: Block) => first(a) - first(b) || a.p - b.p;
/** cuántas direcciones útiles para equipos (y routers) tiene un bloque */
export const usable = (p: number) => (p >= 32 ? 1 : p === 31 ? 2 : size(p) - 2);
export const firstHost = (b: Block) => n2ip(first(b) + (b.p >= 31 ? 0 : 1));
export const lastHost = (b: Block) => n2ip(last(b) - (b.p >= 31 ? 0 : 1));
export const bcast = (b: Block) => n2ip(last(b));
export const maskTxt = (p: number) => n2ip(maskOf(p));
/** la dirección número k del bloque (0 = la de red) */
export const nth = (b: Block, k: number) => n2ip(first(b) + k);

/** prefijo más largo (bloque más pequeño) con sitio para n direcciones útiles */
export function prefixFor(n: number, p2p31 = false): number {
  if (n <= 1) return 32;
  if (n === 2) return p2p31 ? 31 : 30;
  let p = 30;
  while (p > 0 && usable(p) < n) p--;
  return p;
}
/** bits que hay que pedir prestados para tener al menos n subredes */
export const bitsFor = (n: number) => (n <= 1 ? 0 : Math.ceil(Math.log2(n)));
/** el octeto «interesante» (0..3) de un prefijo y el salto en él: el número mágico */
export function magic(p: number): { oct: number; step: number } {
  if (p <= 0) return { oct: 0, step: 256 };
  const oct = Math.min(3, Math.floor((p - 1) / 8));
  const m = (maskOf(p) >>> ((3 - oct) * 8)) & 255;
  return { oct, step: 256 - m };
}
/** las subredes de tamaño /np dentro de `b` (como mucho `max`) */
export function subnets(b: Block, np: number, max = 1024): Block[] {
  if (np < b.p || np > 32) return [];
  const n = Math.min(2 ** (np - b.p), max);
  const s = size(np);
  return Array.from({ length: n }, (_, i) => ({ net: n2ip(first(b) + i * s), p: np }));
}
export const count = (b: Block, np: number) => (np < b.p ? 0 : 2 ** (np - b.p));

/** la lista más corta de bloques que cubre exactamente la unión de `bs` (junta hermanos) */
export function aggregate(bs: Block[]): Block[] {
  let l = [...bs].sort(sortB).filter((b, i, a) => !a.some((o, j) => j !== i && contains(o, b) && (o.p < b.p || j < i)));
  let again = true;
  while (again) {
    again = false;
    l.sort(sortB);
    for (let i = 0; i + 1 < l.length; i++) {
      const a = l[i],
        b = l[i + 1];
      if (a.p === b.p && a.p > 0 && key(sibling(a)) === key(b) && aligned(a.net, a.p - 1)) {
        l.splice(i, 2, parent(a));
        again = true;
        break;
      }
    }
  }
  return l;
}
/** el bloque más pequeño que contiene a todos (el resumen «a lo bruto») */
export function summary(bs: Block[]): Block | null {
  if (!bs.length) return null;
  const lo = Math.min(...bs.map(first));
  const hi = Math.max(...bs.map(last));
  let p = Math.min(...bs.map((b) => b.p));
  while (p > 0 && !sameNet(n2ip(lo), n2ip(hi), p)) p--;
  return { net: netOf(n2ip(lo), p), p };
}
/** bits iguales al principio de todas las redes (para dibujarlos) */
export function commonBits(bs: Block[]): number {
  const s = summary(bs);
  return s ? s.p : 0;
}
/** lo que queda libre de `base` quitando `used` (en bloques CIDR, de menor a mayor) */
export function free(base: Block, used: Block[]): Block[] {
  const out: Block[] = [];
  const walk = (b: Block) => {
    const u = used.filter((x) => overlap(x, b));
    if (!u.length) return out.push(b);
    if (u.some((x) => contains(x, b))) return;
    if (b.p >= 32) return;
    halves(b).forEach(walk);
  };
  walk(base);
  return out;
}
/** direcciones de `b` que quedan fuera de cualquier bloque de `used` */
export const freeCount = (base: Block, used: Block[]) => free(base, used).reduce((a, b) => a + size(b.p), 0);

// ---------- el plano: necesidades y reparto ----------
export interface Need {
  id: string;
  name: string;
  /** direcciones que hacen falta, contando la del router */
  n: number;
  kind: 'lan' | 'link';
}
export interface Leaf extends Block {
  /** id de la necesidad a la que se ha dado este trozo */
  own?: string;
}
/** VLSM: de mayor a menor, cada una en el primer hueco alineado que quepa. */
export function vlsm(base: Block, needs: Need[], p2p31 = false): { id: string; b: Block | null }[] {
  const order = [...needs].sort((a, b) => b.n - a.n || needs.indexOf(a) - needs.indexOf(b));
  const used: Block[] = [];
  const res = new Map<string, Block | null>();
  for (const nd of order) {
    const p = prefixFor(nd.n, p2p31 && nd.kind === 'link');
    if (p < base.p) {
      res.set(nd.id, null);
      continue;
    }
    const cand = subnets(base, p, 1 << 20).find((c) => !used.some((u) => overlap(u, c)));
    res.set(nd.id, cand ?? null);
    if (cand) used.push(cand);
  }
  return needs.map((nd) => ({ id: nd.id, b: res.get(nd.id) ?? null }));
}
/** FLSM: todas las subredes iguales, del tamaño de la mayor necesidad */
export function flsm(base: Block, needs: Need[]): { p: number; fits: boolean; nets: number } {
  const p = prefixFor(Math.max(...needs.map((n) => n.n)));
  const nets = count(base, p);
  return { p, fits: p >= base.p && nets >= needs.length, nets };
}

export type NeedSt = 'ok' | 'none' | 'small' | 'big' | 'dup';
export interface NeedCheck {
  id: string;
  st: NeedSt;
  b?: Block;
  /** direcciones del trozo que no se usan */
  waste: number;
  /** el prefijo justo */
  best: number;
}
/** cómo va cada necesidad en un reparto (hojas del árbol con dueño) */
export function checkPlan(needs: Need[], leaves: Leaf[], p2p31 = false): NeedCheck[] {
  return needs.map((nd) => {
    const mine = leaves.filter((l) => l.own === nd.id);
    const best = prefixFor(nd.n, p2p31 && nd.kind === 'link');
    if (!mine.length) return { id: nd.id, st: 'none', waste: 0, best };
    const b = { net: mine[0].net, p: mine[0].p };
    const waste = Math.max(0, usable(b.p) - nd.n);
    if (mine.length > 1) return { id: nd.id, st: 'dup', b, waste, best };
    if (usable(b.p) < nd.n) return { id: nd.id, st: 'small', b, waste: 0, best };
    if (b.p < best) return { id: nd.id, st: 'big', b, waste, best };
    return { id: nd.id, st: 'ok', b, waste, best };
  });
}
export const planOk = (needs: Need[], leaves: Leaf[], p2p31 = false) => checkPlan(needs, leaves, p2p31).every((c) => c.st === 'ok');
/** el plano cabe y no hay ninguno pequeño ni repetido (aunque alguno sea más grande de la cuenta) */
export const planWorks = (needs: Need[], leaves: Leaf[], p2p31 = false) => checkPlan(needs, leaves, p2p31).every((c) => c.st === 'ok' || c.st === 'big');

/** parte una hoja en dos; devuelve el nuevo reparto */
export function splitLeaf(leaves: Leaf[], k: string): Leaf[] | null {
  const i = leaves.findIndex((l) => key(l) === k);
  if (i < 0 || leaves[i].p >= 30) return null;
  const [a, b] = halves(leaves[i]);
  const out = [...leaves];
  out.splice(i, 1, a, b);
  return out;
}
/** junta una hoja con su hermana si la hermana también es hoja; las dos pierden el dueño */
export function joinLeaf(leaves: Leaf[], k: string): Leaf[] | null {
  const l = leaves.find((x) => key(x) === k);
  if (!l) return null;
  const s = leaves.find((x) => key(x) === key(sibling(l)));
  if (!s) return null;
  const par = parent(l);
  return [...leaves.filter((x) => x !== l && x !== s), { net: par.net, p: par.p }].sort(sortB);
}
/** reparto a partir de una lista de bloques (los huecos que faltan se rellenan con bloques libres) */
export function leavesFrom(base: Block, owned: { b: Block; own?: string }[]): Leaf[] {
  const out: Leaf[] = owned.map((o) => ({ net: o.b.net, p: o.b.p, own: o.own }));
  return [...out, ...free(base, owned.map((o) => o.b))].sort(sortB);
}

// ---------- la red: routers, segmentos y equipos de prueba ----------
export interface RIf {
  name: string;
  /** segmento (red física) al que va el cable */
  seg: string;
  ip: string;
  p: number;
}
export interface Route {
  net: string;
  p: number;
  /** IP del siguiente salto, o 'blackhole' para tirar lo que llegue */
  via: string;
}
export interface Router {
  id: string;
  name: string;
  ifs: RIf[];
  routes: Route[];
}
export interface THost {
  name: string;
  ip: string;
  p: number;
  gw: string;
}
export interface Seg {
  id: string;
  name: string;
  /** el equipo de prueba de esa red (los enlaces entre routers no tienen) */
  host?: THost;
}
export interface Net {
  segs: Seg[];
  routers: Router[];
}

export type Hop = { at: string; why: string; ok?: boolean };
export type ReachRes = 'ok' | 'no-route' | 'no-gw' | 'wrong-if' | 'loop' | 'drop' | 'no-host' | 'no-back' | 'bad-ip';
export interface Reach {
  res: ReachRes;
  /** por dónde pasa: ids de segmentos y de routers */
  path: string[];
  hops: Hop[];
}

/** ruta que elige un router: la de prefijo más largo (entre iguales, la primera) */
export function lpm<T extends { net: string; p: number }>(rs: T[], ip: string): T | undefined {
  return rs.filter((r) => sameNet(r.net, ip, r.p)).sort((a, b) => b.p - a.p)[0];
}
export type Rt = { net: string; p: number; dev?: string; seg?: string; via?: string; src?: string };
/** tabla de un router: las conectadas (de cada interfaz con IP) y las estáticas */
export function table(r: Router): Rt[] {
  const con: Rt[] = r.ifs.filter((i) => isIp(i.ip)).map((i) => ({ net: netOf(i.ip, i.p), p: i.p, dev: i.name, seg: i.seg, src: i.ip }));
  return [...con, ...r.routes.map((x) => ({ net: x.net, p: x.p, via: x.via }))];
}
export const segOf = (n: Net, id: string) => n.segs.find((s) => s.id === id);
export const rtrOf = (n: Net, id: string) => n.routers.find((r) => r.id === id);
/** quién tiene una IP: un equipo de prueba (su segmento) o un router */
export function owner(n: Net, ip: string): { seg?: Seg; r?: Router; i?: RIf } | null {
  for (const r of n.routers) {
    const i = r.ifs.find((x) => x.ip === ip);
    if (i) return { r, i };
  }
  const s = n.segs.find((x) => x.host?.ip === ip);
  return s ? { seg: s } : null;
}
/** IP con la que sale un router (la de su primera interfaz con IP) */
const ipOfRouter = (r: Router) => r.ifs.find((i) => isIp(i.ip))?.ip ?? '';
const nameAt = (n: Net, id: string) => segOf(n, id)?.name ?? rtrOf(n, id)?.name ?? id;

/** Paquete desde la red `from` (su equipo de prueba) o desde el router `from`, hasta `dst`, y la vuelta. */
export function reach(n: Net, from: string, dst: string): Reach {
  const hops: Hop[] = [];
  const path: string[] = [from];
  if (!isIp(dst)) return { res: 'bad-ip', path, hops: [{ at: from, why: `«${dst}» no es una IPv4.`, ok: false }] };
  const there = forward(n, from, dst, hops, path);
  if (there !== 'ok') return { res: there, path, hops };
  const o = owner(n, dst)!;
  if (o.r) {
    hops.push({ at: o.r.id, why: `${dst} es de ${o.r.name}: contesta el propio router.`, ok: true });
    return { res: 'ok', path, hops };
  }
  const src = rtrOf(n, from) ? ipOfRouter(rtrOf(n, from)!) : segOf(n, from)!.host!.ip;
  const bh: Hop[] = [];
  const r = forward(n, o.seg!.id, src, bh, [o.seg!.id]);
  if (r !== 'ok') {
    hops.push({ at: o.seg!.id, why: `${o.seg!.host!.name} recibe el paquete, pero <b>la respuesta no vuelve</b>: ${bh.at(-1)?.why ?? ''}`, ok: false });
    return { res: 'no-back', path, hops };
  }
  hops.push({ at: o.seg!.id, why: `${o.seg!.host!.name} contesta y la respuesta vuelve.`, ok: true });
  return { res: 'ok', path, hops };
}

function forward(n: Net, from: string, dst: string, hops: Hop[], path: string[]): 'ok' | ReachRes {
  const say = (at: string, why: string, ok?: boolean) => hops.push({ at, why, ok });
  let at = rtrOf(n, from) as Router;
  if (!at) {
    const S = segOf(n, from)!;
    const h = S.host!;
    if (sameNet(h.ip, dst, h.p)) {
      const o = owner(n, dst);
      if (o?.i?.seg === S.id) {
        path.push(o.r!.id);
        return 'ok';
      }
      say(S.id, `${h.name} (${h.ip}/${h.p}) cree que ${dst} está en su misma red y lo busca en su propio cable. Allí nadie tiene esa IP.`, false);
      return 'no-host';
    }
    const gw = n.routers.flatMap((r) => r.ifs.map((i) => ({ r, i }))).find((x) => x.i.seg === S.id && x.i.ip === h.gw);
    if (!h.gw || !gw) {
      say(S.id, `${h.name} manda el paquete a su gateway (${h.gw || 'ninguno'}), pero en su red ningún router tiene esa IP.`, false);
      return 'no-gw';
    }
    if (!sameNet(h.gw, h.ip, h.p)) {
      say(S.id, `El gateway de ${h.name} (${h.gw}) no está en su red (${netOf(h.ip, h.p)}/${h.p}): no puede usarlo.`, false);
      return 'no-gw';
    }
    say(S.id, `${h.name} ve que ${dst} no es de su red y lo manda a su gateway, ${gw.r.name} (${h.gw}).`);
    path.push(gw.r.id);
    at = gw.r;
  }
  let ttl = 64;
  for (let guard = 0; guard < 80; guard++) {
    if (at.ifs.some((i) => i.ip === dst)) return 'ok';
    if (ttl <= 0) {
      say(at.id, `El TTL llega a cero: el paquete ha ido y venido entre los mismos routers hasta agotarse. Es un <b>bucle de rutas</b> (Time to live exceeded).`, false);
      return 'loop';
    }
    const r = lpm(table(at), dst);
    if (!r) {
      say(at.id, `${at.name} no tiene ninguna ruta que cubra ${dst}: lo descarta (Network is unreachable).`, false);
      return 'no-route';
    }
    if (r.via === 'blackhole') {
      say(at.id, `${at.name} tiene <code>blackhole ${r.net}/${r.p}</code>: tira el paquete sin rebotarlo.`, false);
      return 'drop';
    }
    if (r.dev) {
      const S = segOf(n, r.seg!);
      const o = owner(n, dst);
      path.push(r.seg!);
      if (o?.i && o.i.seg === r.seg) {
        path.push(o.r!.id);
        return 'ok';
      }
      if (o?.seg?.id === r.seg) {
        say(at.id, `${at.name} tiene ${dst} en una red conectada (${r.net}/${r.p}, ${r.dev}) y lo entrega en ${S?.name ?? r.seg}.`);
        return 'ok';
      }
      if (o) {
        const where = o.seg ? o.seg.name : `${o.r!.name}`;
        say(at.id, `${at.name} elige su red conectada ${r.net}/${r.p} (${r.dev}, ${S?.name ?? r.seg}) y lo saca por ahí… pero ${dst} está en ${where}. Las dos redes <b>se solapan</b> y sale por la puerta equivocada.`, false);
        return 'wrong-if';
      }
      say(at.id, `${at.name} lo saca por ${r.dev} (${S?.name ?? r.seg}), pero allí nadie tiene ${dst}.`, false);
      return 'no-host';
    }
    // estática: el siguiente salto tiene que estar en una red conectada y ser de otro router
    const via = r.via ?? '';
    const out = at.ifs.find((i) => isIp(i.ip) && sameNet(i.ip, via, i.p));
    const nx = out && n.routers.find((x) => x !== at && x.ifs.some((i) => i.seg === out.seg && i.ip === via));
    if (!out || !nx) {
      say(at.id, `${at.name} usaría la ruta ${r.net}/${r.p} via ${r.via}, pero en sus redes ningún router tiene esa IP.`, false);
      return 'no-route';
    }
    say(at.id, `${at.name} usa ${r.p === 0 ? 'su ruta por defecto' : `la ruta ${r.net}/${r.p}`} y lo pasa a ${nx.name} (${r.via}).`);
    path.push(out.seg, nx.id);
    at = nx;
    ttl--;
  }
  return 'loop';
}

/** ¿todos los equipos de prueba se ven entre sí y desde `from` (un router)? */
export function allReach(n: Net, from?: string): boolean {
  const hs = n.segs.filter((s) => s.host);
  for (const a of hs) for (const b of hs) if (a !== b && reach(n, a.id, b.host!.ip).res !== 'ok') return false;
  return !from || hs.every((s) => reach(n, from, s.host!.ip).res === 'ok');
}
/** interfaces del mismo router cuyas redes se solapan */
export function overlaps(r: Router): [string, string][] {
  const o: [string, string][] = [];
  const ifs = r.ifs.filter((i) => isIp(i.ip));
  for (let i = 0; i < ifs.length; i++) for (let j = i + 1; j < ifs.length; j++) if (overlap(blk(ifs[i].ip, ifs[i].p), blk(ifs[j].ip, ifs[j].p))) o.push([ifs[i].name, ifs[j].name]);
  return o;
}
export { nameAt };
