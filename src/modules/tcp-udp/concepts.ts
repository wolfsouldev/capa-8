// Módulo 10 · TCP, UDP y puertos: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, BAD, OK, WARN, ACC, ACC_D, ACC_T, LAYER, LINE, SHEET, DARK, GREY } from '../../kit/diagram';

const L4 = LAYER[4];
const PANEL = '#fbf7ee',
  PANEL_ST = '#e0d6c1';
// en SVG los espacios seguidos se juntan: se cambian por espacios duros para que las columnas cuadren
const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
/** etiqueta redonda sobre una flecha */
const lbl = (x: number, y: number, t: string, c: string) => {
  const w = t.length * 6.7 + 16;
  return `<rect x="${x - w / 2}" y="${y - 10}" width="${w}" height="19" rx="9.5" fill="${SHEET}" stroke="${c}" stroke-width="1.5"/>` + G.t(x, y + 4, nb(t), { f: FONT.m, s: 11, w: 700, c: INK });
};
/** cabecera de una columna de la escalera */
const head = (x: number, y: number, t: string, sub: string) =>
  `<rect x="${x - 62}" y="${y}" width="124" height="36" rx="8" fill="${SHEET}" stroke="${INK}" stroke-width="1.5"/>` + G.t(x, y + 15, t, { f: FONT.d, s: 13, w: 700, c: INK }) + G.t(x, y + 29, sub, { f: FONT.m, s: 10, c: MUTE });
const rail = (x: number, y1: number, y2: number) => G.w([[x, y1], [x, y2]], LINE, { sw: 2 });
/** estado de un lado, junto a su línea */
const st = (x: number, y: number, t: string, side: 'l' | 'r', c = SOFT) => G.t(x, y, t, { f: FONT.m, s: 10.5, w: 700, c, a: side === 'l' ? 'end' : 'start' });
/** un segmento de la escalera: de izquierda a derecha (r) o al revés (l); perdido, se corta con una X */
const seg = (xl: number, xr: number, y: number, dir: 'r' | 'l', t: string, c: string, lost = false) => {
  const dy = 24;
  const [a, b] = dir === 'r' ? [xl, xr] : [xr, xl];
  if (lost) {
    const mx = a + (b - a) * 0.55,
      my = y + dy * 0.55;
    return G.w([[a, y], [mx, my]], c, { sw: 2.2, d: '6 4' }) + lbl((a + mx) / 2, (y + my) / 2, t, c) + G.bad(mx, my, 8);
  }
  return G.w([[a, y], [b, y + dy]], c, { sw: 2.2, m: true }) + lbl((a + b) / 2, y + dy / 2, t, c);
};
type Row = [dir: 'r' | 'l', t: string, c: string, lost?: boolean];
/** escalera pequeña con título y pie, para poner dos o tres en fila */
const mini = (xl: number, xr: number, title: string, tc: string, rows: Row[], foot: string, fc: string, sub?: string) => {
  const end = 80 + (rows.length - 1) * 46 + 24;
  return (
    G.t((xl + xr) / 2, 30, title, { f: FONT.d, s: 14, w: 700, c: tc }) +
    G.t(xl, 56, 'cliente', { s: 11.5, c: MUTE }) + G.t(xr, 56, 'servidor', { s: 11.5, c: MUTE }) +
    rail(xl, 64, end + 8) + rail(xr, 64, end + 8) +
    rows.map(([d, t, c, l], i) => seg(xl, xr, 80 + i * 46, d, t, c, l)).join('') +
    G.t((xl + xr) / 2, end + 32, foot, { f: FONT.m, s: 11.5, w: 700, c: fc }) +
    (sub ? G.t((xl + xr) / 2, end + 50, sub, { f: FONT.m, s: 11, c: MUTE }) : '')
  );
};
const brk = (x1: number, x2: number, y: number, down: boolean, c: string) => `<path d="M${x1} ${y + (down ? 8 : -8)}V${y}H${x2}V${y + (down ? 8 : -8)}" fill="none" stroke="${c}" stroke-width="2"/>`;

