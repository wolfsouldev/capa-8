// Estado del laboratorio de enrutamiento entre VLAN (módulo 13): el switch de planta, el router en un palo,
// el switch de capa 3, las reglas del firewall y los terminales.
import { SvelteSet } from 'svelte/reactivity';
import { isIp, sameNet, netOf, bcastOf } from '../../engine/term/net';
import type { Mark, Say } from '../../engine/arp';
import type { Decision, GRes } from '../../engine/gw';
import {
  sceneOf, ifTrouble, ifSeg, hostSeg, sviSeg, portOf, vlanOf, vexists, vOfSeg, judge, ruleTxt, rulesOf, portOfIf, sviName, WAN, FW, SW,
  type IvHdr, type IvLeg, type Verdict, type IRule, type IIf, type IHost, type IPort, type IvOut, type Tone, type RAddr,
} from '../../engine/ivr';
import { campus, VLANS, NPORTS, MAC_FW, type IvS } from './scene';

export function blank(): IvS {
  return campus();
}
export const validS = (s: any): s is IvS => !!s && s.v === 1 && Array.isArray(s.hosts) && Array.isArray(s.vlans) && !!s.sw && Array.isArray(s.sw.ports) && s.sw.ports.length === NPORTS && !!s.cache;

// ---------- estado vivo ----------
export interface Log {
  id: number;
  src: string;
  dst: string;
  proto: 'icmp' | 'tcp';
  port?: number;
  res: GRes;
  tcp?: string;
  why?: string;
  ttl?: number;
  from?: string;
  via: string[];
  tags: number[];
  rule?: string;
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  src: '',
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hdr: null as IvHdr | null,
  phdr: null as IvHdr | null,
  dec: null as Decision | null,
  verdict: null as Verdict | null,
  hist: [] as Log[],
  legs: [] as IvLeg[],
  lsel: null as number | null,
  /** pestaña del panel del router y la interfaz cuyas reglas se ven */
  rtab: 'ifs' as 'ifs' | 'rules' | 'sys',
  rIf: '',
  /** puerto elegido en el panel del switch */
  port: null as number | null,
  /** modo de la CLI del switch */
  cli: { m: 'user' as 'user' | 'priv' | 'conf' | 'if' | 'vlan', ifc: '' },
});
export const gev = new SvelteSet<string>();

export const host = (id: string) => G.S.hosts.find((h) => h.id === id);
export const byIp = (ip: string) => G.S.hosts.find((h) => h.ip === ip);
export const vlanOfHost = (h: IHost) => {
  const p = portOf(G.S, h.port);
  return p ? (p.mode === 'access' ? p.vlan : p.native) : null;
};
/** la VLAN en la que está de verdad (null si su puerto no lleva a ninguna) */
export const liveVlan = (h: IHost) => vOfSeg(hostSeg(G.S, h));
export const nameOf = (id: string) => (id === FW ? (G.S.r?.name ?? 'Router') : id === SW ? G.S.sw.name : id === 'inet' ? 'Internet' : (host(id)?.name ?? id));
export function nameOfIp(ip: string) {
  const h = byIp(ip);
  if (h) return h.name;
  const ri = G.S.r?.ifs.find((i) => i.ip === ip);
  if (ri) return `${G.S.r!.name} (${ri.name})`;
  const s = G.S.sw.svis.find((x) => x.ip === ip);
  if (s) return `${G.S.sw.name} (${sviName(s.vlan)})`;
  if (WAN.some((w) => w.ip === ip)) return 'Internet';
  return '';
}
/** de quién es una MAC (las subinterfaces comparten la de eth0) */
export function whoMac(m: string, rif?: string) {
  if (G.S.r?.ifs.some((i) => i.mac === m)) return `${G.S.r.name}${rif ? ' ' + rif : ''}`;
  if (m === G.S.sw.mac) return G.S.sw.name;
  return G.S.hosts.find((h) => h.mac === m)?.name ?? '';
}
export const tone = (v: number | null | undefined): Tone | null => (v == null ? null : (vlanOf(G.S, v)?.tone ?? VLANS.find((x) => x.id === v)?.tone ?? null));
export const lanIfs = () => (G.S.r?.ifs ?? []).filter((i) => !i.wan);
export const subs = () => (G.S.r?.ifs ?? []).filter((i) => i.parent);
export const physIfs = () => (G.S.r?.ifs ?? []).filter((i) => !i.parent && !i.wan);
export const trouble = (i: IIf) => ifTrouble(G.S, i);
export const ifLive = (i: IIf) => !/^x:/.test(ifSeg(G.S, i));
export const sviLive = (v: number) => {
  const s = G.S.sw.svis.find((x) => x.vlan === v);
  return !!s && !/^x:/.test(sviSeg(G.S, s));
};
/** el gateway de un equipo existe y le contesta */
export function gwAlive(h: IHost) {
  if (!h.gw) return false;
  const sc = sceneOf(G.S);
  const me = sc.nodes.find((n) => n.id === h.id)!.ifs[0];
  return sc.nodes.some((n) => n.id !== h.id && n.on && n.ifs.some((i) => i.ip === h.gw && i.seg === me.seg));
}

