// Estado del laboratorio de agregación de enlaces (módulo 15): la red, el análisis de canales del momento,
// el reparto del tráfico, el reloj (para las averías silenciosas) y el ping continuo.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import {
  analyze, share, reach, applyGuard, swOf, hostOf, portOf, linkAt, far, near, isSw, ifName, nameOfDev, endName, physUp,
  type Ana, type Share, type ChMode, type Hash, type BondMode, type LLink, type LPort, type Speed, type Bond,
} from '../../engine/lacp';
import { net, type LaS } from './scene';
import { toast } from '../shell/ui.svelte';

export const blank = (): LaS => net();
export const validS = (s: any): s is LaS => !!s && s.v === 1 && Array.isArray(s.sw) && Array.isArray(s.hosts) && Array.isArray(s.links) && Array.isArray(s.flows);

export interface Log {
  id: number;
  k: 'ping' | 'cfg' | 'fail';
  t: string;
  ok: boolean;
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  port: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  /** reloj simulado (segundos) y segundos simulados por segundo real */
  clock: 0,
  rate: 5,
  watch: null as { a: string; b: string; log: string; lost: number; streak: number } | null,
  hist: [] as Log[],
  /** pestaña del panel: un switch o un servidor */
  tab: 'nucleo',
  cli: { m: 'user' as 'user' | 'priv' | 'conf' | 'if', ifs: [] as number[], po: 0 },
  /** dibujar los flujos sobre los cables */
  flows: true,
});
export const gev = new SvelteSet<string>();
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}

// ---------- lo de ahora ----------
export const ana = (): Ana => analyze(G.S, G.clock);
export const shareNow = (A = ana()): Share => share(G.S, A);
export const sw = (id: string) => swOf(G.S, id);
export const host = (id: string) => hostOf(G.S, id);
export const nameOf = (id: string) => nameOfDev(G.S, id);
export const byIp = (ip: string) => G.S.hosts.find((h) => h.ip === ip);
export const linkOf = (id: string) => G.S.links.find((l) => l.id === id);
export const ends = (l: LLink) => `${endName(G.S, l.a)} ↔ ${endName(G.S, l.b)}`;
export const between = (l: LLink) => isSw(G.S, l.a.dev) && isSw(G.S, l.b.dev);
export const FLAG: Record<string, [string, string]> = {
  P: ['P', 'en el canal'],
  I: ['I', 'suelto: no se pudo agregar'],
  s: ['s', 'suspendido'],
  D: ['D', 'sin enlace'],
  E: ['err', 'err-disabled'],
  '-': ['', 'sin canal'],
};
export const MODE_TXT: Record<ChMode, string> = { on: 'on (estático)', active: 'LACP active', passive: 'LACP passive' };
export const BOND_TXT: Record<BondMode, string> = {
  'active-backup': 'active-backup: una tarjeta, la otra de reserva',
  'balance-rr': 'balance-rr: un paquete por cada tarjeta',
  'balance-xor': 'balance-xor: reparto por hash, sin LACP',
  '802.3ad': '802.3ad: LACP con el switch',
};

// ---------- reloj y ping continuo ----------
let timer: ReturnType<typeof setInterval> | null = null;
let lastSec = 0;
export function ensureClock() {
  if (timer || typeof window === 'undefined') return;
  lastSec = Math.floor(G.clock);
  timer = setInterval(tick, 100);
}
const pending = () => G.S.links.some((l) => l.mute != null && G.clock - l.mute < 95);
function tick() {
  G.clock += G.rate * 0.1;
  const s = Math.floor(G.clock);
  while (lastSec < s) {
    lastSec++;
    const w = G.watch;
    if (w) {
      const ok = reach(G.S, analyze(G.S, lastSec), w.a, w.b).ok;
      w.log = (w.log + (ok ? '!' : '.')).slice(-100);
      if (!ok) {
        w.lost++;
        w.streak++;
        if (w.streak === 10) gev.add('loss-streak-10');
        if (w.streak === 100) gev.add('loss-forever');
      } else if (w.streak) {
        noteLoss(w.streak);
        w.streak = 0;
      }
    }
  }
  if (!G.watch && !pending()) stopClock();
}
export function stopClock() {
  if (timer) clearInterval(timer);
  timer = null;
}
export function noteLoss(n: number) {
  gev.add('loss-' + n);
  gev.add(n <= 1 ? 'loss-none' : n <= 4 ? 'loss-small' : n < 100 ? 'loss-90' : 'loss-forever');
  log('fail', `El ping volvió tras ${n} s perdidos.`, n <= 4);
}
export function setRate(r: number) {
  G.rate = r;
}
export function startWatch(a: string, b: string) {
  G.watch = { a, b, log: '', lost: 0, streak: 0 };
  gev.add('watch');
  gev.add(`watch-${a}-${b}`);
  ensureClock();
}
export function stopWatch() {
  if (G.watch?.streak) gev.add('loss-unfinished');
  G.watch = null;
}

