// Dos nodos Proxmox, su switch y sus máquinas virtuales: por dónde pasa cada trama y con qué etiqueta.
export type NodeId = 'pve1' | 'pve2';
export type PortId = 'p1' | 'p2' | 'p3' | 'p4';
export type Mode = 'active-backup' | '802.3ad';
export type Svc = 'ping' | 'ssh' | 'http' | 'sql';
export interface Ifc { n: string; k: 'bridge' | 'bond' | 'vlan'; ports: string[]; aware: boolean; ip: string; gw: string; mode: Mode }
export interface Node { id: NodeId; cur: Ifc[]; nu: Ifc[] | null; prev: Ifc[] | null }
export interface SwPort { on: boolean; mode: 'access' | 'trunk'; acc: number; native: number; allowed: number[]; ch: number }
export interface Nic { br: string; tag: number; ip: string; gw: string; mtu: number; fw: boolean }
export interface Vm { id: number; name: string; node: NodeId; on: boolean; nics: Nic[] }
export interface Zone { id: string; k: 'vlan' | 'vxlan' | 'simple'; bridge: string; peers: string }
export interface Vnet { id: string; zone: string; tag: number; cidr: string; gw: string; snat: boolean }
export interface Sdn { zones: Zone[]; vnets: Vnet[] }
export interface Rule { src: string; svc: Svc | 'any'; act: 'ACCEPT' | 'DROP' }
export interface Fw { dc: boolean; vms: Record<string, { on: boolean; rules: Rule[] }> }
export interface Cap { nic: string; tag: number; s: string; d: string; svc: Svc; vx: boolean }
export interface Pve { v: 1; nodes: Record<NodeId, Node>; cab: Record<PortId, boolean>; sw: Record<PortId, SwPort>; vms: Vm[]; sdn: Sdn; sdnNu: Sdn | null; fw: Fw; cap: Cap[]; term: string; mode: string }

export const NODES: NodeId[] = ['pve1', 'pve2'];
export const PORTS: PortId[] = ['p1', 'p2', 'p3', 'p4'];
export const NICS = ['eno1', 'eno2'];
export const PORTN: Record<PortId, string> = { p1: 'Gi1/0/1', p2: 'Gi1/0/2', p3: 'Gi1/0/3', p4: 'Gi1/0/4' };
export const NIP: Record<NodeId, string> = { pve1: '10.34.99.11', pve2: '10.34.99.12' };
export const PC = '10.34.99.50';
export const RV = [10, 30, 40, 99];
export const VN: Record<number, string> = { 1: 'default', 10: 'Alumnos', 30: 'Servidores', 40: 'Laboratorio', 99: 'Gestión' };
export const SVC: Record<Svc, string> = { ping: 'ping', ssh: 'ssh (22)', http: 'web (80)', sql: 'base de datos (3306)' };
export const PNUM: Record<Svc, number> = { ping: 0, ssh: 22, http: 80, sql: 3306 };
export const portOf = (n: NodeId, nic: string): PortId => (n === 'pve1' ? (nic === 'eno1' ? 'p1' : 'p2') : nic === 'eno1' ? 'p3' : 'p4');
export const nicOf = (p: PortId): [NodeId, string] => [p === 'p1' || p === 'p2' ? 'pve1' : 'pve2', p === 'p1' || p === 'p3' ? 'eno1' : 'eno2'];
export const vm = (N: Pve, id: number | string) => N.vms.find((v) => v.id === +id);

// ---------- direcciones
const num = (ip: string) => ip.split('.').reduce((a, x) => a * 256 + +x, 0);
export const okIp = (s: string) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((x) => +x < 256);
export const okCidr = (s: string) => { const [a, b] = s.split('/'); return okIp(a) && /^\d{1,2}$/.test(b ?? '') && +b >= 1 && +b <= 32; };
export const bare = (s: string) => s.split('/')[0];
export const inNet = (ip: string, cidr: string) => { const [a, b] = cidr.split('/'); const k = 2 ** (32 - +(b ?? 32)); return Math.floor(num(ip) / k) === Math.floor(num(a) / k); };

