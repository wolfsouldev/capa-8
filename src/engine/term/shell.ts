// Intérprete de órdenes Linux simulado. Devuelve la salida en trozos con retardos para animarla.
import { SimNet, isIp, netOf, bcastOf, jitter, type Iface } from './net';
import { info, bitsOf, wildIp, prefixOf, kindOf, classOf, CLASS_PREFIX } from '../ipv4';

export type Seg = [string, string?];
export type Line = Seg[];
export interface Chunk {
  lines: Line[];
  /** milisegundos antes de mostrar este trozo */
  wait?: number;
}
export interface RunResult {
  cmd: string;
  args: string[];
  chunks: Chunk[];
  /** la orden terminó bien (código 0) */
  ok: boolean;
  clear?: boolean;
}

const L = (...segs: (string | Seg)[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s));
const plain = (t: string): Line => [[t]];
const err = (t: string): Line => [[t, 'err']];
const done = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0): RunResult => ({ cmd, args, chunks: [{ lines, wait }], ok });

export const COMMANDS = ['ip', 'ipcalc', 'ping', 'nslookup', 'dig', 'host', 'traceroute', 'tracepath', 'ethtool', 'curl', 'nc', 'ss', 'hostname', 'whoami', 'cat', 'clear', 'help', 'history', 'man', 'ifconfig', 'ipconfig', 'sudo', 'exit', 'echo', 'uname'];

const HELP: [string, string][] = [
  ['ip a', 'direcciones IP y estado de cada interfaz'],
  ['ip -br a', 'lo mismo, en una línea por interfaz'],
  ['ip link', 'solo el enlace: si la interfaz está UP y si hay cable'],
  ['ip route', 'tabla de rutas y puerta de enlace'],
  ['ip neigh', 'caché ARP: IP y MAC de los vecinos'],
  ['ipcalc <ip>/<prefijo>', 'red, broadcast y rango de hosts de una dirección'],
  ['sudo ip addr add <ip>/<p> dev eth0', 'pone una IP a la interfaz (del para quitarla)'],
  ['sudo ip route add default via <ip>', 'pone el gateway'],
  ['ping -c 4 <destino>', '¿responde ese equipo? (ICMP)'],
  ['traceroute <destino>', 'por qué routers pasa el camino'],
  ['nslookup <nombre>', 'pregunta al DNS qué IP tiene un nombre'],
  ['dig <nombre> [tipo]', 'lo mismo con más detalle (A, MX, NS, CNAME…)'],
  ['ethtool eth0', 'velocidad, dúplex y si hay enlace en el cable'],
  ['curl -I <url>', 'cabeceras de la respuesta de una web'],
  ['nc -zv <host> <puerto>', '¿está abierto ese puerto TCP?'],
  ['ss -tln', 'puertos que escucha este equipo'],
  ['cat /etc/resolv.conf', 'qué servidor DNS usa el equipo'],
  ['hostname -I', 'las IP de este equipo'],
  ['clear', 'limpia la pantalla (o Ctrl+L)'],
];

function flagsOf(iface: Iface) {
  if (iface.kind === 'loopback') return 'LOOPBACK,UP,LOWER_UP';
  const f = ['BROADCAST', 'MULTICAST'];
  if (iface.up) f.push('UP');
  if (iface.up && iface.carrier) f.push('LOWER_UP');
  return (iface.up && !iface.carrier ? 'NO-CARRIER,' : '') + f.join(',');
}
const stateOf = (i: Iface) => (i.kind === 'loopback' ? 'UNKNOWN' : i.up && i.carrier ? 'UP' : 'DOWN');
const stCls = (s: string) => (s === 'UP' ? 'ok' : s === 'DOWN' ? 'err' : 'mute');

function ifaces(net: SimNet): Iface[] {
  return [{ name: 'lo', kind: 'loopback', mac: '00:00:00:00:00:00', ip: '127.0.0.1', prefix: 8, up: true, carrier: true, mtu: 65536 }, net.i];
}

function ipAddr(net: SimNet, brief: boolean, only?: string, linkOnly = false): Line[] {
  const out: Line[] = [];
  const all = ifaces(net);
  const list = all.filter((x) => !only || x.name === only);
  if (only && !list.length) return [err(`Device "${only}" does not exist.`)];
  list.forEach((i) => {
    const k = all.indexOf(i);
    const st = stateOf(i);
    if (brief) {
      const pad = (s: string, n: number) => s + ' '.repeat(Math.max(1, n - s.length));
      out.push(L([pad(i.name, 16), 'key'], [pad(st, 14), stCls(st)], linkOnly ? [i.kind === 'loopback' ? '00:00:00:00:00:00' : i.mac, 'val'] : [i.ip ? `${i.ip}/${i.prefix}` : '', 'val']));
      return;
    }
    out.push(L(`${k + 1}: `, [i.name, 'key'], `: <${flagsOf(i)}> mtu ${i.mtu} qdisc ${i.kind === 'loopback' ? 'noqueue' : 'fq_codel'} state `, [st, stCls(st)], ' group default qlen 1000'));
    out.push(L(`    link/${i.kind === 'loopback' ? 'loopback' : 'ether'} `, [i.mac, 'val'], ` brd ${i.kind === 'loopback' ? '00:00:00:00:00:00' : 'ff:ff:ff:ff:ff:ff'}`));
    if (linkOnly) return;
    if (i.ip && (i.kind === 'loopback' || i.up)) {
      const scope = i.kind === 'loopback' ? 'host' : 'global';
      const brd = i.kind === 'loopback' ? '' : ` brd ${bcastOf(i.ip, i.prefix!)}`;
      out.push(L('    inet ', [`${i.ip}/${i.prefix}`, 'hl'], `${brd} scope ${scope}${i.dhcp ? ' dynamic' : ''} ${i.name}`));
      const lft = i.dhcp ? `${i.lft ?? 86211}sec` : 'forever';
      out.push(plain(`       valid_lft ${lft} preferred_lft ${lft}`));
    }
  });
  return out;
}

