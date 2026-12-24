// Motor del módulo 21: listas de control de acceso (ACL) en el router del campus, un Cisco IOS.
// Las ACL no tienen estado: miran cada paquete solo, la ida y la vuelta, en la interfaz y el sentido
// donde se aplican. Aquí está el router, sus equipos, las ACL y la consola IOS que las configura.

export type IfId = 'g0' | 'g1' | 'g2' | 'g3' | 'g4';
export interface Iface { id: IfId; name: string; long: string; label: string; ip: string; prefix: number }
export const IFS: Iface[] = [
  { id: 'g0', name: 'Gi0/0', long: 'GigabitEthernet0/0', label: 'AULAS', ip: '10.34.10.1', prefix: 24 },
  { id: 'g1', name: 'Gi0/1', long: 'GigabitEthernet0/1', label: 'PROFESORES', ip: '10.34.20.1', prefix: 24 },
  { id: 'g2', name: 'Gi0/2', long: 'GigabitEthernet0/2', label: 'SERVIDORES', ip: '10.34.30.1', prefix: 24 },
  { id: 'g3', name: 'Gi0/3', long: 'GigabitEthernet0/3', label: 'GESTIÓN', ip: '10.34.99.1', prefix: 24 },
  { id: 'g4', name: 'Gi0/4', long: 'GigabitEthernet0/4', label: 'AL FIREWALL', ip: '10.34.0.2', prefix: 30 },
];
export const IF_IDS = IFS.map((i) => i.id);
export const ifc = (id: IfId) => IFS.find((i) => i.id === id)!;

// ---------- direcciones ----------
export const N = (ip: string) => ip.split('.').reduce((a, x) => a * 256 + +x, 0) >>> 0;
export const D = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
export const isIp = (s: string) => /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(s) && s.split('.').every((x) => +x <= 255);
const maskN = (p: number) => (p ? (0xffffffff << (32 - p)) >>> 0 : 0);
export const sameNet = (a: string, b: string, p: number) => ((N(a) & maskN(p)) >>> 0) === ((N(b) & maskN(p)) >>> 0);
/** por qué interfaz del router se llega a esa IP: lo que no es del campus, por la del firewall */
export const ifOf = (ip: string): IfId => IFS.find((i) => sameNet(ip, i.ip, i.prefix))?.id ?? 'g4';
export const isR1 = (ip: string) => IFS.some((i) => i.ip === ip);

export interface Svc { p: 'tcp' | 'udp'; port: number; name: string }
export interface Host { id: string; name: string; short: string; ip: string; zone: IfId; kind: 'pc' | 'laptop' | 'server' | 'cloud'; svc: Svc[] }
const T = (port: number, name: string): Svc => ({ p: 'tcp', port, name });
const U = (port: number, name: string): Svc => ({ p: 'udp', port, name });
export const HOSTS: Host[] = [
  { id: 'aula1', name: 'PC del aula', short: 'aula', ip: '10.34.10.21', zone: 'g0', kind: 'pc', svc: [T(445, 'smb')] },
  { id: 'lab', name: 'PC del laboratorio', short: 'laboratorio', ip: '10.34.10.140', zone: 'g0', kind: 'pc', svc: [] },
  { id: 'profe', name: 'PC de un profesor', short: 'profesor', ip: '10.34.20.15', zone: 'g1', kind: 'laptop', svc: [] },
  { id: 'jefa', name: 'PC de la jefa de dpto.', short: 'jefa', ip: '10.34.20.5', zone: 'g1', kind: 'laptop', svc: [] },
  { id: 'notas', name: 'Servidor de notas', short: 'notas', ip: '10.34.30.10', zone: 'g2', kind: 'server', svc: [T(443, 'https'), T(22, 'ssh')] },
  { id: 'moodle', name: 'Moodle', short: 'moodle', ip: '10.34.30.20', zone: 'g2', kind: 'server', svc: [T(80, 'http'), T(443, 'https'), T(22, 'ssh')] },
  { id: 'dns', name: 'DNS del campus', short: 'dns', ip: '10.34.30.53', zone: 'g2', kind: 'server', svc: [U(53, 'domain'), T(53, 'domain')] },
  { id: 'admin', name: 'PC de informática', short: 'informática', ip: '10.34.99.10', zone: 'g3', kind: 'pc', svc: [T(22, 'ssh')] },
  { id: 'sitio', name: 'Una web de Internet', short: 'web', ip: '93.184.215.14', zone: 'g4', kind: 'cloud', svc: [T(80, 'http'), T(443, 'https')] },
  { id: 'dns8', name: 'DNS de Google', short: 'dns8', ip: '8.8.8.8', zone: 'g4', kind: 'cloud', svc: [U(53, 'domain'), T(53, 'domain')] },
];
export const host = (id: string) => HOSTS.find((h) => h.id === id);
export const hostByIp = (ip: string) => HOSTS.find((h) => h.ip === ip);
export const gwOf = (h: Host) => (h.zone === 'g4' ? ifc('g4').ip : ifc(h.zone).ip);

// ---------- ACL ----------
export interface Wild { ip: string; wc: string }
export const ANY: Wild = { ip: '0.0.0.0', wc: '255.255.255.255' };
export const HOSTW = (ip: string): Wild => ({ ip, wc: '0.0.0.0' });
export const W = (ip: string, wc: string): Wild => ({ ip, wc });
/** ¿esa IP cae dentro? Los bits a 0 de la wildcard tienen que coincidir; los bits a 1 dan igual */
export const wmatch = (w: Wild, ip: string) => ((N(ip) & ~N(w.wc)) >>> 0) === ((N(w.ip) & ~N(w.wc)) >>> 0);
/** IOS guarda la dirección con los bits «da igual» a cero: 10.34.10.5 0.0.0.255 queda 10.34.10.0 */
export const wnorm = (w: Wild): Wild => ({ ip: D((N(w.ip) & ~N(w.wc)) >>> 0), wc: w.wc });
export const isAny = (w: Wild) => w.wc === '255.255.255.255';
export const isHost = (w: Wild) => w.wc === '0.0.0.0';
/** cuántas direcciones abarca (2 elevado al número de unos) */
export const wcount = (wc: string) => 2 ** N(wc).toString(2).split('').filter((b) => b === '1').length;
/** ¿son contiguos los unos (al final)? entonces es una red normal */
export const wcontig = (wc: string) => { const x = N(wc); return ((x + 1) & x) === 0; };
export const wildOf = (prefix: number) => D(~maskN(prefix) >>> 0);
export const wsay = (w: Wild, std = false) => (isAny(w) ? 'any' : isHost(w) ? (std ? w.ip : `host ${w.ip}`) : `${w.ip} ${w.wc}`);