// ---------- dibujo (viewBox 1200 x 600) ----------
export const SWY = 300;
export const SWX0 = 66;
export const SWX1 = 1060;
export const PX = (n: number) => 196 + (n - 1) * 73;
export const PORTY = 276;
export const BUSY = 330;
export const FWP = { x: 1000, y: 92 };
export const FWW = 236;
export const FWH = 72;
export const INET = { x: 690, y: 64 };
export const HY = 494;
export const L3P = { x: 600, y: BUSY };
/** x de cada equipo: repartidos por orden de puerto */
export function hostX(id: string) {
  const hs = [...G.S.hosts].sort((a, b) => a.port - b.port);
  const k = hs.findIndex((h) => h.id === id);
  const n = hs.length;
  const step = n > 5 ? 190 : 210;
  return 600 + (k - (n - 1) / 2) * step;
}
/** x de la salida del cable de una interfaz física del router */
export function fwAt(port: number) {
  const ph = physIfs().filter((i) => i.port != null);
  const k = ph.findIndex((i) => i.port === port);
  return FWP.x + (k - (ph.length - 1) / 2) * 60;
}
export function pos(id: string): { x: number; y: number } {
  if (id === 'inet') return INET;
  if (id === FW) return FWP;
  if (id === SW) return L3P;
  if (id.startsWith('p:')) return { x: PX(+id.slice(2)), y: PORTY };
  if (id.startsWith('b:')) return { x: PX(+id.slice(2)), y: BUSY };
  if (id.startsWith('fw@')) return { x: fwAt(+id.slice(3)), y: FWP.y + FWH / 2 };
  const h = host(id);
  return h ? { x: hostX(id), y: HY } : { x: 600, y: 300 };
}

// ---------- eventos ----------
export function noteFlow(srcId: string, dst: string, o: IvOut, proto: 'icmp' | 'tcp', port?: number) {
  const to = byIp(dst);
  const me = host(srcId);
  const r = o.res === 'self' ? 'ok' : o.res;
  if (proto === 'tcp') {
    const t = o.tcp ?? 'timeout';
    gev.add('tcp');
    gev.add('tcp-' + t);
    if (to) gev.add(`tcp-${srcId}-to-${to.id}-${port}-${t}`);
  } else {
    gev.add('ping');
    gev.add('ping-' + r);
    gev.add(`ping-${srcId}-${r}`);
    if (to) gev.add(`ping-${srcId}-to-${to.id}-${r}`);
    if (WAN.some((w) => w.ip === dst)) gev.add(`ping-${srcId}-inet-${r}`);
    if (me && me.gw === dst) gev.add(`ping-${srcId}-gw-${r}`);
    if (r !== 'ok') gev.add(`ping-${srcId}-${to ? 'to-' + to.id : dst}-fail`);
  }
  if (o.why) gev.add('why-' + o.why);
  for (const v of o.via) gev.add('via-' + v);
  for (const t of o.tags) gev.add('tag-' + t);
  if (o.local) gev.add('local-' + r);
  if (o.p.verdict) gev.add(`verdict-${o.p.verdict.ifc}-${o.p.verdict.act}`);
}

