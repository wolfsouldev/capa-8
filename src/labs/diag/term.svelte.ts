// Terminales del laboratorio: los PC, los tres routers y el servidor web, todos con Linux.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { ev, G, set } from './store.svelte';
import { doPing, doTrace, open } from './run.svelte';
import { dnsq, GW, HOST, IP, macOf, mtr, next, nodeOf, route, Sim, web, type Cfg, type Mode, type NId, type RId, type Who } from '../../engine/dg';
import { bpf, dump, look } from '../../engine/dgcap';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
export const TERMS: { id: NId; name: string; user: string; host: string }[] = [
  { id: 'ana', name: 'el PC de Ana', user: 'ana', host: 'pc-ana' },
  { id: 'luis', name: 'el PC de Luis', user: 'luis', host: 'pc-luis' },
  { id: 'r1', name: 'R1, el router del aula', user: 'admin', host: 'r1' },
  { id: 'r2', name: 'R2, el del núcleo', user: 'admin', host: 'r2' },
  { id: 'r3', name: 'R3, el de los servidores', user: 'admin', host: 'r3' },
  { id: 'srv', name: 'el servidor web', user: 'admin', host: 'notas' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
interface If { n: string; ip: string; mtu: number; l: 'la' | 'l2' | 'l3' | 'l5' | '' }
function ifs(id: NId, c: Cfg): If[] {
  const m = (l: 'la' | 'l2' | 'l3' | 'l5'): number => c[l].mtu;
  if (id === 'r1') return [{ n: 'eth0', ip: GW, mtu: 1500, l: '' }, { n: 'eth1', ip: '10.34.0.1', mtu: m('l2'), l: 'l2' }, { n: 'eth2', ip: '10.34.0.9', mtu: m('l5'), l: 'l5' }];
  if (id === 'r2') return [{ n: 'eth0', ip: '10.34.0.2', mtu: m('l2'), l: 'l2' }, { n: 'eth1', ip: '10.34.0.5', mtu: m('l3'), l: 'l3' }];
  if (id === 'r3') return [{ n: 'eth0', ip: '10.34.30.1', mtu: 1500, l: '' }, { n: 'eth1', ip: '10.34.0.6', mtu: m('l3'), l: 'l3' }, { n: 'eth2', ip: '10.34.0.10', mtu: m('l5'), l: 'l5' }];
  return [{ n: 'eth0', ip: IP[id], mtu: 1500, l: id === 'ana' ? 'la' : '' }];
}
export function termNet(): SimNet {
  const t = termOf();
  const ip = ifs(t.id, G.S.c)[0].ip;
  return new SimNet({ hostname: t.host, user: t.user, iface: { name: 'eth0', kind: 'ether', mac: macOf(t.id), ip, prefix: 24, up: true, carrier: true, mtu: 1500 }, gw: ip.replace(/\d+$/, '1'), dns: [IP.dns], lan: [], internet: false, wan: [], zone: {} });
}
const HELP: [string, string][] = [
  ['ping -c 4 10.34.30.10', 'llega o no, y en cuánto'], ['ping -M do -s 1472 10.34.30.10', 'de 1500, y sin partir'], ['traceroute 10.34.30.10', 'los routers del camino'], ['traceroute -T -p 443 10.34.30.10', 'lo mismo, por el puerto de la web'], ['mtr -r 10.34.30.10', 'pérdida y tiempo en cada salto'],
  ['tcpdump -ni eth0 port 443', 'lo último que ha pasado por aquí'], ['dig notas.umcc.lab', 'preguntar al DNS'], ['curl -v https://notas.umcc.lab/', 'abrir la página'], ['nc -zv 10.34.30.10 443', '¿hay alguien en el puerto?'], ['ethtool eth0', 'el cable'], ['ip a | ip route | ip neigh', 'direcciones, rutas y vecinos'],
  ['systemctl status nginx', 'en el servidor'], ['iptables -S', 'en los routers'],
];
const RT: Record<string, [string, string]> = { r1r2: ['10.34.0.2', 'eth1'], r1r3: ['10.34.0.10', 'eth2'], r2r3: ['10.34.0.6', 'eth1'], r2r1: ['10.34.0.1', 'eth0'], r3r2: ['10.34.0.5', 'eth1'], r3r1: ['10.34.0.9', 'eth2'] };
const NETOF: Record<RId, string> = { r1: '10.34.30.0/24', r2: '10.34.30.0/24', r3: '10.34.10.0/24' };
const isR = (n: NId): n is RId => n === 'r1' || n === 'r2' || n === 'r3';
const BAD_ERR: Record<string, string> = { noroute: 'Destination Net Unreachable', nohost: 'Destination Host Unreachable', ttl: 'Time to live exceeded' };

type O = (l: Line[], ok?: boolean) => RunResult;
/** nombre o dirección a nodo; el nombre pregunta al DNS de verdad */
function target(id: NId, x: string): { n: NId | null; ip: string; e: Line[] } {
  if (x === HOST || x === 'notas') {
    const d = next(G.S.c, id, 'dns') ? dnsq(new Sim(G.S.c), id, 0) : { ok: false, ip: '' };
    return d.ok ? { n: nodeOf(d.ip) ?? null, ip: d.ip, e: [] } : { n: null, ip: '', e: [E(`${x}: Temporary failure in name resolution`)] };
  }
  const n = nodeOf(x) ?? null;
  return { n, ip: x, e: n ? [] : [E(`From ${ifs(id, G.S.c)[0].ip} icmp_seq=1 Destination Host Unreachable`), M(`(en esta red nadie tiene la ${x || 'dirección que falta'})`)] };
}
const opt = (a: string[], k: string): string | undefined => { const i = a.findIndex((x) => x === k || (k.length === 2 && x.startsWith(k) && x.length > 2 && /^\d/.test(x.slice(2)))); return i < 0 ? undefined : a[i].length > k.length ? a[i].slice(k.length) : a[i + 1]; };
function last(a: string[], vals: string[]): string {
  const o: string[] = [];
  for (let i = 0; i < a.length; i++) { if (vals.includes(a[i])) { i++; continue; } if (!a[i].startsWith('-')) o.push(a[i]); }
  return o[0] ?? '';
}
function ipCmd(id: NId, a: string[], o: O): RunResult {
  const c = G.S.c, I = ifs(id, c);
  const k = a[0] ?? '';
  const mt = a.indexOf('mtu');
  if (/^l/.test(k) && a[1] === 'set' && mt > 0) {
    const f = I.find((x) => a.includes(x.n)), v = Number(a[mt + 1]);
    if (!f || !(v >= 576 && v <= 1500)) return o([E('uso: ip link set eth1 mtu 1420')], false);
    if (!f.l) return o([M('(en ese enlace la MTU no cambia nada aquí)')]);
    set((n) => { n[f.l as 'l3'].mtu = v; }, 't-mtu');
    return o([]);
  }
  if (/^r/.test(k)) {
    if (['add', 'replace', 'change', 'del', 'delete'].includes(a[1])) {
      if (!isR(id)) return o([E('Aquí no hace falta: solo tiene la puerta de enlace.')], false);
      const dst = a[2], via = a[a.indexOf('via') + 1];
      if (dst !== NETOF[id]) return o([E(`RTNETLINK answers: aquí la ruta que importa es la de ${NETOF[id]}`)], false);
      if (a[1].startsWith('del')) { set((n) => { n[id] = ''; }, 't-route'); return o([]); }
      const to = Object.entries(RT).find(([q, [ip]]) => q.startsWith(id) && ip === via)?.[0].slice(2) as RId | undefined;
      if (!to) return o([E('Error: Nexthop has invalid gateway.')], false);
      if (a[1] === 'add' && c[id]) return o([E('RTNETLINK answers: File exists'), M('(ya hay una: usa replace)')], false);
      set((n) => { (n as unknown as Record<string, string>)[id] = to; }, 't-route');
      return o([]);
    }
    ev('route', 'route-' + id);
    if (!isR(id)) return o([L('default via ', [id === 'ana' ? c.gw : I[0].ip.replace(/\d+$/, '1'), 'val'], ' dev eth0'), L(`${I[0].ip.replace(/\d+$/, '0/24')} dev eth0 scope link src ${I[0].ip}`)]);
    const v = c[id];
    return o([...I.map((x) => L(`${x.ip.replace(/\d+$/, (m) => (x.ip.startsWith('10.34.0.') ? String(Math.floor(+m / 4) * 4) + '/30' : '0/24'))} dev ${x.n} scope link src ${x.ip}`)), v ? L([NETOF[id], 'val'], ' via ', [RT[id + v][0], 'val'], ` dev ${RT[id + v][1]}`) : M(`(no hay ruta hacia ${NETOF[id]})`)]);
  }
  if (/^n/.test(k)) {
    ev('neigh', 'neigh-' + id);
    if (id === 'ana' || id === 'luis') { const g = id === 'ana' ? c.gw : GW; const bad = g !== GW || (id === 'ana' && !c.la.up); return o([bad ? L([g, 'val'], ' dev eth0 ', ['FAILED', 'err']) : L([g, 'val'], ` dev eth0 lladdr ${macOf('r1')} `, ['REACHABLE', 'ok'])]); }
    if (id === 'srv') return o([L(['10.34.30.1', 'val'], ` dev eth0 lladdr ${macOf('r3')} `, ['REACHABLE', 'ok'])]);
    return o(Object.entries(RT).filter(([q]) => q.startsWith(id)).map(([q, [ip, d]]) => L([ip, 'val'], ` dev ${d} lladdr ${macOf(q.slice(2) as NId)} `, ['REACHABLE', 'ok'])));
  }
  if (a[0] === '-s' || /^(a|l)/.test(k)) {
    ev('ipa');
    const er = id === 'ana' && (c.la.half || c.la.loss > 0);
    return o(I.flatMap((x, i) => [L(`${i + 2}: ${x.n}: <BROADCAST,MULTICAST,UP> mtu `, [String(x.mtu), x.mtu < 1500 ? 'err' : 'val']), L(`    link/ether ${macOf(id)}`), ...(/^a/.test(k) ? [L('    inet ', [`${x.ip}/${x.ip.startsWith('10.34.0.') ? 30 : 24}`, 'val'])] : []), ...(a[0] === '-s' ? [L('    RX:  packets 48211  errors ', [er ? '214' : '0', er ? 'err' : 'ok'])] : [])]));
  }
  return o([E('uso: ip a | ip route | ip neigh | ip -s link')], false);
}
const BIG: Record<string, Mode> = { '-I': 'icmp', '-T': 'tcp', '-U': 'udp' };
function exec(id: NId, cmd: string, a: string[], raw: string, o: O): RunResult | null {
  const c = G.S.c;
  const host = id === 'ana' || id === 'luis';
  if (cmd === 'ip') return ipCmd(id, a, o);
  if (cmd === 'arp') return ipCmd(id, ['n'], o);
  if (cmd === 'ping') {
    const x = last(a, ['-c', '-s', '-M', '-i', '-W', '-t']);
    if (!x) return o([E('ping: falta el destino')], false);
    const t = target(id, x);
    if (!t.n) return o(t.e, false);
    if (t.n === id) return o([L(`64 bytes from ${t.ip}: icmp_seq=1 ttl=64 time=0.03 ms`)]);
    const size = Number(opt(a, '-s') ?? 56), df = opt(a, '-M') === 'do', n = Math.min(20, Math.max(1, Number(opt(a, '-c') ?? 4)));
    if (!(size >= 0 && size <= 9000)) return o([E('ping: tamaño no válido')], false);
    const hops = route(c, t.n, id).length - 2;
    const r = doPing(id, t.n, size, df, n);
    const out = r.rows.flatMap((w) => (w.ok ? [L(`${size + 8} bytes from `, [t.ip, 'val'], `: icmp_seq=${w.seq} ttl=${64 - Math.max(0, hops)} time=${w.ms.toFixed(1)} ms`)] : w.code === 'local' ? [E('ping: local error: message too long, mtu=1500')] : w.by ? [E(w.code === 'big' ? `From ${w.by} icmp_seq=${w.seq} Frag needed and DF set (mtu = ${w.mtu})` : `From ${w.by} icmp_seq=${w.seq} ${BAD_ERR[w.code]}`)] : w.code === 'gw' ? [E(`From ${IP[id]} icmp_seq=${w.seq} Destination Host Unreachable`)] : []));
    return o([L(`PING ${t.ip} (${t.ip}) ${size}(${size + 28}) bytes of data.`), ...(out.length > 10 ? [...out.slice(0, 5), M(`(${out.length - 8} líneas más)`), ...out.slice(-3)] : out), L([`${n} packets transmitted, ${r.rows.filter((w) => w.ok).length} received, ${r.loss}% packet loss`, r.loss ? 'err' : 'ok']), ...(r.ok ? [L(`rtt avg = ${r.avg.toFixed(1)} ms`)] : [])], r.ok);
  }
  if (cmd === 'traceroute' || cmd === 'tracepath' || cmd === 'mtr') {
    const x = last(a, ['-p', '-m', '-q', '-w', '-c', '-i']);
    if (!x) return o([E(`${cmd}: falta el destino`)], false);
    const t = target(id, x);
    if (!t.n) return o(t.e, false);
    if (cmd === 'mtr') {
      doTrace(id, t.n, 'icmp', true);
      return o([L(['HOST'.padEnd(24) + 'Loss%    Avg   Wrst', 'mute']), ...mtr(c, id, t.n).map((r) => L(` ${r.n}. `, [(r.ip || '???').padEnd(18), 'val'], ' ', [`${r.loss.toFixed(1)}%`.padStart(6), r.loss ? 'err' : 'ok'], r.ip ? `${r.avg.toFixed(1).padStart(7)}${r.worst.toFixed(1).padStart(7)}` : ''))]);
    }
    const mode = a.map((k) => BIG[k]).find(Boolean) ?? 'udp';
    const r = doTrace(id, t.n, mode);
    return o([L(`traceroute to ${x} (${t.ip}), 30 hops max, 60 byte packets`), ...r.hops.map((h) => L(`${String(h.n).padStart(2)}  `, ...(h.ip ? [[h.ip, 'val'] as [string, string], '  '] : []), h.ms.map((m) => (m === null ? '*' : `${m.toFixed(1)} ms`)).join('  '))), ...(r.ok ? [] : [M('(no llega al final)')])], r.ok);
  }
  if (cmd === 'tcpdump') {
    const dev = opt(a, '-i') ?? opt(a, '-ni') ?? opt(a, '-nni') ?? 'eth0';
    const vals = ['-i', '-ni', '-nni', '-c', '-w', '-r', '-s'];
    const f0 = a.findIndex((k, i) => !k.startsWith('-') && !vals.includes(a[i - 1]));
    const expr = f0 < 0 ? '' : raw.slice(raw.indexOf(a[f0], raw.indexOf(dev) + (a.includes(dev) ? dev.length : 0)));
    const f = bpf(expr);
    if (!f.ok) return o([E(`tcpdump: ${f.e}`)], false);
    if (dev !== 'any' && !ifs(id, c).some((x) => x.n === dev)) return o([E(`tcpdump: ${dev}: No such device exists`)], false);
    ev('dump', 'dump-' + id, ...(expr ? ['dump-f', `dump-f-${id}`] : []));
    if (!G.pk.length) return o([M('(no ha pasado nada todavía: abre la página desde el Mapa y repite la orden)')]);
    const all = look(G.pk, id), l = all.filter(f.f);
    if (l.some((r) => r.p.f === 'SA')) ev('dump-sa-' + id);
    if (l.length && l.every((r) => r.tag === 'rst')) ev('dump-rst');
    return o([M(`(maqueta: lo último que ha pasado por aquí. ${G.what})`), ...l.slice(0, 24).map((r) => L([dump(r), r.tag === 'rst' || r.tag === 'icmp' ? 'err' : ''])), ...(l.length > 24 ? [M(`(${l.length - 24} más)`)] : []), L([`${l.length} packets captured`, 'mute'])]);
  }
  if (cmd === 'dig' || cmd === 'nslookup' || cmd === 'host') {
    ev('dig', 'dig-' + id);
    const n = a.find((x) => !x.startsWith('@') && !x.startsWith('+')) ?? HOST;
    if (n !== HOST && n !== 'notas') return o([L('status: ', ['NXDOMAIN', 'err'])], false);
    const s = new Sim(c), d = next(c, id, 'dns') ? dnsq(s, id, 0) : { ok: false, t: 0, ip: '' };
    if (!d.ok) return o([E(';; no servers could be reached')], false);
    return o([L(`${HOST}.   300  IN  A  `, [d.ip, 'val']), L(`;; Query time: ${Math.round(d.t)} msec`), L(`;; SERVER: ${IP.dns}#53`)]);
  }
  if (cmd === 'curl' || cmd === 'wget') {
    if (!host) return o([M('(en esta maqueta, la página se abre desde el PC de Ana o el de Luis)')], false);
    const u = a.find((x) => /notas|10\.34\.30\.10/.test(x));
    if (!u) return o([E('uso: curl -v https://notas.umcc.lab/')], false);
    const plain = u.startsWith('http://');
    const byIp = u.includes('10.34.30.10') || a.includes('--resolve');
    const f = open(id as Who, plain ? 'hola' : 'notas', byIp);
    ev('curl', 'curl-' + id);
    const T = f.t, sec = (n: number) => (n / 1000).toFixed(3);
    if (raw.includes('-w')) { ev('curl-w'); return o([L(`nombre:   ${sec(T.dns)} s`), L(`conexión: ${sec(T.conn)} s`), L(`tls:      ${sec(T.tls)} s`), L('primero:  ', [`${sec(T.first)} s`, T.first - (T.tls || T.conn) > 1000 ? 'err' : 'ok']), L(`total:    ${sec(T.total)} s`)], f.ok); }
    const v = a.includes('-v') || a.some((x) => /^-[a-zA-Z]*v/.test(x));
    const p = plain ? 80 : 443;
    const o1 = v ? [...(T.dns ? [L(`* Host ${HOST}:${p} was resolved: ${f.ip}`)] : []), ...(f.ip && f.code !== 'dns' && f.code !== 'gw' ? [L(`*   Trying ${f.ip}:${p}...`)] : []), ...(T.conn ? [L(`* Connected to ${HOST} (${f.ip}) port ${p}`, ), ...(plain ? [] : [L('* TLSv1.3 (OUT), TLS handshake, Client hello (1):')])] : []), ...(T.tls ? [L('* SSL connection using TLSv1.3')] : [])] : [];
    const e: Record<string, string> = { gw: `curl: (6) Could not resolve host: ${HOST}`, dns: `curl: (6) Could not resolve host: ${HOST}`, noroute: `curl: (7) Failed to connect to ${f.ip} port ${p}: Network is unreachable`, nohost: `curl: (7) Failed to connect to ${f.ip} port ${p}: No route to host`, loop: `curl: (7) Failed to connect to ${f.ip} port ${p}: No route to host`, timeout: `curl: (28) Failed to connect to ${f.ip} port ${p}: Connection timed out`, refused: `curl: (7) Failed to connect to ${f.ip} port ${p}: Connection refused`, stuck: `curl: (28) ${plain ? 'Operation timed out' : 'SSL connection timeout'}`, half: `curl: (28) ${plain ? 'Operation timed out' : 'SSL connection timeout'}`, broken: 'curl: (56) Recv failure: Connection reset by peer' };
    return o([...o1, ...(f.ok ? [L(['HTTP/1.1 200 OK', 'ok']), L(plain ? 'hola' : '<h1>Notas de la UMCC</h1>')] : f.code === 'e500' ? [L(['HTTP/1.1 500 Internal Server Error', 'err'])] : [E(e[f.code])])], f.ok);
  }
  if (cmd === 'nc' || cmd === 'ncat' || cmd === 'telnet') {
    const p = Number(a.at(-1)) || 443;
    ev('nc');
    const f = web(c, id, 'notas', { byIp: true, only: 'conn', port: p });
    if (![80, 443].includes(p)) return o([E(`nc: connect to ${IP.srv} port ${p} (tcp) failed: Connection refused`)], false);
    return o([f.ok ? L([`Connection to ${IP.srv} ${p} port [tcp] succeeded!`, 'ok']) : E(`nc: connect to ${IP.srv} port ${p} (tcp) failed: ${f.code === 'refused' ? 'Connection refused' : f.code === 'timeout' ? 'Connection timed out' : 'No route to host'}`)], f.ok);
  }
  if (cmd === 'ethtool') {
    ev('ethtool', 'ethtool-' + id);
    if (id === 'ana' && a.includes('-s')) { if (!/autoneg on/.test(raw)) return o([E('uso: ethtool -s eth0 autoneg on')], false); set((n) => { n.la.half = false; }, 't-autoneg'); return o([]); }
    const h = id === 'ana' && c.la.half, up = id !== 'ana' || c.la.up;
    return o([L('Settings for eth0:'), L('  Speed: ', [h ? '100Mb/s' : '1000Mb/s', h ? 'err' : 'ok']), L('  Duplex: ', [h ? 'Half' : 'Full', h ? 'err' : 'ok']), L('  Auto-negotiation: ', [h ? 'off' : 'on', h ? 'err' : 'ok']), L('  Link detected: ', [up ? 'yes' : 'no', up ? 'ok' : 'err']), ...(h || (id === 'ana' && c.la.loss) ? [M('  (ip -s link: 214 errores)')] : [])]);
  }
  if (cmd === 'systemctl' || cmd === 'ss' || cmd === 'journalctl') {
    if (id !== 'srv') return o([M('(eso, en el servidor web)')], false);
    ev('srv-look');
    if (cmd === 'ss') return o([L('State   Local Address:Port'), ...(c.web === 'stop' ? [M('(nadie escucha en el 443)')] : [L('LISTEN  0.0.0.0:443  nginx'), L('LISTEN  0.0.0.0:80   nginx')])]);
    if (cmd === 'journalctl') return o([c.web === 'slow' ? L(['notas: consulta a la base de datos: 3180 ms', 'err']) : c.web === 'e500' ? L(['notas: error: no puedo abrir la base de datos', 'err']) : M('(nada raro)')]);
    if (/^(start|restart)$/.test(a[0] ?? '')) { set((n) => { n.web = n.web === 'stop' || a[1] === 'notas' ? 'ok' : n.web; }, 't-web'); return o([]); }
    return o([c.web === 'stop' ? L('nginx.service: ', ['inactive (dead)', 'err']) : L('nginx.service: ', ['active (running)', 'ok']), ...(c.web === 'slow' || c.web === 'e500' ? [M('(mira también journalctl, y systemctl restart notas)')] : [])]);
  }
  if (cmd === 'iptables' || cmd === 'nft') {
    if (!isR(id)) return o([M('(sin reglas)')]);
    ev('fw-look', 'fw-' + id);
    if (/TCPMSS/.test(raw)) { if (id !== 'r2' && id !== 'r3') return o([E('El túnel no pasa por aquí.')], false); const v = Number(raw.match(/set-mss\s+(\d+)/)?.[1]) || (/clamp/.test(raw) ? c.l3.mtu - 40 : 0); if (!v) return o([E('falta --set-mss 1380 o --clamp-mss-to-pmtu')], false); set((n) => { n.mss = v; }, 't-mss'); return o([]); }
    if (a[0] === '-D' && a[1] === 'OUTPUT') { if (c.ptb[id]) return o([E('iptables: Bad rule (does a matching rule exist?)')], false); set((n) => { n.ptb[id] = true; }, 't-ptb'); return o([]); }
    if (a[0] === '-D' && id === 'r2') { if (!c.state) return o([E('iptables: Bad rule (does a matching rule exist?)')], false); set((n) => { n.state = false; }, 't-state'); return o([]); }
    if (a[0] === '-D' && id === 'r3') { if (!c.fw) return o([E('iptables: Bad rule (does a matching rule exist?)')], false); set((n) => { n.fw = false; }, 't-fw'); return o([]); }
    return o([L('-P FORWARD ACCEPT'), ...(id === 'r3' && c.fw ? [L(['-A FORWARD -p tcp --dport 443 -j DROP', 'err'])] : []), ...(id === 'r3' && !c.echo ? [L('-A FORWARD -p icmp --icmp-type echo-request -j DROP')] : []), ...(id === 'r2' && c.state ? [L('-A FORWARD -m conntrack --ctstate INVALID -j DROP')] : []), ...(id !== 'r1' && !c.ptb[id] ? [L(['-A OUTPUT -p icmp --icmp-type destination-unreachable -j DROP', 'err'])] : []), ...(c.mss && id !== 'r1' ? [L(`-t mangle -A FORWARD -p tcp --tcp-flags SYN,RST SYN -j TCPMSS --set-mss ${c.mss}`)] : [])]);
  }
  if (cmd === 'hostname') return o([L(termOf().host)]);
  return null;
}
export function termPre(line: string): RunResult | null {
  const raw = line.trim().replace(/^sudo\s+/, '');
  const [cmd = '', ...args] = raw.split(/\s+/);
  if (!cmd) return null;
  const o: O = (lines, ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
  if (cmd === 'help') return o(HELP.map(([a, c]) => L(['  ' + a.padEnd(36), 'key'], [c, 'mute'])));
  return exec(termOf().id, cmd, args, raw, o) ?? o([E(`${cmd}: orden no encontrada`), M('(escribe help)')], false);
}
export function termRan(r: RunResult) {
  if (r.cmd) ev('cmd-' + r.cmd);
}
