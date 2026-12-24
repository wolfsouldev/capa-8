// Terminales del laboratorio de ACL: la consola IOS de R1 y los equipos del campus (ping, ssh, telnet,
// curl, nc, dig), para ver cómo falla cada cosa cuando una ACL se mete en medio.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev } from './store.svelte';
import { test } from './run.svelte';
import { ios, promptOf, host, gwOf, isIp, type Proto, type Verdict } from '../../engine/acl';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);

export const TERMS = [
  { id: 'r1', name: 'R1, consola del router (IOS)', user: 'admin', host: 'R1' },
  { id: 'aula1', name: 'PC del aula', user: 'alumno', host: 'aula-pc' },
  { id: 'lab', name: 'PC del laboratorio', user: 'alumno', host: 'lab-pc' },
  { id: 'profe', name: 'PC de un profesor', user: 'profe', host: 'profe-pc' },
  { id: 'jefa', name: 'PC de la jefa de dpto.', user: 'jefa', host: 'jefa-pc' },
  { id: 'admin', name: 'PC de informática', user: 'admin', host: 'it-pc' },
  { id: 'moodle', name: 'Servidor Moodle', user: 'root', host: 'moodle' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isR1Term = () => G.S.term === 'r1';
export const r1Prompt = () => promptOf(G.S.mode, G.S.cfg);
export function termNet(): SimNet {
  const t = termOf();
  const h = host(t.id);
  const ip = h?.ip ?? '10.34.99.1';
  return new SimNet({
    hostname: t.host,
    user: t.user,
    iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:21:00:' + ip.split('.')[3].padStart(2, '0').slice(-2), ip, prefix: 24, up: true, carrier: true, mtu: 1500 },
    gw: h ? gwOf(h) : ip,
    dns: ['10.34.30.53'],
    lan: [],
    internet: false,
    wan: [],
    zone: {},
  });
}
const help = (title: string, rows: [string, string][]) => one('help', [], [M(title), ...rows.map(([x, d]) => L([x.padEnd(36), 'key'], [d, 'mute']))]);

function resolve(name: string): string | null {
  if (isIp(name)) return name;
  const n = name.toLowerCase().replace(/\.$/, '');
  const T: Record<string, string> = { 'moodle.umcc.cu': '10.34.30.20', 'notas.umcc.cu': '10.34.30.10', 'dns.umcc.cu': '10.34.30.53', 'r1.umcc.cu': '10.34.99.1', 'example.com': '93.184.215.14', 'dns.google': '8.8.8.8' };
  return T[n] ?? null;
}
const TIMEOUT = 1700;
/** cómo lo ve el programa: filtrado (el router avisa), sin respuesta, rechazado o bien */
function probeOut(cmd: string, args: string[], v: Verdict | null, ok: Line[], refused: Line[], timeout: Line[], filtered: Line[]): RunResult {
  if (!v) return one(cmd, args, [E('No se puede probar eso desde aquí.')], false);
  if (v.res === 'ok') return one(cmd, args, ok);
  if (v.res === 'timeout') return res(cmd, args, [{ lines: [M('…')], wait: 0 }, { lines: timeout, wait: TIMEOUT }], false);
  if (v.res === 'prohibited') return one(cmd, args, filtered, false);
  return one(cmd, args, refused, false);
}
function hostTerm(cmd: string, args: string[]): RunResult | null {
  const me = G.S.term;
  const h = host(me)!;
  const gw = gwOf(h);
  const flags = args.filter((a) => a.startsWith('-'));
  const plain = args.filter((a, i) => !a.startsWith('-') && !(i > 0 && ['-p', '-c'].includes(args[i - 1])));
  const target = (raw: string | undefined) => {
    if (!raw) return { err: one(cmd, args, [E(`${cmd}: falta el destino`)], false) };
    const name = raw.replace(/^[^@]+@/, '');
    const ip = resolve(name);
    if (!ip) return { err: one(cmd, args, [E(`${cmd}: no se encuentra «${name}» (prueba con la IP o con notas.umcc.cu, moodle.umcc.cu…)`)], false) };
    return { ip, name };
  };
  const unreach = (what: string) => E(`${what}: No route to host`);
  if (cmd === 'help') return help('Pruebas (todo lo que sale de esta red pasa por R1):', [['ping IP', 'ICMP echo'], ['ssh usuario@IP', 'entrar por SSH'], ['telnet IP', 'entrar por telnet (sin cifrar)'], ['curl https://notas.umcc.cu', 'pedir una web'], ['nc -vz IP PUERTO', 'abrir una conexión TCP'], ['dig example.com', 'preguntar al DNS del campus'], ['ip a / ip r', 'mi IP y mi puerta de enlace']]);
  if (cmd === 'ip') return one(cmd, args, args[0]?.startsWith('r') ? [L(`default via ${gw} dev eth0`)] : [L('2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500'), L('    inet ', [`${h.ip}/24`, 'val'], ' scope global eth0')]);
  if (cmd === 'ping') {
    const t = target(plain[0]);
    if (t.err) return t.err;
    const v = test(me, { ip: t.ip!, p: 'icmp', port: 0 });
    gev.add(`ping-${v?.res}`);
    return probeOut(cmd, args, v, [L(`PING ${t.ip}: 56 data bytes`), ...[1, 2, 3].map((i) => L(`64 bytes from ${t.ip}: icmp_seq=${i} ttl=63 time=${(0.8 + i * 0.2).toFixed(1)} ms`)), L(['3 packets transmitted, 3 received, 0% packet loss', 'ok'])], [E('ping: sin respuesta')], [L(`PING ${t.ip}: 56 data bytes`), E('3 packets transmitted, 0 received, 100% packet loss')], [L(`PING ${t.ip}: 56 data bytes`), ...[1, 2, 3].map((i) => L(`From ${gw} icmp_seq=${i} `, ['Packet filtered', 'err'])), M('(el router avisa: una ACL lo ha tirado)')]);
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
    return probeOut(cmd, args, v, [L([`Connection to ${t.ip} ${port} port [${p}] succeeded!`, 'ok'])], [E(`nc: connect to ${t.ip} port ${port} (${p}) failed: Connection refused`)], [E(`nc: connect to ${t.ip} port ${port} (${p}) timed out: Operation now in progress`)], [unreach(`nc: connect to ${t.ip} port ${port} (${p}) failed`)]);
  }
  if (cmd === 'curl') {
    const u = plain[0] ?? '';
    const m = u.match(/^(https?):\/\/([^/:]+)(?::(\d+))?/);
    if (!m) return one(cmd, args, [E('curl: pon la dirección completa: curl https://notas.umcc.cu')], false);
    const t = target(m[2]);
    if (t.err) return t.err;
    const port = m[3] ? +m[3] : m[1] === 'https' ? 443 : 80;
    const v = test(me, { ip: t.ip!, p: 'tcp', port });
    gev.add(`curl-${v?.res}`);
    const title: Record<string, string> = { notas: 'Notas | UMCC', moodle: 'Campus virtual UMCC', sitio: 'Example Domain' };
    return probeOut(cmd, args, v, [L(['HTTP/1.1 200 OK', 'ok']), L(`<title>${title[v?.target ?? ''] ?? 'OK'}</title>`)], [E(`curl: (7) Failed to connect to ${t.name} port ${port}: Connection refused`)], [E(`curl: (28) Failed to connect to ${t.name} port ${port} after 10001 ms: Timeout was reached`)], [E(`curl: (7) Failed to connect to ${t.name} port ${port}: No route to host`)]);
  }
  if (cmd === 'ssh' || cmd === 'telnet') {
    const t = target(plain[0]);
    if (t.err) return t.err;
    const port = cmd === 'telnet' ? +(plain[1] ?? 23) : +(args[args.indexOf('-p') + 1] ?? 22) || 22;
    const v = test(me, { ip: t.ip!, p: 'tcp', port });
    gev.add(`${cmd}-${v?.res}`);
    const toR = v?.target === 'r1';
    const okL = cmd === 'telnet' ? [L(`Trying ${t.ip}...`), L(`Connected to ${t.ip}.`), L(''), L(['User Access Verification', 'key']), L('Username: ', ['admin', 'mute']), L('Password: '), L(toR ? ['R1>', 'ok'] : ['Bienvenido.', 'ok']), M('(Telnet manda usuario y contraseña sin cifrar: cualquiera en el camino los ve.)')] : [L(`${plain[0]?.includes('@') ? plain[0].split('@')[0] : 'admin'}@${t.name}'s password: `, ['********', 'mute']), L(toR ? ['R1>', 'ok'] : [`Bienvenido a ${v?.target ?? t.name}.`, 'ok']), M('(Sesión abierta y cerrada: aquí solo probamos que se puede entrar.)')];
    const refused = cmd === 'telnet' ? [L(`Trying ${t.ip}...`), E('telnet: Unable to connect to remote host: Connection refused')] : [E(`ssh: connect to host ${t.ip} port ${port}: Connection refused`)];
    return probeOut(cmd, args, v, okL, refused, [E(`${cmd}: connect to host ${t.ip} port ${port}: Connection timed out`)], [unreach(`${cmd}: connect to host ${t.ip} port ${port}`)]);
  }
  if (cmd === 'dig' || cmd === 'nslookup') {
    const at = args.find((a) => a.startsWith('@'))?.slice(1) ?? '10.34.30.53';
    const name = plain.find((a) => !a.startsWith('@')) ?? 'example.com';
    const sv = resolve(at) ?? at;
    const v = test(me, { ip: sv, p: 'udp', port: 53 });
    gev.add(`dig-${v?.res}`);
    const ans = resolve(name);
    return probeOut(cmd, args, v, ans ? [M(`;; SERVER: ${sv}#53(${sv}) (UDP)`), L([`${name}.`, 'key'], '  300  IN  A  ', [ans, 'val'])] : [M(`;; SERVER: ${sv}#53`), L(['status: NXDOMAIN', 'err'])], [E(`;; communications error to ${sv}#53: connection refused`)], [E(`;; communications error to ${sv}#53: timed out`), E(';; no servers could be reached')], [E(`;; communications error to ${sv}#53: host unreachable`)]);
  }
  return null;
}

export function termPre(lineIn: string): RunResult | null {
  const line = lineIn.trim();
  if (G.S.term === 'r1') {
    const r = ios(G.S, lineIn, G.S.mode);
    G.S.mode = r.mode;
    for (const e of r.ev) gev.add(e);
    if (r.ev.some((e) => /^(ace|acl|bind|unbind|vty|transport|remark)/.test(e))) {
      gev.add('cli-cfg');
      G.last = null;
    }
    const w = line.split(/\s+/)[0] ?? '';
    return res(w, line.split(/\s+/).slice(1), [{ lines: r.out.map((x) => x.map(([t, k]) => (k ? [t, k] : [t])) as Line), wait: 0 }], r.ok);
  }
  const [c0, ...a0] = line.split(/\s+/).filter(Boolean);
  if (!c0) return null;
  const cmd = c0 === 'sudo' ? a0[0] : c0;
  const args = c0 === 'sudo' ? a0.slice(1) : a0;
  return hostTerm(cmd, args) ?? one(cmd, args, [E(`${cmd}: orden no encontrada`), M('(escribe help)')], false);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
