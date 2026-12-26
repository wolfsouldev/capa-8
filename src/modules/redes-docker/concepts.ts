// Módulo 27: redes en Docker. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, MUTE } from '../../kit/diagram';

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
/** el contorno de un servidor */
const srv = (x: number, y: number, w: number, hh: number, t: string) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="12" fill="${SHEET}" stroke="${LINE}" stroke-width="2"/>` + G.t(x + 12, y + 20, t, { s: 13, w: 700, c: INK, a: 'start' });
/** una barra: un bridge */
const bar = (x: number, y: number, w: number, t: string, c = ACC, f = ACC_T) => `<rect x="${x}" y="${y}" width="${w}" height="26" rx="6" fill="${f}" stroke="${c}" stroke-width="1.8"/>` + code(x + w / 2, y + 18, t, { a: 'middle', s: 12, w: 700 });
const ln = (d: string, c = INK, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.6"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const OKT = '#e7f4ea';

const DG: Record<string, () => string> = {
  espacio: () =>
    G.svg(262, 'El servidor y dos contenedores, cada uno con su propia tarjeta, sus rutas y sus puertos',
      srv(20, 14, 600, 130, 'el servidor') + box(40, 46, 170, 'lo suyo', 'ens18, puerto 22', INK) + box(236, 46, 170, 'web', 'eth0, puerto 80', ACC) + box(430, 46, 170, 'api', 'eth0, puerto 3000', OK) + G.t(320, 118, 'el mismo núcleo de Linux, tres redes que no se ven', { s: 12.5, c: SOFT }) +
      note(176, 'Un contenedor es un programa con su propio espacio de red.') + sub(200, 'Tiene su localhost, sus puertos y su tabla de rutas.') + sub(224, 'Por eso dos contenedores pueden escuchar en el 80 a la vez.')),
  veth: () =>
    G.svg(250, 'El cable virtual va de eth0 en el contenedor a docker0 en el servidor',
      box(30, 40, 130, 'web', 'eth0') + cell(230, 43, 120, 'veth1f3a9c2', { fill: ACC_T, st: ACC }) + bar(420, 45, 180, 'docker0') + arrow(164, 58, 226, 58, ACC) + arrow(354, 58, 416, 58, ACC) + G.t(290, 94, 'la otra punta, en el servidor', { s: 12, c: SOFT }) + G.t(510, 94, '172.17.0.1', { s: 12, w: 700, c: ACC }) +
      note(132, 'veth son dos tarjetas unidas: lo que entra por una sale por la otra.') + sub(156, 'docker0 es un bridge de Linux, como el vmbr0 de Proxmox.') + sub(180, 'Las redes que creas tú tienen el suyo: br- y un número largo.') + sub(204, 'Se ven con «ip -br a» en el servidor.')),
  salir: () =>
    G.svg(250, 'Al salir, Docker cambia la dirección del contenedor por la del servidor',
      box(20, 40, 130, 'web', '172.17.0.2') + dark(250, 38, 150, 'NAT', 'MASQUERADE', 46) + box(490, 40, 130, 'Internet') + arrow(154, 58, 246, 58, ACC) + arrow(404, 58, 486, 58, OK) + G.t(200, 34, 'de 172.17.0.2', { s: 11, w: 700, c: ACC }) + G.t(446, 34, 'de 10.34.30.20', { s: 11, w: 700, c: OK }) +
      note(126, 'Fuera, todos los contenedores parecen el servidor.') + sub(150, 'Un cortafuegos de la empresa no puede distinguir uno de otro.') + sub(174, 'La respuesta vuelve sola: el NAT recuerda de quién era.') + sub(198, 'Entrar es otra historia: hay que publicar un puerto.')),
  cambia: () =>
    G.svg(262, 'Al parar y arrancar, la dirección de un contenedor puede cambiar',
      tbl(20, 14, [250, 175, 175], [['qué pasa', 'web', 'bd'], ['arrancan los dos', '172.18.0.2', '172.18.0.3'], ['se para web', 'ninguna', '172.18.0.3'], ['otro arranca y coge la .2', 'ninguna', '172.18.0.3'], ['arranca web', '172.18.0.4', '172.18.0.3']], { h: 30, s: 11, hi: [4] }) +
      note(196, 'Se coge la primera libre, y se suelta al parar.') + sub(220, 'No escribas direcciones de contenedores en ningún sitio.') + sub(242, 'Usa el nombre.')),
  dns: () =>
    G.svg(250, 'Un contenedor pregunta al DNS de Docker, que contesta los nombres de su red',
      box(20, 40, 130, 'api', '¿quién es bd?') + dark(250, 38, 150, '127.0.0.11', 'DNS de Docker', 46) + box(490, 24, 130, 'bd', '172.18.0.3', OK) + box(490, 74, 130, 'el DNS de fuera') + arrow(154, 58, 246, 58, ACC) + arrow(404, 52, 486, 44, OK) + arrow(404, 68, 486, 88, MUTE) +
      note(140, 'Si es de su red, contesta él. Si no, pregunta fuera.') + sub(164, 'Solo en las redes que creas tú. En la bridge de siempre, no.') + sub(188, 'Un nombre de otra red es como si no existiera.') + sub(212, 'Se mira con «cat /etc/resolv.conf» dentro del contenedor.')),
  propias: () =>
    G.svg(276, 'Diferencias entre la red bridge de siempre y una propia',
      tbl(20, 14, [240, 180, 180], [['', 'bridge', 'la tuya'], ['se encuentran por el nombre', 'no', 'sí'], ['quién cae en ella', 'los despistados', 'los que tú digas'], ['enchufar y quitar en marcha', 'sí', 'sí'], ['elegir la subred', 'en daemon.json', 'al crearla'], ['internal', 'no', 'sí']], { h: 30, s: 11, hi: [1] }) +
      note(224, '«docker network create tienda». Ya está.') + sub(248, 'Compose lo hace por ti en cada proyecto.')),
  publicar: () =>
    G.svg(262, 'El puerto 8080 del servidor lleva al puerto 80 del contenedor',
      box(20, 44, 120, 'tu PC') + dark(230, 40, 160, '10.34.30.20', 'puerto 8080', 50) + box(480, 42, 140, 'web', '172.18.0.2:80', ACC) + arrow(144, 62, 226, 62, ACC) + arrow(394, 62, 476, 62, OK, 'DNAT') + darkCode(170, 112, 300, [['docker run -p 8080:80 nginx', '#9fe0b5']], 13) +
      note(182, 'Fuera : dentro.') + sub(206, 'En Internet hay robots que prueban puertos sin parar: publica lo justo.') + sub(230, 'Cambiarlo obliga a crear el contenedor otra vez.')),
  donde: () =>
    G.svg(262, 'Tres formas de escribir un puerto y quién puede entrar con cada una',
      tbl(20, 14, [280, 320], [['se escribe', 'quién entra'], ['8080:80', 'cualquiera, por cualquier tarjeta'], ['127.0.0.1:8080:80', 'solo el propio servidor'], ['10.34.30.20:8080:80', 'quien llegue a esa dirección'], ['nada', 'los contenedores de su red']], { h: 30, s: 11.5, bad: [1], good: [2, 4] }) +
      note(196, 'Sin dirección delante, es para todo el mundo.') + sub(220, 'También por IPv6, si el servidor lo tiene.') + sub(242, 'Para una herramienta de administración, 127.0.0.1 y un túnel SSH.')),
  escucha: () =>
    G.svg(250, 'Un programa que escucha en 127.0.0.1 no recibe lo que llega por eth0',
      srv(250, 14, 370, 104, 'api') + cell(276, 58, 110, 'eth0') + cell(470, 58, 130, '127.0.0.1:3000', { fill: '#fbe9e7', st: BAD }) + arrow(150, 73, 272, 73, ACC, '3000') + ln('M388 73H452', BAD, '6 5') + G.bad(428, 73, 10) + box(20, 56, 126, 'el servidor') +
      note(152, '127.0.0.1 es otra tarjeta, y es solo para él.') + sub(176, 'El programa tiene que escuchar en 0.0.0.0: en todas.') + sub(200, 'Es típico en Vite, Flask, Rails: «--host 0.0.0.0».') + sub(224, 'Se ve en «docker logs», en la línea que dice dónde escucha.')),
  local: () =>
    G.svg(256, 'Cada contenedor tiene su propio localhost',
      srv(20, 14, 180, 92, 'el servidor') + srv(230, 14, 180, 92, 'api') + srv(440, 14, 180, 92, 'bd') + [110, 320, 530].map((x, i) => cell(x - 70, 52, 140, ['localhost: ssh', 'localhost: api', 'localhost: bd'][i], { fill: [SHEET, ACC_T, OKT][i], st: [LINE, ACC, OK][i] })).join('') +
      note(142, 'localhost quiere decir «yo mismo», y cada uno es uno.') + sub(166, 'En tu portátil la base de datos estaba en localhost. Aquí está en bd.') + sub(190, 'Entre contenedores se usa el puerto de dentro, nunca el publicado.') + sub(214, 'La excepción: el modo host, que comparte el del servidor.')),
  anfitrion: () =>
    G.svg(244, 'Un contenedor llama a un programa que corre en el servidor',
      box(30, 40, 150, 'api') + dark(400, 38, 200, 'el servidor', 'un programa en el 9000', 46) + arrow(184, 58, 396, 58, ACC) + G.t(290, 46, 'host.docker.internal', { s: 11.5, w: 700, c: ACC }) +
      note(126, 'host.docker.internal es el nombre del servidor, visto desde dentro.') + sub(150, 'En Docker Desktop ya existe. En Linux se añade al crearlo:') + darkCode(130, 164, 380, [['--add-host host.docker.internal:host-gateway']], 12) + sub(224, 'Y ojo: ese paquete sí pasa por ufw.')),
  dosredes: () =>
    G.svg(262, 'web y api en la red frente, api y bd en la red datos',
      bar(40, 26, 330, 'frente') + bar(270, 118, 330, 'datos, internal', OK, OKT) + box(60, 68, 110, 'web') + box(268, 68, 110, 'api', undefined, INK) + box(470, 68, 110, 'bd') + ln('M115 68V52', ACC) + ln('M323 68V52', ACC) + ln('M323 102V118', OK) + ln('M525 102V118', OK) +
      note(180, 'api es la única que está en las dos.') + sub(204, 'Si entran en web, desde ahí no se ve la base de datos.') + sub(228, 'No hay regla que mantener: simplemente no comparten red.')),
  aislar: () =>
    G.svg(238, 'Docker corta el paso entre dos de sus redes',
      box(20, 40, 110, 'web') + bar(170, 45, 100, 'frente') + bar(370, 45, 100, 'datos', OK, OKT) + box(510, 40, 110, 'bd') + ln('M130 58H170', ACC) + ln('M470 58H510', OK) + ln('M270 58H370', BAD, '6 5') + G.bad(320, 58, 11) +
      note(118, 'El servidor está en las dos redes, y podría enrutar. Docker lo prohíbe.') + sub(142, 'Ni por el nombre ni por la dirección.') + sub(166, 'Para unirlos: «docker network connect datos web».') + sub(190, 'O publicar un puerto y entrar por el servidor, como uno de fuera.')),
  interna: () =>
    G.svg(250, 'Una red internal no tiene salida ni puertos publicados',
      srv(20, 14, 600, 96, 'el servidor') + box(50, 50, 110, 'api') + box(200, 50, 110, 'bd') + ln('M160 67H200', OK) + ln('M310 67H420', BAD, '6 5') + G.bad(366, 67, 10) + dark(424, 48, 90, 'NAT', '', 38) + arrow(516, 67, 598, 67, MUTE) +
      note(144, 'Se ven entre ellos, y con nadie más.') + sub(168, '«docker network create --internal datos»') + sub(192, 'Si publicas un puerto en ella, no pasa nada: ni error ni puerto.') + sub(216, 'Quien necesite salir, que tenga otra red además de esta.')),
  compose: () =>
    G.svg(330, 'Un compose.yaml con dos servicios y lo que crea',
      darkCode(20, 14, 340, [['services:', '#9fc3ff'], ['  web:', '#9fe0b5'], ['    image: nginx:1.29'], ['    ports:'], ['      - "80:80"'], ['  bd:', '#9fe0b5'], ['    image: postgres:18'], ['    networks: [datos]'], ['networks:', '#9fc3ff'], ['  datos:', '#9fe0b5'], ['    internal: true']], 13) + box(420, 30, 190, 'tienda-web-1', 'su nombre: web', ACC) + box(420, 90, 190, 'tienda-bd-1', 'su nombre: bd', OK) + box(420, 150, 190, 'tienda_default', 'la red del proyecto') + box(420, 210, 190, 'tienda_datos', 'la que has pedido') +
      note(274, 'Los espacios cuentan: dos más en cada nivel.') + sub(298, 'La carpeta da el nombre al proyecto, y va delante de todo.')),
  proxy: () =>
    G.svg(262, 'Un proxy publicado reparte a varias webs que no se publican',
      box(20, 66, 110, 'Internet') + dark(210, 62, 130, 'proxy', '80 y 443', 46) + ['tienda', 'notas', 'blog'].map((t, i) => box(450, 20 + i * 48, 150, `${t}.ejemplo`, undefined, ACC) + arrow(344, 84, 446, 37 + i * 48, ACC)).join('') + arrow(134, 84, 206, 84, OK) +
      note(190, 'Un solo contenedor publica. Los demás, solo en su red.') + sub(214, 'Elige por el nombre que pide el navegador, y pone los certificados.') + sub(238, 'Traefik, Caddy o nginx. Es la forma normal de tener muchas webs.')),
  host: () =>
    G.svg(250, 'En modo host el contenedor usa la red del servidor',
      srv(150, 14, 340, 104, 'el servidor') + cell(174, 62, 110, '10.34.30.20') + box(330, 50, 140, 'web', 'escucha en el 80', ACC) + ln('M284 77H330', ACC) + arrow(60, 77, 170, 77, OK, '80') +
      note(152, 'No hay NAT, ni -p, ni nombre en el DNS de Docker.') + sub(176, 'El puerto es del servidor: si está ocupado, no arranca.') + sub(200, 'Y ufw sí lo mira.') + sub(224, 'Para programas con muchos puertos o que miran la red del servidor.')),
  none: () =>
    G.svg(214, 'En modo none el contenedor solo tiene localhost',
      srv(180, 14, 280, 78, 'tarea') + cell(250, 48, 140, 'solo localhost') + ln('M462 60H540', MUTE, '6 5') + G.bad(556, 60, 10) +
      note(128, 'Para algo que lee un archivo y escribe otro.') + sub(152, 'Si no necesita red, no se la des.') + sub(176, 'Ni puede llamar a nadie, ni nadie a él.')),
  macvlan: () =>
    G.svg(262, 'Con macvlan cada contenedor es un aparato más en el switch',
      dark(230, 16, 180, 'el switch', '', 34) + ln('M250 50V97H150') + ln('M320 50V96', OK) + ln('M390 50V97H490', OK) + box(30, 80, 120, 'el servidor', '.20') + box(270, 96, 100, 'web', '.200', OK) + box(490, 80, 120, 'domótica', '.201', OK) +
      note(172, 'Su MAC y su dirección, en la red de verdad.') + sub(196, 'Con su propio servidor no puede hablar: es una rareza del sistema.') + sub(220, 'Resérvale un rango con --ip-range que no reparta el DHCP.') + sub(242, 'En muchas Wi-Fi y nubes no funciona. ipvlan comparte la MAC.')),
  overlay: () =>
    G.svg(250, 'Una red overlay une contenedores de servidores distintos',
      srv(20, 14, 240, 96, 'servidor 1') + srv(380, 14, 240, 96, 'servidor 2') + box(80, 50, 120, 'web') + box(440, 50, 120, 'api') + ln('M200 67H440', OK, '7 5') + G.t(320, 56, 'VXLAN', { s: 12, w: 700, c: OK }) +
      note(144, 'La misma red, y los mismos nombres, en varios servidores.') + sub(168, 'Es el VXLAN del módulo de Proxmox. La usa Docker Swarm.') + sub(192, 'Kubernetes resuelve lo mismo con sus propias piezas.') + sub(216, 'Con un solo servidor no te hace falta.')),
  ipv6: () =>
    G.svg(238, 'Docker solo da IPv6 si se pide',
      darkCode(60, 14, 520, [['docker network create --ipv6 --subnet fd00:200:1::/64 tienda', '#9fe0b5']], 12) + box(120, 66, 160, 'web', 'fd00:200:1::2', ACC) + box(360, 66, 160, 'api', 'fd00:200:1::3', ACC) + ln('M280 83H360', ACC) +
      note(136, 'De fábrica, las redes de Docker son solo de IPv4.') + sub(160, 'Pero lo publicado sí se abre por IPv6, si el servidor lo tiene.') + sub(184, 'Mira los dos cuando compruebes qué se ve desde fuera.') + sub(208, 'Con fd00 delante son direcciones privadas, como las 10.')),
  cual: () =>
    G.svg(284, 'Qué red elegir según lo que se necesita',
      tbl(20, 14, [290, 310], [['necesito', 'uso'], ['varios contenedores que se hablen', 'una red propia'], ['esconder la base de datos', 'otra red, internal'], ['que se entre desde fuera', '-p, o un proxy'], ['cientos de puertos', 'host'], ['parecer un aparato más', 'macvlan'], ['varios servidores', 'overlay']], { h: 30, s: 11.5, hi: [1] }) +
      note(252, 'Nueve de cada diez veces, la primera.') + sub(274, 'Las demás, cuando haya un motivo que puedas decir en voz alta.')),
  ufw: () =>
    G.svg(272, 'Lo que va al servidor pasa por ufw y lo que va a un contenedor no',
      cell(20, 58, 100, 'ens18') + dark(180, 52, 90, 'NAT', '', 42) + box(350, 20, 110, 'ufw', 'INPUT', OK) + box(350, 90, 110, 'DOCKER', 'FORWARD', WARN) + box(520, 20, 100, 'ssh') + box(520, 90, 100, 'bd', undefined, BAD) + arrow(124, 73, 176, 73) + arrow(274, 66, 346, 40, OK) + arrow(274, 80, 346, 106, WARN) + arrow(464, 38, 516, 38, OK) + arrow(464, 108, 516, 108, BAD) +
      note(168, 'El destino se cambia en el NAT, antes de que mire ufw.') + sub(192, 'ufw no lo ve, y Docker ya ha puesto una regla que lo deja pasar.') + sub(216, 'No es un fallo: publicar un puerto es pedir que se abra.') + sub(240, 'Con firewalld pasa algo parecido: compruébalo igual.')),
  duser: () =>
    G.svg(286, 'Reglas en la cadena DOCKER-USER',
      darkCode(20, 14, 600, [['-A DOCKER-USER -m conntrack --ctstate RELATED,ESTABLISHED -j RETURN'], ['-A DOCKER-USER -i ens18 -s 10.34.10.0/24 -j RETURN', '#9fe0b5'], ['-A DOCKER-USER -i ens18 -j DROP', '#ffb3a8']], 12) +
      note(116, 'Se mira antes que las reglas de Docker, y Docker no la toca.') + sub(140, 'La primera línea deja volver las respuestas. Sin ella, se quedan sin Internet.') + sub(164, 'Siempre con -i y la tarjeta de fuera: si no, cortas también lo de dentro.') + sub(188, 'Aquí el puerto ya está cambiado. El original: --ctorigdstport 8080.') + sub(212, 'Se pierden al reiniciar: guárdalas (netfilter-persistent).') + sub(236, 'Con el modo nftables de Docker 29 esta cadena no existe: se usan tablas propias.') + sub(260, 'Un cortafuegos delante del servidor evita todo esto.')),
  choque: () =>
    G.svg(262, 'La respuesta a la biblioteca se queda en el bridge de Docker',
      box(20, 40, 140, 'biblioteca', '172.18.5.20') + dark(250, 38, 140, 'el servidor', '', 46) + bar(470, 45, 150, '172.18.0.0/16', WARN, '#fbf0d8') + arrow(164, 50, 246, 50, OK, '') + arrow(394, 58, 466, 58, BAD) + ln('M246 70H190', BAD, '5 5') + G.bad(178, 74, 9) + G.t(430, 34, 'la respuesta', { s: 11.5, w: 700, c: BAD }) +
      note(126, 'La red más concreta gana, y la del bridge está enchufada.') + sub(150, 'Los de esa red dejan de llegar. Los demás, ni se enteran.') + darkCode(60, 164, 520, [['"default-address-pools": [{ "base": "10.200.0.0/16", "size": 24 }]', '#9fe0b5']], 12) + sub(224, 'En /etc/docker/daemon.json, desde el primer día. También pasa con las VPN.') + sub(246, 'Elige un trozo que no use nadie en la universidad.')),
  mtu: () =>
    G.svg(238, 'La red de Docker usa 1500 aunque la del servidor sea menor',
      cell(30, 24, 420, 'el contenedor manda 1500', { fill: '#fbe9e7', st: BAD }) + cell(30, 66, 380, 'por la VPN caben 1420', { fill: OKT, st: OK }) + `<path d="M412 14V106" stroke="${INK}" stroke-width="2" stroke-dasharray="4 4"/>` + G.bad(474, 39, 10) +
      note(136, 'Docker no copia la MTU de la tarjeta.') + sub(160, 'Va el ping, van las páginas pequeñas, y lo grande se cuelga.') + sub(184, 'Pasa con VPN, VXLAN y muchas nubes.') + sub(208, '«--opt com.docker.network.driver.mtu=1400» al crear la red.')),
  socket: () =>
    G.svg(238, 'Montar docker.sock dentro de un contenedor le da el control del servidor',
      box(30, 40, 150, 'un contenedor', undefined, BAD) + cell(260, 43, 150, 'docker.sock', { fill: '#fbe9e7', st: BAD }) + dark(490, 38, 130, 'el servidor', 'todo', 46) + arrow(184, 58, 256, 58, BAD) + arrow(414, 58, 486, 58, BAD) +
      note(122, 'Quien habla con Docker es administrador del servidor.') + sub(146, 'Puede crear un contenedor que lea todo el disco.') + sub(170, 'No lo montes porque sí, y no abras nunca el puerto 2375.') + sub(194, 'Para manejarlo desde lejos: «docker context» por SSH.')),
  averias: () =>
    G.svg(322, 'Tabla de averías de red en Docker',
      tbl(20, 14, [290, 310], [['lo que dice', 'qué suele ser'], ['ENOTFOUND, no conoce el nombre', 'otra red, la bridge, o está parado'], ['refused, desde otro contenedor', 'el puerto, o escucha en 127.0.0.1'], ['refused, desde fuera', 'no está publicado'], ['timed out, desde fuera', 'cortafuegos, o la red choca'], ['port is already allocated', 'otro contenedor, o el sistema'], ['502 en el proxy', 'el de detrás no contesta'], ['lo grande se cuelga', 'la MTU']], { h: 30, s: 11 }) +
      note(286, 'docker ps -a, docker logs, y probar desde dentro.') + sub(308, 'En ese orden, casi siempre basta.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Dentro del servidor', 'Nombres y puertos', 'Separar y juntar', 'Otras redes', 'Seguridad y averías'],
  items: [
    {
      id: 'espacio', sec: 0, t: 'Un programa con su propia red', s: 'No es una máquina virtual.',
      cap: 'Mismo núcleo, redes distintas.',
      b: `<p>Un contenedor es un <b>proceso del servidor</b> al que Linux le enseña una red solo para él: un <i>network namespace</i>. Tiene su tarjeta, sus rutas y sus puertos.</p>
      <p>No arranca un sistema entero, así que tarda milésimas y gasta poco. Pero la red funciona como la de cualquier máquina.</p>`,
      k: ['Un proceso, no un sistema.', 'Su red es suya.', 'Los puertos no se pisan.'],
      rel: ['veth', 'local'], les: 0, dg: DG.espacio,
    },
    {
      id: 'veth', sec: 0, t: 'docker0 y los veth', s: 'Un switch y sus cables, sin cables.',
      cap: 'Lo mismo que en Proxmox.',
      b: `<p>Al arrancar un contenedor, Docker crea un par <b>veth</b>: una punta dentro, que se llama <code>eth0</code>, y otra en el servidor, enchufada al bridge.</p>
      <p>El bridge de siempre es <code>docker0</code>, con la <code>172.17.0.1</code>. Esa dirección es la puerta de enlace de los contenedores.</p>`,
      k: ['veth: dos puntas.', 'docker0: el switch.', 'La .1 es la puerta.'],
      rel: ['espacio', 'salir'], les: 0, dg: DG.veth,
    },
    {
      id: 'salir', sec: 0, t: 'Salir a Internet', s: 'NAT, como en casa.',
      cap: 'MASQUERADE.',
      b: `<p>Las direcciones de Docker no existen fuera. Cuando un contenedor sale, el servidor cambia su dirección por la <b>suya</b>.</p>
      <p>Así salen todos sin configurar nada. La pega: desde fuera no se sabe <b>qué contenedor</b> ha sido.</p>`,
      k: ['Sale con la del servidor.', 'Sin configurar nada.', 'Para entrar, no vale.'],
      rel: ['publicar', 'veth'], les: 0, dg: DG.salir,
    },
    {
      id: 'cambia', sec: 0, t: 'La dirección no es fija', s: 'Se suelta al parar.',
      cap: 'La primera libre.',
      b: `<p>Docker reparte direcciones por orden: la primera que esté libre. Al parar un contenedor la <b>suelta</b>, y otro puede quedársela.</p>
      <p>Se puede fijar con <code>--ip</code> en una red tuya, pero casi nunca hace falta: para eso está el <b>nombre</b>.</p>`,
      k: ['Se reparte por orden.', 'Al parar, se pierde.', 'Usa nombres.'],
      rel: ['dns', 'propias'], les: 1, dg: DG.cambia,
    },
    {
      id: 'dns', sec: 1, t: 'El DNS de Docker', s: '127.0.0.11, dentro de cada contenedor.',
      cap: 'El nombre es el del contenedor.',
      b: `<p>En una red propia, cada contenedor pregunta a <code>127.0.0.11</code>. Contesta los nombres de sus compañeros de red, y lo demás lo pregunta fuera.</p>
      <p>En Compose el nombre es el del <b>servicio</b>. Si hay varias copias, devuelve la dirección de todas.</p>`,
      k: ['127.0.0.11.', 'Solo redes propias.', 'En Compose, el servicio.'],
      rel: ['propias', 'local'], les: 1, dg: DG.dns,
    },
    {
      id: 'propias', sec: 1, t: 'Una red propia, siempre', s: 'La bridge de siempre es para probar.',
      cap: 'Una línea de diferencia.',
      b: `<p>La red <code>bridge</code> sigue ahí por costumbre. No tiene nombres, y mezcla a <b>todos</b> los que no dicen otra cosa.</p>
      <p>Crea una red por proyecto. Los contenedores se encuentran por el nombre y quedan separados de los demás.</p>`,
      k: ['Una por proyecto.', 'Con nombres.', 'Separadas.'],
      rel: ['dns', 'aislar'], les: 1, dg: DG.propias,
    },
    {
      id: 'publicar', sec: 1, t: 'Publicar un puerto', s: '-p fuera:dentro.',
      cap: 'Un DNAT.',
      b: `<p><code>-p 8080:80</code> dice: lo que llegue al 8080 del servidor, al 80 del contenedor. Docker escribe la regla de NAT y la quita al parar.</p>
      <p>Sin <code>-p</code>, el contenedor funciona igual, pero <b>nadie de fuera</b> entra. <code>EXPOSE</code> en el Dockerfile solo es una nota: no abre nada.</p>`,
      k: ['Fuera : dentro.', 'Un puerto, un dueño.', 'EXPOSE no abre nada.'],
      rel: ['donde', 'ufw'], les: 2, dg: DG.publicar,
    },
    {
      id: 'donde', sec: 1, t: '¿Abierto para quién?', s: 'La dirección que va delante.',
      cap: 'Tres números, no dos.',
      b: `<p>Si no dices más, el puerto se abre en <b>todas</b> las tarjetas del servidor, incluida la de Internet.</p>
      <p>Con <code>127.0.0.1:5432:5432</code> solo entra quien ya está en el servidor. Para usarlo desde tu PC, un túnel: <code>ssh -L 5432:localhost:5432 servidor</code>.</p>`,
      k: ['Sin nada: para todos.', '127.0.0.1: el servidor.', 'Y un túnel SSH.'],
      rel: ['publicar', 'ufw'], les: 7, dg: DG.donde,
    },
    {
      id: 'escucha', sec: 1, t: 'Escuchar en 0.0.0.0', s: 'Publicado, en marcha, y no va.',
      cap: 'El fallo más repetido.',
      b: `<p>Muchos programas de desarrollo escuchan solo en <code>127.0.0.1</code>. En tu portátil da igual. En un contenedor, quiere decir que <b>solo se oye a sí mismo</b>.</p>
      <p>Hay que arrancarlo en <code>0.0.0.0</code>. No es más inseguro: quién entra lo decides con <code>-p</code>.</p>`,
      k: ['127.0.0.1: solo él.', '0.0.0.0: todos.', 'Míralo en los logs.'],
      rel: ['local', 'averias'], les: 3, dg: DG.escucha,
    },
    {
      id: 'local', sec: 1, t: 'localhost, en un contenedor', s: 'Cada uno tiene el suyo.',
      cap: 'Yo mismo.',
      b: `<p><code>localhost</code> es siempre <b>quien pregunta</b>. Si la aplicación busca la base de datos en localhost, la busca dentro de sí misma.</p>
      <p>Se llama a los demás por su nombre y con su puerto <b>de dentro</b>: <code>bd:5432</code>, aunque esté publicada en otro.</p>`,
      k: ['localhost: yo.', 'Los demás, por nombre.', 'Con el puerto de dentro.'],
      rel: ['escucha', 'dns'], les: 4, dg: DG.local,
    },
    {
      id: 'anfitrion', sec: 1, t: 'Llamar al servidor desde dentro', s: 'Cuando algo no está en un contenedor.',
      cap: 'host.docker.internal.',
      b: `<p>Si la base de datos está instalada en el servidor, y no en un contenedor, <code>localhost</code> no sirve. El nombre es <code>host.docker.internal</code>.</p>
      <p>Ese programa tiene que escuchar en algo más que <code>127.0.0.1</code>, y <b>ufw</b> tiene que dejar pasar a la red de Docker.</p>`,
      k: ['host-gateway en Linux.', 'Pasa por ufw.', 'No vale localhost.'],
      rel: ['local', 'ufw'], dg: DG.anfitrion,
    },
    {
      id: 'dosredes', sec: 2, t: 'Una red delante y otra detrás', s: 'Que cada uno vea lo justo.',
      cap: 'El de en medio, en las dos.',
      b: `<p>Un contenedor puede estar en <b>varias redes</b>. La aplicación está en la de la web y en la de los datos, y la web solo en la primera.</p>
      <p>Es la misma idea que separar por VLAN: si cae uno, que no arrastre a los demás.</p>`,
      k: ['Varias redes por contenedor.', 'El de en medio une.', 'Menos que ver.'],
      rel: ['aislar', 'interna'], les: 5, dg: DG.dosredes,
    },
    {
      id: 'aislar', sec: 2, t: 'Las redes no se ven entre ellas', s: 'Aunque estén en el mismo servidor.',
      cap: 'Docker lo corta.',
      b: `<p>El servidor tiene una pata en cada red y podría pasar paquetes de una a otra. Docker pone reglas para que <b>no lo haga</b>.</p>
      <p>Los nombres tampoco cruzan. Si dos contenedores tienen que hablarse, que compartan una red.</p>`,
      k: ['Ni nombre ni dirección.', 'Solo compartiendo red.', 'Dos proyectos, separados.'],
      rel: ['dosredes', 'propias'], les: 5, dg: DG.aislar,
    },
    {
      id: 'interna', sec: 2, t: 'Redes internal', s: 'Sin salida.',
      cap: '--internal.',
      b: `<p>Los de dentro se hablan, y no hay puerta de enlace: ni salen a Internet ni se les puede publicar un puerto.</p>
      <p>Va bien para bases de datos. Si alguien entra en una, no puede <b>sacar</b> los datos por ahí.</p>`,
      k: ['Sin puerta de enlace.', 'No se publica.', 'Para los datos.'],
      rel: ['dosredes', 'compose'], les: 5, dg: DG.interna,
    },
    {
      id: 'compose', sec: 2, t: 'Compose y sus redes', s: 'El proyecto entero en un archivo.',
      cap: 'docker compose up -d.',
      b: `<p>Cada servicio es un contenedor. Si no dices nada, van todos a <code>proyecto_default</code>, una red propia donde se llaman por el nombre del servicio.</p>
      <p>Si declaras redes, tienes que ponerlas <b>dos veces</b>: en el servicio que la usa, y abajo, en <code>networks</code>.</p>`,
      k: ['Una red por proyecto.', 'El servicio es el nombre.', 'Espacios, no tabuladores.'],
      rel: ['dns', 'proxy'], les: 6, dg: DG.compose,
    },
    {
      id: 'proxy', sec: 2, t: 'Un proxy delante', s: 'Muchas webs, un solo 443.',
      cap: 'Solo publica uno.',
      b: `<p>Diez webs no pueden usar todas el 443. Un <b>proxy inverso</b> lo publica, mira qué nombre pide el navegador, y pasa la petición al contenedor que toca.</p>
      <p>Los demás no publican nada. Si el de detrás no contesta, el proxy da un <b>502</b>.</p>`,
      k: ['Publica solo él.', 'Reparte por nombre.', '502: el de detrás.'],
      rel: ['publicar', 'averias'], dg: DG.proxy,
    },
    {
      id: 'host', sec: 3, t: 'Modo host', s: 'La red del servidor, tal cual.',
      cap: 'Sin NAT.',
      b: `<p>El contenedor no tiene red aparte: usa las tarjetas y los <b>puertos del servidor</b>. <code>-p</code> no hace nada.</p>
      <p>Es lo más rápido y lo menos separado. Vale para monitorización, VPN o programas con cientos de puertos.</p>`,
      k: ['Sin -p.', 'Los puertos se pisan.', 'ufw sí mira.'],
      rel: ['none', 'ufw'], les: 8, dg: DG.host,
    },
    {
      id: 'none', sec: 3, t: 'Modo none', s: 'Sin red.',
      cap: 'Solo localhost.',
      b: `<p>Hay tareas que no necesitan red: convertir un vídeo, comprobar un archivo que ha subido un estudiante.</p>
      <p>Con <code>--network none</code>, si ese archivo lleva algo malo, <b>no puede llamar a casa</b>.</p>`,
      k: ['Ni entra ni sale.', 'Para tareas sueltas.', 'Gratis y seguro.'],
      rel: ['host', 'interna'], les: 8, dg: DG.none,
    },
    {
      id: 'macvlan', sec: 3, t: 'macvlan e ipvlan', s: 'Un aparato más en la red.',
      cap: 'Con su MAC.',
      b: `<p>El contenedor se cuelga de la tarjeta del servidor y coge una dirección de <b>la red de verdad</b>. No hay NAT ni puertos publicados.</p>
      <p>No habla con su propio servidor, y necesita que la red admita <b>varias MAC</b> en un puerto. Con port security en el switch, te lo apagará.</p>`,
      k: ['Dirección de verdad.', 'No ve a su servidor.', 'Reserva un rango.'],
      rel: ['host', 'cual'], les: 9, dg: DG.macvlan,
    },
    {
      id: 'overlay', sec: 3, t: 'overlay: varios servidores', s: 'La misma red, repartida.',
      cap: 'VXLAN por debajo.',
      b: `<p>Con <b>Docker Swarm</b>, una red puede estar en varios servidores. Los contenedores se llaman por el nombre sin saber en cuál están.</p>
      <p>Entre los servidores hay que dejar pasar el <code>2377</code>, el <code>7946</code> y el <code>4789</code> de UDP.</p>`,
      k: ['Para Swarm.', 'VXLAN, UDP 4789.', 'Con uno, sobra.'],
      rel: ['cual', 'mtu'], dg: DG.overlay,
    },
    {
      id: 'ipv6', sec: 3, t: 'Docker e IPv6', s: 'Hay que pedirlo.',
      cap: '--ipv6.',
      b: `<p>Una red de Docker no tiene IPv6 si no la creas con <code>--ipv6</code>. Pero un puerto publicado <b>sí se abre</b> en la dirección IPv6 del servidor.</p>
      <p>Comprueba las dos cuando mires qué se ve desde fuera.</p>`,
      k: ['De fábrica, no.', 'Lo publicado, sí.', 'Comprueba las dos.'],
      rel: ['donde', 'cual'], dg: DG.ipv6,
    },
    {
      id: 'cual', sec: 3, t: '¿Qué red elijo?', s: 'Casi siempre, la misma.',
      cap: 'Una propia.',
      b: `<p>Empieza por una <b>red propia</b>, y publica solo la puerta de entrada.</p>
      <p>Si dudas entre <code>host</code> y <code>macvlan</code>, pregúntate qué necesitas: ¿muchos puertos, o una dirección aparte?</p>`,
      k: ['Red propia primero.', 'host: muchos puertos.', 'macvlan: otra dirección.'],
      rel: ['propias', 'macvlan'], dg: DG.cual,
    },
    {
      id: 'ufw', sec: 4, t: 'Docker y ufw', s: 'El cortafuegos que no se entera.',
      cap: 'Dos caminos distintos.',
      b: `<p>ufw vigila lo que va <b>para el servidor</b>. Lo publicado cambia de destino en el NAT, y a partir de ahí va para otro: pasa por <b>FORWARD</b>, donde ufw no manda.</p>
      <p>Por eso <code>ufw status</code> puede decir «todo cerrado» con una base de datos abierta. Comprueba siempre desde <b>otra máquina</b>.</p>`,
      k: ['Publicado: no lo ve.', 'Modo host: sí.', 'Prueba desde fuera.'],
      rel: ['duser', 'donde'], les: 7, dg: DG.ufw,
    },
    {
      id: 'duser', sec: 4, t: 'DOCKER-USER', s: 'Tu sitio para filtrar.',
      cap: 'Antes que las de Docker.',
      b: `<p>Docker borra y reescribe sus reglas cuando quiere. La cadena <code>DOCKER-USER</code> es la que <b>no toca</b>, y se mira primero.</p>
      <p>Es para limitar <b>quién</b> llega a lo publicado. Si no tiene que llegar nadie, es más fácil no publicarlo.</p>`,
      k: ['Docker no la toca.', 'Con -i y la tarjeta.', 'Orden: la primera.'],
      rel: ['ufw', 'donde'], les: 7, dg: DG.duser,
    },
    {
      id: 'choque', sec: 4, t: 'Cuando las redes chocan', s: '172.17, 172.18, 172.19…',
      cap: 'Alguien deja de llegar.',
      b: `<p>Docker coge subredes de <code>172.16.0.0/12</code> sin mirar si tu universidad las usa. Si coincide, el servidor deja de contestar <b>a esa gente</b>, y solo a esa.</p>
      <p>Se arregla dándole otra bolsa en <code>daemon.json</code> y volviendo a crear las redes.</p>`,
      k: ['Solo falla para algunos.', 'ip route lo enseña.', 'Cámbialo el primer día.'],
      rel: ['averias', 'veth'], les: 10, dg: DG.choque,
    },
    {
      id: 'mtu', sec: 4, t: 'La MTU de Docker', s: 'Lo pequeño pasa y lo grande no.',
      cap: '1500, pase lo que pase.',
      b: `<p>Las redes de Docker nacen con <b>1500</b>, aunque el servidor salga por una VPN donde caben 1420. Los paquetes grandes se pierden.</p>
      <p>Se pone al crear la red. La opción <code>mtu</code> de <code>daemon.json</code> solo vale para la bridge de siempre.</p>`,
      k: ['No la copia.', 'Se pone en cada red.', 'Sospecha con VPN.'],
      rel: ['overlay', 'averias'], dg: DG.mtu,
    },
    {
      id: 'socket', sec: 4, t: 'docker.sock es la llave', s: 'Quien lo tiene, manda.',
      cap: 'No lo repartas.',
      b: `<p>Hay programas que piden montar <code>/var/run/docker.sock</code>. Con eso pueden crear cualquier contenedor, y uno que lea <b>todo el disco</b> del servidor.</p>
      <p>Tampoco abras Docker por la red en el <code>2375</code>: no pide contraseña, y lo buscan sin parar.</p>`,
      k: ['Es ser administrador.', '2375, nunca.', 'De lejos, por SSH.'],
      rel: ['donde', 'duser'], dg: DG.socket,
    },
    {
      id: 'averias', sec: 4, t: '«El contenedor no va»', s: 'En marcha, qué dice, se ven.',
      cap: 'Tres preguntas.',
      b: `<p>Primero, si está <b>en marcha</b>. Luego, qué <b>dice</b>: el error casi siempre está en los registros. Después, si se <b>ven</b>, probando desde dentro del otro contenedor.</p>
      <p>Fíjate en la palabra: <i>not found</i> es el nombre, <i>refused</i> es el puerto, y <i>timed out</i> es el camino.</p>`,
      k: ['not found: el nombre.', 'refused: el puerto.', 'timed out: el camino.'],
      rel: ['escucha', 'choque'], les: 11, dg: DG.averias,
    },
  ],
};
