// Diagnóstico avanzado (módulo 29): una red con averías donde cada paquete deja rastro por donde pasa.
// Puro y determinista: las pérdidas no son al azar, caen siempre en el mismo sitio.

export type NId = 'ana' | 'luis' | 'r1' | 'r2' | 'r3' | 'srv' | 'dns' | 'x99';
export type RId = 'r1' | 'r2' | 'r3';
export type LId = 'la' | 'l2' | 'l3' | 'l5';
export type Who = 'ana' | 'luis';
export interface Link { up: boolean; mtu: number; loss: number; ms: number; half: boolean }
export interface Cfg {
  gw: string;
  la: Link; l2: Link; l3: Link; l5: Link;
  /** por dónde manda cada router: R1 y R2 hacia los servidores, R3 hacia el aula. '' = no tiene ruta */
  r1: 'r2' | 'r3' | ''; r2: 'r3' | 'r1' | ''; r3: 'r2' | 'r1' | '';
  /** manda avisos de «no cabe» y «no hay ruta» */
  ptb: Record<RId, boolean>;
  /** contesta cuando a un paquete se le acaba el TTL */
  ttl: Record<RId, boolean>;
  /** R2 contesta a pocos ICMP por segundo */
  lim: boolean;
  /** ajuste de MSS en el enlace entre edificios; 0 = sin ajustar */
  mss: number;
  /** R2 es un cortafuegos con estado */
  state: boolean;
  /** R3 tira el 443 */
  fw: boolean;
  /** R3 deja pasar el ping hacia los servidores */
  echo: boolean;
  web: 'ok' | 'stop' | 'slow' | 'e500';
  dns: 'ok' | 'stop' | 'slow' | 'bad';
}
export interface Dg { v: 1; c: Cfg; /** cómo estaba al empezar */ base: Cfg; /** un caso: no se ve lo que pasa */ blind: boolean; dx: Cause[]; term: string; pt: NId; from: Who }

export const NN: Record<NId, string> = { ana: 'Ana', luis: 'Luis', r1: 'R1', r2: 'R2', r3: 'R3', srv: 'Servidor web', dns: 'Servidor DNS', x99: 'nadie' };
export const LN: Record<LId, string> = { la: 'el cable de Ana', l2: 'R1 con R2', l3: 'el enlace entre edificios', l5: 'el enlace de reserva' };
export const IP: Record<NId, string> = { ana: '10.34.10.21', luis: '10.34.10.22', r1: '10.34.10.1', r2: '10.34.0.2', r3: '10.34.0.6', srv: '10.34.30.10', dns: '10.34.30.53', x99: '10.34.30.99' };
export const GW = '10.34.10.1';
export const HOST = 'notas.umcc.lab';
export const PTS: NId[] = ['ana', 'r1', 'r2', 'r3', 'srv'];
const ALIAS: Record<string, NId> = { '10.34.0.1': 'r1', '10.34.0.9': 'r1', '10.34.0.5': 'r2', '10.34.0.10': 'r3', '10.34.30.1': 'r3' };
export const nodeOf = (ip: string): NId | undefined => ALIAS[ip] ?? (Object.keys(IP) as NId[]).find((k) => IP[k] === ip);
/** la dirección con la que contesta un router depende de por dónde le entra */
export const hopIp = (n: NId, prev: NId): string => (n === 'r1' ? (prev === 'r2' ? '10.34.0.1' : prev === 'r3' ? '10.34.0.9' : GW) : n === 'r2' ? (prev === 'r3' ? '10.34.0.5' : '10.34.0.2') : n === 'r3' ? (prev === 'r1' ? '10.34.0.10' : prev === 'r2' ? '10.34.0.6' : '10.34.30.1') : IP[n]);
const MACS: Record<NId, string> = { ana: '52:54:00:10:00:21', luis: '52:54:00:10:00:22', r1: '00:00:5e:00:01:10', r2: '00:1a:2b:00:00:02', r3: '00:1a:2b:00:00:03', srv: '52:54:00:30:00:10', dns: '52:54:00:30:00:53', x99: '' };
export const macOf = (n: NId) => MACS[n];
const isR = (n: NId): n is RId => n === 'r1' || n === 'r2' || n === 'r3';
const A = (n: NId) => n === 'ana' || n === 'luis';

