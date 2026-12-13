// Motor 802.1Q del switch de 28 puertos (port de Aprende VLAN).
// El estado activo vive en `V` (reactivo) para que lecciones y retos lo consulten directamente.
import { SvelteSet } from 'svelte/reactivity';

export const N = 28;
export type Aft = 'all' | 'tagged' | 'untagged';
export type DevType = 'pc' | 'server' | 'firewall' | 'switch';
export interface Port { pvid: number; ing: boolean; aft: Aft }
export interface Vlan { name: string; u: number[]; t: number[] }
export interface Dev { type: DevType; name: string; tags: number[]; nat: number | null }
export interface SwState { vlans: Record<number, Vlan>; ports: (Port | null)[]; dev: Record<number, Dev>; dirty: boolean }
export interface Delivery { port: number; mode: 'untagged' | 'tagged'; dev: Dev | null; ok: boolean; why: string; mix: boolean }
export interface SimResult { src: number; tag: number | null; vid: number | null; steps: { k: string; t: string }[]; del: Delivery[]; drop: boolean; miss: number[]; why: string }
export interface HistEntry { src: number; tag: number | null; vid: number | null; drop: boolean; del: { port: number; mode: string; ok: boolean; mix: boolean }[]; memb: number[] }

export const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const pn = (p: number) => '1/0/' + p;
export const AFT: Record<Aft, string> = { all: 'Admit All', tagged: 'Tagged Only', untagged: 'Untagged Only' };
export const TL: Record<DevType, string> = { pc: 'PC / AP', server: 'Servidor Proxmox', firewall: 'Firewall', switch: 'Switch' };

/** Estado activo del laboratorio + historial de pruebas y eventos de la sesión. */
export const V = $state<{ S: SwState; hist: HistEntry[] }>({ S: base(), hist: [] });
export const ev = new SvelteSet<string>();

// ---------------- construcción de escenarios ----------------
export function base(): SwState {
  const ports: (Port | null)[] = [null];
  for (let i = 1; i <= N; i++) ports.push({ pvid: 1, ing: true, aft: 'all' });
  return { vlans: { 1: { name: 'System-VLAN', u: range(1, N), t: [] } }, ports, dev: {}, dirty: false };
}
const srt = (a: number[]) => [...a].sort((x, y) => x - y);
export function addV(s: SwState, id: number, name: string, u: number[] = [], t: number[] = []) {
  s.vlans[id] = { name, u: srt(u), t: srt(t) };
  if (id !== 1) s.vlans[1].u = s.vlans[1].u.filter((p) => !u.includes(p));
  return s;
}
export function put(s: SwState, v: number, u: number[] = [], t: number[] = []) {
  const X = s.vlans[v];
  X.u = srt([...new Set(X.u.concat(u))]);
  X.t = srt([...new Set(X.t.concat(t))]);
  if (v !== 1) s.vlans[1].u = s.vlans[1].u.filter((p) => !u.includes(p));
  return s;
}
export function pv(s: SwState, m: Record<number, number>) {
  for (const k in m) s.ports[k]!.pvid = m[k];
  return s;
}
export function dv(s: SwState, p: number, type: DevType, name: string, tags: number[] = [], nat: number | null = null) {
  s.dev[p] = { type, name, tags, nat };
  return s;
}
export const validS = (s: any): s is SwState =>
  !!(s && s.vlans && s.vlans[1] && Array.isArray(s.ports) && s.ports.length === N + 1 && s.dev && typeof s.dev === 'object');

// ---------------- consultas sobre el estado activo ----------------
export const ids = () => Object.keys(V.S.vlans).map(Number).sort((a, b) => a - b);
export const isU = (v: number, p: number) => !!V.S.vlans[v] && V.S.vlans[v].u.includes(p);
export const isT = (v: number, p: number) => !!V.S.vlans[v] && V.S.vlans[v].t.includes(p);
export const isM = (v: number, p: number) => isU(v, p) || isT(v, p);
export const uOf = (p: number) => ids().filter((v) => isU(v, p));
export const tOf = (p: number) => ids().filter((v) => isT(v, p));

