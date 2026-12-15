// Estado del laboratorio de ARP y ping (módulo 6): la red del aula, la captura del switch y el terminal.
import { SvelteSet } from 'svelte/reactivity';
import { SimNet, isIp, sameNet, type NetSpec } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { pingFlow, arpingFlow, learn, stateOf, sharedMacs, TTL0, type AHost, type AScene, type Caches, type Frame, type Hop, type Kind, type Mark, type NEntry, type Os, type PingRes, type Say, type WanHost } from '../../engine/arp';

export type Drill = { k: 'os'; ids: string[] } | { k: 'why'; ids: string[] } | null;
export interface ArpS {
  v: 1;
  hosts: AHost[];
  cache: Caches;
  internet: boolean;
  /** qué se puede cambiar en la ficha */
  edit: 'none' | 'ip' | 'all';
  /** equipo cuyo terminal se ve */
  term: string;
  drill: Drill;
  ans: Record<string, string | null>;
  /** no enseñar en el mapa ni en la ficha si un equipo está apagado o con firewall (para los retos) */
  hide?: boolean;
}
export interface Cap extends Frame {
  n: number;
  /** segundos desde que empezó la captura */
  t: number;
}
export interface PingLog {
  id: number;
  src: string;
  dst: string;
  res: PingRes;
  ttl?: number;
  arp: boolean;
  dup: boolean;
  mitm: boolean;
}

export const SW = { x: 500, y: 320 };
export const INET = { x: 850, y: 92 };
export const SLOTS: [number, number][] = [
  [160, 235],
  [840, 235],
  [160, 420],
  [840, 420],
  [365, 510],
  [635, 510],
];
export const HOPS: Hop[] = [
  { ip: '10.20.0.1', name: 'cpe.isp.example' },
  { ip: '172.16.4.9' },
  { ip: '203.0.113.1', name: 'core1.isp.example' },
];
export const WAN: WanHost[] = [{ ip: '203.0.113.10', name: 'web.example.com', os: 'linux' }];

export function blank(): ArpS {
  return { v: 1, hosts: [], cache: {}, internet: false, edit: 'none', term: '', drill: null, ans: {} };
}

const OUI: Record<string, string> = { pc: '3c:52:82', server: 'b8:27:eb', printer: '00:1b:a9', router: 'c4:ad:34', evil: '08:00:27' };
type HT = [Kind, string, string, Partial<AHost>?];
/** escenario: equipos [tipo, nombre, IP, extras]. Si hay router, va arriba con salida a Internet. */
export function scene(hosts: HT[], o: Partial<ArpS> = {}): ArpS {
  let k = 0;
  const hs: AHost[] = hosts.map(([kind, name, ip, x = {}], i) => {
    const [px, py] = kind === 'router' ? [500, 130] : SLOTS[k++ % SLOTS.length];
    const oui = x.spoof ? OUI.evil : OUI[kind];
    const os: Os = kind === 'router' || kind === 'printer' ? 'net' : 'linux';
    return {
      id: name.toLowerCase().replace(/\s+/g, '-'),
      name,
      kind,
      ip,
      prefix: 24,
      gw: '',
      mac: `${oui}:${(0x1a + i * 17).toString(16).padStart(2, '0')}:${(0x30 + i * 29).toString(16).slice(-2).padStart(2, '0')}:${(0x07 + i * 41).toString(16).slice(-2).padStart(2, '0')}`,
      os,
      on: true,
      icmp: true,
      x: px,
      y: py,
      ...x,
    };
  });
  const r = hs.find((h) => h.kind === 'router');
  if (r) for (const h of hs) if (h !== r && !h.gw && sameNet(h.ip || '0.0.0.0', r.ip, r.prefix)) h.gw = r.ip;
  const S: ArpS = { ...blank(), hosts: hs, internet: !!r, term: hs.find((h) => h.kind !== 'router')?.id ?? '', ...o };
  return S;
}

export const A = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  /** equipo cuya caché se ve arriba del mapa */
  src: '',
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  /** entrada de caché recién aprendida (se resalta) */
  fresh: '' as string,
  hist: [] as PingLog[],
  frames: [] as Cap[],
  fsel: null as number | null,
  fld: null as string | null,
  filter: 'all' as 'all' | 'arp' | 'icmp',
  drillRes: null as Record<string, boolean> | null,
  /** reloj para que las entradas REACHABLE pasen a STALE */
  now: Date.now(),
});
export const aev = new SvelteSet<string>();

