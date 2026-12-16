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

export function evalLink(l: MLink): LinkEval {
  const reasons: string[] = [];
  if (!l.medium) return { up: false, speed: 0, errors: 'none', ok: false, quality: 0, reasons: ['Falta elegir el medio.'] };
  const m = MEDIA[l.medium];
  let up = true;
  let speed = 0;
  let errors: LinkEval['errors'] = 'none';
  let quality = 100;

  if (l.wireless && m.kind !== 'radio') {
    return { up: false, speed: 0, errors: 'none', ok: false, quality: 0, reasons: ['Ese equipo no tiene puerto de cable: solo se puede conectar por radio.'] };
  }

  if (m.kind === 'radio') {
    const range = radioRange(m, l.walls);
    const max = m.modes[0][0];
    if (l.dist > range) {
      up = false;
      reasons.push(`Fuera de cobertura: ${l.walls ? `con ${l.walls} pared${l.walls > 1 ? 'es' : ''} ` : ''}esta banda llega a unos ${range} m y hay ${l.dist} m.`);
    } else {
      const r = l.dist / range;
      speed = Math.round(max * (r < 0.4 ? 1 : r < 0.75 ? 0.55 : 0.25));
      quality = Math.round(100 - r * 70);
      if (r >= 0.75) {
        errors = 'some';
        reasons.push('Muy cerca del límite de cobertura: la señal llega débil y hay que repetir tramas.');
      }
    }
    if (l.env === 'nave') {
      errors = errors === 'none' ? 'some' : 'many';
      quality -= 25;
      reasons.push('Las estructuras metálicas y las máquinas reflejan y tapan la señal de radio.');
    }
  } else {
    const fit = m.modes.find(([, r]) => l.dist <= r);
    if (fit) speed = fit[0];
    else if (m.kind === 'copper' && l.dist <= 120) {
      speed = 100;
      errors = 'many';
      quality = 30;
      reasons.push(`El cobre se atenúa: pasados los 100 m la señal llega tan débil que el enlace baja a 100 Mbps y llega con errores.`);
    } else {
      up = false;
      reasons.push(
        m.kind === 'copper'
          ? `${l.dist} m es demasiado para cobre: el límite es 100 m. La señal no llega.`
          : `${l.dist} m supera el alcance de esta fibra (${m.modes[m.modes.length - 1][1]} m): la luz llega demasiado débil.`,
      );
    }
    if (up && fit && m.modes.length > 1 && fit !== m.modes[0]) reasons.push(`A ${l.dist} m este medio no da ${fmt(m.modes[0][0])}: se queda en ${fmt(speed)}.`);
    if (up && m.kind === 'copper' && l.env === 'nave' && m.shield === 0) {
      errors = 'many';
      quality = Math.min(quality, 35);
      reasons.push('Junto a motores y cables de fuerza el ruido eléctrico se mete en el UTP: tramas con errores (CRC).');
    }
    if (up && m.kind === 'copper' && l.env === 'exterior') {
      errors = errors === 'none' ? 'some' : errors;
      quality = Math.min(quality, 45);
      reasons.push('Entre edificios el cobre conecta dos tomas de tierra distintas y atrae rayos: entre edificios se usa fibra.');
    }
  }

  if (l.poe && !m.poe) reasons.push('Este equipo se alimenta por el cable de red (PoE). Ni la fibra ni la radio llevan corriente.');
  if (up && speed < l.need) reasons.push(`Hacen falta ${fmt(l.need)} y el enlace da ${fmt(speed)}.`);

  const risky = m.kind === 'copper' && l.env === 'exterior';
  const ok = up && speed >= l.need && errors === 'none' && !risky && !(l.poe && !m.poe);
  if (ok && !reasons.length) reasons.push('Enlace limpio: llega a la velocidad que hace falta y sin errores.');
  return { up, speed: up ? speed : 0, errors, ok, quality: up ? Math.max(5, Math.min(100, quality)) : 0, reasons };
}

export const fmt = (mbps: number) => (mbps >= 1000 ? `${mbps / 1000} Gbps` : `${mbps} Mbps`);

/** bits que llegan al otro lado: con errores se cambian algunos (determinista por semilla) */
export function receive(bits: string, e: LinkEval, seed = 1): { bits: string; flipped: number[] } {
  if (!e.up) return { bits: '', flipped: [] };
  const flips = e.errors === 'many' ? [1, 4, 6] : e.errors === 'some' ? [(seed * 5) % bits.length] : [];
  const out = bits.split('').map((b, i) => (flips.includes(i) ? (b === '1' ? '0' : '1') : b));
  return { bits: out.join(''), flipped: flips };
}

// ---------------------------------------------------------------------------
// Taller de cables: crimpar un RJ45 y probarlo.

