// Módulo 23: el campus con IPv6. R1 (Cisco) reparte prefijos con sus RA, los equipos se hacen su dirección
// (SLAAC) o la piden (DHCPv6), se buscan con NDP y salen a Internet sin NAT.
import { p6, fmt6, net6, in6, join6, kind6, eui64, hashIid, solicited, mcMac, common6, norm6, read6 } from './ip6';

export const clone = <X>(x: X): X => JSON.parse(JSON.stringify(x));
export type Seg = 'g0' | 'g1' | 'g2' | 'g3';
export interface Addr { ip: string; len: number }
export interface RIf {
  id: Seg; name: string; label: string; mac: string; addrs: Addr[];
  ll?: string; enable?: boolean; shut?: boolean;
  suppress?: boolean; noAuto?: boolean; M?: boolean; O?: boolean; rdnss?: string; pref?: 'high' | 'low'; pool?: string;
  fin?: string; fout?: string;
}
export interface Pool { name: string; prefix?: Addr; dns?: string; domain?: string }
export interface Route { dst: string; len: number; via?: string; dev?: Seg }
export type Proto = 'ipv6' | 'tcp' | 'udp' | 'icmp';
export type W6 = Addr | null;
export const ITYPES = ['packet-too-big', 'echo-request', 'echo-reply', 'nd-ns', 'nd-na', 'router-advertisement', 'router-solicitation', 'time-exceeded', 'destination-unreachable'] as const;
export type IType = (typeof ITYPES)[number];
export interface Ace { seq: number; act: 'permit' | 'deny'; proto: Proto; src: W6; dst: W6; port?: number; est?: boolean; type?: IType; hits: number }
export interface Acl { name: string; aces: Ace[] }
export interface Nb { ip: string; mac: string; st: 'REACHABLE' | 'STALE' }
export type FType = 'RS' | 'RA' | 'DAD' | 'NS' | 'NA';
export interface Frame { n: number; seg: Seg; by: string; type: FType; src: string; dst: string; dmac: string; say: string; f: [string, string][] }
export interface V6 {
  v: 1; ur: boolean; I: RIf[]; routes: Route[]; pools: Pool[]; acls: Acl[];
  H: Record<string, { priv: boolean; rot: number }>;
  guard: string[]; rogue: boolean; v4: boolean;
  cache: Record<string, Nb[]>; cap: Frame[]; seq: number;
  mode: string; swMode: string; term: string;
}
export interface Host { id: string; name: string; seg: Seg; kind: 'pc' | 'phone' | 'laptop' | 'server' | 'cloud'; mac: string; ip?: string; v4: string; open: number[]; os: string }
export const HOSTS: Host[] = [
  { id: 'aula', name: 'PC del aula', seg: 'g0', kind: 'pc', mac: '52:54:00:12:34:10', v4: '10.34.10.21', open: [22], os: 'linux' },
  { id: 'movil', name: 'Móvil Android', seg: 'g0', kind: 'phone', mac: '3a:9c:11:7e:20:44', v4: '10.34.10.77', open: [], os: 'android' },
  { id: 'profe', name: 'Portátil de un profesor', seg: 'g1', kind: 'laptop', mac: '52:54:00:20:00:15', v4: '10.34.20.15', open: [22], os: 'linux' },
  { id: 'moodle', name: 'Moodle', seg: 'g2', kind: 'server', mac: '52:54:00:30:00:20', ip: '2001:db8:34:30::20', v4: '10.34.30.20', open: [22, 443], os: 'linux' },
  { id: 'dns', name: 'Servidor DNS', seg: 'g2', kind: 'server', mac: '52:54:00:30:00:53', ip: '2001:db8:34:30::53', v4: '10.34.30.53', open: [22, 53], os: 'linux' },
  { id: 'web', name: 'example.com', seg: 'g3', kind: 'cloud', mac: '', ip: '2001:db8:cafe::14', v4: '93.184.215.14', open: [443], os: '' },
  { id: 'casa', name: 'Un PC en su casa', seg: 'g3', kind: 'laptop', mac: '', ip: '2001:db8:beef:7::66', v4: '198.51.100.66', open: [], os: 'linux' },
];
export const host = (id: string) => HOSTS.find((h) => h.id === id);
export const ROGUE = { mac: '02:ba:d0:00:00:66', pfx: '2001:db8:bad:1::', ll: 'fe80::bad' };
export const ISP = { ip: '2001:db8:ffff:1::1', ll: 'fe80::1', mac: '00:1b:54:ff:00:01', site: '2001:db8:34::', wan: '2001:db8:ffff:1::2' };
/** lo que mide el enlace más estrecho, el del proveedor hacia las casas */
export const TUN = 1400;
export const PORTS = [{ id: 'gi0/1', long: 'GigabitEthernet0/1', to: 'R1' }, { id: 'fa0/1', long: 'FastEthernet0/1', to: 'PC del aula' }, { id: 'fa0/2', long: 'FastEthernet0/2', to: 'Punto de acceso Wi-Fi' }, { id: 'fa0/3', long: 'FastEthernet0/3', to: 'Toma libre de la pared' }];
export const NAMES: Record<string, { v6?: string; v4: string; to: string }> = {
  'moodle.umcc.cu': { v6: '2001:db8:34:30::20', v4: '10.34.30.20', to: 'moodle' },
  'example.com': { v6: '2001:db8:cafe::14', v4: '93.184.215.14', to: 'web' },
  'viejo.example': { v4: '192.0.2.80', to: 'viejo' },
};
export const ifaces = (): RIf[] => [
  { id: 'g0', name: 'GigabitEthernet0/0', label: 'Aulas', mac: '00:1b:54:34:00:10', addrs: [] },
  { id: 'g1', name: 'GigabitEthernet0/1', label: 'Profesores', mac: '00:1b:54:34:00:20', addrs: [] },
  { id: 'g2', name: 'GigabitEthernet0/2', label: 'Servidores', mac: '00:1b:54:34:00:30', addrs: [] },
  { id: 'g3', name: 'GigabitEthernet0/3', label: 'Internet', mac: '00:1b:54:34:00:ff', addrs: [] },
];
export const blankNet = (): V6 => ({ v: 1, ur: false, I: ifaces(), routes: [], pools: [], acls: [], H: { aula: { priv: false, rot: 0 }, movil: { priv: true, rot: 0 }, profe: { priv: true, rot: 0 } }, guard: [], rogue: false, v4: true, cache: {}, cap: [], seq: 0, mode: 'exec', swMode: 'exec', term: 'aula' });
export const ifc = (N: V6, id: Seg) => N.I.find((i) => i.id === id)!;
export const sh = (id: Seg) => 'Gi0/' + id[1];
export const on6 = (i: RIf) => !i.shut && (!!i.enable || i.addrs.length > 0 || !!i.ll);
export const llOf = (i: RIf) => i.ll ?? join6('fe80::', eui64(i.mac));

