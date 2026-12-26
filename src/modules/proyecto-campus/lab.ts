// Módulo 30: el proyecto final. Lecciones (una por fase), retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev } from '../../labs/campus/store.svelte';
import { blank, phase } from '../../labs/campus/scene';
import { audit, blockFor, groupsOf, net, portsFor, reaches, gbFor, score, siteOf, spofs, total, usable, want, works, type Cp, type LId, type SId } from '../../engine/cp';

const P = (n: number, fix?: (S: Cp) => void) => () => phase(n, fix);
const s = () => G.S;
const has = (...e: string[]) => () => e.every((x) => gev.has(x));
/** estas líneas de la auditoría están bien */
const ck = (...ids: string[]) => () => { const l = audit(s()); return ids.every((i) => l.find((c) => c.id === i)!.ok); };
const block = (x: SId) => () => { const n = net(s().site[x].block); return !!n && n.p <= blockFor(s(), x); };
const wire = (l: LId) => () => { const h = siteOf(l); return s().w[l].on && reaches(s(), l) && (!h || s().w[l].gb >= gbFor(s(), h)); };
const all = (...x: SId[]) => () => x.every((k) => groupsOf(s(), k).every((g) => works(s(), k, g).ok));
const TRY = '#cpfrom,#cpto,#cpgo';
const NODE = (n: string) => `[data-node="${n}"]`;
const CHK = (k: string) => `[data-site-chk^="${k}-"]`;
const ALL = (...k: string[]) => k.map((x) => `[data-all="${x}"]`).join();
const SVC = (...k: string[]) => k.map((x) => `[data-svc="${x}"]`).join();
const TERM = '[data-term-pick],input[aria-label="Orden"]';

