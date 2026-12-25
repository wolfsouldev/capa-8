// Módulo 24: VPN. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, MUTE } from '../../kit/diagram';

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
const arrow = (x1: number, y1: number, x2: number, y2: number, c = ACC, t = '', o: { dy?: number } = {}) => G.w([[x1, y1], [x2, y2]], c, { sw: 2.2, m: true }) + (t ? G.t((x1 + x2) / 2, (y1 + y2) / 2 - (o.dy ?? 7), nb(t), { f: FONT.m, s: 11, w: 700, c }) : '');
/** cajas una dentro de otra: el paquete de fuera y lo que lleva */
const nest = (x: number, y: number, w: number, outer: string, mid: string, inner: string, c = OK) =>
  `<rect x="${x}" y="${y}" width="${w}" height="66" rx="10" fill="${SHEET}" stroke="${c}" stroke-width="2.4"/>` + code(x + 14, y + 27, outer, { s: 12, w: 700 }) + code(x + 14, y + 47, mid, { s: 11.5, c: SOFT }) + dark(x + w - 266, y + 11, 252, inner, '', 44);

const DG: Record<string, () => string> = {
  quees: () =>
    G.svg(244, 'Un portátil fuera, unido al campus por un túnel que cruza Internet',
      box(20, 40, 130, 'el portátil', 'en la cafetería') + dark(490, 40, 130, 'el campus', '10.34.0.0/16') + `<path d="M154 62H486" stroke="${OK}" stroke-width="26" opacity="0.3" fill="none"/>` + arrow(156, 62, 484, 62, OK) + G.t(320, 46, 'el túnel', { s: 12.5, w: 700, c: OK }) + G.t(320, 100, 'Internet, con todos los que miran', { s: 12, c: SOFT }) +
      note(140, 'Red privada virtual: como un cable tuyo, tendido por dentro de Internet.') + sub(164, 'El portátil tiene una dirección del campus y ve lo mismo que un PC de allí.') + sub(188, 'Dos trabajos: llegar a direcciones privadas y que nadie lea por el camino.') + sub(212, 'Los que hay en medio solo ven paquetes entre dos IP públicas.')),
  encapsular: () =>
    G.svg(226, 'El paquete original, cifrado, viaja como contenido de otro paquete',
      box(20, 20, 250, 'el paquete original', '10.34.99.2 → 10.34.30.20') + arrow(145, 66, 145, 90) + nest(20, 94, 600, '198.51.100.77 → 203.0.113.2', 'UDP 51820', 'el original, cifrado') +
      note(188, 'El de fuera lleva direcciones públicas: ese sí cruza Internet.') + sub(210, 'Al llegar se abre, y sigue el de dentro.')),
  cifrar: () =>
    G.svg(240, 'Tres casos: sin túnel, con GRE y con WireGuard o IPsec; solo el último esconde el contenido',
      tbl(20, 14, [200, 200, 200], [['', '¿llega a la privada?', '¿se puede leer?'], ['sin túnel', 'no', 'sí'], ['GRE, solo', 'sí', 'sí'], ['WireGuard', 'sí', 'no'], ['IPsec', 'sí', 'no']], { h: 30, bad: [2], good: [3, 4] }) +
      note(196, 'Envolver y cifrar son dos cosas distintas.') + sub(220, 'GRE, VXLAN o IPIP hacen túneles, y no cifran nada.')),
  claves: () =>
    G.svg(250, 'Cada equipo guarda su clave privada y reparte la pública',
      dark(20, 20, 250, 'el portátil', 'su privada', 50) + dark(370, 20, 250, 'el servidor', 'su privada', 50) + box(20, 96, 250, 'pública del servidor') + box(370, 96, 250, 'pública del portátil') + arrow(420, 72, 240, 94, OK) + arrow(220, 72, 400, 94, OK) +
      note(164, 'La pública sale de la privada. Al revés no se puede.') + sub(188, 'Con la pública del otro se comprueba que es él, y se acuerda un secreto sin decirlo.') + sub(212, 'La privada no se manda, no se copia y no se comparte entre dos equipos.')),
  modos: () =>
    G.svg(250, 'Acceso remoto: un equipo con la red. Sitio a sitio: dos redes por sus routers',
      G.t(160, 24, 'acceso remoto', { s: 13, w: 700, c: INK }) + G.t(480, 24, 'sitio a sitio', { s: 13, w: 700, c: INK }) + box(20, 44, 110, 'portátil') + box(20, 90, 110, 'móvil') + dark(200, 60, 100, 'servidor', '', 44) + arrow(132, 61, 196, 76, OK) + arrow(132, 107, 196, 90, OK) +
      box(340, 65, 60, 'PC') + dark(414, 60, 54, 'R2', '', 44) + dark(520, 60, 54, 'R1', '', 44) + box(586, 65, 44, 'PC') + arrow(470, 82, 516, 82, OK) +
      note(158, 'Remoto: cada persona lleva su clave en su equipo.') + sub(182, 'Sitio a sitio: lo hacen los routers, y los PC no se enteran.') + sub(206, 'Se pueden encadenar: del portátil al campus, y del campus a la sede.')),
  wg: () =>
    G.svg(234, 'WireGuard en cifras: un fichero, un puerto UDP y un solo juego de cifrados',
      tbl(20, 14, [190, 410], [['WireGuard', ''], ['transporte', 'UDP, un solo puerto (51820 por costumbre)'], ['identidad', 'un par de claves por equipo'], ['cifrado', 'siempre el mismo: no hay nada que elegir'], ['sesión', 'saludo nuevo cada dos minutos']], { h: 28 }) +
      note(188, 'Vive en el núcleo de Linux y es muy rápido.') + sub(212, 'Hay cliente para Windows, macOS, Android e iOS, y routers que lo llevan.')),
  wgconf: () =>
    G.svg(290, 'El wg0.conf de un portátil, línea a línea',
      darkCode(20, 14, 330, [['[Interface]', '#9fc3ff'], ['Address = 10.34.99.2/24'], ['PrivateKey = (la mía)'], [''], ['[Peer]', '#9fc3ff'], ['PublicKey = (la del servidor)'], ['Endpoint = 203.0.113.2:51820'], ['AllowedIPs = 10.34.0.0/16', '#9fe0b5'], ['PersistentKeepalive = 25']], 12) +
      ['', 'mi dirección en el túnel', 'no sale de aquí', '', '', 'de quién me fío', 'a dónde llamar', 'qué mando por el túnel', 'que el NAT no me olvide'].map((t, i) => (t ? G.t(366, 36 + i * 18, t, { s: 12, c: SOFT, a: 'start' }) : '')).join('') +
      note(234, 'El servidor tiene lo mismo, con ListenPort y un [Peer] por cliente.') + sub(258, 'wg-quick up wg0 lo levanta; wg show dice cómo está.')),
  allowed: () =>
    G.svg(252, 'AllowedIPs al enviar elige el vecino, y al recibir comprueba el origen',
      tbl(20, 14, [130, 230, 240], [['', 'en el portátil', 'en el servidor'], ['se pone', '10.34.0.0/16', '10.34.99.2/32'], ['al enviar', 'lo del campus, al túnel', 'lo del .2, a este portátil'], ['al recibir', 'solo acepta 10.34.x.x', 'solo acepta el .2']], { h: 32, hi: [1] }) +
      note(176, 'Al enviar es una ruta. Al recibir, un filtro.') + sub(200, 'Si dos vecinos tienen la misma dirección, se la queda el último, sin avisar.') + sub(224, 'Gana el prefijo más largo, como en cualquier tabla de rutas.')),
  silencio: () =>
    G.svg(248, 'Si la clave no es conocida, el servidor no contesta nada',
      box(20, 24, 170, 'clave conocida', undefined, OK) + box(20, 80, 170, 'clave desconocida', undefined, BAD) + dark(420, 40, 200, 'el servidor', 'udp 51820', 54) + arrow(192, 41, 416, 56, OK, 'saludo') + arrow(192, 97, 392, 84, BAD, 'saludo') + G.bad(404, 83, 10) +
      note(152, 'Clave mala, puerto cerrado o servidor apagado: se ve lo mismo, nada.') + sub(176, 'La pista está en wg show: si sale latest handshake, se han saludado.') + sub(200, 'Sin saludo: claves, Endpoint, puerto. Con saludo: AllowedIPs, reenvío, rutas.')),
  keepalive: () =>
    G.svg(246, 'El NAT olvida al portátil si calla; un paquete vacío cada 25 segundos lo mantiene',
      box(20, 40, 120, 'portátil') + dark(230, 34, 140, 'NAT', 'se acuerda 30 a 120 s', 48) + box(480, 40, 140, 'servidor') + arrow(142, 50, 226, 50, OK, 'cada 25 s') + arrow(374, 50, 476, 50, OK) + arrow(476, 68, 374, 68, ACC) + arrow(226, 68, 142, 68, ACC) +
      note(130, 'Mientras el hueco esté abierto, desde el campus se le puede llamar.') + sub(154, 'Se pone en el lado que está detrás del NAT, casi siempre el portátil.') + sub(178, 'Si solo preguntas tú, no hace falta. En un móvil gasta algo de batería.')),
  roaming: () =>
    G.svg(232, 'El portátil cambia de Wi-Fi a 4G y el túnel sigue: el servidor aprende su nueva dirección',
      box(20, 20, 200, 'en la Wi-Fi', '198.51.100.77') + box(20, 82, 200, 'con el 4G', '198.51.100.140') + dark(440, 46, 180, 'el servidor', 'conoce su clave', 54) + arrow(222, 44, 436, 64, MUTE) + arrow(222, 102, 436, 84, OK) +
      note(160, 'Se te reconoce por la clave, no por la IP.') + sub(184, 'Cambias de red y las conexiones de dentro siguen abiertas.') + sub(206, 'IKEv2 hace algo parecido, con MOBIKE.')),
  reenviar: () =>
    G.svg(246, 'El servidor VPN tiene que reenviar los paquetes que no son para él',
      box(20, 34, 130, 'portátil', '10.34.99.2') + dark(220, 34, 180, 'servidor VPN', '¿es para mí? no', 44) + box(480, 34, 140, 'Moodle', '10.34.30.20') + arrow(152, 56, 216, 56, OK) + arrow(402, 56, 476, 56) + darkCode(120, 100, 400, [['sysctl -w net.ipv4.ip_forward=1', '#9fe0b5']], 12) +
      note(168, 'Un Linux normal tira lo que no es suyo. Aquí hace de router.') + sub(192, 'Para que dure tras reiniciar, va en /etc/sysctl.d/.') + sub(216, 'Y si el propio servidor tiene cortafuegos, también hay que permitirlo en FORWARD.')),
  vuelta: () =>
    G.svg(256, 'La respuesta de Moodle llega a R1, y R1 necesita saber que la red del túnel está detrás del servidor VPN',
      box(20, 34, 130, 'Moodle') + dark(250, 34, 140, 'R1', '¿10.34.99.2?', 44) + box(490, 14, 130, 'servidor VPN', undefined, OK) + box(490, 66, 130, 'Internet', undefined, BAD) + arrow(152, 54, 246, 54) + arrow(392, 48, 486, 32, OK) + arrow(392, 64, 486, 82, BAD) + darkCode(70, 116, 500, [['ip route 10.34.99.0 255.255.255.0 10.34.30.5', '#9fe0b5']], 12) +
      note(184, 'Sin esa ruta, la respuesta se va por la de por defecto y se pierde.') + sub(208, 'Otra manera: que el servidor enmascare (MASQUERADE). No hay que tocar R1…') + sub(230, '…pero Moodle ve a todos con la IP del servidor VPN.')),
  dividido: () =>
    G.svg(248, 'Túnel dividido frente a túnel completo',
      tbl(20, 14, [150, 225, 225], [['', 'dividido', 'completo'], ['AllowedIPs', '10.34.0.0/16', '0.0.0.0/0'], ['el campus', 'por el túnel', 'por el túnel'], ['las demás webs', 'directas', 'por el túnel'], ['la Wi-Fi ve', 'qué webs visitas', 'solo el túnel']], { h: 30, hi: [1] }) +
      note(200, 'Para trabajar, el dividido. En una Wi-Fi dudosa, el completo.') + sub(224, 'Con el completo, el campus paga el doble: entra y vuelve a salir.')),
  choque: () =>
    G.svg(240, 'La Wi-Fi y el campus usan la misma red: gana la cercana, salvo con una ruta más concreta',
      tbl(70, 14, [230, 270], [['para llegar a 10.34.30.20', ''], ['10.34.30.0/24, la Wi-Fi', 'gana a 10.34.0.0/16'], ['10.34.30.20/32, el túnel', 'gana a la Wi-Fi']], { h: 32, bad: [1], good: [2] }) +
      note(144, 'Pasa mucho con 192.168.1.0/24: la tiene media humanidad en casa.') + sub(168, 'Remedio rápido: añadir a AllowedIPs el /32 del servidor que necesitas.') + sub(192, 'Remedio bueno: no usar en la oficina las redes que traen los routers de casa.')),
  mtu: () =>
    G.svg(240, 'El envoltorio ocupa sitio: 60 bytes en WireGuard sobre IPv4; por eso el túnel usa una MTU de 1420',
      `<rect x="20" y="24" width="600" height="40" rx="8" fill="${ACC_T}" stroke="${ACC}" stroke-width="1.5"/><rect x="20" y="24" width="92" height="40" rx="8" fill="${DARK}"/>` + G.t(66, 49, 'envoltorio', { s: 12, w: 700, c: '#fff' }) + G.t(366, 49, 'lo que queda para tu paquete', { s: 12.5, w: 700, c: ACC_D }) + G.t(320, 86, 'en total, 1500 como mucho', { s: 12, c: SOFT }) +
      note(122, 'WireGuard pone 1420. IPsec suele ir con 1400.') + sub(146, 'Si te pasas: el ping va, la página conecta y no carga nunca.') + sub(170, 'En Cisco: ip mtu 1400 e ip tcp adjust-mss 1360 en Tunnel0.') + sub(194, 'Para medirlo: ping con -M do y bajar el tamaño hasta que pase.')),
  ipsec: () =>
    G.svg(252, 'Las piezas de IPsec y por dónde viajan',
      tbl(20, 14, [120, 300, 180], [['pieza', 'para qué', 'viaja por'], ['IKEv2', 'reconocerse y acordar claves', 'udp 500 o 4500'], ['ESP', 'llevar los datos cifrados', 'protocolo 50'], ['SA', 'lo acordado, en cada sentido', '(no viaja)'], ['AH', 'solo firma, casi no se usa', 'protocolo 51']], { h: 30, hi: [1, 2] }) +
      note(200, 'No es un programa, es una familia de estándares: por eso todos lo hablan.') + sub(224, 'A cambio hay mucho que elegir, y los dos lados tienen que elegir igual.')),
  fases: () =>
    G.svg(262, 'Las fases de IPsec y qué tiene que coincidir en cada una',
      dark(20, 20, 180, 'Fase 1, IKE', 'reconocerse', 52) + dark(230, 20, 180, 'Fase 2, ESP', 'cómo cifrar', 52) + dark(440, 20, 180, 'Datos', 'ida y vuelta', 52) + arrow(202, 46, 228, 46) + arrow(412, 46, 438, 46) +
      ['la misma clave', 'cifrado, hash, grupo', 'udp 500 abierto'].map((t, i) => G.t(110, 96 + i * 19, t, { s: 12, c: INK })).join('') + ['el transform-set', '', ''].map((t, i) => G.t(320, 96 + i * 19, t, { s: 12, c: INK })).join('') + ['ESP abierto', 'rutas en los dos'].map((t, i) => G.t(530, 96 + i * 19, t, { s: 12, c: INK })).join('') +
      note(172, 'Falla por orden. Arregla la primera que esté en rojo.') + sub(196, 'Fase 1: show crypto ikev2 sa. Fase 2: show crypto ipsec sa.') + sub(220, 'Si encaps sube y decaps no, tú mandas y no te llega nada.')),
  vti: () =>
    G.svg(272, 'Tunnel0 en Cisco: una interfaz con protección IPsec y una ruta',
      darkCode(20, 14, 600, [['interface Tunnel0', '#9fc3ff'], [' ip address 10.34.254.1 255.255.255.252'], [' tunnel source GigabitEthernet0/3'], [' tunnel destination 198.51.100.2'], [' tunnel mode ipsec ipv4', '#9fe0b5'], [' tunnel protection ipsec profile default', '#9fe0b5'], ['ip route 10.35.0.0 255.255.0.0 Tunnel0', '#9fc3ff']], 11.5) +
      note(186, 'Lo que vaya por Tunnel0 se cifra. Qué va por ahí lo dicen las rutas.') + sub(210, 'Y si es una interfaz, por ella puede ir OSPF.') + sub(234, 'En configuraciones viejas verás crypto map: ahí lo decide una ACL, y hay que excluirla del NAT.')),
  natt: () =>
    G.svg(236, 'Con un NAT en medio, IPsec mete el ESP dentro de udp 4500',
      box(20, 30, 120, 'R2') + dark(250, 25, 140, 'un NAT', '', 44) + box(500, 30, 120, 'R1') + arrow(142, 47, 246, 47, OK, 'udp 4500') + arrow(392, 47, 496, 47, OK, 'udp 4500') + G.t(320, 92, 'udp 4500, y dentro el ESP', { s: 12, c: SOFT }) +
      note(126, 'ESP no tiene puertos, y muchos NAT no saben qué hacer con él.') + sub(150, 'IKE detecta el NAT solo y se cambia de udp 500 a udp 4500.') + sub(174, 'Por eso en los filtros se abren tres cosas: 500, 4500 y ESP.') + sub(198, 'WireGuard no tiene este lío: siempre va en UDP.')),
  comparar: () =>
    G.svg(262, 'WireGuard e IPsec, comparados',
      tbl(20, 14, [150, 225, 225], [['', 'WireGuard', 'IPsec'], ['configurar', '10 líneas', 'muchas piezas'], ['cifrados', 'fijos', 'a elegir e igualar'], ['si falla', 'silencio', 'avisos por fase'], ['dónde está', 'Linux, móviles, PC', 'todos los routers'], ['va bien para', 'personas', 'unir sedes']], { h: 28 }) +
      note(214, 'Los dos son seguros. Elige el que hablen tus equipos.') + sub(238, 'También está OpenVPN, por TLS: pasa por casi cualquier red, y es más lento.')),
  fallos: () =>
    G.svg(262, 'Tabla de averías: el síntoma y dónde mirar',
      tbl(20, 14, [290, 310], [['lo que ves', 'dónde mirar'], ['no hay latest handshake', 'claves, Endpoint, puerto, filtro'], ['hay saludo y no llega a nada', 'AllowedIPs'], ['llega al servidor y no más allá', 'ip_forward'], ['llega, y la respuesta no vuelve', 'ruta de vuelta o MASQUERADE'], ['el ping va y las webs no cargan', 'MTU']], { h: 30 }) +
      note(226, 'De fuera adentro: saludo, túnel, servidor, vuelta.')),
  cuidar: () =>
    G.svg(240, 'Estar dentro de la VPN no es tener permiso para todo',
      box(20, 34, 130, 'portátil', 'por la VPN') + dark(240, 34, 160, 'cortafuegos', '10.34.99.0/24', 44) + box(490, 14, 130, 'Moodle', undefined, OK) + box(490, 70, 130, 'la gestión', undefined, BAD) + arrow(152, 56, 236, 56, OK) + arrow(402, 48, 486, 32, OK) + arrow(402, 66, 466, 82, BAD) + G.bad(476, 85, 10) +
      note(142, 'La red de la VPN es una red más: con sus reglas.') + sub(166, 'Una clave por equipo, nunca compartida: así se puede quitar solo una.') + sub(190, 'Equipo perdido: borra su [Peer]. Persona que se va: borra los suyos.') + sub(214, 'Y el servidor VPN, siempre al día: es la puerta de la calle.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['El túnel', 'WireGuard', 'Del servidor para dentro', 'IPsec', 'Elegir y cuidar'],
  items: [
    {
      id: 'quees', sec: 0, t: 'Qué es una VPN', s: 'Un cable privado, tendido por dentro de Internet.',
      cap: 'Cerca, estando lejos.',
      b: `<p>Una <b>red privada virtual</b> une dos sitios a través de Internet como si hubiera un cable directo entre ellos. Tu portátil recibe una dirección del campus y llega a lo mismo que un PC de allí.</p>
      <p>Hace dos cosas: permite <b>llegar</b> a direcciones privadas y evita que los que hay en medio <b>lean</b> lo que pasa.</p>`,
      k: ['Llegar a lo privado.', 'Sin que lo lean.', 'Por Internet.'],
      rel: ['encapsular', 'modos'], les: 0, dg: DG.quees,
    },
    {
      id: 'encapsular', sec: 0, t: 'Un paquete dentro de otro', s: 'El original viaja como contenido de otro.',
      cap: 'El de fuera cruza Internet.',
      b: `<p>El paquete original, con sus direcciones privadas, se cifra y se mete como <b>contenido</b> de otro paquete, que lleva direcciones públicas. Ese sí puede cruzar Internet.</p>
      <p>Al otro lado se quita el envoltorio y el original sigue su camino. Eso es un <b>túnel</b>.</p>`,
      k: ['Fuera, públicas.', 'Dentro, privadas.', 'Se abre al llegar.'],
      rel: ['cifrar', 'mtu'], les: 0, dg: DG.encapsular,
    },
    {
      id: 'cifrar', sec: 0, t: 'Un túnel no siempre cifra', s: 'Envolver es una cosa y esconder, otra.',
      cap: 'Ojo con GRE.',
      b: `<p>Un túnel <b>GRE</b> une dos redes, pero lo de dentro va a la vista: cualquiera que capture el paquete lo lee entero.</p>
      <p>WireGuard e IPsec, además, <b>cifran</b> y comprueban que nadie haya cambiado nada. Antes de decir que un enlace es seguro, mira qué túnel es.</p>`,
      k: ['GRE: a la vista.', 'WireGuard: cifra.', 'IPsec: cifra.'],
      rel: ['encapsular', 'ipsec'], les: 7, dg: DG.cifrar,
    },
    {
      id: 'claves', sec: 0, t: 'Clave privada y clave pública', s: 'Una se guarda y la otra se reparte.',
      cap: 'La privada no sale.',
      b: `<p>Cada equipo genera un <b>par</b>. La privada se queda en él. La pública se puede mandar por correo o pegar en un chat: con ella solo se comprueba que eres tú.</p>
      <p>Los dos lados combinan su privada con la pública del otro y llegan al <b>mismo secreto</b>, sin haberlo enviado nunca.</p>`,
      k: ['Un par por equipo.', 'La pública se reparte.', 'La privada, jamás.'],
      rel: ['wg', 'silencio'], les: 1, dg: DG.claves,
    },
    {
      id: 'modos', sec: 0, t: 'Acceso remoto y sitio a sitio', s: 'Una persona con la red, o dos redes entre sí.',
      cap: 'Quién hace el túnel.',
      b: `<p>En el <b>acceso remoto</b>, el túnel lo hace el equipo de cada persona. Es lo que usas para trabajar desde casa.</p>
      <p>En el <b>sitio a sitio</b> lo hacen los routers de cada edificio. Los PC mandan sus paquetes como siempre y no saben que hay una VPN.</p>`,
      k: ['Remoto: tu equipo.', 'Sedes: los routers.', 'Se encadenan.'],
      rel: ['comparar', 'quees'], les: 7, dg: DG.modos,
    },
    {
      id: 'wg', sec: 1, t: 'WireGuard', s: 'Pequeño, rápido y con poco que elegir.',
      cap: 'Un fichero y un puerto.',
      b: `<p>WireGuard va por <b>UDP</b>, con un solo puerto. No hay usuarios ni negociación de cifrados: siempre usa los mismos, modernos y rápidos.</p>
      <p>La interfaz <code>wg0</code> es una más del sistema: tiene su dirección y sus rutas, y se le pueden poner filtros.</p>`,
      k: ['Un puerto UDP.', 'Cifrado fijo.', 'wg0: otra interfaz.'],
      rel: ['wgconf', 'claves'], les: 1, dg: DG.wg,
    },
    {
      id: 'wgconf', sec: 1, t: 'El fichero wg0.conf', s: '[Interface] soy yo; cada [Peer], un vecino.',
      cap: 'Diez líneas.',
      b: `<p>En <code>[Interface]</code> va lo mío: dirección dentro del túnel, clave <b>privada</b> y, en el servidor, el puerto. En cada <code>[Peer]</code>, lo del otro: su clave <b>pública</b>, sus AllowedIPs y, si hay que llamarle, su Endpoint.</p>
      <p>Se levanta con <code>wg-quick up wg0</code>, que también pone las rutas.</p>`,
      k: ['[Interface]: yo.', '[Peer]: el otro.', 'wg-quick up.'],
      rel: ['allowed', 'keepalive'], les: 1, dg: DG.wgconf,
    },
    {
      id: 'allowed', sec: 1, t: 'AllowedIPs', s: 'Al enviar, ruta; al recibir, filtro.',
      cap: 'La línea que más confunde.',
      b: `<p>Al <b>enviar</b>, dice qué redes van por ese vecino. Al <b>recibir</b>, qué direcciones de origen se le aceptan. Lo demás se tira.</p>
      <p>En el cliente se ponen las redes a las que quiere llegar. En el servidor, el <code>/32</code> de cada cliente.</p>`,
      k: ['Cliente: redes.', 'Servidor: un /32.', 'No se repiten.'],
      rel: ['dividido', 'fallos'], les: 2, dg: DG.allowed,
    },
    {
      id: 'silencio', sec: 1, t: 'No contesta a desconocidos', s: 'Todo lo que falla se ve igual: nada.',
      cap: 'Mira latest handshake.',
      b: `<p>Si la clave no está en su lista, el servidor <b>no responde</b>. Ni error, ni puerto cerrado. Un escáner no puede saber que está ahí.</p>
      <p>Para ti es incómodo, porque todos los fallos parecen el mismo. La pista es <b>latest handshake</b> en <code>wg show</code>: si sale, se han reconocido.</p>`,
      k: ['Sin respuesta.', 'No sale en escáneres.', 'Handshake: la pista.'],
      rel: ['fallos', 'claves'], les: 4, dg: DG.silencio,
    },
    {
      id: 'keepalive', sec: 1, t: 'PersistentKeepalive', s: 'Un paquete vacío para que el NAT no te olvide.',
      cap: 'Cada 25 segundos.',
      b: `<p>El router de tu casa deja entrar respuestas durante un rato. Si callas, <b>olvida</b> el hueco y nadie puede llamarte desde el campus.</p>
      <p>Con <code>PersistentKeepalive = 25</code> el túnel se mantiene vivo. Va en el lado que está detrás del NAT.</p>`,
      k: ['El NAT olvida.', '25 segundos.', 'En el cliente.'],
      rel: ['roaming', 'wgconf'], les: 6, dg: DG.keepalive,
    },
    {
      id: 'roaming', sec: 1, t: 'Cambiar de red sin cortar', s: 'De la Wi-Fi al 4G, y el túnel sigue.',
      cap: 'Te conocen por la clave.',
      b: `<p>El servidor guarda la última dirección desde la que le llegó un paquete <b>válido</b> tuyo. Si cambias de red, con el primero que mandes aprende la nueva.</p>
      <p>Dentro del túnel tu dirección no cambia, así que las conexiones abiertas siguen.</p>`,
      k: ['Por clave, no por IP.', 'Aprende sola.', 'No se corta.'],
      rel: ['keepalive'], les: 6, dg: DG.roaming,
    },
    {
      id: 'reenviar', sec: 2, t: 'El servidor hace de router', s: 'Tiene que pasar paquetes que no son suyos.',
      cap: 'ip_forward.',
      b: `<p>El paquete del portátil sale del túnel en el servidor, pero va para Moodle. Un Linux recién instalado lo <b>tira</b>, porque no es para él.</p>
      <p>Con <code>net.ipv4.ip_forward=1</code> lo reenvía. Si llegas al servidor y a nadie más, es esto.</p>`,
      k: ['Por defecto, no.', 'ip_forward=1.', 'Y permitir FORWARD.'],
      rel: ['vuelta', 'fallos'], les: 3, dg: DG.reenviar,
    },
    {
      id: 'vuelta', sec: 2, t: 'El camino de vuelta', s: 'Llegar es la mitad.',
      cap: 'La avería más repetida.',
      b: `<p>Moodle contesta a <code>10.34.99.2</code> y se lo da a su puerta de enlace, R1. Si R1 no sabe que esa red está <b>detrás del servidor VPN</b>, la manda a Internet.</p>
      <p>Se arregla con una <b>ruta</b> en R1, o haciendo que el servidor <b>enmascare</b>. La ruta es mejor: se sigue viendo quién llama.</p>`,
      k: ['Ruta en R1.', 'O MASQUERADE.', 'Mejor la ruta.'],
      rel: ['reenviar'], les: 3, dg: DG.vuelta,
    },
    {
      id: 'dividido', sec: 2, t: 'Túnel dividido o completo', s: 'Solo el campus, o todo tu tráfico.',
      cap: 'Lo decide AllowedIPs.',
      b: `<p>Con las redes del campus en AllowedIPs, solo eso va por el túnel: es el <b>dividido</b>. Con <code>0.0.0.0/0</code> va todo: es el <b>completo</b>.</p>
      <p>El completo te protege de una Wi-Fi dudosa, pero solo <b>hasta el campus</b>. De ahí a la web sigue haciendo falta https.</p>`,
      k: ['Dividido: rápido.', 'Completo: tapa todo.', 'El túnel acaba.'],
      rel: ['allowed', 'cifrar'], les: 5, dg: DG.dividido,
    },
    {
      id: 'choque', sec: 2, t: 'Cuando las redes chocan', s: 'Tu Wi-Fi y el campus usan las mismas direcciones.',
      cap: 'Gana lo cercano.',
      b: `<p>Si la cafetería reparte la misma red que los servidores, tu portátil cree que Moodle está <b>ahí al lado</b> y no usa el túnel.</p>
      <p>Una ruta más concreta lo arregla: añade el <code>/32</code> del servidor a AllowedIPs. Y al diseñar una oficina, evita <code>192.168.0.x</code> y <code>192.168.1.x</code>.</p>`,
      k: ['Lo cercano gana.', 'Un /32 le gana.', 'Evita 192.168.1.x.'],
      rel: ['allowed'], dg: DG.choque,
    },
    {
      id: 'mtu', sec: 2, t: 'El envoltorio ocupa', s: 'Dentro del túnel caben paquetes más pequeños.',
      cap: '1420.',
      b: `<p>Cada paquete lleva encima el envoltorio, así que dentro caben menos bytes. WireGuard usa una <b>MTU de 1420</b>; con IPsec se suele poner 1400.</p>
      <p>Si es demasiado grande, lo pequeño pasa y lo grande no: el ping va y las webs se quedan a medias.</p>`,
      k: ['Menos sitio dentro.', '1420 y 1400.', 'Ping sí, web no.'],
      rel: ['encapsular', 'fallos'], dg: DG.mtu,
    },
    {
      id: 'ipsec', sec: 3, t: 'IPsec', s: 'La familia que hablan todos los routers.',
      cap: 'IKE negocia, ESP lleva.',
      b: `<p><b>IKEv2</b> reconoce al otro lado y acuerda las claves. <b>ESP</b> lleva los datos cifrados. Lo acordado se guarda en una <b>SA</b>, una para cada sentido.</p>
      <p>Es un estándar de hace décadas: un Cisco, un MikroTik y un FortiGate se entienden, siempre que se configuren igual.</p>`,
      k: ['IKEv2 negocia.', 'ESP lleva los datos.', 'Una SA por sentido.'],
      rel: ['fases', 'vti'], les: 8, dg: DG.ipsec,
    },
    {
      id: 'fases', sec: 3, t: 'Fase 1 y fase 2', s: 'Primero reconocerse; después, cifrar.',
      cap: 'Falla por orden.',
      b: `<p>En la <b>fase 1</b> tienen que coincidir la clave, el cifrado, la integridad y el grupo de Diffie-Hellman. En la <b>fase 2</b>, el <code>transform-set</code>.</p>
      <p>Con las dos en verde, quedan los datos: que nadie tire el ESP y que haya <b>rutas en los dos lados</b>.</p>`,
      k: ['Fase 1: IKE.', 'Fase 2: ESP.', 'Después, rutas.'],
      rel: ['ipsec', 'fallos'], les: 9, dg: DG.fases,
    },
    {
      id: 'vti', sec: 3, t: 'El túnel como interfaz', s: 'Tunnel0 y una ruta.',
      cap: 'Lo moderno en Cisco.',
      b: `<p><code>Tunnel0</code> es una interfaz con <code>tunnel protection</code>: todo lo que sale por ella se cifra. Y qué sale lo deciden las <b>rutas</b>.</p>
      <p>Antes se usaba <code>crypto map</code>, con una ACL que elegía el tráfico. Todavía se ve mucho, y su fallo clásico es que el <b>NAT</b> cambie los paquetes antes de cifrarlos.</p>`,
      k: ['Una interfaz.', 'Una ruta.', 'crypto map: lo antiguo.'],
      rel: ['ipsec', 'modos'], les: 8, dg: DG.vti,
    },
    {
      id: 'natt', sec: 3, t: 'IPsec con un NAT en medio', s: 'ESP dentro de udp 4500.',
      cap: 'NAT-T.',
      b: `<p>ESP no tiene puertos, y un NAT que comparte una IP no sabe a quién darlo. IPsec lo nota y mete el ESP dentro de <b>udp 4500</b>.</p>
      <p>Por eso, en un cortafuegos, IPsec necesita <b>tres permisos</b>: udp 500, udp 4500 y ESP.</p>`,
      k: ['ESP sin puertos.', 'udp 4500.', 'Tres permisos.'],
      rel: ['ipsec'], dg: DG.natt,
    },
    {
      id: 'comparar', sec: 4, t: '¿WireGuard o IPsec?', s: 'Personas y edificios.',
      cap: 'Los dos son seguros.',
      b: `<p><b>WireGuard</b> se configura en minutos y va muy bien en portátiles y móviles. <b>IPsec</b> tiene más piezas, pero lo traen todos los routers y avisa mejor de los fallos.</p>
      <p>Lo habitual es usar los dos: WireGuard para la gente e IPsec entre sedes.</p>`,
      k: ['WireGuard: sencillo.', 'IPsec: universal.', 'Pueden convivir.'],
      rel: ['wg', 'ipsec'], les: 10, dg: DG.comparar,
    },
    {
      id: 'fallos', sec: 4, t: 'Averías: dónde mirar', s: 'Cada síntoma señala una pieza.',
      cap: 'De fuera adentro.',
      b: `<p>Ve <b>por orden</b>. ¿Se han saludado? ¿Llegas al servidor? ¿Pasas de él? ¿Vuelve la respuesta? Cada «no» señala una sola pieza.</p>
      <p>La orden que más dice en WireGuard es <code>wg show</code>. En Cisco, los contadores de <code>show crypto ipsec sa</code>.</p>`,
      k: ['¿Se han saludado?', '¿Pasa del servidor?', '¿Vuelve?'],
      rel: ['silencio', 'vuelta', 'fases'], les: 9, dg: DG.fallos,
    },
    {
      id: 'cuidar', sec: 4, t: 'La VPN abre la puerta', s: 'Dentro sigue haciendo falta un cortafuegos.',
      cap: 'Una clave por equipo.',
      b: `<p>Quien entra por la VPN está <b>dentro</b>, y si nadie lo limita llega a todo. Trata <code>10.34.99.0/24</code> como una red más y dale solo lo que necesita.</p>
      <p>Una clave por equipo. Si se pierde uno, quitas <b>su</b> [Peer] y los demás no notan nada.</p>`,
      k: ['Filtra también la VPN.', 'Una clave por equipo.', 'Quita lo que no se use.'],
      rel: ['claves'], les: 10, dg: DG.cuidar,
    },
  ],
};
