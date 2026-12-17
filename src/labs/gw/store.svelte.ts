// Estado del laboratorio del gateway (módulo 7): dos redes unidas por un router, la tabla de rutas y el terminal.
import { SvelteSet } from 'svelte/reactivity';
import { SimNet, isIp, sameNet, netOf, type NetSpec } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { TTL0, type Os, type Mark, type Say } from '../../engine/arp';
import { pingFlow, traceFlow, lookup, table, usable, mainIf, gwOf, routeLine, rkey, isDefault, maskStr, WAN_SEG, ISP_MAC, type GNode, type GRoute, type GScene, type GCache, type GHop, type GWan, type Hdr, type Decision, type GRes, type Why, type GKind } from '../../engine/gw';

export type Drill = { k: 'lr'; who: string; dsts: string[] } | null;
export interface GwS {
  v: 1;
  nodes: GNode[];
  cache: GCache;
  internet: boolean;
  /** qué se puede cambiar en la ficha */
  edit: 'none' | 'gw' | 'all';
  /** equipo cuyo terminal se ve */
  term: string;
  drill: Drill;
  ans: Record<string, string | null>;
}
export interface PingLog {
  id: number;
  src: string;
  dst: string;
  res: GRes;
  why?: Why;
  ttl?: number;
  from?: string;
  local: boolean;
  via: string[];
}
/** un tramo del último ping, para la lista de la consola */
export interface LegRow {
  n: number;
  dir: 'ida' | 'vuelta' | 'wan';
  from: string;
  to: string;
  hdr: Hdr;
}

// ---------- dibujo ----------
export const INET = { x: 600, y: 56 };
export interface SegDef {
  id: string;
  name: string;
  net: string;
  x: number;
  y: number;
  /** zona de fondo */
  z: [number, number, number, number];
  tone: 'a' | 'b' | 'c';
  /** el rótulo de la zona va a la derecha */
  right?: boolean;
}
export const SEGS: Record<string, SegDef> = {
  aula: { id: 'aula', name: 'Red del aula', net: '192.168.10.0/24', x: 372, y: 330, z: [12, 112, 474, 436], tone: 'a' },
  lab: { id: 'lab', name: 'Red del laboratorio', net: '192.168.20.0/24', x: 860, y: 286, z: [714, 112, 474, 272], tone: 'b', right: true },
  taller: { id: 'taller', name: 'Red del taller', net: '10.99.0.0/24', x: 880, y: 492, z: [714, 396, 474, 152], tone: 'c', right: true },
};
export const HOPS: GHop[] = [
  { ip: '198.51.100.1', name: 'gw.isp.example' },
  { ip: '203.0.113.129' },
  { ip: '203.0.113.1', name: 'core1.isp.example' },
];
export const WAN: GWan[] = [{ ip: '203.0.113.10', name: 'web.example.com', os: 'linux' }];

export function blank(): GwS {
  return { v: 1, nodes: [], cache: {}, internet: true, edit: 'none', term: 'pc-a', drill: null, ans: {} };
}

// ---------- escenario ----------
export interface HS {
  ip?: string;
  prefix?: number;
  gw?: string;
  os?: Os;
  on?: boolean;
  icmp?: boolean;
  routes?: GRoute[];
}
const DEF = (via: string, dev = 'eth0'): GRoute => ({ dst: '0.0.0.0', prefix: 0, via, dev, proto: 'static' });
const hex = (n: number) => (n & 255).toString(16).padStart(2, '0');
const mac = (oui: string, k: number) => `${oui}:${hex(0x1a + k * 17)}:${hex(0x30 + k * 29)}:${hex(0x07 + k * 41)}`;
const OUI: Record<GKind, string> = { pc: '3c:52:82', server: 'b8:27:eb', printer: '00:1b:a9', router: 'c4:ad:34' };
let mk = 0;
function host(id: string, name: string, kind: GKind, seg: string, x: number, y: number, ip: string, gw: string, o: HS = {}): GNode {
  const os: Os = o.os ?? (kind === 'printer' ? 'net' : kind === 'pc' && id === 'pc-b' ? 'windows' : 'linux');
  const g = o.gw ?? gw;
  return {
    id,
    name,
    kind,
    os,
    ifs: [{ name: 'eth0', ip: o.ip ?? ip, prefix: o.prefix ?? 24, mac: mac(OUI[kind], ++mk), seg }],
    routes: [...(g ? [DEF(g)] : []), ...(o.routes ?? [])],
    on: o.on ?? true,
    icmp: o.icmp ?? true,
    fwd: false,
    x,
    y,
  };
}