export const link0 = (o: Partial<Link> = {}): Link => ({ up: true, mtu: 1500, loss: 0, ms: 0.3, half: false, ...o });
export const cfg0 = (): Cfg => ({ gw: GW, la: link0(), l2: link0({ ms: 0.6 }), l3: link0({ ms: 4 }), l5: link0({ ms: 22 }), r1: 'r2', r2: 'r3', r3: 'r2', ptb: { r1: true, r2: true, r3: true }, ttl: { r1: true, r2: true, r3: true }, lim: false, mss: 0, state: false, fw: false, echo: true, web: 'ok', dns: 'ok' });
const GOOD = link0();
const lid = (a: NId, b: NId): LId | '' => { const k = [a, b].sort().join('-'); return k === 'ana-r1' ? 'la' : k === 'r1-r2' ? 'l2' : k === 'r2-r3' ? 'l3' : k === 'r1-r3' ? 'l5' : ''; };
export const linkOf = (c: Cfg, a: NId, b: NId): Link => { const l = lid(a, b); return l ? c[l] : GOOD; };
export const lossOf = (l: Link) => (l.half ? Math.max(12, l.loss) : l.loss);

/** el siguiente salto; '' si no sabe por dónde */
export function next(c: Cfg, at: NId, to: NId): NId | '' {
  if (at === 'ana') return c.gw === GW ? 'r1' : '';
  if (at === 'luis') return 'r1';
  if (at === 'r1') return A(to) || to === 'r2' ? to : c.r1;
  if (at === 'r2') return A(to) || to === 'r1' ? 'r1' : to === 'r3' ? 'r3' : c.r2;
  if (at === 'r3') return A(to) || to === 'r1' ? c.r3 : to;
  return 'r3';
}
/** los nodos por los que pasaría, sin contar pérdidas ni cortafuegos */
export function route(c: Cfg, from: NId, to: NId): NId[] {
  const l: NId[] = [from];
  while (l.at(-1) !== to && l.length < 9) { const n = next(c, l.at(-1)!, to); if (!n) break; l.push(n); }
  return l;
}

// ---------- paquetes
export type Die = 'gw' | 'down' | 'noroute' | 'nohost' | 'ttl' | 'big' | 'loss' | 'fw' | 'state' | 'echo';
export interface Pkt {
  id: number; from: NId; to: NId; src: string; dst: string;
  proto: 'ARP' | 'DNS' | 'TCP' | 'TLS' | 'HTTP' | 'ICMP' | 'UDP';
  sp: number; dp: number; f: string; seq: number; ack: number; len: number; mss: number;
  /** tamaño del paquete IP entero */
  size: number; df: boolean; ttl: number; info: string; icmp: number;
  /** cuándo pasó por cada sitio, en ms */
  way: { n: NId; t: number }[];
  dead: { at: NId; code: Die; mtu: number } | null;
}
type Spec = Partial<Pick<Pkt, 'proto' | 'sp' | 'dp' | 'f' | 'seq' | 'ack' | 'len' | 'mss' | 'size' | 'df' | 'ttl' | 'info' | 'icmp' | 'src'>>;
export interface Tx { ok: boolean; t: number; code: Die | ''; at: NId; mtu: number; p: Pkt }

