// Módulo 11 · Subredes y VLSM: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN } from '../../kit/diagram';

// colores de zona (los mismos que en el laboratorio): [fondo, borde, texto]
const Z = {
  a: ['#eef3fc', '#b9c9ec', '#2b4f9e'],
  b: ['#edf7f1', '#b4dbc4', '#23744d'],
  c: ['#fbf2e4', '#e6c99a', '#8a5a0b'],
  d: ['#f3eefb', '#cdb9ea', '#5f3a99'],
  e: ['#fbeef2', '#e9b8c8', '#9c2a52'],
  f: ['#e9f6f6', '#a9d6d6', '#1f6b6b'],
  free: [SHEET, LINE, MUTE],
  bad: ['#fbe9e9', BAD, '#a32b2b'],
} as const;
type ZK = keyof typeof Z;
const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
interface Part {
  n: number;
  z?: ZK;
  t?: string;
  s?: string;
}
/** barra de direcciones: cada trozo, de ancho proporcional a sus direcciones */
const bar = (x: number, y: number, w: number, h: number, total: number, parts: Part[]) => {
  let o = 0;
  return parts
    .map((p) => {
      const px = x + (o / total) * w,
        pw = (p.n / total) * w;
      o += p.n;
      const [f, st, ink] = Z[p.z ?? 'free'];
      const two = !!p.s && h >= 34;
      return (
        `<rect x="${px + 1}" y="${y}" width="${Math.max(1, pw - 2)}" height="${h}" rx="4" fill="${f}" stroke="${st}" stroke-width="${p.z === 'bad' ? 2 : 1.4}"${!p.z || p.z === 'free' ? ' stroke-dasharray="4 3"' : ''}/>` +
        (p.t && pw >= p.t.length * 6.6 + 6 ? G.t(px + pw / 2, y + h / 2 + (two ? -3 : 4.5), p.t, { f: FONT.d, s: 12.5, w: 700, c: ink }) : '') +
        (two && pw >= p.s!.length * 6.3 + 4 ? G.t(px + pw / 2, y + h / 2 + 13, nb(p.s!), { f: FONT.m, s: 10.5, c: ink }) : '')
      );
    })
    .join('');
};
/** regla bajo una barra: marcas en esas posiciones (en direcciones desde el principio) */
const ruler = (x: number, y: number, w: number, total: number, marks: number[], lab: (m: number) => string = String) =>
  G.w([[x, y], [x + w, y]], SOFT, { sw: 1.2 }) + marks.map((m) => G.w([[x + (m / total) * w, y - 4], [x + (m / total) * w, y + 4]], SOFT, { sw: 1.2 }) + G.t(x + (m / total) * w, y + 18, lab(m), { f: FONT.m, s: 11, c: SOFT })).join('');
/** los 32 bits de una IP, coloreados: red (tinta), prestados (azul) y equipo (claro) */
const bits = (x: number, y: number, p: number, np: number, ip = '0.0.0.0', cw = 15) => {
  const b = ip.split('.').flatMap((o) => (+o).toString(2).padStart(8, '0').split(''));
  return b
    .map((v, i) => {
      const cx = x + i * cw + Math.floor(i / 8) * 7;
      const [f, c] = i < p ? [INK, '#fff'] : i < np ? [ACC, '#fff'] : ['#efe8d8', SOFT];
      return `<rect x="${cx}" y="${y}" width="${cw - 2}" height="22" rx="3" fill="${f}"/>` + G.t(cx + (cw - 2) / 2, y + 15.5, v, { f: FONT.m, s: 11, w: 700, c });
    })
    .join('');
};
const bx = (x: number, i: number, cw = 15) => x + i * cw + Math.floor(i / 8) * 7;
const brace = (x1: number, x2: number, y: number, t: string, c: string) => `<path d="M${x1} ${y}v6H${x2}v-6" fill="none" stroke="${c}" stroke-width="1.6"/>` + G.t((x1 + x2) / 2, y + 22, t, { s: 12.5, w: 700, c });
const pill = (x: number, y: number, t: string, c: string, ink = '#fff') => {
  const w = t.length * 6.9 + 18;
  return `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="11" fill="${c}"/>` + G.t(x, y + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c: ink });
};
const rtr = (x: number, y: number, name: string, sub?: string, c?: string) => G.dev(x, y, 'router', name, sub, c);
const NEEDS6: Part[] = [
  { n: 128, z: 'a', t: 'Wi-Fi', s: '.0/25' },
  { n: 64, z: 'b', t: 'Aula', s: '.128/26' },
  { n: 32, z: 'c', t: 'Lab', s: '.192/27' },
  { n: 16, z: 'd', t: 'Dir', s: '/28' },
  { n: 8, z: 'e' },
  { n: 4, z: 'f' },
  { n: 4 },
];

