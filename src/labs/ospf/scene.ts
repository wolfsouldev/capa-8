// La red del laboratorio de OSPF (módulo 22): los seis routers del campus. Las configuraciones de partida se
// escriben como en un Cisco de verdad y pasan por la misma consola.
import { ios, routers, ROGUE, settle, rt, type ONet } from '../../engine/ospf';

export type OspfS = ONet;
export type Cmds = Record<string, string[]>;
/** ejecuta órdenes desde conf t en cada router; si alguna falla, avisa (es un error del laboratorio) */
export function conf(N: ONet, c: Cmds) {
  for (const [id, lines] of Object.entries(c)) {
    rt(N, id).mode = 'config';
    for (const l of lines) if (!ios(N, id, l).ok) throw new Error(`orden mala en el escenario: ${id} ${l}`);
    rt(N, id).mode = 'exec';
  }
  return N;
}
export interface Opt {
  cmds?: Cmds[];
  term?: string;
  rogue?: boolean;
}
export function net(o: Opt = {}): ONet {
  const N: ONet = { v: 1, R: routers(), cuts: [], dr: {}, lsa: {}, adj: [], log: [], t: 0, term: o.term ?? 'r1' };
  for (const c of o.cmds ?? []) conf(N, c);
  if (o.rogue) N.R.push(ROGUE());
  // como si todos hubieran arrancado a la vez
  N.dr = {};
  N.lsa = {};
  settle(N);
  N.log = [];
  N.t = 0;
  return N;
}

// ---------- piezas de configuración ----------
export const RID: Record<string, string> = { r1: '1.1.1.1', r2: '2.2.2.2', r3: '3.3.3.3', r4: '4.4.4.4', r5: '5.5.5.5', r6: '6.6.6.6' };
const each = (f: (id: string) => string[]): Cmds => Object.fromEntries(Object.keys(RID).map((id) => [id, ['router ospf 1', ...f(id)]]));
const ALL = 'network 10.34.0.0 0.0.255.255 area 0';
const LANIF: Record<string, string[]> = { r1: ['g0/3'], r2: ['g0/1'], r3: ['g0/1'], r4: ['g0/1'], r5: [], r6: ['g0/1', 'g0/2'] };
export const C = {
  /** OSPF en los seis, todo en el área 0 */
  base: each((id) => [`router-id ${RID[id]}`, ALL]),
  ref: each(() => ['auto-cost reference-bandwidth 1000']),
  passive: each((id) => LANIF[id].map((x) => `passive-interface ${x}`)),
  /** la sede, en el área 1 */
  area1: { r5: ['router ospf 1', 'network 10.34.255.12 0.0.0.3 area 1'], r6: ['router ospf 1', `no ${ALL}`, 'network 10.34.0.0 0.0.255.255 area 1'] } as Cmds,
  range: { r5: ['router ospf 1', 'area 1 range 10.34.60.0 255.255.254.0'] } as Cmds,
  inet: { r4: ['router ospf 1', 'default-information originate'] } as Cmds,
};
export const good = (o: Opt = {}) => net({ ...o, cmds: [C.base, C.ref, C.passive, C.area1, C.range, C.inet, ...(o.cmds ?? [])] });

// ---------- el mapa (1200 × 620) ----------
export const POS: Record<string, { x: number; y: number }> = {
  profe: { x: 115, y: 95 },
  aula: { x: 115, y: 470 },
  r2: { x: 330, y: 95 },
  r3: { x: 330, y: 470 },
  r1: { x: 545, y: 282 },
  moodle: { x: 545, y: 545 },
  sw: { x: 740, y: 282 },
  r4: { x: 860, y: 95 },
  web: { x: 1085, y: 95 },
  r5: { x: 795, y: 485 },
  r6: { x: 1085, y: 330 },
  sede: { x: 1085, y: 470 },
  wifi: { x: 1085, y: 560 },
  r7: { x: 115, y: 565 },
};
