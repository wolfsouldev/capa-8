// Estado del laboratorio de Spanning Tree (módulo 14): la red, el árbol de cada momento, el reloj de la
// convergencia y el ping continuo.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import {
  stp, statesOf, statesAt, converge, applyGuard, reach, hasLoop, swOf, hostOf, portOf, linkAt, linkLive, nameOfDev, prioOk, pprioOk, ifName, far, isSw,
  type Topo, type Conv, type States, type Cause, type Mode, type SPort, type Speed, type Bpdu, type SLink,
} from '../../engine/stp';
import { net, NP, type StpS } from './scene';
import { toast } from '../shell/ui.svelte';

export const blank = (): StpS => net({ prio: { nucleo: 4096 } });
export const validS = (s: any): s is StpS => !!s && s.v === 1 && Array.isArray(s.sw) && Array.isArray(s.hosts) && Array.isArray(s.links) && ['off', 'stp', 'rstp'].includes(s.mode);

export interface Log {
  id: number;
  k: 'ping' | 'bcast' | 'conv';
  t: string;
  ok: boolean;
}
export interface Run {
  before: Topo;
  after: Topo;
  c: Conv;
  /** segundo del reloj en que empezó */
  t0: number;
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  /** puerto elegido: 'lab1:2' */
  port: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  /** BPDU que se ve en la tira de abajo */
  bpdu: null as (Bpdu & { at: string }) | null,
  /** reloj simulado (segundos) y su velocidad (segundos simulados por segundo real) */
  clock: 0,
  rate: 5,
  run: null as Run | null,
  /** ping continuo */
  watch: null as { a: string; b: string; log: string; lost: number } | null,
  /** tormenta en marcha: cables calientes y copias recibidas */
  hot: [] as string[],
  got: {} as Record<string, number>,
  frames: 0,
  hist: [] as Log[],
  /** pestaña del panel: switch elegido */
  swTab: 'nucleo',
  cli: { m: 'user' as 'user' | 'priv' | 'conf' | 'if', ifs: [] as number[] },
});
export const gev = new SvelteSet<string>();
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}

// ---------- el árbol de ahora ----------
/** el árbol ya convergido de la red actual */
export const topo = (): Topo => stp(G.S);
/** segundo de la convergencia en curso */
export const runT = () => (G.run ? G.clock - G.run.t0 : 0);
/** estado de los puertos en este momento (a medio converger, si toca) */
export function eff(): States {
  if (G.run) return statesAt(G.run.before, G.run.after, G.run.c, runT());
  return statesOf(topo());
}
export const sw = (id: string) => swOf(G.S, id);
export const nameOf = (id: string) => nameOfDev(G.S, id);
export const host = (id: string) => hostOf(G.S, id);
export const byIp = (ip: string) => G.S.hosts.find((h) => h.ip === ip);
export const managed = () => G.S.sw.filter((s) => s.kind === 'sw');
export const linkOf = (id: string) => G.S.links.find((l) => l.id === id);
export const ends = (l: SLink) => `${nameOf(l.a.dev)} ${isSw(G.S, l.a.dev) ? ifName(l.a.port) : ''} ↔ ${nameOf(l.b.dev)} ${isSw(G.S, l.b.dev) ? ifName(l.b.port) : ''}`.replace(/ +/g, ' ');
export const between = (l: SLink) => isSw(G.S, l.a.dev) && isSw(G.S, l.b.dev);
export const STATE: Record<string, [string, string]> = {
  fwd: ['Forwarding', 'reenvía'],
  blk: ['Blocking', 'bloqueado'],
  lis: ['Listening', 'escuchando'],
  lrn: ['Learning', 'aprendiendo MAC'],
  dis: ['Disabled', 'apagado'],
};
export const stName = (s: string) => (G.S.mode === 'rstp' && (s === 'blk' || s === 'lis') ? 'Discarding' : STATE[s][0]);
export const ROLE: Record<string, [string, string]> = {
  root: ['Root', 'raíz'],
  desig: ['Designated', 'designado'],
  alt: ['Alternate', 'alternativo'],
  backup: ['Backup', 'de respaldo'],
  off: ['Disabled', 'sin cable'],
  none: ['', 'sin STP'],
};

