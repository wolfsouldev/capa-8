// Módulo 13 · Enrutamiento entre VLAN: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN } from '../../kit/diagram';

// colores de las VLAN (los mismos que en el laboratorio): [fondo, borde, tinta]
const Z = {
  a: ['#eef3fc', '#b9c9ec', '#2b4f9e'],
  b: ['#edf7f1', '#b4dbc4', '#23744d'],
  c: ['#fbf2e4', '#e6c99a', '#8a5a0b'],
  d: ['#f3eefb', '#cdb9ea', '#5f3a99'],
} as const;
const VC: Record<number, readonly [string, string, string]> = { 10: Z.a, 16: Z.b, 120: Z.c, 8: Z.d };
const ink = (v: number) => VC[v][2];
const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const pill = (x: number, y: number, t: string, c: string, txt = '#fff') => {
  const w = t.length * 6.9 + 18;
  return `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="11" fill="${c}"/>` + G.t(x, y + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c: txt });
};
/** etiqueta 802.1Q pegada a un sobre */
const tag = (x: number, y: number, v: number) => `<rect x="${x - 34}" y="${y - 9}" width="24" height="18" rx="4" fill="${ink(v)}"/>` + G.t(x - 22, y + 4.5, v, { f: FONT.m, s: 10.5, w: 700, c: '#fff' });
const env = (x: number, y: number, v: number, t?: boolean) => (t ? tag(x, y, v) : '') + G.env(x, y, ink(v));
/** switch con puertos de colores: [x, vlan | 'T' (troncal) | null] */
const sw = (x: number, y: number, w: number, lab: string, ports: [number, number | 'T' | null][]) =>
  G.sw(x, y, w, lab, 44) + ports.map(([px, v]) => G.port(px, y + 16, null, v === 'T' ? '#13161c' : v == null ? null : ink(v), { t: v === 'T' })).join('');
const pc = (x: number, y: number, v: number, lab: string) => G.mini(x, y, ink(v), lab, true);
const wire = (x1: number, y1: number, x2: number, y2: number, c: string, o: { d?: boolean; sw?: number } = {}) => G.w([[x1, y1], [x2, y2]], c, { sw: o.sw ?? 3, d: o.d });
/** cable troncal: grueso, con una raya por VLAN */
const trunk = (x1: number, y1: number, x2: number, y2: number, vs: number[]) =>
  G.w([[x1, y1], [x2, y2]], INK, { sw: 12 }) + vs.map((v, k) => { const o = (k - (vs.length - 1) / 2) * 3; return G.w([[x1 + o, y1 + 3], [x2 + o, y2 - 3]], ink(v), { sw: 2 }); }).join('');
const rtr = (x: number, y: number, name: string, sub?: string, c?: string) => G.dev(x, y, 'router', name, sub, c);
const fw = (x: number, y: number, name: string, sub?: string, c?: string) => G.dev(x, y, 'fw', name, sub, c);

