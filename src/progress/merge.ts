// Fusión de progresos (navegador ↔ cuenta). Es TS puro, sin runes: lo usan el cliente y la API.
//
// `sanitize` acepta cualquier cosa y devuelve un Progress válido con solo los campos conocidos
// (el servidor nunca guarda basura). `merge` junta dos progresos sin perder nada: unión de lo
// hecho, máximo de estrellas y notas, fecha más antigua de cada insignia. Es idempotente
// (merge(a, a) = a), así que da igual cuántas veces se sincronice.
import type { ExamResult, ModProgress, Progress } from './store.svelte';
import type { LevelId } from '../data/curriculum';
import { RUNS_MAX, type End, type RetoRun } from '../engine/reto';

type Obj = Record<string, unknown>;
const LEVELS: LevelId[] = ['basico', 'intermedio', 'avanzado'];
const MAX_KEYS = 400;

const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const okKey = (k: string) => k.length > 0 && k.length <= 100 && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const str = (x: unknown, max = 40) => (typeof x === 'string' && x.length <= max ? x : undefined);
const num01 = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : undefined);
const day = (x: unknown) => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : undefined);
const later = (a?: string, b?: string) => ((a ?? '') >= (b ?? '') ? a : b);

/** recorre las claves válidas de un objeto (como mucho MAX_KEYS) */
function entries(x: unknown): [string, unknown][] {
  return isObj(x) ? Object.entries(x).filter(([k]) => okKey(k)).slice(0, MAX_KEYS) : [];
}

export const empty = (): Progress => ({ v: 1, modules: {}, badges: {}, days: [], exams: {} });

function cleanMod(x: unknown): ModProgress {
  const m: ModProgress = { concepts: {}, lessons: {}, challenges: {} };
  if (!isObj(x)) return m;
  for (const [k, v] of entries(x.concepts)) if (v === true) m.concepts[k] = true;
  for (const [k, v] of entries(x.lessons)) if (v === true) m.lessons[k] = true;
  for (const [k, v] of entries(x.challenges)) {
    const s = isObj(v) ? v.stars : undefined;
    if (typeof s === 'number' && s >= 1 && s <= 3) m.challenges[k] = { stars: Math.round(s) };
  }
  if (isObj(x.quiz)) {
    const best = num01(x.quiz.best);
    const at = str(x.quiz.at);
    if (best !== undefined && at) m.quiz = { best, passed: best >= 0.7, at };
  }
  if (x.validated === true) m.validated = true;
  if (x.override === true) m.override = true;
  const last = str(x.last, 20);
  if (last) m.last = last;
  return m;
}

function cleanExam(x: unknown): ExamResult | undefined {
  if (!isObj(x)) return;
  const score = num01(x.score);
  const at = str(x.at);
  if (score === undefined || !at) return;
  const e: ExamResult = { score, passed: score >= 0.75, at };
  const name = str(x.name, 80);
  if (name) e.name = name;
  return e;
}

const count = (x: unknown, max = 100_000) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max ? x : undefined);
function pair(x: unknown): [number, number] | undefined {
  if (!Array.isArray(x) || x.length !== 2) return;
  const a = count(x[0]);
  const b = count(x[1]);
  return a === undefined || b === undefined || a > b ? undefined : [a, b];
}
const ENDS: End[] = ['fin', 'tiempo', 'salida'];
function cleanRun(x: unknown): RetoRun | undefined {
  if (!isObj(x)) return;
  const at = str(x.at);
  const score = num01(x.score);
  const q = pair(x.q);
  const labs = pair(x.labs);
  const used = count(x.used);
  const limit = count(x.limit);
  const end = ENDS.find((e) => e === x.end);
  if (!at || score === undefined || !q || !labs || used === undefined || limit === undefined || !end) return;
  const by: RetoRun['by'] = {};
  for (const [k, v] of entries(x.by).slice(0, 60)) {
    const p = pair(v);
    if (p) by[k] = p;
  }
  const hints = count(x.hints, 1000);
  return { at, score, q, labs, used, limit, end, ...(hints ? { hints } : {}), by };
}
/** un intento por fecha, en orden y solo los últimos */
const tidyRuns = (a: RetoRun[]) => [...new Map(a.map((r) => [r.at, r])).values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0)).slice(-RUNS_MAX);

