// Módulo 5 · IPv4 y máscaras: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, BAD, ACC_D, LAYER, SHEET, LINE } from '../../kit/diagram';
import { bin8 } from '../../engine/ipv4';

const NET = LAYER[3],
  HOST = LAYER[4],
  NET_T = '#e3f3ea',
  HOST_T = '#e7edfa';
/** una casilla de bit; `k` = n (red), h (host) o nada */
const cell = (x: number, y: number, v: string | number, k: '' | 'n' | 'h' = '', w = 26, on = false) => {
  const st = k === 'n' ? NET : k === 'h' ? HOST : LINE;
  const fill = on ? (k === 'h' ? HOST : k === 'n' ? '#1f7547' : INK) : k === 'n' ? NET_T : k === 'h' ? HOST_T : SHEET;
  return `<rect x="${x}" y="${y}" width="${w - 3}" height="26" rx="5" fill="${fill}" stroke="${st}" stroke-width="1.4"/>` + G.t(x + (w - 3) / 2, y + 18, String(v), { f: FONT.m, s: 13, w: 700, c: on ? '#fff' : INK });
};
/** una fila de 8 bits a partir de un número */
const byteRow = (x: number, y: number, n: number, kind: (i: number) => '' | 'n' | 'h' = () => '', w = 26, hi = false) =>
  bin8(n)
    .split('')
    .map((b, i) => cell(x + i * w, y, b, kind(i), w, hi && b === '1'))
    .join('');
const lab = (x: number, y: number, t: string, a = 'end') => G.t(x, y, t, { a, s: 12.5, c: SOFT });

