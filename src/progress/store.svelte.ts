// Progreso del estudiante. Vive en localStorage (y, con sesión de GitHub, también en la cuenta:
// ver sync.svelte.ts); se comparte entre las islas de una misma página (mismo módulo ES) y
// entre pestañas con el evento `storage`.
import { MODULES, byId, modulesOfLevel, type LevelId } from '../data/curriculum';
import { RUNS_MAX, type RetoRun } from '../engine/reto';

export const KEY = 'capa8:v1';
export const LAB_PREFIX = 'capa8:lab:';

export interface ModProgress {
  concepts: Record<string, true>;
  lessons: Record<string, true>;
  challenges: Record<string, { stars: number }>;
  quiz?: { best: number; passed: boolean; at: string };
  validated?: boolean;
  override?: boolean;
  last?: string;
}
export interface ExamResult {
  score: number;
  passed: boolean;
  at: string;
  name?: string;
}
export interface Progress {
  v: 1;
  modules: Record<string, ModProgress>;
  badges: Record<string, string>;
  days: string[];
  placement?: { level: LevelId | 'fin'; score: number; at: string };
  exams: Partial<Record<LevelId, ExamResult>>;
  last?: { module: string; mode: string; at: string };
  /** retos a medida («Ponte a prueba»), del más antiguo al más reciente */
  runs?: RetoRun[];
}

const fresh = (): Progress => ({ v: 1, modules: {}, badges: {}, days: [], exams: {} });
const today = () => new Date().toISOString().slice(0, 10);

function read(): Progress {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && d.v === 1 && d.modules && typeof d.modules === 'object') return { ...fresh(), ...d };
  } catch {}
  return fresh();
}

class Store {
  p = $state<Progress>(fresh());
  loaded = $state(false);
  /** insignias nuevas pendientes de anunciar */
  fresh = $state<string[]>([]);

  init() {
    if (this.loaded || typeof localStorage === 'undefined') return;
    this.p = read();
    this.loaded = true;
    window.addEventListener('storage', (e) => {
      if (e.key === KEY) this.p = read();
    });
  }
  save() {
    if (typeof localStorage === 'undefined') return;
    const d = today();
    if (!this.p.days.includes(d)) this.p.days = [...this.p.days, d].slice(-60);
    this.checkBadges();
    try {
      localStorage.setItem(KEY, JSON.stringify($state.snapshot(this.p)));
    } catch {}
    this.onSave?.();
  }
  /** aviso tras cada guardado (lo usa la sincronización con la cuenta) */
  onSave: (() => void) | null = null;
  /** sustituye el progreso, p. ej. tras fusionarlo con el de la cuenta; no cuenta como actividad */
  replace(p: Progress) {
    this.p = p;
    try {
      localStorage.setItem(KEY, JSON.stringify($state.snapshot(this.p)));
    } catch {}
  }
  mod(id: string): ModProgress {
    if (!this.p.modules[id]) this.p.modules[id] = { concepts: {}, lessons: {}, challenges: {} };
    return this.p.modules[id];
  }
  peek(id: string): ModProgress | undefined {
    return this.p.modules[id];
  }

  readConcept(m: string, c: string) {
    const x = this.mod(m);
    if (x.concepts[c]) return;
    x.concepts[c] = true;
    this.save();
  }
  doneLesson(m: string, l: string) {
    const x = this.mod(m);
    if (x.lessons[l]) return;
    x.lessons[l] = true;
    this.save();
  }
  doneChallenge(m: string, c: string, stars: number) {
    const x = this.mod(m);
    if ((x.challenges[c]?.stars ?? 0) >= stars) return;
    x.challenges[c] = { stars };
    this.save();
  }
  quizResult(m: string, score: number) {
    const x = this.mod(m);
    const best = Math.max(score, x.quiz?.best ?? 0);
    x.quiz = { best, passed: best >= 0.7, at: new Date().toISOString() };
    this.save();
  }
  setOverride(m: string) {
    this.mod(m).override = true;
    this.save();
  }
  visit(m: string, mode: string) {
    this.mod(m).last = mode;
    this.p.last = { module: m, mode, at: new Date().toISOString() };
    this.save();
  }
  setPlacement(level: LevelId | 'fin', score: number) {
    this.p.placement = { level, score, at: new Date().toISOString() };
    const order: LevelId[] = ['basico', 'intermedio', 'avanzado'];
    const upto = level === 'fin' ? 3 : order.indexOf(level);
    for (const m of MODULES) if (order.indexOf(m.level) < upto) this.mod(m.id).validated = true;
    this.save();
  }
  examResult(level: LevelId, score: number, name?: string) {
    const prev = this.p.exams[level];
    if (prev && prev.score >= score) return;
    this.p.exams[level] = { score, passed: score >= 0.75, at: new Date().toISOString(), name: name ?? prev?.name };
    this.save();
  }
  addRun(r: RetoRun) {
    this.p.runs = [...(this.p.runs ?? []), r].slice(-RUNS_MAX);
    this.save();
  }
  setExamName(level: LevelId, name: string) {
    const e = this.p.exams[level];
    if (!e) return;
    e.name = name;
    this.save();
  }