export const LESSONS: Lesson[] = [
  {
    id: 'l1', title: 'Antes de comprar nada, preguntar', th: 'hosts', view: 'lab', setup: P(0),
    intro: `<p>La universidad estrena red. Cuatro edificios, más de mil equipos y un presupuesto. Te lo encargan <b>a ti</b>.</p><p>Vas a hacerlo en diez fases, y en cada una usarás algo que ya sabes. Lo primero no es elegir switches: es saber <b>cuánta gente hay, dónde está y qué necesita</b>.</p>`,
    points: [['hosts', 'Cuántos son, y dónde.'], ['cable', 'A cuántos metros.'], ['filter', 'Qué necesita cada uno.']],
    steps: [
      { t: 'En el Mapa, pulsa en <b>Aulas</b> y lee cuántos equipos tiene.', ok: has('sel-a'), where: 'lab', focus: NODE('a') },
      { t: 'Pulsa en el enlace entre <b>Rectorado</b> y <b>Núcleo 1</b>. Mira cuántos metros son.', ok: has('sel-c1'), where: 'lab', focus: NODE('c1') },
      { t: 'Prueba si <b>Alumnos, Aulas</b> llega a la web de notas.', ok: has('try-a-alu-web-no'), where: 'lab', focus: TRY },
      { t: 'Abre <b>Permisos</b> y lee lo que han pedido. Luego abre <b>Entrega</b>: es la lista de todo lo que falta.', ok: has('saw-aud'), where: 'aud' },
    ],
    quiz: [
      { q: 'Te dicen: «ponnos una red buena». ¿Qué preguntas primero?', opts: ['De qué marca la quieren', 'Cuánta gente, dónde y para qué'], a: 1, why: 'Los tamaños, los cables y los permisos salen de ahí. La marca es lo último.' },
      { q: 'El Rectorado está a 650 metros. ¿Qué sabes ya, sin haber dibujado nada?', opts: ['Que el cobre no vale: llega a 100', 'Que hará falta un operador', 'Nada'], a: 0, why: 'Una distancia descarta materiales. Por eso se pregunta al principio.' },
    ],
    outro: 'Ya sabes lo que hay. La auditoría marca un 8 %. Al final marcará 100.',
  },
  {
    id: 'l2', title: 'Un bloque para cada edificio', th: 'split', view: 'plan', setup: P(0),
    intro: `<p>El campus tiene la <code>10.34.0.0/16</code>: 65.536 direcciones. Lo fácil es ir dando redes según se piden. Lo que <b>funciona a los tres años</b> es dar a cada edificio un bloque seguido.</p><p>Así, viendo una dirección sabes de qué edificio es, y los routers la resumen en una línea.</p>`,
    points: [['split', 'Un trozo por edificio.'], ['mask', 'Empieza en un múltiplo de su tamaño.'], ['sum', 'Seguidos, y sin pisarse.']],
    steps: [
      { t: 'En el Plan, escribe en <b>Aulas</b> <code>10.34.3.0/21</code> y lee lo que contesta.', ok: has('net-bad'), where: 'plan', focus: '[data-block="a"]' },
      { t: 'Ponle el bueno: <code>10.34.0.0/21</code>.', ok: block('a'), where: 'plan', focus: '[data-block="a"]' },
      { t: 'La <b>Biblioteca</b> necesita una /22. Va detrás: <code>10.34.8.0/22</code>.', ok: block('b'), where: 'plan', focus: '[data-block="b"]' },
      { t: 'El <b>Rectorado</b>, una /23. ¿Dónde acaba la anterior?', ok: block('c'), where: 'plan', focus: '[data-block="c"]' },
      { t: 'El <b>Centro de datos</b>, una /25. Que ninguno pise a otro.', ok: ck('blocks'), where: 'plan', focus: '[data-block="s"]' },
    ],
    quiz: [
      { q: 'Una /21 son ocho /24. ¿Dónde puede empezar?', opts: ['En cualquier sitio', 'En 0, 8, 16, 24...'], a: 1, why: 'En múltiplos de su tamaño. Por eso 10.34.3.0/21 no existe.' },
      { q: '¿Por qué se ponen los bloques grandes primero?', opts: ['Porque son más importantes', 'Porque así no quedan huecos raros entre medias'], a: 1, why: 'De mayor a menor, cada uno empieza justo donde acaba el anterior.' },
    ],
    outro: 'Cuatro edificios, cuatro bloques. Mira el dibujo de arriba: lo que queda libre es para crecer.',
  },
  {
    id: 'l3', title: 'Una subred para cada grupo', th: 'vlsm', view: 'plan', setup: P(1),
    intro: `<p>Dentro de cada edificio, cada grupo va aparte: alumnos, personal, invitados, teléfonos y gestión. Cada uno con <b>su VLAN y su subred</b>.</p><p>El tamaño sale de una cuenta: los de hoy, <b>un 20 % más</b>, y la dirección del router.</p>`,
    points: [['vlan', 'Un grupo, una VLAN.'], ['vlsm', 'Cada una, a su medida.'], ['svi', 'La primera es la puerta.']],
    steps: [
      { t: 'En Aulas, <b>Alumnos</b>: son 380, con margen 457. Ponle la VLAN <code>110</code> y la subred <code>10.34.0.0/23</code>.', ok: () => { const r = s().site.a.rows.alu, n = net(r?.net ?? ''); return !!r?.vlan && !!n && usable(n.p) >= want(380); }, where: 'plan', focus: '[data-vlan="a-alu"],[data-net="a-alu"]' },
      { t: 'Ya sabes cómo se hace. Pulsa <b>Repartir</b> en Aulas y mira lo que da a los demás.', ok: has('auto-a'), where: 'plan', focus: '[data-auto="a"]' },
      { t: 'Reparte los otros tres edificios.', ok: ck('nets', 'fit', 'vlan'), where: 'plan', focus: '[data-auto]' },
      { t: 'En el Mapa, pulsa en <b>Biblioteca</b> y busca la puerta de enlace de cada grupo.', ok: has('sel-b'), where: 'lab', focus: NODE('b') },
      { t: 'En la Terminal, en DIS-AULAS: <code>show running-config</code>. Tu plan, ya escrito.', ok: has('show-run-a'), where: 'term', focus: TERM },
    ],
    quiz: [
      { q: 'Hay 110 alumnos. Una /25 tiene 126 sitios. ¿Vale?', opts: ['Sí: caben 110', 'No: con el 20 % de margen hacen falta 133'], a: 1, why: 'Cabría hoy. En septiembre, con 20 más, tocaría cambiarlo todo.' },
      { q: 'La VLAN 230 es de invitados de la Biblioteca. ¿Cuál será la de invitados del Rectorado?', opts: ['La 231', 'La 330', 'La 30, la misma en todos'], a: 1, why: 'El primer número es el edificio, y los otros dos, el grupo. Se lee sin mirar el papel.' },
    ],
    outro: 'Plan cerrado. Todo lo demás se apoya en estas dos tablas.',
  },
  {
    id: 'l4', title: 'Contar tomas y contar dinero', th: 'port', view: 'eq', setup: P(2),
    intro: `<p>Ahora sí: los switches. Cada equipo con cable quiere una toma. El teléfono comparte la del PC, y los portátiles van por Wi-Fi, así que lo que necesita toma es <b>el punto de acceso</b>.</p><p>Teléfonos y puntos de acceso se alimentan por el cable: necesitan <b>PoE</b>.</p>`,
    points: [['port', 'Tomas, y un 10 % libre.'], ['fast', 'PoE donde haga falta.'], ['sum', 'Sin pasarse del presupuesto.']],
    steps: [
      { t: 'En Equipos, <b>Aulas</b> necesita 471 tomas. ¿Cuántos switches de 48 son?', ok: () => s().site.a.n * 48 >= portsFor(s(), 'a'), where: 'eq', focus: '[data-n="a"]' },
      { t: 'Pon los que hacen falta en los otros tres.', ok: ck('ports'), where: 'eq', focus: '[data-n]' },
      { t: 'Ahora el <b>PoE</b>: di cuántos de esos switches lo tienen en cada edificio.', ok: ck('poe'), where: 'eq', focus: '[data-poe]' },
      { t: 'Mira arriba que no te pases del presupuesto.', ok: ck('ports', 'poe', 'money'), where: 'eq' },
      { t: 'En el Mapa, prueba si <b>Alumnos, Aulas</b> llega ya a la web. Lee por qué no.', ok: has('try-a-alu-web-nolink'), where: 'lab', focus: TRY },
    ],
    quiz: [
      { q: 'En el Rectorado hay 95 PC y 80 teléfonos. ¿Cuántas tomas de usuario hacen falta?', opts: ['175', '95: el teléfono va entre la pared y el PC'], a: 1, why: 'Un teléfono IP lleva un switch pequeño dentro. Por eso su toma lleva dos VLAN.' },
      { q: '¿Por qué no poner PoE en todos, y listo?', opts: ['Porque cuesta más y no todos lo usan', 'Porque quema los PC'], a: 0, why: 'Un PC no pide corriente, así que no la recibe. No hace daño: solo es dinero que falta en otro sitio.' },
    ],
    outro: 'Hay switches en los edificios. Pero cada uno es una isla.',
  },
  {
    id: 'l5', title: 'Qué cable va en cada tramo', th: 'cable', view: 'lab', setup: P(3),
    intro: `<p>Alguien ha presupuestado <b>cobre para todo</b>. Y el cobre se queda en 100 metros.</p><p>Para cada tramo hay dos preguntas: <b>cuántos metros</b> son, y <b>cuánto tráfico</b> pasa a la hora punta.</p>`,
    points: [['cable', 'Cobre: 100 metros.'], ['tunnel', 'Multimodo: entre edificios cercanos.'], ['fast', 'Monomodo: kilómetros.']],
    steps: [
      { t: 'Pulsa en el enlace del <b>Rectorado</b> y ponle <b>fibra monomodo</b>. Con 1 Gb/s le sobra.', ok: wire('c1'), where: 'lab', focus: `${NODE('c1')},[data-f-med],[data-f-gb]` },
      { t: '<b>Aulas</b> mueve 3 Gb/s: necesita 10. Prueba la multimodo, mira hasta dónde llega, y pon la que vale.', ok: wire('a1'), where: 'lab', focus: `${NODE('a1')},[data-f-med],[data-f-gb]` },
      { t: 'La <b>Biblioteca</b> está a 140 metros. Aquí sí vale la multimodo, que cuesta menos.', ok: wire('b1'), where: 'lab', focus: `${NODE('b1')},[data-f-med],[data-f-gb]` },
      { t: 'El <b>Centro de datos</b>, a 15 metros: cobre, pero a 10 Gb/s. Por ahí pasa todo.', ok: ck('reach', 'speed'), where: 'lab', focus: `${NODE('s1')},[data-f-gb]` },
      { t: 'Prueba otra vez <b>Alumnos, Aulas</b> con la web. El fallo ya es otro.', ok: has('try-a-alu-web-noroute'), where: 'lab', focus: TRY },
    ],
    quiz: [
      { q: 'La multimodo llega a 550 metros a 1 Gb/s. ¿Y a 10?', opts: ['También a 550', 'A unos 300', 'A 100'], a: 1, why: 'A más velocidad, menos distancia. Por eso para Aulas no servía.' },
      { q: 'Van a abrir la zanja hasta un edificio a 200 metros. ¿Qué fibra metes?', opts: ['Monomodo, y varios hilos de sobra', 'La justa, que es más barata'], a: 0, why: 'Lo caro es la zanja, no la fibra. Los hilos de más son los que te salvan dentro de cinco años.' },
    ],
    outro: 'Hay luz en todos los tramos. Pero un solo cable, y un solo núcleo, son muy poca cosa.',
  },
  {
    id: 'l6', title: 'Que nada dependa de una sola cosa', th: 'two', view: 'lab', setup: P(4),
    intro: `<p>Todo lo que se puede romper <b>se rompe</b>: una excavadora, una fuente, un ventilador. La pregunta no es si pasará, sino <b>cuánta gente se queda sin red</b>.</p><p>Vas a romperlo tú antes, aquí, que sale gratis.</p>`,
    points: [['broken', 'Rómpelo a propósito.'], ['two', 'Dos núcleos.'], ['bond', 'Dos cables por edificio.']],
    steps: [
      { t: 'Pulsa en <b>Núcleo 1</b> y pulsa <b>Romperlo</b>.', ok: has('cut-core1'), where: 'lab', focus: `${NODE('core1')},[data-cut]` },
      { t: 'Arréglalo, y haz el <b>simulacro de averías</b>.', ok: has('mend', 'drill'), where: 'lab', focus: '[data-cut],#cpmend,#cpdrill' },
      { t: 'Pon un <b>segundo núcleo</b>.', ok: () => s().core2, where: 'eq', focus: ALL('core2') },
      { t: 'Une cada edificio también con él, con el mismo medio y velocidad que el primer cable, y une los dos núcleos.', ok: ck('spin', 'reach', 'speed'), where: 'eq', focus: '[data-on$="2"],[data-on="cc"]' },
      { t: 'Repite el simulacro. Ya nada aísla un edificio: solo queda la salida a Internet.', ok: has('drill-island'), where: 'lab', focus: '#cpdrill' },
    ],
    quiz: [
      { q: 'Los dos cables de un edificio van por la misma zanja. ¿Qué has ganado?', opts: ['Aguantas un conector roto, pero no una excavadora', 'Nada', 'Todo'], a: 0, why: 'Dos caminos de verdad van por sitios distintos. Si no se puede, al menos se sabe.' },
      { q: '¿Para qué el cable entre los dos núcleos?', opts: ['Para que vayan más rápido', 'Para cuando un edificio solo llega a uno y el destino solo al otro'], a: 1, why: 'Con dos averías a la vez en sitios distintos, ese cable es el puente.' },
    ],
    outro: 'La planta física aguanta. Falta que los routers se enteren de los caminos.',
  },
  {
    id: 'l7', title: 'Que los routers se lo cuenten', th: 'route', view: 'lab', setup: P(5),
    intro: `<p>Con dos caminos por edificio, las rutas a mano no sirven: cuando algo se rompe, nadie las cambia. <b>OSPF</b> lo hace solo.</p><p>Y como cada edificio tiene un bloque seguido, puede anunciar <b>una línea</b> en vez de cinco.</p>`,
    points: [['route', 'Cada edificio, su área.'], ['sum', 'Una ruta por edificio.'], ['mute', 'Hacia los usuarios, callado.']],
    steps: [
      { t: 'En la Terminal de <b>DIS-AULAS</b>: <code>conf t</code> y <code>router ospf 1</code>.', ok: () => s().site.a.ospf, where: 'term', focus: TERM },
      { t: 'En Equipos, enciéndelo en los otros tres.', ok: ck('ospf'), where: 'eq', focus: CHK('ospf') },
      { t: 'En <b>NUCLEO-1</b>: <code>show ip route</code>. Cuenta las de los edificios.', ok: has('routes-many'), where: 'term', focus: TERM },
      { t: 'Resume Aulas. En DIS-AULAS, dentro de <code>router ospf 1</code>: <code>area 10 range 10.34.0.0 255.255.248.0</code>.', ok: has('t-sum-a'), where: 'term', focus: TERM },
      { t: 'En Equipos, que resuman los demás, y pon <b>OSPF callado hacia los usuarios</b>.', ok: ck('sum', 'pas'), where: 'eq', focus: `${CHK('sum')},${ALL('area', 'pas')}` },
      { t: 'Otra vez <code>show ip route</code> en NUCLEO-1. De 16 a 4.', ok: has('routes-few'), where: 'term', focus: TERM },
    ],
    quiz: [
      { q: 'Se cae la VLAN de teléfonos de Aulas. Con el resumen, ¿qué nota el núcleo?', opts: ['Nada: la ruta del edificio sigue igual', 'Recalcula todo'], a: 0, why: 'Lo que pasa en un edificio se queda en ese edificio. Es la otra ventaja de resumir.' },
      { q: '¿Qué evita <code>passive-interface default</code>?', opts: ['Que un usuario enchufe un equipo y se haga pasar por un router', 'Que haya bucles'], a: 0, why: 'La subred se anuncia igual, pero por ahí no se hacen vecinos.' },
    ],
    outro: 'Los caminos se encuentran solos. Falta que los equipos tengan dirección.',
  },
  {
    id: 'l8', title: 'Una dirección para cada uno', th: 'relay', view: 'lab', setup: P(6),
    intro: `<p>Hay un servidor de DHCP, y está en el Centro de datos. Los PC lo buscan <b>a gritos</b>, y un grito no sale de su VLAN.</p><p>El router de cada edificio tiene que recogerlo y llevarlo en mano: eso es el <b>relay</b>.</p>`,
    points: [['bcast', 'El grito no cruza routers.'], ['relay', 'El router lo lleva.'], ['lease', 'Un servidor para todos.']],
    steps: [
      { t: 'Prueba <b>Alumnos, Aulas</b> con la web de notas.', ok: has('try-a-alu-web-nodhcp'), where: 'lab', focus: TRY },
      { t: 'Entra en <b>el PC de Ana</b> y mira su dirección: <code>ip a</code>.', ok: has('cmd-ip'), where: 'term', focus: TERM },
      { t: 'En <b>DIS-AULAS</b>: <code>conf t</code>, <code>interface vlan 110</code>, <code>ip helper-address 10.34.14.5</code>.', ok: () => s().site.a.relay, where: 'term', focus: TERM },
      { t: 'En Equipos, lo mismo en Biblioteca y Rectorado.', ok: ck('dhcp'), where: 'eq', focus: CHK('relay') },
      { t: 'Desde el PC de Ana: <code>curl https://notas.umcc.lab</code>.', ok: has('pc-ana-web-ok'), where: 'term', focus: TERM },
    ],
    quiz: [
      { q: 'Un PC tiene la 169.254.18.77. ¿Qué te está diciendo?', opts: ['Que ha pedido dirección y no le ha contestado nadie', 'Que está en otra VLAN', 'Que tiene un virus'], a: 0, why: 'Se la inventa él. Mira el relay, el camino hasta el servidor y el propio servidor.' },
      { q: '¿Cómo sabe el servidor de qué subred dar la dirección?', opts: ['Por la dirección del router que le trae la petición', 'Pregunta al PC'], a: 0, why: 'El relay pone la suya, la de esa VLAN, y con eso el servidor elige el grupo de direcciones.' },
    ],
    outro: 'Todos hablan con todos. Y eso es justo el problema que viene ahora.',
  },
  {
    id: 'l9', title: 'Quién puede llegar a qué', th: 'filter', view: 'lab', setup: P(7),
    intro: `<p>Ahora mismo un alumno llega a la <b>base de datos de las notas</b>. Y un invitado, a los switches.</p><p>Los permisos se piensan en una tabla: quién, a dónde. Y se escriben al revés de lo que parece: <b>todo prohibido, menos lo que hace falta</b>.</p>`,
    points: [['filter', 'Primero, la tabla.'], ['lock', 'Lo que no está, no pasa.'], ['wall', 'La base de datos, solo para la web.']],
    steps: [
      { t: 'Prueba <b>Alumnos, Aulas</b> con la <b>Base de datos</b>. Llega.', ok: has('try-a-alu-dat-ok'), where: 'lab', focus: TRY },
      { t: 'En Permisos, deja a <b>Alumnos</b> solo con la web de notas e Internet.', ok: () => s().pol.alu.join() === 'web,net', where: 'pol', focus: '[data-cell^="alu-"]' },
      { t: 'Deja a <b>Invitados</b> solo con Internet.', ok: () => s().pol.inv.join() === 'net', where: 'pol', focus: '[data-cell^="inv-"]' },
      { t: 'Ajusta <b>Personal</b> y <b>Teléfonos</b> a lo que han pedido.', ok: ck('more'), where: 'pol', focus: '[data-cell^="per-"],[data-cell^="voz-"]' },
      { t: 'Desde <b>Internet</b> se tiene que poder llegar a la web de notas.', ok: ck('more', 'less'), where: 'pol', focus: '[data-cell="net-web"]' },
      { t: 'Repite la primera prueba. Ahora la tira.', ok: has('try-a-alu-dat-policy'), where: 'lab', focus: TRY },
    ],
    quiz: [
      { q: 'Los alumnos ven sus notas, que están en la base de datos, y no pueden llegar a ella. ¿Cómo?', opts: ['Hablan con la web, y es la web quien pregunta a la base de datos', 'Por un permiso especial'], a: 0, why: 'Así, quien quiera los datos tiene que pasar por el programa que decide qué enseñar a cada uno.' },
      { q: 'Aparece un servicio nuevo que nadie ha puesto en la tabla. ¿Qué pasa?', opts: ['Funciona, hasta que alguien lo prohíba', 'No funciona, hasta que alguien lo pida'], a: 1, why: 'Es lo que se quiere: el olvido deja algo cerrado, y no algo abierto.' },
    ],
    outro: 'La tabla cabe en una hoja. Cualquiera puede leerla y discutirla, y ese es su valor.',
  },
  {
    id: 'l10', title: 'La puerta de la calle', th: 'nat', view: 'lab', setup: P(8),
    intro: `<p>Las direcciones <code>10.34</code> no existen en Internet. Para salir hace falta <b>NAT</b>, y para que desde fuera se vea la web, <b>publicarla</b>.</p><p>Y queda un cabo suelto del simulacro: hay un solo cortafuegos y un solo operador.</p>`,
    points: [['nat', 'Salir con la pública.'], ['web', 'Publicar solo una cosa.'], ['two', 'Dos puertas a la calle.']],
    steps: [
      { t: 'Prueba <b>Personal, Rectorado</b> con <b>Internet</b>.', ok: has('try-c-per-net-nonat'), where: 'lab', focus: TRY },
      { t: 'En Permisos, pon el <b>NAT</b> y repite.', ok: has('try-c-per-net-ok'), where: 'pol', focus: `${ALL('nat')},${TRY}` },
      { t: '<b>Publica</b> la web, y prueba desde <b>Internet</b> hasta la web de notas.', ok: has('try-net-web-ok'), where: 'pol', focus: `${ALL('pub')},${TRY}` },
      { t: 'En Equipos, un segundo <b>cortafuegos</b>, un segundo <b>operador</b> y el cable de Núcleo 2 a Cortafuegos 2.', ok: ck('spnet'), where: 'eq', focus: `${ALL('fw2', 'isp2')},[data-on="f2"]` },
      { t: 'Haz el simulacro. Esta vez, nada en rojo.', ok: has('drill-ok'), where: 'lab', focus: '#cpdrill' },
      { t: 'En la Terminal, en <b>el cortafuegos</b>: <code>nft list ruleset</code>. Tu tabla, escrita.', ok: has('nft'), where: 'term', focus: TERM },
    ],
    quiz: [
      { q: 'Los dos operadores entran por la misma caja de la calle. ¿Qué has comprado?', opts: ['Dos caminos', 'Dos facturas y un solo punto de fallo'], a: 1, why: 'Se pregunta por dónde entra cada uno antes de firmar.' },
      { q: '¿Hace falta publicar la base de datos para que la web funcione desde casa?', opts: ['Sí', 'No: solo se publica la web'], a: 1, why: 'La web y la base de datos se hablan por dentro. Desde fuera, un solo puerto.' },
    ],
    outro: 'La red funciona entera, y aguanta. Falta lo que no se nota hasta que falta.',
  },
  {
    id: 'l11', title: 'Cuidados para dormir tranquilo', th: 'bell', view: 'eq', setup: P(9),
    intro: `<p>Una red que funciona el primer día no es una red terminada. Alguien enchufará un router en un aula, un switch se morirá un domingo y alguien preguntará <b>«¿qué se cambió ayer?»</b>.</p><p>Todo esto cuesta poco dinero y se pone <b>antes</b> de que haga falta.</p>`,
    points: [['guard', 'Los puertos, protegidos.'], ['ntp', 'La misma hora.'], ['save', 'Copia cada noche.']],
    steps: [
      { t: 'La <b>plantilla de seguridad</b>, en los cuatro edificios.', ok: ck('tpl'), where: 'eq', focus: CHK('tpl') },
      { t: 'Que los equipos se administren <b>solo por SSH</b> y desde Gestión.', ok: ck('ssh'), where: 'eq', focus: SVC('ssh') },
      { t: 'En el Wi-Fi: el personal con <b>su usuario</b>, y los invitados <b>aislados</b> entre ellos.', ok: ck('wifi'), where: 'eq', focus: SVC('eap', 'iso') },
      { t: 'Para enterarse de lo que pasa: <b>hora, registros y avisos</b>.', ok: ck('watch'), where: 'eq', focus: SVC('ntp', 'log', 'snmp') },
      { t: 'Y la <b>copia</b> de las configuraciones.', ok: ck('bak'), where: 'eq', focus: SVC('bak') },
      { t: 'Pulsa <b>Probar a todos</b>. Los 15 grupos tienen que poder trabajar.', ok: has('all-ok'), where: 'eq', focus: '#cpall' },
    ],
    quiz: [
      { q: 'Se rompe un switch y hay otro igual en el armario. ¿Qué decide si tardas 10 minutos o un día?', opts: ['La marca', 'Tener la copia de su configuración'], a: 1, why: 'Atornillarlo es rápido. Recordar 48 puertos y 5 VLAN, no.' },
      { q: '¿Por qué importa que todos tengan la misma hora?', opts: ['Para juntar los registros de varios equipos y saber qué pasó antes', 'Por estética'], a: 0, why: 'Con cada reloj a su aire, los registros no cuentan una historia. Y los certificados fallan.' },
    ],
    outro: 'Auditoría al 100 %. Solo queda entregarlo.',
  },
  {
    id: 'l12', title: 'El día de la entrega', th: 'ptr', view: 'aud', setup: P(10, (S) => { S.site.c.relay = false; S.w.b2.on = false; S.pol.alu = ['web', 'dat', 'net']; }),
    intro: `<p>Mañana se entrega. Alguien ha estado «ajustando cosas» esta tarde y <b>no lo ha apuntado</b>.</p><p>Encuéntralo con la auditoría, arréglalo, y llévate el <b>documento</b>. Sin él, la red solo existe en tu cabeza.</p>`,
    points: [['scan', 'Repasar con una lista.'], ['broken', 'Un simulacro antes de irse.'], ['ptr', 'Y todo por escrito.']],
    steps: [
      { t: 'Abre <b>Entrega</b> y lee lo que está en rojo.', ok: has('saw-aud'), where: 'aud' },
      { t: 'El <b>Rectorado</b> se ha quedado sin DHCP. Arréglalo.', ok: ck('dhcp'), where: 'eq', focus: '[data-go-view="dhcp"],[data-site-chk="relay-c"]' },
      { t: 'Los <b>alumnos</b> llegan a donde no deben. Ciérralo.', ok: ck('more'), where: 'pol', focus: '[data-go-view="more"],[data-cell="alu-dat"]' },
      { t: 'La <b>Biblioteca</b> cuelga de un solo cable. Pon el otro.', ok: ck('spin'), where: 'eq', focus: '[data-on="b2"]' },
      { t: 'Haz el <b>simulacro</b> por última vez.', ok: has('drill-ok'), where: 'lab', focus: '#cpdrill' },
      { t: 'Con el 100 %, <b>descarga el documento</b>.', ok: has('doc-100'), where: 'aud', focus: '[data-down],[data-copy]' },
    ],
    quiz: [
      { q: 'Dentro de un año no estás, y se rompe algo. ¿Qué agradecerá quien venga?', opts: ['Que fuera una red muy avanzada', 'El plan, el dibujo, los permisos y las copias'], a: 1, why: 'Una red sencilla y escrita la arregla cualquiera. Una genial y sin papeles, nadie.' },
      { q: 'Quieres cambiar algo en producción. ¿Qué tienes que tener antes de tocar?', opts: ['La copia de lo que hay y los pasos para volver atrás', 'Prisa'], a: 0, why: 'Y una hora en la que moleste poco, y alguien avisado.' },
    ],
    outro: 'Has diseñado la red de un campus entero, y sabes explicar cada decisión. En el módulo 1 conectaste dos ordenadores con un cable. Enhorabuena: esto era el curso.',
  },
];

