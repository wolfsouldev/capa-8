// La escuela del módulo 9: su red con el servidor DNS (BIND) y, al otro lado del router, la jerarquía del DNS en
// Internet: la raíz, los TLD .cu y .com, y los servidores autoritativos de umcc.cu y example.com.
// Las IP de Internet son inventadas (rangos de documentación), salvo las de la raíz y el .com, que son las de verdad.
// TS puro: lo usan el laboratorio y los tests.
import { lookup, ROOT_IP, ROOT_NAME, type DNode, type DScene, type NSrv, type RR, type RType, type Zone } from '../../engine/dns';

export const SRV_IP = '192.168.10.5';
export const WEB_IP = '192.168.10.20';
export const GW_IP = '192.168.10.1';
export const DOM = 'escuela.lab';
export const REV = '10.168.192.in-addr.arpa';

/** la red de la escuela: zona del dibujo, switch y rótulos */
export const LAN = { name: 'Red de la escuela', net: '192.168.10.0/24', x: 292, y: 262, z: [12, 186, 572, 362] as [number, number, number, number] };
/** Internet: zona del dibujo y el punto por donde entran los paquetes */
export const INET = { name: 'Internet', sub: 'la jerarquía del DNS', x: 690, y: 104, z: [606, 16, 582, 532] as [number, number, number, number] };
/** líneas de delegación: quién le cede a quién una parte del árbol */
export const TREE: [string, string][] = [
  ['root', 'tld-cu'],
  ['root', 'tld-com'],
  ['tld-cu', 'umcc'],
  ['tld-com', 'example'],
];

type Row = [string, RType, string, number?, number?];
/** una zona a partir de filas [nombre relativo, tipo, valor, ttl, prioridad] */
function mkZone(id: string, origin: string, ttl: number, neg: number, mname: string, rname: string, rows: Row[], rev = false): Zone {
  const full = (rel: string) => (rel === '@' ? origin : origin ? `${rel}.${origin}` : rel);
  const rrs: RR[] = rows.map(([n, type, value, t, pri]) => ({ name: full(n), type, value, ttl: t ?? ttl, ...(type === 'MX' ? { pri: pri ?? 10 } : {}) }));
  return { id, origin, ttl, neg, mname, rname, serial: 2026121401, rrs, ...(rev ? { rev: true } : {}) };
}

export const fwdZone = () =>
  mkZone('fwd', DOM, 3600, 300, 'ns1.escuela.lab', 'admin.escuela.lab', [
    ['@', 'NS', 'ns1.escuela.lab'],
    ['@', 'MX', 'correo.escuela.lab', undefined, 10],
    ['@', 'TXT', 'v=spf1 mx -all'],
    ['ns1', 'A', SRV_IP],
    ['correo', 'A', SRV_IP],
    ['intranet', 'A', WEB_IP],
    ['intranet', 'AAAA', 'fd00:10::20'],
    ['www', 'CNAME', 'intranet.escuela.lab'],
    ['pc-a', 'A', '192.168.10.101'],
    ['pc-b', 'A', '192.168.10.102'],
  ]);
export const revZone = () =>
  mkZone(
    'rev',
    REV,
    3600,
    300,
    'ns1.escuela.lab',
    'admin.escuela.lab',
    [
      ['@', 'NS', 'ns1.escuela.lab'],
      ['5', 'PTR', 'ns1.escuela.lab'],
      ['20', 'PTR', 'intranet.escuela.lab'],
      ['101', 'PTR', 'pc-a.escuela.lab'],
      ['102', 'PTR', 'pc-b.escuela.lab'],
    ],
    true,
  );
const rootZone = () =>
  mkZone('root', '', 518400, 86400, ROOT_NAME, 'nstld.verisign-grs.com', [
    ['@', 'NS', ROOT_NAME],
    [ROOT_NAME, 'A', ROOT_IP],
    ['cu', 'NS', 'ns.nic.cu', 172800],
    ['ns.nic.cu', 'A', '203.0.113.2', 172800],
    ['com', 'NS', 'a.gtld-servers.net', 172800],
    ['a.gtld-servers.net', 'A', '192.5.6.30', 172800],
  ]);
const cuZone = () =>
  mkZone('cu', 'cu', 86400, 3600, 'ns.nic.cu', 'hostmaster.nic.cu', [
    ['@', 'NS', 'ns.nic.cu'],
    ['ns.nic', 'A', '203.0.113.2'],
    ['umcc', 'NS', 'ns1.umcc.cu'],
    ['ns1.umcc', 'A', '203.0.113.10'],
  ]);
const comZone = () =>
  mkZone('com', 'com', 172800, 900, 'a.gtld-servers.net', 'nstld.verisign-grs.com', [
    ['@', 'NS', 'a.gtld-servers.net'],
    ['example', 'NS', 'ns1.example.com'],
    ['ns1.example', 'A', '198.51.100.53'],
  ]);
const umccZone = () =>
  mkZone('umcc', 'umcc.cu', 3600, 600, 'ns1.umcc.cu', 'admin.umcc.cu', [
    ['@', 'NS', 'ns1.umcc.cu'],
    ['@', 'A', '203.0.113.80'],
    ['@', 'MX', 'correo.umcc.cu', undefined, 10],
    ['@', 'TXT', 'v=spf1 mx -all'],
    ['ns1', 'A', '203.0.113.10'],
    ['www', 'A', '203.0.113.80', 300],
    ['moodle', 'A', '203.0.113.81', 300],
    ['correo', 'A', '203.0.113.25'],
  ]);
