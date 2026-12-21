// Módulo 16: rutas estáticas. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, node } from '../../labs/rt/store.svelte';
import { reach, ping, rib, trace, clone, isDefault, NULL0, type SRoute, type RNet } from '../../engine/rt';
import { net, route, BACKUP, type Opt } from '../../labs/rt/scene';

const IP: Record<string, string> = { moodle: '10.34.1.10', prof: '10.34.10.10', lab1pc: '10.34.20.10', lab2pc: '10.34.21.10', web: '203.0.113.80' };
const HS = ['moodle', 'prof', 'lab1pc', 'lab2pc'];
const S = (o: Opt) => () => net(o);
const routesOf = (id: string) => node(id)?.routes ?? [];
const has = (id: string, dst: string, prefix: number, f: (r: SRoute) => boolean = () => true) => routesOf(id).some((r) => r.dst === dst && r.prefix === prefix && f(r));
const inTable = (id: string, dst: string, prefix: number) => rib(G.S, node(id)!).on.some((e) => e.dst === dst && e.prefix === prefix && e.code === 'S');
const ok = (a: string, b: string, N: RNet = G.S) => reach(N, a, IP[b] ?? b);
const allPairs = (N: RNet = G.S) => HS.every((a) => HS.every((b) => a === b || ok(a, b, N)));
const allWeb = (N: RNet = G.S) => HS.every((a) => ok(a, 'web', N));
const failed = (a: string, b: string) => ['unreach', 'timeout', 'ttl'].some((r) => gev.has(`ping-${a}-to-${b}-${r}`));
const segDown = (id: string) => !!G.S.segs.find((s) => s.id === id)?.down;
const BROKEN: Opt = {
  base: 'full',
  drop: ['borde:10.34.0.0/16', 'nucleo:10.34.10.0/24'],
  add: { borde: [route('10.34.0.0', 16, '10.34.255.10')], nucleo: [route('10.34.10.0', 24, '10.34.255.6')] },
  shut: ['labs:G0/2'],
};