export type Act = 'permit' | 'deny';
export type AProto = 'ip' | 'tcp' | 'udp' | 'icmp';
export type Proto = 'tcp' | 'udp' | 'icmp';
export interface POp { op: 'eq' | 'neq' | 'gt' | 'lt' | 'range'; a: number; b?: number }
export interface Ace { seq: number; rem?: string; act: Act; proto: AProto; src: Wild; sp?: POp; dst: Wild; dp?: POp; est?: boolean; icmp?: IcmpT; log?: boolean; hits: number }
export type IcmpT = 'echo' | 'echo-reply' | 'unreachable';
export interface Acl { name: string; type: 'std' | 'ext'; aces: Ace[] }
export type Dir = 'in' | 'out';
export interface Cfg { acls: Acl[]; bind: Record<IfId, Record<Dir, string | null>>; vty: { acl: string | null; tin: ('ssh' | 'telnet')[] } }
export interface ALog { t: number; text: string }
export interface AclNet { v: 1; cfg: Cfg; mode: string; term: string; logs: ALog[]; t: number; eph: number }

export const clone = <X>(x: X): X => JSON.parse(JSON.stringify(x));
export const aclOf = (C: Cfg, name: string) => C.acls.find((a) => a.name === name);
export const numType = (name: string): 'std' | 'ext' | null => {
  if (!/^\d+$/.test(name)) return null;
  const n = +name;
  return (n >= 1 && n <= 99) || (n >= 1300 && n <= 1999) ? 'std' : (n >= 100 && n <= 199) || (n >= 2000 && n <= 2699) ? 'ext' : null;
};
const PORTN: Record<string, number> = { ftp: 21, ssh: 22, telnet: 23, smtp: 25, domain: 53, www: 80, http: 80, pop3: 110, ntp: 123, snmp: 161, https: 443, syslog: 514 };
const PNAME: Record<number, string> = { 21: 'ftp', 22: '22', 23: 'telnet', 25: 'smtp', 53: 'domain', 80: 'www', 443: '443' };
const pmatch = (o: POp | undefined, port: number) => {
  if (!o) return true;
  if (o.op === 'eq') return port === o.a;
  if (o.op === 'neq') return port !== o.a;
  if (o.op === 'gt') return port > o.a;
  if (o.op === 'lt') return port < o.a;
  return port >= o.a && port <= (o.b ?? o.a);
};
const psay = (o?: POp) => (!o ? '' : o.op === 'range' ? ` range ${PNAME[o.a] ?? o.a} ${PNAME[o.b!] ?? o.b}` : ` ${o.op} ${PNAME[o.a] ?? o.a}`);

/** la línea como se escribe en la configuración: «deny tcp 10.34.10.0 0.0.0.255 host 10.34.30.10 eq 22» */
export function aceCmd(type: Acl['type'], a: Ace) {
  if (a.rem !== undefined) return `remark ${a.rem}`;
  if (type === 'std') return `${a.act} ${wsay(a.src, true)}${a.log ? ' log' : ''}`;
  return `${a.act} ${a.proto} ${wsay(a.src)}${psay(a.sp)} ${wsay(a.dst)}${psay(a.dp)}${a.est ? ' established' : ''}${a.icmp ? ' ' + a.icmp : ''}${a.log ? ' log' : ''}`;
}
/** como sale en show access-lists */
export function aceShow(type: Acl['type'], a: Ace) {
  if (a.rem !== undefined) return `${a.seq} remark ${a.rem}`;
  const m = a.hits ? ` (${a.hits} match${a.hits > 1 ? 'es' : ''})` : '';
  if (type === 'std') return `${a.seq} ${a.act.padEnd(6)} ${isAny(a.src) ? 'any' : isHost(a.src) ? a.src.ip : `${a.src.ip}, wildcard bits ${a.src.wc}`}${a.log ? ' log' : ''}${m}`;
  return `${a.seq} ${aceCmd(type, a)}${m}`;
}
/** en castellano, para las pistas y las fichas */
export function aceSay(type: Acl['type'], a: Ace) {
  if (a.rem !== undefined) return `comentario: ${a.rem}`;
  const who = (w: Wild) => (isAny(w) ? 'cualquiera' : isHost(w) ? w.ip : `${w.ip} (wildcard ${w.wc})`);
  const v = a.act === 'permit' ? 'deja pasar' : 'tira';
  if (type === 'std') return `${v} lo que venga de ${who(a.src)}`;
  const pr = a.proto === 'ip' ? 'todo' : a.proto.toUpperCase();
  return `${v} ${pr} de ${who(a.src)} a ${who(a.dst)}${a.dp ? `, puerto ${psay(a.dp).trim()}` : ''}${a.est ? ', solo respuestas (established)' : ''}${a.icmp ? `, ${a.icmp}` : ''}`;
}

// ---------- el camino de un paquete ----------
export interface Pkt { src: string; dst: string; proto: Proto; sp: number; dp: number; ack: boolean; icmp?: IcmpT }
export interface Check { at: IfId | 'vty'; dir: Dir; acl: string | null; /** línea que decide; -1 deny implícito, -2 ACL vacía o que no existe, -3 sin ACL */ idx: number; act: Act; leg: 'ida' | 'vuelta' }
export interface Verdict { res: 'ok' | 'refused' | 'prohibited' | 'timeout'; src: string; dst: string; proto: Proto; port: number; target: string | null; checks: Check[]; drop: Check | null; local: boolean; why: string }

