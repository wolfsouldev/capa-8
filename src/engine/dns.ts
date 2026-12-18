// Motor del DNS (módulo 9). TS puro, sin Svelte, testeable.
// La red de la escuela tiene su servidor DNS (BIND): es autoritativo para escuela.lab y su zona inversa, y es el
// resolutor recursivo de la red. En Internet está la jerarquía: la raíz, los TLD (.cu, .com) y los autoritativos
// (umcc.cu, example.com). Se simula el resolutor de cada equipo (/etc/hosts, la caché de Windows, el dominio de
// búsqueda), las preguntas recursivas e iterativas, las cachés con su TTL y los fallos: NXDOMAIN, SERVFAIL,
// REFUSED y los tiempos de espera.
import { isIp } from './term/net';
import type { Mark, Say } from './arp';

// ---------- tipos ----------
export type RType = 'A' | 'AAAA' | 'CNAME' | 'MX' | 'NS' | 'PTR' | 'TXT' | 'SOA';
/** los que se pueden crear a mano en una zona */
export const RTYPES: RType[] = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'PTR'];
export interface RR {
  /** nombre completo, en minúsculas y sin el punto final ('' es la raíz) */
  name: string;
  type: RType;
  ttl: number;
  /** IP, nombre (sin punto final) o texto */
  value: string;
  /** prioridad de un MX */
  pri?: number;
}
export interface Zone {
  id: string;
  /** nombre de la zona: 'escuela.lab', '10.168.192.in-addr.arpa', 'cu' o '' (la raíz) */
  origin: string;
  rev?: boolean;
  serial: number;
  /** TTL por defecto ($TTL) */
  ttl: number;
  /** TTL de las respuestas negativas (el último número del SOA) */
  neg: number;
  /** servidor principal y correo del responsable, del SOA */
  mname: string;
  rname: string;
  rrs: RR[];
}
export type Rcode = 'NOERROR' | 'NXDOMAIN' | 'SERVFAIL' | 'REFUSED';
/** una entrada de caché; NOERROR sin registros es «el nombre existe pero no tiene ese tipo» (NODATA) */
export interface CEntry {
  name: string;
  type: RType;
  rrs: RR[];
  rcode: Rcode;
  /** segundo en el que caduca */
  exp: number;
  /** TTL con el que entró */
  ttl: number;
  /** registros A de los servidores de una referencia (glue) */
  glue?: RR[];
}
export type SRole = 'resolver' | 'root' | 'tld' | 'auth';
export interface NSrv {
  on: boolean;
  role: SRole;
  /** nombre del servidor: ns1.escuela.lab, a.root-servers.net… */
  fqdn: string;
  zones: Zone[];
  /** contesta preguntas recursivas (allow-recursion) */
  recursion: boolean;
  cache: CEntry[];
}
export type NKind = 'pc' | 'laptop' | 'server';
export interface DNode {
  id: string;
  name: string;
  kind: NKind;
  os: 'linux' | 'windows' | 'net';
  /** 'lan': la red de la escuela; 'inet': Internet */
  net: 'lan' | 'inet';
  ip: string;
  x: number;
  y: number;
  on: boolean;
  gw?: string;
  /** servidores DNS que usa (resolv.conf o la configuración de Windows) */
  ns: string[];
  /** dominio de búsqueda (search en resolv.conf, sufijo DNS en Windows) */
  search?: string;
  /** archivo hosts: [nombre, ip] */
  hosts: [string, string][];
  /** caché del cliente (el servicio Cliente DNS de Windows) */
  cache: CEntry[];
  /** milisegundos de ida y vuelta hasta él desde la escuela (los de Internet) */
  lat?: number;
  /** tiene una web en el puerto 80 */
  web?: string;
  srv?: NSrv;
}
export interface DRouter {
  id: 'router';
  name: string;
  ip: string;
  /** hay conexión a Internet */
  wan: boolean;
  x: number;
  y: number;
}
export interface DScene {
  /** segundos desde el lunes a las 08:00 */
  now: number;
  nodes: DNode[];
  router: DRouter;
  /** registro de consultas del servidor de la escuela (querylog de BIND) */
  log: string[];
  /** contador para los ID de los mensajes */
  seq: number;
}

// ---------- mensajes y animación ----------
export type MKind = 'query' | 'answer' | 'referral' | 'nx' | 'nodata' | 'servfail' | 'refused' | 'lost';
export interface QMsg {
  n: number;
  from: string;
  to: string;
  sip: string;
  dip: string;
  sport: number;
  dport: number;
  id: string;
  q: { name: string; type: RType };
  qr: boolean;
  /** rd: pide recursión; ra: la ofrece; aa: respuesta autoritativa */
  flags: string[];
  rcode?: Rcode;
  an: RR[];
  ns: RR[];
  ar: RR[];
  kind: MKind;
  note: string;
}
export type MoveK = 'q' | 'a' | 'ref' | 'nx' | 'err' | 'lost' | 'icmp';
export interface DMove {
  path: string[];
  k: MoveK;
  label: string;
}
export interface DBeat {
  t: string;
  moves?: DMove[];
  msg?: QMsg;
  say?: Record<string, Say>;
  mark?: Record<string, Mark>;
}
export type LRes = 'ok' | 'nx' | 'nodata' | 'servfail' | 'refused' | 'timeout' | 'noserver' | 'down';
export type Src = 'hosts' | 'client-cache' | 'auth' | 'cache' | 'recursion' | 'ip' | 'none';
export interface LFlow {
  sc: DScene;
  beats: DBeat[];
  msgs: QMsg[];
  res: LRes;
  rcode?: Rcode;
  /** sección de respuesta y de autoridad de la respuesta final */
  an: RR[];
  ns: RR[];
  /** primera IP de la respuesta (A) */
  ip?: string;
  src: Src;
  /** lo que se escribió (normalizado) y el nombre con el que se resolvió */
  typed: string;
  qname: string;
  type: RType;
  /** nombres que se probaron (dominio de búsqueda) */
  tried: string[];
  /** servidor al que preguntó el equipo */
  server?: string;
  serverId?: string;
  /** milisegundos que tardó */
  ms: number;
  /** servidores de Internet a los que se preguntó */
  contacted: string[];
  aa: boolean;
  /** la referencia cacheada de la que partió el resolutor ('' = la raíz) */
  start?: string;
  /** el servidor no ofrece recursión */
  noRa?: boolean;
}
export type Mode = 'sys' | 'dig' | 'nslookup' | 'host';
export interface LOpt {
  /** preguntar a este servidor (dig @ip, nslookup nombre ip) */
  server?: string;
  /** dig +search */
  search?: boolean;
  /** dig +norecurse */
  norec?: boolean;
}