/** la escuela: el aula y el laboratorio unidos por el router, con salida a Internet. `taller` añade un segundo router. */
export function campus(o: { a?: HS; b?: HS; imp?: HS; l?: HS; s?: HS; r1?: Partial<GNode>; taller?: boolean; t?: HS } = {}, s: Partial<GwS> = {}): GwS {
  mk = 0;
  const R1: GNode = {
    id: 'router',
    name: 'Router',
    kind: 'router',
    os: 'net',
    ifs: [
      { name: 'eth0', ip: '192.168.10.1', prefix: 24, mac: mac(OUI.router, 1), seg: 'aula' },
      { name: 'eth1', ip: '192.168.20.1', prefix: 24, mac: mac(OUI.router, 2), seg: 'lab' },
      { name: 'wan', ip: '198.51.100.7', prefix: 24, mac: mac(OUI.router, 3), seg: WAN_SEG },
    ],
    routes: [DEF('198.51.100.1', 'wan')],
    on: true,
    icmp: true,
    fwd: true,
    x: 600,
    y: 196,
    ...o.r1,
  };
  mk = 4;
  const nodes: GNode[] = [
    R1,
    host('pc-a', 'PC-A', 'pc', 'aula', 145, 200, '192.168.10.23', '192.168.10.1', o.a),
    host('pc-b', 'PC-B', 'pc', 'aula', 145, 330, '192.168.10.50', '192.168.10.1', o.b),
    host('impresora', 'Impresora', 'printer', 'aula', 145, 460, '192.168.10.200', '192.168.10.1', o.imp),
    host('pc-l', 'PC-L', 'pc', 'lab', 1066, 202, '192.168.20.30', '192.168.20.1', o.l),
    host('servidor', 'Servidor', 'server', 'lab', 1066, 318, '192.168.20.10', '192.168.20.1', o.s),
  ];
  if (o.taller) {
    nodes.push({
      id: 'router-2',
      name: 'Router 2',
      kind: 'router',
      os: 'net',
      ifs: [
        { name: 'eth0', ip: '192.168.10.254', prefix: 24, mac: mac(OUI.router, 9), seg: 'aula' },
        { name: 'eth1', ip: '10.99.0.1', prefix: 24, mac: mac(OUI.router, 10), seg: 'taller' },
      ],
      routes: [DEF('192.168.10.1')],
      on: true,
      icmp: true,
      fwd: true,
      x: 600,
      y: 440,
    });
    nodes.push(host('pc-t', 'PC-Taller', 'pc', 'taller', 1066, 494, '10.99.0.20', '10.99.0.1', o.t));
  }
  return { ...blank(), nodes, ...s };
}

// ---------- estado vivo ----------
export const G = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  /** equipo que hace el ping (su tabla se ve arriba del mapa) */
  src: '',
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  /** la trama del tramo que se está viendo, y la del anterior (para marcar lo que cambia) */
  hdr: null as Hdr | null,
  phdr: null as Hdr | null,
  dec: null as Decision | null,
  hist: [] as PingLog[],
  legs: [] as LegRow[],
  lsel: null as number | null,
  /** «¿por dónde sale?» de la vista de rutas */
  rq: '',
  rqWho: '',
  fmt: 'linux' as 'linux' | 'win',
  drillRes: null as Record<string, boolean> | null,
});
export const gev = new SvelteSet<string>();

