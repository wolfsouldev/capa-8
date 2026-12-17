// Kit de diagramas: funciones que devuelven SVG en texto. Se usan al generar las fichas
// de concepto (en el servidor) y dentro de los laboratorios. Port de los helpers `G` de Aprende VLAN.

export const FONT = {
  d: "'Bricolage Grotesque',sans-serif",
  b: "'Atkinson Hyperlegible',sans-serif",
  m: "'JetBrains Mono',monospace",
  h: "'Caveat',cursive",
};
export const INK = '#1d2330';
export const MUTE = '#767985';
export const SOFT = '#4a5163';
export const LINE = '#cfc5ae';
export const SHEET = '#fffdf8';
export const DARK = '#262c38';
export const GREY = '#9aa1ab';
export const OK = '#2e9e6a';
export const BAD = '#d64545';
export const WARN = '#d98a12';
export const ACC = '#2b59c3';
export const ACC_T = '#e7edfa';
export const ACC_S = '#aebfe8';
export const ACC_D = '#1c3d8c';
/** zonas de red del módulo 7: [fondo, borde, texto] */
export const ZONE = { a: ['#eef3fc', '#b9c9ec', '#2b4f9e'], b: ['#edf7f1', '#b4dbc4', '#23744d'], c: ['#fbf2e4', '#e6c99a', '#8a5a0b'] } as const;
export const LAYER = { 1: '#e4572e', 2: '#f2a541', 3: '#2e9e6a', 4: '#2d6cdf', 7: '#8a4fd8', 8: '#d6336c' } as const;

/** Color estable para cada número de VLAN (mismo que en Aprende VLAN). */
export const vcolor = (v: number | null | undefined) =>
  v == null ? GREY : `hsl(${Math.round((v * 137.508 + 18) % 360)} 66% 45%)`;

const MKS: string[] = [];
export const mk = (c: string) => {
  if (!MKS.includes(c)) MKS.push(c);
  return 'mk' + MKS.indexOf(c);
};

type P = [number, number];
interface TOpt { f?: string; s?: number; w?: number; c?: string; a?: string; ls?: string; rot?: number; lh?: number }