export const host = (id: string) => A.S.hosts.find((h) => h.id === id);
export const byIp = (ip: string) => A.S.hosts.find((h) => h.ip === ip);
export const endHosts = () => A.S.hosts.filter((h) => h.kind !== 'router');
export const router = () => A.S.hosts.find((h) => h.kind === 'router');
export const sceneOf = (): AScene => ({ hosts: A.S.hosts, cache: A.S.cache, internet: A.S.internet, hops: HOPS, wan: WAN });
export const cacheOf = (id: string): NEntry[] => A.S.cache[id] ?? [];
export const nameOfIp = (ip: string) => byIp(ip)?.name ?? WAN.find((w) => w.ip === ip)?.name ?? HOPS.find((h) => h.ip === ip)?.name ?? '';
/** nombre del equipo que tiene esa MAC (o del que la suplanta) */
export const nameOfMac = (mac: string) => A.S.hosts.find((h) => h.mac === mac)?.name ?? '';

// ---------- captura ----------
// reloj lógico: dentro de un ping las tramas van separadas por microsegundos y cada icmp_seq, por un segundo
let lastReal = 0;
let fresh = true;
/** el próximo trozo de captura es de un ping nuevo (deja el hueco de tiempo real) */
export const newPing = () => (fresh = true);
export function capture(fs: Frame[]) {
  if (!fs.length) return;
  const real = performance.now();
  const prev = A.frames[A.frames.length - 1];
  let n = prev?.n ?? 0;
  let t = prev ? prev.t + (A.busy && !fresh ? 0.000231 : Math.max(0.5, (real - lastReal) / 1000)) : 0;
  lastReal = real;
  fresh = false;
  const add: Cap[] = fs.map((f, i) => {
    if (i) t += f.icmp?.type === 8 && f.icmp.seq > 1 ? 1.000412 : 0.000187 + (i % 3) * 0.000041;
    return { ...JSON.parse(JSON.stringify(f)), n: ++n, t: +t.toFixed(6) };
  });
  A.frames = [...A.frames, ...add].slice(-300);
  aev.add('cap');
  if (fs.some((f) => f.arp?.op === 1)) aev.add('cap-arp-req');
  if (fs.some((f) => f.arp?.op === 2)) aev.add('cap-arp-rep');
  if (fs.some((f) => f.icmp?.type === 8)) aev.add('cap-echo');
  if (fs.some((f) => f.icmp?.type === 0)) aev.add('cap-reply');
  if (fs.some((f) => f.icmp?.type === 11)) aev.add('cap-ttl');
}
export function clearCapture() {
  A.frames = [];
  A.fsel = null;
  A.fld = null;
  aev.add('cap-clear');
}

// ---------- caché ----------
export function flush(id: string, ev = true) {
  A.S.cache = { ...A.S.cache, [id]: cacheOf(id).filter((e) => e.st === 'PERMANENT') };
  if (ev) {
    aev.add('flush');
    aev.add('flush-' + id);
  }
}
export function applyLearn(who: string, e: NEntry) {
  const C: Caches = JSON.parse(JSON.stringify(A.S.cache));
  learn(C, who, e.ip, e.mac, e.st, e.t);
  A.S.cache = C;
  if (who === A.src) A.fresh = e.ip;
}
/** apunta en los eventos lo que pasó en un ping (lo usan lecciones y retos) */
export function notePing(srcId: string, dst: string, o: ReturnType<typeof pingFlow>, ttl?: number) {
  aev.add('ping');
  aev.add('ping-' + o.res);
  aev.add(`ping-${srcId}-${o.res}`);
  const to = byIp(dst);
  if (to) aev.add(`ping-to-${to.id}-${o.res}`);
  if (o.frames.some((f) => f.arp?.op === 1 && f.src === host(srcId)?.mac)) aev.add('arp-asked');
  else if (o.res === 'ok') aev.add('arp-hit');
  if (o.dup) aev.add('dup-seen');
  if (o.mitm) aev.add('mitm-' + o.mitm);
  const e = o.echoes.find((x) => x.ok);
  if (e?.ttl != null) aev.add('ttl-' + e.ttl);
  if (o.remote) aev.add('remote-' + o.res);
  for (const x of o.echoes) if (x.why === 'ttl' && x.from) aev.add('tx-' + x.from);
  if (ttl != null && o.res === 'ok' && o.remote && ttl === HOPS.length + 2) aev.add('ttl-min');
}

