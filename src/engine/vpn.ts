// Módulo 24: el campus, una cafetería, un móvil y una sede, unidos con WireGuard e IPsec. TS puro.
// Se sigue el paquete salto a salto y se apunta cómo va envuelto en cada cable.
import { sameNet, isIp } from './term/net';
import { owner, parseWg, pubOf, genKey, type Peer, type WgCfg } from './wg';

export type WId = 'vpn' | 'casa' | 'movil';
export type RId = 'r1' | 'r2';
export type What = 'ping' | 'http' | 'ssh';
export type Permit = 'ike' | 'natt' | 'esp' | 'gre' | 'wg';
export interface Wg { key: string; conf: string; up: boolean }
export interface Route { net: string; len: number; via?: string; dev?: 'Tunnel0' }
export interface Tun { on: boolean; ip?: string; len?: number; src: boolean; dst?: string; mode: 'gre' | 'ipsec'; prot: boolean }
export interface Cry { kr?: string; peer?: string; psk?: string; pf?: string; match?: string; auth: { r: boolean; l: boolean }; pkr?: string; set?: string; enc: string; integ: string; group: number; ts: string }
export interface Rt { tun: Tun; cry: Cry; routes: Route[]; pf: boolean; acl: { on: boolean; permit: Permit[] }; enc: number; dec: number; mode: string }
export interface Wrap { k: 'wg' | 'esp' | 'gre'; src: string; dst: string; enc: boolean }
export interface Leg { a: string; b: string; src: string; dst: string; wrap?: Wrap; what: What; reply: boolean }
export type Tap = 'cafe' | 'net' | 'campus';
export interface Frame extends Leg { n: number; tap: Tap; hs?: boolean }
export interface Vpn { v: 1; lan: '192.168.1' | '10.34.30'; wg: Record<WId, Wg>; gen: number; fwd: boolean; r1: Rt; r2: Rt; cap: Frame[]; seq: number; term: string }
export type Res = 'ok' | 'private' | 'nohost' | 'clash' | 'hs' | 'allowed' | 'nofwd' | 'noback' | 'sleep' | 'nokey' | 'tun' | 'refused' | 'closed' | 'self';

export const PUB = { r1: '203.0.113.2', r2: '198.51.100.2', cafe: '198.51.100.77', op: '198.51.100.140' } as const;
export const WEB = '192.0.2.80';
export const SRV = '10.34.30.5';
export const PORT = 51820;
export interface Host { id: string; name: string; ip: string; kind: 'pc' | 'laptop' | 'phone' | 'server' | 'cloud'; r: string; open: What[] }
export const HOSTS: Host[] = [
  { id: 'casa', name: 'Portátil de un profesor', ip: '', kind: 'laptop', r: 'cafe', open: ['ssh'] },
  { id: 'movil', name: 'Móvil de guardia', ip: '100.72.8.9', kind: 'phone', r: 'op', open: [] },
  { id: 'vpn', name: 'Servidor VPN', ip: SRV, kind: 'server', r: 'r1', open: ['ssh'] },
  { id: 'moodle', name: 'Moodle', ip: '10.34.30.20', kind: 'server', r: 'r1', open: ['http', 'ssh'] },
  { id: 'aula', name: 'PC del aula', ip: '10.34.10.21', kind: 'pc', r: 'r1', open: ['ssh'] },
  { id: 'sede', name: 'PC de la sede', ip: '10.35.10.15', kind: 'pc', r: 'r2', open: ['ssh'] },
  { id: 'web', name: 'example.com', ip: WEB, kind: 'cloud', r: 'isp', open: ['http'] },
];
export const host = (id: string) => HOSTS.find((h) => h.id === id);
export const lanIp = (N: Vpn, id: string) => (id === 'casa' ? `${N.lan}.50` : (host(id)?.ip ?? ''));
export const WNAME: Record<WId, string> = { casa: 'Portátil', movil: 'Móvil', vpn: 'Servidor' };
export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
export const isPriv = (ip: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip);