export const LESSONS: Lesson[] = [
  {
    id: 'r1', title: 'Lo que el router ya sabe', th: 'route', view: 'lab', setup: S({ term: 'nucleo' }),
    intro: `<p>El campus tiene cuatro routers. Ya tienen sus IP puestas y los cables enchufados… y ninguna ruta más. Un router, sin que nadie le diga nada, conoce solo las redes de sus propias interfaces: las <b>conectadas</b>.</p><p>PC-Prof (en la red de los docentes) quiere entrar en Moodle (en la de servidores). ¿Sabrá R-Docentes por dónde ir?</p>`,
    points: [['route', 'Cada router conoce sus redes.'], ['warn', 'Las demás, no.'], ['ttl', 'Sin ruta: lo tira y avisa.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, haz <b>Ping</b> de <b>PC-Prof</b> a <b>Moodle</b>. Mira la tarjeta de R-Docentes.', ok: () => gev.has('ping-prof-to-moodle-unreach'), where: 'lab', focus: '#rtsrc,#rtdst,#rtping' },
      { t: 'Pulsa <b>R-Docentes</b> en el mapa y mira su tabla: solo sus tres redes.', ok: () => gev.has('sel-docentes') || gev.has('rtab-docentes'), where: 'lab', focus: '[data-node="docentes"]' },
      { t: 'En el <b>Terminal</b> (CLI de R-Núcleo): <code>enable</code> y <code>show ip route</code>. Una <b>C</b> y una <b>L</b> por cada interfaz.', ok: () => gev.has('show-route-nucleo'), where: 'term', focus: '.sug button' },
      { t: 'Los vecinos directos sí los alcanza: <code>ping 10.34.255.2</code> (R-Docentes, al otro lado del cable).', ok: () => gev.has('ping-nucleo-to-docentes-ok'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: '¿Qué redes conoce un router recién configurado, sin rutas estáticas?', opts: ['Ninguna', 'Las de sus interfaces que están arriba', 'Todas las de la empresa'], a: 1, why: 'Al poner una IP en una interfaz activa, aparece su red como conectada (C) y la propia IP como local (L). Nada más.' },
      { q: 'R-Docentes recibe un paquete para una red que no está en su tabla y no tiene ruta por defecto. ¿Qué hace?', opts: ['Lo manda por todas las interfaces', 'Lo tira y avisa al origen: red inalcanzable', 'Lo devuelve al PC'], a: 1, why: 'Un router no inunda como un switch: si no sabe, descarta y manda un ICMP Destination Unreachable (la U del ping de Cisco).' },
    ],
    outro: 'Para el resto de redes hace falta decírselo: una <b>ruta estática</b>.',
  },
  {
    id: 'r2', title: 'Tu primera ruta estática', th: 'build', view: 'table', setup: S({ term: 'docentes' }),
    intro: `<p>Una ruta estática le dice a un router: «para llegar a <b>esta red</b>, manda el paquete a <b>este vecino</b>». En Cisco:</p><p><code>ip route 10.34.1.0 255.255.255.0 10.34.255.1</code></p><p>Red de destino, su máscara, y el <b>siguiente salto</b>: la IP del router vecino que sí sabe llegar. Ese vecino tiene que estar en una red conectada.</p>`,
    points: [['route', 'Red, máscara, siguiente salto.'], ['two', 'El salto: un vecino directo.'], ['warn', 'Solo para este router.']],
    steps: [
      { t: 'En <b>Tablas de rutas</b>, pestaña <b>R-Docentes</b>: añade la red <code>10.34.1.0</code>, <b>/24</b>, siguiente salto <code>10.34.255.1</code> (R-Núcleo).', ok: () => gev.has('route-add-docentes-10.34.1.0/24') && inTable('docentes', '10.34.1.0', 24), where: 'table', focus: '[data-rtab="docentes"],[data-f-dst],[data-f-via],[data-f-add]' },
      { t: 'En el <b>Terminal</b> de R-Docentes: <code>enable</code> y <code>show ip route</code>. Ahí está, con una <b>S</b>.', ok: () => gev.has('show-route-docentes'), where: 'term', focus: '[data-term-pick],.sug button' },
      { t: 'Desde el router: <code>ping 10.34.1.10</code>. Funciona.', ok: () => gev.has('ping-docentes-to-moodle-ok'), where: 'term', focus: '.sug button' },
      { t: 'Ahora en el <b>Mapa</b>: <b>Ping</b> de <b>PC-Prof</b> a <b>Moodle</b>. ¿Y desde el PC?', ok: () => gev.has('ping-prof-to-moodle-timeout'), where: 'lab', focus: '#rtsrc,#rtping' },
    ],
    quiz: [
      { q: 'En <code>ip route 10.34.1.0 255.255.255.0 10.34.255.1</code>, ¿qué es 10.34.255.1?', opts: ['La IP de Moodle', 'El siguiente salto: el vecino al que se lo pasa', 'La IP del propio router'], a: 1, why: 'El router no necesita conocer todo el camino: solo a quién pasárselo. Cada router del camino decide su siguiente salto.' },
      { q: 'El ping desde R-Docentes funciona y desde PC-Prof no. ¿Qué cambia?', opts: ['El tamaño del paquete', 'La IP de origen: la respuesta tiene que volver a otra red', 'Nada, es casualidad'], a: 1, why: 'Desde el router, el origen es 10.34.255.2, una red que R-Núcleo conoce (conectada). Desde el PC, es 10.34.10.10, y R-Núcleo no sabe volver ahí.' },
    ],
    outro: 'El paquete llega. Lo que falla es <b>la vuelta</b>.',
  },
  {
    id: 'r3', title: 'La vuelta', th: 'two', view: 'lab', setup: S({ add: { docentes: [route('10.34.1.0', 24, '10.34.255.1')] }, term: 'nucleo' }),
    intro: `<p>Un ping es ida <b>y vuelta</b>. La respuesta de Moodle va a <code>10.34.10.10</code>, y cada router del camino de vuelta decide con <b>su</b> tabla. R-Núcleo conoce 10.34.1.0 y los /30, pero no la red de los docentes.</p><p>Las rutas no son simétricas: si A sabe llegar a B, eso no le dice nada a B sobre A.</p>`,
    points: [['two', 'Ida y vuelta, caminos aparte.'], ['route', 'Cada router con su tabla.'], ['warn', 'Falta la vuelta: timeout.']],
    steps: [
      { t: 'Haz <b>Ping</b> de <b>PC-Prof</b> a <b>Moodle</b> y mira la respuesta: se queda en R-Núcleo.', ok: () => gev.has('ping-prof-to-moodle-timeout'), where: 'lab', focus: '#rtping' },
      { t: 'En <b>Tablas de rutas</b>, pestaña <b>R-Núcleo</b>: añade <code>10.34.10.0</code> <b>/24</b> por <code>10.34.255.2</code>.', ok: () => inTable('nucleo', '10.34.10.0', 24), where: 'table', focus: '[data-rtab="nucleo"],[data-f-dst],[data-f-via],[data-f-add]' },
      { t: 'Vuelve al <b>Mapa</b> y repite el <b>Ping</b>.', ok: () => gev.has('ping-prof-to-moodle-ok'), where: 'lab', focus: '#rtping' },
      { t: 'Ahora <b>Traceroute</b> de PC-Prof a Moodle: los routers del camino, uno por uno.', ok: () => gev.has('trace-prof-moodle'), where: 'lab', focus: '#rttrace' },
    ],
    quiz: [
      { q: 'Un ping va y no vuelve. El primer router donde mirar es…', opts: ['El del origen', 'El que debería devolver la respuesta hacia la red del origen', 'El del destino, siempre'], a: 1, why: 'Sigue la respuesta: desde el destino, hacia la IP de origen. El que no tenga ruta hacia ella es el culpable.' },
      { q: 'Para que PC-Prof y Moodle se hablen, ¿cuántas rutas estáticas hacen falta como mínimo aquí?', opts: ['Una', 'Dos: una en cada sentido', 'Cuatro'], a: 1, why: 'R-Docentes necesita llegar a 10.34.1.0 y R-Núcleo necesita volver a 10.34.10.0. Las demás redes del camino ya son conectadas.' },
    ],
    outro: 'Con cuatro routers y siete redes, poner una ruta por red se hace largo. Hay atajos.',
  },
  {
    id: 'r4', title: 'La ruta por defecto', th: 'gw', view: 'table', setup: S({ base: 'long', term: 'docentes' }),
    intro: `<p>Dentro del campus todo funciona: cada router tiene una ruta por red. Pero Internet tiene millones de redes, y no se pueden poner una a una.</p><p>La <b>ruta por defecto</b>, <code>0.0.0.0/0</code>, coincide con <b>cualquier</b> destino: «lo que no sepas, mándalo aquí». En Cisco es la <b>Gateway of last resort</b>. Es lo mismo que el gateway de un PC.</p>`,
    points: [['gw', '0.0.0.0/0: todo lo demás.'], ['route', 'Gateway of last resort.'], ['two', 'Y la vuelta, en R-Borde.']],
    steps: [
      { t: 'En el <b>Mapa</b>, haz <b>Ping</b> de <b>PC-Prof</b> a <b>Internet (web)</b>. R-Docentes no sabe.', ok: () => gev.has('ping-prof-to-web-unreach'), where: 'lab', focus: '#rtdst,#rtping' },
      { t: 'En <b>R-Docentes</b>, añade la ruta por defecto (botón <b>ruta por defecto</b>) hacia <code>10.34.255.1</code>. Ya puedes <b>borrar</b> las tres rutas concretas: la por defecto las cubre.', ok: () => has('docentes', '0.0.0.0', 0), where: 'table', focus: '[data-rtab="docentes"],[data-f-default]' },
      { t: 'En <b>R-Núcleo</b>, la ruta por defecto hacia R-Borde: <code>10.34.255.10</code>.', ok: () => has('nucleo', '0.0.0.0', 0, (r) => r.via === '10.34.255.10'), where: 'table', focus: '[data-rtab="nucleo"],[data-f-default]' },
      { t: 'Falta la vuelta: R-Borde no sabe llegar a los docentes. Añade en <b>R-Borde</b> <code>10.34.10.0</code> /24 por <code>10.34.255.9</code> y prueba el ping a Internet.', ok: () => ok('prof', 'web'), where: 'table', focus: '[data-rtab="borde"],[data-f-dst]' },
    ],
    quiz: [
      { q: '¿Con qué destinos coincide <code>0.0.0.0/0</code>?', opts: ['Con ninguno', 'Con todos: es el prefijo más corto posible', 'Solo con 0.0.0.0'], a: 1, why: 'Un prefijo /0 no fija ningún bit: cualquier IP coincide. Por eso solo gana cuando no hay nada más concreto.' },
      { q: 'R-Docentes solo tiene una salida, hacia R-Núcleo. ¿Qué es lo más simple?', opts: ['Una ruta por cada red del campus', 'Una ruta por defecto hacia R-Núcleo', 'Ninguna ruta'], a: 1, why: 'Una red con una sola salida (stub) solo necesita la ruta por defecto. Los routers del centro sí necesitan las concretas.' },
    ],
    outro: 'Si un destino coincide con varias rutas a la vez, ¿cuál gana?',
  },
  {
    id: 'r5', title: 'El prefijo más largo', th: 'mask', view: 'table', setup: S({ base: 'full', term: 'nucleo' }),
    intro: `<p>La tabla de R-Núcleo ya está completa. Para <code>10.34.21.10</code> coinciden dos rutas: <code>10.34.20.0/23</code> (hacia R-Labs) y <code>0.0.0.0/0</code> (hacia R-Borde).</p><p>La regla es siempre la misma: gana la del <b>prefijo más largo</b>, la más concreta. El orden en que se escribieron da igual.</p>`,
    points: [['mask', 'Gana la más concreta.'], ['route', '/23 antes que /0.'], ['check', 'El orden no importa.']],
    steps: [
      { t: 'En <b>¿Qué ruta usaría?</b>, escribe <code>10.34.21.10</code>: coinciden dos.', ok: () => gev.has('lookup-nucleo'), where: 'table', focus: '[data-probe]' },
      { t: 'En el <b>Terminal</b> de R-Núcleo: <code>enable</code> y <code>show ip route 10.34.21.10</code>.', ok: () => gev.has('show-route-ip'), where: 'term', focus: '.sug button' },
      { t: 'En el <b>Mapa</b>, <b>Ping</b> de <b>Moodle</b> a <b>PC-Lab2</b>: mira la tarjeta de R-Núcleo.', ok: () => gev.has('ping-moodle-to-lab2pc-ok'), where: 'lab', focus: '#rtsrc,#rtdst,#rtping' },
      { t: 'Y de <b>Moodle</b> a <b>Internet (web)</b>: ahí solo coincide la ruta por defecto.', ok: () => gev.has('ping-moodle-to-web-ok'), where: 'lab', focus: '#rtdst,#rtping' },
    ],
    quiz: [
      { q: 'Para 10.34.21.10 coinciden 10.34.0.0/16, 10.34.20.0/23 y 0.0.0.0/0. ¿Cuál gana?', opts: ['10.34.0.0/16', '10.34.20.0/23', '0.0.0.0/0'], a: 1, why: '/23 fija 23 bits: es la más concreta de las tres.' },
      { q: '¿Importa en qué orden se escribieron las rutas?', opts: ['Sí: gana la primera', 'No: gana siempre el prefijo más largo', 'Sí: gana la última'], a: 1, why: 'A diferencia de un firewall o una ACL, la tabla de rutas no se lee en orden: se busca la coincidencia más larga.' },
    ],
    outro: 'Ese /23 junta dos redes en una ruta. Juntar redes así tiene nombre: resumir.',
  },
  {
    id: 'r6', title: 'Resumir rutas', th: 'sum', view: 'table', setup: S({ base: 'full', drop: ['borde:10.34.0.0/16'], add: { borde: [route('10.34.1.0', 24, '10.34.255.9'), route('10.34.10.0', 24, '10.34.255.9')] }, term: 'borde' }),
    intro: `<p>R-Borde tiene una ruta de vuelta por cada red del campus… y alguien se olvidó de las de los laboratorios. Cada red nueva sería otra línea que no hay que olvidar.</p><p>Todas las redes del campus empiezan por <code>10.34</code>: caben en <code>10.34.0.0/16</code>. Una sola ruta <b>resumida</b> las cubre todas, las de hoy y las que se creen mañana.</p>`,
    points: [['sum', 'Varias redes, una ruta.'], ['mask', 'Mismo principio: un prefijo común.'], ['save', 'Menos líneas, menos olvidos.']],
    steps: [
      { t: 'En el <b>Mapa</b>, <b>Ping</b> de <b>PC-Lab1</b> a <b>Internet (web)</b>: la vuelta se pierde en R-Borde.', ok: () => failed('lab1pc', 'web'), where: 'lab', focus: '#rtsrc,#rtdst,#rtping' },
      { t: 'En <b>R-Borde</b>, añade <code>10.34.0.0</code> <b>/16</b> por <code>10.34.255.9</code> (el atajo <b>todo el campus</b>).', ok: () => inTable('borde', '10.34.0.0', 16), where: 'table', focus: '[data-rtab="borde"],[data-f-dst]' },
      { t: 'Ahora las dos /24 sobran: <b>bórralas</b>. Que R-Borde se quede con dos rutas.', ok: () => routesOf('borde').length === 2 && inTable('borde', '10.34.0.0', 16), where: 'table', focus: '[data-statics]' },
      { t: 'Comprueba: <b>Ping</b> de <b>PC-Lab2</b> a <b>Internet (web)</b>.', ok: () => gev.has('ping-lab2pc-to-web-ok'), where: 'lab', focus: '#rtsrc,#rtping' },
    ],
    quiz: [
      { q: '¿Qué resumen cubre 10.34.20.0/24 y 10.34.21.0/24, y nada más?', opts: ['10.34.20.0/23', '10.34.20.0/22', '10.34.0.0/16'], a: 0, why: '20 y 21 solo se diferencian en el último bit del tercer byte: con /23 caben justo las dos. /22 cogería también la .22 y la .23.' },
      { q: '¿Qué ventaja tiene resumir?', opts: ['Los paquetes van más rápido', 'Tablas más cortas, y las redes nuevas del bloque funcionan sin tocar nada', 'Ninguna'], a: 1, why: 'Si el día de mañana se crea 10.34.30.0/24, R-Borde ya sabe volver a ella.' },
    ],
    outro: 'Un resumen cubre también redes que <b>no existen</b>. Eso tiene un riesgo.',
  },
  {
    id: 'r7', title: 'Un bucle de rutas', th: 'loop', view: 'lab', setup: S({ base: 'full', term: 'nucleo' }),
    intro: `<p>R-Borde manda todo <code>10.34.0.0/16</code> a R-Núcleo. R-Núcleo manda lo que no conoce a R-Borde. ¿Y si alguien escribe mal una IP, por ejemplo <code>10.34.99.9</code>, una red que no existe?</p><p>R-Núcleo no la tiene: por defecto, a R-Borde. R-Borde: está en 10.34.0.0/16, a R-Núcleo. Y vuelta a empezar. Solo el <b>TTL</b> lo para.</p>`,
    points: [['loop', 'Dos routers se lo pasan.'], ['ttl', 'El TTL lo detiene.'], ['guard', 'Null0: descartar a propósito.']],
    steps: [
      { t: 'En <b>A</b>, elige <b>otra IP</b> (<code>10.34.99.9</code>) y haz <b>Ping</b> desde <b>PC-Prof</b>.', ok: () => gev.has('ping-prof-to-10.34.99.9-ttl'), where: 'lab', focus: '#rtdst,#rtping' },
      { t: 'Haz <b>Traceroute</b> a la misma IP: R-Borde, R-Núcleo, R-Borde, R-Núcleo…', ok: () => gev.has('trace-loop'), where: 'lab', focus: '#rttrace' },
      { t: 'En <b>R-Núcleo</b>, añade <code>10.34.0.0</code> <b>/16</b> por <b>Null0</b>: lo del campus que no tenga una ruta más concreta, a la basura.', ok: () => has('nucleo', '10.34.0.0', 16, (r) => r.dev === NULL0), where: 'table', focus: '[data-rtab="nucleo"],[data-f-dst],[data-f-how]' },
      { t: 'Repite el <b>Ping</b> a <code>10.34.99.9</code>: ahora R-Núcleo contesta «red inalcanzable» al momento.', ok: () => gev.has('ping-prof-to-10.34.99.9-unreach'), where: 'lab', focus: '#rtping' },
    ],
    quiz: [
      { q: 'En un bucle de rutas, ¿qué detiene al paquete?', opts: ['Nada, da vueltas siempre', 'El TTL: baja 1 en cada router y al llegar a 0 se tira', 'El switch'], a: 1, why: 'A diferencia de un bucle de switches, en capa 3 el TTL pone límite. Pero mientras tanto el paquete gasta 64 saltos de ancho de banda.' },
      { q: '¿Por qué la ruta a Null0 no estropea las redes que sí existen?', opts: ['Porque Null0 es más rápido', 'Porque las rutas de esas redes son más concretas y ganan', 'Porque se borra sola'], a: 1, why: '10.34.20.0/23 o 10.34.10.0/24 son más largas que /16. Null0 solo recoge lo que no tiene otra ruta.' },
    ],
    outro: 'Hasta ahora todo estaba enchufado. ¿Qué hace una ruta estática cuando se corta un cable?',
  },
  {
    id: 'r8', title: 'Se cae un enlace', th: 'broken', view: 'lab', setup: S({ base: 'full', add: { nucleo: [route('10.34.0.0', 16, undefined, { dev: NULL0 })] } }),
    intro: `<p>Entre R-Docentes y R-Labs hay un cable de <b>reserva</b> que nadie usa. Si se corta el de R-Núcleo a R-Labs, ¿se pasará el tráfico solo por la reserva?</p><p>Una ruta estática no piensa: si su siguiente salto deja de estar en una red conectada, <b>sale de la tabla</b> y ya está. No busca otro camino.</p>`,
    points: [['broken', 'Se corta un cable.'], ['warn', 'La estática sale de la tabla.'], ['route', 'No busca otro camino.']],
    steps: [
      { t: '<b>Ping</b> de <b>Moodle</b> a <b>PC-Lab1</b>: funciona.', ok: () => gev.has('ping-moodle-to-lab1pc-ok'), where: 'lab', focus: '#rtsrc,#rtdst,#rtping' },
      { t: 'En <b>Cables entre routers</b>, <b>corta</b> el de R-Núcleo a R-Labs.', ok: () => gev.has('cut-nl'), where: 'lab', focus: '[data-seg-toggle="nl"]' },
      { t: 'Repite el <b>Ping</b>. Mira la tarjeta de R-Núcleo: la ruta /23 ya no está.', ok: () => failed('moodle', 'lab1pc'), where: 'lab', focus: '#rtping' },
      { t: 'En <b>Tablas de rutas</b>, <b>R-Núcleo</b>: la estática sigue configurada, pero <b>fuera</b>: no sabe llegar a 10.34.255.6.', ok: () => gev.has('rtab-nucleo') || gev.has('show-route-nucleo'), where: 'table', focus: '[data-rtab="nucleo"],[data-statics]' },
      { t: 'Vuelve a <b>enchufar</b> el cable.', ok: () => gev.has('plug-nl') && !segDown('nl'), where: 'lab', focus: '[data-seg-toggle="nl"]' },
    ],
    quiz: [
      { q: 'Se cae el siguiente salto de una ruta estática. ¿Qué pasa con ella?', opts: ['Busca otro camino', 'Sale de la tabla hasta que el salto vuelva a ser alcanzable', 'Se borra de la configuración'], a: 1, why: 'Sigue en la configuración, pero no en la tabla. Si no hay otra ruta que coincida, el tráfico se pierde.' },
      { q: '¿Qué hace falta para que use el cable de reserva solo?', opts: ['Nada', 'Una ruta de reserva (flotante) o un protocolo dinámico como OSPF', 'Reiniciar el router'], a: 1, why: 'Las estáticas no reaccionan. O se deja preparada una ruta de reserva, o se usa un protocolo que aprenda los caminos (módulo 22).' },
    ],
    outro: 'Se puede dejar el plan B preparado: una ruta que solo entra cuando cae la principal.',
  },
  {
    id: 'r9', title: 'La ruta flotante', th: 'save', view: 'table', setup: S({ base: 'full', add: { nucleo: [route('10.34.0.0', 16, undefined, { dev: NULL0 })], docentes: BACKUP.docentes, labs: BACKUP.labs } }),
    intro: `<p>Cuando dos rutas tienen <b>la misma red y el mismo prefijo</b>, decide la <b>distancia administrativa</b>: cuánto se fía el router de cada fuente. Conectada, 0. Estática, 1. La más baja entra en la tabla.</p><p>Una <b>ruta flotante</b> es una estática con distancia alta (200): mientras la principal esté viva, se queda fuera. Si la principal cae, entra ella. R-Docentes y R-Labs ya tienen su parte por el cable de reserva; falta R-Núcleo.</p>`,
    points: [['save', 'Distancia alta: de reserva.'], ['route', 'Mismo prefijo, decide la distancia.'], ['check', 'Entra sola si cae la otra.']],
    steps: [
      { t: 'En <b>R-Núcleo</b>, añade <code>10.34.20.0</code> <b>/23</b> por <code>10.34.255.2</code> (R-Docentes) con distancia <b>200</b>. Queda <b>fuera</b>, de reserva.', ok: () => has('nucleo', '10.34.20.0', 23, (r) => r.via === '10.34.255.2' && (r.ad ?? 1) > 1), where: 'table', focus: '[data-rtab="nucleo"],[data-f-dst],[data-f-via],[data-f-ad]' },
      { t: 'En el <b>Mapa</b>, <b>corta</b> el cable de R-Núcleo a R-Labs.', ok: () => gev.has('cut-nl'), where: 'lab', focus: '[data-seg-toggle="nl"]' },
      { t: '<b>Ping</b> de <b>Moodle</b> a <b>PC-Lab1</b>: entra la flotante y va por la reserva.', ok: () => gev.has('ping-moodle-to-lab1pc-ok'), where: 'lab', focus: '#rtsrc,#rtdst,#rtping' },
      { t: '<b>Traceroute</b> de Moodle a PC-Lab1: ahora pasa por <b>R-Docentes</b>.', ok: () => gev.has('trace-moodle-lab1pc'), where: 'lab', focus: '#rttrace' },
      { t: '<b>Enchufa</b> el cable: la principal vuelve y la flotante se aparta sola.', ok: () => gev.has('plug-nl') && !segDown('nl') && inTable('nucleo', '10.34.20.0', 23), where: 'lab', focus: '[data-seg-toggle="nl"]' },
    ],
    quiz: [
      { q: 'Dos rutas a 10.34.20.0/23: una con distancia 1 y otra con 200. ¿Cuál está en la tabla?', opts: ['Las dos, repartiendo', 'La de distancia 1', 'La de 200'], a: 1, why: 'Mismo prefijo: gana la distancia administrativa más baja. La de 200 espera.' },
      { q: '¿Qué se compara primero, el prefijo o la distancia?', opts: ['La distancia', 'El prefijo: la distancia solo desempata rutas a la misma red', 'Da igual'], a: 1, why: 'La distancia decide qué ruta entra en la tabla para cada red. Luego, para cada paquete, gana el prefijo más largo entre las que están.' },
    ],
    outro: 'Con esto ya puedes montar y arreglar una red entera a mano. Toca investigar una rota.',
  },
  {
    id: 'r10', title: 'Diagnóstico con traceroute', th: 'scan', view: 'term', setup: S({ base: 'full', drop: ['labs:0.0.0.0/0'], add: { labs: [route('0.0.0.0', 0, '10.34.255.1')] }, term: 'prof' }),
    intro: `<p>Llamada de los laboratorios: «No llegamos a nada». Los PC están bien, los cables también. Alguien tocó R-Labs.</p><p>El método: <b>ping</b> para ver que falla, <b>traceroute</b> para ver <b>dónde</b>, y <code>show ip route</code> en ese router para ver <b>por qué</b>.</p>`,
    points: [['scan', 'Ping: ¿falla?'], ['route', 'Traceroute: ¿dónde?'], ['check', 'show ip route: ¿por qué?']],
    steps: [
      { t: 'En el terminal de <b>PC-Prof</b>: <code>ping -c 4 10.34.20.10</code> (PC-Lab1).', ok: () => failed('prof', 'lab1pc'), where: 'term', focus: '.sug button' },
      { t: 'Cambia a <b>PC-Lab1</b> y <code>traceroute 10.34.1.10</code>: se queda en el primer salto.', ok: () => gev.has('trace-lab1pc-moodle'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Cambia a <b>R-Labs (CLI)</b>: <code>enable</code> y <code>show ip route</code>. ¿Hay <b>Gateway of last resort</b>?', ok: () => gev.has('show-route-labs'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Mira la configuración: <code>show running-config | include ip route</code>. El salto <code>10.34.255.1</code> no es un vecino de R-Labs. Cámbialo por <code>10.34.255.5</code> (<code>no ip route …</code> y la buena).', ok: () => ok('prof', 'lab1pc') && ok('lab1pc', 'web'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: 'Una estática con un siguiente salto que no está en ninguna red conectada, ¿qué hace?', opts: ['Funciona igual', 'No entra en la tabla: el router no sabe cómo llegar a ese salto', 'Se convierte en ruta por defecto'], a: 1, why: 'El salto tiene que poder alcanzarse. Si no, la ruta queda configurada pero fuera de la tabla.' },
      { q: 'traceroute muestra el primer salto y luego <code>* * *</code>. ¿Qué indica?', opts: ['Que el destino está apagado', 'Que a partir de ahí algo se pierde: la ida o el aviso de vuelta', 'Que el primer router es lento'], a: 1, why: 'Cada línea necesita que el paquete llegue y que el aviso vuelva. Los asteriscos marcan dónde empieza el silencio.' },
    ],
    outro: 'Ping para saber si falla, traceroute para saber dónde, la tabla para saber por qué. Funciona igual en cualquier red.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Que se vean todos', th: 'route', view: 'table',
    brief: '<p>Los cuatro routers recién instalados solo conocen sus redes conectadas. Haz que <b>Moodle, PC-Prof, PC-Lab1 y PC-Lab2</b> se hablen entre todos, ida y vuelta.</p><p>Internet no hace falta (todavía).</p>',
    hints: ['Cada router necesita llegar a las redes que no tiene conectadas, y volver.', 'R-Docentes y R-Labs tienen una sola salida: una ruta por defecto hacia R-Núcleo les basta.', 'R-Núcleo necesita una ruta a 10.34.10.0/24 y otra (o un resumen) a las de los labs.'],
    setup: S({}),
    checks: [
      ['Moodle llega a los tres PC', () => ['prof', 'lab1pc', 'lab2pc'].every((b) => ok('moodle', b))],
      ['PC-Prof llega a los dos laboratorios', () => ok('prof', 'lab1pc') && ok('prof', 'lab2pc')],
      ['Todos con todos', () => allPairs()],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Internet para el campus', th: 'gw', view: 'table',
    brief: '<p>Dentro del campus todo funciona, pero nadie sale a Internet: solo R-Borde tiene ruta por defecto.</p><p>Que los <b>cuatro equipos</b> lleguen a <code>203.0.113.80</code> sin romper lo que ya va.</p>',
    hints: ['Cada router necesita saber qué hacer con lo que no conoce: ruta por defecto.', 'La de R-Núcleo va hacia R-Borde (10.34.255.10).', 'Y R-Borde tiene que saber volver: un resumen 10.34.0.0/16 hacia R-Núcleo.'],
    setup: S({ base: 'long' }),
    checks: [
      ['Los cuatro llegan a Internet', () => allWeb()],
      ['Dentro del campus, todos con todos', () => allPairs()],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Routers de una línea', th: 'gw', view: 'table',
    brief: '<p>R-Docentes y R-Labs tienen una ruta por cada red del campus. Cada vez que se crea una red nueva, hay que tocarlos.</p><p>Déjalos con <b>una sola ruta estática cada uno</b>, y que todo siga funcionando, Internet incluido.</p>',
    hints: ['Una red con una sola salida es una red stub.', 'Una ruta por defecto hacia R-Núcleo y borra las demás.', 'Y para Internet, la ruta por defecto en R-Núcleo y la vuelta en R-Borde.'],
    setup: S({ base: 'long' }),
    checks: [
      ['R-Docentes: una ruta, la por defecto', () => routesOf('docentes').length === 1 && isDefault(routesOf('docentes')[0])],
      ['R-Labs: una ruta, la por defecto', () => routesOf('labs').length === 1 && isDefault(routesOf('labs')[0])],
      ['Todos con todos', () => allPairs()],
      ['Todos llegan a Internet', () => allWeb()],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Sin bucles', th: 'loop', view: 'lab',
    brief: '<p>Un PC con la IP mal escrita manda paquetes a <code>10.34.99.9</code>, que no existe, y R-Núcleo y R-Borde se los pasan hasta agotar el TTL.</p><p>Haz que cualquier dirección del campus que no exista reciba un <b>«red inalcanzable»</b> al momento, sin romper nada.</p>',
    hints: ['Haz traceroute a 10.34.99.9: ¿quién se lo pasa a quién?', 'Lo que es del campus y no tiene ruta concreta no debería salir hacia R-Borde.', 'ip route 10.34.0.0 255.255.0.0 Null0 en R-Núcleo.'],
    setup: S({ base: 'full' }),
    checks: [
      ['PC-Prof a 10.34.99.9: red inalcanzable, sin bucle', () => ping(G.S, 'prof', '10.34.99.9').res === 'unreach'],
      ['PC-Lab1 a 10.34.22.7: tampoco hay bucle', () => ping(G.S, 'lab1pc', '10.34.22.7').res === 'unreach'],
      ['Todos con todos', () => allPairs()],
      ['Todos llegan a Internet', () => allWeb()],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Tres averías', th: 'scan', view: 'term',
    brief: '<p>El fin de semana alguien «ordenó» la configuración. El lunes: PC-Prof no llega a nada, PC-Lab2 tampoco, y nadie sale a Internet.</p><p>Hay <b>tres</b> errores en tres routers distintos. Encuéntralos con ping, traceroute y <code>show ip route</code>, y arréglalos.</p>',
    hints: ['Empieza por PC-Prof: traceroute 10.34.1.10. ¿Dónde se pierde la vuelta?', 'Mira las interfaces: show ip interface brief en cada router.', 'Un siguiente salto que es la propia IP del router no lleva a ninguna parte.'],
    setup: S(BROKEN),
    checks: [
      ['Todos con todos', () => allPairs()],
      ['Todos llegan a Internet', () => allWeb()],
      ['Ninguna interfaz apagada', () => G.S.nodes.every((n) => n.ifs.every((i) => !i.shut))],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Plan B', th: 'save', view: 'table',
    brief: '<p>El cable de R-Núcleo a R-Labs ya se cortó una vez y el laboratorio estuvo sin red toda la mañana. Hay un cable de reserva entre R-Docentes y R-Labs.</p><p>Prepara las rutas para que, si se corta, <b>todo siga funcionando</b> por la reserva; y que mientras esté bien, Moodle llegue a los labs por el <b>cable directo</b>.</p>',
    hints: ['Mismo prefijo, distancia más alta: una ruta flotante.', 'Piensa en los dos sentidos: R-Núcleo hacia los labs, y R-Labs de vuelta.', 'R-Docentes también tiene que saber llegar a los labs por la reserva.'],
    setup: S({ base: 'full' }),
    checks: [
      ['Con todo enchufado, todos con todos', () => !segDown('nl') && allPairs()],
      ['Moodle va a los labs por el cable directo', () => trace(G.S, 'moodle', IP.lab1pc).lines.some((l) => l.ip === '10.34.255.6')],
      ['Con el cable cortado, todos con todos', () => {
        const N = clone(G.S);
        N.segs.find((s) => s.id === 'nl')!.down = true;
        return allPairs(N);
      }],
      ['Con el cable cortado, los labs siguen en Internet', () => {
        const N = clone(G.S);
        N.segs.find((s) => s.id === 'nl')!.down = true;
        return ok('lab1pc', 'web', N) && ok('lab2pc', 'web', N);
      }],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'La tabla más corta', th: 'sum', view: 'table',
    brief: '<p>Monta todo el enrutamiento del campus desde cero: todos con todos y todos a Internet.</p><p>Pero con el <b>mínimo de rutas</b>: entre los cuatro routers, <b>siete rutas estáticas</b> como mucho.</p>',
    hints: ['Los routers stub, una ruta por defecto cada uno: ya van dos.', 'R-Núcleo: los docentes, los labs resumidos en una, y la ruta por defecto. Cinco.', 'R-Borde: la por defecto al ISP y una sola de vuelta para todo el campus. Siete.'],
    setup: S({}),
    checks: [
      ['Todos con todos', () => allPairs()],
      ['Todos llegan a Internet', () => allWeb()],
      ['Siete rutas estáticas o menos', () => ['docentes', 'labs', 'nucleo', 'borde'].reduce((a, id) => a + routesOf(id).length, 0) <= 7],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'inicio', title: 'Solo conectadas', th: 'route', desc: 'Los cuatro routers sin ninguna estática. Monta las rutas como quieras.', make: S({}) },
  { id: 'completa', title: 'El campus completo', th: 'ipnet', desc: 'Rutas por defecto en los routers stub, resumen de los labs y vuelta en R-Borde. Prueba pings, traceroutes y cortes.', make: S({ base: 'full' }) },
  { id: 'larga', title: 'Una ruta por red', th: 'mask', desc: 'Todo a mano, red por red, y sin salida a Internet. Compáralo con el completo.', make: S({ base: 'long' }) },
  { id: 'bucle', title: 'El bucle', th: 'loop', desc: 'La red completa, sin Null0. Haz ping a 10.34.99.9 y mira cómo R-Núcleo y R-Borde se lo pasan.', make: S({ base: 'full' }) },
  { id: 'reserva', title: 'Con plan B', th: 'save', desc: 'Rutas flotantes por el cable de reserva. Corta el de R-Núcleo a R-Labs y mira cómo entran.', make: S({ base: 'full', add: { ...BACKUP, nucleo: [...BACKUP.nucleo, route('10.34.0.0', 16, undefined, { dev: NULL0 })] } }) },
  { id: 'rota', title: 'Tres averías', th: 'scan', view: 'term', desc: 'Una interfaz apagada y dos saltos mal escritos. Encuéntralos con ping, traceroute y show ip route.', make: S(BROKEN) },
];
