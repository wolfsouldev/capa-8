// Estado del laboratorio de ACL (módulo 21): la red, la línea que se está escribiendo en el editor,
// la última prueba y lo que se mira en la calculadora de wildcards.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { ios, host, type Verdict, type Dest, type Act, type AProto, type IcmpT } from '../../engine/acl';
import { net, POS, type AclS } from './scene';

export const blank = (): AclS => net();
export const validS = (s: any): s is AclS => !!s && s.v === 1 && Array.isArray(s.cfg?.acls) && !!s.cfg?.bind && !!s.cfg?.vty;

export interface Log {
  id: number;
  k: 'run' | 'cfg';
  t: string;
  ok: boolean;
}
export interface Last {
  v: Verdict;
  from: string;
  dest?: Dest;
}
export interface AddrF { k: 'any' | 'host' | 'net'; ip: string; wc: string }
export interface Form { acl: string; seq: string; act: Act; proto: AProto; src: AddrF; dst: AddrF; port: string; est: boolean; icmp: '' | IcmpT; log: boolean }
export const G = $state({
  S: blank(),
  sel: null as string | null,
  /** la línea que se está escribiendo en el editor */
  edit: null as Form | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hot: [] as string[],
  hist: [] as Log[],
  last: null as Last | null,
  cell: null as { from: string; dest: Dest } | null,
  /** la calculadora de wildcards */
  wc: { ip: '10.34.10.0', wc: '0.0.0.255' },
  /** las últimas órdenes IOS que generó el editor */
  cmds: [] as string[],
});
export const gev = new SvelteSet<string>();
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
export const pos = (id: string) => POS[id] ?? { x: 0, y: 0 };
export const nameOf = (id: string) => (id === 'r1' ? 'el router' : (host(id)?.name ?? id));

/** ejecuta órdenes IOS como si se escribieran en conf t; devuelve el error, si lo hay */
export function cfgRun(lines: string[]): string | null {
  let m = 'config';
  for (const l of lines) {
    const r = ios(G.S, l, m);
    for (const e of r.ev) gev.add(e);
    if (!r.ok) {
      const t = r.out.map((x) => x.map((y) => y[0]).join('')).filter((x) => !/^\s*\^$/.test(x));
      return t.join(' ').replace(/% Invalid input detected at '\^' marker\.\s*/, '') || 'Esa orden no vale.';
    }
    m = r.mode;
  }
  gev.add('gui-cfg');
  G.cmds = lines;
  G.last = null;
  log('cfg', lines.filter((l) => !/^(interface|ip access-list|line)/.test(l)).join('; ') || lines.join('; '), true);
  return null;
}
/** lo que se ve al escribir la línea: la orden IOS equivalente */
export function formCmd(f: Form, type: 'std' | 'ext'): string {
  const a = (x: AddrF) => (x.k === 'any' ? 'any' : x.k === 'host' ? `host ${x.ip.trim()}` : `${x.ip.trim()} ${x.wc.trim()}`);
  const sa = (x: AddrF) => (x.k === 'any' ? 'any' : x.k === 'host' ? x.ip.trim() : `${x.ip.trim()} ${x.wc.trim()}`);
  const s = f.seq.trim() ? f.seq.trim() + ' ' : '';
  if (type === 'std') return `${s}${f.act} ${sa(f.src)}${f.log ? ' log' : ''}`;
  const ports = f.proto === 'tcp' || f.proto === 'udp';
  return `${s}${f.act} ${f.proto} ${a(f.src)} ${a(f.dst)}${ports && f.port.trim() ? ` eq ${f.port.trim()}` : ''}${f.proto === 'tcp' && f.est ? ' established' : ''}${f.proto === 'icmp' && f.icmp ? ' ' + f.icmp : ''}${f.log ? ' log' : ''}`;
}
export function newForm(acl: string): Form {
  return { acl, seq: '', act: 'deny', proto: 'ip', src: { k: 'net', ip: '10.34.10.0', wc: '0.0.0.255' }, dst: { k: 'any', ip: '', wc: '' }, port: '', est: false, icmp: '', log: false };
}