// ---------- constantes y utilidades ----------
export const ROOT_IP = '198.41.0.4';
export const ROOT_NAME = 'a.root-servers.net';
/** Windows guarda los «no existe» como mucho 15 min (MaxNegativeCacheTtl) */
export const WIN_NEG = 900;
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
export const norm = (n: string) =>
  n
    .trim()
    .toLowerCase()
    .replace(/\.+$/, '');
/** ¿está `name` dentro de `origin`? ('' es la raíz: todo está dentro) */
export const under = (name: string, origin: string) => !origin || name === origin || name.endsWith('.' + origin);
export const revName = (ip: string) => ip.split('.').reverse().join('.') + '.in-addr.arpa';
export function ipFromRev(name: string) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.in-addr\.arpa$/.exec(name);
  return m ? `${m[4]}.${m[3]}.${m[2]}.${m[1]}` : '';
}
export const isIp6 = (s: string) => /^[0-9a-f:]+$/i.test(s) && s.includes(':') && s.split(':').length <= 8 && !/:::/.test(s) && s.split('::').length <= 2;
const LABEL = /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9])?$/;
export const isName = (s: string) => !!s && s.length <= 253 && s.split('.').every((l) => LABEL.test(l));
/** el nombre con el punto final, como se escribe en una zona: 'www.umcc.cu.' o '.' */
export const dot = (n: string) => (n ? n + '.' : '.');

const DAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const p2 = (n: number) => String(n).padStart(2, '0');
/** «lun 08:05»; con segundos, «lun 08:05:12» */
export function clock(now: number, secs = false) {
  const t = 8 * 3600 + Math.floor(now);
  const d = Math.floor(t / 86400) % 7;
  const s = t % 86400;
  return `${DAYS[d]} ${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}${secs ? ':' + p2(s % 60) : ''}`;
}
/** «45 s», «4 min 20 s», «1 h», «2 d» */
export function dur(secs: number) {
  secs = Math.max(0, Math.round(secs));
  if (secs < 60) return `${secs} s`;
  const d = Math.floor(secs / 86400),
    h = Math.floor((secs % 86400) / 3600),
    m = Math.floor((secs % 3600) / 60),
    s = secs % 60;
  if (d) return h ? `${d} d ${h} h` : `${d} d`;
  if (h) return m ? `${h} h ${m} min` : `${h} h`;
  return s ? `${m} min ${s} s` : `${m} min`;
}
/** fecha de la simulación: el segundo 0 es el lunes 14 de diciembre de 2026 a las 08:00 */
export function dateOf(now: number) {
  const d = new Date(Date.UTC(2026, 11, 14, 8, 0, 0) + Math.floor(now) * 1000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: (d.getUTCDay() + 6) % 7, h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() };
}

export const nodeOf = (sc: DScene, id: string) => sc.nodes.find((n) => n.id === id);
export const byIp = (sc: DScene, ip: string) => sc.nodes.find((n) => n.ip === ip);
/** la zona más concreta de un servidor que contiene `name` */
export const zoneOf = (s: NSrv, name: string) =>
  s.zones
    .filter((z) => under(name, z.origin))
    .sort((a, b) => b.origin.length - a.origin.length)[0];
export const soaOf = (z: Zone): RR => ({ name: z.origin, type: 'SOA', ttl: z.ttl, value: `${dot(z.mname)} ${dot(z.rname)} ${z.serial} 7200 3600 1209600 ${z.neg}` });

// ---------- lo que contesta un servidor autoritativo ----------
export interface AAns {
  rcode: Rcode;
  an: RR[];
  ns: RR[];
  ar: RR[];
  /** es una referencia: «yo no lo sé, pregunta a estos» */
  ref: boolean;
  aa: boolean;
}
/** contesta con los datos de una zona: la respuesta, una referencia a la zona hija, NXDOMAIN o NODATA */
export function authAnswer(z: Zone, q: string, t: RType): AAns {
  // ¿está por debajo de una delegación? (registros NS en un nombre que no es el de la zona)
  const cuts = z.rrs.filter((r) => r.type === 'NS' && r.name !== z.origin && under(q, r.name));
  if (cuts.length) {
    const cut = cuts.sort((a, b) => a.name.length - b.name.length)[0].name;
    const ns = z.rrs.filter((r) => r.type === 'NS' && r.name === cut);
    const ar = z.rrs.filter((r) => (r.type === 'A' || r.type === 'AAAA') && ns.some((n) => n.value === r.name));
    return { rcode: 'NOERROR', an: [], ns, ar, ref: true, aa: false };
  }
  const exists = (n: string) => z.rrs.some((r) => r.name === n || r.name.endsWith('.' + n)) || n === z.origin;
  const an: RR[] = [];
  let cur = q;
  const seen = new Set<string>();
  for (let k = 0; k < 8; k++) {
    const at = z.rrs.filter((r) => r.name === cur);
    const hit = t === 'SOA' && cur === z.origin ? [soaOf(z)] : at.filter((r) => r.type === t);
    if (hit.length) {
      an.push(...hit);
      break;
    }
    const cn = at.find((r) => r.type === 'CNAME');
    if (cn && t !== 'CNAME') {
      an.push(cn);
      seen.add(cur);
      cur = cn.value;
      if (!under(cur, z.origin) || seen.has(cur)) break;
      continue;
    }
    // no hay datos de ese tipo: ¿existe el nombre?
    return { rcode: exists(cur) ? 'NOERROR' : 'NXDOMAIN', an, ns: [soaOf(z)], ar: [], ref: false, aa: true };
  }
  return { rcode: 'NOERROR', an, ns: [], ar: [], ref: false, aa: true };
}

// ---------- cachés ----------
function cget(cache: CEntry[], now: number, name: string, t: RType) {
  return cache.find((e) => e.name === name && e.type === t && e.exp > now);
}
function cput(cache: CEntry[], now: number, e: Omit<CEntry, 'exp'>) {
  for (let i = cache.length - 1; i >= 0; i--) if (cache[i].exp <= now || (cache[i].name === e.name && cache[i].type === e.type)) cache.splice(i, 1);
  cache.push({ ...e, exp: now + e.ttl });
}
/** guarda una respuesta: cada conjunto de registros por separado, y los «no existe» con el TTL negativo */
function cacheAnswer(cache: CEntry[], now: number, q: string, t: RType, a: { rcode: Rcode; an: RR[]; ns: RR[] }, cap = Infinity) {
  if (a.rcode !== 'NOERROR' && a.rcode !== 'NXDOMAIN') return;
  const sets = new Map<string, RR[]>();
  for (const r of a.an) {
    const k = `${r.name}|${r.type}`;
    sets.set(k, [...(sets.get(k) ?? []), r]);
  }
  for (const rrs of sets.values()) if (rrs[0].type === t || rrs[0].type === 'CNAME') cput(cache, now, { name: rrs[0].name, type: rrs[0].type, rrs: clone(rrs), rcode: 'NOERROR', ttl: Math.min(cap, ...rrs.map((r) => r.ttl)) });
  // la respuesta negativa (con el SOA en la autoridad): el final de la cadena no existe o no tiene ese tipo
  const last = a.an.at(-1);
  const end = last?.type === 'CNAME' && t !== 'CNAME' ? last.value : q;
  const soa = a.ns.find((r) => r.type === 'SOA');
  if (soa && !a.an.some((r) => r.name === end && r.type === t)) {
    const neg = Math.min(soa.ttl, +soa.value.split(' ').at(-1)!);
    cput(cache, now, { name: end, type: t, rrs: [], rcode: a.rcode, ttl: Math.min(cap, neg) });
  }
}
/** lo que le queda a cada entrada, sin las caducadas */
export const alive = (cache: CEntry[], now: number) => cache.filter((e) => e.exp > now);

