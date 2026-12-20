// Motor de Spanning Tree (módulo 14): elección de la raíz, papeles de los puertos, bucles y tormentas,
// y la convergencia en el tiempo (STP clásico con sus 30 o 50 s, RSTP en un segundo).
// TS puro (sin Svelte) para poder probarlo con Vitest.

export type Mode = 'off' | 'stp' | 'rstp';
export type Speed = 10 | 100 | 1000 | 10000;
/** costes «cortos» del 802.1D, los que enseña todo el mundo (y usa Cisco por defecto) */
export const COST: Record<Speed, number> = { 10: 100, 100: 19, 1000: 4, 10000: 2 };
export const SPEED_TXT: Record<Speed, string> = { 10: '10 Mb/s', 100: '100 Mb/s', 1000: '1 Gb/s', 10000: '10 Gb/s' };
/** temporizadores del 802.1D (segundos) */
export const HELLO = 2,
  MAX_AGE = 20,
  FWD_DELAY = 15;
export const DEF_PRIO = 32768;

export interface SPort {
  n: number;
  /** coste manual (spanning-tree cost); si no, el de la velocidad */
  cost?: number;
  /** prioridad del puerto (0 a 240, de 16 en 16) */
  prio: number;
  /** PortFast: puerto de borde, para un equipo */
  edge: boolean;
  /** BPDU Guard */
  guard: boolean;
  shut: boolean;
  /** err-disabled (lo apagó el BPDU Guard) */
  err: boolean;
}
export interface SSw {
  id: string;
  name: string;
  mac: string;
  prio: number;
  /** sw: gestionable, con STP. mini: switch doméstico sin gestión (no habla STP, pero deja pasar las BPDU) */
  kind: 'sw' | 'mini';
  x: number;
  y: number;
  ports: SPort[];
}
export interface SHost {
  id: string;
  name: string;
  kind: 'pc' | 'server' | 'printer' | 'laptop';
  mac: string;
  ip: string;
  x: number;
  y: number;
}
export interface End {
  dev: string;
  port: number;
}
export interface SLink {
  id: string;
  a: End;
  b: End;
  speed: Speed;
  /** cable desenchufado o cortado */
  down?: boolean;
}
export interface StpNet {
  mode: Mode;
  sw: SSw[];
  hosts: SHost[];
  links: SLink[];
}

export type Role = 'root' | 'desig' | 'alt' | 'backup' | 'off' | 'none';
/** forwarding, blocking (discarding en RSTP), listening, learning, disabled */
export type PState = 'fwd' | 'blk' | 'lis' | 'lrn' | 'dis';
export type States = Record<string, PState>;
export interface Bpdu {
  root: string;
  rootId: string;
  cost: number;
  sender: string;
  senderId: string;
  port: string;
}
export interface PInfo {
  key: string;
  dev: string;
  n: number;
  link?: string;
  seg?: number;
  role: Role;
  state: PState;
  cost: number;
  pid: string;
  /** PortFast en marcha (configurado y sin BPDU de nadie) */
  edge: boolean;
  /** al otro lado hay un switch con STP (enlace punto a punto) */
  p2p: boolean;
  peer?: End;
  recv?: Bpdu;
  send?: Bpdu;
}
export interface BInfo {
  id: string;
  bid: string;
  root: string;
  rootId: string;
  cost: number;
  rp: number | null;
  isRoot: boolean;
}
export interface Topo {
  mode: Mode;
  br: Record<string, BInfo>;
  ports: Record<string, PInfo>;
  roots: string[];
  /** puertos con BPDU Guard que reciben una BPDU: se apagan (err-disabled) */
  guard: string[];
}

