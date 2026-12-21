// La red del módulo 16: el campus en 10.34.0.0/16, cuatro routers, el ISP e Internet.
import type { RNet, RNode, RIf, SRoute, Kind } from '../../engine/rt';

export interface RtS extends RNet {
  v: 1;
  /** el equipo de la terminal */
  term: string;
}
const I = (name: string, ip: string, prefix: number, seg: string): RIf => ({ name, ip, prefix, seg });
const R = (id: string, name: string, x: number, y: number, ifs: RIf[], kind: Kind = 'router'): RNode => ({ id, name, kind, ifs, routes: [], x, y });
const H = (id: string, name: string, kind: Kind, ip: string, gw: string, seg: string, x: number, y: number): RNode => ({
  id, name, kind, x, y, ifs: [I('eth0', ip, 24, seg)], routes: [{ dst: '0.0.0.0', prefix: 0, via: gw }],
});
const r = (dst: string, prefix: number, via?: string, o: { dev?: string; ad?: number } = {}): SRoute => ({ dst, prefix, ...(via ? { via } : {}), ...o });

/** rutas de la red bien configurada, router por router */
export const FULL: Record<string, SRoute[]> = {
  docentes: [r('0.0.0.0', 0, '10.34.255.1')],
  labs: [r('0.0.0.0', 0, '10.34.255.5')],
  nucleo: [r('10.34.10.0', 24, '10.34.255.2'), r('10.34.20.0', 23, '10.34.255.6'), r('0.0.0.0', 0, '10.34.255.10')],
  borde: [r('0.0.0.0', 0, '198.51.100.1'), r('10.34.0.0', 16, '10.34.255.9')],
};
/** las mismas redes, una ruta por red (sin resumir ni ruta por defecto entre los routers del campus) */
export const LONG: Record<string, SRoute[]> = {
  docentes: [r('10.34.1.0', 24, '10.34.255.1'), r('10.34.20.0', 24, '10.34.255.1'), r('10.34.21.0', 24, '10.34.255.1')],
  labs: [r('10.34.1.0', 24, '10.34.255.5'), r('10.34.10.0', 24, '10.34.255.5')],
  nucleo: [r('10.34.10.0', 24, '10.34.255.2'), r('10.34.20.0', 24, '10.34.255.6'), r('10.34.21.0', 24, '10.34.255.6')],
  borde: [r('0.0.0.0', 0, '198.51.100.1')],
};
/** el plan B por el cable de reserva Docentes–Labs */
export const BACKUP: Record<string, SRoute[]> = {
  nucleo: [r('10.34.20.0', 23, '10.34.255.2', { ad: 200 })],
  docentes: [r('10.34.20.0', 23, '10.34.255.14')],
  labs: [r('0.0.0.0', 0, '10.34.255.13', { ad: 200 })],
};

export interface Opt {
  /** rutas de partida: none (solo las conectadas), full, long; y encima, extras por router */
  base?: 'none' | 'full' | 'long';
  add?: Record<string, SRoute[]>;
  /** quitar rutas de la base: 'router:red/prefijo' */
  drop?: string[];
  /** interfaces apagadas: 'router:G0/1' */
  shut?: string[];
  /** cables cortados (id de segmento) */
  cut?: string[];
  term?: string;
}

export function net(o: Opt = {}): RtS {
  const N: RtS = {
    v: 1,
    term: o.term ?? 'nucleo',
    segs: [
      { id: 'srv', kind: 'lan', x: 360, y: 168 },
      { id: 'doc', kind: 'lan', x: 240, y: 498 },
      { id: 'lab1', kind: 'lan', x: 860, y: 498 },
      { id: 'lab2', kind: 'lan', x: 1060, y: 498 },
      { id: 'inet', kind: 'lan', x: 1020, y: 82 },
      { id: 'nd', kind: 'p2p' },
      { id: 'nl', kind: 'p2p' },
      { id: 'nb', kind: 'p2p' },
      { id: 'dl', kind: 'p2p' },
      { id: 'wan', kind: 'p2p' },
    ],
    nodes: [
      R('borde', 'R-Borde', 600, 82, [I('G0/0', '10.34.255.10', 30, 'nb'), I('G0/1', '198.51.100.2', 30, 'wan')]),
      R('nucleo', 'R-Núcleo', 600, 262, [I('G0/0', '10.34.1.1', 24, 'srv'), I('G0/1', '10.34.255.1', 30, 'nd'), I('G0/2', '10.34.255.5', 30, 'nl'), I('G0/3', '10.34.255.9', 30, 'nb')]),
      R('docentes', 'R-Docentes', 240, 410, [I('G0/0', '10.34.255.2', 30, 'nd'), I('G0/1', '10.34.10.1', 24, 'doc'), I('G0/2', '10.34.255.13', 30, 'dl')]),
      R('labs', 'R-Labs', 960, 410, [I('G0/0', '10.34.255.6', 30, 'nl'), I('G0/1', '10.34.20.1', 24, 'lab1'), I('G0/2', '10.34.21.1', 24, 'lab2'), I('G0/3', '10.34.255.14', 30, 'dl')]),
      { ...R('isp', 'ISP', 860, 82, [I('G0/0', '198.51.100.1', 30, 'wan'), I('G0/1', '203.0.113.1', 24, 'inet')], 'isp'), fixed: true, routes: [r('10.34.0.0', 16, '198.51.100.2')] },
      { ...H('web', 'web.example.com', 'web', '203.0.113.80', '203.0.113.1', 'inet', 1100, 172), fixed: true },
      H('moodle', 'Moodle', 'server', '10.34.1.10', '10.34.1.1', 'srv', 190, 168),
      H('prof', 'PC-Prof', 'pc', '10.34.10.10', '10.34.10.1', 'doc', 240, 572),
      H('lab1pc', 'PC-Lab1', 'pc', '10.34.20.10', '10.34.20.1', 'lab1', 860, 572),
      H('lab2pc', 'PC-Lab2', 'pc', '10.34.21.10', '10.34.21.1', 'lab2', 1060, 572),
    ],
  };
  const base = o.base === 'full' ? FULL : o.base === 'long' ? LONG : {};
  for (const n of N.nodes) if (base[n.id]) n.routes = base[n.id].map((x) => ({ ...x }));
  // primero se quita de la base y después se añade: así se puede cambiar una ruta por otra
  for (const k of o.drop ?? []) {
    const [id, net] = k.split(':');
    const [d, p] = net.split('/');
    const n = N.nodes.find((x) => x.id === id)!;
    n.routes = n.routes.filter((x) => !(x.dst === d && x.prefix === +p));
  }
  for (const n of N.nodes) if (o.add?.[n.id]) n.routes.push(...o.add[n.id].map((x) => ({ ...x })));
  for (const k of o.shut ?? []) {
    const [id, f] = k.split(':');
    N.nodes.find((x) => x.id === id)!.ifs.find((i) => i.name === f)!.shut = true;
  }
  for (const s of o.cut ?? []) N.segs.find((x) => x.id === s)!.down = true;
  return N;
}
export { r as route };
