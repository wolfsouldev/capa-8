// Motor del módulo 6 (ARP y ping). TS puro, sin Svelte: testeable.
// Simula lo que pasa en una LAN cuando un equipo hace ping: la caché ARP, la petición en broadcast,
// la respuesta, el echo request/reply con su TTL y las tramas que vería Wireshark en el switch.
import { isIp, sameNet } from './term/net';

export type Os = 'linux' | 'windows' | 'net';
/** TTL con el que cada sistema manda sus paquetes */
export const TTL0: Record<Os, number> = { linux: 64, windows: 128, net: 255 };
export const OS_NAME: Record<Os, string> = { linux: 'Linux', windows: 'Windows', net: 'Equipo de red' };
export type Kind = 'pc' | 'server' | 'printer' | 'router';

export interface AHost {
  id: string;
  name: string;
  kind: Kind;
  ip: string;
  prefix: number;
  mac: string;
  gw: string;
  os: Os;
  /** encendido y con el cable puesto */
  on: boolean;
  /** contesta al ping (su firewall deja pasar ICMP) */
  icmp: boolean;
  /** IP que este equipo suplanta: contesta a las peticiones ARP por ella (ataque) */
  spoof?: string;
  x: number;
  y: number;
}
export type NState = 'REACHABLE' | 'STALE' | 'FAILED' | 'PERMANENT';
export interface NEntry {
  ip: string;
  mac: string;
  st: NState;
  /** cuándo se confirmó (ms) */
  t: number;
}
export type Caches = Record<string, NEntry[]>;
export interface Hop {
  ip: string;
  name?: string;
}
export interface WanHost {
  ip: string;
  name: string;
  os: Os;
  icmp?: boolean;
}
export interface AScene {
  hosts: AHost[];
  cache: Caches;
  internet: boolean;
  /** routers de Internet que hay después del gateway */
  hops: Hop[];
  wan: WanHost[];
}

export const BCAST = 'ff:ff:ff:ff:ff:ff';
export const ZERO = '00:00:00:00:00:00';
/** una entrada REACHABLE pasa a STALE si no se confirma en este tiempo (Linux: unos 30 s) */
export const REACHABLE_MS = 30000;
/** identificador ICMP de las órdenes ping (como el PID del proceso) */
export const PING_ID = 0x2a1f;

export interface Frame {
  src: string;
  dst: string;
  arp?: { op: 1 | 2; sha: string; spa: string; tha: string; tpa: string };
  ip?: { src: string; dst: string; ttl: number; id: number };
  icmp?: { type: 0 | 8 | 11; code: number; id: number; seq: number; orig?: { src: string; dst: string; ttl: number; id: number } };
}

export type Say = { t: string; k: 'ok' | 'no' | 'ask' | 'warn' | 'bad' };
export type Mark = 'in' | 'ok' | 'bad' | 'warn';
export interface Move {
  path: string[];
  k: 'req' | 'rep' | 'echo' | 'pong' | 'err';
  label: string;
}
export interface Beat {
  t: string;
  moves?: Move[];
  say?: Record<string, Say>;
  mark?: Record<string, Mark>;
  frames?: Frame[];
  learn?: { who: string; e: NEntry }[];
}
export interface Echo {
  seq: number;
  ok: boolean;
  why?: 'unreach' | 'timeout' | 'ttl';
  from?: string;
  ttl?: number;
  ms?: number;
}
export type PingRes = 'ok' | 'self' | 'no-route' | 'unreach' | 'timeout' | 'ttl' | 'down';
export interface PingOut {
  res: PingRes;
  beats: Beat[];
  frames: Frame[];
  echoes: Echo[];
  cache: Caches;
  /** contestaron al ARP varios equipos con MAC distinta */
  dup: boolean;
  /** el paquete pasó por un equipo que suplanta al destino */
  mitm?: string;
  /** equipo que contestó al ping */
  replier?: string;
  remote: boolean;
}

// ---------- caché ARP ----------
export const stateOf = (e: NEntry, now = Date.now()): NState => (e.st === 'REACHABLE' && now - e.t > REACHABLE_MS ? 'STALE' : e.st);
const clone = (c: Caches): Caches => JSON.parse(JSON.stringify(c ?? {}));
const findE = (C: Caches, who: string, ip: string) => (C[who] ?? []).find((e) => e.ip === ip);
/** apunta una entrada; las estáticas (PERMANENT) no se tocan */
export function learn(C: Caches, who: string, ip: string, mac: string, st: NState, now: number): NEntry | null {
  const L = (C[who] ??= []);
  const e = L.find((x) => x.ip === ip);
  if (e?.st === 'PERMANENT' && st !== 'PERMANENT') return null;
  if (e) {
    e.mac = mac;
    e.st = st;
    e.t = now;
    return { ...e };
  }
  const n = { ip, mac, st, t: now };
  L.push(n);
  return { ...n };
}
/** IP de la caché que comparten la misma MAC (señal de suplantación) */
export function sharedMacs(L: NEntry[]): string[] {
  const by: Record<string, string[]> = {};
  for (const e of L) if (e.mac && e.st !== 'FAILED') (by[e.mac] ??= []).push(e.ip);
  return Object.values(by).filter((v) => v.length > 1).flat();
}

