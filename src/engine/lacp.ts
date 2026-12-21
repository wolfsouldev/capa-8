// Agregación de enlaces (módulo 15): EtherChannel estático y LACP entre switches, los bonds de Linux, el reparto
// de cada flujo por hash, Spanning Tree por encima de los canales y el reparto del ancho de banda entre flujos.
// Todo es puro: recibe la red (y el segundo del reloj, para las averías silenciosas) y devuelve lo que pasa.

export type ChMode = 'on' | 'active' | 'passive';
export type Hash = 'src-mac' | 'dst-mac' | 'src-dst-mac' | 'src-ip' | 'dst-ip' | 'src-dst-ip' | 'src-dst-port';
export type BondMode = 'active-backup' | 'balance-rr' | 'balance-xor' | '802.3ad';
export type XHash = 'layer2' | 'layer2+3' | 'layer3+4';
export type Speed = 100 | 1000;
export const HASHES: Hash[] = ['src-mac', 'dst-mac', 'src-dst-mac', 'src-ip', 'dst-ip', 'src-dst-ip', 'src-dst-port'];
export const BOND_MODES: BondMode[] = ['active-backup', 'balance-rr', 'balance-xor', '802.3ad'];
export const XHASHES: XHash[] = ['layer2', 'layer2+3', 'layer3+4'];
/** segundos sin LACPDU hasta dar por muerto al vecino: 3 × 1 s (fast) o 3 × 30 s (slow) */
export const TIMEOUT = { fast: 3, slow: 90 } as const;

export interface LPort {
  n: number;
  /** channel-group N */
  ch?: number;
  mode?: ChMode;
  /** lacp rate fast */
  fast?: boolean;
  vlan: number;
  trunk?: boolean;
  shut?: boolean;
  /** err-disabled */
  err?: boolean;
}
export interface LSw {
  id: string;
  name: string;
  mac: string;
  x: number;
  y: number;
  /** port-channel load-balance */
  lb: Hash;
  ports: LPort[];
}
export interface Nic {
  name: string;
  mac: string;
}
export interface Bond {
  mode: BondMode;
  hash: XHash;
  /** lacp_rate fast */
  fast?: boolean;
  /** índices de las tarjetas esclavas */
  slaves: number[];
}
export interface LHost {
  id: string;
  name: string;
  kind: 'pc' | 'server' | 'laptop';
  ip: string;
  x: number;
  y: number;
  nics: Nic[];
  bond?: Bond | null;
}
/** extremo de un cable: puerto n de un switch, o tarjeta n de un equipo */
export interface End {
  dev: string;
  port: number;
}
export interface LLink {
  id: string;
  a: End;
  b: End;
  speed: Speed;
  down?: boolean;
  /** avería silenciosa: hay luz pero no pasa nada desde este segundo */
  mute?: number;
}
export interface Flow {
  id: string;
  name: string;
  src: string;
  dst: string;
  sport: number;
  dport: number;
  /** lo que pediría el flujo (Mb/s), repartido entre sus conexiones */
  mbps: number;
  /** conexiones TCP en paralelo (puertos de origen consecutivos) */
  streams?: number;
  on: boolean;
}
export interface LNet {
  sw: LSw[];
  hosts: LHost[];
  links: LLink[];
  flows: Flow[];
}

