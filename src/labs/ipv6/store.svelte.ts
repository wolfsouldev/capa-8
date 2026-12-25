// Estado del laboratorio de IPv6 (módulo 23): la red, lo que se mira en cada vista y la última prueba.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { host, type Browse, type Seg, type Trip, type V6 } from '../../engine/v6';
import { ios, modeOf, type Dev } from '../../engine/v6ios';
import { net, POS } from './scene';

export const validS = (s: any): s is V6 => !!s && s.v === 1 && Array.isArray(s.I) && s.I.length === 4 && Array.isArray(s.cap) && !!s.H?.aula && Array.isArray(s.guard);
export interface Log { id: number; k: 'run' | 'cfg'; t: string; ok: boolean }
export type ExK = 'corta' | 'larga' | 'tipo';
export const G = $state({
  S: net() as V6,
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hist: [] as Log[],
  last: null as { t?: Trip; b?: Browse } | null,
  if: 'g0' as Seg,
  nd: { n: 0, who: 'aula' },
  dir: { ip: '2001:0db8:0034:0010:0000:0000:0000:0001', mac: '52:54:00:12:34:10' },
  ex: { k: 'corta' as ExK, q: '', i: 0, racha: 0, ok: 0, msg: '', good: false, done: false },
  /** las últimas órdenes que generó la vista Router */
  cmds: [] as string[],
});
export const gev = new SvelteSet<string>();
/** cambia la red sobre una copia y la deja puesta de una vez */
export function edit<T>(f: (N: V6) => T): T {
  const n = $state.snapshot(G.S) as V6;
  const r = f(n);
  G.S = n;
  return r;
}
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
export const pos = (id: string) => POS[id] ?? { x: 0, y: 0 };
export const nameOf = (id: string) => host(id)?.name ?? ({ r1: 'R1', isp: 'El proveedor', intruso: 'El intruso', sw1: 'SW1' } as Record<string, string>)[id] ?? id;
/** ejecuta órdenes como si se escribieran en conf t; si una falla no cambia nada y devuelve el aviso */
export function cfgRun(lines: string[], d: Dev = 'r1'): string | null {
  const n = $state.snapshot(G.S) as V6;
  const m = modeOf(n, d);
  const key = d === 'r1' ? 'mode' : 'swMode';
  n[key] = 'config';
  const evs: string[] = [];
  for (const l of lines) {
    const x = ios(n, d, l);
    evs.push(...x.ev);
    if (!x.ok) return x.out.map((y) => y.map((z) => z[0]).join('')).filter((y) => !/^\s*\^$/.test(y)).join(' ').replace(/% (Invalid input detected at '\^' marker\.|Incomplete command\.)\s*/, '') || 'Esa orden no vale.';
  }
  n[key] = m;
  G.S = n;
  for (const e of evs) gev.add(e);
  gev.add('gui-cfg');
  G.cmds = [d === 'r1' ? 'R1:' : 'SW1:', ...lines];
  G.last = null;
  log('cfg', `${d === 'r1' ? 'R1' : 'SW1'}: ${lines.filter((l) => !/^(interface|ipv6 access-list|ipv6 dhcp pool)/.test(l)).join('; ') || lines.join('; ')}`, true);
  return null;
}