  checkBadges() {
    const earned = computeBadges(this.p);
    for (const b of earned)
      if (!this.p.badges[b]) {
        this.p.badges[b] = new Date().toISOString();
        this.fresh = [...this.fresh, b];
      }
  }

  exportAll() {
    const out: Record<string, unknown> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith('capa8:')) out[k] = JSON.parse(localStorage.getItem(k) || 'null');
    }
    return { app: 'capa8', at: new Date().toISOString(), data: out };
  }
  importAll(json: any) {
    if (!json || json.app !== 'capa8' || typeof json.data !== 'object') throw new Error('El archivo no es un progreso de Capa 8.');
    for (const k of Object.keys(json.data)) if (k.startsWith('capa8:')) localStorage.setItem(k, JSON.stringify(json.data[k]));
    this.p = read();
    this.onSave?.();
  }
  wipe() {
    const ks: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith('capa8:')) ks.push(k);
    }
    ks.forEach((k) => localStorage.removeItem(k));
    this.p = fresh();
  }
}

export const store = new Store();

// ---------------- reglas derivadas ----------------

export const XP = { concept: 5, lesson: 20, challenge: 30, star: 5, quiz: 50, exam: 200 };

export function xpOf(p: Progress) {
  let xp = 0;
  for (const m of Object.values(p.modules)) {
    xp += Object.keys(m.concepts).length * XP.concept;
    xp += Object.keys(m.lessons).length * XP.lesson;
    for (const c of Object.values(m.challenges)) xp += XP.challenge + (c.stars - 1) * XP.star;
    if (m.quiz?.passed) xp += XP.quiz + Math.round((m.quiz.best - 0.7) * 100);
  }
  for (const e of Object.values(p.exams)) if (e?.passed) xp += XP.exam;
  return xp;
}

export const RANKS = [
  { xp: 0, name: 'Capa 1', sub: 'Física' },
  { xp: 100, name: 'Capa 2', sub: 'Enlace' },
  { xp: 300, name: 'Capa 3', sub: 'Red' },
  { xp: 600, name: 'Capa 4', sub: 'Transporte' },
  { xp: 1000, name: 'Capa 5', sub: 'Sesión' },
  { xp: 1500, name: 'Capa 6', sub: 'Presentación' },
  { xp: 2100, name: 'Capa 7', sub: 'Aplicación' },
  { xp: 2800, name: 'Capa 8', sub: 'Dominas la red' },
];
export function rankOf(xp: number) {
  let i = 0;
  while (i < RANKS.length - 1 && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i],
    nx = RANKS[i + 1];
  return { i, ...cur, next: nx, pct: nx ? (xp - cur.xp) / (nx.xp - cur.xp) : 1 };
}

