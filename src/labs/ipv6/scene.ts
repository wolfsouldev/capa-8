// Las redes de partida del laboratorio de IPv6 (módulo 23), escritas como en un Cisco de verdad.
import { blankNet, type V6 } from '../../engine/v6';
import { conf } from '../../engine/v6ios';

export type V6S = V6;
export interface Opt { r1?: string[][]; sw?: string[]; rogue?: boolean; v4?: boolean; term?: string }
export function net(o: Opt = {}): V6 {
  let N = blankNet();
  for (const l of o.r1 ?? []) N = conf(N, l);
  if (o.sw) N = conf(N, o.sw, 'sw1');
  N.rogue = !!o.rogue;
  N.v4 = o.v4 ?? true;
  N.term = o.term ?? 'aula';
  return N;
}
const lan = (i: number, s: number) => [`interface g0/${i}`, `ipv6 address 2001:db8:34:${s}::1/64`, 'ipv6 address fe80::1 link-local'];
export const DNS = '2001:db8:34:30::53';
export const C = {
  ur: ['ipv6 unicast-routing'],
  aulas: lan(0, 10),
  lans: [...lan(0, 10), ...lan(1, 20), ...lan(2, 30)],
  wan: ['interface g0/3', 'ipv6 address 2001:db8:ffff:1::2/64'],
  def: ['ipv6 route ::/0 2001:db8:ffff:1::1'],
  rdnss: ['interface g0/0', `ipv6 nd ra dns server ${DNS}`, 'interface g0/1', `ipv6 nd ra dns server ${DNS}`],
  fw: ['ipv6 access-list DE-FUERA', 'permit tcp any any established', 'permit tcp any host 2001:db8:34:30::20 eq 443', 'permit icmp any any packet-too-big', 'permit icmp any any echo-reply', 'interface g0/3', 'ipv6 traffic-filter DE-FUERA in'],
};
export const CAMPUS = [C.ur, C.lans, C.wan, C.def];
export const good = (o: Opt = {}) => net({ sw: ['interface fa0/1', 'ipv6 nd raguard', 'interface fa0/2', 'ipv6 nd raguard', 'interface fa0/3', 'ipv6 nd raguard'], ...o, r1: [...CAMPUS, C.rdnss, C.fw, ...(o.r1 ?? [])] });

export const POS: Record<string, { x: number; y: number }> = {
  profe: { x: 166, y: 92 },
  aula: { x: 166, y: 268 },
  movil: { x: 166, y: 398 },
  intruso: { x: 166, y: 540 },
  sw1: { x: 410, y: 398 },
  r1: { x: 612, y: 268 },
  isp: { x: 790, y: 92 },
  web: { x: 1040, y: 82 },
  casa: { x: 1040, y: 232 },
  moodle: { x: 1040, y: 418 },
  dns: { x: 1040, y: 540 },
};