// ---------- reloj ----------
let timer: ReturnType<typeof setInterval> | null = null;
let lastSec = 0;
function ensureClock() {
  if (timer || typeof window === 'undefined') return;
  lastSec = Math.floor(G.clock);
  timer = setInterval(tick, 100);
}
function tick() {
  G.clock += G.rate * 0.1;
  const s = Math.floor(G.clock);
  while (lastSec < s) {
    lastSec++;
    if (G.watch) {
      const ok = reach(G.S, eff(), G.watch.a, G.watch.b);
      G.watch.log = (G.watch.log + (ok ? '!' : '.')).slice(-90);
      if (!ok) G.watch.lost++;
    }
  }
  if (G.run && runT() >= G.run.c.end) finishRun();
  if (!G.run && !G.watch) stopClock();
}
function stopClock() {
  if (timer) clearInterval(timer);
  timer = null;
}
function finishRun() {
  const r = G.run;
  if (!r) return;
  G.run = null;
  gev.add('conv-end');
  gev.add('conv-end-' + G.S.mode);
  if (G.watch && r.c.end > 0) noteLoss(G.watch.lost - lostAt);
  log('conv', `Convergencia terminada en ${r.c.end} s${G.S.mode === 'rstp' ? ' (RSTP)' : ''}.`, true);
}
let lostAt = 0;
export function noteLoss(n: number) {
  gev.add('loss-' + n);
  gev.add(n === 0 ? 'loss-none' : n <= 2 ? 'loss-small' : n <= 40 ? 'loss-30' : 'loss-50');
}
export function setRate(r: number) {
  G.rate = r;
}
export function startWatch(a: string, b: string) {
  G.watch = { a, b, log: '', lost: 0 };
  gev.add('watch');
  gev.add(`watch-${a}-${b}`);
  ensureClock();
}
export function stopWatch() {
  G.watch = null;
}
/** salta al final de la convergencia en curso */
export function skip() {
  if (!G.run) return;
  G.clock = G.run.t0 + G.run.c.end;
  finishRun();
}

/**
 * Aplica un cambio a la red y arranca la convergencia: los puertos pasan del árbol viejo al nuevo con sus
 * tiempos (STP o RSTP). Devuelve los puertos que apagó el BPDU Guard.
 */
export function change(mut: () => void, cause: Cause): string[] {
  skip();
  const before = topo();
  const rootsB = before.roots.join();
  mut();
  const hit = G.S.mode === 'off' ? [] : applyGuard(G.S);
  const after = topo();
  G.hot = [];
  G.got = {};
  G.frames = 0;
  G.mark = {};
  for (const k of hit) {
    gev.add('err-' + k);
    const [d, n] = k.split(':');
    toast(`BPDU Guard: ${nameOf(d)} ${ifName(+n)} recibió una BPDU y se apagó (err-disabled).`, 'e');
    log('conv', `${nameOf(d)} ${ifName(+n)}: err-disabled por BPDU Guard.`, false);
  }
  for (const r of after.roots) gev.add('root-' + r);
  if (after.roots.join() !== rootsB && after.roots.length) log('conv', `Nueva raíz: ${after.roots.map(nameOf).join(', ')}.`, true);
  const c = converge(before, after, cause);
  if (c.end > 0) {
    G.run = { before, after, c, t0: G.clock };
    lostAt = G.watch?.lost ?? 0;
    gev.add('conv-start');
    ensureClock();
  } else if (G.watch && cause.k !== 'cfg') noteLoss(0);
  if (hasLoop(G.S, eff())) gev.add('loop');
  return hit;
}

