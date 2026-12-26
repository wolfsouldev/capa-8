import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODULES } from '../src/data/curriculum';
import { clock, estimate, gradeRun, isRight, keyOf, labFrac, labsFor, makePlan, mixOrder, tipFor, weakOf, RUNS_MAX, type Config, type Item, type ModInfo, type RetoRun } from '../src/engine/reto';
import { dirOf } from '../src/modules/dirs';
import { empty, merge, same, sanitize } from '../src/progress/merge';

const mod = (id: string, quiz: number, lv: string): ModInfo => ({
  id, n: 1, title: id, level: 'basico', block: 'ip', quiz,
  labs: [...lv].map((c, k) => ({ id: 'c' + k, title: 'T' + k, lvl: c === 'B' ? 'BÁSICO' : c === 'I' ? 'INTERMEDIO' : 'AVANZADO' })),
});
const M = [mod('a', 10, 'BBIA'), mod('b', 10, 'BI'), mod('c', 3, 'BBI')];
const cfg = (x: Partial<Config> = {}): Config => ({ mods: ['a', 'b', 'c'], nq: 10, nl: 2, dif: 'mezcla', ritmo: 'normal', pistas: false, ...x });
const cnt = (it: Item[], m: string, k: string) => it.filter((x) => x.mod === m && x.kind === k).length;

describe('sorteo', () => {
  it('reparte entre los temas sin repetir y respeta la cantidad', () => {
    for (let t = 0; t < 40; t++) {
      const { items } = makePlan(M, cfg({ nl: 3 }));
      expect(items).toHaveLength(13);
      expect(new Set(items.map(keyOf)).size).toBe(13);
      for (const m of ['a', 'b', 'c']) {
        expect(cnt(items, m, 'q')).toBeGreaterThanOrEqual(3);
        expect(cnt(items, m, 'lab')).toBe(1);
      }
      expect(items.at(-1)!.kind).toBe('lab');
    }
  });
  it('solo salen los temas elegidos y no pasa de lo que hay', () => {
    const { items } = makePlan(M, cfg({ mods: ['c'], nq: 30, nl: 9 }));
    expect(items.every((x) => x.mod === 'c')).toBe(true);
    expect(items).toHaveLength(6);
    expect(makePlan(M, cfg({ mods: [] })).items).toEqual([]);
  });
  it('deja para el final lo que ya salió', () => {
    let seen: string[] = [];
    for (let t = 0; t < 2; t++) {
      const k = makePlan(M, cfg({ mods: ['a'], nq: 5, nl: 2 }), seen).items.map(keyOf);
      expect(k.some((x) => seen.includes(x))).toBe(false);
      seen = [...seen, ...k];
    }
    expect(seen).toHaveLength(14);
  });
  it('la dificultad filtra y, si falta, coge la más cercana', () => {
    expect(labsFor(M[0], 'dificil').map((l) => l.id)).toEqual(['c3']);
    expect(labsFor(M[1], 'dificil').map((l) => l.lvl)).toEqual(['INTERMEDIO']);
    expect(labsFor(M[0], 'facil')).toHaveLength(2);
    const x = makePlan(M, cfg({ mods: ['a'], nq: 0, nl: 1, dif: 'dificil' })).items[0];
    expect(x).toMatchObject({ kind: 'lab', id: 'c3', n: 4 });
  });
  it('el tiempo sale de las preguntas, los laboratorios y el ritmo', () => {
    const c = cfg({ mods: ['a'], nq: 10, nl: 1, dif: 'dificil' });
    expect(makePlan(M, c).secs).toBe(22 * 60);
    expect(makePlan(M, { ...c, ritmo: 'calma' }).secs).toBe(33 * 60);
    expect(makePlan(M, { ...c, ritmo: 'justo' }).secs).toBe(17 * 60);
    expect(estimate(M, c)).toEqual({ nq: 10, nl: 1, min: 22 });
    expect(estimate(M, cfg({ mods: [] }))).toEqual({ nq: 0, nl: 0, min: 0 });
  });
  it('una pregunta de ordenar nunca empieza resuelta', () => {
    for (let t = 0; t < 200; t++) expect(mixOrder(2)).toEqual([1, 0]);
  });
});

