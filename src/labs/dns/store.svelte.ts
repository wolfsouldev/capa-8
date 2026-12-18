// Estado del laboratorio del DNS (módulo 9): la escuela, su servidor DNS, la jerarquía de Internet y el terminal.
import { SvelteSet } from 'svelte/reactivity';
import { SimNet, isIp, type NetSpec, type Peer } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import type { Mark, Say } from '../../engine/arp';
import { lookup, traceFlow, checkRR, bump, zoneText, fqdnIn, relOf, valOut, dot, rrText, clock, dur, dateOf, alive, norm, ipFromRev, revName, isIp6, RTYPES, ROOT_IP, type DScene, type DNode, type QMsg, type LFlow, type RR, type RType, type Zone, type CEntry } from '../../engine/dns';
import { school, WEBS, SRV_IP, WEB_IP, DOM, REV, type SchoolOpt } from './scene';

export interface DnS {
  v: 1;
  sc: DScene;
  /** equipo cuyo terminal se ve */
  term: string;
}
export interface Log {
  id: number;
  who: string;
  ok: boolean;
  txt: string;
  at: number;
}
export function blank(): DnS {
  return { v: 1, sc: school(), term: 'pc-a' };
}
/** un escenario: la escuela con cambios */
export function lab(o: SchoolOpt = {}, s: Partial<Omit<DnS, 'sc'>> = {}): DnS {
  return { v: 1, sc: school(o), term: 'pc-a', ...s };
}

// ---------- estado vivo ----------
export const G = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  /** quién pregunta, qué y de qué tipo (consola del mapa) */
  cli: 'pc-a',
  qname: 'intranet.escuela.lab',
  qtype: 'A' as RType,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  msg: null as QMsg | null,
  msgs: [] as QMsg[],
  msel: null as number | null,
  hist: [] as Log[],
  /** lo que se ve en la vista del servidor: 'z:fwd', 'z:rev', 'cache', 'log', 'opts' */
  tab: 'z:fwd',
  /** la última respuesta, para la barra de arriba del mapa */
  last: null as null | { who: string; q: string; type: RType; res: string; txt: string; src: string; ms: number },
  /** todos los eventos en orden (con repeticiones), para saber qué pasó después de qué */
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

export const sc = () => G.S.sc;
export const node = (id: string) => G.S.sc.nodes.find((n) => n.id === id);
export const server = () => node('srv');
export const zone = (id: string) => server()?.srv?.zones.find((z) => z.id === id);
/** los que preguntan desde el mapa: los equipos de la escuela que no son el servidor */
export const askers = () => G.S.sc.nodes.filter((n) => n.net === 'lan' && !n.srv);
export const nameOf = (id: string) => (id === 'router' ? G.S.sc.router.name : (node(id)?.name ?? id));
export function whoIp(ip: string) {
  if (ip === '127.0.0.1') return 'él mismo';
  const n = G.S.sc.nodes.find((x) => x.ip === ip);
  if (n) return n.net === 'inet' ? (n.srv?.fqdn ?? n.name) : n.name;
  return ip === G.S.sc.router.ip ? 'Router' : '';
}
/** posición de un punto del dibujo: equipo, 'sw', 'router' o 'inet' */
export function pos(id: string) {
  if (id === 'sw') return { x: 292, y: 262 };
  if (id === 'inet') return { x: 690, y: 104 };
  if (id === 'router') return { x: G.S.sc.router.x, y: G.S.sc.router.y };
  const n = node(id);
  return n ? { x: n.x, y: n.y } : { x: 600, y: 300 };
}
/** lo que pone debajo de cada equipo en el mapa */
export function noteOf(n: DNode): { t: string; k: string } {
  if (!n.on) return { t: n.net === 'inet' ? 'caído' : 'apagado', k: 'bad' };
  if (n.srv && n.net === 'lan') return n.srv.on ? { t: `named: caché de ${alive(n.srv.cache, G.S.sc.now).length}`, k: 'ok' } : { t: 'named parado', k: 'bad' };
  if (n.srv) return { t: n.srv.fqdn, k: 'mute' };
  if (n.web) return { t: `web: ${n.web.toLowerCase()}`, k: 'mute' };
  const c = n.os === 'windows' ? alive(n.cache, G.S.sc.now).length : 0;
  if (!n.ns.length) return { t: 'DNS: ninguno', k: 'bad' };
  return { t: `DNS: ${n.ns.join(', ')}${c ? ` (caché ${c})` : ''}`, k: n.ns[0] === SRV_IP ? 'ok' : 'warn' };
}

// ---------- eventos ----------
export function noteFlow(cid: string, f: LFlow, via: string) {
  ev(via);
  ev(`${via}-${cid}`);
  ev(`ask-${cid}-${f.typed}`);
  ev(`ask-${cid}-${f.typed}-${f.res}`);
  ev('res-' + f.res);
  ev('src-' + f.src);
  ev(`ask-${f.typed}-${f.src}`);
  ev('type-' + f.type);
  if (f.res === 'ok') {
    ev(`okq-${cid}-${f.qname}`);
    ev(`got-${f.qname}`);
    ev(`okt-${f.type}-${f.qname}`);
    if (f.src !== 'hosts') ev(`okdns-${cid}-${f.qname}`);
    if (f.ip) ev(`okip-${cid}-${f.qname}-${f.ip}`);
    if (f.ip) ev(`oktyped-${cid}-${f.typed}-${f.ip}`);
    if (f.type === 'PTR') ev(`ptr-ok-${ipFromRev(f.qname)}`);
  }
  if (f.type === 'PTR' && f.res === 'nx') ev(`ptr-nx-${ipFromRev(f.qname)}`);
  for (const id of f.contacted) ev('contact-' + id);
  if (f.src === 'recursion' && f.contacted.length && !f.contacted.includes('root')) ev('skip-root');
  if (f.an.some((r) => r.type === 'CNAME')) ev('cname');
  if (f.tried.length > 1) ev('search-tried');
}
function logHist(l: Omit<Log, 'id' | 'at'>) {
  G.hist = [...G.hist.slice(-7), { ...l, id: G.hist.length ? G.hist[G.hist.length - 1].id + 1 : 1, at: G.S.sc.now }];
}
export const SRC_TXT: Record<string, string> = { hosts: 'del archivo hosts', 'client-cache': 'de la caché de Windows', auth: 'con autoridad (zona propia)', cache: 'de la caché del servidor', recursion: 'preguntando por Internet', ip: 'ya era una IP', none: '' };
export const RES_TXT: Record<string, string> = { ok: '', nx: 'NXDOMAIN: no existe', nodata: 'existe, pero sin registros de ese tipo', servfail: 'SERVFAIL: el servidor no pudo averiguarlo', refused: 'rechazada', timeout: 'sin respuesta (tiempo agotado)', noserver: 'no tiene servidor DNS', down: 'el equipo está apagado' };
export function histOf(cid: string, f: LFlow, how = '') {
  const a = f.an.find((r) => r.type === f.type) ?? f.an.at(-1);
  const txt = f.res === 'ok' ? `${f.qname} → ${a ? rrText(a) : ''} (${SRC_TXT[f.src]}${f.ms ? `, ${f.ms} ms` : ''})` : `${f.qname || f.typed}: ${RES_TXT[f.res]}`;
  logHist({ who: cid, ok: f.res === 'ok', txt: (how ? how + ': ' : '') + txt });
  G.last = { who: cid, q: f.qname || f.typed, type: f.type, res: f.res, txt, src: f.src, ms: f.ms };
}
export function logClock(txt: string, ok = true) {
  logHist({ who: '', ok, txt });
}

