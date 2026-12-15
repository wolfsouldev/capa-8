// Motor del módulo 6 (ARP y ping). TS puro, sin Svelte: testeable.
// Simula lo que pasa en una LAN cuando un equipo hace ping: la caché ARP, la petición en broadcast,
// la respuesta, el echo request/reply con su TTL y las tramas que vería Wireshark en el switch.
import { isIp, sameNet } from './term/net';

export type Os = 'linux' | 'windows' | 'net';
/** TTL con el que cada sistema manda sus paquetes */
export const TTL0: Record<Os, number> = { linux: 64, windows: 128, net: 255 };
export const OS_NAME: Record<Os, string> = { linux: 'Linux', windows: 'Windows', net: 'Equipo de red' };
export type Kind = 'pc' | 'server' | 'printer' | 'router';

export interface AHost {
  id: string;
  name: string;
  kind: Kind;
  ip: string;
  prefix: number;
  mac: string;
  gw: string;
  os: Os;
  /** encendido y con el cable puesto */
  on: boolean;
  /** contesta al ping (su firewall deja pasar ICMP) */
  icmp: boolean;
  /** IP que este equipo suplanta: contesta a las peticiones ARP por ella (ataque) */
  spoof?: string;
  x: number;
  y: number;
}
export type NState = 'REACHABLE' | 'STALE' | 'FAILED' | 'PERMANENT';
export interface NEntry {
  ip: string;
  mac: string;
  st: NState;
  /** cuándo se confirmó (ms) */
  t: number;
}
export type Caches = Record<string, NEntry[]>;
export interface Hop {
  ip: string;
  name?: string;
}
export interface WanHost {
  ip: string;
  name: string;
  os: Os;
  icmp?: boolean;
}
export interface AScene {
  hosts: AHost[];
  cache: Caches;
  internet: boolean;
  /** routers de Internet que hay después del gateway */
  hops: Hop[];
  wan: WanHost[];
}

export const BCAST = 'ff:ff:ff:ff:ff:ff';
export const ZERO = '00:00:00:00:00:00';
/** una entrada REACHABLE pasa a STALE si no se confirma en este tiempo (Linux: unos 30 s) */
export const REACHABLE_MS = 30000;
/** identificador ICMP de las órdenes ping (como el PID del proceso) */
export const PING_ID = 0x2a1f;

export interface Frame {
  src: string;
  dst: string;
  arp?: { op: 1 | 2; sha: string; spa: string; tha: string; tpa: string };
  ip?: { src: string; dst: string; ttl: number; id: number };
  icmp?: { type: 0 | 8 | 11; code: number; id: number; seq: number; orig?: { src: string; dst: string; ttl: number; id: number } };
}

export type Say = { t: string; k: 'ok' | 'no' | 'ask' | 'warn' | 'bad' };
export type Mark = 'in' | 'ok' | 'bad' | 'warn';
export interface Move {
  path: string[];
  k: 'req' | 'rep' | 'echo' | 'pong' | 'err';
  label: string;
}
export interface Beat {
  t: string;
  moves?: Move[];
  say?: Record<string, Say>;
  mark?: Record<string, Mark>;
  frames?: Frame[];
  learn?: { who: string; e: NEntry }[];
}
export interface Echo {
  seq: number;
  ok: boolean;
  why?: 'unreach' | 'timeout' | 'ttl';
  from?: string;
  ttl?: number;
  ms?: number;
}
export type PingRes = 'ok' | 'self' | 'no-route' | 'unreach' | 'timeout' | 'ttl' | 'down';
export interface PingOut {
  res: PingRes;
  beats: Beat[];
  frames: Frame[];
  echoes: Echo[];
  cache: Caches;
  /** contestaron al ARP varios equipos con MAC distinta */
  dup: boolean;
  /** el paquete pasó por un equipo que suplanta al destino */
  mitm?: string;
  /** equipo que contestó al ping */
  replier?: string;
  remote: boolean;
}

// ---------- caché ARP ----------
export const stateOf = (e: NEntry, now = Date.now()): NState => (e.st === 'REACHABLE' && now - e.t > REACHABLE_MS ? 'STALE' : e.st);
const clone = (c: Caches): Caches => JSON.parse(JSON.stringify(c ?? {}));
const findE = (C: Caches, who: string, ip: string) => (C[who] ?? []).find((e) => e.ip === ip);
/** apunta una entrada; las estáticas (PERMANENT) no se tocan */
export function learn(C: Caches, who: string, ip: string, mac: string, st: NState, now: number): NEntry | null {
  const L = (C[who] ??= []);
  const e = L.find((x) => x.ip === ip);
  if (e?.st === 'PERMANENT' && st !== 'PERMANENT') return null;
  if (e) {
    e.mac = mac;
    e.st = st;
    e.t = now;
    return { ...e };
  }
  const n = { ip, mac, st, t: now };
  L.push(n);
  return { ...n };
}
/** IP de la caché que comparten la misma MAC (señal de suplantación) */
export function sharedMacs(L: NEntry[]): string[] {
  const by: Record<string, string[]> = {};
  for (const e of L) if (e.mac && e.st !== 'FAILED') (by[e.mac] ??= []).push(e.ip);
  return Object.values(by).filter((v) => v.length > 1).flat();
}

const short = (ip: string) => '.' + ip.split('.')[3];
const names = (hs: AHost[]) => hs.map((h) => `<b>${h.name}</b>`).join(' y ');
