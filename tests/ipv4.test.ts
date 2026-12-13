import { describe, it, expect } from 'vitest';
import { info, prefixOf, parseCidr, kindOf, catOf, hostIpProblem, pingSim, problems, allTalk, bitsOf, fromBits, binIp, samePair, type IpScene, type IpHost } from '../src/engine/ipv4';
import { exec } from '../src/engine/term/shell';
import { SimNet, demoSpec } from '../src/engine/term/net';

const H = (id: string, ip: string, prefix = 24, gw = '', kind: IpHost['kind'] = 'pc'): IpHost => ({ id, name: id.toUpperCase(), kind, ip, prefix, gw });
const sc = (hosts: IpHost[], internet = true): IpScene => ({ hosts, internet, wan: [{ ip: '203.0.113.10', name: 'web.example.com' }] });
const text = (r: ReturnType<typeof exec>) => r.chunks.flatMap((c) => c.lines.map((l) => l.map((s) => s[0]).join(''))).join('\n');

describe('bits y máscaras', () => {
  it('convierte entre decimal y binario', () => {
    expect(binIp('192.168.10.23')).toBe('11000000.10101000.00001010.00010111');
    expect(fromBits(bitsOf('172.31.200.7'))).toBe('172.31.200.7');
  });
  it('máscara ↔ prefijo', () => {
    expect(prefixOf('255.255.255.0')).toBe(24);
    expect(prefixOf('255.255.255.192')).toBe(26);
    expect(prefixOf('255.255.0.255')).toBeNull();
    expect(prefixOf('255.255.255.255')).toBe(32);
    expect(parseCidr('10.0.5.77/12')).toEqual({ ip: '10.0.5.77', prefix: 12 });
    expect(parseCidr('192.168.1.5 255.255.255.128')).toEqual({ ip: '192.168.1.5', prefix: 25 });
    expect(parseCidr('192.168.1.300/24')).toBeNull();
  });
  it('red, broadcast y hosts', () => {
    const i = info('192.168.10.23', 24);
    expect([i.net, i.bcast, i.first, i.last, i.usable]).toEqual(['192.168.10.0', '192.168.10.255', '192.168.10.1', '192.168.10.254', 254]);
    const j = info('192.168.10.100', 26);
    expect([j.net, j.bcast, j.first, j.last, j.usable, j.mask]).toEqual(['192.168.10.64', '192.168.10.127', '192.168.10.65', '192.168.10.126', 62, '255.255.255.192']);
    expect(info('10.20.30.40', 8).usable).toBe(16777214);
    expect(info('10.0.0.1', 30).usable).toBe(2);
  });
  it('tipos de dirección', () => {
    expect(kindOf('172.20.1.1')).toBe('privada');
    expect(kindOf('172.32.1.1')).toBe('publica');
    expect(kindOf('169.254.37.12')).toBe('apipa');
    expect(kindOf('127.0.0.1')).toBe('loopback');
    expect(kindOf('8.8.8.8')).toBe('publica');
    expect(catOf('192.168.1.255/24').cat).toBe('novale');
    expect(catOf('10.0.0.0/8').cat).toBe('novale');
    expect(catOf('10.0.0.0/16').cat).toBe('novale');
    expect(catOf('10.1.0.0/8').cat).toBe('privada');
    expect(hostIpProblem('192.168.10.0', 24)).toBe('red');
    expect(hostIpProblem('192.168.10.63', 26)).toBe('broadcast');
    expect(hostIpProblem('192.168.10.64', 24)).toBeNull();
    expect(samePair('192.168.1.10/25', '192.168.1.200')).toBe(false);
  });
});