// ---------- cambiar el switch ----------
export const toneFree = (): Tone => {
  const used = new Set(G.S.vlans.map((v) => v.tone));
  return (['a', 'b', 'c', 'd', 'e', 'f'] as Tone[]).find((t) => !used.has(t)) ?? 'e';
};
export function addVlan(id: number, name: string): string {
  if (!Number.isInteger(id) || id < 2 || id > 4094) return 'El número de VLAN va de 2 a 4094 (la 1 ya existe siempre).';
  if (vexists(G.S, id)) return `La VLAN ${id} ya existe.`;
  const plan = VLANS.find((v) => v.id === id);
  const nm = name.trim() || plan?.name || `VLAN${id}`;
  G.S.vlans = [...G.S.vlans, { id, name: nm, net: plan?.net ?? '', prefix: plan?.prefix ?? 24, tone: plan?.tone && !G.S.vlans.some((v) => v.tone === plan.tone) ? plan.tone : toneFree() }].sort((a, b) => a.id - b.id);
  gev.add('vlan-add');
  gev.add('vlan-add-' + id);
  return '';
}
export function delVlan(id: number): string {
  if (!G.S.vlans.some((v) => v.id === id)) return `La VLAN ${id} no existe.`;
  G.S.vlans = G.S.vlans.filter((v) => v.id !== id);
  gev.add('vlan-del-' + id);
  return '';
}
export function setPort(n: number, patch: Partial<IPort>): string {
  const p = portOf(G.S, n);
  if (!p) return `El switch no tiene puerto ${n}.`;
  const was = { ...p, allowed: [...p.allowed] };
  if (patch.vlan != null && !(patch.vlan >= 1 && patch.vlan <= 4094)) return 'La VLAN va de 1 a 4094.';
  if (patch.native != null && !(patch.native >= 1 && patch.native <= 4094)) return 'La VLAN nativa va de 1 a 4094.';
  Object.assign(p, patch);
  if (patch.allowed) p.allowed = [...new Set(patch.allowed)].sort((a, b) => a - b);
  G.S.cache = {};
  gev.add('port');
  gev.add('port-' + n);
  if (p.mode !== was.mode) gev.add(`port-${n}-${p.mode}`);
  if (p.mode === 'access' && (p.vlan !== was.vlan || p.mode !== was.mode)) gev.add(`port-${n}-access-${p.vlan}`);
  for (const v of p.allowed) if (!was.allowed.includes(v)) gev.add(`allow-${n}-${v}`);
  for (const v of was.allowed) if (!p.allowed.includes(v)) gev.add(`disallow-${n}-${v}`);
  if (p.native !== was.native) gev.add(`native-${n}-${p.native}`);
  return '';
}

