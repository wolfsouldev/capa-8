// Estado del laboratorio de Docker (módulo 27): el servidor, lo que se mira y la última prueba.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { connect, ct, disconnect, mkNet, recreate, rm, rmNet, run, runText, start, stop, type Ct, type Dk, type Err, type Pub, type RunO } from '../../engine/dk';
import { down, up } from '../../engine/dkyml';
import { toast } from '../shell/ui.svelte';
import { host } from './scene';

export type P = { x: number; y: number };
export const validS = (s: any): s is Dk => !!s && s.v === 1 && Array.isArray(s.nets) && Array.isArray(s.cts) && !!s.ufw?.allow && Array.isArray(s.du) && typeof s.yml === 'string';
export interface Log { id: number; k: 'run' | 'cfg'; t: string; ok: boolean }
export const G = $state({
  S: host() as Dk,
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hist: [] as Log[],
  last: null as { t: string; ok: boolean } | null,
  /** las órdenes equivalentes a lo que se ha hecho con el ratón */
  cmds: [] as string[],
  /** lo último que dijo docker compose */
  out: [] as [string, 'ok' | 'err'][],
});
export const gev = new SvelteSet<string>();
export function edit<T>(f: (S: Dk) => T): T {
  const n = $state.snapshot(G.S) as Dk;
  const r = f(n);
  G.S = n;
  return r;
}
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}

// ---------- dónde está cada cosa en el mapa
export const FIX: Record<string, P> = { pc: { x: 110, y: 38 }, bib: { x: 110, y: 104 }, r1: { x: 470, y: 70 }, inet: { x: 880, y: 70 }, host: { x: 130, y: 190 }, srv: { x: 130, y: 190 }, ufw: { x: 306, y: 190 }, ens: { x: 470, y: 190 }, du: { x: 1062, y: 190 }, nat: { x: 742, y: 190 } };
export const RX = [34, 1166] as const;
export const isRail = (p: string) => p.startsWith('n:');
export const railY = (id: string) => 272 + Math.max(0, G.S.nets.findIndex((n) => n.id === id)) * 42;
export const HY = 236;
export function pos(id: string): P {
  if (FIX[id]) return FIX[id];
  if (isRail(id)) return { x: 600, y: railY(id.slice(2)) };
  return { x: 112 + Math.max(0, G.S.cts.findIndex((c) => c.id === id.slice(2))) * 163, y: 552 };
}
/** a qué altura horizontal sale el cable de cada red de un contenedor */
export const legX = (c: Ct, i: number) => pos('c:' + c.id).x + (c.nets.length > 1 ? (i - (c.nets.length - 1) / 2) * (c.nets.length > 2 ? 44 : 70) : 0);

// ---------- cambiar cosas: cada acción deja escrita su orden
function doit(cmd: string[], ev: string[], f: (S: Dk) => Err): Err {
  const e = edit(f);
  G.cmds = [...G.cmds, ...cmd].slice(-14);
  G.last = null;
  for (const x of ev) gev.add(x);
  if (e) { toast(e[1], 'e'); gev.add('err'); }
  return e;
}
export const runCt = (o: RunO) => {
  const e = doit([], ['run', 'run-' + o.id], (S) => run(S, o));
  const c = ct(G.S, o.id);
  if (c) G.cmds = [...G.cmds, runText(c)].slice(-14);
  if (e && /already allocated/.test(e[0])) gev.add('port-taken');
  return e;
};
export const power = (id: string, on: boolean) => doit([`docker ${on ? 'start' : 'stop'} ${id}`], [on ? 'start-' + id : 'stop-' + id], (S) => (on ? start(S, id) : (stop(S, id), null)));
export const kill = (id: string) => doit([`docker rm -f ${id}`], ['rm-' + id], (S) => (rm(S, id), null));
export const plug = (n: string, id: string, on: boolean) => doit([`docker network ${on ? 'connect' : 'disconnect'} ${n} ${id}`], [on ? 'connect' : 'disconnect', `${on ? 'connect' : 'disconnect'}-${n}-${id}`], (S) => (on ? connect(S, n, id) : disconnect(S, n, id)));
export function addNet(o: Parameters<typeof mkNet>[1]) {
  const c = `docker network create${o.drv === 'macvlan' ? ` -d macvlan --subnet 10.34.30.0/24 --gateway 10.34.30.1${o.range ? ` --ip-range ${o.range}` : ''} -o parent=ens18` : `${o.internal ? ' --internal' : ''}${o.sub ? ` --subnet ${o.sub}` : ''}`} ${o.id}`;
  return doit([c], ['net-new', 'net-' + o.id], (S) => mkNet(S, o));
}
export const delNet = (id: string) => doit([`docker network rm ${id}`], ['net-del'], (S) => rmNet(S, id));
export function remake(id: string, o: { pub?: Pub[]; env?: string; lo?: boolean; mode?: Ct['mode'] }) {
  const e = doit([`docker rm -f ${id}`], ['remake', ...Object.keys(o).map((x) => 'set-' + x)], (S) => recreate(S, id, o));
  const c = ct(G.S, id);
  if (c) G.cmds = [...G.cmds, runText(c), ...c.nets.slice(1).map((a) => `docker network connect ${a.net} ${id}`)].slice(-14);
  if (e && /already allocated/.test(e[0])) gev.add('port-taken');
  return e;
}
export function compose(on: boolean) {
  const r = edit((S) => (on ? up(S) : { ok: true, out: down(S).map((x) => [x, 'ok'] as [string, 'ok']) }));
  G.out = r.out;
  G.last = null;
  gev.add(on ? 'up' : 'down');
  if (on) gev.add(r.ok ? 'up-ok' : 'up-err');
  log('cfg', on ? (r.ok ? 'docker compose up: todo en marcha.' : 'docker compose up: hay un error.') : 'docker compose down: todo quitado.', r.ok);
  return r;
}
