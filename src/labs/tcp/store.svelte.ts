// Estado del laboratorio de TCP y UDP (módulo 10): los equipos, el servidor con sus servicios y su cortafuegos,
// las conexiones con sus segmentos y el terminal de cada equipo.
import { SvelteSet } from 'svelte/reactivity';
import { SimNet, type NetSpec, type Peer } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { connect, send, close, udp, sockets, scan, stopSvc, fwEval, fwTxt, hostByIp, isLoop, clock, ms, stamp, svcName, exposed, PORTS, TOP, TIME_WAIT, type TScene, type THost, type Svc, type Conn, type TSeg, type TFlow, type Rule, type Act, type Proto, type Bind, type Lose, type Sock, type TState, type PState } from '../../engine/tcp';
import { escuela, SRV_IP, PCA_IP, PCB_IP, QUICK, type Opt } from './scene';

export interface TcS {
  v: 1;
  sc: TScene;
  /** equipo cuyo terminal se ve */
  term: string;
}
export function blank(): TcS {
  return { v: 1, sc: escuela(), term: 'pc-a' };
}
export function lab(o: Opt = {}, s: Partial<Omit<TcS, 'sc'>> = {}): TcS {
  return { v: 1, sc: escuela(o), term: 'pc-a', ...s };
}
export interface Log {
  id: number;
  who: string;
  ok: boolean;
  txt: string;
  at: number;
}

