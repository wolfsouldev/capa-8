// Medios físicos (capa 1): cobre, fibra y radio. TS puro, testeable.
// Las cifras son las de los estándares (IEEE 802.3 y 802.11) redondeadas para clase.

export type MediumId = 'cat5e' | 'cat6' | 'cat6a' | 'stp' | 'mm' | 'sm' | 'wifi24' | 'wifi5';
export type Kind = 'copper' | 'fiber' | 'radio';
export type Env = 'oficina' | 'nave' | 'exterior' | 'aula';

export interface Medium {
  id: MediumId;
  name: string;
  short: string;
  kind: Kind;
  /** [velocidad en Mbps, alcance en metros], de la más rápida a la más lenta */
  modes: [number, number][];
  /** 0 = sin protección contra ruido, 1 = apantallado, 2 = inmune (luz) */
  shield: 0 | 1 | 2;
  /** coste relativo por enlace (1 barato, 4 caro) */
  cost: 1 | 2 | 3 | 4;
  poe: boolean;
  note: string;
}

export const MEDIA: Record<MediumId, Medium> = {
  cat5e: { id: 'cat5e', name: 'UTP Cat5e', short: 'Cat5e', kind: 'copper', modes: [[1000, 100]], shield: 0, cost: 1, poe: true, note: 'El cable de red más común. 1 Gbps hasta 100 m.' },
  cat6: { id: 'cat6', name: 'UTP Cat6', short: 'Cat6', kind: 'copper', modes: [[10000, 55], [1000, 100]], shield: 0, cost: 1, poe: true, note: '1 Gbps hasta 100 m y 10 Gbps solo hasta 55 m.' },
  cat6a: { id: 'cat6a', name: 'UTP Cat6A', short: 'Cat6A', kind: 'copper', modes: [[10000, 100]], shield: 0, cost: 2, poe: true, note: '10 Gbps hasta 100 m. Más grueso y rígido.' },
  stp: { id: 'stp', name: 'S/FTP Cat6A apantallado', short: 'STP', kind: 'copper', modes: [[10000, 100]], shield: 1, cost: 2, poe: true, note: 'Lámina y malla metálica alrededor de los pares: aguanta el ruido eléctrico.' },
  mm: { id: 'mm', name: 'Fibra multimodo OM3', short: 'Fibra MM', kind: 'fiber', modes: [[10000, 300], [1000, 550]], shield: 2, cost: 3, poe: false, note: 'Luz de un LED o láser barato. Dentro de un edificio o un campus pequeño.' },
  sm: { id: 'sm', name: 'Fibra monomodo OS2', short: 'Fibra SM', kind: 'fiber', modes: [[10000, 10000]], shield: 2, cost: 4, poe: false, note: 'Un solo haz de láser por un núcleo de 9 µm. Kilómetros sin repetir.' },
  wifi24: { id: 'wifi24', name: 'Wi-Fi 2,4 GHz', short: 'Wi-Fi 2,4', kind: 'radio', modes: [[150, 45]], shield: 0, cost: 2, poe: false, note: 'Llega más lejos y atraviesa mejor las paredes, pero es más lento y está saturado.' },
  wifi5: { id: 'wifi5', name: 'Wi-Fi 5 GHz', short: 'Wi-Fi 5', kind: 'radio', modes: [[866, 30]], shield: 0, cost: 2, poe: false, note: 'Mucho más rápido y con más canales, pero las paredes lo frenan más.' },
};
export const MEDIA_LIST = Object.values(MEDIA);

export interface Site {
  id: string;
  name: string;
  kind: 'rack' | 'pc' | 'ap' | 'camera' | 'building' | 'server' | 'machine';
  x: number;
  y: number;
}
export interface MLink {
  id: string;
  a: string;
  b: string;
  /** metros de cable (o de aire para Wi-Fi) */
  dist: number;
  env: Env;
  /** Mbps que hacen falta */
  need: number;
  /** el equipo del extremo b se alimenta por el cable (cámara, punto de acceso) */
  poe?: boolean;
  /** paredes en medio (solo cuenta para radio) */
  walls?: number;
  /** el extremo no puede llevar cable (portátil, móvil) */
  wireless?: boolean;
  medium: MediumId | null;
}

export interface LinkEval {
  up: boolean;
  /** Mbps reales del enlace */
  speed: number;
  /** tasa de errores: none, some (tramas con CRC malo de vez en cuando), many */
  errors: 'none' | 'some' | 'many';
  /** cumple todo lo que pide el enlace */
  ok: boolean;
  /** 0 a 100, para la barra de calidad */
  quality: number;
  reasons: string[];
}

/** alcance efectivo de la radio con paredes en medio */
export function radioRange(m: Medium, walls = 0) {
  const base = m.modes[0][1];
  const k = m.id === 'wifi5' ? 0.55 : 0.72;
  return Math.round(base * Math.pow(k, walls));
}