const DG: Record<string, () => string> = {
  puertos: () => {
    const rows = [['22/tcp', 'sshd', 'SSH'], ['53/udp', 'named', 'DNS'], ['80/tcp', 'nginx', 'web'], ['443/tcp', 'nginx', 'web cifrada'], ['3306/tcp', 'mariadbd', 'base de datos']];
    return G.svg(252, 'Un paquete va a la IP del servidor y al puerto 80; dentro, cada puerto lleva a un programa distinto',
      `<rect x="300" y="18" width="322" height="218" rx="12" fill="${PANEL}" stroke="${PANEL_ST}"/>` +
      G.title(318, 42, 'Servidor 192.168.10.20', INK, 'start') +
      rows.map(([p, prog, d], i) => {
        const y = 76 + i * 34,
          hl = i === 2;
        return `<rect x="316" y="${y - 12}" width="80" height="24" rx="6" fill="${hl ? ACC : DARK}"/>` + G.t(356, y + 4, p, { f: FONT.m, s: 11.5, w: 700, c: '#fff' }) + G.t(410, y + 4.5, prog, { f: FONT.m, s: 12.5, w: 700, c: hl ? ACC_D : INK, a: 'start' }) + G.t(492, y + 4.5, d, { s: 12.5, c: SOFT, a: 'start' });
      }).join('') +
      G.dev(84, 144, 'pc', 'PC-A', '192.168.10.101') +
      G.w([[154, 144], [308, 144]], ACC, { sw: 2.4, m: true }) +
      lbl(228, 126, '192.168.10.20:80', ACC) +
      G.hand(150, 204, ['la IP te lleva al equipo;', 'el puerto, al programa'], ACC_D, { s: 17 }));
  },
  socket: () => {
    const rows = [['192.168.10.101', '51234'], ['192.168.10.101', '51236'], ['192.168.10.102', '50712']];
    const cx = [110, 262, 414, 560];
    const hd = ['IP del cliente', 'su puerto', 'IP del servidor', 'su puerto'];
    return G.svg(232, 'Tres conexiones al puerto 80 del servidor: solo cambian la IP o el puerto del cliente',
      `<rect x="200" y="32" width="124" height="146" rx="10" fill="${ACC_T}"/>` +
      hd.map((h, i) => G.t(cx[i], 54, h, { s: 12.5, w: 700, c: i === 1 ? ACC_D : MUTE })).join('') +
      rows.map(([ip, p], k) => {
        const y = 88 + k * 34;
        return `<rect x="30" y="${y - 17}" width="580" height="30" rx="6" fill="none" stroke="${LINE}"/>` + [ip, p, '192.168.10.20', '80'].map((v, i) => G.t(cx[i], y + 3, v, { f: FONT.m, s: 13, w: i === 1 ? 700 : 500, c: i === 1 ? ACC_D : INK })).join('');
      }).join('') +
      G.hand(320, 212, 'el servidor, siempre en el 80; lo que cambia es el otro lado', ACC_D, { s: 17 }));
  },
  efimeros: () =>
    G.svg(222, 'Los puertos del 0 al 1023 son los conocidos; los clientes salen de puertos altos: Linux del 32768 al 60999 y Windows del 49152 al 65535',
      G.box(30, 72, 150, 50, ['bien conocidos', '0 a 1023'], { mono2: true, s: 12.5, st: ACC, sw: 2 }) +
      G.box(182, 72, 248, 50, ['registrados', '1024 a 49151'], { mono2: true, s: 12.5 }) +
      G.box(432, 72, 178, 50, ['dinámicos', '49152 a 65535'], { mono2: true, s: 12.5 }) +
      code(105, 60, '22 53 80 443…', { s: 11, a: 'middle', c: ACC_D, w: 700 }) +
      brk(346, 561, 58, true, OK) + G.t(453, 46, 'Linux: 32768 a 60999', { s: 12.5, w: 700, c: OK }) +
      brk(432, 610, 138, false, WARN) + G.t(521, 158, 'Windows: 49152 a 65535', { s: 12.5, w: 700, c: WARN }) +
      G.hand(320, 204, 'los servicios esperan en los bajos; los clientes salen de los altos', ACC_D, { s: 17 })),
  escucha: () =>
    G.svg(252, 'nginx escucha en 0.0.0.0 y se le llega desde la red; mariadb escucha en 127.0.0.1 y solo se le llega desde dentro',
      `<rect x="236" y="16" width="386" height="196" rx="12" fill="${PANEL}" stroke="${PANEL_ST}"/>` +
      G.title(252, 38, 'Servidor', INK, 'start') +
      G.box(252, 58, 124, 42, ['eth0', '192.168.10.20'], { mono2: true, s: 12.5 }) +
      G.box(252, 150, 124, 42, ['lo', '127.0.0.1'], { mono2: true, s: 12.5 }) +
      G.box(476, 52, 132, 48, ['nginx', '0.0.0.0:80'], { mono2: true, s: 12.5, st: OK, sw: 2 }) +
      G.box(476, 146, 132, 48, ['mariadbd', '127.0.0.1:3306'], { mono2: true, s: 12.5, st: WARN, sw: 2 }) +
      G.w([[378, 79], [470, 77]], OK, { sw: 2.2, m: true }) +
      G.w([[378, 171], [470, 170]], OK, { sw: 2.2, m: true }) +
      G.w([[378, 92], [446, 146]], BAD, { sw: 2.2, d: '6 4' }) + G.bad(446, 146, 9) +
      G.dev(96, 79, 'pc', 'PC-B', '192.168.10.102') +
      G.w([[164, 79], [246, 79]], ACC, { sw: 2.2, m: true }) +
      G.hand(320, 240, '0.0.0.0: todas las puertas; 127.0.0.1: solo la de dentro', ACC_D, { s: 17 })),
  saludo: () => {
    const XL = 150,
      XR = 490;
    return G.svg(262, 'El saludo en tres pasos: SYN del cliente, SYN-ACK del servidor y ACK del cliente; los dos acaban en ESTABLISHED',
      head(XL, 12, 'PC-A', ':51234') + head(XR, 12, 'Servidor', ':80') + rail(XL, 48, 224) + rail(XR, 48, 224) +
      st(XL - 12, 72, 'CLOSED', 'l', MUTE) + st(XR + 12, 72, 'LISTEN', 'r') +
      seg(XL, XR, 84, 'r', 'SYN  seq=0', ACC) + st(XL - 12, 104, 'SYN-SENT', 'l', WARN) +
      seg(XL, XR, 128, 'l', 'SYN, ACK  seq=0 ack=1', OK) + st(XR + 12, 124, 'SYN-RECEIVED', 'r', WARN) +
      seg(XL, XR, 172, 'r', 'ACK  seq=1 ack=1', ACC) + st(XL - 12, 164, 'ESTABLISHED', 'l', OK) + st(XR + 12, 208, 'ESTABLISHED', 'r', OK) +
      G.hand(320, 250, 'y ahora sí: datos en los dos sentidos', ACC_D, { s: 17 }));
  },
  cabecera: () => {
    const X0 = 60,
      U = 16;
    const cell = (b0: number, bits: number, y: number, lines: string[], c = LINE, d = false) => G.box(X0 + b0 * U, y, bits * U, 32, lines, { s: 12, st: c, sw: c === LINE ? 1.3 : 2, d, r: 4 });
    const y = (i: number) => 44 + i * 34;
    return G.svg(262, 'La cabecera TCP: puertos, número de secuencia, número de ACK, flags, ventana y checksum; 20 bytes sin opciones',
      code(X0, 34, 'bit 0', { s: 10, c: MUTE }) + code(X0 + 16 * U, 34, '16', { s: 10, c: MUTE, a: 'middle' }) + code(X0 + 32 * U, 34, '31', { s: 10, c: MUTE, a: 'end' }) +
      cell(0, 16, y(0), ['puerto origen'], ACC) + cell(16, 16, y(0), ['puerto destino'], ACC) +
      cell(0, 32, y(1), ['número de secuencia (seq)'], L4) +
      cell(0, 32, y(2), ['número de ACK (ack)'], L4) +
      cell(0, 4, y(3), ['long.']) + cell(4, 4, y(3), ['res.']) + cell(8, 8, y(3), ['flags'], WARN) + cell(16, 16, y(3), ['ventana']) +
      cell(0, 16, y(4), ['checksum']) + cell(16, 16, y(4), ['puntero urgente']) +
      cell(0, 32, y(5), ['opciones: MSS, escala de ventana, SACK…'], LINE, true) +
      `<path d="M584 46h6V208h-6" fill="none" stroke="${INK}" stroke-width="1.6"/>` + G.t(608, 127, '20 bytes', { s: 12, w: 700, c: INK, rot: -90 }));
  },
  estados: () => {
    const C: [string, string][] = [['CLOSED', 'manda SYN'], ['SYN-SENT', 'llega SYN-ACK'], ['ESTABLISHED', 'cierra: manda FIN'], ['FIN-WAIT-1', 'llega el ACK'], ['FIN-WAIT-2', 'llega FIN'], ['TIME-WAIT', 'pasan 60 s'], ['CLOSED', '']];
    const S: [string, string][] = [['LISTEN', 'llega SYN'], ['SYN-RECEIVED', 'llega el ACK'], ['ESTABLISHED', 'llega FIN'], ['CLOSE-WAIT', 'cierra: manda FIN'], ['LAST-ACK', 'llega el ACK'], ['CLOSED', '']];
    const col = (x: number, L: [string, string][]) =>
      L.map(([s, t], i) => {
        const y = 66 + i * 44;
        const c = s === 'ESTABLISHED' ? OK : s === 'TIME-WAIT' ? WARN : s === 'CLOSED' ? MUTE : INK;
        return `<rect x="${x - 62}" y="${y - 13}" width="124" height="26" rx="13" fill="${SHEET}" stroke="${c}" stroke-width="${c === OK || c === WARN ? 2.2 : 1.4}"/>` +
          G.t(x, y + 4, s, { f: FONT.m, s: 11.5, w: 700, c: c === MUTE ? MUTE : INK }) +
          (t ? G.w([[x, y + 15], [x, y + 29]], GREY, { sw: 1.8, m: true }) + G.t(x + 72, y + 26, t, { s: 11.5, c: SOFT, a: 'start' }) : '');
      }).join('');
    return G.svg(352, 'Los estados de una conexión TCP: el cliente pasa por SYN-SENT, ESTABLISHED, FIN-WAIT y TIME-WAIT; el servidor por LISTEN, SYN-RECEIVED, ESTABLISHED, CLOSE-WAIT y LAST-ACK',
      G.title(100, 30, 'El cliente') + G.title(400, 30, 'El servidor') + col(100, C) + col(400, S) +
      G.hand(470, 330, 'cierra primero el cliente', ACC_D, { s: 16, a: 'start' }));
  },
  cierre: () => {
    const XL = 150,
      XR = 490;
    return G.svg(290, 'Cierre ordenado: FIN y ACK en cada sentido; el que cierra primero se queda en TIME-WAIT',
      head(XL, 12, 'PC-A', ':51234') + head(XR, 12, 'Servidor', ':80') + rail(XL, 48, 274) + rail(XR, 48, 274) +
      st(XL - 12, 72, 'ESTABLISHED', 'l', OK) + st(XR + 12, 72, 'ESTABLISHED', 'r', OK) +
      seg(XL, XR, 84, 'r', 'FIN, ACK', ACC) + st(XL - 12, 102, 'FIN-WAIT-1', 'l', WARN) + st(XR + 12, 114, 'CLOSE-WAIT', 'r', WARN) +
      seg(XL, XR, 126, 'l', 'ACK', OK) + st(XL - 12, 156, 'FIN-WAIT-2', 'l', WARN) +
      seg(XL, XR, 170, 'l', 'FIN, ACK', OK) + st(XR + 12, 176, 'LAST-ACK', 'r', WARN) +
      seg(XL, XR, 214, 'r', 'ACK', ACC) + st(XL - 12, 214, 'TIME-WAIT', 'l', WARN) + st(XR + 12, 246, 'CLOSED', 'r', MUTE) +
      `<path d="M${XL} 216V272" stroke="${WARN}" stroke-width="5" stroke-linecap="round"/>` + G.t(XL - 12, 246, '60 s', { f: FONT.m, s: 11, w: 700, c: WARN, a: 'end' }) +
      G.t(XL - 12, 264, 'y luego CLOSED', { s: 11, c: MUTE, a: 'end' }));
  },
  rst: () =>
    G.svg(246, 'A un puerto donde no escucha nadie llega un RST; una conexión abierta también se puede cortar con un RST',
      mini(60, 290, 'Un puerto sin nadie', INK, [['r', 'SYN', ACC], ['l', 'RST, ACK', BAD]], 'Connection refused', BAD) +
      mini(370, 600, 'Corte en mitad de una conexión', INK, [['r', 'datos', ACC], ['l', 'ACK', OK], ['r', 'RST', BAD]], 'Connection reset by peer', BAD)),
  seqack: () => {
    const XL = 140,
      XR = 460;
    return G.svg(262, 'El cliente manda 78 bytes con seq 1; el servidor contesta ack 79 y manda 1200 bytes; el cliente contesta ack 1201',
      head(XL, 12, 'PC-A', ':51234') + head(XR, 12, 'Servidor', ':80') + rail(XL, 48, 222) + rail(XR, 48, 222) +
      seg(XL, XR, 80, 'r', 'seq=1 ack=1 len=78', ACC) + G.t(XL - 12, 86, 'GET /', { f: FONT.m, s: 11.5, c: SOFT, a: 'end' }) +
      seg(XL, XR, 132, 'l', 'seq=1 ack=79 len=1200', OK) + G.hand(XR + 14, 126, 'ack = 1 + 78', ACC_D, { s: 16, a: 'start' }) + G.t(XR + 14, 152, 'y la página', { s: 11.5, c: SOFT, a: 'start' }) +
      seg(XL, XR, 184, 'r', 'ACK  seq=79 ack=1201', ACC) + G.hand(XL - 12, 204, 'ack = 1 + 1200', ACC_D, { s: 16, a: 'end' }) +
      G.hand(300, 252, 'el ack es el siguiente byte que espera', ACC_D, { s: 17 }));
  },
  retx: () => {
    const XL = 150,
      XR = 470;
    return G.svg(262, 'El segmento se pierde; a los 200 ms sin ACK, el cliente lo manda otra vez con el mismo seq',
      head(XL, 12, 'PC-A', ':51234') + head(XR, 12, 'Servidor', ':80') + rail(XL, 48, 246) + rail(XR, 48, 246) +
      seg(XL, XR, 84, 'r', 'seq=1 len=78', ACC, true) +
      `<path d="M${XL - 20} 88V166" stroke="${WARN}" stroke-width="2" stroke-dasharray="4 3"/><path d="M${XL - 26} 88h12M${XL - 26} 166h12" stroke="${WARN}" stroke-width="2"/>` +
      G.t(XL - 32, 122, ['espera', '200 ms'], { s: 12, w: 700, c: WARN, a: 'end' }) +
      G.hand(XR + 14, 104, ['no llega:', 'nadie lo confirma'], ACC_D, { s: 16, a: 'start' }) +
      seg(XL, XR, 170, 'r', 'seq=1 len=78 (otra vez)', ACC) +
      seg(XL, XR, 214, 'l', 'ack=79', OK));
  },
  mss: () => {
    const X0 = 40,
      W = 560,
      tot = 6712;
    const px = (b: number) => X0 + (b / tot) * W;
    const cuts = [0, 1448, 2896, 4344, 5792, 6712];
    return G.svg(232, 'Un archivo de 6712 bytes viaja en cinco segmentos de como mucho 1448 bytes; el cliente confirma uno de cada dos con un ACK',
      G.t(320, 30, 'Un archivo de 6712 bytes, en trozos de 1448 (el MSS)', { s: 13.5, w: 700, c: INK }) +
      cuts.slice(0, -1).map((b, i) => {
        const x1 = px(b),
          x2 = px(cuts[i + 1]);
        return `<rect x="${x1 + 1.5}" y="70" width="${x2 - x1 - 3}" height="40" rx="5" fill="${ACC_T}" stroke="${ACC}" stroke-width="1.6"/>` + G.t((x1 + x2) / 2, 95, `${cuts[i + 1] - b} B`, { f: FONT.m, s: 11.5, w: 700, c: ACC_D }) + code(x1 + 4, 62, `seq ${b + 1}`, { s: 10.5, c: SOFT });
      }).join('') +
      [2896, 5792, 6712].map((b) => {
        const x = px(b);
        return G.w([[x, 156], [x, 118]], OK, { sw: 2, m: true }) + G.t(x, 172, `ack ${b + 1}`, { f: FONT.m, s: 11, w: 700, c: OK });
      }).join('') +
      G.hand(320, 212, 'un ACK cada dos segmentos: «tengo todo hasta aquí»', ACC_D, { s: 17 }));
  },
  udp: () => {
    const U = 8;
    const cu = (x0: number, b0: number, bits: number, y: number, t: string, c = LINE) => G.box(x0 + b0 * U, y, bits * U, 30, [t], { s: 11.5, st: c, sw: c === LINE ? 1.3 : 2, r: 4 });
    return G.svg(236, 'La cabecera UDP ocupa 8 bytes: puertos, longitud y checksum; la de TCP ocupa al menos 20',
      G.title(158, 34, 'UDP: 8 bytes', OK) + G.title(478, 34, 'TCP: 20 bytes o más', L4) +
      cu(30, 0, 16, 52, 'puerto origen', ACC) + cu(30, 16, 16, 52, 'puerto destino', ACC) +
      cu(30, 0, 16, 84, 'longitud') + cu(30, 16, 16, 84, 'checksum') +
      G.hand(158, 150, ['y ya está: ni seq,', 'ni ack, ni flags'], ACC_D, { s: 17 }) +
      cu(350, 0, 16, 52, 'puerto origen', ACC) + cu(350, 16, 16, 52, 'puerto destino', ACC) +
      cu(350, 0, 32, 84, 'seq', L4) + cu(350, 0, 32, 116, 'ack', L4) +
      cu(350, 0, 16, 148, 'long. y flags') + cu(350, 16, 16, 148, 'ventana') +
      cu(350, 0, 16, 180, 'checksum') + cu(350, 16, 16, 180, 'urgente'));
  },
  tcpudp: () => {
    const R = [['¿Abre conexión?', 'sí: el saludo', 'no'], ['¿Confirma lo que llega?', 'sí: ACK', 'no'], ['¿Llega en orden?', 'sí', 'no siempre'], ['Cabecera', '20 bytes o más', '8 bytes'], ['Si se pierde algo', 'lo repite TCP', 'lo repite el programa'], ['Lo usan', 'web, SSH, correo', 'DNS, DHCP, NTP, voz']];
    return G.svg(282, 'TCP abre conexión, confirma y ordena; UDP no. TCP lo usan la web, SSH y el correo; UDP el DNS, el DHCP, el NTP y la voz',
      G.title(320, 32, 'TCP', L4) + G.title(520, 32, 'UDP', OK) +
      R.map(([a, b, c], i) => {
        const y = 66 + i * 36;
        return (i % 2 ? '' : `<rect x="14" y="${y - 16}" width="612" height="32" rx="6" fill="${PANEL}"/>`) +
          G.t(24, y + 4.5, a, { s: 12.5, w: 700, c: INK, a: 'start' }) + G.t(320, y + 4.5, b, { s: 12.5, c: SOFT }) + G.t(520, y + 4.5, c, { s: 12.5, c: SOFT });
      }).join(''));
  },
  icmp: () =>
    G.svg(204, 'Un datagrama UDP a un puerto con servicio recibe su respuesta; a un puerto sin nadie, vuelve un ICMP de puerto inalcanzable',
      mini(60, 290, 'UDP: alguien escucha', OK, [['r', 'UDP :53 pregunta', ACC], ['l', 'UDP :53 respuesta', OK]], 'una ida y una vuelta', OK) +
      mini(370, 600, 'UDP: no escucha nadie', WARN, [['r', 'UDP :9999', ACC], ['l', 'ICMP puerto inalcanzable', WARN]], 'tipo 3, código 3', WARN)),
  abierto: () =>
    G.svg(222, 'Abierto: SYN-ACK. Cerrado: RST al momento. Filtrado: no vuelve nada y el cliente repite el SYN',
      mini(40, 190, 'Abierto', OK, [['r', 'SYN', ACC], ['l', 'SYN, ACK', OK]], 'conecta', OK, 'nmap: open') +
      mini(250, 400, 'Cerrado', WARN, [['r', 'SYN', ACC], ['l', 'RST, ACK', WARN]], 'rechazada', WARN, 'nmap: closed') +
      mini(460, 610, 'Filtrado', BAD, [['r', 'SYN', ACC, true], ['r', 'SYN', ACC, true]], 'tiempo agotado', BAD, 'nmap: filtered')),
  cortafuegos: () => {
    const rules = ['[1] permitir 22/tcp', '[2] permitir 80/tcp', '[3] permitir 443/tcp', 'el resto: descartar'];
    const A = 400,
      B = 548;
    const y = (i: number) => 66 + i * 44;
    const no = (x: number, i: number) => G.t(x, y(i) + 4.5, 'no encaja', { s: 12, c: MUTE });
    const down = (x: number, i: number) => G.w([[x, y(i) + 10], [x, y(i + 1) - 12]], GREY, { sw: 1.6, m: true });
    return G.svg(254, 'Las reglas se miran en orden: un SYN al 80 encaja con la regla 2 y pasa; uno al 3306 no encaja con ninguna y se descarta',
      G.t(A, 34, 'llega un SYN al 80', { s: 12.5, w: 700, c: INK }) + G.t(B, 34, 'llega un SYN al 3306', { s: 12.5, w: 700, c: INK }) +
      rules.map((r, i) => G.box(24, y(i) - 17, 266, 34, [r], { s: 12.5, f: FONT.m, st: i === 3 ? BAD : LINE, sw: i === 3 ? 2 : 1.3, r: 8 })).join('') +
      no(A, 0) + down(A, 0) + G.ok(A - 26, y(1), 9) + G.t(A - 10, y(1) + 4.5, 'pasa', { s: 12.5, w: 700, c: OK, a: 'start' }) +
      no(B, 0) + down(B, 0) + no(B, 1) + down(B, 1) + no(B, 2) + down(B, 2) + G.bad(B - 42, y(3), 9) + G.t(B - 26, y(3) + 4.5, 'se descarta', { s: 12.5, w: 700, c: BAD, a: 'start' }) +
      G.hand(320, 240, 'se miran en orden y gana la primera que encaja', ACC_D, { s: 17 }));
  },
  ss: () => {
    const L: [string, string][] = [
      ['State      Local Address:Port   Peer Address:Port', ''],
      ['LISTEN     0.0.0.0:22           0.0.0.0:*', '← escucha en todas'],
      ['LISTEN     127.0.0.1:3306       0.0.0.0:*', '← solo para él mismo'],
      ['ESTAB      192.168.10.20:22     192.168.10.101:51234', '← hablando con PC-A'],
      ['TIME-WAIT  192.168.10.20:80     192.168.10.102:50712', '← cerrada: espera 60 s'],
    ];
    return G.svg(190, 'Salida de ss -tan: dos puertos en escucha, uno en todas las direcciones y otro solo en 127.0.0.1, una conexión establecida y otra en TIME-WAIT',
      `<rect x="14" y="16" width="392" height="160" rx="10" fill="${DARK}"/>` +
      code(28, 42, '$ ss -tan', { s: 11.5, c: '#8fe3b6', w: 700 }) +
      L.map(([t, n], i) => code(28, 68 + i * 23, t, { s: 11.5, c: i ? '#f1ece2' : '#9aa1ab' }) + (n ? G.hand(416, 72 + i * 23, n, ACC_D, { s: 16, a: 'start' }) : '')).join(''));
  },
  pasos: () => {
    const B: [string, string, string[]][] = [
      ['1. ¿Llego?', 'ping', ['si no: red, IP', 'o puerta de enlace']],
      ['2. ¿Qué contesta?', 'curl -v, nc -zv', ['rechazada: ¿escucha?', 'agotado: ¿cortafuegos?']],
      ['3. ¿Escucha?', 'sudo ss -tlnp', ['¿en 0.0.0.0', 'o en 127.0.0.1?']],
      ['4. ¿Lo deja pasar?', 'ufw status', ['¿hay regla para', 'ese puerto?']],
    ];
    return G.svg(214, 'Cuatro preguntas en orden: llego con ping, qué contesta el puerto con curl o nc, si escucha con ss, y si lo deja pasar el cortafuegos',
      B.map(([t, c, n], i) => {
        const x = 20 + i * 154;
        return G.box(x, 40, 138, 62, [t, c], { mono2: true, s: 12.5, st: i === 0 ? LINE : ACC, sw: i === 0 ? 1.3 : 1.8 }) +
          (i < 3 ? G.w([[x + 141, 71], [x + 151, 71]], GREY, { sw: 1.6, m: true }) : '') +
          G.t(x + 69, 130, n, { s: 11, c: SOFT });
      }).join('') +
      G.hand(320, 198, 'de fuera hacia dentro: primero la red, luego el puerto', ACC_D, { s: 17 }));
  },
};

