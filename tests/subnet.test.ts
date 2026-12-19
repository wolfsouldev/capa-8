import { describe, it, expect } from 'vitest';
import { goodNet, applyPlan, bareNet, goodPlan, eachRoute, NEEDS as SN, BASE, CAMPUS, CAMPUS_N, needsWith, bigDrill, right } from '../src/labs/subnet/scene';
import { prefixFor, bitsFor, magic, subnets, aggregate, summary, free, vlsm, flsm, checkPlan, splitLeaf, joinLeaf, leavesFrom, parseBlock, key, usable, reach, allReach, overlaps, freeCount, type Need, type Net } from '../src/engine/subnet';

const B = (s: string) => parseBlock(s)!;
const NEEDS: Need[] = [
  { id: 'aula', name: 'Aula', n: 50, kind: 'lan' },
  { id: 'wifi', name: 'Wi-Fi', n: 100, kind: 'lan' },
  { id: 'lab', name: 'Laboratorio', n: 25, kind: 'lan' },
  { id: 'dir', name: 'Dirección', n: 12, kind: 'lan' },
  { id: 'enl', name: 'Enlace', n: 2, kind: 'link' },
];

describe('cuentas básicas', () => {
  it('prefijo para n direcciones', () => {
    expect(prefixFor(100)).toBe(25);
    expect(prefixFor(126)).toBe(25);
    expect(prefixFor(127)).toBe(24);
    expect(prefixFor(50)).toBe(26);
    expect(prefixFor(30)).toBe(27);
    expect(prefixFor(31)).toBe(26);
    expect(prefixFor(2)).toBe(30);
    expect(prefixFor(2, true)).toBe(31);
    expect(usable(31)).toBe(2);
  });
  it('bits prestados y número mágico', () => {
    expect(bitsFor(4)).toBe(2);
    expect(bitsFor(5)).toBe(3);
    expect(bitsFor(1)).toBe(0);
    expect(magic(26)).toEqual({ oct: 3, step: 64 });
    expect(magic(20)).toEqual({ oct: 2, step: 16 });
    expect(magic(24)).toEqual({ oct: 2, step: 1 });
    expect(magic(8)).toEqual({ oct: 0, step: 1 });
  });
  it('subredes de un bloque', () => {
    const s = subnets(B('192.168.10.0/24'), 26).map(key);
    expect(s).toEqual(['192.168.10.0/26', '192.168.10.64/26', '192.168.10.128/26', '192.168.10.192/26']);
    expect(subnets(B('172.16.0.0/22'), 24).map(key)).toEqual(['172.16.0.0/24', '172.16.1.0/24', '172.16.2.0/24', '172.16.3.0/24']);
    expect(parseBlock('192.168.10.65/26')).toBeNull();
    expect(parseBlock('192.168.10.65/26', false)).toEqual({ net: '192.168.10.64', p: 26 });
  });
});

describe('resumen y huecos', () => {
  it('agrega hermanos y resume', () => {
    const four = ['172.16.0.0/24', '172.16.1.0/24', '172.16.2.0/24', '172.16.3.0/24'].map(B);
    expect(aggregate(four).map(key)).toEqual(['172.16.0.0/22']);
    expect(summary(four)).toEqual(B('172.16.0.0/22'));
    const three = ['172.16.0.0/24', '172.16.1.0/24', '172.16.2.0/24'].map(B);
    expect(aggregate(three).map(key)).toEqual(['172.16.0.0/23', '172.16.2.0/24']);
    expect(key(summary(three)!)).toBe('172.16.0.0/22');
    // no alineados: 1.0 y 2.0 no se juntan en un /23
    expect(aggregate(['172.16.1.0/24', '172.16.2.0/24'].map(B)).map(key)).toEqual(['172.16.1.0/24', '172.16.2.0/24']);
    expect(key(summary(['172.16.1.0/24', '172.16.2.0/24'].map(B))!)).toBe('172.16.0.0/22');
  });
  it('lo libre', () => {
    expect(free(B('192.168.10.0/24'), [B('192.168.10.0/25'), B('192.168.10.192/26')]).map(key)).toEqual(['192.168.10.128/26']);
    expect(freeCount(B('192.168.10.0/24'), [B('192.168.10.64/26')])).toBe(192);
  });
});

