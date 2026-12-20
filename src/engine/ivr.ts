// Motor del módulo 13 (Enrutamiento entre VLAN). TS puro, sin Svelte: testeable.
// Un switch con VLAN (puertos de acceso y troncales), un router con subinterfaces 802.1Q (router en un palo),
// un switch de capa 3 con SVI y las reglas del firewall por interfaz. La parte de IP (rutas, ARP, TTL)
// la hace el motor del gateway: aquí se decide qué interfaz está en qué VLAN y por dónde pasa físicamente cada trama.
import { isIp, sameNet, netOf } from './term/net';
import { TTL0, type Os, type Mark, type Say } from './arp';
import { probe, lookup, mainIf, gwOf, rkey, isDefault, routeLine, WAN_SEG, type GNode, type GScene, type GCache, type GHop, type GWan, type WalkStep, type WalkEnd, type Hdr, type Decision, type GRes, type Why } from './gw';

export type Tone = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';
export interface IVlan {
  id: number;
  name: string;
  /** red prevista para la VLAN (para pintarla y dar pistas) */
  net: string;
  prefix: number;
  tone: Tone;
}
export interface IPort {
  n: number;
  mode: 'access' | 'trunk';
  /** VLAN de un puerto de acceso */
  vlan: number;
  /** VLAN que viajan etiquetadas por el troncal */
  allowed: number[];
  /** VLAN nativa del troncal: viaja sin etiqueta */
  native: number;
}
/** interfaz de VLAN del switch de capa 3 (SVI): `interface vlan 10` */
export interface ISvi {
  vlan: number;
  ip: string;
  prefix: number;
  up: boolean;
}
export interface ISwitch {
  name: string;
  /** el switch es de capa 3 (tiene SVI) */
  l3: boolean;
  /** `ip routing`: enruta entre sus SVI */
  routing: boolean;
  svis: ISvi[];
  ports: IPort[];
  mac: string;
}
export interface IIf {
  name: string;
  ip: string;
  prefix: number;
  mac: string;
  up: boolean;
  /** subinterfaz: la interfaz física de la que cuelga y su etiqueta */
  parent?: string;
  tag?: number;
  /** interfaz física: puerto del switch al que va el cable */
  port?: number;
  wan?: boolean;
  desc?: string;
}
/** 'any', 'fw' (el propio firewall), 'net:<interfaz>' (la red de esa interfaz), una IP o una red; con '!' delante, lo contrario */
export type RAddr = string;
export interface IRule {
  id: number;
  /** interfaz por la que ENTRA el tráfico */
  ifc: string;
  act: 'pass' | 'block';
  src: RAddr;
  dst: RAddr;
  proto: 'any' | 'icmp' | 'tcp';
  port?: number;
  desc: string;
}
export interface IRouter {
  name: string;
  os: 'opnsense' | 'linux';
  on: boolean;
  /** reenvía paquetes (ip_forward) */
  fwd: boolean;
  /** aplica las reglas del firewall (OPNsense sí; un Linux sin reglas, no) */
  filter: boolean;
  ifs: IIf[];
  rules: IRule[];
}
export type HKind = 'pc' | 'server' | 'printer';
export interface IHost {
  id: string;
  name: string;
  kind: HKind;
  os: Os;
  ip: string;
  prefix: number;
  gw: string;
  mac: string;
  port: number;
  on: boolean;
  /** puertos TCP que escucha: número → servicio */
  svc: Record<string, string>;
}
export interface IvNet {
  vlans: IVlan[];
  sw: ISwitch;
  r: IRouter | null;
  hosts: IHost[];
  cache: GCache;
  internet: boolean;
}

export const HOPS: GHop[] = [
  { ip: '198.51.100.1', name: 'gw.isp.example' },
  { ip: '203.0.113.129' },
  { ip: '203.0.113.1', name: 'core1.isp.example' },
];
export const WAN: GWan[] = [{ ip: '203.0.113.10', name: 'web.example.com', os: 'linux' }];
export const FW = 'fw';
export const SW = 'sw';

// ---------- qué VLAN lleva cada cable ----------
export const seg = (v: number) => 'v' + v;
export const vOfSeg = (s: string) => (/^v\d+$/.test(s) ? +s.slice(1) : null);
const dead = (id: string, i: string) => `x:${id}:${i}`;
export const vexists = (N: IvNet, v: number) => v === 1 || N.vlans.some((x) => x.id === v);
export const vlanOf = (N: IvNet, v: number) => N.vlans.find((x) => x.id === v);
export const portOf = (N: IvNet, n: number) => N.sw.ports.find((p) => p.n === n);
/** VLAN de las tramas SIN etiqueta que entran por el puerto (acceso: su VLAN; troncal: la nativa) */
export function untaggedOn(N: IvNet, n: number): number | null {
  const p = portOf(N, n);
  if (!p) return null;
  const v = p.mode === 'access' ? p.vlan : p.native;
  return v && vexists(N, v) ? v : null;
}
/** ¿el puerto deja pasar la VLAN `v` CON etiqueta? */
export function taggedOn(N: IvNet, n: number, v: number) {
  const p = portOf(N, n);
  return !!p && p.mode === 'trunk' && p.allowed.includes(v) && p.native !== v && vexists(N, v);
}
export const physOf = (r: IRouter, i: IIf) => (i.parent ? r.ifs.find((x) => x.name === i.parent) : i);
/** puerto del switch al que va (físicamente) una interfaz del router */
export const portOfIf = (r: IRouter, i: IIf) => physOf(r, i)?.port;

