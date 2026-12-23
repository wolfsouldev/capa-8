import { describe, it, expect } from 'vitest';
import { settle, tick, fire, emit, ask, poll, rates, ordered, ntpSrc, inTime, mib, find, pri, fmtOff, clockOf, hms, dia, dev, iosConf, chronyConf, C32, NOC_IP, POOL_IP, PC_IP } from '../src/engine/mon';
import { net, good, CRED, CRED3, OTHERS } from '../src/labs/mon/scene';

describe('la hora', () => {
  it('sin NTP cada reloj va a su aire y se desvía', () => {
    const N = net();
    expect(OTHERS.every((id) => !dev(N, id)!.sync.ok)).toBe(true);
    expect(dia(clockOf(N, dev(N, 'ap')!))).toMatch(/2000/);
    const sw0 = dev(N, 'sw-core')!.off;
    tick(N, 7 * 86400);
    expect(dev(N, 'sw-core')!.off).toBeCloseTo(sw0 - 2.6 * 7, 0);
  });
  it('el NOC necesita el firewall abierto; los demás, allow', () => {
    const N = net({ ntp: 'campus' });
    expect(ntpSrc(N, dev(N, 'noc')!)).toMatchObject({ ok: false, why: expect.stringMatching(/firewall/) });
    N.fw.ntpOut = true;
    settle(N);
    expect(dev(N, 'noc')!.sync).toMatchObject({ ok: true, st: 3 });
    expect(ntpSrc(N, dev(N, 'moodle')!)).toMatchObject({ ok: false, why: expect.stringMatching(/allow/) });
    N.srv.allow = true;
    settle(N);
    expect(OTHERS.every((id) => inTime(N, dev(N, id)!))).toBe(true);
    expect(dev(N, 'moodle')!.sync.st).toBe(4);
  });
  it('sin Internet, local stratum: todos de acuerdo aunque no sea la hora buena', () => {
    const N = net({ ntp: 'campus', allow: true });
    expect(dev(N, 'moodle')!.sync.ok).toBe(false);
    N.srv.local = true;
    settle(N);
    expect(OTHERS.every((id) => dev(N, id)!.sync.ok && Math.abs(dev(N, id)!.off - dev(N, 'noc')!.off) < 0.01)).toBe(true);
    expect(dev(N, 'moodle')!.sync.st).toBe(11);
    expect(dev(N, 'noc')!.sync).toMatchObject({ ok: true, st: 10, src: 'LOCAL' });
  });
  it('el AP sin pila arranca en el año 2000, y NTP lo arregla', () => {
    const N = good();
    fire(N, 'reboot');
    expect(inTime(N, dev(N, 'ap')!)).toBe(true);
    expect(N.logs.filter((l) => l.host === 'ap-biblio').some((l) => dia(l.dt).includes('2000'))).toBe(true);
    const M = net();
    fire(M, 'reboot');
    expect(dia(clockOf(M, dev(M, 'ap')!))).toMatch(/2000/);
  });
  it('formatos', () => {
    expect(fmtOff(-252)).toBe('−4 min 12 s');
    expect(hms(clockOf(net(), dev(net(), 'noc')!))).toBe('10:00:11');
    expect(pri('local7', 3)).toBe(187);
    expect(pri('authpriv', 6)).toBe(86);
  });
});

describe('syslog', () => {
  it('sin colector, local; sin escuchar, perdido; con nivel bajo, filtrado', () => {
    const N = net();
    expect(fire(N, 'config').out[0].fate).toBe('local');
    dev(N, 'r-borde')!.log.host = NOC_IP;
    expect(fire(N, 'config').out[0]).toMatchObject({ fate: 'lost', why: expect.stringMatching(/UDP 514/) });
    N.srv.udp = true;
    expect(fire(N, 'config').out[0].fate).toBe('ok');
    dev(N, 'moodle')!.log = { host: NOC_IP, level: 3, tcp: false };
    const r = fire(N, 'login');
    expect(r.out.map((o) => o.fate)).toEqual(['filtered', 'filtered', 'filtered', 'filtered', 'ok']);
    expect(N.wire.at(-1)!.text).toMatch(/^<83>Dec 22 /);
  });
  it('TCP necesita imtcp', () => {
    const N = net({ udp: true, log: { 'r-borde': { tcp: true } } });
    expect(fire(N, 'config').out[0].fate).toBe('lost');
    N.srv.tcp = true;
    expect(fire(N, 'config').out[0].fate).toBe('ok');
  });
  it('con los relojes mal, el incidente sale desordenado; con NTP, en orden', () => {
    const N = net({ udp: true, log: 'all' });
    fire(N, 'incidente');
    expect(ordered(N.logs)).toBe(false);
    const M = good();
    fire(M, 'incidente');
    expect(ordered(M.logs)).toBe(true);
    expect(M.logs.filter((l) => l.tag === 'inc').length).toBe(7);
  });
});