// ---------- cambios ----------
/** aplica un cambio, y después el guard de EtherChannel (que puede apagar puertos) */
export function change(mut: () => void): string[] {
  mut();
  const hit = applyGuard(G.S);
  if (hit.length) {
    const by = new Map<string, number[]>();
    for (const k of hit) {
      const [d, n] = k.split(':');
      by.set(d, [...(by.get(d) ?? []), +n]);
      gev.add('err-' + k);
    }
    for (const [d, ns] of by) {
      toast(`${nameOf(d)}: el guard de EtherChannel vio que al otro lado no hay canal on y apagó ${ns.map(ifName).join(', ')} (err-disabled).`, 'e');
      log('cfg', `${nameOf(d)} ${ns.map(ifName).join(', ')}: err-disabled (channel-misconfig).`, false);
    }
    gev.add('guard');
  }
  G.mark = {};
  G.say = {};
  for (const g of ana().groups) if (g.up) gev.add(`po-${g.dev}-${g.ch}-up-${g.bundled.length}`);
  return hit;
}
const ports = (dev: string, ns: number[]) => ns.map((n) => portOf(G.S, dev, n)).filter(Boolean) as LPort[];
/** channel-group (ch null = no channel-group) */
export function setCh(dev: string, ns: number[], ch: number | null, mode?: ChMode) {
  change(() => {
    for (const p of ports(dev, ns)) {
      if (ch == null) {
        delete p.ch;
        delete p.mode;
      } else {
        p.ch = ch;
        p.mode = mode ?? p.mode ?? 'active';
      }
    }
  });
  gev.add(ch == null ? `noch-${dev}` : `ch-${dev}-${ch}-${mode ?? 'active'}`);
  for (const n of ns) gev.add(ch == null ? `noch-${dev}-${n}` : `ch-${dev}-${n}-${mode}`);
}
export function setFast(dev: string, ns: number[], v: boolean) {
  change(() => ports(dev, ns).forEach((p) => (p.fast = v)));
  gev.add(`rate-${dev}-${v ? 'fast' : 'normal'}`);
  ensureClock();
}
export function setLb(dev: string, h: Hash) {
  const s = sw(dev);
  if (!s || s.lb === h) return;
  change(() => (s.lb = h));
  gev.add(`lb-${dev}-${h}`);
  gev.add('lb-' + h);
  log('cfg', `${s.name}: port-channel load-balance ${h}.`, true);
}
export function setVlan(dev: string, ns: number[], v: { vlan?: number; trunk?: boolean }) {
  change(() => ports(dev, ns).forEach((p) => Object.assign(p, v)));
  for (const n of ns) gev.add(`vlan-${dev}-${n}`);
}
export function setShut(dev: string, ns: number[], v: boolean) {
  change(() => ports(dev, ns).forEach((p) => (p.shut = v)));
  for (const n of ns) gev.add(`${v ? 'shut' : 'noshut'}-${dev}-${n}`);
}
/** shutdown y no shutdown: así se recupera un err-disabled */
export function bounce(dev: string, ns: number[]) {
  change(() => ports(dev, ns).forEach((p) => ((p.err = false), (p.shut = false))));
  for (const n of ns) gev.add(`recover-${dev}-${n}`);
  gev.add('recover');
}
export const errPorts = () => G.S.sw.flatMap((s) => s.ports.filter((p) => p.err).map((p) => `${s.id}:${p.n}`));
export function toggleLink(id: string) {
  const l = linkOf(id);
  if (!l) return;
  const down = !l.down;
  change(() => {
    l.down = down;
    if (!down) delete l.mute;
  });
  gev.add((down ? 'cut-' : 'plug-') + id);
  log('fail', `${down ? 'Cortado' : 'Enchufado'}: ${ends(l)}.`, !down);
}
/** avería silenciosa: la luz sigue encendida pero no pasa nada */
export function toggleMute(id: string) {
  const l = linkOf(id);
  if (!l) return;
  const on = l.mute == null;
  change(() => {
    if (on) l.mute = Math.floor(G.clock);
    else delete l.mute;
  });
  gev.add((on ? 'mute-' : 'unmute-') + id);
  if (on) gev.add('mute');
  log('fail', on ? `Avería silenciosa en ${ends(l)}: hay luz, pero no pasa nada.` : `Reparada la avería de ${ends(l)}.`, !on);
  ensureClock();
}
export function setSpeed(id: string, v: Speed) {
  const l = linkOf(id);
  if (!l || l.speed === v) return;
  change(() => (l.speed = v));
  gev.add(`speed-${id}-${v}`);
}
export function setBond(id: string, patch: Partial<Bond>) {
  const h = host(id);
  if (!h?.bond) return;
  change(() => Object.assign(h.bond!, patch));
  if (patch.mode) gev.add(`bond-${id}-${patch.mode}`);
  if (patch.hash) gev.add(`xhash-${id}-${patch.hash}`);
  if (patch.fast != null) gev.add(`bondrate-${id}-${patch.fast ? 'fast' : 'slow'}`);
}
export function setFlow(id: string, on: boolean) {
  const f = G.S.flows.find((x) => x.id === id);
  if (!f || f.on === on) return;
  f.on = on;
  gev.add(`flow-${id}-${on ? 'on' : 'off'}`);
}
export function setDownloads(on: boolean) {
  for (const f of G.S.flows) if (f.id.startsWith('d')) f.on = on;
  gev.add(on ? 'dl-on' : 'dl-off');
}
export function setStreams(id: string, n: number) {
  const f = G.S.flows.find((x) => x.id === id);
  if (!f) return;
  f.streams = Math.max(1, Math.min(8, n));
  gev.add(`streams-${id}-${f.streams}`);
}
export function notePing(a: string, b: string, ok: boolean) {
  gev.add('ping');
  gev.add('ping-' + (ok ? 'ok' : 'fail'));
  gev.add(`ping-${a}-to-${b}-${ok ? 'ok' : 'fail'}`);
}