export const G = {
  svg: (h: number, lab: string, b: string, w = 640) =>
    `<svg class="dg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${lab}"><defs>${MKS.map(
      (c, i) => `<marker id="mk${i}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`,
    ).join('')}</defs>${b}</svg>`,
  t: (x: number, y: number, s: string | number | (string | number)[], o: TOpt = {}) => {
    const L = ([] as (string | number)[]).concat(s);
    return `<text x="${x}" y="${y}" font-family="${o.f || FONT.b}" font-size="${o.s || 13}" font-weight="${o.w || 400}" fill="${o.c || SOFT}" text-anchor="${o.a || 'middle'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.rot != null ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''}>${L.map((l, i) => `<tspan x="${x}" dy="${i ? (o.lh || 1.3) + 'em' : 0}">${l}</tspan>`).join('')}</text>`;
  },
  /** nota «a mano» con la fuente Caveat */
  hand: (x: number, y: number, s: string | string[], c = ACC_D, o: TOpt = {}) => G.t(x, y, s, { f: FONT.h, s: 19, w: 600, c, ...o }),
  sw: (x: number, y: number, w: number, lab: string, h = 50, pos: 'bl' | 'tl' | 'bc' = 'bl') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${DARK}"/>` +
    (lab ? G.t(pos === 'bc' ? x + w / 2 : x + 10, pos === 'tl' ? y + 13 : y + h - 7, lab, { f: FONT.m, s: 9, c: '#a7adb8', a: pos === 'bc' ? 'middle' : 'start', ls: '.12em' }) : ''),
  port: (x: number, y: number, n: string | number | null, c?: string | null, o: { t?: boolean } = {}) =>
    `<rect x="${x - 12}" y="${y - 10}" width="24" height="20" rx="3" fill="${c || '#13161c'}" stroke="${o.t ? '#fff' : '#69707c'}" stroke-width="${o.t ? 1.5 : 1}"${o.t ? ' stroke-dasharray="3 2"' : ''}/>` +
    (n != null ? G.t(x, y + 3.5, n, { f: FONT.m, s: 9, c: '#fff', w: 600 }) : ''),
  w: (pts: P[], c?: string, o: { sw?: number; d?: boolean | string; m?: boolean | string } = {}) =>
    `<path d="M${pts.map((p) => p.join(' ')).join('L')}" fill="none" stroke="${c || GREY}" stroke-width="${o.sw || 3}"${o.d ? ` stroke-dasharray="${o.d === true ? '8 5' : o.d}"` : ''} stroke-linejoin="round" stroke-linecap="round"${o.m ? ` marker-end="url(#${mk(o.m === true ? c || GREY : o.m)})"` : ''}/>`,
  env: (x: number, y: number, c: string, lab?: string, o: { pf?: string; pc?: string } = {}) =>
    `<g><rect x="${x - 14}" y="${y - 10}" width="28" height="20" rx="3" fill="${c}"/><path d="M${x - 13} ${y - 9}L${x} ${y + 2}L${x + 13} ${y - 9}" fill="none" stroke="#fff" stroke-width="1.6"/>${
      lab ? `<rect x="${x - lab.length * 3.2 - 7}" y="${y - 31}" width="${lab.length * 6.4 + 14}" height="17" rx="8.5" fill="${o.pf || INK}"/>` + G.t(x, y - 19, lab, { f: FONT.m, s: 10, c: o.pc || '#fff', w: 500 }) : ''
    }</g>`,
  box: (x: number, y: number, w: number, h: number, lines: string | string[] | null, o: { s?: number; r?: number; fill?: string; st?: string; sw?: number; d?: boolean; c?: string; f?: string; mono2?: boolean } = {}) => {
    const L = lines ? ([] as string[]).concat(lines) : [],
      s = o.s || 13,
      y0 = y + h / 2 - ((L.length - 1) * s * 1.3) / 2 + s * 0.35;
    return (
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r || 10}" fill="${o.fill || SHEET}" stroke="${o.st || LINE}" stroke-width="${o.sw || 1.3}"${o.d ? ' stroke-dasharray="5 4"' : ''}/>` +
      L.map((l, i) => G.t(x + w / 2, y0 + i * s * 1.3, l, { s: i ? s - 1.5 : s, w: i ? 400 : 700, c: o.c || (i ? SOFT : INK), f: i && o.mono2 ? FONT.m : o.f || FONT.b })).join('')
    );
  },
  dev: (x: number, y: number, k: 'pc' | 'server' | 'fw' | 'sw' | 'hub' | 'router' | 'cloud' | 'printer', name: string, sub?: string, c?: string) => {
    const bx = x - 58,
      by = y - 16;
    return (
      `<rect x="${x - 66}" y="${y - 26}" width="132" height="52" rx="9" fill="${SHEET}" stroke="${c || LINE}" stroke-width="${c ? 2 : 1.3}"/><rect x="${bx}" y="${by}" width="32" height="32" rx="7" fill="#efe8d8"/>` +
      `<g fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${glyph(k, bx + 16, by + 16)}</g>` +
      G.t(x - 18, y - 3, name, { f: FONT.d, s: 13.5, w: 700, c: INK, a: 'start' }) +
      (sub ? G.t(x - 18, y + 13, sub, { f: FONT.m, s: 9.5, c: MUTE, a: 'start' }) : '')
    );
  },
  mini: (x: number, y: number, c: string, lab?: string, below?: boolean) =>
    `<rect x="${x - 16}" y="${y - 12}" width="32" height="22" rx="3" fill="${SHEET}" stroke="${c}" stroke-width="2.5"/><path d="M${x - 7} ${y + 16}h14M${x} ${y + 10}v6" stroke="${c}" stroke-width="2.5" fill="none"/>` +
    (lab ? G.t(x, below ? y + 34 : y - 20, lab, { f: FONT.d, s: 12, w: 600, c: INK }) : ''),
  ok: (x: number, y: number, r = 10) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${OK}"/><path d="M${x - r * 0.45} ${y}l${r * 0.3} ${r * 0.32} ${r * 0.55}-${r * 0.62}" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  bad: (x: number, y: number, r = 10) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${BAD}"/><path d="M${x - r * 0.38} ${y - r * 0.38}l${r * 0.76} ${r * 0.76}M${x + r * 0.38} ${y - r * 0.38}l-${r * 0.76} ${r * 0.76}" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`,
  chip: (x: number, y: number, c: string, s: string) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${c}"/>` + G.t(x + 11, y + 4.5, s, { a: 'start', s: 12.5, w: 700, c: INK }),
  panel: (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#fbf7ee" stroke="#e0d6c1"/>`,
  title: (x: number, y: number, s: string, c = INK, a = 'middle') => G.t(x, y, s, { f: FONT.d, s: 14, w: 700, c, a, ls: '.05em' }),
};

