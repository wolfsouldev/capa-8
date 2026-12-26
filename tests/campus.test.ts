import { describe, expect, it } from 'vitest';
import { audit, auto, blockFor, conf, doc, flow, parse, plan, prefFor, routes, SIDS, spofs, score, total, works, groupsOf, type Cp } from '../src/engine/cp';
import { blank, phase } from '../src/labs/campus/scene';

const bad = (S: Cp) => audit(S).filter((c) => !c.ok).map((c) => c.id);
describe('campus', () => {
  it('terminado: 100 %, cabe en el presupuesto y trabaja todo el mundo', () => {
    const S = phase(10);
    expect(bad(S)).toEqual([]);
    expect(score(S)).toBe(100);
    expect(total(S)).toBeLessThanOrEqual(S.money);
    expect(total(S)).toBeGreaterThan(S.money - 12);
    for (const s of SIDS) for (const g of groupsOf(S, s)) expect([s, g, works(S, s, g).code]).toEqual([s, g, 'ok']);
    expect(spofs(S)).toEqual([]);
  });
  it('en blanco no va nada, y cada fase mejora la nota', () => {
    let last = -1;
    for (let i = 0; i <= 10; i++) { const n = score(phase(i)); expect(n).toBeGreaterThanOrEqual(last); last = n; }
    expect(works(blank(), 'a', 'alu').code).toBe('noacc');
  });
  it('tamaños: hoy, un 20 % más y el router', () => {
    expect([380, 110, 12, 6, 95, 200].map(prefFor)).toEqual([23, 24, 27, 28, 25, 24]);
    const S = phase(0);
    expect(SIDS.map((s) => blockFor(S, s))).toEqual([21, 22, 23, 25]);
  });
  it('leer redes', () => {
    expect(parse('10.34.8.0/22').ok).toBe(true);
    const r = parse('10.34.10.0/22');
    expect(r.ok ? '' : r.e).toContain('10.34.8.0/22');
    expect(parse('192.168.1.0/24').ok).toBe(false);
    expect(parse('hola').ok).toBe(false);
  });
  it('un bloque pequeño no deja repartir', () => {
    expect(auto(phase(1, (S) => { S.site.a.block = '10.34.0.0/22'; }), 'a')).toBeNull();
  });
  it('subredes pisadas y cortas', () => {
    const S = phase(10, (x) => { x.site.b.rows.alu = { vlan: 210, net: '10.34.0.0/24' }; });
    expect(plan(S).filter((r) => r.e.startsWith('pisa')).length).toBe(2);
    expect(works(S, 'b', 'alu').code).toBe('overlap');
    expect(bad(phase(10, (x) => { x.site.b.rows.alu!.net = '10.34.8.0/25'; }))).toEqual(['fit']);
  });
  it('medios: el multimodo no llega a 420 m a 10 Gb/s, y a 1 sí', () => {
    const S = phase(10, (x) => { x.w.a1.med = x.w.a2.med = 'mm'; });
    expect(bad(S)).toContain('reach');
    expect(works(S, 'a', 'alu').code).toBe('nolink');
    expect(bad(phase(10, (x) => { for (const l of ['a1', 'a2'] as const) x.w[l] = { on: true, med: 'mm', gb: 1 }; }))).toEqual(['speed']);
  });
  it('puntos únicos de fallo', () => {
    expect(spofs(phase(4)).map((x) => x.id)).toEqual(expect.arrayContaining(['a1', 'core1', 'fw1', 'isp1']));
    const S = phase(10);
    for (const c of ['core1', 'a1', 'fw1', 'isp1', 'f1']) expect(works({ ...S, cut: [c] }, 'a', 'alu').code).toBe('ok');
    expect(works({ ...S, cut: ['a1', 'a2'] }, 'a', 'alu').code).toBe('nolink');
    expect(works({ ...S, cut: ['a1', 'core2'] }, 'a', 'alu').code).toBe('nolink');
    expect(spofs(phase(10, (x) => { x.w.b2.on = false; })).map((x) => x.id).sort()).toEqual(['b1', 'core1']);
  });
  it('un edificio no hace de paso para otro', () => {
    const S = phase(10, (x) => { x.w.cc.on = false; x.w.a1.on = false; x.w.s2.on = false; });
    expect(works(S, 'a', 'alu').code).toBe('nolink');
  });
  it('rutas, DHCP, permisos y salida', () => {
    expect(works(phase(10, (S) => { S.site.c.ospf = false; }), 'c', 'per').code).toBe('noroute');
    expect(works(phase(10, (S) => { S.site.c.relay = false; }), 'c', 'per').code).toBe('nodhcp');
    expect(works(phase(10, (S) => { S.site.c.relay = false; }), 'c', 'ges').code).toBe('ok');
    expect(works(phase(10, (S) => { S.nat = false; }), 'c', 'per').code).toBe('nonat');
    const S = phase(10);
    expect(flow(S, { s: 'a', g: 'alu' }, 'per').code).toBe('policy');
    expect(flow(S, { s: 'b', g: 'inv' }, 'web').code).toBe('policy');
    expect(flow(S, 'net', 'web').ok).toBe(true);
    expect(flow(S, 'net', 'dat').code).toBe('policy');
  });
  it('sin PoE no hay teléfonos ni Wi-Fi', () => {
    const S = phase(10, (x) => { x.site.b.poe = 0; });
    expect([works(S, 'b', 'voz').code, works(S, 'b', 'inv').code, works(S, 'b', 'alu').code]).toEqual(['nopoe', 'nopoe', 'ok']);
  });
  it('resumir: el núcleo pasa de 16 rutas a 4', () => {
    const n = (S: Cp) => routes(S, 'core1').filter((r) => r.c.startsWith('O') && r.c !== 'O*E2').length;
    expect([n(phase(10, (S) => { S.area = false; })), n(phase(10))]).toEqual([16, 4]);
    expect(routes(phase(10), 'a').find((r) => r.net === '10.34.14.0/25')!.via.length).toBe(2);
    expect(routes({ ...phase(10), cut: ['core1'] }, 'a').find((r) => r.net === '10.34.14.0/25')!.via.length).toBe(1);
    expect(routes(phase(10), 'a').at(-1)!.net).toBe('0.0.0.0/0');
    expect(routes(phase(10, (S) => { S.site.a.ospf = false; }), 'a').every((r) => r.c === 'C')).toBe(true);
  });
  it('configuración y documento', () => {
    const S = phase(10), t = conf(S, 'a').join('\n');
    expect(t).toContain('area 10 range 10.34.0.0 255.255.248.0');
    expect(t).toContain('ip helper-address 10.34.14.5');
    expect(conf(S, 'fw').join('\n')).toContain('policy drop');
    expect(conf(S, 'fw').join('\n')).toContain('hook postrouting');
    expect(doc(S)).toContain('Ningún fallo suelto');
    expect(doc(blank())).toContain('Pendiente');
    expect(doc(S)).not.toContain('undefined');
  });
});
