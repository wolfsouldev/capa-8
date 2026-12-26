// Módulo 30: el proyecto final. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, MUTE } from '../../kit/diagram';

const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string; h?: number; s?: number } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${o.h ?? 30}" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` + G.t(x + w / 2, y + (o.h ?? 30) / 2 + 4.5, nb(t), { f: FONT.m, s: o.s ?? 11.5, w: 700, c: o.c ?? INK });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 11) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c || '#e6e1d6' })).join('');
const tbl = (x: number, y: number, ws: number[], rows: string[][], o: { hi?: number[]; bad?: number[]; good?: number[]; h?: number; s?: number } = {}) =>
  rows
    .map((r, i) =>
      r
        .map((t, j) => {
          const x0 = x + ws.slice(0, j).reduce((a, b) => a + b, 0);
          const head = i === 0;
          const hi = o.hi?.includes(i);
          const bad = o.bad?.includes(i);
          const good = o.good?.includes(i);
          return cell(x0, y + i * (o.h ?? 28), ws[j], t, { h: o.h ?? 28, s: o.s, fill: head ? DARK : hi ? ACC_T : bad ? '#fbeaea' : good ? '#e7f4ea' : SHEET, st: hi ? ACC : bad ? BAD : good ? OK : LINE, c: head ? '#fff' : hi ? ACC_D : bad ? BAD : good ? OK : INK });
        })
        .join(''),
    )
    .join('');
