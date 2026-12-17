// La escuela del módulo 8: el aula y el laboratorio unidos por el router, con un servidor DHCP en el aula.
// TS puro: lo usan el laboratorio y los tests.
import { dhcpFlow, type DHost, type DScene, type DScope, type DServer, type DKind, type DOs } from '../../engine/dhcp';

export const HOUR = 3600;
export const SRV_IP = '192.168.10.5';
export const ROGUE_IP = '192.168.0.1';

export interface SegDef {
  id: string;
  name: string;
  net: string;
  x: number;
  y: number;
  /** zona: x, y, ancho, alto */
  z: [number, number, number, number];
  tone: 'a' | 'b';
}
export const SEGS: Record<string, SegDef> = {
  aula: { id: 'aula', name: 'Red del aula', net: '192.168.10.0/24', x: 302, y: 210, z: [12, 150, 580, 398], tone: 'a' },
  lab: { id: 'lab', name: 'Red del laboratorio', net: '192.168.20.0/24', x: 898, y: 210, z: [608, 150, 580, 398], tone: 'b' },
};
/** sitios del dibujo: [x, y] */
export const SPOT = {
  srv: [135, 290],
  'pc-a': [135, 385],
  'pc-b': [135, 480],
  imp: [470, 290],
  lap: [470, 385],
  wifi: [470, 480],
  'pc-l1': [740, 290],
  'pc-l2': [740, 385],
  lapLab: [1070, 385],
} as const;

const hex = (n: number) => (n & 255).toString(16).padStart(2, '0');
const OUI: Record<DKind, string> = { pc: '3c:52:82', laptop: 'f4:8e:38', printer: '00:1b:a9', server: 'b8:27:eb', router: 'e8:94:f6', phone: 'a4:c3:f0' };
const macOf = (k: DKind, i: number) => `${OUI[k]}:${hex(0x1a + i * 17)}:${hex(0x30 + i * 29)}:${hex(0x07 + i * 41)}`;

export type HostOpt = Partial<Pick<DHost, 'on' | 'mode' | 'ip' | 'prefix' | 'gw' | 'dns' | 'os' | 'seg' | 'x' | 'y'>>;
export interface SchoolOpt {
  a?: HostOpt;
  b?: HostOpt;
  imp?: HostOpt;
  lap?: HostOpt | false;
  l1?: HostOpt;
  l2?: HostOpt;
  /** servicio DHCP del servidor */
  srv?: Partial<DServer>;
  aula?: Partial<DScope>;
  lab?: Partial<DScope>;
  /** ip helper-address en la interfaz del laboratorio ('' = sin relay) */
  helper?: string;
  /** un router WiFi de casa enchufado en el aula, con su propio DHCP */
  rogue?: boolean;
  snoop?: boolean;
  /** equipos que ya tienen concesión al empezar */
  bound?: string[];
}

export function aulaScope(o: Partial<DScope> = {}): DScope {
  return { id: 'aula', name: 'Aula', net: '192.168.10.0', prefix: 24, from: '192.168.10.100', to: '192.168.10.199', gw: '192.168.10.1', dns: [SRV_IP], domain: 'escuela.lab', secs: 8 * HOUR, excl: [], res: [], on: true, ...o };
}
export function labScope(o: Partial<DScope> = {}): DScope {
  return { id: 'lab', name: 'Laboratorio', net: '192.168.20.0', prefix: 24, from: '192.168.20.100', to: '192.168.20.199', gw: '192.168.20.1', dns: [SRV_IP], domain: 'escuela.lab', secs: 8 * HOUR, excl: [], res: [], on: true, ...o };
}

let k = 0;
function host(id: string, name: string, kind: DKind, os: DOs, seg: string, at: readonly [number, number], o: HostOpt = {}, base: Partial<DHost> = {}): DHost {
  const h: DHost = { id, name, kind, os, mac: macOf(kind, ++k), seg, x: at[0], y: at[1], on: true, mode: 'dhcp', dns: [], lease: null, ...base, ...o };
  if (h.mode === 'static' && h.ip && h.prefix == null) h.prefix = 24;
  return h;
}

export function school(o: SchoolOpt = {}): DScene {
  k = 0;
  const hosts: DHost[] = [
    host('srv', 'Servidor', 'server', 'linux', 'aula', SPOT.srv, {}, { mode: 'static', ip: SRV_IP, prefix: 24, gw: '192.168.10.1', dns: [SRV_IP], srv: { on: true, ms: 20, scopes: [aulaScope(o.aula), labScope(o.lab)], ...o.srv } }),
    host('pc-a', 'PC-A', 'pc', 'linux', 'aula', SPOT['pc-a'], o.a),
    host('pc-b', 'PC-B', 'pc', 'windows', 'aula', SPOT['pc-b'], o.b),
    host('imp', 'Impresora', 'printer', 'net', 'aula', SPOT.imp, { mode: 'static', ip: '192.168.10.250', prefix: 24, gw: '192.168.10.1', ...o.imp }),
  ];
  if (o.lap !== false) hosts.push(host('lap', 'Portátil', 'laptop', 'windows', 'aula', SPOT.lap, o.lap || {}));
  if (o.rogue) hosts.push(host('wifi', 'Router WiFi', 'router', 'net', 'aula', SPOT.wifi, {}, { mode: 'static', ip: ROGUE_IP, prefix: 24, srv: { on: true, ms: 3, scopes: [{ id: 'casa', name: 'Casa', net: '192.168.0.0', prefix: 24, from: '192.168.0.100', to: '192.168.0.199', gw: ROGUE_IP, dns: [ROGUE_IP], secs: 24 * HOUR, excl: [], res: [], on: true }] } }));
  hosts.push(host('pc-l1', 'PC-L1', 'pc', 'linux', 'lab', SPOT['pc-l1'], o.l1), host('pc-l2', 'PC-L2', 'pc', 'windows', 'lab', SPOT['pc-l2'], o.l2));
  for (const h of hosts) if (h.seg === 'lab' && h.x < 608) [h.x, h.y] = SPOT.lapLab;
  let sc: DScene = {
    hosts,
    router: {
      id: 'router',
      name: 'Router',
      x: 600,
      y: 80,
      ifs: [
        { name: 'eth0', ip: '192.168.10.1', prefix: 24, seg: 'aula', mac: 'c4:ad:34:1a:30:07' },
        { name: 'eth1', ip: '192.168.20.1', prefix: 24, seg: 'lab', mac: 'c4:ad:34:2b:4d:30', helper: o.helper ?? SRV_IP },
      ],
    },
    binds: {},
    now: 0,
    snoop: !!o.snoop,
    trust: ['srv', 'router'],
    log: {},
  };
  for (const id of o.bound ?? []) sc = dhcpFlow(sc, id).sc;
  return sc;
}
