// Estado del laboratorio de medios (módulo 2).
import { SvelteSet } from 'svelte/reactivity';
import { evalLink, testCable, negotiate, emptyEnd, MEDIA, type Site, type MLink, type End, type PortCfg, type MediumId, type Env, type CableTest, type Wire } from '../../engine/media';
import { SimNet, demoSpec } from '../../engine/term/net';
import type { RunResult, Line } from '../../engine/term/shell';

export interface Zone {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  env: Env;
}
export interface MediaS {
  v: 1;
  sites: Site[];
  links: MLink[];
  zones: Zone[];
  /** extremos del cable del taller */
  a: End;
  b: End;
  /** el puesto del terminal usa el cable del taller (si no, un latiguillo de fábrica) */
  crimp: boolean;
  nic: PortCfg;
  sw: PortCfg;
  /** se pueden cambiar los medios desde la ficha */
  edit: boolean;
}
export interface Sent {
  id: number;
  link: string;
  ok: boolean;
  up: boolean;
  speed: number;
  errors: 'none' | 'some' | 'many';
  bits: string;
  rx: string;
  flipped: number[];
  medium: MediumId;
}

export const BITS = '10110010';

export const MS = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  hist: [] as Sent[],
  /** último resultado de cada enlace, para dibujarlo en el mapa */
  last: {} as Record<string, Sent>,
  tested: null as CableTest | null,
  /** LED encendido en el tester: [pin del extremo 1, pin del extremo 2] */
  led: null as [number, number | null] | null,
  /** extremo del cable que se está crimpando */
  end: 0 as 0 | 1,
  cap: '',
});
export const mev = new SvelteSet<string>();

export function blank(): MediaS {
  return { v: 1, sites: [], links: [], zones: [], a: emptyEnd(), b: emptyEnd(), crimp: false, nic: { auto: true, speed: 1000, duplex: 'Full' }, sw: { auto: true, speed: 1000, duplex: 'Full' }, edit: true };
}

type SiteT = [Site['kind'], string, number, number];
type LinkT = [string, string, number, Env, number, MediumId | null, Partial<MLink>?];
/** construye un escenario: equipos, enlaces [a, b, metros, entorno, Mbps que hacen falta, medio, extra] y zonas */
export function scene(sites: SiteT[], links: LinkT[], zones: Zone[] = [], extra: Partial<MediaS> = {}): MediaS {
  const s = blank();
  s.sites = sites.map(([kind, name, x, y]) => ({ id: name, name, kind, x, y }));
  s.links = links.map(([a, b, dist, env, need, medium, o], i) => ({ id: 'L' + (i + 1), a, b, dist, env, need, medium, ...(o || {}) }));
  s.zones = zones;
  return { ...s, ...extra };
}

export const site = (id: string) => MS.S.sites.find((s) => s.id === id);
export const link = (id: string) => MS.S.links.find((l) => l.id === id);
export const linkBetween = (a: string, b: string) => MS.S.links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
export const evalOf = (id: string) => {
  const l = link(id);
  return l ? evalLink(l) : null;
};
export const linkName = (l: MLink) => `${l.a} y ${l.b}`;
export function setMedium(id: string, m: MediumId) {
  const l = link(id);
  if (!l) return;
  l.medium = m;
  delete MS.last[id];
  mev.add('medium-' + id);
  mev.add(`medium-${id}-${m}`);
}
export const sentOk = (id: string) => MS.hist.some((h) => h.link === id && h.ok);
export const sentBad = (id: string) => MS.hist.some((h) => h.link === id && !h.ok);
export const allOk = () => MS.S.links.every((l) => evalLink(l).ok);
export const cost = () => MS.S.links.reduce((a, l) => a + (l.medium ? MEDIA[l.medium].cost : 0), 0);

