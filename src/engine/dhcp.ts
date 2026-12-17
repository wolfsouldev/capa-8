// Motor del DHCP (módulo 8): DORA, concesiones y su renovación, relay entre redes, servidores piratas y DHCP snooping.
// TS puro (sin Svelte), testeable. Las funciones no tocan la escena que reciben: devuelven una copia nueva.
import { isIp, sameNet, ip2n, n2ip, maskOf } from './term/net';
import type { Say, Mark } from './arp';

export type DKind = 'pc' | 'laptop' | 'printer' | 'server' | 'router' | 'phone';
export type DOs = 'linux' | 'windows' | 'net';
export const BMAC = 'ff:ff:ff:ff:ff:ff';
export const BIP = '255.255.255.255';
export const ZIP = '0.0.0.0';
/** la renovación empieza a la mitad de la concesión (T1) y el rebind a los 7/8 (T2) */
export const T1 = 0.5,
  T2 = 0.875;

export interface DLease {
  ip: string;
  prefix: number;
  gw?: string;
  dns: string[];
  domain?: string;
  /** IP del servidor que la dio (opción 54) */
  server: string;
  /** duración en segundos */
  secs: number;
  /** cuándo se obtuvo o se renovó por última vez */
  at: number;
  /** 0: al día; 1: T1 pasado y el servidor no contestó; 2: T2 pasado (rebind) */
  stage: 0 | 1 | 2;
}
/** una reserva: esta MAC siempre recibe esta IP */
export interface DResv {
  mac: string;
  ip: string;
  name?: string;
}
/** un ámbito (scope / subnet): qué reparte el servidor en una red */
export interface DScope {
  id: string;
  name: string;
  net: string;
  prefix: number;
  from: string;
  to: string;
  gw?: string;
  dns: string[];
  domain?: string;
  /** duración de la concesión, en segundos */
  secs: number;
  /** IP sueltas («192.168.10.100») o rangos («192.168.10.100-192.168.10.110») que no se reparten */
  excl: string[];
  res: DResv[];
  on: boolean;
}
export interface DServer {
  on: boolean;
  scopes: DScope[];
  /** cuánto tarda en contestar, en ms (un router doméstico contesta antes que un servidor ocupado) */
  ms: number;
}
export interface DHost {
  id: string;
  name: string;
  kind: DKind;
  os: DOs;
  mac: string;
  seg: string;
  x: number;
  y: number;
  /** encendido y con cable */
  on: boolean;
  /** cómo obtiene la IP */
  mode: 'dhcp' | 'static';
  ip?: string;
  prefix?: number;
  gw?: string;
  dns: string[];
  domain?: string;
  lease: DLease | null;
  /** tiene una IP 169.254.x.x porque nadie le dio una (Windows) */
  apipa?: boolean;
  /** lleva un servidor DHCP dentro */
  srv?: DServer;
}
export interface DIf {
  name: string;
  ip: string;
  prefix: number;
  seg: string;
  mac: string;
  /** ip helper-address: a qué servidor DHCP reenvía los broadcast DHCP de esta red */
  helper?: string;
}
export interface DRouter {
  id: string;
  name: string;
  ifs: DIf[];
  x: number;
  y: number;
}
export type BState = 'offered' | 'bound' | 'free' | 'declined';
/** una concesión vista desde el servidor */
export interface DBind {
  ip: string;
  mac: string;
  name: string;
  state: BState;
  exp: number;
  scope: string;
}
export interface DScene {
  hosts: DHost[];
  router: DRouter | null;
  /** concesiones de cada servidor (por id del equipo servidor) */
  binds: Record<string, DBind[]>;
  /** reloj de la simulación, en segundos desde el lunes a las 08:00 */
  now: number;
  /** DHCP snooping en los switches */
  snoop: boolean;
  /** equipos conectados a puertos de confianza (pueden mandar OFFER y ACK) */
  trust: string[];
  /** registro (syslog) de cada servidor */
  log: Record<string, string[]>;
}

export type MType = 'DISCOVER' | 'OFFER' | 'REQUEST' | 'ACK' | 'NAK' | 'DECLINE' | 'RELEASE';
export interface DMsg {
  n: number;
  t: MType;
  from: string;
  to: string;
  smac: string;
  dmac: string;
  sip: string;
  dip: string;
  sport: number;
  dport: number;
  xid: string;
  ciaddr: string;
  yiaddr: string;
  giaddr: string;
  chaddr: string;
  /** opciones DHCP: [número y nombre, valor] */
  opts: [string, string][];
  /** tramo: en la red del cliente, reenviado por el relay, o unicast */
  leg: 'bcast' | 'relay' | 'unicast';
  /** una frase sobre el mensaje */
  note: string;
  drop?: boolean;
}
export type MoveK = 'disc' | 'offer' | 'req' | 'ack' | 'nak' | 'decl' | 'rel' | 'arp' | 'drop';
export interface DMove {
  path: string[];
  k: MoveK;
  label: string;
}
export interface DBeat {
  t: string;
  moves?: DMove[];
  msg?: DMsg;
  say?: Record<string, Say>;
  mark?: Record<string, Mark>;
}
export type DOut = 'bound' | 'renewed' | 'nak' | 'none' | 'apipa' | 'static' | 'down' | 'released' | 'no-answer' | 'no-lease';
export interface DFlow {
  sc: DScene;
  res: DOut;
  beats: DBeat[];
  msgs: DMsg[];
  /** el servidor que dio la IP */
  srv?: string;
  ip?: string;
  /** hubo DECLINE (la IP ofrecida ya la usaba otro) */
  declined: string[];
  /** llegó algún NAK */
  nak: boolean;
  /** pasó por un relay */
  relay: boolean;
  /** ofertas que el snooping tiró */
  dropped: string[];
  /** ofertas recibidas: [servidor, ip] */
  offers: [string, string][];
}