// ---------- lo que oye y se configura cada equipo ----------
export interface Ra { by: 'r1' | 'intruso'; ll: string; pfx: (Addr & { A: boolean })[]; M: boolean; O: boolean; rdnss?: string; pref: 'high' | 'medium' | 'low' }
export function rasOn(N: V6, seg: Seg): Ra[] {
  const out: Ra[] = [];
  const i = ifc(N, seg);
  if (seg !== 'g3' && N.ur && on6(i) && !i.suppress && !(seg === 'g0' && N.guard.includes('gi0/1')))
    out.push({ by: 'r1', ll: llOf(i), pfx: i.addrs.map((a) => ({ ip: net6(a.ip, a.len), len: a.len, A: !i.noAuto })), M: !!i.M, O: !!i.O, rdnss: i.rdnss, pref: i.pref ?? 'medium' });
  if (seg === 'g0' && N.rogue && !N.guard.includes('fa0/3')) out.push({ by: 'intruso', ll: ROGUE.ll, pfx: [{ ip: ROGUE.pfx, len: 64, A: true }], M: false, O: false, rdnss: ROGUE.pfx + '66', pref: 'high' });
  return out;
}
export type Src = 'slaac' | 'temp' | 'dhcp' | 'static';
export interface HA { ip: string; len: number; src: Src; by: 'r1' | 'intruso' | '' }
export interface HV { ll: string; addrs: HA[]; gw: { by: 'r1' | 'intruso'; ip: string } | null; dns: string | null; dnsBy: '' | 'ra' | 'dhcp' | 'static'; why: string[]; onlink: Addr[] }
const PREF = { high: 0, medium: 1, low: 2 };
export function hv(N: V6, id: string): HV {
  const h = host(id)!;
  const why: string[] = [];
  const st = N.H[id];
  const ll = join6('fe80::', id === 'aula' || h.ip ? eui64(h.mac || '02:00:00:00:00:66') : hashIid('ll' + id));
  if (h.ip) {
    if (h.seg === 'g3') return { ll, addrs: [{ ip: h.ip, len: 64, src: 'static', by: '' }], gw: null, dns: null, dnsBy: '', why, onlink: [] };
    const net = net6(h.ip, 64);
    const ok = on6(ifc(N, h.seg)) && ifc(N, h.seg).addrs.some((a) => a.ip === net + '1');
    if (!ok) why.push(`Su puerta de enlace es ${net}1, y R1 no la tiene en ${sh(h.seg)}.`);
    return { ll, addrs: [{ ip: h.ip, len: 64, src: 'static', by: '' }], gw: ok ? { by: 'r1', ip: net + '1' } : null, dns: '2001:db8:34:30::53', dnsBy: 'static', why, onlink: [{ ip: net, len: 64 }] };
  }
  const ras = rasOn(N, h.seg);
  const addrs: HA[] = [];
  let dns: string | null = null;
  let dnsBy: HV['dnsBy'] = '';
  const best = [...ras].sort((a, b) => PREF[a.pref] - PREF[b.pref])[0];
  const i = ifc(N, h.seg);
  if (!ras.length) {
    if (h.seg === 'g0' && N.guard.includes('gi0/1')) why.push('El switch tira los RA de R1: el RA Guard está puesto en su puerto.');
    else if (!on6(i)) why.push(`R1 no tiene IPv6 en ${sh(h.seg)}.`);
    else if (!N.ur) why.push('R1 no manda RA: le falta ipv6 unicast-routing.');
    else why.push(`R1 tiene callados los RA en ${sh(h.seg)}.`);
  }
  for (const r of ras) {
    for (const p of r.pfx) {
      if (kind6(p.ip) === 'll') continue;
      if (!p.A) why.push(`El RA dice que con ${p.ip}/${p.len} no se haga la dirección solo.`);
      else if (p.len !== 64) why.push(`El prefijo es /${p.len}: SLAAC solo funciona con /64.`);
      else {
        const eui = id === 'aula' ? eui64(h.mac) : hashIid(p.ip + id);
        addrs.push({ ip: join6(p.ip, eui), len: 64, src: 'slaac', by: r.by });
        if (st.priv) addrs.push({ ip: join6(p.ip, hashIid(`${p.ip}${id}t${st.rot}`)), len: 64, src: 'temp', by: r.by });
      }
    }
    if (r.rdnss && (!dns || r === best)) (dns = r.rdnss), (dnsBy = 'ra');
    if (r.by === 'r1' && (r.M || r.O)) {
      const pool = N.pools.find((p) => p.name === i.pool);
      if (h.os === 'android') why.push('El RA dice que pregunte por DHCPv6, y Android no lo usa.');
      else if (!pool) why.push(`El RA manda a DHCPv6, pero en ${sh(h.seg)} no hay ningún servidor.`);
      else {
        if (r.M && pool.prefix && i.addrs.some((a) => in6(a.ip, pool.prefix!.ip, pool.prefix!.len))) addrs.push({ ip: fmt6((p6(pool.prefix.ip)! & ~0n) | (hashIid('dhcp' + id) & 0xffffffffn)), len: 128, src: 'dhcp', by: 'r1' });
        else if (r.M) why.push(`El pool ${pool.name} no tiene un prefijo de esta red.`);
        if (pool.dns && !dns) (dns = pool.dns), (dnsBy = 'dhcp');
      }
    }
  }
  return { ll, addrs, gw: best ? { by: best.by, ip: best.ll } : null, dns, dnsBy, why, onlink: ras.flatMap((r) => r.pfx.map(({ ip, len }) => ({ ip, len }))) };
}
/** con qué dirección sale para llegar a un destino */
export function pickSrc(v: HV, dst: string): string | null {
  const k = kind6(dst);
  if (k === 'll' || k === 'mc') return v.ll;
  // misma clase, luego el prefijo de quien le hace de puerta, luego el más parecido y, a igualdad, la temporal
  const c = v.addrs.map((a) => ({ a, s: (kind6(a.ip) === k ? 1000 : 0) + (a.by && a.by === v.gw?.by ? 500 : 0) + Math.min(64, common6(a.ip, dst)) * 2 + (a.src === 'temp' ? 1 : 0) }));
  return c.sort((x, y) => y.s - x.s)[0]?.a.ip ?? null;
}
/** la dirección que se enseña de un equipo */
export const mainIp = (N: V6, id: string) => pickSrc(hv(N, id), '2001:db8:cafe::14');
export function ownerOf(N: V6, ip: string, seg?: Seg): string | null {
  for (const h of HOSTS) {
    if (seg && h.seg !== seg) continue;
    const v = hv(N, h.id);
    if (v.addrs.some((a) => a.ip === ip) || (seg && v.ll === ip)) return h.id;
  }
  for (const i of N.I) if (on6(i) && (i.addrs.some((a) => a.ip === ip) || (seg === i.id && llOf(i) === ip))) return 'r1';
  if (ip === ISP.ip || (seg === 'g3' && ip === ISP.ll)) return 'isp';
  if (seg === 'g0' && N.rogue && ip === ROGUE.ll) return 'intruso';
  return null;
}