// ---------- acciones ----------
export function toggleLink(id: string) {
  const l = linkOf(id);
  if (!l) return;
  const down = !l.down;
  change(() => (l.down = down), { k: down ? 'down' : 'up', devs: [l.a.dev, l.b.dev] });
  gev.add((down ? 'cut-' : 'plug-') + id);
  if (!down && !G.run) gev.add('plug-fast-' + id);
  log('conv', `${down ? 'Cortado' : 'Enchufado'}: ${ends(l)}.`, !down);
}
export function setSpeed(id: string, v: Speed) {
  const l = linkOf(id);
  if (!l || l.speed === v) return;
  change(() => (l.speed = v), { k: 'cfg' });
  gev.add(`speed-${id}-${v}`);
}
export function setMode(m: Mode) {
  if (G.S.mode === m) return;
  change(() => (G.S.mode = m), { k: 'cfg' });
  gev.add('mode-' + m);
  log('conv', m === 'off' ? 'STP apagado en todos los switches.' : `Modo ${m === 'rstp' ? 'RSTP (rapid-pvst)' : 'STP clásico (pvst)'}.`, m !== 'off');
}
export function setPrio(id: string, p: number): string {
  const s = sw(id);
  if (!s) return 'No existe ese switch.';
  if (!prioOk(p)) return 'La prioridad va de 0 a 61440, de 4096 en 4096.';
  if (s.prio === p) return '';
  change(() => (s.prio = p), { k: 'cfg' });
  gev.add(`prio-${id}-${p}`);
  gev.add(`prio-${id}`);
  return '';
}
/** spanning-tree vlan 1 root primary: 24576, o 4096 menos que la raíz si con eso no basta */
export function rootPrimary(id: string): string {
  const me = sw(id);
  if (!me) return 'No existe ese switch.';
  const r = sw(topo().br[id]?.rootId ?? id)!;
  if (r.id === id) return setPrio(id, Math.min(me.prio, 24576));
  const wins = (p: number) => p < r.prio || (p === r.prio && me.mac.toLowerCase() < r.mac.toLowerCase());
  const p = wins(24576) ? 24576 : r.prio - 4096;
  if (p < 0) return 'La raíz ya tiene prioridad 0: no se puede bajar más.';
  return setPrio(id, p);
}
/** spanning-tree vlan 1 root secondary */
export const rootSecondary = (id: string) => setPrio(id, 28672);
export function setPort(id: string, n: number, patch: Partial<SPort>): string {
  const p = portOf(G.S, id, n);
  if (!p) return 'No existe ese puerto.';
  if (patch.prio != null && !pprioOk(patch.prio)) return 'La prioridad del puerto va de 0 a 240, de 16 en 16.';
  if (patch.cost != null && !(Number.isInteger(patch.cost) && patch.cost >= 1 && patch.cost <= 200000000)) return 'El coste va de 1 a 200000000.';
  const was = { ...p };
  change(() => {
    Object.assign(p, patch);
    if ('cost' in patch && patch.cost == null) delete p.cost;
  }, { k: patch.shut === false || patch.err === false ? 'up' : patch.shut ? 'down' : 'cfg', devs: [id] });
  const k = `${id}-${n}`;
  if (patch.edge != null && patch.edge !== was.edge) gev.add(`edge-${k}-${patch.edge ? 'on' : 'off'}`);
  if (patch.guard != null && patch.guard !== was.guard) gev.add(`guard-${k}-${patch.guard ? 'on' : 'off'}`);
  if ('cost' in patch) gev.add(`cost-${k}${patch.cost != null ? '-' + patch.cost : '-auto'}`);
  if (patch.prio != null) gev.add(`pprio-${k}-${patch.prio}`);
  if (patch.shut != null) gev.add(`${patch.shut ? 'shut' : 'noshut'}-${k}`);
  return '';
}
/** shutdown + no shutdown: así se recupera un puerto err-disabled */
export function bounce(id: string, n: number) {
  const p = portOf(G.S, id, n);
  if (!p) return;
  change(() => ((p.err = false), (p.shut = false)), { k: 'up', devs: [id] });
  gev.add(`recover-${id}-${n}`);
}
export const errPorts = () => G.S.sw.flatMap((s) => s.ports.filter((p) => p.err).map((p) => `${s.id}:${p.n}`));
/** qué hay al otro lado de un puerto */
export function peerOf(id: string, n: number) {
  const l = linkAt(G.S, id, n);
  if (!l) return null;
  const e = far(l, id);
  return { l, e, name: nameOf(e.dev) + (isSw(G.S, e.dev) ? ' ' + ifName(e.port) : ''), live: linkLive(G.S, l) };
}
export const ports = (id: string) => (sw(id)?.ports ?? []).slice(0, NP);

// ---------- dibujo (viewBox 1200 x 620) ----------
export const SWW = 210,
  SWH = 78,
  HW = 160,
  HH = 60,
  MW = 170,
  MH = 54;
export const pos = (id: string) => {
  const d = sw(id) ?? host(id);
  return d ? { x: d.x, y: d.y } : { x: 600, y: 300 };
};
const half = (id: string) => {
  const s = sw(id);
  return s ? (s.kind === 'mini' ? [MW / 2, MH / 2] : [SWW / 2, SWH / 2]) : [HW / 2, HH / 2];
};
/** punto donde un cable sale de la tarjeta de un equipo, más `gap` píxeles */
export function exitPt(id: string, toward: { x: number; y: number }, gap = 0) {
  const c = pos(id);
  const [hw, hh] = half(id);
  const dx = toward.x - c.x,
    dy = toward.y - c.y;
  const len = Math.hypot(dx, dy) || 1;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: c.x + dx * t + (dx / len) * gap, y: c.y + dy * t + (dy / len) * gap };
}
/** dónde se dibuja el puerto de un switch sobre su cable */
export function portPt(id: string, n: number) {
  const l = linkAt(G.S, id, n);
  if (!l) return pos(id);
  return exitPt(id, pos(far(l, id).dev), 16);
}

// ---------- eventos de envío ----------
export function notePing(a: string, b: string, ok: boolean) {
  gev.add('ping');
  gev.add('ping-' + (ok ? 'ok' : 'fail'));
  gev.add(`ping-${a}-to-${b}-${ok ? 'ok' : 'fail'}`);
}
export { swOf, isSw };