describe('ping en la red del aula', () => {
  const R = H('rt', '192.168.10.1', 24, '', 'router');
  it('misma red: directo', () => {
    const o = pingSim(sc([H('a', '192.168.10.23'), H('b', '192.168.10.50')]), 'a', '192.168.10.50');
    expect(o.res).toBe('ok');
    expect(o.via).toBe(false);
    expect(o.beats[0].look?.same).toBe(true);
  });
  it('otra red sin gateway: Network is unreachable', () => {
    expect(pingSim(sc([H('a', '192.168.10.23'), H('c', '192.168.1.40')]), 'a', '192.168.1.40').res).toBe('net-unreach');
  });
  it('nadie con esa IP', () => {
    expect(pingSim(sc([H('a', '192.168.10.23')]), 'a', '192.168.10.99').res).toBe('host-unreach');
  });
  it('máscara equivocada en el destino: la respuesta no vuelve', () => {
    const s = sc([H('a', '192.168.10.23'), H('b', '192.168.10.200', 25)]);
    expect(pingSim(s, 'a', '192.168.10.200').res).toBe('no-reply');
    expect(allTalk(s)).toBe(false);
    s.hosts[1].prefix = 24;
    expect(allTalk(s)).toBe(true);
  });
  it('gateway fuera de la red del destino: no contesta', () => {
    // el gateway de B (.129) sí está en su /25, pero nadie tiene esa IP
    expect(pingSim(sc([R, H('a', '192.168.10.23'), H('b', '192.168.10.200', 25, '192.168.10.129')]), 'a', '192.168.10.200').res).toBe('no-reply');
  });
  it('máscara pequeña en el origen: va por el router y funciona', () => {
    const o = pingSim(sc([R, H('a', '192.168.10.23', 25, '192.168.10.1'), H('b', '192.168.10.200')]), 'a', '192.168.10.200');
    expect([o.res, o.via]).toEqual(['ok', true]);
  });
  it('a Internet por el router', () => {
    const o = pingSim(sc([R, H('a', '192.168.10.23', 24, '192.168.10.1')]), 'a', '203.0.113.10');
    expect(o.res).toBe('ok');
    expect(o.via).toBe(true);
    expect(pingSim(sc([R, H('a', '192.168.10.23', 24, '192.168.10.1')], false), 'a', '203.0.113.10').res).toBe('no-reply');
  });
  it('gateway que no es router', () => {
    expect(pingSim(sc([H('a', '192.168.10.23', 24, '192.168.10.50'), H('b', '192.168.10.50')]), 'a', '203.0.113.10').res).toBe('no-reply');
  });
  it('IP duplicada', () => {
    const s = sc([H('a', '192.168.10.23'), H('b', '192.168.10.50'), H('d', '192.168.10.50')]);
    expect(pingSim(s, 'a', '192.168.10.50').dup).toEqual(['b', 'd']);
    expect(problems(s, s.hosts[2]).join()).toContain('misma IP');
    expect(allTalk(s)).toBe(false);
  });
  it('broadcast y dirección de red', () => {
    const s = sc([H('a', '192.168.10.23'), H('x', '192.168.10.0')]);
    expect(pingSim(s, 'a', '192.168.10.255').res).toBe('bcast');
    expect(pingSim(s, 'x', '192.168.10.23').res).toBe('bad-ip');
  });
});

describe('terminal: ipcalc e ip addr', () => {
  it('ipcalc como el de Debian', () => {
    const t = text(exec('ipcalc 192.168.10.23/26', new SimNet(demoSpec())));
    expect(t).toContain('Network:   192.168.10.0/26');
    expect(t).toContain('11000000.10101000.00001010.00 010111');
    expect(t).toContain('Broadcast: 192.168.10.63');
    expect(t).toContain('Hosts/Net: 62');
    expect(t).toContain('Class C, Private Internet');
    expect(text(exec('ipcalc 10.1.2.3', new SimNet(demoSpec())))).toContain('255.0.0.0 = 8');
    expect(text(exec('ipcalc 192.168.1.5 255.255.255.128', new SimNet(demoSpec())))).toContain('= 25');
  });
  it('cambiar la IP necesita sudo y una sola IP', () => {
    const n = new SimNet(demoSpec());
    expect(text(exec('ip addr add 192.168.10.40/24 dev eth0', n))).toContain('Operation not permitted');
    expect(text(exec('sudo ip addr add 192.168.10.40/24 dev eth0', n))).toContain('sola IP');
    exec(`sudo ip addr del ${n.i.ip}/${n.i.prefix} dev eth0`, n);
    expect(n.i.ip).toBeUndefined();
    exec('sudo ip addr add 192.168.10.40/24 dev eth0', n);
    expect([n.i.ip, n.i.prefix]).toEqual(['192.168.10.40', 24]);
    expect(text(exec('sudo ip addr add 192.168.10.40/24 dev eth0', n))).toContain('File exists');
  });
  it('gateway fuera de la red', () => {
    const n = new SimNet(demoSpec());
    exec('sudo ip route del default', n);
    expect(n.s.gw).toBeUndefined();
    expect(text(exec('sudo ip route add default via 10.9.9.9', n))).toContain('Nexthop has invalid gateway');
    exec('sudo ip route add default via 192.168.10.1', n);
    expect(n.s.gw).toBe('192.168.10.1');
  });
  it('ping al broadcast', () => {
    expect(text(exec('ping 192.168.10.255', new SimNet(demoSpec())))).toContain('Do you want to ping broadcast');
  });
});
