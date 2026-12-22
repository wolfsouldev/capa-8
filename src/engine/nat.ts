// Motor de NAT del módulo 17: un router de borde (inside/outside), una ACL estándar, pools, NAT estático,
// NAT dinámico, PAT (overload), redirección de puertos y la tabla de traducciones con sus temporizadores.
// Todo es puro: recibe la red, la modifica (la tabla) y devuelve lo que pasó, paso a paso.
import { ip2n, n2ip, maskOf } from './ipv4';

export type Proto = 'tcp' | 'udp' | 'icmp';
export interface Svc {
  proto: Proto;
  port: number;
  name: string;
}
export type HKind = 'pc' | 'server' | 'web' | 'dns' | 'home';
export interface NHost {
  id: string;
  name: string;
  kind: HKind;
  ip: string;
  /** segmento: aulas o srv (dentro); inet o casa (fuera) */
  seg: string;
  x: number;
  y: number;
  svc: Svc[];
  /** contesta a ping */
  icmp?: boolean;
}
export type Role = 'inside' | 'outside' | null;
export interface NIf {
  name: string;
  ip: string;
  prefix: number;
  seg: string;
  role: Role;
}
/** una línea de access-list 1 permit: red y wildcard (0.0.0.0 = host, 255.255.255.255 = any) */
export interface AclE {
  net: string;
  wild: string;
}
export interface Pool {
  name: string;
  start: string;
  end: string;
  prefix: number;
}
/** ip nat inside source list 1 { pool NOMBRE | interface G0/2 } [overload] */
export interface Rule {
  pool?: string;
  iface?: string;
  overload: boolean;
}
/** ip nat inside source static [tcp|udp] LOCAL [puerto] GLOBAL [puerto] */
export interface Static {
  proto?: 'tcp' | 'udp';
  local: string;
  lport?: number;
  global: string;
  gport?: number;
}
/** una entrada dinámica de la tabla de traducciones */
export interface Xlat {
  proto: Proto;
  il: string;
  ilp: number;
  ig: string;
  igp: number;
  ol: string;
  olp: number;
  /** segundos que le quedan */
  ttl: number;
  /** la conexión sigue abierta (ssh): no caduca hasta 24 h */
  open?: boolean;
}
export interface NatNet {
  v: 1;
  hosts: NHost[];
  ifs: NIf[];
  /** la puerta del ISP, a la que apunta la ruta por defecto */
  gw: string;
  acl: AclE[];
  pools: Pool[];
  rule: Rule | null;
  statics: Static[];
  xl: Xlat[];
  /** próximo puerto efímero de cada equipo */
  ports: Record<string, number>;
  stats: { hits: number; misses: number; expired: number };
  term: string;
}

// ---------- direcciones ----------
const inNet = (ip: string, net: string, p: number) => (ip2n(ip) & maskOf(p)) >>> 0 === (ip2n(net) & maskOf(p)) >>> 0;
export const isPrivate = (ip: string) => inNet(ip, '10.0.0.0', 8) || inNet(ip, '172.16.0.0', 12) || inNet(ip, '192.168.0.0', 16);
export const isCgn = (ip: string) => inNet(ip, '100.64.0.0', 10);
export const ROUTER = 'borde';
export const ISP = 'isp';
export const ifOf = (N: NatNet, name: string) => N.ifs.find((i) => i.name.toLowerCase() === name.toLowerCase());
export const hostOf = (N: NatNet, id: string) => N.hosts.find((h) => h.id === id);
export const hostByIp = (N: NatNet, ip: string) => N.hosts.find((h) => h.ip === ip);
export const outIf = (N: NatNet) => N.ifs.find((i) => !isPrivate(i.ip))!;
export const inside = (h: NHost) => isPrivate(h.ip);
/** la interfaz del router en la red de esta IP */
export const ifFor = (N: NatNet, ip: string) => N.ifs.find((i) => inNet(ip, i.ip, i.prefix));
/** el bloque público del router (198.51.100.0/29) */
export const pubNet = (N: NatNet) => {
  const o = outIf(N);
  return { net: n2ip((ip2n(o.ip) & maskOf(o.prefix)) >>> 0), prefix: o.prefix };
};
export const inPub = (N: NatNet, ip: string) => {
  const p = pubNet(N);
  return inNet(ip, p.net, p.prefix);
};
export function aclPermits(N: NatNet, ip: string) {
  return N.acl.some((a) => {
    const w = ip2n(a.wild);
    return ((ip2n(ip) & ~w) >>> 0) === ((ip2n(a.net) & ~w) >>> 0);
  });
}
export const poolOf = (N: NatNet, name?: string) => N.pools.find((p) => p.name === name);
export function poolIps(p: Pool) {
  const out: string[] = [];
  for (let n = ip2n(p.start); n <= ip2n(p.end) && out.length < 256; n++) out.push(n2ip(n));
  return out;
}
export const TTL: Record<Proto, number> = { icmp: 60, udp: 300, tcp: 60 };
export const OPEN_TTL = 86400;
/** wildcard de un prefijo: /24 → 0.0.0.255 */
export const wildOf = (p: number) => n2ip(~maskOf(p) >>> 0);
export const maskStr = (p: number) => n2ip(maskOf(p));