/** en qué VLAN queda cada interfaz del router (o un segmento muerto si no llega a ninguna) */
export function ifSeg(N: IvNet, i: IIf): string {
  const r = N.r;
  if (!r) return dead(FW, i.name);
  if (i.wan) return WAN_SEG;
  if (!r.on || !i.up) return dead(FW, i.name);
  if (!i.parent) {
    const v = i.port != null ? untaggedOn(N, i.port) : null;
    return v != null ? seg(v) : dead(FW, i.name);
  }
  const P = r.ifs.find((x) => x.name === i.parent);
  if (!P || !P.up || P.port == null || i.tag == null) return dead(FW, i.name);
  return taggedOn(N, P.port, i.tag) ? seg(i.tag) : dead(FW, i.name);
}
export function hostSeg(N: IvNet, h: IHost): string {
  if (!h.on) return dead(h.id, 'eth0');
  const v = untaggedOn(N, h.port);
  return v != null ? seg(v) : dead(h.id, 'eth0');
}
export const sviName = (v: number) => 'Vlan' + v;
export function sviSeg(N: IvNet, s: ISvi): string {
  return N.sw.l3 && s.up && vexists(N, s.vlan) ? seg(s.vlan) : dead(SW, sviName(s.vlan));
}
/** por qué una interfaz del router no llega a su VLAN ('' si llega) */
export function ifTrouble(N: IvNet, i: IIf): string {
  const r = N.r;
  if (!r || i.wan) return '';
  if (!r.on) return 'el router está apagado';
  if (!i.up) return 'la interfaz está apagada (down)';
  if (!i.parent) {
    if (i.port == null) return 'no tiene cable';
    const p = portOf(N, i.port);
    if (!p) return 'no tiene cable';
    const v = p.mode === 'access' ? p.vlan : p.native;
    if (!vexists(N, v)) return `el puerto ${i.port} está en la VLAN ${v}, que no existe en el switch`;
    return '';
  }
  const P = r.ifs.find((x) => x.name === i.parent);
  if (!P) return `no existe la interfaz padre ${i.parent}`;
  if (!P.up) return `la interfaz padre ${P.name} está apagada`;
  if (P.port == null) return `${P.name} no tiene cable`;
  const p = portOf(N, P.port)!;
  const t = i.tag!;
  if (!vexists(N, t)) return `la VLAN ${t} no existe en el switch`;
  if (p.mode === 'access') return `el puerto ${P.port} es de acceso: tira las tramas con etiqueta`;
  if (p.native === t) return `la ${t} es la nativa del troncal: el switch la manda sin etiqueta y ${i.name} espera la etiqueta ${t}`;
  if (!p.allowed.includes(t)) return `el troncal (puerto ${P.port}) no deja pasar la VLAN ${t}`;
  return '';
}

/** las redes que ve el motor del gateway: un segmento por VLAN */
export function sceneOf(N: IvNet): GScene {
  const nodes: GNode[] = N.hosts.map((h) => ({
    id: h.id,
    name: h.name,
    kind: h.kind,
    os: h.os,
    ifs: [{ name: 'eth0', ip: h.ip, prefix: h.prefix, mac: h.mac, seg: hostSeg(N, h) }],
    routes: h.gw ? [{ dst: '0.0.0.0', prefix: 0, via: h.gw, dev: 'eth0', proto: 'static' as const }] : [],
    on: h.on,
    icmp: true,
    fwd: false,
    x: 0,
    y: 0,
  }));
  if (N.r) {
    const r = N.r;
    const wan = r.ifs.find((i) => i.wan);
    nodes.push({
      id: FW,
      name: r.name,
      kind: 'router',
      os: 'net',
      ifs: r.ifs.filter((i) => i.ip && isIp(i.ip)).map((i) => ({ name: i.name, ip: i.ip, prefix: i.prefix, mac: i.mac, seg: ifSeg(N, i) })),
      routes: wan && N.internet ? [{ dst: '0.0.0.0', prefix: 0, via: HOPS[0].ip, dev: wan.name, proto: 'static' }] : [],
      on: r.on,
      icmp: true,
      fwd: r.fwd,
      x: 0,
      y: 0,
    });
  }
  if (N.sw.l3)
    nodes.push({
      id: SW,
      name: N.sw.name,
      kind: 'router',
      os: 'net',
      ifs: N.sw.svis.filter((s) => s.ip && isIp(s.ip)).map((s) => ({ name: sviName(s.vlan), ip: s.ip, prefix: s.prefix, mac: N.sw.mac, seg: sviSeg(N, s) })),
      routes: [],
      on: true,
      icmp: true,
      fwd: N.sw.routing,
      x: 0,
      y: 0,
    });
  return { nodes, cache: N.cache, internet: N.internet, hops: HOPS, wan: WAN };
}

