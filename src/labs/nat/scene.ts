// La red del laboratorio de NAT: el borde del campus.
// Dentro: las aulas (10.34.10.0/24) y los servidores (10.34.1.0/24). Fuera: el ISP, una web, un DNS y un alumno en casa.
// R-Borde tiene 198.51.100.2/29: el ISP le da el bloque 198.51.100.0/29 (de .1, el ISP, a .6).
import type { NatNet, NHost, AclE, Pool, Rule, Static, Svc } from '../../engine/nat';

export type NatS = NatNet;
const WEB: Svc[] = [
  { proto: 'tcp', port: 80, name: 'http' },
  { proto: 'tcp', port: 443, name: 'https' },
];
const h = (id: string, name: string, kind: NHost['kind'], ip: string, seg: string, x: number, y: number, svc: Svc[] = []): NHost => ({ id, name, kind, ip, seg, x, y, svc });

export interface Opt {
  /** inside/outside puestos en las interfaces */
  roles?: boolean | { g0?: boolean; g1?: boolean; g2?: boolean };
  acl?: AclE[];
  pools?: Pool[];
  rule?: Rule | null;
  statics?: Static[];
  term?: string;
}
export const ACL_AULAS: AclE = { net: '10.34.10.0', wild: '0.0.0.255' };
export const ACL_SRV: AclE = { net: '10.34.1.0', wild: '0.0.0.255' };
export const ACL_CAMPUS: AclE = { net: '10.34.0.0', wild: '0.0.255.255' };
export const POOL: Pool = { name: 'PUBLICAS', start: '198.51.100.4', end: '198.51.100.6', prefix: 29 };
export const PAT: Rule = { iface: 'G0/2', overload: true };

export function net(o: Opt = {}): NatS {
  const r = o.roles === true ? { g0: true, g1: true, g2: true } : o.roles || {};
  return {
    v: 1,
    term: o.term ?? 'borde',
    gw: '198.51.100.1',
    ifs: [
      { name: 'G0/0', ip: '10.34.10.1', prefix: 24, seg: 'aulas', role: r.g0 ? 'inside' : null },
      { name: 'G0/1', ip: '10.34.1.1', prefix: 24, seg: 'srv', role: r.g1 ? 'inside' : null },
      { name: 'G0/2', ip: '198.51.100.2', prefix: 29, seg: 'wan', role: r.g2 ? 'outside' : null },
    ],
    hosts: [
      h('moodle', 'Moodle', 'server', '10.34.1.10', 'srv', 100, 150, [...WEB, { proto: 'tcp', port: 22, name: 'ssh' }, { proto: 'tcp', port: 3306, name: 'mysql' }]),
      h('pc1', 'PC-1', 'pc', '10.34.10.11', 'aulas', 76, 560),
      h('pc2', 'PC-2', 'pc', '10.34.10.12', 'aulas', 200, 560),
      h('pc3', 'PC-3', 'pc', '10.34.10.13', 'aulas', 324, 560),
      h('pc4', 'PC-4', 'pc', '10.34.10.14', 'aulas', 448, 560),
      h('web', 'ifconfig.me', 'web', '203.0.113.80', 'inet', 1090, 100, WEB),
      h('dns', 'DNS 203.0.113.53', 'dns', '203.0.113.53', 'inet', 1090, 250, [{ proto: 'udp', port: 53, name: 'dns' }]),
      h('casa', 'Casa del alumno', 'home', '192.0.2.50', 'casa', 1090, 500),
    ],
    acl: o.acl ? o.acl.map((x) => ({ ...x })) : [],
    pools: o.pools ? o.pools.map((x) => ({ ...x })) : [],
    rule: o.rule ? { ...o.rule } : null,
    statics: o.statics ? o.statics.map((x) => ({ ...x })) : [],
    xl: [],
    ports: {},
    stats: { hits: 0, misses: 0, expired: 0 },
  };
}
/** lo típico: PAT en la interfaz para todo el campus */
export const typical = (more: Opt = {}) => net({ roles: true, acl: [ACL_CAMPUS], rule: PAT, ...more });
/** dónde está cada caja del dibujo */
export const POS: Record<string, { x: number; y: number }> = {
  borde: { x: 640, y: 330 },
  isp: { x: 880, y: 330 },
  aulas: { x: 262, y: 456 },
  srv: { x: 290, y: 150 },
  inet: { x: 960, y: 175 },
};
