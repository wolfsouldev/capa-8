// Estado del laboratorio de rutas estáticas (módulo 16): la red, la decisión de cada router y el historial.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { nodeOf, segOf, ifOf, isRouter, addRoute, delRoute, rkey, isDefault, ifUp, cidr, NULL0, type RNode, type SRoute, type Entry, type Res } from '../../engine/rt';
import { net, type RtS } from './scene';

export const blank = (): RtS => net();
export const validS = (s: any): s is RtS => !!s && s.v === 1 && Array.isArray(s.nodes) && Array.isArray(s.segs);

export interface Log {
  id: number;
  k: 'ping' | 'cfg' | 'fail';
  t: string;
  ok: boolean;
}
/** lo que decide un router con un paquete: se dibuja junto a él */
export interface Dec {
  node: string;
  dst: string;
  rows: Entry[];
  /** 'null0', 'none' o nada */
  end?: string;
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  /** interfaz elegida: 'router:G0/1' */
  port: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  dec: null as Dec | null,
  /** segmento por el que va el paquete (se resalta) */
  hot: [] as string[],
  hist: [] as Log[],
  /** pestaña del panel: un router */
  tab: 'nucleo',
  cli: { m: 'user' as 'user' | 'priv' | 'conf' | 'if', ifc: '' },
});
export const gev = new SvelteSet<string>();
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}

export const node = (id: string) => nodeOf(G.S, id);
export const nameOf = (id: string) => node(id)?.name ?? id;
export const routers = () => G.S.nodes.filter((n) => n.kind === 'router');
export const hosts = () => G.S.nodes.filter((n) => !isRouter(n));
export const byIp = (ip: string) => G.S.nodes.find((n) => n.ifs.some((i) => i.ip === ip));
export const ipOf = (id: string) => node(id)?.ifs[0]?.ip ?? '';
/** los equipos a los dos lados de un cable punto a punto, o el router de una LAN y sus equipos */
export const onSeg = (seg: string) => G.S.nodes.flatMap((n) => n.ifs.filter((i) => i.seg === seg).map((i) => ({ n, i })));
export const segName = (seg: string) => {
  const s = segOf(G.S, seg);
  const m = onSeg(seg);
  if (s?.kind === 'p2p') return m.map((x) => x.n.name).join(' ↔ ');
  return `LAN de ${m.find((x) => isRouter(x.n))?.n.name ?? seg}`;
};

// ---------- cambios ----------
function change(mut: () => void) {
  mut();
  G.mark = {};
  G.say = {};
  G.dec = null;
  G.hot = [];
}
export function addR(id: string, r: SRoute): string | null {
  const n = node(id);
  if (!n || n.fixed) return 'este equipo no se configura';
  let err: string | null = null;
  change(() => (err = addRoute(n, r)));
  if (err) return err;
  const k = rkey(r);
  gev.add('route-add');
  gev.add(`route-add-${id}`);
  gev.add(`route-add-${id}-${k}`);
  if (isDefault(r)) gev.add(`default-${id}`);
  if (r.dev === NULL0) gev.add(`null0-${id}`);
  if ((r.ad ?? 1) > 1) gev.add(`float-${id}`);
  log('cfg', `${n.name}: ip route ${cidr(r.dst, r.prefix)} ${r.dev ?? ''}${r.via ? ' ' + r.via : ''}${r.ad && r.ad !== 1 ? ' ' + r.ad : ''}`.replace(/\s+/g, ' '), true);
  return null;
}
export function delR(id: string, r: Partial<SRoute> & { dst: string; prefix: number }): number {
  const n = node(id);
  if (!n) return 0;
  let k = 0;
  change(() => (k = delRoute(n, r)));
  if (k) {
    gev.add('route-del');
    gev.add(`route-del-${id}-${rkey(r)}`);
    log('cfg', `${n.name}: no ip route ${cidr(r.dst, r.prefix)}`, true);
  }
  return k;
}
export function setShut(id: string, ifc: string, v: boolean) {
  const n = node(id);
  const i = n && ifOf(n, ifc);
  if (!i || !!i.shut === v) return;
  change(() => (i.shut = v));
  gev.add(`${v ? 'shut' : 'noshut'}-${id}-${i.name}`);
  log('fail', `${n!.name} ${i.name}: ${v ? 'shutdown' : 'no shutdown'}.`, !v);
}
export function toggleSeg(seg: string) {
  const s = segOf(G.S, seg);
  if (!s) return;
  const down = !s.down;
  change(() => (s.down = down));
  gev.add((down ? 'cut-' : 'plug-') + seg);
  log('fail', `${down ? 'Cortado' : 'Enchufado'}: ${segName(seg)}.`, !down);
}
export function notePing(a: string, dst: string, res: Res) {
  const b = byIp(dst)?.id ?? dst;
  gev.add('ping');
  gev.add('ping-' + res);
  gev.add(`ping-${a}-to-${b}-${res}`);
}
export const ifState = (n: RNode, name: string) => {
  const i = ifOf(n, name)!;
  return i.shut ? 'administratively down' : ifUp(G.S, i) ? 'up' : 'down';
};

// ---------- dibujo ----------
export const RW = 172,
  RH = 58,
  HW = 168,
  HH = 54,
  SWW = 44,
  SWH = 18;
export const pos = (id: string) => {
  const n = node(id);
  return { x: n?.x ?? 0, y: n?.y ?? 0 };
};
export const half = (n: RNode): [number, number] => (isRouter(n) ? (n.kind === 'isp' ? [62, 26] : [RW / 2, RH / 2]) : [HW / 2, HH / 2]);
/** desde el centro de un equipo, el punto del borde hacia otro punto */
export function edge(n: RNode, to: { x: number; y: number }) {
  const [hw, hh] = half(n);
  const dx = to.x - n.x,
    dy = to.y - n.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: n.x + dx * t, y: n.y + dy * t };
}
/** los tramos de cable de un segmento: [desde, hasta, equipo, interfaz] */
export function pieces(seg: string) {
  const s = segOf(G.S, seg)!;
  const m = onSeg(seg);
  if (s.kind === 'p2p') {
    if (m.length < 2) return [];
    const [a, b] = m;
    return [{ p: edge(a.n, b.n), q: edge(b.n, a.n), a, b }];
  }
  const sw = { x: s.x!, y: s.y! };
  return m.map((x) => ({ p: edge(x.n, sw), q: sw, a: x, b: null }));
}
/** dónde va la etiqueta de una interfaz: sobre su cable, a 30 px del equipo */
export function ifPt(n: RNode, name: string) {
  const i = ifOf(n, name)!;
  const s = segOf(G.S, i.seg)!;
  const other = s.kind === 'p2p' ? onSeg(i.seg).find((x) => x.n !== n)?.n : null;
  const to = other ? { x: other.x, y: other.y } : { x: s.x!, y: s.y! };
  const e = edge(n, to);
  const dx = to.x - e.x,
    dy = to.y - e.y;
  const l = Math.hypot(dx, dy) || 1;
  return { x: e.x + (dx / l) * 16, y: e.y + (dy / l) * 16 };
}
export { cidr, isDefault };
export type { RtS };