// ---------- reglas del firewall ----------
export interface Flow {
  sip: string;
  dip: string;
  proto: 'icmp' | 'tcp';
  port?: number;
}
export interface Verdict {
  ifc: string;
  act: 'pass' | 'block';
  /** la regla que decidió; null = ninguna coincide (se bloquea por defecto) */
  rule: IRule | null;
  /** posición de la regla en la lista de esa interfaz (0, 1…) */
  idx: number;
}
export function inAddr(N: IvNet, a: RAddr, ip: string): boolean {
  if (a.startsWith('!')) return !inAddr(N, a.slice(1), ip);
  if (a === 'any') return true;
  if (a === 'fw') return !!N.r?.ifs.some((i) => i.ip === ip);
  if (a.startsWith('net:')) {
    const i = N.r?.ifs.find((x) => x.name === a.slice(4));
    return !!i && isIp(i.ip) && sameNet(ip, i.ip, i.prefix);
  }
  const [x, p] = a.split('/');
  const n = p === undefined ? 32 : +p;
  return isIp(x) && n >= 0 && n <= 32 && sameNet(ip, x, n);
}
export const rulesOf = (N: IvNet, ifc: string) => (N.r?.rules ?? []).filter((r) => r.ifc === ifc);
export function ruleMatches(N: IvNet, r: IRule, f: Flow) {
  if (r.proto !== 'any' && r.proto !== f.proto) return false;
  if (r.proto === 'tcp' && r.port != null && r.port !== f.port) return false;
  return inAddr(N, r.src, f.sip) && inAddr(N, r.dst, f.dip);
}
/** gana la primera regla que coincide; si ninguna coincide, se bloquea */
export function judge(N: IvNet, ifc: string, f: Flow): Verdict {
  const rs = rulesOf(N, ifc);
  const k = rs.findIndex((r) => ruleMatches(N, r, f));
  return k < 0 ? { ifc, act: 'block', rule: null, idx: -1 } : { ifc, act: rs[k].act, rule: rs[k], idx: k };
}
/** texto de una dirección de regla, como en el panel */
export function addrTxt(N: IvNet, a: RAddr): string {
  if (a.startsWith('!')) return 'todo menos ' + addrTxt(N, a.slice(1));
  if (a === 'any') return 'cualquiera';
  if (a === 'fw') return 'este firewall';
  if (a.startsWith('net:')) {
    const i = N.r?.ifs.find((x) => x.name === a.slice(4));
    const v = i?.tag != null ? vlanOf(N, i.tag) : undefined;
    return `red de ${v ? v.name : a.slice(4)}`;
  }
  return a;
}
export function ruleTxt(N: IvNet, r: IRule) {
  const what = r.proto === 'any' ? 'todo' : r.proto === 'icmp' ? 'ping (ICMP)' : `TCP${r.port != null ? ' ' + r.port : ''}`;
  return `${r.act === 'pass' ? 'Permitir' : 'Bloquear'} ${what} de ${addrTxt(N, r.src)} a ${addrTxt(N, r.dst)}`;
}

// ---------- el viaje: ping o conexión TCP ----------
export type IvWhy = Why | 'rule';
export type IvEnd = WalkEnd | { k: 'rule'; at: string };
export interface IvProbe {
  res: GRes;
  why?: IvWhy;
  from?: string;
  rttl?: number;
  go: WalkStep[];
  end?: IvEnd;
  wan?: Hdr;
  inet: number;
  back: WalkStep[];
  backEnd?: WalkEnd;
  replier?: string;
  /** lo que decidió el firewall al entrar el paquete */
  verdict?: Verdict;
}
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x ?? {}));

/** un paquete de `srcId` a `dst` y su respuesta. Modifica `C` (la caché ARP). */
export function ivProbe(N: IvNet, sc: GScene, C: GCache, srcId: string, dst: string, f: { proto: 'icmp' | 'tcp'; port?: number } = { proto: 'icmp' }, ttl?: number): IvProbe {
  const C0 = clone(C);
  const p: IvProbe = probe(sc, C, srcId, dst, ttl);
  if (!N.r) return p;
  const k = p.go.findIndex((s) => s.to === FW);
  if (k < 0) return p;
  const s = p.go[k];
  const fwN = sc.nodes.find((n) => n.id === FW)!;
  const inIf = fwN.ifs.find((i) => i.seg === s.seg);
  if (!inIf) return p;
  if (!N.r.filter) return p;
  const v = judge(N, inIf.name, { sip: s.hdr.sip, dip: s.hdr.dip, proto: f.proto, port: f.port });
  p.verdict = v;
  if (v.act === 'pass') return p;
  // el firewall lo tira al entrar: solo cuenta lo que pasó hasta él
  for (const key of Object.keys(C)) delete C[key];
  Object.assign(C, C0);
  for (const st of p.go.slice(0, k + 1)) {
    (C[st.from] ??= {})[st.nh] = st.hdr.dmac;
    if (st.arp) {
      const fi = sc.nodes.find((n) => n.id === st.from)?.ifs.find((i) => i.seg === st.seg);
      if (fi?.ip) (C[st.to] ??= {})[fi.ip] = st.hdr.smac;
    }
  }
  return { res: 'timeout', why: 'rule', go: p.go.slice(0, k + 1), end: { k: 'rule', at: FW }, back: [], inet: 0, verdict: v };
}

