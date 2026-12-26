// La parte de radio de una Wi-Fi: señal, paredes, canales y velocidad. Unidades: metros, dBm y MHz.
export type Band = '2' | '5';
export interface P { x: number; y: number }
export type Mat = 'ladrillo' | 'hormigon' | 'cristal';
/** 20 unidades del plano son un metro */
export const PX = 20;
export const MAT: Record<Mat, { t: string; db: Record<Band, number> }> = {
  ladrillo: { t: 'ladrillo', db: { '2': 5, '5': 9 } },
  hormigon: { t: 'hormigón', db: { '2': 11, '5': 19 } },
  cristal: { t: 'cristal', db: { '2': 2, '5': 3 } },
};
export type Wall = [number, number, number, number, Mat];
export const FLOOR = { x: 30, y: 14, w: 1140, h: 480 };
export const WALLS: Wall[] = [
  // fachada
  [30, 14, 1170, 14, 'ladrillo'], [30, 494, 1170, 494, 'ladrillo'], [30, 14, 30, 494, 'ladrillo'], [1170, 14, 1170, 494, 'ladrillo'],
  // entre salas de arriba
  [430, 14, 430, 284, 'hormigon'], [690, 14, 690, 284, 'ladrillo'], [950, 14, 950, 284, 'hormigon'],
  // pasillo, con los huecos de las puertas
  [30, 284, 300, 284, 'ladrillo'], [350, 284, 540, 284, 'ladrillo'], [590, 284, 800, 284, 'ladrillo'], [850, 284, 1035, 284, 'ladrillo'], [1085, 284, 1170, 284, 'ladrillo'],
  [30, 354, 330, 354, 'cristal'], [400, 354, 690, 354, 'cristal'], [690, 354, 900, 354, 'ladrillo'], [950, 354, 1170, 354, 'ladrillo'],
  [690, 354, 690, 494, 'ladrillo'],
];
export interface Room { id: string; t: string; x: number; y: number; w: number; h: number }
export const ROOMS: Room[] = [
  { id: 'bib', t: 'Biblioteca', x: 30, y: 14, w: 400, h: 270 },
  { id: 'a1', t: 'Aula 1', x: 430, y: 14, w: 260, h: 270 },
  { id: 'a2', t: 'Aula 2', x: 690, y: 14, w: 260, h: 270 },
  { id: 'sec', t: 'Secretaría', x: 950, y: 14, w: 220, h: 270 },
  { id: 'pas', t: 'Pasillo', x: 30, y: 284, w: 1140, h: 70 },
  { id: 'ves', t: 'Vestíbulo', x: 30, y: 354, w: 660, h: 140 },
  { id: 'pro', t: 'Sala de profesores', x: 690, y: 354, w: 480, h: 140 },
];
export const roomOf = (p: P) => ROOMS.find((r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h) ?? null;

const side = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const cuts = (a: P, b: P, [x1, y1, x2, y2]: Wall) => side(a.x, a.y, b.x, b.y, x1, y1) * side(a.x, a.y, b.x, b.y, x2, y2) < 0 && side(x1, y1, x2, y2, a.x, a.y) * side(x1, y1, x2, y2, b.x, b.y) < 0;
export const wallsOf = (a: P, b: P) => WALLS.filter((w) => cuts(a, b, w));
/** cuánta señal se pierde entre dos puntos: la distancia y las paredes */
export function loss(a: P, b: P, band: Band): number {
  const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y) / PX);
  let db = (band === '2' ? 40 : 47) + 28 * Math.log10(d);
  for (const w of WALLS) if (cuts(a, b, w)) db += MAT[w[4]].db[band];
  return db;
}
export const GAIN = 3;
export const rssi = (tx: number, a: P, b: P, band: Band) => tx + GAIN - loss(a, b, band);
/** con qué señal se está bien (voz y vídeo), se va justo, y se pierde */
export const LV = { top: -57, good: -67, fair: -75, min: -82 };
export const qual = (r: number) => (r >= LV.top ? 'muy buena' : r >= LV.good ? 'buena' : r >= LV.fair ? 'justa' : r >= LV.min ? 'mala' : 'no llega');
export const level = (r: number) => (r >= LV.top ? 4 : r >= LV.good ? 3 : r >= LV.fair ? 2 : r >= LV.min ? 1 : 0);

export type Width = 20 | 40 | 80;
export const CH2 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
export const CH5 = [36, 40, 44, 48, 52, 56, 60, 64, 100, 104, 108, 112, 149, 153, 157, 161];
const BASE5 = [36, 52, 100, 149];
/** canales de 20 MHz que ocupa: en 5 GHz los bloques son fijos */
export function block5(ch: number, w: Width): number[] {
  const b = [...BASE5].reverse().find((x) => ch >= x) ?? 36;
  const i = (ch - b) / 4;
  const n = w / 20;
  const s = Math.floor(i / n) * n;
  return Array.from({ length: n }, (_, k) => b + (s + k) * 4);
}
/** trozo de aire que ocupa en 2,4 GHz, contado en números de canal */
export const span2 = (ch: number, w: Width): [number, number] => (w === 20 ? [ch - 2, ch + 2] : ch <= 7 ? [ch - 2, ch + 6] : [ch - 6, ch + 2]);
export interface Emit { ch: number; w: Width }
/** same: comparten turno. over: se pisan a medias y se estropean. no: ni se enteran */
export function meet(a: Emit, b: Emit, band: Band): 'same' | 'over' | 'no' {
  if (band === '5') {
    const x = block5(a.ch, a.w);
    return block5(b.ch, b.w).some((c) => x.includes(c)) ? 'same' : 'no';
  }
  if (a.ch === b.ch) return 'same';
  const [p, q] = span2(a.ch, a.w);
  const [r, s] = span2(b.ch, b.w);
  return p <= s && r <= q ? 'over' : 'no';
}
export const dfs = (ch: number) => ch >= 52 && ch <= 144;
/** Wi-Fi 6 con dos antenas: relación señal/ruido y Mbps en 20 MHz */
const MCS: [number, number][] = [[5, 17], [8, 34], [11, 52], [14, 69], [18, 103], [22, 138], [24, 155], [26, 172], [30, 207], [33, 229], [36, 258], [39, 287]];
export function phy(snr: number, w: Width): number {
  const m = [...MCS].reverse().find(([s]) => snr >= s);
  return m ? Math.round(m[1] * (w === 20 ? 1 : w === 40 ? 2 : 4.19)) : 0;
}
export const noise = (w: Width) => -92 + (w === 20 ? 0 : w === 40 ? 3 : 6);
export const mw = (d: number) => 10 ** (d / 10);
export const db = (m: number) => 10 * Math.log10(m);
