// El campus por fases: cada lección empieza donde acabó la anterior.
import { auto, NEED0, SIDS, SRCS, DIDS, WANT, LIDS, type Cp, type Dst, type LId, type SId, type Src, type Wire } from '../../engine/cp';

const open = (): Cp['pol'] => Object.fromEntries(SRCS.map((s) => [s, s === 'net' ? [] : [...DIDS]])) as Record<Src, Dst[]>;
export const BLOCKS: Record<SId, string> = { a: '10.34.0.0/21', b: '10.34.8.0/22', c: '10.34.12.0/23', s: '10.34.14.0/25' };
/** lo que hay el primer día: un núcleo, un cable por edificio y todo por hacer */
export function blank(): Cp {
  const w = Object.fromEntries(LIDS.map((l) => [l, { on: ['a1', 'b1', 'c1', 's1', 'f1'].includes(l), med: 'cu', gb: 1 }])) as Record<LId, Wire>;
  return { v: 1, site: Object.fromEntries(SIDS.map((s) => [s, { block: '', rows: {}, n: 0, poe: 0, relay: false, ospf: false, sum: false, tpl: false }])) as unknown as Cp['site'], need: JSON.parse(JSON.stringify(NEED0)), w, core2: false, fw2: false, isp2: false, area: false, pas: false, nat: false, pub: false, pol: open(), svc: { ntp: false, log: false, snmp: false, bak: false, ssh: false, eap: false, iso: false }, cut: [], money: 165, term: 'a', mode: 'exec' };
}
const MED: Record<string, Wire> = { a: { on: true, med: 'sm', gb: 10 }, b: { on: true, med: 'mm', gb: 10 }, c: { on: true, med: 'sm', gb: 1 }, s: { on: true, med: 'cu', gb: 10 }, f: { on: true, med: 'cu', gb: 1 } };
const STEP: ((S: Cp) => void)[] = [
  (S) => { for (const s of SIDS) S.site[s].block = BLOCKS[s]; },
  (S) => { for (const s of SIDS) S.site[s].rows = auto(S, s)!; },
  (S) => { for (const [s, n, p] of [['a', 10, 1], ['b', 3, 1], ['c', 3, 2], ['s', 1, 0]] as [SId, number, number][]) Object.assign(S.site[s], { n, poe: p }); },
  (S) => { for (const l of ['a1', 'b1', 'c1', 's1', 'f1'] as LId[]) S.w[l] = { ...MED[l[0]] }; },
  (S) => { S.core2 = true; for (const l of ['a2', 'b2', 'c2', 's2'] as LId[]) S.w[l] = { ...MED[l[0]] }; S.w.cc = { on: true, med: 'cu', gb: 10 }; },
  (S) => { S.area = S.pas = true; for (const s of SIDS) S.site[s].ospf = S.site[s].sum = true; },
  (S) => { for (const s of ['a', 'b', 'c'] as SId[]) S.site[s].relay = true; },
  (S) => { S.pol = JSON.parse(JSON.stringify(WANT)); },
  (S) => { S.nat = S.pub = S.fw2 = S.isp2 = true; S.w.f2 = { ...MED.f }; },
  (S) => { for (const s of SIDS) S.site[s].tpl = true; for (const k of Object.keys(S.svc) as (keyof Cp['svc'])[]) S.svc[k] = true; },
];
/** el campus con las n primeras fases hechas; 10 es todo */
export function phase(n: number, fix?: (S: Cp) => void): Cp {
  const S = blank();
  for (const f of STEP.slice(0, n)) f(S);
  fix?.(S);
  return S;
}
