// Módulo 23: IPv6. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev } from '../../labs/ipv6/store.svelte';
import { browse, can, hv, ifc, trip, dstOf, type Seg, type What } from '../../engine/v6';
import { net, good, C, CAMPUS, type Opt } from '../../labs/ipv6/scene';

const S = (o: Opt = {}) => () => net(o);
const N = () => G.S;
const any = (...e: string[]) => e.some((x) => gev.has(x));
const has = (i: Seg, ip: string, len = 64) => ifc(N(), i).addrs.some((a) => a.ip === ip && a.len === len);
const got = (h: string) => hv(N(), h).addrs.length > 0;
const ok = (a: string, b: string, w: What = 'ping') => can(N(), a, b, w);
const res = (a: string, b: string, w: What) => { const d = dstOf(N(), b); return d ? trip(N(), a, d, w).res : 'noaddr'; };
const IN = ['aula', 'movil', 'profe', 'moodle'];
const inner = () => IN.every((a) => IN.every((b) => a === b || ok(a, b)));
const PC = ['aula', 'movil', 'profe'];
const line = (f: (a: { act: string; est?: boolean; port?: number; type?: string }) => boolean) => { const L = N().acls.find((a) => a.name === ifc(N(), 'g3').fin); return !!L?.aces.some((a) => a.act === 'permit' && f(a)); };
const shut = () => PC.every((h) => res('casa', h, 'ssh') !== 'ok') && res('casa', 'moodle', 'ssh') !== 'ok' && res('casa', 'dns', 'ssh') !== 'ok';
const safe = () => got('aula') && got('profe') && shut();
const byName = (h: string) => { const b = browse(N(), h, 'example.com'); return b.ok && b.via === 'v6' && b.dns === 'v6'; };

const NOADDR = ['interface g0/0', 'no ipv6 address 2001:db8:34:10::1/64', 'ipv6 address 2001:db8:34:10::1/80', 'interface g0/1', 'ipv6 nd ra suppress all', 'interface g0/2', 'no ipv6 address 2001:db8:34:30::1/64', 'ipv6 address 2001:db8:34:30::2/64'];
const ONLYDHCP = ['ipv6 dhcp pool AULAS', 'address prefix 2001:db8:34:10::/64', 'interface g0/0', 'ipv6 nd managed-config-flag', 'ipv6 nd prefix default no-autoconfig', 'ipv6 dhcp server AULAS'];
const ODD: Opt = { r1: [...CAMPUS, C.rdnss, C.fw, ['ipv6 access-list DE-FUERA', 'deny ipv6 any any', 'interface g0/1', 'no ipv6 address 2001:db8:34:20::1/64', 'ipv6 address fd34:db8:34:20::1/64']], sw: ['interface gi0/1', 'ipv6 nd raguard'], rogue: true };

