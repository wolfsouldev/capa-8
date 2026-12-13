import { describe, it, expect } from 'vitest';
import { info, prefixOf, parseCidr, kindOf, catOf, hostIpProblem, bitsOf, fromBits, binIp, samePair } from '../src/engine/ipv4';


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