// ---------- ejercicios ----------
export const WHY = { off: 'Apagado o sin cable', fw: 'Firewall: no contesta', ok: 'Contesta' } as const;
export const whyOf = (h: AHost) => (!h.on ? 'off' : !h.icmp ? 'fw' : 'ok');
export const OS_ANS: Record<Os, string> = { linux: '64', windows: '128', net: '255' };
export function checkDrill() {
  const d = A.S.drill;
  if (!d) return;
  if (d.k === 'os') A.drillRes = Object.fromEntries(d.ids.map((id) => [id, A.S.ans['os-' + id] === OS_ANS[host(id)!.os]]));
  else A.drillRes = Object.fromEntries(d.ids.map((id) => [id, A.S.ans['why-' + id] === whyOf(host(id)!)]));
  aev.add(d.k + '-try');
  if (Object.values(A.drillRes).every(Boolean)) aev.add(d.k + '-ok');
}

// ---------- terminal ----------
const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const termHost = () => host(A.S.term) ?? endHosts()[0];

export function termNet(): SimNet {
  const h = termHost();
  const r = router();
  const spec: NetSpec = {
    hostname: (h?.name ?? 'pc').toLowerCase().replace(/\s+/g, '-'),
    user: 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: h?.mac ?? '52:54:00:00:00:01', ip: h?.ip || undefined, prefix: h?.ip ? h.prefix : undefined, up: !!h?.on, carrier: !!h?.on, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true },
    gw: h?.gw || undefined,
    dns: [],
    lan: A.S.hosts.filter((x) => x.id !== h?.id).map((x) => ({ ip: x.ip, name: x.name.toLowerCase(), mac: x.mac, up: x.on, noIcmp: !x.icmp })),
    internet: A.S.internet && !!r?.on,
    wan: WAN.map((w) => ({ ip: w.ip, name: w.name, up: true })),
    zone: {},
    hops: HOPS.map((x) => ({ ip: x.ip, name: x.name, ms: 4 + HOPS.indexOf(x) * 6 })),
    hosts: Object.fromEntries([...A.S.hosts.filter((x) => isIp(x.ip) && x.id !== h?.id).map((x) => [x.name.toLowerCase().replace(/\s+/g, '-'), x.ip]), ...WAN.map((w) => [w.name, w.ip])]),
  };
  return new SimNet(spec);
}