const short = (ip: string) => '.' + ip.split('.')[3];
const names = (hs: AHost[]) => hs.map((h) => `<b>${h.name}</b>`).join(' y ');

/**
 * Ping de `srcId` a `dst`. No toca la escena: devuelve la caché ARP nueva, las tramas,
 * el resultado de cada echo y los pasos para la animación.
 */
export function pingFlow(sc: AScene, srcId: string, dst: string, o: { count?: number; ttl?: number; now?: number } = {}): PingOut {
  const now = o.now ?? Date.now();
  const count = Math.max(1, o.count ?? 1);
  const C = clone(sc.cache);
  const beats: Beat[] = [];
  const frames: Frame[] = [];
  const echoes: Echo[] = [];
  let dup = false;
  let mitm: string | undefined;
  let replier: string | undefined;
  const src = sc.hosts.find((h) => h.id === srcId);
  const live = (h: AHost) => h.on;
  /** paso de la animación; sus tramas también van a la lista completa */
  const push = (b: Beat) => {
    beats.push(b);
    if (b.frames) frames.push(...b.frames);
  };
  const out = (res: PingRes, remote = false): PingOut => ({ res, beats, frames, echoes, cache: C, dup, mitm, replier, remote });
  const fail = (why: Echo['why'], from?: string) => {
    for (let k = echoes.length + 1; k <= count; k++) echoes.push({ seq: k, ok: false, why, from });
  };
  let ipid = 0x4c00 + (now % 997);

  if (!src || !src.on || !isIp(src.ip)) {
    beats.push({ t: `<b>${src?.name ?? 'El equipo'}</b> no tiene red: ${src && !src.on ? 'está apagado o sin cable' : 'no tiene IP'}.`, mark: src ? { [src.id]: 'bad' } : {} });
    return out('down');
  }
  if (dst === src.ip || dst.startsWith('127.')) {
    for (let k = 1; k <= count; k++) echoes.push({ seq: k, ok: true, ttl: TTL0[src.os], ms: 0.04 });
    beats.push({ t: `<code>${dst}</code> es el propio <b>${src.name}</b>: el ping no sale del equipo. No hay ARP ni trama en el cable.`, mark: { [src.id]: 'ok' } });
    return out('self');
  }
  const local = sameNet(dst, src.ip, src.prefix);
  const gwOk = !!src.gw && isIp(src.gw) && sameNet(src.gw, src.ip, src.prefix);
  const nh = local ? dst : gwOk ? src.gw : '';
  if (!nh) {
    beats.push({ t: `<code>${dst}</code> no está en la red de <b>${src.name}</b> y no tiene gateway: «Network is unreachable». No sale ni una trama.`, mark: { [src.id]: 'bad' } });
    return out('no-route');
  }
  if (!local)
    beats.push({ t: `<code>${dst}</code> no está en la red de <b>${src.name}</b>. Por eso no pregunta por su MAC: pregunta por la del <b>gateway</b>, <code>${nh}</code>. Todo lo que va fuera se le entrega al router.`, mark: { [src.id]: 'in' } });

  /** pregunta por ARP la MAC de `ip`; devuelve la MAC con la que se queda `who` (o null) */
  const ask = (who: AHost, ip: string, tell = true): string | null => {
    const req: Frame = { src: who.mac, dst: BCAST, arp: { op: 1, sha: who.mac, spa: who.ip, tha: ZERO, tpa: ip } };
    const others = sc.hosts.filter((h) => live(h) && h.id !== who.id);
    // el que suplanta contesta después del legítimo y así gana
    const resp = others.filter((h) => h.ip === ip || h.spoof === ip).sort((a, b) => (a.spoof === ip ? 1 : 0) - (b.spoof === ip ? 1 : 0));
    if (tell)
      push({
        t: `<b>${who.name}</b> no tiene la MAC de <code>${ip}</code> en su caché ARP. Manda una <b>petición ARP</b> a <code>${BCAST}</code> (broadcast): «¿Quién tiene ${ip}? Que conteste a ${who.ip}».`,
        moves: [{ path: [who.id, 'sw'], k: 'req', label: `¿${short(ip)}?` }],
        frames: [req],
        mark: { [who.id]: 'in' },
      });
    else frames.push(req);
    const say: Record<string, Say> = {};
    for (const h of others) say[h.id] = resp.includes(h) ? { t: h.spoof === ip ? '¡Es mía! (miente)' : '¡Es mía!', k: h.spoof === ip ? 'bad' : 'ok' } : { t: 'No es mía', k: 'no' };
    if (tell)
      beats.push({
        t: `El switch reenvía el broadcast por <b>todos</b> sus puertos. Cada equipo mira si <code>${ip}</code> es su IP: ${resp.length ? `contesta ${names(resp)}; los demás la ignoran.` : 'nadie la tiene.'}`,
        moves: others.map((h) => ({ path: ['sw', h.id], k: 'req' as const, label: `¿${short(ip)}?` })),
        say,
      });
    if (!resp.length) {
      const e = learn(C, who.id, ip, '', 'FAILED', now);
      if (!tell) frames.push(req, req);
      else
        push({
          t: `Lo intenta tres veces y nadie contesta. En la caché queda <code>${ip}</code> como <b>FAILED</b>. Sin MAC no se puede montar la trama.`,
          frames: [req, req],
          mark: { [who.id]: 'bad' },
          learn: e ? [{ who: who.id, e }] : [],
        });
      return null;
    }
    for (const r of resp) {
      const rep: Frame = { src: r.mac, dst: who.mac, arp: { op: 2, sha: r.mac, spa: ip, tha: who.mac, tpa: who.ip } };
      const back = learn(C, r.id, who.ip, who.mac, 'STALE', now);
      if (!tell) {
        frames.push(rep);
        continue;
      }
      push({
        t:
          r.spoof === ip
            ? `También contesta <b>${r.name}</b>, que no es <code>${ip}</code>, diciendo «${ip} está en <code>${r.mac}</code>». ARP no comprueba nada: se cree la respuesta.`
            : `<b>${r.name}</b> contesta solo a ${who.name} (unicast): «${ip} está en <code>${r.mac}</code>». De paso apunta la MAC de ${who.name}, que venía en la pregunta.`,
        moves: [{ path: [r.id, 'sw', who.id], k: 'rep', label: r.mac.slice(-8) }],
        frames: [rep],
        mark: { [r.id]: r.spoof === ip ? 'warn' : 'ok' },
        learn: back ? [{ who: r.id, e: back }] : [],
      });
    }
    const last = resp[resp.length - 1];
    if (new Set(resp.map((r) => r.mac)).size > 1) dup = true;
    const e = learn(C, who.id, ip, last.mac, 'REACHABLE', now);
    const kept = e?.mac ?? findE(C, who.id, ip)?.mac ?? last.mac;
    if (tell)
      beats.push({
        t: dup
          ? `Han contestado <b>${resp.length} equipos</b> con MAC distinta. ${who.name} se queda con la última respuesta: <code>${kept}</code>.`
          : `${who.name} apunta en su caché ARP: <code>${ip}</code> → <code>${kept}</code>. La próxima vez no tendrá que preguntar.`,
        mark: { [who.id]: dup ? 'warn' : 'ok' },
        learn: e ? [{ who: who.id, e }] : [],
      });
    return kept;
  };

  let ent = findE(C, src.id, nh);
  if (ent && ent.st === 'FAILED') ent = undefined;
  let mac = ent?.mac ?? null;
  if (ent) beats.push({ t: `<b>${src.name}</b> ya tiene la MAC de <code>${nh}</code> en su caché ARP (<code>${ent.mac}</code>): no necesita preguntar.`, mark: { [src.id]: 'in' } });
  else mac = ask(src, nh);
  if (!mac) {
    fail('unreach', src.ip);
    beats.push({ t: `ping responde <b>Destination Host Unreachable</b>, y lo dice el propio ${src.name} (<code>From ${src.ip}</code>): ni siquiera pudo enviar el echo.`, mark: { [src.id]: 'bad' } });
    return out('unreach', !local);
  }

  const ttl0 = o.ttl ?? TTL0[src.os];
  const tgt = sc.hosts.find((h) => live(h) && h.mac === mac && h.id !== src.id);
  const jit = (k: number, base: number) => +(base * (0.8 + ((k * 7919 + now) % 400) / 1000)).toFixed(base < 2 ? 3 : 1);

  for (let seq = 1; seq <= count; seq++) {
    const tell = seq === 1;
    const B = (b: Beat) => {
      if (tell) push(b);
      else if (b.frames) frames.push(...b.frames);
    };
    const req: Frame = { src: src.mac, dst: mac, ip: { src: src.ip, dst, ttl: ttl0, id: ipid++ }, icmp: { type: 8, code: 0, id: PING_ID, seq } };
    const echoMove: Move = { path: [src.id, 'sw', tgt?.id ?? 'sw'], k: 'echo', label: 'ping' };
    if (!tgt) {
      B({ t: `<b>${src.name}</b> manda el ping a <code>${mac}</code>, pero ese equipo ya no está conectado. Nadie contesta.`, moves: [{ path: [src.id, 'sw'], k: 'echo', label: 'ping' }], frames: [req], mark: { [src.id]: 'bad' } });
      echoes.push({ seq, ok: false, why: 'timeout' });
      continue;
    }
    const spoofer = tgt.ip !== nh && tgt.spoof === nh ? tgt : null;
    if (spoofer) mitm = spoofer.id;
    const real = spoofer ? sc.hosts.find((h) => live(h) && h.ip === nh && h.id !== spoofer.id) : tgt;
    const hopTtl = spoofer ? 1 : 0;
    if (spoofer) {
      B({
        t: `<b>${src.name}</b> manda el ping a la MAC que cree del ${local ? 'destino' : 'router'}… pero es la de <b>${spoofer.name}</b>. ${real ? `Este lo reenvía a ${real.name} (restando 1 al TTL) para que nadie note nada: está <b>en medio</b> y lo ve todo.` : 'Y se lo queda.'}`,
        moves: [{ path: [src.id, 'sw', spoofer.id], k: 'echo', label: 'ping' }],
        frames: [req],
        mark: { [spoofer.id]: 'warn' },
      });
      if (!real) {
        echoes.push({ seq, ok: false, why: 'timeout' });
        continue;
      }
      B({ t: `${spoofer.name} reenvía el ping a ${real.name}.`, moves: [{ path: [spoofer.id, 'sw', real.id], k: 'echo', label: 'ping' }], frames: [{ src: spoofer.mac, dst: real.mac, ip: { ...req.ip!, ttl: ttl0 - 1 }, icmp: req.icmp }] });
    } else if (tgt.ip !== nh) {
      B({ t: `La trama llega a <b>${tgt.name}</b> porque va a su MAC, pero la IP de destino no es la suya: la tira.`, moves: [echoMove], frames: [req], mark: { [tgt.id]: 'bad' } });
      echoes.push({ seq, ok: false, why: 'timeout' });
      continue;
    } else B({ t: `<b>${src.name}</b> manda el <b>echo request</b> (ICMP tipo 8) a la MAC <code>${mac}</code>, con TTL ${ttl0}.`, moves: [echoMove], frames: [req], mark: { [src.id]: 'in' } });
    const via = real!;

    // ---------- destino en la misma red ----------
    if (local) {
      if (!via.icmp) {
        B({ t: `<b>${via.name}</b> recibe el ping, pero su <b>firewall</b> lo descarta sin contestar. ¡Ojo! El equipo está encendido: contestó al ARP.`, mark: { [via.id]: 'warn' }, say: { [via.id]: { t: 'Firewall: no contesto', k: 'warn' } } });
        echoes.push({ seq, ok: false, why: 'timeout' });
        continue;
      }
      let bm = findE(C, via.id, src.ip);
      if (!bm || bm.st === 'FAILED') {
        const got = ask(via, src.ip, tell);
        bm = got ? findE(C, via.id, src.ip) : undefined;
      }
      if (!bm) {
        echoes.push({ seq, ok: false, why: 'timeout' });
        continue;
      }
      const rttl = TTL0[via.os] - hopTtl;
      const rip = { src: dst, dst: src.ip, ttl: TTL0[via.os], id: ipid++ };
      const back: Frame[] = spoofer
        ? [
            { src: via.mac, dst: spoofer.mac, ip: rip, icmp: { type: 0, code: 0, id: PING_ID, seq } },
            { src: spoofer.mac, dst: src.mac, ip: { ...rip, ttl: rttl }, icmp: { type: 0, code: 0, id: PING_ID, seq } },
          ]
        : [{ src: via.mac, dst: bm.mac, ip: rip, icmp: { type: 0, code: 0, id: PING_ID, seq } }];
      B({
        t: `<b>${via.name}</b> contesta con un <b>echo reply</b> (ICMP tipo 0). Su TTL empieza en ${TTL0[via.os]} (${OS_NAME[via.os]})${spoofer ? ` y, al pasar por ${spoofer.name}, llega con <b>${rttl}</b>: falta uno.` : ' y llega igual: no hay ningún router en medio.'}`,
        moves: spoofer ? [{ path: [via.id, 'sw', spoofer.id, 'sw', src.id], k: 'pong', label: 'pong' }] : [{ path: [via.id, 'sw', src.id], k: 'pong', label: 'pong' }],
        frames: back,
        mark: { [via.id]: 'ok', [src.id]: 'ok' },
      });
      replier = via.id;
      echoes.push({ seq, ok: true, ttl: rttl, ms: jit(seq, spoofer ? 1.2 : 0.5) });
      continue;
    }

    // ---------- destino fuera: el gateway lo saca ----------
    const chain = [nh, ...sc.hops.map((h) => h.ip)];
    let t = ttl0 - hopTtl;
    let dead = false;
    for (let k = 0; k < chain.length; k++) {
      t--;
      if (t <= 0) {
        const from = chain[k];
        const rttl = 64 - k - hopTtl;
        const orig = { src: src.ip, dst, ttl: 1, id: req.ip!.id };
        const back: Frame = { src: spoofer?.mac ?? via.mac, dst: src.mac, ip: { src: from, dst: src.ip, ttl: rttl, id: ipid++ }, icmp: { type: 11, code: 0, id: PING_ID, seq, orig } };
        B({
          t: `El TTL llega a 0 en el ${k ? `router nº ${k + 1} del camino (<code>${from}</code>)` : `<b>gateway</b> (<code>${from}</code>)`}. Lo tira y avisa a ${src.name} con un ICMP <b>Time to live exceeded</b> (tipo 11). Así se descubre cada salto.`,
          moves: [{ path: k ? [via.id, 'inet', via.id, 'sw', src.id] : [via.id, 'sw', src.id], k: 'err', label: 'TTL 0' }],
          frames: [back],
          mark: { [via.id]: k ? 'in' : 'warn', [src.id]: 'warn' },
        });
        echoes.push({ seq, ok: false, why: 'ttl', from });
        dead = true;
        break;
      }
      if (k === 0 && !sc.internet) {
        B({ t: `El router no tiene salida a Internet: el paquete se pierde. ping no recibe nada.`, mark: { [via.id]: 'bad' } });
        echoes.push({ seq, ok: false, why: 'timeout' });
        dead = true;
        break;
      }
    }
    if (dead) continue;
    const w = sc.wan.find((x) => x.ip === dst);
    if (!w || w.icmp === false) {
      B({ t: `El paquete sale a Internet, pero <code>${dst}</code> no contesta.`, moves: [{ path: [via.id, 'inet'], k: 'echo', label: 'ping' }], mark: { inet: 'bad' } });
      echoes.push({ seq, ok: false, why: 'timeout' });
      continue;
    }
    const rttl = TTL0[w.os] - chain.length - hopTtl;
    const rip = { src: dst, dst: src.ip, ttl: rttl + hopTtl, id: ipid++ };
    const back: Frame[] = spoofer
      ? [
          { src: via.mac, dst: spoofer.mac, ip: rip, icmp: { type: 0, code: 0, id: PING_ID, seq } },
          { src: spoofer.mac, dst: src.mac, ip: { ...rip, ttl: rttl }, icmp: { type: 0, code: 0, id: PING_ID, seq } },
        ]
      : [{ src: via.mac, dst: src.mac, ip: rip, icmp: { type: 0, code: 0, id: PING_ID, seq } }];
    B({
      t: `El router resta 1 al TTL y lo saca a Internet; pasa por ${chain.length} routers. <b>${w.name}</b> (${OS_NAME[w.os]}, empieza en ${TTL0[w.os]}) contesta y la respuesta llega con <b>ttl=${rttl}</b>: ${TTL0[w.os]} − ${chain.length + hopTtl} saltos.`,
      moves: [{ path: [via.id, 'inet'], k: 'echo', label: 'ping' }],
      mark: { inet: 'ok' },
    });
    B({ t: `La respuesta vuelve por el mismo router hasta ${src.name}.`, moves: [{ path: spoofer ? ['inet', via.id, 'sw', spoofer.id, 'sw', src.id] : ['inet', via.id, 'sw', src.id], k: 'pong', label: 'pong' }], frames: back, mark: { [src.id]: 'ok' } });
    replier = 'inet';
    echoes.push({ seq, ok: true, ttl: rttl, ms: jit(seq, 24) });
  }
  const okN = echoes.filter((e) => e.ok).length;
  const res: PingRes = okN ? 'ok' : (echoes[0]?.why ?? 'timeout');
  return out(res, !local);
}
