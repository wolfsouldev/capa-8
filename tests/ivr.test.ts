import { describe, it, expect } from 'vitest';
import { campus, passAll } from '../src/labs/ivr/scene';
import { sceneOf, ivFlow, ivTrace, reaches, judge, ifTrouble, ifSeg, hostSeg, type IRule } from '../src/engine/ivr';

const ip = { admin: '10.34.10.20', secre: '10.34.10.21', eco: '10.34.16.30', imp: '10.34.16.50', aula: '10.34.120.40', pve: '10.34.9.50' };

describe('cada VLAN, una isla', () => {
  it('sin router no se llega a otra VLAN, pero sí dentro de la misma', () => {
    const N = campus({ stage: 'islas' });
    expect(reaches(N, 'pc-admin', ip.secre)).toBe(true);
    const o = ivFlow(N, 'pc-admin', ip.eco);
    expect(o.res).toBe('unreach');
  });
  it('el broadcast ARP solo llega a los de su VLAN', () => {
    const N = campus({ stage: 'palo' });
    const o = ivFlow(N, 'pc-admin', ip.eco);
    const arp = o.beats.find((b) => b.moves?.some((m) => m.k === 'arp'))!;
    const ends = arp.moves!.map((m) => m.path.at(-1));
    expect(ends).toContain('fw');
    expect(ends).toContain('pc-secre');
    expect(ends).not.toContain('pc-eco');
  });
});

describe('router en un palo', () => {
  it('cruza el troncal dos veces: sube con 10 y baja con 16', () => {
    const N = campus();
    const o = ivFlow(N, 'pc-admin', ip.eco);
    expect(o.res).toBe('ok');
    expect(o.via).toEqual(['fw']);
    expect(o.legs.filter((l) => l.dir === 'ida').map((l) => l.hdr.tag)).toEqual([10, 16]);
    expect(o.legs.filter((l) => l.dir === 'vuelta').map((l) => l.hdr.tag)).toEqual([16, 10]);
    expect(o.tags.sort()).toEqual([10, 16]);
    expect(o.echoes[0].ttl).toBe(63);
    // la trama de subida lleva la etiqueta en el cable del router
    const up = o.beats.flatMap((b) => b.moves ?? []).find((m) => m.k === 'echo')!;
    expect(up.path).toEqual(['pc-admin', 'p:1', 'b:1', 'b:12', 'p:12', 'fw@12', 'fw']);
    expect(up.tags).toEqual([null, null, null, null, 10, 10]);
  });
  it('una VLAN que el troncal no deja pasar deja muda su subinterfaz', () => {
    const N = campus({ ports: { 12: { allowed: [8, 10, 120] } } });
    const fw = N.r!;
    expect(ifTrouble(N, fw.ifs.find((i) => i.name === 'eth0.16')!)).toMatch(/no deja pasar la VLAN 16/);
    const o = ivFlow(N, 'pc-admin', ip.eco);
    expect(o.res).toBe('host-unreach');
    expect(o.p.from).toBe('10.34.10.1');
    // y PC-Eco no llega ni a su gateway
    expect(ivFlow(N, 'pc-eco', '10.34.16.1').res).toBe('unreach');
  });
  it('la VLAN nativa viaja sin etiqueta y no llega a la subinterfaz', () => {
    const N = campus({ ports: { 12: { native: 10 } } });
    expect(ifTrouble(N, N.r!.ifs.find((i) => i.name === 'eth0.10')!)).toMatch(/nativa/);
    expect(reaches(N, 'pc-admin', '10.34.10.1')).toBe(false);
  });
  it('puerto del router en modo acceso: solo llega la VLAN de acceso, sin etiqueta', () => {
    const N = campus({ ports: { 12: { mode: 'access', vlan: 10 } } });
    expect(ifSeg(N, N.r!.ifs.find((i) => i.name === 'eth0.10')!)).toMatch(/^x:/);
    expect(ifSeg(N, N.r!.ifs.find((i) => i.name === 'eth0')!)).toBe('v10');
  });
  it('una subinterfaz con la IP de otra VLAN no sirve de gateway', () => {
    const N = campus({ sub: { 'eth0.16': { ip: '10.34.10.1' }, 'eth0.10': { ip: '10.34.16.1' } } });
    expect(reaches(N, 'pc-admin', ip.eco)).toBe(false);
  });
  it('un PC enchufado a un troncal cae en la VLAN nativa', () => {
    const N = campus({ ports: { 1: { mode: 'trunk', allowed: [10], native: 1 } } });
    expect(hostSeg(N, N.hosts[0])).toBe('v1');
    expect(reaches(N, 'pc-admin', ip.secre)).toBe(false);
  });
  it('sin ip_forward, el router no reenvía', () => {
    const N = campus({ r: { fwd: false } });
    const o = ivFlow(N, 'pc-admin', ip.eco);
    expect(o.res).toBe('timeout');
    expect(o.why).toBe('not-router');
    expect(reaches(N, 'pc-admin', '10.34.10.1')).toBe(true);
  });
  it('llega a Internet con NAT', () => {
    expect(ivFlow(campus(), 'pc-aula', '203.0.113.10').res).toBe('ok');
  });
});

