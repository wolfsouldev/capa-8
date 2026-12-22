// Módulo 17: NAT y PAT. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, MUTE, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, GREY } from '../../kit/diagram';

type P = [number, number];
const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const pill = (x: number, y: number, t: string, c: string, txt = '#fff') => {
  const w = t.length * 6.9 + 18;
  return `<rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="11" fill="${c}"/>` + G.t(x, y + 4.5, nb(t), { f: FONT.m, s: 11.5, w: 700, c: txt });
};
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string; h?: number; s?: number } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${o.h ?? 30}" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` + G.t(x + w / 2, y + (o.h ?? 30) / 2 + 4.5, nb(t), { f: FONT.m, s: o.s ?? 11.5, w: 700, c: o.c ?? INK });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 11) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c ?? '#e6e1d6' })).join('');
const tbl = (x: number, y: number, ws: number[], rows: string[][], o: { hi?: number[]; bad?: number[]; h?: number; s?: number } = {}) =>
  rows
    .map((r, i) =>
      r
        .map((t, j) => {
          const x0 = x + ws.slice(0, j).reduce((a, b) => a + b, 0);
          const head = i === 0;
          const hi = o.hi?.includes(i);
          const bad = o.bad?.includes(i);
          return cell(x0, y + i * (o.h ?? 28), ws[j], t, { h: o.h ?? 28, s: o.s, fill: head ? DARK : hi ? ACC_T : bad ? '#fbeaea' : SHEET, st: hi ? ACC : bad ? BAD : LINE, c: head ? '#fff' : hi ? ACC_D : bad ? BAD : INK });
        })
        .join(''),
    )
    .join('');