// ---------- la red ----------
interface St {
  sc: DScene;
  beats: DBeat[];
  msgs: QMsg[];
  contacted: string[];
  ms: number;
}
const dname = (n: DNode) => (n.net === 'inet' ? (n.srv?.fqdn ?? n.name) : n.name);
/** por dónde va un paquete de `a` a `b` */
export function path(a: DNode, b: DNode): string[] {
  if (a.id === b.id) return [a.id];
  if (a.net === b.net) return a.net === 'lan' ? [a.id, 'sw', b.id] : [a.id, 'inet', b.id];
  return a.net === 'lan' ? [a.id, 'sw', 'router', 'inet', b.id] : [a.id, 'inet', 'router', 'sw', b.id];
}
function reach(sc: DScene, a: DNode, b: DNode) {
  if (!a.on || !b.on) return false;
  if (a.net !== b.net && !sc.router.wan) return false;
  return true;
}
/** hasta dónde llega un paquete que se pierde */
function lostPath(sc: DScene, a: DNode, b: DNode | undefined): string[] {
  if (!b) return [a.id, 'sw'];
  const p = path(a, b);
  if (!a.on) return [a.id];
  if (a.net !== b.net && !sc.router.wan) return p.slice(0, p.indexOf('router') + 1);
  return p;
}
const rtt = (a: DNode, b: DNode) => (a.id === b.id ? 0 : a.net === 'inet' ? (a.lat ?? 30) : b.net === 'inet' ? (b.lat ?? 30) : 1);
const hexId = (n: number) => (((n * 40503 + 0x1f2b) & 0xffff) >>> 0).toString(16).padStart(4, '0');
const portOf = (n: number) => 32768 + ((n * 7919) % 28000);

function msg(st: St, m: Omit<QMsg, 'n' | 'id' | 'sport' | 'dport'> & { id?: string; sport?: number; dport?: number }): QMsg {
  const n = st.msgs.length + 1;
  const full: QMsg = { n, id: m.id ?? '0x' + hexId(st.sc.seq + n), sport: m.sport ?? portOf(st.sc.seq + n), dport: m.dport ?? 53, ...m } as QMsg;
  st.msgs.push(full);
  return full;
}
function query(st: St, a: DNode, b: DNode | undefined, dip: string, q: string, t: RType, rd: boolean, note: string): QMsg {
  return msg(st, { from: a.id, to: b?.id ?? dip, sip: a.ip, dip, q: { name: q, type: t }, qr: false, flags: rd ? ['rd'] : [], an: [], ns: [], ar: [], kind: 'query', note });
}
function answer(st: St, qm: QMsg, a: DNode, kind: MKind, r: { rcode: Rcode; an: RR[]; ns: RR[]; ar?: RR[]; aa?: boolean }, ra: boolean, note: string): QMsg {
  const flags = ['qr', ...(r.aa ? ['aa'] : []), ...(qm.flags.includes('rd') ? ['rd'] : []), ...(ra ? ['ra'] : [])];
  return msg(st, { from: a.id, to: qm.from, sip: a.ip, dip: qm.sip, sport: 53, dport: qm.sport, id: qm.id, q: qm.q, qr: true, flags, rcode: r.rcode, an: r.an, ns: r.ns, ar: r.ar ?? [], kind, note });
}
const kindOf = (r: { rcode: Rcode; an: RR[]; ref?: boolean }): MKind =>
  r.ref ? 'referral' : r.rcode === 'NXDOMAIN' ? 'nx' : r.rcode === 'SERVFAIL' ? 'servfail' : r.rcode === 'REFUSED' ? 'refused' : r.an.length ? 'answer' : 'nodata';
const MK: Record<MKind, MoveK> = { query: 'q', answer: 'a', referral: 'ref', nx: 'nx', nodata: 'nx', servfail: 'err', refused: 'err', lost: 'lost' };
/** lo que se lee en el sobre de una respuesta */
function tagOf(m: QMsg) {
  if (m.kind === 'referral') {
    const z = m.ns[0]?.name ?? '';
    return `ve a ${z.includes('.') ? z : '.' + z}`;
  }
  if (m.kind === 'nx') return 'NXDOMAIN';
  if (m.kind === 'nodata') return 'sin datos';
  if (m.kind === 'servfail') return 'SERVFAIL';
  if (m.kind === 'refused') return 'REFUSED';
  const a = m.an.find((r) => r.type === m.q.type) ?? m.an.at(-1);
  return a ? short(a) : 'respuesta';
}
const short = (r: RR) => (r.type === 'MX' ? `MX ${r.value}` : r.type === 'A' || r.type === 'AAAA' ? r.value : `${r.type} ${r.value}`);
const qlab = (q: string, t: RType) => `¿${q || '.'}${t === 'A' ? '' : ' ' + t}?`;
/** un registro como se lee en las explicaciones */
export const rrText = (r: RR) => (r.type === 'MX' ? `${r.pri ?? 10} ${r.value}` : r.type === 'TXT' ? `"${r.value}"` : r.value);

function logQ(sc: DScene, srv: DNode, c: DNode, qm: QMsg) {
  if (srv.srv?.role !== 'resolver') return;
  sc.log.push(`${clock(sc.now, true)} client ${c.ip}#${qm.sport} (${qm.q.name}): query: ${qm.q.name} IN ${qm.q.type} ${qm.flags.includes('rd') ? '+' : '-'} (${srv.ip})`);
  if (sc.log.length > 80) sc.log.splice(0, sc.log.length - 80);
}
function logL(sc: DScene, line: string) {
  sc.log.push(`${clock(sc.now, true)} ${line}`);
  if (sc.log.length > 80) sc.log.splice(0, sc.log.length - 80);
}

