// Motor de TCP y UDP (módulo 10). Servicios que escuchan en puertos, el cortafuegos de cada equipo, el saludo
// en tres pasos, los datos con su número de secuencia y su ACK, las retransmisiones, el cierre con FIN o RST y
// los datagramas UDP. TS puro (sin Svelte), testeable.
//
// Los números de secuencia son relativos, como los enseña Wireshark: el primero de cada lado es 0. Los de verdad
// empiezan en un número al azar (`isn`).

export type Proto = 'tcp' | 'udp';
export type Bind = '0.0.0.0' | '127.0.0.1';
export type App = 'http' | 'https' | 'ssh' | 'mysql' | 'dns' | 'ntp' | 'telnet' | 'redis' | 'notas' | 'chat' | 'smb' | 'rpc' | 'cups' | 'resolved' | 'llmnr' | 'raw';
export interface Listen {
  proto: Proto;
  port: number;
  addr: Bind;
}
export interface Svc {
  id: string;
  /** nombre para personas: «Servidor web» */
  name: string;
  /** el proceso que se ve en ss -p */
  proc: string;
  unit: string;
  app: App;
  on: boolean;
  ls: Listen[];
  pid: number;
  /** del sistema: no se toca desde el panel */
  sys?: boolean;
  desc: string;
}
export type Act = 'allow' | 'drop' | 'reject';
export interface Rule {
  act: Act;
  proto: Proto | 'any';
  port: number;
  /** solo desde esta IP */
  from?: string;
}
export interface Fw {
  on: boolean;
  /** lo que se hace con lo que no casa con ninguna regla */
  def: 'allow' | 'drop';
  rules: Rule[];
}
export interface THost {
  id: string;
  name: string;
  fqdn: string;
  ip: string;
  os: 'linux' | 'windows';
  on: boolean;
  svcs: Svc[];
  fw: Fw;
  /** rango de puertos efímeros */
  eph: [number, number];
  /** el próximo puerto efímero que se dará */
  next: number;
}
export type TState = 'CLOSED' | 'LISTEN' | 'SYN-SENT' | 'SYN-RECEIVED' | 'ESTABLISHED' | 'FIN-WAIT-1' | 'FIN-WAIT-2' | 'TIME-WAIT' | 'CLOSE-WAIT' | 'LAST-ACK';
/** qué se pierde en la próxima operación: el primero que sale del cliente, la respuesta o el último ACK */
export type Lose = 'none' | 'ida' | 'vuelta' | 'ack';
export type Res = 'ok' | 'refused' | 'timeout' | 'unreach' | 'icmp' | 'down' | 'closed' | 'reset' | 'none';

export interface TSeg {
  n: number;
  proto: 'tcp' | 'udp' | 'icmp';
  /** cs: del cliente al servidor; sc: al revés */
  dir: 'cs' | 'sc';
  sip: string;
  sport: number;
  dip: string;
  dport: number;
  flags: string[];
  seq: number;
  ack: number;
  len: number;
  win: number;
  opts?: string;
  /** lo que lleva dentro, en corto */
  data?: string;
  /** milisegundos desde el primer segmento de la conexión */
  t: number;
  lost?: boolean;
  /** se perdió por el cortafuegos (no por la red) */
  fw?: boolean;
  retx?: boolean;
  dup?: boolean;
  icmp?: string;
  /** estados del cliente y del servidor después de este segmento */
  st: [TState, TState];
  note: string;
  /** pasó un rato antes de este segmento */
  gap?: string;
}
export interface Conn {
  id: number;
  proto: Proto;
  app: App;
  cli: string;
  cip: string;
  cport: number;
  prog: string;
  srv: string;
  sip: string;
  sport: number;
  /** el servicio que la atiende */
  svc?: string;
  cs: TState;
  ss: TState;
  /** siguiente número de secuencia de cada lado (relativo) */
  cseq: number;
  sseq: number;
  isn: [number, number];
  segs: TSeg[];
  res: Res;
  /** segundo del reloj en que acaba el TIME-WAIT y qué lado lo tiene */
  tw?: number;
  twSide?: 'c' | 's';
  at: number;
  bytes: [number, number];
}
export interface TLog {
  t: number;
  host: string;
  src: string;
  txt: string;
  k?: 'ok' | 'bad' | '';
}
export interface TScene {
  /** segundos desde el lunes 14 de diciembre de 2026 a las 08:00 */
  now: number;
  hosts: THost[];
  conns: Conn[];
  seq: number;
  log: TLog[];
}
export interface TFlow {
  sc: TScene;
  conn: Conn;
  /** índice del primer segmento nuevo */
  from: number;
  res: Res;
  txt: string;
  /** la regla del cortafuegos que decidió (-1: la política por defecto) */
  rule?: number;
  act?: Act;
  /** lo que contestó el programa (para curl, dig, ntpdate…) */
  reply?: string;
}

// ---------- puertos conocidos ----------
export const PORTS: Record<string, string> = {
  '20/tcp': 'ftp-data', '21/tcp': 'ftp', '22/tcp': 'ssh', '23/tcp': 'telnet', '25/tcp': 'smtp', '53/tcp': 'domain', '53/udp': 'domain',
  '67/udp': 'bootps', '68/udp': 'bootpc', '69/udp': 'tftp', '80/tcp': 'http', '110/tcp': 'pop3', '123/udp': 'ntp', '135/tcp': 'msrpc',
  '137/udp': 'netbios-ns', '139/tcp': 'netbios-ssn', '143/tcp': 'imap', '161/udp': 'snmp', '389/tcp': 'ldap', '443/tcp': 'https', '443/udp': 'https',
  '445/tcp': 'microsoft-ds', '514/udp': 'syslog', '587/tcp': 'submission', '631/tcp': 'ipp', '993/tcp': 'imaps', '995/tcp': 'pop3s', '1194/udp': 'openvpn',
  '3306/tcp': 'mysql', '3389/tcp': 'ms-wbt-server', '5353/udp': 'mdns', '5355/udp': 'llmnr', '5432/tcp': 'postgresql', '6379/tcp': 'redis', '8080/tcp': 'http-alt', '8088/tcp': 'radan-http',
};
export const svcName = (port: number, proto: Proto) => PORTS[`${port}/${proto}`] ?? '';
/** puertos que mira nmap si no le dices cuáles (un resumen de sus 1000 más comunes) */
export const TOP: number[] = [21, 22, 23, 25, 53, 80, 110, 111, 135, 139, 143, 443, 445, 587, 631, 993, 995, 1723, 3306, 3389, 5432, 5900, 6379, 8080, 8088, 8443];

export const RTO_SYN = 1000;
export const RTO_DATA = 200;
export const TIME_WAIT = 60;
export const MSS = 1448;

