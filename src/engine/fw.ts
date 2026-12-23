// Motor del firewall (módulo 20): un OPNsense con cuatro interfaces (WAN, LAN, DMZ e INVITADOS).
// Reglas por interfaz que miran el tráfico que ENTRA por ella, la primera que coincide gana y, si
// ninguna coincide, se bloquea. Con estado: lo que pasa abre una entrada en la tabla de estados y la
// respuesta vuelve sin mirar reglas. Alias, redirección de puertos (NAT), regla anti-bloqueo,
// bloqueo de redes privadas en la WAN, registro, y cambios que no cuentan hasta pulsar «Aplicar».
import { ip2n, maskOf, isIp } from './ipv4';

export type IfId = 'wan' | 'lan' | 'dmz' | 'wifi';
export interface Iface {
  id: IfId;
  name: string;
  dev: string;
  ip: string;
  prefix: number;
  net: string;
}
export const IFS: Iface[] = [
  { id: 'wan', name: 'WAN', dev: 'igb0', ip: '198.51.100.2', prefix: 29, net: '198.51.100.0' },
  { id: 'lan', name: 'LAN', dev: 'igb1', ip: '10.34.10.1', prefix: 24, net: '10.34.10.0' },
  { id: 'dmz', name: 'DMZ', dev: 'igb2', ip: '10.34.100.1', prefix: 24, net: '10.34.100.0' },
  { id: 'wifi', name: 'INVITADOS', dev: 'igb3', ip: '10.34.50.1', prefix: 24, net: '10.34.50.0' },
];
export const IF_IDS: IfId[] = ['wan', 'lan', 'dmz', 'wifi'];
export const WAN_IP = '198.51.100.2';
export const ifc = (id: IfId) => IFS.find((i) => i.id === id)!;

export type Proto = 'tcp' | 'udp' | 'icmp';
export interface Svc {
  p: Proto;
  port: number;
  name: string;
}
export type Zone = IfId | 'inet';
export interface Host {
  id: string;
  name: string;
  short: string;
  ip: string;
  zone: Zone;
  kind: 'pc' | 'server' | 'laptop' | 'wifi' | 'cloud' | 'fw';
  svc: Svc[];
}
const T = (port: number, name: string): Svc => ({ p: 'tcp', port, name });
const U = (port: number, name: string): Svc => ({ p: 'udp', port, name });
export const HOSTS: Host[] = [
  { id: 'pc-aula', name: 'PC del aula', short: 'PC aula', ip: '10.34.10.57', zone: 'lan', kind: 'pc', svc: [T(445, 'smb')] },
  { id: 'pc-it', name: 'PC de informática', short: 'PC IT', ip: '10.34.10.5', zone: 'lan', kind: 'laptop', svc: [T(22, 'ssh')] },
  { id: 'notas', name: 'Servidor de notas', short: 'Notas', ip: '10.34.10.30', zone: 'lan', kind: 'server', svc: [T(5432, 'postgresql'), T(22, 'ssh'), T(445, 'smb')] },
  { id: 'web', name: 'Moodle (web)', short: 'Moodle', ip: '10.34.100.10', zone: 'dmz', kind: 'server', svc: [T(80, 'http'), T(443, 'https'), T(22, 'ssh')] },
  { id: 'mail', name: 'Correo', short: 'Correo', ip: '10.34.100.25', zone: 'dmz', kind: 'server', svc: [T(25, 'smtp'), T(587, 'submission'), T(993, 'imaps')] },
  { id: 'movil', name: 'Móvil de un invitado', short: 'Invitado', ip: '10.34.50.77', zone: 'wifi', kind: 'wifi', svc: [] },
  { id: 'sitio', name: 'Una web de Internet', short: 'Web', ip: '93.184.215.14', zone: 'inet', kind: 'cloud', svc: [T(80, 'http'), T(443, 'https')] },
  { id: 'dns8', name: 'DNS de Google', short: '8.8.8.8', ip: '8.8.8.8', zone: 'inet', kind: 'server', svc: [U(53, 'domain'), T(53, 'domain')] },
  { id: 'casa', name: 'Un estudiante en casa', short: 'Casa', ip: '190.6.80.15', zone: 'inet', kind: 'laptop', svc: [] },
  { id: 'atacante', name: 'Un atacante', short: 'Atacante', ip: '45.155.205.9', zone: 'inet', kind: 'pc', svc: [] },
];
/** lo que escucha el propio firewall, en todas sus interfaces */
export const FW_SVC: Svc[] = [T(443, 'https (consola web)'), T(80, 'http (consola web)'), T(22, 'ssh'), U(53, 'domain (Unbound)'), T(53, 'domain (Unbound)')];
export const host = (id: string) => HOSTS.find((h) => h.id === id);
export const hostByIp = (ip: string) => HOSTS.find((h) => h.ip === ip);
export const isFw = (ip: string) => IFS.some((i) => i.ip === ip);
const inNet = (ip: string, net: string, p: number) => isIp(ip) && ((ip2n(ip) ^ ip2n(net)) & maskOf(p)) === 0;
export const isPrivate = (ip: string) => inNet(ip, '10.0.0.0', 8) || inNet(ip, '172.16.0.0', 12) || inNet(ip, '192.168.0.0', 16);
export const isBogon = (ip: string) => inNet(ip, '0.0.0.0', 8) || inNet(ip, '127.0.0.0', 8) || inNet(ip, '169.254.0.0', 16) || inNet(ip, '224.0.0.0', 3) || inNet(ip, '100.64.0.0', 10);
/** la interfaz que tiene esa IP en su red (o la WAN si es de fuera) */
export const ifOf = (ip: string): IfId => IFS.find((i) => i.id !== 'wan' && inNet(ip, i.net, i.prefix))?.id ?? 'wan';
/** la IP del firewall que ve un equipo (su puerta de enlace); desde Internet, la WAN */
export const gwOf = (h: Host) => ifc(h.zone === 'inet' ? 'wan' : h.zone).ip;

