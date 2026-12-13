// Módulo 2 · Medios y cables: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, FONT, ACC, ACC_D, SHEET, LINE, DARK } from '../../kit/diagram';

const CU = '#c8742a';
const FIB = '#d6336c';
const W = { n: '#ec7a1c', v: '#2f9a4a', a: '#2f62c9', m: '#7a4a26', b: '#f7f3ea' };
const BITS = '10110010';

/** onda cuadrada de los bits */
const square = (x: number, y: number, w: number, c: string) => {
  let d = `M${x} ${y + (BITS[0] === '1' ? -16 : 16)}`;
  BITS.split('').forEach((b, i) => (d += `V${y + (b === '1' ? -16 : 16)}H${x + (i + 1) * w}`));
  return `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`;
};
const bitsRow = (x: number, y: number, w: number) => BITS.split('').map((b, i) => G.t(x + i * w + w / 2, y, b, { f: FONT.m, s: 13, w: 700, c: INK })).join('');
/** hilo de color (los blancos llevan una raya) */
const wire = (x: number, y: number, w: number, h: number, c: string, striped: boolean) =>
  striped
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${W.b}" stroke="#8d8572"/>` + `<rect x="${x + w * 0.32}" y="${y}" width="${w * 0.36}" height="${h}" fill="${c}"/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}" stroke="#8d8572"/>`;
const T568B: [string, boolean, string][] = [[W.n, true, 'bl-naranja'], [W.n, false, 'naranja'], [W.v, true, 'bl-verde'], [W.a, false, 'azul'], [W.a, true, 'bl-azul'], [W.v, false, 'verde'], [W.m, true, 'bl-marrón'], [W.m, false, 'marrón']];

const DG: Record<string, () => string> = {
  senal: () =>
    G.svg(300, 'Los mismos bits como voltaje, luz y onda de radio',
      bitsRow(150, 30, 40) +
      G.t(20, 82, 'COBRE', { a: 'start', f: FONT.d, s: 13, w: 800, c: CU }) + G.t(20, 98, 'voltaje', { a: 'start', s: 11.5, c: MUTE }) + square(150, 88, 40, CU) +
      G.t(20, 162, 'FIBRA', { a: 'start', f: FONT.d, s: 13, w: 800, c: FIB }) + G.t(20, 178, 'luz', { a: 'start', s: 11.5, c: MUTE }) +
      `<rect x="146" y="150" width="328" height="28" rx="14" fill="${DARK}"/>` +
      BITS.split('').map((b, i) => `<circle cx="${170 + i * 40}" cy="164" r="${b === '1' ? 8 : 3}" fill="${b === '1' ? '#fff6fa' : '#4d5464'}"${b === '1' ? ` stroke="${FIB}" stroke-width="3"` : ''}/>`).join('') +
      G.t(20, 242, 'RADIO', { a: 'start', f: FONT.d, s: 13, w: 800, c: ACC }) + G.t(20, 258, 'onda', { a: 'start', s: 11.5, c: MUTE }) +
      `<path d="${BITS.split('').map((b, i) => { const x = 150 + i * 40, a = b === '1' ? 18 : 7; return `${i ? 'L' : 'M'}${x} 246 Q${x + 10} ${246 - a} ${x + 20} 246 T${x + 40} 246`; }).join(' ')}" fill="none" stroke="${ACC}" stroke-width="2.6"/>` +
      G.hand(560, 120, ['el mismo', '10110010,', 'tres medios'], ACC_D)),
  categorias: () => {
    const rows: [string, string, string, string][] = [['Cat5e', '1 Gbps', '100 m', 'el más común en oficinas'], ['Cat6', '1 Gbps / 10 Gbps', '100 m / 55 m', 'el estándar actual'], ['Cat6A', '10 Gbps', '100 m', 'más grueso, para 10G'], ['STP', '10 Gbps', '100 m', 'apantallado, para ruido']];
    return G.svg(250, 'Categorías de cable de cobre',
      `<rect x="10" y="10" width="620" height="36" rx="8" fill="${DARK}"/>` +
      ['Categoría', 'Velocidad', 'Distancia', 'Para qué'].map((h, i) => G.t([30, 140, 300, 430][i], 33, h, { a: 'start', f: FONT.d, s: 13, w: 700, c: '#e9e4d6' })).join('') +
      rows.map((r, j) => `<rect x="10" y="${54 + j * 46}" width="620" height="40" rx="8" fill="${j % 2 ? SHEET : '#fbf7ee'}" stroke="${LINE}"/>` + r.map((c, i) => G.t([30, 140, 300, 430][i], 79 + j * 46, c, { a: 'start', f: i === 0 ? FONT.d : i < 3 ? FONT.m : FONT.b, s: i === 0 ? 15 : 12.5, w: i === 0 ? 800 : 400, c: i === 0 ? CU : INK })).join('')).join(''));
  },
};

