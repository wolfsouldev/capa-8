// Módulo 16: rutas estáticas. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, MUTE, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, GREY } from '../../kit/diagram';

type P = [number, number];
const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const pill = (x: number, y: number, t: string, c: string, txt = '#fff') => {
  const w = t.length * 6.9 + 18;
  return `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="11" fill="${c}"/>` + G.t(x, y + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c: txt });
};
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string; h?: number; s?: number; a?: 'start' } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${o.h ?? 30}" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` +
  G.t(o.a ? x + 10 : x + w / 2, y + (o.h ?? 30) / 2 + 4.5, nb(t), { f: FONT.m, s: o.s ?? 11.5, w: 700, c: o.c ?? INK, a: o.a ?? 'middle' });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 11) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c ?? '#e6e1d6' })).join('');
/** un router: caja oscura con su nombre */
const rt = (c: P, name: string, sub = '', w = 128, st?: string) =>
  `<rect x="${c[0] - w / 2}" y="${c[1] - 22}" width="${w}" height="44" rx="9" fill="${DARK}"${st ? ` stroke="${st}" stroke-width="3"` : ''}/>` +
  G.t(c[0], c[1] + (sub ? -2 : 5), nb(name), { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) +
  (sub ? G.t(c[0], c[1] + 13, nb(sub), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '');
/** una tabla: la primera fila es la cabecera */
const tbl = (x: number, y: number, ws: number[], rows: string[][], o: { hi?: number; dim?: number[]; h?: number; s?: number; hiC?: string } = {}) =>
  rows
    .map((r, i) =>
      r
        .map((t, j) => {
          const x0 = x + ws.slice(0, j).reduce((a, b) => a + b, 0);
          const head = i === 0;
          const hi = o.hi === i;
          const dim = o.dim?.includes(i);
          return cell(x0, y + i * (o.h ?? 28), ws[j], t, { h: o.h ?? 28, s: o.s, fill: head ? DARK : hi ? ACC_T : SHEET, st: hi ? (o.hiC ?? ACC) : LINE, c: head ? '#fff' : dim ? GREY : hi ? ACC_D : INK });
        })
        .join(''),
    )
    .join('');
const note = (y: number, t: string, c = INK) => G.t(320, y, nb(t).replace(/\u00a0/g, ' '), { s: 12.5, w: 700, c });

const DG: Record<string, () => string> = {
  tabla: () =>
    G.svg(250, 'Un paquete para 10.34.21.10 llega a R-Núcleo, que mira su tabla y elige la ruta 10.34.20.0/23 hacia 10.34.255.6',
      G.env(52, 108, ACC, '10.34.21.10') + G.w([[72, 108], [118, 108]], ACC, { sw: 2.6, m: true }) +
      rt([186, 108], 'R-Núcleo') + G.w([[252, 108], [286, 108]], INK, { sw: 2.2, m: true }) +
      tbl(292, 34, [148, 176], [['red', 'por dónde'], ['10.34.1.0/24', 'conectada, G0/0'], ['10.34.10.0/24', 'via 10.34.255.2'], ['10.34.20.0/23', 'via 10.34.255.6'], ['0.0.0.0/0', 'via 10.34.255.10']], { hi: 3 }) +
      note(214, 'Para cada paquete: buscar la red del destino y mandarlo por donde dice.') +
      G.t(320, 236, 'La tabla no guarda caminos enteros: solo el siguiente paso.', { s: 12, c: SOFT })),
  conectadas: () =>
    G.svg(262, 'Un router con dos interfaces: cada una aporta una ruta C, su red, y una L, su propia IP',
      rt([120, 104], 'R-Núcleo', '', 140) +
      G.w([[50, 104], [10, 104]], INK, { sw: 4 }) + G.w([[190, 104], [232, 104]], INK, { sw: 4 }) +
      code(40, 76, 'G0/0 10.34.1.1/24', { s: 11, c: ACC_D, w: 700 }) + code(40, 142, 'G0/1 10.34.255.1/30', { s: 11, c: ACC_D, w: 700 }) +
      tbl(258, 34, [38, 150, 120], [['', 'red', 'interfaz'], ['C', '10.34.1.0/24', 'G0/0'], ['L', '10.34.1.1/32', 'G0/0'], ['C', '10.34.255.0/30', 'G0/1'], ['L', '10.34.255.1/32', 'G0/1']], { dim: [2, 4] }) +
      note(212, 'IP puesta + interfaz arriba = dos rutas solas, sin configurar nada.') +
      G.t(320, 236, 'Si la interfaz cae, sus dos rutas desaparecen de la tabla.', { s: 12, c: SOFT })),
  'salto-a-salto': () =>
    G.svg(262, 'PC-Prof manda a Moodle: el PC usa su gateway, R-Docentes decide mandarlo a R-Núcleo y R-Núcleo lo entrega por su red conectada',
      G.w([[96, 150], [196, 150]], INK, { sw: 3.5 }) + G.w([[324, 150], [416, 150]], INK, { sw: 3.5 }) + G.w([[544, 150], [600, 150]], INK, { sw: 3.5 }) +
      G.box(20, 128, 76, 44, ['PC-Prof', '10.34.10.10'], { s: 11.5, mono2: true }) +
      rt([260, 150], 'R-Docentes') + rt([480, 150], 'R-Núcleo') +
      G.box(566, 128, 70, 44, ['Moodle', '10.34.1.10'], { s: 11, mono2: true }) +
      G.box(18, 50, 160, 46, ['«no es mi red:', 'a mi gateway»'], { s: 11.5, fill: '#fffdf6' }) +
      G.box(186, 50, 156, 46, ['10.34.1.0/24', 'via 10.34.255.1'], { s: 11.5, fill: ACC_T, st: ACC, mono2: true }) +
      G.box(404, 50, 156, 46, ['10.34.1.0/24', 'conectada, G0/0'], { s: 11.5, fill: '#edf7f1', st: OK, mono2: true }) +
      G.w([[96, 98], [70, 122]], MUTE, { sw: 1.6 }) + G.w([[264, 98], [262, 124]], MUTE, { sw: 1.6 }) + G.w([[482, 98], [480, 124]], MUTE, { sw: 1.6 }) +
      G.env(150, 150, ACC) + G.env(370, 150, ACC) +
      note(220, 'Cada router decide solo con su tabla. Nadie conoce el camino entero.') +
      G.t(320, 244, 'Si uno del camino no tiene ruta, el paquete se para ahí.', { s: 12, c: SOFT })),
  estatica: () =>
    G.svg(218, 'Las tres partes de ip route: la red de destino, su máscara y el siguiente salto',
      darkCode(46, 30, 548, [['R-Docentes(config)# ip route 10.34.1.0 255.255.255.0 10.34.255.1']], 13) +
      [[264, 96, 'red de destino', ACC_D], [380, 96, 'máscara entera', WARN], [512, 96, 'siguiente salto', OK]]
        .map(([x, w, t, c]) => `<path d="M${(x as number) - (w as number) / 2 + 8} 76v10h${(w as number) - 16}v-10" fill="none" stroke="${c}" stroke-width="2.4"/>` + G.t(x as number, 108, t as string, { s: 12.5, w: 700, c: c as string })).join('') +
      G.t(320, 150, nb('«Para llegar a 10.34.1.0/24, pásaselo a 10.34.255.1.»'), { s: 14, w: 700, c: INK, f: FONT.d }) +
      G.t(320, 178, 'La red, no una IP cualquiera de ella: 10.34.1.0, no 10.34.1.10.', { s: 12, c: SOFT }) +
      G.t(320, 198, 'IOS no acepta /24 aquí: hay que escribir la máscara.', { s: 12, c: SOFT })),
  'siguiente-salto': () =>
    G.svg(240, 'Tres formas de decir por dónde: una IP vecina, una interfaz de salida o Null0',
      tbl(28, 20, [210, 176, 198], [['al final de ip route …', 'qué hace', 'cuándo'], ['10.34.255.1', 'pásaselo a ese vecino', 'lo normal'], ['G0/1', 'sácalo por ahí', 'punto a punto'], ['G0/1 10.34.255.1', 'por ahí, a ese vecino', 'lo más explícito'], ['Null0', 'tíralo', 'evitar bucles']], { h: 32, s: 11 }) +
      note(204, 'El siguiente salto tiene que estar en una red conectada del router.') +
      G.t(320, 226, 'En Ethernet, mejor con IP: solo con la interfaz, el router pregunta ARP por cada destino.', { s: 12, c: SOFT })),
  vuelta: () =>
    G.svg(262, 'La ida funciona porque R-Docentes conoce 10.34.1.0, pero la vuelta se pierde porque R-Núcleo no conoce 10.34.10.0',
      G.box(24, 104, 96, 48, ['PC-Prof', '10.34.10.10'], { s: 12, mono2: true }) + G.box(520, 104, 96, 48, ['Moodle', '10.34.1.10'], { s: 12, mono2: true }) +
      rt([226, 128], 'R-Docentes') + rt([414, 128], 'R-Núcleo') +
      G.w([[120, 112], [160, 112]], OK, { sw: 3 }) + G.w([[292, 112], [348, 112]], OK, { sw: 3 }) + G.w([[480, 112], [516, 112]], OK, { sw: 3, m: true }) +
      G.w([[520, 146], [482, 146]], BAD, { sw: 3 }) + G.w([[348, 146], [330, 146]], BAD, { sw: 3, m: true, d: '6 4' }) +
      G.t(320, 60, 'IDA: R-Docentes tiene 10.34.1.0/24', { s: 12.5, w: 700, c: OK }) + G.ok(170, 56, 9) +
      G.t(320, 196, 'VUELTA: R-Núcleo no tiene 10.34.10.0/24', { s: 12.5, w: 700, c: BAD }) + G.bad(160, 192, 9) +
      G.env(320, 112, OK) + G.env(438, 162, BAD) +
      note(238, 'Las rutas no son simétricas: cada sentido necesita las suyas.')),
  defecto: () =>
    G.svg(250, 'Tres destinos distintos coinciden con 0.0.0.0/0 y salen todos por el mismo vecino',
      ['10.34.1.10', '10.34.21.10', '203.0.113.80'].map((d, i) => G.env(60, 62 + i * 58, [ACC, OK, WARN][i], d) + G.w([[80, 62 + i * 58], [196, 122]], [ACC, OK, WARN][i], { sw: 2.2 })).join('') +
      rt([264, 122], 'R-Docentes', 'S* 0.0.0.0/0') +
      G.w([[330, 122], [470, 122]], INK, { sw: 4, m: true }) + G.t(400, 110, 'via 10.34.255.1', { f: FONT.m, s: 11.5, w: 700, c: ACC_D }) +
      rt([540, 122], 'R-Núcleo', '', 120) +
      note(212, '0.0.0.0/0 no fija ningún bit: coincide con cualquier IP.') +
      G.t(320, 234, 'Gana solo si no hay nada más concreto. Cisco la llama Gateway of last resort.', { s: 12, c: SOFT })),
  stub: () =>
    G.svg(262, 'Los routers de las puntas, con una sola salida, solo tienen la ruta por defecto; el del centro tiene las concretas',
      G.w([[320, 76], [140, 172]], INK, { sw: 4 }) + G.w([[320, 76], [500, 172]], INK, { sw: 4 }) +
      rt([320, 70], 'R-Núcleo', '', 140, ACC) + rt([140, 178], 'R-Docentes', '', 136) + rt([500, 178], 'R-Labs', '', 136) +
      pill(140, 222, 'S* 0.0.0.0/0', WARN, INK) + pill(500, 222, 'S* 0.0.0.0/0', WARN, INK) +
      G.box(410, 18, 212, 52, ['10.34.10.0/24 → Docentes', '10.34.20.0/23 → Labs'], { s: 11.5, fill: ACC_T, st: ACC, f: FONT.m, c: ACC_D }) +
      G.box(18, 18, 200, 52, ['red stub: una sola salida', '¿para qué más rutas?'], { s: 11.5, fill: '#fffdf6' }) +
      note(254, 'Las puntas preguntan al centro. El centro sí tiene que saberlo todo.')),
  'prefijo-largo': () =>
    G.svg(276, 'Para 10.34.21.10 coinciden tres rutas; gana 10.34.20.0/23, la que fija más bits',
      G.t(40, 30, 'destino 10.34.21.10', { f: FONT.m, s: 13, w: 700, c: INK, a: 'start' }) +
      ([['0.0.0.0/0', 0, GREY], ['10.34.0.0/16', 16, SOFT], ['10.34.20.0/23', 23, ACC]] as [string, number, string][])
        .map(([n, b, c], i) => {
          const y = 56 + i * 52;
          return G.t(40, y + 22, n, { f: FONT.m, s: 12.5, w: 700, c: i === 2 ? ACC_D : INK, a: 'start' }) +
            `<rect x="190" y="${y + 6}" width="384" height="24" rx="4" fill="#fff" stroke="${LINE}"/>` +
            (b ? `<rect x="190" y="${y + 6}" width="${b * 12}" height="24" rx="4" fill="${c}"/>` : '') +
            G.t(190 + b * 12 + 8, y + 23, `${b} bits fijos`, { s: 11.5, a: 'start', c: i === 2 ? ACC_D : SOFT, w: 700 }) +
            (i === 2 ? pill(608, y + 18, 'gana', ACC) : '');
        }).join('') +
      note(230, 'Gana la ruta más concreta: la de prefijo más largo.') +
      G.t(320, 254, 'El orden de la tabla y el orden de escritura no importan.', { s: 12, c: SOFT })),
  resumen: () =>
    G.svg(266, '10.34.20.0/24 y 10.34.21.0/24 comparten los primeros 23 bits: caben en 10.34.20.0/23',
      G.t(40, 34, 'tercer byte en binario', { s: 12, a: 'start', c: SOFT }) +
      ([['10.34.20.0/24', '0001010', '0'], ['10.34.21.0/24', '0001010', '1']] as string[][])
        .map(([n, a, b], i) => {
          const y = 48 + i * 40;
          return G.t(40, y + 21, n, { f: FONT.m, s: 12.5, w: 700, c: INK, a: 'start' }) + [...a].map((d, k) => cell(200 + k * 34, y, 34, d, { fill: ACC_T, st: ACC, c: ACC_D, h: 32, s: 13 })).join('') + cell(200 + 7 * 34, y, 34, b, { fill: '#fff3df', st: WARN, h: 32, s: 13 });
        }).join('') +
      `<path d="M200 132v8h238v-8" fill="none" stroke="${ACC}" stroke-width="2.4"/>` + G.t(319, 158, '16 + 7 = 23 bits iguales', { s: 12.5, w: 700, c: ACC_D }) +
      G.t(500, 82, '→', { s: 26, c: INK }) + pill(566, 80, '10.34.20.0/23', ACC) +
      note(206, 'Un resumen junta varias redes en una ruta con un prefijo más corto.') +
      G.t(320, 230, '10.34.0.0/16 resume todo el campus: las redes de hoy y las de mañana.', { s: 12, c: SOFT })),
  distancia: () =>
    G.svg(286, 'Distancias administrativas de Cisco: conectada 0, estática 1, EIGRP 90, OSPF 110, RIP 120; una flotante, por ejemplo 200; 255 nunca se usa',
      tbl(110, 16, [230, 190], [['de dónde sale la ruta', 'distancia'], ['conectada', '0'], ['estática', '1'], ['EIGRP', '90'], ['OSPF', '110'], ['RIP', '120'], ['estática flotante', '200 (la eliges tú)'], ['no fiable', '255: nunca entra']], { hi: 6, h: 30 }) +
      note(270, 'Misma red y mismo prefijo: entra la de distancia más baja.')),
  flotante: () =>
    G.svg(286, 'La ruta principal por el cable directo tiene distancia 1; la flotante por la reserva, 200, y solo entra si cae la principal',
      G.w([[150, 70], [490, 70]], OK, { sw: 4.5 }) + G.w([[150, 70], [320, 200]], GREY, { sw: 3.5, d: '9 6' }) + G.w([[320, 200], [490, 70]], GREY, { sw: 3.5, d: '9 6' }) +
      rt([150, 70], 'R-Núcleo') + rt([490, 70], 'R-Labs') + rt([320, 206], 'R-Docentes') +
      pill(320, 28, '10.34.20.0/23 via .6, distancia 1', OK) +
      G.t(150, 148, 'reserva:', { s: 12, w: 700, c: SOFT }) + G.t(150, 166, nb('via .2, distancia 200'), { f: FONT.m, s: 11.5, w: 700, c: MUTE }) +
      G.hand(520, 150, ['solo entra', 'si cae la otra'], ACC_D) +
      note(272, 'Una estática con distancia alta espera fuera de la tabla hasta que la necesitan.')),
  recursiva: () =>
    G.svg(236, 'Búsqueda recursiva: el destino coincide con una ruta por 10.34.255.6, y 10.34.255.6 coincide con la red conectada de G0/2',
      G.box(24, 40, 140, 46, ['destino', '10.34.21.10'], { s: 12, mono2: true }) +
      G.w([[166, 63], [196, 63]], INK, { sw: 2.2, m: true }) +
      G.box(200, 40, 196, 46, ['S 10.34.20.0/23', 'via 10.34.255.6'], { s: 12, fill: ACC_T, st: ACC, mono2: true, f: FONT.m }) +
      G.w([[398, 63], [428, 63]], INK, { sw: 2.2, m: true }) +
      G.box(432, 40, 184, 46, ['C 10.34.255.4/30', 'conectada, G0/2'], { s: 12, fill: '#edf7f1', st: OK, mono2: true, f: FONT.m }) +
      G.t(298, 112, '¿y por dónde llego a 10.34.255.6?', { s: 12, c: SOFT }) + G.t(524, 112, '→ sale por G0/2', { s: 12.5, w: 700, c: OK }) +
      note(170, 'El siguiente salto se vuelve a buscar en la tabla hasta dar con una interfaz.') +
      G.t(320, 196, 'Si el salto no cae en ninguna red, la ruta se queda fuera de la tabla.', { s: 12, c: SOFT })),
  bucle: () =>
    G.svg(276, 'Un paquete a 10.34.99.9 rebota entre R-Núcleo y R-Borde: uno lo manda por defecto, el otro por el resumen, hasta que el TTL llega a 0',
      `<path d="M220 96 C 280 40, 360 40, 420 96" fill="none" stroke="${BAD}" stroke-width="3"/><polygon points="421,97 408,93 415,84" fill="${BAD}"/>` +
      `<path d="M420 148 C 360 204, 280 204, 220 148" fill="none" stroke="${BAD}" stroke-width="3"/>` +
      `<polygon points="219,147 232,151 225,160" fill="${BAD}"/>` +
      rt([160, 122], 'R-Núcleo') + rt([480, 122], 'R-Borde') +
      G.t(320, 22, '0.0.0.0/0 → R-Borde', { f: FONT.m, s: 12, w: 700, c: INK }) +
      G.t(320, 218, '10.34.0.0/16 → R-Núcleo', { f: FONT.m, s: 12, w: 700, c: INK }) +
      G.env(320, 70, BAD, 'TTL 63') + G.env(320, 176, BAD, 'TTL 62') +
      note(254, '10.34.99.9 no existe. Se lo pasan hasta que el TTL llega a 0.')),
  null0: () =>
    G.svg(268, 'Con 10.34.0.0/16 a Null0 en R-Núcleo, lo que no existe se descarta y lo que existe sigue por su ruta concreta',
      tbl(40, 24, [170, 170], [['red', 'por dónde'], ['10.34.20.0/23', 'via 10.34.255.6'], ['10.34.0.0/16', 'Null0'], ['0.0.0.0/0', 'via 10.34.255.10']], { hi: 2, hiC: BAD }) +
      G.env(470, 50, OK, '10.34.21.10') + G.t(470, 82, nb('gana /23: a R-Labs'), { s: 12, w: 700, c: OK }) +
      G.env(470, 132, BAD, '10.34.99.9') + G.t(470, 164, nb('gana /16: a la basura'), { s: 12, w: 700, c: BAD }) + G.t(470, 182, nb('y avisa: U'), { f: FONT.m, s: 11.5, w: 700, c: BAD }) +
      note(226, 'Null0: descartar a propósito lo que no tenga una ruta más concreta.') +
      G.t(320, 250, 'Corta el bucle y avisa al momento en vez de gastar 64 saltos.', { s: 12, c: SOFT })),
  caida: () =>
    G.svg(268, 'Se corta el cable de R-Núcleo a R-Labs: la estática hacia 10.34.255.6 sale de la tabla y el cable de reserva no se usa solo',
      G.w([[150, 70], [490, 70]], BAD, { sw: 4.5, d: '9 6' }) + G.w([[150, 70], [320, 190]], GREY, { sw: 3 }) + G.w([[320, 190], [490, 70]], GREY, { sw: 3 }) +
      rt([150, 70], 'R-Núcleo') + rt([490, 70], 'R-Labs') + rt([320, 196], 'R-Docentes') +
      G.bad(320, 70, 12) +
      G.box(18, 118, 230, 46, ['S 10.34.20.0/23 via .6', 'fuera: no sabe llegar a .6'], { s: 11.5, fill: '#fbeaea', st: BAD, f: FONT.m, c: BAD }) +
      G.hand(520, 156, ['la reserva', 'ni se entera'], MUTE) +
      note(252, 'Una estática no busca otro camino: sale de la tabla y ya está.')),
  icmp: () =>
    G.svg(262, 'Qué significa cada símbolo del ping de Cisco y qué escribe Linux en cada caso',
      tbl(20, 16, [52, 300, 248], [['Cisco', 'qué pasó', 'Linux'], ['!', 'llegó la respuesta', '64 bytes from …'], ['.', 'silencio: se perdió la ida o la vuelta', '(nada, y 100% packet loss)'], ['U', 'un router no tiene ruta y avisa', 'Destination Net Unreachable'], ['&', 'se acabó el TTL (bucle)', 'Time to live exceeded']], { h: 34 }) +
      note(214, 'U y & dicen quién avisa: el router donde se paró.') +
      G.t(320, 238, 'El punto es lo más traicionero: no dice dónde. Toca traceroute.', { s: 12, c: SOFT })),
  traceroute: () =>
    G.svg(286, 'traceroute manda paquetes con TTL 1, 2, 3; cada router donde el TTL llega a 0 contesta y así aparece en la lista',
      G.w([[60, 70], [580, 70]], INK, { sw: 3 }) +
      G.box(14, 48, 70, 44, 'PC', { s: 12.5 }) + rt([210, 70], 'R-Docentes', '', 118) + rt([380, 70], 'R-Núcleo', '', 110) + G.box(520, 48, 100, 44, 'destino', { s: 12.5 }) +
      ([['TTL 1', 210, '1  10.34.10.1'], ['TTL 2', 380, '2  10.34.255.1'], ['TTL 3', 570, '3  10.34.1.10']] as [string, number, string][])
        .map(([t, x], i) => G.w([[80, 116 + i * 30], [x - 10, 116 + i * 30]], [ACC, WARN, OK][i], { sw: 2.4, m: true }) + G.t(84, 110 + i * 30, t, { f: FONT.m, s: 10.5, w: 700, c: SOFT, a: 'start' })).join('') +
      darkCode(160, 196, 320, [['1  10.34.10.1    1 ms'], ['2  10.34.255.1   2 ms'], ['3  10.34.1.10    2 ms', '#9fe0b5']], 11) +
      note(278, 'Cada línea, el router donde se agotó el TTL.')),
  'show-ip-route': () =>
    G.svg(296, 'Salida de show ip route con sus partes: los códigos, la gateway of last resort y las rutas',
      darkCode(30, 18, 450, [
        ['Codes: L - local, C - connected, S - static', '#8e95a1'],
        ['       * - candidate default', '#8e95a1'],
        [''],
        ['Gateway of last resort is 10.34.255.10', '#ffd27a'],
        [''],
        ['S*    0.0.0.0/0 [1/0] via 10.34.255.10', '#ffd27a'],
        ['   10.0.0.0/8 is variably subnetted', '#8e95a1'],
        ['C     10.34.1.0/24 is directly connected, G0/0', '#9fe0b5'],
        ['L     10.34.1.1/32 is directly connected, G0/0'],
        ['S     10.34.20.0/23 [1/0] via 10.34.255.6', '#9fc3ff'],
      ], 10.5) +
      G.hand(500, 82, ['la ruta', 'por defecto'], ACC_D, { a: 'start' }) +
      G.hand(500, 164, ['[distancia/', 'métrica]'], ACC_D, { a: 'start' }) +
      G.hand(500, 226, ['siguiente', 'salto'], ACC_D, { a: 'start' }) +
      note(284, 'La primera columna dice de dónde salió cada ruta.')),
  linux: () =>
    G.svg(236, 'La tabla de rutas de un PC Linux con ip route, y cómo añadir una ruta',
      darkCode(30, 18, 580, [
        ['$ ip route', '#9fc3ff'],
        ['default via 10.34.10.1 dev eth0', '#ffd27a'],
        ['10.34.10.0/24 dev eth0 proto kernel scope link src 10.34.10.10', '#9fe0b5'],
        [''],
        ['$ sudo ip route add 10.34.99.0/24 via 10.34.10.254', '#9fc3ff'],
      ], 11.5) +
      note(158, 'Un PC también tiene tabla: su red y la ruta por defecto (el gateway).') +
      G.t(320, 182, 'Mismo funcionamiento que el router, con prefijo /24 en vez de máscara.', { s: 12, c: SOFT }) +
      G.t(320, 202, 'Un Linux con ip_forward=1 enruta como un router.', { s: 12, c: SOFT })),
  dinamica: () =>
    G.svg(262, 'Comparación entre rutas estáticas y rutas dinámicas',
      tbl(40, 16, [160, 200, 200], [['', 'estáticas', 'dinámicas (OSPF)'], ['quién las pone', 'tú, a mano', 'los routers entre sí'], ['si cae un cable', 'nada (o flotante)', 'buscan otro camino'], ['red grande', 'inmanejable', 'escala'], ['consumo', 'ninguno', 'CPU y mensajes'], ['control', 'total', 'el del protocolo']], { h: 32 }) +
      note(228, 'Estáticas en redes pequeñas, puntas y la salida a Internet.') +
      G.t(320, 250, 'En el núcleo de una red grande, un protocolo dinámico (módulo 22).', { s: 12, c: SOFT })),
};

export const CONCEPTS: ConceptSet = {
  sections: ['La tabla de rutas', 'Rutas estáticas', 'Elegir la ruta', 'Cuando algo falla', 'Diagnóstico y más allá'],
  items: [
    {
      id: 'tabla', sec: 0, t: 'La tabla de rutas', s: 'La lista de redes que el router conoce y, para cada una, por dónde mandar.',
      cap: 'Un destino, una búsqueda, una salida.',
      b: `<p>Un switch mira MAC; un router mira la <b>IP de destino</b>. Para cada paquete busca en su <b>tabla de rutas</b> qué red contiene ese destino, y la tabla le dice por dónde sacarlo: por una red conectada o hacia un router vecino.</p>
      <p>La tabla no guarda caminos completos, solo el <b>siguiente paso</b>. El resto del viaje lo deciden los demás routers, cada uno con su tabla.</p>
      <p>Si no hay ninguna red que contenga el destino, el router <b>tira el paquete</b> y avisa al origen con un ICMP «red inalcanzable».</p>`,
      k: ['Mira la IP de destino.', 'Busca la red que la contiene.', 'Solo sabe el siguiente paso.'],
      rel: ['conectadas', 'prefijo-largo'], les: 0, dg: DG.tabla,
    },
    {
      id: 'conectadas', sec: 0, t: 'Rutas conectadas y locales', s: 'Al poner una IP en una interfaz activa aparecen dos rutas: C, la red, y L, la propia IP.',
      cap: 'Cada interfaz trae su red.',
      b: `<p>Un router sin configurar nada más que las IP ya tiene tabla: por cada interfaz <b>arriba</b>, una ruta <b>C</b> (connected) con su red y una <b>L</b> (local) con su propia IP como /32.</p>
      <p>Con eso llega a sus <b>vecinos directos</b>. Para cualquier red que no toque, necesita que alguien se lo diga: una ruta estática o un protocolo de enrutamiento.</p>
      <p>Si la interfaz cae (cable cortado o <code>shutdown</code>), sus rutas C y L desaparecen, y con ellas todo lo que dependía de esa red.</p>`,
      k: ['C: la red de la interfaz.', 'L: la IP del router, /32.', 'Interfaz caída, rutas fuera.'],
      rel: ['tabla', 'show-ip-route'], les: 0, dg: DG.conectadas,
    },
    {
      id: 'salto-a-salto', sec: 0, t: 'Salto a salto', s: 'Cada router decide por su cuenta. Ninguno conoce el camino entero.',
      cap: 'Tres equipos, tres decisiones.',
      b: `<p>El PC ve que el destino no está en su red y se lo manda a su <b>gateway</b>. R-Docentes mira su tabla y se lo pasa a R-Núcleo. R-Núcleo ve que la red es suya (conectada) y lo entrega.</p>
      <p>Cada paso es una decisión <b>independiente</b>. Que R-Docentes sepa llegar no dice nada de R-Núcleo: si uno del camino no tiene ruta, el paquete se para ahí.</p>
      <p>Por eso, al diagnosticar, hay que mirar la tabla de <b>cada</b> router del camino, en los dos sentidos.</p>`,
      k: ['El PC: a su gateway.', 'Cada router: su tabla.', 'Falla el primero que no sabe.'],
      rel: ['tabla', 'vuelta', 'traceroute'], les: 1, dg: DG['salto-a-salto'],
    },
    {
      id: 'estatica', sec: 1, t: 'La ruta estática', s: 'ip route RED MÁSCARA SIGUIENTE-SALTO: una línea que le enseña al router una red.',
      cap: 'Tres datos: a dónde, cuánto, a quién.',
      b: `<p>Una ruta estática se escribe a mano en cada router: <code>ip route 10.34.1.0 255.255.255.0 10.34.255.1</code>. Red de destino, su máscara completa y el <b>siguiente salto</b>.</p>
      <p>La red tiene que ser la <b>dirección de red</b> (10.34.1.0, no 10.34.1.10): si no, IOS la rechaza. Y en IOS la máscara va entera, no como /24.</p>
      <p>Aparece en la tabla con una <b>S</b> y distancia 1. Para borrarla: la misma línea con <code>no</code> delante.</p>`,
      k: ['ip route red máscara salto.', 'La red, no una IP.', 'Sale con S, distancia 1.'],
      net: 'En Linux: ip route add 10.34.1.0/24 via 10.34.255.1. En MikroTik: /ip route add dst-address=10.34.1.0/24 gateway=10.34.255.1.',
      rel: ['siguiente-salto', 'vuelta', 'show-ip-route'], les: 1, dg: DG.estatica,
    },
    {
      id: 'siguiente-salto', sec: 1, t: 'Siguiente salto o interfaz de salida', s: 'La ruta puede apuntar a la IP de un vecino, a una interfaz, a las dos cosas, o a Null0.',
      cap: 'Cuatro maneras de decir «por ahí».',
      b: `<p>Lo normal es dar la <b>IP del vecino</b>. Tiene que estar en una red conectada: si no, el router no sabe cómo llegar a él y la ruta queda fuera de la tabla.</p>
      <p>También se puede dar la <b>interfaz de salida</b>. En un enlace punto a punto va bien; en una LAN Ethernet el router tendría que preguntar por ARP cada destino, así que mejor con IP (o con las dos: interfaz y vecino).</p>
      <p><b>Null0</b> es una interfaz que no existe: lo que se manda ahí se descarta.</p>`,
      k: ['IP vecina: lo normal.', 'Interfaz: en punto a punto.', 'Null0: descartar.'],
      rel: ['estatica', 'recursiva', 'null0'], les: 1, dg: DG['siguiente-salto'],
    },
    {
      id: 'vuelta', sec: 1, t: 'La vuelta', s: 'Un ping es ida y vuelta: el router del otro lado también necesita una ruta hacia tu red.',
      cap: 'Llega, pero no vuelve.',
      b: `<p>Es el error más común. Pones la ruta en R-Docentes hacia los servidores, el paquete llega a Moodle… y Moodle contesta a 10.34.10.10. R-Núcleo recibe esa respuesta y <b>no conoce</b> la red de los docentes: la tira.</p>
      <p>El PC solo ve <b>silencio</b> (puntos, timeout), porque el aviso de error también va hacia una red que nadie sabe alcanzar.</p>
      <p>Un truco: si el ping desde el propio router funciona y desde el PC no, casi seguro falta la vuelta. El router usa su IP del enlace, que el otro sí conoce.</p>`,
      k: ['Ida y vuelta, por separado.', 'Sin vuelta: timeout.', 'Desde el router sí, desde el PC no: la vuelta.'],
      rel: ['salto-a-salto', 'icmp'], les: 2, dg: DG.vuelta,
    },
    {
      id: 'defecto', sec: 1, t: 'La ruta por defecto', s: '0.0.0.0/0 coincide con todo: lo que no sepas, mándalo aquí.',
      cap: 'Un embudo para todo lo demás.',
      b: `<p><code>ip route 0.0.0.0 0.0.0.0 10.34.255.1</code>. Un prefijo /0 no fija ningún bit, así que <b>cualquier</b> destino coincide. Como es la ruta menos concreta posible, solo se usa cuando no hay otra.</p>
      <p>Cisco la marca con <b>S*</b> y la llama <b>Gateway of last resort</b>. Es exactamente lo mismo que el gateway de un PC.</p>
      <p>La salida a Internet siempre es una ruta por defecto: nadie puede poner las millones de redes que hay.</p>`,
      k: ['0.0.0.0/0: cualquier IP.', 'Solo si no hay otra.', 'Gateway of last resort.'],
      rel: ['stub', 'prefijo-largo', 'bucle'], les: 3, dg: DG.defecto,
    },
    {
      id: 'stub', sec: 1, t: 'Redes stub', s: 'Un router con una sola salida solo necesita la ruta por defecto.',
      cap: 'Las puntas preguntan al centro.',
      b: `<p>R-Docentes solo tiene un camino hacia el resto: R-Núcleo. Poner una ruta por cada red del campus es trabajo inútil; con <b>una ruta por defecto</b> hacia R-Núcleo ya llega a todo, hoy y cuando se creen redes nuevas.</p>
      <p>Una red así, con una sola salida, se llama <b>stub</b>. El router del <b>centro</b>, en cambio, sí tiene que conocer las redes de cada punta: si él también usara solo la por defecto, no sabría a qué punta mandar cada cosa.</p>`,
      k: ['Una salida: ruta por defecto.', 'El centro, las concretas.', 'Menos líneas, menos errores.'],
      rel: ['defecto', 'resumen'], les: 3, dg: DG.stub,
    },
    {
      id: 'prefijo-largo', sec: 2, t: 'El prefijo más largo gana', s: 'Si varias rutas contienen el destino, se usa la más concreta.',
      cap: 'Más bits fijos, más concreta.',
      b: `<p>Para 10.34.21.10 pueden coincidir 0.0.0.0/0, 10.34.0.0/16 y 10.34.20.0/23 a la vez. El router elige la de <b>prefijo más largo</b>: la /23, porque describe el destino con más precisión.</p>
      <p>Da igual el orden en que se escribieron o en que salen en la tabla. A diferencia de una ACL, la tabla de rutas no se lee de arriba abajo.</p>
      <p>En la CLI: <code>show ip route 10.34.21.10</code> dice qué entrada usaría.</p>`,
      k: ['Varias coinciden: gana la más larga.', 'El orden no importa.', 'show ip route IP.'],
      rel: ['resumen', 'null0', 'distancia'], les: 4, dg: DG['prefijo-largo'],
    },
    {
      id: 'resumen', sec: 2, t: 'Resumir rutas', s: 'Varias redes contiguas caben en una sola ruta con un prefijo más corto.',
      cap: 'Dos /24 en una /23.',
      b: `<p>10.34.20.0/24 y 10.34.21.0/24 solo se diferencian en el último bit del tercer byte. Si los primeros <b>23 bits</b> son iguales, una ruta <code>10.34.20.0/23</code> cubre las dos.</p>
      <p>Resumir deja tablas más cortas y, sobre todo, hace que las redes nuevas del bloque funcionen sin tocar nada: R-Borde, con <code>10.34.0.0/16</code>, sabe volver a cualquier red del campus.</p>
      <p>El riesgo: el resumen también cubre redes que <b>no existen</b>. Mira la ficha del bucle.</p>`,
      k: ['Bits comunes = el prefijo.', 'Tablas cortas.', 'Cubre también lo que no existe.'],
      rel: ['prefijo-largo', 'bucle', 'null0'], les: 5, dg: DG.resumen,
    },
    {
      id: 'distancia', sec: 2, t: 'Distancia administrativa', s: 'Cuánto se fía el router de cada fuente. Decide entre rutas a la misma red.',
      cap: 'Menos es más fiable.',
      b: `<p>Si dos rutas tienen la <b>misma red y el mismo prefijo</b>, el prefijo no desempata. Entonces decide la <b>distancia administrativa</b> (AD): conectada 0, estática 1, OSPF 110…</p>
      <p>Solo una de las dos entra en la tabla, la de AD más baja. La otra queda guardada en la configuración por si acaso.</p>
      <p>Aparece entre corchetes: <code>[1/0]</code> es distancia 1, métrica 0. Al escribir la ruta se puede dar otra: <code>ip route … 200</code>.</p>`,
      k: ['Desempata la misma red.', 'Conectada 0, estática 1.', '[distancia/métrica].'],
      rel: ['flotante', 'prefijo-largo'], les: 8, dg: DG.distancia,
    },
    {
      id: 'flotante', sec: 2, t: 'La ruta flotante', s: 'Una estática de reserva con distancia alta: entra sola cuando cae la principal.',
      cap: 'El plan B, preparado.',
      b: `<p>Escribes la ruta principal normal (AD 1) y otra a la <b>misma red</b> por el camino de reserva con distancia alta: <code>ip route 10.34.20.0 255.255.254.0 10.34.255.2 200</code>.</p>
      <p>Mientras la principal está en la tabla, la flotante «flota» fuera. Si el siguiente salto de la principal deja de ser alcanzable (cable cortado), la principal sale y entra la flotante. Al volver el cable, todo vuelve solo.</p>
      <p>Hay que pensarla <b>en los dos sentidos</b>, y en todos los routers del camino de reserva.</p>`,
      k: ['Misma red, AD alta.', 'Entra si cae la principal.', 'Ida y vuelta, todo el camino.'],
      net: 'Lo típico: dos salidas a Internet, la fibra con ruta por defecto normal y el 4G con una por defecto de distancia 200.',
      rel: ['distancia', 'caida'], les: 8, dg: DG.flotante,
    },
    {
      id: 'recursiva', sec: 2, t: 'Búsqueda recursiva', s: 'El siguiente salto se vuelve a buscar en la tabla hasta dar con una interfaz.',
      cap: 'De la ruta, al vecino; del vecino, a la interfaz.',
      b: `<p>Una ruta dice «via 10.34.255.6», pero el router necesita saber por qué <b>interfaz</b> sacarlo. Así que busca 10.34.255.6 en su propia tabla: está en 10.34.255.4/30, conectada a G0/2. Sale por G0/2.</p>
      <p>Si el siguiente salto no cae en ninguna red conectada (está mal escrito o su cable se cortó), la ruta <b>no entra</b> en la tabla: se queda en la configuración sin hacer nada. Es un error muy común en la vida real.</p>`,
      k: ['El salto se busca en la tabla.', 'Hasta una red conectada.', 'Si no, la ruta queda fuera.'],
      rel: ['siguiente-salto', 'caida'], les: 9, dg: DG.recursiva,
    },
    {
      id: 'bucle', sec: 3, t: 'Bucles de rutas', s: 'Dos routers que se mandan uno al otro lo que ninguno conoce. Solo el TTL lo para.',
      cap: 'Un ping a una red que no existe.',
      b: `<p>R-Núcleo manda lo desconocido a R-Borde (ruta por defecto). R-Borde manda todo 10.34.0.0/16 a R-Núcleo (resumen). Un paquete para <b>10.34.99.9</b>, que no existe, rebota entre los dos.</p>
      <p>En capa 3 hay freno: el <b>TTL</b> baja 1 en cada router y al llegar a 0 se tira (con un aviso «Time to live exceeded»). Pero hasta entonces ha cruzado el enlace 60 veces.</p>
      <p>Se ve muy claro con <b>traceroute</b>: los mismos dos routers alternándose.</p>`,
      k: ['Resumen + defecto = bucle.', 'El TTL lo detiene.', 'traceroute: A, B, A, B.'],
      rel: ['null0', 'resumen', 'defecto'], les: 6, dg: DG.bucle,
    },
    {
      id: 'null0', sec: 3, t: 'Null0: descartar a propósito', s: 'Una ruta resumida a Null0 tira lo que no tiene una ruta más concreta.',
      cap: 'La basura del router.',
      b: `<p>En R-Núcleo: <code>ip route 10.34.0.0 255.255.0.0 Null0</code>. Las redes que existen tienen rutas más concretas (/24, /23) y siguen ganando. Lo que sobra del /16 cae en Null0 y se <b>descarta</b> al momento.</p>
      <p>El origen recibe «red inalcanzable» enseguida, en vez de un bucle de 60 saltos. Es la misma idea que los routers usan automáticamente al resumir con OSPF o BGP.</p>`,
      k: ['Más corta que las reales.', 'Lo que sobra, fuera.', 'Rompe bucles.'],
      rel: ['bucle', 'prefijo-largo'], les: 6, dg: DG.null0,
    },
    {
      id: 'caida', sec: 3, t: 'Una estática no se adapta', s: 'Si el siguiente salto deja de ser alcanzable, la ruta sale de la tabla. No busca otro camino.',
      cap: 'Cable cortado, ruta fuera.',
      b: `<p>Cuando se corta el cable de R-Núcleo a R-Labs, la red 10.34.255.4/30 desaparece de R-Núcleo. La estática «via 10.34.255.6» ya no puede resolverse y <b>sale de la tabla</b>.</p>
      <p>Aunque exista otro camino (por R-Docentes), el router no lo sabe: nadie se lo ha dicho. Las opciones son dejar preparada una <b>ruta flotante</b> o usar un <b>protocolo dinámico</b>.</p>
      <p>Ojo: si el cable falla en el otro lado de un switch, la interfaz sigue arriba y la estática se queda en la tabla mandando a un agujero.</p>`,
      k: ['Salto inalcanzable, ruta fuera.', 'No busca alternativas.', 'Flotante u OSPF.'],
      rel: ['flotante', 'dinamica', 'recursiva'], les: 7, dg: DG.caida,
    },
    {
      id: 'icmp', sec: 3, t: 'Leer el ping', s: '!, punto, U y &: cada símbolo cuenta algo distinto.',
      cap: 'Lo que dice cada símbolo.',
      b: `<p>En Cisco, <b>!</b> es respuesta. <b>U</b> es que un router del camino no tenía ruta y avisó: el problema está en la <b>ida</b>, y sabes quién (la IP que da el aviso). <b>&</b> es TTL agotado: casi siempre un bucle.</p>
      <p>El <b>punto</b> es silencio. Puede ser la ida, la vuelta o un firewall: no dice dónde. Muchas veces es la <b>vuelta</b> que falta, porque el propio aviso de error tampoco sabe volver.</p>
      <p>En Linux: «Destination Net Unreachable», «Time to live exceeded», o nada y 100% packet loss.</p>`,
      k: ['U: falta ruta en la ida.', '&: bucle.', 'Punto: silencio, mira la vuelta.'],
      rel: ['vuelta', 'traceroute', 'bucle'], les: 0, dg: DG.icmp,
    },
    {
      id: 'traceroute', sec: 4, t: 'traceroute', s: 'Manda paquetes con TTL 1, 2, 3… y cada router donde se agota contesta. Así aparece el camino.',
      cap: 'Un router por línea.',
      b: `<p>traceroute aprovecha el TTL: el primer paquete sale con TTL 1 y muere en el primer router, que avisa; el segundo, con TTL 2, muere en el segundo… Cada aviso trae la <b>IP de la interfaz</b> por la que entró el paquete.</p>
      <p>Si a partir de un salto solo hay <code>* * *</code>, algo se pierde ahí: o el paquete no sigue, o el aviso no sabe volver. Si los mismos dos routers se repiten, es un bucle.</p>
      <p>Cisco: <code>traceroute</code>. Linux: <code>traceroute</code> o <code>tracepath</code>. Windows: <code>tracert</code>.</p>`,
      k: ['TTL creciente.', 'Una línea por router.', '* * *: ahí empieza el silencio.'],
      rel: ['icmp', 'bucle', 'salto-a-salto'], les: 9, dg: DG.traceroute,
    },
    {
      id: 'show-ip-route', sec: 4, t: 'Leer show ip route', s: 'Códigos, Gateway of last resort, [distancia/métrica] y siguiente salto.',
      cap: 'La salida, por partes.',
      b: `<p>La primera columna dice de dónde viene cada ruta: <b>C</b> conectada, <b>L</b> local, <b>S</b> estática, <b>S*</b> estática por defecto (con OSPF verás <b>O</b>).</p>
      <p><b>Gateway of last resort</b> dice si hay ruta por defecto y hacia dónde. Las líneas «is variably subnetted» agrupan las subredes de una misma red con máscaras distintas.</p>
      <p>Para ver solo las estáticas que has escrito, aunque no estén en la tabla: <code>show running-config | include ip route</code>.</p>`,
      k: ['C, L, S, S*.', '[distancia/métrica].', 'running-config: lo que escribiste.'],
      rel: ['conectadas', 'distancia'], les: 0, dg: DG['show-ip-route'],
    },
    {
      id: 'linux', sec: 4, t: 'Rutas en Linux', s: 'ip route muestra la tabla de un equipo: su red y la ruta por defecto.',
      cap: 'Un PC también enruta (poco).',
      b: `<p>Todo equipo con IP tiene tabla de rutas. Un PC normal tiene dos líneas: su red (conectada) y <code>default via</code> el gateway. Cuando el gateway está mal, es esa línea la que falla.</p>
      <p>Se añaden con <code>ip route add RED/PREFIJO via SALTO</code> y se borran con <code>ip route del</code>. No se guardan al reiniciar: para eso van en la configuración de red (netplan, /etc/network/interfaces, NetworkManager).</p>
      <p>Un Linux con <code>net.ipv4.ip_forward=1</code> reenvía paquetes entre sus tarjetas: es un router.</p>`,
      k: ['ip route: la tabla.', 'ip route add … via …', 'ip_forward=1: router.'],
      net: 'En Proxmox o en un servidor con dos redes, a veces hace falta una ruta estática hacia la red de gestión.',
      rel: ['defecto', 'estatica'], dg: DG.linux,
    },
    {
      id: 'dinamica', sec: 4, t: 'Estáticas o dinámicas', s: 'Las estáticas no se adaptan ni escalan; los protocolos dinámicos sí, a cambio de complejidad.',
      cap: 'Cada una en su sitio.',
      b: `<p>Las estáticas son simples, no gastan nada y hacen exactamente lo que escribes. Pero cada red nueva y cada cable cortado es trabajo manual, y con veinte routers los errores son seguros.</p>
      <p>Con un protocolo dinámico (<b>OSPF</b>, módulo 22) los routers se cuentan sus redes y recalculan solos cuando algo cae.</p>
      <p>En la práctica se combinan: OSPF en el núcleo, estáticas en las puntas, la ruta por defecto hacia el proveedor y alguna flotante de reserva.</p>`,
      k: ['Estática: simple y fija.', 'Dinámica: se adapta.', 'Se usan juntas.'],
      rel: ['caida', 'flotante'], dg: DG.dinamica,
    },
  ],
};
