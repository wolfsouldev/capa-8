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

// ---------- ¿vale para un equipo? ----------
export type Bad = 'formato' | 'prefijo' | 'cero' | 'loopback' | 'multicast' | 'reservada' | 'difusion' | 'red' | 'broadcast';
export const BAD_TXT: Record<Bad, string> = {
  formato: 'no es una dirección IPv4 (cuatro números de 0 a 255)',
  prefijo: 'tiene un prefijo imposible',
  cero: 'empieza por 0 y significa «esta red»',
  loopback: 'es de loopback: es el propio equipo',
  multicast: 'es multicast, para grupos',
  reservada: 'está reservada',
  difusion: 'es el broadcast limitado',
  red: 'es la dirección de red (todos los bits de host a 0)',
  broadcast: 'es la dirección de broadcast (todos los bits de host a 1)',
};
export function hostIpProblem(ip: string, prefix: number): Bad | null {
  if (!isIp(ip)) return 'formato';
  if (!Number.isInteger(prefix) || prefix < 1 || prefix > 32) return 'prefijo';
  const k = kindOf(ip);
  if (k === 'cero' || k === 'loopback' || k === 'multicast' || k === 'reservada' || k === 'difusion') return k;
  if (prefix <= 30) {
    if (ip === netOf(ip, prefix)) return 'red';
    if (ip === bcastOf(ip, prefix)) return 'broadcast';
  }
  return null;
}

// ---------- ejercicios ----------
export type Cat = 'privada' | 'publica' | 'loopback' | 'apipa' | 'novale';
export const CATS: Cat[] = ['privada', 'publica', 'loopback', 'apipa', 'novale'];
export const CAT_NAME: Record<Cat, string> = { privada: 'Privada', publica: 'Pública', loopback: 'Loopback', apipa: 'APIPA', novale: 'No vale para un equipo' };
/** categoría correcta de «ip» o «ip/prefijo» */
export function catOf(item: string): { cat: Cat; why: string } {
  const c = parseCidr(item);
  const ip = c?.ip ?? item;
  if (c && c.prefix <= 30) {
    if (ip === netOf(ip, c.prefix)) return { cat: 'novale', why: `Es la dirección de red de ${netOf(ip, c.prefix)}/${c.prefix}: todos los bits de host a 0.` };
    if (ip === bcastOf(ip, c.prefix)) return { cat: 'novale', why: `Es el broadcast de ${netOf(ip, c.prefix)}/${c.prefix}: todos los bits de host a 1.` };
  }
  if (!isIp(ip)) return { cat: 'novale', why: 'Algún número pasa de 255: no es una IPv4.' };
  const k = kindOf(ip);
  const why = KIND_WHY[k];
  if (k === 'privada' || k === 'loopback' || k === 'apipa') return { cat: k, why };
  if (k === 'publica' || k === 'doc') return { cat: 'publica', why };
  return { cat: 'novale', why };
}
/** ¿están «a» (con su prefijo) y «b» en la misma red? */
export function samePair(a: string, b: string) {
  const c = parseCidr(a)!;
  return sameNet(c.ip, b, c.prefix);
}

