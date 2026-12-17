// Miniaturas de las tarjetas del carrusel (lecciones, retos, escenarios).
const INK = '#262c38',
  A = '#2b59c3',
  A2 = '#9fb6ea',
  G = '#2e9e6a',
  R = '#d64545',
  O = '#f2a541',
  P = '#8f96a3';
const sw = (y: number, c = INK) =>
  `<rect x="8" y="${y}" width="48" height="16" rx="3" fill="${c}"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${13 + i * 7}" y="${y + 5}" width="4.5" height="6" rx="1" fill="${i < 2 ? A : P}"/>`).join('')}`;
const pc = (x: number, y: number, c = INK) => `<rect x="${x - 8}" y="${y - 6}" width="16" height="11" rx="2" fill="none" stroke="${c}" stroke-width="2"/><path d="M${x - 4} ${y + 9}h8M${x} ${y + 5}v4" stroke="${c}" stroke-width="2"/>`;

const B: Record<string, string> = {
  switch: `${sw(20)}<path d="M20 14a14 14 0 0 1 24 0" fill="none" stroke="${A}" stroke-width="2.5" stroke-linecap="round"/>`,
  vlan: `<rect x="5" y="9" width="25" height="34" rx="6" fill="none" stroke="${A2}" stroke-width="1.6" stroke-dasharray="3 2"/><rect x="34" y="9" width="25" height="34" rx="6" fill="none" stroke="${A}" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="17" cy="20" r="4" fill="${A2}"/><circle cx="17" cy="33" r="4" fill="${A2}"/><circle cx="46" cy="26" r="4" fill="${A}"/>`,
  pvid: `<rect x="34" y="14" width="22" height="24" rx="4" fill="${INK}"/><text x="45" y="31" font-family="JetBrains Mono" font-size="10" fill="#fff" text-anchor="middle">10</text><path d="M6 26h22M22 20l6 6-6 6" stroke="${A}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  trunk: `<rect x="3" y="16" width="12" height="20" rx="3" fill="${INK}"/><rect x="49" y="16" width="12" height="20" rx="3" fill="${INK}"/><path d="M15 21h34" stroke="${A2}" stroke-width="2.5"/><path d="M15 26h34" stroke="${A}" stroke-width="2.5"/><path d="M15 31h34" stroke="${G}" stroke-width="2.5"/>`,
  mix: `<path d="M32 7l20 36H12z" fill="#fbf0d8" stroke="${O}" stroke-width="2"/><circle cx="27" cy="33" r="3.5" fill="${A}"/><circle cx="37" cy="33" r="3.5" fill="${G}"/><path d="M32 17v8" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`,
  warn: `<path d="M32 7l20 36H12z" fill="#fbf0d8" stroke="${O}" stroke-width="2"/><path d="M32 18v12M32 35v1" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
  server: [8, 20, 32].map((y) => `<rect x="14" y="${y}" width="36" height="10" rx="2.5" fill="${INK}"/><circle cx="20" cy="${y + 5}" r="1.8" fill="#3ddc97"/><rect x="30" y="${y + 3.5}" width="14" height="3" rx="1" fill="${P}"/>`).join(''),
  fw: `<rect x="10" y="9" width="44" height="34" rx="3" fill="${A}"/><path d="M10 20.3h44M10 31.6h44M24 9v11.3M40 20.3v11.3M24 31.6V43" stroke="#e7edfa" stroke-width="2"/>`,
  loop: `${sw(6)}${sw(32)}<path d="M14 22v10M50 22v10" stroke="${A}" stroke-width="2.5"/><path d="M30 24a5 5 0 1 1 4 6" fill="none" stroke="${R}" stroke-width="2"/>`,
  save: `<path d="M16 8h26l8 8v28a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z" fill="${INK}"/><rect x="21" y="8" width="18" height="11" fill="${A}"/><rect x="20" y="29" width="24" height="17" rx="1" fill="#efe8d8"/>`,
  port: sw(18, '#3d4450'),
  cable: `${pc(14, 24)}${pc(50, 24)}<path d="M14 33c0 10 36 10 36 0" fill="none" stroke="${O}" stroke-width="2.5"/>`,
  star: `${sw(30)}${pc(12, 12)}${pc(32, 10)}${pc(52, 12)}<path d="M12 21l6 9M32 19v11M52 21l-6 9" stroke="${O}" stroke-width="2"/>`,
  broken: `${pc(12, 24)}${pc(52, 24)}<path d="M20 26h9M35 26h9" stroke="${O}" stroke-width="2.5"/><path d="M29 20l6 12M35 20l-6 12" stroke="${R}" stroke-width="2.2"/>`,
  two: `<rect x="2" y="20" width="24" height="12" rx="3" fill="${INK}"/><rect x="38" y="20" width="24" height="12" rx="3" fill="${INK}"/><path d="M26 26h12" stroke="${A}" stroke-width="3"/>`,
  hub: `<rect x="8" y="20" width="48" height="14" rx="7" fill="none" stroke="${INK}" stroke-width="2.4"/>${[0, 1, 2].map((i) => `<path d="M${18 + i * 14} 14v-6M${18 + i * 14} 40v6" stroke="${O}" stroke-width="2"/>`).join('')}`,
  mac: `<rect x="4" y="16" width="56" height="20" rx="4" fill="#fffdf8" stroke="${INK}" stroke-width="2"/><text x="32" y="30" font-family="JetBrains Mono" font-size="8.5" fill="${INK}" text-anchor="middle">AA:BB:CC</text>`,
  learn: `${sw(30)}<rect x="12" y="6" width="40" height="18" rx="3" fill="#fffdf8" stroke="${A}" stroke-width="2"/><path d="M17 12h12M17 18h20" stroke="${A}" stroke-width="2"/>`,
  bcast: `<circle cx="32" cy="26" r="5" fill="${O}"/><path d="M20 14a17 17 0 0 0 0 24M44 14a17 17 0 0 1 0 24M14 8a25 25 0 0 0 0 36M50 8a25 25 0 0 1 0 36" fill="none" stroke="${O}" stroke-width="2.2" stroke-linecap="round"/>`,
  clock: `<circle cx="32" cy="26" r="17" fill="#fffdf8" stroke="${INK}" stroke-width="2.4"/><path d="M32 15v11l8 5" stroke="${A}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  spy: `${sw(30)}${pc(14, 12)}${pc(50, 12, R)}<path d="M14 21v9M50 21v9" stroke="${O}" stroke-width="2"/>`,
  build: `${sw(6)}${sw(32)}<path d="M32 22v10" stroke="${O}" stroke-width="3"/>`,
  bits: [1, 1, 0, 0, 1, 0, 1, 0].map((b, i) => `<rect x="${4 + i * 7.2}" y="18" width="6" height="16" rx="1.5" fill="${b ? INK : '#fffdf8'}" stroke="${INK}" stroke-width="1.2"/>`).join(''),
  mask: `${Array.from({ length: 8 }, (_, i) => `<rect x="${4 + i * 7.2}" y="18" width="6" height="16" rx="1.5" fill="${i < 5 ? G : A2}"/>`).join('')}<path d="M39.5 10v32" stroke="${INK}" stroke-width="2" stroke-dasharray="3 2"/>`,
  gw: `<rect x="3" y="12" width="22" height="30" rx="5" fill="#eef3fc" stroke="${A2}" stroke-width="1.6" stroke-dasharray="3 2"/><rect x="39" y="12" width="22" height="30" rx="5" fill="#edf7f1" stroke="${G}" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M14 27h36" stroke="${O}" stroke-width="2.5"/><circle cx="32" cy="27" r="8" fill="${INK}"/><path d="M28 27h8M33 24l3 3-3 3" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  route: `<rect x="6" y="8" width="52" height="36" rx="4" fill="#fffdf8" stroke="${INK}" stroke-width="2"/><rect x="8" y="22" width="48" height="10" fill="#e7edfa"/><path d="M12 16h22M12 27h30M12 38h18" stroke="${P}" stroke-width="2.4" stroke-linecap="round"/><path d="M12 27h30" stroke="${A}" stroke-width="2.4" stroke-linecap="round"/><path d="M46 24l4 3-4 3" stroke="${A}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  ipnet: `${pc(14, 16)}${pc(50, 16)}${pc(32, 40, R)}<rect x="4" y="2" width="56" height="26" rx="6" fill="none" stroke="${G}" stroke-width="1.8" stroke-dasharray="3 2"/>`,
  dhcp: `${pc(14, 40)}<rect x="40" y="6" width="18" height="22" rx="3" fill="${INK}"/><path d="M44 12h10M44 17h10M44 22h10" stroke="#fff" stroke-width="1.6"/><path d="M20 32 38 20" stroke="${A}" stroke-width="2.4" stroke-linecap="round"/><path d="M42 30 24 42" stroke="${G}" stroke-width="2.4" stroke-linecap="round"/><path d="M33 19l5 1-2 5M29 43l-5-1 2-5" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="${INK}"/>`,
  lease: `<rect x="5" y="20" width="54" height="12" rx="6" fill="#fffdf8" stroke="${INK}" stroke-width="2"/><rect x="7" y="22" width="25" height="8" rx="4" fill="${G}"/><rect x="32" y="22" width="17" height="8" fill="${O}"/><rect x="49" y="22" width="8" height="8" rx="3" fill="${R}"/><path d="M24 12v28" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`,
  relay: `<rect x="3" y="12" width="20" height="30" rx="5" fill="#eef3fc" stroke="${A2}" stroke-width="1.6" stroke-dasharray="3 2"/><rect x="41" y="12" width="20" height="30" rx="5" fill="#edf7f1" stroke="${G}" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="32" cy="27" r="7" fill="${INK}"/><path d="M50 27H40M24 27H14" stroke="${A}" stroke-width="2.4" stroke-linecap="round"/><path d="M18 23l-4 4 4 4" stroke="${A}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  rogue: `${sw(32)}<rect x="40" y="6" width="18" height="14" rx="3" fill="${R}"/><path d="M44 6V1M54 6V1" stroke="${R}" stroke-width="2" stroke-linecap="round"/><path d="M49 20v12" stroke="${R}" stroke-width="2"/>${pc(14, 14)}<path d="M14 23v9" stroke="${INK}" stroke-width="2"/>`,
};

export const thumb = (k?: string) => `<svg viewBox="0 0 64 52" width="54" height="44" aria-hidden="true">${B[k || 'switch'] || B.switch}</svg>`;