function aceMatch(type: Acl['type'], a: Ace, p: Pkt) {
  if (a.rem !== undefined) return false;
  if (type === 'std') return wmatch(a.src, p.src);
  if (a.proto !== 'ip' && a.proto !== p.proto) return false;
  if (!wmatch(a.src, p.src) || !wmatch(a.dst, p.dst)) return false;
  if (p.proto !== 'icmp' && (!pmatch(a.sp, p.sp) || !pmatch(a.dp, p.dp))) return false;
  if (p.proto === 'icmp' && (a.sp || a.dp)) return false;
  if (a.est && !(p.proto === 'tcp' && p.ack)) return false;
  if (a.icmp && !(p.proto === 'icmp' && p.icmp === a.icmp)) return false;
  return true;
}
const live = (A: Acl | undefined) => !!A && A.aces.some((a) => a.rem === undefined);
export function evalAcl(Nn: AclNet, name: string, p: Pkt, dry: boolean): { idx: number; act: Act } {
  const A = aclOf(Nn.cfg, name);
  if (!live(A)) return { idx: -2, act: 'permit' };
  const i = A!.aces.findIndex((a) => aceMatch(A!.type, a, p));
  if (i < 0) return { idx: -1, act: 'deny' };
  const a = A!.aces[i];
  if (!dry) {
    a.hits++;
    if (a.log) Nn.logs.push({ t: Nn.t, text: `%SEC-6-IPACCESSLOG${p.proto === 'icmp' ? 'DP' : 'P'}: list ${name} ${a.act === 'permit' ? 'permitted' : 'denied'} ${p.proto} ${p.src}${p.proto === 'icmp' ? '' : `(${p.sp})`} -> ${p.dst}${p.proto === 'icmp' ? ' (8/0)' : `(${p.dp})`}, 1 packet` });
  }
  return { idx: i, act: a.act };
}
/** los filtros por los que pasa un paquete al cruzar el router; devuelve el que lo tira, si hay */
function cross(Nn: AclNet, p: Pkt, leg: Check['leg'], dry: boolean, out: Check[]): Check | null {
  const ing = ifOf(p.src);
  const toR = isR1(p.dst);
  const eg = toR ? null : ifOf(p.dst);
  if (!toR && eg === ing) return null;
  const one = (at: IfId, dir: Dir) => {
    const name = Nn.cfg.bind[at][dir];
    const c: Check = name ? { at, dir, acl: name, leg, ...evalAcl(Nn, name, p, dry) } : { at, dir, acl: null, idx: -3, act: 'permit', leg };
    out.push(c);
    return c.act === 'deny' ? c : null;
  };
  return one(ing, 'in') ?? (eg ? one(eg, 'out') : null);
}

const where = (c: Check) => (c.at === 'vty' ? 'las líneas VTY (access-class)' : `${ifc(c.at).name} ${c.dir === 'in' ? 'de entrada' : 'de salida'}`);
export function checkSay(Nn: AclNet, c: Check) {
  if (c.idx === -3) return `${ifc(c.at as IfId).name} ${c.dir}: sin ACL`;
  const A = aclOf(Nn.cfg, c.acl!);
  if (c.idx === -2) return `${c.at === 'vty' ? 'VTY' : ifc(c.at).name} ${c.dir}: la ACL ${c.acl} ${A ? 'está vacía' : 'no existe'}, deja pasar todo`;
  if (c.idx === -1) return `${c.at === 'vty' ? 'VTY' : ifc(c.at).name} ${c.dir}, ACL ${c.acl}: deny implícito del final`;
  const a = A!.aces[c.idx];
  return `${c.at === 'vty' ? 'VTY' : ifc(c.at).name} ${c.dir}, ACL ${c.acl}, ${a.seq}: ${aceCmd(A!.type, a)}`;
}
const PR = (p: Proto, port: number) => (p === 'icmp' ? 'ping' : `${p.toUpperCase()} ${port}`);

export function decide(Nn: AclNet, src: string, dst: string, proto: Proto, port: number, dry = true): Verdict {
  const eph = dry ? 50000 : (Nn.eph = Nn.eph >= 60999 ? 49152 : Nn.eph + 1);
  const p1: Pkt = proto === 'icmp' ? { src, dst, proto, sp: 0, dp: 0, ack: false, icmp: 'echo' } : { src, dst, proto, sp: eph, dp: port, ack: false };
  const checks: Check[] = [];
  const toR = isR1(dst);
  const local = !toR && ifOf(src) === ifOf(dst);
  const V = (res: Verdict['res'], target: string | null, drop: Check | null, why: string): Verdict => ({ res, src, dst, proto, port, target, checks, drop, local, why });
  const d1 = cross(Nn, p1, 'ida', dry, checks);
  if (d1) {
    const s = checkSay(Nn, d1);
    return V('prohibited', null, d1, `A la ida lo tira ${where(d1)}: ${d1.idx === -1 ? `ninguna línea de la ACL ${d1.acl} coincide, así que se aplica el <b>deny implícito</b> del final` : `coincide con <code>${s.split(': ').slice(1).join(': ')}</code>`}. El router avisa con un ICMP «administratively prohibited».`);
  }
  if (toR) {
    if (proto === 'icmp') return V('ok', 'r1', null, 'El router contesta al ping. Lo que genera el propio router no pasa por las ACL de salida.');
    if (proto === 'tcp' && (port === 22 || port === 23)) {
      const want = port === 22 ? 'ssh' : 'telnet';
      if (!Nn.cfg.vty.tin.includes(want)) return V('refused', 'r1', null, `Las líneas VTY no aceptan ${want} (<code>transport input ${Nn.cfg.vty.tin.join(' ') || 'none'}</code>): conexión rechazada.`);
      if (Nn.cfg.vty.acl) {
        const r = evalAcl(Nn, Nn.cfg.vty.acl, p1, dry);
        const c: Check = { at: 'vty', dir: 'in', acl: Nn.cfg.vty.acl, leg: 'ida', ...r };
        checks.push(c);
        if (r.act === 'deny') return V('refused', 'r1', c, `El router corta la conexión: la <code>access-class ${Nn.cfg.vty.acl}</code> de las líneas VTY no deja entrar a ${src}${r.idx === -1 ? ' (deny implícito)' : ''}.`);
      }
      return V('ok', 'r1', null, `${want === 'telnet' ? 'Entra por telnet: usuario y contraseña viajan <b>sin cifrar</b>.' : 'Entra por SSH a la consola del router.'}${Nn.cfg.vty.acl ? '' : ' Ninguna access-class lo limita: puede intentarlo cualquiera.'}`);
    }
    return V('refused', 'r1', null, `El router no tiene nada escuchando en ${PR(proto, port)}.`);
  }
  const h = hostByIp(dst);
  if (!h) return V('timeout', null, null, `Nadie tiene la IP ${dst}: no contesta nadie.`);
  let res: Verdict['res'] = 'ok';
  let p2: Pkt;
  if (proto === 'icmp') p2 = { src: dst, dst: src, proto, sp: 0, dp: 0, ack: false, icmp: 'echo-reply' };
  else if (h.svc.some((s) => s.p === proto && s.port === port)) p2 = { src: dst, dst: src, proto, sp: port, dp: eph, ack: true };
  else {
    res = 'refused';
    p2 = proto === 'tcp' ? { src: dst, dst: src, proto, sp: port, dp: eph, ack: true } : { src: dst, dst: src, proto: 'icmp', sp: 0, dp: 0, ack: false, icmp: 'unreachable' };
  }
  const d2 = cross(Nn, p2, 'vuelta', dry, checks);
  if (d2)
    return V('timeout', h.id, d2, `La ida pasa y ${h.name} contesta, pero <b>la respuesta</b> no vuelve: la tira ${where(d2)} (${d2.idx === -1 ? 'deny implícito' : `línea ${aclOf(Nn.cfg, d2.acl!)!.aces[d2.idx].seq}`}). Las ACL no recuerdan nada: la vuelta es otro paquete y también tiene que estar permitida.`);
  if (local) return V(res, h.id, null, `Está en la misma red: va directo por el switch y <b>no pasa por el router</b>. Ninguna ACL lo ve.`);
  const via = checks.filter((c) => c.acl).length;
  if (res === 'refused') return V(res, h.id, null, `Las ACL lo dejan pasar, pero ${h.name} no tiene nada en ${PR(proto, port)}: contesta que no.`);
  return V('ok', h.id, null, via ? `Pasa por ${via} ${via > 1 ? 'filtros' : 'filtro'}, ida y vuelta, y ${h.name} contesta.` : `Ninguna ACL en el camino: pasa y ${h.name} contesta.`);
}