// ---------- la petición y lo que pasa ----------
export interface Hdr {
  proto: Proto;
  src: string;
  sp: number;
  dst: string;
  dp: number;
}
export type Kind = 'snat' | 'dnat' | 'un-snat' | 'un-dnat';
export type Step =
  | { k: 'leg'; a: string; b: string; seg: string; h: Hdr; back?: boolean }
  | { k: 'nat'; kind: Kind; before: Hdr; after: Hdr; how: 'static' | 'port' | 'pool' | 'pat'; isNew: boolean }
  | { k: 'note'; at: string; t: string }
  | { k: 'drop'; at: string; why: string };
export type Res = 'ok' | 'refused' | 'timeout' | 'exhausted';
export interface Trace {
  steps: Step[];
  res: Res;
  why: string;
  /** la IP y el puerto de origen con los que llegó al destino */
  seen?: { ip: string; port: number };
  /** la cabecera del principio */
  h0: Hdr;
}
export interface Req {
  from: string;
  dst: string;
  proto: Proto;
  dport?: number;
  sport?: number;
  /** la conexión se queda abierta (ssh) */
  open?: boolean;
}
const hstr = (h: Hdr) => (h.proto === 'icmp' ? `${h.src} → ${h.dst}` : `${h.src}:${h.sp} → ${h.dst}:${h.dp}`);
export { hstr };

function ephemeral(N: NatNet, id: string, proto: Proto) {
  if (proto === 'icmp') {
    const k = id + ':icmp';
    const v = N.ports[k] ?? 1;
    N.ports[k] = v + 1;
    return v;
  }
  const v = N.ports[id] ?? 50000;
  N.ports[id] = v + 1;
  return v;
}

/** la IP global de una regla dinámica que no es overload: una por equipo interno */
function poolAddr(N: NatNet, il: string, p: Pool): string | null {
  const mine = N.xl.find((x) => x.il === il && poolIps(p).includes(x.ig));
  if (mine) return mine.ig;
  const busy = new Set([...N.xl.map((x) => x.ig), ...N.statics.map((s) => s.global)]);
  return poolIps(p).find((ip) => !busy.has(ip)) ?? null;
}
/** un puerto global libre para PAT: el mismo si se puede */
function patPort(N: NatNet, proto: Proto, gip: string, want: number) {
  const used = (p: number) => N.xl.some((x) => x.proto === proto && x.ig === gip && x.igp === p) || N.statics.some((s) => s.global === gip && s.gport === p && (s.proto ?? proto) === proto);
  if (!used(want)) return want;
  const lo = proto === 'icmp' ? 1 : want < 512 ? 1 : want < 1024 ? 512 : 1024;
  for (let p = lo; p < 65536; p++) if (!used(p)) return p;
  return -1;
}
/** el ttl de una entrada nueva */
const ttlFor = (r: Req) => (r.open ? OPEN_TTL : TTL[r.proto]);

