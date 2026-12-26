// Retos a medida («Ponte a prueba»): qué preguntas y laboratorios tocan, cuánto tiempo dan
// y cómo se puntúan. TS puro, sin DOM.
import type { QuizQ } from '../modules/types';

export type Lvl = 'BÁSICO' | 'INTERMEDIO' | 'AVANZADO';
export interface LabInfo {
  id: string;
  title: string;
  lvl: Lvl;
}
/** lo que hace falta saber de un módulo para sortear (sin cargar sus preguntas ni su laboratorio) */
export interface ModInfo {
  id: string;
  n: number;
  title: string;
  level: string;
  block: string;
  quiz: number;
  labs: LabInfo[];
}
export type Dif = 'facil' | 'mezcla' | 'dificil';
export type Ritmo = 'justo' | 'normal' | 'calma';
export interface Config {
  mods: string[];
  nq: number;
  nl: number;
  dif: Dif;
  ritmo: Ritmo;
  /** se pueden pedir pistas, y cada una resta HINT_PTS */
  pistas: boolean;
}
export interface QItem {
  kind: 'q';
  mod: string;
  /** posición en el test del módulo */
  k: number;
}
export interface LabItem extends LabInfo {
  kind: 'lab';
  mod: string;
  /** número del reto dentro del módulo, desde 1 */
  n: number;
}
export type Item = QItem | LabItem;
export interface Plan {
  items: Item[];
  secs: number;
}

export const RITMO: Record<Ritmo, number> = { justo: 0.75, normal: 1, calma: 1.5 };
/** minutos que se dan por laboratorio y puntos que vale (una pregunta: 1 minuto y 1 punto) */
export const LAB_MIN: Record<Lvl, number> = { BÁSICO: 5, INTERMEDIO: 8, AVANZADO: 12 };
export const LAB_PTS: Record<Lvl, number> = { BÁSICO: 3, INTERMEDIO: 4, AVANZADO: 5 };
export const PASS = 0.7;
/** lo que quita cada pista, en una pregunta o en un laboratorio */
export const HINT_PTS = 0.25;
/** salidas de la pantalla completa que se perdonan; a la siguiente, el reto termina */
export const MAX_EXITS = 2;

export const keyOf = (it: Item) => (it.kind === 'q' ? `${it.mod}:${it.k}` : `${it.mod}/${it.id}`);

type Rnd = () => number;
export function mix<T>(a: readonly T[], rnd: Rnd = Math.random): T[] {
  const b = a.slice();
  for (let k = b.length - 1; k > 0; k--) {
    const j = Math.floor(rnd() * (k + 1));
    [b[k], b[j]] = [b[j], b[k]];
  }
  return b;
}
/** orden de partida de una pregunta de ordenar: barajado y nunca ya resuelto */
export function mixOrder(n: number, rnd: Rnd = Math.random): number[] {
  const a = mix(Array.from({ length: n }, (_, k) => k), rnd);
  if (n > 1 && a.every((v, k) => v === k)) [a[0], a[1]] = [a[1], a[0]];
  return a;
}

/** laboratorios de un módulo que encajan con la dificultad (si no tiene de esa, los más cercanos) */
export function labsFor(m: ModInfo, dif: Dif): LabInfo[] {
  if (dif === 'mezcla') return m.labs;
  const want: Lvl[] = dif === 'facil' ? ['BÁSICO', 'INTERMEDIO', 'AVANZADO'] : ['AVANZADO', 'INTERMEDIO', 'BÁSICO'];
  for (const l of want) {
    const x = m.labs.filter((c) => c.lvl === l);
    if (x.length) return x;
  }
  return [];
}

/** reparte `n` entre los grupos por turnos, para que ningún tema se quede con todo */
function deal<T>(groups: T[][], n: number): T[] {
  const gs = groups.map((g) => g.slice());
  const out: T[] = [];
  while (out.length < n && gs.some((g) => g.length))
    for (const g of gs) {
      if (out.length >= n) break;
      const x = g.shift();
      if (x) out.push(x);
    }
  return out;
}

const toSecs = (min: number, r: Ritmo) => Math.max(1, Math.ceil(min * RITMO[r])) * 60;

/** Sortea un reto. `seen`: lo que ya salió en otros, lo más reciente al final; se deja para lo último. */
export function makePlan(infos: ModInfo[], cfg: Config, seen: string[] = [], rnd: Rnd = Math.random): Plan {
  const ms = infos.filter((m) => cfg.mods.includes(m.id));
  const at = new Map(seen.map((k, i) => [k, i]));
  const byAge = <T extends Item>(a: T[]) => mix(a, rnd).sort((x, y) => (at.get(keyOf(x)) ?? -1) - (at.get(keyOf(y)) ?? -1));
  const qs = mix(deal(mix(ms, rnd).map((m) => byAge(Array.from({ length: m.quiz }, (_, k): QItem => ({ kind: 'q', mod: m.id, k })))), cfg.nq), rnd);
  const labs = deal(
    mix(ms, rnd).map((m) => byAge(labsFor(m, cfg.dif).map((c): LabItem => ({ ...c, kind: 'lab', mod: m.id, n: m.labs.indexOf(c) + 1 })))),
    cfg.nl,
  );
  // los laboratorios se reparten entre las preguntas, y el último cierra el reto
  const items: Item[] = [];
  let used = 0;
  labs.forEach((l, k) => {
    const upto = Math.round((qs.length * (k + 1)) / labs.length);
    items.push(...qs.slice(used, upto), l);
    used = upto;
  });
  items.push(...qs.slice(used));
  const min = qs.length + labs.reduce((a, l) => a + LAB_MIN[l.lvl], 0);
  return { items, secs: toSecs(min, cfg.ritmo) };
}