export const CONCEPTS: ConceptSet = {
  sections: ['Puertos y sockets', 'TCP: la conexión', 'TCP: fiabilidad', 'UDP', 'Diagnóstico'],
  items: [
    {
      id: 'puertos', sec: 0, t: 'Puertos: una puerta por programa', s: 'La IP lleva el paquete al equipo; el puerto, al programa que espera dentro. Es un número del 0 al 65535.',
      cap: 'Una IP y varios servicios, cada uno en su puerto.',
      b: `<p>Un servidor tiene una IP, pero dentro hay muchos programas que reciben datos: la web, SSH, el DNS… La capa 4 (TCP o UDP) añade a cada paquete dos números de 16 bits: el <b>puerto de origen</b> y el <b>puerto de destino</b>. El sistema mira el de destino y entrega los datos al programa que escucha ahí.</p>
      <p>Los que más vas a ver:</p>
      <ul><li><b>22</b> SSH, <b>23</b> Telnet, <b>25</b> SMTP (correo), <b>21</b> FTP.</li><li><b>53</b> DNS (UDP y TCP), <b>67/68</b> DHCP y <b>123</b> NTP (UDP).</li><li><b>80</b> HTTP, <b>443</b> HTTPS, <b>3306</b> MySQL y MariaDB, <b>3389</b> escritorio remoto de Windows.</li></ul>
      <p>TCP y UDP tienen cada uno sus 65 536 puertos: el 53/tcp y el 53/udp son puertas distintas. En Linux, la lista de nombres está en <code>/etc/services</code>.</p>`,
      k: ['IP: el equipo. Puerto: el programa.', '16 bits: del 0 al 65535.', 'TCP y UDP, cada uno los suyos.'],
      rel: ['socket', 'efimeros', 'escucha'], les: 0, dg: DG.puertos,
    },
    {
      id: 'socket', sec: 0, t: 'Socket y conexión', s: 'Una conexión se reconoce por cinco datos: el protocolo y la IP y el puerto de cada lado.',
      cap: 'Tres conexiones al mismo puerto 80.',
      b: `<p>Un <b>socket</b> es el extremo de una comunicación: una IP, un puerto y un protocolo. El servidor web abre uno en <code>0.0.0.0:80</code> y se queda escuchando.</p>
      <p>Cuando llega un cliente, el sistema crea una <b>conexión</b> nueva, identificada por cinco datos: el protocolo, la IP y el puerto del cliente y la IP y el puerto del servidor. Así nginx atiende a cientos de clientes en el mismo 80 sin liarse: cada conexión tiene un «otro lado» distinto.</p>
      <p>Por eso funcionan a la vez dos pestañas abiertas en el mismo equipo y al mismo servidor: el sistema les da puertos de origen diferentes.</p>`,
      k: ['Socket: IP, puerto y protocolo.', 'Conexión: los dos extremos.', 'Un puerto, muchos clientes.'],
      net: 'El router de casa hace NAT: cambia por el camino la IP (y a veces el puerto) de origen, y apunta cada cambio en una tabla para deshacerlo a la vuelta.',
      rel: ['puertos', 'efimeros'], les: 7, dg: DG.socket,
    },
    {
      id: 'efimeros', sec: 0, t: 'Puertos conocidos y efímeros', s: 'Los servicios esperan en puertos bajos y fijos; el cliente sale de uno alto que elige su sistema.',
      cap: 'Los tres tramos de puertos y los rangos de Linux y Windows.',
      b: `<p>La IANA reparte los puertos en tres tramos:</p>
      <ul><li><b>0 a 1023</b>, los bien conocidos: SSH, web, DNS… En Linux, solo root puede abrir uno de estos para escuchar.</li><li><b>1024 a 49151</b>, los registrados: MariaDB (3306), el escritorio remoto (3389) y muchas aplicaciones.</li><li><b>49152 a 65535</b>, los dinámicos o privados.</li></ul>
      <p>Cuando un cliente se conecta, su sistema le da un <b>puerto efímero</b>, libre y solo para esa conexión. Linux los saca del 32768 al 60999 (está en <code>/proc/sys/net/ipv4/ip_local_port_range</code>); Windows, del 49152 al 65535. Al cerrar, el puerto vuelve a quedar libre.</p>`,
      k: ['Bajos y fijos: servicios.', 'Altos y de un solo uso: clientes.', 'Linux y Windows, rangos distintos.'],
      err: 'Abrir en el cortafuegos los puertos efímeros «por si acaso». Las respuestas a una conexión que abrió el propio equipo ya entran solas: los cortafuegos con estado las reconocen.',
      rel: ['socket', 'puertos'], les: 7, dg: DG.efimeros,
    },
    {
      id: 'escucha', sec: 0, t: '0.0.0.0 y 127.0.0.1', s: 'Un servicio escucha en una dirección: en todas (0.0.0.0) o solo en la del propio equipo (127.0.0.1).',
      cap: 'La misma máquina, dos servicios: uno para la red y otro solo para ella.',
      b: `<p>Al abrir su puerto, el programa dice también <b>en qué dirección</b> escucha:</p>
      <ul><li><code>0.0.0.0</code>: en todas las IP del equipo. Se le llega desde la red y desde dentro.</li><li><code>127.0.0.1</code> (la interfaz de bucle, <code>lo</code>): solo desde el propio equipo. Para la red, ese puerto está <b>cerrado</b>, aunque el programa esté en marcha.</li><li>Una IP concreta, como <code>192.168.10.20</code>: solo por esa interfaz.</li></ul>
      <p>MariaDB, Redis o el servicio de impresión (CUPS) vienen escuchando en 127.0.0.1: es más seguro. Para usarlos desde otro equipo se cambia en su configuración (<code>bind-address</code> en MariaDB) y se reinicia. En IPv6, lo mismo es <code>::</code> y <code>::1</code>.</p>`,
      k: ['0.0.0.0: todas las IP.', '127.0.0.1: solo él.', 'Se ve con ss -tln.'],
      err: 'Ver el servicio en marcha y dar por hecho que «está abierto». Mira la dirección en ss: si pone 127.0.0.1, desde fuera no se llega.',
      rel: ['ss', 'abierto'], les: 5, dg: DG.escucha,
    },
    {
      id: 'saludo', sec: 1, t: 'El saludo en tres pasos', s: 'SYN, SYN-ACK y ACK: los dos lados se ponen de acuerdo antes de mandar datos.',
      cap: 'El three-way handshake y los estados de cada lado.',
      b: `<p>TCP es <b>orientado a conexión</b>. Antes del primer byte de datos:</p>
      <ol><li>El cliente manda un <b>SYN</b> con su número de secuencia inicial (ISN) y opciones como el <b>MSS</b>.</li><li>El servidor contesta <b>SYN-ACK</b>: su propio ISN y <code>ack</code> igual al ISN del cliente más 1.</li><li>El cliente confirma con un <b>ACK</b>.</li></ol>
      <p>El SYN «gasta» un número de secuencia: por eso el ack suma 1. Los ISN son números al azar de 32 bits, lo que hace más difícil falsificar una conexión; Wireshark y este laboratorio los enseñan <b>relativos</b>, empezando en 0.</p>
      <p>Si el SYN-ACK no llega, el cliente repite el SYN: Linux al cabo de 1 s, luego a los 3, a los 7…; Windows a los 3 y a los 9 s.</p>`,
      k: ['SYN: ¿hablamos?', 'SYN-ACK: vale, y yo también.', 'ACK: conexión hecha.'],
      rel: ['cabecera', 'estados', 'rst'], les: 1, dg: DG.saludo,
    },
    {
      id: 'cabecera', sec: 1, t: 'La cabecera TCP', s: 'Veinte bytes como mínimo: puertos, seq, ack, flags, ventana y checksum.',
      cap: 'Los campos de la cabecera TCP, de 32 en 32 bits.',
      b: `<ul><li><b>Puertos</b> de origen y de destino, de 16 bits cada uno.</li><li><b>seq</b>: el número del primer byte de datos de este segmento.</li><li><b>ack</b>: el siguiente byte que se espera del otro (vale si la flag ACK está puesta).</li><li><b>Flags</b>: SYN (abrir), ACK (confirmo), FIN (he terminado), RST (corte), PSH (entrégalo ya al programa) y URG.</li><li><b>Ventana</b>: cuántos bytes más puede recibir ahora. Si llega a 0, el otro tiene que esperar.</li><li><b>Checksum</b>: para detectar segmentos dañados.</li><li><b>Opciones</b>, sobre todo en el SYN: MSS, escala de ventana, SACK y marcas de tiempo.</li></ul>
      <p>Después del saludo, casi todos los segmentos llevan la flag ACK encendida.</p>`,
      k: ['Puertos, seq y ack.', 'Flags: SYN, ACK, FIN, RST, PSH.', 'Ventana: cuánto cabe.'],
      rel: ['saludo', 'seqack', 'udp'], les: 1, dg: DG.cabecera,
    },
    {
      id: 'estados', sec: 1, t: 'Los estados de una conexión', s: 'LISTEN, ESTABLISHED, TIME-WAIT…: ss y netstat enseñan en cuál está cada conexión.',
      cap: 'Del primer SYN al último ACK, lado por lado.',
      b: `<p>Cada lado de una conexión TCP va pasando por <b>estados</b>. Los que más verás en <code>ss</code> o en <code>netstat</code>:</p>
      <ul><li><b>LISTEN</b>: un servicio esperando clientes.</li><li><b>SYN-SENT</b>: el cliente mandó el SYN y espera. Si se queda aquí, algo se traga los paquetes.</li><li><b>ESTABLISHED</b> (ESTAB en ss): conexión abierta.</li><li><b>CLOSE-WAIT</b>: el otro cerró y este lado todavía no. Si hay muchos y no se van, es un programa que no cierra sus conexiones.</li><li><b>TIME-WAIT</b>: cerrada, esperando por si queda algo en la red.</li></ul>
      <p>UDP no tiene estados: <code>ss -u</code> enseña sus sockets como <b>UNCONN</b>.</p>`,
      k: ['LISTEN: esperando.', 'ESTAB: hablando.', 'TIME-WAIT: recién cerrada.'],
      rel: ['cierre', 'ss'], les: 3, dg: DG.estados,
    },
    {
      id: 'cierre', sec: 1, t: 'Cerrar: FIN y TIME-WAIT', s: 'Cada lado cierra su sentido con un FIN; quien cierra primero espera en TIME-WAIT.',
      cap: 'El cierre ordenado, con el TIME-WAIT del que cerró primero.',
      b: `<p>Una conexión TCP son dos sentidos, y cada uno se cierra por su lado. Quien termina primero manda <b>FIN</b>; el otro lo confirma con un ACK y, cuando acaba, manda su propio FIN, que también se confirma. A veces el ACK y el FIN van juntos y se ven tres segmentos en vez de cuatro.</p>
      <p>El que cerró primero se queda en <b>TIME-WAIT</b> (en Linux, 60 s). Sirve para dos cosas: si su último ACK se pierde, todavía puede contestar al FIN repetido; y un segmento rezagado no se mezcla con una conexión nueva entre los mismos puertos.</p>
      <p>En un servidor con mucho tráfico, ver cientos de TIME-WAIT es normal.</p>`,
      k: ['FIN: he terminado de mandar.', 'Cuatro segmentos, o tres.', 'TIME-WAIT: 60 s en Linux.'],
      err: 'Asustarse al ver muchos TIME-WAIT en ss. Son conexiones ya cerradas y se van solas.',
      rel: ['estados', 'rst'], les: 3, dg: DG.cierre,
    },
    {
      id: 'rst', sec: 1, t: 'RST: el corte en seco', s: 'Un solo segmento que termina la conexión sin despedida, o que avisa de que ahí no escucha nadie.',
      cap: 'Dos situaciones que acaban en RST.',
      b: `<p>El <b>RST</b> (reset) aparece en dos situaciones:</p>
      <ul><li>Llega un SYN a un puerto donde <b>no escucha nadie</b>: el sistema contesta RST y el cliente ve <i>Connection refused</i> al momento.</li><li>Una conexión se <b>corta</b>: un programa se cierra a la fuerza, un lado recibe algo que no esperaba o un cortafuegos la corta. El otro ve <i>Connection reset by peer</i>.</li></ul>
      <p>Tras un RST no hay confirmación ni TIME-WAIT: los dos lados pasan a CLOSED. Un cortafuegos que <b>rechaza</b> (reject) también contesta con un RST.</p>`,
      k: ['Puerto sin nadie: RST.', 'Corte: reset by peer.', 'Sin despedida ni TIME-WAIT.'],
      rel: ['abierto', 'cierre', 'icmp'], les: 3, dg: DG.rst,
    },
    {
      id: 'seqack', sec: 2, t: 'Secuencia y ACK', s: 'Cada byte va numerado y el ACK dice cuál es el siguiente que se espera.',
      cap: 'Una petición, una respuesta y su confirmación.',
      b: `<p>TCP ve los datos como un chorro de bytes y numera cada uno. Un segmento con <code>seq=1</code> y 78 bytes lleva los bytes del 1 al 78. El otro contesta <code>ack=79</code>: «todo bien hasta el 78, mándame el 79».</p>
      <p>Los ACK son <b>acumulativos</b>: uno confirma todo lo anterior. Por eso no hace falta confirmar cada segmento: lo normal es un ACK por cada dos, o esperar un poco por si se puede mandar junto a datos propios (como hace el servidor al contestar).</p>
      <p>Cada sentido lleva su numeración: el seq del cliente cuenta lo que manda el cliente; el del servidor, lo que manda el servidor.</p>`,
      k: ['seq: el primer byte del segmento.', 'ack = seq + bytes recibidos.', 'Un ACK confirma todo lo anterior.'],
      rel: ['retx', 'mss', 'cabecera'], les: 2, dg: DG.seqack,
    },
    {
      id: 'retx', sec: 2, t: 'Retransmisión', s: 'Lo que no se confirma a tiempo se vuelve a mandar: así TCP no pierde nada.',
      cap: 'Un segmento perdido y su segundo intento.',
      b: `<p>Cada vez que manda algo, TCP pone en marcha un temporizador, el <b>RTO</b>. Si vence sin que llegue el ACK, repite el segmento con el <b>mismo seq</b>. El RTO se calcula con lo que tardan las respuestas (en una red local se queda en su mínimo, 200 ms) y se duplica con cada intento fallido.</p>
      <ul><li>Si lo perdido es un <b>ACK</b>, el otro recibe un duplicado: lo reconoce por el seq, lo descarta y vuelve a confirmar.</li><li><b>Retransmisión rápida</b>: si se pierde un segmento en medio de una descarga, el receptor repite el ACK del byte que le falta. Con tres ACK duplicados, el emisor lo reenvía sin esperar al RTO.</li></ul>
      <p>El programa no se entera: solo nota que tarda un poco más.</p>`,
      k: ['Sin ACK, se repite.', 'Con el mismo seq.', 'Tres ACK duplicados: reenvío rápido.'],
      err: 'Pensar que las retransmisiones son normales en una red local sana. Si Wireshark enseña muchas, hay un cable, un puerto o una wifi con problemas.',
      rel: ['seqack', 'mss'], les: 2, dg: DG.retx,
    },
    {
      id: 'mss', sec: 2, t: 'MSS y ventana', s: 'El MSS es el tamaño máximo de cada trozo; la ventana, cuánto se puede mandar sin esperar confirmación.',
      cap: 'Una descarga, cortada en segmentos.',
      b: `<p>Un archivo grande no cabe en un segmento. El <b>MSS</b> (maximum segment size), que cada lado anuncia en su SYN, es lo máximo de datos por segmento. En Ethernet: 1500 bytes de MTU, menos 20 de IP y 20 de TCP, dan 1460; con las marcas de tiempo en la cabecera quedan 1448.</p>
      <p>La <b>ventana</b> es lo que el receptor puede guardar ahora. El emisor puede tener en vuelo, sin confirmar, hasta ese tamaño: no espera un ACK por segmento, manda varios seguidos y los ACK llegan mientras tanto. Si el receptor va lento, anuncia una ventana más pequeña (control de flujo).</p>
      <p>Además, TCP empieza despacio y acelera mientras no haya pérdidas (control de congestión). Por eso una descarga tarda unos segundos en coger velocidad.</p>`,
      k: ['MSS: el trozo más grande.', 'Ventana: lo que cabe sin confirmar.', 'Empieza despacio y acelera.'],
      rel: ['seqack', 'retx'], les: 2, dg: DG.mss,
    },
    {
      id: 'udp', sec: 3, t: 'UDP: sin conexión', s: 'Ocho bytes de cabecera y nada más: ni saludo, ni ACK, ni orden.',
      cap: 'La cabecera UDP al lado de la de TCP.',
      b: `<p>UDP es lo mínimo que hace falta para llegar a un programa: los <b>puertos</b>, la <b>longitud</b> y un <b>checksum</b>. Cada datagrama va por su cuenta:</p>
      <ul><li>No hay saludo: el primer paquete ya lleva los datos.</li><li>Nadie confirma nada: si se pierde, UDP no se entera.</li><li>Pueden llegar desordenados o repetidos.</li></ul>
      <p>A cambio, es rápido y ligero. Para una pregunta DNS (una ida y una vuelta), abrir y cerrar una conexión costaría más que la pregunta. Si la respuesta no llega, el <b>programa</b> pregunta otra vez: <code>dig</code> espera 5 s, y el resolutor de Linux también.</p>`,
      k: ['8 bytes de cabecera.', 'Sin conexión ni ACK.', 'Repite el programa, si quiere.'],
      rel: ['tcpudp', 'icmp'], les: 4, dg: DG.udp,
    },
    {
      id: 'tcpudp', sec: 3, t: '¿TCP o UDP?', s: 'TCP cuando todo tiene que llegar entero; UDP cuando es corto o cuando llegar tarde ya no sirve.',
      cap: 'Las diferencias, una al lado de la otra.',
      b: `<p>Cada aplicación elige según lo que necesita:</p>
      <ul><li><b>TCP</b>: la web, SSH, el correo, las transferencias de archivos, las bases de datos. Un byte perdido o desordenado lo estropearía todo.</li><li><b>UDP</b>: DNS, DHCP y NTP (preguntas cortas); la voz, el vídeo en directo y los juegos, donde un paquete que llega tarde ya no sirve y es mejor pasar al siguiente.</li></ul>
      <p>Algunos usan los dos: el DNS va por UDP y pasa a TCP cuando la respuesta no cabe o para copiar zonas. Y <b>QUIC</b>, sobre el que va HTTP/3, funciona encima de UDP y pone él mismo la fiabilidad y el cifrado.</p>`,
      k: ['TCP: entero y en orden.', 'UDP: rápido y suelto.', 'El DNS usa los dos.'],
      rel: ['udp', 'saludo'], les: 4, dg: DG.tcpudp,
    },
    {
      id: 'icmp', sec: 3, t: 'UDP a un puerto cerrado', s: 'UDP no tiene RST: si no escucha nadie, el equipo contesta con un ICMP de «puerto inalcanzable».',
      cap: 'Con servicio y sin servicio.',
      b: `<p>Si un datagrama UDP llega a un puerto donde no hay nadie, el sistema contesta con un mensaje <b>ICMP</b> de tipo 3 (destino inalcanzable) y código 3 (puerto inalcanzable). Es lo que en TCP sería el RST.</p>
      <p>Con UDP, el silencio es ambiguo: si no vuelve nada, puede que un cortafuegos lo haya tirado, que se haya perdido o que el programa no haya querido contestar. Por eso <code>nmap -sU</code> marca muchos puertos UDP como <code>open|filtered</code>: no puede saber cuál de las dos cosas es.</p>
      <p>Muchos cortafuegos limitan o tiran los ICMP; entonces un puerto UDP cerrado también da silencio.</p>`,
      k: ['Sin nadie: ICMP tipo 3, código 3.', 'Silencio: no se sabe por qué.', 'nmap -sU: open|filtered.'],
      rel: ['rst', 'udp', 'abierto'], les: 4, dg: DG.icmp,
    },
    {
      id: 'abierto', sec: 4, t: 'Abierto, cerrado o filtrado', s: 'SYN-ACK, RST o silencio: la respuesta al SYN dice qué hay al otro lado.',
      cap: 'Las tres respuestas posibles a un SYN.',
      b: `<ul><li><b>Abierto</b>: llega un SYN-ACK. Escucha alguien y el cortafuegos lo deja pasar.</li><li><b>Cerrado</b>: llega un RST al momento. El equipo está, pero no escucha nadie (o solo en 127.0.0.1), o un cortafuegos lo <i>rechaza</i>.</li><li><b>Filtrado</b>: no llega nada. El cliente repite el SYN y al final da <i>tiempo agotado</i>. Un cortafuegos lo descarta, o el equipo no está.</li></ul>
      <p><code>nmap</code> usa estas tres palabras: <code>open</code>, <code>closed</code> y <code>filtered</code>. <code>nc -zv</code> y <code>curl</code> dicen <i>succeeded</i>, <i>refused</i> o <i>timed out</i>.</p>`,
      k: ['Abierto: SYN-ACK.', 'Cerrado: RST, al momento.', 'Filtrado: silencio y tiempo agotado.'],
      err: 'Ante un «timed out», buscar el fallo en el programa. Un programa parado da «refused»; el silencio casi siempre es un cortafuegos, o un equipo apagado.',
      rel: ['cortafuegos', 'rst', 'ss'], les: 6, dg: DG.abierto,
    },
    {
      id: 'cortafuegos', sec: 4, t: 'El cortafuegos del equipo', s: 'Reglas por protocolo y puerto, miradas en orden; lo que no encaja con ninguna sigue la política por defecto.',
      cap: 'Dos SYN contra las mismas reglas.',
      b: `<p>Linux filtra con <b>nftables</b> (antes, iptables); <code>ufw</code> es una forma sencilla de manejarlo. En Windows está el Firewall de Windows Defender.</p>
      <ul><li><code>sudo ufw default deny incoming</code>: lo que llega sin regla, se descarta.</li><li><code>sudo ufw allow 22/tcp</code>, <code>sudo ufw allow 53</code> (TCP y UDP), <code>sudo ufw allow from 192.168.10.101 to any port 3306 proto tcp</code>.</li><li><code>sudo ufw reject 23/tcp</code> contesta con RST; <code>deny</code> no contesta nada.</li><li><code>sudo ufw status numbered</code> y <code>sudo ufw delete 3</code>.</li></ul>
      <p>Las reglas se miran en orden y gana la primera que encaja. Es un cortafuegos <b>con estado</b>: las respuestas a lo que el propio equipo pidió entran solas. Antes de activarlo en un servidor al que entras por SSH, permite el 22.</p>`,
      k: ['Gana la primera regla que encaja.', 'Rechazar: RST. Descartar: nada.', 'Antes de activarlo, el 22.'],
      err: 'Activar ufw por SSH sin haber permitido antes el 22. La sesión abierta sigue, pero la próxima vez no entras.',
      rel: ['abierto', 'pasos'], les: 6, dg: DG.cortafuegos,
    },
    {
      id: 'ss', sec: 4, t: 'ss, netstat, nc y nmap', s: 'ss y netstat enseñan los sockets de tu equipo; nc, curl y nmap prueban los de otro.',
      cap: 'Cómo leer la salida de ss.',
      b: `<p>Dentro del equipo:</p>
      <ul><li><code>ss -tln</code>: los puertos TCP en escucha. Con <code>-u</code>, UDP; con <code>-a</code>, todo; con <code>-p</code>, el programa (con sudo, para ver también los de otros usuarios).</li><li><code>ss -tan</code>: también las conexiones, con su estado.</li><li>En Windows, <code>netstat -ano</code>: la última columna es el PID, y <code>tasklist</code> te dice qué programa es.</li></ul>
      <p>Desde fuera:</p>
      <ul><li><code>nc -zv IP puerto</code>: ¿está abierto? Con <code>-u</code>, por UDP.</li><li><code>curl -v http://IP:puerto</code>: conecta y además habla HTTP.</li><li><code>nmap IP</code>: los 1000 puertos más usados, cada uno open, closed o filtered.</li></ul>`,
      k: ['ss -tlnp: quién escucha.', 'nc -zv: ¿está abierto?', 'nmap: el mapa entero.'],
      net: 'Escanea solo tus equipos o los que te dejen escanear: en muchas redes, un nmap contra equipos ajenos se trata como un ataque.',
      rel: ['escucha', 'estados', 'pasos'], les: 5, dg: DG.ss,
    },
    {
      id: 'pasos', sec: 4, t: 'No conecta: cuatro preguntas', s: '¿Llego al equipo? ¿Qué contesta el puerto? ¿Escucha el programa? ¿Lo deja pasar el cortafuegos?',
      cap: 'El orden para buscar el fallo.',
      b: `<ol><li><b>¿Llego?</b> Haz <code>ping</code> a la IP. Si no contesta, el problema está antes: el cable, la IP, la puerta de enlace… o un cortafuegos que tira el ping, como el de Windows.</li><li><b>¿Qué contesta el puerto?</b> Prueba <code>nc -zv</code> o <code>curl -v</code>. Si dice <i>refused</i>, ve al paso 3; si dice <i>timed out</i>, al 4.</li><li><b>¿Escucha?</b> En el servidor, <code>sudo ss -tlnp</code>. ¿Está el programa? ¿En el puerto que crees? ¿En 0.0.0.0 o en 127.0.0.1? Si no, mira <code>systemctl status</code> y su configuración.</li><li><b>¿Lo deja pasar?</b> Mira <code>sudo ufw status numbered</code> y el registro, <code>/var/log/ufw.log</code>, con sus líneas <code>[UFW BLOCK]</code>.</li></ol>
      <p>Prueba también desde el propio servidor (<code>nc -zv 127.0.0.1 puerto</code>): si ahí funciona y desde fuera no, es la dirección de escucha o el cortafuegos.</p>`,
      k: ['ping: la red.', 'refused: el programa.', 'timed out: el cortafuegos.'],
      rel: ['abierto', 'cortafuegos', 'ss'], les: 8, dg: DG.pasos,
    },
  ],
};
