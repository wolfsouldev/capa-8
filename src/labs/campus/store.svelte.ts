// Estado del laboratorio del proyecto final (módulo 30).
import { SvelteSet } from 'svelte/reactivity';
import { ENDS, type Cp, type LId } from '../../engine/cp';
import { phase } from './scene';

export type P = { x: number; y: number };
export const validS = (s: any): s is Cp => !!s && s.v === 1 && !!s.site?.a?.rows && !!s.w?.a1 && !!s.pol?.alu && !!s.svc && Array.isArray(s.cut);
export interface Log { id: number; t: string; ok: boolean }
export const G = $state({
  S: phase(0) as Cp,
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  mark: {} as Record<string, 'ok' | 'bad'>,
  hist: [] as Log[],
  last: null as { t: string; ok: boolean } | null,
  /** por dónde ha ido la última prueba */
  path: [] as string[],
  from: 'a:alu',
  to: 'web',
});
export const gev = new SvelteSet<string>();
export const ev = (...l: string[]) => { for (const e of l) gev.add(e); };
let seq = 0;
export function log(t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-9), { id: ++seq, t, ok }];
}
/** cambiar algo del campus: lo que se había probado ya no vale */
export function set(f: (S: Cp) => void, ...e: string[]) {
  const n = $state.snapshot(G.S) as Cp;
  f(n);
  G.S = n;
  G.path = [];
  G.mark = {};
  G.last = null;
  ev('cfg', ...e);
}
export function cut(id: string) {
  const was = G.S.cut.includes(id);
  set((S) => { S.cut = was ? S.cut.filter((x) => x !== id) : [...S.cut, id]; }, was ? 'mend' : 'cut', was ? 'mend-' + id : 'cut-' + id);
}

// ---------- dónde está cada cosa en el mapa
export const BX: Record<string, number> = { a: 150, b: 450, c: 750, s: 1050 };
const POS: Record<string, P> = { isp1: { x: 400, y: 48 }, isp2: { x: 800, y: 48 }, fw1: { x: 400, y: 146 }, fw2: { x: 800, y: 146 }, core1: { x: 400, y: 250 }, core2: { x: 800, y: 250 }, ...Object.fromEntries(Object.entries(BX).map(([s, x]) => [s, { x, y: 420 }])) };
export const pos = (id: string): P => POS[id];
/** los dos extremos de un enlace, y dónde va su etiqueta */
export function line(l: LId): { a: P; z: P; t: P } {
  const [x, y] = ENDS[l], a = pos(x), z = pos(y);
  if (x in BX) { const e = { x: z.x, y: 284 }, k = 35 / 136; return { a, z: e, t: { x: a.x + (e.x - a.x) * k, y: 385 } }; }
  return { a, z, t: { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 } };
}