// ---------- utilidades ----------
export const pk = (dev: string, n: number) => `${dev}:${n}`;
export const swOf = (N: StpNet, id: string) => N.sw.find((s) => s.id === id);
export const hostOf = (N: StpNet, id: string) => N.hosts.find((h) => h.id === id);
export const isSw = (N: StpNet, id: string) => N.sw.some((s) => s.id === id && s.kind === 'sw');
export const portOf = (N: StpNet, dev: string, n: number) => swOf(N, dev)?.ports.find((p) => p.n === n);
export const linkAt = (N: StpNet, dev: string, n: number) => N.links.find((l) => (l.a.dev === dev && l.a.port === n) || (l.b.dev === dev && l.b.port === n));
export const linksOf = (N: StpNet, dev: string) => N.links.filter((l) => l.a.dev === dev || l.b.dev === dev);
export const far = (l: SLink, dev: string): End => (l.a.dev === dev ? l.b : l.a);
export const near = (l: SLink, dev: string): End => (l.a.dev === dev ? l.a : l.b);
export const nameOfDev = (N: StpNet, id: string) => swOf(N, id)?.name ?? hostOf(N, id)?.name ?? id;
const hex = (mac: string) => mac.toLowerCase().replace(/[^0-9a-f]/g, '');
/** MAC al estilo Cisco: 000c.8512.7f00 */
export const macDots = (mac: string) => hex(mac).replace(/(.{4})(?=.)/g, '$1.');
export const bidTxt = (s: SSw) => `${s.prio}.${macDots(s.mac)}`;
export const ifName = (n: number) => `Gi0/${n}`;
export const costOf = (N: StpNet, dev: string, n: number) => {
  const p = portOf(N, dev, n);
  const l = linkAt(N, dev, n);
  return p?.cost ?? COST[l?.speed ?? 1000];
};
const pidTxt = (p: SPort) => `${p.prio}.${p.n}`;
type K = (number | string)[];
const cmp = (a: K, b: K) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    if (a[i] === undefined) return -1;
    if (b[i] === undefined) return 1;
    return a[i] < b[i] ? -1 : 1;
  }
  return 0;
};
const bidK = (s: SSw): K => [s.prio, hex(s.mac)];
/** ¿gana la BID de a frente a la de b? (menor = mejor) */
export const bidLess = (a: SSw, b: SSw) => cmp(bidK(a), bidK(b)) < 0;
export const portUp = (p: SPort | undefined) => !!p && !p.shut && !p.err;
/** el cable lleva luz: enchufado y con los dos puertos encendidos */
export function linkLive(N: StpNet, l: SLink) {
  if (l.down) return false;
  for (const e of [l.a, l.b]) {
    const s = swOf(N, e.dev);
    if (s?.kind === 'sw' && !portUp(s.ports.find((p) => p.n === e.port))) return false;
  }
  return true;
}

// ---------- segmentos: un cable, o todo lo que cuelga de un switch doméstico ----------
export interface Seg {
  id: number;
  links: string[];
  /** puertos de switches con STP */
  br: End[];
  hosts: string[];
  minis: string[];
}
export function segments(N: StpNet): Seg[] {
  const live = N.links.filter((l) => linkLive(N, l));
  const par = live.map((_, i) => i);
  const find = (i: number): number => (par[i] === i ? i : (par[i] = find(par[i])));
  const mini = new Set(N.sw.filter((s) => s.kind === 'mini').map((s) => s.id));
  const byMini: Record<string, number> = {};
  live.forEach((l, i) => {
    for (const e of [l.a, l.b]) {
      if (!mini.has(e.dev)) continue;
      if (byMini[e.dev] == null) byMini[e.dev] = i;
      else par[find(i)] = find(byMini[e.dev]);
    }
  });
  const out: Record<number, Seg> = {};
  live.forEach((l, i) => {
    const r = find(i);
    const s = (out[r] ??= { id: Object.keys(out).length, links: [], br: [], hosts: [], minis: [] });
    s.links.push(l.id);
    for (const e of [l.a, l.b]) {
      if (mini.has(e.dev)) {
        if (!s.minis.includes(e.dev)) s.minis.push(e.dev);
      } else if (isSw(N, e.dev)) s.br.push(e);
      else if (!s.hosts.includes(e.dev)) s.hosts.push(e.dev);
    }
  });
  return Object.values(out);
}

