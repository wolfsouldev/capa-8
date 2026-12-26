// Mirar una captura: qué se ve en cada punto, las notas del analizador y los filtros (de pantalla y de tcpdump).
import { macOf, type NId, type Pkt } from './dg';

export type Tag = '' | 'retr' | 'fast' | 'dup' | 'gap' | 'rst' | 'icmp';
export interface Row { n: number; t: number; dt: number; src: string; dst: string; proto: string; len: number; ttl: number; info: string; tag: Tag; p: Pkt; smac: string; dmac: string; /** aquí se tiró */ dead: boolean }
const FL: Record<string, string> = { S: 'SYN', SA: 'SYN, ACK', A: 'ACK', PA: 'PSH, ACK', FA: 'FIN, ACK', R: 'RST, ACK' };
export const TAGS: Record<Tag, string> = { '': '', retr: '[TCP Retransmission] ', fast: '[TCP Fast Retransmission] ', dup: '[TCP Dup ACK] ', gap: '[TCP Previous segment not captured] ', rst: '', icmp: '' };
const R = ['r1', 'r2', 'r3'];
export function look(pk: Pkt[], pt: NId): Row[] {
  const at = pk.flatMap((p) => { const i = p.way.findIndex((w) => w.n === pt); return i < 0 ? [] : [{ p, i, t: p.way[i].t }]; }).sort((a, b) => a.t - b.t || a.p.id - b.p.id);
  const top: Record<string, number> = {}, keys = new Set<string>(), ack: Record<string, number> = {}, dups: Record<string, number> = {};
  const t0 = at[0]?.t ?? 0;
  let was = t0;
  return at.map(({ p, i, t }, n) => {
    let tag: Tag = p.f === 'R' ? 'rst' : p.proto === 'ICMP' && (p.icmp === 3 || p.icmp === 11) ? 'icmp' : '';
    const me = `${p.src}:${p.sp}`, ot = `${p.dst}:${p.dp}`;
    if (p.f && p.f !== 'R') {
      const real = p.len + (/[SF]/.test(p.f) ? 1 : 0);
      if (real) {
        const k = `${me}/${p.seq}/${p.f[0] === 'S' ? 's' : ''}`;
        if (keys.has(k)) tag = 'retr';
        else if (top[me] !== undefined && p.seq < top[me]) tag = (dups[ot] ?? 0) >= 2 ? 'fast' : 'retr';
        else if (top[me] !== undefined && p.seq > top[me]) tag = 'gap';
        keys.add(k);
        top[me] = Math.max(top[me] ?? 0, p.seq + real);
      } else if (p.f === 'A') {
        if (ack[me] === p.ack && p.ack > 1) { tag = 'dup'; dups[me] = (dups[me] ?? 0) + 1; }
        ack[me] = p.ack;
      }
    }
    const info = p.f ? (p.len ? `${TAGS[tag]}${p.info}` : `${TAGS[tag]}${p.sp} → ${p.dp} [${FL[p.f]}] Seq=${p.seq}${p.f === 'S' ? '' : ` Ack=${p.ack}`} Win=64240 Len=0${p.mss ? ` MSS=${p.mss}` : ''}`) : p.info;
    const nx = p.way[i + 1]?.n;
    const next = nx;
    const here = macOf(pt), prev = p.way[i - 1]?.n;
    const row: Row = { n: n + 1, t: t - t0, dt: t - was, src: p.src, dst: p.dst, proto: p.proto === 'TLS' ? 'TLSv1.3' : p.proto, len: p.size + 14, ttl: p.proto === 'ARP' ? 0 : p.ttl - p.way.slice(1, i).filter((w) => R.includes(w.n)).length, info, tag, p, smac: prev ? macOf(prev) : here, dmac: p.proto === 'ARP' ? 'ff:ff:ff:ff:ff:ff' : prev ? here : next ? macOf(next) : '', dead: p.dead?.at === pt };
    was = t;
    return row;
  });
}
/** lo que hay dentro de un paquete, por capas, como en Wireshark */
export function tree(r: Row): { t: string; k: string; l: [string, string][] }[] {
  const p = r.p;
  const o: { t: string; k: string; l: [string, string][] }[] = [
    { k: 'frame', t: `Trama ${r.n}: ${r.len} bytes`, l: [['Desde el principio', `${(r.t / 1000).toFixed(6)} s`], ['Desde el anterior', `${(r.dt / 1000).toFixed(6)} s`]] },
    { k: 'eth', t: 'Ethernet II', l: [['MAC de origen', r.smac], ['MAC de destino', r.dmac || '(no salió)'], ['Lleva dentro', p.proto === 'ARP' ? 'ARP (0x0806)' : 'IPv4 (0x0800)']] },
  ];
  if (p.proto === 'ARP') return [...o, { k: 'arp', t: 'ARP (petición)', l: [['Pregunta por', p.dst], ['Pregunta', p.src]] }];
  o.push({ k: 'ip', t: `IPv4, de ${p.src} a ${p.dst}`, l: [['Longitud total', String(p.size)], ['TTL', String(r.ttl)], ['No partir (DF)', p.df ? 'sí' : 'no'], ['Lleva dentro', p.f ? 'TCP (6)' : p.proto === 'ICMP' ? 'ICMP (1)' : 'UDP (17)']] });
  if (p.f) {
    o.push({ k: 'tcp', t: `TCP, del ${p.sp} al ${p.dp}`, l: [['Banderas', FL[p.f]], ['Número de secuencia', String(p.seq)], ['Confirma hasta', p.f === 'S' ? '0' : String(p.ack)], ['Datos', `${p.len} bytes`], ...(p.mss ? [['MSS', String(p.mss)] as [string, string]] : [])] });
    if (p.proto === 'TLS') o.push({ k: 'tls', t: 'TLS 1.3', l: [['Mensaje', p.info], ...(p.info === 'Client Hello' ? [['Nombre (SNI)', 'notas.umcc.lab'] as [string, string]] : [['Contenido', 'cifrado: no se puede leer'] as [string, string]])] });
    if (p.proto === 'HTTP') o.push({ k: 'http', t: 'HTTP', l: [['Texto', p.info], ['Contenido', 'sin cifrar: se lee entero']] });
  } else if (p.proto === 'ICMP') o.push({ k: 'icmp', t: 'ICMP', l: [['Tipo', String(p.icmp)], ['Dice', p.info]] });
  else { o.push({ k: 'udp', t: `UDP, del ${p.sp} al ${p.dp}`, l: [['Longitud', String(p.size - 20)]] }); if (p.proto === 'DNS') o.push({ k: 'dns', t: 'DNS', l: [[p.sp === 53 ? 'Respuesta' : 'Pregunta', p.info.replace(/^.*? A /, '')]] }); }
  return o;
}

