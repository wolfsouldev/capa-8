// Módulo 25: Wi-Fi empresarial. Fichas de concepto con diagramas.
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
/** un AP: círculo con ondas y su nombre */
const apx = (x: number, y: number, t: string, c = ACC) => `<circle cx="${x}" cy="${y}" r="19" fill="${c}"/><path d="M${x - 9} ${y - 2}a13 13 0 0 1 18 0M${x - 5} ${y + 3}a7 7 0 0 1 10 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="${x}" cy="${y + 8}" r="2.2" fill="#fff"/>` + (t ? G.t(x, y + 35, t, { s: 12, w: 700, c: INK }) : '');
const zone = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity="0.13" stroke="${c}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
/** el monte que ocupa un canal */
const hump = (a: number, b: number, y: number, hh: number, c: string, t: string) => `<path d="M${a} ${y}C${a + 6} ${y - hh} ${a + 10} ${y - hh} ${a + 20} ${y - hh}H${b - 20}C${b - 10} ${y - hh} ${b - 6} ${y - hh} ${b} ${y}Z" fill="${c}" fill-opacity="0.2" stroke="${c}" stroke-width="2"/>` + G.t((a + b) / 2, y - hh - 8, t, { s: 12, w: 700, c });

const DG: Record<string, () => string> = {
  piezas: () =>
    G.svg(236, 'Un portátil llega por el aire al AP, que está enchufado a un switch',
      box(20, 40, 120, 'portátil') + apx(260, 55, 'AP') + dark(370, 34, 110, 'switch', 'da corriente', 46) + box(530, 40, 90, 'la red') + `<path d="M146 57H234" stroke="${OK}" stroke-width="2.4" stroke-dasharray="6 5" fill="none"/>` + G.t(190, 44, 'aire', { s: 12, w: 700, c: OK }) + arrow(282, 57, 366, 57) + arrow(482, 57, 526, 57) + G.t(324, 44, 'cable', { s: 12, w: 700, c: ACC }) +
      note(130, 'El AP es un puente: pasa del aire al cable, y al revés.') + sub(154, 'El router Wi-Fi de casa es un AP, un switch y un router en la misma caja.') + sub(178, 'En una empresa van separados, y hay muchos AP con los mismos nombres de red.') + sub(202, 'Un controlador los configura a todos a la vez.')),
  medio: () =>
    G.svg(230, 'En un canal habla uno cada vez; los demás esperan',
      ['móvil', 'AP', 'portátil', 'AP', 'móvil', 'tableta'].map((t, k) => cell(20 + k * 100, 30, 92, t, { fill: k % 2 ? ACC_T : SHEET, st: k % 2 ? ACC : LINE })).join('') + arrow(20, 78, 620, 78, MUTE, '') + G.t(320, 98, 'el tiempo, en un solo canal', { s: 12, c: SOFT }) +
      note(136, 'El aire es como un walkie-talkie: si hablan dos, no se entiende a ninguno.') + sub(160, 'Antes de hablar se escucha. Si hay alguien, se espera.') + sub(184, 'Por eso los megas de la caja se reparten entre todos, y la mitad se va en esperar.')),
  dbm: () =>
    G.svg(248, 'Escala de señal en dBm',
      tbl(70, 14, [140, 360], [['señal', 'para qué sirve'], ['−50 dBm', 'junto al AP: todo'], ['−67 dBm', 'llamadas y vídeo sin cortes'], ['−75 dBm', 'navegar, con paciencia'], ['−82 dBm', 'apenas se conecta']], { h: 30, good: [1, 2], bad: [4] }) +
      note(194, 'Son negativos: cuanto más cerca de cero, mejor.') + sub(218, 'Cada 3 dB menos, la mitad de potencia. Diez menos, la décima parte.')),
  paredes: () =>
    G.svg(250, 'Cuánta señal se lleva cada pared en las dos bandas',
      tbl(70, 14, [180, 160, 160], [['pared', '2,4 GHz', '5 GHz'], ['cristal', '2 dB', '3 dB'], ['ladrillo', '5 dB', '9 dB'], ['hormigón', '11 dB', '19 dB'], ['metal, agua', 'casi todo', 'casi todo']], { h: 30, bad: [3, 4] }) +
      note(196, 'Son números orientativos. En tu edificio, se mide.') + sub(220, 'Ascensores, neveras, estanterías de metal, y también la gente: somos agua.')),
  bandas: () =>
    G.svg(256, 'Comparación de 2,4, 5 y 6 GHz',
      tbl(20, 14, [150, 150, 150, 150], [['', '2,4 GHz', '5 GHz', '6 GHz'], ['llega', 'lejos', 'medio', 'cerca'], ['canales libres', '3', 'unos 20', 'muchos más'], ['vecinos', 'muchos', 'menos', 'casi nadie'], ['quién la usa', 'todo, y lo viejo', 'casi todo', 'lo muy nuevo']], { h: 30, hi: [2] }) +
      note(200, 'Los aparatos antiguos y baratos solo tienen 2,4.') + sub(224, 'La de 6 GHz (Wi-Fi 6E y 7) depende de lo que permita cada país.')),
  ruido: () =>
    G.svg(232, 'La velocidad depende de la distancia entre la señal y el ruido',
      `<rect x="60" y="24" width="230" height="22" rx="5" fill="${OK}"/><rect x="60" y="88" width="230" height="22" rx="5" fill="${MUTE}"/>` + G.t(175, 40, 'señal: −60 dBm', { s: 12, w: 700, c: '#fff' }) + G.t(175, 104, 'ruido: −90 dBm', { s: 12, w: 700, c: '#fff' }) + arrow(175, 50, 175, 84, ACC) + G.t(196, 72, '30 dB de sobra', { s: 12.5, w: 700, c: ACC, a: 'start' }) + tbl(370, 18, [110, 130], [['sobran', 'velocidad'], ['30 dB', 'alta'], ['15 dB', 'media'], ['5 dB', 'la mínima']], { h: 26 }) +
      note(152, 'No basta con señal: tiene que destacar sobre el ruido.') + sub(176, 'Se llama relación señal/ruido, o SNR. Con 25 dB o más se va muy bien.') + sub(200, 'Un vecino en un canal que te toca sube el ruido, y tu señal es la misma.')),
  canales24: () =>
    G.svg(256, 'En 2,4 GHz los canales 1, 6 y 11 no se tocan',
      hump(60, 230, 128, 78, ACC, 'canal 1') + hump(235, 405, 128, 78, OK, 'canal 6') + hump(410, 580, 128, 78, WARN, 'canal 11') + `<path d="M40 128H600" stroke="${INK}" stroke-width="2"/>` + Array.from({ length: 13 }, (_, k) => code(145 + k * 35, 146, String(k + 1), { a: 'middle', s: 11.5, w: [0, 5, 10].includes(k) ? 700 : 400 })).join('') +
      note(182, 'Cada red ocupa unos cinco números. Solo caben tres.') + sub(206, 'Usar el 3 o el 9 para «esquivar» estropea a dos vecinos a la vez.') + sub(230, 'Y 40 MHz en 2,4 GHz se lleva casi toda la banda: nunca.')),
  cola: () =>
    G.svg(240, 'Mismo canal: hacen cola. Canales que se tocan: se estropean',
      G.t(160, 22, 'los dos en el 6', { s: 13, w: 700, c: INK }) + G.t(480, 22, 'uno en el 6, otro en el 8', { s: 13, w: 700, c: INK }) + hump(70, 250, 118, 60, ACC, '') + hump(74, 254, 118, 54, OK, '') + hump(360, 530, 118, 60, ACC, '') + hump(430, 600, 118, 54, BAD, '') + `<path d="M40 118H290M340 118H620" stroke="${INK}" stroke-width="2"/>` + G.t(160, 138, 'se oyen y se turnan', { s: 12, c: OK, w: 700 }) + G.t(480, 138, 'no se entienden, y no esperan', { s: 12, c: BAD, w: 700 }) +
      note(176, 'Compartir canal es lento. Medio compartirlo es peor.') + sub(200, 'Si no te libras de un vecino, ponte en su mismo canal.')),
  ancho: () =>
    G.svg(256, 'Canales de 20, 40 y 80 MHz en un bloque de 5 GHz',
      [36, 40, 44, 48].map((n, k) => cell(120 + k * 120, 20, 114, `${n}`, { fill: SHEET })).join('') + [0, 1].map((k) => cell(120 + k * 240, 60, 234, k ? '44 y 48' : '36 y 40', { fill: ACC_T, st: ACC, c: ACC_D })).join('') + cell(120, 100, 474, 'del 36 al 48', { fill: '#e7f4ea', st: OK, c: OK }) + ['20 MHz', '40 MHz', '80 MHz'].map((t, k) => G.t(100, 40 + k * 40, t, { s: 12, w: 700, c: INK, a: 'end' })).join('') +
      note(168, 'El doble de ancho, el doble de velocidad. Y la mitad de canales.') + sub(192, 'También entra el doble de ruido: de lejos, un canal ancho va peor.') + sub(216, 'Muchos AP: 20 o 40. En casa, solo: 80.')),
  dfs: () =>
    G.svg(232, 'Los canales del 52 al 144 los comparte la Wi-Fi con los radares',
      cell(20, 30, 140, '36 a 48', { fill: '#e7f4ea', st: OK, c: OK, h: 40 }) + cell(166, 30, 300, '52 a 144: DFS', { fill: '#fbf0d8', st: WARN, h: 40 }) + cell(472, 30, 148, '149 a 165', { fill: '#e7f4ea', st: OK, c: OK, h: 40 }) +
      note(110, 'En los de en medio mandan los radares: meteorología, aviones, barcos.') + sub(134, 'El AP escucha un minuto antes de usarlos. Si oye un radar, se va corriendo.') + sub(158, 'Son muy útiles, porque hay muchos. Cerca de un aeropuerto, no tanto.') + sub(182, 'Qué canales se pueden usar depende del país: por eso el AP pregunta dónde está.')),
  potencia: () =>
    G.svg(248, 'El AP grita y el móvil le oye, pero el AP no oye al móvil',
      apx(90, 60, 'AP, 26 dBm') + box(500, 42, 120, 'móvil', '12 dBm') + arrow(116, 50, 494, 50, OK, 'le llega: −71') + `<path d="M494 74H300" stroke="${BAD}" stroke-width="2.4" stroke-dasharray="6 5" fill="none"/>` + G.bad(286, 74, 10) + G.t(400, 94, 'no le llega: −85', { s: 11.5, w: 700, c: BAD }) +
      note(146, 'La conversación es de dos. Manda el que habla más flojo, y es el móvil.') + sub(170, 'Las rayas del móvil dicen lo que él oye. Nada más.') + sub(194, 'Pon los AP a una potencia parecida a la de los móviles: 11 a 17 dBm.') + sub(218, 'Además, si todos gritan, se oyen entre ellos y hacen cola.')),
  anuncios: () =>
    G.svg(236, 'Tiempo que se gasta en anunciar redes según cuántas haya',
      tbl(110, 14, [220, 200], [['redes en 3 AP que se oyen', 'aire gastado'], ['1', '10 %'], ['3', '30 %'], ['6', '60 %']], { h: 30, good: [1], bad: [3] }) +
      note(164, 'Cada red se anuncia diez veces por segundo, y muy despacio.') + sub(188, 'Va lento a propósito, para que lo entienda hasta el más antiguo.') + sub(212, 'Tres o cuatro redes, y ya. Lo demás se hace con VLAN por usuario.')),
  ssidvlan: () =>
    G.svg(262, 'Tres redes Wi-Fi que acaban en VLAN distintas por el mismo cable',
      apx(300, 88, 'AP') + ['UMCC', 'UMCC-Visitas', 'UMCC-Cosas'].map((t, k) => box(20, 24 + k * 46, 160, t, undefined, [ACC, OK, WARN][k]) + arrow(182, 41 + k * 46, 276, 74 + k * 14, [ACC, OK, WARN][k])).join('') + dark(410, 64, 90, 'switch', '', 46) + arrow(322, 88, 406, 88, INK) + G.t(364, 76, 'trunk', { s: 12, w: 700, c: INK }) + ['VLAN 10 y 20', 'VLAN 40', 'VLAN 50'].map((t, k) => arrow(502, 78 + k * 10, 527, 41 + k * 46, [ACC, OK, WARN][k]) + box(530, 24 + k * 46, 100, t, undefined, [ACC, OK, WARN][k])).join('') +
      note(196, 'El AP pone la etiqueta de la VLAN al pasar al cable.') + sub(220, 'En el aire no hay VLAN: hay redes con nombres distintos.') + sub(242, 'Desde el switch hacia dentro, todo es como en los módulos de VLAN.')),
  trunkap: () =>
    G.svg(262, 'Configuración del puerto del switch para un AP',
      darkCode(20, 14, 600, [['interface GigabitEthernet1/0/2', '#9fc3ff'], [' switchport mode trunk'], [' switchport trunk native vlan 90', '#9fe0b5'], [' switchport trunk allowed vlan 10,20,40,50,90', '#9fe0b5'], [' spanning-tree portfast trunk']], 12) +
      note(154, 'Nativa: la del propio AP, por donde se le configura.') + sub(178, 'Permitidas: la de cada red. Si falta una, sus clientes se quedan en 169.254.') + sub(202, 'Para añadir una: «allowed vlan add 40». Sin el «add», borras las demás.') + sub(226, 'Y los tres puertos iguales, o fallará solo en una zona.')),
  visitas: () =>
    G.svg(236, 'La red de visitas: sale a Internet y no ve el campus ni a otras visitas',
      box(20, 20, 130, 'una visita') + box(20, 84, 130, 'otra visita') + dark(270, 46, 130, 'cortafuegos', 'VLAN 40', 46) + box(490, 20, 130, 'Internet', undefined, OK) + box(490, 84, 130, 'el campus', undefined, BAD) + arrow(152, 40, 266, 62, OK) + arrow(402, 60, 486, 40, OK) + arrow(402, 78, 466, 95, BAD) + G.bad(476, 98, 10) + `<path d="M85 56V82" stroke="${BAD}" stroke-width="2.4" stroke-dasharray="4 3"/>` + G.bad(110, 69, 8) +
      note(150, 'Otra VLAN, un filtro, y los clientes aislados entre sí.') + sub(174, 'Aislar evita que un portátil con virus busque a los de al lado.') + sub(198, 'El portal con «acepto las condiciones» no cifra nada: la red sigue abierta.')),
  cosas: () =>
    G.svg(240, 'Impresoras, cámaras y sensores en una red aparte',
      box(20, 20, 130, 'impresora') + box(20, 64, 130, 'cámara') + box(20, 108, 130, 'sensor') + dark(270, 60, 140, 'VLAN 50', 'cosas', 46) + [37, 81, 125].map((y) => arrow(152, y, 266, 83, WARN)).join('') + box(490, 40, 130, 'profesores', undefined, OK) + box(490, 96, 130, 'Internet', undefined, BAD) + arrow(486, 60, 414, 76, OK) + arrow(412, 92, 466, 109, BAD) + G.bad(476, 112, 10) +
      note(176, 'No saben usuarios ni WPA3, y casi nunca se actualizan.') + sub(200, 'Red propia, solo en 2,4 GHz, con su clave, y sin salir a ninguna parte.') + sub(222, 'Se les habla a ellas. Ellas no llaman a nadie.')),
  cifrados: () =>
    G.svg(262, 'Tipos de seguridad de una Wi-Fi',
      tbl(20, 14, [150, 150, 150, 150], [['', 'para entrar', '¿la lee un extraño?', '¿la lee otro cliente?'], ['abierta', 'nada', 'sí', 'sí'], ['WPA2 con clave', 'una para todos', 'no', 'sí, si te vio entrar'], ['WPA3 con clave', 'una para todos', 'no', 'no'], ['Enterprise', 'tu usuario', 'no', 'no']], { h: 32, bad: [1], good: [3, 4], s: 10.5 }) +
      note(206, 'WEP y WPA, a secas, están rotos desde hace años.') + sub(230, 'Hay redes abiertas modernas que cifran sin pedir clave: se llama OWE.')),
  saludo: () =>
    G.svg(252, 'El saludo de cuatro pasos entre el móvil y el AP',
      dark(20, 20, 120, 'móvil', '', 150) + dark(500, 20, 120, 'AP', '', 150) + arrow(496, 46, 144, 46, ACC, 'un número al azar') + arrow(144, 80, 496, 80, OK, 'otro, y la prueba de que sé la clave') + arrow(496, 114, 144, 114, ACC, 'la clave de grupo, cifrada') + arrow(144, 148, 496, 148, OK, 'recibido') +
      note(202, 'La clave de la Wi-Fi no viaja. Se demuestra que se sabe.') + sub(226, 'En WPA2, quien la sepa y grabe esto calcula tu clave. En WPA3, no.')),
  dot1x: () =>
    G.svg(256, '802.1X: el móvil habla con RADIUS a través del AP',
      box(20, 40, 120, 'móvil', 'leo') + apx(270, 60, 'AP, el portero') + dark(420, 38, 200, 'RADIUS', 'sabe quién vale', 46) + arrow(144, 54, 246, 54, OK, 'EAP') + arrow(294, 54, 416, 54, ACC, 'RADIUS') + arrow(416, 72, 294, 72, OK) + G.t(355, 92, 'sí, VLAN 10', { s: 12, w: 700, c: OK }) +
      note(132, 'El AP no ve la contraseña: solo pasa los mensajes.') + sub(156, 'Hasta que RADIUS dice que sí, la puerta está cerrada para todo lo demás.') + sub(180, 'Sirve igual en un cable: un puerto del switch puede pedir usuario.') + sub(204, 'Con la respuesta puede venir la VLAN de esa persona.')),
  radius: () =>
    G.svg(268, 'Los dos ficheros de un servidor RADIUS',
      darkCode(20, 14, 290, [['client aps {', '#9fc3ff'], ['  ipaddr = 10.34.90.0/24'], ['  secret = S4nSeverino'], ['}'], ['# quién puede preguntar', '#9aa3b2']], 11.5) + darkCode(330, 14, 290, [['ana  Cleartext-Password := "…"', '#9fc3ff'], ['  Tunnel-Type = VLAN,'], ['  Tunnel-Medium-Type = IEEE-802,'], ['  Tunnel-Private-Group-Id = 20', '#9fe0b5'], ['# qué usuarios valen', '#9aa3b2']], 11.5) +
      note(160, 'Si el AP no está apuntado, o el secreto no es ese, no contesta.') + sub(184, 'Silencio: mira clients.conf y el secreto. Rechazo: mira el usuario.') + sub(208, 'Va por udp 1812. Con más de un servidor, si cae uno, sigue el otro.') + sub(232, 'En la vida real los usuarios están en un directorio, no en un fichero.')),
  gemelo: () =>
    G.svg(250, 'Un AP falso con el mismo nombre atrae al móvil',
      apx(90, 60, 'UMCC', OK) + apx(550, 60, 'UMCC', BAD) + box(280, 44, 120, 'móvil') + `<path d="M276 61H114" stroke="${MUTE}" stroke-width="2.2" stroke-dasharray="5 5" fill="none"/>` + arrow(404, 61, 526, 61, BAD, 'más fuerte') + G.t(195, 50, 'más flojo', { s: 11.5, w: 700, c: MUTE }) +
      note(134, 'El nombre de una red no prueba nada. El certificado, sí.') + sub(158, 'Sin comprobarlo, el móvil le da el usuario y la contraseña al intruso.') + sub(182, 'Con el certificado bien puesto, ni lo intenta.') + sub(206, 'Lo mejor es quitar las contraseñas: un certificado en cada aparato (EAP-TLS).')),
  deauth: () =>
    G.svg(232, 'Un aviso de desconexión falso, y la protección 802.11w',
      box(20, 40, 130, 'el intruso', undefined, BAD) + arrow(152, 57, 296, 57, BAD, '«desconéctate»') + box(300, 40, 120, 'móvil') + tbl(450, 24, [80, 90], [['red', 'resultado'], ['WPA2', 'se va'], ['WPA3', 'ni caso']], { h: 26, bad: [1], good: [2] }) +
      note(140, 'En WPA2 esos avisos no van firmados: cualquiera puede mandarlos.') + sub(164, 'Sirve para molestar, y para obligarte a repetir el saludo y grabarlo.') + sub(188, 'WPA3 obliga a firmarlos. En WPA2 se puede activar, si los aparatos lo aguantan.')),
  itinerancia: () =>
    G.svg(248, 'Un móvil pasa de un AP a otro por la zona donde se solapan',
      zone(220, 74, 66, ACC) + zone(330, 74, 66, OK) + zone(440, 74, 66, WARN) + apx(220, 66, '') + apx(330, 66, '', OK) + apx(440, 66, '', WARN) + arrow(170, 122, 494, 122, INK) +
      note(170, 'El móvil decide cuándo cambia, y suele ser perezoso.') + sub(194, 'Que se solapen un poco a −67 dBm. Y sin gritar, para que se suelte a tiempo.') + sub(218, '802.11r cambia en 40 ms. 802.11k y v le dicen qué AP tiene cerca.')),
  diseno: () =>
    G.svg(252, 'AP en fila en el pasillo frente a AP repartidos en las salas',
      G.t(160, 22, 'en el pasillo', { s: 13, w: 700, c: BAD }) + G.t(480, 22, 'en las salas', { s: 13, w: 700, c: OK }) + [0, 320].map((d) => `<g fill="none" stroke="${INK}" stroke-width="2"><rect x="${30 + d}" y="34" width="260" height="110"/><path d="M${30 + d} 78h260M${30 + d} 100h260M${117 + d} 34v44M${203 + d} 34v44M${117 + d} 100v44M${203 + d} 100v44"/></g>`).join('') + [70, 160, 250].map((x) => `<circle cx="${x}" cy="89" r="8" fill="${BAD}"/>`).join('') + [[393, 56], [567, 56], [480, 122]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${OK}"/>`).join('') +
      note(182, 'En el pasillo se oyen todos entre sí, y en las salas llega poco.') + sub(206, 'Donde está la gente, ahí va el AP. Las paredes separan los canales.') + sub(230, 'Cuenta personas, no metros: unas 30 o 40 activas por AP.')),
  generaciones: () =>
    G.svg(264, 'Generaciones de Wi-Fi',
      tbl(20, 14, [130, 130, 340], [['nombre', 'norma', 'qué trajo'], ['Wi-Fi 4', '802.11n', 'varias antenas a la vez, 40 MHz'], ['Wi-Fi 5', '802.11ac', '80 y 160 MHz, solo en 5 GHz'], ['Wi-Fi 6 y 6E', '802.11ax', 'varios clientes por turno, y 6 GHz'], ['Wi-Fi 7', '802.11be', '320 MHz, y dos bandas a la vez']], { h: 30, hi: [3] }) +
      note(200, 'La 6 no corre mucho más con uno solo: aguanta mejor a muchos.') + sub(224, 'Un aparato viejo en la sala va lento, y hace esperar a los demás.') + sub(246, 'Se entienden todas entre sí, a la velocidad del más antiguo de los dos.')),
  averias: () =>
    G.svg(262, 'Tabla de averías de la Wi-Fi',
      tbl(20, 14, [290, 310], [['lo que cuentan', 'dónde mirar'], ['no sale la red', 'AP apagado, banda, distancia'], ['no le deja entrar', 'clave, usuario, registro de RADIUS'], ['conecta y no navega (169.254)', 'trunk del AP, DHCP'], ['va lento a todas horas', 'canales, ancho, demasiadas redes'], ['falla solo en una zona', 'ese AP y su puerto']], { h: 30 }) +
      note(226, 'Señal, permiso, dirección, velocidad. En ese orden.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['El aire', 'Los canales', 'Redes y VLAN', 'Seguridad', 'El edificio'],
  items: [
    {
      id: 'piezas', sec: 0, t: 'Qué es un AP', s: 'El puente entre el aire y el cable.',
      cap: 'No es un router.',
      b: `<p>Un <b>punto de acceso</b> (AP) recibe lo que llega por el aire y lo pasa al cable. No reparte direcciones ni hace NAT: de eso se encargan otros.</p>
      <p>Se alimenta por el propio cable de red, con <b>PoE</b>, y en una empresa hay muchos, gobernados desde un <b>controlador</b>.</p>`,
      k: ['Aire a cable.', 'Corriente por el cable.', 'Un controlador para todos.'],
      rel: ['ssidvlan', 'diseno'], les: 0, dg: DG.piezas,
    },
    {
      id: 'medio', sec: 0, t: 'El aire se comparte', s: 'En un canal habla uno cada vez.',
      cap: 'Todos hacen cola.',
      b: `<p>Un switch le da a cada PC su cable. En la Wi-Fi hay <b>un solo medio</b> para todos: AP, móviles y vecinos. Antes de hablar, se escucha, y si hay alguien se espera.</p>
      <p>Por eso los «1200 megas» de la caja se quedan en bastante menos de la mitad, y se reparten.</p>`,
      k: ['Uno cada vez.', 'Escuchar y esperar.', 'Se reparte.'],
      rel: ['cola', 'anuncios'], les: 2, dg: DG.medio,
    },
    {
      id: 'dbm', sec: 0, t: 'dBm: medir la señal', s: 'Números negativos. −50 bien, −80 mal.',
      cap: '−67, la frontera.',
      b: `<p>La señal que llega es ridículamente pequeña, y se mide en <b>dBm</b>. Como son negativos, <b>−50 es mejor que −70</b>.</p>
      <p>La escala engaña: 3 dB más es el <b>doble</b>, y 10 dB, diez veces. Para llamadas y vídeo se busca <b>−67 dBm</b> o mejor.</p>`,
      k: ['−50: muy buena.', '−67: llamadas.', '3 dB: el doble.'],
      rel: ['ruido', 'paredes'], les: 0, dg: DG.dbm,
    },
    {
      id: 'paredes', sec: 0, t: 'Las paredes', s: 'Cada una se lleva un trozo de señal.',
      cap: 'El hormigón, casi todo.',
      b: `<p>La distancia baja la señal poco a poco. Una pared la baja <b>de golpe</b>, y depende de qué sea: el cristal casi nada, el ladrillo algo, y el hormigón la hunde.</p>
      <p>En 5 GHz se pierde cerca del doble de decibelios que en 2,4. Por eso no se planifica con metros, sino con el <b>plano</b>.</p>`,
      k: ['Cristal: poco.', 'Hormigón: mucho.', '5 GHz sufre más.'],
      rel: ['bandas', 'diseno'], les: 0, dg: DG.paredes,
    },
    {
      id: 'bandas', sec: 0, t: '2,4, 5 y 6 GHz', s: 'Lejos y lleno, o rápido y con sitio.',
      cap: 'Mejor 5.',
      b: `<p><b>2,4 GHz</b> llega lejos, pero solo tiene tres canales útiles y los comparte con medio barrio, el Bluetooth y los microondas. <b>5 GHz</b> tiene muchos más y corre más.</p>
      <p><b>6 GHz</b> es sitio nuevo, sin aparatos viejos, para lo más moderno.</p>`,
      k: ['2,4: lejos y lleno.', '5: la buena.', '6: la nueva.'],
      rel: ['canales24', 'ancho'], les: 1, dg: DG.bandas,
    },
    {
      id: 'ruido', sec: 0, t: 'Señal y ruido', s: 'Lo que cuenta es cuánto destaca.',
      cap: 'SNR.',
      b: `<p>En una sala en silencio se oye un susurro, y en una fiesta, ni gritando. En la Wi-Fi es igual: importa la diferencia entre la <b>señal</b> y el <b>ruido</b>.</p>
      <p>Con mucha diferencia se habla rápido. Con poca, el AP y el móvil bajan solos la velocidad para entenderse.</p>`,
      k: ['Señal menos ruido.', '25 dB: muy bien.', 'Baja sola.'],
      rel: ['dbm', 'cola'], les: 2, dg: DG.ruido,
    },
    {
      id: 'canales24', sec: 1, t: '1, 6 y 11', s: 'Los tres únicos que no se tocan en 2,4.',
      cap: 'No inventes el 3.',
      b: `<p>Los canales de 2,4 GHz están tan juntos que cada red ocupa <b>unos cinco</b>. Solo el 1, el 6 y el 11 caben sin pisarse.</p>
      <p>Con más de tres AP hay que repetir, y se hace entre los que <b>no se oyen</b>.</p>`,
      k: ['Solo tres.', 'Repetir lejos.', 'Siempre 20 MHz.'],
      rel: ['cola', 'ancho'], les: 2, dg: DG.canales24,
    },
    {
      id: 'cola', sec: 1, t: 'Hacer cola o pisarse', s: 'Mismo canal, turnos. Canal vecino, ruido.',
      cap: 'Lo segundo es peor.',
      b: `<p>Dos AP en el <b>mismo canal</b> se entienden, y se reparten el tiempo. En canales que <b>se tocan</b> no se entienden: hablan a la vez y se estropean.</p>
      <p>Si no puedes huir de un vecino, es mejor ponerse justo en su canal que a medias.</p>`,
      k: ['Mismo: mitad de tiempo.', 'Vecino: errores.', 'Nunca a medias.'],
      rel: ['canales24', 'medio'], les: 2, dg: DG.cola,
    },
    {
      id: 'ancho', sec: 1, t: '20, 40 u 80 MHz', s: 'Juntar canales para correr más.',
      cap: 'Si hay sitio.',
      b: `<p>Un canal de 80 MHz son <b>cuatro</b> de 20 juntos: corre unas cuatro veces más, si estás solo. Pero en el edificio quedan muchos menos para los demás AP.</p>
      <p>En una empresa con muchos AP se usan <b>20 o 40</b>. Los 80, para casa.</p>`,
      k: ['Ancho: más velocidad.', 'Y menos canales.', 'Empresa: 20 o 40.'],
      rel: ['dfs', 'cola'], les: 3, dg: DG.ancho,
    },
    {
      id: 'dfs', sec: 1, t: 'Los canales de los radares', s: 'Del 52 al 144, con permiso.',
      cap: 'DFS.',
      b: `<p>Buena parte de la banda de 5 GHz la usan <b>radares</b>. La Wi-Fi puede entrar si antes escucha un minuto, y tiene que irse en cuanto oiga uno.</p>
      <p>Se usan mucho, porque son muchos canales. Si ves que un AP cambia de canal él solo, mira si es esto.</p>`,
      k: ['Escuchar antes.', 'Irse si hay radar.', 'Según el país.'],
      rel: ['ancho'], les: 3, dg: DG.dfs,
    },
    {
      id: 'potencia', sec: 1, t: 'Gritar no ayuda', s: 'El móvil no puede contestar igual de fuerte.',
      cap: 'Manda el más flojo.',
      b: `<p>Subir la potencia del AP hace que el móvil <b>le oiga</b> mejor. Pero el móvil sigue hablando flojo, y el AP no le oye a él. Salen todas las rayas, y no va.</p>
      <p>Además, los AP se molestan entre ellos y los móviles no se sueltan. Mejor <b>más AP a media potencia</b>.</p>`,
      k: ['Dos direcciones.', 'Las rayas engañan.', 'Media potencia.'],
      rel: ['itinerancia', 'dbm'], les: 0, dg: DG.potencia,
    },
    {
      id: 'anuncios', sec: 1, t: 'Cada red cuesta aire', s: 'Anunciarse diez veces por segundo.',
      cap: 'Tres o cuatro redes.',
      b: `<p>Cada AP anuncia <b>cada red</b> unas diez veces por segundo, y a velocidad muy baja para que lo oiga cualquiera. Con muchas redes se va el aire en anuncios.</p>
      <p>Antes de crear otra red, piensa si basta con que RADIUS ponga a esas personas en <b>otra VLAN</b>.</p>`,
      k: ['Diez por segundo.', 'Van muy lentos.', 'Pocas redes.'],
      rel: ['ssidvlan', 'dot1x'], les: 5, dg: DG.anuncios,
    },
    {
      id: 'ssidvlan', sec: 2, t: 'Un SSID, una VLAN', s: 'El AP etiqueta lo que sale del aire.',
      cap: 'Igual que en el switch.',
      b: `<p>El <b>SSID</b> es el nombre de la red. En el AP, cada nombre se une a una <b>VLAN</b>, y al pasar al cable se le pone su etiqueta.</p>
      <p>A partir de ahí ya lo conoces: DHCP, puerta de enlace y reglas distintas para cada VLAN.</p>`,
      k: ['Nombre en el aire.', 'Etiqueta en el cable.', 'Reglas por VLAN.'],
      rel: ['trunkap', 'visitas'], les: 5, dg: DG.ssidvlan,
    },
    {
      id: 'trunkap', sec: 2, t: 'El puerto del AP', s: 'Un trunk, con todas las VLAN de sus redes.',
      cap: 'No olvides ninguna.',
      b: `<p>Por el cable del AP van varias VLAN, así que su puerto es un <b>trunk</b>. La <b>nativa</b> es la de gestión: por ahí habla el propio AP con el controlador y con RADIUS.</p>
      <p>Si falta la VLAN de una red, sus clientes se conectan y se quedan en <code>169.254</code>.</p>`,
      k: ['Trunk.', 'Nativa: gestión.', 'Falta una: 169.254.'],
      rel: ['ssidvlan', 'averias'], les: 10, dg: DG.trunkap,
    },
    {
      id: 'visitas', sec: 2, t: 'La red de visitas', s: 'Internet, y nada más.',
      cap: 'Aislada.',
      b: `<p>Va en su VLAN, y el cortafuegos solo la deja salir a <b>Internet</b>. Dentro, los clientes van <b>aislados</b>: no se ven entre ellos.</p>
      <p>Ponle clave aunque la sepa todo el mundo. Con WPA3, al menos, no se leen unos a otros.</p>`,
      k: ['VLAN propia.', 'Solo Internet.', 'Clientes aislados.'],
      rel: ['cifrados', 'cosas'], les: 5, dg: DG.visitas,
    },
    {
      id: 'cosas', sec: 2, t: 'La red de las cosas', s: 'Impresoras, cámaras y sensores, aparte.',
      cap: 'Lo que no se actualiza.',
      b: `<p>Hay aparatos que no saben usuarios, ni WPA3, ni 5 GHz. No rebajes la red de todos por ellos: dales <b>la suya</b>.</p>
      <p>VLAN propia, solo 2,4 GHz, y sin salida. Los profesores llegan a la impresora, y la impresora no llega a nadie.</p>`,
      k: ['Red propia.', 'Solo 2,4 GHz.', 'No salen.'],
      rel: ['visitas', 'cifrados'], dg: DG.cosas,
    },
    {
      id: 'cifrados', sec: 3, t: 'Abierta, WPA2, WPA3', s: 'Quién puede leer lo que mandas.',
      cap: 'WPA3 si puedes.',
      b: `<p>En una red <b>abierta</b> lee cualquiera. En <b>WPA2</b> con clave, quien sepa la clave y te vea entrar. En <b>WPA3</b>, ni ese.</p>
      <p>Las redes <b>Enterprise</b> no tienen clave común: cada persona tiene la suya, y cada conexión también.</p>`,
      k: ['Abierta: nunca.', 'WPA2: regular.', 'WPA3 o Enterprise.'],
      rel: ['saludo', 'dot1x'], les: 4, dg: DG.cifrados,
    },
    {
      id: 'saludo', sec: 3, t: 'El saludo de cuatro pasos', s: 'Demostrar que sabes la clave, sin decirla.',
      cap: 'Y sacar una nueva.',
      b: `<p>El AP y el móvil se mandan números al azar, y con ellos y la clave calcula cada uno, por su cuenta, <b>la misma clave nueva</b>. Esa es la que cifra.</p>
      <p>En WPA2, quien grabe el saludo puede probar claves en su casa. Por eso una clave corta cae en minutos. <b>WPA3</b> lo impide.</p>`,
      k: ['La clave no viaja.', 'Clave nueva cada vez.', 'Corta: cae pronto.'],
      rel: ['cifrados', 'deauth'], les: 4, dg: DG.saludo,
    },
    {
      id: 'dot1x', sec: 3, t: '802.1X y Enterprise', s: 'Entrar con tu usuario.',
      cap: 'El AP es el portero.',
      b: `<p>El AP no abre hasta que <b>RADIUS</b> dice que sí. El móvil habla con RADIUS a través del AP, dentro de un túnel cifrado, y el AP <b>no ve</b> la contraseña.</p>
      <p>Ventajas: sabes quién entra, quitas a uno sin tocar a los demás, y cada cual puede ir a su VLAN.</p>`,
      k: ['Un usuario cada uno.', 'RADIUS decide.', 'VLAN por persona.'],
      rel: ['radius', 'gemelo'], les: 6, dg: DG.dot1x,
    },
    {
      id: 'radius', sec: 3, t: 'El servidor RADIUS', s: 'Quién pregunta, y quién vale.',
      cap: 'Si no te conoce, calla.',
      b: `<p>Tiene dos listas: qué <b>AP</b> pueden preguntar, cada uno con un secreto, y qué <b>usuarios</b> valen. En la respuesta puede ir el número de VLAN.</p>
      <p>Un «no» significa usuario o contraseña. Un <b>silencio</b> significa que el AP no está apuntado, o que el secreto no coincide.</p>`,
      k: ['clients: los AP.', 'users: las personas.', 'Silencio: el secreto.'],
      rel: ['dot1x', 'averias'], les: 6, dg: DG.radius,
    },
    {
      id: 'gemelo', sec: 3, t: 'El gemelo malvado', s: 'Un AP con el nombre del tuyo.',
      cap: 'Mira el certificado.',
      b: `<p>Cualquiera puede poner un AP que se llame como el tuyo, y los móviles se van con el que <b>más se oye</b>. En una red Enterprise, el servidor enseña un <b>certificado</b> que el intruso no puede copiar.</p>
      <p>Si el móvil está en «no validar», no hay defensa: entrega la contraseña.</p>`,
      k: ['El nombre se copia.', 'Validar siempre.', 'Mejor: EAP-TLS.'],
      rel: ['dot1x', 'cifrados'], les: 8, dg: DG.gemelo,
    },
    {
      id: 'deauth', sec: 3, t: 'Desconexiones falsas', s: '«Desconéctate», firmado por nadie.',
      cap: '802.11w lo para.',
      b: `<p>Los avisos de la Wi-Fi no iban firmados. Cualquiera podía decirle a tu móvil que se fuera, y el móvil <b>obedecía</b>.</p>
      <p>Con <b>802.11w</b> van protegidos. WPA3 lo exige; en WPA2 hay que activarlo.</p>`,
      k: ['Avisos sin firma.', '802.11w los firma.', 'WPA3 lo exige.'],
      rel: ['saludo', 'cifrados'], dg: DG.deauth,
    },
    {
      id: 'itinerancia', sec: 4, t: 'Cambiar de AP andando', s: 'Lo decide el móvil.',
      cap: 'Que no se note.',
      b: `<p>Un móvil no busca otro AP mientras el suyo le llegue. Cuando baja de unos −70 dBm, mira alrededor y <b>salta</b>. Con 802.1X el salto puede costar más de medio segundo.</p>
      <p><b>802.11r</b> lo deja en unos 40 ms, porque los AP ya se han pasado las claves.</p>`,
      k: ['Decide el móvil.', 'Que se solapen.', '802.11r: 40 ms.'],
      rel: ['potencia', 'diseno'], les: 9, dg: DG.itinerancia,
    },
    {
      id: 'diseno', sec: 4, t: 'Dónde poner los AP', s: 'Donde está la gente.',
      cap: 'No en fila en el pasillo.',
      b: `<p>En el pasillo es cómodo tirar cable, y es mal sitio: los AP <b>se oyen</b> todos, y dentro de las salas llega poco. Mejor dentro, repartidos en zigzag.</p>
      <p>Primero se hace un plano con las paredes, y después se <b>mide</b> andando por el edificio. Cuenta personas, no solo metros.</p>`,
      k: ['Dentro de las salas.', 'En zigzag.', 'Medir después.'],
      rel: ['paredes', 'potencia'], les: 3, dg: DG.diseno,
    },
    {
      id: 'generaciones', sec: 4, t: 'De Wi-Fi 4 a Wi-Fi 7', s: 'Más ancho, más antenas, mejores turnos.',
      cap: 'La 6 es para muchos.',
      b: `<p>Cada generación corre más, pero el cambio grande de la <b>6</b> fue otro: el AP atiende a <b>varios a la vez</b> en un mismo turno. Se nota en un aula llena, no en casa.</p>
      <p>Son compatibles hacia atrás. Un aparato antiguo entra, y ocupa el aire más tiempo que los demás.</p>`,
      k: ['6: muchos a la vez.', '7: 320 MHz.', 'El viejo hace esperar.'],
      rel: ['ancho', 'medio'], dg: DG.generaciones,
    },
    {
      id: 'averias', sec: 4, t: '«La Wi-Fi no va»', s: 'Señal, permiso, dirección, velocidad.',
      cap: 'En ese orden.',
      b: `<p>Pregunta siempre lo mismo. ¿Ve la red? ¿Le deja <b>entrar</b>? ¿Qué <b>dirección</b> tiene? ¿Le pasa a todos, o solo a él, o solo ahí?</p>
      <p>Con esas cuatro respuestas ya sabes si es el AP, RADIUS, el switch o el móvil.</p>`,
      k: ['¿Se oye?', '¿Entra?', '¿Tiene IP?'],
      rel: ['trunkap', 'radius'], les: 10, dg: DG.averias,
    },
  ],
};
