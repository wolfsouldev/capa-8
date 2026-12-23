// Terminales del laboratorio de firewall: equipos de cada zona (nc, curl, ping, ssh, dig, nmap) y la
// consola del propio OPNsense (pfctl para ver reglas y estados y para matar estados).
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, applyCfg, killAll, log } from './store.svelte';
import { test } from './run.svelte';
import { scan, kill, host, gwOf, pfRules, pfStates, hhmm, ifc, WAN_IP, type Proto, type Verdict } from '../../engine/fw';
import { isIp } from '../../engine/ipv4';
import { MOODLE, MAIL, NOTAS } from './scene';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);

export const TERMS = [
  { id: 'pc-aula', name: 'PC del aula (LAN)', user: 'alumno', host: 'aula-pc' },
  { id: 'pc-it', name: 'PC de informática (LAN)', user: 'admin', host: 'it-pc' },
  { id: 'movil', name: 'Móvil de un invitado (Wi-Fi)', user: 'invitado', host: 'movil' },
  { id: 'web', name: 'Servidor Moodle (DMZ)', user: 'root', host: 'moodle' },
  { id: 'casa', name: 'Estudiante en casa (Internet)', user: 'estudiante', host: 'casa' },
  { id: 'atacante', name: 'Atacante (Internet)', user: 'root', host: 'kali' },
  { id: 'fw', name: 'Consola del firewall (OPNsense)', user: 'root', host: 'opnsense' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isFwTerm = () => G.S.term === 'fw';
export const fwPrompt = () => 'root@opnsense:~ #';
export function termNet(): SimNet {
  const t = termOf();
  const h = host(t.id);
  const ip = h?.ip ?? ifc('lan').ip;
  return new SimNet({
    hostname: t.host,
    user: t.user,
    iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:20:00:' + ip.split('.')[3].padStart(2, '0').slice(-2), ip, prefix: 24, up: true, carrier: true, mtu: 1500 },
    gw: h ? gwOf(h) : ip,
    dns: [h ? gwOf(h) : ip],
    lan: [],
    internet: false,
    wan: [],
    zone: {},
  });
}
const help = (title: string, rows: [string, string][]) => one('help', [], [M(title), ...rows.map(([x, d]) => L([x.padEnd(42), 'key'], [d, 'mute']))]);

/** nombres que conoce el DNS del campus (dentro, las IP privadas; fuera, la pública) */
function resolve(name: string, from: string): string | null {
  if (isIp(name)) return name;
  const inside = host(from)?.zone !== 'inet';
  const n = name.toLowerCase().replace(/\.$/, '');
  const T: Record<string, string | null> = {
    'moodle.umcc.cu': inside ? MOODLE : WAN_IP,
    'correo.umcc.cu': inside ? MAIL : WAN_IP,
    'notas.umcc.cu': inside ? NOTAS : null,
    'opnsense.umcc.cu': host(from) ? gwOf(host(from)!) : null,
    'example.com': '93.184.215.14',
    'dns.google': '8.8.8.8',
  };
  return n in T ? T[n] : null;
}
const PSVC: Record<number, string> = { 22: 'ssh', 25: 'smtp', 53: 'domain', 80: 'http', 443: 'https', 445: 'microsoft-ds', 587: 'submission', 993: 'imaps', 5432: 'postgresql', 3306: 'mysql', 3389: 'ms-wbt-server', 21: 'ftp', 110: 'pop3', 8080: 'http-proxy' };
const TIMEOUT = 1700;
/** una prueba desde la terminal: si se cuelga, la salida tarda */
function probeOut(cmd: string, args: string[], v: Verdict | null, ok: Line[], refused: Line[], timeout: Line[]): RunResult {
  if (!v) return one(cmd, args, [E('No se puede probar eso desde aquí.')], false);
  if (v.res === 'ok') return one(cmd, args, ok);
  if (v.res === 'timeout') return res(cmd, args, [{ lines: [M('…')], wait: 0 }, { lines: timeout, wait: TIMEOUT }], false);
  return one(cmd, args, refused, false);
}
function hostTerm(cmd: string, args: string[]): RunResult | null {
  const me = G.S.term;
  const flags = args.filter((a) => a.startsWith('-'));
  const plain = args.filter((a, i) => !a.startsWith('-') && !(i > 0 && ['-p', '-c', '-l'].includes(args[i - 1])));
  const opt = (f: string) => {
    const i = args.indexOf(f);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const target = (raw: string | undefined) => {
    if (!raw) return { err: one(cmd, args, [E(`${cmd}: falta el destino`)], false) };
    const name = raw.replace(/^[^@]+@/, '');
    const ip = resolve(name, me);
    if (!ip) return { err: one(cmd, args, [E(`${cmd}: no se encuentra «${name}» (prueba con la IP o con moodle.umcc.cu, example.com…)`)], false) };
    return { ip, name };
  };
  if (cmd === 'help') return help('Pruebas de conexión (todo pasa por el firewall):', [['nc -vz IP PUERTO', 'abrir una conexión TCP'], ['nc -vzu IP PUERTO', 'lo mismo por UDP'], ['curl https://moodle.umcc.cu', 'pedir una web'], ['ping IP', 'ICMP'], ['ssh usuario@IP', 'entrar por SSH'], ['dig @SERVIDOR example.com', 'preguntar a un DNS'], ['nmap [-p 22,80] IP', 'escanear puertos'], ['ip a / ip r', 'mi IP y mi puerta de enlace']]);
  if (cmd === 'ip') {
    const h = host(me)!;
    return one(cmd, args, args[0]?.startsWith('r') ? [L(`default via ${gwOf(h)} dev eth0`)] : [L('2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500'), L('    inet ', [`${h.ip}/24`, 'val'], ' scope global eth0')]);
  }
  if (cmd === 'nc' || cmd === 'ncat' || cmd === 'netcat') {
    const udp = flags.some((f) => f.includes('u'));
    const t = target(plain[0]);
    if (t.err) return t.err;
    const port = +(plain[1] ?? '');
    if (!(port > 0)) return one(cmd, args, [E('nc: falta el puerto (nc -vz IP PUERTO)')], false);
    const p: Proto = udp ? 'udp' : 'tcp';
    const v = test(me, { ip: t.ip!, p, port });
    gev.add(`nc-${v?.res}`);
    const svc = PSVC[port] ?? '*';
    if (udp && v?.res === 'timeout') return one(cmd, args, [L(`Connection to ${t.ip} ${port} port [udp/${svc}] succeeded!`), M('(Con UDP no hay saludo: nc no sabe si llegó. Si nadie contesta, no se entera. Para el DNS, usa dig.)')]);
    return probeOut(cmd, args, v, [L([`Connection to ${t.ip} ${port} port [${p}/${svc}] succeeded!`, 'ok'])], [E(`nc: connect to ${t.ip} port ${port} (${p}) failed: Connection refused`)], [E(`nc: connect to ${t.ip} port ${port} (${p}) timed out: Operation now in progress`)]);
  }
  if (cmd === 'curl') {
    const u = plain[0] ?? '';
    const m = u.match(/^(https?):\/\/([^/:]+)(?::(\d+))?/);
    if (!m) return one(cmd, args, [E('curl: pon la dirección completa: curl https://moodle.umcc.cu')], false);
    const t = target(m[2]);
    if (t.err) return t.err;
    const port = m[3] ? +m[3] : m[1] === 'https' ? 443 : 80;
    const v = test(me, { ip: t.ip!, p: 'tcp', port });
    gev.add(`curl-${v?.res}`);
    const who = v?.target;
    const body = who === 'fw' ? [L(['HTTP/1.1 200 OK', 'ok']), L('<title>Login | OPNsense</title>'), M('(la consola de administración del firewall)')] : who === 'web' ? [L(['HTTP/1.1 200 OK', 'ok']), L('<title>Campus virtual UMCC</title>'), M('(Moodle)')] : [L(['HTTP/2 200', 'ok']), L('<title>Example Domain</title>')];
    return probeOut(cmd, args, v, body, [E(`curl: (7) Failed to connect to ${t.name} port ${port}: Connection refused`)], [E(`curl: (28) Failed to connect to ${t.name} port ${port} after 10001 ms: Timeout was reached`)]);
  }
  if (cmd === 'ping') {
    const t = target(plain[0]);
    if (t.err) return t.err;
    const v = test(me, { ip: t.ip!, p: 'icmp', port: 0 });
    gev.add(`ping-${v?.res}`);
    return probeOut(cmd, args, v, [L(`PING ${t.ip}: 56 data bytes`), ...[1, 2, 3].map((i) => L(`64 bytes from ${t.ip}: icmp_seq=${i} ttl=63 time=${(1 + i * 0.3).toFixed(1)} ms`)), L(['3 packets transmitted, 3 received, 0% packet loss', 'ok'])], [L(`From ${gwOf(host(me)!)} icmp_seq=1 `, ['Destination Host Prohibited', 'err'])], [L(`PING ${t.ip}: 56 data bytes`), E('3 packets transmitted, 0 received, 100% packet loss')]);
  }
  if (cmd === 'ssh') {
    const t = target(plain[0]);
    if (t.err) return t.err;
    const port = +(opt('-p') ?? 22);
    const v = test(me, { ip: t.ip!, p: 'tcp', port }, me === 'atacante');
    gev.add(`ssh-${v?.res}`);
    const where = v?.target === 'fw' ? 'opnsense' : v?.target ?? t.name;
    return probeOut(cmd, args, v, [L(`${plain[0]?.includes('@') ? plain[0].split('@')[0] : 'root'}@${t.name}'s password: `, ['********', 'mute']), L([`Bienvenido a ${where}.`, 'ok']), M(me === 'atacante' ? '(El atacante tiene una sesión abierta: mira los Estados en Registro.)' : '(Sesión abierta y cerrada: aquí solo probamos que se puede entrar.)')], [E(`ssh: connect to host ${t.ip} port ${port}: Connection refused`)], [E(`ssh: connect to host ${t.ip} port ${port}: Connection timed out`)]);
  }
  if (cmd === 'dig' || cmd === 'nslookup') {
    const at = args.find((a) => a.startsWith('@'))?.slice(1) ?? gwOf(host(me)!);
    const name = plain.find((a) => !a.startsWith('@')) ?? 'example.com';
    const sv = resolve(at, me) ?? at;
    const v = test(me, { ip: sv, p: 'udp', port: 53 });
    gev.add(`dig-${v?.res}`);
    const ans = resolve(name, me);
    return probeOut(cmd, args, v, ans ? [M(`;; SERVER: ${sv}#53(${sv}) (UDP)`), L([`${name}.`, 'key'], `  300  IN  A  `, [ans, 'val'])] : [M(`;; SERVER: ${sv}#53`), L(['status: NXDOMAIN', 'err'], ' (ese nombre no existe)')], [E(`;; communications error to ${sv}#53: connection refused`)], [E(`;; communications error to ${sv}#53: timed out`), E(';; no servers could be reached')]);
  }
  if (cmd === 'nmap') {
    if (me !== 'atacante' && me !== 'pc-it') return one(cmd, args, [E('nmap: orden no encontrada (está en el atacante y en el PC de informática)')], false);
    const t = target(plain[0]);
    if (t.err) return t.err;
    const pl = opt('-p');
    const ports = pl ? pl.split(',').map(Number).filter((n) => n > 0 && n < 65536) : undefined;
    const r = scan(G.S, me, t.ip!, ports);
    gev.add('cmd-nmap');
    gev.add(`nmap-${me}`);
    if (me === 'atacante' && t.ip === WAN_IP) gev.add('atk-scan');
    const shown = r.filter((x) => x.st !== 'filtered');
    const nf = r.length - shown.length;
    log('run', `nmap ${t.ip} desde ${host(me)!.short}: ${shown.filter((x) => x.st === 'open').map((x) => x.port).join(', ') || 'nada'} abierto`, true);
    return res(cmd, args, [
      { lines: [M('Starting Nmap 7.94 ( https://nmap.org )'), L(`Nmap scan report for ${t.ip}`)], wait: 0 },
      { lines: [...(nf ? [M(`Not shown: ${nf} filtered tcp ports (no-response)`)] : []), L(['PORT     STATE    SERVICE', 'mute']), ...shown.map((x) => L(`${(x.port + '/tcp').padEnd(9)}`, [x.st.padEnd(9), x.st === 'open' ? 'ok' : 'err'], PSVC[x.port] ?? '')), ...(shown.length ? [] : [M('(todo filtrado: el firewall no contesta a nada)')])], wait: 900 },
    ]);
  }
  return null;
}

function fwTerm(cmd: string, args: string[]): RunResult | null {
  const a = args.join(' ');
  if (cmd === 'help') return help('Consola de OPNsense (FreeBSD + pf):', [['pfctl -sr', 'las reglas que están funcionando'], ['pfctl -ss', 'la tabla de estados'], ['pfctl -k IP', 'matar los estados que vienen de esa IP'], ['pfctl -F states', 'vaciar la tabla de estados'], ['configctl filter reload', 'aplicar los cambios'], ['tail /var/log/filter/latest.log', 'el registro']]);
  if (cmd === 'pfctl') {
    if (/^-s\s*r|^-sr/.test(a)) {
      gev.add('pfctl-sr');
      return one(cmd, args, pfRules(G.S.run).map((l) => L([l, l.startsWith('pass') ? 'ok' : l.startsWith('block') ? 'err' : 'val'])));
    }
    if (/^-s\s*s|^-ss/.test(a)) {
      gev.add('pfctl-ss');
      const s = pfStates(G.S);
      return one(cmd, args, s.length ? s.map((l) => L(l)) : [M('(no hay estados)')]);
    }
    if (/^-F\s*states/.test(a)) {
      killAll();
      gev.add('pfctl-F');
      return one(cmd, args, [L('states cleared'), M('(todas las conexiones se han cortado)')]);
    }
    const m = a.match(/^-k\s+(\S+)/);
    if (m) {
      const from = G.S.states.filter((s) => s.src === m[1]);
      const n = kill(G.S, (s) => s.src === m[1]);
      gev.add('pfctl-k');
      gev.add('kill');
      for (const s of from) if (s.sess) gev.add(`kill-${s.from}`);
      log('cfg', `pfctl -k ${m[1]}: ${n} estados borrados`, true);
      return one(cmd, args, [L(`killed ${n} states from 1 sources and 0 destinations`)]);
    }
    return one(cmd, args, [E('pfctl: prueba -sr, -ss, -k IP o -F states')], false);
  }
  if (cmd === 'configctl' && /filter reload/.test(a)) {
    applyCfg();
    return one(cmd, args, [L(['OK', 'ok'])]);
  }
  if ((cmd === 'tail' || cmd === 'cat' || cmd === 'clog') && /filter/.test(a)) {
    gev.add('fw-log');
    const ls = G.S.logs.slice(-15);
    return one(cmd, args, ls.length ? ls.map((l) => L([`${hhmm(l.t)} filterlog: `, 'mute'], [l.act.padEnd(6), l.act === 'pass' ? 'ok' : 'err'], ` in ${ifc(l.iface).dev} ${l.proto} ${l.src}${l.sport ? ':' + l.sport : ''} > ${l.dst}${l.dport ? ':' + l.dport : ''}  `, [`"${l.label}"`, 'mute'])) : [M('(vacío)')]);
  }
  return null;
}

export function termPre(lineIn: string): RunResult | null {
  const [c0, ...a0] = lineIn.trim().split(/\s+/).filter(Boolean);
  if (!c0) return null;
  const cmd = c0 === 'sudo' ? a0[0] : c0;
  const args = c0 === 'sudo' ? a0.slice(1) : a0;
  const r = G.S.term === 'fw' ? fwTerm(cmd, args) : hostTerm(cmd, args);
  return r ?? one(cmd, args, [E(`${cmd}: orden no encontrada`), M('(escribe help)')], false);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