/** traducción de salida (de dentro a fuera) */
function snat(N: NatNet, h: Hdr, r: Req, steps: Step[]): Hdr | 'exhausted' | null {
  // 1) estático: el de puerto solo si es la respuesta del servicio (puerto local); el 1:1, siempre
  const sp = N.statics.find((s) => s.local === h.src && s.lport != null && s.lport === h.sp && (s.proto ?? 'tcp') === h.proto);
  const s1 = N.statics.find((s) => s.local === h.src && s.lport == null);
  const st = sp ?? s1;
  if (st) {
    const after = { ...h, src: st.global, sp: st.gport ?? h.sp };
    steps.push({ k: 'nat', kind: 'snat', before: h, after, how: st.lport != null ? 'port' : 'static', isNew: false });
    N.stats.hits++;
    return after;
  }
  if (!N.rule || !aclPermits(N, h.src)) {
    N.stats.misses++;
    return null;
  }
  const ru = N.rule;
  // ¿ya hay entrada para este flujo?
  const ex = N.xl.find((x) => x.proto === h.proto && x.il === h.src && x.ilp === h.sp && x.ol === h.dst && x.olp === h.dp);
  if (ex) {
    ex.ttl = Math.max(ex.ttl, ttlFor(r));
    const after = { ...h, src: ex.ig, sp: ex.igp };
    steps.push({ k: 'nat', kind: 'snat', before: h, after, how: ru.overload ? 'pat' : 'pool', isNew: false });
    N.stats.hits++;
    return after;
  }
  let gip: string | null = null;
  let gp = h.sp;
  if (ru.iface) {
    if (!ru.overload) return null;
    gip = ifOf(N, ru.iface)?.ip ?? null;
  } else {
    const p = poolOf(N, ru.pool);
    if (!p) {
      N.stats.misses++;
      return null;
    }
    if (ru.overload) {
      // pool con overload: la primera dirección mientras le queden puertos
      gip = poolIps(p).find((ip) => !N.statics.some((s) => s.global === ip && s.lport == null)) ?? null;
    } else gip = poolAddr(N, h.src, p);
  }
  if (!gip) {
    N.stats.misses++;
    return 'exhausted';
  }
  if (ru.overload) gp = patPort(N, h.proto, gip, h.sp);
  const x: Xlat = { proto: h.proto, il: h.src, ilp: h.sp, ig: gip, igp: gp, ol: h.dst, olp: h.dp, ttl: ttlFor(r), open: r.open || undefined };
  N.xl.push(x);
  N.stats.hits++;
  const after = { ...h, src: gip, sp: gp };
  steps.push({ k: 'nat', kind: 'snat', before: h, after, how: ru.overload ? 'pat' : 'pool', isNew: true });
  return after;
}
/** traducción de entrada (de fuera a dentro): estático o una entrada que lo espera */
function dnat(N: NatNet, h: Hdr, steps: Step[], reply: boolean): Hdr | null {
  if (reply) {
    const x = N.xl.find((x) => x.proto === h.proto && x.ig === h.dst && x.igp === h.dp && x.ol === h.src && x.olp === h.sp);
    if (x) {
      const after = { ...h, dst: x.il, dp: x.ilp };
      steps.push({ k: 'nat', kind: 'un-snat', before: h, after, how: N.rule?.overload ? 'pat' : 'pool', isNew: false });
      return after;
    }
  }
  const sp = N.statics.find((s) => s.global === h.dst && s.gport != null && s.gport === h.dp && (s.proto ?? 'tcp') === h.proto);
  const s1 = N.statics.find((s) => s.global === h.dst && s.gport == null);
  const st = sp ?? s1;
  if (st) {
    const after = { ...h, dst: st.local, dp: st.lport ?? h.dp };
    steps.push({ k: 'nat', kind: reply ? 'un-snat' : 'dnat', before: h, after, how: st.lport != null ? 'port' : 'static', isNew: false });
    return after;
  }
  return null;
}
/** de vuelta hacia fuera: deshacer el DNAT de una conexión entrante */
function unDnat(N: NatNet, h: Hdr, steps: Step[]): Hdr {
  const sp = N.statics.find((s) => s.local === h.src && s.lport != null && s.lport === h.sp && (s.proto ?? 'tcp') === h.proto);
  const s1 = N.statics.find((s) => s.local === h.src && s.lport == null);
  const st = sp ?? s1;
  if (!st) return h;
  const after = { ...h, src: st.global, sp: st.gport ?? h.sp };
  steps.push({ k: 'nat', kind: 'un-dnat', before: h, after, how: st.lport != null ? 'port' : 'static', isNew: false });
  return after;
}