// ---------- cambios de configuración (devuelven un error, o '') ----------
function srvLog(line: string) {
  G.S.sc.log.push(`${clock(G.S.sc.now, true)} ${line}`);
  if (G.S.sc.log.length > 80) G.S.sc.log.splice(0, G.S.sc.log.length - 80);
}
export function setService(on: boolean) {
  const s = server()?.srv;
  if (!s || s.on === on) return;
  s.on = on;
  if (!on) s.cache = [];
  srvLog(on ? 'named: starting BIND 9.18.28-1ubuntu (Extended Support Version)' : 'named: shutting down');
  if (on) for (const z of s.zones) srvLog(`zone ${z.origin}/IN: loaded serial ${z.serial}`);
  ev(`service-srv-${on ? 'on' : 'off'}`);
}
export function setRecursion(on: boolean) {
  const s = server()?.srv;
  if (!s) return;
  s.recursion = on;
  srvLog(`config: allow-recursion { ${on ? 'localnets' : 'none'}; } (rndc reconfig)`);
  ev(`recursion-${on ? 'on' : 'off'}`);
}
export function flushSrv() {
  const s = server()?.srv;
  if (!s) return;
  s.cache = [];
  srvLog('received control channel command \'flush\'');
  srvLog('flushing caches in all views succeeded');
  ev('flush-srv');
}
export function setWan(on: boolean) {
  G.S.sc.router.wan = on;
  ev(`wan-${on ? 'on' : 'off'}`);
}
export function toggleOn(id: string) {
  const n = node(id);
  if (!n) return;
  n.on = !n.on;
  ev(`on-${id}-${n.on ? 'si' : 'no'}`);
}
/** los servidores DNS y el dominio de búsqueda de un equipo */
export function setNs(id: string, list: string, search: string): string {
  const n = node(id);
  if (!n) return '';
  const ips = list.split(/[\s,]+/).filter(Boolean);
  if (ips.some((x) => !isIp(x))) return 'Los servidores DNS son IP, separadas por comas: 192.168.10.5';
  const s = norm(search);
  if (s && !/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(s)) return 'El dominio de búsqueda es un nombre como escuela.lab.';
  if (n.ns.join(',') !== ips.join(',')) {
    ev(`ns-${id}-${ips.join(',') || 'none'}`);
    // Windows vacía su caché DNS cuando cambia la configuración de red
    if (n.os === 'windows') n.cache = [];
  }
  if ((n.search ?? '') !== s) ev(`search-${id}-${s || 'none'}`);
  n.ns = ips;
  n.search = s || undefined;
  ev('ns-save');
  return '';
}
export function addHost(id: string, ip: string, name: string): string {
  const n = node(id);
  if (!n) return '';
  ip = ip.trim();
  name = norm(name);
  if (!isIp(ip) && !isIp6(ip)) return 'Primero la IP, luego el nombre: 192.168.10.20 intranet.escuela.lab';
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(name)) return 'Ese nombre no es válido.';
  n.hosts = [...n.hosts.filter(([x]) => x !== name), [name, ip]];
  ev(`hosts-add-${id}-${name}`);
  return '';
}
export function delHost(id: string, name: string) {
  const n = node(id);
  if (!n) return;
  n.hosts = n.hosts.filter(([x]) => x !== name);
  ev(`hosts-del-${id}-${name}`);
}
export function flushClient(id: string) {
  const n = node(id);
  if (!n) return;
  n.cache = [];
  ev(`flush-client-${id}`);
  ev('flushdns');
}

/** formulario de un registro: lo que escribe el alumno */
export interface RRForm {
  name: string;
  type: RType;
  value: string;
  ttl: string;
  pri: string;
}
/** crea un registro (idx < 0) o cambia el de ese índice. Devuelve el error, o ''. */
export function saveRR(zid: string, idx: number, f: RRForm): string {
  const z = zone(zid);
  if (!z) return 'Esa zona no existe.';
  const name = fqdnIn(z, f.name);
  let value = f.value.trim().replace(/^"(.*)"$/, '$1');
  // en la inversa, un nombre sin dominio se completa con el de la escuela (biblioteca → biblioteca.escuela.lab)
  if (['CNAME', 'NS', 'MX', 'PTR'].includes(f.type) && !isIp(value)) value = z.rev && !value.includes('.') ? `${value.toLowerCase()}.${DOM}` : fqdnIn({ ...z, rev: false }, value);
  const ttl = f.ttl.trim() === '' ? z.ttl : Number(f.ttl);
  const rr: RR = { name, type: f.type, value, ttl, ...(f.type === 'MX' ? { pri: f.pri.trim() === '' ? 10 : Number(f.pri) } : {}) };
  const e = checkRR(z, rr, idx);
  if (e) {
    ev('rr-err');
    if (f.type === 'MX' && isIp(value)) ev('rr-err-mx-ip');
    if (/tiene que estar solo|es un alias/.test(e)) ev('rr-err-cname');
    return e;
  }
  const old = idx >= 0 ? z.rrs[idx] : null;
  if (old) z.rrs[idx] = rr;
  else z.rrs.push(rr);
  bump(z, G.S.sc.now);
  srvLog(`zone ${z.origin}/IN: loaded serial ${z.serial}`);
  ev(`rr-${old ? 'edit' : 'add'}-${z.origin}-${name}-${f.type}`);
  ev(`rr-save-${z.id}`);
  return '';
}
export function delRR(zid: string, idx: number) {
  const z = zone(zid);
  const r = z?.rrs[idx];
  if (!z || !r) return;
  z.rrs.splice(idx, 1);
  bump(z, G.S.sc.now);
  srvLog(`zone ${z.origin}/IN: loaded serial ${z.serial}`);
  ev(`rr-del-${z.origin}-${r.name}-${r.type}`);
}

// ---------- el terminal ----------
const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
export const termHost = () => node(G.S.term) ?? askers()[0];
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const p2 = (n: number) => String(n).padStart(2, '0');
const digWhen = (t: number) => {
  const d = dateOf(t);
  return `${WD[d.dow]} ${MON[d.m - 1]} ${d.d} ${p2(d.h)}:${p2(d.mi)}:${p2(d.s)} CST ${d.y}`;
};
/** el último resultado de una búsqueda hecha desde el terminal, para ping y curl */
let pending: { name: string; fq: string; src: string; win?: boolean } | null = null;