// ---------- taller de cables ----------
export const endOf = (k: 0 | 1) => (k === 0 ? MS.S.a : MS.S.b);
export function place(w: Wire) {
  const e = endOf(MS.end);
  if (e.includes(w)) return;
  const i = e.indexOf(null);
  if (i < 0) return;
  e[i] = w;
  MS.tested = null;
  mev.add('placed');
}
export function unplace(k: 0 | 1, i: number) {
  endOf(k)[i] = null;
  MS.tested = null;
}
export const cableTest = () => testCable(MS.S.a, MS.S.b);

// ---------- puesto con terminal ----------
export const cableMax = () => (MS.S.crimp ? cableTest().speed : 1000);
export const nego = () => negotiate(MS.S.nic, MS.S.sw, cableMax());

export function termNet(): SimNet {
  const n = nego();
  const spec = demoSpec({ hostname: 'pc-taller' });
  spec.iface = { ...spec.iface, carrier: n.up, speed: n.speed, duplex: n.pc, autoneg: MS.S.nic.auto };
  if (n.mismatch) {
    spec.loss = 0.3;
    spec.lanMs = 4.2;
  }
  const t = MS.S.crimp ? cableTest() : null;
  if (t && t.kind === 'par-partido') spec.loss = Math.max(spec.loss ?? 0, 0.15);
  return new SimNet(spec);
}

const L = (...s: [string, string?][]): Line => s;
/** órdenes propias del puesto: ethtool -s cambia la tarjeta; además se anotan eventos para las lecciones */
export function termPre(line: string): RunResult | null {
  const w = line.trim().split(/\s+/);
  const sudo = w[0] === 'sudo';
  const a = sudo ? w.slice(1) : w;
  if (a[0] === 'ethtool' && a[1] === '-s') {
    if (!sudo) return { cmd: 'ethtool', args: a.slice(1), ok: false, chunks: [{ lines: [L(['Cannot set new settings: Operation not permitted', 'err']), L(['Cambiar la tarjeta necesita permisos: empieza la orden con ', 'mute'], ['sudo', 'key'])] }] };
    if (a[2] !== 'eth0') return { cmd: 'ethtool', args: a.slice(1), ok: false, chunks: [{ lines: [L(['Uso en el simulador: sudo ethtool -s eth0 autoneg on', 'mute']), L(['                     sudo ethtool -s eth0 speed 100 duplex full autoneg off', 'mute'])] }] };
    const o: Record<string, string> = {};
    for (let i = 3; i < a.length - 1; i += 2) o[a[i]] = a[i + 1];
    if (o.autoneg === 'on') MS.S.nic = { ...MS.S.nic, auto: true };
    else if (o.autoneg === 'off' || o.speed || o.duplex) {
      const sp = Number(o.speed ?? MS.S.nic.speed);
      if (![10, 100, 1000].includes(sp)) return { cmd: 'ethtool', args: a.slice(1), ok: false, chunks: [{ lines: [L([`ethtool: speed ${o.speed} no válida (10, 100 o 1000)`, 'err'])] }] };
      MS.S.nic = { auto: false, speed: sp as PortCfg['speed'], duplex: (o.duplex ?? 'full').toLowerCase() === 'half' ? 'Half' : 'Full' };
    }
    mev.add('nic-set');
    return { cmd: 'ethtool', args: a.slice(1), ok: true, chunks: [{ wait: 400, lines: [] }] };
  }
  return null;
}
export function termRan(r: RunResult) {
  if (!r.cmd) return;
  mev.add('cmd-' + r.cmd);
  if (r.cmd === 'ethtool' && r.args[0] === 'eth0') {
    const n = nego();
    mev.add('ethtool');
    if (n.up && n.speed === 1000 && n.pc === 'Full' && !n.mismatch) mev.add('ethtool-1000');
    if (n.mismatch) mev.add('ethtool-mismatch');
  }
  if (r.cmd === 'ip' && (r.args.includes('link') || r.args.includes('l'))) mev.add('ip-link');
  if (r.cmd === 'ping') mev.add(r.ok ? 'ping-ok' : 'ping-bad');
}