// ---------- pruebas de la matriz y de la consola ----------
export type Dest = 'moodle' | 'notas-web' | 'notas-ssh' | 'ping-notas' | 'dns' | 'web-inet' | 'dns8' | 'r1-ssh' | 'r1-telnet' | 'pc-smb';
export const DESTS: { id: Dest; label: string; short: string; p: Proto; port: number; to: string }[] = [
  { id: 'moodle', label: 'Moodle (443)', short: 'Moodle 443', p: 'tcp', port: 443, to: 'moodle' },
  { id: 'notas-web', label: 'Notas, la web (443)', short: 'Notas 443', p: 'tcp', port: 443, to: 'notas' },
  { id: 'notas-ssh', label: 'Notas por SSH (22)', short: 'Notas SSH', p: 'tcp', port: 22, to: 'notas' },
  { id: 'ping-notas', label: 'Ping al servidor de notas', short: 'Ping notas', p: 'icmp', port: 0, to: 'notas' },
  { id: 'dns', label: 'DNS del campus (53/udp)', short: 'DNS campus', p: 'udp', port: 53, to: 'dns' },
  { id: 'web-inet', label: 'Una web de Internet (443)', short: 'Internet 443', p: 'tcp', port: 443, to: 'sitio' },
  { id: 'dns8', label: 'DNS de Google (53/udp)', short: '8.8.8.8', p: 'udp', port: 53, to: 'dns8' },
  { id: 'r1-ssh', label: 'El router por SSH (22)', short: 'R1 SSH', p: 'tcp', port: 22, to: 'r1' },
  { id: 'r1-telnet', label: 'El router por telnet (23)', short: 'R1 telnet', p: 'tcp', port: 23, to: 'r1' },
  { id: 'pc-smb', label: 'Carpetas del PC del aula (445)', short: 'PC aula 445', p: 'tcp', port: 445, to: 'aula1' },
];
export const destOf = (d: Dest) => DESTS.find((x) => x.id === d)!;
export const SOURCES = ['aula1', 'lab', 'profe', 'jefa', 'admin', 'moodle'];
export function destIp(from: string, d: Dest): string | null {
  const x = destOf(d);
  const h = host(from)!;
  const ip = x.to === 'r1' ? gwOf(h) : host(x.to)!.ip;
  return ip === h.ip ? null : ip;
}
export const probe = (Nn: AclNet, from: string, d: Dest) => {
  const ip = destIp(from, d);
  return ip ? decide(Nn, host(from)!.ip, ip, destOf(d).p, destOf(d).port) : null;
};
export const reach = (Nn: AclNet, from: string, d: Dest) => {
  const v = probe(Nn, from, d);
  return !!v && v.res === 'ok' && v.target === destOf(d).to;
};
/** la prueba de verdad: suma contadores y deja registro */
export function send(Nn: AclNet, from: string, dst: string, proto: Proto, port: number) {
  Nn.t += 7;
  return decide(Nn, host(from)?.ip ?? from, dst, proto, port, false);
}