describe('corrección', () => {
  const o = { opts: ['x', 'y', 'z'], q: '', why: '' };
  it('preguntas de los tres tipos', () => {
    expect(isRight({ ...o, a: 1 }, 1)).toBe(true);
    expect(isRight({ ...o, a: 0 }, null)).toBe(false);
    expect(isRight({ ...o, kind: 'many', a: [0, 2] }, [2, 0])).toBe(true);
    expect(isRight({ ...o, kind: 'many', a: [0, 2] }, [0])).toBe(false);
    expect(isRight({ ...o, kind: 'many', a: [0, 2] }, [0, 1, 2])).toBe(false);
    expect(isRight({ ...o, kind: 'order' }, [0, 1, 2])).toBe(true);
    expect(isRight({ ...o, kind: 'order' }, [1, 0, 2])).toBe(false);
  });
  it('un laboratorio sin tocar no suma aunque algo ya estuviera bien', () => {
    expect(labFrac([true, false, false], [true, false, false])).toBe(0);
    expect(labFrac([true, false, false], [true, true, false])).toBe(0.5);
    expect(labFrac([true, false, false], [false, true, false])).toBe(0);
    expect(labFrac([false, false], [true, true])).toBe(1);
  });
  it('puntúa por tema y pesa más el laboratorio', () => {
    const items: Item[] = [
      { kind: 'q', mod: 'a', k: 0 },
      { kind: 'q', mod: 'b', k: 0 },
      { kind: 'lab', mod: 'b', id: 'c1', title: '', lvl: 'INTERMEDIO', n: 1 },
    ];
    const g = gradeRun(items, [1, 0, 0.5]);
    expect(g).toMatchObject({ pts: 3, max: 6, score: 0.5, q: [1, 2], labs: [0, 1], by: { a: [1, 1], b: [2, 5] } });
    expect(weakOf([{ by: g.by }])).toEqual(['b']);
    expect(gradeRun([], []).score).toBe(0);
  });
  it('las pistas ayudan sin dar la respuesta', () => {
    for (let t = 0; t < 30; t++) {
      const x = tipFor({ ...o, opts: ['a', 'b', 'c', 'd'], a: 2 })!;
      expect(x.off).toHaveLength(2);
      expect(x.off).not.toContain(2);
    }
    expect(tipFor({ ...o, opts: ['sí', 'no'], a: 0 })).toBeNull();
    expect(tipFor({ ...o, kind: 'many', a: [0, 2] })!.text).toContain('2');
    expect(tipFor({ ...o, kind: 'order' })!.text).toContain('x');
  });
  it('cada pista quita un cuarto de punto, sin bajar de cero ni contar como fallo', () => {
    const items: Item[] = [{ kind: 'q', mod: 'a', k: 0 }, { kind: 'q', mod: 'a', k: 1 }, { kind: 'lab', mod: 'b', id: 'c1', title: '', lvl: 'BÁSICO', n: 1 }];
    expect(gradeRun(items, [1, 0, 1], [1, 1, 2])).toMatchObject({ pts: 3.25, max: 5, lost: 0.75, hints: 4, q: [1, 2], labs: [1, 1], by: { a: [0.75, 2], b: [2.5, 3] } });
  });
  it('reloj', () => {
    expect([clock(0), clock(61), clock(3600), clock(-4), clock(59.2)]).toEqual(['00:00', '01:01', '1:00:00', '00:00', '01:00']);
  });
});

describe('historial en el progreso', () => {
  const run = (at: string): RetoRun => ({ at, score: 0.5, q: [1, 2], labs: [0, 1], used: 60, limit: 600, end: 'fin', by: { a: [1, 1] } });
  it('sobrevive a la limpieza y descarta basura', () => {
    const p = { ...empty(), runs: [run('2026-12-02'), run('2026-12-01'), { at: 'x' }, 5, { ...run('2026-12-03'), q: [3, 2] }] };
    expect(sanitize(p).runs).toEqual([run('2026-12-01'), run('2026-12-02')]);
    expect(sanitize({ ...empty(), runs: [{ ...run('2026-12-01'), hints: 2 }] }).runs![0].hints).toBe(2);
    expect(sanitize({ ...empty(), runs: 'no' }).runs).toBeUndefined();
  });
  it('junta los de dos dispositivos sin duplicar', () => {
    const a = sanitize({ ...empty(), runs: [run('2026-12-01'), run('2026-12-03')] });
    const b = sanitize({ ...empty(), runs: [run('2026-12-02'), run('2026-12-03')] });
    expect(merge(a, b).runs!.map((r) => r.at)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(same(merge(a, a), a)).toBe(true);
    expect(same(merge(a, empty()), a)).toBe(true);
    const many = Array.from({ length: 50 }, (_, k) => run('2026-01-' + String(k + 10)));
    expect(sanitize({ ...empty(), runs: many }).runs).toHaveLength(RUNS_MAX);
  });
});

it('todos los módulos tienen su carpeta con test y laboratorio', () => {
  for (const m of MODULES.filter((x) => x.ready)) for (const f of ['quiz.ts', 'Lab.svelte']) expect(existsSync(`src/modules/${dirOf(m.id)}/${f}`), `${m.id} ${f}`).toBe(true);
});
