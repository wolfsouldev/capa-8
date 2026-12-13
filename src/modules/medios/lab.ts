// Módulo 2 · Medios y cables: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { mev, scene, link, evalOf, sentOk, type Zone } from '../../labs/media/store.svelte';
import { MEDIA, emptyEnd, type End } from '../../engine/media';

const Z = (x: number, y: number, w: number, h: number, label: string, env: Zone['env']): Zone => ({ x, y, w, h, label, env });
const ok = (id: string) => !!evalOf(id)?.ok;
const kindOf = (id: string) => {
  const m = link(id)?.medium;
  return m ? MEDIA[m].kind : null;
};

// ---------- escenarios ----------
const tres = () =>
  scene(
    [['rack', 'Switch aula', 500, 150], ['pc', 'PC-1', 170, 150], ['rack', 'Switch planta', 830, 150], ['ap', 'AP aula', 500, 420], ['pc', 'Portátil', 170, 420]],
    [
      ['PC-1', 'Switch aula', 18, 'oficina', 1000, 'cat6'],
      ['Switch aula', 'Switch planta', 220, 'oficina', 10000, 'mm'],
      ['Portátil', 'AP aula', 9, 'aula', 100, 'wifi5', { wireless: true }],
      ['AP aula', 'Switch aula', 25, 'oficina', 1000, 'cat6', { poe: true }],
    ],
    [Z(40, 40, 920, 470, 'Edificio de docencia', 'oficina')],
    { edit: false },
  );
const largo = () =>
  scene(
    [['rack', 'Armario planta 1', 180, 150], ['rack', 'Armario planta 3', 520, 150], ['rack', 'Armario sótano', 830, 420], ['pc', 'PC biblioteca', 180, 420]],
    [
      ['Armario planta 1', 'Armario planta 3', 85, 'oficina', 1000, 'cat6'],
      ['Armario planta 3', 'Armario sótano', 135, 'oficina', 1000, 'cat6'],
      ['PC biblioteca', 'Armario planta 1', 108, 'oficina', 1000, 'cat5e'],
    ],
    [Z(40, 40, 920, 470, 'Biblioteca central', 'oficina')],
  );
const nave = () =>
  scene(
    [['rack', 'Switch taller', 200, 270], ['machine', 'Torno CNC', 640, 150], ['camera', 'Cámara nave', 820, 400], ['pc', 'PC oficina', 200, 470]],
    [
      ['Switch taller', 'Torno CNC', 45, 'nave', 100, 'cat5e'],
      ['Switch taller', 'Cámara nave', 70, 'nave', 100, 'cat5e', { poe: true }],
      ['PC oficina', 'Switch taller', 20, 'oficina', 1000, 'cat6'],
    ],
    [Z(420, 40, 540, 480, 'Nave de máquinas', 'nave'), Z(40, 380, 340, 140, 'Oficina del taller', 'oficina')],
  );
const wifi = () =>
  scene(
    [['ap', 'AP pasillo', 200, 270], ['pc', 'Portátil aula 2', 520, 150], ['pc', 'Móvil aula 5', 820, 400]],
    [
      ['AP pasillo', 'Portátil aula 2', 8, 'aula', 200, 'wifi5', { walls: 1, wireless: true }],
      ['AP pasillo', 'Móvil aula 5', 16, 'aula', 50, 'wifi5', { walls: 2, wireless: true }],
    ],
    [Z(40, 60, 300, 420, 'Pasillo', 'oficina'), Z(380, 40, 300, 220, 'Aula 2', 'aula'), Z(680, 290, 280, 220, 'Aula 5', 'aula')],
  );
const taller = (a: End = emptyEnd(), b: End = emptyEnd()) => ({ ...scene([], []), a: [...a], b: [...b] });
const puesto = (over: Partial<ReturnType<typeof scene>> = {}) => ({ ...scene([], []), ...over });
const campus = (withMedia = false) =>
  scene(
    [
      ['pc', 'PC aula', 140, 110], ['rack', 'Edificio A', 420, 110], ['building', 'Edificio B', 860, 110],
      ['camera', 'Cámara taller', 140, 330], ['pc', 'Portátiles', 420, 470], ['building', 'Sede remota', 860, 400],
    ],
    [
      ['PC aula', 'Edificio A', 32, 'oficina', 1000, withMedia ? 'cat6' : null],
      ['Edificio A', 'Edificio B', 180, 'exterior', 10000, withMedia ? 'mm' : null],
      ['Cámara taller', 'Edificio A', 60, 'nave', 100, withMedia ? 'stp' : null, { poe: true }],
      ['Portátiles', 'Edificio A', 12, 'aula', 100, withMedia ? 'wifi5' : null, { walls: 1, wireless: true }],
      ['Edificio A', 'Sede remota', 3200, 'exterior', 1000, withMedia ? 'sm' : null],
    ],
    [Z(40, 40, 520, 190, 'Edificio A', 'oficina'), Z(40, 260, 220, 150, 'Taller', 'nave'), Z(300, 400, 260, 140, 'Aula de portátiles', 'aula'), Z(640, 40, 340, 500, 'Fuera del edificio', 'exterior')],
  );