export function termNet(): SimNet {
  const h = termHost();
  const S = G.S.sc;
  const lan: Peer[] = [
    ...S.nodes.filter((x) => x.net === 'lan' && x.id !== h?.id).map((x): Peer => ({ ip: x.ip, name: slug(x.name), mac: '52:54:00:10:00:' + x.ip.split('.')[3].padStart(2, '0').slice(-2), up: x.on, dns: !!x.srv?.on, ports: x.web ? { 80: { svc: 'http', http: { status: 200, reason: 'OK', server: 'nginx', title: x.web } }, 22: { svc: 'ssh' } } : x.srv ? { 53: { svc: 'domain' }, 22: { svc: 'ssh' } } : undefined })),
    { ip: S.router.ip, name: '_gateway', mac: 'c4:ad:34:10:00:01', up: true },
  ];
  const wan: Peer[] = [
    ...WEBS.map((w) => ({ ip: w.ip, name: w.name, up: true, ports: { 80: { svc: 'http', http: { status: 301, reason: 'Moved Permanently', server: w.server } }, 443: { svc: 'https', http: { status: 200, reason: 'OK', server: w.server, title: w.title } } } })),
    ...S.nodes.filter((x) => x.net === 'inet').map((x) => ({ ip: x.ip, name: x.srv?.fqdn, up: x.on, dns: true })),
  ];
  const spec: NetSpec = {
    hostname: slug(h?.name ?? 'pc'),
    user: h?.srv ? 'admin' : 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:10:00:' + (h?.ip.split('.')[3] ?? '1').padStart(2, '0').slice(-2), ip: h?.ip, prefix: 24, up: !!h?.on, carrier: !!h?.on, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true, dhcp: !h?.srv && !h?.web },
    gw: h?.gw,
    dns: h?.ns ?? [],
    search: h?.search,
    lan,
    internet: S.router.wan,
    wan,
    hops: [
      { ip: '10.20.0.1', ms: 4.1 },
      { ip: '203.0.113.254', name: 'core1.isp.example', ms: 17.6 },
    ],
    zone: {},
    hosts: {},
    lanMs: 0.5,
    wanMs: 31,
  };
  return new SimNet(spec);
}

/** ejecuta una búsqueda desde el terminal: actualiza la escena, la lista de mensajes y el historial */
function runQ(h: DNode, name: string, type: RType, mode: 'sys' | 'dig' | 'nslookup' | 'host', o: { server?: string; search?: boolean; norec?: boolean } = {}, how = ''): LFlow {
  const f = lookup(G.S.sc, h.id, name, type, mode, o);
  G.S.sc = f.sc;
  if (f.msgs.length) {
    G.msgs = f.msgs;
    G.msg = f.msgs.at(-1) ?? null;
    G.msel = null;
  }
  noteFlow(h.id, f, 'term-q');
  histOf(h.id, f, how);
  return f;
}
const typeArg = (s: string) => (RTYPES as string[]).concat('SOA').includes(s.toUpperCase()) ? (s.toUpperCase() as RType) : null;
const rrLine = (r: RR): Line => L([dot(r.name).padEnd(30), 'val'], `${String(r.ttl).padEnd(8)}IN  `, [r.type.padEnd(6), 'key'], [valOut(r), r.type === 'A' || r.type === 'AAAA' ? 'hl' : 'val']);
const DIGV = 'DiG 9.18.28-0ubuntu0.24.04.1-Ubuntu';

/** la salida de dig */
function digOut(h: DNode, f: LFlow, argLine: string, short: boolean): Chunk[] {
  const srvIp = f.server ?? h.ns[0] ?? '';
  const wait = Math.min(2600, 300 + f.ms / 3);
  if (f.res === 'timeout' || f.res === 'refused' || f.res === 'noserver' || f.res === 'down') {
    if (f.res === 'noserver' || f.res === 'down') return [{ lines: [L([`;; no servers could be reached`, 'err'])], wait: 600 }];
    const why = f.res === 'timeout' ? 'timed out' : 'connection refused';
    const err = [0, 1, 2].map(() => L([`;; communications error to ${srvIp}#53: ${why}`, 'err']));
    return [
      { lines: err.slice(0, 1), wait: f.res === 'timeout' ? 1800 : 200 },
      { lines: err.slice(1), wait: f.res === 'timeout' ? 2400 : 200 },
      { lines: short ? [] : [L(''), L([`; <<>> ${DIGV} <<>> ${argLine}`, 'mute']), L([';; global options: +cmd', 'mute']), L([';; no servers could be reached', 'err'])], wait: 300 },
    ];
  }
  const rm = [...f.msgs].reverse().find((m) => m.qr && m.to === h.id);
  if (short) return [{ lines: f.an.map((r) => L([valOut(r), r.type === 'A' || r.type === 'AAAA' ? 'hl' : 'val'])), wait }];
  const status = f.rcode ?? 'NOERROR';
  const flags = rm?.flags.join(' ') ?? 'qr rd ra';
  const auth = f.res === 'ok' ? [] : f.ns;
  const lines: Line[] = [
    L([`; <<>> ${DIGV} <<>> ${argLine}`, 'mute']),
    L([';; global options: +cmd', 'mute']),
    L(';; Got answer:'),
    L(';; ->>HEADER<<- opcode: QUERY, status: ', [status, status === 'NOERROR' ? 'ok' : 'err'], `, id: ${parseInt(rm?.id ?? '0x1', 16)}`),
    L(';; flags: ', [flags, 'key'], `; QUERY: 1, ANSWER: ${f.an.length}, AUTHORITY: ${auth.length}, ADDITIONAL: 1`),
    ...(f.noRa && status === 'REFUSED' ? [L([';; WARNING: recursion requested but not available', 'warn'])] : []),
    L(''),
    L([';; QUESTION SECTION:', 'mute']),
    L([`;${dot(f.qname)}`.padEnd(38), 'val'], `IN  ${f.type}`),
  ];
  if (f.an.length) lines.push(L(''), L([';; ANSWER SECTION:', 'mute']), ...f.an.map(rrLine));
  if (auth.length) lines.push(L(''), L([';; AUTHORITY SECTION:', 'mute']), ...auth.map(rrLine));
  lines.push(L(''), L([`;; Query time: ${f.ms} msec`, 'mute']), L([`;; SERVER: ${srvIp}#53(${srvIp}) (UDP)`, 'mute']), L([`;; WHEN: ${digWhen(G.S.sc.now)}`, 'mute']), L([`;; MSG SIZE  rcvd: ${40 + f.qname.length + f.an.length * 16 + auth.length * 48}`, 'mute']));
  return [{ lines, wait }];
}