// ---------- estado vivo ----------
export const ALL = 1e9;
export const G = $state({
  S: blank(),
  /** la ficha: un equipo o 'conn' */
  sel: null as string | null,
  busy: false,
  cli: 'pc-a',
  dst: 'srv',
  proto: 'tcp' as Proto,
  port: 80,
  lose: 'none' as Lose,
  /** la conexión que se dibuja */
  cid: null as number | null,
  /** cuántos de sus segmentos se ven (durante la animación) */
  shown: ALL,
  /** el segmento elegido (su número) */
  seg: null as number | null,
  cap: '',
  capN: 'i',
  hist: [] as Log[],
  /** pestaña de la vista del servidor: svcs, socks, fw, log */
  tab: 'svcs',
  last: null as null | { who: string; ok: boolean; txt: string },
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

export const host = (id: string) => G.S.sc.hosts.find((h) => h.id === id);
export const srv = () => host('srv');
export const conn = (id: number | null) => (id == null ? undefined : G.S.sc.conns.find((c) => c.id === id));
export const nameOf = (id: string) => host(id)?.name ?? id;
export function whoIp(ip: string) {
  if (isLoop(ip)) return 'él mismo';
  return hostByIp(G.S.sc, ip)?.name ?? '';
}
export const svcOf = (hid: string, sid: string) => host(hid)?.svcs.find((s) => s.id === sid);
/** el programa cliente según el sistema y el puerto */
export function progFor(hid: string, port: number, proto: Proto) {
  const win = host(hid)?.os === 'windows';
  if (proto === 'udp') return port === 53 ? (win ? 'nslookup.exe' : 'dig') : port === 123 ? (win ? 'w32tm.exe' : 'ntpdate') : win ? 'ncat.exe' : 'nc';
  if (port === 80 || port === 443 || port === 8080) return win ? 'msedge.exe' : 'firefox';
  if (port === 22) return win ? 'ssh.exe' : 'ssh';
  if (port === 3306) return win ? 'mysql.exe' : 'mariadb';
  return win ? 'ncat.exe' : 'nc';
}
/** de qué tipo es un segmento, para la lista de eventos y los colores */
export function segKind(s: TSeg) {
  if (s.proto === 'icmp') return 'icmp';
  if (s.proto === 'udp') return 'udp';
  if (s.flags.includes('RST')) return 'rst';
  if (s.flags.includes('FIN')) return 'fin';
  if (s.flags.includes('SYN')) return s.flags.includes('ACK') ? 'synack' : 'syn';
  if (s.len) return s.dir === 'cs' ? 'data-c' : 'data-s';
  return 'ack';
}

// ---------- historial y eventos ----------
function logHist(l: Omit<Log, 'id' | 'at'>) {
  G.hist = [...G.hist.slice(-9), { ...l, id: G.hist.length ? G.hist[G.hist.length - 1].id + 1 : 1, at: G.S.sc.now }];
  G.last = { who: l.who, ok: l.ok, txt: l.txt };
}
const strip = (s: string) => s.replace(/<[^>]+>/g, '');
const RES_TXT: Record<string, string> = { ok: 'conectado', refused: 'rechazada (RST)', timeout: 'tiempo agotado', unreach: 'no hay ruta: el equipo no está', icmp: 'ICMP puerto inalcanzable', down: 'el equipo está apagado', closed: 'cerrada', reset: 'cortada (RST)', none: '' };
export const resTxt = (r: string) => RES_TXT[r] ?? r;
function segEvents(c: Conn, from: number) {
  for (const s of c.segs.slice(from)) {
    const k = segKind(s);
    if (s.lost) ev(`lost-${k}`), ev('lost');
    if (s.retx) ev(`retx-${k}`), ev('retx');
    if (s.dup) ev(`dup-${k}`), ev('dup');
  }
}
export function noteFlow(f: TFlow, op: 'conn' | 'udp' | 'send' | 'big' | 'close-c' | 'close-s' | 'rst-c' | 'rst-s', via = 'map') {
  const c = f.conn;
  const port = c.sport;
  ev(op);
  ev(`${op}-${f.res}`);
  ev(`${op}-${f.res}-${port}`);
  ev(`${op}-${f.res}-${c.cli}-${port}`);
  ev(`${op}-${c.cli}-${c.srv}-${port}-${f.res}`);
  ev(`via-${via}`);
  segEvents(c, f.from);
  if (op === 'conn' && f.res === 'ok') {
    const same = G.S.sc.conns.filter((x) => x.proto === 'tcp' && x.cli === c.cli && x.sport === port && x.cs === 'ESTABLISHED');
    if (same.length >= 2) ev(`conn2-${c.cli}-${port}`);
    const onSrv = sockets(G.S.sc, c.srv).filter((s) => s.st === 'ESTABLISHED' && s.lport === port).length;
    ev(`estab-${port}-${onSrv}`);
    if (c.app) ev('app-' + c.app);
  }
  if (op === 'send' && f.res === 'ok') ev('send-ok-' + c.app);
  if (op === 'udp' && f.res === 'ok' && c.segs.some((s) => s.lost)) ev('udp-retry');
  if (op === 'big' && c.segs.slice(f.from).some((s) => s.retx && s.dir === 'sc' && !s.gap)) ev('fast-retx');
  if (op.startsWith('close')) ev('tw');
}
export function histFlow(f: TFlow, how: string) {
  const c = f.conn;
  const ok = f.res === 'ok' || f.res === 'closed' || f.res === 'reset';
  const dst = `${c.proto.toUpperCase()} ${nameOf(c.srv) || c.sip}:${c.sport}`;
  logHist({ who: c.cli, ok, txt: `${how}${how ? ' ' : ''}${dst}: ${f.res === 'ok' ? strip(f.txt).split('.')[0] : resTxt(f.res)}` });
}
/** pone una conexión en el dibujo, ya entera */
export function showConn(c: Conn, sel = c.segs.at(-1)?.n ?? null) {
  G.cid = c.id;
  G.shown = ALL;
  G.seg = sel;
}

// ---------- servicios ----------
function slog(src: string, txt: string, k: 'ok' | 'bad' | '' = '') {
  G.S.sc.log.push({ t: G.S.sc.now, host: 'srv', src, txt, k });
  if (G.S.sc.log.length > 120) G.S.sc.log.splice(0, G.S.sc.log.length - 120);
}
const UNIT_DESC: Record<string, string> = {
  sshd: 'OpenBSD Secure Shell server',
  nginx: 'A high performance web server and a reverse proxy server',
  mariadb: 'MariaDB 10.11.6 database server',
  named: 'BIND Domain Name Server',
  chronyd: 'chrony, an NTP client/server',
  notas: 'App de notas de clase (Node.js)',
  telnet: 'Internet superserver (telnetd)',
  redis: 'Advanced key-value store',
};
export const unitDesc = (id: string) => UNIT_DESC[id] ?? id;
export function setSvc(sid: string, on: boolean, hid = 'srv') {
  const s = svcOf(hid, sid);
  if (!s || s.on === on || s.sys) return;
  if (on) {
    // otro servicio en marcha con el mismo puerto: no arranca
    const clash = clashOf(hid, s, s.ls);
    if (clash) {
      slog(s.proc, `bind() to 0.0.0.0:${clash.port} failed (98: Address already in use)`, 'bad');
      ev(`svc-${sid}-clash`);
      return `No arranca: el puerto ${clash.port}/${clash.proto} ya lo usa ${clash.by}. «Address already in use».`;
    }
    s.on = true;
    slog('systemd[1]', `Started ${s.unit} - ${unitDesc(sid)}.`, 'ok');
  } else {
    const r = stopSvc(G.S.sc, hid, sid);
    G.S.sc = r.sc;
    slog('systemd[1]', `Stopped ${s.unit} - ${unitDesc(sid)}.`, 'bad');
    if (r.closed.length) {
      ev(`svc-${sid}-cut`);
      const last = conn(r.closed.at(-1)!);
      if (last) showConn(last);
    }
  }
  ev(`svc-${sid}-${on ? 'on' : 'off'}`);
  return '';
}
function clashOf(hid: string, me: Svc, ls: Svc['ls']) {
  for (const l of ls)
    for (const o of host(hid)?.svcs ?? []) {
      if (o.id === me.id || !o.on) continue;
      if (o.ls.some((x) => x.proto === l.proto && x.port === l.port && (x.addr === '0.0.0.0' || l.addr === '0.0.0.0' || x.addr === l.addr))) return { port: l.port, proto: l.proto, by: o.proc };
    }
  return null;
}
/** cambia en qué puertos y direcciones escucha un servicio, y lo reinicia */
export function saveListen(sid: string, ls: { port: string | number; addr: Bind }[]): string {
  const s = svcOf('srv', sid);
  if (!s || s.sys) return 'Ese servicio no se toca desde aquí.';
  const out: Svc['ls'] = [];
  for (let k = 0; k < s.ls.length; k++) {
    const p = Number(String(ls[k]?.port ?? '').trim());
    if (!Number.isInteger(p) || p < 1 || p > 65535) return `El puerto tiene que ser un número entre 1 y 65535 (16 bits). «${ls[k]?.port}» no vale.`;
    out.push({ proto: s.ls[k].proto, port: p, addr: ls[k].addr });
  }
  const clash = clashOf('srv', s, out);
  if (clash) return `El ${clash.port}/${clash.proto} ya lo usa ${clash.by}: dos programas no pueden escuchar en el mismo puerto y dirección.`;
  const was = JSON.stringify(s.ls);
  if (was === JSON.stringify(out)) return '';
  const on = s.on;
  if (on) setSvc(sid, false);
  const ss = svcOf('srv', sid)!;
  ss.ls = out;
  if (on) setSvc(sid, true);
  for (const l of out) {
    ev(`port-${sid}-${l.port}`);
    ev(`bind-${sid}-${l.addr}`);
  }
  ev('listen-save');
  return '';
}

// ---------- cortafuegos ----------
export function setFw(on: boolean, hid = 'srv') {
  const h = host(hid);
  if (!h || h.fw.on === on) return;
  h.fw.on = on;
  if (hid === 'srv') slog('ufw', on ? 'Firewall is active and enabled on system startup' : 'Firewall stopped and disabled on system startup', on ? 'ok' : '');
  ev(`${hid === 'srv' ? 'fw' : 'winfw'}-${on ? 'on' : 'off'}`);
}
export function setFwDef(def: 'allow' | 'drop') {
  const h = srv();
  if (!h || h.fw.def === def) return;
  h.fw.def = def;
  slog('ufw', `Default incoming policy changed to '${def === 'drop' ? 'deny' : 'allow'}'`);
  ev('fw-def-' + def);
}
export interface RuleForm {
  act: Act;
  proto: Proto | 'any';
  port: string;
  from: string;
}
const isIp = (s: string) => /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(s) && s.split('.').every((x) => +x <= 255);
export function addRule(f: RuleForm): string {
  const h = srv();
  if (!h) return '';
  const p = Number(f.port.trim());
  if (!Number.isInteger(p) || p < 1 || p > 65535) return 'Pon un puerto entre 1 y 65535.';
  const from = f.from.trim();
  if (from && !isIp(from)) return `«${from}» no es una IP. Déjalo vacío para «desde cualquiera».`;
  const r: Rule = { act: f.act, proto: f.proto, port: p, ...(from ? { from } : {}) };
  if (h.fw.rules.some((x) => JSON.stringify(x) === JSON.stringify(r))) return 'Esa regla ya está.';
  h.fw.rules.push(r);
  slog('ufw', `Rule added: ${fwTxt(r)}`);
  ev(`fw-add-${r.act}-${r.proto}-${r.port}`);
  if (r.from) ev(`fw-add-${r.act}-${r.proto}-${r.port}-${r.from}`);
  ev('fw-add');
  return '';
}
export function delRule(k: number) {
  const h = srv();
  const r = h?.fw.rules[k];
  if (!h || !r) return;
  h.fw.rules.splice(k, 1);
  slog('ufw', `Rule deleted: ${fwTxt(r)}`);
  ev(`fw-del-${r.act}-${r.proto}-${r.port}`);
  ev('fw-del');
}
export function toggleOn(id: string) {
  const h = host(id);
  if (!h) return;
  h.on = !h.on;
  if (!h.on)
    for (const c of G.S.sc.conns)
      if (c.proto === 'tcp' && (c.cli === id || c.srv === id)) {
        c.cs = 'CLOSED';
        c.ss = 'CLOSED';
        c.tw = undefined;
      }
  ev(`on-${id}-${h.on ? 'si' : 'no'}`);
}

/** lo que dice `ufw status` */
export function ufwStatus(h: THost, verbose: boolean, numbered: boolean): Line[] {
  if (!h.fw.on) return [L('Status: ', ['inactive', 'err'])];
  const out: Line[] = [L('Status: ', ['active', 'ok'])];
  if (verbose) {
    out.push(L('Logging: on (low)'));
    out.push(L('Default: ', [h.fw.def === 'drop' ? 'deny (incoming)' : 'allow (incoming)', h.fw.def === 'drop' ? 'warn' : 'ok'], ', allow (outgoing), disabled (routed)'));
    out.push(L('New profiles: skip'));
  }
  out.push(L(''));
  if (!h.fw.rules.length) {
    if (!verbose) out.push(L(['(sin reglas: todo lo que entra sigue la política por defecto, ', 'mute'], [h.fw.def === 'drop' ? 'deny' : 'allow', 'mute'], [')', 'mute']));
    return out;
  }
  const W = numbered ? 5 : 0;
  out.push(L([(numbered ? '     ' : '') + 'To'.padEnd(27) + 'Action'.padEnd(12) + 'From', 'mute']));
  out.push(L([(numbered ? '     ' : '') + '--'.padEnd(27) + '------'.padEnd(12) + '----', 'mute']));
  h.fw.rules.forEach((r, k) => {
    const to = `${r.port}${r.proto === 'any' ? '' : '/' + r.proto}`;
    const act = r.act === 'allow' ? 'ALLOW IN' : r.act === 'drop' ? 'DENY IN' : 'REJECT IN';
    out.push(L(numbered ? `[${String(k + 1).padStart(2)}] ` : ''.padEnd(W), [to.padEnd(27), 'key'], [act.padEnd(12), r.act === 'allow' ? 'ok' : 'err'], r.from ?? 'Anywhere'));
  });
  return out;
}

// ---------- terminal ----------
const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
export const termHost = () => host(G.S.term) ?? G.S.sc.hosts[0];
const MAC: Record<string, string> = { srv: '52:54:00:10:00:20', 'pc-a': '52:54:00:10:01:01', 'pc-b': '52:54:00:10:01:02' };

export function termNet(): SimNet {
  const h = termHost();
  const S = G.S.sc;
  const lan: Peer[] = S.hosts
    .filter((x) => x.id !== h.id)
    .map((x) => ({ ip: x.ip, name: x.fqdn.split('.')[0], mac: MAC[x.id], up: x.on, noIcmp: x.os === 'windows' && x.fw.on }));
  lan.push({ ip: '192.168.10.1', name: '_gateway', mac: 'c4:ad:34:10:00:01', up: true });
  const spec: NetSpec = {
    hostname: h.fqdn.split('.')[0],
    user: h.id === 'srv' ? 'admin' : 'alumno',
    iface: { name: h.id === 'srv' ? 'ens18' : 'eth0', kind: 'ether', mac: MAC[h.id], ip: h.ip, prefix: 24, up: h.on, carrier: h.on, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true, dhcp: h.id !== 'srv' },
    gw: '192.168.10.1',
    dns: [SRV_IP],
    search: 'escuela.lab',
    lan,
    internet: false,
    wan: [],
    zone: { 'srv.escuela.lab': SRV_IP, 'intranet.escuela.lab': SRV_IP, 'pc-a.escuela.lab': PCA_IP, 'pc-b.escuela.lab': PCB_IP },
    hosts: {},
    lanMs: 0.4,
  };
  return new SimNet(spec);
}

/** nombre → IP como lo haría el equipo (hosts, DNS de la escuela) */
export function resolveName(h: THost, name: string): string | null {
  const n = name.toLowerCase().replace(/\.$/, '');
  if (isIp(n)) return n;
  if (n === 'localhost') return '127.0.0.1';
  const base = n.replace(/\.escuela\.lab$/, '');
  if (base === h.fqdn.split('.')[0]) return h.ip;
  if (['srv', 'intranet', 'servidor', 'www'].includes(base)) return SRV_IP;
  if (base === 'pc-a') return PCA_IP;
  if (base === 'pc-b') return PCB_IP;
  return null;
}
const shortOf = (ip: string) => (isLoop(ip) ? 'localhost' : (hostByIp(G.S.sc, ip)?.fqdn.split('.')[0] ?? ip));
const fqdnOf = (ip: string) => (isLoop(ip) ? 'localhost' : (hostByIp(G.S.sc, ip)?.fqdn ?? ip));

/** una conexión TCP desde el terminal: conecta, manda lo que toque y cierra como lo haría el programa */
function tcpRun(h: THost, dst: string, port: number, prog: string, then: 'close' | 'send' | 'rst' | 'keep', data?: string) {
  const f = connect(G.S.sc, h.id, dst, port, { prog });
  G.S.sc = f.sc;
  noteFlow(f, 'conn', 'term');
  let f2: TFlow | undefined;
  if (f.res === 'ok') {
    if (then === 'send') {
      f2 = send(G.S.sc, f.conn.id, data != null ? { data } : {});
      G.S.sc = f2.sc;
      noteFlow(f2, 'send', 'term');
    }
    if (then !== 'keep') {
      const fc = then === 'rst' ? reset0(f.conn.id) : close(G.S.sc, f.conn.id, 'c');
      G.S.sc = fc.sc;
      noteFlow(fc, then === 'rst' ? 'rst-c' : 'close-c', 'term');
    }
  }
  const c = G.S.sc.conns.find((x) => x.id === f.conn.id)!;
  showConn(c, f.res === 'ok' ? (c.segs[2]?.n ?? null) : (c.segs.at(-1)?.n ?? null));
  histFlow(f, prog);
  return { f, f2, c };
}
function reset0(id: number) {
  const c = conn(id)!;
  c.segs.push({ ...c.segs.at(-1)!, n: c.segs.length + 1, dir: 'cs', flags: ['RST', 'ACK'], len: 0, data: undefined, lost: false, retx: false, dup: false, gap: undefined, seq: c.cseq, ack: c.sseq, win: 0, t: c.segs.at(-1)!.t + 0.05, st: ['CLOSED', 'CLOSED'], note: 'El programa termina con un RST.', sip: c.cip, sport: c.cport, dip: c.sip, dport: c.sport });
  c.cs = 'CLOSED';
  c.ss = 'CLOSED';
  return { sc: G.S.sc, conn: c, from: c.segs.length - 1, res: 'reset' as const, txt: '' };
}
function udpRun(h: THost, dst: string, port: number, prog: string, o: { retry?: number; tries?: number; data?: string } = {}) {
  const f = udp(G.S.sc, h.id, dst, port, { prog, ...o });
  G.S.sc = f.sc;
  noteFlow(f, 'udp', 'term');
  showConn(f.conn);
  histFlow(f, prog);
  return f;
}
/** cuánto tarda en salir el error: un RST es al momento; un timeout, una eternidad (aquí, recortada) */
const waitOf = (r: string) => (r === 'timeout' ? 2600 : r === 'unreach' ? 1500 : 250);
const SIMNOTE = (t: string): Line => L([`(${t})`, 'mute']);

// ---- ss y netstat ----
const SSST: Record<string, string> = { ESTABLISHED: 'ESTAB', 'SYN-RECEIVED': 'SYN-RECV' };
function ssOut(h: THost, flags: string, root: boolean): Line[] {
  const t = flags.includes('t'),
    u = flags.includes('u');
  const tcp = t || !u,
    udpOn = u || !t;
  const l = flags.includes('l'),
    a = flags.includes('a'),
    n = flags.includes('n'),
    p = flags.includes('p');
  let rows = sockets(G.S.sc, h.id).filter((s) => (s.proto === 'tcp' ? tcp : udpOn));
  if (l) rows = rows.filter((s) => s.st === 'LISTEN' || s.st === 'UNCONN');
  else if (!a) rows = rows.filter((s) => s.st !== 'LISTEN' && s.st !== 'UNCONN');
  const both = tcp && udpOn;
  const name = (port: number | '*', proto: Proto) => (port === '*' ? '*' : n ? String(port) : svcName(port, proto) || String(port));
  const addr = (ip: string, port: number | '*', proto: Proto) => `${ip}:${name(port, proto)}`;
  const head = `${both ? 'Netid'.padEnd(7) : ''}${'State'.padEnd(11)}${'Recv-Q'.padEnd(7)}${'Send-Q'.padEnd(7)}${'Local Address:Port'.padEnd(24)}${'Peer Address:Port'.padEnd(20)}${p ? 'Process' : ''}`;
  const out: Line[] = [L([head, 'mute'])];
  for (const s of rows) {
    const st = SSST[s.st] ?? s.st;
    const showP = p && s.proc && (root || ['firefox', 'curl', 'nc', 'ssh', 'telnet', 'mariadb', 'dig', 'ntpdate'].includes(s.proc));
    out.push(
      L(
        both ? s.proto.padEnd(7) : '',
        [st.padEnd(11), st === 'LISTEN' || st === 'UNCONN' ? 'key' : st === 'ESTAB' ? 'ok' : 'warn'],
        '0'.padEnd(7),
        (s.st === 'LISTEN' ? '4096' : '0').padEnd(7),
        [addr(s.laddr, s.lport, s.proto).padEnd(24), 'hl'],
        addr(s.paddr, s.pport, s.proto).padEnd(20),
        showP ? [`users:(("${s.proc}",pid=${s.pid},fd=${s.st === 'LISTEN' || s.st === 'UNCONN' ? 6 : 3}))`, 'mute'] : '',
      ),
    );
  }
  if (p && !root && rows.some((s) => s.proc && !['firefox', 'curl', 'nc', 'ssh', 'telnet', 'mariadb', 'dig', 'ntpdate'].includes(s.proc))) out.push(SIMNOTE('los procesos de otros usuarios (los servicios) no salen sin sudo: prueba sudo ss -tulpn'));
  return out;
}
const NSST: Record<string, string> = { ESTABLISHED: 'ESTABLISHED', 'SYN-SENT': 'SYN_SENT', 'SYN-RECEIVED': 'SYN_RECV', 'FIN-WAIT-1': 'FIN_WAIT1', 'FIN-WAIT-2': 'FIN_WAIT2', 'TIME-WAIT': 'TIME_WAIT', 'CLOSE-WAIT': 'CLOSE_WAIT', 'LAST-ACK': 'LAST_ACK', LISTEN: 'LISTEN', UNCONN: '' };
function netstatOut(h: THost, flags: string, root: boolean): Line[] {
  const t = flags.includes('t'),
    u = flags.includes('u');
  const tcp = t || !u,
    udpOn = u || !t;
  const l = flags.includes('l'),
    a = flags.includes('a'),
    n = flags.includes('n'),
    p = flags.includes('p');
  let rows = sockets(G.S.sc, h.id).filter((s) => (s.proto === 'tcp' ? tcp : udpOn));
  if (l) rows = rows.filter((s) => s.st === 'LISTEN' || s.st === 'UNCONN');
  else if (!a) rows = rows.filter((s) => s.st !== 'LISTEN' && s.st !== 'UNCONN');
  const nm = (ip: string, port: number | '*', proto: Proto) => `${ip}:${port === '*' ? '*' : n ? port : svcName(port, proto) || port}`;
  const out: Line[] = [L([`Active Internet connections (${l ? 'only servers' : a ? 'servers and established' : 'w/o servers'})`, 'mute']), L([`Proto Recv-Q Send-Q ${'Local Address'.padEnd(23)} ${'Foreign Address'.padEnd(23)} ${'State'.padEnd(11)} ${p ? 'PID/Program name' : ''}`, 'mute'])];
  for (const s of rows)
    out.push(L(s.proto.padEnd(6), '0'.padEnd(7), '0'.padEnd(7), [nm(s.laddr, s.lport, s.proto).padEnd(23), 'hl'], ' ', nm(s.paddr, s.pport, s.proto).padEnd(23), ' ', [(NSST[s.st] ?? s.st).padEnd(11), s.st === 'ESTABLISHED' ? 'ok' : s.st === 'LISTEN' ? 'key' : 'warn'], ' ', p ? [root || !s.svc ? `${s.pid}/${s.proc}` : '-', 'mute'] : ''));
  return out;
}
function winNetstat(h: THost, flags: string, filter?: string): Line[] {
  const n = flags.includes('n'),
    o = flags.includes('o'),
    a = flags.includes('a');
  let rows = sockets(G.S.sc, h.id);
  if (!a) rows = rows.filter((s) => s.st !== 'LISTEN' && s.st !== 'UNCONN');
  const WST: Record<string, string> = { ESTABLISHED: 'ESTABLISHED', LISTEN: 'LISTENING', 'TIME-WAIT': 'TIME_WAIT', 'CLOSE-WAIT': 'CLOSE_WAIT', 'SYN-SENT': 'SYN_SENT', 'FIN-WAIT-2': 'FIN_WAIT_2', 'FIN-WAIT-1': 'FIN_WAIT_1', 'LAST-ACK': 'LAST_ACK', UNCONN: '' };
  const ad = (ip: string, port: number | '*', proto: Proto, peer: boolean) => {
    if (proto === 'udp' && peer) return '*:*';
    if (n) return `${ip}:${port === '*' ? 0 : port}`;
    const hn = ip === '0.0.0.0' ? 'pc-b' : shortOf(ip);
    return `${hn}:${port === '*' ? 0 : svcName(port as number, proto) || port}`;
  };
  const head: Line[] = [L(''), L('Conexiones activas'), L(''), L([`  ${'Proto'.padEnd(7)}${'Dirección local'.padEnd(23)}${'Dirección remota'.padEnd(23)}${'Estado'.padEnd(16)}${o ? 'PID' : ''}`, 'mute'])];
  const body: Line[] = rows
    .sort((x, y) => (x.proto === y.proto ? 0 : x.proto === 'tcp' ? -1 : 1))
    .map((s) => L('  ', s.proto.toUpperCase().padEnd(7), [ad(s.laddr, s.lport, s.proto, false).padEnd(23), 'hl'], ad(s.paddr, s.pport, s.proto, true).padEnd(23), [(WST[s.st] ?? '').padEnd(16), s.st === 'ESTABLISHED' ? 'ok' : s.st === 'LISTEN' ? 'key' : 'warn'], o ? String(s.pid || 4) : ''));
  if (filter) return body.filter((l) => l.map((x) => x[0]).join('').includes(filter));
  return [...head, ...body];
}

// ---- nmap ----
function nmapOut(h: THost, dst: string, ports: number[] | null, proto: Proto): Line[] {
  const t = hostByIp(G.S.sc, dst) ?? (isLoop(dst) ? h : undefined);
  const when = `2026-12-14 ${clock(G.S.sc.now, false).split(' ')[1]} CST`;
  const out: Line[] = [L(['Starting Nmap 7.94SVN ( https://nmap.org ) at ' + when, 'mute'])];
  if (!t || !t.on) {
    out.push(L(['Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn', 'warn']));
    out.push(L(`Nmap done: 1 IP address (0 hosts up) scanned in 3.04 seconds`));
    return out;
  }
  const list = ports ?? [...new Set([...TOP, ...t.svcs.flatMap((s) => s.ls.filter((l) => l.proto === proto).map((l) => l.port))])].sort((a, b) => a - b);
  const total = ports ? ports.length : 1000;
  const r = scan(G.S.sc, h.id, dst, list, proto);
  // el estado de los puertos que no se miran uno a uno: lo que diga la política del cortafuegos
  const rest: PState = t.fw.on && t.fw.def === 'drop' && !isLoop(dst) ? (proto === 'udp' ? 'open|filtered' : 'filtered') : 'closed';
  const counts: Record<string, number> = {};
  for (const x of r) counts[x.st] = (counts[x.st] ?? 0) + 1;
  counts[rest] = (counts[rest] ?? 0) + (total - list.length);
  const major = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'closed') as PState;
  const shown = r.filter((x) => x.st !== major || (ports && ports.length <= 10));
  out.push(L('Nmap scan report for ', [`${t.fqdn} (${t.ip})`, 'key']));
  out.push(L(`Host is up (0.000${isLoop(dst) ? '012' : '41'}s latency).`));
  const why = (s: string) => (s === 'closed' ? (proto === 'tcp' ? 'reset' : 'port-unreach') : 'no-response');
  if (!shown.length) {
    out.push(L(`All ${total} scanned ports on ${t.fqdn} (${t.ip}) are in ignored states.`));
    out.push(L(`Not shown: ${total} ${major} ${proto} ports (${why(major)})`));
  } else {
    const hidden = total - shown.length;
    if (hidden > 0) out.push(L(`Not shown: ${hidden} ${major} ${proto} ports (${why(major)})`));
    out.push(L(['PORT      STATE         SERVICE', 'mute']));
    for (const x of shown) out.push(L(`${x.port}/${proto}`.padEnd(10), [x.st.padEnd(14), x.st === 'open' ? 'ok' : x.st === 'closed' ? 'err' : 'warn'], svcName(x.port, proto) || 'unknown'));
  }
  if (!isLoop(dst) && t.id !== h.id) out.push(L(`MAC Address: ${MAC[t.id].toUpperCase()} (QEMU virtual NIC)`));
  out.push(L(''));
  out.push(L(`Nmap done: 1 IP address (1 host up) scanned in ${proto === 'udp' ? '1.28' : rest === 'filtered' ? '4.37' : '0.18'} seconds`));
  return out;
}
function parsePorts(s: string): number[] | null {
  const out: number[] = [];
  for (const part of s.split(',')) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const a = +m[1],
      b = m[2] ? +m[2] : a;
    if (a < 1 || b > 65535 || b < a || b - a > 2000) return null;
    for (let p = a; p <= b; p++) out.push(p);
  }
  return out;
}

