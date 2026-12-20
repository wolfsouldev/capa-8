// Módulo 14 · Spanning Tree: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, MUTE, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, GREY } from '../../kit/diagram';

type P = [number, number];
type K = 'a' | 'b' | 'c';
type Role = 'R' | 'D' | 'A' | 'B' | '!';
const BP = '#5f3a99'; // color de las BPDU (el mismo morado que en el laboratorio)
const RC: Record<Role, string> = { R: OK, D: ACC, A: BAD, B: BAD, '!': BAD };
const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const pill = (x: number, y: number, t: string, c: string, txt = '#fff') => {
  const w = t.length * 6.9 + 18;
  return `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="11" fill="${c}"/>` + G.t(x, y + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c: txt });
};
/** etiqueta clara sobre un cable (coste, velocidad) */
const tagW = (x: number, y: number, t: string) => {
  const w = t.length * 6.9 + 16;
  return `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="6" fill="#fff" stroke="${LINE}"/>` + G.t(x, y + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c: INK });
};
const along = (a: P, b: P, f: number): P => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
/** un switch del árbol: caja oscura con nombre y, debajo, su BID u otro dato */
const sbox = (c: P, name: string, sub = '', o: { root?: boolean; w?: number; hl?: string } = {}) => {
  const w = o.w ?? 132;
  const st = o.root ? OK : o.hl;
  return (
    `<rect x="${c[0] - w / 2}" y="${c[1] - 23}" width="${w}" height="46" rx="8" fill="${DARK}"${st ? ` stroke="${st}" stroke-width="3"` : ''}/>` +
    G.t(c[0], c[1] + (sub ? -3 : 5), name, { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) +
    (sub ? G.t(c[0], c[1] + 13, nb(sub), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '') +
    (o.root ? pill(c[0], c[1] - 34, 'RAÍZ', OK) : '')
  );
};
/** marca de papel del puerto (R, D, A, B) junto al switch */
const pm = (p: P, r: Role) => `<circle cx="${p[0]}" cy="${p[1]}" r="10.5" fill="${RC[r]}" stroke="#fff" stroke-width="2"/>` + G.t(p[0], p[1] + 4.5, r, { f: FONT.m, s: 11.5, w: 700, c: '#fff' });
const swmini = (c: P, w: number, t: string) => `<rect x="${c[0] - w / 2}" y="${c[1] - 18}" width="${w}" height="36" rx="8" fill="${SHEET}" stroke="${SOFT}" stroke-width="1.8" stroke-dasharray="6 4"/>` + G.t(c[0], c[1] + 4.5, t, { s: 12.5, w: 700, c: INK });

/** tres switches unidos entre sí; los cables se dibujan antes que las cajas */
interface N3 {
  at?: Record<K, P>;
  names: Record<K, [string, string?]>;
  root?: K;
  roles?: Partial<Record<string, Role>>;
  dash?: string[];
  cut?: string[];
  col?: Partial<Record<string, string>>;
  tag?: Partial<Record<string, string>>;
  f?: Partial<Record<string, number>>;
  w?: number;
}
const STD: Record<K, P> = { a: [320, 70], b: [150, 210], c: [490, 210] };
const net3 = (o: N3) => {
  const at = o.at ?? STD;
  const L: [K, K][] = [['a', 'b'], ['a', 'c'], ['b', 'c']];
  let s = '';
  for (const [x, y] of L) {
    const k = x + y;
    const d = o.dash?.includes(k) || o.cut?.includes(k);
    s += G.w([at[x], at[y]], o.col?.[k] ?? (d ? GREY : INK), { sw: 4, d: d ? '9 6' : undefined });
  }
  for (const [x, y] of L) {
    const m = along(at[x], at[y], 0.5);
    if (o.cut?.includes(x + y)) s += G.bad(m[0], m[1], 12);
    else if (o.tag?.[x + y]) s += tagW(m[0], m[1], o.tag[x + y]!);
  }
  for (const k of ['a', 'b', 'c'] as K[]) s += sbox(at[k], o.names[k][0], o.names[k][1], { root: o.root === k, w: o.w });
  for (const [x, y] of L)
    for (const [p, q] of [[x, y], [y, x]] as [K, K][]) {
      const r = o.roles?.[p + q];
      if (r) s += pm(along(at[p], at[q], o.f?.[x + y] ?? 0.3), r);
    }
  return s;
};
const TRI = { a: ['SW-Núcleo'], b: ['SW-Lab1'], c: ['SW-Lab2'] } as Record<K, [string, string?]>;
const TRI_BID = { a: ['SW-Núcleo', '4096.001e.7a4c.1000'], b: ['SW-Lab1', '32768.0019.aa31.0200'], c: ['SW-Lab2', '32768.000c.8512.7f00'] } as Record<K, [string, string?]>;
const TREE = { ab: 'D', ba: 'R', ac: 'D', ca: 'R', bc: 'A', cb: 'D' } as Record<string, Role>;
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="32" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` + G.t(x + w / 2, y + 20.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c: o.c ?? INK });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 10.5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c ?? '#e6e1d6' })).join('');

const DG: Record<string, () => string> = {
  redundancia: () =>
    G.svg(262, 'Tres switches en triángulo: se corta el cable del núcleo a SW-Lab1 y el tráfico sigue por SW-Lab2',
      net3({ names: TRI, cut: ['ab'], col: { bc: OK, ac: OK } }) +
      G.hand(118, 112, ['se corta', 'un cable…'], BAD, { a: 'middle' }) + G.hand(560, 116, ['…y queda', 'otro camino'], OK, { a: 'middle' }) +
      G.t(320, 254, 'Cables de sobra: si uno falla, la red sigue. Eso es redundancia.', { s: 12.5, w: 700, c: INK })),
  tormenta: () =>
    G.svg(266, 'Sin STP, un broadcast da vueltas al triángulo en los dos sentidos y nunca desaparece',
      net3({ names: TRI }) +
      [['a', 'b', 0.42], ['a', 'b', 0.66], ['a', 'c', 0.42], ['a', 'c', 0.66], ['b', 'c', 0.4], ['b', 'c', 0.6]].map(([x, y, f]) => {
        const p = along(STD[x as K], STD[y as K], f as number);
        return G.env(p[0], p[1], WARN);
      }).join('') +
      G.hand(320, 150, ['las copias dan', 'vueltas sin fin'], BAD) +
      [[205, 120], [435, 120]].map(([x, y]) => pill(x < 320 ? x - 52 : x + 52, y, '100 %', BAD)).join('') +
      G.t(320, 256, 'Y cada ARP nuevo se suma a los que ya circulan, hasta llenar los cables.', { s: 12.5, w: 700, c: INK })),
  'sin-ttl': () =>
    G.svg(228, 'El paquete IP lleva un TTL que baja en cada router; la trama Ethernet no tiene ningún campo que cuente saltos',
      G.title(40, 32, 'PAQUETE IP', ACC_D, 'start') +
      cell(40, 44, 110, 'IP origen') + cell(150, 44, 110, 'IP destino') + cell(260, 44, 80, 'TTL 64', { fill: '#fbf2e4', st: WARN, c: '#8a5a0b' }) + cell(340, 44, 110, 'datos') +
      G.t(470, 58, 'cada router le resta 1', { s: 12, a: 'start', c: SOFT }) + G.t(470, 76, 'al llegar a 0, se tira', { s: 12, a: 'start', w: 700, c: BAD }) +
      G.title(40, 124, 'TRAMA ETHERNET', ACC_D, 'start') +
      cell(40, 136, 120, 'MAC destino') + cell(160, 136, 120, 'MAC origen') + cell(280, 136, 60, 'tipo') + cell(340, 136, 160, 'datos (el paquete)') + cell(500, 136, 60, 'FCS') +
      G.t(320, 204, 'Ningún campo cuenta saltos: un switch la reenvía igual en la vuelta 1 que en la 1000.', { s: 12.5, w: 700, c: INK })),
  'mac-flap': () =>
    G.svg(262, 'La tabla MAC de SW-Lab1 cambia sin parar el puerto de PC-Lab1, porque sus tramas llegan por los dos cables del bucle',
      G.w([[100, 106], [100, 30]], INK, { sw: 4 }) + G.w([[200, 106], [200, 30]], INK, { sw: 4 }) +
      G.t(88, 40, 'Gi0/1', { f: FONT.m, s: 11.5, w: 700, a: 'end', c: INK }) + G.t(212, 40, 'Gi0/2', { f: FONT.m, s: 11.5, w: 700, a: 'start', c: INK }) +
      G.env(100, 70, WARN) + G.env(200, 70, WARN) + G.w([[100, 84], [100, 96]], WARN, { sw: 2, m: true }) + G.w([[200, 84], [200, 96]], WARN, { sw: 2, m: true }) +
      sbox([150, 130], 'SW-Lab1', '', { w: 160 }) +
      G.t(150, 176, 'la misma trama, por los dos lados', { s: 12, c: SOFT }) +
      G.panel(300, 18, 312, 152) + G.title(456, 42, 'TABLA MAC DE SW-LAB1', INK) +
      [['ahora', 'Gi0/1'], ['un instante después', 'Gi0/2'], ['y otro', 'Gi0/1']].map(([t, p], i) =>
        G.t(318, 74 + i * 32, t, { s: 12, a: 'start', c: MUTE }) + code(440, 74 + i * 32, '0050.56aa.0011', { s: 11.5 }) + code(560, 74 + i * 32, p, { s: 11.5, w: 700, c: i === 1 ? BAD : ACC_D })).join('') +
      darkCode(30, 188, 580, [['%SW_MATM-4-MACFLAP_NOTIF: Host 0050.56aa.0011 in vlan 1', '#f2a541'], ['is flapping between port Gi0/1 and port Gi0/2']])),
  stp: () =>
    G.svg(264, 'Con STP la raíz es SW-Núcleo y el puerto de SW-Lab1 hacia SW-Lab2 queda bloqueado: un árbol sin caminos repetidos',
      net3({ names: TRI_BID, root: 'a', roles: TREE, dash: ['bc'], col: { ab: OK, ac: OK } }) +
      G.hand(320, 252, 'bloqueado: de reserva, no se usa', BAD) +
      G.chip(470, 22, OK, 'el árbol') ),
  bpdu: () =>
    G.svg(262, 'Los campos de una BPDU de configuración: quién es la raíz, el coste hasta ella, quién la manda y por qué puerto',
      G.title(40, 30, 'BPDU DE CONFIGURACIÓN', BP, 'start') + G.t(600, 30, 'a 01:80:c2:00:00:00, cada 2 s', { f: FONT.m, s: 11, a: 'end', c: MUTE }) +
      `<rect x="40" y="44" width="560" height="208" rx="10" fill="${SHEET}" stroke="${LINE}"/>` +
      [
        ['Root ID', '4096.001e.7a4c.1000', 'quién creo que es la raíz'],
        ['Root Path Cost', '4', 'lo que me cuesta llegar'],
        ['Bridge ID', '32768.000c.8512.7f00', 'quién la manda'],
        ['Port ID', '128.2', 'por qué puerto sale'],
        ['Message Age', '1', 'saltos desde la raíz'],
        ['Temporizadores', '20, 2, 15', 'los pone la raíz'],
        ['Flags', 'TC, propuesta…', 'avisos (RSTP usa más)'],
      ].map(([a, b, c], i) => {
        const y = 52 + i * 28;
        return (i < 3 ? `<rect x="46" y="${y}" width="548" height="26" rx="6" fill="${ACC_T}"/>` : '') + G.t(60, y + 18, a, { s: 12.5, w: 700, a: 'start', c: INK }) + code(230, y + 18, b, { s: 12, w: 700, c: i < 3 ? ACC_D : INK }) + G.t(426, y + 18, c, { s: 12, a: 'start', c: SOFT });
      }).join('')),
  bid: () =>
    G.svg(224, 'El Bridge ID ocupa 8 bytes: 4 bits de prioridad, 12 bits con el número de VLAN y los 6 bytes de la MAC',
      G.t(117, 36, '2 bytes', { s: 12, c: MUTE }) + G.t(387, 36, '6 bytes', { s: 12, c: MUTE }) +
      `<rect x="50" y="46" width="45" height="44" fill="#fbf2e4" stroke="${WARN}" stroke-width="1.5"/><rect x="95" y="46" width="90" height="44" fill="#f3eefb" stroke="${BP}" stroke-width="1.5"/><rect x="185" y="46" width="405" height="44" fill="${ACC_T}" stroke="${ACC}" stroke-width="1.5"/>` +
      G.t(72, 72, 'prio', { s: 11.5, w: 700, c: '#8a5a0b' }) + G.t(140, 72, 'VLAN (12 bits)', { s: 11, w: 700, c: BP }) + G.t(387, 73, 'MAC del switch', { s: 13, w: 700, c: ACC_D }) +
      code(50, 118, '32768 + VLAN 1 = 32769', { s: 12, w: 700, c: INK }) + code(330, 118, '000c.8512.7f00', { s: 12, w: 700, c: ACC_D }) +
      G.t(50, 154, 'Valores de prioridad: 0, 4096, 8192 … 61440. Por defecto 32768.', { s: 12.5, a: 'start', c: INK }) +
      darkCode(50, 168, 540, [['Bridge ID  Priority 32769  (priority 32768 sys-id-ext 1)']], 11)),
  raiz: () => {
    const card = (x: number, y: number, n: string, b: string, win: boolean) =>
      `<rect x="${x}" y="${y}" width="180" height="56" rx="10" fill="${SHEET}" stroke="${win ? OK : LINE}" stroke-width="${win ? 3 : 1.3}"/>` + G.t(x + 90, y + 23, n, { f: FONT.d, s: 13.5, w: 700, c: INK }) + code(x + 90, y + 42, b, { s: 11, a: 'middle', c: win ? '#23744d' : SOFT, w: win ? 700 : 400 }) + (win ? pill(x + 150, y, 'RAÍZ', OK) : '');
    return G.svg(236, 'Sin tocar nada gana SW-Lab2 por tener la MAC más baja; con prioridad 4096 gana SW-Núcleo',
      G.t(20, 28, 'Nadie ha tocado nada: empate a 32768, decide la MAC más baja', { s: 12.5, w: 700, a: 'start', c: INK }) +
      card(20, 40, 'SW-Núcleo', '32768.001e.7a4c.1000', false) + card(230, 40, 'SW-Lab1', '32768.0019.aa31.0200', false) + card(440, 40, 'SW-Lab2', '32768.000c.8512.7f00', true) +
      G.t(20, 146, 'SW-Núcleo con prioridad 4096: decide la prioridad', { s: 12.5, w: 700, a: 'start', c: INK }) +
      card(20, 158, 'SW-Núcleo', '4096.001e.7a4c.1000', true) + card(230, 158, 'SW-Lab1', '32768.0019.aa31.0200', false) + card(440, 158, 'SW-Lab2', '32768.000c.8512.7f00', false));
  },
  coste: () =>
    G.svg(246, 'Coste de STP según la velocidad: 100 para 10 Mb/s, 19 para 100 Mb/s, 4 para 1 Gb/s y 2 para 10 Gb/s',
      `<rect x="60" y="22" width="520" height="34" rx="8" fill="${DARK}"/>` +
      G.t(150, 44, 'Velocidad', { s: 13, w: 700, c: '#fff' }) + G.t(330, 44, 'Coste corto (802.1D)', { s: 13, w: 700, c: '#fff' }) + G.t(490, 44, 'Coste largo', { s: 13, w: 700, c: '#fff' }) +
      [['10 Mb/s', '100', '2 000 000'], ['100 Mb/s', '19', '200 000'], ['1 Gb/s', '4', '20 000'], ['10 Gb/s', '2', '2 000']].map(([v, c, l], i) => {
        const y = 60 + i * 34;
        return `<rect x="60" y="${y}" width="520" height="30" rx="6" fill="${i % 2 ? SHEET : '#f6f1e6'}"/>` + G.t(150, y + 20, v, { s: 13, w: 700, c: INK }) + code(330, y + 20, c, { s: 14, w: 700, a: 'middle', c: ACC_D }) + code(490, y + 20, nb(l), { s: 12, a: 'middle', c: SOFT });
      }).join('') +
      G.t(320, 220, 'Más rápido, más barato. El camino a la raíz suma los costes de los puertos por los que entra.', { s: 12.5, w: 700, c: INK }) +
      G.t(320, 238, 'Cisco usa el corto salvo que pongas spanning-tree pathcost method long. El laboratorio, el corto.', { s: 11.5, c: MUTE })),
  'puerto-raiz': () =>
    G.svg(268, 'SW-Docente llega a la raíz por dos cables de 1 Gb/s (4 más 4) en vez del directo de 100 Mb/s (19)',
      net3({ names: { a: ['SW-Núcleo'], b: ['SW-Lab1'], c: ['SW-Docente'] }, root: 'a', roles: { ab: 'D', ba: 'R', ac: 'D', ca: 'A', bc: 'D', cb: 'R' }, dash: ['ac'], col: { ab: OK, bc: OK }, tag: { ab: '1G  coste 4', ac: '100M  coste 19', bc: '1G  coste 4' } }) +
      G.hand(320, 258, '4 + 4 = 8, más barato que 19', OK)),
  designado: () =>
    G.svg(240, 'En el cable entre SW-Lab2 y SW-Lab1 los dos están a coste 4 de la raíz: gana el designado la BID más baja, la de SW-Lab2',
      G.w([[150, 84], [150, 176]], GREY, { sw: 4, d: '9 6' }) +
      sbox([150, 60], 'SW-Lab2', '32768.000c.8512.7f00') + sbox([150, 200], 'SW-Lab1', '32768.0019.aa31.0200') +
      pm([150, 104], 'D') + pm([150, 156], 'A') +
      G.t(176, 134, 'empate: coste 4', { s: 12, w: 700, a: 'start', c: SOFT }) +
      G.panel(320, 24, 296, 186) + G.t(338, 52, 'Desempate, gana el menor:', { s: 13.5, w: 700, a: 'start', c: INK }) +
      ['1. coste hasta la raíz', '2. Bridge ID del que manda', '3. Port ID del que manda', '4. Port ID propio'].map((t, i) => G.t(344, 86 + i * 30, t, { s: 13, a: 'start', c: i === 1 ? ACC_D : INK, w: i === 1 ? 700 : 400 })).join('') +
      G.hand(468, 230, 'aquí decide el paso 2', ACC_D)),
  roles: () =>
    G.svg(236, 'Los cuatro papeles de un puerto: raíz, designado, alternativo y respaldo; el respaldo aparece con dos cables al mismo segmento',
      ([['R', 'Raíz: mi mejor camino a la raíz'], ['D', 'Designado: el que manda en ese cable'], ['A', 'Alternativo: otro camino a la raíz'], ['B', 'Respaldo: otro puerto mío en ese cable']] as [Role, string][]).map(([r, t], i) =>
        pm([52, 50 + i * 46], r) + G.t(74, 55 + i * 46, t, { s: 13, a: 'start', c: INK })).join('') +
      G.t(74, 222, 'A y B no reenvían: esperan su turno.', { s: 12, a: 'start', c: MUTE }) +
      G.w([[490, 83], [490, 182]], INK, { sw: 4 }) + G.w([[550, 83], [550, 182]], GREY, { sw: 4, d: '9 6' }) +
      sbox([520, 60], 'SW-Lab1', '', { w: 150 }) + swmini([520, 200], 150, 'switch sin STP') +
      pm([490, 112], 'D') + pm([550, 112], 'B')),
  estados: () => {
    const x = (s: number) => 50 + s * 10;
    const seg = (a: number, b: number, t: string, fill: string, c: string) => `<rect x="${x(a)}" y="36" width="${x(b) - x(a)}" height="38" fill="${fill}" stroke="#fff" stroke-width="2"/>` + G.t((x(a) + x(b)) / 2, 60, t, { s: 12.5, w: 700, c });
    const yes = (cx: number, cy: number, v: boolean) => (v ? G.ok(cx, cy, 8) : G.bad(cx, cy, 8));
    return G.svg(272, 'Estados de STP clásico: bloqueado hasta 20 s, escuchando 15 s, aprendiendo 15 s y reenviando; qué hace cada uno',
      seg(0, 20, 'Bloqueado (hasta 20 s)', '#eceae4', SOFT) + seg(20, 35, 'Escuchando 15 s', '#fbf2e4', '#8a5a0b') + seg(35, 50, 'Aprendiendo 15 s', ACC_T, ACC_D) + seg(50, 56, 'FWD', OK, '#fff') +
      [0, 20, 35, 50].map((s) => G.t(x(s), 92, s + ' s', { f: FONT.m, s: 11, c: MUTE })).join('') +
      ['oye BPDU', 'aprende MAC', 'reenvía tramas'].map((t, i) => G.t(330 + i * 110, 126, t, { s: 12, w: 700, c: INK })).join('') +
      ([['Bloqueado (blocking)', [1, 0, 0]], ['Escuchando (listening)', [1, 0, 0]], ['Aprendiendo (learning)', [1, 1, 0]], ['Reenviando (forwarding)', [1, 1, 1]], ['Apagado (disabled)', [0, 0, 0]]] as [string, number[]][]).map(([t, v], r) =>
        G.t(60, 152 + r * 24, t, { s: 12.5, a: 'start', c: INK }) + v.map((b, i) => yes(330 + i * 110, 148 + r * 24, !!b)).join('')).join(''));
  },
  temporizadores: () =>
    G.svg(244, 'Los tres temporizadores de STP: hello de 2 s, max age de 20 s y forward delay de 15 s',
      ([['2 s', 'Hello', ['la raíz manda una BPDU', 'cada 2 segundos']], ['20 s', 'Max Age', ['si en 20 s no llega una', 'BPDU buena, se olvida']], ['15 s', 'Forward Delay', ['lo que dura escuchar', 'y otra vez aprender']]] as [string, string, string[]][]).map(([n, t, l], i) => {
        const x = 20 + i * 210;
        return `<rect x="${x}" y="24" width="180" height="170" rx="12" fill="${SHEET}" stroke="${LINE}"/>` + G.t(x + 90, 80, n, { f: FONT.d, s: 36, w: 800, c: i === 0 ? BP : i === 1 ? BAD : WARN }) + G.t(x + 90, 112, t, { f: FONT.d, s: 15, w: 700, c: INK }) + G.t(x + 90, 146, l, { s: 12, c: SOFT });
      }).join('') +
      G.t(320, 226, 'Los decide la raíz y viajan dentro de su BPDU. Mejor no tocarlos.', { s: 12.5, w: 700, c: INK })),
  fallo: () => {
    const X = (s: number) => 230 + s * 7.2;
    const bar = (y: number, segs: [number, string, string][], tot: string) => {
      let t = 0;
      return segs.map(([d, fill, lab]) => {
        const r = `<rect x="${X(t)}" y="${y}" width="${Math.max(3, d * 7.2)}" height="30" fill="${fill}" stroke="#fff" stroke-width="2"/>` + (lab ? G.t(X(t) + (d * 7.2) / 2, y + 20, lab, { s: 12, w: 700, c: '#fff' }) : '');
        t += d;
        return r;
      }).join('') + G.t(X(t) + 8, y + 20, tot, { f: FONT.m, s: 12.5, w: 700, a: 'start', c: INK });
    };
    return G.svg(230, 'Tiempo sin red tras un fallo: 30 s si el cable caído es del propio switch, 50 s si es de otro, menos de 1 s con RSTP',
      G.t(30, 54, 'Cae mi propio cable', { s: 12.5, w: 700, a: 'start', c: INK }) + G.t(30, 70, 'STP', { s: 11.5, a: 'start', c: MUTE }) + bar(40, [[15, WARN, '15'], [15, ACC, '15']], '30 s') +
      G.t(30, 114, 'Cae un cable de otro', { s: 12.5, w: 700, a: 'start', c: INK }) + G.t(30, 130, 'STP', { s: 11.5, a: 'start', c: MUTE }) + bar(100, [[20, GREY, 'max age 20'], [15, WARN, '15'], [15, ACC, '15']], '50 s') +
      G.t(30, 174, 'Cualquiera de los dos', { s: 12.5, w: 700, a: 'start', c: INK }) + G.t(30, 190, 'RSTP', { s: 11.5, a: 'start', c: MUTE }) + bar(160, [[0.6, OK, '']], 'menos de 1 s') +
      [0, 10, 20, 30, 40, 50].map((s) => G.t(X(s), 220, s + ' s', { f: FONT.m, s: 10.5, c: MUTE })).join(''));
  },
  tcn: () =>
    G.svg(268, 'Cuando cambia el árbol, el switch avisa a la raíz con una TCN y la raíz avisa a todos para que vacíen pronto sus tablas MAC',
      net3({ names: TRI, root: 'a', roles: TREE, dash: ['bc'] }) +
      G.w([[84, 160], [206, 58]], BP, { sw: 2.5, m: true }) + G.t(112, 100, 'TCN', { f: FONT.m, s: 12.5, w: 700, c: BP }) +
      G.w([[240, 86], [118, 186]], BP, { sw: 2.5, m: true }) + G.t(196, 156, 'TC', { f: FONT.m, s: 12.5, w: 700, c: BP }) +
      G.w([[414, 60], [544, 168]], BP, { sw: 2.5, m: true }) + G.t(534, 104, 'TC', { f: FONT.m, s: 12.5, w: 700, c: BP }) +
      G.t(150, 254, 'un PC se apaga en Gi0/5', { s: 12, w: 700, c: BAD }) +
      pill(490, 254, 'tabla MAC: de 300 s a 15 s', BP)),
  rstp: () =>
    G.svg(250, 'Diferencias entre STP clásico y RSTP: estados, puerto de reserva, forma de ponerse de acuerdo y tiempo tras un fallo',
      `<rect x="20" y="20" width="600" height="32" rx="8" fill="${DARK}"/>` + G.t(290, 41, 'STP (802.1D)', { s: 13, w: 700, c: '#fff' }) + G.t(515, 41, 'RSTP (802.1w)', { s: 13, w: 700, c: '#fff' }) +
      [
        ['Estados', 'blk, lis, lrn, fwd', 'discarding, lrn, fwd'],
        ['Plan B', 'bloqueado, sin preparar', 'alternativo, listo'],
        ['Acuerdo', 'esperar temporizadores', 'propuesta y acuerdo'],
        ['BPDU', 'las origina la raíz', 'cada switch, cada 2 s'],
        ['Sin BPDU', 'caduca a los 20 s', 'caduca a los 6 s'],
        ['Tras un fallo', '30 a 50 s', 'menos de 1 s'],
      ].map(([a, b, c], i) => {
        const y = 56 + i * 30;
        const last = i === 5;
        return `<rect x="20" y="${y}" width="600" height="28" rx="6" fill="${last ? '#edf7f1' : i % 2 ? SHEET : '#f6f1e6'}"/>` + G.t(34, y + 19, a, { s: 12.5, w: 700, a: 'start', c: INK }) + G.t(290, y + 19, nb(b), { s: 12, c: last ? BAD : SOFT, w: last ? 700 : 400 }) + G.t(515, y + 19, nb(c), { s: 12, c: last ? '#23744d' : INK, w: last ? 700 : 400 });
      }).join('') +
      G.t(320, 244, 'En Cisco: spanning-tree mode rapid-pvst. Habla STP clásico con quien no sepa RSTP.', { s: 12, c: MUTE })),
  propuesta: () =>
    G.svg(272, 'RSTP: el designado manda una propuesta, el otro switch bloquea sus demás puertos, contesta con un acuerdo y los dos reenvían al momento',
      G.w([[170, 74], [170, 236]], GREY, { sw: 2, d: '5 5' }) + G.w([[470, 74], [470, 236]], GREY, { sw: 2, d: '5 5' }) +
      sbox([170, 50], 'SW-Núcleo', 'designado') + sbox([470, 50], 'SW-Lab1', 'puerto raíz') +
      G.w([[172, 104], [466, 104]], BP, { sw: 2.5, m: true }) + G.t(320, 96, 'Propuesta: «soy tu designado»', { s: 12.5, w: 700, c: BP }) +
      `<rect x="380" y="126" width="180" height="34" rx="8" fill="#fff" stroke="${WARN}" stroke-width="1.8"/>` + G.t(470, 148, 'sync: bloquea los demás', { s: 12, w: 700, c: '#8a5a0b' }) +
      G.w([[468, 192], [174, 192]], BP, { sw: 2.5, m: true }) + G.t(320, 184, 'Acuerdo: «adelante»', { s: 12.5, w: 700, c: BP }) +
      pill(320, 226, 'los dos reenvían ya, sin esperar 30 s', OK) +
      G.hand(320, 262, 'y SW-Lab1 repite con los switches de abajo', ACC_D, { s: 17 })),
  pvst: () => {
    const at = (ox: number): Record<K, P> => ({ a: [ox + 80, 70], b: [ox + 240, 70], c: [ox + 160, 196] });
    const N = { a: ['SW-Dist1'], b: ['SW-Dist2'], c: ['SW-Acceso'] } as Record<K, [string, string?]>;
    const f = { ab: 0.4, ac: 0.32, bc: 0.32 };
    return G.svg(262, 'PVST+: en la VLAN 10 la raíz es SW-Dist1 y se bloquea el cable a SW-Dist2; en la VLAN 20 al revés, así se usan los dos',
      G.title(160, 22, 'VLAN 10', '#2b4f9e') + G.title(480, 22, 'VLAN 20', '#23744d') +
      net3({ at: at(0), names: N, root: 'a', w: 100, f, roles: { ab: 'D', ba: 'R', ac: 'D', ca: 'R', bc: 'D', cb: 'A' }, dash: ['bc'], col: { ac: '#2b4f9e', ab: '#2b4f9e' } }) +
      net3({ at: at(320), names: N, root: 'b', w: 100, f, roles: { ab: 'R', ba: 'D', bc: 'D', cb: 'R', ac: 'D', ca: 'A' }, dash: ['ac'], col: { bc: '#23744d', ab: '#23744d' } }) +
      G.hand(320, 252, 'cada VLAN bloquea un cable distinto: se usan los dos', ACC_D, { s: 18 }));
  },
  portfast: () => {
    const X = (s: number) => 140 + s * 13;
    return G.svg(246, 'Sin PortFast el puerto de un PC tarda 30 s y el DHCP se rinde; con PortFast reenvía al momento',
      G.t(20, 66, 'Sin PortFast', { s: 13, w: 700, a: 'start', c: INK }) +
      `<rect x="${X(0)}" y="46" width="${15 * 13}" height="30" fill="#fbf2e4" stroke="#fff" stroke-width="2"/><rect x="${X(15)}" y="46" width="${15 * 13}" height="30" fill="${ACC_T}" stroke="#fff" stroke-width="2"/><rect x="${X(30)}" y="46" width="${5 * 13}" height="30" fill="${OK}"/>` +
      G.t(X(7.5), 66, 'escucha 15 s', { s: 12, w: 700, c: '#8a5a0b' }) + G.t(X(22.5), 66, 'aprende 15 s', { s: 12, w: 700, c: ACC_D }) + G.t(X(32.5), 66, 'FWD', { s: 11.5, w: 700, c: '#fff' }) +
      [0, 4, 12].map((s) => G.bad(X(s) + 8, 96, 8)).join('') + G.t(X(0), 124, 'DHCP DISCOVER sin respuesta…', { s: 12, a: 'start', c: BAD }) + pill(X(24), 98, '169.254.x.x', BAD) +
      G.t(20, 170, 'Con PortFast', { s: 13, w: 700, a: 'start', c: INK }) +
      `<rect x="${X(0)}" y="150" width="${35 * 13}" height="30" fill="${OK}"/>` + G.t(X(17.5), 170, 'reenvía desde el primer segundo', { s: 12.5, w: 700, c: '#fff' }) +
      G.ok(X(0) + 8, 200, 8) + G.t(X(0) + 22, 204, 'DHCP: 10.34.20.20', { f: FONT.m, s: 11.5, a: 'start', w: 700, c: '#23744d' }) +
      [0, 15, 30].map((s) => G.t(X(s), 236, s + ' s', { f: FONT.m, s: 11, c: MUTE })).join(''));
  },
  bpduguard: () =>
    G.svg(254, 'Un switch del alumno manda una BPDU a SW-Lab1 Gi0/6 con BPDU Guard: el puerto pasa a err-disabled',
      G.w([[150, 93], [150, 182]], GREY, { sw: 4, d: '9 6' }) +
      sbox([150, 70], 'SW-Lab1', 'Gi0/6: BPDU Guard') + swmini([150, 200], 150, 'switch del alumno') +
      G.env(150, 150, BP) + G.w([[166, 150], [166, 130]], BP, { sw: 2, m: true }) + G.t(186, 154, 'BPDU', { f: FONT.m, s: 11.5, w: 700, a: 'start', c: BP }) +
      pm([150, 112], '!') + G.t(40, 116, 'err-disabled', { f: FONT.m, s: 11.5, w: 700, a: 'start', c: BAD }) +
      darkCode(290, 34, 330, [['%SPANTREE-2-BLOCK_BPDUGUARD:', '#f2a541'], ['Received BPDU on port Gi0/6 with'], ['BPDU Guard enabled. Disabling port.'], ['%PM-4-ERR_DISABLE:', '#f2a541'], ['bpduguard error detected on Gi0/6,'], ['putting Gi0/6 in err-disable state']]) +
      G.t(320, 244, 'Para recuperarlo: quita la causa y haz shutdown y no shutdown.', { s: 12.5, w: 700, c: INK })),
  rootguard: () =>
    G.svg(258, 'Root Guard en SW-Lab1: un switch nuevo con prioridad 0 intenta ser la raíz y el puerto queda en root-inconsistent',
      G.w([[130, 83], [130, 177]], OK, { sw: 4 }) + G.w([[196, 200], [404, 200]], GREY, { sw: 4, d: '9 6' }) +
      sbox([130, 60], 'SW-Núcleo', '4096', { root: true }) + sbox([130, 200], 'SW-Lab1') + sbox([470, 200], 'Switch nuevo', 'prioridad 0', { hl: BAD }) +
      G.env(330, 200, BP, 'raíz: prioridad 0', { pf: BP }) + pm([226, 200], '!') + pill(256, 238, 'root-inconsistent', BAD) +
      G.t(300, 44, 'Root Guard, en SW-Lab1 Gi0/8:', { s: 13, w: 700, a: 'start', c: INK }) +
      G.t(300, 68, ['si llega una BPDU que se cree mejor raíz,', 'el puerto se bloquea (root-inconsistent).', 'Cuando deja de llegar, vuelve solo.'], { s: 12.5, a: 'start', c: SOFT })),
  buenas: () =>
    G.svg(236, 'Lista de buenas prácticas de STP con sus órdenes',
      [
        [1, 'La raíz, elegida a mano', 'spanning-tree vlan 1 root primary'],
        [1, 'Y una raíz de reserva', 'spanning-tree vlan 1 root secondary'],
        [1, 'RSTP en todos los switches', 'spanning-tree mode rapid-pvst'],
        [1, 'PortFast en puertos de equipos', 'spanning-tree portfast'],
        [1, 'BPDU Guard en esos mismos', 'spanning-tree bpduguard enable'],
        [0, 'Nunca apagar STP para «arreglar»', 'no spanning-tree vlan 1'],
      ].map(([ok, t, c], i) => {
        const y = 34 + i * 33;
        return (ok ? G.ok(34, y - 4, 10) : G.bad(34, y - 4, 10)) + G.t(54, y + 1, t as string, { s: 13, a: 'start', w: 700, c: ok ? INK : BAD }) + code(320, y + 1, c as string, { s: 11.5, c: ok ? ACC_D : BAD, w: 700 });
      }).join('')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['El problema: los bucles', 'Cómo se construye el árbol', 'Estados y tiempos', 'RSTP y PVST+', 'Proteger los bordes'],
  items: [
    {
      id: 'redundancia', sec: 0, t: 'Redundancia: cables de sobra', s: 'Unir los switches por más de un camino para que un cable roto no deje a nadie sin red.',
      cap: 'Se corta un cable y el tráfico sigue por el otro lado.',
      b: `<p>En una red pequeña basta con una estrella: un switch central y el resto colgando. Pero si se rompe un cable o se apaga un switch, todo lo que hay detrás se queda sin red.</p>
      <p>Por eso en las redes de verdad los switches se unen con <b>caminos de sobra</b>: un triángulo, un anillo, dos cables a dos switches del núcleo. A eso se le llama <b>redundancia</b>.</p>
      <p>El problema es que, en Ethernet, dos caminos entre los mismos puntos forman un <b>bucle</b>, y un bucle sin control tumba la red entera.</p>`,
      k: ['Redundancia: más de un camino.', 'Un fallo no deja a nadie aislado.', 'Pero forma un bucle.'],
      net: 'En la universidad, cada edificio suele tener dos cables al núcleo: uno por cada lado del campus.',
      rel: ['tormenta', 'stp'], les: 0, dg: DG.redundancia,
    },
    {
      id: 'tormenta', sec: 0, t: 'Tormenta de broadcast', s: 'En un bucle, cada broadcast se copia sin fin y acaba llenando todos los cables.',
      cap: 'Un broadcast da vueltas al triángulo en los dos sentidos.',
      b: `<p>Un switch manda los broadcast (como el ARP que hay antes de cada ping) por <b>todos</b> sus puertos menos por el que entró. En un triángulo, la copia que sale hacia la izquierda vuelve por la derecha, y la de la derecha vuelve por la izquierda.</p>
      <p>Esas copias no desaparecen nunca. Cada broadcast nuevo se suma a los que ya circulan, y en segundos los cables van al <b>100 %</b> y los switches no dan abasto. Los PC reciben miles de copias, el ping no contesta y la red se cae.</p>`,
      k: ['El broadcast sale por todos los puertos.', 'En un bucle vuelve al punto de partida.', 'Se suma y no muere: tormenta.'],
      err: 'Pensar que una tormenta se arregla sola: no, hay que romper el bucle (o encender STP).',
      rel: ['redundancia', 'sin-ttl', 'mac-flap'], les: 0, dg: DG.tormenta,
    },
    {
      id: 'sin-ttl', sec: 0, t: 'Ethernet no tiene TTL', s: 'El paquete IP muere a los 64 saltos; la trama Ethernet puede dar vueltas para siempre.',
      cap: 'IP lleva un contador de saltos. Ethernet no.',
      b: `<p>En el módulo 7 viste el <b>TTL</b>: cada router le resta 1 y, si llega a 0, tira el paquete. Así un error de rutas no deja paquetes dando vueltas eternamente.</p>
      <p>La cabecera Ethernet no tiene nada parecido: MAC de destino, MAC de origen, tipo, datos y la comprobación (FCS). Un switch no cambia nada al reenviarla. Por eso, en capa 2, un bucle es un problema de verdad: <b>nada</b> lo detiene.</p>`,
      k: ['IP: el TTL baja en cada router.', 'Ethernet: sin contador.', 'La trama no muere sola.'],
      rel: ['tormenta'], les: 0, dg: DG['sin-ttl'],
    },
    {
      id: 'mac-flap', sec: 0, t: 'La tabla MAC se vuelve loca', s: 'Con un bucle, la MAC de un PC aparece ahora por un puerto y al instante por otro.',
      cap: 'La misma MAC salta de Gi0/1 a Gi0/2 sin parar.',
      b: `<p>El switch aprende las MAC mirando el <b>origen</b> de cada trama que entra (módulo 6). En un bucle, la trama de PC-Lab1 le llega por un cable y, un instante después, por el otro. Cada vez apunta un puerto distinto.</p>
      <p>Esto se llama <b>MAC flapping</b>, y los switches Cisco lo avisan con <code>%SW_MATM-4-MACFLAP_NOTIF</code>. Si ves ese mensaje, busca un bucle.</p>`,
      k: ['Aprende por el origen.', 'En un bucle llega por dos sitios.', 'MACFLAP: señal de bucle.'],
      net: 'Uno de los primeros síntomas de un bucle en un laboratorio: los switches llenan el registro de MACFLAP y los PC van a tirones.',
      rel: ['tormenta', 'bpduguard'], les: 0, dg: DG['mac-flap'],
    },
    {
      id: 'stp', sec: 1, t: 'Qué hace Spanning Tree', s: 'Los switches se ponen de acuerdo para usar un árbol: un solo camino entre cada par, y el resto en reserva.',
      cap: 'Raíz en el núcleo y un puerto bloqueado: un árbol.',
      b: `<p><b>Spanning Tree</b> (STP, IEEE 802.1D) deja todos los cables enchufados, pero bloquea por software los puertos justos para que no quede ningún bucle. Lo que queda es un <b>árbol</b>: desde cualquier switch hay un único camino hasta cualquier otro.</p>
      <p>Para construirlo, los switches: <b>1)</b> eligen un switch <b>raíz</b>; <b>2)</b> cada uno busca su camino más barato hasta ella (su <b>puerto raíz</b>); <b>3)</b> en cada cable eligen quién manda (el <b>designado</b>); y <b>4)</b> lo que sobra, se bloquea.</p>
      <p>Si un cable del árbol se rompe, un puerto bloqueado se activa y la red sigue.</p>`,
      k: ['Raíz, puerto raíz, designado.', 'Lo demás, bloqueado.', 'Si algo cae, se recalcula.'],
      rel: ['bpdu', 'raiz', 'roles'], les: 1, dg: DG.stp,
    },
    {
      id: 'bpdu', sec: 1, t: 'La BPDU', s: 'La trama con la que los switches hablan de STP: quién es la raíz, cuánto cuesta llegar y quién la manda.',
      cap: 'Los campos de una BPDU.',
      b: `<p>Los switches no adivinan el árbol: se lo cuentan con <b>BPDU</b> (Bridge Protocol Data Unit). Van a una MAC multicast especial, <code>01:80:c2:00:00:00</code>, que los switches escuchan y no reenvían como una trama más.</p>
      <p>Lo importante de una BPDU es: <b>quién creo que es la raíz</b>, <b>cuánto me cuesta llegar a ella</b> y <b>quién soy yo</b> (y por qué puerto la mando). Con eso, cada switch compara lo que oye por cada puerto y decide.</p>
      <p>La raíz las manda cada 2 s (hello). Un puerto bloqueado las sigue <b>oyendo</b>: así sabe que el camino principal sigue vivo.</p>`,
      k: ['BPDU: el idioma de STP.', 'Raíz, coste, emisor.', 'Cada 2 segundos.'],
      rel: ['bid', 'temporizadores', 'designado'], les: 5, dg: DG.bpdu,
    },
    {
      id: 'bid', sec: 1, t: 'El Bridge ID', s: 'Prioridad más MAC. Lo más bajo gana. La prioridad va de 4096 en 4096.',
      cap: 'Los 8 bytes del Bridge ID.',
      b: `<p>Cada switch tiene un <b>Bridge ID</b> (BID): su <b>prioridad</b> seguida de su <b>MAC</b>. Por defecto la prioridad es <b>32768</b>.</p>
      <p>Con PVST+ (un árbol por VLAN) los 12 bits bajos de la prioridad llevan el número de VLAN. Por eso solo puedes elegir <b>múltiplos de 4096</b> y por eso <code>show spanning-tree</code> dice <code>Priority 32769</code> en la VLAN 1: 32768 + 1.</p>`,
      k: ['BID = prioridad + MAC.', 'Por defecto 32768.', 'Múltiplos de 4096.'],
      err: 'Poner prioridad 100 o 5000: la CLI lo rechaza con «Bridge Priority must be in increments of 4096».',
      rel: ['raiz', 'pvst'], les: 2, dg: DG.bid,
    },
    {
      id: 'raiz', sec: 1, t: 'La elección de la raíz', s: 'Gana el Bridge ID más bajo: primero la prioridad, y si empatan, la MAC.',
      cap: 'Sin tocar, gana la MAC. Con prioridad, ganas tú.',
      b: `<p>Al arrancar, cada switch se cree la raíz y lo dice en sus BPDU. En cuanto oye una BPDU con una raíz <b>mejor</b> (BID más bajo), deja de anunciarse y pasa a repetir la del otro. En unos segundos todos están de acuerdo.</p>
      <p>Si nadie toca nada, todas las prioridades son 32768 y decide la <b>MAC más baja</b>, que suele ser la del switch <b>más viejo</b>. Ese switch puede estar en una esquina de la red, y entonces todo el tráfico da rodeos.</p>
      <p>Lo correcto es elegirla a mano: <code>spanning-tree vlan 1 root primary</code> en el núcleo (o la prioridad 4096 o 24576) y <code>root secondary</code> en el de reserva (28672).</p>`,
      k: ['Gana el BID más bajo.', 'Sin tocar: el más viejo.', 'Elige tú: root primary.'],
      net: 'Ese switch viejo de 100 Mb/s que nadie quita del laboratorio puede acabar de raíz de toda la facultad.',
      rel: ['bid', 'buenas'], les: 3, dg: DG.raiz,
    },
    {
      id: 'coste', sec: 1, t: 'El coste de un puerto', s: 'Cada puerto cuesta según su velocidad. Más rápido, más barato.',
      cap: 'Costes cortos y largos de cada velocidad.',
      b: `<p>STP no cuenta saltos: suma <b>costes</b>. Cada puerto tiene un coste que sale de su velocidad: 1 Gb/s cuesta <b>4</b>, 100 Mb/s cuesta <b>19</b>, 10 Gb/s cuesta <b>2</b>.</p>
      <p>La raíz manda sus BPDU con coste 0. Cada switch le suma el coste del puerto <b>por el que la recibe</b> y la reenvía con el total. Así cada uno sabe lo que le cuesta llegar.</p>
      <p>Se puede fijar a mano con <code>spanning-tree cost</code> en la interfaz, por ejemplo para que el tráfico evite un camino aunque sea rápido.</p>`,
      k: ['1G = 4, 100M = 19.', 'Suma el que recibe.', 'Se puede cambiar a mano.'],
      rel: ['puerto-raiz', 'designado'], les: 4, dg: DG.coste,
    },
    {
      id: 'puerto-raiz', sec: 1, t: 'El puerto raíz', s: 'En cada switch (menos la raíz), el puerto con el camino más barato hacia la raíz.',
      cap: 'Dos cables rápidos ganan a uno lento.',
      b: `<p>Cada switch que no es la raíz elige <b>un puerto raíz</b>: el que le da el menor coste total. Si empatan, gana el que recibe la BPDU del switch con <b>menor BID</b>, y luego el de menor número de puerto.</p>
      <p>Ojo: el camino más corto no es el de menos saltos. Un cable directo de 100 Mb/s (19) pierde contra dos cables de 1 Gb/s (4 + 4 = 8).</p>`,
      k: ['Uno por switch.', 'El de menor coste total.', 'No cuenta saltos.'],
      rel: ['coste', 'designado'], les: 4, dg: DG['puerto-raiz'],
    },
    {
      id: 'designado', sec: 1, t: 'Puerto designado y desempates', s: 'En cada cable, un puerto manda las BPDU: el del switch más cerca de la raíz.',
      cap: 'Mismo coste: decide el Bridge ID.',
      b: `<p>En cada cable entre switches hay <b>un puerto designado</b>: el que reenvía hacia ese cable y manda las BPDU por él. Todos los puertos de la raíz son designados.</p>
      <p>Si los dos extremos están al mismo coste de la raíz, se desempata en este orden: <b>1)</b> coste hasta la raíz, <b>2)</b> Bridge ID del que manda, <b>3)</b> Port ID del que manda, <b>4)</b> Port ID propio.</p>
      <p>Un puerto que no es raíz ni designado se <b>bloquea</b>.</p>`,
      k: ['Un designado por cable.', 'Empate: BID más bajo.', 'Lo que sobra, bloqueado.'],
      rel: ['puerto-raiz', 'roles'], les: 5, dg: DG.designado,
    },
    {
      id: 'roles', sec: 1, t: 'Los papeles de un puerto', s: 'Raíz, designado, alternativo y respaldo. Los dos últimos esperan su turno.',
      cap: 'Los cuatro papeles. El respaldo sale con dos cables al mismo segmento.',
      b: `<ul><li><b>Raíz (R)</b>: el mejor camino a la raíz.</li><li><b>Designado (D)</b>: el que manda en ese cable.</li><li><b>Alternativo (A)</b>: otro camino a la raíz, de reserva. Es el que bloquea el bucle.</li><li><b>Respaldo (B)</b>: un segundo puerto del mismo switch en el mismo segmento, por ejemplo con dos cables a un switch sin STP.</li></ul>
      <p>Los nombres alternativo y respaldo son de RSTP. En STP clásico los dos se llaman simplemente «bloqueado».</p>`,
      k: ['R y D reenvían.', 'A y B, de reserva.', 'B: dos cables al mismo sitio.'],
      rel: ['designado', 'rstp', 'bpduguard'], les: 5, dg: DG.roles,
    },
    {
      id: 'estados', sec: 2, t: 'Los estados del puerto', s: 'Antes de reenviar, el puerto escucha 15 s y aprende otros 15.',
      cap: 'De bloqueado a reenviando en STP clásico.',
      b: `<p>En STP clásico un puerto no pasa de golpe a reenviar. Va por fases:</p>
      <ul><li><b>Bloqueado</b>: solo oye BPDU.</li><li><b>Escuchando</b> (15 s): manda y oye BPDU para asegurarse de que no abre un bucle.</li><li><b>Aprendiendo</b> (15 s): ya aprende MAC, para no inundar al empezar, pero aún no reenvía.</li><li><b>Reenviando</b>: tráfico normal.</li></ul>
      <p>Por eso un cambio cuesta, como mínimo, <b>30 segundos</b> sin red.</p>`,
      k: ['Escuchar 15 s.', 'Aprender 15 s.', 'Mínimo 30 s.'],
      rel: ['temporizadores', 'fallo', 'portfast'], les: 6, dg: DG.estados,
    },
    {
      id: 'temporizadores', sec: 2, t: 'Los temporizadores', s: 'Hello 2 s, Max Age 20 s y Forward Delay 15 s. Los pone la raíz.',
      cap: 'Los tres tiempos de STP.',
      b: `<ul><li><b>Hello (2 s)</b>: cada cuánto manda la raíz una BPDU.</li><li><b>Max Age (20 s)</b>: cuánto guarda un switch la última BPDU buena si dejan de llegar. Pasado ese tiempo, la da por muerta.</li><li><b>Forward Delay (15 s)</b>: lo que dura escuchar y, después, aprender.</li></ul>
      <p>Están pensados para una red de hasta 7 switches de diámetro. Bajarlos acelera STP clásico, pero es arriesgado: para ir rápido se usa RSTP.</p>`,
      k: ['Hello: 2 s.', 'Max Age: 20 s.', 'Forward Delay: 15 s.'],
      rel: ['estados', 'fallo'], les: 7, dg: DG.temporizadores,
    },
    {
      id: 'fallo', sec: 2, t: 'Fallo directo e indirecto', s: 'Si el cable caído es tuyo, 30 s. Si es de otro switch, 50 s.',
      cap: 'Segundos sin red según dónde cae el cable.',
      b: `<p>Si se cae el cable del <b>puerto raíz</b> de un switch, ese switch se entera al instante (no hay luz) y su puerto alternativo empieza a escuchar y aprender: <b>30 s</b>.</p>
      <p>Pero si el cable que se cae es de <b>otro</b> switch, el que tiene el puerto bloqueado no ve nada raro. Sigue guardando la última BPDU buena hasta que caduca (<b>Max Age, 20 s</b>) y luego hace los 30 s: <b>50 s</b> en total.</p>
      <p>Con RSTP, menos de un segundo en los dos casos.</p>`,
      k: ['Directo: 30 s.', 'Indirecto: 20 + 30 = 50 s.', 'RSTP: menos de 1 s.'],
      net: 'Un corte de 50 s tumba las videollamadas y las sesiones SSH. Por eso hoy se usa RSTP en todas partes.',
      rel: ['estados', 'rstp'], les: 7, dg: DG.fallo,
    },
    {
      id: 'tcn', sec: 2, t: 'Aviso de cambio (TCN)', s: 'Cuando cambia el árbol, las tablas MAC se vacían antes para no mandar tramas por el camino viejo.',
      cap: 'Una TCN sube a la raíz y la raíz avisa a todos.',
      b: `<p>Cuando un puerto cambia de estado, las tablas MAC se quedan apuntando a caminos que ya no existen. Las entradas duran <b>300 s</b>: demasiado.</p>
      <p>En STP clásico, el switch que detecta el cambio manda una <b>TCN</b> hacia la raíz. La raíz contesta marcando sus BPDU con el aviso <b>TC</b> y todos acortan la vida de sus tablas MAC a 15 s. En RSTP, el que detecta el cambio avisa directamente y las tablas se vacían al momento.</p>
      <p>Por eso, tras un cambio, verás algunas tramas inundadas: el switch vuelve a aprender.</p>`,
      k: ['El árbol cambia: tablas viejas.', 'TCN a la raíz, TC a todos.', 'Las MAC se aprenden de nuevo.'],
      err: 'Un PC sin PortFast que se enciende y apaga causa un cambio de topología cada vez. Otra razón para PortFast.',
      rel: ['fallo', 'portfast'], les: 6, dg: DG.tcn,
    },
    {
      id: 'rstp', sec: 3, t: 'RSTP: el árbol rápido', s: 'La versión moderna (802.1w): mismo árbol, pero converge en menos de un segundo.',
      cap: 'STP clásico frente a RSTP.',
      b: `<p><b>RSTP</b> construye el mismo árbol con las mismas reglas, pero cambia cómo reacciona:</p>
      <ul><li>El puerto <b>alternativo</b> ya está calculado: si cae el puerto raíz, pasa a reenviar al momento.</li><li>Entre dos switches unidos punto a punto se ponen de acuerdo con <b>propuesta y acuerdo</b>, sin esperar temporizadores.</li><li>Cada switch manda BPDU cada 2 s, así que se detecta un vecino muerto en 6 s.</li></ul>
      <p>En Cisco se activa con <code>spanning-tree mode rapid-pvst</code>. Si un switch no sabe RSTP, habla con él en STP clásico (pero ese tramo vuelve a ser lento).</p>`,
      k: ['Mismo árbol, menos espera.', 'Alternativo listo.', 'rapid-pvst en Cisco.'],
      rel: ['propuesta', 'fallo', 'roles'], les: 8, dg: DG.rstp,
    },
    {
      id: 'propuesta', sec: 3, t: 'Propuesta y acuerdo', s: 'Cómo dos switches con RSTP se ponen de acuerdo en milisegundos.',
      cap: 'Propuesta, sync y acuerdo.',
      b: `<p>Cuando un puerto designado de RSTP se enciende, manda una BPDU con el aviso <b>propuesta</b>: «quiero reenviar por aquí».</p>
      <p>El vecino, antes de aceptar, bloquea sus demás puertos que no son de borde (<b>sync</b>), para que no pueda formarse un bucle mientras tanto. Entonces contesta con un <b>acuerdo</b> y los dos puertos reenvían al momento. Luego el vecino repite lo mismo con los suyos, y la ola baja por el árbol.</p>
      <p>Solo funciona en enlaces <b>punto a punto</b> (dúplex completo, un switch a cada lado). Con un hub o un switch sin STP en medio, vuelven los temporizadores.</p>`,
      k: ['Propuesta: quiero reenviar.', 'Sync: bloqueo lo demás.', 'Acuerdo: adelante.'],
      rel: ['rstp', 'portfast'], les: 8, dg: DG.propuesta,
    },
    {
      id: 'pvst', sec: 3, t: 'PVST+: un árbol por VLAN', s: 'Cisco calcula un árbol en cada VLAN. Con raíces distintas se usan todos los cables.',
      cap: 'Dos VLAN, dos raíces, dos cables bloqueados distintos.',
      b: `<p>Con <b>PVST+</b> (y su versión rápida, Rapid PVST+) cada VLAN tiene su propio árbol, con su propia raíz. Por eso el número de VLAN va dentro de la prioridad.</p>
      <p>Si pones la raíz de la VLAN 10 en un switch del núcleo y la de la VLAN 20 en el otro, cada VLAN bloquea un cable distinto y los dos uplinks <b>llevan tráfico</b>. Se reparte la carga sin perder la redundancia.</p>
      <p>El estándar abierto que agrupa VLAN en pocos árboles se llama <b>MSTP</b> (802.1s).</p>`,
      k: ['Un árbol por VLAN.', 'Raíces distintas: se reparte.', 'MSTP: la versión estándar.'],
      rel: ['bid', 'raiz'], les: 3, dg: DG.pvst,
    },
    {
      id: 'portfast', sec: 4, t: 'PortFast (puerto de borde)', s: 'Un puerto donde solo hay un equipo reenvía al momento, sin escuchar ni aprender.',
      cap: 'El mismo PC, con y sin PortFast.',
      b: `<p>Al enchufar un PC, el switch no sabe si al otro lado hay un PC o un switch. Por si acaso, pasa por escuchar y aprender: <b>30 s</b> sin red. Con RSTP también, porque un PC no contesta a las propuestas.</p>
      <p>En esos 30 s el PC pide IP por DHCP, nadie le contesta y se pone una <code>169.254.x.x</code>. <b>PortFast</b> (en RSTP, puerto <i>edge</i>) le dice al switch: «aquí solo hay un equipo, reenvía ya».</p>
      <p>Va en los puertos de PC, impresoras y servidores. <b>Nunca</b> en un cable entre switches.</p>`,
      k: ['Puerto de equipo: 30 s.', 'PortFast: al momento.', 'Nunca entre switches.'],
      err: 'Poner PortFast en un uplink. Si llega una BPDU deja de ser borde, pero mientras tanto puede abrir un bucle.',
      rel: ['bpduguard', 'estados', 'buenas'], les: 9, dg: DG.portfast,
    },
    {
      id: 'bpduguard', sec: 4, t: 'BPDU Guard', s: 'Si a un puerto de equipo le llega una BPDU, hay un switch donde no debe: se apaga.',
      cap: 'Llega una BPDU y el puerto pasa a err-disabled.',
      b: `<p>En un puerto con PortFast solo debería haber un equipo, y los equipos no mandan BPDU. Si llega una, alguien ha enchufado un switch (o un PC con un puente mal hecho).</p>
      <p><b>BPDU Guard</b> apaga ese puerto en el acto: estado <b>err-disabled</b>. Se recupera a mano: quita lo que no debe estar ahí y haz <code>shutdown</code> y <code>no shutdown</code>. Si no quitas la causa, volverá a apagarse.</p>
      <p>Se activa con <code>spanning-tree bpduguard enable</code> en la interfaz, o en todos los puertos PortFast con <code>spanning-tree portfast bpduguard default</code>.</p>`,
      k: ['Puerto de equipo + BPDU = apagado.', 'err-disabled.', 'shutdown y no shutdown.'],
      net: 'El clásico: un alumno trae un switch de casa para tener más enchufes y lo conecta con dos cables a la pared.',
      rel: ['portfast', 'rootguard', 'buenas'], les: 10, dg: DG.bpduguard,
    },
    {
      id: 'rootguard', sec: 4, t: 'Root Guard y BPDU Filter', s: 'Root Guard impide que un switch nuevo se haga con la raíz. BPDU Filter calla las BPDU, y es peligroso.',
      cap: 'Un switch con prioridad 0 no consigue ser la raíz.',
      b: `<p>Si alguien conecta un switch con prioridad 0, ganará la elección y todo el árbol se recalculará hacia él. <b>Root Guard</b> (<code>spanning-tree guard root</code>) se pone en los puertos donde <b>nunca</b> debería estar la raíz: si por ahí llega una BPDU mejor, el puerto se bloquea (<b>root-inconsistent</b>) hasta que deje de llegar.</p>
      <p><b>BPDU Filter</b> hace que el puerto deje de mandar y de escuchar BPDU. Con él, STP queda ciego en ese puerto: si allí se forma un bucle, nadie lo verá. Úsalo solo si sabes muy bien por qué.</p>`,
      k: ['Root Guard: la raíz no se mueve.', 'root-inconsistent: vuelve solo.', 'BPDU Filter: con cuidado.'],
      rel: ['bpduguard', 'raiz'], les: 10, dg: DG.rootguard,
    },
    {
      id: 'buenas', sec: 4, t: 'Buenas prácticas', s: 'Raíz elegida, RSTP en todos, y PortFast con BPDU Guard en los bordes. Nunca apagar STP.',
      cap: 'La lista mínima para cualquier red con switches.',
      b: `<ol><li>Elige la raíz a mano en el núcleo (<code>root primary</code>) y una de reserva (<code>root secondary</code>).</li><li>Pon <b>RSTP</b> en todos los switches.</li><li>En los puertos de equipos, <b>PortFast</b> y <b>BPDU Guard</b>.</li><li>Nada de PortFast en los cables entre switches.</li><li>No apagues STP «porque da problemas»: los problemas de verdad llegan cuando no está.</li></ol>`,
      k: ['Raíz y reserva.', 'RSTP.', 'Bordes protegidos.'],
      rel: ['raiz', 'rstp', 'portfast', 'bpduguard'], les: 10, dg: DG.buenas,
    },
  ],
};