const NST: Record<string, string> = { REACHABLE: 'ok', STALE: 'warn', FAILED: 'err', PERMANENT: 'key' };
function neighLines(id: string): Line[] {
  return cacheOf(id).map((e) => {
    const st = stateOf(e, Date.now());
    return st === 'FAILED' ? L([e.ip, 'key'], ' dev eth0 ', ['FAILED', 'err']) : L([e.ip, 'key'], ' dev eth0 lladdr ', [e.mac, 'val'], ' ', [st, NST[st]]);
  });
}
function arpTable(id: string): Line[] {
  const rows = cacheOf(id);
  if (!rows.length) return [];
  const pad = (s: string, n: number) => s.padEnd(n);
  return [
    L(['Address                  HWtype  HWaddress           Flags Mask            Iface', 'mute']),
    ...rows.map((e) =>
      e.st === 'FAILED'
        ? L([pad(e.ip, 25), 'key'], pad('', 8), [pad('(incomplete)', 20), 'err'], pad('', 22), 'eth0')
        : L([pad(e.ip, 25), 'key'], pad('ether', 8), [pad(e.mac, 20), 'val'], pad(e.st === 'PERMANENT' ? 'CM' : 'C', 22), 'eth0'),
    ),
  ];
}
const PERM = ['Operation not permitted', 'err'] as [string, string];
const isMac = (m: string) => /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(m);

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
  const a = args.join(' ');

  if (cmd === 'help') {
    const H: [string, string][] = [
      ['ping -c 4 <ip>', '¿contesta ese equipo? Muestra el TTL de cada respuesta'],
      ['ping -c 1 -t <n> <ip>', 'ping con TTL n: el router donde llega a 0 te avisa'],
      ['ip neigh', 'la caché ARP: IP, MAC y estado de cada vecino'],
      ['arp -n', 'lo mismo, con el formato antiguo'],
      ['sudo ip neigh flush all', 'vacía la caché ARP'],
      ['sudo ip neigh replace <ip> lladdr <mac> dev eth0', 'entrada ARP fija (PERMANENT)'],
      ['sudo arping -c 3 <ip>', 'pregunta por ARP quién tiene esa IP'],
      ['sudo arping -D -c 2 <ip>', '¿alguien más usa esa IP?'],
      ['traceroute <ip>', 'los routers del camino'],
      ['ip a · ip route', 'tu IP, tu MAC y tu gateway'],
      ['clear', 'limpia la pantalla'],
    ];
    return one('help', args, [L(['Órdenes de este laboratorio:', 'mute']), ...H.map(([c, d]) => L([c.padEnd(48), 'key'], [d, 'mute']))]);
  }

  if (cmd === 'arp') {
    if (args.some((x) => x === '-d')) {
      if (!sudo) return one('arp', args, [L(['SIOCDARP(dontpub): ', 'err'], PERM)], false);
      const ip = args[args.indexOf('-d') + 1];
      A.S.cache = { ...A.S.cache, [h.id]: cacheOf(h.id).filter((e) => e.ip !== ip) };
      aev.add('neigh-del');
      return one('arp', args, []);
    }
    aev.add('neigh-show');
    aev.add('arp-n');
    if (cacheOf(h.id).length) aev.add('neigh-show-full');
    const t = arpTable(h.id);
    return one('arp', args, t.length ? t : [L(['(la caché ARP está vacía)', 'mute'])]);
  }

  if (cmd === 'ip' && /^(-\S+\s+)*(n|neigh|neighbor|neighbour)\b/.test(a)) {
    const sub = args.filter((x) => !x.startsWith('-'))[1] ?? 'show';
    if (['show', 'list', 'ls', 'sh'].includes(sub)) {
      aev.add('neigh-show');
      if (cacheOf(h.id).length) aev.add('neigh-show-full');
      return one('ip', args, neighLines(h.id));
    }
    if (sub === 'flush') {
      if (!sudo) return one('ip', args, [L('Failed to send flush request: ', PERM)], false);
      flush(h.id);
      return one('ip', args, []);
    }
    if (['del', 'delete'].includes(sub)) {
      if (!sudo) return one('ip', args, [L('RTNETLINK answers: ', PERM)], false);
      const ip = args.find(isIp);
      if (!ip || !cacheOf(h.id).some((e) => e.ip === ip)) return one('ip', args, [L(['RTNETLINK answers: No such file or directory', 'err'])], false);
      A.S.cache = { ...A.S.cache, [h.id]: cacheOf(h.id).filter((e) => e.ip !== ip) };
      aev.add('neigh-del');
      return one('ip', args, []);
    }
    if (['add', 'replace', 'change'].includes(sub)) {
      if (!sudo) return one('ip', args, [L('RTNETLINK answers: ', PERM)], false);
      const ip = args.find(isIp);
      const k = args.indexOf('lladdr');
      const mac = k >= 0 ? (args[k + 1] ?? '').toLowerCase() : '';
      if (!ip || !isMac(mac)) return one('ip', args, [L(['Uso: sudo ip neigh replace <ip> lladdr <mac> dev eth0', 'err'])], false);
      if (sub === 'add' && cacheOf(h.id).some((e) => e.ip === ip)) return one('ip', args, [L(['RTNETLINK answers: File exists', 'err']), L(['Usa replace para cambiar una entrada que ya existe.', 'mute'])], false);
      const nud = args[args.indexOf('nud') + 1];
      const st = args.includes('nud') && nud !== 'permanent' ? (nud === 'stale' ? 'STALE' : 'REACHABLE') : 'PERMANENT';
      const C: Caches = JSON.parse(JSON.stringify(A.S.cache));
      C[h.id] = (C[h.id] ?? []).filter((e) => e.ip !== ip);
      learn(C, h.id, ip, mac, st, Date.now());
      A.S.cache = C;
      aev.add('neigh-set');
      if (st === 'PERMANENT') aev.add('neigh-perm-' + ip);
      return one('ip', args, []);
    }
    return one('ip', args, [L(['Command "' + sub + '" is unknown, try "ip neigh help".', 'err'])], false);
  }

  if (cmd === 'arping') {
    const n = Math.min(10, Math.max(1, parseInt(args[args.indexOf('-c') + 1], 10) || 3));
    const dad = args.includes('-D');
    const ip = args.find(isIp);
    if (!ip) return one('arping', args, [L(['Uso: sudo arping -c 3 <ip>', 'err'])], false);
    if (!sudo) return one('arping', args, [L(['arping: socket: ', 'err'], PERM), L(['arping manda tramas a mano: hace falta sudo.', 'mute'])], false);
    if (!h.on || !h.ip) return one('arping', args, [L(['arping: Interface "eth0" is down', 'err'])], false);
    if (!dad && !sameNet(ip, h.ip, h.prefix)) return one('arping', args, [L(['ARP solo funciona dentro de tu red: ' + ip + ' no está en ella.', 'err'])], false);
    const o = arpingFlow(sceneOf(), h.id, ip, n, dad);
    capture(o.frames);
    aev.add('arping');
    const macs = new Set(o.replies.map((r) => r.mac));
    if (macs.size > 1) aev.add('arping-dup');
    if (dad) aev.add('arping-dad');
    const chunks: Chunk[] = [{ lines: [L(`ARPING ${ip} from ${dad ? '0.0.0.0' : h.ip} eth0`)] }];
    for (let k = 1; k <= n; k++) {
      const rs = o.replies.filter((r) => r.probe === k);
      chunks.push({ wait: 700, lines: rs.map((r, j) => L(`Unicast reply from ${ip} [`, [r.mac.toUpperCase(), macs.size > 1 ? 'warn' : 'val'], `]  ${(0.6 + j * 0.31 + k * 0.07).toFixed(3)}ms`)) });
    }
    const got = o.replies.length;
    chunks.push({ wait: 200, lines: [L(`Sent ${n} probes (${n} broadcast(s))`), L(`Received ${got} response(s)`, macs.size > 1 ? ` (${macs.size} MAC distintas)` : '')] });
    return res('arping', args, chunks, dad ? got === 0 : got > 0);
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
    const byName = A.S.hosts.find((x) => x.name.toLowerCase().replace(/\s+/g, '-') === target.toLowerCase()) ?? null;
    const w = WAN.find((x) => x.name === target);
    const ip = isIp(target) ? target : (byName?.ip ?? w?.ip);
    if (!ip) return one('ping', args, [L(['ping: ' + target + ': Name or service not known', 'err'])], false, 300);
    if (!h.on) return one('ping', args, [L(['ping: connect: Network is unreachable', 'err'])], false);
    const o = pingFlow(sceneOf(), h.id, ip, { count: n, ttl });
    A.S.cache = o.cache;
    capture(o.frames);
    notePing(h.id, ip, o, ttl);
    aev.add('term-ping');
    if (o.res === 'no-route' || o.res === 'down') return one('ping', args, [L(['ping: connect: Network is unreachable', 'err'])], false, 120);
    const shown = target !== ip ? `${target} (${ip})` : ip;
    const chunks: Chunk[] = [{ lines: [L('PING ', [target, 'key'], ` (${ip}) 56(84) bytes of data.`)] }];
    for (const e of o.echoes) {
      if (e.ok) chunks.push({ wait: 600, lines: [L('64 bytes from ', [shown, 'val'], `: icmp_seq=${e.seq} `, [`ttl=${e.ttl}`, 'hl'], ' time=', [`${e.ms} ms`, 'ok'])] });
      else if (e.why === 'unreach') chunks.push({ wait: e.seq === 1 ? 2400 : 600, lines: [L(`From ${e.from} icmp_seq=${e.seq} `, ['Destination Host Unreachable', 'err'])] });
      else if (e.why === 'ttl') chunks.push({ wait: 500, lines: [L(`From ${e.from}${nameOfIp(e.from!) ? ` (${nameOfIp(e.from!)})` : ''} icmp_seq=${e.seq} `, ['Time to live exceeded', 'warn'])] });
      else chunks.push({ wait: 1000, lines: [] });
    }
    const got = o.echoes.filter((e) => e.ok).length;
    const errs = o.echoes.filter((e) => e.why === 'unreach' || e.why === 'ttl').length;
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

/** después de cada orden del intérprete normal: copia al equipo lo que haya cambiado */
export function termRan(r: RunResult) {
  if (!r.cmd) return;
  aev.add('cmd-' + r.cmd);
  if (r.cmd === 'ip' && /^(-\S+\s+)*(a|addr|address)\b/.test(r.args.join(' '))) aev.add('ip-a');
  if (r.cmd === 'traceroute' && r.ok) aev.add('traceroute');
}

/** posición de un punto del dibujo */
export function pos(id: string) {
  if (id === 'sw') return SW;
  if (id === 'inet') return INET;
  const h = host(id);
  return h ? { x: h.x, y: h.y } : SW;
}
export { TTL0, sharedMacs };