export class Sim {
  pk: Pkt[] = [];
  private acc: Record<string, number> = {};
  conn = { syn: false, sa: false };
  constructor(public c: Cfg) {}
  private lost(l: LId | '', pct: number): boolean {
    if (!l || !pct) return false;
    const was = this.acc[l] ?? 55;
    this.acc[l] = was + pct;
    return Math.floor((was + pct) / 100) > Math.floor(was / 100);
  }
  tx(t: number, from: NId, to: NId, s: Spec): Tx {
    const c = this.c;
    const p: Pkt = { id: this.pk.length, from, to, src: IP[from], dst: IP[to], proto: 'TCP', sp: 0, dp: 0, f: '', seq: 0, ack: 0, len: 0, mss: 0, size: 40 + (s.len ?? 0), df: true, ttl: 64, info: '', icmp: 0, way: [{ n: from, t }], dead: null, ...s };
    this.pk.push(p);
    let at = from, ttl = p.ttl;
    const die = (code: Die, mtu = 0): Tx => { p.dead = { at, code, mtu }; return { ok: false, t, code, at, mtu, p }; };
    for (;;) {
      if (at === to) return { ok: true, t, code: '', at, mtu: 0, p };
      if (isR(at) && at !== from) {
        if (ttl <= 1) return die('ttl');
        ttl--;
        if (at === 'r3' && !A(to)) {
          if (c.fw && p.dp === 443) return die('fw');
          if (!c.echo && to === 'srv' && (p.icmp === 8 || p.proto === 'UDP')) return die('echo');
        }
        if (at === 'r2' && c.state && p.f) {
          if (p.f === 'S') this.conn.syn = true;
          else if (p.f === 'SA') { if (!this.conn.syn) return die('state'); this.conn.sa = true; }
          else if (!this.conn.sa) return die('state');
        }
      }
      const n = next(c, at, to);
      if (!n) return die(isR(at) ? 'noroute' : 'gw');
      if (n === 'x99') { t += 3000; return die('nohost'); }
      const L = linkOf(c, at, n), l = lid(at, n);
      if (!L.up) return die('down');
      if (p.size > L.mtu && p.df) return die('big', L.mtu);
      if (l === 'l3' && c.mss && p.mss) p.mss = Math.min(p.mss, c.mss);
      if (this.lost(l, lossOf(L))) return die('loss');
      t += L.ms;
      at = n;
      p.way.push({ n, t });
    }
  }
  /** el aviso que manda un router cuando tira algo. null si se calla, o si el aviso no llega */
  err(r: Tx): Tx | null {
    if (!isR(r.at) || !['ttl', 'big', 'noroute', 'nohost'].includes(r.code)) return null;
    if (r.code === 'ttl' ? !this.c.ttl[r.at] : !this.c.ptb[r.at]) return null;
    const prev = r.p.way.at(-2)?.n ?? r.p.from;
    const info = { ttl: 'Time-to-live exceeded in transit', big: `Destination unreachable (Fragmentation needed), next-hop MTU ${r.mtu}`, noroute: 'Destination unreachable (Network unreachable)', nohost: 'Destination unreachable (Host unreachable)' }[r.code as 'ttl'];
    const e = this.tx(r.t + 0.05, r.at, r.p.from, { proto: 'ICMP', icmp: r.code === 'ttl' ? 11 : 3, size: 68, info, src: hopIp(r.at, prev) });
    return e.ok ? e : null;
  }
}

// ---------- ping, traceroute, mtr
export interface PRow { seq: number; ok: boolean; ms: number; code: Die | 'local' | ''; by: string; mtu: number }
export interface Ping { rows: PRow[]; ok: boolean; loss: number; avg: number; pk: Pkt[] }
export function ping(c: Cfg, from: NId, to: NId, o: { size?: number; df?: boolean; count?: number } = {}): Ping {
  const s = new Sim(c);
  const data = o.size ?? 56, n = o.count ?? 4;
  const rows: PRow[] = [];
  for (let i = 1; i <= n; i++) {
    const t0 = (i - 1) * 1000;
    if (data + 28 > 1500 && o.df) { rows.push({ seq: i, ok: false, ms: 0, code: 'local', by: '', mtu: 1500 }); continue; }
    const q = s.tx(t0, from, to, { proto: 'ICMP', icmp: 8, size: data + 28, df: !!o.df, info: `Echo (ping) request  seq=${i}` });
    if (!q.ok) { const e = s.err(q); rows.push({ seq: i, ok: false, ms: 0, code: q.code, by: e ? e.p.src : '', mtu: q.mtu }); continue; }
    const a = s.tx(q.t + 0.05, to, from, { proto: 'ICMP', icmp: 0, size: data + 28, df: !!o.df, info: `Echo (ping) reply    seq=${i}`, src: q.p.dst });
    if (!a.ok) s.err(a);
    rows.push({ seq: i, ok: a.ok, ms: a.t - t0, code: a.code, by: '', mtu: a.mtu });
  }
  const g = rows.filter((r) => r.ok);
  return { rows, ok: g.length > 0, loss: Math.round((100 * (n - g.length)) / n), avg: g.length ? g.reduce((x, r) => x + r.ms, 0) / g.length : 0, pk: s.pk };
}
export type Mode = 'udp' | 'icmp' | 'tcp';
export interface Hop { n: number; node: NId | ''; ip: string; ms: (number | null)[] }
export function trace(c: Cfg, from: NId, to: NId, mode: Mode = 'udp'): { hops: Hop[]; ok: boolean; pk: Pkt[] } {
  const s = new Sim({ ...c, la: { ...c.la, loss: 0, half: false }, l2: { ...c.l2, loss: 0 }, l3: { ...c.l3, loss: 0 }, l5: { ...c.l5, loss: 0 } });
  const hops: Hop[] = [];
  let ok = false, mute = 0;
  for (let n = 1; n <= 12 && !ok && mute < 4; n++) {
    const h: Hop = { n, node: '', ip: '', ms: [] };
    for (let k = 0; k < 3; k++) {
      const t0 = n * 100 + k * 10;
      const q = s.tx(t0, from, to, { ttl: n, df: false, size: 60, ...(mode === 'icmp' ? { proto: 'ICMP', icmp: 8, info: `Echo (ping) request  ttl=${n}` } : mode === 'udp' ? { proto: 'UDP', sp: 40000 + n, dp: 33433 + n, info: `${40000 + n} → ${33433 + n} Len=32` } : { proto: 'TCP', f: 'S', sp: 52000 + n, dp: 443, info: '' }) });
      s.conn = { syn: false, sa: false };
      if (q.ok) {
        const web = to === 'srv' && c.web !== 'stop';
        const a = s.tx(q.t + 0.05, to, from, mode === 'icmp' ? { proto: 'ICMP', icmp: 0, size: 60, info: 'Echo (ping) reply' } : mode === 'udp' ? { proto: 'ICMP', icmp: 3, size: 60, info: 'Destination unreachable (Port unreachable)' } : { proto: 'TCP', f: web ? 'SA' : 'R', sp: 443, dp: 52000 + n });
        if (a.ok || (a.code === 'state' && mode === 'tcp')) { h.node = to; h.ip = q.p.dst; ok = ok || a.ok; }
        h.ms.push(a.ok ? a.t - t0 : null);
      } else {
        const e = q.code === 'ttl' && c.lim && q.at === 'r2' && k ? null : s.err(q);
        if (e) { h.node = q.at; h.ip = e.p.src; }
        h.ms.push(e ? e.t - t0 : null);
      }
    }
    mute = h.ms.every((x) => x === null) ? mute + 1 : 0;
    hops.push(h);
  }
  return { hops, ok, pk: s.pk };
}
export interface MRow { n: number; node: NId | ''; ip: string; loss: number; avg: number; worst: number }
/** muchas vueltas de traceroute: pérdida y tiempo en cada salto */
export function mtr(c: Cfg, from: NId, to: NId): MRow[] {
  const way = route(c, from, to);
  return trace(c, from, to, 'icmp').hops.map((h, i) => {
    const got = h.ms.filter((x): x is number => x !== null);
    if (!got.length || !h.node) return { n: h.n, node: '', ip: '', loss: 100, avg: 0, worst: 0 };
    const back = route(c, h.node, from);
    let k = 1;
    for (const l of [way.slice(0, i + 2), back]) for (let j = 1; j < l.length; j++) k *= 1 - lossOf(linkOf(c, l[j - 1], l[j])) / 100;
    if (c.lim && h.node === 'r2') k *= 0.35;
    const avg = got.reduce((a, b) => a + b, 0) / got.length;
    return { n: h.n, node: h.node, ip: h.ip, loss: Math.round((1 - k) * 100), avg, worst: avg * (k < 1 ? 2.6 : 1.2) };
  });
}
/** lo más grande que cabe de punta a punta, en bytes de paquete IP */
export function pmtu(c: Cfg, from: NId, to: NId): number {
  const l = route(c, from, to);
  return Math.min(1500, ...l.slice(1).map((n, i) => linkOf(c, l[i], n).mtu));
}