const everyone: [string, () => boolean] = ['Todos los grupos pueden trabajar', all('a', 'b', 'c', 's')];
const money: [string, () => boolean] = ['Dentro del presupuesto', ck('money')];
const full: [string, () => boolean] = ['La auditoría está al 100 %', () => score(s()) === 100];
const c = (id: string, lvl: Challenge['lvl'], title: string, th: string, view: string, setup: () => Cp, brief: string, hints: string[], checks: Challenge['checks']): Challenge => ({ id, lvl, title, th, view, setup, brief, hints, checks });

export const CHALLENGES: Challenge[] = [
  c('c1', 'BÁSICO', 'El Rectorado no puede llamar', 'bell', 'lab', P(10, (S) => { S.site.c.poe = 0; }), 'Han cambiado los switches del Rectorado por otros más baratos. Los PC van, pero <b>80 teléfonos</b> y el Wi-Fi están apagados.', ['Pulsa en el Rectorado y lee por qué fallan.', 'Los teléfonos y los puntos de acceso se alimentan por el cable.', 'Son 81 aparatos, y cada switch con PoE da para 48.'], [['Teléfonos e invitados del Rectorado funcionan', all('c')], ['Hay PoE para todos los aparatos', ck('poe')], money]),
  c('c2', 'BÁSICO', 'Dos redes con el mismo número', 'overlap', 'lab', P(10, (S) => { S.site.b.rows.alu = { vlan: 110, net: '10.34.2.0/24' }; }), 'Un compañero ha movido los alumnos de la Biblioteca a una subred «que estaba libre». Desde entonces fallan <b>en dos edificios a la vez</b>.', ['Mira en el Plan qué fila está en rojo, y con quién choca.', 'Lo de la Biblioteca tiene que salir de su bloque: 10.34.8.0/22.', 'La VLAN también está repetida. Las de la Biblioteca empiezan por 2.'], [['Ninguna subred pisa a otra', ck('nets')], ['Ninguna VLAN está repetida', ck('vlan')], ['Caben con su margen', ck('fit')], everyone]),
  c('c3', 'INTERMEDIO', 'Compraron la misma fibra para todo', 'cable', 'lab', P(10, (S) => { for (const l of ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as LId[]) S.w[l] = { on: true, med: 'mm', gb: 10 }; }), 'Una oferta: fibra <b>multimodo</b> y 10 Gb/s en todos los edificios. Dos de ellos no tienen ni luz en el puerto.', ['Compara los metros con lo que alcanza cada fibra.', 'A 10 Gb/s, la multimodo llega a 300 metros.', 'La Biblioteca está bien como está. Cambia solo lo que no llega.'], [['Todos los enlaces llegan', ck('reach')], ['Aguantan la hora punta con uno solo', ck('speed')], ['La Biblioteca sigue con su multimodo', () => s().w.b1.med === 'mm' && s().w.b2.med === 'mm'], everyone, money]),
  c('c4', 'INTERMEDIO', 'La Biblioteca se llena', 'hosts', 'plan', P(10, (S) => { S.need.b.inv = 500; }), 'La Biblioteca abre toda la noche en exámenes, y pasa de 200 a <b>500 invitados</b> por Wi-Fi. No caben ni en su subred ni en su bloque.', ['Con margen son 601. ¿Qué máscara da para eso?', 'Su bloque pasa a ser una /21, y donde está no cabe: detrás va el Rectorado.', 'El siguiente múltiplo libre es 10.34.16.0/21. Luego, Repartir.', 'Más invitados son más puntos de acceso: mira las tomas.'], [['Caben los 500, con margen', ck('fit', 'nets', 'blocks')], ['Hay tomas y PoE para los puntos de acceso nuevos', ck('ports', 'poe')], full]),
  c('c5', 'INTERMEDIO', 'Se cayó una cosa y se cayó todo', 'two', 'lab', P(10, (S) => { S.core2 = S.fw2 = S.isp2 = false; for (const l of ['a2', 'b2', 'c2', 's2', 'cc', 'f2'] as LId[]) S.w[l].on = false; S.money = 156; }), 'Ayer se quemó una fuente y la universidad estuvo <b>seis horas parada</b>. Hay dinero, hasta 156, para que no vuelva a pasar.', ['Haz el simulacro: dice todo lo que no puede fallar.', 'Dos núcleos, dos cortafuegos y dos operadores.', 'Y los segundos cables, incluido el que une los dos núcleos.'], [['Nada aísla a un edificio', ck('conn', 'spin')], ['Nada deja al campus sin Internet', () => ck('conn')() && !spofs(s()).length], ['Cuesta 156 o menos', () => total(s()) <= 156]]),
  c('c6', 'AVANZADO', 'Vienen a auditar la seguridad', 'spy', 'aud', P(10, (S) => { S.pol.alu = ['web', 'dat', 'per', 'net']; S.pol.inv = ['web', 'ges', 'net']; S.pol.voz = ['cen', 'net']; S.pol.net = ['web', 'dat']; S.pas = false; S.svc.ssh = S.svc.iso = S.svc.log = false; S.site.a.tpl = S.site.b.tpl = false; }), 'Mañana vienen a revisar. Deja <b>lo justo abierto</b>, sin cortar a nadie lo que necesita para trabajar.', ['Compara la tabla con lo que han pedido, fila por fila.', 'Un usuario no tiene que poder hacerse pasar por un router.', 'Repasa los Cuidados: plantilla, SSH, registros y Wi-Fi.'], [['Nadie llega a donde no debe', ck('more')], ['A nadie le falta lo suyo', ck('less')], ['OSPF callado hacia los usuarios', ck('pas')], ['Plantilla, SSH, Wi-Fi y registros en su sitio', ck('tpl', 'ssh', 'wifi', 'watch')], everyone]),
  c('c7', 'AVANZADO', 'De cero a cien', 'build', 'lab', () => { const S = blank(); S.money = 158; return S; }, 'El encargo entero, sin pasos: un campus vacío y <b>158 de presupuesto</b>. No hay prisa: lo que hagas se guarda.', ['Por orden: bloques, subredes, switches, cables, el segundo de cada cosa, rutas, DHCP, permisos, salida y cuidados.', 'La pestaña Entrega dice qué falta, y te lleva.', 'Si te pasas de dinero, mira dónde hay más fibra, velocidad o PoE de lo necesario.', 'La Biblioteca va bien con multimodo, y al Rectorado le basta 1 Gb/s.'], [['Un plan de direcciones sin fallos', ck('blocks', 'nets', 'fit', 'vlan')], ['Nada depende de una sola cosa', ck('conn', 'spin', 'spnet')], everyone, full]),
];

