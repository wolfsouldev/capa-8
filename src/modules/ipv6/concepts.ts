// Módulo 23: IPv6. Fichas de concepto con diagramas.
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
/** los ocho grupos de una dirección, cada uno de un color */
const eight = (y: number, gs: string[], cs: string[], h = 34) => gs.map((g, i) => `<rect x="${24 + i * 74}" y="${y}" width="70" height="${h}" rx="7" fill="${cs[i]}"/>` + G.t(59 + i * 74, y + h / 2 + 5, g, { f: FONT.m, s: 14, w: 700, c: '#fff' })).join('');
const brace = (x1: number, x2: number, y: number, t: string, c: string) => `<path d="M${x1} ${y}v7H${x2}v-7" fill="none" stroke="${c}" stroke-width="2"/>` + G.t((x1 + x2) / 2, y + 24, t, { s: 12.5, w: 700, c });

const DG: Record<string, () => string> = {
  porque: () =>
    G.svg(246, 'IPv4 tiene 32 bits, unos 4.300 millones de direcciones; IPv6 tiene 128 bits, un número de 39 cifras',
      tbl(20, 14, [150, 200, 250], [['', 'IPv4', 'IPv6'], ['bits', '32', '128'], ['direcciones', '4.300 millones', '340 sextillones'], ['se escribe', '10.34.10.21', '2001:db8:34:10::21'], ['broadcast', 'sí', 'no'], ['NAT', 'casi siempre', 'no hace falta']], { h: 28, hi: [2] }) +
      note(212, 'No es una versión mejor: es la que tiene sitio para todos.') +
      sub(234, 'En 2011 se repartieron los últimos bloques grandes de IPv4.')),
  escribir: () =>
    G.svg(252, 'Acortar en dos pasos: quitar los ceros a la izquierda de cada grupo y cambiar una racha de grupos a cero por dos puntos dobles',
      code(320, 34, '2001:0db8:0034:0010:0000:0000:0000:0001', { s: 15, a: 'middle' }) + arrow(320, 46, 320, 70) + G.t(340, 63, 'fuera los ceros de la izquierda', { s: 12, c: SOFT, a: 'start' }) +
      code(320, 92, '2001:db8:34:10:0:0:0:1', { s: 15, a: 'middle' }) + arrow(320, 104, 320, 128) + G.t(340, 121, 'una racha de ceros, «::»', { s: 12, c: SOFT, a: 'start' }) +
      code(320, 152, '2001:db8:34:10::1', { s: 18, a: 'middle', c: ACC_D }) +
      note(190, 'Solo un «::», y en la racha más larga.') + sub(213, 'Los ceros de la derecha cuentan: 10 no es 1.') + sub(235, 'Siempre en minúsculas. Y en una URL, entre corchetes: https://[2001:db8::1]/')),
  partes: () =>
    G.svg(234, 'Las partes de una dirección global: 48 bits de la organización, 16 de la subred y 64 del equipo',
      eight(28, ['2001', '0db8', '0034', '0010', '5054', '00ff', 'fe12', '3410'], [OK, OK, OK, WARN, ACC, ACC, ACC, ACC]) +
      brace(26, 240, 72, 'la organización, /48', OK) + brace(248, 314, 72, 'subred', '#8a5a00') + brace(322, 612, 72, 'el equipo, 64 bits', ACC_D) +
      note(134, 'El proveedor da los tres primeros grupos. El cuarto es tuyo.') + sub(158, '65.536 subredes, cada una un /64. No hay que calcular máscaras.') + sub(180, 'Haz que el cuarto grupo diga algo: 10 para la VLAN 10, 20 para la 20.') + sub(202, 'A una casa suelen darle un /56 (256 subredes) o un /64.')),
  tipos: () =>
    G.svg(270, 'Tipos de dirección según cómo empiezan',
      tbl(20, 14, [130, 170, 300], [['empieza por', 'tipo', 'para qué'], ['2 o 3', 'global', 'Internet entero'], ['fe80', 'de enlace local', 'solo este cable; la tienen todos'], ['fd', 'local única', 'solo dentro de la organización'], ['ff', 'multicast', 'un grupo de equipos'], ['::1', 'uno mismo', 'el 127.0.0.1 de siempre']], { h: 30, hi: [1] }) +
      note(222, 'Lo normal es tener varias a la vez: fe80 y una o más globales.') + sub(246, '2001:db8::/32 está reservado para ejemplos, como los de este curso.')),
  enlace: () =>
    G.svg(248, 'Las direcciones fe80 no pasan de un router: cada cable tiene las suyas',
      zone(20, 20, 270, 86, '', ACC) + zone(350, 20, 270, 86, '', WARN) + dark(270, 40, 100, 'R1', '', 46) + box(40, 46, 150, 'fe80::a1') + box(452, 46, 150, 'fe80::b2') + G.w([[192, 63], [268, 63]], INK, { sw: 3 }) + G.w([[372, 63], [450, 63]], INK, { sw: 3 }) + G.t(220, 98, 'un cable', { s: 12, c: SOFT }) + G.t(420, 98, 'otro cable', { s: 12, c: SOFT }) +
      note(140, 'Un router nunca reenvía una fe80.') + sub(164, 'Sirven para hablar con el vecino y con el router: la puerta de enlace es una fe80.') + sub(188, 'Como hay una en cada cable, se dice por cuál: ping fe80::1%eth0.') + sub(212, 'Si un equipo SOLO tiene fe80, es que no le ha llegado ningún RA.')),
  multicast: () =>
    G.svg(262, 'Grupos multicast conocidos y su MAC',
      tbl(20, 14, [190, 230, 180], [['grupo', 'quién escucha', 'MAC'], ['ff02::1', 'todos los del cable', '33:33:00:00:00:01'], ['ff02::2', 'los routers', '33:33:00:00:00:02'], ['ff02::5', 'los routers con OSPFv3', '33:33:00:00:00:05'], ['ff02::1:ffXX:XXXX', 'los que acaban en XX:XXXX', '33:33:ff:XX:XX:XX']], { h: 30, hi: [4] }) +
      note(194, 'No hay broadcast. Para «todos» está ff02::1.') + sub(218, 'La MAC es 33:33 y las ocho últimas cifras de la dirección.') + sub(242, 'El 2 de ff02 dice hasta dónde llega: este cable.')),
  ra: () =>
    G.svg(276, 'Lo que lleva un Router Advertisement: prefijo, banderas A, M y O, puerta de enlace, DNS y preferencia',
      tbl(20, 14, [190, 200, 210], [['campo', 'ejemplo', 'para qué'], ['prefijo', '2001:db8:34:10::/64', 'en qué red estás'], ['A', '1', 'hazte la dirección tú'], ['M', '0', 'pídela por DHCPv6'], ['O', '0', 'pide lo demás por DHCPv6'], ['origen', 'fe80::1', 'es tu puerta de enlace'], ['RDNSS', '…:30::53', 'el DNS']], { h: 28, hi: [1, 2] }) +
      note(238, 'Lo manda el router a ff02::1 cada pocos minutos, y cuando se lo piden (RS).') + sub(262, 'En Cisco no sale ninguno sin ipv6 unicast-routing.')),
  slaac: () =>
    G.svg(268, 'SLAAC en cuatro pasos: DAD de la fe80, RS, RA y DAD de la global',
      G.t(120, 24, 'el PC', { s: 13, w: 700, c: INK }) + G.t(520, 24, 'R1', { s: 13, w: 700, c: INK }) + `<path d="M120 34V178M520 34V178" stroke="${LINE}" stroke-width="2" stroke-dasharray="4 4" fill="none"/>` +
      arrow(122, 58, 516, 58, MUTE, '¿alguien tiene ya mi fe80? (DAD)') + arrow(122, 96, 516, 96, WARN, 'RS: ¿hay algún router?') + arrow(518, 134, 124, 134, OK, 'RA: el prefijo es 2001:db8:34:10::/64') + arrow(122, 172, 516, 172, MUTE, '¿y mi nueva global? (DAD)') +
      note(210, 'El router pone 64 bits y el equipo los otros 64.') + sub(232, 'Nadie lleva la cuenta de quién tiene qué. Para saberlo hay que mirar los vecinos.') + sub(254, 'Solo funciona con prefijos /64.')),
  eui64: () =>
    G.svg(248, 'EUI-64: la MAC 52:54:00:12:34:10 se parte, se mete ff:fe y se cambia un bit: 5054:00ff:fe12:3410',
      ['52', '54', '00', '12', '34', '10'].map((x, i) => cell(200 + i * 40, 16, 40, x, { h: 30 })).join('') + G.t(100, 36, 'la MAC', { s: 12.5, w: 700, c: SOFT }) +
      ['52', '54', '00', 'ff', 'fe', '12', '34', '10'].map((x, i) => cell(160 + i * 40, 66, 40, x, { h: 30, fill: i === 3 || i === 4 ? '#fdf0d5' : SHEET })).join('') + G.t(80, 86, 'se mete ff:fe', { s: 12.5, w: 700, c: SOFT }) +
      ['50', '54', '00', 'ff', 'fe', '12', '34', '10'].map((x, i) => cell(160 + i * 40, 116, 40, x, { h: 30, fill: i === 0 ? ACC_T : SHEET })).join('') + G.t(80, 136, 'cambia un bit', { s: 12.5, w: 700, c: SOFT }) +
      note(180, 'Queda 5054:ff:fe12:3410. El ff:fe en medio lo delata.') + sub(204, 'Lo usan los routers y equipos antiguos.') + sub(228, 'El mismo final en todas partes: se te puede seguir. Hoy se prefiere uno al azar.')),
  temporal: () =>
    G.svg(246, 'Una dirección estable para que te encuentren y otra temporal, que cambia, para salir',
      tbl(50, 14, [170, 370], [['', 'dirección del mismo portátil'], ['la fija', '2001:db8:34:10:8c1f:42aa:7e03:91d6'], ['hoy sale con', '2001:db8:34:10:51b7:c09e:1a44:f3e2'], ['mañana, con', '2001:db8:34:10:e6d0:2b83:9f17:40c5']], { h: 25 }) +
      note(142, 'Las webs ven la temporal, y mañana es otra.') + sub(166, 'Windows, macOS y los móviles las usan de fábrica.') + sub(190, 'En un servidor no: ahí la dirección se pone a mano y no se mueve.') + sub(214, 'Buscar «quién era esta IP ayer» se complica: hay que guardar los vecinos.')),
  dhcp6: () =>
    G.svg(256, 'Combinaciones de las banderas A, M y O',
      tbl(20, 14, [70, 70, 70, 210, 180], [['A', 'M', 'O', 'la dirección', 'el DNS'], ['1', '0', '0', 'se la hace él', 'en el RA'], ['1', '0', '1', 'se la hace él', 'por DHCPv6'], ['0', '1', '1', 'por DHCPv6', 'por DHCPv6'], ['1', '1', '1', 'las dos cosas', 'por DHCPv6']], { h: 30, good: [1, 2], bad: [3] }) +
      note(196, 'DHCPv6 nunca da la puerta de enlace: eso solo lo dice el RA.') + sub(220, 'Android no usa DHCPv6. Con la tercera línea, los móviles se quedan fuera.') + sub(244, 'Útil cuando hay que apuntar qué dirección tuvo cada equipo.')),
  dns6: () =>
    G.svg(248, 'Tres formas de decir el DNS: en el RA, por DHCPv6 o por el DHCP de IPv4',
      dark(250, 14, 140, 'el equipo', '', 36) + box(20, 96, 180, 'en el RA (RDNSS)', undefined, OK) + box(230, 96, 180, 'por DHCPv6 (O=1)', undefined, ACC) + box(440, 96, 180, 'el DHCP de IPv4', undefined, MUTE) + arrow(110, 94, 262, 54, OK) + arrow(320, 94, 320, 54, ACC) + arrow(530, 94, 378, 54, MUTE) +
      note(166, 'Con IPv4 encendido no se nota si falta: contesta el de siempre.') + sub(190, 'Un nombre tiene registro A (IPv4) y AAAA (IPv6). Se pueden pedir por cualquiera de las dos.') + sub(214, 'Lo más compatible: RDNSS en el RA. En Cisco, ipv6 nd ra dns server.')),
  ndp: () =>
    G.svg(264, 'NDP hace con ICMPv6 lo que en IPv4 hacían ARP y parte de DHCP',
      tbl(20, 14, [70, 60, 270, 200], [['', 'tipo', 'dice', 'en IPv4 era'], ['RS', '133', '¿hay algún router?', 'DHCP Discover'], ['RA', '134', 'soy yo, y este es el prefijo', 'DHCP Offer'], ['NS', '135', '¿quién tiene esta IP?', 'ARP Request'], ['NA', '136', 'yo, y esta es mi MAC', 'ARP Reply']], { h: 30, hi: [3, 4] }) +
      note(196, 'Son mensajes ICMPv6: si tiras todo el ICMPv6, no hay red.') + sub(220, 'La tabla se ve con ip -6 neigh, o show ipv6 neighbors en Cisco.') + sub(244, 'Se puede falsificar igual que ARP: tampoco comprueba quién contesta.')),
  solicitado: () =>
    G.svg(246, 'De la dirección al grupo de nodo solicitado: las seis últimas cifras detrás de ff02::1:ff',
      code(320, 34, '2001:db8:34:10:5054:ff:fe12:3410', { s: 15, a: 'middle' }) + `<rect x="396" y="42" width="64" height="4" rx="2" fill="${ACC}"/>` + arrow(428, 50, 392, 78) + code(320, 98, 'ff02::1:ff12:3410', { s: 16, a: 'middle', c: ACC_D }) + arrow(320, 108, 320, 130) + code(320, 150, '33:33:ff:12:34:10', { s: 15, a: 'middle' }) +
      note(186, 'La pregunta va a un grupo donde casi seguro solo está él.') + sub(210, 'Los demás ni se enteran: su tarjeta descarta esa MAC sola.') + sub(232, 'Con ARP, cada pregunta despertaba a todo el cable.')),
  dad: () =>
    G.svg(236, 'DAD: antes de usar una dirección se pregunta si alguien la tiene; el silencio es buena señal',
      dark(40, 24, 130, 'yo', 'origen ::', 48) + box(430, 14, 180, 'nadie contesta', undefined, OK) + box(430, 62, 180, 'contesta otro', undefined, BAD) + arrow(172, 40, 426, 31, OK) + arrow(172, 58, 426, 78, BAD) + G.t(520, 118, 'no la uso', { s: 12, c: BAD, w: 700 }) + G.t(300, 108, '¿alguien tiene ya 2001:db8:34:10::21?', { s: 12.5, w: 700, c: INK }) +
      note(152, 'Se hace siempre, también con las puestas a mano y con la fe80.') + sub(176, 'Mientras pregunta, la dirección sale como tentative.') + sub(200, 'Si está repetida, dadfailed: el equipo se queda sin ella hasta que lo arregles.')),
  rutas6: () =>
    G.svg(248, 'Rutas en Cisco: por defecto con siguiente salto global, y con fe80 hay que decir la interfaz',
      darkCode(20, 14, 600, [['ipv6 unicast-routing', '#9fe0b5'], ['ipv6 route ::/0 2001:db8:ffff:1::1'], ['ipv6 route ::/0 GigabitEthernet0/3 fe80::1'], ['ipv6 route 2001:db8:34:60::/64 2001:db8:34:fe::2']], 12) +
      note(134, 'Todo lo del módulo 16 vale igual: gana el prefijo más largo.') + sub(158, 'Si el siguiente salto es una fe80, hace falta también la interfaz: está en todos los cables.') + sub(182, 'Entre routers se usa un /64 o un /127. También hay OSPF para IPv6: OSPFv3.') + sub(206, 'Las tablas son aparte: tener ruta en IPv4 no dice nada de IPv6.')),
  sinnat: () =>
    G.svg(262, 'Con NAT todos salen con la misma dirección pública; sin NAT cada equipo sale con la suya',
      G.t(150, 24, 'IPv4, con NAT', { s: 13, w: 700, c: INK }) + G.t(490, 24, 'IPv6', { s: 13, w: 700, c: INK }) +
      box(20, 40, 100, '10.34.10.21') + box(20, 84, 100, '10.34.20.15') + dark(150, 58, 50, 'NAT', '', 44) + box(222, 63, 100, '203.0.113.2') + arrow(122, 57, 148, 72) + arrow(122, 101, 148, 88) + arrow(202, 80, 220, 80) +
      box(360, 40, 130, '…:10:5054::1') + box(360, 84, 130, '…:20:9a1c::7') + arrow(492, 57, 600, 57, OK) + arrow(492, 101, 600, 101, OK) +
      note(160, 'De punta a punta con la misma dirección: más simple y mejor para llamadas y juegos.') + sub(184, 'Lo que hacía el NAT de rebote (que no entrara nadie) ahora lo hace el cortafuegos.') + sub(208, 'En los registros sale el equipo de verdad, no la IP de todo el campus.') + sub(232, 'A cambio, si cambias de proveedor cambian tus direcciones.')),
  ula: () =>
    G.svg(236, 'Direcciones locales únicas: fd y 40 bits al azar; valen dentro de la organización y no en Internet',
      eight(20, ['fd34', '0db8', '0034', '0010', '0000', '0000', '0000', '0020'], [BAD, BAD, BAD, WARN, ACC, ACC, ACC, ACC], 32) + brace(26, 240, 60, 'fd y 40 bits al azar', BAD) + brace(248, 314, 60, 'subred', '#8a5a00') + brace(322, 612, 60, 'el equipo', ACC_D) +
      note(122, 'Como las 10.x de IPv4, pero sin choques entre organizaciones.') + sub(146, 'Para lo que nunca debe salir: impresoras, gestión, laboratorios.') + sub(170, 'Un equipo puede tener una fd y una global a la vez, y usa la que toca.') + sub(194, 'Si SOLO tiene la fd, no hay Internet: nadie sabe cómo volver hasta ella.')),
  mtu6: () =>
    G.svg(268, 'Un paquete de 1500 no cabe en un tramo de 1400: el router avisa con Packet Too Big y el servidor manda más pequeño',
      dark(20, 30, 120, 'Moodle', '', 44) + dark(260, 30, 120, 'un router', '', 44) + box(500, 35, 120, 'quien lo pide') + arrow(142, 42, 256, 42, ACC, '1500') + G.bad(420, 52, 10) + G.t(440, 90, 'este tramo: 1400', { s: 12, c: SOFT }) + G.w([[382, 52], [498, 52]], LINE, { sw: 3 }) + arrow(258, 64, 144, 64, BAD) + G.t(200, 92, 'Packet Too Big: 1400', { s: 12, w: 700, c: BAD }) +
      note(132, 'En IPv6 los routers no trocean. Avisan, y el que envía se ajusta.') + sub(156, 'Si un cortafuegos tira ese aviso, el servidor repite los de 1500 para siempre.') + sub(180, 'Se ve así: conecta, el ping va, y la página no carga nunca.') + sub(204, 'Todo enlace IPv6 tiene que admitir al menos 1280.')),
  fw6: () =>
    G.svg(264, 'Una lista de entrada de IPv6 con sus tres líneas invisibles al final',
      darkCode(20, 14, 600, [['ipv6 access-list DE-FUERA', '#9fc3ff'], [' permit tcp any any established'], [' permit tcp any host 2001:db8:34:30::20 eq 443'], [' permit icmp any any packet-too-big', '#9fe0b5'], [' (permit icmp any any nd-na)', '#a9a596'], [' (permit icmp any any nd-ns)', '#a9a596'], [' (deny ipv6 any any)', '#a9a596']], 11.5) +
      note(180, 'Las tres últimas no se ven, pero están.') + sub(204, 'Si escribes tú deny ipv6 any any, va antes que los nd: R1 deja de encontrar a sus vecinos.') + sub(228, 'Se pone con ipv6 traffic-filter, no con access-group. Y sin wildcard: 2001:db8:34:10::/64.')),
  doble: () =>
    G.svg(246, 'Doble pila: el navegador pide A y AAAA, prueba IPv6 y a los 250 ms prueba IPv4',
      dark(20, 50, 120, 'navegador', '', 44) + box(250, 16, 130, 'AAAA: IPv6', undefined, OK) + box(250, 94, 130, 'A: IPv4', undefined, MUTE) + box(490, 55, 130, 'la web') + arrow(142, 62, 248, 36, OK, 'primero') + arrow(142, 84, 248, 108, MUTE) + G.t(176, 122, 'a los 250 ms', { s: 12, c: SOFT }) + arrow(382, 34, 488, 62, OK) + arrow(382, 110, 488, 84, MUTE) +
      note(158, 'Se llama Happy Eyeballs: gana el que contesta antes, con ventaja para IPv6.') + sub(182, 'Muy cómodo, y tapa las averías: IPv6 puede estar roto sin que nadie lo note.') + sub(206, 'Para comprobarlo hay que obligar: curl -6, ping -6.')),
  nat64: () =>
    G.svg(240, 'NAT64: un equipo solo IPv6 llega a un servidor solo IPv4 a través de un traductor',
      box(20, 34, 150, 'solo IPv6', '2001:db8:34:10::21') + dark(250, 34, 140, 'NAT64', 'traduce', 44) + box(470, 34, 150, 'solo IPv4', '192.0.2.80') + arrow(172, 56, 246, 56) + arrow(392, 56, 466, 56, MUTE) + code(320, 104, '64:ff9b::c000:250', { s: 14, a: 'middle', c: ACC_D }) + G.t(320, 124, 'la IPv4, metida en una IPv6', { s: 12, c: SOFT }) +
      note(160, 'El DNS64 se inventa un AAAA para las webs que no lo tienen.') + sub(184, 'Así funcionan muchas redes de móvil: el teléfono ya no tiene IPv4.') + sub(208, 'Lo que lleva la IPv4 escrita a fuego en el programa, falla.')),
  raguard: () =>
    G.svg(262, 'RA Guard: el switch deja pasar los RA solo por el puerto del router y los tira en los puertos de usuario',
      dark(240, 20, 160, 'SW1', '', 44) + box(20, 25, 130, 'R1', undefined, OK) + box(490, 25, 130, 'toma libre', undefined, BAD) + arrow(152, 42, 236, 42, OK, 'RA') + arrow(488, 42, 422, 42, BAD, 'RA') + G.bad(412, 42, 10) +
      darkCode(120, 86, 400, [['interface FastEthernet0/3', '#9fc3ff'], [' ipv6 nd raguard', '#9fe0b5']], 11.5) +
      note(166, 'En los puertos de usuario, sí. En el del router, no.') + sub(190, 'Sin él, cualquiera se anuncia como router y todo pasa por su equipo.') + sub(214, 'Pasa también en redes «solo IPv4»: los PC traen IPv6 encendido.') + sub(238, 'Es primo del DHCP snooping (módulo 8).')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['La dirección', 'Configurarse solo', 'Vecinos', 'Salir a Internet', 'Convivir y protegerse'],
  items: [
    {
      id: 'porque', sec: 0, t: 'Por qué IPv6', s: 'IPv4 se quedó sin direcciones. IPv6 tiene 128 bits.',
      cap: '32 bits frente a 128.',
      b: `<p>IPv4 tiene 4.300 millones de direcciones, menos que personas hay en el mundo. Se ha estirado con <b>NAT</b>, compartiendo una entre muchos.</p>
      <p><b>IPv6</b> usa 128 bits. Sobran para que cada equipo tenga la suya, y de paso se simplifican cosas: no hay broadcast, ni máscaras raras, ni hace falta traducir.</p>`,
      k: ['128 bits.', 'Para todos.', 'Sin broadcast.'],
      rel: ['escribir', 'sinnat'], dg: DG.porque,
    },
    {
      id: 'escribir', sec: 0, t: 'Cómo se escribe', s: 'Ocho grupos en hexadecimal, y dos reglas para acortar.',
      cap: 'El «::», solo una vez.',
      b: `<p>Son <b>ocho grupos</b> de cuatro cifras hexadecimales. Se acorta quitando los ceros a la izquierda de cada grupo y cambiando <b>una</b> racha de grupos a cero por <code>::</code>.</p>
      <p>Si hay dos rachas, el <code>::</code> va en la más larga. Así todos escriben la misma dirección igual, y buscarla en un registro funciona.</p>`,
      k: ['Ceros a la izquierda, fuera.', 'Un solo «::».', 'En minúsculas.'],
      rel: ['partes'], les: 0, dg: DG.escribir,
    },
    {
      id: 'partes', sec: 0, t: 'Las partes de una dirección', s: 'Organización, subred y equipo.',
      cap: '48, 16 y 64.',
      b: `<p>Los primeros <b>48 bits</b> te los da el proveedor. Los <b>16</b> siguientes, el cuarto grupo, son tus subredes. Los últimos <b>64</b> son del equipo.</p>
      <p>Toda red de usuarios es un <b>/64</b>, tenga dos equipos o dos mil. No es un desperdicio: es lo que permite que se configuren solos.</p>`,
      k: ['/48 del proveedor.', 'El cuarto grupo, tuyo.', 'Siempre /64.'],
      rel: ['slaac', 'tipos'], les: 5, dg: DG.partes,
    },
    {
      id: 'tipos', sec: 0, t: 'Tipos de dirección', s: 'Por las primeras cifras se sabe para qué sirve.',
      cap: '2, fe80, fd y ff.',
      b: `<p><b>Global</b> (empieza por 2 o 3): única en el mundo. <b>De enlace local</b> (<code>fe80</code>): solo en su cable. <b>Local única</b> (<code>fd</code>): dentro de la organización. <b>Multicast</b> (<code>ff</code>): un grupo.</p>
      <p>Una interfaz tiene varias a la vez, y elige con cuál sale según a quién llame.</p>`,
      k: ['2 o 3: global.', 'fe80: el cable.', 'Varias a la vez.'],
      rel: ['enlace', 'ula', 'multicast'], les: 1, dg: DG.tipos,
    },
    {
      id: 'enlace', sec: 0, t: 'De enlace local (fe80)', s: 'La tienen todos, siempre, sin configurar nada.',
      cap: 'No pasa del router.',
      b: `<p>En cuanto se enciende IPv6, cada interfaz se pone una <code>fe80::</code>. Vale para hablar con los vecinos y con el router, y ningún router la reenvía.</p>
      <p>Como cada cable tiene las suyas, al usarla hay que decir la interfaz: <code>fe80::1%eth0</code>. La puerta de enlace de los equipos suele ser una de estas.</p>`,
      k: ['Sale sola.', 'Solo en su cable.', 'Con %interfaz.'],
      rel: ['tipos', 'ra'], les: 1, dg: DG.enlace,
    },
    {
      id: 'multicast', sec: 0, t: 'Multicast en vez de broadcast', s: 'Se habla a un grupo, no a todos.',
      cap: 'ff02::1 y compañía.',
      b: `<p>IPv6 no tiene broadcast. Quien quiere hablar a varios usa un <b>grupo</b>: <code>ff02::1</code> son todos los equipos del cable y <code>ff02::2</code>, los routers.</p>
      <p>En Ethernet, cada grupo tiene su MAC, que empieza por <code>33:33</code>. La tarjeta de quien no está en el grupo la descarta sin molestar.</p>`,
      k: ['ff02::1: todos.', 'ff02::2: routers.', 'MAC 33:33.'],
      rel: ['solicitado'], les: 1, dg: DG.multicast,
    },
    {
      id: 'ra', sec: 1, t: 'El anuncio del router (RA)', s: 'Quién es el router, qué prefijo hay y cómo configurarse.',
      cap: 'Lo más importante de IPv6.',
      b: `<p>El router manda un <b>Router Advertisement</b> a todos cada pocos minutos, y siempre que alguien pregunta con un <b>RS</b>. Lleva el prefijo, las banderas <b>A</b>, <b>M</b> y <b>O</b>, y a veces el DNS.</p>
      <p>La <b>puerta de enlace</b> es quien lo manda. En Cisco hace falta <code>ipv6 unicast-routing</code>; si no, no sale ninguno.</p>`,
      k: ['El prefijo.', 'Las banderas.', 'La puerta de enlace.'],
      rel: ['slaac', 'raguard'], les: 2, dg: DG.ra,
    },
    {
      id: 'slaac', sec: 1, t: 'SLAAC', s: 'Cada equipo se hace su dirección con el prefijo del RA.',
      cap: 'Sin servidor.',
      b: `<p>Con el prefijo del RA y 64 bits que pone él, cada equipo se hace su dirección <b>global</b>. Antes de usarla comprueba que nadie la tenga. Eso es <b>SLAAC</b>.</p>
      <p>No hay servidor ni lista de quién tiene qué. Y solo funciona si el prefijo es <b>/64</b>.</p>`,
      k: ['Prefijo del router.', 'El resto, propio.', 'Solo con /64.'],
      rel: ['ra', 'eui64', 'dhcp6'], les: 3, dg: DG.slaac,
    },
    {
      id: 'eui64', sec: 1, t: 'EUI-64', s: 'El final de la dirección, sacado de la MAC.',
      cap: 'El ff:fe delata.',
      b: `<p>Se parte la MAC en dos, se mete <code>ff:fe</code> en medio y se cambia el séptimo bit. Así <code>52:54:00:12:34:10</code> da <code>5054:ff:fe12:3410</code>.</p>
      <p>Es cómodo para reconocer equipos, pero el final es el mismo en cualquier red, y te pueden seguir. Los sistemas actuales usan uno al azar.</p>`,
      k: ['MAC más ff:fe.', 'Cambia un bit.', 'Hoy, mejor al azar.'],
      rel: ['temporal'], les: 3, dg: DG.eui64,
    },
    {
      id: 'temporal', sec: 1, t: 'Direcciones temporales', s: 'Una para que te encuentren y otra que cambia para salir.',
      cap: 'Privacidad.',
      b: `<p>El equipo se hace una dirección estable y, además, una <b>temporal</b> que cambia cada día. Al salir usa la temporal: las webs no pueden reconocerte por ella.</p>
      <p>Es normal ver tres o cuatro direcciones en un mismo equipo. En los servidores se quitan: ahí interesa que no cambie.</p>`,
      k: ['Para salir.', 'Cambia sola.', 'En servidores, no.'],
      rel: ['eui64'], les: 3, dg: DG.temporal,
    },
    {
      id: 'dhcp6', sec: 1, t: 'DHCPv6 y las banderas', s: 'A, M y O: quién da la dirección y quién lo demás.',
      cap: 'A veces hace falta.',
      b: `<p>Con <b>A</b>, el equipo se hace la dirección. Con <b>M</b>, la pide por DHCPv6. Con <b>O</b>, solo pide lo demás, como el DNS.</p>
      <p>DHCPv6 sirve cuando hay que saber qué dirección tuvo cada uno. Pero <b>no da la puerta de enlace</b>, y <b>Android no coge así su dirección</b>: con móviles, SLAAC tiene que estar.</p>`,
      k: ['A: solo.', 'M: por DHCPv6.', 'Android, sin DHCPv6.'],
      rel: ['ra', 'dns6'], les: 8, dg: DG.dhcp6,
    },
    {
      id: 'dns6', sec: 1, t: 'Decir el DNS', s: 'En el RA o por DHCPv6. Si no, hay dirección y no hay nombres.',
      cap: 'RDNSS.',
      b: `<p>SLAAC da dirección y puerta, pero no DNS. Se dice <b>dentro del RA</b> (opción RDNSS) o por <b>DHCPv6</b> con la bandera O.</p>
      <p>Con doble pila no se nota si falta: el equipo usa el DNS que le dio el DHCP de IPv4. El día que se apaga IPv4, aparece.</p>`,
      k: ['RDNSS para todos.', 'O con DHCPv6.', 'IPv4 lo tapa.'],
      rel: ['dhcp6', 'doble'], les: 8, dg: DG.dns6,
    },
    {
      id: 'ndp', sec: 2, t: 'NDP', s: 'El ARP de IPv6, y mucho más.',
      cap: 'Cuatro mensajes ICMPv6.',
      b: `<p><b>NDP</b> son mensajes ICMPv6: <b>RS</b> y <b>RA</b> para el router, <b>NS</b> y <b>NA</b> para buscar la MAC de un vecino. Sustituye a ARP y a parte de DHCP.</p>
      <p>Los vecinos conocidos se guardan en una tabla: <code>ip -6 neigh</code>. REACHABLE, confirmado hace poco; STALE, de hace rato.</p>`,
      k: ['NS: ¿quién?', 'NA: yo.', 'Tabla de vecinos.'],
      rel: ['solicitado', 'dad', 'ra'], les: 4, dg: DG.ndp,
    },
    {
      id: 'solicitado', sec: 2, t: 'Nodo solicitado', s: 'La pregunta va a un grupo donde casi solo está el buscado.',
      cap: 'ff02::1:ff y seis cifras.',
      b: `<p>Cada dirección apunta al equipo a un grupo: <code>ff02::1:ff</code> y sus <b>seis últimas cifras</b>. Para buscarlo se pregunta ahí.</p>
      <p>En una red grande se nota: ARP hacía escuchar a todos en cada pregunta; aquí, casi siempre, solo escucha uno.</p>`,
      k: ['Seis cifras.', 'Casi solo él.', 'No molesta.'],
      rel: ['multicast', 'ndp'], les: 4, dg: DG.solicitado,
    },
    {
      id: 'dad', sec: 2, t: 'Direcciones repetidas (DAD)', s: 'Antes de usar una dirección, se pregunta.',
      cap: 'El silencio es bueno.',
      b: `<p>Antes de usar cualquier dirección, el equipo manda un NS preguntando por <b>la suya</b>, con origen <code>::</code>. Si nadie contesta, se la queda.</p>
      <p>Si alguien contesta, no la usa: en Linux sale como <code>dadfailed</code>. En IPv4 te enterabas cuando ya fallaba todo.</p>`,
      k: ['Se pregunta antes.', 'Origen ::.', 'Silencio: es mía.'],
      rel: ['ndp', 'slaac'], les: 3, dg: DG.dad,
    },
    {
      id: 'rutas6', sec: 3, t: 'Rutas en IPv6', s: 'Lo mismo que en IPv4, con ::/0.',
      cap: 'ipv6 route.',
      b: `<p>La ruta por defecto es <code>::/0</code>. Gana el prefijo más largo, como siempre, y R1 necesita <code>ipv6 unicast-routing</code> para reenviar.</p>
      <p>Si el siguiente salto es una <code>fe80::</code>, hay que decir también la interfaz. Y las tablas de IPv4 e IPv6 van <b>por separado</b>.</p>`,
      k: ['::/0: por defecto.', 'fe80 con interfaz.', 'Tabla aparte.'],
      rel: ['sinnat'], les: 6, dg: DG.rutas6,
    },
    {
      id: 'sinnat', sec: 3, t: 'Sin NAT', s: 'Cada equipo con su dirección, de punta a punta.',
      cap: 'Más simple y más expuesto.',
      b: `<p>Con direcciones de sobra no hace falta compartir: el paquete sale y llega con la <b>misma dirección</b>. Va mejor todo lo que conecta equipo con equipo.</p>
      <p>El NAT impedía, de rebote, que alguien de fuera empezara una conexión. Ahora eso lo hace un <b>cortafuegos</b>, que es a quien le tocaba.</p>`,
      k: ['Sin traducir.', 'Mismo origen siempre.', 'Pon cortafuegos.'],
      rel: ['fw6', 'mtu6'], les: 6, dg: DG.sinnat,
    },
    {
      id: 'ula', sec: 3, t: 'Locales únicas (fd)', s: 'Para dentro de casa, sin choques.',
      cap: 'No salen a Internet.',
      b: `<p>Las <code>fd</code> son las 10.x de IPv6, con <b>40 bits al azar</b> para que dos organizaciones no elijan la misma. En Internet no hay camino hasta ellas.</p>
      <p>Sirven para lo que no debe salir. No son un sustituto de las globales: un equipo que solo tenga una fd no navega.</p>`,
      k: ['fd y azar.', 'Solo dentro.', 'Junto a la global.'],
      rel: ['tipos'], les: 1, dg: DG.ula,
    },
    {
      id: 'mtu6', sec: 3, t: 'Packet Too Big', s: 'Los routers no trocean: avisan.',
      cap: 'Conecta y no carga.',
      b: `<p>Si un paquete no cabe en un tramo, el router IPv6 lo tira y manda un <b>Packet Too Big</b> con el tamaño que sí cabe. El que envía se ajusta.</p>
      <p>Si un filtro tira ese ICMPv6, los paquetes grandes desaparecen sin aviso: la web conecta, pero no carga.</p>`,
      k: ['No se trocea.', 'Aviso ICMPv6.', 'No lo filtres.'],
      rel: ['fw6'], les: 7, dg: DG.mtu6,
    },
    {
      id: 'fw6', sec: 4, t: 'Filtrar IPv6', s: 'Lo que entra, menos respuestas, servicios y avisos.',
      cap: 'ICMPv6 no se tira entero.',
      b: `<p>En la entrada de Internet se dejan pasar las <b>respuestas</b>, los servicios publicados y los ICMPv6 que hacen falta. El resto, fuera.</p>
      <p>En Cisco, las listas de IPv6 terminan con dos <code>permit</code> invisibles para NDP y luego el <code>deny</code>. Un <code>deny ipv6 any any</code> escrito a mano se los salta.</p>`,
      k: ['Filtra también IPv6.', 'Packet Too Big, sí.', 'Ojo con el deny final.'],
      rel: ['mtu6', 'sinnat'], les: 7, dg: DG.fw6,
    },
    {
      id: 'doble', sec: 4, t: 'Doble pila', s: 'IPv4 e IPv6 a la vez, durante muchos años.',
      cap: 'Happy Eyeballs.',
      b: `<p>Cada equipo tiene las dos. El navegador pide <b>A</b> y <b>AAAA</b>, prueba IPv6 y, si tarda, IPv4.</p>
      <p>Hay que cuidar las dos por igual: filtros, DNS y vigilancia. Lo que falla en IPv6 queda tapado por IPv4 hasta que alguien mira.</p>`,
      k: ['Las dos a la vez.', 'IPv6 primero.', 'Vigila las dos.'],
      rel: ['nat64', 'dns6'], les: 9, dg: DG.doble,
    },
    {
      id: 'nat64', sec: 4, t: 'NAT64 y DNS64', s: 'Cómo llega un equipo solo IPv6 a una web solo IPv4.',
      cap: 'El traductor.',
      b: `<p>En una red solo IPv6, el <b>DNS64</b> se inventa una dirección IPv6 para las webs que no la tienen, con la IPv4 dentro. El <b>NAT64</b> la reconoce y traduce.</p>
      <p>Las operadoras de móvil lo usan mucho: es la manera de quitar IPv4 sin que nadie se entere.</p>`,
      k: ['DNS64 inventa.', 'NAT64 traduce.', '64:ff9b::/96.'],
      rel: ['doble'], les: 9, dg: DG.nat64,
    },
    {
      id: 'raguard', sec: 4, t: 'RA Guard', s: 'El switch tira los RA de quien no es router.',
      cap: 'En los puertos de usuario.',
      b: `<p>Cualquiera puede mandar un RA y hacerse puerta de enlace de toda la red. <b>RA Guard</b> los tira en los puertos donde no hay un router.</p>
      <p>Hace falta aunque no uses IPv6: los equipos lo traen encendido y harán caso al primero que se anuncie.</p>`,
      k: ['Un RA falso basta.', 'Puertos de usuario.', 'Nunca en el del router.'],
      rel: ['ra', 'ndp'], les: 10, dg: DG.raguard,
    },
  ],
};