// ---------- dentro de un nodo
export const ifc = (N: Pve, n: NodeId, name: string) => N.nodes[n].cur.find((i) => i.n === name);
export const vnetOf = (N: Pve, id: string) => N.sdn.vnets.find((v) => v.id === id);
export const zoneOf = (N: Pve, id: string) => N.sdn.zones.find((z) => z.id === id);
/** la tarjeta está enchufada y el puerto encendido */
export const link = (N: Pve, n: NodeId, nic: string) => N.cab[portOf(n, nic)] && N.sw[portOf(n, nic)].on;
const bondWith = (N: Pve, n: NodeId, nic: string) => N.nodes[n].cur.find((i) => i.k === 'bond' && i.ports.includes(nic));
/** SW1 espera LACP y al otro lado no hay nadie que lo hable */
export function suspended(N: Pve, p: PortId): boolean {
  const [n, nic] = nicOf(p);
  const s = N.sw[p];
  if (!s.ch || !link(N, n, nic)) return false;
  if (bondWith(N, n, nic)?.mode !== '802.3ad') return true;
  const first = PORTS.find((q) => N.sw[q].ch === s.ch && link(N, ...nicOf(q)))!;
  return first !== p && (nicOf(first)[0] !== n || cfgOf(N.sw[first]) !== cfgOf(s));
}
const cfgOf = (s: SwPort) => (s.mode === 'access' ? `a${s.acc}` : `t${s.native}:${[...s.allowed].sort().join()}`);
/** las tarjetas que de verdad llevan tráfico de un dispositivo */
export function active(N: Pve, n: NodeId, dev: string): string[] {
  const good = (x: string) => link(N, n, x) && !suspended(N, portOf(n, x));
  if (NICS.includes(dev)) return good(dev) ? [dev] : [];
  const b = ifc(N, n, dev);
  if (b?.k !== 'bond') return [];
  const up = b.ports.filter(good);
  if (b.mode === 'active-backup') return up.slice(0, 1);
  const ch = up.filter((x) => N.sw[portOf(n, x)].ch);
  return ch.length ? ch : up.slice(0, 1);
}
/** la salida de un bridge. Con dos cables sueltos, SW1 ve volver sus propias tramas (BPDU) y bloquea uno */
export function uplink(N: Pve, n: NodeId, br: string): { dev: string; nic: string } | null {
  for (const dev of ifc(N, n, br)?.ports ?? []) {
    const a = active(N, n, dev);
    if (a.length) return { dev, nic: a[0] };
  }
  return null;
}
export const loops = (N: Pve, n: NodeId) => N.nodes[n].cur.filter((i) => i.k === 'bridge' && i.ports.filter((d) => active(N, n, d).length).length > 1).map((i) => i.n);
/** sin VLAN aware, Proxmox fabrica un bridge aparte por cada etiqueta (vmbr0v30) */
export function helpers(N: Pve, n: NodeId, br: string): number[] {
  const b = ifc(N, n, br);
  if (!b || b.aware || !b.ports.length) return [];
  const t = N.vms.filter((v) => v.on && v.node === n).flatMap((v) => v.nics.filter((x) => x.br === br && x.tag).map((x) => x.tag));
  const z = N.sdn.vnets.filter((v) => { const q = zoneOf(N, v.zone); return q?.k === 'vlan' && q.bridge === br; }).map((v) => v.tag);
  return [...new Set([...t, ...z])].sort((a, b) => a - b);
}

