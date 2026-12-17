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
  /** segundos que le quedan a la concesión DHCP (para valid_lft) */
  lft?: number;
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
  /** el laboratorio decide si se llega a una IP (sustituye la lógica de `route`) */
  reach?: (ip: string, net: SimNet) => RouteRes;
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

export type PingRes = { ok: true; ip: string; ms: number; ttl: number } | { ok: false; why: 'down' | 'no-route' | 'host-unreach' | 'timeout'; from?: string };
export type DnsRes =
  | { ok: true; server: string; answers: { name: string; type: string; value: string; ttl: number }[] }
  | { ok: false; server?: string; why: 'NXDOMAIN' | 'SERVFAIL' | 'timeout' | 'no-server' };
export type TcpRes = 'open' | 'refused' | 'timeout' | 'down' | 'no-route' | 'host-unreach';

export class SimNet {
  s: NetSpec;
  constructor(spec: NetSpec) {
    this.s = spec;
  }
  get i() {
    return this.s.iface;
  }
  /** la interfaz puede mandar tramas */
  linkOk() {
    return this.i.up && this.i.carrier && !!this.i.ip;
  }
  local(ip: string) {
    return !!this.i.ip && this.i.prefix != null && sameNet(ip, this.i.ip, this.i.prefix);
  }
  peer(ip: string): Peer | undefined {
    return this.s.lan.find((p) => p.ip === ip) || this.s.wan.find((p) => p.ip === ip);
  }
  gwOk() {
    const g = this.s.gw;
    if (!g || !this.local(g)) return false;
    const p = this.s.lan.find((x) => x.ip === g);
    return !!p && p.up;
  }
  /** ¿llega un paquete IP a `ip`? (sin mirar ICMP ni puertos) */
  route(ip: string): RouteRes {
    if (ip === '127.0.0.1' || ip === this.i.ip) return { ok: true, ttl: 64, ms: 0.04 };
    if (!this.i.up || !this.i.ip) return { ok: false, why: 'no-route' };
    if (this.s.reach) return this.s.reach(ip, this);
    if (!this.i.carrier) return { ok: false, why: this.local(ip) || this.s.gw ? 'host-unreach' : 'no-route', from: this.i.ip };
    if (this.local(ip)) {
      const p = this.s.lan.find((x) => x.ip === ip);
      if (!p || !p.up) return { ok: false, why: 'host-unreach', from: this.i.ip };
      return { ok: true, ttl: 64, ms: this.s.lanMs ?? 0.6, peer: p };
    }
    if (!this.s.gw || !this.local(this.s.gw)) return { ok: false, why: 'no-route' };
    if (!this.gwOk()) return { ok: false, why: 'host-unreach', from: this.i.ip };
    if (!this.s.internet) return { ok: false, why: 'timeout' };
    const p = this.s.wan.find((x) => x.ip === ip);
    if (!p || !p.up) return { ok: false, why: 'timeout' };
    return { ok: true, ttl: 64 - 1 - (this.s.hops?.length ?? 6), ms: this.s.wanMs ?? 28, peer: p };
  }
  ping(ip: string): PingRes {
    const r = this.route(ip);
    if (!r.ok) return r;
    if (r.peer?.noIcmp) return { ok: false, why: 'timeout' };
    return { ok: true, ip, ms: r.ms, ttl: r.ttl };
  }
  /** resuelve un nombre con el DNS configurado (o el servidor indicado) */
  resolve(name: string, type = 'A', server?: string): DnsRes {
    name = name.replace(/\.$/, '').toLowerCase();
    if (isIp(name)) return { ok: true, server: server ?? this.s.dns[0] ?? '', answers: [{ name, type: 'A', value: name, ttl: 0 }] };
    const srv = server ?? this.s.dns[0];
    if (!srv) return { ok: false, why: 'no-server' };
    const r = this.route(srv);
    const sp = this.peer(srv);
    if (!r.ok || !sp?.dns) return { ok: false, server: srv, why: 'timeout' };
    // la avería de DNS es del servidor de la red local; preguntar a otro sí funciona
    if (this.s.dnsBroken && srv === this.s.dns[0]) return { ok: false, server: srv, why: 'SERVFAIL' };
    const fq = this.s.zone[name] !== undefined ? name : this.s.search && this.s.zone[`${name}.${this.s.search}`] !== undefined ? `${name}.${this.s.search}` : null;
    if (type === 'A') {
      if (!fq) return { ok: false, server: srv, why: 'NXDOMAIN' };
      const v = this.s.zone[fq];
      return { ok: true, server: srv, answers: (Array.isArray(v) ? v : [v]).map((x) => ({ name: fq, type: 'A', value: x, ttl: 300 })) };
    }
    const ex = (this.s.extra?.[name] ?? []).filter((x) => x.type === type);
    if (!ex.length && !fq && !(this.s.extra?.[name])) return { ok: false, server: srv, why: 'NXDOMAIN' };
    return { ok: true, server: srv, answers: ex.map((x) => ({ name, type, value: x.value, ttl: 3600 })) };
  }
  /** nombre → IP mirando primero /etc/hosts */
  lookup(name: string): { ok: true; ip: string; name: string } | { ok: false; why: string } {
    if (isIp(name)) return { ok: true, ip: name, name };
    if (name === 'localhost') return { ok: true, ip: '127.0.0.1', name };
    const h = this.s.hosts?.[name];
    if (h) return { ok: true, ip: h, name };
    const r = this.resolve(name);
    if (!r.ok) return { ok: false, why: r.why };
    return { ok: true, ip: r.answers[0].value, name: r.answers[0].name };
  }
  tcp(ip: string, port: number): TcpRes {
    const r = this.route(ip);
    if (!r.ok) return r.why === 'timeout' ? 'timeout' : r.why;
    if (ip === '127.0.0.1' || ip === this.i.ip) return this.s.listen?.some((l) => l.proto === 'tcp' && l.port === port) ? 'open' : 'refused';
    const p = r.peer!;
    if (p.filtered?.includes(port)) return 'timeout';
    return p.ports?.[port] ? 'open' : 'refused';
  }
  trace(ip: string): { ip: string; name?: string; ms: number | null }[] {
    const out: { ip: string; name?: string; ms: number | null }[] = [];
    if (!this.linkOk()) return out;
    if (this.local(ip)) {
      const r = this.route(ip);
      out.push(r.ok ? { ip, ms: r.ms } : { ip: '*', ms: null });
      return out;
    }
    if (!this.gwOk()) return [{ ip: '*', ms: null }];
    out.push({ ip: this.s.gw!, name: '_gateway', ms: this.s.lanMs ?? 0.6 });
    if (!this.s.internet) {
      for (let k = 0; k < 3; k++) out.push({ ip: '*', ms: null });
      return out;
    }
    for (const h of this.s.hops ?? []) out.push(h.hidden ? { ip: '*', ms: null } : { ip: h.ip, name: h.name, ms: h.ms });
    const r = this.route(ip);
    out.push(r.ok ? { ip, ms: r.ms } : { ip: '*', ms: null });
    return out;
  }
}

