import { describe, expect, it } from 'vitest';
import { AIDS, attack, health, hostOf, judge, lease, macTable, renew, send, settle, WORK, MAC, OLDMAC } from '../src/engine/sec';
import { ios } from '../src/engine/secios';
import { FULL, net, PS } from '../src/labs/sec/scene';

const all = (S: ReturnType<typeof net>) => WORK.map((h) => `${h}:${health(S, h).t}`);
const GOOD = WORK.map((h) => `${h}:trabaja`);
describe('sin defensas', () => {
  it('todo pasa, y la gente trabaja', () => {
    const S = net({ native: 10 });
    expect(AIDS.filter((a) => !judge(S, a).ok)).toEqual([]);
    expect(all(S)).toEqual(GOOD);
  });
  it('los ataques se notan en el tráfico', () => {
    const S = net();
    attack(S, 'flood');
    expect(send(S, 'ana', 'srv')).toMatchObject({ ok: true, spy: 'flood' });
    const T = net({ act: ['arp'] });
    expect(send(T, 'ana', 'gw')).toMatchObject({ ok: true, spy: 'arp' });
    expect(send(T, 'luis', 'gw').spy).toBe('');
    expect(send(net({ act: ['mac'] }), 'ana', 'gw').code).toBe('stolen');
    expect(macTable(net({ act: ['mac'] })).find((r) => r.mac === MAC.ana)!.port).toBe('p4');
  });
  it('el DHCP falso y el agotamiento', () => {
    const S = net({ act: ['rogue'] });
    expect(send(S, 'ana', 'gw').spy).toBe('');
    expect(renew(S, 'ana').who).toBe('x');
    expect(send(S, 'ana', 'gw').spy).toBe('dhcp');
    expect(lease(net({ act: ['starve'] }), 'luis').code).toBe('empty');
  });
});
describe('port security', () => {
  it('corta la inundación, y el modo decide si apaga', () => {
    const S = net({ ports: { p4: { mode: 'access', ps: PS } } });
    expect(attack(S, 'flood')).toMatchObject({ ok: false, by: 'ps' });
    expect(S.ports.p4.err).toBe('psecure-violation');
    expect(judge(S, 'arp').by).toBe('err');
    expect(judge(S, 'arp', false).ok).toBe(true);
    S.ports.p4.on = false; settle(S); S.ports.p4.on = true; settle(S);
    expect(S.ports.p4.err).toBe('');
    S.ports.p4.ps.viol = 'restrict';
    attack(S, 'starve');
    expect([S.ports.p4.err, S.ports.p4.ps.cnt]).toEqual(['', 2]);
  });
  it('un teléfono con un PC detrás son dos MAC', () => {
    const S = net({ ports: { p5: { ps: PS } } });
    expect(S.ports.p5.err).toBe('psecure-violation');
    expect(send(net({ ports: { p5: { ps: { ...PS, viol: 'restrict' } } } }), 'eva', 'gw').code).toBe('ps');
    expect(all(net({ ports: { p5: { ps: { ...PS, max: 2 } } } }))).toEqual(GOOD);
  });
  it('sticky recuerda la MAC del PC viejo', () => {
    const S = net({ ports: { p1: { ps: { ...PS, sticky: true, macs: [OLDMAC] } } } });
    expect(send(S, 'ana', 'gw').code).toBe('err');
    const again = () => { S.ports.p1.on = false; settle(S); S.ports.p1.on = true; settle(S); };
    again();
    expect(S.ports.p1.err).toBe('psecure-violation');
    S.ports.p1.ps.macs = [];
    again();
    expect(S.ports.p1.ps.macs).toEqual([MAC.ana]);
    expect(send(S, 'ana', 'gw').ok).toBe(true);
  });
  it('apagar el ataque con una defensa lo corta en marcha', () => {
    const S = net({ act: ['flood'] });
    S.ports.p4.ps.on = true; settle(S);
    expect(S.act).toEqual([]);
  });
});
describe('snooping, ARP inspection e IP source guard', () => {
  it('sin confianza en el trunk no llega la oferta buena', () => {
    const S = net({ snoop: [10] });
    expect(hostOf(S, 'ana').ip).toBe('');
    expect(lease(S, 'ana').code).toBe('drop');
    S.ports.up.td = true;
    expect(renew(S, 'ana').who).toBe('srv');
    expect(S.bind).toEqual([{ mac: MAC.ana, ip: '10.34.10.21', vlan: 10, port: 'p1' }]);
    expect(judge(S, 'rogue').by).toBe('snoop');
    S.ports.p4.td = true;
    expect(judge(S, 'rogue').ok).toBe(true);
    expect(health(S, 'tel').ok).toBe(true);
  });
  it('ARP inspection necesita la tabla, la confianza y la lista de fijas', () => {
    const S = net({ dai: [10] });
    expect(send(S, 'ana', 'gw').code).toBe('dai');
    const T = net({ dai: [10], snoop: [10], ports: { up: { td: true } } });
    expect(send(T, 'ana', 'gw').code).toBe('daiup');
    T.ports.up.ta = true;
    expect(send(T, 'ana', 'gw').ok).toBe(true);
    expect(send(T, 'imp', 'gw').code).toBe('dai');
    T.acl = [{ ip: '10.34.10.9', mac: MAC.imp }];
    expect(send(T, 'imp', 'gw').code).toBe('dai');
    T.filter = true;
    expect(send(T, 'imp', 'gw').ok).toBe(true);
    expect(judge(T, 'arp').by).toBe('dai');
    expect(judge(T, 'ip').ok).toBe(true);
  });
  it('encender snooping no apunta a los que ya tenían dirección', () => {
    const S = net({ snoop: [10], fresh: false, ports: { up: { td: true }, p1: { sg: true } } });
    expect(send(S, 'ana', 'gw').code).toBe('ipsg');
    renew(S, 'ana');
    expect(send(S, 'ana', 'gw').ok).toBe(true);
    S.snoop.on = false; settle(S);
    expect(S.bind).toEqual([]);
  });
  it('el límite de DHCP apaga el puerto', () => {
    const S = net({ snoop: [10], ports: { up: { td: true }, p4: { rate: 15 } } });
    expect(attack(S, 'starve').by).toBe('rate');
    expect(S.ports.p4.err).toBe('dhcp-rate-limit');
  });
});
describe('saltar de VLAN, 802.1X y lo demás', () => {
  it('modo access y nativa sin usar', () => {
    const S = net({ native: 10 });
    expect(judge(S, 'dtag').ok).toBe(true);
    S.native = 998;
    expect(judge(S, 'dtag').by).toBe('native');
    S.ports.p4.vlan = 998;
    expect(judge(S, 'dtag').ok).toBe(true);
    S.allowed = [10];
    expect(judge(S, 'dtag').by).toBe('allowed');
    S.ports.p4.mode = 'access';
    expect(judge(S, 'dtp').by).toBe('access');
  });
  it('802.1X deja fuera al intruso y a la impresora, si no hay MAB', () => {
    const S = net({ all: { mode: 'access', dx: true } });
    expect(judge(S, 'arp').by).toBe('dot1x');
    expect([judge(S, 'cdp').ok, judge(S, 'bpdu').ok]).toEqual([true, true]);
    expect(send(S, 'ana', 'gw').ok).toBe(true);
    expect(send(S, 'imp', 'gw').code).toBe('dot1x');
    S.ports.p3.mab = true;
    expect(send(S, 'imp', 'gw').ok).toBe(true);
  });
  it('la plantilla completa lo para todo y no deja a nadie fuera', () => {
    const S = net(FULL);
    expect(AIDS.filter((a) => judge(S, a, false).ok)).toEqual([]);
    expect(all(S)).toEqual(GOOD);
  });
});
describe('la consola de SW1', () => {
  const go = (S: ReturnType<typeof net>, t: string) => t.trim().split('\n').map((l) => ios(S, l));
  it('la plantilla entera, escrita a mano, lo para todo', () => {
    const S = net({ native: 10 });
    const r = go(S, `configure terminal
interface range g1/0/1-6
switchport mode access
switchport nonegotiate
switchport port-security maximum 3
switchport port-security violation restrict
switchport port-security
spanning-tree portfast
spanning-tree bpduguard enable
no cdp enable
ip dhcp snooping limit rate 15
interface range g1/0/1-4
switchport port-security maximum 1
interface g1/0/6
shutdown
interface g1/0/24
ip dhcp snooping trust
ip arp inspection trust
switchport trunk native vlan 998
exit
ip dhcp snooping
ip dhcp snooping vlan 10,20
end`);
    expect(r.filter((x) => !x.ok)).toEqual([]);
    for (const h of ['ana', 'luis', 'tel', 'eva'] as const) renew(S, h);
    const q = go(S, `configure terminal
arp access-list FIJAS
permit ip host 10.34.10.9 mac host ${MAC.imp}
exit
ip arp inspection filter FIJAS vlan 10
ip arp inspection vlan 10,20
ip source binding ${MAC.imp} vlan 10 10.34.10.9 interface g1/0/3
interface range g1/0/1-6
ip verify source
end
show running-config`);
    expect(q.filter((x) => !x.ok)).toEqual([]);
    expect(AIDS.filter((a) => judge(S, a, false).ok)).toEqual([]);
    expect(all(S)).toEqual(GOOD);
  });
  it('rechaza port security en un puerto dinámico, y todos los show contestan', () => {
    const S = net();
    expect(go(S, 'conf t\nint g1/0/4\nswitchport port-security')[2].out[0][0][0]).toContain('dynamic port');
    ios(S, 'end');
    for (const x of ['interfaces status', 'interfaces status err-disabled', 'interfaces trunk', 'interfaces g1/0/4 switchport', 'port-security', 'port-security interface g1/0/4', 'port-security address', 'mac address-table', 'mac address-table count', 'ip dhcp snooping', 'ip dhcp snooping binding', 'ip arp inspection', 'ip verify source', 'authentication sessions', 'vlan brief', 'logging', 'run', 'cdp neighbors']) expect([x, ios(S, 'show ' + x).ok]).toEqual([x, true]);
  });
});
