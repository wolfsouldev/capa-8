import { describe, it, expect } from 'vitest';
import { pingFlow, traceFlow, lookup, table, usable, routeLine, rkey, type GNode, type GScene, type GRoute } from '../src/engine/gw';

const D = (via: string, dev = 'eth0'): GRoute => ({ dst: '0.0.0.0', prefix: 0, via, dev, proto: 'static' });
const pc = (id: string, ip: string, seg: string, gw: string, o: Partial<GNode> = {}, prefix = 24): GNode => ({
  id,
  name: id.toUpperCase(),
  kind: 'pc',
  os: 'linux',
  ifs: [{ name: 'eth0', ip, prefix, mac: `3c:52:82:00:00:${ip.split('.')[3].padStart(2, '0').slice(-2)}`, seg }],
  routes: gw ? [D(gw)] : [],
  on: true,
  icmp: true,
  fwd: false,
  x: 0,
  y: 0,
  ...o,
});
const r1 = (o: Partial<GNode> = {}): GNode => ({
  id: 'r1',
  name: 'R1',
  kind: 'router',
  os: 'net',
  ifs: [
    { name: 'eth0', ip: '192.168.10.1', prefix: 24, mac: 'c4:ad:34:00:10:01', seg: 'aula' },
    { name: 'eth1', ip: '192.168.20.1', prefix: 24, mac: 'c4:ad:34:00:20:01', seg: 'lab' },
    { name: 'wan', ip: '198.51.100.7', prefix: 24, mac: 'c4:ad:34:00:99:07', seg: 'wan' },
  ],
  routes: [D('198.51.100.1', 'wan')],
  on: true,
  icmp: true,
  fwd: true,
  x: 0,
  y: 0,
  ...o,
});
const r2 = (): GNode => ({
  id: 'r2',
  name: 'R2',
  kind: 'router',
  os: 'net',
  ifs: [
    { name: 'eth0', ip: '192.168.10.254', prefix: 24, mac: 'c4:ad:34:00:10:fe', seg: 'aula' },
    { name: 'eth1', ip: '10.99.0.1', prefix: 24, mac: 'c4:ad:34:00:99:01', seg: 'taller' },
  ],
  routes: [D('192.168.10.1')],
  on: true,
  icmp: true,
  fwd: true,
  x: 0,
  y: 0,
});
const net = (o: { a?: Partial<GNode>; aP?: number; aGw?: string; s?: Partial<GNode>; sGw?: string; b?: Partial<GNode>; extra?: GNode[]; r1?: Partial<GNode> } = {}): GScene => ({
  nodes: [
    r1(o.r1),
    pc('a', '192.168.10.23', 'aula', o.aGw ?? '192.168.10.1', o.a, o.aP ?? 24),
    pc('b', '192.168.10.50', 'aula', '192.168.10.1', { os: 'windows', ...o.b }),
    pc('l', '192.168.20.30', 'lab', '192.168.20.1'),
    pc('s', '192.168.20.10', 'lab', o.sGw ?? '192.168.20.1', { kind: 'server', ...o.s }),
    ...(o.extra ?? []),
  ],
  cache: {},
  internet: true,
  hops: [{ ip: '198.51.100.1' }, { ip: '203.0.113.129' }, { ip: '203.0.113.1' }],
  wan: [{ ip: '203.0.113.10', name: 'web', os: 'linux' }],
});
const A = (sc: GScene) => sc.nodes.find((n) => n.id === 'a')!;

describe('tabla de rutas', () => {
  it('tiene la ruta conectada y la default, en el orden de ip route', () => {
    const t = table(A(net()));
    expect(t.map(routeLine)).toEqual(['default via 192.168.10.1 dev eth0', '192.168.10.0/24 dev eth0 proto kernel scope link src 192.168.10.23']);
  });
  it('gana el prefijo más largo', () => {
    const a = A(net());
    a.routes.push({ dst: '10.99.0.0', prefix: 24, via: '192.168.10.254', dev: 'eth0', proto: 'static' });
    expect(rkey(lookup(a, '10.99.0.20')!)).toBe('10.99.0.0/24');
    expect(rkey(lookup(a, '192.168.10.50')!)).toBe('192.168.10.0/24');
    expect(rkey(lookup(a, '8.8.8.8')!)).toBe('default');
  });
  it('un gateway fuera de la red no sirve', () => {
    const a = A(net({ aGw: '192.168.1.1' }));
    expect(usable(a, a.routes[0])).toBe(false);
    expect(lookup(a, '8.8.8.8')).toBeNull();
  });
});

