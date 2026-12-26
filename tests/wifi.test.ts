import { describe, expect, it } from 'vitest';
import { block5, meet, phy, rssi, wallsOf } from '../src/engine/rf';
import { clashes, cli, cover, crowd, kick, link, reach, reads, recData, record, speed, ssid, walk } from '../src/engine/wlan';
import { ios, parseList } from '../src/engine/swios';
import { ANA, CAMPUS, good, GOODAPS, LEO, mkAp, mkSsid, net } from '../src/labs/wifi/scene';

const K: [string, string] = ['UMCC', 'Matanzas1828'];
const psk = [mkSsid('UMCC', 'wpa2', 10)];
const run = (N: any, ...l: string[]) => l.map((x) => ios(N, x)).at(-1)!;

describe('radio', () => {
  it('la señal baja con la distancia y con las paredes, y más en 5 GHz', () => {
    const a = { x: 235, y: 170 };
    expect(rssi(17, a, { x: 300, y: 170 }, '5')).toBeGreaterThan(rssi(17, a, { x: 400, y: 170 }, '5'));
    expect(wallsOf(a, { x: 500, y: 170 }).map((w) => w[4])).toEqual(['hormigon']);
    const drop = (b: '2' | '5') => rssi(17, a, { x: 425, y: 170 }, b) - rssi(17, a, { x: 435, y: 170 }, b);
    expect(drop('5')).toBeGreaterThan(drop('2'));
  });
  it('en 2,4 GHz solo 1, 6 y 11 no se pisan', () => {
    const e = (ch: number) => ({ ch, w: 20 as const });
    expect(meet(e(1), e(6), '2')).toBe('no');
    expect(meet(e(6), e(11), '2')).toBe('no');
    expect(meet(e(1), e(4), '2')).toBe('over');
    expect(meet(e(6), e(6), '2')).toBe('same');
  });
  it('los bloques de 5 GHz', () => {
    expect(block5(44, 80)).toEqual([36, 40, 44, 48]);
    expect(block5(44, 40)).toEqual([44, 48]);
    expect(meet({ ch: 36, w: 80 }, { ch: 48, w: 20 }, '5')).toBe('same');
    expect(meet({ ch: 36, w: 40 }, { ch: 44, w: 40 }, '5')).toBe('no');
  });
  it('más señal, más velocidad', () => {
    expect(phy(35, 20)).toBeGreaterThan(phy(12, 20));
    expect(phy(2, 20)).toBe(0);
  });
});

describe('cobertura y canales', () => {
  it('un solo AP no cubre el edificio, y gritar no lo arregla', () => {
    const off = [mkAp('ap2', [1], [36], { on: false }), mkAp('ap3', [1], [36], { on: false })];
    const A = net({ ssids: psk, on: { alu: K }, at: { alu: { x: 610, y: 150 } }, aps: [mkAp('ap1', null, [149, 40, 26]), ...off] });
    expect(link(A, 'alu').code).toBe('up');
    expect(cover(A, '5')).toBeLessThan(0.5);
    expect(cover(good(), '5')).toBeGreaterThan(0.75);
  });
  it('los AP en el mismo canal se reparten el tiempo', () => {
    const B = net({ ssids: psk, on: { imp: K }, aps: [mkAp('ap1', [6]), mkAp('ap2', [6]), mkAp('ap3', [6])] });
    expect(clashes(B, '2').length).toBeGreaterThan(0);
    expect(crowd(B, 'ap2', '2').same).toContain('bar');
    const x = speed(B, 'imp')!.mbps;
    B.aps = GOODAPS();
    expect(clashes(B, '2')).toEqual([]);
    expect(speed(B, 'imp')!.mbps).toBeGreaterThan(x * 1.5);
  });
});