/** Red de ejemplo para las guías de comandos: un PC de aula con salida a Internet. */
export function demoSpec(over: Partial<NetSpec> = {}): NetSpec {
  return {
    hostname: 'pc-aula',
    user: 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:3a:1c:07', ip: '192.168.10.23', prefix: 24, up: true, carrier: true, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true, dhcp: true },
    gw: '192.168.10.1',
    dns: ['192.168.10.1'],
    search: 'campus.lab',
    lan: [
      { ip: '192.168.10.1', name: 'router', mac: 'c4:ad:34:10:00:01', up: true, dns: true, ports: { 53: { svc: 'domain' }, 443: { svc: 'https', http: { status: 200, reason: 'OK', server: 'OPNsense' } } } },
      { ip: '192.168.10.10', name: 'web', mac: '52:54:00:aa:10:10', up: true, ports: { 22: { svc: 'ssh' }, 80: { svc: 'http', http: { status: 200, reason: 'OK', server: 'nginx', title: 'Intranet del campus' } } } },
      { ip: '192.168.10.12', name: 'impresora', mac: '00:1b:a9:44:02:12', up: true, ports: { 631: { svc: 'ipp' } } },
      { ip: '192.168.10.30', name: 'pc-profe', mac: '52:54:00:3a:1c:30', up: false },
    ],
    internet: true,
    wan: [
      { ip: '8.8.8.8', up: true, dns: true },
      { ip: '1.1.1.1', up: true, dns: true },
      { ip: '203.0.113.10', name: 'example.com', up: true, ports: { 80: { svc: 'http', http: { status: 301, reason: 'Moved Permanently', server: 'nginx' } }, 443: { svc: 'https', http: { status: 200, reason: 'OK', server: 'nginx', title: 'Example Domain' } } } },
      { ip: '198.51.100.7', name: 'repo.example.org', up: true, ports: { 443: { svc: 'https', http: { status: 200, reason: 'OK', server: 'Apache' } } }, filtered: [22] },
    ],
    zone: {
      'web.campus.lab': '192.168.10.10',
      'router.campus.lab': '192.168.10.1',
      'impresora.campus.lab': '192.168.10.12',
      'example.com': '203.0.113.10',
      'www.example.com': '203.0.113.10',
      'repo.example.org': '198.51.100.7',
    },
    extra: {
      'example.com': [
        { type: 'MX', value: '10 mail.example.com.' },
        { type: 'NS', value: 'ns1.example.com.' },
        { type: 'TXT', value: '"v=spf1 -all"' },
        { type: 'AAAA', value: '2001:db8::10' },
      ],
      'www.example.com': [{ type: 'CNAME', value: 'example.com.' }],
      'campus.lab': [{ type: 'NS', value: 'router.campus.lab.' }],
    },
    hops: [
      { ip: '10.20.0.1', ms: 3.8 },
      { ip: '172.16.4.9', ms: 9.6 },
      { ip: '203.0.113.1', name: 'core1.isp.example', ms: 17.2 },
      { ip: '*', ms: 0, hidden: true },
      { ip: '198.51.100.254', name: 'edge.example.net', ms: 26.9 },
    ],
    listen: [
      { proto: 'tcp', addr: '0.0.0.0', port: 22, proc: 'sshd' },
      { proto: 'tcp', addr: '127.0.0.1', port: 631, proc: 'cupsd' },
      { proto: 'udp', addr: '0.0.0.0', port: 68, proc: 'dhclient' },
    ],
    lanMs: 0.5,
    wanMs: 27,
    ...over,
  };
}
