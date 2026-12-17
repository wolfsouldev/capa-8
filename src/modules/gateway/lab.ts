// Módulo 7 · El gateway: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { gev, campus, node, gwOf, mainIf, table, rkey, WAN, type GwS } from '../../labs/gw/store.svelte';

const H = (id: string) => node(id);
const gw = (id: string) => (H(id) ? gwOf(H(id)!) : '');
const pfx = (id: string) => (H(id) ? mainIf(H(id)!)?.prefix : undefined);
const hasRoute = (id: string, key: string, via: string) => !!H(id) && table(H(id)!).some((r) => rkey(r) === key && r.via === via);
const W = WAN[0].ip;

/** con un ejercicio de «¿local o remota?» */
const drill = (s: GwS, who: string, dsts: string[]): GwS => ({ ...s, drill: { k: 'lr', who, dsts } });

export const LESSONS: Lesson[] = [
  {
    id: 'g1', title: '¿Mi red o fuera?', th: 'gw', view: 'lab', setup: () => campus(),
    intro: `<p>En la escuela hay dos redes: el <b>aula</b> (<code>192.168.10.0/24</code>) y el <b>laboratorio</b> (<code>192.168.20.0/24</code>). Las une el <b>router</b>.</p><p>Antes de mandar nada, cada equipo hace una pregunta: <b>¿el destino está en mi red?</b> Si está, se lo entrega directo. Si no, se lo da al <b>gateway</b> (la puerta de enlace): el router de su red.</p>`,
    points: [['check', 'Misma red: entrega directa.'], ['gw', 'Otra red: al gateway.'], ['route', 'Arriba ves la ruta que gana.']],
    steps: [
      { t: 'Haz ping de <b>PC-A</b> a <b>PC-B</b>, que está en su misma red. Mira la tabla de rutas de arriba: ¿qué fila gana?', ok: () => gev.has('ping-pc-a-to-pc-b-ok'), where: 'lab', focus: '#gwdst,#gwsend' },
      { t: 'Ahora de <b>PC-A</b> a <b>PC-L</b>, en el laboratorio. Esta vez gana otra fila y el paquete pasa por el router.', ok: () => gev.has('ping-pc-a-to-pc-l-ok'), where: 'lab', focus: '#gwdst,#gwsend' },
      { t: 'Pulsa el <b>Router</b> en el mapa. En su ficha verás que tiene una IP en cada red.', ok: () => gev.has('sel-router'), where: 'lab', focus: '[data-node="router"]' },
    ],
    quiz: [
      { q: 'PC-A (<code>192.168.10.23/24</code>) hace ping a <code>192.168.10.50</code>. ¿Pasa por el router?', opts: ['Sí, siempre', 'No: está en su misma red y va directo', 'Solo si es Windows'], a: 1, why: 'Con /24, las dos dan la red 192.168.10.0: es su misma red. El switch la entrega directo, sin router.' },
      { q: '¿Cuál es el gateway de PC-L, en el laboratorio?', opts: ['192.168.10.1', '192.168.20.1', '198.51.100.7'], a: 1, why: 'El gateway tiene que estar en tu red. Para el laboratorio, el router es 192.168.20.1: su IP en esa red.' },
    ],
    outro: 'Has visto la decisión desde fuera. Ahora vamos a hacer la cuenta que hay detrás, fila a fila.',
  },
  {
    id: 'g2', title: 'La cuenta del AND', th: 'mask', view: 'rutas',
    setup: () => drill(campus(), 'pc-a', ['192.168.10.200', '192.168.20.10', '192.168.10.1', W, '192.168.11.5']),
    intro: `<p>La tabla de rutas es una lista de redes. Para cada fila, el equipo hace la cuenta del módulo 5: <b>IP de destino AND máscara de la fila</b>. Si sale la red de la fila, esa fila <b>coincide</b>.</p><p>La ruta <code>default</code> tiene máscara <code>0.0.0.0</code> (/0): coincide con cualquier IP. Por eso es la de último recurso.</p>`,
    points: [['mask', 'IP AND máscara = red.'], ['check', 'Si da la red de la fila, coincide.'], ['route', 'La default coincide con todo.']],
    steps: [
      { t: 'En <b>Tabla de rutas</b>, pulsa <code>192.168.20.30</code>. Mira qué filas coinciden y cuál gana.', ok: () => gev.has('rq-pc-a-192.168.20.30'), where: 'rutas', focus: '[data-rq-chip="192.168.20.30"]' },
      { t: 'Ahora pulsa <code>192.168.10.50</code>. Coinciden dos filas: ¿por qué gana la directa?', ok: () => gev.has('rq-pc-a-192.168.10.50') && gev.has('rq-win-192.168.10.0/24'), where: 'rutas', focus: '[data-rq-chip="192.168.10.50"]' },
      { t: 'Cambia a <b>Windows (route print)</b>: es la misma tabla con otra pinta.', ok: () => gev.has('fmt-win'), where: 'rutas', focus: '[data-fmt="win"]' },
      { t: 'Resuelve el ejercicio de la consola: ¿cada destino es local o va al gateway? Pulsa <b>Comprobar</b>.', ok: () => gev.has('lr-ok'), where: 'rutas', focus: '[data-drill]' },
    ],
    quiz: [
      { q: 'Destino <code>192.168.11.5</code>, tu IP <code>192.168.10.23/24</code>. ¿Local o remota?', opts: ['Local: se parece mucho', 'Remota: con /24 da 192.168.11.0, otra red', 'Depende del switch'], a: 1, why: 'No importa lo que se parezcan: la máscara /24 compara los tres primeros números, y 11 ≠ 10.' },
      { q: 'Coinciden <code>default</code> y <code>192.168.10.0/24</code>. ¿Cuál se usa?', opts: ['La default, porque va primero', 'La /24: gana el prefijo más largo', 'Las dos a la vez'], a: 1, why: 'Siempre gana la más concreta, la de prefijo más largo. La default (/0) solo gana si no coincide nada más.' },
    ],
    outro: 'Ya sabes por qué el paquete va al router. Vamos a seguirlo dentro: qué le pasa a la trama al cruzarlo.',
  },
  {
    id: 'g3', title: 'Las MAC cambian, las IP no', th: 'mac', view: 'lab', setup: () => campus(),
    intro: `<p>Cuando PC-A manda algo a PC-L, la trama va a la <b>MAC del router</b> (ARP pregunta por el gateway, no por el destino), pero el paquete de dentro lleva la <b>IP de PC-L</b>.</p><p>El router abre la trama, mira la IP, resta 1 al TTL y monta una <b>trama nueva</b> para el laboratorio. Cambian las MAC; las IP siguen igual.</p>`,
    points: [['mac', 'Cada tramo: MAC nuevas.'], ['ipnet', 'La IP llega igual de punta a punta.'], ['clock', 'Cada router: TTL − 1.']],
    steps: [
      { t: 'Haz ping de <b>PC-A</b> a <b>PC-L</b> y mira la tira de abajo en cada tramo.', ok: () => gev.has('ping-pc-a-to-pc-l-ok') && gev.has('anim-ping'), where: 'lab', focus: '#gwdst,#gwsend' },
      { t: 'En la consola, pulsa el <b>tramo 2</b> (Router → PC-L). Lo amarillo es lo que cambió respecto al tramo 1.', ok: () => gev.has('leg-2'), where: 'lab', focus: '[data-leg="2"]' },
      { t: 'Pulsa uno de los tramos de <b>vuelta</b>: la respuesta hace lo mismo al revés.', ok: () => gev.has('leg-back'), where: 'lab', focus: '[data-legs]' },
      { t: 'Haz ping de PC-A a <b>Internet</b>. En el tramo que sale a Internet cambia algo más: la IP de origen.', ok: () => gev.has('ping-pc-a-inet-ok'), where: 'lab', focus: '#gwdst,#gwsend' },
    ],
    quiz: [
      { q: 'En el tramo Router → PC-L, la MAC de origen es…', opts: ['La de PC-A', 'La del router (su interfaz del laboratorio)', 'La del switch'], a: 1, why: 'El router monta una trama nueva y la manda él, por su eth1. La MAC de PC-A se quedó en el aula.' },
      { q: 'La IP de origen que ve PC-L es…', opts: ['La del router', 'La de PC-A, 192.168.10.23', '0.0.0.0'], a: 1, why: 'Las IP van de punta a punta: PC-L sabe que el ping viene de PC-A y le contesta a él. (En Internet, el NAT sí la cambia.)' },
      { q: 'En la caché ARP de PC-A, tras el ping a PC-L, aparece…', opts: ['La MAC de PC-L', 'La MAC del router', 'Las dos'], a: 1, why: 'ARP no sale de tu red. PC-A solo habló por ARP con el router; la MAC de PC-L no la ha visto nunca.' },
    ],
    outro: 'Ahora la tabla de rutas de verdad, desde el terminal de Linux.',
  },
  {
    id: 'g4', title: 'La tabla en el terminal', th: 'build', view: 'term', setup: () => campus(),
    intro: `<p>En Linux la tabla de rutas se ve con <code>ip route</code>. Un PC normal tiene dos líneas:</p><ul><li><code>default via 192.168.10.1 dev eth0</code>: «lo que no sepa dónde va, al 192.168.10.1». Es el gateway.</li><li><code>192.168.10.0/24 dev eth0 proto kernel scope link</code>: su propia red, directa. La crea el sistema al poner la IP.</li></ul><p>Y con <code>ip route get</code> le preguntas qué haría con una IP concreta.</p>`,
    points: [['build', 'ip route: la tabla.'], ['route', 'ip route get: qué ruta usaría.'], ['mask', 'route -n: con máscaras.']],
    steps: [
      { t: 'Mira la tabla de PC-A: <code>ip route</code>.', ok: () => gev.has('route-show'), where: 'term', focus: '.sug button' },
      { t: 'Pregúntale por PC-L: <code>ip route get 192.168.20.30</code>. Fíjate en el <code>via</code>.', ok: () => gev.has('route-get-via-192.168.10.1'), where: 'term' },
      { t: 'Y por PC-B: <code>ip route get 192.168.10.50</code>. Ahora no hay <code>via</code>: va directo.', ok: () => gev.has('route-get-direct'), where: 'term' },
      { t: 'El formato antiguo, con máscaras: <code>route -n</code>. La <b>G</b> de Flags marca las rutas que usan gateway.', ok: () => gev.has('route-n'), where: 'term' },
    ],
    quiz: [
      { q: 'En <code>ip route</code>, ¿qué línea dice cuál es el gateway?', opts: ['La que empieza por default', 'La que dice proto kernel', 'La última'], a: 0, why: 'default via X: todo lo que no coincida con otra ruta, a X. Esa X es el gateway.' },
      { q: '<code>ip route get 192.168.10.50</code> responde sin <code>via</code>. Significa que…', opts: ['No hay ruta', 'Está en su red: lo entrega directo', 'Va a Internet'], a: 1, why: 'Sin via, el siguiente salto es el propio destino: está en la misma red.' },
    ],
    outro: '¿Y si falta la línea default? Vamos a quitarla y ver qué pasa.',
  },
  {
    id: 'g5', title: 'Sin gateway', th: 'broken', view: 'term', setup: () => campus({ a: { gw: '' } }),
    intro: `<p>A PC-A le han puesto la IP a mano… y se olvidaron del gateway. Su tabla solo tiene la ruta de su red.</p><p>Lo curioso: <b>su red funciona perfectamente</b>. Lo que falla es todo lo de fuera, y con un mensaje muy concreto: <code>Network is unreachable</code>. Ni siquiera lo intenta.</p>`,
    points: [['broken', 'Sin default: solo su red.'], ['warn', 'Network is unreachable.'], ['build', 'sudo ip route add default via…']],
    steps: [
      { t: 'Prueba tu red: <code>ping -c 2 192.168.10.50</code>. Funciona.', ok: () => gev.has('ping-pc-a-to-pc-b-ok'), where: 'term', focus: '.sug button' },
      { t: 'Ahora el laboratorio: <code>ping -c 2 192.168.20.30</code>.', ok: () => gev.has('ping-pc-a-no-route'), where: 'term' },
      { t: 'Mira por qué: <code>ip route</code>. Falta la línea default.', ok: () => gev.has('route-show'), where: 'term' },
      { t: 'Pon el gateway: <code>sudo ip route add default via 192.168.10.1</code>.', ok: () => gev.has('gw-pc-a-192.168.10.1'), where: 'term' },
      { t: 'Repite el ping a <code>192.168.20.30</code>.', ok: () => gev.has('ping-pc-a-to-pc-l-ok'), where: 'term' },
    ],
    quiz: [
      { q: 'Sin gateway, un ping a otra red dice…', opts: ['Destination Host Unreachable', 'Network is unreachable', 'Request timed out'], a: 1, why: 'No hay ninguna ruta que coincida: el sistema ni siquiera manda el paquete.' },
      { q: 'Un equipo sin gateway…', opts: ['No funciona en absoluto', 'Habla con su red, pero con nada de fuera', 'Solo llega a Internet'], a: 1, why: 'La ruta de su propia red la tiene siempre. Lo que falta es la salida.' },
    ],
    outro: 'Tener gateway no basta: tiene que ser el bueno. Vamos a ver qué pasa con uno mal puesto.',
  },
  {
    id: 'g6', title: 'Un gateway equivocado', th: 'warn', view: 'lab', setup: () => campus({ b: { gw: '192.168.10.254' } }, { edit: 'gw' }),
    intro: `<p>A PC-B le pusieron de gateway <code>192.168.10.254</code>. Está en su red, así que el sistema lo acepta… pero ahí no hay ningún router.</p><p>El gateway tiene que cumplir tres cosas: estar <b>en tu red</b>, <b>existir</b> y <b>ser un router</b>.</p>`,
    points: [['warn', 'En tu red, que exista y que sea router.'], ['broken', 'Si no existe: falla el ARP.'], ['two', 'Si es un PC: no reenvía.']],
    steps: [
      { t: 'Elige <b>Desde: PC-B</b> y haz ping a <b>PC-L</b>. ¿Quién contesta al ARP por el .254?', ok: () => gev.has('ping-pc-b-to-pc-l-unreach'), where: 'lab', focus: '#gwsrc,#gwdst,#gwsend' },
      { t: 'Abre la ficha de PC-B y ponle de gateway a <b>PC-A</b>: <code>192.168.10.23</code>. Guarda y repite el ping.', ok: () => gev.has('gw-pc-b-192.168.10.23') && gev.has('why-not-router'), where: 'lab', focus: '[data-node="pc-b"],[data-f="gw"],[data-save],#gwsend' },
      { t: 'PC-A recibe la trama pero no es un router. Ahora pon el gateway bueno, <code>192.168.10.1</code>, y repite.', ok: () => gev.has('ping-pc-b-to-pc-l-ok'), where: 'lab', focus: '[data-f="gw"],[data-save],#gwsend' },
    ],
    quiz: [
      { q: 'Gateway <code>192.168.10.254</code>, que no existe. El ping a otra red dice…', opts: ['Network is unreachable', 'Destination Host Unreachable, desde tu propia IP', 'Time to live exceeded'], a: 1, why: 'Hay ruta, así que lo intenta: pregunta por ARP la MAC del .254 y nadie contesta. Tu propio equipo avisa.' },
      { q: 'Si pones de gateway a otro PC (sin reenvío activado)…', opts: ['Funciona igual', 'Le llegan las tramas, pero las tira: la IP no es suya', 'El switch lo corrige'], a: 1, why: 'Un PC normal no reenvía paquetes de otros. El gateway tiene que ser un router (o un equipo con ip_forward).' },
    ],
    outro: 'Hasta ahora miramos la ida. Pero un ping necesita también la vuelta.',
  },
  {
    id: 'g7', title: 'La vuelta también cuenta', th: 'two', view: 'lab', setup: () => campus({ s: { gw: '' } }, { edit: 'gw' }),
    intro: `<p>Un ping es un viaje de <b>ida y vuelta</b>. Para contestar, el destino también tiene que saber llegar hasta ti: hace su propia cuenta con <b>su</b> tabla de rutas.</p><p>Al Servidor del laboratorio le falta el gateway. Desde el aula, tu ping <b>llega</b>… pero la respuesta no sabe volver.</p>`,
    points: [['two', 'Ida y vuelta: dos tablas.'], ['broken', 'Timeout no siempre es culpa tuya.'], ['check', 'Prueba desde su propia red.']],
    steps: [
      { t: 'Haz ping de <b>PC-A</b> al <b>Servidor</b>. Mira bien dónde se para.', ok: () => gev.has('why-no-return'), where: 'lab', focus: '#gwdst,#gwsend' },
      { t: 'Ahora desde <b>PC-L</b>, que está en la red del servidor.', ok: () => gev.has('ping-pc-l-to-servidor-ok'), where: 'lab', focus: '#gwsrc,#gwdst,#gwsend' },
      { t: 'Abre la ficha del <b>Servidor</b>, ponle el gateway <code>192.168.20.1</code> y repite el ping desde PC-A.', ok: () => gev.has('ping-pc-a-to-servidor-ok'), where: 'lab', focus: '[data-node="servidor"],[data-f="gw"],[data-save],#gwsrc,#gwsend' },
    ],
    quiz: [
      { q: 'Tu ping a un servidor de otra red da timeout, pero desde su propia red contesta. ¿Qué miras primero?', opts: ['Tu cable', 'El gateway del servidor: quizá no sabe volver', 'El DNS'], a: 1, why: 'Si contesta a su red, está vivo y sin firewall para el ping. Lo que falla es la ruta de vuelta hacia la tuya.' },
      { q: 'Para contestar a PC-A, el servidor usa…', opts: ['La tabla de rutas de PC-A', 'Su propia tabla de rutas', 'La del switch'], a: 1, why: 'Cada equipo decide con su tabla. La respuesta es un paquete nuevo, del servidor hacia PC-A.' },
    ],
    outro: 'Última pieza: redes que tu gateway no conoce. Ahí hace falta una ruta estática.',
  },
  {
    id: 'g8', title: 'Otra red, otro router', th: 'route', view: 'term', setup: () => campus({ taller: true }),
    intro: `<p>Han montado la red del <b>taller</b> (<code>10.99.0.0/24</code>) detrás de un segundo router, el <b>Router 2</b> (<code>192.168.10.254</code> en el aula). El router principal no sabe nada de esa red.</p><p>Si PC-A manda algo al taller, la ruta default lo lleva al router principal, que lo saca a Internet… donde se pierde. La solución: una <b>ruta estática</b> en PC-A que diga «para el taller, ve por el Router 2».</p>`,
    points: [['route', 'Ruta estática: red + via.'], ['check', 'Gana por prefijo más largo.'], ['star', 'traceroute enseña el primer salto.']],
    steps: [
      { t: 'Prueba: <code>ping -c 2 10.99.0.20</code>. No contesta nadie.', ok: () => gev.has('ping-pc-a-to-pc-t-timeout'), where: 'term', focus: '.sug button' },
      { t: 'Mira por dónde va: <code>traceroute 10.99.0.20</code>. Sale por tu gateway hacia Internet.', ok: () => gev.has('trace-first-192.168.10.1'), where: 'term' },
      { t: 'Añade la ruta: <code>sudo ip route add 10.99.0.0/24 via 192.168.10.254</code>.', ok: () => gev.has('route-add-10.99.0.0/24-192.168.10.254'), where: 'term' },
      { t: 'Compruébalo con <code>ip route get 10.99.0.20</code> y haz el ping otra vez.', ok: () => gev.has('ping-pc-a-to-pc-t-ok'), where: 'term' },
    ],
    quiz: [
      { q: 'PC-A tiene <code>default via 192.168.10.1</code> y <code>10.99.0.0/24 via 192.168.10.254</code>. Un paquete a <code>10.99.0.20</code> va por…', opts: ['192.168.10.1, porque es el gateway', '192.168.10.254: su ruta es más concreta', 'Los dos'], a: 1, why: 'Coinciden las dos, pero /24 es más largo que /0: gana la estática.' },
      { q: 'El <code>via</code> de una ruta estática tiene que ser…', opts: ['Cualquier IP', 'Un router de tu red', 'La IP del destino'], a: 1, why: 'Como el gateway: un vecino al que puedas mandarle la trama directamente. Si no, Linux dice «Nexthop has invalid gateway».' },
    ],
    outro: 'Ya entiendes cómo sale un paquete de tu red y cómo vuelve. A por los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'gc1', lvl: 'BÁSICO', title: '¿Local o remota?', th: 'mask', view: 'rutas',
    setup: () => drill(campus({ a: { prefix: 27 } }), 'pc-a', ['192.168.10.30', '192.168.10.50', '192.168.10.1', '192.168.10.33', '192.168.20.30']),
    brief: `<p>A PC-A le han puesto una máscara más pequeña: <code>192.168.10.23/27</code>. Su red ya no es todo el aula. Para cada destino, di si lo entrega directo o se lo manda al gateway.</p>`,
    hints: ['Con /27 la red es de 32 en 32: 192.168.10.0 a 192.168.10.31.', 'Usa la vista Tabla de rutas con cada IP: la cuenta sale fila a fila.', 'El .50 está en el mismo switch, pero fuera de su /27: va por el router.'],
    checks: [['Los cinco bien', () => gev.has('lr-ok')]],
  },
  {
    id: 'gc2', lvl: 'BÁSICO', title: 'Dales salida', th: 'gw', view: 'lab', setup: () => campus({ b: { gw: '' }, l: { gw: '' } }, { edit: 'gw' }),
    brief: `<p>PC-B y PC-L solo hablan con los de su red. Ponles el gateway correcto a cada uno y comprueba que los dos llegan a Internet.</p>`,
    hints: ['El gateway es la IP del router en la red de cada uno.', 'Mira la ficha del Router: una IP por interfaz.', 'Después, ping a Internet desde cada uno.'],
    checks: [
      ['Gateway de PC-B', () => gw('pc-b') === '192.168.10.1'],
      ['Gateway de PC-L', () => gw('pc-l') === '192.168.20.1'],
      ['PC-B llega a Internet', () => gev.has('ping-pc-b-inet-ok')],
      ['PC-L llega a Internet', () => gev.has('ping-pc-l-inet-ok')],
    ],
  },
  {
    id: 'gc3', lvl: 'INTERMEDIO', title: 'La máscara traidora', th: 'mask', view: 'lab', setup: () => campus({ a: { prefix: 16 } }, { edit: 'all' }),
    brief: `<p>PC-A navega por Internet sin problemas, pero no llega a nadie del laboratorio. Su gateway está bien puesto. Encuentra el fallo y arréglalo.</p>`,
    hints: ['Haz ping de PC-A a PC-L y mira qué fila de su tabla gana.', 'Con /16, ¿192.168.20.30 está en su red?', 'Cree que el laboratorio es local y pregunta por ARP… en el aula. Corrige la máscara.'],
    checks: [
      ['Máscara de PC-A arreglada', () => pfx('pc-a') === 24],
      ['PC-A llega a PC-L', () => gev.has('ping-pc-a-to-pc-l-ok')],
      ['Y sigue llegando a Internet', () => gev.has('ping-pc-a-inet-ok')],
    ],
  },
  {
    id: 'gc4', lvl: 'INTERMEDIO', title: 'El laboratorio mudo', th: 'two', view: 'lab', setup: () => campus({ s: { gw: '192.168.20.254' }, l: { gw: '' } }, { edit: 'gw' }),
    brief: `<p>Desde el aula nadie consigue respuesta del Servidor, y PC-L no sale a Internet. Los dos están encendidos y sin firewall. Arregla el laboratorio.</p>`,
    hints: ['Haz ping al Servidor desde PC-A y desde PC-L. ¿Dónde se para?', 'Mira el gateway de cada uno en su ficha.', 'En el laboratorio, el router es el 192.168.20.1.'],
    checks: [
      ['PC-A recibe respuesta del Servidor', () => gev.has('ping-pc-a-to-servidor-ok')],
      ['PC-L llega a Internet', () => gev.has('ping-pc-l-inet-ok')],
    ],
  },
  {
    id: 'gc5', lvl: 'AVANZADO', title: 'Llega al taller', th: 'route', view: 'term', setup: () => campus({ taller: true }),
    brief: `<p>Desde PC-A tienes que llegar a <b>PC-Taller</b> (<code>10.99.0.20</code>), que está detrás del Router 2. No puedes tocar los routers. Y PC-A tiene que seguir saliendo a Internet por el router principal.</p>`,
    hints: ['ip route: ¿hay alguna fila que coincida con 10.99.0.20 además de la default?', 'Una ruta estática: la red del taller, via la IP del Router 2 en el aula.', 'sudo ip route add 10.99.0.0/24 via 192.168.10.254. No cambies la default.'],
    checks: [
      ['Ruta al taller por el Router 2', () => hasRoute('pc-a', '10.99.0.0/24', '192.168.10.254')],
      ['Ping a PC-Taller', () => gev.has('ping-pc-a-to-pc-t-ok')],
      ['traceroute: el primer salto es el Router 2', () => gev.has('trace-first-192.168.10.254')],
      ['El gateway sigue siendo 192.168.10.1', () => gw('pc-a') === '192.168.10.1'],
      ['Y llega a Internet', () => gev.has('ping-pc-a-inet-ok')],
    ],
  },
  {
    id: 'gc6', lvl: 'AVANZADO', title: 'Tres averías', th: 'broken', view: 'lab',
    setup: () => campus({ b: { gw: '' }, l: { prefix: 16 }, s: { gw: '192.168.20.30' } }, { edit: 'all' }),
    brief: `<p>Lunes por la mañana: «desde el aula no va nada del laboratorio». Hay <b>tres</b> fallos de configuración repartidos por la red. Encuéntralos todos sin tocar el router.</p>`,
    hints: ['Prueba desde cada PC del aula a cada equipo del laboratorio, y mira dónde se para cada ping.', 'Revisa en cada ficha: IP, máscara y gateway. ¿Cuál es raro?', 'Uno no tiene gateway, otro tiene la máscara demasiado grande y otro usa de gateway a un PC.'],
    checks: [
      ['PC-B llega al Servidor', () => gev.has('ping-pc-b-to-servidor-ok')],
      ['PC-A llega a PC-L', () => gev.has('ping-pc-a-to-pc-l-ok')],
      ['El Servidor llega a Internet', () => gev.has('ping-servidor-inet-ok')],
    ],
  },
];