// ---------- segmentos: «el mismo dominio de broadcast»
type Seg = string;
export interface Step { p: string; t: number; vx?: boolean }
const brSeg = (N: Pve, n: NodeId, br: string, tag: number): Seg | null => {
  const b = ifc(N, n, br);
  if (b?.k !== 'bridge') return null;
  if (b.aware) return `br|${n}|${br}|${tag || 1}`;
  return !tag ? `br|${n}|${br}|0` : b.ports.length ? `sub|${n}|${br}|${tag}` : null;
};
function vnSeg(N: Pve, n: NodeId, id: string): Seg | null {
  const v = vnetOf(N, id);
  const z = v && zoneOf(N, v.zone);
  if (!z) return null;
  return z.k === 'vlan' ? brSeg(N, n, z.bridge, v!.tag) : `vn|${n}|${id}`;
}
export type NicErr = 'off' | 'nobr' | 'nophys';
export function nicSeg(N: Pve, m: Vm, i: number, n: NodeId = m.node): { seg: Seg | null; err?: NicErr } {
  const x = m.nics[i];
  if (!m.on) return { seg: null, err: 'off' };
  if (vnetOf(N, x.br)) { const s = vnSeg(N, n, x.br); return s ? { seg: s } : { seg: null, err: 'nobr' }; }
  if (ifc(N, n, x.br)?.k !== 'bridge') return { seg: null, err: 'nobr' };
  const s = brSeg(N, n, x.br, x.tag);
  return s ? { seg: s } : { seg: null, err: 'nophys' };
}
/** SW1 → nodo: con qué etiqueta sale la VLAN v por el puerto (0, sin etiqueta) */
export const tagOut = (s: SwPort, v: number): number | null => (s.mode === 'access' ? (v === s.acc ? 0 : null) : !s.allowed.includes(v) ? null : v === s.native ? 0 : v);
/** nodo → SW1: en qué VLAN entra una trama con esa etiqueta */
export const vlanIn = (s: SwPort, t: number): number | null => (s.mode === 'access' ? (t ? null : s.acc) : ((v) => (s.allowed.includes(v) ? v : null))(t || s.native));
const place = (s: Seg) => { const [k, n, b] = s.split('|'); return k === 'sw' ? 'sw' : k === 'if' ? `${n}/host` : `${n}/${b}`; };
function devSeg(N: Pve, n: NodeId, dev: string, t: number): Seg | null {
  if (N.nodes[n].cur.some((i) => (i.k === 'vlan' && i.n === `${dev}.${t}`) || (!t && i.k === 'bond' && i.n === dev && i.ip))) return `if|${n}|${dev}|${t}`;
  const b = N.nodes[n].cur.find((i) => i.k === 'bridge' && i.ports.includes(dev));
  if (!b || uplink(N, n, b.n)?.dev !== dev) return null;
  if (!b.aware && t && helpers(N, n, b.n).includes(t)) return `sub|${n}|${b.n}|${t}`;
  return `br|${n}|${b.n}|${b.aware ? t || 1 : t}`;
}
function edges(N: Pve, s: Seg, vx: boolean): { to: Seg; st: Step[] }[] {
  const [k, a, b, c] = s.split('|');
  const r: { to: Seg; st: Step[] }[] = [];
  if (k === 'sw') {
    for (const n of NODES) for (const d of [...NICS.filter((x) => !bondWith(N, n, x)), ...N.nodes[n].cur.filter((i) => i.k === 'bond').map((i) => i.n)]) {
      const nic = active(N, n, d)[0];
      if (!nic) continue;
      const t = tagOut(N.sw[portOf(n, nic)], +a);
      const to = t === null ? null : devSeg(N, n, d, t);
      if (to) r.push({ to, st: [{ p: `${n}/${nic}`, t: t! }, { p: place(to), t: t! }] });
    }
    return r;
  }
  const n = a as NodeId;
  if (k === 'vn') {
    const v = vnetOf(N, b);
    const z = v && zoneOf(N, v.zone);
    if (!vx || z?.k !== 'vxlan') return r;
    const m = NODES.find((x) => x !== n)!;
    const u = z.peers.includes(NIP[n]) && z.peers.includes(NIP[m]) ? under(N, n, m) : null;
    if (u) r.push({ to: `vn|${m}|${b}`, st: [...u.map((x) => ({ ...x, vx: true })), { p: `${m}/${b}`, t: 0 }] });
    return r;
  }
  const br = k !== 'if' ? ifc(N, n, b) : null;
  const up = k === 'if' ? ((x) => (x ? { dev: b, nic: x } : null))(active(N, n, b)[0]) : uplink(N, n, b);
  if (!up) return r;
  const t = br?.aware && +c === 1 ? 0 : +c;
  const v = vlanIn(N.sw[portOf(n, up.nic)], t);
  if (v !== null) r.push({ to: `sw|${v}`, st: [{ p: `${n}/${up.nic}`, t }, { p: 'sw', t }] });
  return r;
}
/** hasta dónde llega un broadcast que sale de aquí, y por qué camino */
export function flood(N: Pve, from: Seg, vx = true): Map<Seg, Step[]> {
  const m = new Map<Seg, Step[]>([[from, []]]);
  const q = [from];
  while (q.length) {
    const s = q.shift()!;
    for (const e of edges(N, s, vx)) if (!m.has(e.to)) {
      m.set(e.to, [...m.get(s)!, ...e.st]);
      q.push(e.to);
    }
  }
  return m;
}
export const vlansOf = (N: Pve, seg: Seg | null) => (seg ? [...flood(N, seg).keys()].filter((s) => s.startsWith('sw|')).map((s) => +s.slice(3)) : []);