describe('VLSM y el plano', () => {
  it('reparte de mayor a menor', () => {
    const r = Object.fromEntries(vlsm(B('192.168.10.0/24'), NEEDS).map((x) => [x.id, x.b && key(x.b)]));
    expect(r).toEqual({ wifi: '192.168.10.0/25', aula: '192.168.10.128/26', lab: '192.168.10.192/27', dir: '192.168.10.224/28', enl: '192.168.10.240/30' });
  });
  it('FLSM no cabe donde VLSM sí', () => {
    expect(flsm(B('192.168.10.0/24'), NEEDS)).toEqual({ p: 25, fits: false, nets: 2 });
  });
  it('partir, juntar y comprobar', () => {
    let l = leavesFrom(B('192.168.10.0/24'), []);
    expect(l.map(key)).toEqual(['192.168.10.0/24']);
    l = splitLeaf(l, '192.168.10.0/24')!;
    l = splitLeaf(l, '192.168.10.128/25')!;
    expect(l.map(key)).toEqual(['192.168.10.0/25', '192.168.10.128/26', '192.168.10.192/26']);
    l[0].own = 'wifi';
    l[1].own = 'lab';
    const c = Object.fromEntries(checkPlan(NEEDS, l).map((x) => [x.id, x.st]));
    expect(c).toMatchObject({ wifi: 'ok', lab: 'big', aula: 'none' });
    l[2].own = 'aula';
    l[1].own = 'dir';
    expect(checkPlan(NEEDS, l).find((x) => x.id === 'dir')!.st).toBe('big');
    expect(joinLeaf(l, '192.168.10.128/26')!.map(key)).toEqual(['192.168.10.0/25', '192.168.10.128/25']);
    expect(joinLeaf(l, '192.168.10.0/25')).toBeNull();
    l[0].own = 'aula';
    expect(checkPlan(NEEDS, l).find((x) => x.id === 'aula')!.st).toBe('dup');
  });
});

const ifOf = (n: Net, r: string, name: string) => n.routers.find((x) => x.id === r)!.ifs.find((i) => i.name === name)!;
const hostAt = (n: Net, seg: string) => n.segs.find((s) => s.id === seg)!.host!;

describe('el camino por los routers', () => {
  it('redes que se solapan', () => {
    const n = goodNet();
    Object.assign(ifOf(n, 'r1', 'eth3'), { ip: '192.168.10.130', p: 26 });
    Object.assign(hostAt(n, 'lab'), { ip: '192.168.10.140', p: 26, gw: '192.168.10.130' });
    expect(overlaps(n.routers[1])).toEqual([['eth2', 'eth3']]);
    expect(reach(n, 'wifi', '192.168.10.140').res).toBe('wrong-if');
  });
  it('máscara demasiado grande en un equipo: cree que el otro es vecino', () => {
    const n = goodNet();
    hostAt(n, 'wifi').p = 24;
    expect(reach(n, 'wifi', '192.168.10.190').res).toBe('no-host');
    expect(reach(n, 'aula', '192.168.10.126').res).toBe('no-back');
  });
  it('gateway que no es la IP del router', () => {
    const n = goodNet();
    hostAt(n, 'dir').gw = '192.168.10.237';
    expect(reach(n, 'dir', '192.168.10.126').res).toBe('no-gw');
  });
  it('sin ruta en el nodo', () => {
    const n = goodNet();
    n.routers[0].routes = [{ net: '192.168.10.0', p: 25, via: '10.255.0.2' }];
    expect(reach(n, 'core', '192.168.10.190').res).toBe('no-route');
  });
  it('el blackhole corta el bucle sin romper nada', () => {
    const n = goodNet();
    n.routers[1].routes.push({ net: '192.168.10.0', p: 24, via: 'blackhole' });
    expect(reach(n, 'core', '192.168.10.253').res).toBe('drop');
    expect(allReach(n, 'core')).toBe(true);
  });
  it('agregar las rutas del plano da el /24', () => {
    expect(aggregate(Object.values(goodPlan()).map((b) => b!)).map(key)).toEqual(['192.168.10.0/25', '192.168.10.128/26', '192.168.10.192/27', '192.168.10.224/28', '192.168.10.240/29', '192.168.10.248/30']);
    expect(key(summary(Object.values(goodPlan()).map((b) => b!))!)).toBe('192.168.10.0/24');
  });
});

