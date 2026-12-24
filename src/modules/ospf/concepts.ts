// Módulo 22: OSPF. Fichas de concepto con diagramas.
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
const zone = (x: number, y: number, w: number, h: number, t: string, c: string, s = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${SHEET}" stroke="${c}" stroke-width="2" stroke-dasharray="6 5"/>` + G.t(x + w / 2, y + (s ? h / 2 - 2 : h / 2 + 5), t, { s: 13, w: 700, c }) + (s ? G.t(x + w / 2, y + h / 2 + 14, nb(s), { f: FONT.m, s: 10, c: SOFT }) : '');
const pill = (x: number, y: number, t: string, c: string, w = 92) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="12" fill="${c}"/>` + G.t(x + w / 2, y + 16.5, nb(t), { f: FONT.m, s: 11, w: 700, c: '#fff' });
/** un router redondo, como en el grafo de Dijkstra */
const node = (x: number, y: number, t: string, s = '', c = DARK) =>
  `<circle cx="${x}" cy="${y}" r="24" fill="${c}"/>` + G.t(x, s ? y : y + 5, t, { f: FONT.d, s: 14, w: 700, c: '#fff' }) + (s ? G.t(x, y + 14, s, { f: FONT.m, s: 10.5, w: 700, c: '#fff' }) : '');
/** cable entre dos nodos con su coste en medio */
const link = (x1: number, y1: number, x2: number, y2: number, t = '', c = INK, o: { w?: number; d?: boolean } = {}) =>
  `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${o.w ?? 3}" fill="none"${o.d ? ' stroke-dasharray="7 6"' : ''}/>` +
  (t ? `<rect x="${(x1 + x2) / 2 - (t.length * 7 + 12) / 2}" y="${(y1 + y2) / 2 - 10}" width="${t.length * 7 + 12}" height="20" rx="6" fill="${SHEET}" stroke="${c}" stroke-width="1.3"/>` + G.t((x1 + x2) / 2, (y1 + y2) / 2 + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c }) : '');