export const CONCEPTS: ConceptSet = {
  sections: ['Bits y señales', 'Cobre', 'Fibra y radio', 'El enlace'],
  items: [
    {
      id: 'senal', sec: 0, t: 'Del bit a la señal', s: 'La capa física convierte unos y ceros en algo que viaja: voltaje, luz u ondas de radio.',
      cap: 'Los mismos 8 bits como voltaje en el cobre, pulsos de luz en la fibra y una onda en el aire.',
      b: `<p>Un ordenador solo sabe de <b>bits</b>: unos y ceros. Pero por un cable no puede viajar un «1». Lo que viaja es una <b>señal física</b> que representa ese 1.</p>
      <ul><li>En el <b>cobre</b>, cambios de <b>voltaje</b>: tensión alta o baja (en la realidad con codificaciones más listas, pero la idea es esa).</li><li>En la <b>fibra óptica</b>, <b>pulsos de luz</b>: encendido o apagado.</li><li>En el <b>aire</b>, una <b>onda de radio</b> a la que se le cambia la forma para cada grupo de bits.</li></ul>
      <p>Esta es la <b>capa 1, la capa física</b>. No sabe nada de direcciones ni de mensajes: solo de mandar bits de un extremo a otro lo más rápido y limpio posible.</p>`,
      k: ['La capa 1 mueve bits, no mensajes.', 'Cobre: voltaje. Fibra: luz. Wi-Fi: radio.', 'Si la señal llega mal, todo lo de encima falla.'],
      net: 'El cable que va de tu mesa a la roseta de la pared es cobre; entre los edificios del campus va fibra; en los pasillos, Wi-Fi.',
      err: 'Pensar que «el cable da igual». Un cable malo no avisa: la red simplemente va lenta o se corta de vez en cuando.',
      rel: ['par', 'fibra', 'wifi'], les: 0, dg: DG.senal,
    },
    {
      id: 'velocidad-bits', sec: 0, t: 'Velocidad: bits por segundo', s: 'Un enlace se mide en bits por segundo: 100 Mbps, 1 Gbps, 10 Gbps.',
      cap: 'Cuanto más rápido es el enlace, más bits caben en cada segundo.',
      b: `<p>La velocidad de un enlace dice cuántos bits por segundo puede mandar: <b>Mbps</b> (millones) o <b>Gbps</b> (miles de millones).</p>
      <ul><li><b>Fast Ethernet</b>: 100 Mbps.</li><li><b>Gigabit Ethernet</b>: 1 Gbps, lo normal hoy en un PC.</li><li><b>10 Gigabit</b>: entre switches y en servidores.</li></ul>
      <p>Ojo con las unidades: los programas de descarga cuentan en <b>bytes</b> (MB/s), y un byte son 8 bits. Un enlace de 1 Gbps descarga, como mucho, unos 120 MB/s.</p>
      <p>La velocidad depende de <b>los dos extremos y del cable</b>: el enlace va a la velocidad del más lento de los tres.</p>`,
      k: ['Mbps y Gbps son bits por segundo.', '1 byte = 8 bits: 1 Gbps son unos 120 MB/s.', 'Manda el más lento: tarjeta, cable o switch.'],
      net: 'Si una tarjeta Gigabit está conectada a un switch antiguo de 100 Mbps, el enlace va a 100 Mbps.',
      err: 'Comprar un cable «de 10 Gbps» para un PC con tarjeta de 1 Gbps esperando que vaya más rápido.',
      rel: ['senal', 'categorias', 'duplex'], les: 5, dg: DG.categorias,
    },
  ],
};
