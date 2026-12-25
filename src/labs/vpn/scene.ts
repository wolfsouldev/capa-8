// Las redes de partida del laboratorio de VPN (módulo 24), escritas como en los equipos de verdad.
import { blankNet, PORT, PUB, type Permit, type Vpn, type WId } from '../../engine/vpn';
import { conf, PFCMD, ACLS } from '../../engine/vpnios';
import { pubOf } from '../../engine/wg';

export type W = 'vpn' | 'casa' | 'movil';
export interface PeerO { of: W; allowed: string; ep?: string; ka?: number; key?: string; note?: string }
export interface IfO { addr: string; port?: number; key?: string; masq?: boolean; dns?: string }
/** escribe un wg0.conf */
export function file(N: Vpn, id: WId, i: IfO, peers: PeerO[]): string {
  const names: Record<W, string> = { vpn: 'Servidor del campus', casa: 'Portátil', movil: 'Móvil' };
  return [
    '[Interface]', `Address = ${i.addr}`, ...(i.port ? [`ListenPort = ${i.port}`] : []), `PrivateKey = ${i.key ?? N.wg[id].key}`, ...(i.dns ? [`DNS = ${i.dns}`] : []), ...(i.masq ? ['PostUp = iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE'] : []),
    ...peers.flatMap((p) => ['', '[Peer]', `# ${p.note ?? names[p.of]}`, `PublicKey = ${p.key ?? pubOf(N.wg[p.of].key)}`, `AllowedIPs = ${p.allowed}`, ...(p.ep ? [`Endpoint = ${p.ep}`] : []), ...(p.ka ? [`PersistentKeepalive = ${p.ka}`] : [])]),
  ].join('\n') + '\n';
}
export const EP = `${PUB.r1}:${PORT}`;
export interface Opt { wg?: (N: Vpn) => Partial<Record<W, string>>; up?: W[]; fwd?: boolean; r1?: string[][]; r2?: string[][]; acl?: Permit[] | false; lan?: Vpn['lan']; term?: string }
export function net(o: Opt = {}): Vpn {
  let N = blankNet();
  for (const l of o.r1 ?? []) N = conf(N, l, 'r1');
  for (const l of o.r2 ?? []) N = conf(N, l, 'r2');
  N.r1.acl = o.acl === false ? { on: false, permit: [] } : { on: true, permit: [...(o.acl ?? [])] };
  N.fwd = !!o.fwd;
  N.lan = o.lan ?? '192.168.1';
  N.term = o.term ?? 'casa';
  const f = o.wg?.(N) ?? {};
  for (const id of ['vpn', 'casa', 'movil'] as W[]) N.wg[id].conf = f[id] ?? skeleton(id);
  for (const id of o.up ?? []) N.wg[id].up = true;
  return N;
}
export const ADDR: Record<W, string> = { vpn: '10.34.99.1/24', casa: '10.34.99.2/24', movil: '10.34.99.3/24' };
export const skeleton = (id: W) => ['[Interface]', `Address = ${ADDR[id]}`, ...(id === 'vpn' ? [`ListenPort = ${PORT}`] : []), 'PrivateKey = ', ''].join('\n');
export const PF = [PFCMD];
export const RWG = ['ip route 10.34.99.0 255.255.255.0 10.34.30.5'];
const srv = (N: Vpn, x: Partial<IfO> = {}) => file(N, 'vpn', { addr: ADDR.vpn, port: PORT, ...x }, [{ of: 'casa', allowed: '10.34.99.2/32' }, { of: 'movil', allowed: '10.34.99.3/32' }]);
export const cli = (N: Vpn, id: 'casa' | 'movil', allowed: string, x: Partial<PeerO> = {}) => file(N, id, { addr: ADDR[id] }, [{ of: 'vpn', allowed, ep: EP, ...x }]);
export const SPLIT = '10.34.0.0/16';
export const wgGood = (allowed = SPLIT, x: Partial<PeerO> = { ka: 25 }) => (N: Vpn) => ({ vpn: srv(N), casa: cli(N, 'casa', allowed, x), movil: cli(N, 'movil', '0.0.0.0/0', x) });
export const srvOnly = (N: Vpn) => ({ vpn: srv(N) });
export const tunIf = (d: 'r1' | 'r2', ipsec = true) => ['interface tunnel0', `ip address 10.34.254.${d === 'r1' ? 1 : 2} 255.255.255.252`, `tunnel source g0/${d === 'r1' ? 3 : 1}`, `tunnel destination ${d === 'r1' ? PUB.r2 : PUB.r1}`, ...(ipsec ? ['tunnel mode ipsec ipv4', 'tunnel protection ipsec profile default'] : [])];
export const KEY = 'Yumuri-2026';
export const ike = (d: 'r1' | 'r2', psk = KEY) => {
  const o = d === 'r1' ? PUB.r2 : PUB.r1;
  return ['crypto ikev2 keyring LLAVES', 'peer OTRO', `address ${o}`, `pre-shared-key ${psk}`, 'crypto ikev2 profile PERFIL', `match identity remote address ${o}`, 'authentication remote pre-share', 'authentication local pre-share', 'keyring local LLAVES', 'crypto ipsec profile default', 'set ikev2-profile PERFIL'];
};
export const RT1 = ['ip route 10.35.0.0 255.255.0.0 Tunnel0'];
export const RT2 = ['ip route 10.34.0.0 255.255.0.0 Tunnel0'];
export const S2S = { r1: [ike('r1'), tunIf('r1'), RT1], r2: [ike('r2'), tunIf('r2'), RT2] };
export const good = (o: Opt = {}) => net({ wg: wgGood('10.34.0.0/16, 10.35.0.0/16'), up: ['vpn', 'casa', 'movil'], fwd: true, acl: ['wg', 'ike', 'esp'], r2: S2S.r2, ...o, r1: [PF, RWG, ...S2S.r1, ...(o.r1 ?? [])] });
export { ACLS };

export const POS: Record<string, { x: number; y: number }> = {
  casa: { x: 160, y: 92 },
  cafe: { x: 400, y: 92 },
  movil: { x: 160, y: 250 },
  op: { x: 400, y: 250 },
  isp: { x: 600, y: 170 },
  web: { x: 600, y: 48 },
  r1: { x: 800, y: 170 },
  vpn: { x: 1050, y: 72 },
  moodle: { x: 1050, y: 172 },
  aula: { x: 1050, y: 290 },
  r2: { x: 600, y: 440 },
  sede: { x: 340, y: 440 },
};
