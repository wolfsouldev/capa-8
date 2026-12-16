import { describe, it, expect } from 'vitest';
import { evalLink, testCable, negotiate, receive, radioRange, MEDIA, T568A, T568B, emptyEnd, type MLink } from '../src/engine/media';

const L = (o: Partial<MLink>): MLink => ({ id: 'x', a: 'a', b: 'b', dist: 40, env: 'oficina', need: 1000, medium: 'cat6', ...o });

describe('evalLink', () => {
  it('Cat6 en oficina a 40 m: 10 Gbps y limpio', () => {
    const e = evalLink(L({}));
    expect(e.ok).toBe(true);
    expect(e.speed).toBe(10000);
  });
  it('Cat6 a 80 m baja a 1 Gbps', () => {
    expect(evalLink(L({ dist: 80 })).speed).toBe(1000);
  });
  it('cobre a 110 m: sube a 100 Mbps con muchos errores', () => {
    const e = evalLink(L({ dist: 110, medium: 'cat5e' }));
    expect(e.up).toBe(true);
    expect(e.speed).toBe(100);
    expect(e.errors).toBe('many');
    expect(e.ok).toBe(false);
  });
  it('cobre a 180 m: sin enlace', () => {
    expect(evalLink(L({ dist: 180 })).up).toBe(false);
  });
  it('UTP en la nave: errores; STP en la nave: limpio', () => {
    expect(evalLink(L({ env: 'nave', medium: 'cat6a' })).errors).toBe('many');
    expect(evalLink(L({ env: 'nave', medium: 'stp' })).ok).toBe(true);
  });
  it('entre edificios: el cobre no vale, la fibra sí', () => {
    expect(evalLink(L({ env: 'exterior', dist: 90, medium: 'cat6a' })).ok).toBe(false);
    expect(evalLink(L({ env: 'exterior', dist: 90, medium: 'mm' })).ok).toBe(true);
  });
  it('fibra multimodo: 10G hasta 300 m, 1G hasta 550, nada a 2 km; monomodo sí', () => {
    expect(evalLink(L({ dist: 250, medium: 'mm' })).speed).toBe(10000);
    expect(evalLink(L({ dist: 450, medium: 'mm' })).speed).toBe(1000);
    expect(evalLink(L({ dist: 2000, medium: 'mm' })).up).toBe(false);
    expect(evalLink(L({ dist: 2000, medium: 'sm' })).ok).toBe(true);
  });
  it('PoE: una cámara por fibra no se enciende', () => {
    const e = evalLink(L({ poe: true, need: 100, medium: 'mm' }));
    expect(e.ok).toBe(false);
    expect(e.reasons.join(' ')).toContain('PoE');
    expect(evalLink(L({ poe: true, need: 100, medium: 'cat5e' })).ok).toBe(true);
  });
  it('Wi-Fi: las paredes recortan más a 5 GHz', () => {
    expect(radioRange(MEDIA.wifi5, 2)).toBeLessThan(radioRange(MEDIA.wifi24, 2));
    expect(evalLink(L({ medium: 'wifi5', dist: 15, walls: 2, need: 50, wireless: true })).up).toBe(false);
    expect(evalLink(L({ medium: 'wifi24', dist: 15, walls: 2, need: 50, wireless: true })).ok).toBe(true);
  });
  it('un portátil sin puerto no se puede cablear', () => {
    expect(evalLink(L({ wireless: true })).up).toBe(false);
  });
  it('receive cambia bits solo con errores', () => {
    expect(receive('10110010', evalLink(L({}))).flipped).toHaveLength(0);
    expect(receive('10110010', evalLink(L({ env: 'nave', medium: 'cat5e' }))).flipped.length).toBeGreaterThan(0);
  });
});

describe('testCable', () => {
  it('T568B en los dos lados: directo, Gigabit', () => {
    const t = testCable(T568B, T568B);
    expect(t.kind).toBe('directo');
    expect(t.speed).toBe(1000);
  });
  it('A y B: cruzado', () => {
    expect(testCable(T568A, T568B).kind).toBe('cruzado');
    expect(testCable(T568B, [...T568B].reverse()).kind).toBe('consola');
  });
  it('mismo orden en los dos lados pero pares partidos', () => {
    const bad = ['bn', 'n', 'a', 'bv', 'ba', 'v', 'bm', 'm'] as const;
    expect(testCable([...bad], [...bad]).kind).toBe('par-partido');
    const split = ['bn', 'n', 'bv', 'ba', 'a', 'v', 'bm', 'm'] as const; // 4 y 5 cambiados: siguen siendo par
    expect(testCable([...split], [...split]).kind).toBe('directo');
    const sp = ['bn', 'n', 'bv', 'bm', 'ba', 'a', 'v', 'm'] as const;
    expect(testCable([...sp], [...sp]).kind).toBe('par-partido');
  });
  it('solo 4 hilos (1,2,3,6): 100 Mbps', () => {
    const e = T568B.map((w, i) => ([0, 1, 2, 5].includes(i) ? w : null));
    const t = testCable(e, e);
    expect(t.kind).toBe('abierto');
    expect(t.speed).toBe(100);
  });
  it('sin el par 3-6: sin enlace', () => {
    const e = T568B.map((w, i) => (i === 2 || i === 5 ? null : w));
    expect(testCable(e, e).speed).toBe(0);
  });
  it('vacío', () => {
    expect(testCable(emptyEnd(), emptyEnd()).kind).toBe('vacio');
  });
});

describe('negotiate', () => {
  const A = { auto: true, speed: 1000, duplex: 'Full' } as const;
  it('auto y auto: lo máximo del cable en full', () => {
    expect(negotiate(A, A, 1000)).toMatchObject({ up: true, speed: 1000, mismatch: false });
    expect(negotiate(A, A, 100).speed).toBe(100);
  });
  it('switch fijo a 100 full y PC en auto: dúplex distinto', () => {
    const n = negotiate(A, { auto: false, speed: 100, duplex: 'Full' }, 1000);
    expect(n.mismatch).toBe(true);
    expect(n.pc).toBe('Half');
  });
  it('los dos fijos iguales: bien', () => {
    const f = { auto: false, speed: 100, duplex: 'Full' } as const;
    expect(negotiate(f, f, 1000)).toMatchObject({ up: true, mismatch: false, speed: 100 });
  });
  it('fijos a velocidades distintas: sin enlace', () => {
    expect(negotiate({ auto: false, speed: 100, duplex: 'Full' }, { auto: false, speed: 10, duplex: 'Full' }, 1000).up).toBe(false);
  });
  it('sin cable: sin enlace', () => {
    expect(negotiate(A, A, 0).up).toBe(false);
  });
});
