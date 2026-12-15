import { describe, it, expect } from 'vitest';
import { pingFlow, arpingFlow, dissect, csum, frameInfo, sharedMacs, stateOf, TTL0, BCAST, type AHost, type AScene } from '../src/engine/arp';

const H = (id: string, ip: string, mac: string, o: Partial<AHost> = {}): AHost => ({ id, name: id.toUpperCase(), kind: 'pc', ip, prefix: 24, mac, gw: '192.168.10.1', os: 'linux', on: true, icmp: true, x: 0, y: 0, ...o });
const net = (o: { hosts?: AHost[]; extra?: AHost[] } = {}): AScene => ({
  hosts: o.hosts ?? [
    H('r', '192.168.10.1', 'c4:ad:34:00:00:01', { kind: 'router', os: 'net', gw: '' }),
    H('a', '192.168.10.23', '3c:52:82:00:00:23'),
    H('b', '192.168.10.50', '3c:52:82:00:00:50', { os: 'windows' }),
    H('s', '192.168.10.10', 'b8:27:eb:00:00:10'),
    ...(o.extra ?? []),
  ],
  cache: {},
  internet: true,
  hops: [{ ip: '10.20.0.1' }, { ip: '172.16.4.9' }],
  wan: [{ ip: '203.0.113.10', name: 'web', os: 'linux' }],
});

describe('ARP', () => {
  it('pregunta en broadcast, aprende la MAC y el destino también aprende la del origen', () => {
    const sc = net();
    const o = pingFlow(sc, 'a', '192.168.10.50', { now: 1000 });
    expect(o.res).toBe('ok');
    const req = o.frames[0];
    expect(req.dst).toBe(BCAST);
    expect(req.arp).toMatchObject({ op: 1, tpa: '192.168.10.50', tha: '00:00:00:00:00:00' });
    expect(o.frames[1].arp).toMatchObject({ op: 2, sha: '3c:52:82:00:00:50' });
    expect(o.cache.a).toEqual([{ ip: '192.168.10.50', mac: '3c:52:82:00:00:50', st: 'REACHABLE', t: 1000 }]);
    expect(o.cache.b?.[0]).toMatchObject({ ip: '192.168.10.23', st: 'STALE' });
    expect(sc.cache).toEqual({});
  });
  it('con la MAC en caché no pregunta', () => {
    const sc = net();
    sc.cache = pingFlow(sc, 'a', '192.168.10.50').cache;
    const o = pingFlow(sc, 'a', '192.168.10.50');
    expect(o.frames.some((f) => f.arp)).toBe(false);
    expect(o.frames.map((f) => f.icmp?.type)).toEqual([8, 0]);
  });
  it('fuera de la red pregunta por el gateway y el TTL baja uno por router', () => {
    const o = pingFlow(net(), 'a', '203.0.113.10');
    expect(o.frames[0].arp?.tpa).toBe('192.168.10.1');
    expect(o.echoes[0]).toMatchObject({ ok: true, ttl: 64 - 3 });
    expect(o.remote).toBe(true);
  });
  it('ping -t muere en el router n y avisa con su IP', () => {
    const sc = net();
    expect(pingFlow(sc, 'a', '203.0.113.10', { ttl: 1 }).echoes[0]).toMatchObject({ ok: false, why: 'ttl', from: '192.168.10.1' });
    expect(pingFlow(sc, 'a', '203.0.113.10', { ttl: 3 }).echoes[0]).toMatchObject({ why: 'ttl', from: '172.16.4.9' });
    expect(pingFlow(sc, 'a', '203.0.113.10', { ttl: 4 }).res).toBe('ok');
  });
  it('TTL según el sistema del que contesta', () => {
    const sc = net();
    expect(pingFlow(sc, 'a', '192.168.10.50').echoes[0].ttl).toBe(TTL0.windows);
    expect(pingFlow(sc, 'a', '192.168.10.1').echoes[0].ttl).toBe(255);
  });
  it('equipo apagado: FAILED y Destination Host Unreachable desde la IP propia', () => {
    const sc = net();
    sc.hosts[2].on = false;
    const o = pingFlow(sc, 'a', '192.168.10.50', { count: 2 });
    expect(o.res).toBe('unreach');
    expect(o.echoes).toEqual([{ seq: 1, ok: false, why: 'unreach', from: '192.168.10.23' }, { seq: 2, ok: false, why: 'unreach', from: '192.168.10.23' }]);
    expect(o.cache.a[0].st).toBe('FAILED');
    expect(o.frames.filter((f) => f.arp?.op === 1)).toHaveLength(3);
  });
  it('firewall: timeout pero la MAC queda en la caché', () => {
    const sc = net();
    sc.hosts[3].icmp = false;
    const o = pingFlow(sc, 'a', '192.168.10.10');
    expect(o.res).toBe('timeout');
    expect(o.cache.a[0]).toMatchObject({ mac: 'b8:27:eb:00:00:10', st: 'REACHABLE' });
  });
  it('otra red sin gateway: no sale ninguna trama', () => {
    const sc = net();
    sc.hosts[1].gw = '';
    const o = pingFlow(sc, 'a', '8.8.8.8');
    expect(o.res).toBe('no-route');
    expect(o.frames).toHaveLength(0);
  });
  it('IP duplicada: contestan dos y gana el último', () => {
    const o = pingFlow(net({ extra: [H('c', '192.168.10.50', '3c:52:82:00:00:77')] }), 'a', '192.168.10.50');
    expect(o.dup).toBe(true);
    expect(o.cache.a[0].mac).toBe('3c:52:82:00:00:77');
    expect(o.replier).toBe('c');
  });
  it('envenenamiento: el atacante gana el ARP, reenvía y el TTL llega con uno menos', () => {
    const sc = net({ extra: [H('x', '192.168.10.66', '08:00:27:00:00:66', { spoof: '192.168.10.1' })] });
    const o = pingFlow(sc, 'a', '192.168.10.1');
    expect(o.cache.a.find((e) => e.ip === '192.168.10.1')?.mac).toBe('08:00:27:00:00:66');
    expect(o.mitm).toBe('x');
    expect(o.echoes[0]).toMatchObject({ ok: true, ttl: 254 });
    const w = pingFlow({ ...sc, cache: o.cache }, 'a', '203.0.113.10');
    expect(w.echoes[0].ttl).toBe(64 - 3 - 1);
    expect(sharedMacs([...o.cache.a, { ip: '192.168.10.66', mac: '08:00:27:00:00:66', st: 'STALE', t: 0 }])).toEqual(['192.168.10.1', '192.168.10.66']);
  });
  it('una entrada PERMANENT no la cambia ninguna respuesta', () => {
    const sc = net({ extra: [H('x', '192.168.10.66', '08:00:27:00:00:66', { spoof: '192.168.10.1' })] });
    sc.cache = { a: [{ ip: '192.168.10.1', mac: 'c4:ad:34:00:00:01', st: 'PERMANENT', t: 0 }] };
    const o = pingFlow(sc, 'a', '192.168.10.1');
    expect(o.mitm).toBeUndefined();
    expect(o.echoes[0].ttl).toBe(255);
  });
  it('arping ve las dos MAC de una IP duplicada y no toca la caché', () => {
    const sc = net({ extra: [H('c', '192.168.10.50', '3c:52:82:00:00:77')] });
    const o = arpingFlow(sc, 'a', '192.168.10.50', 2);
    expect(new Set(o.replies.map((r) => r.mac)).size).toBe(2);
    expect(o.replies).toHaveLength(4);
    expect(arpingFlow(sc, 'a', '192.168.10.99', 2, true).replies).toHaveLength(0);
  });
  it('STALE pasados 30 s', () => {
    expect(stateOf({ ip: '1.1.1.1', mac: 'x', st: 'REACHABLE', t: 0 }, 31000)).toBe('STALE');
    expect(stateOf({ ip: '1.1.1.1', mac: 'x', st: 'PERMANENT', t: 0 }, 31000)).toBe('PERMANENT');
  });
});