function ipRoute(net: SimNet): Line[] {
  const i = net.i;
  if (!i.up || !i.ip) return [];
  const out: Line[] = [];
  const dead = !i.carrier ? ' linkdown' : '';
  if (net.s.gw && net.local(net.s.gw)) out.push(L([`default`, 'key'], ' via ', [net.s.gw, 'hl'], ` dev ${i.name} proto ${i.dhcp ? 'dhcp' : 'static'} src ${i.ip} metric 100${dead}`));
  out.push(L([`${netOf(i.ip, i.prefix!)}/${i.prefix}`, 'key'], ` dev ${i.name} proto kernel scope link src ${i.ip} metric 100${dead}`));
  return out;
}

function ipNeigh(net: SimNet): Line[] {
  if (!net.linkOk()) return [];
  return net.s.lan
    .filter((p) => p.ip === net.s.gw || p.name === 'web')
    .map((p) => (p.up ? L([p.ip, 'key'], ` dev ${net.i.name} lladdr `, [p.mac || '00:00:00:00:00:00', 'val'], ' ', ['REACHABLE', 'ok']) : L([p.ip, 'key'], ` dev ${net.i.name} `, ['FAILED', 'err'])));
}

function parseCount(args: string[], def = 4) {
  const k = args.indexOf('-c');
  if (k >= 0) {
    const n = parseInt(args[k + 1], 10);
    args.splice(k, 2);
    return Number.isFinite(n) && n > 0 ? Math.min(n, 10) : def;
  }
  return def;
}

function ping(net: SimNet, args: string[]): RunResult {
  const a = [...args];
  const n = parseCount(a);
  const dst = a.find((x) => !x.startsWith('-'));
  if (!dst) return done('ping', args, [err('ping: usage error: Destination address required')], false);
  const lk = net.lookup(dst);
  if (!lk.ok) {
    const why = lk.why === 'NXDOMAIN' ? 'Name or service not known' : 'Temporary failure in name resolution';
    return done('ping', args, [err(`ping: ${dst}: ${why}`)], false, 300);
  }
  const ip = lk.ip;
  const isB = ip === '255.255.255.255' || (!!net.i.ip && net.i.prefix != null && net.i.prefix <= 30 && ip === bcastOf(net.i.ip, net.i.prefix));
  if (isB && !args.includes('-b')) return done('ping', args, [err('ping: Do you want to ping broadcast? Then -b. If not, check your local firewall rules')], false, 100);
  // Linux ignora por defecto los ping a broadcast (net.ipv4.icmp_echo_ignore_broadcasts = 1)
  const r: ReturnType<SimNet['ping']> = isB ? { ok: false, why: 'timeout' } : net.ping(ip);
  if (!r.ok && r.why === 'no-route') return done('ping', args, [err('ping: connect: Network is unreachable')], false, 120);
  const rnd = jitter(ip + n);
  const head: Chunk = { lines: [...(isB ? [L(['WARNING: pinging broadcast address', 'warn'])] : []), L('PING ', [dst, 'key'], ` (${ip}) 56(84) bytes of data.`)] };
  const chunks: Chunk[] = [head];
  const times: number[] = [];
  for (let k = 1; k <= n; k++) {
    if (r.ok && net.s.loss && k % Math.max(2, Math.round(1 / net.s.loss)) === 0) chunks.push({ wait: 1000, lines: [] });
    else if (r.ok) {
      const t = +(r.ms * (0.85 + rnd() * 0.35)).toFixed(r.ms < 2 ? 3 : 1);
      times.push(t);
      chunks.push({ wait: 600, lines: [L('64 bytes from ', [lk.name !== ip ? `${lk.name} (${ip})` : ip, 'val'], `: icmp_seq=${k} ttl=${r.ttl} time=`, [`${t} ms`, 'ok'])] });
    } else if (r.why === 'host-unreach') {
      chunks.push({ wait: k === 1 ? 2400 : 600, lines: [L(`From ${r.from} icmp_seq=${k} `, ['Destination Host Unreachable', 'err'])] });
    } else chunks.push({ wait: 900, lines: [] });
  }
  const got = times.length;
  const loss = Math.round(((n - got) / n) * 100);
  const st: Line[] = [plain(''), L([`--- ${dst} ping statistics ---`, 'mute'])];
  st.push(L(`${n} packets transmitted, ${got} received, ${!r.ok && r.why === 'host-unreach' ? `+${n} errors, ` : ''}`, [`${loss}% packet loss`, loss ? 'err' : 'ok'], `, time ${(n - 1) * 1001 + 3}ms`));
  if (got) {
    const mn = Math.min(...times), mx = Math.max(...times), av = times.reduce((x, y) => x + y, 0) / got;
    const md = Math.sqrt(times.reduce((x, y) => x + (y - av) ** 2, 0) / got);
    st.push(plain(`rtt min/avg/max/mdev = ${mn.toFixed(3)}/${av.toFixed(3)}/${mx.toFixed(3)}/${md.toFixed(3)} ms`));
  }
  chunks.push({ wait: 300, lines: st });
  return { cmd: 'ping', args, chunks, ok: got > 0 };
}

