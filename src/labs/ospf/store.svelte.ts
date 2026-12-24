// Estado del laboratorio de OSPF (módulo 22): la red, lo que se mira en cada vista y la última prueba.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { ios, solve, host, rt, type ONet, type Trip } from '../../engine/ospf';
import { net, POS, type OspfS } from './scene';

export const blank = (): OspfS => net();
export const validS = (s: any): s is OspfS => !!s && s.v === 1 && Array.isArray(s.R) && s.R.length >= 6 && Array.isArray(s.cuts) && !!s.dr && !!s.lsa;

export interface Log {
  id: number;
  k: 'run' | 'cfg' | 'net';
  t: string;
  ok: boolean;
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hist: [] as Log[],
  last: null as { t: Trip; to: string } | null,
  /** el router que se configura en la vista Routers */
  r: 'r1',
  db: { r: 'r1', area: 0, cmp: 'r2', lsa: '' },
  spf: { root: 'r2', area: 0, order: ['r2'] as string[], bad: '' },
  /** las últimas órdenes IOS que generó la vista Routers */
  cmds: [] as string[],
});
export const gev = new SvelteSet<string>();
/** lo que saben ahora mismo los routers */
const know = $derived(solve($state.snapshot(G.S) as ONet));
export const K = () => know;
/** cambia la red sobre una copia y la deja puesta de una vez */
export function edit<T>(f: (N: ONet) => T): T {
  const n = $state.snapshot(G.S) as ONet;
  const r = f(n);
  G.S = n;
  return r;
}
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
/** los puntos medios de cada cable, para colgar avisos */
export const mid = (leg: string) => {
  const [a, b] = ENDS[leg] ?? ['r1', 'r1'];
  return { x: (POS[a].x + POS[b].x) / 2, y: (POS[a].y + POS[b].y) / 2 };
};
export const ENDS: Record<string, [string, string]> = { a: ['r1', 'r2'], b: ['r1', 'r3'], c: ['r2', 'r3'], d: ['r5', 'r6'], 't:r1': ['r1', 'sw'], 't:r4': ['r4', 'sw'], 't:r5': ['r5', 'sw'], isp: ['r4', 'web'] };
export const CABLES: { id: string; name: string }[] = [
  { id: 'a', name: 'R1 a R2 (1 Gb/s)' },
  { id: 'b', name: 'R1 a R3 (1 Gb/s)' },
  { id: 'c', name: 'R2 a R3 (100 Mb/s)' },
  { id: 'd', name: 'R5 a R6 (100 Mb/s)' },
  { id: 't:r1', name: 'R1 a la troncal' },
  { id: 't:r4', name: 'R4 a la troncal' },
  { id: 't:r5', name: 'R5 a la troncal' },
  { id: 'isp', name: 'R4 a Internet' },
];
export const cableName = (id: string) => CABLES.find((c) => c.id === id)?.name ?? id;
export const pos = (id: string) => (id.startsWith('l-') ? mid(id.slice(2)) : (POS[id] ?? { x: 0, y: 0 }));
export const nameOf = (id: string) => host(id)?.name ?? G.S.R.find((r) => r.id === id)?.name ?? id;
export const RS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];

/** ejecuta órdenes IOS en un router como si se escribieran en conf t; devuelve el error, si lo hay */
export function cfgRun(id: string, lines: string[], exec = false): string | null {
  const er = edit((N) => {
    const r = rt(N, id);
    const m = r.mode;
    r.mode = exec ? 'exec' : 'config';
    for (const l of lines) {
      const x = ios(N, id, l);
      for (const e of x.ev) gev.add(e);
      if (!x.ok) {
        r.mode = m;
        return x.out.map((y) => y.map((z) => z[0]).join('')).filter((y) => !/^\s*\^$/.test(y)).join(' ').replace(/% (Invalid input detected at '\^' marker\.|Incomplete command\.)\s*/, '') || 'Esa orden no vale.';
      }
    }
    r.mode = m;
    return null;
  });
  if (er) return er;
  gev.add('gui-cfg');
  G.cmds = [`${nameOf(id)}:`, ...lines];
  G.last = null;
  log('cfg', `${nameOf(id)}: ${lines.filter((l) => !/^(interface|router ospf 1$)/.test(l)).join('; ') || lines.join('; ')}`, true);
  return null;
}