export const node = (id: string) => G.S.nodes.find((n) => n.id === id);
export const byIp = (ip: string) => G.S.nodes.find((n) => n.ifs.some((i) => i.ip === ip));
export const endNodes = () => G.S.nodes.filter((n) => n.kind !== 'router');
export const routers = () => G.S.nodes.filter((n) => n.kind === 'router');
export const segsOn = () => Object.values(SEGS).filter((s) => G.S.nodes.some((n) => n.ifs.some((i) => i.seg === s.id)));
export const sceneOf = (): GScene => ({ nodes: G.S.nodes, cache: G.S.cache, internet: G.S.internet, hops: HOPS, wan: WAN });
export const ipOf = (n: GNode | undefined) => (n ? (mainIf(n)?.ip ?? '') : '');
export const nameOfIp = (ip: string) => byIp(ip)?.name ?? WAN.find((w) => w.ip === ip)?.name ?? HOPS.find((h) => h.ip === ip)?.name ?? '';
/** de quién es una MAC: «PC-A» o «Router · eth1» */
export function whoMac(m: string) {
  if (m === ISP_MAC) return 'proveedor';
  for (const n of G.S.nodes) {
    const i = n.ifs.find((x) => x.mac === m);
    if (i) return n.kind === 'router' ? `${n.name} · ${i.name}` : n.name;
  }
  return '';
}

/** posición de un punto del dibujo: equipo, 'sw:<red>' o 'inet' */
export function pos(id: string) {
  if (id === 'inet') return INET;
  if (id.startsWith('sw:')) {
    const s = SEGS[id.slice(3)];
    return s ? { x: s.x, y: s.y } : { x: 600, y: 300 };
  }
  const n = node(id);
  return n ? { x: n.x, y: n.y } : { x: 600, y: 300 };
}

// ---------- eventos ----------
/** apunta en los eventos lo que pasó en un ping (lo usan lecciones y retos) */
export function notePing(srcId: string, dst: string, o: ReturnType<typeof pingFlow>) {
  const r = o.res;
  gev.add('ping');
  gev.add('ping-' + r);
  gev.add(`ping-${srcId}-${r}`);
  const to = byIp(dst);
  if (to) {
    gev.add(`ping-to-${to.id}-${r}`);
    gev.add(`ping-${srcId}-to-${to.id}-${r}`);
  }
  if (WAN.some((w) => w.ip === dst)) {
    gev.add('ping-inet-' + r);
    gev.add(`ping-${srcId}-inet-${r}`);
  }
  gev.add((o.local ? 'local-' : 'remote-') + r);
  if (o.why) gev.add('why-' + o.why);
  for (const v of o.via) gev.add('via-' + v);
  if (o.p.go[0]?.arp && o.p.go[0].route.via) gev.add('arp-gw');
  const e = o.echoes[0];
  if (e?.ok && e.ttl != null) gev.add('ttl-' + e.ttl);
  if (e?.from) gev.add('from-' + e.from);
}
/** los tramos del último ping, para la consola */
export function legRows(o: ReturnType<typeof pingFlow>): LegRow[] {
  const rows: LegRow[] = [];
  let n = 0;
  for (const s of o.p.go) rows.push({ n: ++n, dir: 'ida', from: s.from, to: s.to, hdr: s.hdr });
  if (o.p.wan && o.p.end && 'at' in o.p.end) rows.push({ n: ++n, dir: 'wan', from: o.p.end.at, to: 'inet', hdr: o.p.wan });
  if (o.res === 'ok') for (const s of o.p.back) rows.push({ n: ++n, dir: 'vuelta', from: s.from, to: s.to, hdr: s.hdr });
  return rows;
}