describe('ping a través del gateway', () => {
  it('en la misma red va directo y llega con el TTL intacto', () => {
    const o = pingFlow(net(), 'a', '192.168.10.50');
    expect(o.res).toBe('ok');
    expect(o.local).toBe(true);
    expect(o.p.go).toHaveLength(1);
    expect(o.echoes[0].ttl).toBe(128);
  });
  it('a otra red: pregunta por la MAC del router, cambian las MAC y no las IP, y baja el TTL', () => {
    const o = pingFlow(net(), 'a', '192.168.20.30');
    expect(o.res).toBe('ok');
    expect(o.local).toBe(false);
    const [l1, l2] = o.p.go;
    expect(l1.nh).toBe('192.168.10.1');
    expect(l1.hdr).toMatchObject({ smac: '3c:52:82:00:00:23', dmac: 'c4:ad:34:00:10:01', sip: '192.168.10.23', dip: '192.168.20.30', ttl: 64 });
    expect(l2.hdr).toMatchObject({ smac: 'c4:ad:34:00:20:01', dmac: '3c:52:82:00:00:30', sip: '192.168.10.23', dip: '192.168.20.30', ttl: 63 });
    expect(o.echoes[0].ttl).toBe(63);
    expect(o.via).toEqual(['r1']);
    // la caché de PC-A tiene el router, no el destino
    expect(Object.keys(o.cache.a)).toEqual(['192.168.10.1']);
  });
  it('a Internet sale con NAT y vuelve', () => {
    const o = pingFlow(net(), 'a', '203.0.113.10');
    expect(o.res).toBe('ok');
    expect(o.p.wan).toMatchObject({ sip: '198.51.100.7', nat: true });
    expect(o.echoes[0].ttl).toBe(60);
  });
  it('sin gateway: Network is unreachable, pero la red local sigue funcionando', () => {
    const sc = net({ aGw: '' });
    expect(pingFlow(sc, 'a', '192.168.20.30').res).toBe('no-route');
    expect(pingFlow(sc, 'a', '192.168.10.50').res).toBe('ok');
  });
  it('gateway que no existe: Destination Host Unreachable desde la propia IP', () => {
    const o = pingFlow(net({ aGw: '192.168.10.254' }), 'a', '192.168.20.30');
    expect(o.res).toBe('unreach');
    expect(o.echoes[0].from).toBe('192.168.10.23');
    expect(o.cache.a['192.168.10.254']).toBe('');
  });
  it('un PC como gateway: la trama llega pero no la reenvía', () => {
    const o = pingFlow(net({ aGw: '192.168.10.50' }), 'a', '192.168.20.30');
    expect(o.res).toBe('timeout');
    expect(o.why).toBe('not-router');
  });
  it('la vuelta: si el destino no tiene gateway, la ida llega pero la respuesta no', () => {
    const o = pingFlow(net({ sGw: '' }), 'a', '192.168.20.10');
    expect(o.res).toBe('timeout');
    expect(o.why).toBe('no-return');
    expect(o.p.end).toMatchObject({ k: 'deliver', at: 's' });
    expect(o.p.backEnd).toMatchObject({ k: 'no-route', at: 's' });
    // desde su propia red sí contesta
    expect(pingFlow(net({ sGw: '' }), 'l', '192.168.20.10').res).toBe('ok');
  });
  it('máscara demasiado grande: cree que el destino es local y el ARP falla', () => {
    const o = pingFlow(net({ aP: 16 }), 'a', '192.168.20.30');
    expect(o.local).toBe(true);
    expect(o.res).toBe('unreach');
  });
  it('TTL 1 muere en el gateway, que avisa con su IP de esa red', () => {
    const o = pingFlow(net(), 'a', '192.168.20.30', { ttl: 1 });
    expect(o.res).toBe('ttl');
    expect(o.echoes[0].from).toBe('192.168.10.1');
  });
  it('router con ip_forward apagado no reenvía', () => {
    expect(pingFlow(net({ r1: { fwd: false } }), 'a', '192.168.20.30').why).toBe('not-router');
  });
  it('router apagado: nadie contesta al ARP por el gateway', () => {
    expect(pingFlow(net({ r1: { on: false } }), 'a', '192.168.20.30').res).toBe('unreach');
  });
  it('red del taller: sin ruta se pierde en Internet; con ruta estática llega por R2', () => {
    const extra = [r2(), pc('t', '10.99.0.20', 'taller', '10.99.0.1')];
    const sc = net({ extra });
    const lost = pingFlow(sc, 'a', '10.99.0.20');
    expect(lost.res).toBe('timeout');
    expect(lost.why).toBe('lost');
    A(sc).routes.push({ dst: '10.99.0.0', prefix: 24, via: '192.168.10.254', dev: 'eth0', proto: 'static' });
    const ok = pingFlow(sc, 'a', '10.99.0.20');
    expect(ok.res).toBe('ok');
    expect(ok.via).toEqual(['r2']);
    expect(ok.echoes[0].ttl).toBe(63);
  });
  it('router sin ruta: Destination Net Unreachable desde el router', () => {
    const sc = net({ r1: { routes: [] } });
    const o = pingFlow(sc, 'a', '203.0.113.10');
    expect(o.res).toBe('net-unreach');
    expect(o.echoes[0].from).toBe('192.168.10.1');
  });
  it('no toca la escena: devuelve la caché nueva', () => {
    const sc = net();
    pingFlow(sc, 'a', '192.168.20.30');
    expect(sc.cache).toEqual({});
  });
});

describe('traceroute', () => {
  it('a otra red: el gateway y el destino', () => {
    const t = traceFlow(net(), 'a', '192.168.20.30');
    expect(t.res).toBe('ok');
    expect(t.hops.map((h) => h.ip)).toEqual(['192.168.10.1', '192.168.20.30']);
  });
  it('a Internet: todos los routers', () => {
    const t = traceFlow(net(), 'a', '203.0.113.10');
    expect(t.hops.map((h) => h.ip)).toEqual(['192.168.10.1', '198.51.100.1', '203.0.113.129', '203.0.113.1', '203.0.113.10']);
  });
  it('una red privada que el gateway no conoce: sale a Internet y se pierde', () => {
    const t = traceFlow(net(), 'a', '10.99.0.20', 6);
    expect(t.res).toBe('timeout');
    expect(t.hops[0].ip).toBe('192.168.10.1');
    expect(t.hops[1].ip).toBe('198.51.100.1');
    expect(t.hops.slice(2).every((h) => !h.ip)).toBe(true);
  });
});
