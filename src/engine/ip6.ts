// Direcciones IPv6: leer, escribir, clasificar y calcular (módulo 23). Sin estado.
export type Kind6 = 'gua' | 'ula' | 'll' | 'mc' | 'loop' | 'unspec' | 'other';
const ONE = 1n;
const ALL = (ONE << 128n) - ONE;

/** lee una dirección; si está mal, dice por qué */
export function read6(s0: string): { b: bigint | null; err: string } {
  const s = s0.trim().toLowerCase();
  const no = (err: string) => ({ b: null, err });
  if (!s) return no('Está vacía.');
  if (s.includes('/')) return no('Aquí va la dirección sola, sin el prefijo.');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) return no('Eso es IPv4.');
  const badc = s.match(/[^0-9a-f:]/);
  if (badc) return no(`«${badc[0]}» no es una cifra hexadecimal: van del 0 al 9 y de la a a la f.`);
  if (s.includes(':::')) return no('Sobran dos puntos: como mucho van dos seguidos.');
  const parts = s.split('::');
  if (parts.length > 2) return no('Hay dos «::». Solo puede haber uno: con dos no se sabe cuántos ceros van en cada sitio.');
  const g = (x: string) => (x === '' ? [] : x.split(':'));
  const L = g(parts[0]);
  const R = parts.length === 2 ? g(parts[1]) : [];
  const all = [...L, ...R];
  if (all.some((x) => x === '')) return no('Hay un «:» suelto en un extremo.');
  const long = all.find((x) => x.length > 4);
  if (long) return no(`«${long}» tiene más de cuatro cifras.`);
  if (parts.length === 1 && all.length !== 8) return no(all.length < 8 ? `Tiene ${all.length} grupos y hacen falta 8 (o un «::» que ocupe los que faltan).` : `Tiene ${all.length} grupos y son 8.`);
  if (parts.length === 2 && all.length > 7) return no('Con «::» puede haber 7 grupos como mucho: si están los ocho, sobra.');
  const gs = [...L, ...Array(8 - all.length).fill('0'), ...R];
  return { b: gs.reduce((a: bigint, x: string) => (a << 16n) | BigInt(parseInt(x, 16)), 0n), err: '' };
}
export const p6 = (s: string): bigint | null => read6(s).b;
export const is6 = (s: string) => p6(s) !== null;
export const groups = (b: bigint) => Array.from({ length: 8 }, (_, i) => Number((b >> BigInt(112 - i * 16)) & 0xffffn));
/** entera: ocho grupos de cuatro cifras */
export const full6 = (b: bigint) => groups(b).map((x) => x.toString(16).padStart(4, '0')).join(':');
/** sin ceros a la izquierda, pero con todos los grupos */
export const lean6 = (b: bigint) => groups(b).map((x) => x.toString(16)).join(':');
/** la forma corta oficial (RFC 5952): «::» en la racha más larga de ceros, si es de dos o más */
export function fmt6(b: bigint): string {
  const g = groups(b);
  let at = -1,
    len = 1;
  for (let i = 0; i < 8; i++) {
    let j = i;
    while (j < 8 && g[j] === 0) j++;
    if (j - i > len) (at = i), (len = j - i);
    if (j > i) i = j;
  }
  const h = g.map((x) => x.toString(16));
  return at < 0 ? h.join(':') : `${h.slice(0, at).join(':')}::${h.slice(at + len).join(':')}`;
}
export const norm6 = (s: string) => {
  const b = p6(s);
  return b === null ? s : fmt6(b);
};
export const mask6 = (n: number) => (n === 0 ? 0n : (ALL << BigInt(128 - n)) & ALL);
export const net6 = (s: string, n: number) => fmt6(p6(s)! & mask6(n));
export const in6 = (ip: string, net: string, n: number) => (p6(ip)! & mask6(n)) === (p6(net)! & mask6(n));
export const join6 = (net: string, iid: bigint) => fmt6((p6(net)! & mask6(64)) | iid);
export const iidOf = (ip: string) => p6(ip)! & ((ONE << 64n) - ONE);
export function kind6(ip: string): Kind6 {
  const b = p6(ip)!;
  if (b === 0n) return 'unspec';
  if (b === 1n) return 'loop';
  if (b >> 120n === 0xffn) return 'mc';
  if (b >> 118n === 0x3fan) return 'll';
  if (b >> 121n === 0x7en) return 'ula';
  if (b >> 125n === 1n) return 'gua';
  return 'other';
}
export const KIND: Record<Kind6, { t: string; p: string; say: string }> = {
  gua: { t: 'Global', p: '2000::/3', say: 'única en el mundo: con ella se sale a Internet' },
  ula: { t: 'Local única (ULA)', p: 'fc00::/7', say: 'para dentro de la organización; en Internet no existe' },
  ll: { t: 'De enlace local', p: 'fe80::/10', say: 'solo vale en su propio cable; la tienen todos, siempre' },
  mc: { t: 'Multicast', p: 'ff00::/8', say: 'para un grupo; aquí no hay broadcast' },
  loop: { t: 'Yo mismo', p: '::1/128', say: 'el localhost de IPv6' },
  unspec: { t: 'Ninguna', p: '::/128', say: 'todavía no tengo dirección' },
  other: { t: 'Sin repartir', p: '', say: 'fuera de los bloques que se usan hoy' },
};
/** multicast de nodo solicitado: ff02::1:ff más las seis últimas cifras */
export const solicited = (ip: string) => fmt6((p6('ff02::1:ff00:0')! & ~0xffffffn) | (p6(ip)! & 0xffffffn));
/** la MAC de una dirección multicast: 33:33 y las ocho últimas cifras */
export const mcMac = (ip: string) => '33:33:' + (p6(ip)! & 0xffffffffn).toString(16).padStart(8, '0').match(/../g)!.join(':');
/** EUI-64: la MAC partida en dos, ff:fe en medio y el séptimo bit cambiado */
export function eui64(mac: string): bigint {
  const x = mac.split(':').map((h) => parseInt(h, 16));
  return [x[0] ^ 2, x[1], x[2], 0xff, 0xfe, x[3], x[4], x[5]].reduce((a, h) => (a << 8n) | BigInt(h), 0n);
}
/** un identificador que parece al azar, pero siempre el mismo para la misma semilla */
export function hashIid(seed: string): bigint {
  let r = 0n;
  for (let k = 0; k < 4; k++) {
    let h = 2166136261 ^ (k * 7919);
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 13;
    r = (r << 16n) | BigInt(((h >>> 0) % 0xefff) + 0x1000);
  }
  return r & ~(1n << 57n);
}
/** cuántos bits iguales tienen por delante */
export function common6(a: string, b: string) {
  const x = p6(a)! ^ p6(b)!;
  return x === 0n ? 128 : 128 - x.toString(2).length;
}