const rt = (): Rt => ({ tun: { on: false, src: false, mode: 'gre', prot: false }, cry: { auth: { r: false, l: false }, enc: 'aes-cbc-256', integ: 'sha256', group: 19, ts: 'esp-gcm 256' }, routes: [], pf: false, acl: { on: false, permit: [] }, enc: 0, dec: 0, mode: 'exec' });
export function blankNet(): Vpn {
  const w = (id: WId): Wg => ({ key: genKey(id, 0), conf: '', up: false });
  return { v: 1, lan: '192.168.1', wg: { vpn: w('vpn'), casa: w('casa'), movil: w('movil') }, gen: 1, fwd: false, r1: rt(), r2: rt(), cap: [], seq: 0, term: 'casa' };
}
/** la configuración que está funcionando, o null si está apagada o el fichero tiene errores */
export function running(N: Vpn, id: WId): WgCfg | null {
  const w = N.wg[id];
  if (!w.up) return null;
  const { cfg, errs } = parseWg(w.conf);
  return errs.length ? null : cfg;
}
/** la dirección dentro del túnel, esté o no levantado */
export const wgIp = (N: Vpn, id: WId) => running(N, id)?.addr?.ip ?? null;
export const dstOf = (N: Vpn, id: string): string | null => (id === 'casa' || id === 'movil' ? wgIp(N, id) : id === 'r1' || id === 'r2' ? PUB[id] : host(id)?.ip || null);

const c = (s: string) => `<code>${s}</code>`;
export type HsCode = 'ok' | 'noep' | 'epriv' | 'epwrong' | 'acl' | 'nopf' | 'port' | 'srvdown' | 'badpub' | 'nopeer';
/** el saludo de WireGuard entre un cliente y el servidor */
export function handshake(N: Vpn, id: 'casa' | 'movil', p?: Peer): { ok: boolean; code: HsCode; why: string } {
  const me = running(N, id);
  const peer = p ?? me?.peers[0];
  const no = (code: HsCode, why: string) => ({ ok: false, code, why });
  if (!me || !peer) return no('noep', 'WireGuard no está levantado o no tiene ningún [Peer].');
  if (!peer.ep) return no('noep', 'Falta <b>Endpoint</b>: el cliente no sabe a qué dirección de Internet llamar.');
  if (peer.ep.ip !== PUB.r1) return isPriv(peer.ep.ip) ? no('epriv', `El Endpoint es ${c(peer.ep.ip)}, una dirección <b>privada</b>: desde Internet no se llega. Tiene que ser la pública de R1.`) : no('epwrong', `El Endpoint es ${c(peer.ep.ip)}, y ahí no hay ningún servidor VPN.`);
  if (N.r1.acl.on && !N.r1.acl.permit.includes('wg')) return no('acl', `El filtro de R1 tira lo que llega por ${c('udp ' + PORT)}. WireGuard no avisa: solo hay silencio.`);
  if (!N.r1.pf || peer.ep.port !== PORT) return no(N.r1.pf ? 'port' : 'nopf', N.r1.pf ? `El Endpoint llama al puerto ${peer.ep.port}, y R1 solo pasa el ${PORT}.` : `La llamada llega a R1, pero R1 no la pasa a ${c(SRV)}: falta el <b>reenvío de puerto</b>.`);
  const s = running(N, 'vpn');
  if (!s) return no('srvdown', 'En el servidor, WireGuard está apagado.');
  if (s.port !== PORT) return no('port', `El servidor no escucha en el puerto ${PORT}: revisa su ${c('ListenPort')}.`);
  if (peer.pub !== pubOf(s.priv)) return no('badpub', 'El cliente tiene apuntada una clave pública que <b>no es la del servidor</b>. El servidor no entiende el saludo y calla.');
  if (!s.peers.some((x) => x.pub === pubOf(me.priv))) return no('nopeer', 'El servidor <b>no conoce la clave pública</b> de este equipo: no la tiene en ningún [Peer]. Y no contesta a desconocidos.');
  return { ok: true, code: 'ok', why: 'Se han reconocido por sus claves.' };
}