export type Wire = 'bn' | 'n' | 'bv' | 'a' | 'ba' | 'v' | 'bm' | 'm';
export const WIRES: Record<Wire, { name: string; pair: number; solid: boolean }> = {
  bn: { name: 'blanco-naranja', pair: 2, solid: false },
  n: { name: 'naranja', pair: 2, solid: true },
  bv: { name: 'blanco-verde', pair: 3, solid: false },
  a: { name: 'azul', pair: 1, solid: true },
  ba: { name: 'blanco-azul', pair: 1, solid: false },
  v: { name: 'verde', pair: 3, solid: true },
  bm: { name: 'blanco-marrón', pair: 4, solid: false },
  m: { name: 'marrón', pair: 4, solid: true },
};
export const T568B: Wire[] = ['bn', 'n', 'bv', 'a', 'ba', 'v', 'bm', 'm'];
export const T568A: Wire[] = ['bv', 'v', 'bn', 'a', 'ba', 'n', 'bm', 'm'];
/** pines que van juntos en un par trenzado (1-2, 3-6, 4-5, 7-8) */
export const PIN_PAIRS: [number, number][] = [[0, 1], [2, 5], [3, 4], [6, 7]];

export type End = (Wire | null)[];
export const emptyEnd = (): End => [null, null, null, null, null, null, null, null];

export const stdOf = (e: End): 'A' | 'B' | null =>
  e.every((w, i) => w === T568B[i]) ? 'B' : e.every((w, i) => w === T568A[i]) ? 'A' : null;

export interface CableTest {
  /** para cada pin del extremo 1, el pin del extremo 2 con el mismo hilo (o null si está abierto) */
  map: (number | null)[];
  kind: 'directo' | 'cruzado' | 'consola' | 'par-partido' | 'mal-cableado' | 'abierto' | 'vacio';
  stdA: 'A' | 'B' | null;
  stdB: 'A' | 'B' | null;
  /** velocidad que negociaría un PC con un switch con este cable */
  speed: number;
  msg: string;
}

export function testCable(a: End, b: End): CableTest {
  const stdA = stdOf(a),
    stdB = stdOf(b);
  if (a.every((w) => !w) && b.every((w) => !w)) return { map: a.map(() => null), kind: 'vacio', stdA, stdB, speed: 0, msg: 'El cable todavía no tiene hilos en los conectores.' };
  const map = a.map((w) => (w ? (b.indexOf(w) >= 0 ? b.indexOf(w) : null) : null));
  const open = map.map((m, i) => (m == null ? i : -1)).filter((i) => i >= 0);
  // pares que usa cada velocidad: 100 Mbps solo 1-2 y 3-6; 1 Gbps los cuatro
  const pairsOk = (pins: number[]) => pins.every((p) => map[p] != null);
  const fast = pairsOk([0, 1, 2, 5]);
  const straight = map.every((m, i) => m === i);
  const crossed = map[0] === 2 && map[1] === 5 && map[2] === 0 && map[5] === 1;
  // un par trenzado tiene que llevar dos hilos del mismo color
  const paired = (e: End) => PIN_PAIRS.every(([x, y]) => !e[x] || !e[y] || WIRES[e[x]!].pair === WIRES[e[y]!].pair);

  if (open.length) {
    const pins = open.map((i) => i + 1).join(', ');
    if (fast && straight === false && !map.every((m, i) => m == null || m === i))
      return { map, kind: 'mal-cableado', stdA, stdB, speed: 0, msg: `Pines sin continuidad (${pins}) y además hay hilos cruzados.` };
    if (fast && paired(a) && map.every((m, i) => m == null || m === i))
      return { map, kind: 'abierto', stdA, stdB, speed: 100, msg: `Faltan los pines ${pins}. Con solo los pares 1-2 y 3-6 el enlace sube, pero a 100 Mbps: Gigabit necesita los cuatro pares.` };
    return { map, kind: 'abierto', stdA, stdB, speed: 0, msg: `Faltan los pines ${pins}. Sin los pares 1-2 y 3-6 no hay enlace.` };
  }
  if (straight) {
    if (stdA) return { map, kind: 'directo', stdA, stdB, speed: 1000, msg: `Cable directo ${stdA === 'B' ? 'T568B' : 'T568A'} en los dos extremos. Continuidad 1 a 8 y pares bien trenzados: Gigabit.` };
    if (!paired(a))
      return { map, kind: 'par-partido', stdA, stdB, speed: 100, msg: 'Continuidad 1 a 8, pero los pares están partidos: los hilos 3 y 6 no son del mismo par. El tester simple da OK, y en la práctica hay diafonía, errores y no llega a Gigabit.' };
    return { map, kind: 'directo', stdA, stdB, speed: 1000, msg: 'Continuidad 1 a 8 con los pares juntos, aunque el orden de colores no es estándar. Funciona, pero cualquiera que lo repare se va a liar: usa T568B.' };
  }
  if (crossed && stdA && stdB && stdA !== stdB)
    return { map, kind: 'cruzado', stdA, stdB, speed: 1000, msg: 'Cable cruzado: T568A en un lado y T568B en el otro. Antes hacía falta para unir dos PC; hoy casi todas las tarjetas tienen Auto-MDIX y se apañan con cualquiera.' };
  if (map.every((m, i) => m === 7 - i))
    return { map, kind: 'consola', stdA, stdB, speed: 0, msg: 'Cable de consola (rollover): el pin 1 llega al 8, el 2 al 7… Es el cable azul plano para entrar al puerto de consola de un switch o router. Para datos no sirve: no hay enlace Ethernet.' };
  return { map, kind: 'mal-cableado', stdA, stdB, speed: 0, msg: 'Los hilos no van al mismo pin en los dos extremos. No hay enlace fiable.' };
}

