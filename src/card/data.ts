// Credencial de Capa 8: opciones de personalización y datos que enseña la tarjeta.
// Es TS puro: lo usan el perfil (navegador), la API y la página pública /tarjeta/<usuario>/.
import { isDone, rankOf, streakOf, xpOf, type Progress } from '../progress/store.svelte';
import { LEVELS, MODULES, type LevelId } from '../data/curriculum';

export const THEMES = [
  { id: 'tinta', label: 'Tinta' },
  { id: 'papel', label: 'Papel' },
  { id: 'coral', label: 'Coral' },
  { id: 'ambar', label: 'Ámbar' },
  { id: 'verde', label: 'Verde' },
  { id: 'azul', label: 'Azul' },
  { id: 'violeta', label: 'Violeta' },
  { id: 'magenta', label: 'Magenta' },
] as const;
export const FINISHES = [
  { id: 'mate', label: 'Mate' },
  { id: 'brillo', label: 'Brillo' },
  { id: 'holo', label: 'Holográfico' },
] as const;
export const PATTERNS = [
  { id: 'cuadricula', label: 'Cuadrícula' },
  { id: 'puntos', label: 'Puntos' },
  { id: 'topologia', label: 'Topología' },
  { id: 'ondas', label: 'Señal' },
  { id: 'liso', label: 'Liso' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];
export type FinishId = (typeof FINISHES)[number]['id'];
export type PatternId = (typeof PATTERNS)[number]['id'];

export interface CardSettings {
  theme: ThemeId;
  finish: FinishId;
  pattern: PatternId;
  /** nombre que se enseña; vacío = el de GitHub (o «Estudiante») */
  name: string;
  /** frase corta bajo el nombre; vacío = la del rango */
  title: string;
}

export const MAX_NAME = 40;
export const MAX_TITLE = 32;

export const defaultSettings = (): CardSettings => ({ theme: 'tinta', finish: 'holo', pattern: 'topologia', name: '', title: '' });

const text = (x: unknown, max: number) =>
  typeof x === 'string'
    ? x
        .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';
const oneOf = <T extends string>(list: readonly { id: T }[], x: unknown, d: T): T => (list.some((o) => o.id === x) ? (x as T) : d);

/** valida cualquier cosa y devuelve opciones correctas (lo que no se reconoce vuelve al valor por defecto) */
export function cleanSettings(x: unknown): CardSettings {
  const d = defaultSettings();
  if (!x || typeof x !== 'object' || Array.isArray(x)) return d;
  const o = x as Record<string, unknown>;
  return {
    theme: oneOf(THEMES, o.theme, d.theme),
    finish: oneOf(FINISHES, o.finish, d.finish),
    pattern: oneOf(PATTERNS, o.pattern, d.pattern),
    name: text(o.name, MAX_NAME),
    title: text(o.title, MAX_TITLE),
  };
}

export interface Who {
  id?: number | null;
  login?: string | null;
  name?: string | null;
  avatar?: string | null;
  /** alta de la cuenta (ISO) */
  created?: string | null;
}

export interface CardLevel {
  id: LevelId;
  name: string;
  done: number;
  total: number;
  mods: { n: number; title: string; done: boolean; ready: boolean }[];
  exam: { score: number; passed: boolean } | null;
}
export interface CardData {
  name: string;
  title: string;
  login: string | null;
  avatar: string | null;
  /** número de la credencial */
  code: string;
  /** primera actividad o alta (ISO) */
  since: string | null;
  xp: number;
  rank: { i: number; name: string; sub: string; pct: number; next: { xp: number; name: string; sub: string } | null; toNext: number };
  streak: number;
  active: number;
  /** retos superados */
  challenges: number;
  levels: CardLevel[];
  done: number;
  total: number;
}

/** frase por defecto bajo el nombre, según el rango */
export const RANK_TITLES = [
  'Recién conectado',
  'Aprendiz de enlace',
  'Explorador de redes',
  'Mensajero de paquetes',
  'Guardián de sesiones',
  'Traductor de datos',
  'Arquitecto de servicios',
  'Domina la red',
];

/** número de credencial: id de GitHub en bloques de 4 (o LOCAL sin cuenta) */
export const codeOf = (id?: number | null) => (id ? String(id).padStart(8, '0').replace(/(\d{4})(?=\d)/g, '$1 ') : 'LOCAL');

export function cardData(p: Progress, s: CardSettings, who: Who = {}): CardData {
  const xp = xpOf(p);
  const r = rankOf(xp);
  const levels: CardLevel[] = LEVELS.map((l) => {
    const ms = MODULES.filter((m) => m.level === l.id);
    const e = p.exams[l.id];
    return {
      id: l.id,
      name: l.name,
      total: ms.length,
      done: ms.filter((m) => isDone(p, m.id)).length,
      mods: ms.map((m) => ({ n: m.n, title: m.title, done: isDone(p, m.id), ready: m.ready })),
      exam: e ? { score: e.score, passed: e.passed } : null,
    };
  });
  const dates = [who.created, p.days[0], ...Object.values(p.badges)].filter((d): d is string => !!d).sort();
  return {
    name: s.name.trim() || who.name || who.login || 'Estudiante',
    title: s.title.trim() || RANK_TITLES[r.i],
    login: who.login ?? null,
    avatar: who.avatar ?? null,
    code: codeOf(who.id),
    since: dates[0] ?? null,
    xp,
    rank: { i: r.i, name: r.name, sub: r.sub, pct: r.pct, next: r.next ?? null, toNext: r.next ? r.next.xp - xp : 0 },
    streak: streakOf(p),
    active: p.days.length,
    challenges: Object.values(p.modules).reduce((n, m) => n + Object.keys(m.challenges).length, 0),
    levels,
    done: levels.reduce((n, l) => n + l.done, 0),
    total: MODULES.length,
  };
}

/** «dic 2026» */
export const monthYear = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es', { month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('.', '') : '');

/** avatar de GitHub con tamaño (solo URLs de avatars.githubusercontent.com) */
export const avatarAt = (url: string | null | undefined, px: number) =>
  url && url.startsWith('https://avatars.githubusercontent.com/') ? `${url}${url.includes('?') ? '&' : '?'}s=${px}` : null;
