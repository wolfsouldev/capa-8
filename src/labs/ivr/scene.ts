// Escenarios del laboratorio de enrutamiento entre VLAN (TS puro: lo usan las lecciones y los tests).
// El edificio de la universidad del módulo 12: el switch de planta con las VLAN de Servidores, Admin, Economía y Aulas.
import type { IvNet, IVlan, IPort, IHost, IRouter, IIf, IRule, ISvi } from '../../engine/ivr';

export interface IvS extends IvNet {
  v: 1;
  /** equipo cuyo terminal se ve */
  term: string;
  /** qué se puede tocar: 'all' en libre y retos, 'none' para ver sin cambiar */
  edit: 'all' | 'none';
}

export const VLANS: IVlan[] = [
  { id: 8, name: 'Servidores', net: '10.34.8.0', prefix: 23, tone: 'd' },
  { id: 10, name: 'Admin', net: '10.34.10.0', prefix: 24, tone: 'a' },
  { id: 16, name: 'Economía', net: '10.34.16.0', prefix: 24, tone: 'b' },
  { id: 120, name: 'Aulas', net: '10.34.120.0', prefix: 24, tone: 'c' },
];
/** la IP del gateway de cada VLAN: la primera de su red */
export const GW: Record<number, string> = { 8: '10.34.8.1', 10: '10.34.10.1', 16: '10.34.16.1', 120: '10.34.120.1' };
export const NPORTS = 12;
export const TRUNK = 12;
export const MAC_FW = '00:0d:b9:5a:21:40';
export const MAC_WAN = '00:0d:b9:5a:21:41';
export const MAC_SW = '50:d4:f7:3c:9e:00';

const hex = (n: number) => (n & 255).toString(16).padStart(2, '0');
const mac = (oui: string, k: number) => `${oui}:${hex(0x1a + k * 17)}:${hex(0x30 + k * 29)}:${hex(0x07 + k * 41)}`;

export interface HDef {
  id: string;
  name: string;
  kind: IHost['kind'];
  os: IHost['os'];
  vlan: number;
  port: number;
  ip: string;
  svc?: Record<string, string>;
}
export const HOSTS: HDef[] = [
  { id: 'pc-admin', name: 'PC-Admin', kind: 'pc', os: 'linux', vlan: 10, port: 1, ip: '10.34.10.20' },
  { id: 'pc-secre', name: 'PC-Secre', kind: 'pc', os: 'windows', vlan: 10, port: 2, ip: '10.34.10.21' },
  { id: 'pc-eco', name: 'PC-Eco', kind: 'pc', os: 'linux', vlan: 16, port: 4, ip: '10.34.16.30' },
  { id: 'impresora', name: 'Impresora', kind: 'printer', os: 'net', vlan: 16, port: 5, ip: '10.34.16.50', svc: { '9100': 'impresión', '80': 'web de la impresora' } },
  { id: 'pc-aula', name: 'PC-Aula', kind: 'pc', os: 'linux', vlan: 120, port: 7, ip: '10.34.120.40' },
  { id: 'pve50', name: 'pve50', kind: 'server', os: 'linux', vlan: 8, port: 9, ip: '10.34.9.50', svc: { '22': 'ssh', '8006': 'Proxmox (web)' } },
];
const OUI: Record<string, string> = { pc: '3c:52:82', server: 'b8:27:eb', printer: '00:1b:a9' };

export const subIf = (v: number, o: Partial<IIf> = {}): IIf => ({ name: 'eth0.' + v, parent: 'eth0', tag: v, ip: GW[v] ?? '', prefix: VLANS.find((x) => x.id === v)?.prefix ?? 24, mac: MAC_FW, up: true, desc: VLANS.find((x) => x.id === v)?.name ?? '', ...o });
/** la regla con la que empieza cada interfaz en el laboratorio: «todo lo que salga de esta red, permitido» */
export const passAll = (ifc: string, id: number): IRule => ({ id, ifc, act: 'pass', src: 'net:' + ifc, dst: 'any', proto: 'any', desc: 'Regla inicial: todo permitido' });

export type Stage = 'islas' | 'cables' | 'palo' | 'palo-vacio' | 'l3' | 'l3-vacio' | 'linux';
export interface CampusOpt {
  stage?: Stage;
  /** VLAN que existen en el switch (por defecto, todas) */
  vlans?: number[];
  /** equipos que hay (por defecto, todos los de esas VLAN) */
  hosts?: string[];
  /** cambios en un equipo: gateway, IP, puerto… */
  h?: Record<string, Partial<IHost>>;
  /** cambios en un puerto del switch */
  ports?: Record<number, Partial<IPort>>;
  /** subinterfaces del router (por defecto, una por VLAN) */
  subs?: number[];
  /** cambios en una subinterfaz */
  sub?: Record<string, Partial<IIf>>;
  /** reglas: 'open' (una «permitir todo» por interfaz), 'none' o una lista */
  rules?: 'open' | 'none' | IRule[];
  r?: Partial<IRouter>;
  svis?: number[];
  svi?: Record<number, Partial<ISvi>>;
  routing?: boolean;
  internet?: boolean;
}

