// Motor de redes de Docker (módulo 27): un servidor con contenedores, sus redes, el NAT y los dos cortafuegos.
export type ImgId = 'nginx' | 'api' | 'postgres' | 'redis' | 'adminer' | 'alpine';
export interface Img { img: string; port: number; env: string; dp: number; what: string }
/** env: la variable con la que se le dice a quién llamar. dp: a qué puerto */
export const IMGS: Record<ImgId, Img> = {
  nginx: { img: 'nginx:1.29', port: 80, env: 'BACKEND', dp: 3000, what: 'servidor web' },
  api: { img: 'campus/api:2', port: 3000, env: 'DB_HOST', dp: 5432, what: 'aplicación' },
  postgres: { img: 'postgres:18', port: 5432, env: '', dp: 0, what: 'base de datos' },
  redis: { img: 'redis:8', port: 6379, env: '', dp: 0, what: 'memoria rápida' },
  adminer: { img: 'adminer:5', port: 8080, env: 'ADMINER_DEFAULT_SERVER', dp: 5432, what: 'web para mirar bases de datos' },
  alpine: { img: 'alpine:3', port: 0, env: '', dp: 0, what: 'un Linux mínimo, para probar' },
};
export const imgOf = (s: string): ImgId | undefined => {
  const n = s.split('/').at(-1)!.split(':')[0];
  return n in IMGS ? (n as ImgId) : undefined;
};
export interface Att { net: string; ip: string }
export interface Pub { ip: string; h: number; c: number }
export interface Ct { id: string; img: ImgId; on: boolean; mode: 'net' | 'host' | 'none'; nets: Att[]; pub: Pub[]; env: string; lo: boolean; proj: string }
export interface DNet { id: string; drv: 'bridge' | 'macvlan'; sub: string; gw: string; internal: boolean; range: string; proj: string }
export interface Rule { src: string; port: number; act: 'RETURN' | 'DROP' }
export interface Cap { i: string; s: string; d: string; ok: boolean }
export interface Dk { v: 1; nets: DNet[]; cts: Ct[]; pool: string; ufw: { on: boolean; allow: number[] }; du: Rule[]; yml: string; cap: Cap[]; term: string }

export const HIP = '10.34.30.20';
export const GW = '10.34.30.1';
export const LAN = '10.34.30.0/24';
export const PCIP = '10.34.10.50';
export const BIB = '172.18.5.20';
export const INET = '1.1.1.1';
export const OUT: Record<string, string> = { pc: PCIP, bib: BIB, inet: INET };
export const NAMES: Record<string, string> = { pc: 'tu PC', bib: 'Biblioteca', srv: 'el servidor', inet: 'Internet' };

// ---------- direcciones
export const num = (ip: string) => ip.split('.').reduce((a, x) => a * 256 + +x, 0);
export const str = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
export const okIp = (s: string) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((x) => +x < 256);
export const okCidr = (s: string) => { const [a, b] = s.split('/'); return okIp(a ?? '') && /^\d{1,2}$/.test(b ?? '') && +b >= 8 && +b <= 30; };
const size = (c: string) => 2 ** (32 - +c.split('/')[1]);
const base = (c: string) => Math.floor(num(c.split('/')[0]) / size(c)) * size(c);
export const inNet = (ip: string, c: string) => okIp(ip) && okCidr(c) && num(ip) >= base(c) && num(ip) < base(c) + size(c);
export const overlap = (a: string, b: string) => base(a) < base(b) + size(b) && base(b) < base(a) + size(a);
const hash = (s: string, n: number) => { let h = 2166136261, o = ''; for (let k = 0; o.length < n; k++) { for (const c of s + k) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; o += h.toString(16).padStart(8, '0'); } return o.slice(0, n); };

