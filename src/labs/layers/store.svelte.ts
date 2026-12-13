// Estado del laboratorio de capas (módulo 3).
import { SvelteSet } from 'svelte/reactivity';
import { Tween } from 'svelte/motion';
import { cubicInOut } from 'svelte/easing';
import { trayFor, want, faultSpec, CLASSIFY, type Model, type Msg, type HdrId, type Fault, type Stage } from '../../engine/layers';
import { SimNet } from '../../engine/term/net';
import type { RunResult } from '../../engine/term/shell';

export interface LayersS {
  v: 1;
  model: Model;
  msg: Msg;
  pz: { msg: Msg; slots: (HdrId | null)[]; tray: HdrId[]; decoys: boolean };
  /** elemento → capa elegida */
  cls: Record<string, number | null>;
  items: string[];
  fault: Fault;
  fixed: boolean;
  guesses: number[];
  /** a quién le pasa la avería */
  who: string;
}

export function blank(): LayersS {
  return { v: 1, model: 'tcpip', msg: 'web', pz: puzzle('web'), cls: {}, items: [], fault: 'none', fixed: false, guesses: [], who: '' };
}
export function puzzle(msg: Msg, decoys = false): LayersS['pz'] {
  return { msg, slots: Array(want(msg).length).fill(null), tray: trayFor(msg, decoys), decoys };
}
export function classify(items: string[]): Pick<LayersS, 'items' | 'cls'> {
  return { items, cls: Object.fromEntries(items.map((i) => [i, null])) };
}
export const ALL_ITEMS = Object.keys(CLASSIFY);

export const LY = $state({
  S: blank(),
  busy: false,
  stage: null as Stage | null,
  /** pasos ya mostrados de la animación en curso */
  log: [] as Stage[],
  cap: '',
  /** en modo paso a paso, la animación espera a «Siguiente» */
  waiting: false,
  pzRes: null as boolean[] | null,
  clsRes: null as Record<string, boolean> | null,
  verdict: null as { ok: boolean; n: number } | null,
});
export const lev = new SvelteSet<string>();
export const POS = new Tween({ x: 135, y: 150 }, { duration: 500, easing: cubicInOut });

// ---------- puzzle ----------
export function placePiece(id: HdrId) {
  const pz = LY.S.pz;
  const k = pz.slots.indexOf(null);
  if (k < 0 || pz.slots.includes(id)) return;
  pz.slots[k] = id;
  LY.pzRes = null;
}
export function removePiece(k: number) {
  LY.S.pz.slots[k] = null;
  LY.pzRes = null;
}

// ---------- diagnóstico ----------
export const effFault = () => (LY.S.fixed ? 'none' : LY.S.fault);
export const diagNet = () => new SimNet(faultSpec(effFault()));
export function diagRan(r: RunResult) {
  if (!r.cmd) return;
  lev.add('cmd-' + r.cmd);
  const a = r.args.join(' ');
  if (r.cmd === 'ip' && /\b(l|link)\b/.test(a)) lev.add('ip-link');
  if (r.cmd === 'ip' && /\b(a|addr|address)\b/.test(a)) lev.add('ip-addr');
  if (r.cmd === 'ip' && /\b(n|neigh)\b/.test(a)) lev.add('ip-neigh');
  if (r.cmd === 'ip' && /\b(r|route)\b/.test(a)) lev.add('ip-route');
  if (r.cmd === 'ethtool') lev.add('ethtool');
  if (r.cmd === 'ping') {
    lev.add(r.ok ? 'ping-ok' : 'ping-bad');
    if (a.includes('192.168.10.1') && !a.includes('192.168.10.10')) lev.add(r.ok ? 'ping-gw-ok' : 'ping-gw-bad');
  }
  if (r.cmd === 'nslookup' || r.cmd === 'dig' || r.cmd === 'host') lev.add(r.ok ? 'dns-ok' : 'dns-bad');
  if (r.cmd === 'nc') lev.add(r.ok ? 'nc-ok' : 'nc-bad');
  if (r.cmd === 'curl') {
    lev.add('curl');
    if (r.ok && effFault() === 'none') lev.add('curl-ok');
  }
}