// ---------- quién tiene dirección, y dónde
export interface Ep { id: string; ip: string; net: string; gw: string; seg: Seg | null; pl: string; pre: Step[]; err?: NicErr; mtu: number; nic?: number }
const hostSeg = (N: Pve, n: NodeId, i: Ifc): Seg | null => {
  if (i.k === 'bridge') return `br|${n}|${i.n}|${i.aware ? 1 : 0}`;
  if (i.k === 'bond') return `if|${n}|${i.n}|0`;
  const [d, t] = i.n.split('.');
  const b = ifc(N, n, d);
  return b?.k === 'bridge' ? `br|${n}|${d}|${t}` : b || NICS.includes(d) ? `if|${n}|${d}|${t}` : null;
};
export function epsOf(N: Pve, id: string): Ep[] {
  if (id === 'pc') return [{ id, ip: PC, net: `${PC}/24`, gw: '10.34.99.1', seg: 'sw|99', pl: 'pc', pre: [], mtu: 1500 }];
  if (id in NIP) {
    const n = id as NodeId;
    return [
      ...N.nodes[n].cur.filter((i) => i.ip).map((i) => { const seg = hostSeg(N, n, i); return { id, ip: bare(i.ip), net: i.ip, gw: i.gw, seg, pl: `${n}/host`, pre: seg?.startsWith('br|') ? [{ p: place(seg), t: 0 }] : [], mtu: 1500 }; }),
      ...N.sdn.vnets.filter((v) => zoneOf(N, v.zone)?.k === 'simple' && v.gw && v.cidr).map((v) => ({ id, ip: v.gw, net: `${v.gw}/${v.cidr.split('/')[1]}`, gw: '', seg: `vn|${n}|${v.id}`, pl: `${n}/host`, pre: [{ p: `${n}/${v.id}`, t: 0 }], mtu: 1500 })),
    ];
  }
  const m = vm(N, id);
  return (m?.nics ?? []).map((x, i) => {
    const { seg, err } = nicSeg(N, m!, i);
    const at = `${m!.node}/${x.br}`;
    return { id, ip: bare(x.ip), net: x.ip, gw: x.gw, seg, err, pl: `vm:${id}`, pre: seg ? [{ p: at, t: 0 }, ...(place(seg) !== at ? [{ p: place(seg), t: 0 }] : [])] : [], mtu: x.mtu, nic: i };
  });
}
const rev = (from: string, st: Step[]): Step[] => { const pts = [from, ...st.map((s) => s.p)]; return st.map((s, i) => ({ ...s, p: pts[i] })).reverse(); };
/** camino de una dirección a otra dentro del mismo segmento */
function wire(N: Pve, a: Ep, b: Ep, vx = true): Step[] | null {
  if (!a.seg || !b.seg) return null;
  const f = flood(N, a.seg, vx).get(b.seg);
  return f ? [...a.pre, ...f, ...(b.pre.length ? rev(b.pl, b.pre) : [{ p: b.pl, t: 0 }])].filter((s, i, l) => !i || s.p !== l[i - 1].p) : null;
}
const router = (v: number): Ep => ({ id: 'r1', ip: `10.34.${v}.1`, net: `10.34.${v}.1/24`, gw: '', seg: `sw|${v}`, pl: 'r1', pre: [], mtu: 1500 });
/** por debajo de VXLAN: de la dirección de un nodo a la del otro */
export function under(N: Pve, a: NodeId, b: NodeId): Step[] | null {
  const x = epsOf(N, a).find((e) => e.ip === NIP[a]);
  const y = epsOf(N, b).find((e) => e.ip === NIP[b]);
  return x && y ? wire(N, x, y, false) : null;
}
export const cluster = (N: Pve) => !!under(N, 'pve1', 'pve2');
/** ¿se abre la web de este nodo desde el PC? */
export const web = (N: Pve, n: NodeId) => epsOf(N, n).some((e) => e.net && go(N, 'pc', e.ip, 'ssh').ok);

// ---------- cortafuegos de Proxmox
export type FwWhy = 'dc' | 'vm' | 'nic' | 'rule' | 'policy';
export function fwIn(N: Pve, m: Vm, i: number, src: string, svc: Svc): { pass: boolean; by: FwWhy; rule?: Rule } {
  if (!N.fw.dc) return { pass: true, by: 'dc' };
  const f = N.fw.vms[m.id];
  if (!f?.on) return { pass: true, by: 'vm' };
  if (!m.nics[i].fw) return { pass: true, by: 'nic' };
  const r = f.rules.find((x) => (x.svc === 'any' || x.svc === svc) && (!x.src || inNet(src, x.src)));
  return r ? { pass: r.act === 'ACCEPT', by: 'rule', rule: r } : { pass: false, by: 'policy' };
}