/** ¿el servicio contesta? */
function answer(t: NHost, h: Hdr): 'ok' | 'refused' {
  if (h.proto === 'icmp') return t.icmp === false ? 'refused' : 'ok';
  return t.svc.some((s) => s.proto === h.proto && s.port === h.dp) ? 'ok' : 'refused';
}
const swap = (h: Hdr): Hdr => ({ proto: h.proto, src: h.dst, sp: h.dp, dst: h.src, dp: h.sp });
const svcName = (t: NHost, h: Hdr) => (h.proto === 'icmp' ? 'ping' : (t.svc.find((s) => s.proto === h.proto && s.port === h.dp)?.name ?? `${h.proto}/${h.dp}`));

/**
 * Manda una petición y su respuesta. Modifica la tabla de traducciones (como el router real).
 */
export function send(N: NatNet, r: Req): Trace {
  const H = hostOf(N, r.from)!;
  const h0: Hdr = { proto: r.proto, src: H.ip, sp: r.sport ?? ephemeral(N, H.id, r.proto), dst: r.dst, dp: r.proto === 'icmp' ? 0 : (r.dport ?? 80) };
  if (r.proto === 'icmp') h0.dp = h0.sp;
  const steps: Step[] = [];
  const out = (res: Res, why: string, seen?: Trace['seen']): Trace => ({ steps, res, why, seen, h0 });
  const O = outIf(N);
  const T = hostByIp(N, r.dst);
  let h = { ...h0 };

  if (inside(H)) {
    const inI = ifFor(N, H.ip)!;
    steps.push({ k: 'leg', a: H.id, b: ROUTER, seg: H.seg, h });
    // ¿destino dentro?
    const dIn = ifFor(N, r.dst);
    if (dIn && dIn !== O) {
      if (!T) {
        steps.push({ k: 'drop', at: ROUTER, why: `nadie tiene ${r.dst} en ${dIn.name}` });
        return out('timeout', `nadie tiene ${r.dst}`);
      }
      steps.push({ k: 'leg', a: ROUTER, b: T.id, seg: T.seg, h });
      const a = answer(T, h);
      const back = swap(h);
      steps.push({ k: 'leg', a: T.id, b: ROUTER, seg: T.seg, h: back, back: true }, { k: 'leg', a: ROUTER, b: H.id, seg: H.seg, h: back, back: true });
      return out(a, a === 'ok' ? `${T.name} contesta (${svcName(T, h)}), sin NAT: los dos están dentro` : `${T.name} no tiene nada en ese puerto`, { ip: h.src, port: h.sp });
    }
    // ¿una IP pública del propio router? (hairpin)
    if (inPub(N, r.dst)) {
      if (r.dst === O.ip && r.proto === 'icmp') {
        const back = swap(h);
        steps.push({ k: 'leg', a: ROUTER, b: H.id, seg: H.seg, h: back, back: true });
        return out('ok', 'el propio router contesta', { ip: h.src, port: h.sp });
      }
      steps.push({ k: 'drop', at: ROUTER, why: `${r.dst} es una IP pública de este mismo router: no traduce de dentro a dentro (sin hairpin)` });
      return out('timeout', 'sin hairpin: desde dentro hay que usar la IP privada (o un DNS interno)');
    }
    // sale hacia fuera
    let nat: Hdr | 'exhausted' | null = null;
    if (inI.role === 'inside' && O.role === 'outside') nat = snat(N, h, r, steps);
    else steps.push({ k: 'note', at: ROUTER, t: inI.role !== 'inside' ? `${inI.name} no está marcada como inside: no traduce` : `${O.name} no está marcada como outside: no traduce` });
    if (nat === 'exhausted') {
      steps.push({ k: 'drop', at: ROUTER, why: 'no quedan direcciones libres en el pool' });
      return out('exhausted', 'pool agotado: todas sus IP públicas están en uso');
    }
    if (nat) h = nat;
    else if (inI.role === 'inside' && O.role === 'outside') steps.push({ k: 'note', at: ROUTER, t: !N.rule ? 'no hay regla de NAT dinámico' : !aclPermits(N, h.src) ? `la ACL 1 no incluye ${h.src}: sale sin traducir` : 'no traduce' });
    steps.push({ k: 'leg', a: ROUTER, b: ISP, seg: 'wan', h });
    if (isPrivate(r.dst)) {
      steps.push({ k: 'drop', at: ISP, why: `${r.dst} es privada: en Internet no hay ruta` });
      return out('timeout', 'destino privado: en Internet no existe');
    }
    if (!T) {
      steps.push({ k: 'drop', at: ISP, why: `nadie tiene ${r.dst}` });
      return out('timeout', `nadie contesta en ${r.dst}`);
    }
    steps.push({ k: 'leg', a: ISP, b: T.id, seg: T.seg, h });
    const a = answer(T, h);
    const seen = { ip: h.src, port: h.sp };
    let back = swap(h);
    steps.push({ k: 'leg', a: T.id, b: ISP, seg: T.seg, h: back, back: true });
    if (isPrivate(back.dst)) {
      steps.push({ k: 'drop', at: ISP, why: `la respuesta va a ${back.dst}, una IP privada: en Internet no hay ruta` });
      return out('timeout', `${T.name} contesta a ${back.dst}, pero esa IP privada no existe en Internet: la respuesta se pierde`, seen);
    }
    steps.push({ k: 'leg', a: ISP, b: ROUTER, seg: 'wan', h: back, back: true });
    const un = O.role === 'outside' ? dnat(N, back, steps, true) : null;
    if (!un) {
      steps.push({ k: 'drop', at: ROUTER, why: `no hay entrada para ${back.dst}:${back.dp}` });
      return out('timeout', 'la respuesta llega al router y no sabe a quién dársela', seen);
    }
    back = un;
    steps.push({ k: 'leg', a: ROUTER, b: H.id, seg: H.seg, h: back, back: true });
    return out(a, a === 'ok' ? `${T.name} contesta (${svcName(T, h0)})` : `${T.name} no tiene nada en ${h0.proto}/${h0.dp}: lo rechaza`, seen);
  }

  // desde fuera
  steps.push({ k: 'leg', a: H.id, b: ISP, seg: H.seg, h });
  if (isPrivate(r.dst)) {
    steps.push({ k: 'drop', at: ISP, why: `${r.dst} es privada: en Internet no hay ruta` });
    return out('timeout', 'una IP privada no se alcanza desde Internet');
  }
  if (!inPub(N, r.dst)) {
    if (!T) {
      steps.push({ k: 'drop', at: ISP, why: `nadie tiene ${r.dst}` });
      return out('timeout', `nadie contesta en ${r.dst}`);
    }
    steps.push({ k: 'leg', a: ISP, b: T.id, seg: T.seg, h });
    const a = answer(T, h);
    const back = swap(h);
    steps.push({ k: 'leg', a: T.id, b: ISP, seg: T.seg, h: back, back: true }, { k: 'leg', a: ISP, b: H.id, seg: H.seg, h: back, back: true });
    return out(a, a === 'ok' ? `${T.name} contesta` : `${T.name} lo rechaza`, { ip: h.src, port: h.sp });
  }
  steps.push({ k: 'leg', a: ISP, b: ROUTER, seg: 'wan', h });
  const d = O.role === 'outside' ? dnat(N, h, steps, false) : null;
  if (!d) {
    if (r.dst === O.ip) {
      if (r.proto === 'icmp') {
        const back = swap(h);
        steps.push({ k: 'leg', a: ROUTER, b: ISP, seg: 'wan', h: back, back: true }, { k: 'leg', a: ISP, b: H.id, seg: H.seg, h: back, back: true });
        return out('ok', 'contesta el propio router', { ip: h.src, port: h.sp });
      }
      steps.push({ k: 'drop', at: ROUTER, why: `nadie pidió nada desde ${h.src}:${h.sp} y no hay ninguna redirección para ${r.proto}/${h.dp}` });
      return out('timeout', 'nadie lo pidió y no hay redirección: el router no sabe a quién dárselo');
    }
    steps.push({ k: 'drop', at: ROUTER, why: `${r.dst} no está asignada a nadie` });
    return out('timeout', `${r.dst} no tiene ninguna traducción`);
  }
  h = d;
  const T2 = hostByIp(N, h.dst);
  const dI = ifFor(N, h.dst);
  if (!T2 || !dI) {
    steps.push({ k: 'drop', at: ROUTER, why: `nadie tiene ${h.dst}` });
    return out('timeout', `la redirección apunta a ${h.dst}, y ahí no hay nadie`);
  }
  steps.push({ k: 'leg', a: ROUTER, b: T2.id, seg: T2.seg, h });
  const a = answer(T2, h);
  const seen = { ip: h.src, port: h.sp };
  let back = swap(h);
  steps.push({ k: 'leg', a: T2.id, b: ROUTER, seg: T2.seg, h: back, back: true });
  if (dI.role === 'inside') back = unDnat(N, back, steps);
  else steps.push({ k: 'note', at: ROUTER, t: `${dI.name} no está marcada como inside: la respuesta sale sin traducir` });
  steps.push({ k: 'leg', a: ROUTER, b: ISP, seg: 'wan', h: back, back: true });
  if (isPrivate(back.src)) {
    steps.push({ k: 'drop', at: ISP, why: `la respuesta sale con origen ${back.src}, privado` });
    return out('timeout', `la respuesta sale con origen ${back.src}: ${H.name} no la reconoce y el ISP la tira`, seen);
  }
  steps.push({ k: 'leg', a: ISP, b: H.id, seg: H.seg, h: back, back: true });
  return out(a, a === 'ok' ? `${T2.name} contesta (${svcName(T2, h)}) a través de la redirección` : `llega a ${T2.name}, pero ahí no hay nada en ${h.proto}/${h.dp}`, seen);
}

