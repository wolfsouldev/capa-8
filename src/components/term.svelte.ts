// Gustos de la terminal (letra, tema) y el historial de cada equipo: los comparten todas las del curso.
export const TP = $state({ fs: 14, th: 'noche' as 'noche' | 'papel' });
const KEY = 'capa8-terminal';
export const FS = [12, 13, 14, 15, 16, 18, 20];
let read = false;
export function loadPrefs() {
  if (read) return;
  read = true;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (FS.includes(s.fs)) TP.fs = s.fs;
    if (s.th === 'papel' || s.th === 'noche') TP.th = s.th;
  } catch {}
}
export function savePrefs() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ fs: TP.fs, th: TP.th }));
  } catch {}
}
/** al cambiar de equipo y volver, sigue ahí lo que habías escrito */
const HIST = new Map<string, string[]>();
export function histOf(id: string): string[] {
  if (!HIST.has(id)) HIST.set(id, []);
  return HIST.get(id)!;
}