// ---------- una página web, paquete a paquete
export type End = 'ok' | 'gw' | 'dns' | 'noroute' | 'nohost' | 'loop' | 'timeout' | 'refused' | 'stuck' | 'half' | 'broken' | 'e500';
export interface Flow { pk: Pkt[]; ok: boolean; code: End; /** ms desde el principio; 0 si no se llegó */ t: { dns: number; conn: number; tls: number; first: number; total: number }; ip: string }
export const END: Record<End, string> = { ok: 'abre', gw: 'no llega ni a su puerta de enlace', dns: 'no encuentra el nombre', noroute: 'no hay camino', nohost: 'en esa dirección no hay nadie', loop: 'da vueltas hasta caducar', timeout: 'nadie contesta', refused: 'conexión rechazada', stuck: 'conecta y se queda parada', half: 'conecta a medias', broken: 'se corta', e500: 'error 500' };
export type Page = 'notas' | 'hola';
export function dnsq(s: Sim, from: NId, t: number): { ok: boolean; t: number; ip: string; code: End } {
  for (let k = 0; k < 3; k++) {
    const q = s.tx(t, from, 'dns', { proto: 'DNS', sp: 50321 + k, dp: 53, size: 60, info: `Standard query 0x1f${k}a A ${HOST}` });
    if (q.ok) {
      if (s.c.dns === 'stop') { const e = s.tx(q.t + 0.05, 'dns', from, { proto: 'ICMP', icmp: 3, size: 88, info: 'Destination unreachable (Port unreachable)' }); if (e.ok) { t = e.t + 200; continue; } }
      else {
        const ip = s.c.dns === 'bad' ? IP.x99 : IP.srv;
        const a = s.tx(q.t + (s.c.dns === 'slow' ? 2500 : 0.4), 'dns', from, { proto: 'DNS', sp: 53, dp: 50321 + k, size: 76, info: `Standard query response 0x1f${k}a A ${HOST} A ${ip}` });
        if (a.ok) return { ok: true, t: a.t, ip, code: 'ok' };
      }
    } else if (s.err(q)) { t += 200; continue; }
    t += 5000;
  }
  return { ok: false, t, ip: '', code: 'dns' };
}
export function web(c: Cfg, from: NId, page: Page = 'notas', o: { byIp?: boolean; only?: 'conn'; port?: number } = {}): Flow {
  const s = new Sim(c);
  const T = { dns: 0, conn: 0, tls: 0, first: 0, total: 0 };
  let t = 0, ip = IP.srv;
  const port = o.port ?? (page === 'notas' ? 443 : 80);
  const fin = (code: End, at = t): Flow => { T.total = at; return { pk: s.pk, ok: code === 'ok', code, t: T, ip }; };
  if (!next(c, from, 'srv')) {
    for (let i = 0; i < 3; i++) s.pk.push({ id: i, from, to: 'x99', src: IP[from], dst: c.gw, proto: 'ARP', sp: 0, dp: 0, f: '', seq: 0, ack: 0, len: 0, mss: 0, size: 28, df: false, ttl: 0, info: `Who has ${c.gw}? Tell ${IP[from]}`, icmp: 0, way: [{ n: from, t: i * 1000 }], dead: { at: from, code: 'gw', mtu: 0 } });
    return fin('gw', 3000);
  }
  if (!o.byIp) {
    const d = dnsq(s, from, 0);
    t = d.t; ip = d.ip;
    if (!d.ok) return fin('dns');
    T.dns = t;
  }
  const to: NId = ip === IP.srv ? 'srv' : 'x99';
  const cp = 51514;
  // saludo de tres
  let up = false, mc = 1460, ms = 1460;
  for (let k = 0; k < 4 && !up; k++) {
    const q = s.tx(t, from, to, { f: 'S', sp: cp, dp: port, mss: 1460, size: 60 });
    if (q.ok) {
      ms = Math.min(ms, q.p.mss);
      if (c.web === 'stop') { const r = s.tx(q.t + 0.05, 'srv', from, { f: 'R', sp: port, dp: cp, ack: 1 }); if (r.ok) return fin('refused', r.t); }
      else {
        const a = s.tx(q.t + 0.05, 'srv', from, { f: 'SA', sp: port, dp: cp, ack: 1, mss: 1460, size: 60 });
        if (a.ok) { mc = Math.min(mc, a.p.mss); t = a.t; up = true; break; }
        s.err(a);
      }
    } else {
      const e = s.err(q);
      if (e) return fin(q.code === 'ttl' ? 'loop' : q.code === 'nohost' ? 'nohost' : 'noroute', e.t);
    }
    t += 1000 * 2 ** k;
  }
  if (!up) return fin('timeout');
  T.conn = t;
  let cs = 1, ss = 1;
  const ak = s.tx(t + 0.03, from, 'srv', { f: 'A', sp: cp, dp: port, seq: 1, ack: 1 });
  if (o.only === 'conn') { if (ak.code !== 'state') s.tx(t + 0.1, from, 'srv', { f: 'FA', sp: cp, dp: port, seq: 1, ack: 1 }); return fin('ok'); }
  if (ak.code === 'state') for (const w of [1000, 3000]) s.tx(ak.t + w, 'srv', from, { f: 'SA', sp: port, dp: cp, ack: 1, mss: 1460, size: 60 });
  /** manda datos y no para hasta que llegan, o se rinde */
  const send = (cli: boolean, at: number, bytes: number, name: string): { ok: boolean; t: number; code: End } => {
    const [a, z]: [NId, NId] = cli ? [from, 'srv'] : ['srv', from];
    const start = cli ? cs : ss, end = start + bytes;
    let mss = cli ? ms : mc, una = start, tries = 0, clock = at, last = at, why: Die | '' = '';
    const got: [number, number][] = [];
    const cum = () => { let x = start; for (const [p, q] of [...got].sort((m, n) => m[0] - n[0])) if (p <= x) x = Math.max(x, q); return x; };
    const push = (when: number, seq: number, len: number): Tx => s.tx(when, a, z, { proto: page === 'notas' ? 'TLS' : 'HTTP', f: 'PA', sp: cli ? cp : port, dp: cli ? port : cp, seq, ack: cli ? ss : cs, len, info: seq === start ? name : name === 'Client Hello' ? name : name.startsWith('Server Hello') ? 'Certificate, Finished' : page === 'notas' ? 'Application Data' : 'Continuation' });
    const acks = (r: Tx): Tx => s.tx(r.t + 0.03, z, a, { f: 'A', sp: cli ? port : cp, dp: cli ? cp : port, seq: cli ? ss : cs, ack: cum() });
    let burst = true;
    while (una < end) {
      let dup = 0, dupT = 0, told = 0, toldT = 0;
      const list: [number, number][] = [];
      if (burst) for (let x = una; x < end; x += mss) { if (!got.some(([p, q]) => p <= x && q > x)) list.push([x, Math.min(mss, end - x)]); }
      else { const nx = got.filter(([p]) => p > una).sort((m, n) => m[0] - n[0])[0]?.[0] ?? end; list.push([una, Math.min(mss, nx - una)]); }
      burst = false;
      for (let i = 0; i < list.length; i++) {
        const r = push(clock + i * 0.12, ...list[i]);
        if (r.ok) {
          got.push([list[i][0], list[i][0] + list[i][1]]);
          last = Math.max(last, r.t);
          const k = acks(r);
          if (cum() < list[i][0]) { dup++; if (k.ok && dup === 3) dupT = k.t; }
        } else { why = r.code; const e = s.err(r); if (e && r.code === 'big' && !told) { told = r.mtu; toldT = e.t; } }
      }
      const was = una;
      una = cum();
      if (una >= end) break;
      if (told) { mss = Math.min(mss, told - 40); clock = toldT + 0.05; burst = true; continue; }
      if (una > was) tries = 0;
      if (dupT) { clock = dupT + 0.05; continue; }
      if (tries >= 5) return { ok: false, t: clock + 200 * 2 ** tries, code: why === 'big' ? 'stuck' : why === 'state' ? 'half' : 'broken' };
      clock = Math.max(clock, last === at ? clock : last) + 200 * 2 ** tries++;
    }
    if (cli) { cs = end; ms = mss; } else { ss = end; mc = mss; }
    return { ok: true, t: last, code: 'ok' };
  };
  t += 0.2;
  if (page === 'notas') {
    let r = send(true, t, 517, 'Client Hello');
    if (!r.ok) return fin(r.code, r.t);
    r = send(false, r.t + 1.2, 2860, 'Server Hello, Change Cipher Spec, Encrypted Extensions');
    if (!r.ok) return fin(r.code, r.t);
    T.tls = t = r.t + 0.6;
  }
  const g = send(true, t, page === 'notas' ? 240 : 82, page === 'notas' ? 'Application Data' : 'GET /hola HTTP/1.1');
  if (!g.ok) return fin(g.code, g.t);
  const bad = page === 'notas' && c.web === 'e500';
  const think = page === 'notas' && c.web === 'slow' ? 3200 : page === 'notas' ? 18 : 1;
  const n0 = s.pk.length;
  const d = send(false, g.t + think, bad ? 420 : page === 'notas' ? 8100 : 210, page === 'notas' ? 'Application Data' : 'HTTP/1.1 200 OK  (text/plain)');
  if (!d.ok) return fin(d.code, d.t);
  T.first = s.pk[n0].way.at(-1)!.t;
  t = d.t;
  s.tx(t + 0.2, from, 'srv', { f: 'FA', sp: cp, dp: port, seq: cs, ack: ss });
  const f = s.tx(t + 12, 'srv', from, { f: 'FA', sp: port, dp: cp, seq: ss, ack: cs + 1 });
  if (f.ok) s.tx(f.t + 0.03, from, 'srv', { f: 'A', sp: cp, dp: port, seq: cs + 1, ack: ss + 1 });
  return fin(bad ? 'e500' : 'ok');
}