export function campus(o: CampusOpt = {}): IvS {
  const st = o.stage ?? 'palo';
  const vl = o.vlans ?? VLANS.map((v) => v.id);
  const vlans = VLANS.filter((v) => vl.includes(v.id)).map((v) => ({ ...v }));
  const defs = HOSTS.filter((h) => (o.hosts ? o.hosts.includes(h.id) : vl.includes(h.vlan)));
  const hosts: IHost[] = defs.map((d, k) => ({
    id: d.id,
    name: d.name,
    kind: d.kind,
    os: d.os,
    ip: d.ip,
    prefix: VLANS.find((v) => v.id === d.vlan)!.prefix,
    gw: GW[d.vlan],
    mac: mac(OUI[d.kind], k + 1),
    port: d.port,
    on: true,
    svc: { ...(d.svc ?? {}) },
    ...o.h?.[d.id],
  }));
  const ports: IPort[] = [];
  for (let n = 1; n <= NPORTS; n++) {
    const d = defs.find((x) => x.port === n);
    ports.push({ n, mode: 'access', vlan: d ? d.vlan : 1, allowed: [], native: 1 });
  }
  let r: IRouter | null = null;
  const l3 = st === 'l3' || st === 'l3-vacio';
  const wan: IIf = { name: 'wan', ip: '198.51.100.7', prefix: 24, mac: MAC_WAN, up: true, wan: true, desc: 'Internet' };
  if (st === 'cables') {
    // un cable por VLAN: dos interfaces físicas en dos puertos de acceso
    const two = vl.filter((v) => v === 10 || v === 16);
    const ifs: IIf[] = two.map((v, k) => ({ name: 'eth' + k, ip: GW[v], prefix: 24, mac: `00:0d:b9:5a:21:${hex(0x40 + k * 2)}`, up: true, port: 11 + k, desc: VLANS.find((x) => x.id === v)!.name }));
    ifs.forEach((i) => (ports[i.port! - 1] = { n: i.port!, mode: 'access', vlan: two[ifs.indexOf(i)], allowed: [], native: 1 }));
    ifs.push(wan);
    r = { name: 'OPNsense', os: 'opnsense', on: true, fwd: true, filter: true, ifs, rules: [] };
  } else if (st === 'palo' || st === 'palo-vacio' || st === 'linux') {
    const subs = st === 'palo-vacio' ? [] : (o.subs ?? vl);
    const ifs: IIf[] = [{ name: 'eth0', ip: '', prefix: 24, mac: MAC_FW, up: true, port: TRUNK, desc: 'Troncal al switch' }, ...subs.map((v) => subIf(v, o.sub?.['eth0.' + v]))];
    ports[TRUNK - 1] = { n: TRUNK, mode: 'trunk', vlan: 1, allowed: st === 'palo-vacio' ? [] : [...vl], native: 1 };
    ifs.push(wan);
    r = st === 'linux' ? { name: 'Router', os: 'linux', on: true, fwd: true, filter: false, ifs, rules: [] } : { name: 'OPNsense', os: 'opnsense', on: true, fwd: true, filter: true, ifs, rules: [] };
  }
  if (r) {
    if (o.r) Object.assign(r, o.r);
    const lan = r.ifs.filter((i) => !i.wan && i.ip);
    r.rules = o.rules === 'none' ? [] : Array.isArray(o.rules) ? o.rules.map((x) => ({ ...x })) : r.filter ? lan.map((i, k) => passAll(i.name, k + 1)) : [];
  }
  for (const k in o.ports ?? {}) Object.assign(ports[+k - 1], o.ports![+k]);
  const svis: ISvi[] = l3 && st === 'l3' ? (o.svis ?? vl).map((v) => ({ vlan: v, ip: GW[v], prefix: VLANS.find((x) => x.id === v)!.prefix, up: true, ...o.svi?.[v] })) : [];
  return {
    v: 1,
    vlans,
    sw: { name: 'SW-Planta', l3, routing: o.routing ?? st === 'l3', svis, ports, mac: MAC_SW },
    r,
    hosts,
    cache: {},
    internet: o.internet ?? !!r,
    term: hosts[0]?.id ?? '',
    edit: 'all',
  };
}