// ---------- cambiar la configuración ----------
/** cambia IP, prefijo y gateway de un equipo; devuelve un error o '' */
export function setCfg(id: string, ip: string, prefix: number, gw: string): string {
  const n = node(id);
  const i = n && mainIf(n);
  if (!n || !i) return 'Ese equipo no se puede configurar.';
  if (!isIp(ip)) return 'Esa IP no vale: son cuatro números de 0 a 255 separados por puntos.';
  if (!(prefix >= 1 && prefix <= 30)) return 'El prefijo va de /1 a /30.';
  const segNet = SEGS[i.seg]?.net;
  if (segNet && !sameNet(ip, segNet.split('/')[0], +segNet.split('/')[1])) return `El cable va a la ${SEGS[i.seg].name.toLowerCase()} (${segNet}): la IP tiene que ser de esa red.`;
  if (ip === netOf(ip, prefix)) return `${ip} es la dirección de red con /${prefix}: no se puede poner a un equipo.`;
  const other = byIp(ip);
  if (other && other.id !== id) return `${ip} ya la tiene ${other.name}.`;
  if (gw && !isIp(gw)) return 'El gateway tiene que ser una IP, o quedarse vacío.';
  if (gw && !sameNet(gw, ip, prefix)) return `El gateway tiene que estar en tu red (${netOf(ip, prefix)}/${prefix}). Linux diría: «Nexthop has invalid gateway».`;
  if (gw === ip) return 'El gateway no puede ser el propio equipo.';
  const old = { ip: i.ip, prefix: i.prefix, gw: gwOf(n) };
  i.ip = ip;
  i.prefix = prefix;
  n.routes = [...(gw ? [{ dst: '0.0.0.0', prefix: 0, via: gw, dev: 'eth0', proto: 'static' as const }] : []), ...n.routes.filter((r) => !isDefault(r))];
  if (old.ip !== ip || old.prefix !== prefix) G.S.cache = { ...G.S.cache, [id]: {} };
  gev.add('save');
  gev.add('save-' + id);
  if (old.gw !== gw) gev.add(`gw-${id}-${gw || 'none'}`);
  if (old.prefix !== prefix) gev.add(`prefix-${id}-${prefix}`);
  return '';
}

// ---------- ejercicio: ¿local o remota? ----------
export const LR = { L: 'Local: directo', R: 'Remota: al gateway' } as const;
export const lrOf = (who: string, dst: string) => {
  const n = node(who);
  const r = n ? lookup(n, dst) : null;
  return r && !r.via ? 'L' : 'R';
};
export function checkDrill() {
  const d = G.S.drill;
  if (!d) return;
  G.drillRes = Object.fromEntries(d.dsts.map((x) => [x, G.S.ans['lr-' + x] === lrOf(d.who, x)]));
  gev.add('lr-try');
  if (Object.values(G.drillRes).every(Boolean)) gev.add('lr-ok');
}

// ---------- «¿por dónde sale?» ----------
export function routeQuery(who: string, dst: string) {
  const n = node(who);
  if (!n || !isIp(dst)) return null;
  const rows = table(n).map((r) => ({ r, ok: usable(n, r), hit: usable(n, r) && sameNet(dst, r.dst, r.prefix) }));
  const win = lookup(n, dst);
  return { rows, win };
}
export function noteQuery(who: string, dst: string) {
  const q = routeQuery(who, dst);
  if (!q) return;
  gev.add('rq');
  gev.add(`rq-${who}-${dst}`);
  gev.add('rq-win-' + (q.win ? rkey(q.win) : 'none'));
}

// ---------- terminal ----------
const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const termHost = () => node(G.S.term) ?? endNodes()[0];
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-');

export function termNet(): SimNet {
  const h = termHost();
  const i = h && mainIf(h);
  const spec: NetSpec = {
    hostname: slug(h?.name ?? 'pc'),
    user: 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: i?.mac ?? '52:54:00:00:00:01', ip: i?.ip || undefined, prefix: i?.ip ? i.prefix : undefined, up: !!h?.on, carrier: !!h?.on, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true },
    gw: h ? gwOf(h) || undefined : undefined,
    dns: [],
    lan: G.S.nodes.filter((x) => x.id !== h?.id && x.ifs.some((f) => f.seg === i?.seg)).map((x) => ({ ip: x.ifs.find((f) => f.seg === i?.seg)!.ip, name: slug(x.name), mac: x.ifs.find((f) => f.seg === i?.seg)!.mac, up: x.on, noIcmp: !x.icmp })),
    internet: G.S.internet,
    wan: WAN.map((w) => ({ ip: w.ip, name: w.name, up: true })),
    zone: {},
    hops: HOPS.map((x, k) => ({ ip: x.ip, name: x.name, ms: 4 + k * 6 })),
    hosts: Object.fromEntries([...G.S.nodes.filter((x) => x.id !== h?.id && ipOf(x)).map((x) => [slug(x.name), ipOf(x)]), ...WAN.map((w) => [w.name, w.ip])]),
  };
  return new SimNet(spec);
}