function dig(h: DNode, args: string[]): RunResult {
  let server: string | undefined;
  let type: RType | null = null;
  let name = '';
  let short = false,
    trace = false,
    search = false,
    norec = false,
    rev = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('@')) server = a.slice(1) === 'localhost' ? '127.0.0.1' : a.slice(1);
    else if (a === '+short') short = true;
    else if (a === '+trace') trace = true;
    else if (a === '+search') search = true;
    else if (a === '+norecurse' || a === '+norec') norec = true;
    else if (a === '-x') rev = true;
    else if (a === '-t' && args[i + 1]) type = typeArg(args[++i]);
    else if (a.startsWith('+') || a.startsWith('-')) continue;
    else if (!name && !typeArg(a)) name = a;
    else if (typeArg(a) && !type && name) type = typeArg(a);
    else if (!name) name = a;
  }
  if (!name) return one('dig', args, [L(['Uso: dig nombre [tipo] [@servidor] [+short] [+trace], o dig -x IP', 'err'])], false);
  if (rev && !isIp(name)) return one('dig', args, [L([`dig: '${name}' is not a legal IPv4 address`, 'err'])], false);
  if (server && !isIp(server) && server !== '127.0.0.1') return one('dig', args, [L([`dig: couldn't get address for '${server}': not found`, 'err'])], false);
  const t: RType = rev ? 'PTR' : (type ?? 'A');
  ev('dig');
  if (short) ev('dig-short');
  if (rev) ev('dig-x');
  if (type) ev('dig-type-' + type);
  if (trace) {
    const f = traceFlow(G.S.sc, h.id, name, t);
    G.S.sc = f.sc;
    G.msgs = f.msgs;
    G.msg = f.msgs.at(-1) ?? null;
    ev('dig-trace');
    if (f.res === 'ok') ev('dig-trace-ok');
    if (f.res === 'timeout') return res('dig', args, [{ lines: [L([`;; communications error to ${f.server}#53: timed out`, 'err']), L([';; no servers could be reached', 'err'])], wait: 3000 }], false);
    const out: Chunk[] = [{ lines: [L([`; <<>> ${DIGV} <<>> ${args.join(' ')}`, 'mute']), L([';; global options: +cmd', 'mute']), L([`.`.padEnd(30), 'val'], `${'518400'.padEnd(8)}IN  `, ['NS'.padEnd(6), 'key'], ['a.root-servers.net.', 'val']), L([`;; Received 239 bytes from ${f.server}#53(${f.server}) in 1 ms`, 'mute']), L('')], wait: 300 }];
    for (const m of f.msgs.filter((x) => x.qr && x.from !== f.serverId)) {
      const n = node(m.from);
      const recs = m.kind === 'referral' ? m.ns : m.an.length ? m.an : m.ns;
      out.push({ lines: [...recs.map(rrLine), ...(m.kind === 'nx' ? [L([`;; NXDOMAIN`, 'err'])] : []), L([`;; Received ${60 + recs.length * 30} bytes from ${m.sip}#53(${n?.srv?.fqdn ?? m.sip}) in ${n?.lat ?? 30} ms`, 'mute']), L('')], wait: 500 + (n?.lat ?? 30) * 6 });
    }
    if (f.res === 'servfail') out.push({ lines: [L([';; no servers could be reached (un servidor de la cadena no contesta)', 'err'])], wait: 1500 });
    return res('dig', args, out, f.res === 'ok');
  }
  const f = runQ(h, name, t, 'dig', { server, search, norec }, rev ? `dig -x ${name}` : `dig ${name}${type ? ' ' + type : ''}`);
  ev(`dig-${f.typed}`);
  ev(`dig-${f.res}`);
  if (rev) ev(`dig-x-${f.res}`);
  if (f.an.some((r) => r.type === 'CNAME')) ev('dig-cname');
  return res('dig', args, digOut(h, f, args.join(' '), short), f.res === 'ok' || f.res === 'nx' || f.res === 'nodata');
}

/** nslookup: igual en Linux y en Windows, con su forma de escribir */
function nslookup(h: DNode, args: string[]): RunResult {
  let type: RType = 'A';
  const rest: string[] = [];
  for (const a of args) {
    const m = /^-(?:type|query|q|querytype)=(\w+)$/i.exec(a);
    if (m) type = typeArg(m[1]) ?? 'A';
    else if (!a.startsWith('-')) rest.push(a);
  }
  const [name, server] = rest;
  const win = h.os === 'windows';
  if (!name) return one('nslookup', args, [L([win ? 'Uso: nslookup nombre [servidor]   (el modo interactivo no está en el simulador)' : 'Uso: nslookup nombre [servidor]', 'err'])], false);
  const t: RType = isIp(name) ? 'PTR' : type;
  const f = runQ(h, name, t, 'nslookup', { server }, `nslookup ${name}`);
  ev('nslookup');
  ev(`nslookup-${f.res}`);
  if (t === 'PTR') ev('nslookup-ptr');
  if (t !== 'A') ev('nslookup-type-' + t);
  const sIp = f.server ?? server ?? h.ns[0] ?? '';
  const wait = Math.min(2400, 250 + f.ms / 3);
  if (win) {
    // Windows pregunta primero el nombre del servidor (PTR de su IP)
    const ptr = zone('rev')?.rrs.find((r) => r.type === 'PTR' && r.name === revName(sIp))?.value;
    const sName = server ? (ptr ?? 'UnKnown') : (ptr ?? 'UnKnown');
    if (f.res === 'timeout' || (f.res === 'refused' && !f.rcode) || f.res === 'noserver')
      return res('nslookup', args, [{ lines: [L(['Tiempo de espera de DNS agotado.', 'err']), L(['    timeout was 2 seconds.', 'mute']), L(`Servidor:  UnKnown`), L(`Address:  ${sIp}`), L(''), L([`*** Se agotó el tiempo de espera de la solicitud a UnKnown.`, 'err'])], wait: 2400 }], false);
    const head = [L(`Servidor:  ${sName}`), L(`Address:  ${sIp}`), L('')];
    if (f.res === 'nx') return res('nslookup', args, [{ lines: [...head, L([`*** ${sName} no encuentra ${name}: Non-existent domain`, 'err'])], wait }], false);
    if (f.res === 'servfail') return res('nslookup', args, [{ lines: [...head, L([`*** ${sName} no encuentra ${name}: Server failed`, 'err'])], wait }], false);
    if (f.res === 'refused') return res('nslookup', args, [{ lines: [...head, L([`*** ${sName} no encuentra ${name}: Query refused`, 'err'])], wait }], false);
    if (f.res === 'nodata') return res('nslookup', args, [{ lines: [...head, L(`Nombre:  ${f.qname}`)], wait }]);
    const lines: Line[] = [...head, ...(f.aa ? [] : [L(['Respuesta no autoritativa:', 'mute'])])];
    if (t === 'A' || t === 'AAAA') {
      const ips = f.an.filter((r) => r.type === t);
      const cn = f.an.filter((r) => r.type === 'CNAME');
      lines.push(L('Nombre:  ', [ips[0]?.name ?? f.qname, 'val']), L(ips.length > 1 ? 'Addresses:  ' : 'Address:  ', [ips.map((r) => r.value).join('\n          '), 'hl']));
      if (cn.length) lines.push(L('Aliases:  ', [cn.map((r) => r.name).join(', '), 'val']));
    } else for (const r of f.an) lines.push(r.type === 'MX' ? L(`${r.name}\tMX preference = ${r.pri}, mail exchanger = `, [r.value, 'hl']) : r.type === 'PTR' ? L(`Nombre:  `, [r.value, 'hl']) : r.type === 'NS' ? L(`${r.name}\tnameserver = `, [r.value, 'hl']) : r.type === 'TXT' ? L(`${r.name}\ttext =\n\n\t"`, [r.value, 'hl'], '"') : L(`${r.name}\t${r.type} = `, [r.value, 'hl']));
    if (t === 'PTR') lines.push(L(`Address:  ${name}`));
    return res('nslookup', args, [{ lines, wait }]);
  }
  if (f.res === 'timeout' || f.res === 'noserver') return res('nslookup', args, [{ lines: [L([';; connection timed out; no servers could be reached', 'err'])], wait: 3000 }], false);
  if (f.res === 'refused' && !f.rcode) return res('nslookup', args, [{ lines: [L([`;; communications error to ${sIp}#53: connection refused`, 'err']), L([';; no servers could be reached', 'err'])], wait: 400 }], false);
  const head = [L(`Server:\t\t${sIp}`), L(`Address:\t${sIp}#53`), L('')];
  if (f.res !== 'ok' && f.res !== 'nodata') return res('nslookup', args, [{ lines: [...head, L([`** server can't find ${name}: ${f.rcode ?? 'SERVFAIL'}`, 'err'])], wait }], false);
  if (f.res === 'nodata') return res('nslookup', args, [{ lines: [...head, L([`*** Can't find ${f.qname}: No answer`, 'warn'])], wait }]);
  const lines: Line[] = [...head, ...(f.aa ? [] : [L(['Non-authoritative answer:', 'mute'])])];
  for (const r of f.an) {
    if (r.type === 'CNAME') lines.push(L(`${r.name}\tcanonical name = `, [dot(r.value), 'val']));
    else if (r.type === 'A' || r.type === 'AAAA') lines.push(L(`Name:\t${r.name}`), L('Address: ', [r.value, 'hl']));
    else if (r.type === 'MX') lines.push(L(`${r.name}\tmail exchanger = `, [`${r.pri} ${dot(r.value)}`, 'hl']));
    else if (r.type === 'PTR') lines.push(L(`${r.name}\tname = `, [dot(r.value), 'hl']));
    else if (r.type === 'NS') lines.push(L(`${r.name}\tnameserver = `, [dot(r.value), 'hl']));
    else if (r.type === 'TXT') lines.push(L(`${r.name}\ttext = `, [`"${r.value}"`, 'hl']));
  }
  return res('nslookup', args, [{ lines, wait }]);
}