export const ct = (S: Dk, id: string) => S.cts.find((c) => c.id === id);
export const net = (S: Dk, id: string) => S.nets.find((n) => n.id === id);
/** el nombre con el que sale en docker ps */
export const full = (c: Ct) => (c.proj ? `${c.proj}-${c.id}-1` : c.id);
export const byName = (S: Dk, s: string) => S.cts.find((c) => c.id === s || full(c) === s);
export const nid = (n: { id: string }) => hash('n' + n.id, 12);
export const cid = (c: Ct) => hash('c' + c.id, 12);
export const brName = (n: DNet) => (n.id === 'bridge' ? 'docker0' : n.drv === 'macvlan' ? 'ens18' : `br-${nid(n)}`);
export const veth = (c: Ct, n: string) => 'veth' + hash(c.id + n, 7);
export const mac = (c: Ct, n: string) => '02:42:' + hash(n + c.id, 8).match(/../g)!.join(':');
export const isDef = (n: string) => n === 'bridge';
export const label = (S: Dk, id: string) => NAMES[id] ?? ct(S, id)?.id ?? id;

// ---------- crear y quitar. Los errores: [lo que dice Docker, lo que quiere decir]
export type Err = [string, string] | null;
export function alloc(S: Dk, n: DNet): string {
  const used = new Set([n.gw, ...(n.drv === 'macvlan' ? [HIP, GW] : []), ...S.cts.flatMap((c) => c.nets.filter((a) => a.net === n.id).map((a) => a.ip))]);
  const r = n.range || n.sub;
  for (let i = base(r) + (n.range ? 0 : 1), e = base(r) + size(r) - (n.range ? 0 : 1); i < e; i++) if (!used.has(str(i))) return str(i);
  return '';
}
/** la siguiente red libre del reparto automático */
export function pick(S: Dk): string {
  const free = (c: string) => !S.nets.some((n) => overlap(n.sub, c));
  if (S.pool) { for (let i = base(S.pool); i < base(S.pool) + size(S.pool); i += 256) if (free(`${str(i)}/24`)) return `${str(i)}/24`; return ''; }
  for (let i = 17; i < 32; i++) if (free(`172.${i}.0.0/16`)) return `172.${i}.0.0/16`;
  for (let i = 0; i < 256; i += 16) if (free(`192.168.${i}.0/20`)) return `192.168.${i}.0/20`;
  return '';
}
export function mkNet(S: Dk, o: { id: string; drv?: DNet['drv']; sub?: string; internal?: boolean; range?: string; proj?: string }): Err {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(o.id)) return [`invalid network name "${o.id}"`, 'El nombre solo admite letras, números, guiones y puntos.'];
  if (net(S, o.id) || o.id === 'host' || o.id === 'none') return [`network with name ${o.id} already exists`, `Ya hay una red ${o.id}.`];
  const drv = o.drv ?? 'bridge';
  if (o.sub && (!okCidr(o.sub) || str(base(o.sub)) !== o.sub.split('/')[0])) return [`invalid subnet ${o.sub}`, 'La subred no está bien escrita. Un ejemplo: 10.200.1.0/24.'];
  if (drv === 'macvlan') {
    if (S.nets.some((n) => n.drv === 'macvlan')) return ['network dm-ens18 is already using parent interface ens18', 'Ya hay una red macvlan sobre esa tarjeta.'];
    const sub = o.sub || LAN;
    if (sub !== LAN) return [`invalid subnet ${sub}`, `Una red macvlan usa la red de verdad del servidor: ${LAN}.`];
    if (o.range && (!okCidr(o.range) || !inNet(o.range.split('/')[0], sub))) return [`invalid ip-range ${o.range}`, `El rango tiene que estar dentro de ${sub}.`];
    S.nets.push({ id: o.id, drv, sub, gw: GW, internal: false, range: o.range ?? '', proj: o.proj ?? '' });
    return null;
  }
  const sub = o.sub || pick(S);
  if (!sub) return ['could not find an available, non-overlapping IPv4 address pool among the defaults to assign to the network', 'Se han acabado las redes del reparto automático.'];
  if (S.nets.some((n) => overlap(n.sub, sub))) return ['invalid pool request: Pool overlaps with other one on this address space', 'Esa subred pisa a otra red de Docker.'];
  S.nets.push({ id: o.id, drv, sub, gw: str(base(sub) + 1), internal: !!o.internal, range: '', proj: o.proj ?? '' });
  return null;
}
export function rmNet(S: Dk, id: string): Err {
  if (isDef(id)) return ['bridge is a pre-defined network and cannot be removed', 'La red bridge viene con Docker: no se puede borrar.'];
  if (!net(S, id)) return [`network ${id} not found`, 'No existe.'];
  if (S.cts.some((c) => c.on && c.nets.some((a) => a.net === id))) return [`error while removing network: network ${id} has active endpoints`, 'Tiene contenedores encendidos. Desconéctalos o páralos antes.'];
  S.nets = S.nets.filter((n) => n.id !== id);
  for (const c of S.cts) c.nets = c.nets.filter((a) => a.net !== id);
  return null;
}
const anyIp = (ip: string) => !ip || ip === '0.0.0.0';
/** ¿puede publicarse ese contenedor? solo si cuelga de un bridge con salida */
export const pubNet = (S: Dk, c: Ct) => c.nets.map((a) => net(S, a.net)).find((n) => n && n.drv === 'bridge' && !n.internal);
export function start(S: Dk, id: string): Err {
  const c = ct(S, id);
  if (!c) return [`No such container: ${id}`, 'No existe.'];
  if (c.on) return null;
  if (c.mode === 'net') {
    for (const p of c.pub) {
      const hit = p.h === 22 || S.cts.some((o) => o !== c && o.on && ((o.mode === 'net' && o.pub.some((q) => q.h === p.h && (anyIp(q.ip) || anyIp(p.ip) || q.ip === p.ip))) || (o.mode === 'host' && IMGS[o.img].port === p.h)));
      if (hit) return [`Bind for ${p.ip || '0.0.0.0'}:${p.h} failed: port is already allocated`, `El puerto ${p.h} del servidor ya está ocupado.`];
    }
    for (const a of c.nets) { const n = net(S, a.net); if (!n) return [`network ${a.net} not found`, `La red ${a.net} ya no existe.`]; a.ip = alloc(S, n); }
  } else if (c.mode === 'host') {
    const p = IMGS[c.img].port;
    if (p && S.cts.some((o) => o !== c && o.on && ((o.mode === 'host' && IMGS[o.img].port === p) || (o.mode === 'net' && o.pub.some((q) => q.h === p))))) return [`bind() to 0.0.0.0:${p} failed (98: Address already in use)`, `En modo host usa el puerto ${p} del servidor, y ya está ocupado.`];
  }
  c.on = true;
  return null;
}
export function stop(S: Dk, id: string) {
  const c = ct(S, id);
  if (!c) return;
  c.on = false;
  for (const a of c.nets) a.ip = '';
}
export interface RunO { id: string; img: ImgId; mode?: Ct['mode']; nets?: string[]; pub?: Pub[]; env?: string; lo?: boolean; proj?: string }
export function run(S: Dk, o: RunO): Err {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(o.id)) return [`Invalid container name (${o.id})`, 'El nombre solo admite letras, números, guiones y puntos.'];
  if (ct(S, o.id)) return [`Conflict. The container name "/${o.id}" is already in use`, `Ya hay un contenedor ${o.id}.`];
  const mode = o.mode ?? 'net';
  const nets = mode === 'net' ? (o.nets?.length ? o.nets : ['bridge']) : [];
  for (const n of nets) if (!net(S, n)) return [`network ${n} not found`, `No existe la red ${n}. Créala antes.`];
  S.cts.push({ id: o.id, img: o.img, on: false, mode, nets: nets.map((n) => ({ net: n, ip: '' })), pub: o.pub ?? [], env: o.env ?? '', lo: !!o.lo, proj: o.proj ?? '' });
  return start(S, o.id);
}
export function rm(S: Dk, id: string) {
  stop(S, id);
  S.cts = S.cts.filter((c) => c.id !== id);
}
/** cambiar puertos, variables o modo obliga a crear el contenedor otra vez */
export function recreate(S: Dk, id: string, o: Partial<Pick<Ct, 'pub' | 'env' | 'lo' | 'mode' | 'nets'>>): Err {
  const c = ct(S, id);
  if (!c) return [`No such container: ${id}`, 'No existe.'];
  stop(S, id);
  Object.assign(c, o);
  if (c.mode !== 'net') c.nets = [];
  else if (!c.nets.length) c.nets = [{ net: 'bridge', ip: '' }];
  return start(S, id);
}
export function connect(S: Dk, nn: string, id: string): Err {
  const c = ct(S, id), n = net(S, nn);
  if (!c) return [`No such container: ${id}`, 'No existe.'];
  if (!n) return [`network ${nn} not found`, 'No existe esa red.'];
  if (c.mode !== 'net') return ['container sharing network namespace with another container or host cannot be connected to any other network', `En modo ${c.mode} no se le pueden añadir redes.`];
  if (c.nets.some((a) => a.net === nn)) return [`endpoint with name ${full(c)} already exists in network ${nn}`, 'Ya está en esa red.'];
  c.nets.push({ net: nn, ip: c.on ? alloc(S, n) : '' });
  return null;
}
export function disconnect(S: Dk, nn: string, id: string): Err {
  const c = ct(S, id);
  if (!c?.nets.some((a) => a.net === nn)) return [`container ${id} is not connected to network ${nn}`, 'No está en esa red.'];
  c.nets = c.nets.filter((a) => a.net !== nn);
  return null;
}