const DG: Record<string, () => string> = {
  queEs: () =>
    G.svg(230, 'La MAC identifica la tarjeta y la IP dice en qué red está el equipo',
      G.dev(130, 70, 'pc', 'PC del aula', 'eth0') +
      G.box(250, 40, 170, 60, ['MAC', '52:54:00:3a:1c:07'], { mono2: true, st: LAYER[2], sw: 2 }) +
      G.box(440, 40, 170, 60, ['IP', '192.168.10.23/24'], { mono2: true, st: NET, sw: 2 }) +
      G.t(335, 125, ['viene de fábrica', 'en la tarjeta'], { s: 12.5, c: MUTE }) + G.t(525, 125, ['la pone la red', '(a mano o por DHCP)'], { s: 12.5, c: MUTE }) +
      G.hand(335, 195, 'como tu DNI', ACC_D) + G.hand(525, 195, 'como tu dirección postal', ACC_D)),
  bits: () =>
    G.svg(190, 'Cada bit de un octeto vale el doble que el de su derecha',
      [128, 64, 32, 16, 8, 4, 2, 1].map((v, i) => G.t(110 + i * 54 + 22, 40, String(v), { f: FONT.m, s: 13, w: 700, c: SOFT })).join('') +
      '11000000'.split('').map((b, i) => cell(110 + i * 54, 52, b, '', 48, b === '1')).join('') +
      lab(96, 70, 'bits') + lab(96, 44, 'valor') +
      G.t(320, 130, '128 + 64 = 192', { f: FONT.m, s: 18, w: 700, c: INK }) +
      G.hand(320, 170, 'el número es la suma de los bits encendidos', ACC_D)),
  octetos: () =>
    G.svg(200, 'Una IPv4 son 32 bits partidos en cuatro octetos',
      [192, 168, 10, 23].map((n, q) => G.t(92 + q * 152, 34, String(n), { f: FONT.m, s: 20, w: 700, c: INK }) + (q < 3 ? G.t(168 + q * 152, 34, '.', { f: FONT.m, s: 20, w: 700, c: MUTE }) : '') + byteRow(20 + q * 152, 60, n, () => '', 18) +
        G.w([[22 + q * 152, 98], [22 + q * 152, 106], [160 + q * 152, 106], [160 + q * 152, 98]], LINE, { sw: 1.5 }) + G.t(91 + q * 152, 126, `octeto ${q + 1}`, { s: 12, c: MUTE })).join('') +
      G.hand(320, 175, '4 × 8 = 32 bits', ACC_D)),
  convertir: () => {
    const steps: [number, number, number][] = [[172, 128, 44], [44, 32, 12], [12, 8, 4], [4, 4, 0]];
    return G.svg(250, 'Pasar 172 a binario restando los valores de mayor a menor',
      G.t(30, 28, 'Quedan', { a: 'start', s: 12.5, c: MUTE }) + G.t(140, 28, '¿cabe el bit?', { a: 'start', s: 12.5, c: MUTE }) + G.t(290, 28, 'resto', { a: 'start', s: 12.5, c: MUTE }) +
      steps.map(([a, v, r], i) => G.t(30, 58 + i * 30, String(a), { a: 'start', f: FONT.m, s: 15, w: 700, c: INK }) + G.t(140, 58 + i * 30, `sí, el de ${v}`, { a: 'start', f: FONT.m, s: 14, c: NET }) + G.t(290, 58 + i * 30, `${a} − ${v} = ${r}`, { a: 'start', f: FONT.m, s: 14, c: SOFT })).join('') +
      [128, 64, 32, 16, 8, 4, 2, 1].map((v, i) => G.t(420 + i * 26 + 11, 70, String(v), { f: FONT.m, s: 9.5, c: MUTE })).join('') +
      '10101100'.split('').map((b, i) => cell(420 + i * 26, 80, b, '', 26, b === '1')).join('') +
      G.t(522, 135, '172 = 10101100', { f: FONT.m, s: 16, w: 700, c: INK }) +
      G.hand(522, 215, ['al revés: suma los', 'valores de los unos'], ACC_D));
  },
  mascara: () =>
    G.svg(220, 'La máscara marca con unos la parte de red y con ceros la de host',
      lab(90, 62, 'IP') + lab(90, 98, 'máscara') +
      [192, 168, 10, 23].map((n, q) => byteRow(100 + q * 132, 44, n, () => (q < 3 ? 'n' : 'h'), 16)).join('') +
      [255, 255, 255, 0].map((n, q) => byteRow(100 + q * 132, 80, n, () => (q < 3 ? 'n' : 'h'), 16)).join('') +
      G.w([[492, 30], [492, 120]], INK, { sw: 2.5, d: '5 4' }) +
      G.t(290, 150, 'red: 24 bits', { f: FONT.d, s: 15, w: 700, c: NET }) + G.t(560, 150, 'host: 8', { f: FONT.d, s: 15, w: 700, c: HOST }) +
      G.hand(320, 200, '255.255.255.0 es lo mismo que /24', ACC_D)),
  prefijo: () =>
    G.svg(250, 'Prefijos y máscaras más comunes',
      ([[8, '255.0.0.0'], [16, '255.255.0.0'], [24, '255.255.255.0'], [26, '255.255.255.192']] as [number, string][]).map(([p, m], i) =>
        G.t(30, 44 + i * 50, '/' + p, { a: 'start', f: FONT.m, s: 18, w: 700, c: INK }) +
        Array.from({ length: 32 }, (_, b) => `<rect x="${100 + b * 11 + Math.floor(b / 8) * 6}" y="${28 + i * 50}" width="9" height="22" rx="2" fill="${b < p ? NET : HOST_T}" stroke="${b < p ? NET : HOST}" stroke-width="1"/>`).join('') +
        G.t(490, 44 + i * 50, m, { a: 'start', f: FONT.m, s: 14, c: SOFT })).join('') +
      G.hand(320, 240, 'el número dice cuántos unos tiene la máscara', ACC_D)),
  and: () =>
    G.svg(240, 'IP AND máscara da la dirección de red',
      G.t(320, 24, 'Último octeto de 192.168.10.100/26', { f: FONT.d, s: 14, w: 700, c: INK }) +
      lab(170, 62, 'IP: 100') + lab(170, 98, 'máscara: 192') + lab(170, 146, 'red: 64') +
      byteRow(190, 44, 100, (i) => (i < 2 ? 'n' : 'h'), 30) + byteRow(190, 80, 192, (i) => (i < 2 ? 'n' : 'h'), 30) +
      G.w([[190, 116], [427, 116]], INK, { sw: 2 }) +
      byteRow(190, 128, 64, (i) => (i < 2 ? 'n' : 'h'), 30, true) +
      G.t(530, 62, '1 AND 1 = 1', { a: 'start', f: FONT.m, s: 12.5, c: SOFT }) + G.t(530, 82, '1 AND 0 = 0', { a: 'start', f: FONT.m, s: 12.5, c: SOFT }) + G.t(530, 102, '0 AND x = 0', { a: 'start', f: FONT.m, s: 12.5, c: SOFT }) +
      G.hand(320, 205, ['la parte de red pasa tal cual;', 'la de host se queda a 0'], ACC_D)),
  redBcast: () =>
    G.svg(200, 'En 192.168.10.0/24 la primera es la red, la última el broadcast y el resto para equipos',
      `<rect x="40" y="60" width="560" height="40" rx="8" fill="${HOST_T}" stroke="${HOST}" stroke-width="1.5"/>` +
      `<rect x="40" y="60" width="60" height="40" rx="8" fill="${NET}"/><rect x="540" y="60" width="60" height="40" rx="8" fill="${BAD}"/>` +
      G.t(70, 85, '.0', { f: FONT.m, s: 14, w: 700, c: '#fff' }) + G.t(570, 85, '.255', { f: FONT.m, s: 14, w: 700, c: '#fff' }) +
      G.t(320, 85, '.1 a .254: equipos', { f: FONT.m, s: 14, w: 700, c: INK }) +
      G.t(70, 125, ['red', 'host a 0'], { s: 12.5, c: SOFT }) + G.t(570, 125, ['broadcast', 'host a 1'], { s: 12.5, c: SOFT }) +
      G.t(320, 40, '192.168.10.0/24', { f: FONT.m, s: 15, w: 700, c: INK }) +
      G.hand(320, 185, 'ni la primera ni la última se ponen a un equipo', ACC_D)),
  hosts: () => {
    const R: [number, number][] = [[24, 254], [25, 126], [26, 62], [27, 30], [28, 14], [30, 2]];
    return G.svg(250, 'Equipos que caben según el prefijo',
      R.map(([p, n], i) => G.t(60, 40 + i * 34, '/' + p, { a: 'end', f: FONT.m, s: 15, w: 700, c: INK }) + `<rect x="72" y="${24 + i * 34}" width="${Math.max(6, (n / 254) * 420)}" height="22" rx="5" fill="${NET}"/>` + G.t(80 + Math.max(6, (n / 254) * 420), 40 + i * 34, `${n} = 2${'⁰¹²³⁴⁵⁶⁷⁸'[32 - p]} − 2`, { a: 'start', f: FONT.m, s: 13, c: SOFT })).join('') +
      G.hand(470, 160, ['cada bit más de red', 'parte el bloque a la mitad'], ACC_D));
  },
  misma: () =>
    G.svg(270, 'Cada equipo compara su red con la del destino usando su máscara',
      G.dev(100, 60, 'pc', 'PC-A', '192.168.10.23/24', NET) + G.dev(320, 60, 'pc', 'PC-B', '192.168.10.50', NET) + G.dev(540, 60, 'pc', 'PC-C', '192.168.1.40', BAD) +
      G.t(320, 126, ['192.168.10.0', '= 192.168.10.0'], { f: FONT.m, s: 12.5, w: 700, c: NET }) + G.ok(320, 166, 10) + G.t(320, 198, 'misma red: directo', { s: 12.5, c: SOFT }) +
      G.t(540, 126, ['192.168.10.0', '≠ 192.168.1.0'], { f: FONT.m, s: 12.5, w: 700, c: BAD }) + G.bad(540, 166, 10) + G.t(540, 198, 'otra red: al gateway', { s: 12.5, c: SOFT }) +
      G.hand(110, 140, ['PC-A hace la', 'cuenta con su /24'], ACC_D)),
  privadas: () =>
    G.svg(240, 'Los tres rangos de IP privadas',
      ([['10.0.0.0/8', '10.0.0.0 a 10.255.255.255', 'redes grandes'], ['172.16.0.0/12', '172.16.0.0 a 172.31.255.255', 'empresas medianas'], ['192.168.0.0/16', '192.168.0.0 a 192.168.255.255', 'casas y aulas']] as string[][]).map(([r, d, u], i) =>
        `<rect x="20" y="${18 + i * 56}" width="8" height="44" rx="3" fill="${NET}"/>` + G.t(40, 36 + i * 56, r, { a: 'start', f: FONT.m, s: 15, w: 700, c: INK }) + G.t(40, 55 + i * 56, d, { a: 'start', s: 12.5, c: MUTE }) + G.t(360, 46 + i * 56, u, { a: 'start', s: 13, c: SOFT })).join('') +
      G.hand(320, 220, 'no salen a Internet tal cual: el router hace NAT', ACC_D)),
  especiales: () =>
    G.svg(260, 'Direcciones con un significado especial',
      ([['127.0.0.1', 'loopback: el propio equipo'], ['169.254.x.x', 'enlace local: el DHCP no contestó'], ['0.0.0.0', '«esta red» o «cualquier dirección»'], ['255.255.255.255', 'broadcast a toda la red local'], ['224.0.0.0/4', 'multicast: para un grupo']] as string[][]).map(([a, d], i) =>
        G.t(30, 36 + i * 42, a, { a: 'start', f: FONT.m, s: 15, w: 700, c: INK }) + G.t(220, 36 + i * 42, d, { a: 'start', s: 13.5, c: SOFT })).join('')),
  clases: () =>
    G.svg(240, 'Las antiguas clases de direcciones según el primer octeto',
      ([['A', '1 a 126', '/8', NET], ['B', '128 a 191', '/16', HOST], ['C', '192 a 223', '/24', LAYER[7]], ['D', '224 a 239', 'multicast', MUTE], ['E', '240 a 255', 'reservadas', MUTE]] as string[][]).map(([c, r, m, col], i) =>
        `<rect x="${20 + i * 122}" y="30" width="110" height="110" rx="12" fill="${SHEET}" stroke="${col}" stroke-width="2.5"/>` + G.t(75 + i * 122, 74, c, { f: FONT.d, s: 30, w: 800, c: col }) + G.t(75 + i * 122, 102, r, { f: FONT.m, s: 12, c: INK }) + G.t(75 + i * 122, 124, m, { f: FONT.m, s: 12, c: MUTE })).join('') +
      G.hand(320, 200, 'historia: desde 1993 manda el prefijo (CIDR), no la clase', ACC_D)),
  configurar: () =>
    G.svg(250, 'Ver y cambiar la IP en Linux',
      `<rect x="20" y="16" width="600" height="160" rx="10" fill="#1d2330"/>` +
      ([['$ ip -br a', '#9aa1ab'], ['eth0   UP   192.168.10.23/24', '#e9e3d4'], ['$ sudo ip addr add 192.168.10.40/24 dev eth0', '#9aa1ab'], ['$ sudo ip route add default via 192.168.10.1', '#9aa1ab'], ['$ ipcalc 192.168.10.40/24', '#9aa1ab']] as string[][]).map(([t, c], i) => G.t(40, 46 + i * 28, t, { a: 'start', f: FONT.m, s: 13.5, c })).join('') +
      G.hand(320, 225, 'ver no necesita permisos; cambiar, sudo', ACC_D)),
  errores: () =>
    G.svg(250, 'Los cuatro fallos de configuración más típicos',
      ([['Otra red', '192.168.1.40 en un aula 192.168.10.0/24'], ['Máscara distinta', '/25 en un equipo de un /24'], ['IP repetida', 'dos equipos con la .23'], ['IP de red o broadcast', '.0 o .255 en un /24']] as string[][]).map(([t, d], i) => {
        const x = 20 + (i % 2) * 310,
          y = 20 + Math.floor(i / 2) * 100;
        return `<rect x="${x}" y="${y}" width="290" height="84" rx="10" fill="#fbe7e5" stroke="${BAD}" stroke-width="1.5"/>` + G.bad(x + 24, y + 28, 9) + G.t(x + 42, y + 33, t, { a: 'start', f: FONT.d, s: 15, w: 700, c: INK }) + G.t(x + 18, y + 62, d, { a: 'start', f: FONT.m, s: 12, c: SOFT });
      }).join('') +
      G.t(320, 235, 'En los cuatro casos el cable está bien: falla la configuración.', { s: 13, c: SOFT })),
};

