// Módulo 22: OSPF. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, K, gev } from '../../labs/ospf/store.svelte';
import { rt, ifN, areaOf, isPassive, linkState, roleOf, reach, allInner, after, trip, lookup, host, clone, settle, INNER, type ONet } from '../../engine/ospf';
import { net, good, C, type Opt, type Cmds } from '../../labs/ospf/scene';

const S = (o: Opt = {}) => () => net(o);
const N = () => G.S;
const any = (...e: string[]) => e.some((x) => gev.has(x));
const area = (r: string, i: string) => areaOf(rt(N(), r), ifN(rt(N(), r), i)!);
const pass = (r: string, i: string) => isPassive(rt(N(), r), ifN(rt(N(), r), i)!);
const link = (a: string, b: string, s: string) => linkState(K().N, a, b, s).st;
const role = (n: ONet, r: string) => roleOf(n, rt(n, r), rt(n, r).ifs.find((i) => i.seg === 't')!);
const way = (a: string, b: string) => trip(K(), a, host(b)!.ip).go.path.join('-');
const ref = (r: string) => rt(N(), r).p?.ref ?? 0;
const RS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];
const LANS: [string, string][] = [['r1', 'Gi0/3'], ['r2', 'Gi0/1'], ['r3', 'Gi0/1'], ['r6', 'Gi0/1'], ['r6', 'Gi0/2']];

const FAULTS: Cmds = {
  r2: ['interface g0/0', 'ip ospf hello-interval 5'],
  r3: ['router ospf 1', 'passive-interface g0/0'],
  r6: C.area1.r6,
};
const ODD: Cmds = {
  r5: ['interface f1/0', 'ip mtu 1400'],
  r2: ['ip route 10.34.30.0 255.255.255.0 10.34.255.10'],
};
// el router-id repetido solo se usa si el proceso arranca con él: se pone antes que los network
const BASE_ODD: Cmds = { ...C.base, r3: ['router ospf 1', 'router-id 2.2.2.2', ...C.base.r3.slice(2)] };