// ---------- lo que enseña el router ----------
export const sortAces = (A: Acl) => A.aces.sort((a, b) => a.seq - b.seq);
export function showAcls(C: Cfg, name?: string) {
  const out: string[] = [];
  for (const A of C.acls) {
    if (name && A.name !== name) continue;
    out.push(`${A.type === 'std' ? 'Standard' : 'Extended'} IP access list ${A.name}`);
    for (const a of A.aces) out.push('    ' + aceShow(A.type, a));
  }
  return out;
}
export function runCfg(C: Cfg) {
  const L: string[] = ['hostname R1', '!'];
  for (const i of IFS) {
    L.push(`interface ${i.long}`, ` ip address ${i.ip} ${D(maskN(i.prefix))}`);
    if (C.bind[i.id].in) L.push(` ip access-group ${C.bind[i.id].in} in`);
    if (C.bind[i.id].out) L.push(` ip access-group ${C.bind[i.id].out} out`);
    L.push('!');
  }
  for (const A of C.acls) {
    if (numType(A.name)) for (const a of A.aces) L.push(`access-list ${A.name} ${aceCmd(A.type, a)}`);
    else {
      L.push(`ip access-list ${A.type === 'std' ? 'standard' : 'extended'} ${A.name}`);
      for (const a of A.aces) L.push(` ${aceCmd(A.type, a)}`);
    }
    L.push('!');
  }
  L.push('line vty 0 4');
  if (C.vty.acl) L.push(` access-class ${C.vty.acl} in`);
  L.push(' login local', ` transport input ${C.vty.tin.join(' ') || 'none'}`, '!', 'end');
  return L;
}
/** dónde se usa una ACL */
export function usedAt(C: Cfg, name: string) {
  const r: string[] = [];
  for (const i of IFS) for (const d of ['in', 'out'] as Dir[]) if (C.bind[i.id][d] === name) r.push(`${i.name} ${d}`);
  if (C.vty.acl === name) r.push('VTY');
  return r;
}

// ---------- la consola IOS ----------
export type Tone = 'err' | 'mute' | 'ok' | 'val' | 'key';
export type OLine = [string, Tone?][];
export interface IosOut { out: OLine[]; mode: string; ev: string[]; ok: boolean }
export function promptOf(mode: string, C: Cfg) {
  if (mode === 'exec') return 'R1#';
  if (mode === 'config') return 'R1(config)#';
  if (mode.startsWith('if:')) return 'R1(config-if)#';
  if (mode === 'line') return 'R1(config-line)#';
  const A = aclOf(C, mode.slice(5));
  return `R1(config-${A?.type === 'std' ? 'std' : 'ext'}-nacl)#`;
}
const is = (tok: string | undefined, word: string, min = 2) => !!tok && tok.length >= Math.min(min, word.length) && word.startsWith(tok.toLowerCase());
export function ifParse(s: string): IfId | null {
  const m = s.replace(/\s+/g, '').toLowerCase().match(/^g(?:i(?:g(?:a(?:b(?:i(?:t(?:e(?:t(?:h(?:e(?:r(?:n(?:e(?:t)?)?)?)?)?)?)?)?)?)?)?)?)?)?0\/([0-4])$/);
  return m ? (('g' + m[1]) as IfId) : null;
}
interface Tok { t: string; at: number }
function toks(line: string): Tok[] {
  const r: Tok[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) r.push({ t: m[0], at: m.index });
  return r;
}
class Bad extends Error { constructor(public at: number, public hint: string) { super(hint); } }
function parseWild(ts: Tok[], i: number, std: boolean): [Wild, number] {
  const t = ts[i];
  if (!t) throw new Bad(-1, std ? 'Falta el origen: any, host IP, o IP y wildcard.' : 'Falta una dirección: any, host IP, o IP y wildcard.');
  if (is(t.t, 'any', 2)) return [ANY, i + 1];
  if (is(t.t, 'host', 2)) {
    const ip = ts[i + 1];
    if (!ip || !isIp(ip.t)) throw new Bad(ip?.at ?? -1, 'Después de host va una IP.');
    return [HOSTW(ip.t), i + 2];
  }
  if (!isIp(t.t)) throw new Bad(t.at, 'Aquí va any, host IP, o una IP con su wildcard.');
  const w = ts[i + 1];
  if (w && isIp(w.t)) return [wnorm(W(t.t, w.t)), i + 2];
  if (std) return [HOSTW(t.t), i + 1];
  throw new Bad(w?.at ?? -1, `Después de ${t.t} va la wildcard (por ejemplo 0.0.0.255). Para un solo equipo: host ${t.t}.`);
}
function parsePort(ts: Tok[], i: number): [POp | undefined, number] {
  const op = ts[i]?.t.toLowerCase();
  if (!op || !['eq', 'neq', 'gt', 'lt', 'range'].includes(op)) return [undefined, i];
  const num = (t?: Tok) => {
    if (!t) throw new Bad(-1, 'Falta el puerto.');
    const n = /^\d+$/.test(t.t) ? +t.t : PORTN[t.t.toLowerCase()];
    if (!(n > 0 && n < 65536)) throw new Bad(t.at, `«${t.t}» no es un puerto (un número de 1 a 65535, o www, domain, telnet…).`);
    return n;
  };
  if (op === 'range') return [{ op: 'range', a: num(ts[i + 1]), b: num(ts[i + 2]) }, i + 3];
  return [{ op: op as POp['op'], a: num(ts[i + 1]) }, i + 2];
}
/** «permit tcp any host 10.34.30.10 eq 443 log» → una línea de ACL */
export function parseAce(type: Acl['type'], ts: Tok[], i0: number): Omit<Ace, 'seq' | 'hits'> {
  const act = ts[i0].t.toLowerCase() as Act;
  let i = i0 + 1;
  if (type === 'std') {
    const [src, j] = parseWild(ts, i, true);
    i = j;
    let log = false;
    if (is(ts[i]?.t, 'log', 3)) (log = true), i++;
    if (ts[i]) throw new Bad(ts[i].at, 'Una ACL estándar solo mira el origen: no lleva destino ni puertos. Para eso, una extendida (100-199 o ip access-list extended).');
    return { act, proto: 'ip', src, dst: ANY, log };
  }
  const pt = ts[i]?.t.toLowerCase();
  if (!pt || !['ip', 'tcp', 'udp', 'icmp'].includes(pt)) throw new Bad(ts[i]?.at ?? -1, 'Después de permit o deny va el protocolo: ip, tcp, udp o icmp.');
  const proto = pt as AProto;
  i++;
  const ports = proto === 'tcp' || proto === 'udp';
  const [src, a] = parseWild(ts, i, false);
  i = a;
  let sp: POp | undefined, dp: POp | undefined;
  if (ports) [sp, i] = parsePort(ts, i);
  else if (['eq', 'neq', 'gt', 'lt', 'range'].includes(ts[i]?.t.toLowerCase())) throw new Bad(ts[i].at, 'Los puertos solo existen en tcp y udp.');
  const [dst, b] = parseWild(ts, i, false);
  i = b;
  if (ports) [dp, i] = parsePort(ts, i);
  else if (['eq', 'neq', 'gt', 'lt', 'range'].includes(ts[i]?.t.toLowerCase())) throw new Bad(ts[i].at, 'Los puertos solo existen en tcp y udp.');
  const r: Omit<Ace, 'seq' | 'hits'> = { act, proto, src, dst, sp, dp };
  for (; i < ts.length; i++) {
    const t = ts[i].t.toLowerCase();
    if (is(t, 'established', 3) && proto === 'tcp') r.est = true;
    else if (proto === 'icmp' && (t === 'echo' || t === 'echo-reply' || is(t, 'unreachable', 3))) r.icmp = t === 'echo' || t === 'echo-reply' ? t : 'unreachable';
    else if (is(t, 'log', 3)) r.log = true;
    else throw new Bad(ts[i].at, is(t, 'established', 3) ? 'established solo existe en tcp.' : `No sé qué es «${ts[i].t}» aquí.`);
  }
  if (!sp) delete r.sp;
  if (!dp) delete r.dp;
  return r;
}
function addAce(A: Acl, x: Omit<Ace, 'seq' | 'hits'>, seq?: number) {
  const last = A.aces.at(-1)?.seq ?? 0;
  const s = seq ?? last + 10;
  if (A.aces.some((a) => a.seq === s)) throw new Bad(-2, `% Duplicate sequence number`);
  A.aces.push({ ...x, seq: s, hits: 0 });
  sortAces(A);
  return s;
}