export const LESSONS: Lesson[] = [
  {
    id: 's1', title: '128 bits sin perderse', th: 'bits', view: 'dir', setup: S(),
    intro: `<p>Las direcciones IPv4 se acabaron. IPv6 tiene <b>128 bits</b>: ocho grupos de cuatro cifras hexadecimales, separados por dos puntos. Escribirla entera cansa, así que se acorta con <b>dos reglas</b>.</p><p>Una: fuera los ceros <b>a la izquierda</b> de cada grupo. Dos: una sola vez, los grupos seguidos que valen cero se cambian por <code>::</code>.</p>`,
    points: [['bits', 'Ocho grupos de cuatro.'], ['mask', 'Ceros de la izquierda, fuera.'], ['sum', 'Un solo «::».']],
    steps: [
      { t: 'En <b>Practica</b>, acorta la primera dirección.', ok: () => gev.has('ex-corta-1'), where: 'dir', focus: '[data-ex-in],[data-ex-go]' },
      { t: 'Arriba, en <b>Despieza una dirección</b>, escribe <code>2001:db8::34::1</code>, con dos «::», y lee por qué no vale.', ok: () => gev.has('dir-two'), where: 'dir', focus: '[data-dir]' },
      { t: 'Acorta dos más. Ojo: los ceros de la <b>derecha</b> no se tocan.', ok: () => gev.has('ex-corta-3'), where: 'dir', focus: '[data-ex-next],[data-ex-in]' },
      { t: 'Ahora al revés: en <b>Alargar</b>, escribe dos enteras.', ok: () => gev.has('ex-larga-2'), where: 'dir', focus: '[data-ex-mode="larga"],[data-ex-in]' },
    ],
    quiz: [
      { q: '¿Cuál es la forma corta de 2001:0db8:0000:0010:0000:0000:0000:0001?', opts: ['2001:db8::1::1', '2001:db8:0:10::1', '2001:db8::10::1'], a: 1, why: 'Hay dos rachas de ceros. El «::» se queda con la más larga, y el otro grupo se escribe como 0.' },
      { q: '¿Por qué solo puede haber un «::»?', opts: ['Por estética', 'Porque con dos no se sabría cuántos ceros van en cada uno', 'Porque ocupa mucho'], a: 1, why: 'Con uno se cuentan los grupos que hay y se rellena hasta ocho.' },
    ],
    outro: 'Ya las lees. Lo siguiente es distinguirlas: por las primeras cifras se sabe para qué sirve cada una.',
  },
  {
    id: 's2', title: 'Por cómo empieza, sabes qué es', th: 'ipnet', view: 'dir', setup: S({ r1: CAMPUS, term: 'aula' }),
    intro: `<p>Un equipo con IPv6 tiene <b>varias direcciones a la vez</b>, y es normal. Cada una sirve para una cosa, y se distinguen por el principio.</p><p>Las que empiezan por <code>2</code> o <code>3</code> son <b>globales</b>. Las <code>fe80::</code>, de <b>enlace local</b>: las tienen todos, solo valen en su cable. Las <code>fd</code>, para dentro de casa. Y las <code>ff</code>, <b>multicast</b>: para un grupo.</p>`,
    points: [['route', '2 o 3: el mundo.'], ['cable', 'fe80: este cable.'], ['bcast', 'ff: un grupo.']],
    steps: [
      { t: 'Despieza <code>fe80::5054:ff:fe12:3410</code>: es la de enlace local del PC del aula.', ok: () => gev.has('dir-ll'), where: 'dir', focus: '[data-dir-ex]' },
      { t: 'En <b>Decir el tipo</b>, acierta cuatro.', ok: () => gev.has('ex-tipo-4'), where: 'dir', focus: '[data-ex-mode="tipo"],[data-ex-a],[data-ex-next]' },
      { t: 'En la terminal del <b>PC del aula</b>, haz <code>ping fe80::1</code>, la de R1. No le vale.', ok: () => gev.has('no-zone'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Todos los cables tienen un fe80, así que hay que decir por cuál: <code>ping fe80::1%eth0</code>.', ok: () => gev.has('ll-ok'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'Un PC solo tiene la dirección fe80::a1b2:c3ff:fed4:e5f6. ¿Qué puede hacer?', opts: ['Navegar', 'Hablar con los equipos de su mismo cable, y nada más', 'Nada'], a: 1, why: 'Los routers no reenvían las fe80::. Le falta una global.' },
      { q: '¿Cuál es el broadcast de IPv6?', opts: ['ff02::ff', 'No tiene: usa multicast', '2001::ffff'], a: 1, why: 'Lo más parecido es ff02::1, todos los equipos del cable, y se usa poco.' },
    ],
    outro: 'fe80 para el cable, 2 o 3 para el mundo. La primera sale sola; la segunda necesita un router que diga en qué red estás.',
  },
  {
    id: 's3', title: 'Encender IPv6 en las aulas', th: 'gw', view: 'lab', setup: S({ term: 'r1' }),
    intro: `<p>R1 funciona con IPv4 y de IPv6 no sabe nada. Le faltan dos cosas: una <b>dirección</b> en cada interfaz y la orden <code>ipv6 unicast-routing</code>.</p><p>Esa orden hace dos trabajos: <b>reenviar</b> paquetes IPv6 de un cable a otro y mandar <b>anuncios</b> (RA) por cada uno: «soy el router, y aquí el prefijo es este». Con eso los equipos se configuran solos.</p>`,
    points: [['gw', 'Una dirección por cable.'], ['bcast', 'R1 se anuncia.'], ['save', 'Los equipos, solos.']],
    steps: [
      { t: 'Haz un ping del <b>PC del aula</b> a <b>Moodle</b>: solo tiene su fe80, y no llega.', ok: () => gev.has('t-aula-moodle-ping-noaddr'), where: 'lab', focus: '#v6from,#v6dest,#v6go' },
      { t: 'En <b>Router</b>, añade a <b>Gi0/0</b> la dirección <code>2001:db8:34:10::1/64</code>.', ok: () => has('g0', '2001:db8:34:10::1'), where: 'panel', focus: '[data-if="g0"],[data-addr],[data-addr-go]' },
      { t: 'Marca <b>Reenviar IPv6 y mandar anuncios</b>. Mira abajo qué consiguen los equipos.', ok: () => N().ur, where: 'panel', focus: '[data-ur]' },
      { t: 'En el <b>Mapa</b>, prueba del <b>PC del aula</b> al <b>móvil</b>: ya se ven por sus direcciones globales.', ok: () => gev.has('ok-aula-movil'), where: 'lab', focus: '#v6from,#v6dest,#v6go' },
    ],
    quiz: [
      { q: 'R1 tiene direcciones IPv6 en sus interfaces, pero los PC no consiguen ninguna global. ¿Qué falta?', opts: ['Un servidor DHCP', 'ipv6 unicast-routing', 'NAT'], a: 1, why: 'Sin esa orden, R1 tiene IPv6 como un equipo más: ni reenvía ni manda RA.' },
    ],
    outro: 'Dos líneas y el aula entera tiene IPv6. ¿Cómo lo han hecho, si nadie les ha dado una dirección?',
  },
  {
    id: 's4', title: 'SLAAC: la dirección me la hago yo', th: 'build', view: 'lab', setup: S({ r1: [C.ur, C.aulas] }),
    intro: `<p>En IPv4 un servidor DHCP reparte y apunta. En IPv6 lo normal es <b>SLAAC</b>: el router dice el prefijo (los primeros 64 bits) y cada equipo pone <b>los otros 64</b>. Nadie lleva la cuenta: hay tantos que no se repiten, y por si acaso se pregunta.</p><p>El final se puede sacar de la <b>MAC</b> (EUI-64) o al <b>azar</b>. Lo primero es cómodo y chismoso: el mismo final en casa, en la universidad y en la cafetería.</p>`,
    points: [['scan', 'RS: ¿hay router?'], ['bcast', 'RA: este prefijo.'], ['mask', 'El resto lo pongo yo.']],
    steps: [
      { t: 'Pulsa <b>Enchufar</b> con el <b>PC del aula</b> y sigue los pasos.', ok: () => gev.has('plug-aula-ok'), where: 'lab', focus: '#v6pc,#v6plug' },
      { t: 'En <b>Vecinos</b>, abre la trama <b>RA</b>: lleva el prefijo, las banderas y la puerta de enlace.', ok: () => gev.has('nd-RA'), where: 'nd', focus: '[data-frame="RA"]' },
      { t: 'En el <b>Mapa</b>, pulsa el <b>PC del aula</b>. Compara el final de su dirección con su MAC: lleva un <code>ff:fe</code> en medio.', ok: () => gev.has('sel-aula'), where: 'lab', focus: '[data-node="aula"]' },
      { t: 'En su ficha, marca <b>Usar direcciones temporales</b>.', ok: () => gev.has('priv-on'), where: 'lab', focus: '[data-priv]' },
      { t: 'Pulsa <b>Un día después</b>: la temporal cambia, y la otra se queda.', ok: () => gev.has('rot'), where: 'lab', focus: '[data-rot]' },
    ],
    quiz: [
      { q: '¿Quién decide los últimos 64 bits con SLAAC?', opts: ['El router', 'El propio equipo', 'El servidor DHCPv6'], a: 1, why: 'El router solo dice el prefijo.' },
      { q: '¿Para qué sirven las direcciones temporales?', opts: ['Para ir más rápido', 'Para que no te puedan seguir por el final de tu dirección', 'Para ahorrar direcciones'], a: 1, why: 'Se usan para salir y cambian cada día o así.' },
    ],
    outro: 'El router pone la calle y tú el número. Para hablar con el vecino falta su MAC, y aquí no hay ARP.',
  },
  {
    id: 's5', title: 'Vecinos sin gritar', th: 'mac', view: 'lab', setup: S({ r1: CAMPUS, term: 'aula' }),
    intro: `<p>En el módulo 6, ARP preguntaba a gritos: «¿quién tiene esta IP?», y <b>todo el cable</b> tenía que escuchar. En IPv6 lo hace <b>NDP</b>, y con más tacto.</p><p>La pregunta (<b>NS</b>) va a un grupo multicast que sale de las <b>seis últimas cifras</b> de la dirección buscada: <code>ff02::1:ff</code> y esas seis. Casi siempre solo está ahí quien la tiene. Y contesta con un <b>NA</b>.</p>`,
    points: [['mac', 'NS: ¿quién la tiene?'], ['mute', 'Solo a su grupo.'], ['two', 'NA: yo, y mi MAC.']],
    steps: [
      { t: 'Haz un ping del <b>PC del aula</b> al <b>móvil</b>.', ok: () => gev.has('ok-aula-movil'), where: 'lab', focus: '#v6from,#v6dest,#v6go' },
      { t: 'En <b>Vecinos</b>, abre la trama <b>NS</b>. Mira la IP de destino y la MAC: empieza por <code>33:33</code>.', ok: () => gev.has('nd-NS'), where: 'nd', focus: '[data-frame="NS"]' },
      { t: 'Abre la <b>NA</b>: la respuesta, con la MAC.', ok: () => gev.has('nd-NA'), where: 'nd', focus: '[data-frame="NA"]' },
      { t: 'Haz ahora un ping del <b>PC del aula</b> a <b>Moodle</b>, que está en otra red.', ok: () => gev.has('ok-aula-moodle'), where: 'lab', focus: '#v6dest,#v6go' },
      { t: 'En su terminal, <code>ip -6 neigh</code>: Moodle no está. Está <code>fe80::1</code>, su puerta de enlace.', ok: () => gev.has('ip6-neigh'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: '¿A dónde manda la pregunta un equipo que busca a 2001:db8:34:30::20?', opts: ['A ff:ff:ff:ff:ff:ff', 'A ff02::1:ff00:20', 'A R1'], a: 1, why: 'Las seis últimas cifras de la dirección son 00:0020, y van detrás de ff02::1:ff.' },
      { q: 'La puerta de enlace de un PC es fe80::1. ¿Está mal?', opts: ['Sí, tendría que ser una global', 'No: el RA la da así, y basta con llegar al router por el cable', 'Solo vale para hacer ping'], a: 1, why: 'Y tiene una ventaja: aunque cambie el prefijo, la puerta sigue siendo la misma.' },
    ],
    outro: 'NDP hace de ARP, de descubrir el router y de comprobar repetidas. Ahora, repartir las redes.',
  },
  {
    id: 's6', title: 'Un /48 para ti solo', th: 'vlsm', view: 'panel', setup: S({ r1: [C.ur, C.aulas] }),
    intro: `<p>El proveedor ha dado al campus <code>2001:db8:34::/48</code>. De los 128 bits, 48 son suyos y 64 del equipo. Quedan <b>16 en medio</b>, el cuarto grupo entero: <b>65.536 subredes</b>.</p><p>Se acabó calcular máscaras: cada red es un <b>/64</b>, con dos equipos o con dos mil. Aquí el cuarto grupo copia el número de VLAN: 10 aulas, 20 profesores, 30 servidores.</p>`,
    points: [['split', 'El cuarto grupo, tuyo.'], ['vlsm', 'Siempre /64.'], ['vlan', 'Que diga algo.']],
    steps: [
      { t: 'En <b>Gi0/1</b>, añade <code>2001:db8:34:20::1/64</code>.', ok: () => gev.has('addr-g1-64'), where: 'panel', focus: '[data-if="g1"],[data-addr],[data-addr-go]' },
      { t: 'En <b>Gi0/2</b>, añade <code>2001:db8:34:30::1/64</code>.', ok: () => gev.has('addr-g2-64'), where: 'panel', focus: '[data-if="g2"],[data-addr],[data-addr-go]' },
      { t: 'Haz un ping del <b>PC del aula</b> a <b>Moodle</b>.', ok: () => gev.has('ok-aula-moodle'), where: 'lab', focus: '#v6from,#v6dest,#v6go' },
      { t: '¿Y si quieres «no desperdiciar»? En <b>Gi0/1</b>, pon la misma dirección con <code>/80</code> y mira qué le pasa al portátil del profesor.', ok: () => gev.has('addr-g1-80'), where: 'panel', focus: '[data-if="g1"],[data-addr],[data-addr-go]' },
      { t: 'Déjala como estaba, con <code>/64</code>.', ok: () => gev.has('addr-g1-80') && has('g1', '2001:db8:34:20::1') && got('profe'), where: 'panel', focus: '[data-addr],[data-addr-go]' },
    ],
    quiz: [
      { q: 'Una red de solo 5 impresoras. ¿Qué prefijo le pones?', opts: ['/125', '/64', '/29'], a: 1, why: 'SLAAC necesita 64 bits para el equipo. Y sobran direcciones: no hay nada que ahorrar.' },
      { q: '¿Cuántas subredes /64 caben en un /48?', opts: ['256', '65.536', '16'], a: 1, why: 'De 48 a 64 van 16 bits: 2 elevado a 16.' },
    ],
    outro: 'Un /64 por red y a otra cosa. Dentro del campus ya se ven todos: toca salir.',
  },
  {
    id: 's7', title: 'Salir a Internet sin NAT', th: 'route', view: 'lab', setup: S({ r1: [C.ur, C.lans], term: 'r1' }),
    intro: `<p>En el módulo 17, el NAT escondía a todo el campus detrás de una sola IP pública, porque no había para todos. Ahora <b>cada equipo tiene la suya</b>, y viaja con ella de punta a punta.</p><p>R1 solo necesita lo de siempre: una dirección en el cable del proveedor y una <b>ruta por defecto</b>, que aquí se escribe <code>::/0</code>.</p>`,
    points: [['nat', 'Sin traducir nada.'], ['route', '::/0: todo lo demás.'], ['warn', 'Y al revés, también.']],
    steps: [
      { t: 'Haz un ping del <b>PC del aula</b> a <b>example.com</b>: R1 no tiene ruta.', ok: () => gev.has('t-aula-web-ping-noroute'), where: 'lab', focus: '#v6from,#v6dest,#v6go' },
      { t: 'En <b>Router</b>, añade a <b>Gi0/3</b> la dirección <code>2001:db8:ffff:1::2/64</code>.', ok: () => has('g3', '2001:db8:ffff:1::2'), where: 'panel', focus: '[data-if="g3"],[data-addr],[data-addr-go]' },
      { t: 'Guarda la ruta por defecto hacia el proveedor, <code>2001:db8:ffff:1::1</code>.', ok: () => N().routes.some((r) => r.len === 0), where: 'panel', focus: '[data-nh],[data-route-go]' },
      { t: 'Repite el ping: llega y vuelve, con las mismas direcciones todo el camino.', ok: () => gev.has('ok-aula-web'), where: 'lab', focus: '#v6go' },
      { t: 'Ahora al revés: desde <b>Un PC en su casa</b>, entra por <b>ssh</b> al <b>PC del aula</b>.', ok: () => gev.has('ok-casa-aula-ssh'), where: 'lab', focus: '#v6from,#v6dest,#v6what,#v6go' },
    ],
    quiz: [
      { q: '¿Qué se pierde al quitar el NAT?', opts: ['Velocidad', 'Que, de rebote, nadie de fuera podía empezar una conexión', 'La salida a Internet'], a: 1, why: 'El NAT nunca fue un cortafuegos, pero tapaba. Ahora hay que poner uno de verdad.' },
      { q: '¿Cómo se escribe la ruta por defecto en IPv6?', opts: ['0.0.0.0/0', '::/0', 'ff00::/0'], a: 1, why: 'Cero bits fijos: vale para cualquier destino.' },
    ],
    outro: 'De punta a punta, como se pensó Internet. Pero cualquiera en su casa acaba de entrar en un PC del aula.',
  },
  {
    id: 's8', title: 'Un cortafuegos que no rompa nada', th: 'fw', view: 'lab', setup: S({ r1: CAMPUS, term: 'r1' }),
    intro: `<p>Se filtra lo que <b>entra</b> por el cable de Internet: las respuestas a lo que pidió alguien de dentro, sí; la web de Moodle, sí; lo demás, no.</p><p>Con una trampa. Mucha gente tira <b>todo el ICMP</b> «por seguridad». En IPv4 se aguantaba; en IPv6 no: los routers no trocean paquetes, y si uno no cabe avisan con un <b>Packet Too Big</b>. Sin ese aviso, las páginas se quedan a medias.</p>`,
    points: [['fw', 'Filtrar lo que entra.'], ['two', 'Las respuestas, sí.'], ['warn', 'ICMPv6 no se tira entero.']],
    steps: [
      { t: 'Desde <b>Un PC en su casa</b>, ssh al <b>PC del aula</b>: entra.', ok: () => gev.has('ok-casa-aula-ssh'), where: 'lab', focus: '#v6from,#v6dest,#v6what,#v6go' },
      { t: 'En <b>Router</b>, en el filtro, añade <b>respuestas TCP</b> y luego <b>TCP a un puerto</b>: hacia <code>2001:db8:34:30::20</code>, puerto <code>443</code>. Y marca <b>Puesto en Gi0/3</b>.', ok: () => line((a) => !!a.est) && line((a) => a.port === 443), where: 'panel', focus: '[data-f-what],[data-f-go],[data-fw-on]' },
      { t: 'Repite el ssh desde casa al <b>PC del aula</b>: ya no pasa.', ok: () => gev.has('t-casa-aula-ssh-acl'), where: 'lab', focus: '#v6go' },
      { t: 'Desde casa, abre <b>su web (443)</b> de <b>Moodle</b>. Conecta… y se queda a medias.', ok: () => gev.has('t-casa-moodle-web-ptb'), where: 'lab', focus: '#v6dest,#v6what,#v6go' },
      { t: 'Deja pasar <b>ICMPv6</b> de tipo <code>packet-too-big</code> y repite: la página carga.', ok: () => gev.has('ok-casa-moodle-web'), where: 'panel', focus: '[data-f-what],[data-f-type],[data-f-go]' },
    ],
    quiz: [
      { q: 'Una web por IPv6 conecta, pero no termina de cargar nunca. El ping va bien. ¿Qué sospechas?', opts: ['El DNS', 'Alguien tira los ICMPv6 Packet Too Big', 'Falta la ruta por defecto'], a: 1, why: 'Lo pequeño pasa y lo grande no: es el síntoma de siempre de un problema de MTU.' },
      { q: 'En una ACL de IPv6 de Cisco, ¿qué hay al final, aunque no lo veas?', opts: ['Solo deny ipv6 any any', 'permit de nd-na y nd-ns, y después deny', 'permit ipv6 any any'], a: 1, why: 'Si escribes tú el deny ipv6 any any, va antes que esos permit, y te cargas NDP.' },
    ],
    outro: 'Un filtro con cuatro líneas y todo funciona. Queda un cabo suelto: los nombres.',
  },
  {
    id: 's9', title: '¿Y el DNS quién me lo dice?', th: 'dns', view: 'lab', setup: S({ r1: CAMPUS, v4: false, term: 'r1' }),
    intro: `<p>Hemos apagado IPv4 para verlo claro. Los equipos tienen dirección y puerta, pero el RA de R1 no dice <b>qué DNS usar</b>. Con IPv4 encendido no se notaba: lo daba el DHCP de siempre.</p><p>Hay dos maneras. Una, la bandera <b>O</b> del RA: «lo demás, pídelo por <b>DHCPv6</b>». Otra, meter el DNS <b>en el propio RA</b> (RDNSS). Android solo entiende la segunda.</p>`,
    points: [['dns', 'Sin DNS no hay nombres.'], ['dhcp', 'O: pregunta por DHCPv6.'], ['hosts', 'Android: solo el RA.']],
    steps: [
      { t: 'Con el <b>PC del aula</b>, abre <b>example.com</b> por su nombre: no sabe a quién preguntar.', ok: () => gev.has('open-aula-example.com-no'), where: 'lab', focus: '#v6from,#v6web,#v6open' },
      { t: 'En <b>Router</b>, en <b>Gi0/0</b>, marca <b>Atender DHCPv6 aquí</b> y la bandera <b>O</b>. Vuelve a abrirla con el PC.', ok: () => gev.has('open-aula-example.com-v6'), where: 'panel', focus: '[data-pool],[data-ra-o]' },
      { t: 'Ábrela ahora con el <b>móvil</b>: sigue sin DNS.', ok: () => gev.has('open-movil-example.com-no'), where: 'lab', focus: '#v6from,#v6open' },
      { t: 'En <b>Gi0/0</b>, pulsa <b>Anunciar DNS</b> y prueba otra vez con el <b>móvil</b>.', ok: () => gev.has('open-movil-example.com-v6'), where: 'panel', focus: '[data-rdnss],[data-rdnss-go]' },
    ],
    quiz: [
      { q: '¿Qué pasa si quitas SLAAC y das las direcciones solo por DHCPv6?', opts: ['Nada, es lo mismo', 'Los Android se quedan sin IPv6', 'Va más rápido'], a: 1, why: 'Android no tiene cliente DHCPv6 para esto. En una red con móviles, SLAAC es obligatorio.' },
      { q: 'La bandera O de un RA significa…', opts: ['Pide la dirección por DHCPv6', 'Pide lo demás (como el DNS) por DHCPv6', 'Este router está apagado'], a: 1, why: 'M es para la dirección. O, para otros datos.' },
    ],
    outro: 'DNS en el RA para todos, y DHCPv6 si además lo necesitas. Volvamos a encender IPv4: así es el mundo real.',
  },
  {
    id: 's10', title: 'Doble pila', th: 'mix', view: 'lab', setup: S({ r1: [...CAMPUS, C.rdnss], term: 'aula' }),
    intro: `<p>No hay un día en que se apague IPv4 y se encienda IPv6. Conviven: cada equipo tiene <b>las dos</b>. Al abrir una web, el navegador pide al DNS el registro <b>A</b> (IPv4) y el <b>AAAA</b> (IPv6), y prueba primero IPv6.</p><p>Si en un cuarto de segundo no va, tira por IPv4 sin decir nada. Se llama <b>Happy Eyeballs</b>. Es comodísimo, y también tapa averías: IPv6 puede llevar roto meses sin que nadie se queje.</p>`,
    points: [['two', 'A y AAAA.'], ['clock', 'IPv6 primero.'], ['warn', 'IPv4 tapa los fallos.']],
    steps: [
      { t: 'Con el <b>PC del aula</b>, abre <b>example.com</b>: entra por IPv6.', ok: () => gev.has('open-aula-example.com-v6'), where: 'lab', focus: '#v6from,#v6web,#v6open' },
      { t: 'Abre <b>viejo.example</b>: solo tiene IPv4.', ok: () => gev.has('open-aula-viejo.example-v4'), where: 'lab', focus: '#v6web,#v6open' },
      { t: 'Rompe IPv6: en <b>Router</b>, quita la ruta <code>::/0</code>.', ok: () => gev.has('route-del'), where: 'panel', focus: '[data-route-del]' },
      { t: 'Abre otra vez <b>example.com</b>. Entra… por IPv4. ¿Lo habrías notado?', ok: () => gev.has('open-slow'), where: 'lab', focus: '#v6web,#v6open' },
      { t: 'En <b>Router</b>, abajo, apaga <b>IPv4</b> y abre <b>viejo.example</b>: ya no hay red que la salve.', ok: () => gev.has('open-viejo.example-no'), where: 'panel', focus: '[data-v4-on]' },
    ],
    quiz: [
      { q: '¿Cómo compruebas que IPv6 funciona de verdad en un equipo con las dos?', opts: ['Abriendo una web', 'Obligándolo: curl -6 o ping -6', 'Mirando si hay luz en el puerto'], a: 1, why: 'Abrir una web no demuestra nada: si IPv6 falla, entra por IPv4.' },
      { q: 'En una red solo IPv6, ¿cómo se llega a una web que solo tiene IPv4?', opts: ['No se puede', 'Con NAT64 y DNS64, que traducen', 'Con SLAAC'], a: 1, why: 'Es lo que hacen muchas operadoras de móvil.' },
    ],
    outro: 'Las dos a la vez, y vigilando que IPv6 vaya. Último peligro: los equipos se creen cualquier RA.',
  },
  {
    id: 's11', title: 'Un anuncio que no es tuyo', th: 'rogue', view: 'lab', setup: S({ r1: [...CAMPUS, C.rdnss], rogue: true, term: 'aula' }),
    intro: `<p>Los equipos hacen caso al router que se anuncia. ¿Y si se anuncia otro? Alguien ha enchufado un portátil en una <b>toma libre</b> del aula y manda sus propios RA, con <b>preferencia alta</b>.</p><p>Es el mismo ataque que el DHCP falso del módulo 8, y funciona aunque en tu red no uses IPv6: los PC lo traen encendido. El remedio está en el switch: <b>RA Guard</b>.</p>`,
    points: [['rogue', 'Se creen cualquier RA.'], ['spy', 'Todo pasa por él.'], ['guard', 'RA Guard en el puerto.']],
    steps: [
      { t: 'Haz un ping del <b>PC del aula</b> a <b>example.com</b> y mira por dónde pasa.', ok: () => gev.has('t-aula-web-ping-mitm'), where: 'lab', focus: '#v6from,#v6dest,#v6go' },
      { t: 'En la terminal del PC, <code>rdisc6 eth0</code>: contestan <b>dos</b> routers.', ok: () => any('rdisc6', 'ip6-r'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En <b>Router</b>, en <b>SW1</b>, pon RA Guard en la toma libre, <code>fa0/3</code>.', ok: () => N().guard.includes('fa0/3'), where: 'panel', focus: '[data-guard-p="fa0/3"]' },
      { t: 'Repite el ping: vuelve a salir por R1.', ok: () => gev.has('ok-aula-web'), where: 'lab', focus: '#v6go' },
      { t: 'Ponlo también en <code>fa0/1</code> y <code>fa0/2</code>. En <code>gi0/1</code> <b>no</b>: por ahí llegan los RA buenos.', ok: () => ['fa0/1', 'fa0/2', 'fa0/3'].every((p) => N().guard.includes(p)) && !N().guard.includes('gi0/1'), where: 'panel', focus: '[data-guard-p]' },
    ],
    quiz: [
      { q: 'Tu red es solo IPv4. ¿Te afecta un RA falso?', opts: ['No, no usamos IPv6', 'Sí: los equipos traen IPv6 encendido y le harán caso', 'Solo a los servidores'], a: 1, why: 'Y como IPv6 va primero, el tráfico se va por él.' },
      { q: '¿Qué pasa si pones RA Guard en el puerto donde está el router?', opts: ['Nada', 'Los equipos dejan de oír los RA buenos y se quedan sin IPv6', 'Va más seguro'], a: 1, why: 'El switch tira los RA que entran por ese puerto, vengan de quien vengan.' },
    ],
    outro: 'Direcciones, anuncios, vecinos, salida, filtro y vigilancia: ya puedes montar IPv6 en el campus. A los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Leer y escribir', th: 'bits', view: 'dir', setup: S(),
    brief: 'Sin pistas del laboratorio: acorta cuatro direcciones, escribe tres enteras y di el tipo de cinco. Y en algún momento, cinco seguidas sin fallar.',
    hints: ['Los ceros de la izquierda sobran; los de la derecha, no.', 'Con «::», cuenta los grupos que ves y completa hasta ocho.', 'Tipo: 2 o 3, global; fe80, de enlace; fd, local única; ff, multicast; ::1, uno mismo.'],
    checks: [
      ['Cuatro acortadas', () => gev.has('ex-corta-4')],
      ['Tres enteras', () => gev.has('ex-larga-3')],
      ['Cinco tipos', () => gev.has('ex-tipo-5')],
      ['Cinco seguidas sin fallar', () => gev.has('racha-5')],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'IPv6 en las tres redes', th: 'gw', view: 'panel', setup: S({ term: 'r1' }),
    brief: 'R1 está sin tocar. Pon IPv6 en aulas (<code>10</code>), profesores (<code>20</code>) y servidores (<code>30</code>), dentro de <code>2001:db8:34::/48</code>, para que se vean todos. R1 es siempre el <code>::1</code>.',
    hints: ['Una dirección /64 en Gi0/0, Gi0/1 y Gi0/2.', 'Y la orden que hace que R1 reenvíe y se anuncie.'],
    checks: [
      ['Cada red con su /64', () => has('g0', '2001:db8:34:10::1') && has('g1', '2001:db8:34:20::1') && has('g2', '2001:db8:34:30::1')],
      ['El PC, el móvil y el portátil tienen dirección global', () => PC.every(got)],
      ['Todos se ven, también con Moodle', inner],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Aquí nadie coge dirección', th: 'broken', view: 'panel', setup: S({ r1: [...CAMPUS, NOADDR] }),
    brief: 'Alguien ha «optimizado» R1. En las aulas no hay direcciones globales, al portátil del profesor tampoco le llega ninguna, y Moodle no contesta a nadie. Tres averías, una por red.',
    hints: ['En «Qué consiguen los equipos» sale el motivo de cada uno.', 'SLAAC solo sabe trabajar con un tamaño de prefijo.', 'Moodle tiene la puerta de enlace puesta a mano: 2001:db8:34:30::1. ¿La tiene R1?'],
    checks: [
      ['El PC y el móvil de las aulas tienen dirección global', () => got('aula') && got('movil')],
      ['El portátil del profesor, también', () => got('profe')],
      ['Moodle contesta a los tres', () => PC.every((h) => ok(h, 'moodle'))],
      ['Y todos salen a Internet', () => IN.every((h) => ok(h, 'web'))],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Nombres para todos', th: 'dns', view: 'panel', setup: S({ r1: [...CAMPUS, ONLYDHCP], v4: false }),
    brief: 'El campus se queda <b>sin IPv4</b>. En las aulas alguien puso las direcciones solo por DHCPv6, y nadie dice qué DNS usar. Haz que el PC, el móvil y el portátil abran <code>example.com</code> por su nombre. El DNS es <code>2001:db8:34:30::53</code>.',
    hints: ['El móvil es Android: ni dirección ni DNS por DHCPv6.', 'La bandera A del RA deja que se hagan la dirección solos.', 'El DNS dentro del anuncio sirve para todos. Y hace falta en las dos redes.'],
    checks: [
      ['El PC del aula abre example.com por IPv6', () => byName('aula')],
      ['El móvil, también', () => byName('movil')],
      ['Y el portátil del profesor', () => byName('profe')],
      ['Sin volver a encender IPv4', () => !N().v4],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Fuera, pero no del todo', th: 'fw', view: 'panel', setup: S({ r1: [...CAMPUS, C.rdnss], term: 'r1' }),
    brief: 'Sin NAT, desde cualquier casa se entra por ssh en los PC del campus. Pon un filtro en la entrada de Internet: de fuera solo se llega a la <b>web de Moodle</b>, y tiene que <b>cargar entera</b>. Lo de dentro, como siempre.',
    hints: ['Las respuestas a lo que pide el campus llevan established.', 'Si la página conecta y no carga, es que falta un aviso de ICMPv6.', 'No escribas deny ipv6 any any: ya está al final, y así no estorba a NDP.'],
    checks: [
      ['Desde casa se abre la web de Moodle, entera', () => ok('casa', 'moodle', 'web')],
      ['Por ssh no se entra en ningún equipo', safe],
      ['El campus sigue abriendo webs de fuera', () => IN.every((h) => ok(h, 'web', 'web'))],
      ['Y dentro se ven todos', inner],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Averías raras', th: 'scan', view: 'lab', setup: S({ ...ODD, term: 'r1' }),
    brief: 'Con IPv4 todo parece ir bien, y por eso nadie se queja. Pero IPv6 está mal: las aulas salen por quien no deben, los profesores tienen una dirección que en Internet no existe, y por el cable del proveedor no pasa nada. Arréglalo sin abrir el campus a los de fuera.',
    hints: ['En las aulas, mira qué puerto de SW1 tiene el RA Guard.', 'Una dirección que empieza por fd no sale del campus.', 'Mira la última línea del filtro. ¿Qué dos permisos invisibles van después?'],
    checks: [
      ['Las aulas usan R1 como puerta de enlace', () => ['aula', 'movil'].every((h) => hv(N(), h).gw?.by === 'r1' && hv(N(), h).addrs.every((a) => a.by === 'r1'))],
      ['Los cuatro equipos del campus abren webs por IPv6', () => IN.every((h) => ok(h, 'web', 'web'))],
      ['Desde casa se abre la web de Moodle', () => ok('casa', 'moodle', 'web')],
      ['Y nadie de fuera entra por ssh', safe],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'El campus, solo con IPv6', th: 'build', view: 'panel', setup: S({ v4: false, rogue: true, term: 'r1' }),
    brief: 'Desde cero, sin IPv4 y con alguien malo en la toma libre. Las tres redes con su /64, Internet, nombres para todos, solo la web de Moodle abierta hacia fuera, y ningún puerto de usuario que pueda hacerse pasar por router.',
    hints: ['Por orden: direcciones y anuncios, salida, DNS, filtro, switch.', 'El cable del proveedor: R1 es 2001:db8:ffff:1::2/64 y la ruta por defecto va a ::1.', 'El mapa cuenta cuántas parejas se ven y cuántos salen.'],
    checks: [
      ['Todos se ven dentro del campus', inner],
      ['El PC, el móvil y el portátil abren example.com por su nombre', () => PC.every(byName)],
      ['Desde casa se abre la web de Moodle, entera', () => ok('casa', 'moodle', 'web')],
      ['Y nada más desde fuera', safe],
      ['RA Guard en los puertos de usuario, y no en el de R1', () => ['fa0/1', 'fa0/2', 'fa0/3'].every((p) => N().guard.includes(p)) && !N().guard.includes('gi0/1')],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'vacia', title: 'Sin IPv6', th: 'gw', view: 'panel', desc: 'R1 sin tocar: solo hay direcciones fe80. Móntalo como quieras.', make: S({ term: 'r1' }) },
  { id: 'bien', title: 'Bien montado', th: 'guard', view: 'lab', desc: 'Tres redes, Internet, DNS en los anuncios, filtro de entrada y RA Guard.', make: () => good() },
  { id: 'solo6', title: 'Solo IPv6, sin DNS', th: 'dns', view: 'lab', desc: 'Sin IPv4, y nadie dice qué DNS usar. Hay dirección, pero no nombres.', make: S({ r1: CAMPUS, v4: false }) },
  { id: 'medias', title: 'La web a medias', th: 'fw', view: 'lab', desc: 'Un filtro que tira todo el ICMPv6. Abre Moodle desde casa.', make: S({ r1: [...CAMPUS, C.rdnss, C.fw, ['ipv6 access-list DE-FUERA', 'no permit icmp any any packet-too-big', 'no permit icmp any any echo-reply']] }) },
  { id: 'intruso', title: 'El intruso', th: 'rogue', view: 'lab', desc: 'Alguien se anuncia como router desde la toma libre de la pared.', make: S({ r1: [...CAMPUS, C.rdnss], rogue: true }) },
  { id: 'averias', title: 'Averías raras', th: 'scan', view: 'lab', desc: 'El RA Guard en el puerto equivocado, una red con direcciones fd y un filtro que tira a NDP.', make: S(ODD) },
];