// ---------- configuración ----------
export type Act = 'pass' | 'block' | 'reject';
export type RProto = 'any' | 'tcp' | 'udp' | 'tcp/udp' | 'icmp';
export interface Rule {
  id: number;
  on: boolean;
  act: Act;
  proto: RProto;
  /** any, net:lan, addr:lan, fw, una IP, una red (a.b.c.d/n) o un alias; con «!» delante, lo contrario */
  src: string;
  dst: string;
  /** puerto de destino: vacío (cualquiera), 443, 1000-2000 o un alias de puertos */
  port: string;
  log: boolean;
  desc: string;
}
export interface Alias {
  name: string;
  type: 'host' | 'network' | 'port';
  items: string[];
  desc: string;
}
export interface Fwd {
  id: number;
  on: boolean;
  proto: 'tcp' | 'udp' | 'tcp/udp';
  port: number;
  to: string;
  toPort: number;
  desc: string;
}
export interface Opt {
  /** regla anti-bloqueo: la LAN siempre llega a la consola del firewall */
  antilock: boolean;
  /** en la WAN, tirar lo que llega con origen en una red privada */
  blockPriv: boolean;
  blockBogon: boolean;
  /** registrar lo que tira la regla por defecto */
  logDefault: boolean;
}
export interface Cfg {
  rules: Record<IfId, Rule[]>;
  aliases: Alias[];
  fwd: Fwd[];
  opt: Opt;
}
export interface State {
  id: number;
  proto: Proto;
  src: string;
  sport: number;
  dst: string;
  dport: number;
  /** destino antes de la redirección (la IP pública) */
  odst?: string;
  iface: IfId;
  label: string;
  st: string;
  age: number;
  exp: number;
  /** una sesión abierta (SSH): no caduca mientras siga viva */
  sess?: boolean;
  from: string;
  to: string;
}
export interface FLog {
  id: number;
  t: number;
  iface: IfId;
  act: Act;
  label: string;
  proto: Proto;
  src: string;
  sport: number;
  dst: string;
  dport: number;
}
export interface FwNet {
  v: 1;
  /** lo que se está editando */
  cfg: Cfg;
  /** lo que está funcionando (la última vez que se pulsó Aplicar) */
  run: Cfg;
  states: State[];
  logs: FLog[];
  /** segundos desde las 10:00 */
  t: number;
  seq: number;
  term: string;
}
export const T0 = Date.UTC(2026, 11, 22, 10, 0, 0);
export const clone = <X>(x: X): X => JSON.parse(JSON.stringify(x));
export const dirty = (N: FwNet) => JSON.stringify(N.cfg) !== JSON.stringify(N.run);
export function apply(N: FwNet) {
  N.run = clone(N.cfg);
}

