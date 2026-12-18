// La red del módulo 10: dos PC de la escuela y un servidor Debian con varios servicios, cada uno en su puerto.
import type { TScene, THost, Svc, Fw, Rule, Bind } from '../../engine/tcp';

export const SRV_IP = '192.168.10.20';
export const PCA_IP = '192.168.10.101';
export const PCB_IP = '192.168.10.102';

const sv = (id: string, name: string, proc: string, unit: string, app: Svc['app'], pid: number, ls: Svc['ls'], desc: string, on = true, sys = false): Svc => ({ id, name, proc, unit, app, pid, ls, desc, on, sys });

/** los servicios del servidor: el nombre de cada uno es su id */
export function srvSvcs(): Record<string, Svc> {
  return {
    sshd: sv('sshd', 'SSH', 'sshd', 'ssh.service', 'ssh', 612, [{ proto: 'tcp', port: 22, addr: '0.0.0.0' }], 'Entrar al servidor desde otro equipo, cifrado.'),
    nginx: sv('nginx', 'Servidor web', 'nginx', 'nginx.service', 'http', 701, [{ proto: 'tcp', port: 80, addr: '0.0.0.0' }, { proto: 'tcp', port: 443, addr: '0.0.0.0' }], 'La intranet de la escuela, por HTTP (80) y HTTPS (443).'),
    mariadb: sv('mariadb', 'Base de datos', 'mariadbd', 'mariadb.service', 'mysql', 744, [{ proto: 'tcp', port: 3306, addr: '127.0.0.1' }], 'MariaDB, con las notas. De fábrica solo escucha en 127.0.0.1.'),
    named: sv('named', 'DNS', 'named', 'named.service', 'dns', 702, [{ proto: 'udp', port: 53, addr: '0.0.0.0' }, { proto: 'tcp', port: 53, addr: '0.0.0.0' }], 'El DNS de la escuela (módulo 9): UDP para las preguntas, TCP para las grandes.'),
    chronyd: sv('chronyd', 'Hora (NTP)', 'chronyd', 'chrony.service', 'ntp', 655, [{ proto: 'udp', port: 123, addr: '0.0.0.0' }], 'Da la hora a los equipos de la escuela por NTP.'),
    notas: sv('notas', 'App de notas', 'node', 'notas.service', 'notas', 1530, [{ proto: 'tcp', port: 8080, addr: '0.0.0.0' }], 'Una aplicación web hecha en clase, con Node.js.', false),
    telnet: sv('telnet', 'Telnet', 'inetd', 'inetutils-inetd.service', 'telnet', 590, [{ proto: 'tcp', port: 23, addr: '0.0.0.0' }], 'El abuelo de SSH: entra al servidor sin cifrar nada. Contraseñas en claro por la red.'),
    redis: sv('redis', 'Redis', 'redis-server', 'redis-server.service', 'redis', 830, [{ proto: 'tcp', port: 6379, addr: '0.0.0.0' }], 'Una caché en memoria que alguien instaló para probar.'),
  };
}
const ORDER = ['sshd', 'nginx', 'mariadb', 'named', 'chronyd', 'notas', 'telnet', 'redis'];

export interface Opt {
  /** cambios a los servicios del servidor; false lo quita */
  svc?: Record<string, (Partial<Omit<Svc, 'ls'>> & { port?: number; addr?: Bind; ls?: Svc['ls'] }) | false>;
  /** servicios que no vienen de serie y se añaden: notas, telnet, redis */
  add?: string[];
  fw?: Partial<Fw>;
  rules?: Rule[];
  /** el cortafuegos de PC-B (Windows) */
  winFw?: boolean;
  off?: string[];
}

export function escuela(o: Opt = {}): TScene {
  const base = srvSvcs();
  const want = ORDER.filter((id) => ['sshd', 'nginx', 'mariadb', 'named', 'chronyd'].includes(id) || o.add?.includes(id));
  const svcs: Svc[] = [];
  for (const id of want) {
    const ch = o.svc?.[id];
    if (ch === false) continue;
    const s = base[id];
    if (ch) {
      const { port, addr, ls, ...rest } = ch;
      Object.assign(s, rest);
      if (ls) s.ls = ls;
      if (port != null) s.ls[0].port = port;
      if (addr) s.ls = s.ls.map((l) => ({ ...l, addr }));
    }
    svcs.push(s);
  }
  const srv: THost = {
    id: 'srv',
    name: 'Servidor',
    fqdn: 'srv.escuela.lab',
    ip: SRV_IP,
    os: 'linux',
    on: true,
    svcs,
    fw: { on: false, def: 'drop', rules: [], ...o.fw, ...(o.rules ? { rules: o.rules } : {}) },
    eph: [32768, 60999],
    next: 45812,
  };
  const pca: THost = {
    id: 'pc-a',
    name: 'PC-A',
    fqdn: 'pc-a.escuela.lab',
    ip: PCA_IP,
    os: 'linux',
    on: true,
    svcs: [
      sv('resolved', 'Resolutor DNS local', 'systemd-resolve', 'systemd-resolved.service', 'resolved', 488, [{ proto: 'udp', port: 53, addr: '127.0.0.1' }, { proto: 'tcp', port: 53, addr: '127.0.0.1' }], 'El que contesta en 127.0.0.53 y pregunta al DNS de verdad.', true, true),
      sv('cups', 'Impresión', 'cupsd', 'cups.service', 'cups', 902, [{ proto: 'tcp', port: 631, addr: '127.0.0.1' }], 'El sistema de impresión, solo para este equipo.', true, true),
    ],
    fw: { on: false, def: 'drop', rules: [] },
    eph: [32768, 60999],
    next: 51234,
  };
  const pcb: THost = {
    id: 'pc-b',
    name: 'PC-B',
    fqdn: 'pc-b.escuela.lab',
    ip: PCB_IP,
    os: 'windows',
    on: true,
    svcs: [
      sv('rpc', 'RPC de Windows', 'svchost.exe', 'RpcSs', 'rpc', 1088, [{ proto: 'tcp', port: 135, addr: '0.0.0.0' }], 'Servicio del sistema de Windows.', true, true),
      sv('smb', 'Compartir archivos', 'System', 'LanmanServer', 'smb', 4, [{ proto: 'tcp', port: 445, addr: '0.0.0.0' }], 'Carpetas compartidas (SMB).', true, true),
      sv('llmnr', 'Nombres de la red local', 'svchost.exe', 'Dnscache', 'llmnr', 2264, [{ proto: 'udp', port: 5355, addr: '0.0.0.0' }], 'LLMNR: resolver nombres sin DNS.', true, true),
    ],
    fw: { on: o.winFw ?? true, def: 'drop', rules: [] },
    eph: [49152, 65535],
    next: 50712,
  };
  const hosts = [pca, pcb, srv];
  for (const id of o.off ?? []) {
    const h = hosts.find((x) => x.id === id);
    if (h) h.on = false;
  }
  return { now: 0, hosts, conns: [], seq: 0, log: [] };
}

/** puertos con nombre para los atajos de la consola */
export const QUICK: { k: string; label: string; proto: 'tcp' | 'udp'; port: number }[] = [
  { k: 'web', label: 'Web', proto: 'tcp', port: 80 },
  { k: 'https', label: 'HTTPS', proto: 'tcp', port: 443 },
  { k: 'ssh', label: 'SSH', proto: 'tcp', port: 22 },
  { k: 'bd', label: 'Base de datos', proto: 'tcp', port: 3306 },
  { k: 'dns', label: 'DNS', proto: 'udp', port: 53 },
  { k: 'ntp', label: 'Hora', proto: 'udp', port: 123 },
];
