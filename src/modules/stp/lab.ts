// Módulo 14 · Spanning Tree: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, errPorts } from '../../labs/stp/store.svelte';
import { stp, statesOf, reach, hasLoop, failover, pings, portOf, path, clone, type StpNet } from '../../engine/stp';
import { net, HOST_PORTS, UPLINKS, type Opt } from '../../labs/stp/scene';

const CORE = { nucleo: 4096 };
const T = () => stp(G.S);
const st = () => statesOf(T());
const root = () => T().roots[0];
const ok = (a: string, b: string) => !hasLoop(G.S, st()) && reach(G.S, st(), a, b);
const pcs = () => G.S.hosts.filter((h) => h.kind !== 'server').map((h) => h.id);
const allReach = () => pcs().every((h) => ok(h, 'srv'));
const noCut = () => G.S.links.every((l) => !l.down);
const via = (a: string, b: string) => path(G.S, st(), a, b) ?? [];
const port = (k: string) => {
  const [d, n] = k.split(':');
  return portOf(G.S, d, +n);
};
/** con cualquier cable entre switches cortado, cuántos pings pierde como mucho cada PC hacia el servidor */
function worstLoss(N: StpNet) {
  let worst = 0;
  for (const l of N.links.filter((x) => !x.down && N.sw.some((s) => s.kind === 'sw' && s.id === x.a.dev) && N.sw.some((s) => s.kind === 'sw' && s.id === x.b.dev))) {
    const f = failover(N, l.id);
    for (const h of N.hosts.filter((x) => x.kind !== 'server')) {
      if (!reach(f.M, statesOf(f.after), h.id, 'srv')) return Infinity;
      worst = Math.max(worst, pings(f.M, f.before, f.after, f.c, h.id, 'srv').split('.').length - 1);
    }
  }
  return worst;
}
/** quién sería la raíz si el núcleo se apagara */
function rootWithout(id: string) {
  const M = clone(G.S);
  for (const l of M.links) if (l.a.dev === id || l.b.dev === id) l.down = true;
  return stp(M).roots.find((r) => r !== id);
}
const S = (o: Opt) => () => net(o);

