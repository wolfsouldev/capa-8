import { describe, expect, it } from 'vitest';
import { causes, cfg0, diffs, fine, mtr, ping, pmtu, probe, trace, web, type Cfg, type Dg } from '../src/engine/dg';
import { bpf, display, dump, look, tree } from '../src/engine/dgcap';

const C = (f: (c: Cfg) => void = () => {}) => { const c = cfg0(); f(c); return c; };
const n = (c: Cfg, pt: 'ana' | 'r2' | 'r3' | 'srv', q: string, page: 'notas' | 'hola' = 'notas') => { const f = display(q); if (!f.ok) throw f.e; return look(web(c, 'ana', page).pk, pt).filter(f.f).length; };
const HOLE = (c: Cfg) => { c.l3.mtu = 1420; c.ptb = { r1: true, r2: false, r3: false }; };

describe('la red sana', () => {
  it('abre, y no hay nada raro', () => {
    const f = web(C(), 'ana');
    expect(f.code).toBe('ok');
    expect(f.t.total).toBeLessThan(200);
    expect(f.t.dns < f.t.conn && f.t.conn < f.t.tls && f.t.tls < f.t.first && f.t.first <= f.t.total).toBe(true);
    expect(causes(C())).toEqual([]);
    expect(fine(C())).toBe(true);
    expect(n(C(), 'ana', 'tcp.analysis.flags')).toBe(0);
    expect(n(C(), 'srv', 'tcp.analysis.flags')).toBe(0);
  });
  it('traceroute enseña los tres routers y el servidor', () => {
    expect(trace(C(), 'ana', 'srv').hops.map((h) => h.ip)).toEqual(['10.34.10.1', '10.34.0.2', '10.34.0.6', '10.34.30.10']);
    expect(trace(C(), 'srv', 'ana').hops.map((h) => h.ip)).toEqual(['10.34.30.1', '10.34.0.5', '10.34.0.1', '10.34.10.21']);
  });
  it('el TTL baja en cada router', () => {
    const f = web(C(), 'ana');
    const ttl = (pt: 'ana' | 'r1' | 'r2' | 'srv') => look(f.pk, pt).find((r) => r.p.f === 'S')!.ttl;
    expect([ttl('ana'), ttl('r1'), ttl('r2'), ttl('srv')]).toEqual([64, 64, 63, 61]);
  });
});
describe('averías', () => {
  it('parado da RST, y el cortafuegos da silencio', () => {
    expect(web(C((c) => { c.web = 'stop'; }), 'ana').code).toBe('refused');
    expect(n(C((c) => { c.web = 'stop'; }), 'ana', 'tcp.flags.reset == 1')).toBe(1);
    const fw = C((c) => { c.fw = true; });
    expect(web(fw, 'ana').code).toBe('timeout');
    expect(n(fw, 'ana', 'tcp.flags.syn == 1')).toBe(4);
    expect(n(fw, 'r3', 'tcp.flags.syn == 1')).toBe(4);
    expect(n(fw, 'srv', 'tcp')).toBe(0);
    expect(web(fw, 'ana', 'hola').ok).toBe(true);
  });
  it('agujero negro: lo pequeño pasa, lo grande se para, y se ve entre R3 y R2', () => {
    const c = C(HOLE);
    expect(ping(c, 'ana', 'srv').ok).toBe(true);
    expect(web(c, 'ana', 'hola').ok).toBe(true);
    expect(web(c, 'ana').code).toBe('stuck');
    expect(n(c, 'r3', 'frame.len > 1450')).toBeGreaterThan(2);
    expect(n(c, 'r2', 'frame.len > 1450')).toBe(0);
    expect(causes(c)).toEqual(['mtu']);
    expect(pmtu(c, 'ana', 'srv')).toBe(1420);
    const r = ping(c, 'ana', 'srv', { size: 1472, df: true });
    expect([r.ok, r.rows[0].by]).toEqual([false, '']);
    expect(ping(c, 'ana', 'srv', { size: 1392, df: true }).ok).toBe(true);
    expect(ping(c, 'ana', 'srv', { size: 1393, df: true }).ok).toBe(false);
  });
  it('se arregla dejando que avisen, o ajustando el MSS', () => {
    const a = C((c) => { HOLE(c); c.ptb.r3 = true; });
    expect(web(a, 'ana').ok).toBe(true);
    expect(n(a, 'srv', 'icmp.type == 3')).toBeGreaterThan(0);
    const m = C((c) => { HOLE(c); c.mss = 1380; });
    expect(web(m, 'ana').ok).toBe(true);
    expect(n(m, 'srv', 'icmp')).toBe(0);
    expect(causes(m)).toEqual([]);
    expect(causes(C((c) => { HOLE(c); c.mss = 1400; }))).toEqual(['mtu']);
  });
  it('sin ruta de vuelta: el servidor contesta y Ana no lo ve', () => {
    const c = C((x) => { x.r3 = ''; });
    expect(web(c, 'ana', 'notas', { byIp: true }).code).toBe('timeout');
    const f = web(c, 'ana', 'notas', { byIp: true });
    const sa = (pt: 'ana' | 'srv') => look(f.pk, pt).filter((r) => r.p.f === 'SA').length;
    expect([sa('srv') > 0, sa('ana')]).toEqual([true, 0]);
    expect(causes(c)).toEqual(['vuelta']);
  });
  it('la vuelta por otro lado solo rompe si hay un cortafuegos con estado', () => {
    const c = C((x) => { x.r3 = 'r1'; });
    expect(web(c, 'ana').ok).toBe(true);
    const h = trace(c, 'ana', 'srv').hops;
    expect(h[1].ms[0]!).toBeLessThan(3);
    expect(h[2].ms[0]!).toBeGreaterThan(20);
    c.state = true;
    expect(ping(c, 'ana', 'srv').ok).toBe(true);
    expect(web(c, 'ana').code).toBe('half');
    expect(causes(c)).toEqual(['asim']);
  });
  it('bucle y falta de ruta', () => {
    const b = C((c) => { c.r2 = 'r1'; });
    expect(web(b, 'ana', 'notas', { byIp: true }).code).toBe('loop');
    const h = trace(b, 'ana', 'srv').hops;
    expect(h[1].node).toBe(h[3].node);
    expect(web(C((c) => { c.r2 = ''; }), 'ana', 'notas', { byIp: true }).code).toBe('noroute');
  });
  it('las pérdidas se ven en la captura, y la página abre igual', () => {
    const c = C((x) => { x.l2.loss = 8; });
    const f = web(c, 'ana');
    expect(f.ok).toBe(true);
    expect(n(c, 'ana', 'tcp.analysis.flags') + n(c, 'srv', 'tcp.analysis.flags')).toBeGreaterThan(0);
    const m = mtr(c, 'ana', 'srv');
    expect(m[0].loss).toBe(0);
    expect(m.slice(1).every((r) => r.loss > 5)).toBe(true);
  });
  it('un router que contesta poco no es pérdida', () => {
    const m = mtr(C((c) => { c.lim = true; }), 'ana', 'srv');
    expect(m[1].loss).toBeGreaterThan(50);
    expect([m[2].loss, m[3].loss]).toEqual([0, 0]);
  });
  it('un router callado sale con asteriscos, y se sigue', () => {
    const r = trace(C((c) => { c.ttl.r2 = false; }), 'ana', 'srv');
    expect(r.hops[1].ms).toEqual([null, null, null]);
    expect(r.ok).toBe(true);
  });
  it('sin ping, el traceroute por TCP llega', () => {
    const c = C((x) => { x.echo = false; });
    expect(trace(c, 'ana', 'srv', 'icmp').ok).toBe(false);
    expect(trace(c, 'ana', 'srv', 'tcp').ok).toBe(true);
  });
  it('lento: el ACK de la petición llega pronto y los datos no', () => {
    const f = web(C((c) => { c.web = 'slow'; }), 'ana');
    expect(f.t.conn).toBeLessThan(50);
    expect(f.t.first - f.t.tls).toBeGreaterThan(3000);
    expect(n(C((c) => { c.web = 'slow'; }), 'ana', 'frame.time_delta > 1')).toBe(1);
  });
  it('DNS que miente, y Ana sin puerta', () => {
    expect(web(C((c) => { c.dns = 'bad'; }), 'ana').code).toBe('nohost');
    expect(web(C((c) => { c.dns = 'bad'; }), 'ana', 'notas', { byIp: true }).ok).toBe(true);
    const g = C((c) => { c.gw = '10.34.10.254'; });
    expect(web(g, 'ana').code).toBe('gw');
    expect(web(g, 'luis').ok).toBe(true);
    expect(probe(g, 'ana', 'arp').ok).toBe(false);
  });
  it('todas las causas se notan en la página', () => {
    const all: ((c: Cfg) => void)[] = [(c) => { c.la.half = true; }, (c) => { c.gw = '10.34.10.254'; }, (c) => { c.dns = 'stop'; }, (c) => { c.r2 = ''; }, (c) => { c.r2 = 'r1'; }, (c) => { c.r3 = ''; }, (c) => { c.r3 = 'r1'; c.state = true; }, HOLE, (c) => { c.l3.loss = 10; }, (c) => { c.l3.ms = 180; }, (c) => { c.fw = true; }, (c) => { c.web = 'stop'; }, (c) => { c.web = 'slow'; }, (c) => { c.web = 'e500'; }];
    const ids = all.map((f) => { const c = C(f); const r = causes(c); expect(r.length).toBe(1); return r[0]; });
    expect(new Set(ids).size).toBe(14);
  });
});
describe('filtros', () => {
  it('pantalla y captura no se escriben igual', () => {
    expect(display('tcp.port == 443 && !tls').ok).toBe(true);
    expect(display('host 10.34.30.10').ok).toBe(false);
    expect(display('tcp.port ==').ok).toBe(false);
    expect(display('(dns || icmp').ok).toBe(false);
    expect(bpf('host 10.34.30.10 and port 443').ok).toBe(true);
    expect(bpf('tcp.port == 443').ok).toBe(false);
    const rows = look(web(C(), 'ana').pk, 'ana');
    const c = (f: ReturnType<typeof bpf>) => (f.ok ? rows.filter(f.f).length : -1);
    expect(c(bpf('port 53'))).toBe(2);
    expect(c(bpf('not port 53'))).toBe(rows.length - 2);
    expect(c(bpf("'tcp[tcpflags] & tcp-syn != 0'"))).toBe(2);
    expect(c(display('ip.src == 10.34.10.0/24 and tcp.len > 0'))).toBe(2);
    expect(c(display('udp'))).toBe(2);
    expect(rows.every((r) => dump(r).includes('IP') && tree(r).length >= 4)).toBe(true);
  });
  it('lo que se ha cambiado', () => {
    const S = { c: C((c) => { c.mss = 1380; c.ptb.r3 = false; }), base: C() } as Dg;
    expect(diffs(S)).toEqual(['ptb.r3', 'mss']);
  });
});
