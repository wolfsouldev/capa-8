// Motor del módulo 7 (El gateway). TS puro, sin Svelte: testeable.
// Varias redes unidas por routers. Cada equipo decide con su tabla de rutas si entrega directo o al gateway;
// cada router resta 1 al TTL y monta una trama nueva (cambian las MAC, no las IP). También la vuelta.
import { isIp, sameNet, netOf, maskOf, n2ip } from './term/net';
import { TTL0, type Os, type Mark, type Say } from './arp';

export type GKind = 'pc' | 'server' | 'printer' | 'router';
export interface GIf {
  name: string;
  ip: string;
  prefix: number;
  mac: string;
  /** segmento (switch) al que va el cable */
  seg: string;
}
export interface GRoute {
  dst: string;
  prefix: number;
  via?: string;
  dev: string;
  proto: 'kernel' | 'static' | 'dhcp';
  metric?: number;
  /** IP de origen (rutas conectadas) */
  src?: string;
}
export interface GNode {
  id: string;
  name: string;
  kind: GKind;
  os: Os;
  ifs: GIf[];
  /** rutas puestas a mano o por DHCP; las conectadas salen de las interfaces */
  routes: GRoute[];
  on: boolean;
  icmp: boolean;
  /** reenvía paquetes que no son para él (ip_forward): solo los routers */
  fwd: boolean;
  x: number;
  y: number;
}
export interface GSeg {
  id: string;
  name: string;
  x: number;
  y: number;
}
export interface GHop {
  ip: string;
  name?: string;
}
export interface GWan {
  ip: string;
  name: string;
  os: Os;
}
/** caché ARP de cada equipo: IP → MAC ('' = FAILED) */
export type GCache = Record<string, Record<string, string>>;
export interface GScene {
  nodes: GNode[];
  cache: GCache;
  internet: boolean;
  hops: GHop[];
  wan: GWan[];
}

/** el segmento de la interfaz que da a Internet */
export const WAN_SEG = 'wan';
export const ISP_MAC = '00:00:5e:00:01:01';

// ---------- tabla de rutas ----------
export const ifOf = (n: GNode, dev: string) => n.ifs.find((i) => i.name === dev);
/** la interfaz con IP de un equipo (los PC tienen una) */
export const mainIf = (n: GNode) => n.ifs.find((i) => i.ip && isIp(i.ip));
export const owns = (n: GNode, ip: string) => n.ifs.some((i) => i.ip === ip);
export const rkey = (r: GRoute) => (r.prefix === 0 ? 'default' : `${r.dst}/${r.prefix}`);
export const isDefault = (r: GRoute) => r.prefix === 0;

/** rutas conectadas: una por interfaz con IP */
export function connected(n: GNode): GRoute[] {
  return n.ifs.filter((i) => i.ip && isIp(i.ip)).map((i) => ({ dst: netOf(i.ip, i.prefix), prefix: i.prefix, dev: i.name, proto: 'kernel' as const, src: i.ip }));
}
/** el gateway de una ruta tiene que estar en la red de su interfaz */
export function usable(n: GNode, r: GRoute) {
  if (!r.via) return true;
  const i = ifOf(n, r.dev);
  return !!i && !!i.ip && isIp(r.via) && sameNet(r.via, i.ip, i.prefix);
}
/** tabla completa, en el orden de `ip route`: default primero */
export function table(n: GNode): GRoute[] {
  return [...n.routes.filter(isDefault), ...connected(n), ...n.routes.filter((r) => !isDefault(r))];
}
export const matches = (r: GRoute, dst: string) => sameNet(dst, r.dst, r.prefix);
/** la ruta que gana: la que coincide con el prefijo más largo (y, si empatan, menor métrica) */
export function lookup(n: GNode, dst: string): GRoute | null {
  const c = table(n).filter((r) => usable(n, r) && matches(r, dst));
  c.sort((a, b) => b.prefix - a.prefix || (a.metric ?? 0) - (b.metric ?? 0));
  return c[0] ?? null;
}
/** gateway por defecto (aunque no sea válido) */
export const gwOf = (n: GNode) => n.routes.find(isDefault)?.via ?? '';
export const maskStr = (p: number) => n2ip(maskOf(p));