// ---------- utilidades ----------
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
export const inRange = (ip: string, a: string, b: string) => isIp(ip) && isIp(a) && isIp(b) && ip2n(ip) >= ip2n(a) && ip2n(ip) <= ip2n(b);
export function excluded(s: DScope, ip: string) {
  return s.excl.some((e) => {
    const [a, b] = e.split('-').map((x) => x.trim());
    return b ? inRange(ip, a, b) : a === ip;
  });
}
export const maskStr = (p: number) => n2ip(maskOf(p));
/** el ámbito activo de un servidor que cubre la red de `ip` */
export const scopeFor = (s: DServer, ip: string) => s.scopes.find((x) => x.on && sameNet(ip, x.net, x.prefix));
/** cuántas IP tiene el rango, y cuántas quedan para repartir */
export function poolSize(s: DScope) {
  if (!isIp(s.from) || !isIp(s.to) || ip2n(s.to) < ip2n(s.from)) return 0;
  return Math.min(4096, ip2n(s.to) - ip2n(s.from) + 1);
}
const active = (b: DBind, now: number) => b.state === 'declined' || ((b.state === 'bound' || b.state === 'offered') && b.exp > now);

const DAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
/** «lun 08:00» */
export function clock(now: number) {
  const t = 8 * 3600 + now;
  const d = Math.floor(t / 86400) % 7;
  const s = t % 86400;
  return `${DAYS[d]} ${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
}
/** «8 h», «45 min», «1 d 4 h» */
export function dur(secs: number) {
  secs = Math.max(0, Math.round(secs));
  if (secs < 60) return `${secs} s`;
  const d = Math.floor(secs / 86400),
    h = Math.floor((secs % 86400) / 3600),
    m = Math.floor((secs % 3600) / 60);
  if (d) return h ? `${d} d ${h} h` : `${d} d`;
  if (h) return m ? `${h} h ${m} min` : `${h} h`;
  return `${m} min`;
}
/** IP 169.254.x.y que se pone Windows cuando nadie le da una */
export function apipaOf(mac: string) {
  const b = mac.split(':').map((x) => parseInt(x, 16) || 0);
  return `169.254.${(b[4] % 254) + 1}.${(b[5] % 253) + 2}`;
}
function xidOf(mac: string, now: number) {
  let h = 2166136261 ^ now;
  for (const c of mac) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return '0x' + (h >>> 0).toString(16).padStart(8, '0');
}
const hostname = (h: DHost) => h.name.toLowerCase().replace(/\s+/g, '-');
/** cuándo toca lo siguiente en una concesión */
export function nextAt(l: DLease) {
  return l.at + l.secs * (l.stage === 0 ? T1 : l.stage === 1 ? T2 : 1);
}
export const leaseEnd = (l: DLease) => l.at + l.secs;

// ---------- quién oye a quién ----------
const H = (sc: DScene, id: string) => sc.hosts.find((h) => h.id === id);
const srvOf = (sc: DScene, ip: string) => sc.hosts.find((h) => h.srv && h.ip === ip);
/** el router tiene una pata en esa red */
const rIf = (sc: DScene, seg: string) => sc.router?.ifs.find((i) => i.seg === seg);
/** el camino de un unicast entre dos equipos (por el router si están en redes distintas) */
function upath(sc: DScene, a: string, aSeg: string, b: string, bSeg: string): string[] {
  if (aSeg === bSeg) return [a, 'sw:' + aSeg, b];
  return [a, 'sw:' + aSeg, sc.router?.id ?? 'router', 'sw:' + bSeg, b];
}
/** se puede llegar por IP de un equipo a otro (misma red, o por el router) */
function reach(sc: DScene, a: DHost, b: DHost) {
  if (!a.on || !b.on) return false;
  if (a.seg === b.seg) return true;
  const ia = rIf(sc, a.seg),
    ib = rIf(sc, b.seg);
  return !!ia && !!ib && !!a.gw && a.gw === ia.ip && !!b.gw && b.gw === ib.ip;
}
interface Ear {
  s: DHost;
  /** la interfaz del router que lo reenvió (relay), si no está en la red del cliente */
  via?: DIf;
}
/** los servidores DHCP que oyen un broadcast DHCP salido de la red `seg` */
function ears(sc: DScene, seg: string): { ok: Ear[]; deadHelper?: DIf } {
  const ok: Ear[] = sc.hosts.filter((h) => h.srv && h.on && h.seg === seg && h.ip).map((s) => ({ s }));
  const via = rIf(sc, seg);
  let deadHelper: DIf | undefined;
  if (via?.helper) {
    const s = srvOf(sc, via.helper);
    if (s && s.on && s.seg !== seg && rIf(sc, s.seg)) ok.push({ s, via });
    else if (!s || !s.on) deadHelper = via;
  }
  return { ok, deadHelper };
}

/** la IP que daría un servidor a una MAC en un ámbito (o null si no le queda ninguna) */
export function pickIp(sc: DScene, sid: string, sc0: DScope, mac: string, req?: string): { ip: string; why: 'res' | 'prev' | 'req' | 'new' } | null {
  const B = sc.binds[sid] ?? [];
  const takenByOther = (ip: string) => B.some((b) => b.ip === ip && (b.state === 'declined' || (b.mac !== mac && active(b, sc.now))));
  const resOther = (ip: string) => sc0.res.some((r) => r.ip === ip && r.mac !== mac);
  const inPool = (ip: string) => inRange(ip, sc0.from, sc0.to) && !excluded(sc0, ip);
  const valid = (ip: string) => isIp(ip) && sameNet(ip, sc0.net, sc0.prefix) && !takenByOther(ip) && !resOther(ip);
  const r = sc0.res.find((x) => x.mac === mac);
  if (r && valid(r.ip)) return { ip: r.ip, why: 'res' };
  if (r) return null;
  const prev = B.find((b) => b.mac === mac && b.scope === sc0.id && b.state !== 'declined');
  if (prev && inPool(prev.ip) && valid(prev.ip)) return { ip: prev.ip, why: 'prev' };
  if (req && inPool(req) && valid(req)) return { ip: req, why: 'req' };
  const n = poolSize(sc0);
  let reuse: string | null = null;
  for (let k = 0; k < n; k++) {
    const ip = n2ip(ip2n(sc0.from) + k);
    if (!inPool(ip) || !valid(ip)) continue;
    if (!B.some((b) => b.ip === ip)) return { ip, why: 'new' };
    reuse ??= ip;
  }
  return reuse ? { ip: reuse, why: 'new' } : null;
}
/** ¿esta concesión sigue valiendo para el servidor? Devuelve el motivo del NAK, o '' */
function nakWhy(sc: DScene, sid: string, sc0: DScope | undefined, mac: string, ip: string): string {
  if (!sc0) return 'no tengo ámbito para esa red';
  if (!sameNet(ip, sc0.net, sc0.prefix)) return `${ip} no es de esta red (${sc0.net}/${sc0.prefix})`;
  const r = sc0.res.find((x) => x.mac === mac);
  if (r && r.ip !== ip) return `esa MAC tiene reservada la ${r.ip}`;
  if (sc0.res.some((x) => x.ip === ip && x.mac !== mac)) return `${ip} está reservada para otro equipo`;
  const B = sc.binds[sid] ?? [];
  if (B.some((b) => b.ip === ip && (b.state === 'declined' || (b.mac !== mac && active(b, sc.now))))) return `${ip} la tiene otro equipo`;
  if (!r && (!inRange(ip, sc0.from, sc0.to) || excluded(sc0, ip))) return `${ip} está fuera del rango o excluida`;
  return '';
}
function setBind(sc: DScene, sid: string, b: DBind) {
  const B = (sc.binds[sid] ??= []);
  sc.binds[sid] = [...B.filter((x) => x.ip !== b.ip && !(x.mac === b.mac && x.scope === b.scope && b.state !== 'declined')), b].sort((p, q) => ip2n(p.ip) - ip2n(q.ip));
}
function logS(sc: DScene, sid: string, line: string) {
  const L = (sc.log[sid] ??= []);
  L.push(`${clock(sc.now)}  ${line}`);
  if (L.length > 80) L.splice(0, L.length - 80);
}
/** quién tiene ya esa IP en la red (para el ARP de comprobación) */
function owner(sc: DScene, seg: string, ip: string, me: string): string | null {
  const h = sc.hosts.find((x) => x.id !== me && x.on && x.seg === seg && x.ip === ip);
  if (h) return h.id;
  const i = rIf(sc, seg);
  if (i && i.ip === ip) return sc.router!.id;
  return null;
}
function clearCfg(c: DHost) {
  c.ip = undefined;
  c.prefix = undefined;
  c.gw = undefined;
  c.dns = [];
  c.domain = undefined;
  c.lease = null;
  c.apipa = false;
}
function apply(c: DHost, l: DLease) {
  c.ip = l.ip;
  c.prefix = l.prefix;
  c.gw = l.gw;
  c.dns = [...l.dns];
  c.domain = l.domain;
  c.lease = l;
  c.apipa = false;
}
function optsOf(s: DHost, sc0: DScope, t: MType): [string, string][] {
  const o: [string, string][] = [['53 tipo', t], ['54 servidor', s.ip!], ['51 concesión', dur(sc0.secs)]];
  if (t === 'ACK') o.push(['58 renovar (T1)', dur(sc0.secs * T1)], ['59 rebind (T2)', dur(sc0.secs * T2)]);
  o.push(['1 máscara', maskStr(sc0.prefix)]);
  if (sc0.gw) o.push(['3 router', sc0.gw]);
  if (sc0.dns.length) o.push(['6 DNS', sc0.dns.join(', ')]);
  if (sc0.domain) o.push(['15 dominio', sc0.domain]);
  return o;
}

// ---------- el intercambio completo ----------
/**
 * El cliente pide IP: si tiene una concesión viva, primero intenta quedársela (REQUEST, INIT-REBOOT);
 * si no, o si le dicen que no (NAK), hace el DORA completo.
 */
export function dhcpFlow(scIn: DScene, cid: string, o: { fresh?: boolean } = {}): DFlow {
  const sc = clone(scIn);
  const beats: DBeat[] = [];
  const msgs: DMsg[] = [];
  const out: DFlow = { sc, res: 'none', beats, msgs, declined: [], nak: false, relay: false, dropped: [], offers: [] };
  const c0 = H(sc, cid);
  if (!c0) return out;
  const c: DHost = c0;
  if (!c.on) {
    out.res = 'down';
    beats.push({ t: `<b>${c.name}</b> está apagado o sin cable: no puede mandar nada.`, mark: { [c.id]: 'bad' } });
    return out;
  }
  if (c.mode === 'static') {
    out.res = 'static';
    beats.push({ t: `<b>${c.name}</b> tiene la IP <b>puesta a mano</b> (${c.ip ?? 'ninguna'}): no usa DHCP, así que no pide nada.`, say: { [c.id]: { t: 'IP fija', k: 'no' } } });
    return out;
  }
  const xid = xidOf(c.mac, sc.now);
  const name = hostname(c);
  const seg = c.seg;
  const ri = rIf(sc, seg);
  let n = 0;
  const M = (m: Omit<DMsg, 'n' | 'xid' | 'chaddr'>): DMsg => {
    const x: DMsg = { ...m, n: ++n, xid, chaddr: c.mac };
    msgs.push(x);
    return x;
  };
  const via = (e: Ear) => (e.via ? e.via.ip : 'eth0');
  /** a quién le llega un broadcast del cliente en su red */
  const fan = (k: MoveK, label: string): DMove[] => {
    const rx = sc.hosts.filter((h) => h.id !== c.id && h.on && h.seg === seg).map((h) => h.id);
    if (ri) rx.push(sc.router!.id);
    return rx.map((r) => ({ path: [c.id, 'sw:' + seg, r], k, label }));
  };
  const deaf = (ids: string[]) => Object.fromEntries(sc.hosts.filter((h) => h.id !== c.id && h.on && h.seg === seg && !ids.includes(h.id)).map((h) => [h.id, { t: 'no es para mí', k: 'no' } as Say]));
  /** el broadcast del cliente, y su reenvío por el relay si lo hay */
  function shout(t: MType, k: MoveK, txt: string, opts: [string, string][], note: string, ciaddr = ZIP) {
    const E = ears(sc, seg);
    const m = M({ t, from: c.id, to: '*', smac: c.mac, dmac: BMAC, sip: ciaddr === ZIP ? ZIP : ciaddr, dip: BIP, sport: 68, dport: 67, ciaddr, yiaddr: ZIP, giaddr: ZIP, opts, leg: 'bcast', note });
    const local = E.ok.filter((e) => !e.via).map((e) => e.s.id);
    beats.push({ t: txt, msg: m, moves: fan(k, t), say: { ...deaf(local), ...Object.fromEntries(local.map((id) => [id, { t: '¡DHCP!', k: 'ask' } as Say])) } });
    for (const e of E.ok.filter((x) => x.via)) {
      out.relay = true;
      const up = rIf(sc, e.s.seg)!;
      const r = M({ t, from: sc.router!.id, to: e.s.id, smac: up.mac, dmac: e.s.mac, sip: up.ip, dip: e.s.ip!, sport: 67, dport: 67, ciaddr, yiaddr: ZIP, giaddr: e.via!.ip, opts, leg: 'relay', note: `El router lo reenvía al servidor como unicast y apunta en giaddr la red de la que viene (${e.via!.ip}).` });
      beats.push({
        t: `El router no deja pasar broadcast, pero en su interfaz <b>${e.via!.name}</b> tiene <code>ip helper-address ${e.via!.helper}</code>: hace de <b>relay</b>. Reenvía el ${t} al servidor como <b>unicast</b> y escribe en <b>giaddr</b> su IP en esa red (<code>${e.via!.ip}</code>), para que el servidor sepa de qué red viene.`,
        msg: r,
        moves: [{ path: [sc.router!.id, 'sw:' + e.s.seg, e.s.id], k, label: t + ' (relay)' }],
        say: { [sc.router!.id]: { t: 'relay', k: 'ask' } },
      });
    }
    if (E.deadHelper) beats.push({ t: `El router reenviaría el ${t} a <code>${E.deadHelper.helper}</code> (su <code>ip helper-address</code>), pero ahí no hay ningún servidor DHCP encendido.`, say: { [sc.router!.id]: { t: '¿nadie en ' + E.deadHelper.helper + '?', k: 'warn' } } });
    if (!E.ok.length && ri && !ri.helper && !E.deadHelper) beats.push({ t: `El broadcast llega al router, pero los routers <b>no reenvían broadcast</b> a otras redes. Sin <code>ip helper-address</code> en ${ri.name}, el DHCP de la otra red no se entera.`, say: { [sc.router!.id]: { t: 'no paso broadcast', k: 'no' } } });
    return E.ok;
  }
  /** la respuesta de un servidor hasta el cliente (directa, o por el relay) */
  function answer(e: Ear, t: MType, k: MoveK, yi: string, opts: [string, string][], txt: string, note: string, ciaddr = ZIP): boolean {
    const s = e.s;
    const bflag = c!.os === 'windows' && ciaddr === ZIP;
    const trusted = !sc.snoop || (e.via ? sc.trust.includes(sc.router!.id) : sc.trust.includes(s.id));
    if (e.via) {
      const up = rIf(sc, s.seg)!;
      const m1 = M({ t, from: s.id, to: sc.router!.id, smac: s.mac, dmac: up.mac, sip: s.ip!, dip: e.via.ip, sport: 67, dport: 67, ciaddr, yiaddr: yi, giaddr: e.via.ip, opts, leg: 'relay', note: 'El servidor contesta al relay: a la IP que venía en giaddr.' });
      beats.push({ t: txt + ` Va primero al router, a la IP de giaddr (<code>${e.via.ip}</code>).`, msg: m1, moves: [{ path: [s.id, 'sw:' + s.seg, sc.router!.id], k, label: t }] });
      const m2 = M({ t, from: sc.router!.id, to: c!.id, smac: e.via.mac, dmac: bflag ? BMAC : c!.mac, sip: e.via.ip, dip: ciaddr !== ZIP ? ciaddr : bflag ? BIP : yi || BIP, sport: 67, dport: 68, ciaddr, yiaddr: yi, giaddr: e.via.ip, opts, leg: 'relay', note });
      beats.push({ t: `El router se lo entrega a <b>${c!.name}</b> en su red.`, msg: m2, moves: [{ path: [sc.router!.id, 'sw:' + seg, c!.id], k, label: t }] });
      return true;
    }
    const m = M({ t, from: s.id, to: c!.id, smac: s.mac, dmac: bflag ? BMAC : c!.mac, sip: s.ip!, dip: ciaddr !== ZIP ? ciaddr : bflag ? BIP : yi || BIP, sport: 67, dport: 68, ciaddr, yiaddr: yi, giaddr: ZIP, opts, leg: 'bcast', note, drop: !trusted });
    if (!trusted) {
      out.dropped.push(s.id);
      beats.push({
        t: `El ${t} de <b>${s.name}</b> entra al switch por un puerto <b>sin confianza</b>. Con <b>DHCP snooping</b> activo, el switch lo tira: solo los puertos de confianza pueden mandar OFFER y ACK.`,
        msg: m,
        moves: [{ path: [s.id, 'sw:' + seg], k: 'drop', label: t + ' ✕' }],
        mark: { [s.id]: 'bad' },
        say: { [s.id]: { t: 'bloqueado', k: 'bad' } },
      });
      return false;
    }
    beats.push({ t: txt, msg: m, moves: [{ path: [s.id, 'sw:' + seg, c!.id], k, label: t }] });
    return true;
  }
  /** el servidor da por buena la concesión: ACK y el cliente comprueba con ARP que nadie usa ya esa IP */
  function ack(e: Ear, sc0: DScope, ip: string, txt: string): 'ok' | 'conflict' | 'lost' {
    const s = e.s;
    setBind(sc, s.id, { ip, mac: c!.mac, name, state: 'bound', exp: sc.now + sc0.secs, scope: sc0.id });
    logS(sc, s.id, `DHCPACK on ${ip} to ${c!.mac} (${name}) via ${via(e)}`);
    const okd = answer(e, 'ACK', 'ack', ip, optsOf(s, sc0, 'ACK'), txt, 'Confirmado: la IP es suya durante el tiempo de la concesión.');
    if (!okd) return 'lost';
    const who = owner(sc, seg, ip, c!.id);
    beats.push({
      t: `Antes de usarla, <b>${c!.name}</b> pregunta por ARP: «¿alguien tiene ya la <code>${ip}</code>?». ${who ? '' : 'Nadie contesta: está libre.'}`,
      moves: fan('arp', `¿${ip.split('.').slice(-2).join('.')}?`),
      say: who ? { [who]: { t: '¡es mía!', k: 'bad' } } : {},
    });
    if (who) {
      const wn = who === sc.router?.id ? sc.router.name : H(sc, who)?.name ?? who;
      out.declined.push(ip);
      setBind(sc, s.id, { ip, mac: '', name: 'en uso por otro', state: 'declined', exp: 1e15, scope: sc0.id });
      logS(sc, s.id, `DHCPDECLINE of ${ip} from ${c!.mac} (${name}) via ${via(e)}: abandoned`);
      const m = M({ t: 'DECLINE', from: c!.id, to: '*', smac: c!.mac, dmac: BMAC, sip: ZIP, dip: BIP, sport: 68, dport: 67, ciaddr: ZIP, yiaddr: ZIP, giaddr: ZIP, opts: [['53 tipo', 'DECLINE'], ['50 IP', ip], ['54 servidor', s.ip!]], leg: 'bcast', note: 'La IP que le dieron ya la usa otro equipo.' });
      beats.push({
        t: `¡<b>${wn}</b> contesta: esa IP ya la usa él (seguramente puesta a mano)! ${c!.name} manda un <b>DECLINE</b> y el servidor la marca como «en uso» para no darla más. Toca empezar otra vez.`,
        msg: m,
        moves: fan('decl', 'DECLINE'),
        mark: { [who]: 'warn' },
      });
      return 'conflict';
    }
    return 'ok';
  }
  const finish = (e: Ear, sc0: DScope, ip: string) => {
    apply(c!, { ip, prefix: sc0.prefix, gw: sc0.gw, dns: [...sc0.dns], domain: sc0.domain, server: e.s.ip!, secs: sc0.secs, at: sc.now, stage: 0 });
    out.srv = e.s.id;
    out.ip = ip;
    out.res = 'bound';
    beats.push({
      t: `<b>${c!.name}</b> ya tiene red: <code>${ip}/${sc0.prefix}</code>${sc0.gw ? `, gateway <code>${sc0.gw}</code>` : ', <b>sin gateway</b>'}${sc0.dns.length ? `, DNS <code>${sc0.dns.join(', ')}</code>` : ''}. Le dura <b>${dur(sc0.secs)}</b>; a la mitad (${dur(sc0.secs * T1)}) intentará renovarla.`,
      say: { [c!.id]: { t: ip, k: 'ok' } },
      mark: { [c!.id]: 'ok', [e.s.id]: 'ok' },
    });
  };

  // 1) INIT-REBOOT: tiene concesión viva y quiere seguir con la misma IP
  if (!o.fresh && c.lease && leaseEnd(c.lease) > sc.now) {
    const want = c.lease.ip;
    const E = shout(
      'REQUEST',
      'req',
      `<b>${c.name}</b> ya tenía la <code>${want}</code> y su concesión sigue viva. Se salta el DISCOVER: manda directamente un <b>REQUEST</b> en broadcast: «¿puedo seguir con la ${want}?».`,
      [['53 tipo', 'REQUEST'], ['50 IP pedida', want], ['12 nombre', name]],
      'Pide quedarse con la IP que ya tenía.',
    );
    const replies = E.map((e) => ({ e, sc0: scopeFor(e.s.srv!, e.via ? e.via.ip : e.s.ip!) }))
      .filter((r) => r.e.s.srv!.on && r.sc0)
      .sort((a, b) => a.e.s.srv!.ms + (a.e.via ? 3 : 0) - (b.e.s.srv!.ms + (b.e.via ? 3 : 0)));
    const first = replies[0];
    if (first) {
      const why = nakWhy(sc, first.e.s.id, first.sc0, c.mac, want);
      logS(sc, first.e.s.id, `DHCPREQUEST for ${want} from ${c.mac} (${name}) via ${via(first.e)}`);
      if (why) {
        out.nak = true;
        logS(sc, first.e.s.id, `DHCPNAK on ${want} to ${c.mac} via ${via(first.e)}`);
        answer(first.e, 'NAK', 'nak', ZIP, [['53 tipo', 'NAK'], ['54 servidor', first.e.s.ip!], ['56 mensaje', why]], `<b>${first.e.s.name}</b> contesta <b>NAK</b>: «no, ${why}». ${c.name} suelta esa IP y empieza el DORA desde cero.`, 'Un no rotundo: esa IP no vale aquí.');
        clearCfg(c);
      } else {
        const r = ack(first.e, first.sc0!, want, `<b>${first.e.s.name}</b> contesta <b>ACK</b>: puede seguir con la <code>${want}</code>. Solo han hecho falta dos mensajes.`);
        if (r === 'ok') {
          finish(first.e, first.sc0!, want);
          out.res = 'renewed';
          return out;
        }
        clearCfg(c);
      }
    } else {
      beats.push({ t: `Nadie contesta al REQUEST. Pasado un rato, ${c.name} se olvida de la IP vieja y empieza el DORA desde cero.` });
      clearCfg(c);
    }
  } else if (c.ip && !c.lease) {
    clearCfg(c);
  }

  // 2) DORA
  for (let attempt = 0; attempt < 3; attempt++) {
    const E = shout(
      'DISCOVER',
      'disc',
      attempt
        ? `Otra vez <b>DISCOVER</b>: ${c.name} vuelve a buscar servidor.`
        : `<b>D</b>iscover. <b>${c.name}</b> no tiene IP, así que manda el mensaje desde <code>0.0.0.0</code> a <code>255.255.255.255</code> (a todos) y a la MAC <code>ff:ff:ff:ff:ff:ff</code>: «¿hay algún servidor DHCP?». Dentro va su MAC (chaddr) para que le reconozcan.`,
      [['53 tipo', 'DISCOVER'], ...(c.ip ? ([['50 IP pedida', c.ip]] as [string, string][]) : []), ['12 nombre', name], ['55 pide', 'máscara, router, DNS, dominio']],
      'Un grito a toda la red: ¿hay algún servidor DHCP?',
    );
    // cada servidor decide su oferta
    const offs: { e: Ear; sc0: DScope; ip: string; ms: number; why: string }[] = [];
    for (const e of E) {
      const s = e.s;
      if (!s.srv!.on) {
        beats.push({ t: `<b>${s.name}</b> tiene el servicio DHCP <b>parado</b>: recibe el DISCOVER, pero no contesta.`, say: { [s.id]: { t: 'servicio parado', k: 'no' } } });
        continue;
      }
      const v = via(e);
      logS(sc, s.id, `DHCPDISCOVER from ${c.mac} via ${v}`);
      const sc0 = scopeFor(s.srv!, e.via ? e.via.ip : s.ip!);
      if (!sc0) {
        logS(sc, s.id, `DHCPDISCOVER from ${c.mac} via ${v}: unknown network segment`);
        beats.push({ t: `<b>${s.name}</b> recibe el DISCOVER${e.via ? ` con giaddr <code>${e.via.ip}</code>` : ''}, pero <b>no tiene ningún ámbito activo para esa red</b>. No ofrece nada.`, say: { [s.id]: { t: 'sin ámbito', k: 'warn' } } });
        continue;
      }
      const p = pickIp(sc, s.id, sc0, c.mac, c.ip);
      if (!p) {
        logS(sc, s.id, `DHCPDISCOVER from ${c.mac} via ${v}: network ${sc0.net}/${sc0.prefix}: no free leases`);
        beats.push({ t: `<b>${s.name}</b> busca una IP libre en el rango <code>${sc0.from}</code> – <code>${sc0.to}</code>… y <b>no le queda ninguna</b>: el ámbito está agotado. No puede ofrecer nada.`, say: { [s.id]: { t: 'no me quedan IP', k: 'bad' } }, mark: { [s.id]: 'warn' } });
        continue;
      }
      offs.push({ e, sc0, ip: p.ip, ms: s.srv!.ms + (e.via ? 3 : 0), why: p.why });
    }
    offs.sort((a, b) => a.ms - b.ms);
    for (const f of offs) {
      setBind(sc, f.e.s.id, { ip: f.ip, mac: c.mac, name, state: 'offered', exp: sc.now + 120, scope: f.sc0.id });
      logS(sc, f.e.s.id, `DHCPOFFER on ${f.ip} to ${c.mac} (${name}) via ${via(f.e)}`);
      const whyTxt = f.why === 'res' ? ' (la tiene <b>reservada</b> para esa MAC)' : f.why === 'prev' ? ' (la misma que tuvo antes)' : f.why === 'req' ? ' (la que pidió)' : '';
      const okd = answer(
        f.e,
        'OFFER',
        'offer',
        f.ip,
        optsOf(f.e.s, f.sc0, 'OFFER'),
        `<b>O</b>ffer. <b>${f.e.s.name}</b> ofrece la <code>${f.ip}</code>${whyTxt}, con máscara, gateway, DNS y el tiempo de concesión. La IP ofrecida va en el campo <b>yiaddr</b> («tu IP»).`,
        'Una oferta: esta IP y estos datos, si la quieres.',
      );
      if (okd) out.offers.push([f.e.s.id, f.ip]);
    }
    const got = offs.filter((f) => out.offers.some(([s, ip]) => s === f.e.s.id && ip === f.ip));
    if (!got.length) {
      if (attempt < 2 && offs.length === 0) {
        beats.push({ t: `Nadie ofrece nada. ${c.name} espera y repite el DISCOVER (a los 4 s, luego a los 8 s, a los 16 s…).`, say: { [c.id]: { t: '¿hola?', k: 'warn' } } });
        attempt = 2;
        shout('DISCOVER', 'disc', `Último intento: otro <b>DISCOVER</b>. Silencio.`, [['53 tipo', 'DISCOVER'], ['12 nombre', name]], 'Repite el grito por si acaso.');
      }
      if (c.os === 'windows') {
        const ip = apipaOf(c.mac);
        clearCfg(c);
        c.ip = ip;
        c.prefix = 16;
        c.apipa = true;
        out.res = 'apipa';
        beats.push({ t: `Nadie contesta. <b>${c.name}</b> es Windows: se pone una IP de emergencia <code>${ip}/16</code> (<b>APIPA</b>, 169.254.x.x). Con ella solo habla con otros que estén igual de perdidos: ni gateway, ni Internet.`, say: { [c.id]: { t: ip, k: 'warn' } }, mark: { [c.id]: 'warn' } });
      } else {
        clearCfg(c);
        out.res = 'none';
        beats.push({ t: `Nadie contesta. <b>${c.name}</b> se queda <b>sin IP</b>: <code>No DHCPOFFERS received</code>. Sin IP no puede hablar con nadie por IP.`, say: { [c.id]: { t: 'sin IP', k: 'bad' } }, mark: { [c.id]: 'bad' } });
      }
      return out;
    }
    const pick = got[0];
    if (got.length > 1) beats.push({ t: `A <b>${c.name}</b> le han llegado <b>${got.length} ofertas</b>. Se queda con la <b>primera que llegó</b>, la de ${pick.e.s.name}. No mira si es la «buena»: el DHCP no tiene forma de saberlo.`, say: { [c.id]: { t: 'la primera', k: 'ask' } } });
    const E2 = shout(
      'REQUEST',
      'req',
      `<b>R</b>equest. <b>${c.name}</b> contesta: «me quedo la <code>${pick.ip}</code> de ${pick.e.s.ip}». Lo manda otra vez en <b>broadcast</b>, porque aún no tiene IP y para que los demás servidores sepan que su oferta no se usa. En la opción 54 dice qué servidor eligió.`,
      [['53 tipo', 'REQUEST'], ['50 IP pedida', pick.ip], ['54 servidor', pick.e.s.ip!], ['12 nombre', name]],
      'Acepta una oferta y se lo dice a todos.',
    );
    for (const e of E2) {
      if (e.s.id === pick.e.s.id) {
        logS(sc, e.s.id, `DHCPREQUEST for ${pick.ip} (${pick.e.s.ip}) from ${c.mac} (${name}) via ${via(e)}`);
        continue;
      }
      const mine = offs.find((f) => f.e.s.id === e.s.id);
      if (mine) {
        sc.binds[e.s.id] = (sc.binds[e.s.id] ?? []).filter((b) => !(b.ip === mine.ip && b.state === 'offered'));
        logS(sc, e.s.id, `DHCPREQUEST for ${pick.ip} (${pick.e.s.ip}) from ${c.mac} (${name}) via ${via(e)}: lease owned by another server`);
      }
    }
    const r = ack(pick.e, pick.sc0, pick.ip, `<b>A</b>ck. <b>${pick.e.s.name}</b> confirma: la <code>${pick.ip}</code> es de ${c.name} durante <b>${dur(pick.sc0.secs)}</b>. Apunta la concesión en su tabla.`);
    if (r === 'ok') {
      finish(pick.e, pick.sc0, pick.ip);
      return out;
    }
    if (r === 'lost') {
      clearCfg(c);
      out.res = 'none';
      beats.push({ t: `El ACK no llega y ${c.name} se queda sin IP.`, mark: { [c.id]: 'bad' } });
      return out;
    }
    clearCfg(c);
  }
  out.res = c.os === 'windows' ? 'apipa' : 'none';
  if (c.os === 'windows') {
    c.ip = apipaOf(c.mac);
    c.prefix = 16;
    c.apipa = true;
  }
  beats.push({ t: `Después de varios intentos, ${c.name} se rinde.`, mark: { [c.id]: 'bad' } });
  return out;
}

/** renovación (T1, unicast al servidor que la dio) o rebind (T2, broadcast a cualquiera) */
export function renewFlow(scIn: DScene, cid: string, mode: 'renew' | 'rebind' = 'renew'): DFlow {
  const sc = clone(scIn);
  const beats: DBeat[] = [];
  const msgs: DMsg[] = [];
  const out: DFlow = { sc, res: 'no-lease', beats, msgs, declined: [], nak: false, relay: false, dropped: [], offers: [] };
  const c = H(sc, cid);
  if (!c || !c.lease || !c.ip) {
    if (c) beats.push({ t: `<b>${c.name}</b> no tiene ninguna concesión que renovar.` });
    return out;
  }
  if (!c.on) {
    out.res = 'down';
    return out;
  }
  const l = c.lease;
  const xid = xidOf(c.mac, sc.now);
  const name = hostname(c);
  let n = 0;
  const M = (m: Omit<DMsg, 'n' | 'xid' | 'chaddr'>): DMsg => {
    const x: DMsg = { ...m, n: ++n, xid, chaddr: c.mac };
    msgs.push(x);
    return x;
  };
  const s = srvOf(sc, l.server);
  const ri = rIf(sc, c.seg);
  let ear: Ear | null = null;
  if (mode === 'renew') {
    const dmac = s && s.seg === c.seg ? s.mac : ri && c.gw === ri.ip ? ri.mac : BMAC;
    const m = M({ t: 'REQUEST', from: c.id, to: s?.id ?? '?', smac: c.mac, dmac, sip: c.ip, dip: l.server, sport: 68, dport: 67, ciaddr: c.ip, yiaddr: ZIP, giaddr: ZIP, opts: [['53 tipo', 'REQUEST'], ['12 nombre', name]], leg: 'unicast', note: 'Renovación: ya tiene IP, así que habla directamente con su servidor.' });
    const ok = !!s && s.on && reach(sc, c, s);
    beats.push({
      t: `Ha pasado la mitad de la concesión (<b>T1</b>). <b>${c.name}</b> pide renovar: un <b>REQUEST unicast</b> desde su IP <code>${c.ip}</code> directo al servidor que se la dio (<code>${l.server}</code>). Ya no hace falta gritar a todos.`,
      msg: m,
      moves: s ? [{ path: ok ? upath(sc, c.id, c.seg, s.id, s.seg) : [c.id, 'sw:' + c.seg], k: 'req', label: 'REQUEST' }] : [],
    });
    if (ok && s.srv!.on) ear = { s };
    else {
      out.res = 'no-answer';
      if (l.stage === 0) l.stage = 1;
      beats.push({ t: `El servidor <code>${l.server}</code> no contesta (${!s || !s.on ? 'está apagado' : !s.srv!.on ? 'el servicio DHCP está parado' : 'no se llega hasta él'}). <b>${c.name}</b> <b>sigue usando su IP</b>: aún le quedan ${dur(leaseEnd(l) - sc.now)}. Lo volverá a intentar; a los 7/8 (T2) preguntará a cualquier servidor.`, say: { [c.id]: { t: 'sin respuesta', k: 'warn' } } });
      return out;
    }
  } else {
    const E = ears(sc, c.seg);
    const m = M({ t: 'REQUEST', from: c.id, to: '*', smac: c.mac, dmac: BMAC, sip: c.ip, dip: BIP, sport: 68, dport: 67, ciaddr: c.ip, yiaddr: ZIP, giaddr: ZIP, opts: [['53 tipo', 'REQUEST'], ['12 nombre', name]], leg: 'bcast', note: 'Rebind: su servidor no contesta, pregunta a cualquiera.' });
    const rx = sc.hosts.filter((h) => h.id !== c.id && h.on && h.seg === c.seg).map((h) => h.id);
    if (ri) rx.push(sc.router!.id);
    beats.push({ t: `Ya va por los 7/8 de la concesión (<b>T2</b>) y su servidor no ha contestado. <b>${c.name}</b> hace <b>rebind</b>: el REQUEST en <b>broadcast</b>, por si otro servidor puede renovársela.`, msg: m, moves: rx.map((r) => ({ path: [c.id, 'sw:' + c.seg, r], k: 'req' as MoveK, label: 'REQUEST' })) });
    ear = E.ok.find((e) => e.s.srv!.on && (sc.binds[e.s.id] ?? []).some((b) => b.mac === c.mac && b.ip === c.ip && b.state === 'bound')) ?? null;
    if (!ear) {
      out.res = 'no-answer';
      l.stage = 2;
      beats.push({ t: `Nadie se la renueva. Si llega al final de la concesión (${clock(leaseEnd(l))}) sin respuesta, <b>${c.name}</b> tendrá que soltar la IP.`, say: { [c.id]: { t: 'sin respuesta', k: 'bad' } } });
      return out;
    }
  }
  const sv = ear.s;
  const sc0 = scopeFor(sv.srv!, c.ip);
  const why = nakWhy(sc, sv.id, sc0, c.mac, c.ip);
  const back = (t: MType, k: MoveK, opts: [string, string][], txt: string, note: string) => {
    const dmac = sv.seg === c.seg ? c.mac : (rIf(sc, sv.seg)?.mac ?? BMAC);
    const m = M({ t, from: sv.id, to: c.id, smac: sv.mac, dmac, sip: sv.ip!, dip: c.ip!, sport: 67, dport: 68, ciaddr: c.ip!, yiaddr: t === 'ACK' ? c.ip! : ZIP, giaddr: ZIP, opts, leg: 'unicast', note });
    beats.push({ t: txt, msg: m, moves: [{ path: upath(sc, sv.id, sv.seg, c.id, c.seg), k, label: t }] });
  };
  logS(sc, sv.id, `DHCPREQUEST for ${c.ip} from ${c.mac} (${name}) via ${mode === 'renew' ? c.ip : 'eth0'}`);
  if (why) {
    out.nak = true;
    out.res = 'nak';
    logS(sc, sv.id, `DHCPNAK on ${c.ip} to ${c.mac} via eth0`);
    back('NAK', 'nak', [['53 tipo', 'NAK'], ['54 servidor', sv.ip!], ['56 mensaje', why]], `<b>${sv.name}</b> contesta <b>NAK</b>: ${why}. <b>${c.name}</b> tiene que soltar la IP y pedir otra desde cero.`, 'No: esa concesión ya no vale.');
    clearCfg(c);
    return out;
  }
  setBind(sc, sv.id, { ip: c.ip, mac: c.mac, name, state: 'bound', exp: sc.now + sc0!.secs, scope: sc0!.id });
  logS(sc, sv.id, `DHCPACK on ${c.ip} to ${c.mac} (${name}) via eth0`);
  back('ACK', 'ack', optsOf(sv, sc0!, 'ACK'), `<b>${sv.name}</b> contesta <b>ACK</b> (también unicast): concesión renovada otras <b>${dur(sc0!.secs)}</b>. Misma IP; si el ámbito cambió (gateway, DNS…), ${c.name} recoge los datos nuevos.`, 'Renovada: el reloj de la concesión vuelve a empezar.');
  apply(c, { ip: c.ip, prefix: sc0!.prefix, gw: sc0!.gw, dns: [...sc0!.dns], domain: sc0!.domain, server: sv.ip!, secs: sc0!.secs, at: sc.now, stage: 0 });
  out.res = 'renewed';
  out.srv = sv.id;
  out.ip = c.ip;
  beats.push({ t: `Hasta la próxima renovación: ${dur(sc0!.secs * T1)}.`, say: { [c.id]: { t: 'renovada', k: 'ok' } }, mark: { [c.id]: 'ok' } });
  return out;
}

/** el cliente devuelve la IP (dhclient -r, ipconfig /release) */
export function releaseFlow(scIn: DScene, cid: string): DFlow {
  const sc = clone(scIn);
  const beats: DBeat[] = [];
  const msgs: DMsg[] = [];
  const out: DFlow = { sc, res: 'no-lease', beats, msgs, declined: [], nak: false, relay: false, dropped: [], offers: [] };
  const c = H(sc, cid);
  if (!c) return out;
  if (!c.lease || !c.ip) {
    if (c.apipa) clearCfg(c);
    beats.push({ t: `<b>${c.name}</b> no tiene ninguna concesión que devolver.` });
    return out;
  }
  const s = srvOf(sc, c.lease.server);
  const m: DMsg = { n: 1, t: 'RELEASE', from: c.id, to: s?.id ?? '?', smac: c.mac, dmac: s && s.seg === c.seg ? s.mac : (rIf(sc, c.seg)?.mac ?? BMAC), sip: c.ip, dip: c.lease.server, sport: 68, dport: 67, xid: xidOf(c.mac, sc.now), ciaddr: c.ip, yiaddr: ZIP, giaddr: ZIP, chaddr: c.mac, opts: [['53 tipo', 'RELEASE'], ['54 servidor', c.lease.server]], leg: 'unicast', note: 'Devuelve la IP antes de tiempo.' };
  msgs.push(m);
  const ok = !!s && s.on && reach(sc, c, s);
  beats.push({ t: `<b>${c.name}</b> devuelve la <code>${c.ip}</code>: un <b>RELEASE</b> unicast al servidor. Nadie contesta a un RELEASE: el cliente suelta la IP y ya.`, msg: m, moves: s ? [{ path: ok ? upath(sc, c.id, c.seg, s.id, s.seg) : [c.id, 'sw:' + c.seg], k: 'rel', label: 'RELEASE' }] : [] });
  if (ok && s.srv!.on) {
    const B = sc.binds[s.id] ?? [];
    sc.binds[s.id] = B.map((b) => (b.mac === c.mac && b.ip === c.ip ? { ...b, state: 'free' as BState, exp: sc.now } : b));
    logS(sc, s.id, `DHCPRELEASE of ${c.ip} from ${c.mac} (${hostname(c)}) via eth0 (found)`);
    beats.push({ t: `El servidor marca la <code>${c.ip}</code> como <b>libre</b>, aunque recuerda a quién se la dio: si ${c.name} vuelve, intentará darle la misma.`, mark: { [s.id]: 'ok' } });
  }
  clearCfg(c);
  out.res = 'released';
  beats.push({ t: `${c.name} se queda sin IP hasta que la vuelva a pedir.`, say: { [c.id]: { t: 'sin IP', k: 'no' } } });
  return out;
}

export interface DEv {
  at: number;
  who: string;
  k: 'renew' | 'renew-nak' | 'renew-fail' | 'rebind' | 'rebind-fail' | 'expire';
  flow?: DFlow;
}
/** avanza el reloj `secs` segundos: renovaciones (T1), rebinds (T2) y concesiones que caducan, en orden */
export function tick(scIn: DScene, secs: number): { sc: DScene; evs: DEv[] } {
  let sc = clone(scIn);
  const end = sc.now + secs;
  const evs: DEv[] = [];
  for (let guard = 0; guard < 400; guard++) {
    let best: { h: DHost; at: number } | null = null;
    for (const h of sc.hosts) {
      if (!h.on || h.mode !== 'dhcp' || !h.lease) continue;
      const at = nextAt(h.lease);
      if (at <= end && (!best || at < best.at)) best = { h, at };
    }
    if (!best) break;
    sc.now = Math.max(sc.now, best.at);
    const h = best.h;
    const l = h.lease!;
    if (l.stage === 2) {
      clearCfg(h);
      if (h.os === 'windows') {
        h.ip = apipaOf(h.mac);
        h.prefix = 16;
        h.apipa = true;
      }
      evs.push({ at: sc.now, who: h.id, k: 'expire' });
      continue;
    }
    const f = renewFlow(sc, h.id, l.stage === 0 ? 'renew' : 'rebind');
    sc = f.sc;
    const k = f.res === 'renewed' ? (l.stage === 0 ? 'renew' : 'rebind') : f.res === 'nak' ? 'renew-nak' : l.stage === 0 ? 'renew-fail' : 'rebind-fail';
    evs.push({ at: sc.now, who: h.id, k, flow: f });
  }
  sc.now = end;
  for (const id of Object.keys(sc.binds)) sc.binds[id] = sc.binds[id].map((b) => ((b.state === 'bound' || b.state === 'offered') && b.exp <= sc.now ? { ...b, state: 'free' as BState } : b));
  return { sc, evs };
}