const DG: Record<string, () => string> = {
  isla: () =>
    G.svg(236, 'Un switch con dos VLAN: los PC de la VLAN 10 y los de la 16 están en la misma caja pero en redes separadas',
      `<rect x="40" y="128" width="268" height="100" rx="14" fill="${Z.a[0]}" stroke="${Z.a[1]}" stroke-dasharray="6 4"/>` +
      `<rect x="332" y="128" width="268" height="100" rx="14" fill="${Z.b[0]}" stroke="${Z.b[1]}" stroke-dasharray="6 4"/>` +
      G.t(56, 218, 'VLAN 10  10.34.10.0/24', { f: FONT.m, s: 12, w: 700, c: Z.a[2], a: 'start' }) +
      G.t(348, 218, 'VLAN 16  10.34.16.0/24', { f: FONT.m, s: 12, w: 700, c: Z.b[2], a: 'start' }) +
      [110, 230].map((x, i) => wire(x, 150, [190, 270][i], 66, ink(10))).join('') +
      [410, 530].map((x, i) => wire(x, 150, [370, 450][i], 66, ink(16))).join('') +
      sw(150, 40, 340, 'SW-PLANTA', [[190, 10], [230, 10], [270, 10], [370, 16], [410, 16], [450, 16]]) +
      pc(110, 160, 10, 'PC-Admin') + pc(230, 160, 10, 'PC-Secre') + pc(410, 160, 16, 'PC-Eco') + pc(530, 160, 16, 'Impresora') +
      G.bad(320, 176, 13) + G.hand(320, 24, 'una caja, dos switches por dentro', ACC_D, { s: 18 })),
  'arp-corta': () =>
    G.svg(226, 'PC-Admin manda un broadcast ARP: llega a PC-Secre, de su VLAN, y no a los de la VLAN 16',
      wire(110, 140, 190, 56, ink(10)) + wire(240, 140, 230, 56, ink(10)) + wire(410, 140, 370, 56, ink(16)) + wire(530, 140, 410, 56, ink(16)) +
      sw(150, 30, 340, 'SW-PLANTA', [[190, 10], [230, 10], [370, 16], [410, 16]]) +
      pc(110, 150, 10, 'PC-Admin') + pc(240, 150, 10, 'PC-Secre') + pc(410, 150, 16, 'PC-Eco') + pc(530, 150, 16, 'Impresora') +
      G.env(150, 100, WARN, '¿10.34.10.1?') + G.env(236, 100, WARN) + G.w([[256, 92], [380, 92]], BAD, { sw: 2, d: '5 4' }) + G.bad(318, 92, 10) +
      G.t(318, 120, 'aquí no llega', { s: 12.5, w: 700, c: BAD })),
  'gw-vlan': () =>
    G.svg(214, 'Cada VLAN tiene su red y su gateway en la .1; el PC solo conoce su IP, su máscara y su gateway',
      [[10, 'Admin', '10.34.10.0/24', '10.34.10.1'], [16, 'Economía', '10.34.16.0/24', '10.34.16.1'], [120, 'Aulas', '10.34.120.0/24', '10.34.120.1'], [8, 'Servidores', '10.34.8.0/23', '10.34.8.1']].map(([v, n, net, gw], k) => {
        const y = 30 + k * 40;
        const c = VC[v as number];
        return `<rect x="40" y="${y}" width="560" height="32" rx="8" fill="${c[0]}" stroke="${c[1]}"/>` + G.t(56, y + 21, `VLAN ${v}`, { f: FONT.d, s: 13.5, w: 700, c: c[2], a: 'start' }) + G.t(150, y + 21, n as string, { s: 13, c: INK, a: 'start' }) + code(270, y + 21, net as string, { w: 700 }) + code(430, y + 21, 'gateway ' + gw, { c: c[2], w: 700 });
      }).join('') +
      G.t(320, 202, 'Una VLAN = una red IP = un gateway. El PC no sabe que existen las VLAN.', { s: 12.5, w: 700, c: INK })),
  'tres-formas': () => {
    const panel = (x: number, t: string, b: string) => G.panel(x, 20, 192, 196) + G.t(x + 96, 44, t, { f: FONT.d, s: 13.5, w: 700, c: INK }) + b;
    return G.svg(236, 'Tres formas de unir VLAN: un cable por VLAN, el router en un palo con un troncal, y un switch de capa 3',
      panel(16, 'Un cable por VLAN',
        G.box(62, 60, 100, 30, 'Router', { s: 12 }) + wire(92, 90, 80, 150, ink(10)) + wire(132, 90, 144, 150, ink(16)) + G.sw(40, 150, 144, '', 30) + G.port(80, 165, null, ink(10)) + G.port(144, 165, null, ink(16)) + G.t(112, 204, '1 cable por VLAN', { s: 11.5, c: SOFT })) +
      panel(224, 'Router en un palo',
        G.box(270, 60, 100, 30, 'Router', { s: 12 }) + trunk(320, 90, 320, 150, [10, 16, 120]) + G.sw(248, 150, 144, '', 30) + G.port(320, 165, null, '#13161c', { t: true }) + G.t(320, 204, '1 troncal, subinterfaces', { s: 11.5, c: SOFT })) +
      panel(432, 'Switch de capa 3',
        G.sw(456, 110, 144, '', 46) + pill(528, 98, 'Vlan10', ink(10)) + pill(528, 72, 'Vlan16', ink(16)) + `<circle cx="528" cy="133" r="12" fill="${ACC}"/>` + G.t(528, 137.5, 'R', { f: FONT.d, s: 12, w: 700, c: '#fff' }) + G.t(528, 204, 'enruta él mismo (SVI)', { s: 11.5, c: SOFT })));
  },
  'cable-vlan': () =>
    G.svg(230, 'El router con eth0 en un puerto de acceso de la VLAN 10 y eth1 en otro de la VLAN 16',
      rtr(320, 40, 'OPNsense', 'eth0 + eth1') +
      wire(290, 66, 250, 120, ink(10)) + wire(350, 66, 390, 120, ink(16)) +
      pill(214, 92, 'eth0 10.34.10.1', ink(10)) + pill(430, 92, 'eth1 10.34.16.1', ink(16)) +
      wire(170, 146, 170, 180, ink(10)) + wire(470, 146, 470, 180, ink(16)) +
      sw(120, 120, 400, 'SW-PLANTA', [[170, 10], [250, 10], [390, 16], [470, 16]]) + pc(170, 190, 10, '') + pc(470, 190, 16, '') +
      G.hand(320, 222, 'dos cables, dos puertos, cero etiquetas', ACC_D, { s: 17 })),
  palo: () =>
    G.svg(246, 'OPNsense con un solo cable troncal al puerto 12; por dentro, eth0.10, eth0.16 y eth0.120',
      fw(470, 40, 'OPNsense', 'un solo cable') +
      pill(250, 26, 'eth0.10  10.34.10.1', ink(10)) + pill(250, 52, 'eth0.16  10.34.16.1', ink(16)) + pill(250, 78, 'eth0.120  10.34.120.1', ink(120)) +
      G.w([[334, 52], [402, 52]], SOFT, { sw: 1.5, d: '4 3' }) +
      trunk(470, 66, 470, 134, [10, 16, 120]) + G.t(454, 112, 'troncal: 10, 16, 120 con etiqueta', { s: 12, w: 700, c: INK, a: 'end' }) +
      wire(170, 154, 170, 194, ink(10)) + wire(250, 154, 250, 194, ink(16)) + wire(330, 154, 330, 194, ink(120)) +
      sw(120, 128, 400, 'SW-PLANTA', [[170, 10], [250, 16], [330, 120], [470, 'T']]) +
      pc(170, 204, 10, '') + pc(250, 204, 16, '') + pc(330, 204, 120, '') + G.t(470, 190, 'puerto 12', { f: FONT.m, s: 11.5, c: SOFT })),
  subif: () =>
    G.svg(214, 'Una tarjeta eth0 partida en subinterfaces: la etiqueta de la trama decide cuál la recibe; todas comparten la MAC',
      G.box(24, 40, 196, 120, ['eth0', 'MAC 00:0d:b9:5a:21:40'], { s: 15, mono2: true }) +
      [[10, '10.34.10.1/24'], [16, '10.34.16.1/24'], [120, '10.34.120.1/24']].map(([v, ip], k) => {
        const y = 48 + k * 40;
        return G.w([[220, 100], [262, y + 14]], ink(v as number), { sw: 2.5 }) + `<rect x="262" y="${y}" width="354" height="28" rx="14" fill="${VC[v as number][0]}" stroke="${ink(v as number)}" stroke-width="1.8"/>` + code(278, y + 19, `eth0.${v}`, { w: 700, c: ink(v as number) }) + code(370, y + 19, `etiqueta ${v}  ${ip}`, { s: 11.5 });
      }).join('') +
      G.t(320, 196, 'Misma tarjeta, misma MAC: lo único que las distingue es la etiqueta 802.1Q.', { s: 12.5, w: 700, c: INK })),
  hairpin: () =>
    G.svg(250, 'Un ping de la VLAN 10 a la 16 sube por el troncal con la etiqueta 10 y baja por el mismo cable con la 16',
      fw(320, 38, 'OPNsense', 'eth0.10 → eth0.16') + trunk(320, 64, 320, 146, [10, 16]) +
      G.w([[296, 132], [296, 74]], ink(10), { sw: 2.5, m: true }) + G.w([[344, 74], [344, 132]], ink(16), { sw: 2.5, m: true }) +
      env(262, 104, 10, true) + env(394, 104, 16, true) +
      G.t(208, 108, 'sube con 10', { s: 12.5, w: 700, c: ink(10), a: 'end' }) + G.t(442, 108, 'baja con 16', { s: 12.5, w: 700, c: ink(16), a: 'start' }) +
      wire(190, 166, 190, 204, ink(10)) + wire(450, 166, 450, 204, ink(16)) +
      sw(140, 140, 360, 'SW-PLANTA', [[190, 10], [320, 'T'], [450, 16]]) +
      pc(190, 214, 10, '') + pc(450, 214, 16, '') + env(240, 200, 10) + env(400, 200, 16) +
      G.t(320, 244, 'sin etiqueta en los puertos de acceso', { s: 12, c: SOFT })),
  nativa: () =>
    G.svg(230, 'La VLAN nativa viaja sin etiqueta: el router la recibe en eth0, no en eth0.10, y esa VLAN se queda sin gateway',
      fw(170, 40, 'OPNsense', 'espera etiqueta 10') + pill(170, 92, 'eth0.10', ink(10)) +
      trunk(170, 104, 170, 160, [16]) + G.env(140, 132, ink(10)) + G.t(110, 136, 'sin etiqueta', { s: 12, w: 700, c: BAD, a: 'end' }) +
      G.sw(60, 160, 220, 'NATIVA = 10', 40) + G.bad(240, 92, 11) +
      fw(470, 40, 'OPNsense', 'nativa = 1') + pill(470, 92, 'eth0.10', ink(10)) +
      trunk(470, 104, 470, 160, [10, 16]) + env(440, 132, 10, true) + G.sw(360, 160, 220, 'NATIVA = 1', 40) + G.ok(540, 92, 11) +
      G.t(320, 222, 'Deja de nativa una VLAN que no uses: así todas las de verdad llevan etiqueta.', { s: 12.5, w: 700, c: INK })),
  linux: () =>
    G.svg(214, 'Las cuatro órdenes para montar una subinterfaz en Linux',
      `<rect x="30" y="20" width="580" height="174" rx="10" fill="${DARK}"/>` +
      ['ip link add link eth0 name eth0.16 type vlan id 16', 'ip addr add 10.34.16.1/24 dev eth0.16', 'ip link set eth0.16 up', 'sysctl -w net.ipv4.ip_forward=1'].map((l, k) => code(50, 52 + k * 30, '# ' + l, { c: '#e8e2d4', s: 13 })).join('') +
      code(50, 178, 'cat /proc/net/vlan/config   ← para comprobarlo', { c: '#a7adb8', s: 12 })),
  opnsense: () =>
    G.svg(210, 'Los pasos en OPNsense: crear la VLAN, asignarla, darle IP y ponerle reglas',
      [['1', 'Dispositivo VLAN', 'padre igb1, id 16'], ['2', 'Asignar', 'una interfaz nueva'], ['3', 'Activar e IP', '10.34.16.1/24'], ['4', 'Reglas', 'sin reglas: bloquea']].map(([n, t, s], k) => {
        const x = 30 + k * 150;
        return G.box(x, 50, 136, 84, [t, s], { s: 13 }) + `<circle cx="${x + 20}" cy="50" r="13" fill="${k === 3 ? WARN : ACC}"/>` + G.t(x + 20, 55, n, { f: FONT.d, s: 13, w: 700, c: '#fff' }) + (k < 3 ? G.w([[x + 138, 92], [x + 148, 92]], SOFT, { sw: 2, m: true }) : '');
      }).join('') +
      G.hand(320, 180, 'el paso 4 es el que más se olvida', ACC_D, { s: 18 })),
  svi: () =>
    G.svg(230, 'Un switch de capa 3 con las SVI Vlan10 y Vlan16: el paquete entra por un puerto, se enruta dentro y sale por otro',
      pill(220, 36, 'Vlan10  10.34.10.1', ink(10)) + pill(420, 36, 'Vlan16  10.34.16.1', ink(16)) +
      G.w([[220, 48], [320, 96]], ink(10), { sw: 2 }) + G.w([[420, 48], [320, 96]], ink(16), { sw: 2 }) +
      G.sw(120, 90, 400, 'SW-PLANTA CAPA 3', 56, 'tl') + `<circle cx="320" cy="118" r="16" fill="${ACC}"/>` + G.t(320, 123, 'R', { f: FONT.d, s: 14, w: 700, c: '#fff' }) +
      G.port(180, 118, null, ink(10)) + G.port(460, 118, null, ink(16)) + G.w([[192, 130], [304, 124]], ink(10), { sw: 2.5, m: true }) + G.w([[336, 124], [448, 130]], ink(16), { sw: 2.5, m: true }) +
      wire(180, 146, 180, 180, ink(10)) + wire(460, 146, 460, 180, ink(16)) + pc(180, 190, 10, '') + pc(460, 190, 16, '') +
      G.t(320, 224, 'ningún cable de más: entra por un puerto y sale por otro', { s: 12.5, w: 700, c: INK })),
  'ip-routing': () =>
    G.svg(200, 'La configuración mínima de un switch de capa 3: una SVI por VLAN e ip routing',
      `<rect x="30" y="20" width="580" height="160" rx="10" fill="${DARK}"/>` +
      ['interface vlan 10', ' ip address 10.34.10.1 255.255.255.0', ' no shutdown', 'interface vlan 16', ' ip address 10.34.16.1 255.255.255.0', ' no shutdown', 'ip routing'].map((l, k) => code(50, 46 + k * 19.5, l, { c: k === 6 ? '#f2c14e' : '#e8e2d4', s: 13, w: k === 6 ? 700 : 400 })).join('') +
      G.t(590, 168, 'sin esta línea, no enruta', { s: 12, w: 700, c: '#f2c14e', a: 'end' })),
  'palo-vs-l3': () => {
    const rows: [string, string, string][] = [['Cables', 'uno (troncal)', 'ninguno extra'], ['Velocidad', 'la del troncal, compartida', 'la del switch'], ['Reglas finas', 'sí, en el firewall', 'pocas (ACL)'], ['Coste', 'barato', 'switch más caro'], ['Dónde se ve', 'oficinas, laboratorios', 'núcleo de un campus']];
    return G.svg(236, 'Tabla comparando el router en un palo con el switch de capa 3',
      G.t(250, 30, 'Router en un palo', { f: FONT.d, s: 13.5, w: 700, c: INK }) + G.t(470, 30, 'Switch de capa 3', { f: FONT.d, s: 13.5, w: 700, c: INK }) +
      rows.map((r, k) => {
        const y = 50 + k * 34;
        return `<rect x="30" y="${y}" width="580" height="30" rx="6" fill="${k % 2 ? SHEET : '#fbf7ee'}" stroke="${LINE}"/>` + G.t(46, y + 20, r[0], { s: 12.5, w: 700, c: INK, a: 'start' }) + G.t(250, y + 20, r[1], { s: 12.5, c: SOFT }) + G.t(470, y + 20, r[2], { s: 12.5, c: SOFT });
      }).join(''));
  },
  entrada: () =>
    G.svg(220, 'Las reglas de eth0.120 filtran lo que entra desde Aulas; las de eth0.10, lo que entra desde Admin',
      fw(320, 70, 'OPNsense', 'al entrar') +
      `<rect x="40" y="40" width="170" height="60" rx="10" fill="${Z.c[0]}" stroke="${Z.c[1]}"/>` + G.t(125, 66, 'Aulas', { f: FONT.d, s: 14, w: 700, c: Z.c[2] }) + code(125, 86, 'entra por eth0.120', { a: 'middle', s: 11 }) +
      `<rect x="430" y="40" width="170" height="60" rx="10" fill="${Z.a[0]}" stroke="${Z.a[1]}"/>` + G.t(515, 66, 'Admin', { f: FONT.d, s: 14, w: 700, c: Z.a[2] }) + code(515, 86, 'entra por eth0.10', { a: 'middle', s: 11 }) +
      G.w([[212, 70], [252, 70]], ink(120), { sw: 3, m: true }) + `<rect x="244" y="54" width="10" height="32" rx="3" fill="${BAD}"/>` +
      G.w([[428, 80], [388, 80]], ink(10), { sw: 3, m: true }) +
      G.box(80, 140, 480, 52, ['Reglas de eth0.120: lo que viene de Aulas', 'la regla va donde ENTRA el tráfico, no a donde va'], { s: 13 })),
  primera: () => {
    const rs: [string, string, string][] = [['1', 'Permitir', 'TCP 9100 a la impresora'], ['2', 'Bloquear', 'a 10.34.0.0/16'], ['3', 'Permitir', 'a cualquiera']];
    return G.svg(236, 'Las reglas se leen de arriba abajo: un paquete a Admin coincide con la 2 y se bloquea; la 3 no se mira',
      rs.map(([n, a, t], k) => {
        const y = 30 + k * 40;
        const hit = k === 1;
        return `<rect x="40" y="${y}" width="400" height="32" rx="8" fill="${hit ? '#fbe9e9' : SHEET}" stroke="${hit ? BAD : LINE}" stroke-width="${hit ? 2 : 1.3}"/>` + G.t(58, y + 21, n, { f: FONT.d, s: 13, w: 700, c: INK }) + G.t(80, y + 21, a, { s: 13, w: 700, c: a === 'Permitir' ? OK : BAD, a: 'start' }) + G.t(160, y + 21, t, { s: 12.5, c: SOFT, a: 'start' });
      }).join('') +
      `<rect x="40" y="152" width="400" height="32" rx="8" fill="#fbf7ee" stroke="${LINE}" stroke-dasharray="5 4"/>` + G.t(58, 173, 'nada coincide: bloquear', { s: 12.5, w: 700, c: BAD, a: 'start' }) +
      G.env(520, 86, ACC, 'a 10.34.10.20') + G.w([[500, 86], [446, 86]], ACC, { sw: 2, m: true }) + G.w([[500, 92], [446, 106]], BAD, { sw: 2.5, m: true }) +
      G.hand(520, 140, ['la 2 coincide:', 'la 3 ni se mira'], ACC_D, { s: 17 }) + G.t(240, 220, 'Lo concreto arriba, lo general abajo.', { s: 12.5, w: 700, c: INK }));
  },
  stateful: () =>
    G.svg(214, 'Admin abre una conexión hacia Aulas; la respuesta vuelve aunque eth0.120 bloquee lo que entra hacia Admin',
      G.box(40, 60, 140, 50, ['PC-Admin', 'VLAN 10'], { s: 13, st: Z.a[1], fill: Z.a[0] }) + fw(320, 85, 'OPNsense', 'recuerda') + G.box(460, 60, 140, 50, ['PC-Aula', 'VLAN 120'], { s: 13, st: Z.c[1], fill: Z.c[0] }) +
      G.w([[182, 70], [252, 70]], ACC, { sw: 2.5, m: true }) + G.w([[388, 70], [458, 70]], ACC, { sw: 2.5, m: true }) + G.t(320, 40, 'ida: la permite eth0.10', { s: 12, w: 700, c: ACC_D }) +
      G.w([[458, 102], [388, 102]], OK, { sw: 2.5, m: true }) + G.w([[252, 102], [182, 102]], OK, { sw: 2.5, m: true }) + G.t(320, 140, 'vuelta: es la misma conexión, pasa sin mirar eth0.120', { s: 12, w: 700, c: OK }) +
      G.t(320, 186, 'Pero si Aulas EMPIEZA una conexión hacia Admin, la regla de eth0.120 sí cuenta.', { s: 12.5, c: SOFT })),
  puertos: () =>
    G.svg(226, 'Tres resultados al conectar a un puerto: abierto, refused si nadie escucha, timeout si el firewall lo tira',
      [['abierto', OK, 'Connection succeeded', 'llega y alguien escucha'], ['refused', WARN, 'Connection refused', 'llega, pero nadie escucha: RST'], ['timeout', BAD, 'timed out', 'el firewall lo tiró sin avisar']].map(([t, c, m, s], k) => {
        const y = 30 + k * 58;
        return `<rect x="40" y="${y}" width="560" height="48" rx="10" fill="${SHEET}" stroke="${c}" stroke-width="1.8"/>` + pill(100, y + 24, t, c, k === 1 ? INK : '#fff') + code(170, y + 20, 'nc: ' + m, { w: 700, s: 12.5 }) + G.t(170, y + 38, s, { s: 12, c: SOFT, a: 'start' });
      }).join('') +
      G.t(320, 214, 'Un timeout hacia otra VLAN suele ser una regla; un refused, un servicio apagado.', { s: 12.5, w: 700, c: INK })),
  diag: () => {
    const st = ['¿Llega a su gateway?', '¿La subinterfaz llega a su VLAN?', '¿El router reenvía?', '¿Lo deja la regla de entrada?', '¿El destino contesta?'];
    return G.svg(242, 'Pasos de diagnóstico en orden: gateway, subinterfaz, reenvío, reglas y destino',
      st.map((t, k) => {
        const y = 22 + k * 42;
        return `<rect x="120" y="${y}" width="400" height="32" rx="16" fill="${k ? SHEET : ACC_T}" stroke="${k ? LINE : ACC}" stroke-width="1.5"/>` + `<circle cx="140" cy="${y + 16}" r="11" fill="${ACC}"/>` + G.t(140, y + 20.5, k + 1, { f: FONT.d, s: 12, w: 700, c: '#fff' }) + G.t(160, y + 21, t, { s: 13, w: 700, c: INK, a: 'start' }) + (k < 4 ? G.w([[320, y + 33], [320, y + 41]], SOFT, { sw: 1.5 }) : '');
      }).join(''));
  },
  errores: () => {
    const e: [string, string][] = [['VLAN no permitida en el troncal', 'Host Unreachable desde el router'], ['La nativa es una VLAN con subinterfaz', 'esa VLAN no llega a su gateway'], ['IP en la subinterfaz equivocada', 'el gateway no contesta en su VLAN'], ['Interfaz nueva sin reglas', 'timeout desde esa VLAN'], ['Sin ip_forward / ip routing', 'llega al gateway y se para']];
    return G.svg(248, 'Los cinco errores más comunes al enrutar entre VLAN y el síntoma de cada uno',
      e.map(([a, b], k) => {
        const y = 20 + k * 44;
        return `<rect x="30" y="${y}" width="580" height="36" rx="8" fill="${SHEET}" stroke="${LINE}"/>` + G.bad(52, y + 18, 9) + G.t(70, y + 23, a, { s: 13, w: 700, c: INK, a: 'start' }) + G.t(596, y + 23, b, { s: 12, c: SOFT, a: 'end' });
      }).join(''));
  },
};