// ---------- utilidades ----------
export const pk = (dev: string, n: number) => `${dev}:${n}`;
export const swOf = (N: LNet, id: string) => N.sw.find((s) => s.id === id);
export const hostOf = (N: LNet, id: string) => N.hosts.find((h) => h.id === id);
export const isSw = (N: LNet, id: string) => N.sw.some((s) => s.id === id);
export const portOf = (N: LNet, dev: string, n: number) => swOf(N, dev)?.ports.find((p) => p.n === n);
export const linkAt = (N: LNet, dev: string, n: number) => N.links.find((l) => (l.a.dev === dev && l.a.port === n) || (l.b.dev === dev && l.b.port === n));
export const far = (l: LLink, dev: string, n?: number): End => (l.a.dev === dev && (n == null || l.a.port === n) ? l.b : l.a);
export const near = (l: LLink, dev: string, n?: number): End => (l.a.dev === dev && (n == null || l.a.port === n) ? l.a : l.b);
export const ifName = (n: number) => `Gi0/${n}`;
export const poName = (ch: number) => `Po${ch}`;
export const nameOfDev = (N: LNet, id: string) => swOf(N, id)?.name ?? hostOf(N, id)?.name ?? id;
export const endName = (N: LNet, e: End) => (isSw(N, e.dev) ? `${nameOfDev(N, e.dev)} ${ifName(e.port)}` : `${nameOfDev(N, e.dev)} ${hostOf(N, e.dev)?.nics[e.port]?.name ?? ''}`);
export const hostMac = (h: LHost) => h.nics[0].mac;
export const macDots = (m: string) => {
  const h = m.replace(/[^0-9a-f]/gi, '').toLowerCase();
  return `${h.slice(0, 4)}.${h.slice(4, 8)}.${h.slice(8, 12)}`;
};
const lowByte = (mac: string) => parseInt(mac.replace(/[^0-9a-f]/gi, '').slice(-2), 16);
const lowOct = (ip: string) => +ip.split('.').pop()!;
const endUp = (N: LNet, e: End) => {
  const p = portOf(N, e.dev, e.port);
  return !p || (!p.shut && !p.err);
};
/** hay luz en el cable (enchufado y los dos puertos encendidos) */
export const physUp = (N: LNet, l: LLink) => !l.down && endUp(N, l.a) && endUp(N, l.b);
export const prioOk = (n: number) => Number.isInteger(n) && n >= 0 && n <= 65535;

/** qué habla un extremo: LACP (y si empieza él), estático o nada */
export function speaks(N: LNet, e: End): { kind: 'lacp' | 'static' | 'none'; active: boolean } {
  const p = portOf(N, e.dev, e.port);
  if (p) return !p.ch ? { kind: 'none', active: false } : p.mode === 'on' ? { kind: 'static', active: false } : { kind: 'lacp', active: p.mode === 'active' };
  const b = hostOf(N, e.dev)?.bond;
  if (!b || !b.slaves.includes(e.port)) return { kind: 'none', active: false };
  if (b.mode === '802.3ad') return { kind: 'lacp', active: true };
  if (b.mode === 'balance-rr' || b.mode === 'balance-xor') return { kind: 'static', active: false };
  return { kind: 'none', active: false };
}
/** segundos que tarda este extremo en darse cuenta de una avería silenciosa (Infinity: nunca) */
export function detectAfter(N: LNet, e: End): number {
  const p = portOf(N, e.dev, e.port);
  if (p) return p.ch && p.mode !== 'on' ? (p.fast ? TIMEOUT.fast : TIMEOUT.slow) : Infinity;
  const b = hostOf(N, e.dev)?.bond;
  return b && b.mode === '802.3ad' && b.slaves.includes(e.port) ? (b.fast ? TIMEOUT.fast : TIMEOUT.slow) : Infinity;
}
/** este extremo ya ha visto que por el cable no llega nada */
export const detected = (N: LNet, l: LLink, e: End, t: number) => l.mute != null && t - l.mute >= detectAfter(N, e);