export type TunCode = 'ok' | 'off' | 'dst' | 'mode' | 'noprot' | 'acl-ike' | 'prof' | 'nokey' | 'ike' | 'psk' | 'ts' | 'acl-esp' | 'acl-gre';
export interface TunSt { code: TunCode; ike: boolean; sa: boolean; up: boolean; enc: boolean; k: 'gre' | 'esp'; why: string; log: string }
const other = (r: RId): RId => (r === 'r1' ? 'r2' : 'r1');
/** qué le falta a la parte de IKEv2 de un router */
export function cryGap(N: Vpn, r: RId): string | null {
  const x = N[r].cry;
  const R = r.toUpperCase();
  if (!x.kr || !x.psk || !x.peer) return `A ${R} le falta la clave compartida (${c('crypto ikev2 keyring')}).`;
  if (!x.pf) return `A ${R} le falta el perfil de IKEv2 (${c('crypto ikev2 profile')}).`;
  if (!x.match || !x.auth.r || !x.auth.l || !x.pkr) return `El perfil de IKEv2 de ${R} está a medias: necesita match, las dos authentication y el keyring.`;
  if (x.pkr !== x.kr) return `El perfil de ${R} busca el keyring ${c(x.pkr)}, y se llama ${c(x.kr)}.`;
  if (x.set !== x.pf) return `En ${R}, el perfil de IPsec no usa el de IKEv2 (${c('set ikev2-profile')}).`;
  return null;
}
export function tunnel(N: Vpn): TunSt {
  const [a, b] = [N.r1, N.r2];
  const st = (code: TunCode, why: string, log = '', o: Partial<TunSt> = {}): TunSt => ({ code, ike: false, sa: false, up: false, enc: true, k: 'esp', why, log, ...o });
  for (const r of ['r1', 'r2'] as RId[]) {
    const t = N[r].tun;
    if (!t.on || !t.ip || !t.src || !t.dst) return st('off', !t.on ? `En ${r.toUpperCase()} no hay ${c('Tunnel0')}.` : `Al ${c('Tunnel0')} de ${r.toUpperCase()} le falta ${!t.ip ? 'su dirección' : !t.src ? 'tunnel source' : 'tunnel destination'}.`);
    if (t.dst !== PUB[other(r)]) return st('dst', `El túnel de ${r.toUpperCase()} apunta a ${c(t.dst)}, y el otro lado es ${c(PUB[other(r)])}.`);
  }
  const kind = (t: Tun) => t.mode + (t.prot ? '+' : '');
  for (const r of ['r1', 'r2'] as RId[]) if (kind(N[r].tun) === 'ipsec') return st('noprot', `El túnel de ${r.toUpperCase()} es de modo IPsec, pero le falta ${c('tunnel protection')}: no se levanta.`);
  if (kind(a.tun) !== kind(b.tun)) return st('mode', `Los dos lados no hacen lo mismo: R1 usa ${a.tun.mode === 'gre' ? 'GRE' : 'IPsec'}${a.tun.prot ? ' con cifrado' : ' sin cifrar'} y R2, ${b.tun.mode === 'gre' ? 'GRE' : 'IPsec'}${b.tun.prot ? ' con cifrado' : ' sin cifrar'}.`);
  const has = (p: Permit) => !a.acl.on || a.acl.permit.includes(p);
  if (!a.tun.prot) {
    const g = { up: true, enc: false, k: 'gre' as const };
    return has('gre') ? st('ok', 'Túnel GRE levantado. <b>No cifra nada</b>: solo envuelve.', '', g) : st('acl-gre', 'El filtro de R1 tira el GRE que llega de R2.', '', g);
  }
  if (!has('ike')) return st('acl-ike', `El filtro de R1 tira ${c('udp 500')}: los routers no pueden ni empezar a hablar.`, '%IKEV2-3-NEG_ABORT: Negotiation aborted due to ERROR: Maximum number of retransmissions reached');
  for (const r of ['r1', 'r2'] as RId[]) {
    const g = cryGap(N, r);
    if (g) return st('prof', g, '%IKEV2-3-NEG_ABORT: Negotiation aborted due to ERROR: Failed to locate an item in the database');
    if (N[r].cry.peer !== PUB[other(r)] || N[r].cry.match !== PUB[other(r)]) return st('nokey', `En ${r.toUpperCase()}, el keyring o el perfil hablan de otra dirección, no de ${c(PUB[other(r)])}.`, '%IKEV2-3-NEG_ABORT: Negotiation aborted due to ERROR: Failed to locate an item in the database');
  }
  const [x, y] = [a.cry, b.cry];
  if (x.enc !== y.enc || x.integ !== y.integ || x.group !== y.group) return st('ike', `No se ponen de acuerdo en la <b>fase 1</b>: ${x.enc !== y.enc ? `cifrado (${x.enc} y ${y.enc})` : x.integ !== y.integ ? `integridad (${x.integ} y ${y.integ})` : `grupo (${x.group} y ${y.group})`}.`, '%IKEV2-3-NEG_ABORT: Negotiation aborted due to ERROR: Received no proposal chosen notify');
  if (x.psk !== y.psk) return st('psk', 'Coinciden en el cifrado, pero la <b>clave compartida</b> no es la misma en los dos.', '%IKEV2-3-NEG_ABORT: Negotiation aborted due to ERROR: Auth exchange failed');
  if (x.ts !== y.ts) return st('ts', `La fase 1 va, pero en la <b>fase 2</b> cada uno quiere cifrar los datos a su manera: ${c(x.ts)} y ${c(y.ts)}.`, '%IKEV2-3-NEG_ABORT: Negotiation aborted due to ERROR: Received no proposal chosen notify (Child SA)', { ike: true });
  if (!has('esp')) return st('acl-esp', `Todo está negociado, pero el filtro de R1 tira ${c('esp')}: los datos que llegan de R2 no entran.`, '', { ike: true, sa: true, up: true });
  return st('ok', 'Túnel IPsec levantado y cifrando.', '%LINEPROTO-5-UPDOWN: Line protocol on Interface Tunnel0, changed state to up', { ike: true, sa: true, up: true });
}
export interface RibE { code: 'C' | 'S' | 'S*'; net: string; len: number; via?: string; dev: string }
const CON: Record<RId, [string, number, string][]> = {
  r1: [['10.34.10.0', 24, 'GigabitEthernet0/0'], ['10.34.30.0', 24, 'GigabitEthernet0/2'], ['203.0.113.0', 30, 'GigabitEthernet0/3']],
  r2: [['10.35.10.0', 24, 'GigabitEthernet0/0'], ['198.51.100.0', 30, 'GigabitEthernet0/1']],
};
export function rib(N: Vpn, r: RId): RibE[] {
  const up = tunnel(N).up;
  const t = N[r].tun;
  const o: RibE[] = [{ code: 'S*', net: '0.0.0.0', len: 0, via: r === 'r1' ? '203.0.113.1' : '198.51.100.1', dev: r === 'r1' ? 'GigabitEthernet0/3' : 'GigabitEthernet0/1' }];
  for (const [net, len, dev] of CON[r]) o.push({ code: 'C', net, len, dev });
  if (up && t.ip) o.push({ code: 'C', net: t.ip.replace(/\d+$/, (x) => String(+x & ~3)), len: t.len ?? 30, dev: 'Tunnel0' });
  for (const s of N[r].routes) {
    const viaTun = s.dev === 'Tunnel0' || (!!s.via && !!t.ip && sameNet(s.via, t.ip, t.len ?? 30));
    if (viaTun && !up) continue;
    const con = o.find((x) => x.code === 'C' && s.via && sameNet(s.via, x.net, x.len));
    if (!viaTun && !con) continue;
    o.push({ code: 'S', net: s.net, len: s.len, via: s.via, dev: viaTun ? 'Tunnel0' : con!.dev });
  }
  return o;
}
export const lookup = (t: RibE[], ip: string) => t.filter((x) => sameNet(ip, x.net, x.len)).sort((a, b) => b.len - a.len)[0];

