// Módulo 28: seguridad en capa 2. Fichas de concepto con diagramas.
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
/** el contorno de un servidor */
const srv = (x: number, y: number, w: number, hh: number, t: string) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="12" fill="${SHEET}" stroke="${LINE}" stroke-width="2"/>` + G.t(x + 12, y + 20, t, { s: 13, w: 700, c: INK, a: 'start' });
/** una barra: un bridge */
const bar = (x: number, y: number, w: number, t: string, c = ACC, f = ACC_T) => `<rect x="${x}" y="${y}" width="${w}" height="26" rx="6" fill="${f}" stroke="${c}" stroke-width="1.8"/>` + code(x + w / 2, y + 18, t, { a: 'middle', s: 12, w: 700 });
const ln = (d: string, c = INK, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.6"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const OKT = '#e7f4ea';

const BDT = '#fbe9e7';
const DG: Record<string, () => string> = {
  dentro: () =>
    G.svg(250, 'El cortafuegos vigila la entrada, pero el intruso está enchufado dentro',
      box(20, 40, 110, 'Internet') + dark(190, 38, 130, 'cortafuegos', '', 46) + srv(380, 10, 240, 110, 'la red del aula') + box(396, 50, 96, 'Ana') + box(508, 50, 96, 'intruso', undefined, BAD) + arrow(134, 58, 186, 58) + arrow(324, 58, 376, 58) + ln('M492 67H508', BAD) +
      note(156, 'Lo que pasa entre dos tomas no cruza el cortafuegos.') + sub(180, 'El único que lo ve es el switch.') + sub(204, 'Por eso estas defensas se ponen ahí, puerto a puerto.') + sub(228, 'La mayoría de los sustos son descuidos, no espías.')),
  confianza: () =>
    G.svg(286, 'Protocolos de capa 2 que se creen lo que les dicen',
      tbl(20, 14, [130, 250, 220], [['quién', 'qué se cree', 'quién lo vigila'], ['el switch', 'la MAC de origen', 'port security'], ['DHCP', 'al primero que conteste', 'DHCP snooping'], ['ARP', 'cualquier respuesta', 'ARP inspection'], ['IP', 'la dirección de origen', 'IP source guard'], ['DTP', 'a quien pida un trunk', 'modo access'], ['STP', 'a quien diga ser la raíz', 'BPDU Guard']], { h: 30, s: 11 }) +
      note(252, 'Se diseñaron para redes donde todos eran de fiar.') + sub(275, 'Cada defensa comprueba lo que el protocolo no comprueba.')),
  flood: () =>
    G.svg(262, 'La tabla de MAC se llena de direcciones inventadas y el switch lo manda todo a todos',
      box(20, 46, 110, 'intruso', undefined, BAD) + arrow(134, 63, 226, 63, BAD) + G.t(180, 50, 'miles', { s: 12, w: 700, c: BAD }) + tbl(230, 14, [120, 90], [['MAC', 'puerto'], ['02aa.17c3...', '4'], ['02aa.5b20...', '4'], ['llena', '']], { h: 26, s: 10.5, bad: [1, 2, 3] }) + ['Ana', 'Luis', 'intruso'].map((t, i) => box(510, 12 + i * 38, 110, t, undefined, i === 2 ? BAD : LINE) + arrow(444, 66, 506, 28 + i * 38, i === 2 ? BAD : ACC)).join('') +
      note(164, 'El switch vuelve a ser un hub.') + sub(188, 'Las MAC de verdad caducan a los cinco minutos y ya no entran.') + sub(212, 'Quien escuche recibe copia de lo de los demás.') + sub(236, 'Con dos o tres MAC por puerto, no se puede.')),
  copiar: () =>
    G.svg(238, 'El intruso usa la MAC de Ana y el switch cambia el puerto en su tabla',
      box(20, 20, 120, 'Ana', 'puerto 1') + box(20, 82, 120, 'intruso', 'puerto 4', BAD) + dark(250, 46, 140, 'el switch', '¿1 o 4?', 46) + arrow(144, 38, 246, 60, ACC) + arrow(144, 100, 246, 78, BAD, '') + G.t(196, 112, 'soy Ana', { s: 12, w: 700, c: BAD }) + arrow(394, 69, 486, 69, BAD) + box(490, 52, 130, 'para el 4', undefined, BAD) +
      note(152, 'Gana el último que habla.') + sub(176, 'En el registro sale «MACFLAP»: una MAC que salta de puerto.') + sub(200, 'Ojo: un bucle da el mismo aviso.') + sub(222, 'Port security no deja que una MAC segura aparezca en otro puerto.')),
  apagar: () =>
    G.svg(250, 'Los puertos sin usar se apagan y se dejan en una VLAN sin salida',
      darkCode(120, 14, 400, [['interface range g1/0/6-20', '#9fc3ff'], [' description LIBRE'], [' switchport mode access'], [' switchport access vlan 999', '#9fe0b5'], [' shutdown', '#9fe0b5']], 13) +
      note(158, 'Lo que no se usa, apagado y en la 999.') + sub(182, 'La 999 no tiene router ni DHCP ni pasa por los trunks.') + sub(206, 'Si alguien lo enciende por error, no llega a nada.') + sub(230, 'Mira sobre todo en salas de reuniones y pasillos.')),
  ps: () =>
    G.svg(262, 'Configuración de port security en un puerto',
      darkCode(60, 14, 520, [['interface g1/0/1', '#9fc3ff'], [' switchport mode access'], [' switchport port-security maximum 1', '#9fe0b5'], [' switchport port-security violation restrict', '#9fe0b5'], [' switchport port-security', '#9fe0b5']], 13) +
      note(158, 'La última línea es la que lo enciende. Las otras, solo ajustan.') + sub(182, 'Es el olvido más común: todo escrito, y apagado.') + sub(206, 'En un puerto en automático, el switch la rechaza.') + sub(230, 'Compruébalo con «show port-security».')),
  modos: () =>
    G.svg(244, 'Los tres modos de violación de port security',
      tbl(20, 14, [130, 170, 150, 150], [['modo', 'lo que sobra', 'el puerto', 'avisa'], ['shutdown', 'se tira', 'se apaga', 'sí'], ['restrict', 'se tira', 'sigue', 'sí, y cuenta'], ['protect', 'se tira', 'sigue', 'no']], { h: 32, s: 11.5, hi: [2], bad: [3] }) +
      note(176, 'De fábrica: shutdown.') + sub(200, 'restrict va bien con usuarios: no corta a quien trabaja.') + sub(222, 'protect no deja rastro: nadie sabrá por qué algo no va.')),
  sticky: () =>
    G.svg(256, 'Sticky guarda en la configuración la MAC que aprende',
      box(20, 40, 130, 'PC de Ana', '...0021', OK) + arrow(154, 58, 236, 58, OK) + darkCode(240, 28, 380, [['port-security mac-address sticky'], [' sticky 5254.0010.0021', '#9fe0b5']], 13) +
      note(124, 'Se aprende la primera y se la queda.') + sub(148, 'Está en la configuración en marcha: con «write», sobrevive al reinicio.') + sub(172, 'Si cambian el PC, el puerto se cae. Se arregla así:') + darkCode(110, 186, 420, [['clear port-security sticky interface g1/0/1', '#9fe0b5']], 12) + sub(244, 'Y después, shutdown y no shutdown.')),
  telefono: () =>
    G.svg(244, 'Un teléfono con un PC detrás usa dos MAC en el mismo puerto',
      box(20, 40, 120, 'Eva', 'VLAN 10') + box(230, 40, 150, 'teléfono', 'VLAN 20', ACC) + dark(480, 38, 140, 'el switch', 'puerto 5', 46) + ln('M140 58H230') + ln('M380 52H480', ACC) + ln('M380 66H480') +
      note(126, 'Máximo 1 apaga este puerto. Pon 2, y a veces 3.') + sub(150, 'Algunos teléfonos salen un momento en la VLAN de datos al arrancar.') + sub(174, 'Lo mismo pasa con puntos de acceso y servidores con máquinas virtuales:') + sub(198, 'por ahí entran muchas MAC buenas. Ahí no se pone port security de 1.')),
  errdis: () =>
    G.svg(286, 'Cómo salir de err-disabled',
      darkCode(20, 14, 600, [['SW1# show interfaces status err-disabled', '#9fc3ff'], ['Gi1/0/4   err-disabled   psecure-violation', '#ffb3a8'], ['SW1(config)# interface g1/0/4', '#9fc3ff'], ['SW1(config-if)# shutdown'], ['SW1(config-if)# no shutdown', '#9fe0b5']], 13) +
      note(158, 'Primero la causa. Luego, apagar y encender.') + sub(182, 'Si no quitas la causa, vuelve a caer en un segundo.') + sub(206, 'Para que se levante solo a los cinco minutos:') + darkCode(110, 220, 420, [['errdisable recovery cause psecure-violation', '#9fe0b5']], 12)),
  dot1x: () =>
    G.svg(262, 'Con 802.1X el puerto está cerrado hasta que RADIUS da el visto bueno',
      box(20, 40, 130, 'Ana', 'usuario') + dark(250, 38, 140, 'el switch', 'puerto cerrado', 46) + box(490, 40, 130, 'RADIUS', '¿es ella?', ACC) + arrow(154, 58, 246, 58, ACC) + arrow(394, 52, 486, 52, ACC) + arrow(486, 68, 394, 68, OK) + G.t(440, 90, 'sí, VLAN 10', { s: 12, w: 700, c: OK }) +
      note(132, 'La red pregunta quién eres antes de darte nada.') + sub(156, 'Es lo mismo que el Wi-Fi de empresa, pero por cable.') + sub(180, 'RADIUS puede decir además en qué VLAN te ponen.') + sub(204, 'Antes de entrar solo pasan 802.1X, CDP y spanning tree.') + sub(228, 'Empieza en modo monitor: avisa, pero no bloquea.')),
  mab: () =>
    G.svg(250, 'Una impresora entra por su MAC y se queda en una VLAN con poco permiso',
      box(20, 40, 140, 'impresora', '0021.b7aa.0009') + dark(260, 38, 120, 'MAB', '¿en la lista?', 46) + bar(470, 45, 150, 'VLAN impresoras', OK, OKT) + arrow(164, 58, 256, 58, ACC) + arrow(384, 58, 466, 58, OK) +
      note(126, 'Entra lo que está en la lista, sin usuario.') + sub(150, 'La MAC está en la pegatina: cualquiera puede copiarla.') + sub(174, 'Así que en esa VLAN, permiso solo para imprimir.') + sub(198, 'Cámaras, relojes de fichar y proyectores, igual.') + sub(222, 'El switch prueba 802.1X primero, y MAB si nadie contesta.')),
  rogue: () =>
    G.svg(262, 'El DHCP falso contesta antes y se pone de puerta de enlace',
      box(20, 56, 110, 'Ana') + box(260, 14, 150, 'intruso', 'puerta: la .66', BAD) + box(480, 92, 140, 'servidor', 'puerta: la .1', OK) + arrow(256, 32, 134, 66, BAD) + arrow(476, 110, 134, 82, MUTE) + G.t(186, 34, 'primero', { s: 12, w: 700, c: BAD }) + G.t(330, 122, 'tarde', { s: 12, w: 700, c: MUTE }) +
      note(164, 'Ana se queda con la primera oferta.') + sub(188, 'Todo lo que va fuera de su red pasa por el intruso.') + sub(212, 'También puede darle un DNS falso.') + sub(236, 'Casi siempre es un router de casa enchufado al revés.')),
  starve: () =>
    G.svg(250, 'Cientos de peticiones con MAC distintas agotan las direcciones',
      box(20, 40, 120, 'intruso', undefined, BAD) + [0, 1, 2].map((i) => cell(200, 14 + i * 32, 150, ['02bb.40d1...', '02bb.9e07...', '02bb.c3f8...'][i], { h: 26, s: 11 })).join('') + ln('M140 57H200', BAD) + arrow(354, 59, 446, 59, BAD) + box(450, 40, 170, 'servidor', '0 libres', BAD) +
      note(136, 'El que llegue después se queda con una 169.254.') + sub(160, 'Suele ser el primer paso para poner luego un DHCP falso.') + sub(184, 'Port security lo corta: demasiadas MAC en un puerto.') + sub(208, 'Y si repite la suya: «ip dhcp snooping limit rate 15».') + sub(230, 'Ese límite no va en el trunk: ahí pide mucha gente.')),
  snoop: () =>
    G.svg(262, 'DHCP snooping solo deja entrar respuestas por el puerto de confianza',
      dark(240, 40, 160, 'el switch', 'DHCP snooping', 50) + box(20, 20, 130, 'intruso', 'sin confianza', BAD) + box(20, 82, 130, 'Ana', 'sin confianza') + box(490, 48, 130, 'trunk', 'de confianza', OK) + ln('M150 38H222', BAD, '6 5') + G.bad(228, 48, 9) + arrow(486, 65, 404, 65, OK) + arrow(236, 78, 154, 96, OK) + G.t(446, 54, 'oferta', { s: 11.5, w: 700, c: OK }) +
      note(152, 'Preguntar, todos. Contestar, solo por donde tú digas.') + sub(176, 'Hay que encenderlo dos veces: en el switch, y en cada VLAN.') + sub(200, 'Antes, la confianza en el trunk. Si no, nadie coge dirección.') + sub(224, 'Los que ya tenían dirección aguantan hasta que renuevan.') + sub(246, 'Por eso el fallo sale al día siguiente.')),
  tabla: () =>
    G.svg(262, 'La tabla de DHCP snooping y quién la usa',
      tbl(20, 14, [170, 160, 90, 180], [['MAC', 'dirección', 'VLAN', 'puerto'], ['5254.0010.0021', '10.34.10.21', '10', 'Gi1/0/1'], ['5254.0010.0022', '10.34.10.22', '10', 'Gi1/0/2']], { h: 30, s: 11.5 }) + box(130, 132, 170, 'ARP inspection', undefined, ACC) + box(340, 132, 170, 'IP source guard', undefined, ACC) + ln('M215 104V132', ACC) + ln('M425 104V132', ACC) +
      note(196, 'Quién es quién, y dónde está.') + sub(220, 'Al reiniciar el switch se pierde. Guárdala:') + sub(244, '«ip dhcp snooping database flash:snoop.db»')),
  op82: () =>
    G.svg(238, 'El switch añade la opción 82 y algunos servidores tiran la petición',
      box(20, 40, 110, 'Ana') + dark(210, 38, 130, 'el switch', '+ opción 82', 46) + box(480, 40, 140, 'servidor', 'no me fío') + arrow(134, 58, 206, 58, ACC) + arrow(344, 58, 476, 58, ACC) + G.bad(500, 92, 9) +
      note(126, 'Todo bien puesto, y sigue sin haber dirección.') + sub(150, 'Snooping apunta en la petición de qué puerto viene.') + sub(174, 'Un router Cisco que haga de DHCP la tira, porque no viene de un relay.') + darkCode(130, 188, 380, [['no ip dhcp snooping information option', '#9fe0b5']], 12)),
  arp: () =>
    G.svg(256, 'El intruso engaña a Ana y al router y se queda en medio',
      box(20, 46, 130, 'Ana', 'router = MAC x') + box(255, 46, 130, 'intruso', 'MAC x', BAD) + box(490, 46, 130, 'router', 'Ana = MAC x') + arrow(154, 58, 251, 58, BAD) + arrow(389, 58, 486, 58, BAD) + arrow(251, 72, 154, 72, BAD) + arrow(486, 72, 389, 72, BAD) + G.t(320, 32, 'lo lee y lo reenvía', { s: 12.5, w: 700, c: BAD }) +
      note(130, 'Nadie pierde la conexión, y por eso no se nota.') + sub(154, 'La pista: el router y otro equipo con la misma MAC.') + sub(178, 'Y un salto de más en traceroute.') + sub(202, 'Windows: «arp -a». Linux: «ip neigh».') + sub(226, 'Lo cifrado (https, ssh) sigue sin poder leerlo.')),
  dai: () =>
    G.svg(290, 'ARP inspection compara cada ARP con la tabla',
      box(20, 34, 170, 'llega un ARP', '10.34.10.1 = MAC x', BAD) + dark(250, 32, 150, 'DAI', '¿consta?', 46) + arrow(194, 52, 246, 52, ACC) + arrow(404, 52, 476, 52, BAD) + cell(480, 37, 140, 'no: se tira', { fill: BDT, st: BAD }) + tbl(60, 98, [220, 300], [['no consta', 'qué se hace'], ['el router, por el trunk', 'ip arp inspection trust'], ['la impresora', 'arp access-list'], ['quien ya tenía dirección', 'que la pida otra vez']], { h: 28, s: 11.5 }) +
      note(240, 'De confianza quiere decir «no mires». Solo en trunks.') + sub(264, 'También tiene límite: 15 ARP por segundo, y si no, err-disabled.')),
  ipsg: () =>
    G.svg(250, 'IP source guard solo deja salir la dirección asignada al puerto',
      box(20, 40, 170, 'intruso', 'de 10.34.10.22', BAD) + dark(280, 38, 130, 'puerto 4', 'solo la .66', 46) + ln('M190 58H262', BAD, '6 5') + G.bad(268, 58, 10) + box(490, 40, 130, 'la red') + ln('M410 58H490', MUTE) +
      note(126, 'Una dirección por puerto: la que dio el DHCP.') + sub(150, 'Lo puesto a mano, con «ip source binding».') + sub(174, 'Sin tabla llena, corta a todo el mundo: deny-all.') + sub(198, 'Con «ip verify source port-security» mira también la MAC.') + sub(222, 'Evita que culpen a Luis de lo que no ha hecho.')),
  v6: () =>
    G.svg(256, 'Cada defensa de IPv4 y su equivalente en IPv6',
      tbl(60, 14, [240, 280], [['en IPv4', 'en IPv6'], ['DHCP snooping', 'DHCPv6 guard, y RA guard'], ['ARP inspection', 'ND inspection'], ['IP source guard', 'IPv6 source guard']], { h: 32, s: 12, hi: [1] }) +
      note(178, 'Aunque no uses IPv6, tus equipos sí lo tienen encendido.') + sub(202, 'Cualquiera puede anunciarse como router y se lo creerán.') + sub(226, 'RA guard, en todos los puertos de usuario.')),
  dtp: () =>
    G.svg(262, 'Qué pasa en un puerto en automático cuando el otro lado pide un trunk',
      tbl(20, 14, [230, 370], [['el puerto está en', 'si le piden un trunk'], ['dynamic auto', 'dice que sí'], ['dynamic desirable', 'lo pide él'], ['trunk', 'ya lo es'], ['access', 'no']], { h: 30, s: 11.5, bad: [1, 2, 3], good: [4] }) +
      note(196, 'DTP es de Cisco, y viene encendido.') + sub(220, '«switchport mode access» en los de usuario, siempre escrito.') + sub(242, '«switchport nonegotiate» para que ni lo hable, también en los trunks.')),
  dtag: () =>
    G.svg(262, 'Una trama con dos etiquetas pierde la primera en SW1 y entra en la VLAN 30 en SW2',
      cell(20, 40, 44, '10', { fill: BDT, st: BAD }) + cell(64, 40, 44, '30', { fill: ACC_T, st: ACC }) + cell(108, 40, 60, 'datos') + arrow(172, 55, 226, 55) + dark(230, 32, 90, 'SW1', 'quita la 10', 46) + arrow(324, 55, 362, 55) + cell(366, 40, 44, '30', { fill: ACC_T, st: ACC }) + cell(410, 40, 60, 'datos') + arrow(474, 55, 512, 55) + dark(516, 32, 104, 'SW2', 'a la 30', 46) +
      note(120, 'Solo sale si la VLAN del intruso es la nativa.') + sub(144, 'Es solo de ida: la respuesta no sabe volver.') + sub(168, 'Pero un solo paquete puede bastar para hacer daño.') + sub(192, 'Nativa sin usar: «switchport trunk native vlan 998».') + sub(216, 'O etiquetarla también: «vlan dot1q tag native».') + sub(240, 'Tiene que coincidir en las dos puntas del cable.')),
  cdp: () =>
    G.svg(250, 'CDP cuenta a cualquiera los datos del switch',
      dark(20, 38, 120, 'el switch', '', 46) + arrow(144, 60, 206, 60, ACC) + darkCode(210, 14, 410, [['Device ID: SW1'], ['Platform: cisco C9300'], ['Version 17.9.3', '#ffb3a8'], ['Management address: 10.34.99.11', '#ffb3a8']], 12.5) +
      note(142, 'Muy útil para ti. También para quien se enchufe.') + sub(166, 'Con la versión se buscan los fallos conocidos.') + sub(190, '«no cdp enable» en los puertos de usuario. LLDP cuenta lo mismo.') + sub(214, 'Excepción: los teléfonos lo usan para saber su VLAN de voz.') + sub(236, 'Entre tus switches, déjalo: te ahorra muchos paseos.')),
  aislados: () =>
    G.svg(238, 'Con puertos protegidos los equipos llegan al router pero no entre ellos',
      dark(260, 14, 120, 'router', '', 36) + box(60, 90, 120, 'Ana') + box(260, 90, 120, 'Luis') + box(460, 90, 120, 'invitado') + ln('M120 90V66H290V50', OK) + ln('M320 90V50', OK) + ln('M520 90V66H350V50', OK) + G.bad(220, 107, 10) + G.bad(420, 107, 10) + ln('M180 107H208', BAD, '4 4') + ln('M232 107H260', BAD, '4 4') + ln('M380 107H408', BAD, '4 4') + ln('M432 107H460', BAD, '4 4') +
      note(160, '¿De verdad tienen que hablarse dos PC de alumnos?') + sub(184, '«switchport protected»: solo hacia arriba. En un switch.') + sub(208, 'Las VLAN privadas hacen lo mismo en varios switches.') + sub(230, 'Es el aislamiento de clientes del Wi-Fi, por cable.')),
  bpdu: () =>
    G.svg(238, 'BPDU Guard apaga el puerto al recibir un aviso de spanning tree',
      box(20, 40, 150, 'portátil', 'soy la raíz', BAD) + dark(300, 38, 130, 'puerto 4', 'BPDU Guard', 46) + arrow(174, 58, 296, 58, BAD, 'BPDU') + arrow(434, 58, 496, 58, BAD) + cell(500, 43, 120, 'err-disabled', { fill: BDT, st: BAD }) +
      note(126, 'Un PC no manda BPDU. Si llega una, ahí hay un switch.') + sub(150, 'Para espías y para quien trae un switch de casa.') + sub(174, 'Va siempre junto a PortFast.') + sub(198, 'Hacia otros switches tuyos se usa Root Guard.')),
  tormenta: () =>
    G.svg(238, 'Storm control corta el broadcast cuando pasa de un porcentaje',
      `<path d="M40 100H600" stroke="${LINE}" stroke-width="2"/><path d="M40 92L160 88L240 90L300 30L360 18L420 60H600" fill="none" stroke="${BAD}" stroke-width="3"/><path d="M40 60H600" stroke="${OK}" stroke-width="2" stroke-dasharray="6 5"/>` + G.t(90, 50, 'el límite: 1 %', { s: 12, w: 700, c: OK }) + G.t(490, 90, 'lo de más se tira', { s: 12, c: SOFT }) +
      note(140, 'Un bucle o una tarjeta rota pueden tumbar la VLAN entera.') + darkCode(130, 154, 380, [['storm-control broadcast level 1.00', '#9fe0b5']], 13) + sub(212, 'Mide unos días antes de elegir el número.')),
  cifrar: () =>
    G.svg(238, 'Aunque alguien esté en medio, lo cifrado no se lee',
      box(20, 40, 110, 'Ana') + box(255, 40, 130, 'intruso', '¿qué pone?', BAD) + box(510, 40, 110, 'la web') + ln('M130 57H255', OK) + ln('M385 57H510', OK) + G.t(192, 46, '#x9!k', { s: 12, w: 700, c: OK }) + G.t(448, 46, '#x9!k', { s: 12, w: 700, c: OK }) +
      note(124, 'La última capa: que dé igual quién escuche.') + sub(148, 'https, ssh, y nada de telnet ni http para administrar.') + sub(172, 'El aviso de certificado es la señal de alguien en medio.') + sub(196, 'MACsec cifra el cable entero, de switch a switch.')),
  orden: () =>
    G.svg(300, 'El orden en que se encienden las defensas para no dejar a nadie sin red',
      tbl(20, 14, [50, 300, 250], [['', 'qué', 'por qué ahí'], ['1', 'modo access, nativa, apagar libres', 'no molesta a nadie'], ['2', 'PortFast y BPDU Guard', 'solo caen switches sueltos'], ['3', 'confianza en los trunks', 'antes de encender nada'], ['4', 'DHCP snooping', 'empieza a llenar la tabla'], ['5', 'apuntar lo puesto a mano', 'impresoras, cámaras'], ['6', 'DAI e IP source guard', 'con la tabla ya llena']], { h: 30, s: 11, hi: [6] }) +
      note(258, 'Entre el 4 y el 6 deja pasar unos días.') + sub(282, 'Prueba en un aula. Luego en un edificio. Nunca en todo a la vez.')),
  averias: () =>
    G.svg(330, 'Averías causadas por las propias defensas',
      tbl(20, 14, [290, 310], [['lo que pasa', 'qué suele ser'], ['nadie coge dirección', 'falta la confianza en el trunk'], ['cambian el PC y no hay red', 'sticky con la MAC vieja'], ['cae el puerto del teléfono', 'máximo de 1'], ['la impresora desaparece', 'no está apuntada para DAI o IPSG'], ['nadie llega al router', 'DAI sin confianza en el trunk'], ['tras reiniciar el switch, caos', 'la tabla no estaba guardada'], ['un AP o un servidor cae', 'port security donde no toca']], { h: 30, s: 11 }) +
      note(292, 'show logging. Casi siempre lo dice ahí.') + sub(315, 'Si no hay nada, mira si es «protect»: ese no avisa.')),
  permiso: () =>
    G.svg(226, 'Las pruebas se hacen con permiso escrito y en un laboratorio',
      box(40, 34, 160, 'tu laboratorio', 'adelante', OK) + box(240, 34, 160, 'con permiso escrito', 'con cuidado', WARN) + box(440, 34, 160, 'la red de otros', 'no', BAD) +
      note(120, 'Probar esto en la red de la universidad sin permiso puede ser un delito.') + sub(144, 'También si es «solo para ver».') + sub(168, 'Un permiso dice quién, qué, dónde y cuándo.') + sub(192, 'Y si encuentras un agujero, se cuenta. No se usa.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Por qué en el switch', 'Quién se enchufa', 'Direcciones de mentira', 'Saltar de VLAN', 'Más capas, sin romper nada'],
  items: [
    {
      id: 'dentro', sec: 0, t: 'El ataque viene de dentro', s: 'El cortafuegos no lo ve.',
      cap: 'Una toma, y ya está.',
      b: `<p>El cortafuegos separa <b>redes</b>. Dos equipos de la misma VLAN se hablan por el switch, y ahí no hay nadie mirando.</p>
      <p>No hace falta un genio. Basta una toma en un pasillo, un portátil prestado con un virus, o alguien que trae su router.</p>`,
      k: ['Dentro no hay cortafuegos.', 'El switch es quien lo ve.', 'Muchas veces es un descuido.'],
      rel: ['confianza', 'apagar'], les: 0, dg: DG.dentro,
    },
    {
      id: 'confianza', sec: 0, t: 'Todo se cree a la primera', s: 'Los protocolos viejos son confiados.',
      cap: 'Seis protocolos, seis guardas.',
      b: `<p>ARP, DHCP o spanning tree nacieron cuando en una red se conocían todos. <b>Ninguno comprueba</b> quién habla.</p>
      <p>No se pueden cambiar, así que el switch comprueba por ellos.</p>`,
      k: ['Nadie comprueba nada.', 'Cada uno, su defensa.', 'Se ponen en el switch.'],
      rel: ['dentro', 'orden'], les: 0, dg: DG.confianza,
    },
    {
      id: 'flood', sec: 0, t: 'Llenar la tabla de MAC', s: 'De switch a hub.',
      cap: 'MAC flooding.',
      b: `<p>El switch tiene sitio para unos miles de MAC. Si alguien manda tramas con MAC inventadas, la llena, y las de verdad <b>ya no caben</b>.</p>
      <p>Una trama para alguien que no está en la tabla sale por <b>todos los puertos</b> de la VLAN.</p>`,
      k: ['La tabla tiene un límite.', 'Llena: todo a todos.', 'Port security lo corta.'],
      rel: ['ps', 'copiar'], les: 1, dg: DG.flood,
    },
    {
      id: 'copiar', sec: 0, t: 'Copiar la MAC de otro', s: 'La MAC se cambia con una orden.',
      cap: 'Gana el último que habla.',
      b: `<p>La MAC viene de fábrica, pero el sistema puede usar <b>otra</b>. Si el intruso usa la de Ana, el switch cree que ella se ha mudado de puerto.</p>
      <p>Ana se queda sin respuestas a ratos. En el registro aparece una MAC que <b>salta</b> entre dos puertos.</p>`,
      k: ['Una MAC no demuestra nada.', 'MACFLAP en el registro.', 'Puede ser también un bucle.'],
      rel: ['ps', 'mab'], les: 2, dg: DG.copiar,
    },
    {
      id: 'apagar', sec: 1, t: 'Lo que no se usa, apagado', s: 'Gratis, y casi nadie lo hace.',
      cap: 'shutdown y VLAN 999.',
      b: `<p>Las tomas de salas y pasillos suelen estar <b>encendidas y en la VLAN de usuarios</b>, porque así venían.</p>
      <p>Apágalas, y además déjalas en una VLAN que no lleve a ningún sitio. Con una descripción, sabrás que es a propósito.</p>`,
      k: ['Apagado.', 'En la 999.', 'Con descripción.'],
      rel: ['dtag', 'dentro'], les: 0, dg: DG.apagar,
    },
    {
      id: 'ps', sec: 1, t: 'Port security', s: 'Cuántas MAC, y cuáles.',
      cap: 'Un máximo por puerto.',
      b: `<p>Le dices al puerto <b>cuántas MAC</b> admite. Cuando aparece una de más, actúa.</p>
      <p>Para la inundación, las copias de MAC y buena parte del agotamiento de DHCP. <b>No para</b> el ARP falso ni el DHCP falso: eso lo hace con su propia MAC.</p>`,
      k: ['Máximo de fábrica: 1.', 'Necesita modo access.', 'No mira ARP ni DHCP.'],
      rel: ['modos', 'sticky'], les: 1, dg: DG.ps,
    },
    {
      id: 'modos', sec: 1, t: 'shutdown, restrict, protect', s: 'Qué hacer con lo que sobra.',
      cap: 'Apagar, apuntar o callar.',
      b: `<p><b>shutdown</b> apaga el puerto entero. <b>restrict</b> tira solo lo que sobra, y lo cuenta. <b>protect</b> lo tira sin decir nada.</p>
      <p>Donde trabaja gente, restrict suele ser lo mejor. En una sala con servidores, shutdown.</p>`,
      k: ['shutdown: de fábrica.', 'restrict: avisa y sigue.', 'protect: evítalo.'],
      rel: ['errdis', 'ps'], les: 2, dg: DG.modos,
    },
    {
      id: 'sticky', sec: 1, t: 'Sticky: aprender y guardar', s: 'La primera MAC se queda.',
      cap: 'Cómodo, hasta que cambian el PC.',
      b: `<p>Escribir a mano cien MAC no lo hace nadie. Con <b>sticky</b>, el puerto aprende la que ve y la guarda en la configuración.</p>
      <p>Asegúrate de quién está enchufado cuando lo enciendas: aprende <b>a quien esté</b>.</p>`,
      k: ['Se aprende sola.', 'Hay que guardar.', 'PC nuevo: se olvida la vieja.'],
      rel: ['ps', 'errdis'], les: 2, dg: DG.sticky,
    },
    {
      id: 'telefono', sec: 1, t: 'Teléfonos, AP y máquinas virtuales', s: 'Más de una MAC, y todas buenas.',
      cap: 'Contar antes de poner.',
      b: `<p>Detrás de un teléfono suele haber un PC. Detrás de un punto de acceso, <b>cincuenta móviles</b>. Detrás de un Proxmox, todas sus máquinas.</p>
      <p>Mira con <code>show mac address-table</code> cuántas hay de verdad antes de poner un máximo.</p>`,
      k: ['Teléfono y PC: 2 o 3.', 'AP y servidores: no.', 'Primero, contar.'],
      rel: ['ps', 'cdp'], les: 2, dg: DG.telefono,
    },
    {
      id: 'errdis', sec: 1, t: 'err-disabled', s: 'El puerto se ha apagado solo.',
      cap: 'Causa, y luego levantar.',
      b: `<p>Es un puerto que el <b>switch</b> ha apagado por seguridad: port security, BPDU Guard, demasiados DHCP o ARP.</p>
      <p>El cable está bien y la luz está apagada o en ámbar. <code>show interfaces status err-disabled</code> dice el motivo.</p>`,
      k: ['Lo apaga el switch.', 'Mira el motivo.', 'shutdown, no shutdown.'],
      rel: ['modos', 'averias'], les: 2, dg: DG.errdis,
    },
    {
      id: 'dot1x', sec: 1, t: '802.1X: usuario por cable', s: 'La puerta cerrada de fábrica.',
      cap: 'Pregunta a RADIUS.',
      b: `<p>El puerto no deja pasar nada hasta que el equipo se identifica. El switch hace de portero, y <b>RADIUS</b> decide.</p>
      <p>Es la defensa más completa y la que más trabajo da: hay que preparar los equipos, los certificados y un plan para cuando RADIUS no conteste.</p>`,
      k: ['Sin usuario, sin red.', 'Da la VLAN también.', 'Empieza sin bloquear.'],
      rel: ['mab', 'ps'], les: 10, dg: DG.dot1x,
    },
    {
      id: 'mab', sec: 1, t: 'MAB: lo que no sabe escribir', s: 'Entrar por la MAC.',
      cap: 'Mejor que nada.',
      b: `<p>Impresoras y cámaras no pueden poner un usuario. Con <b>MAB</b>, el switch pregunta a RADIUS por su MAC.</p>
      <p>Una MAC se copia en un minuto, así que esto <b>no demuestra</b> quién es. Lo que las protege es la VLAN donde las pones.</p>`,
      k: ['La MAC hace de usuario.', 'Se puede copiar.', 'VLAN con poco permiso.'],
      rel: ['dot1x', 'copiar'], les: 10, dg: DG.mab,
    },
    {
      id: 'rogue', sec: 2, t: 'El DHCP falso', s: 'El primero que contesta gana.',
      cap: 'Y decide quién es el router.',
      b: `<p>Un DHCP da la dirección, la <b>puerta de enlace</b> y el <b>DNS</b>. Quien lo controla decide por dónde sale todo el mundo.</p>
      <p>El síntoma típico: unos PC van y otros no, y los que no van tienen una dirección de otra red.</p>`,
      k: ['Contesta antes.', 'Manda en la salida.', 'Suele ser un router de casa.'],
      rel: ['snoop', 'starve'], les: 3, dg: DG.rogue,
    },
    {
      id: 'starve', sec: 2, t: 'Agotar el DHCP', s: 'No queda ni una.',
      cap: 'Cientos de MAC inventadas.',
      b: `<p>El servidor guarda una dirección para cada MAC que pregunta. Con cientos de inventadas, se queda <b>sin ninguna</b> para los de verdad.</p>
      <p>A veces pasa sin ataque: una red de invitados con reservas de ocho días y mucha gente de paso.</p>`,
      k: ['El servidor se queda sin.', 'Port security y límite.', 'O reservas más cortas.'],
      rel: ['rogue', 'ps'], les: 4, dg: DG.starve,
    },
    {
      id: 'snoop', sec: 2, t: 'DHCP snooping', s: 'Solo contesta quien tú digas.',
      cap: 'Confianza en el trunk.',
      b: `<p>El switch mira los mensajes de DHCP. Las <b>preguntas</b> pasan desde cualquier puerto. Las <b>respuestas</b>, solo desde los de confianza.</p>
      <p>De confianza son los trunks y el puerto del servidor. Nunca uno de usuario.</p>`,
      k: ['trust hacia el servidor.', 'En el switch y por VLAN.', 'Es la base de las otras dos.'],
      rel: ['tabla', 'op82'], les: 3, dg: DG.snoop,
    },
    {
      id: 'tabla', sec: 2, t: 'La tabla de snooping', s: 'MAC, dirección, VLAN y puerto.',
      cap: 'La lista de quién es quién.',
      b: `<p>Cada dirección que da el servidor queda apuntada. <b>DAI</b> e <b>IP source guard</b> no saben nada por sí solos: preguntan a esta tabla.</p>
      <p>Se llena poco a poco, según renuevan. Un día o dos suelen bastar.</p>`,
      k: ['Se llena al renovar.', 'Lo manual no sale.', 'Guárdala en disco.'],
      rel: ['dai', 'ipsg'], les: 4, dg: DG.tabla,
    },
    {
      id: 'op82', sec: 2, t: 'La opción 82', s: 'Cuando todo está bien y no va.',
      cap: 'Una línea de más.',
      b: `<p>Al encender snooping, el switch añade a cada petición <b>de qué puerto viene</b>. Es la opción 82, y sirve para que el servidor lo sepa.</p>
      <p>Algunos la rechazan si no viene de un <b>relay</b>. Si no la usas, quítala.</p>`,
      k: ['Se añade sola.', 'Algunos la rechazan.', 'Se quita con una línea.'],
      rel: ['snoop', 'averias'], dg: DG.op82,
    },
    {
      id: 'arp', sec: 2, t: 'ARP spoofing', s: 'En medio, y sin ruido.',
      cap: 'Dos mentiras a la vez.',
      b: `<p>ARP acepta respuestas que <b>nadie ha pedido</b>. El intruso dice a Ana que es el router, y al router que es Ana.</p>
      <p>Él reenvía todo, así que funciona. Puede leer lo que no va cifrado, o cortar cuando quiera.</p>`,
      k: ['Nadie lo nota.', 'MAC repetida: la pista.', 'Lo cifrado se salva.'],
      rel: ['dai', 'cifrar'], les: 5, dg: DG.arp,
    },
    {
      id: 'dai', sec: 2, t: 'ARP inspection (DAI)', s: 'El switch lee los ARP.',
      cap: 'Si no consta, se tira.',
      b: `<p>Cada ARP que entra por un puerto se compara con la tabla de snooping. Si dirección, MAC y puerto <b>no cuadran</b>, fuera.</p>
      <p>Lo que tiene la dirección a mano va en una <code>arp access-list</code>.</p>`,
      k: ['Necesita la tabla.', 'trust solo en trunks.', 'Lo manual, en una lista.'],
      rel: ['tabla', 'arp'], les: 6, dg: DG.dai,
    },
    {
      id: 'ipsg', sec: 2, t: 'IP source guard', s: 'Cada puerto, su dirección.',
      cap: 'ip verify source.',
      b: `<p>DAI mira los ARP. Esto mira <b>todos los paquetes</b>: si la dirección de origen no es la de ese puerto, no sale.</p>
      <p>Es la defensa contra quien firma con la dirección de otro para saltarse una regla o echarle la culpa.</p>`,
      k: ['Mira cada paquete.', 'Usa la misma tabla.', 'Lo manual, apuntado.'],
      rel: ['dai', 'tabla'], les: 7, dg: DG.ipsg,
    },
    {
      id: 'v6', sec: 2, t: '¿Y en IPv6?', s: 'Los mismos trucos, otros nombres.',
      cap: 'RA guard, lo primero.',
      b: `<p>En IPv6 no hay ARP, hay <b>ND</b>. Y los equipos cogen el router de unos avisos, los <b>RA</b>, que puede mandar cualquiera.</p>
      <p>Una red «solo IPv4» también es vulnerable: Windows y Linux escuchan esos avisos de fábrica.</p>`,
      k: ['RA guard en usuarios.', 'ND inspection.', 'Aunque no uses IPv6.'],
      rel: ['snoop', 'dai'], dg: DG.v6,
    },
    {
      id: 'dtp', sec: 3, t: 'DTP: un trunk por pedirlo', s: 'El modo automático.',
      cap: 'Todas las VLAN, de golpe.',
      b: `<p>DTP negocia si un cable es trunk. En <b>dynamic auto</b>, el puerto acepta si el otro lado lo pide, y el otro lado puede ser un portátil.</p>
      <p>Se escribe el modo en <b>todos</b> los puertos. Los de usuario, access.</p>`,
      k: ['Viene encendido.', 'mode access.', 'nonegotiate.'],
      rel: ['dtag', 'apagar'], les: 8, dg: DG.dtp,
    },
    {
      id: 'dtag', sec: 3, t: 'Doble etiqueta y VLAN nativa', s: 'Una dentro de otra.',
      cap: 'Solo si es la nativa.',
      b: `<p>La nativa cruza el trunk <b>sin etiqueta</b>. Si el intruso está en ella, el primer switch le quita la etiqueta de fuera, y la de dentro llega entera al segundo.</p>
      <p>Con una nativa que no use <b>ningún puerto</b>, el truco no existe. Y que no sea la misma donde aparcas los puertos libres.</p>`,
      k: ['Nativa sin usar.', 'Distinta de la de aparcar.', 'Igual en las dos puntas.'],
      rel: ['dtp', 'apagar'], les: 9, dg: DG.dtag,
    },
    {
      id: 'cdp', sec: 3, t: 'CDP y LLDP hablan de más', s: 'El switch se presenta.',
      cap: 'A cualquiera que escuche.',
      b: `<p>Cada minuto, el switch cuenta su modelo, su versión y su dirección de gestión. A ti te dibuja el mapa de la red. <b>A un intruso, también.</b></p>
      <p>Quítalo donde hay usuarios, y déjalo entre tus aparatos.</p>`,
      k: ['Modelo y versión.', 'Fuera en usuarios.', 'Los teléfonos lo usan.'],
      rel: ['telefono', 'dentro'], les: 0, dg: DG.cdp,
    },
    {
      id: 'aislados', sec: 3, t: 'Que no se hablen entre ellos', s: 'Puertos protegidos.',
      cap: 'Solo hacia arriba.',
      b: `<p>La mayoría de los PC solo necesitan llegar al <b>router</b>. Si no pueden hablar entre ellos, un virus tampoco salta de uno a otro.</p>
      <p>Va muy bien en laboratorios, residencias e invitados.</p>`,
      k: ['switchport protected.', 'VLAN privadas.', 'Frena a los virus.'],
      rel: ['dentro', 'v6'], dg: DG.aislados,
    },
    {
      id: 'bpdu', sec: 4, t: 'BPDU Guard', s: 'Un switch donde no debe.',
      cap: 'Se apaga el puerto.',
      b: `<p>Si alguien se hace la <b>raíz</b> de spanning tree, el tráfico de la planta puede pasar por su portátil. BPDU Guard apaga el puerto en cuanto llega un aviso.</p>
      <p>Es también lo que te salva del que trae un switch de casa y hace un <b>bucle</b>.</p>`,
      k: ['En puertos de usuario.', 'Junto a PortFast.', 'Para bucles también.'],
      rel: ['tormenta', 'errdis'], les: 10, dg: DG.bpdu,
    },
    {
      id: 'tormenta', sec: 4, t: 'Storm control', s: 'Un tope al ruido.',
      cap: 'Para lo que se desborda.',
      b: `<p>Una tarjeta estropeada o un bucle pueden llenar la VLAN de broadcast. <b>Storm control</b> pone un tope por puerto, y tira lo que pasa de ahí.</p>
      <p>No para a un espía. Evita que un puerto <b>tumbe</b> a los demás.</p>`,
      k: ['Un porcentaje por puerto.', 'Mide antes.', 'Protege del ruido.'],
      rel: ['bpdu', 'averias'], dg: DG.tormenta,
    },
    {
      id: 'cifrar', sec: 4, t: 'Cifrar, por si acaso', s: 'Que dé igual quién escuche.',
      cap: 'La última capa.',
      b: `<p>Alguna defensa fallará, o habrá un switch sin configurar. Si lo que viaja va <b>cifrado</b>, estar en medio sirve de poco.</p>
      <p>Para administrar, siempre SSH y https. Telnet manda la contraseña <b>tal cual</b>.</p>`,
      k: ['https y ssh.', 'Nada de telnet.', 'Haz caso al certificado.'],
      rel: ['arp', 'dentro'], les: 5, dg: DG.cifrar,
    },
    {
      id: 'orden', sec: 4, t: 'En qué orden se enciende', s: 'Lo mismo, sin dejar a nadie fuera.',
      cap: 'Despacio.',
      b: `<p>Las defensas son las mismas, pero el <b>orden</b> decide si es un martes tranquilo o un edificio sin red.</p>
      <p>Avisa, empieza por un aula, y ten a mano cómo volver atrás.</p>`,
      k: ['Confianza, antes.', 'Tabla llena, antes.', 'Aula, edificio, campus.'],
      rel: ['tabla', 'averias'], les: 11, dg: DG.orden,
    },
    {
      id: 'averias', sec: 4, t: 'Cuando rompe la defensa', s: 'Siete averías con el mismo origen.',
      cap: 'La seguridad también corta.',
      b: `<p>Si algo deja de ir «desde que aseguraron el switch», casi seguro que es una de estas.</p>
      <p>No la quites sin más: busca <b>qué le faltaba</b>. Quitar una defensa por una impresora es dejar la puerta abierta para todos.</p>`,
      k: ['show logging.', '¿Consta en la tabla?', 'Arreglar, no quitar.'],
      rel: ['errdis', 'orden'], les: 11, dg: DG.averias,
    },
    {
      id: 'permiso', sec: 4, t: 'Con permiso, siempre', s: 'Esto es para defender.',
      cap: 'Tu laboratorio, o por escrito.',
      b: `<p>Aquí el intruso es un dibujo. En una red de verdad, estas pruebas <b>cortan el servicio</b> y leen lo de otros.</p>
      <p>Para practicar, monta un par de switches de segunda mano, o GNS3 y EVE-NG.</p>`,
      k: ['En tu laboratorio.', 'O con papel firmado.', 'Lo que encuentres, se avisa.'],
      rel: ['dentro', 'orden'], dg: DG.permiso,
    },
  ],
};