// ---------- cambiar el router ----------
function ipErr(ip: string, prefix: number): string {
  if (!isIp(ip)) return 'Esa IP no vale: son cuatro números de 0 a 255 separados por puntos.';
  if (!(prefix >= 8 && prefix <= 30)) return 'El prefijo va de /8 a /30.';
  if (ip === netOf(ip, prefix)) return `${ip} es la dirección de red con /${prefix}: no se puede poner a una interfaz.`;
  if (ip === bcastOf(ip, prefix)) return `${ip} es el broadcast con /${prefix}.`;
  return '';
}
/** la IP ya la usa otro (equipo, interfaz o SVI) */
function ipTaken(ip: string, not?: string) {
  const h = byIp(ip);
  if (h) return h.name;
  const ri = G.S.r?.ifs.find((i) => i.ip === ip && i.name !== not);
  if (ri) return `${G.S.r!.name} ${ri.name}`;
  const s = G.S.sw.svis.find((x) => x.ip === ip && sviName(x.vlan) !== not);
  if (s) return `${G.S.sw.name} ${sviName(s.vlan)}`;
  return '';
}
/** pista si la IP no es de la red prevista para la VLAN */
export function planHint(v: number, ip: string) {
  const V = vlanOf(G.S, v) ?? VLANS.find((x) => x.id === v);
  if (!V || !V.net || !isIp(ip) || sameNet(ip, V.net, V.prefix)) return '';
  return `Ojo: la red de la VLAN ${v} es ${V.net}/${V.prefix} y ${ip} no es de ella.`;
}
/** crea una subinterfaz eth0.<tag>; `ip` puede ir vacía (se pone después) */
export function addSub(tag: number, ip = '', prefix = 24, desc = '', up = true): string {
  const r = G.S.r;
  if (!r) return 'No hay router en este escenario.';
  if (!Number.isInteger(tag) || tag < 1 || tag > 4094) return 'La etiqueta (VLAN tag) va de 1 a 4094.';
  const P = r.ifs.find((i) => i.name === 'eth0' && !i.parent);
  if (!P) return 'No hay interfaz eth0 de la que colgarla.';
  const name = 'eth0.' + tag;
  if (r.ifs.some((i) => i.name === name)) return `Ya existe ${name}.`;
  if (ip) {
    const e = ipErr(ip, prefix);
    if (e) return e;
    const t = ipTaken(ip);
    if (t) return `${ip} ya la tiene ${t}.`;
  }
  const k = r.ifs.findIndex((i) => i.wan);
  const ni: IIf = { name, parent: 'eth0', tag, ip, prefix, mac: P.mac, up, desc: desc || vlanOf(G.S, tag)?.name || '' };
  r.ifs = k < 0 ? [...r.ifs, ni] : [...r.ifs.slice(0, k), ni, ...r.ifs.slice(k)];
  G.S.cache = {};
  gev.add('sub-add');
  gev.add('sub-add-' + tag);
  if (ip) gev.add(`sub-ip-${tag}-${ip}`);
  if (up) gev.add('sub-up-' + tag);
  if (!G.rIf) G.rIf = name;
  return '';
}
export function setIf(name: string, patch: { ip?: string; prefix?: number; up?: boolean; desc?: string }): string {
  const r = G.S.r;
  const i = r?.ifs.find((x) => x.name === name);
  if (!r || !i) return `No existe la interfaz ${name}.`;
  if (patch.ip !== undefined && patch.ip !== '') {
    const e = ipErr(patch.ip, patch.prefix ?? i.prefix);
    if (e) return e;
    const t = ipTaken(patch.ip, name);
    if (t) return `${patch.ip} ya la tiene ${t}.`;
  }
  const was = { ...i };
  Object.assign(i, patch);
  r.ifs = [...r.ifs];
  G.S.cache = {};
  const tag = i.tag ?? name;
  if (patch.ip !== undefined && patch.ip !== was.ip) gev.add(patch.ip ? `sub-ip-${tag}-${patch.ip}` : `sub-noip-${tag}`);
  if (patch.up !== undefined && patch.up !== was.up) gev.add(`sub-${patch.up ? 'up' : 'down'}-${tag}`);
  gev.add('if-set');
  return '';
}
export function delSub(name: string): string {
  const r = G.S.r;
  const i = r?.ifs.find((x) => x.name === name && x.parent);
  if (!r || !i) return `No existe la subinterfaz ${name}.`;
  r.ifs = r.ifs.filter((x) => x !== i);
  r.rules = r.rules.filter((x) => x.ifc !== name);
  G.S.cache = {};
  if (G.rIf === name) G.rIf = '';
  gev.add('sub-del-' + i.tag);
  return '';
}
export function setFwd(on: boolean) {
  if (!G.S.r) return;
  G.S.r.fwd = on;
  gev.add('fwd-' + (on ? 'on' : 'off'));
}

// ---------- reglas ----------
let rid = 100;
export function addRule(r: Omit<IRule, 'id'>, top = false): string {
  const R = G.S.r;
  if (!R) return 'No hay router.';
  if (!R.ifs.some((i) => i.name === r.ifc && !i.wan)) return `No existe la interfaz ${r.ifc}.`;
  const bad = [r.src, r.dst].find((a) => !addrOk(a));
  if (bad != null) return `«${bad}» no es una dirección válida: usa cualquiera, una red (10.34.10.0/24) o una IP.`;
  if (r.proto === 'tcp' && r.port != null && !(r.port >= 1 && r.port <= 65535)) return 'El puerto va de 1 a 65535.';
  rid = Math.max(rid, ...R.rules.map((x) => x.id)) + 1;
  const nr: IRule = { ...r, id: rid };
  if (top) {
    const k = R.rules.findIndex((x) => x.ifc === r.ifc);
    R.rules = k < 0 ? [...R.rules, nr] : [...R.rules.slice(0, k), nr, ...R.rules.slice(k)];
  } else R.rules = [...R.rules, nr];
  gev.add('rule-add');
  gev.add(`rule-add-${r.ifc}-${r.act}`);
  return '';
}
export function addrOk(a: RAddr) {
  const x = a.startsWith('!') ? a.slice(1) : a;
  if (x === 'any' || x === 'fw') return true;
  if (x.startsWith('net:')) return !!G.S.r?.ifs.some((i) => i.name === x.slice(4));
  const [ip, p] = x.split('/');
  return isIp(ip) && (p === undefined || (/^\d{1,2}$/.test(p) && +p <= 32 && netOf(ip, +p) === ip));
}
export function delRule(id: number) {
  const R = G.S.r;
  if (!R) return;
  R.rules = R.rules.filter((x) => x.id !== id);
  gev.add('rule-del');
}
/** sube o baja una regla dentro de la lista de su interfaz */
export function moveRule(id: number, d: -1 | 1) {
  const R = G.S.r;
  if (!R) return;
  const r = R.rules.find((x) => x.id === id);
  if (!r) return;
  const same = R.rules.filter((x) => x.ifc === r.ifc);
  const k = same.indexOf(r);
  const o = same[k + d];
  if (!o) return;
  const a = R.rules.indexOf(r);
  const b = R.rules.indexOf(o);
  const nr = [...R.rules];
  nr[a] = o;
  nr[b] = r;
  R.rules = nr;
  gev.add('rule-move');
  gev.add(`rule-move-${id}-${d < 0 ? 'up' : 'down'}`);
}
export { judge, ruleTxt, rulesOf };