/** sin tocar la red: ¿funcionaría? */
export const clone = (N: NatNet): NatNet => JSON.parse(JSON.stringify(N));
export const probe = (N: NatNet, r: Req) => send(clone(N), r);
export const works = (N: NatNet, r: Req) => probe(N, r).res === 'ok';

/** el tiempo pasa: las entradas dinámicas caducan */
export function tick(N: NatNet, s: number) {
  const before = N.xl.length;
  for (const x of N.xl) x.ttl -= s;
  N.xl = N.xl.filter((x) => x.ttl > 0);
  N.stats.expired += before - N.xl.length;
  return before - N.xl.length;
}
export function clearXl(N: NatNet) {
  const k = N.xl.length;
  N.xl = [];
  return k;
}

// ---------- configuración ----------
export const sameStatic = (a: Static, b: Static) => a.local === b.local && a.global === b.global && (a.proto ?? '') === (b.proto ?? '') && (a.lport ?? 0) === (b.lport ?? 0) && (a.gport ?? 0) === (b.gport ?? 0);
export function checkStatic(N: NatNet, s: Static): string | null {
  if (!isPrivate(s.local)) return `${s.local} no es una IP de dentro`;
  if (!inPub(N, s.global)) return `${s.global} no está en el bloque público ${pubNet(N).net}/${pubNet(N).prefix}`;
  if ((s.lport == null) !== (s.gport == null)) return 'o los dos puertos o ninguno';
  if (s.lport != null && (s.lport < 1 || s.lport > 65535 || s.gport! < 1 || s.gport! > 65535)) return 'puerto fuera de rango';
  if (s.lport != null && !s.proto) return 'con puertos hay que decir tcp o udp';
  if (s.lport == null && s.global === outIf(N).ip) return `${s.global} es la IP del router: un 1:1 sobre ella se lo quitaría todo. Usa redirección de puertos`;
  for (const o of N.statics) {
    if (sameStatic(o, s)) return null;
    if (o.lport == null && s.lport == null && o.global === s.global) return `${s.global} ya está asignada a ${o.local}`;
    if (o.lport == null && s.lport == null && o.local === s.local) return `${s.local} ya tiene una IP global (${o.global})`;
    if (o.gport != null && s.gport != null && o.global === s.global && o.gport === s.gport && o.proto === s.proto) return `${s.proto}/${s.gport} de ${s.global} ya va a ${o.local}:${o.lport}`;
    if ((o.lport == null && s.lport != null && o.global === s.global) || (s.lport == null && o.lport != null && o.global === s.global)) return `${s.global} ya está en un estático 1:1`;
  }
  if (N.rule?.pool && s.lport == null && poolIps(poolOf(N, N.rule.pool) ?? { name: '', start: '0.0.0.1', end: '0.0.0.0', prefix: 32 }).includes(s.global)) return `${s.global} es del pool ${N.rule.pool}`;
  return null;
}
export function addStatic(N: NatNet, s: Static): string | null {
  const e = checkStatic(N, s);
  if (e) return e;
  if (!N.statics.some((o) => sameStatic(o, s))) N.statics.push(s);
  return null;
}
export function delStatic(N: NatNet, s: Static) {
  const k = N.statics.length;
  N.statics = N.statics.filter((o) => !sameStatic(o, s));
  return k - N.statics.length;
}
export function checkPool(N: NatNet, p: Pool): string | null {
  if (!inPub(N, p.start) || !inPub(N, p.end)) return `el pool tiene que estar en ${pubNet(N).net}/${pubNet(N).prefix}`;
  if (ip2n(p.start) > ip2n(p.end)) return 'la primera IP va antes que la última';
  if (poolIps(p).includes(outIf(N).ip)) return `${outIf(N).ip} es la IP del router: déjala fuera del pool`;
  if (poolIps(p).includes(N.gw)) return `${N.gw} es la puerta del ISP`;
  return null;
}
export function setPool(N: NatNet, p: Pool): string | null {
  const e = checkPool(N, p);
  if (e) return e;
  N.pools = [...N.pools.filter((x) => x.name !== p.name), p];
  return null;
}
export function addAcl(N: NatNet, a: AclE) {
  if (!N.acl.some((x) => x.net === a.net && x.wild === a.wild)) N.acl.push(a);
}
export function delAcl(N: NatNet, a: AclE) {
  const k = N.acl.length;
  N.acl = N.acl.filter((x) => !(x.net === a.net && x.wild === a.wild));
  return k - N.acl.length;
}