// ---------- utilidades ----------
const p2 = (n: number) => String(n).padStart(2, '0');
const WDAY = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
/** la hora del reloj del laboratorio: «lun 08:00:15» */
export function clock(now: number, secs = true) {
  const d = Math.floor(now / 86400),
    r = now % 86400;
  const h = 8 + Math.floor(r / 3600),
    m = Math.floor((r % 3600) / 60),
    s = Math.floor(r % 60);
  return `${WDAY[(d + Math.floor(h / 24)) % 7]} ${p2(h % 24)}:${p2(m)}${secs ? ':' + p2(s) : ''}`;
}
/** fecha para los registros de nginx: 14/Dec/2026:08:00:15 +0000 */
export function stamp(now: number) {
  const d = 14 + Math.floor((now + 8 * 3600) / 86400),
    r = (now + 8 * 3600) % 86400;
  return `${d}/Dec/2026:${p2(Math.floor(r / 3600))}:${p2(Math.floor((r % 3600) / 60))}:${p2(Math.floor(r % 60))} +0000`;
}
/** milisegundos en corto: 0,4 ms; 1 s; 2,5 s */
export function ms(t: number) {
  if (t >= 1000) return `${String(+(t / 1000).toFixed(t % 1000 ? 1 : 0)).replace('.', ',')} s`;
  return `${String(+t.toFixed(t < 10 ? 2 : 1)).replace('.', ',')} ms`;
}
export const hostOf = (sc: TScene, id: string) => sc.hosts.find((h) => h.id === id);
export const hostByIp = (sc: TScene, ip: string) => sc.hosts.find((h) => h.ip === ip);
export const isLoop = (ip: string) => /^127\./.test(ip);
const clone = (sc: TScene): TScene => JSON.parse(JSON.stringify(sc));
function seedOf(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** lo que hace el cortafuegos de `h` con algo que llega de `from` a `port` */
export function fwEval(h: THost, proto: Proto, port: number, from: string): { act: Act; rule: number } {
  if (!h.fw.on || isLoop(from) || from === h.ip) return { act: 'allow', rule: -1 };
  const k = h.fw.rules.findIndex((r) => (r.proto === 'any' || r.proto === proto) && r.port === port && (!r.from || r.from === from));
  if (k >= 0) return { act: h.fw.rules[k].act, rule: k };
  return { act: h.fw.def, rule: -1 };
}
/** quién escucha en `proto/port` de `h` para un paquete dirigido a `dip` */
export function listener(h: THost, proto: Proto, port: number, dip: string): { svc?: Svc; local?: Svc } {
  for (const s of h.svcs) {
    if (!s.on) continue;
    for (const l of s.ls) if (l.proto === proto && l.port === port && (l.addr === '0.0.0.0' || l.addr === dip || (isLoop(l.addr) && isLoop(dip)))) return { svc: s };
  }
  // alguien escucha, pero solo en 127.0.0.1
  const local = h.svcs.find((s) => s.on && s.ls.some((l) => l.proto === proto && l.port === port && isLoop(l.addr)));
  return { local };
}
/** el siguiente puerto efímero de un equipo */
function ephemeral(h: THost) {
  const p = h.next;
  const step = h.os === 'windows' ? 1 : 2 + (seedOf(h.id + p) % 7);
  h.next = p + step > h.eph[1] ? h.eph[0] : p + step;
  return p;
}
function slog(sc: TScene, host: string, src: string, txt: string, k: TLog['k'] = '') {
  sc.log.push({ t: sc.now, host, src, txt, k });
  if (sc.log.length > 120) sc.log.splice(0, sc.log.length - 120);
}
export const fwTxt = (r: Rule) => `${r.act === 'allow' ? 'permitir' : r.act === 'drop' ? 'descartar' : 'rechazar'} ${r.port}${r.proto === 'any' ? '' : '/' + r.proto}${r.from ? ` desde ${r.from}` : ''}`;
const DROPS = (h: THost) => (h.os === 'windows' ? [0, 3000, 9000] : [0, 1000, 3000, 7000]);

// ---------- lo que dice cada programa ----------
interface Talk {
  /** el servidor habla primero, nada más conectar */
  banner?: [string, number];
  req?: [string, number];
  resp?: [string, number];
  log?: (c: Conn) => [string, string];
  reply?: string;
}
export const SRV_SOFT: Record<string, string> = { http: 'nginx/1.22.1', notas: 'Node.js', https: 'nginx/1.22.1' };
function talk(app: App, prog: string, _host?: THost): Talk {
  const ua = prog === 'curl' ? 'curl/8.5.0' : prog === 'msedge.exe' ? 'Mozilla/5.0 (Windows NT 10.0) Edg/131.0' : 'Mozilla/5.0 (X11; Linux x86_64) Firefox/133.0';
  switch (app) {
    case 'http':
      return { req: ['GET / HTTP/1.1', 78], resp: ['HTTP/1.1 200 OK (la intranet)', 857], log: (c) => ['nginx', `${c.cip} - - [{t}] "GET / HTTP/1.1" 200 612 "-" "${ua}"`], reply: '200 OK' };
    case 'notas':
      return { req: ['GET / HTTP/1.1', 78], resp: ['HTTP/1.1 200 OK (notas de clase)', 1204], log: (c) => ['notas', `GET / desde ${c.cip}: 200`], reply: '200 OK' };
    case 'https':
      return { req: ['TLS ClientHello', 517], resp: ['TLS ServerHello y certificado', 1448], reply: 'TLS' };
    case 'ssh':
      return { banner: [`SSH-2.0-OpenSSH_9.2p1 Debian-2+deb12u3`, 40], req: ['SSH-2.0-OpenSSH_9.6p1 Ubuntu-3ubuntu13', 41], resp: ['KEXINIT: acordar el cifrado', 1080], reply: 'SSH' };
    case 'mysql':
      return { banner: ['saludo: 5.5.5-10.11.6-MariaDB', 95], req: ['login (usuario notas)', 88], resp: ['OK', 11], reply: 'MariaDB' };
    case 'telnet':
      return { banner: ['Debian GNU/Linux 12  srv login:', 37], req: ['alumno', 8], resp: ['Password:', 10], reply: 'telnet' };
    case 'redis':
      return { req: ['PING', 14], resp: ['+PONG', 7], reply: 'PONG' };
    case 'dns':
      return { req: ['¿escuela.lab A?', 42], resp: ['escuela.lab A 192.168.10.5', 58], reply: 'escuela.lab. 3600 IN A 192.168.10.5' };
    case 'ntp':
      return { req: ['NTP: modo cliente, ¿qué hora es?', 48], resp: ['NTP: la hora del servidor', 48], reply: 'hora' };
    case 'chat':
      return { req: ['hola', 5] };
    default:
      return { req: ['datos', 32] };
  }
}
/** el programa que contesta según el puerto, aunque no sea el suyo de siempre */
export function appOf(svc: Svc | undefined, port: number, proto: Proto): App {
  if (svc) {
    if (svc.app === 'http' && port === 443) return 'https';
    return svc.app;
  }
  const n = svcName(port, proto);
  return n === 'http' ? 'http' : n === 'https' ? 'https' : n === 'ssh' ? 'ssh' : n === 'mysql' ? 'mysql' : n === 'domain' ? 'dns' : n === 'ntp' ? 'ntp' : n === 'telnet' ? 'telnet' : n === 'redis' ? 'redis' : 'raw';
}

// ---------- construir una conexión ----------
function newConn(sc: TScene, c: THost, dst: string, proto: Proto, port: number, prog: string): Conn {
  const loop = isLoop(dst) || dst === c.ip;
  const s = loop ? c : hostByIp(sc, dst);
  const cip = isLoop(dst) ? '127.0.0.1' : c.ip;
  const k = ++sc.seq;
  const sd = seedOf(`${c.id}-${dst}-${port}-${k}`);
  return {
    id: k,
    proto,
    app: 'raw',
    cli: c.id,
    cip,
    cport: ephemeral(c),
    prog,
    srv: s?.id ?? '',
    sip: dst,
    sport: port,
    cs: 'CLOSED',
    ss: 'CLOSED',
    cseq: 0,
    sseq: 0,
    isn: [sd % 4000000000, Math.imul(sd, 2654435761) >>> 2],
    segs: [],
    res: 'none',
    at: sc.now,
    bytes: [0, 0],
  };
}
/** un ayudante para ir añadiendo segmentos con su reloj */
function writer(c: Conn, loop: boolean) {
  let t = c.segs.length ? c.segs[c.segs.length - 1].t : 0;
  const one = loop ? 0.02 : 0.21;
  let n = c.segs.length;
  let jit = seedOf(String(c.id));
  const j = () => {
    jit = Math.imul(jit ^ (jit >>> 13), 1274126177) >>> 0;
    return (jit % 60) / 1000;
  };
  return {
    seg(dir: 'cs' | 'sc', flags: string[], o: Partial<TSeg> & { note: string; st: [TState, TState] }, wait = 0) {
      t += wait ? wait : n ? one + j() : 0;
      const cs = dir === 'cs';
      const s: TSeg = {
        n: ++n,
        proto: c.proto,
        dir,
        sip: cs ? c.cip : c.sip,
        sport: cs ? c.cport : c.sport,
        dip: cs ? c.sip : c.cip,
        dport: cs ? c.sport : c.cport,
        flags,
        seq: 0,
        ack: 0,
        len: 0,
        win: cs ? 64240 : 65160,
        t: Math.round(t * 1000) / 1000,
        ...o,
      };
      c.segs.push(s);
      c.cs = s.st[0];
      c.ss = s.st[1];
      return s;
    },
    /** tiempo que tarda el servidor en preparar la respuesta */
    think(x: number) {
      t += x;
    },
  };
}
const kept = (sc: TScene) => {
  // no guardar más de 14 conexiones viejas: las cerradas más antiguas se olvidan
  const dead = sc.conns.filter((c) => c.cs === 'CLOSED' && c.ss !== 'ESTABLISHED' && c.ss !== 'CLOSE-WAIT' && c.ss !== 'LAST-ACK' && c.ss !== 'FIN-WAIT-2' && c.ss !== 'TIME-WAIT');
  while (sc.conns.length > 14 && dead.length) {
    const x = dead.shift()!;
    sc.conns.splice(sc.conns.indexOf(x), 1);
  }
};
const flow = (sc: TScene, c: Conn, from: number, res: Res, txt: string, o: Partial<TFlow> = {}): TFlow => {
  c.res = res;
  return { sc, conn: c, from, res, txt, ...o };
};

// ---------- TCP: conectar ----------
export interface ConnOpt {
  lose?: Lose;
  prog?: string;
}
export function connect(sc0: TScene, cid: string, dst: string, port: number, o: ConnOpt = {}): TFlow {
  const sc = clone(sc0);
  const c = hostOf(sc, cid)!;
  const prog = o.prog ?? 'nc';
  const cn = newConn(sc, c, dst, 'tcp', port, prog);
  sc.conns.push(cn);
  kept(sc);
  if (!c.on) return flow(sc, cn, 0, 'down', `${c.name} está apagado.`);
  const s = hostOf(sc, cn.srv);
  const loop = cn.cip === '127.0.0.1' || cn.srv === cn.cli;
  const W = writer(cn, loop);
  const win = c.os === 'windows';
  if (!s || !s.on) {
    // nadie contesta al ARP: el SYN ni siquiera sale
    return flow(sc, cn, 0, 'unreach', `Nadie tiene la IP ${dst} en la red (¿está apagado?). El SYN ni sale: el ARP no obtiene respuesta. <b>No route to host</b>.`);
  }
  const fw = fwEval(s, 'tcp', port, cn.cip);
  const L = listener(s, 'tcp', port, dst);
  const SYN = (o2: Partial<TSeg> & { note: string }, wait = 0) => W.seg('cs', ['SYN'], { seq: 0, ack: 0, opts: 'MSS 1460, SACK, escala de ventana', st: ['SYN-SENT', L.svc && fw.act === 'allow' ? 'LISTEN' : 'CLOSED'], ...o2 }, wait);
  // ---- el cortafuegos lo tira: el cliente reintenta, cada vez esperando el doble ----
  if (fw.act === 'drop') {
    const at = DROPS(c);
    at.forEach((x, k) => SYN({ lost: true, fw: true, retx: k > 0, note: k ? `Otra vez el SYN, ${k + 1}.ª vez. Tampoco contesta nadie.` : `El SYN llega al servidor, pero su cortafuegos lo tira sin avisar (${fw.rule >= 0 ? `regla ${fw.rule + 1}: ${fwTxt(s.fw.rules[fw.rule])}` : 'política por defecto: descartar'}).`, gap: k ? `${ms(x - at[k - 1])} sin respuesta: reenvía el SYN` : undefined }, k ? x - at[k - 1] : 0));
    slog(sc, s.id, 'kernel', `[UFW BLOCK] IN=eth0 OUT= SRC=${cn.cip} DST=${dst} PROTO=TCP SPT=${cn.cport} DPT=${port} SYN`, 'bad');
    cn.cs = 'CLOSED';
    cn.ss = 'CLOSED';
    const total = win ? '21 s' : 'unos 2 minutos (127 s)';
    return flow(sc, cn, 0, 'timeout', `Ningún SYN tiene respuesta. ${c.name} reintenta esperando cada vez el doble y se rinde a los ${total}: <b>tiempo agotado</b> (timed out). Así se ve un puerto <b>filtrado</b> por un cortafuegos.`, { act: 'drop', rule: fw.rule });
  }
  // ---- rechazado: RST, sea del cortafuegos o porque nadie escucha ----
  if (fw.act === 'reject' || !L.svc) {
    const why =
      fw.act === 'reject'
        ? `el cortafuegos lo rechaza (regla ${fw.rule + 1}: ${fwTxt(s.fw.rules[fw.rule])}) y contesta con RST`
        : L.local
          ? `<b>${L.local.proc}</b> escucha en el ${port}, pero solo en <code>127.0.0.1</code>: para quien llega por la red no hay nadie. El sistema contesta RST`
          : `nadie escucha en el puerto ${port} de ${s.name}. El sistema contesta con RST: «aquí no hay nadie»`;
    const tries = win ? [0, 500, 1000] : [0];
    tries.forEach((x, k) => {
      SYN({ retx: k > 0, note: k ? `Windows insiste: otro SYN (${k + 1}.º).` : `${c.name} pide conexión al puerto ${port}.`, gap: k ? `${ms(x - tries[k - 1])}: Windows vuelve a probar` : undefined }, k ? x - tries[k - 1] : 0);
      W.seg('sc', ['RST', 'ACK'], { seq: 0, ack: 1, win: 0, st: ['CLOSED', 'CLOSED'], note: `RST: ${why}.` });
    });
    if (fw.act === 'reject') slog(sc, s.id, 'kernel', `[UFW BLOCK] IN=eth0 OUT= SRC=${cn.cip} DST=${dst} PROTO=TCP SPT=${cn.cport} DPT=${port} SYN (rechazado)`, 'bad');
    return flow(sc, cn, 0, 'refused', `${fw.act === 'reject' ? 'El cortafuegos rechaza' : L.local ? `${L.local.proc} solo escucha en 127.0.0.1 y` : 'Nadie escucha en ese puerto:'} la respuesta es un RST al momento: <b>conexión rechazada</b> (Connection refused). El equipo está, pero esa puerta está <b>cerrada</b>.`, { act: fw.act, rule: fw.rule });
  }
  // ---- el saludo en tres pasos ----
  const svc = L.svc;
  cn.svc = svc.id;
  cn.app = appOf(svc, port, 'tcp');
  const lose = o.lose ?? 'none';
  if (lose === 'ida') {
    SYN({ lost: true, note: 'El SYN se pierde por el camino.' });
    SYN({ retx: true, note: 'Pasa 1 s sin respuesta: el cliente reenvía el SYN.', gap: '1 s sin SYN-ACK: reenvía el SYN' }, RTO_SYN);
  } else SYN({ note: `SYN: «quiero conectar al puerto ${port}». El cliente elige un número de secuencia inicial (aquí, 0) y dice su MSS: 1460 bytes por segmento como mucho.` });
  const synack = (o2: Partial<TSeg> & { note: string }, wait = 0) => W.seg('sc', ['SYN', 'ACK'], { seq: 0, ack: 1, opts: 'MSS 1460, SACK, escala de ventana', st: ['SYN-SENT', 'SYN-RECEIVED'], ...o2 }, wait);
  if (lose === 'vuelta') {
    synack({ lost: true, note: 'El SYN-ACK se pierde.' });
    SYN({ retx: true, note: 'El cliente no ha recibido nada: al segundo reenvía el SYN.', gap: '1 s sin SYN-ACK: reenvía el SYN' }, RTO_SYN);
    synack({ retx: true, note: 'El servidor reconoce el SYN repetido y vuelve a mandar su SYN-ACK.' });
  } else synack({ note: `SYN-ACK: el servidor acepta. Pone su propio número inicial (0) y confirma con <b>ack 1</b>: «recibí tu SYN, espero tu byte 1».` });
  const ack3 = (o2: Partial<TSeg> & { note: string; st: [TState, TState] }, wait = 0) => W.seg('cs', ['ACK'], { seq: 1, ack: 1, ...o2 }, wait);
  if (lose === 'ack') {
    ack3({ lost: true, st: ['ESTABLISHED', 'SYN-RECEIVED'], note: 'El ACK final se pierde. El cliente ya se cree conectado; el servidor sigue esperando.' });
    synack({ retx: true, st: ['ESTABLISHED', 'SYN-RECEIVED'], note: 'Al servidor no le llega el ACK: al segundo reenvía el SYN-ACK.', gap: '1 s sin ACK: el servidor reenvía el SYN-ACK' }, RTO_SYN);
    ack3({ dup: true, st: ['ESTABLISHED', 'ESTABLISHED'], note: 'El cliente vuelve a confirmar. Ya están los dos en ESTABLISHED.' });
  } else ack3({ st: ['ESTABLISHED', 'ESTABLISHED'], note: 'ACK: el cliente confirma con ack 1. Tres segmentos y los dos lados están en <b>ESTABLISHED</b>: ya pueden mandar datos.' });
  cn.cseq = 1;
  cn.sseq = 1;
  const tk = talk(cn.app, prog, s);
  if (svc.app === 'ssh') slog(sc, s.id, `sshd[${2200 + cn.id}]`, `Connection from ${cn.cip} port ${cn.cport} on ${dst} port ${port} rdomain ""`, 'ok');
  if (svc.app === 'chat') slog(sc, s.id, 'nc', `Connection received on ${hostByIp(sc, cn.cip)?.fqdn ?? cn.cip} ${cn.cport}`, 'ok');
  // ---- algunos servidores hablan primero ----
  if (tk.banner) {
    W.think(0.3);
    W.seg('sc', ['PSH', 'ACK'], { seq: 1, ack: 1, len: tk.banner[1], data: tk.banner[0], st: ['ESTABLISHED', 'ESTABLISHED'], note: `En ${cn.app === 'ssh' ? 'SSH' : cn.app === 'mysql' ? 'MariaDB' : 'telnet'} el servidor habla primero: manda su saludo (${tk.banner[1]} bytes, seq 1).` });
    W.seg('cs', ['ACK'], { seq: 1, ack: 1 + tk.banner[1], st: ['ESTABLISHED', 'ESTABLISHED'], note: `El cliente confirma: ack ${1 + tk.banner[1]} = 1 + ${tk.banner[1]} bytes recibidos.` });
    cn.sseq += tk.banner[1];
    cn.bytes[1] += tk.banner[1];
  }
  const txt = `Conectado: ${hostOf(sc, cn.cli)?.name} <code>${cn.cip}:${cn.cport}</code> con ${s.name} <code>${dst}:${port}</code>, que atiende <b>${svc.proc}</b>. ${lose !== 'none' ? 'Se perdió un segmento, pero TCP lo reenvió y nadie se enteró. ' : ''}Tardó ${ms(cn.segs.at(-1)!.t)}.`;
  return flow(sc, cn, 0, 'ok', txt, { act: 'allow', rule: fw.rule, reply: tk.banner?.[0] });
}

// ---------- TCP: mandar datos ----------
const live = (c: Conn) => c.proto === 'tcp' && c.cs === 'ESTABLISHED' && c.ss === 'ESTABLISHED';
export function send(sc0: TScene, id: number, o: { lose?: Lose; data?: string } = {}): TFlow {
  const sc = clone(sc0);
  const cn = sc.conns.find((x) => x.id === id)!;
  const from = cn.segs.length;
  if (!live(cn)) return flow(sc, cn, from, 'closed', 'Esa conexión ya no está abierta.');
  const s = hostOf(sc, cn.srv)!;
  const W = writer(cn, cn.cli === cn.srv);
  const tk = talk(cn.app, cn.prog, s);
  const req: [string, number] = o.data != null ? [o.data, o.data.length + 1] : (tk.req ?? ['datos', 32]);
  const resp = o.data != null ? undefined : tk.resp;
  const lose = o.lose ?? 'none';
  const E: [TState, TState] = ['ESTABLISHED', 'ESTABLISHED'];
  const q0 = cn.cseq,
    r0 = cn.sseq;
  const sendReq = (x: Partial<TSeg> & { note: string }, wait = 0) => W.seg('cs', ['PSH', 'ACK'], { seq: q0, ack: r0, len: req[1], data: req[0], st: E, ...x }, wait);
  if (lose === 'ida') {
    sendReq({ lost: true, note: `Los datos (${req[1]} bytes) se pierden.` });
    sendReq({ retx: true, note: `No llega el ACK: a los ${RTO_DATA} ms el cliente reenvía el mismo segmento, con el mismo seq ${q0}.`, gap: `${RTO_DATA} ms sin ACK: retransmite` }, RTO_DATA);
  } else sendReq({ note: `El cliente manda ${req[1]} bytes con <b>seq ${q0}</b>: son sus bytes del ${q0} al ${q0 + req[1] - 1}.` });
  cn.cseq += req[1];
  cn.bytes[0] += req[1];
  if (resp) {
    W.think(cn.app === 'http' || cn.app === 'notas' ? 0.35 : 0.2);
    const sendResp = (x: Partial<TSeg> & { note: string }, wait = 0) => W.seg('sc', ['PSH', 'ACK'], { seq: r0, ack: cn.cseq, len: resp[1], data: resp[0], st: E, ...x }, wait);
    if (lose === 'vuelta') {
      sendResp({ lost: true, note: 'La respuesta se pierde.' });
      sendResp({ retx: true, note: `Al servidor no le llega el ACK: a los ${RTO_DATA} ms reenvía la respuesta.`, gap: `${RTO_DATA} ms sin ACK: el servidor retransmite` }, RTO_DATA);
    } else sendResp({ note: `El servidor contesta (${resp[1]} bytes, seq ${r0}) y en el mismo segmento confirma: <b>ack ${cn.cseq}</b> = ${q0} + ${req[1]}. «Lo tengo todo hasta el ${cn.cseq - 1}; espero el ${cn.cseq}».` });
    cn.sseq += resp[1];
    cn.bytes[1] += resp[1];
    const ackF = (x: Partial<TSeg> & { note: string }, wait = 0) => W.seg('cs', ['ACK'], { seq: cn.cseq, ack: cn.sseq, st: E, ...x }, wait);
    if (lose === 'ack') {
      ackF({ lost: true, note: 'El ACK del cliente se pierde.' });
      sendResp({ retx: true, note: `El servidor no sabe si llegó: a los ${RTO_DATA} ms reenvía la respuesta.`, gap: `${RTO_DATA} ms sin ACK: el servidor retransmite` }, RTO_DATA);
      ackF({ dup: true, note: `El cliente ya tenía esos bytes: <b>descarta el duplicado</b> y vuelve a confirmar con ack ${cn.sseq}.` });
    } else ackF({ note: `El cliente confirma: <b>ack ${cn.sseq}</b> = ${r0} + ${resp[1]}.` });
    const lg = tk.log?.(cn);
    if (lg) slog(sc, s.id, lg[0], lg[1].replace('{t}', stamp(sc.now)), 'ok');
  } else {
    // nadie contesta con datos: solo un ACK
    const ackS = (x: Partial<TSeg> & { note: string }, wait = 0) => W.seg('sc', ['ACK'], { seq: r0, ack: cn.cseq, st: E, ...x }, wait);
    if (lose === 'vuelta' || lose === 'ack') {
      ackS({ lost: true, note: 'El ACK del servidor se pierde.' });
      sendReq({ retx: true, note: `El cliente no sabe si llegó: a los ${RTO_DATA} ms reenvía.`, gap: `${RTO_DATA} ms sin ACK: retransmite` }, RTO_DATA);
      ackS({ dup: true, note: 'El servidor ya lo tenía: descarta el duplicado y confirma otra vez.' });
    } else ackS({ note: `El servidor solo confirma: <b>ack ${cn.cseq}</b>. Un ACK sin datos.` });
    if (cn.app === 'chat') slog(sc, s.id, 'nc', `«${req[0]}»`, '');
  }
  const t = cn.segs.at(-1)!.t - cn.segs[from].t;
  return flow(sc, cn, from, 'ok', `${resp ? `Petición y respuesta: ${req[1]} bytes de ida, ${resp[1]} de vuelta` : `Enviados ${req[1]} bytes`}. ${lose !== 'none' ? 'Hubo una pérdida y TCP la arregló reenviando: el programa ni se entera. ' : ''}Tardó ${ms(t)}.`, { reply: resp?.[0] });
}

/** una descarga: varios segmentos seguidos del servidor, con ACK cada dos */
export function big(sc0: TScene, id: number, o: { lose?: Lose } = {}): TFlow {
  const sc = clone(sc0);
  const cn = sc.conns.find((x) => x.id === id)!;
  const from = cn.segs.length;
  if (!live(cn)) return flow(sc, cn, from, 'closed', 'Esa conexión ya no está abierta.');
  const s = hostOf(sc, cn.srv)!;
  const W = writer(cn, cn.cli === cn.srv);
  const E: [TState, TState] = ['ESTABLISHED', 'ESTABLISHED'];
  const lose = o.lose ?? 'none';
  const req: [string, number] = ['GET /apuntes.pdf HTTP/1.1', 85];
  const q0 = cn.cseq;
  W.seg('cs', ['PSH', 'ACK'], { seq: q0, ack: cn.sseq, len: req[1], data: req[0], st: E, lost: lose === 'ida', note: lose === 'ida' ? 'La petición se pierde.' : `El cliente pide un archivo (${req[1]} bytes, seq ${q0}).` });
  if (lose === 'ida') W.seg('cs', ['PSH', 'ACK'], { seq: q0, ack: cn.sseq, len: req[1], data: req[0], st: E, retx: true, gap: `${RTO_DATA} ms sin ACK: retransmite`, note: `A los ${RTO_DATA} ms la reenvía.` }, RTO_DATA);
  cn.cseq += req[1];
  W.think(0.4);
  const sizes = [MSS, MSS, MSS, MSS, 920];
  const total = sizes.reduce((a, b) => a + b, 0);
  const r0 = cn.sseq;
  const at = sizes.map((_, k) => r0 + sizes.slice(0, k).reduce((a, b) => a + b, 0));
  const dataSeg = (k: number, x: Partial<TSeg> & { note: string }, wait = 0) =>
    W.seg('sc', k === sizes.length - 1 ? ['PSH', 'ACK'] : ['ACK'], { seq: at[k], ack: cn.cseq, len: sizes[k], data: k ? `apuntes.pdf, trozo ${k + 1}` : 'HTTP/1.1 200 OK + apuntes.pdf, trozo 1', st: E, ...x }, wait);
  const ackC = (a: number, x: Partial<TSeg> & { note: string }, wait = 0) => W.seg('cs', ['ACK'], { seq: cn.cseq, ack: a, st: E, ...x }, wait);
  if (lose === 'vuelta') {
    // se pierde el trozo 2: los siguientes llegan desordenados y el cliente repite su ACK
    dataSeg(0, { note: `Trozo 1: ${sizes[0]} bytes con seq ${at[0]}. Lo máximo que cabe en un segmento (MSS).` });
    dataSeg(1, { lost: true, note: `El trozo 2 (seq ${at[1]}) se pierde.` });
    dataSeg(2, { note: `Llega el trozo 3 (seq ${at[2]}), pero falta el 2.` });
    ackC(at[1], { note: `<b>ACK duplicado</b>: el cliente repite ack ${at[1]}: «me falta desde el ${at[1]}». Guarda el trozo 3 aparte (SACK).` });
    dataSeg(3, { note: `Llega el trozo 4 (seq ${at[3]}).` });
    ackC(at[1], { dup: true, note: `Segundo ACK duplicado: otra vez ack ${at[1]}.` });
    dataSeg(4, { note: `Llega el último trozo (seq ${at[4]}).` });
    ackC(at[1], { dup: true, note: `Tercer ACK duplicado. Para el servidor está claro: se perdió el ${at[1]}.` });
    dataSeg(1, { retx: true, note: `<b>Retransmisión rápida</b>: con tres ACK duplicados el servidor reenvía el trozo 2 sin esperar a su temporizador.` });
    ackC(r0 + total, { note: `Con el hueco tapado, el cliente confirma todo de golpe: <b>ack ${r0 + total}</b>.` });
  } else {
    dataSeg(0, { note: `Trozo 1: ${sizes[0]} bytes con seq ${at[0]}. Lo máximo que cabe en un segmento (MSS).` });
    dataSeg(1, { note: `Trozo 2: seq ${at[1]} = ${at[0]} + ${sizes[0]}. El seq cuenta bytes, no segmentos.` });
    ackC(at[2], { note: `El cliente no confirma cada segmento: un ACK cada dos. <b>ack ${at[2]}</b> confirma los dos trozos.` });
    dataSeg(2, { note: `Trozo 3: seq ${at[2]}.` });
    dataSeg(3, { note: `Trozo 4: seq ${at[3]}.` });
    ackC(at[4], { note: `ack ${at[4]}.` });
    dataSeg(4, { note: `El último trozo (${sizes[4]} bytes, seq ${at[4]}), con PSH: «entrégalo ya al programa».` });
    if (lose === 'ack') {
      ackC(r0 + total, { lost: true, note: 'El último ACK se pierde.' });
      dataSeg(4, { retx: true, gap: `${RTO_DATA} ms sin ACK: el servidor retransmite`, note: 'El servidor reenvía el último trozo.' }, RTO_DATA);
      ackC(r0 + total, { dup: true, note: 'El cliente ya lo tenía: lo descarta y confirma otra vez.' });
    } else ackC(r0 + total, { note: `<b>ack ${r0 + total}</b>: recibido todo, ${total} bytes.` });
  }
  cn.sseq += total;
  cn.bytes = [cn.bytes[0] + req[1], cn.bytes[1] + total];
  slog(sc, s.id, 'nginx', `${cn.cip} - - [${stamp(sc.now)}] "GET /apuntes.pdf HTTP/1.1" 200 ${total - 240} "-" "${cn.prog === 'curl' ? 'curl/8.5.0' : 'Mozilla/5.0'}"`, 'ok');
  const t = cn.segs.at(-1)!.t - cn.segs[from].t;
  return flow(sc, cn, from, 'ok', `Descarga de ${total} bytes en ${sizes.length} segmentos. ${lose === 'vuelta' ? 'Se perdió uno en medio: los ACK duplicados avisaron y se reenvió solo ese. ' : lose !== 'none' ? 'Hubo una pérdida y TCP la arregló. ' : ''}Tardó ${ms(t)}.`);
}

// ---------- TCP: cerrar ----------
export function close(sc0: TScene, id: number, side: 'c' | 's' = 'c'): TFlow {
  const sc = clone(sc0);
  const cn = sc.conns.find((x) => x.id === id)!;
  const from = cn.segs.length;
  if (!live(cn)) return flow(sc, cn, from, 'closed', 'Esa conexión ya no está abierta.');
  const W = writer(cn, cn.cli === cn.srv);
  const c = side === 'c';
  const a: 'cs' | 'sc' = c ? 'cs' : 'sc',
    b: 'cs' | 'sc' = c ? 'sc' : 'cs';
  const st = (me: TState, other: TState): [TState, TState] => (c ? [me, other] : [other, me]);
  const mySeq = c ? cn.cseq : cn.sseq,
    hisSeq = c ? cn.sseq : cn.cseq;
  const who = c ? hostOf(sc, cn.cli)!.name : hostOf(sc, cn.srv)!.name;
  const oth = c ? hostOf(sc, cn.srv)!.name : hostOf(sc, cn.cli)!.name;
  W.seg(a, ['FIN', 'ACK'], { seq: mySeq, ack: hisSeq, st: st('FIN-WAIT-1', 'ESTABLISHED'), note: `FIN: ${who} ha terminado de mandar. El FIN gasta un número de secuencia, como si fuera un byte.` });
  W.seg(b, ['ACK'], { seq: hisSeq, ack: mySeq + 1, st: st('FIN-WAIT-2', 'CLOSE-WAIT'), note: `${oth} confirma el FIN (ack ${mySeq + 1}) y pasa a CLOSE-WAIT: puede seguir mandando lo que le quede.` });
  W.think(0.1);
  W.seg(b, ['FIN', 'ACK'], { seq: hisSeq, ack: mySeq + 1, st: st('FIN-WAIT-2', 'LAST-ACK'), note: `${oth} también termina: su propio FIN.` });
  W.seg(a, ['ACK'], { seq: mySeq + 1, ack: hisSeq + 1, st: st('TIME-WAIT', 'CLOSED'), note: `Último ACK. ${oth} cierra del todo; ${who}, que cerró primero, se queda en <b>TIME-WAIT</b> ${TIME_WAIT} s por si ese ACK se pierde y le llega otro FIN.` });
  cn.cseq += 1;
  cn.sseq += 1;
  cn.tw = sc.now + TIME_WAIT;
  cn.twSide = side;
  cn.res = 'closed';
  return flow(sc, cn, from, 'closed', `Cierre ordenado en cuatro segmentos: FIN, ACK, FIN, ACK. ${who} queda en <b>TIME-WAIT</b> durante ${TIME_WAIT} s (mueve el reloj para verlo acabar).`);
}
export function reset(sc0: TScene, id: number, side: 'c' | 's' = 'c'): TFlow {
  const sc = clone(sc0);
  const cn = sc.conns.find((x) => x.id === id)!;
  const from = cn.segs.length;
  if (cn.proto !== 'tcp' || (cn.cs === 'CLOSED' && cn.ss === 'CLOSED')) return flow(sc, cn, from, 'closed', 'Esa conexión ya no está abierta.');
  const W = writer(cn, cn.cli === cn.srv);
  const c = side === 'c';
  W.seg(c ? 'cs' : 'sc', ['RST', 'ACK'], { seq: c ? cn.cseq : cn.sseq, ack: c ? cn.sseq : cn.cseq, win: 0, st: ['CLOSED', 'CLOSED'], note: `RST: ${c ? hostOf(sc, cn.cli)!.name : hostOf(sc, cn.srv)!.name} corta en seco. No hay despedida ni TIME-WAIT; al otro le llega «Connection reset by peer».` });
  cn.tw = undefined;
  return flow(sc, cn, from, 'reset', 'Conexión cortada con un RST: un solo segmento y los dos lados en CLOSED. Lo que estuviera de camino se pierde.');
}

// ---------- UDP ----------
export interface UdpOpt {
  lose?: Lose;
  prog?: string;
  /** cuánto espera el programa antes de volver a preguntar */
  retry?: number;
  tries?: number;
  data?: string;
}
export function udp(sc0: TScene, cid: string, dst: string, port: number, o: UdpOpt = {}): TFlow {
  const sc = clone(sc0);
  const c = hostOf(sc, cid)!;
  const cn = newConn(sc, c, dst, 'udp', port, o.prog ?? 'nc');
  sc.conns.push(cn);
  kept(sc);
  if (!c.on) return flow(sc, cn, 0, 'down', `${c.name} está apagado.`);
  const s = hostOf(sc, cn.srv);
  if (!s || !s.on) return flow(sc, cn, 0, 'unreach', `Nadie tiene la IP ${dst} en la red: el datagrama ni sale.`);
  const W = writer(cn, cn.srv === cn.cli);
  const fw = fwEval(s, 'udp', port, cn.cip);
  const L = listener(s, 'udp', port, dst);
  cn.svc = L.svc?.id;
  cn.app = appOf(L.svc, port, 'udp');
  const tk = talk(cn.app, cn.prog, s);
  const req: [string, number] = o.data != null ? [o.data, o.data.length + 1] : (tk.req ?? ['datos', 32]);
  const retry = o.retry ?? (cn.app === 'dns' ? 5000 : 2000);
  const tries = o.tries ?? 3;
  const C: [TState, TState] = ['CLOSED', 'CLOSED'];
  const dg = (x: Partial<TSeg> & { note: string }, wait = 0) => W.seg('cs', [], { len: req[1], data: req[0], win: 0, st: C, ...x }, wait);
  if (fw.act === 'drop') {
    for (let k = 0; k < tries; k++) dg({ lost: true, fw: true, retx: k > 0, note: k ? `${cn.prog} vuelve a mandar la pregunta (${k + 1}.ª vez). Nada.` : `El datagrama llega, pero el cortafuegos de ${s.name} lo tira sin avisar.`, gap: k ? `${ms(retry)} sin respuesta: ${cn.prog} lo intenta otra vez` : undefined }, k ? retry : 0);
    slog(sc, s.id, 'kernel', `[UFW BLOCK] IN=eth0 OUT= SRC=${cn.cip} DST=${dst} PROTO=UDP SPT=${cn.cport} DPT=${port}`, 'bad');
    return flow(sc, cn, 0, 'timeout', `UDP no avisa de nada: ${cn.prog} pregunta ${tries} veces, espera y se rinde. <b>Tiempo agotado</b>. Desde fuera, un puerto UDP filtrado y uno que no contesta se ven igual.`, { act: 'drop', rule: fw.rule });
  }
  if (fw.act === 'reject' || !L.svc) {
    dg({ note: `${c.name} manda ${req[1]} bytes al puerto ${port}/udp. Sin saludo previo: directamente los datos.` });
    W.seg('sc', [], { proto: 'icmp', len: 28, win: 0, st: C, sport: 0, dport: 0, icmp: 'Tipo 3, código 3: puerto inalcanzable', data: `dentro: la cabecera del datagrama al ${port}/udp`, note: `UDP no tiene RST. Como ${fw.act === 'reject' ? 'el cortafuegos lo rechaza' : L.local ? `${L.local.proc} solo escucha en 127.0.0.1` : 'nadie escucha en ese puerto'}, el sistema contesta con un <b>ICMP «puerto inalcanzable»</b>.` });
    return flow(sc, cn, 0, 'icmp', `ICMP puerto inalcanzable: <b>nadie escucha</b> en el ${port}/udp de ${s.name}${fw.act === 'reject' ? ' (el cortafuegos lo rechaza)' : ''}. Es lo más parecido al RST de TCP.`, { act: fw.act, rule: fw.rule });
  }
  const resp = tk.resp ?? (cn.app === 'chat' ? undefined : (['respuesta', 16] as [string, number]));
  const lose = o.lose ?? 'none';
  if (lose === 'ida') {
    dg({ lost: true, note: 'El datagrama se pierde. UDP no lleva números de secuencia ni ACK: nadie va a reenviarlo por su cuenta.' });
    dg({ retx: true, note: `Es el programa (${cn.prog}) el que, al no tener respuesta en ${ms(retry)}, vuelve a preguntar.`, gap: `${ms(retry)} sin respuesta: ${cn.prog} pregunta otra vez` }, retry);
  } else dg({ note: `Un datagrama de ${req[1]} bytes al puerto ${port}/udp. Sin saludo, sin números de secuencia: puertos, longitud y checksum. 8 bytes de cabecera.` });
  if (resp) {
    W.think(0.15);
    const back = (x: Partial<TSeg> & { note: string }, wait = 0) => W.seg('sc', [], { len: resp[1], data: resp[0], win: 0, st: C, ...x }, wait);
    if (lose === 'vuelta' || lose === 'ack') {
      back({ lost: true, note: 'La respuesta se pierde.' });
      dg({ retx: true, note: `${cn.prog} no ve respuesta y vuelve a preguntar.`, gap: `${ms(retry)} sin respuesta: ${cn.prog} pregunta otra vez` }, retry);
      back({ note: `${L.svc.proc} contesta otra vez.` });
    } else back({ note: `${L.svc.proc} contesta con otro datagrama (${resp[1]} bytes), del puerto ${port} al ${cn.cport} del cliente.` });
  }
  if (cn.app === 'dns') slog(sc, s.id, 'named[702]', `client @0x7f3a ${cn.cip}#${cn.cport} (escuela.lab): query: escuela.lab IN A + (${dst})`, 'ok');
  if (cn.app === 'chat') slog(sc, s.id, 'nc -u', `«${req[0]}»`, '');
  const t = cn.segs.at(-1)!.t;
  return flow(sc, cn, 0, 'ok', `${resp ? 'Pregunta y respuesta en dos datagramas' : 'Un datagrama'}, sin conexión. ${lose !== 'none' ? `Se perdió uno y fue <b>${cn.prog}</b> quien repitió: UDP no lo hace. ` : ''}Tardó ${ms(t)}.`, { reply: resp?.[0] });
}

// ---------- el reloj ----------
export function tick(sc0: TScene, secs: number): { sc: TScene; exp: Conn[] } {
  const sc = clone(sc0);
  sc.now += secs;
  const exp: Conn[] = [];
  for (const c of sc.conns)
    if (c.tw != null && c.tw <= sc.now) {
      if (c.twSide === 'c') c.cs = 'CLOSED';
      else c.ss = 'CLOSED';
      c.tw = undefined;
      exp.push(c);
    }
  return { sc, exp };
}

// ---------- servicios y cortafuegos ----------
/** para un servicio: sus conexiones abiertas se cierran desde el servidor (el sistema manda FIN) */
export function stopSvc(sc0: TScene, hid: string, sid: string): { sc: TScene; closed: number[] } {
  let sc = clone(sc0);
  const svc = hostOf(sc, hid)?.svcs.find((s) => s.id === sid);
  if (!svc) return { sc, closed: [] };
  svc.on = false;
  const ids = sc.conns.filter((c) => c.srv === hid && c.svc === sid && live(c)).map((c) => c.id);
  for (const id of ids) sc = close(sc, id, 's').sc;
  return { sc, closed: ids };
}

// ---------- lo que se ve con ss y netstat ----------
export interface Sock {
  proto: Proto;
  st: TState | 'UNCONN';
  laddr: string;
  lport: number;
  paddr: string;
  pport: number | '*';
  proc: string;
  pid: number;
  conn?: number;
  svc?: string;
}
const PID: Record<string, number> = { firefox: 3120, 'msedge.exe': 7844, curl: 4410, nc: 4388, ssh: 4402, telnet: 4417, mariadb: 4425, dig: 4431, ntpdate: 4440, nmap: 4450, 'curl.exe': 8012 };
export function sockets(sc: TScene, hid: string): Sock[] {
  const h = hostOf(sc, hid);
  if (!h) return [];
  const out: Sock[] = [];
  for (const s of h.svcs)
    if (s.on) for (const l of s.ls) out.push({ proto: l.proto, st: l.proto === 'tcp' ? 'LISTEN' : 'UNCONN', laddr: l.addr, lport: l.port, paddr: '0.0.0.0', pport: '*', proc: s.proc, pid: s.pid, svc: s.id });
  for (const c of sc.conns) {
    if (c.proto !== 'tcp') continue;
    if (c.cli === hid && c.cs !== 'CLOSED') out.push({ proto: 'tcp', st: c.cs, laddr: c.cip, lport: c.cport, paddr: c.sip, pport: c.sport, proc: c.cs === 'TIME-WAIT' ? '' : c.prog, pid: PID[c.prog] ?? 4500 + c.id, conn: c.id });
    if (c.srv === hid && c.ss !== 'CLOSED' && c.ss !== 'LISTEN') {
      const s = h.svcs.find((x) => x.id === c.svc);
      out.push({ proto: 'tcp', st: c.ss, laddr: c.sip, lport: c.sport, paddr: c.cip, pport: c.cport, proc: c.ss === 'TIME-WAIT' ? '' : (s?.proc ?? ''), pid: s?.pid ?? 0, conn: c.id, svc: c.svc });
    }
  }
  return out;
}
/** las conexiones TCP abiertas (en cualquier estado menos CLOSED) */
export const openConns = (sc: TScene) => sc.conns.filter((c) => c.proto === 'tcp' && (c.cs !== 'CLOSED' || (c.ss !== 'CLOSED' && c.ss !== 'LISTEN')));

// ---------- nmap ----------
export type PState = 'open' | 'closed' | 'filtered' | 'open|filtered';
export function probe(sc: TScene, fromId: string, dst: string, port: number, proto: Proto): PState {
  const c = hostOf(sc, fromId);
  const loop = isLoop(dst) || dst === c?.ip;
  const s = loop ? c : hostByIp(sc, dst);
  if (!c || !s || !s.on) return 'filtered';
  const from = isLoop(dst) ? '127.0.0.1' : c.ip;
  const fw = fwEval(s, proto, port, from);
  const L = listener(s, proto, port, dst);
  if (fw.act === 'drop') return proto === 'udp' ? 'open|filtered' : 'filtered';
  if (fw.act === 'reject' || !L.svc) return 'closed';
  return 'open';
}
export function scan(sc: TScene, fromId: string, dst: string, ports: number[], proto: Proto): { port: number; st: PState }[] {
  return ports.map((port) => ({ port, st: probe(sc, fromId, dst, port, proto) }));
}
/** lo que ve alguien de la red en un equipo: los puertos abiertos */
export function exposed(sc: TScene, fromId: string, hid: string, proto: Proto = 'tcp') {
  const h = hostOf(sc, hid);
  if (!h) return [];
  const ports = [...new Set([...TOP, ...h.svcs.flatMap((s) => s.ls.filter((l) => l.proto === proto).map((l) => l.port))])].sort((a, b) => a - b);
  return scan(sc, fromId, h.ip, ports, proto).filter((x) => x.st === 'open').map((x) => x.port);
}
