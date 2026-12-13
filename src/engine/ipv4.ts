// IPv4: bits, máscaras, tipos de dirección y la decisión «¿está en mi red?». TS puro, testeable.
import { ip2n, n2ip, isIp, maskOf, netOf, bcastOf, sameNet } from './term/net';

export { ip2n, n2ip, isIp, maskOf, netOf, bcastOf, sameNet };

/** valor de cada bit dentro de un octeto, de izquierda a derecha */
export const PLACE = [128, 64, 32, 16, 8, 4, 2, 1];
/** únicos valores posibles de un octeto de máscara */
export const MASK_OCT = [0, 128, 192, 224, 240, 248, 252, 254, 255];

export const bin8 = (n: number) => (n & 255).toString(2).padStart(8, '0');
export const binIp = (ip: string) => ip.split('.').map((x) => bin8(+x)).join('.');
export const bitsOf = (ip: string) => ip.split('.').flatMap((x) => bin8(+x).split('').map(Number));
export const fromBits = (b: number[]) => [0, 1, 2, 3].map((k) => b.slice(k * 8, k * 8 + 8).reduce((a, v) => a * 2 + v, 0)).join('.');
export const maskIp = (p: number) => n2ip(maskOf(p));
export const wildIp = (p: number) => n2ip(~maskOf(p) >>> 0);

/** máscara en decimal → prefijo; null si los unos no van seguidos */
export function prefixOf(mask: string): number | null {
  if (!isIp(mask)) return null;
  const b = bitsOf(mask).join('');
  if (!/^1*0*$/.test(b)) return null;
  return b.indexOf('0') < 0 ? 32 : b.indexOf('0');
}

/** «192.168.1.10/24», «192.168.1.10/255.255.255.0» o «192.168.1.10 255.255.255.0» */
export function parseCidr(s: string): { ip: string; prefix: number } | null {
  const m = s.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\s*(?:\/\s*|\s+)(\d{1,2}|\d{1,3}(?:\.\d{1,3}){3})$/);
  if (!m || !isIp(m[1])) return null;
  const p = m[2].includes('.') ? prefixOf(m[2]) : +m[2];
  if (p == null || p < 0 || p > 32) return null;
  return { ip: m[1], prefix: p };
}

export interface Info {
  ip: string;
  prefix: number;
  mask: string;
  net: string;
  bcast: string;
  first: string;
  last: string;
  /** direcciones del bloque */
  total: number;
  /** las que puede llevar un equipo */
  usable: number;
  hostBits: number;
}
export function info(ip: string, prefix: number): Info {
  const n = netOf(ip, prefix);
  const b = bcastOf(ip, prefix);
  const h = 32 - prefix;
  const total = 2 ** h;
  const tiny = prefix >= 31;
  return {
    ip,
    prefix,
    mask: maskIp(prefix),
    net: n,
    bcast: b,
    first: tiny ? n : n2ip(ip2n(n) + 1),
    last: tiny ? b : n2ip(ip2n(b) - 1),
    total,
    usable: prefix === 32 ? 1 : prefix === 31 ? 2 : total - 2,
    hostBits: h,
  };
}
