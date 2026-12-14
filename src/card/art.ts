// Dibujos de la credencial como trazados SVG: el QR del reverso y el código de barras.
import { encode } from 'uqr';

/** QR como un único path (módulos negros unidos por filas), en coordenadas de módulo */
export function qrPath(text: string): { size: number; d: string } {
  const { data, size } = encode(text, { ecc: 'M', border: 0 });
  let d = '';
  data.forEach((row, y) => {
    for (let x = 0; x < size; ) {
      if (!row[x]) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < size && row[x + w]) w++;
      d += `M${x} ${y}h${w}v1h-${w}z`;
      x += w;
    }
  });
  return { size, d };
}

/** código de barras decorativo, siempre el mismo para la misma semilla */
export function barcode(seed: string, n = 44): { w: number; d: string } {
  let h = 2166136261;
  for (const c of seed || 'capa8') h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let x = 0;
  let d = '';
  for (let i = 0; i < n; i++) {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
    const w = 1 + ((h >>> 0) % 3);
    if (i % 2 === 0) d += `M${x} 0h${w}v1h-${w}z`;
    x += w;
  }
  return { w: x, d };
}