// ---------- filtros ----------
export interface Pkt { src: string; dst: string; proto: 'tcp' | 'udp' | 'icmp'; sp?: number; dp?: number; ack?: boolean; type?: IType }
const wm = (w: W6, ip: string) => !w || in6(ip, w.ip, w.len);
export const aceHit = (a: Ace, p: Pkt) => (a.proto === 'ipv6' || a.proto === p.proto) && wm(a.src, p.src) && wm(a.dst, p.dst) && (a.port === undefined || a.port === p.dp) && (!a.est || !!p.ack) && (!a.type || a.type === p.type);
export interface Hit { acl: string; at: Seg; dir: 'in' | 'out'; ok: boolean; ace: Ace | null }
export function filter(N: V6, at: Seg, dir: 'in' | 'out', p: Pkt, count = false): Hit | null {
  const i = ifc(N, at);
  const name = dir === 'in' ? i.fin : i.fout;
  const L = N.acls.find((a) => a.name === name);
  if (!name || !L || !L.aces.length) return null;
  const a = L.aces.find((x) => aceHit(x, p)) ?? null;
  if (a && count) a.hits++;
  return { acl: name, at, dir, ace: a, ok: a ? a.act === 'permit' : p.type === 'nd-na' || p.type === 'nd-ns' };
}
/** una lista que termina en «deny ipv6 any any» escrito a mano se lleva por delante a NDP */
export const ndBlocked = (N: V6, at: Seg) => (['nd-ns', 'nd-na'] as const).some((type) => filter(N, at, 'in', { src: 'fe80::1', dst: 'ff02::1:ff00:2', proto: 'icmp', type })?.ok === false);
export const w6 = (w: W6) => (!w ? 'any' : w.len === 128 ? `host ${w.ip}` : `${w.ip}/${w.len}`);
export const aceCmd = (a: Ace) => `${a.act} ${a.proto} ${w6(a.src)} ${w6(a.dst)}${a.port !== undefined ? ` eq ${a.port}` : ''}${a.est ? ' established' : ''}${a.type ? ` ${a.type}` : ''}`;