// ---------- direcciones ----------
export const ADDR_NAME = (a: string): string => {
  if (a.startsWith('!')) return '!' + ADDR_NAME(a.slice(1));
  if (a === 'any' || a === '') return 'cualquiera';
  if (a === 'fw') return 'Este firewall';
  const m = a.match(/^(net|addr):(\w+)$/);
  if (m) return `${ifc(m[2] as IfId)?.name ?? m[2]} ${m[1] === 'net' ? 'net' : 'address'}`;
  return a;
};
/** ¿esta dirección vale? (para avisar al guardar una regla) */
export function addrOk(C: Cfg, a: string, kind: 'addr' | 'port' = 'addr'): string | null {
  const x = a.trim().replace(/^!/, '');
  if (kind === 'port') {
    if (!x) return null;
    if (/^\d{1,5}$/.test(x) && +x > 0 && +x < 65536) return null;
    if (/^\d{1,5}-\d{1,5}$/.test(x)) {
      const [a1, b1] = x.split('-').map(Number);
      return a1 > 0 && b1 < 65536 && a1 <= b1 ? null : 'El rango de puertos no vale.';
    }
    const al = C.aliases.find((z) => z.name === x);
    if (al) return al.type === 'port' ? null : `El alias ${x} no es de puertos.`;
    return `«${x}» no es un puerto, un rango ni un alias de puertos.`;
  }
  if (x === 'any' || x === 'fw' || /^(net|addr):(wan|lan|dmz|wifi)$/.test(x)) return null;
  if (isIp(x)) return null;
  const c = x.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (c && isIp(c[1]) && +c[2] <= 32) return null;
  const al = C.aliases.find((z) => z.name === x);
  if (al) return al.type === 'port' ? `El alias ${x} es de puertos: no vale como origen o destino.` : null;
  return `«${x}» no es una IP, una red ni un alias.`;
}
function addrIn(C: Cfg, spec: string, ip: string): boolean {
  if (spec.startsWith('!')) return !addrIn(C, spec.slice(1), ip);
  if (spec === 'any' || spec === '') return true;
  if (spec === 'fw') return isFw(ip);
  const m = spec.match(/^(net|addr):(\w+)$/);
  if (m) {
    const i = ifc(m[2] as IfId);
    return m[1] === 'addr' ? ip === i.ip : inNet(ip, i.net, i.prefix);
  }
  if (isIp(spec)) return spec === ip;
  const c = spec.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (c) return inNet(ip, c[1], +c[2]);
  const al = C.aliases.find((z) => z.name === spec && z.type !== 'port');
  return !!al && al.items.some((x) => addrIn(C, x, ip));
}
function portIn(C: Cfg, spec: string, port: number): boolean {
  const x = spec.trim();
  if (!x) return true;
  if (/^\d+$/.test(x)) return +x === port;
  const r = x.match(/^(\d+)-(\d+)$/);
  if (r) return port >= +r[1] && port <= +r[2];
  const al = C.aliases.find((z) => z.name === x && z.type === 'port');
  return !!al && al.items.some((y) => portIn(C, y, port));
}
const protoIn = (rp: RProto, p: Proto) => rp === 'any' || rp === p || (rp === 'tcp/udp' && p !== 'icmp');
export function matches(C: Cfg, r: Rule, src: string, dst: string, p: Proto, port: number) {
  return r.on && protoIn(r.proto, p) && addrIn(C, r.src, src) && addrIn(C, r.dst, dst) && (!r.port || (p !== 'icmp' && portIn(C, r.port, port)));
}