/** convierte cualquier valor en un Progress válido, descartando lo que no se reconoce */
export function sanitize(x: unknown): Progress {
  const p = empty();
  if (!isObj(x)) return p;
  for (const [k, v] of entries(x.modules)) p.modules[k] = cleanMod(v);
  for (const [k, v] of entries(x.badges)) {
    const at = str(v);
    if (at) p.badges[k] = at;
  }
  if (Array.isArray(x.days)) p.days = [...new Set(x.days.map(day).filter((d): d is string => !!d))].sort().slice(-60);
  if (isObj(x.placement)) {
    const level = x.placement.level;
    const score = num01(x.placement.score);
    const at = str(x.placement.at);
    if ((level === 'fin' || LEVELS.includes(level as LevelId)) && score !== undefined && at)
      p.placement = { level: level as LevelId | 'fin', score, at };
  }
  if (isObj(x.exams))
    for (const l of LEVELS) {
      const e = cleanExam(x.exams[l]);
      if (e) p.exams[l] = e;
    }
  if (isObj(x.last)) {
    const module = str(x.last.module, 100);
    const mode = str(x.last.mode, 20);
    const at = str(x.last.at);
    if (module && mode && at) p.last = { module, mode, at };
  }
  if (Array.isArray(x.runs)) {
    const runs = tidyRuns(x.runs.slice(-200).map(cleanRun).filter((r): r is RetoRun => !!r));
    if (runs.length) p.runs = runs;
  }
  return p;
}

function mergeMod(a: ModProgress | undefined, b: ModProgress | undefined): ModProgress {
  if (!a) return structuredClone(b!);
  if (!b) return structuredClone(a);
  const m: ModProgress = {
    concepts: { ...a.concepts, ...b.concepts },
    lessons: { ...a.lessons, ...b.lessons },
    challenges: { ...a.challenges },
  };
  for (const [k, c] of Object.entries(b.challenges))
    if ((m.challenges[k]?.stars ?? 0) < c.stars) m.challenges[k] = { stars: c.stars };
  const q = !a.quiz ? b.quiz : !b.quiz ? a.quiz : b.quiz.best > a.quiz.best ? b.quiz : a.quiz;
  if (q) m.quiz = { ...q };
  if (a.validated || b.validated) m.validated = true;
  if (a.override || b.override) m.override = true;
  const last = a.last ?? b.last;
  if (last) m.last = last;
  return m;
}

/** junta dos progresos sin perder nada de ninguno (los dos deben venir de `sanitize`) */
export function merge(a: Progress, b: Progress): Progress {
  const p = empty();
  for (const k of new Set([...Object.keys(a.modules), ...Object.keys(b.modules)])) p.modules[k] = mergeMod(a.modules[k], b.modules[k]);
  for (const k of new Set([...Object.keys(a.badges), ...Object.keys(b.badges)])) {
    const x = a.badges[k];
    const y = b.badges[k];
    p.badges[k] = x && y ? (x <= y ? x : y) : (x ?? y)!;
  }
  p.days = [...new Set([...a.days, ...b.days])].sort().slice(-60);
  // la prueba de ubicación se puede repetir: vale la más reciente
  const pl = !a.placement ? b.placement : !b.placement ? a.placement : later(a.placement.at, b.placement.at) === a.placement.at ? a.placement : b.placement;
  if (pl) p.placement = { ...pl };
  for (const l of LEVELS) {
    const x = a.exams[l];
    const y = b.exams[l];
    const e = !x ? y : !y ? x : y.score > x.score ? y : x;
    if (e) p.exams[l] = { ...e, ...(e.name ? {} : (x?.name ?? y?.name) ? { name: x?.name ?? y?.name } : {}) };
  }
  const last = !a.last ? b.last : !b.last ? a.last : later(a.last.at, b.last.at) === a.last.at ? a.last : b.last;
  if (last) p.last = { ...last };
  if (a.runs || b.runs) p.runs = structuredClone(tidyRuns([...(b.runs ?? []), ...(a.runs ?? [])]));
  return p;
}

/** serialización estable (claves ordenadas) para comparar progresos */
export function canon(x: unknown): string {
  return JSON.stringify(x, (_, v) => (isObj(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v));
}
export const same = (a: Progress, b: Progress) => canon(a) === canon(b);
