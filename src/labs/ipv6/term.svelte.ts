// Terminales del laboratorio de IPv6: R1 y SW1 (Cisco) y tres equipos con Linux.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, edit } from './store.svelte';
import { test, open } from './run.svelte';
import { host, hv, HOSTS, NAMES, rasOn, dstOf, type Trip } from '../../engine/v6';
import { ios, promptOf, type Dev, type OLine } from '../../engine/v6ios';
import { fmt6, full6, is6, kind6, KIND, p6, read6 } from '../../engine/ip6';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const conv = (o: OLine[]) => o.map((x) => x.map(([t, k]) => (k ? [t, k] : [t])) as Line);
const plain = (s: string) => s.replace(/<[^>]+>/g, '');

export const TERMS = [
  { id: 'aula', name: 'PC del aula', user: 'alumno', host: 'aula-pc' },
  { id: 'profe', name: 'Portátil de un profesor', user: 'profe', host: 'profe-pc' },
  { id: 'casa', name: 'Un PC en su casa', user: 'user', host: 'casa-pc' },
  { id: 'r1', name: 'R1, el router', user: 'admin', host: 'R1' },
  { id: 'sw1', name: 'SW1, el switch de las aulas', user: 'admin', host: 'SW1' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isIos = () => ['r1', 'sw1'].includes(G.S.term);
export const iosPrompt = () => promptOf(G.S, G.S.term as Dev);
export function termNet(): SimNet {
  const t = termOf();
  const ip = host(t.id)?.v4 ?? '10.34.10.1';
  return new SimNet({ hostname: t.host, user: t.user, iface: { name: 'eth0', kind: 'ether', mac: host(t.id)?.mac || '52:54:00:00:00:66', ip, prefix: 24, up: true, carrier: true, mtu: 1500 }, gw: ip.replace(/\d+$/, '1'), dns: [], lan: [], internet: false, wan: [], zone: {} });
}
const pingOut = (ip: string, t: Trip): Line[] => [
  L(`PING ${ip} (${t.dst}) 56 data bytes`),
  ...(t.ok ? [1, 2, 3].map((i) => L('64 bytes from ', [t.dst, 'val'], `: icmp_seq=${i} ttl=${66 - t.go.path.length} time=${(0.3 + t.go.path.length * 0.4 + i * 0.1).toFixed(2)} ms`)) : t.res === 'noaddr' || t.res === 'nogw' ? [E('ping: connect: Network is unreachable')] : t.res === 'noroute' || t.res === 'nohost' ? [E(`From ${t.res === 'noroute' ? '2001:db8:34:10::1' : t.src} icmp_seq=1 Destination unreachable: ${t.res === 'noroute' ? 'No route' : 'Address unreachable'}`)] : [M('…')]),
  L([`3 packets transmitted, ${t.ok ? '3 received, 0%' : '0 received, 100%'} packet loss`, t.ok ? 'ok' : 'err']),
  ...(t.ok ? [] : [M(`(${plain(t.why)})`)]),
];
function hostTerm(cmd: string, args: string[]): RunResult | null {
  const h = host(G.S.term)!;
  const v = hv(G.S, h.id);
  const o = (lines: Line[], ok = true) => one(cmd, args, lines, ok);
  const pos = args.filter((a) => !a.startsWith('-') && !/^\d$/.test(a));
  if (cmd === 'help')
    return o([
      M('En Linux casi todo es lo de siempre con un 6:'),
      ...[['ip -6 a', 'mis direcciones IPv6'], ['ip -6 r', 'mis rutas'], ['ip -6 neigh', 'los vecinos (el ARP de IPv6)'], ['ping IPV6', 'también a un nombre'], ['ping fe80::1%eth0', 'una de enlace local lleva la interfaz'], ['traceroute -6 IPV6', 'por dónde pasa'], ['dig AAAA example.com', 'la dirección IPv6 de un nombre'], ['curl https://example.com', 'como un navegador; con -6 o -4 lo obligas'], ['ssh IPV6', 'entrar en otro equipo'], ['rdisc6 eth0', 'pedir un RA y leerlo'], ['ipcalc IPV6', 'corta, larga y tipo'], ['sudo sysctl -w net.ipv6.conf.eth0.use_tempaddr=2', 'direcciones temporales']].map(([a, b]) => L([a.padEnd(34), 'key'], [b, 'mute'])),
    ]);
  if (cmd === 'ip') {
    const a = args.filter((x) => x !== '-6' && x !== '-c');
    if (args.includes('-4')) return o([L(`inet ${h.v4}/24 scope global eth0`)]);
    if (/^a/.test(a[0] ?? '')) {
      gev.add('ip6-a');
      return o([
        L('2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500'),
        ...(args.includes('-6') || !(G.S.v4 || h.seg === 'g3') ? [] : [L('    inet ', [`${h.v4}/24`, 'val'], ' scope global eth0')]),
        ...v.addrs.flatMap((x) => [L('    inet6 ', [`${x.ip}/${x.len}`, 'val'], ` scope global ${x.src === 'temp' ? 'temporary dynamic' : x.src === 'slaac' ? 'dynamic mngtmpaddr' : x.src === 'dhcp' ? 'dynamic' : ''}`), M('       valid_lft 2591996sec preferred_lft 604796sec')]),
        L('    inet6 ', [`${v.ll}/64`, 'val'], ' scope link'),
        ...(v.addrs.length ? [] : v.why.slice(0, 1).map((w) => M(`(${plain(w)})`))),
      ]);
    }
    if (/^r/.test(a[0] ?? '')) {
      gev.add('ip6-r');
      return o([...v.onlink.map((x) => L(`${x.ip}/${x.len} dev eth0 proto ra metric 100 pref medium`)), L('fe80::/64 dev eth0 proto kernel metric 1024'), v.gw ? L('default via ', [v.gw.ip, v.gw.by === 'intruso' ? 'err' : 'val'], ` dev eth0 proto ${h.ip ? 'static' : 'ra'} metric 100${v.gw.by === 'intruso' ? ' pref high' : ''}`) : h.seg === 'g3' ? L('default via fe80::1 dev eth0 proto ra') : M('(sin ruta por defecto)')]);
    }
    if (/^n/.test(a[0] ?? '')) {
      if (/^f/.test(a[1] ?? '')) return edit((N) => (N.cache[h.id] = [])), gev.add('ip6-flush'), o([]);
      gev.add('ip6-neigh');
      const c = G.S.cache[h.id] ?? [];
      return o(c.length ? c.map((x) => L([x.ip, 'val'], ` dev eth0 lladdr ${x.mac} ${x.ip === v.gw?.ip ? 'router ' : ''}`, [x.st, x.st === 'REACHABLE' ? 'ok' : 'mute'])) : [M('(vacía: haz un ping y vuelve a mirar)')]);
    }
    return o([E('Aquí: ip -6 a, ip -6 r o ip -6 neigh.')], false);
  }
  if (cmd === 'rdisc6') {
    const r = rasOn(G.S, h.seg);
    gev.add('rdisc6');
    if (!r.length) return o([L('Soliciting ff02::2 (ff02::2) on eth0...'), E('Timed out.'), E('No response.')], false);
    return o([L('Soliciting ff02::2 (ff02::2) on eth0...'), ...r.flatMap((x) => [L(`Stateful address conf.    :  ${x.M ? 'Yes' : 'No'}`), L(`Stateful other conf.      :  ${x.O ? 'Yes' : 'No'}`), L(`Router preference         :  ${x.pref}`), ...x.pfx.flatMap((p) => [L(' Prefix                   : ', [`${p.ip}/${p.len}`, 'val']), L(`  Autonomous address conf.:  ${p.A ? 'Yes' : 'No'}`)]), ...(x.rdnss ? [L(` Recursive DNS server     : ${x.rdnss}`)] : []), L(' from ', [x.ll, x.by === 'intruso' ? 'err' : 'ok']), L('')])]);
  }
  if (cmd === 'sysctl') {
    const m = args.join(' ').match(/use_tempaddr\s*=\s*([012])/);
    if (!m || !G.S.H[h.id]) return o([E('Prueba con: sudo sysctl -w net.ipv6.conf.eth0.use_tempaddr=2')], false);
    edit((N) => (N.H[h.id].priv = m[1] !== '0'));
    gev.add(m[1] === '0' ? 'priv-off' : 'priv-on');
    return o([L(`net.ipv6.conf.eth0.use_tempaddr = ${m[1]}`)]);
  }
  if (cmd === 'ipcalc' || cmd === 'sipcalc') {
    const r = read6((pos[0] ?? '').split('/')[0]);
    if (r.b === null) return o([E(r.err)], false);
    const k = KIND[kind6(fmt6(r.b))];
    return o([L('Corta    ', [fmt6(r.b), 'val']), L('Entera   ' + full6(r.b)), L(`Tipo     ${k.t} (${k.p}): ${k.say}`)]);
  }
  if (cmd === 'dig' || cmd === 'host' || cmd === 'nslookup') {
    const n = pos.find((x) => x.includes('.'));
    if (!n) return o([E('dig AAAA nombre')], false);
    const x = NAMES[n];
    const v4 = G.S.v4 || h.seg === 'g3';
    if (!v.dns && !v4) return o([E(';; no servers could be reached'), M('(nadie le ha dicho a este equipo qué DNS usar)')], false);
    const four = args.some((a) => a.toUpperCase() === 'A');
    gev.add('dig');
    if (!x) return o([L(';; status: NXDOMAIN')], false);
    const r = [...(four ? [] : x.v6 ? [L(`${n}.  300  IN  AAAA  `, [x.v6, 'val'])] : [M(';; ANSWER: 0 (existe, pero no tiene AAAA)')]), ...(four || cmd !== 'dig' ? [L(`${n}.  300  IN  A  `, [x.v4, 'val'])] : [])];
    return o(r);
  }
  if (cmd === 'curl') {
    const u = (pos.find((x) => /[.:]/.test(x)) ?? '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!u) return o([E('curl https://example.com')], false);
    const lit = u.replace(/^\[|\]$/g, '');
    if (is6(lit)) {
      if (!u.startsWith('[')) return o([E(`curl: (3) URL rejected: Port number was not a decimal number`), M(`(los dos puntos confunden: la dirección va entre corchetes, https://[${lit}]/)`)], false);
      gev.add('curl-lit');
      const t = test(h.id, HOSTS.find((x) => dstOf(G.S, x.id) === fmt6(p6(lit)!))?.id ?? lit, 'web');
      return o(t?.ok ? [L(['HTTP/2 200', 'ok'])] : [E(`curl: (28) ${plain(t?.why ?? '')}`)], !!t?.ok);
    }
    const x = NAMES[u];
    if (args.includes('-4')) return o(x && (G.S.v4 || h.seg === 'g3') ? [M(`* Connected to ${u} (${x.v4}) port 443`), L(['HTTP/2 200', 'ok'])] : [E('curl: (7) sin IPv4 no hay nada que hacer')], !!x && G.S.v4);
    if (args.includes('-6') && x && !x.v6) return o([E(`curl: (6) Could not resolve host: ${u}`), M('(no tiene registro AAAA)')], false);
    const b = open(h.id, u);
    if (args.includes('-6')) return o(b.t6?.ok ? [M(`* Connected to ${u} (${x.v6}) port 443`), L(['HTTP/2 200', 'ok'])] : [E(`curl: ${plain(b.t6?.why ?? b.why)}`)], !!b.t6?.ok);
    return o([...(b.slow ? [M(`*   Trying [${x.v6}]:443... no va`)] : []), ...(b.ok ? [M(`* Connected to ${u} (${b.via === 'v6' ? x.v6 : x.v4}) port 443`), L(['HTTP/2 200', 'ok'])] : [E(`curl: ${plain(b.why)}`)])], b.ok);
  }
  if (['ping', 'ping6', 'traceroute', 'traceroute6', 'tracepath', 'ssh', 'nc'].includes(cmd)) {
    const raw = (pos.find((x) => /[:.]/.test(x)) ?? '').replace(/^.*@/, '');
    if (!raw) return o([E(`${cmd}: falta el destino`)], false);
    const [bare, zone] = raw.split('%');
    let ip = NAMES[bare]?.v6 ?? bare;
    if (NAMES[bare] && !v.dns && !G.S.v4 && h.seg !== 'g3') return o([E(`${cmd}: ${bare}: Temporary failure in name resolution`), M('(no sabe qué DNS usar)')], false);
    if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return o(G.S.v4 ? [L(`64 bytes from ${ip}: icmp_seq=1 ttl=63 time=0.9 ms`), M('(IPv4 sigue funcionando; aquí toca IPv6)')] : [E('ping: connect: Network is unreachable')], G.S.v4);
    const r = read6(ip);
    if (r.b === null) return o([E(`${cmd}: ${raw}: ${r.err}`)], false);
    ip = fmt6(r.b);
    if (kind6(ip) === 'll' && !zone) return gev.add('no-zone'), o([E('ping: connect: Invalid argument'), M(`(fe80:: está en todos los cables: di por cuál, ${ip}%eth0)`)], false);
    if (ip === 'ff02::1') return gev.add('ping-all'), o([L(`PING ff02::1%eth0 56 data bytes`), ...HOSTS.filter((x) => x.seg === h.seg).map((x) => L('64 bytes from ', [hv(G.S, x.id).ll, 'val'], `%eth0: icmp_seq=1 ttl=64 ${x.id === h.id ? '(yo)' : 'DUP!'}`))]);
    if (ip === '::1') return o([L('64 bytes from ::1: icmp_seq=1 ttl=64 time=0.03 ms')]);
    const what = cmd === 'ssh' || cmd === 'nc' ? 'ssh' : 'ping';
    const t = test(h.id, HOSTS.find((x) => dstOf(G.S, x.id) === ip)?.id ?? ip, what);
    if (!t) return o([L(`64 bytes from ${ip}: icmp_seq=1 ttl=64 time=0.03 ms`)]);
    if (what === 'ssh') return o(t.ok ? [L([`Connected to ${ip} port 22`, 'ok'])] : [E(`ssh: connect to host ${ip} port 22: ${t.res === 'refused' ? 'Connection refused' : ['noaddr', 'nogw'].includes(t.res) ? 'Network is unreachable' : 'Connection timed out'}`), M(`(${plain(t.why)})`)], t.ok);
    if (cmd.startsWith('trace')) {
      gev.add('trace6');
      const at: Record<string, string> = { r1: G.S.I.find((i) => i.id === h.seg)?.addrs[0]?.ip ?? '*', isp: '2001:db8:ffff:1::1', intruso: 'fe80::bad' };
      return o([L(`traceroute to ${ip}, 30 hops max, 80 byte packets`), ...t.go.path.slice(1).map((x, i) => L(` ${i + 1}  `, [i === t.go.path.length - 2 && t.ok ? ip : (at[x] ?? '*'), x === 'intruso' ? 'err' : 'val'], `  ${(0.4 + i * 0.7).toFixed(2)} ms`)), ...(t.ok ? [] : [M(`(${plain(t.why)})`)])], t.ok);
    }
    return o(pingOut(raw, t), t.ok);
  }
  return null;
}
export function termPre(lineIn: string): RunResult | null {
  const w = lineIn.trim().split(/\s+/);
  if (isIos()) {
    const d = G.S.term as Dev;
    const r = edit((N) => ios(N, d, lineIn));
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