// ---------- las causas
export type Cause = 'cable' | 'gw' | 'dns' | 'ruta' | 'bucle' | 'vuelta' | 'asim' | 'mtu' | 'perdida' | 'cola' | 'fw' | 'parado' | 'lento' | 'e500';
export const CAUSE: Record<Cause, { t: string; s: string; see: string }> = {
  cable: { t: 'El cable o la tarjeta de Ana', s: 'capa 1', see: 'errores en ethtool, y a Luis no le pasa' },
  gw: { t: 'La puerta de enlace de Ana está mal', s: 'capa 3', see: 'nadie contesta al ARP de su puerta' },
  dns: { t: 'El DNS', s: 'capa 7', see: 'por dirección va, por nombre no' },
  ruta: { t: 'A un router le falta la ruta de ida', s: 'capa 3', see: 'traceroute se para, y un router avisa' },
  bucle: { t: 'Dos routers se lo pasan el uno al otro', s: 'capa 3', see: 'traceroute repite los mismos saltos' },
  vuelta: { t: 'Falta la ruta de vuelta', s: 'capa 3', see: 'el servidor recibe y contesta, y Ana no lo ve' },
  asim: { t: 'La vuelta va por otro lado, y un cortafuegos no lo entiende', s: 'capa 4', see: 'ping va, y tras el saludo nada pasa' },
  mtu: { t: 'Los paquetes grandes no caben, y nadie avisa', s: 'capa 3', see: 'lo pequeño pasa y lo grande no' },
  perdida: { t: 'Un enlace del camino pierde paquetes', s: 'capa 1 o 2', see: 'pérdida desde un salto hasta el final' },
  cola: { t: 'Un enlace saturado', s: 'capa 2', see: 'el tiempo sube en un salto y ya no baja' },
  fw: { t: 'Un cortafuegos tira el puerto 443', s: 'capa 4', see: 'silencio: solo SYN repetidos' },
  parado: { t: 'El servicio web está parado', s: 'capa 7', see: 'un RST al momento' },
  lento: { t: 'La aplicación tarda', s: 'capa 7', see: 'el ACK llega rápido y los datos no' },
  e500: { t: 'La aplicación falla', s: 'capa 7', see: 'la red entrega bien un error 500' },
};
export const CIDS = Object.keys(CAUSE) as Cause[];
/** true si lo grande se pierde sin que nadie avise, de vuelta del servidor */
const hole = (c: Cfg) => {
  const l = route(c, 'srv', 'ana');
  return l.some((n, i) => { const x = l[i + 1]; if (!x) return false; const L = linkOf(c, n, x); return L.mtu < 1500 && !(isR(n) && c.ptb[n]) && !(lid(n, x) === 'l3' && c.mss && c.mss <= L.mtu - 40); });
};
export function causes(c: Cfg): Cause[] {
  const o: Cause[] = [];
  const way = [route(c, 'ana', 'srv'), route(c, 'srv', 'ana')];
  const used = new Set(way.flatMap((l) => l.slice(1).map((n, i) => lid(l[i], n))));
  const mid = (['l2', 'l3', 'l5'] as LId[]).filter((l) => used.has(l));
  const go = c.r1 === 'r3' ? 'r3' : 'r2';
  if (!c.la.up || c.la.half || c.la.loss) o.push('cable');
  if (c.gw !== GW) o.push('gw');
  if (c.dns !== 'ok') o.push('dns');
  if (!c.r1 || (go === 'r2' && !c.r2)) o.push('ruta');
  if (c.r1 === 'r2' && c.r2 === 'r1') o.push('bucle');
  if (!c.r3) o.push('vuelta');
  if (c.state && c.r1 && c.r3 && (c.r1 === 'r2') !== (c.r3 === 'r2')) o.push('asim');
  if (hole(c)) o.push('mtu');
  if (mid.some((l) => c[l].loss || !c[l].up)) o.push('perdida');
  if (mid.some((l) => c[l].ms >= 60)) o.push('cola');
  if (c.fw) o.push('fw');
  if (c.web === 'stop') o.push('parado');
  if (c.web === 'slow') o.push('lento');
  if (c.web === 'e500') o.push('e500');
  return o;
}
/** abre bien y sin esperas, para los dos */
export const fine = (c: Cfg) => (['ana', 'luis'] as Who[]).every((w) => { const f = web(c, w); return f.ok && f.t.total < 700; });
/** qué se ha cambiado respecto al principio */
export function diffs(S: Dg): string[] {
  const flat = (o: object, p = ''): [string, unknown][] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, p + k + '.') : [[p + k, v] as [string, unknown]]));
  const b = new Map(flat(S.base));
  return flat(S.c).filter(([k, v]) => b.get(k) !== v).map(([k]) => k);
}