// ---------- decidir ----------
export type Sys = 'default' | 'antilock' | 'private' | 'bogon' | 'local' | 'noroute';
export interface Hit {
  iface: IfId;
  /** posición de la regla (desde 0) o -1 si fue una del sistema */
  idx: number;
  rid?: number;
  sys?: Sys;
  act: Act;
  label: string;
  log: boolean;
}
export type Res = 'ok' | 'timeout' | 'refused' | 'closed';
export interface Verdict {
  res: Res;
  hit: Hit;
  src: string;
  /** destino que se pidió y destino real (tras la redirección) */
  odst: string;
  dst: string;
  port: number;
  proto: Proto;
  fwd?: Fwd;
  /** quién contesta: un equipo, el firewall o nadie */
  target: string | null;
  why: string;
}
export const ACT_ES: Record<Act, string> = { pass: 'dejar pasar', block: 'bloquear', reject: 'rechazar' };
export const ruleLabel = (iface: IfId, i: number, r: Rule) => r.desc || `regla ${i + 1} de ${ifc(iface).name}`;
const svcOf = (list: Svc[], p: Proto, port: number) => (p === 'icmp' ? { p, port: 0, name: 'ping' } : list.find((s) => s.p === p && s.port === port));
export const pname = (p: Proto, port: number) => (p === 'icmp' ? 'ping' : `${p.toUpperCase()} ${port}`);

/** qué pasaría con un paquete nuevo de src a dst (sin tocar nada) */
export function decide(N: FwNet, src: string, odst: string, p: Proto, oport: number, via?: IfId): Verdict {
  const C = N.run;
  /** por dónde entra: por la red del origen, salvo que se diga otra cosa (un paquete falsificado entra por la WAN) */
  const iface = via ?? ifOf(src);
  const base = { src, odst, dst: odst, port: oport, proto: p };
  const sys = (s: Sys, act: Act, label: string, log: boolean): Hit => ({ iface, idx: -1, sys: s, act, label, log });
  // dentro de la misma red no pasa por el firewall
  const di = ifOf(odst);
  if (iface !== 'wan' && di === iface && !isFw(odst)) {
    const h = hostByIp(odst);
    const s = h && svcOf(h.svc, p, oport);
    return { ...base, res: !h ? 'timeout' : s ? 'ok' : 'closed', target: h?.id ?? null, hit: sys('local', 'pass', 'misma red', false), why: 'Están en la misma red: el paquete va directo por el switch y el firewall ni lo ve.' };
  }
  let dst = odst,
    port = oport,
    fwd: Fwd | undefined;
  if (iface === 'wan') {
    if (C.opt.blockPriv && isPrivate(src)) return { ...base, res: 'timeout', target: null, hit: sys('private', 'block', 'Bloquear redes privadas (WAN)', true), why: 'Llega por la WAN con un origen de red privada: es falso (nadie en Internet tiene una 10.x). La opción «Bloquear redes privadas» lo tira.' };
    if (C.opt.blockBogon && isBogon(src)) return { ...base, res: 'timeout', target: null, hit: sys('bogon', 'block', 'Bloquear bogons (WAN)', true), why: 'Origen imposible en Internet (bogon): se tira.' };
    if (isPrivate(odst)) return { ...base, res: 'timeout', target: null, hit: sys('noroute', 'block', 'sin ruta', false), why: 'Desde Internet no se llega a una IP privada: ningún router de Internet sabe dónde está la 10.34.x.x. Hay que ir a la IP pública y redirigir.' };
    if (odst === WAN_IP && p !== 'icmp') {
      fwd = C.fwd.find((f) => f.on && f.port === oport && (f.proto === p || f.proto === 'tcp/udp'));
      if (fwd) {
        dst = fwd.to;
        port = fwd.toPort;
      }
    }
  }
  const full = { ...base, dst, port, fwd };
  let hit: Hit | null = null;
  if (iface === 'lan' && C.opt.antilock && dst === ifc('lan').ip && p === 'tcp' && [443, 80, 22].includes(port)) hit = sys('antilock', 'pass', 'Regla anti-bloqueo', false);
  if (!hit) {
    const rs = C.rules[iface];
    const i = rs.findIndex((r) => matches(C, r, src, dst, p, port));
    if (i >= 0) hit = { iface, idx: i, rid: rs[i].id, act: rs[i].act, label: ruleLabel(iface, i, rs[i]), log: rs[i].log };
  }
  if (!hit) hit = sys('default', 'block', 'Bloqueo por defecto', C.opt.logDefault);
  const rn = hit.idx >= 0 ? `la regla ${hit.idx + 1} de ${ifc(iface).name}${C.rules[iface][hit.idx].desc ? ` («${C.rules[iface][hit.idx].desc}»)` : ''}` : hit.label.toLowerCase();
  if (hit.act === 'block') return { ...full, res: 'timeout', target: null, hit, why: hit.sys === 'default' ? `Ninguna regla de ${ifc(iface).name} lo deja pasar: se aplica el bloqueo por defecto. El paquete se tira sin avisar y el que lo manda espera hasta rendirse.` : `Lo bloquea ${rn}: se tira sin avisar.` };
  if (hit.act === 'reject') return { ...full, res: 'refused', target: null, hit, why: `Lo rechaza ${rn}: el firewall contesta enseguida «no» (RST en TCP, ICMP en UDP), y el programa falla al momento.` };
  // pasa
  if (isFw(dst)) {
    const s = svcOf(FW_SVC, p, port);
    return { ...full, res: s ? 'ok' : 'closed', target: 'fw', hit, why: s ? `Pasa por ${rn} y contesta el propio firewall (${s.name}).` : `Pasa por ${rn}, pero el firewall no tiene nada escuchando en ${pname(p, port)}.` };
  }
  const h = hostByIp(dst);
  if (!h) return { ...full, res: 'timeout', target: null, hit, why: `Pasa por ${rn}, pero en ${dst} no hay nadie que conteste.` };
  const s = svcOf(h.svc, p, port);
  return { ...full, res: s ? 'ok' : 'closed', target: h.id, hit, why: s ? `Pasa por ${rn}${fwd ? ` (antes, la redirección cambia ${WAN_IP}:${oport} por ${dst}:${port})` : ''} y contesta ${h.name}.` : `Pasa por ${rn}, pero ${h.name} no tiene nada en ${pname(p, port)}: contesta «cerrado».` };
}