describe('la escuela', () => {
  it('el plano bueno es el de VLSM', () => {
    const v = Object.fromEntries(vlsm(BASE, SN).map((x) => [x.id, x.b && key(x.b)]));
    expect(v).toEqual({ wifi: '192.168.10.0/25', aula: '192.168.10.128/26', lab: '192.168.10.192/27', dir: '192.168.10.224/28', taller: '192.168.10.240/29', enl: '192.168.10.248/30' });
  });
  it('aplicado a los routers, todos se ven (también el taller, detrás de R2)', () => {
    const n = goodNet();
    expect(reach(n, 'aula', '192.168.10.246').res).toBe('ok');
    expect(reach(n, 'taller', '192.168.10.126').res).toBe('ok');
    expect(allReach(n, 'core')).toBe(true);
    expect(reach(n, 'core', '192.168.10.253').res).toBe('loop');
  });
  it('sin plano nadie sale', () => {
    expect(reach(bareNet(), 'core', '192.168.10.1').res).toBe('loop');
    const half = applyPlan(bareNet(), { ...goodPlan(), enl: undefined });
    expect(reach(half, 'aula', '192.168.10.246').res).toBe('loop');
  });
  it('rutas sueltas en el nodo y sin ruta para el hueco', () => {
    const n = goodNet();
    n.routers[0].routes = eachRoute();
    expect(allReach(n, 'core')).toBe(true);
    expect(reach(n, 'core', '192.168.10.253').res).toBe('no-route');
  });
});

describe('Bloques grandes: el campus 10.34.0.0/16', () => {
  const needs = needsWith(CAMPUS_N);
  const plan = Object.fromEntries(vlsm(CAMPUS, needs).map((x) => [x.id, x.b!]));
  it('VLSM reparte de mayor a menor, sin huecos', () => {
    expect(Object.fromEntries(Object.entries(plan).map(([k, b]) => [k, key(b)]))).toEqual({
      wifi: '10.34.0.0/19', aula: '10.34.32.0/22', lab: '10.34.36.0/23', dir: '10.34.38.0/24', taller: '10.34.39.0/26', enl: '10.34.39.64/30',
    });
    expect(needs.find((n) => n.id === 'enl')!.n).toBe(2);
  });
  it('llevado a los routers: todos se ven, y lo que sobra hace bucle hasta el blackhole', () => {
    const n = applyPlan(bareNet(CAMPUS), plan);
    expect(n.routers.find((r) => r.id === 'core')!.routes).toEqual([{ net: '10.34.0.0', p: 16, via: '10.255.0.2' }]);
    expect(allReach(n, 'core')).toBe(true);
    expect(reach(n, 'core', '10.34.200.1').res).toBe('loop');
    n.routers.find((r) => r.id === 'r1')!.routes.push({ net: '10.34.0.0', p: 16, via: 'blackhole' });
    expect(reach(n, 'core', '10.34.200.1').res).toBe('drop');
    expect(allReach(n, 'core')).toBe(true);
  });
  it('los ejercicios al azar aceptan su propia respuesta', () => {
    for (let i = 0; i < 200; i++) for (const q of bigDrill()) expect(right(q, q.a), q.q).toBe(true);
  });
});