export const CONCEPTS: ConceptSet = {
  sections: ['La dirección', 'La máscara', 'Red, broadcast y equipos', 'Tipos de dirección', 'En la práctica'],
  items: [
    {
      id: 'que-es', sec: 0, t: '¿Qué es una dirección IP?', s: 'El número que dice en qué red está un equipo y cuál es dentro de ella. Es la dirección de la capa 3.',
      cap: 'La MAC viene grabada en la tarjeta; la IP depende de la red en la que estés.',
      b: `<p>En el módulo 4 viste que cada tarjeta tiene una <b>MAC</b>. Sirve para entregar tramas dentro de una red local, pero no dice <b>dónde</b> está el equipo: es como un DNI.</p>
      <p>La <b>dirección IP</b> es como una dirección postal. Tiene una parte que dice la <b>red</b> (la calle) y otra que dice el <b>equipo</b> dentro de esa red (el número del portal). Con ella los routers saben hacia dónde mandar cada paquete, aunque el destino esté en otro país.</p>
      <ul><li>La usa la <b>capa 3</b>, la de red.</li><li>No viene de fábrica: la pones tú a mano o te la da un servidor <b>DHCP</b> (módulo 8).</li><li>Si llevas el portátil a otra red, cambia de IP; su MAC sigue igual.</li></ul>
      <p>En este módulo trabajamos con <b>IPv4</b>, la versión que sigue usando casi todo el mundo. IPv6 tiene su propio módulo.</p>`,
      k: ['IP: dónde está el equipo (red + equipo).', 'MAC: qué tarjeta es.', 'La IP la pone la red; la MAC, el fabricante.'],
      net: 'Tu PC del aula y tu portátil en casa pueden tener la misma IP, 192.168.1.x, porque están en redes distintas.',
      rel: ['bits', 'octetos', 'mascara'], les: 0, dg: DG.queEs,
    },
    {
      id: 'bits', sec: 0, t: 'Bits y valores', s: 'En binario cada bit vale el doble que el de su derecha: 128, 64, 32, 16, 8, 4, 2 y 1.',
      cap: 'Con los bits de 128 y 64 encendidos, el octeto vale 192.',
      b: `<p>Los ordenadores solo guardan <b>bits</b>: ceros y unos. Para escribir un número en binario, cada posición vale el doble que la de su derecha. En un grupo de 8 bits:</p>
      <p><code>128 64 32 16 8 4 2 1</code></p>
      <p>El número es la <b>suma de los bits encendidos</b>. Por ejemplo, <code>11000000</code> son 128 + 64 = <b>192</b>, y <code>00001010</code> son 8 + 2 = <b>10</b>.</p>
      <p>Con los 8 encendidos se llega a 255, y con todos apagados a 0. Por eso cada número de una IP va de 0 a 255.</p>`,
      k: ['Valores: 128, 64, 32, 16, 8, 4, 2, 1.', 'El número es la suma de los unos.', '8 bits: de 0 a 255.'],
      err: 'Escribir una IP con un número mayor que 255, como 192.168.1.300. No cabe en 8 bits: no es una IP.',
      rel: ['octetos', 'convertir'], les: 0, dg: DG.bits,
    },
    {
      id: 'octetos', sec: 0, t: 'Cuatro octetos', s: 'Una IPv4 son 32 bits. Se escriben en cuatro grupos de 8, en decimal y separados por puntos.',
      cap: '192.168.10.23 es la forma cómoda de escribir 32 bits.',
      b: `<p>Una dirección IPv4 tiene <b>32 bits</b>. Escritos tal cual serían ilegibles:</p>
      <p><code>11000000101010000000101000010111</code></p>
      <p>Por eso se parten en <b>cuatro octetos</b> (grupos de 8 bits), cada uno se pasa a decimal y se separan con puntos. Es la <b>notación decimal con puntos</b>: <code>192.168.10.23</code>.</p>
      <p>Con 32 bits hay 2<sup>32</sup>, unos <b>4.300 millones</b> de direcciones. Parecen muchas, pero no llegan para todos los dispositivos del mundo: por eso existen las IP privadas, el NAT y, a la larga, IPv6.</p>`,
      k: ['32 bits = 4 octetos de 8.', 'Cada octeto, de 0 a 255.', 'Unos 4.300 millones de direcciones en total.'],
      rel: ['bits', 'privadas'], les: 0, dg: DG.octetos,
    },
    {
      id: 'convertir', sec: 0, t: 'Pasar de decimal a binario', s: 'Ve restando los valores de los bits, de mayor a menor. Cada uno que quepa es un 1.',
      cap: '172 = 128 + 32 + 8 + 4, así que en binario es 10101100.',
      b: `<p><b>De binario a decimal</b> es fácil: suma los valores de los bits que estén a 1.</p>
      <p><b>De decimal a binario</b>, el método de la resta:</p>
      <ol><li>Empieza por el bit de 128. ¿El número es 128 o más? Entonces ese bit es 1 y le restas 128. Si no, es 0.</li><li>Sigue con 64, 32, 16… con lo que te quede.</li><li>Cuando el resto llega a 0, los bits que faltan son 0.</li></ol>
      <p>Ejemplo con <b>172</b>: cabe el 128 (quedan 44), no cabe el 64, cabe el 32 (quedan 12), no cabe el 16, cabe el 8 (quedan 4), cabe el 4 (queda 0). Resultado: <code>10101100</code>.</p>
      <p>Merece la pena aprenderse los valores de las máscaras: 128, 192, 224, 240, 248, 252, 254 y 255.</p>`,
      k: ['Binario a decimal: suma.', 'Decimal a binario: resta de mayor a menor.', '192 = 11000000, 255 = 11111111.'],
      rel: ['bits', 'mascara'], les: 0, dg: DG.convertir,
    },
    {
      id: 'mascara', sec: 1, t: 'La máscara', s: 'Indica qué parte de la IP es la red y qué parte es el equipo: unos seguidos y después ceros.',
      cap: 'Con 255.255.255.0, los tres primeros octetos son la red y el último el equipo.',
      b: `<p>Una IP por sí sola no dice dónde acaba la red. Para eso está la <b>máscara de red</b>, otro número de 32 bits que acompaña siempre a la IP:</p>
      <ul><li>donde la máscara tiene <b>1</b>, el bit de la IP es de la <b>red</b>;</li><li>donde tiene <b>0</b>, es del <b>host</b> (el equipo).</li></ul>
      <p>Los unos van siempre <b>seguidos</b> y al principio. Por eso un octeto de máscara solo puede valer 0, 128, 192, 224, 240, 248, 252, 254 o 255. <code>255.255.0.255</code> no es una máscara.</p>
      <p>Todos los equipos de una misma red tienen la <b>misma parte de red</b> y la <b>misma máscara</b>. La parte de host es lo que los distingue.</p>`,
      k: ['1 en la máscara: red. 0: host.', 'Los unos van seguidos.', 'Misma red = misma parte de red y misma máscara.'],
      err: 'Poner a un equipo una máscara distinta de la del resto. Unos equipos lo verán y otros no.',
      rel: ['prefijo', 'and', 'misma-red'], les: 1, dg: DG.mascara,
    },
    {
      id: 'prefijo', sec: 1, t: 'El prefijo: /24', s: 'Otra forma de escribir la máscara: el número de unos que tiene. /24 es 255.255.255.0.',
      cap: 'Cuantos más unos, más grande el prefijo y más pequeña la red.',
      b: `<p>Escribir <code>255.255.255.0</code> cada vez es largo. Desde 1993 se usa la <b>notación CIDR</b>: se pone una barra y cuántos bits a 1 tiene la máscara.</p>
      <p><code>192.168.10.23/24</code> = IP 192.168.10.23 con máscara 255.255.255.0.</p>
      <table><thead><tr><th>Prefijo</th><th>Máscara</th><th>Equipos</th></tr></thead><tbody>
      <tr><td>/8</td><td>255.0.0.0</td><td>16.777.214</td></tr><tr><td>/16</td><td>255.255.0.0</td><td>65.534</td></tr><tr><td>/24</td><td>255.255.255.0</td><td>254</td></tr><tr><td>/25</td><td>255.255.255.128</td><td>126</td></tr><tr><td>/26</td><td>255.255.255.192</td><td>62</td></tr><tr><td>/30</td><td>255.255.255.252</td><td>2</td></tr>
      </tbody></table>
      <p>Linux muestra siempre el prefijo (<code>ip a</code>); Windows suele mostrar la máscara (<code>ipconfig</code>). Son lo mismo.</p>`,
      k: ['/n = n unos en la máscara.', '/24 = 255.255.255.0.', 'Prefijo grande, red pequeña.'],
      rel: ['mascara', 'hosts'], les: 1, dg: DG.prefijo,
    },
    {
      id: 'and', sec: 1, t: 'La operación AND', s: 'Para sacar la dirección de red se hace IP AND máscara, bit a bit: solo 1 y 1 dan 1.',
      cap: '100 AND 192 = 64: la red de 192.168.10.100/26 es 192.168.10.64.',
      b: `<p>El equipo calcula su red con una operación lógica muy simple, el <b>AND</b>, bit a bit entre la IP y la máscara:</p>
      <p><code>1 AND 1 = 1</code>, <code>1 AND 0 = 0</code>, <code>0 AND 1 = 0</code>, <code>0 AND 0 = 0</code>.</p>
      <p>Como la máscara tiene unos en la parte de red, esos bits de la IP <b>pasan tal cual</b>. Como tiene ceros en la de host, esa parte <b>sale a 0</b>. El resultado es la <b>dirección de red</b>.</p>
      <p>Truco: con prefijos múltiplos de 8 (/8, /16, /24) no hace falta binario: copias los octetos de red y pones a 0 los demás. Con /26, /27… solo hay que hacer la cuenta en el octeto donde cae el corte.</p>`,
      k: ['Red = IP AND máscara.', 'Parte de red: igual. Parte de host: a 0.', 'Solo hay que calcular el octeto del corte.'],
      rel: ['mascara', 'red-broadcast', 'misma-red'], les: 1, dg: DG.and,
    },
    {
      id: 'red-broadcast', sec: 2, t: 'Dirección de red y broadcast', s: 'En cada red, la primera dirección es la de la red y la última la de broadcast. Ninguna se pone a un equipo.',
      cap: 'En 192.168.10.0/24 quedan para equipos de la .1 a la .254.',
      b: `<p>Dentro del bloque de una red hay dos direcciones reservadas:</p>
      <ul><li>La <b>dirección de red</b>: todos los bits de host a <b>0</b>. Es el nombre de la red, por ejemplo <code>192.168.10.0/24</code>. Aparece en las tablas de rutas.</li>
      <li>La de <b>broadcast</b>: todos los bits de host a <b>1</b>, por ejemplo <code>192.168.10.255</code>. Un paquete a esa dirección lo reciben <b>todos</b> los equipos de la red.</li></ul>
      <p>El resto, de la primera a la penúltima, son para equipos. Normalmente el router se queda con la primera (<code>.1</code>) o la última (<code>.254</code>), por costumbre.</p>`,
      k: ['Red: host a 0.', 'Broadcast: host a 1.', 'Equipos: todas las de en medio.'],
      err: 'Configurar un equipo con la .0 o la .255 de un /24. Linux lo deja hacer, pero el equipo no funcionará bien.',
      rel: ['hosts', 'and'], les: 2, dg: DG.redBcast,
    },
    {
      id: 'hosts', sec: 2, t: '¿Cuántos equipos caben?', s: 'Con h bits de host caben 2 elevado a h direcciones; menos la de red y la de broadcast, quedan 2^h − 2 equipos.',
      cap: 'Cada bit que pasa de host a red parte el bloque por la mitad.',
      b: `<p>Si la máscara deja <b>h bits de host</b>, el bloque tiene 2<sup>h</sup> direcciones. Quitando la de red y la de broadcast:</p>
      <p><b>equipos = 2<sup>h</sup> − 2</b></p>
      <ul><li>/24: h = 8, 256 − 2 = <b>254</b>.</li><li>/26: h = 6, 64 − 2 = <b>62</b>.</li><li>/30: h = 2, 4 − 2 = <b>2</b>, justo para unir dos routers.</li></ul>
      <p>El tamaño del bloque también te dice dónde empiezan las redes: con /26 los bloques son de 64, así que las redes empiezan en .0, .64, .128 y .192. Esto es la base de las <b>subredes</b> (módulo 11).</p>`,
      k: ['Equipos = 2^h − 2.', '/24: 254. /26: 62. /30: 2.', 'Bloques de 2^h: ahí empieza cada red.'],
      rel: ['red-broadcast', 'prefijo'], les: 2, dg: DG.hosts,
    },
    {
      id: 'misma-red', sec: 2, t: '¿Están en la misma red?', s: 'Un equipo aplica su máscara a su IP y a la del destino. Si sale la misma red, entrega directo; si no, al gateway.',
      cap: 'PC-A llega directo a PC-B. Para llegar a PC-C necesita un router.',
      b: `<p>Es la decisión más importante de la capa 3, y cada equipo la toma <b>antes de enviar cada paquete</b>:</p>
      <ol><li>Calcula su red: su IP AND su máscara.</li><li>Calcula la red del destino con <b>su misma máscara</b>.</li><li>Si coinciden, el destino está en su red: lo entrega directamente (averigua su MAC con ARP, módulo 6).</li><li>Si no, se lo manda a su <b>gateway</b>, el router de su red (módulo 7). Si no tiene gateway: «Network is unreachable».</li></ol>
      <p>Ojo: estar enchufados al mismo switch <b>no basta</b>. Si las IP son de redes distintas, los equipos no se hablan directamente aunque el cable sea el mismo.</p>`,
      k: ['Compara las dos redes con tu máscara.', 'Iguales: directo. Distintas: gateway.', 'Mismo switch no significa misma red.'],
      net: 'Si conectas tu portátil con IP fija de casa (192.168.1.x) a la red del aula (192.168.10.x), verás el enlace activo pero no llegarás a nadie.',
      rel: ['and', 'mascara', 'errores'], les: 3, dg: DG.misma,
    },
    {
      id: 'privadas', sec: 3, t: 'IP privadas', s: '10.0.0.0/8, 172.16.0.0/12 y 192.168.0.0/16. Se repiten en millones de redes y no salen a Internet sin NAT.',
      cap: 'Los tres rangos reservados para redes privadas (RFC 1918).',
      b: `<p>No hay IP públicas para todos los dispositivos del mundo. La solución fue reservar tres rangos para <b>redes privadas</b>, que cualquiera puede usar dentro de su red:</p>
      <ul><li><code>10.0.0.0/8</code>: de 10.0.0.0 a 10.255.255.255.</li><li><code>172.16.0.0/12</code>: de 172.16.0.0 a <b>172.31</b>.255.255.</li><li><code>192.168.0.0/16</code>: de 192.168.0.0 a 192.168.255.255.</li></ul>
      <p>Como se repiten en millones de redes, los routers de Internet <b>no las encaminan</b>. Para salir, el router de tu red cambia la IP privada por una <b>pública</b>: es el <b>NAT</b> (módulo 17).</p>
      <p>Las <b>públicas</b> son únicas en todo Internet y las reparten los registros regionales a los proveedores.</p>`,
      k: ['10/8, 172.16/12 y 192.168/16.', 'Se repiten; no salen sin NAT.', 'Las públicas son únicas en el mundo.'],
      err: 'Pensar que todo 172.x es privado. Solo de 172.16 a 172.31.',
      rel: ['especiales', 'octetos'], les: 6, dg: DG.privadas,
    },
    {
      id: 'especiales', sec: 3, t: 'Direcciones especiales', s: '127.0.0.1 es el propio equipo, 169.254.x.x sale cuando falla el DHCP y otras no se ponen nunca a un equipo.',
      cap: 'Si ves una 169.254 en un PC, el DHCP no contestó.',
      b: `<ul><li><code>127.0.0.0/8</code>, sobre todo <b>127.0.0.1</b>: <b>loopback</b>, el propio equipo. Un servicio en 127.0.0.1 solo es accesible desde la misma máquina.</li>
      <li><code>169.254.0.0/16</code>: <b>enlace local</b> (en Windows, APIPA). El equipo se la pone solo cuando pide IP por DHCP y nadie le responde. Solo sirve para hablar con equipos de la misma red en la misma situación.</li>
      <li><code>0.0.0.0</code>: «esta red» o «cualquier dirección». Un servidor que escucha en 0.0.0.0 escucha en todas sus IP.</li>
      <li><code>255.255.255.255</code>: broadcast a toda la red local.</li>
      <li><code>224.0.0.0/4</code>: <b>multicast</b>, para grupos de equipos.</li>
      <li><code>100.64.0.0/10</code>: la usan algunos proveedores entre su red y la tuya (CGNAT).</li></ul>`,
      k: ['127.0.0.1: tú mismo.', '169.254: el DHCP no contestó.', '0.0.0.0 y 255.255.255.255 no son de ningún equipo.'],
      net: 'Cuando un PC del aula sale con 169.254, lo primero que se mira es el cable y la VLAN del puerto: el DHCP no le llega.',
      rel: ['privadas', 'configurar'], les: 6, dg: DG.especiales,
    },
    {
      id: 'clases', sec: 3, t: 'Clases A, B y C', s: 'El sistema antiguo: la máscara dependía del primer octeto. Hoy se usa CIDR, pero los nombres siguen apareciendo.',
      cap: 'Las clases eran /8, /16 o /24 según el primer número.',
      b: `<p>Hasta 1993 la máscara no se elegía: venía dada por el <b>primer octeto</b>.</p>
      <ul><li><b>Clase A</b> (1 a 126): /8. Redes enormes, con 16 millones de equipos.</li><li><b>Clase B</b> (128 a 191): /16.</li><li><b>Clase C</b> (192 a 223): /24.</li><li><b>D</b> (224 a 239): multicast. <b>E</b> (240 a 255): reservadas.</li></ul>
      <p>Desperdiciaba muchísimas direcciones: una empresa con 300 equipos necesitaba una clase B con 65.534. Por eso se pasó a <b>CIDR</b>, donde el prefijo puede ser cualquiera: /20, /26, /29…</p>
      <p>Hoy las clases son historia, pero oirás «una clase C» para decir «un /24», e <code>ipcalc</code> todavía las muestra.</p>`,
      k: ['A: /8. B: /16. C: /24.', 'Se decidía por el primer octeto.', 'Hoy manda el prefijo (CIDR).'],
      rel: ['prefijo'], les: 2, dg: DG.clases,
    },
    {
      id: 'configurar', sec: 4, t: 'Ver y poner la IP', s: 'En Linux, ip a para verla y sudo ip addr add para ponerla. En Windows, ipconfig.',
      cap: 'Ver no necesita permisos; cambiar, sí.',
      b: `<p><b>Linux</b>:</p>
      <ul><li><code>ip a</code> (o <code>ip -br a</code>): tus IP con su prefijo.</li><li><code>ip route</code>: tu red y tu gateway.</li><li><code>sudo ip addr add 192.168.10.40/24 dev eth0</code>: pone una IP. Con <code>del</code> la quitas.</li><li><code>sudo ip route add default via 192.168.10.1</code>: pone el gateway.</li><li><code>ipcalc 192.168.10.40/24</code>: hace las cuentas de red, broadcast y rango.</li></ul>
      <p>Lo que haces con <code>ip</code> se pierde al reiniciar. Para que se quede se guarda en la configuración del sistema: NetworkManager (<code>nmcli</code>) en escritorios, netplan en Ubuntu Server.</p>
      <p><b>Windows</b>: <code>ipconfig</code> para verla y las propiedades del adaptador (IPv4) para cambiarla. Windows muestra la máscara en decimal, no el prefijo.</p>`,
      k: ['ip a: ver.', 'sudo ip addr add IP/prefijo dev eth0: poner.', 'Sin prefijo, Linux pone /32.'],
      err: 'Olvidar el prefijo: con «sudo ip addr add 192.168.10.40 dev eth0» Linux pone /32 y el equipo no ve a nadie.',
      rel: ['especiales', 'errores'], les: 7, dg: DG.configurar,
    },
    {
      id: 'errores', sec: 4, t: 'Errores típicos de configuración', s: 'IP de otra red, máscara distinta, IP repetida o IP de red o broadcast. El cable está bien; falla la cuenta.',
      cap: 'Los cuatro fallos de configuración que más vas a ver.',
      b: `<ul><li><b>IP de otra red</b>: el equipo tiene enlace pero no llega a nadie. Típico de un portátil con IP fija de casa.</li>
      <li><b>Máscara distinta</b>: unos equipos lo ven y otros no, o el ping va pero no vuelve. Cada equipo hace la cuenta con su máscara.</li>
      <li><b>IP repetida</b>: dos equipos con la misma IP. Funciona a ratos: el tráfico va a parar a uno u otro. Windows avisa de un «conflicto de direcciones IP».</li>
      <li><b>IP de red o de broadcast</b>: la .0 o la .255 de un /24. No vale para un equipo.</li>
      <li><b>Gateway fuera de la red</b>: el equipo no puede usarlo y no sale de su red.</li></ul>
      <p>Para diagnosticar: <code>ip a</code> en el equipo, compara su red con la de los demás y la del gateway.</p>`,
      k: ['Cable bien no significa red bien.', 'Compara red y máscara con las del resto.', 'Nunca dos equipos con la misma IP.'],
      rel: ['misma-red', 'configurar', 'red-broadcast'], les: 5, dg: DG.errores,
    },
  ],
};