/** lo que saldrá con esta configuración, antes de sortear */
export function estimate(infos: ModInfo[], cfg: Config) {
  const ms = infos.filter((m) => cfg.mods.includes(m.id));
  const labs = ms.flatMap((m) => labsFor(m, cfg.dif));
  const nq = Math.min(cfg.nq, ms.reduce((a, m) => a + m.quiz, 0));
  const nl = Math.min(cfg.nl, labs.length);
  const avg = labs.length ? labs.reduce((a, l) => a + LAB_MIN[l.lvl], 0) / labs.length : 0;
  return { nq, nl, min: nq + nl ? toSecs(nq + nl * avg, cfg.ritmo) / 60 : 0 };
}

export type Ans = number | number[] | null;
export function isRight(q: QuizQ, a: Ans): boolean {
  if (a == null) return false;
  if (q.kind === 'order') return Array.isArray(a) && a.length === q.opts.length && a.every((v, k) => v === k);
  if (q.kind === 'many') {
    const want = q.a as number[];
    return Array.isArray(a) && a.length === want.length && want.every((v) => a.includes(v));
  }
  return a === q.a;
}

export interface Tip {
  text: string;
  /** opciones descartadas */
  off: number[];
}
/** Pista de una pregunta; null si daría la respuesta (solo dos opciones). */
export function tipFor(q: QuizQ, rnd: Rnd = Math.random): Tip | null {
  if (q.kind === 'many') {
    const n = (q.a as number[]).length;
    return { text: n === 1 ? 'Solo hay una correcta.' : `Las correctas son ${n}.`, off: [] };
  }
  if (q.opts.length < 3) return null;
  if (q.kind === 'order') return { text: `Lo primero es: ${q.opts[0]}`, off: [] };
  const bad = mix(q.opts.map((_, k) => k).filter((k) => k !== q.a), rnd);
  return { text: 'La respuesta es una de las dos que quedan.', off: bad.slice(1) };
}

/** Parte del laboratorio que se ha resuelto, de 0 a 1. Lo que ya estaba bien al abrirlo no suma, y romperlo resta. */
export function labFrac(base: boolean[], now: boolean[]): number {
  const n = now.length;
  if (!n) return 0;
  const ok = now.filter(Boolean).length;
  if (ok === n) return 1;
  const b = base.filter(Boolean).length;
  return b >= n ? 0 : Math.max(0, (ok - b) / (n - b));
}

export type End = 'fin' | 'tiempo' | 'salida';
/** intento guardado en el progreso */
export interface RetoRun {
  at: string;
  score: number;
  /** preguntas acertadas y total */
  q: [number, number];
  /** laboratorios resueltos del todo y total */
  labs: [number, number];
  /** segundos usados y límite */
  used: number;
  limit: number;
  end: End;
  /** pistas pedidas, si hubo */
  hints?: number;
  /** puntos conseguidos y posibles de cada módulo */
  by: Record<string, [number, number]>;
}
export const RUNS_MAX = 30;

const r2 = (x: number) => Math.round(x * 100) / 100;
/** `got`: de 0 a 1, lo conseguido en cada punto del reto; `hints`: pistas pedidas en cada uno (nunca lo dejan por debajo de 0) */
export function gradeRun(items: Item[], got: number[], hints: number[] = []) {
  const by: Record<string, [number, number]> = {};
  const q: [number, number] = [0, 0];
  const labs: [number, number] = [0, 0];
  let pts = 0;
  let max = 0;
  let lost = 0;
  items.forEach((it, k) => {
    const w = it.kind === 'q' ? 1 : LAB_PTS[it.lvl];
    const g = Math.min(1, Math.max(0, got[k] ?? 0));
    const c = it.kind === 'q' ? q : labs;
    c[1]++;
    if (g === 1) c[0]++;
    const p = Math.max(0, g * w - (hints[k] ?? 0) * HINT_PTS);
    lost += g * w - p;
    pts += p;
    max += w;
    const b = (by[it.mod] ??= [0, 0]);
    b[0] = r2(b[0] + p);
    b[1] += w;
  });
  return { score: max ? pts / max : 0, pts: r2(pts), max, by, q, labs, lost: r2(lost), hints: hints.reduce((a, h) => a + (h ?? 0), 0) };
}

/** módulos por debajo del aprobado en los últimos intentos, del peor al mejor */
export function weakOf(runs: Pick<RetoRun, 'by'>[], last = 10): string[] {
  const t = new Map<string, [number, number]>();
  for (const r of runs.slice(-last))
    for (const [m, [a, b]] of Object.entries(r.by)) {
      const x = t.get(m) ?? [0, 0];
      t.set(m, [x[0] + a, x[1] + b]);
    }
  return [...t].filter(([, [a, b]]) => b > 0 && a / b < PASS).sort(([, x], [, y]) => x[0] / x[1] - y[0] / y[1]).map(([m]) => m);
}

export function clock(secs: number): string {
  const s = Math.max(0, Math.ceil(secs));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