function nslookup(net: SimNet, args: string[]): RunResult {
  const [name, server] = args.filter((x) => !x.startsWith('-'));
  if (!name) return done('nslookup', args, [plain('Uso en el simulador: nslookup <nombre> [servidor]')], false);
  const r = net.resolve(name, 'A', server);
  if (!r.ok && (r.why === 'timeout' || r.why === 'no-server')) return done('nslookup', args, [err(';; connection timed out; no servers could be reached'), plain('')], false, 1600);
  const srv = r.server!;
  const lines: Line[] = [L('Server:\t\t', [srv, 'val']), plain(`Address:\t${srv}#53`), plain('')];
  if (!r.ok) {
    lines.push(err(`** server can't find ${name}: ${r.why}`));
    return done('nslookup', args, lines, false, 250);
  }
  const local = r.answers[0].name.endsWith('.lab');
  if (!local && !isIp(name)) lines.push(plain('Non-authoritative answer:'));
  for (const a of r.answers) lines.push(L('Name:\t', [a.name, 'key']), L('Address: ', [a.value, 'hl']));
  lines.push(plain(''));
  return done('nslookup', args, lines, true, 250);
}

function dig(net: SimNet, args: string[]): RunResult {
  const short = args.includes('+short');
  const rest = args.filter((x) => !x.startsWith('+'));
  const at = rest.find((x) => x.startsWith('@'));
  const words = rest.filter((x) => !x.startsWith('@') && !x.startsWith('-'));
  const TYPES = ['A', 'AAAA', 'MX', 'NS', 'CNAME', 'TXT', 'PTR', 'SOA'];
  let type = 'A';
  let name = '';
  for (const w of words) {
    if (TYPES.includes(w.toUpperCase())) type = w.toUpperCase();
    else name = w;
  }
  if (!name) return done('dig', args, [plain('Uso en el simulador: dig <nombre> [tipo] [+short] [@servidor]')], false);
  const r = net.resolve(name, type, at?.slice(1));
  if (!r.ok && (r.why === 'timeout' || r.why === 'no-server')) return done('dig', args, [err(';; communications error to ' + (r.server ?? '?') + '#53: timed out'), err(';; no servers could be reached')], false, 1800);
  if (short) return done('dig', args, r.ok ? r.answers.map((a) => L([a.value, 'hl'])) : [], r.ok, 200);
  const status = r.ok ? 'NOERROR' : r.why;
  const fq = name.replace(/\.?$/, '.');
  const ans = r.ok ? r.answers : [];
  const lines: Line[] = [
    plain(`; <<>> DiG 9.18.28 <<>> ${args.join(' ')}`),
    plain(';; global options: +cmd'),
    plain(';; Got answer:'),
    L(';; ->>HEADER<<- opcode: QUERY, status: ', [status, status === 'NOERROR' ? 'ok' : 'err'], `, id: ${4000 + (name.length * 97) % 5000}`),
    plain(`;; flags: qr rd ra; QUERY: 1, ANSWER: ${ans.length}, AUTHORITY: 0, ADDITIONAL: 1`),
    plain(''),
    L([';; QUESTION SECTION:', 'mute']),
    plain(`;${fq}\t\t\tIN\t${type}`),
    plain(''),
  ];
  if (ans.length) {
    lines.push(L([';; ANSWER SECTION:', 'mute']));
    for (const a of ans) lines.push(L([a.name.replace(/\.?$/, '.'), 'key'], `\t\t${a.ttl}\tIN\t${a.type}\t`, [a.value, 'hl']));
    lines.push(plain(''));
  }
  lines.push(plain(`;; Query time: ${r.ok && r.server?.startsWith('192.168') ? 2 : 24} msec`), L(';; SERVER: ', [`${r.server}#53(${r.server})`, 'val'], ' (UDP)'), plain(';; MSG SIZE  rcvd: ' + (40 + ans.length * 16)), plain(''));
  return done('dig', args, lines, r.ok, 250);
}

function host(net: SimNet, args: string[]): RunResult {
  const name = args.find((x) => !x.startsWith('-'));
  if (!name) return done('host', args, [plain('Uso: host <nombre>')], false);
  const r = net.resolve(name);
  if (!r.ok) return done('host', args, [err(r.why === 'timeout' ? ';; connection timed out; no servers could be reached' : `Host ${name} not found: 3(${r.why})`)], false, 300);
  return done('host', args, r.answers.map((a) => L([a.name, 'key'], ' has address ', [a.value, 'hl'])), true, 200);
}

