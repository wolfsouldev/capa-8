// Módulo 20: Firewall y reglas. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN } from '../../kit/diagram';

const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string; h?: number; s?: number } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${o.h ?? 30}" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` + G.t(x + w / 2, y + (o.h ?? 30) / 2 + 4.5, nb(t), { f: FONT.m, s: o.s ?? 11.5, w: 700, c: o.c ?? INK });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 11) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c || '#e6e1d6' })).join('');
const tbl = (x: number, y: number, ws: number[], rows: string[][], o: { hi?: number[]; bad?: number[]; good?: number[]; h?: number; s?: number } = {}) =>
  rows
    .map((r, i) =>
      r
        .map((t, j) => {
          const x0 = x + ws.slice(0, j).reduce((a, b) => a + b, 0);
          const head = i === 0;
          const hi = o.hi?.includes(i);
          const bad = o.bad?.includes(i);
          const good = o.good?.includes(i);
          return cell(x0, y + i * (o.h ?? 28), ws[j], t, { h: o.h ?? 28, s: o.s, fill: head ? DARK : hi ? ACC_T : bad ? '#fbeaea' : good ? '#e7f4ea' : SHEET, st: hi ? ACC : bad ? BAD : good ? OK : LINE, c: head ? '#fff' : hi ? ACC_D : bad ? BAD : good ? OK : INK });
        })
        .join(''),
    )
    .join('');