// ---------- el camino de un paquete ----------
export interface RE { code: 'C' | 'L' | 'S'; dst: string; len: number; via?: string; dev: Seg }
export function rib(N: V6): RE[] {
  const out: RE[] = [];
  for (const i of N.I) if (on6(i)) for (const a of i.addrs) out.push({ code: 'C', dst: net6(a.ip, a.len), len: a.len, dev: i.id }, { code: 'L', dst: a.ip, len: 128, dev: i.id });
  for (const r of N.routes) {
    const dev = r.dev ?? N.I.find((i) => on6(i) && r.via && i.addrs.some((a) => in6(r.via!, a.ip, a.len)))?.id;
    if (dev && on6(ifc(N, dev))) out.push({ code: 'S', dst: r.dst, len: r.len, via: r.via, dev });
  }
  return out;
}
export const lookup = (N: V6, dst: string) => rib(N).filter((r) => in6(dst, r.dst, r.len)).sort((a, b) => b.len - a.len)[0] ?? null;
export type Res = 'ok' | 'noaddr' | 'nogw' | 'nohost' | 'norouting' | 'noroute' | 'badnh' | 'noback' | 'acl' | 'nd' | 'ptb' | 'refused' | 'mitm';
export interface One { path: string[]; res: Res; why: string; hit?: Hit }
const c = (s: string) => `<code>${s}</code>`;
const nm = (id: string) => host(id)?.name ?? { r1: 'R1', isp: 'el proveedor', intruso: 'el intruso' }[id] ?? id;
/** un solo paquete, de un nodo a una dirección */
export function send(N: V6, from: string, p: Pkt, count = false): One {
  const path = [from];
  const end = (res: Res, why: string, hit?: Hit): One => ({ path, res, why, hit });
  const h = host(from);
  const k = kind6(p.dst);
  let inn: Seg | null = null;
  const atR1 = (): One => {
    path.push('r1');
    if (inn) {
      if (inn === 'g3' && ndBlocked(N, 'g3')) return path.pop(), end('nd', `La lista de ${sh('g3')} tira también los avisos de vecinos (nd-ns y nd-na): el proveedor y R1 no se encuentran en el cable.`);
      const f = filter(N, inn, 'in', p, count);
      if (f && !f.ok) return end('acl', `R1 lo tira al entrar por ${sh(inn)}: ${f.ace ? c(aceCmd(f.ace)) : 'ninguna línea lo deja pasar y al final hay un deny'} (lista ${f.acl}).`, f);
    }
    return fromR1();
  };
  const fromR1 = (): One => {
    if (N.I.some((i) => on6(i) && (i.addrs.some((a) => a.ip === p.dst) || (inn === i.id && llOf(i) === p.dst)))) return end('ok', '');
    if (inn && !N.ur) return end('norouting', `R1 no reenvía IPv6: le falta ${c('ipv6 unicast-routing')}.`);
    const r = lookup(N, p.dst);
    if (!r) return end('noroute', `R1 no tiene ruta para ${c(p.dst)}.`);
    if (inn || from !== 'r1') {
      const f = filter(N, r.dev, 'out', p, count);
      if (f && !f.ok) return end('acl', `R1 lo tira al salir por ${sh(r.dev)} (lista ${f.acl}).`, f);
    }
    if (r.dev === 'g3') {
      if (r.code !== 'S' && p.dst !== ISP.ip) return end('nohost', `Nadie tiene ${c(p.dst)} en el cable del proveedor.`);
      if (r.via && r.via !== ISP.ip && r.via !== ISP.ll) return end('badnh', `El siguiente salto de la ruta, ${c(r.via)}, no existe: el proveedor es ${c(ISP.ip)}.`);
      if (ndBlocked(N, 'g3')) return end('nd', `La lista de ${sh('g3')} tira las respuestas de los vecinos (nd-na): R1 no averigua la MAC del proveedor.`);
      path.push('isp');
      return atIsp();
    }
    const o = ownerOf(N, p.dst, r.dev);
    if (r.via || !o) return end('nohost', `Nadie contesta por ${c(p.dst)} en ${ifc(N, r.dev).label.toLowerCase()}.`);
    path.push(o);
    return end('ok', '');
  };
  const atIsp = (): One => {
    if (p.dst === ISP.ip) return end('ok', '');
    if (in6(p.dst, ISP.site, 48) || p.dst === ISP.wan) {
      if (from !== 'isp' && inn && inn !== 'g3') return end('nohost', `El proveedor le devolvería ese paquete a R1: ${c(p.dst)} es del campus y R1 no la tiene.`);
      if (!on6(ifc(N, 'g3')) || !ifc(N, 'g3').addrs.some((a) => a.ip === ISP.wan)) return end('noback', `El proveedor manda lo del campus a ${c(ISP.wan)}, y R1 no la tiene en ${sh('g3')}.`);
      inn = 'g3';
      return atR1();
    }
    const o = HOSTS.find((x) => x.seg === 'g3' && x.ip === p.dst);
    if (!o) return end('noback', k === 'ula' ? `${c(p.dst)} es una dirección local (fd…): en Internet no hay camino hasta ella.` : `En Internet nadie sabe llegar a ${c(p.dst)}.`);
    path.push(o.id);
    return end('ok', '');
  };
  if (from === 'isp') return atIsp();
  if (from === 'r1') return fromR1();
  if (h!.seg === 'g3') {
    path.push('isp');
    return atIsp();
  }
  const v = hv(N, from);
  if (k === 'll' || v.onlink.some((o) => in6(p.dst, o.ip, o.len))) {
    const o = ownerOf(N, p.dst, h!.seg);
    if (!o) return end('nohost', `Pregunta por ${c(p.dst)} en su red y no contesta nadie.`);
    if (o === 'r1') return (inn = h!.seg), atR1();
    path.push(o);
    return end('ok', '');
  }
  if (!v.gw) return end('nogw', `${h!.name} no tiene puerta de enlace. ${v.why[0] ?? ''}`);
  inn = h!.seg;
  if (v.gw.by === 'intruso') path.push('intruso');
  return atR1();
}

