// Diseño del laboratorio a gusto de cada uno: tamaños, posición de los paneles y tamaño del texto.
// Se guarda en este navegador, por separado para pantallas anchas y estrechas (cada una tiene su rejilla).

const KEY = 'capa8:lab-layout';

export interface WideLay {
  /** ancho del panel lateral, en px (0: el de siempre) */
  side: number;
  /** parte del panel lateral para la consola «Pruébalo tú», de 0.2 a 0.8 */
  con: number;
  /** panel lateral a la izquierda */
  left: boolean;
  /** consola encima de la guía */
  conTop: boolean;
  /** barra de lecciones, retos o escenarios abajo */
  car: boolean;
  /** tamaño del texto de los paneles */
  zoom: number;
}
export interface NarrowLay {
  /** el laboratorio antes que la guía */
  labFirst: boolean;
  zoom: number;
}
export interface Lay {
  v: 1;
  w: WideLay;
  n: NarrowLay;
}

export const SIDE_MIN = 300;
export const SIDE_MAX = 820;
export const CON_MIN = 0.2;
export const CON_MAX = 0.8;
export const ZOOMS = [0.9, 1, 1.15, 1.3] as const;
const DEF: Lay = { v: 1, w: { side: 0, con: 0.51, left: false, conTop: false, car: true, zoom: 1 }, n: { labFirst: false, zoom: 1 } };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const bool = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d);
const zoomOk = (x: unknown) => (ZOOMS.includes(x as (typeof ZOOMS)[number]) ? (x as number) : 1);

/** lee lo guardado, quedándose solo con valores válidos */
function read(): Lay {
  const out: Lay = structuredClone(DEF);
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return out;
    const s = JSON.parse(raw);
    if (s?.v !== 1) return out;
    const w = s.w ?? {};
    const n = s.n ?? {};
    const side = num(w.side, 0);
    out.w = {
      side: side ? clamp(Math.round(side), SIDE_MIN, SIDE_MAX) : 0,
      con: clamp(num(w.con, DEF.w.con), CON_MIN, CON_MAX),
      left: bool(w.left, false),
      conTop: bool(w.conTop, false),
      car: bool(w.car, true),
      zoom: zoomOk(w.zoom),
    };
    out.n = { labFirst: bool(n.labFirst, false), zoom: zoomOk(n.zoom) };
  } catch {
    /* lo guardado no vale: el diseño de siempre */
  }
  return out;
}

export const LAY = $state(read());

let timer: ReturnType<typeof setTimeout> | undefined;
/** guarda (un poco después, para no escribir en cada píxel de un arrastre) */
export function saveLay() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify($state.snapshot(LAY)));
    } catch {
      /* sin almacenamiento (modo privado lleno…): vale para esta visita */
    }
  }, 250);
}
export function setSide(px: number) {
  LAY.w.side = clamp(Math.round(px), SIDE_MIN, SIDE_MAX);
  saveLay();
}
export function setCon(f: number) {
  LAY.w.con = clamp(f, CON_MIN, CON_MAX);
  saveLay();
}
/** vuelve al diseño de siempre: el de la pantalla de ahora (ancha o estrecha) */
export function resetLay(narrow: boolean) {
  if (narrow) LAY.n = structuredClone(DEF.n);
  else LAY.w = structuredClone(DEF.w);
  saveLay();
}
export const isDefault = (narrow: boolean) => JSON.stringify(narrow ? LAY.n : LAY.w) === JSON.stringify(narrow ? DEF.n : DEF.w);

/** ¿pantalla estrecha? (el mismo corte que la rejilla: 60rem) */
export const SCREEN = $state({ narrow: false });
if (typeof matchMedia !== 'undefined') {
  const mq = matchMedia('(width < 60rem)');
  SCREEN.narrow = mq.matches;
  mq.addEventListener('change', (e) => (SCREEN.narrow = e.matches));
}
