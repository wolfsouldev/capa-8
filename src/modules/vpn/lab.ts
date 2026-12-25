// Módulo 24: VPN, WireGuard e IPsec. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, pubKey } from '../../labs/vpn/store.svelte';
import { can, dstOf, handshake, running, safe, trip, tunnel, type Vpn, type What } from '../../engine/vpn';
import { owner, parseWg, pubOf } from '../../engine/wg';
import { ADDR, cli, file, good, ike, KEY, net, PF, RT1, RT2, RWG, S2S, SPLIT, tunIf, wgGood, type Opt, type PeerO } from '../../labs/vpn/scene';

const S = (o: Opt = {}) => () => net(o);
const N = () => G.S;
const ok = (a: string, b: string, w: What = 'ping') => can(N(), a, b, w);
const enc = (a: string, b: string, w: What = 'ping') => safe(N(), a, b, w);
const hs = (id: 'casa' | 'movil') => handshake(N(), id).ok;
const allows = (id: 'casa' | 'movil', ip: string) => { const w = running(N(), id); return !!w && !!owner(w, ip); };
const direct = (id: string) => { const t = trip(N(), id, '192.0.2.80', 'http'); return t.ok && !t.wg; };
const T = () => tunnel(N());
const peerIs = (id: 'vpn' | 'casa', of: 'vpn' | 'casa', ip: string) => { const c = parseWg(N().wg[id].conf); const k = pubKey(N(), of); return !!k && c.cfg.peers.some((p) => p.pub === k && p.allowed.some((a) => a.ip === ip)); };

const UP3 = ['vpn', 'casa', 'movil'] as ('vpn' | 'casa' | 'movil')[];
const WG: Opt = { wg: wgGood(), up: UP3, fwd: true, acl: ['wg'], r1: [PF, RWG] };
const casaWith = (allowed: string, x: Partial<PeerO> = {}) => (M: Vpn) => ({ ...wgGood()(M), casa: cli(M, 'casa', allowed, x) });
const BADSEDE: Opt = { ...WG, acl: ['wg', 'ike'], r1: [PF, RWG, ...S2S.r1], r2: [ike('r2', 'Yumuri-2025'), tunIf('r2'), ['ip route 10.34.10.0 255.255.255.0 Tunnel0', 'crypto ipsec transform-set default esp-aes esp-sha-hmac']] };
const INSIDE: Opt = { ...WG, fwd: false, r1: [PF], wg: (M) => ({ ...wgGood()(M), casa: cli(M, 'casa', '10.34.99.0/24', { ka: 25 }), vpn: file(M, 'vpn', { addr: ADDR.vpn, port: 51820 }, [{ of: 'casa', allowed: '10.34.99.20/32' }, { of: 'movil', allowed: '10.34.99.3/32' }]) }) };