/** una línea de `ip route` */
export function routeLine(r: GRoute): string {
  const d = isDefault(r) ? 'default' : `${r.dst}/${r.prefix}`;
  if (r.proto === 'kernel') return `${d} dev ${r.dev} proto kernel scope link src ${r.src}`;
  return `${d}${r.via ? ` via ${r.via}` : ''} dev ${r.dev}${r.proto === 'dhcp' ? ' proto dhcp' : ''}${r.metric ? ` metric ${r.metric}` : ''}`;
}

// ---------- el viaje del paquete ----------
export interface Hdr {
  smac: string;
  dmac: string;
  sip: string;
  dip: string;
  ttl: number;
  /** la IP de origen la ha cambiado el router (NAT) */
  nat?: boolean;
}
export interface WalkStep {
  from: string;
  to: string;
  seg: string;
  hdr: Hdr;
  route: GRoute;
  nh: string;
  /** tuvo que preguntar por ARP la MAC del siguiente salto */
  arp: boolean;
}
export type WalkEnd =
  | { k: 'deliver'; at: string; ttl: number }
  | { k: 'inet'; at: string; ttl: number }
  | { k: 'no-route'; at: string; inIp?: string }
  | { k: 'arp-fail'; at: string; nh: string; inIp?: string }
  | { k: 'not-router'; at: string }
  | { k: 'ttl'; at: string; inIp: string };

const nodeOf = (sc: GScene, id: string) => sc.nodes.find((n) => n.id === id);

/** de `start` hacia `dip`, salto a salto. Modifica la caché ARP `C`. */
export function walk(sc: GScene, C: GCache, start: GNode, sip: string, dip: string, ttl: number): { steps: WalkStep[]; end: WalkEnd } {
  const steps: WalkStep[] = [];
  let cur = start;
  let t = ttl;
  let inSeg = '';
  for (let guard = 0; guard < 40; guard++) {
    const inIp = cur.ifs.find((i) => i.seg === inSeg)?.ip;
    if (guard) {
      if (owns(cur, dip)) return { steps, end: { k: 'deliver', at: cur.id, ttl: t } };
      if (!cur.fwd) return { steps, end: { k: 'not-router', at: cur.id } };
      t--;
      if (t <= 0) return { steps, end: { k: 'ttl', at: cur.id, inIp: inIp ?? '' } };
    }
    const r = lookup(cur, dip);
    if (!r) return { steps, end: { k: 'no-route', at: cur.id, inIp } };
    const out = ifOf(cur, r.dev)!;
    if (out.seg === WAN_SEG) return { steps, end: { k: 'inet', at: cur.id, ttl: t } };
    const nh = r.via ?? dip;
    const C1 = (C[cur.id] ??= {});
    let next: GNode | undefined;
    let arp = false;
    // si lo que hay en caché ya no vale (equipo apagado o con otra IP), se vuelve a preguntar
    if (C1[nh]) next = sc.nodes.find((n) => n.on && n.id !== cur.id && n.ifs.some((i) => i.seg === out.seg && i.mac === C1[nh] && i.ip === nh));
    if (!next) {
      arp = true;
      next = sc.nodes.find((n) => n.on && n.id !== cur.id && n.ifs.some((i) => i.seg === out.seg && i.ip === nh));
      if (!next) {
        C1[nh] = '';
        return { steps, end: { k: 'arp-fail', at: cur.id, nh, inIp } };
      }
    }
    const nif = next.ifs.find((i) => i.seg === out.seg && i.ip === nh)!;
    C1[nh] = nif.mac;
    if (arp && out.ip) (C[next.id] ??= {})[out.ip] = out.mac;
    steps.push({ from: cur.id, to: next.id, seg: out.seg, hdr: { smac: out.mac, dmac: nif.mac, sip, dip, ttl: t }, route: r, nh, arp });
    inSeg = out.seg;
    cur = next;
  }
  return { steps, end: { k: 'ttl', at: cur.id, inIp: '' } };
}