export const LESSONS: Lesson[] = [
  {
    id: 's1', title: 'El bucle', th: 'loop', view: 'lab', setup: S({ mode: 'off' }),
    intro: `<p>En la facultad, los tres switches están unidos en <b>triángulo</b>: si se corta un cable, siempre queda otro camino. Eso es <b>redundancia</b>, y es buena idea.</p><p>Pero tiene una trampa. Un broadcast (como el ARP de cada ping) se copia por todos los puertos… y en un triángulo las copias <b>vuelven</b>. Ethernet no tiene TTL: nada las detiene. Aquí STP está <b>apagado</b>. Mira lo que pasa.</p>`,
    points: [['two', 'Cables de sobra: redundancia.'], ['loop', 'Redundancia = bucle.'], ['bcast', 'Sin TTL, el broadcast no muere.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, manda un <b>Broadcast</b> desde <b>PC-Lab1</b>. Cuenta las copias.', ok: () => gev.has('storm'), where: 'lab', focus: '#stsrc,#stbcast' },
      { t: 'Mira los bocadillos: cada switch ve la MAC de PC-Lab1 llegar por <b>dos puertos</b>. Pulsa <b>SW-Lab1</b>.', ok: () => gev.has('sel-lab1'), where: 'lab', focus: '[data-node="lab1"]' },
      { t: 'Rompe el bucle a lo bruto: <b>corta</b> el cable entre <b>SW-Lab1</b> y <b>SW-Lab2</b>.', ok: () => gev.has('cut-l3'), where: 'lab', focus: '[data-link-toggle="l3"]' },
      { t: 'Manda otro <b>Broadcast</b>. Ahora llega una vez a cada uno.', ok: () => gev.has('bcast-ok') && !!G.S.links.find((l) => l.id === 'l3')?.down, where: 'lab', focus: '#stbcast' },
    ],
    quiz: [
      { q: '¿Por qué una trama da vueltas para siempre en un bucle y un paquete IP no?', opts: ['Porque Ethernet es más rápido', 'Porque la cabecera Ethernet no tiene TTL', 'Porque los switches no miran la MAC'], a: 1, why: 'El TTL de IP baja en cada router y el paquete muere a los 64 saltos. La trama Ethernet no tiene nada parecido: los switches la reenvían sin fin.' },
      { q: 'Quitar el cable arregla la tormenta. ¿Qué se pierde?', opts: ['Nada', 'La redundancia: si se cae otro cable, alguien se queda sin red', 'La velocidad'], a: 1, why: 'Por eso existe STP: deja los cables puestos y bloquea uno por software. Si el camino principal falla, lo desbloquea.' },
    ],
    outro: 'Hace falta algo que corte el bucle solo y lo vuelva a abrir cuando haga falta: Spanning Tree.',
  },
  {
    id: 's2', title: 'STP al rescate', th: 'tree', view: 'switch', setup: S({ mode: 'off' }),
    intro: `<p><b>Spanning Tree</b> (STP, IEEE 802.1D) hace que los switches se pongan de acuerdo para usar solo un <b>árbol</b>: un único camino entre cada par de equipos. Los cables que sobran no se desenchufan: un puerto en un extremo pasa a <b>bloqueado</b>.</p><p>Los switches hablan entre ellos con unas tramas especiales, las <b>BPDU</b>. Enciéndelo y mira qué puerto bloquea.</p>`,
    points: [['tree', 'Un solo camino: un árbol.'], ['warn', 'Bloquea un puerto, no el cable.'], ['bpdu', 'Se hablan con BPDU.']],
    steps: [
      { t: 'En <b>Panel del switch</b>, pon el protocolo en <b>STP clásico</b>.', ok: () => G.S.mode === 'stp', where: 'switch', focus: '[data-mode-sel]' },
      { t: 'En el <b>Mapa</b>, busca el puerto con la <b>A</b> (bloqueado) y púlsalo.', ok: () => gev.has('port-sel-nucleo-1'), where: 'lab', focus: '[data-port="nucleo:1"]' },
      { t: 'Manda un <b>Broadcast</b> desde <b>PC-Lab1</b>.', ok: () => gev.has('bcast-ok') && G.S.mode !== 'off', where: 'lab', focus: '#stsrc,#stbcast' },
      { t: 'Haz <b>Ping</b> de <b>PC-Lab1</b> al <b>Servidor</b>. Fíjate en el camino.', ok: () => gev.has('ping-pc1-to-srv-ok'), where: 'lab', focus: '#stdst,#stping' },
    ],
    quiz: [
      { q: 'El puerto bloqueado, ¿deja de recibir todo?', opts: ['Sí, como si no hubiera cable', 'No: sigue recibiendo BPDU, pero no reenvía tramas', 'Solo recibe broadcast'], a: 1, why: 'Escucha las BPDU para saber si el camino principal sigue vivo. Si dejan de llegar, se desbloquea.' },
      { q: 'El ping de PC-Lab1 al servidor pasó por SW-Lab2. ¿Por qué no fue directo?', opts: ['El cable directo está roto', 'El árbol bloqueó el cable directo: el camino sale de la raíz, no del más corto', 'Porque SW-Lab2 es más rápido'], a: 1, why: 'STP no busca el camino más corto entre cada par de PC: construye un árbol desde la raíz. Quién sea la raíz importa mucho.' },
    ],
    outro: 'El árbol se construye desde un switch: la raíz. ¿Cómo la eligen?',
  },
  {
    id: 's3', title: 'La elección de la raíz', th: 'root', view: 'lab', setup: S({ term: 'lab1' }),
    intro: `<p>Cada switch tiene un <b>Bridge ID</b> (BID): su <b>prioridad</b> (32768 por defecto) seguida de su <b>MAC</b>. Gana la BID <b>más baja</b>: primero manda la prioridad, y si empatan, la MAC.</p><p>Como nadie ha tocado las prioridades, decide la MAC… y las MAC más bajas suelen ser las de los switches <b>más viejos</b>.</p>`,
    points: [['root', 'Gana la BID más baja.'], ['mac', 'Empate: la MAC.'], ['warn', 'Sin tocar, gana el más viejo.']],
    steps: [
      { t: 'Pulsa <b>Elección paso a paso</b> y sigue las cuatro fases.', ok: () => gev.has('elect'), where: 'lab', focus: '#stelect' },
      { t: 'Abre la ficha de <b>SW-Lab2</b>, el ganador. Compara su MAC con las otras.', ok: () => gev.has('sel-lab2'), where: 'lab', focus: '[data-node="lab2"]' },
      { t: 'En el <b>Terminal</b> (la CLI de SW-Lab1): <code>enable</code> y <code>show spanning-tree</code>. Busca el <b>Root ID</b> y el puerto <b>Altn</b>.', ok: () => gev.has('show-stp-lab1'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: 'BID A: 32768.0019.aa31.0200. BID B: 32768.000c.8512.7f00. ¿Quién es la raíz?', opts: ['A', 'B', 'Empatan'], a: 1, why: 'Misma prioridad: decide la MAC, y 000c… es menor que 0019….' },
      { q: '<code>show spanning-tree</code> dice <code>Priority 32769</code>. ¿De dónde sale el 1?', opts: ['Es un error', 'Del número de VLAN: Cisco suma el ID de VLAN (sys-id-ext)', 'Del número de puerto'], a: 1, why: 'Con PVST hay un árbol por VLAN, y la prioridad lleva dentro el número de VLAN. Por eso solo puedes elegir múltiplos de 4096.' },
    ],
    outro: 'Que la raíz sea un switch viejo de laboratorio es mala idea. Vamos a elegirla nosotros.',
  },
  {
    id: 's4', title: 'Elige tú la raíz', th: 'root', view: 'lab', setup: S({}),
    intro: `<p>La raíz debería ser el switch del <b>centro</b> de la red, el del núcleo: así el árbol sale de ahí y los caminos son cortos. Se consigue bajando su <b>prioridad</b> (de 4096 en 4096). En Cisco, <code>spanning-tree vlan 1 root primary</code> lo hace solo.</p>`,
    points: [['root', 'La raíz, en el núcleo.'], ['sum', 'Prioridad: múltiplos de 4096.'], ['route', 'Caminos más cortos.']],
    steps: [
      { t: 'Haz <b>Ping</b> de <b>PC-Lab1</b> al <b>Servidor</b>: da un rodeo por SW-Lab2.', ok: () => gev.has('path-pc1-srv-lab1-lab2-nucleo'), where: 'lab', focus: '#stsrc,#stdst,#stping' },
      { t: 'En <b>Panel del switch</b>, pestaña <b>SW-Núcleo</b>, baja su prioridad a <b>4096</b>.', ok: () => root() === 'nucleo', where: 'switch', focus: '[data-swtab="nucleo"],[data-prio]' },
      { t: 'Espera a que el reloj de arriba termine (o pulsa <b>Saltar</b>) y repite el ping.', ok: () => gev.has('path-pc1-srv-lab1-nucleo'), where: 'lab', focus: '#stping' },
    ],
    quiz: [
      { q: 'Pones SW-Núcleo con prioridad 4096 y el resto sigue en 32768. ¿Qué importa la MAC ahora?', opts: ['Nada: decide la prioridad', 'Sigue decidiendo la MAC', 'Depende del cable'], a: 0, why: 'La prioridad va delante en la BID. Solo si empatan se mira la MAC.' },
      { q: '¿Por qué conviene tener también una raíz de reserva (root secondary)?', opts: ['Para que vaya más rápido', 'Para que, si cae la raíz, gane un switch elegido y no el más viejo', 'No hace falta'], a: 1, why: 'Si la raíz se apaga, hay nueva elección. Con una reserva en 28672, sabes quién gana.' },
    ],
    outro: 'La raíz está bien puesta. Ahora, ¿cómo elige cada switch su camino hacia ella?',
  },
  {
    id: 's5', title: 'El coste manda', th: 'route', view: 'lab', setup: S({ topo: 'campus' }),
    intro: `<p>Cada switch busca el camino <b>más barato</b> hasta la raíz. Cada puerto tiene un <b>coste</b> según su velocidad: 1 Gb/s cuesta <b>4</b>, 100 Mb/s cuesta <b>19</b>, 10 Gb/s cuesta <b>2</b>. Se suman los costes de los puertos por los que entra la BPDU.</p><p>El puerto con el camino más barato es su <b>puerto raíz</b>. En este campus la raíz es SW-Lab2, y SW-Docente tiene un cable <b>directo</b> a ella… de 100 Mb/s.</p>`,
    points: [['route', 'Coste según la velocidad.'], ['sum', 'Se suma por el camino.'], ['port', 'El más barato: puerto raíz.']],
    steps: [
      { t: 'Pulsa <b>SW-Docente</b>. ¿Por qué puerto llega a la raíz y con qué coste?', ok: () => gev.has('sel-doc'), where: 'lab', focus: '[data-node="doc"]' },
      { t: 'Pulsa el cable de 100 Mb/s entre <b>SW-Lab2</b> y <b>SW-Docente</b>.', ok: () => gev.has('sel-link-c5'), where: 'lab', focus: '[data-link="c5"]' },
      { t: 'En su ficha, súbelo a <b>1 Gb/s</b> (cambias el cable por uno mejor).', ok: () => G.S.links.find((l) => l.id === 'c5')?.speed === 1000 && T().br.doc.rp === 3, where: 'lab', focus: '[data-speed="c5"]' },
      { t: 'Cuando converja, haz <b>Ping</b> de <b>PC-Docente</b> a <b>PC-Lab2</b>.', ok: () => gev.has('path-pc3-pc2-doc-lab2'), where: 'lab', focus: '#stsrc,#stdst,#stping' },
    ],
    quiz: [
      { q: 'SW-Docente llega a la raíz por un cable directo de 100 Mb/s o por dos saltos de 1 Gb/s. ¿Cuál elige?', opts: ['El directo: es un solo salto', 'Los dos saltos: 4 + 4 = 8 es menos que 19', 'Los dos a la vez'], a: 1, why: 'STP no cuenta saltos, suma costes. Dos enlaces rápidos ganan a uno lento.' },
      { q: '¿Quién suma el coste: el que manda la BPDU o el que la recibe?', opts: ['El que la manda', 'El que la recibe, con el coste de su puerto de entrada', 'Nadie: es fijo'], a: 1, why: 'La raíz manda coste 0. Cada switch suma el coste del puerto por el que la recibe y la reenvía con ese total.' },
    ],
    outro: 'Cada switch tiene su puerto raíz. En cada cable falta decidir quién manda: el designado.',
  },
  {
    id: 's6', title: 'Designado y bloqueado', th: 'bpdu', view: 'lab', setup: S({ prio: CORE }),
    intro: `<p>En cada cable entre switches hay <b>un puerto designado</b>: el que manda las BPDU por ese cable. Es el del switch más cerca de la raíz; si empatan en coste, el de la <b>BID más baja</b>.</p><p>El puerto que no es raíz ni designado se queda <b>bloqueado</b> (en RSTP se llama <i>alternativo</i>). Y la BPDU dice siempre lo mismo: quién es la raíz, a qué coste está y quién la manda.</p>`,
    points: [['port', 'Un designado por cable.'], ['root', 'Empate: BID más baja.'], ['bpdu', 'La BPDU: raíz, coste, emisor.']],
    steps: [
      { t: 'Pulsa <b>BPDU</b> y mira cómo salen de la raíz y bajan por el árbol.', ok: () => gev.has('bpdu'), where: 'lab', focus: '#sthello' },
      { t: 'Pulsa el puerto bloqueado: <b>SW-Lab1 Gi0/2</b>. Lee en la tira la BPDU que recibe.', ok: () => gev.has('port-sel-lab1-2'), where: 'lab', focus: '[data-port="lab1:2"]' },
      { t: 'Ahora el otro extremo, <b>SW-Lab2 Gi0/2</b>. Los dos están a coste 4 de la raíz: ¿qué los desempata?', ok: () => gev.has('port-sel-lab2-2'), where: 'lab', focus: '[data-port="lab2:2"]' },
    ],
    quiz: [
      { q: 'SW-Lab1 y SW-Lab2 están los dos a coste 4 de la raíz. ¿Quién es designado en el cable que los une?', opts: ['SW-Lab1', 'SW-Lab2: su BID es más baja (000c… < 0019…)', 'Los dos'], a: 1, why: 'Empate de coste: gana la BID más baja. El otro extremo se bloquea.' },
      { q: '¿Qué tres datos lleva una BPDU de configuración?', opts: ['IP, máscara y gateway', 'Quién es la raíz, el coste hasta ella y quién la manda (y por qué puerto)', 'La tabla MAC'], a: 1, why: 'Root ID, Root Path Cost, Bridge ID y Port ID: con eso cada switch compara y decide.' },
    ],
    outro: 'El árbol está claro. ¿Qué pasa cuando se rompe un cable?',
  },
  {
    id: 's7', title: 'Se cae un cable: 30 segundos', th: 'clock', view: 'lab', setup: S({ prio: CORE }),
    intro: `<p>Cuando falla un camino, STP clásico no activa el de reserva al momento. El puerto pasa por dos fases de <b>15 s</b> (el <i>forward delay</i>):</p><ul><li><b>Listening</b>: escucha BPDU para asegurarse de que no crea un bucle.</li><li><b>Learning</b>: aprende MAC, todavía sin reenviar.</li></ul><p>Y luego <b>Forwarding</b>. En total, <b>30 segundos</b> sin red.</p>`,
    points: [['clock', '15 + 15 = 30 s.'], ['learn', 'Escucha y aprende antes.'], ['warn', 'Mientras, sin red.']],
    steps: [
      { t: 'Pon un <b>Ping continuo</b> de <b>PC-Lab1</b> al <b>Servidor</b>.', ok: () => gev.has('watch-pc1-srv'), where: 'lab', focus: '#stsrc,#stdst,#stwatch' },
      { t: '<b>Corta</b> el cable entre <b>SW-Núcleo</b> y <b>SW-Lab1</b>. Mira el reloj y las letras del puerto que se desbloquea.', ok: () => gev.has('cut-l1'), where: 'lab', focus: '[data-link-toggle="l1"]' },
      { t: 'Espera a que termine (sube el <b>Reloj</b> a ×10 si quieres) y cuenta los puntos: cada uno es un ping perdido.', ok: () => gev.has('loss-30'), where: 'lab', focus: '#strate,[data-watch]' },
      { t: 'Vuelve a <b>enchufar</b> el cable. Ojo: el puerto vuelve a pasar por escuchar y aprender.', ok: () => gev.has('plug-l1'), where: 'lab', focus: '[data-link-toggle="l1"]' },
    ],
    quiz: [
      { q: '¿Para qué sirve el estado Listening?', opts: ['Para nada, es una espera', 'Para escuchar BPDU y no abrir un bucle si otro switch todavía no se ha enterado del cambio', 'Para aprender MAC'], a: 1, why: 'Da tiempo a que la noticia del cambio llegue a toda la red. Abrir un puerto demasiado pronto podría crear un bucle momentáneo.' },
      { q: 'Si STP tarda 30 s, ¿qué le pasa a una llamada por VoIP?', opts: ['Nada', 'Se corta: 30 s sin audio', 'Va más lenta'], a: 1, why: 'Por eso se inventó RSTP. Con STP clásico, cualquier fallo es un corte notable.' },
    ],
    outro: 'Y hay casos peores: cuando el switch que tiene que reaccionar no es el del cable roto.',
  },
  {
    id: 's8', title: 'El fallo indirecto: 50 segundos', th: 'clock', view: 'lab', setup: S({ prio: CORE }),
    intro: `<p>Si se corta el cable entre SW-Núcleo y <b>SW-Lab2</b>, el puerto que hay que desbloquear está en <b>SW-Lab1</b>, que no ve ningún cable caído. SW-Lab1 sigue guardando la última BPDU buena y espera a que <b>caduque</b>: el <b>max age</b>, 20 s.</p><p>Después, los 30 s de siempre. Total: <b>50 segundos</b>.</p>`,
    points: [['clock', '20 + 15 + 15 = 50 s.'], ['bpdu', 'La BPDU vieja caduca.'], ['broken', 'Fallo en otro switch.']],
    steps: [
      { t: 'Pon un <b>Ping continuo</b> de <b>PC-Lab2</b> al <b>Servidor</b>.', ok: () => gev.has('watch-pc2-srv'), where: 'lab', focus: '#stsrc,#stdst,#stwatch' },
      { t: '<b>Corta</b> el cable entre <b>SW-Núcleo</b> y <b>SW-Lab2</b>.', ok: () => gev.has('cut-l2'), where: 'lab', focus: '[data-link-toggle="l2"]' },
      { t: 'Espera y cuenta: unos 50 pings perdidos.', ok: () => gev.has('loss-50'), where: 'lab', focus: '#strate,[data-watch]' },
    ],
    quiz: [
      { q: '¿Por qué SW-Lab1 espera 20 s antes de empezar?', opts: ['Por el max age: guarda la última BPDU buena hasta que caduca', 'Porque el cable tarda en enfriarse', 'Porque es más lento'], a: 0, why: 'En STP clásico, un puerto bloqueado solo reacciona cuando deja de oír BPDU buenas durante 20 s.' },
    ],
    outro: '30 o 50 segundos es mucho. RSTP lo resuelve en uno.',
  },
  {
    id: 's9', title: 'RSTP: en un segundo', th: 'fast', view: 'term', setup: S({ prio: CORE, term: 'nucleo' }),
    intro: `<p><b>RSTP</b> (802.1w, <i>rapid-pvst</i> en Cisco) cambia la forma de converger:</p><ul><li>El puerto <b>alternativo</b> ya sabe que es el plan B: si cae el puerto raíz, pasa a reenviar <b>al momento</b>.</li><li>Entre dos switches se ponen de acuerdo con <b>propuesta y acuerdo</b>, sin esperar temporizadores.</li></ul><p>Se activa con una línea: <code>spanning-tree mode rapid-pvst</code>.</p>`,
    points: [['fast', 'Alternativo: plan B listo.'], ['shake', 'Propuesta y acuerdo.'], ['clock', 'Menos de un segundo.']],
    steps: [
      { t: 'En la CLI de SW-Núcleo: <code>enable</code>, <code>configure terminal</code> y <code>spanning-tree mode rapid-pvst</code>.', ok: () => G.S.mode === 'rstp', where: 'term', focus: '[data-term-input]' },
      { t: 'En el <b>Mapa</b>, <b>Ping continuo</b> de <b>PC-Lab2</b> al <b>Servidor</b>.', ok: () => gev.has('watch-pc2-srv'), where: 'lab', focus: '#stsrc,#stdst,#stwatch' },
      { t: '<b>Corta</b> el cable entre <b>SW-Núcleo</b> y <b>SW-Lab2</b>, el de los 50 segundos. Cuenta los puntos.', ok: () => gev.has('cut-l2') && G.S.mode === 'rstp' && (gev.has('loss-small') || gev.has('loss-none')), where: 'lab', focus: '[data-link-toggle="l2"]' },
    ],
    quiz: [
      { q: '¿Qué hace un puerto alternativo de RSTP cuando cae el puerto raíz?', opts: ['Espera 30 s', 'Pasa a reenviar al momento: ya era el camino de reserva', 'Se apaga'], a: 1, why: 'RSTP guarda el plan B calculado. No hace falta escuchar ni esperar.' },
      { q: 'RSTP y STP clásico, ¿se entienden?', opts: ['No', 'Sí: RSTP habla STP clásico con quien no sabe RSTP, pero en ese tramo converge lento', 'Solo con el mismo fabricante'], a: 1, why: 'Es compatible hacia atrás. Por eso conviene poner RSTP en todos los switches.' },
    ],
    outro: 'Entre switches ya va rápido. Queda un sitio donde STP sigue tardando: los puertos de los PC.',
  },
  {
    id: 's10', title: 'PortFast: el PC que tarda 30 s', th: 'port', view: 'lab', setup: S({ prio: CORE, mode: 'rstp', nuevo: true, term: 'lab2' }),
    intro: `<p>Al enchufar un PC, el puerto del switch no sabe si al otro lado hay un PC o un switch. Por si acaso, pasa por escuchar y aprender: <b>30 s</b> sin red. Incluso con RSTP, porque un PC no contesta a las propuestas.</p><p>En 30 s el PC ya ha pedido IP por DHCP, no le han contestado y se ha puesto una <code>169.254.x.x</code>. La solución: <b>PortFast</b> (puerto de borde), que reenvía al momento.</p>`,
    points: [['pc', 'Al enchufar: 30 s.'], ['dhcp', 'El DHCP se impacienta.'], ['fast', 'PortFast: al momento.']],
    steps: [
      { t: 'Pon un <b>Ping continuo</b> de <b>PC-Nuevo</b> al <b>Servidor</b>.', ok: () => gev.has('watch-pcn-srv'), where: 'lab', focus: '#stsrc,#stdst,#stwatch' },
      { t: '<b>Enchufa</b> el cable de PC-Nuevo y cuenta los puntos.', ok: () => gev.has('plug-h-pcn') && gev.has('loss-30'), where: 'lab', focus: '[data-link-toggle="h-pcn"]' },
      { t: '<b>Desenchúfalo</b>. En la CLI de SW-Lab2: <code>enable</code>, <code>conf t</code>, <code>interface gi0/6</code> y <code>spanning-tree portfast</code>.', ok: () => !!port('lab2:6')?.edge, where: 'term', focus: '[data-term-input]' },
      { t: 'Vuelve a <b>enchufarlo</b> con el ping continuo en marcha.', ok: () => !!port('lab2:6')?.edge && gev.has('plug-fast-h-pcn') && gev.has('watch-pcn-srv'), where: 'lab', focus: '[data-link-toggle="h-pcn"]' },
    ],
    quiz: [
      { q: 'Enchufas un PC y tarda medio minuto en tener red; a veces sale con 169.254.x.x. ¿Qué miras primero?', opts: ['El cable', 'Si el puerto tiene PortFast', 'El DNS'], a: 1, why: 'Es el síntoma clásico de un puerto sin PortFast: el DHCP del PC se rinde antes de que el puerto reenvíe.' },
      { q: '¿Dónde NO se pone PortFast?', opts: ['En el puerto de una impresora', 'En un cable que va a otro switch', 'En el puerto de un PC'], a: 1, why: 'Un puerto de borde se salta las comprobaciones. Entre switches podría abrir un bucle durante un momento.' },
    ],
    outro: '¿Y si alguien enchufa un switch en un puerto con PortFast? Para eso está el BPDU Guard.',
  },
  {
    id: 's11', title: 'BPDU Guard y el switch del alumno', th: 'rogue', view: 'lab', setup: S({ prio: CORE, mode: 'rstp', mini: 'one', term: 'lab1' }),
    intro: `<p>Un alumno trae un switch de casa para tener más enchufes, y lo conecta con <b>dos cables</b> a la pared. Ese switch no habla STP, pero deja pasar las BPDU: SW-Lab1 oye su propia BPDU por el otro puerto y bloquea uno. STP salva el día.</p><p>Aun así, ahí no debería haber un switch. <b>BPDU Guard</b> apaga el puerto (estado <b>err-disabled</b>) en cuanto le llega una BPDU. Se recupera a mano.</p>`,
    points: [['rogue', 'Un switch donde no toca.'], ['guard', 'BPDU Guard lo apaga.'], ['build', 'shutdown y no shutdown.']],
    steps: [
      { t: '<b>Enchufa</b> el segundo cable del <b>switch del alumno</b> (SW-Lab1 Gi0/7). Mira qué puerto bloquea STP.', ok: () => gev.has('plug-m2'), where: 'lab', focus: '[data-link-toggle="m2"]' },
      { t: 'Manda un <b>Broadcast</b> desde el <b>Portátil</b>: no hay tormenta.', ok: () => gev.has('bcast-lap') && gev.has('bcast-ok'), where: 'lab', focus: '#stsrc,#stbcast' },
      { t: 'En la CLI de SW-Lab1: <code>enable</code>, <code>conf t</code>, <code>interface range gi0/6-7</code>, <code>spanning-tree portfast</code> y <code>spanning-tree bpduguard enable</code>.', ok: () => gev.has('err-lab1:6'), where: 'term', focus: '[data-term-input]' },
      { t: 'Sal con <code>end</code> y mira <code>show interfaces status</code>: Gi0/6 está en <b>err-disabled</b>. Gi0/7 sigue arriba: sin Gi0/6 ya no hay bucle y no le llega ninguna BPDU.', ok: () => gev.has('show-status'), where: 'term', focus: '[data-term-input]' },
      { t: 'El alumno quita el segundo cable: <b>desenchufa</b> Gi0/7 en el Mapa. Luego recupera Gi0/6 en la CLI: <code>conf t</code>, <code>interface gi0/6</code>, <code>shutdown</code> y <code>no shutdown</code>.', ok: () => !!G.S.links.find((l) => l.id === 'm2')?.down && !port('lab1:6')?.err, where: 'lab', focus: '[data-link-toggle="m2"]' },
    ],
    quiz: [
      { q: 'Un puerto con BPDU Guard recibe una BPDU. ¿Qué pasa?', opts: ['La ignora', 'Se apaga: err-disabled', 'La reenvía'], a: 1, why: 'En un puerto de PC nunca debería llegar una BPDU. Si llega, hay un switch donde no toca, y el puerto se corta.' },
      { q: '¿Cómo se recupera un puerto err-disabled?', opts: ['Solo cambiando el switch', 'Quitando la causa y haciendo shutdown y no shutdown (o con errdisable recovery)', 'Se recupera solo al momento'], a: 1, why: 'Primero quita lo que no debía estar ahí; si no, en cuanto lo enciendas volverá a apagarse.' },
    ],
    outro: 'Ya sabes por qué existe STP, cómo elige y cómo se protege. Ponlo a prueba en los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Apaga la tormenta', th: 'loop', view: 'lab',
    brief: '<p>Alguien «optimizó» los switches del campus y apagó Spanning Tree. Desde entonces la red se cae en cuanto alguien hace un ping.</p><p>Arréglalo <b>sin desenchufar ningún cable</b>: los cables de sobra están ahí por algo.</p>',
    hints: ['Manda un broadcast: verás la tormenta.', 'El protocolo se cambia en el Panel del switch, o con spanning-tree mode en la CLI.', 'STP o RSTP valen; RSTP es mejor.'],
    setup: S({ topo: 'campus', mode: 'off' }),
    checks: [
      ['STP (o RSTP) encendido', () => G.S.mode !== 'off'],
      ['Ningún bucle activo', () => !hasLoop(G.S, st())],
      ['Todos los cables siguen enchufados', noCut],
      ['Todos los PC llegan al Servidor', allReach],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'La raíz, en su sitio', th: 'root', view: 'switch',
    brief: '<p>En el campus manda SW-Lab2, un switch viejo de laboratorio, solo porque tiene la MAC más baja.</p><p>Haz que la raíz sea <b>SW-Núcleo</b> y que, si el núcleo se apaga, la reserva sea <b>SW-Lab1</b> (no el viejo).</p>',
    hints: ['La raíz es la BID más baja: baja la prioridad del núcleo.', 'Para la reserva, una prioridad más baja que la de los demás pero más alta que la del núcleo: 28672 (root secondary).', 'Ojo: si pones las dos iguales, vuelve a decidir la MAC.'],
    setup: S({ topo: 'campus' }),
    checks: [
      ['La raíz es SW-Núcleo', () => root() === 'nucleo'],
      ['Sin el núcleo, la raíz sería SW-Lab1', () => rootWithout('nucleo') === 'lab1'],
      ['STP encendido y todos los PC llegan al Servidor', () => G.S.mode !== 'off' && allReach()],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Que no pase por los laboratorios', th: 'route', view: 'switch',
    brief: '<p>El cable entre <b>SW-Núcleo</b> y <b>SW-Docente</b> es viejo (100 Mb/s), así que el tráfico de los profesores da la vuelta por <b>SW-Lab2</b>, que ya va saturado con los laboratorios.</p><p>Hasta que cambien el cable, haz que <b>PC-Docente</b> llegue al <b>Servidor</b> por el cable directo, <b>sin tocar cables ni la raíz</b>.</p>',
    hints: ['SW-Docente elige su puerto raíz por coste: ahora mismo 4 + 4 = 8 por SW-Lab2, frente a 19 por el directo.', 'El coste de un puerto se puede fijar a mano: spanning-tree cost en la interfaz, o la columna Coste del panel.', '¿En qué puerto de qué switch se suma ese 19? En el que recibe la BPDU: SW-Docente Gi0/1.'],
    setup: S({ topo: 'campus', prio: CORE, links: { c3: { speed: 100 }, c4: { speed: 100 }, c5: { speed: 1000 } } }),
    checks: [
      ['PC-Docente llega al Servidor sin pasar por SW-Lab2', () => ok('pc3', 'srv') && !via('pc3', 'srv').includes('lab2')],
      ['La raíz sigue siendo SW-Núcleo', () => root() === 'nucleo'],
      ['Los cables siguen igual (ninguno cortado ni cambiado)', () => noCut() && G.S.links.find((l) => l.id === 'c3')?.speed === 100 && G.S.links.find((l) => l.id === 'c5')?.speed === 1000],
      ['Todos los PC llegan al Servidor', allReach],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Menos de un segundo', th: 'fast', view: 'term',
    brief: '<p>Los laboratorios tienen clases por videoconferencia y un corte de 30 o 50 s es inaceptable.</p><p>Consigue que, se corte <b>el cable entre switches que sea</b>, PC-Lab1 y PC-Lab2 pierdan <b>como mucho 1 ping</b> hacia el servidor. La raíz debe seguir en el núcleo.</p>',
    hints: ['Con STP clásico es imposible: como mínimo 30 s.', 'spanning-tree mode rapid-pvst en la CLI, o el Panel del switch.', 'Pruébalo con el ping continuo cortando cada cable.'],
    setup: S({ prio: CORE, term: 'nucleo' }),
    checks: [
      ['La raíz sigue siendo SW-Núcleo', () => root() === 'nucleo'],
      ['Cortes de 1 ping como mucho, sea cual sea el cable', () => G.S.mode !== 'off' && worstLoss(G.S) <= 1],
      ['Todos los cables enchufados y todos llegan al Servidor', () => noCut() && allReach()],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'A prueba de alumnos', th: 'guard', view: 'switch',
    brief: '<p>Este curso, varios alumnos han traído switches de casa. Protege el campus:</p><ul><li>Todos los puertos de PC (y del servidor) con <b>PortFast</b> y <b>BPDU Guard</b>.</li><li>Ningún cable entre switches con PortFast.</li><li>Que nadie se quede sin red.</li></ul>',
    hints: ['Los puertos de PC son los Gi0/5 de cada switch.', 'En la CLI, interface gi0/5, spanning-tree portfast y spanning-tree bpduguard enable. En el panel, las dos casillas.', 'Si marcas BPDU Guard en un cable entre switches, se apagará: mira qué pasa.'],
    setup: S({ topo: 'campus', prio: CORE, mode: 'rstp', term: 'lab1' }),
    checks: [
      ['PortFast y BPDU Guard en todos los puertos de PC', () => HOST_PORTS(G.S).every((e) => port(`${e.dev}:${e.port}`)?.edge && port(`${e.dev}:${e.port}`)?.guard)],
      ['Ningún cable entre switches con PortFast', () => UPLINKS(G.S).every((e) => !port(`${e.dev}:${e.port}`)?.edge)],
      ['Ningún puerto en err-disabled', () => !errPorts().length],
      ['Todos los PC llegan al Servidor', allReach],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'La avería del lunes', th: 'broken', view: 'lab',
    brief: '<p>Lunes, 8:00. En el triángulo hay varios problemas a la vez: la raíz no está donde debe, alguien dejó un cable entre switches con PortFast, y en SW-Lab1 hay un <b>switch de alumno</b> con un puerto en err-disabled.</p><p>Déjalo bien: raíz en el núcleo, nada de PortFast entre switches, el portátil del alumno con red por <b>un solo cable</b>, sin puertos apagados y con BPDU Guard en Gi0/6 y Gi0/7 de SW-Lab1.</p>',
    hints: ['Empieza por el Panel del switch: mira la prioridad de cada switch y la columna PortFast.', 'Con BPDU Guard en los dos puertos y los dos cables enchufados, se volverán a apagar: quita uno.', 'Un err-disabled se recupera con Recuperar (o shutdown y no shutdown) cuando ya no hay causa.'],
    setup: S({ mini: 'loop', prio: { nucleo: 61440 }, ports: { 'lab2:2': { edge: true }, 'lab1:6': { edge: true, guard: true, err: true }, 'lab1:7': { edge: true } } }),
    checks: [
      ['La raíz es SW-Núcleo', () => root() === 'nucleo'],
      ['Ningún cable entre switches con PortFast', () => UPLINKS(G.S).every((e) => !port(`${e.dev}:${e.port}`)?.edge)],
      ['Ningún puerto en err-disabled', () => !errPorts().length],
      ['BPDU Guard en SW-Lab1 Gi0/6 y Gi0/7', () => !!port('lab1:6')?.guard && !!port('lab1:7')?.guard],
      ['El Portátil y todos los PC llegan al Servidor', () => ok('lap', 'srv') && allReach()],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'Campus a prueba de fallos', th: 'tree', view: 'switch',
    brief: '<p>Te encargan dejar el campus como en un examen de certificación:</p><ul><li>Raíz en <b>SW-Núcleo</b>, reserva en <b>SW-Lab1</b>.</li><li>Se corte el cable entre switches que sea, ningún PC pierde más de <b>1 ping</b> al servidor.</li><li>PortFast y BPDU Guard en los puertos de los equipos, y en ningún cable entre switches.</li></ul>',
    hints: ['Tres partes: prioridades, protocolo y puertos de borde.', 'Prioridades: 4096 (o root primary) y 28672 (root secondary).', 'RSTP en todos, y en los Gi0/5 las dos casillas.'],
    setup: S({ topo: 'campus' }),
    checks: [
      ['Raíz SW-Núcleo, y SW-Lab1 si el núcleo cae', () => root() === 'nucleo' && rootWithout('nucleo') === 'lab1'],
      ['Cualquier corte entre switches: 1 ping perdido como mucho', () => G.S.mode !== 'off' && worstLoss(G.S) <= 1],
      ['PortFast y BPDU Guard en los puertos de equipos', () => HOST_PORTS(G.S).every((e) => port(`${e.dev}:${e.port}`)?.edge && port(`${e.dev}:${e.port}`)?.guard)],
      ['Nada de PortFast entre switches, sin err-disabled y todos con red', () => UPLINKS(G.S).every((e) => !port(`${e.dev}:${e.port}`)?.edge) && !errPorts().length && noCut() && allReach()],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'tri', title: 'Triángulo con STP', th: 'tree', desc: 'Tres switches en triángulo, la raíz en el núcleo y un puerto bloqueado. Corta cables y mira cómo reacciona.', make: () => net({ prio: CORE }) },
  { id: 'vieja', title: 'La raíz vieja', th: 'root', desc: 'Nadie tocó las prioridades: gana SW-Lab2 por tener la MAC más baja. Elige tú la raíz.', make: () => net() },
  { id: 'tormenta', title: 'Sin STP', th: 'loop', desc: 'Spanning Tree apagado y un bucle. Manda un broadcast y mira la tormenta.', make: () => net({ mode: 'off' }) },
  { id: 'campus', title: 'Campus', th: 'route', desc: 'Cuatro switches, dos bucles y cables de 100 Mb/s: el coste decide los caminos.', make: () => net({ topo: 'campus' }) },
  { id: 'rstp', title: 'Campus con RSTP', th: 'fast', desc: 'El campus bien hecho: raíz en el núcleo y RSTP. Corta cables con el ping continuo en marcha.', make: () => net({ topo: 'campus', prio: CORE, mode: 'rstp' }) },
  { id: 'alumno', title: 'El switch del alumno', th: 'rogue', desc: 'Un switch doméstico con dos cables a SW-Lab1. Prueba con y sin STP, y con BPDU Guard.', make: () => net({ prio: CORE, mini: 'loop', term: 'lab1' }) },
  { id: 'nuevo', title: 'PC sin enchufar', th: 'port', view: 'lab', desc: 'Un PC nuevo en SW-Lab2 Gi0/6. Enchúfalo con y sin PortFast y cuenta los segundos.', make: () => net({ prio: CORE, nuevo: true, term: 'lab2' }) },
];