// ---------- análisis: canales, bonds, aristas y árbol ----------
/** P agregado, I suelto (individual), s suspendido, D sin enlace, E err-disabled, - sin canal */
export type Flag = 'P' | 'I' | 's' | 'D' | 'E' | '-';
export interface PInfo {
  key: string;
  dev: string;
  n: number;
  ch?: number;
  link?: LLink;
  flag: Flag;
  why: string;
  /** suspendido porque no le llegan LACPDU (avería silenciosa detectada) */
  silent?: boolean;
  /** modo on contra algo que no es on */
  mis?: boolean;
}
export interface GInfo {
  dev: string;
  ch: number;
  mode: ChMode | 'mezcla';
  members: number[];
  bundled: number[];
  /** equipo del otro lado */
  peer?: string;
  up: boolean;
  err: boolean;
}
export interface HInfo {
  id: string;
  mode: BondMode | 'single';
  /** tarjetas por las que manda */
  active: number[];
  /** el switch las trata como un canal */
  agg: boolean;
  /** el switch ve la misma MAC en dos puertos sueltos */
  flap: boolean;
  why: string;
}
export interface Edge {
  id: string;
  a: string;
  b: string;
  links: LLink[];
  /** canal en cada extremo (switch → número de channel-group) */
  po: Record<string, number>;
  cost: number;
}
export interface Ana {
  t: number;
  ports: Record<string, PInfo>;
  groups: GInfo[];
  hosts: Record<string, HInfo>;
  edges: Edge[];
  /** aristas que reenvían (el árbol de STP más los equipos) */
  fwd: Edge[];
  /** aristas bloqueadas por STP */
  blocked: Edge[];
  root: string;
  /** coste de cada switch hasta la raíz, su arista raíz y su orden por MAC (para desempatar) */
  dist: Record<string, number>;
  rootEdge: Record<string, string>;
  rank: Record<string, number>;
  /** puertos que el guard de EtherChannel apagaría */
  guard: string[];
}
export const groupsOf = (s: LSw) => [...new Set(s.ports.filter((p) => p.ch).map((p) => p.ch!))].sort((a, b) => a - b);
export const costOfBw = (bw: number) => (bw >= 10000 ? 2 : bw >= 2000 ? 3 : bw >= 1000 ? 4 : bw >= 200 ? 12 : 19);