const note = (y: number, t: string, c = INK) => G.t(320, y, t, { s: 12.5, w: 700, c });
const sub = (y: number, t: string) => G.t(320, y, t, { s: 12, c: SOFT });
const box = (x: number, y: number, w: number, t: string, s?: string, st = LINE) => G.box(x, y, w, s ? 44 : 34, s ? [t, s] : t, { s: 12, mono2: true, st });
const dark = (x: number, y: number, w: number, t: string, s = '', h = 44) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${DARK}"/>` + G.t(x + w / 2, y + (s ? h / 2 - 2 : h / 2 + 5), t, { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) + (s ? G.t(x + w / 2, y + h / 2 + 13, nb(s), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '');
const arrow = (x1: number, y1: number, x2: number, y2: number, c = ACC, t = '', o: { dy?: number } = {}) => G.w([[x1, y1], [x2, y2]], c, { sw: 2.2, m: true }) + (t ? G.t((x1 + x2) / 2, (y1 + y2) / 2 - (o.dy ?? 7), nb(t), { f: FONT.m, s: 11, w: 700, c }) : '');
const ln = (d: string, c = INK, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.6"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const OKT = '#e7f4ea';

const DG: Record<string, () => string> = {
  encargo: () =>
    G.svg(222, 'Preguntas del encargo y lo que decide cada una',
      tbl(20, 14, [250, 350], [['se pregunta', 'decide'], ['¿cuántos son?', 'el tamaño de las subredes'], ['¿a cuántos metros?', 'cobre o fibra'], ['¿qué necesitan?', 'los permisos'], ['¿cuánto se puede parar?', 'si hay dos de cada cosa']], { h: 28 }) +
      note(186, 'Cada respuesta quita opciones.') + sub(208, 'Lo que no se pregunta al principio se paga al final.')),
  tres: () =>
    G.svg(300, 'Núcleo, distribución y acceso',
      dark(250, 14, 140, 'Núcleo', 'rápido y simple') + [90, 320, 550].map((x) => arrow(x, 98, 320 + (x - 320) * 0.22, 62, ACC) + box(x - 62, 100, 124, 'Distribución', 'rutas y puertas', ACC) + [x - 34, x + 34].map((y) => ln(`M${x} 146L${y} 172`, LINE) + box(y - 31, 174, 62, 'Acceso')).join('')).join('') +
      note(238, 'Tres trabajos, tres equipos.') + sub(262, 'Acceso: enchufar gente, y proteger el puerto. Distribución: separar y encaminar.') + sub(284, 'En un sitio pequeño, distribución y núcleo son el mismo equipo.')),
  metros: () =>
    G.svg(250, 'Distancia de cada edificio al núcleo',
      [['Centro de datos', 15, OK], ['Biblioteca', 140, ACC], ['Aulas', 420, WARN], ['Rectorado', 650, BAD]].map(([t, m, c], i) => G.t(150, 34 + i * 34, t as string, { s: 12.5, w: 700, a: 'end', c: INK }) + `<rect x="162" y="${22 + i * 34}" width="${(m as number) * 0.55}" height="16" rx="4" fill="${c}"/>` + G.t(172 + (m as number) * 0.55, 34 + i * 34, `${m} m`, { s: 12, a: 'start', f: FONT.m })).join('') + `<path d="M217 12V156" stroke="${INK}" stroke-width="1.8" stroke-dasharray="5 4"/>` + G.t(222, 170, 'hasta aquí llega el cobre', { s: 12, a: 'middle', w: 700, c: INK }) +
      note(204, 'Se mide por donde va el cable, no en línea recta.') + sub(228, 'Suma lo que sube por la pared y las vueltas del armario.')),
  margen: () =>
    G.svg(214, 'La cuenta del tamaño de una subred',
      [['380', 'los de hoy'], ['+ 76', 'un 20 %'], ['+ 1', 'el router'], ['= 457', 'hacen falta'], ['/23', 'caben 510']].map(([a, b], i) => box(16 + i * 124, 30, 112, a, b, i === 4 ? OK : i === 3 ? ACC : LINE)).join('') +
      note(116, 'Se redondea hacia arriba, a la siguiente máscara.') + sub(140, 'Quedarse corto obliga a cambiar direcciones a cientos de equipos.') + sub(164, 'Pasarse mucho tampoco: una subred enorme es mucho grito para todos.') + sub(188, 'Por encima de unos 500 equipos, mejor partirla.')),
  dinero: () =>
    G.svg(236, 'En qué se gasta el presupuesto del proyecto',
      [['acceso', 38, ACC], ['cables y fibra', 41, OK], ['núcleo', 24, WARN], ['cortafuegos', 20, BAD], ['distribución', 20, MUTE], ['operadores', 12, INK]].map(([t, v, c], i) => G.t(150, 30 + i * 24, t as string, { s: 12.5, w: 700, a: 'end', c: INK }) + `<rect x="162" y="${19 + i * 24}" width="${(v as number) * 8}" height="14" rx="4" fill="${c}"/>` + G.t(170 + (v as number) * 8, 31 + i * 24, String(v), { s: 12, a: 'start', f: FONT.m })).join('') +
      note(194, 'Lo segundo de cada cosa cuesta 50 de 155.') + sub(218, 'Eso es lo que vale no parar. Se enseña con números, y decide quien paga.')),
  fases: () =>
    G.svg(232, 'Las diez fases del proyecto, en orden',
      ['bloques', 'subredes', 'switches', 'cables', 'el segundo'].map((t, i) => box(14 + i * 126, 20, 106, `${i + 1}. ${t}`) + (i < 4 ? arrow(122 + i * 126, 37, 138 + i * 126, 37) : '')).join('') + ln('M571 56V74H67V92', ACC, '5 4') + ['rutas', 'DHCP', 'permisos', 'la salida', 'cuidados'].map((t, i) => box(14 + i * 126, 94, 106, `${i + 6}. ${t}`) + (i < 4 ? arrow(122 + i * 126, 111, 138 + i * 126, 111) : '')).join('') +
      note(162, 'Cada fase se apoya en la anterior, y se prueba antes de seguir.') + sub(186, 'Si algo falla en la 7, sabes que hasta la 6 iba bien.') + sub(210, 'Es diagnóstico por adelantado.')),
  bloque: () =>
    G.svg(226, 'Los bloques de los cuatro edificios, seguidos',
      `<rect x="20" y="30" width="300" height="50" fill="${ACC_T}" stroke="${ACC}" stroke-width="1.6"/><rect x="320" y="30" width="150" height="50" fill="${OKT}" stroke="${OK}" stroke-width="1.6"/><rect x="470" y="30" width="75" height="50" fill="#fbf2e4" stroke="${WARN}" stroke-width="1.6"/><rect x="545" y="30" width="24" height="50" fill="${DARK}"/><rect x="569" y="30" width="51" height="50" fill="none" stroke="${LINE}" stroke-dasharray="5 4"/>` +
      G.t(170, 52, 'Aulas', { s: 13, w: 700, c: INK }) + G.t(170, 70, '10.34.0.0/21', { f: FONT.m, s: 11.5 }) + G.t(395, 52, 'Biblioteca', { s: 13, w: 700, c: INK }) + G.t(395, 70, '10.34.8.0/22', { f: FONT.m, s: 11.5 }) + G.t(507, 52, 'Rectorado', { s: 12, w: 700, c: INK }) + G.t(507, 70, '.12.0/23', { f: FONT.m, s: 11 }) + G.t(557, 100, 'datos', { s: 12, w: 700, c: INK }) + G.t(597, 60, 'libre', { s: 12 }) +
      note(134, 'Viendo 10.34.9.7 ya sabes que es de la Biblioteca.') + sub(158, 'Y se escribe una sola ruta, un solo permiso, por edificio.') + sub(182, 'Si se reparte según se pide, a los tres años es un puzle.') + sub(206, 'Deja sitio libre detrás del que más vaya a crecer.')),
  reparto: () =>
    G.svg(262, 'Reparto del bloque de la Biblioteca de mayor a menor',
      tbl(40, 14, [140, 120, 180, 120], [['grupo', 'máscara', 'subred', 'sitio'], ['Alumnos', '/24', '10.34.8.0', '254'], ['Invitados', '/24', '10.34.9.0', '254'], ['Personal', '/27', '10.34.10.0', '30'], ['Teléfonos', '/28', '10.34.10.32', '14'], ['Gestión', '/28', '10.34.10.48', '14']], { h: 28 }) +
      note(214, 'Las grandes primero, y cada una empieza donde acaba la otra.') + sub(238, 'Al revés, las pequeñas dejan huecos en los que no cabe nada.')),
  numeros: () =>
    G.svg(214, 'El número de VLAN dice el edificio y el grupo',
      `<rect x="222" y="16" width="60" height="62" rx="8" fill="${ACC_T}" stroke="${ACC}" stroke-width="2"/><rect x="290" y="16" width="128" height="62" rx="8" fill="${OKT}" stroke="${OK}" stroke-width="2"/>` + G.t(252, 60, '2', { f: FONT.d, s: 38, w: 800, c: ACC_D }) + G.t(354, 60, '30', { f: FONT.d, s: 38, w: 800, c: OK }) + G.t(206, 52, 'Biblioteca', { s: 13, w: 700, a: 'end', c: ACC_D }) + G.t(434, 52, 'invitados', { s: 13, w: 700, a: 'start', c: OK }) +
      note(114, '110, 210 y 310: alumnos de cada edificio.') + sub(138, 'Un número que se lee ahorra buscar en la tabla cada vez.') + sub(162, 'La 1 no se usa: es la que traen todos los equipos de fábrica.') + sub(186, 'El límite es 4094.')),
  puerta: () =>
    G.svg(206, 'Convenio de direcciones dentro de una subred',
      [['.1', 'el router', ACC], ['.2 a .9', 'equipos de red', LINE], ['.10 a .49', 'fijas', LINE], ['.50 en adelante', 'DHCP', OK]].map(([a, b, c], i) => box(16 + i * 156, 28, 142, a, b, c)).join('') +
      note(110, 'La misma regla en todas las subredes.') + sub(134, 'La puerta es siempre la primera: nadie tiene que preguntarla.') + sub(158, 'Las fijas quedan fuera de lo que reparte el DHCP.') + sub(182, 'No hay una regla mejor que otra. Lo malo es tener tres.')),
  tramos: () =>
    G.svg(224, 'Una red de dos direcciones entre dos routers',
      dark(40, 24, 140, 'DIS-AULAS', 'Te1/1/1') + dark(460, 24, 140, 'NUCLEO-1', 'Te1/0/1') + G.w([[182, 46], [458, 46]], ACC, { sw: 3 }) + code(192, 36, '10.34.255.1', { s: 12, w: 700 }) + code(448, 36, '10.34.255.2', { s: 12, a: 'end', w: 700 }) + G.t(320, 70, '10.34.255.0/30', { f: FONT.m, s: 12, w: 700, c: ACC_D }) +
      note(112, 'Entre routers, una /30: dos sitios y nada más.') + sub(136, 'También vale una /31, que no desperdicia ni una.') + sub(160, 'Todas salen de un trozo aparte, y se reconocen a la vista.') + sub(184, 'En el puerto: no switchport. Es de capa 3, sin VLAN y sin bucles.') + sub(208, 'Por eso aquí spanning tree casi no tiene trabajo.')),
  relay: () =>
    G.svg(214, 'El router lleva la petición de DHCP hasta el servidor',
      box(16, 30, 110, 'PC de Ana', '¿dirección?') + dark(232, 30, 150, 'DIS-AULAS', 'relay') + box(494, 30, 130, 'DHCP', '10.34.14.5', OK) + arrow(128, 44, 230, 44, WARN, 'a gritos') + arrow(384, 44, 492, 44, ACC, 'en mano') + arrow(492, 64, 384, 64, OK) + arrow(230, 64, 128, 64, OK) +
      note(116, 'ip helper-address, en cada VLAN de usuarios.') + sub(140, 'El router firma con su dirección en esa VLAN: la 10.34.0.1.') + sub(164, 'Por la firma, el servidor sabe de qué subred dar.') + sub(188, 'Un servidor para todo el campus, y se cuida uno.')),
  tomas: () =>
    G.svg(232, 'Cuántas tomas necesita la Biblioteca',
      tbl(70, 14, [290, 210], [['quién', 'tomas'], ['122 PC', '122'], ['6 teléfonos', '0: comparten con el PC'], ['200 invitados por Wi-Fi', '5 puntos de acceso'], ['un 10 % libre', '13'], ['total', '140: 3 switches de 48']], { h: 27, s: 11.5, hi: [5] }) +
      note(206, 'Se cuentan tomas, no personas.')),
  poe: () =>
    G.svg(226, 'Lo que pide cada aparato por el cable',
      tbl(50, 14, [190, 160, 190], [['aparato', 'pide', 'norma'], ['teléfono', 'unos 7 W', '802.3af (15 W)'], ['punto de acceso', '15 a 30 W', '802.3at (30 W)'], ['cámara con motor', 'hasta 60 W', '802.3bt (60 a 90 W)']], { h: 28 }) +
      note(156, 'Además de tomas, se suman vatios.') + sub(180, 'Un switch de 48 puede tener, por ejemplo, 370 W para todos.') + sub(204, 'Si te pasas, los últimos en enchufarse no arrancan.')),
  fibra: () =>
    G.svg(236, 'Hasta dónde llega cada medio',
      tbl(50, 14, [200, 170, 170], [['medio', 'a 1 Gb/s', 'a 10 Gb/s'], ['cobre', '100 m', '100 m (Cat 6A)'], ['fibra multimodo', '550 m', '300 m (OM3)'], ['fibra monomodo', '10 km', '10 km']], { h: 28, hi: [3] }) +
      note(158, 'Entre edificios, siempre fibra.') + sub(182, 'No lleva corriente: un rayo en uno no llega al otro.') + sub(206, 'La monomodo es barata. Lo que cuesta algo más son sus módulos.')),
  embudo: () =>
    G.svg(228, 'Muchos puertos de usuario y un enlace de subida',
      Array.from({ length: 12 }, (_, i) => `<rect x="${40 + i * 24}" y="24" width="18" height="18" rx="3" fill="${ACC_T}" stroke="${ACC}"/>` + ln(`M${49 + i * 24} 42L${320 - (320 - 49 - i * 24) * 0.12} 84`, LINE)).join('') + G.t(180, 16, '471 tomas de 1 Gb/s', { s: 12.5, w: 700, c: INK }) + dark(250, 84, 140, 'DIS-AULAS') + arrow(392, 106, 560, 106, OK, '10 Gb/s') + G.t(476, 128, 'a la hora punta pasan 3', { s: 12 }) +
      note(164, 'Nadie usa su giga entero a la vez.') + sub(188, 'Se calcula lo que pasa de verdad: aquí, 4 Mb/s por equipo.') + sub(212, 'Y tiene que caber por un solo cable, porque el otro puede faltar.')),
  armario: () =>
    G.svg(230, 'Lo que hay en el armario de un edificio',
      [['panel de parcheo', LINE], ['switches de acceso', ACC], ['distribución', ACC], ['SAI, abajo', WARN]].map(([t, c], i) => `<rect x="60" y="${16 + i * 38}" width="210" height="32" rx="6" fill="${SHEET}" stroke="${c}" stroke-width="1.8"/>` + G.t(165, 37 + i * 38, t, { s: 12.5, w: 700, c: INK })).join('') + `<rect x="50" y="8" width="230" height="164" rx="10" fill="none" stroke="${INK}" stroke-width="2.4"/>` +
      ['Con llave, y con aire.', 'Cada cable, con etiqueta en las dos puntas.', 'Un SAI: aguanta los cortes cortos.', 'Una foto de cómo quedó.'].map((t, i) => G.t(310, 44 + i * 32, t, { s: 12.5, a: 'start', c: INK })).join('') + note(206, 'La mitad de las averías se arreglan, o se causan, aquí.')),
  capa3: () =>
    G.svg(230, 'Las VLAN se quedan en su edificio',
      [['Aulas', '110, 120, 130', 110], ['Biblioteca', '210, 220, 230', 530]].map(([t, v, x]) => `<rect x="${(x as number) - 90}" y="16" width="180" height="70" rx="12" fill="${ACC_T}" stroke="${ACC}" stroke-width="1.6"/>` + G.t(x as number, 42, t as string, { s: 13, w: 700, c: INK }) + G.t(x as number, 64, v as string, { f: FONT.m, s: 12 })).join('') + dark(260, 30, 120, 'Núcleo', 'solo rutas') + G.w([[202, 52], [258, 52]], INK, { sw: 3 }) + G.w([[382, 52], [438, 52]], INK, { sw: 3 }) +
      note(122, 'Entre edificios se encamina, no se estira la VLAN.') + sub(146, 'Un bucle en un aula no tumba el Rectorado.') + sub(170, 'Los dos cables se usan a la vez: spanning tree no apaga ninguno.') + sub(194, 'Una VLAN de punta a punta del campus es cómoda el primer día.') + sub(216, 'Después, cualquier fallo es de todos.')),
  unico: () =>
    G.svg(222, 'Un núcleo solo deja a todos sin red si falla',
      dark(255, 14, 130, 'Núcleo') + [80, 240, 400, 560].map((x) => ln(`M${320 + (x - 320) * 0.12} 58L${x} 92`, BAD, '6 5') + box(x - 60, 94, 120, ['Aulas', 'Biblioteca', 'Rectorado', 'datos'][(x - 80) / 160], undefined, BAD)).join('') + `<circle cx="385" cy="14" r="11" fill="${BAD}"/><path d="M380 9L390 19M390 9L380 19" stroke="#fff" stroke-width="2.4" fill="none"/>` +
      note(160, 'Punto único de fallo: lo que, él solo, para a los demás.') + sub(184, 'Se busca quitando cosas del dibujo, una por una.') + sub(208, 'La distribución de cada edificio también lo es: se tiene un repuesto.')),
  gemelos: () =>
    G.svg(226, 'Dos núcleos y dos cables por edificio',
      dark(170, 14, 110, 'Núcleo 1') + dark(360, 14, 110, 'Núcleo 2') + G.w([[282, 36], [358, 36]], INK, { sw: 3 }) + [80, 240, 400, 560].map((x, i) => ln(`M225 58L${x - 14} 100`, ACC) + ln(`M415 58L${x + 14} 100`, OK) + box(x - 60, 102, 120, ['Aulas', 'Biblioteca', 'Rectorado', 'datos'][i])).join('') +
      note(166, 'Se rompe uno, y en un segundo todo va por el otro.') + sub(190, 'Con OSPF y dos rutas iguales, mientras tanto se usan las dos.') + sub(212, 'Uno en cada sala, y con corriente distinta, si se puede.')),
  calle: () =>
    G.svg(222, 'Dos cortafuegos y dos operadores',
      box(30, 20, 130, 'Operador 1') + box(30, 82, 130, 'Operador 2') + dark(270, 14, 130, 'Cortafuegos 1', 'activo') + dark(270, 78, 130, 'Cortafuegos 2', 'espera') + ln('M162 37L268 36', ACC) + ln('M162 37L268 98', LINE) + ln('M162 99L268 38', ACC) + ln('M162 99L268 100', LINE) + ln('M335 60V76', OK, '4 3') + G.t(346, 72, 'se copian las conexiones', { s: 12, a: 'start', c: OK, w: 700 }) + box(500, 48, 110, 'el campus') + ln('M402 36L498 60', ACC) + ln('M402 100L498 72', LINE) +
      note(156, 'Si el primero cae, el otro sigue sin que nadie lo note.') + sub(180, 'Dos operadores de verdad entran por calles distintas.') + sub(204, 'La salida se decide sola: se comprueba que Internet contesta.')),
  resumen: () =>
    G.svg(226, 'Cinco rutas que se convierten en una',
      ['10.34.0.0/23', '10.34.2.0/23', '10.34.4.0/26', '10.34.4.64/27', '10.34.4.96/27'].map((t, i) => cell(20, 14 + i * 24, 170, t, { h: 24 })).join('') + arrow(200, 74, 268, 74) + dark(272, 52, 130, 'DIS-AULAS', 'area 10 range') + arrow(406, 74, 446, 74) + cell(450, 58, 170, '10.34.0.0/21', { h: 32, fill: ACC_T, st: ACC, c: ACC_D, s: 13 }) +
      note(168, 'El núcleo pasa de 16 rutas a 4.') + sub(192, 'Y lo que se cae dentro del edificio no molesta fuera.') + sub(214, 'Solo se puede si las direcciones están seguidas.')),
  simulacro: () =>
    G.svg(230, 'Resultado de un simulacro de averías',
      tbl(50, 14, [260, 280], [['se rompe', 'se nota en'], ['un cable del Rectorado', 'nada: va por el otro'], ['el núcleo 1', 'nada: sigue el 2'], ['el operador 1', 'nada: sale por el 2'], ['la distribución de Aulas', 'Aulas, hasta poner el repuesto']], { h: 28, good: [1, 2, 3], bad: [4] }) +
      note(182, 'Lo que no se ha probado no es un respaldo: es una esperanza.') + sub(206, 'Se hace antes de estrenar, y después una vez al año. Avisando.')),
  copia: () =>
    G.svg(214, 'Copia de las configuraciones cada noche',
      box(20, 30, 130, 'los equipos', '25 en total') + arrow(152, 52, 238, 52, ACC, 'cada noche') + dark(242, 30, 150, 'el repositorio', 'git') + arrow(394, 52, 478, 52, OK) + box(482, 30, 140, 'otro edificio', 'otra copia', OK) +
      note(116, 'Con historia: se ve qué cambió, cuándo y quién.') + sub(140, 'Herramientas como Oxidized entran por SSH y las guardan solas.') + sub(164, 'Dentro van contraseñas: el sitio donde se guardan se protege.') + sub(188, 'Y se prueba a volver a cargar una.')),
  matriz: () =>
    G.svg(248, 'La tabla de permisos del campus',
      tbl(20, 14, [130, 90, 90, 90, 100, 100], [['desde', 'web', 'datos', 'central', 'gestión', 'Internet'], ['Alumnos', 'sí', '', '', '', 'sí'], ['Personal', 'sí', '', '', '', 'sí'], ['Invitados', '', '', '', '', 'sí'], ['Teléfonos', '', '', 'sí', '', ''], ['Gestión', 'sí', 'sí', 'sí', 'sí', 'sí'], ['Internet', 'sí', '', '', '', '']], { h: 24, s: 11.5 }) +
      note(210, 'Los huecos son lo importante.') + sub(234, 'La lee quien manda, sin saber de redes, y dice si está bien.')),
  negar: () =>
    G.svg(214, 'Todo cerrado menos lo que está en la lista',
      darkCode(110, 14, 420, [['policy drop;', '#f2a7a0'], ['ct state established,related accept'], ['ip saddr @ALUMNOS ip daddr 10.34.14.10', '#9fc0f5'], ['   tcp dport 443 accept', '#9fc0f5']], 12) +
      note(132, 'Lo que nadie pidió no pasa.') + sub(156, 'La segunda línea deja volver las respuestas.') + sub(180, 'Un olvido se nota: alguien llama, y se abre.') + sub(202, 'Al revés, el olvido no lo nota nadie. Hasta que sí.')),
  plantilla: () =>
    G.svg(226, 'Las cosas que lleva cada puerto de usuario',
      tbl(40, 14, [270, 290], [['en el puerto', 'evita'], ['modo access, sin negociar', 'saltar de VLAN'], ['port-security', 'un switch escondido'], ['BPDU guard', 'bucles'], ['DHCP snooping', 'un DHCP que no es el tuyo'], ['ip verify source', 'copiar la IP de otro']], { h: 27 }) +
      note(204, 'Se escribe una vez y se pega en todos.')),
  vigilar: () =>
    G.svg(218, 'Hora, registros y gráficas',
      [['NTP', 'la misma hora', ACC], ['syslog', 'qué ha pasado', ACC], ['SNMPv3', 'cuánto, y avisar', ACC]].map(([a, b, c], i) => box(30 + i * 200, 24, 180, a, b, c)).join('') +
      note(108, 'Enterarse antes de que llame alguien.') + sub(132, 'Pocos avisos, y que signifiquen algo: enlace caído, temperatura, disco.') + sub(156, 'Cien correos al día es lo mismo que ninguno.') + sub(180, 'Guarda cómo es un día normal, para poder comparar.')),
  cambio: () =>
    G.svg(222, 'Los pasos de un cambio en producción',
      ['copia', 'avisar', 'cambiar', 'probar', 'apuntar'].map((t, i) => box(14 + i * 126, 30, 106, t, undefined, i === 2 ? ACC : LINE) + (i < 4 ? arrow(122 + i * 126, 47, 138 + i * 126, 47) : '')).join('') + ln('M445 68V92H67V70', BAD, '6 5') + G.t(256, 110, 'si no va, se vuelve atrás', { s: 12.5, w: 700, c: BAD }) +
      note(144, 'Los pasos para volver se escriben antes de empezar.') + sub(168, 'Con hora de decidir: «si a las 23:00 no va, se deshace».') + sub(192, 'Nunca un viernes por la tarde.')),
  papel: () =>
    G.svg(232, 'Lo que lleva el documento de la red',
      tbl(40, 14, [250, 310], [['hoja', 'contesta a'], ['el dibujo', '¿qué hay, y cómo se une?'], ['el plan de direcciones', '¿de quién es esta IP?'], ['la tabla de permisos', '¿esto debería funcionar?'], ['si algo se rompe', '¿a quién afecta?'], ['configuraciones', '¿cómo se vuelve a montar?']], { h: 27 }) +
      note(208, 'Vale lo que valga su última fecha.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['El encargo', 'Las direcciones', 'Lo que se toca', 'Que aguante', 'Reglas y entrega'],
  items: [
    {
      id: 'encargo', sec: 0, t: 'El encargo', s: 'Antes de elegir equipos, preguntar.',
      cap: 'Cuatro preguntas que lo deciden casi todo.',
      b: `<p>Una red se diseña para <b>gente concreta</b>, en un sitio concreto. Con los números delante, muchas decisiones se toman solas.</p>
      <p>Pregunta también qué va a cambiar: obras, más alumnos, un edificio nuevo.</p>`,
      k: ['Cuántos, dónde y para qué.', 'Cuánto se puede parar.', 'Por escrito.'],
      rel: ['metros', 'margen'], les: 0, dg: DG.encargo,
    },
    {
      id: 'tres', sec: 0, t: 'Acceso, distribución y núcleo', s: 'Tres trabajos distintos.',
      cap: 'Cada capa hace una cosa.',
      b: `<p>El <b>acceso</b> enchufa a la gente. La <b>distribución</b> separa en VLAN y encamina. El <b>núcleo</b> une los edificios, y cuanto menos haga, mejor.</p>
      <p>Así se puede ampliar un edificio sin tocar los demás.</p>`,
      k: ['Acceso: puertos.', 'Distribución: puertas de enlace.', 'Núcleo: velocidad.'],
      rel: ['capa3', 'gemelos'], les: 0, dg: DG.tres,
    },
    {
      id: 'metros', sec: 0, t: 'Las distancias', s: 'Descartan materiales.',
      cap: 'De 15 a 650 metros.',
      b: `<p>Con las distancias se sabe qué tramos pueden ser de cobre y cuáles no. Aquí, <b>solo uno</b>.</p>
      <p>Se miden sobre el terreno: el plano no enseña el pasillo cerrado ni el conducto lleno.</p>`,
      k: ['Por donde va el cable.', 'Con margen.', 'Mira si el conducto tiene sitio.'],
      rel: ['fibra', 'encargo'], les: 0, dg: DG.metros,
    },
    {
      id: 'margen', sec: 0, t: 'El margen', s: 'Hoy, un 20 % más, y el router.',
      cap: 'La cuenta de Alumnos de Aulas.',
      b: `<p>El 20 % no es una ley: es una costumbre que <b>suele bastar</b>. Si sabes que un edificio va a doblar, se pone el doble.</p>
      <p>Las direcciones privadas son gratis. Lo caro es cambiarlas.</p>`,
      k: ['Redondea hacia arriba.', 'No hagas subredes gigantes.', 'Deja bloques libres.'],
      rel: ['reparto', 'bloque'], les: 2, dg: DG.margen,
    },
    {
      id: 'dinero', sec: 0, t: 'El presupuesto', s: 'Dónde se gasta, y por qué.',
      cap: 'Los números de este proyecto.',
      b: `<p>Son unidades inventadas, pero las proporciones enseñan algo: <b>no parar</b> cuesta un tercio de todo.</p>
      <p>La red técnicamente perfecta que no se puede pagar no es un diseño.</p>`,
      k: ['Primero lo que no se cambia: zanjas.', 'Luego, lo que no puede parar.', 'Guarda para repuestos.'],
      rel: ['unico', 'embudo'], les: 3, dg: DG.dinero,
    },
    {
      id: 'fases', sec: 0, t: 'El orden importa', s: 'Diez pasos, y se prueba en cada uno.',
      cap: 'Cada uno se apoya en el anterior.',
      b: `<p>Montarlo todo y encenderlo al final deja <b>mil sitios donde buscar</b> el fallo.</p>
      <p>Por fases, el fallo está en lo último que hiciste.</p>`,
      k: ['Una fase, una prueba.', 'No sigas con algo a medias.', 'Apunta cómo quedó.'],
      rel: ['simulacro', 'cambio'], les: 0, dg: DG.fases,
    },
    {
      id: 'bloque', sec: 1, t: 'Un bloque por edificio', s: 'Direcciones con sentido.',
      cap: 'Del más grande al más pequeño.',
      b: `<p>El campus entero cabe en <code>10.34.0.0/20</code>, y el resto de la /16 <b>queda libre</b>.</p>
      <p>Con bloques seguidos se resume, se filtra y se entiende.</p>`,
      k: ['Seguidos.', 'Alineados a su tamaño.', 'Con sitio detrás.'],
      rel: ['resumen', 'reparto'], les: 1, dg: DG.bloque,
    },
    {
      id: 'reparto', sec: 1, t: 'Repartir dentro del bloque', s: 'Cada grupo, a su medida.',
      cap: 'La Biblioteca, por dentro.',
      b: `<p>Es VLSM: máscaras de distinto tamaño dentro del mismo bloque.</p>
      <p>Lo que sobra al final del bloque es para <b>el grupo que aún no existe</b>: cámaras, sensores, lo que venga.</p>`,
      k: ['De mayor a menor.', 'Sin huecos.', 'El final, libre.'],
      rel: ['margen', 'numeros'], les: 2, dg: DG.reparto,
    },
    {
      id: 'numeros', sec: 1, t: 'Números de VLAN que se leen', s: 'Edificio y grupo en tres cifras.',
      cap: 'La 230: invitados de la Biblioteca.',
      b: `<p>Un convenio cualquiera vale, si <b>lo sigue todo el mundo</b>.</p>
      <p>Con el nombre pasa igual: <code>DIS-BIBLIO</code> dice qué es y dónde está.</p>`,
      k: ['Que se lea solo.', 'Nunca la 1.', 'También en los nombres.'],
      rel: ['bloque', 'capa3'], les: 2, dg: DG.numeros,
    },
    {
      id: 'puerta', sec: 1, t: 'Un sitio para cada cosa', s: 'La puerta, siempre la primera.',
      cap: 'Un convenio dentro de cada subred.',
      b: `<p>Cuando alguien te dice «no me va, tengo la 10.34.9.77», ya sabes que su puerta es la <code>10.34.9.1</code>.</p>
      <p>Y si ves una fija en la zona del DHCP, sabes que <b>ahí habrá un choque</b>.</p>`,
      k: ['La misma regla siempre.', 'Fijas y DHCP, separadas.', 'Escríbelo.'],
      rel: ['relay', 'tramos'], les: 2, dg: DG.puerta,
    },
    {
      id: 'tramos', sec: 1, t: 'Las redes entre routers', s: 'Dos direcciones y ya.',
      cap: 'Un enlace de capa 3.',
      b: `<p>Cada cable entre routers es <b>una red pequeña</b>. Con once enlaces, once redes.</p>
      <p>Van en <code>10.34.255.0/24</code>, aparte de los usuarios, y entre ellas y ellos no se mezcla nada.</p>`,
      k: ['/30 o /31.', 'no switchport.', 'Un trozo aparte.'],
      rel: ['capa3', 'resumen'], dg: DG.tramos,
    },
    {
      id: 'relay', sec: 1, t: 'DHCP para todo el campus', s: 'Un servidor, y routers que llevan.',
      cap: 'El grito se convierte en carta.',
      b: `<p>Sin relay haría falta un servidor de DHCP en cada VLAN. Aquí serían <b>once</b>.</p>
      <p>Si el servidor falla, nadie nuevo entra: también conviene que sean dos.</p>`,
      k: ['ip helper-address.', 'En cada VLAN de usuarios.', '169.254 es que no llegó.'],
      rel: ['puerta', 'plantilla'], les: 7, dg: DG.relay,
    },
    {
      id: 'tomas', sec: 2, t: 'Contar tomas', s: 'Se cuentan enchufes, no personas.',
      cap: 'La cuenta de la Biblioteca.',
      b: `<p>El teléfono va <b>entre la pared y el PC</b>. Los portátiles y los móviles van por el aire.</p>
      <p>Un punto de acceso se calcula para unos 40 equipos a la vez.</p>`,
      k: ['PC y servidores, uno a uno.', 'Un punto de acceso, 40.', 'Un 10 % libre.'],
      rel: ['poe', 'embudo'], les: 3, dg: DG.tomas,
    },
    {
      id: 'poe', sec: 2, t: 'Corriente por el cable', s: 'Teléfonos y puntos de acceso.',
      cap: 'Y se suman los vatios.',
      b: `<p>El switch pregunta antes de dar corriente: a un PC <b>no le hace nada</b>.</p>
      <p>Con el SAI en el armario, los teléfonos siguen vivos en un apagón.</p>`,
      k: ['Cuántos aparatos.', 'Cuántos vatios.', 'Un SAI detrás.'],
      rel: ['tomas', 'armario'], les: 3, dg: DG.poe,
    },
    {
      id: 'fibra', sec: 2, t: 'Elegir el medio', s: 'Por metros y por velocidad.',
      cap: 'La tabla para decidir.',
      b: `<p>Dentro de un edificio, cobre. Entre edificios, <b>fibra siempre</b>, aunque sean 60 metros: aísla de la electricidad del otro.</p>
      <p>Si hay que abrir una zanja, mete monomodo y de sobra.</p>`,
      k: ['Cobre: 100 m.', 'Multimodo: 300 a 10 Gb/s.', 'Monomodo: kilómetros.'],
      rel: ['metros', 'embudo'], les: 4, dg: DG.fibra,
    },
    {
      id: 'embudo', sec: 2, t: 'El enlace de subida', s: 'Muchos entran, uno sale.',
      cap: 'Cuánto pasa de verdad.',
      b: `<p>Que 471 tomas de 1 Gb/s salgan por 10 suena mal, y es <b>lo normal</b>: casi nadie transmite a la vez.</p>
      <p>En los servidores es distinto. Ahí se deja más ancho.</p>`,
      k: ['Mide la hora punta.', 'Que quepa por uno solo.', 'Más ancho hacia los datos.'],
      rel: ['fibra', 'gemelos'], les: 4, dg: DG.embudo,
    },
    {
      id: 'armario', sec: 2, t: 'El armario', s: 'Donde vive la red.',
      cap: 'Orden, llave, aire y corriente.',
      b: `<p>Un armario ordenado <b>se arregla en minutos</b>. Uno que parece un plato de espaguetis, en horas.</p>
      <p>Mira qué hay encima: una tubería sobre los switches es una avería con fecha.</p>`,
      k: ['Etiquetas en las dos puntas.', 'SAI y ventilación.', 'Con llave.'],
      rel: ['poe', 'copia'], dg: DG.armario,
    },
    {
      id: 'capa3', sec: 2, t: 'Rutas entre edificios', s: 'Las VLAN no salen de casa.',
      cap: 'Cada edificio, su mundo.',
      b: `<p>Estirar una VLAN por todo el campus junta <b>los gritos y los bucles</b> de todos.</p>
      <p>Con rutas entre edificios, un fallo se queda donde nace.</p>`,
      k: ['VLAN: dentro.', 'Rutas: entre edificios.', 'Sin enlaces apagados.'],
      rel: ['tres', 'tramos'], les: 6, dg: DG.capa3,
    },
    {
      id: 'unico', sec: 3, t: 'El punto único de fallo', s: 'Si eso cae, caen todos.',
      cap: 'Un núcleo, y cuatro edificios parados.',
      b: `<p>No todos se quitan: a veces cuesta más evitarlo que <b>tener un repuesto</b> y cambiarlo en media hora.</p>
      <p>Lo que no vale es no saber cuáles son.</p>`,
      k: ['Quita cosas del dibujo.', 'Mira también la corriente.', 'Decide, y apúntalo.'],
      rel: ['simulacro', 'gemelos'], les: 5, dg: DG.unico,
    },
    {
      id: 'gemelos', sec: 3, t: 'Dos núcleos', s: 'Y cada edificio, unido a los dos.',
      cap: 'Dos caminos siempre abiertos.',
      b: `<p>Con OSPF y dos rutas del mismo coste, <b>trabajan los dos</b>. No hay uno mirando.</p>
      <p>El precio es el doble de cables. Es el gasto que mejor se explica el día de la avería.</p>`,
      k: ['Un cable a cada uno.', 'Un cable entre ellos.', 'Por conductos distintos.'],
      rel: ['unico', 'calle'], les: 5, dg: DG.gemelos,
    },
    {
      id: 'calle', sec: 3, t: 'Dos salidas', s: 'Dos cortafuegos y dos operadores.',
      cap: 'Uno trabaja y el otro copia.',
      b: `<p>El cortafuegos recuerda las conexiones abiertas. Si el segundo no las conoce, <b>se cortan todas</b> al cambiar.</p>
      <p>Por eso se las van copiando.</p>`,
      k: ['Estado sincronizado.', 'Operadores por calles distintas.', 'Comprobar que hay Internet.'],
      rel: ['gemelos', 'negar'], les: 9, dg: DG.calle,
    },
    {
      id: 'resumen', sec: 3, t: 'Una ruta por edificio', s: 'Cinco líneas que son una.',
      cap: 'Aulas, resumida en su /21.',
      b: `<p>Es el premio a haber repartido bien. En el router del edificio: <code>area 10 range</code>.</p>
      <p>Menos rutas, menos cálculo, y <b>averías que no se propagan</b>.</p>`,
      k: ['En el borde del área.', 'Direcciones seguidas.', 'De 16 a 4.'],
      rel: ['bloque', 'tramos'], les: 6, dg: DG.resumen,
    },
    {
      id: 'simulacro', sec: 3, t: 'El simulacro', s: 'Romper a propósito, y mirar.',
      cap: 'Qué se nota con cada avería.',
      b: `<p>El respaldo que nadie ha probado <b>suele fallar</b>: el cable estaba en el puerto apagado, o la ruta, a medias.</p>
      <p>Se hace con la gente avisada, y con alguien delante del equipo.</p>`,
      k: ['Uno por uno.', 'Antes de estrenar.', 'Y cada año.'],
      rel: ['unico', 'cambio'], les: 5, dg: DG.simulacro,
    },
    {
      id: 'copia', sec: 3, t: 'Copias de la configuración', s: 'Cada noche, sola.',
      cap: 'Con historia y en otro sitio.',
      b: `<p>Los equipos cuestan dinero. Las configuraciones, <b>semanas de trabajo</b>.</p>
      <p>Con historia puedes contestar a la pregunta que más averías resuelve: ¿qué cambió ayer?</p>`,
      k: ['Automática.', 'Con historia.', 'Fuera del edificio.'],
      rel: ['papel', 'cambio'], les: 10, dg: DG.copia,
    },
    {
      id: 'matriz', sec: 4, t: 'La tabla de permisos', s: 'Quién, a dónde.',
      cap: 'Una hoja que entiende cualquiera.',
      b: `<p>Primero se escribe y se discute la tabla. Las reglas salen después, <b>casi solas</b>.</p>
      <p>La base de datos solo aparece para Gestión: los demás llegan a sus datos a través de la web.</p>`,
      k: ['Grupos, no direcciones.', 'Los huecos son la seguridad.', 'Que la firme alguien.'],
      rel: ['negar', 'papel'], les: 8, dg: DG.matriz,
    },
    {
      id: 'negar', sec: 4, t: 'Cerrado, menos lo pedido', s: 'El permiso se pide.',
      cap: 'El principio del cortafuegos.',
      b: `<p>La regla del final decide el carácter de la red. Con <code>policy drop</code>, <b>equivocarse es seguro</b>.</p>
      <p>Empieza en modo apuntar, mira qué tiraría, y luego ciérralo.</p>`,
      k: ['policy drop.', 'Dejar volver lo empezado.', 'Mirar los registros.'],
      rel: ['matriz', 'calle'], les: 8, dg: DG.negar,
    },
    {
      id: 'plantilla', sec: 4, t: 'La plantilla del puerto', s: 'Lo mismo en los 800.',
      cap: 'Cinco protecciones por puerto.',
      b: `<p>La seguridad de capa 2 falla por <b>el puerto que se quedó sin poner</b>. Con plantilla no hay excepciones escondidas.</p>
      <p>Los puertos sin uso, apagados y en una VLAN vacía.</p>`,
      k: ['Una plantilla.', 'En todos.', 'Las excepciones, apuntadas.'],
      rel: ['relay', 'vigilar'], les: 10, dg: DG.plantilla,
    },
    {
      id: 'vigilar', sec: 4, t: 'Enterarse antes', s: 'Hora, registros y gráficas.',
      cap: 'Tres servicios pequeños.',
      b: `<p>La red avisa mucho antes de caerse: errores que suben, un ventilador, un enlace al 90 %.</p>
      <p>Hace falta <b>alguien que mire</b>, o algo que avise.</p>`,
      k: ['NTP lo primero.', 'Registros en un sitio.', 'Pocos avisos.'],
      rel: ['copia', 'plantilla'], les: 10, dg: DG.vigilar,
    },
    {
      id: 'cambio', sec: 4, t: 'Cambiar sin sustos', s: 'Copia, aviso y vuelta atrás.',
      cap: 'Cinco pasos, y uno para volver.',
      b: `<p>La mayoría de las caídas no son equipos rotos: son <b>cambios</b>.</p>
      <p>En un router remoto, <code>reload in 10</code> antes de tocar: si te quedas fuera, vuelve solo.</p>`,
      k: ['Con vuelta atrás escrita.', 'A una hora tranquila.', 'Uno cada vez.'],
      rel: ['fases', 'simulacro'], les: 11, dg: DG.cambio,
    },
    {
      id: 'papel', sec: 4, t: 'El documento', s: 'La red, por escrito.',
      cap: 'Cinco hojas, y para qué sirve cada una.',
      b: `<p>No hace falta que sea bonito. Hace falta que <b>sea verdad</b> y que se encuentre.</p>
      <p>Actualizarlo es parte del cambio, no algo para después.</p>`,
      k: ['Corto y al día.', 'Con fecha.', 'Al lado de las copias.'],
      rel: ['matriz', 'copia'], les: 11, dg: DG.papel,
    },
  ],
};