export type GRes = 'ok' | 'self' | 'no-route' | 'unreach' | 'net-unreach' | 'host-unreach' | 'timeout' | 'ttl' | 'down';
export type Why = 'fw' | 'no-return' | 'not-router' | 'no-inet' | 'lost' | 'back-lost';
export interface Probe {
  res: GRes;
  why?: Why;
  /** quién avisa del error */
  from?: string;
  /** TTL con el que llega la respuesta */
  rttl?: number;
  go: WalkStep[];
  end?: WalkEnd;
  /** el tramo que sale a Internet */
  wan?: Hdr;
  /** routers de Internet que atravesó la ida (o hasta el que murió) */
  inet: number;
  back: WalkStep[];
  backEnd?: WalkEnd;
  /** quién contesta: id de equipo, o 'inet' */
  replier?: string;
}

const isPriv = (ip: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

/** un solo echo request de `srcId` a `dst`, con su respuesta (o su error). Modifica `C`. */
export function probe(sc: GScene, C: GCache, srcId: string, dst: string, ttl?: number): Probe {
  const P: Probe = { res: 'down', go: [], back: [], inet: 0 };
  const src = nodeOf(sc, srcId);
  const me = src && mainIf(src);
  if (!src || !src.on || !me) return P;
  if (owns(src, dst) || dst.startsWith('127.')) return { ...P, res: 'self', rttl: TTL0[src.os] };
  const t0 = ttl ?? TTL0[src.os];
  const r0 = lookup(src, dst);
  const sip = r0 ? (ifOf(src, r0.dev)?.ip ?? me.ip) : me.ip;
  const w = walk(sc, C, src, sip, dst, t0);
  P.go = w.steps;
  P.end = w.end;
  /** vuelta de un mensaje desde `fromId` (que ya ha restado su TTL si reenvía) */
  const home = (fromId: string, s: string, t: number) => {
    const b = walk(sc, C, nodeOf(sc, fromId)!, s, sip, t);
    P.back = b.steps;
    P.backEnd = b.end;
    return b.end.k === 'deliver' && b.end.at === src.id ? b.end.ttl : null;
  };
  /** un router avisa a quien mandó el paquete (ICMP de error) */
  const warn = (at: string, inIp: string | undefined, res: GRes) => {
    const R = nodeOf(sc, at)!;
    const from = inIp || mainIf(R)?.ip || '';
    if (home(at, from, TTL0.net) != null) return { ...P, res, from };
    return { ...P, res: 'timeout' as const, why: 'back-lost' as const };
  };
  const e = w.end;
  switch (e.k) {
    case 'no-route':
      return e.at === src.id ? { ...P, res: 'no-route' } : warn(e.at, e.inIp, 'net-unreach');
    case 'arp-fail':
      return e.at === src.id ? { ...P, res: 'unreach', from: sip } : warn(e.at, e.inIp, 'host-unreach');
    case 'not-router':
      return { ...P, res: 'timeout', why: 'not-router' };
    case 'ttl':
      return warn(e.at, e.inIp, 'ttl');
    case 'deliver': {
      const D = nodeOf(sc, e.at)!;
      if (!D.icmp) return { ...P, res: 'timeout', why: 'fw' };
      const rt = home(D.id, dst, TTL0[D.os]);
      if (rt == null) return { ...P, res: 'timeout', why: 'no-return', replier: D.id };
      return { ...P, res: 'ok', rttl: rt, replier: D.id };
    }
    case 'inet': {
      const R = nodeOf(sc, e.at)!;
      const wif = R.ifs.find((i) => i.seg === WAN_SEG)!;
      P.wan = { smac: wif.mac, dmac: ISP_MAC, sip: wif.ip, dip: dst, ttl: e.ttl, nat: true };
      if (!sc.internet) return { ...P, res: 'timeout', why: 'no-inet' };
      let t = e.ttl;
      // el proveedor tira las IP privadas en su primer router
      const lim = isPriv(dst) ? Math.min(1, sc.hops.length) : sc.hops.length;
      for (let k = 0; k < lim; k++) {
        t--;
        P.inet = k + 1;
        if (t <= 0) {
          const back = home(R.id, sc.hops[k].ip, TTL0.net - k - 1);
          return back != null ? { ...P, res: 'ttl', from: sc.hops[k].ip } : { ...P, res: 'timeout', why: 'back-lost' };
        }
      }
      const W = lim === sc.hops.length ? sc.wan.find((x) => x.ip === dst) : undefined;
      if (!W) return { ...P, res: 'timeout', why: 'lost' };
      const rt = home(R.id, dst, TTL0[W.os] - sc.hops.length - 1);
      if (rt == null) return { ...P, res: 'timeout', why: 'back-lost' };
      return { ...P, res: 'ok', rttl: rt, replier: 'inet' };
    }
  }
}

// ---------- animación ----------
export interface GMove {
  path: string[];
  k: 'arp' | 'rep' | 'echo' | 'pong' | 'err';
  label: string;
  hdr?: Hdr;
}
/** lo que decide un equipo con su tabla de rutas */
export interface Decision {
  who: string;
  dst: string;
  route: GRoute | null;
  nh?: string;
}
export interface GBeat {
  t: string;
  moves?: GMove[];
  mark?: Record<string, Mark>;
  say?: Record<string, Say>;
  dec?: Decision;
  hdr?: Hdr;
}
export interface Echo {
  seq: number;
  ok: boolean;
  res: GRes;
  from?: string;
  ttl?: number;
  ms?: number;
}
export interface PingOut {
  res: GRes;
  why?: Why;
  beats: GBeat[];
  echoes: Echo[];
  cache: GCache;
  p: Probe;
  /** el destino está en la red del que hace ping */
  local: boolean;
  /** routers que atravesó la ida (id) */
  via: string[];
}

const short = (ip: string) => '.' + ip.split('.').slice(2).join('.');
const sw = (seg: string) => 'sw:' + seg;
const legPath = (s: WalkStep) => [s.from, sw(s.seg), s.to];
/** un camino seguido por varios tramos: [A, sw, B, sw, C…] */
const chain = (ss: WalkStep[]) => (ss.length ? [ss[0].from, ...ss.flatMap((s) => [sw(s.seg), s.to])] : []);
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x ?? {}));

