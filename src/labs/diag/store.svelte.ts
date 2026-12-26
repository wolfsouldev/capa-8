// Estado del laboratorio de diagnóstico avanzado (módulo 29).
import { SvelteSet } from 'svelte/reactivity';
import type { Mark } from '../../engine/arp';
import { causes, CAUSE, LAYS, probe, type Cause, type Cfg, type Dg, type Flow, type Hop, type Lay, type Mode, type MRow, type NId, type Pkt, type Who } from '../../engine/dg';
import { display, look, type Row } from '../../engine/dgcap';
import { toast } from '../shell/ui.svelte';
import { net } from './scene';

export type P = { x: number; y: number };
export const validS = (s: any): s is Dg => !!s && s.v === 1 && !!s.c?.ptb && !!s.c?.l3 && !!s.base?.l3 && Array.isArray(s.dx);
export interface Log { id: number; t: string; ok: boolean }
export const G = $state({
  S: net() as Dg,
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  mark: {} as Record<string, Mark>,
  hist: [] as Log[],
  last: null as { t: string; ok: boolean } | null,
  /** la última captura, y qué la produjo */
  pk: [] as Pkt[],
  what: '',
  flow: null as Flow | null,
  filt: '',
  row: null as number | null,
  /** el último traceroute */
  tr: null as { from: NId; to: NId; mode: Mode; hops: Hop[]; m: MRow[] | null; ok: boolean } | null,
  /** tamaños probados con «no partir» */
  sizes: [] as { size: number; ok: boolean; by: string; mtu: number }[],
  lay: {} as Partial<Record<Lay, { ok: boolean; t: string }>>,
  tests: 0,
  guess: '' as Cause | '',
  miss: 0,
});
export const gev = new SvelteSet<string>();
export const ev = (...l: string[]) => { for (const e of l) gev.add(e); };
let seq = 0;
export function log(t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, t, ok }];
}
/** cambiar algo de la red: lo que se había medido ya no vale */
export function set(f: (c: Cfg) => void, ...e: string[]) {
  const n = $state.snapshot(G.S) as Dg;
  f(n.c);
  G.S = n;
  G.lay = {};
  G.tr = null;
  G.sizes = [];
  G.last = null;
  G.mark = {};
  ev('cfg', ...e);
}
export function captured(pk: Pkt[], what: string, flow: Flow | null = null) {
  G.pk = pk;
  G.what = what;
  G.flow = flow;
  G.row = null;
  seen();
}

// ---------- la captura
export const rows = (): Row[] => look(G.pk, G.S.pt);
export function shown(all: Row[]): { rows: Row[]; e: string } {
  const f = display(G.filt);
  return f.ok ? { rows: all.filter(f.f), e: '' } : { rows: all, e: f.e };
}
const KIND: Record<string, (r: Row) => boolean> = { dns: (r) => r.p.proto === 'DNS', rst: (r) => r.tag === 'rst', syn: (r) => r.p.f.startsWith('S'), retr: (r) => ['retr', 'fast', 'dup', 'gap'].includes(r.tag), icmp: (r) => r.p.proto === 'ICMP', big: (r) => r.len > 1400, web: (r) => [r.p.sp, r.p.dp].includes(443), late: (r) => r.dt > 1000 };
/** qué se está viendo: f-dns, f-retr… y f-<tipo>-<punto> */
export function seen() {
  if (!G.filt.trim() || !G.pk.length) return;
  const s = shown(rows());
  if (s.e) return;
  ev('filt', ...(/&&|\band\b/.test(G.filt) && s.rows.length ? ['filt-and'] : []));
  if (/frame\.len\s*>|ip\.len\s*>|tcp\.len\s*>/.test(G.filt)) ev(`big-at-${G.S.pt}`, `big-at-${G.S.pt}-${s.rows.length ? 'some' : 'none'}`);
  for (const [k, f] of Object.entries(KIND)) if (s.rows.length && s.rows.every(f)) ev('f-' + k, `f-${k}-${G.S.pt}`);
}
export function setPt(p: NId) {
  G.S.pt = p;
  G.row = null;
  if (G.pk.length) {
    const l = rows();
    ev('pt-' + p);
    if (l.some((r) => r.p.f === 'SA')) ev('sa-at-' + p); else ev('no-sa-at-' + p);
  }
  seen();
}
export function setFilt(s: string) {
  G.filt = s;
  G.row = null;
  seen();
}
export function pickRow(r: Row) {
  G.row = r.p.id;
  ev('row', 'row-' + r.p.proto.toLowerCase(), ...(r.p.f ? ['row-f-' + r.p.f] : []), ...(r.tag ? ['row-' + r.tag] : []), ...(r.p.info === 'Client Hello' ? ['row-hello'] : []));
}

// ---------- capa a capa, y el diagnóstico
export function doLay(id: Lay, w: Who) {
  const r = probe($state.snapshot(G.S.c) as Cfg, w, id);
  G.lay = { ...G.lay, [id]: { ok: r.ok, t: r.t } };
  G.tests++;
  if (r.pk.length) captured(r.pk, `Prueba «${LAYS.find((l) => l.id === id)!.t}» desde ${w === 'ana' ? 'Ana' : 'Luis'}`);
  ev('lay-' + id, `lay-${w}-${id}`, `lay-${w}-${id}-${r.ok ? 'ok' : 'bad'}`);
}
/** lo que hay que acertar: en un caso, lo que estaba roto al empezar */
export const truth = (S: Dg) => causes(S.blind || S.dx.length ? S.base : S.c);
export function diagnose(x: Cause): boolean {
  const t = truth(G.S);
  if (!t.includes(x)) {
    G.miss++;
    ev('dx-bad');
    toast(t.length ? `No cuadra. Con eso se vería: ${CAUSE[x].see}.` : 'Ahora mismo no hay nada roto.', 'e');
    return false;
  }
  if (!G.S.dx.includes(x)) G.S.dx = [...G.S.dx, x];
  ev('dx', 'dx-' + x);
  const left = t.filter((c) => !G.S.dx.includes(c)).length;
  if (!left) { G.S.blind = false; ev('dx-all'); }
  toast(left ? 'Eso es. Pero hay algo más.' : 'Eso es. Ya puedes arreglarlo en la Ficha.', 'g');
  return true;
}

// ---------- dónde está cada cosa en el mapa
const POS: Record<string, P> = { ana: { x: 112, y: 128 }, luis: { x: 112, y: 330 }, r1: { x: 334, y: 228 }, r2: { x: 605, y: 228 }, r3: { x: 876, y: 228 }, srv: { x: 1086, y: 128 }, dns: { x: 1086, y: 330 }, x99: { x: 1000, y: 430 } };
export const LOW = 430;
export const pos = (id: string): P => POS[id];