// ---------- probar capa a capa
export type Lay = 'cable' | 'arp' | 'gw' | 'ruta' | 'tam' | 'puerto' | 'nombre' | 'pag';
export const LAYS: { id: Lay; n: string; t: string; q: string; cmd: string }[] = [
  { id: 'cable', n: '1', t: 'El cable', q: '¿Hay enlace, y sin errores?', cmd: 'ethtool eth0' },
  { id: 'arp', n: '2', t: 'Los vecinos', q: '¿Contesta alguien en la dirección de su puerta?', cmd: 'ip neigh' },
  { id: 'gw', n: '3', t: 'La puerta', q: '¿Llega a su router?', cmd: `ping ${GW}` },
  { id: 'ruta', n: '3', t: 'El camino', q: '¿Llega al servidor, y sin perder nada?', cmd: `ping -c 20 ${IP.srv}` },
  { id: 'tam', n: '3', t: 'El tamaño', q: '¿Caben los paquetes grandes?', cmd: `ping -M do -s 1472 ${IP.srv}` },
  { id: 'puerto', n: '4', t: 'El puerto', q: '¿Contesta alguien en el 443?', cmd: `nc -zv ${IP.srv} 443` },
  { id: 'nombre', n: '7', t: 'El nombre', q: '¿Qué dirección da el DNS?', cmd: `dig ${HOST}` },
  { id: 'pag', n: '7', t: 'La página', q: '¿Abre, y en cuánto?', cmd: `curl https://${HOST}/` },
];
export const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)} s` : n >= 10 ? `${Math.round(n)} ms` : `${n.toFixed(1)} ms`);
export interface Probe { ok: boolean; t: string; pk: Pkt[] }
const NOPE: Record<Die | 'local' | '', string> = { '': '', local: 'no sale de aquí', gw: 'nadie contesta en su puerta de enlace', down: 'un cable está cortado', noroute: 'un router no tiene ruta', nohost: 'en esa dirección no hay nadie', ttl: 'da vueltas hasta que caduca', big: 'no cabe', loss: 'se pierde', fw: 'silencio', state: 'silencio', echo: 'silencio' };
export function probe(c: Cfg, w: Who, id: Lay): Probe {
  const mine = w === 'ana';
  if (id === 'cable') { const b = mine && (c.la.half || c.la.loss > 0); return mine && !c.la.up ? { ok: false, t: 'Sin enlace.', pk: [] } : { ok: !b, t: b ? (c.la.half ? 'Hay enlace, pero a 100 Mb/s y half duplex, con 214 errores.' : 'Hay enlace, con 214 errores de CRC.') : 'Enlace a 1000 Mb/s, full duplex, 0 errores.', pk: [] }; }
  if (id === 'arp') { const b = mine && (c.gw !== GW || !c.la.up); return { ok: !b, t: b ? `${c.gw}: FAILED. Nadie contesta en su puerta de enlace.` : `${GW} contesta: ${MACS.r1}.`, pk: [] }; }
  if (id === 'gw') { const r = ping(c, w, 'r1', { count: 10 }); return { ok: r.ok && !r.loss, t: r.ok ? `Contesta en ${ms(r.avg)}${r.loss ? `, y se pierde el ${r.loss} %` : ''}.` : `No llega: ${NOPE[r.rows[0].code]}.`, pk: r.pk }; }
  if (id === 'ruta') { const r = ping(c, w, 'srv', { count: 20 }); const x = r.rows.find((k) => !k.ok); return { ok: r.ok && !r.loss && r.avg < 60, t: r.ok ? `Contesta en ${ms(r.avg)}${r.loss ? `, y se pierde el ${r.loss} %` : ''}.` : x?.by ? `No llega: ${NOPE[x.code]} (lo dice ${x.by}).` : 'Ninguna respuesta, y nadie dice por qué.', pk: r.pk }; }
  if (id === 'tam') { const r = ping(c, w, 'srv', { size: 1472, df: true, count: 4 }); const x = r.rows.find((k) => !k.ok); return r.ok ? { ok: true, t: 'Caben de 1500 enteros.', pk: r.pk } : x?.code === 'big' && x.by ? { ok: true, t: `No cabe entero, pero ${x.by} avisa: como mucho, ${x.mtu}.`, pk: r.pk } : { ok: false, t: 'De 1500 no contesta nadie, y nadie avisa.', pk: r.pk }; }
  if (id === 'puerto') { const f = web(c, w, 'notas', { byIp: true, only: 'conn' }); return { ok: f.ok, t: f.ok ? 'Abierto: contesta al saludo.' : f.code === 'refused' ? 'Rechazado al momento: hay equipo, pero no hay servicio.' : `No: ${END[f.code]}.`, pk: f.pk }; }
  if (id === 'nombre') { const s = new Sim(c); const d = next(c, w, 'dns') ? dnsq(s, w, 0) : { ok: false, t: 0, ip: '', code: 'dns' as End }; return { ok: d.ok && d.ip === IP.srv && d.t < 500, t: d.ok ? `${d.ip}, en ${ms(d.t)}.` : 'El DNS no contesta.', pk: s.pk }; }
  const f = web(c, w);
  return { ok: f.ok && f.t.total < 700, t: f.ok ? `Abre en ${ms(f.t.total)}.` : `No: ${END[f.code]}.`, pk: f.pk };
}