export function fmt(arr: number[]) {
  const a = [...new Set(arr)].sort((x, y) => x - y),
    o: string[] = [];
  for (let i = 0; i < a.length; ) {
    let j = i;
    while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++;
    o.push(j > i ? pn(a[i]) + '-' + a[j] : pn(a[i]));
    i = j + 1;
  }
  return o.join(',');
}
export function parse(str: string): { ok: true; ports: number[] } | { ok: false; err: string } {
  str = (str || '').trim();
  if (!str) return { ok: true, ports: [] };
  const r: number[] = [];
  for (const tok of str.split(',')) {
    const m = tok.trim().match(/^(?:1\/0\/)?(\d+)(?:\s*-\s*(?:1\/0\/)?(\d+))?$/);
    if (!m) return { ok: false, err: `No entiendo "${tok.trim()}". Usa el formato 1/0/1 o 1/0/19-20.` };
    const a = +m[1],
      b = m[2] ? +m[2] : a;
    if (a < 1 || b > N || a > b) return { ok: false, err: `Puertos fuera de rango (1 a ${N}).` };
    r.push(...range(a, b));
  }
  return { ok: true, ports: [...new Set(r)] };
}
/** Tramas que puede enviar un equipo: null = sin etiqueta. */
export function frames(d: Dev): (number | null)[] {
  if (d.type === 'pc') return [null];
  const o: (number | null)[] = [];
  if (d.nat != null) o.push(null);
  for (const t of d.tags) if (t !== d.nat) o.push(t);
  return o;
}
function accept(d: Dev | undefined, mode: string, v: number, port: number): { ok: boolean; why: string; mix?: boolean } {
  if (!d) return { ok: false, why: 'No hay ningún equipo conectado.' };
  const n = d.name;
  if (d.type === 'pc') {
    if (mode !== 'untagged') return { ok: false, why: `${n} no entiende etiquetas 802.1Q y descarta la trama con VID ${v}.` };
    const own = V.S.ports[port]!.pvid;
    if (own !== v) return { ok: true, mix: true, why: `${n} la recibe sin etiqueta, pero su puerto es de la VLAN ${own}: le está llegando tráfico de la VLAN ${v}. Las redes se mezclan.` };
    return { ok: true, why: `${n} la recibe sin etiqueta.` };
  }
  if (mode === 'untagged') {
    if (d.nat == null) return { ok: false, why: `${n} espera tramas etiquetadas y no tiene red sin etiqueta: la descarta.` };
    if (d.nat !== v) return { ok: true, mix: true, why: `${n} la recibe sin etiqueta y cree que es su VLAN ${d.nat}, pero en el switch era la VLAN ${v}. Las redes se mezclan.` };
    return { ok: true, why: `${n} la recibe sin etiqueta como su red ${v}${d.type === 'server' ? ' (la IP de gestión en vmbr0)' : ''}.` };
  }
  return d.tags.includes(v)
    ? { ok: true, why: `${n} la recibe con etiqueta ${v}${d.type === 'server' ? ' y la entrega a las VM con VLAN Tag ' + v : ''}.` }
    : { ok: false, why: `${n} no tiene la VLAN ${v} configurada y descarta la trama.` };
}

