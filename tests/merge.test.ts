import { describe, expect, it } from 'vitest';
import { canon, empty, merge, same, sanitize } from '../src/progress/merge';

const A = sanitize({
  v: 1,
  modules: {
    'que-es-una-red': {
      concepts: { nodo: true, enlace: true },
      lessons: { l1: true },
      challenges: { r1: { stars: 2 }, r2: { stars: 3 } },
      quiz: { best: 0.6, passed: false, at: '2026-12-01T10:00:00Z' },
      last: 'retos',
    },
  },
  badges: { first: '2026-12-02T00:00:00Z' },
  days: ['2026-12-01', '2026-12-02'],
  exams: { basico: { score: 0.5, passed: false, at: '2026-12-02T00:00:00Z', name: 'Ana' } },
  last: { module: 'que-es-una-red', mode: 'retos', at: '2026-12-02T00:00:00Z' },
});
const B = sanitize({
  v: 1,
  modules: {
    'que-es-una-red': {
      concepts: { topologia: true },
      lessons: { l2: true },
      challenges: { r1: { stars: 3 }, r2: { stars: 1 } },
      quiz: { best: 0.9, passed: true, at: '2026-12-05T10:00:00Z' },
    },
    medios: { concepts: { cobre: true }, lessons: {}, challenges: {}, validated: true },
  },
  badges: { first: '2026-11-30T00:00:00Z', perfect: '2026-12-05T00:00:00Z' },
  days: ['2026-12-02', '2026-12-05'],
  placement: { level: 'intermedio', score: 0.8, at: '2026-12-03T00:00:00Z' },
  exams: { basico: { score: 0.8, passed: true, at: '2026-12-05T00:00:00Z' } },
  last: { module: 'medios', mode: 'conceptos', at: '2026-12-05T00:00:00Z' },
});

describe('merge', () => {
  const m = merge(A, B);

  it('junta lo hecho en los dos dispositivos', () => {
    const r = m.modules['que-es-una-red'];
    expect(Object.keys(r.concepts).sort()).toEqual(['enlace', 'nodo', 'topologia']);
    expect(Object.keys(r.lessons).sort()).toEqual(['l1', 'l2']);
    expect(m.modules.medios.validated).toBe(true);
    expect(m.days).toEqual(['2026-12-01', '2026-12-02', '2026-12-05']);
  });

  it('se queda con lo mejor de cada reto, test y examen', () => {
    const r = m.modules['que-es-una-red'];
    expect(r.challenges).toEqual({ r1: { stars: 3 }, r2: { stars: 3 } });
    expect(r.quiz).toEqual({ best: 0.9, passed: true, at: '2026-12-05T10:00:00Z' });
    expect(m.exams.basico).toMatchObject({ score: 0.8, passed: true, name: 'Ana' });
  });

  it('insignias con su fecha más antigua; ubicación y «último» más recientes', () => {
    expect(m.badges).toEqual({ first: '2026-11-30T00:00:00Z', perfect: '2026-12-05T00:00:00Z' });
    expect(m.placement?.level).toBe('intermedio');
    expect(m.last).toEqual({ module: 'medios', mode: 'conceptos', at: '2026-12-05T00:00:00Z' });
  });

  it('es idempotente y no depende del orden en lo que importa', () => {
    expect(same(merge(m, A), m)).toBe(true);
    expect(same(merge(m, m), m)).toBe(true);
    expect(same(merge(A, empty()), A)).toBe(true);
    const ba = merge(B, A);
    expect(canon(ba.modules['que-es-una-red'].challenges)).toBe(canon(m.modules['que-es-una-red'].challenges));
    expect(canon(ba.badges)).toBe(canon(m.badges));
    expect(ba.exams.basico?.score).toBe(0.8);
  });

  it('no modifica las entradas', () => {
    const a = canon(A);
    const b = canon(B);
    merge(A, B).modules['que-es-una-red'].concepts.nuevo = true;
    expect(canon(A)).toBe(a);
    expect(canon(B)).toBe(b);
  });
});

describe('sanitize', () => {
  it('devuelve un progreso vacío ante cualquier cosa rara', () => {
    for (const x of [null, 42, 'hola', [], { v: 2 }]) expect(same(sanitize(x), empty())).toBe(true);
  });

  it('descarta campos desconocidos, tipos erróneos y claves peligrosas', () => {
    const p = sanitize(
      JSON.parse(`{
        "v": 1, "admin": true,
        "modules": {
          "__proto__": { "concepts": { "x": true } },
          "m": { "concepts": { "a": true, "b": "sí" }, "lessons": [], "challenges": { "c": { "stars": 9 }, "d": { "stars": 2 } },
                 "quiz": { "best": 7, "passed": false, "at": "2026-12-01" }, "validated": "true" }
        },
        "badges": { "b": 5, "c": "2026-12-01" },
        "days": ["2026-12-01", "ayer", "2026-12-01"],
        "placement": { "level": "experto", "score": 1, "at": "x" },
        "exams": { "basico": { "score": 0.8, "at": "2026-12-01", "name": "${'x'.repeat(200)}" }, "otro": { "score": 1, "at": "x" } }
      }`),
    );
    expect(Object.keys(p)).not.toContain('admin');
    expect(Object.keys(p.modules)).toEqual(['m']);
    expect(({} as Record<string, unknown>).concepts).toBeUndefined();
    expect(p.modules.m.concepts).toEqual({ a: true });
    expect(p.modules.m.challenges).toEqual({ d: { stars: 2 } });
    expect(p.modules.m.quiz).toEqual({ best: 1, passed: true, at: '2026-12-01' });
    expect(p.modules.m.validated).toBeUndefined();
    expect(p.badges).toEqual({ c: '2026-12-01' });
    expect(p.days).toEqual(['2026-12-01']);
    expect(p.placement).toBeUndefined();
    expect(p.exams).toEqual({ basico: { score: 0.8, passed: true, at: '2026-12-01' } });
  });

  it('acepta el progreso que guarda el navegador tal cual', () => {
    expect(same(sanitize(JSON.parse(JSON.stringify(A))), A)).toBe(true);
  });
});
