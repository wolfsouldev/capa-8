// Escenas del laboratorio de Proxmox.
import type { Fw, Ifc, Mode, Nic, NodeId, PortId, Pve, Rule, Sdn, SwPort, Vm } from '../../engine/pve';

export const br = (n: string, ports: string[], o: Partial<Ifc> = {}): Ifc => ({ n, k: 'bridge', ports, aware: true, ip: '', gw: '', mode: '802.3ad', ...o });
export const bond = (mode: Mode, ports = ['eno1', 'eno2'], n = 'bond0'): Ifc => ({ n, k: 'bond', ports, aware: false, ip: '', gw: '', mode });
export const vlanIf = (n: string, ip: string, gw = '10.34.99.1'): Ifc => ({ n, k: 'vlan', ports: [], aware: false, ip, gw, mode: '802.3ad' });
export const MG: Record<NodeId, string> = { pve1: '10.34.99.11/24', pve2: '10.34.99.12/24' };
/** lo que deja el instalador: un bridge con la primera tarjeta y la dirección encima */
export const plain = (n: NodeId, aware = true, ports = ['eno1']) => [br('vmbr0', ports, { aware, ip: MG[n], gw: '10.34.99.1' })];
export const bonded = (n: NodeId, mode: Mode = '802.3ad', tagged = true) => [bond(mode), br('vmbr0', ['bond0'], tagged ? {} : { ip: MG[n], gw: '10.34.99.1' }), ...(tagged ? [vlanIf('vmbr0.99', MG[n])] : [])];
export const nic = (b: string, tag: number, ip: string, o: Partial<Nic> = {}): Nic => ({ br: b, tag, ip, gw: ip ? ip.replace(/\d+\/\d+$/, '1') : '', mtu: 1500, fw: false, ...o });
export const mkVm = (id: number, name: string, node: NodeId, ...nics: Nic[]): Vm => ({ id, name, node, on: true, nics });
export const WEB = (n: NodeId = 'pve1', o: Partial<Nic> = {}) => mkVm(100, 'web', n, nic('vmbr0', 30, '10.34.30.100/24', o));
export const DB = (n: NodeId = 'pve1', o: Partial<Nic> = {}) => mkVm(101, 'bd', n, nic('vmbr0', 30, '10.34.30.101/24', o));
export const L1 = (n: NodeId = 'pve1', o: Partial<Nic> = {}) => mkVm(102, 'lab1', n, nic('vmbr0', 40, '10.34.40.102/24', o));
export const L2 = (n: NodeId = 'pve2', o: Partial<Nic> = {}) => mkVm(103, 'lab2', n, nic('vmbr0', 40, '10.34.40.103/24', o));
export const trunk = (allowed: number[] = [30, 40, 99], native = 99, ch = 0): SwPort => ({ on: true, mode: 'trunk', acc: 1, native, allowed: [...allowed], ch });
export const access = (acc: number): SwPort => ({ on: true, mode: 'access', acc, native: 1, allowed: [30, 40, 99], ch: 0 });
export interface Opt { pve1?: Ifc[]; pve2?: Ifc[]; vms?: Vm[]; sw?: SwPort | Partial<Record<PortId, SwPort>>; cab?: Partial<Record<PortId, boolean>>; sdn?: Sdn; fw?: Fw; term?: string }
const isPort = (x: any): x is SwPort => !!x && 'mode' in x;
export function net(o: Opt = {}): Pve {
  const one = isPort(o.sw) ? o.sw : trunk();
  const sw = { p1: one, p2: one, p3: one, p4: one, ...(isPort(o.sw) ? {} : o.sw) };
  return JSON.parse(JSON.stringify({
    v: 1,
    nodes: { pve1: { id: 'pve1', cur: o.pve1 ?? plain('pve1'), nu: null, prev: null }, pve2: { id: 'pve2', cur: o.pve2 ?? plain('pve2'), nu: null, prev: null } },
    cab: { p1: true, p2: false, p3: true, p4: false, ...o.cab },
    sw, vms: o.vms ?? [WEB(), DB(), L1(), L2()], sdn: o.sdn ?? { zones: [], vnets: [] }, sdnNu: null,
    fw: o.fw ?? { dc: false, vms: {} }, cap: [], term: o.term ?? 'pve1', mode: 'exec',
  }));
}
export const TWO = { p2: true, p4: true };
export const LACP = { p1: trunk([30, 40, 99], 1, 1), p2: trunk([30, 40, 99], 1, 1), p3: trunk([30, 40, 99], 1, 2), p4: trunk([30, 40, 99], 1, 2) };
export const rule = (src: string, svc: Rule['svc'], act: Rule['act'] = 'ACCEPT'): Rule => ({ src, svc, act });
/** el clúster terminado */
export const good = (o: Opt = {}) =>
  net({
    pve1: bonded('pve1'), pve2: bonded('pve2'), cab: TWO, sw: LACP,
    vms: [WEB('pve1', { fw: true }), DB('pve2', { fw: true }), L1('pve1', { br: 'aula1', tag: 0, ip: '10.50.0.102/24', gw: '', mtu: 1450 }), L2('pve2', { br: 'aula1', tag: 0, ip: '10.50.0.103/24', gw: '', mtu: 1450 })],
    sdn: { zones: [{ id: 'aulas', k: 'vxlan', bridge: '', peers: '10.34.99.11, 10.34.99.12' }], vnets: [{ id: 'aula1', zone: 'aulas', tag: 5001, cidr: '', gw: '', snat: false }] },
    fw: { dc: true, vms: { 100: { on: true, rules: [rule('', 'http'), rule('', 'ping'), rule('10.34.99.0/24', 'ssh')] }, 101: { on: true, rules: [rule('10.34.30.100/32', 'sql'), rule('', 'ping'), rule('10.34.99.0/24', 'ssh')] } } },
    ...o,
  });