/** ejecuta una línea en la consola del router desde el modo dado */
export function ios(Nn: AclNet, line: string, mode: string): IosOut {
  const C = Nn.cfg;
  const ts = toks(line);
  const ev: string[] = [];
  const o = (out: OLine[], m = mode, ok = true): IosOut => ({ out, mode: m, ev, ok });
  const txt = (s: string, k?: Tone): OLine => [[s, k]];
  const fail = (at: number, hint: string) => {
    ev.push('cli-err');
    if (at === -2) return o([txt(hint, 'err')], mode, false);
    const caret = at >= 0 ? ' '.repeat(promptOf(mode, C).length + 1 + at) + '^' : '';
    return o([...(caret ? [txt(caret, 'err')] : []), txt(at >= 0 ? "% Invalid input detected at '^' marker." : '% Incomplete command.', 'err'), txt(hint, 'mute')], mode, false);
  };
  if (!ts.length) return o([]);
  const w0 = ts[0].t.toLowerCase();
  try {
    // ---- válidas en cualquier modo ----
    if (w0 === 'end' || w0 === '\u001a') return o([], 'exec');
    if (mode !== 'exec' && w0 === 'do') return ios(Nn, line.slice(ts[1]?.at ?? line.length), 'exec');
    if (w0 === '?' || w0 === 'help') return o(helpOf(mode));
    if (mode === 'exec') return exec();
    if (w0 === 'exit') return o([], mode === 'config' ? 'exec' : 'config');
    if (mode.startsWith('nacl:')) {
      const r = nacl(mode.slice(5));
      if (r) return r;
    }
    if (mode.startsWith('if:')) {
      const r = iface(mode.slice(3) as IfId);
      if (r) return r;
    }
    if (mode === 'line') {
      const r = lineMode();
      if (r) return r;
    }
    return config();
  } catch (e) {
    if (e instanceof Bad) return fail(e.at, e.hint);
    throw e;
  }

  function exec(): IosOut {
    const t1 = ts[1]?.t;
    if (is(w0, 'show', 2)) {
      if (is(t1, 'access-lists', 2) || (is(t1, 'ip', 2) && is(ts[2]?.t, 'access-lists', 2))) {
        const nm = ts[is(t1, 'ip', 2) ? 3 : 2]?.t;
        ev.push('show-acl');
        const l = showAcls(C, nm);
        return o(l.length ? l.map((x) => (x.startsWith(' ') ? txt(x, / deny /.test(x) ? 'err' : / permit /.test(x) ? 'ok' : 'mute') : txt(x, 'key'))) : [txt(nm ? `(no hay ninguna ACL ${nm})` : '(no hay ninguna ACL)', 'mute')]);
      }
      if (is(t1, 'running-config', 3)) {
        ev.push('show-run');
        return o(runCfg(C).map((x) => txt(x, /access/.test(x) ? 'val' : undefined)));
      }
      if (is(t1, 'ip', 2) && is(ts[2]?.t, 'interface', 2)) {
        ev.push('show-ipint');
        if (is(ts[3]?.t, 'brief', 1)) return o([txt('Interface              IP-Address      OK? Method Status                Protocol', 'mute'), ...IFS.map((i) => txt(`${i.long.padEnd(23)}${i.ip.padEnd(16)}YES manual up                    up`))]);
        const id = ts[3] ? ifParse(ts.slice(3).map((x) => x.t).join('')) : null;
        const list = id ? [ifc(id)] : IFS;
        return o(list.flatMap((i) => [txt(`${i.long} is up, line protocol is up`, 'key'), txt(`  Internet address is ${i.ip}/${i.prefix}`), txt(`  Outgoing access list is ${C.bind[i.id].out ?? 'not set'}`, C.bind[i.id].out ? 'val' : 'mute'), txt(`  Inbound  access list is ${C.bind[i.id].in ?? 'not set'}`, C.bind[i.id].in ? 'val' : 'mute')]));
      }
      if (is(t1, 'logging', 3)) {
        ev.push('show-log');
        const l = Nn.logs.slice(-14);
        return o(l.length ? l.map((x) => txt(x.text, /denied/.test(x.text) ? 'err' : 'ok')) : [txt('(nada: solo se registran las líneas que llevan log)', 'mute')]);
      }
      if (is(t1, 'line', 2) || is(t1, 'users', 2)) return o([txt(`line vty 0 4: access-class ${C.vty.acl ?? 'no puesta'}, transport input ${C.vty.tin.join(' ') || 'none'}`)]);
      throw new Bad(ts[1]?.at ?? -1, 'Prueba: show access-lists, show running-config, show ip interface, show logging.');
    }
    if (is(w0, 'configure', 4) || w0 === 'conf') {
      ev.push('conf');
      return o([txt('Enter configuration commands, one per line.  End with CNTL/Z.', 'mute')], 'config');
    }
    if (is(w0, 'clear', 3) && is(t1, 'access-list', 3) && is(ts[2]?.t, 'counters', 3)) {
      const nm = ts[3]?.t;
      for (const A of C.acls) if (!nm || A.name === nm) for (const a of A.aces) a.hits = 0;
      ev.push('clear-counters');
      return o([]);
    }
    if (is(w0, 'write', 2) || (is(w0, 'copy', 2) && is(t1, 'running-config', 3))) {
      ev.push('save');
      return o([txt('Building configuration...'), txt('[OK]', 'ok')]);
    }
    if (w0 === 'enable' || w0 === 'en') return o([]);
    if (w0 === 'exit' || w0 === 'disable') return o([txt('(sigues en la consola: aquí no hace falta salir)', 'mute')]);
    if (w0 === 'ping') return o([txt('(para probar, mejor desde un equipo: cambia de terminal arriba)', 'mute')]);
    if (/^(access-list|ip|interface|int|line|no)$/.test(w0)) throw new Bad(ts[0].at, 'Eso se escribe en modo configuración: primero configure terminal (conf t).');
    throw new Bad(ts[0].at, 'Escribe ? para ver las órdenes.');
  }

  function config(): IosOut {
    const neg = w0 === 'no';
    const k = neg ? 1 : 0;
    const a0 = ts[k]?.t;
    if (is(a0, 'access-list', 3)) {
      const nm = ts[k + 1]?.t;
      if (!nm) throw new Bad(-1, 'Falta el número de la ACL.');
      const ty = numType(nm);
      if (!ty) throw new Bad(ts[k + 1].at, 'Las numeradas: 1-99 estándar, 100-199 extendidas. Para ponerle nombre: ip access-list extended NOMBRE.');
      if (neg) {
        C.acls = C.acls.filter((a) => a.name !== nm);
        ev.push('acl-del', `acl-del-${nm}`);
        return o([]);
      }
      let A = aclOf(C, nm);
      const verb = ts[k + 2]?.t.toLowerCase();
      if (verb !== 'permit' && verb !== 'deny' && verb !== 'remark') throw new Bad(ts[k + 2]?.at ?? -1, 'Después del número: permit, deny o remark.');
      if (A && A.type !== ty) throw new Bad(-2, `% ${nm} ya es una ACL con nombre de otro tipo`);
      const x: Omit<Ace, 'seq' | 'hits'> = verb === 'remark' ? { rem: line.slice(ts[k + 3]?.at ?? line.length).trim(), act: 'permit', proto: 'ip', src: ANY, dst: ANY } : parseAce(ty, ts, k + 2);
      if (!A) C.acls.push((A = { name: nm, type: ty, aces: [] })), ev.push('acl-new', `acl-new-${nm}`);
      addAce(A, x);
      if (verb === 'remark') {
        ev.push(`remark-${nm}`);
        return o([]);
      }
      ev.push(`ace-add-${nm}`, `ace-add-${nm}-${x.act}`);
      return o([]);
    }
    if (is(a0, 'ip', 2) && is(ts[k + 1]?.t, 'access-list', 3)) {
      const kind = ts[k + 2]?.t;
      const ty = is(kind, 'standard', 3) ? 'std' : is(kind, 'extended', 3) ? 'ext' : null;
      if (!ty) throw new Bad(ts[k + 2]?.at ?? -1, 'ip access-list standard NOMBRE, o ip access-list extended NOMBRE.');
      const nm = ts[k + 3]?.t;
      if (!nm) throw new Bad(-1, 'Falta el nombre (o el número) de la ACL.');
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(nm)) throw new Bad(ts[k + 3].at, 'El nombre: letras, números, - y _, sin espacios.');
      if (numType(nm) && numType(nm) !== ty) throw new Bad(ts[k + 3].at, `El ${nm} es de las ${numType(nm) === 'std' ? 'estándar' : 'extendidas'}.`);
      const A = aclOf(C, nm);
      if (neg) {
        C.acls = C.acls.filter((a) => a.name !== nm);
        ev.push('acl-del', `acl-del-${nm}`);
        return o([]);
      }
      if (A && A.type !== ty) throw new Bad(-2, `% A named ${A.type === 'std' ? 'standard' : 'extended'} IP access list with this name already exists`);
      if (!A) C.acls.push({ name: nm, type: ty, aces: [] }), ev.push('acl-new', `acl-new-${nm}`);
      return o([], 'nacl:' + nm);
    }
    if (is(a0, 'interface', 3)) {
      const id = ifParse(ts.slice(k + 1).map((x) => x.t).join(''));
      if (!id) throw new Bad(ts[k + 1]?.at ?? -1, 'Las interfaces: g0/0 (aulas), g0/1 (profesores), g0/2 (servidores), g0/3 (gestión), g0/4 (al firewall).');
      ev.push('if-' + id);
      return o([], 'if:' + id);
    }
    if (is(a0, 'line', 2)) {
      if (!is(ts[k + 1]?.t, 'vty', 1)) throw new Bad(ts[k + 1]?.at ?? -1, 'Aquí solo hay líneas de acceso remoto: line vty 0 4.');
      ev.push('line-vty');
      return o([], 'line');
    }
    if (is(a0, 'hostname', 3)) return o([txt('(en este laboratorio el router se queda como R1)', 'mute')]);
    throw new Bad(ts[0].at, mode === 'config' ? 'En configuración: access-list, ip access-list, interface, line vty, end.' : 'Escribe ? para ver lo que se puede hacer aquí.');
  }

  function nacl(nm: string): IosOut | null {
    const A = aclOf(C, nm);
    if (!A) return o([txt('(esa ACL ya no existe)', 'mute')], 'config');
    let i = 0;
    let seq: number | undefined;
    const neg = w0 === 'no';
    if (neg && /^\d+$/.test(ts[1]?.t ?? '')) {
      const s = +ts[1].t;
      const n = A.aces.length;
      A.aces = A.aces.filter((a) => a.seq !== s);
      if (A.aces.length === n) throw new Bad(-2, `% (no hay ninguna línea ${s} en la ACL ${nm})`);
      ev.push(`ace-del-${nm}`, 'ace-del');
      return o([]);
    }
    if (neg) i = 1;
    if (/^\d+$/.test(ts[i]?.t ?? '')) (seq = +ts[i].t), i++;
    const verb = ts[i]?.t.toLowerCase();
    if (verb === 'remark') {
      if (neg) return o([]);
      addAce(A, { rem: line.slice(ts[i + 1]?.at ?? line.length).trim(), act: 'permit', proto: 'ip', src: ANY, dst: ANY }, seq);
      ev.push(`remark-${nm}`);
      return o([]);
    }
    if (verb !== 'permit' && verb !== 'deny') return null;
    const x = parseAce(A.type, ts, i);
    if (neg) {
      const cmd = aceCmd(A.type, { ...x, seq: 0, hits: 0 });
      const n = A.aces.length;
      A.aces = A.aces.filter((a) => aceCmd(A.type, a) !== cmd);
      if (A.aces.length === n) throw new Bad(-2, '% (no hay ninguna línea así)');
      ev.push(`ace-del-${nm}`, 'ace-del');
      return o([]);
    }
    const s = addAce(A, x, seq);
    ev.push(`ace-add-${nm}`, `ace-add-${nm}-${x.act}`);
    if (seq !== undefined && A.aces.at(-1)!.seq !== s) ev.push(`ace-ins-${nm}`);
    return o([]);
  }

  function iface(id: IfId): IosOut | null {
    const neg = w0 === 'no';
    const k = neg ? 1 : 0;
    if (is(ts[k]?.t, 'ip', 2) && is(ts[k + 1]?.t, 'access-group', 3)) {
      const last = ts.at(-1)!.t.toLowerCase();
      if (last !== 'in' && last !== 'out') throw new Bad(ts.at(-1)!.at, 'Al final va el sentido: in (lo que entra en el router por aquí) u out (lo que sale por aquí).');
      const nm = ts.length - k === 4 ? ts[k + 2].t : null;
      if (neg) {
        C.bind[id][last] = null;
        ev.push(`unbind-${id}-${last}`, 'unbind');
        return o([]);
      }
      if (!nm) throw new Bad(-1, 'ip access-group NOMBRE in|out');
      C.bind[id][last] = nm;
      ev.push(`bind-${id}-${last}`, `bind-${id}-${last}-${nm}`, 'bind');
      return o(aclOf(C, nm) ? [] : [txt(`(la ACL ${nm} no existe: hasta que la crees, no filtra nada)`, 'mute')]);
    }
    if (is(ts[k]?.t, 'ip', 2) && is(ts[k + 1]?.t, 'address', 3)) return o([txt('(en este laboratorio las IP ya están puestas)', 'mute')]);
    if (is(ts[k]?.t, 'shutdown', 3) || is(ts[k]?.t, 'description', 3)) return o([txt('(eso aquí no cambia nada)', 'mute')]);
    return null;
  }

  function lineMode(): IosOut | null {
    const neg = w0 === 'no';
    const k = neg ? 1 : 0;
    if (is(ts[k]?.t, 'access-class', 3)) {
      if (neg) {
        C.vty.acl = null;
        ev.push('vty-noacl');
        return o([]);
      }
      const nm = ts[k + 1]?.t;
      if (!nm || ts[k + 2]?.t.toLowerCase() !== 'in') throw new Bad(ts[k + 2]?.at ?? -1, 'access-class NOMBRE in');
      C.vty.acl = nm;
      ev.push('vty-acl', `vty-acl-${nm}`);
      return o([]);
    }
    if (is(ts[k]?.t, 'transport', 3) && is(ts[k + 1]?.t, 'input', 2)) {
      const ws = ts.slice(k + 2).map((x) => x.t.toLowerCase());
      if (!ws.length) throw new Bad(-1, 'transport input ssh, telnet, all o none.');
      const tin: ('ssh' | 'telnet')[] = ws.includes('all') ? ['ssh', 'telnet'] : ws.includes('none') ? [] : (['ssh', 'telnet'] as const).filter((x) => ws.includes(x));
      if (!tin.length && !ws.includes('none')) throw new Bad(ts[k + 2].at, 'transport input ssh, telnet, all o none.');
      C.vty.tin = tin;
      ev.push('transport', `transport-${tin.join('-') || 'none'}`);
      return o([]);
    }
    if (/^(login|password|exec-timeout)$/.test(ts[k]?.t.toLowerCase() ?? '')) return o([]);
    return null;
  }
}

