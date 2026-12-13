// Intérprete de órdenes Linux simulado. Devuelve la salida en trozos con retardos para animarla.
import { SimNet } from './net';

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

export const COMMANDS = ['hostname', 'whoami', 'clear', 'help', 'history', 'man', 'ifconfig', 'ipconfig', 'sudo', 'exit', 'echo', 'uname'];

const HELP: [string, string][] = [
  ['hostname -I', 'las IP de este equipo'],
  ['clear', 'limpia la pantalla (o Ctrl+L)'],
];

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