export function pingFlow(sc: GScene, srcId: string, dst: string, o: { count?: number; ttl?: number; now?: number } = {}): PingOut {
  const now = o.now ?? Date.now();
  const count = Math.max(1, o.count ?? 1);
  const C = clone(sc.cache);
  const b = (x: string) => `<b>${x}</b>`;
  const c = (x: string) => `<code>${x}</code>`;
  const src = nodeOf(sc, srcId);
  const p = probe(sc, C, srcId, dst, o.ttl);
  // los siguientes echo ya encuentran la caché llena
  const beats: GBeat[] = [];
  const echoes: Echo[] = [];
  const jit = (k: number, base: number) => +(base * (0.8 + ((k * 7919 + now) % 400) / 1000)).toFixed(base < 2 ? 3 : 1);
  const via = p.go.slice(1).map((s) => s.from);
  const me = src && mainIf(src);
  const rl = src && me ? lookup(src, dst) : null;
  const local = !!rl && !rl.via;
  const base = p.wan ? 22 : 0.45 + via.length * 0.35;
  for (let k = 1; k <= count; k++) echoes.push({ seq: k, ok: p.res === 'ok' || p.res === 'self', res: p.res, from: p.from, ttl: p.rttl, ms: p.res === 'self' ? 0.04 : jit(k, base) });
  const out = (): PingOut => ({ res: p.res, why: p.why, beats, echoes, cache: C, p, local, via });

  if (!src || p.res === 'down') {
    beats.push({ t: `${b(src?.name ?? 'El equipo')} no tiene red: ${src && !src.on ? 'está apagado o sin cable' : 'no tiene IP'}.`, mark: src ? { [src.id]: 'bad' } : {} });
    return out();
  }
  if (p.res === 'self') {
    beats.push({ t: `${c(dst)} es el propio ${b(src.name)}: el paquete no sale del equipo.`, mark: { [src.id]: 'ok' } });
    return out();
  }

  // 1. la decisión del que manda
  const r0 = lookup(src, dst);
  const net = me ? `${netOf(me.ip, me.prefix)}/${me.prefix}` : '';
  const dnet = me ? netOf(dst, me.prefix) : '';
  if (!r0) {
    const bad = gwOf(src);
    beats.push({
      t: `${c(dst)} no está en la red de ${b(src.name)} (${c(net)}: con su máscara, ${c(dst)} da ${c(dnet)}). ${bad ? `Tiene puesto de gateway ${c(bad)}, pero <b>no está en su red</b>: no sirve.` : 'Y no tiene <b>gateway</b>.'} Sin ruta, ni siquiera sale: <b>Network is unreachable</b>.`,
      dec: { who: src.id, dst, route: null },
      mark: { [src.id]: 'bad' },
    });
    return out();
  }
  const r0txt = !r0.via
    ? `Con su máscara, ${c(dst)} da ${c(dnet)}: es <b>su misma red</b> (${c(net)}). Lo entrega <b>directo</b>, sin router.`
    : isDefault(r0)
      ? `Con su máscara, ${c(dst)} da ${c(dnet)}, y su red es ${c(net)}: <b>no es local</b>. Usa la ruta por defecto: se lo entrega al <b>gateway</b>, ${c(r0.via)}.`
      : `${c(dst)} no es de su red, pero hay una ruta más concreta que la default: ${c(rkey(r0) + ' via ' + r0.via)}. Gana la de <b>prefijo más largo</b>: va por ${c(r0.via)}.`;
  beats.push({ t: `${b(src.name)} mira su tabla de rutas. ${r0txt}`, dec: { who: src.id, dst, route: r0, nh: r0.via ?? dst }, mark: { [src.id]: 'in' } });

  // 2. la ida, tramo a tramo
  p.go.forEach((s, i) => {
    const F = nodeOf(sc, s.from)!;
    const T = nodeOf(sc, s.to)!;
    const fi = F.ifs.find((x) => x.seg === s.seg)!;
    if (i > 0)
      beats.push({
        t: `${b(F.name)} recibe la trama: la MAC de destino es la suya, pero la IP (${c(dst)}) no. Como es un router, <b>resta 1 al TTL</b> (queda ${s.hdr.ttl}) y busca ${c(dst)} en su tabla: ${c(routeLine(s.route))}.`,
        dec: { who: F.id, dst, route: s.route, nh: s.nh },
        mark: { [F.id]: 'in' },
      });
    if (s.arp) {
      beats.push({
        t: `${b(F.name)} no tiene en su caché la MAC de ${c(s.nh)}: pregunta por <b>ARP</b> en ${s.seg === 'aula' ? 'la red del aula' : 'esa red'}. ${s.route.via ? 'Pregunta por el gateway, no por el destino.' : ''}`,
        moves: [{ path: [F.id, sw(s.seg)], k: 'arp', label: `¿${short(s.nh)}?` }],
        mark: { [F.id]: 'in' },
      });
      beats.push({ t: `${b(T.name)} contesta con su MAC: ${c(s.hdr.dmac)}.`, moves: [{ path: [T.id, sw(s.seg), F.id], k: 'rep', label: s.hdr.dmac.slice(-5) }] });
    }
    const isGw = T.kind === 'router' && T.ifs.every((x) => x.ip !== dst);
    beats.push({
      t:
        i === 0
          ? `${b(F.name)} monta la trama: MAC de destino la de ${b(T.name)}${isGw ? ' (el gateway)' : ''}, IP de destino ${c(dst)}, TTL ${s.hdr.ttl}. Mira la tira de abajo.`
          : `${b(F.name)} la manda en una <b>trama nueva</b>: MAC de origen la de su ${fi.name}, MAC de destino la de ${b(T.name)}. Las <b>IP no cambian</b>.`,
      moves: [{ path: legPath(s), k: 'echo', label: 'ping', hdr: s.hdr }],
      hdr: s.hdr,
      mark: { [F.id]: 'in' },
    });
  });

  // 3. el final de la ida
  const e = p.end!;
  const at = 'at' in e ? nodeOf(sc, e.at) : undefined;
  const backPath = chain(p.back);
  const backHdr = p.back[p.back.length - 1]?.hdr;
  if (e.k === 'arp-fail' && at) {
    beats.push({
      t: `${b(at.name)} pregunta por ARP quién tiene ${c(e.nh)}… y <b>nadie contesta</b>${at.id === src.id ? `. Sin MAC no hay trama: ping dice <b>Destination Host Unreachable</b> desde la propia IP de ${src.name}` : ''}.`,
      moves: [{ path: [at.id, sw(at.ifs.find((x) => sameNet(e.nh, x.ip, x.prefix))?.seg ?? '')], k: 'arp', label: `¿${short(e.nh)}?` }],
      mark: { [at.id]: 'bad' },
    });
  } else if (e.k === 'no-route' && at) {
    beats.push({ t: `${b(at.name)} no tiene ninguna ruta hacia ${c(dst)}: lo tira.`, dec: { who: at.id, dst, route: null }, mark: { [at.id]: 'bad' } });
  } else if (e.k === 'not-router' && at) {
    beats.push({
      t: `La trama llega a ${b(at.name)} porque iba a su MAC, pero la IP no es suya y <b>no es un router</b>: no reenvía paquetes de otros. Lo tira sin avisar. El gateway tiene que ser un router.`,
      mark: { [at.id]: 'bad' },
      say: { [at.id]: { t: 'No es para mí', k: 'no' } },
    });
  } else if (e.k === 'ttl' && at) {
    beats.push({ t: `${b(at.name)} resta 1 al TTL y llega a <b>0</b>: tira el paquete.`, mark: { [at.id]: 'warn' } });
  } else if (e.k === 'deliver' && at) {
    if (!at.icmp) beats.push({ t: `Llega a ${b(at.name)}, pero su <b>firewall</b> descarta el ping sin contestar.`, mark: { [at.id]: 'warn' }, say: { [at.id]: { t: 'Firewall', k: 'warn' } } });
    else beats.push({ t: `Llega a ${b(at.name)}: la IP de destino es la suya. Ahora tiene que <b>contestar</b>, y para eso hace la misma cuenta al revés: ¿${c(me!.ip)} está en mi red?`, mark: { [at.id]: 'ok' }, dec: { who: at.id, dst: me!.ip, route: lookup(at, me!.ip), nh: lookup(at, me!.ip)?.via ?? me!.ip } });
  } else if (e.k === 'inet' && at && p.wan) {
    beats.push({
      t: `${b(at.name)} tiene la ruta ${c('default')} hacia su proveedor: lo saca a Internet. Antes cambia la IP de origen por <b>su IP pública</b> (${c(p.wan.sip)}): es el <b>NAT</b>. Las IP privadas no salen a Internet.`,
      moves: [{ path: [at.id, 'inet'], k: 'echo', label: 'ping', hdr: p.wan }],
      hdr: p.wan,
      mark: { [at.id]: 'in' },
      dec: { who: at.id, dst, route: lookup(at, dst), nh: lookup(at, dst)?.via },
    });
    if (p.why === 'no-inet') beats.push({ t: `Pero el router no tiene salida a Internet: el paquete se pierde.`, mark: { [at.id]: 'bad', inet: 'bad' } });
    else if (p.res === 'ttl') beats.push({ t: `El TTL se acaba en el router nº ${p.inet + via.length + 1} del camino (${c(p.from!)}), ya en Internet.`, mark: { inet: 'warn' } });
    else if (p.why === 'lost')
      beats.push({ t: isPriv(dst) ? `${c(dst)} es una IP <b>privada</b>: en Internet no existe y el proveedor la tira. Este router no sabe dónde está esa red.` : `En Internet nadie contesta por ${c(dst)}.`, mark: { inet: 'bad' } });
    else if (p.res === 'ok') beats.push({ t: `Cruza ${p.inet} routers de Internet y contesta ${b(sc.wan.find((w) => w.ip === dst)?.name ?? dst)}. La respuesta vuelve al router, que deshace el NAT.`, moves: [{ path: ['inet', at.id], k: 'pong', label: 'pong' }], mark: { inet: 'ok' } });
  }

  // 4. la vuelta (la respuesta o el aviso de error)
  if (p.res === 'ok' && backPath.length) {
    beats.push({
      t: `La respuesta (${b('echo reply')}) hace el camino al revés${p.back.length > 1 ? ', y en cada router cambian otra vez las MAC' : ''}. Llega a ${b(src.name)} con ${b('ttl=' + p.rttl)}${via.length || p.wan ? ': le han restado un router en cada salto' : ': sin routers en medio, intacto'}.`,
      moves: [{ path: backPath, k: 'pong', label: 'pong', hdr: backHdr }],
      hdr: backHdr,
      mark: { [src.id]: 'ok' },
    });
  } else if ((p.res === 'net-unreach' || p.res === 'host-unreach' || p.res === 'ttl') && p.from) {
    const what = p.res === 'ttl' ? 'Time to live exceeded' : p.res === 'net-unreach' ? 'Destination Net Unreachable' : 'Destination Host Unreachable';
    beats.push({
      t: `Avisa a ${b(src.name)} con un ICMP ${b(what)}. En el aviso va su IP, ${c(p.from)}: así sabes dónde se paró.`,
      moves: backPath.length ? [{ path: backPath, k: 'err', label: p.res === 'ttl' ? 'TTL 0' : '!' }] : [],
      hdr: backHdr,
      mark: { [src.id]: 'warn' },
    });
  } else if (p.why === 'no-return' || p.why === 'back-lost') {
    const be = p.backEnd;
    const W = be && 'at' in be ? nodeOf(sc, be.at) : undefined;
    const done = p.back.length ? [{ path: backPath, k: 'pong' as const, label: 'pong', hdr: backHdr }] : [];
    const txt =
      be?.k === 'no-route' && W
        ? `${b(W.name)} quiere contestar a ${c(me!.ip)}, que no es de su red… y ${gwOf(W) ? `su gateway (${c(gwOf(W))}) no está en su red` : 'no tiene gateway'}. La respuesta <b>no puede salir</b>.`
        : be?.k === 'arp-fail' && W
          ? `${b(W.name)} manda la respuesta a ${c(be.nh)}, pero nadie contesta al ARP por esa IP: la respuesta se pierde.`
          : be?.k === 'not-router' && W
            ? `La respuesta llega a ${b(W.name)}, que no es un router: la tira.`
            : be?.k === 'inet'
              ? `La respuesta sale por la ruta por defecto hacia Internet, donde ${c(me!.ip)} no existe: se pierde.`
              : 'La respuesta se pierde por el camino.';
    beats.push({ t: `${txt} ${b(src.name)} se queda esperando: <b>timeout</b>. ¡La ida funcionó! Es la <b>vuelta</b> la que falla.`, moves: done, mark: { ...(W ? { [W.id]: 'bad' } : {}), [src.id]: 'bad' } });
  } else if (p.why === 'not-router' || p.why === 'fw' || p.why === 'lost' || p.why === 'no-inet') {
    beats.push({ t: `${b(src.name)} no recibe nada: ping solo dice <b>100% packet loss</b>.`, mark: { [src.id]: 'bad' } });
  }
  return out();
}