// ---------- switch de capa 3 ----------
export function setSvi(v: number, patch: { ip?: string; prefix?: number; up?: boolean }): string {
  const sw = G.S.sw;
  if (!sw.l3) return 'Este switch es de capa 2: no tiene interfaces de VLAN con IP.';
  if (!vexists(G.S, v)) return `La VLAN ${v} no existe en el switch: créala primero.`;
  let s = sw.svis.find((x) => x.vlan === v);
  if (patch.ip) {
    const e = ipErr(patch.ip, patch.prefix ?? s?.prefix ?? 24);
    if (e) return e;
    const t = ipTaken(patch.ip, sviName(v));
    if (t) return `${patch.ip} ya la tiene ${t}.`;
  }
  if (!s) {
    s = { vlan: v, ip: '', prefix: 24, up: false };
    sw.svis = [...sw.svis, s].sort((a, b) => a.vlan - b.vlan);
    s = sw.svis.find((x) => x.vlan === v)!;
    gev.add('svi-add-' + v);
  }
  const was = { ...s };
  Object.assign(s, patch);
  sw.svis = [...sw.svis];
  G.S.cache = {};
  if (patch.ip && patch.ip !== was.ip) gev.add(`svi-${v}-ip`);
  if (patch.up !== undefined && patch.up !== was.up) gev.add(`svi-${v}-${patch.up ? 'up' : 'down'}`);
  return '';
}
export function delSvi(v: number) {
  G.S.sw.svis = G.S.sw.svis.filter((x) => x.vlan !== v);
  G.S.cache = {};
  gev.add('svi-del-' + v);
}
export function setRouting(on: boolean) {
  G.S.sw.routing = on;
  gev.add(on ? 'ip-routing' : 'no-ip-routing');
}

// ---------- cambiar un equipo ----------
export function setHost(id: string, ip: string, prefix: number, gw: string): string {
  const h = host(id);
  if (!h) return 'Ese equipo no existe.';
  const e = ipErr(ip, prefix);
  if (e) return e;
  const t = ipTaken(ip, '');
  if (t && byIp(ip)?.id !== id) return `${ip} ya la tiene ${t}.`;
  if (gw && !isIp(gw)) return 'El gateway tiene que ser una IP, o quedarse vacío.';
  if (gw && !sameNet(gw, ip, prefix)) return `El gateway tiene que estar en tu red (${netOf(ip, prefix)}/${prefix}).`;
  if (gw === ip) return 'El gateway no puede ser el propio equipo.';
  const old = { ...h };
  h.ip = ip;
  h.prefix = prefix;
  h.gw = gw;
  G.S.hosts = [...G.S.hosts];
  G.S.cache = {};
  gev.add('save-' + id);
  if (old.gw !== gw) gev.add(`gw-${id}-${gw || 'none'}`);
  if (old.ip !== ip) gev.add(`ip-${id}-${ip}`);
  return '';
}
export function setPower(id: string, on: boolean) {
  const h = host(id);
  if (h) {
    h.on = on;
    G.S.hosts = [...G.S.hosts];
  } else if (id === FW && G.S.r) G.S.r.on = on;
  G.S.cache = {};
  gev.add(`on-${id}-${on ? 'si' : 'no'}`);
}

export { MAC_FW, VLANS, NPORTS, portOf, vlanOf, vexists, portOfIf, sviName, FW, SW, WAN };
