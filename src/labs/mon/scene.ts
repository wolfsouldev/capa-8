// La red del laboratorio de NTP, SNMP y syslog: Internet (pool.ntp.org), el router y firewall de borde,
// el switch central y, colgando de él, el NOC (chrony, rsyslog y el gestor SNMP), Moodle, el AP de la
// biblioteca (sin pila en el reloj) y un PC del aula.
import { settle, pollAll, T0, NOC_IP, POOL_IP, type MonNet, type Dev, type Agent, type Cred, type Os, type Iface } from '../../engine/mon';

export type MonS = MonNet;
const Y2000 = Date.UTC(2000, 0, 1);
const D = 86400;

const IF = (idx: number, name: string, to: string, speed = 1000, oct = 0): Iface => ({ idx, name, to, up: true, speed, oct, since: -D * 40 });
export const AGENT = (o: Partial<Agent> = {}): Agent => ({ on: true, ver: 'v2c', ro: 'public', rw: '', user: '', pass: '', acl: '', trap: '', ...o });
export const V3 = { user: 'noc', pass: 'Monitoreo.2026' };
export const CRED = (o: Partial<Cred> = {}): Cred => ({ ver: 'v2c', comm: 'public', user: '', pass: '', ...o });
export const CRED3: Cred = { ver: 'v3', comm: '', ...V3 };

function mk(id: string, name: string, ip: string, os: Os, sysName: string, off: number, drift: number, boot: number, ifs: Iface[], rw = ''): Dev {
  return { id, name, ip, os, on: true, off, drift, rtc: id !== 'ap', ntp: '', sync: { ok: false, st: 16, src: '' }, log: { host: '', level: 5, tcp: false }, snmp: AGENT({ rw }), ifs, boot, sysName, buf: [] };
}
export const IDS = ['r-borde', 'sw-core', 'noc', 'moodle', 'ap'];
export const OTHERS = ['r-borde', 'sw-core', 'moodle', 'ap'];

export interface Opt {
  /** a quién pregunta la hora cada equipo; 'campus' = el NOC a pool.ntp.org y el resto al NOC */
  ntp?: 'campus' | Record<string, string>;
  allow?: boolean;
  local?: boolean;
  fwNtp?: boolean;
  /** syslog: 'all' = todos al NOC por UDP con su nivel; o por equipo */
  log?: 'all' | Record<string, { host?: string; level?: number; tcp?: boolean }>;
  udp?: boolean;
  tcp?: boolean;
  snmp?: Record<string, Partial<Agent>>;
  /** todos los agentes con SNMPv3, ACL al NOC y traps al NOC */
  v3?: boolean;
  cred?: Record<string, Partial<Cred>>;
  off?: Record<string, number>;
  term?: string;
}
export function net(o: Opt = {}): MonS {
  const devs = [
    mk('r-borde', 'Router de borde', '10.34.0.1', 'ios', 'r-borde', 38, 1.8, -41 * D, [IF(1, 'Gi0/0', 'Internet', 1000, 6.1e13), IF(2, 'Gi0/1', 'sw-core', 1000, 2.2e13)], 'private'),
    mk('sw-core', 'Switch central', '10.34.0.2', 'ios', 'sw-core', -252, -2.6, -41 * D, [IF(1, 'Gi0/1', 'r-borde', 1000, 5.9e13), IF(5, 'Gi0/5', 'noc', 1000, 3.1e11), IF(7, 'Gi0/7', 'moodle', 1000, 2.4e13), IF(12, 'Gi0/12', 'aula', 1000, 8.8e11), IF(24, 'Gi0/24', 'ap', 1000, 4.1e12)], 'private'),
    mk('noc', 'NOC', NOC_IP, 'linux', 'noc', 11, 0.9, -12 * D, [IF(2, 'eth0', 'sw-core', 1000, 9.1e10)]),
    mk('moodle', 'Moodle', '10.34.1.10', 'linux', 'moodle', 125, -1.2, -3 * D, [IF(2, 'eth0', 'sw-core', 1000, 3.3e12)]),
    mk('ap', 'AP biblioteca', '10.34.2.5', 'ap', 'ap-biblio', (Y2000 - T0) / 1000 + 3 * D, 4.3, -3 * D, [IF(1, 'eth0', 'sw-core', 1000, 6.2e11), IF(2, 'phy0-ap0', 'wifi', 300, 5.9e11)]),
  ];
  const N: MonS = {
    v: 1,
    term: o.term ?? 'noc',
    t: 0,
    devs,
    srv: { allow: o.allow ?? false, local: o.local ?? false, udp: o.udp ?? false, tcp: o.tcp ?? false, cred: Object.fromEntries(OTHERS.map((id) => [id, CRED()])), last: {}, samples: [], alerts: [] },
    fw: { ntpOut: o.fwNtp ?? false },
    logs: [],
    wire: [],
    seq: 10,
  };
  const dv = (id: string) => devs.find((d) => d.id === id)!;
  for (const [id, v] of Object.entries(o.off ?? {})) dv(id).off = v;
  if (o.ntp === 'campus') {
    dv('noc').ntp = POOL_IP;
    for (const id of OTHERS) dv(id).ntp = NOC_IP;
  } else for (const [id, v] of Object.entries(o.ntp ?? {})) dv(id).ntp = v;
  if (o.log === 'all') for (const id of OTHERS) dv(id).log = { host: NOC_IP, level: id === 'moodle' ? 6 : 5, tcp: false };
  else for (const [id, v] of Object.entries(o.log ?? {})) dv(id).log = { ...dv(id).log, host: NOC_IP, ...v };
  if (o.v3)
    for (const id of OTHERS) {
      dv(id).snmp = AGENT({ ver: 'v3', ro: '', ...V3, acl: NOC_IP, trap: NOC_IP });
      N.srv.cred[id] = { ...CRED3 };
    }
  for (const [id, v] of Object.entries(o.snmp ?? {})) dv(id).snmp = { ...dv(id).snmp, ...v };
  for (const [id, v] of Object.entries(o.cred ?? {})) N.srv.cred[id] = { ...N.srv.cred[id], ...v };
  settle(N);
  pollAll(N);
  return N;
}
/** todo bien hecho */
export const good = (more: Opt = {}) => net({ ntp: 'campus', allow: true, fwNtp: true, log: 'all', udp: true, v3: true, ...more });

/** dónde está cada cosa en el dibujo */
export const POS: Record<string, { x: number; y: number }> = {
  pool: { x: 130, y: 150 },
  inet: { x: 130, y: 330 },
  'r-borde': { x: 400, y: 330 },
  'sw-core': { x: 650, y: 330 },
  noc: { x: 1010, y: 130 },
  moodle: { x: 1010, y: 330 },
  ap: { x: 1010, y: 520 },
  pc: { x: 650, y: 530 },
};
export const KIND: Record<string, string> = { 'r-borde': 'router', 'sw-core': 'hub', noc: 'server', moodle: 'server', ap: 'wifi', pc: 'pc', pool: 'cloud' };
