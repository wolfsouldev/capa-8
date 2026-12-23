// Motor del módulo 19 (NTP, SNMP y syslog): la sala de monitoreo del campus.
// Cinco equipos (el router de borde, el switch central, el NOC, el servidor de Moodle y un punto de acceso)
// con su propio reloj, que se adelanta o se atrasa; el NOC sincroniza con pool.ntp.org y da la hora al resto.
// Cada equipo escribe registros (syslog) con su hora y puede mandarlos al NOC; el NOC pregunta a los agentes
// SNMP (sysUpTime, ifTable, contadores) y recibe sus traps. Todo es puro: recibe la red, la cambia y devuelve
// lo que pasó.

export const T0 = Date.UTC(2026, 11, 22, 10, 0, 0); // 22 dic 2026, 10:00 (hora local del campus)
const Y2000 = Date.UTC(2000, 0, 1, 0, 0, 0);
export const NOC_IP = '10.34.0.10';
export const POOL_IP = '203.0.113.123';
export const POOL = 'pool.ntp.org';
export const PC_IP = '10.34.20.57';
export const ATTACKER = '45.155.205.9';

export const SEV = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug'] as const;
export const SEV_ES = ['emergencia', 'alerta', 'crítico', 'error', 'aviso', 'notificación', 'información', 'depuración'];
/** los nombres de IOS para «logging trap» */
export const IOS_SEV = ['emergencies', 'alerts', 'critical', 'errors', 'warnings', 'notifications', 'informational', 'debugging'];
export const FAC: Record<string, number> = { kern: 0, user: 1, daemon: 3, auth: 4, syslog: 5, authpriv: 10, local7: 23 };
export const pri = (fac: string, sev: number) => (FAC[fac] ?? 1) * 8 + sev;

export type Os = 'ios' | 'linux' | 'ap';
export interface Agent {
  on: boolean;
  ver: 'v2c' | 'v3';
  /** community de solo lectura y de lectura y escritura ('' = ninguna) */
  ro: string;
  rw: string;
  /** usuario y contraseña de SNMPv3 (authPriv) */
  user: string;
  pass: string;
  /** solo contesta a esta IP ('' = a cualquiera) */
  acl: string;
  /** a quién manda los traps ('' = a nadie) */
  trap: string;
}
export interface Iface {
  idx: number;
  name: string;
  to: string;
  up: boolean;
  speed: number;
  /** bytes recibidos desde el arranque */
  oct: number;
  /** cuándo cambió de estado por última vez */
  since: number;
}
export interface Dev {
  id: string;
  name: string;
  ip: string;
  os: Os;
  on: boolean;
  /** cuántos segundos va adelantado (+) o atrasado (−) */
  off: number;
  /** cuánto se desvía por día sin NTP (segundos) */
  drift: number;
  /** ¿tiene pila el reloj? (si no, al arrancar vuelve al 1 ene 2000) */
  rtc: boolean;
  ntp: string;
  sync: { ok: boolean; st: number; src: string };
  log: { host: string; level: number; tcp: boolean };
  snmp: Agent;
  ifs: Iface[];
  boot: number;
  sysName: string;
  buf: Line[];
}
export interface Line {
  id: number;
  /** cuándo pasó de verdad (segundos desde T0) */
  t: number;
  /** la hora que puso el equipo (ms) */
  dt: number;
  host: string;
  fac: string;
  sev: number;
  msg: string;
  /** cuándo llegó al NOC */
  rx?: number;
  tag?: string;
}
export interface Cred {
  ver: 'v2c' | 'v3';
  comm: string;
  user: string;
  pass: string;
}
export interface Poll {
  ok: boolean;
  why: string;
  t: number;
}
export interface Alert {
  id: number;
  t: number;
  dev: string;
  k: 'trap' | 'poll';
  text: string;
  sev: number;
}
export interface Wire {
  id: number;
  t: number;
  k: 'ntp' | 'syslog' | 'snmp' | 'trap' | 'lost';
  src: string;
  dst: string;
  text: string;
  secret?: boolean;
}
export interface Srv {
  /** chrony: «allow 10.34.0.0/16» (da la hora a los demás) */
  allow: boolean;
  /** chrony: «local stratum 10» (si no tiene fuente, da su propia hora) */
  local: boolean;
  /** rsyslog: escucha en UDP 514 y en TCP 514 */
  udp: boolean;
  tcp: boolean;
  /** con qué credenciales pregunta el NOC a cada equipo */
  cred: Record<string, Cred>;
  last: Record<string, Poll>;
  samples: { t: number; oct: number }[];
  alerts: Alert[];
}
export interface MonNet {
  v: 1;
  term: string;
  t: number;
  devs: Dev[];
  srv: Srv;
  fw: { ntpOut: boolean };
  logs: Line[];
  wire: Wire[];
  seq: number;
}

