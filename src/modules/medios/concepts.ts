// Módulo 2 · Medios y cables: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, OK, BAD, WARN, ACC, ACC_S, ACC_T, ACC_D, LAYER, SHEET, LINE, DARK } from '../../kit/diagram';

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
  par: () =>
    G.svg(270, 'Cable UTP: cuatro pares trenzados dentro de una funda',
      `<circle cx="140" cy="135" r="98" fill="#e9e4d6" stroke="${LINE}" stroke-width="3"/>` +
      [[W.a, 100, 95], [W.n, 180, 95], [W.v, 100, 175], [W.m, 180, 175]].map(([c, x, y]) => `<circle cx="${+x - 14}" cy="${y}" r="15" fill="${c}"/><circle cx="${+x + 14}" cy="${y}" r="15" fill="${W.b}" stroke="${c}" stroke-width="5"/>`).join('') +
      G.t(140, 252, 'corte del cable: 4 pares', { s: 12, c: MUTE }) +
      `<path d="M300 110 ${[0, 1, 2, 3, 4, 5].map((i) => `C${330 + i * 50} 70, ${330 + i * 50} 150, ${355 + i * 50} 110`).join(' ')}" fill="none" stroke="${W.n}" stroke-width="7"/>` +
      `<path d="M300 110 ${[0, 1, 2, 3, 4, 5].map((i) => `C${330 + i * 50} 150, ${330 + i * 50} 70, ${355 + i * 50} 110`).join(' ')}" fill="none" stroke="${W.b}" stroke-width="7"/>` +
      `<path d="M300 110 ${[0, 1, 2, 3, 4, 5].map((i) => `C${330 + i * 50} 150, ${330 + i * 50} 70, ${355 + i * 50} 110`).join(' ')}" fill="none" stroke="${W.n}" stroke-width="2.5" stroke-dasharray="4 6"/>` +
      G.t(460, 175, 'un par trenzado', { f: FONT.d, s: 14, w: 700, c: INK }) +
      G.t(460, 196, ['el ruido entra igual en los dos hilos', 'y al restarlos se anula'], { s: 12, c: SOFT })),
  categorias: () => {
    const rows: [string, string, string, string][] = [['Cat5e', '1 Gbps', '100 m', 'el más común en oficinas'], ['Cat6', '1 Gbps / 10 Gbps', '100 m / 55 m', 'el estándar actual'], ['Cat6A', '10 Gbps', '100 m', 'más grueso, para 10G'], ['STP', '10 Gbps', '100 m', 'apantallado, para ruido']];
    return G.svg(250, 'Categorías de cable de cobre',
      `<rect x="10" y="10" width="620" height="36" rx="8" fill="${DARK}"/>` +
      ['Categoría', 'Velocidad', 'Distancia', 'Para qué'].map((h, i) => G.t([30, 140, 300, 430][i], 33, h, { a: 'start', f: FONT.d, s: 13, w: 700, c: '#e9e4d6' })).join('') +
      rows.map((r, j) => `<rect x="10" y="${54 + j * 46}" width="620" height="40" rx="8" fill="${j % 2 ? SHEET : '#fbf7ee'}" stroke="${LINE}"/>` + r.map((c, i) => G.t([30, 140, 300, 430][i], 79 + j * 46, c, { a: 'start', f: i === 0 ? FONT.d : i < 3 ? FONT.m : FONT.b, s: i === 0 ? 15 : 12.5, w: i === 0 ? 800 : 400, c: i === 0 ? CU : INK })).join('')).join(''));
  },
  rj45: () =>
    G.svg(290, 'Orden de colores T568B en un conector RJ45',
      `<path d="M150 30h340v150l-30 40H180l-30-40z" fill="#dfe7ee" stroke="#9aa9b5" stroke-width="3"/>` +
      T568B.map(([c, s], i) => wire(178 + i * 38, 42, 26, 150, c, s)).join('') +
      T568B.map((_, i) => G.t(191 + i * 38, 238, String(i + 1), { f: FONT.m, s: 14, w: 700, c: INK })).join('') +
      T568B.map(([, , n], i) => G.t(191 + i * 38, 256, n, { s: 9, c: MUTE })).join('') +
      G.w([[191, 274], [229, 274]], W.n, { sw: 3 }) + G.w([[267, 278], [381, 278]], W.v, { sw: 3 }) + G.w([[305, 274], [343, 274]], W.a, { sw: 3 }) + G.w([[419, 274], [457, 274]], W.m, { sw: 3 }) +
      G.hand(560, 90, ['T568B', 'pin 1 a', 'la izquierda'], ACC_D) + G.hand(560, 200, ['3 y 6 son', 'el mismo par'], LAYER[3])),
  atenuacion: () =>
    G.svg(260, 'La señal se debilita con la distancia',
      `<path d="M40 210H610M40 210V30" stroke="${INK}" stroke-width="2" fill="none"/>` + G.t(610, 232, 'metros', { s: 12, c: MUTE, a: 'end' }) + G.t(36, 24, 'fuerza de la señal', { s: 12, c: MUTE, a: 'start' }) +
      `<path d="${Array.from({ length: 56 }, (_, i) => { const x = 50 + i * 10, a = 80 * Math.exp(-i / 22); return `${i ? 'L' : 'M'}${x} ${120 + (i % 2 ? a : -a)}`; }).join('')}" fill="none" stroke="${CU}" stroke-width="2.4"/>` +
      `<rect x="40" y="105" width="570" height="30" fill="${BAD}" opacity=".08"/>` + G.t(600, 126, 'umbral: por debajo, la tarjeta no distingue 1 de 0', { s: 11.5, c: BAD, a: 'end' }) +
      `<path d="M410 40V210" stroke="${BAD}" stroke-width="2" stroke-dasharray="5 4"/>` + G.t(410, 228, '100 m', { f: FONT.m, s: 12, w: 700, c: BAD }) +
      G.hand(200, 60, 'aquí se lee bien', OK) + G.hand(510, 70, 'demasiado débil', BAD)),
  ruido: () =>
    G.svg(270, 'El ruido de un motor se mete en un cable sin apantallar',
      `<circle cx="90" cy="120" r="46" fill="#fbf0d8" stroke="${WARN}" stroke-width="3"/>` + `<circle cx="90" cy="120" r="16" fill="none" stroke="${INK}" stroke-width="2.5"/>` + G.t(90, 190, 'motor', { f: FONT.d, s: 14, w: 700, c: INK }) +
      [0, 1, 2].map((i) => `<path d="M${145 + i * 18} ${88 - i * 6}a${40 + i * 12} ${40 + i * 12} 0 0 1 0 ${64 + i * 12}" fill="none" stroke="${WARN}" stroke-width="2.4" stroke-dasharray="4 4"/>`).join('') +
      G.t(330, 50, 'UTP', { f: FONT.d, s: 14, w: 800, c: CU, a: 'start' }) + square(250, 90, 22, CU) +
      `<path d="M250 98 l8 -12 l6 18 l6 -16 l6 10" fill="none" stroke="${BAD}" stroke-width="2"/>` + G.bad(450, 90, 11) + G.t(470, 94, 'bits cambiados', { a: 'start', s: 12.5, c: BAD, w: 700 }) +
      G.t(330, 168, 'STP', { f: FONT.d, s: 14, w: 800, c: ACC, a: 'start' }) + `<rect x="244" y="182" width="190" height="52" rx="10" fill="none" stroke="${MUTE}" stroke-width="3" stroke-dasharray="2 3"/>` + square(252, 208, 22, CU) +
      G.ok(450, 208, 11) + G.t(470, 212, 'la malla para el ruido', { a: 'start', s: 12.5, c: OK, w: 700 })),
  fibra: () =>
    G.svg(290, 'Fibra multimodo y monomodo',
      G.t(20, 32, 'MULTIMODO', { a: 'start', f: FONT.d, s: 14, w: 800, c: FIB }) + G.t(20, 50, 'núcleo de 50 µm, luz que rebota', { a: 'start', s: 12, c: MUTE }) +
      `<rect x="20" y="62" width="600" height="70" rx="35" fill="#f3e8ee" stroke="${LINE}"/><rect x="20" y="80" width="600" height="34" fill="#ffe1ec"/>` +
      `<path d="M30 97 L90 82 L150 112 L210 82 L270 112 L330 82 L390 112 L450 82 L510 112 L570 82 L610 97" fill="none" stroke="${FIB}" stroke-width="2.4"/>` +
      `<path d="M30 97 L120 112 L210 82 L300 112 L390 82 L480 112 L570 82 L610 92" fill="none" stroke="${FIB}" stroke-width="1.6" opacity=".55"/>` +
      G.t(20, 170, 'MONOMODO', { a: 'start', f: FONT.d, s: 14, w: 800, c: LAYER[4] }) + G.t(20, 188, 'núcleo de 9 µm, un solo camino', { a: 'start', s: 12, c: MUTE }) +
      `<rect x="20" y="200" width="600" height="70" rx="35" fill="#e8eef8" stroke="${LINE}"/><rect x="20" y="231" width="600" height="8" fill="#cddbf5"/>` +
      G.w([[30, 235], [610, 235]], LAYER[4], { sw: 3 }) +
      G.t(320, 150, 'hasta 300 a 550 m', { s: 12, c: FIB, w: 700 }) + G.t(320, 286, 'decenas de kilómetros', { s: 12, c: LAYER[4], w: 700 })),
  sfp: () =>
    G.svg(230, 'Un módulo SFP en el switch y su fibra',
      G.sw(40, 70, 330, 'SWITCH', 80) + [0, 1, 2, 3, 4, 5].map((i) => G.port(80 + i * 34, 110, i + 1)).join('') +
      `<rect x="300" y="98" width="46" height="26" rx="3" fill="#13161c" stroke="#69707c"/>` + `<rect x="320" y="100" width="120" height="22" rx="4" fill="#c9ced6" stroke="${INK}"/>` + `<rect x="440" y="104" width="24" height="14" rx="2" fill="${ACC}"/>` +
      G.w([[464, 107], [600, 90]], FIB, { sw: 3 }) + G.w([[464, 115], [600, 132]], FIB, { sw: 3 }) +
      G.t(380, 160, 'módulo SFP', { f: FONT.d, s: 13.5, w: 700, c: INK }) + G.t(380, 178, ['se enchufa en el hueco', 'y convierte luz en señal'], { s: 11.5, c: MUTE }) +
      G.t(560, 70, 'TX', { f: FONT.m, s: 12, c: FIB, w: 700 }) + G.t(560, 156, 'RX', { f: FONT.m, s: 12, c: FIB, w: 700 }) +
      G.hand(520, 200, 'una fibra para cada sentido', ACC_D)),
  wifi: () =>
    G.svg(280, 'Alcance de 2,4 GHz y 5 GHz con paredes',
      `<circle cx="120" cy="150" r="118" fill="${ACC_T}" stroke="${ACC_S}" stroke-dasharray="6 5"/>` + `<circle cx="120" cy="150" r="70" fill="#dfe8fb" stroke="${ACC}" stroke-dasharray="6 5"/>` +
      `<rect x="104" y="146" width="32" height="12" rx="5" fill="${SHEET}" stroke="${INK}" stroke-width="2"/><path d="M120 146v-10M110 132a14 14 0 0 1 20 0" fill="none" stroke="${INK}" stroke-width="2"/>` +
      G.t(120, 60, '2,4 GHz', { f: FONT.d, s: 13, w: 800, c: ACC_D }) + G.t(120, 104, '5 GHz', { f: FONT.d, s: 13, w: 800, c: ACC }) +
      `<rect x="300" y="20" width="10" height="240" fill="${LINE}"/><rect x="400" y="20" width="10" height="240" fill="${LINE}"/>` + G.t(355, 275, 'paredes', { s: 11.5, c: MUTE }) +
      G.w([[160, 140], [600, 140]], ACC_D, { sw: 5 }) + `<path d="M160 160 L330 160" stroke="${ACC}" stroke-width="5"/>` + `<path d="M330 160 L380 160" stroke="${ACC}" stroke-width="5" stroke-dasharray="3 5"/>` +
      G.t(470, 130, '2,4 GHz atraviesa mejor', { s: 12, c: ACC_D, w: 700 }) + G.t(470, 184, '5 GHz: más rápido, más corto', { s: 12, c: ACC, w: 700 })),
  duplex: () =>
    G.svg(250, 'Half dúplex y full dúplex',
      G.title(160, 28, 'HALF DÚPLEX') + G.t(160, 46, 'por turnos, como un walkie', { s: 12, c: MUTE }) +
      G.mini(60, 120, LAYER[3]) + G.mini(260, 120, LAYER[3]) + G.w([[90, 110], [228, 110]], ACC, { sw: 3, m: true }) + G.w([[228, 134], [90, 134]], LINE, { sw: 3, d: '4 5' }) + G.t(160, 168, 'si hablan a la vez: colisión', { s: 12, c: BAD, w: 700 }) +
      `<path d="M320 20v210" stroke="${LINE}" stroke-dasharray="4 5"/>` +
      G.title(480, 28, 'FULL DÚPLEX') + G.t(480, 46, 'los dos a la vez, como un teléfono', { s: 12, c: MUTE }) +
      G.mini(380, 120, LAYER[3]) + G.mini(580, 120, LAYER[3]) + G.w([[410, 110], [548, 110]], ACC, { sw: 3, m: true }) + G.w([[548, 134], [410, 134]], OK, { sw: 3, m: true }) + G.t(480, 168, 'un par para cada sentido', { s: 12, c: OK, w: 700 }) +
      G.hand(320, 225, 'hoy todo debería ir en full', ACC_D)),
  autoneg: () =>
    G.svg(250, 'Autonegociación entre la tarjeta y el switch',
      G.dev(110, 70, 'pc', 'Tarjeta', 'auto') + G.dev(530, 70, 'sw', 'Switch', 'auto') +
      G.w([[180, 96], [460, 110]], ACC, { sw: 2, m: true }) + G.t(320, 92, '«puedo 10, 100 y 1000, full»', { s: 12.5, c: ACC_D, w: 700 }) +
      G.w([[460, 126], [180, 140]], ACC, { sw: 2, m: true }) + G.t(320, 150, '«yo también»', { s: 12.5, c: ACC_D, w: 700 }) +
      `<rect x="200" y="176" width="240" height="36" rx="18" fill="${'#e3f3ea'}" stroke="${OK}"/>` + G.t(320, 199, 'acuerdo: 1000 Mbps full', { f: FONT.m, s: 13, c: '#1d6b47', w: 700 }) +
      G.t(320, 240, 'si un lado se fija a mano, el otro adivina mal el dúplex', { s: 12, c: BAD, w: 700 })),
  poe: () =>
    G.svg(240, 'PoE: datos y corriente por el mismo cable',
      G.sw(30, 90, 190, 'SWITCH POE', 56) + [0, 1, 2, 3].map((i) => G.port(60 + i * 36, 112, i + 1)).join('') +
      G.w([[96, 122], [96, 190], [430, 190]], CU, { sw: 5 }) + G.w([[60, 122], [60, 70], [430, 70]], CU, { sw: 5 }) +
      `<path d="M240 60l-10 14h10l-6 14" fill="none" stroke="${WARN}" stroke-width="3" stroke-linejoin="round"/>` + `<path d="M240 180l-10 14h10l-6 14" fill="none" stroke="${WARN}" stroke-width="3" stroke-linejoin="round"/>` +
      G.dev(500, 70, 'cloud', 'Punto de acceso', 'sin enchufe') + G.dev(500, 190, 'pc', 'Cámara IP', 'sin enchufe') +
      G.hand(300, 134, 'datos + 48 V', WARN)),
  elegir: () => {
    const q = (x: number, y: number, t: string) => `<rect x="${x - 100}" y="${y - 20}" width="200" height="40" rx="20" fill="${SHEET}" stroke="${INK}" stroke-width="1.6"/>` + G.t(x, y + 5, t, { s: 12.5, w: 700, c: INK });
    const a = (x: number, y: number, t: string, c: string) => `<rect x="${x - 68}" y="${y - 17}" width="136" height="34" rx="8" fill="${c}"/>` + G.t(x, y + 5, t, { s: 12.5, w: 700, c: '#fff' });
    return G.svg(300, 'Cómo elegir el medio',
      q(320, 30, '¿el equipo tiene cable?') + G.w([[250, 50], [120, 92]], MUTE, { sw: 2, m: true }) + G.t(170, 64, 'no', { s: 12, c: MUTE }) + a(110, 110, 'Wi-Fi', ACC) +
      G.w([[390, 50], [430, 92]], MUTE, { sw: 2, m: true }) + G.t(430, 64, 'sí', { s: 12, c: MUTE }) +
      q(430, 112, '¿más de 100 m o fuera?') + G.w([[520, 132], [560, 172]], MUTE, { sw: 2, m: true }) + G.t(560, 146, 'sí', { s: 12, c: MUTE }) + a(560, 190, 'fibra', FIB) +
      G.w([[360, 132], [300, 172]], MUTE, { sw: 2, m: true }) + G.t(316, 146, 'no', { s: 12, c: MUTE }) +
      q(300, 192, '¿mucho ruido eléctrico?') + G.w([[230, 212], [170, 252]], MUTE, { sw: 2, m: true }) + G.t(186, 226, 'sí', { s: 12, c: MUTE }) + a(160, 270, 'STP o fibra', LAYER[4]) +
      G.w([[370, 212], [430, 252]], MUTE, { sw: 2, m: true }) + G.t(416, 226, 'no', { s: 12, c: MUTE }) + a(440, 270, 'UTP Cat6', CU));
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
    {
      id: 'par', sec: 1, t: 'El par trenzado', s: 'Ocho hilos de cobre en cuatro pares trenzados: el trenzado es lo que protege la señal.',
      cap: 'Por dentro, un cable UTP lleva cuatro pares de hilos enrollados entre sí.',
      b: `<p>El cable de red de toda la vida se llama <b>UTP</b> (par trenzado sin apantallar). Dentro hay <b>8 hilos</b> de cobre agrupados en <b>4 pares</b>: naranja, verde, azul y marrón, cada uno con su compañero blanco.</p>
      <p>¿Por qué trenzados? Cada par lleva la señal en un hilo y la misma señal invertida en el otro. Cuando el ruido de fuera entra, entra <b>igual en los dos</b>. El receptor resta uno del otro y el ruido se cancela. El trenzado hace que los dos hilos estén siempre igual de expuestos.</p>
      <p>Por eso <b>no se destrenza</b> el cable más de lo necesario al ponerle el conector.</p>`,
      k: ['8 hilos en 4 pares de colores.', 'El trenzado cancela el ruido.', 'No destrences más de 1 cm al crimpar.'],
      err: 'Pelar el cable de más y dejar 5 cm destrenzados dentro del conector: aparecen errores a 1 Gbps.',
      rel: ['rj45', 'ruido', 'categorias'], les: 4, dg: DG.par,
    },
    {
      id: 'categorias', sec: 1, t: 'Categorías: Cat5e, Cat6, Cat6A', s: 'La categoría dice cuánta frecuencia aguanta el cable, y con ello la velocidad.',
      cap: 'Todas las categorías llegan a 100 m; lo que cambia es la velocidad que aguantan.',
      b: `<p>Los cables de cobre se venden por <b>categorías</b>. Cuanto más alta, más frecuencia aguanta el cable y más rápido puede ir:</p>
      <ul><li><b>Cat5e</b>: 1 Gbps hasta 100 m. Sigue en muchísimos edificios.</li><li><b>Cat6</b>: 1 Gbps hasta 100 m, y 10 Gbps si el tramo es corto (unos 55 m).</li><li><b>Cat6A</b>: 10 Gbps hasta 100 m. Más grueso y rígido.</li></ul>
      <p>La categoría viene impresa en la funda del cable. En una instalación nueva lo normal es <b>Cat6 o Cat6A</b>.</p>`,
      k: ['Todas: 100 m como máximo.', 'Cat5e y Cat6: 1 Gbps. Cat6A: 10 Gbps.', 'La categoría está escrita en la funda.'],
      net: 'Mira la funda de un latiguillo del laboratorio: verás algo como «CAT.6 U/UTP 4PR 24AWG».',
      rel: ['par', 'cien', 'velocidad-bits'], les: 1, dg: DG.categorias,
    },
    {
      id: 'rj45', sec: 1, t: 'El conector RJ45 y la norma T568B', s: 'Ocho pines y un orden de colores fijo. Si los dos extremos siguen la misma norma, el cable es directo.',
      cap: 'T568B: blanco-naranja, naranja, blanco-verde, azul, blanco-azul, verde, blanco-marrón, marrón.',
      b: `<p>El conector del cable de red es el <b>RJ45</b>: 8 pines. Con la pestaña hacia abajo y los contactos mirando hacia ti, el <b>pin 1</b> queda a la izquierda.</p>
      <p>Hay dos normas para el orden de colores, <b>T568A</b> y <b>T568B</b>. Casi todo el mundo usa la B:</p>
      <ol><li>blanco-naranja</li><li>naranja</li><li>blanco-verde</li><li>azul</li><li>blanco-azul</li><li>verde</li><li>blanco-marrón</li><li>marrón</li></ol>
      <p>Fíjate en que el par verde va en los pines <b>3 y 6</b>, separado. Así lo pide el estándar: los pares son 1-2, 3-6, 4-5 y 7-8.</p>
      <p>Con la misma norma en los dos extremos el cable es <b>directo</b>. Con A en un lado y B en el otro es <b>cruzado</b>, que antes se usaba para unir dos PC. Hoy las tarjetas tienen <b>Auto-MDIX</b> y se apañan con cualquiera.</p>`,
      k: ['RJ45: 8 pines; pin 1 a la izquierda con la pestaña abajo.', 'T568B en los dos extremos = cable directo.', 'Pares: 1-2, 3-6, 4-5 y 7-8.'],
      err: 'Poner los colores en orden «bonito» (verde, verde, azul, azul…). El tester da continuidad, pero los pares quedan partidos y el cable falla a 1 Gbps.',
      rel: ['par', 'tester', 'duplex'], les: 4, dg: DG.rj45,
    },
    {
      id: 'tester', sec: 1, t: 'El tester de cables', s: 'Comprueba pin a pin que cada hilo llega a su sitio en el otro extremo.',
      cap: 'Si el cable está bien, en el remoto se encienden los LED del 1 al 8 en el mismo orden.',
      b: `<p>Un <b>tester</b> tiene dos partes: la principal y el remoto. Se pone una en cada extremo del cable y la principal manda señal por cada pin, uno a uno.</p>
      <ul><li><b>Cable directo bien hecho</b>: se encienden 1, 2, 3… 8 en los dos lados a la vez.</li><li><b>Hilo abierto</b>: un LED no se enciende en el remoto.</li><li><b>Hilos cruzados</b>: el orden no coincide.</li></ul>
      <p>Un tester barato solo mira la continuidad. No detecta los <b>pares partidos</b>: si pones los colores en el mismo orden mal en los dos extremos, da OK y el cable falla. Los certificadores profesionales sí lo detectan.</p>`,
      k: ['Prueba continuidad pin a pin.', 'Un LED apagado: hilo abierto.', 'Un tester simple no ve los pares partidos.'],
      rel: ['rj45', 'par'], les: 4, dg: DG.rj45,
    },
    {
      id: 'cien', sec: 1, t: 'Los 100 metros y la atenuación', s: 'La señal eléctrica se debilita con la distancia. Por eso el cobre tiene un límite de 100 m.',
      cap: 'A partir de cierto punto la señal es tan débil que el receptor ya no distingue un 1 de un 0.',
      b: `<p>Cuanto más largo es el cable, más se <b>atenúa</b> la señal: el cobre tiene resistencia y parte de la energía se pierde por el camino.</p>
      <p>Ethernet sobre cobre está diseñado para un máximo de <b>100 metros</b> por tramo (90 m de cable fijo en la pared más 10 m de latiguillos).</p>
      <p>¿Qué pasa si te pasas? Un poco más allá, el enlace puede subir pero con errores, o negociar una velocidad menor. Mucho más allá, sencillamente no hay enlace.</p>
      <p>Para distancias mayores: poner un <b>switch en medio</b> (cada tramo vuelve a empezar con la señal limpia) o pasar a <b>fibra</b>.</p>`,
      k: ['Cobre: 100 m por tramo como máximo.', 'Pasarse provoca errores o ningún enlace.', 'Más distancia: switch en medio o fibra.'],
      net: 'En un edificio grande hay un armario de comunicaciones por planta precisamente para que ningún puesto quede a más de 90 m.',
      err: 'Tirar un cable de 150 m «porque funciona». Funciona hasta que hace calor o alguien enciende un motor, y entonces se corta.',
      rel: ['categorias', 'fibra', 'elegir'], les: 1, dg: DG.atenuacion,
    },
    {
      id: 'ruido', sec: 1, t: 'Ruido eléctrico y apantallado', s: 'Motores, fluorescentes y cables de fuerza inducen ruido en el cobre. El apantallado lo frena.',
      cap: 'Junto a un motor el UTP recibe ruido y cambian bits. Con malla metálica (STP) el ruido no entra.',
      b: `<p>Cualquier cosa que mueva mucha corriente crea un <b>campo electromagnético</b>: motores, transformadores, cables de fuerza, fluorescentes viejos. Ese campo induce corrientes en los hilos de cobre cercanos. Es la <b>interferencia electromagnética (EMI)</b>.</p>
      <p>El trenzado ayuda, pero cerca de máquinas no basta. Las opciones:</p>
      <ul><li><b>Cable apantallado (STP, FTP, S/FTP)</b>: una lámina o malla metálica alrededor de los pares, conectada a tierra.</li><li><b>Fibra óptica</b>: es luz, el ruido eléctrico no la afecta.</li><li>Y siempre: no pasar el cable de red pegado a los cables de fuerza.</li></ul>
      <p>El síntoma típico es una red que «va a ratos»: errores <b>CRC</b> en el puerto del switch que suben cuando arranca la maquinaria.</p>`,
      k: ['EMI: ruido de motores y cables de fuerza.', 'STP o fibra en entornos ruidosos.', 'Síntoma: errores CRC que van y vienen.'],
      err: 'Pasar el cable de red por la misma bandeja que la línea trifásica del taller.',
      rel: ['par', 'fibra', 'elegir'], les: 2, dg: DG.ruido,
    },
    {
      id: 'fibra', sec: 2, t: 'Fibra óptica: multimodo y monomodo', s: 'Luz por un hilo de vidrio. Multimodo para distancias de campus, monomodo para kilómetros.',
      cap: 'En la multimodo la luz rebota por un núcleo ancho; en la monomodo va recta por uno finísimo.',
      b: `<p>La <b>fibra óptica</b> es un hilo de vidrio más fino que un pelo por el que viaja <b>luz</b>. Ventajas: llega muchísimo más lejos que el cobre, no le afecta el ruido eléctrico y no conduce electricidad entre edificios.</p>
      <ul><li><b>Multimodo (MM, OM3/OM4)</b>: núcleo de 50 µm. La luz entra por varios caminos y rebota. Ópticas baratas. 10 Gbps hasta unos 300 m. Funda normalmente turquesa o naranja.</li><li><b>Monomodo (SM, OS2)</b>: núcleo de 9 µm. Un solo camino. Decenas de kilómetros. Funda amarilla.</li></ul>
      <p>Casi siempre van <b>en pareja</b>: una fibra para transmitir (TX) y otra para recibir (RX).</p>`,
      k: ['Fibra: luz, largas distancias, inmune al ruido.', 'MM: hasta cientos de metros. SM: kilómetros.', 'Una fibra para cada sentido.'],
      net: 'Los edificios de un campus se unen con fibra hasta el switch núcleo. Así un rayo en un edificio no viaja por el cable al resto.',
      err: 'Mezclar una óptica monomodo con fibra multimodo (o al revés). El enlace no sube o sube con errores.',
      rel: ['sfp', 'cien', 'elegir'], les: 1, dg: DG.fibra,
    },
    {
      id: 'sfp', sec: 2, t: 'Módulos SFP', s: 'El hueco del switch donde se enchufa la óptica: así eliges fibra MM, SM o incluso cobre.',
      cap: 'El SFP convierte la luz de la fibra en señal eléctrica para el switch.',
      b: `<p>Los switches no traen la óptica soldada: tienen <b>huecos SFP</b> (o SFP+ para 10 Gbps). En cada hueco enchufas un <b>módulo</b> según lo que necesites:</p>
      <ul><li><b>SX</b>: multimodo, distancias cortas.</li><li><b>LX / LR</b>: monomodo, kilómetros.</li><li>Incluso módulos de <b>cobre</b> RJ45.</li></ul>
      <p>El módulo tiene dos agujeros (TX y RX) para el par de fibras. Si el enlace no sube, lo primero es comprobar que <b>TX de un lado va a RX del otro</b>.</p>`,
      k: ['SFP: hueco para módulos intercambiables.', 'SX multimodo, LX/LR monomodo.', 'TX de un lado al RX del otro.'],
      net: 'En un switch de 28 puertos como el del laboratorio, los puertos 25 a 28 suelen ser SFP para subir a la red del campus.',
      rel: ['fibra'], dg: DG.sfp,
    },
    {
      id: 'wifi', sec: 2, t: 'Wi-Fi: 2,4 GHz y 5 GHz', s: 'Radio compartida. 2,4 GHz llega más lejos; 5 GHz va más rápido. Las paredes mandan.',
      cap: 'La banda de 2,4 GHz cubre más y atraviesa mejor; la de 5 GHz es más rápida pero se frena antes.',
      b: `<p>El Wi-Fi manda los bits por <b>ondas de radio</b>. El punto de acceso (AP) es el que conecta a los equipos inalámbricos con la red de cable.</p>
      <ul><li><b>2,4 GHz</b>: mayor alcance y atraviesa mejor las paredes. Pocos canales y muy saturados (microondas, Bluetooth, los AP de los vecinos).</li><li><b>5 GHz</b>: mucho más rápido y con más canales, pero cada pared lo debilita más.</li><li>Wi-Fi 6E y 7 añaden la banda de <b>6 GHz</b>, aún más rápida y aún más corta.</li></ul>
      <p>Y algo importante: la radio es <b>compartida</b>. Todos los equipos de un AP se turnan para hablar, así que la velocidad se reparte.</p>`,
      k: ['2,4 GHz: más alcance, más lento.', '5 GHz: más rápido, menos alcance.', 'La radio se reparte entre todos.'],
      net: 'En un aula grande se ponen varios AP en 5 GHz en lugar de uno muy potente en 2,4 GHz: más velocidad para cada alumno.',
      err: 'Poner el AP dentro de un armario metálico o detrás de una columna de hormigón.',
      rel: ['senal', 'poe', 'elegir'], les: 3, dg: DG.wifi,
    },
    {
      id: 'duplex', sec: 3, t: 'Half dúplex y full dúplex', s: 'Half: por turnos. Full: los dos a la vez. Con switch y cable moderno siempre debería ser full.',
      cap: 'En half dúplex, si los dos hablan a la vez hay colisión. En full, cada sentido va por su lado.',
      b: `<p>El <b>dúplex</b> dice si un enlace puede mandar y recibir a la vez:</p>
      <ul><li><b>Half dúplex</b>: por turnos, como un walkie-talkie. Si los dos hablan a la vez, <b>colisión</b>, y hay que repetir. Era lo normal con los hubs.</li><li><b>Full dúplex</b>: los dos sentidos a la vez, como un teléfono. Lo normal con switches.</li></ul>
      <p>El problema grave es el <b>dúplex distinto</b> (duplex mismatch): un lado en full y otro en half. El de full habla cuando quiere; el de half cree que hay colisiones, repite tramas y descarta otras. La red funciona, pero <b>muy lenta y perdiendo paquetes</b>.</p>`,
      k: ['Half: por turnos. Full: a la vez.', 'Switch moderno: full dúplex.', 'Dúplex distinto: lento y con pérdidas.'],
      err: 'Ver un ping que pierde un 20 o 30 % solo con carga y pensar que es el servidor. Mira el dúplex con ethtool.',
      rel: ['autoneg', 'velocidad-bits'], les: 5, dg: DG.duplex,
    },
    {
      id: 'autoneg', sec: 3, t: 'Autonegociación', s: 'Tarjeta y switch se cuentan qué saben hacer y eligen lo mejor que tienen en común.',
      cap: 'Los dos lados anuncian lo que soportan y se quedan con la mayor velocidad común en full dúplex.',
      b: `<p>Al conectar el cable, la tarjeta y el puerto del switch se mandan unos pulsos especiales anunciando lo que soportan. Eligen la <b>mayor velocidad común</b> y <b>full dúplex</b>. Es la <b>autonegociación</b>.</p>
      <p>Funciona muy bien si <b>los dos lados</b> la tienen activada. El desastre llega cuando alguien fija un lado a mano (por ejemplo, «100 Mbps full» en el switch) y deja el otro en automático:</p>
      <ul><li>El lado automático no recibe la negociación.</li><li>Adivina la velocidad mirando la señal (eso sí sabe hacerlo).</li><li>Pero el dúplex no lo puede adivinar, y por norma se pone en <b>half</b>.</li></ul>
      <p>Resultado: dúplex distinto. La regla de oro: <b>automático en los dos lados, o fijo en los dos lados</b>.</p>
      <p>En Linux lo ves con <code>ethtool eth0</code> y lo cambias con <code>sudo ethtool -s eth0 autoneg on</code>.</p>`,
      k: ['Autonegociación: velocidad y dúplex automáticos.', 'Un lado fijo y otro auto: half dúplex.', 'Los dos en auto, o los dos fijos.'],
      net: 'En el panel del switch TP-Link, cada puerto tiene «Speed and Duplex: Auto». Déjalo así salvo que haya un motivo.',
      rel: ['duplex', 'velocidad-bits'], les: 5, dg: DG.autoneg,
    },
    {
      id: 'poe', sec: 3, t: 'PoE: corriente por el cable', s: 'El switch alimenta puntos de acceso, cámaras y teléfonos por el mismo cable de red.',
      cap: 'Con un switch PoE el punto de acceso y la cámara no necesitan enchufe.',
      b: `<p><b>PoE</b> (Power over Ethernet) manda <b>corriente</b> por los mismos pares de cobre que los datos, a unos 48 V. El equipo del otro lado no necesita enchufe.</p>
      <ul><li><b>802.3af (PoE)</b>: hasta 15 W. Teléfonos IP, cámaras sencillas.</li><li><b>802.3at (PoE+)</b>: hasta 30 W. Puntos de acceso.</li><li><b>802.3bt (PoE++)</b>: 60 a 90 W.</li></ul>
      <p>Solo funciona por <b>cobre</b>. La fibra es vidrio: no lleva corriente. Y la radio, evidentemente, tampoco.</p>`,
      k: ['PoE: datos y corriente por el mismo cable.', 'Solo por cobre.', 'Ideal para AP, cámaras y teléfonos.'],
      net: 'Los puntos de acceso del techo de las aulas se alimentan casi siempre desde el switch del armario, por PoE.',
      err: 'Llevar fibra hasta una cámara en un poste y descubrir allí que no hay enchufe.',
      rel: ['wifi', 'elegir'], les: 2, dg: DG.poe,
    },
    {
      id: 'elegir', sec: 3, t: 'Cómo elegir el medio', s: 'Distancia, entorno, velocidad, alimentación y presupuesto. En ese orden.',
      cap: 'Un árbol rápido para decidir entre Wi-Fi, cobre, cobre apantallado y fibra.',
      b: `<p>Para cada enlace, hazte estas preguntas:</p>
      <ol><li><b>¿El equipo tiene puerto de cable?</b> Si es un móvil o un portátil sin puerto, Wi-Fi.</li><li><b>¿Más de 100 m, o sale del edificio?</b> Fibra. Multimodo para cientos de metros, monomodo para kilómetros.</li><li><b>¿Hay mucho ruido eléctrico?</b> Cobre apantallado o fibra.</li><li><b>¿Necesita corriente (PoE)?</b> Tiene que ser cobre.</li><li><b>¿Qué velocidad hace falta?</b> Cat6 para 1 Gbps; Cat6A o fibra para 10 Gbps.</li></ol>
      <p>Y entre las opciones válidas, la más barata. Un buen diseño no es el más caro: es el que cumple con lo justo.</p>`,
      k: ['Distancia y exterior: fibra.', 'Ruido: STP o fibra. PoE: cobre.', 'Entre las válidas, la más barata.'],
      rel: ['cien', 'ruido', 'fibra', 'wifi', 'poe'], les: 1, dg: DG.elegir,
    },
  ],
};