// ---------- la red del aula ----------
export type HostKind = 'pc' | 'server' | 'printer' | 'router';
export interface IpHost {
  id: string;
  name: string;
  kind: HostKind;
  ip: string;
  prefix: number;
  gw: string;
}
export interface WanHost {
  ip: string;
  name: string;
}
export interface IpScene {
  hosts: IpHost[];
  /** el router tiene salida a Internet */
  internet: boolean;
  wan: WanHost[];
}
export interface Look {
  who: string;
  ip: string;
  prefix: number;
  dst: string;
  myNet: string;
  dstNet: string;
  same: boolean;
}
export type Mark = 'ok' | 'bad' | 'warn' | 'in';
export interface Beat {
  t: string;
  look?: Look;
  /** ids por los que pasa el paquete: equipos, «sw» (el switch) e «inet» */
  path?: string[];
  dir?: 'req' | 'rep';
  mark?: Record<string, Mark>;
}
export type PingRes = 'ok' | 'self' | 'no-ip' | 'bad-ip' | 'bcast' | 'net-unreach' | 'host-unreach' | 'no-reply';
export interface PingOut {
  res: PingRes;
  beats: Beat[];
  /** pasó por el router */
  via: boolean;
  /** equipos con la IP duplicada */
  dup: string[];
  /** quién contestó */
  to?: string;
  ttl: number;
}
export const RES_TXT: Record<PingRes, string> = {
  ok: 'responde',
  self: 'responde (es su propia IP)',
  'no-ip': 'sin IP válida',
  'bad-ip': 'IP que no vale para un equipo',
  bcast: 'es un broadcast',
  'net-unreach': 'Network is unreachable',
  'host-unreach': 'Destination Host Unreachable',
  'no-reply': 'sin respuesta',
};

export const hostOf = (sc: IpScene, id: string) => sc.hosts.find((h) => h.id === id);
const lookOf = (h: IpHost, dst: string): Look => ({ who: h.id, ip: h.ip, prefix: h.prefix, dst, myNet: netOf(h.ip, h.prefix), dstNet: netOf(dst, h.prefix), same: sameNet(h.ip, dst, h.prefix) });

/** router que `h` puede usar como gateway, o el motivo de que no */
function gwOf(sc: IpScene, h: IpHost): { r: IpHost } | { why: string } {
  if (!h.gw) return { why: 'no tiene gateway' };
  if (!isIp(h.gw) || !sameNet(h.gw, h.ip, h.prefix)) return { why: `su gateway (${h.gw}) no está en su red` };
  const g = sc.hosts.find((x) => x.ip === h.gw && x.id !== h.id);
  if (!g) return { why: `nadie tiene la IP de su gateway (${h.gw})` };
  if (g.kind !== 'router') return { why: `su gateway (${h.gw}) es ${g.name}, que no es un router` };
  return { r: g };
}