function traceroute(net: SimNet, args: string[], cmd: string): RunResult {
  const dst = args.find((x) => !x.startsWith('-'));
  if (!dst) return done(cmd, args, [plain(`Uso: ${cmd} <destino>`)], false);
  const lk = net.lookup(dst);
  if (!lk.ok) return done(cmd, args, [err(`${dst}: Temporary failure in name resolution`), err(`Cannot handle "host" cmdline arg \`${dst}' on position 1 (argc 1)`)], false, 300);
  if (!net.linkOk()) return done(cmd, args, [err('connect: Network is unreachable')], false, 200);
  const hops = net.trace(lk.ip);
  const rnd = jitter(lk.ip);
  if (cmd === 'tracepath') {
    const tc: Chunk[] = [{ lines: [L(' 1?: [LOCALHOST]', '                      pmtu 1500')] }];
    hops.forEach((h, k) => {
      const n = `${String(k + 1).padStart(2, ' ')}:  `;
      if (h.ms == null) tc.push({ wait: 900, lines: [L(n, ['no reply', 'mute'])] });
      else {
        const name = h.name ?? h.ip;
        tc.push({ wait: 350, lines: [L(n, [name, 'key'], ' '.repeat(Math.max(1, 38 - name.length)), `${(h.ms * (0.9 + rnd() * 0.25)).toFixed(3)}ms`, k === hops.length - 1 ? ' reached' : '')] });
      }
    });
    tc.push({ lines: [plain(`     Resume: pmtu 1500 hops ${hops.length} back ${hops.length}`)] });
    const end = hops[hops.length - 1];
    return { cmd, args, chunks: tc, ok: !!end && end.ip === lk.ip };
  }
  const chunks: Chunk[] = [{ lines: [plain(`traceroute to ${dst} (${lk.ip}), 30 hops max, 60 byte packets`)] }];
  hops.forEach((h, k) => {
    const n = String(k + 1).padStart(2, ' ');
    if (h.ms == null) chunks.push({ wait: 900, lines: [L(`${n}  `, ['* * *', 'mute'])] });
    else {
      const t = () => (h.ms! * (0.9 + rnd() * 0.25)).toFixed(3) + ' ms';
      chunks.push({ wait: 350, lines: [L(`${n}  `, [h.name ?? h.ip, 'key'], ` (${h.ip})  ${t()}  ${t()}  ${t()}`)] });
    }
  });
  const last = hops[hops.length - 1];
  return { cmd, args, chunks, ok: !!last && last.ip === lk.ip };
}

function ethtool(net: SimNet, args: string[], sudo = false): RunResult {
  if (args[0] === '-s') {
    if (!sudo) return done('ethtool', args, [err('Cannot set new settings: Operation not permitted'), L(['Cambiar la tarjeta necesita permisos: empieza con ', 'mute'], ['sudo', 'key'])], false);
    return done('ethtool', args, [L(['(simulador) Ajustes aplicados. Compruébalo con ', 'mute'], ['ethtool ' + (args[1] ?? 'eth0'), 'key'])]);
  }
  if (args[0] === '-S') return done('ethtool', args, [plain(`NIC statistics:`), plain('     rx_packets: 184223'), plain('     tx_packets: 120418'), L('     rx_crc_errors: ', ['0', 'ok']), L('     tx_late_collisions: ', ['0', 'ok'])]);
  const dev = args.find((x) => !x.startsWith('-'));
  if (!dev) return done('ethtool', args, [plain('Uso: ethtool <interfaz>   (por ejemplo: ethtool eth0)')], false);
  const i = ifaces(net).find((x) => x.name === dev);
  if (!i) return done('ethtool', args, [err(`netlink error: no device matches name (offset 24)`), err('netlink error: No such device')], false);
  if (i.kind === 'loopback') return done('ethtool', args, [plain('Settings for lo:'), plain('\tLink detected: yes')]);
  const link = i.up && i.carrier;
  const fast = (i.maxSpeed ?? 1000) >= 1000;
  const lines: Line[] = [
    plain(`Settings for ${dev}:`),
    plain('\tSupported ports: [ TP ]'),
    plain('\tSupported link modes:   10baseT/Half 10baseT/Full'),
    plain('\t                        100baseT/Half 100baseT/Full'),
    plain('\t                        1000baseT/Full'),
    plain(`\tAdvertised auto-negotiation: ${i.autoneg ? 'Yes' : 'No'}`),
    L('\tSpeed: ', link ? [`${i.speed}Mb/s`, i.speed! < 1000 && fast ? 'warn' : 'hl'] : ['Unknown!', 'err']),
    L('\tDuplex: ', link ? [i.duplex!, i.duplex === 'Half' ? 'warn' : 'hl'] : ['Unknown! (255)', 'err']),
    plain('\tPort: Twisted Pair'),
    L('\tAuto-negotiation: ', [i.autoneg ? 'on' : 'off', i.autoneg ? '' : 'warn']),
    L('\tLink detected: ', [link ? 'yes' : 'no', link ? 'ok' : 'err']),
  ];
  return done('ethtool', args, lines, link, 150);
}