const note = (y: number, t: string, c = INK) => G.t(320, y, t, { s: 12.5, w: 700, c });
const sub = (y: number, t: string) => G.t(320, y, t, { s: 12, c: SOFT });
const box = (x: number, y: number, w: number, t: string, s?: string, st = LINE) => G.box(x, y, w, s ? 44 : 34, s ? [t, s] : t, { s: 12, mono2: true, st });
const dark = (x: number, y: number, w: number, t: string, s = '', h = 44) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${DARK}"/>` + G.t(x + w / 2, y + (s ? h / 2 - 2 : h / 2 + 5), t, { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) + (s ? G.t(x + w / 2, y + h / 2 + 13, nb(s), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '');
const lanes = (xs: [number, string][], y0: number, y1: number) => xs.map(([x, t]) => G.t(x, y0, t, { s: 12.5, w: 700, c: INK }) + `<path d="M${x} ${y0 + 10}V${y1}" stroke="${LINE}" stroke-width="2" stroke-dasharray="4 4" fill="none"/>`).join('');
const arrow = (x1: number, y1: number, x2: number, y2: number, c = ACC, t = '', o: { d?: string; dy?: number } = {}) => G.w([[x1, y1], [x2, y2]], c, { sw: 2.2, m: true, d: o.d }) + (t ? G.t((x1 + x2) / 2, (y1 + y2) / 2 - (o.dy ?? 7), nb(t), { f: FONT.m, s: 11, w: 700, c }) : '');
const zone = (x: number, y: number, w: number, h: number, t: string, c: string, s = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${SHEET}" stroke="${c}" stroke-width="2" stroke-dasharray="6 5"/>` + G.t(x + w / 2, y + (s ? h / 2 - 2 : h / 2 + 5), t, { s: 13, w: 700, c }) + (s ? G.t(x + w / 2, y + h / 2 + 14, nb(s), { f: FONT.m, s: 10, c: SOFT }) : '');
const pill = (x: number, y: number, t: string, c: string, w = 92) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="12" fill="${c}"/>` + G.t(x + w / 2, y + 16.5, nb(t), { f: FONT.m, s: 11, w: 700, c: '#fff' });

const DG: Record<string, () => string> = {
  firewall: () =>
    G.svg(280, 'Un firewall en el centro con cuatro zonas: Internet, la LAN, la DMZ y los invitados; todo lo que pasa de una a otra lo atraviesa',
      dark(255, 88, 130, 'firewall', 'OPNsense', 84) +
      zone(20, 20, 170, 60, 'Internet', BAD, 'no te fías') + zone(450, 20, 170, 60, 'LAN', OK, 'los tuyos') + zone(450, 120, 170, 60, 'DMZ', WARN, 'servidores públicos') + zone(20, 120, 170, 60, 'Invitados', ACC, 'de visita') +
      arrow(190, 50, 253, 100, BAD) + arrow(448, 50, 387, 100, OK) + arrow(448, 150, 387, 150, WARN) + arrow(190, 150, 253, 150, ACC) +
      note(222, 'Entre zonas, todo pasa por él. Dentro de una zona, no lo ve.') +
      sub(246, 'Decide con reglas: qué puede ir de dónde a dónde, por qué puerto.') +
      sub(268, 'Lo que ninguna regla permite, se bloquea.')),
  productos: () =>
    G.svg(262, 'Firewalls conocidos: OPNsense y pfSense con pf, iptables y nftables en Linux, el de Windows, los grupos de seguridad de la nube y los equipos comerciales',
      tbl(20, 14, [190, 230, 180], [['qué', 'dónde', 'por debajo'], ['OPNsense, pfSense', 'un PC o equipo dedicado', 'pf (FreeBSD)'], ['nftables, iptables, ufw', 'cualquier Linux', 'netfilter'], ['Firewall de Windows', 'cada PC Windows', 'WFP'], ['grupos de seguridad', 'AWS, Azure, Google', 'la nube'], ['Fortinet, Palo Alto…', 'empresas grandes', 'propio']], { h: 30, hi: [1] }) +
      sub(212, 'Las ideas son las mismas en todos: reglas, orden, estados, zonas.') +
      sub(236, 'Lo que cambia es dónde se escriben y cómo se llaman las cosas.')),
  campos: () =>
    G.svg(252, 'Lo que mira un firewall de un paquete: IP de origen y de destino, el protocolo, y los puertos si es TCP o UDP',
      tbl(20, 22, [120, 130, 90, 120, 140], [['origen', 'destino', 'proto', 'p. origen', 'p. destino'], ['10.34.10.57', '93.184.215.14', 'TCP', '51234', '443']], { h: 34 }) +
      `<rect x="16" y="54" width="608" height="42" rx="6" fill="none" stroke="${ACC}" stroke-width="2.5"/>` +
      G.hand(30, 132, ['casi nunca se filtra', 'por el puerto de origen'], SOFT, { a: 'start' }) + G.hand(488, 132, ['este sí: dice', 'qué servicio es'], ACC_D, { a: 'start' }) +
      note(196, 'Capa 3 y 4: IP, protocolo y puertos. No lee el contenido.') +
      sub(220, 'Los «de nueva generación» (NGFW) además miran qué aplicación es, o descifran.') +
      sub(242, 'El puerto de origen lo elige el cliente al azar: no sirve para decidir.')),
  'por-interfaz': () =>
    G.svg(272, 'Cada interfaz tiene su lista de reglas y mira lo que entra por ella: lo que manda un invitado a notas lo deciden las reglas de INVITADOS',
      sub(28, 'Las reglas de una interfaz miran lo que ENTRA por ella.') +
      `<rect x="250" y="50" width="140" height="160" rx="10" fill="${DARK}"/>` + G.t(320, 76, 'firewall', { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) +
      pill(196, 98, 'WAN', BAD, 80) + pill(364, 98, 'DMZ', WARN, 80) + pill(184, 150, 'INVITADOS', ACC, 104) + pill(364, 150, 'LAN', OK, 80) +
      `<path d="M290 162H362" stroke="#fff" stroke-width="2" stroke-dasharray="4 4" fill="none"/>` +
      box(20, 145, 96, 'móvil') + arrow(118, 162, 182, 162, ACC) + arrow(446, 162, 516, 162, OK) + box(518, 145, 102, 'notas') +
      G.hand(320, 246, ['entra por INVITADOS: deciden sus reglas'], ACC_D)),
  orden: () =>
    G.svg(272, 'Las reglas se leen de arriba abajo y gana la primera que coincide: el paquete del invitado a la LAN coincide con la regla 1 y la 2 ni se mira',
      tbl(20, 14, [40, 110, 200, 250], [['#', 'acción', 'de → a', ''], ['1', '✓ pasar', 'INVITADOS → cualquiera', '← coincide: decide esta'], ['2', '✕ bloquear', 'INVITADOS → LAN', 'ni se mira'], ['', '✕ bloquear', 'todo lo demás', 'por defecto']], { hi: [1], h: 32 }) +
      code(30, 172, 'paquete: 10.34.50.77 → 10.34.10.30:5432', { s: 12.5, w: 700 }) +
      note(214, 'Lo concreto arriba, lo general abajo.') +
      sub(238, 'Intercambia 1 y 2: ahora lo de la LAN coincide primero con el bloqueo.') +
      sub(260, 'Cada regla nueva va al final: casi siempre hay que subirla.')),
  defecto: () =>
    G.svg(250, 'Dos maneras de pensar: lista blanca (todo cerrado salvo lo que se abre) y lista negra (todo abierto salvo lo que se cierra)',
      `<rect x="20" y="16" width="290" height="150" rx="12" fill="#e7f4ea" stroke="${OK}" stroke-width="2"/><rect x="330" y="16" width="290" height="150" rx="12" fill="#fbeaea" stroke="${BAD}" stroke-width="2"/>` +
      G.t(165, 42, 'lista blanca', { s: 14, w: 700, c: OK }) + G.t(475, 42, 'lista negra', { s: 14, w: 700, c: BAD }) +
      code(40, 72, '✓ 443 a Moodle', { c: OK }) + code(40, 94, '✓ 25 al correo', { c: OK }) + code(40, 130, '✕ todo lo demás', { c: INK, w: 700 }) +
      code(350, 72, '✕ 22', { c: BAD }) + code(350, 94, '✕ 3389', { c: BAD }) + code(350, 130, '✓ todo lo demás', { c: INK, w: 700 }) +
      note(198, 'Un firewall bien puesto es lista blanca: lo que no se permite, se bloquea.') +
      sub(222, 'Con lista negra, lo que se te olvida queda abierto. Y siempre se olvida algo.')),
  acciones: () =>
    G.svg(272, 'Pasar, bloquear y rechazar: con bloquear el cliente espera hasta rendirse; con rechazar, el firewall contesta que no al momento',
      lanes([[130, 'PC'], [330, 'firewall'], [530, 'servidor']], 22, 232) +
      arrow(132, 56, 528, 56, OK, 'pass: sigue su camino') +
      arrow(132, 110, 328, 110, BAD) + G.bad(330, 110, 8) + G.t(345, 114, 'block: lo tira', { s: 11.5, w: 700, c: BAD, a: 'start' }) + G.t(140, 140, '… espera 10, 20 s: timeout', { f: FONT.m, s: 11, c: SOFT, a: 'start' }) +
      arrow(132, 176, 326, 176, WARN) + arrow(328, 196, 134, 196, WARN) + G.t(345, 190, 'reject: contesta «no»', { s: 11.5, w: 700, c: WARN, a: 'start' }) + G.t(140, 220, 'RST o ICMP: falla al momento', { f: FONT.m, s: 11, c: SOFT, a: 'start' }) +
      note(258, 'Hacia Internet, bloquear. Hacia dentro, rechazar evita esperas.')),
  regla: () =>
    G.svg(240, 'Las partes de una regla de OPNsense: acción, interfaz, protocolo, origen, destino, puerto de destino, registrar y descripción',
      tbl(20, 18, [62, 66, 56, 112, 126, 74, 40, 64], [['acción', 'interfaz', 'proto', 'origen', 'destino', 'puerto', 'log', 'desc'], ['pass', 'WAN', 'TCP', 'cualquiera', '10.34.100.10', '443', 'sí', 'Moodle']], { h: 32, s: 10.5 }) +
      sub(110, 'Origen y destino: una IP, una red, «LAN net», «Este firewall» o un alias.') +
      sub(134, 'Puerto: solo con TCP o UDP. Uno, un rango (8000-8080) o un alias.') +
      sub(158, 'La casilla «no» (!) le da la vuelta: «no redes_privadas».') +
      note(194, 'Y siempre una descripción: dentro de un año nadie sabrá por qué está ahí.') +
      sub(218, 'Registrar: guarda una línea por cada paquete que decide esta regla.')),
  alias: () =>
    G.svg(262, 'Un alias es un nombre para varias redes o puertos: redes_privadas son las tres de la RFC 1918; con «no» delante, todo menos ellas',
      box(20, 20, 220, 'redes_privadas', 'alias de redes', ACC) +
      code(40, 92, '10.0.0.0/8') + code(40, 114, '172.16.0.0/12') + code(40, 136, '192.168.0.0/16') +
      tbl(280, 22, [90, 240], [['acción', 'INVITADOS → destino'], ['✓ pasar', '! redes_privadas']], { h: 34, good: [1] }) +
      G.hand(290, 120, ['«todo menos lo privado»', '= solo Internet'], ACC_D, { a: 'start' }) +
      note(202, 'Cambias el alias, y cambian todas las reglas que lo usan.') +
      sub(226, 'Tipos: equipos (IP sueltas), redes y puertos (puertos_web = 80, 443).') +
      sub(250, 'Hay alias que se actualizan solos: listas de países o de IP maliciosas.')),
  aplicar: () =>
    G.svg(240, 'En OPNsense, lo que editas se guarda aparte y no funciona hasta pulsar Aplicar; entonces pasa a ser lo que usa el firewall',
      box(20, 30, 200, 'lo que editas', 'reglas nuevas, sin aplicar', WARN) + box(420, 30, 200, 'lo que funciona', 'lo que usa el firewall', OK) +
      arrow(222, 52, 418, 52, ACC, 'Aplicar cambios') +
      note(132, 'Puedes preparar diez cambios y aplicarlos todos a la vez.') +
      sub(156, 'Y hasta entonces, si te equivocas, «Deshacer» no ha roto nada.') +
      sub(180, 'Error típico: «he puesto la regla y no funciona»… sin aplicar.') +
      sub(204, 'En la consola: configctl filter reload.')),
  estado: () =>
    G.svg(296, 'Con estado: el PC pide una web, el firewall apunta la conexión y la respuesta, que entra por la WAN, pasa sin mirar reglas',
      lanes([[100, 'PC (LAN)'], [320, 'firewall'], [540, 'web']], 22, 226) +
      arrow(102, 58, 538, 58, ACC, 'SYN, puerto 443') + G.t(330, 82, '✓ regla «LAN a todo»', { s: 11, w: 700, c: OK, a: 'start' }) +
      arrow(538, 120, 102, 120, OK, 'SYN-ACK: entra por la WAN') + G.t(330, 144, '✓ estado: es la respuesta', { s: 11, w: 700, c: OK, a: 'start' }) +
      tbl(150, 164, [340], [['tabla de estados'], ['tcp 10.34.10.57:51234 → 93.184.215.14:443']], { h: 26 }) +
      note(252, 'La WAN no necesita ninguna regla para las respuestas.') +
      sub(276, 'Lo que llega de fuera sin que nadie lo pidiera no tiene estado: lo deciden las reglas.')),
  'estado-vive': () => {
    const X = (m: number) => 70 + m * 11;
    return G.svg(250, 'Una sesión SSH abierta sigue viva aunque se quite la regla que la permitió; solo se corta al matar su estado',
      `<path d="M${X(0)} 70H${X(45)}" stroke="${BAD}" stroke-width="6" stroke-linecap="round"/>` +
      `<path d="M${X(45)} 70H${X(46)}" stroke="${BAD}" stroke-width="6"/>` +
      G.t(X(0), 52, 'la sesión del intruso', { s: 12, w: 700, c: BAD, a: 'start' }) +
      `<path d="M${X(20)} 40v60" stroke="${INK}" stroke-width="2" stroke-dasharray="4 3"/>` + G.t(X(20), 120, 'quitas la regla', { s: 11.5, w: 700, c: INK }) +
      `<path d="M${X(45)} 40v60" stroke="${OK}" stroke-width="2.5"/>` + G.t(X(45), 120, 'matas el estado', { s: 11.5, w: 700, c: OK }) +
      G.t(X(32), 92, 'sigue dentro', { s: 11.5, w: 700, c: BAD }) +
      note(170, 'Las reglas deciden quién EMPIEZA. Lo que ya está abierto pasa por su estado.') +
      sub(194, 'Para echarlo: Diagnóstico → Estados, o pfctl -k IP.') +
      sub(218, 'Vaciar toda la tabla corta todas las conexiones: también las buenas.'));
  },
  'sin-estado': () =>
    G.svg(262, 'Sin estado, cada paquete se mira solo y hace falta una regla para la vuelta, que deja la puerta abierta; con estado, basta una',
      G.t(160, 28, 'sin estado (ACL simple)', { s: 13, w: 700, c: WARN }) + G.t(480, 28, 'con estado', { s: 13, w: 700, c: OK }) +
      tbl(20, 42, [280], [['reglas'], ['LAN → Internet, puerto 443'], ['Internet:443 → LAN, cualquier puerto']], { h: 30, bad: [2] }) +
      tbl(340, 42, [280], [['reglas'], ['LAN → Internet, puerto 443']], { h: 30, good: [1] }) +
      note(178, 'Sin estado, la regla de vuelta deja entrar a cualquiera que use el puerto 443 de origen.') +
      sub(202, 'El origen lo elige quien manda: un atacante puede poner 443.') +
      sub(226, 'Las ACL de los routers (módulo 21) suelen ser sin estado.')),
  zonas: () =>
    G.svg(262, 'Zonas según cuánto te fías: gestión, LAN, DMZ, invitados e Internet; lo de menos confianza no inicia conexiones hacia lo de más',
      ([['gestión', 'consolas', OK, 0], ['LAN', 'los PC', OK, 1], ['DMZ', 'lo público', WARN, 2], ['invitados', 'de visita', ACC, 3], ['Internet', 'cualquiera', BAD, 4]] as [string, string, string, number][])
        .map(([t, s, c, i]) => box(20 + i * 122, 30 + i * 14, 112, t, s, c)).join('') +
      G.w([[40, 150], [600, 150]], SOFT, { sw: 2, m: true }) + G.t(320, 172, 'menos confianza →', { s: 12, w: 700, c: SOFT }) +
      note(212, 'Separar en zonas es lo que hace útil al firewall.') +
      sub(236, 'Si todo está en la misma red, los equipos hablan directo y él no ve nada.')),
  dmz: () =>
    G.svg(282, 'La DMZ: desde Internet solo se llega a lo publicado en la DMZ, y desde la DMZ a la LAN solo lo imprescindible',
      zone(20, 30, 150, 70, 'Internet', BAD) + zone(245, 30, 150, 70, 'DMZ', WARN, 'Moodle, correo') + zone(470, 30, 150, 70, 'LAN', OK, 'PC, notas') +
      arrow(172, 55, 243, 55, OK, '443, 25') + arrow(397, 55, 468, 55, OK, '5432') +
      arrow(243, 85, 172, 85, OK) +
      `<path d="M400 90 L466 90" stroke="${BAD}" stroke-width="2.2" stroke-dasharray="5 4"/>` + G.bad(433, 90, 8) +
      G.hand(395, 128, ['de la DMZ a la LAN:', 'solo Moodle a notas'], ACC_D, { a: 'start' }) +
      note(200, 'Si alguien rompe Moodle, se queda en la DMZ.') +
      sub(224, 'Y la LAN puede ir a la DMZ, pero no al revés.') +
      sub(248, 'DMZ viene de «zona desmilitarizada»: la franja entre dos fronteras.')),
  'nat-regla': () =>
    G.svg(268, 'Redirección de puertos: el paquete llega a la IP pública, el NAT cambia el destino por la IP de Moodle, y después se miran las reglas',
      box(20, 30, 160, 'llega', '→ 198.51.100.2:443', INK) + arrow(182, 52, 228, 52) + box(230, 30, 170, '1. NAT', '→ 10.34.100.10:443', WARN) + arrow(402, 52, 448, 52) + box(450, 30, 170, '2. reglas de WAN', 'destino 10.34.100.10', ACC) +
      tbl(60, 104, [260, 120], [['regla en WAN, destino…', '¿coincide?'], ['198.51.100.2 (WAN address)', 'no'], ['10.34.100.10', 'sí']], { h: 28, bad: [1], good: [2] }) +
      note(222, 'Redirigir no es permitir: hace falta la regla, y a la IP de dentro.') +
      sub(246, 'OPNsense ofrece crearla a la vez («Filter rule association»).')),
  invitados: () =>
    G.svg(262, 'Las reglas típicas de una Wi-Fi de invitados: DNS al firewall, nada más al firewall, y todo menos las redes privadas',
      tbl(20, 16, [40, 100, 230, 230], [['#', 'acción', 'destino', 'para'], ['1', '✓ pasar', 'INVITADOS address :53', 'el DNS'], ['2', '✕ bloquear', 'Este firewall', 'ni consola ni nada'], ['3', '✓ pasar', '! redes_privadas', 'Internet, y nada del campus']], { h: 32 }) +
      note(172, 'El orden importa: sin la 1, el DNS cae en la 2.') +
      sub(196, 'Sin la 2, la 3 deja llegar a 198.51.100.2: la IP pública es del firewall.') +
      sub(220, 'Y muchos le añaden un límite de velocidad y aislar a los clientes entre sí.')),
  salida: () =>
    G.svg(262, 'Filtrar lo que sale: bloquear el puerto 25 desde los PC, obligar a usar el DNS interno y cortar lo que no hace falta',
      tbl(20, 16, [300, 300], [['regla de salida', 'por qué'], ['✕ LAN → cualquiera :25', 'un PC infectado no manda spam'], ['✕ LAN → cualquiera :53', 'todos usan el DNS del campus'], ['✕ servidores → Internet', 'salvo actualizaciones'], ['✓ LAN → cualquiera', 'lo demás, como siempre']], { h: 30 }) +
      note(194, 'Lo que sale también se filtra: así se ve y se frena lo que no debería.') +
      sub(218, 'Mucho malware llama a casa: si los servidores no salen, no puede.')),
  antibloqueo: () =>
    G.svg(242, 'La regla anti-bloqueo: antes de todas las demás, deja entrar desde la LAN a la consola del firewall para que no te quedes fuera',
      tbl(20, 18, [40, 360, 200], [['#', 'regla', ''], ['0', 'anti-bloqueo: LAN → firewall 22, 80, 443', 'del sistema, va primero'], ['1', '✕ LAN → firewall 443', 'nunca llega a decidir']], { h: 32, hi: [1], bad: [2] }) +
      note(146, 'Para cerrar la consola: primero tu regla, luego quitar la anti-bloqueo.') +
      sub(170, 'Al revés, te encierras fuera y toca ir con un teclado al firewall.') +
      sub(194, 'Usa «Este firewall» como destino: la consola escucha en todas sus IP.')),
  registro: () =>
    G.svg(252, 'El registro del firewall: una línea por cada paquete que se tira o que decide una regla con «registrar»',
      darkCode(20, 16, 600, [['10:04:12 block WAN 45.155.205.9 > 198.51.100.2:22   Default deny', '#ffb4a8'], ['10:04:12 block WAN 45.155.205.9 > 198.51.100.2:3389 Default deny', '#ffb4a8'], ['10:05:40 pass  WAN 190.6.80.15  > 10.34.100.10:443  Moodle', '#9fe0b5']], 11) +
      note(130, 'Lo bloqueado se registra; lo que pasa, solo si se pide.') +
      sub(154, 'Registrarlo todo llena el disco y nadie lo lee: elige qué.') +
      sub(178, 'En la WAN verás escaneos a cada rato: es normal. Lo raro es lo de dentro.') +
      sub(202, 'Se puede mandar por syslog a otro servidor (módulo 19).')),
  escaneo: () =>
    G.svg(242, 'Lo que ve un escaneo: abierto si contesta el servicio, cerrado si alguien dice que no, y filtrado si nadie contesta',
      tbl(20, 16, [120, 220, 260], [['nmap dice', 'qué pasó', 'por qué'], ['open', 'contesta el servicio', 'una regla lo deja y hay algo'], ['closed', 'contesta «no» (RST)', 'rechazo, o nada escuchando'], ['filtered', 'silencio', 'un firewall lo tiró']], { h: 32, good: [1], hi: [2], bad: [3] }) +
      note(170, 'Hacia Internet, lo ideal: todo filtrado salvo lo publicado.') +
      sub(194, 'nmap 198.51.100.2 desde fuera es lo primero que hace cualquiera.') +
      sub(218, 'Escanéate tú antes, desde fuera, para ver lo mismo que ellos.')),
  'wan-privadas': () =>
    G.svg(240, 'En la WAN se tiran los paquetes con origen privado o imposible: en Internet nadie tiene una 10.x, así que es falso',
      box(20, 40, 170, 'de Internet', 'origen: 10.34.10.57', BAD) + arrow(192, 62, 268, 62, BAD) + dark(270, 40, 130, 'WAN') + G.bad(420, 62, 10) +
      G.t(440, 66, 'tirado antes de mirar reglas', { s: 12, w: 700, c: OK, a: 'start' }) +
      note(132, 'Es una IP falsificada que espera colarse por una regla «LAN net».') +
      sub(156, '«Bloquear redes privadas» y «Bloquear bogons» vienen marcadas en la WAN.') +
      sub(180, 'Bogons: direcciones que no pueden existir en Internet (0.x, 127.x…).') +
      sub(204, 'Quítalas solo si la WAN está en una red privada (detrás de otro router).')),
  minimo: () =>
    G.svg(262, 'Repaso de un buen conjunto de reglas: lista blanca, lo justo, descripciones, registro de lo importante y revisar de vez en cuando',
      ([['Lista blanca: lo no permitido, bloqueado', true], ['Cada regla, lo justo: origen, destino y puerto concretos', true], ['Una descripción en cada regla', true], ['Nada de «any → any» «provisional»', false], ['La consola, solo desde gestión', true], ['Revisar las reglas cada pocos meses', true]] as [string, boolean][])
        .map(([t, g], i) => (g ? G.ok(42, 28 + i * 30, 9) : G.bad(42, 28 + i * 30, 9)) + G.t(62, 32 + i * 30, t, { s: 13, w: 700, c: g ? INK : BAD, a: 'start' })).join('') +
      note(222, 'Mínimo privilegio: cada uno llega a lo que necesita, y a nada más.') +
      sub(246, 'Lo «provisional» es lo que acaba en las noticias.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['El firewall', 'Reglas', 'Estados', 'Zonas y NAT', 'En la práctica'],
  items: [
    {
      id: 'firewall', sec: 0, t: 'Qué es un firewall', s: 'Un equipo entre zonas de la red que decide qué tráfico pasa.',
      cap: 'El portero.',
      b: `<p>Un <b>firewall</b> se pone entre partes de la red que no se fían igual entre sí: Internet, los PC, los servidores públicos, los invitados. Todo lo que va de una a otra lo atraviesa, y él decide, con una lista de <b>reglas</b>, si pasa.</p>
      <p>Lo que va de un equipo a otro <b>de la misma zona</b> no pasa por él: va directo por el switch. Por eso un firewall sirve tanto como bien separadas estén las zonas.</p>`,
      k: ['Entre zonas.', 'Decide con reglas.', 'Dentro de una zona, no ve nada.'],
      rel: ['zonas', 'por-interfaz'], les: 0, dg: DG.firewall,
    },
    {
      id: 'productos', sec: 0, t: 'OPNsense, pfSense y compañía', s: 'Muchos nombres, las mismas ideas.',
      cap: 'Los que vas a encontrar.',
      b: `<p><b>OPNsense</b> y <b>pfSense</b> son firewalls libres basados en FreeBSD y su filtro <b>pf</b>; se instalan en un PC con varias tarjetas de red y se manejan desde una web. Son muy comunes en universidades y empresas pequeñas y medianas.</p>
      <p>En Linux está <b>nftables</b> (antes iptables, y ufw por encima); en cada Windows, su propio firewall; en la nube, los <b>grupos de seguridad</b>. Las empresas grandes usan equipos comerciales. Cambian los menús, no las ideas.</p>`,
      k: ['OPNsense, pfSense: pf.', 'Linux: nftables.', 'Las ideas no cambian.'],
      rel: ['firewall'], dg: DG.productos,
    },
    {
      id: 'campos', sec: 0, t: 'Qué mira', s: 'IP de origen y destino, protocolo y puerto de destino.',
      cap: 'Capas 3 y 4.',
      b: `<p>Un firewall clásico mira la cabecera del paquete: <b>IP de origen</b>, <b>IP de destino</b>, <b>protocolo</b> (TCP, UDP, ICMP) y, en TCP y UDP, el <b>puerto de destino</b>, que dice a qué servicio va (443 es https, 22 es SSH). El puerto de origen lo elige el cliente al azar y no sirve para decidir.</p>
      <p>No lee el contenido. Los de «nueva generación» (NGFW) además reconocen aplicaciones, o incluso descifran el tráfico: pero eso es otra liga.</p>`,
      k: ['Origen, destino.', 'Protocolo.', 'Puerto de destino.'],
      rel: ['regla'], dg: DG.campos,
    },
    {
      id: 'por-interfaz', sec: 1, t: 'Reglas por interfaz', s: 'Cada interfaz tiene su lista, y mira lo que entra por ella.',
      cap: 'Una pestaña por pata.',
      b: `<p>En OPNsense, cada interfaz (WAN, LAN, DMZ…) tiene <b>su propia lista</b> de reglas, y esas reglas miran el tráfico que <b>entra</b> al firewall por esa interfaz. Lo que manda un invitado lo deciden las reglas de INVITADOS, vaya adonde vaya.</p>
      <p>La salida, por defecto, se permite. Así que la pregunta es siempre: ¿por dónde <b>entra</b> este paquete?</p>`,
      k: ['Una lista por interfaz.', 'Mira lo que entra.', '¿Por dónde entra?'],
      rel: ['orden', 'firewall'], les: 1, dg: DG['por-interfaz'],
    },
    {
      id: 'orden', sec: 1, t: 'La primera que coincide', s: 'De arriba abajo. Las de debajo ni se miran.',
      cap: 'El orden importa.',
      b: `<p>Las reglas se comprueban <b>en orden</b>, de arriba abajo, y la <b>primera</b> que coincide con el paquete decide. Las de debajo no se miran.</p>
      <p>Por eso las excepciones (lo concreto) van arriba y lo general abajo. Una regla de bloqueo debajo de «dejar pasar todo» no hace nada. Y como las reglas nuevas se añaden al final, casi siempre hay que subirlas.</p>`,
      k: ['De arriba abajo.', 'Gana la primera.', 'Lo concreto, arriba.'],
      net: 'iptables funciona igual (primera que coincide). pf a secas al revés (la última), pero OPNsense marca todas como «quick».',
      rel: ['por-interfaz', 'defecto'], les: 2, dg: DG.orden,
    },
    {
      id: 'defecto', sec: 1, t: 'Bloqueo por defecto', s: 'Lo que ninguna regla permite, se bloquea.',
      cap: 'Lista blanca.',
      b: `<p>Al final de todas las listas hay una regla invisible: <b>bloquear todo lo demás</b>. Así, el firewall es una <b>lista blanca</b>: solo pasa lo que alguna regla deja pasar explícitamente.</p>
      <p>Lo contrario (dejar todo y bloquear lo malo, lista negra) parece más cómodo, pero lo que se te olvida queda abierto. Y siempre se olvida algo.</p>`,
      k: ['Al final: bloquear todo.', 'Lista blanca.', 'Lo olvidado, cerrado.'],
      rel: ['orden', 'minimo'], les: 0, dg: DG.defecto,
    },
    {
      id: 'acciones', sec: 1, t: 'Pasar, bloquear o rechazar', s: 'Bloquear calla; rechazar contesta «no».',
      cap: 'Tres acciones.',
      b: `<p><b>Pass</b> deja pasar (y abre un estado). <b>Block</b> tira el paquete sin decir nada: el programa espera hasta rendirse (timeout). <b>Reject</b> lo tira y contesta «no»: un RST en TCP o un ICMP «inalcanzable» en UDP, y el programa falla al momento.</p>
      <p>Hacia Internet se bloquea: al atacante, ni una pista, y escanear se le hace lento. Hacia dentro se suele rechazar: los programas de tus usuarios no se quedan colgados.</p>`,
      k: ['block: silencio.', 'reject: «no» al momento.', 'Fuera block, dentro reject.'],
      rel: ['escaneo'], les: 5, dg: DG.acciones,
    },
    {
      id: 'regla', sec: 1, t: 'Las partes de una regla', s: 'Acción, interfaz, protocolo, origen, destino, puerto.',
      cap: 'Anatomía.',
      b: `<p>Una regla dice: en esta <b>interfaz</b>, a lo que sea de este <b>protocolo</b>, venga de este <b>origen</b> y vaya a este <b>destino</b> y <b>puerto</b>, hazle esto (<b>acción</b>). Además: si se <b>registra</b> y una <b>descripción</b>.</p>
      <p>Origen y destino pueden ser una IP, una red, «LAN net» (toda la red de esa interfaz), «LAN address» (la IP del firewall en ella), «Este firewall» (todas sus IP) o un alias. Con la casilla <b>no</b>, todo menos eso.</p>`,
      k: ['Origen, destino, puerto.', '«LAN net», «Este firewall».', 'Siempre una descripción.'],
      rel: ['alias', 'campos'], les: 1, dg: DG.regla,
    },
    {
      id: 'alias', sec: 1, t: 'Alias', s: 'Un nombre para un grupo de IP, redes o puertos.',
      cap: 'redes_privadas, puertos_web.',
      b: `<p>Un <b>alias</b> es un nombre para varias cosas: <code>admins</code> = los PC de informática, <code>puertos_web</code> = 80 y 443, <code>redes_privadas</code> = 10.0.0.0/8, 172.16.0.0/12 y 192.168.0.0/16. Las reglas se leen mejor, y cambiando el alias cambian todas las que lo usan.</p>
      <p>Con <b>no</b> delante, un alias de redes dice «todo menos esto»: «no redes_privadas» es Internet. Es la forma de decir «solo Internet» a los invitados o a la DMZ.</p>`,
      k: ['Un nombre, varias cosas.', '«no redes_privadas» = Internet.', 'Cambias uno, cambian todas.'],
      rel: ['invitados', 'regla'], les: 3, dg: DG.alias,
    },
    {
      id: 'aplicar', sec: 1, t: 'Aplicar los cambios', s: 'Lo que editas no funciona hasta que lo aplicas.',
      cap: 'Editar no es aplicar.',
      b: `<p>En OPNsense, las reglas que añades o cambias se guardan, pero el firewall sigue con las de antes hasta que pulsas <b>Aplicar cambios</b>. Así puedes preparar varios cambios y ponerlos todos a la vez, o deshacerlos si te equivocas.</p>
      <p>Es el error más tonto y más común: «he puesto la regla y no funciona».</p>`,
      k: ['Guardar no basta.', 'Aplicar.', 'O deshacer.'],
      rel: ['regla'], les: 1, dg: DG.aplicar,
    },
    {
      id: 'estado', sec: 2, t: 'Con estado', s: 'El firewall recuerda las conexiones; las respuestas pasan solas.',
      cap: 'Stateful.',
      b: `<p>Cuando una regla deja pasar una conexión, el firewall la apunta en su <b>tabla de estados</b>: quién, a quién, qué puertos y en qué punto va. Los paquetes que pertenecen a una conexión apuntada (sobre todo las respuestas) pasan <b>sin mirar las reglas</b>.</p>
      <p>Por eso la LAN navega sin ninguna regla en la WAN: las respuestas entran por la WAN, pero tienen estado. Lo que llega sin que nadie lo pidiera no lo tiene, y lo deciden las reglas.</p>`,
      k: ['Apunta cada conexión.', 'Las respuestas pasan solas.', 'Lo no pedido, a las reglas.'],
      net: 'En OPNsense: Firewall → Diagnóstico → Estados. En la consola: pfctl -ss.',
      rel: ['estado-vive', 'sin-estado'], les: 4, dg: DG.estado,
    },
    {
      id: 'estado-vive', sec: 2, t: 'Los estados sobreviven', s: 'Quitar una regla no corta lo que ya está abierto.',
      cap: 'Hay que matar el estado.',
      b: `<p>Las reglas se miran cuando <b>empieza</b> una conexión. Si quitas una regla, las conexiones que ya están abiertas siguen pasando por su estado hasta que terminan o caducan. Una sesión SSH puede durar días.</p>
      <p>Para cortar a alguien que ya está dentro, además de cambiar las reglas, hay que <b>matar su estado</b>: en la web (Diagnóstico → Estados) o con <code>pfctl -k IP</code>. Vaciar toda la tabla corta también las conexiones buenas.</p>`,
      k: ['Las reglas: al empezar.', 'Lo abierto sigue.', 'pfctl -k IP.'],
      rel: ['estado'], les: 8, dg: DG['estado-vive'],
    },
    {
      id: 'sin-estado', sec: 2, t: 'Sin estado', s: 'Cada paquete se mira solo: hace falta una regla para la vuelta.',
      cap: 'Stateless.',
      b: `<p>Un filtro <b>sin estado</b> mira cada paquete por separado, sin saber si es una respuesta. Para que la LAN navegue, necesita otra regla que deje entrar lo que venga del puerto 443... y ese puerto de origen lo puede poner cualquiera.</p>
      <p>Las ACL de los routers y switches (módulo 21) suelen ser así: más rápidas y simples, pero más torpes. Los firewalls de verdad son con estado.</p>`,
      k: ['Paquete a paquete.', 'Regla para la vuelta.', 'Las ACL suelen ser así.'],
      rel: ['estado'], dg: DG['sin-estado'],
    },
    {
      id: 'zonas', sec: 3, t: 'Zonas', s: 'Separar la red según cuánto te fías de cada parte.',
      cap: 'Segmentar.',
      b: `<p>Una red bien montada se divide en <b>zonas</b>: gestión (las consolas de los equipos), la LAN de usuarios, los servidores, la DMZ, los invitados, Internet. Cada una es una red (o una VLAN, módulo 12) que pasa por el firewall.</p>
      <p>La regla general: lo de menos confianza no empieza conexiones hacia lo de más. Los invitados no entran en la LAN; Internet no entra en nada que no esté publicado.</p>`,
      k: ['Una red por zona.', 'Todo cruza el firewall.', 'De menos a más confianza: no.'],
      rel: ['dmz', 'firewall'], les: 7, dg: DG.zonas,
    },
    {
      id: 'dmz', sec: 3, t: 'DMZ', s: 'Una zona para lo que se ve desde Internet.',
      cap: 'Zona desmilitarizada.',
      b: `<p>Los servidores que tienen que verse desde Internet (la web, el correo) van en la <b>DMZ</b>, una zona aparte. Desde Internet solo se llega a lo publicado en ella; desde ella a la LAN, solo lo imprescindible (Moodle a su base de datos, por un puerto).</p>
      <p>Así, si alguien rompe la web, se queda encerrado en la DMZ: no puede saltar a los PC ni a los servidores internos.</p>`,
      k: ['Lo público, aparte.', 'A la LAN, lo justo.', 'Si cae, no salta.'],
      rel: ['zonas', 'nat-regla'], les: 7, dg: DG.dmz,
    },
    {
      id: 'nat-regla', sec: 3, t: 'Redirección y regla', s: 'El NAT cambia el destino; la regla, a la IP de dentro, deja pasar.',
      cap: 'Port forward.',
      b: `<p>Desde Internet el campus es una IP. La <b>redirección de puertos</b> (módulo 17) dice: lo que llegue a 198.51.100.2 por el 443, mándalo a 10.34.100.10. Pero redirigir no es permitir: hace falta una <b>regla en la WAN</b>.</p>
      <p>Y el NAT se hace <b>antes</b> de mirar las reglas, así que la regla tiene que apuntar a la IP <b>de dentro</b>. Con la pública no coincide nunca. OPNsense ofrece crear esa regla a la vez que la redirección.</p>`,
      k: ['Primero NAT.', 'Luego reglas.', 'Destino: la IP de dentro.'],
      rel: ['dmz'], les: 6, dg: DG['nat-regla'],
    },
    {
      id: 'invitados', sec: 3, t: 'Red de invitados', s: 'Internet sí; el campus y el firewall, no.',
      cap: 'Tres reglas.',
      b: `<p>La receta: 1) dejar pasar el <b>DNS</b> a la IP del firewall en esa red; 2) <b>bloquear</b> todo lo demás a «Este firewall»; 3) dejar pasar a <b>no redes_privadas</b>.</p>
      <p>La 1 hace falta porque el firewall es una IP privada, y la 3 la bloquearía. La 2, porque la IP pública del firewall no es privada, y por ella se llegaría a su consola.</p>`,
      k: ['DNS primero.', 'Nada al firewall.', 'Todo menos lo privado.'],
      rel: ['alias', 'zonas'], les: 3, dg: DG.invitados,
    },
    {
      id: 'salida', sec: 3, t: 'Filtrar la salida', s: 'Lo que sale también se mira.',
      cap: 'Egress.',
      b: `<p>«La LAN a todo» es cómodo, pero algunas salidas conviene cortarlas: el puerto <b>25</b> desde los PC (un equipo infectado mandaría spam y el campus acabaría en listas negras), el DNS a servidores de fuera (para que todos usen el del campus), y casi todo desde los servidores, que solo necesitan actualizarse.</p>
      <p>Mucho malware «llama a casa» al entrar: si el servidor no puede salir, se queda mudo.</p>`,
      k: ['Sin 25 desde los PC.', 'DNS, el de casa.', 'Servidores: lo justo.'],
      rel: ['acciones', 'minimo'], les: 5, dg: DG.salida,
    },
    {
      id: 'antibloqueo', sec: 4, t: 'Regla anti-bloqueo', s: 'La LAN siempre llega a la consola, antes que cualquier regla.',
      cap: 'Para no quedarte fuera.',
      b: `<p>OPNsense trae una regla del sistema que deja entrar desde la LAN a la consola del firewall (22, 80, 443) <b>antes que todas las demás</b>. Existe para que un error en las reglas no te deje sin acceso.</p>
      <p>Para que solo entre informática: primero la regla que deja pasar a sus PC, después la que cierra al resto, y <b>solo entonces</b> se quita la anti-bloqueo. Al revés, te quedas fuera.</p>`,
      k: ['Va primero.', 'Primero tu regla.', 'Luego quitarla.'],
      rel: ['minimo'], les: 9, dg: DG.antibloqueo,
    },
    {
      id: 'registro', sec: 4, t: 'El registro', s: 'Una línea por paquete tirado, o por regla que lo pida.',
      cap: 'Logs del firewall.',
      b: `<p>OPNsense registra lo que tira el bloqueo por defecto y lo que deciden las reglas con <b>Registrar</b> marcado. Cada línea: hora, interfaz, acción, origen, destino, puerto y qué regla decidió.</p>
      <p>En la WAN verás escaneos todo el rato: es el ruido de Internet. Lo interesante es lo raro: un servidor de la DMZ intentando llegar a la LAN, un PC hablando con el puerto 25 de medio mundo.</p>`,
      k: ['Lo bloqueado, siempre.', 'Lo que pasa, si se pide.', 'Busca lo raro.'],
      rel: ['escaneo'], les: 0, dg: DG.registro,
    },
    {
      id: 'escaneo', sec: 4, t: 'Abierto, cerrado, filtrado', s: 'Lo que ve nmap según cómo conteste el firewall.',
      cap: 'Escanearse.',
      b: `<p><code>nmap</code> prueba puertos y dice <b>open</b> si contesta el servicio, <b>closed</b> si alguien contesta que no (un rechazo, o un equipo sin nada en ese puerto) y <b>filtered</b> si no contesta nadie.</p>
      <p>Desde Internet, lo ideal es ver abierto solo lo publicado y el resto filtrado. Escanea tu IP pública desde fuera de vez en cuando: verás lo mismo que ven ellos.</p>`,
      k: ['open: hay servicio.', 'closed: «no».', 'filtered: silencio.'],
      rel: ['acciones'], les: 5, dg: DG.escaneo,
    },
    {
      id: 'wan-privadas', sec: 4, t: 'Origen falso en la WAN', s: 'De Internet no puede llegar una 10.x: se tira.',
      cap: 'Anti-suplantación.',
      b: `<p>Un atacante puede poner cualquier IP de origen. Si pone una de tu LAN, espera colarse por una regla del tipo «LAN net». Pero por la WAN nunca llega legítimamente una IP privada.</p>
      <p>Por eso la WAN trae marcadas <b>Bloquear redes privadas</b> y <b>Bloquear bogons</b>: lo tiran antes de mirar las reglas. Solo se desmarcan si la WAN está detrás de otro router, en una red privada.</p>`,
      k: ['Origen 10.x por la WAN: falso.', 'Se tira antes de las reglas.', 'También los bogons.'],
      rel: ['por-interfaz'], dg: DG['wan-privadas'],
    },
    {
      id: 'minimo', sec: 4, t: 'Mínimo privilegio', s: 'Cada uno llega a lo que necesita, y a nada más.',
      cap: 'Repaso.',
      b: `<p>Una buena política: lista blanca, cada regla con origen, destino y puerto concretos, una descripción en cada una, el registro de lo importante, la consola solo desde gestión, y revisar las reglas cada pocos meses para quitar lo que ya no hace falta.</p>
      <p>Y desconfía de lo «provisional»: una regla «any → any» para probar algo es justo la que se queda años.</p>`,
      k: ['Lo justo.', 'Descrito.', 'Revisado.'],
      rel: ['defecto', 'dmz'], les: 7, dg: DG.minimo,
    },
  ],
};