/** traceroute: un probe con TTL 1, 2, 3… hasta llegar */
export interface TraceHop {
  n: number;
  ip?: string;
  /** marca de traceroute: !N red inalcanzable, !H equipo inalcanzable */
  mark?: '!N' | '!H';
  ms?: number;
  end?: boolean;
}
export function traceFlow(sc: GScene, srcId: string, dst: string, max = 8): { hops: TraceHop[]; res: GRes; cache: GCache } {
  const C = clone(sc.cache);
  const hops: TraceHop[] = [];
  let res: GRes = 'timeout';
  for (let t = 1; t <= max; t++) {
    const p = probe(sc, C, srcId, dst, t);
    const ms = +(0.35 + t * (p.wan || p.inet ? 6.5 : 0.3)).toFixed(3);
    if (p.res === 'down' || p.res === 'no-route' || p.res === 'unreach' || p.res === 'self') return { hops, res: p.res, cache: C };
    if (p.res === 'ttl') hops.push({ n: t, ip: p.from, ms });
    else if (p.res === 'ok') {
      hops.push({ n: t, ip: dst, ms, end: true });
      res = 'ok';
      break;
    } else if (p.res === 'net-unreach' || p.res === 'host-unreach') {
      hops.push({ n: t, ip: p.from, ms, mark: p.res === 'net-unreach' ? '!N' : '!H', end: true });
      res = p.res;
      break;
    } else hops.push({ n: t });
  }
  return { hops, res, cache: C };
}