export function analyze(N: LNet, t = 0): Ana {
  const ports: Record<string, PInfo> = {};
  // 1) cada puerto, por separado
  for (const s of N.sw)
    for (const p of s.ports) {
      const key = pk(s.id, p.n);
      const l = linkAt(N, s.id, p.n);
      const base = { key, dev: s.id, n: p.n, ch: p.ch, link: l };
      if (p.err) ports[key] = { ...base, flag: 'E', why: 'err-disabled' };
      else if (p.shut) ports[key] = { ...base, flag: 'D', why: 'apagado (shutdown)' };
      else if (!l) ports[key] = { ...base, flag: 'D', why: 'sin cable' };
      else if (!physUp(N, l)) ports[key] = { ...base, flag: 'D', why: 'sin luz: el otro extremo está apagado o el cable cortado' };
      else ports[key] = { ...base, flag: p.ch ? 'P' : '-', why: '' };
    }
  // 2) cada canal: mismo vecino, misma velocidad, misma VLAN y negociación
  for (const s of N.sw)
    for (const ch of groupsOf(s)) {
      const ms = s.ports.filter((p) => p.ch === ch && ports[pk(s.id, p.n)].flag === 'P');
      if (!ms.length) continue;
      const ref = ms[0];
      const refL = linkAt(N, s.id, ref.n)!;
      const peerDev = far(refL, s.id, ref.n).dev;
      for (const m of ms) {
        const k = pk(s.id, m.n);
        const l = linkAt(N, s.id, m.n)!;
        const pe = far(l, s.id, m.n);
        const set = (flag: Flag, why: string, x: Partial<PInfo> = {}) => (ports[k] = { ...ports[k], flag, why, ...x });
        if (pe.dev !== peerDev) set('s', `va a ${nameOfDev(N, pe.dev)} y el resto del canal a ${nameOfDev(N, peerDev)}`);
        else if (l.speed !== refL.speed) set('s', `velocidad distinta: ${l.speed} Mb/s y el canal va a ${refL.speed} Mb/s`);
        else if (!!m.trunk !== !!ref.trunk || (!m.trunk && m.vlan !== ref.vlan)) set('s', m.trunk || ref.trunk ? 'uno es troncal y el otro de acceso' : `VLAN ${m.vlan} y el canal está en la VLAN ${ref.vlan}`);
        else if (m.mode === 'on') {
          const sp = speaks(N, pe);
          if (sp.kind !== 'static') set('P', 'on: entra sin negociar', { mis: isSw(N, pe.dev) || sp.kind === 'lacp' });
        } else {
          const sp = speaks(N, pe);
          if (sp.kind !== 'lacp') set('I', sp.kind === 'static' ? 'el otro extremo está en on: no habla LACP' : 'no llegan LACPDU: el otro extremo no tiene canal');
          else if (m.mode === 'passive' && !sp.active) set('I', 'los dos en passive: los dos esperan y nadie empieza');
          else if (detected(N, l, { dev: s.id, port: m.n }, t)) set('s', `no llegan LACPDU desde hace ${TIMEOUT[m.fast ? 'fast' : 'slow']} s: fuera del canal`, { silent: true });
        }
      }
    }
  // 3) LACP es simétrico: si el otro extremo no lo agrega, este tampoco (salvo averías silenciosas: no hay quien avise)
  for (let changed = true; changed; ) {
    changed = false;
    for (const pi of Object.values(ports)) {
      const p = portOf(N, pi.dev, pi.n)!;
      if (pi.flag !== 'P' || p.mode === 'on' || !pi.link) continue;
      const pe = far(pi.link, pi.dev, pi.n);
      const q = ports[pk(pe.dev, pe.port)];
      if (q && q.flag !== 'P' && !q.silent && !(q.flag === 's' && q.why.startsWith('no llegan'))) {
        ports[pi.key] = { ...pi, flag: 's', why: 'el otro extremo no lo mete en el canal (no encaja allí)' };
        changed = true;
      }
    }
  }
  // 4) los canales
  const groups: GInfo[] = [];
  const guard: string[] = [];
  for (const s of N.sw)
    for (const ch of groupsOf(s)) {
      const ms = s.ports.filter((p) => p.ch === ch);
      const modes = [...new Set(ms.map((p) => p.mode ?? 'on'))];
      const bundled = ms.filter((p) => ports[pk(s.id, p.n)].flag === 'P').map((p) => p.n);
      const err = ms.some((p) => p.err);
      const firstL = ms.map((p) => linkAt(N, s.id, p.n)).find(Boolean);
      const peer = firstL ? far(firstL, s.id).dev : undefined;
      groups.push({ dev: s.id, ch, mode: modes.length === 1 ? (modes[0] as ChMode) : 'mezcla', members: ms.map((p) => p.n), bundled, peer, up: bundled.length > 0 && !err, err });
      // guard de EtherChannel: un canal on cuyo vecino (un switch) no tiene esos mismos cables en un canal on
      const onUp = ms.filter((p) => p.mode === 'on' && ports[pk(s.id, p.n)].flag === 'P');
      if (onUp.length && peer && isSw(N, peer)) {
        const peerEnds = N.links.filter((l) => physUp(N, l) && ((l.a.dev === s.id && l.b.dev === peer) || (l.b.dev === s.id && l.a.dev === peer))).filter((l) => ms.some((p) => p.n === near(l, s.id).port)).map((l) => far(l, s.id));
        const pp = peerEnds.map((e) => portOf(N, e.dev, e.port)!);
        const ok = pp.every((q) => q.ch && q.mode === 'on' && q.ch === pp[0].ch);
        if (!ok) guard.push(...onUp.map((p) => pk(s.id, p.n)));
      }
    }
  // 5) los equipos y sus bonds
  const hosts: Record<string, HInfo> = {};
  for (const h of N.hosts) {
    const up = (i: number) => {
      const l = linkAt(N, h.id, i);
      return !!l && physUp(N, l) && !detected(N, l, { dev: h.id, port: i }, t);
    };
    const swEnd = (i: number) => {
      const l = linkAt(N, h.id, i);
      return l ? ports[pk(far(l, h.id, i).dev, far(l, h.id, i).port)] : undefined;
    };
    const b = h.bond;
    if (!b) {
      hosts[h.id] = { id: h.id, mode: 'single', active: up(0) ? [0] : [], agg: false, flap: false, why: '' };
      continue;
    }
    const sl = b.slaves.filter(up);
    if (b.mode === 'active-backup') hosts[h.id] = { id: h.id, mode: b.mode, active: sl.slice(0, 1), agg: false, flap: false, why: sl.length ? `activa ${h.nics[sl[0]].name}, la otra de reserva` : 'ninguna tarjeta con enlace' };
    else if (b.mode === '802.3ad') {
      const ok = sl.filter((i) => swEnd(i)?.flag === 'P');
      hosts[h.id] = ok.length
        ? { id: h.id, mode: b.mode, active: ok, agg: true, flap: false, why: `LACP con el switch: ${ok.map((i) => h.nics[i].name).join(' y ')} en el canal` }
        : { id: h.id, mode: b.mode, active: sl.slice(0, 1), agg: false, flap: false, why: sl.length ? 'el switch no contesta LACP: usa una sola tarjeta' : 'ninguna tarjeta con enlace' };
    } else {
      const sw = sl.map(swEnd);
      const agg = sl.length > 0 && sw.every((q) => q?.flag === 'P' && portOf(N, q.dev, q.n)?.mode === 'on' && q.ch === sw[0]?.ch);
      hosts[h.id] = { id: h.id, mode: b.mode, active: sl, agg, flap: !agg && sl.length > 1, why: agg ? 'canal estático (on) en el switch' : sl.length > 1 ? 'el switch no tiene canal: ve su MAC saltar de puerto' : '' };
    }
  }
  // 6) aristas: un canal es una sola arista; un cable suelto, otra
  const fwdEnd = (e: End) => {
    if (isSw(N, e.dev)) {
      const q = ports[pk(e.dev, e.port)];
      return q && (q.flag === 'P' || q.flag === 'I' || q.flag === '-' || q.silent);
    }
    const hi = hosts[e.dev];
    const l = linkAt(N, e.dev, e.port)!;
    return !!hi && (hi.active.includes(e.port) || (l.mute != null && hostOf(N, e.dev)?.bond?.slaves.includes(e.port) && physUp(N, l)));
  };
  const edges = new Map<string, Edge>();
  for (const l of N.links) {
    if (!physUp(N, l) || !fwdEnd(l.a) || !fwdEnd(l.b)) continue;
    const ca = ports[pk(l.a.dev, l.a.port)],
      cb = ports[pk(l.b.dev, l.b.port)];
    const inCh = (q?: PInfo) => !!q && q.ch != null && (q.flag === 'P' || !!q.silent);
    let key: string;
    const po: Record<string, number> = {};
    if (isSw(N, l.a.dev) && isSw(N, l.b.dev)) {
      if (inCh(ca) && inCh(cb)) {
        po[l.a.dev] = ca.ch!;
        po[l.b.dev] = cb.ch!;
        key = [`${l.a.dev}:po${ca.ch}`, `${l.b.dev}:po${cb.ch}`].sort().join('|');
      } else key = 'l:' + l.id;
    } else {
      const h = isSw(N, l.a.dev) ? l.b.dev : l.a.dev;
      const s = isSw(N, l.a.dev) ? l.a : l.b;
      const q = ports[pk(s.dev, s.port)];
      key = `h:${h}`;
      if (inCh(q)) po[s.dev] = q.ch!;
    }
    const e = edges.get(key) ?? { id: key, a: l.a.dev, b: l.b.dev, links: [], po: {}, cost: 0 };
    e.links.push(l);
    Object.assign(e.po, po);
    edges.set(key, e);
  }
  for (const e of edges.values()) e.cost = costOfBw(e.links.reduce((s, l) => s + l.speed, 0));
  const all = [...edges.values()];
  // 7) Spanning Tree (rápido) por encima: una arista reenvía si es la del puerto raíz de alguno de sus extremos
  const sws = [...N.sw].sort((a, b) => a.mac.localeCompare(b.mac));
  const root = sws[0]?.id ?? '';
  const between = all.filter((e) => isSw(N, e.a) && isSw(N, e.b));
  const dist: Record<string, number> = { [root]: 0 };
  for (let k = 0; k < N.sw.length; k++)
    for (const e of between)
      for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) if (dist[x] != null && (dist[y] == null || dist[x] + e.cost < dist[y])) dist[y] = dist[x] + e.cost;
  const pid = (e: Edge, dev: string) => (e.po[dev] != null ? 64 + e.po[dev] : Math.min(...e.links.map((l) => near(l, dev).port)));
  const rootEdge: Record<string, Edge> = {};
  for (const s of N.sw) {
    if (s.id === root || dist[s.id] == null) continue;
    const cands = between.filter((e) => e.a === s.id || e.b === s.id).filter((e) => dist[e.a === s.id ? e.b : e.a] != null);
    cands.sort((e1, e2) => {
      const o1 = e1.a === s.id ? e1.b : e1.a,
        o2 = e2.a === s.id ? e2.b : e2.a;
      return dist[o1] + e1.cost - (dist[o2] + e2.cost) || swOf(N, o1)!.mac.localeCompare(swOf(N, o2)!.mac) || pid(e1, o1) - pid(e2, o2) || pid(e1, s.id) - pid(e2, s.id);
    });
    if (cands[0]) rootEdge[s.id] = cands[0];
  }
  const tree = new Set(Object.values(rootEdge).map((e) => e.id));
  const fwd = all.filter((e) => !between.includes(e) || tree.has(e.id));
  const blocked = between.filter((e) => !tree.has(e.id));
  const rank = Object.fromEntries(sws.map((s, i) => [s.id, i]));
  return { t, ports, groups, hosts, edges: all, fwd, blocked, root, dist, rootEdge: Object.fromEntries(Object.entries(rootEdge).map(([k, e]) => [k, e.id])), rank, guard };
}
/** papel STP de una arista vista desde un switch: raíz, designado o bloqueado (alternativo) */
export function stpRole(A: Ana, e: Edge, dev: string): 'root' | 'desig' | 'alt' {
  if (A.rootEdge[dev] === e.id) return 'root';
  if (!A.blocked.includes(e)) return 'desig';
  const o = e.a === dev ? e.b : e.a;
  const better = (A.dist[dev] ?? 1e9) < (A.dist[o] ?? 1e9) || ((A.dist[dev] ?? 1e9) === (A.dist[o] ?? 1e9) && A.rank[dev] < A.rank[o]);
  return better ? 'desig' : 'alt';
}

