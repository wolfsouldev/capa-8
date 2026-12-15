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