export function streakOf(p: Progress) {
  const set = new Set(p.days);
  let n = 0;
  const d = new Date();
  if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export const isDone = (p: Progress, id: string) => !!p.modules[id]?.quiz?.passed || !!p.modules[id]?.validated;

/** Prerrequisitos que faltan. Solo cuentan los módulos que ya existen. */
export function missingPrereqs(p: Progress, id: string) {
  const m = byId(id);
  if (!m) return [];
  return m.prereqs.map((x) => byId(x)!).filter((x) => x && x.ready && !isDone(p, x.id));
}

export type ModState = 'pronto' | 'bloqueado' | 'disponible' | 'en-curso' | 'completado' | 'convalidado';
export function stateOf(p: Progress, id: string, totals?: { concepts: number; lessons: number; challenges: number }): ModState {
  const m = byId(id)!;
  if (!m.ready) return 'pronto';
  const x = p.modules[id];
  if (x?.quiz?.passed) return 'completado';
  if (x?.validated) return 'convalidado';
  if (missingPrereqs(p, id).length && !x?.override) return 'bloqueado';
  if (x && (Object.keys(x.concepts).length || Object.keys(x.lessons).length || Object.keys(x.challenges).length || x.quiz)) return 'en-curso';
  void totals;
  return 'disponible';
}

export function pctOf(p: Progress, id: string, t: { concepts: number; lessons: number; challenges: number }) {
  const x = p.modules[id];
  if (!x) return 0;
  const parts = [
    t.concepts ? Object.keys(x.concepts).length / t.concepts : 1,
    t.lessons ? Object.keys(x.lessons).length / t.lessons : 1,
    t.challenges ? Object.keys(x.challenges).length / t.challenges : 1,
  ];
  const q = x.quiz?.passed ? 1 : 0;
  return Math.min(1, (parts[0] * 0.2 + parts[1] * 0.35 + parts[2] * 0.2 + q * 0.25));
}

export function levelComplete(p: Progress, level: LevelId) {
  const ms = modulesOfLevel(level);
  return ms.every((m) => m.ready) && ms.every((m) => isDone(p, m.id));
}

// ---------------- insignias ----------------
export const BADGES: Record<string, { name: string; desc: string }> = {
  'primer-paso': { name: 'Primer paso', desc: 'Completa tu primera lección.' },
  lector: { name: 'Buen lector', desc: 'Lee 10 fichas de concepto.' },
  'primer-reto': { name: 'Retador', desc: 'Supera tu primer reto.' },
  'sin-pistas': { name: 'Sin pistas', desc: 'Supera un reto con 3 estrellas.' },
  'test-perfecto': { name: 'Test perfecto', desc: 'Saca el 100 % en el test de un módulo.' },
  'modulo-1': { name: 'Módulo completo', desc: 'Aprueba el test de un módulo.' },
  'racha-3': { name: 'Racha de 3', desc: 'Estudia 3 días seguidos.' },
  'racha-7': { name: 'Racha de 7', desc: 'Estudia 7 días seguidos.' },
  'a-prueba': { name: 'A prueba', desc: 'Saca un 80 % en un reto a medida con laboratorio.' },
  'diez-retos': { name: 'Diez asaltos', desc: 'Termina 10 retos a medida.' },
  ubicado: { name: 'Ubicado', desc: 'Haz la prueba de ubicación.' },
  'nivel-basico': { name: 'Nivel básico', desc: 'Aprueba el examen del nivel Básico.' },
  'nivel-intermedio': { name: 'Nivel intermedio', desc: 'Aprueba el examen del nivel Intermedio.' },
  'nivel-avanzado': { name: 'Nivel avanzado', desc: 'Aprueba el examen del nivel Avanzado.' },
};

function computeBadges(p: Progress) {
  const out: string[] = [];
  const ms = Object.values(p.modules);
  if (ms.some((m) => Object.keys(m.lessons).length)) out.push('primer-paso');
  if (ms.reduce((n, m) => n + Object.keys(m.concepts).length, 0) >= 10) out.push('lector');
  if (ms.some((m) => Object.keys(m.challenges).length)) out.push('primer-reto');
  if (ms.some((m) => Object.values(m.challenges).some((c) => c.stars >= 3))) out.push('sin-pistas');
  if (ms.some((m) => (m.quiz?.best ?? 0) >= 1)) out.push('test-perfecto');
  if (ms.some((m) => m.quiz?.passed)) out.push('modulo-1');
  const s = streakOf(p);
  if (s >= 3) out.push('racha-3');
  if (s >= 7) out.push('racha-7');
  if (p.runs?.some((r) => r.score >= 0.8 && r.labs[1] > 0)) out.push('a-prueba');
  if ((p.runs?.filter((r) => r.end !== 'salida').length ?? 0) >= 10) out.push('diez-retos');
  if (p.placement) out.push('ubicado');
  for (const l of ['basico', 'intermedio', 'avanzado'] as LevelId[]) if (p.exams[l]?.passed) out.push('nivel-' + l);
  return out;
}

// ---------------- estado de cada laboratorio ----------------
export function labLoad<T>(mod: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(LAB_PREFIX + mod) || 'null');
  } catch {
    return null;
  }
}
export function labSave(mod: string, data: unknown) {
  try {
    localStorage.setItem(LAB_PREFIX + mod, JSON.stringify(data));
  } catch {}
}
