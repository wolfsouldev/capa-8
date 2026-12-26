import { describe, expect, it } from 'vitest';
import { active, applyNode, applySdn, cluster, go, helpers, ifText, lint, lintSdn, loops, migrate, record, restore, suspended, vm, web, type Pve } from '../src/engine/pve';
import { ios } from '../src/engine/pvsw';
import { access, bond, bonded, br, DB, good, L1, L2, LACP, MG, net, nic, mkVm, plain, rule, trunk, TWO, vlanIf, WEB } from '../src/labs/pve/scene';

const run = (N: Pve, ...l: string[]) => l.map((x) => ios(N, x)).at(-1)!;
const code = (N: Pve, a: string, b: string, s: any = 'ping') => go(N, a, b, s).code;

describe('bridges y etiquetas', () => {
  it('dos máquinas del mismo bridge hablan sin salir del servidor', () => {
    const N = net({ cab: { p1: false } });
    const r = go(N, '100', '101');
    expect(r.ok).toBe(true);
    expect(r.st.map((s) => s.p)).toEqual(['pve1/vmbr0', 'vm:101']);
    expect(code(N, '100', 'pc')).toBe('nogw');
    expect(web(N, 'pve1')).toBe(false);
  });
  it('la etiqueta va por el cable, y SW1 tiene que dejarla pasar', () => {
    const N = net();
    expect(go(N, '102', '103').st.find((s) => s.p === 'pve1/eno1')!.t).toBe(40);
    N.sw.p3.allowed = [30, 99];
    expect(go(N, '102', '103').why).toContain('Gi1/0/3');
    N.sw.p3 = access(99);
    expect(go(N, '102', '103').why).toContain('acceso');
    expect(web(N, 'pve2')).toBe(true);
  });
  it('máquinas en VLAN distintas pasan por R1, aunque estén en el mismo nodo', () => {
    const N = net();
    expect(go(N, '100', '102').st.map((s) => s.p)).toContain('r1');
    vm(N, 102)!.nics[0].tag = 30;
    expect(code(N, '100', '102')).toBe('noarp');
  });
  it('sin VLAN aware, Proxmox fabrica un bridge por etiqueta y también va', () => {
    const N = net({ pve1: plain('pve1', false), pve2: plain('pve2', false) });
    expect(helpers(N, 'pve1', 'vmbr0')).toEqual([30, 40]);
    expect(code(N, '102', '103')).toBe('ok');
    expect(code(N, 'pc', '100')).toBe('ok');
    expect(web(N, 'pve1')).toBe(true);
  });
  it('un bridge sin puertos no sale del nodo', () => {
    const N = net({ pve1: [...plain('pve1'), br('vmbr1', [], { aware: false })], vms: [mkVm(100, 'web', 'pve1', nic('vmbr0', 30, '10.34.30.100/24'), nic('vmbr1', 0, '10.10.10.100/24', { gw: '' })), DB('pve1', { br: 'vmbr1', tag: 0, ip: '10.10.10.101/24', gw: '' })] });
    expect(go(N, '100', '101').st.map((s) => s.p)).toEqual(['pve1/vmbr1', 'vm:101']);
    expect(code(N, 'pc', '101')).toBe('noroute');
    expect(code(N, '101', 'inet')).toBe('nogw');
    N.vms[1].nics[0].tag = 30;
    expect(code(N, '101', '100')).toBe('nophys');
  });
});
describe('la dirección del nodo', () => {
  it('sin etiqueta cae en la nativa; con vmbr0.99, etiquetada', () => {
    const N = net();
    N.sw.p1.native = 1;
    expect(web(N, 'pve1')).toBe(false);
    N.nodes.pve1.nu = [br('vmbr0', ['eno1']), vlanIf('vmbr0.99', MG.pve1)];
    expect(applyNode(N, 'pve1')).toEqual([]);
    expect(web(N, 'pve1')).toBe(true);
    expect(go(N, 'pc', 'pve1').st.find((s) => s.p === 'pve1/eno1')!.t).toBe(99);
    expect(restore(N, 'pve1')).toBe(true);
    expect(web(N, 'pve1')).toBe(false);
  });
  it('no aplica un archivo roto', () => {
    expect(lint([...plain('pve1'), bond('active-backup')]).join()).toContain('eno1');
    expect(lint([br('vmbr0', ['eno1'], { ip: '10.34.99.11' })]).length).toBe(1);
    expect(lint([br('vmbr0', ['eno1']), vlanIf('eno1.99', MG.pve1)]).length).toBe(1);
    expect(lint([br('vmbr0', ['eno1'], { ip: MG.pve1, gw: '10.34.99.1' }), vlanIf('vmbr0.30', '10.34.30.11/24', '10.34.30.1')]).join()).toContain('dos puertas');
    expect(lint(bonded('pve1'))).toEqual([]);
    expect(ifText(bonded('pve1'))).toContain('bond-mode 802.3ad');
  });
});
describe('dos cables', () => {
  it('active-backup sigue con el otro sin tocar SW1', () => {
    const N = net({ pve1: bonded('pve1', 'active-backup', false), cab: TWO });
    expect(active(N, 'pve1', 'bond0')).toEqual(['eno1']);
    N.cab.p1 = false;
    expect(active(N, 'pve1', 'bond0')).toEqual(['eno2']);
    expect(code(N, 'pc', '100')).toBe('ok');
  });
  it('LACP usa los dos si SW1 también; si solo lo habla un lado, no', () => {
    const N = net({ pve1: bonded('pve1', '802.3ad', false), cab: TWO });
    expect(active(N, 'pve1', 'bond0')).toEqual(['eno1']);
    run(N, 'conf t', 'interface range g1/0/1-2', 'channel-group 1 mode active', 'end');
    expect(active(N, 'pve1', 'bond0')).toEqual(['eno1', 'eno2']);
    run(N, 'conf t', 'int g1/0/2', 'switchport trunk allowed vlan 30');
    expect(suspended(N, 'p2')).toBe(true);
    const M = net({ pve1: bonded('pve1', 'active-backup', false), cab: TWO, sw: { p1: trunk(undefined, 99, 1), p2: trunk(undefined, 99, 1) } });
    expect(web(M, 'pve1')).toBe(false);
    expect(go(M, 'pc', 'pve1').why).toContain('suspendidos');
  });
  it('los dos cables sueltos en el bridge: SW1 bloquea uno', () => {
    const N = net({ pve1: plain('pve1', true, ['eno1', 'eno2']), cab: TWO });
    expect(loops(N, 'pve1')).toEqual(['vmbr0']);
    expect(code(N, 'pc', '100')).toBe('ok');
  });
});
describe('mover máquinas', () => {
  it('hace falta el mismo bridge al otro lado, y la VLAN en su puerto', () => {
    const N = net({ pve1: [...plain('pve1'), br('vmbr1', [])], sw: { p3: trunk([40, 99]) }, vms: [WEB(), DB('pve1', { br: 'vmbr1', tag: 0 })] });
    expect(migrate(N, 101, 'pve2').code).toBe('nobridge');
    expect(migrate(N, 100, 'pve2').code).toBe('ok');
    expect(code(N, 'pc', '100')).toBe('noarp');
    run(N, 'conf t', 'int g1/0/3', 'switchport trunk allowed vlan add 30', 'end');
    expect(code(N, 'pc', '100')).toBe('ok');
    N.cab.p3 = false;
    expect(cluster(N)).toBe(false);
    expect(migrate(N, 100, 'pve1').code).toBe('cluster');
  });
});
describe('SDN', () => {
  const lab = (o = {}) => [L1('pve1', { br: 'aula1', tag: 0, ip: '10.50.0.102/24', gw: '', ...o }), L2('pve2', { br: 'aula1', tag: 0, ip: '10.50.0.103/24', gw: '', ...o })];
  const vx = { zones: [{ id: 'aulas', k: 'vxlan' as const, bridge: '', peers: '10.34.99.11 10.34.99.12' }], vnets: [{ id: 'aula1', zone: 'aulas', tag: 5001, cidr: '', gw: '', snat: false }] };
  it('zona VLAN: la misma VNet en los dos nodos, con su etiqueta', () => {
    const N = net({ vms: [L1('pve1', { br: 'lab', tag: 0 }), L2('pve2', { br: 'lab', tag: 0 })] });
    expect(code(N, '102', '103')).toBe('nobr');
    N.sdnNu = { zones: [{ id: 'campus', k: 'vlan', bridge: 'vmbr0', peers: '' }], vnets: [{ id: 'lab', zone: 'campus', tag: 40, cidr: '', gw: '', snat: false }] };
    expect(applySdn(N)).toEqual([]);
    const r = go(N, '102', '103');
    expect(r.ok).toBe(true);
    expect(r.st.map((s) => s.p)).toEqual(['pve1/lab', 'pve1/vmbr0', 'pve1/eno1', 'sw', 'pve2/eno1', 'pve2/vmbr0', 'pve2/lab', 'vm:103']);
  });
  it('VXLAN: SW1 no necesita saber nada, y el paquete grande no cabe', () => {
    const N = net({ sdn: vx, vms: lab(), sw: { p1: trunk([99]), p3: trunk([99]) } });
    expect(go(N, '102', '103').vx).toBe(true);
    expect(code(N, '102', '103', 'http')).toBe('mtu');
    N.vms.forEach((v) => (v.nics[0].mtu = 1450));
    expect(code(N, '102', '103', 'http')).toBe('ok');
    expect(code(N, 'pc', '102')).toBe('noroute');
    N.cab.p3 = false;
    expect(code(N, '102', '103')).toBe('noarp');
  });
  it('zona Simple: cada nodo la suya, y sale con SNAT', () => {
    const N = net({ sdn: { zones: [{ id: 'nat', k: 'simple', bridge: '', peers: '' }], vnets: [{ id: 'aula1', zone: 'nat', tag: 0, cidr: '10.50.0.0/24', gw: '10.50.0.1', snat: false }] }, vms: lab({ gw: '10.50.0.1' }) });
    expect(code(N, '102', '103')).toBe('noarp');
    expect(code(N, '102', 'inet')).toBe('nosnat');
    N.sdn.vnets[0].snat = true;
    const r = go(N, '102', 'inet');
    expect([r.ok, r.nat]).toEqual([true, '10.34.99.11']);
    expect(r.st.map((s) => s.p)).toEqual(['pve1/aula1', 'pve1/host', 'pve1/vmbr0', 'pve1/eno1', 'sw', 'r1', 'inet']);
  });
  it('valida nombres, peers y subredes', () => {
    expect(lintSdn({ zones: [{ id: 'Zona-1', k: 'vxlan', bridge: '', peers: '' }], vnets: [{ id: 'x', zone: 'nada', tag: 0, cidr: '10.0.0.0', gw: '', snat: false }] }).length).toBe(4);
    expect(lintSdn(vx)).toEqual([]);
  });
});
describe('cortafuegos', () => {
  it('hacen falta los tres interruptores', () => {
    const N = net({ fw: { dc: false, vms: { 101: { on: true, rules: [rule('10.34.30.100/32', 'sql')] } } } });
    expect(code(N, 'pc', '101', 'sql')).toBe('ok');
    N.fw.dc = true;
    expect(code(N, 'pc', '101', 'sql')).toBe('ok');
    vm(N, 101)!.nics[0].fw = true;
    expect(code(N, 'pc', '101', 'sql')).toBe('fw');
    expect(code(N, '100', '101', 'sql')).toBe('ok');
    expect(code(N, '100', '101', 'ssh')).toBe('fw');
    expect(web(N, 'pve1')).toBe(true);
    expect(code(N, '100', 'pve1', 'ssh')).toBe('fw');
  });
});
describe('todo junto', () => {
  it('el clúster terminado', () => {
    const N = good();
    expect([web(N, 'pve1'), web(N, 'pve2'), cluster(N)]).toEqual([true, true, true]);
    expect([code(N, 'pc', '100', 'http'), code(N, '100', '101', 'sql'), code(N, 'pc', '101', 'sql'), code(N, '102', '103', 'http'), code(N, '100', 'inet')]).toEqual(['ok', 'ok', 'fw', 'ok', 'ok']);
    N.cab.p1 = false;
    expect(code(N, 'pc', '100', 'http')).toBe('ok');
    expect(migrate(N, 100, 'pve2').code).toBe('ok');
    record(N, 'pc', '100', 'http');
    expect(N.cap.at(-1)).toMatchObject({ nic: 'pve2/eno1', tag: 30 });
    expect(run(N, 'show etherchannel summary').out.flat().map((x) => x[0]).join('')).toContain('Gi1/0/1(D)');
    expect(LACP.p1.ch).toBe(1);
  });
});