function routeShow(h: GNode): Line[] {
  return table(h).map((r) => {
    const t = routeLine(r);
    if (isDefault(r)) return L(['default', 'key'], ' via ', [r.via ?? '', 'hl'], t.slice(`default via ${r.via}`.length));
    const [d, ...rest] = t.split(' ');
    return L([d, 'key'], ' ' + rest.join(' '));
  });
}
function routeN(h: GNode): Line[] {
  const pad = (s: string, n: number) => s.padEnd(n);
  return [
    L(['Kernel IP routing table', 'mute']),
    L(['Destination     Gateway         Genmask         Flags Metric Ref    Use Iface', 'mute']),
    ...table(h).map((r) => L([pad(r.dst, 16), 'key'], [pad(r.via ?? '0.0.0.0', 16), r.via ? 'hl' : ''], [pad(maskStr(r.prefix), 16), 'val'], pad(r.via ? 'UG' : 'U', 6), pad(String(r.metric ?? 0), 7), pad('0', 7), pad('0', 4), r.dev)),
  ];
}
const PERM = ['Operation not permitted', 'err'] as [string, string];

/** sudo ip route add|del|replace … */
function routeChange(h: GNode, verb: string, a: string[]): RunResult {
  const cmdArgs = ['route', verb, ...a];
  const target = a[0];
  if (!target) return one('ip', cmdArgs, [L(['Uso: sudo ip route add 10.99.0.0/24 via 192.168.10.254', 'err'])], false);
  let dst = '0.0.0.0';
  let prefix = 0;
  if (target !== 'default' && target !== '0.0.0.0/0') {
    const [ip, p] = target.split('/');
    prefix = p === undefined ? 32 : +p;
    if (!isIp(ip) || !(prefix >= 0 && prefix <= 32) || (p !== undefined && !/^\d{1,2}$/.test(p))) return one('ip', cmdArgs, [L([`Error: any valid prefix is expected rather than "${target}".`, 'err'])], false);
    if (netOf(ip, prefix) !== ip) return one('ip', cmdArgs, [L(['Error: Invalid prefix for given prefix length.', 'err']), L([`Con /${prefix}, la red es ${netOf(ip, prefix)}: los bits de equipo van a cero.`, 'mute'])], false);
    dst = ip;
  }
  const vAt = a.indexOf('via');
  const via = vAt >= 0 ? a[vAt + 1] : undefined;
  const dAt = a.indexOf('dev');
  const dev = dAt >= 0 ? a[dAt + 1] : 'eth0';
  if (dev !== 'eth0') return one('ip', cmdArgs, [L([`Cannot find device "${dev}"`, 'err'])], false);
  const key = prefix === 0 ? 'default' : `${dst}/${prefix}`;
  const exists = h.routes.find((r) => rkey(r) === key);
  if (verb === 'del' || verb === 'delete') {
    const conn = table(h).find((r) => rkey(r) === key && r.proto === 'kernel');
    if (!exists && !conn) return one('ip', cmdArgs, [L(['RTNETLINK answers: No such process', 'err'])], false);
    if (exists) h.routes = h.routes.filter((r) => r !== exists);
    else return one('ip', cmdArgs, [L(['En el simulador la ruta conectada no se puede borrar: sale de la IP de eth0.', 'mute'])], false);
    G.S.nodes = [...G.S.nodes];
    gev.add('route-del');
    gev.add('route-del-' + key);
    if (prefix === 0) gev.add(`gw-${h.id}-none`);
    return one('ip', cmdArgs, []);
  }
  if (via !== undefined && !isIp(via)) return one('ip', cmdArgs, [L([`Error: inet address is expected rather than "${via}".`, 'err'])], false);
  const i = mainIf(h);
  if (via && (!i || !sameNet(via, i.ip, i.prefix))) return one('ip', cmdArgs, [L(['Error: Nexthop has invalid gateway.', 'err']), L([`${via} no está en la red de eth0 (${i ? netOf(i.ip, i.prefix) + '/' + i.prefix : 'sin IP'}): el router tiene que ser un vecino.`, 'mute'])], false);
  if (!via && prefix === 0) return one('ip', cmdArgs, [L(['Falta el gateway: sudo ip route add default via 192.168.10.1', 'err'])], false);
  if (verb === 'add' && exists) return one('ip', cmdArgs, [L(['RTNETLINK answers: File exists', 'err']), L([`Ya hay una ruta para ${key}. Usa replace para cambiarla.`, 'mute'])], false);
  const nr: GRoute = { dst, prefix, via, dev: 'eth0', proto: 'static' };
  h.routes = [...h.routes.filter((r) => rkey(r) !== key), nr];
  G.S.nodes = [...G.S.nodes];
  gev.add('route-add');
  gev.add('route-add-' + key + (via ? '-' + via : ''));
  if (prefix === 0) gev.add(`gw-${h.id}-${via}`);
  return one('ip', cmdArgs, []);
}