// averías al azar
const FAULTS: (() => GwS)[] = [
  () => campus({ a: { gw: '' } }, { edit: 'all' }),
  () => campus({ b: { gw: '192.168.10.254' } }, { edit: 'all' }),
  () => campus({ s: { gw: '' } }, { edit: 'all' }),
  () => campus({ l: { prefix: 16 } }, { edit: 'all' }),
  () => campus({ r1: { fwd: false } }, { edit: 'all' }),
  () => campus({ b: { gw: '192.168.10.200' } }, { edit: 'all' }),
];

export const PRESETS: Preset[] = [
  { id: 'campus', title: 'La escuela', th: 'gw', view: 'lab', desc: 'El aula y el laboratorio unidos por el router, con salida a Internet. Haz ping entre redes y mira la trama en cada tramo.', make: () => campus({}, { edit: 'all' }) },
  { id: 'rutas', title: 'Tabla de rutas', th: 'route', view: 'rutas', desc: 'Elige un equipo o el router y pregunta por dónde saldría cada IP, en formato Linux o Windows.', make: () => campus({ taller: true }, { edit: 'all' }) },
  { id: 'term', title: 'Terminal', th: 'build', view: 'term', desc: 'ip route, ip route get, route -n, traceroute y rutas estáticas desde cualquier equipo.', make: () => campus({ taller: true }, { edit: 'all' }) },
  { id: 'taller', title: 'Dos routers', th: 'star', view: 'lab', desc: 'La escuela con la red del taller detrás de un segundo router. ¿Quién sabe llegar a quién?', make: () => campus({ taller: true }, { edit: 'all' }) },
  { id: 'averia', title: 'Avería al azar', th: 'broken', view: 'lab', desc: 'Sin gateway, un gateway que no existe, una máscara mal, la vuelta rota o un router que no reenvía. Cárgalo otra vez para otra.', make: () => FAULTS[Math.floor(Math.random() * FAULTS.length)]() },
];