// ---------- el árbol ----------
export function stp(N: StpNet): Topo {
  const segs = segments(N);
  const segOfPort: Record<string, Seg> = {};
  for (const s of segs) for (const e of s.br) segOfPort[pk(e.dev, e.port)] = s;
  const bridges = N.sw.filter((s) => s.kind === 'sw');
  const br: Record<string, BInfo> = {};
  const ports: Record<string, PInfo> = {};
  for (const s of bridges) {
    br[s.id] = { id: s.id, bid: bidTxt(s), root: bidTxt(s), rootId: s.id, cost: 0, rp: null, isRoot: N.mode !== 'off' };
    for (const p of s.ports) {
      const key = pk(s.id, p.n);
      const l = linkAt(N, s.id, p.n);
      const sg = segOfPort[key];
      const p2p = !!sg && sg.br.length === 2 && sg.minis.length === 0 && sg.br.every((e) => e.dev !== s.id || e.port === p.n);
      ports[key] = {
        key, dev: s.id, n: p.n, link: l?.id, seg: sg?.id,
        role: 'off', state: 'dis', cost: costOf(N, s.id, p.n), pid: pidTxt(p),
        edge: p.edge && !!sg && sg.br.length === 1, p2p, peer: l ? far(l, s.id) : undefined,
      };
    }
  }
  const topo: Topo = { mode: N.mode, br, ports, roots: [], guard: [] };
  if (N.mode === 'off') {
    for (const k in ports) if (ports[k].seg != null) Object.assign(ports[k], { role: 'none', state: 'fwd' });
    return topo;
  }
  // componentes de switches unidos por segmentos
  const segsOf = (id: string) => segs.filter((s) => s.br.some((e) => e.dev === id));
  const seen = new Set<string>();
  for (const b of bridges) {
    if (seen.has(b.id)) continue;
    const comp: SSw[] = [];
    const q = [b.id];
    seen.add(b.id);
    while (q.length) {
      const id = q.shift()!;
      comp.push(swOf(N, id)!);
      for (const s of segsOf(id)) for (const e of s.br) if (!seen.has(e.dev)) seen.add(e.dev), q.push(e.dev);
    }
    const root = comp.reduce((m, s) => (bidLess(s, m) ? s : m));
    topo.roots.push(root.id);
    // coste a la raíz (cada switch suma el coste del puerto por el que recibe)
    const dist: Record<string, number> = { [root.id]: 0 };
    let changed = true;
    while (changed) {
      changed = false;
      for (const s of comp.flatMap((c) => segsOf(c.id))) {
        for (const tx of s.br) {
          if (dist[tx.dev] == null) continue;
          for (const rx of s.br) {
            if (rx.dev === tx.dev) continue;
            const c = dist[tx.dev] + ports[pk(rx.dev, rx.port)].cost;
            if (dist[rx.dev] == null || c < dist[rx.dev]) (dist[rx.dev] = c), (changed = true);
          }
        }
      }
    }
    const segK = (e: End): K => [dist[e.dev], ...bidK(swOf(N, e.dev)!), ...pidK(N, e)];
    // puerto designado de cada segmento
    const desig: Record<number, End> = {};
    for (const s of new Set(comp.flatMap((c) => segsOf(c.id)))) desig[s.id] = s.br.reduce((m, e) => (cmp(segK(e), segK(m)) < 0 ? e : m));
    // puerto raíz de cada switch
    for (const s of comp) {
      const bi = br[s.id];
      Object.assign(bi, { root: bidTxt(root), rootId: root.id, cost: dist[s.id], isRoot: s.id === root.id });
      if (s.id === root.id) continue;
      let best: { k: K; n: number } | null = null;
      for (const p of s.ports) {
        const sg = segOfPort[pk(s.id, p.n)];
        if (!sg) continue;
        const d = desig[sg.id];
        if (d.dev === s.id) continue;
        const k: K = [dist[d.dev] + ports[pk(s.id, p.n)].cost, ...bidK(swOf(N, d.dev)!), ...pidK(N, d), p.prio, p.n];
        if (!best || cmp(k, best.k) < 0) best = { k, n: p.n };
      }
      bi.rp = best?.n ?? null;
    }
    // papeles y BPDU
    for (const s of comp) {
      for (const p of s.ports) {
        const key = pk(s.id, p.n);
        const sg = segOfPort[key];
        if (!sg) continue;
        const d = desig[sg.id];
        const pi = ports[key];
        const sendOf = (e: End): Bpdu => ({ root: bidTxt(root), rootId: root.id, cost: dist[e.dev], sender: bidTxt(swOf(N, e.dev)!), senderId: e.dev, port: pidTxt(portOf(N, e.dev, e.port)!) });
        if (d.dev === s.id && d.port === p.n) {
          pi.role = 'desig';
          pi.send = sendOf(d);
        } else {
          pi.recv = sendOf(d);
          pi.role = br[s.id].rp === p.n ? 'root' : d.dev === s.id ? 'backup' : 'alt';
        }
        pi.state = pi.role === 'desig' || pi.role === 'root' ? 'fwd' : 'blk';
        if (p.guard && sg.br.length > 1) topo.guard.push(key);
      }
    }
  }
  return topo;
}
const pidK = (N: StpNet, e: End): K => {
  const p = portOf(N, e.dev, e.port)!;
  return [p.prio, p.n];
};
export const statesOf = (t: Topo): States => Object.fromEntries(Object.values(t.ports).map((p) => [p.key, p.state]));