const exampleZone = () =>
  mkZone('example', 'example.com', 3600, 3600, 'ns1.example.com', 'admin.example.com', [
    ['@', 'NS', 'ns1.example.com'],
    ['@', 'A', '198.51.100.80'],
    ['@', 'AAAA', '2001:db8::80'],
    ['@', 'MX', 'mail.example.com', undefined, 10],
    ['ns1', 'A', '198.51.100.53'],
    ['mail', 'A', '198.51.100.25'],
    ['www', 'CNAME', 'example.com'],
  ]);

/** webs de Internet, para hacer ping y curl por nombre */
export const WEBS: { ip: string; name: string; title: string; server: string }[] = [
  { ip: '203.0.113.80', name: 'www.umcc.cu', title: 'Universidad de Matanzas', server: 'Apache' },
  { ip: '203.0.113.81', name: 'moodle.umcc.cu', title: 'Aula virtual', server: 'nginx' },
  { ip: '198.51.100.80', name: 'example.com', title: 'Example Domain', server: 'nginx' },
];

export interface SchoolOpt {
  /** el servicio DNS (named) del servidor de la escuela */
  srvOn?: boolean;
  /** hace recursión para la red de la escuela */
  recursion?: boolean;
  /** el router tiene salida a Internet */
  wan?: boolean;
  a?: Partial<DNode>;
  b?: Partial<DNode>;
  web?: Partial<DNode>;
  /** servidores de Internet caídos */
  down?: string[];
  /** preguntas previas para llenar las cachés: [equipo, nombre, tipo] */
  warm?: [string, string, RType?][];
  /** cambios a medida (registros, archivos hosts…) */
  edit?: (sc: DScene) => void;
}

const base = (id: string, name: string, kind: DNode['kind'], os: DNode['os'], ip: string, x: number, y: number, o: Partial<DNode> = {}): DNode => ({
  id,
  name,
  kind,
  os,
  net: 'lan',
  ip,
  x,
  y,
  on: true,
  gw: GW_IP,
  ns: [SRV_IP],
  search: DOM,
  hosts: [],
  cache: [],
  ...o,
});
const inet = (id: string, name: string, ip: string, x: number, y: number, lat: number, srv: Omit<NSrv, 'on' | 'recursion' | 'cache'>): DNode => ({
  id,
  name,
  kind: 'server',
  os: 'net',
  net: 'inet',
  ip,
  x,
  y,
  on: true,
  ns: [],
  hosts: [],
  cache: [],
  lat,
  srv: { on: true, recursion: false, cache: [], ...srv },
});

/** la escuela, con los cambios que pida cada lección o reto */
export function school(o: SchoolOpt = {}): DScene {
  const sc: DScene = {
    now: 0,
    seq: 0,
    log: [],
    router: { id: 'router', name: 'Router', ip: GW_IP, wan: o.wan ?? true, x: 440, y: 96 },
    nodes: [
      base('srv', 'Servidor DNS', 'server', 'linux', SRV_IP, 140, 340, { ns: ['127.0.0.1'], srv: { on: o.srvOn ?? true, role: 'resolver', fqdn: 'ns1.escuela.lab', zones: [fwdZone(), revZone()], recursion: o.recursion ?? true, cache: [] } }),
      base('web', 'Intranet', 'server', 'linux', WEB_IP, 140, 462, { web: 'Intranet de la escuela', ...o.web }),
      base('pc-a', 'PC-A', 'pc', 'linux', '192.168.10.101', 440, 340, o.a),
      base('pc-b', 'PC-B', 'pc', 'windows', '192.168.10.102', 440, 462, o.b),
      inet('root', 'Raíz', ROOT_IP, 950, 104, 28, { role: 'root', fqdn: ROOT_NAME, zones: [rootZone()] }),
      inet('tld-cu', 'TLD .cu', '203.0.113.2', 812, 278, 44, { role: 'tld', fqdn: 'ns.nic.cu', zones: [cuZone()] }),
      inet('tld-com', 'TLD .com', '192.5.6.30', 1080, 278, 31, { role: 'tld', fqdn: 'a.gtld-servers.net', zones: [comZone()] }),
      inet('umcc', 'umcc.cu', '203.0.113.10', 812, 452, 39, { role: 'auth', fqdn: 'ns1.umcc.cu', zones: [umccZone()] }),
      inet('example', 'example.com', '198.51.100.53', 1080, 452, 52, { role: 'auth', fqdn: 'ns1.example.com', zones: [exampleZone()] }),
    ],
  };
  for (const id of o.down ?? []) {
    const n = sc.nodes.find((x) => x.id === id);
    if (n) n.on = false;
  }
  o.edit?.(sc);
  let out = sc;
  for (const [cid, name, t] of o.warm ?? []) {
    const f = lookup(out, cid, name, t ?? 'A', 'sys');
    out = { ...f.sc, seq: 0 };
  }
  return out;
}

// ---------- ayudas para preparar escenarios ----------
export const zoneById = (sc: DScene, id: string) => sc.nodes.find((n) => n.id === 'srv')?.srv?.zones.find((z) => z.id === id);
/** cambia el valor de un registro (o lo crea) en una zona de la escuela */
export function setRR(sc: DScene, zid: string, name: string, type: RType, value: string) {
  const z = zoneById(sc, zid);
  if (!z) return;
  const r = z.rrs.find((x) => x.name === name && x.type === type);
  if (r) r.value = value;
  else z.rrs.push({ name, type, value, ttl: z.ttl, ...(type === 'MX' ? { pri: 10 } : {}) });
}
export function delRR(sc: DScene, zid: string, name: string, type?: RType) {
  const z = zoneById(sc, zid);
  if (z) z.rrs = z.rrs.filter((x) => !(x.name === name && (!type || x.type === type)));
}
export const node = (sc: DScene, id: string) => sc.nodes.find((n) => n.id === id)!;
