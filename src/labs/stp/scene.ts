// Escenarios del laboratorio de Spanning Tree (módulo 14): los switches de la facultad, unidos con
// cables de sobra para que un fallo no deje a nadie sin red.
import { DEF_PRIO, type Mode, type SHost, type SLink, type SPort, type SSw, type Speed, type StpNet } from '../../engine/stp';

export interface StpS extends StpNet {
  v: 1;
  /** equipo del terminal */
  term: string;
}
export const NP = 8;
export const NET = '10.34.20';
const port = (n: number, o: Partial<SPort> = {}): SPort => ({ n, prio: 128, edge: false, guard: false, shut: false, err: false, ...o });
const sw = (id: string, name: string, mac: string, x: number, y: number): SSw => ({ id, name, mac, prio: DEF_PRIO, kind: 'sw', x, y, ports: Array.from({ length: NP }, (_, i) => port(i + 1)) });
const host = (id: string, name: string, kind: SHost['kind'], n: number, mac: string, x: number, y: number): SHost => ({ id, name, kind, ip: `${NET}.${n}`, mac, x, y });
const L = (id: string, a: string, pa: number, b: string, pb: number, speed: Speed = 1000, down = false): SLink => ({ id, a: { dev: a, port: pa }, b: { dev: b, port: pb }, speed, ...(down ? { down } : {}) });

/** MAC de los switches: el más viejo (SW-Lab2) tiene la más baja y por eso gana si nadie toca nada */
export const MAC = { nucleo: '00:1e:7a:4c:10:00', lab1: '00:19:aa:31:02:00', lab2: '00:0c:85:12:7f:00', doc: '00:26:0b:9e:44:00' };

export type Topo = 'tri' | 'campus';
export interface Opt {
  topo?: Topo;
  mode?: Mode;
  prio?: Record<string, number>;
  /** cambios en puertos: 'lab1:5' → { edge: true } */
  ports?: Record<string, Partial<SPort>>;
  links?: Record<string, Partial<SLink>>;
  /** el switch del alumno colgando de SW-Lab1 (loop: con los dos cables enchufados) */
  mini?: false | 'one' | 'loop';
  /** un PC nuevo sin enchufar en SW-Lab2 Gi0/6 */
  nuevo?: boolean;
  term?: string;
}

export function net(o: Opt = {}): StpS {
  const topo = o.topo ?? 'tri';
  let sws: SSw[], hosts: SHost[], links: SLink[];
  if (topo === 'tri') {
    sws = [sw('nucleo', 'SW-Núcleo', MAC.nucleo, 600, 118), sw('lab1', 'SW-Lab1', MAC.lab1, 300, 350), sw('lab2', 'SW-Lab2', MAC.lab2, 900, 350)];
    hosts = [host('srv', 'Servidor', 'server', 5, '52:54:00:7a:20:05', 960, 118), host('pc1', 'PC-Lab1', 'pc', 11, '3c:52:82:10:20:11', 300, 540), host('pc2', 'PC-Lab2', 'pc', 12, '3c:52:82:10:20:12', 830, 540)];
    links = [L('l1', 'nucleo', 1, 'lab1', 1), L('l2', 'nucleo', 2, 'lab2', 1), L('l3', 'lab1', 2, 'lab2', 2), L('h-srv', 'nucleo', 5, 'srv', 1), L('h-pc1', 'lab1', 5, 'pc1', 1), L('h-pc2', 'lab2', 5, 'pc2', 1)];
  } else {
    sws = [sw('nucleo', 'SW-Núcleo', MAC.nucleo, 600, 104), sw('lab1', 'SW-Lab1', MAC.lab1, 250, 300), sw('lab2', 'SW-Lab2', MAC.lab2, 950, 300), sw('doc', 'SW-Docente', MAC.doc, 600, 420)];
    hosts = [
      host('srv', 'Servidor', 'server', 5, '52:54:00:7a:20:05', 960, 104),
      host('pc1', 'PC-Lab1', 'pc', 11, '3c:52:82:10:20:11', 210, 540),
      host('pc2', 'PC-Lab2', 'pc', 12, '3c:52:82:10:20:12', 990, 540),
      host('pc3', 'PC-Docente', 'laptop', 13, '3c:52:82:10:20:13', 600, 560),
    ];
    links = [
      L('c1', 'nucleo', 1, 'lab1', 1), L('c2', 'nucleo', 2, 'lab2', 1), L('c3', 'nucleo', 3, 'doc', 1),
      L('c4', 'lab1', 2, 'doc', 2, 100), L('c5', 'lab2', 2, 'doc', 3, 100),
      L('h-srv', 'nucleo', 5, 'srv', 1), L('h-pc1', 'lab1', 5, 'pc1', 1), L('h-pc2', 'lab2', 5, 'pc2', 1), L('h-pc3', 'doc', 5, 'pc3', 1),
    ];
  }
  if (o.mini) {
    const lab1 = sws.find((s) => s.id === 'lab1')!;
    sws.push({ id: 'mini', name: 'Switch del alumno', mac: '00:e0:4c:68:00:01', prio: DEF_PRIO, kind: 'mini', x: 520, y: 520, ports: Array.from({ length: 5 }, (_, i) => port(i + 1)) });
    hosts.push(host('lap', 'Portátil', 'laptop', 40, 'f0:1f:af:22:40:40', 700, 556));
    links.push(L('m1', lab1.id, 6, 'mini', 1), L('m2', lab1.id, 7, 'mini', 2, 1000, o.mini !== 'loop'), L('h-lap', 'mini', 5, 'lap', 1, 100));
  }
  if (o.nuevo) {
    hosts.push(host('pcn', 'PC-Nuevo', 'pc', 20, '3c:52:82:10:20:20', 1080, 470));
    links.push(L('h-pcn', 'lab2', 6, 'pcn', 1, 1000, true));
  }
  for (const [id, p] of Object.entries(o.prio ?? {})) {
    const s = sws.find((x) => x.id === id);
    if (s) s.prio = p;
  }
  for (const [k, v] of Object.entries(o.ports ?? {})) {
    const [dev, n] = k.split(':');
    const p = sws.find((x) => x.id === dev)?.ports.find((x) => x.n === +n);
    if (p) Object.assign(p, v);
  }
  for (const [id, v] of Object.entries(o.links ?? {})) {
    const l = links.find((x) => x.id === id);
    if (l) Object.assign(l, v);
  }
  return { v: 1, mode: o.mode ?? 'stp', sw: sws, hosts, links, term: o.term ?? 'pc1' };
}
/** los puertos que dan a un PC (en los escenarios) */
export const HOST_PORTS = (N: StpNet) =>
  N.links.filter((l) => N.hosts.some((h) => h.id === l.a.dev || h.id === l.b.dev) && N.sw.some((s) => s.kind === 'sw' && (s.id === l.a.dev || s.id === l.b.dev))).map((l) => (N.sw.some((s) => s.id === l.a.dev) ? l.a : l.b));
/** los puertos que dan a otro switch con STP (uplinks) */
export const UPLINKS = (N: StpNet) =>
  N.links.flatMap((l) => {
    const sa = N.sw.find((s) => s.id === l.a.dev),
      sb = N.sw.find((s) => s.id === l.b.dev);
    return sa?.kind === 'sw' && sb?.kind === 'sw' ? [l.a, l.b] : [];
  });