// ---------- dibujo ----------
/** color de cada flujo: [trazo, fondo] */
export const FC: Record<string, [string, string]> = {
  d1: ['stroke-zone-a-ink', 'bg-zone-a-ink'],
  d2: ['stroke-zone-b-ink', 'bg-zone-b-ink'],
  d3: ['stroke-zone-c-ink', 'bg-zone-c-ink'],
  d4: ['stroke-zone-d-ink', 'bg-zone-d-ink'],
  copy: ['stroke-zone-e-ink', 'bg-zone-e-ink'],
};
export const SWW = 300,
  SWH = 88,
  HW = 176,
  HH = 66;
export const half = (id: string): [number, number] => (isSw(G.S, id) ? [SWW / 2, SWH / 2] : [HW / 2, HH / 2]);
export const pos = (id: string) => {
  const d = sw(id) ?? host(id);
  return { x: d?.x ?? 0, y: d?.y ?? 0 };
};
export function exitPt(id: string, toward: { x: number; y: number }, from = pos(id)) {
  const c = pos(id);
  const [hw, hh] = half(id);
  const dx = toward.x - from.x,
    dy = toward.y - from.y;
  // desde `from` (que puede estar desplazado del centro) hasta el borde de la tarjeta
  const tx = dx ? (dx > 0 ? c.x + hw - from.x : c.x - hw - from.x) / dx : Infinity;
  const ty = dy ? (dy > 0 ? c.y + hh - from.y : c.y - hh - from.y) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { x: from.x + dx * t, y: from.y + dy * t };
}
/** cables entre los mismos dos equipos: van en paralelo, separados */
export function lane(l: LLink): number {
  const same = G.S.links.filter((x) => (x.a.dev === l.a.dev && x.b.dev === l.b.dev) || (x.a.dev === l.b.dev && x.b.dev === l.a.dev));
  const i = same.findIndex((x) => x.id === l.id);
  return i - (same.length - 1) / 2;
}
/** los dos extremos de un cable, ya desplazados por su carril */
export function linkPts(l: LLink) {
  const A = pos(l.a.dev),
    B = pos(l.b.dev);
  const dx = B.x - A.x,
    dy = B.y - A.y;
  const n = Math.hypot(dx, dy) || 1;
  const gap = between(l) ? 54 : 18;
  // entre switches, Gi0/1 a la izquierda
  const o = (between(l) ? -1 : 1) * lane(l) * gap;
  const ox = (-dy / n) * o,
    oy = (dx / n) * o;
  const a0 = { x: A.x + ox, y: A.y + oy },
    b0 = { x: B.x + ox, y: B.y + oy };
  return [exitPt(l.a.dev, b0, a0), exitPt(l.b.dev, a0, b0)];
}
/** dónde va el puerto de un switch, sobre su cable */
export function portPt(dev: string, n: number) {
  const l = linkAt(G.S, dev, n);
  if (!l) return pos(dev);
  const [p, q] = linkPts(l);
  const [a, b] = near(l, dev, n) === l.a ? [p, q] : [q, p];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: a.x + ((b.x - a.x) / len) * 17, y: a.y + ((b.y - a.y) / len) * 17 };
}
export { isSw, ifName, far, near, physUp, swOf };
export type { LaS };
