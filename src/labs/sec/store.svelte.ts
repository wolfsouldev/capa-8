// Estado del laboratorio de seguridad en capa 2 (módulo 28).
import { SvelteSet } from 'svelte/reactivity';
import type { Mark } from '../../engine/arp';
import { attack, AIDS, cycle, HN, hostOf, judge, PIDS, PN, portCmds, renew, setPort, settle, type AId, type HId, type Judge, type Lease, type Patch, type PId, type Sec } from '../../engine/sec';
import { toast } from '../shell/ui.svelte';
import { net } from './scene';

export type P = { x: number; y: number };
export const validS = (s: any): s is Sec => !!s && s.v === 1 && !!s.ports?.up && Array.isArray(s.hosts) && !!s.snoop?.vlans && Array.isArray(s.act) && Array.isArray(s.acl);
export interface Log { id: number; k: 'run' | 'cfg'; t: string; ok: boolean }
export const G = $state({
  S: net() as Sec,
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  mark: {} as Record<string, Mark>,
  hist: [] as Log[],
  last: null as { t: string; ok: boolean } | null,
  /** el puerto que se edita en la vista del switch, y si va para los seis */
  port: 'p4' as PId,
  multi: false,
  /** lo último que dijo cada ataque */
  res: {} as Partial<Record<AId, { ok: boolean; why: string }>>,
});
export const gev = new SvelteSet<string>();
export function edit<T>(f: (S: Sec) => T): T {
  const n = $state.snapshot(G.S) as Sec;
  const was = PIDS.filter((p) => n.ports[p].err);
  const r = f(n);
  G.S = n;
  for (const p of PIDS) if (n.ports[p].err && !was.includes(p)) gev.add('down-' + p);
  return r;
}
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}

// ---------- dónde está cada cosa en el mapa
export const BUS = 214;
export const UPX = 600;
const FIX: Record<string, P> = { r1: { x: 210, y: 46 }, sw2: { x: UPX, y: 46 }, srv: { x: 990, y: 46 }, 'p:up': { x: UPX, y: 160 } };
export const portX = (p: PId) => 112 + PIDS.indexOf(p) * 195.2;
export function pos(id: string): P {
  if (FIX[id]) return FIX[id];
  if (id.startsWith('p:')) return { x: portX(id.slice(2) as PId), y: 276 };
  if (id === 'h:toma') return { x: portX('p6'), y: 408 };
  const h = hostOf(G.S, id.slice(2) as HId);
  return { x: portX(h?.at || 'p4'), y: h?.id === 'eva' ? 512 : h?.at ? 408 : 512 };
}

// ---------- cambiar cosas
const fresh = () => { G.last = null; G.res = {}; };
export function change(f: (S: Sec) => void, ...ev: string[]) {
  edit((S) => { f(S); settle(S); });
  fresh();
  for (const e of ['cfg', ...ev]) gev.add(e);
}
export function patch(o: Patch, ...ev: string[]): boolean {
  const ids = G.multi && G.port !== 'up' ? PIDS : [G.port];
  const e = edit((S) => setPort(S, ids, o));
  if (e) { toast(/dynamic/.test(e) ? 'Port security no va en un puerto automático: ponlo antes en modo access.' : /802/.test(e) ? '802.1X necesita el puerto en modo access.' : 'Hay más MAC aprendidas que ese máximo. Olvídalas antes.', 'e'); gev.add('rejected'); return false; }
  fresh();
  for (const x of ['cfg', ...ev]) gev.add(x);
  return true;
}
export function raise(p: PId) {
  const had = G.S.ports[p].err;
  edit((S) => cycle(S, [p]));
  fresh();
  const now = G.S.ports[p].err;
  gev.add('raise');
  gev.add('raise-' + p + (now ? '-again' : '-ok'));
  if (now) toast('Ha vuelto a caer: la causa sigue ahí.', 'e');
  else if (had) toast('Puerto levantado.', 'g');
}
export function doRenew(id: HId): Lease {
  const r = edit((S) => renew(S, id));
  G.last = null;
  for (const e of ['renew', 'renew-' + id, `renew-${id}-${r.ok ? r.who : r.code}`]) gev.add(e);
  log('run', `${HN[id]} pide dirección: ${r.ok ? (r.who === 'x' ? 'se la da el intruso' : 'se la da el servidor') : 'se queda sin ella'}.`, r.who === 'srv');
  return r;
}
export function doAttack(id: AId): Judge {
  const r = edit((S) => attack(S, id));
  G.last = null;
  G.res = { ...G.res, [id]: { ok: r.ok, why: r.why } };
  for (const e of ['atk', 'atk-' + id, `atk-${id}-${r.ok ? 'ok' : r.by}`]) gev.add(e);
  return r;
}
export function calm() {
  edit((S) => { S.act = []; });
  G.res = {};
  gev.add('calm');
}
export function moveX(at: PId | '') {
  edit((S) => { hostOf(S, 'x').at = at; S.act = []; settle(S); });
  fresh();
  gev.add('x-' + (at || 'out'));
}
/** cuántos ataques pararía la configuración de ahora */
export const stopped = (S: Sec) => AIDS.filter((a) => !judge(S, a, false).ok).length;
export const runText = (S: Sec, p: PId) => [`interface ${PN[p]}`, ...portCmds(S, p).map((x) => ' ' + x)];