export const LESSONS: Lesson[] = [
  {
    id: 'o1', title: 'Rutas que se cuentan solas', th: 'route', view: 'lab', setup: S({ term: 'r2' }),
    intro: `<p>El campus tiene ya seis routers. En el módulo 16 escribías cada ruta a mano, en cada router, a la ida y a la vuelta. Con seis routers son decenas de líneas, y si se corta un cable, nadie las cambia por ti.</p><p>Con <b>OSPF</b> cada router cuenta a sus vecinos qué redes tiene, y todos calculan sus rutas. Dos líneas por router: <code>router ospf 1</code> y un <code>network</code> que dice <b>qué interfaces</b> participan y en qué <b>área</b>.</p>`,
    points: [['route', 'Se cuentan las redes.'], ['two', 'Con sus vecinos.'], ['save', 'Y se arreglan solos.']],
    steps: [
      { t: 'Haz un ping del <b>PC de un profesor</b> a <b>Moodle</b>: R2 no tiene ruta.', ok: () => gev.has('test-profe-moodle-noroute'), where: 'lab', focus: '#osfrom,#osdest,#osgo' },
      { t: 'En <b>Routers</b>, en <b>R1</b>: <b>Encender OSPF</b> y añade el network <code>10.34.0.0 0.0.255.255</code> en el área <code>0</code>.', ok: () => area('r1', 'Gi0/0') === 0 && area('r1', 'Gi0/3') === 0, where: 'panel', focus: '[data-rt="r1"],[data-ospf-on],[data-net-go]' },
      { t: 'Lo mismo en <b>R2</b>.', ok: () => area('r2', 'Gi0/0') === 0 && area('r2', 'Gi0/1') === 0, where: 'panel', focus: '[data-rt="r2"],[data-ospf-on],[data-net-go]' },
      { t: 'En la <b>Terminal</b> de <b>R2</b>, escribe <code>show ip ospf neighbor</code>: R1 sale en <b>FULL</b>. Y con <code>show ip route</code>, las rutas con una <b>O</b>.', ok: () => gev.has('show-nbr-r2') && gev.has('show-route-r2'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Repite el ping del <b>profesor</b> a <b>Moodle</b>: llega y vuelve.', ok: () => gev.has('reach-profe-moodle'), where: 'lab', focus: '#osgo' },
    ],
    quiz: [
      { q: '¿Qué hace «network 10.34.0.0 0.0.255.255 area 0»?', opts: ['Anuncia la red 10.34.0.0/16', 'Mete en OSPF las interfaces cuya IP cae ahí', 'Crea una ruta estática'], a: 1, why: 'Dice qué interfaces participan. Lo que se anuncia es la red de cada una, con su máscara de verdad.' },
      { q: '¿Qué significa una O delante de una ruta?', opts: ['Que está apagada', 'Que la aprendió por OSPF', 'Que es la ruta por defecto'], a: 1, why: 'C, conectada; S, estática; O, OSPF.' },
    ],
    outro: 'Dos líneas por router y las rutas aparecen solas. Antes de contarse nada, los routers tienen que conocerse: para eso están los hello.',
  },
  {
    id: 'o2', title: 'Hello: así se hacen vecinos', th: 'shake', view: 'lab', setup: S({ cmds: [C.base], term: 'r1' }),
    intro: `<p>Cada 10 segundos, cada router saluda por sus interfaces: un paquete <b>hello</b> a la dirección <code>224.0.0.5</code>. Si dos routers se oyen y <b>encajan</b>, se hacen vecinos, se cuentan sus mapas y llegan a <b>FULL</b>.</p><p>Para encajar tienen que coincidir el <b>área</b>, los <b>temporizadores</b> (hello y dead), la <b>red y máscara</b> del cable y la <b>clave</b>, si la hay. Si algo no coincide, no se dicen nada, y es el fallo más típico de OSPF.</p>`,
    points: [['shake', 'Un hello cada 10 s.'], ['clock', '40 s callado: muerto.'], ['warn', 'Todo tiene que encajar.']],
    steps: [
      { t: 'Pulsa <b>Ver los hello</b> y sigue los pasos hasta FULL.', ok: () => gev.has('see-hello'), where: 'lab', focus: '#oshello' },
      { t: 'En la terminal de <b>R1</b>: <code>show ip ospf neighbor</code>. Tiene cuatro.', ok: () => gev.has('show-nbr-r1'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Rompe algo: en <b>Routers</b>, en <b>R2</b>, pon el hello de <b>Gi0/0</b> a <code>5</code>.', ok: () => gev.has('hello-r2'), where: 'panel', focus: '[data-rt="r2"],[data-if-hello="Gi0/0"]' },
      { t: 'R1 y R2 ya no son vecinos. En la terminal de <b>R1</b>, <code>debug ip ospf hello</code> dice por qué: <b>R</b> es lo que recibe, <b>C</b> lo que tiene.', ok: () => any('debug-r1', 'debug-r2'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Arréglalo: borra ese hello en R2 (o <code>no ip ospf hello-interval</code>).', ok: () => link('r1', 'r2', 'a') === 'full', where: 'panel', focus: '[data-if-hello="Gi0/0"]' },
    ],
    quiz: [
      { q: 'Dos routers en el mismo cable no se hacen vecinos. ¿Qué NO puede ser la causa?', opts: ['Tienen áreas distintas', 'Tienen distinto número de proceso (ospf 1 y ospf 20)', 'Tienen hello distintos'], a: 1, why: 'El número de proceso es solo un nombre dentro de cada router. No viaja en el hello.' },
      { q: 'Con los valores de fábrica, ¿cuánto espera un router antes de dar por muerto a un vecino callado?', opts: ['10 s', '40 s', '4 minutos'], a: 1, why: 'El dead interval es cuatro veces el hello: 4 × 10 s.' },
    ],
    outro: 'Área, tiempos, red y clave: si coinciden, vecinos. Ya en FULL, los dos tienen el mismo mapa. Vamos a verlo.',
  },
  {
    id: 'o3', title: 'El mismo mapa para todos', th: 'ipnet', view: 'db', setup: S({ cmds: [C.base] }),
    intro: `<p>Los routers de OSPF no se pasan rutas: se pasan <b>trozos de mapa</b>, las <b>LSA</b>. Cada router escribe la suya: «soy R3, tengo estas redes y estoy unido a estos». Las demás las copia tal cual y las pasa.</p><p>Al final todos guardan la misma colección, la <b>LSDB</b>. Por eso OSPF es de <b>estado de enlace</b>: cada uno ve la red entera, no solo lo que le cuenta el de al lado.</p>`,
    points: [['ipnet', 'LSA: un trozo de mapa.'], ['two', 'Todos, las mismas.'], ['seq', 'Gana la más nueva.']],
    steps: [
      { t: 'Abre la LSA de <b>R1</b> (tipo 1) y lee lo que cuenta de sí mismo.', ok: () => gev.has('lsa-1-1.1.1.1'), where: 'db', focus: '[data-lsa="1-1.1.1.1"]' },
      { t: 'Compara el mapa de R1 con el de <b>R6</b>, el más lejano: son iguales.', ok: () => gev.has('db-cmp-r1-r6'), where: 'db', focus: '[data-db-cmp]' },
      { t: 'Abre la de tipo 2 que escribe <b>R5</b>: es la troncal, con los tres que están en ella.', ok: () => gev.has('lsa-2-5.5.5.5'), where: 'db', focus: '[data-lsa="2-5.5.5.5"]' },
      { t: 'En el <b>Mapa</b>, corta el cable <b>R2 a R3</b> y mira cómo se reparten las LSA nuevas.', ok: () => gev.has('cut-c'), where: 'lab', focus: '#oscable,#oscut' },
      { t: 'Vuelve a <b>LSDB</b> y abre la de <b>R3</b>: tiene una versión más y un enlace menos.', ok: () => gev.has('lsa-1-3.3.3.3'), where: 'db', focus: '[data-lsa="1-3.3.3.3"]' },
    ],
    quiz: [
      { q: '¿Qué se reparten los routers en OSPF?', opts: ['Sus tablas de rutas', 'Trozos del mapa (LSA), y cada uno calcula sus rutas', 'La configuración'], a: 1, why: 'Todos con el mismo mapa; cada uno saca sus propias rutas de él.' },
      { q: 'Dentro de un área, el mapa de R2 y el de R3 son distintos. ¿Qué significa?', opts: ['Es normal: están en sitios distintos', 'Algo falla: no han terminado de sincronizarse', 'Que tienen costes distintos'], a: 1, why: 'En la misma área la LSDB tiene que ser igual. Lo distinto es la tabla de rutas.' },
    ],
    outro: 'El mismo mapa en todos. Lo que cambia es desde dónde lo mira cada uno: ahí entra Dijkstra.',
  },
  {
    id: 'o4', title: 'Dijkstra, paso a paso', th: 'tree', view: 'spf', setup: S({ cmds: [C.base, C.ref], term: 'r2' }),
    intro: `<p>Con el mapa en la mano, cada router calcula el camino más barato a todos los demás. Es el algoritmo de <b>Dijkstra</b>, que en OSPF se llama <b>SPF</b> (el camino más corto primero).</p><p>Cada salida de un router tiene un <b>coste</b>. Empiezas en ti mismo, con coste 0. En cada paso metes en el árbol al candidato <b>más barato en total</b> y miras si por él se llega mejor a los demás.</p>`,
    points: [['tree', 'Un árbol por router.'], ['seq', 'El más barato, primero.'], ['route', 'De ahí, las rutas.']],
    steps: [
      { t: 'La raíz es <b>R2</b>. Pulsa el candidato que entra ahora: el de menor coste total.', ok: () => gev.has('spf-ok'), where: 'spf', focus: '[data-spf-cand]' },
      { t: 'Sigue hasta terminar el árbol. Fíjate en <b>R3</b>: hay cable directo, pero por R1 sale más barato.', ok: () => gev.has('spf-done-r2'), where: 'spf', focus: '[data-spf-cand],[data-spf-next]' },
      { t: 'Cambia la raíz a <b>R6</b> y termina también el suyo: mismo mapa, otro árbol.', ok: () => gev.has('spf-done-r6'), where: 'spf', focus: '[data-spf-root],[data-spf-cand]' },
      { t: 'Mira la tabla de <b>R2</b> (en <b>Routers</b> o con <code>show ip route</code>): cada coste es el del árbol más el de la última red.', ok: () => any('panel-r2', 'show-route-r2'), where: 'panel', focus: '[data-rt="r2"]' },
    ],
    quiz: [
      { q: 'Candidatos: R3 a coste 10, R4 a coste 2, R5 a coste 2. ¿Quién entra?', opts: ['R3, porque está conectado directamente', 'R4 o R5: los más baratos', 'El de router-id más alto'], a: 1, why: 'Siempre el de menor coste total. Con empate da igual cuál primero.' },
      { q: 'En una ruta, [110/3] quiere decir…', opts: ['110 saltos y 3 routers', 'distancia administrativa 110 (OSPF) y coste 3', 'coste 110 y área 3'], a: 1, why: 'La distancia dice cuánto te fías del origen; el coste, lo largo que es el camino.' },
    ],
    outro: 'Un mapa, seis árboles. Todo depende del coste de cada cable, y ahí OSPF trae una trampa de fábrica.',
  },
  {
    id: 'o5', title: 'La referencia de 100 Mb/s', th: 'bits', view: 'lab', setup: S({ cmds: [C.base], term: 'r3' }),
    intro: `<p>El coste sale de una división: <b>ancho de banda de referencia ÷ ancho de banda del cable</b>. De fábrica la referencia es <b>100 Mb/s</b>, de cuando eso era muchísimo.</p><p>Un cable de 100 Mb/s cuesta 1. Uno de 1000 debería costar 0,1… pero el mínimo es <b>1</b>. Para OSPF, los dos son iguales, y manda el tráfico por el cable viejo si así da menos saltos.</p>`,
    points: [['bits', 'Coste = 100 ÷ Mb/s.'], ['warn', 'Mínimo: 1.'], ['build', 'Súbela en todos.']],
    steps: [
      { t: 'Haz un ping del <b>PC del aula</b> al <b>PC de un profesor</b>: va directo de R3 a R2, por el cable de 100.', ok: () => gev.has('path-aula-profe-r3-r2'), where: 'lab', focus: '#osfrom,#osdest,#osgo' },
      { t: 'Pulsa en el mapa el cable <b>R2 a R3</b>, o escribe <code>show ip ospf interface brief</code> en R3: cuesta 1, igual que los de 1000.', ok: () => any('sel-l-c', 'show-ospfint-r3', 'show-ospfint-r2'), where: 'lab', focus: '[data-cable="c"]' },
      { t: 'En <b>Routers</b>, en R3, pon la referencia en <b>1000 Mb/s</b>.', ok: () => ref('r3') >= 1000, where: 'panel', focus: '[data-rt="r3"],[data-ref]' },
      { t: 'Tiene que ser la misma en todos: pulsa <b>Igual en todos</b>.', ok: () => RS.every((r) => ref(r) === ref('r3') && ref(r) >= 1000), where: 'panel', focus: '[data-ref-all]' },
      { t: 'Repite el ping del <b>aula</b> al <b>profesor</b>: ahora va por R1, dos saltos por cables rápidos.', ok: () => gev.has('path-aula-profe-r3-r1-r2'), where: 'lab', focus: '#osgo' },
    ],
    quiz: [
      { q: 'Con la referencia en 1000, ¿cuánto cuesta un cable de 100 Mb/s?', opts: ['1', '10', '100'], a: 1, why: '1000 ÷ 100 = 10. Y uno de 1 Gb/s, 1.' },
      { q: 'La red tiene enlaces de 10 Gb/s. ¿Qué referencia pones?', opts: ['100, la de siempre', '10000 o más, en todos los routers', '10000, solo en los routers con ese enlace'], a: 1, why: 'Si no es la misma en todos, cada uno mide con una regla distinta.' },
    ],
    outro: 'La primera línea de cualquier OSPF moderno: auto-cost reference-bandwidth, igual en todos. Ahora, lo mejor: cortar cables.',
  },
  {
    id: 'o6', title: 'Se cae un cable', th: 'broken', view: 'lab', setup: S({ cmds: [C.base, C.ref] }),
    intro: `<p>Aquí se ve para qué sirve todo esto. Si cae un enlace, los dos routers de los extremos escriben una LSA nueva, la red se inunda y cada uno recalcula. A eso se le llama <b>converger</b>.</p><p>Lo lento no es calcular: es <b>enterarse</b>. Si el cable va directo de router a router, la interfaz se cae y se nota al momento. Si hay un <b>switch</b> en medio, la tuya sigue encendida: solo notas que el otro ya no saluda, y esperas el <b>dead interval</b>.</p>`,
    points: [['broken', 'Cable directo: al momento.'], ['clock', 'Con switch: 40 s.'], ['save', 'Otro camino, solo.']],
    steps: [
      { t: 'Haz un ping del <b>profesor</b> a <b>Moodle</b>: R2 y R1.', ok: () => gev.has('path-profe-moodle-r2-r1'), where: 'lab', focus: '#osfrom,#osdest,#osgo' },
      { t: 'Corta el cable <b>R1 a R2</b> y mira cómo se entera la red.', ok: () => gev.has('cut-a'), where: 'lab', focus: '#oscable,#oscut' },
      { t: 'Repite el ping: ahora va por R3. Nadie ha tocado una ruta.', ok: () => gev.has('path-profe-moodle-r2-r3-r1'), where: 'lab', focus: '#osgo' },
      { t: 'Repara ese cable y corta el de <b>R5 a la troncal</b>: hay un switch en medio, y tardan 40 segundos en darse cuenta.', ok: () => gev.has('fix-a') && gev.has('conv-40'), where: 'lab', focus: '#oscable,#oscut' },
      { t: 'En la terminal de <b>R1</b>, <code>show logging</code> lo cuenta: <b>Dead timer expired</b>.', ok: () => gev.has('show-log-r1'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: '¿Por qué tarda 40 s en notarse que R5 se cae de la troncal?', opts: ['Porque Dijkstra es lento', 'Porque hay un switch en medio y la interfaz de los demás no se cae: hay que esperar al dead', 'Porque R5 es el DR'], a: 1, why: 'Se puede bajar con hello-interval 1 (dead 4) en todos los de esa red, o usando BFD.' },
    ],
    outro: 'Con otro camino disponible, la red se arregla sola. En la troncal hay algo más: un router que habla en nombre de todos.',
  },
  {
    id: 'o7', title: 'DR y BDR: el portavoz', th: 'root', view: 'lab', setup: S({ cmds: [C.base, C.ref], term: 'r1' }),
    intro: `<p>En una red con muchos routers (un switch con diez), si todos se contaran todo con todos serían 45 parejas. Por eso se elige un portavoz, el <b>DR</b>, y un suplente, el <b>BDR</b>. Los demás (<b>DROTHER</b>) solo se sincronizan con esos dos; entre ellos se quedan en <b>2-WAY</b>, y es normal.</p><p>Gana la <b>prioridad</b> más alta (de fábrica, 1) y, si empatan, el <b>router-id</b> más alto. Pero no hay <b>apropiación</b>: quien ya es DR lo sigue siendo aunque llegue otro mejor.</p>`,
    points: [['root', 'DR: el portavoz.'], ['save', 'BDR: el suplente.'], ['lock', 'No se quita el puesto.']],
    steps: [
      { t: 'En la terminal de <b>R1</b>, <code>show ip ospf neighbor</code>: en la troncal, R5 es DR y R4 es BDR.', ok: () => gev.has('show-nbr-r1'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Queremos que mande el núcleo. En <b>Routers</b>, en <b>R1</b>, pon la prioridad de <b>Gi0/2</b> a <code>100</code>. No pasa nada: el puesto está ocupado.', ok: () => (ifN(rt(N(), 'r1'), 'Gi0/2')!.prio ?? 1) > 1, where: 'panel', focus: '[data-rt="r1"],[data-if-prio="Gi0/2"]' },
      { t: 'En <b>R5</b>, <b>Reiniciar el proceso</b>. R4, el suplente, sube a DR; R1 pasa a BDR.', ok: () => gev.has('clear-proc-r5'), where: 'panel', focus: '[data-rt="r5"],[data-clear]' },
      { t: 'Ahora reinicia <b>R4</b>: R1 ya es el <b>DR</b>.', ok: () => gev.has('clear-proc-r4') && role(N(), 'r1') === 'DR', where: 'panel', focus: '[data-rt="r4"],[data-clear]' },
    ],
    quiz: [
      { q: 'Un vecino sale como 2WAY/DROTHER. ¿Qué haces?', opts: ['Reiniciar los dos routers', 'Nada: es normal entre dos que no son DR ni BDR', 'Cambiar el área'], a: 1, why: 'Solo se llega a FULL con el DR y el BDR. Lo malo es quedarse en EXSTART o INIT.' },
      { q: '¿Qué pasa si pones ip ospf priority 0?', opts: ['Que ese router nunca será DR ni BDR', 'Que será DR siempre', 'Que deja de hablar OSPF'], a: 0, why: 'Útil para routers pequeños que no deben cargar con ese trabajo.' },
    ],
    outro: 'En la troncal manda quien tú digas, si lo decides antes de encender. Ahora la red crece, y con ella el mapa: hora de partirlo en áreas.',
  },
  {
    id: 'o8', title: 'Áreas', th: 'zone', view: 'panel', setup: S({ cmds: [C.base, C.ref, C.passive], term: 'r2' }),
    intro: `<p>Con cientos de routers en un solo mapa, cada cable que se cae hace recalcular a todos. Las <b>áreas</b> lo parten: dentro de cada una, el mapa completo; de las demás, solo la lista de redes y su coste.</p><p>El centro es siempre el <b>área 0</b>, y todas las demás se cuelgan de ella. El router con un pie en cada una es el <b>ABR</b>. La sede (R6) será el <b>área 1</b> y R5, su ABR.</p>`,
    points: [['zone', 'Área 0: el centro.'], ['two', 'ABR: en dos áreas.'], ['sum', 'Y puede resumir.']],
    steps: [
      { t: 'En <b>R6</b>: quita el network del área 0 y añade <code>10.34.0.0 0.0.255.255</code> en el área <code>1</code>.', ok: () => area('r6', 'Fa1/0') === 1 && area('r6', 'Gi0/1') === 1, where: 'panel', focus: '[data-rt="r6"],[data-net-del],[data-net-go]' },
      { t: 'La sede se ha quedado sola. En el <b>Mapa</b>, pulsa el cable <b>R5 a R6</b>: cada lado dice un área.', ok: () => gev.has('sel-l-d'), where: 'lab', focus: '[data-cable="d"]' },
      { t: 'En <b>R5</b>, solo ese cable va al área 1: <code>10.34.255.12 0.0.0.3</code> área <code>1</code>. (Gana el network más concreto.)', ok: () => link('r5', 'r6', 'd') === 'full' && area('r5', 'Fa1/0') === 1 && area('r5', 'Gi0/0') === 0, where: 'panel', focus: '[data-rt="r5"],[data-net-ip],[data-net-go]' },
      { t: 'Mira la tabla de <b>R2</b>: las redes de la sede llevan ahora <b>O IA</b>, de otra área.', ok: () => any('panel-r2', 'show-route-r2'), where: 'panel', focus: '[data-rt="r2"]' },
      { t: 'Son dos líneas que pueden ser una. En <b>R5</b>, <b>Resumir</b> el área 1: <code>10.34.60.0</code>, máscara <code>255.255.254.0</code>.', ok: () => lookup(K(), 'r2', '10.34.61.30')?.prefix === 23, where: 'panel', focus: '[data-rt="r5"],[data-range-go]' },
    ],
    quiz: [
      { q: 'El área 2 solo tiene cable con el área 1. ¿Funciona?', opts: ['Sí, las áreas se pasan las rutas entre ellas', 'No: toda área tiene que tocar el área 0', 'Solo si se resume'], a: 1, why: 'Todo pasa por el área 0. (Hay un apaño, el virtual link, pero es eso: un apaño.)' },
      { q: '¿Qué gana la red al resumir la sede en una línea?', opts: ['Más velocidad en el cable', 'Tablas más cortas, y si allí cae una red los demás ni se enteran', 'Más seguridad'], a: 1, why: 'El resumen no cambia aunque dentro se mueva algo: fuera no hay que recalcular.' },
    ],
    outro: 'Un mapa por área y, entre áreas, solo la lista. Falta que todos sepan salir a Internet.',
  },
  {
    id: 'o9', title: 'Salir a Internet', th: 'gw', view: 'lab', setup: S({ cmds: [C.base, C.ref, C.passive, C.area1, C.range], term: 'r4' }),
    intro: `<p>R4 tiene una ruta por defecto hacia el proveedor, escrita a mano. Los demás no la conocen: OSPF no reparte rutas estáticas si no se lo pides.</p><p>Con <code>default-information originate</code>, R4 (que pasa a ser <b>ASBR</b>, el que trae rutas de fuera) la anuncia a todos. Les llega como <b>O*E2</b>: externa, y candidata a ruta por defecto.</p>`,
    points: [['gw', 'Una sola a mano.'], ['bcast', 'OSPF la reparte.'], ['broken', 'Si cae, desaparece.']],
    steps: [
      { t: 'Haz un ping del <b>PC de un profesor</b> a <b>una web de Internet</b>: R2 no tiene ruta.', ok: () => gev.has('test-profe-web-noroute'), where: 'lab', focus: '#osfrom,#osdest,#osgo' },
      { t: 'En <b>Routers</b>, en <b>R4</b>, marca <b>Repartir mi ruta por defecto</b>.', ok: () => !!rt(N(), 'r4').p?.defOrig, where: 'panel', focus: '[data-rt="r4"],[data-def]' },
      { t: 'Prueba desde la <b>sede</b>, lo más lejos: también sale.', ok: () => gev.has('reach-sede-web'), where: 'lab', focus: '#osfrom,#osdest,#osgo' },
      { t: 'Corta el cable <b>R4 a Internet</b> y repite el ping: ahora se queda en <b>R6</b>. Sin salida, R4 deja de anunciarla.', ok: () => gev.has('cut-isp') && gev.has('test-sede-web-noroute'), where: 'lab', focus: '#oscable,#oscut' },
    ],
    quiz: [
      { q: 'R4 tiene default-information originate, pero nadie recibe la ruta por defecto. ¿Por qué puede ser?', opts: ['Porque R4 no tiene él mismo una ruta por defecto', 'Porque falta el área 1', 'Porque las O*E2 no se ven'], a: 0, why: 'Solo la anuncia si la tiene en su tabla. Con always la anuncia igual, aunque no lleve a ningún sitio.' },
      { q: '¿Qué dice la E2 de una ruta?', opts: ['Que es del área 2', 'Que viene de fuera de OSPF y su coste no aumenta por el camino', 'Que tiene dos saltos'], a: 1, why: 'Con E1, en cambio, sí se le suma el coste de llegar hasta el ASBR.' },
    ],
    outro: 'Una ruta a mano en un solo router, y todo el campus con Internet. Queda una pregunta incómoda: ¿y si quien saluda no es de los tuyos?',
  },
  {
    id: 'o10', title: 'El vecino que no esperabas', th: 'rogue', view: 'lab', setup: S({ cmds: [C.base, C.ref], rogue: true, term: 'r3' }),
    intro: `<p>El <code>network 10.34.0.0 0.0.255.255</code> metió en OSPF <b>todas</b> las interfaces, también las de las aulas. R3 saluda ahí cada 10 segundos… y alguien con un portátil le ha contestado.</p><p>Ya son vecinos. El portátil anuncia <code>10.34.30.20/32</code>, la IP de Moodle, y como es más concreta que la red de los servidores, <b>todos los routers</b> se lo creen.</p>`,
    points: [['rogue', 'Cualquiera puede saludar.'], ['mute', 'Pasiva: sin hello.'], ['lock', 'Y clave entre routers.']],
    steps: [
      { t: 'Haz un ping del <b>PC de un profesor</b> a <b>Moodle</b> y mira quién contesta.', ok: () => gev.has('test-profe-moodle-hijack'), where: 'lab', focus: '#osfrom,#osdest,#osgo' },
      { t: 'En la terminal de <b>R3</b>, <code>show ip ospf neighbor</code>: hay un vecino con una IP de las aulas.', ok: () => any('show-nbr-r3', 'panel-r3'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En <b>Routers</b>, en <b>R3</b>, marca <b>Gi0/1</b> como <b>pasiva</b>: anuncia la red de las aulas, pero no saluda ni escucha.', ok: () => pass('r3', 'Gi0/1'), where: 'panel', focus: '[data-rt="r3"],[data-if-pass="Gi0/1"]' },
      { t: 'Repite el ping: contesta el Moodle de verdad.', ok: () => gev.has('reach-profe-moodle'), where: 'lab', focus: '#osgo' },
      { t: 'Las demás redes de usuarios están igual de abiertas. Haz pasivas <b>Gi0/3</b> de R1, <b>Gi0/1</b> de R2 y <b>Gi0/1</b> y <b>Gi0/2</b> de R6.', ok: () => LANS.every(([r, i]) => pass(r, i)), where: 'panel', focus: '[data-rt],[data-if-pass]' },
    ],
    quiz: [
      { q: '¿Qué hace passive-interface en la red de las aulas?', opts: ['Deja de anunciar esa red', 'La sigue anunciando, pero sin buscar vecinos ahí', 'Apaga la interfaz'], a: 1, why: 'La red sigue en el mapa. Lo que desaparece son los hello.' },
      { q: 'En la troncal sí hacen falta vecinos. ¿Cómo evitas que se cuele uno?', opts: ['Con passive-interface', 'Con autenticación: una clave que todos comparten', 'Con otro número de proceso'], a: 1, why: 'ip ospf authentication message-digest y la misma clave en todos. Quien no la tenga, no encaja.' },
    ],
    outro: 'Pasiva donde haya usuarios; clave donde haya routers. Con esto ya puedes montar el OSPF del campus: a los retos.',
  },
];

const sole = (r: string) => K().rib[r].filter((e) => e.dst.startsWith('10.34.60.') || e.dst.startsWith('10.34.61.'));
export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'OSPF en los seis', th: 'route', view: 'panel', setup: S(),
    brief: 'Ningún router habla OSPF. Enciéndelo en los seis para que todo el campus se vea: aulas, profesores, Moodle y la sede. Y que cada router tenga su <b>router-id</b> puesto a mano, para reconocerlos.',
    hints: ['En cada uno: router ospf 1, router-id N.N.N.N y network 10.34.0.0 0.0.255.255 area 0.', 'R4 y R5 también: por la troncal pasa todo hacia la sede.', 'Pon el router-id antes que el network: con vecinos ya hechos habría que reiniciar el proceso.'],
    checks: [
      ['Los seis tienen OSPF', () => RS.every((r) => !!N().R.find((x) => x.id === r)!.p)],
      ['Todos los equipos del campus se ven entre ellos', () => allInner(K())],
      ['Cada router usa su propio router-id, puesto a mano', () => RS.every((r) => { const p = rt(N(), r).p; return !!p?.rid && p.rid === p.ridNow; }) && new Set(RS.map((r) => rt(N(), r).p!.ridNow)).size === 6],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Por los cables rápidos', th: 'bits', view: 'lab', setup: S({ cmds: [C.base, C.passive] }),
    brief: 'Las aulas y los profesores se hablan por el cable viejo de 100 Mb/s que une R2 y R3. Haz que vayan por R1, a la ida y a la vuelta, sin quitar el cable viejo: tiene que seguir ahí de reserva.',
    hints: ['¿Cuánto cuesta ahora un cable de 100? ¿Y uno de 1000?', 'O subes la referencia en todos, o le pones un coste a mano a ese cable en los dos lados.'],
    checks: [
      ['Del aula al profesor, por R1', () => way('aula', 'profe') === 'r3-r1-r2'],
      ['Y del profesor al aula, también', () => way('profe', 'aula') === 'r2-r1-r3'],
      ['R2 y R3 siguen siendo vecinos, y si cae R1 a R3 se usa ese cable', () => link('r2', 'r3', 'c') === 'full' && reach(after(K().N, 'b'), 'aula', 'profe')],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Vecinos que no se hablan', th: 'mute', view: 'lab', setup: S({ cmds: [C.base, C.ref, FAULTS] }),
    brief: 'Después de una noche de cambios, media red está incomunicada. Hay tres enlaces sin vecindad, cada uno por un motivo distinto. Encuéntralos y arréglalos.',
    hints: ['Los cables a rayas del mapa: pulsa cada uno y lee la ficha.', 'O en la terminal: show ip ospf neighbor para ver quién falta y debug ip ospf hello para ver por qué.', 'Uno saluda a otro ritmo, otro no saluda y otro cree estar en un área distinta.'],
    checks: [
      ['R1 y R2, en FULL', () => link('r1', 'r2', 'a') === 'full'],
      ['R1 y R3, en FULL', () => link('r1', 'r3', 'b') === 'full'],
      ['R5 y R6, en FULL', () => link('r5', 'r6', 'd') === 'full'],
      ['Todo el campus se ve', () => allInner(K())],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Quién manda en la troncal', th: 'root', view: 'panel', setup: S({ cmds: [C.base, C.ref, C.passive], term: 'r1' }),
    brief: 'El portavoz de la troncal tiene que ser <b>R1</b>, y el suplente <b>R4</b>. R5 es un router pequeño: que no lo sea <b>nunca</b>. Y que siga siendo así si un día se va la luz y arrancan todos a la vez.',
    hints: ['ip ospf priority en la interfaz de la troncal de cada uno.', 'Prioridad 0: nunca DR ni BDR.', 'Si R1 no toma el puesto, está ocupado: reinicia el proceso de quien lo tenga.'],
    checks: [
      ['R1 es el DR ahora mismo', () => role(N(), 'r1') === 'DR'],
      ['R4 es el BDR', () => role(N(), 'r4') === 'BDR'],
      ['R5 no puede serlo nunca', () => ifN(rt(N(), 'r5'), 'Gi0/0')!.prio === 0],
      ['Si arrancan todos a la vez, el resultado es el mismo', () => { const M = clone(K().N); M.dr = {}; settle(M); return role(M, 'r1') === 'DR' && role(M, 'r4') === 'BDR'; }],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'La sede, en una línea', th: 'sum', view: 'panel', setup: S({ cmds: [C.base, C.ref, C.passive] }),
    brief: 'La sede va a crecer. Pásala al <b>área 1</b>, con R5 como frontera, y que el resto del campus la vea como una sola ruta, <code>10.34.60.0/23</code>, en vez de dos.',
    hints: ['R6 entero en el área 1. En R5, solo el cable hacia R6.', 'El resumen lo hace el ABR: area 1 range.', 'En area range va la máscara normal: 255.255.254.0.'],
    checks: [
      ['R5 une el área 0 y el área 1', () => !!K().abr.r5 && link('r5', 'r6', 'd') === 'full' && K().areas.r6.join() === '1'],
      ['R2 tiene una sola ruta para la sede, un /23', () => sole('r2').length === 1 && sole('r2')[0].prefix === 23 && sole('r2')[0].code === 'O IA'],
      ['Todo el campus se ve', () => allInner(K())],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Averías raras', th: 'scan', view: 'term', setup: S({ cmds: [BASE_ODD, C.ref, ODD], term: 'r3' }),
    brief: 'Todo parece bien escrito: áreas, networks y tiempos coinciden. Y aun así las aulas pierden rutas, la sede no aparece y lo que va de los profesores a Moodle da un rodeo por el cable lento. Tres averías de las que no se ven a la primera.',
    hints: ['Compara el router-id de R2 y el de R3. Y recuerda qué hace falta para que uno nuevo se use.', 'Un vecino parado en EXSTART: mira la MTU de los dos lados.', 'Una ruta estática tiene distancia 1 y OSPF 110. ¿Quién gana? Mira show running-config en R2.'],
    checks: [
      ['R2 y R3 son vecinos, con router-id distintos', () => link('r2', 'r3', 'c') === 'full' && rt(N(), 'r2').p?.ridNow !== rt(N(), 'r3').p?.ridNow],
      ['R5 y R6 llegan a FULL', () => link('r5', 'r6', 'd') === 'full'],
      ['Del profesor a Moodle, directo por R1', () => way('profe', 'moodle') === 'r2-r1'],
      ['Todo el campus se ve', () => allInner(K())],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'El OSPF del campus', th: 'build', view: 'panel', setup: S({ term: 'r1' }),
    brief: 'Desde cero y como se haría de verdad: la sede en el área 1 y el resto en la 0; la misma referencia de coste en todos (1000 o más); Internet para todos; ni un hello en las redes de usuarios; y que aguante el corte de cualquiera de los tres cables entre R1, R2 y R3.',
    hints: ['Por partes: primero que se vean todos, luego lo demás. El mapa te dice cuántas parejas llevas.', 'La ruta por defecto ya está en R4: solo hay que repartirla.', 'passive-interface en las redes de usuarios de R1, R2, R3 y R6. En las que unen routers, no.'],
    checks: [
      ['Todo el campus se ve, y todos salen a Internet', () => allInner(K()) && INNER.every((h) => reach(K(), h, 'web'))],
      ['La sede en el área 1; R1 a R4, en la 0', () => K().areas.r6?.join() === '1' && ['r1', 'r2', 'r3', 'r4'].every((r) => K().areas[r]?.join() === '0')],
      ['La misma referencia en todos, de 1000 o más', () => ref('r1') >= 1000 && RS.every((r) => ref(r) === ref('r1'))],
      ['Sin hello en las redes de usuarios', () => LANS.every(([r, i]) => pass(r, i))],
      ['Aguanta el corte de cualquiera de los tres cables', () => allInner(K()) && ['a', 'b', 'c'].every((l) => allInner(after(K().N, l)))],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'vacia', title: 'Sin OSPF', th: 'route', view: 'panel', desc: 'Los seis routers con sus IP y nada más. Móntalo como quieras.', make: S() },
  { id: 'bien', title: 'Bien montado', th: 'guard', view: 'lab', desc: 'Dos áreas, resumen de la sede, Internet para todos y las redes de usuarios pasivas. Corta cables y mira.', make: () => good() },
  { id: 'fabrica', title: 'Con lo de fábrica', th: 'bits', view: 'lab', desc: 'Todo en el área 0 y la referencia en 100 Mb/s: los cables lentos cuestan igual que los rápidos.', make: S({ cmds: [C.base] }) },
  { id: 'averias', title: 'Tres sin hablarse', th: 'mute', view: 'lab', desc: 'Tres enlaces sin vecindad: tiempos distintos, una interfaz pasiva y un área cambiada.', make: S({ cmds: [C.base, C.ref, FAULTS] }) },
  { id: 'raras', title: 'Averías raras', th: 'scan', view: 'term', desc: 'Un router-id repetido, una MTU distinta y una ruta estática olvidada.', make: S({ cmds: [BASE_ODD, C.ref, ODD], term: 'r3' }) },
  { id: 'intruso', title: 'El intruso', th: 'rogue', view: 'lab', desc: 'Un portátil de un aula se ha hecho vecino de R3 y dice ser Moodle.', make: S({ cmds: [C.base, C.ref], rogue: true }) },
];
