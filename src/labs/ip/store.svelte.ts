// Estado del laboratorio de IPv4 (módulo 5): la calculadora de bits, la red del aula y el terminal de cada equipo.
import { SvelteSet } from 'svelte/reactivity';
import { SimNet, type NetSpec, type RouteRes } from '../../engine/term/net';
import type { RunResult } from '../../engine/term/shell';
import { pingSim, bitsOf, fromBits, netOf, isIp, catOf, samePair, type IpHost, type IpScene, type HostKind, type Look, type Mark, type PingRes, type WanHost } from '../../engine/ipv4';

export interface MapHost extends IpHost {
  x: number;
  y: number;
  mac: string;
}
export type Drill = { k: 'bin'; targets: number[] } | { k: 'cls'; items: string[] } | { k: 'same'; pairs: [string, string][] } | null;
export interface IpS {
  v: 1;
  hosts: MapHost[];
  internet: boolean;
  /** qué se puede cambiar en la ficha: nada, IP y máscara, o también el gateway */
  edit: 'none' | 'ip' | 'all';
  calc: { ip: string; prefix: number };
  drill: Drill;
  /** respuestas de los ejercicios (clasificar, misma red) */
  ans: Record<string, string | null>;
  /** equipo cuyo terminal se ve */
  term: string;
}
export interface Ping {
  id: number;
  src: string;
  dst: string;
  res: PingRes;
  to?: string;
  via: boolean;
  dup: boolean;
}

export const WAN: WanHost[] = [{ ip: '203.0.113.10', name: 'web.example.com' }];
export const SW = { x: 500, y: 330 };
export const INET = { x: 830, y: 92 };
/** posiciones por defecto de los equipos alrededor del switch */
export const SLOTS: [number, number][] = [
  [165, 250],
  [835, 250],
  [165, 430],
  [835, 430],
  [370, 505],
  [630, 505],
];

export function blank(): IpS {
  return { v: 1, hosts: [], internet: false, edit: 'all', calc: { ip: '192.168.10.23', prefix: 24 }, drill: null, ans: {}, term: '' };
}

type HT = [HostKind, string, string, number?, string?];
/** escenario: equipos [tipo, nombre, IP, prefijo, gateway]. Si hay router, va arriba y conectado a Internet. */
export function scene(hosts: HT[], o: Partial<IpS> = {}): IpS {
  let k = 0;
  const hs: MapHost[] = hosts.map(([kind, name, ip, prefix = 24, gw = ''], i) => {
    const [x, y] = kind === 'router' ? [500, 150] : SLOTS[k++ % SLOTS.length];
    return { id: name.toLowerCase().replace(/\s+/g, '-'), name, kind, ip, prefix, gw, x, y, mac: `52:54:00:5a:${(16 + i).toString(16)}:${(160 + i * 7).toString(16)}` };
  });
  const s: IpS = { ...blank(), hosts: hs, internet: hs.some((h) => h.kind === 'router'), term: hs.find((h) => h.kind !== 'router')?.id ?? '', ...o };
  return s;
}

export const IP = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  /** bit por el que va el cálculo: -1 sin calcular, 32 terminado */
  andAt: -1,
  /** la tercera fila muestra la red (AND) o el broadcast */
  row: 'red' as 'red' | 'bcast',
  calcs: [] as { id: number; ip: string; prefix: number }[],
  hist: [] as Ping[],
  look: null as Look | null,
  cap: '',
  capN: 'i',
  mark: {} as Record<string, Mark>,
  /** ejercicio de binario: objetivo actual, byte que va formando y los que ya hizo */
  binAt: 0,
  byte: 0,
  binDone: [] as number[],
  clsRes: null as Record<string, boolean> | null,
  sameRes: null as Record<string, boolean> | null,
});
export const iev = new SvelteSet<string>();

export const host = (id: string) => IP.S.hosts.find((h) => h.id === id);
export const byIp = (ip: string) => IP.S.hosts.find((h) => h.ip === ip);
export const sceneOf = (S: IpS = IP.S): IpScene => ({ hosts: S.hosts, internet: S.internet, wan: WAN });
export const endHosts = () => IP.S.hosts.filter((h) => h.kind !== 'router');
export const router = () => IP.S.hosts.find((h) => h.kind === 'router');

// ---------- calculadora ----------
export function setCalc(ip: string, prefix = IP.S.calc.prefix) {
  IP.S.calc = { ip, prefix };
  IP.andAt = -1;
}
export function flipBit(i: number) {
  if (IP.busy) return;
  const b = bitsOf(IP.S.calc.ip);
  b[i] = b[i] ? 0 : 1;
  setCalc(fromBits(b));
  iev.add('bit');
  const q = Math.floor(i / 8);
  iev.add(`oct-${q}-${IP.S.calc.ip.split('.')[q]}`);
}
export function setOct(q: number, v: number) {
  if (IP.busy || !Number.isFinite(v)) return;
  const o = IP.S.calc.ip.split('.');
  o[q] = String(Math.max(0, Math.min(255, Math.round(v))));
  setCalc(o.join('.'));
  iev.add('typed');
  iev.add(`oct-${q}-${o[q]}`);
}
export function setPrefix(p: number) {
  if (IP.busy) return;
  p = Math.max(1, Math.min(32, p));
  setCalc(IP.S.calc.ip, p);
  iev.add('pfx-' + p);
}

