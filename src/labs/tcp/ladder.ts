// Dónde va cada segmento en el diagrama de escalera: el cliente a la izquierda, el servidor a la derecha,
// el tiempo hacia abajo. Lo usan el dibujo y la animación.
import type { TSeg } from '../../engine/tcp';

export const W = 1000;
export const XC = 300;
export const XS = 700;
export const TOP = 118;
export const ROW = 58;
export const GAP = 34;
export const DROP = 28;

export function layout(segs: TSeg[]) {
  const y: number[] = [];
  let at = TOP;
  for (const s of segs) {
    if (s.gap) at += GAP;
    y.push(at);
    at += ROW;
  }
  return { y, h: Math.max(at + 16, 300) };
}
/** de dónde sale y adónde llega (o dónde se pierde) cada segmento */
export function ends(s: TSeg, y0: number) {
  const a = s.dir === 'cs' ? XC : XS,
    b = s.dir === 'cs' ? XS : XC;
  const k = s.lost ? (s.fw ? 0.86 : 0.58) : 1;
  return { x1: a, y1: y0, x2: a + (b - a) * k, y2: y0 + DROP * k };
}