// ---------- con efectos: estados y registro ----------
let sp = 49152;
const nextPort = () => (sp = sp >= 65000 ? 49152 : sp + 37);
const ST: Record<Proto, [string, number]> = { tcp: ['FIN_WAIT_2:FIN_WAIT_2', 30], udp: ['MULTIPLE:SINGLE', 60], icmp: ['0:0', 10] };
function logIt(N: FwNet, v: Verdict, sport: number) {
  if (!v.hit.log) return;
  N.logs.push({ id: ++N.seq, t: N.t, iface: v.hit.iface, act: v.hit.act, label: v.hit.label, proto: v.proto, src: v.src, sport, dst: v.dst, dport: v.port });
  if (N.logs.length > 300) N.logs.splice(0, N.logs.length - 300);
}
/** manda una conexión de verdad: apunta en el registro y, si pasa, abre un estado */
export function send(N: FwNet, from: string, odst: string, p: Proto, port: number, sess = false, via?: IfId): Verdict & { state?: State } {
  const src = from === 'fw' ? WAN_IP : (host(from)?.ip ?? from);
  const v = decide(N, src, odst, p, port, via);
  const sport = p === 'icmp' ? 0 : nextPort();
  logIt(N, v, sport);
  if (v.hit.act !== 'pass' || v.hit.sys === 'local' || v.res === 'timeout') return v;
  const [st, exp] = v.res === 'ok' ? (sess ? ['ESTABLISHED:ESTABLISHED', 86400] as [string, number] : ST[p]) : ['CLOSED:SYN_SENT', 5] as [string, number];
  const s: State = { id: ++N.seq, proto: p, src, sport, dst: v.dst, dport: v.port, odst: v.fwd ? v.odst : undefined, iface: v.hit.iface, label: v.hit.label, st, age: 0, exp, sess: sess && v.res === 'ok', from: from, to: v.target ?? '' };
  N.states.push(s);
  return { ...v, state: s };
}
/** ¿sigue viva una sesión? un paquete de una sesión abierta pasa por su estado, sin mirar reglas */
export const alive = (N: FwNet, from: string, to: string) => N.states.some((s) => s.sess && s.from === from && s.to === to);
export function kill(N: FwNet, f: (s: State) => boolean) {
  const n = N.states.length;
  N.states = N.states.filter((s) => !f(s));
  return n - N.states.length;
}
export function tick(N: FwNet, secs: number) {
  N.t += secs;
  for (const s of N.states) {
    s.age += secs;
    if (!s.sess) s.exp -= secs;
  }
  N.states = N.states.filter((s) => s.sess || s.exp > 0);
}