/** órdenes propias del laboratorio; las demás las resuelve el intérprete normal con termNet() */
export function termPre(lineIn: string): RunResult | null {
  const words = lineIn.trim().split(/\s+/).filter(Boolean);
  let [cmd, ...args] = words;
  if (!cmd) return null;
  let sudo = false;
  if (cmd === 'sudo') {
    sudo = true;
    [cmd, ...args] = args;
    if (!cmd) return null;
  }
  const h = termHost();
  if (!h) return null;
  const me = mainIf(h);

  if (cmd === 'help') {
    const H: [string, string][] = [
      ['ip route', 'la tabla de rutas: la red local y el gateway'],
      ['ip route get <ip>', '¿por dónde saldría un paquete a esa IP?'],
      ['route -n', 'la misma tabla, con máscaras (formato antiguo)'],
      ['sudo ip route add default via <ip>', 'pone el gateway'],
      ['sudo ip route del default', 'quita el gateway'],
      ['sudo ip route add <red>/<p> via <ip>', 'ruta a otra red por otro router'],
      ['ping -c 2 <ip>', '¿contesta? Mira el ttl= de la respuesta'],
      ['ping -c 1 -t 1 <ip>', 'el primer router te avisa con su IP'],
      ['traceroute <ip>', 'los routers del camino'],
      ['ip neigh', 'la caché ARP: ¿a qué MAC se mandó cada cosa?'],
      ['ip a', 'tu IP, tu máscara y tu MAC'],
      ['clear', 'limpia la pantalla'],
    ];
    return one('help', args, [L(['Órdenes de este laboratorio:', 'mute']), ...H.map(([c, d]) => L([c.padEnd(40), 'key'], [d, 'mute']))]);
  }

  if (cmd === 'route') {
    if (args[0] === 'print') return one('route', args, [L(['route: invalid option -- print', 'err']), L(['route print es de Windows. En Linux: ', 'mute'], ['ip route', 'key'], [' o ', 'mute'], ['route -n', 'key'])], false);
    gev.add('route-n');
    return one('route', args, routeN(h));
  }
  if (cmd === 'tracert') return one(cmd, args, [L(['tracert: orden no encontrada', 'err']), L(['tracert es de Windows. En Linux: ', 'mute'], ['traceroute ' + (args[0] ?? '<ip>'), 'key'])], false);

  if (cmd === 'ip' && /^(-\S+\s+)*(r|ro|route)\b/.test(args.join(' '))) {
    const a = args.filter((x) => !x.startsWith('-'));
    const sub = a[1] ?? 'show';
    if (['show', 'list', 'ls', 'sh'].includes(sub)) {
      gev.add('route-show');
      return one('ip', args, routeShow(h));
    }
    if (sub === 'get') {
      const ip = a[2];
      if (!ip || !isIp(ip)) return one('ip', args, [L(['Uso: ip route get <ip>', 'err'])], false);
      gev.add('route-get');
      gev.add('route-get-' + ip);
      if (!h.on || !me) return one('ip', args, [L(['RTNETLINK answers: Network is unreachable', 'err'])], false);
      if (ip === me.ip) return one('ip', args, [L(['local ', 'mute'], [ip, 'key'], ' dev lo src ' + me.ip + ' uid 1000'), L('    cache <local>')]);
      const r = lookup(h, ip);
      if (!r) {
        gev.add('route-get-none');
        return one('ip', args, [L(['RTNETLINK answers: Network is unreachable', 'err'])], false);
      }
      gev.add('route-get-' + (r.via ? 'via-' + r.via : 'direct'));
      return one('ip', args, [L([ip, 'key'], ...(r.via ? [' via ', [r.via, 'hl'] as [string, string]] : []), ` dev ${r.dev} src ${me.ip} uid 1000`), L('    cache')]);
    }
    if (['add', 'del', 'delete', 'replace', 'change'].includes(sub)) {
      if (!sudo) return one('ip', args, [L('RTNETLINK answers: ', PERM), L(['Cambiar la tabla de rutas necesita permisos: empieza con ', 'mute'], ['sudo', 'key'])], false);
      return routeChange(h, sub === 'change' ? 'replace' : sub, a.slice(2));
    }
    return one('ip', args, [L(['Command "' + sub + '" is unknown, try "ip route help".', 'err'])], false);
  }

  if (cmd === 'ip' && /^(-\S+\s+)*(n|neigh|neighbor|neighbour)\b/.test(args.join(' '))) {
    const sub = args.filter((x) => !x.startsWith('-'))[1] ?? 'show';
    if (sub === 'flush') {
      if (!sudo) return one('ip', args, [L('Failed to send flush request: ', PERM)], false);
      G.S.cache = { ...G.S.cache, [h.id]: {} };
      gev.add('flush');
      return one('ip', args, []);
    }
    gev.add('neigh');
    const C = G.S.cache[h.id] ?? {};
    const ks = Object.keys(C);
    if (ks.length) gev.add('neigh-full');
    return one('ip', args, ks.length ? ks.map((ip) => (C[ip] ? L([ip, 'key'], ' dev eth0 lladdr ', [C[ip], 'val'], ' ', ['REACHABLE', 'ok']) : L([ip, 'key'], ' dev eth0 ', ['FAILED', 'err']))) : [L(['(vacía: todavía no ha hablado con nadie)', 'mute'])]);
  }

  if (cmd === 'traceroute' || cmd === 'tracepath') {
    const target = args.find((x) => !x.startsWith('-'));
    if (!target) return one(cmd, args, [L(`Uso: ${cmd} <destino>`)], false);
    const ip = isIp(target) ? target : (G.S.nodes.find((x) => slug(x.name) === target.toLowerCase()) ? ipOf(G.S.nodes.find((x) => slug(x.name) === target.toLowerCase())) : WAN.find((w) => w.name === target)?.ip);
    if (!ip) return one(cmd, args, [L([`${target}: Name or service not known`, 'err'])], false, 300);
    const t = traceFlow(sceneOf(), h.id, ip);
    G.S.cache = t.cache;
    gev.add('traceroute');
    if (t.hops[0]?.ip) gev.add('trace-first-' + t.hops[0].ip);
    if (t.res === 'down' || t.res === 'no-route') return one(cmd, args, [L(['connect: Network is unreachable', 'err'])], false, 200);
    const gw = gwOf(h);
    const nm = (x: string) => (x === gw ? '_gateway' : slug(nameOfIp(x)) || x);
    const chunks: Chunk[] = [{ lines: [L(`traceroute to ${target} (${ip}), 30 hops max, 60 byte packets`)] }];
    if (t.res === 'unreach') {
      chunks.push({ wait: 3000, lines: [L(' 1  ', [`${me?.ip}`, 'key'], ' (' + me?.ip + ')  ', ['3006.2 ms !H', 'err'], '  3006.1 ms !H  3006.0 ms !H')] });
      return res(cmd, args, chunks, false);
    }
    for (const x of t.hops) {
      const n = String(x.n).padStart(2, ' ');
      if (!x.ip) chunks.push({ wait: 900, lines: [L(`${n}  `, ['* * *', 'mute'])] });
      else {
        const ms = (k: number) => (x.ms! * (0.92 + k * 0.06)).toFixed(3) + ' ms' + (x.mark ? ' ' + x.mark : '');
        chunks.push({ wait: 350, lines: [L(`${n}  `, [nm(x.ip), 'key'], ` (${x.ip})  `, [ms(0), x.mark ? 'err' : ''], `  ${ms(1)}  ${ms(2)}`)] });
      }
    }
    if (t.res !== 'ok' && !t.hops.at(-1)?.mark) chunks.push({ wait: 200, lines: [L(['(el simulador corta aquí: el traceroute real seguiría con * * * hasta el salto 30)', 'mute'])] });
    return res(cmd, args, chunks, t.res === 'ok');
  }

  if (cmd === 'ping') {
    const k = args.indexOf('-c');
    const n = k >= 0 ? Math.min(10, Math.max(1, parseInt(args[k + 1], 10) || 4)) : 4;
    const tk = args.indexOf('-t');
    const ttl = tk >= 0 ? parseInt(args[tk + 1], 10) : undefined;
    if (ttl != null && !(ttl >= 1 && ttl <= 255)) return one('ping', args, [L(['ping: invalid argument: ' + args[tk + 1] + ': out of range: 1 <= value <= 255', 'err'])], false);
    const skip = new Set([k + 1, tk + 1].filter((x) => x > 0));
    const target = args.find((x, i) => !x.startsWith('-') && !skip.has(i));
    if (!target) return one('ping', args, [L(['ping: usage error: Destination address required', 'err'])], false);
    const byName = G.S.nodes.find((x) => slug(x.name) === target.toLowerCase());
    const ip = isIp(target) ? target : byName ? ipOf(byName) : WAN.find((x) => x.name === target)?.ip;
    if (!ip) return one('ping', args, [L(['ping: ' + target + ': Name or service not known', 'err'])], false, 300);
    const o = pingFlow(sceneOf(), h.id, ip, { count: n, ttl });
    G.S.cache = o.cache;
    notePing(h.id, ip, o);
    G.legs = legRows(o);
    gev.add('term-ping');
    if (o.res === 'no-route' || o.res === 'down') return one('ping', args, [L(['ping: connect: Network is unreachable', 'err'])], false, 120);
    const shown = target !== ip ? `${target} (${ip})` : ip;
    const chunks: Chunk[] = [{ lines: [L('PING ', [target, 'key'], ` (${ip}) 56(84) bytes of data.`)] }];
    const MSG: Partial<Record<GRes, [string, string]>> = { unreach: ['Destination Host Unreachable', 'err'], 'host-unreach': ['Destination Host Unreachable', 'err'], 'net-unreach': ['Destination Net Unreachable', 'err'], ttl: ['Time to live exceeded', 'warn'] };
    for (const e of o.echoes) {
      if (e.ok) chunks.push({ wait: 600, lines: [L('64 bytes from ', [shown, 'val'], `: icmp_seq=${e.seq} `, [`ttl=${e.ttl}`, 'hl'], ' time=', [`${e.ms} ms`, 'ok'])] });
      else if (MSG[e.res]) chunks.push({ wait: e.res === 'unreach' && e.seq === 1 ? 2400 : 600, lines: [L(`From ${e.from}${e.res !== 'unreach' && nameOfIp(e.from!) ? ` (${nameOfIp(e.from!)})` : ''} icmp_seq=${e.seq} `, MSG[e.res]!)] });
      else chunks.push({ wait: 1000, lines: [] });
    }
    const got = o.echoes.filter((e) => e.ok).length;
    const errs = o.echoes.filter((e) => MSG[e.res]).length;
    const loss = Math.round(((n - got) / n) * 100);
    const st: Line[] = [L(''), L([`--- ${target} ping statistics ---`, 'mute']), L(`${n} packets transmitted, ${got} received, ${errs ? `+${errs} errors, ` : ''}`, [`${loss}% packet loss`, loss ? 'err' : 'ok'], `, time ${(n - 1) * 1001 + 3}ms`)];
    if (got) {
      const ts = o.echoes.filter((e) => e.ok).map((e) => e.ms!);
      const av = ts.reduce((x, y) => x + y, 0) / got;
      st.push(L(`rtt min/avg/max/mdev = ${Math.min(...ts).toFixed(3)}/${av.toFixed(3)}/${Math.max(...ts).toFixed(3)}/0.112 ms`));
    }
    chunks.push({ wait: 300, lines: st });
    return res('ping', args, chunks, got > 0);
  }
  return null;
}

/** después de cada orden del intérprete normal */
export function termRan(r: RunResult) {
  if (!r.cmd) return;
  gev.add('cmd-' + r.cmd);
  if (r.cmd === 'ip' && /^(-\S+\s+)*(a|addr|address)\b/.test(r.args.join(' '))) gev.add('ip-a');
}
export { TTL0, gwOf, mainIf, table, lookup, usable, routeLine, rkey, isDefault, maskStr };
