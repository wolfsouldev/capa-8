// Contrato entre el corredor del reto y LabShell. LabShell lo recibe por contexto: así los
// laboratorios de los 30 módulos sirven tal cual, sin pasarles nada nuevo.
export type Check = [string, boolean];
export interface ExamHost {
  /** id del reto que toca */
  challenge: string;
  /** estado guardado si el estudiante ya pasó por aquí (solo dura lo que dura el intento) */
  state(): unknown;
  save(s: unknown): void;
  /** pistas ya abiertas; null si el reto es sin pistas */
  hints: number | null;
  /** el estudiante abrió otra: cuántas lleva */
  onhint(n: number): void;
  /** el laboratorio está cargado y se puede corregir cuando haga falta */
  ready(grade: () => Check[]): void;
}
export const EXAM = Symbol('capa8-reto');