// ---------- por dónde pasan las tramas ----------
/** el extremo deja pasar tramas: un equipo o un switch doméstico siempre; un switch con STP si su puerto reenvía */
const passes = (N: StpNet, st: States, e: End) => (isSw(N, e.dev) ? st[pk(e.dev, e.port)] === 'fwd' : true);
export const fwdLinks = (N: StpNet, st: States) => N.links.filter((l) => linkLive(N, l) && passes(N, st, l.a) && passes(N, st, l.b));
/** camino de a a b por los puertos que reenvían (el más corto) */
export function path(N: StpNet, st: States, a: string, b: string): string[] | null {
  const ls = fwdLinks(N, st);
  const prev: Record<string, string> = { [a]: '' };
  const q = [a];
  while (q.length) {
    const d = q.shift()!;
    if (d === b) break;
    if (d !== a && hostOf(N, d)) continue;
    for (const l of ls) {
      if (l.a.dev !== d && l.b.dev !== d) continue;
      const o = far(l, d).dev;
      if (prev[o] == null) (prev[o] = d), q.push(o);
    }
  }
  if (prev[b] == null) return null;
  const out = [b];
  while (out[0] !== a) out.unshift(prev[out[0]]);
  return out;
}
export const reach = (N: StpNet, st: States, a: string, b: string) => !!path(N, st, a, b);
/** ¿hay un bucle entre los puertos que reenvían? */
export function hasLoop(N: StpNet, st: States) {
  const ids = [...N.sw.map((s) => s.id), ...N.hosts.map((h) => h.id)];
  const par: Record<string, string> = Object.fromEntries(ids.map((i) => [i, i]));
  const find = (i: string): string => (par[i] === i ? i : (par[i] = find(par[i])));
  for (const l of fwdLinks(N, st)) {
    const x = find(l.a.dev),
      y = find(l.b.dev);
    if (x === y) return true;
    par[x] = y;
  }
  return false;
}

// ---------- un broadcast: se reparte por el árbol, o da vueltas para siempre ----------
export interface Hop {
  link: string;
  from: string;
  to: string;
}
export interface Flood {
  waves: { hops: Hop[]; total: number }[];
  storm: boolean;
  /** cuántas copias del mismo broadcast recibe cada equipo */
  got: Record<string, number>;
  /** puertos por los que cada switch ve llegar la MAC de origen (si son varios, la tabla MAC «salta») */
  flap: Record<string, number[]>;
}
export function flood(N: StpNet, st: States, src: string, max = 8): Flood {
  const ls = fwdLinks(N, st);
  const out: Flood = { waves: [], storm: false, got: {}, flap: {} };
  let frames: { at: string; via: string | null }[] = [{ at: src, via: null }];
  for (let w = 0; w < max && frames.length; w++) {
    const hops: Hop[] = [];
    const next: typeof frames = [];
    for (const f of frames) {
      if (f.via && hostOf(N, f.at)) {
        out.got[f.at] = (out.got[f.at] ?? 0) + 1;
        continue;
      }
      if (f.via && swOf(N, f.at)) {
        const l = N.links.find((x) => x.id === f.via)!;
        const n = near(l, f.at).port;
        const fl = (out.flap[f.at] ??= []);
        if (!fl.includes(n)) fl.push(n);
      }
      for (const l of ls) {
        if (l.id === f.via || (l.a.dev !== f.at && l.b.dev !== f.at)) continue;
        const to = far(l, f.at).dev;
        hops.push({ link: l.id, from: f.at, to });
        next.push({ at: to, via: l.id });
      }
    }
    if (hops.length) out.waves.push({ hops, total: hops.length });
    frames = next;
  }
  // lo que quede llegando a equipos en la última ola cuenta como recibido
  for (const f of frames) if (hostOf(N, f.at)) out.got[f.at] = (out.got[f.at] ?? 0) + 1;
  out.storm = frames.some((f) => swOf(N, f.at));
  return out;
}

// ---------- convergencia en el tiempo ----------
export interface Ev {
  t: number;
  key: string;
  state: PState;
}
export interface Conv {
  evs: Ev[];
  end: number;
  /** puertos que esperan a que caduque la información vieja (max age) */
  aged: string[];
}
export interface Cause {
  k: 'down' | 'up' | 'cfg';
  /** switches en los extremos del cable que cambió */
  devs?: string[];
}
/**
 * Cómo pasan los puertos del árbol de antes al de después.
 * STP: un puerto que debe reenviar escucha 15 s y aprende otros 15 (30 s); si el fallo no fue en su propio
 * switch, antes espera 20 s a que caduque la BPDU vieja (50 s). RSTP: propuesta y acuerdo en un segundo entre
 * switches; un puerto de borde (PortFast) reenvía al momento; uno hacia un PC sin PortFast tarda 30 s también.
 */