// ---------- mandar algo
export type Code = 'ok' | 'off' | 'nobr' | 'nophys' | 'noip' | 'noarp' | 'nogw' | 'noroute' | 'noback' | 'nosnat' | 'r1' | 'fw' | 'mtu';
export interface Res { ok: boolean; code: Code; why: string; st: Step[]; s: string; d: string; vx: boolean; nat?: string }
const C = (s: string | number) => `<code>${s}</code>`;
export const label = (N: Pve, id: string) => (id === 'pc' ? 'tu PC' : id === 'inet' ? 'Internet' : id in NIP ? id : (vm(N, id)?.name ?? id));
/** por qué lo que sale de aquí no pasa del nodo, si no pasa */
export function stuck(N: Pve, e: Ep): string | null {
  if (!e.seg) return errWhy(N, e);
  if (vlansOf(N, e.seg).length || e.seg.startsWith('sw|')) return null;
  const [k, a, b, c] = e.seg.split('|');
  const n = a as NodeId;
  if (k === 'vn') return zoneOf(N, vnetOf(N, b)!.zone)!.k === 'simple' ? `${C(b)} es de una zona <b>Simple</b>: cada nodo tiene la suya, sin cable entre ellas.` : `${C(b)} es de una zona <b>VXLAN</b>: solo une los nodos entre sí, y no sale al switch.`;
  if (k !== 'if' && !ifc(N, n, b)!.ports.length) return `${C(b)} no tiene puertos: es un switch cerrado dentro de <b>${n}</b>.`;
  const devs = k === 'if' ? [b] : ifc(N, n, b)!.ports;
  const nics = devs.flatMap((d) => (NICS.includes(d) ? [d] : (ifc(N, n, d)?.ports ?? [])));
  const up = nics.filter((x) => link(N, n, x));
  if (!up.length) return `${nics.map(C).join(' y ')} de <b>${n}</b> no tiene${nics.length > 1 ? 'n' : ''} enlace: no hay cable, o el puerto está apagado.`;
  if (up.every((x) => suspended(N, portOf(n, x)))) return `SW1 tiene ${up.map((x) => C(PORTN[portOf(n, x)])).join(' y ')} en un canal LACP, y <b>${n}</b> no habla LACP ahí: los puertos están <b>suspendidos</b>.`;
  const nic = devs.flatMap((d) => active(N, n, d))[0];
  const p = portOf(n, nic);
  const t = k === 'br' && ifc(N, n, b)!.aware && +c === 1 ? 0 : +c;
  if (N.sw[p].mode === 'access') return `Sale con la etiqueta <b>${t}</b>, y ${C(PORTN[p])} es un puerto de <b>acceso</b>: no acepta etiquetas.`;
  return t ? `Sale con la etiqueta <b>${t}</b>, y el trunk de ${C(PORTN[p])} no deja pasar esa VLAN.` : `Sale sin etiqueta. En ${C(PORTN[p])} eso es la VLAN nativa, la <b>${N.sw[p].native}</b>, y el trunk no la deja pasar.`;
}
const errWhy = (N: Pve, e: Ep) => {
  const m = vm(N, e.id)!;
  if (!m) return 'Esa interfaz no cuelga de nada.';
  const x = m.nics[e.nic ?? 0];
  return e.err === 'off' ? `<b>${m.name}</b> está apagada.` : e.err === 'nophys' ? `${C(x.br)} no tiene tarjeta física ni es VLAN aware: Proxmox no puede ponerle la etiqueta ${x.tag}.` : `En <b>${m.node}</b> no existe ${C(x.br)}.`;
};
const vl = (v: number[]) => (v.length ? `la VLAN <b>${v[0]}</b>` : 'ninguna VLAN');
function apart(N: Pve, a: Ep, b: Ep): string {
  const A = stuck(N, a), B = stuck(N, b);
  if (A) return `${label(N, a.id)}: ${A}`;
  if (B) return `Al otro lado, en ${label(N, b.id)}: ${B}`;
  return `${label(N, a.id)} acaba en ${vl(vlansOf(N, a.seg))} y ${label(N, b.id)} en ${vl(vlansOf(N, b.seg))}: no se oyen.`;
}
/** lo que se ve salir aunque nadie conteste: hasta el switch, si el nodo tiene cable */
function shout(N: Pve, e: Ep): Step[] {
  if (!e.seg || e.seg.startsWith('sw|')) return e.pre;
  const [k, a, b, c] = e.seg.split('|');
  if (k === 'vn') return e.pre;
  const n = a as NodeId;
  const nic = k === 'if' ? active(N, n, b)[0] : uplink(N, n, b)?.nic;
  const t = k === 'br' && ifc(N, n, b)!.aware && +c === 1 ? 0 : +c;
  return nic ? [...e.pre, { p: `${n}/${nic}`, t }, { p: 'sw', t }] : e.pre;
}
const allEps = (N: Pve): Ep[] => ['pc', ...NODES, ...N.vms.map((v) => String(v.id))].flatMap((i) => epsOf(N, i));
export const ownerOf = (N: Pve, ip: string) => allEps(N).find((e) => e.ip === ip);
/** `to` es una máquina, un nodo, una dirección o «inet» */
export function go(N: Pve, from: string, to: string, svc: Svc = 'ping'): Res {
  const mine = epsOf(N, from);
  const inet = to === 'inet';
  const theirs = okIp(to) ? allEps(N).filter((e) => e.ip === to) : inet ? [] : epsOf(N, to);
  let a = mine[0];
  let b: Ep | undefined = theirs[0];
  for (const x of mine) for (const y of theirs) if (a === mine[0] && b === theirs[0] && okCidr(x.net) && okIp(y.ip) && inNet(y.ip, x.net)) (a = x), (b = y);
  const d = inet ? '203.0.113.10' : (b?.ip ?? to);
  const R = (code: Code, why: string, st: Step[] = [], o: Partial<Res> = {}): Res => ({ ok: code === 'ok', code, why, st, s: a?.ip ?? '', d, vx: st.some((x) => x.vx), ...o });
  if (!a || !okCidr(a.net)) return R('noip', `<b>${label(N, from)}</b> no tiene una dirección válida.`);
  if (!a.seg) return R(a.err ?? 'nobr', errWhy(N, a));
  if (!inet && !okIp(d)) return R('noip', `<b>${label(N, to)}</b> no tiene una dirección válida.`);
  // en su misma red: pregunta por ARP
  if (!inet && inNet(d, a.net)) {
    const near = theirs.filter((y) => y.ip === d);
    const hit = near.map((y) => ({ y, w: wire(N, a, y) })).find((x) => x.w);
    if (!hit) {
      const g = RV.map(router).find((r) => r.ip === d);
      const w = g && wire(N, a, g);
      if (w) return R('ok', 'R1 contesta.', w);
      return R('noarp', near[0] ? apart(N, a, near[0]) : g ? `R1 no oye la pregunta. ${stuck(N, a) ?? `Sale en ${vl(vlansOf(N, a.seg))}.`}` : `Nadie tiene la dirección ${C(d)} en esta red.`, shout(N, a));
    }
    if (hit.y.err) return R(hit.y.err, errWhy(N, hit.y));
    return last(hit.y, hit.w!, a.ip, inNet(a.ip, hit.y.net));
  }
  // fuera: por la puerta de enlace
  if (!a.gw) return R('nogw', `${C(d)} está en otra red, y <b>${label(N, from)}</b> no tiene puerta de enlace.`);
  if (!inNet(a.gw, a.net)) return R('nogw', `La puerta ${C(a.gw)} no está en la red de ${C(a.net)}: nunca la encuentra.`);
  const host = NODES.flatMap((n) => epsOf(N, n)).map((e) => ({ e, w: e.ip === a.gw && e.seg?.startsWith('vn|') ? wire(N, a, e) : null })).find((x) => x.w);
  if (host) {
    const n = host.e.id as NodeId;
    const v = N.sdn.vnets.find((x) => x.gw === a.gw)!;
    const r = go(N, n, to, svc);
    if (!v.snat) return R('nosnat', `Sale por <b>${n}</b> con su dirección, ${C(a.ip)}. Nadie más conoce esa red, así que la respuesta <b>no sabe volver</b>. Falta el SNAT.`, [...host.w!, ...r.st]);
    return { ...r, why: r.ok ? `<b>${n}</b> hace de router y le pone su propia dirección, ${C(r.s)} (SNAT).` : r.why, st: [...host.w!, ...r.st], s: a.ip, nat: r.s };
  }
  const R1 = RV.map(router).find((r) => r.ip === a.gw);
  const w1 = R1 && wire(N, a, R1);
  if (!w1) return R('nogw', `Su puerta de enlace, ${C(a.gw)}, no contesta. ${stuck(N, a) ?? `Sale en ${vl(vlansOf(N, a.seg))}, y ahí no está.`}`, shout(N, a));
  const v0 = +R1.ip.split('.')[2];
  if (inet) return R('ok', 'R1 lo saca a Internet.', [...w1, { p: 'inet', t: 0 }]);
  const v1 = RV.find((v) => inNet(d, `10.34.${v}.1/24`));
  if (v1 === undefined) return R('noroute', `R1 no conoce la red de ${C(d)}: solo existe dentro de Proxmox.`, w1);
  if (v0 === 40 && v1 === 99) return R('r1', 'R1 no deja pasar del laboratorio a la red de gestión. Y hace bien.', w1);
  const g = router(v1);
  const near = theirs.filter((y) => y.ip === d);
  const hit = near.map((y) => ({ y, w: wire(N, g, y) })).find((x) => x.w);
  if (!hit) return R('noarp', near[0] ? `R1 pregunta por ${C(d)} en la VLAN ${v1} y nadie contesta. ${near[0].seg ? (stuck(N, near[0]) ?? `${label(N, near[0].id)} está en ${vl(vlansOf(N, near[0].seg))}.`) : errWhy(N, near[0])}` : `Nadie tiene la dirección ${C(d)} en la VLAN ${v1}.`, w1);
  return last(hit.y, [...w1, ...hit.w!], a.ip, hit.y.gw === g.ip, hit.y.gw);

  function last(y: Ep, w: Step[], src: string, back: boolean, gw?: string): Res {
    const m = vm(N, y.id);
    if (m) {
      const f = fwIn(N, m, y.nic!, src, svc);
      if (!f.pass) return R('fw', f.by === 'rule' ? `El cortafuegos de Proxmox lo tira delante de <b>${m.name}</b>: hay una regla que dice DROP.` : `El cortafuegos de Proxmox lo tira delante de <b>${m.name}</b>: ninguna regla lo permite, y lo que no se permite se tira.`, w);
    } else if (y.id in NIP && N.fw.dc && !inNet(src, '10.34.99.0/24')) return R('fw', `Con el cortafuegos del centro de datos encendido, <b>${y.id}</b> solo atiende a su red de gestión.`, w);
    if (!back) return R('noback', gw === undefined ? `<b>${label(N, y.id)}</b> cree que ${C(src)} está en otra red: revisa su máscara.` : `Llega, pero <b>${label(N, y.id)}</b> no sabe contestar: su puerta de enlace es ${gw ? C(gw) : '«ninguna»'}.`, w);
    if (svc !== 'ping' && w.some((x) => x.vx) && Math.min(a.mtu, y.mtu) > 1450) return R('mtu', 'El ping pasa porque es pequeño. Un paquete de 1500 bytes, con los 50 de VXLAN encima, <b>no cabe</b> en el cable y se pierde.', w);
    return R('ok', w.some((x) => x.vx) ? 'Va metido dentro de un paquete UDP de un nodo al otro. SW1 solo ve a los nodos hablando.' : w.every((x) => !x.p.includes('/eno')) && w[0]?.p !== 'sw' ? 'No ha salido del servidor: lo ha resuelto el bridge, en memoria.' : `Llega a ${label(N, y.id)}.`, w);
  }
}
/** manda y apunta lo que se vería con tcpdump en cada tarjeta */
export function record(N: Pve, from: string, to: string, svc: Svc): Res {
  const r = go(N, from, to, svc);
  const nics = r.st.filter((s) => s.p.includes('/eno'));
  N.cap = [...N.cap, ...nics.map((s) => ({ nic: s.p, tag: s.t, s: s.vx ? NIP[s.p.slice(0, 4) as NodeId] : r.s, d: r.d, svc, vx: !!s.vx }))].slice(-24);
  return r;
}