/** Lo que pasa cuando `srcId` hace ping a `dst`, contado paso a paso para la animación. */
export function pingSim(sc: IpScene, srcId: string, dst: string): PingOut {
  const out: PingOut = { res: 'ok', beats: [], via: false, dup: [], ttl: 64 };
  const S = hostOf(sc, srcId);
  const say = (b: Beat) => out.beats.push(b);
  const end = (r: PingRes, b?: Beat) => {
    if (b) say(b);
    out.res = r;
    return out;
  };
  const nm = (h: IpHost) => `<b>${h.name}</b>`;
  if (!S) return end('no-ip');
  if (!S.ip || !isIp(S.ip)) return end('no-ip', { t: `${nm(S)} no tiene una IP válida: no puede enviar nada.`, mark: { [S.id]: 'bad' } });
  const bad = hostIpProblem(S.ip, S.prefix);
  if (bad) return end('bad-ip', { t: `${nm(S)} tiene ${S.ip}/${S.prefix}, que ${BAD_TXT[bad]}. Con esa IP no puede enviar.`, mark: { [S.id]: 'bad' } });
  if (!isIp(dst)) return end('no-ip', { t: `«${dst}» no es una dirección IPv4.` });
  if (dst === S.ip) {
    out.to = S.id;
    return end('self', { t: `${dst} es la IP del propio ${nm(S)}: se contesta a sí mismo sin salir a la red.`, mark: { [S.id]: 'ok' } });
  }
  if (dst === '255.255.255.255' || (S.prefix <= 30 && dst === bcastOf(S.ip, S.prefix)))
    return end('bcast', { t: `${dst} es la dirección de <b>broadcast</b> de la red de ${nm(S)}: va para todos a la vez, no para un equipo.` });

  // la respuesta: el destino compara la IP de origen con su propia red
  const reply = (T: IpHost): PingOut => {
    const tb = hostIpProblem(T.ip, T.prefix);
    if (tb) return end('no-reply', { t: `${nm(T)} tiene una IP que ${BAD_TXT[tb]}: no contesta.`, mark: { [T.id]: 'bad', [S.id]: 'bad' } });
    const lk = lookOf(T, S.ip);
    if (lk.same) {
      say({ t: `Para contestar, ${nm(T)} compara: ${S.ip} está en su red. Responde directamente.`, look: lk });
      out.to = T.id;
      return end('ok', { t: `La respuesta llega a ${nm(S)}: <b>¡ping correcto!</b>`, path: [T.id, 'sw', S.id], dir: 'rep', mark: { [S.id]: 'ok', [T.id]: 'ok' } });
    }
    say({ t: `Para contestar, ${nm(T)} compara: ${S.ip} <b>no está en su red</b> (${lk.myNet}/${T.prefix}). Necesita su gateway.`, look: lk });
    const g = gwOf(sc, T);
    if ('why' in g) return end('no-reply', { t: `Pero ${nm(T)} ${g.why}: la respuesta no sale. ${nm(S)} se queda esperando.`, mark: { [T.id]: 'bad', [S.id]: 'bad' } });
    if (!sameNet(S.ip, g.r.ip, g.r.prefix)) return end('no-reply', { t: `La respuesta llega al router, pero ${nm(g.r)} no sabe dónde está ${S.ip}.`, path: [T.id, 'sw', g.r.id], dir: 'rep', mark: { [g.r.id]: 'bad', [S.id]: 'bad' } });
    out.via = true;
    out.to = T.id;
    return end('ok', { t: `La respuesta da la vuelta por ${nm(g.r)} y llega a ${nm(S)}. Funciona, pero por un camino raro.`, path: [T.id, 'sw', g.r.id, 'sw', S.id], dir: 'rep', mark: { [S.id]: 'ok', [T.id]: 'ok' } });
  };
  // entrega en la red local
  const deliver = (from: string[]): PingOut => {
    const ts = sc.hosts.filter((h) => h.ip === dst && h.id !== S.id);
    if (!ts.length) return end('host-unreach', { t: `Nadie en la red tiene la IP ${dst}: no contesta nadie.`, path: from, dir: 'req', mark: { [S.id]: 'bad' } });
    if (ts.length > 1) {
      out.dup = ts.map((t) => t.id);
      say({ t: `¡${ts.map(nm).join(' y ')} tienen la misma IP! Es un <b>conflicto</b>: el paquete se lo lleva el que contesta antes, ${nm(ts[0])}.`, mark: Object.fromEntries(ts.map((t) => [t.id, 'warn'])) });
    }
    const T = ts[0];
    say({ t: `El ping llega a ${nm(T)}.`, path: [...from, T.id], dir: 'req', mark: { [T.id]: 'in' } });
    return reply(T);
  };

  const look = lookOf(S, dst);
  if (look.same) {
    say({ t: `${nm(S)} compara: ${dst} está en <b>su misma red</b> (${look.myNet}/${S.prefix}). Lo entrega directamente por el switch.`, look });
    return deliver([S.id, 'sw']);
  }
  say({ t: `${nm(S)} compara: ${dst} <b>no está en su red</b> (${look.myNet}/${S.prefix}). Tiene que mandarlo a su <b>gateway</b>.`, look });
  if (!S.gw) return end('net-unreach', { t: `${nm(S)} no tiene gateway: no sabe por dónde sacarlo. Linux diría «Network is unreachable».`, mark: { [S.id]: 'bad' } });
  if (!isIp(S.gw) || !sameNet(S.gw, S.ip, S.prefix)) return end('net-unreach', { t: `El gateway de ${nm(S)} (${S.gw}) no está en su red: no puede usarlo.`, mark: { [S.id]: 'bad' } });
  const G = sc.hosts.find((h) => h.ip === S.gw && h.id !== S.id);
  if (!G) return end('host-unreach', { t: `Nadie en la red tiene la IP del gateway (${S.gw}): el paquete no tiene a quién ir.`, path: [S.id, 'sw'], dir: 'req', mark: { [S.id]: 'bad' } });
  if (G.kind !== 'router') return end('no-reply', { t: `${S.gw} es ${nm(G)}, que no es un router: recibe el paquete pero no lo reenvía.`, path: [S.id, 'sw', G.id], dir: 'req', mark: { [G.id]: 'warn', [S.id]: 'bad' } });
  out.via = true;
  out.ttl = 63;
  say({ t: `El paquete va al router, ${nm(G)} (${G.ip}).`, path: [S.id, 'sw', G.id], dir: 'req', mark: { [G.id]: 'in' } });
  if (sameNet(dst, G.ip, G.prefix)) {
    say({ t: `${nm(G)} ve que ${dst} está en su red local y se lo entrega por el switch.`, look: lookOf(G, dst) });
    return deliver([G.id, 'sw']);
  }
  if (!sc.internet) return end('no-reply', { t: `${nm(G)} no tiene salida a Internet: el paquete se pierde.`, mark: { [G.id]: 'bad', [S.id]: 'bad' } });
  say({ t: `${nm(G)} lo saca a Internet.`, path: [G.id, 'inet'], dir: 'req', mark: { inet: 'in' } });
  const w = sc.wan.find((x) => x.ip === dst);
  if (!w) return end('no-reply', { t: `En Internet nadie responde en ${dst}.`, mark: { inet: 'bad', [S.id]: 'bad' } });
  if (!sameNet(S.ip, G.ip, G.prefix)) return end('no-reply', { t: `${w.name} contesta, pero ${nm(G)} no sabe dónde está ${S.ip}.`, mark: { [S.id]: 'bad' } });
  out.ttl = 56;
  out.to = 'inet';
  return end('ok', { t: `<b>${w.name}</b> contesta. La respuesta vuelve por el router hasta ${nm(S)}: <b>¡ping correcto!</b>`, path: ['inet', G.id, 'sw', S.id], dir: 'rep', mark: { [S.id]: 'ok', inet: 'ok' } });
}

