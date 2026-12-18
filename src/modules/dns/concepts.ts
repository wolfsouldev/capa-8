// Módulo 9 · DNS: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, MUTE, SOFT, FONT, BAD, OK, WARN, ACC, ACC_D, LAYER, LINE, SHEET } from '../../kit/diagram';

const L2 = LAYER[2],
  L7 = LAYER[7];
const pill = (x: number, y: number, t: string, c: string, w = 92, fc = '#fff') => `<rect x="${x}" y="${y - 12}" width="${w}" height="20" rx="10" fill="${c}"/>` + G.t(x + w / 2, y + 2, t, { f: FONT.m, s: 10.5, w: 700, c: fc });
// en SVG los espacios seguidos se juntan: se cambian por espacios duros para que las columnas cuadren
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, t.replace(/ /g, '\u00a0'), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
/** un mensaje como cajas: [rótulo, valor, ancho, color] */
const frame = (x: number, y: number, parts: [string, string, number, string][]) => {
  let cx = x;
  return parts
    .map(([lab, val, w, st]) => {
      const s =
        `<rect x="${cx}" y="${y}" width="${w - 4}" height="46" rx="6" fill="${SHEET}" stroke="${st}" stroke-width="1.8"/>` +
        G.t(cx + (w - 4) / 2, y + 17, lab, { s: 10, w: 700, c: st === LINE ? MUTE : st }) +
        G.t(cx + (w - 4) / 2, y + 35, val, { f: FONT.m, s: 11.5, w: 600, c: INK });
      cx += w;
      return s;
    })
    .join('');
};
/** un nodo del árbol de nombres */
const tn = (x: number, y: number, lab: string, c = ACC) => {
  const w = lab.length * 7.6 + 22;
  return `<rect x="${x - w / 2}" y="${y - 14}" width="${w}" height="28" rx="14" fill="${SHEET}" stroke="${c}" stroke-width="2"/>` + G.t(x, y + 4.5, lab, { f: FONT.m, s: 12.5, w: 700, c: INK });
};
const arrow = (x1: number, y1: number, x2: number, y2: number, c = ACC, d?: boolean) => G.w([[x1, y1], [x2, y2]], c, { sw: 2.2, m: true, d });