function host(h: DNode, args: string[]): RunResult {
  let type: RType | null = null;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-t' && args[i + 1]) type = typeArg(args[++i]);
    else if (!args[i].startsWith('-')) rest.push(args[i]);
  }
  const [name, server] = rest;
  if (!name) return one('host', args, [L(['Uso: host nombre [servidor], host -t MX nombre o host IP', 'err'])], false);
  const t: RType = isIp(name) ? 'PTR' : (type ?? 'A');
  const f = runQ(h, name, t, 'host', { server }, `host ${name}`);
  ev('host');
  const wait = Math.min(2000, 250 + f.ms / 3);
  if (f.res === 'timeout' || f.res === 'noserver' || (f.res === 'refused' && !f.rcode)) return res('host', args, [{ lines: [L([';; connection timed out; no servers could be reached', 'err'])], wait: 3000 }], false);
  if (f.res === 'nx' || f.res === 'servfail' || f.res === 'refused') return res('host', args, [{ lines: [L([`Host ${f.qname} not found: ${f.rcode === 'NXDOMAIN' ? '3(NXDOMAIN)' : f.rcode === 'SERVFAIL' ? '2(SERVFAIL)' : '5(REFUSED)'}`, 'err'])], wait }], false);
  const lines: Line[] = f.an.map((r) => (r.type === 'CNAME' ? L(`${r.name} is an alias for `, [dot(r.value), 'val']) : r.type === 'A' ? L(`${r.name} has address `, [r.value, 'hl']) : r.type === 'AAAA' ? L(`${r.name} has IPv6 address `, [r.value, 'hl']) : r.type === 'MX' ? L(`${r.name} mail is handled by `, [`${r.pri} ${dot(r.value)}`, 'hl']) : r.type === 'PTR' ? L(`${r.name} domain name pointer `, [dot(r.value), 'hl']) : r.type === 'NS' ? L(`${r.name} name server `, [dot(r.value), 'hl']) : L(`${r.name} descriptive text `, [`"${r.value}"`, 'hl'])));
  if (!type && t === 'A' && f.res === 'ok') {
    // host sin -t también pregunta AAAA y MX
    const fq = f.qname;
    for (const extra of ['AAAA', 'MX'] as RType[]) {
      const g = lookup(G.S.sc, h.id, fq + '.', extra, 'host');
      G.S.sc = g.sc;
      for (const r of g.an.filter((x) => x.type === extra)) lines.push(extra === 'AAAA' ? L(`${r.name} has IPv6 address `, [r.value, 'hl']) : L(`${r.name} mail is handled by `, [`${r.pri} ${dot(r.value)}`, 'hl']));
    }
  }
  if (f.res === 'nodata') lines.push(L([`${f.qname} has no ${t} record`, 'mute']));
  return res('host', args, [{ lines, wait }]);
}