// ---------- el resolutor recursivo ----------
interface RAns {
  rcode: Rcode;
  an: RR[];
  ns: RR[];
  aa: boolean;
  src: Src;
  start?: string;
}
/** lo que hace un servidor DNS cuando le llega una pregunta con «rd» (recursión deseada) */
function serve(st: St, R: DNode, q: string, t: RType, rd: boolean, depth = 0): RAns {
  const S = R.srv!;
  const z = zoneOf(S, q);
  if (z) {
    const a = authAnswer(z, q, t);
    if (!a.ref) {
      const last = a.an.at(-1);
      if (last?.type === 'CNAME' && t !== 'CNAME' && !under(last.value, z.origin) && rd && S.recursion && depth < 4) {
        st.beats.push({ t: `<b>${q}</b> es un alias (CNAME) de <b>${last.value}</b>, que no es de su zona: ${R.name} lo busca también.` });
        const more = serve(st, R, last.value, t, rd, depth + 1);
        return { ...more, an: [...a.an, ...more.an], aa: false };
      }
      st.beats.push({
        t: `${R.name} es <b>autoritativo</b> para <b>${z.origin}</b>: contesta con los datos de su zona, sin preguntar a nadie${a.rcode === 'NXDOMAIN' ? '. Ese nombre no está en la zona: <b>NXDOMAIN</b>' : a.an.length ? '' : '. El nombre existe, pero no tiene registros de ese tipo'}.`,
        mark: { [R.id]: a.rcode === 'NXDOMAIN' ? 'warn' : 'ok' },
      });
      return { rcode: a.rcode, an: a.an, ns: a.ns, aa: true, src: 'auth' };
    }
  }
  if (!rd || !S.recursion) {
    logL(st.sc, `client: query (cache) '${q}/${t}/IN' denied`);
    st.beats.push({ t: `${R.name} no es autoritativo para ${q} y <b>no hace recursión</b> para esta red: contesta <b>REFUSED</b>.`, mark: { [R.id]: 'bad' } });
    return { rcode: 'REFUSED', an: [], ns: [], aa: false, src: 'none' };
  }
  // ¿lo tiene en la caché?
  const c = cget(S.cache, st.sc.now, q, t);
  if (c) {
    const left = c.exp - st.sc.now;
    const rrs = c.rrs.map((r) => ({ ...r, ttl: left }));
    st.beats.push({
      t: `${R.name} lo tiene en su <b>caché</b> (le quedan ${dur(left)} de TTL): contesta al momento, sin salir a Internet${c.rcode === 'NXDOMAIN' ? '. Lo que guardó es que <b>no existe</b>' : ''}.`,
      mark: { [R.id]: 'ok' },
    });
    return { rcode: c.rcode, an: rrs, ns: [], aa: false, src: 'cache' };
  }
  const cn = t !== 'CNAME' ? cget(S.cache, st.sc.now, q, 'CNAME') : undefined;
  if (cn && depth < 4) {
    const left = cn.exp - st.sc.now;
    st.beats.push({ t: `En su caché, <b>${q}</b> es un alias de <b>${cn.rrs[0].value}</b>: sigue por ahí.` });
    const more = serve(st, R, cn.rrs[0].value, t, rd, depth + 1);
    return { ...more, an: [...cn.rrs.map((r) => ({ ...r, ttl: left })), ...more.an], src: more.src === 'recursion' ? 'recursion' : 'cache' };
  }
  return iterate(st, R, q, t, true, depth);
}

/** desde dónde empezar: la referencia más cercana que haya en la caché, o la raíz */
function bestStart(cache: CEntry[], now: number, q: string): { cut: string; servers: { name: string; ip: string }[] } {
  const labels = q.split('.');
  for (let i = 0; i < labels.length; i++) {
    const anc = labels.slice(i).join('.');
    const e = cget(cache, now, anc, 'NS');
    if (e?.glue?.length) {
      const servers = e.rrs.map((n) => ({ name: n.value, ip: e.glue!.find((g) => g.name === n.value && g.type === 'A')?.value ?? '' })).filter((x) => x.ip);
      if (servers.length) return { cut: anc, servers };
    }
  }
  return { cut: '', servers: [{ name: ROOT_NAME, ip: ROOT_IP }] };
}