// ---------- filtros
type Test = (r: Row) => boolean;
export type Filter = { ok: true; f: Test } | { ok: false; e: string };
const has = (r: Row, f: string) => r.p.f.includes(f);
const flag = (n: string): Test | undefined => (({ syn: (r) => has(r, 'S'), ack: (r) => !!r.p.f && r.p.f !== 'S', reset: (r) => has(r, 'R'), fin: (r) => has(r, 'F'), push: (r) => has(r, 'P') }) as Record<string, Test>)[n];
const NUM: Record<string, (r: Row) => number[]> = {
  'tcp.port': (r) => (r.p.f ? [r.p.sp, r.p.dp] : []), 'tcp.srcport': (r) => (r.p.f ? [r.p.sp] : []), 'tcp.dstport': (r) => (r.p.f ? [r.p.dp] : []),
  'udp.port': (r) => (r.p.proto === 'DNS' || r.p.proto === 'UDP' ? [r.p.sp, r.p.dp] : []), 'tcp.len': (r) => (r.p.f ? [r.p.len] : []), 'tcp.seq': (r) => (r.p.f ? [r.p.seq] : []),
  'frame.len': (r) => [r.len], 'ip.len': (r) => (r.p.proto === 'ARP' ? [] : [r.p.size]), 'ip.ttl': (r) => (r.p.proto === 'ARP' ? [] : [r.ttl]), 'icmp.type': (r) => (r.p.proto === 'ICMP' ? [r.p.icmp] : []), 'frame.number': (r) => [r.n],
  'frame.time_delta': (r) => [r.dt / 1000], 'frame.time_relative': (r) => [r.t / 1000], 'tcp.time_delta': (r) => (r.p.f ? [r.dt / 1000] : []),
};
const PRO: Record<string, Test> = {
  tcp: (r) => !!r.p.f, udp: (r) => r.p.proto === 'DNS' || r.p.proto === 'UDP', dns: (r) => r.p.proto === 'DNS', icmp: (r) => r.p.proto === 'ICMP', arp: (r) => r.p.proto === 'ARP', tls: (r) => r.p.proto === 'TLS', http: (r) => r.p.proto === 'HTTP', ip: (r) => r.p.proto !== 'ARP',
  'tcp.analysis.retransmission': (r) => r.tag === 'retr' || r.tag === 'fast', 'tcp.analysis.fast_retransmission': (r) => r.tag === 'fast', 'tcp.analysis.duplicate_ack': (r) => r.tag === 'dup', 'tcp.analysis.lost_segment': (r) => r.tag === 'gap', 'tcp.analysis.flags': (r) => ['retr', 'fast', 'dup', 'gap'].includes(r.tag),
  'dns.flags.response': (r) => r.p.proto === 'DNS' && r.p.sp === 53,
};
const cmp = (op: string, a: number, b: number) => (op === '==' || op === 'eq' ? a === b : op === '!=' || op === 'ne' ? a !== b : op === '>' || op === 'gt' ? a > b : op === '<' || op === 'lt' ? a < b : op === '>=' || op === 'ge' ? a >= b : a <= b);
/** ip con o sin máscara */
const inNet = (ip: string, x: string) => { const [n, m] = x.split('/'); const v = (s: string) => s.split('.').reduce((a, b) => a * 256 + +b, 0); const k = 2 ** (32 - (m ? +m : 32)); return Math.floor(v(ip) / k) === Math.floor(v(n) / k); };
const IPRE = /^\d+\.\d+\.\d+\.\d+(\/\d+)?$/;
class P {
  i = 0;
  constructor(public k: string[]) {}
  peek() { return this.k[this.i]; }
  take() { return this.k[this.i++]; }
  or(atom: () => Test): Test { let a = this.and(atom); while (['||', 'or'].includes(this.peek())) { this.take(); const l = a, b = this.and(atom); a = (r) => l(r) || b(r); } return a; }
  and(atom: () => Test): Test { let a = this.not(atom); while (['&&', 'and'].includes(this.peek())) { this.take(); const l = a, b = this.not(atom); a = (r) => l(r) && b(r); } return a; }
  not(atom: () => Test): Test {
    if (['!', 'not'].includes(this.peek())) { this.take(); const a = this.not(atom); return (r) => !a(r); }
    if (this.peek() === '(') { this.take(); const a = this.or(atom); if (this.take() !== ')') throw 'Falta cerrar un paréntesis.'; return a; }
    if (this.peek() === undefined) throw 'Está a medias: falta algo al final.';
    return atom();
  }
}
function run(k: string[], mk: (p: P) => () => Test): Filter {
  if (!k.length) return { ok: true, f: () => true };
  try {
    const p = new P(k);
    const f = p.or(mk(p));
    if (p.peek() !== undefined) return { ok: false, e: `No entiendo «${p.peek()}» ahí. ¿Falta un && o un ||?` };
    return { ok: true, f };
  } catch (e) { return { ok: false, e: String(e) }; }
}
/** filtro de pantalla, como en Wireshark: tcp.port == 443 && !dns */
export function display(s: string): Filter {
  const k = s.trim().toLowerCase().match(/\|\||&&|==|!=|>=|<=|[!()<>]|[^\s!()<>=&|]+|\S/g) ?? [];
  return run(k, (p) => () => {
    const a = p.take();
    const op = /^(==|!=|>=|<=|<|>|eq|ne|gt|lt|ge|le)$/.test(p.peek() ?? '') ? p.take() : '';
    if (!op) {
      if (PRO[a]) return PRO[a];
      if (a === 'host' || a === 'port') throw `«${a}» es de tcpdump. Aquí se escribe ${a === 'host' ? 'ip.addr == 10.34.30.10' : 'tcp.port == 443'}.`;
      if (NUM[a]) return (r) => NUM[a](r).length > 0;
      throw `No conozco «${a}».`;
    }
    const v = p.take();
    if (v === undefined) throw `Falta el valor después de ${op}.`;
    const ip = ({ 'ip.addr': (r) => [r.src, r.dst], 'ip.src': (r) => [r.src], 'ip.dst': (r) => [r.dst] } as Record<string, (r: Row) => string[]>)[a];
    if (ip) { if (!IPRE.test(v)) throw `${a} se compara con una dirección, como 10.34.30.10.`; const neg = op === '!=' || op === 'ne'; return (r) => ip(r).some((x) => inNet(x, v)) !== neg; }
    const m = a.match(/^tcp\.flags\.(\w+)$/);
    if (m) { const f = flag(m[1]); if (!f) throw `No conozco «${a}».`; const w = v === '1' || v === 'true'; return (r) => !!r.p.f && f(r) === ((op === '!=') !== w); }
    if (PRO[a]) return (r) => PRO[a](r) === (v === '1' || v === 'true');
    if (!NUM[a]) throw `No conozco «${a}».`;
    if (Number.isNaN(+v)) throw `${a} se compara con un número.`;
    return (r) => { const l = NUM[a](r); return op === '!=' ? l.length > 0 && l.every((x) => x !== +v) : l.some((x) => cmp(op, x, +v)); };
  });
}
/** filtro de captura, como en tcpdump: host 10.34.30.10 and port 443 */
export function bpf(s: string): Filter {
  const k = s.replace(/['"]/g, ' ').trim().toLowerCase().replace(/tcp\[(tcpflags|13)\]\s*&\s*\(?\s*(tcp-\w+|4|2)\s*\)?\s*!=\s*0/g, (_, __, f) => (f === '4' ? 'tcp-rst' : f === '2' ? 'tcp-syn' : f)).match(/\|\||&&|[!()]|[^\s!()&|]+|\S/g) ?? [];
  return run(k, (p) => () => {
    let a = p.take(), dir = '';
    if (a === 'src' || a === 'dst') { dir = a; a = p.take(); if (a && IPRE.test(a)) { p.i--; a = 'host'; } }
    const side = (r: Row): [string, number][] => [...(dir !== 'dst' ? [[r.src, r.p.sp] as [string, number]] : []), ...(dir !== 'src' ? [[r.dst, r.p.dp] as [string, number]] : [])];
    if (a === 'host' || a === 'net') { const v = p.take(); if (!v || !IPRE.test(v)) throw `Después de ${a} va una dirección.`; return (r) => side(r).some(([x]) => inNet(x, v)); }
    if (a === 'port') { const v = p.take(); const n = v === 'https' ? 443 : v === 'http' ? 80 : v === 'domain' ? 53 : Number(v); if (!n) throw 'Después de port va un número.'; return (r) => side(r).some(([, x]) => x === n); }
    if (a === 'greater' || a === 'less') { const v = Number(p.take()); if (!v) throw `Después de ${a} va un tamaño.`; return (r) => (a === 'greater' ? r.len >= v : r.len <= v); }
    if (a === 'tcp' || a === 'udp') { const q = PRO[a]; if (p.peek() === 'port') { p.take(); const n = Number(p.take()); if (!n) throw 'Después de port va un número.'; return (r) => q(r) && [r.p.sp, r.p.dp].includes(n); } return q; }
    if (a === 'tcp-rst') return (r) => has(r, 'R');
    if (a === 'tcp-syn') return (r) => has(r, 'S');
    if (a === 'icmp' || a === 'arp' || a === 'ip') return PRO[a];
    if (a?.includes('.')) throw `«${a}» es de Wireshark. En tcpdump se escribe host, port, tcp, icmp...`;
    throw `syntax error: no entiendo «${a ?? ''}»`;
  });
}
const TF: Record<string, string> = { S: 'S', SA: 'S.', A: '.', PA: 'P.', FA: 'F.', R: 'R.' };
/** una línea de tcpdump -n */
export function dump(r: Row): string {
  const s = r.t / 1000, T = `10:34:${(12 + (s % 48)).toFixed(6).padStart(9, '0')}`;
  const p = r.p;
  if (p.proto === 'ARP') return `${T} ARP, Request who-has ${p.dst} tell ${p.src}, length 28`;
  if (p.f) return `${T} IP ${p.src}.${p.sp} > ${p.dst}.${p.dp}: Flags [${TF[p.f]}], seq ${p.len ? `${p.seq}:${p.seq + p.len}` : p.seq}${p.f === 'S' ? '' : `, ack ${p.ack}`}, win 64240${p.mss ? `, options [mss ${p.mss}]` : ''}, length ${p.len}`;
  if (p.proto === 'ICMP') return `${T} IP ${p.src} > ${p.dst}: ICMP ${p.icmp === 8 ? 'echo request' : p.icmp === 0 ? 'echo reply' : p.info.replace('Destination unreachable (', '').replace(')', '').toLowerCase()}, length ${p.size - 20}`;
  if (p.proto === 'DNS') return `${T} IP ${p.src}.${p.sp} > ${p.dst}.${p.dp}: ${p.sp === 53 ? `7962 1/0/0 A ${p.info.split(' ').at(-1)}` : '7962+ A? notas.umcc.lab.'} (${p.size - 28})`;
  return `${T} IP ${p.src}.${p.sp} > ${p.dst}.${p.dp}: UDP, length ${p.size - 28}`;
}