const WIN_HOSTS = 'C:\\Windows\\System32\\drivers\\etc\\hosts';
function hostsFile(h: DNode): Line[] {
  const win = h.os === 'windows';
  const head = win
    ? [L(['# Copyright (c) 1993-2009 Microsoft Corp.', 'mute']), L(['#', 'mute']), L(['# Este es un ejemplo de archivo HOSTS usado por Microsoft TCP/IP para Windows.', 'mute']), L(['#', 'mute']), L(['# localhost se resuelve dentro del propio DNS.', 'mute']), L(['#\t127.0.0.1       localhost', 'mute']), L('')]
    : [L('127.0.0.1\tlocalhost'), L(`127.0.1.1\t${slug(h.name)}.${DOM} ${slug(h.name)}`), L(''), L(['# The following lines are desirable for IPv6 capable hosts', 'mute']), L('::1     ip6-localhost ip6-loopback')];
  return [...head, ...h.hosts.map(([n, ip]) => L([ip.padEnd(16), 'hl'], [n, 'val']))];
}
function resolvConf(h: DNode): Line[] {
  return [
    L(['# Generado por el cliente DHCP (dhclient). No lo edites a mano: se reescribe al renovar.', 'mute']),
    ...h.ns.map((ip) => L(['nameserver ', 'key'], [ip, 'hl'])),
    ...(h.search ? [L(['search ', 'key'], [h.search, 'val'])] : []),
    ...(h.ns.length ? [] : [L(['(no hay ninguna línea nameserver: el equipo no sabe a quién preguntar)', 'err'])]),
  ];
}
const TYPE_N: Record<string, number> = { A: 1, NS: 2, CNAME: 5, SOA: 6, PTR: 12, MX: 15, TXT: 16, AAAA: 28 };
function displayDns(h: DNode): Line[] {
  const now = G.S.sc.now;
  const dots = (t: string) => `    ${t} `.padEnd(36, '. ').slice(0, 36) + ': ';
  const out: Line[] = [L(''), L('Configuración IP de Windows'), L('')];
  const cache = alive(h.cache, now);
  for (const [n, ip] of h.hosts) out.push(L(`    ${n}`), L('    ----------------------------------------'), L(dots('Nombre de registro'), n), L(dots('Tipo de registro'), '1'), L(dots('Período de vida'), '86400'), L(dots('Sección'), 'respuesta'), L(dots('Un registro (host)'), [ip, 'hl']), L(['    (sale del archivo hosts)', 'mute']), L(''));
  for (const e of cache) {
    out.push(L(`    ${e.name}`), L('    ----------------------------------------'));
    if (!e.rrs.length) {
      out.push(L([e.rcode === 'NXDOMAIN' ? '    Nombre no existe.' : `    No hay registros de tipo ${e.type}`, 'err']), L(''));
      continue;
    }
    for (const r of e.rrs)
      out.push(
        L(dots('Nombre de registro'), r.name),
        L(dots('Tipo de registro'), String(TYPE_N[r.type] ?? 1)),
        L(dots('Período de vida'), [String(e.exp - now), 'key']),
        L(dots('Longitud de datos'), r.type === 'A' ? '4' : r.type === 'AAAA' ? '16' : '8'),
        L(dots('Sección'), 'respuesta'),
        L(dots(r.type === 'A' ? 'Un registro (host)' : r.type === 'CNAME' ? 'Registro CNAME' : `Registro ${r.type}`), [r.value, 'hl']),
        L(''),
      );
  }
  if (!cache.length && !h.hosts.length) out.push(L(['    (la caché está vacía)', 'mute']));
  return out;
}
function winIpconfig(h: DNode, all: boolean): Line[] {
  const dots = (t: string) => `   ${t} `.padEnd(48, '. ').slice(0, 48) + ': ';
  const out: Line[] = [L(''), L('Configuración IP de Windows'), L('')];
  if (all) out.push(L(dots('Nombre de host'), slug(h.name)), L(dots('Sufijo DNS principal'), ''), L(dots('Lista de búsqueda de sufijos DNS'), h.search ?? ''), L(''));
  out.push(L('Adaptador de Ethernet Ethernet:'), L(''));
  if (!h.on) return [...out, L(dots('Estado de los medios'), 'medios desconectados')];
  out.push(L(dots('Sufijo DNS específico para la conexión'), h.search ?? ''));
  if (all) out.push(L(dots('DHCP habilitado'), 'sí'));
  out.push(L(dots('Dirección IPv4'), [h.ip, 'hl']), L(dots('Máscara de subred'), '255.255.255.0'), L(dots('Puerta de enlace predeterminada'), h.gw ?? ''));
  if (all) out.push(L(dots('Servidores DNS'), [h.ns.join('\n' + ''.padEnd(50)) || '(ninguno)', 'hl']));
  return out;
}

/** ping desde Windows, por nombre o por IP */
function winPing(h: DNode, dst: string): Chunk[] {
  let ip = dst;
  let shown = dst;
  if (!isIp(dst)) {
    const f = runQ(h, dst, 'A', 'sys', {}, `ping ${dst}`);
    ev('win-ping-src-' + f.src);
    if (f.res !== 'ok' || !f.ip) {
      ev(`win-ping-fail-${f.qname}`);
      ev('term-ping-fail');
      return [{ lines: [L([`La solicitud de ping no pudo encontrar el host ${dst}. Compruebe el nombre y vuelva a intentarlo.`, 'err'])], wait: f.res === 'timeout' ? 2600 : 300 }];
    }
    ip = f.ip;
    shown = f.qname;
  }
  const n = termNet();
  const head = { lines: [L(''), L(`Haciendo ping a ${shown !== ip ? `${shown} [${ip}]` : ip} con 32 bytes de datos:`)], wait: 200 };
  const lines: Chunk[] = [];
  let ok = 0;
  for (let k = 0; k < 4; k++) {
    const r = n.ping(ip);
    if (r.ok) {
      ok++;
      lines.push({ lines: [L(`Respuesta desde ${ip}: bytes=32 tiempo${r.ms < 1 ? '<1m' : `=${Math.round(r.ms)}ms`} TTL=${r.ttl}`)], wait: 500 });
    } else if (r.why === 'host-unreach') lines.push({ lines: [L([`Respuesta desde ${h.ip}: Host de destino inaccesible.`, 'err'])], wait: 900 });
    else lines.push({ lines: [L(['Tiempo de espera agotado para esta solicitud.', 'err'])], wait: 1200 });
  }
  lines.push({ lines: [L(''), L(`Estadísticas de ping para ${ip}:`), L(`    Paquetes: enviados = 4, recibidos = ${ok}, perdidos = ${4 - ok}`), L(`    (${(4 - ok) * 25}% perdidos),`)], wait: 200 });
  const fq = shown;
  ev(ok ? `win-ping-ok-${fq}` : `win-ping-fail-${fq}`);
  ev(ok ? 'term-ping-ok' : 'term-ping-fail');
  return [head, ...lines];
}

function namedStatus(h: DNode): Line[] {
  const s = h.srv!;
  return [L([s.on ? '● ' : '○ ', s.on ? 'ok' : 'mute'], 'named.service - BIND Domain Name Server'), L('     Loaded: loaded (/lib/systemd/system/named.service; enabled)'), L('     Active: ', s.on ? ['active (running)', 'ok'] : ['inactive (dead)', 'err']), ...G.S.sc.log.slice(-3).map((l) => L([l, 'mute']))];
}
function optionsFile(h: DNode): Line[] {
  const s = h.srv!;
  return [
    L('options {'),
    L('        directory "/var/cache/bind";'),
    L('        listen-on { any; };'),
    L(['        // a quién le hace el trabajo de buscar nombres de fuera', 'mute']),
    L('        recursion ', [s.recursion ? 'yes' : 'no', s.recursion ? 'ok' : 'err'], ';'),
    L('        allow-recursion { ', [s.recursion ? 'localnets' : 'none', s.recursion ? 'ok' : 'err'], '; };'),
    L(['        // sin forwarders: pregunta él mismo, empezando por la raíz (named.root)', 'mute']),
    L('        dnssec-validation auto;'),
    L('};'),
  ];
}
function cacheDump(h: DNode): Line[] {
  const now = G.S.sc.now;
  const c = alive(h.srv!.cache, now);
  const d = dateOf(now);
  return [
    L([';', 'mute']),
    L([`; Cache dump of view '_default' (cache _default)`, 'mute']),
    L([';', 'mute']),
    L(`$DATE ${d.y}${p2(d.m)}${p2(d.d)}${p2(d.h)}${p2(d.mi)}${p2(d.s)}`),
    ...c.flatMap((e) => (e.rrs.length ? [L([e.type === 'NS' ? '; glue (referencia)' : '; answer', 'mute']), ...e.rrs.map((r) => L([dot(r.name).padEnd(28), 'val'], `${String(e.exp - now).padEnd(8)}`, [r.type.padEnd(6), 'key'], [valOut(r), 'hl']))] : [L(['; negative', 'mute']), L([dot(e.name).padEnd(28), 'val'], `${String(e.exp - now).padEnd(8)}`, [`\\-${e.type}`, 'err'], [`  ;-$${e.rcode}`, 'mute'])])),
    ...(c.length ? [] : [L(['; (la caché está vacía)', 'mute'])]),
  ];
}
const ZFILE: Record<string, string> = { '/etc/bind/db.escuela.lab': 'fwd', '/etc/bind/db.192.168.10': 'rev' };