/** convenciones para armar un cable: el orden de cada extremo */
export type Norm = 'B' | 'A' | 'X' | 'R';
export const NORMS: { id: Norm; name: string; desc: string; ends: [Wire[], Wire[]] }[] = [
  { id: 'B', name: 'T568B (la más común)', desc: 'Cable directo con T568B en los dos extremos. Es el que vas a encontrar en casi todas las redes.', ends: [T568B, T568B] },
  { id: 'A', name: 'T568A', desc: 'Cable directo con T568A en los dos extremos. Lo piden algunas instalaciones (gobierno de EE. UU., algunas obras nuevas). Funciona igual que B.', ends: [T568A, T568A] },
  { id: 'X', name: 'Cruzado (B + A)', desc: 'T568B en un extremo y T568A en el otro: cruza los pares naranja y verde. Antes unía dos PC o dos switches; hoy Auto-MDIX lo hace innecesario.', ends: [T568B, T568A] },
  { id: 'R', name: 'Consola / rollover', desc: 'El orden de un extremo al revés en el otro (1↔8, 2↔7…). Es el cable de consola para configurar switches y routers por su puerto serie.', ends: [T568B, [...T568B].reverse()] },
];
export const normOf = (id: Norm) => NORMS.find((n) => n.id === id) ?? NORMS[0];

// ---------------------------------------------------------------------------
// Negociación de velocidad y dúplex entre una tarjeta y el puerto del switch.

export interface PortCfg {
  auto: boolean;
  speed: 10 | 100 | 1000;
  duplex: 'Full' | 'Half';
}
export interface Nego {
  up: boolean;
  speed: number;
  /** dúplex de cada lado (pueden no coincidir) */
  pc: 'Full' | 'Half';
  sw: 'Full' | 'Half';
  mismatch: boolean;
  msg: string;
}

/** cable = velocidad máxima que permite el cable (0 = sin enlace) */
export function negotiate(pc: PortCfg, sw: PortCfg, cable: number): Nego {
  if (!cable) return { up: false, speed: 0, pc: 'Half', sw: 'Half', mismatch: false, msg: 'No hay señal en el cable: sin enlace.' };
  if (pc.auto && sw.auto) {
    const s = Math.min(1000, cable);
    return { up: true, speed: s, pc: 'Full', sw: 'Full', mismatch: false, msg: `Los dos lados negocian: ${fmt(s)} en full dúplex.` };
  }
  if (!pc.auto && !sw.auto) {
    if (pc.speed !== sw.speed) return { up: false, speed: 0, pc: pc.duplex, sw: sw.duplex, mismatch: false, msg: 'Las dos velocidades están fijadas a mano y no coinciden: no hay enlace.' };
    if (pc.speed > cable) return { up: false, speed: 0, pc: pc.duplex, sw: sw.duplex, mismatch: false, msg: 'Se ha forzado una velocidad que este cable no aguanta.' };
    const mm = pc.duplex !== sw.duplex;
    return { up: true, speed: pc.speed, pc: pc.duplex, sw: sw.duplex, mismatch: mm, msg: mm ? 'Dúplex distinto en cada lado: colisiones tardías y errores.' : `Fijado a mano en los dos lados: ${fmt(pc.speed)} ${pc.duplex === 'Full' ? 'full' : 'half'} dúplex.` };
  }
  // uno en automático y el otro fijo: el automático detecta la velocidad, pero no el dúplex, y se pone en half
  const fixed = pc.auto ? sw : pc;
  if (fixed.speed > cable) return { up: false, speed: 0, pc: 'Half', sw: 'Half', mismatch: false, msg: 'Se ha forzado una velocidad que este cable no aguanta.' };
  const autoDup: 'Half' | 'Full' = fixed.speed === 1000 ? 'Full' : 'Half';
  const pcD = pc.auto ? autoDup : pc.duplex;
  const swD = sw.auto ? autoDup : sw.duplex;
  const mm = pcD !== swD;
  return {
    up: true,
    speed: fixed.speed,
    pc: pcD,
    sw: swD,
    mismatch: mm,
    msg: mm
      ? `Un lado está fijado a ${fmt(fixed.speed)} full y el otro en automático. El automático no recibe la negociación, adivina la velocidad y se pone en half dúplex: dúplex distinto, colisiones y lentitud.`
      : `Uno fijo y otro automático, pero coinciden en ${fmt(fixed.speed)} ${pcD === 'Full' ? 'full' : 'half'}.`,
  };
}
