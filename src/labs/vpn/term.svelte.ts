// Terminales del laboratorio de VPN: R1 y R2 (Cisco) y cuatro equipos con Linux.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, edit, newKeys, setUp } from './store.svelte';
import { test } from './run.svelte';
import { handshake, host, HOSTS, isIp, lanIp, payload, portOf, PUB, running, SRV, type Leg, type RId, type Trip, type WId } from '../../engine/vpn';
import { ios, promptOf, type OLine } from '../../engine/vpnios';
import { owner, parseWg, pubOf } from '../../engine/wg';
import { sameNet } from '../../engine/term/net';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const conv = (o: OLine[]) => o.map((x) => x.map(([t, k]) => (k ? [t, k] : [t])) as Line);
const plain = (s: string) => s.replace(/<[^>]+>/g, '');
export const NAMES: Record<string, string> = { 'moodle.umcc.cu': '10.34.30.20', 'example.com': '192.0.2.80' };

export const TERMS = [
  { id: 'casa', name: 'Portátil de un profesor', user: 'profe', host: 'portatil' },
  { id: 'vpn', name: 'Servidor VPN', user: 'root', host: 'vpn' },
  { id: 'aula', name: 'PC del aula', user: 'alumno', host: 'aula-pc' },
  { id: 'sede', name: 'PC de la sede', user: 'user', host: 'sede-pc' },
  { id: 'r1', name: 'R1, el router del campus', user: 'admin', host: 'R1' },
  { id: 'r2', name: 'R2, el router de la sede', user: 'admin', host: 'R2' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isIos = () => ['r1', 'r2'].includes(G.S.term);
export const iosPrompt = () => promptOf(G.S, G.S.term as RId);
export function termNet(): SimNet {
  const t = termOf();
  const ip = lanIp(G.S, t.id) || '10.34.10.1';
  return new SimNet({ hostname: t.host, user: t.user, iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:24:00:10', ip, prefix: 24, up: true, carrier: true, mtu: 1500 }, gw: ip.replace(/\d+$/, '1'), dns: [], lan: [], internet: false, wan: [], zone: {} });
}
const wid = (): WId | null => (G.S.term === 'casa' || G.S.term === 'vpn' ? (G.S.term as WId) : null);
const lost = (t: Trip) => M(`(${plain(t.why)})`);
function hostTerm(cmd: string, args: string[], line: string): RunResult | null {
  const h = host(G.S.term)!;
  const id = wid();
  const me = lanIp(G.S, h.id);
  const o = (lines: Line[], ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
  const pos = args.filter((a) => !a.startsWith('-') && !/^\d+$/.test(a));
  if (cmd === 'help')
    return o([
      ...(id ? [['wg show', 'el túnel: vecinos, último saludo y datos'], ['wg-quick up wg0', 'levantar (y down para apagar)'], ['wg genkey | tee privada | wg pubkey', 'un par de claves nuevo'], ['cat /etc/wireguard/wg0.conf', 'el fichero']] : []),
      ...(h.id === 'vpn' ? [['sysctl -w net.ipv4.ip_forward=1', 'dejar pasar paquetes de otros']] : []),
      ...[['ip a', 'mis direcciones'], ['ip r', 'mis rutas'], ['ip route get IP', 'por dónde saldría'], ['ping IP', ''], ['curl http://IP', 'pedir una web'], ['ssh IP', ''], ['traceroute IP', 'por dónde pasa'], ...(h.id === 'casa' ? [['tcpdump -ni eth0', 'lo que sale a la Wi-Fi']] : [])],
    ].map(([a, b]) => L(['  ' + a.padEnd(40), 'key'], [b, 'mute'])));
  if (cmd === 'wg') {
    if (!id) return o([E('wg: orden no encontrada'), M('(este equipo no tiene WireGuard: no le hace falta)')], false);
    if (args[0] === 'genkey') {
      if (!/pubkey/.test(line)) return o([M('(así la clave privada sale por pantalla, y no es buena idea)'), M('wg genkey | tee privada | wg pubkey')]);
      const p = newKeys(id);
      return o([L([p, 'val']), M('(esta es la pública, la que se reparte. La privada ha quedado en el wg0.conf)')]);
    }
    if (args[0] === 'pubkey') {
      const p = parseWg(G.S.wg[id].conf).cfg.priv;
      return p ? (gev.add('wg-pubkey'), o([L([pubOf(p), 'val'])])) : o([E('wg: Key is not the correct length or format'), M('(no hay clave privada todavía)')], false);
    }
    if (args[0] && args[0] !== 'show') return o([E('Aquí: wg show, wg genkey y wg pubkey.')], false);
    gev.add('wg-show');
    gev.add('wg-show-' + id);
    const w = running(G.S, id);
    if (!w) return o([M('(nada: wg0 está apagada)')]);
    return o([
      L(['interface: wg0', 'ok']), L('  public key: ', [pubOf(w.priv), 'val']), L('  private key: (hidden)'), ...(w.port ? [L(`  listening port: ${w.port}`)] : []),
      ...w.peers.flatMap((p) => {
        const c = id === 'casa' ? 'casa' : (['casa', 'movil'] as const).find((x) => running(G.S, x) && pubOf(running(G.S, x)!.priv) === p.pub);
        const hs = c ? handshake(G.S, c, id === 'casa' ? p : undefined) : null;
        return [L(''), L([`peer: ${p.pub}`, 'key']), ...(p.ep ? [L(`  endpoint: ${p.ep.ip}:${p.ep.port}`)] : hs?.ok && id === 'vpn' ? [L(`  endpoint: ${c === 'casa' ? PUB.cafe : PUB.op}:41820`)] : []), L(`  allowed ips: ${p.allowed.map((a) => `${a.ip}/${a.len}`).join(', ') || '(none)'}`), hs?.ok ? L('  latest handshake: ', ['8 seconds ago', 'ok']) : M('  (sin latest handshake: nunca se han saludado)'), ...(hs?.ok ? [L('  transfer: 3.21 KiB received, 4.07 KiB sent')] : id === 'casa' ? [L('  transfer: ', ['0 B received', 'err'], ', 592 B sent')] : []), ...(p.ka ? [L(`  persistent keepalive: every ${p.ka} seconds`)] : [])];
      }),
    ]);
  }
  if (cmd === 'wg-quick' || cmd === 'systemctl') {
    const up = args.some((a) => ['up', 'start', 'restart', 'enable'].includes(a));
    if (!id || !(up || args.includes('down') || args.includes('stop'))) return o([E('wg-quick up wg0, o wg-quick down wg0')], false);
    const e = setUp(id, up);
    if (e) return o([E(`wg-quick: ${e}`)], false);
    const w = running(G.S, id);
    return o(up ? [L('[#] ip link add wg0 type wireguard'), L('[#] wg setconf wg0 /dev/fd/63'), L(`[#] ip -4 address add ${w!.addr!.ip}/${w!.addr!.len} dev wg0`), L('[#] ip link set mtu 1420 up dev wg0'), ...w!.peers.flatMap((p) => p.allowed.filter((a) => !sameNet(a.ip, w!.addr!.ip, w!.addr!.len)).map((a) => L(`[#] ip -4 route add ${a.ip}/${a.len} dev wg0`)))] : [L('[#] ip link delete dev wg0')]);
  }
  if (cmd === 'cat' || cmd === 'nano' || cmd === 'vim') {
    if (!id || !/wg0/.test(args.join(' '))) return o([E(`${cmd}: ${args[0] ?? ''}: No such file or directory`), ...(id ? [M('(el que hay es /etc/wireguard/wg0.conf)')] : [])], false);
    if (cmd !== 'cat') return o([M('El fichero se edita en la vista WireGuard, con ayuda y avisos.')]);
    return gev.add('cat-conf'), o(G.S.wg[id].conf.trimEnd().split('\n').map((x) => (/^\[/.test(x) ? L([x, 'key']) : /^#/.test(x) ? M(x) : /^PrivateKey = \S/.test(x) ? L('PrivateKey = ', ['(oculta: no se enseña a nadie)', 'mute']) : L(x))));
  }
  if (cmd === 'sysctl') {
    const m = line.match(/ip_forward\s*=\s*([01])/);
    if (h.id !== 'vpn') return o([E('sysctl: permission denied')], false);
    if (!m) return gev.add('fwd-see'), o([L(`net.ipv4.ip_forward = ${G.S.fwd ? 1 : 0}`)]);
    edit((N) => (N.fwd = m[1] === '1'));
    gev.add(m[1] === '1' ? 'fwd-on' : 'fwd-off');
    return o([L(`net.ipv4.ip_forward = ${m[1]}`)]);
  }
  const w = id ? running(G.S, id) : null;
  const gw = me.replace(/\d+$/, '1');
  if (cmd === 'ip') {
    const a = args.filter((x) => !x.startsWith('-'));
    if (/^a/.test(a[0] ?? '')) return gev.add('ip-a'), o([L('2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500'), L('    inet ', [`${me}/24`, 'val'], ' scope global eth0'), ...(w ? [L('3: wg0: <POINTOPOINT,NOARP,UP> mtu 1420'), L('    inet ', [`${w.addr!.ip}/${w.addr!.len}`, 'val'], ' scope global wg0')] : [])]);
    if (/^r/.test(a[0] ?? '') && a[1] === 'get') {
      const ip = NAMES[a[2]] ?? a[2] ?? '';
      if (!isIp(ip)) return o([E('ip route get 10.34.30.20')], false);
      gev.add('ip-get');
      const own = w ? owner(w, ip) : null;
      const near = sameNet(ip, me, 24);
      const tun = own && (!near || own.len > 24);
      return o([L([ip, 'val'], tun ? ' dev wg0 src ' + w!.addr!.ip : near ? ` dev eth0 src ${me}` : ` via ${gw} dev eth0 src ${me}`), M(tun ? '(por el túnel, cifrado)' : near ? '(en su propia red, sin túnel)' : '(por la puerta de enlace, sin túnel)')]);
    }
    if (/^r/.test(a[0] ?? '')) return gev.add('ip-r'), o([L(`default via ${gw} dev eth0`), L(`${me.replace(/\d+$/, '0')}/24 dev eth0 proto kernel scope link src ${me}`), ...(w ? [L(`${w.addr!.ip.replace(/\d+$/, '0')}/${w.addr!.len} dev wg0 proto kernel scope link src ${w.addr!.ip}`), ...w.peers.flatMap((p) => p.allowed).filter((x) => !sameNet(x.ip, w.addr!.ip, w.addr!.len)).map((x) => L([`${x.ip}/${x.len}`, 'val'], ` dev wg0${x.len ? ' scope link' : ' table 51820'}`))] : [])]);
    return o([E('Aquí: ip a, ip r o ip route get IP.')], false);
  }
  if (cmd === 'tcpdump') {
    if (h.id !== 'casa') return o([M('Para mirar en los cables está la vista Espía.')]);
    gev.add('tcpdump');
    const f = G.S.cap.filter((x) => x.tap === 'cafe').slice(-8);
    return o(f.length ? f.map((x) => (x.wrap ? L(`IP ${x.wrap.src} > ${x.wrap.dst}: UDP 51820, `, [x.hs ? 'saludo de WireGuard' : 'datos cifrados', 'ok']) : L(`IP ${x.src} > ${x.dst}: ${portOf(x.what)}: `, [payload(x), x.what === 'http' ? 'err' : 'val']))) : [M('(nada todavía: haz un ping y vuelve a mirar)')]);
  }
  if (['ping', 'traceroute', 'tracepath', 'ssh', 'curl', 'nc'].includes(cmd)) {
    const raw = (pos.find((x) => /\./.test(x)) ?? '').replace(/^https?:\/\//, '').replace(/^.*@/, '').replace(/[/:].*$/, '');
    if (!raw) return o([E(`${cmd}: falta el destino`)], false);
    const ip = NAMES[raw] ?? raw;
    if (!isIp(ip)) return o([E(`${cmd}: ${raw}: Name or service not known`)], false);
    if (ip === me || ip === w?.addr?.ip) return o([L(`64 bytes from ${ip}: icmp_seq=1 ttl=64 time=0.03 ms`)]);
    const what = cmd === 'curl' ? 'http' : cmd === 'ssh' || cmd === 'nc' ? 'ssh' : 'ping';
    const known = HOSTS.find((x) => (x.id === 'casa' || x.id === 'movil' ? running(G.S, x.id)?.addr?.ip === ip : x.ip === ip))?.id;
    const t = test(h.id, known ?? ip, what)!;
    if (what === 'http') return o(t.ok ? [L(['HTTP/1.1 200 OK', 'ok']), L(`(te ven llegar desde ${t.seen})`)] : [E(`curl: ${t.res === 'refused' ? '(7) Connection refused' : '(28) Connection timed out'}`), lost(t)], t.ok);
    if (what === 'ssh') return o(t.ok ? [L([`Connected to ${ip} port 22`, 'ok'])] : [E(`ssh: connect to host ${ip} port 22: ${t.res === 'refused' ? 'Connection refused' : 'Connection timed out'}`), lost(t)], t.ok);
    // un túnel es un solo salto para lo que va dentro: de cada tramo envuelto cuenta el final
    const jumps = (legs: Leg[]) => legs.filter((l, i, a) => !l.wrap || !a[i + 1]?.wrap || a[i + 1].wrap!.k !== l.wrap.k);
    const inner = jumps(t.go.legs);
    let sum = 0;
    const rtt = inner.map((l) => (sum += l.wrap ? 13.2 : l.b === 'isp' ? 9.4 : 0.7));
    if (cmd.startsWith('trace')) {
      gev.add('trace');
      const at: Record<string, string> = { cafe: `${G.S.lan}.1`, op: '100.72.0.1', isp: '*', r1: h.id === 'aula' ? '10.34.10.1' : '10.34.30.1', r2: '10.35.10.1', vpn: running(G.S, 'vpn')?.addr?.ip ?? SRV };
      return o([L(`traceroute to ${ip}, 30 hops max`), ...inner.map((l, i) => L(` ${i + 1}  `, [i === inner.length - 1 && t.ok ? ip : l.wrap && (l.b === 'r1' || l.b === 'r2') ? (G.S[l.b].tun.ip ?? '*') : (at[l.b] ?? '*'), 'val'], `  ${rtt[i].toFixed(1)} ms`)), ...(t.ok ? [] : [E(` ${inner.length + 1}  * * *`), lost(t)])], t.ok);
    }
    const ttl = 65 - Math.max(1, jumps(t.back?.legs ?? []).length);
    return o([
      L(`PING ${raw} (${ip}) 56(84) bytes of data.`),
      ...(t.ok ? [1, 2, 3].map((i) => L('64 bytes from ', [ip, 'val'], `: icmp_seq=${i} ttl=${ttl} time=${(sum + i * 0.3).toFixed(1)} ms`)) : t.res === 'nokey' ? [E('ping: sendmsg: Required key not available')] : []),
      L([`3 packets transmitted, ${t.ok ? '3 received, 0%' : '0 received, 100%'} packet loss`, t.ok ? 'ok' : 'err']), ...(t.ok ? [] : [lost(t)]),
    ], t.ok);
  }
  return null;
}
export function termPre(lineIn: string): RunResult | null {
  const w = lineIn.trim().split(/\s+/);
  if (isIos()) {
    const d = G.S.term as RId;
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
  return hostTerm(cmd, args, lineIn) ?? res(cmd, args, [{ lines: [E(`${cmd}: orden no encontrada`), M('(escribe help)')], wait: 0 }], false);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