// ---------- cambios pendientes
export function lint(ifs: Ifc[]): string[] {
  const r: string[] = [];
  const used: Record<string, string> = {};
  for (const i of ifs) {
    for (const p of i.ports) {
      if (used[p]) r.push(`${p} está a la vez en ${used[p]} y en ${i.n}.`);
      used[p] = i.n;
      if (!NICS.includes(p) && !ifs.some((x) => x.n === p && x.k === 'bond')) r.push(`${i.n}: el puerto ${p} no existe.`);
    }
    if (i.k === 'bond' && !i.ports.length) r.push(`${i.n} no tiene ninguna tarjeta.`);
    if (i.ip && !okCidr(i.ip)) r.push(`${i.n}: escribe la dirección con su máscara, como 10.34.99.11/24.`);
    if (i.gw && !okIp(i.gw)) r.push(`${i.n}: la puerta de enlace no es una dirección.`);
    if (i.k === 'vlan') {
      const [d, t] = i.n.split('.');
      if (!(NICS.includes(d) || ifs.some((x) => x.n === d && x.k !== 'vlan')) || !(+t > 0 && +t < 4095)) r.push(`${i.n}: tiene que ser una interfaz que exista, un punto y la VLAN, como vmbr0.99.`);
      else if (used[d]) r.push(`${i.n}: ${d} está dentro de ${used[d]}. La VLAN va encima de ${used[d]}.`);
    }
  }
  for (const i of ifs) if (i.k === 'vlan' && used[i.n.split('.')[0]] && !r.some((x) => x.startsWith(i.n))) r.push(`${i.n}: ${i.n.split('.')[0]} está dentro de ${used[i.n.split('.')[0]]}. La VLAN va encima de ${used[i.n.split('.')[0]]}.`);
  if (ifs.filter((i) => i.gw).length > 1) r.push('Hay dos puertas de enlace. Un nodo solo puede tener una.');
  if (new Set(ifs.map((i) => i.n)).size < ifs.length) r.push('Hay dos interfaces con el mismo nombre.');
  return r;
}
export function applyNode(N: Pve, n: NodeId): string[] {
  const x = N.nodes[n];
  if (!x.nu) return [];
  const e = lint(x.nu);
  if (e.length) return e;
  x.prev = x.cur;
  x.cur = x.nu;
  x.nu = null;
  return [];
}
export const restore = (N: Pve, n: NodeId) => { const x = N.nodes[n]; if (!x.prev) return false; x.cur = x.prev; x.prev = null; x.nu = null; return true; };
export const okId = (s: string) => /^[a-z][a-z0-9]{0,7}$/.test(s);
export function lintSdn(s: Sdn): string[] {
  const r: string[] = [];
  for (const z of s.zones) {
    if (!okId(z.id)) r.push(`Zona «${z.id}»: hasta 8 letras minúsculas o números, sin guiones.`);
    if (z.k === 'vlan' && !z.bridge) r.push(`La zona ${z.id} necesita un bridge.`);
    if (z.k === 'vxlan' && z.peers.split(/[ ,]+/).filter(okIp).length < 2) r.push(`La zona ${z.id} necesita las direcciones de los nodos (peers).`);
  }
  for (const v of s.vnets) {
    const z = s.zones.find((x) => x.id === v.zone);
    if (!okId(v.id)) r.push(`VNet «${v.id}»: hasta 8 letras minúsculas o números, sin guiones.`);
    if (!z) r.push(`La VNet ${v.id} no tiene zona.`);
    else if (z.k !== 'simple' && !(v.tag > 0 && v.tag < (z.k === 'vlan' ? 4095 : 16777216))) r.push(`La VNet ${v.id} necesita una etiqueta.`);
    if (v.cidr && !okCidr(v.cidr)) r.push(`${v.id}: la subred se escribe como 10.50.0.0/24.`);
    else if (v.gw && (!okIp(v.gw) || !v.cidr || !inNet(v.gw, v.cidr))) r.push(`${v.id}: la puerta tiene que estar dentro de la subred.`);
  }
  const ids = [...s.zones, ...s.vnets].map((x) => x.id);
  if (new Set(ids).size < ids.length) r.push('Hay dos cosas con el mismo nombre.');
  return r;
}
export function applySdn(N: Pve): string[] {
  if (!N.sdnNu) return [];
  const e = lintSdn(N.sdnNu);
  if (e.length) return e;
  N.sdn = N.sdnNu;
  N.sdnNu = null;
  return [];
}