function parseUrl(u: string) {
  const m = /^(?:(https?):\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(u);
  if (!m) return null;
  const proto = m[1] || 'http';
  return { proto, host: m[2], port: m[3] ? +m[3] : proto === 'https' ? 443 : 80, path: m[4] || '/' };
}

function curl(net: SimNet, args: string[]): RunResult {
  const head = args.includes('-I') || args.includes('--head');
  const verbose = args.includes('-v');
  const url = args.find((x) => !x.startsWith('-'));
  if (!url) return done('curl', args, [plain('curl: try \'curl --help\' for more information')], false);
  const u = parseUrl(url);
  if (!u) return done('curl', args, [err(`curl: (3) URL rejected: Malformed input to a URL function`)], false);
  const lk = net.lookup(u.host);
  if (!lk.ok) return done('curl', args, [err(`curl: (6) Could not resolve host: ${u.host}`)], false, 400);
  const t = net.tcp(lk.ip, u.port);
  const pre: Line[] = verbose ? [L(['*   Trying ', 'mute'], [`${lk.ip}:${u.port}...`, 'mute'])] : [];
  if (t === 'refused') return done('curl', args, [...pre, err(`curl: (7) Failed to connect to ${u.host} port ${u.port} after 2 ms: Couldn't connect to server`)], false, 200);
  if (t === 'timeout') return done('curl', args, [...pre, err(`curl: (28) Failed to connect to ${u.host} port ${u.port} after 10002 ms: Timeout was reached`)], false, 2400);
  if (t !== 'open') return done('curl', args, [...pre, err(`curl: (7) Failed to connect to ${u.host} port ${u.port} after 3074 ms: Couldn't connect to server`)], false, 1200);
  const p = net.peer(lk.ip);
  const h = p?.ports?.[u.port]?.http;
  if (!h) return done('curl', args, [...pre, err(`curl: (52) Empty reply from server`)], false, 300);
  const hl: Line[] = [
    L([`HTTP/1.1 ${h.status} ${h.reason}`, h.status < 300 ? 'ok' : h.status < 400 ? 'warn' : 'err']),
    L(['Server: ', 'key'], h.server),
    L(['Content-Type: ', 'key'], 'text/html; charset=utf-8'),
    ...(h.status === 301 ? [L(['Location: ', 'key'], `https://${u.host}${u.path}`)] : []),
    L(['Content-Length: ', 'key'], String(h.status === 301 ? 162 : 1256)),
    plain(''),
  ];
  if (verbose) pre.push(L(['* Connected to ', 'mute'], [`${u.host} (${lk.ip}) port ${u.port}`, 'mute']), L(['> GET ', 'mute'], [`${u.path} HTTP/1.1`, 'mute']), L(['> Host: ', 'mute'], [u.host, 'mute']), plain(''));
  if (head) return done('curl', args, [...pre, ...hl], true, 300);
  const body = h.status === 301 ? [plain('<html><head><title>301 Moved Permanently</title></head>'), plain('<body><center><h1>301 Moved Permanently</h1></center></body></html>')] : [plain('<!doctype html>'), L('<title>', [h.title ?? 'Bienvenido', 'hl'], '</title>'), plain('<p>…</p>')];
  return done('curl', args, [...pre, ...(verbose ? hl.map((x) => [['< ', 'mute'] as Seg, ...x]) : []), ...body], true, 300);
}

function nc(net: SimNet, args: string[]): RunResult {
  const pos = args.filter((x) => !x.startsWith('-'));
  const [h, p] = pos;
  if (!h || !p) return done('nc', args, [plain('Uso en el simulador: nc -zv <host> <puerto>')], false);
  const port = parseInt(p, 10);
  const lk = net.lookup(h);
  if (!lk.ok) return done('nc', args, [err(`nc: getaddrinfo for host "${h}" port ${port}: Temporary failure in name resolution`)], false, 300);
  const t = net.tcp(lk.ip, port);
  const svc = net.peer(lk.ip)?.ports?.[port]?.svc ?? ({ 22: 'ssh', 53: 'domain', 80: 'http', 443: 'https' } as Record<number, string>)[port] ?? '*';
  if (t === 'open') return done('nc', args, [L(`Connection to ${h} (${lk.ip}) ${port} port [tcp/${svc}] `, ['succeeded!', 'ok'])], true, 200);
  if (t === 'refused') return done('nc', args, [err(`nc: connect to ${h} (${lk.ip}) port ${port} (tcp) failed: Connection refused`)], false, 200);
  if (t === 'timeout') return done('nc', args, [err(`nc: connect to ${h} (${lk.ip}) port ${port} (tcp) timed out: Operation now in progress`)], false, 2200);
  return done('nc', args, [err(`nc: connect to ${h} (${lk.ip}) port ${port} (tcp) failed: ${t === 'no-route' ? 'Network is unreachable' : 'No route to host'}`)], false, 900);
}

function ss(net: SimNet, args: string[]): RunResult {
  const f = args.join('');
  const udp = f.includes('u'), tcp = f.includes('t') || !udp;
  const proc = f.includes('p');
  const rows = (net.s.listen ?? []).filter((l) => (l.proto === 'tcp' && tcp) || (l.proto === 'udp' && udp));
  const pad = (s: string, n: number) => s + ' '.repeat(Math.max(1, n - s.length));
  const lines: Line[] = [L([pad('Netid', 7) + pad('State', 9) + pad('Recv-Q', 8) + pad('Send-Q', 8) + pad('Local Address:Port', 22) + 'Peer Address:Port' + (proc ? '  Process' : ''), 'mute'])];
  for (const r of rows) {
    lines.push(L(pad(r.proto, 7) + pad(r.proto === 'tcp' ? 'LISTEN' : 'UNCONN', 9) + pad('0', 8) + pad(r.proto === 'tcp' ? '4096' : '0', 8), [pad(`${r.addr}:${r.port}`, 22), 'hl'], pad('0.0.0.0:*', 17), proc ? [`  users:(("${r.proc}"))`, 'mute'] : ''));
  }
  return done('ss', args, lines);
}

function cat(net: SimNet, args: string[]): RunResult {
  const f = args[0];
  if (f === '/etc/resolv.conf') return done('cat', args, [L(['# Generado por NetworkManager', 'mute']), ...(net.s.search ? [plain(`search ${net.s.search}`)] : []), ...net.s.dns.map((d) => L('nameserver ', [d, 'hl']))]);
  if (f === '/etc/hosts') return done('cat', args, [plain('127.0.0.1\tlocalhost'), plain(`127.0.1.1\t${net.s.hostname}`), ...Object.entries(net.s.hosts ?? {}).map(([n, ip]) => plain(`${ip}\t${n}`))]);
  if (f === '/etc/hostname') return done('cat', args, [plain(net.s.hostname)]);
  return done('cat', args, [err(`cat: ${f ?? ''}: No such file or directory`)], false);
}

/** ipcalc al estilo del de Debian: red, máscara, comodín, rango y broadcast, con los bits */
function ipcalc(args: string[]): RunResult {
  const a = args.filter((x) => !x.startsWith('-'));
  if (!a.length) return done('ipcalc', args, [plain('Usage: ipcalc [options] <ADDRESS>[[/]<NETMASK>] [NETMASK]'), L(['Ejemplo: ', 'mute'], ['ipcalc 192.168.10.23/24', 'key'])], false);
  const [addr, m1] = a[0].split('/');
  const mtxt = m1 ?? a[1];
  if (!isIp(addr)) return done('ipcalc', args, [err(`INVALID ADDRESS: ${addr}`)], false);
  let p: number | null;
  if (mtxt === undefined) {
    const c = classOf(addr);
    p = c === 'A' || c === 'B' || c === 'C' ? CLASS_PREFIX[c] : 24;
  } else p = /^\d{1,2}$/.test(mtxt) ? +mtxt : prefixOf(mtxt);
  if (p == null || p > 32) return done('ipcalc', args, [err(`INVALID MASK1:   ${mtxt}`)], false);
  const I = info(addr, p);
  const bits = (ip: string): Seg[] => {
    const b = bitsOf(ip);
    let n = '';
    let h = '';
    b.forEach((v, i) => {
      const sep = i > 0 && i % 8 === 0 ? '.' : '';
      if (i < p!) n += sep + v;
      else h += (i === p ? (sep ? sep + ' ' : ' ') : sep) + v;
    });
    if (p === 0) h = h.replace(/^ /, '');
    return [[n, 'key'], [h, 'val']];
  };
  const nob = args.includes('-b') || args.includes('--nobinary');
  const row = (lab: string, val: string, ip: string | null, cls = 'hl'): Line => [[lab.padEnd(11, ' '), 'mute'], [nob ? val : val.padEnd(21, ' '), cls], ...(ip && !nob ? bits(ip) : [])];
  const k = kindOf(addr);
  const c = classOf(addr);
  const tag = k === 'privada' ? 'Private Internet' : k === 'loopback' ? 'Loopback' : k === 'apipa' ? 'Link-local' : k === 'multicast' ? 'Multicast' : '';
  const lines: Line[] = [
    row('Address:', addr, addr),
    row('Netmask:', `${I.mask} = ${p}`, I.mask),
    row('Wildcard:', wildIp(p), wildIp(p)),
    L(['=>', 'mute']),
    row('Network:', `${I.net}/${p}`, I.net),
  ];
  if (p <= 30) lines.push(row('HostMin:', I.first, I.first), row('HostMax:', I.last, I.last), row('Broadcast:', I.bcast, I.bcast));
  else if (p === 31) lines.push(row('HostMin:', I.first, I.first), row('HostMax:', I.last, I.last), L(['PtP Network', 'mute']));
  else lines.push(L(['Hostroute', 'mute']));
  lines.push(L(['Hosts/Net: ', 'mute'], [String(I.usable).padEnd(21, ' '), 'ok'], ['Class ' + c + (tag ? ', ' + tag : ''), 'mute']));
  return done('ipcalc', args, lines);
}

/** sudo ip addr add|del|flush y sudo ip route add|del|replace default; null si no es una de esas */
function ipChange(net: SimNet, args: string[], sudo: boolean): RunResult | null {
  const a = args.filter((x) => !['-4', '-c', '-color'].includes(x));
  const obj = a[0] ?? '';
  const verb = a[1] ?? '';
  const isAddr = ['a', 'addr', 'address'].includes(obj);
  const isRoute = ['r', 'ro', 'route'].includes(obj);
  if (!((isAddr && ['add', 'del', 'delete', 'flush', 'replace'].includes(verb)) || (isRoute && ['add', 'del', 'delete', 'replace'].includes(verb)))) return null;
  if (!sudo) return done('ip', args, [err('RTNETLINK answers: Operation not permitted'), L(['Pista: cambiar la configuración necesita permisos. Empieza con ', 'mute'], ['sudo', 'key'])], false);
  const dAt = a.indexOf('dev');
  const dev = dAt >= 0 ? a[dAt + 1] : undefined;
  if (isAddr) {
    if (dev && dev !== net.i.name) return done('ip', args, [err(`Cannot find device "${dev}"`)], false);
    if (verb === 'flush') {
      if (!dev) return done('ip', args, [err('Flush requires arguments.')], false);
      net.i.ip = undefined;
      net.i.prefix = undefined;
      return done('ip', args, []);
    }
    const spec = a[2];
    if (!spec || spec === 'dev') return done('ip', args, [err('Uso: sudo ip addr add 192.168.10.40/24 dev eth0')], false);
    if (!dev) return done('ip', args, [err('Not enough information: "dev" argument is required.')], false);
    const [ipS, pS] = spec.split('/');
    if (!isIp(ipS) || (pS !== undefined && !(/^\d{1,2}$/.test(pS) && +pS <= 32))) return done('ip', args, [err(`Error: any valid prefix is expected rather than "${spec}".`)], false);
    const p = pS === undefined ? 32 : +pS;
    if (verb === 'del' || verb === 'delete') {
      if (net.i.ip !== ipS || (pS !== undefined && net.i.prefix !== p)) return done('ip', args, [err('RTNETLINK answers: Cannot assign requested address')], false);
      net.i.ip = undefined;
      net.i.prefix = undefined;
      return done('ip', args, pS === undefined ? [plain('Warning: Executing wildcard deletion to stay compatible with old scripts.'), plain(`         Explicitly specify the prefix length (${ipS}/32) to avoid this warning.`)] : []);
    }
    if (verb === 'add' && net.i.ip === ipS) return done('ip', args, [err('RTNETLINK answers: File exists')], false);
    if (verb === 'add' && net.i.ip) return done('ip', args, [L(['En el simulador cada interfaz tiene una sola IP. Quita antes la que tiene: ', 'mute'], [`sudo ip addr del ${net.i.ip}/${net.i.prefix} dev ${net.i.name}`, 'key'])], false);
    net.i.ip = ipS;
    net.i.prefix = p;
    net.i.dhcp = false;
    return done('ip', args, []);
  }
  const target = a[2];
  if (target !== 'default' && target !== '0.0.0.0/0') return done('ip', args, [L(['En este simulador solo se puede cambiar la ruta por defecto: ', 'mute'], ['sudo ip route add default via <gateway>', 'key'])], false);
  if (verb === 'del' || verb === 'delete') {
    if (!net.s.gw) return done('ip', args, [err('RTNETLINK answers: No such process')], false);
    net.s.gw = undefined;
    return done('ip', args, []);
  }
  const vAt = a.indexOf('via');
  const via = vAt >= 0 ? a[vAt + 1] : undefined;
  if (!via || !isIp(via)) return done('ip', args, [err(`Error: inet address is expected rather than "${via ?? ''}".`)], false);
  if (!net.i.ip || !net.local(via)) return done('ip', args, [err('Error: Nexthop has invalid gateway.')], false);
  if (verb === 'add' && net.s.gw) return done('ip', args, [err('RTNETLINK answers: File exists')], false);
  net.s.gw = via;
  return done('ip', args, []);
}

function ipCmd(net: SimNet, args: string[]): RunResult {
  const a = [...args];
  let brief = false;
  while (a[0]?.startsWith('-')) {
    if (a[0] === '-br' || a[0] === '-brief') brief = true;
    else if (a[0] !== '-4' && a[0] !== '-c' && a[0] !== '-color') return done('ip', args, [err(`Option "${a[0]}" is unknown, try "ip -help".`)], false);
    a.shift();
  }
  const obj = a[0] ?? '';
  const rest = a.slice(1);
  const dev = rest[0] === 'show' && rest[1] ? (rest[1] === 'dev' ? rest[2] : rest[1]) : rest[0] === 'dev' ? rest[1] : undefined;
  if (['a', 'addr', 'address'].includes(obj)) return done('ip', args, ipAddr(net, brief, dev));
  if (['l', 'link'].includes(obj)) {
    if (rest[0] === 'set') {
      const d = rest[1];
      const st = rest[2];
      if (d !== net.i.name || !['up', 'down'].includes(st)) return done('ip', args, [err('Uso en el simulador: ip link set eth0 up|down')], false);
      return done('ip', args, [err('RTNETLINK answers: Operation not permitted'), L(['Pista: cambiar una interfaz necesita permisos. Prueba con ', 'mute'], ['sudo ip link set ' + d + ' ' + st, 'key'])], false);
    }
    return done('ip', args, ipAddr(net, brief, dev, true));
  }
  if (['r', 'ro', 'route'].includes(obj)) return done('ip', args, ipRoute(net));
  if (['n', 'neigh', 'neighbor', 'neighbour'].includes(obj)) return done('ip', args, ipNeigh(net));
  if (!obj) return done('ip', args, [plain('Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }'), plain('where  OBJECT := { address | link | route | neigh | ... }'), L(['Prueba: ', 'mute'], ['ip a', 'key'], [', ', 'mute'], ['ip route', 'key'], [' o ', 'mute'], ['ip neigh', 'key'])], false);
  return done('ip', args, [err(`Object "${obj}" is unknown, try "ip help".`)], false);
}

/** Ejecuta una línea. `history` es la lista de órdenes previas (para la orden history). */
export function exec(lineIn: string, net: SimNet, history: string[] = []): RunResult {
  const line = lineIn.trim();
  const words = line.match(/"[^"]*"|'[^']*'|\S+/g)?.map((w) => w.replace(/^["']|["']$/g, '')) ?? [];
  let [cmd, ...args] = words;
  if (!cmd) return { cmd: '', args: [], chunks: [], ok: true };
  let sudo = false;
  if (cmd === 'sudo') {
    sudo = true;
    [cmd, ...args] = args;
    if (!cmd) return done('sudo', [], [plain('usage: sudo <orden>')], false);
  }
  switch (cmd) {
    case 'help':
      return done('help', args, [L(['Órdenes que entiende este simulador:', 'mute']), ...HELP.map(([c, d]) => L(['  ' + c.padEnd(24, ' '), 'key'], d)), L(['Usa ↑ y ↓ para el historial y Tab para completar.', 'mute'])]);
    case 'clear':
      return { cmd, args, chunks: [], ok: true, clear: true };
    case 'history':
      return done(cmd, args, history.map((h, k) => plain(`${String(k + 1).padStart(5, ' ')}  ${h}`)));
    case 'ipcalc':
      return ipcalc(args);
    case 'ip': {
      const ch = ipChange(net, args, sudo);
      if (ch) return ch;
      if (sudo && args[0] === 'link' && args[1] === 'set') {
        const [, , d, st] = args;
        if (d !== net.i.name || !['up', 'down'].includes(st)) return done('ip', args, [err('Uso en el simulador: sudo ip link set eth0 up|down')], false);
        net.i.up = st === 'up';
        return done('ip', args, []);
      }
      return ipCmd(net, args);
    }
    case 'ping':
      return ping(net, args);
    case 'nslookup':
      return nslookup(net, args);
    case 'dig':
      return dig(net, args);
    case 'host':
      return host(net, args);
    case 'traceroute':
    case 'tracepath':
      return traceroute(net, args, cmd);
    case 'ethtool':
      return ethtool(net, args, sudo);
    case 'curl':
      return curl(net, args);
    case 'nc':
    case 'netcat':
      return nc(net, args);
    case 'ss':
      return ss(net, args);
    case 'cat':
      return cat(net, args);
    case 'hostname':
      return done(cmd, args, [args.includes('-I') ? plain((net.i.up && net.i.ip ? net.i.ip + ' ' : '') + '') : plain(net.s.hostname)]);
    case 'whoami':
      return done(cmd, args, [plain(sudo ? 'root' : net.s.user)]);
    case 'uname':
      return done(cmd, args, [plain(args.includes('-a') ? `Linux ${net.s.hostname} 6.8.0-49-generic #49-Ubuntu SMP x86_64 GNU/Linux` : 'Linux')]);
    case 'echo':
      return done(cmd, args, [plain(args.join(' '))]);
    case 'man':
      return done(cmd, args, [L(['Este simulador no trae páginas man. Mira la guía en ', 'mute'], [`/comandos/${args[0] ?? ''}`, 'key'])]);
    case 'ifconfig':
      return done(cmd, args, [err('Command \'ifconfig\' not found, but can be installed with:'), plain('sudo apt install net-tools'), L(['Hoy se usa ', 'mute'], ['ip a', 'key'], [' en su lugar.', 'mute'])], false);
    case 'ipconfig':
      return done(cmd, args, [err('ipconfig: orden no encontrada'), L(['ipconfig es de Windows. En Linux usa ', 'mute'], ['ip a', 'key'], [' (direcciones) o ', 'mute'], ['ip route', 'key'], [' (gateway).', 'mute'])], false);
    case 'exit':
      return done(cmd, args, [L(['No hay a dónde salir: esto es un simulador.', 'mute'])]);
    default:
      return done(cmd, args, [err(`${cmd}: orden no encontrada`), L(['Escribe ', 'mute'], ['help', 'key'], [' para ver las órdenes disponibles.', 'mute'])], false);
  }
}

/** Autocompleta la palabra actual con órdenes conocidas. */
export function complete(line: string): string {
  const parts = line.split(' ');
  const lcp = (a: string[]) => a.reduce((p, w) => { let k = 0; while (k < p.length && p[k] === w[k]) k++; return p.slice(0, k); });
  if (parts.length === 1) {
    const hits = COMMANDS.filter((c) => c.startsWith(parts[0]));
    return hits.length === 1 ? hits[0] + ' ' : hits.length ? lcp(hits) : line;
  }
  const subs: Record<string, string[]> = { ip: ['addr', 'link', 'route', 'neigh'], cat: ['/etc/resolv.conf', '/etc/hosts'], ethtool: ['eth0'] };
  const s = subs[parts[0]];
  if (s && parts.length === 2) {
    const hits = s.filter((x) => x.startsWith(parts[1]));
    if (hits.length === 1) return parts[0] + ' ' + hits[0] + ' ';
  }
  return line;
}
