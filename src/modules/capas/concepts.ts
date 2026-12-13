// Módulo 3 · El modelo por capas: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, BAD, ACC, ACC_D, LAYER, SHEET, LINE } from '../../kit/diagram';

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
  direcciones: () =>
    G.svg(240, 'Una dirección para cada capa',
      [[7, 'Nombre', 'intranet.campus.lab', 'lo recuerdan las personas'], [4, 'Puerto', '80, 443, 53', 'qué programa dentro del equipo'], [3, 'Dirección IP', '192.168.10.23', 'qué equipo, en qué red'], [2, 'Dirección MAC', '52:54:00:3a:1c:07', 'qué tarjeta, en esta red local']].map(([n, t, v, d], i) =>
        `<rect x="20" y="${14 + i * 54}" width="8" height="44" rx="3" fill="${LC[n as number]}"/>` + G.t(40, 32 + i * 54, t as string, { a: 'start', f: FONT.d, s: 14.5, w: 700, c: INK }) + G.t(40, 50 + i * 54, d as string, { a: 'start', s: 12, c: MUTE }) +
        G.t(620, 42 + i * 54, v as string, { a: 'end', f: FONT.m, s: 14, w: 700, c: LC[n as number] === C2 ? '#a35f00' : LC[n as number] })).join('')),
  dispositivos: () => {
    const st = (x: number, n: number, name: string) => {
      const ns = [7, 4, 3, 2, 1].filter((k) => k <= n || n === 7);
      return ns.map((k, i) => `<rect x="${x}" y="${200 - (ns.length - i) * 32}" width="110" height="28" rx="6" fill="${LC[k]}" opacity=".9"/>` + G.t(x + 55, 219 - (ns.length - i) * 32, String(k), { f: FONT.m, s: 12, w: 700, c: k === 2 ? INK : '#fff' })).join('') + G.t(x + 55, 222, name, { f: FONT.d, s: 14, w: 700, c: INK });
    };
    return G.svg(240, 'Hasta qué capa sube cada aparato',
      st(20, 1, 'Hub, cable') + st(150, 2, 'Switch') + st(280, 3, 'Router') + st(410, 7, 'PC y servidor') +
      G.t(590, 120, ['solo los', 'extremos', 'usan las', '7 capas'], { s: 12.5, c: SOFT }));
  },
  router: () =>
    G.svg(260, 'El router cambia las MAC y mantiene las IP',
      G.dev(90, 60, 'pc', 'PC', '192.168.10.23') + G.dev(320, 60, 'router', 'Router') + G.dev(550, 60, 'server', 'Servidor', '10.0.20.80') +
      G.w([[150, 60], [262, 60]], '#c8742a', { sw: 3 }) + G.w([[378, 60], [490, 60]], '#c8742a', { sw: 3 }) +
      G.t(205, 120, 'tramo 1', { f: FONT.d, s: 13, w: 700, c: INK }) + G.t(435, 120, 'tramo 2', { f: FONT.d, s: 13, w: 700, c: INK }) +
      blk(130, 150, 134, C2, 'MAC: PC a router', true) + blk(360, 150, 134, C2, 'MAC: router a srv', true) +
      blk(130, 150, 170, C3, 'IP: .23 a 10.0.20.80') + blk(360, 150, 170, C3, 'IP: .23 a 10.0.20.80') +
      G.t(205, 222, 'TTL 64', { f: FONT.m, s: 12, c: INK }) + G.t(435, 222, 'TTL 63', { f: FONT.m, s: 12, c: BAD, w: 700 }) +
      G.hand(320, 250, 'las MAC cambian en cada salto; las IP viajan enteras', ACC_D)),
  protocolos: () =>
    G.svg(250, 'Protocolos de cada capa',
      ([[7, 'HTTP, HTTPS, DNS, DHCP, SSH, SMTP'], [4, 'TCP, UDP'], [3, 'IPv4, IPv6, ICMP'], [2, 'Ethernet, Wi-Fi (802.11), ARP, 802.1Q'], [1, 'UTP, fibra, radio']] as [number, string][]).map(([n, t], i) =>
        bar(20, 14 + i * 46, 150, 40, LC[n], ['Aplicación', 'Transporte', 'Red', 'Enlace', 'Física'][i], undefined, n === 2) + G.t(186, 39 + i * 46, t, { a: 'start', f: FONT.m, s: 13, c: INK })).join('')),
  abajo: () =>
    G.svg(290, 'Diagnóstico de abajo arriba',
      ([[1, 'ip link', '¿hay enlace?', true], [2, 'ip neigh', '¿ARP con el gateway?', true], [3, 'ping 192.168.10.1', '¿llego por IP?', true], [4, 'nc -zv web 80', '¿puerto abierto?', false], [7, 'curl, nslookup', '¿responde el servicio?', null]] as [number, string, string, boolean | null][]).map(([n, cmd, q, ok], i) => {
        const y = 240 - i * 52;
        return `<rect x="20" y="${y}" width="40" height="40" rx="8" fill="${LC[n]}"/>` + G.t(40, y + 26, String(n), { f: FONT.m, s: 15, w: 700, c: n === 2 ? INK : '#fff' }) +
          G.t(76, y + 18, q, { a: 'start', f: FONT.d, s: 14, w: 700, c: ok === null ? MUTE : INK }) + G.t(76, y + 34, cmd, { a: 'start', f: FONT.m, s: 12, c: SOFT }) +
          (ok === true ? G.ok(330, y + 20, 11) : ok === false ? G.bad(330, y + 20, 11) : G.t(330, y + 25, 'sin probar', { s: 11.5, c: MUTE }));
      }).join('') +
      G.w([[380, 260], [380, 50]], ACC, { sw: 2.5, m: true }) + G.hand(500, 120, ['la primera que', 'falla es la avería'], BAD) + G.hand(500, 210, ['empieza', 'por aquí'], ACC_D)),
  capa8: () =>
    G.svg(240, 'La capa 8: la persona',
      ([7, 4, 3, 2, 1] as number[]).map((n, i) => `<rect x="40" y="${70 + i * 32}" width="200" height="28" rx="6" fill="${LC[n]}" opacity=".85"/>` + G.t(140, 89 + i * 32, ['Aplicación', 'Transporte', 'Red', 'Enlace', 'Física'][i], { s: 12.5, w: 700, c: n === 2 ? INK : '#fff' })).join('') +
      `<rect x="40" y="18" width="200" height="44" rx="10" fill="${SHEET}" stroke="${C8}" stroke-width="3" stroke-dasharray="6 4"/>` + G.t(140, 46, '8 · la persona', { f: FONT.h, s: 24, w: 700, c: C8 }) +
      G.t(300, 60, ['El chiste de los técnicos:', '«error de capa 8» es un fallo', 'del usuario, no de la red.'], { a: 'start', s: 13, c: INK, lh: 1.4 }) +
      G.t(300, 150, ['Este curso se llama así porque', 'la capa 8 eres tú: la que diseña,', 'configura y arregla todo lo de abajo.'], { a: 'start', s: 13, c: SOFT, lh: 1.4 })),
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
    {
      id: 'direcciones', sec: 2, t: 'Una dirección por capa', s: 'Nombre para las personas, puerto para el programa, IP para el equipo y MAC para la tarjeta.',
      cap: 'Cuatro direcciones distintas para cuatro preguntas distintas.',
      b: `<p>Cada capa necesita saber «a quién» va lo suyo, y cada una usa su propia dirección:</p>
      <ul><li><b>Nombre</b> (aplicación): <code>intranet.campus.lab</code>. Para personas. El DNS lo traduce a IP.</li><li><b>Puerto</b> (transporte): 80, 443, 53. Qué <b>programa</b> dentro del equipo.</li><li><b>Dirección IP</b> (red): qué <b>equipo</b> y en qué red. Viaja de extremo a extremo.</li><li><b>Dirección MAC</b> (enlace): qué <b>tarjeta</b> dentro de la red local. Solo sirve hasta el siguiente router.</li></ul>`,
      k: ['Nombre, puerto, IP y MAC.', 'La IP llega hasta el final.', 'La MAC solo vale dentro de la red local.'],
      rel: ['router', 'protocolos'], les: 3, dg: DG.direcciones,
    },
    {
      id: 'dispositivos', sec: 3, t: 'Qué mira cada aparato', s: 'El hub no mira nada, el switch mira la MAC, el router mira la IP. Solo los extremos usan todas las capas.',
      cap: 'Cuanto más «listo» es el aparato, más capas sube para decidir.',
      b: `<p>Cada aparato de red sube por la pila <b>solo lo necesario</b> para hacer su trabajo:</p>
      <ul><li><b>Cable y hub</b>: capa 1. Repiten la señal sin entenderla.</li><li><b>Switch</b>: capa 2. Lee la <b>MAC destino</b> de la trama y decide el puerto. No abre el paquete IP.</li><li><b>Router</b>: capa 3. Lee la <b>IP destino</b> y decide por dónde sale. Cambia la cabecera Ethernet.</li><li><b>Firewall</b>: capas 3 a 7, según lo que filtre.</li><li><b>PC y servidor</b>: las usan todas.</li></ul>
      <p>Por eso se habla de «switch de capa 3»: un switch que además sabe enrutar.</p>`,
      k: ['Hub: 1. Switch: 2. Router: 3.', 'Cada aparato sube solo lo que necesita.', 'Los extremos usan las 7.'],
      net: 'El TL-SG3428 del laboratorio es un switch gestionable de capa 2 con algunas funciones de capa 3.',
      rel: ['router', 'direcciones'], les: 3, dg: DG.dispositivos,
    },
    {
      id: 'router', sec: 3, t: 'Las MAC cambian, las IP no', s: 'En cada salto el router pone una cabecera Ethernet nueva. Las IP de origen y destino viajan intactas.',
      cap: 'Entre el PC y el servidor hay dos tramos: dos tramas distintas, un único paquete IP.',
      b: `<p>Tu PC quiere hablar con un servidor de otra red. Mira lo que pasa con las direcciones:</p>
      <ul><li>En el primer tramo, la trama va de la <b>MAC de tu PC</b> a la <b>MAC del router</b> (el gateway). La IP destino ya es la del servidor.</li><li>El router quita la trama, lee la IP, <b>resta 1 al TTL</b> y crea una <b>trama nueva</b>: de su MAC a la del servidor.</li><li>Las <b>IP de origen y destino no cambian</b> en todo el camino (salvo que haya NAT, que verás más adelante).</li></ul>
      <p>Por eso decimos que la IP es de extremo a extremo y la MAC es de salto a salto.</p>`,
      k: ['MAC: de salto a salto.', 'IP: de extremo a extremo.', 'Cada router resta 1 al TTL.'],
      err: 'Creer que el PC pone la MAC del servidor remoto. No la conoce: pone la del gateway.',
      rel: ['dispositivos', 'direcciones', 'encap'], les: 4, dg: DG.router,
    },
    {
      id: 'abajo', sec: 3, t: 'Diagnosticar de abajo arriba', s: 'Prueba capa por capa empezando por el cable. La primera que falla es la avería.',
      cap: 'Si la capa 3 funciona pero la 4 no, el problema está en la 4, aunque el usuario diga que «no va Internet».',
      b: `<p>Cuando algo «no funciona», el síntoma casi siempre está arriba («no abre la web»), pero la causa puede estar en cualquier capa. Como cada capa depende de la de abajo, lo eficaz es probar <b>de abajo arriba</b>:</p>
      <ol><li><b>Física</b>: <code>ip link</code>. ¿Pone <code>LOWER_UP</code> o <code>NO-CARRIER</code>?</li><li><b>Enlace</b>: <code>ip neigh</code>. ¿Tengo la MAC del gateway?</li><li><b>Red</b>: <code>ip a</code>, <code>ip route</code> y <code>ping</code> al gateway y a una IP de fuera.</li><li><b>Transporte</b>: <code>nc -zv servidor puerto</code>. ¿El puerto contesta?</li><li><b>Aplicación</b>: <code>nslookup</code> para el nombre, <code>curl -I</code> para la web.</li></ol>
      <p>La <b>primera capa que falla</b> es donde está la avería. No pierdas tiempo arriba si abajo ya hay algo roto.</p>`,
      k: ['De abajo arriba.', 'La primera que falla es la avería.', 'Si va por IP y no por nombre: DNS.'],
      net: 'En el laboratorio tienes un terminal con todas estas órdenes. Practica con averías distintas en el modo libre.',
      err: 'Reinstalar el navegador cuando el cable está desenchufado.',
      rel: ['dispositivos', 'protocolos'], les: 5, dg: DG.abajo,
    },
    {
      id: 'capa8', sec: 3, t: 'La capa 8', s: 'La broma de los técnicos: por encima de la aplicación está la persona. Y también la que lo arregla todo.',
      cap: 'La capa que no está en ningún estándar.',
      b: `<p>Entre técnicos, un <b>«error de capa 8»</b> es un fallo del usuario: la contraseña mal escrita, el cable que alguien desenchufó para cargar el móvil, la IP puesta «a ojo».</p>
      <p>Pero la capa 8 también es quien <b>diseña, configura y documenta</b> la red. La mayoría de las caídas de verdad no vienen de un cable roto, sino de un cambio mal hecho por una persona.</p>
      <p>Por eso este curso se llama <b>Capa 8</b>: aprender redes es aprender a ser una buena capa 8.</p>`,
      k: ['Capa 8: la persona.', 'La mayoría de los fallos son de configuración.', 'Documenta lo que cambias.'],
      rel: ['abajo', 'porque'], dg: DG.capa8,
    },
  ],
};