// ---------- mover una máquina en marcha
export type MigCode = 'ok' | 'same' | 'cluster' | 'nobridge';
export function migrate(N: Pve, id: number, to: NodeId): { code: MigCode; why: string } {
  const m = vm(N, id)!;
  if (m.node === to) return { code: 'same', why: `<b>${m.name}</b> ya está en ${to}.` };
  if (!cluster(N)) return { code: 'cluster', why: 'Los dos nodos no se ven por la red de gestión. Sin clúster no se mueve nada.' };
  const miss = m.nics.find((x) => !vnetOf(N, x.br) && ifc(N, to, x.br)?.k !== 'bridge');
  if (miss) return { code: 'nobridge', why: `En <b>${to}</b> no existe ${C(miss.br)}. Proxmox se para antes de mover nada: el bridge tiene que llamarse <b>igual</b> en los dos.` };
  m.node = to;
  return { code: 'ok', why: `<b>${m.name}</b> sigue encendida, ahora en ${to}, con la misma dirección y la misma MAC.` };
}
export function bondState(N: Pve, n: NodeId, name: string) {
  const b = ifc(N, n, name)!;
  const act = active(N, n, name);
  return { b, act, up: b.ports.filter((x) => link(N, n, x)), susp: b.ports.filter((x) => suspended(N, portOf(n, x))), lacp: b.mode === '802.3ad' && act.length > 0 && !!N.sw[portOf(n, act[0])].ch };
}