export const LESSONS: Lesson[] = [
  {
    id: 'm1', title: 'Del bit a la señal', th: 'cable', setup: tres,
    intro: `<p>Tu ordenador piensa en <b>bits</b>, pero por un cable no puede viajar un «1». Viaja una <b>señal</b>: voltaje en el cobre, luz en la fibra y ondas en el aire.</p><p>En este edificio hay los tres medios. Vamos a mandar los mismos 8 bits, <code>10110010</code>, por cada uno y ver cómo cambia la forma de la señal.</p>`,
    points: [['cable', 'Cobre: pulsos de voltaje.'], ['star', 'Fibra: pulsos de luz.'], ['check', 'Wi-Fi: una onda de radio.']],
    steps: [
      { t: 'Pulsa el enlace entre <b>PC-1</b> y <b>Switch aula</b> en el mapa y mira su ficha.', ok: () => mev.has('pick-L1'), focus: '[data-link="L1"]' },
      { t: 'En <b>Pruébalo tú</b>, con ese enlace elegido, pulsa <b>Enviar 8 bits</b>. Fíjate en la onda cuadrada: es voltaje.', ok: () => sentOk('L1'), focus: '#msend' },
      { t: 'Ahora elige el enlace <b>Switch aula y Switch planta</b> (fibra) y envía. La luz se enciende y se apaga.', ok: () => sentOk('L2'), focus: '#mlink' },
      { t: 'Por último, el enlace <b>Portátil y AP aula</b>: los bits van por el aire.', ok: () => sentOk('L3'), focus: '#mlink' },
    ],
    quiz: [
      { q: '¿Cómo viajan los bits por una fibra óptica?', opts: ['Como cambios de voltaje', 'Como pulsos de luz', 'Como ondas de sonido'], a: 1, why: 'La fibra es un hilo de vidrio: lleva luz. Encendida y apagada representan los bits.' },
      { q: '¿Qué capa del modelo se encarga de convertir los bits en señal?', opts: ['La capa 1, física', 'La capa 3, de red', 'La capa 7, de aplicación'], a: 0, why: 'La capa física solo sabe de bits y señales. No conoce direcciones ni mensajes.' },
    ],
    outro: 'Cada medio tiene sus límites. El primero que vas a chocar es la distancia.',
  },
  {
    id: 'm2', title: 'Los 100 metros', th: 'broken', setup: largo,
    intro: `<p>La señal eléctrica se <b>atenúa</b>: cuanto más largo es el cable de cobre, más débil llega. El estándar marca <b>100 m por tramo</b>.</p><p>En esta biblioteca alguien ha tirado cables más largos de la cuenta. Vamos a ver qué pasa y a arreglarlo.</p>`,
    points: [['warn', 'Cobre: 100 m como máximo por tramo.'], ['broken', 'Pasarse un poco: errores. Pasarse mucho: sin enlace.'], ['check', 'Para más distancia: fibra.']],
    steps: [
      { t: 'Envía por el enlace entre <b>Armario planta 1</b> y <b>Armario planta 3</b> (85 m de Cat6). Llega bien.', ok: () => sentOk('L1'), focus: '#msend' },
      { t: 'Envía por el enlace entre <b>Armario planta 3</b> y <b>Armario sótano</b>: 135 m de cobre.', ok: () => mev.has('sent-L2'), focus: '#mlink' },
      { t: 'Pulsa ese enlace en el mapa y, en la ficha, cámbialo a <b>Fibra multimodo OM3</b>.', ok: () => link('L2')?.medium === 'mm' || link('L2')?.medium === 'sm', focus: '[data-link="L2"],[data-medium="mm"]' },
      { t: 'Vuelve a enviar por ese enlace. Ahora la luz llega sin problema.', ok: () => sentOk('L2'), focus: '#msend' },
      { t: 'Prueba el enlace del <b>PC biblioteca</b>: 108 m. Mira qué bits llegan.', ok: () => mev.has('sent-L3'), focus: '#mlink' },
    ],
    quiz: [
      { q: 'Un cable de cobre de 108 m…', opts: ['Funciona perfecto, el límite es orientativo', 'Puede subir, pero a menos velocidad y con errores', 'Va más rápido porque es más largo'], a: 1, why: 'Un poco por encima de 100 m la señal llega débil: el enlace puede bajar a 100 Mbps y la tarjeta descarta tramas con el CRC mal.' },
      { q: 'Tienes que unir dos armarios a 135 m dentro del mismo edificio. ¿Qué pones?', opts: ['Un cable Cat6A, que es mejor', 'Fibra multimodo, o un switch a mitad de camino', 'Dos cables Cat5e en paralelo'], a: 1, why: 'Todas las categorías de cobre tienen el mismo límite de 100 m. Para más distancia: fibra o un equipo que regenere la señal.' },
    ],
    outro: 'La distancia no es el único enemigo del cobre. En un taller con máquinas aparece otro: el ruido.',
  },
];


export const CHALLENGES: Challenge[] = [
];

export const PRESETS: Preset[] = [
];