/** pregunta iterativa: de la raíz (o de lo que ya sabe) hacia abajo, siguiendo las referencias */
function iterate(st: St, A: DNode, q: string, t: RType, useCache: boolean, depth = 0): RAns {
  const now = () => st.sc.now;
  const start = useCache && A.srv ? bestStart(A.srv.cache, now(), q) : { cut: '', servers: [{ name: ROOT_NAME, ip: ROOT_IP }] };
  let servers = start.servers;
  let zoneName = start.cut;
  if (start.cut)
    st.beats.push({ t: `${A.name} no tiene <b>${q}</b> en la caché, pero sí sabe quién lleva <b>${start.cut}</b> (lo guardó la última vez): se salta la raíz${start.cut.includes('.') ? ' y el TLD' : ''} y pregunta directamente a <b>${servers[0].name}</b>.` });
  else if (depth === 0 && useCache) st.beats.push({ t: `${A.name} no sabe nada de <b>${q}</b>: ni es de sus zonas ni lo tiene en caché. Empieza por arriba, por un <b>servidor raíz</b> (${ROOT_NAME}), que conoce de memoria (root hints).` });
  for (let hop = 0; hop < 8; hop++) {
    let got: { a: AAns; who: DNode } | null = null;
    for (const s of servers) {
      const tgt = byIp(st.sc, s.ip);
      const qm = query(st, A, tgt, s.ip, q, t, false, `Pregunta iterativa (sin rd) a ${s.name}.`);
      if (!tgt || !reach(st.sc, A, tgt) || !tgt.srv?.on) {
        const lp = lostPath(st.sc, A, tgt);
        st.beats.push({ t: `Pregunta a <b>${s.name}</b> (${s.ip})… y no contesta${!st.sc.router.wan && A.net === 'lan' ? ': <b>no hay conexión a Internet</b>' : ': está caído'}. Espera y se rinde.`, moves: [{ path: lp, k: 'lost', label: qlab(q, t) }], msg: qm, mark: tgt ? { [tgt.id]: 'bad' } : {} });
        st.ms += 2000;
        continue;
      }
      if (!st.contacted.includes(tgt.id)) st.contacted.push(tgt.id);
      st.beats.push({ t: `${A.name} pregunta a <b>${dname(tgt)}</b> (${tgt.ip}), ${tgt.srv.role === 'root' ? 'un servidor raíz' : tgt.srv.role === 'tld' ? `el servidor del dominio de primer nivel <b>.${tgt.srv.zones[0]?.origin}</b>` : `el servidor autoritativo de <b>${tgt.srv.zones[0]?.origin}</b>`}: «¿${q}, tipo ${t}?».`, moves: [{ path: path(A, tgt), k: 'q', label: qlab(q, t) }], msg: qm });
      const z = zoneOf(tgt.srv, q);
      const a: AAns = z ? authAnswer(z, q, t) : { rcode: 'REFUSED', an: [], ns: [], ar: [], ref: false, aa: false };
      const k = kindOf(a);
      const rm = answer(st, qm, tgt, k, a, false, '');
      rm.note =
        k === 'referral'
          ? `Referencia: no sabe la respuesta, pero sabe quién lleva ${a.ns[0].name}: ${a.ns.map((n) => n.value).join(', ')}${a.ar.length ? ` (y su IP, «glue»: ${a.ar.map((g) => g.value).join(', ')})` : ''}.`
          : k === 'nx'
            ? `NXDOMAIN con autoridad: ${q} no existe.`
            : k === 'refused'
              ? 'No es su zona: se niega.'
              : k === 'nodata'
                ? `El nombre existe pero no tiene registros ${t}.`
                : `Respuesta con autoridad (aa).`;
      st.ms += rtt(A, tgt);
      st.beats.push({
        t:
          k === 'referral'
            ? `${dname(tgt)} no sabe la IP, pero sabe quién lleva <b>${a.ns[0].name}</b>: «pregunta a <b>${a.ns[0].value}</b> (${a.ar[0]?.value ?? '?'})». Es una <b>referencia</b>: registros NS y su IP («glue»).`
            : k === 'nx'
              ? `${dname(tgt)} contesta con autoridad: <b>NXDOMAIN</b>, ese nombre no existe.`
              : k === 'refused'
                ? `${dname(tgt)} no lleva esa zona: <b>REFUSED</b>.`
                : k === 'nodata'
                  ? `${dname(tgt)}: el nombre existe pero no tiene registros <b>${t}</b>.`
                  : `${dname(tgt)} es el dueño de la zona y contesta <b>con autoridad</b> (aa): ${a.an.map((r) => `<b>${r.name}</b> ${r.type} ${rrText(r)}`).join(', ')} (TTL ${a.an[0]?.ttl ?? 0} s).`,
        moves: [{ path: path(tgt, A), k: MK[k], label: tagOf(rm) }],
        msg: rm,
        mark: { [tgt.id]: k === 'refused' ? 'bad' : 'ok' },
      });
      got = { a, who: tgt };
      break;
    }
    if (!got) {
      if (A.srv?.role === 'resolver') logL(st.sc, `resolver: ${q}/${t}: no se pudo contactar con ningún servidor de «${zoneName || '.'}»: SERVFAIL`);
      st.beats.push({ t: `Ningún servidor de <b>${zoneName || 'la raíz'}</b> contesta: ${A.name} no puede terminar. La respuesta será <b>SERVFAIL</b> (fallo del servidor).`, mark: { [A.id]: 'bad' } });
      return { rcode: 'SERVFAIL', an: [], ns: [], aa: false, src: 'recursion', start: start.cut };
    }
    const { a } = got;
    if (a.rcode === 'REFUSED') return { rcode: 'SERVFAIL', an: [], ns: [], aa: false, src: 'recursion', start: start.cut };
    if (a.ref) {
      zoneName = a.ns[0].name;
      if (useCache && A.srv) cput(A.srv.cache, now(), { name: zoneName, type: 'NS', rrs: clone(a.ns), glue: clone(a.ar), rcode: 'NOERROR', ttl: Math.min(...a.ns.map((r) => r.ttl)) });
      servers = a.ns.map((n) => ({ name: n.value, ip: a.ar.find((g) => g.name === n.value && g.type === 'A')?.value ?? '' })).filter((x) => x.ip);
      if (!servers.length) return { rcode: 'SERVFAIL', an: [], ns: [], aa: false, src: 'recursion', start: start.cut };
      continue;
    }
    if (useCache && A.srv) cacheAnswer(A.srv.cache, now(), q, t, a);
    const last = a.an.at(-1);
    if (a.rcode === 'NOERROR' && last?.type === 'CNAME' && t !== 'CNAME' && depth < 4) {
      st.beats.push({ t: `Es un alias (CNAME) de <b>${last.value}</b>: hay que buscar también ese nombre.` });
      const more = useCache ? serve(st, A, last.value, t, true, depth + 1) : iterate(st, A, last.value, t, false, depth + 1);
      return { ...more, an: [...a.an, ...more.an], aa: false, src: 'recursion', start: start.cut };
    }
    return { rcode: a.rcode, an: a.an, ns: a.ns, aa: !useCache, src: 'recursion', start: start.cut };
  }
  return { rcode: 'SERVFAIL', an: [], ns: [], aa: false, src: 'recursion', start: start.cut };
}

// ---------- el equipo que pregunta ----------
type Ask =
  | { kind: 'answer'; rcode: Rcode; an: RR[]; ns: RR[]; aa: boolean; src: Src; server: string; serverId: string; start?: string; ra: boolean }
  | { kind: 'timeout' | 'conn-refused'; server: string };

function askServers(st: St, c: DNode, servers: string[], q: string, t: RType, rd: boolean): Ask {
  let last: Ask = { kind: 'timeout', server: servers[0] };
  for (const ip of servers) {
    const self = ip === '127.0.0.1' || ip === '::1' || ip === c.ip;
    const tgt = self ? c : byIp(st.sc, ip);
    const qm = query(st, c, tgt, ip, q, t, rd, rd ? 'Pregunta recursiva (rd): «dame la respuesta final».' : 'Pregunta sin recursión (+norecurse).');
    if (!tgt || !reach(st.sc, c, tgt)) {
      st.beats.push({ t: `${c.name} pregunta a <b>${ip}</b> por el puerto UDP 53… y <b>nadie contesta</b>${!tgt ? ': en esa IP no hay ningún servidor DNS' : ''}. Espera 5 s, lo reintenta y se rinde: <b>tiempo de espera agotado</b>.`, moves: [{ path: lostPath(st.sc, c, tgt), k: 'lost', label: qlab(q, t) }], msg: qm, say: { [c.id]: { t: 'sin respuesta', k: 'bad' } } });
      st.ms += 5000;
      last = { kind: 'timeout', server: ip };
      continue;
    }
    if (!tgt.srv || !tgt.srv.on) {
      st.beats.push({ t: `${c.name} pregunta a ${tgt.name} (${ip}), pero ahí <b>no hay ningún servidor DNS escuchando</b> en el puerto 53${tgt.srv ? ' (el servicio está parado)' : ''}: el equipo contesta con un ICMP «puerto inalcanzable».`, moves: [{ path: path(c, tgt), k: 'q', label: qlab(q, t) }, { path: path(tgt, c), k: 'icmp', label: 'ICMP: puerto cerrado' }], msg: qm, mark: { [tgt.id]: 'bad' } });
      st.ms += rtt(c, tgt) + 1;
      last = { kind: 'conn-refused', server: ip };
      continue;
    }
    if (tgt.id !== c.id) st.beats.push({ t: `${c.name} pregunta a su servidor DNS, <b>${tgt.name}</b> (${ip}), por el puerto UDP 53: «¿${q}, tipo ${t}?».${rd ? ' Pide recursión (<b>rd</b>): quiere la respuesta final, no pistas.' : ''}`, moves: [{ path: path(c, tgt), k: 'q', label: qlab(q, t) }], msg: qm });
    else st.beats.push({ t: `Pregunta al servidor DNS de este mismo equipo (${ip}).`, msg: qm });
    logQ(st.sc, tgt, c, qm);
    const r = serve(st, tgt, q, t, rd);
    const ra = !!tgt.srv.recursion;
    const k = kindOf(r);
    const rm = answer(st, qm, tgt, k, r, ra, '');
    rm.note = r.src === 'auth' ? 'Contesta con autoridad (aa): es su zona.' : r.src === 'cache' ? 'Contesta desde su caché: el TTL es lo que le queda.' : r.rcode === 'REFUSED' ? 'No hace recursión para este equipo.' : r.rcode === 'SERVFAIL' ? 'No ha podido averiguarlo.' : 'Respuesta recursiva: la ha averiguado él preguntando por ahí.';
    st.ms += rtt(c, tgt);
    if (tgt.id !== c.id) st.beats.push({ t: `${tgt.name} le devuelve la respuesta a ${c.name}${r.rcode === 'NOERROR' && r.an.length ? `: ${r.an.map((x) => `<b>${x.name}</b> ${x.type} ${rrText(x)}`).join(', ')}` : `: <b>${r.rcode === 'NOERROR' ? 'sin datos' : r.rcode}</b>`}.`, moves: [{ path: path(tgt, c), k: MK[k], label: tagOf(rm) }], msg: rm });
    return { kind: 'answer', rcode: r.rcode, an: r.an, ns: r.ns, aa: r.aa, src: r.src, server: ip, serverId: tgt.id, start: r.start, ra };
  }
  return last;
}

