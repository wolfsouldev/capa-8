import { describe, expect, it } from 'vitest';
import { cardData, cleanSettings, codeOf, defaultSettings, avatarAt, RANK_TITLES, MAX_NAME } from '../src/card/data';
import { barcode, qrPath } from '../src/card/art';
import { sanitize } from '../src/progress/merge';
import { MODULES } from '../src/data/curriculum';

describe('cleanSettings', () => {
  it('devuelve los valores por defecto ante cualquier cosa rara', () => {
    for (const x of [null, 3, 'x', [], {}]) expect(cleanSettings(x)).toEqual(defaultSettings());
  });

  it('acepta opciones válidas y descarta las desconocidas', () => {
    const rlo = String.fromCharCode(0x202e), zwsp = String.fromCharCode(0x200b);
    const s = cleanSettings({ theme: 'azul', finish: 'mate', pattern: 'ondas', name: '  Ana   López ', title: `Admin${rlo} junior${zwsp}`, featured: ['lector'], hack: 1 });
    expect(s).toEqual({ theme: 'azul', finish: 'mate', pattern: 'ondas', name: 'Ana López', title: 'Admin junior' });
    expect(cleanSettings({ theme: 'rojo', finish: 'oro', pattern: '<svg>' })).toMatchObject({ theme: 'tinta', finish: 'holo', pattern: 'topologia' });
    expect(cleanSettings({ name: 'x'.repeat(200) }).name).toHaveLength(MAX_NAME);
    expect(Object.keys(cleanSettings(JSON.parse('{"__proto__":{"x":1},"theme":"verde"}')))).toEqual(['theme', 'finish', 'pattern', 'name', 'title']);
  });
});

describe('cardData', () => {
  const p = sanitize({
    v: 1,
    modules: {
      'que-es-una-red': { concepts: { a: true, b: true }, lessons: { l1: true }, challenges: { r1: { stars: 3 } }, quiz: { best: 0.9, passed: true, at: '2026-12-05T00:00:00Z' } },
      'medios-y-cables': { concepts: {}, lessons: {}, challenges: {}, validated: true },
    },
    badges: { 'primer-paso': '2026-12-01T00:00:00Z', 'sin-pistas': '2026-12-03T00:00:00Z', 'modulo-1': '2026-12-05T00:00:00Z' },
    days: ['2026-12-01', '2026-12-05'],
    exams: { basico: { score: 0.8, passed: true, at: '2026-12-06T00:00:00Z' } },
  });

  it('calcula XP, rango, retos y módulos (sin insignias)', () => {
    const d = cardData(p, defaultSettings(), { id: 583231, login: 'octocat', name: 'Mona', created: '2026-12-02T00:00:00Z' });
    expect(d.xp).toBe(2 * 5 + 20 + 30 + 2 * 5 + 50 + 20 + 200);
    expect(d.rank.name).toBe('Capa 3');
    expect(d.rank.toNext).toBe(600 - d.xp);
    expect(d.name).toBe('Mona');
    expect(d.title).toBe(RANK_TITLES[2]);
    expect(d.code).toBe('0058 3231');
    expect(d.challenges).toBe(1);
    expect(d).not.toHaveProperty('badges');
    expect(d).not.toHaveProperty('featured');
    expect(d.done).toBe(2);
    expect(d.total).toBe(MODULES.length);
    expect(d.levels.find((l) => l.id === 'basico')).toMatchObject({ done: 2, exam: { score: 0.8, passed: true } });
    expect(d.since).toBe('2026-12-01');
  });

  it('sin cuenta: nombre por defecto y número LOCAL; el nombre elegido manda', () => {
    expect(cardData(p, defaultSettings())).toMatchObject({ name: 'Estudiante', login: null, code: 'LOCAL' });
    expect(cardData(p, cleanSettings({ name: 'Ana', title: 'Hola' }), { login: 'octocat' })).toMatchObject({ name: 'Ana', title: 'Hola' });
  });
});

describe('utilidades', () => {
  it('número de credencial y avatar', () => {
    expect(codeOf(42)).toBe('0000 0042');
    expect(codeOf(null)).toBe('LOCAL');
    expect(avatarAt('https://avatars.githubusercontent.com/u/1?v=4', 72)).toBe('https://avatars.githubusercontent.com/u/1?v=4&s=72');
    expect(avatarAt('https://evil.example/a.png', 72)).toBeNull();
  });

  it('QR y código de barras deterministas', () => {
    const q = qrPath('https://capa-8.vercel.app/tarjeta/octocat/');
    expect(q.size).toBeGreaterThanOrEqual(21);
    expect(q.d).toMatch(/^M\d+ \d+h\d+v1h-\d+z/);
    expect(barcode('octocat')).toEqual(barcode('octocat'));
    expect(barcode('octocat').d).not.toBe(barcode('mona').d);
  });
});