// ---------- mandar algo
export type Code = 'ok' | 'off' | 'name' | 'none' | 'noroute' | 'iso' | 'internal' | 'noarp' | 'lo' | 'noport' | 'pub127' | 'wrongport' | 'bind' | 'ufw' | 'du' | 'clash' | 'mac' | 'closed' | 'app';
export interface Step { p: string; l: string; s: string; d: string }
export interface Res { ok: boolean; code: Code; why: string; st: Step[]; nat: '' | 'dnat' | 'masq'; to: string; sub?: { from: string; r: Res } }
export type Svc = 'ping' | 'tcp';
const esc = (s: string | number) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const b = (s: string) => `<b>${esc(s)}</b>`;
const k = (s: string | number) => `<code>${esc(s)}</code>`;
/** la red de Docker que se come una dirección de fuera */
export const eats = (S: Dk, ip: string) => S.nets.find((n) => n.drv === 'bridge' && inNet(ip, n.sub));
const owner = (S: Dk, ip: string, nn?: string) => S.cts.find((c) => c.on && c.nets.some((a) => a.ip === ip && (!nn || a.net === nn)));
export const published = (S: Dk, h: number) => S.cts.flatMap((c) => (c.on && c.mode === 'net' && pubNet(S, c) ? c.pub.filter((p) => p.h === h).map((p) => ({ c, p, n: pubNet(S, c)! })) : []));
export function duser(S: Dk, src: string, port: number): Rule | undefined {
  return S.du.find((r) => (!r.src || (r.src.includes('/') ? inNet(src, r.src) : r.src === src)) && (!r.port || r.port === port));
}
function send(S: Dk, from: string, ip: string, port: number, depth: number): Res {
  const C = ct(S, from);
  const st: Step[] = [];
  let src = OUT[from] ?? (from === 'srv' || C?.mode === 'host' ? HIP : (C?.nets[0]?.ip ?? ''));
  let dst = ip;
  let nat: Res['nat'] = '';
  const go = (p: string, l = `a ${dst}${svcOf()}`) => void st.push({ p, l, s: src, d: `${dst}${svcOf()}` });
  let dport = port;
  function svcOf() { return dport ? `:${dport}` : ''; }
  const end = (code: Code, why: string): Res => ({ ok: code === 'ok', code, why, st, nat, to: st.at(-1)?.p ?? from });
  /** ha llegado al contenedor: ¿escucha alguien? */
  const land = (t: Ct, how: string): Res => {
    go('c:' + t.id);
    const L = IMGS[t.img].port;
    if (!dport) return end('ok', how);
    if (L !== dport) return end('wrongport', L ? `Llega a ${b(t.id)}, pero al puerto ${k(dport)}, y dentro el programa escucha en el ${k(L)}. El segundo número de ${k('-p')} es el de dentro.` : `Llega a ${b(t.id)}, pero ahí dentro no escucha nadie.`);
    if (t.lo) return end('bind', `Llega a ${b(t.id)}, pero su programa solo escucha en ${k('127.0.0.1')}: solo se atiende a sí mismo. Tiene que escuchar en ${k('0.0.0.0')}.`);
    return app(t, how);
  };
  const app = (t: Ct, how: string): Res => {
    const I = IMGS[t.img];
    if (!t.env || !I.dp || depth > 2) return end('ok', how);
    const [h, p] = t.env.split(':');
    const r = call(S, t.id, h, +(p || I.dp), depth + 1);
    const e = r.ok ? end('ok', how) : end('app', `${b(t.id)} contesta, pero con un <b>error ${t.img === 'nginx' ? 502 : 500}</b>: no consigue hablar con ${k(t.env)}. ${r.why}`);
    return { ...e, sub: { from: t.id, r } };
  };
  /** un puerto del propio servidor */
  const host = (via: 'lo' | 'lan' | 'ct'): Res => {
    if (via !== 'lo') {
      if (S.ufw.on && dport && !S.ufw.allow.includes(dport)) { go('ufw'); return end('ufw', `El paquete es para el propio servidor, y <b>ufw</b> no tiene abierto el ${k(dport)}. Lo tira.`); }
      go('ufw');
    }
    go('host');
    if (!dport) return end('ok', 'El servidor contesta.');
    if (dport === 22) return end('ok', 'Contesta el SSH del servidor.');
    const hc = S.cts.find((c) => c.on && c.mode === 'host' && IMGS[c.img].port === dport);
    if (hc) {
      if (hc.lo && via !== 'lo') return end('bind', `${b(hc.id)} solo escucha en ${k('127.0.0.1')}.`);
      go('c:' + hc.id);
      return app(hc, `${b(hc.id)} está en modo host: usa el puerto ${k(dport)} del servidor, sin NAT.`);
    }
    const P = published(S, dport).find((x) => via === 'lo' || x.p.ip !== '127.0.0.1');
    if (P) { dst = P.c.nets.find((a) => a.net === P.n.id)!.ip; dport = P.p.c; nat = 'dnat'; go('n:' + P.n.id); return land(P.c, `El servidor lo pasa a ${b(P.c.id)}, al puerto ${k(P.p.c)} de dentro.`); }
    if (published(S, dport).length) return end('pub127', `El puerto ${k(dport)} está publicado solo en ${k('127.0.0.1')}: únicamente se llega desde el propio servidor.`);
    return end('noport', `En el puerto ${k(dport)} del servidor no escucha nadie. El contenedor puede estar funcionando, pero no está publicado.`);
  };
  /** sale por la tarjeta hacia fuera */
  const away = (): Res => {
    go('ens', nat === 'masq' ? `de ${HIP}` : `a ${dst}${svcOf()}`);
    go('r1', nat === 'masq' ? `de ${HIP}` : undefined);
    const w = Object.keys(OUT).find((x) => OUT[x] === dst) ?? (/^(10|127|0)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(dst) ? '' : 'inet');
    if (!w) return end('noroute', `R1 no conoce la red de ${k(dst)}.`);
    go(w, nat === 'masq' ? `de ${HIP}` : undefined);
    if (dport && w !== 'inet') return end('closed', `Llega a ${NAMES[w]}, y ahí no hay ningún servicio en el ${k(dport)}.`);
    return end('ok', nat === 'masq' ? `Sale con la dirección del servidor, ${k(HIP)}: Docker hace <b>MASQUERADE</b>. Fuera nadie ve la ${k(C?.nets[0]?.ip ?? '')}.` : 'Llega.');
  };
  const clash = (n: DNet, who: string) => end('clash', `La red ${b(n.id)} de Docker es la ${k(n.sub)}, y ahí dentro cae ${k(who)}. El servidor cree que esa dirección está en su bridge y no manda nada fuera.`);

  // --- desde fuera
  if (from in OUT) {
    if (ip === '127.0.0.1') return end('lo', `${k('localhost')} es la propia máquina desde la que preguntas, no el servidor.`);
    go('r1');
    const E = eats(S, src);
    if (ip === HIP) {
      go('ens');
      const P = dport ? published(S, dport).find((x) => x.p.ip !== '127.0.0.1') : undefined;
      if (P) {
        const R = duser(S, src, dport);
        go('nat');
        dst = P.c.nets.find((a) => a.net === P.n.id)!.ip; dport = P.p.c; nat = 'dnat';
        go('du');
        if (R?.act === 'DROP') return end('du', `Lo para una regla de <b>DOCKER-USER</b>. Es la cadena que Docker te deja para filtrar lo publicado.`);
        go('n:' + P.n.id);
        if (E) { go('c:' + P.c.id); return end('clash', `La petición llega a ${b(P.c.id)}, pero la <b>respuesta</b> se pierde: la red ${b(E.id)} de Docker es la ${k(E.sub)}, y ${k(src)} cae dentro. El servidor la busca en su bridge.`); }
        return land(P.c, `Docker cambia el destino (<b>DNAT</b>): de ${k(`${HIP}:${port}`)} a ${k(`${dst}:${dport}`)}.${S.ufw.on && !S.ufw.allow.includes(port) ? ' Y ufw, que tenía ese puerto cerrado, <b>ni se ha enterado</b>.' : ''}`);
      }
      const r = host('lan');
      if (r.ok && E) return end('clash', `El servidor recibe la petición, pero la <b>respuesta</b> se pierde: la red ${b(E.id)} de Docker es la ${k(E.sub)}, y ${k(src)} cae dentro.`);
      return r;
    }
    const M = S.nets.find((n) => n.drv === 'macvlan');
    const t = M && owner(S, ip, M.id);
    if (t) { go('ens'); go('n:' + M!.id); return land(t, `${b(t.id)} tiene su propia dirección en la red de verdad. Ni NAT ni puertos publicados.`); }
    return end('noroute', `R1 no conoce la red de ${k(ip)}: solo existe <b>dentro</b> del servidor. Para entrar hay que publicar un puerto.`);
  }
  // --- el servidor, o un contenedor en modo host
  if (from === 'srv' || C?.mode === 'host') {
    if (ip === '127.0.0.1') return host('lo');
    if (ip === HIP || S.nets.some((n) => n.drv === 'bridge' && n.gw === ip)) return host('lo');
    const n = S.nets.find((x) => x.drv === 'bridge' && inNet(ip, x.sub));
    if (n) {
      src = n.gw;
      go('n:' + n.id);
      const t = owner(S, ip, n.id);
      return t ? land(t, `El servidor tiene una pata en cada bridge (${k(n.gw)}): llega directo.`) : Object.values(OUT).includes(ip) ? clash(n, ip) : end('noarp', `En la red ${b(n.id)} nadie tiene la ${k(ip)}.`);
    }
    const t = owner(S, ip);
    if (t) { go('ens'); return end('mac', `Un servidor no puede hablar con sus propios contenedores <b>macvlan</b>: el paquete sale por la tarjeta y no vuelve a entrar. Desde otra máquina, sí.`); }
    return away();
  }
  // --- un contenedor con sus redes
  if (!C) return end('off', 'No existe.');
  if (ip === '127.0.0.1') {
    if (!dport) return end('ok', 'Se contesta a sí mismo.');
    const L = IMGS[C.img].port;
    return L === dport ? end('ok', 'Es su propio puerto.') : end('lo', `Dentro de un contenedor, ${k('localhost')} es <b>el propio contenedor</b>. En ${b(C.id)} nadie escucha en el ${k(dport)}.`);
  }
  if (C.mode === 'none' || !C.nets.length) return end('none', `${b(C.id)} no tiene red: solo su ${k('localhost')}.`);
  const here = C.nets.find((a) => inNet(ip, net(S, a.net)!.sub));
  if (here) {
    const n = net(S, here.net)!;
    src = here.ip;
    if (ip === here.ip) return land(C, 'Se contesta a sí mismo.');
    go('n:' + n.id);
    if (n.drv === 'macvlan') {
      if (ip === HIP) return end('mac', 'Un contenedor <b>macvlan</b> no puede hablar con su propio servidor. Con los demás, sí.');
      const t = owner(S, ip, n.id);
      return t ? land(t, 'Están en la misma red de verdad.') : ip === GW ? end('ok', 'Contesta R1.') : end('noarp', `Nadie tiene la ${k(ip)}.`);
    }
    if (ip === n.gw) return host('ct');
    const t = owner(S, ip, n.id);
    if (t) return land(t, `Están en la misma red, ${b(n.id)}: van directos por su bridge.`);
    return Object.values(OUT).includes(ip) ? clash(n, ip) : end('noarp', `En la red ${b(n.id)} nadie tiene la ${k(ip)}.`);
  }
  const way = C.nets.map((a) => ({ a, n: net(S, a.net)! })).find((x) => !x.n.internal);
  if (!way) { src = C.nets[0].ip; go('n:' + C.nets[0].net); return end('internal', `La red ${b(C.nets[0].net)} es <b>internal</b>: no tiene salida.`); }
  src = way.a.ip;
  go('n:' + way.n.id, `de ${src}`);
  if (way.n.drv === 'macvlan') {
    if (ip === HIP) return end('mac', 'Un contenedor <b>macvlan</b> no puede hablar con su propio servidor.');
    return away();
  }
  if (ip === HIP) return host('ct');
  const o = S.nets.find((n) => n.drv === 'bridge' && inNet(ip, n.sub));
  if (o) return owner(S, ip, o.id) ? end('iso', `${b(C.id)} está en ${b(way.n.id)} y ese contenedor en ${b(o.id)}. Docker <b>no deja pasar</b> de una red a otra.`) : clash(o, ip);
  go('du', `de ${src}`);
  go('nat', `de ${src}`);
  nat = 'masq';
  return away();
}
/** quién es ese nombre, visto desde ahí */
export function resolve(S: Dk, from: string, name: string): { ip: string; why?: string } {
  if (name === 'localhost') return { ip: '127.0.0.1' };
  if (okIp(name)) return { ip: name };
  const C = ct(S, from);
  const t = byName(S, name);
  if (!C || C.mode === 'host') return t ? { ip: '', why: `Los nombres de los contenedores solo los conoce el DNS de Docker, y ${C ? b(C.id) + ', en modo host,' : from === 'srv' ? 'el servidor' : NAMES[from]} no lo usa.` } : name === 'srv' ? { ip: HIP } : { ip: /\.\w{2,}$/.test(name) ? INET : '', why: `Nadie conoce ${k(name)}.` };
  if (C.mode === 'none') return { ip: '', why: `${b(C.id)} no tiene red.` };
  if (t) {
    if (t === C) return { ip: C.nets[0].ip };
    const sh = C.nets.find((a) => !isDef(a.net) && t.nets.some((x) => x.net === a.net));
    if (sh && t.on) return { ip: t.nets.find((x) => x.net === sh.net)!.ip };
    if (sh) return { ip: '', why: `${b(t.id)} está apagado, y Docker quita su nombre.` };
    if (C.nets.some((a) => isDef(a.net)) && t.nets.some((a) => isDef(a.net))) return { ip: '', why: `En la red ${b('bridge')} de siempre <b>no hay DNS</b> entre contenedores. En una red creada por ti, sí.` };
    return { ip: '', why: `${b(C.id)} y ${b(t.id)} no comparten ninguna red, así que el DNS de Docker no le dice quién es.` };
  }
  if (/\.\w{2,}$/.test(name)) return C.nets.some((a) => !net(S, a.net)!.internal) ? { ip: INET } : { ip: '', why: 'Su red es internal: no hay salida para preguntar.' };
  return { ip: '', why: `El DNS de Docker no conoce ningún ${k(name)}.` };
}
export function call(S: Dk, from: string, h: string, port: number, depth = 0): Res {
  const bad = (code: Code, why: string): Res => ({ ok: false, code, why, st: [], nat: '', to: from });
  const C = ct(S, from);
  if (C && !C.on) return bad('off', `${b(C.id)} está apagado.`);
  const r = resolve(S, from, h);
  if (!r.ip) return bad('name', r.why ?? 'No se conoce ese nombre.');
  return send(S, from, r.ip, port, depth);
}
/** destinos: n:web (por su nombre), i:web (por su dirección), h:8080 (el servidor), l:5432 (localhost), pc, bib, srv, inet */
export function go(S: Dk, from: string, to: string, svc: Svc = 'tcp', port = 0): Res {
  const [kd, id] = [to.slice(0, 2), to.slice(2)];
  const bad = (code: Code, why: string): Res => ({ ok: false, code, why, st: [], nat: '', to: from });
  if (kd === 'h:') return call(S, from, HIP, svc === 'ping' ? 0 : +id);
  if (kd === 'l:') return call(S, from, 'localhost', svc === 'ping' ? 0 : +id);
  if (kd === 'n:' || kd === 'i:') {
    const t = ct(S, id);
    if (!t) return bad('off', 'Ese contenedor no existe.');
    const p = svc === 'ping' ? 0 : port || IMGS[t.img].port || 80;
    if (kd === 'n:') return call(S, from, id, p);
    if (!t.on) return bad('off', `${b(id)} está apagado: no tiene dirección.`);
    if (t.mode === 'none') return bad('none', `${b(id)} no tiene red: no hay dirección a la que ir.`);
    if (t.mode === 'host') return call(S, from, HIP, p);
    const C = ct(S, from);
    const sh = t.nets.find((a) => C?.nets.some((x) => x.net === a.net)) ?? t.nets[0];
    return call(S, from, sh.ip, p);
  }
  return call(S, from, to === 'srv' ? HIP : OUT[to], svc === 'ping' ? 0 : port || (to === 'srv' ? 22 : 443));
}
export function record(S: Dk, r: Res) {
  const put = (x: Res) => {
    for (const s of x.st) {
      const i = s.p === 'ens' ? 'ens18' : s.p.startsWith('n:') ? brName(net(S, s.p.slice(2))!) : '';
      if (i) S.cap.push({ i, s: s.l.startsWith('de ') ? s.l.slice(3) : s.s, d: s.d, ok: x.ok });
    }
    if (x.sub) put(x.sub.r);
  };
  put(r);
  S.cap = S.cap.slice(-40);
}