describe('entrar en la red', () => {
  it('todo bien: cada uno en su VLAN', () => {
    const N = good();
    expect(N.clis.map((c) => link(N, c.id).ip)).toEqual(['10.34.20.51', '10.34.10.52', '10.34.40.53', '10.34.50.54']);
  });
  it('clave mala, red que no existe y aparato antiguo', () => {
    expect(link(net({ ssids: psk, on: { alu: ['UMCC', 'nada'] } }), 'alu').code).toBe('key');
    expect(link(net({ on: { alu: ['OTRA'] } }), 'alu').code).toBe('nossid');
    expect(link(net({ on: { imp: ANA } }), 'imp').code).toBe('sec');
    expect(link(net({ ssids: [mkSsid('UMCC', 'wpa2', 10, { band: '5' })], on: { imp: K } }), 'imp').code).toBe('band');
  });
  it('RADIUS: calla si no conoce al AP, y dice que no si el usuario no vale', () => {
    expect(link(net({ on: { prof: ANA }, rs: { secret: 'otro' } }), 'prof')).toMatchObject({ code: 'radmute', sub: 'secret' });
    expect(link(net({ on: { prof: ANA }, rad: { nas: [{ net: '10.34.90.11/32', secret: 'S4nSeverino' }] } }), 'prof')).toMatchObject({ code: 'radmute', sub: 'nas' });
    expect(link(net({ on: { prof: ['UMCC', 'ana:mal'] } }), 'prof')).toMatchObject({ code: 'reject', sub: 'pass' });
    expect(link(net({ on: { prof: ANA }, ports: { ap2: { native: 1 } } }), 'prof').code).toBe('mgmt');
  });
  it('sin la VLAN en el puerto del AP no hay dirección; se arregla en el switch', () => {
    const N = good({ trunk: [10, 20, 50, 90] });
    expect(link(N, 'inv')).toMatchObject({ code: 'dhcp', sub: 'trunk' });
    run(N, 'conf t', 'int g1/0/2', 'switchport trunk allowed vlan add 40');
    expect(N.ports.ap2.allowed).toEqual([10, 20, 40, 50, 90]);
    expect(link(N, 'inv').code).toBe('ok');
    run(N, 'switchport trunk allowed vlan 40');
    expect(N.ports.ap2.allowed).toEqual([40]);
    run(N, 'exit', 'no vlan 40', 'end');
    expect(link(N, 'inv')).toMatchObject({ code: 'dhcp', sub: 'novlan' });
    expect(run(N, 'show int trunk').ok).toBe(true);
    expect(run(N, 'sh vlan br').out.length).toBe(6);
    expect(parseList('10,20-22')).toEqual([10, 20, 21, 22]);
  });
});

describe('a dónde se llega', () => {
  it('las visitas solo a Internet, y aisladas', () => {
    const N = good();
    expect(reach(N, 'inv', 'web').ok).toBe(true);
    expect(reach(N, 'inv', 'moodle').code).toBe('fw');
    expect(reach(N, 'prof', 'imp').ok).toBe(true);
    expect(reach(N, 'alu', 'imp').code).toBe('fw');
    Object.assign(cli(N, 'alu'), { ssid: 'UMCC-Visitas', key: 'Matanzas1828' });
    expect(reach(N, 'inv', 'alu').code).toBe('iso');
    ssid(N, 'UMCC-Visitas')!.iso = false;
    expect(reach(N, 'inv', 'alu').ok).toBe(true);
  });
});

describe('quien escucha', () => {
  const last = (N: any) => reads(N, N.cap.filter((f: any) => f.t === 'Datos').at(-1)).ok;
  const go = (sec: any, spyKey = '') => {
    const N = net({ ssids: [mkSsid('UMCC', sec, 10)], on: { alu: K }, spyKey });
    record(N, 'alu');
    recData(N, 'alu', 'http', 'web');
    return N;
  };
  it('abierta se lee; WPA2 solo con la clave; WPA3 ni con ella', () => {
    expect(last(go('open'))).toBe(true);
    expect(last(go('wpa2'))).toBe(false);
    expect(last(go('wpa2', 'Matanzas1828'))).toBe(true);
    expect(last(go('wpa3', 'Matanzas1828'))).toBe(false);
  });
  it('en WPA2 hace falta el saludo, y echar a alguien lo provoca', () => {
    const N = go('wpa2', 'Matanzas1828');
    N.cap = N.cap.filter((f) => f.k !== 'eapol');
    expect(last(N)).toBe(false);
    expect(kick(N, 'alu').ok).toBe(true);
    expect(kick(go('wpa3'), 'alu').ok).toBe(false);
  });
  it('el gemelo: engaña a quien no mira el certificado', () => {
    const at = { alu: { x: 600, y: 430 } };
    const N = net({ on: { alu: LEO }, at, valid: false, evil: { on: true } });
    expect(link(N, 'alu')).toMatchObject({ code: 'evil', sub: 'cred' });
    record(N, 'alu');
    expect(N.got).toEqual(['leo / Yumuri-52']);
    cli(N, 'alu').valid = true;
    expect(link(N, 'alu')).toMatchObject({ code: 'ok', dodged: true });
    expect(link(net({ ssids: psk, on: { alu: K }, at, evil: { on: true } }), 'alu').code).toBe('evil');
  });
});

describe('andar por el edificio', () => {
  it('con los tres AP no se corta; sin el del pasillo, sí', () => {
    const N = net({ on: { alu: LEO } });
    const a = walk(N, 'alu');
    expect(a).toMatchObject({ roams: 2, lost: 0 });
    expect(a.gap).toBeGreaterThan(150);
    ssid(N, 'UMCC')!.ft = true;
    expect(walk(N, 'alu').gap).toBeLessThan(50);
    N.aps[1].on = false;
    const b = walk(N, 'alu');
    console.log('PASEO', b.lost, b.bad);
    expect(b.lost + b.bad).toBeGreaterThan(0);
  });
  it('sin red, el paseo entero está perdido', () => {
    const N = net({ ssids: [CAMPUS()] });
    expect(walk(N, 'alu').lost).toBeGreaterThan(20);
  });
});