export const LESSONS: Lesson[] = [
  {
    id: 's1', title: 'La Wi-Fi de una cafetería', th: 'spy', view: 'lab', setup: S({ ...WG, up: ['vpn'] }),
    intro: `<p>Un profesor quiere entrar desde una cafetería a una copia de Moodle que solo existe <b>dentro del campus</b>. Tiene dos problemas: desde Internet no se llega a una dirección privada, y en esa Wi-Fi puede haber alguien <b>mirando</b>.</p><p>Una <b>VPN</b> arregla los dos. El portátil mete cada paquete, cifrado, dentro de otro que sí puede cruzar Internet. Al llegar al campus lo abren y sigue su camino.</p>`,
    points: [['spy', 'En una Wi-Fi ajena, miran.'], ['lock', 'Un paquete dentro de otro.'], ['gw', 'Como si estuvieras allí.']],
    steps: [
      { t: 'Haz un ping del <b>portátil</b> a <b>Moodle</b>: su dirección es privada y no llega.', ok: () => gev.has('t-casa-moodle-ping-private'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'Pide <b>su web (http)</b> a <b>example.com</b>.', ok: () => gev.has('ok-casa-web-http'), where: 'lab', focus: '#vpdest,#vpwhat,#vpgo' },
      { t: 'En <b>Espía</b>, abre la trama roja: ahí están el usuario y la contraseña.', ok: () => gev.has('spy-cafe-plano-http'), where: 'spy', focus: '[data-fr="plano"][data-fr-reply="0"]' },
      { t: 'En el <b>Mapa</b>, pulsa <b>Conectar el portátil</b>. Está todo preparado.', ok: () => !!running(N(), 'casa'), where: 'lab', focus: '[data-con="casa"]' },
      { t: 'Pide ahora <b>su web</b> a <b>Moodle</b>.', ok: () => gev.has('ok-casa-moodle-http'), where: 'lab', focus: '#vpdest,#vpwhat,#vpgo' },
      { t: 'Vuelve a <b>Espía</b> y abre una de las tramas nuevas: solo letras sin sentido.', ok: () => gev.has('spy-cafe-wg-http'), where: 'spy', focus: '[data-fr="wg"][data-fr-what="http"]' },
    ],
    quiz: [
      { q: '¿Qué ve alguien en la Wi-Fi de la cafetería cuando la VPN está puesta?', opts: ['Nada en absoluto', 'Que hablas con la dirección pública del campus, cuándo y cuánto', 'Las páginas que abres en Moodle'], a: 1, why: 'El paquete de fuera se ve entero. Lo que no se entiende es lo de dentro.' },
      { q: '¿Por qué no llegaba el primer ping?', opts: ['Porque Moodle estaba apagado', 'Porque 10.34.30.20 es privada y en Internet no hay camino hasta ella', 'Por el cortafuegos'], a: 1, why: 'Ni siquiera llegó al campus: el proveedor lo tiró.' },
    ],
    outro: 'Ya sabes para qué sirve. Ahora la montas tú, empezando por las claves.',
  },
  {
    id: 's2', title: 'Dos claves por equipo', th: 'cert', view: 'wg', setup: S({ fwd: true, acl: ['wg'], r1: [PF, RWG] }),
    intro: `<p><b>WireGuard</b> no tiene usuarios ni contraseñas. Cada equipo tiene un <b>par de claves</b>: la <b>privada</b> se queda en él, y la <b>pública</b> se reparte. Un equipo se fía de aquellos cuya pública tiene apuntada.</p><p>Todo está en un fichero, <code>wg0.conf</code>, con un bloque <code>[Interface]</code> (yo) y un <code>[Peer]</code> por cada vecino.</p>`,
    points: [['lock', 'La privada no sale.'], ['cert', 'La pública se reparte.'], ['two', 'Un [Peer] por vecino.']],
    steps: [
      { t: 'En el fichero del <b>Portátil</b>, pulsa <b>Generar claves</b>.', ok: () => gev.has('gen-casa'), where: 'wg', focus: '[data-wg-tab="casa"],[data-gen]' },
      { t: 'Pasa al <b>Servidor</b> y genera las suyas.', ok: () => gev.has('gen-vpn'), where: 'wg', focus: '[data-wg-tab="vpn"],[data-gen]' },
      { t: 'En el servidor, pulsa <b>Añadir [Peer]: portátil</b> y termina la línea: <code>AllowedIPs = 10.34.99.2/32</code>.', ok: () => peerIs('vpn', 'casa', '10.34.99.2'), where: 'wg', focus: '[data-peer="casa"],[data-conf]' },
      { t: 'En el <b>Portátil</b>, añade al servidor con <code>AllowedIPs = 10.34.99.0/24</code> y <code>Endpoint = 203.0.113.2:51820</code>.', ok: () => peerIs('casa', 'vpn', '10.34.99.0') && !!parseWg(N().wg.casa.conf).cfg.peers[0]?.ep, where: 'wg', focus: '[data-wg-tab="casa"],[data-peer="vpn"],[data-conf]' },
      { t: 'Levanta <b>wg0</b> en los dos.', ok: () => hs('casa'), where: 'wg', focus: '[data-wg-up],[data-wg-tab]' },
      { t: 'En la terminal del portátil, <code>ping 10.34.99.1</code>: es el servidor, por dentro del túnel.', ok: () => gev.has('ok-casa-vpn'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'Un compañero te pide tu clave para darte de alta en su servidor. ¿Cuál le mandas?', opts: ['La privada', 'La pública', 'Las dos, por si acaso'], a: 1, why: 'Con la pública solo se puede comprobar que eres tú. Con la privada, hacerse pasar por ti.' },
      { q: '¿Cuántas claves privadas hay en el wg0.conf de un servidor con 20 clientes?', opts: ['Una, la suya', '21', 'Ninguna'], a: 0, why: 'La suya y 20 públicas, una por [Peer].' },
    ],
    outro: 'Se reconocen y se hablan. Pero de momento el túnel solo lleva de un extremo al otro.',
  },
  {
    id: 's3', title: 'AllowedIPs: qué entra en el túnel', th: 'filter', view: 'lab', setup: S({ ...WG, wg: casaWith('10.34.99.0/24', { ka: 25 }) }),
    intro: `<p><code>AllowedIPs</code> es la línea que más confunde, porque hace <b>dos trabajos</b>. Al enviar es una <b>tabla de rutas</b>: lo que vaya a esas redes se cifra para ese vecino. Al recibir es un <b>filtro</b>: de ese vecino solo se aceptan paquetes con esas direcciones.</p><p>Por eso en el portátil se ponen las redes del campus, y en el servidor, solo la dirección de cada portátil.</p>`,
    points: [['route', 'Al enviar, rutas.'], ['filter', 'Al recibir, filtro.'], ['ipnet', 'En el servidor, un /32.']],
    steps: [
      { t: 'Con el portátil conectado, haz un ping a <b>Moodle</b>. No llega, y el paquete <b>ni entra en el túnel</b>.', ok: () => gev.has('t-casa-moodle-ping-private'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'En su terminal, <code>ip route get 10.34.30.20</code>: sale por la cafetería.', ok: () => gev.has('ip-get'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En su <code>wg0.conf</code>, cambia los AllowedIPs por <code>10.34.0.0/16</code>.', ok: () => allows('casa', '10.34.30.20'), where: 'wg', focus: '[data-conf]' },
      { t: 'Repite el ping a <b>Moodle</b>.', ok: () => gev.has('ok-casa-moodle'), where: 'lab', focus: '#vpdest,#vpgo' },
      { t: 'Ahora el filtro. Cambia su <code>Address</code> a <code>10.34.99.7/24</code> y repite el ping: el servidor lo descifra… y lo tira.', ok: () => gev.has('t-casa-moodle-ping-allowed'), where: 'wg', focus: '[data-conf]' },
      { t: 'Devuélvele la suya, <code>10.34.99.2/24</code>.', ok: () => gev.has('t-casa-moodle-ping-allowed') && ok('casa', 'moodle'), where: 'wg', focus: '[data-conf]' },
    ],
    quiz: [
      { q: 'En el servidor, dos portátiles tienen AllowedIPs = 10.34.99.2/32. ¿Qué pasa?', opts: ['Se reparten el tráfico', 'Solo funciona el último que se escribió', 'WireGuard da un error'], a: 1, why: 'Una dirección es de un solo vecino. El último se la queda, y al otro le deja de ir sin ningún aviso.' },
      { q: 'En el servidor pones AllowedIPs = 0.0.0.0/0 a un portátil. ¿Es buena idea?', opts: ['Sí, así puede con todo', 'No: el servidor mandaría a ese portátil todo su tráfico, y le aceptaría cualquier dirección'], a: 1, why: 'En el servidor, cada cliente con su /32.' },
    ],
    outro: 'Dentro del túnel ya va lo que tiene que ir. Falta lo que pasa cuando sale por el otro lado.',
  },
  {
    id: 's4', title: 'Del servidor para dentro', th: 'route', view: 'lab', setup: S({ ...WG, fwd: false, r1: [PF] }),
    intro: `<p>El túnel acaba en el <b>servidor VPN</b>. Si el portátil quiere ir a Moodle, el servidor tiene que hacer de <b>router</b>: recibir un paquete que no es para él y pasarlo. Linux no lo hace si no se le dice.</p><p>Y queda la <b>vuelta</b>. Moodle contesta a <code>10.34.99.2</code>, una red que R1 no conoce. Es la avería más repetida de todas: llega, y la respuesta se pierde.</p>`,
    points: [['gw', 'El servidor hace de router.'], ['two', 'Ida y vuelta.'], ['route', 'R1 tiene que saberlo.']],
    steps: [
      { t: 'Ping del <b>portátil</b> al <b>servidor VPN</b>: va.', ok: () => gev.has('ok-casa-vpn'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'Ping a <b>Moodle</b>: se queda en el servidor.', ok: () => gev.has('t-casa-moodle-ping-nofwd'), where: 'lab', focus: '#vpdest,#vpgo' },
      { t: 'En <b>WireGuard</b>, abajo, marca que el servidor <b>reenvía</b>.', ok: () => N().fwd, where: 'wg', focus: '[data-fwd]' },
      { t: 'Repite el ping. Ahora llega a Moodle, pero la <b>respuesta</b> se pierde.', ok: () => gev.has('t-casa-moodle-ping-noback'), where: 'lab', focus: '#vpgo' },
      { t: 'En R1, añade la ruta a <code>10.34.99.0/24</code> por el servidor VPN, <code>10.34.30.5</code>.', ok: () => N().r1.routes.some((r) => r.net === '10.34.99.0' && r.via === '10.34.30.5'), where: 'wg', focus: '[data-rt-net="r1"],[data-rt-via="r1"],[data-rt-go="r1"]' },
      { t: 'Y otra vez el ping.', ok: () => gev.has('ok-casa-moodle'), where: 'lab', focus: '#vpgo' },
    ],
    quiz: [
      { q: 'No puedes tocar R1. ¿Cómo haces que Moodle conteste al portátil?', opts: ['No se puede', 'Que el servidor VPN enmascare: así Moodle ve la dirección del servidor, que sí conoce', 'Poniendo otra clave'], a: 1, why: 'Es la línea PostUp con MASQUERADE que sale en tantas guías. Va bien, pero Moodle deja de saber quién le llama.' },
      { q: 'El ping al servidor VPN va y el ping a Moodle no. ¿Qué descartas ya?', opts: ['Las claves y el Endpoint', 'El reenvío', 'La ruta de vuelta'], a: 0, why: 'Si hay ping por el túnel, el túnel está bien. El fallo está de ahí para dentro.' },
    ],
    outro: 'De la cafetería a Moodle, ida y vuelta. Hasta ahora R1 estaba preparado. ¿Y si no lo está?',
  },
  {
    id: 's5', title: 'Silencio', th: 'mute', view: 'lab', setup: S({ ...WG, acl: [], r1: [RWG], term: 'casa' }),
    intro: `<p>WireGuard <b>no contesta a desconocidos</b>. Si la clave está mal, si el puerto está cerrado o si el servidor está apagado, tú ves siempre lo mismo: nada. Está hecho a propósito, para que nadie sepa ni que hay una VPN.</p><p>El servidor está detrás de R1. Para que le lleguen las llamadas hacen falta dos cosas: que el <b>filtro</b> deje pasar <code>udp 51820</code> y que R1 lo <b>reenvíe</b> al servidor.</p>`,
    points: [['mute', 'Si algo falla, silencio.'], ['fw', 'Abrir udp 51820.'], ['nat', 'Y reenviarlo dentro.']],
    steps: [
      { t: 'Ping del <b>portátil</b> a <b>Moodle</b>: el saludo no tiene respuesta.', ok: () => gev.has('t-casa-moodle-ping-hs'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'En su terminal, <code>wg show</code>. No sale <b>latest handshake</b>: es la señal de que no se han saludado nunca.', ok: () => gev.has('wg-show-casa'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En <b>WireGuard</b>, abajo, deja pasar <code>udp 51820</code> en el filtro de R1.', ok: () => N().r1.acl.permit.includes('wg'), where: 'wg', focus: '[data-acl-p="wg"]' },
      { t: 'Prueba otra vez: ha cambiado el motivo, pero desde el portátil se ve igual.', ok: () => gev.has('sub-nopf'), where: 'lab', focus: '#vpgo' },
      { t: 'Marca que R1 <b>pase udp 51820 al servidor VPN</b>.', ok: () => N().r1.pf, where: 'wg', focus: '[data-pf]' },
      { t: 'Y ahora sí.', ok: () => gev.has('ok-casa-moodle'), where: 'lab', focus: '#vpgo' },
    ],
    quiz: [
      { q: 'wg show no enseña «latest handshake». ¿Dónde miras?', opts: ['AllowedIPs y rutas', 'Claves, Endpoint, puerto y filtro', 'El DNS'], a: 1, why: 'Sin saludo no hay túnel. Lo de AllowedIPs y las rutas viene después.' },
      { q: '¿Cómo compruebas con un escáner de puertos si hay un WireGuard en una IP?', opts: ['Con nmap sale como abierto', 'No se puede: no contesta a quien no conoce', 'Haciendo ping al 51820'], a: 1, why: 'Para quien no tiene una clave conocida, es como si no hubiera nada.' },
    ],
    outro: 'Con «latest handshake» ya sabes en qué mitad está la avería. Es el dato que más tiempo ahorra.',
  },
  {
    id: 's6', title: '¿Todo por el túnel, o solo el campus?', th: 'split', view: 'lab', setup: S({ ...WG }),
    intro: `<p>Con <code>AllowedIPs = 10.34.0.0/16</code> solo lo del campus va cifrado; el resto sale directo por la cafetería. Se llama <b>túnel dividido</b>. Es rápido y no carga al campus.</p><p>Con <code>0.0.0.0/0</code> va <b>todo</b>: hasta example.com se pide a través del campus. La Wi-Fi no ve nada, a cambio de dar más vuelta. Pero ojo, el túnel acaba en el campus: desde ahí, el paquete sigue <b>como cualquier otro</b>.</p>`,
    points: [['split', 'Dividido: solo el campus.'], ['lock', 'Completo: todo.'], ['warn', 'El túnel tiene un final.']],
    steps: [
      { t: 'Pide <b>su web</b> a <b>example.com</b> desde el portátil: va sin túnel.', ok: () => gev.has('ok-casa-web-plano'), where: 'lab', focus: '#vpfrom,#vpdest,#vpwhat,#vpgo' },
      { t: 'En su <code>wg0.conf</code>, pon <code>AllowedIPs = 0.0.0.0/0</code>.', ok: () => allows('casa', '192.0.2.80'), where: 'wg', focus: '[data-conf]' },
      { t: 'Pídela otra vez. Mira desde qué dirección la ven ahora.', ok: () => gev.has('ok-casa-web-wg'), where: 'lab', focus: '#vpgo' },
      { t: 'En <b>Espía</b>, en la cafetería, abre una trama cifrada.', ok: () => gev.has('spy-cafe-wg-http'), where: 'spy', focus: '[data-fr="wg"][data-fr-what="http"]' },
      { t: 'Escucha ahora <b>en Internet</b> y abre la que se lee: es el tramo de R1 a la web.', ok: () => gev.has('spy-net-plano-http'), where: 'spy', focus: '[data-tap="net"],[data-fr="plano"]' },
    ],
    quiz: [
      { q: 'Con la VPN completa puesta entras en una web por http. ¿Va seguro tu usuario?', opts: ['Sí, todo va cifrado', 'Solo hasta el campus: de ahí a la web se lee', 'No, en ningún tramo'], a: 1, why: 'La VPN cifra hasta donde acaba el túnel. Para el resto está https.' },
      { q: 'Una VPN comercial de las que se anuncian, ¿qué hace de verdad?', opts: ['Te vuelve anónimo', 'Quien veía tu tráfico deja de verlo, y pasa a verlo la empresa de la VPN', 'Acelera Internet'], a: 1, why: 'Cambias de quién te fías. A veces compensa y a veces no.' },
    ],
    outro: 'Para trabajar suele bastar el dividido. En una Wi-Fi de la que no te fías, el completo.',
  },
  {
    id: 's7', title: 'Que no se olviden de ti', th: 'clock', view: 'lab', setup: S({ ...WG, wg: wgGood(SPLIT, {}) }),
    intro: `<p>El portátil está detrás del NAT de la cafetería. Ese router deja entrar las respuestas porque <b>recuerda</b> que él preguntó antes. Si pasa un minuto sin que diga nada, se olvida, y desde el campus ya no hay forma de llamarle.</p><p>Para eso está <code>PersistentKeepalive = 25</code>: un paquete vacío cada 25 segundos, y el hueco del NAT sigue abierto.</p>`,
    points: [['nat', 'El NAT olvida.'], ['clock', 'Uno vacío cada 25 s.'], ['bell', 'Solo si te tienen que llamar.']],
    steps: [
      { t: 'Haz un ping del <b>PC del aula</b> al <b>portátil</b>: el servidor no lo encuentra.', ok: () => gev.has('t-aula-casa-ping-sleep'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'En el <code>wg0.conf</code> del portátil, al final, dentro de su [Peer], añade <code>PersistentKeepalive = 25</code>.', ok: () => (running(N(), 'casa')?.peers[0]?.ka ?? 0) > 0, where: 'wg', focus: '[data-conf]' },
      { t: 'Repite el ping desde el aula.', ok: () => gev.has('ok-aula-casa'), where: 'lab', focus: '#vpgo' },
      { t: 'Y ahora, del <b>móvil</b> al <b>portátil</b>. Van los dos por el servidor.', ok: () => gev.has('ok-movil-casa'), where: 'lab', focus: '#vpfrom,#vpgo' },
    ],
    quiz: [
      { q: '¿En qué lado se pone el PersistentKeepalive?', opts: ['En el que está detrás de un NAT', 'En el servidor, que tiene IP pública', 'En los dos siempre'], a: 0, why: 'Es su NAT el que hay que mantener despierto.' },
      { q: 'El portátil pasa de la Wi-Fi al 4G del móvil, y su IP de fuera cambia. ¿Qué hace WireGuard?', opts: ['Hay que volver a conectar', 'Nada: el servidor aprende la dirección nueva con el siguiente paquete', 'Pide otra vez la contraseña'], a: 1, why: 'Reconoce a cada uno por su clave, no por su IP. Se llama roaming.' },
    ],
    outro: 'Acceso remoto, terminado. Ahora, unir dos edificios enteros sin que los PC se enteren.',
  },
  {
    id: 's8', title: 'Una sede, y un túnel que se lee', th: 'spy', view: 'lab', setup: S({ acl: ['gre'], r1: [tunIf('r1', false), RT1] }),
    intro: `<p>La sede de Cárdenas tiene su red, <code>10.35.10.0/24</code>, y su router, R2. En vez de poner una VPN en cada PC, el túnel lo hacen <b>los dos routers</b>. Se llama <b>sitio a sitio</b>.</p><p>Empezamos por el túnel más sencillo de Cisco, <b>GRE</b>: mete un paquete dentro de otro, y ya. R1 está hecho; falta R2.</p>`,
    points: [['stick', 'Lo hacen los routers.'], ['route', 'Una ruta por Tunnel0.'], ['spy', 'Envolver no es cifrar.']],
    steps: [
      { t: 'Ping del <b>PC de la sede</b> a <b>Moodle</b>: R2 lo manda a Internet, y ahí muere.', ok: () => gev.has('t-sede-moodle-ping-private'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'En <b>IPsec</b>, en R2, pulsa <b>Crear Tunnel0</b> y ponle de destino la pública de R1, <code>203.0.113.2</code>.', ok: () => N().r2.tun.dst === '203.0.113.2', where: 'ipsec', focus: '[data-tun-new="r2"],[data-dst="r2"],[data-dst-go="r2"]' },
      { t: 'Añade en R2 la ruta a <code>10.34.0.0/16</code> por <code>Tunnel0</code>.', ok: () => N().r2.routes.some((r) => r.net === '10.34.0.0' && r.dev === 'Tunnel0'), where: 'ipsec', focus: '[data-rt-net="r2"],[data-rt-via="r2"],[data-rt-go="r2"]' },
      { t: 'Pide desde la sede <b>su web</b> a <b>Moodle</b>. Funciona.', ok: () => gev.has('ok-sede-moodle-http'), where: 'lab', focus: '#vpfrom,#vpdest,#vpwhat,#vpgo' },
      { t: 'En <b>Espía</b>, escucha <b>en Internet</b> y abre una trama GRE.', ok: () => gev.has('spy-net-gre-http'), where: 'spy', focus: '[data-tap="net"],[data-fr="gre"][data-fr-reply="0"]' },
    ],
    quiz: [
      { q: '¿Qué hace un túnel GRE sin más?', opts: ['Cifra', 'Une dos redes como si hubiera un cable, a la vista de todos', 'Traduce direcciones'], a: 1, why: 'Por eso casi nunca va solo: se le pone IPsec encima.' },
    ],
    outro: 'Las dos redes están unidas y cualquiera puede leer lo que se dicen. Falta el candado.',
  },
  {
    id: 's9', title: 'IPsec: ponerle el candado', th: 'lock', view: 'ipsec', setup: S({ acl: ['ike', 'esp'], r1: S2S.r1, r2: [tunIf('r2', false), RT2], term: 'r1' }),
    intro: `<p><b>IPsec</b> trabaja en dos fases. En la <b>fase 1</b> (IKEv2) los routers se reconocen, aquí con una <b>clave compartida</b>, y acuerdan cómo hablar en secreto. En la <b>fase 2</b> acuerdan cómo cifrar los datos, que viajan en paquetes <b>ESP</b>.</p><p>R1 ya está puesto, con la clave <code>${KEY}</code>. R2 sigue con el GRE de antes.</p>`,
    points: [['shake', 'Fase 1: reconocerse.'], ['lock', 'Fase 2: cifrar.'], ['two', 'Los dos, lo mismo.']],
    steps: [
      { t: 'Ping de la <b>sede</b> a <b>Moodle</b>: un lado cifra y el otro no. No se entienden.', ok: () => gev.has('t-sede-moodle-ping-tun'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'En <b>IPsec</b>, cambia lo que hace R2 a <b>IPsec: envuelve y cifra</b>.', ok: () => N().r2.tun.mode === 'ipsec' && N().r2.tun.prot, where: 'ipsec', focus: '[data-kind="r2"]' },
      { t: `Pon en R2 la clave compartida: <code>${KEY}</code>.`, ok: () => N().r2.cry.psk === N().r1.cry.psk && T().sa, where: 'ipsec', focus: '[data-psk="r2"],[data-psk-go="r2"]' },
      { t: 'Pide desde la sede <b>su web</b> a <b>Moodle</b>.', ok: () => gev.has('ok-sede-moodle-http'), where: 'lab', focus: '#vpfrom,#vpdest,#vpwhat,#vpgo' },
      { t: 'En <b>Espía</b>, en Internet, abre una trama <b>ESP</b>.', ok: () => gev.has('spy-net-esp-http'), where: 'spy', focus: '[data-tap="net"],[data-fr="esp"]' },
      { t: 'En la terminal de R1, <code>show crypto ipsec sa</code>: cuenta los que cifra (encaps) y los que descifra (decaps).', ok: () => gev.has('show-ipsec-r1'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: '¿Qué viaja en los paquetes ESP?', opts: ['La negociación', 'Los datos, ya cifrados', 'Las claves'], a: 1, why: 'La negociación va aparte, por udp 500 (o 4500 si hay NAT).' },
      { q: 'El PC de la sede, ¿sabe que hay una VPN?', opts: ['Sí, tiene su cliente', 'No: manda sus paquetes a R2, como siempre'], a: 1, why: 'Es la gracia del sitio a sitio: se configura una vez, en los routers.' },
    ],
    outro: 'La misma ruta, el mismo túnel y ahora nadie lee nada. Lo difícil de IPsec viene cuando no se levanta.',
  },
  {
    id: 's10', title: '¿En qué fase falla?', th: 'scan', view: 'ipsec', setup: S({ acl: ['ike'], r1: [...S2S.r1, ['crypto ikev2 proposal default', 'group 14', 'crypto ipsec transform-set default esp-aes 256 esp-sha256-hmac']], r2: S2S.r2, term: 'r1' }),
    intro: `<p>IPsec tiene muchas piezas y todas deben coincidir. Pero falla <b>por orden</b>, y eso ayuda. Si no hay fase 1, mira la clave, el cifrado de IKE y <code>udp 500</code>. Si hay fase 1 y no fase 2, el cifrado de los datos.</p><p>¿Y si están las dos y no pasa nada? Entonces mira los contadores: si cifras y <b>no descifras nada</b>, alguien está tirando el ESP. O faltan rutas.</p>`,
    points: [['shake', 'Fase 1: clave y grupo.'], ['lock', 'Fase 2: transform-set.'], ['filter', 'Datos: ESP y rutas.']],
    steps: [
      { t: 'Ping de la <b>sede</b> a <b>Moodle</b>. Falla en la fase 1: ¿qué no coincide?', ok: () => gev.has('sub-ike'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'En <b>IPsec</b>, iguala el <b>grupo DH</b> de los dos routers.', ok: () => T().ike, where: 'ipsec', focus: '[data-group="r1"]' },
      { t: 'La fase 1 ya está en verde. Iguala el cifrado de la <b>fase 2</b>.', ok: () => T().sa, where: 'ipsec', focus: '[data-ts="r1"]' },
      { t: 'Haz un ping del <b>PC del aula</b> al <b>PC de la sede</b>. Sigue sin ir.', ok: () => gev.has('sub-acl-esp'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'En la terminal de R1, <code>show crypto ipsec sa</code>: encaps sube y <b>decaps está a cero</b>.', ok: () => gev.has('show-ipsec-r1'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Deja pasar <b>ESP</b> en el filtro de R1 y repite el ping.', ok: () => gev.has('ok-aula-sede'), where: 'ipsec', focus: '[data-acl-p="esp"]' },
    ],
    quiz: [
      { q: 'show crypto ikev2 sa dice READY, pero no hay ninguna SA de IPsec. ¿Qué miras?', opts: ['La clave compartida', 'El transform-set de los dos lados', 'El cable'], a: 1, why: 'READY es la fase 1 terminada: la clave está bien. Falla el acuerdo de la fase 2.' },
      { q: 'encaps: 240, decaps: 0. ¿Qué significa?', opts: ['Que el túnel no existe', 'Que yo mando y no me llega nada: el otro no contesta, o tiran su ESP por el camino', 'Que la clave está mal'], a: 1, why: 'Si la clave estuviera mal no habría SA y encaps no subiría.' },
    ],
    outro: 'Fase 1, fase 2, datos. Siempre en ese orden, y mirando los contadores.',
  },
  {
    id: 's11', title: 'De la cafetería a Cárdenas', th: 'chain', view: 'lab', setup: () => good({ wg: wgGood(SPLIT) }),
    intro: `<p>El profesor necesita ahora un fichero que está en la <b>sede</b>. No hace falta otra VPN: del portátil al campus se va con WireGuard, y del campus a la sede, con IPsec. Los paquetes pueden encadenar <b>un túnel detrás de otro</b>.</p><p>¿Y cuál elegir para cada cosa? WireGuard es más simple y va muy bien en portátiles y móviles. IPsec lo hablan todos los routers de todas las marcas.</p>`,
    points: [['chain', 'Un túnel tras otro.'], ['hosts', 'WireGuard: personas.'], ['stick', 'IPsec: edificios.']],
    steps: [
      { t: 'Ping del <b>portátil</b> al <b>PC de la sede</b>: sale por la cafetería y se pierde.', ok: () => gev.has('t-casa-sede-ping-private'), where: 'lab', focus: '#vpfrom,#vpdest,#vpgo' },
      { t: 'Añade la red de la sede a los AllowedIPs del portátil: <code>10.34.0.0/16, 10.35.0.0/16</code>.', ok: () => allows('casa', '10.35.10.15'), where: 'wg', focus: '[data-conf]' },
      { t: 'Repite el ping y sigue el paquete: se cifra, se abre, se vuelve a cifrar y se vuelve a abrir.', ok: () => gev.has('ok-casa-sede-wg+esp'), where: 'lab', focus: '#vpgo' },
      { t: 'En <b>Espía</b>, en Internet, abre una de <b>UDP 51820</b> y otra de <b>ESP</b>.', ok: () => gev.has('spy-net-wg') && gev.has('spy-net-esp'), where: 'spy', focus: '[data-tap="net"],[data-fr="wg"],[data-fr="esp"]' },
      { t: 'Y <b>en los servidores del campus</b>, abre una que se lea: entre los dos túneles va sin cifrar.', ok: () => gev.has('spy-campus-plano'), where: 'spy', focus: '[data-tap="campus"],[data-fr="plano"]' },
    ],
    quiz: [
      { q: 'Se pierde un portátil con la VPN configurada. ¿Qué haces?', opts: ['Cambiar las claves de todos', 'Quitar su [Peer] del servidor', 'Nada, está cifrado'], a: 1, why: 'Con eso su clave deja de valer al momento. A los demás no les afecta.' },
      { q: 'Alguien entra por la VPN. ¿Puede tocarlo todo?', opts: ['Sí, para eso es la VPN', 'Solo si nadie ha puesto filtros: la VPN abre la puerta, y el cortafuegos dice a qué habitaciones'], a: 1, why: 'Estar dentro no es tener permiso. Lo del módulo 19 vale igual para la red de la VPN.' },
    ],
    outro: 'Personas y edificios unidos por Internet, y sin que nadie lea nada. A los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'El móvil de guardia', th: 'cert', view: 'wg',
    setup: S({ ...WG, up: ['vpn', 'casa'], wg: (M) => ({ casa: cli(M, 'casa', SPLIT, { ka: 25 }), vpn: file(M, 'vpn', { addr: ADDR.vpn, port: 51820 }, [{ of: 'casa', allowed: '10.34.99.2/32' }]) }) }),
    brief: 'El portátil ya entra. Da de alta el <b>móvil</b> con la dirección <code>10.34.99.3</code>, sin estropear lo que hay.',
    hints: ['Genera primero las claves del móvil.', 'El servidor necesita un [Peer] más, con el /32 del móvil.', 'En el móvil: la pública del servidor, su Endpoint y las redes del campus.'],
    checks: [
      ['El servidor contesta al móvil', () => hs('movil')],
      ['El móvil llega a Moodle, cifrado', () => enc('movil', 'moodle')],
      ['El portátil sigue entrando', () => enc('casa', 'moodle')],
      ['Cada uno con su propia clave', () => { const a = running(N(), 'casa'), b = running(N(), 'movil'); return !!a && !!b && pubOf(a.priv) !== pubOf(b.priv); }],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Aquí no contesta nadie', th: 'mute', view: 'wg', setup: S({ ...WG, wg: casaWith(SPLIT, { ep: '203.0.113.2:51280', ka: 25 }) , r1: [PF, RWG] }),
    brief: 'Ayer iba. Alguien ha «ordenado» el fichero del portátil, y ahora hay silencio. El móvil entra bien.',
    hints: ['Si el móvil entra, el servidor y R1 están bien.', 'Compara los dos ficheros, el del portátil y el del móvil, número a número.'],
    checks: [
      ['El servidor contesta al portátil', () => hs('casa')],
      ['El portátil llega a Moodle, cifrado', () => enc('casa', 'moodle')],
      ['El móvil sigue entrando', () => enc('movil', 'moodle')],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Se saludan, pero no llego', th: 'route', view: 'lab', setup: S(INSIDE),
    brief: 'El portátil se conecta, y <code>wg show</code> enseña el saludo. Pero no se llega a nada, ni al propio servidor. Hay cuatro cosas mal, una detrás de otra.',
    hints: ['Con saludo, las claves y el puerto están bien. Mira AllowedIPs, en los dos lados.', 'Después, el reenvío del servidor.', 'Y la vuelta: ¿sabe R1 dónde está 10.34.99.0/24?'],
    checks: [
      ['El portátil llega al servidor VPN', () => ok('casa', 'vpn')],
      ['Llega a Moodle', () => enc('casa', 'moodle')],
      ['Llega al PC del aula', () => enc('casa', 'aula')],
      ['Y Moodle ve su dirección de verdad, 10.34.99.2', () => { const d = dstOf(N(), 'moodle')!; const t = trip(N(), 'casa', d, 'ping'); return t.ok && t.seen === '10.34.99.2'; }],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'La cafetería usa mi red', th: 'overlap', view: 'lab', setup: S({ ...WG, lan: '10.34.30' }),
    brief: 'En esta cafetería la Wi-Fi reparte <code>10.34.30.0/24</code>, justo la red de servidores del campus. El túnel está levantado y al aula se llega, pero a Moodle no. No puedes cambiar la Wi-Fi ni el campus.',
    hints: ['El portátil cree que Moodle está en su propia Wi-Fi.', 'Entre dos rutas gana la más concreta. La de la Wi-Fi es un /24.', 'Puedes añadir más redes a AllowedIPs, separadas por comas.'],
    checks: [
      ['El portátil llega a Moodle por el túnel', () => enc('casa', 'moodle')],
      ['Y sigue llegando al aula', () => enc('casa', 'aula')],
      ['Lo que no es del campus sale directo, sin túnel', () => direct('casa')],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Unir la sede', th: 'stick', view: 'ipsec', setup: S({ ...WG, term: 'r1' }),
    brief: 'Cárdenas no tiene nada. Une las dos redes con un túnel <b>cifrado</b> entre R1 y R2, con la clave que quieras. Se tiene que llegar en los dos sentidos, y el portátil tiene que seguir entrando.',
    hints: ['Tunnel0 en los dos, cada uno apuntando a la pública del otro.', 'La misma clave y los mismos cifrados.', 'Una ruta en cada lado, y dos permisos en el filtro de R1: IKE y ESP.'],
    checks: [
      ['El túnel cifra', () => T().code === 'ok' && T().enc],
      ['La sede abre Moodle, cifrado', () => enc('sede', 'moodle', 'http')],
      ['El aula llega a la sede, cifrado', () => enc('aula', 'sede')],
      ['El portátil sigue entrando', () => enc('casa', 'moodle')],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'La sede se ha caído', th: 'broken', view: 'ipsec', setup: S({ ...BADSEDE, term: 'r1' }),
    brief: 'Cambiaron el router de Cárdenas y lo configuraron deprisa. El túnel no se levanta. Cuando arregles una cosa aparecerá la siguiente: son cuatro.',
    hints: ['Por orden: fase 1, fase 2, datos, rutas.', 'En show logging sale el motivo de cada fallo.', 'Al final, ¿a qué redes del campus sabe ir R2?'],
    checks: [
      ['La fase 1 está bien', () => T().ike],
      ['La fase 2 también', () => T().sa],
      ['El aula y la sede se ven', () => enc('aula', 'sede') && enc('sede', 'aula')],
      ['La sede abre Moodle', () => enc('sede', 'moodle', 'http')],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'Todo desde cero', th: 'build', view: 'wg', setup: S({ acl: [], term: 'r1' }),
    brief: 'No hay nada puesto. El <b>portátil</b> entra al campus, y el resto lo saca directo. El <b>móvil</b> lo manda <b>todo</b> por el túnel. La <b>sede</b> está unida con cifrado. Y el portátil llega también a la sede.',
    hints: ['Empieza por WireGuard: claves, [Peer] en los dos lados, filtro, puerto, reenvío y ruta.', 'Portátil: 10.34.0.0/16 y 10.35.0.0/16. Móvil: 0.0.0.0/0.', 'Con la sede, lo mismo que en «Unir la sede».'],
    checks: [
      ['El portátil llega a Moodle, cifrado', () => enc('casa', 'moodle')],
      ['Y a example.com sin pasar por el túnel', () => direct('casa')],
      ['El móvil sale a Internet por el campus', () => { const t = trip(N(), 'movil', '192.0.2.80', 'http'); return t.ok && t.wg && t.seen === '203.0.113.2'; }],
      ['La sede y el campus se ven, cifrado', () => enc('sede', 'moodle', 'http') && enc('aula', 'sede')],
      ['El portátil llega a la sede', () => enc('casa', 'sede')],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'vacia', title: 'Sin nada', th: 'build', view: 'wg', desc: 'Ni claves, ni túneles, ni permisos. Móntalo como quieras.', make: S({ acl: [] }) },
  { id: 'bien', title: 'Todo unido', th: 'chain', view: 'lab', desc: 'El portátil, el móvil y la sede, cada uno con su túnel cifrado.', make: () => good() },
  { id: 'claro', title: 'Un túnel que se lee', th: 'spy', view: 'lab', desc: 'La sede unida con GRE, sin cifrar. Pide la web de Moodle desde allí y mira en Espía.', make: S({ acl: ['gre'], r1: [tunIf('r1', false), RT1], r2: [tunIf('r2', false), RT2] }) },
  { id: 'silencio', title: 'Silencio', th: 'mute', view: 'lab', desc: 'WireGuard levantado en todas partes, y R1 sin abrir el puerto.', make: S({ ...WG, acl: [], r1: [RWG] }) },
  { id: 'choque', title: 'La misma red', th: 'overlap', view: 'lab', desc: 'La Wi-Fi de la cafetería usa las direcciones de los servidores del campus.', make: S({ ...WG, lan: '10.34.30' }) },
  { id: 'averias', title: 'La sede, averiada', th: 'broken', view: 'ipsec', desc: 'Cuatro fallos en el túnel de Cárdenas, uno en cada fase.', make: S(BADSEDE) },
];