// ---------- caminos y reparto ----------
export interface Step {
  edge: Edge;
  from: string;
  to: string;
}
/** camino por las aristas que reenvían; los equipos no hacen de puente */
export function route(N: LNet, A: Ana, a: string, b: string): Step[] | null {
  const prev = new Map<string, Step | null>([[a, null]]);
  const q = [a];
  while (q.length) {
    const x = q.shift()!;
    if (x === b) break;
    if (x !== a && !isSw(N, x)) continue;
    for (const e of A.fwd) {
      if (e.a !== x && e.b !== x) continue;
      const y = e.a === x ? e.b : e.a;
      if (prev.has(y)) continue;
      prev.set(y, { edge: e, from: x, to: y });
      q.push(y);
    }
  }
  if (!prev.has(b)) return null;
  const out: Step[] = [];
  for (let s = prev.get(b); s; s = prev.get(s.from)) out.unshift(s);
  return out;
}
export interface Pkt {
  src: string;
  dst: string;
  sport: number;
  dport: number;
}
/** valor que entra en el hash de un switch Cisco (los 3 bits de abajo eligen el cubo) */
export function swHash(N: LNet, lb: Hash, f: Pkt) {
  const s = hostOf(N, f.src)!,
    d = hostOf(N, f.dst)!;
  const sm = lowByte(hostMac(s)),
    dm = lowByte(hostMac(d)),
    si = lowOct(s.ip),
    di = lowOct(d.ip);
  const v = { 'src-mac': sm, 'dst-mac': dm, 'src-dst-mac': sm ^ dm, 'src-ip': si, 'dst-ip': di, 'src-dst-ip': si ^ di, 'src-dst-port': f.sport ^ f.dport }[lb];
  return v & 7;
}
/** valor del hash de un bond de Linux (xmit_hash_policy) */
export function bondHash(N: LNet, x: XHash, f: Pkt) {
  const s = hostOf(N, f.src)!,
    d = hostOf(N, f.dst)!;
  const l2 = lowByte(hostMac(s)) ^ lowByte(hostMac(d)),
    l3 = lowOct(s.ip) ^ lowOct(d.ip),
    l4 = f.sport ^ f.dport;
  return x === 'layer2' ? l2 : x === 'layer2+3' ? l2 ^ l3 : l4 ^ l3;
}
/** cables por los que puede salir algo de `dev` hacia esa arista, en orden (puerto o tarjeta) */
export function egressMembers(N: LNet, A: Ana, e: Edge, dev: string): LLink[] {
  const ls = e.links.filter((l) => {
    const me = near(l, dev);
    if (isSw(N, dev)) {
      const q = A.ports[pk(me.dev, me.port)];
      return q.flag === 'P' || q.flag === 'I' || q.flag === '-';
    }
    return A.hosts[dev]?.active.includes(me.port);
  });
  return ls.sort((x, y) => near(x, dev).port - near(y, dev).port);
}
/** por qué cable sale un paquete de `dev` (con su peso: balance-rr reparte cada paquete entre todos) */
export function pick(N: LNet, A: Ana, e: Edge, dev: string, f: Pkt): { links: LLink[]; how: string } {
  const ms = egressMembers(N, A, e, dev);
  if (ms.length <= 1) return { links: ms, how: '' };
  const s = swOf(N, dev);
  if (s) {
    if (e.po[dev] == null) return { links: ms.slice(0, 1), how: 'la MAC está aprendida en un solo puerto' };
    const b = swHash(N, s.lb, f);
    return { links: [ms[b % ms.length]], how: `${s.lb}: cubo ${b} de 8` };
  }
  const h = hostOf(N, dev)!;
  const bd = h.bond;
  if (!bd || bd.mode === 'active-backup') return { links: ms.slice(0, 1), how: '' };
  if (bd.mode === 'balance-rr') return { links: ms, how: 'balance-rr: un paquete por cada tarjeta, por turnos' };
  const v = bondHash(N, bd.hash, f);
  return { links: [ms[v % ms.length]], how: `${bd.hash}: ${v} mod ${ms.length}` };
}
/** recorrido de un paquete: por qué cable va en cada salto; lost si cae en un cable mudo */
export function trace(N: LNet, A: Ana, f: Pkt): { hops: { step: Step; links: LLink[]; how: string }[]; lost: LLink | null } | null {
  const r = route(N, A, f.src, f.dst);
  if (!r) return null;
  const hops = r.map((step) => ({ step, ...pick(N, A, step.edge, step.from, f) }));
  const lost = hops.flatMap((h) => h.links).find((l) => l.mute != null) ?? null;
  return { hops, lost };
}
/** ping (ida y vuelta) entre dos equipos en el segundo t */
export function reach(N: LNet, A: Ana, a: string, b: string): { ok: boolean; why: string } {
  const go = trace(N, A, { src: a, dst: b, sport: 0, dport: 0 });
  const back = trace(N, A, { src: b, dst: a, sport: 0, dport: 0 });
  if (!go || !back) return { ok: false, why: 'no hay camino' };
  const l = go.lost ?? back.lost;
  if (l) return { ok: false, why: `cae en un cable que no pasa nada (${endName(N, l.a)})` };
  return { ok: true, why: '' };
}