// ---------- una conversación ----------
export type What = 'ping' | 'web' | 'ssh';
export const PORT: Record<What, number> = { ping: 0, web: 443, ssh: 22 };
export interface Trip { from: string; to: string | null; dst: string; src: string; what: What; ok: boolean; res: Res; why: string; go: One; back: One | null; big?: boolean; ptb?: One }
export function trip(N: V6, from: string, dst0: string, what: What, count = false): Trip {
  const dst = norm6(dst0);
  const h = host(from);
  const to = HOSTS.find((x) => hv(N, x.id).addrs.some((a) => a.ip === dst) || (h && x.seg === h.seg && hv(N, x.id).ll === dst))?.id ?? null;
  const v = h ? hv(N, from) : null;
  let src: string | null = v ? pickSrc(v, dst) : null;
  if (from === 'r1') {
    const r = lookup(N, dst);
    src = r ? (ifc(N, r.dev).addrs[0]?.ip ?? null) : (N.I.flatMap((i) => i.addrs)[0]?.ip ?? null);
  }
  const base = { from, to, dst, src: src ?? '::', what };
  const no = (res: Res, why: string, path = [from]): Trip => ({ ...base, ok: false, res, why, go: { path, res, why }, back: null });
  if (!src) return no('noaddr', `${nm(from)} solo tiene su dirección ${c('fe80::')}, que no sale de su cable. ${v?.why[0] ?? ''}`);
  const port = PORT[what];
  const e = 51000;
  const q: Pkt = what === 'ping' ? { src, dst, proto: 'icmp', type: 'echo-request' } : { src, dst, proto: 'tcp', sp: e, dp: port };
  const a: Pkt = what === 'ping' ? { src: dst, dst: src, proto: 'icmp', type: 'echo-reply' } : { src: dst, dst: src, proto: 'tcp', sp: port, dp: e, ack: true };
  const go = send(N, from, q, count);
  const fail = (res: Res, why: string, x: Partial<Trip> = {}): Trip => ({ ...base, ok: false, res, why, go, back: null, ...x });
  if (go.path.includes('intruso')) return fail('mitm', `Sale por <b>el intruso</b>: su RA tiene más preferencia que el de R1, y el equipo lo ha cogido como puerta de enlace. Puede leerlo, cambiarlo o tirarlo.`);
  if (go.res !== 'ok') return fail(go.res, go.why);
  const end = go.path.at(-1)!;
  if (end === from) return { ...base, ok: true, res: 'ok', why: 'Es él mismo.', go, back: null };
  // entre direcciones de enlace local se contesta por el mismo cable, sin mirar rutas
  const back: One = kind6(dst) === 'll' ? { path: [...go.path].reverse(), res: 'ok', why: '' } : send(N, end, a, count);
  if (back.res !== 'ok') return fail(back.res, `Llega a ${nm(end)}, pero la respuesta se pierde. ${back.why}`, { back });
  if (what !== 'ping' && !(host(end)?.open ?? []).includes(port)) return fail('refused', `Llega a ${nm(end)}, que contesta que ahí no hay nadie escuchando en el puerto ${port}.`, { back });
  if (what === 'web' && from === 'casa') {
    // la página va en paquetes de 1500 y el tramo del proveedor es más estrecho
    const ptb = send(N, 'isp', { src: ISP.ip, dst, proto: 'icmp', type: 'packet-too-big' }, count);
    if (ptb.res !== 'ok') return fail('ptb', `Conecta, pero la página no llega. Los paquetes de 1500 no caben en el tramo de ${TUN}, el proveedor avisa con un <b>Packet Too Big</b> y R1 tira el aviso: ${nm(end)} no se entera nunca.`, { back, big: true, ptb });
    return { ...base, ok: true, res: 'ok', why: `Conecta. Un tramo es más estrecho (${TUN}): el proveedor avisa con un <b>Packet Too Big</b>, ${nm(end)} manda paquetes más pequeños y la página carga.`, go, back, big: true, ptb };
  }
  const same = go.path.length === 2 && end !== 'r1';
  return { ...base, ok: true, res: 'ok', why: same ? `Los dos están en la misma red: se hablan directamente, sin pasar por R1.` : `${nm(from)} (${c(src)}) llega a ${nm(end)} y le contestan. ${end === 'web' || end === 'casa' || from === 'casa' ? 'Con su propia dirección de punta a punta: aquí no hay NAT.' : ''}`, go, back };
}
export const dstOf = (N: V6, to: string): string | null => (to === 'r1' ? (ifc(N, 'g0').addrs[0]?.ip ?? null) : host(to) ? mainIp(N, to) : to);
export const can = (N: V6, from: string, to: string, what: What = 'ping') => {
  const d = dstOf(N, to);
  return !!d && trip(N, from, d, what).ok;
};