const AV: ((S: Cp) => void)[] = [
  (S) => { S.site.c.relay = false; }, (S) => { S.site.b.ospf = false; }, (S) => { S.site.s.ospf = false; }, (S) => { S.nat = false; }, (S) => { S.cut = ['a1', 'core2']; }, (S) => { S.site.b.poe = 0; },
  (S) => { S.w.c1.med = S.w.c2.med = 'mm'; }, (S) => { S.site.a.rows.per = { vlan: 120, net: '10.34.8.0/26' }; }, (S) => { S.pol.voz = []; }, (S) => { S.pol.per = ['net']; },
];
export const PRESETS: Preset[] = [
  { id: 'vacio', title: 'El campus vacío', th: 'build', view: 'lab', desc: 'Para diseñarlo a tu manera, sin pasos. En el Plan puedes cambiar cuánta gente hay.', make: () => blank() },
  { id: 'hecho', title: 'El campus terminado', th: 'star', view: 'lab', desc: 'Una solución completa. Rómpela, y mira qué pasa. O lee sus configuraciones en la Terminal.', make: P(10) },
  { id: 'averia', title: 'Avería sorpresa', th: 'broken', view: 'lab', desc: 'Estaba terminado y algo ha cambiado. Una distinta cada vez: encuéntrala con «Probar a todos».', make: () => phase(10, AV[Math.floor(Math.random() * AV.length)]) },
  { id: 'barato', title: 'La versión barata', th: 'cont', view: 'lab', desc: 'Todo funciona y cuesta 105, con uno de cada cosa. Haz el simulacro.', make: P(10, (S) => { S.core2 = S.fw2 = S.isp2 = false; for (const l of ['a2', 'b2', 'c2', 's2', 'cc', 'f2'] as LId[]) S.w[l].on = false; }) },
  { id: 'abierto', title: 'Todo abierto', th: 'lock', view: 'pol', desc: 'Va perfecto, y cualquiera llega a cualquier sitio. Ciérralo sin cortar a nadie.', make: P(10, (S) => { S.pol = blank().pol; S.pol.net = ['web']; }) },
  { id: 'mitad', title: 'A media obra', th: 'chain', view: 'aud', desc: 'Hay plan, switches y cables. Faltan las rutas, los permisos y todo lo demás.', make: P(5) },
];