// ---------- ejercicios ----------
export function flipByte(j: number) {
  const d = IP.S.drill;
  if (!d || d.k !== 'bin' || IP.binAt >= d.targets.length) return;
  IP.byte ^= 128 >> j;
  const t = d.targets[IP.binAt];
  if (IP.byte === t) {
    IP.binDone = [...IP.binDone, t];
    iev.add('bin-ok-' + t);
    const at = IP.binAt;
    setTimeout(() => {
      if (IP.binAt !== at) return;
      IP.binAt++;
      IP.byte = 0;
      if (IP.binAt >= d.targets.length) iev.add('bin-all');
    }, 650);
  }
}
export function checkCls() {
  const d = IP.S.drill;
  if (!d || d.k !== 'cls') return;
  IP.clsRes = Object.fromEntries(d.items.map((it) => [it, IP.S.ans[it] === catOf(it).cat]));
  iev.add('cls-try');
  if (Object.values(IP.clsRes).every(Boolean)) iev.add('cls-ok');
}
export function checkSame() {
  const d = IP.S.drill;
  if (!d || d.k !== 'same') return;
  IP.sameRes = Object.fromEntries(d.pairs.map(([a, b], i) => [String(i), IP.S.ans['same' + i] === (samePair(a, b) ? 'si' : 'no')]));
  iev.add('same-try');
  if (Object.values(IP.sameRes).every(Boolean)) iev.add('same-ok');
}

// ---------- red del aula ----------
const PAL = ['l3', 'l4', 'l7', 'l1', 'l8'];
/** color de cada red (red/prefijo → clase), en orden de aparición */
export function netColors(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const h of IP.S.hosts) {
    if (!isIp(h.ip)) continue;
    const k = `${netOf(h.ip, h.prefix)}/${h.prefix}`;
    if (!(k in out)) out[k] = PAL[Object.keys(out).length % PAL.length];
  }
  return out;
}
export const netKey = (h: IpHost) => (isIp(h.ip) ? `${netOf(h.ip, h.prefix)}/${h.prefix}` : '');

// ---------- terminal del equipo ----------
let lastNet: SimNet | null = null;
function toRoute(h: MapHost, ip: string): RouteRes {
  const o = pingSim(sceneOf(), h.id, ip);
  if (o.res === 'ok' || o.res === 'self') return { ok: true, ttl: o.ttl, ms: o.to === 'inet' ? 24 : o.via ? 1.4 : 0.5 };
  if (o.res === 'host-unreach') return { ok: false, why: 'host-unreach', from: h.ip };
  if (o.res === 'no-reply' || o.res === 'bcast') return { ok: false, why: 'timeout' };
  return { ok: false, why: 'no-route' };
}
export function termNet(): SimNet {
  const h = host(IP.S.term) ?? endHosts()[0];
  const spec: NetSpec = {
    hostname: (h?.name ?? 'pc').toLowerCase().replace(/\s+/g, '-'),
    user: 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: h?.mac ?? '52:54:00:00:00:01', ip: h?.ip || undefined, prefix: h?.ip ? h.prefix : undefined, up: true, carrier: true, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true },
    gw: h?.gw || undefined,
    dns: [],
    lan: [],
    internet: IP.S.internet,
    wan: [],
    zone: {},
    hosts: Object.fromEntries(IP.S.hosts.filter((x) => isIp(x.ip) && x.id !== h?.id).map((x) => [x.name.toLowerCase().replace(/\s+/g, '-'), x.ip])),
    reach: (ip) => (h ? toRoute(h, ip) : { ok: false, why: 'no-route' }),
  };
  lastNet = new SimNet(spec);
  return lastNet;
}
/** después de cada orden: copia al equipo lo que haya cambiado y apunta lo que se hizo */
export function termRan(r: RunResult) {
  if (!r.cmd) return;
  const h = host(IP.S.term);
  if (h && lastNet) {
    h.ip = lastNet.i.ip ?? '';
    if (lastNet.i.prefix != null) h.prefix = lastNet.i.prefix;
    h.gw = lastNet.s.gw ?? '';
  }
  iev.add('cmd-' + r.cmd);
  const a = r.args.join(' ');
  if (r.cmd === 'ip') {
    const change = /\b(add|del|delete|flush|replace)\b/.test(a);
    if (/^(-\S+\s+)*(a|addr|address)\b/.test(a) && !change) iev.add('ip-a');
    if (/^(-\S+\s+)*(r|ro|route)\b/.test(a) && !change) iev.add('ip-route');
    if (r.ok && /\b(a|addr|address) (add|replace)\b/.test(a)) iev.add('ip-add');
    if (r.ok && /\b(a|addr|address) (del|delete|flush)\b/.test(a)) iev.add('ip-del');
    if (r.ok && /\b(r|ro|route) (add|replace)\b/.test(a)) iev.add('gw-add');
  }
  if (r.cmd === 'ipcalc' && r.ok) iev.add('ipcalc');
  if (r.cmd === 'ping') {
    iev.add(r.ok ? 'ping-ok' : 'ping-bad');
    if (r.ok && WAN.some((w) => r.args.includes(w.ip))) iev.add('ping-wan-ok');
    if (r.ok && h?.gw && r.args.includes(h.gw)) iev.add('ping-gw-ok');
  }
}