describe('disección', () => {
  const o = pingFlow(net(), 'a', '192.168.10.50');
  it('ARP: 42 bytes con el opcode en el byte 21', () => {
    const d = dissect(o.frames[0]);
    expect(d.bytes).toHaveLength(42);
    expect(d.bytes.slice(0, 6)).toEqual([255, 255, 255, 255, 255, 255]);
    expect(d.bytes.slice(12, 14)).toEqual([8, 6]);
    expect(d.bytes[21]).toBe(1);
    expect(frameInfo(o.frames[0])).toBe('Who has 192.168.10.50? Tell 192.168.10.23');
  });
  it('ICMP: 98 bytes con checksums válidos', () => {
    const d = dissect(o.frames[2]);
    expect(d.bytes).toHaveLength(98);
    expect(csum(d.bytes.slice(14, 34))).toBe(0);
    expect(csum(d.bytes.slice(34))).toBe(0);
    expect(d.bytes[22]).toBe(64);
    expect(d.fields.find((f) => f.k === 'icmp-type')?.val).toBe('8 (Echo request)');
    for (const f of d.fields) expect(f.at + f.len).toBeLessThanOrEqual(98);
  });
  it('Time exceeded lleva la cabecera original', () => {
    const t = pingFlow(net(), 'a', '203.0.113.10', { ttl: 1 }).frames.find((f) => f.icmp?.type === 11)!;
    const d = dissect(t);
    expect(csum(d.bytes.slice(34))).toBe(0);
    expect(frameInfo(t)).toContain('Time-to-live exceeded');
  });
});
