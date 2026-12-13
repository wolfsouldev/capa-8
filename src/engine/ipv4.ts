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
