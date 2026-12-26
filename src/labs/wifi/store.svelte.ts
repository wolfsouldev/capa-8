// Estado del laboratorio de Wi-Fi (módulo 25): el edificio, lo que se mira en cada vista y la última prueba.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { FLOOR, type Band, type P } from '../../engine/rf';
import { ios } from '../../engine/swios';
import { APNAME, CLI, cli, type ApId, type Cli, type CliId, type Near, type Wlan } from '../../engine/wlan';
import { net } from './scene';

export const validS = (s: any): s is Wlan => !!s && s.v === 1 && Array.isArray(s.aps) && s.aps.length === 3 && Array.isArray(s.clis) && !!s.ports?.ap1 && !!s.rad?.users;
export interface Log { id: number; k: 'run' | 'cfg'; t: string; ok: boolean }
export type Heat = '5' | '2' | 'ch' | 'off';
export const G = $state({
  S: net() as Wlan,
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hist: [] as Log[],
  last: null as { t: string; ok: boolean } | null,
  heat: '5' as Heat,
  /** qué banda se mira en la vista Canales */
  band: '2' as Band,
  /** el aparato que está paseando, y dónde va */
  ghost: null as (P & { id: CliId; near: Near | null; lost: boolean }) | null,
  fr: 0,
  cmds: [] as string[],
});
export const gev = new SvelteSet<string>();
export function edit<T>(f: (N: Wlan) => T): T {
  const n = $state.snapshot(G.S) as Wlan;
  const r = f(n);
  G.S = n;
  return r;
}
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
/** los nodos fijos, fuera del plano */
export const POS: Record<string, P> = { bar: { x: 110, y: 562 }, radius: { x: 420, y: 540 }, moodle: { x: 420, y: 588 }, sw1: { x: 700, y: 564 }, r1: { x: 1000, y: 564 } };
export function pos(id: string): P {
  if (G.ghost?.id === id) return G.ghost;
  return POS[id] ?? (id === 'evil' ? G.S.evil : (G.S.aps.find((a) => a.id === id) ?? G.S.clis.find((c) => c.id === id) ?? { x: 0, y: 0 }));
}
export const nameOf = (id: string) => CLI[id as CliId]?.name ?? APNAME[id] ?? ({ sw1: 'SW1', radius: 'Servidor RADIUS', moodle: 'Moodle', r1: 'R1 e Internet', web: 'example.com', gest: 'la gestión de AP1' } as Record<string, string>)[id] ?? id;
export const kindOf = (id: string) => (id in CLI ? 'cli' : /^ap\d$/.test(id) ? 'ap' : id);
export function moveTo(id: string, x: number, y: number) {
  const k = kindOf(id);
  const hw = k === 'cli' ? 56 : 32;
  const px = Math.round(Math.min(FLOOR.x + FLOOR.w - hw, Math.max(FLOOR.x + hw, x)));
  const py = Math.round(Math.min(FLOOR.y + FLOOR.h - 24, Math.max(FLOOR.y + 24, y)));
  edit((N) => void Object.assign(k === 'evil' ? N.evil : (N.aps.find((a) => a.id === id) ?? cli(N, id)), { x: px, y: py }));
  G.last = null;
  gev.add('move');
  gev.add('move-' + id);
}
export function setCli(id: string, o: Partial<Cli>) {
  edit((N) => void Object.assign(cli(N, id), o));
  G.last = null;
}
/** órdenes del switch, como si se escribieran en conf t */
export function cfgRun(lines: string[]): string | null {
  const n = $state.snapshot(G.S) as Wlan;
  const m = n.mode;
  n.mode = 'config';
  for (const l of lines) {
    const x = ios(n, l);
    if (!x.ok) return x.out.map((y) => y.map((z) => z[0]).join('')).join(' ');
  }
  n.mode = m;
  G.S = n;
  G.cmds = lines;
  G.last = null;
  gev.add('gui-cfg');
  log('cfg', `SW1: ${lines.at(-1)}`, true);
  return null;
}
export const apOf = (N: Wlan, id: string) => N.aps.find((a) => a.id === id)!;
export type { ApId };
