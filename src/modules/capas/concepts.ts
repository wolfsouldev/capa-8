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
  encap: () => {
    const row = (y: number, parts: [string, number, string, boolean?][], lab: string) => {
      let x = 640 - parts.reduce((a, p) => a + p[1] + 4, 0) - 20;
      return G.t(20, y + 20, lab, { a: 'start', f: FONT.d, s: 13, w: 700, c: INK }) + parts.map(([t, w, c, d]) => { const s = blk(x, w, y, c, t, d); x += w + 4; return s; }).join('');
    };
    return G.svg(280, 'Cada capa añade su cabecera',
      row(20, [['datos', 140, C7]], 'Aplicación: datos') +
      row(70, [['TCP', 70, C4], ['datos', 140, C7]], 'Transporte: segmento') +
      row(120, [['IP', 70, C3], ['TCP', 70, C4], ['datos', 140, C7]], 'Red: paquete') +
      row(170, [['ETH', 80, C2, true], ['IP', 70, C3], ['TCP', 70, C4], ['datos', 140, C7], ['FCS', 44, C2, true]], 'Enlace: trama') +
      G.t(20, 248, 'Física: bits', { a: 'start', f: FONT.d, s: 13, w: 700, c: INK }) + G.t(160, 248, '0100010100000000000000011100001110100110…', { a: 'start', f: FONT.m, s: 12.5, c: C1 }) +
      G.hand(540, 272, 'al subir, cada capa quita la suya', ACC_D));
  },
  pdu: () =>
    G.svg(220, 'Nombre de la unidad de datos en cada capa',
      ([[7, 'datos', 'lo que crea la aplicación'], [4, 'segmento', 'TCP (en UDP: datagrama)'], [3, 'paquete', 'lleva las IP'], [2, 'trama', 'lleva las MAC y la FCS'], [1, 'bits', 'señal en el medio']] as [number, string, string][]).map(([n, t, d], i) =>
        `<rect x="${20 + i * 122}" y="40" width="112" height="112" rx="12" fill="${SHEET}" stroke="${LC[n]}" stroke-width="3"/>` + `<rect x="${20 + i * 122}" y="40" width="112" height="30" rx="12" fill="${LC[n]}"/>` +
        G.t(76 + i * 122, 61, `capa ${n}`, { f: FONT.m, s: 12, w: 700, c: n === 2 ? INK : '#fff' }) + G.t(76 + i * 122, 103, t, { f: FONT.d, s: 17, w: 800, c: INK }) + G.t(76 + i * 122, 128, d.split(' ').length > 3 ? [d.split(' ').slice(0, 3).join(' '), d.split(' ').slice(3).join(' ')] : d, { s: 11, c: MUTE })).join('') +
      G.hand(320, 195, 'PDU: el nombre del paquete según la capa', ACC_D)),
  protocolos: () =>
    G.svg(250, 'Protocolos de cada capa',
      ([[7, 'HTTP, HTTPS, DNS, DHCP, SSH, SMTP'], [4, 'TCP, UDP'], [3, 'IPv4, IPv6, ICMP'], [2, 'Ethernet, Wi-Fi (802.11), ARP, 802.1Q'], [1, 'UTP, fibra, radio']] as [number, string][]).map(([n, t], i) =>
        bar(20, 14 + i * 46, 150, 40, LC[n], ['Aplicación', 'Transporte', 'Red', 'Enlace', 'Física'][i], undefined, n === 2) + G.t(186, 39 + i * 46, t, { a: 'start', f: FONT.m, s: 13, c: INK })).join('')),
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
    {
      id: 'protocolos', sec: 1, t: 'Protocolos de cada capa', s: 'HTTP y DNS arriba, TCP y UDP en transporte, IP en red, Ethernet en enlace y el cable abajo.',
      cap: 'Cada capa tiene sus protocolos. Saber dónde vive cada uno te dice qué puede fallar.',
      b: `<p>Un <b>protocolo</b> es un acuerdo sobre cómo hablar en una capa concreta. Los más comunes:</p>
      <ul><li><b>Aplicación</b>: HTTP y HTTPS (web), DNS (nombres), DHCP (dar IP), SSH, SMTP e IMAP (correo).</li><li><b>Transporte</b>: TCP (fiable, con conexión) y UDP (rápido, sin conexión).</li><li><b>Red</b>: IPv4, IPv6 e ICMP (el de <code>ping</code>).</li><li><b>Enlace</b>: Ethernet, Wi-Fi, ARP y 802.1Q (las VLAN).</li><li><b>Física</b>: no son protocolos sino medios y señales: UTP, fibra, radio.</li></ul>
      <p>Detalle curioso: <b>ICMP</b> viaja dentro de IP pero no lleva TCP ni UDP. Por eso un <code>ping</code> no tiene puerto.</p>`,
      k: ['HTTP y DNS: aplicación. TCP y UDP: transporte.', 'IP e ICMP: red. Ethernet y ARP: enlace.', 'ping usa ICMP: no tiene puerto.'],
      err: 'Decir «el puerto del ping». ICMP no usa puertos; por eso un firewall que solo abre puertos TCP puede dejar pasar el ping o bloquearlo aparte.',
      rel: ['osi', 'direcciones'], les: 3, dg: DG.protocolos,
    },
    {
      id: 'encap', sec: 2, t: 'Encapsulación', s: 'Al bajar, cada capa envuelve lo que recibe con su cabecera. Al subir, cada capa quita la suya.',
      cap: 'Datos, segmento, paquete y trama: cada capa añade su cabecera delante.',
      b: `<p>Cuando tu navegador pide una página, los datos <b>bajan</b> por las capas de tu PC. Cada capa añade su propia <b>cabecera</b> (información de control) delante de lo que recibe:</p>
      <ol><li>Aplicación: crea los datos (<code>GET / HTTP/1.1</code>).</li><li>Transporte: añade la cabecera TCP con los puertos.</li><li>Red: añade la cabecera IP con las direcciones IP.</li><li>Enlace: añade la cabecera Ethernet con las MAC, y una cola (FCS) al final para detectar errores.</li><li>Física: lo convierte todo en bits.</li></ol>
      <p>En el otro extremo pasa lo contrario, la <b>desencapsulación</b>: cada capa lee su cabecera, la quita y entrega el resto a la de arriba.</p>
      <p>Es como meter una carta en un sobre, el sobre en una saca y la saca en un camión.</p>`,
      k: ['Bajar: cada capa añade su cabecera.', 'Subir: cada capa quita la suya.', 'La FCS va al final de la trama.'],
      rel: ['pdu', 'router', 'porque'], les: 0, dg: DG.encap,
    },
    {
      id: 'pdu', sec: 2, t: 'PDU: datos, segmento, paquete, trama, bits', s: 'Lo mismo se llama distinto según la capa en la que estés mirando.',
      cap: 'Cada capa tiene su nombre para la unidad de datos.',
      b: `<p>La <b>PDU</b> (unidad de datos del protocolo) es «lo que viaja» visto desde una capa. Cambia de nombre:</p>
      <ul><li><b>Aplicación</b>: datos o mensaje.</li><li><b>Transporte</b>: segmento (TCP) o datagrama (UDP).</li><li><b>Red</b>: paquete.</li><li><b>Enlace</b>: trama.</li><li><b>Física</b>: bits.</li></ul>
      <p>Usar bien estos nombres ayuda a entenderse: si alguien dice «el switch descarta la <b>trama</b>», sabes que habla de capa 2; si dice «el router descarta el <b>paquete</b>», de capa 3.</p>`,
      k: ['Datos, segmento, paquete, trama, bits.', 'El nombre te dice de qué capa se habla.', 'UDP: datagrama.'],
      rel: ['encap'], les: 2, dg: DG.pdu,
    },
  ],
};