// ---- curl ----
function parseUrl(u: string): { scheme: string; host: string; port: number; path: string } | null {
  const m = u.match(/^(?:(https?):\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/i);
  if (!m) return null;
  const scheme = (m[1] ?? 'http').toLowerCase();
  return { scheme, host: m[2], port: m[3] ? +m[3] : scheme === 'https' ? 443 : 80, path: m[4] ?? '/' };
}
const TITLE: Record<string, string> = { http: 'Intranet de la escuela', https: 'Intranet de la escuela', notas: 'Notas de clase' };
function curlRun(h: THost, args: string[], win: boolean): RunResult {
  const cmd = 'curl';
  const v = args.includes('-v');
  const head = args.includes('-I') || args.includes('--head');
  const url = args.find((a) => !a.startsWith('-'));
  if (!url) return one(cmd, args, [L(["curl: try 'curl --help' or 'curl --manual' for more information"])], false);
  const u = parseUrl(url);
  if (!u) return one(cmd, args, [L(['curl: (3) URL rejected: Malformed input to a URL function', 'err'])], false);
  const ip = resolveName(h, u.host);
  if (!ip) return one(cmd, args, [L([`curl: (6) Could not resolve host: ${u.host}`, 'err'])], false, 300);
  const prog = win ? 'curl.exe' : 'curl';
  const pre: Line[] = v ? [L(['*   Trying ', 'mute'], [`${ip}:${u.port}`, 'key'], ['...', 'mute'])] : [];
  const { f, f2 } = tcpRun(h, ip, u.port, prog, 'send');
  const c = f.conn;
  if (f.res !== 'ok') {
    const ev2 = `curl-fail-${u.port}`;
    ev(ev2);
    ev(`curl-${h.id}-fail-${u.port}`);
    const after = win ? 2032 : f.res === 'timeout' ? 130343 : 0;
    const msg =
      f.res === 'refused'
        ? `curl: (7) Failed to connect to ${u.host} port ${u.port} after ${after} ms: Couldn't connect to server`
        : f.res === 'timeout'
          ? `curl: (28) Failed to connect to ${u.host} port ${u.port} after ${win ? 21036 : after} ms: ${win ? 'Timed out' : 'Connection timed out'}`
          : `curl: (7) Failed to connect to ${u.host} port ${u.port} after 3071 ms: ${win ? "Couldn't connect to server" : 'No route to host'}`;
    const lines = [...pre];
    if (v && f.res === 'refused') lines.push(L([`* connect to ${ip} port ${u.port} from ${c.cip} port ${c.cport} failed: Connection refused`, 'mute']));
    lines.push(L([msg, 'err']));
    if (f.res === 'timeout') lines.push(SIMNOTE(win ? 'Windows tarda 21 s en rendirse; aquí se recorta' : 'en la realidad, unos 2 minutos de espera; aquí se recorta'));
    return one(cmd, args, lines, false, waitOf(f.res));
  }
  ev(`curl-ok-${u.port}`);
  ev(`curl-${h.id}-ok-${u.port}`);
  const app = c.app;
  if (v) pre.push(L(['* Connected to ', 'mute'], [`${u.host} (${ip}) port ${u.port}`, 'ok'], [` (#0) desde ${c.cip}:${c.cport}`, 'mute']));
  if (app !== 'http' && app !== 'https' && app !== 'notas') {
    // no es una web: lo que contesta no es HTTP
    const lines = [...pre];
    if (app === 'ssh' || app === 'mysql' || app === 'telnet') lines.push(L(['curl: (1) Received HTTP/0.9 when not allowed', 'err']));
    else lines.push(L(['curl: (52) Empty reply from server', 'err']));
    lines.push(SIMNOTE(`la conexión TCP sí se hizo (el puerto ${u.port} está abierto), pero quien contesta habla ${app === 'ssh' ? 'SSH' : app === 'mysql' ? 'el protocolo de MariaDB' : app}, no HTTP`));
    return one(cmd, args, lines, false, 300);
  }
  const srvSoft = app === 'notas' ? 'Express' : 'nginx/1.22.1';
  const hdr: Line[] = [L(['HTTP/1.1 200 OK', 'ok']), L(`Server: ${srvSoft}`), L(`Date: Mon, 14 Dec 2026 ${clock(G.S.sc.now).split(' ')[1]} GMT`), L('Content-Type: text/html; charset=utf-8'), L(`Content-Length: ${app === 'notas' ? 1080 : 612}`), L('Connection: keep-alive')];
  if (v) {
    const req: Line[] = [L(['> ', 'mute'], [`${head ? 'HEAD' : 'GET'} ${u.path} HTTP/1.1`, 'key']), L(['> Host: ' + u.host + (u.port !== 80 && u.port !== 443 ? ':' + u.port : ''), 'mute']), L([`> User-Agent: curl/8.5.0`, 'mute']), L(['> Accept: */*', 'mute']), L(['>', 'mute'])];
    if (u.scheme === 'https') pre.push(L(['* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384', 'mute']));
    const resp = hdr.map((l) => [['< ', 'mute'] as [string, string?], ...l]);
    const body = head ? [] : [L(`<!DOCTYPE html><html><head><title>${TITLE[app]}</title></head>`), L('…')];
    return res(cmd, args, [{ lines: [...pre, ...req], wait: 200 }, { lines: [...resp, L(['<', 'mute']), ...body, L([`* Connection #0 to host ${u.host} left intact`, 'mute'])], wait: 250 }]);
  }
  if (head) return one(cmd, args, hdr, true, 300);
  void f2;
  return one(cmd, args, [L(`<!DOCTYPE html><html lang="es"><head><title>`, [TITLE[app], 'hl'], `</title></head>`), L(`<body><h1>${TITLE[app]}</h1> …</body></html>`)], true, 300);
}

// ---- nc ----
function ncRun(h: THost, args: string[], piped?: string): RunResult {
  const cmd = 'nc';
  const fl = args.filter((a) => a.startsWith('-')).join('').replace(/-/g, '');
  const rest = args.filter((a, k) => !a.startsWith('-') && !(args[k - 1] === '-w' || args[k - 1] === '-q' || args[k - 1] === '-p'));
  const pIdx = args.indexOf('-p');
  const z = fl.includes('z'),
    v = fl.includes('v'),
    u = fl.includes('u'),
    l = fl.includes('l');
  const proto: Proto = u ? 'udp' : 'tcp';
  if (l) {
    const port = Number(pIdx >= 0 ? args[pIdx + 1] : rest[0]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return one(cmd, args, [L(['Uso: nc -l 9000 (escucha en el puerto 9000)', 'err'])], false);
    if (port < 1024 && h.id !== 'srv') return one(cmd, args, [L(['nc: Permission denied', 'err']), SIMNOTE('los puertos por debajo de 1024 solo los abre root: usa uno alto, como 9000')], false);
    const busy = sockets(G.S.sc, h.id).find((s) => s.proto === proto && s.lport === port && (s.st === 'LISTEN' || s.st === 'UNCONN'));
    if (busy) return one(cmd, args, [L(['nc: Address already in use', 'err']), SIMNOTE(`el ${port}/${proto} ya lo tiene ${busy.proc}`)], false);
    const svc: Svc = { id: 'nc' + port + proto, name: `nc en el ${port}`, proc: 'nc', unit: 'nc', app: 'chat', on: true, ls: [{ proto, port, addr: '0.0.0.0' }], pid: 4388, desc: 'Un nc escuchando, lanzado desde el terminal.' };
    h.svcs.push(svc);
    ev(`nc-l-${port}`);
    ev(`nc-l-${h.id}-${port}`);
    return one(cmd, args, [...(v ? [L(['Listening on 0.0.0.0 ' + port, 'ok'])] : []), SIMNOTE(`se queda escuchando de fondo. Desde otro equipo: echo hola | nc ${h.ip} ${port}. Para pararlo: kill %1`)]);
  }
  const target = rest[0];
  const pr = rest[1];
  if (!target || !pr) return one(cmd, args, [L(['Uso: nc -zv <host> <puerto>   ¿está abierto?', 'err']), L(['     echo hola | nc <host> <puerto>   manda un texto', 'mute']), L(['     nc -l 9000   escucha en el 9000', 'mute'])], false);
  const ip = resolveName(h, target);
  if (!ip) return one(cmd, args, [L([`nc: getaddrinfo for host "${target}" port ${pr}: Name or service not known`, 'err'])], false, 300);
  const ports = parsePorts(pr);
  if (!ports) return one(cmd, args, [L([`nc: port range not valid: ${pr}`, 'err'])], false);
  if (z) {
    const lines: Line[] = [];
    let allOk = true;
    for (const port of ports.slice(0, 30)) {
      const svcn = svcName(port, proto) || '*';
      if (proto === 'udp') {
        const f = udpRun(h, ip, port, 'nc', { tries: 1, retry: 1000, data: 'X' });
        const r = f.res;
        ev(`nc-${r === 'ok' ? 'open' : r}-${port}`);
        ev(`nc-${h.id}-${r === 'ok' ? 'open' : r}-${port}`);
        if (r === 'icmp') {
          allOk = false;
          if (v) lines.push(L([`nc: connect to ${target} (${ip}) port ${port} (udp) failed: Connection refused`, 'err']));
        } else if (v) lines.push(L(`Connection to ${target} (${ip}) ${port} port [udp/${svcn}] `, ['succeeded!', 'ok']));
        if (r === 'timeout' || (r === 'ok' && !f.conn.segs.some((s) => s.dir === 'sc'))) lines.push(SIMNOTE('ojo: en UDP, «succeeded» solo quiere decir que no volvió un ICMP de «inalcanzable». Puede estar filtrado'));
        continue;
      }
      const { f } = tcpRun(h, ip, port, 'nc', 'close');
      const r = f.res === 'ok' ? 'open' : f.res;
      ev(`nc-${r}-${port}`);
      ev(`nc-${h.id}-${r}-${port}`);
      if (f.res === 'ok') {
        if (v) lines.push(L(`Connection to ${target} (${ip}) ${port} port [tcp/${svcn}] `, ['succeeded!', 'ok']));
      } else {
        allOk = false;
        if (v || ports.length === 1)
          lines.push(L([`nc: connect to ${target} (${ip}) port ${port} (tcp) ${f.res === 'timeout' ? 'timed out: Operation now in progress' : f.res === 'refused' ? 'failed: Connection refused' : 'failed: No route to host'}`, 'err']));
      }
    }
    const worst = lines.length ? (lines.some((l) => l.some((s) => s[0].includes('timed out'))) ? 'timeout' : 'refused') : 'ok';
    return one(cmd, args, lines, allOk, allOk ? 250 : waitOf(worst));
  }
  // conectar y mandar (o solo mirar qué dice el servidor)
  const port = ports[0];
  if (proto === 'udp') {
    const f = udpRun(h, ip, port, 'nc', { data: piped ?? 'hola', tries: 1 });
    ev(`nc-send-${f.res}`);
    if (f.res === 'icmp') return one(cmd, args, [L([`nc: Connection refused`, 'err'])], false, 250);
    return one(cmd, args, f.reply ? [L([f.reply, 'val'])] : [SIMNOTE(f.res === 'ok' ? `el datagrama salió; nc no sabe si llegó: UDP no confirma` : 'nadie contestó')], true, 300);
  }
  const { f, c } = tcpRun(h, ip, port, 'nc', piped != null ? 'send' : 'close', piped);
  if (f.res !== 'ok') return one(cmd, args, v ? [L([`nc: connect to ${target} (${ip}) port ${port} (tcp) ${f.res === 'timeout' ? 'timed out: Operation now in progress' : 'failed: Connection refused'}`, 'err'])] : [], false, waitOf(f.res));
  if (piped != null) ev('nc-send');
  const lines: Line[] = [];
  if (v) lines.push(L(`Connection to ${target} (${ip}) ${port} port [tcp/${svcName(port, 'tcp') || '*'}] `, ['succeeded!', 'ok']));
  if (f.reply) lines.push(L([f.reply.replace(/^saludo: /, ''), 'val']));
  if (piped != null && c.app === 'chat') lines.push(SIMNOTE(`llegó al nc de ${nameOf(c.srv)}: «${piped}». Míralo en su registro`));
  if (piped == null) lines.push(SIMNOTE('nc se queda esperando a que escribas; en el simulador se cierra solo (con FIN)'));
  return one(cmd, args, lines, true, 300);
}

// ---- systemctl y ufw ----
const UNITS: Record<string, string> = { ssh: 'sshd', sshd: 'sshd', nginx: 'nginx', mariadb: 'mariadb', mysql: 'mariadb', named: 'named', bind9: 'named', chrony: 'chronyd', chronyd: 'chronyd', notas: 'notas', 'inetutils-inetd': 'telnet', inetd: 'telnet', telnet: 'telnet', 'redis-server': 'redis', redis: 'redis' };
function svcStatus(s: Svc): Line[] {
  const on = s.on;
  return [
    L([on ? '● ' : '○ ', on ? 'ok' : 'mute'], `${s.unit} - ${unitDesc(s.id)}`),
    L(`     Loaded: loaded (/lib/systemd/system/${s.unit}; enabled; preset: enabled)`),
    L('     Active: ', [on ? 'active (running)' : 'inactive (dead)', on ? 'ok' : 'err'], on ? ` since Mon 2026-12-14 07:58:${String(10 + (s.pid % 40)).padStart(2, '0')} CST` : ''),
    ...(on ? [L(`   Main PID: ${s.pid} (${s.proc})`), L(['     Listen: ', 'mute'], [s.ls.map((l) => `${l.addr}:${l.port}/${l.proto}`).join(', '), 'hl'])] : []),
  ];
}
function systemctl(h: THost, args: string[], sudo: boolean): RunResult | null {
  const [verb, unit0] = args;
  const unit = (unit0 ?? '').replace(/\.service$/, '');
  const sid = UNITS[unit];
  if (!verb || !unit0) return null;
  const s = sid ? svcOf(h.id, sid) : undefined;
  if (!s) return one('systemctl', args, [L([`Unit ${unit}.service could not be found.`, 'err'])], false);
  if (verb === 'status') {
    ev(`systemctl-status-${sid}`);
    return one('systemctl', args, svcStatus(s), s.on);
  }
  if (['start', 'stop', 'restart'].includes(verb)) {
    if (!sudo) return one('systemctl', args, [L([`Failed to ${verb} ${s.unit}: Access denied`, 'err']), L(['Usa ', 'mute'], ['sudo', 'key'])], false);
    if (verb !== 'start') setSvc(sid, false, h.id);
    const e = verb !== 'stop' ? setSvc(sid, true, h.id) : '';
    ev(`systemctl-${verb}-${sid}`);
    if (e) return one('systemctl', args, [L([`Job for ${s.unit} failed because the control process exited with error code.`, 'err']), SIMNOTE(e)], false, 400);
    return one('systemctl', args, [], true, 400);
  }
  return null;
}
function ufw(h: THost, args: string[], sudo: boolean): RunResult {
  const cmd = 'ufw';
  if (h.id !== 'srv') return one(cmd, args, [L(['ufw: orden no encontrada en este equipo', 'err']), SIMNOTE('el cortafuegos que se administra aquí es el del Servidor')], false);
  if (!sudo) return one(cmd, args, [L(['ERROR: You need to be root to run this script', 'err'])], false);
  const [a0, ...r] = args;
  if (!a0 || a0 === 'status') {
    ev('ufw-status');
    return one(cmd, args, ufwStatus(h, r.includes('verbose'), r.includes('numbered')));
  }
  if (a0 === 'enable') {
    setFw(true);
    return one(cmd, args, [L(['Command may disrupt existing ssh connections. Proceed with operation (y|n)? y', 'warn']), L(['Firewall is active and enabled on system startup', 'ok'])], true, 300);
  }
  if (a0 === 'disable') {
    setFw(false);
    return one(cmd, args, [L('Firewall stopped and disabled on system startup')], true, 300);
  }
  if (a0 === 'default') {
    const p = r[0];
    if (p !== 'deny' && p !== 'allow' && p !== 'reject') return one(cmd, args, [L(['Uso: sudo ufw default deny incoming', 'err'])], false);
    setFwDef(p === 'allow' ? 'allow' : 'drop');
    return one(cmd, args, [L(`Default incoming policy changed to '${p}'`), L('(be sure to update your rules accordingly)')]);
  }
  if (a0 === 'delete') {
    const k = Number(r[0]);
    if (Number.isInteger(k) && k >= 1) {
      if (!h.fw.rules[k - 1]) return one(cmd, args, [L(['ERROR: Could not find rule ' + k, 'err'])], false);
      const txt = fwTxt(h.fw.rules[k - 1]);
      delRule(k - 1);
      return one(cmd, args, [L(`Deleting: ${txt}`), L('Proceed with operation (y|n)? y'), L(['Rule deleted', 'ok'])]);
    }
    const p = parseRule(r);
    if (!p) return one(cmd, args, [L(['Uso: sudo ufw delete 2   (el número de ufw status numbered)', 'err'])], false);
    const i = h.fw.rules.findIndex((x) => x.act === p.act && x.port === p.port && x.proto === p.proto && (x.from ?? '') === (p.from ?? ''));
    if (i < 0) return one(cmd, args, [L(['Could not delete non-existent rule', 'err'])], false);
    delRule(i);
    return one(cmd, args, [L(['Rule deleted', 'ok'])]);
  }
  if (a0 === 'allow' || a0 === 'deny' || a0 === 'reject') {
    const p = parseRule(args);
    if (!p) return one(cmd, args, [L(['Uso: sudo ufw allow 80/tcp   o   sudo ufw allow from 192.168.10.101 to any port 3306 proto tcp', 'err'])], false);
    const e = addRule({ act: p.act, proto: p.proto, port: String(p.port), from: p.from ?? '' });
    if (e) return one(cmd, args, [L(['Skipping adding existing rule', 'mute'])]);
    return one(cmd, args, [L(['Rule added', 'ok'])]);
  }
  return one(cmd, args, [L([`ERROR: Invalid syntax`, 'err']), L(['Prueba: sudo ufw status, sudo ufw allow 22/tcp, sudo ufw deny 3306, sudo ufw delete 2, sudo ufw enable', 'mute'])], false);
}
function parseRule(w: string[]): { act: Act; proto: Proto | 'any'; port: number; from?: string } | null {
  const act: Act = w[0] === 'allow' ? 'allow' : w[0] === 'deny' ? 'drop' : w[0] === 'reject' ? 'reject' : (null as unknown as Act);
  if (!act) return null;
  let proto: Proto | 'any' = 'any';
  let port = NaN;
  let from: string | undefined;
  if (w[1] === 'from') {
    from = w[2];
    const k = w.indexOf('port');
    port = Number(w[k + 1]);
    const pk = w.indexOf('proto');
    if (pk >= 0) proto = w[pk + 1] === 'udp' ? 'udp' : 'tcp';
    if (!from || !isIp(from)) return null;
  } else {
    const m = (w[1] ?? '').match(/^(\d+)(?:\/(tcp|udp))?$/);
    const named: Record<string, [number, Proto | 'any']> = { ssh: [22, 'tcp'], http: [80, 'tcp'], https: [443, 'tcp'], ntp: [123, 'udp'], domain: [53, 'any'], dns: [53, 'any'], mysql: [3306, 'tcp'] };
    if (m) {
      port = +m[1];
      proto = (m[2] as Proto) ?? 'any';
    } else if (named[w[1]]) [port, proto] = named[w[1]];
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { act, proto, port, from };
}

// ---- Windows ----
function winPing(h: THost, dst: string): Chunk[] {
  const ip = resolveName(h, dst);
  if (!ip) return [{ lines: [L([`La solicitud de ping no pudo encontrar el host ${dst}. Compruebe el nombre y vuelva a intentarlo.`, 'err'])], wait: 300 }];
  const t = hostByIp(G.S.sc, ip);
  const okp = isLoop(ip) || ip === h.ip || (t?.on && !(t.os === 'windows' && t.fw.on));
  const chunks: Chunk[] = [{ lines: [L(''), L(`Haciendo ping a ${ip !== dst ? `${dst} [${ip}]` : ip} con 32 bytes de datos:`)], wait: 100 }];
  for (let k = 0; k < 4; k++) chunks.push({ lines: [okp ? L('Respuesta desde ', [ip, 'hl'], ': bytes=32 tiempo<1m TTL=64') : L(['Tiempo de espera agotado para esta solicitud.', 'err'])], wait: okp ? 600 : 1400 });
  chunks.push({ lines: [L(''), L(`Estadísticas de ping para ${ip}:`), L(`    Paquetes: enviados = 4, recibidos = ${okp ? 4 : 0}, perdidos = ${okp ? 0 : 4}`), L(`    (${okp ? 0 : 100}% perdidos),`)] });
  ev(`win-ping-${okp ? 'ok' : 'fail'}`);
  return chunks;
}

// ---- archivos ----
const SERVICES: [string, string, string?][] = [
  ['ftp', '21/tcp'], ['ssh', '22/tcp', '# SSH Remote Login Protocol'], ['telnet', '23/tcp'], ['smtp', '25/tcp', 'mail'], ['domain', '53/tcp', '# Domain Name Server'], ['domain', '53/udp'],
  ['bootps', '67/udp'], ['bootpc', '68/udp'], ['http', '80/tcp', 'www # WorldWideWeb HTTP'], ['pop3', '110/tcp', 'pop-3'], ['ntp', '123/udp', '# Network Time Protocol'],
  ['imap2', '143/tcp', 'imap'], ['snmp', '161/udp'], ['https', '443/tcp', '# http protocol over TLS/SSL'], ['https', '443/udp', '# HTTP/3'], ['microsoft-ds', '445/tcp'],
  ['syslog', '514/udp'], ['submission', '587/tcp'], ['ipp', '631/tcp', '# Internet Printing Protocol'], ['imaps', '993/tcp'], ['openvpn', '1194/udp'], ['mysql', '3306/tcp'],
  ['postgresql', '5432/tcp', 'postgres'], ['redis', '6379/tcp'], ['http-alt', '8080/tcp', 'webcache # WWW caching service'],
];
const svcLine = ([n, p, c]: [string, string, string?]) => L([n.padEnd(16), 'key'], [p.padEnd(15), 'hl'], [c ?? '', 'mute']);

const sudoNeeded = (cmd: string): Line[] => [L([`${cmd}: Permission denied`, 'err']), L(['Prueba con ', 'mute'], ['sudo', 'key'])];

export function termPre(lineIn: string, net: SimNet): RunResult | null {
  void net;
  let line = lineIn.trim();
  // tuberías sencillas: echo X | nc …, … | grep X, … | findstr X
  let piped: string | undefined;
  let grep: string | undefined;
  const em = line.match(/^echo\s+(?:"([^"]*)"|'([^']*)'|(.+?))\s*\|\s*(nc\s.+)$/);
  if (em) {
    piped = em[1] ?? em[2] ?? em[3];
    line = em[4];
  }
  const gm = line.match(/^(.*?)\s*\|\s*(?:grep|findstr)\s+(?:-i\s+)?["']?([^"']+?)["']?\s*$/i);
  if (gm) {
    line = gm[1];
    grep = gm[2];
  }
  const r = run(line, piped);
  if (r && grep) {
    const g = grep.toLowerCase();
    for (const ch of r.chunks) ch.lines = ch.lines.filter((l) => l.map((s) => s[0]).join('').toLowerCase().includes(g));
  }
  return r;
}

function run(lineIn: string, piped?: string): RunResult | null {
  const words = lineIn.trim().match(/"[^"]*"|'[^']*'|\S+/g)?.map((w) => w.replace(/^["']|["']$/g, '')) ?? [];
  let [cmd, ...args] = words;
  if (!cmd) return null;
  let sudo = false;
  if (cmd === 'sudo') {
    sudo = true;
    [cmd, ...args] = args;
    if (!cmd) return null;
  }
  const h = termHost();
  if (!h) return null;
  const lc = cmd.toLowerCase();
  const root = sudo;

  // ---- Windows ----
  if (h.os === 'windows') {
    if (lc === 'help' || lc === 'ayuda')
      return one('help', args, [
        L(['Órdenes de este equipo (Windows):', 'mute']),
        ...[
          ['netstat -an', 'conexiones y puertos en escucha, en números'],
          ['netstat -ano', 'lo mismo con el PID del programa'],
          ['netstat -an | findstr 80', 'solo las líneas con 80'],
          ['curl http://192.168.10.20', 'pide la web (curl.exe viene con Windows)'],
          ['curl -v http://srv:8080', 'con el detalle de la conexión'],
          ['ping 192.168.10.20', '¿responde? (ICMP, sin puertos)'],
          ['ipconfig', 'la IP de este equipo'],
          ['cls', 'limpia la pantalla'],
        ].map(([c, d]) => L([c.padEnd(28), 'key'], [d, 'mute'])),
      ]);
    if (lc === 'cls' || lc === 'clear') return { cmd, args, chunks: [], ok: true, clear: true };
    if (lc === 'netstat') {
      const fl = args.filter((a) => a.startsWith('-')).join('').replace(/-/g, '').toLowerCase();
      ev('win-netstat');
      if (fl.includes('o')) ev('win-netstat-o');
      ev('netstat-' + h.id);
      const out = winNetstat(h, fl || 'n');
      if (out.some((l) => l.some((s) => s[0].includes('TIME_WAIT')))) ev('netstat-tw');
      return one(cmd, args, out, true, fl.includes('n') ? 200 : 900);
    }
    if (lc === 'curl' || lc === 'curl.exe') return curlRun(h, args, true);
    if (lc === 'ping') {
      const dst = args.find((x) => !x.startsWith('-') && !/^\d+$/.test(x));
      if (!dst) return one(cmd, args, [L(['Uso: ping 192.168.10.20', 'err'])], false);
      return res(cmd, args, winPing(h, dst));
    }
    if (lc === 'ipconfig')
      return one(cmd, args, [L(''), L('Configuración IP de Windows'), L(''), L('Adaptador de Ethernet Ethernet:'), L(''), L('   Dirección IPv4. . . . . . . . . . . . . . : ', [h.ip, 'hl']), L('   Máscara de subred . . . . . . . . . . . . : 255.255.255.0'), L('   Puerta de enlace predeterminada . . . . . : 192.168.10.1')]);
    if (lc === 'telnet') return one(cmd, args, [L([`"telnet" no se reconoce como un comando interno o externo,`, 'err']), L(['programa o archivo por lotes ejecutable.', 'err']), SIMNOTE('el cliente Telnet viene desactivado en Windows. Para probar un puerto: curl -v http://ip:puerto, o Test-NetConnection en PowerShell')], false);
    return one(cmd, args, [L([`"${cmd}" no se reconoce como un comando interno o externo,`, 'err']), L(['programa o archivo por lotes ejecutable.', 'err']), L(['Este equipo es Windows. Escribe ', 'mute'], ['help', 'key'], [' para ver lo que hay.', 'mute'])], false);
  }

  // ---- Linux ----
  if (cmd === 'help') {
    const Hs: [string, string][] = [
      ['ss -tln', 'puertos TCP en escucha (t: TCP, l: escuchando, n: números)'],
      ['ss -tulpn', 'TCP y UDP, con el programa (p) (los de otros: con sudo)'],
      ['ss -tan', 'todas las conexiones TCP, con su estado'],
      ['nc -zv <host> <puerto>', '¿está abierto ese puerto TCP?'],
      ['nc -zvu <host> <puerto>', 'lo mismo en UDP'],
      ['echo hola | nc <host> <puerto>', 'manda un texto por TCP'],
      ['nc -l 9000', 'abre tú un puerto y escucha'],
      ['curl -v http://<host>:<puerto>', 'pide una web y enseña la conexión'],
      ['telnet <host> <puerto>', 'conecta a mano a un puerto'],
      ['nmap <host>', 'qué puertos tiene abiertos, cerrados o filtrados'],
      ['dig @192.168.10.20 escuela.lab', 'una pregunta DNS por UDP (+tcp: por TCP)'],
      ['ntpdate -q 192.168.10.20', 'pregunta la hora por UDP 123'],
      ['grep -w 22 /etc/services', 'el nombre de un puerto conocido'],
      ['cat /proc/sys/net/ipv4/ip_local_port_range', 'de dónde salen los puertos efímeros'],
    ];
    if (h.id === 'srv')
      Hs.push(['sudo systemctl status nginx', 'si un servicio está en marcha'], ['sudo systemctl stop|start nginx', 'pararlo o arrancarlo'], ['sudo ufw status numbered', 'las reglas del cortafuegos'], ['sudo ufw allow 8080/tcp', 'abre un puerto (deny: descartar; reject: rechazar)'], ['sudo tail /var/log/ufw.log', 'lo que ha bloqueado el cortafuegos']);
    return one('help', args, [L(['Órdenes de este equipo:', 'mute']), ...Hs.map(([c, d]) => L([c.padEnd(44), 'key'], [d, 'mute']))]);
  }
  if (cmd === 'ss') {
    const fl = args.filter((a) => a.startsWith('-')).join('').replace(/-/g, '');
    const out = ssOut(h, fl, root);
    ev('ss');
    ev('ss-' + h.id);
    if (fl.includes('l')) ev('ss-l-' + h.id);
    if (fl.includes('p') && root) ev('ss-p-' + h.id);
    if (fl.includes('u') || !fl.includes('t')) ev('ss-u');
    const txt = out.map((l) => l.map((s) => s[0]).join('')).join('\n');
    if (txt.includes('TIME-WAIT')) ev('ss-tw'), ev('ss-tw-' + h.id);
    if (txt.includes('ESTAB')) ev('ss-estab'), ev('ss-estab-' + h.id);
    return one(cmd, args, out);
  }
  if (cmd === 'netstat') {
    const fl = args.filter((a) => a.startsWith('-')).join('').replace(/-/g, '');
    ev('netstat');
    ev('netstat-' + h.id);
    const out = netstatOut(h, fl, root);
    if (out.some((l) => l.some((s) => s[0].includes('TIME_WAIT')))) ev('netstat-tw');
    return one(cmd, args, [...out, SIMNOTE('netstat es la orden de siempre; la moderna es ss, con las mismas letras')]);
  }
  if (cmd === 'nc' || cmd === 'ncat' || cmd === 'netcat') return ncRun(h, args, piped);
  if (cmd === 'curl') return curlRun(h, args, false);
  if (cmd === 'telnet') {
    const [t, p0] = args;
    if (!t) return one(cmd, args, [L(['Uso: telnet <host> <puerto>', 'err'])], false);
    const ip = resolveName(h, t);
    const port = Number(p0 ?? 23);
    if (!ip) return one(cmd, args, [L([`telnet: could not resolve ${t}/${port}: Name or service not known`, 'err'])], false);
    const { f } = tcpRun(h, ip, port, 'telnet', 'close');
    ev(`telnet-${f.res}-${port}`);
    const head = L(`Trying ${ip}...`);
    if (f.res !== 'ok') return one(cmd, args, [head, L([`telnet: Unable to connect to remote host: ${f.res === 'timeout' ? 'Connection timed out' : f.res === 'refused' ? 'Connection refused' : 'No route to host'}`, 'err'])], false, waitOf(f.res));
    return res(cmd, args, [
      { lines: [head, L(['Connected to ', 'ok'], [fqdnOf(ip), 'ok'], ['.', 'ok']), L("Escape character is '^]'.")], wait: 200 },
      { lines: [...(f.reply ? [L([f.reply.replace(/^saludo: /, ''), 'val'])] : []), SIMNOTE('la conexión TCP está hecha: lo que escribas iría al servidor. En el simulador se cierra aquí'), L('Connection closed by foreign host.')], wait: 500 },
    ]);
  }
  if (cmd === 'ssh') {
    const pk = args.indexOf('-p');
    const port = pk >= 0 ? Number(args[pk + 1]) : 22;
    const t = args.find((a, k) => !a.startsWith('-') && args[k - 1] !== '-p');
    if (!t) return one(cmd, args, [L(['usage: ssh [-p port] [user@]hostname', 'err'])], false);
    const [user, hn] = t.includes('@') ? t.split('@') : [h.id === 'srv' ? 'admin' : 'alumno', t];
    const ip = resolveName(h, hn);
    if (!ip) return one(cmd, args, [L([`ssh: Could not resolve hostname ${hn}: Name or service not known`, 'err'])], false, 300);
    const { f } = tcpRun(h, ip, port, 'ssh', 'close');
    ev(`ssh-${f.res}`);
    if (f.res !== 'ok') return one(cmd, args, [L([`ssh: connect to host ${hn} port ${port}: ${f.res === 'timeout' ? 'Connection timed out' : f.res === 'refused' ? 'Connection refused' : 'No route to host'}`, 'err'])], false, waitOf(f.res));
    if (f.conn.app !== 'ssh') return one(cmd, args, [L(['kex_exchange_identification: Connection closed by remote host', 'err']), SIMNOTE(`en el ${port} contesta algo que no es SSH`)], false, 300);
    return one(cmd, args, [L(`${user}@${hn}'s password: `), SIMNOTE('aquí pediría la contraseña. La conexión TCP al 22 funcionó y el servidor ya dijo quién es (SSH-2.0-OpenSSH_9.2p1)')], true, 400);
  }
  if (cmd === 'mysql' || cmd === 'mariadb') {
    const hk = args.findIndex((a) => a === '-h' || a.startsWith('-h'));
    const hn = hk >= 0 ? (args[hk] === '-h' ? args[hk + 1] : args[hk].slice(2)) : 'localhost';
    const pk = args.findIndex((a) => a === '-P' || (a.startsWith('-P') && a.length > 2));
    const port = pk >= 0 ? Number(args[pk] === '-P' ? args[pk + 1] : args[pk].slice(2)) : 3306;
    const ip = resolveName(h, hn) ?? '';
    if (!ip) return one(cmd, args, [L([`ERROR 2005 (HY000): Unknown server host '${hn}' (-2)`, 'err'])], false);
    const { f } = tcpRun(h, ip, port, 'mariadb', 'close');
    ev(`mysql-${f.res}`);
    ev(`mysql-${h.id}-${f.res}`);
    if (f.res !== 'ok') return one(cmd, args, [L([`ERROR 2002 (HY000): Can't connect to server on '${hn}' (${f.res === 'timeout' ? 110 : f.res === 'refused' ? 111 : 113})`, 'err'])], false, waitOf(f.res));
    return one(cmd, args, [L('Welcome to the MariaDB monitor.  Commands end with ; or \\g.'), L('Server version: ', ['10.11.6-MariaDB-0+deb12u1 Debian 12', 'val']), SIMNOTE('conectado al 3306. En el simulador la sesión se cierra aquí')], true, 300);
  }
  if (cmd === 'redis-cli') {
    const hk = args.indexOf('-h');
    const hn = hk >= 0 ? args[hk + 1] : 'localhost';
    const ip = resolveName(h, hn) ?? '';
    const { f } = tcpRun(h, ip, 6379, 'redis-cli', 'send');
    if (f.res !== 'ok') return one(cmd, args, [L([`Could not connect to Redis at ${ip}:6379: ${f.res === 'timeout' ? 'Connection timed out' : 'Connection refused'}`, 'err'])], false, waitOf(f.res));
    return one(cmd, args, [L(['PONG', 'ok']), SIMNOTE('Redis contesta a cualquiera que llegue a su puerto, sin contraseña. Por eso no debe estar abierto a la red')], true, 200);
  }
  if (cmd === 'dig') {
    const at = args.find((a) => a.startsWith('@'));
    const dst = at ? resolveName(h, at.slice(1)) : SRV_IP;
    const tcp = args.includes('+tcp') || args.includes('+vc');
    const name = args.find((a) => !a.startsWith('@') && !a.startsWith('+') && !a.startsWith('-')) ?? 'escuela.lab';
    if (!dst) return one(cmd, args, [L([`dig: couldn't get address for '${at!.slice(1)}': not found`, 'err'])], false);
    const head = [L([`; <<>> DiG 9.18.28-0ubuntu0.24.04.1-Ubuntu <<>> ${args.join(' ')}`, 'mute'])];
    const okLines = (pr: string): Line[] => [
      L([';; ->>HEADER<<- opcode: QUERY, status: ', 'mute'], ['NOERROR', 'ok'], [`, id: ${4000 + G.S.sc.seq * 17}`, 'mute']),
      L(''),
      L([';; ANSWER SECTION:', 'mute']),
      L([`${name.replace(/\.?$/, '.')}`.padEnd(24), 'val'], '3600    IN  A     ', ['192.168.10.5', 'hl']),
      L(''),
      L([`;; Query time: 0 msec`, 'mute']),
      L([`;; SERVER: ${dst}#53(${dst}) (`, 'mute'], [pr, 'key'], [')', 'mute']),
    ];
    if (tcp) {
      const { f } = tcpRun(h, dst, 53, 'dig', 'send');
      ev(`dig-tcp-${f.res}`);
      if (f.res !== 'ok') return one(cmd, args, [...head, L([`;; communications error to ${dst}#53: ${f.res === 'timeout' ? 'timed out' : 'connection refused'}`, 'err']), ...(f.res === 'timeout' ? [L([';; no servers could be reached', 'err'])] : [])], false, waitOf(f.res));
      return one(cmd, args, [...head, ...okLines('TCP')], true, 200);
    }
    const f = udpRun(h, dst, 53, 'dig', { retry: 5000 });
    ev(`dig-udp-${f.res}`);
    if (f.res === 'timeout') return one(cmd, args, [...head, L([`;; communications error to ${dst}#53: timed out`, 'err']), L([`;; communications error to ${dst}#53: timed out`, 'err']), L([`;; communications error to ${dst}#53: timed out`, 'err']), L([';; no servers could be reached', 'err']), SIMNOTE('tres intentos de 5 s: 15 segundos de espera. Prueba dig +tcp')], false, 2600);
    if (f.res === 'icmp') return one(cmd, args, [...head, L([`;; communications error to ${dst}#53: connection refused`, 'err']), L([';; no servers could be reached', 'err'])], false, 300);
    if (f.res !== 'ok') return one(cmd, args, [...head, L([';; no servers could be reached', 'err'])], false, 1500);
    return one(cmd, args, [...head, ...okLines('UDP'), ...(f.conn.segs.some((s) => s.lost) ? [L([`;; communications error to ${dst}#53: timed out`, 'warn']), SIMNOTE('el primer intento se perdió; dig volvió a preguntar a los 5 s')] : [])], true, 200);
  }
  if (cmd === 'ntpdate' || cmd === 'sntp') {
    const t = args.find((a) => !a.startsWith('-'));
    const dst = t ? resolveName(h, t) : null;
    if (!dst) return one(cmd, args, [L([`Uso: ${cmd} -q 192.168.10.20`, 'err'])], false);
    const f = udpRun(h, dst, 123, 'ntpdate', { retry: 2000, tries: 4 });
    ev(`ntp-${f.res}`);
    const day = `14 Dec ${clock(G.S.sc.now).split(' ')[1]}`;
    if (f.res !== 'ok') return one(cmd, args, [L([`${day} ntpdate[4440]: no server suitable for synchronization found`, 'err'])], false, waitOf(f.res));
    return one(cmd, args, [L(`server ${dst}, stratum 3, offset `, ['+0.000214', 'hl'], ', delay 0.02574'), L(`${day} ntpdate[4440]: adjust time server ${dst} offset +0.000214 sec`)], true, 300);
  }
  if (cmd === 'nmap') {
    const pk = args.indexOf('-p');
    const ports = pk >= 0 ? (args[pk + 1] === '-' ? null : parsePorts(args[pk + 1] ?? '')) : null;
    if (pk >= 0 && args[pk + 1] !== '-' && !ports) return one(cmd, args, [L(['Uso: nmap -p 22,80,443 192.168.10.20   o   nmap -p 1-1024 …', 'err'])], false);
    const u = args.includes('-sU');
    if (u && !sudo) return one(cmd, args, [L(['You requested a scan type which requires root privileges.', 'err']), L(['QUITTING!', 'err'])], false);
    const t = args.find((a, k) => !a.startsWith('-') && args[k - 1] !== '-p');
    const dst = t ? resolveName(h, t) : null;
    if (!dst) return one(cmd, args, [L(['Uso: nmap 192.168.10.20', 'err'])], false);
    const out = nmapOut(h, dst, ports, u ? 'udp' : 'tcp');
    ev('nmap');
    ev('nmap-' + h.id);
    if (u) ev('nmap-u');
    const t2 = hostByIp(G.S.sc, dst);
    if (t2?.id === 'srv' && !u) {
      const open = exposed(G.S.sc, h.id, 'srv');
      ev(`nmap-${h.id}-srv-${open.join(',')}`);
      if (open.join(',') === '22,53,80,443') ev(`nmap-clean-${h.id}`);
    }
    return one(cmd, args, out, true, u ? 1400 : 900);
  }
  if (cmd === 'systemctl') {
    const r = systemctl(h, args, sudo);
    if (r) return r;
  }
  if (cmd === 'ufw') return ufw(h, args, sudo);
  if (cmd === 'kill' || cmd === 'pkill' || cmd === 'killall') {
    const ncs = h.svcs.filter((s) => s.proc === 'nc');
    if (!ncs.length) return one(cmd, args, [L([cmd === 'kill' ? 'bash: kill: %1: no such job' : `${cmd}: no process found`, 'err'])], false);
    h.svcs = h.svcs.filter((s) => s.proc !== 'nc');
    ev('nc-kill');
    return one(cmd, args, [L(`[1]+  Terminated              nc -l ${ncs[0].ls[0].port}`)]);
  }
  if (cmd === 'jobs') {
    const ncs = h.svcs.filter((s) => s.proc === 'nc');
    return one(cmd, args, ncs.map((s, k) => L(`[${k + 1}]+  Running                 nc -l ${s.ls[0].port} &`)));
  }
  if ((cmd === 'cat' || cmd === 'grep' || cmd === 'less') && args.at(-1) === '/etc/services') {
    ev('services-file');
    if (cmd === 'grep') {
      const pat = args.filter((a) => !a.startsWith('-'))[0] ?? '';
      const w = args.includes('-w');
      const rows = SERVICES.filter(([n, p, c]) => {
        const s = `${n} ${p} ${c ?? ''}`;
        return w ? new RegExp(`(^|[^\\w])${pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\w]|$)`).test(s) : s.includes(pat);
      });
      return one(cmd, args, rows.map(svcLine), rows.length > 0);
    }
    return one(cmd, args, [L(['# Network services, Internet style (un trozo)', 'mute']), ...SERVICES.map(svcLine)]);
  }
  if (cmd === 'getent' && args[0] === 'services') {
    const k = args[1] ?? '';
    const row = SERVICES.find(([n, p]) => n === k || p.split('/')[0] === k);
    if (!row) return one(cmd, args, [], false);
    ev('services-file');
    return one(cmd, args, [L([row[0].padEnd(22), 'key'], [row[1], 'hl'])]);
  }
  if ((cmd === 'cat' && args[0] === '/proc/sys/net/ipv4/ip_local_port_range') || (cmd === 'sysctl' && args[0] === 'net.ipv4.ip_local_port_range')) {
    ev('port-range');
    return one(cmd, args, [cmd === 'cat' ? L([`${h.eph[0]}\t${h.eph[1]}`, 'hl']) : L('net.ipv4.ip_local_port_range = ', [`${h.eph[0]} ${h.eph[1]}`, 'hl'])]);
  }
  if (cmd === 'lsof') {
    if (!sudo) return one(cmd, args, [], false);
    const m = (args.find((a) => a.startsWith(':') || a.startsWith('-i')) ?? '').match(/(\d+)/);
    const port = m ? +m[1] : 0;
    const rows = sockets(G.S.sc, h.id).filter((s) => !port || s.lport === port || s.pport === port);
    ev('lsof');
    return one(cmd, args, [L(['COMMAND     PID   USER   FD   TYPE DEVICE SIZE/OFF NODE NAME', 'mute']), ...rows.map((s) => L((s.proc || '-').padEnd(10), String(s.pid).padStart(5), '   root    6u  IPv4  2' + (31000 + s.lport) + '      0t0  ', s.proto.toUpperCase().padEnd(4), ' ', [s.st === 'LISTEN' ? `${s.laddr === '0.0.0.0' ? '*' : s.laddr}:${svcName(s.lport, s.proto) || s.lport} (LISTEN)` : `${s.laddr}:${s.lport}->${s.paddr}:${s.pport} (${s.st === 'ESTABLISHED' ? 'ESTABLISHED' : s.st})`, 'hl']))]);
  }
  if ((cmd === 'tail' || cmd === 'cat') && args.some((a) => a.includes('/var/log/'))) {
    const f = args.find((a) => a.includes('/var/log/'))!;
    if (h.id !== 'srv') return one(cmd, args, [L([`${cmd}: ${f}: No such file or directory`, 'err'])], false);
    if (!sudo && f.includes('ufw')) return one(cmd, args, sudoNeeded(`${cmd}: ${f}`), false);
    const pick = f.includes('ufw') ? (x: { src: string }) => x.src === 'kernel' : f.includes('nginx') ? (x: { src: string }) => x.src === 'nginx' : () => true;
    const rows = G.S.sc.log.filter(pick).slice(-12);
    ev(f.includes('ufw') ? 'ufw-log' : 'log-file');
    if (!rows.length) return one(cmd, args, [SIMNOTE('vacío: todavía no ha pasado nada que apuntar aquí')]);
    return one(cmd, args, rows.map((x) => (x.src === 'nginx' ? L([x.txt, 'ok']) : L([`Dec 14 ${clock(x.t).split(' ')[1]} srv ${x.src}: `, 'mute'], [x.txt, x.k === 'bad' ? 'err' : '']))));
  }
  if (cmd === 'journalctl') {
    if (h.id !== 'srv') return one(cmd, args, [L(['-- No entries --', 'mute'])]);
    if (!sudo) return one(cmd, args, [L(['Hint: You are currently not seeing messages from other users and the system.', 'warn']), L(['Usa ', 'mute'], ['sudo journalctl', 'key'])], false);
    const uk = args.indexOf('-u');
    const unit = uk >= 0 ? UNITS[(args[uk + 1] ?? '').replace(/\.service$/, '')] : '';
    const k = args.includes('-k');
    const rows = G.S.sc.log.filter((x) => (k ? x.src === 'kernel' : !unit || x.src.startsWith(svcOf('srv', unit)?.proc ?? '#') || x.txt.includes(svcOf('srv', unit)?.unit ?? '#'))).slice(-14);
    ev('journal');
    if (!rows.length) return one(cmd, args, [L(['-- No entries --', 'mute'])]);
    return one(cmd, args, rows.map((x) => L([`Dec 14 ${clock(x.t).split(' ')[1]} srv ${x.src}: `, 'mute'], [x.txt, x.k === 'bad' ? 'err' : x.k === 'ok' ? 'ok' : ''])));
  }
  if (/^(apt|vim|nano|service)$/.test(cmd)) return one(cmd, args, [SIMNOTE(`${cmd} no está en el simulador: los servicios se cambian en la vista Servidor o con systemctl y ufw`)], false);
  return null;
}

export function termRan(r: RunResult) {
  ev('term-' + r.cmd);
}

export { clock, ms, stamp, svcName, fwTxt, fwEval, sockets, exposed, PORTS, TIME_WAIT, SRV_IP, PCA_IP, PCB_IP, QUICK };
export type { TScene, THost, Svc, Conn, TSeg, Rule, Act, Proto, Bind, Lose, Sock, TState };
