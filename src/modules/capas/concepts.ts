// Módulo 3 · El modelo por capas: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, ACC_D, LAYER, SHEET, LINE } from '../../kit/diagram';

const C7 = LAYER[7], C4 = LAYER[4], C3 = LAYER[3], C2 = LAYER[2], C1 = LAYER[1], C8 = LAYER[8];
const LC: Record<number, string> = { 7: C7, 6: C7, 5: C7, 4: C4, 3: C3, 2: C2, 1: C1 };
const bar = (x: number, y: number, w: number, h: number, c: string, t: string, sub?: string, dark = false) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${c}"/>` + G.t(x + w / 2, y + h / 2 + (sub ? -2 : 5), t, { f: FONT.d, s: 13.5, w: 700, c: dark ? INK : '#fff' }) + (sub ? G.t(x + w / 2, y + h / 2 + 13, sub, { s: 10.5, c: dark ? SOFT : '#ffffffd0' }) : '');
const blk = (x: number, w: number, y: number, c: string, t: string, dark = false) => `<rect x="${x}" y="${y}" width="${w}" height="30" rx="5" fill="${c}"/>` + G.t(x + w / 2, y + 20, t, { f: FONT.m, s: 11.5, w: 700, c: dark ? INK : '#fff' });

const DG: Record<string, () => string> = {
  porque: () =>
    G.svg(250, 'Enviar una carta por capas',
      [['Tú escribes la carta', C7], ['La metes en un sobre con la dirección', C3], ['Correos la mete en una saca', C2], ['El camión la lleva por la carretera', C1]].map(([t, c], i) => bar(30, 20 + i * 52, 280, 42, c as string, t as string, undefined, c === C2)).join('') +
      G.w([[330, 40], [330, 200]], MUTE, { sw: 2, m: true }) + G.t(345, 125, ['cada uno hace', 'su trabajo y', 'no le importa', 'el de los demás'], { a: 'start', s: 12.5, c: SOFT }) +
      G.hand(520, 70, ['cambias el camión', 'por un avión…'], ACC_D) + G.hand(520, 170, ['…y la carta', 'no se entera'], LAYER[3])),
  osi: () =>
    G.svg(330, 'Las siete capas del modelo OSI',
      ([[7, 'Aplicación', 'lo que usa el programa: HTTP, DNS'], [6, 'Presentación', 'formato y cifrado'], [5, 'Sesión', 'mantener el diálogo'], [4, 'Transporte', 'puertos, TCP y UDP'], [3, 'Red', 'IP y routers'], [2, 'Enlace', 'MAC, tramas y switches'], [1, 'Física', 'cables, señales y bits']] as [number, string, string][]).map(([n, t, d], i) =>
        `<rect x="30" y="${14 + i * 44}" width="40" height="38" rx="7" fill="${LC[n]}"/>` + G.t(50, 39 + i * 44, String(n), { f: FONT.m, s: 16, w: 700, c: n === 2 ? INK : '#fff' }) +
        `<rect x="76" y="${14 + i * 44}" width="250" height="38" rx="7" fill="${SHEET}" stroke="${LINE}"/>` + G.t(90, 38 + i * 44, t, { a: 'start', f: FONT.d, s: 15, w: 700, c: INK }) + G.t(340, 38 + i * 44, d, { a: 'start', s: 12.5, c: SOFT })).join('') +
      G.hand(560, 300, 'de abajo arriba: 1 a 7', ACC_D)),
  tcpip: () =>
    G.svg(330, 'OSI frente a TCP/IP',
      G.title(130, 20, 'OSI') + G.title(440, 20, 'TCP/IP') +
      ([[7, 'Aplicación'], [6, 'Presentación'], [5, 'Sesión'], [4, 'Transporte'], [3, 'Red'], [2, 'Enlace'], [1, 'Física']] as [number, string][]).map(([n, t], i) => bar(40, 32 + i * 42, 180, 36, LC[n], `${n} ${t}`, undefined, n === 2)).join('') +
      bar(350, 32, 180, 120, C7, 'Aplicación', 'HTTP, DNS, SSH…') + bar(350, 158, 180, 36, C4, 'Transporte', undefined) + bar(350, 200, 180, 36, C3, 'Internet', undefined) + bar(350, 242, 180, 78, C2, 'Acceso a la red', 'Ethernet, Wi-Fi', true) +
      [[50, 92], [176, 176], [218, 218], [260, 281]].map(([a, b]) => G.w([[224, (a as number)], [346, (b as number)]], LINE, { sw: 1.5, d: '4 4' })).join('')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['La idea', 'Los modelos', 'Encapsulación', 'Usar las capas'],
  items: [
    {
      id: 'porque', sec: 0, t: '¿Por qué capas?', s: 'Dividir un problema enorme en trozos pequeños, cada uno con su trabajo y sin depender de cómo se hace el resto.',
      cap: 'Como el correo: quien escribe la carta no sabe ni le importa si va en camión o en avión.',
      b: `<p>Mandar una página web de un servidor a tu navegador implica muchísimas cosas: convertir bits en señal, saber a qué tarjeta va, cruzar routers, asegurarse de que llega todo y en orden, entender lo que es una página…</p>
      <p>En lugar de un programa gigante que lo haga todo, las redes se organizan en <b>capas</b>. Cada capa:</p>
      <ul><li>hace <b>un trabajo concreto</b>;</li><li>usa el servicio de la capa de <b>debajo</b> y da servicio a la de <b>encima</b>;</li><li>no necesita saber cómo trabajan las demás.</li></ul>
      <p>La gran ventaja: puedes <b>cambiar una capa sin tocar las otras</b>. El navegador funciona igual por cable, por fibra o por Wi-Fi, porque eso es asunto de las capas de abajo.</p>`,
      k: ['Cada capa, un trabajo.', 'Usa la de abajo, sirve a la de arriba.', 'Cambiar una capa no rompe las demás.'],
      net: 'Cuando el campus pasó del cobre a la fibra entre edificios, ningún programa tuvo que cambiar: solo la capa física.',
      rel: ['osi', 'tcpip', 'encap'], les: 0, dg: DG.porque,
    },
    {
      id: 'osi', sec: 1, t: 'El modelo OSI: 7 capas', s: 'El modelo de referencia: física, enlace, red, transporte, sesión, presentación y aplicación.',
      cap: 'Las 7 capas de OSI, numeradas de abajo (1, física) arriba (7, aplicación).',
      b: `<p><b>OSI</b> (Open Systems Interconnection) es un modelo de referencia de 1984. Casi ningún protocolo real lo sigue al pie de la letra, pero <b>todo el mundo habla en sus términos</b>: «es un problema de capa 2», «un switch de capa 3».</p>
      <ol><li><b>Física</b>: bits y señales en el medio.</li><li><b>Enlace</b>: tramas entre equipos de la misma red, con direcciones MAC.</li><li><b>Red</b>: paquetes entre redes distintas, con direcciones IP.</li><li><b>Transporte</b>: de programa a programa, con puertos (TCP, UDP).</li><li><b>Sesión</b>: abrir, mantener y cerrar el diálogo.</li><li><b>Presentación</b>: formato, codificación y cifrado.</li><li><b>Aplicación</b>: lo que usa el programa: HTTP, DNS, correo.</li></ol>
      <p>Una frase para recordarlas de abajo arriba: <b>«Fíjate En Raúl, Toma Sopa Para Adelgazar»</b>.</p>`,
      k: ['7 capas, numeradas de abajo arriba.', 'Se usa para hablar: «capa 2», «capa 3».', 'Física, Enlace, Red, Transporte, Sesión, Presentación, Aplicación.'],
      err: 'Contar las capas de arriba abajo. La 1 es la física, la de los cables.',
      rel: ['tcpip', 'protocolos', 'dispositivos'], les: 1, dg: DG.osi,
    },
    {
      id: 'tcpip', sec: 1, t: 'El modelo TCP/IP: 4 capas', s: 'El que usa Internet de verdad. Junta las tres capas de arriba de OSI en una y las dos de abajo en otra.',
      cap: 'Aplicación, transporte, Internet y acceso a la red. Las de arriba de OSI se agrupan en una.',
      b: `<p><b>TCP/IP</b> es el modelo con el que se construyó Internet, y el que siguen los sistemas reales. Tiene 4 capas:</p>
      <ul><li><b>Aplicación</b>: equivale a las capas 5, 6 y 7 de OSI. Cada aplicación se encarga ella misma de la sesión y del formato.</li><li><b>Transporte</b>: TCP y UDP.</li><li><b>Internet</b>: IP.</li><li><b>Acceso a la red</b>: equivale a física más enlace. Ethernet, Wi-Fi.</li></ul>
      <p>En la práctica se mezclan: se usan los <b>números de OSI</b> (capa 2, capa 3, capa 7) para hablar de las capas de <b>TCP/IP</b>. Muchos libros usan un modelo híbrido de 5 capas: física, enlace, red, transporte y aplicación. Es el que verás en el laboratorio.</p>`,
      k: ['TCP/IP: aplicación, transporte, Internet y acceso a la red.', 'Es el que usan los equipos de verdad.', 'Los números se toman de OSI.'],
      rel: ['osi', 'encap'], les: 1, dg: DG.tcpip,
    },
  ],
};
