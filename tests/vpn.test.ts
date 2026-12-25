import { describe, it, expect } from 'vitest';
import { can, dstOf, handshake, rib, safe, trip, tunnel, type Vpn } from '../src/engine/vpn';
import { genKey, isKey, owner, parseWg, pubOf } from '../src/engine/wg';
import { conf, ios } from '../src/engine/vpnios';
import { cli, file, good, ike, KEY, net, PF, RT1, RT2, RWG, S2S, tunIf, wgGood, ADDR, EP } from '../src/labs/vpn/scene';

const WG = { wg: wgGood(), up: ['vpn', 'casa', 'movil'] as ('vpn' | 'casa' | 'movil')[], fwd: true, acl: ['wg'] as const, r1: [PF, RWG] };
const mk = (o: any = {}) => net({ ...WG, ...o } as any);
const t = (N: Vpn, a: string, b: string, w: any = 'ping') => trip(N, a, dstOf(N, b)!, w);

describe('claves y wg0.conf', () => {
  it('las claves tienen forma de clave, y la pública sale de la privada', () => {
    const k = genKey('casa', 1);
    expect(isKey(k) && isKey(pubOf(k))).toBe(true);
    expect(pubOf(k)).toBe(pubOf(k));
    expect(pubOf(k)).not.toBe(k);
    expect(genKey('casa', 2)).not.toBe(k);
  });
  it('lee un fichero bueno y señala la línea de cada error', () => {
    const N = net();
    expect(parseWg(cli(N, 'casa', '10.34.0.0/16')).errs).toEqual([]);
    const e = parseWg('[Interface]\nAddress = 10.34.99.2/24\nPrivateKey = hola\nEndpoint = 1.2.3.4:5\n[Peer]\nAllowedIPs = 10.34.300.0/24').errs;
    expect(e.map((x) => x.line)).toEqual([3, 4, 5, 6]);
  });
  it('AllowedIPs guarda la red, y gana el prefijo más largo', () => {
    const N = net();
    const c = parseWg(file(N, 'vpn', { addr: '10.34.99.1/24' }, [{ of: 'casa', allowed: '10.34.99.2/24' }, { of: 'movil', allowed: '10.34.99.3/32' }])).cfg;
    expect(c.peers[0].allowed[0]).toEqual({ ip: '10.34.99.0', len: 24 });
    expect(owner(c, '10.34.99.3')!.p.pub).toBe(pubOf(N.wg.movil.key));
    expect(owner(c, '10.34.99.2')!.p.pub).toBe(pubOf(N.wg.casa.key));
  });
});
describe('WireGuard', () => {
  it('sin túnel, una privada no existe en Internet; la web sí', () => {
    const N = net();
    expect(t(N, 'casa', 'moodle').res).toBe('private');
    expect(t(N, 'casa', 'web', 'http').ok).toBe(true);
    expect(t(N, 'casa', 'web', 'http').seen).toBe('198.51.100.77');
    expect(safe(N, 'casa', 'web', 'http')).toBe(false);
  });
  it('con todo puesto se llega, y cifrado', () => {
    const N = mk();
    for (const b of ['vpn', 'moodle', 'aula']) expect(safe(N, 'casa', b)).toBe(true);
    expect(t(N, 'casa', 'web', 'http').wg).toBe(false);
    expect(t(N, 'movil', 'web', 'http').seen).toBe('203.0.113.2');
    expect(can(N, 'movil', 'casa')).toBe(true);
  });
  it('cada fallo del saludo tiene su causa', () => {
    const code = (N: Vpn) => handshake(N, 'casa').code;
    expect(code(mk({ acl: [] }))).toBe('acl');
    expect(code(mk({ r1: [RWG] }))).toBe('nopf');
    expect(code(mk({ up: ['casa'] }))).toBe('srvdown');
    expect(code(mk({ wg: (N: Vpn) => ({ ...wgGood()(N), casa: cli(N, 'casa', '10.34.0.0/16', { ep: '10.34.30.5:51820' }) }) }))).toBe('epriv');
    expect(code(mk({ wg: (N: Vpn) => ({ ...wgGood()(N), casa: cli(N, 'casa', '10.34.0.0/16', { key: pubOf(N.wg.casa.key) }) }) }))).toBe('badpub');
    expect(code(mk({ wg: (N: Vpn) => ({ ...wgGood()(N), casa: file(N, 'casa', { addr: ADDR.casa, key: genKey('casa', 9) }, [{ of: 'vpn', allowed: '10.34.0.0/16', ep: EP }]) }) }))).toBe('nopeer');
  });
  it('del servidor para dentro: reenvío, ruta de vuelta o enmascarar', () => {
    expect(t(mk({ fwd: false }), 'casa', 'moodle').res).toBe('nofwd');
    expect(t(mk({ fwd: false }), 'casa', 'vpn').ok).toBe(true);
    expect(t(mk({ r1: [PF] }), 'casa', 'moodle').res).toBe('noback');
    const m = mk({ r1: [PF], wg: (N: Vpn) => ({ ...wgGood()(N), vpn: file(N, 'vpn', { addr: ADDR.vpn, port: 51820, masq: true }, [{ of: 'casa', allowed: '10.34.99.2/32' }]) }) });
    expect(t(m, 'casa', 'moodle').ok).toBe(true);
    expect(t(m, 'casa', 'moodle').seen).toBe('10.34.30.5');
  });
  it('una dirección que no es la suya se tira', () => {
    const N = mk({ wg: (N: Vpn) => ({ ...wgGood()(N), casa: file(N, 'casa', { addr: '10.34.99.7/24' }, [{ of: 'vpn', allowed: '10.34.0.0/16', ep: EP }]) }) });
    expect(t(N, 'casa', 'moodle').res).toBe('allowed');
  });
  it('de dentro hacia el cliente hace falta keepalive', () => {
    expect(t(mk(), 'aula', 'casa').ok).toBe(true);
    expect(t(mk({ wg: wgGood('10.34.0.0/16', {}) }), 'aula', 'casa').res).toBe('sleep');
  });
  it('si la cafetería usa la misma red, gana lo cercano, salvo un /32', () => {
    expect(t(mk({ lan: '10.34.30' }), 'casa', 'moodle').res).toBe('clash');
    expect(t(mk({ lan: '10.34.30' }), 'casa', 'aula').ok).toBe(true);
    expect(t(mk({ lan: '10.34.30', wg: wgGood('10.34.0.0/16, 10.34.30.20/32') }), 'casa', 'moodle').ok).toBe(true);
  });
});
describe('sitio a sitio', () => {
  const two = (a: string[][], b: string[][], acl: any = ['ike', 'esp']) => net({ r1: a, r2: b, acl });
  it('un túnel GRE une, pero no cifra', () => {
    const N = two([tunIf('r1', false), RT1], [tunIf('r2', false), RT2], ['gre']);
    expect(can(N, 'sede', 'moodle', 'http')).toBe(true);
    expect(safe(N, 'sede', 'moodle', 'http')).toBe(false);
    expect(tunnel(two([tunIf('r1', false), RT1], [tunIf('r2', false), RT2], [])).code).toBe('acl-gre');
  });
  it('IPsec completo cifra y cuenta los paquetes', () => {
    const N = two(S2S.r1, S2S.r2);
    expect(tunnel(N).code).toBe('ok');
    expect(safe(N, 'sede', 'moodle', 'http')).toBe(true);
    trip(N, 'sede', '10.34.30.20', 'ping', true);
    expect([N.r1.enc, N.r1.dec, N.r2.enc, N.r2.dec]).toEqual([1, 1, 1, 1]);
  });
  it('cada desacuerdo se nota en su fase', () => {
    const c = (a: string[][], b: string[][], acl?: any) => tunnel(two(a, b, acl)).code;
    expect(c([...S2S.r1, ['crypto ikev2 proposal default', 'group 14']], S2S.r2)).toBe('ike');
    expect(c([ike('r1', 'otra'), tunIf('r1'), RT1], S2S.r2)).toBe('psk');
    expect(c([...S2S.r1, ['crypto ipsec transform-set default esp-aes esp-sha-hmac']], S2S.r2)).toBe('ts');
    expect(c(S2S.r1, S2S.r2, ['esp'])).toBe('acl-ike');
    expect(c(S2S.r1, S2S.r2, ['ike'])).toBe('acl-esp');
    expect(c([tunIf('r1')], S2S.r2)).toBe('prof');
    expect(c([tunIf('r1', false)], S2S.r2)).toBe('mode');
  });
  it('con ESP filtrado la SA está arriba y no vuelve nada', () => {
    const N = two(S2S.r1, S2S.r2, ['ike']);
    expect(t(N, 'aula', 'sede').res).toBe('tun');
    trip(N, 'aula', '10.35.10.15', 'ping', true);
    expect([N.r1.enc, N.r1.dec]).toEqual([1, 0]);
  });
  it('sin ruta en R2 la respuesta se pierde; con el túnel caído la ruta desaparece', () => {
    expect(t(two(S2S.r1, [ike('r2'), tunIf('r2')]), 'aula', 'sede').res).toBe('noback');
    expect(rib(two(S2S.r1, []), 'r1').some((r) => r.dev === 'Tunnel0')).toBe(false);
  });
  it('el portátil llega a la sede encadenando los dos túneles', () => {
    const N = good();
    expect(safe(N, 'casa', 'sede')).toBe(true);
    expect(safe(N, 'movil', 'sede')).toBe(true);
    expect(safe(N, 'sede', 'moodle', 'http')).toBe(true);
  });
});
describe('consola', () => {
  it('avisa con el circunflejo y no cambia nada', () => {
    const N = net();
    const r = ios(N, 'r1', 'show patatas');
    expect(r.ok).toBe(false);
    expect(r.out[1][0][0]).toContain('Invalid input');
    expect(() => conf(N, ['ip route 10.35.10.5 255.255.255.0 Tunnel0'], 'r1')).toThrow();
  });
  it('dice el motivo en show logging, y show run se puede volver a pegar', () => {
    const N = net({ r1: [ike('r1', 'x'), tunIf('r1')], r2: S2S.r2, acl: ['ike', 'esp'] });
    expect(ios(N, 'r1', 'show logging').out[0][0][0]).toContain('Auth exchange failed');
    expect(KEY.length).toBeGreaterThan(8);
    const M = good();
    const txt = ios(M, 'r2', 'show running-config').out.map((l) => l[0][0]);
    const a = txt.indexOf('crypto ikev2 proposal default');
    const again = conf(net(), txt.slice(a, txt.indexOf('interface GigabitEthernet0/0')).filter((l) => l !== '!'), 'r2');
    expect(again.r2.tun).toEqual(M.r2.tun);
    expect(again.r2.cry).toEqual(M.r2.cry);
  });
});