// ---------- abrir una web por su nombre ----------
export interface Browse { from: string; name: string; dns: 'v6' | 'v4' | null; via: 'v6' | 'v4' | null; ok: boolean; why: string; t6: Trip | null; slow: boolean; evil?: boolean }
export function browse(N: V6, from: string, name: string, count = false): Browse {
  const x = NAMES[name];
  const v = hv(N, from);
  const evil = !!v.dns && in6(v.dns, ROGUE.pfx, 64);
  const d6 = !!v.dns && (evil || (() => { const s = send(N, from, { src: pickSrc(v, v.dns!) ?? '::', dst: v.dns!, proto: 'udp', sp: 50000, dp: 53 }); return !!pickSrc(v, v.dns!) && s.res === 'ok' && s.path.at(-1) === 'dns'; })());
  const v4 = N.v4 || host(from)!.seg === 'g3';
  const dns = d6 ? 'v6' : v4 ? 'v4' : null;
  const r = { from, name, dns, t6: null, slow: false } as const;
  if (!x) return { ...r, via: null, ok: false, why: `El DNS dice que ${c(name)} no existe.` };
  if (!dns) return { ...r, via: null, ok: false, why: v.addrs.length ? `Tiene dirección IPv6, pero <b>nadie le ha dicho qué DNS usar</b>${v.dns ? ' que funcione' : ''}: no puede traducir ${c(name)}.` : `No tiene ni dirección IPv6 ni IPv4. ${v.why[0] ?? ''}` };
  if (evil) return { ...r, via: null, ok: false, evil: true, why: `Le pregunta al DNS que anuncia <b>el intruso</b>: le dirá la dirección que él quiera.` };
  const t6 = x.v6 && pickSrc(v, x.v6) ? trip(N, from, x.v6, 'web', count) : null;
  if (t6?.ok) return { ...r, t6, via: 'v6', ok: true, why: `${c(name)} tiene registro AAAA y hay camino: entra por <b>IPv6</b>.` };
  if (v4) return { ...r, t6, via: 'v4', ok: true, slow: !!t6, why: !x.v6 ? `${c(name)} no tiene registro AAAA, solo A: entra por <b>IPv4</b>.` : t6 ? `Prueba por IPv6 y no va (${t6.why.replace(/\.$/, '')}). Al cuarto de segundo prueba con <b>IPv4</b>, y entra.` : `No tiene dirección IPv6 con la que salir: entra por <b>IPv4</b>.` };
  return { ...r, t6, via: null, ok: false, why: !x.v6 ? `${c(name)} solo existe en IPv4, y este equipo ya no tiene IPv4. Haría falta un <b>NAT64</b>.` : (t6?.why ?? `No tiene dirección IPv6. ${v.why[0] ?? ''}`) };
}

