// Terminales del laboratorio de OSPF: la consola IOS de cada router y dos o tres equipos para hacer ping y traceroute.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, K, gev, edit } from './store.svelte';
import { test } from './run.svelte';
import { ios, promptOf, host, traceLines, rt, HOSTS, type OLine } from '../../engine/ospf';
import { isIp } from '../../engine/term/net';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const conv = (o: OLine[]) => o.map((x) => x.map(([t, k]) => (k ? [t, k] : [t])) as Line);

export const TERMS = [
  ...(['Núcleo', 'Docentes', 'Aulas', 'Borde', 'Enlace', 'Sede'].map((n, i) => ({ id: `r${i + 1}`, name: `R${i + 1}, ${n}`, user: 'admin', host: `R${i + 1}` }))),
  { id: 'aula', name: 'PC del aula', user: 'alumno', host: 'aula-pc' },
  { id: 'profe', name: 'PC de un profesor', user: 'profe', host: 'profe-pc' },
  { id: 'sede', name: 'PC de la sede', user: 'user', host: 'sede-pc' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isRt = () => !host(G.S.term);
export const rtPrompt = () => promptOf(rt(G.S, termOf().id));
const GW: Record<string, string> = { aula: '10.34.10.1', profe: '10.34.20.1', sede: '10.34.60.1' };
export function termNet(): SimNet {
  const t = termOf();
  const ip = host(t.id)?.ip ?? '10.34.254.1';
  return new SimNet({
    hostname: t.host,
    user: t.user,
    iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:22:00:' + ip.split('.')[3].padStart(2, '0').slice(-2), ip, prefix: 24, up: true, carrier: true, mtu: 1500 },
    gw: GW[t.id] ?? ip,
    dns: [],
    lan: [],
    internet: false,
    wan: [],
    zone: {},
  });
}
const NAMES: Record<string, string> = { 'moodle.umcc.cu': '10.34.30.20', 'example.com': '93.184.215.14' };
function hostTerm(cmd: string, args: string[]): RunResult | null {
  const h = host(G.S.term)!;
  if (cmd === 'help') return one(cmd, args, [M('Este equipo solo sabe mandar a su puerta de enlace; de ahí en adelante deciden los routers:'), ...[['ping IP', '¿llega y vuelve?'], ['traceroute IP', 'por qué routers pasa'], ['ip a / ip r', 'mi IP y mi puerta de enlace']].map(([a, b]) => L([a.padEnd(24), 'key'], [b, 'mute']))]);
  if (cmd === 'ip') return one(cmd, args, args[0]?.startsWith('r') ? [L(`default via ${GW[h.id]} dev eth0`)] : [L('2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500'), L('    inet ', [`${h.ip}/24`, 'val'], ' scope global eth0')]);
  if (['ping', 'traceroute', 'tracepath', 'tracert'].includes(cmd)) {
    const raw = args.filter((a, i) => !a.startsWith('-') && args[i - 1] !== '-c')[0];
    if (!raw) return one(cmd, args, [E(`${cmd}: falta el destino`)], false);
    const ip = NAMES[raw] ?? raw;
    if (!isIp(ip)) return one(cmd, args, [E(`${cmd}: no se encuentra «${raw}» (prueba con la IP, moodle.umcc.cu o example.com)`)], false);
    const t = test(h.id, HOSTS.find((x) => x.ip === ip)?.id ?? ip);
    if (!t) return one(cmd, args, [L(`64 bytes from ${ip}: icmp_seq=1 ttl=64 time=0.03 ms`)]);
    gev.add(`${cmd === 'ping' ? 'ping' : 'trace'}-${t.res}`);
    if (cmd !== 'ping') return one(cmd, args, [L(`traceroute to ${ip}, 30 hops max`), ...conv(traceLines(K(), t))], t.ok);
    const at = rt(K().N, t.go.at);
    return one(cmd, args, [L(`PING ${ip}: 56 data bytes`), ...(t.ok || t.res === 'hijack' ? [1, 2, 3].map((i) => L(`64 bytes from ${ip}: icmp_seq=${i} ttl=${64 - t.go.path.length} time=${(0.6 + t.go.path.length * 0.3 + i * 0.1).toFixed(1)} ms`)) : t.res === 'noroute' ? [E(`From ${at.ifs[0].ip} icmp_seq=1 Destination Host Unreachable`), M(`(avisa ${at.name}: no tiene ruta)`)] : t.res === 'loop' ? [E(`From ${at.ifs[0].ip} icmp_seq=1 Time to live exceeded`)] : [M('…')]), L([t.ok || t.res === 'hijack' ? '3 packets transmitted, 3 received, 0% packet loss' : '3 packets transmitted, 0 received, 100% packet loss', t.ok ? 'ok' : t.res === 'hijack' ? 'key' : 'err']), ...(t.res === 'hijack' ? [M('(contesta alguien… pero mira el camino con traceroute)')] : [])], t.ok);
  }
  return null;
}
export function termPre(lineIn: string): RunResult | null {
  const line = lineIn.trim();
  const w = line.split(/\s+/);
  if (isRt()) {
    const id = termOf().id;
    const r = edit((N) => ios(N, id, lineIn));
    for (const e of r.ev) gev.add(e);
    if (r.ev.includes('cfg')) {
      gev.add('cli-cfg');
      G.last = null;
    }
    return res(w[0] ?? '', w.slice(1), [{ lines: conv(r.out), wait: 0 }], r.ok);
  }
  if (!w[0]) return null;
  const [cmd, ...args] = w[0] === 'sudo' ? w.slice(1) : w;
  return hostTerm(cmd, args) ?? one(cmd, args, [E(`${cmd}: orden no encontrada`), M('(escribe help)')], false);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