const RES_OF: Record<Rcode, LRes> = { NOERROR: 'ok', NXDOMAIN: 'nx', SERVFAIL: 'servfail', REFUSED: 'refused' };

/** un equipo resuelve un nombre: como el sistema (ping, el navegador), o con dig, nslookup o host */
export function lookup(sc0: DScene, cid: string, name0: string, type0: RType = 'A', mode: Mode = 'sys', o: LOpt = {}): LFlow {
  const sc = clone(sc0);
  sc.seq += 7;
  const st: St = { sc, beats: [], msgs: [], contacted: [], ms: 0 };
  let type = type0;
  let name = norm(name0);
  const typed = name;
  if (isIp(name) && (type === 'PTR' || mode !== 'sys')) {
    name = revName(name);
    type = 'PTR';
  }
  const out: LFlow = { sc, beats: st.beats, msgs: st.msgs, res: 'down', an: [], ns: [], src: 'none', typed, qname: name, type, tried: [], ms: 0, contacted: st.contacted, aa: false };
  const c = nodeOf(sc, cid);
  if (!c) return out;
  if (!c.on) {
    st.beats.push({ t: `${c.name} está apagado o sin cable: no puede preguntar nada.`, mark: { [c.id]: 'bad' } });
    return out;
  }
  if (mode === 'sys' && isIp(name)) {
    st.beats.push({ t: `<b>${name}</b> ya es una IP: no hace falta preguntar al DNS.` });
    return { ...out, res: 'ok', ip: name, src: 'ip', an: [{ name, type: 'A', ttl: 0, value: name }] };
  }
  const abs = /\.\s*$/.test(name0);
  const useSearch = !abs && !!c.search && type !== 'PTR' && (mode !== 'dig' || !!o.search);
  const cands = !useSearch ? [name] : name.includes('.') ? [name, `${name}.${c.search}`] : [`${name}.${c.search}`, name];

  // 1. el archivo hosts (solo el resolutor del sistema: dig, nslookup y host no lo miran)
  if (mode === 'sys' && (type === 'A' || type === 'AAAA')) {
    const h = c.hosts.find(([n]) => cands.includes(norm(n)) || norm(n) === name);
    if (h && (type === 'A' ? isIp(h[1]) : isIp6(h[1]))) {
      const file = c.os === 'windows' ? 'C:\\Windows\\System32\\drivers\\etc\\hosts' : '/etc/hosts';
      st.beats.push({ t: `Antes de preguntar a nadie, ${c.name} mira su archivo <b>hosts</b> (<code>${file}</code>)… y ahí está: <b>${norm(h[0])}</b> → <b>${h[1]}</b>. No sale ningún paquete: el DNS ni se entera.`, say: { [c.id]: { t: `hosts: ${h[1]}`, k: 'warn' } }, mark: { [c.id]: 'warn' } });
      return { ...out, res: 'ok', ip: h[1], src: 'hosts', qname: norm(h[0]), tried: [norm(h[0])], an: [{ name: norm(h[0]), type, ttl: 0, value: h[1] }] };
    }
  }
  // 2. la caché del equipo (Windows)
  if (mode === 'sys' && c.os === 'windows') {
    for (const q of cands) {
      const e = cget(c.cache, sc.now, q, type) ?? (type !== 'CNAME' ? cget(c.cache, sc.now, q, 'CNAME') : undefined);
      if (!e) continue;
      const left = e.exp - sc.now;
      let an = e.rrs.map((r) => ({ ...r, ttl: left }));
      if (e.type === 'CNAME') {
        const t2 = cget(c.cache, sc.now, e.rrs[0].value, type);
        if (!t2) continue;
        an = [...an, ...t2.rrs.map((r) => ({ ...r, ttl: t2.exp - sc.now }))];
      }
      const ip = an.find((r) => r.type === 'A')?.value;
      st.beats.push({
        t: `${c.name} es Windows: antes de preguntar, mira la <b>caché de su cliente DNS</b>… y lo tiene guardado (le quedan ${dur(left)}): ${e.rcode === 'NXDOMAIN' ? '<b>que no existe</b>' : `<b>${q}</b> → <b>${ip ?? an.at(-1)?.value}</b>`}. No pregunta a nadie.`,
        say: { [c.id]: { t: e.rcode === 'NXDOMAIN' ? 'caché: no existe' : `caché: ${ip ?? ''}`, k: 'warn' } },
        mark: { [c.id]: 'warn' },
      });
      return { ...out, res: e.rcode === 'NXDOMAIN' ? 'nx' : an.length ? 'ok' : 'nodata', rcode: e.rcode, ip, an, src: 'client-cache', qname: q, tried: [q] };
    }
  }
  // 3. preguntar al servidor DNS
  const servers = o.server ? [o.server] : c.ns;
  if (!servers.length) {
    st.beats.push({ t: `${c.name} no tiene ningún <b>servidor DNS</b> configurado: no sabe a quién preguntar.`, say: { [c.id]: { t: 'sin DNS', k: 'bad' } }, mark: { [c.id]: 'bad' } });
    return { ...out, res: 'noserver' };
  }
  let r: Ask = { kind: 'timeout', server: servers[0] };
  for (const q of cands) {
    out.tried.push(q);
    if (out.tried.length > 1) st.beats.push({ t: `No existe; ${c.name} prueba con el dominio de búsqueda: <b>${q}</b>.` });
    r = askServers(st, c, servers, q, type, !o.norec);
    out.qname = q;
    if (r.kind !== 'answer' || r.rcode !== 'NXDOMAIN') break;
  }
  out.ms = Math.round(st.ms);
  out.server = r.server;
  if (r.kind !== 'answer') {
    out.res = r.kind === 'timeout' ? 'timeout' : 'refused';
    st.beats.push({ t: r.kind === 'timeout' ? `Sin respuesta del servidor DNS: ${c.name} no puede convertir el nombre en IP. Por IP todo funciona, pero por nombre no.` : `En ${r.server} no hay servidor DNS: «connection refused».`, mark: { [c.id]: 'bad' }, say: { [c.id]: { t: r.kind === 'timeout' ? 'tiempo agotado' : 'conexión rechazada', k: 'bad' } } });
    return out;
  }
  Object.assign(out, { rcode: r.rcode, an: r.an, ns: r.ns, aa: r.aa, src: r.src, serverId: r.serverId, start: r.start, noRa: !r.ra });
  out.res = r.rcode === 'NOERROR' && !r.an.some((x) => x.type === type) && !(type === 'CNAME' && r.an.length) ? 'nodata' : RES_OF[r.rcode];
  out.ip = r.an.find((x) => x.type === 'A')?.value;
  // Windows guarda lo que pregunta el sistema
  if (mode === 'sys' && c.os === 'windows' && (r.rcode === 'NOERROR' || r.rcode === 'NXDOMAIN')) {
    // una negativa que salió de la caché del servidor no trae el SOA: Windows la guarda igual (unos minutos)
    const ns = r.ns.some((x) => x.type === 'SOA') || (r.rcode === 'NOERROR' && r.an.length) ? r.ns : [{ name: '', type: 'SOA' as RType, ttl: 300, value: '. . 0 7200 3600 1209600 300' }];
    cacheAnswer(c.cache, sc.now, out.qname, type, { ...r, ns }, r.rcode === 'NXDOMAIN' ? WIN_NEG : Infinity);
  }
  const a = r.an.find((x) => x.type === type) ?? r.an.at(-1);
  st.beats.push({
    t:
      out.res === 'ok'
        ? `Listo: <b>${out.qname}</b> → <b>${a ? rrText(a) : ''}</b>${r.src === 'cache' ? ' (de la caché del servidor)' : r.src === 'auth' ? ' (respuesta con autoridad)' : ' (el servidor lo averiguó preguntando por Internet y ahora lo guarda en su caché)'}. Tardó ${out.ms} ms.${mode === 'sys' && c.os === 'windows' ? ` Windows también lo guarda en su caché (${dur(a?.ttl ?? 0)}).` : ''}`
        : out.res === 'nx'
          ? `<b>NXDOMAIN</b>: ${out.tried.join(' ni ')} no existe${out.tried.length > 1 ? 'n' : ''}. Revisa si está bien escrito.`
          : out.res === 'nodata'
            ? `El nombre existe, pero no tiene registros <b>${type}</b>.`
            : out.res === 'servfail'
              ? `<b>SERVFAIL</b>: el servidor DNS lo intentó, pero no pudo averiguarlo (¿hay Internet? ¿contestan los servidores de esa zona?).`
              : `<b>REFUSED</b>: el servidor se niega a buscar nombres de fuera para este equipo (no le hace recursión).`,
    say: { [c.id]: out.res === 'ok' ? { t: a ? (a.type === 'A' || a.type === 'AAAA' ? a.value : `${a.type} ${a.value}`) : 'ok', k: 'ok' } : { t: out.res === 'nx' ? 'NXDOMAIN' : out.res === 'nodata' ? 'sin datos' : out.res.toUpperCase(), k: 'bad' } },
    mark: { [c.id]: out.res === 'ok' ? 'ok' : 'bad' },
  });
  return out;
}