// ---------- pruebas tipo ----------
export type Dest = 'web-inet' | 'dns-fw' | 'dns8' | 'gui' | 'moodle' | 'moodle-ssh' | 'smtp' | 'notas' | 'pc-smb';
export const DESTS: { id: Dest; label: string; short: string; p: Proto; port: number }[] = [
  { id: 'web-inet', label: 'Una web de Internet (443)', short: 'Web de Internet', p: 'tcp', port: 443 },
  { id: 'dns-fw', label: 'DNS del firewall (UDP 53)', short: 'DNS del firewall', p: 'udp', port: 53 },
  { id: 'dns8', label: 'DNS de Google, 8.8.8.8 (UDP 53)', short: '8.8.8.8', p: 'udp', port: 53 },
  { id: 'gui', label: 'Consola del firewall (443)', short: 'Consola firewall', p: 'tcp', port: 443 },
  { id: 'moodle', label: 'Moodle, https (443)', short: 'Moodle 443', p: 'tcp', port: 443 },
  { id: 'moodle-ssh', label: 'SSH de Moodle (22)', short: 'SSH Moodle', p: 'tcp', port: 22 },
  { id: 'smtp', label: 'Correo, SMTP (25)', short: 'Correo 25', p: 'tcp', port: 25 },
  { id: 'notas', label: 'Base de datos de notas (5432)', short: 'Notas 5432', p: 'tcp', port: 5432 },
  { id: 'pc-smb', label: 'Carpetas del PC del aula (445)', short: 'PC aula 445', p: 'tcp', port: 445 },
];
const PUB: Partial<Record<Dest, string>> = { moodle: 'web', 'moodle-ssh': 'web', smtp: 'mail' };
/** a qué IP apunta cada prueba según desde dónde se haga (desde Internet, a la IP pública) */
export function destIp(from: Host, d: Dest): string | null {
  const inet = from.zone === 'inet';
  switch (d) {
    case 'web-inet':
      return host('sitio')!.ip;
    case 'dns8':
      return '8.8.8.8';
    case 'dns-fw':
    case 'gui':
      return gwOf(from);
    case 'notas':
      return inet ? WAN_IP : host('notas')!.ip;
    case 'pc-smb':
      return inet ? null : host('pc-aula')!.ip;
    default:
      return inet ? WAN_IP : host(PUB[d]!)!.ip;
  }
}
export const destOf = (id: Dest) => DESTS.find((d) => d.id === id)!;
export const SOURCES = ['pc-aula', 'pc-it', 'movil', 'web', 'mail', 'casa', 'atacante'];
/** ¿esta prueba llega a su sitio? */
export function probe(N: FwNet, from: string, d: Dest): Verdict | null {
  const h = host(from)!;
  const D = destOf(d);
  const ip = destIp(h, d);
  if (!ip || ip === h.ip) return null;
  return decide(N, h.ip, ip, D.p, D.port);
}
/** quién tiene que contestar en cada prueba */
export const WANT: Record<Dest, string> = { 'web-inet': 'sitio', 'dns-fw': 'fw', dns8: 'dns8', gui: 'fw', moodle: 'web', 'moodle-ssh': 'web', smtp: 'mail', notas: 'notas', 'pc-smb': 'pc-aula' };
/** ¿esta prueba llega, y contesta quien tiene que contestar? */
export const reach = (N: FwNet, from: string, d: Dest) => {
  const v = probe(N, from, d);
  return !!v && v.res === 'ok' && v.target === WANT[d];
};

