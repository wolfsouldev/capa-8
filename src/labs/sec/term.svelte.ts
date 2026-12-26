// Terminales del laboratorio: la consola de SW1 y los PC de Ana, Luis y Eva.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { edit, G, gev } from './store.svelte';
import { ask, test } from './run.svelte';
import { arpGw, colon, gwIp, hostOf, MAC, SRV, vlanOf, type HId, type To } from '../../engine/sec';
import { ios, promptOf } from '../../engine/secios';
import type { OLine } from '../../engine/swios';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const conv = (o: OLine[]) => o.map((x) => x.map(([t, k]) => (k ? [t, k] : [t])) as Line);
const plain = (s: string) => s.replace(/<[^>]+>/g, '');
export const TERMS = [
  { id: 'sw', name: 'SW1, el switch', user: 'admin', host: 'SW1' },
  { id: 'ana', name: 'El PC de Ana', user: 'ana', host: 'pc-ana' },
  { id: 'luis', name: 'El PC de Luis', user: 'luis', host: 'pc-luis' },
  { id: 'eva', name: 'El PC de Eva', user: 'eva', host: 'pc-eva' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isIos = () => termOf().id === 'sw';
export const iosPrompt = () => promptOf(G.S);
export function termNet(): SimNet {
  const t = termOf();
  const h = G.S.hosts.find((x) => x.id === t.id);
  const ip = h?.ip || '10.34.99.11';
  return new SimNet({ hostname: t.host, user: t.user, iface: { name: 'eth0', kind: 'ether', mac: colon(h?.mac ?? MAC.srv), ip, prefix: 24, up: true, carrier: true, mtu: 1500 }, gw: ip.replace(/\d+$/, '1'), dns: [], lan: [], internet: false, wan: [], zone: {} });
}
const HELP: [string, string][] = [['ip a', 'mi dirección y mi MAC'], ['ip neigh', 'qué MAC tiene apuntada para cada uno'], ['ip route', 'mi puerta de enlace'], ['ping 10.34.10.1', 'probar con el router'], [`ping ${SRV}`, 'probar con el servidor'], [`traceroute ${SRV}`, 'por quién paso'], ['dhclient', 'pedir la dirección otra vez']];
function target(ip: string): To | null {
  if (/^10\.34\.\d+\.1$/.test(ip) || ip === 'router') return 'gw';
  if (ip === SRV || ip === 'servidor') return 'srv';
  return G.S.hosts.find((h) => h.ip === ip && h.id !== 'x')?.id ?? null;
}
function pc(id: HId, cmd: string, args: string[], o: (l: Line[], ok?: boolean) => RunResult): RunResult | null {
  const S = G.S;
  const h = hostOf(S, id);
  const X = hostOf(S, 'x');
  const gw = h.gw === 'x' ? X.ip : gwIp(vlanOf(S, h));
  const dst = args.filter((a) => !a.startsWith('-')).at(-1) ?? '';
  if ((cmd === 'ip' && /^n/.test(args[0] ?? '')) || cmd === 'arp') {
    gev.add('neigh');
    gev.add('neigh-' + id);
    if (S.act.includes('arp') && id === 'ana') gev.add('neigh-bad');
    if (!h.ip) return o([M('(vacía: no tiene dirección)')]);
    const x = X.at && (S.act.includes('arp') || h.gw === 'x');
    return o([L([gw, 'val'], ' dev eth0 lladdr ', [colon(arpGw(S, id)), x ? 'err' : 'ok'], ' REACHABLE'), ...(x && h.gw !== 'x' ? [L([X.ip, 'val'], ' dev eth0 lladdr ', [colon(MAC.x), 'err'], ' STALE')] : []), ...(id === 'ana' ? [L(['10.34.10.9', 'val'], ` dev eth0 lladdr ${colon(MAC.imp)} STALE`)] : [])]);
  }
  if (cmd === 'ip' && /^r/.test(args[0] ?? '')) return gev.add('route'), o(h.ip ? [L('default via ', [gw, h.gw === 'x' ? 'err' : 'val'], ' dev eth0 proto dhcp'), L(`${h.ip.replace(/\d+$/, '0/24')} dev eth0 scope link src ${h.ip}`)] : [M('(sin rutas)')]);
  if (cmd === 'ip') return o([L('2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500'), L(`    link/ether ${colon(h.mac)}`), h.ip ? L('    inet ', [`${h.ip}/24`, 'val']) : L('    inet ', ['169.254.18.77/16', 'err'])]);
  if (cmd === 'dhclient' || cmd === 'dhcpcd') {
    const r = ask(id);
    return o([L('DHCPDISCOVER on eth0 to 255.255.255.255 port 67'), ...(r.ok ? [L('DHCPOFFER of ', [G.S.hosts.find((x) => x.id === id)!.ip, 'val'], ' from ', [r.who === 'x' ? X.ip : SRV, r.who === 'x' ? 'err' : 'ok']), L('bound to ', [G.S.hosts.find((x) => x.id === id)!.ip, 'val'])] : [E('No DHCPOFFERS received.')]), M(`(${plain(r.why)})`)], r.ok);
  }
  if (cmd === 'ping' || cmd === 'traceroute' || cmd === 'tracepath') {
    if (!dst) return o([E(`${cmd}: falta el destino`)], false);
    const t = target(dst);
    if (!t) return o([E(`From ${h.ip || 'eth0'} icmp_seq=1 Destination Host Unreachable`), M(`(nadie tiene la ${dst})`)], false);
    if (t === id) return o([L('64 bytes from ', [dst, 'val'], ': icmp_seq=1 ttl=64 time=0.03 ms')]);
    const r = test(id, t)!;
    const why = M(`(${plain(r.why)})`);
    if (cmd !== 'ping') {
      gev.add('trace');
      if (!r.ok) return o([L(' 1  * * *'), why], false);
      const hops = [...(r.spy === 'arp' || r.spy === 'dhcp' ? [[X.ip, 'err']] : []), ...(t === 'gw' || t === 'srv' ? [[gwIp(vlanOf(S, h)), 'val']] : []), ...(t === 'gw' ? [] : [[dst, 'val']])] as [string, string][];
      if (r.spy) gev.add('trace-spy');
      return o([L(`traceroute to ${dst}, 30 hops max`), ...hops.map(([ip, k], i) => L(` ${i + 1}  `, [ip, k], `  ${(0.4 + i * 0.5).toFixed(1)} ms`)), ...(r.spy === 'arp' || r.spy === 'dhcp' ? [M('(hay un salto de más antes del router)')] : [])]);
    }
    return o([L(`PING ${dst} 56(84) bytes of data.`), ...(r.ok ? [1, 2, 3].map((i) => L('64 bytes from ', [dst, 'val'], `: icmp_seq=${i} ttl=${t === 'srv' ? 63 : 64} time=${(0.5 + (r.spy ? 1.9 : 0) + i * 0.04).toFixed(2)} ms`)) : []), L([`3 packets transmitted, ${r.ok ? 3 : 0} received, ${r.ok ? 0 : 100}% packet loss`, r.ok ? 'ok' : 'err']), ...(r.ok && !r.spy ? [] : [why])], r.ok);
  }
  if (cmd === 'hostname') return o([L(termOf().host)]);
  return null;
}
export function termPre(lineIn: string): RunResult | null {
  if (isIos()) {
    const r = edit((S) => ios(S, lineIn));
    if (r.ev.includes('cfg')) { G.last = null; G.res = {}; }
    for (const e of r.ev) { gev.add(e); gev.add('t-' + e); }
    return res('ios', [], [{ lines: conv(r.out), wait: 0 }], r.ok);
  }
  const w = lineIn.trim().split(/\s+/);
  if (!w[0]) return null;
  const [cmd = '', ...args] = w[0] === 'sudo' ? w.slice(1) : w;
  const o = (lines: Line[], ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
  if (cmd === 'help') return o(HELP.map(([a, c]) => L(['  ' + a.padEnd(28), 'key'], [c, 'mute'])));
  return pc(termOf().id as HId, cmd, args, o) ?? o([E(`${cmd}: orden no encontrada`), M('(escribe help)')], false);
}
export function termRan(r: RunResult) {
  if (r.cmd && r.cmd !== 'ios') gev.add('cmd-' + r.cmd);
}