export const CONCEPTS: ConceptSet = {
  sections: ['Por qué hace falta un router', 'El router en un palo', 'El switch de capa 3', 'Reglas entre VLAN', 'Averías'],
  items: [
    {
      id: 'isla', sec: 0, t: 'Cada VLAN, una isla', s: 'Una VLAN es un switch aparte dentro de la misma caja: su propio broadcast y su propia red IP.',
      cap: 'Dos VLAN en el mismo switch: dos redes.',
      b: `<p>En el módulo 12 viste que el switch no deja pasar tramas de una VLAN a otra. Visto desde arriba, cada VLAN es como un switch distinto: lo que pasa en la 10 no se oye en la 16.</p>
      <p>Por eso a cada VLAN se le da <b>su propia subred IP</b> (lo que aprendiste en el módulo 11). Y pasar de una red IP a otra siempre exige lo mismo: un <b>router</b>.</p>`,
      k: ['Una VLAN: un dominio de broadcast.', 'Una VLAN: una subred.', 'Entre VLAN: router.'],
      net: 'En la universidad, cada facultad, los servidores y la Wi-Fi de alumnos van en VLAN distintas: un problema en una no tumba las demás.',
      rel: ['arp-corta', 'gw-vlan', 'tres-formas'], les: 0, dg: DG.isla,
    },
    {
      id: 'arp-corta', sec: 0, t: 'El ARP no cruza de VLAN', s: 'El ARP es un broadcast, y el switch solo lo reparte por los puertos de su VLAN.',
      cap: 'El ARP de PC-Admin no sale de la VLAN 10.',
      b: `<p>Cuando PC-Admin quiere hablar con otra red, pregunta por ARP por la MAC de su <b>gateway</b>. Esa pregunta es un broadcast, y el switch la reparte solo entre los puertos de la VLAN 10 (y los troncales que la llevan).</p>
      <p>Si en la VLAN 10 nadie tiene la IP del gateway, nadie contesta: <code>Destination Host Unreachable</code>. Por eso el router tiene que tener una pata <b>dentro</b> de cada VLAN.</p>`,
      k: ['ARP = broadcast.', 'El broadcast no sale de su VLAN.', 'El gateway, dentro de la VLAN.'],
      err: 'Poner a dos PC de VLAN distintas en la misma red IP «para que se vean»: no se ven, porque su ARP nunca llega al otro.',
      rel: ['isla', 'gw-vlan'], les: 0, dg: DG['arp-corta'],
    },
    {
      id: 'gw-vlan', sec: 0, t: 'Un gateway por VLAN', s: 'Cada VLAN tiene su red y su gateway, normalmente la primera IP. El PC no sabe nada de VLAN.',
      cap: 'Las VLAN del edificio y sus gateways.',
      b: `<p>Para un PC no existen las VLAN: tiene una IP, una máscara y un gateway, como en el módulo 7. Es el <b>puerto del switch</b> el que decide en qué VLAN cae (puerto de acceso).</p>
      <p>Lo habitual es reservar la primera IP de cada red para el gateway: <code>10.34.10.1</code> en Admin, <code>10.34.16.1</code> en Economía… Así nadie tiene que pensar cuál es.</p>`,
      k: ['El PC: IP, máscara y gateway.', 'La VLAN la pone el puerto.', 'Gateway: la .1 de cada red.'],
      rel: ['isla', 'subif', 'svi'], les: 0, dg: DG['gw-vlan'],
    },
    {
      id: 'tres-formas', sec: 0, t: 'Tres formas de unir VLAN', s: 'Un cable por VLAN, el router en un palo con un troncal, o un switch de capa 3.',
      cap: 'Las tres formas, de la más antigua a la más rápida.',
      b: `<ul><li><b>Un cable por VLAN</b>: el router tiene una interfaz física en cada VLAN. Sencillo, pero gasta un puerto y un cable por VLAN.</li><li><b>Router en un palo</b>: un solo cable troncal y una <b>subinterfaz</b> por VLAN en el router. Lo más común con un firewall como OPNsense.</li><li><b>Switch de capa 3</b>: el propio switch enruta con sus <b>SVI</b>. Lo normal en el núcleo de una red grande.</li></ul>
      <p>En las tres, cada VLAN tiene su gateway. Cambia dónde vive y por dónde pasan los paquetes.</p>`,
      k: ['Cable por VLAN: no escala.', 'En un palo: un troncal.', 'Capa 3: enruta el switch.'],
      rel: ['cable-vlan', 'palo', 'svi', 'palo-vs-l3'], les: 1, dg: DG['tres-formas'],
    },
    {
      id: 'cable-vlan', sec: 1, t: 'Un cable por VLAN', s: 'Cada interfaz física del router va a un puerto de acceso de una VLAN. Sin etiquetas.',
      cap: 'eth0 en la VLAN 10 y eth1 en la 16.',
      b: `<p>Es el router del módulo 7 tal cual: dos redes, dos interfaces. La diferencia es que las dos redes salen del mismo switch, cada una por un puerto de <b>acceso</b> en su VLAN.</p>
      <p>Funciona y no hay que saber nada de 802.1Q. El problema es que <b>no escala</b>: con 20 VLAN harían falta 20 cables, 20 puertos del switch y un router con 20 tarjetas.</p>`,
      k: ['Una interfaz física por VLAN.', 'Puertos de acceso.', 'No escala.'],
      rel: ['tres-formas', 'palo'], les: 1, dg: DG['cable-vlan'],
    },
    {
      id: 'palo', sec: 1, t: 'El router en un palo', s: 'Un solo cable troncal entre switch y router; el router lo parte en una subinterfaz por VLAN.',
      cap: 'OPNsense con un troncal al puerto 12.',
      b: `<p>El puerto del switch que va al router es <b>troncal</b>: deja pasar varias VLAN, cada trama con su etiqueta 802.1Q (módulo 12).</p>
      <p>En el router, la tarjeta física se parte en <b>subinterfaces</b>, una por VLAN. Cada una recibe las tramas con su etiqueta y tiene la IP del gateway de esa VLAN. El nombre viene de que el router cuelga de un solo cable, como en un palo.</p>`,
      k: ['Un troncal.', 'Una subinterfaz por VLAN.', 'Cada una: el gateway de su VLAN.'],
      net: 'Es el montaje de la universidad: OPNsense en el puerto 19 del switch, troncal con todas las VLAN de edificios.',
      rel: ['subif', 'hairpin', 'nativa', 'opnsense'], les: 2, dg: DG.palo,
    },
    {
      id: 'subif', sec: 1, t: 'Subinterfaces 802.1Q', s: 'eth0.10, eth0.16…: la etiqueta de la trama decide cuál la recibe, y todas comparten la MAC de eth0.',
      cap: 'Una tarjeta, tres subinterfaces.',
      b: `<p>Una subinterfaz es una interfaz <b>lógica</b> colgada de una física. Para el sistema operativo es una interfaz más: tiene IP, aparece en la tabla de rutas y se le ponen reglas.</p>
      <p>Al <b>recibir</b>, la etiqueta decide la subinterfaz y se quita. Al <b>enviar</b> por <code>eth0.16</code>, la trama sale con la etiqueta 16. Todas usan la MAC de <code>eth0</code>: en la caché ARP de los PC verás la misma MAC para todos los gateways.</p>`,
      k: ['Etiqueta → subinterfaz.', 'Misma MAC para todas.', 'Cada una, su IP y su red.'],
      rel: ['palo', 'linux', 'nativa'], les: 2, dg: DG.subif,
    },
    {
      id: 'hairpin', sec: 1, t: 'Sube con una etiqueta, baja con otra', s: 'Lo que va de una VLAN a otra cruza el troncal dos veces: sube con la etiqueta de origen y baja con la de destino.',
      cap: 'De la VLAN 10 a la 16, por el mismo cable.',
      b: `<p>PC-Admin manda sin etiqueta; el switch la sube al router con la <b>10</b>. El router la saca por <code>eth0.16</code>: baja por el mismo cable con la <b>16</b>, y el switch quita la etiqueta antes de dársela a PC-Eco.</p>
      <p>Por eso el troncal es el cuello de botella: todo el tráfico entre VLAN pasa dos veces por él. Con 1 Gbps de troncal, dos VLAN hablando a tope comparten ese giga.</p>`,
      k: ['Sube con la de origen.', 'Baja con la de destino.', 'El troncal, dos veces.'],
      rel: ['palo', 'palo-vs-l3'], les: 3, dg: DG.hairpin,
    },
    {
      id: 'nativa', sec: 1, t: 'La nativa no llega a ninguna subinterfaz', s: 'La VLAN nativa viaja sin etiqueta: si tiene subinterfaz en el router, esa subinterfaz no recibe nada.',
      cap: 'Nativa 10: eth0.10 se queda sorda.',
      b: `<p>En un troncal, la VLAN <b>nativa</b> va sin etiqueta. En el router, las tramas sin etiqueta van a la interfaz física (<code>eth0</code>), no a <code>eth0.10</code>, que solo acepta las que llevan la 10.</p>
      <p>Resultado: la VLAN 10 se queda sin gateway. La costumbre sana es dejar como nativa una VLAN que <b>no se use</b> (la 1 o una «aparcamiento») y que todas las de verdad viajen etiquetadas.</p>`,
      k: ['Nativa = sin etiqueta.', 'Sin etiqueta → eth0, no eth0.N.', 'Nativa: una VLAN sin uso.'],
      err: 'Poner de nativa la VLAN de gestión «para que funcione sin tocar nada» y luego crearle una subinterfaz.',
      rel: ['subif', 'errores'], les: 4, dg: DG.nativa,
    },
    {
      id: 'linux', sec: 1, t: 'Subinterfaces en Linux', s: 'ip link add … type vlan id N, ip addr add, ip link set up, y el reenvío activado.',
      cap: 'Las órdenes, en un router Linux.',
      b: `<p>En Linux todo sale de <code>ip</code>:</p><ul><li><code>ip link add link eth0 name eth0.16 type vlan id 16</code> crea la subinterfaz.</li><li><code>ip addr add 10.34.16.1/24 dev eth0.16</code> le pone la IP.</li><li><code>ip link set eth0.16 up</code> la enciende: nace apagada.</li></ul>
      <p>Y para que pase paquetes de una a otra, <code>net.ipv4.ip_forward = 1</code>. Para comprobar: <code>cat /proc/net/vlan/config</code> o <code>ip -d link show eth0.16</code>.</p>`,
      k: ['ip link add … type vlan.', 'Nace sin IP y apagada.', 'ip_forward = 1.'],
      net: 'Proxmox hace lo mismo: un bridge «VLAN aware» o interfaces como vmbr0.172 para la DMZ.',
      rel: ['subif', 'opnsense'], les: 5, dg: DG.linux,
    },
    {
      id: 'opnsense', sec: 1, t: 'En OPNsense', s: 'Crear el dispositivo VLAN, asignarlo como interfaz, darle IP y ponerle reglas.',
      cap: 'Los cuatro pasos en la web de OPNsense.',
      b: `<ol><li>Crear el <b>dispositivo VLAN</b>: padre (la tarjeta del troncal) y etiqueta. En versiones recientes está en Interfaces, Dispositivos, VLAN; en las antiguas, en Interfaces, Otros tipos, VLAN.</li><li><b>Asignarlo</b> en Interfaces, Asignaciones: aparece como una interfaz nueva.</li><li><b>Activarla</b> y darle su IPv4 estática: el gateway de la VLAN.</li><li><b>Reglas</b> en Firewall, Reglas, en esa interfaz.</li></ol>
      <p>El paso 4 es el que más se olvida: una interfaz nueva <b>no tiene reglas</b> y OPNsense bloquea lo que no está permitido.</p>`,
      k: ['Dispositivo VLAN.', 'Asignar y activar.', 'Sin reglas: bloquea.'],
      err: 'Crear la VLAN, ver que el ping al gateway falla y buscar el fallo en el switch, cuando lo que falta es la regla.',
      rel: ['palo', 'entrada', 'primera'], les: 2, dg: DG.opnsense,
    },
    {
      id: 'svi', sec: 2, t: 'SVI: la pata del switch en cada VLAN', s: 'interface vlan 10 es una interfaz virtual del switch dentro de la VLAN 10, con la IP del gateway.',
      cap: 'El switch de capa 3 enruta por dentro.',
      b: `<p>Una <b>SVI</b> (<i>Switched Virtual Interface</i>) es al switch de capa 3 lo que una subinterfaz al router: su presencia en una VLAN, con una IP.</p>
      <p>El paquete entra por el puerto de PC-Admin, va a la SVI de la VLAN 10 (su gateway), el switch lo enruta <b>por dentro</b> hacia la SVI de la 16 y sale por el puerto de PC-Eco. No sube ni baja por ningún troncal.</p>`,
      k: ['interface vlan N.', 'Su IP: el gateway.', 'Se enruta dentro del switch.'],
      rel: ['ip-routing', 'palo-vs-l3'], les: 7, dg: DG.svi,
    },
    {
      id: 'ip-routing', sec: 2, t: 'ip routing', s: 'Sin ip routing, el switch contesta en sus SVI pero no pasa paquetes entre ellas.',
      cap: 'La configuración mínima, estilo IOS.',
      b: `<p>En la CLI (la de muchos switches gestionables, al estilo IOS):</p><pre>interface vlan 10
 ip address 10.34.10.1 255.255.255.0
 no shutdown
ip routing</pre>
      <p>La máscara va en decimal, no como /24. Las interfaces empiezan apagadas (<code>shutdown</code>). Y <code>ip routing</code> es al switch lo que <code>ip_forward</code> a Linux: sin él, cada PC llega a su gateway y de ahí no pasa.</p>`,
      k: ['ip address con máscara.', 'no shutdown.', 'ip routing: el reenvío.'],
      rel: ['svi', 'linux'], les: 7, dg: DG['ip-routing'],
    },
    {
      id: 'palo-vs-l3', sec: 2, t: '¿Router en un palo o capa 3?', s: 'El palo es barato y filtra fino; el switch de capa 3 es rápido y aguanta mucho tráfico.',
      cap: 'Cuándo se usa cada uno.',
      b: `<p>El <b>router en un palo</b> es ideal cuando hay pocas VLAN o poco tráfico entre ellas, y cuando quieres <b>reglas finas</b>: un firewall como OPNsense lo hace todo.</p>
      <p>El <b>switch de capa 3</b> enruta a la velocidad del switch. Se usa en el núcleo de redes grandes. Muchas veces se combinan: el switch de capa 3 enruta entre las VLAN internas y el firewall se queda con la salida a Internet y las zonas delicadas (servidores, DMZ).</p>`,
      k: ['Palo: barato, reglas finas.', 'Capa 3: rápido.', 'Se suelen combinar.'],
      rel: ['hairpin', 'svi'], les: 7, dg: DG['palo-vs-l3'],
    },
    {
      id: 'entrada', sec: 3, t: 'Las reglas, en la interfaz de entrada', s: 'En OPNsense, las reglas filtran lo que entra por cada interfaz. Lo de Aulas se filtra en la de Aulas.',
      cap: 'Cada VLAN, sus reglas.',
      b: `<p>Cada interfaz tiene su lista de reglas, y se aplican al tráfico que <b>entra</b> por ella. Para controlar lo que hace Aulas, las reglas van en la interfaz de Aulas, aunque el destino sea Admin.</p>
      <p>Pensar así ordena mucho: «¿qué puede hacer esta VLAN?» se responde mirando solo sus reglas.</p>`,
      k: ['Reglas por interfaz.', 'Filtran lo que entra.', 'Aulas: en la de Aulas.'],
      rel: ['primera', 'stateful'], les: 8, dg: DG.entrada,
    },
    {
      id: 'primera', sec: 3, t: 'Gana la primera; si nada coincide, se bloquea', s: 'Las reglas se leen de arriba abajo y manda la primera que coincide. Al final, un bloqueo implícito.',
      cap: 'Lo concreto, arriba.',
      b: `<p>Cada paquete recorre la lista de su interfaz de arriba abajo. La <b>primera</b> regla que coincide decide, y no se mira ninguna más. Si no coincide ninguna, se <b>bloquea</b>.</p>
      <p>Por eso el orden importa: «bloquear Aulas a Servidores» debajo de «permitir todo a Aulas» no sirve para nada. Las excepciones van arriba; lo general, abajo.</p>`,
      k: ['De arriba abajo.', 'Gana la primera.', 'Sin coincidencia: bloqueo.'],
      err: 'Añadir la regla nueva al final de la lista, debajo de una «permitir todo».',
      rel: ['entrada', 'puertos'], les: 9, dg: DG.primera,
    },
    {
      id: 'stateful', sec: 3, t: 'Las respuestas vuelven solas', s: 'El firewall recuerda cada conexión permitida y deja volver su respuesta sin mirar las reglas.',
      cap: 'Admin abre; la respuesta de Aulas vuelve.',
      b: `<p>OPNsense es un firewall <b>con estado</b> (<i>stateful</i>): cuando una regla deja pasar una conexión, apunta su origen y destino. La respuesta se reconoce y pasa, sin consultar las reglas de la otra interfaz.</p>
      <p>Así puedes tener «Admin llega a todo» y «nadie llega a Admin» a la vez: Admin abre las conexiones y las respuestas vuelven.</p>`,
      k: ['Recuerda las conexiones.', 'La respuesta pasa sola.', 'Lo que cuenta es quién empieza.'],
      rel: ['entrada', 'primera'], les: 8, dg: DG.stateful,
    },
    {
      id: 'puertos', sec: 3, t: 'Abrir solo un puerto', s: 'Una regla puede permitir o bloquear un protocolo y un puerto concretos, como la web de Proxmox en el 8006.',
      cap: 'Abierto, refused o timeout.',
      b: `<p>En vez de «todo», una regla puede decir <b>TCP 8006</b> a <code>10.34.9.50</code>: solo la web de Proxmox. Es el principio de <b>mínimo privilegio</b>: abrir solo lo necesario.</p>
      <p>Para probarlo, <code>nc -zv 10.34.9.50 8006</code>. Si el firewall lo tira verás un <b>timeout</b>; si llegas pero no hay servicio, <b>Connection refused</b>. Distinguirlos ahorra mucho tiempo.</p>`,
      k: ['Reglas por puerto.', 'Bloqueado: timeout.', 'Sin servicio: refused.'],
      rel: ['primera', 'diag'], les: 9, dg: DG.puertos,
    },
    {
      id: 'diag', sec: 4, t: 'Diagnóstico por pasos', s: 'Del PC hacia fuera: gateway, subinterfaz, reenvío, reglas y destino.',
      cap: 'Cinco preguntas, en orden.',
      b: `<ol><li><b>¿Llega a su gateway?</b> <code>ping</code> a la .1 de su VLAN. Si no: puerto del switch, troncal o subinterfaz.</li><li><b>¿La subinterfaz llega a su VLAN?</b> Mira el troncal: permitida, no nativa.</li><li><b>¿El router reenvía?</b> <code>ip_forward</code> o <code>ip routing</code>.</li><li><b>¿Lo deja la regla de entrada?</b> Un timeout entre VLAN huele a regla.</li><li><b>¿El destino contesta?</b> Y su gateway, para la vuelta.</li></ol>
      <p><code>traceroute</code> ayuda: si el primer salto (el gateway) contesta y luego todo son asteriscos, el problema está en el router o más allá.</p>`,
      k: ['Primero, el gateway.', 'Luego el troncal.', 'Timeout entre VLAN: regla.'],
      rel: ['errores', 'puertos'], les: 4, dg: DG.diag,
    },
    {
      id: 'errores', sec: 4, t: 'Los cinco errores de siempre', s: 'Troncal sin la VLAN, nativa mal puesta, IP cambiadas, interfaz sin reglas y reenvío apagado.',
      cap: 'Cada error y su síntoma.',
      b: `<ul><li><b>VLAN no permitida en el troncal</b>: el router contesta <code>Destination Host Unreachable</code> al buscar al destino.</li><li><b>Nativa con subinterfaz</b>: esa VLAN no llega a su gateway.</li><li><b>IP en la subinterfaz equivocada</b>: el gateway existe… en otra VLAN.</li><li><b>Interfaz sin reglas</b>: desde esa VLAN, timeout; hacia ella, funciona.</li><li><b>Sin reenvío</b>: todos llegan a su gateway y nada más.</li></ul>`,
      k: ['El síntoma dice el fallo.', 'Unreachable: capa 2.', 'Timeout: regla o reenvío.'],
      rel: ['diag', 'nativa', 'opnsense'], les: 4, dg: DG.errores,
    },
  ],
};
