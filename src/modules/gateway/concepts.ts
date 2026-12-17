// Módulo 7 · El gateway: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, glyph, INK, MUTE, SOFT, FONT, BAD, OK, WARN, ACC, ACC_D, LAYER, LINE, SHEET, ZONE } from '../../kit/diagram';

const L2 = LAYER[2],
  L3 = LAYER[3];
/** zona de una red: rectángulo discontinuo con su nombre */
const zone = (x: number, y: number, w: number, h: number, t: 'a' | 'b' | 'c', name: string, net: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${ZONE[t][0]}" stroke="${ZONE[t][1]}" stroke-width="1.5" stroke-dasharray="6 4"/>` +
  G.t(x + 12, y + 18, name, { f: FONT.d, s: 12, w: 700, c: ZONE[t][2], a: 'start' }) +
  G.t(x + 12, y + 33, net, { f: FONT.m, s: 10.5, w: 600, c: ZONE[t][2], a: 'start' });
/** router redondo con su nombre */
const rt = (x: number, y: number, lab: string, c = INK) =>
  `<circle cx="${x}" cy="${y}" r="22" fill="${INK}" stroke="${c}" stroke-width="2.5"/><g fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${glyph('router', x, y)}</g>` + G.t(x, y + 38, lab, { f: FONT.d, s: 12.5, w: 700, c: INK });
const pill = (x: number, y: number, t: string, c: string, w = 92, fc = '#fff') => `<rect x="${x}" y="${y - 12}" width="${w}" height="20" rx="10" fill="${c}"/>` + G.t(x + w / 2, y + 2, t, { f: FONT.m, s: 10.5, w: 700, c: fc });
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, t, { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
/** una trama como cajas: [rótulo, valor, ancho, ¿cambia?] */
const frame = (x: number, y: number, parts: [string, string, number, string, boolean?][]) => {
  let cx = x;
  return parts
    .map(([lab, val, w, st, ch]) => {
      const s =
        `<rect x="${cx}" y="${y}" width="${w - 4}" height="46" rx="6" fill="${ch ? '#fbf0d8' : SHEET}" stroke="${ch ? WARN : st}" stroke-width="1.8"/>` +
        G.t(cx + (w - 4) / 2, y + 17, lab, { s: 10, w: 700, c: st }) +
        G.t(cx + (w - 4) / 2, y + 35, val, { f: FONT.m, s: 11.5, w: 600, c: INK });
      cx += w;
      return s;
    })
    .join('');
};

const DG: Record<string, () => string> = {
  decide: () =>
    G.svg(260, 'Antes de mandar, PC-A mira si el destino está en su red: si está, directo; si no, al gateway',
      G.dev(110, 130, 'pc', 'PC-A', '.10.23 /24', ACC) +
      G.w([[176, 116], [296, 72]], OK, { sw: 2.5, m: true }) + G.box(300, 44, 316, 54, ['¿192.168.10.50? Está en mi red', 'directo: ARP por el propio destino'], { st: OK, mono2: false }) +
      G.w([[176, 144], [296, 188]], ACC, { sw: 2.5, m: true }) + G.box(300, 162, 316, 54, ['¿192.168.20.30? No está en mi red', 'al gateway: ARP por 192.168.10.1'], { st: ACC }) +
      G.hand(320, 248, 'la pregunta de siempre: ¿está en mi red?', ACC_D)),
  and: () =>
    G.svg(236, 'Destino AND máscara, y mi IP AND máscara: si salen distintas, es otra red',
      G.panel(20, 14, 600, 158) +
      [['192.168.20.30', '192.168.20.0', 'el destino'], ['192.168.10.23', '192.168.10.0', 'yo']]
        .map(([ip, net, who], i) => {
          const y = 52 + i * 42;
          return code(40, y, ip, { s: 15, w: 700 }) + code(178, y, 'AND', { s: 13, c: MUTE }) + code(222, y, '255.255.255.0', { s: 15 }) + code(360, y, '=', { s: 15, c: MUTE }) + code(384, y, net, { s: 15, w: 700, c: i ? ACC_D : L3 }) + G.t(600, y, who, { s: 12.5, c: MUTE, a: 'end' });
        })
        .join('') +
      `<path d="M40 120h560" stroke="${LINE}" stroke-width="1.5"/>` +
      G.t(320, 150, '192.168.20.0 ≠ 192.168.10.0 → otra red → se lo doy al gateway', { f: FONT.m, s: 13.5, w: 700, c: ACC_D }) +
      G.hand(320, 214, 'la máscara dice cuántos números hay que comparar', ACC_D)),
  gateway: () =>
    G.svg(250, 'El gateway de los equipos del aula es la IP del router en el aula',
      zone(18, 12, 384, 226, 'a', 'Red del aula', '192.168.10.0/24') +
      G.dev(112, 92, 'pc', 'PC-A', 'gw .10.1') + G.dev(112, 186, 'pc', 'PC-B', 'gw .10.1') +
      G.sw(232, 118, 100, 'SW') +
      G.w([[178, 92], [232, 130]], LINE, { sw: 3 }) + G.w([[178, 186], [232, 152]], LINE, { sw: 3 }) + G.w([[332, 140], [460, 140]], LINE, { sw: 3 }) +
      rt(482, 140, 'Router', OK) + pill(334, 104, 'eth0 · 192.168.10.1', INK, 124) +
      G.w([[506, 140], [596, 140]], LINE, { sw: 3, d: true, m: true }) + G.t(600, 128, 'otras', { s: 12, c: MUTE, a: 'end' }) + G.t(600, 166, 'redes', { s: 12, c: MUTE, a: 'end' }) +
      G.hand(500, 222, 'la puerta de salida del aula', ACC_D)),
  router: () =>
    G.svg(250, 'Un router tiene una interfaz y una IP en cada red que une',
      zone(14, 14, 238, 196, 'a', 'Aula', '192.168.10.0/24') + zone(388, 14, 238, 196, 'b', 'Laboratorio', '192.168.20.0/24') +
      G.dev(132, 128, 'pc', 'PC-A', '192.168.10.23') + G.dev(508, 128, 'pc', 'PC-L', '192.168.20.30') +
      G.w([[198, 128], [298, 128]], LINE, { sw: 3 }) + G.w([[342, 128], [442, 128]], LINE, { sw: 3 }) +
      rt(320, 128, 'Router') +
      pill(196, 100, 'eth0 · .10.1', INK, 96) + pill(348, 100, 'eth1 · .20.1', INK, 96) +
      G.hand(320, 238, 'gateway del aula por un lado, del laboratorio por el otro', ACC_D)),
  saltos: () =>
    G.svg(296, 'Al cruzar el router cambian las MAC y baja el TTL; las IP siguen igual',
      G.t(36, 26, 'Tramo 1 · PC-A → Router (en el aula)', { f: FONT.d, s: 13, w: 700, c: INK, a: 'start' }) +
      frame(34, 36, [['MAC destino', 'router eth0', 132, L2], ['MAC origen', 'PC-A', 112, L2], ['IP origen', '192.168.10.23', 132, L3], ['IP destino', '192.168.20.30', 132, L3], ['TTL', '64', 64, MUTE]]) +
      G.t(36, 126, 'Tramo 2 · Router → PC-L (en el laboratorio)', { f: FONT.d, s: 13, w: 700, c: INK, a: 'start' }) +
      frame(34, 136, [['MAC destino', 'PC-L', 132, L2, true], ['MAC origen', 'router eth1', 112, L2, true], ['IP origen', '192.168.10.23', 132, L3], ['IP destino', '192.168.20.30', 132, L3], ['TTL', '63', 64, MUTE, true]]) +
      G.t(36, 214, 'En amarillo, lo que cambió.', { s: 12.5, c: MUTE, a: 'start' }) +
      G.hand(320, 254, 'la trama es de cada tramo; el paquete IP, del viaje entero', ACC_D) +
      G.hand(320, 282, 'cada router: trama nueva y TTL − 1', ACC_D, { s: 17 })),
  nat: () =>
    G.svg(230, 'Al salir a Internet, el router cambia la IP privada de origen por su IP pública',
      G.dev(90, 100, 'pc', 'PC-A', '192.168.10.23') + rt(330, 100, 'Router (NAT)') + G.dev(550, 100, 'cloud', 'Internet', 'web.example.com') +
      G.w([[156, 100], [306, 100]], ACC, { sw: 3, m: true }) + G.w([[354, 100], [482, 100]], ACC, { sw: 3, m: true }) +
      pill(168, 74, 'origen 192.168.10.23', L3, 128) + pill(362, 74, 'origen 198.51.100.7', WARN, 124, INK) +
      G.t(320, 170, 'las IP privadas (10.x, 172.16–31.x, 192.168.x) no existen en Internet', { s: 12.5, c: SOFT }) +
      G.hand(320, 210, 'la respuesta vuelve al router, que deshace el cambio', ACC_D)),
  tabla: () =>
    G.svg(240, 'La tabla de rutas de un PC: su red, directa, y la ruta por defecto al gateway',
      G.panel(20, 16, 600, 116) +
      code(38, 46, 'alumno@pc-a:~$ ip route', { s: 13, c: ACC_D, w: 700 }) +
      code(38, 78, 'default via 192.168.10.1 dev eth0', { s: 13 }) +
      code(38, 108, '192.168.10.0/24 dev eth0 proto kernel scope link src 192.168.10.23', { s: 12 }) +
      G.w([[150, 140], [150, 170]], ACC_D, { sw: 1.5, m: true }) + G.w([[110, 118], [110, 200]], ACC_D, { sw: 1.5, m: true }) +
      G.hand(190, 186, 'todo lo demás, al gateway', ACC_D, { s: 17, a: 'start' }) + G.hand(126, 222, 'su red: directa, la pone el sistema al poner la IP', ACC_D, { s: 17, a: 'start' })),
  prefijo: () => {
    const rows: [string, number, boolean, string][] = [
      ['default via 192.168.10.1', 0, true, 'coincide (con todo)'],
      ['192.168.10.0/24 directa', 24, false, 'no: es otra red'],
      ['10.99.0.0/24 via 192.168.10.254', 24, true, 'coincide y gana'],
    ];
    return G.svg(250, 'Si coinciden varias rutas, gana la de prefijo más largo',
      G.t(320, 26, '¿Por dónde va 10.99.0.20?', { f: FONT.d, s: 15, w: 700, c: INK }) +
      rows
        .map(([t, p, hit, why], i) => {
          const y = 50 + i * 56;
          const win = i === 2;
          return `<rect x="24" y="${y}" width="592" height="44" rx="9" fill="${win ? '#e7edfa' : SHEET}" stroke="${win ? ACC : hit ? LINE : '#e6dfcf'}" stroke-width="${win ? 2.2 : 1.4}"/>` +
            code(40, y + 27, t, { s: 13, w: 700, c: hit ? INK : MUTE }) +
            `<rect x="330" y="${y + 17}" width="${Math.max(4, p * 4)}" height="10" rx="3" fill="${hit ? (win ? ACC : WARN) : LINE}"/>` + G.t(330 + Math.max(4, p * 4) + 8, y + 26, '/' + p, { f: FONT.m, s: 11, c: MUTE, a: 'start' }) +
            (hit ? G.ok(498, y + 22, 9) : G.bad(498, y + 22, 9)) + G.t(514, y + 26, why, { s: 11.5, c: win ? ACC_D : SOFT, a: 'start', w: win ? 700 : 400 });
        })
        .join('') +
      G.hand(320, 240, 'más bits fijos = más concreta = gana', ACC_D));
  },
  estatica: () =>
    G.svg(270, 'Una ruta estática manda la red del taller por el Router 2; lo demás sigue yendo al gateway',
      zone(14, 40, 250, 214, 'a', 'Aula', '192.168.10.0/24') + zone(452, 150, 176, 100, 'c', 'Taller', '10.99.0.0/24') +
      G.dev(106, 156, 'pc', 'PC-A', '.10.23') + G.sw(190, 140, 50, '', 22) +
      rt(350, 70, 'Router (.10.1)') + rt(350, 200, 'Router 2 (.10.254)') +
      G.w([[172, 152], [190, 152]], LINE, { sw: 3 }) + G.w([[240, 146], [330, 82]], LINE, { sw: 3 }) + G.w([[240, 154], [330, 190]], LINE, { sw: 3 }) +
      G.w([[372, 70], [520, 50]], LINE, { sw: 3, d: true }) + G.t(560, 46, 'Internet', { f: FONT.d, s: 13, w: 700, c: INK }) +
      G.w([[372, 200], [486, 200]], LINE, { sw: 3 }) + G.mini(540, 205, WARN, 'PC-Taller', true) +
      G.box(14, 6, 250, 26, ['10.99.0.0/24 via 192.168.10.254'], { st: ACC, s: 12.5, f: FONT.m }) +
      G.hand(500, 116, 'lo demás, por la default', ACC_D, { s: 16 })),
  windows: () =>
    G.svg(250, 'En Windows, ipconfig enseña la puerta de enlace y route print la tabla',
      G.panel(20, 14, 600, 222) +
      code(38, 42, 'C:\\> ipconfig', { s: 12.5, c: ACC_D, w: 700 }) +
      code(38, 64, '   Dirección IPv4. . . . . . . . . . : 192.168.10.50', { s: 11.5 }) +
      code(38, 82, '   Máscara de subred . . . . . . . . : 255.255.255.0', { s: 11.5 }) +
      code(38, 100, '   Puerta de enlace predeterminada . : 192.168.10.1', { s: 11.5, w: 700, c: ACC_D }) +
      code(38, 132, 'C:\\> route print -4', { s: 12.5, c: ACC_D, w: 700 }) +
      code(38, 154, 'Destino de red', { s: 10.5, c: MUTE, w: 400 }) + code(152, 154, 'Máscara de red', { s: 10.5, c: MUTE, w: 400 }) + code(266, 154, 'Puerta de enlace', { s: 10.5, c: MUTE, w: 400 }) + code(382, 154, 'Interfaz', { s: 10.5, c: MUTE, w: 400 }) + code(604, 154, 'Métrica', { s: 10.5, c: MUTE, w: 400, a: 'end' }) +
      code(38, 174, '0.0.0.0', { s: 10.5, c: INK, w: 700 }) + code(152, 174, '0.0.0.0', { s: 10.5, c: INK, w: 700 }) + code(266, 174, '192.168.10.1', { s: 10.5, c: INK, w: 700 }) + code(382, 174, '192.168.10.50', { s: 10.5, c: INK, w: 700 }) + code(604, 174, '25', { s: 10.5, c: INK, w: 700, a: 'end' }) +
      code(38, 194, '192.168.10.0', { s: 10.5, c: INK, w: 400 }) + code(152, 194, '255.255.255.0', { s: 10.5, c: INK, w: 400 }) + code(266, 194, 'En vínculo', { s: 10.5, c: INK, w: 400 }) + code(382, 194, '192.168.10.50', { s: 10.5, c: INK, w: 400 }) + code(604, 194, '281', { s: 10.5, c: INK, w: 400, a: 'end' }) +
      G.t(320, 224, '«En vínculo» = directa, sin router · tracert en vez de traceroute', { s: 12, c: SOFT })),
  sinGw: () =>
    G.svg(220, 'Sin ruta por defecto, a otra red no sale ni un paquete',
      G.panel(20, 14, 600, 136) +
      code(38, 42, 'alumno@pc-a:~$ ip route', { s: 12.5, c: ACC_D, w: 700 }) +
      code(38, 64, '192.168.10.0/24 dev eth0 proto kernel scope link src 192.168.10.23', { s: 11.5 }) +
      code(38, 96, 'alumno@pc-a:~$ ping 192.168.20.30', { s: 12.5, c: ACC_D, w: 700 }) +
      code(38, 118, 'ping: connect: Network is unreachable', { s: 12.5, c: BAD, w: 700 }) +
      G.hand(320, 186, 'falta la línea default: no sabe salir de su red', ACC_D) +
      G.t(320, 210, 'sudo ip route add default via 192.168.10.1', { f: FONT.m, s: 12.5, w: 700, c: OK })),
  gwMalo: () =>
    G.svg(272, 'Tres formas de tener mal el gateway y lo que dice ping',
      [
        ['Gateway fuera de tu red', 'Linux no lo acepta: «Nexthop has invalid gateway»', 'es como no tener', BAD],
        ['Gateway que no existe', 'nadie contesta al ARP por esa IP', 'Destination Host Unreachable', BAD],
        ['Gateway que es un PC', 'le llega la trama, pero no reenvía', 'sin respuesta (timeout)', WARN],
      ]
        .map(([t, d, r, c], i) => `<rect x="20" y="${14 + i * 84}" width="600" height="72" rx="10" fill="${SHEET}" stroke="${c}" stroke-width="1.6"/>` +
          G.t(36, 42 + i * 84, t, { f: FONT.d, s: 14, w: 700, c: INK, a: 'start' }) + G.t(36, 64 + i * 84, d, { s: 12.5, c: SOFT, a: 'start' }) +
          G.t(604, 54 + i * 84, r, { f: FONT.m, s: 11.5, w: 700, c, a: 'end' })).join('')),
  vuelta: () =>
    G.svg(250, 'El ping llega al servidor, pero el servidor no tiene gateway y la respuesta no puede volver',
      zone(14, 14, 200, 170, 'a', 'Aula', '') + zone(426, 14, 200, 170, 'b', 'Laboratorio', '') +
      G.dev(114, 110, 'pc', 'PC-A', 'gw .10.1') + rt(320, 110, 'Router') + G.dev(526, 110, 'server', 'Servidor', 'sin gateway', BAD) +
      G.w([[180, 96], [300, 96]], OK, { sw: 3, m: true }) + G.w([[342, 96], [460, 96]], OK, { sw: 3, m: true }) + G.t(320, 70, 'ida: llega', { s: 12, w: 700, c: OK }) +
      G.w([[460, 128], [400, 128]], BAD, { sw: 3, d: true }) + G.bad(388, 128, 9) + G.t(430, 152, 'vuelta: no sale', { s: 12, w: 700, c: BAD }) +
      G.hand(320, 222, 'PC-A solo ve un timeout: la culpa está al otro lado', ACC_D)),
  mascara: () =>
    G.svg(240, 'Con una máscara demasiado grande, PC-A cree que el laboratorio es su red y pregunta por ARP en el aula',
      zone(14, 14, 382, 200, 'a', 'Aula', '') +
      G.dev(98, 110, 'pc', 'PC-A', 'máscara /16', BAD) + G.sw(186, 98, 72, '', 24) +
      G.w([[164, 110], [186, 110]], WARN, { sw: 3, m: true }) + G.w([[258, 110], [306, 72]], WARN, { sw: 2.5, m: true }) + G.w([[258, 110], [306, 148]], WARN, { sw: 2.5, m: true }) +
      G.env(222, 82, WARN, '¿.20.30?', { pf: '#8a5a0b' }) +
      G.t(314, 76, 'no soy yo', { f: FONT.h, s: 15, w: 600, c: MUTE, a: 'start' }) + G.t(314, 156, 'no soy yo', { f: FONT.h, s: 15, w: 600, c: MUTE, a: 'start' }) +
      G.box(408, 60, 216, 100, ['Con /16:', '192.168.20.30 → 192.168.0.0', '192.168.10.23 → 192.168.0.0', '¡«misma red»!'], { st: BAD, s: 12.5 }) +
      G.hand(320, 232, 'no hay nadie con esa IP en el aula: Destination Host Unreachable', ACC_D, { s: 17 })),
};

export const CONCEPTS: ConceptSet = {
  sections: ['¿Local o remota?', 'El router y el gateway', 'La tabla de rutas', 'Cuando falla'],
  items: [
    {
      id: 'local-remota', sec: 0, t: '¿Está en mi red?', s: 'Antes de mandar cualquier paquete, el equipo decide: si el destino está en su red, se lo entrega directo; si no, al gateway.',
      cap: 'Dos destinos, dos caminos.',
      b: `<p>En el módulo 6 viste que, para mandar algo, hace falta la MAC del siguiente equipo. Pero ¿la MAC de quién? Depende de una pregunta que el equipo se hace <b>antes de nada</b>: ¿el destino está en mi red?</p>
      <ul><li><b>Sí</b>: lo entrega directo. Pregunta por ARP la MAC del propio destino y la trama va a él.</li><li><b>No</b>: se lo da al <b>gateway</b>, el router de su red. Pregunta por ARP la MAC del router y la trama va al router, aunque la IP de dentro sea la del destino.</li></ul>
      <p>Esta decisión se repite en cada paquete, en cada equipo y en cada router del camino.</p>`,
      k: ['Misma red: directo.', 'Otra red: al gateway.', 'ARP siempre por el siguiente salto, no por el destino final.'],
      net: 'En la escuela, el aula (192.168.10.0/24) y el laboratorio (192.168.20.0/24) son redes distintas aunque estén en el mismo edificio: entre ellas siempre hay un router.',
      rel: ['and', 'gateway'], les: 0, dg: DG.decide,
    },
    {
      id: 'and', sec: 0, t: 'La cuenta con la máscara', s: 'IP de destino AND máscara, y mi IP AND máscara. Si sale la misma red, es local.',
      cap: 'La misma cuenta del módulo 5, aplicada a cada paquete.',
      b: `<p>¿Cómo sabe el equipo si el destino es de su red? Con la cuenta del módulo 5: hace un <b>AND</b> de la IP de destino con <b>su</b> máscara, y lo compara con su propia red.</p>
      <p>Con <code>192.168.10.23/24</code>, la red es <code>192.168.10.0</code>. Para <code>192.168.20.30</code>: AND <code>255.255.255.0</code> da <code>192.168.20.0</code>. Distinto: es otra red.</p>
      <p>Ojo: lo que manda es <b>la máscara del que envía</b>. Con /16 la cuenta daría <code>192.168.0.0</code> en los dos casos y el equipo creería que el laboratorio es su red (y fallaría). Lo verás en los retos.</p>`,
      k: ['Destino AND máscara = red del destino.', 'Si coincide con la mía: local.', 'Se usa la máscara del que envía.'],
      err: 'Pensar que «se parecen mucho» basta. 192.168.10.5 y 192.168.11.5 son de redes distintas con /24, aunque solo cambie un número.',
      rel: ['local-remota', 'prefijo', 'mascara'], les: 1, dg: DG.and,
    },
    {
      id: 'gateway', sec: 1, t: 'La puerta de enlace', s: 'El gateway es la IP del router en tu red: por donde sale todo lo que no es local.',
      cap: 'Todos los equipos del aula tienen el mismo gateway.',
      b: `<p>El <b>gateway</b> (o puerta de enlace predeterminada) es la dirección a la que un equipo entrega todo lo que va fuera de su red. Es la IP del <b>router en tu red</b>.</p>
      <p>Para que sirva, el gateway tiene que cumplir tres cosas:</p>
      <ul><li>Estar <b>en tu red</b>: tienes que poder mandarle la trama directamente.</li><li><b>Existir</b> y estar encendido: tiene que contestar al ARP.</li><li>Ser un <b>router</b>: tiene que reenviar paquetes que no son para él.</li></ul>
      <p>Por costumbre suele ser la primera IP de la red (<code>.1</code>) o la última (<code>.254</code>), pero puede ser cualquiera. Normalmente lo reparte el DHCP, que verás en el módulo 8.</p>`,
      k: ['Gateway = IP del router en tu red.', 'Tiene que estar en tu red.', 'Lo usa todo lo que no es local.'],
      net: 'En casa, el gateway es el router wifi: casi siempre 192.168.1.1 o 192.168.0.1.',
      rel: ['router', 'gw-malo', 'tabla'], les: 0, dg: DG.gateway,
    },
    {
      id: 'router', sec: 1, t: 'Un router, una IP en cada red', s: 'El router está conectado a varias redes a la vez y tiene una IP en cada una. Es el gateway de todas.',
      cap: 'Mismo router, dos gateways distintos.',
      b: `<p>Un router no es «de» una red: está en <b>varias a la vez</b>, una por interfaz. En la escuela tiene <code>eth0</code> en el aula (<code>192.168.10.1</code>) y <code>eth1</code> en el laboratorio (<code>192.168.20.1</code>), además de la salida a Internet.</p>
      <p>Para el aula, el gateway es <code>192.168.10.1</code>; para el laboratorio, <code>192.168.20.1</code>. Es el mismo aparato, visto desde cada lado.</p>
      <p>Lo que hace un router con cada paquete que le llega: si la IP de destino no es suya, mira <b>su propia tabla de rutas</b>, resta 1 al TTL y lo manda por la interfaz que toque. Un PC normal no hace eso: tira lo que no es para él.</p>`,
      k: ['Una interfaz y una IP por red.', 'Mira su tabla, resta 1 al TTL y reenvía.', 'Un PC no reenvía (ip_forward = 0).'],
      net: 'En Linux, cualquier equipo puede hacer de router con dos tarjetas y sysctl net.ipv4.ip_forward=1.',
      rel: ['gateway', 'saltos'], les: 0, dg: DG.router,
    },
    {
      id: 'saltos', sec: 1, t: 'Las MAC cambian, las IP no', s: 'En cada router la trama se tira y se monta otra nueva: MAC nuevas y TTL − 1. El paquete IP llega igual de punta a punta.',
      cap: 'La misma carta con un sobre nuevo en cada oficina.',
      b: `<p>Piensa en una carta que cruza varias oficinas de correos. La <b>dirección de la carta</b> (las IP) no cambia en todo el viaje. El <b>sobre de cada tramo</b> (la trama, con sus MAC) sí: cada oficina lo tira y pone uno nuevo para el siguiente tramo.</p>
      <ul><li>Tramo 1: MAC origen PC-A, MAC destino el router (su eth0). IP de PC-A a PC-L. TTL 64.</li><li>Tramo 2: MAC origen el router (su eth1), MAC destino PC-L. Las mismas IP. TTL 63.</li></ul>
      <p>Por eso la caché ARP de PC-A tiene la MAC del router y nunca la de PC-L: ARP no sale de tu red.</p>`,
      k: ['MAC: de cada tramo.', 'IP: de todo el viaje.', 'TTL − 1 en cada router.'],
      rel: ['router', 'nat'], les: 2, dg: DG.saltos,
    },
    {
      id: 'nat', sec: 1, t: 'Al salir a Internet: NAT', s: 'Hay una excepción: al salir a Internet, el router cambia tu IP privada por su IP pública.',
      cap: 'La IP de origen cambia en el último tramo.',
      b: `<p>Las IP privadas (<code>10.x</code>, <code>172.16–31.x</code>, <code>192.168.x</code>) no existen en Internet: miles de casas y escuelas usan las mismas. Si tu paquete saliera con <code>192.168.10.23</code>, nadie sabría devolverlo.</p>
      <p>Por eso el router de salida hace <b>NAT</b> (traducción de direcciones): cambia la IP de origen por <b>su IP pública</b> y apunta el cambio. Cuando vuelve la respuesta, deshace el cambio y se la entrega a tu PC.</p>
      <p>Dentro de tu red, y entre redes privadas como el aula y el laboratorio, no hay NAT: las IP llegan intactas. Lo verás a fondo en el nivel intermedio.</p>`,
      k: ['Las IP privadas no salen a Internet.', 'El router pone su IP pública.', 'Entre tus redes, sin NAT.'],
      net: 'Por eso, si buscas «cuál es mi IP» en una web, sale la del router, no la de tu PC.',
      rel: ['saltos', 'gateway'], les: 2, dg: DG.nat,
    },
    {
      id: 'tabla', sec: 2, t: 'La tabla de rutas de un PC', s: 'Una lista de redes y por dónde se llega a cada una. Un PC normal tiene dos líneas: su red y la default.',
      cap: 'ip route en un PC del aula.',
      b: `<p>La decisión «directo o al gateway» no es magia: el equipo consulta su <b>tabla de rutas</b>. En Linux se ve con <code>ip route</code> (o <code>route -n</code>, con máscaras). Un PC normal tiene dos líneas:</p>
      <ul><li><code>192.168.10.0/24 dev eth0 proto kernel scope link</code>: su propia red. Sin <code>via</code>: directa. La crea el sistema solo al ponerle la IP.</li><li><code>default via 192.168.10.1 dev eth0</code>: todo lo demás, al gateway. Esta es la que pones tú (o el DHCP).</li></ul>
      <p>Para saber qué haría con una IP concreta: <code>ip route get 192.168.20.30</code>. Si responde con <code>via</code>, va por un router.</p>`,
      k: ['ip route: ver la tabla.', 'default = gateway.', 'ip route get <ip>: qué ruta usaría.'],
      rel: ['prefijo', 'windows', 'sin-gw'], les: 3, dg: DG.tabla,
    },
    {
      id: 'prefijo', sec: 2, t: 'Gana el prefijo más largo', s: 'Si coinciden varias rutas, gana la más concreta: la de prefijo más largo. La default (/0) solo gana si no hay otra.',
      cap: 'La regla con la que deciden todos los routers del mundo.',
      b: `<p>Para cada fila de la tabla, el equipo hace la cuenta: IP de destino AND máscara de la fila. Si sale la red de la fila, <b>coincide</b>. Muchas veces coinciden varias. Entonces gana la de <b>prefijo más largo</b>: la que fija más bits, la más concreta.</p>
      <p>La ruta <code>default</code> es <code>0.0.0.0/0</code>: no fija ningún bit, así que coincide con <b>cualquier</b> IP… y siempre pierde contra cualquier otra que coincida. Por eso es la de «último recurso».</p>
      <p>Así deciden también los routers de Internet, con tablas de cientos de miles de rutas.</p>`,
      k: ['IP AND máscara de la fila.', 'Varias coinciden: gana la más larga.', 'La default coincide con todo y gana la última.'],
      err: 'Pensar que la tabla se lee de arriba abajo y gana la primera. El orden no importa: importa el prefijo.',
      rel: ['tabla', 'estatica', 'and'], les: 1, dg: DG.prefijo,
    },
    {
      id: 'estatica', sec: 2, t: 'Rutas estáticas', s: 'Para llegar a una red que tu gateway no conoce, añades una ruta a mano: esa red, por ese otro router.',
      cap: 'Dos routers en el aula: cada red por el suyo.',
      b: `<p>A veces hay más de un router en tu red. En la escuela, el <b>Router 2</b> (<code>192.168.10.254</code>) da a la red del taller (<code>10.99.0.0/24</code>), y el router principal no sabe nada de ella.</p>
      <p>Con solo la default, PC-A mandaría lo del taller al router principal, que lo sacaría a Internet. Para evitarlo se añade una <b>ruta estática</b>:</p>
      <p><code>sudo ip route add 10.99.0.0/24 via 192.168.10.254</code></p>
      <p>Como es más concreta (/24) que la default (/0), gana para el taller, y todo lo demás sigue yendo al gateway. El <code>via</code> tiene que ser un router de tu red. En Windows: <code>route add 10.99.0.0 mask 255.255.255.0 192.168.10.254</code>.</p>`,
      k: ['ip route add <red>/<p> via <router>.', 'Gana por prefijo más largo.', 'No toques la default para esto.'],
      net: 'Las rutas añadidas con ip route se pierden al reiniciar. Para que duren, van en la configuración de red del sistema (NetworkManager, netplan…).',
      rel: ['prefijo', 'tabla'], les: 7, dg: DG.estatica,
    },
    {
      id: 'windows', sec: 2, t: 'El gateway en Windows', s: 'ipconfig enseña la «puerta de enlace predeterminada»; route print, la tabla entera; tracert, el camino.',
      cap: 'Lo mismo de siempre, con otros nombres.',
      b: `<p>En Windows todo esto existe con otros nombres:</p>
      <ul><li><code>ipconfig</code>: IP, máscara y <b>puerta de enlace predeterminada</b> de cada tarjeta.</li><li><code>route print -4</code>: la tabla de rutas. La default es la fila <code>0.0.0.0 0.0.0.0</code>, y las rutas directas dicen <b>En vínculo</b>.</li><li><code>tracert</code>: el traceroute de Windows.</li><li><code>route add</code> y <code>route delete</code>: añadir y quitar rutas (desde una consola de administrador).</li></ul>
      <p>La cuenta y la regla del prefijo más largo son exactamente las mismas.</p>`,
      k: ['ipconfig: la puerta de enlace.', 'route print: la tabla.', 'En vínculo = directa.'],
      rel: ['tabla'], les: 1, dg: DG.windows,
    },
    {
      id: 'sin-gw', sec: 3, t: 'Sin gateway', s: 'Tu red funciona perfectamente; todo lo de fuera falla con «Network is unreachable».',
      cap: 'Falta la línea default.',
      b: `<p>Si un equipo no tiene gateway, su tabla solo tiene la ruta de su red. Con los vecinos habla sin problema, pero para cualquier otra red <b>no hay ninguna ruta que coincida</b>.</p>
      <p>El resultado es inconfundible: <code>ping: connect: Network is unreachable</code>. El paquete ni siquiera sale: no hay ARP ni trama.</p>
      <p>Pasa mucho al poner la IP a mano y olvidar el gateway. Se arregla con <code>sudo ip route add default via &lt;gateway&gt;</code>.</p>`,
      k: ['Network is unreachable: no hay ruta.', 'Su red sigue funcionando.', 'Ni siquiera hay ARP.'],
      rel: ['tabla', 'gw-malo'], les: 4, dg: DG.sinGw,
    },
    {
      id: 'gw-malo', sec: 3, t: 'Un gateway mal puesto', s: 'Fuera de tu red, inexistente o que no es un router: cada error falla de una forma distinta.',
      cap: 'Mira cómo falla para saber qué pasa.',
      b: `<p>Un gateway mal puesto falla de tres maneras, y cada una deja su pista:</p>
      <ul><li><b>Fuera de tu red</b>: Linux no lo acepta (<code>Nexthop has invalid gateway</code>). Es como no tener gateway: <code>Network is unreachable</code>.</li><li><b>No existe</b> (o está apagado): el equipo pregunta por ARP la MAC del gateway y nadie contesta. ping dice <code>Destination Host Unreachable</code> <b>desde tu propia IP</b>, y en <code>ip neigh</code> el gateway sale FAILED.</li><li><b>Es un PC</b>, no un router: la trama le llega, pero la IP no es suya y no reenvía. Solo ves un timeout.</li></ul>`,
      k: ['Fuera de tu red: unreachable.', 'No existe: falla el ARP.', 'Un PC: timeout.'],
      err: 'Poner de gateway la IP del servidor o del PC del profesor «porque tiene Internet». Tiene que ser el router.',
      rel: ['gateway', 'sin-gw'], les: 5, dg: DG.gwMalo,
    },
    {
      id: 'vuelta', sec: 3, t: 'La vuelta también cuenta', s: 'Un ping es ida y vuelta. Si el destino no sabe volver hasta ti, verás un timeout aunque tu lado esté perfecto.',
      cap: 'La ida llega; la respuesta se queda en el servidor.',
      b: `<p>Para contestar, el destino hace <b>su propia</b> cuenta con <b>su</b> tabla de rutas. Si a él le falta el gateway (o lo tiene mal), tu ping llega, pero la respuesta no puede salir.</p>
      <p>Desde tu lado solo ves un timeout, igual que con un firewall. La pista para distinguirlo: <b>desde su propia red sí contesta</b>. Si los de su red llegan y los de fuera no, mira el gateway del destino.</p>
      <p>En redes grandes pasa lo mismo con los routers: cada uno necesita una ruta de ida y otra de vuelta.</p>`,
      k: ['Cada lado usa su tabla.', 'Desde su red contesta, desde fuera no: su gateway.', 'Un timeout no siempre es culpa tuya.'],
      rel: ['gw-malo', 'router'], les: 6, dg: DG.vuelta,
    },
    {
      id: 'mascara', sec: 3, t: 'La máscara mal puesta', s: 'Con una máscara demasiado grande, el equipo cree que redes ajenas son la suya y no las manda al gateway.',
      cap: 'Con /16, el laboratorio «parece» el aula.',
      b: `<p>La máscara decide qué es local. Si PC-A tiene <code>/16</code> en vez de <code>/24</code>, para él <code>192.168.20.30</code> está en su red (las dos dan <code>192.168.0.0</code>). Así que no se lo da al router: pregunta por ARP <b>en el aula</b>, donde nadie tiene esa IP.</p>
      <p>Lo desconcertante: Internet <b>sí funciona</b> (<code>8.8.8.8</code> no cae dentro de su /16 y va al gateway), pero el laboratorio no. Síntoma: <code>Destination Host Unreachable</code> desde tu propia IP.</p>
      <p>Al revés, una máscara demasiado pequeña hace que vecinos del mismo switch pasen por el router. Funciona, pero da vueltas innecesarias.</p>`,
      k: ['Máscara grande: cree local lo que no es.', 'Falla el ARP en tu red.', 'Revisa IP, máscara y gateway juntos.'],
      rel: ['and', 'gw-malo'], dg: DG.mascara,
    },
  ],
};