// ---------- lo que se ve en el servidor
export function natText(S: Dk): string[] {
  const br = S.nets.filter((n) => n.drv === 'bridge');
  return [
    '-A PREROUTING -m addrtype --dst-type LOCAL -j DOCKER',
    ...br.filter((n) => !n.internal).map((n) => `-A POSTROUTING -s ${n.sub} ! -o ${brName(n)} -j MASQUERADE`),
    ...S.cts.filter((c) => c.on && c.mode === 'net').flatMap((c) => { const n = pubNet(S, c); return n ? c.pub.map((p) => `-A DOCKER ${p.ip && p.ip !== '0.0.0.0' ? `-d ${p.ip}/32 ` : ''}! -i ${brName(n)} -p tcp --dport ${p.h} -j DNAT --to-destination ${c.nets.find((a) => a.net === n.id)!.ip}:${p.c}`) : []; }),
  ];
}
export const ruleText = (r: Rule) => `-i ens18${r.src ? ` -s ${r.src}` : ''}${r.port ? ` -p tcp -m conntrack --ctorigdstport ${r.port}` : ''} -j ${r.act}`;
export const duText = (S: Dk) => (S.du.length ? ['-A DOCKER-USER -m conntrack --ctstate RELATED,ESTABLISHED -j RETURN', ...S.du.map((r) => '-A DOCKER-USER ' + ruleText(r))] : []);
export const pubText = (p: Pub) => `${p.ip && p.ip !== '0.0.0.0' ? p.ip + ':' : ''}${p.h}:${p.c}`;
export function parsePub(s: string): Pub | null {
  const m = /^(?:(\d+\.\d+\.\d+\.\d+):)?(\d+):(\d+)(?:\/tcp)?$/.exec(s.trim());
  if (!m || +m[2] < 1 || +m[2] > 65535 || +m[3] < 1 || +m[3] > 65535 || (m[1] && !okIp(m[1]))) return null;
  return { ip: m[1] && m[1] !== '0.0.0.0' ? m[1] : '', h: +m[2], c: +m[3] };
}
export const runText = (c: Ct) => `docker run -d --name ${c.id}${c.mode !== 'net' ? ` --network ${c.mode}` : c.nets[0] && !isDef(c.nets[0].net) ? ` --network ${c.nets[0].net}` : ''}${c.mode === 'net' ? c.pub.map((p) => ` -p ${pubText(p)}`).join('') : ''}${c.env ? ` -e ${IMGS[c.img].env}=${c.env}` : ''}${c.lo ? ' -e HOST=127.0.0.1' : ''} ${IMGS[c.img].img}${c.img === 'alpine' ? ' sleep infinity' : ''}`;