const DG: Record<string, () => string> = {
  dinamico: () =>
    G.svg(248, 'Con rutas estáticas se escribe cada red en cada router; con OSPF, dos líneas por router y ellos se cuentan el resto',
      tbl(20, 14, [180, 210, 210], [['', 'estáticas', 'OSPF'], ['se escribe', 'cada red, en cada router', 'dos líneas por router'], ['una red nueva', 'tocar todos', 'aparece sola'], ['se corta un cable', 'se queda cortado', 'busca otro camino'], ['para qué', 'redes pequeñas, la salida', 'varios routers con anillos']], { h: 30, hi: [3] }) +
      note(194, 'Los routers se cuentan lo que saben, y se corrigen solos.') +
      sub(218, 'Se combinan: lo normal es una estática a Internet y OSPF por dentro.')),
  estado: () =>
    G.svg(262, 'Vector distancia: cada router solo sabe lo que le cuenta el vecino. Estado de enlace: cada router tiene el mapa entero',
      zone(20, 14, 290, 150, '', WARN) + zone(330, 14, 290, 150, '', OK) +
      G.t(165, 38, 'Vector distancia (RIP)', { s: 13, w: 700, c: INK }) + G.t(475, 38, 'Estado de enlace (OSPF)', { s: 13, w: 700, c: INK }) +
      node(70, 105, 'R1') + node(165, 105, 'R2') + node(260, 105, 'R3') + link(94, 105, 141, 105) + link(189, 105, 236, 105) + G.t(165, 152, '«por mí, a 2 saltos»', { s: 12, c: SOFT }) +
      node(400, 82, 'R1') + node(550, 82, 'R3') + node(475, 124, 'R2') + link(424, 82, 526, 82) + link(420, 95, 455, 112) + link(530, 95, 495, 112) + G.t(400, 152, 'todos ven esto', { s: 12, c: SOFT }) +
      note(196, 'RIP cree lo que le dice el de al lado. OSPF ve la red entera y calcula.') +
      sub(220, 'Por eso OSPF converge antes y no hace bucles dentro de un área.') +
      sub(244, 'A cambio, usa más memoria y más procesador.')),
  distancia: () =>
    G.svg(262, 'Distancia administrativa: conectada 0, estática 1, OSPF 110, RIP 120; si dos orígenes ofrecen la misma red gana la menor',
      tbl(120, 14, [240, 160], [['origen', 'distancia'], ['conectada', '0'], ['estática', '1'], ['EIGRP', '90'], ['OSPF', '110'], ['RIP', '120']], { h: 28, hi: [4] }) +
      note(208, 'La misma red por dos sitios: gana la distancia más baja.') +
      sub(232, 'Una estática olvidada tapa a OSPF, aunque lleve por un camino malo.') +
      sub(254, 'Antes de eso manda siempre el prefijo más largo (módulo 16).')),
  network: () =>
    G.svg(262, 'La orden network elige interfaces: con 10.34.0.0 0.0.255.255 entra la que empieza por 10.34 y queda fuera la de Internet',
      darkCode(20, 14, 600, [['router ospf 1', '#9fc3ff'], [' router-id 4.4.4.4'], [' network 10.34.0.0 0.0.255.255 area 0', '#9fe0b5']], 11.5) +
      tbl(20, 98, [150, 200, 250], [['interfaz', 'IP', '¿cae en el network?'], ['Gi0/0', '10.34.254.4', 'sí: área 0'], ['Gi0/1', '203.0.113.2', 'no: fuera de OSPF']], { h: 28, good: [1] }) +
      note(214, 'No anuncia «esa red»: dice qué interfaces entran, y en qué área.') +
      sub(238, 'Lo que se anuncia es la red de cada interfaz, con su máscara.')),
  rid: () =>
    G.svg(262, 'El router-id es el nombre del router en OSPF: el puesto a mano; si no, la loopback más alta; si no, la IP más alta',
      tbl(70, 14, [90, 410], [['orden', 'de dónde sale'], ['1º', 'router-id puesto a mano: 1.1.1.1'], ['2º', 'la IP más alta de sus loopback'], ['3º', 'la IP más alta de sus otras interfaces']], { h: 26, hi: [1] }) +
      darkCode(70, 132, 500, [['R1(config-router)# router-id 1.1.1.1', '#9fe0b5'], ['% OSPF: Reload or use "clear ip ospf process" command,'], ['  for this to take effect']], 11) +
      note(226, 'Es un nombre con forma de IP. No tiene que existir en ninguna parte.') +
      sub(248, 'Repetido en dos routers, el mapa se vuelve loco: ponlos siempre a mano.')),
  hello: () =>
    G.svg(262, 'Qué lleva un hello y qué tiene que coincidir: área, red y máscara, temporizadores y autenticación; el router-id, en cambio, tiene que ser distinto',
      tbl(20, 14, [230, 160, 210], [['en el hello', 'los dos', 'si no'], ['área', 'iguales', 'no hay vecino'], ['red y máscara', 'iguales', 'no hay vecino'], ['hello y dead', 'iguales', 'no hay vecino'], ['clave', 'iguales', 'no hay vecino'], ['router-id', 'DISTINTOS', 'no hay vecino']], { h: 27, hi: [5] }) +
      note(204, 'Cada 10 s, a 224.0.0.5: «soy tal, en el área tal».') +
      sub(228, 'El número de proceso (ospf 1) no viaja: puede ser distinto.') +
      sub(250, 'debug ip ospf hello dice qué es lo que no encaja.')),
  estados: () => {
    const S: [string, string, string][] = [['DOWN', 'nada', MUTE], ['INIT', 'le oigo', WARN], ['2-WAY', 'nos oímos', ACC], ['EXSTART', 'quién empieza', WARN], ['LOADING', 'pido lo que falta', WARN], ['FULL', 'mismo mapa', OK]];
    return G.svg(222, 'Los estados de un vecino: Down, Init, 2-Way, ExStart y Exchange, Loading y Full',
      S.map(([t, s, c], i) => pill(14 + i * 104, 40, t, c, 86) + G.t(57 + i * 104, 84, s, { s: 11, c: SOFT }) + (i < 5 ? arrow(101 + i * 104, 52, 116 + i * 104, 52, INK) : '')).join('') +
      note(130, 'Se queda en FULL si todo va bien. En 2-WAY, entre dos DROTHER, también es normal.') +
      sub(154, 'Parado en INIT: él no me oye a mí (una ACL, un cable a medias).') +
      sub(178, 'Parado en EXSTART: casi siempre, la MTU no es la misma en los dos lados.') +
      sub(202, 'Si no aparece ni en la lista: área, tiempos, red o clave.'));
  },
  dr: () =>
    G.svg(282, 'Sin portavoz, cinco routers en un switch forman diez parejas; con DR y BDR cada uno solo se sincroniza con esos dos',
      (() => {
        const P = (cx: number) => [0, 1, 2, 3, 4].map((i) => [cx + 88 * Math.cos((i * 72 - 90) * Math.PI / 180), 112 + 80 * Math.sin((i * 72 - 90) * Math.PI / 180)] as const);
        const a = P(160), b = P(480);
        let o = '';
        for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) o += link(a[i][0], a[i][1], a[j][0], a[j][1], '', LINE, { w: 2 }) + (i < 2 ? link(b[i][0], b[i][1], b[j][0], b[j][1], '', i ? WARN : OK, { w: 2 }) : '');
        return o + a.map(([x, y], i) => node(x, y, 'R' + (i + 1))).join('') + b.map(([x, y], i) => node(x, y, ['DR', 'BDR', 'R3', 'R4', 'R5'][i], '', i === 0 ? OK : i === 1 ? WARN : DARK)).join('');
      })() +
      G.t(160, 222, 'todos con todos: 10', { s: 12, w: 700, c: SOFT }) + G.t(480, 222, 'con portavoz y suplente: 7', { s: 12, w: 700, c: SOFT }) +
      note(250, 'El DR habla en nombre de la red. El BDR está listo por si cae.') +
      sub(272, 'Con 20 routers en el switch serían 190 parejas; así son 37.')),
  eleccion: () =>
    G.svg(262, 'Elección del DR: primero la prioridad más alta, después el router-id más alto; la prioridad 0 no participa y no hay apropiación',
      tbl(70, 14, [120, 130, 250], [['prioridad', 'router-id', 'resultado'], ['100', '1.1.1.1', 'DR: más prioridad'], ['1', '5.5.5.5', 'BDR: empata, más router-id'], ['1', '4.4.4.4', 'DROTHER'], ['0', '9.9.9.9', 'nunca']], { h: 29, good: [1], hi: [2], bad: [4] }) +
      note(192, 'Si ya hay DR, sigue siéndolo aunque llegue otro mejor.') +
      sub(216, 'Para cambiarlo hay que reiniciar el proceso del que está: clear ip ospf process.') +
      sub(240, 'Al caer el DR sube el BDR, no el de más prioridad.')),
  p2p: () =>
    G.svg(236, 'En un cable directo entre dos routers no hace falta DR: se configura como point-to-point en los dos lados',
      dark(90, 26, 110, 'R1', '10.34.255.1') + dark(440, 26, 110, 'R2', '10.34.255.2') + link(200, 48, 440, 48, 'un /30') +
      darkCode(90, 92, 460, [['interface GigabitEthernet0/0', '#9fc3ff'], [' ip ospf network point-to-point', '#9fe0b5']], 11.5) +
      note(172, 'Sin elección: vecinos antes, y una LSA menos.') +
      sub(196, 'En Ethernet, IOS elige DR aunque solo haya dos routers.') +
      sub(220, 'En los dos lados: si solo lo pones en uno, llegan a FULL pero no hay rutas por ahí.')),
  pasiva: () =>
    G.svg(262, 'Una interfaz pasiva anuncia su red pero no manda hello: donde hay usuarios nadie puede hacerse vecino',
      dark(230, 20, 180, 'R3') + box(30, 24, 120, 'R1') + box(490, 24, 130, 'aulas', '10.34.10.0/24', WARN) + arrow(228, 42, 154, 42, OK, 'hello') + link(410, 42, 490, 42, '', LINE) + G.bad(450, 42, 10) +
      darkCode(110, 92, 420, [['router ospf 1', '#9fc3ff'], [' passive-interface GigabitEthernet0/1', '#9fe0b5']], 11.5) +
      note(172, 'La red sigue en el mapa. Lo que se calla son los hello.') +
      sub(196, 'Sin esto, un portátil con software de router se hace vecino y anuncia lo que quiera.') +
      sub(220, 'Más seguro: passive-interface default, y no passive-interface donde hay routers.')),
  clave: () =>
    G.svg(262, 'Autenticación: la misma clave en los dos lados, como firma en cada paquete',
      darkCode(20, 14, 600, [['interface GigabitEthernet0/2', '#9fc3ff'], [' ip ospf authentication message-digest'], [' ip ospf message-digest-key 1 md5 CampusUMCC', '#9fe0b5']], 11.5) +
      note(126, 'Cada paquete va firmado. Sin la clave, no encaja y no hay vecino.') +
      sub(150, 'Para donde no puedes ser pasivo: las redes que unen routers.') +
      sub(174, 'La misma clave y el mismo número (1) en todos los de esa red.') +
      sub(198, 'MD5 ya es viejo: los equipos nuevos permiten SHA con key-chain.') +
      sub(222, 'Firma, no cifra: el contenido se sigue viendo.')),
  lsa: () =>
    G.svg(272, 'Los tipos de LSA: 1 la escribe cada router, 2 el DR, 3 el ABR con redes de otras áreas, 4 el ABR para llegar al ASBR, 5 el ASBR con rutas externas',
      tbl(20, 14, [60, 130, 270, 140], [['tipo', 'la escribe', 'dice', 'llega a'], ['1', 'cada router', 'soy yo, y estos son mis enlaces', 'su área'], ['2', 'el DR', 'en esta red estamos estos', 'su área'], ['3', 'el ABR', 'en otra área está esta red', 'el área vecina'], ['4', 'el ABR', 'por aquí se va al ASBR', 'el área vecina'], ['5', 'el ASBR', 'fuera de OSPF está esta red', 'todas']], { h: 29, hi: [1, 2] }) +
      note(222, 'Los tipos 1 y 2 son el mapa. Los demás, solo listas de redes.') +
      sub(246, 'Se ven con show ip ospf database.')),
  lsdb: () =>
    G.svg(254, 'La LSDB es la colección de todas las LSA de un área: igual en todos los routers; la tabla de rutas de cada uno es distinta',
      [0, 1, 2].map((i) => dark(40 + i * 200, 18, 160, 'R' + (i + 1)) + `<rect x="${40 + i * 200}" y="74" width="160" height="34" rx="8" fill="${ACC_T}" stroke="${ACC}" stroke-width="1.5"/>` + G.t(120 + i * 200, 96, 'el mismo mapa', { s: 12, w: 700, c: ACC_D }) + arrow(120 + i * 200, 110, 120 + i * 200, 134, INK) + `<rect x="${40 + i * 200}" y="136" width="160" height="34" rx="8" fill="${SHEET}" stroke="${LINE}" stroke-width="1.5"/>` + G.t(120 + i * 200, 158, `la tabla de R${i + 1}`, { s: 12, w: 700, c: INK })).join('') +
      note(204, 'El mapa es igual en todos. Las rutas, no: cada uno mira desde su sitio.') +
      sub(228, 'Cada LSA lleva número de secuencia (gana la nueva) y se repite cada 30 minutos.')),
  inundar: () =>
    G.svg(252, 'Inundación: al cambiar un enlace, el router escribe una LSA nueva y cada vecino la guarda y la pasa a los suyos',
      node(80, 80, 'R3', '', BAD) + node(240, 80, 'R1', '', WARN) + node(400, 40, 'R2', '', WARN) + node(400, 124, 'R5', '', WARN) + node(560, 124, 'R6', '', WARN) +
      arrow(106, 80, 212, 80, ACC, 'LSA') + arrow(266, 74, 374, 46, ACC, 'LSA') + arrow(266, 88, 374, 118, ACC) + arrow(426, 124, 534, 124, ACC, 'LSA') +
      note(180, 'Quien la recibe la guarda, contesta que la tiene y la pasa.') +
      sub(204, 'Si ya la tenía (misma secuencia), no la repite: así no da vueltas.') +
      sub(228, 'Después, cada uno recalcula. En un área pequeña, menos de un segundo.')),
  coste: () =>
    G.svg(268, 'El coste es la referencia entre el ancho de banda: con la referencia de fábrica, 100 Mb, un gigabit y diez gigabits cuestan lo mismo',
      tbl(20, 14, [180, 210, 210], [['cable', 'referencia 100', 'referencia 10000'], ['10 Mb/s', '10', '1000'], ['100 Mb/s', '1', '100'], ['1 Gb/s', '1', '10'], ['10 Gb/s', '1', '1']], { h: 30, hi: [2, 3, 4] }) +
      note(194, 'Coste = referencia ÷ ancho de banda, y nunca menos de 1.') +
      sub(218, 'De fábrica, uno de 100 Mb/s cuesta igual que uno de 10 Gb/s.') +
      sub(242, 'auto-cost reference-bandwidth 10000, y en TODOS los routers.')),
  spf: () =>
    G.svg(282, 'Dijkstra desde R2: a R3 hay cable directo de coste 10, pero por R1 cuesta 2',
      link(130, 60, 320, 130, '1', OK, { w: 6 }) + link(130, 200, 320, 130, '1', OK, { w: 6 }) + link(130, 60, 130, 200, '10', SOFT, { d: true }) + link(320, 130, 510, 60, '1', OK, { w: 6 }) + link(320, 130, 510, 200, '1', OK, { w: 6 }) +
      node(130, 60, 'R2', '0') + node(320, 130, 'R1', '1', OK) + node(130, 200, 'R3', '2', OK) + node(510, 60, 'R4', '2', OK) + node(510, 200, 'R5', '2', OK) +
      note(250, 'Siempre entra el más barato en total: a R3, por R1 (2) y no directo (10).') +
      sub(272, 'Cada router hace su propio árbol, con él mismo en la raíz.')),
  ecmp: () =>
    G.svg(244, 'Si dos caminos cuestan lo mismo, los dos van a la tabla y el tráfico se reparte',
      node(90, 80, 'R2') + node(320, 36, 'R1') + node(320, 124, 'R3') + node(550, 80, 'R5') + link(114, 75, 296, 40, '5', OK, { w: 4 }) + link(114, 85, 296, 120, '5', OK, { w: 4 }) + link(344, 40, 526, 75, '5', OK, { w: 4 }) + link(344, 120, 526, 85, '5', OK, { w: 4 }) +
      note(176, 'Mismo coste, dos siguientes saltos: se usan los dos.') +
      sub(200, 'Se reparte por conversación, no por paquete: no llegan desordenados.') +
      sub(224, 'IOS usa hasta 4 caminos iguales de fábrica (maximum-paths).')),
  convergencia: () =>
    G.svg(262, 'Lo que tarda en notarse una caída: cable directo, al momento; con un switch en medio, el dead interval; con hello de 1 segundo, 4; con BFD, menos de uno',
      tbl(20, 14, [330, 270], [['cómo se entera', 'cuánto tarda'], ['cable directo: cae la interfaz', 'al momento'], ['switch en medio, de fábrica', '40 s (dead)'], ['switch en medio, hello-interval 1', '4 s'], ['con BFD', 'menos de 1 s']], { h: 30, good: [1, 4], bad: [2] }) +
      note(194, 'Calcular es rápido. Lo lento es enterarse.') +
      sub(218, 'El hello se cambia en todos los de esa red a la vez: si no, dejan de ser vecinos.') +
      sub(242, 'Y mientras tanto, lo que va por ahí se pierde.')),
  areas: () =>
    G.svg(272, 'Las áreas se cuelgan del área 0; los ABR tienen un pie en cada una y el ASBR trae rutas de fuera',
      zone(210, 20, 220, 110, '', ACC) + zone(20, 20, 150, 110, '', WARN) + zone(470, 20, 150, 110, '', WARN) +
      G.t(320, 44, 'área 0', { s: 13, w: 700, c: ACC_D }) + G.t(80, 44, 'área 2', { s: 13, w: 700, c: INK }) + G.t(560, 44, 'área 1', { s: 13, w: 700, c: INK }) +
      link(95, 90, 190, 90) + link(190, 90, 320, 90) + link(320, 90, 450, 90) + link(450, 90, 545, 90) + link(320, 114, 320, 158) +
      node(80, 90, 'R7') + node(190, 90, 'ABR', '', ACC) + node(320, 90, 'ASBR', '', BAD) + node(450, 90, 'ABR', '', ACC) + node(560, 90, 'R6') + G.t(320, 176, 'Internet', { s: 12.5, w: 700, c: BAD }) +
      note(208, 'Dentro del área, el mapa entero. De las demás, la lista de redes.') +
      sub(232, 'Todas tocan el área 0, y de una a otra se pasa siempre por ella.') +
      sub(256, 'Un cable que se cae en el área 1 no hace recalcular a la 2.')),
  resumen: () =>
    G.svg(252, 'El ABR resume: las dos redes de la sede salen del área 1 como un solo /23',
      box(20, 30, 150, '10.34.60.0/24', undefined, WARN) + box(20, 80, 150, '10.34.61.0/24', undefined, WARN) + dark(235, 46, 150, 'R5', 'ABR', 52) + box(460, 56, 160, '10.34.60.0/23', undefined, OK) +
      arrow(172, 47, 232, 62) + arrow(172, 97, 232, 82) + arrow(388, 73, 457, 73, OK) +
      darkCode(110, 130, 420, [['area 1 range 10.34.60.0 255.255.254.0', '#9fe0b5']], 11.5) +
      note(192, 'Fuera del área solo se ve una línea, aunque dentro haya muchas.') +
      sub(216, 'Lleva la máscara normal, no la wildcard. Y solo funciona en el ABR.') +
      sub(238, 'Para poder resumir, las redes de cada sede tienen que ir seguidas (módulo 11).')),
  codigos: () =>
    G.svg(262, 'Los códigos en la tabla: O de la misma área, O IA de otra área, O E1 y O E2 de fuera; se prefieren en ese orden',
      tbl(20, 14, [90, 260, 250], [['código', 'de dónde viene', 'coste'], ['O', 'la misma área', 'todo el camino'], ['O IA', 'otra área', 'todo el camino'], ['O E1', 'fuera de OSPF', 'el de fuera más el camino'], ['O E2', 'fuera de OSPF', 'solo el de fuera']], { h: 30, hi: [1] }) +
      note(194, 'Se prefieren en ese orden, aunque el coste diga otra cosa.') +
      sub(218, 'O*E2 0.0.0.0/0: la ruta por defecto que reparte el ASBR.') +
      sub(242, 'Lo de fuera entra como E2 si no dices nada.')),
  defecto: () =>
    G.svg(252, 'default-information originate: el router del borde reparte su ruta por defecto y llega a todos como O*E2',
      box(20, 34, 110, 'Internet', undefined, BAD) + dark(200, 24, 120, 'R4', 'ASBR', 52) + box(400, 14, 220, 'R1: O*E2 0.0.0.0/0') + box(400, 58, 220, 'R6: O*E2 0.0.0.0/0') + arrow(198, 50, 134, 50, BAD) + arrow(322, 44, 396, 32, OK) + arrow(322, 58, 396, 74, OK) +
      darkCode(20, 108, 600, [['ip route 0.0.0.0 0.0.0.0 203.0.113.1'], ['router ospf 1', '#9fc3ff'], [' default-information originate', '#9fe0b5']], 11.5) +
      note(206, 'Una ruta a mano en un router, y salida para todos.') +
      sub(230, 'Si R4 pierde la suya, deja de anunciarla (salvo que pongas always).')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Routing dinámico', 'Vecinos', 'El mapa', 'Coste y caminos', 'Áreas y salida'],
  items: [
    {
      id: 'dinamico', sec: 0, t: 'Rutas que se aprenden', s: 'Los routers se cuentan las redes y se corrigen solos.',
      cap: 'Estáticas o dinámicas.',
      b: `<p>Con rutas <b>estáticas</b>, alguien escribe cada red en cada router y las cambia cuando algo cambia. Con <b>routing dinámico</b>, los routers hablan entre ellos, aprenden las redes de los demás y buscan otro camino si uno se corta.</p>
      <p><b>OSPF</b> es el más usado dentro de una organización: es estándar, así que mezcla marcas, y converge rápido.</p>`,
      k: ['Se cuentan las redes.', 'Buscan otro camino.', 'OSPF: estándar.'],
      rel: ['estado', 'distancia'], les: 0, dg: DG.dinamico,
    },
    {
      id: 'estado', sec: 0, t: 'Estado de enlace', s: 'Cada router tiene el mapa entero, no solo lo que dice el vecino.',
      cap: 'OSPF frente a RIP.',
      b: `<p>En un protocolo de <b>vector distancia</b> (RIP), cada router cuenta a su vecino «por mí se llega a tal red en 2 saltos». El vecino se lo cree sin ver más allá.</p>
      <p>En uno de <b>estado de enlace</b> (OSPF, IS-IS), cada router cuenta <b>qué enlaces tiene</b>, y todos juntan el mapa completo. Cada uno calcula por su cuenta, así que se equivocan menos y reaccionan antes.</p>`,
      k: ['RIP: rumores.', 'OSPF: el mapa.', 'Cada uno calcula.'],
      rel: ['lsdb', 'spf'], les: 2, dg: DG.estado,
    },
    {
      id: 'distancia', sec: 0, t: 'Distancia administrativa', s: 'Cuánto se fía el router de cada origen: OSPF, 110.',
      cap: '[110/3].',
      b: `<p>Si dos orígenes ofrecen <b>la misma red</b>, gana el de <b>distancia administrativa</b> más baja: conectada 0, estática 1, OSPF 110. En la tabla sale así: <code>[110/3]</code>, distancia 110 y coste 3.</p>
      <p>Es útil para rutas de reserva (una estática con distancia 200), y una trampa clásica: una estática olvidada tapa a OSPF.</p>`,
      k: ['Menor, mejor.', 'Estática 1, OSPF 110.', 'Ojo con las olvidadas.'],
      rel: ['dinamico', 'coste'], les: 3, dg: DG.distancia,
    },
    {
      id: 'network', sec: 0, t: 'La orden network', s: 'Elige interfaces, no anuncia redes.',
      cap: 'router ospf 1.',
      b: `<p><code>network 10.34.0.0 0.0.255.255 area 0</code> dice: «las interfaces cuya IP caiga aquí participan en OSPF, en el área 0». Lleva <b>wildcard</b>, como las ACL. Si una interfaz cae en dos, gana el más concreto.</p>
      <p>También se puede decir en la propia interfaz: <code>ip ospf 1 area 0</code>. El número de proceso es solo un nombre local.</p>`,
      k: ['Elige interfaces.', 'Con wildcard.', 'O en la interfaz.'],
      rel: ['rid', 'pasiva'], les: 0, dg: DG.network,
    },
    {
      id: 'rid', sec: 0, t: 'El router-id', s: 'El nombre del router en OSPF, con forma de IP.',
      cap: 'Siempre a mano.',
      b: `<p>Cada router firma sus LSA con un <b>router-id</b>. Si no lo pones, usa la IP más alta de sus loopback o, si no tiene, la más alta de sus interfaces. Ponlo a mano: <code>router-id 1.1.1.1</code>.</p>
      <p>Solo se cambia al reiniciar el proceso (<code>clear ip ospf process</code>). Y <b>nunca</b> repetido: dos routers con el mismo nombre rompen el mapa.</p>`,
      k: ['Forma de IP.', 'A mano y único.', 'Cambia al reiniciar.'],
      rel: ['network', 'eleccion'], les: 0, dg: DG.rid,
    },
    {
      id: 'hello', sec: 1, t: 'Hello', s: 'El saludo que descubre y vigila a los vecinos.',
      cap: 'Cada 10 segundos.',
      b: `<p>Cada router manda un <b>hello</b> por sus interfaces OSPF a <code>224.0.0.5</code>. Si dos se oyen y coinciden <b>área</b>, <b>red y máscara</b>, <b>hello y dead</b> y <b>clave</b>, se hacen vecinos.</p>
      <p>El hello también vigila: si en el <b>dead interval</b> (40 s) no llega ninguno, el vecino se da por muerto.</p>`,
      k: ['A 224.0.0.5.', 'Tienen que encajar.', 'Dead: 4 × hello.'],
      rel: ['estados', 'convergencia'], les: 1, dg: DG.hello,
    },
    {
      id: 'estados', sec: 1, t: 'Los estados', s: 'De Down a Full, y qué significa quedarse a medias.',
      cap: 'Diagnóstico.',
      b: `<p>Un vecino pasa por <b>Init</b> (le oigo), <b>2-Way</b> (nos oímos), <b>ExStart</b> y <b>Exchange</b> (nos contamos qué LSA tenemos), <b>Loading</b> (pido las que faltan) y <b>Full</b> (el mismo mapa).</p>
      <p>Dónde se para dice qué falla. En ExStart, la <b>MTU</b>. En Init, solo se oye en un sentido. En 2-Way entre dos DROTHER, nada: es así.</p>`,
      k: ['Full: bien.', 'ExStart: MTU.', '2-Way: puede ser normal.'],
      rel: ['hello', 'dr'], les: 1, dg: DG.estados,
    },
    {
      id: 'dr', sec: 1, t: 'DR y BDR', s: 'Un portavoz y un suplente en cada red con varios routers.',
      cap: 'Menos parejas.',
      b: `<p>En un switch con muchos routers, sincronizarse todos con todos sería un exceso. Se elige un <b>DR</b> (portavoz) y un <b>BDR</b> (suplente): los demás solo llegan a Full con ellos dos.</p>
      <p>El DR escribe además la LSA de la red (tipo 2). No pasa el tráfico por él: solo la información.</p>`,
      k: ['DR: portavoz.', 'BDR: suplente.', 'El tráfico no pasa por él.'],
      rel: ['eleccion', 'p2p'], les: 6, dg: DG.dr,
    },
    {
      id: 'eleccion', sec: 1, t: 'Cómo se elige', s: 'Prioridad, luego router-id. Y el puesto no se quita.',
      cap: 'Sin apropiación.',
      b: `<p>Gana la <b>prioridad</b> más alta de la interfaz (de fábrica 1, de 0 a 255) y, si empatan, el <b>router-id</b> más alto. Con prioridad 0 no se presenta.</p>
      <p>No hay <b>apropiación</b>: un router mejor que llega tarde espera. Al caer el DR sube el BDR. Para forzar el cambio, se reinicia el proceso del que está.</p>`,
      k: ['Prioridad y router-id.', '0: nunca.', 'El puesto se respeta.'],
      rel: ['dr', 'rid'], les: 6, dg: DG.eleccion,
    },
    {
      id: 'p2p', sec: 1, t: 'Point-to-point', s: 'En un cable de dos no hace falta portavoz.',
      cap: 'Sin elección.',
      b: `<p>En Ethernet, IOS elige DR aunque solo haya dos routers. En un cable directo sobra: con <code>ip ospf network point-to-point</code> en <b>los dos lados</b> se hacen vecinos antes y el mapa queda más limpio.</p>`,
      k: ['Cables de dos.', 'En los dos lados.', 'Más rápido.'],
      rel: ['dr'], dg: DG.p2p,
    },
    {
      id: 'pasiva', sec: 1, t: 'Interfaz pasiva', s: 'Anuncia la red, pero no busca vecinos.',
      cap: 'Donde hay usuarios.',
      b: `<p><code>passive-interface</code> hace que una interfaz <b>deje de mandar y escuchar hello</b>, pero su red se sigue anunciando. Es lo que toca en las redes con PC: ahí no hay routers con los que hablar.</p>
      <p>Sin ella, cualquiera con un portátil y software de router se hace vecino y anuncia lo que quiera.</p>`,
      k: ['Sin hello.', 'La red se anuncia.', 'En redes de usuarios.'],
      rel: ['clave', 'network'], les: 9, dg: DG.pasiva,
    },
    {
      id: 'clave', sec: 1, t: 'Autenticación', s: 'Una clave compartida para que no se cuele nadie.',
      cap: 'Entre routers.',
      b: `<p>Donde sí tiene que haber vecinos, se pone <b>autenticación</b>: cada paquete OSPF va firmado con una clave que comparten los routers de esa red. Quien no la tiene, no encaja.</p>
      <p>Firma, no cifra: impide que alguien se cuele, no que lo lea.</p>`,
      k: ['Misma clave.', 'Firma, no cifra.', 'En la troncal.'],
      rel: ['pasiva', 'hello'], les: 9, dg: DG.clave,
    },
    {
      id: 'lsa', sec: 2, t: 'Los tipos de LSA', s: 'Quién escribe cada trozo del mapa y hasta dónde llega.',
      cap: '1, 2, 3, 4 y 5.',
      b: `<p>La <b>tipo 1</b> la escribe cada router: sus enlaces y costes. La <b>tipo 2</b>, el DR: quién está en esa red. Juntas son el mapa del área.</p>
      <p>La <b>tipo 3</b> la escribe un ABR: redes de otras áreas. La <b>4</b> dice cómo llegar al ASBR y la <b>5</b>, qué hay fuera de OSPF.</p>`,
      k: ['1 y 2: el mapa.', '3: otra área.', '5: de fuera.'],
      rel: ['lsdb', 'codigos'], les: 2, dg: DG.lsa,
    },
    {
      id: 'lsdb', sec: 2, t: 'La LSDB', s: 'La colección de LSA, igual en todos los de un área.',
      cap: 'El mapa.',
      b: `<p>Cada router guarda todas las LSA de su área en la <b>LSDB</b>. Tiene que ser <b>idéntica</b> en todos: por eso cada LSA lleva un número de secuencia, y gana la más nueva.</p>
      <p>Un ABR guarda una LSDB por área. Se ve con <code>show ip ospf database</code>.</p>`,
      k: ['Igual en todos.', 'Una por área.', 'Gana la secuencia mayor.'],
      rel: ['lsa', 'inundar'], les: 2, dg: DG.lsdb,
    },
    {
      id: 'inundar', sec: 2, t: 'Inundación', s: 'Un cambio se cuenta a todos, de vecino en vecino.',
      cap: 'Al momento.',
      b: `<p>Cuando algo cambia, el router afectado escribe una LSA con un número más alto y la manda a sus vecinos. Cada uno la guarda, confirma y la pasa. Si ya la tenía, para ahí.</p>
      <p>No hay envíos periódicos de toda la tabla, como en RIP: solo cambios, y un repaso cada 30 minutos.</p>`,
      k: ['Solo los cambios.', 'Se confirma.', 'No da vueltas.'],
      rel: ['lsdb', 'convergencia'], les: 5, dg: DG.inundar,
    },
    {
      id: 'coste', sec: 3, t: 'El coste', s: 'Referencia entre ancho de banda. La de fábrica se ha quedado corta.',
      cap: 'Menos es mejor.',
      b: `<p>Cada salida cuesta <b>referencia ÷ ancho de banda</b>. La de fábrica son 100 Mb/s y el mínimo es 1: un cable de 100 Mb/s y uno de 10 Gb/s cuestan igual.</p>
      <p>Se arregla con <code>auto-cost reference-bandwidth</code>, el <b>mismo valor en todos</b>. O a mano, en un cable: <code>ip ospf cost 10</code>. El coste cuenta al <b>salir</b>, así que cada sentido puede tener el suyo.</p>`,
      k: ['Referencia ÷ Mb/s.', 'La misma en todos.', 'Cuenta al salir.'],
      rel: ['spf', 'ecmp'], les: 4, dg: DG.coste,
    },
    {
      id: 'spf', sec: 3, t: 'Dijkstra (SPF)', s: 'El árbol de caminos más baratos, desde uno mismo.',
      cap: 'El cálculo.',
      b: `<p>Con el mapa, cada router calcula el camino más barato a todos: empieza en él, y en cada paso añade el <b>candidato de menor coste total</b> y revisa si por él se llega mejor a los demás.</p>
      <p>El resultado es un árbol con él en la raíz. De ahí salen sus rutas.</p>`,
      k: ['Desde uno mismo.', 'El más barato, primero.', 'Un árbol por router.'],
      rel: ['coste', 'lsdb'], les: 3, dg: DG.spf,
    },
    {
      id: 'ecmp', sec: 3, t: 'Caminos iguales', s: 'Si dos cuestan lo mismo, se usan los dos.',
      cap: 'Reparto.',
      b: `<p>Cuando dos caminos empatan, los dos entran en la tabla y el tráfico se <b>reparte</b> (ECMP). Se reparte por conversación, para que los paquetes de una misma descarga no lleguen desordenados.</p>
      <p>Al hacer traceroute puedes ver caminos distintos: no es un fallo.</p>`,
      k: ['Mismo coste.', 'Por conversación.', 'No es un fallo.'],
      rel: ['coste'], dg: DG.ecmp,
    },
    {
      id: 'convergencia', sec: 3, t: 'Convergencia', s: 'Lo que tarda la red en enterarse y recolocarse.',
      cap: 'Enterarse es lo lento.',
      b: `<p><b>Converger</b> es que todos vuelvan a tener el mapa correcto y sus rutas al día. Si cae la interfaz, se nota al momento. Si hay un switch en medio, hay que esperar al <b>dead interval</b>: 40 segundos.</p>
      <p>Se acorta con hello más rápidos (en todos los de esa red) o con <b>BFD</b>, que detecta la caída en menos de un segundo.</p>`,
      k: ['Cable directo: ya.', 'Con switch: 40 s.', 'BFD: menos de 1 s.'],
      rel: ['hello', 'inundar'], les: 5, dg: DG.convergencia,
    },
    {
      id: 'areas', sec: 4, t: 'Áreas', s: 'Mapas más pequeños, unidos por el área 0.',
      cap: 'ABR y ASBR.',
      b: `<p>Un <b>área</b> es un grupo de routers con el mismo mapa. El área <b>0</b> es el centro y todas las demás la tocan. El <b>ABR</b> está en dos áreas y cuenta en cada una las redes de la otra; el <b>ASBR</b> trae rutas de fuera de OSPF.</p>
      <p>En una red de seis routers no hacen falta. Con decenas, o con sedes por enlaces flojos, sí.</p>`,
      k: ['Área 0: el centro.', 'ABR: en dos.', 'ASBR: lo de fuera.'],
      rel: ['resumen', 'lsa'], les: 7, dg: DG.areas,
    },
    {
      id: 'resumen', sec: 4, t: 'Resumir un área', s: 'El ABR cuenta muchas redes en una sola línea.',
      cap: 'area range.',
      b: `<p>En el ABR, <code>area 1 range 10.34.60.0 255.255.254.0</code> junta las redes de la sede en una. Las tablas de los demás se acortan y, si en la sede cae una red, fuera nadie recalcula.</p>
      <p>El ABR se deja a sí mismo una ruta a <b>Null0</b> para ese bloque: así lo que no exista se tira, y no hay bucles.</p>`,
      k: ['En el ABR.', 'Una línea.', 'Máscara normal.'],
      rel: ['areas'], les: 7, dg: DG.resumen,
    },
    {
      id: 'codigos', sec: 4, t: 'O, O IA, O E2', s: 'De dónde viene cada ruta de OSPF.',
      cap: 'En la tabla.',
      b: `<p><b>O</b>: de mi área. <b>O IA</b>: de otra área. <b>O E1</b> y <b>O E2</b>: de fuera de OSPF. En la E2, la de fábrica, el coste no aumenta por el camino; en la E1, sí.</p>
      <p>El router las prefiere en ese orden: una <code>O</code> gana a una <code>O IA</code> aunque cueste más.</p>`,
      k: ['O: mi área.', 'IA: otra.', 'E2: de fuera.'],
      rel: ['lsa', 'defecto'], les: 7, dg: DG.codigos,
    },
    {
      id: 'defecto', sec: 4, t: 'Repartir la salida', s: 'default-information originate en el router del borde.',
      cap: 'O*E2.',
      b: `<p>El router que sale a Internet tiene una ruta por defecto estática. Con <code>default-information originate</code> la reparte y a todos les llega como <code>O*E2 0.0.0.0/0</code>.</p>
      <p>Solo la anuncia <b>si la tiene</b>: si cae el enlace con el proveedor, desaparece de todo el campus. Con dos salidas, eso hace que se use la otra.</p>`,
      k: ['En el borde.', 'Llega a todos.', 'Si cae, se retira.'],
      rel: ['codigos', 'areas'], les: 8, dg: DG.defecto,
    },
  ],
};