/** Avisos de configuración de un equipo (HTML). */
export function problems(sc: IpScene, h: IpHost): string[] {
  const p: string[] = [];
  if (!h.ip) return ['No tiene IP.'];
  const b = hostIpProblem(h.ip, h.prefix);
  if (b) p.push(`${h.ip}/${h.prefix} ${BAD_TXT[b]}.`);
  const d = sc.hosts.filter((x) => x.id !== h.id && x.ip === h.ip);
  if (d.length) p.push(`Tiene la misma IP que <b>${d.map((x) => x.name).join(', ')}</b>: conflicto.`);
  if (h.gw) {
    if (!isIp(h.gw)) p.push('El gateway no es una IP válida.');
    else if (h.gw === h.ip) p.push('El gateway no puede ser su propia IP.');
    else if (!b && !sameNet(h.gw, h.ip, h.prefix)) p.push(`El gateway ${h.gw} no está en su red (${netOf(h.ip, h.prefix)}/${h.prefix}).`);
  }
  if (!b && kindOf(h.ip) === 'apipa') p.push('169.254.x.x: se la puso solo porque el DHCP no contestó.');
  return p;
}

/** ¿todos los equipos (no routers) se hacen ping entre sí? */
export function allTalk(sc: IpScene, ids = sc.hosts.filter((h) => h.kind !== 'router').map((h) => h.id)) {
  for (const a of ids)
    for (const b of ids) {
      if (a === b) continue;
      const r = pingSim(sc, a, hostOf(sc, b)!.ip);
      if (r.res !== 'ok' || r.to !== b) return false;
    }
  return true;
}