export function simulate(src: number, tag: number | null): SimResult {
  const S = V.S,
    P = S.ports[src]!,
    d0 = S.dev[src],
    who = d0 ? d0.name : 'El equipo';
  const r: SimResult = { src, tag, vid: null, steps: [], del: [], drop: false, miss: [], why: '' };
  const st = (k: string, t: string) => {
    r.steps.push({ k, t });
    if (k === 'x') r.why = t;
  };
  st('i', `${who} envía un broadcast ${tag == null ? 'sin etiqueta' : 'con etiqueta VID ' + tag} por ${pn(src)}.`);
  if (tag == null) {
    if (P.aft === 'tagged') { r.drop = true; st('x', `${pn(src)} solo acepta tramas etiquetadas (Tagged Only). Descartada.`); return r; }
    r.vid = P.pvid;
    st('s', `No trae etiqueta: el switch le asigna el PVID del puerto, VLAN ${P.pvid}.`);
  } else {
    if (P.aft === 'untagged') { r.drop = true; st('x', `${pn(src)} solo acepta tramas sin etiqueta (Untagged Only). Descartada.`); return r; }
    r.vid = tag;
    st('s', `Trae etiqueta: pertenece a la VLAN ${tag}.`);
  }
  const v = r.vid!,
    X = S.vlans[v];
  if (!X) { r.drop = true; st('x', `La VLAN ${v} no existe en el switch. Descartada.`); return r; }
  if (P.ing && !isM(v, src)) { r.drop = true; st('x', `Ingress Checking: ${pn(src)} no es miembro de la VLAN ${v}. Descartada en la entrada.`); return r; }
  st('o', `Entra en la VLAN ${v} (${X.name}) y se reenvía a los demás puertos de esa VLAN.`);
  const outs = X.u.concat(X.t).filter((p) => p !== src).sort((a, b) => a - b);
  if (!outs.length) st('w', 'No hay más puertos en esa VLAN: la trama no sale por ningún sitio.');
  for (const p of outs) {
    const mode = isU(v, p) ? 'untagged' : 'tagged',
      dev = S.dev[p],
      a = accept(dev, mode, v, p);
    r.del.push({ port: p, mode, dev: dev || null, ok: a.ok, why: a.why, mix: !!a.mix });
  }
  r.miss = Object.keys(S.dev).map(Number).filter((p) => p !== src && !outs.includes(p));
  return r;
}
export const entryOf = (r: SimResult): HistEntry => ({
  src: r.src, tag: r.tag, vid: r.vid, drop: r.drop,
  del: r.del.map((d) => ({ port: d.port, mode: d.mode, ok: d.ok, mix: d.mix })),
  memb: uOf(r.src).concat(tOf(r.src)),
});

/** Para los retos: se calcula sin animación. */
export function reach(src: number, tag: number | null, dst: number, o: { vid?: number; mode?: string } = {}) {
  const r = simulate(src, tag);
  if (r.drop) return false;
  if (o.vid != null && r.vid !== o.vid) return false;
  const d = r.del.find((x) => x.port === dst);
  return !!d && d.ok && !d.mix && (!o.mode || d.mode === o.mode);
}
export function egress(src: number, tag: number | null, dst: number) {
  const r = simulate(src, tag);
  return !r.drop && r.del.some((x) => x.port === dst);
}
export function diag() {
  const o: string[] = [];
  for (const p of range(1, N)) {
    const u = uOf(p),
      P = V.S.ports[p]!,
      d = V.S.dev[p];
    if (u.length > 1) o.push(`${pn(p)} es Untagged en ${u.length} VLAN (${u.join(', ')}): un equipo conectado ahí recibe esas redes mezcladas.`);
    if (u.length === 1 && P.pvid !== u[0]) o.push(`${pn(p)} es Untagged en la VLAN ${u[0]} pero su PVID es ${P.pvid}: lo que envíe el equipo entra en otra VLAN.`);
    if (d && P.ing && !isM(P.pvid, p) && frames(d).includes(null)) o.push(`${pn(p)} tiene PVID ${P.pvid} pero no es miembro de esa VLAN: Ingress Checking descartará lo que ${d.name} envíe sin etiqueta.`);
  }
  return o;
}

// ---------------- historial (para la guía) ----------------
export function last(src: number, tag?: number | null) {
  for (let i = V.hist.length - 1; i >= 0; i--) {
    const h = V.hist[i];
    if (h.src === src && (tag === undefined || h.tag === tag)) return h;
  }
  return null;
}
export function got(src: number, dst: number, o: { tag?: number | null; vid?: number; mode?: string } = {}) {
  const h = last(src, o.tag);
  if (!h || h.drop) return false;
  if (o.vid != null && h.vid !== o.vid) return false;
  const d = h.del.find((x) => x.port === dst);
  return !!d && d.ok && !d.mix && (!o.mode || d.mode === o.mode);
}
export function notTo(src: number, dst: number, tag?: number | null) {
  const h = last(src, tag);
  return !!h && (h.drop || !h.del.some((x) => x.port === dst && x.ok));
}
export function noEgress(src: number, dst: number, tag?: number | null) {
  const h = last(src, tag);
  return !!h && (h.drop || !h.del.some((x) => x.port === dst));
}
export const allOf = <T,>(arr: T[], f: (x: T) => boolean) => arr.every(f);
