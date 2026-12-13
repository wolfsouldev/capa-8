// Intérprete de órdenes Linux simulado. Devuelve la salida en trozos con retardos para animarla.
import { SimNet, netOf, bcastOf, type Iface } from './net';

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

export const COMMANDS = ['ip', 'hostname', 'whoami', 'clear', 'help', 'history', 'man', 'ifconfig', 'ipconfig', 'sudo', 'exit', 'echo', 'uname'];

const HELP: [string, string][] = [
  ['ip a', 'direcciones IP y estado de cada interfaz'],
  ['ip -br a', 'lo mismo, en una línea por interfaz'],
  ['ip link', 'solo el enlace: si la interfaz está UP y si hay cable'],
  ['ip route', 'tabla de rutas y puerta de enlace'],
  ['ip neigh', 'caché ARP: IP y MAC de los vecinos'],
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
      out.push(plain(`       valid_lft ${i.dhcp ? '86211sec' : 'forever'} preferred_lft ${i.dhcp ? '86211sec' : 'forever'}`));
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
    case 'ip': {
      if (sudo && args[0] === 'link' && args[1] === 'set') {
        const [, , d, st] = args;
        if (d !== net.i.name || !['up', 'down'].includes(st)) return done('ip', args, [err('Uso en el simulador: sudo ip link set eth0 up|down')], false);
        net.i.up = st === 'up';
        return done('ip', args, []);
      }
      return ipCmd(net, args);
    }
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
