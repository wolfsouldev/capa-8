// Red simulada que ve un equipo Linux desde su terminal. TS puro (sin Svelte), testeable.
// Las direcciones «de Internet» usan rangos de documentación (RFC 5737) y dominios .lab o example.com.

export interface Iface {
  name: string;
  kind: 'loopback' | 'ether' | 'wifi';
  mac: string;
  ip?: string;
  prefix?: number;
  /** encendida por el sistema (ip link set up) */
  up: boolean;
  /** hay señal en el cable / asociado al AP */
  carrier: boolean;
  mtu: number;
  speed?: number;
  duplex?: 'Full' | 'Half';
  autoneg?: boolean;
  /** el cable o la tarjeta solo dan 100 Mbps (pares dañados, Cat5…) */
  maxSpeed?: number;
  dhcp?: boolean;
}
export interface Peer {
  ip: string;
  name?: string;
  mac?: string;
  up: boolean;
  /** puertos TCP abiertos y lo que responden por HTTP */
  ports?: Record<number, { svc: string; http?: { status: number; reason: string; server: string; title?: string } }>;
  /** puertos filtrados por un firewall: no contestan (timeout) */
  filtered?: number[];
  /** este equipo no contesta a ping */
  noIcmp?: boolean;
  /** es un servidor DNS que responde */
  dns?: boolean;
}
export interface NetSpec {
  hostname: string;
  user: string;
  iface: Iface;
  gw?: string;
  dns: string[];
  search?: string;
  /** equipos de la red local */
  lan: Peer[];
  /** el router tiene salida a Internet */
  internet: boolean;
  /** equipos de Internet */
  wan: Peer[];
  /** registros DNS conocidos: nombre → IP (o lista) */
  zone: Record<string, string | string[]>;
  /** registros extra para dig: MX, NS, CNAME, TXT, AAAA */
  extra?: Record<string, { type: string; value: string }[]>;
  /** el DNS responde SERVFAIL a todo */
  dnsBroken?: boolean;
  /** saltos intermedios hacia Internet (para traceroute) */
  hops?: { ip: string; name?: string; ms: number; hidden?: boolean }[];
  /** puertos en escucha en este equipo (para ss) */
  listen?: { proto: 'tcp' | 'udp'; addr: string; port: number; proc: string }[];
  /** /etc/hosts extra */
  hosts?: Record<string, string>;
  lanMs?: number;
  wanMs?: number;
  /** fracción de paquetes que se pierden en el enlace local (dúplex mal negociado, cable dañado) */
  loss?: number;
}
export type RouteRes = { ok: true; ttl: number; ms: number; peer?: Peer } | { ok: false; why: 'down' | 'no-route' | 'host-unreach' | 'timeout'; from?: string };

// ---------- utilidades IPv4 ----------
export const ip2n = (ip: string) => ip.split('.').reduce((a, b) => (a << 8) + (+b & 255), 0) >>> 0;
export const n2ip = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
export const isIp = (s: string) => /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(s) && s.split('.').every((x) => +x <= 255);
export const maskOf = (p: number) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);
export const netOf = (ip: string, p: number) => n2ip((ip2n(ip) & maskOf(p)) >>> 0);
export const bcastOf = (ip: string, p: number) => n2ip((ip2n(ip) | (~maskOf(p) >>> 0)) >>> 0);
export const sameNet = (a: string, b: string, p: number) => (ip2n(a) & maskOf(p)) === (ip2n(b) & maskOf(p));

/** Pequeño generador pseudoaleatorio determinista para que las latencias parezcan reales sin cambiar en cada test. */
export function jitter(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