function helpOf(mode: string): OLine[] {
  const H = (rows: [string, string][]): OLine[] => rows.map(([a, b]) => [[a.padEnd(44), 'key'], [b, 'mute']]);
  if (mode === 'exec')
    return H([['show access-lists', 'las ACL con sus contadores'], ['show running-config', 'toda la configuración'], ['show ip interface g0/0', 'qué ACL tiene cada interfaz'], ['show logging', 'lo registrado con log'], ['clear access-list counters', 'contadores a cero'], ['configure terminal', 'entrar a configurar']]);
  if (mode === 'config')
    return H([['access-list 10 permit|deny ORIGEN', 'ACL estándar numerada (1-99)'], ['access-list 110 permit|deny PROTO ORIG DEST', 'extendida numerada (100-199)'], ['ip access-list extended NOMBRE', 'con nombre (y números de línea)'], ['no access-list 110', 'borra la ACL entera'], ['interface g0/0', 'para aplicar una ACL'], ['line vty 0 4', 'quién entra en la consola'], ['end', 'volver']]);
  if (mode.startsWith('if:')) return H([['ip access-group NOMBRE in', 'filtrar lo que entra por aquí'], ['ip access-group NOMBRE out', 'filtrar lo que sale por aquí'], ['no ip access-group NOMBRE in', 'quitarla'], ['exit / end', 'volver']]);
  if (mode === 'line') return H([['access-class NOMBRE in', 'quién puede entrar (ACL estándar)'], ['transport input ssh', 'solo SSH, sin telnet'], ['exit / end', 'volver']]);
  return H([['permit|deny ...', 'una línea al final (+10)'], ['15 deny ...', 'una línea en la posición 15'], ['no 20', 'borrar la línea 20'], ['remark TEXTO', 'un comentario'], ['exit / end', 'volver']]);
}