// ---------- el archivo de verdad
export function ifText(ifs: Ifc[]): string {
  const o = ['auto lo', 'iface lo inet loopback', ''];
  for (const x of NICS) o.push(`iface ${x} inet manual`, '');
  const rank = { bond: 0, bridge: 1, vlan: 2 };
  for (const i of [...ifs].sort((a, b) => rank[a.k] - rank[b.k])) {
    o.push(`auto ${i.n}`, `iface ${i.n} inet ${i.ip ? 'static' : 'manual'}`);
    if (i.ip) o.push(`\taddress ${i.ip}`);
    if (i.gw) o.push(`\tgateway ${i.gw}`);
    if (i.k === 'bond') o.push(`\tbond-slaves ${i.ports.join(' ') || 'none'}`, '\tbond-miimon 100', `\tbond-mode ${i.mode}`, ...(i.mode === '802.3ad' ? ['\tbond-xmit-hash-policy layer2+3'] : i.ports[0] ? [`\tbond-primary ${i.ports[0]}`] : []));
    if (i.k === 'bridge') o.push(`\tbridge-ports ${i.ports.join(' ') || 'none'}`, '\tbridge-stp off', '\tbridge-fd 0', ...(i.aware ? ['\tbridge-vlan-aware yes', '\tbridge-vids 2-4094'] : []));
    o.push('');
  }
  o.push('source /etc/network/interfaces.d/*');
  return o.join('\n');
}