/** Iconos de equipo centrados en (cx, cy), trazo de 1.6. */
export function glyph(k: string, cx: number, cy: number) {
  const x = cx - 16,
    y = cy - 16;
  switch (k) {
    case 'pc':
      return `<rect x="${x + 7}" y="${y + 8}" width="18" height="13" rx="1.5"/><path d="M${x + 12} ${y + 25}h8M${x + 16} ${y + 21}v4"/>`;
    case 'server':
      return `<rect x="${x + 8}" y="${y + 6}" width="16" height="6" rx="1"/><rect x="${x + 8}" y="${y + 13}" width="16" height="6" rx="1"/><rect x="${x + 8}" y="${y + 20}" width="16" height="6" rx="1"/>`;
    case 'fw':
      return `<rect x="${x + 7}" y="${y + 8}" width="18" height="16" rx="1.5"/><path d="M${x + 7} ${y + 13.3}h18M${x + 7} ${y + 18.6}h18M${x + 13} ${y + 8}v5.3M${x + 19} ${y + 13.3}v5.3M${x + 13} ${y + 18.6}v5.4"/>`;
    case 'hub':
      return `<rect x="${x + 5}" y="${y + 11}" width="22" height="10" rx="5"/><circle cx="${x + 11}" cy="${y + 16}" r="1"/><circle cx="${x + 16}" cy="${y + 16}" r="1"/><circle cx="${x + 21}" cy="${y + 16}" r="1"/>`;
    case 'router':
      return `<circle cx="${cx}" cy="${cy}" r="10"/><path d="M${cx - 6} ${cy - 3}h12M${cx + 3} ${cy - 6}l3 3-3 3M${cx + 6} ${cy + 3}h-12M${cx - 3} ${cy}l-3 3 3 3"/>`;
    case 'cloud':
      return `<path d="M${x + 9} ${y + 23}h15a5 5 0 0 0 0-10 7 7 0 0 0-13-2 5 5 0 0 0-2 12z"/>`;
    case 'laptop':
      return `<rect x="${x + 9}" y="${y + 9}" width="14" height="10" rx="1"/><path d="M${x + 5} ${y + 23}h22l-2.5-4h-17z"/>`;
    case 'wifi':
      return `<rect x="${x + 6}" y="${y + 18}" width="20" height="7" rx="1.5"/><path d="M${x + 13} ${y + 14}a4.5 4.5 0 0 1 6 0M${x + 10} ${y + 11}a8.5 8.5 0 0 1 12 0M${x + 10} ${y + 21.5}h2"/>`;
    case 'printer':
      return `<rect x="${x + 7}" y="${y + 13}" width="18" height="9" rx="1.5"/><path d="M${x + 11} ${y + 13}v-5h10v5M${x + 11} ${y + 19}h10v6h-10z"/>`;
    default:
      return `<rect x="${x + 5}" y="${y + 11}" width="22" height="10" rx="2"/><path d="M${x + 9} ${y + 16}h2M${x + 14} ${y + 16}h2M${x + 19} ${y + 16}h2"/>`;
  }
}