/** la trama de un tramo, con la VLAN y la etiqueta que lleva por el troncal */
export interface IvHdr extends Hdr {
  vlan: number | null;
  /** el tramo cruza un troncal */
  trunk: boolean;
  /** etiqueta 802.1Q en el troncal (null: va sin etiqueta) */
  tag: number | null;
  /** interfaz del router por la que sale o entra (si toca el router) */
  rif?: string;
}
export interface IvMove {
  /** puntos del dibujo: id de equipo, 'p:N' (puerto), 'b:N' (dentro del switch, bajo el puerto N), 'sw', 'fw@N', 'inet' */
  path: string[];
  /** etiqueta en cada trozo del camino (null: sin etiqueta) */
  tags: (number | null)[];
  vlan: number | null;
  k: 'arp' | 'rep' | 'echo' | 'pong' | 'err' | 'syn' | 'rst';
  label: string;
  hdr?: IvHdr;
}
export interface IvBeat {
  t: string;
  moves?: IvMove[];
  mark?: Record<string, Mark>;
  say?: Record<string, Say>;
  dec?: Decision;
  hdr?: IvHdr;
  verdict?: Verdict;
}
export interface IvLeg {
  n: number;
  dir: 'ida' | 'vuelta' | 'wan';
  from: string;
  to: string;
  hdr: IvHdr;
}
export interface IvEcho {
  seq: number;
  ok: boolean;
  res: GRes;
  from?: string;
  ttl?: number;
  ms?: number;
}
export type TcpOut = 'open' | 'refused' | 'timeout' | 'no-route' | 'host-unreach' | 'down';
export interface IvOut {
  res: GRes;
  why?: IvWhy;
  tcp?: TcpOut;
  beats: IvBeat[];
  echoes: IvEcho[];
  cache: GCache;
  p: IvProbe;
  local: boolean;
  /** routers que atravesó la ida */
  via: string[];
  legs: IvLeg[];
  /** etiquetas que se vieron en el troncal */
  tags: number[];
  /** veces que la ida cruzó el troncal */
  trunkX: number;
}

const nodeOf = (sc: GScene, id: string) => sc.nodes.find((n) => n.id === id);
const short = (ip: string) => '.' + ip.split('.').slice(2).join('.');

/** puntos desde un equipo hasta la entrada del switch (para el tramo en el segmento `sg`) */
function side(N: IvNet, sc: GScene, id: string, sg: string): { pts: string[]; tag: number | null; trunk: boolean; rif?: string; port?: number } {
  if (id === SW) return { pts: [SW], tag: null, trunk: false };
  if (id === FW && N.r) {
    const gi = nodeOf(sc, FW)!.ifs.find((i) => i.seg === sg);
    const ri = gi ? N.r.ifs.find((i) => i.name === gi.name) : undefined;
    const port = ri ? portOfIf(N.r, ri) : undefined;
    if (port == null || !ri) return { pts: [FW], tag: null, trunk: false };
    const pm = portOf(N, port);
    return { pts: [FW, 'fw@' + port, 'p:' + port, 'b:' + port], tag: ri.tag ?? null, trunk: pm?.mode === 'trunk', rif: ri.name, port };
  }
  const h = N.hosts.find((x) => x.id === id);
  if (!h) return { pts: [id], tag: null, trunk: false };
  const pm = portOf(N, h.port);
  return { pts: [id, 'p:' + h.port, 'b:' + h.port], tag: null, trunk: pm?.mode === 'trunk', port: h.port };
}
/** el camino físico de una trama de `a` a `b` en la VLAN `sg`, con la etiqueta de cada trozo */
function wire(N: IvNet, sc: GScene, a: string, b: string, sg: string) {
  const A = side(N, sc, a, sg);
  const B = side(N, sc, b, sg);
  const pa = A.pts;
  const pb = [...B.pts].reverse();
  const path = [...pa, ...pb];
  const tags: (number | null)[] = [];
  for (let k = 0; k < path.length - 1; k++) {
    const x = path[k];
    const y = path[k + 1];
    // la etiqueta viaja en el cable del router (de la tarjeta al puerto del switch)
    const onA = (x === FW && y.startsWith('fw@')) || (x.startsWith('fw@') && y.startsWith('p:'));
    const onB = (y === FW && x.startsWith('fw@')) || (y.startsWith('fw@') && x.startsWith('p:'));
    tags.push(onA ? A.tag : onB ? B.tag : null);
  }
  const trunk = A.trunk || B.trunk;
  const tag = A.rif ? A.tag : B.rif ? B.tag : null;
  return { path, tags, trunk, tag, rif: A.rif ?? B.rif };
}
/** los que reciben un broadcast en el segmento `sg` (menos el que lo manda) */
function members(sc: GScene, sg: string, not: string) {
  return sc.nodes.filter((n) => n.id !== not && n.on && n.ifs.some((i) => i.seg === sg)).map((n) => n.id);
}