interface Pk { src: string; dst: string }
interface Ctx { nat: { at: string; priv: string; pub: string }[]; sess: string[]; what: What; reply: boolean }
export interface Way { path: string[]; legs: Leg[]; res: Res; sub?: string; why: string; src: string }
const at30: Record<string, string> = { '10.34.30.5': 'vpn', '10.34.30.20': 'moodle' };
/** sigue un paquete desde un equipo hasta donde llegue */
function walk(N: Vpn, from: string, p0: Pk, x: Ctx): Way {
  const p = { ...p0 };
  const legs: Leg[] = [];
  const path = [from];
  let cur = from;
  let inWg = false;
  const go = (b: string, wrap?: Wrap) => {
    legs.push({ a: cur, b, src: p.src, dst: p.dst, wrap, what: x.what, reply: x.reply });
    path.push(b);
    cur = b;
  };
  const end = (res: Res, why: string, sub?: string): Way => ({ path, legs, res, why, sub, src: p.src });
  const nat = (at: string, pub: string) => {
    if (!x.reply) x.nat.push({ at, priv: p.src, pub });
    p.src = pub;
  };
  /** al volver, cada NAT deshace lo que hizo */
  const undo = (at: string) => {
    const e = x.reply ? x.nat.find((n) => n.at === at && n.pub === p.dst) : undefined;
    if (e) p.dst = e.priv;
    return !!e;
  };
  for (let hop = 0; hop < 14; hop++) {
    if (cur === 'casa' || cur === 'movil') {
      const id = cur as 'casa' | 'movil';
      const rtr = id === 'casa' ? 'cafe' : 'op';
      const w = running(N, id);
      if (hop > 0) return p.dst === lanIp(N, id) || p.dst === w?.addr?.ip ? end('ok', '') : end('nohost', 'No es para este equipo.');
      const o = w ? owner(w, p.dst) : null;
      const inLan = id === 'casa' && sameNet(p.dst, `${N.lan}.0`, 24);
      if (w && o && (!inLan || o.len > 24)) {
        const h = handshake(N, id, o.p);
        const W = (src: string, dst: string): Wrap => ({ k: 'wg', src, dst, enc: true });
        const me = lanIp(N, id);
        const pub = PUB[rtr];
        const ep = o.p.ep?.ip ?? '';
        if (h.code === 'noep') return end('hs', h.why, h.code);
        go(rtr, W(me, ep));
        go('isp', W(pub, ep));
        if (h.code === 'epriv' || h.code === 'epwrong') return end('hs', h.why, h.code);
        go('r1', W(pub, ep));
        if (h.code === 'acl' || h.code === 'nopf' || (h.code === 'port' && o.p.ep!.port !== PORT)) return end('hs', h.why, h.code);
        go('vpn', W(pub, SRV));
        if (!h.ok) return end('hs', h.why, h.code);
        x.sess.push(id);
        inWg = true;
        const s = running(N, 'vpn')!;
        const own = owner(s, p.src);
        if (!own || own.p.pub !== pubOf(w.priv)) return end('allowed', `El servidor descifra el paquete y ve que viene de ${c(p.src)}. Esa dirección <b>no está en los AllowedIPs</b> que tiene apuntados para este equipo, así que lo tira.`);
        continue;
      }
      if (inLan) return end(N.lan === '10.34.30' ? 'clash' : 'nohost', N.lan === '10.34.30' ? `La cafetería usa también ${c('10.34.30.0/24')}. El portátil cree que ${c(p.dst)} está <b>ahí mismo</b>, en su Wi-Fi, y no lo mete en el túnel.` : 'Lo busca en la Wi-Fi de la cafetería, y ahí no está.');
      go(rtr);
      continue;
    }
    if (cur === 'cafe' || cur === 'op') {
      const cli = cur === 'cafe' ? 'casa' : 'movil';
      if (path.at(-2) === cli) {
        nat(cur, PUB[cur]);
        go('isp');
        continue;
      }
      if (undo(cur)) {
        go(cli);
        continue;
      }
      return end('closed', 'El router de la cafetería no sabe para quién es.');
    }
    if (cur === 'isp') {
      if (isPriv(p.dst)) return end('private', `${c(p.dst)} es una dirección <b>privada</b>: en Internet no hay camino hasta ella, y el proveedor tira el paquete.`);
      const to = ({ [PUB.r1]: 'r1', [PUB.r2]: 'r2', [PUB.cafe]: 'cafe', [PUB.op]: 'op', [WEB]: 'web' } as Record<string, string>)[p.dst];
      if (!to) return end('nohost', `Nadie contesta en ${c(p.dst)}.`);
      go(to);
      continue;
    }
    if (cur === 'web' || cur === 'moodle' || cur === 'aula' || cur === 'sede') {
      if (hop > 0) return p.dst === lanIp(N, cur) ? end('ok', '') : end('nohost', `Nadie contesta en ${c(p.dst)}.`);
      go(cur === 'web' ? 'isp' : cur === 'sede' ? 'r2' : cur === 'moodle' && at30[p.dst] === 'vpn' ? 'vpn' : 'r1');
      continue;
    }
    if (cur === 'vpn') {
      const s = running(N, 'vpn');
      if (hop > 0) {
        undo('vpn');
        if (p.dst === SRV || p.dst === s?.addr?.ip) return end('ok', '');
        if (!N.fwd) return end('nofwd', `El servidor VPN recibe un paquete para ${c(p.dst)}, que no es él, y lo tira: <b>no reenvía</b>. Falta ${c('net.ipv4.ip_forward=1')}.`);
      }
      const o = s ? owner(s, p.dst) : null;
      if (s && o && (o.len > 24 || !sameNet(p.dst, '10.34.30.0', 24))) {
        const cli = (['casa', 'movil'] as const).find((i) => pubOf(N.wg[i].key) === o.p.pub || (running(N, i) && pubOf(running(N, i)!.priv) === o.p.pub));
        const w = cli ? running(N, cli) : null;
        const h = cli && w ? handshake(N, cli, w.peers.find((q) => q.pub === pubOf(s.priv))) : null;
        const pr = w?.peers.find((q) => q.pub === pubOf(s.priv));
        if (!cli || !w || !h?.ok) return end('sleep', `El servidor sabe que ${c(p.dst)} va por el túnel, pero ese equipo no está conectado: no tiene a dónde mandarlo.`);
        if (!x.sess.includes(cli) && !pr?.ka) return end('sleep', `${WNAME[cli]} lleva un rato callado, y su router ya <b>ha olvidado el hueco</b> en el NAT. Lo que manda el servidor no entra. Con ${c('PersistentKeepalive = 25')} no pasaría.`);
        const rtr = cli === 'casa' ? 'cafe' : 'op';
        const W = (src: string, dst: string): Wrap => ({ k: 'wg', src, dst, enc: true });
        go('r1', W(SRV, PUB[rtr]));
        go('isp', W(PUB.r1, PUB[rtr]));
        go(rtr, W(PUB.r1, PUB[rtr]));
        go(cli, W(PUB.r1, lanIp(N, cli)));
        const back = owner(w, p.src);
        if (!back || back.p !== pr) return end('allowed', `${WNAME[cli]} descifra un paquete que viene de ${c(p.src)}, y esa dirección no está en sus AllowedIPs: lo tira.`);
        return p.dst === w.addr?.ip ? end('ok', '') : end('nohost', `El paquete para ${c(p.dst)} acaba en ${WNAME[cli]}, que tiene otra dirección.`);
      }
      if (s?.addr && sameNet(p.dst, s.addr.ip, s.addr.len)) return end('nokey', `En el servidor, ${c(p.dst)} no es de ningún [Peer]: no hay clave con la que cifrarlo.`);
      if (inWg && s?.masq && !x.reply) nat('vpn', SRV);
      const l = at30[p.dst];
      go(l && l !== 'vpn' ? l : 'r1');
      continue;
    }
    if (cur === 'r1' || cur === 'r2') {
      const r = cur as RId;
      const mine = r === 'r1' ? [PUB.r1, '10.34.10.1', '10.34.30.1'] : [PUB.r2, '10.35.10.1'];
      const undone = undo(r);
      if (hop > 0 && !undone && (mine.includes(p.dst) || p.dst === N[r].tun.ip)) return path.at(-2) === 'isp' && !x.reply ? end('closed', `${r.toUpperCase()} no deja entrar eso desde Internet.`) : end('ok', '');
      const lost = N[r].routes.find((s) => s.dev === 'Tunnel0' && sameNet(p.dst, s.net, s.len));
      const e = lookup(rib(N, r), p.dst);
      const T = tunnel(N);
      if (lost && !T.up) return end('tun', T.why, T.code);
      if (e.dev === 'Tunnel0') {
        const o = other(r);
        const W: Wrap = { k: T.k, src: PUB[r], dst: PUB[o], enc: T.enc };
        go('isp', W);
        go(o, W);
        if (r === 'r2' && (T.code === 'acl-esp' || T.code === 'acl-gre')) return end('tun', T.why, T.code);
        continue;
      }
      if (e.dev === 'GigabitEthernet0/3' || (r === 'r2' && e.dev === 'GigabitEthernet0/1')) {
        if (isPriv(p.src) && !isPriv(p.dst)) nat(r, PUB[r]);
        go('isp');
        continue;
      }
      if (e.via) {
        if (e.via !== SRV) return end('nohost', `R1 manda el paquete a ${c(e.via)}, que no es un router.`);
        if (path.at(-2) === 'vpn') return end('nohost', 'El paquete da vueltas entre R1 y el servidor VPN.');
        go('vpn');
        continue;
      }
      const l = HOSTS.find((h) => h.ip === p.dst && h.r === r)?.id;
      if (!l) return end('nohost', `Nadie contesta en ${c(p.dst)}.`);
      go(l);
      continue;
    }
  }
  return end('nohost', 'El paquete da vueltas sin llegar.');
}
export interface Trip { from: string; dst: string; to?: string; what: What; ok: boolean; res: Res; sub?: string; why: string; go: Way; back?: Way; seen: string; wg: boolean }
const srcOf = (N: Vpn, from: string, dst: string) => {
  if (from === 'casa' || from === 'movil') {
    const w = running(N, from);
    const o = w ? owner(w, dst) : null;
    return o && !(from === 'casa' && sameNet(dst, `${N.lan}.0`, 24) && o.len <= 24) ? (w!.addr?.ip ?? '') : lanIp(N, from);
  }
  if (from === 'vpn') {
    const s = running(N, 'vpn');
    return s?.addr && sameNet(dst, s.addr.ip, s.addr.len) ? s.addr.ip : SRV;
  }
  return from === 'r1' ? '10.34.10.1' : from === 'r2' ? '10.35.10.1' : lanIp(N, from);
};
const nm = (id: string) => host(id)?.name ?? id.toUpperCase();
export function trip(N: Vpn, from: string, dst: string, what: What, rec = false): Trip {
  const x: Ctx = { nat: [], sess: [], what, reply: false };
  const src = srcOf(N, from, dst);
  const go = walk(N, from, { src, dst }, x);
  const end = go.path.at(-1)!;
  const base = { from, dst, what, go, seen: go.src, wg: go.legs.some((l) => l.wrap?.k === 'wg') };
  let t: Trip;
  if (dst === src) t = { ...base, ok: false, res: 'self', why: 'Es él mismo.' };
  else if (go.res !== 'ok') t = { ...base, ok: false, res: go.res, sub: go.sub, why: go.why };
  else {
    const h = host(end);
    const back = walk(N, end, { src: dst, dst: go.src }, { ...x, reply: true });
    const how = [...new Set(go.legs.filter((l) => l.wrap).map((l) => (l.wrap!.k === 'wg' ? 'WireGuard' : l.wrap!.k === 'esp' ? 'IPsec' : 'GRE, sin cifrar')))];
    if (back.res !== 'ok' || back.path.at(-1) !== from) {
      const lost = back.res === 'private' || back.res === 'nokey' || back.res === 'nohost';
      const R = back.path.at(-2)?.toUpperCase();
      t = { ...base, back, to: end, ok: false, res: lost ? 'noback' : back.res, sub: back.sub, why: lost ? `Llega a ${nm(end)}, pero la <b>respuesta se pierde</b>: va para ${c(go.src)}, ${R === 'R1' || R === 'R2' ? `${R} no sabe por dónde se va a esa red y la manda a Internet` : 'y nadie sabe por dónde se va'}.` : back.why };
    } else if (h && what !== 'ping' && !h.open.includes(what)) t = { ...base, back, to: end, ok: false, res: 'refused', why: `${nm(end)} contesta, pero no tiene ese servicio abierto. Llegar, se llega.` };
    else t = { ...base, back, to: end, ok: true, res: 'ok', why: `Llega y vuelve${how.length ? `, por ${how.join(' y ')}` : ', sin túnel ninguno'}. ${nm(end)} ha visto llegar la petición desde ${c(go.src)}.` };
  }
  if (rec) record(N, t);
  return t;
}
function tapOf(l: Leg): Tap | null {
  if (l.a === 'casa' || l.b === 'casa') return 'cafe';
  if (l.b === 'isp') return 'net';
  if (l.a === 'web') return 'net';
  if (['vpn', 'moodle'].includes(l.a) || ['vpn', 'moodle'].includes(l.b)) return 'campus';
  return null;
}
function record(N: Vpn, t: Trip) {
  const add = (l: Leg, hs = false) => {
    const tap = tapOf(l);
    if (tap) N.cap.push({ ...clone(l), n: ++N.seq, tap, ...(hs ? { hs } : {}) });
  };
  const wl = t.go.legs.filter((l) => l.wrap?.k === 'wg');
  if (wl.length && (t.from === 'casa' || t.from === 'movil')) {
    wl.forEach((l) => add(l, true));
    if (t.res !== 'hs') [...wl].reverse().forEach((l) => add({ ...l, a: l.b, b: l.a, reply: true, wrap: { ...l.wrap!, src: l.wrap!.dst, dst: l.wrap!.src } }, true));
  }
  if (t.res !== 'hs') for (const l of [...t.go.legs, ...(t.back?.legs ?? [])]) {
    add(l);
    if (l.wrap?.k === 'esp') {
      if (l.b === 'isp') N[l.a as RId].enc++;
      else if (!(l.b === 'r1' && tunnel(N).code === 'acl-esp')) N[l.b as RId].dec++;
    }
  }
  N.cap = N.cap.slice(-60);
}
export const can = (N: Vpn, a: string, b: string, w: What = 'ping') => {
  const d = dstOf(N, b);
  return !!d && trip(N, a, d, w).ok;
};
/** llega, y por la cafetería y por Internet solo pasa cifrado */
export function safe(N: Vpn, a: string, b: string, w: What = 'ping') {
  const d = dstOf(N, b);
  if (!d) return false;
  const t = trip(N, a, d, w);
  return t.ok && [...t.go.legs, ...t.back!.legs].every((l) => !['isp', 'cafe', 'op'].some((k) => l.a === k || l.b === k) || !!l.wrap?.enc);
}
/** lo que se lee del contenido */
export function payload(f: Leg): string {
  if (f.what === 'ping') return f.reply ? 'ICMP echo reply' : 'ICMP echo request';
  if (f.what === 'ssh') return 'SSH-2.0 (ssh ya va cifrado por su cuenta)';
  return f.reply ? 'HTTP/1.1 200 OK  «Hola, profe.garcia»' : 'POST /login  usuario=profe.garcia&clave=Mariposa24';
}
export const portOf = (w: What) => (w === 'http' ? 'TCP 80' : w === 'ssh' ? 'TCP 22' : 'ICMP');
export { isIp };