describe('un cable por VLAN', () => {
  it('funciona con dos interfaces físicas y puertos de acceso', () => {
    const N = campus({ stage: 'cables', vlans: [10, 16] });
    const o = ivFlow(N, 'pc-admin', ip.eco);
    expect(o.res).toBe('ok');
    expect(o.tags).toEqual([]);
    expect(o.legs[0].hdr.trunk).toBe(false);
  });
});

describe('switch de capa 3', () => {
  it('enruta con sus SVI sin pasar por el troncal', () => {
    const N = campus({ stage: 'l3' });
    const o = ivFlow(N, 'pc-admin', ip.eco);
    expect(o.res).toBe('ok');
    expect(o.via).toEqual(['sw']);
    expect(o.trunkX).toBe(0);
    const up = o.beats.flatMap((b) => b.moves ?? []).find((m) => m.k === 'echo')!;
    expect(up.path).toEqual(['pc-admin', 'p:1', 'b:1', 'sw']);
  });
  it('sin ip routing, las SVI contestan pero no enrutan', () => {
    const N = campus({ stage: 'l3', routing: false });
    expect(reaches(N, 'pc-admin', '10.34.10.1')).toBe(true);
    expect(ivFlow(N, 'pc-admin', ip.eco).why).toBe('not-router');
  });
  it('una SVI apagada deja sin gateway a su VLAN', () => {
    const N = campus({ stage: 'l3', svi: { 16: { up: false } } });
    expect(reaches(N, 'pc-eco', '10.34.16.1')).toBe(false);
  });
});

describe('reglas entre VLAN', () => {
  const R = (id: number, ifc: string, act: 'pass' | 'block', src: string, dst: string, o: Partial<IRule> = {}): IRule => ({ id, ifc, act, src, dst, proto: 'any', desc: '', ...o });
  it('gana la primera regla que coincide; sin reglas, se bloquea', () => {
    const N = campus({ rules: [R(1, 'eth0.120', 'block', 'net:eth0.120', 'net:eth0.10'), R(2, 'eth0.120', 'pass', 'net:eth0.120', 'any'), passAll('eth0.10', 3), passAll('eth0.16', 4)] });
    expect(judge(N, 'eth0.120', { sip: ip.aula, dip: ip.admin, proto: 'icmp' }).idx).toBe(0);
    expect(reaches(N, 'pc-aula', ip.admin)).toBe(false);
    expect(reaches(N, 'pc-aula', ip.eco)).toBe(true);
    // la respuesta vuelve aunque eth0.16 no lo permita: stateful
    expect(reaches(N, 'pc-admin', ip.aula)).toBe(true);
    // eth0.8 no tiene reglas: pve50 no sale
    expect(reaches(N, 'pve50', ip.admin)).toBe(false);
    const o = ivFlow(N, 'pc-aula', ip.admin);
    expect(o.why).toBe('rule');
    expect(o.p.verdict?.rule?.id).toBe(1);
    expect(o.legs).toHaveLength(1);
  });
  it('por puerto: Admin entra en la web de Proxmox, Aulas no', () => {
    const N = campus({ rules: [R(1, 'eth0.120', 'block', 'any', 'net:eth0.8'), R(2, 'eth0.120', 'pass', 'any', 'any'), R(3, 'eth0.10', 'pass', 'net:eth0.10', '10.34.9.50', { proto: 'tcp', port: 8006 }), passAll('eth0.8', 4)] });
    expect(reaches(N, 'pc-admin', ip.pve, { proto: 'tcp', port: 8006 })).toBe(true);
    expect(reaches(N, 'pc-admin', ip.pve, { proto: 'tcp', port: 22 })).toBe(false);
    expect(reaches(N, 'pc-admin', ip.pve)).toBe(false);
    expect(reaches(N, 'pc-aula', ip.pve, { proto: 'tcp', port: 8006 })).toBe(false);
    expect(ivFlow(N, 'pc-admin', ip.pve, { proto: 'tcp', port: 8006 }).tcp).toBe('open');
    expect(ivFlow(N, 'pc-admin', ip.pve, { proto: 'tcp', port: 22 }).tcp).toBe('timeout');
  });
  it('invertir: Aulas solo a Internet', () => {
    const N = campus({ rules: [R(1, 'eth0.120', 'pass', 'net:eth0.120', '!10.34.0.0/16')] });
    expect(reaches(N, 'pc-aula', '203.0.113.10')).toBe(true);
    expect(reaches(N, 'pc-aula', ip.eco)).toBe(false);
  });
  it('traceroute se para en el firewall que bloquea', () => {
    const N = campus({ rules: [R(1, 'eth0.120', 'block', 'any', 'any')] });
    const t = ivTrace(N, 'pc-aula', ip.eco);
    expect(t.hops.every((h) => !h.ip)).toBe(true);
    const ok = ivTrace(campus(), 'pc-aula', ip.eco);
    expect(ok.hops.map((h) => h.ip)).toEqual(['10.34.120.1', ip.eco]);
  });
  it('la escena del motor del gateway tiene un segmento por VLAN', () => {
    const sc = sceneOf(campus());
    const fw = sc.nodes.find((n) => n.id === 'fw')!;
    expect(fw.ifs.map((i) => i.seg).sort()).toEqual(['v10', 'v120', 'v16', 'v8', 'wan']);
  });
});
