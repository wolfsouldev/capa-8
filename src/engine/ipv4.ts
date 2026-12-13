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

export type Kind = 'privada' | 'publica' | 'doc' | 'loopback' | 'apipa' | 'cgnat' | 'multicast' | 'reservada' | 'cero' | 'difusion';
const inR = (ip: string, base: string, p: number) => sameNet(ip, base, p);
export function kindOf(ip: string): Kind {
  if (ip === '255.255.255.255') return 'difusion';
  if (inR(ip, '0.0.0.0', 8)) return 'cero';
  if (inR(ip, '127.0.0.0', 8)) return 'loopback';
  if (inR(ip, '10.0.0.0', 8) || inR(ip, '172.16.0.0', 12) || inR(ip, '192.168.0.0', 16)) return 'privada';
  if (inR(ip, '169.254.0.0', 16)) return 'apipa';
  if (inR(ip, '100.64.0.0', 10)) return 'cgnat';
  if (inR(ip, '192.0.2.0', 24) || inR(ip, '198.51.100.0', 24) || inR(ip, '203.0.113.0', 24)) return 'doc';
  if (inR(ip, '224.0.0.0', 4)) return 'multicast';
  if (inR(ip, '240.0.0.0', 4)) return 'reservada';
  return 'publica';
}
export const KIND_NAME: Record<Kind, string> = {
  privada: 'Privada',
  publica: 'Pública',
  doc: 'Pública, de ejemplo',
  loopback: 'Loopback',
  apipa: 'Enlace local (APIPA)',
  cgnat: 'Compartida del proveedor',
  multicast: 'Multicast',
  reservada: 'Reservada',
  cero: 'Esta red (0.x.x.x)',
  difusion: 'Broadcast limitado',
};
export const KIND_WHY: Record<Kind, string> = {
  privada: 'De los rangos privados (10/8, 172.16/12, 192.168/16): se repiten en millones de redes y no salen a Internet sin NAT.',
  publica: 'Única en todo Internet: la asigna un registro regional a un proveedor.',
  doc: 'Pública, pero reservada para ejemplos y documentación (RFC 5737). En este curso hace de «Internet».',
  loopback: 'El propio equipo. Nunca sale a la red.',
  apipa: 'El equipo se la pone solo cuando pide IP por DHCP y nadie le contesta.',
  cgnat: 'La usan los proveedores entre su red y la del cliente (100.64.0.0/10).',
  multicast: 'Para un grupo de equipos a la vez (224.0.0.0/4). No se pone a un equipo.',
  reservada: 'Reservada para el futuro (240.0.0.0/4). No se usa.',
  cero: 'Significa «esta red» o «cualquier dirección». No se pone a un equipo.',
  difusion: 'Para todos los equipos de la red local a la vez.',
};
/** clase de la época anterior a CIDR (solo como historia) */
export function classOf(ip: string): 'A' | 'B' | 'C' | 'D' | 'E' {
  const a = +ip.split('.')[0];
  return a < 128 ? 'A' : a < 192 ? 'B' : a < 224 ? 'C' : a < 240 ? 'D' : 'E';
}
export const CLASS_PREFIX: Record<'A' | 'B' | 'C', number> = { A: 8, B: 16, C: 24 };