/** dig +trace: el propio equipo hace las preguntas iterativas, de la raíz hacia abajo */
export function traceFlow(sc0: DScene, cid: string, name0: string, type: RType = 'A'): LFlow {
  const sc = clone(sc0);
  sc.seq += 7;
  const st: St = { sc, beats: [], msgs: [], contacted: [], ms: 0 };
  const name = norm(name0);
  const out: LFlow = { sc, beats: st.beats, msgs: st.msgs, res: 'down', an: [], ns: [], src: 'none', typed: name, qname: name, type, tried: [name], ms: 0, contacted: st.contacted, aa: false };
  const c = nodeOf(sc, cid);
  if (!c?.on) return out;
  // primero pide al resolutor la lista de servidores raíz
  const ip = c.ns[0];
  const R = ip ? (ip === '127.0.0.1' ? c : byIp(sc, ip)) : undefined;
  if (!R || !reach(sc, c, R) || !R.srv?.on) {
    out.res = 'timeout';
    out.server = ip;
    return out;
  }
  const qm = query(st, c, R, ip, '', 'NS', true, 'Pide la lista de servidores raíz.');
  const roots: RR[] = [{ name: '', type: 'NS', ttl: 518400, value: ROOT_NAME }];
  const rm = answer(st, qm, R, 'answer', { rcode: 'NOERROR', an: roots, ns: [], ar: [{ name: ROOT_NAME, type: 'A', ttl: 518400, value: ROOT_IP }] }, true, 'Los servidores raíz (root hints).');
  st.beats.push({ t: `${c.name} pide a su servidor DNS la lista de servidores raíz…`, moves: [{ path: path(c, R), k: 'q', label: '¿. NS?' }], msg: qm });
  st.beats.push({ t: `…y a partir de ahí <b>pregunta él mismo</b>, sin recursión: así se ve cada paso.`, moves: [{ path: path(R, c), k: 'a', label: ROOT_NAME }], msg: rm });
  st.ms += rtt(c, R);
  const r = iterate(st, c, name, type, false);
  Object.assign(out, { rcode: r.rcode, an: r.an, ns: r.ns, aa: true, src: 'recursion', server: ip, serverId: R.id, ms: Math.round(st.ms) });
  out.res = r.rcode === 'NOERROR' ? (r.an.length ? 'ok' : 'nodata') : RES_OF[r.rcode];
  out.ip = r.an.find((x) => x.type === 'A')?.value;
  return out;
}

// ---------- el paso del tiempo ----------
export interface Expired {
  who: string;
  name: string;
  type: RType;
  neg: boolean;
}
/** avanza el reloj: las entradas de caché cuyo TTL se acaba desaparecen */
export function tick(sc0: DScene, secs: number): { sc: DScene; exp: Expired[] } {
  const sc = clone(sc0);
  sc.now += Math.max(0, secs);
  const exp: Expired[] = [];
  for (const n of sc.nodes) {
    for (const list of [n.cache, n.srv?.cache]) {
      if (!list) continue;
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (e.exp <= sc.now) {
          exp.push({ who: n.id, name: e.name, type: e.type, neg: e.rcode !== 'NOERROR' || !e.rrs.length });
          list.splice(i, 1);
        }
      }
    }
  }
  return { sc, exp: exp.reverse() };
}

