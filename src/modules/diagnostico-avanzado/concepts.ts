// Módulo 29: diagnóstico avanzado. Fichas de concepto con diagramas.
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
const bar = (x: number, y: number, w: number, t: string, c = ACC, f = ACC_T) => `<rect x="${x}" y="${y}" width="${w}" height="26" rx="6" fill="${f}" stroke="${c}" stroke-width="1.8"/>` + code(x + w / 2, y + 18, t, { a: 'middle', s: 12, w: 700 });
const ln = (d: string, c = INK, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.6"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const OKT = '#e7f4ea';

const BDT = '#fbe9e7';
const DG: Record<string, () => string> = {
  metodo: () =>
    G.svg(230, 'Preguntar, descartar, cambiar una cosa, comprobar y apuntar',
      ['¿qué pasa?', 'descartar', 'cambiar una', 'comprobar', 'apuntar'].map((t, i) => box(14 + i * 126, 34, 106, t, undefined, i === 1 ? ACC : LINE) + (i < 4 ? arrow(122 + i * 126, 52, 138 + i * 126, 52, ACC) : '')).join('') + `<path d="M445 76V100H193V76" fill="none" stroke="${BAD}" stroke-width="2" stroke-dasharray="6 5"/>` + G.t(319, 118, 'si no era eso, se deshace', { s: 12.5, w: 700, c: BAD }) +
      note(156, 'Un cambio cada vez.') + sub(180, 'Si cambias tres cosas y se arregla, no sabes cuál era.') + sub(204, 'Y las otras dos se quedan ahí, para darte otro susto.')),
  comparar: () =>
    G.svg(232, 'Preguntas que descartan medio mapa',
      tbl(20, 14, [250, 350], [['pregunta', 'si la respuesta es sí'], ['¿a otro también le pasa?', 'no es su equipo ni su cable'], ['¿por dirección va?', 'es el nombre: DNS'], ['¿otras páginas van?', 'es ese servidor, no la red'], ['¿ayer iba?', '¿qué se cambió anoche?']], { h: 30, s: 11.5, hi: [4] }) +
      note(192, 'Cuatro preguntas, y todavía no has tocado nada.') + sub(215, 'La última es la que más averías resuelve.')),
  capas: () =>
    G.svg(262, 'Tres formas de recorrer las capas',
      ['aplicación', 'transporte', 'red', 'enlace', 'cable'].map((t, i) => cell(230, 14 + i * 28, 180, t, { h: 28, s: 12, fill: i === 2 ? ACC_T : SHEET, st: i === 2 ? ACC : LINE })).join('') + arrow(150, 150, 150, 22, OK) + G.t(90, 90, 'de abajo arriba', { s: 12.5, w: 700, c: OK }) + arrow(490, 22, 490, 150, BAD) + G.t(556, 90, 'de arriba abajo', { s: 12.5, w: 700, c: BAD }) +
      note(186, 'Un ping al servidor parte el problema por la mitad.') + sub(210, 'Si va: mira arriba (puerto, aplicación). Si no: mira abajo.') + sub(234, 'De abajo arriba va bien con un equipo que no tiene nada de red.')),
  primer: () =>
    G.svg(238, 'El mensaje dice DNS, pero la avería es una ruta',
      dark(20, 30, 210, 'no encuentro el nombre', 'lo que dice la pantalla', 46) + arrow(234, 53, 286, 53) + box(290, 35, 140, 'el DNS', 'está bien', OK) + arrow(434, 53, 486, 53) + box(490, 35, 130, 'falta la ruta', 'de vuelta', BAD) +
      note(122, 'El error cuenta lo primero que falló, no por qué.') + sub(146, 'El nombre se pregunta antes que nada.') + sub(170, 'Si se rompe la red entera, lo que verás es «falla el DNS».') + sub(194, 'Prueba por dirección antes de culpar a nadie.')),
  apuntar: () =>
    G.svg(232, 'Lo que hay que dejar escrito al terminar',
      darkCode(80, 14, 480, [['22/12, 08:10. No abren las notas.', '#9fc3ff'], ['Síntoma: conecta y se queda parada.'], ['Prueba: ping 1500 sin partir, silencio.'], ['Causa:  el túnel nuevo, y R3 no avisa.', '#ffb3a8'], ['Arreglo: MSS 1380 en R2 y R3.', '#9fe0b5']], 13) +
      note(152, 'Dentro de seis meses volverá a pasar.') + sub(176, 'Cinco líneas ahorran una mañana entera.') + sub(200, 'Escribe también lo que probaste y no era.')),
  captura: () =>
    G.svg(238, 'La misma conversación capturada en dos sitios',
      box(20, 40, 110, 'Ana') + box(265, 40, 110, 'R2') + box(510, 40, 110, 'servidor') + ln('M130 57H265') + arrow(379, 57, 440, 57, BAD) + G.bad(450, 57, 10) + G.t(75, 100, 'pregunta', { s: 12.5, w: 700, c: OK }) + G.t(320, 100, 'pregunta', { s: 12.5, w: 700, c: OK }) + G.t(565, 100, 'nada', { s: 12.5, w: 700, c: BAD }) +
      note(138, 'Se pierde entre el último que lo ve y el primero que no.') + sub(162, 'Una captura dice qué ha pasado. Dos dicen dónde.') + sub(186, 'Acerca los puntos hasta que solo quede un cable en medio.') + sub(210, 'Con los relojes en hora: por eso existe NTP.')),
  sitio: () =>
    G.svg(250, 'Para capturar lo de otros hace falta un puerto espejo',
      box(20, 34, 110, 'Ana') + dark(240, 32, 150, 'el switch', 'copia el puerto 1', 46) + box(500, 34, 120, 'servidor') + box(255, 106, 120, 'tu portátil', undefined, ACC) + arrow(134, 52, 236, 52) + arrow(394, 52, 496, 52) + ln('M315 78V106', ACC, '6 5') +
      note(168, 'El switch solo te da lo tuyo. No basta con enchufarse.') + sub(192, 'O capturas en uno de los dos extremos, que es lo más fácil,') + sub(214, 'o pides al switch una copia: puerto espejo (SPAN).') + sub(236, 'En un servidor o un router, tcpdump.')),
  filtros: () =>
    G.svg(262, 'Los filtros de tcpdump y los de Wireshark no se escriben igual',
      tbl(20, 14, [150, 210, 240], [['quiero', 'tcpdump', 'Wireshark'], ['un equipo', 'host 10.34.30.10', 'ip.addr == 10.34.30.10'], ['un puerto', 'port 443', 'tcp.port == 443'], ['rechazos', 'tcp[tcpflags] & tcp-rst != 0', 'tcp.flags.reset == 1'], ['todo menos mi ssh', 'not port 22', '!(tcp.port == 22)'], ['repetidos', 'no puede', 'tcp.analysis.flags']], { h: 30, s: 10.5, hi: [5] }) +
      note(222, 'tcpdump elige qué se graba. Wireshark, qué se enseña.') + sub(246, 'Si no lo grabaste, no hay filtro que lo saque.')),
  sobres: () =>
    G.svg(250, 'Un paquete es un sobre dentro de otro',
      cell(20, 20, 600, '', { h: 96, fill: SHEET }) + G.t(66, 72, 'Ethernet', { s: 13, w: 700 }) + cell(120, 30, 490, '', { h: 76, fill: ACC_T, st: ACC }) + G.t(150, 72, 'IP', { s: 13, w: 700, c: ACC_D }) + cell(190, 40, 410, '', { h: 56, fill: SHEET }) + G.t(224, 72, 'TCP', { s: 13, w: 700 }) + bar(270, 52, 320, 'TLS: lo que dice la página, cifrado', LINE, SHEET) +
      note(150, 'Cada capa contesta a una pregunta distinta.') + sub(174, 'Ethernet: ¿a qué vecino? IP: ¿a qué equipo, y con cuánto TTL?') + sub(198, 'TCP: ¿a qué puerto, y qué falta por llegar?') + sub(222, 'Pesan 14, 20 y 20 bytes. Lo demás, 1460, es para ti.')),
  finales: () =>
    G.svg(250, 'Tres comienzos de una conexión: bien, rechazada y en silencio',
      [['bien', ['SYN', 'SYN, ACK', 'ACK'], OK], ['rechazada', ['SYN', 'RST'], WARN], ['silencio', ['SYN', 'SYN otra vez', 'SYN otra vez'], BAD]].map(([t, l, c], i) => G.t(120 + i * 200, 28, t as string, { s: 14, w: 700, c: c as string }) + (l as string[]).map((m, j) => { const y = 56 + j * 28, back = m === 'SYN, ACK' || m === 'RST'; return back ? arrow(186 + i * 200, y, 54 + i * 200, y, c as string) + G.t(120 + i * 200, y - 6, m, { s: 11 }) : arrow(54 + i * 200, y, 186 + i * 200, y, i === 2 ? MUTE : ACC) + G.t(120 + i * 200, y - 6, m, { s: 11 }); }).join('')).join('') +
      note(156, 'Bien: hay camino, equipo y servicio.') + sub(180, 'RST: hay camino y equipo, pero en ese puerto no hay nadie.') + sub(204, 'Silencio: algo lo tira por el camino, o el equipo está apagado.') + sub(228, 'El navegador dice «no se puede conectar» en los dos últimos.')),
  dup: () =>
    G.svg(262, 'Se pierde el segundo trozo, y quien recibe insiste hasta que se lo repiten',
      box(20, 14, 110, 'servidor') + box(510, 14, 110, 'Ana') + [['1', 66, OK], ['2', 86, BAD], ['3', 106, OK], ['4', 126, OK]].map(([t, y, c]) => (c === BAD ? ln(`M130 ${y}H300`, BAD, '6 5') + G.bad(310, y as number, 8) : arrow(130, y as number, 506, y as number, OK)) + G.t(104, (y as number) + 4, `n.º ${t}`, { s: 12, w: 700, c: c as string })).join('') + arrow(506, 146, 134, 146, WARN) + G.t(320, 142, 'me falta el 2, me falta el 2, me falta el 2', { s: 11.5, w: 700, c: WARN }) + arrow(130, 168, 506, 168, ACC) + G.t(104, 172, 'n.º 2', { s: 12, w: 700, c: ACC }) +
      note(204, 'Tres avisos iguales, y se repite sin esperar.') + sub(228, 'Si no llegan ni los avisos, se espera un rato, cada vez el doble.') + sub(250, 'Con un 1 % de pérdida, TCP baja mucho la velocidad.')),
  ventana: () =>
    G.svg(226, 'La ventana dice cuánto sitio queda; a cero, hay que parar',
      box(20, 34, 130, 'servidor') + box(490, 34, 130, 'cliente', 'lleno', BAD) + arrow(486, 44, 154, 44, WARN) + G.t(320, 36, 'Win=0: no me mandes más', { s: 12.5, w: 700, c: WARN }) + ln('M154 62H486', MUTE, '6 5') +
      note(112, 'TCP Zero Window: el programa no lee lo que le llega.') + sub(136, 'La red está bien. El que no da abasto es el equipo.') + sub(160, 'Un disco lento, un programa colgado o poca memoria.') + sub(184, 'Se filtra con «tcp.analysis.zero_window».')),
  cifrado: () =>
    G.svg(238, 'Qué se ve y qué no en una captura cifrada',
      tbl(60, 14, [260, 260], [['se ve', 'no se ve'], ['quién habla con quién', 'qué página es'], ['el nombre del sitio (SNI)', 'contraseñas y texto'], ['cuándo, y cuánto', 'el código 200 o 500'], ['si se repite o se corta', 'las cookies']], { h: 30, s: 12 }) +
      note(196, 'Para saber si es la red, sobra con lo de la izquierda.') + sub(219, 'Lo de la derecha lo dice el servidor: sus registros.')),
  privado: () =>
    G.svg(222, 'Cuidados al capturar',
      box(20, 30, 180, 'solo lo tuyo', 'o con permiso', OK) + box(230, 30, 180, 'filtra al grabar', 'cuanto menos, mejor', OK) + box(440, 30, 180, 'subirla a un foro', 'lleva datos de gente', BAD) +
      note(114, 'Una captura es correspondencia ajena.') + sub(138, 'Lleva direcciones, nombres y, sin cifrar, contraseñas.') + sub(162, 'Graba solo el equipo y el puerto que buscas.') + sub(186, 'Bórrala cuando acabes.')),
  ttl: () =>
    G.svg(238, 'traceroute manda paquetes que caducan a propósito',
      ['Ana', 'R1', 'R2', 'R3', 'web'].map((t, i) => box(14 + i * 130, 30, 92, t)).join('') + [1, 2, 3].map((n) => ln(`M60 ${76 + n * 18}H${60 + n * 130}`, ACC) + G.bad(60 + n * 130, 76 + n * 18, 7) + G.t(32, 80 + n * 18, `TTL ${n}`, { s: 11.5, w: 700, c: ACC_D })).join('') +
      note(166, 'Cada router resta uno. El que llega a cero, avisa.') + sub(190, 'Con TTL 1 se queja R1; con 2, R2; y así sale el camino.') + sub(214, 'El TTL existe para que un bucle no dure siempre.')),
  estrellas: () =>
    G.svg(250, 'Un traceroute con asteriscos en medio que llega al final',
      darkCode(110, 14, 420, [[' 1  10.34.10.1    0.6 ms'], [' 2  * * *', '#ffd48a'], [' 3  10.34.0.6     9.9 ms'], [' 4  10.34.30.10  10.5 ms', '#9fe0b5']], 13.5) +
      note(138, 'El 2 no contesta, pero deja pasar. No pasa nada.') + sub(162, 'Asteriscos hasta el final: ahí sí, algo tira tus paquetes.') + sub(186, 'O el camino, o un cortafuegos que no quiere traceroute.') + sub(210, 'Prueba por el puerto del servicio: traceroute -T -p 443.') + sub(232, 'En Windows es tracert, y va por ICMP.')),
  mtr: () =>
    G.svg(286, 'Pérdida de verdad y pérdida de mentira en mtr',
      tbl(20, 14, [120, 230, 250], [['salto', 'un router vago', 'un enlace que pierde'], ['1  R1', '0 %', '0 %'], ['2  R2', '65 %', '0 %'], ['3  R3', '0 %', '8 %'], ['4  web', '0 %', '8 %']], { h: 30, s: 12, bad: [3, 4] }) +
      note(200, 'Mira la última línea. Si ahí es cero, no se pierde nada.') + sub(224, 'La de verdad empieza en un salto y sigue hasta el final.') + sub(248, 'Los routers contestan al ICMP cuando les sobra tiempo.') + sub(270, 'Déjalo correr un rato: con diez paquetes no se sabe.')),
  vuelta: () =>
    G.svg(256, 'La ida pasa por R2 y la vuelta no',
      box(20, 66, 90, 'Ana') + box(170, 66, 90, 'R1') + dark(330, 14, 100, 'R2', 'cortafuegos', 46) + box(490, 66, 110, 'R3') + arrow(114, 78, 166, 78, ACC) + arrow(262, 72, 326, 42, ACC) + arrow(434, 42, 500, 64, ACC) + `<path d="M545 102V124H215V106" fill="none" stroke="${WARN}" stroke-width="2.500"/>` + arrow(215, 118, 215, 104, WARN) + arrow(166, 92, 114, 92, WARN) + G.t(380, 118, 'la vuelta', { s: 12.5, w: 700, c: WARN }) +
      note(164, 'No es una avería, salvo que R2 lleve la cuenta.') + sub(188, 'Un cortafuegos con estado que no vio la respuesta tira lo demás.') + sub(212, 'El síntoma: ping sí, web no.') + sub(236, 'traceroute solo enseña la ida. Trázalo también al revés.')),
  distancia: () =>
    G.svg(250, 'Tiempos de ida y vuelta normales según la distancia',
      [['el aula', 0.4, '0,5 ms'], ['otro edificio', 0.6, '1 a 5 ms'], ['La Habana', 1.7, '5 a 15 ms'], ['Madrid', 23, '120 a 160 ms'], ['por satélite', 100, '600 ms']].map(([t, w, v], i) => G.t(170, 30 + i * 24, t as string, { s: 12.5, w: 700, a: 'end' }) + `<rect x="182" y="${20 + i * 24}" width="${(w as number) * 3.2}" height="13" rx="4" fill="${ACC}"/>` + G.t(192 + (w as number) * 3.2, 31 + i * 24, v as string, { s: 12, c: SOFT, a: 'start' })).join('') +
      note(166, 'La luz tarda. Eso no se arregla con más megas.') + sub(190, 'Lo raro no es que sea alto: es que hoy sea distinto de ayer.') + sub(214, 'Si crece cuando hay más gente, hay un enlace lleno.') + sub(236, 'Son órdenes de magnitud: mide los tuyos cuando todo va bien.')),
  mtu: () =>
    G.svg(250, 'Un camión de 1500 que no cabe en un túnel de 1420',
      `<rect x="30" y="40" width="190" height="54" rx="8" fill="${ACC_T}" stroke="${ACC}" stroke-width="2"/>` + G.t(125, 72, 'paquete de 1500', { s: 13, w: 700, c: ACC_D }) + arrow(226, 67, 286, 67) + `<rect x="300" y="26" width="310" height="82" rx="10" fill="${DARK}"/><rect x="300" y="46" width="310" height="42" fill="${SHEET}"/>` + G.t(455, 72, 'el hueco: 1420', { s: 13.5, w: 700, c: BAD }) +
      note(148, 'La MTU es lo más grande que pasa por un enlace.') + sub(172, 'En un cable son 1500. En un túnel, menos: su cabecera ocupa.') + sub(196, 'La del camino es la del enlace más estrecho.') + sub(220, 'Cuenta el paquete IP entero, con sus cabeceras.')),
  pmtud: () =>
    G.svg(262, 'El router que no puede pasar el paquete avisa de cuánto cabe',
      box(20, 34, 120, 'servidor') + dark(260, 32, 120, 'R3', 'el túnel: 1420', 46) + box(500, 34, 120, 'Ana') + arrow(144, 46, 256, 46, BAD, '') + G.t(200, 38, '1500', { s: 12, w: 700, c: BAD }) + arrow(256, 66, 144, 66, WARN) + G.t(200, 84, 'no cabe: 1420', { s: 12, w: 700, c: WARN }) + arrow(384, 55, 496, 55, OK) + G.t(440, 46, '1420', { s: 12, w: 700, c: OK }) +
      note(128, 'Es un ICMP: tipo 3, código 4. Hace falta.') + sub(152, 'Quien manda se lo apunta, y sigue con trozos de 1420.') + sub(176, 'Funciona porque TCP pone «no partir» en todo.') + sub(200, 'En IPv6 los routers nunca parten: sin el aviso, no hay arreglo.') + sub(224, 'Allí se llama «Packet Too Big».')),
  agujero: () =>
    G.svg(250, 'Si nadie avisa, lo grande desaparece y lo pequeño pasa',
      box(20, 46, 120, 'servidor') + dark(260, 44, 120, 'R3', 'callado', 46) + box(500, 46, 120, 'Ana') + arrow(144, 54, 256, 54, OK) + arrow(384, 54, 496, 54, OK) + G.t(200, 44, 'pequeño', { s: 12, w: 700, c: OK }) + ln('M144 78H246', BAD, '6 5') + G.bad(250, 78, 9) + G.t(200, 98, 'grande', { s: 12, w: 700, c: BAD }) +
      note(136, 'Conecta, y se queda cargando para siempre.') + sub(160, 'El saludo son 60 bytes. El certificado, 1500.') + sub(184, 'Casi siempre: un túnel nuevo y alguien que bloqueó el ICMP.') + sub(208, 'La prueba: ping -M do -s 1472. En Windows: ping -f -l 1472.') + sub(230, 'Si no contesta nadie, y con 1300 sí, lo tienes.')),
  mss: () =>
    G.svg(262, 'El router cambia en el SYN el tamaño que cada lado cree que puede mandar',
      box(20, 34, 110, 'Ana') + dark(255, 32, 130, 'R2', 'ajusta el MSS', 46) + box(510, 34, 110, 'servidor') + arrow(134, 52, 251, 52, ACC) + G.t(192, 42, 'MSS 1460', { s: 12, w: 700, c: BAD }) + arrow(389, 52, 506, 52, ACC) + G.t(448, 42, 'MSS 1380', { s: 12, w: 700, c: OK }) +
      note(118, 'Así nadie llega a mandar algo que no quepa.') + sub(142, 'MSS = MTU menos 40: 20 de IP y 20 de TCP.') + darkCode(60, 158, 520, [['iptables -t mangle -A FORWARD -p tcp', '#9fc3ff'], ['  --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu', '#9fe0b5']], 12.5) + sub(236, 'En Cisco: «ip tcp adjust-mss 1380». Solo sirve para TCP.')),
  sumas: () =>
    G.svg(300, 'Cuánto sitio deja cada tipo de túnel',
      tbl(40, 14, [240, 150, 170], [['por dónde va', 'quita', 'quedan'], ['cable normal', '0', '1500'], ['PPPoE (ADSL, alguna fibra)', '8', '1492'], ['GRE', '24', '1476'], ['VXLAN', '50', '1450'], ['WireGuard', '80', '1420'], ['IPsec', '50 a 90', 'unos 1400']], { h: 30, s: 11.5, hi: [5] }) +
      note(256, 'Si van uno dentro de otro, se suman.') + sub(280, 'Docker sobre VXLAN sobre WireGuard: haz la cuenta antes.')),
  gigantes: () =>
    G.svg(226, 'Todos los equipos del camino tienen que aceptar tramas gigantes',
      box(20, 34, 130, 'servidor', '9000', OK) + dark(255, 32, 130, 'el switch', '1500', 46) + box(490, 34, 130, 'cabina', '9000', OK) + ln('M150 52H240', BAD, '6 5') + G.bad(246, 55, 9) + ln('M385 52H490', MUTE) +
      note(116, 'Con 9000 se copia más deprisa, si todos están de acuerdo.') + sub(140, 'Un switch no avisa: tira la trama y ya.') + sub(164, 'Solo en una red de discos aparte, y probando antes.') + sub(188, 'La prueba: ping -M do -s 8972.')),
  tiempos: () =>
    G.svg(256, 'El tiempo de una página, repartido',
      bar(20, 34, 60, 'DNS', MUTE, SHEET) + bar(84, 34, 80, 'saludo', ACC, ACC_T) + bar(168, 34, 80, 'TLS', WARN, SHEET) + bar(252, 34, 250, 'esperar al servidor', BAD, BDT) + bar(506, 34, 114, 'descargar', OK, OKT) + ln('M20 82H248', ACC) + G.t(134, 100, 'red', { s: 13, w: 700, c: ACC_D }) + ln('M252 82H502', BAD) + G.t(377, 100, 'aplicación', { s: 13, w: 700, c: BAD }) + ln('M506 82H620', OK) + G.t(563, 100, 'red', { s: 13, w: 700, c: OK }) +
      note(144, 'El saludo es una ida y vuelta: eso cuesta la red.') + sub(168, 'Entre el ACK de la petición y el primer dato, piensa el servidor.') + sub(192, 'curl -w lo da con números. El navegador, en F12, Red.') + sub(216, 'Con eso, la discusión de quién tiene la culpa se acaba.')),
  duplex: () =>
    G.svg(250, 'Un lado fijo y el otro en automático acaban mal',
      box(20, 34, 170, 'PC de Ana', 'fijo: 100, full') + box(450, 34, 170, 'el switch', 'automático: half', BAD) + ln('M190 52H450', BAD) + G.t(320, 42, 'chocan', { s: 12.5, w: 700, c: BAD }) +
      note(114, 'Hay luz, hay red, y va fatal en cuanto hay tráfico.') + sub(138, 'El automático no recibe respuesta y supone half duplex.') + sub(162, 'Los dos en automático. O los dos fijos, e iguales.') + sub(186, 'Se ve en ethtool eth0, y en los errores de ip -s link.') + sub(210, 'En el switch: late collision, CRC, runts.') + sub(232, 'Los CRC también salen con un cable pisado.')),
  aratos: () =>
    G.svg(250, 'Una avería que va y viene coincide con algo',
      `<path d="M40 96H600" stroke="${LINE}" stroke-width="2"/>` + [90, 250, 410, 570].map((x) => `<rect x="${x - 16}" y="44" width="32" height="52" rx="4" fill="${BAD}"/>`).join('') + ['08:00', '09:00', '10:00', '11:00'].map((t, i) => G.t(90 + i * 160, 114, t, { s: 12, c: SOFT })).join('') + G.t(320, 32, 'a cada hora en punto', { s: 12.5, w: 700, c: BAD }) +
      note(148, '¿Cada cuánto? ¿Qué pasa a esa hora?') + sub(172, 'Una copia de seguridad, el recreo, un timbre, el microondas.') + sub(196, 'No la persigas: deja algo mirando por ti.') + sub(220, 'Un ping con hora a un fichero, y las gráficas de SNMP.')),
  sintomas: () =>
    G.svg(356, 'Tabla de síntomas y lo que suelen ser',
      tbl(20, 14, [300, 300], [['lo que se ve', 'lo que suele ser'], ['RST al momento', 'servicio parado, u otro puerto'], ['SYN repetidos, silencio', 'cortafuegos, o equipo apagado'], ['conecta y se para', 'MTU, y nadie avisa'], ['ping sí, web no', 'cortafuegos, o vuelta por otro lado'], ['por dirección va, por nombre no', 'DNS'], ['saltos que se repiten', 'bucle entre dos routers'], ['retransmisiones sueltas', 'un cable o un enlace que pierde'], ['ACK rápido, datos tarde', 'la aplicación'], ['solo le pasa a uno', 'su cable o su configuración']], { h: 28, s: 11 }) +
      note(322, 'Son sospechas, no sentencias.') + sub(345, 'Cada una se confirma con una prueba más.')),
  ordenes: () =>
    G.svg(346, 'Las mismas herramientas en Linux y en Windows',
      tbl(20, 14, [170, 215, 215], [['para', 'Linux', 'Windows'], ['¿llega?', 'ping', 'ping'], ['el camino', 'traceroute', 'tracert'], ['pérdida por salto', 'mtr', 'pathping'], ['tamaño', 'ping -M do -s 1472', 'ping -f -l 1472'], ['¿puerto abierto?', 'nc -zv ip 443', 'Test-NetConnection'], ['nombres', 'dig', 'nslookup'], ['vecinos', 'ip neigh', 'arp -a'], ['capturar', 'tcpdump', 'Wireshark, pktmon'], ['conexiones', 'ss -tan', 'netstat -an']], { h: 28, s: 11 }) +
      note(320, 'Con ping, traceroute, dig y curl se resuelve casi todo.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['El método', 'Leer una captura', 'El camino', 'El tamaño', 'De quién es la culpa'],
  items: [
    {
      id: 'metodo', sec: 0, t: 'Un método, y no una corazonada', s: 'Preguntar, descartar, cambiar, comprobar.',
      cap: 'Una cosa cada vez.',
      b: `<p>Con experiencia, muchas veces aciertas a la primera. El método es para <b>cuando no</b>, que es cuando hay prisa y gente mirando.</p>
      <p>Antes de tocar nada, di en voz alta qué esperas que pase. Si pasa otra cosa, has aprendido algo.</p>`,
      k: ['Un cambio cada vez.', 'Si no era, se deshace.', 'Comprobar con quien se quejó.'],
      rel: ['capas', 'apuntar'], les: 0, dg: DG.metodo,
    },
    {
      id: 'comparar', sec: 0, t: 'Comparar antes de medir', s: '¿A quién más le pasa?',
      cap: 'Medio mapa con una pregunta.',
      b: `<p>Casi todo se acota <b>preguntando</b>: a quién, desde cuándo, en qué páginas, a qué horas.</p>
      <p>Lo que comparten los que fallan, y no comparten los que van, es donde está la avería.</p>`,
      k: ['¿A otro le pasa?', '¿Desde cuándo?', '¿Qué se cambió?'],
      rel: ['metodo', 'aratos'], les: 0, dg: DG.comparar,
    },
    {
      id: 'capas', sec: 0, t: 'Por qué capa empezar', s: 'Abajo, arriba o en medio.',
      cap: 'Un ping parte en dos.',
      b: `<p>No hay una forma única. Con un equipo muerto, <b>de abajo arriba</b>. Con una página concreta que falla, <b>de arriba abajo</b>.</p>
      <p>Y si no tienes ni idea, <b>en medio</b>: un ping te dice hacia qué lado seguir.</p>`,
      k: ['Sin red: desde el cable.', 'Una página: desde arriba.', 'Sin idea: un ping.'],
      rel: ['metodo', 'sintomas'], les: 0, dg: DG.capas,
    },
    {
      id: 'primer', sec: 0, t: 'El primer error no es la causa', s: 'El mensaje cuenta solo el principio.',
      cap: 'Dice DNS, y es una ruta.',
      b: `<p>Un programa se para en lo <b>primero</b> que no le sale. Y lo primero que hace casi cualquiera es preguntar un nombre.</p>
      <p>Por eso el DNS se lleva la culpa de tantas cosas. Prueba con la dirección y saldrás de dudas.</p>`,
      k: ['El nombre va primero.', 'Prueba por dirección.', 'Busca la segunda pista.'],
      rel: ['captura', 'vuelta'], les: 10, dg: DG.primer,
    },
    {
      id: 'apuntar', sec: 0, t: 'Apuntar qué era', s: 'Cinco líneas.',
      cap: 'Para ti, dentro de seis meses.',
      b: `<p>Síntoma, prueba, causa, arreglo. Si además escribes <b>lo que probaste y no era</b>, el siguiente no lo repite.</p>
      <p>Y si la avería la causó un cambio, la pregunta útil no es quién, sino <b>cómo se nota antes</b> la próxima vez.</p>`,
      k: ['Síntoma y causa.', 'Lo que no era.', 'Cómo evitarlo.'],
      rel: ['metodo', 'aratos'], les: 11, dg: DG.apuntar,
    },
    {
      id: 'captura', sec: 1, t: 'Capturar en dos sitios', s: 'Una dice qué. Dos dicen dónde.',
      cap: 'Hasta aquí llega. Aquí ya no.',
      b: `<p>Si el paquete <b>sale</b> de un sitio y <b>no entra</b> en el siguiente, ya lo tienes acorralado.</p>
      <p>Es lo que diferencia creer de saber: no «será el cortafuegos», sino «entra por aquí y no sale por allá».</p>`,
      k: ['Origen y destino.', 'Luego, acercar los puntos.', 'Relojes en hora.'],
      rel: ['sitio', 'primer'], les: 10, dg: DG.captura,
    },
    {
      id: 'sitio', sec: 1, t: 'Dónde se puede capturar', s: 'El switch solo te da lo tuyo.',
      cap: 'Un extremo, o un espejo.',
      b: `<p>En una red con switches, tu portátil <b>no ve</b> lo que hablan otros. Se captura en uno de los extremos o en un router.</p>
      <p>Si no puedes entrar en ninguno, el switch puede <b>copiar un puerto</b> a otro. En Cisco es <code>monitor session</code>.</p>`,
      k: ['En un extremo, lo fácil.', 'Puerto espejo: SPAN.', 'En el router, tcpdump.'],
      rel: ['captura', 'privado'], les: 3, dg: DG.sitio,
    },
    {
      id: 'filtros', sec: 1, t: 'Dos filtros distintos', s: 'Lo que se graba, y lo que se enseña.',
      cap: 'Se parecen y no son iguales.',
      b: `<p>El de <b>captura</b> va antes, y lo que deja fuera se pierde. El de <b>pantalla</b> va después, y se puede cambiar mil veces.</p>
      <p>En un servidor con mucho tráfico, graba poco: equipo y puerto. En tu portátil, graba todo y filtra luego.</p>`,
      k: ['tcpdump: port 443.', 'Wireshark: tcp.port == 443.', 'Graba con -w fichero.pcap.'],
      rel: ['sobres', 'sintomas'], les: 3, dg: DG.filtros,
    },
    {
      id: 'sobres', sec: 1, t: 'Un sobre dentro de otro', s: 'Las capas, en un paquete real.',
      cap: 'Ethernet, IP, TCP y dentro, lo tuyo.',
      b: `<p>Wireshark enseña cada capa por separado. Se lee <b>de fuera adentro</b>: quién lo trajo, de quién es, a qué puerto va, qué dice.</p>
      <p>Las MAC <b>cambian en cada salto</b>. Las direcciones IP, no, salvo que haya NAT.</p>`,
      k: ['De fuera adentro.', 'La MAC cambia. La IP, no.', 'El TTL baja.'],
      rel: ['filtros', 'mtu'], les: 1, dg: DG.sobres,
    },
    {
      id: 'finales', sec: 1, t: 'Cómo empieza una conexión', s: 'Bien, rechazada, o en silencio.',
      cap: 'Los tres primeros paquetes.',
      b: `<p>Un <b>RST</b> es una respuesta: alguien ha recibido tu SYN y te ha dicho que no. El <b>silencio</b> no dice ni eso.</p>
      <p>Algunos cortafuegos rechazan en vez de callarse, y entonces falla deprisa. Es más amable para los tuyos.</p>`,
      k: ['RST: mira el servicio.', 'Silencio: mira el camino.', 'Rápido o lento ya es una pista.'],
      rel: ['dup', 'sintomas'], les: 2, dg: DG.finales,
    },
    {
      id: 'dup', sec: 1, t: 'Repetidos y duplicados', s: 'Cómo se ve una pérdida.',
      cap: 'Me falta el 2.',
      b: `<p>TCP numera cada byte. Si llega el 3 sin haber llegado el 2, quien recibe repite <b>«sigo esperando el 2»</b>.</p>
      <p>Alguna suelta no es grave. Muchas seguidas, sí: cada una hace que TCP <b>frene</b>.</p>`,
      k: ['Dup ACK: falta uno.', 'Tres, y se repite.', 'tcp.analysis.flags.'],
      rel: ['ventana', 'mtr'], les: 8, dg: DG.dup,
    },
    {
      id: 'ventana', sec: 1, t: 'Ventana a cero', s: 'El que recibe pide parar.',
      cap: 'No es la red.',
      b: `<p>En cada ACK, cada lado dice <b>cuánto sitio</b> le queda. Si llega a cero, el otro se para y espera.</p>
      <p>Cuando lo veas, deja de mirar la red: el que recibe tiene el programa atascado.</p>`,
      k: ['Win=0: estoy lleno.', 'Es el equipo, no la red.', 'Mira su disco y su memoria.'],
      rel: ['dup', 'tiempos'], dg: DG.ventana,
    },
    {
      id: 'cifrado', sec: 1, t: 'Capturar lo cifrado', s: 'Se ve menos, y basta.',
      cap: 'Tiempos, tamaños y nombres.',
      b: `<p>Con https no lees la página. Pero sí <b>quién contesta, cuándo y cuánto</b>, que es lo que hace falta para saber si es la red.</p>
      <p>El nombre del sitio suele ir a la vista en el <b>Client Hello</b>. En algunos sitios modernos, ya ni eso.</p>`,
      k: ['El contenido, no.', 'Los tiempos, sí.', 'El error 500, en el servidor.'],
      rel: ['tiempos', 'privado'], les: 1, dg: DG.cifrado,
    },
    {
      id: 'privado', sec: 1, t: 'Lo que graba una captura', s: 'Es de otras personas.',
      cap: 'Poco, con permiso, y se borra.',
      b: `<p>En la red de la universidad, capturar lo de otros sin permiso está <b>prohibido</b>, aunque sea para arreglarla.</p>
      <p>Pide permiso, graba <b>solo lo que buscas</b> y no la compartas sin limpiarla.</p>`,
      k: ['Con permiso.', 'Lo mínimo.', 'No la subas a ningún sitio.'],
      rel: ['sitio', 'cifrado'], dg: DG.privado,
    },
    {
      id: 'ttl', sec: 2, t: 'Cómo funciona traceroute', s: 'Paquetes que caducan a propósito.',
      cap: 'TTL 1, 2, 3...',
      b: `<p>Es un truco muy bonito: usa el <b>error</b> de caducado para que cada router se presente.</p>
      <p>En Linux va por UDP, en Windows por ICMP, y con <code>-T</code> por TCP. Un cortafuegos puede dejar pasar uno y no otro.</p>`,
      k: ['Cada router resta uno.', 'A cero, avisa.', 'UDP, ICMP o TCP.'],
      rel: ['estrellas', 'vuelta'], les: 4, dg: DG.ttl,
    },
    {
      id: 'estrellas', sec: 2, t: 'Los asteriscos', s: 'Uno en medio no es nada.',
      cap: 'Callado no es caído.',
      b: `<p>Un router puede tener orden de <b>no contestar</b>, o estar ocupado. Si detrás de él hay respuesta, es que deja pasar.</p>
      <p>Solo preocupa cuando <b>desde un punto</b> son todo asteriscos.</p>`,
      k: ['En medio: normal.', 'Hasta el final: sospechoso.', 'Prueba con -T -p 443.'],
      rel: ['ttl', 'mtr'], les: 4, dg: DG.estrellas,
    },
    {
      id: 'mtr', sec: 2, t: 'mtr: pérdida salto a salto', s: 'traceroute, muchas veces.',
      cap: 'Se lee por el final.',
      b: `<p>Repite el traceroute sin parar y hace la cuenta de <b>cuánto se pierde</b> en cada salto.</p>
      <p>La trampa: un salto con mucha pérdida <b>y los de detrás a cero</b> no pierde nada. Solo contesta poco.</p>`,
      k: ['La última línea manda.', 'Pérdida que sigue: real.', 'Pérdida que no sigue: no.'],
      rel: ['estrellas', 'dup'], les: 8, dg: DG.mtr,
    },
    {
      id: 'vuelta', sec: 2, t: 'La ida y la vuelta', s: 'Pueden ir por sitios distintos.',
      cap: 'Medio camino no se ve.',
      b: `<p>Cada router elige con su tabla, y nadie obliga a que coincidan. En Internet es <b>lo normal</b>.</p>
      <p>Dentro de tu red, molesta cuando hay un <b>cortafuegos con estado</b>: necesita ver las dos mitades.</p>`,
      k: ['traceroute: solo la ida.', 'Traza desde los dos lados.', 'Ojo con los cortafuegos.'],
      rel: ['ttl', 'primer'], les: 5, dg: DG.vuelta,
    },
    {
      id: 'distancia', sec: 2, t: 'Cuánto es mucho', s: 'Tiempos normales.',
      cap: 'Conoce los tuyos.',
      b: `<p>Un número suelto no dice nada. <b>40 ms</b> es muchísimo dentro de un edificio y muy poco hasta otro continente.</p>
      <p>Mide cuando todo va bien y guárdalo. El día malo tendrás con qué comparar.</p>`,
      k: ['En el aula: menos de 1 ms.', 'Más megas no lo bajan.', 'Compara con ayer.'],
      rel: ['mtr', 'tiempos'], dg: DG.distancia,
    },
    {
      id: 'mtu', sec: 3, t: 'MTU: el tamaño máximo', s: '1500, casi siempre.',
      cap: 'El hueco por el que pasa.',
      b: `<p>Cada enlace tiene un <b>tamaño máximo</b>. Por un cable normal, 1500 bytes. Un túnel gasta parte en su cabecera, y deja menos.</p>
      <p>Con paquetes pequeños no se nota nada. Por eso es tan traicionero.</p>`,
      k: ['Cable: 1500.', 'Túnel: menos.', 'Manda el más estrecho.'],
      rel: ['pmtud', 'sumas'], les: 6, dg: DG.mtu,
    },
    {
      id: 'pmtud', sec: 3, t: '«No cabe»: el aviso', s: 'El router dice cuánto.',
      cap: 'ICMP tipo 3, código 4.',
      b: `<p>Antes, los routers <b>partían</b> los paquetes grandes. Era lento, y hoy TCP pide que no se haga.</p>
      <p>Así que el router tira el paquete y manda un aviso con el tamaño que sí cabe. Quien envía lo recuerda unos minutos.</p>`,
      k: ['No partir, y avisar.', 'Se apunta el tamaño.', 'En IPv6, obligatorio.'],
      rel: ['agujero', 'mss'], les: 6, dg: DG.pmtud,
    },
    {
      id: 'agujero', sec: 3, t: 'El agujero negro', s: 'Nadie avisa.',
      cap: 'Conecta, y se queda parada.',
      b: `<p>Si el aviso se pierde o alguien lo bloquea, quien envía <b>repite lo mismo</b> una y otra vez, y nunca cabe.</p>
      <p>Es la avería que más despista, porque todas las pruebas pequeñas salen <b>bien</b>.</p>`,
      k: ['Ping sí, página no.', 'Prueba con 1472.', 'No bloquees todo el ICMP.'],
      rel: ['mss', 'sintomas'], les: 7, dg: DG.agujero,
    },
    {
      id: 'mss', sec: 3, t: 'Ajustar el MSS', s: 'El arreglo de los túneles.',
      cap: 'Un número en el SYN.',
      b: `<p>En el saludo, cada lado dice cuánto acepta por paquete: el <b>MSS</b>. Un router puede <b>bajarlo</b> al pasar.</p>
      <p>Es lo que hacen casi todos los routers con túneles o PPPoE. No depende de que nadie avise.</p>`,
      k: ['MTU menos 40.', 'Se cambia en el SYN.', 'Solo para TCP.'],
      rel: ['agujero', 'sumas'], les: 6, dg: DG.mss,
    },
    {
      id: 'sumas', sec: 3, t: 'Lo que quita cada túnel', s: 'La cuenta de las cabeceras.',
      cap: 'Y se suman.',
      b: `<p>Cada túnel mete tu paquete <b>dentro de otro</b>, y ese sobre pesa.</p>
      <p>Si montas uno sobre otro, réstalos todos. Y si no lo tienes claro, mide con <code>ping -M do</code>.</p>`,
      k: ['WireGuard: 1420.', 'VXLAN: 1450.', 'Dentro de otro: se suman.'],
      rel: ['mtu', 'gigantes'], dg: DG.sumas,
    },
    {
      id: 'gigantes', sec: 3, t: 'Tramas gigantes', s: 'De 9000 bytes.',
      cap: 'Todos, o ninguno.',
      b: `<p>Las <b>jumbo frames</b> mueven más datos con menos trabajo. Van bien entre servidores y discos.</p>
      <p>Pero dentro de una misma red <b>no hay router que avise</b>. Un solo equipo a 1500 y lo grande desaparece.</p>`,
      k: ['9000 en todos.', 'El switch no avisa.', 'Solo en redes de discos.'],
      rel: ['mtu', 'agujero'], dg: DG.gigantes,
    },
    {
      id: 'tiempos', sec: 4, t: 'En qué se va el tiempo', s: 'Red o aplicación.',
      cap: 'La barra lo dice.',
      b: `<p>Una página lenta puede ser <b>cinco cosas</b>: el nombre, el saludo, el cifrado, la espera o la descarga.</p>
      <p>El saludo es una ida y vuelta limpia. Si es corto y la espera es larga, la red <b>ya ha cumplido</b>.</p>`,
      k: ['Saludo: la red.', 'Espera: el servidor.', 'Descarga: el ancho de banda.'],
      rel: ['distancia', 'ventana'], les: 9, dg: DG.tiempos,
    },
    {
      id: 'duplex', sec: 4, t: 'Cables que van a medias', s: 'Hay luz, y va mal.',
      cap: 'Half duplex y errores.',
      b: `<p>Es de la capa 1, y se disfraza de cualquier cosa. Con poco tráfico <b>casi funciona</b>.</p>
      <p>Suele venir de alguien que <b>fijó la velocidad</b> a mano hace años en un solo lado.</p>`,
      k: ['Los dos en automático.', 'Mira los errores.', 'Cambia el cable y compara.'],
      rel: ['dup', 'aratos'], dg: DG.duplex,
    },
    {
      id: 'aratos', sec: 4, t: 'Lo que falla a ratos', s: 'Busca con qué coincide.',
      cap: 'A cada hora en punto.',
      b: `<p>Cuando llegas, ya va. No sirve mirar: hay que <b>dejar algo grabando</b> con la hora.</p>
      <p>Con las horas en la mano, la pregunta cambia de «por qué falla» a <b>«qué más pasa a esa hora»</b>.</p>`,
      k: ['Apunta las horas.', 'Deja un ping grabando.', 'Mira las gráficas.'],
      rel: ['comparar', 'duplex'], dg: DG.aratos,
    },
    {
      id: 'sintomas', sec: 4, t: 'De síntoma a sospecha', s: 'La tabla para tener a mano.',
      cap: 'Nueve de las más comunes.',
      b: `<p>No es para saltarse las pruebas. Es para saber <b>cuál hacer primero</b>.</p>
      <p>Si la prueba dice que no era, se tacha y se sigue con la siguiente.</p>`,
      k: ['Sospecha, y prueba.', 'La más probable, antes.', 'Tachar también es avanzar.'],
      rel: ['finales', 'capas'], les: 11, dg: DG.sintomas,
    },
    {
      id: 'ordenes', sec: 4, t: 'Las herramientas', s: 'En Linux y en Windows.',
      cap: 'Para copiar.',
      b: `<p>Cambian los nombres, pero preguntan <b>lo mismo</b>. En Windows, <code>Test-NetConnection</code> prueba un puerto con <code>-Port 443</code>.</p>
      <p>Wireshark va en los dos, y abre lo que grabaste con tcpdump.</p>`,
      k: ['Cuatro bastan casi siempre.', 'mtr es pathping.', 'El .pcap vale en todos.'],
      rel: ['filtros', 'sintomas'], les: 3, dg: DG.ordenes,
    },
  ],
};