/** órdenes propias del laboratorio; las demás las resuelve el intérprete normal con termNet() */
export function termPre(lineIn: string, net: SimNet): RunResult | null {
  const words = lineIn.trim().match(/"[^"]*"|'[^']*'|\S+/g)?.map((w) => w.replace(/^["']|["']$/g, '')) ?? [];
  let [cmd, ...args] = words;
  if (!cmd) return null;
  let sudo = false;
  if (cmd === 'sudo') {
    sudo = true;
    [cmd, ...args] = args;
    if (!cmd) return null;
  }
  pending = null;
  const h = termHost();
  if (!h) return null;
  const lc = cmd.toLowerCase();

  // ---- Windows ----
  if (h.os === 'windows') {
    if (lc === 'help' || lc === 'ayuda')
      return one('help', args, [
        L(['Órdenes de este equipo (Windows):', 'mute']),
        ...[
          ['nslookup <nombre>', 'pregunta al servidor DNS'],
          ['nslookup -type=MX <dominio>', 'otros tipos de registro'],
          ['ping <nombre>', 'resuelve el nombre (hosts, caché, DNS) y hace ping'],
          ['ipconfig /displaydns', 'la caché DNS de Windows'],
          ['ipconfig /flushdns', 'vacía esa caché'],
          ['ipconfig /all', 'servidores DNS y sufijo de búsqueda'],
          [`type ${WIN_HOSTS}`, 'el archivo hosts'],
          ['cls', 'limpia la pantalla'],
        ].map(([c, d]) => L([c.padEnd(30), 'key'], [d, 'mute'])),
      ]);
    if (lc === 'cls' || lc === 'clear') return { cmd, args, chunks: [], ok: true, clear: true };
    if (lc === 'ipconfig') {
      const a = (args[0] ?? '').toLowerCase();
      if (a === '/displaydns') {
        ev('displaydns');
        return one(cmd, args, displayDns(h));
      }
      if (a === '/flushdns') {
        flushClient(h.id);
        return one(cmd, args, [L(''), L('Configuración IP de Windows'), L(''), L(['Se vació correctamente la caché de resolución de DNS.', 'ok'])], true, 300);
      }
      if (a === '/all') {
        ev('ipconfig-all');
        return one(cmd, args, winIpconfig(h, true));
      }
      if (!a) {
        ev('ipconfig');
        return one(cmd, args, winIpconfig(h, false));
      }
      return one(cmd, args, [L([`Error: no se reconoce la opción ${args[0]}. Prueba /all, /displaydns o /flushdns.`, 'err'])], false);
    }
    if (lc === 'nslookup') return nslookup(h, args);
    if (lc === 'ping') {
      const dst = args.find((x) => !x.startsWith('-') && !/^\d+$/.test(x));
      if (!dst) return one(cmd, args, [L(['Uso: ping intranet.escuela.lab', 'err'])], false);
      return res(cmd, args, winPing(h, dst));
    }
    if (lc === 'type' || lc === 'more') {
      const f = (args[0] ?? '').toLowerCase();
      if (f.endsWith('\\etc\\hosts') || f === 'hosts') {
        ev('hosts-file');
        return one(cmd, args, hostsFile(h));
      }
      return one(cmd, args, [L(['El sistema no puede encontrar el archivo especificado.', 'err'])], false);
    }
    return one(cmd, args, [L([`"${cmd}" no se reconoce como un comando interno o externo,`, 'err']), L(['programa o archivo por lotes ejecutable.', 'err']), L(['Este equipo es Windows. Escribe ', 'mute'], ['help', 'key'], [' para ver lo que hay.', 'mute'])], false);
  }

  // ---- Linux ----
  if (cmd === 'help') {
    const Hs: [string, string][] = h.srv
      ? [
          ['dig @localhost <nombre>', 'pregúntale a este mismo servidor'],
          ['cat /etc/bind/db.escuela.lab', 'el archivo de la zona directa'],
          ['cat /etc/bind/db.192.168.10', 'el de la zona inversa'],
          ['named-checkzone escuela.lab /etc/bind/db.escuela.lab', 'comprueba la zona'],
          ['cat /etc/bind/named.conf.options', 'recursión y opciones'],
          ['sudo journalctl -u named', 'el registro de consultas'],
          ['sudo rndc dumpdb -cache', 'vuelca la caché (luego: cat /var/cache/bind/named_dump.db)'],
          ['sudo rndc flush', 'vacía la caché'],
          ['systemctl status named', '¿está en marcha? (sudo systemctl stop|start named)'],
        ]
      : [
          ['dig <nombre> [tipo]', 'pregunta al DNS y enseña la respuesta entera'],
          ['dig +short <nombre>', 'solo la respuesta'],
          ['dig +trace <nombre>', 'de la raíz hacia abajo, paso a paso'],
          ['dig -x <ip>', 'al revés: de la IP al nombre (PTR)'],
          ['nslookup <nombre>', 'lo mismo, más corto'],
          ['host <nombre>', 'aún más corto'],
          ['getent hosts <nombre>', 'como lo resuelve el sistema (hosts primero)'],
          ['ping <nombre>', 'resuelve el nombre y hace ping'],
          ['cat /etc/resolv.conf', 'a qué servidor DNS pregunta'],
          ['cat /etc/hosts', 'el archivo hosts'],
        ];
    return one('help', args, [L(['Órdenes de este laboratorio:', 'mute']), ...Hs.map(([c, d]) => L([c.padEnd(Math.max(32, c.length + 2)), 'key'], [d, 'mute'])), L(['clear'.padEnd(32), 'key'], ['limpia la pantalla', 'mute'])]);
  }
  if (cmd === 'dig') return dig(h, args);
  if (cmd === 'nslookup') return nslookup(h, args);
  if (cmd === 'host') return host(h, args);
  if (cmd === 'getent' && args[0] === 'hosts') {
    const name = args[1];
    if (!name) return one(cmd, args, [], false);
    const f = runQ(h, name, 'A', 'sys', {}, `getent hosts ${name}`);
    ev('getent');
    ev('getent-' + f.src);
    if (f.res !== 'ok') return res(cmd, args, [{ lines: [L([`(sin salida: el sistema no encuentra ${name}; código de salida 2)`, 'mute'])], wait: f.res === 'timeout' ? 2600 : 300 }], false);
    return res(cmd, args, [{ lines: [L([f.ip!.padEnd(16), 'hl'], f.qname)], wait: 200 }]);
  }
  if (cmd === 'cat' && args[0] === '/etc/resolv.conf') {
    ev('resolv');
    return one(cmd, args, resolvConf(h));
  }
  if (cmd === 'cat' && args[0] === '/etc/hosts') {
    ev('hosts-file');
    return one(cmd, args, hostsFile(h));
  }
  if ((cmd === 'ping' || cmd === 'curl') && args.length) {
    const dst0 = args.filter((x) => !x.startsWith('-') && !/^\d+$/.test(x)).at(-1) ?? '';
    const dst = cmd === 'curl' ? dst0.replace(/^https?:\/\//, '').replace(/[/:].*$/, '') : dst0;
    if (dst && !isIp(dst) && dst !== 'localhost') {
      const f = runQ(h, dst, 'A', 'sys', {}, `${cmd} ${dst}`);
      ev(`${cmd}-src-${f.src}`);
      if (f.res !== 'ok' || !f.ip) {
        ev(`${cmd}-fail-${f.qname}`);
        ev(`${cmd}-noname`);
        const why = f.res === 'nx' ? 'Name or service not known' : 'Temporary failure in name resolution';
        return cmd === 'ping' ? res(cmd, args, [{ lines: [L([`ping: ${dst}: ${why}`, 'err'])], wait: f.res === 'timeout' ? 2600 : 300 }], false) : res(cmd, args, [{ lines: [L([`curl: (6) Could not resolve host: ${dst}`, 'err'])], wait: f.res === 'timeout' ? 2600 : 300 }], false);
      }
      // el intérprete normal hace el resto con la IP que ha salido
      net.s.hosts = { ...(net.s.hosts ?? {}), [dst]: f.ip };
      pending = { name: dst, fq: f.qname, src: f.src };
      return null;
    }
    return null;
  }

  // ---- el servidor (BIND) ----
  const srvOnly = (what: string) => one(cmd, args, [L([`${what}: esto se hace en el Servidor DNS. Elige su terminal arriba.`, 'err'])], false);
  if (cmd === 'rndc') {
    if (!h.srv) return srvOnly('rndc');
    if (!sudo) return one(cmd, args, [L(['rndc: open: /etc/bind/rndc.key: permission denied', 'err']), L(['Usa ', 'mute'], ['sudo rndc …', 'key'])], false);
    if (!h.srv.on) return one(cmd, args, [L(['rndc: connect failed: 127.0.0.1#953: connection refused', 'err']), L(['(named está parado)', 'mute'])], false);
    if (args[0] === 'flush') {
      flushSrv();
      ev('rndc-flush');
      return one(cmd, args, []);
    }
    if (args[0] === 'dumpdb') {
      ev('rndc-dump');
      return one(cmd, args, [L(['(caché volcada en /var/cache/bind/named_dump.db: míralo con cat)', 'mute'])]);
    }
    if (args[0] === 'reload') {
      ev('rndc-reload');
      return one(cmd, args, [L('server reload successful')]);
    }
    if (args[0] === 'status') return one(cmd, args, [L('version: BIND 9.18.28-1ubuntu (Extended Support Version)'), L(`number of zones: ${h.srv.zones.length + 101} (99 automatic)`), L(`recursive clients: 0/900/1000`), L('server is up and running')]);
    return one(cmd, args, [L(['Uso en el simulador: sudo rndc flush | dumpdb -cache | reload | status', 'err'])], false);
  }
  if (cmd === 'cat' && args[0] === '/var/cache/bind/named_dump.db') {
    if (!h.srv) return one(cmd, args, [L([`cat: ${args[0]}: No existe el archivo o el directorio`, 'err'])], false);
    ev('cache-dump');
    return one(cmd, args, cacheDump(h));
  }
  if (cmd === 'cat' && args[0] && ZFILE[args[0]]) {
    if (!h.srv) return one(cmd, args, [L([`cat: ${args[0]}: No existe el archivo o el directorio`, 'err']), L(['Los archivos de zona están en el Servidor DNS.', 'mute'])], false);
    const z = zone(ZFILE[args[0]])!;
    ev('zonefile');
    return one(cmd, args, zoneText(z).map((l) => (l.startsWith('$') ? L([l, 'key']) : /; serie/.test(l) ? L([l, 'hl']) : L(l))));
  }
  if (cmd === 'cat' && args[0] === '/etc/bind/named.conf.options') {
    if (!h.srv) return srvOnly('named.conf.options');
    ev('options-file');
    return one(cmd, args, optionsFile(h));
  }
  if (cmd === 'named-checkzone') {
    if (!h.srv) return srvOnly('named-checkzone');
    const [zn, file] = args;
    const z = zn === DOM ? zone('fwd') : zn === REV ? zone('rev') : undefined;
    if (!z || !file || ZFILE[file] !== z.id) return one(cmd, args, [L([`Uso: named-checkzone ${DOM} /etc/bind/db.escuela.lab`, 'err'])], false);
    ev('checkzone');
    return one(cmd, args, [L(`zone ${z.origin}/IN: loaded serial `, [String(z.serial), 'hl']), L(['OK', 'ok'])], true, 300);
  }
  if ((cmd === 'journalctl' && args.some((a) => a === 'named' || a === 'bind9')) || (cmd === 'tail' && args.some((a) => a.includes('query')))) {
    if (!h.srv) return one(cmd, args, [L(['-- No entries --', 'mute']), L(['Este equipo no es el servidor DNS.', 'mute'])]);
    if (!sudo && cmd === 'journalctl') return one(cmd, args, [L(['Hint: You are currently not seeing messages from other users and the system.', 'warn']), L(['Usa ', 'mute'], ['sudo journalctl -u named', 'key'])], false);
    ev('qlog');
    const lines = G.S.sc.log.slice(-24);
    if (!lines.length) return one(cmd, args, [L(['-- No entries --', 'mute'])]);
    return one(
      cmd,
      args,
      lines.map((l) => {
        const [t, ...rest] = l.split(' ');
        const m = rest.slice(1).join(' ');
        return L([`${t} ${rest[0]} ns1 named[702]: `, 'mute'], [m, /denied|SERVFAIL|shutting/.test(m) ? 'err' : /loaded|starting|succeeded/.test(m) ? 'ok' : '']);
      }),
    );
  }
  if (cmd === 'systemctl' && args.some((a) => a.startsWith('named') || a.startsWith('bind9'))) {
    if (!h.srv) return one(cmd, args, [L(['Unit named.service could not be found.', 'err'])], false);
    const v = args[0];
    if (v === 'status') {
      ev('named-status');
      return one(cmd, args, namedStatus(h));
    }
    if (v === 'stop' || v === 'start' || v === 'restart') {
      if (!sudo) return one(cmd, args, [L([`Failed to ${v} named.service: Access denied`, 'err']), L(['Usa ', 'mute'], ['sudo', 'key'])], false);
      if (v === 'restart') setService(false);
      setService(v !== 'stop');
      return one(cmd, args, [], true, 400);
    }
  }
  return null;
}

export function termRan(r: RunResult) {
  if (r.cmd === 'ip' && (r.args[0] === 'a' || r.args[0]?.startsWith('addr'))) ev('ip-a');
  if (pending && (r.cmd === 'ping' || r.cmd === 'curl')) {
    ev(`${r.cmd}-${r.ok ? 'ok' : 'fail'}-${pending.fq}`);
    ev(`${r.cmd}-${r.ok ? 'ok' : 'fail'}`);
    if (r.cmd === 'ping' && pending.src === 'hosts') ev('ping-hosts');
    pending = null;
  }
  ev('term-' + r.cmd);
}

export { clock, dur, alive, relOf, valOut, dot, rrText, zoneText, fqdnIn, RTYPES, ROOT_IP, SRV_IP, WEB_IP, DOM, REV };
export type { Zone, CEntry, RR, RType };
