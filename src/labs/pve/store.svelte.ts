// Estado del laboratorio de Proxmox (módulo 26): el clúster, lo que se mira y la última prueba.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { NICS, NODES, VN, applyNode, applySdn, lint, loops, restore, vm, web, zoneOf, type Ifc, type Nic, type NodeId, type PortId, type Pve, type Sdn } from '../../engine/pve';
import { ios } from '../../engine/pvsw';
import { net } from './scene';

export type P = { x: number; y: number };
export const validS = (s: any): s is Pve => !!s && s.v === 1 && !!s.nodes?.pve1?.cur && !!s.nodes?.pve2?.cur && !!s.sw?.p4 && Array.isArray(s.vms) && !!s.sdn?.zones && !!s.fw?.vms;
export interface Log { id: number; k: 'run' | 'cfg'; t: string; ok: boolean }
export const G = $state({
  S: net() as Pve,
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hist: [] as Log[],
  last: null as { t: string; ok: boolean } | null,
  /** el nodo que se mira en la vista Nodo */
  node: 'pve1' as NodeId,
  /** sentado delante del servidor, con teclado y pantalla */
  phys: { pve1: false, pve2: false } as Record<NodeId, boolean>,
  /** la máquina que se está mudando */
  ghost: null as (P & { id: string }) | null,
  cmds: [] as string[],
});
export const gev = new SvelteSet<string>();
export function edit<T>(f: (N: Pve) => T): T {
  const n = $state.snapshot(G.S) as Pve;
  const r = f(n);
  G.S = n;
  return r;
}
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}

// ---------- dónde está cada cosa en el mapa
export const NX: Record<NodeId, number> = { pve1: 20, pve2: 610 };
export const NICX: Record<string, number> = { 'pve1/eno1': 350, 'pve1/eno2': 470, 'pve2/eno1': 730, 'pve2/eno2': 850 };
/** los bridges de un nodo, de arriba abajo: los suyos y las VNet de SDN */
export const rails = (N: Pve, n: NodeId) => [...N.nodes[n].cur.filter((i) => i.k === 'bridge').map((i) => i.n), ...N.sdn.vnets.map((v) => v.id)];
export const railY = (N: Pve, n: NodeId, b: string) => 300 + Math.max(0, rails(N, n).indexOf(b)) * 46;
export const isRail = (p: string) => p === 'sw' || (/^pve\d\//.test(p) && !/\/(eno\d|host|bond\d+)$/.test(p));
export function pos(id: string): P {
  const N = G.S;
  if (G.ghost && `vm:${G.ghost.id}` === id) return G.ghost;
  const F: Record<string, P> = { pc: { x: 120, y: 60 }, sw: { x: 600, y: 60 }, r1: { x: 1000, y: 60 }, inet: { x: 1125, y: 60 } };
  if (F[id]) return F[id];
  if (id.startsWith('vm:')) {
    const m = vm(N, id.slice(3));
    if (!m) return { x: 0, y: 0 };
    return { x: NX[m.node] + 72 + N.vms.filter((v) => v.node === m.node).indexOf(m) * 142, y: 548 };
  }
  const [n, d] = id.split('/') as [NodeId, string];
  if (d === 'host' || !d) return { x: n === 'pve1' ? 120 : 1080, y: 196 };
  if (NICS.includes(d)) return { x: NICX[id], y: 178 };
  if (/^bond/.test(d)) return { x: (NICX[`${n}/eno1`] + NICX[`${n}/eno2`]) / 2, y: 240 };
  return { x: NX[n] + 285, y: railY(N, n, d) };
}
export const vlanCls = (v: number) => (v === 30 ? 'acc' : v === 40 ? 'ok' : v === 99 ? 'l7' : v ? 'warn' : 'mute');
export const vname = (v: number) => (VN[v] ? `${v} ${VN[v]}` : String(v));

// ---------- cambiar cosas
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export const ifsOf = (n: NodeId): Ifc[] => G.S.nodes[n].nu ?? G.S.nodes[n].cur;
export function editIfs(n: NodeId, f: (l: Ifc[]) => Ifc[] | void) {
  edit((N) => {
    const x = N.nodes[n];
    const l = JSON.parse(JSON.stringify(x.nu ?? x.cur)) as Ifc[];
    const r = f(l) ?? l;
    x.nu = same(r, x.cur) ? null : r;
  });
  gev.add('pend');
  gev.add('pend-' + n);
}
/** ¿se puede tocar la configuración de este nodo? Por la web, o delante de él */
export const canEdit = (n: NodeId) => G.phys[n] || web(G.S, n);
export function apply(n: NodeId): string[] {
  const was = web(G.S, n);
  const e = edit((N) => applyNode(N, n));
  if (e.length) return e;
  const now = web(G.S, n);
  G.last = null;
  gev.add('apply');
  gev.add('apply-' + n);
  if (loops(G.S, n).length) gev.add('loop');
  if (was && !now) gev.add('lockout'), gev.add('lockout-' + n);
  if (!was && now) gev.add('back-' + n);
  log('cfg', `${n}: configuración de red aplicada${was && !now ? '. Su web ha dejado de contestar' : ''}.`, now);
  return [];
}
export const drop = (n: NodeId) => edit((N) => (N.nodes[n].nu = null));
export function undo(n: NodeId) {
  const r = edit((N) => restore(N, n));
  if (r) {
    G.last = null;
    gev.add('restore');
    gev.add('restore-' + n);
    log('cfg', `${n}: recuperado el archivo anterior.`, true);
  }
  return r;
}
export const sdnOf = (): Sdn => G.S.sdnNu ?? G.S.sdn;
export function editSdn(f: (s: Sdn) => void) {
  edit((N) => {
    const s = JSON.parse(JSON.stringify(N.sdnNu ?? N.sdn)) as Sdn;
    f(s);
    N.sdnNu = same(s, N.sdn) ? null : s;
  });
  gev.add('sdn-pend');
}
export function pushSdn(): string[] {
  const e = edit((N) => applySdn(N));
  if (e.length) return e;
  G.last = null;
  gev.add('sdn-apply');
  for (const v of G.S.sdn.vnets) gev.add('sdn-' + zoneOf(G.S, v.zone)?.k);
  log('cfg', `SDN aplicado en ${NODES.join(' y ')}: ${G.S.sdn.vnets.length} VNet.`, true);
  return [];
}
export function setNic(id: number, i: number, o: Partial<Nic>) {
  edit((N) => void Object.assign(vm(N, id)!.nics[i], o));
  G.last = null;
  for (const k of Object.keys(o)) gev.add(`nic-${k}`), gev.add(`nic-${k}-${id}`);
}
export function plug(p: PortId, on = !G.S.cab[p]) {
  edit((N) => (N.cab[p] = on));
  G.last = null;
  gev.add(on ? 'plug' : 'unplug');
  gev.add(`${on ? 'plug' : 'unplug'}-${p}`);
}
/** órdenes de SW1, como si se escribieran en conf t */
export function cfgRun(lines: string[]): string | null {
  const n = $state.snapshot(G.S) as Pve;
  const m = n.mode;
  n.mode = 'config';
  for (const l of lines) {
    const x = ios(n, l);
    if (!x.ok) return x.out.map((y) => y.map((z) => z[0]).join('')).join(' ');
    for (const e of x.ev) gev.add(e);
  }
  n.mode = m;
  G.S = n;
  G.cmds = lines;
  G.last = null;
  gev.add('gui-cfg');
  return null;
}
export { lint };