const note = (y: number, t: string, c = INK) => G.t(320, y, t, { s: 12.5, w: 700, c });
const sub = (y: number, t: string) => G.t(320, y, t, { s: 12, c: SOFT });
/** el router de borde: caja oscura */
const rt = (c: P, name = 'R-Borde', s = '', w = 120) =>
  `<rect x="${c[0] - w / 2}" y="${c[1] - 22}" width="${w}" height="44" rx="9" fill="${DARK}"/>` + G.t(c[0], c[1] + (s ? -2 : 5), name, { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) + (s ? G.t(c[0], c[1] + 13, nb(s), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '');
const ZIN = '#eef3ec',
  ZOUT = '#eef1f8';
const zones = (h: number, split = 320) =>
  `<rect x="8" y="8" width="${split - 70}" height="${h - 16}" rx="12" fill="${ZIN}" stroke="#c9d9c4" stroke-dasharray="6 5"/><rect x="${split + 62}" y="8" width="${640 - split - 70}" height="${h - 16}" rx="12" fill="${ZOUT}" stroke="#c6cfe3" stroke-dasharray="6 5"/>` +
  G.t(22, 28, 'DENTRO', { f: FONT.d, s: 12, w: 700, c: OK, a: 'start', ls: '.06em' }) + G.t(split + 76, 28, 'FUERA', { f: FONT.d, s: 12, w: 700, c: ACC_D, a: 'start', ls: '.06em' });
const box = (x: number, y: number, w: number, t: string, s?: string, st = LINE) => G.box(x, y, w, s ? 44 : 34, s ? [t, s] : t, { s: 12, mono2: true, st });

const DG: Record<string, () => string> = {
  privadas: () =>
    G.svg(240, 'Los tres bloques de direcciones privadas de la RFC 1918',
      tbl(40, 16, [170, 250, 140], [['bloque', 'de … a', 'direcciones'], ['10.0.0.0/8', '10.0.0.0 a 10.255.255.255', '16,7 millones'], ['172.16.0.0/12', '172.16.0.0 a 172.31.255.255', '1 millón'], ['192.168.0.0/16', '192.168.0.0 a 192.168.255.255', '65 536']], { hi: [1], h: 32 }) +
      note(176, 'Cualquiera puede usarlas dentro de su red. Por eso no existen en Internet.') +
      sub(200, 'El campus usa 10.34.0.0/16; tu casa, casi seguro, 192.168.1.0/24.')),
  agotamiento: () =>
    G.svg(236, 'IPv4 tiene unos 4300 millones de direcciones, menos que dispositivos conectados',
      G.t(40, 44, 'direcciones IPv4', { s: 12.5, w: 700, c: INK, a: 'start' }) + `<rect x="200" y="30" width="172" height="22" rx="4" fill="${ACC}"/>` + G.t(382, 46, '≈ 4300 millones (2³²)', { f: FONT.m, s: 11.5, w: 700, c: ACC_D, a: 'start' }) +
      G.t(40, 86, 'personas', { s: 12.5, w: 700, c: INK, a: 'start' }) + `<rect x="200" y="72" width="320" height="22" rx="4" fill="${GREY}"/>` + G.t(530, 88, '≈ 8000 M', { f: FONT.m, s: 11.5, w: 700, c: SOFT, a: 'start' }) +
      G.t(40, 128, 'dispositivos', { s: 12.5, w: 700, c: INK, a: 'start' }) + `<rect x="200" y="114" width="380" height="22" rx="4" fill="${WARN}"/>` + G.t(570, 130, 'muchos más', { f: FONT.m, s: 11.5, w: 700, c: INK, a: 'end' }) +
      note(184, 'No hay una IPv4 pública para cada cosa. NAT hace que muchas compartan una.') +
      sub(208, 'La solución de verdad es IPv6. Mientras tanto, NAT en casi todas partes.')),
  'inside-outside': () =>
    G.svg(250, 'El router traduce solo lo que pasa de una interfaz inside a una outside y al revés',
      zones(250) +
      G.w([[180, 90], [264, 125]], INK, { sw: 4 }) + G.w([[180, 170], [264, 135]], INK, { sw: 4 }) + G.w([[376, 130], [490, 130]], INK, { sw: 4 }) +
      box(60, 72, 120, 'aulas', '10.34.10.0/24') + box(60, 150, 120, 'servidores', '10.34.1.0/24') + rt([320, 130]) + box(490, 108, 124, 'ISP', '198.51.100.1') +
      pill(222, 82, 'G0/0 inside', OK) + pill(222, 180, 'G0/1 inside', OK) + pill(430, 98, 'G0/2 outside', ACC) +
      note(226, 'inside → outside: cambia el origen. outside → inside: cambia el destino.')),
  'cuatro-nombres': () =>
    G.svg(260, 'Los cuatro nombres de Cisco: inside local, inside global, outside local y outside global',
      tbl(40, 16, [130, 180, 250], [['', 'IP', 'quién la ve así'], ['inside local', '10.34.10.11', 'el PC, dentro (la real)'], ['inside global', '198.51.100.2', 'Internet, para ese PC'], ['outside local', '203.0.113.80', 'el PC, para la web'], ['outside global', '203.0.113.80', 'la web, la real']], { hi: [2], h: 32 }) +
      note(200, 'inside / outside: de quién es la IP. local / global: desde qué lado se mira.') +
      sub(224, 'Sin NAT de destino, outside local y outside global son la misma.')),
  estatico: () =>
    G.svg(234, 'NAT estático: 10.34.1.10 siempre es 198.51.100.3 hacia fuera, en los dos sentidos',
      zones(234) +
      box(40, 80, 160, 'Moodle', '10.34.1.10') + rt([320, 102]) + box(452, 80, 160, 'fuera se ve como', '198.51.100.3', ACC) +
      G.w([[200, 92], [258, 92]], OK, { sw: 2.6, m: true }) + G.w([[382, 92], [450, 92]], OK, { sw: 2.6, m: true }) +
      G.w([[450, 114], [382, 114]], ACC, { sw: 2.6, m: true }) + G.w([[258, 114], [200, 114]], ACC, { sw: 2.6, m: true }) +
      note(172, 'Una IP privada, una pública. Fija, para siempre.') +
      sub(196, 'Sale como .3, y lo que llega a .3 (cualquier puerto) va a Moodle.')),
  dinamico: () =>
    G.svg(282, 'NAT dinámico con un pool de tres IP: tres PC reciben una cada uno y el cuarto se queda sin IP',
      zones(256) +
      ['PC-1', 'PC-2', 'PC-3', 'PC-4'].map((n, i) => box(30, 44 + i * 46, 96, n, `10.34.10.1${i + 1}`, i === 3 ? BAD : LINE)).join('') +
      ['.4', '.5', '.6'].map((ip, i) => G.w([[128, 66 + i * 46], [258, 66 + i * 46]], OK, { sw: 2.2 }) + G.w([[382, 66 + i * 46], [460, 66 + i * 46]], OK, { sw: 2.2, m: true }) + pill(520, 66 + i * 46, '198.51.100' + ip, OK)).join('') +
      `<rect x="258" y="44" width="124" height="136" rx="10" fill="${DARK}"/>` + G.t(320, 104, 'R-Borde', { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) + G.t(320, 122, 'pool .4 a .6', { f: FONT.m, s: 10, c: '#b9bfca' }) +
      G.bad(150, 204, 10) + G.t(166, 208, 'no quedan', { s: 12, w: 700, c: BAD, a: 'start' }) +
      note(272, 'Una IP del pool por equipo, mientras dure la traducción.')),
  pat: () =>
    G.svg(268, 'PAT: los cuatro PC salen con 198.51.100.2 y los distingue el puerto',
      zones(268) +
      ['10.34.10.11:50000', '10.34.10.12:51334', '10.34.10.13:40112', '10.34.10.14:60021'].map((t, i) => code(24, 62 + i * 36, t, { s: 11.5, w: 700 }) + G.w([[160, 58 + i * 36], [258, 112]], GREY, { sw: 1.6 })).join('') +
      rt([320, 112], 'R-Borde', 'overload') +
      ['198.51.100.2:50000', '198.51.100.2:51334', '198.51.100.2:40112', '198.51.100.2:60021'].map((t, i) => G.w([[382, 112], [446, 58 + i * 36]], ACC, { sw: 1.6 }) + code(452, 62 + i * 36, t, { s: 11.5, w: 700, c: ACC_D })).join('') +
      note(222, 'Una sola IP pública para todos. El puerto dice de quién es cada conexión.') +
      sub(246, 'Es lo que hace cualquier router de casa. Linux lo llama MASQUERADE.')),
  colision: () =>
    G.svg(236, 'Dos PC con el mismo puerto de origen: el router le da otro puerto público al segundo',
      tbl(30, 20, [190, 40, 210, 140], [['dentro', '', 'fuera', ''], ['10.34.10.11:50000', '→', '198.51.100.2:50000', 'el mismo'], ['10.34.10.12:50000', '→', '198.51.100.2:50001', 'cogido: otro']], { hi: [2], h: 34 }) +
      note(158, 'Cada fila tiene que ser única para devolver las respuestas.') +
      sub(182, 'El router intenta conservar el puerto; si está cogido, busca otro libre.') +
      sub(204, 'Ni el PC ni la web se enteran.')),
  'acl-wildcard': () =>
    G.svg(262, 'La wildcard 0.0.255.255 compara los dos primeros bytes y deja libres los dos últimos',
      G.t(40, 36, 'access-list 1 permit 10.34.0.0 0.0.255.255', { f: FONT.m, s: 13, w: 700, c: INK, a: 'start' }) +
      ['10', '34', '0', '0'].map((t, i) => cell(150 + i * 90, 56, 90, t, { fill: SHEET })).join('') + G.t(40, 76, 'red', { s: 12, c: SOFT, a: 'start' }) +
      ['0', '0', '255', '255'].map((t, i) => cell(150 + i * 90, 90, 90, t, { fill: i < 2 ? '#edf7f1' : '#fff3df', c: i < 2 ? OK : WARN })).join('') + G.t(40, 110, 'wildcard', { s: 12, c: SOFT, a: 'start' }) +
      ['10', '34', '1', '10'].map((t, i) => cell(150 + i * 90, 124, 90, t, { fill: i < 2 ? ACC_T : SHEET, st: i < 2 ? ACC : LINE })).join('') + G.t(40, 144, '10.34.1.10', { f: FONT.m, s: 12, c: INK, a: 'start', w: 700 }) +
      G.t(240, 176, '0: tiene que coincidir', { s: 12, w: 700, c: OK }) + G.t(420, 176, '255: da igual', { s: 12, w: 700, c: WARN }) +
      note(214, 'La wildcard es la máscara al revés: /16 → 0.0.255.255.') +
      sub(238, 'La ACL del NAT no bloquea nada: elige a quién se traduce.')),
  tabla: () =>
    G.svg(214, 'La salida de show ip nat translations con un estático y dos entradas de PAT',
      darkCode(20, 16, 600, [
        ['R-Borde# show ip nat translations', '#9fc3ff'],
        ['Pro  Inside global       Inside local        Outside local      Outside global', '#8e95a1'],
        ['---  198.51.100.3        10.34.1.10          ---                ---', '#ffd27a'],
        ['tcp  198.51.100.2:50000  10.34.10.11:50000   203.0.113.80:443   203.0.113.80:443'],
        ['udp  198.51.100.2:41022  10.34.10.12:41022   203.0.113.53:53    203.0.113.53:53'],
      ], 10.5) +
      note(152, 'Una fila por conexión. Los estáticos, siempre (---).') +
      sub(176, 'Cuando vuelve una respuesta, el router busca su fila por la columna Inside global.')),
  timeouts: () =>
    G.svg(250, 'Cuánto dura cada traducción en un Cisco: ICMP 60 s, UDP 5 min, TCP cerrada 60 s, TCP abierta 24 h',
      ([['ping (ICMP)', 60, '60 s'], ['DNS (UDP)', 300, '5 min'], ['web (TCP, al cerrar)', 60, '60 s'], ['SSH (TCP abierta)', 86400, '24 h']] as [string, number, string][])
        .map(([n, s, t], i) => {
          const w = Math.max(16, Math.log10(s) * 78);
          return G.t(40, 46 + i * 40, n, { s: 12.5, w: 700, c: INK, a: 'start' }) + `<rect x="210" y="${32 + i * 40}" width="${w}" height="20" rx="4" fill="${[GREY, WARN, ACC, OK][i]}"/>` + G.t(218 + w, 47 + i * 40, t, { f: FONT.m, s: 11.5, w: 700, c: SOFT, a: 'start' });
        }).join('') +
      note(204, 'Sin tráfico durante ese tiempo, la fila se borra.') +
      sub(228, 'UDP e ICMP no avisan de que han terminado: solo queda esperar.')),
  entrante: () =>
    G.svg(290, 'Una respuesta de la web entra porque está en la tabla; un intento desde casa no, porque nadie lo pidió',
      zones(262) +
      box(30, 110, 130, 'PC-1', '10.34.10.11') + rt([320, 132]) +
      box(476, 50, 136, 'web', '203.0.113.80') + box(476, 172, 136, 'casa', '192.0.2.50') +
      G.w([[474, 72], [382, 120]], OK, { sw: 2.6, m: true }) + G.w([[258, 132], [162, 132]], OK, { sw: 2.6, m: true }) + G.ok(430, 82, 10) +
      G.w([[474, 194], [390, 148]], BAD, { sw: 2.6, m: true }) + G.bad(430, 184, 10) +
      G.t(546, 34, 'respuesta: en la tabla', { s: 11.5, w: 700, c: OK }) + G.t(546, 238, '¿para quién? se tira', { s: 11.5, w: 700, c: BAD }) +
      note(280, 'Desde fuera solo entra lo que alguien de dentro empezó (o lo que publiques).')),
  'port-forward': () =>
    G.svg(250, 'Redirección de puerto: lo que llega a 198.51.100.2:443 va a Moodle, 10.34.1.10:443',
      zones(250) +
      box(476, 92, 136, 'casa', '192.0.2.50') + rt([320, 114]) + box(30, 92, 140, 'Moodle', '10.34.1.10:443') +
      G.w([[474, 114], [382, 114]], ACC, { sw: 2.6, m: true }) + G.w([[258, 114], [172, 114]], ACC, { sw: 2.6, m: true }) +
      code(392, 100, '→ .2:443', { s: 11, c: ACC_D, w: 700 }) + code(180, 100, '→ .1.10:443', { s: 11, c: ACC_D, w: 700 }) +
      G.t(320, 60, 'static tcp 10.34.1.10 443 198.51.100.2 443', { f: FONT.m, s: 11.5, w: 700, c: INK }) +
      note(200, 'Un estático con puerto: una IP pública y un puerto, a un servidor de dentro.') +
      sub(224, 'Los demás puertos de 198.51.100.2 siguen cerrados.')),
  'puerto-distinto': () =>
    G.svg(240, 'El puerto público 2222 se traduce al 22 de Moodle; la cabecera cambia de destino y de puerto',
      G.t(40, 40, 'llega a R-Borde', { s: 12, c: SOFT, a: 'start' }) + code(180, 40, '192.0.2.50:51000 → 198.51.100.2:2222', { s: 12.5, w: 700 }) +
      G.t(40, 86, 'sale hacia Moodle', { s: 12, c: SOFT, a: 'start' }) + code(180, 86, '192.0.2.50:51000 → 10.34.1.10:22', { s: 12.5, w: 700, c: ACC_D }) +
      G.w([[300, 52], [300, 72]], ACC, { sw: 2.2, m: true }) +
      darkCode(40, 112, 560, [['ip nat inside source static tcp 10.34.1.10 22 198.51.100.2 2222']], 12) +
      note(198, 'Fuera, un puerto; dentro, otro. ssh -p 2222 root@198.51.100.2') +
      sub(222, 'Quita mucho ruido de robots, pero no es seguridad: usa claves, no contraseñas.')),
  hairpin: () =>
    G.svg(268, 'Desde dentro, la IP pública del propio router no funciona; con DNS partido, el nombre lleva a la IP privada',
      zones(268) +
      box(30, 60, 130, 'PC-1', '10.34.10.11') + rt([320, 82]) + box(30, 160, 130, 'Moodle', '10.34.1.10') +
      `<path d="M162 72 C 220 40, 250 50, 262 68" fill="none" stroke="${BAD}" stroke-width="2.6"/>` + G.bad(214, 46, 9) +
      G.t(214, 28, 'a 198.51.100.2:443', { f: FONT.m, s: 11, w: 700, c: BAD }) +
      G.w([[96, 106], [96, 158]], OK, { sw: 2.6, m: true }) + G.t(104, 136, 'a 10.34.1.10', { f: FONT.m, s: 11, w: 700, c: OK, a: 'start' }) +
      G.box(408, 60, 210, 120, ['DNS partido', 'dentro: 10.34.1.10', 'fuera: 198.51.100.2'], { s: 12, mono2: true, st: ACC }) +
      note(220, 'Muchos routers no traducen de dentro a dentro (NAT loopback o hairpin).') +
      sub(244, 'Solución habitual: el mismo nombre resuelve a la IP privada dentro y a la pública fuera.')),
  exponer: () =>
    G.svg(248, 'Un 1:1 expone todos los puertos del servidor; las redirecciones solo los que eliges',
      G.t(160, 30, 'estático 1:1 (.3)', { s: 12.5, w: 700, c: INK }) + G.t(480, 30, 'solo redirecciones', { s: 12.5, w: 700, c: INK }) +
      ([['80 http', 1], ['443 https', 1], ['22 ssh', 0], ['3306 mysql', 0]] as [string, number][]).map(([t, okk], i) =>
        cell(80, 46 + i * 34, 160, t, { h: 34, fill: okk ? SHEET : '#fbeaea', c: okk ? INK : BAD, st: okk ? LINE : BAD }) + (okk ? G.ok(260, 63 + i * 34, 9) : G.bad(260, 63 + i * 34, 9)) +
        cell(400, 46 + i * 34, 160, t, { h: 34, fill: okk ? SHEET : '#f2f2f2', c: okk ? INK : GREY }) + (okk ? G.ok(580, 63 + i * 34, 9) : G.t(592, 68 + i * 34, 'cerrado', { s: 11, c: MUTE }))).join('') +
      note(206, 'Un 1:1 deja a Internet hablar con todo el servidor, MySQL incluido.') +
      sub(230, 'Publica solo los puertos que haga falta.')),
  linux: () =>
    G.svg(240, 'NAT en Linux con nftables o iptables: MASQUERADE para salir y DNAT para redirigir un puerto',
      darkCode(20, 16, 600, [
        ['# salir: PAT con la IP de eth1 (la de fuera)', '#8e95a1'],
        ['iptables -t nat -A POSTROUTING -o eth1 -s 10.34.0.0/16 -j MASQUERADE'],
        ['# redirigir el 443 a Moodle', '#8e95a1'],
        ['iptables -t nat -A PREROUTING -i eth1 -p tcp --dport 443 \\'],
        ['         -j DNAT --to-destination 10.34.1.10:443'],
        ['sysctl -w net.ipv4.ip_forward=1', '#ffd27a'],
        ['conntrack -L        # la tabla de traducciones', '#9fe0b5'],
      ], 11) +
      sub(184, 'SNAT / MASQUERADE cambia el origen (al salir); DNAT, el destino (al entrar).') +
      sub(206, 'Lo mismo hacen OPNsense, pfSense, MikroTik y el router de tu casa.')),
  cgnat: () =>
    G.svg(250, 'CGNAT: el router de casa hace NAT a 100.64.x.x y el ISP vuelve a hacer NAT a una IP pública compartida',
      box(16, 90, 118, 'PC', '192.168.1.20') + rt([214, 112], 'router casa', 'NAT 1') + box(286, 90, 120, 'ISP', '100.64.12.7') + rt([480, 112], 'CGNAT', 'NAT 2', 110) + box(548, 90, 80, 'Internet', '') +
      G.w([[134, 112], [154, 112]], INK, { sw: 2.4 }) + G.w([[274, 112], [286, 112]], INK, { sw: 2.4 }) + G.w([[406, 112], [425, 112]], INK, { sw: 2.4 }) + G.w([[535, 112], [548, 112]], INK, { sw: 2.4 }) +
      G.t(320, 60, '100.64.0.0/10: ni privada ni pública, para el NAT del operador', { s: 12, c: SOFT }) +
      note(184, 'Dos NAT seguidos: no puedes abrir un puerto hacia tu casa.') +
      sub(208, 'Por eso, con CGNAT, para publicar algo se usa un VPS o un túnel.')),
  protocolos: () =>
    G.svg(244, 'Protocolos que se llevan mal con NAT y su solución',
      tbl(20, 16, [130, 280, 190], [['protocolo', 'el problema', 'la solución'], ['FTP activo', 'lleva su IP privada dentro del mensaje', 'modo pasivo o ALG'], ['SIP / VoIP', 'anuncia IP y puertos de audio dentro', 'ALG, STUN, un SBC'], ['IPsec (ESP)', 'no tiene puertos que traducir', 'NAT-T: va en UDP 4500'], ['juegos, P2P', 'nadie puede entrar a ti', 'UPnP, STUN']], { h: 32 }) +
      sub(196, 'NAT cambia la cabecera, no lo que va dentro.') +
      sub(218, 'Un ALG es un ayudante del router que también reescribe el mensaje.')),
  ipv6: () =>
    G.svg(240, 'Con IPv6 cada equipo tiene una dirección pública y la protección la pone un firewall, no el NAT',
      box(30, 50, 180, 'PC-1', '2001:db8:34:10::11') + box(30, 110, 180, 'PC-2', '2001:db8:34:10::12') + rt([320, 102], 'R-Borde', 'firewall') + box(430, 80, 180, 'Internet', '') +
      G.w([[210, 72], [258, 96]], OK, { sw: 2.4 }) + G.w([[210, 132], [258, 108]], OK, { sw: 2.4 }) + G.w([[382, 102], [430, 102]], OK, { sw: 2.4, m: true }) +
      note(188, 'IPv6 sobra: cada equipo, su dirección pública. Sin NAT.') +
      sub(212, 'Lo que el NAT bloqueaba por casualidad, ahora lo bloquea el firewall a propósito.')),
  diagnostico: () =>
    G.svg(270, 'Lo que mirar en show ip nat statistics: interfaces inside y outside, aciertos, fallos y el pool',
      darkCode(20, 16, 420, [
        ['Total active translations: 3', '#e6e1d6'],
        ['Outside interfaces:', '#e6e1d6'],
        ['  GigabitEthernet0/2', '#ffd27a'],
        ['Inside interfaces:', '#e6e1d6'],
        ['  GigabitEthernet0/0, GigabitEthernet0/1', '#ffd27a'],
        ['Hits: 128  Misses: 4', '#9fe0b5'],
        ['Expired translations: 37', '#e6e1d6'],
        ['[Id: 1] access-list 1 interface G0/2', '#9fc3ff'],
      ], 11) +
      G.hand(460, 70, ['¿están las', 'dos marcas?'], ACC_D, { a: 'start' }) +
      G.hand(460, 140, ['¿suben?', 'si no, la ACL'], ACC_D, { a: 'start' }) +
      G.hand(460, 196, ['¿qué regla?'], ACC_D, { a: 'start' }) +
      note(252, 'statistics, translations y debug ip nat: con eso se arregla casi todo.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Por qué NAT', 'Tipos de NAT', 'La tabla', 'Publicar servicios', 'Más allá'],
  items: [
    {
      id: 'privadas', sec: 0, t: 'Direcciones privadas', s: 'Tres bloques (RFC 1918) que cualquiera usa dentro de su red y que Internet no enruta.',
      cap: 'Las tres familias de privadas.',
      b: `<p><code>10.0.0.0/8</code>, <code>172.16.0.0/12</code> y <code>192.168.0.0/16</code> están reservadas para redes internas. Cualquiera puede usarlas sin pedir permiso, y por eso mismo hay millones de redes <code>192.168.1.0</code> en el mundo.</p>
      <p>Un router de Internet que recibiera un paquete para <code>10.34.10.11</code> no sabría a cuál mandarlo, así que los operadores <b>no las enrutan</b>. Un paquete puede salir con origen privado, pero la respuesta no vuelve nunca.</p>`,
      k: ['10/8, 172.16/12, 192.168/16.', 'Gratis y repetidas.', 'Internet no las enruta.'],
      rel: ['agotamiento', 'inside-outside'], les: 0, dg: DG.privadas,
    },
    {
      id: 'agotamiento', sec: 0, t: 'Por qué existe NAT', s: 'IPv4 tiene unos 4300 millones de direcciones. No alcanzan para todos.',
      cap: 'Muchas más cosas que direcciones.',
      b: `<p>Una dirección IPv4 tiene 32 bits: unos 4300 millones posibles, y muchas reservadas. Los registros regionales repartieron las últimas hace años; hoy una IPv4 pública se <b>alquila o se compra</b>.</p>
      <p>NAT permite que una red entera (una casa, un campus, una empresa) salga a Internet con <b>una o unas pocas</b> IP públicas. Es un parche que funciona tan bien que lleva treinta años en todas partes.</p>
      <p>La solución definitiva es <b>IPv6</b>, con direcciones de sobra.</p>`,
      k: ['2³² ≈ 4300 millones.', 'Ya no quedan.', 'NAT: muchas detrás de una.'],
      rel: ['privadas', 'ipv6', 'cgnat'], dg: DG.agotamiento,
    },
    {
      id: 'inside-outside', sec: 0, t: 'Dentro y fuera', s: 'El router traduce solo lo que cruza de una interfaz inside a una outside.',
      cap: 'Dos marcas en las interfaces.',
      b: `<p>En un Cisco cada interfaz que participa lleva <code>ip nat inside</code> (la red privada) o <code>ip nat outside</code> (hacia el ISP). Al pasar de inside a outside el router cambia el <b>origen</b>; de outside a inside, el <b>destino</b>.</p>
      <p>Si falta una de las dos marcas, el router no traduce nada y no avisa: el error más común. <code>show ip nat statistics</code> muestra qué interfaces tiene marcadas.</p>`,
      k: ['ip nat inside / outside.', 'Solo traduce al cruzar.', 'Sin marcas, nada.'],
      rel: ['cuatro-nombres', 'diagnostico'], les: 1, dg: DG['inside-outside'],
    },
    {
      id: 'cuatro-nombres', sec: 0, t: 'Inside local, inside global…', s: 'Los cuatro nombres de Cisco: de quién es la IP y desde qué lado se mira.',
      cap: 'Una conexión, cuatro direcciones.',
      b: `<p><b>Inside</b> u <b>outside</b> dice de quién es la dirección: de un equipo de dentro o de uno de fuera. <b>Local</b> o <b>global</b> dice cómo se ve: desde dentro o desde fuera.</p>
      <p>El PC es <b>inside local</b> <code>10.34.10.11</code>; para Internet es <b>inside global</b> <code>198.51.100.2</code>. La web es <b>outside global</b> y, salvo que también se traduzca el destino, <b>outside local</b> es la misma.</p>
      <p>Son las columnas de <code>show ip nat translations</code>.</p>`,
      k: ['inside/outside: de quién.', 'local/global: desde dónde.', 'Columnas de la tabla.'],
      rel: ['inside-outside', 'tabla'], les: 1, dg: DG['cuatro-nombres'],
    },
    {
      id: 'estatico', sec: 1, t: 'NAT estático (1:1)', s: 'Una IP privada siempre es la misma pública, en los dos sentidos.',
      cap: 'Una a una, para siempre.',
      b: `<p><code>ip nat inside source static 10.34.1.10 198.51.100.3</code>. Moodle sale como <code>.3</code> y todo lo que llegue a <code>.3</code>, en cualquier puerto, va a Moodle.</p>
      <p>Es el único NAT que funciona también <b>de fuera hacia dentro</b> sin que nadie lo pida, porque la traducción existe siempre, no solo cuando hay tráfico.</p>
      <p>Gasta una IP pública por servidor y lo expone entero. Para publicar solo un servicio, mejor una redirección de puerto.</p>`,
      k: ['Una privada, una pública.', 'Los dos sentidos.', 'Expone todos los puertos.'],
      rel: ['exponer', 'port-forward'], les: 1, dg: DG.estatico,
    },
    {
      id: 'dinamico', sec: 1, t: 'NAT dinámico con pool', s: 'El router presta IP de un pool a quien sale, una por equipo, mientras la use.',
      cap: 'IP prestadas.',
      b: `<p><code>ip nat pool PUBLICAS 198.51.100.4 198.51.100.6 netmask 255.255.255.248</code> y <code>ip nat inside source list 1 pool PUBLICAS</code>. Cuando un equipo de la ACL sale, recibe una IP libre del pool.</p>
      <p>Sin <b>overload</b>, cada equipo ocupa una IP entera. Con tres IP, el cuarto equipo se queda sin salir hasta que alguna traducción caduque. Hoy casi no se usa así: se añade <b>overload</b>.</p>`,
      k: ['Un pool de públicas.', 'Una por equipo.', 'Se agota.'],
      rel: ['pat', 'acl-wildcard', 'timeouts'], les: 2, dg: DG.dinamico,
    },
    {
      id: 'pat', sec: 1, t: 'PAT (overload)', s: 'Muchos equipos detrás de una IP: el puerto distingue cada conexión.',
      cap: 'Una IP, miles de conexiones.',
      b: `<p>Con <b>overload</b> el router traduce también el <b>puerto de origen</b> y apunta cada conexión en su tabla. Así cientos de equipos salen con la misma IP, y cuando vuelve una respuesta, el puerto de destino dice a quién era.</p>
      <p>Lo normal es usar la IP de la interfaz de fuera: <code>ip nat inside source list 1 interface g0/2 overload</code>. Si cambia (DHCP del ISP), el NAT la sigue.</p>
      <p>Es el NAT del 99 % de los routers: el de tu casa, el del móvil compartiendo datos, el de un campus.</p>`,
      k: ['IP y puerto.', 'Una pública para todos.', 'El NAT de siempre.'],
      net: 'Linux: iptables -t nat -A POSTROUTING -o eth1 -j MASQUERADE. MikroTik: action=masquerade.',
      rel: ['colision', 'tabla', 'linux'], les: 3, dg: DG.pat,
    },
    {
      id: 'colision', sec: 1, t: 'Puertos que coinciden', s: 'Si dos equipos usan el mismo puerto de origen, el router le da otro al segundo.',
      cap: 'El segundo cambia de puerto.',
      b: `<p>Cada equipo elige sus puertos de origen sin saber nada de los demás, así que dos PC pueden usar el <code>50000</code> a la vez. El router no puede ponerles a los dos <code>198.51.100.2:50000</code>.</p>
      <p>Intenta conservar el puerto original y, si ya está en uso, elige otro libre. Ni el PC ni el servidor lo notan: cada uno sigue viendo su puerto.</p>`,
      k: ['Puertos repetidos, normal.', 'El router cambia uno.', 'Nadie se entera.'],
      rel: ['pat', 'tabla'], les: 4, dg: DG.colision,
    },
    {
      id: 'acl-wildcard', sec: 1, t: 'La ACL del NAT', s: 'access-list 1 dice a quién traducir. Usa wildcard: la máscara al revés.',
      cap: '0 compara, 255 da igual.',
      b: `<p>La regla dinámica traduce solo el tráfico que permite la ACL: <code>access-list 1 permit 10.34.0.0 0.0.255.255</code>. La <b>wildcard</b> tiene 0 en los bits que deben coincidir y 1 en los que dan igual: es la máscara invertida.</p>
      <p>Esta ACL <b>no bloquea</b> nada: lo que no está en ella sale sin traducir, con su IP privada, y su respuesta se pierde. Olvidarse de una red (los servidores, una VLAN nueva) es un fallo típico.</p>`,
      k: ['Elige a quién.', 'Wildcard = máscara al revés.', 'No filtra.'],
      net: 'Las ACL dan para mucho más: filtrar tráfico. Las verás en el módulo 21.',
      rel: ['dinamico', 'pat'], les: 8, dg: DG['acl-wildcard'],
    },
    {
      id: 'tabla', sec: 2, t: 'La tabla de traducciones', s: 'Una fila por conexión: así el router reconoce las respuestas.',
      cap: 'show ip nat translations.',
      b: `<p>Cada vez que algo de dentro sale, el router apunta una fila: protocolo, IP y puerto de dentro, IP y puerto públicos y el otro extremo. Cuando llega una respuesta a <code>198.51.100.2:50000</code>, busca esa fila y la manda a <code>10.34.10.11:50000</code>.</p>
      <p>Los estáticos aparecen siempre, con <code>---</code> en el protocolo. <code>clear ip nat translation *</code> vacía las dinámicas (y corta las conexiones que haya).</p>`,
      k: ['Una fila por conexión.', 'Así vuelven las respuestas.', 'clear para vaciar.'],
      net: 'En Linux la tabla es conntrack: conntrack -L.',
      rel: ['cuatro-nombres', 'timeouts', 'entrante'], les: 3, dg: DG.tabla,
    },
    {
      id: 'timeouts', sec: 2, t: 'Cuánto dura una traducción', s: 'Cada fila caduca si no pasa tráfico: un minuto, cinco, o un día.',
      cap: 'Cada protocolo, su tiempo.',
      b: `<p>Una conexión TCP avisa cuando termina (FIN o RST) y el router la borra poco después. Pero ICMP y UDP no tienen conexión: el router no sabe si va a llegar algo más, así que espera. En un Cisco, por defecto: ICMP 60 s, UDP 5 min y una TCP establecida, 24 h.</p>
      <p>Valores demasiado cortos cortan conexiones paradas (un SSH sin teclear); demasiado largos llenan la tabla. Por eso existe el <b>keepalive</b> de SSH.</p>`,
      k: ['ICMP 60 s, UDP 5 min.', 'TCP: hasta que cierra.', 'Keepalive la mantiene viva.'],
      rel: ['tabla', 'dinamico'], les: 5, dg: DG.timeouts,
    },
    {
      id: 'entrante', sec: 2, t: 'Solo vuelve lo pedido', s: 'Desde fuera solo entra lo que tiene fila en la tabla. NAT no es un firewall.',
      cap: 'Respuesta sí, visita no.',
      b: `<p>Si algo llega de fuera a <code>198.51.100.2</code> y no hay ninguna fila que lo espere (ni un estático), el router no sabe a cuál de los equipos de dentro dárselo y lo descarta.</p>
      <p>Esto <b>parece</b> protección, y en parte lo es, pero es un efecto secundario: no filtra lo que sale, no protege lo que publicas, y con IPv6 desaparece. Para filtrar se usa un <b>firewall</b> (módulo 20).</p>`,
      k: ['Sin fila, no entra.', 'Efecto secundario.', 'El firewall es otra cosa.'],
      rel: ['tabla', 'port-forward', 'ipv6'], les: 6, dg: DG.entrante,
    },
    {
      id: 'port-forward', sec: 3, t: 'Redirección de puertos', s: 'Un estático con puerto: IP y puerto públicos a un servidor de dentro.',
      cap: 'Abrir un puerto.',
      b: `<p><code>ip nat inside source static tcp 10.34.1.10 443 198.51.100.2 443</code>: lo que llegue por TCP a <code>198.51.100.2:443</code> va a <code>10.34.1.10:443</code>. A la vuelta, el router cambia el origen al público.</p>
      <p>Se le llama port forwarding, abrir un puerto o <b>DNAT</b> (NAT de destino). Permite publicar varios servicios de máquinas distintas con una sola IP pública: el 443 a la web, el 25 al correo…</p>`,
      k: ['Estático con puerto.', 'DNAT: cambia el destino.', 'Una IP, varios servicios.'],
      net: 'En el router de casa: «Reenvío de puertos» o «Virtual server».',
      rel: ['puerto-distinto', 'exponer', 'hairpin'], les: 7, dg: DG['port-forward'],
    },
    {
      id: 'puerto-distinto', sec: 3, t: 'Otro puerto fuera', s: 'El puerto público y el de dentro no tienen por qué ser el mismo.',
      cap: '2222 fuera, 22 dentro.',
      b: `<p>Se puede publicar el SSH de un servidor en el <code>2222</code> público y mandarlo al <code>22</code> de dentro. También sirve para publicar dos servidores con el mismo servicio: el 22 de uno en el 2222 y el del otro en el 2223.</p>
      <p>Cambiar el puerto quita el ruido de los robots que prueban el 22, pero <b>no</b> es seguridad: un escaneo lo encuentra enseguida. Lo que protege son las claves y un firewall.</p>`,
      k: ['Puertos distintos, sin problema.', 'Menos ruido.', 'No es seguridad.'],
      rel: ['port-forward'], les: 7, dg: DG['puerto-distinto'],
    },
    {
      id: 'hairpin', sec: 3, t: 'Desde dentro, por la IP pública', s: 'Muchos routers no traducen de dentro a dentro. Se arregla con DNS partido.',
      cap: 'NAT loopback.',
      b: `<p>Desde casa, <code>https://198.51.100.2</code> llega a Moodle. Desde un PC del aula, no: el paquete va al router, que tendría que traducirlo y devolverlo hacia dentro. Eso se llama <b>hairpin</b> o NAT loopback, y muchos routers no lo hacen (o lo hacen mal).</p>
      <p>Lo habitual es el <b>DNS partido</b>: <code>moodle.umcc.cu</code> resuelve a <code>10.34.1.10</code> para los de dentro y a la IP pública para los de fuera.</p>`,
      k: ['Dentro → IP pública: falla.', 'Hairpin o NAT loopback.', 'DNS partido.'],
      rel: ['port-forward'], les: 9, dg: DG.hairpin,
    },
    {
      id: 'exponer', sec: 3, t: '1:1 o solo puertos', s: 'Un estático 1:1 publica el servidor entero. Las redirecciones, solo lo que eliges.',
      cap: 'Publica lo justo.',
      b: `<p>Con un 1:1 todo lo que llegue a la IP pública va al servidor, en <b>cualquier puerto</b>: la web, pero también el SSH, la base de datos o cualquier cosa que escuche.</p>
      <p>Si solo hay que publicar la web, se usan redirecciones de los puertos 80 y 443. El servidor sale a Internet por el PAT como los demás.</p>`,
      k: ['1:1 = todo abierto.', 'Redirige solo lo necesario.', 'Sale por el PAT.'],
      rel: ['estatico', 'port-forward'], dg: DG.exponer,
    },
    {
      id: 'linux', sec: 4, t: 'NAT en Linux', s: 'MASQUERADE y SNAT para salir, DNAT para redirigir, conntrack para la tabla.',
      cap: 'iptables / nftables.',
      b: `<p>En Linux el NAT vive en la tabla <code>nat</code> de netfilter. <b>MASQUERADE</b> (o SNAT con una IP fija) en POSTROUTING cambia el origen al salir; <b>DNAT</b> en PREROUTING cambia el destino al entrar.</p>
      <p>Hace falta activar el reenvío (<code>net.ipv4.ip_forward=1</code>). La tabla de traducciones es la de <b>conntrack</b>. Así funcionan OPNsense, pfSense, MikroTik, OpenWrt, Docker y el router de tu casa.</p>`,
      k: ['MASQUERADE / SNAT: origen.', 'DNAT: destino.', 'conntrack: la tabla.'],
      net: 'Docker usa exactamente esto para publicar puertos con -p 8080:80 (módulo 27).',
      rel: ['pat', 'port-forward'], dg: DG.linux,
    },
    {
      id: 'cgnat', sec: 4, t: 'CGNAT: NAT del operador', s: 'Cuando el ISP tampoco tiene IP para ti: dos NAT seguidos.',
      cap: 'NAT encima de NAT.',
      b: `<p>Muchos operadores no dan una IP pública a cada cliente. El router de casa recibe una del bloque <code>100.64.0.0/10</code> (reservado para esto) y el operador hace un segundo NAT hacia sus IP públicas, compartidas por muchos clientes.</p>
      <p>Para navegar no se nota. Pero <b>no puedes abrir puertos</b>: el segundo NAT no es tuyo. Para publicar algo hace falta un VPS, un túnel o IPv6.</p>`,
      k: ['100.64.0.0/10.', 'Doble NAT.', 'Sin puertos abiertos.'],
      rel: ['agotamiento', 'ipv6'], dg: DG.cgnat,
    },
    {
      id: 'protocolos', sec: 4, t: 'Lo que NAT rompe', s: 'Protocolos que llevan IP o puertos dentro del mensaje, o que no usan puertos.',
      cap: 'NAT toca la cabecera, no el mensaje.',
      b: `<p>NAT reescribe cabeceras. Si un protocolo escribe su IP <b>dentro</b> del mensaje (FTP activo, SIP de la telefonía IP), el otro lado recibe una IP privada inútil. Los routers traen <b>ALG</b>, ayudantes que reescriben también el mensaje (y a veces lo rompen).</p>
      <p>IPsec ESP no tiene puertos: se encapsula en UDP 4500 (<b>NAT-T</b>). Y las aplicaciones de igual a igual (juegos, llamadas) usan STUN o UPnP para atravesar el NAT.</p>`,
      k: ['IP dentro del mensaje.', 'ALG.', 'NAT-T, STUN.'],
      rel: ['pat', 'ipv6'], dg: DG.protocolos,
    },
    {
      id: 'ipv6', sec: 4, t: 'Y con IPv6, ¿NAT?', s: 'Con direcciones de sobra no hace falta. La protección la da un firewall.',
      cap: 'Cada equipo, su dirección.',
      b: `<p>Con IPv6 un campus recibe un /48: más direcciones que equipos tendrá nunca. Cada PC tiene una dirección <b>pública</b> y se acaba el problema de compartir, los puertos que chocan, el hairpin y los protocolos rotos.</p>
      <p>Lo que no desaparece es la necesidad de filtrar: el router lleva un <b>firewall</b> que deja salir y solo deja entrar lo que es respuesta, como hacía el NAT, pero a propósito.</p>`,
      k: ['Sin escasez, sin NAT.', 'Direcciones públicas.', 'Firewall siempre.'],
      rel: ['entrante', 'agotamiento'], dg: DG.ipv6,
    },
    {
      id: 'diagnostico', sec: 4, t: 'Diagnosticar NAT', s: 'show ip nat statistics, show ip nat translations y debug ip nat.',
      cap: 'Tres órdenes.',
      b: `<p><code>show ip nat statistics</code>: ¿están las interfaces <b>inside</b> y <b>outside</b>? ¿Suben los <b>Hits</b>? ¿Qué regla dinámica hay y cuánto pool queda?</p>
      <p><code>show ip nat translations</code>: ¿aparece la conexión del equipo que falla? Si no aparece, el router ni lo intenta (marcas o ACL).</p>
      <p><code>debug ip nat</code> muestra cada traducción en directo. En un router con mucho tráfico, con cuidado: puede ahogarlo.</p>`,
      k: ['statistics: marcas y aciertos.', 'translations: ¿está la fila?', 'debug: en directo.'],
      rel: ['inside-outside', 'tabla', 'acl-wildcard'], les: 9, dg: DG.diagnostico,
    },
  ],
};