// ---------- la hora ----------
export const dev = (N: MonNet, id: string) => N.devs.find((d) => d.id === id);
export const devByIp = (N: MonNet, ip: string) => N.devs.find((d) => d.ip === ip);
export const noc = (N: MonNet) => dev(N, 'noc')!;
/** la hora que marca un equipo, en ms */
export const clockOf = (N: MonNet, d: Dev) => T0 + (N.t + d.off) * 1000;
export const realNow = (N: MonNet) => T0 + N.t * 1000;
const p2 = (n: number) => String(n).padStart(2, '0');
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const hms = (ms: number) => {
  const x = new Date(ms);
  return `${p2(x.getUTCHours())}:${p2(x.getUTCMinutes())}:${p2(x.getUTCSeconds())}`;
};
export const dia = (ms: number) => {
  const x = new Date(ms);
  return `${x.getUTCDate()} ${MES[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
};
/** «Dec 22 10:03:11», como en syslog clásico (RFC 3164: sin año) */
export const sysTs = (ms: number) => {
  const x = new Date(ms);
  return `${MON[x.getUTCMonth()]} ${String(x.getUTCDate()).padStart(2, ' ')} ${hms(ms)}`;
};
/** «Tue Dec 22 10:03:11 2026», como date */
export const dateTs = (ms: number) => {
  const x = new Date(ms);
  return `${WD[x.getUTCDay()]} ${MON[x.getUTCMonth()]} ${String(x.getUTCDate()).padStart(2, ' ')} ${hms(ms)} -05 ${x.getUTCFullYear()}`;
};
/** «+4 min 12 s», «−27 años» */
export function fmtOff(s: number) {
  const a = Math.abs(s);
  const sg = s < 0 ? '−' : '+';
  if (a < 0.5) return `${sg}${Math.round(a * 1000)} ms`;
  if (a < 60) return `${sg}${a.toFixed(a < 10 ? 1 : 0)} s`;
  if (a < 3600) return `${sg}${Math.floor(a / 60)} min ${Math.round(a % 60)} s`;
  if (a < 86400 * 2) return `${sg}${Math.floor(a / 3600)} h ${Math.round((a % 3600) / 60)} min`;
  if (a < 86400 * 400) return `${sg}${Math.round(a / 86400)} días`;
  return `${sg}${Math.round(a / (86400 * 365.25))} años`;
}
/** un poco de ruido fijo, para que la hora sincronizada no sea exactamente cero */
const JIT: Record<string, number> = { noc: 0.0008, 'r-borde': 0.0021, 'sw-core': -0.0034, moodle: 0.0012, ap: -0.0047 };

export type Src = { ok: true; st: number; off: number } | { ok: false; why: string };
/** ¿de dónde saca la hora este equipo? */
export function ntpSrc(N: MonNet, d: Dev): Src {
  if (!d.on) return { ok: false, why: 'está apagado' };
  if (!d.ntp) return { ok: false, why: 'no tiene ningún servidor NTP configurado' };
  if (d.ntp === POOL_IP || d.ntp === POOL) {
    if (d.id !== 'r-borde' && !N.fw.ntpOut) return { ok: false, why: 'el firewall (r-borde) no deja salir UDP 123 hacia Internet' };
    return { ok: true, st: 3, off: 0 };
  }
  const s = devByIp(N, d.ntp);
  if (!s || s.id !== 'noc' || s === d) return { ok: false, why: `en ${d.ntp} no contesta ningún servidor NTP` };
  if (!s.on) return { ok: false, why: 'el NOC está apagado' };
  if (!N.srv.allow) return { ok: false, why: 'el NOC no da la hora a otros equipos: a chrony le falta «allow 10.34.0.0/16»' };
  if (s.sync.ok) return { ok: true, st: s.sync.st + 1, off: s.off };
  return { ok: false, why: 'el NOC tampoco está sincronizado (stratum 16): no puede dar una hora que no tiene' };
}
/** aplica NTP: los que tienen fuente se ponen en hora */
export function settle(N: MonNet) {
  const order = [noc(N), ...N.devs.filter((d) => d.id !== 'noc')];
  const before = new Map(N.devs.map((d) => [d.id, d.off]));
  for (const d of order) {
    const s = ntpSrc(N, d);
    if (s.ok) {
      d.off = s.off + (JIT[d.id] ?? 0.001);
      d.sync = { ok: true, st: s.st, src: d.ntp };
    } else if (d.id === 'noc' && N.srv.local) d.sync = { ok: true, st: 10, src: 'LOCAL' };
    else d.sync = { ok: false, st: 16, src: '' };
  }
  return N.devs.filter((d) => Math.abs(d.off - before.get(d.id)!) > 0.5).map((d) => ({ id: d.id, by: d.off - before.get(d.id)! }));
}
/** ¿todos los equipos en hora (menos de un segundo de diferencia)? */
export const inTime = (_N: MonNet, d: Dev) => d.sync.ok && Math.abs(d.off) < 1;

// ---------- syslog ----------
function wire(N: MonNet, w: Omit<Wire, 'id' | 't'>) {
  N.wire.push({ id: ++N.seq, t: N.t, ...w });
  if (N.wire.length > 80) N.wire.splice(0, N.wire.length - 80);
}
export type Fate = 'ok' | 'local' | 'filtered' | 'lost';
export function whyLost(N: MonNet, d: Dev): string | null {
  if (!d.log.host) return 'no manda los registros a ningún sitio (solo los guarda él)';
  if (d.log.host !== NOC_IP) return `los manda a ${d.log.host}, donde no escucha nadie`;
  const n = noc(N);
  if (!n.on) return 'el NOC está apagado';
  if (d.log.tcp ? !N.srv.tcp : !N.srv.udp) return `el NOC no escucha syslog por ${d.log.tcp ? 'TCP' : 'UDP'} 514`;
  return null;
}
/** un equipo escribe un registro: se queda en su memoria y, si toca, va al NOC */
export function emit(N: MonNet, id: string, fac: string, sev: number, msg: string, tag?: string): { line: Line; fate: Fate; why?: string } {
  const d = dev(N, id)!;
  const line: Line = { id: ++N.seq, t: N.t, dt: clockOf(N, d), host: d.sysName, fac, sev, msg, tag };
  d.buf.push(line);
  if (d.buf.length > 60) d.buf.splice(0, d.buf.length - 60);
  if (!d.log.host) return { line, fate: 'local' };
  if (sev > d.log.level) return { line, fate: 'filtered', why: `es «${SEV[sev]}» (${sev}) y solo manda hasta «${SEV[d.log.level]}» (${d.log.level})` };
  const text = `<${pri(fac, sev)}>${sysTs(line.dt)} ${d.sysName} ${msg}`;
  const why = whyLost(N, d);
  if (why) {
    wire(N, { k: 'lost', src: d.ip, dst: d.log.host + ':514', text });
    return { line, fate: 'lost', why };
  }
  N.logs.push({ ...line, rx: N.t });
  if (N.logs.length > 400) N.logs.splice(0, N.logs.length - 400);
  wire(N, { k: 'syslog', src: d.ip, dst: `${NOC_IP}:514/${d.log.tcp ? 'tcp' : 'udp'}`, text, secret: /password|Accepted|Login Success/.test(msg) });
  return { line, fate: 'ok' };
}
/** un agente manda un trap al NOC */
export function trap(N: MonNet, id: string, name: string, text: string, sev: number): boolean {
  const d = dev(N, id)!;
  const a = d.snmp;
  if (!a.on || !a.trap) return false;
  wire(N, { k: 'trap', src: d.ip, dst: a.trap + ':162', text: `${a.ver === 'v2c' ? `SNMPv2-Trap community=${a.ro || 'public'}` : 'SNMPv3-Trap (cifrado)'} ${name} ${text}`, secret: a.ver === 'v2c' });
  if (a.trap !== NOC_IP || !noc(N).on) return false;
  N.srv.alerts.push({ id: ++N.seq, t: N.t, dev: id, k: 'trap', text: `${name}: ${text}`, sev });
  if (N.srv.alerts.length > 40) N.srv.alerts.splice(0, N.srv.alerts.length - 40);
  return true;
}

// ---------- SNMP ----------
export type PollRes = { ok: true } | { ok: false; err: 'timeout' | 'auth' | 'user'; why: string };
/** ¿contesta el agente a estas credenciales, desde esta IP? */
export function ask(_N: MonNet, d: Dev | undefined, c: Cred, from = NOC_IP, write = false): PollRes {
  const T = (why: string): PollRes => ({ ok: false, err: 'timeout', why });
  if (!d) return T('en esa IP no hay ningún equipo');
  if (!d.on) return T('el equipo está apagado');
  const a = d.snmp;
  if (!a.on) return T('el equipo no tiene el agente SNMP activado');
  if (a.acl && a.acl !== from) return T(`la ACL del agente solo deja preguntar a ${a.acl}`);
  if (c.ver !== a.ver) return T(`el agente habla SNMP${a.ver} y la pregunta va en SNMP${c.ver}`);
  if (a.ver === 'v2c') {
    if (write) return a.rw && c.comm === a.rw ? { ok: true } : T(a.rw ? 'esa community no deja escribir (SNMP no avisa: no contesta)' : 'el agente no tiene community de escritura');
    if (!c.comm || (c.comm !== a.ro && c.comm !== a.rw)) return T('community incorrecta (SNMP no avisa: simplemente no contesta)');
    return { ok: true };
  }
  if (c.user !== a.user) return { ok: false, err: 'user', why: `el agente no conoce al usuario «${c.user}»` };
  if (c.pass !== a.pass) return { ok: false, err: 'auth', why: 'contraseña de SNMPv3 incorrecta' };
  return write ? T('el usuario de SNMPv3 es de solo lectura') : { ok: true };
}
/** el NOC pregunta a un equipo con sus credenciales (sondeo) */
export function poll(N: MonNet, id: string, loud = false): Poll {
  const d = dev(N, id)!;
  const c = N.srv.cred[id] ?? { ver: 'v2c', comm: 'public', user: '', pass: '' };
  const r = noc(N).on ? ask(N, d, c) : ({ ok: false, err: 'timeout', why: 'el NOC está apagado' } as PollRes);
  if (loud) wire(N, { k: 'snmp', src: NOC_IP, dst: d.ip + ':161', text: c.ver === 'v2c' ? `GetRequest community=${c.comm} sysUpTime.0 ifHCInOctets` : `GetRequest (SNMPv3 ${c.user}, cifrado)`, secret: c.ver === 'v2c' });
  const prev = N.srv.last[id];
  const p: Poll = { ok: r.ok, why: r.ok ? '' : r.why, t: N.t };
  N.srv.last[id] = p;
  if (r.ok) {
    if (id === 'r-borde') {
      N.srv.samples.push({ t: N.t, oct: d.ifs[0].oct });
      if (N.srv.samples.length > 240) N.srv.samples.splice(0, N.srv.samples.length - 240);
    }
    for (const f of d.ifs)
      if (!f.up && !N.srv.alerts.some((a) => a.dev === id && a.text.includes(f.name) && a.t >= f.since))
        N.srv.alerts.push({ id: ++N.seq, t: N.t, dev: id, k: 'poll', text: `${f.name} caído (visto al sondear, ${Math.round((N.t - f.since) / 60)} min después)`, sev: 3 });
  } else if (prev?.ok) N.srv.alerts.push({ id: ++N.seq, t: N.t, dev: id, k: 'poll', text: `no contesta a SNMP: ${r.why}`, sev: 4 });
  return p;
}
export const pollAll = (N: MonNet, loud = false) => N.devs.filter((d) => d.id !== 'noc').map((d) => ({ id: d.id, p: poll(N, d.id, loud) }));
/** Mbps de tráfico entre dos muestras del contador */
export function rates(N: MonNet) {
  const s = N.srv.samples;
  const out: { t: number; mbps: number | null }[] = [];
  for (let i = 1; i < s.length; i++) {
    const dt = s[i].t - s[i - 1].t;
    out.push({ t: s[i].t, mbps: dt > 0 && dt <= 7200 && s[i].oct >= s[i - 1].oct ? ((s[i].oct - s[i - 1].oct) * 8) / dt / 1e6 : null });
  }
  return out;
}
/** tráfico de Internet según la hora del día (Mbps) */
export function load(t: number) {
  const h = (((t / 3600 + 10) % 24) + 24) % 24;
  const day = h >= 7 && h <= 22 ? Math.sin((Math.PI * (h - 7)) / 15) : 0;
  return Math.max(4, 25 + 340 * Math.max(0, day) + 30 * Math.sin(t / 5000));
}
export const C32 = 2 ** 32;
const DESCR: Record<Os, string> = {
  ios: 'Cisco IOS Software, C2960 Software (C2960-LANBASEK9-M), Version 15.2(7)E8',
  linux: 'Linux moodle 6.1.0-28-amd64 #1 SMP Debian 6.1.119-1 x86_64',
  ap: 'OpenWrt 23.05.5 r24106 ramips/mt7621',
};
/** la MIB que enseña un equipo: [nombre, OID, tipo, valor] */
export function mib(N: MonNet, d: Dev): [string, string, string, string][] {
  const ticks = Math.max(0, Math.round((N.t - d.boot) * 100));
  const up = N.t - d.boot;
  const upTxt = `(${ticks}) ${Math.floor(up / 86400)} day${Math.floor(up / 86400) === 1 ? '' : 's'}, ${p2(Math.floor((up % 86400) / 3600))}:${p2(Math.floor((up % 3600) / 60))}:${p2(Math.floor(up % 60))}.00`;
  const rows: [string, string, string, string][] = [
    ['SNMPv2-MIB::sysDescr.0', '1.3.6.1.2.1.1.1.0', 'STRING', d.os === 'linux' ? DESCR.linux.replace('moodle', d.sysName) : DESCR[d.os]],
    ['DISMAN-EVENT-MIB::sysUpTimeInstance', '1.3.6.1.2.1.1.3.0', 'Timeticks', upTxt],
    ['SNMPv2-MIB::sysContact.0', '1.3.6.1.2.1.1.4.0', 'STRING', 'redes@umcc.cu'],
    ['SNMPv2-MIB::sysName.0', '1.3.6.1.2.1.1.5.0', 'STRING', d.sysName],
    ['SNMPv2-MIB::sysLocation.0', '1.3.6.1.2.1.1.6.0', 'STRING', d.id === 'ap' ? 'Biblioteca, planta 1' : 'Nodo central, edificio de Informática'],
  ];
  for (const f of d.ifs) rows.push([`IF-MIB::ifDescr.${f.idx}`, `1.3.6.1.2.1.2.2.1.2.${f.idx}`, 'STRING', f.name]);
  for (const f of d.ifs) rows.push([`IF-MIB::ifSpeed.${f.idx}`, `1.3.6.1.2.1.2.2.1.5.${f.idx}`, 'Gauge32', String(f.speed * 1e6)]);
  for (const f of d.ifs) rows.push([`IF-MIB::ifAdminStatus.${f.idx}`, `1.3.6.1.2.1.2.2.1.7.${f.idx}`, 'INTEGER', f.up ? 'up(1)' : 'down(2)']);
  for (const f of d.ifs) rows.push([`IF-MIB::ifOperStatus.${f.idx}`, `1.3.6.1.2.1.2.2.1.8.${f.idx}`, 'INTEGER', f.up ? 'up(1)' : 'down(2)']);
  for (const f of d.ifs) rows.push([`IF-MIB::ifInOctets.${f.idx}`, `1.3.6.1.2.1.2.2.1.10.${f.idx}`, 'Counter32', String(Math.floor(f.oct % C32))]);
  for (const f of d.ifs) rows.push([`IF-MIB::ifHCInOctets.${f.idx}`, `1.3.6.1.2.1.31.1.1.1.6.${f.idx}`, 'Counter64', String(Math.floor(f.oct))]);
  return rows;
}
/** busca un OID por nombre (sysUpTime.0, ifDescr, IF-MIB::ifOperStatus.7) o por número */
export function find(N: MonNet, d: Dev, q: string) {
  const rows = mib(N, d);
  const k = q.replace(/^[A-Z0-9-]+::/, '').replace(/^\./, '').replace(/^iso\./, '1.');
  const name = k === 'sysUpTime.0' || k === 'sysUpTime' ? 'sysUpTimeInstance' : k;
  const ex = rows.filter((r) => r[0].endsWith('::' + name) || r[1] === name);
  if (ex.length) return { exact: true, rows: ex };
  const pre = rows.filter((r) => r[0].split('::')[1].startsWith(name + '.') || r[1].startsWith(name + '.') || (name.startsWith('sys') && r[0].includes('::' + name)));
  return { exact: false, rows: pre };
}

// ---------- eventos ----------
export type EvId = 'link-down' | 'link-up' | 'login' | 'config' | 'reboot' | 'oom' | 'incidente';
export const EVENTS: { id: EvId; label: string; dev: string }[] = [
  { id: 'link-down', label: 'Se cae el enlace Gi0/12 del switch', dev: 'sw-core' },
  { id: 'link-up', label: 'Vuelve el enlace Gi0/12', dev: 'sw-core' },
  { id: 'login', label: 'Contraseñas fallidas por SSH en Moodle', dev: 'moodle' },
  { id: 'config', label: 'Alguien cambia la configuración del router', dev: 'r-borde' },
  { id: 'oom', label: 'Moodle se queda sin memoria', dev: 'moodle' },
  { id: 'reboot', label: 'Se reinicia el AP de la biblioteca', dev: 'ap' },
  { id: 'incidente', label: 'El incidente (tres equipos)', dev: 'moodle' },
];
export interface Fired {
  dev: string;
  line: Line;
  fate: Fate;
  why?: string;
}
export interface FireRes {
  out: Fired[];
  traps: { dev: string; ok: boolean; text: string }[];
  steps?: { id: string; by: number }[];
}
export function setIf(N: MonNet, d: Dev, name: string, up: boolean) {
  const f = d.ifs.find((x) => x.name === name);
  if (f && f.up !== up) {
    f.up = up;
    f.since = N.t;
  }
}
export function fire(N: MonNet, ev: EvId): FireRes {
  const out: Fired[] = [];
  const traps: FireRes['traps'] = [];
  const E = (id: string, fac: string, sev: number, msg: string, tag?: string) => {
    if (!dev(N, id)!.on) return;
    const r = emit(N, id, fac, sev, msg, tag);
    out.push({ dev: id, ...r });
  };
  const TR = (id: string, name: string, text: string, sev: number) => {
    const d = dev(N, id)!;
    if (d.on && d.snmp.on && d.snmp.trap) traps.push({ dev: id, ok: trap(N, id, name, text, sev), text: `${name} ${text}` });
  };
  const sw = dev(N, 'sw-core')!;
  let steps: FireRes['steps'];
  switch (ev) {
    case 'link-down':
      setIf(N, sw, 'Gi0/12', false);
      E('sw-core', 'local7', 3, '%LINK-3-UPDOWN: Interface GigabitEthernet0/12, changed state to down');
      E('sw-core', 'local7', 5, '%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/12, changed state to down');
      TR('sw-core', 'linkDown', 'ifIndex=12 ifDescr=Gi0/12', 3);
      break;
    case 'link-up':
      setIf(N, sw, 'Gi0/12', true);
      E('sw-core', 'local7', 3, '%LINK-3-UPDOWN: Interface GigabitEthernet0/12, changed state to up');
      E('sw-core', 'local7', 5, '%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/12, changed state to up');
      TR('sw-core', 'linkUp', 'ifIndex=12 ifDescr=Gi0/12', 5);
      break;
    case 'login':
      for (let i = 0; i < 4; i++) {
        E('moodle', 'authpriv', 6, `sshd[2211]: Failed password for root from ${ATTACKER} port ${52144 + i} ssh2`);
        N.t += 2;
      }
      E('moodle', 'authpriv', 3, `sshd[2211]: error: maximum authentication attempts exceeded for root from ${ATTACKER} port 52148 ssh2 [preauth]`);
      break;
    case 'config':
      E('r-borde', 'local7', 5, '%SYS-5-CONFIG_I: Configured from console by admin on vty0 (10.34.2.77)');
      break;
    case 'oom':
      E('moodle', 'kern', 3, 'kernel: Out of memory: Killed process 3187 (php-fpm8.2) total-vm:812344kB, anon-rss:603112kB');
      E('moodle', 'daemon', 4, 'systemd[1]: php8.2-fpm.service: A process of this unit has been killed by the OOM killer.');
      break;
    case 'reboot': {
      const ap = dev(N, 'ap')!;
      ap.boot = N.t;
      for (const f of ap.ifs) f.oct = 0;
      if (!ap.rtc) ap.off = (Y2000 - T0) / 1000 - N.t;
      ap.sync = { ok: false, st: 16, src: '' };
      E('ap', 'kern', 5, 'kernel: Linux version 5.15.167 (builder@buildhost) #0 SMP');
      E('ap', 'daemon', 5, 'hostapd: phy0-ap0: AP-ENABLED');
      TR('ap', 'coldStart', 'el equipo acaba de arrancar', 4);
      N.t += 30;
      steps = settle(N);
      if (ap.sync.ok) E('ap', 'daemon', 5, `ntpd[1190]: clock stepped by ${Math.abs(steps.find((s) => s.id === 'ap')?.by ?? 0).toFixed(3)} s`);
      break;
    }
    case 'incidente':
      for (let i = 0; i < 3; i++) {
        E('moodle', 'authpriv', 6, `sshd[4102]: Failed password for admin from ${ATTACKER} port ${40110 + i} ssh2`, 'inc');
        N.t += 3;
      }
      E('moodle', 'authpriv', 6, `sshd[4102]: Accepted password for admin from ${ATTACKER} port 40113 ssh2`, 'inc');
      N.t += 40;
      E('r-borde', 'local7', 5, '%SEC_LOGIN-5-LOGIN_SUCCESS: Login Success [user: admin] [Source: 10.34.1.10] [localport: 22]', 'inc');
      E('r-borde', 'local7', 5, '%SYS-5-CONFIG_I: Configured from console by admin on vty0 (10.34.1.10)', 'inc');
      N.t += 40;
      setIf(N, sw, 'Gi0/24', false);
      E('sw-core', 'local7', 3, '%LINK-3-UPDOWN: Interface GigabitEthernet0/24, changed state to down', 'inc');
      TR('sw-core', 'linkDown', 'ifIndex=24 ifDescr=Gi0/24', 3);
      break;
  }
  return { out, traps, steps };
}
/** ¿los registros del incidente, ordenados por la hora que pusieron, salen en el orden en que pasaron? */
export function ordered(lines: Line[]) {
  const inc = lines.filter((l) => l.tag === 'inc');
  if (inc.length < 3) return false;
  const byDt = [...inc].sort((a, b) => a.dt - b.dt || a.id - b.id).map((l) => l.id);
  const byT = [...inc].sort((a, b) => a.t - b.t || a.id - b.id).map((l) => l.id);
  return byDt.join() === byT.join();
}

// ---------- el tiempo pasa ----------
const BG: [string, string, number, (n: number) => string][] = [
  ['r-borde', 'local7', 6, (n) => `%DHCPD-6-ADDRESS_ASSIGN: Interface Vlan20 assigned DHCP address 10.34.20.${60 + (n % 120)}, mask 255.255.255.0`],
  ['sw-core', 'local7', 7, (n) => `%SPANTREE-7-RECV_1Q_NON_TRUNK: Received 802.1Q BPDU on non trunk Gi0/${1 + (n % 12)} VLAN20.`],
  ['moodle', 'cron', 6, () => 'CRON[5120]: (www-data) CMD (php /var/www/moodle/admin/cli/cron.php)'],
  ['ap', 'daemon', 6, (n) => `hostapd: phy0-ap0: STA 3c:22:fb:${p2(n % 90)}:1a:0${n % 9} IEEE 802.11: associated`],
];
/** pasa el tiempo: los relojes sin NTP se desvían, el tráfico suma, el NOC sondea */
export function tick(N: MonNet, secs: number) {
  const step = secs > 86400 ? 21600 : secs > 3600 ? 3600 : 300;
  let left = secs;
  let k = 0;
  while (left > 0 && k < 400) {
    const s = Math.min(step, left);
    const mbps = load(N.t + s / 2);
    N.t += s;
    left -= s;
    k++;
    for (const d of N.devs) {
      if (!d.on) continue;
      if (!d.sync.ok) d.off += (d.drift * s) / 86400;
      for (const f of d.ifs) if (f.up) f.oct += ((d.id === 'r-borde' && f.idx === 1 ? mbps : mbps * 0.08 * (f.speed / 1000)) * 1e6 * s) / 8;
    }
    settle(N);
    pollAll(N);
    const [id, fac, sev, msg] = BG[k % BG.length];
    if (dev(N, id)!.on) emit(N, id, fac === 'cron' ? 'daemon' : fac, sev, msg(N.seq));
  }
}

// ---------- configuración en texto ----------
export function iosConf(_N: MonNet, d: Dev): string[] {
  const a = d.snmp;
  return [
    `hostname ${d.sysName}`,
    '!',
    ...(d.ntp ? [`ntp server ${d.ntp}`] : []),
    ...(d.log.host ? [`logging host ${d.log.host}${d.log.tcp ? ' transport tcp port 514' : ''}`, `logging trap ${IOS_SEV[d.log.level]}`] : []),
    'service timestamps log datetime msec localtime',
    '!',
    ...(a.on && a.ver === 'v2c' && a.ro ? [`snmp-server community ${a.ro} RO${a.acl ? ' 10' : ''}`] : []),
    ...(a.on && a.ver === 'v2c' && a.rw ? [`snmp-server community ${a.rw} RW${a.acl ? ' 10' : ''}`] : []),
    ...(a.on && a.ver === 'v3' ? ['snmp-server group NOC v3 priv' + (a.acl ? ' access 10' : ''), `snmp-server user ${a.user} NOC v3 auth sha ******** priv aes 128 ********`] : []),
    ...(a.on && a.trap ? ['snmp-server enable traps snmp linkdown linkup coldstart', `snmp-server host ${a.trap} ${a.ver === 'v3' ? `version 3 priv ${a.user}` : `version 2c ${a.ro || 'public'}`}`] : []),
    ...(a.acl ? [`access-list 10 permit ${a.acl}`] : []),
    'end',
  ];
}
export function chronyConf(N: MonNet, d: Dev): string[] {
  const isNoc = d.id === 'noc';
  return [
    `# /etc/chrony/chrony.conf (${d.sysName})`,
    ...(d.ntp ? [`${d.ntp === POOL || d.ntp === POOL_IP ? 'pool' : 'server'} ${d.ntp === POOL_IP ? POOL : d.ntp} iburst`] : ['# (ningún servidor)']),
    'driftfile /var/lib/chrony/chrony.drift',
    'makestep 1 3',
    ...(isNoc && N.srv.allow ? ['allow 10.34.0.0/16'] : []),
    ...(isNoc && N.srv.local ? ['local stratum 10'] : []),
  ];
}
export function rsyslogConf(N: MonNet, d: Dev): string[] {
  if (d.id === 'noc')
    return [
      '# /etc/rsyslog.d/10-colector.conf',
      ...(N.srv.udp ? ['module(load="imudp")', 'input(type="imudp" port="514")'] : ['# (no escucha por UDP)']),
      ...(N.srv.tcp ? ['module(load="imtcp")', 'input(type="imtcp" port="514")'] : ['# (no escucha por TCP)']),
      'template(name="PorEquipo" type="string" string="/var/log/remote/%HOSTNAME%.log")',
      'if $fromhost-ip != "127.0.0.1" then { action(type="omfile" dynaFile="PorEquipo") stop }',
    ];
  return ['# /etc/rsyslog.d/90-remoto.conf', d.log.host ? `*.${SEV[d.log.level]} ${d.log.tcp ? '@@' : '@'}${d.log.host}:514` : '# (no manda nada fuera)'];
}
export function snmpdConf(d: Dev): string[] {
  const a = d.snmp;
  if (!a.on) return ['# snmpd parado'];
  return [
    '# /etc/snmp/snmpd.conf',
    'agentAddress udp:161',
    ...(a.ver === 'v2c' ? [...(a.ro ? [`rocommunity ${a.ro}${a.acl ? ' ' + a.acl : ''}`] : []), ...(a.rw ? [`rwcommunity ${a.rw}${a.acl ? ' ' + a.acl : ''}`] : [])] : [`createUser ${a.user} SHA "********" AES "********"`, `rouser ${a.user} priv`]),
    ...(a.trap ? [a.ver === 'v2c' ? `trap2sink ${a.trap} ${a.ro || 'public'}` : `trapsess -v3 -u ${a.user} -l authPriv ${a.trap}`] : []),
  ];
}

export const clone = (N: MonNet): MonNet => JSON.parse(JSON.stringify(N));