const DG: Record<string, () => string> = {
  agenda: () =>
    G.svg(200, 'Escribes un nombre, el servidor DNS lo traduce y la red usa la IP',
      G.title(115, 34, 'Para personas') + G.title(533, 34, 'Para máquinas') +
      G.box(20, 58, 190, 56, ['intranet.escuela.lab', 'lo que escribes'], { f: FONT.m, s: 13 }) +
      arrow(214, 86, 258, 86) +
      G.dev(330, 86, 'server', 'Servidor', 'DNS, puerto 53', ACC) +
      arrow(400, 86, 442, 86, OK) +
      G.box(446, 58, 174, 56, ['192.168.10.20', 'lo que usa la red'], { f: FONT.m, s: 13, st: OK }) +
      G.hand(320, 168, 'como los contactos del teléfono: buscas el nombre, marca el número', ACC_D, { s: 16 })),
  orden: () =>
    G.svg(214, 'Un equipo mira primero el archivo hosts, luego su caché (en Windows) y por último pregunta al servidor DNS',
      G.box(20, 50, 170, 70, ['1. Archivo hosts', '/etc/hosts'], { mono2: true, st: BAD }) +
      G.box(235, 50, 170, 70, ['2. Su caché', 'solo en Windows'], { st: WARN }) +
      G.box(450, 50, 170, 70, ['3. Servidor DNS', 'resolv.conf'], { mono2: true, st: OK }) +
      arrow(192, 88, 231, 88, MUTE) + arrow(407, 88, 446, 88, MUTE) +
      G.t(212, 76, 'no está', { s: 11, c: MUTE }) + G.t(427, 76, 'no está', { s: 11, c: MUTE }) +
      G.t(105, 146, 'si está, gana siempre', { s: 12.5, w: 700, c: BAD }) +
      G.t(320, 146, 'si no ha caducado', { s: 12.5, w: 700, c: WARN }) +
      G.t(535, 146, 'pregunta por UDP 53', { s: 12.5, w: 700, c: OK }) +
      G.hand(320, 194, 'dig y nslookup se saltan los dos primeros', ACC_D, { s: 17 })),
  mensaje: () =>
    G.svg(244, 'La pregunta y la respuesta llevan el mismo ID; la respuesta trae las flags qr, aa y ra y la sección de respuesta',
      code(20, 32, 'PC-A :41532  →  192.168.10.5 :53', { s: 12, c: SOFT }) +
      frame(20, 42, [['ID', '0x3f1c', 110, ACC], ['flags', 'rd', 90, ACC], ['pregunta', 'intranet.escuela.lab A', 260, L7], ['respuesta', 'vacía', 140, LINE]]) +
      code(20, 130, '192.168.10.5 :53  →  PC-A :41532', { s: 12, c: SOFT }) +
      frame(20, 140, [['ID', '0x3f1c', 110, ACC], ['flags', 'qr aa rd ra', 120, OK], ['pregunta', 'intranet.escuela.lab A', 230, L7], ['respuesta', '192.168.10.20', 140, OK]]) +
      G.hand(320, 226, 'el mismo ID: así sabe qué respuesta es de qué pregunta', ACC_D, { s: 16 })),
  arbol: () => {
    const lines: [number, number, number, number][] = [
      [320, 50, 170, 96], [320, 50, 330, 96], [320, 50, 490, 96],
      [170, 124, 170, 166], [330, 124, 330, 166],
      [170, 194, 110, 226], [170, 194, 230, 226],
    ];
    return G.svg(270, 'El árbol del DNS: la raíz arriba, los dominios de primer nivel debajo y cada dominio con sus nombres',
      lines.map(([a, b, c, d]) => G.w([[a, b], [c, d]], LINE, { sw: 2 })).join('') +
      tn(320, 36, '.', L7) + G.t(352, 41, 'la raíz', { s: 12, c: L7, w: 700, a: 'start' }) +
      tn(170, 110, 'cu', WARN) + tn(330, 110, 'com', WARN) + tn(490, 110, 'org', WARN) + G.t(560, 114, 'TLD', { s: 12, c: WARN, w: 700, a: 'start' }) +
      tn(170, 180, 'umcc.cu') + tn(330, 180, 'example.com') +
      tn(110, 240, 'www', OK) + tn(230, 240, 'moodle', OK) +
      code(470, 196, 'www.umcc.cu.', { s: 15, w: 700, a: 'middle' }) +
      G.hand(470, 228, ['se lee de derecha', 'a izquierda'], ACC_D, { s: 16 }));
  },
  recursiva: () =>
    G.svg(292, 'PC-A hace una pregunta recursiva a su servidor, y el servidor hace preguntas iterativas a la raíz, al TLD y al autoritativo',
      G.dev(80, 140, 'pc', 'PC-A', '192.168.10.101') +
      G.dev(270, 140, 'server', 'Resolutor', 'de la escuela', ACC) +
      G.dev(520, 50, 'server', 'Raíz', '.', L7) +
      G.dev(520, 140, 'server', 'TLD .cu', 'ns.nic.cu', WARN) +
      G.dev(520, 230, 'server', 'umcc.cu', 'ns1.umcc.cu', OK) +
      arrow(148, 132, 202, 132, ACC) + arrow(202, 150, 148, 150, OK) +
      G.t(175, 122, '1', { s: 12, w: 700, c: ACC }) + G.t(175, 170, '8', { s: 12, w: 700, c: OK }) +
      arrow(338, 128, 452, 62, L7) + arrow(338, 140, 452, 140, WARN) + arrow(338, 152, 452, 218, OK) +
      G.t(392, 84, '2 y 3', { s: 12, w: 700, c: L7 }) + G.t(395, 132, '4 y 5', { s: 12, w: 700, c: WARN }) + G.t(392, 200, '6 y 7', { s: 12, w: 700, c: OK }) +
      G.hand(160, 210, ['recursiva:', '«dame la respuesta»'], ACC_D, { s: 15 }) +
      G.hand(390, 280, 'iterativas: «¿lo sabes, o a quién pregunto?»', ACC_D, { s: 15 })),
  delegacion: () =>
    G.svg(236, 'En la zona raíz, el registro NS de cu dice qué servidor lleva .cu, y el registro A de ese servidor (glue) dice cómo llegar a él',
      G.panel(20, 26, 380, 116) + G.t(36, 50, 'En la zona raíz (.)', { f: FONT.d, s: 13, w: 700, c: INK, a: 'start' }) +
      code(36, 84, 'cu.         NS  ns.nic.cu.', { s: 12.5, w: 700 }) +
      code(36, 116, 'ns.nic.cu.  A   203.0.113.2', { s: 12.5, w: 700 }) +
      pill(406, 82, 'delegación', WARN, 82) + pill(406, 114, 'glue', L2, 82, INK) +
      G.dev(560, 98, 'server', 'TLD .cu', '203.0.113.2', ACC) +
      G.hand(320, 182, ['el glue rompe el círculo: para llegar a ns.nic.cu', 'no hay que preguntar antes a .cu'], ACC_D, { s: 15 })),
  autoridad: () =>
    G.svg(208, 'El autoritativo contesta con la flag aa y el TTL entero; el resolutor contesta sin aa y con el TTL que le queda',
      G.panel(20, 16, 290, 124) + G.panel(330, 16, 290, 124) +
      G.t(36, 40, 'Contesta ns1.umcc.cu', { f: FONT.d, s: 13, w: 700, c: INK, a: 'start' }) +
      G.t(346, 40, 'Contesta la escuela', { f: FONT.d, s: 13, w: 700, c: INK, a: 'start' }) +
      code(36, 70, 'flags: qr aa', { s: 12 }) + pill(140, 69, 'aa', OK, 32) +
      code(346, 70, 'flags: qr rd ra', { s: 12 }) +
      code(36, 98, 'www.umcc.cu. 300 A 203.0.113.80', { s: 11 }) +
      code(346, 98, 'www.umcc.cu. 240 A 203.0.113.80', { s: 11 }) +
      G.t(36, 124, 'es su zona: con autoridad', { s: 12, c: OK, w: 700, a: 'start' }) +
      G.t(346, 124, 'lo sabe de otro: sin aa', { s: 12, c: SOFT, w: 700, a: 'start' }) +
      G.hand(320, 182, '240 s: lo que le queda en la caché', ACC_D, { s: 17 })),
  tipos: () => {
    const rows: [string, string, string][] = [
      ['A', 'intranet → 192.168.10.20', 'nombre → IPv4'],
      ['AAAA', 'intranet → fd00:10::20', 'nombre → IPv6'],
      ['CNAME', 'www → intranet', 'un alias'],
      ['MX', '@ → 10 correo', 'quién recibe el correo'],
      ['NS', '@ → ns1', 'servidor DNS de la zona'],
      ['TXT', '@ → "v=spf1 mx -all"', 'texto: SPF, verificaciones'],
      ['PTR', '20 → intranet.escuela.lab', 'IP → nombre (zona inversa)'],
    ];
    const C: Record<string, string> = { A: ACC, AAAA: ACC, CNAME: L2, MX: OK, NS: WARN, TXT: MUTE, PTR: L7 };
    return G.svg(270, 'Los tipos de registro: A, AAAA, CNAME, MX, NS, TXT y PTR, con un ejemplo de la escuela',
      rows.map(([t, ex, d], i) => {
        const y = 32 + i * 34;
        return pill(20, y, t, C[t], 70, t === 'CNAME' ? INK : '#fff') + code(108, y + 4, ex, { s: 12.5, w: 600 }) + G.t(340, y + 4, d, { s: 12.5, c: SOFT, a: 'start' });
      }).join(''));
  },
  zona: () =>
    G.svg(286, 'Un archivo de zona: el SOA con el número de serie y el TTL negativo, y los registros de la zona',
      G.panel(20, 14, 410, 258) +
      [
        ['$ORIGIN escuela.lab.', ACC_D],
        ['$TTL 3600', ACC_D],
        ['@  IN SOA ns1 admin (', INK],
        ['        2026121401 ; serie', OK],
        ['        7200 3600 1209600', MUTE],
        ['        300 )      ; TTL negativo', INK],
        ['@         IN NS    ns1', INK],
        ['@         IN MX    10 correo', INK],
        ['intranet  IN A     192.168.10.20', INK],
        ['www       IN CNAME intranet', INK],
      ].map(([l, c], i) => code(34, 40 + i * 24, l, { s: 12, c, w: 600 })).join('') +
      G.hand(536, 118, ['sube con', 'cada cambio'], OK, { s: 15 }) + G.w([[478, 112], [242, 112]], OK, { sw: 1.6, m: true, d: '4 4' }) +
      G.hand(536, 186, ['@ es la zona', 'misma'], ACC_D, { s: 15 }) +
      G.hand(536, 244, ['sin punto final:', '+ .escuela.lab'], ACC_D, { s: 15 })),
  ptr: () =>
    G.svg(214, 'La IP se escribe al revés con in-addr.arpa al final, y el registro PTR de ese nombre da el nombre del equipo',
      G.box(20, 40, 170, 50, ['192.168.10.20', 'la IP'], { f: FONT.m, s: 13 }) +
      arrow(194, 65, 228, 65) + G.t(211, 30, 'al revés', { s: 11, c: MUTE }) +
      G.box(232, 40, 270, 50, ['20.10.168.192.in-addr.arpa', 'el nombre que se pregunta'], { f: FONT.m, s: 12.5, st: L7 }) +
      arrow(367, 92, 367, 120, OK) +
      G.box(232, 124, 270, 50, ['intranet.escuela.lab', 'la respuesta: PTR'], { f: FONT.m, s: 13, st: OK }) +
      G.t(568, 58, ['zona', '10.168.192', '.in-addr.arpa'], { f: FONT.m, s: 11, c: MUTE }) +
      G.hand(110, 160, ['lo general,', 'a la derecha'], ACC_D, { s: 15 })),
  search: () =>
    G.svg(190, 'El dominio de búsqueda completa los nombres cortos; el nombre completo termina en un punto, la raíz',
      G.box(20, 46, 130, 48, ['intranet', 'lo que escribes'], { f: FONT.m, s: 13 }) +
      G.t(170, 77, '+', { f: FONT.d, s: 22, w: 700, c: MUTE }) +
      G.box(190, 46, 190, 48, ['search escuela.lab', 'resolv.conf'], { f: FONT.m, s: 13, st: WARN }) +
      G.t(400, 77, '=', { f: FONT.d, s: 22, w: 700, c: MUTE }) +
      G.box(420, 46, 200, 48, ['intranet.escuela.lab.', 'nombre completo'], { f: FONT.m, s: 13, st: OK }) +
      G.hand(320, 150, 'el punto del final es la raíz: el nombre completo (FQDN)', ACC_D, { s: 16 })),
  ttl: () =>
    G.svg(232, 'A las 08:00 hay que preguntar fuera; durante los 300 s de TTL contesta la caché; al caducar, otra vez fuera',
      `<rect x="60" y="110" width="460" height="18" rx="4" fill="#dff1e7" stroke="${OK}" stroke-width="1.5"/>` +
      G.t(290, 123, 'TTL 300 s: en la caché', { s: 11.5, w: 700, c: OK }) +
      G.w([[40, 119], [610, 119]], LINE, { sw: 1.5 }) +
      [[60, '08:00'], [150, '08:01'], [520, '08:05'], [585, '08:06']].map(([x, t]) => `<circle cx="${x}" cy="119" r="5" fill="${INK}"/>` + G.t(x as number, 148, t as string, { f: FONT.m, s: 11, c: MUTE })).join('') +
      G.t(60, 70, ['raíz, .cu, umcc.cu', '130 ms'], { s: 12, w: 700, c: ACC, a: 'start' }) +
      G.t(150, 178, ['de la caché', '1 ms'], { s: 12, w: 700, c: OK }) +
      G.t(520, 80, 'caduca', { s: 12, w: 700, c: BAD }) +
      G.t(620, 178, ['otra vez fuera', '(solo a umcc.cu)'], { s: 12, w: 700, c: ACC, a: 'end' })),
  negativa: () =>
    G.svg(196, 'Un nombre que no existe da NXDOMAIN con el SOA de la zona, y el resolutor guarda ese «no existe» lo que dice el TTL negativo',
      G.box(20, 40, 200, 50, ['intarnet.escuela.lab', 'mal escrito'], { f: FONT.m, s: 12.5 }) +
      arrow(224, 65, 262, 65, WARN) +
      pill(266, 64, 'NXDOMAIN', WARN, 100, INK) +
      G.t(316, 96, '+ SOA: TTL negativo 300', { f: FONT.m, s: 11, c: MUTE }) +
      arrow(370, 65, 408, 65, WARN) +
      G.box(412, 40, 208, 50, ['caché: «no existe»', 'durante 5 minutos'], { st: WARN }) +
      G.hand(320, 160, 'si creas ese nombre ahora, tardará hasta 5 min en verse', ACC_D, { s: 16 })),
  windows: () =>
    G.svg(222, 'Windows guarda las respuestas en la caché de su cliente DNS; ipconfig /displaydns la enseña y /flushdns la vacía',
      G.dev(86, 84, 'pc', 'PC-B', 'Windows', ACC) +
      G.panel(170, 30, 320, 110) + G.t(186, 54, 'Caché del cliente DNS', { f: FONT.d, s: 13, w: 700, c: INK, a: 'start' }) +
      code(186, 86, 'intranet.escuela.lab → .20', { s: 11.5, w: 600 }) + code(474, 86, '3412 s', { s: 11.5, c: MUTE, a: 'end' }) +
      code(186, 114, 'www.umcc.cu → 203.0.113.80', { s: 11.5, w: 600 }) + code(474, 114, '287 s', { s: 11.5, c: MUTE, a: 'end' }) +
      pill(510, 64, '/displaydns', ACC, 110) + pill(510, 104, '/flushdns', BAD, 110) +
      G.hand(320, 186, 'aunque cambies el servidor, usa lo que guardó', ACC_D, { s: 17 })),
  errores: () => {
    const rows: [string, string, string, string][] = [
      ['NXDOMAIN', 'el nombre no existe', 'mira: cómo está escrito', WARN],
      ['SERVFAIL', 'el servidor no pudo', 'mira: ¿sale a Internet?', BAD],
      ['REFUSED', 'no te quiere contestar', 'mira: la recursión, los permisos', BAD],
      ['timeout', 'no contesta nadie', 'mira: la IP del DNS, el servicio', MUTE],
    ];
    return G.svg(226, 'Los cuatro fallos del DNS: NXDOMAIN, SERVFAIL, REFUSED y tiempo agotado, con dónde mirar en cada uno',
      rows.map(([t, d, m, c], i) => {
        const y = 36 + i * 50;
        return pill(20, y, t, c, 104, c === WARN ? INK : '#fff') + G.t(142, y + 4, d, { s: 13.5, w: 700, c: INK, a: 'start' }) + G.t(330, y + 4, m, { s: 12.5, c: SOFT, a: 'start' });
      }).join(''));
  },
  dig: () => {
    const rows: [string, string, string][] = [
      [';; opcode: QUERY, status: NOERROR', 'todo bien', OK],
      [';; flags: qr rd ra; ANSWER: 1', 'sin aa: lo averiguó', ACC_D],
      ['www.umcc.cu.  287  IN  A  203.0.113.80', 'TTL que le queda', ACC_D],
      [';; Query time: 1 msec', 'rápido: de la caché', OK],
      [';; SERVER: 192.168.10.5#53', 'quién contestó', ACC_D],
    ];
    return G.svg(226, 'La salida de dig: el estado, las flags, la respuesta con su TTL, el tiempo y el servidor que contestó',
      `<rect x="20" y="14" width="400" height="196" rx="10" fill="#1f2430"/>` +
      rows.map(([l, n, c], i) => {
        const y = 48 + i * 36;
        return code(34, y, l, { s: 11.5, c: '#e8e2d4', w: 500 }) + G.t(434, y, n, { f: FONT.h, s: 16, w: 600, c, a: 'start' });
      }).join(''));
  },
  falso: () =>
    G.svg(232, 'Una línea en el archivo hosts manda www.umcc.cu a un servidor falso, aunque el DNS diga la IP buena',
      G.dev(86, 110, 'pc', 'PC-B', 'hosts trucado', BAD) +
      G.dev(552, 54, 'server', 'Falsa', '203.0.113.66', BAD) +
      G.dev(552, 166, 'server', 'umcc.cu', '203.0.113.80', OK) +
      arrow(154, 100, 484, 58, BAD) + arrow(154, 120, 484, 162, OK, true) +
      G.t(320, 66, 'hosts: www.umcc.cu → .66', { f: FONT.m, s: 11.5, w: 700, c: BAD }) +
      G.t(320, 166, 'el DNS diría la buena', { s: 12, w: 700, c: OK }) +
      G.hand(320, 218, 'nslookup y ping no coinciden: mira el archivo hosts', ACC_D, { s: 16 })),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Qué hace el DNS', 'La jerarquía', 'Registros y zonas', 'Cachés y TTL', 'Diagnóstico'],
  items: [
    {
      id: 'para-que', sec: 0, t: 'Nombres para personas, IP para máquinas', s: 'El DNS traduce nombres como intranet.escuela.lab en IP como 192.168.10.20.',
      cap: 'Del nombre que escribes a la IP que usa la red.',
      b: `<p>Los equipos se comunican con <b>direcciones IP</b> (módulos 5 a 7). Pero nadie recuerda <code>203.0.113.80</code>: recordamos <code>www.umcc.cu</code>. El <b>DNS</b> (Domain Name System) es el sistema que traduce los nombres en IP.</p>
      <p>Funciona como la agenda del teléfono: tú eliges «Mamá» y el teléfono marca el número. Si mañana tu madre cambia de número, solo hay que cambiar la agenda; tú sigues buscando «Mamá». Con el DNS igual: si una web cambia de servidor, se cambia su registro y los usuarios siguen escribiendo el mismo nombre.</p>
      <p>Cada equipo tiene apuntado a qué <b>servidor DNS</b> preguntar (normalmente se lo da el DHCP, opción 6). La pregunta viaja por <b>UDP al puerto 53</b>.</p>`,
      k: ['Nombre → IP.', 'Un servidor DNS contesta, en el puerto 53.', 'Si cambia la IP, el nombre sigue igual.'],
      net: 'Sin DNS, la red «no va» para el usuario aunque por IP funcione todo. Por eso «por IP va y por nombre no» es la pista número uno de un problema de DNS.',
      rel: ['orden', 'mensaje'], les: 0, dg: DG.agenda,
    },
    {
      id: 'orden', sec: 0, t: 'Dónde mira primero un equipo', s: 'Primero el archivo hosts, luego su caché (en Windows) y por último el servidor DNS.',
      cap: 'El orden del resolutor del sistema.',
      b: `<p>Cuando un programa (el navegador, <code>ping</code>) necesita una IP, se la pide al <b>resolutor</b> del sistema, que mira en este orden:</p>
      <ol><li>El archivo <b>hosts</b>: <code>/etc/hosts</code> en Linux, <code>C:\\Windows\\System32\\drivers\\etc\\hosts</code> en Windows. Si el nombre está, se usa esa IP y no se pregunta a nadie.</li><li>Su <b>caché</b>: Windows guarda las respuestas recientes. (Linux, normalmente, no.)</li><li>El <b>servidor DNS</b> de su configuración: en Linux, las líneas <code>nameserver</code> de <code>/etc/resolv.conf</code>; en Windows, los servidores DNS del adaptador.</li></ol>
      <p>Las herramientas de diagnóstico (<code>dig</code>, <code>nslookup</code>, <code>host</code>) se saltan los pasos 1 y 2: preguntan directamente al servidor. Por eso a veces dicen una cosa y <code>ping</code> otra.</p>`,
      k: ['hosts primero, y gana siempre.', 'Windows tiene caché propia.', 'dig y nslookup van directos al servidor.'],
      err: 'Pensar que dig dice lo mismo que verá el navegador. Si hay una línea en hosts o algo en la caché de Windows, no.',
      rel: ['windows', 'falso'], les: 1, dg: DG.orden,
    },
    {
      id: 'mensaje', sec: 0, t: 'Una pregunta, una respuesta', s: 'Un mensaje con un ID, unas flags, la pregunta (nombre y tipo) y las secciones de respuesta y autoridad.',
      cap: 'La pregunta y su respuesta, campo a campo.',
      b: `<p>Un mensaje DNS es pequeño y va en un solo paquete UDP. Lleva:</p>
      <ul><li>Un <b>ID</b>: un número que la respuesta repite, para saber de qué pregunta es.</li><li>Las <b>flags</b>: <code>qr</code> (es una respuesta), <code>rd</code> (el cliente pide recursión: «dame la respuesta final»), <code>ra</code> (el servidor la ofrece) y <code>aa</code> (la respuesta es <b>autoritativa</b>: viene del dueño de la zona).</li><li>La <b>pregunta</b>: el nombre y el <b>tipo</b> de registro que se quiere (A, MX…).</li><li>Las secciones de <b>respuesta</b>, <b>autoridad</b> (los NS de la zona, o el SOA si no existe) y <b>adicional</b> (IP de esos servidores).</li><li>El <b>código de respuesta</b>: <code>NOERROR</code>, <code>NXDOMAIN</code>, <code>SERVFAIL</code>, <code>REFUSED</code>.</li></ul>
      <p>El cliente sale de un puerto alto al azar y va al <b>53</b> del servidor. Si la respuesta es muy grande, o para copiar zonas entre servidores, se usa TCP 53.</p>`,
      k: ['ID: une pregunta y respuesta.', 'rd, ra, aa: las flags importantes.', 'UDP 53, y TCP si es grande.'],
      rel: ['para-que', 'autoridad'], les: 0, dg: DG.mensaje,
    },
    {
      id: 'jerarquia', sec: 1, t: 'El árbol de nombres', s: 'Arriba la raíz, debajo los dominios de primer nivel (.cu, .com) y debajo cada dominio.',
      cap: 'Un nombre se lee de derecha a izquierda.',
      b: `<p>No hay un servidor con todos los nombres del mundo: sería imposible de mantener. El DNS es un <b>árbol</b> repartido:</p>
      <ul><li>La <b>raíz</b>, que se escribe <code>.</code>: la atienden 13 nombres de servidores (de <code>a.root-servers.net</code> a <code>m.root-servers.net</code>), copiados en cientos de máquinas por todo el mundo.</li><li>Los dominios de primer nivel o <b>TLD</b>: de país (<code>.cu</code>, <code>.es</code>, <code>.mx</code>) o genéricos (<code>.com</code>, <code>.org</code>).</li><li>Los <b>dominios</b> de cada organización: <code>umcc.cu</code>. Y dentro, sus nombres: <code>www.umcc.cu</code>, <code>moodle.umcc.cu</code>.</li></ul>
      <p>Un nombre se lee de derecha a izquierda: <code>www.umcc.cu.</code> es «en la raíz, dentro de cu, dentro de umcc, el equipo www». Cada parte entre puntos es una <b>etiqueta</b>.</p>`,
      k: ['Raíz, TLD, dominio, nombre.', 'Se lee de derecha a izquierda.', 'Nadie lo sabe todo.'],
      net: '.lab, que usa la escuela, no es un TLD real: vale dentro de su red, pero nadie de fuera puede resolverlo. Para redes internas se reserva .internal (o .home.arpa en casa).',
      rel: ['recursiva', 'delegacion'], les: 2, dg: DG.arbol,
    },
    {
      id: 'recursiva', sec: 1, t: 'Recursiva e iterativa', s: 'El equipo pide «dame la respuesta» (recursiva); su servidor va preguntando de arriba abajo (iterativas).',
      cap: 'Ocho mensajes para un nombre que nadie tenía en caché.',
      b: `<p>Hay dos formas de preguntar:</p>
      <ul><li><b>Recursiva</b> (flag <code>rd</code>): «no me des pistas, dame la respuesta final». Es la que hace un equipo a su servidor DNS.</li><li><b>Iterativa</b>: «si lo sabes, dímelo; si no, dime a quién pregunto». Es la que hace el servidor a los demás.</li></ul>
      <p>El servidor que hace el trabajo se llama <b>resolutor recursivo</b>. Para <code>www.umcc.cu</code>, sin nada en caché:</p>
      <ol><li>Pregunta a un servidor <b>raíz</b> (los trae apuntados de serie, los <i>root hints</i>): «no sé, pero <code>.cu</code> lo lleva <code>ns.nic.cu</code>».</li><li>Pregunta a <code>ns.nic.cu</code>: «no sé, pero <code>umcc.cu</code> lo lleva <code>ns1.umcc.cu</code>».</li><li>Pregunta a <code>ns1.umcc.cu</code>: «<code>203.0.113.80</code>», con autoridad.</li></ol>
      <p>Y le devuelve la respuesta al equipo. Todo en unas decenas de milisegundos.</p>`,
      k: ['Equipo → resolutor: recursiva.', 'Resolutor → los demás: iterativas.', 'De la raíz hacia abajo.'],
      net: 'Muchos resolutores no preguntan ellos mismos, sino que reenvían todo a otro (forwarders): el del proveedor, o uno público. Con dig +trace ves el camino completo, como si lo hicieras tú.',
      rel: ['jerarquia', 'delegacion', 'ttl'], les: 2, dg: DG.recursiva,
    },
    {
      id: 'delegacion', sec: 1, t: 'Delegación, NS y glue', s: 'Cada zona delega una parte en otro servidor con registros NS, y añade su IP (glue) para poder llegar.',
      cap: 'Así le dice la raíz a todo el mundo quién lleva .cu.',
      b: `<p><b>Delegar</b> es decir «de esta parte del árbol se encarga otro». Se hace con registros <b>NS</b> (name server) en la zona de arriba: la raíz tiene <code>cu. NS ns.nic.cu.</code>; la zona <code>cu</code> tiene <code>umcc.cu. NS ns1.umcc.cu.</code></p>
      <p>Hay un problema: para preguntar a <code>ns1.umcc.cu</code> necesitas su IP, y para saber su IP… tendrías que preguntar a <code>umcc.cu</code>. Para romper el círculo, la zona de arriba incluye también el <b>A</b> del servidor delegado: es el <b>glue</b> (pegamento), y viaja en la sección adicional de la respuesta.</p>
      <p>Una respuesta así, sin la IP pedida pero con los NS y su glue, es una <b>referencia</b>: «pregunta a aquel».</p>`,
      k: ['NS: quién lleva una zona.', 'Glue: la IP de ese servidor.', 'Referencia: «pregunta a aquel».'],
      err: 'Cambiar los servidores DNS de un dominio y olvidarse de cambiar la delegación en la zona de arriba (en el registrador). Las preguntas seguirán yendo a los viejos.',
      rel: ['recursiva', 'zona'], les: 2, dg: DG.delegacion,
    },
    {
      id: 'autoridad', sec: 1, t: 'Con autoridad o de oídas: la flag aa', s: 'El dueño de la zona contesta con aa; un resolutor contesta sin aa, con lo que averiguó o tiene en caché.',
      cap: 'La misma respuesta, de dos servidores distintos.',
      b: `<p>Un servidor es <b>autoritativo</b> para una zona cuando es su dueño: tiene el archivo de la zona y sus respuestas son «la verdad» (flag <code>aa</code>). El de la escuela lo es para <code>escuela.lab</code>; <code>ns1.umcc.cu</code>, para <code>umcc.cu</code>.</p>
      <p>Cuando el de la escuela contesta <code>www.umcc.cu</code>, no es el dueño: lo ha averiguado preguntando, o lo tiene en caché. Su respuesta va <b>sin aa</b> y con el TTL que le queda. <code>nslookup</code> lo avisa: «Respuesta no autoritativa».</p>
      <p>Un mismo servidor puede ser las dos cosas: autoritativo para sus zonas y resolutor para los equipos de su red. Es lo que hace el de la escuela.</p>`,
      k: ['aa: lo dice el dueño de la zona.', 'Sin aa: lo averiguó o lo tenía guardado.', 'Uno puede hacer las dos cosas.'],
      rel: ['mensaje', 'ttl'], les: 2, dg: DG.autoridad,
    },
    {
      id: 'registros', sec: 2, t: 'Los tipos de registro', s: 'A y AAAA dan direcciones; CNAME, MX, NS y PTR apuntan a nombres; TXT guarda texto.',
      cap: 'Los registros de la escuela, uno de cada.',
      b: `<ul><li><b>A</b>: nombre → IPv4. El más usado.</li><li><b>AAAA</b>: nombre → IPv6.</li><li><b>CNAME</b>: un <b>alias</b>. <code>www</code> es otro nombre de <code>intranet</code>: el resolutor sigue el alias y busca la IP del nombre de verdad. Un nombre con CNAME no puede tener más registros.</li><li><b>MX</b>: quién recibe el correo del dominio, con una <b>prioridad</b> (el número más bajo se prueba primero).</li><li><b>NS</b>: los servidores DNS de la zona.</li><li><b>TXT</b>: texto. Se usa para SPF (qué servidores pueden mandar correo del dominio) y para demostrar que un dominio es tuyo.</li><li><b>PTR</b>: IP → nombre, en la zona inversa.</li><li><b>SOA</b>: los datos de la zona (uno por zona).</li></ul>
      <p>MX, CNAME, NS y PTR apuntan siempre a un <b>nombre</b>, nunca a una IP.</p>`,
      k: ['A y AAAA: direcciones.', 'CNAME, MX, NS, PTR: nombres.', 'Un CNAME va solo.'],
      err: 'Poner un MX apuntando a una IP, o un CNAME en el nombre de la zona (@). Los dos están prohibidos por el estándar.',
      rel: ['zona', 'ptr'], les: 5, dg: DG.tipos,
    },
    {
      id: 'zona', sec: 2, t: 'La zona y su SOA', s: 'Una zona es la parte del árbol que lleva un servidor. Empieza con un SOA, cuyo número de serie sube con cada cambio.',
      cap: 'El archivo de la zona escuela.lab, como lo guarda BIND.',
      b: `<p>Una <b>zona</b> es el trozo del árbol del que se encarga un servidor: <code>escuela.lab</code> con todos sus nombres. En BIND se guarda en un archivo de texto, el <b>archivo de zona</b>.</p>
      <p>La primera línea es el <b>SOA</b> (start of authority):</p>
      <ul><li>El servidor principal y el correo del responsable (<code>admin.escuela.lab</code> es <code>admin@escuela.lab</code>).</li><li>El <b>número de serie</b>. Por costumbre, la fecha y un contador: <code>2026121401</code>. Hay que subirlo con cada cambio: los servidores secundarios comparan la serie para saber si deben copiar la zona.</li><li>Tiempos para los secundarios (refresh, retry, expire) y el <b>TTL negativo</b>: cuánto se recuerda un «no existe».</li></ul>
      <p>En el archivo, <code>@</code> es la zona misma, y un nombre <b>sin punto final</b> se completa con la zona: <code>intranet</code> es <code>intranet.escuela.lab.</code> Con <code>named-checkzone</code> se comprueba que no tiene errores antes de recargarla.</p>`,
      k: ['Una zona, un SOA.', 'La serie sube con cada cambio.', '@ y los nombres relativos.'],
      err: 'Olvidarse del punto final: escribir correo.escuela.lab sin punto en un archivo de zona da correo.escuela.lab.escuela.lab.',
      rel: ['registros', 'negativa'], les: 5, dg: DG.zona,
    },
    {
      id: 'ptr', sec: 2, t: 'Al revés: de la IP al nombre', s: 'Los registros PTR, en la zona in-addr.arpa, dicen el nombre de una IP.',
      cap: 'La pregunta inversa de 192.168.10.20.',
      b: `<p>La resolución <b>inversa</b> parte de una IP y da su nombre. Se usa en los registros de los servidores («¿quién es 192.168.10.101?»), en <code>traceroute</code> y en el correo (muchos servidores rechazan mensajes de IP sin nombre).</p>
      <p>Se apoya en el mismo árbol, con un truco: la IP se escribe <b>al revés</b> y se cuelga de <code>in-addr.arpa</code>. Así, la red <code>192.168.10.0/24</code> es la zona <code>10.168.192.in-addr.arpa</code>, y el PTR de la <code>.20</code> se llama <code>20.10.168.192.in-addr.arpa</code>. Se da la vuelta porque en un nombre lo más general va a la derecha, y en una IP, a la izquierda.</p>
      <p>Con <code>dig -x 192.168.10.20</code> o <code>nslookup 192.168.10.20</code> se pregunta sin escribir todo eso.</p>`,
      k: ['PTR: IP → nombre.', 'IP al revés + .in-addr.arpa.', 'Va en su propia zona.'],
      err: 'Dar de alta el A de un equipo y no su PTR. Son dos zonas distintas, y la inversa se olvida a menudo.',
      net: 'Las zonas inversas de las IP públicas no las llevas tú, sino quien te da las IP (tu proveedor): hay que pedirle que ponga el PTR.',
      rel: ['registros', 'zona'], les: 7, dg: DG.ptr,
    },
    {
      id: 'search', sec: 2, t: 'Nombres cortos y nombre completo', s: 'El dominio de búsqueda completa los nombres cortos; el nombre completo (FQDN) termina en punto.',
      cap: 'De intranet a intranet.escuela.lab.',
      b: `<p>El nombre completo de un equipo, desde la raíz, es su <b>FQDN</b> (fully qualified domain name): <code>intranet.escuela.lab.</code> El punto del final es la raíz; casi nunca se escribe, pero está.</p>
      <p>Dentro de la escuela es cómodo escribir solo <code>intranet</code>. Para eso está el <b>dominio de búsqueda</b>: la línea <code>search escuela.lab</code> de <code>resolv.conf</code> (en Windows, el «sufijo DNS»). El resolutor prueba <code>intranet.escuela.lab</code> y, si no existe, <code>intranet</code> a secas.</p>
      <p>El DHCP suele repartirlo (opción 15). <code>dig</code> no lo usa salvo que le pongas <code>+search</code>: por eso <code>dig intranet</code> da NXDOMAIN y <code>ping intranet</code> funciona.</p>`,
      k: ['FQDN: el nombre entero, con punto.', 'search completa los nombres cortos.', 'dig no lo usa sin +search.'],
      rel: ['orden', 'jerarquia'], les: 1, dg: DG.search,
    },
    {
      id: 'ttl', sec: 3, t: 'La caché y el TTL', s: 'Cada respuesta dice cuánto se puede guardar (TTL). Mientras dure, se contesta desde la caché.',
      cap: 'Cinco minutos de una entrada en caché.',
      b: `<p>Preguntar a la raíz, al TLD y al autoritativo cada vez sería lento y cargaría a todo Internet. Por eso cada registro lleva un <b>TTL</b> (time to live), en segundos: cuánto se puede guardar su respuesta.</p>
      <p>El resolutor guarda en su <b>caché</b> cada respuesta, y también las <b>referencias</b> (quién lleva <code>.cu</code>, quién lleva <code>umcc.cu</code>). Mientras no caduquen:</p>
      <ul><li>La misma pregunta se contesta al momento, con el TTL que <b>le queda</b>.</li><li>Otro nombre del mismo dominio (<code>moodle.umcc.cu</code>) se pregunta directamente a <code>ns1.umcc.cu</code>, sin pasar por la raíz.</li></ul>
      <p>El TTL es un equilibrio: largo (un día) da menos tráfico; corto (5 minutos) hace que los cambios se noten antes. Antes de mudar un servidor, se baja el TTL; después, se vuelve a subir.</p>`,
      k: ['TTL: segundos que se guarda.', 'Desde la caché, el TTL baja.', 'Las referencias también se guardan.'],
      err: 'Cambiar la IP de una web con un TTL de un día y esperar que todo el mundo lo vea al momento. Las cachés tardarán hasta un día en preguntar otra vez.',
      rel: ['negativa', 'windows', 'recursiva'], les: 3, dg: DG.ttl,
    },
    {
      id: 'negativa', sec: 3, t: 'El «no existe» también se guarda', s: 'Un NXDOMAIN llega con el SOA de la zona, y se guarda tanto como diga su TTL negativo.',
      cap: 'La caché recuerda también lo que no existe.',
      b: `<p>Si un nombre no existe, el autoritativo contesta <b>NXDOMAIN</b> y añade el <b>SOA</b> de la zona en la sección de autoridad. El último número del SOA es el <b>TTL negativo</b>: cuánto puede guardar el resolutor ese «no existe».</p>
      <p>Igual con <b>NODATA</b>: el nombre existe, pero no tiene registros de ese tipo (preguntas un MX a un nombre que solo tiene A). Es <code>NOERROR</code> con la respuesta vacía.</p>
      <p>Consecuencia práctica: si alguien preguntó por <code>biblioteca.escuela.lab</code> antes de que lo crearas, los que tengan guardado el «no existe» no verán el nombre nuevo hasta que caduque.</p>`,
      k: ['NXDOMAIN: no existe el nombre.', 'NODATA: existe, pero no ese tipo.', 'El SOA dice cuánto guardarlo.'],
      rel: ['ttl', 'zona', 'errores'], les: 8, dg: DG.negativa,
    },
    {
      id: 'windows', sec: 3, t: 'La caché de Windows', s: 'Windows guarda cada respuesta en su caché. ipconfig /displaydns la enseña e ipconfig /flushdns la vacía.',
      cap: 'Lo que guarda el cliente DNS de Windows.',
      b: `<p>Windows tiene un servicio, <b>Cliente DNS</b>, que guarda las respuestas que recibe el equipo durante su TTL. También guarda los «no existe» (como mucho 15 minutos) y carga ahí las líneas del archivo hosts.</p>
      <ul><li><code>ipconfig /displaydns</code>: enseña lo que hay, con el «período de vida» que le queda a cada entrada.</li><li><code>ipconfig /flushdns</code>: la vacía. Es lo primero que se hace tras cambiar un registro y que un Windows «siga yendo al sitio viejo».</li></ul>
      <p>Ojo: <code>nslookup</code> no usa esta caché, va directo al servidor. Puede darte la IP nueva mientras el navegador sigue con la vieja.</p>`,
      k: ['Windows guarda lo que pregunta.', '/displaydns: verla.', '/flushdns: vaciarla.'],
      net: 'Los navegadores tienen además su propia caché DNS. En Linux, si usa systemd-resolved, la orden es resolvectl flush-caches.',
      rel: ['ttl', 'orden'], les: 6, dg: DG.windows,
    },
    {
      id: 'errores', sec: 4, t: 'Cuatro fallos, cuatro pistas', s: 'NXDOMAIN, SERVFAIL, REFUSED y tiempo agotado: cada uno apunta a un sitio distinto.',
      cap: 'Qué mirar según el mensaje.',
      b: `<ul><li><b>NXDOMAIN</b>: el dueño de la zona dice que el nombre <b>no existe</b>. Casi siempre está mal escrito, o falta el registro.</li><li><b>SERVFAIL</b>: el servidor lo intentó y <b>no pudo</b>: no llega a Internet, el autoritativo de esa zona no contesta, o la zona tiene un error.</li><li><b>REFUSED</b>: el servidor <b>no quiere</b> contestarte: no te hace recursión (no eres de su red) o no lleva esa zona.</li><li><b>Tiempo agotado</b>: no contesta nadie. La IP del servidor DNS está mal, el servicio está parado (en ese caso suele llegar «connection refused») o un cortafuegos tapa el puerto 53.</li></ul>
      <p>Y una prueba rápida antes de todo: si <code>ping</code> a una IP funciona y por nombre no, el problema es del DNS.</p>`,
      k: ['NXDOMAIN: ¿está bien escrito?', 'SERVFAIL: ¿sale a Internet?', 'Timeout: ¿la IP del DNS?'],
      rel: ['dig', 'negativa'], les: 8, dg: DG.errores,
    },
    {
      id: 'dig', sec: 4, t: 'dig y nslookup', s: 'dig enseña la respuesta entera; nslookup existe en Windows y Linux y es más corto.',
      cap: 'Cómo leer la salida de dig.',
      b: `<p><code>dig</code> es la herramienta de quien administra DNS. Lo más útil:</p>
      <ul><li><code>dig nombre</code> y <code>dig nombre MX</code> (o AAAA, NS, TXT…).</li><li><code>dig +short nombre</code>: solo la respuesta.</li><li><code>dig @servidor nombre</code>: pregunta a un servidor concreto (por ejemplo, al autoritativo, para saltarte las cachés).</li><li><code>dig -x IP</code>: resolución inversa.</li><li><code>dig +trace nombre</code>: hace él las preguntas iterativas desde la raíz.</li></ul>
      <p>En la salida, mira el <code>status</code>, las <code>flags</code> (¿hay <code>aa</code>?), el TTL de cada registro, el <code>Query time</code> (1 ms suele ser caché) y el <code>SERVER</code> que contestó.</p>
      <p><code>nslookup nombre</code> da lo mismo, más corto, y es lo que hay en Windows. Con <code>-type=MX</code> pregunta otros tipos. <code>host nombre</code> es la versión más breve.</p>`,
      k: ['status, flags, TTL, SERVER.', '@servidor para saltar cachés.', '+trace: el camino entero.'],
      rel: ['errores', 'recursiva'], les: 4, dg: DG.dig,
    },
    {
      id: 'falso', sec: 4, t: 'Respuestas falsas', s: 'Quien cambia tu archivo hosts o tu servidor DNS decide a dónde vas, aunque escribas el nombre correcto.',
      cap: 'El nombre bueno, la IP mala.',
      b: `<p>El DNS se diseñó cuando Internet era pequeña y todos se fiaban. Si alguien consigue que tu equipo reciba una IP falsa para <code>www.umcc.cu</code>, el navegador irá allí aunque el nombre esté bien escrito: una página idéntica que pide la contraseña.</p>
      <ul><li>Un <b>archivo hosts</b> trucado (lo hacen algunos programas maliciosos).</li><li>Un <b>servidor DNS</b> cambiado: en la configuración del equipo, o un DHCP pirata (módulo 8) que reparte su propio DNS.</li><li>Respuestas falsificadas por el camino (<i>spoofing</i>, envenenamiento de caché).</li></ul>
      <p>Defensas: <b>HTTPS</b> (el certificado de la web falsa no valdrá), <b>DNSSEC</b> (las zonas firman sus registros y el resolutor lo comprueba) y DNS cifrado (<b>DoH</b>, <b>DoT</b>) entre el equipo y su resolutor.</p>`,
      k: ['hosts y el DNS deciden a dónde vas.', 'HTTPS avisa si la web no es la buena.', 'DNSSEC firma, DoH cifra.'],
      err: 'Fiarse de que «el nombre está bien escrito». Si nslookup y ping dan IP distintas, mira el archivo hosts.',
      rel: ['orden', 'errores'], les: 1, dg: DG.falso,
    },
  ],
};
