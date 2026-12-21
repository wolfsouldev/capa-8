// Módulo 15: agregación de enlaces. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, MUTE, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, GREY } from '../../kit/diagram';

type P = [number, number];
const PU = '#5f3a99'; // LACPDU (el mismo morado que en el laboratorio)
const FL = [ACC, OK, WARN, PU]; // colores de flujo
const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const pill = (x: number, y: number, t: string, c: string, txt = '#fff') => {
  const w = t.length * 6.9 + 18;
  return `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="11" fill="${c}"/>` + G.t(x, y + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c: txt });
};
const tagW = (x: number, y: number, t: string, c = INK, st = LINE) => {
  const w = t.length * 6.9 + 16;
  return `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="6" fill="#fff" stroke="${st}"/>` + G.t(x, y + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c });
};
const sbox = (c: P, name: string, sub = '', w = 300) =>
  `<rect x="${c[0] - w / 2}" y="${c[1] - 23}" width="${w}" height="46" rx="8" fill="${DARK}"/>` +
  G.t(c[0], c[1] + (sub ? -3 : 5), name, { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) +
  (sub ? G.t(c[0], c[1] + 13, nb(sub), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '');
const FC: Record<string, string> = { P: OK, I: WARN, s: WARN, A: BAD, '!': BAD, D: GREY };
const pm = (p: P, f: string) => `<circle cx="${p[0]}" cy="${p[1]}" r="10.5" fill="${FC[f] ?? GREY}" stroke="#fff" stroke-width="2"/>` + G.t(p[0], p[1] + 4.5, f, { f: FONT.m, s: 11.5, w: 700, c: '#fff' });
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string; h?: number; s?: number } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${o.h ?? 30}" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` + G.t(x + w / 2, y + (o.h ?? 30) / 2 + 4.5, nb(t), { f: FONT.m, s: o.s ?? 11.5, w: 700, c: o.c ?? INK });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 10.5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c ?? '#e6e1d6' })).join('');

/** dos switches, uno encima del otro, con n cables entre ellos (los cables antes que las cajas) */
interface Pair {
  x?: number;
  y1?: number;
  y2?: number;
  w?: number;
  n?: number;
  gap?: number;
  top?: [string, string?];
  bot?: [string, string?];
  col?: (string | undefined)[];
  dash?: number[];
  cut?: number[];
  thin?: number[];
  flags?: [(string | null)[], (string | null)[]];
  po?: string;
  poCol?: string;
  strands?: [number, string][];
  lab?: boolean;
}
const cx = (o: Pair, i: number) => (o.x ?? 320) + (i - ((o.n ?? 4) - 1) / 2) * (o.gap ?? 64);
const pair = (o: Pair) => {
  const n = o.n ?? 4,
    y1 = o.y1 ?? 50,
    y2 = o.y2 ?? 200,
    x = o.x ?? 320,
    gap = o.gap ?? 64;
  let s = '';
  for (let i = 0; i < n; i++) {
    const d = o.dash?.includes(i);
    s += G.w([[cx(o, i), y1 + 23], [cx(o, i), y2 - 23]], o.col?.[i] ?? (d ? GREY : INK), { sw: o.thin?.includes(i) ? 2 : 4.5, d: d ? '9 6' : undefined });
  }
  const by: Record<number, number> = {};
  for (const [i, c] of o.strands ?? []) {
    const k = (by[i] = (by[i] ?? 0) + 1) - 1;
    const tot = (o.strands ?? []).filter(([j]) => j === i).length;
    const xx = cx(o, i) + (k - (tot - 1) / 2) * 5;
    s += G.w([[xx, y1 + 34], [xx, y2 - 34]], c, { sw: 2.6, d: '7 5', m: true });
  }
  const my = (y1 + y2) / 2;
  if (o.po) {
    const rx = ((n - 1) / 2) * gap + 26;
    s += `<ellipse cx="${x}" cy="${my}" rx="${rx}" ry="17" fill="none" stroke="${o.poCol ?? ACC}" stroke-width="2.6"/>` + pill(x + rx + 30, my, o.po, o.poCol ?? ACC);
  }
  for (const i of o.cut ?? []) s += G.bad(cx(o, i), my, 11);
  if (o.lab) for (let i = 0; i < n; i++) s += G.t(cx(o, i) + 7, y1 + 40 + (o.flags ? 26 : 0), `Gi0/${i + 1}`, { f: FONT.m, s: 9.5, c: MUTE, a: 'start' });
  s += sbox([x, y1], o.top?.[0] ?? 'SW-Núcleo', o.top?.[1], o.w) + sbox([x, y2], o.bot?.[0] ?? 'SW-Lab1', o.bot?.[1], o.w);
  if (o.flags)
    for (let i = 0; i < n; i++) {
      const a = o.flags[0][i],
        b = o.flags[1][i];
      if (a) s += pm([cx(o, i), y1 + 40], a);
      if (b) s += pm([cx(o, i), y2 - 40], b);
    }
  return s;
};
const bucketRow = (x: number, y: number, map: number[], w = 44) =>
  map.map((c, i) => `<rect x="${x + i * w}" y="${y}" width="${w}" height="30" fill="${FL[c]}" stroke="#fff" stroke-width="2"/>` + G.t(x + i * w + w / 2, y + 20, String(i), { f: FONT.m, s: 12, w: 700, c: '#fff' })).join('');

const DG: Record<string, () => string> = {
  'stp-bloquea': () =>
    G.svg(262, 'Cuatro cables entre dos switches: STP deja uno en reenvío y bloquea los otros tres',
      pair({ x: 300, col: [OK], dash: [1, 2, 3], flags: [[null, null, null, null], [null, 'A', 'A', 'A']], lab: true }) +
      G.hand(560, 112, ['tres de', 'adorno'], BAD) + G.hand(82, 126, '1 Gb/s', OK) +
      G.t(320, 252, 'Para STP son bucles: deja uno y bloquea el resto. Total: 1 Gb/s.', { s: 12.5, w: 700, c: INK })),
  etherchannel: () =>
    G.svg(262, 'Los cuatro cables juntos en un canal, Po1: STP ve un solo enlace de 4 Gb/s',
      pair({ x: 290, po: 'Po1', flags: [['P', 'P', 'P', 'P'], ['P', 'P', 'P', 'P']] }) +
      G.hand(70, 130, ['4 × 1 Gb/s', '= 4 Gb/s'], ACC_D) +
      G.t(320, 252, 'STP y la tabla MAC ven un enlace, Po1. No queda nada que bloquear.', { s: 12.5, w: 700, c: INK })),
  nombres: () =>
    G.svg(236, 'Tabla con el nombre de la agregación de enlaces según el fabricante',
      [['Quién', 'Cómo lo llama', 'La interfaz'], ['IEEE', 'LAG, 802.3ad / 802.1AX', 'con LACP'], ['Cisco', 'EtherChannel', 'Port-channel1 (Po1)'], ['Linux, Proxmox', 'bond (o team)', 'bond0'], ['Juniper', 'aggregated ethernet', 'ae0'], ['Windows', 'NIC Teaming', 'un adaptador nuevo']]
        .map((r, i) => cell(40, 16 + i * 34, 150, r[0], { h: 34, fill: i ? SHEET : DARK, c: i ? INK : '#fff' }) + cell(190, 16 + i * 34, 220, r[1], { h: 34, fill: i ? SHEET : DARK, c: i ? ACC_D : '#fff' }) + cell(410, 16 + i * 34, 190, r[2], { h: 34, fill: i ? SHEET : DARK, c: i ? INK : '#fff' })).join('')),
  hash: () =>
    G.svg(268, 'De la cabecera de la trama sale un número, el hash; se queda con 3 bits, un cubo de 0 a 7, y cada cubo tiene asignado un cable',
      G.title(40, 26, 'LA TRAMA', ACC_D, 'start') +
      cell(40, 36, 92, 'MAC orig') + cell(132, 36, 92, 'MAC dest') + cell(224, 36, 92, 'IP orig', { fill: ACC_T, st: ACC }) + cell(316, 36, 92, 'IP dest', { fill: ACC_T, st: ACC }) + cell(408, 36, 92, 'puertos') +
      G.t(510, 56, 'src-dst-ip', { f: FONT.m, s: 11.5, a: 'start', w: 700, c: ACC_D }) +
      G.w([[316, 70], [316, 96]], ACC, { sw: 2.4, m: true }) +
      `<rect x="250" y="100" width="132" height="34" rx="8" fill="${WARN}"/>` + G.t(316, 122, 'IP orig XOR IP dest', { f: FONT.m, s: 11, w: 700, c: INK }) +
      G.w([[316, 136], [316, 158]], INK, { sw: 2.4, m: true }) + G.t(330, 152, 'últimos 3 bits: un cubo de 0 a 7', { s: 12, a: 'start', c: SOFT }) +
      bucketRow(144, 164, [0, 1, 2, 3, 0, 1, 2, 3]) +
      [0, 1, 2, 3].map((c) => G.chip(130 + c * 104, 222, FL[c], `Gi0/${c + 1}`)).join('') +
      G.t(320, 256, 'Cada cubo va siempre por el mismo cable. Con 4 cables, 2 cubos por cable.', { s: 12.5, w: 700, c: INK })),
  'hash-campos': () =>
    G.svg(292, 'Qué campos de la cabecera entran en cada tipo de reparto de un switch Cisco',
      ['reparto', 'MAC orig', 'MAC dest', 'IP orig', 'IP dest', 'puertos'].map((h, i) => cell(i ? 150 + (i - 1) * 92 : 40, 14, i ? 92 : 110, h, { fill: DARK, c: '#fff' })).join('') +
      ([['src-mac', [1, 0, 0, 0, 0]], ['dst-mac', [0, 1, 0, 0, 0]], ['src-dst-mac', [1, 1, 0, 0, 0]], ['src-ip', [0, 0, 1, 0, 0]], ['dst-ip', [0, 0, 0, 1, 0]], ['src-dst-ip', [0, 0, 1, 1, 0]], ['src-dst-port', [0, 0, 0, 0, 1]]] as [string, number[]][])
        .map(([n, f], r) => cell(40, 44 + r * 30, 110, n, { c: ACC_D }) + f.map((v, i) => cell(150 + i * 92, 44 + r * 30, 92, v ? 'sí' : '', { fill: v ? '#edf7f1' : SHEET, c: OK })).join('')).join('') +
      G.t(320, 282, 'Por defecto, muchos Cisco usan src-mac o src-dst-ip. Se cambia para todo el switch.', { s: 12.5, w: 700, c: INK })),
  'src-mac': () =>
    G.svg(262, 'Con reparto src-mac, las cuatro descargas del mismo servidor caen en el mismo cubo y van por un solo cable',
      pair({ x: 300, po: 'Po1', strands: [[0, FL[0]], [0, FL[1]], [0, FL[2]], [0, FL[3]]], top: ['SW-Núcleo', 'port-channel load-balance src-mac'] }) +
      tagW(90, 126, '1000 de 1600', BAD, BAD) +
      G.hand(560, 104, ['tres cables', 'sin hacer nada'], BAD) +
      G.t(320, 252, 'Todas salen de PVE: misma MAC de origen, mismo cubo, mismo cable.', { s: 12.5, w: 700, c: INK })),
  'cubos-3': () =>
    G.svg(244, 'Ocho cubos repartidos entre 4 cables salen 2 por cable; entre 3 cables salen 3, 3 y 2',
      G.title(40, 30, '4 CABLES', ACC_D, 'start') + bucketRow(150, 14, [0, 1, 2, 3, 0, 1, 2, 3]) + G.t(520, 34, '25 % cada uno', { s: 12.5, a: 'start', w: 700, c: OK }) +
      G.title(40, 92, '3 CABLES', ACC_D, 'start') + bucketRow(150, 76, [0, 1, 2, 0, 1, 2, 0, 1]) +
      G.t(520, 88, 'Gi0/1: 37,5 %', { s: 12, a: 'start', c: INK }) + G.t(520, 104, 'Gi0/2: 37,5 %', { s: 12, a: 'start', c: INK }) + G.t(520, 120, 'Gi0/3: 25 %', { s: 12, a: 'start', c: BAD, w: 700 }) +
      [[0, 3], [1, 3], [2, 2]].map(([c, k], i) => `<rect x="150" y="${146 + i * 22}" width="${k * 44}" height="16" rx="4" fill="${FL[c]}"/>` + G.t(160 + k * 44, 159 + i * 22, `${k} cubos`, { s: 11.5, a: 'start', c: SOFT })).join('') +
      G.t(320, 232, 'Por eso los canales se hacen de 2, 4 u 8 cables: el reparto sale parejo.', { s: 12.5, w: 700, c: INK })),
  'un-flujo': () =>
    G.svg(268, 'Una sola conexión va por un cable y no pasa de 1 Gb/s; cuatro conexiones con reparto por puertos usan los cuatro',
      pair({ x: 160, w: 260, gap: 52, po: '', strands: [[1, FL[0]]], top: ['PVE (copia)', 'iperf3 -c pbs'], bot: ['PBS'] }) +
      pair({ x: 480, w: 260, gap: 52, strands: [[0, FL[0]], [1, FL[1]], [2, FL[2]], [3, FL[3]]], top: ['PVE (copia)', 'iperf3 -c pbs -P 4'], bot: ['PBS'] }) +
      tagW(160, 230, '1 conexión: 1 Gb/s', BAD, BAD) + tagW(480, 230, '4 conexiones: 4 Gb/s', OK, OK) +
      G.t(320, 260, 'Con un hash que mire los puertos (src-dst-port, layer3+4).', { s: 12.5, w: 700, c: INK })),
  'modo-on': () =>
    G.svg(262, 'Dos switches con channel-group 1 mode on: no se mandan nada, cada uno da por hecho que el otro también es canal',
      pair({ x: 220, w: 280, po: 'Po1', top: ['SW-Núcleo', 'channel-group 1 mode on'], bot: ['SW-Lab1', 'channel-group 1 mode on'] }) +
      G.hand(520, 104, ['no se preguntan', 'nada'], ACC_D) + G.hand(520, 160, ['si el otro no está', 'igual: bucle'], BAD) +
      G.t(320, 252, 'on: estático, sin protocolo. Funciona si los dos lados están bien.', { s: 12.5, w: 700, c: INK })),
  lacp: () =>
    G.svg(272, 'Por cada cable, los dos switches se mandan LACPDU con su identificador, su clave y el estado del puerto',
      pair({ x: 150, w: 240, gap: 46, top: ['SW-Núcleo'], bot: ['SW-Lab1'] }) +
      [0, 1, 2, 3].map((i) => G.env(150 + (i - 1.5) * 46, 112 + (i % 2) * 30, PU)).join('') +
      G.panel(310, 16, 310, 214) + G.title(466, 40, 'UNA LACPDU', PU) +
      [['Actor', 'quién la manda'], ['  sistema', '000c.8512.7f00'], ['  clave', '1 (el channel-group)'], ['  puerto', 'Gi0/1'], ['  estado', 'activo, rápido, agregado'], ['Partner', 'lo que sé del otro lado'], ['  sistema', '0019.aa31.0200']]
        .map(([a, b], i) => G.t(326, 66 + i * 23, nb(a), { s: 12, a: 'start', w: i === 0 || i === 5 ? 700 : 400, c: INK }) + code(420, 66 + i * 23, b, { s: 11, c: i === 0 || i === 5 ? MUTE : ACC_D })).join('') +
      G.t(320, 260, 'Solo entran en el canal los cables donde los dos lados se confirman.', { s: 12.5, w: 700, c: INK })),
  'active-passive': () =>
    G.svg(252, 'Tabla de combinaciones de modos: active con active o passive forman canal; passive con passive no; on solo con on',
      cell(40, 14, 140, 'un lado / otro', { fill: DARK, c: '#fff' }) + ['active', 'passive', 'on'].map((h, i) => cell(180 + i * 140, 14, 140, h, { fill: DARK, c: '#fff' })).join('') +
      ([['active', [['canal LACP', 1], ['canal LACP', 1], ['I (suelto)', 0]]], ['passive', [['canal LACP', 1], ['nada: esperan', 0], ['I (suelto)', 0]]], ['on', [['err-disabled', 0], ['err-disabled', 0], ['canal sin LACP', 2]]]] as [string, [string, number][]][])
        .map(([r, cs], j) => cell(40, 44 + j * 40, 140, r, { h: 40, fill: ACC_T, c: ACC_D }) + cs.map(([t, k], i) => cell(180 + i * 140, 44 + j * 40, 140, t, { h: 40, fill: k === 1 ? '#edf7f1' : k === 2 ? '#fbf2e4' : '#fbeaea', c: k === 1 ? OK : k === 2 ? '#8a5a0b' : BAD })).join('')).join('') +
      G.t(320, 192, 'active pregunta; passive solo contesta; on no habla.', { s: 12.5, c: SOFT }) +
      G.t(320, 226, 'La regla práctica: active en los dos lados.', { s: 13, w: 700, c: INK })),
  guard: () =>
    G.svg(282, 'El núcleo tiene un canal en mode on y SW-Lab1 cuatro puertos sueltos: un broadcast vuelve por otro cable; el guard apaga el canal',
      pair({ x: 220, w: 280, po: 'Po1 on', poCol: BAD, flags: [['!', '!', '!', '!'], [null, null, null, null]], top: ['SW-Núcleo', 'channel-group 1 mode on'], bot: ['SW-Lab1', 'sin canal: 4 puertos sueltos'] }) +
      G.env(124, 104, WARN) + G.w([[124, 118], [124, 150]], WARN, { sw: 2, m: true }) + G.env(188, 150, WARN) + G.w([[188, 136], [188, 104]], WARN, { sw: 2, m: true }) +
      G.hand(530, 96, ['baja por uno,', 'vuelve por otro'], BAD) +
      darkCode(30, 228, 580, [['%PM-4-ERR_DISABLE: channel-misconfig (STP) error detected on Gi0/1', '#f2a541']])),
  miembros: () =>
    G.svg(262, 'Un canal de cuatro cables: uno de 100 Mb/s y otro con otra VLAN quedan suspendidos; trabajan dos',
      pair({ x: 260, thin: [2], dash: [], flags: [['P', 'P', 's', 's'], ['P', 'P', 's', 's']], po: 'Po1' }) +
      tagW(536, 112, 'Gi0/3: 100 Mb/s', BAD, BAD) + tagW(536, 150, 'Gi0/4: VLAN 20', BAD, BAD) +
      G.hand(64, 120, ['trabajan', 'dos'], OK) +
      G.t(320, 252, 'Misma velocidad, misma VLAN, mismo vecino. El distinto queda suspendido (s).', { s: 12.5, w: 700, c: INK })),
  summary: () =>
    G.svg(268, 'Salida de show etherchannel summary con las letras de estado de cada cable',
      darkCode(20, 14, 600, [
        ['SW-Nucleo# show etherchannel summary', '#9fb6ea'],
        ['Flags:  D - down        P - bundled in port-channel'],
        ['        I - stand-alone s - suspended'],
        ['        S - Layer2      U - in use'],
        [''],
        ['Group  Port-channel  Protocol    Ports'],
        ['------+-------------+-----------+--------------------------------'],
        ['1      Po1(SU)       LACP        Gi0/1(P) Gi0/2(P) Gi0/3(s) Gi0/4(D)', '#a9e0c2'],
      ], 11) +
      G.t(30, 196, 'P: dentro del canal. I: suelto (el otro no contesta). s: suspendido (no encaja). D: sin enlace.', { s: 12.5, a: 'start', c: INK }) +
      G.t(30, 222, 'Po1(SU): capa 2 y en uso. Po1(SD): existe, pero está caído.', { s: 12.5, a: 'start', w: 700, c: INK })),
  corte: () =>
    G.svg(262, 'Se corta un cable del canal: se apaga la luz, el switch lo saca al momento y reparte sus cubos entre los otros tres',
      pair({ x: 290, po: 'Po1', cut: [1], dash: [1], flags: [['P', 'D', 'P', 'P'], ['P', 'D', 'P', 'P']] }) +
      G.hand(72, 112, ['sin luz:', 'al instante'], BAD) + G.hand(570, 112, ['Po1 sigue', 'arriba'], OK) +
      G.t(320, 252, 'Sus cubos pasan a los otros cables. STP ni se entera: Po1 no cayó.', { s: 12.5, w: 700, c: INK })),
  silenciosa: () =>
    G.svg(272, 'Un cable con la luz encendida pero que no pasa tráfico: los paquetes que el hash manda por él se pierden hasta que LACP lo saca',
      pair({ x: 250, po: 'Po1', col: [undefined, WARN], strands: [[1, BAD]], flags: [['P', 'P', 'P', 'P'], ['P', 'P', 'P', 'P']] }) +
      G.bad(250 - 0.5 * 64 + 20, 125, 9) + G.hand(66, 120, ['se', 'pierden'], BAD) +
      G.panel(470, 30, 156, 170) + G.title(548, 54, '¿CUÁNDO LO SACA?', INK) +
      [['mode on', 'nunca', BAD], ['LACP normal', '90 s', WARN], ['LACP fast', '3 s', OK]].map(([a, b, c], i) => G.t(486, 88 + i * 36, a, { s: 12, a: 'start', c: SOFT }) + G.t(612, 88 + i * 36, b, { s: 13, a: 'end', w: 700, c })).join('') +
      G.t(320, 260, 'La luz sigue encendida: solo lo nota quien espera LACPDU por ese cable.', { s: 12.5, w: 700, c: INK })),
  'rate-fast': () =>
    G.svg(236, 'Línea de tiempo: con rate normal llega una LACPDU cada 30 s y se espera a perder 3, 90 s; con fast, una por segundo, 3 s',
      G.title(40, 30, 'NORMAL', INK, 'start') + G.w([[140, 50], [600, 50]], GREY, { sw: 2 }) +
      [0, 1, 2, 3].map((i) => G.env(140 + i * 140, 50, i ? GREY : PU)).join('') + G.t(140, 82, 'última', { s: 11.5, c: MUTE }) + G.t(560, 82, '90 s: fuera', { s: 12, w: 700, c: BAD }) +
      G.title(40, 122, 'FAST', INK, 'start') + G.w([[140, 142], [600, 142]], GREY, { sw: 2 }) +
      [0, 1, 2, 3].map((i) => G.env(140 + i * 32, 142, i ? GREY : PU)).join('') + G.t(236, 174, '3 s: fuera', { s: 12, w: 700, c: OK }) +
      G.t(320, 220, 'lacp rate fast pide al vecino una LACPDU por segundo. Se pone en los dos lados.', { s: 12.5, w: 700, c: INK })),
  'bond-modos': () =>
    G.svg(272, 'Cuatro modos de bond de Linux y lo que necesita cada uno en el switch',
      ([['active-backup', 'una manda, la otra espera', 'nada', [1, 0]], ['balance-rr', 'un paquete por turno', 'canal on', [1, 1]], ['balance-xor', 'reparto por hash', 'canal on', [1, 1]], ['802.3ad', 'LACP con el switch', 'canal LACP', [1, 1]]] as [string, string, string, number[]][])
        .map(([m, d, sw, act], i) => {
          const x = 24 + i * 152;
          return G.panel(x, 14, 144, 214) + code(x + 72, 40, m, { s: 12, a: 'middle', w: 700, c: ACC_D }) +
            `<rect x="${x + 40}" y="56" width="64" height="44" rx="6" fill="none" stroke="${INK}" stroke-width="2"/>` + G.t(x + 72, 83, 'bond0', { f: FONT.m, s: 11, c: INK }) +
            act.map((a, k) => G.w([[x + 56 + k * 32, 100], [x + 56 + k * 32, 148]], a ? ACC : GREY, { sw: 3.5, d: a ? undefined : '6 5' })).join('') +
            `<rect x="${x + 22}" y="148" width="100" height="22" rx="5" fill="${DARK}"/>` +
            G.t(x + 72, 192, d, { s: 11, c: SOFT }) + G.t(x + 72, 214, `switch: ${sw}`, { s: 11.5, w: 700, c: INK });
        }).join('') +
      G.t(320, 258, 'El modo del bond tiene que casar con lo que hay en el switch.', { s: 12.5, w: 700, c: INK })),
  'xmit-hash': () =>
    G.svg(268, 'Las tres políticas de reparto de un bond de Linux y un ejemplo de configuración de Proxmox',
      ['xmit_hash_policy', 'usa'].map((h, i) => cell(i ? 196 : 24, 14, i ? 140 : 172, h, { fill: DARK, c: '#fff' })).join('') +
      [['layer2', 'MAC'], ['layer2+3', 'MAC e IP'], ['layer3+4', 'IP y puertos']].map(([a, b], r) => cell(24, 44 + r * 30, 172, a, { c: ACC_D }) + cell(196, 44 + r * 30, 140, b)).join('') +
      G.t(180, 160, 'layer3+4: varias conexiones', { s: 12, c: SOFT }) + G.t(180, 178, 'entre las mismas IP se reparten', { s: 12, c: SOFT }) +
      darkCode(352, 14, 270, [['auto bond0', '#9fb6ea'], ['iface bond0 inet manual'], ['  bond-slaves eno1 eno2'], ['  bond-miimon 100'], ['  bond-mode 802.3ad', '#a9e0c2'], ['  bond-xmit-hash-policy layer3+4', '#a9e0c2'], ['  bond-lacp-rate fast']], 10.5) +
      G.t(320, 252, 'Es el reparto de lo que sale del servidor; el switch reparte lo que entra.', { s: 12.5, w: 700, c: INK })),
  mlag: () =>
    G.svg(272, 'Un canal normal va a un solo switch; para repartirlo entre dos hace falta que se presenten como uno (stack, MLAG o vPC)',
      sbox([110, 50], 'SW-A', '', 150) + sbox([270, 50], 'SW-B', '', 150) +
      G.w([[110, 73], [170, 170]], INK, { sw: 4 }) + G.w([[270, 73], [210, 170]], INK, { sw: 4 }) +
      `<rect x="130" y="170" width="120" height="46" rx="8" fill="${SHEET}" stroke="${LINE}" stroke-width="1.5"/>` + G.t(190, 198, 'PVE (bond)', { f: FONT.d, s: 13, w: 700, c: INK }) +
      G.bad(190, 112, 12) + G.t(190, 246, 'dos switches sueltos: no hay canal', { s: 12, w: 700, c: BAD }) +
      `<rect x="370" y="22" width="250" height="56" rx="10" fill="none" stroke="${OK}" stroke-width="2.4" stroke-dasharray="7 5"/>` +
      sbox([430, 50], 'SW-A', '', 100) + sbox([560, 50], 'SW-B', '', 100) + G.t(495, 96, 'stack, MLAG o vPC', { s: 12, w: 700, c: OK }) +
      G.w([[440, 104], [480, 170]], INK, { sw: 4 }) + G.w([[550, 104], [510, 170]], INK, { sw: 4 }) +
      `<rect x="435" y="170" width="120" height="46" rx="8" fill="${SHEET}" stroke="${LINE}" stroke-width="1.5"/>` + G.t(495, 198, 'PVE (bond)', { f: FONT.d, s: 13, w: 700, c: INK }) +
      G.ok(495, 134, 12) + G.t(495, 246, 'se presentan como uno: canal y sin punto único', { s: 12, w: 700, c: OK })),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Por qué agregar', 'El reparto', 'Negociar con LACP', 'Cuando algo falla', 'Servidores y Linux'],
  items: [
    {
      id: 'stp-bloquea', sec: 0, t: 'Más cables no es más velocidad', s: 'Con varios cables entre dos switches, STP bloquea todos menos uno.',
      cap: 'Cuatro cables: uno trabaja, tres de reserva.',
      b: `<p>Si 1 Gb/s entre dos switches se queda corto, la primera idea es poner más cables. Pero en el módulo 14 viste que dos caminos entre los mismos switches forman un <b>bucle</b>, y Spanning Tree lo rompe bloqueando puertos.</p>
      <p>Con cuatro cables, STP deja <b>uno</b> en reenvío y bloquea los otros tres. Son buena reserva (si se corta el bueno, otro toma el relevo), pero la capacidad sigue siendo la de <b>un</b> cable.</p>`,
      k: ['Varios cables = bucles.', 'STP deja uno.', 'La capacidad no suma.'],
      rel: ['etherchannel'], les: 0, dg: DG['stp-bloquea'],
    },
    {
      id: 'etherchannel', sec: 0, t: 'Un canal: varios cables, un enlace', s: 'Agregar varios puertos en uno lógico, Po1, que STP y la tabla MAC ven como un solo enlace.',
      cap: 'Los cuatro cables dentro de Po1.',
      b: `<p>La agregación de enlaces junta varios puertos físicos en una <b>interfaz lógica</b>. En Cisco se llama <b>EtherChannel</b> y la interfaz es <code>Port-channel1</code> (Po1).</p>
      <p>Para todo lo que está por encima (STP, la tabla MAC, las VLAN del troncal) solo existe Po1: un enlace de 4 Gb/s sin bucles. Además da <b>redundancia</b>: si un cable se corta, el canal sigue con los demás.</p>
      <p>La configuración de VLAN y troncal se hace en Po1 y se copia a los miembros; los miembros tienen que ser <b>idénticos</b>.</p>`,
      k: ['Varios puertos, una interfaz.', 'STP ve un enlace.', 'Suma capacidad y da redundancia.'],
      net: 'Entre el núcleo y cada edificio, dos o cuatro fibras en un canal es lo normal.',
      rel: ['stp-bloquea', 'nombres', 'hash'], les: 1, dg: DG.etherchannel,
    },
    {
      id: 'nombres', sec: 0, t: 'Muchos nombres, la misma idea', s: 'LAG, EtherChannel, port-channel, bond, team, ae0: todo es agregar enlaces.',
      cap: 'Cada fabricante lo llama a su manera.',
      b: `<p>El estándar es IEEE <b>802.3ad</b> (hoy movido a <b>802.1AX</b>) y lo llama <b>LAG</b> (Link Aggregation Group). Su protocolo de negociación es <b>LACP</b>.</p>
      <p>Cisco lo llama EtherChannel; Linux, <b>bond</b>; Juniper, aggregated ethernet; Windows, NIC Teaming. Si en un documento lees cualquiera de esos nombres, es lo mismo: varios cables trabajando como uno.</p>`,
      k: ['Estándar: 802.3ad / 802.1AX.', 'Cisco: EtherChannel, Po1.', 'Linux: bond0.'],
      rel: ['etherchannel', 'bond-modos'], dg: DG.nombres,
    },
    {
      id: 'hash', sec: 1, t: 'El hash: a cada trama, su cable', s: 'El switch calcula un número con la cabecera y lo convierte en un cubo de 0 a 7; cada cubo va por un cable.',
      cap: 'De la cabecera sale un cubo, y del cubo, un cable.',
      b: `<p>Un canal <b>no reparte paquete a paquete</b>: los paquetes de una conexión llegarían desordenados. En su lugar, para cada trama el switch mezcla algunos campos de la cabecera (por ejemplo, IP de origen XOR IP de destino) y se queda con los últimos 3 bits: un número del <b>0 al 7</b>, el <b>cubo</b>.</p>
      <p>Cada cubo está asignado a un cable. Como una misma conexión siempre da el mismo cubo, sus paquetes van siempre por el mismo cable y llegan <b>en orden</b>.</p>
      <p>Se puede preguntar al switch: <code>test etherchannel load-balance interface port-channel 1 ip A B</code>.</p>`,
      k: ['Hash de la cabecera.', '8 cubos, repartidos entre los cables.', 'Mismo flujo, mismo cable: en orden.'],
      rel: ['hash-campos', 'cubos-3', 'un-flujo'], les: 2, dg: DG.hash,
    },
    {
      id: 'hash-campos', sec: 1, t: 'Qué mira el reparto', s: 'port-channel load-balance elige qué campos entran en el hash: MAC, IP o puertos.',
      cap: 'Siete repartos, siete combinaciones de campos.',
      b: `<p>Con <code>port-channel load-balance</code> eliges qué datos entran en el hash, para todo el switch. Cuantos más campos distintos tenga el tráfico en lo que miras, mejor se reparte.</p>
      <p>Lo importante: el reparto lo hace el switch para lo que <b>sale</b> de él. En un canal, cada extremo decide con su propio reparto, y pueden ser distintos.</p>`,
      k: ['Se elige por switch.', 'Decide quien manda.', 'Más campos distintos, mejor reparto.'],
      err: 'Cambiarlo en un switch y esperar que afecte al tráfico que llega de otro: cada lado reparte lo suyo.',
      rel: ['hash', 'src-mac'], les: 2, dg: DG['hash-campos'],
    },
    {
      id: 'src-mac', sec: 1, t: 'La trampa de src-mac', s: 'Si todo el tráfico sale del mismo equipo, un reparto por origen lo mete todo por un cable.',
      cap: 'Un servidor, un origen, un cable.',
      b: `<p>Un servidor que manda a muchos PC: todas las tramas tienen la <b>misma MAC de origen</b> y la misma IP de origen. Con <code>src-mac</code> o <code>src-ip</code>, todas dan el mismo cubo y van por <b>un solo cable</b>, aunque el canal tenga cuatro.</p>
      <p>La solución es meter el destino en el hash: <code>src-dst-ip</code> o <code>src-dst-mac</code>. Cada PC distinto cae en un cubo distinto.</p>`,
      k: ['Un origen = un cubo.', 'Mete el destino en el hash.', 'src-dst-ip es una buena opción.'],
      rel: ['hash-campos', 'un-flujo'], les: 2, dg: DG['src-mac'],
    },
    {
      id: 'cubos-3', sec: 1, t: 'Canales de 2, 4 u 8', s: 'Con 8 cubos, 3 cables reciben 3, 3 y 2: el reparto queda cojo.',
      cap: 'Con 3 cables, uno recibe menos.',
      b: `<p>Los cubos son 8 y no se pueden partir. Con 2, 4 u 8 cables cada uno recibe lo mismo. Con <b>3</b>, dos cables se llevan 3 cubos y uno 2; con 5, 6 o 7 pasa algo parecido.</p>
      <p>Por eso se recomiendan canales de 2, 4 u 8 miembros. Y por eso, cuando un cable de un canal de 4 se corta, el reparto queda un poco desigual hasta que vuelve.</p>`,
      k: ['8 cubos enteros.', '3 cables: 3, 3 y 2.', 'Mejor 2, 4 u 8.'],
      rel: ['hash', 'corte'], les: 6, dg: DG['cubos-3'],
    },
    {
      id: 'un-flujo', sec: 1, t: 'Un flujo no pasa de un cable', s: 'Una sola conexión va siempre por el mismo cable: un canal de 4 Gb/s no copia un fichero a 4 Gb/s.',
      cap: 'Una conexión, un cable. Cuatro, cuatro.',
      b: `<p>El canal suma capacidad para <b>muchos flujos</b>, no velocidad para uno. Una copia por una sola conexión TCP da siempre el mismo hash: 1 Gb/s como mucho.</p>
      <p>Para ir más rápido hacen falta <b>varias conexiones</b> (<code>iperf3 -P 4</code>, copias en paralelo) y un reparto que las distinga: entre las mismas IP solo cambian los <b>puertos</b>, así que hay que usar <code>src-dst-port</code> en el switch y <code>layer3+4</code> en Linux.</p>`,
      k: ['Un flujo, un cable.', 'Varias conexiones en paralelo.', 'Hash con puertos.'],
      err: 'Medir un canal con una sola conexión y pensar que está roto porque da 1 Gb/s.',
      rel: ['hash', 'xmit-hash'], les: 9, dg: DG['un-flujo'],
    },
    {
      id: 'modo-on', sec: 2, t: 'mode on: estático', s: 'channel-group N mode on agrega los puertos sin preguntar nada al otro lado.',
      cap: 'Los dos en on, sin protocolo.',
      b: `<p>El modo <b>on</b> es la forma más simple: «estos puertos son un canal», sin protocolo. Funciona si el otro lado está exactamente igual.</p>
      <p>El problema es que nadie comprueba nada: si el otro lado no tiene canal, o un cable va a otro switch, o un cable falla en silencio, el switch no se entera. Por eso se configura con los puertos <b>apagados</b> y, si se puede, se usa LACP.</p>`,
      k: ['Sin protocolo.', 'No comprueba al vecino.', 'Apaga, configura los dos, enciende.'],
      rel: ['lacp', 'guard'], les: 1, dg: DG['modo-on'],
    },
    {
      id: 'lacp', sec: 2, t: 'LACP y las LACPDU', s: 'Los dos lados se mandan LACPDU por cada cable y solo agregan los que se confirman.',
      cap: 'Una LACPDU por cable, de cada lado.',
      b: `<p><b>LACP</b> (Link Aggregation Control Protocol) es el protocolo del estándar. Cada puerto manda <b>LACPDU</b> con quién es (sistema y prioridad), a qué grupo quiere pertenecer (la clave) y en qué estado está.</p>
      <p>Un cable solo entra en el canal si los dos extremos se ven y coinciden: mismo vecino, misma clave. Si un cable va a otro switch, o el otro lado no tiene canal, se queda fuera.</p>
      <p>Y las LACPDU siguen llegando mientras el canal vive: si dejan de llegar por un cable, se saca.</p>`,
      k: ['LACPDU por cada cable.', 'Agrega lo que se confirma.', 'Vigila mientras dura.'],
      net: 'Proxmox, los NAS y casi todos los switches gestionables hablan LACP.',
      rel: ['active-passive', 'rate-fast', 'summary'], les: 3, dg: DG.lacp,
    },
    {
      id: 'active-passive', sec: 2, t: 'active, passive y on', s: 'active pregunta, passive solo contesta; on no habla LACP.',
      cap: 'Qué sale de cada combinación.',
      b: `<p>En <b>active</b> el puerto manda LACPDU por su cuenta. En <b>passive</b> solo contesta si le llega una. Por eso dos passive no forman nada: los dos esperan.</p>
      <p>Un lado en LACP frente a uno en on tampoco: el LACP no recibe respuesta y deja los cables sueltos (I), mientras el on se cree canal. Ese desajuste es el que vigila el guard.</p>
      <p>Regla práctica: <b>active en los dos lados</b>.</p>`,
      k: ['active pregunta.', 'passive contesta.', 'passive con passive: nada.'],
      rel: ['lacp', 'guard'], les: 3, dg: DG['active-passive'],
    },
    {
      id: 'guard', sec: 2, t: 'El guard de EtherChannel', s: 'Si un canal on tiene enfrente puertos sueltos, hay bucle; el switch lo detecta y apaga el canal.',
      cap: 'Baja por un cable y vuelve por otro.',
      b: `<p>Un lado en <b>on</b> y el otro sin canal: el lado on manda un broadcast por un miembro, el otro switch lo reenvía por sus otros puertos… que vuelven al canal. Es un <b>bucle</b>, y STP no lo ve porque de un lado hay un enlace y del otro cuatro.</p>
      <p>Los Cisco lo detectan (<code>spanning-tree etherchannel guard misconfig</code>, activado por defecto) y ponen los puertos del canal en <b>err-disabled</b>. No vuelven solos: hay que arreglar el otro lado y hacer <code>shutdown</code> y <code>no shutdown</code>.</p>`,
      k: ['on frente a sueltos: bucle.', 'El guard apaga el canal.', 'Arregla y shutdown / no shutdown.'],
      err: 'Configurar mode on en un switch, irse, y dejar el otro para mañana.',
      rel: ['modo-on', 'active-passive'], les: 4, dg: DG.guard,
    },
    {
      id: 'miembros', sec: 2, t: 'Miembros idénticos', s: 'Misma velocidad, misma VLAN o troncal, mismo vecino; el que no encaja queda suspendido.',
      cap: 'Dos cables no encajan y quedan fuera.',
      b: `<p>Todos los miembros de un canal tienen que ser <b>iguales</b>: velocidad y dúplex, VLAN de acceso (o troncal con las mismas VLAN permitidas), y el otro extremo en el mismo equipo y el mismo grupo.</p>
      <p>El que no encaja queda <b>suspendido</b> (<code>s</code>) y no se usa; el canal sigue con los demás. Por eso los miembros se configuran juntos, con <code>interface range</code>.</p>`,
      k: ['Velocidad igual.', 'VLAN o troncal igual.', 'Mismo vecino.'],
      rel: ['summary', 'etherchannel'], les: 5, dg: DG.miembros,
    },
    {
      id: 'summary', sec: 2, t: 'show etherchannel summary', s: 'La orden que lo resume todo: cada canal y una letra por cable.',
      cap: 'P, I, s, D: el estado de cada cable.',
      b: `<p>Es la primera orden que se escribe cuando un canal da guerra. Cada canal sale con su estado (<code>SU</code> en uso, <code>SD</code> caído), su protocolo y una letra por miembro.</p>
      <p>Si algo no está en <b>P</b>, la letra dice por dónde mirar: <b>I</b>, el otro lado no habla LACP; <b>s</b>, el cable no encaja o no le llegan LACPDU; <b>D</b>, no hay enlace. Para ver quién contesta: <code>show lacp neighbor</code>.</p>`,
      k: ['Po1(SU): funciona.', 'P dentro; I, s, D fuera.', 'Luego show lacp neighbor.'],
      rel: ['miembros', 'lacp'], les: 1, dg: DG.summary,
    },
    {
      id: 'corte', sec: 3, t: 'Se corta un cable', s: 'Sin luz, el switch saca el cable al momento y reparte sus cubos entre los demás.',
      cap: 'Un cable menos; Po1 sigue arriba.',
      b: `<p>Si un cable se corta o un transceptor se apaga, los dos switches pierden la luz y lo notan <b>al instante</b>. Sacan ese miembro y reparten sus cubos entre los que quedan.</p>
      <p>Para STP no ha pasado nada: Po1 sigue arriba. No hay reconvergencia, y como mucho se pierde algún paquete que iba por ese cable en ese momento.</p>`,
      k: ['Sin luz: se nota al momento.', 'Los cubos se reparten.', 'STP no cambia.'],
      rel: ['cubos-3', 'silenciosa'], les: 6, dg: DG.corte,
    },
    {
      id: 'silenciosa', sec: 3, t: 'La avería silenciosa', s: 'La luz sigue encendida pero el cable no pasa nada; solo LACP lo descubre.',
      cap: 'Hay luz, y aun así se pierde.',
      b: `<p>Una fibra que solo transmite en un sentido, un transceptor estropeado, un conversor de medios colgado: la luz sigue encendida y el switch cree que el cable está bien. Los paquetes que el hash manda por ahí <b>desaparecen</b>.</p>
      <p>En <b>mode on</b>, nadie se entera nunca: una parte de los usuarios tiene red y otra no. Con <b>LACP</b>, si un miembro deja de recibir LACPDU durante 3 intervalos, se saca: 90 s con el ritmo normal, 3 s con <code>lacp rate fast</code>.</p>`,
      k: ['Hay luz, pero no pasa.', 'on: nunca se entera.', 'LACP: 90 s, o 3 s con fast.'],
      err: 'Pensar que «si unos usuarios tienen red y otros no» no puede ser el canal.',
      rel: ['rate-fast', 'modo-on'], les: 7, dg: DG.silenciosa,
    },
    {
      id: 'rate-fast', sec: 3, t: 'lacp rate fast', s: 'Pide al vecino una LACPDU por segundo en vez de cada 30: una avería se detecta en 3 s.',
      cap: '30 s frente a 1 s entre LACPDU.',
      b: `<p>Por defecto, cada lado pide LACPDU cada <b>30 s</b> y da por muerto al vecino tras 3 sin noticias: <b>90 s</b>. Con <code>lacp rate fast</code> pide una cada <b>segundo</b>: 3 s.</p>
      <p>Cada lado pide su ritmo, así que se pone en <b>los dos</b>. En Linux es <code>bond-lacp-rate fast</code>. Gasta muy poco: una trama pequeña por segundo y cable.</p>`,
      k: ['Normal: 30 s, timeout 90.', 'Fast: 1 s, timeout 3.', 'En los dos lados.'],
      rel: ['silenciosa', 'lacp'], les: 7, dg: DG['rate-fast'],
    },
    {
      id: 'bond-modos', sec: 4, t: 'Los modos del bond', s: 'active-backup, balance-rr, balance-xor y 802.3ad: cada uno necesita algo distinto del switch.',
      cap: 'Cuatro modos, cuatro necesidades.',
      b: `<p>En Linux (y en Proxmox), dos tarjetas se juntan en <code>bond0</code>. <b>active-backup</b> usa una y deja la otra de reserva: no necesita nada del switch, pero no suma.</p>
      <p><b>balance-rr</b> manda un paquete por cada tarjeta, por turnos (desordena), y <b>balance-xor</b> reparte por hash; los dos necesitan un canal <b>on</b> en el switch. Sin él, el switch ve la MAC del servidor saltar de un puerto a otro.</p>
      <p><b>802.3ad</b> es LACP de verdad: necesita un canal LACP en el switch, y es el recomendado.</p>`,
      k: ['active-backup: sin nada en el switch.', 'balance-rr/xor: canal on.', '802.3ad: canal LACP.'],
      err: 'Poner balance-rr contra puertos normales: MAC saltando de puerto y red a trompicones.',
      rel: ['xmit-hash', 'mlag'], les: 8, dg: DG['bond-modos'],
    },
    {
      id: 'xmit-hash', sec: 4, t: 'El reparto del servidor', s: 'xmit_hash_policy: layer2, layer2+3 o layer3+4, para lo que sale del servidor.',
      cap: 'Tres políticas y un /etc/network/interfaces.',
      b: `<p>Igual que el switch, el bond reparte con un hash lo que <b>sale</b> del servidor. <code>layer2</code> mira las MAC, <code>layer2+3</code> añade las IP y <code>layer3+4</code> mira IP y puertos.</p>
      <p>Para un servidor que habla con un solo equipo (una copia a otro servidor), solo <code>layer3+4</code> reparte varias conexiones. Se mira con <code>cat /proc/net/bonding/bond0</code>.</p>`,
      k: ['layer2: MAC.', 'layer3+4: IP y puertos.', 'cat /proc/net/bonding/bond0.'],
      rel: ['un-flujo', 'bond-modos'], les: 9, dg: DG['xmit-hash'],
    },
    {
      id: 'mlag', sec: 4, t: 'Un canal a dos switches', s: 'Un canal normal va a un solo switch; para repartirlo entre dos, esos dos tienen que presentarse como uno.',
      cap: 'Dos switches sueltos no forman canal.',
      b: `<p>Un canal lleva todos sus cables al <b>mismo</b> equipo: si ese switch se apaga, se cae el canal entero. Para quitar ese punto único, el servidor puede ir a dos switches… pero solo si esos dos se presentan como uno.</p>
      <p>Eso se hace con un <b>stack</b> (varios switches gestionados como uno), o con <b>MLAG</b> / <b>vPC</b> (dos switches independientes que se coordinan). Sin eso, contra dos switches sueltos, lo correcto es <b>active-backup</b>.</p>`,
      k: ['Canal: un solo vecino.', 'Stack, MLAG o vPC para dos.', 'Si no, active-backup.'],
      rel: ['bond-modos'], dg: DG.mlag,
    },
  ],
};