describe('SNMP', () => {
  it('community mala o ACL: timeout; v3 contraseña mala: error', () => {
    const N = net();
    const sw = dev(N, 'sw-core')!;
    expect(ask(N, sw, CRED()).ok).toBe(true);
    expect(ask(N, sw, CRED({ comm: 'publico' }))).toMatchObject({ ok: false, err: 'timeout' });
    expect(ask(N, sw, CRED({ comm: 'private' }), PC_IP, true).ok).toBe(true);
    sw.snmp = { ...sw.snmp, acl: NOC_IP };
    expect(ask(N, sw, CRED(), PC_IP).ok).toBe(false);
    expect(ask(N, sw, CRED()).ok).toBe(true);
    const G = good();
    expect(ask(G, dev(G, 'sw-core'), CRED3).ok).toBe(true);
    expect(ask(G, dev(G, 'sw-core'), { ...CRED3, pass: 'x' })).toMatchObject({ ok: false, err: 'auth' });
    expect(ask(G, dev(G, 'sw-core'), CRED()).ok).toBe(false);
  });
  it('el sondeo guarda el estado y avisa cuando deja de contestar', () => {
    const N = net();
    expect(OTHERS.every((id) => N.srv.last[id].ok)).toBe(true);
    N.srv.cred['ap'] = CRED({ comm: 'mal' });
    poll(N, 'ap');
    expect(N.srv.alerts.at(-1)!.text).toMatch(/no contesta/);
  });
  it('traps al momento; sin traps, se ve al siguiente sondeo', () => {
    const N = net();
    expect(fire(N, 'link-down').traps.length).toBe(0);
    tick(N, 300);
    expect(N.srv.alerts.some((a) => a.k === 'poll' && /Gi0\/12/.test(a.text))).toBe(true);
    const G = good();
    const r = fire(G, 'link-down');
    expect(r.traps[0].ok).toBe(true);
    expect(G.srv.alerts.at(-1)).toMatchObject({ k: 'trap', dev: 'sw-core' });
  });
  it('contadores y tasa de tráfico', () => {
    const N = good();
    tick(N, 86400);
    const r = rates(N).filter((x) => x.mbps != null);
    expect(r.length).toBeGreaterThan(20);
    expect(Math.max(...r.map((x) => x.mbps!))).toBeGreaterThan(200);
    const c32 = Number(find(N, dev(N, 'r-borde')!, 'ifInOctets.1').rows[0][3]);
    expect(c32).toBeLessThan(C32);
    expect(find(N, dev(N, 'sw-core')!, 'sysUpTime.0').rows[0][3]).toMatch(/^\(\d+\) 42 days/);
    expect(find(N, dev(N, 'sw-core')!, 'ifDescr').rows.length).toBe(5);
    expect(mib(N, dev(N, 'ap')!).length).toBeGreaterThan(10);
  });
  it('configuración en texto', () => {
    const G = good();
    expect(iosConf(G, dev(G, 'sw-core')!).join('\n')).toMatch(/ntp server 10.34.0.10[\s\S]*snmp-server user noc/);
    expect(chronyConf(G, dev(G, 'noc')!).join('\n')).toMatch(/pool pool.ntp.org iburst[\s\S]*allow 10.34.0.0\/16/);
    expect(POOL_IP).toBe('203.0.113.123');
  });
});

describe('los retos tienen solución', () => {
  const arrives = (N: ReturnType<typeof net>, id: string, sev: number) => emit(JSON.parse(JSON.stringify(N)), id, 'daemon', sev, 'x').fate === 'ok';
  it('sin salida a Internet: local stratum', () => {
    const N = net();
    dev(N, 'noc')!.ntp = POOL_IP;
    N.srv.allow = true;
    N.srv.local = true;
    for (const id of OTHERS) dev(N, id)!.ntp = NOC_IP;
    settle(N);
    expect(N.devs.every((d) => d.sync.ok && Math.abs(d.off - dev(N, 'noc')!.off) < 1)).toBe(true);
    expect(N.fw.ntpOut).toBe(false);
  });
  it('tres averías', () => {
    const N = net({ ntp: { noc: POOL_IP, 'r-borde': NOC_IP, 'sw-core': NOC_IP, moodle: '10.34.0.100', ap: NOC_IP }, allow: true, fwNtp: true, log: 'all', udp: false, tcp: true, cred: { 'sw-core': { comm: 'publico' } } });
    expect(OTHERS.some((id) => arrives(N, id, 3))).toBe(false);
    N.srv.udp = true;
    N.srv.cred['sw-core'].comm = 'public';
    dev(N, 'moodle')!.ntp = NOC_IP;
    settle(N);
    expect(OTHERS.every((id) => arrives(N, id, 3))).toBe(true);
    expect(OTHERS.every((id) => ask(N, dev(N, id), N.srv.cred[id]).ok)).toBe(true);
    expect(N.devs.every((d) => inTime(N, d))).toBe(true);
  });
  it('SNMP blindado con ACL y sin escritura', () => {
    const N = net();
    for (const id of OTHERS) dev(N, id)!.snmp = { ...dev(N, id)!.snmp, rw: '', acl: NOC_IP };
    expect(OTHERS.some((id) => ask(N, dev(N, id), CRED(), PC_IP).ok)).toBe(false);
    expect(OTHERS.every((id) => ask(N, dev(N, id), N.srv.cred[id]).ok)).toBe(true);
  });
  it('la sala completa, y un mes después', () => {
    const N = good();
    tick(N, 30 * 86400);
    expect(N.devs.every((d) => inTime(N, d))).toBe(true);
    expect(OTHERS.every((id) => arrives(N, id, 4))).toBe(true);
    expect(fire(N, 'link-down').traps[0].ok).toBe(true);
  });
});
