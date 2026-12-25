import { describe, expect, it } from 'vitest';
import { eui64, fmt6, full6, join6, kind6, mcMac, p6, read6, solicited } from '../src/engine/ip6';
import { browse, can, connect, dstOf, hv, mainIp, ndpFor, trip, HOSTS } from '../src/engine/v6';
import { conf, ios, showRun } from '../src/engine/v6ios';
import { C, CAMPUS, good, net } from '../src/labs/ipv6/scene';

const f = (s: string) => fmt6(p6(s)!);
describe('direcciones', () => {
  it('acorta como manda el RFC 5952', () => {
    expect(f('2001:0db8:0000:0000:0000:0000:0000:0001')).toBe('2001:db8::1');
    expect(f('2001:db8:0:0:1:0:0:1')).toBe('2001:db8::1:0:0:1');
    expect(f('2001:db8:0:1:1:1:1:1')).toBe('2001:db8:0:1:1:1:1:1');
    expect(f('0:0:0:0:0:0:0:0')).toBe('::');
    expect(f('1:0:0:0:0:0:0:0')).toBe('1::');
    expect(full6(p6('fe80::1')!)).toBe('fe80:0000:0000:0000:0000:0000:0000:0001');
  });
  it('dice qué está mal', () => {
    expect(read6('2001::db8::1').err).toContain('dos «::»');
    expect(read6('2001:db8:1').err).toContain('hacen falta 8');
    expect(read6('2001:dg8::1').err).toContain('«g»');
    expect(read6('2001:db800::1').err).toContain('más de cuatro');
    expect(read6('1:2:3:4:5:6:7:8:9').err).toContain('son 8');
    expect(read6(':1::2').b).toBeNull();
    expect(read6('1:::2').b).toBeNull();
  });
  it('clasifica', () => {
    expect(['2001:db8::1', 'fe80::1', 'fd34::1', 'ff02::1', '::1', '::'].map(kind6)).toEqual(['gua', 'll', 'ula', 'mc', 'loop', 'unspec']);
  });
  it('EUI-64, nodo solicitado y MAC multicast', () => {
    expect(join6('fe80::', eui64('52:54:00:12:34:10'))).toBe('fe80::5054:ff:fe12:3410');
    expect(solicited('fe80::5054:ff:fe12:3410')).toBe('ff02::1:ff12:3410');
    expect(mcMac('ff02::1:ff12:3410')).toBe('33:33:ff:12:34:10');
  });
});
describe('configurarse solo', () => {
  it('sin router solo hay fe80, y con el RA aparece la global', () => {
    expect(hv(net(), 'aula').addrs).toEqual([]);
    expect(hv(net({ r1: [C.aulas] }), 'aula').why[0]).toContain('unicast-routing');
    const v = hv(net({ r1: [C.ur, C.aulas] }), 'aula');
    expect(v.addrs[0].ip).toBe('2001:db8:34:10:5054:ff:fe12:3410');
    expect(v.gw).toEqual({ by: 'r1', ip: 'fe80::1' });
  });
  it('con /80 no hay SLAAC', () => {
    const v = hv(net({ r1: [C.ur, ['interface g0/0', 'ipv6 address 2001:db8:34:10::1/80']] }), 'aula');
    expect(v.addrs).toEqual([]);
    expect(v.why[0]).toContain('/80');
  });
  it('solo con DHCPv6, el móvil Android se queda fuera', () => {
    const N = net({ r1: [...CAMPUS, ['ipv6 dhcp pool AULAS', 'address prefix 2001:db8:34:10::/64', 'dns-server 2001:db8:34:30::53', 'interface g0/0', 'ipv6 dhcp server AULAS', 'ipv6 nd managed-config-flag', 'ipv6 nd prefix default no-autoconfig']] });
    expect(hv(N, 'aula').addrs.map((a) => a.src)).toEqual(['dhcp']);
    expect(hv(N, 'aula').dnsBy).toBe('dhcp');
    expect(hv(N, 'movil').addrs).toEqual([]);
    expect(can(N, 'aula', 'web')).toBe(true);
  });
  it('la conexión enseña DAD, RS, RA y DAD', () => {
    const N = net({ r1: CAMPUS });
    expect(connect(N, 'aula').map((x) => x.type)).toEqual(['DAD', 'RS', 'RA', 'DAD']);
  });
});
describe('llegar', () => {
  it('todos con todos y con Internet, sin NAT', () => {
    const N = net({ r1: CAMPUS });
    for (const a of HOSTS) for (const b of HOSTS) if (a !== b) expect([a.id, b.id, can(N, a.id, b.id)]).toEqual([a.id, b.id, true]);
    expect(trip(N, 'casa', mainIp(N, 'aula')!, 'ssh').ok).toBe(true);
  });
  it('a la fe80 de R1 y a la del vecino se llega por el cable', () => {
    const N = net({ r1: CAMPUS });
    expect(trip(N, 'aula', 'fe80::1', 'ping').ok).toBe(true);
    expect(trip(N, 'aula', hv(N, 'movil').ll, 'ping').ok).toBe(true);
    expect(trip(N, 'aula', hv(N, 'profe').ll, 'ping').res).toBe('nohost');
  });
  it('NDP pregunta una vez y luego se acuerda', () => {
    const N = net({ r1: CAMPUS });
    const t = trip(N, 'aula', dstOf(N, 'moodle')!, 'ping');
    expect(ndpFor(N, t).map((x) => x.type)).toEqual(['NS', 'NA', 'NS', 'NA']);
    expect(ndpFor(N, t)).toEqual([]);
  });
  it('sin ruta por defecto no se sale; con siguiente salto malo, tampoco', () => {
    const N = net({ r1: [C.ur, C.lans, C.wan] });
    expect(trip(N, 'aula', dstOf(N, 'web')!, 'ping').res).toBe('noroute');
    expect(trip(conf(N, ['ipv6 route ::/0 2001:db8:ffff:1::9']), 'aula', dstOf(N, 'web')!, 'ping').res).toBe('badnh');
    expect(can(conf(N, ['ipv6 route ::/0 g0/3 fe80::1']), 'aula', 'web')).toBe(true);
  });
  it('una ULA vale dentro y no fuera', () => {
    const N = net({ r1: [C.ur, C.lans, C.wan, C.def, ['interface g0/0', 'no ipv6 address 2001:db8:34:10::1/64', 'ipv6 address fd34:db8:34:10::1/64']] });
    expect(can(N, 'aula', 'moodle')).toBe(true);
    expect(trip(N, 'aula', dstOf(N, 'web')!, 'ping').res).toBe('noback');
  });
});
describe('filtros', () => {
  it('el bueno deja lo justo', () => {
    const N = good();
    const go = (a: string, b: string, w: 'ping' | 'web' | 'ssh') => trip(N, a, dstOf(N, b)!, w).res;
    expect(go('casa', 'moodle', 'web')).toBe('ok');
    expect(go('casa', 'moodle', 'ssh')).toBe('acl');
    expect(go('casa', 'aula', 'ssh')).toBe('acl');
    expect(go('aula', 'web', 'web')).toBe('ok');
    expect(go('aula', 'web', 'ping')).toBe('ok');
  });
  it('sin Packet Too Big la página se queda a medias', () => {
    const N = conf(good(), ['ipv6 access-list DE-FUERA', 'no permit icmp any any packet-too-big']);
    expect(trip(N, 'casa', dstOf(N, 'moodle')!, 'web').res).toBe('ptb');
  });
  it('un deny ipv6 any any a mano se lleva NDP', () => {
    const N = conf(good(), ['ipv6 access-list DE-FUERA', 'deny ipv6 any any']);
    expect(trip(N, 'aula', dstOf(N, 'web')!, 'web').res).toBe('nd');
    const M = conf(good(), ['ipv6 access-list DE-FUERA', 'permit icmp any any nd-ns', 'permit icmp any any nd-na', 'deny ipv6 any any']);
    expect(can(M, 'aula', 'web', 'web')).toBe(true);
  });
});
describe('nombres y doble pila', () => {
  it('con IPv4 disimula; sin IPv4 hace falta decir el DNS', () => {
    expect(browse(net({ r1: CAMPUS }), 'aula', 'example.com')).toMatchObject({ dns: 'v4', via: 'v6', ok: true });
    expect(browse(net({ r1: CAMPUS, v4: false }), 'aula', 'example.com')).toMatchObject({ dns: null, ok: false });
    expect(browse(net({ r1: [...CAMPUS, C.rdnss], v4: false }), 'movil', 'example.com')).toMatchObject({ dns: 'v6', via: 'v6', ok: true });
  });
  it('si IPv6 falla, cae a IPv4', () => {
    expect(browse(net({ r1: [C.ur, C.lans, C.wan] }), 'aula', 'example.com')).toMatchObject({ via: 'v4', slow: true, ok: true });
    expect(browse(net({ r1: CAMPUS }), 'aula', 'viejo.example')).toMatchObject({ via: 'v4', slow: false });
    expect(browse(net({ r1: [...CAMPUS, C.rdnss], v4: false }), 'aula', 'viejo.example').ok).toBe(false);
  });
});
describe('el intruso', () => {
  it('se cuela como puerta de enlace hasta que hay RA Guard', () => {
    const N = net({ r1: CAMPUS, rogue: true });
    expect(hv(N, 'aula').gw!.by).toBe('intruso');
    expect(trip(N, 'aula', dstOf(N, 'web')!, 'ping').res).toBe('mitm');
    const G = conf(N, ['interface fa0/3', 'ipv6 nd raguard'], 'sw1');
    expect(can(G, 'aula', 'web')).toBe(true);
    expect(hv(conf(G, ['interface gi0/1', 'ipv6 nd raguard'], 'sw1'), 'aula').addrs).toEqual([]);
  });
});
describe('consola', () => {
  it('avisa como IOS', () => {
    const N = conf(net(), []);
    N.mode = 'if:g0';
    const t = (l: string) => ios(N, 'r1', l).out.flat().map((x) => x[0]).join(' ');
    expect(t('ipv6 address 2001:db8:34:10::/64')).toContain('anycast');
    expect(t('ipv6 address 2001:db8:34:10::1')).toContain('prefijo');
    t('ipv6 address 2001:db8:34:10::1/64');
    N.mode = 'if:g1';
    expect(t('ipv6 address 2001:db8:34:10::2/64')).toContain('overlaps');
    N.mode = 'config';
    expect(t('ipv6 route ::/0 fe80::1')).toContain('link-local nexthop');
  });
  it('el show run se puede volver a escribir', () => {
    const N = good();
    const M = conf(net(), showRun(N).filter((l) => !/^(hostname|!|end)| description/.test(l)).map((l) => l.trim()));
    expect(showRun(M)).toEqual(showRun(N));
  });
});