// ---------- NDP: lo que se ve en el cable ----------
const push = (N: V6, f: Omit<Frame, 'n'>) => (N.cap = [...N.cap.slice(-23), { ...f, n: ++N.seq }]);
const learn = (N: V6, who: string, ip: string, mac: string) => (N.cache[who] = [...(N.cache[who] ?? []).filter((x) => x.ip !== ip).map((x) => ({ ...x, st: 'STALE' as const })), { ip, mac, st: 'REACHABLE' }]);
export const macOf = (N: V6, id: string, seg: Seg) => (id === 'r1' ? ifc(N, seg).mac : id === 'isp' ? ISP.mac : id === 'intruso' ? ROGUE.mac : host(id)!.mac);
/** ¿quién tiene esta dirección? Pregunta y respuesta */
export function resolve(N: V6, who: string, ip: string, seg: Seg): Frame[] {
  if ((N.cache[who] ?? []).some((x) => x.ip === ip)) {
    const o = N.cache[who].find((x) => x.ip === ip)!;
    learn(N, who, ip, o.mac);
    return [];
  }
  const n0 = N.seq;
  const v = who === 'r1' ? null : hv(N, who);
  const src = v ? (pickSrc(v, ip) ?? v.ll) : kind6(ip) === 'll' ? llOf(ifc(N, seg)) : (ifc(N, seg).addrs[0]?.ip ?? llOf(ifc(N, seg)));
  const sn = solicited(ip);
  const mac = macOf(N, who, seg);
  push(N, { seg, by: who, type: 'NS', src, dst: sn, dmac: mcMac(sn), say: `¿Quién tiene ${ip}?`, f: [['Tipo ICMPv6', '135, Neighbor Solicitation'], ['Pregunta por', ip], ['Mi MAC', mac]] });
  const o = ownerOf(N, ip, seg);
  if (o) {
    const m = macOf(N, o, seg);
    push(N, { seg, by: o, type: 'NA', src: ip, dst: src, dmac: mac, say: `Yo. Mi MAC es ${m}`, f: [['Tipo ICMPv6', '136, Neighbor Advertisement'], ['Dirección', ip], ['Su MAC', m], ['Banderas', `${o === 'r1' ? 'R (router), ' : ''}S (te contesto), O (apúntala)`]] });
    learn(N, who, ip, m);
    learn(N, o, src, mac);
  }
  return N.cap.filter((x) => x.n > n0);
}
/** lo que hay que preguntar en cada cable para que el paquete de ida llegue */
export function ndpFor(N: V6, t: Trip): Frame[] {
  const h = host(t.from);
  if (!h || h.seg === 'g3' || t.src === '::') return [];
  const v = hv(N, t.from);
  const direct = kind6(t.dst) === 'll' || v.onlink.some((o) => in6(t.dst, o.ip, o.len));
  const nh = direct ? t.dst : v.gw?.ip;
  const out = nh ? resolve(N, t.from, nh, h.seg) : [];
  const last = t.go.path.at(-1)!;
  const d = host(last);
  if (!direct && d && d.seg !== 'g3' && d.id !== t.from && t.go.path.includes('r1')) out.push(...resolve(N, 'r1', t.dst, d.seg));
  return out;
}
/** enchufar un equipo: RS, RA y la comprobación de que nadie más tiene su dirección */
export function connect(N: V6, id: string): Frame[] {
  const h = host(id)!;
  const n0 = N.seq;
  const v = hv(N, id);
  delete N.cache[id];
  const dad = (ip: string) => push(N, { seg: h.seg, by: id, type: 'DAD', src: '::', dst: solicited(ip), dmac: mcMac(solicited(ip)), say: `¿Alguien tiene ya ${ip}?`, f: [['Tipo ICMPv6', '135, Neighbor Solicitation'], ['Pregunta por', ip], ['Origen', ':: (todavía no puedo usarla)'], ['Si nadie contesta', 'me la quedo']] });
  dad(v.ll);
  push(N, { seg: h.seg, by: id, type: 'RS', src: v.ll, dst: 'ff02::2', dmac: mcMac('ff02::2'), say: '¿Hay algún router por aquí?', f: [['Tipo ICMPv6', '133, Router Solicitation'], ['Para', 'todos los routers del cable']] });
  for (const r of rasOn(N, h.seg)) {
    push(N, { seg: h.seg, by: r.by, type: 'RA', src: r.ll, dst: 'ff02::1', dmac: mcMac('ff02::1'), say: `Soy un router. ${r.pfx.length ? `El prefijo es ${r.pfx.map((p) => `${p.ip}/${p.len}`).join(' y ')}` : 'No doy prefijo'}`, f: [['Tipo ICMPv6', '134, Router Advertisement'], ...r.pfx.map((p) => ['Prefijo', `${p.ip}/${p.len}, A=${p.A ? 1 : 0}`] as [string, string]), ['M (dirección por DHCPv6)', r.M ? '1' : '0'], ['O (lo demás por DHCPv6)', r.O ? '1' : '0'], ['DNS', r.rdnss ?? 'no lo dice'], ['Preferencia', { high: 'alta', medium: 'media', low: 'baja' }[r.pref]], ['Puerta de enlace', r.ll]] });
    learn(N, id, r.ll, macOf(N, r.by, h.seg));
  }
  for (const a of v.addrs) dad(a.ip);
  return N.cap.filter((x) => x.n > n0);
}
export { read6 };