/** resultado del reparto: cada conexión, cada flujo y la carga de cada cable en cada sentido */
export interface Share {
  streams: { flow: string; i: number; sport: number; rate: number; want: number; lost: boolean; nopath: boolean; links: string[] }[];
  flows: Record<string, { rate: number; want: number; lost: number }>;
  /** 'idCable>dev': Mb/s que salen de dev por ese cable */
  use: Record<string, number>;
}
export const useKey = (l: LLink, from: string) => `${l.id}>${from}`;
/** max-min: todas las conexiones suben a la vez hasta que se llena un cable o piden lo que querían */
export function share(N: LNet, A: Ana, flows = N.flows.filter((f) => f.on)): Share {
  type S = Share['streams'][number] & { res: [string, number][] };
  const ss: S[] = [];
  for (const f of flows) {
    const n = Math.max(1, f.streams ?? 1);
    for (let i = 0; i < n; i++) {
      const p = { src: f.src, dst: f.dst, sport: f.sport + i, dport: f.dport };
      const tr = trace(N, A, p);
      const want = f.mbps / n;
      if (!tr) {
        ss.push({ flow: f.id, i, sport: p.sport, rate: 0, want, lost: false, nopath: true, links: [], res: [] });
        continue;
      }
      const res: [string, number][] = [];
      for (const h of tr.hops) for (const l of h.links) res.push([useKey(l, h.step.from), 1 / h.links.length]);
      ss.push({ flow: f.id, i, sport: p.sport, rate: 0, want, lost: !!tr.lost, nopath: false, links: [...new Set(tr.hops.flatMap((h) => h.links.map((l) => l.id)))], res });
    }
  }
  const cap = (k: string) => N.links.find((l) => l.id === k.split('>')[0])!.speed;
  const live = ss.filter((s) => !s.lost && !s.nopath && s.res.length);
  const frozen = new Set<S>();
  for (let guardN = 0; guardN < 200 && frozen.size < live.length; guardN++) {
    const used: Record<string, number> = {};
    const wsum: Record<string, number> = {};
    for (const s of live) for (const [k, w] of s.res) {
      used[k] = (used[k] ?? 0) + s.rate * w;
      if (!frozen.has(s)) wsum[k] = (wsum[k] ?? 0) + w;
    }
    let d = Infinity;
    for (const k in wsum) d = Math.min(d, (cap(k) - used[k]) / wsum[k]);
    for (const s of live) if (!frozen.has(s)) d = Math.min(d, s.want - s.rate);
    if (!isFinite(d)) break;
    for (const s of live) if (!frozen.has(s)) s.rate += d;
    const full = new Set(Object.keys(wsum).filter((k) => cap(k) - (used[k] + d * wsum[k]) < 1e-6));
    for (const s of live) if (!frozen.has(s) && (s.want - s.rate < 1e-6 || s.res.some(([k]) => full.has(k)))) frozen.add(s);
  }
  const use: Record<string, number> = {};
  for (const s of live) for (const [k, w] of s.res) use[k] = (use[k] ?? 0) + s.rate * w;
  const fl: Share['flows'] = {};
  for (const s of ss) {
    const x = (fl[s.flow] ??= { rate: 0, want: 0, lost: 0 });
    x.rate += s.rate;
    x.want += s.want;
    if (s.lost) x.lost++;
  }
  return { streams: ss.map(({ res: _r, ...s }) => s), flows: fl, use };
}
/** Mb/s que pasan por un cable (los dos sentidos) */
export const linkUse = (Sh: Share, l: LLink) => Object.entries(Sh.use).filter(([k]) => k.startsWith(l.id + '>')).reduce((s, [, v]) => s + v, 0);

// ---------- averías y comprobaciones ----------
export const clone = (N: LNet): LNet => JSON.parse(JSON.stringify(N));
/** pone mudo un cable en el segundo 0 y cuenta los pings perdidos (uno por segundo) entre a y b en `secs` segundos */
export function silentLoss(N: LNet, linkId: string, a: string, b: string, secs = 100) {
  const M = clone(N);
  const l = M.links.find((x) => x.id === linkId)!;
  l.mute = 0;
  let lost = 0;
  for (let t = 0; t < secs; t++) if (!reach(M, analyze(M, t), a, b).ok) lost++;
  return lost;
}
/** aplica el guard: devuelve los puertos que pasan a err-disabled */
export function applyGuard(N: LNet): string[] {
  const hit = analyze(N).guard;
  for (const k of hit) {
    const [d, n] = k.split(':');
    portOf(N, d, +n)!.err = true;
  }
  return hit;
}