// ---------- texto ----------
export const ep = (ip: string, p: number | undefined) => (p == null ? ip : `${ip}:${p}`);
export function staticCmd(s: Static) {
  return s.lport == null ? `ip nat inside source static ${s.local} ${s.global}` : `ip nat inside source static ${s.proto} ${s.local} ${s.lport} ${s.global} ${s.gport}`;
}
export function ruleCmd(r: Rule) {
  return `ip nat inside source list 1 ${r.iface ? `interface ${longIf(r.iface)}` : `pool ${r.pool}`}${r.overload ? ' overload' : ''}`;
}
export const longIf = (n: string) => n.replace(/^G/, 'GigabitEthernet');
export function aclCmd(a: AclE) {
  return a.wild === '255.255.255.255' ? 'access-list 1 permit any' : a.wild === '0.0.0.0' ? `access-list 1 permit host ${a.net}` : `access-list 1 permit ${a.net} ${a.wild}`;
}
export function poolCmd(p: Pool) {
  return `ip nat pool ${p.name} ${p.start} ${p.end} netmask ${maskStr(p.prefix)}`;
}
/** las filas de show ip nat translations: [pro, inside global, inside local, outside local, outside global] */
export function xlRows(N: NatNet): string[][] {
  const rows: string[][] = [];
  for (const s of N.statics) rows.push([s.proto ?? '---', ep(s.global, s.gport), ep(s.local, s.lport), '---', '---']);
  for (const x of N.xl) rows.push([x.proto, ep(x.ig, x.igp), ep(x.il, x.ilp), ep(x.ol, x.olp), ep(x.ol, x.olp)]);
  return rows;
}