/** un escaneo de puertos (nmap) contra una IP: abierto, cerrado o filtrado */
export const SCAN_PORTS = [21, 22, 25, 53, 80, 110, 443, 445, 993, 3306, 3389, 5432, 8080];
export function scan(N: FwNet, from: string, ip: string, ports = SCAN_PORTS) {
  const src = host(from)?.ip ?? from;
  return ports.map((port) => {
    const v = decide(N, src, ip, 'tcp', port);
    return { port, st: v.res === 'ok' ? 'open' : v.res === 'timeout' ? 'filtered' : 'closed', v };
  });
}

// ---------- texto ----------
const pfAddr = (C: Cfg, a: string): string => {
  if (a.startsWith('!')) return '! ' + pfAddr(C, a.slice(1));
  if (a === 'any') return 'any';
  if (a === 'fw') return '(self)';
  const m = a.match(/^(net|addr):(\w+)$/);
  if (m) {
    const i = ifc(m[2] as IfId);
    return m[1] === 'net' ? `${i.net}/${i.prefix}` : i.ip;
  }
  return C.aliases.some((z) => z.name === a) ? `<${a}>` : a;
};
export function pfRules(C: Cfg): string[] {
  const out: string[] = [];
  if (C.opt.blockPriv) out.push(`block in log quick on igb0 inet from <rfc1918> to any label "Block private networks from WAN"`);
  if (C.opt.blockBogon) out.push(`block in log quick on igb0 inet from <bogons> to any label "Block bogon networks from WAN"`);
  if (C.opt.antilock) out.push(`pass in quick on igb1 proto tcp from any to 10.34.10.1 port { 22 80 443 } keep state label "anti-lockout rule"`);
  for (const id of IF_IDS)
    C.rules[id].forEach((r, i) => {
      if (!r.on) return;
      const pr = r.proto === 'any' ? '' : r.proto === 'tcp/udp' ? ' proto { tcp udp }' : ` proto ${r.proto}`;
      const port = r.port ? ` port ${C.aliases.some((z) => z.name === r.port) ? `<${r.port}>` : r.port.replace('-', ':')}` : '';
      const act = r.act === 'reject' ? 'block return' : r.act;
      out.push(`${act} in${r.log ? ' log' : ''} quick on ${ifc(id).dev} inet${pr} from ${pfAddr(C, r.src)} to ${pfAddr(C, r.dst)}${port}${r.act === 'pass' ? ' keep state' : ''} label "${ruleLabel(id, i, r)}"`);
    });
  out.push(`block in${C.opt.logDefault ? ' log' : ''} all label "Default deny rule"`);
  out.push('pass out all keep state label "let out anything from firewall host itself"');
  return out;
}
export function pfStates(N: FwNet): string[] {
  return N.states.map((s) => {
    const fwd = s.odst ? ` (${s.odst}:${s.dport === 22 || s.dport === 443 || s.dport === 80 ? s.dport : s.dport})` : '';
    const pr = s.proto === 'icmp' ? `${s.src}:${s.sport}` : `${s.src}:${s.sport}`;
    return `all ${s.proto.padEnd(4)} ${s.dst}:${s.dport}${fwd} <- ${pr}       ${s.st}`;
  });
}
/** la regla, en una frase */
export function ruleSay(r: Rule) {
  const p = r.proto === 'any' ? 'todo' : r.proto === 'tcp/udp' ? 'TCP y UDP' : r.proto.toUpperCase();
  return `${ACT_ES[r.act][0].toUpperCase() + ACT_ES[r.act].slice(1)} ${p} de ${ADDR_NAME(r.src)} a ${ADDR_NAME(r.dst)}${r.port ? `, puerto ${r.port}` : ''}`;
}
export const RFC1918: Alias = { name: 'redes_privadas', type: 'network', items: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'], desc: 'Las tres redes privadas (RFC 1918)' };
export const hhmm = (t: number) => new Date(T0 + t * 1000).toISOString().slice(11, 19);