// ---------- editar una zona ----------
/** nombre completo a partir de lo que se escribe en el formulario: '@' es la zona; sin puntos, se completa con la zona */
export function fqdnIn(z: Zone, s: string) {
  const t = s.trim().toLowerCase();
  if (!t || t === '@') return z.origin;
  if (t.endsWith('.')) return norm(t);
  if (!t.includes('.')) return z.origin ? `${t}.${z.origin}` : t;
  // con puntos: si ya termina en la zona, está completo; si no, en una zona inversa se completa (30 → 30.10.168.192…)
  if (under(t, z.origin)) return t;
  return z.rev && /^[\d.]+$/.test(t) ? `${t}.${z.origin}` : t;
}
/** el nombre como se ve en la zona: '@', relativo, o completo con punto */
export function relOf(z: Zone, name: string) {
  if (name === z.origin) return '@';
  if (z.origin && name.endsWith('.' + z.origin)) return name.slice(0, -z.origin.length - 1);
  return dot(name);
}
/** valor de un registro con el punto final cuando es un nombre */
export const valOut = (r: RR) => (r.type === 'A' || r.type === 'AAAA' ? r.value : r.type === 'TXT' ? `"${r.value}"` : r.type === 'MX' ? `${r.pri ?? 10} ${dot(r.value)}` : dot(r.value));

/** ¿se puede poner este registro en la zona? Devuelve el error (en castellano) o ''. `skip` es el índice del que se está editando. */
export function checkRR(z: Zone, rr: RR, skip = -1): string {
  const others = z.rrs.filter((_, i) => i !== skip);
  if (!isName(rr.name) && rr.name !== z.origin) return 'El nombre solo puede llevar letras, números y guiones, separados por puntos.';
  if (!under(rr.name, z.origin)) return `Ese nombre no es de la zona ${z.origin}: aquí solo van nombres que terminen en .${z.origin}.`;
  if (!(Number.isInteger(rr.ttl) && rr.ttl >= 0 && rr.ttl <= 604800)) return 'El TTL son segundos: entre 0 y 604800 (una semana).';
  const v = rr.value.trim();
  if (!v) return 'Falta el valor del registro.';
  if (z.rev && !['PTR', 'NS'].includes(rr.type)) return 'En una zona inversa solo hay registros PTR (y los NS de la zona).';
  if (!z.rev && rr.type === 'PTR') return 'Los PTR van en la zona inversa (10.168.192.in-addr.arpa), no en la directa.';
  switch (rr.type) {
    case 'A':
      if (!isIp(v)) return 'Un registro A guarda una IPv4, como 192.168.10.30.';
      break;
    case 'AAAA':
      if (!isIp6(v)) return 'Un registro AAAA guarda una IPv6, como fd00:10::30.';
      break;
    case 'CNAME':
    case 'NS':
    case 'PTR':
    case 'MX':
      if (isIp(v)) return rr.type === 'MX' ? 'Un MX apunta a un nombre, no a una IP. Crea antes un registro A (correo → 192.168.10.5) y pon aquí ese nombre.' : `Un ${rr.type} apunta a un nombre, no a una IP.`;
      if (!isName(v)) return 'Ese nombre no es válido.';
      if (rr.type === 'MX' && !(Number.isInteger(rr.pri) && rr.pri! >= 0 && rr.pri! <= 65535)) return 'La prioridad de un MX es un número (el más bajo se usa primero), por ejemplo 10.';
      break;
    case 'TXT':
      if (v.length > 255) return 'Un texto TXT tiene como mucho 255 caracteres.';
      break;
  }
  if (rr.type === 'CNAME') {
    if (rr.name === z.origin) return 'No se puede poner un CNAME en el nombre de la zona (@): ahí ya están el SOA y los NS.';
    if (others.some((r) => r.name === rr.name)) return `${rr.name} ya tiene otros registros, y un CNAME tiene que estar solo: bórralos antes o usa otro nombre.`;
    if (v === rr.name) return 'Un alias no puede apuntar a sí mismo.';
  } else if (others.some((r) => r.name === rr.name && r.type === 'CNAME')) return `${rr.name} es un alias (CNAME): no puede tener más registros. Bórralo antes o usa otro nombre.`;
  if (rr.type === 'MX' && others.some((r) => r.name === v && r.type === 'CNAME')) return `Un MX no puede apuntar a un alias (CNAME): ${v} es un CNAME. Apunta al nombre que tiene el registro A.`;
  if (others.some((r) => r.name === rr.name && r.type === rr.type && r.value === v && (rr.type !== 'MX' || r.pri === rr.pri))) return 'Ese registro ya existe.';
  return '';
}
/** sube el número de serie del SOA: AAAAMMDDnn */
export function bump(z: Zone, now: number) {
  const d = dateOf(now);
  const base = d.y * 10000 + d.m * 100 + d.d;
  z.serial = Math.floor(z.serial / 100) === base ? z.serial + 1 : base * 100 + 1;
  return z.serial;
}
/** la zona como archivo de BIND */
export function zoneText(z: Zone): string[] {
  const w = Math.max(6, ...z.rrs.map((r) => relOf(z, r.name).length)) + 2;
  const out = [`$ORIGIN ${dot(z.origin)}`, `$TTL ${z.ttl}`, `${'@'.padEnd(w)}IN  SOA   ${dot(z.mname)} ${dot(z.rname)} (`, `${''.padEnd(w + 10)}${z.serial} ; serie`, `${''.padEnd(w + 10)}7200       ; refresh`, `${''.padEnd(w + 10)}3600       ; retry`, `${''.padEnd(w + 10)}1209600    ; expire`, `${''.padEnd(w + 10)}${String(z.neg).padEnd(10)} ) ; TTL negativo`];
  const order: RType[] = ['NS', 'MX', 'TXT', 'A', 'AAAA', 'CNAME', 'PTR'];
  const sorted = [...z.rrs].sort((a, b) => (a.name === z.origin ? 0 : 1) - (b.name === z.origin ? 0 : 1) || order.indexOf(a.type) - order.indexOf(b.type) || (z.rev ? +relOf(z, a.name) - +relOf(z, b.name) : relOf(z, a.name).localeCompare(relOf(z, b.name))));
  for (const r of sorted) out.push(`${relOf(z, r.name).padEnd(w)}${r.ttl !== z.ttl ? String(r.ttl).padEnd(6) : ''.padEnd(6)}IN  ${r.type.padEnd(7)}${valOut(r)}`);
  return out;
}