export function converge(before: Topo, after: Topo, cause: Cause): Conv {
  const evs: Ev[] = [];
  const aged: string[] = [];
  if (after.mode === 'off') return { evs, end: 0, aged };
  for (const p of Object.values(after.ports)) {
    const was = before.ports[p.key]?.state ?? 'dis';
    if (was === p.state) continue;
    if (p.state !== 'fwd') {
      evs.push({ t: 0, key: p.key, state: p.state });
      continue;
    }
    if (p.edge) {
      evs.push({ t: 0, key: p.key, state: 'fwd' });
      continue;
    }
    const direct = cause.k !== 'down' || !!cause.devs?.includes(p.dev);
    if (after.mode === 'rstp' && p.p2p) {
      const wasAlt = before.ports[p.key]?.role === 'alt' && p.role === 'root' && direct;
      evs.push({ t: wasAlt ? 0 : 1, key: p.key, state: 'fwd' });
      continue;
    }
    const off = after.mode === 'stp' && !direct ? MAX_AGE : 0;
    if (off) aged.push(p.key);
    evs.push({ t: off, key: p.key, state: 'lis' }, { t: off + FWD_DELAY, key: p.key, state: 'lrn' }, { t: off + 2 * FWD_DELAY, key: p.key, state: 'fwd' });
  }
  evs.sort((a, b) => a.t - b.t);
  return { evs, end: evs.reduce((m, e) => Math.max(m, e.t), 0), aged };
}
/** estado de cada puerto en el segundo t de la convergencia */
export function statesAt(before: Topo, after: Topo, c: Conv, t: number): States {
  const st: States = {};
  for (const k of new Set([...Object.keys(before.ports), ...Object.keys(after.ports)])) {
    const mine = c.evs.filter((e) => e.key === k);
    const was = before.ports[k]?.state ?? 'dis';
    const now = after.ports[k]?.state ?? 'dis';
    if (!mine.length) st[k] = was === now ? now : now === 'dis' ? 'dis' : was;
    else st[k] = mine.filter((e) => e.t <= t).at(-1)?.state ?? (was === 'fwd' && now !== 'fwd' ? now : was);
  }
  // un cable que se cae deja de pasar al momento
  for (const k in st) if (after.ports[k]?.state === 'dis') st[k] = 'dis';
  return st;
}
/** un ping por segundo de a a b mientras converge: '!' contesta, '.' se pierde */
export function pings(N: StpNet, before: Topo, after: Topo, c: Conv, a: string, b: string, extra = 3) {
  let s = '';
  for (let t = 0; t <= c.end + extra; t++) s += reach(N, statesAt(before, after, c, t + 0.5), a, b) ? '!' : '.';
  return s;
}

// ---------- cambios ----------
export const clone = (N: StpNet): StpNet => JSON.parse(JSON.stringify(N));
/** corta (o arregla) un cable y dice cuánto tarda en volver a funcionar todo */
export function failover(N: StpNet, linkId: string) {
  const before = stp(N);
  const M = clone(N);
  const l = M.links.find((x) => x.id === linkId)!;
  l.down = true;
  const after = stp(M);
  const c = converge(before, after, { k: 'down', devs: [l.a.dev, l.b.dev] });
  return { M, before, after, c };
}
/** aplica el BPDU Guard: apaga los puertos que reciben BPDU y recalcula hasta que no cambie nada */
export function applyGuard(N: StpNet): string[] {
  const hit: string[] = [];
  for (let i = 0; i < 8; i++) {
    const t = stp(N);
    if (!t.guard.length) break;
    for (const k of t.guard) {
      const [dev, n] = k.split(':');
      const p = portOf(N, dev, +n);
      if (p) (p.err = true), hit.push(k);
    }
  }
  return hit;
}
/** prioridades válidas: múltiplos de 4096 */
export const PRIOS = Array.from({ length: 16 }, (_, i) => i * 4096);
export const prioOk = (n: number) => Number.isInteger(n) && n >= 0 && n <= 61440 && n % 4096 === 0;
export const pprioOk = (n: number) => Number.isInteger(n) && n >= 0 && n <= 240 && n % 16 === 0;