const DG: Record<string, () => string> = {
  'por-que': () =>
    G.svg(250, 'A la izquierda, toda la escuela en una sola red; a la derecha, la misma escuela en cuatro redes unidas por un router',
      `<rect x="24" y="30" width="250" height="168" rx="14" fill="${Z.free[0]}" stroke="${BAD}" stroke-width="1.6" stroke-dasharray="6 4"/>` +
      G.title(149, 54, '192.168.10.0/24', BAD) +
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => G.mini(60 + (i % 4) * 58, 96 + Math.floor(i / 4) * 56, i < 4 ? ACC : SOFT)).join('') +
      G.t(149, 222, 'Wi-Fi, aula y Dirección, juntos', { s: 12.5, w: 700, c: BAD }) +
      G.t(149, 240, 'los mismos broadcasts, sin separar', { s: 12, c: SOFT }) +
      rtr(470, 66, 'R1', 'une las redes') +
      (['a', 'b', 'c', 'd'] as const).map((z, i) => {
        const x = 336 + i * 72;
        return `<rect x="${x}" y="134" width="64" height="62" rx="9" fill="${Z[z][0]}" stroke="${Z[z][1]}" stroke-width="1.5"/>` + G.t(x + 32, 160, ['Wi-Fi', 'Aula', 'Lab', 'Dir.'][i], { f: FONT.d, s: 12.5, w: 700, c: Z[z][2] }) + G.t(x + 32, 180, ['/25', '/26', '/27', '/28'][i], { f: FONT.m, s: 11, c: Z[z][2] }) + G.w([[470, 92], [x + 32, 134]], LINE, { sw: 2 });
      }).join('') +
      G.hand(478, 232, 'cada una, su red y sus reglas', ACC_D, { s: 18 })),
  bloque: () =>
    G.svg(190, 'El bloque 192.168.10.0/24 como una barra de 256 direcciones: la primera es la de red y la última la de broadcast',
      G.title(320, 30, '192.168.10.0/24: 2⁸ = 256 direcciones') +
      `<rect x="40" y="56" width="560" height="44" rx="6" fill="${Z.a[0]}" stroke="${Z.a[1]}" stroke-width="1.5"/>` +
      `<rect x="40" y="56" width="10" height="44" rx="2" fill="${INK}"/><rect x="590" y="56" width="10" height="44" rx="2" fill="${INK}"/>` +
      G.t(320, 83, '254 útiles: de .1 a .254', { f: FONT.d, s: 14, w: 700, c: Z.a[2] }) +
      ruler(40, 116, 560, 256, [0, 64, 128, 192, 256], (m) => (m === 256 ? '' : '.' + m)) +
      G.t(45, 154, '.0 = la red', { f: FONT.m, s: 11.5, w: 700, c: INK, a: 'start' }) +
      G.t(595, 154, '.255 = broadcast', { f: FONT.m, s: 11.5, w: 700, c: INK, a: 'end' }) +
      G.hand(320, 178, 'un bloque siempre es una potencia de 2', ACC_D, { s: 17 })),
  mitades: () => {
    const row = (y: number, n: number, p: number, hl?: number) =>
      Array.from({ length: n }, (_, i) => {
        const w = 560 / n;
        const x = 40 + i * w;
        return `<rect x="${x + 2}" y="${y}" width="${w - 4}" height="34" rx="5" fill="${hl === i ? ACC_T : SHEET}" stroke="${hl === i ? ACC : LINE}" stroke-width="1.5"/>` + G.t(x + w / 2, y + 22, nb(`.${(256 / n) * i}/${p}`), { f: FONT.m, s: 12, w: 700, c: hl === i ? ACC_D : INK });
      }).join('');
    return G.svg(232, 'Un /24 partido en dos /25, y cada uno en dos /26: cada vez la mitad de direcciones',
      row(20, 1, 24) + row(74, 2, 25, 1) + row(128, 4, 26, 2) +
      G.t(616, 42, '256', { f: FONT.m, s: 11.5, c: MUTE, a: 'start' }) + G.t(616, 96, '128', { f: FONT.m, s: 11.5, c: MUTE, a: 'start' }) + G.t(616, 150, '64', { f: FONT.m, s: 11.5, c: MUTE, a: 'start' }) +
      G.w([[320, 56], [320, 72]], SOFT, { sw: 1.5 }) + G.w([[460, 110], [460, 126]], SOFT, { sw: 1.5 }) +
      G.hand(320, 200, 'un bit más de prefijo = la mitad de direcciones', ACC_D, { s: 18 }));
  },
  prestados: () => {
    const x = 50;
    return G.svg(196, 'De 192.168.10.0/24 a /26: dos bits de la parte de equipo pasan a numerar subredes',
      G.t(40, 34, '192.168.10.128/26', { f: FONT.m, s: 13, w: 700, c: INK, a: 'start' }) +
      bits(x, 50, 24, 26, '192.168.10.128') +
      brace(bx(x, 0), bx(x, 23) + 13, 80, 'red: 24 bits (los de la escuela)', INK) +
      brace(bx(x, 24), bx(x, 25) + 13, 80, '', ACC) + G.t(bx(x, 24) + 14, 124, 'prestados: 2', { s: 12.5, w: 700, c: ACC_D }) +
      brace(bx(x, 26), bx(x, 31) + 13, 80, 'equipo: 6', SOFT) +
      G.t(40, 160, '2 bits prestados → 2² = 4 subredes. 6 bits de equipo → 2⁶ − 2 = 62 equipos.', { s: 13, w: 700, c: INK, a: 'start' }) +
      G.t(40, 182, 'Los bits prestados, 10 en binario, dicen que es la subred número 2 (la tercera).', { s: 12.5, c: SOFT, a: 'start' }));
  },
  formulas: () => {
    const rows: [number, number, number, number][] = [[1, 25, 2, 126], [2, 26, 4, 62], [3, 27, 8, 30], [4, 28, 16, 14], [5, 29, 32, 6], [6, 30, 64, 2]];
    const cx = [80, 200, 330, 470];
    return G.svg(268, 'Tabla: al pedir más bits prestados a un /24 salen más subredes y caben menos equipos en cada una',
      ['bits prestados', 'prefijo', 'subredes (2ⁿ)', 'equipos (2ʰ − 2)'].map((h, i) => G.t(cx[i], 30, h, { s: 12.5, w: 700, c: MUTE })).join('') +
      rows.map((r, k) => {
        const y = 60 + k * 30;
        return `<rect x="30" y="${y - 19}" width="520" height="26" rx="5" fill="${k === 1 ? ACC_T : 'none'}" stroke="${LINE}"/>` + r.map((v, i) => G.t(cx[i], y - 1, i === 1 ? `/${v}` : v, { f: FONT.m, s: 13, w: i >= 2 ? 700 : 500, c: i === 2 ? ACC_D : INK })).join('');
      }).join('') +
      G.w([[590, 46], [590, 212]], ACC, { sw: 2, m: true }) + G.t(606, 132, 'más', { s: 12, w: 700, c: ACC_D, a: 'start' }) +
      G.hand(320, 254, 'una cuenta sube y la otra baja: elige qué te importa más', ACC_D, { s: 17 }));
  },
  magico: () => {
    const marks = [0, 32, 64, 96, 128, 160, 192, 224, 256];
    return G.svg(226, 'Con la máscara 255.255.255.224, el salto es 256 menos 224, 32: las subredes empiezan en .0, .32, .64…; la .77 cae en la que empieza en .64',
      code(40, 34, 'máscara  255.255.255.224', { s: 13.5, w: 700 }) + code(40, 58, '256 − 224 = 32', { s: 13.5, w: 700, c: ACC_D }) +
      bar(40, 80, 560, 40, 256, marks.slice(0, -1).map((m) => ({ n: 32, z: m === 64 ? ('a' as ZK) : undefined, t: m === 64 ? '.64/27' : undefined }))) +
      ruler(40, 136, 560, 256, marks, (m) => (m === 256 ? '' : String(m))) +
      `<path d="M${40 + (77 / 256) * 560} 72v8M${40 + (77 / 256) * 560} 120v16" stroke="${BAD}" stroke-width="2.2"/>` + pill(40 + (77 / 256) * 560, 66, '.77', BAD) +
      G.t(320, 184, 'la .77 está en la subred que empieza en el múltiplo de 32 justo por debajo: .64', { s: 12.5, w: 700, c: INK }) +
      G.t(320, 206, 'útiles de .65 a .94; broadcast .95, la anterior a la siguiente (.96)', { s: 12.5, c: SOFT }));
  },
  'en-que-subred': () => {
    const step = (y: number, n: string, t: string, c: string) => `<circle cx="52" cy="${y - 5}" r="12" fill="${c}"/>` + G.t(52, y - 1, n, { f: FONT.d, s: 13, w: 700, c: '#fff' }) + G.t(76, y, nb(t), { f: FONT.m, s: 13, c: INK, a: 'start' });
    return G.svg(214, 'Cuatro pasos para saber la red, el broadcast y el rango de 192.168.10.150/26',
      G.title(320, 28, '¿De qué red es 192.168.10.150/26?') +
      step(64, '1', 'octeto interesante: 255.255.255.192 → el 4.º', INK) +
      step(100, '2', 'salto: 256 − 192 = 64  →  .0 .64 .128 .192', INK) +
      step(136, '3', 'múltiplo de 64 por debajo de 150: .128  → red', ACC) +
      step(172, '4', 'siguiente (.192) − 1 = .191 → broadcast', ACC) +
      pill(540, 136, '.128/26', ACC) + pill(540, 172, '.129 a .190', OK) +
      G.t(320, 204, 'sin pasar nada a binario', { f: FONT.h, s: 17, w: 600, c: ACC_D }));
  },
  'tercer-octeto': () => {
    const marks = [0, 16, 32, 48, 64];
    return G.svg(236, 'Con /20 el octeto interesante es el tercero: 255.255.240.0, saltos de 16. 172.16.45.9 está en 172.16.32.0/20',
      code(40, 34, '/20 = 255.255.240.0   →   256 − 240 = 16 en el 3.er octeto', { s: 13, w: 700 }) +
      bar(40, 60, 560, 40, 64, [{ n: 16, t: '172.16.0.0' }, { n: 16, t: '172.16.16.0' }, { n: 16, z: 'a', t: '172.16.32.0' }, { n: 16, t: '172.16.48.0' }]) +
      ruler(40, 116, 560, 64, marks, (m) => (m === 64 ? '…' : String(m))) +
      `<path d="M${40 + (45 / 64) * 560} 52v8M${40 + (45 / 64) * 560} 100v16" stroke="${BAD}" stroke-width="2.2"/>` + pill(40 + (45 / 64) * 560, 46, '172.16.45.9', BAD) +
      G.t(320, 164, '45 cae entre 32 y 48: la red es 172.16.32.0/20', { s: 13, w: 700, c: INK }) +
      G.t(320, 186, 'broadcast 172.16.47.255: el 4.º octeto va entero, de 0 a 255', { s: 12.5, c: SOFT }) +
      G.t(320, 208, 'útiles de 172.16.32.1 a 172.16.47.254: 4094 equipos', { s: 12.5, c: SOFT }));
  },
  tabla: () => {
    const rows: [number, string, number, number][] = [[24, '255.255.255.0', 256, 254], [25, '255.255.255.128', 128, 126], [26, '255.255.255.192', 64, 62], [27, '255.255.255.224', 32, 30], [28, '255.255.255.240', 16, 14], [29, '255.255.255.248', 8, 6], [30, '255.255.255.252', 4, 2]];
    const cx = [60, 200, 380, 500];
    return G.svg(282, 'La tabla de /24 a /30: máscara, salto (direcciones) y equipos útiles',
      ['prefijo', 'máscara', 'salto', 'útiles'].map((h, i) => G.t(cx[i], 28, h, { s: 12.5, w: 700, c: MUTE })).join('') +
      rows.map((r, k) => {
        const y = 56 + k * 30;
        return `<rect x="24" y="${y - 19}" width="530" height="26" rx="5" fill="${k % 2 ? 'none' : '#fbf7ee'}"/>` + r.map((v, i) => G.t(cx[i], y - 1, i === 0 ? `/${v}` : v, { f: FONT.m, s: 13, w: i === 2 ? 700 : 500, c: i === 2 ? ACC_D : INK })).join('');
      }).join('') +
      G.hand(320, 270, 'apréndete esta: sale en todos los exámenes', ACC_D, { s: 17 }));
  },
  flsm: () =>
    G.svg(210, 'El /24 en cuatro /26 iguales: al Aula le cabe, a Dirección le sobra casi todo y al Wi-Fi, que pide 100, no le cabe',
      G.title(320, 28, 'FLSM: cuatro /26 de 62 útiles') +
      bar(40, 46, 560, 46, 256, [{ n: 64, z: 'b', t: 'Aula', s: '50 de 62' }, { n: 64, z: 'bad', t: 'Wi-Fi', s: '100: no cabe' }, { n: 64, z: 'd', t: 'Dirección', s: '12 de 62' }, { n: 64, t: 'libre' }]) +
      ruler(40, 108, 560, 256, [0, 64, 128, 192, 256], (m) => (m === 256 ? '' : '.' + m)) +
      G.t(320, 150, 'todas del mismo tamaño: o del más grande (y no caben seis),', { s: 12.5, c: INK }) +
      G.t(320, 170, 'o del que te da la gana (y alguna no cabe)', { s: 12.5, c: INK }) +
      G.hand(320, 198, 'sirve si todas piden lo mismo', ACC_D, { s: 17 })),
  vlsm: () =>
    G.svg(214, 'El /24 repartido con VLSM: Wi-Fi /25, Aula /26, Laboratorio /27, Dirección /28, Taller /29 y el enlace /30; sobra un /30',
      G.title(320, 28, 'VLSM: a cada red, su tamaño') +
      bar(40, 46, 560, 46, 256, NEEDS6) +
      ruler(40, 108, 560, 256, [0, 128, 192, 224, 240, 256], (m) => (m === 256 ? '' : '.' + m)) +
      [['e', 'Taller .240/29'], ['f', 'Enlace .248/30'], ['free', 'libre .252/30']].map(([z, t], i) => `<rect x="${60 + i * 190}" y="146" width="14" height="14" rx="3" fill="${Z[z as ZK][0]}" stroke="${Z[z as ZK][1]}" stroke-width="1.4"/>` + G.t(82 + i * 190, 158, nb(t), { f: FONT.m, s: 11.5, c: INK, a: 'start' })).join('') +
      G.hand(320, 198, '252 de 256 aprovechadas', ACC_D, { s: 18 })),
  orden: () =>
    G.svg(240, 'Uno detrás de otro y de menor a mayor, el Laboratorio empezaría en .16, que no es el principio de ningún /27; de mayor a menor, cada trozo cae alineado',
      G.t(40, 30, 'Uno detrás de otro, de menor a mayor', { f: FONT.d, s: 14, w: 700, c: BAD, a: 'start' }) +
      bar(40, 42, 560, 40, 256, [{ n: 16, z: 'd', t: 'Dir' }, { n: 32, z: 'bad', t: 'Lab .16?' }, { n: 208 }]) +
      G.t(320, 104, 'un /27 empieza en múltiplo de 32: .16/27 no existe', { s: 12.5, c: SOFT }) +
      G.t(40, 140, 'Uno detrás de otro, de mayor a menor', { f: FONT.d, s: 14, w: 700, c: OK, a: 'start' }) +
      bar(40, 152, 560, 40, 256, NEEDS6.map((p) => ({ ...p, s: undefined }))) +
      G.t(320, 220, 'cada trozo empieza donde acaba el anterior, y siempre alineado', { s: 12.5, w: 700, c: INK })),
  alineacion: () => {
    const marks = [0, 32, 64, 96, 128];
    return G.svg(226, 'Un /27 tiene 32 direcciones y solo puede empezar en un múltiplo de 32: .32 vale, .40 no',
      bar(40, 50, 560, 40, 128, [{ n: 32 }, { n: 32, z: 'b', t: '.32/27  ✓' }, { n: 32 }, { n: 32 }]) +
      `<rect x="${40 + (40 / 128) * 560}" y="104" width="${(32 / 128) * 560}" height="34" rx="4" fill="${Z.bad[0]}" stroke="${BAD}" stroke-width="2" stroke-dasharray="5 3"/>` +
      G.t(40 + (56 / 128) * 560, 126, nb('.40/27 no existe'), { f: FONT.m, s: 12, w: 700, c: Z.bad[2] }) +
      ruler(40, 160, 560, 128, marks, (m) => '.' + m) +
      G.t(320, 200, 'escribe 192.168.10.40/27 y la red que sale es .32/27: el .40 es un equipo de ella', { s: 12.5, c: INK }) +
      G.t(320, 34, 'el principio de un trozo es múltiplo de su tamaño', { f: FONT.h, s: 18, w: 600, c: ACC_D }));
  },
  enlaces: () =>
    G.svg(224, 'Un enlace entre R1 y R2 con un /30: la red .248, R1 la .249, R2 la .250 y el broadcast .251. Con /31 solo hay dos direcciones',
      rtr(110, 70, 'R1', 'eth5') + rtr(530, 70, 'R2', 'eth0') +
      G.w([[176, 70], [464, 70]], WARN, { sw: 3 }) + pill(240, 46, '.249/30', INK) + pill(400, 46, '.250/30', INK) +
      bar(60, 120, 520, 34, 4, [{ n: 1, z: 'free', t: '.248 red' }, { n: 1, z: 'f', t: '.249 R1' }, { n: 1, z: 'f', t: '.250 R2' }, { n: 1, z: 'free', t: '.251 bcast' }]) +
      G.t(320, 182, 'un /30: 4 direcciones, 2 útiles. Justo lo que pide un enlace punto a punto', { s: 12.5, w: 700, c: INK }) +
      G.t(320, 204, 'con /31 (RFC 3021) no hay red ni broadcast: .248 y .249, y ahorras la mitad', { s: 12.5, c: SOFT })),
  crecer: () =>
    G.svg(232, 'Dos formas de dejar sitio: si al Laboratorio le dejas libre su pareja, puede crecer de /27 a /26 sin mover a nadie',
      G.t(40, 30, 'Pegado: para crecer hay que mover a alguien', { f: FONT.d, s: 13.5, w: 700, c: BAD, a: 'start' }) +
      bar(40, 42, 560, 36, 256, [{ n: 128, z: 'a', t: 'Wi-Fi' }, { n: 64, z: 'b', t: 'Aula' }, { n: 32, z: 'c', t: 'Lab' }, { n: 32, z: 'd', t: 'Dir' }]) +
      G.t(40, 116, 'Con la pareja libre: el Lab crece de /27 a /26 sin tocar nada', { f: FONT.d, s: 13.5, w: 700, c: OK, a: 'start' }) +
      bar(40, 128, 560, 36, 256, [{ n: 128, z: 'a', t: 'Wi-Fi' }, { n: 32, z: 'c', t: 'Lab' }, { n: 32, t: 'para el Lab' }, { n: 64, z: 'b', t: 'Aula' }]) +
      G.hand(320, 212, 'el plan se hace para hoy y para dentro de dos cursos', ACC_D, { s: 17 })),
  resumen: () => {
    const nets = ['172.16.0.0', '172.16.1.0', '172.16.2.0', '172.16.3.0'];
    const x = 200;
    return G.svg(240, 'Cuatro /24 seguidas en binario: los primeros 22 bits son iguales en todas, así que se resumen en 172.16.0.0/22',
      nets.map((n, i) => code(30, 46 + i * 30, `${n}/24`, { s: 13, w: 700 }) + bits(x, 30 + i * 30, 22, 22, n, 13)).join('') +
      `<rect x="${x - 4}" y="24" width="${bx(x, 21, 13) + 13 - x + 8}" height="${4 * 30 + 4}" rx="6" fill="none" stroke="${ACC}" stroke-width="2"/>` +
      G.t(x + 150, 176, '22 bits iguales', { s: 12.5, w: 700, c: ACC_D }) +
      pill(320, 204, 'resumen: 172.16.0.0/22', ACC) +
      G.t(320, 232, 'una ruta en lugar de cuatro, porque además empiezan en un múltiplo de 4', { s: 12, c: SOFT }));
  },
  lpm: () => {
    const rows: [string, string, boolean][] = [['default via 10.255.0.1', 'cubre todo', false], ['blackhole 192.168.10.0/24', 'cubre .150', false], ['192.168.10.128/26 dev eth2', 'cubre .150', true], ['192.168.10.192/27 dev eth3', 'no cubre', false]];
    return G.svg(232, 'Tabla de R1 para el destino 192.168.10.150: tres rutas lo cubren y gana la /26, la de prefijo más largo',
      G.title(320, 28, 'R1: ¿por dónde va 192.168.10.150?') +
      rows.map(([r, w, win], i) => {
        const y = 62 + i * 36;
        return `<rect x="40" y="${y - 18}" width="560" height="30" rx="6" fill="${win ? ACC_T : SHEET}" stroke="${win ? ACC : LINE}" stroke-width="${win ? 2 : 1.2}"/>` + code(56, y + 2, r, { s: 13, w: win ? 700 : 400 }) + G.t(560, y + 2, win ? 'GANA (/26)' : w, { s: 12, w: 700, c: win ? ACC_D : w === 'no cubre' ? MUTE : SOFT, a: 'end' });
      }).join('') +
      G.hand(320, 216, 'de las que cubren el destino, la más concreta', ACC_D, { s: 18 }));
  },
  'de-mas': () =>
    G.svg(222, 'La escuela usa 172.16.1.0/24 y 172.16.2.0/24; el resumen más pequeño que las contiene es 172.16.0.0/22, que cubre también .0 y .3, que no son suyas',
      G.title(320, 26, 'resumir 172.16.1.0/24 y 172.16.2.0/24') +
      bar(40, 46, 560, 46, 4, [{ n: 1, z: 'bad', t: '172.16.0.0', s: 'no es suya' }, { n: 1, z: 'a', t: '172.16.1.0', s: '/24' }, { n: 1, z: 'a', t: '172.16.2.0', s: '/24' }, { n: 1, z: 'bad', t: '172.16.3.0', s: 'no es suya' }]) +
      brace(40, 600, 100, 'el resumen más pequeño: 172.16.0.0/22', ACC_D) +
      G.t(320, 168, 'no se juntan en un /23: 1.0 y 2.0 no son pareja (un /23 empieza en par)', { s: 12.5, c: INK }) +
      G.t(320, 192, 'o anuncias dos rutas, o aceptas cubrir de más (y pones un blackhole)', { s: 12.5, w: 700, c: INK })),
  bucle: () =>
    G.svg(236, 'El nodo manda 192.168.10.253 a R1; R1 no lo tiene y lo devuelve por su ruta por defecto; así hasta que el TTL llega a cero. Un blackhole en R1 lo corta',
      rtr(130, 66, 'Nodo UMCC', 'el /24 → R1') + rtr(510, 66, 'R1', 'default → nodo') +
      G.w([[198, 56], [320, 44], [440, 56]], BAD, { sw: 2.4, m: true }) +
      G.w([[440, 78], [320, 90], [200, 78]], BAD, { sw: 2.4, m: true }) +
      pill(320, 22, 'TTL 64, 62, 60…', BAD) + pill(320, 114, 'TTL 63, 61, 59…', BAD) +
      G.t(320, 150, 'para .253 (hueco) cada uno se lo pasa al otro: bucle hasta TTL 0', { s: 12.5, w: 700, c: INK }) +
      `<rect x="150" y="170" width="340" height="38" rx="8" fill="${DARK}"/>` + code(166, 194, 'R1# ip route add blackhole 192.168.10.0/24', { s: 12.5, c: '#e7eaf0' }) +
      G.t(320, 228, 'las redes conectadas son más largas: siguen ganando', { f: FONT.h, s: 17, w: 600, c: ACC_D })),
  solapes: () =>
    G.svg(222, 'Dos interfaces de R1 con la misma red 192.168.10.128/26: los paquetes para el laboratorio salen por la del aula',
      rtr(320, 54, 'R1', 'dos rutas iguales') +
      `<rect x="60" y="130" width="200" height="60" rx="10" fill="${Z.b[0]}" stroke="${Z.b[1]}" stroke-width="1.5"/>` + G.t(160, 154, 'Aula', { f: FONT.d, s: 14, w: 700, c: Z.b[2] }) + code(160, 176, 'eth2 .129/26', { a: 'middle', c: Z.b[2] }) +
      `<rect x="380" y="130" width="200" height="60" rx="10" fill="${Z.c[0]}" stroke="${BAD}" stroke-width="2"/>` + G.t(480, 154, 'Laboratorio', { f: FONT.d, s: 14, w: 700, c: Z.c[2] }) + code(480, 176, 'eth3 .130/26', { a: 'middle', c: BAD, w: 700 }) +
      G.w([[300, 80], [170, 128]], ACC, { sw: 2.6, m: true }) + G.w([[340, 80], [470, 128]], LINE, { sw: 2, d: true }) +
      pill(132, 104, 'para .140', ACC) + G.bad(420, 104, 10) +
      G.t(320, 212, 'la misma red en dos cables: gana una ruta y la otra mitad no se alcanza', { s: 12.5, w: 700, c: INK })),
  plano: () => {
    const rows = [['Wi-Fi', '192.168.10.0/25', '.1', '.2 a .126'], ['Aula', '192.168.10.128/26', '.129', '.130 a .190'], ['Laboratorio', '192.168.10.192/27', '.193', '.194 a .222'], ['Dirección', '192.168.10.224/28', '.225', '.226 a .238'], ['Taller', '192.168.10.240/29', '.241', '.242 a .246'], ['Enlace R1–R2', '192.168.10.248/30', '.249/.250', ''], ['libre', '192.168.10.252/30', '', '']];
    const cx = [40, 170, 350, 450];
    const zs: ZK[] = ['a', 'b', 'c', 'd', 'e', 'f', 'free'];
    return G.svg(282, 'El plano de direcciones de la escuela como tabla: red, bloque, gateway y rango para equipos',
      ['Red', 'Bloque', 'Gateway', 'Para equipos'].map((h, i) => G.t(cx[i], 26, h, { s: 12.5, w: 700, c: MUTE, a: 'start' })).join('') +
      rows.map((r, k) => {
        const y = 54 + k * 30;
        return `<rect x="28" y="${y - 18}" width="586" height="26" rx="5" fill="${Z[zs[k]][0]}" stroke="${Z[zs[k]][1]}"/>` + r.map((v, i) => (i === 0 ? G.t(cx[i], y, v, { s: 12.5, w: 700, c: Z[zs[k]][2], a: 'start' }) : code(cx[i], y, v, { s: 12, w: i === 1 ? 700 : 400 }))).join('');
      }).join('') +
      G.hand(320, 272, 'antes de tocar un router, la tabla', ACC_D, { s: 17 }));
  },
  ipcalc: () =>
    G.svg(250, 'Un terminal con ipcalc -s repartiendo 192.168.10.0/24 para 100, 50 y 25 equipos, y aggregate juntando dos mitades',
      `<rect x="24" y="14" width="592" height="222" rx="10" fill="${DARK}"/>` +
      [
        ['$ ipcalc 192.168.10.0/24 -s 100 50 25', '#7fd1a8'],
        ['1. Requested size: 100 hosts', '#e7eaf0'],
        ['Network:   192.168.10.0/25     Hosts/Net: 126', '#aab3c2'],
        ['2. Requested size: 50 hosts', '#e7eaf0'],
        ['Network:   192.168.10.128/26   Hosts/Net: 62', '#aab3c2'],
        ['3. Requested size: 25 hosts', '#e7eaf0'],
        ['Network:   192.168.10.192/27   Hosts/Net: 30', '#aab3c2'],
        ['Unused:    192.168.10.224/27', '#f2c46b'],
        ['$ echo 10.0.0.0/25 10.0.0.128/25 | aggregate', '#7fd1a8'],
        ['10.0.0.0/24', '#e7eaf0'],
      ].map(([t, c], i) => code(42, 40 + i * 20, t, { s: 12, c })).join('')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Por qué partir una red', 'Calcular subredes', 'VLSM: cada red a su medida', 'Resumir rutas', 'En la práctica'],
  items: [
    {
      id: 'por-que', sec: 0, t: 'Por qué partir una red', s: 'Una red por departamento: menos broadcast, reglas distintas para cada uno y más orden.',
      cap: 'Toda la escuela en una red, o en cuatro.',
      b: `<p>Con un bloque /24 la escuela podría poner a todos en la misma red: 254 equipos en el mismo dominio de broadcast. Funciona, pero:</p>
      <ul><li>Cada broadcast (ARP, DHCP…) llega a <b>todos</b>; cuantos más equipos, más ruido.</li><li>No se puede separar: el móvil de un alumno ve el PC de Dirección como un vecino más.</li><li>Cualquier problema (un bucle, un DHCP pirata) afecta a todo el edificio.</li></ul>
      <p>Partir el bloque en <b>subredes</b> da una red a cada departamento. Entre ellas está el router, y en el router se ponen las reglas: el Wi-Fi sale a Internet, pero no entra en Dirección.</p>`,
      k: ['Una red: un solo broadcast.', 'Subredes: una por departamento.', 'El router, en medio, pone las reglas.'],
      net: 'En la UMCC cada facultad y cada laboratorio tiene su subred (y su VLAN). La Wi-Fi de los alumnos va aparte de la de los profesores.',
      rel: ['bloque', 'mitades', 'vlsm'], les: 0, dg: DG['por-que'],
    },
    {
      id: 'bloque', sec: 0, t: 'Un bloque de direcciones', s: 'Un bloque es una potencia de 2 de direcciones seguidas: la primera es la red y la última el broadcast.',
      cap: '192.168.10.0/24: 256 direcciones, 254 útiles.',
      b: `<p>Un prefijo /p deja <b>32 − p</b> bits para numerar equipos, así que un bloque /p tiene <b>2<sup>32−p</sup></b> direcciones seguidas. Un /24 tiene 2⁸ = 256: de 192.168.10.0 a 192.168.10.255.</p>
      <p>De ellas, dos no van a ningún equipo: la <b>primera</b> (todos los bits de equipo a 0) es la dirección de la red, y la <b>última</b> (todos a 1) es el broadcast. Quedan 2<sup>32−p</sup> − 2 útiles.</p>
      <p>Lo importante para partir: un bloque siempre tiene un tamaño que es potencia de 2 y siempre empieza en un múltiplo de su tamaño.</p>`,
      k: ['2^(32 − p) direcciones.', 'Primera: red. Última: broadcast.', 'Útiles: 2^(32 − p) − 2.'],
      rel: ['mitades', 'alineacion', 'tabla'], les: 0, dg: DG.bloque,
    },
    {
      id: 'mitades', sec: 0, t: 'Partir siempre por la mitad', s: 'Cada vez que partes un bloque salen dos mitades iguales, con un bit más de prefijo.',
      cap: 'De /24 a /25 y a /26.',
      b: `<p>Partir un bloque es mover la frontera entre la parte de red y la de equipo <b>un bit a la derecha</b>. Ese bit, que antes era de equipo, ahora dice en qué mitad estás: 0 la primera, 1 la segunda.</p>
      <p>Por eso partir siempre da <b>dos mitades iguales</b>: un /24 en dos /25, un /25 en dos /26. Y al revés: dos mitades que vienen del mismo bloque (dos «hermanas») se pueden volver a <b>juntar</b>; dos trozos iguales que no son hermanos, no.</p>
      <p>Cualquier reparto de subredes, por raro que parezca, es un árbol de mitades.</p>`,
      k: ['Un bit más: dos mitades.', 'Solo se juntan hermanas.', 'Todo reparto es un árbol.'],
      rel: ['bloque', 'prestados', 'resumen'], les: 0, dg: DG.mitades,
    },
    {
      id: 'prestados', sec: 1, t: 'Bits prestados', s: 'Para hacer subredes se piden bits a la parte de equipo: con n bits salen 2ⁿ subredes.',
      cap: 'De /24 a /26: 2 bits prestados.',
      b: `<p>Una IP con su máscara se divide en red y equipo. Para hacer subredes se <b>piden prestados</b> bits a la parte de equipo: con ellos se numeran las subredes.</p>
      <p>De 192.168.10.0/24 a /26 se piden 2 bits. Con 2 bits hay cuatro combinaciones (00, 01, 10 y 11): <b>cuatro subredes</b>, que empiezan en .0, .64, .128 y .192. La subred 192.168.10.128/26 tiene <b>10</b> en sus bits prestados: es la número 2 (la tercera contando desde 0).</p>
      <p>Lo que queda a la derecha son los bits de equipo de cada subred: 6, así que en cada una caben 2⁶ − 2 = 62 equipos.</p>`,
      k: ['Prestar: de equipo a red.', 'n bits: 2ⁿ subredes.', 'Lo que queda: los equipos.'],
      rel: ['formulas', 'magico', 'mitades'], les: 1, dg: DG.prestados,
    },
    {
      id: 'formulas', sec: 1, t: 'Las dos cuentas', s: 'Subredes: 2 elevado a los bits prestados. Equipos por subred: 2 elevado a los bits de equipo, menos 2.',
      cap: 'Bits prestados a un /24.',
      b: `<p>Todo subnetting se reduce a dos fórmulas:</p>
      <ul><li><b>Subredes</b> = 2<sup>n</sup>, con n los bits prestados.</li><li><b>Equipos por subred</b> = 2<sup>h</sup> − 2, con h los bits que quedan para equipo.</li></ul>
      <p>Según qué te pidan, se usan al revés. «Necesito 6 subredes»: busca el menor n con 2<sup>n</sup> ≥ 6, que es 3 (salen 8). «Cada una con 50 equipos»: busca el menor h con 2<sup>h</sup> − 2 ≥ 50, que es 6 (62), o sea un /26.</p>
      <p>Si las dos condiciones no caben a la vez en el bloque, no hay solución con subredes iguales: o te dan un bloque mayor, o usas VLSM.</p>`,
      k: ['2ⁿ subredes.', '2ʰ − 2 equipos.', 'Se busca el menor que llegue.'],
      err: 'Olvidar el −2: un /27 tiene 32 direcciones pero solo 30 equipos.',
      rel: ['prestados', 'tabla', 'flsm'], les: 1, dg: DG.formulas,
    },
    {
      id: 'magico', sec: 1, t: 'El número mágico', s: '256 menos el octeto interesante de la máscara: es el salto entre una subred y la siguiente.',
      cap: '255.255.255.224: saltos de 32.',
      b: `<p>No hace falta pasar a binario. Mira la máscara y busca el <b>octeto interesante</b>: el primero que no es 255. Réstalo de 256 y tienes el <b>salto</b> (el «número mágico»): el tamaño de cada subred en ese octeto.</p>
      <p>Con 255.255.255.<b>224</b> el salto es 256 − 224 = <b>32</b>. Las subredes empiezan en .0, .32, .64, .96, .128, .160, .192 y .224.</p>
      <p>Para cualquier IP, su red es el múltiplo del salto que queda justo por debajo; su broadcast, el principio de la siguiente menos uno.</p>`,
      k: ['256 − octeto interesante.', 'Las redes: múltiplos del salto.', 'Broadcast: siguiente − 1.'],
      rel: ['en-que-subred', 'tercer-octeto', 'tabla'], les: 2, dg: DG.magico,
    },
    {
      id: 'en-que-subred', sec: 1, t: '¿De qué subred es esta IP?', s: 'Salto, múltiplo de abajo y siguiente menos uno: red, broadcast y rango en cuatro pasos.',
      cap: '192.168.10.150/26 en cuatro pasos.',
      b: `<p>La pregunta más típica: «¿a qué red pertenece 192.168.10.150/26 y cuál es su broadcast?».</p>
      <ol><li>/26 es 255.255.255.192: el octeto interesante es el cuarto.</li><li>Salto: 256 − 192 = 64. Las subredes: .0, .64, .128, .192.</li><li>150 está entre 128 y 192: la red es <b>192.168.10.128</b>.</li><li>La siguiente empieza en .192; el broadcast es <b>.191</b>. Los equipos van de .129 a .190.</li></ol>
      <p>Es la misma cuenta que hace cada equipo para saber si un destino es vecino suyo o hay que mandarlo al gateway.</p>`,
      k: ['Salto.', 'Múltiplo de abajo: red.', 'Siguiente − 1: broadcast.'],
      rel: ['magico', 'tercer-octeto'], les: 2, dg: DG['en-que-subred'],
    },
    {
      id: 'tercer-octeto', sec: 1, t: 'Saltos en el tercer octeto', s: 'Con prefijos entre /17 y /23 el octeto interesante es el tercero; el cuarto va siempre entero.',
      cap: '/20: saltos de 16 en el tercero.',
      b: `<p>La misma cuenta vale en cualquier octeto. Con /20 la máscara es 255.255.<b>240</b>.0: el interesante es el tercero y el salto es 16. Las subredes de 172.16.0.0/16 en /20 son 172.16.0.0, 172.16.16.0, 172.16.32.0…</p>
      <p>Para 172.16.45.9/20: 45 está entre 32 y 48, así que la red es <b>172.16.32.0/20</b> y el broadcast <b>172.16.47.255</b> (el cuarto octeto, entero a 1).</p>
      <p>Truco: si el prefijo es múltiplo de 8 (/8, /16, /24), el salto es 1 en ese octeto y todo sale de cabeza.</p>`,
      k: ['/17 a /23: el tercer octeto.', 'El cuarto va de 0 a 255.', 'Broadcast: x.x.(siguiente − 1).255.'],
      rel: ['magico', 'en-que-subred'], les: 2, dg: DG['tercer-octeto'],
    },
    {
      id: 'tabla', sec: 1, t: 'La tabla de /24 a /30', s: 'Siete prefijos que conviene saber de memoria, con su máscara, su salto y sus equipos.',
      cap: 'Prefijo, máscara, salto y útiles.',
      b: `<p>En redes pequeñas casi todo cae entre /24 y /30. Merece la pena tenerla en la cabeza:</p>
      <ul><li>/25 = .128, 126 equipos; /26 = .192, 62; /27 = .224, 30.</li><li>/28 = .240, 14; /29 = .248, 6; /30 = .252, 2.</li></ul>
      <p>Los valores posibles de un octeto de máscara son solo nueve: 0, 128, 192, 224, 240, 248, 252, 254 y 255. Si ves otro (255.255.255.200), esa máscara no existe.</p>`,
      k: ['/26 .192 62, /27 .224 30.', '/28 .240 14, /30 .252 2.', 'Solo nueve octetos válidos.'],
      rel: ['formulas', 'magico'], les: 1, dg: DG.tabla,
    },
    {
      id: 'flsm', sec: 2, t: 'Subredes iguales (FLSM)', s: 'Partir en trozos del mismo tamaño: fácil, pero manda la red más grande y se desperdicia mucho.',
      cap: 'Cuatro /26 para redes que piden cosas muy distintas.',
      b: `<p>FLSM (<i>Fixed Length Subnet Mask</i>) es partir el bloque en subredes <b>todas iguales</b>. Era lo único que entendían los protocolos antiguos (RIPv1), y sigue siendo lo más cómodo cuando todas las redes piden lo mismo: cuatro aulas de 50 equipos, por ejemplo.</p>
      <p>Pero si una red pide 100 y otra 12, todas tienen que ser del tamaño de la de 100: a la de 12 le sobran más de cien direcciones y, en un /24, solo caben dos así.</p>`,
      k: ['Todas del mismo prefijo.', 'Manda la más grande.', 'Bien si todas piden igual.'],
      rel: ['vlsm', 'formulas'], les: 3, dg: DG.flsm,
    },
    {
      id: 'vlsm', sec: 2, t: 'VLSM: cada red a su medida', s: 'Subredes de distinto tamaño dentro del mismo bloque: a cada una, el prefijo más largo que le sirva.',
      cap: 'Seis redes en un /24, sobran 4 direcciones.',
      b: `<p>VLSM (<i>Variable Length Subnet Mask</i>) es partir el bloque en trozos de <b>distinto tamaño</b>. Para cada red se calcula el prefijo más largo (el bloque más pequeño) que le da sitio:</p>
      <ul><li>Wi-Fi, 100: /25 (126). Aula, 50: /26 (62). Laboratorio, 25: /27 (30).</li><li>Dirección, 12: /28 (14). Taller, 6: /29 (6). Enlace entre routers, 2: /30.</li></ul>
      <p>Todas caben en 192.168.10.0/24 y sobran 4 direcciones. Con FLSM no cabían ni la mitad. Es lo que se hace hoy en cualquier red, y lo que entienden los protocolos modernos (OSPF, RIPv2), porque llevan la máscara con cada ruta.</p>`,
      k: ['Distinto prefijo para cada red.', 'El bloque más pequeño que sirva.', 'Cuenta la del router.'],
      net: 'Cuenta siempre la dirección del router: un aula con 30 PCs no cabe en un /27 (30 útiles), porque el gateway también ocupa una.',
      rel: ['orden', 'alineacion', 'flsm'], les: 4, dg: DG.vlsm,
    },
    {
      id: 'orden', sec: 2, t: 'De mayor a menor', s: 'Se reparte empezando por la red más grande: así los trozos caen alineados y no quedan huecos inservibles.',
      cap: 'El mismo reparto, en dos órdenes.',
      b: `<p>El método de VLSM es siempre el mismo:</p>
      <ol><li>Ordena las redes de <b>mayor a menor</b>.</li><li>Para cada una, calcula su prefijo.</li><li>Dale el <b>primer</b> trozo libre de ese tamaño.</li></ol>
      <p>¿Por qué ese orden? Porque todos los tamaños son potencias de 2: si van de mayor a menor, el final de cada trozo es múltiplo del tamaño del siguiente, así que puedes ponerlos <b>uno detrás de otro</b> y siempre caen alineados. Lo que sobra queda junto, al final, listo para crecer.</p>
      <p>De menor a mayor, uno detrás de otro, falla: tras Dirección (.0 a .15) el Laboratorio empezaría en .16, y no hay ningún /27 que empiece ahí. Habría que saltar hasta .32 y dejar huecos sueltos por el medio.</p>`,
      k: ['Ordena de mayor a menor.', 'Uno detrás de otro, alineados.', 'Lo libre, junto al final.'],
      rel: ['vlsm', 'alineacion'], les: 4, dg: DG.orden,
    },
    {
      id: 'alineacion', sec: 2, t: 'Cada trozo, en su sitio', s: 'Un bloque de tamaño 2ⁿ solo puede empezar en un múltiplo de 2ⁿ. No hay /27 que empiece en .40.',
      cap: '.32/27 existe; .40/27, no.',
      b: `<p>Un /27 tiene 32 direcciones y su dirección de red tiene los 5 bits de equipo a 0. Eso solo pasa en los múltiplos de 32: .0, .32, .64… <b>No hay ningún /27 que empiece en .40</b>.</p>
      <p>Si alguien escribe 192.168.10.40/27, no ha definido una red nueva: ha nombrado un equipo de la red 192.168.10.32/27. Las herramientas lo corrigen (o lo rechazan, como <code>ip route add</code>: «Invalid prefix for given prefix length»).</p>`,
      k: ['Tamaño 2ⁿ: empieza en múltiplo de 2ⁿ.', '.40/27 es un equipo de .32/27.', 'Por eso se parte por mitades.'],
      rel: ['bloque', 'orden', 'mitades'], les: 4, dg: DG.alineacion,
    },
    {
      id: 'enlaces', sec: 2, t: 'Enlaces entre routers: /30 y /31', s: 'Un enlace punto a punto solo necesita dos direcciones: un /30 (o un /31 si los dos routers lo aceptan).',
      cap: 'R1 y R2 con un /30.',
      b: `<p>Entre dos routers hay un cable con solo dos extremos. Un <b>/30</b> tiene 4 direcciones: la de red, una para cada router y el broadcast. Es el tamaño clásico para enlaces.</p>
      <p>Como en un enlace no hace falta broadcast, el RFC 3021 permite usar <b>/31</b>: dos direcciones y las dos útiles. Lo aceptan Linux, Cisco, MikroTik y casi todo lo moderno, y ahorra la mitad.</p>
      <p>En un plano VLSM los enlaces van al final: son los trozos más pequeños y rellenan los huecos que quedan.</p>`,
      k: ['/30: 2 útiles.', '/31: sin red ni broadcast.', 'Van al final del reparto.'],
      rel: ['vlsm', 'tabla'], les: 4, dg: DG.enlaces,
    },
    {
      id: 'crecer', sec: 2, t: 'Dejar sitio para crecer', s: 'Un plano ajustado al milímetro no crece. Deja libre la mitad hermana de las redes que vayan a aumentar.',
      cap: 'Pegado o con hueco al lado.',
      b: `<p>Ajustar el plano al máximo ahorra direcciones hoy, pero cuando el laboratorio pase de 25 a 40 equipos su /27 se quedará pequeño. Si al lado tiene otra red, habrá que renumerar una de las dos: cambiar IPs, gateways, reglas del cortafuegos…</p>
      <p>La costumbre: dejar libre el <b>hermano</b> de las redes que pueden crecer. Así un /27 pasa a /26 cambiando solo la máscara. Y no repartir el bloque entero si no hace falta.</p>`,
      k: ['Plano justo: no crece.', 'Libre el hermano del que crece.', 'Crecer = cambiar la máscara.'],
      rel: ['mitades', 'plano'], les: 5, dg: DG.crecer,
    },
    {
      id: 'resumen', sec: 3, t: 'Resumir rutas', s: 'Varias redes seguidas que van por el mismo sitio se anuncian con una sola ruta: la de sus bits comunes.',
      cap: 'Cuatro /24 en un /22.',
      b: `<p>Si un router tiene que llegar a 172.16.0.0/24, 172.16.1.0/24, 172.16.2.0/24 y 172.16.3.0/24, y las cuatro van por el mismo siguiente salto, no necesita cuatro rutas. Escritas en binario, las cuatro comparten los primeros <b>22 bits</b>: se resumen en <b>172.16.0.0/22</b>.</p>
      <p>A esto se le llama <b>resumen</b> de rutas (o superred, o agregación). Tablas más cortas, menos trabajo para los routers y, sobre todo, aislamiento: si la escuela cambia cómo parte su bloque por dentro, el nodo de la universidad no tiene que enterarse.</p>`,
      k: ['Mismo siguiente salto.', 'Bits comunes: el prefijo.', 'Menos rutas, menos cambios.'],
      net: 'Por eso a cada facultad se le da un bloque y no direcciones sueltas: el router central tiene una ruta por facultad.',
      rel: ['de-mas', 'lpm', 'mitades'], les: 8, dg: DG.resumen,
    },
    {
      id: 'lpm', sec: 3, t: 'Gana el prefijo más largo', s: 'Si varias rutas cubren un destino, el router usa la más concreta: la de prefijo más largo.',
      cap: 'Tres rutas cubren .150: gana la /26.',
      b: `<p>En la tabla de un router puede haber rutas que se pisan: una por defecto (0.0.0.0/0), un resumen (/24) y redes concretas (/26). No es un error: el router elige siempre la de <b>prefijo más largo</b> que cubra el destino.</p>
      <p>Eso es lo que permite resumir sin miedo: la ruta del bloque entero y las de cada red conviven, y siempre gana la más precisa. Para comprobar cuál ganaría, en Linux: <code>ip route get 192.168.10.150</code>.</p>`,
      k: ['Pueden pisarse: no pasa nada.', 'Gana la más larga.', 'ip route get lo dice.'],
      rel: ['resumen', 'bucle'], les: 9, dg: DG.lpm,
    },
    {
      id: 'de-mas', sec: 3, t: 'Un resumen que cubre de más', s: 'Si las redes no forman un bloque entero, el resumen más pequeño incluye direcciones que no son tuyas.',
      cap: '1.0 y 2.0 no hacen un /23.',
      b: `<p>Resumir solo es exacto cuando las redes forman un bloque completo y alineado. 172.16.1.0/24 y 172.16.2.0/24 son seguidas, pero <b>no son hermanas</b>: el /23 de 1.0 es 172.16.0.0/23, y el de 2.0, 172.16.2.0/23.</p>
      <p>El resumen más pequeño que contiene a las dos es 172.16.0.0/22, que también cubre 0.0 y 3.0. Si se anuncia, el tráfico para esas redes llegará a un router que no las tiene. Hay dos opciones: anunciar las dos rutas por separado, o anunciar el /22 y poner un <b>blackhole</b> para lo que no exista.</p>`,
      k: ['Exacto solo si es un bloque entero.', 'Seguidas no es lo mismo que hermanas.', 'Cubrir de más pide blackhole.'],
      err: 'Resumir a ojo, por los números parecidos: 172.16.1.0 y 172.16.2.0 «parecen» un /23 y no lo son.',
      rel: ['resumen', 'bucle'], les: 8, dg: DG['de-mas'],
    },
    {
      id: 'bucle', sec: 3, t: 'El hueco del resumen y el blackhole', s: 'Un resumen que cubre direcciones sin usar puede crear un bucle con la ruta por defecto. Se corta con una ruta blackhole.',
      cap: 'Ida y vuelta hasta que el TTL muere.',
      b: `<p>El nodo manda todo 192.168.10.0/24 a R1. Si llega un paquete para 192.168.10.253, que no está en ninguna red de la escuela, R1 no tiene ruta concreta y usa su <b>ruta por defecto</b>, que apunta… al nodo. El nodo se lo devuelve a R1. Así hasta que el TTL llega a cero: un <b>bucle de rutas</b>. En un traceroute se ve alternar las mismas dos IP.</p>
      <p>Se arregla en R1 con <code>ip route add blackhole 192.168.10.0/24</code> (en Cisco, <code>ip route 192.168.10.0 255.255.255.0 Null0</code>): lo que sea del bloque y no tenga una ruta más concreta, se tira. Las redes conectadas son más largas y siguen ganando.</p>`,
      k: ['Resumen + ruta por defecto = bucle.', 'traceroute: dos IP que se alternan.', 'blackhole del bloque en el router de dentro.'],
      rel: ['lpm', 'de-mas'], les: 9, dg: DG.bucle,
    },
    {
      id: 'solapes', sec: 4, t: 'Redes que se solapan', s: 'Si dos interfaces del mismo router tienen redes que se pisan, una de las dos queda inalcanzable.',
      cap: 'Aula y laboratorio con la misma red.',
      b: `<p>Un solape es que dos redes compartan direcciones: 192.168.10.128/26 y 192.168.10.130/26 son la misma red, y 192.168.10.0/24 contiene a 192.168.10.64/26. Si pasa entre dos interfaces de un router, para cada destino habrá una sola ruta ganadora y el tráfico de la otra red <b>saldrá por el cable equivocado</b>.</p>
      <p>Cisco lo rechaza al configurar («% 192.168.10.128 overlaps with GigabitEthernet0/1»). Linux lo acepta en silencio, y te das cuenta cuando media red deja de responder. La prevención es el plano: si cada interfaz sale de un trozo distinto, no hay solapes.</p>`,
      k: ['Dos redes con direcciones comunes.', 'Gana una; la otra queda muda.', 'Cisco avisa; Linux no.'],
      rel: ['plano', 'lpm'], les: 7, dg: DG.solapes,
    },
    {
      id: 'plano', sec: 4, t: 'El plano de direcciones', s: 'Una tabla con cada red, su bloque, su gateway y su rango: se hace antes de tocar ningún equipo.',
      cap: 'El plano de la escuela.',
      b: `<p>Antes de configurar nada se escribe el <b>plano de direcciones</b>: una fila por red, con su bloque, el gateway (por costumbre, la primera útil), el rango para el DHCP, el que se reserva para IPs fijas (impresoras, servidores) y su VLAN.</p>
      <p>Con el plano delante, configurar los routers es copiar, los solapes se ven antes de que pasen y quien venga después sabe de dónde sale cada número.</p>`,
      k: ['Una fila por red.', 'Gateway: la primera útil.', 'Se hace antes, no después.'],
      net: 'Guárdalo junto a la documentación de la red (y actualízalo). El plano que vive solo en la cabeza de una persona se pierde en cuanto esa persona se va.',
      rel: ['vlsm', 'solapes', 'crecer'], les: 6, dg: DG.plano,
    },
    {
      id: 'ipcalc', sec: 4, t: 'ipcalc y aggregate', s: 'ipcalc lista subredes y hace repartos VLSM con -s; aggregate junta redes en el mínimo de rutas.',
      cap: 'Las cuentas, en la terminal.',
      b: `<p>En Linux, <code>ipcalc</code> hace todas estas cuentas:</p>
      <ul><li><code>ipcalc 192.168.10.77/27</code>: red, broadcast y rango de una dirección.</li><li><code>ipcalc 192.168.10.0/24 26</code>: las subredes al pasar de /24 a /26.</li><li><code>ipcalc 192.168.10.0/24 -s 100 50 25</code>: el reparto VLSM para esos tamaños, y lo que sobra (<i>Unused</i>).</li></ul>
      <p>Para lo contrario está <code>aggregate</code>: recibe una lista de redes y devuelve la lista más corta que las cubre exactamente. Si te da más de una, es que no se pueden resumir sin cubrir de más.</p>`,
      k: ['ipcalc red/p nuevo: subredes.', 'ipcalc -s: VLSM.', 'aggregate: resumen exacto.'],
      rel: ['vlsm', 'resumen'], les: 5, dg: DG.ipcalc,
    },
  ],
};