export function hdrOf(N: IvNet, sc: GScene, s: WalkStep): IvHdr {
  const w = wire(N, sc, s.from, s.to, s.seg);
  return { ...s.hdr, vlan: vOfSeg(s.seg), trunk: w.trunk, tag: w.trunk ? w.tag : null, rif: w.rif };
}

export function ivFlow(N: IvNet, srcId: string, dst: string, o: { count?: number; ttl?: number; now?: number; proto?: 'icmp' | 'tcp'; port?: number } = {}): IvOut {
  const sc = sceneOf(N);
  const now = o.now ?? Date.now();
  const count = Math.max(1, o.count ?? 1);
  const proto = o.proto ?? 'icmp';
  const C = clone(sc.cache);
  const b = (x: string) => `<b>${x}</b>`;
  const c = (x: string) => `<code>${x}</code>`;
  const src = nodeOf(sc, srcId);
  const p = ivProbe(N, sc, C, srcId, dst, { proto, port: o.port }, o.ttl);
  const beats: IvBeat[] = [];
  const echoes: IvEcho[] = [];
  const via = p.go.slice(1).map((s) => s.from);
  const me = src && mainIf(src);
  const rl = src && me ? lookup(src, dst) : null;
  const local = !!rl && !rl.via;
  const jit = (k: number, base: number) => +(base * (0.8 + ((k * 7919 + now) % 400) / 1000)).toFixed(base < 2 ? 3 : 1);
  const trunkX = p.go.filter((s) => hdrOf(N, sc, s).trunk).length;
  const base = p.wan ? 22 : 0.4 + via.length * 0.3 + trunkX * 0.08;
  for (let k = 1; k <= count; k++) echoes.push({ seq: k, ok: p.res === 'ok' || p.res === 'self', res: p.res, from: p.from, ttl: p.rttl, ms: p.res === 'self' ? 0.04 : jit(k, base) });
  const dstHost = N.hosts.find((h) => h.ip === dst);
  const tcp: TcpOut | undefined =
    proto !== 'tcp'
      ? undefined
      : p.res === 'ok' || p.res === 'self'
        ? (p.replier && N.hosts.find((h) => h.id === p.replier)?.svc[String(o.port)]) || (p.res === 'self' && src && N.hosts.find((h) => h.id === src.id)?.svc[String(o.port)])
          ? 'open'
          : 'refused'
        : p.res === 'no-route'
          ? 'no-route'
          : p.res === 'down'
            ? 'down'
            : p.res === 'unreach' || p.res === 'host-unreach' || p.res === 'net-unreach'
              ? 'host-unreach'
              : 'timeout';
  const legs: IvLeg[] = [];
  let ln = 0;
  for (const s of p.go) legs.push({ n: ++ln, dir: 'ida', from: s.from, to: s.to, hdr: hdrOf(N, sc, s) });
  if (p.wan && p.end && 'at' in p.end) legs.push({ n: ++ln, dir: 'wan', from: p.end.at, to: 'inet', hdr: { ...p.wan, vlan: null, trunk: false, tag: null } });
  if (p.res === 'ok') for (const s of p.back) legs.push({ n: ++ln, dir: 'vuelta', from: s.from, to: s.to, hdr: hdrOf(N, sc, s) });
  const tags = [...new Set(legs.filter((l) => l.hdr.trunk && l.hdr.tag != null).map((l) => l.hdr.tag!))];
  const out = (): IvOut => ({ res: p.res, why: p.why, tcp, beats, echoes, cache: C, p, local, via, legs, tags, trunkX });
  const K = proto === 'tcp' ? { go: 'syn' as const, back: 'rst' as const, lab: 'SYN' } : { go: 'echo' as const, back: 'pong' as const, lab: 'ping' };
  const vname = (sg: string) => {
    const v = vOfSeg(sg);
    const V = v != null ? vlanOf(N, v) : undefined;
    return v == null ? 'esa red' : `la VLAN ${v}${V ? ` (${V.name})` : ''}`;
  };

  if (!src || p.res === 'down') {
    const h = N.hosts.find((x) => x.id === srcId);
    beats.push({ t: `${b(src?.name ?? 'El equipo')} no tiene red: ${h && !h.on ? 'está apagado o sin cable' : 'no tiene IP'}.`, mark: src ? { [src.id]: 'bad' } : {} });
    return out();
  }
  if (p.res === 'self') {
    beats.push({ t: `${c(dst)} es el propio ${b(src.name)}: el paquete no sale del equipo.`, mark: { [src.id]: 'ok' } });
    return out();
  }

  // 1. la decisión del que manda
  const r0 = lookup(src, dst);
  const net = me ? `${netOf(me.ip, me.prefix)}/${me.prefix}` : '';
  if (!r0) {
    const bad = gwOf(src);
    beats.push({
      t: `${c(dst)} no está en la red de ${b(src.name)} (${c(net)}). ${bad ? `Su gateway, ${c(bad)}, <b>no está en su red</b>: no sirve.` : 'Y no tiene <b>gateway</b>.'} Ni siquiera sale: <b>Network is unreachable</b>.`,
      dec: { who: src.id, dst, route: null },
      mark: { [src.id]: 'bad' },
    });
    return out();
  }
  beats.push({
    t: !r0.via
      ? `${b(src.name)} mira su tabla: ${c(dst)} está en <b>su misma red</b> (${c(net)}). Lo entrega directo: no hace falta router.`
      : `${b(src.name)} mira su tabla: ${c(dst)} <b>no es de su red</b> (${c(net)}). Se lo da a su <b>gateway</b>, ${c(r0.via)}. Que esté en otra VLAN no lo sabe nadie más que el switch: el PC solo ve redes IP.`,
    dec: { who: src.id, dst, route: r0, nh: r0.via ?? dst },
    mark: { [src.id]: 'in' },
  });

  // 2. la ida, tramo a tramo
  p.go.forEach((s, i) => {
    const F = nodeOf(sc, s.from)!;
    const T = nodeOf(sc, s.to)!;
    const h = hdrOf(N, sc, s);
    const w = wire(N, sc, s.from, s.to, s.seg);
    const vn = vname(s.seg);
    if (i > 0) {
      const inSeg = p.go[i - 1].seg;
      const inIf = F.ifs.find((x) => x.seg === inSeg);
      const outIf = F.ifs.find((x) => x.seg === s.seg);
      const fwd =
        F.id === SW
          ? `El switch de capa 3 recibe la trama en su ${c(inIf?.name ?? '')} y la <b>enruta por dentro</b> hacia su ${c(outIf?.name ?? '')}: no sale por ningún cable hasta el puerto del destino.`
          : `${b(F.name)} la recibe por ${c(inIf?.name ?? '')}${p.go[i - 1] && hdrOf(N, sc, p.go[i - 1]).tag != null ? ` (la etiqueta ${hdrOf(N, sc, p.go[i - 1]).tag} dice a qué subinterfaz va)` : ''}.${p.verdict && p.verdict.act === 'pass' ? ` Sus reglas de ${c(p.verdict.ifc)} lo <b>permiten</b>${p.verdict.rule ? ` (regla ${p.verdict.idx + 1}: ${p.verdict.rule.desc || ruleTxt(N, p.verdict.rule)})` : ''}.` : ''} Resta 1 al TTL (queda ${s.hdr.ttl}) y busca ${c(dst)}: ${c(routeLine(s.route))}. Sale por ${c(outIf?.name ?? '')}.`;
      beats.push({ t: fwd, dec: { who: F.id, dst, route: s.route, nh: s.nh }, mark: { [F.id]: 'in' }, verdict: F.id === FW ? p.verdict : undefined });
    }
    if (s.arp) {
      const mem = members(sc, s.seg, F.id);
      const others = mem.filter((m) => m !== T.id && m !== SW);
      beats.push({
        t: `${b(F.name)} no sabe la MAC de ${c(s.nh)}: pregunta por <b>ARP</b>. Es un broadcast, pero el switch solo lo reparte por los puertos de ${vn}${w.trunk && w.tag != null ? `; por el troncal sale con la etiqueta ${b(String(w.tag))}` : ''}. ${others.length ? `Lo oyen también ${others.map((m) => nodeOf(sc, m)!.name).join(', ')}.` : ''} Las otras VLAN no se enteran.`,
        moves: mem.map((m) => {
          const ww = wire(N, sc, F.id, m, s.seg);
          return { path: ww.path, tags: ww.tags, vlan: vOfSeg(s.seg), k: 'arp' as const, label: `¿${short(s.nh)}?` };
        }),
        mark: { [F.id]: 'in' },
      });
      const back = wire(N, sc, T.id, F.id, s.seg);
      beats.push({ t: `${b(T.name)} contesta con su MAC, ${c(s.hdr.dmac)}, solo a ${b(F.name)}.`, moves: [{ path: back.path, tags: back.tags, vlan: vOfSeg(s.seg), k: 'rep', label: s.hdr.dmac.slice(-5) }] });
    }
    const tr = h.trunk ? (h.tag != null ? ` Por el troncal viaja con la etiqueta 802.1Q ${b(String(h.tag))}; ${T.id === FW ? `al llegar, el router la entrega a su ${c(h.rif ?? '')}` : 'el switch la quita antes de entregarla por el puerto de acceso'}.` : ' Por el troncal viaja <b>sin etiqueta</b>: es la VLAN nativa.') : '';
    beats.push({
      t:
        i === 0
          ? `${b(F.name)} manda la trama a la MAC de ${b(T.name)}${T.kind === 'router' && !T.ifs.some((x) => x.ip === dst) ? ' (el gateway)' : ''}, IP de destino ${c(dst)}. Sale de su cable <b>sin etiqueta</b>: el switch la mete en ${vn} por el puerto en que entra.${tr}`
          : `${b(F.name)} la manda en una <b>trama nueva</b> por ${vn}: cambian las MAC, las IP no.${tr}`,
      moves: [{ path: w.path, tags: w.tags, vlan: vOfSeg(s.seg), k: K.go, label: K.lab, hdr: h }],
      hdr: h,
      mark: { [F.id]: 'in' },
    });
  });

  // 3. el final de la ida
  const e = p.end!;
  const at = 'at' in e ? nodeOf(sc, e.at) : undefined;
  if (e.k === 'rule' && at && p.verdict) {
    const v = p.verdict;
    beats.push({
      t: `${b(at.name)} mira las reglas de ${c(v.ifc)}, la interfaz por la que <b>entra</b>. ${v.rule ? `La regla ${v.idx + 1} coincide: ${b(v.rule.desc || ruleTxt(N, v.rule))}.` : 'Ninguna regla coincide, y lo que no está permitido <b>se bloquea</b>.'} Lo tira sin avisar: el que manda solo verá un <b>timeout</b>.`,
      mark: { [at.id]: 'bad' },
      say: { [at.id]: { t: 'Bloqueado', k: 'bad' } },
      verdict: v,
    });
  } else if (e.k === 'arp-fail' && at) {
    const fi = at.ifs.find((x) => isIp(x.ip) && sameNet(e.nh, x.ip, x.prefix));
    const mem = fi ? members(sc, fi.seg, at.id) : [];
    const why = at.id === FW && fi && N.r ? ifTrouble(N, N.r.ifs.find((x) => x.name === fi.name)!) : '';
    beats.push({
      t: `${b(at.name)} pregunta por ARP quién tiene ${c(e.nh)}… y <b>nadie contesta</b>.${why ? ` Su ${c(fi!.name)} no llega a la VLAN: ${why}.` : ''}${at.id === src.id ? ` Sin MAC no hay trama: ${b('Destination Host Unreachable')}.` : ''}`,
      moves: mem.map((m) => {
        const ww = wire(N, sc, at.id, m, fi!.seg);
        return { path: ww.path, tags: ww.tags, vlan: vOfSeg(fi!.seg), k: 'arp' as const, label: `¿${short(e.nh)}?` };
      }),
      mark: { [at.id]: 'bad' },
    });
  } else if (e.k === 'no-route' && at) {
    beats.push({ t: `${b(at.name)} no tiene ruta hacia ${c(dst)}: ninguna de sus interfaces está en esa red. Lo tira.`, dec: { who: at.id, dst, route: null }, mark: { [at.id]: 'bad' } });
  } else if (e.k === 'not-router' && at) {
    beats.push({
      t: at.id === FW || at.id === SW ? `La trama llega a ${b(at.name)}, pero <b>no reenvía paquetes</b> (${at.id === SW ? 'falta <code>ip routing</code>' : 'el reenvío, <code>ip_forward</code>, está desactivado'}). Lo tira.` : `La trama llega a ${b(at.name)}, que no es un router: lo tira.`,
      mark: { [at.id]: 'bad' },
      say: { [at.id]: { t: 'No reenvío', k: 'no' } },
    });
  } else if (e.k === 'ttl' && at) {
    beats.push({ t: `${b(at.name)} resta 1 al TTL y llega a <b>0</b>: lo tira y avisa.`, mark: { [at.id]: 'warn' } });
  } else if (e.k === 'deliver' && at) {
    const svc = proto === 'tcp' && dstHost ? dstHost.svc[String(o.port)] : undefined;
    beats.push({
      t:
        proto === 'tcp'
          ? svc
            ? `Llega a ${b(at.name)}: el puerto ${o.port} está abierto (${svc}). Contesta con ${b('SYN+ACK')}.`
            : `Llega a ${b(at.name)}, pero nadie escucha en el puerto ${o.port}: contesta con ${b('RST')} (Connection refused).`
          : `Llega a ${b(at.name)}: la IP de destino es la suya. Contesta con un ${b('echo reply')}.`,
      mark: { [at.id]: 'ok' },
    });
  } else if (e.k === 'inet' && at && p.wan) {
    beats.push({
      t: `${b(at.name)} lo saca a Internet por su ${c('wan')} con su IP pública (${c(p.wan.sip)}): es el NAT.`,
      moves: [{ path: [at.id, 'inet'], tags: [null], vlan: null, k: K.go, label: K.lab }],
      mark: { [at.id]: 'in' },
    });
    if (p.res === 'ok') beats.push({ t: `Contesta ${b(WAN[0].name)}. La respuesta vuelve al router, que deshace el NAT.`, moves: [{ path: ['inet', at.id], tags: [null], vlan: null, k: K.back, label: proto === 'tcp' ? 'SYN+ACK' : 'pong' }], mark: { inet: 'ok' } });
    else beats.push({ t: `En Internet nadie contesta.`, mark: { inet: 'bad' } });
  }

  // 4. la vuelta
  if (p.res === 'ok' && p.back.length) {
    const mv: IvMove[] = p.back.map((s) => {
      const w = wire(N, sc, s.from, s.to, s.seg);
      return { path: w.path, tags: w.tags, vlan: vOfSeg(s.seg), k: K.back, label: proto === 'tcp' ? (tcp === 'open' ? 'SYN+ACK' : 'RST') : 'pong', hdr: hdrOf(N, sc, s) };
    });
    const tg = [...new Set(mv.map((m) => m.hdr!).filter((h) => h.trunk && h.tag != null).map((h) => h.tag!))];
    beats.push({
      t: `La respuesta hace el camino al revés${tg.length > 1 ? `: sube por el troncal con la etiqueta ${b(String(tg[0]))} y baja con la ${b(String(tg[1]))}` : ''}. ${p.verdict ? 'El firewall la deja pasar sin mirar las reglas: recuerda la conexión (es <b>stateful</b>). ' : ''}Llega a ${b(src.name)}${proto === 'icmp' ? ` con ${b('ttl=' + p.rttl)}` : ''}.`,
      moves: mv,
      mark: { [src.id]: 'ok' },
    });
  } else if ((p.res === 'net-unreach' || p.res === 'host-unreach' || p.res === 'ttl') && p.from) {
    const what = p.res === 'ttl' ? 'Time to live exceeded' : p.res === 'net-unreach' ? 'Destination Net Unreachable' : 'Destination Host Unreachable';
    const mv: IvMove[] = p.back.map((s) => {
      const w = wire(N, sc, s.from, s.to, s.seg);
      return { path: w.path, tags: w.tags, vlan: vOfSeg(s.seg), k: 'err' as const, label: '!' };
    });
    beats.push({ t: `Avisa a ${b(src.name)} con un ICMP ${b(what)} desde ${c(p.from)}.`, moves: mv, mark: { [src.id]: 'warn' } });
  } else if (p.why === 'no-return' || p.why === 'back-lost') {
    const be = p.backEnd;
    const W = be && 'at' in be ? nodeOf(sc, be.at) : undefined;
    beats.push({ t: `${W ? `La respuesta se atasca en ${b(W.name)}` : 'La respuesta se pierde'}: ${be?.k === 'no-route' ? 'no sabe volver (revisa su gateway)' : be?.k === 'arp-fail' ? `nadie contesta al ARP por ${c(be.nh)}` : 'no llega'}. ${b(src.name)} se queda esperando: <b>timeout</b>. La ida funcionó; falla la <b>vuelta</b>.`, mark: { ...(W ? { [W.id]: 'bad' } : {}), [src.id]: 'bad' } });
  } else if (p.res === 'timeout') {
    beats.push({ t: `${b(src.name)} no recibe nada: ${proto === 'tcp' ? `${c('nc')} acaba con <b>timed out</b>` : 'ping dice <b>100% packet loss</b>'}.`, mark: { [src.id]: 'bad' } });
  }
  return out();
}

