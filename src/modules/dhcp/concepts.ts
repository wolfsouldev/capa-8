// Módulo 8 · DHCP: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, BAD, OK, WARN, ACC, ACC_D, LAYER, LINE, SHEET, ZONE } from '../../kit/diagram';

const L2 = LAYER[2],
  L3 = LAYER[3],
  L4 = LAYER[4];
/** zona de una red: rectángulo discontinuo con su nombre */
const zone = (x: number, y: number, w: number, h: number, t: 'a' | 'b' | 'c', name: string, net: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${ZONE[t][0]}" stroke="${ZONE[t][1]}" stroke-width="1.5" stroke-dasharray="6 4"/>` +
  G.t(x + 12, y + 18, name, { f: FONT.d, s: 12, w: 700, c: ZONE[t][2], a: 'start' }) +
  (net ? G.t(x + 12, y + 33, net, { f: FONT.m, s: 10.5, w: 600, c: ZONE[t][2], a: 'start' }) : '');
const pill = (x: number, y: number, t: string, c: string, w = 92, fc = '#fff') => `<rect x="${x}" y="${y - 12}" width="${w}" height="20" rx="10" fill="${c}"/>` + G.t(x + w / 2, y + 2, t, { f: FONT.m, s: 10.5, w: 700, c: fc });
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, t, { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const rt = (x: number, y: number, lab: string, c = INK) =>
  `<circle cx="${x}" cy="${y}" r="22" fill="${INK}" stroke="${c}" stroke-width="2.5"/><g fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="${x}" cy="${y}" r="10"/><path d="M${x - 6} ${y - 3}h12M${x + 3} ${y - 6}l3 3-3 3M${x + 6} ${y + 3}h-12M${x - 3} ${y}l-3 3 3 3"/></g>` +
  G.t(x, y + 38, lab, { f: FONT.d, s: 12.5, w: 700, c: INK });
/** una cabecera como cajas: [rótulo, valor, ancho, color] */
const frame = (x: number, y: number, parts: [string, string, number, string][]) => {
  let cx = x;
  return parts
    .map(([lab, val, w, st]) => {
      const s =
        `<rect x="${cx}" y="${y}" width="${w - 4}" height="46" rx="6" fill="${SHEET}" stroke="${st}" stroke-width="1.8"/>` +
        G.t(cx + (w - 4) / 2, y + 17, lab, { s: 10, w: 700, c: st }) +
        G.t(cx + (w - 4) / 2, y + 35, val, { f: FONT.m, s: 11.5, w: 600, c: INK });
      cx += w;
      return s;
    })
    .join('');
};
/** barra de la concesión: verde hasta T1, ámbar hasta T2, roja hasta el final */
const lbar = (y: number, x0 = 40, x1 = 600) => {
  const w = x1 - x0,
    a = x0 + w * 0.5,
    b = x0 + w * 0.875;
  return (
    `<rect x="${x0}" y="${y}" width="${a - x0}" height="20" rx="4" fill="#dff1e7" stroke="${OK}" stroke-width="1.5"/>` +
    `<rect x="${a}" y="${y}" width="${b - a}" height="20" fill="#fbf0d8" stroke="${WARN}" stroke-width="1.5"/>` +
    `<rect x="${b}" y="${y}" width="${x1 - b}" height="20" rx="4" fill="#f8e1e1" stroke="${BAD}" stroke-width="1.5"/>`
  );
};

const DG: Record<string, () => string> = {
  mano: () =>
    G.svg(240, 'A mano hay que escribir cuatro datos en cada equipo; con DHCP cada equipo los pide solo',
      G.title(160, 26, 'A mano') + G.title(480, 26, 'Con DHCP') +
      G.panel(20, 42, 280, 124) +
      [['IP', '192.168.10.23'], ['Máscara', '255.255.255.0'], ['Gateway', '192.168.10.1'], ['DNS', '192.168.10.5']]
        .map(([k, v], i) => code(36, 72 + i * 26, k, { s: 12, c: MUTE }) + code(124, 72 + i * 26, v, { s: 13, w: 700 }))
        .join('') +
      G.hand(160, 204, 'equipo por equipo, sin equivocarse', BAD, { s: 17 }) +
      G.dev(410, 104, 'server', 'Servidor', 'DHCP', OK) +
      [56, 104, 152].map((y) => G.w([[478, 104], [556, y]], OK, { sw: 2.2, m: true }) + G.mini(584, y, INK)).join('') +
      G.hand(480, 204, 'cada equipo los pide al encenderse', OK, { s: 17 })),
  datos: () => {
    const rows: [string, string, string][] = [
      ['yiaddr', '192.168.10.100', 'tu IP'],
      ['1  máscara', '255.255.255.0', 'cuál es tu red'],
      ['3  router', '192.168.10.1', 'tu gateway'],
      ['6  DNS', '192.168.10.5', 'quién traduce nombres'],
      ['15 dominio', 'escuela.lab', 'para los nombres cortos'],
      ['51 concesión', '8 h', 'cuánto te dura'],
      ['54 servidor', '192.168.10.5', 'quién te la dio'],
    ];
    return G.svg(262, 'El ACK lleva la IP y las opciones: máscara, router, DNS, dominio, duración y servidor',
      G.panel(20, 10, 600, 244) + pill(36, 32, 'DHCPACK', OK, 92) + G.t(140, 34, 'lo que recibe PC-A', { s: 12, c: MUTE, a: 'start' }) +
      rows.map(([k, v, d], i) => {
        const y = 66 + i * 26;
        return code(40, y, k, { s: 12, c: L3, w: 700 }) + code(196, y, v, { s: 13, w: 700 }) + G.t(382, y, d, { s: 12.5, c: SOFT, a: 'start' });
      }).join(''));
  },
  puertos: () =>
    G.svg(240, 'El DISCOVER sale de 0.0.0.0 puerto 68 hacia 255.255.255.255 puerto 67, a la MAC de broadcast',
      frame(22, 14, [['IP origen', '0.0.0.0', 108, L3], ['IP destino', '255.255.255.255', 136, L3], ['UDP origen', '68', 86, L4], ['UDP destino', '67', 86, L4], ['MAC destino', 'ff:ff:ff:ff:ff:ff', 180, L2]]) +
      G.dev(110, 140, 'pc', 'PC-A', 'sin IP aún', ACC) +
      [100, 140, 180].map((y, i) => G.w([[178, 140], [400 + i * 4, y]], WARN, { sw: 2.2, m: true }) + G.mini(426 + i * 4, y, INK)).join('') +
      G.t(470, 104, 'el servidor', { s: 12, c: OK, a: 'start', w: 700 }) + G.t(474, 144, 'otro PC: lo tira', { s: 12, c: MUTE, a: 'start' }) + G.t(478, 184, 'otro PC: lo tira', { s: 12, c: MUTE, a: 'start' }) +
      G.hand(320, 228, 'sin IP, solo puede gritar a todos', ACC_D)),
  dora: () => {
    const R: [string, string, string, boolean, string][] = [
      ['DISCOVER', '¿hay algún servidor DHCP?', '0.0.0.0 → 255.255.255.255', true, ACC],
      ['OFFER', 'te ofrezco la 192.168.10.100', 'yiaddr = 192.168.10.100', false, L2],
      ['REQUEST', 'me la quedo (de 192.168.10.5)', 'otra vez a todos', true, ACC],
      ['ACK', 'es tuya durante 8 h', 'con máscara, gateway y DNS', false, OK],
    ];
    return G.svg(316, 'El DORA: Discover del cliente, Offer del servidor, Request del cliente y Ack del servidor',
      G.dev(96, 34, 'pc', 'PC-A', 'sin IP', ACC) + G.dev(544, 34, 'server', 'Servidor', '192.168.10.5', OK) +
      `<path d="M96 62V300M544 62V300" stroke="${LINE}" stroke-width="2" stroke-dasharray="5 5"/>` +
      R.map(([t, d, sub, right, c], i) => {
        const y = 100 + i * 56;
        return G.w(right ? [[100, y], [538, y]] : [[540, y], [102, y]], c, { sw: 2.6, m: true }) +
          `<circle cx="${right ? 128 : 512}" cy="${y - 15}" r="11" fill="${c}"/>` + G.t(right ? 128 : 512, y - 11, t[0], { f: FONT.d, s: 13, w: 800, c: '#fff' }) +
          G.t(320, y - 9, `${t}: ${d}`, { f: FONT.d, s: 13, w: 700, c: INK }) + G.t(320, y + 17, sub, { f: FONT.m, s: 10.5, c: MUTE });
      }).join(''));
  },
  request: () =>
    G.svg(256, 'Dos servidores ofrecen; el Request en broadcast dice a cuál elige, y el otro libera su oferta',
      G.dev(130, 50, 'server', 'Servidor', '192.168.10.5', OK) + G.dev(510, 50, 'server', 'Otro DHCP', '192.168.10.9') +
      G.dev(320, 186, 'pc', 'PC-A', 'elige uno', ACC) +
      G.w([[290, 158], [190, 84]], ACC, { sw: 2.4, m: true }) + G.w([[350, 158], [450, 84]], ACC, { sw: 2.4, m: true }) +
      pill(250, 118, 'REQUEST, 54: .10.5', ACC, 140) +
      G.t(66, 106, 'me eligió: ACK', { s: 12.5, w: 700, c: OK, a: 'start' }) + G.t(592, 106, 'no soy yo: libero mi oferta', { s: 12, c: MUTE, a: 'end' }) +
      G.hand(320, 244, 'el Request avisa a todos de la elección', ACC_D, { s: 17 })),
  decline: () =>
    G.svg(250, 'PC-A comprueba por ARP la IP que le dieron; la impresora la tiene puesta a mano y PC-A la rechaza con DECLINE',
      zone(14, 10, 612, 160, 'a', 'Aula', '') +
      G.dev(110, 96, 'pc', 'PC-A', 'le dan .100', ACC) + G.dev(530, 96, 'printer', 'Impresora', '.100 a mano', WARN) +
      G.sw(270, 84, 100, '', 24) + G.w([[176, 96], [270, 96]], LINE, { sw: 3 }) + G.w([[370, 96], [464, 96]], LINE, { sw: 3 }) +
      G.env(320, 64, WARN, '¿quién tiene la .100?', { pf: '#8a5a0b' }) +
      G.w([[464, 120], [176, 120]], BAD, { sw: 2.2, d: true, m: true }) + G.t(320, 146, '«¡la tengo yo!»', { s: 12.5, w: 700, c: BAD }) +
      [['1', 'ACK con la .100'], ['2', 'ARP: ¿está libre?'], ['3', 'contesta la impresora'], ['4', 'DECLINE y a empezar']]
        .map(([n, t], i) => `<circle cx="${40 + i * 152}" cy="${206}" r="10" fill="${i === 3 ? BAD : INK}"/>` + G.t(40 + i * 152, 210, n, { s: 11, w: 700, c: '#fff' }) + G.t(56 + i * 152, 210, t, { s: 12, c: INK, a: 'start' }))
        .join('') +
      G.t(320, 240, 'el servidor marca la .100 como «en uso» y ofrece otra', { s: 12.5, c: SOFT })),
  concesion: () =>
    G.svg(214, 'Concesión de 8 horas: a las 4 horas renueva (T1), a las 7 hace rebind (T2) y a las 8 caduca',
      lbar(92) +
      [[40, '08:00', 'la obtiene', 'start'], [320, '12:00 (T1)', 'renueva: unicast al servidor', 'middle'], [530, '15:00 (T2)', 'rebind: broadcast', 'middle']]
        .map(([x, t, d, a]) => `<path d="M${x} 86v-10" stroke="${INK}" stroke-width="1.5"/>` + G.t(x as number, 54, t as string, { f: FONT.m, s: 11.5, w: 700, c: INK, a: a as string }) + G.t(x as number, 70, d as string, { s: 11.5, c: SOFT, a: a as string }))
        .join('') +
      `<path d="M600 112v10" stroke="${INK}" stroke-width="1.5"/>` + G.t(600, 138, '16:00', { f: FONT.m, s: 11.5, w: 700, c: INK, a: 'end' }) + G.t(600, 154, 'caduca', { s: 11.5, c: SOFT, a: 'end' }) +
      G.w([[300, 150], [60, 128]], OK, { sw: 1.8, d: true, m: true }) +
      G.hand(200, 176, 'si renueva, el reloj vuelve a empezar', OK, { s: 17 }) +
      G.t(320, 204, 'el cliente sigue usando la IP mientras renueva: no se corta nada', { s: 12, c: SOFT })),
  ambito: () => {
    const x = (n: number) => 30 + (n / 255) * 580;
    return G.svg(230, 'La red 192.168.10.0/24: el rango del DHCP de la .100 a la .199, con una IP excluida; las demás se reservan para equipos a mano',
      G.t(30, 22, 'Red 192.168.10.0/24', { f: FONT.d, s: 13.5, w: 700, c: INK, a: 'start' }) +
      `<rect x="${x(1)}" y="70" width="${x(99) - x(1)}" height="30" fill="#f1ece2" stroke="${LINE}"/>` +
      `<rect x="${x(100)}" y="70" width="${x(200) - x(100)}" height="30" fill="#dff1e7" stroke="${OK}" stroke-width="1.6"/>` +
      `<rect x="${x(180)}" y="70" width="${x(181) - x(180) + 2}" height="30" fill="${MUTE}"/>` +
      `<rect x="${x(200)}" y="70" width="${x(255) - x(200)}" height="30" fill="#f1ece2" stroke="${LINE}"/>` +
      G.t(x(140), 90, 'rango del DHCP', { s: 12.5, w: 700, c: OK }) +
      G.t((x(1) + x(99)) / 2, 90, 'a mano', { s: 12, c: MUTE }) + G.t((x(200) + x(255)) / 2, 90, 'a mano', { s: 12, c: MUTE }) +
      ([[1, '.1 router', 36], [5, '.5 servidor', 54], [250, '.250 impresora', 36]] as [number, string, number][])
        .map(([n, t, y], i) => `<path d="M${x(n)} 68V${y}" stroke="${INK}" stroke-width="1.6"/><circle cx="${x(n)}" cy="${y}" r="3.5" fill="${INK}"/>` + G.t(x(n) + (i === 2 ? -8 : 8), y + 4, t, { f: FONT.m, s: 10.5, c: INK, a: i === 2 ? 'end' : 'start' }))
        .join('') +
      G.t(x(100), 118, '.100', { f: FONT.m, s: 11, c: INK }) + G.t(x(199), 118, '.199', { f: FONT.m, s: 11, c: INK }) +
      G.t(x(180), 134, '.180 excluida', { f: FONT.m, s: 11, c: MUTE }) +
      G.hand(320, 180, 'las IP fijas, siempre fuera del rango (o excluidas)', ACC_D, { s: 17 }) +
      G.t(320, 214, 'rango: lo que reparte; exclusión: un hueco dentro del rango que no da', { s: 12, c: SOFT }));
  },
  reserva: () =>
    G.svg(214, 'Una reserva asocia la MAC de la impresora a la IP 192.168.10.250',
      G.dev(96, 80, 'printer', 'Impresora', 'pide por DHCP', ACC) +
      G.w([[164, 80], [214, 80]], ACC, { sw: 2.4, m: true }) +
      G.box(220, 46, 200, 68, ['Reserva', '00:1b:a9:2b:4d:30', '→ 192.168.10.250'], { st: OK, s: 13 }) +
      G.w([[426, 80], [474, 80]], OK, { sw: 2.4, m: true }) +
      G.dev(544, 80, 'server', 'Servidor', 'mira la MAC', OK) +
      G.hand(320, 156, 'misma MAC, misma IP, siempre', OK) +
      G.t(320, 196, 'y si cambias el gateway o el DNS en el servidor, la impresora también los recibe', { s: 12, c: SOFT })),
  ordenes: () =>
    G.svg(258, 'En Linux dhclient -v enseña el DORA; en Windows ipconfig /release, /renew y /all',
      G.panel(14, 10, 300, 238) + G.panel(326, 10, 300, 238) +
      G.t(30, 34, 'Linux', { f: FONT.d, s: 13, w: 700, c: INK, a: 'start' }) + G.t(342, 34, 'Windows', { f: FONT.d, s: 13, w: 700, c: INK, a: 'start' }) +
      [['$ sudo dhclient -v', ACC_D], ['DHCPDISCOVER on eth0', INK], ['DHCPOFFER of 192.168.10.100', INK], ['DHCPREQUEST for 192.168.10.100', INK], ['DHCPACK of 192.168.10.100', OK], ['bound to 192.168.10.100', INK], ['$ sudo dhclient -r -v', ACC_D], ['DHCPRELEASE of 192.168.10.100', INK]]
        .map(([t, c], i) => code(30, 62 + i * 23, t, { s: 10.5, c, w: c === ACC_D ? 700 : 400 })).join('') +
      [['> ipconfig /release', ACC_D], ['  (se queda sin IP)', MUTE], ['> ipconfig /renew', ACC_D], ['  Dirección IPv4: 192.168.10.101', INK], ['> ipconfig /all', ACC_D], ['  DHCP habilitado: sí', INK], ['  Servidor DHCP: 192.168.10.5', INK], ['  La concesión expira: …16:00', INK]]
        .map(([t, c], i) => code(342, 62 + i * 23, t, { s: 10.5, c, w: c === ACC_D ? 700 : 400 })).join('')),
  relay: () =>
    G.svg(270, 'El router hace de relay: recibe el broadcast del laboratorio y lo manda en unicast al servidor, con giaddr 192.168.20.1',
      code(320, 22, 'interface eth1 → ip helper-address 192.168.10.5', { s: 12, c: ACC_D, a: 'middle', w: 700 }) +
      zone(14, 40, 252, 176, 'a', 'Aula', '192.168.10.0/24') + zone(374, 40, 252, 176, 'b', 'Laboratorio', '192.168.20.0/24') +
      G.dev(124, 140, 'server', 'Servidor', '192.168.10.5', OK) + G.dev(516, 140, 'pc', 'PC-L1', 'sin IP', ACC) + rt(320, 140, 'Router') +
      G.w([[450, 140], [346, 140]], ACC, { sw: 2.6, m: true }) + G.w([[294, 140], [192, 140]], ACC, { sw: 2.6, m: true }) +
      G.t(398, 126, 'broadcast', { s: 11.5, w: 700, c: ACC_D }) + G.t(243, 126, 'unicast', { s: 11.5, w: 700, c: ACC_D }) +
      pill(250, 200, 'giaddr = 192.168.20.1', WARN, 140, INK) +
      G.hand(320, 254, 'por giaddr el servidor sabe qué ámbito usar', ACC_D, { s: 17 })),
  nak: () =>
    G.svg(262, 'El portátil llega al laboratorio con IP del aula; el servidor contesta NAK y el portátil pide una IP nueva',
      zone(14, 10, 252, 150, 'a', 'Aula', '192.168.10.0/24') + zone(374, 10, 252, 150, 'b', 'Laboratorio', '192.168.20.0/24') +
      `<g opacity=".45">${G.dev(140, 104, 'pc', 'Portátil', 'antes')}</g>` + G.dev(500, 104, 'pc', 'Portátil', '.10.100 vieja', WARN) +
      G.w([[210, 104], [430, 104]], MUTE, { sw: 2, d: true, m: true }) + G.t(320, 92, 'se lo llevan', { s: 12, c: MUTE }) +
      [['REQUEST: ¿sigo con la 192.168.10.100?', ACC], ['NAK: esa IP no es de esta red', BAD], ['DORA desde cero: 192.168.20.100', OK]]
        .map(([t, c], i) => `<circle cx="40" cy="${190 + i * 26}" r="9" fill="${c}"/>` + G.t(40, 194 + i * 26, String(i + 1), { s: 11, w: 700, c: '#fff' }) + G.t(58, 194 + i * 26, t, { s: 13, w: 600, c: INK, a: 'start' }))
        .join('')),
  apipa: () =>
    G.svg(226, 'Si nadie contesta, Windows se pone una IP 169.254.x.x (APIPA) y Linux se queda sin IP',
      G.dev(96, 70, 'pc', 'PC-B', 'Windows', WARN) +
      [0, 1, 2].map((i) => `<g opacity="${1 - i * 0.28}">${pill(176 + i * 120, 70, 'DISCOVER…', ACC, 104)}</g>`).join('') +
      G.t(560, 74, 'silencio', { f: FONT.h, s: 18, w: 600, c: MUTE }) +
      G.box(30, 112, 290, 58, ['169.254.31.9 / 16', 'APIPA: ni gateway ni Internet'], { st: BAD, s: 14 }) +
      G.box(336, 112, 274, 58, ['Linux: sin IP', 'No DHCPOFFERS received.'], { st: MUTE, s: 14, mono2: true }) +
      G.hand(320, 206, '169.254 en ipconfig = el DHCP no contesta', ACC_D, { s: 17 })),
  pirata: () =>
    G.svg(272, 'Un router WiFi de casa contesta antes que el servidor; con DHCP snooping el switch tira sus respuestas',
      zone(14, 10, 612, 206, 'a', 'Aula', '') +
      G.dev(130, 70, 'server', 'Servidor', 'tarda 20 ms', OK) + G.dev(510, 70, 'router', 'Router WiFi', 'tarda 3 ms', BAD) +
      G.sw(270, 118, 100, 'SNOOPING', 30) +
      G.w([[150, 98], [286, 118]], OK, { sw: 2.6, m: true }) + G.w([[490, 98], [356, 118]], BAD, { sw: 2.6 }) + G.bad(372, 112, 10) +
      G.w([[320, 148], [320, 168]], OK, { sw: 2.6, m: true }) + G.dev(320, 190, 'pc', 'PC-A', 'solo ve la buena', ACC) +
      G.t(262, 152, 'puerto de confianza', { s: 11.5, w: 700, c: OK, a: 'end' }) + G.t(380, 152, 'sin confianza: lo tira', { s: 11.5, w: 700, c: BAD, a: 'start' }) +
      G.hand(320, 254, 'sin snooping, gana la oferta que llega antes', ACC_D, { s: 17 })),
  caida: () =>
    G.svg(214, 'Con el servidor caído, el cliente falla en T1 y en T2, y al final de la concesión suelta la IP',
      lbar(90) +
      [[320, 'T1', 'el servidor no contesta'], [530, 'T2', 'nadie contesta']].map(([x, t, d]) => G.bad(x as number, 100, 10) + G.t(x as number, 56, t as string, { f: FONT.m, s: 12, w: 700, c: INK }) + G.t(x as number, 72, d as string, { s: 11.5, c: SOFT })).join('') +
      G.t(600, 140, '16:00: suelta la IP', { s: 12.5, w: 700, c: BAD, a: 'end' }) +
      G.t(40, 140, 'mientras tanto, sigue con su IP', { s: 12.5, w: 700, c: OK, a: 'start' }) +
      G.hand(320, 192, 'un servidor caído no se nota… hasta que caducan', ACC_D, { s: 17 })),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Qué hace el DHCP', 'El DORA', 'El servidor', 'Varias redes', 'Cuando falla'],
  items: [
    {
      id: 'para-que', sec: 0, t: 'A mano o con DHCP', s: 'Cada equipo necesita IP, máscara, gateway y DNS. El DHCP se los da solo, al encenderse.',
      cap: 'Cuatro datos por equipo: a mano o automáticos.',
      b: `<p>En los módulos 5, 6 y 7 viste que un equipo necesita <b>cuatro datos</b> para funcionar en una red IP: su <b>IP</b>, la <b>máscara</b> (para saber qué es su red), el <b>gateway</b> (para salir de ella) y el <b>DNS</b> (para traducir nombres, módulo 9).</p>
      <p>Ponerlos a mano funciona en una red pequeña, pero en un aula con 30 equipos es lento, y basta un número mal tecleado o una IP repetida para que algo falle. Y si un día cambia el gateway, hay que ir equipo por equipo.</p>
      <p>El <b>DHCP</b> (Dynamic Host Configuration Protocol) lo resuelve: un <b>servidor</b> guarda la configuración y la reparte a cada equipo que la pide. Por eso al conectar el móvil a una WiFi «tiene red» sin tocar nada.</p>`,
      k: ['IP, máscara, gateway y DNS.', 'El servidor los reparte.', 'El cliente los pide al conectarse.'],
      net: 'En casa, el servidor DHCP suele estar dentro del router WiFi. En una escuela o empresa, en un servidor o en el router principal.',
      rel: ['datos', 'dora'], les: 0, dg: DG.mano,
    },
    {
      id: 'datos', sec: 0, t: 'Lo que reparte', s: 'La IP va en el campo yiaddr; lo demás, en opciones numeradas: máscara (1), router (3), DNS (6)…',
      cap: 'Las opciones que más vas a ver.',
      b: `<p>La IP que se da al cliente va en un campo propio del mensaje: <b>yiaddr</b> («your IP address»). Todo lo demás va en <b>opciones</b>, cada una con su número:</p>
      <ul><li><b>1</b>: máscara de subred.</li><li><b>3</b>: router (el gateway).</li><li><b>6</b>: servidores DNS.</li><li><b>15</b>: nombre de dominio.</li><li><b>51</b>: duración de la concesión.</li><li><b>53</b>: tipo de mensaje (DISCOVER, OFFER…).</li><li><b>54</b>: identificador del servidor (su IP).</li></ul>
      <p>Si el servidor no manda una opción, el cliente se queda sin ese dato. Un ámbito sin opción 3 deja a los equipos sin gateway: llegan a su red, pero no salen de ella.</p>`,
      k: ['yiaddr: tu IP.', 'Opción 3: gateway; opción 6: DNS.', 'Lo que no se manda, no se tiene.'],
      err: 'Pensar que el DHCP solo da la IP. Si el gateway o el DNS del ámbito están mal, todos los equipos los recibirán mal.',
      rel: ['para-que', 'ambito'], les: 2, dg: DG.datos,
    },
    {
      id: 'puertos', sec: 0, t: 'Sin IP, hablando a todos', s: 'El cliente aún no tiene IP: manda desde 0.0.0.0 a 255.255.255.255, por UDP del puerto 68 al 67.',
      cap: 'El primer mensaje, campo a campo.',
      b: `<p>Hay un problema curioso: el cliente quiere una IP, pero para hablar por IP… necesita una IP. Y además no sabe dónde está el servidor.</p>
      <p>La solución es usar direcciones especiales:</p>
      <ul><li>IP de origen <code>0.0.0.0</code>: «aún no tengo».</li><li>IP de destino <code>255.255.255.255</code>: «para todos los de esta red».</li><li>MAC de destino <code>ff:ff:ff:ff:ff:ff</code>: broadcast, el switch lo reparte por todos los puertos (módulo 4).</li></ul>
      <p>Va sobre <b>UDP</b>: el cliente usa el puerto <b>68</b> y el servidor escucha en el <b>67</b>. Dentro del mensaje va la MAC del cliente (<b>chaddr</b>): así el servidor sabe quién pregunta.</p>`,
      k: ['Origen 0.0.0.0, destino 255.255.255.255.', 'UDP 68 → 67.', 'El servidor reconoce al cliente por su MAC.'],
      rel: ['dora', 'relay'], les: 1, dg: DG.puertos,
    },
    {
      id: 'dora', sec: 1, t: 'Los cuatro mensajes: DORA', s: 'Discover, Offer, Request y Ack: buscar, ofrecer, aceptar y confirmar.',
      cap: 'El DORA visto como una conversación.',
      b: `<ol><li><b>DISCOVER</b> (cliente → todos): «¿hay algún servidor DHCP? Soy esta MAC».</li><li><b>OFFER</b> (servidor → cliente): «te ofrezco esta IP, con esta máscara, este gateway, este DNS, durante 8 horas».</li><li><b>REQUEST</b> (cliente → todos): «me quedo con la IP que me ofreció el servidor X».</li><li><b>ACK</b> (servidor → cliente): «confirmado, es tuya».</li></ol>
      <p>Solo después del ACK el cliente configura la IP. Si en vez de ACK llega un <b>NAK</b>, empieza de nuevo.</p>`,
      k: ['D-O-R-A.', 'Discover y Request: el cliente, a todos.', 'Offer y Ack: el servidor, al cliente.'],
      err: 'Creer que basta con la oferta. Hasta el ACK, la IP no es del cliente: el servidor solo la ha apartado.',
      rel: ['request', 'puertos', 'decline'], les: 1, dg: DG.dora,
    },
    {
      id: 'request', sec: 1, t: 'Por qué el Request también es broadcast', s: 'Puede haber varias ofertas. El Request dice a todos cuál eligió el cliente, para que los demás liberen la suya.',
      cap: 'Un solo mensaje, dos noticias.',
      b: `<p>En una red puede haber más de un servidor DHCP (por ejemplo, dos para que uno cubra al otro). Si los dos contestan, al cliente le llegan <b>dos ofertas</b>, y se queda con <b>la primera que llega</b>.</p>
      <p>El REQUEST va en broadcast por dos motivos:</p>
      <ul><li>El cliente <b>aún no tiene IP</b>: hasta el ACK no puede usarla.</li><li>Así <b>todos los servidores</b> se enteran. En la opción 54 va el servidor elegido: ese contesta ACK; los demás ven que no son ellos y <b>liberan</b> la IP que habían ofrecido.</li></ul>`,
      k: ['Gana la primera oferta.', 'Opción 54: el servidor elegido.', 'Los demás liberan su oferta.'],
      rel: ['dora', 'pirata'], les: 1, dg: DG.request,
    },
    {
      id: 'decline', sec: 1, t: 'Comprobar antes de usar: DECLINE', s: 'Tras el ACK, el cliente pregunta por ARP si alguien ya usa esa IP. Si contesta alguien, la rechaza con un DECLINE.',
      cap: 'Una IP fija dentro del rango, descubierta a tiempo.',
      b: `<p>El servidor solo sabe de las IP que ha dado él. Si alguien puso a mano una IP que está dentro de su rango, el servidor puede ofrecerla sin saber que está ocupada.</p>
      <p>Por eso, antes de usar la IP, el cliente lanza un <b>ARP</b> (módulo 6): «¿quién tiene la 192.168.10.100?». Si nadie contesta, está libre. Si contesta alguien, manda un <b>DHCPDECLINE</b>: el servidor marca esa IP como ocupada («abandoned») y el cliente vuelve a empezar.</p>
      <p>Funciona, pero es un parche: la impresora seguirá chocando con quien reciba esa IP si estaba apagada cuando se comprobó. Lo correcto es <b>excluir</b> esa IP del rango.</p>`,
      k: ['ARP antes de usar la IP.', 'Si contesta alguien: DECLINE.', 'Mejor: IP fijas fuera del rango.'],
      err: 'Poner IP fijas «al azar» en una red con DHCP. Tarde o temprano el servidor dará la misma IP y habrá conflicto.',
      rel: ['ambito', 'dora'], les: 5, dg: DG.decline,
    },
    {
      id: 'concesion', sec: 2, t: 'La concesión: T1 y T2', s: 'La IP se presta por un tiempo. A la mitad (T1) se renueva con el servidor; a los 7/8 (T2), con cualquiera.',
      cap: 'Una concesión de 8 horas, de principio a fin.',
      b: `<p>El DHCP no regala la IP: la <b>presta</b> durante un tiempo, la <b>concesión</b> (lease). Así las IP de los equipos que se van (el móvil de una visita, un portátil que no vuelve) regresan al servidor.</p>
      <ul><li><b>T1 = 50 %</b>: el cliente pide renovar al servidor que se la dio, con un REQUEST <b>unicast</b> (ya tiene IP). Si le contesta ACK, la concesión vuelve a empezar.</li><li><b>T2 = 87,5 %</b>: si su servidor no ha contestado, hace <b>rebind</b>: el REQUEST en broadcast, a cualquier servidor.</li><li><b>Fin</b>: si nadie ha renovado, suelta la IP.</li></ul>
      <p>Renovar no corta nada: el cliente sigue usando su IP todo el rato. Y si el ámbito cambió (otro gateway, otro DNS), recoge los datos nuevos al renovar.</p>`,
      k: ['T1: mitad, unicast.', 'T2: 7/8, broadcast.', 'Al renovar se recogen los cambios.'],
      net: 'En redes con muchas visitas (una cafetería, un WiFi de invitados) las concesiones son cortas, de 1 o 2 horas. En un aula, de 8 horas a un día.',
      rel: ['caida', 'ordenes'], les: 4, dg: DG.concesion,
    },
    {
      id: 'ambito', sec: 2, t: 'Ámbito, rango y exclusiones', s: 'Un ámbito por red: qué IP reparte (rango), cuáles no (exclusiones) y con qué datos.',
      cap: 'Cómo se suele repartir una /24.',
      b: `<p>Un servidor DHCP tiene un <b>ámbito</b> (scope, o subnet en Linux) por cada red que atiende. Cada ámbito dice:</p>
      <ul><li>el <b>rango</b>: de qué IP a qué IP puede repartir;</li><li>las <b>exclusiones</b>: IP de dentro del rango que no dará nunca;</li><li>las <b>opciones</b>: máscara, gateway, DNS, dominio y duración.</li></ul>
      <p>Lo normal es dejar <b>fuera del rango</b> un trozo para lo que lleva IP fija: el router, los servidores, las impresoras. Si el rango se queda corto, el servidor no tiene nada que ofrecer y en su registro aparece <code>no free leases</code>.</p>`,
      k: ['Un ámbito por red.', 'Rango y exclusiones.', 'IP fijas fuera del rango.'],
      err: 'Hacer el rango de la .1 a la .254. Entonces el servidor puede ofrecer la IP del router o la del propio servidor.',
      rel: ['decline', 'reserva', 'datos'], les: 5, dg: DG.ambito,
    },
    {
      id: 'reserva', sec: 2, t: 'Reservas', s: 'Para una MAC concreta, siempre la misma IP. El equipo sigue en DHCP, pero su IP no cambia.',
      cap: 'Lo mejor de los dos mundos.',
      b: `<p>Hay equipos que conviene que tengan siempre la misma IP: impresoras, cámaras, el ordenador del profesor que comparte carpetas… Se les podría poner a mano, pero entonces hay que ir a configurarlos uno a uno.</p>
      <p>Una <b>reserva</b> le dice al servidor: «cuando pregunte esta MAC, dale esta IP». El equipo sigue pidiendo por DHCP, así que recibe también el gateway y el DNS actualizados, pero su IP es fija.</p>
      <p>Si el equipo ya tenía otra IP, al renovar el servidor le contesta <b>NAK</b> (esa no es su IP) y en el DORA siguiente le da la reservada.</p>`,
      k: ['Reserva: MAC → IP.', 'Se gestiona desde el servidor.', 'El equipo sigue en DHCP.'],
      rel: ['ambito', 'nak'], les: 6, dg: DG.reserva,
    },
    {
      id: 'ordenes', sec: 2, t: 'dhclient e ipconfig', s: 'En Linux, dhclient -v enseña el DORA. En Windows, ipconfig /release, /renew y /all.',
      cap: 'Las órdenes del día a día.',
      b: `<p>En <b>Linux</b>:</p>
      <ul><li><code>sudo dhclient -v</code>: pide IP y enseña cada mensaje.</li><li><code>sudo dhclient -r</code>: la devuelve (RELEASE).</li><li><code>ip a</code> pone <code>dynamic</code> y lo que le queda (<code>valid_lft</code>); <code>ip route</code>, <code>proto dhcp</code>.</li><li>La concesión, con sus horas de renew, rebind y expire, está en <code>/var/lib/dhcp/dhclient.leases</code>.</li></ul>
      <p>En <b>Windows</b>:</p>
      <ul><li><code>ipconfig /all</code>: si el DHCP está habilitado, qué servidor dio la IP y cuándo caduca.</li><li><code>ipconfig /release</code> y <code>ipconfig /renew</code>: soltar y pedir otra vez. Es lo primero que se prueba cuando un equipo no navega.</li></ul>`,
      k: ['dhclient -v: el DORA en directo.', 'ipconfig /all: servidor y caducidad.', '/release y /renew.'],
      rel: ['concesion', 'apipa'], les: 3, dg: DG.ordenes,
    },
    {
      id: 'relay', sec: 3, t: 'El relay DHCP', s: 'Los routers no pasan broadcast. El relay (ip helper-address) los convierte en unicast hacia el servidor y apunta la red en giaddr.',
      cap: 'Un servidor DHCP para muchas redes.',
      b: `<p>El DISCOVER es un broadcast, y los broadcast <b>no cruzan routers</b>. Si el servidor está en el aula, los equipos del laboratorio no llegan a él.</p>
      <p>Poner un servidor DHCP en cada red sería caro y difícil de mantener. Lo que se hace es configurar el router como <b>relay</b> (en Cisco, <code>ip helper-address</code> en la interfaz de esa red):</p>
      <ol><li>El router recibe el DISCOVER del laboratorio.</li><li>Lo reenvía como <b>unicast</b> al servidor, y escribe en el campo <b>giaddr</b> su propia IP en esa red: <code>192.168.20.1</code>.</li><li>El servidor ve giaddr y elige el ámbito de <code>192.168.20.0/24</code>.</li><li>Contesta al router, que se lo entrega al cliente.</li></ol>`,
      k: ['Los broadcast no cruzan routers.', 'ip helper-address: relay.', 'giaddr elige el ámbito.'],
      net: 'Es lo normal en cualquier red con VLAN: un único servidor DHCP central y el router (o switch de capa 3) haciendo de relay en cada VLAN.',
      rel: ['puertos', 'nak'], les: 7, dg: DG.relay,
    },
    {
      id: 'nak', sec: 3, t: 'NAK: esa IP no vale aquí', s: 'Si el cliente pide quedarse una IP que ya no le corresponde, el servidor le contesta NAK y el cliente empieza el DORA.',
      cap: 'Un portátil que cambia de red.',
      b: `<p>Cuando un equipo que ya tenía concesión se reconecta, no hace el DORA entero: manda directamente un <b>REQUEST</b> pidiendo su IP de antes (se ahorra dos mensajes).</p>
      <p>Si esa IP ya no le vale, el servidor contesta <b>DHCPNAK</b>. Pasa cuando:</p>
      <ul><li>el equipo está en <b>otra red</b> (un portátil que llevas del aula al laboratorio);</li><li>tiene una <b>reserva</b> con otra IP;</li><li>esa IP la tiene ya otro equipo, o se ha quitado del rango.</li></ul>
      <p>Con el NAK, el cliente suelta la IP y empieza el DORA desde cero.</p>`,
      k: ['Reconectar: REQUEST directo.', 'NAK: no, esa IP no.', 'Tras el NAK: DORA completo.'],
      rel: ['relay', 'reserva'], les: 7, dg: DG.nak,
    },
    {
      id: 'apipa', sec: 4, t: 'APIPA: 169.254.x.x', s: 'Si nadie contesta, Windows se pone una IP 169.254.x.x. Sirve para poco: ni gateway ni Internet.',
      cap: 'El síntoma más claro de un DHCP que no contesta.',
      b: `<p>Si el cliente repite el DISCOVER y nadie contesta, cada sistema hace una cosa:</p>
      <ul><li><b>Windows</b> (y macOS) se pone una IP de <b>APIPA</b>: <code>169.254.x.x/16</code>, elegida al azar. Solo sirve para hablar con otros equipos igual de perdidos, en el mismo cable: no hay gateway.</li><li><b>Linux</b> normalmente se queda <b>sin IP</b> (<code>No DHCPOFFERS received</code>).</li></ul>
      <p>Si ves una <code>169.254</code> en <code>ipconfig</code>, el problema no está en ese equipo: es que <b>el DHCP no le llega</b>. Servidor parado, cable suelto, falta el relay, ámbito agotado…</p>`,
      k: ['169.254.x.x = APIPA.', 'Significa: el DHCP no contestó.', 'No hay gateway: no sale de su red.'],
      err: 'Intentar arreglarlo cambiando la IP del equipo. Hay que buscar por qué no le llega el DHCP.',
      rel: ['caida', 'relay'], les: 0, dg: DG.apipa,
    },
    {
      id: 'pirata', sec: 4, t: 'Servidores piratas y DHCP snooping', s: 'Un DHCP que no debería estar (un router de casa) puede contestar antes que el bueno. El switch lo evita con DHCP snooping.',
      cap: 'Gana el que contesta primero… salvo que el switch lo impida.',
      b: `<p>El DHCP <b>no tiene forma de saber</b> qué servidor es el legítimo: el cliente acepta la primera oferta. Si alguien enchufa a la red un router WiFi de casa con su DHCP encendido, repartirá IP de otra red (<code>192.168.0.x</code>), con su gateway: los equipos que caigan en él se quedan sin servicio.</p>
      <p>Puede ser un despiste o un ataque: un servidor DHCP falso que da como gateway o DNS a un equipo del atacante le permite ver o desviar el tráfico.</p>
      <p>La defensa está en el switch: <b>DHCP snooping</b>. Se marcan como <b>de confianza</b> solo los puertos del servidor y del router; las respuestas de servidor DHCP (OFFER, ACK, NAK) que entran por cualquier otro puerto se tiran.</p>`,
      k: ['El cliente coge la primera oferta.', 'Un DHCP pirata deja sin red (o espía).', 'Snooping: solo puertos de confianza.'],
      net: 'Es una de las averías más típicas en aulas y oficinas: alguien conecta un router WiFi «para tener cobertura» por un puerto LAN.',
      rel: ['request', 'apipa'], les: 8, dg: DG.pirata,
    },
    {
      id: 'caida', sec: 4, t: 'Cuando el servidor se cae', s: 'Los clientes aguantan con su IP hasta que caduca la concesión. Fallan T1 y T2, y al final la sueltan.',
      cap: 'La avería que no se nota… hasta que se nota.',
      b: `<p>Si el servidor DHCP se cae, al principio <b>no pasa nada</b>: cada equipo sigue con su IP mientras le dure la concesión.</p>
      <ul><li>En <b>T1</b> intenta renovar y no le contesta nadie: sigue igual.</li><li>En <b>T2</b> pregunta a cualquier servidor (rebind): tampoco.</li><li>Al <b>final</b> de la concesión, suelta la IP. Windows se pone APIPA; Linux se queda sin IP.</li></ul>
      <p>Por eso esta avería despista: el servidor se cae el viernes por la tarde y el lunes por la mañana, al encenderse los equipos, nadie tiene red. Y los equipos que se enciendan mientras tanto no reciben IP desde el principio.</p>`,
      k: ['Con la concesión viva, todo sigue.', 'Falla T1, falla T2…', '…y al final se suelta la IP.'],
      rel: ['concesion', 'apipa'], les: 4, dg: DG.caida,
    },
  ],
};
