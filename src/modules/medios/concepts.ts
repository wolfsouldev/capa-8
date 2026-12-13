// Módulo 2 · Medios y cables: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, OK, BAD, WARN, ACC, ACC_D, LAYER, SHEET, LINE, DARK } from '../../kit/diagram';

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
  ],
};