/** traceroute con las reglas del firewall en cuenta */
export interface IvHop {
  n: number;
  ip?: string;
  mark?: '!N' | '!H';
  ms?: number;
  end?: boolean;
}
export function ivTrace(N: IvNet, srcId: string, dst: string, max = 6): { hops: IvHop[]; res: GRes; cache: GCache } {
  const sc = sceneOf(N);
  const C = clone(sc.cache);
  const hops: IvHop[] = [];
  let res: GRes = 'timeout';
  for (let t = 1; t <= max; t++) {
    const p = ivProbe(N, sc, C, srcId, dst, { proto: 'icmp' }, t);
    const ms = +(0.4 + t * (p.wan || p.inet ? 6.5 : 0.35)).toFixed(3);
    if (p.res === 'down' || p.res === 'no-route' || p.res === 'unreach' || p.res === 'self') return { hops, res: p.res, cache: C };
    if (p.res === 'ttl') hops.push({ n: t, ip: p.from, ms });
    else if (p.res === 'ok') {
      hops.push({ n: t, ip: dst, ms, end: true });
      res = 'ok';
      break;
    } else if (p.res === 'net-unreach' || p.res === 'host-unreach') {
      hops.push({ n: t, ip: p.from, ms, mark: p.res === 'net-unreach' ? '!N' : '!H', end: true });
      res = p.res;
      break;
    } else hops.push({ n: t });
  }
  return { hops, res, cache: C };
}

/** ¿llega `a` a `b` (sin animación)? */
export function reaches(N: IvNet, a: string, dst: string, f: { proto: 'icmp' | 'tcp'; port?: number } = { proto: 'icmp' }) {
  const sc = sceneOf(N);
  const p = ivProbe(N, sc, clone(sc.cache), a, dst, f);
  if (f.proto === 'tcp') return p.res === 'ok' && !!N.hosts.find((h) => h.id === p.replier)?.svc[String(f.port)];
  return p.res === 'ok';
}

export { TTL0, gwOf, mainIf, rkey, isDefault, routeLine, lookup };
