// Módulo 11 · Subredes y VLSM: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, after, make, done, checks, freeAddr, key, type SnS } from '../../labs/subnet/store.svelte';
import { subnets, reach, allReach, overlaps, free, has, n2ip, ip2n, type Need } from '../../engine/subnet';
import { dq, eachRoute, blockOf, bareNet, planOf, needsWith, CAMPUS, CAMPUS_N } from '../../labs/subnet/scene';

const B24 = { net: '192.168.10.0', p: 24 };
const owns = (need: string, k: string) => G.S.leaves.some((l) => l.own === need && key(l) === k);
const stOf = (id: string) => checks().find((c) => c.id === id)?.st;
const R = (id: string) => G.S.net.routers.find((r) => r.id === id)!;
const ifOf = (rid: string, name: string) => R(rid).ifs.find((i) => i.name === name)!;
const hostOf = (sid: string) => G.S.net.segs.find((s) => s.id === sid)!.host!;
const allOk = () => checks().every((c) => c.st === 'ok');
const need = (id: string, name: string, n: number, kind: Need['kind'] = 'lan'): Need => ({ id, name, n, kind });

/** la escuela con el plano hecho y con fallos en R1 y en los equipos */
function broken(o: { lab?: boolean; taller?: boolean; dirGw?: boolean; coreEach?: boolean } = {}): SnS {
  const s = done();
  const r1 = s.net.routers.find((r) => r.id === 'r1')!;
  const H = (id: string) => s.net.segs.find((x) => x.id === id)!.host!;
  if (o.lab) {
    Object.assign(r1.ifs.find((i) => i.name === 'eth3')!, { ip: '192.168.10.130', p: 26 });
    Object.assign(H('lab'), { ip: '192.168.10.140', p: 26, gw: '192.168.10.130' });
  }
  if (o.taller) H('taller').p = 24;
  if (o.dirGw) H('dir').gw = '192.168.10.237';
  if (o.coreEach) s.net.routers.find((r) => r.id === 'core')!.routes = eachRoute();
  return s;
}
/** la escuela convertida en campus: 10.34.0.0/16 y miles de equipos */
const campus = (o: Partial<SnS> = {}) => make({ base: { ...CAMPUS }, needs: needsWith(CAMPUS_N), leaves: [{ ...CAMPUS }], net: bareNet(CAMPUS), calc: { net: CAMPUS.net, p: CAMPUS.p, np: 20 }, ...o });
const LANS = ['wifi', 'aula', 'lab', 'dir', 'taller'];
/** cada equipo de prueba tiene una IP de su trozo del plano: el plano está en los routers */
const applied = () => {
  const pl = planOf(G.S.leaves);
  return LANS.every((id) => pl[id] && has(pl[id]!, hostOf(id).ip));
};
/** una dirección del bloque que no es de nadie, o null si está todo repartido */
const spare = () => {
  const f = free(G.S.base, G.S.leaves.filter((l) => l.own));
  return f.length ? n2ip(ip2n(f[f.length - 1].net) + 1) : null;
};

const FAULTS = [() => broken({ lab: true }), () => broken({ taller: true }), () => broken({ dirGw: true }), () => broken({ lab: true, dirGw: true })];

export const LESSONS: Lesson[] = [
  {
    id: 's1', title: 'Partir un bloque en dos', th: 'split', view: 'plan', setup: () => make(),
    intro: `<p>La universidad le ha dado a la escuela el bloque <b>192.168.10.0/24</b>: 256 direcciones. Se podría poner todo en una sola red, pero entonces el Wi-Fi de los alumnos, el aula, el laboratorio y Dirección estarían en el mismo cable lógico: los mismos broadcasts, sin poder separar quién ve a quién.</p><p>Por eso el bloque se <b>parte en subredes</b>. Y se parte siempre igual: <b>por la mitad</b>. Cada vez que partes un trozo, su prefijo sube en 1 y cada mitad se queda con la mitad de las direcciones.</p>`,
    points: [['split', 'Se parte por la mitad.'], ['mask', 'Un bit más de prefijo.'], ['save', 'La mitad de direcciones.']],
    steps: [
      { t: 'Pulsa el bloque entero, <code>192.168.10.0/24</code>, en el plano.', ok: () => gev.has('sel-leaf-192.168.10.0/24'), where: 'plan', focus: '[data-leaf="192.168.10.0/24"]' },
      { t: 'Pulsa <b>Partir en dos</b>. Salen dos /25 de 128 direcciones: de .0 a .127 y de .128 a .255.', ok: () => gev.has('split-192.168.10.0/24'), where: 'plan', focus: '[data-split]' },
      { t: 'Elige la segunda mitad, <code>.128/25</code>, y pártela también: dos /26 de 64.', ok: () => gev.has('split-192.168.10.128/25'), where: 'plan', focus: '[data-leaf="192.168.10.128/25"],[data-split]' },
      { t: 'Parte también la primera mitad, <code>.0/25</code>. Ya tienes cuatro /26 iguales: .0, .64, .128 y .192.', ok: () => gev.has('split-192.168.10.0/25'), where: 'plan', focus: '[data-leaf="192.168.10.0/25"],[data-split]' },
      { t: 'Ahora al revés: elige <code>.192/26</code> y pulsa <b>Juntar con su pareja</b>. Vuelve a ser <code>.128/25</code>.', ok: () => gev.has('join-192.168.10.128/25'), where: 'plan', focus: '[data-leaf="192.168.10.192/26"],[data-join]' },
    ],
    quiz: [
      { q: 'Partes un /24 en dos. ¿Qué prefijo tiene cada mitad?', opts: ['/23', '/25', '/12'], a: 1, why: 'Partir es pasar un bit de la parte de equipo a la de red: el prefijo sube en uno. /23 sería el doble de grande, no la mitad.' },
      { q: '¿Cuántas direcciones útiles tiene un /26?', opts: ['64', '62', '126'], a: 1, why: 'Un /26 tiene 64 direcciones (2^6), pero la primera es la de red y la última la de broadcast: quedan 62 para equipos.' },
    ],
    outro: 'Partir a mano está bien para ver la idea. La cuenta rápida se hace con bits.',
  },
  {
    id: 's2', title: 'Bits prestados', th: 'bits', view: 'bits', setup: () => make({ calc: { net: '192.168.10.0', p: 24, np: 24 } }),
    intro: `<p>Partir un bloque es <b>pedir prestados</b> bits a la parte de equipo para numerar subredes. Con un /24 hay 8 bits de equipo; si pides 2 para subredes, pasas a /26:</p><ul><li><b>2 bits prestados</b>: 2² = <b>4 subredes</b>.</li><li><b>6 bits de equipo</b>: 2⁶ − 2 = <b>62 equipos</b> en cada una.</li></ul><p>Las dos cuentas tiran en sentido contrario: más subredes, más pequeñas. Y los bits prestados, leídos en binario, son el <b>número</b> de la subred.</p>`,
    points: [['bits', '2ⁿ subredes.'], ['save', '2ʰ − 2 equipos.'], ['two', 'Más de una, más pequeñas.']],
    steps: [
      { t: 'Pulsa <b>+</b> una vez: de /24 a /25. Mira el bit azul en los 32 bits: el primero prestado.', ok: () => gev.has('calc-np25'), where: 'bits', focus: '[data-np="+"]' },
      { t: 'Otra vez <b>+</b>, hasta /26. Lee las dos cajas: 4 subredes de 62 equipos.', ok: () => gev.has('calc-np26'), where: 'bits', focus: '[data-np="+"]' },
      { t: 'Pulsa la fila <b>3</b> de la tabla (<code>192.168.10.128/26</code>). Los dos bits prestados valen <b>10</b>: el 2, la tercera empezando por 0.', ok: () => gev.has('row-2'), where: 'bits', focus: '[data-row="2"]' },
      { t: 'Al revés: en <b>Necesito subredes</b> escribe <b>6</b> y pulsa <b>Calcular</b>. Con 2 bits salen 4, no llegan: hacen falta 3.', ok: () => gev.has('need-subs-6'), where: 'bits', focus: '#csubs,[data-by-subs]' },
      { t: 'Y por tamaño: en <b>Equipos por subred</b> escribe <b>50</b> y <b>Calcular</b>. ¿Qué prefijo sale?', ok: () => gev.has('need-hosts-50'), where: 'bits', focus: '#chosts,[data-by-hosts]' },
    ],
    quiz: [
      { q: 'Pides 3 bits prestados. ¿Cuántas subredes salen?', opts: ['3', '6', '8'], a: 2, why: 'Cada bit duplica: 2³ = 8 subredes.' },
      { q: 'Necesitas 5 subredes. ¿Cuántos bits pides?', opts: ['2', '3', '5'], a: 1, why: 'Con 2 bits salen 4, una menos de las que hacen falta. Con 3 salen 8: sobran 3, pero caben las 5.' },
    ],
    outro: 'La tabla de subredes sale sola si conoces el salto. Se llama número mágico.',
  },
  {
    id: 's3', title: 'El número mágico', th: 'mask', view: 'bits',
    setup: () => make({ calc: { net: '192.168.10.0', p: 24, np: 27 }, drill: [dq.net('192.168.10.77', 27), dq.bcast('192.168.10.77', 27), dq.nth('192.168.10.0', 24, 26, 2), dq.net('172.16.45.9', 20), dq.mask(28)] }),
    intro: `<p>Para no pasar todo a binario hay un truco: mira el octeto de la máscara que no es ni 255 ni 0 (el «interesante») y réstalo de 256. Ese es el <b>salto</b>: las subredes empiezan en múltiplos de él.</p><p>Con /27 la máscara es 255.255.255.<b>224</b>: 256 − 224 = <b>32</b>. Las subredes empiezan en .0, .32, .64, .96… Para saber en cuál cae .77, busca el múltiplo de 32 justo por debajo: <b>.64</b>. Su broadcast es la anterior a la siguiente: <b>.95</b>.</p>`,
    points: [['mask', '256 − octeto = salto.'], ['learn', 'Múltiplo de abajo: la red.'], ['save', 'Siguiente − 1: el broadcast.']],
    steps: [
      { t: 'Lee la caja azul <b>Número mágico</b> y pulsa la fila 3 de la tabla. ¿Dónde empieza y dónde acaba?', ok: () => gev.has('row-2'), where: 'bits', focus: '[data-magic],[data-row="2"]' },
      { t: 'Baja a <b>Ejercicios</b> y responde los dos primeros: la subred y el broadcast de <code>192.168.10.77/27</code>.', ok: () => gev.has('drill-ok-0') && gev.has('drill-ok-1'), where: 'bits', focus: '[data-q="0"],[data-q="1"]' },
      { t: 'El tercero: con saltos de 64 (/26), la subred número 3.', ok: () => gev.has('drill-ok-2'), where: 'bits', focus: '[data-q="2"]' },
      { t: 'El cuarto va en el <b>tercer</b> octeto: /20 es 255.255.<b>240</b>.0. Si te ayuda, carga <code>172.16.0.0/16</code> arriba y parte en /20.', ok: () => gev.has('drill-ok-3'), where: 'bits', focus: '[data-q="3"],#cnet' },
      { t: 'El último: escribe la máscara de /28 en decimal.', ok: () => gev.has('drill-ok-4'), where: 'bits', focus: '[data-q="4"]' },
    ],
    quiz: [
      { q: 'Máscara 255.255.255.240. ¿De cuánto en cuánto van las subredes?', opts: ['16', '240', '14'], a: 0, why: '256 − 240 = 16. Cada subred tiene 16 direcciones (14 útiles).' },
      { q: '¿En qué subred /26 está 192.168.10.150?', opts: ['192.168.10.128', '192.168.10.150', '192.168.10.192'], a: 0, why: 'Con /26 el salto es 64: .0, .64, .128, .192. El múltiplo de 64 justo por debajo de 150 es 128.' },
    ],
    outro: 'Ya sabes partir y calcular. ¿Y si las redes no necesitan lo mismo?',
  },
  {
    id: 's4', title: 'Todas iguales: FLSM', th: 'two', view: 'plan', setup: () => make({ leaves: subnets(B24, 26) }),
    intro: `<p>La forma clásica de partir es en trozos <b>iguales</b> (FLSM, máscara de longitud fija): todas las subredes con el mismo prefijo. Es fácil de calcular y de recordar.</p><p>El problema es que las redes de verdad no son iguales. La escuela necesita: Wi-Fi 100, Aula 50, Laboratorio 25, Dirección 12, Taller 6 y un enlace entre routers de 2. Con trozos iguales, todos tienen que ser del tamaño del <b>más grande</b>. ¿Caben?</p>`,
    points: [['two', 'Todas del mismo tamaño.'], ['warn', 'Manda la más grande.'], ['broken', 'Sobra o no cabe.']],
    steps: [
      { t: 'El bloque ya está en cuatro /26. Elige <code>.0/26</code> y dáselo al <b>Aula</b> (50): cabe, 62 útiles.', ok: () => gev.has('give-aula-192.168.10.0/26'), where: 'plan', focus: '[data-leaf="192.168.10.0/26"],[data-give="aula"]' },
      { t: 'Elige <code>.64/26</code> y dáselo al <b>Wi-Fi</b> (100). Mira su tarjeta: <b>no cabe</b>.', ok: () => gev.has('give-wifi-192.168.10.64/26'), where: 'plan', focus: '[data-leaf="192.168.10.64/26"],[data-give="wifi"]' },
      { t: 'Elige <code>.128/26</code> y dáselo a <b>Dirección</b> (12). Cabe… y se desperdician 50 direcciones.', ok: () => gev.has('give-dir-192.168.10.128/26'), where: 'plan', focus: '[data-leaf="192.168.10.128/26"],[data-give="dir"]' },
      { t: 'Prueba trozos del tamaño del Wi-Fi: en <b>Todo en trozos de</b> elige <b>/25</b>. Solo salen dos, y hay seis redes.', ok: () => gev.has('equal-25'), where: 'plan', focus: '[data-equal]' },
      { t: 'FLSM no sirve aquí. Pulsa <b>Empezar de nuevo</b> para la próxima lección.', ok: () => after('equal-25', 'plan-reset'), where: 'plan', focus: '[data-plan-reset]' },
    ],
    quiz: [
      { q: 'Con subredes todas iguales, ¿de qué tamaño tienen que ser?', opts: ['Del de la red más pequeña', 'Del de la red más grande', 'Da igual'], a: 1, why: 'Si son iguales, todas tienen que poder con la que más pide. Las pequeñas desperdician lo que sobra.' },
      { q: 'La escuela, partida en /25 iguales, ¿cuántas redes puede tener?', opts: ['2', '4', '6'], a: 0, why: 'Un /24 da dos /25. Las seis redes de la escuela no caben así.' },
    ],
    outro: 'La solución: que cada red tenga su propio tamaño. Eso es VLSM.',
  },
  {
    id: 's5', title: 'VLSM: cada red a su medida', th: 'vlsm', view: 'plan', setup: () => make({ auto: false }),
    intro: `<p><b>VLSM</b> (máscara de longitud variable) es partir el bloque en trozos de <b>distinto tamaño</b>: a cada red, el más pequeño que le sirva.</p><p>El método: ordena las redes de mayor a menor y, para cada una, coge el primer trozo libre de su tamaño. Así los trozos grandes caen alineados al principio y los pequeños aprovechan lo que queda.</p><ul><li>Wi-Fi, 100: /25 (126). Aula, 50: /26 (62). Laboratorio, 25: /27 (30).</li><li>Dirección, 12: /28 (14). Taller, 6: /29 (6). Enlace, 2: /30 (2).</li></ul>`,
    points: [['build', 'De mayor a menor.'], ['mask', 'El más pequeño que sirva.'], ['save', 'Sin huecos en medio.']],
    steps: [
      { t: 'Parte el /24 y da la primera mitad, <code>.0/25</code>, al <b>Wi-Fi</b>.', ok: () => owns('wifi', '192.168.10.0/25'), where: 'plan', focus: '[data-split],[data-give="wifi"]' },
      { t: 'Parte la otra mitad y da <code>.128/26</code> al <b>Aula</b>.', ok: () => owns('aula', '192.168.10.128/26'), where: 'plan', focus: '[data-split],[data-give="aula"]' },
      { t: 'Sigue partiendo lo que queda: un /27 para el <b>Laboratorio</b>.', ok: () => stOf('lab') === 'ok', where: 'plan', focus: '[data-split],[data-give="lab"]' },
      { t: 'Un /28 para <b>Dirección</b>.', ok: () => stOf('dir') === 'ok', where: 'plan', focus: '[data-split],[data-give="dir"]' },
      { t: 'Un /29 para el <b>Taller</b> y un /30 para el <b>Enlace R1–R2</b>.', ok: () => stOf('taller') === 'ok' && stOf('enl') === 'ok', where: 'plan', focus: '[data-split],[data-give="taller"],[data-give="enl"]' },
      { t: 'Las seis tarjetas en verde: <b>Plano correcto</b>. Mira arriba cuántas direcciones quedan libres para crecer.', ok: () => allOk(), where: 'plan', focus: '[data-needs]' },
    ],
    quiz: [
      { q: '¿Por qué se reparte de la red más grande a la más pequeña?', opts: ['Porque es la más importante', 'Porque así cada trozo empieza donde acaba el anterior y siempre cae alineado', 'Por costumbre: el orden da igual'], a: 1, why: 'Todos los tamaños son potencias de 2: de mayor a menor, el final de cada trozo es múltiplo del siguiente tamaño. De menor a mayor, uno detrás de otro, el Laboratorio empezaría en .16, y ningún /27 empieza ahí.' },
      { q: 'El enlace entre dos routers necesita 2 direcciones. ¿Qué prefijo le das?', opts: ['/29', '/30', '/32'], a: 1, why: 'Un /30 tiene 4 direcciones: red, las dos de los routers y broadcast. (Muchos routers aceptan también /31, sin red ni broadcast.)' },
    ],
    outro: 'Tu plano coincide con lo que haría una herramienta. Compruébalo con ipcalc.',
  },
  {
    id: 's6', title: 'ipcalc lo comprueba', th: 'build', view: 'term', setup: () => done({ term: 'dir' }),
    intro: `<p>En Linux, <code>ipcalc</code> hace estas cuentas. Con una red y un prefijo nuevo, <b>lista las subredes</b>. Con <code>-s</code> y una lista de tamaños, hace el <b>reparto VLSM</b> y dice qué queda libre.</p><p>Para lo contrario, juntar redes en el mínimo de rutas, está <code>aggregate</code>: le pasas redes y te devuelve las que se pueden fundir.</p>`,
    points: [['build', 'ipcalc red nuevo.'], ['split', 'ipcalc -s tamaños.'], ['two', 'aggregate junta.']],
    steps: [
      { t: 'Lista las subredes /26: <code>ipcalc 192.168.10.0/24 26</code>.', ok: () => gev.has('ipcalc-sub-26'), where: 'term', focus: '.sug button' },
      { t: 'El reparto de la escuela: <code>ipcalc 192.168.10.0/24 -s 100 50 25 12 6 2</code>. ¿Coincide con tu plano?', ok: () => gev.has('ipcalc-split'), where: 'term', focus: '.sug button' },
      { t: 'Una sola dirección: <code>ipcalc 192.168.10.200/27</code>. ¿De qué red es?', ok: () => gev.has('ipcalc-one'), where: 'term' },
      { t: 'Junta dos mitades: <code>echo 192.168.10.0/25 192.168.10.128/25 | aggregate</code>.', ok: () => gev.has('aggregate-one'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: '<code>ipcalc … -s</code> acaba con «Unused: 192.168.10.252/30». ¿Qué quiere decir?', opts: ['Que hay un error en el reparto', 'Que ese trozo queda libre para el futuro', 'Que el /30 está repetido'], a: 1, why: 'Es lo que sobra del bloque después de repartir. Un plano sin nada libre no puede crecer.' },
      { q: '¿Qué hace <code>aggregate</code> con 10.0.0.0/25 y 10.0.0.128/25?', opts: ['Las deja igual', 'Las junta en 10.0.0.0/24', 'Las junta en 10.0.0.0/25'], a: 1, why: 'Son las dos mitades del mismo /24, así que se pueden escribir como una sola red.' },
    ],
    outro: 'Un plano en papel no hace nada. Hay que llevarlo a los routers.',
  },
  {
    id: 's7', title: 'Del plano a los routers', th: 'route', view: 'rtr',
    setup: () => {
      const s = done();
      return make({ leaves: s.leaves });
    },
    intro: `<p>Con el plano hecho, cada trozo se convierte en la red de una interfaz. R1 tiene una interfaz por red (Wi-Fi, Aula, Laboratorio y Dirección), otra al <b>nodo de la universidad</b> y otra al <b>enlace /30</b> con R2, que es el router del taller.</p><p>El convenio de la escuela: el router lleva la <b>primera</b> dirección útil de cada red; los equipos, el resto, con esa primera como <b>gateway</b>.</p><p>R1 conoce solo las redes que tiene conectadas. El taller no lo está (está detrás de R2), así que R1 necesita una <b>ruta estática</b> que diga «el taller, por R2».</p>`,
    points: [['route', 'Un trozo, una interfaz.'], ['gw', 'La primera, para el router.'], ['two', 'Lo de detrás: ruta estática.']],
    steps: [
      { t: 'Pulsa <b>Aplicar el plano</b>. Mira las interfaces de R1: cada una con la primera útil de su trozo.', ok: () => gev.has('apply-plan'), where: 'rtr', focus: '[data-apply]' },
      { t: 'Elige <b>R2</b>: su eth0 en el enlace (<code>.250/30</code>) y eth1 en el taller.', ok: () => gev.has('rtr-r2'), where: 'rtr', focus: '[data-rtr="r2"]' },
      { t: 'Vuelve a <b>R1</b> y abre <b>Rutas</b>: la ruta por defecto al nodo y la del taller, via R2.', ok: () => gev.has('rt-tab-routes') && after('rtr-r2', 'rtr-r1'), where: 'rtr', focus: '[data-rtr="r1"],[data-rt-tab="routes"]' },
      { t: 'Ve al <b>Mapa</b> y prueba del <b>PC del aula</b> al <b>PC del taller</b>: cruza R1, el enlace y R2.', ok: () => gev.has('ping-aula-taller-ok'), where: 'red', focus: '#snfrom,#snto,#sngo' },
      { t: 'Pulsa <b>Comprobar todo</b>: todas las parejas, y el nodo hacia cada red.', ok: () => gev.has('check-all-ok'), where: 'red', focus: '[data-checkall]' },
    ],
    quiz: [
      { q: '¿Por qué R1 necesita una ruta para el taller y no para el aula?', opts: ['Porque el aula está conectada a R1 y el taller está detrás de R2', 'Porque el taller es más pequeño', 'No la necesita'], a: 0, why: 'Las redes conectadas a una interfaz entran solas en la tabla. Las que están detrás de otro router hay que enseñárselas: con una ruta estática o con un protocolo de rutas.' },
      { q: 'El PC del aula tiene 192.168.10.190/26. Con el convenio de la escuela, ¿cuál es su gateway?', opts: ['192.168.10.129', '192.168.10.128', '192.168.10.190'], a: 0, why: 'Su red es 192.168.10.128/26; la primera útil, la .129, es la de R1.' },
    ],
    outro: '¿Y si una interfaz se configura con un trozo que pisa a otro?',
  },
  {
    id: 's8', title: 'Redes que se solapan', th: 'overlap', view: 'red', setup: () => broken({ lab: true }),
    intro: `<p>Alguien configuró a mano la interfaz del laboratorio: <code>192.168.10.130/26</code>. Pero esa red, <code>192.168.10.128/26</code>, ya es la del <b>Aula</b>. Las dos interfaces de R1 tienen la misma red conectada: <b>se solapan</b>.</p><p>El router no puede saber que la mitad de esas direcciones están en un cable y la otra mitad en otro. Para cada destino elige una sola ruta y, entre dos iguales, gana la primera: los paquetes para el laboratorio <b>salen por el aula</b>.</p>`,
    points: [['broken', 'Dos interfaces, misma red.'], ['route', 'Gana una ruta.'], ['warn', 'La otra red queda muda.']],
    steps: [
      { t: 'Prueba del <b>Móvil</b> (Wi-Fi) al <b>PC-Lab</b> (<code>192.168.10.140</code>). Lee el salto de R1.', ok: () => gev.has('ping-wifi-lab-wrong-if'), where: 'red', focus: '#snfrom,#snto,#sngo' },
      { t: 'Abre <b>Routers</b> y mira las interfaces de R1: eth2 y eth3 marcadas <b>se solapa</b>.', ok: () => gev.has('stage-rtr'), where: 'rtr', focus: '[data-stage="rtr"]' },
      { t: 'Corrige eth3 con su trozo del plano: <code>192.168.10.193</code> y <b>/27</b>. Guarda.', ok: () => ifOf('r1', 'eth3').ip === '192.168.10.193' && ifOf('r1', 'eth3').p === 27, where: 'rtr', focus: '[data-ifip="eth3"],[data-ifp="eth3"],[data-ifsave="eth3"]' },
      { t: 'En <b>Equipos</b>, pon al PC-Lab <code>192.168.10.222</code>, <b>/27</b> y gateway <code>192.168.10.193</code>.', ok: () => hostOf('lab').ip === '192.168.10.222' && hostOf('lab').p === 27 && hostOf('lab').gw === '192.168.10.193', where: 'rtr', focus: '[data-rt-tab="hosts"],[data-host-row="lab"]' },
      { t: 'Vuelve al <b>Mapa</b> y pulsa <b>Comprobar todo</b>.', ok: () => after('host-lab', 'check-all-ok'), where: 'red', focus: '[data-checkall]' },
    ],
    quiz: [
      { q: 'R1 tiene eth2 192.168.10.129/26 y eth3 192.168.10.130/26. Un paquete para 192.168.10.140, ¿por dónde sale?', opts: ['Por eth2: las dos rutas son iguales y gana la primera', 'Por eth3, porque .140 está más cerca de .130', 'Por las dos a la vez'], a: 0, why: 'El router no mira «cerca»: mira prefijos. Las dos rutas son 192.168.10.128/26, idénticas; se queda con una. Media red no funciona.' },
      { q: '¿Cómo se evita un solape?', opts: ['Poniendo máscaras más grandes', 'Partiendo el bloque en un plano y dando a cada interfaz un trozo distinto', 'Reiniciando el router'], a: 1, why: 'En un plano cada trozo es de una sola red. Si las interfaces salen del plano, no se pisan.' },
    ],
    outro: 'Dentro, todo bien. Ahora, cómo ve la escuela el resto de la universidad.',
  },
  {
    id: 's9', title: 'Resumir rutas', th: 'sum', view: 'rtr', setup: () => broken({ coreEach: true }),
    intro: `<p>El <b>nodo de la universidad</b> tiene que saber llegar a las redes de la escuela. Ahora tiene <b>seis rutas</b>, una por red, todas por el mismo sitio: <code>via 10.255.0.2</code> (R1).</p><p>Si todas van al mismo sitio y caben en un bloque, se pueden <b>resumir</b> en una: la red que tiene en común los primeros bits de todas. Aquí es fácil, porque salieron del mismo bloque: <b>192.168.10.0/24</b>. Menos rutas, tablas más pequeñas, y si la escuela cambia su plano por dentro el nodo ni se entera.</p>`,
    points: [['two', 'Muchas por el mismo sitio…'], ['route', '… en una sola.'], ['mask', 'Los bits comunes.']],
    steps: [
      { t: 'Elige el router <b>Nodo UMCC</b> y abre <b>Rutas</b>: seis rutas, todas via 10.255.0.2.', ok: () => gev.has('rtr-core') && gev.has('rt-tab-routes'), where: 'rtr', focus: '[data-rtr="core"],[data-rt-tab="routes"]' },
      { t: 'Añade la ruta resumen: destino <code>192.168.10.0/24</code>, mandar a <code>10.255.0.2</code>.', ok: () => R('core').routes.some((r) => r.net === '192.168.10.0' && r.p === 24 && r.via === '10.255.0.2'), where: 'rtr', focus: '[data-rdst],[data-rvia],[data-radd]' },
      { t: 'Borra las seis sueltas: que quede solo la del /24.', ok: () => R('core').routes.length === 1 && R('core').routes[0].p === 24, where: 'rtr', focus: '[data-rdel]' },
      { t: 'En el <b>Mapa</b>, <b>Comprobar todo</b>: el nodo sigue llegando a todas.', ok: () => R('core').routes.length === 1 && after('route-del-core', 'check-all-ok'), where: 'red', focus: '[data-checkall]' },
    ],
    quiz: [
      { q: '¿Qué ruta resume 172.16.0.0/24, 172.16.1.0/24, 172.16.2.0/24 y 172.16.3.0/24?', opts: ['172.16.0.0/16', '172.16.0.0/22', '172.16.0.0/23'], a: 1, why: 'Son cuatro /24 seguidas que empiezan en un múltiplo de 4: juntas forman un /22 (24 − 2 bits). Un /23 solo cubriría las dos primeras; un /16 cubriría de más.' },
      { q: '¿Para qué sirve resumir?', opts: ['Para que las redes sean más grandes', 'Para tener menos rutas y que los cambios de dentro no se propaguen fuera', 'Para que vaya más rápido el ping'], a: 1, why: 'El nodo no necesita saber cómo partió la escuela su bloque: con saber que el bloque entero va por R1, le basta.' },
    ],
    outro: 'El resumen tiene una trampa: cubre también lo que no se ha repartido.',
  },
  {
    id: 's10', title: 'El agujero del resumen', th: 'spy', view: 'term', setup: () => done({ term: 'core' }),
    intro: `<p>El nodo manda <b>todo</b> 192.168.10.0/24 a R1, también las 4 direcciones que quedaron libres (<code>192.168.10.252/30</code>). Cuando llega un paquete para una de ellas, R1 no la tiene en ninguna red; usa su <b>ruta por defecto</b>… que apunta al nodo. Y el nodo se lo devuelve a R1. Ida y vuelta hasta que el TTL llega a cero: un <b>bucle</b>.</p><p>La solución típica es una ruta <b>blackhole</b> en R1 para todo el bloque: lo que no tenga una ruta más concreta, se tira. Las redes conectadas son más largas (/25, /26…) y siguen ganando.</p>`,
    points: [['spy', 'El resumen cubre huecos.'], ['broken', 'Ida y vuelta: bucle.'], ['route', 'blackhole para el bloque.']],
    steps: [
      { t: 'En el terminal del <b>Nodo UMCC</b>: <code>traceroute 192.168.10.253</code>. Mira las IP de cada salto.', ok: () => gev.has('trace-loop'), where: 'term', focus: '.sug button' },
      { t: 'Cambia al terminal de <b>R1</b> y mira su tabla: <code>ip route</code>.', ok: () => gev.has('ip-route-r1'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Pregúntale qué haría: <code>ip route get 192.168.10.253</code>. Gana la ruta por defecto.', ok: () => gev.has('route-get'), where: 'term' },
      { t: 'Pon el agujero negro: <code>sudo ip route add blackhole 192.168.10.0/24</code>.', ok: () => gev.has('bh-r1'), where: 'term' },
      { t: 'Vuelve al Nodo y repite el <code>traceroute 192.168.10.253</code>: ya no hay bucle.', ok: () => after('bh-r1', 'trace-drop'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Comprueba que lo de verdad sigue funcionando: <code>ping -c 2 192.168.10.246</code> (el taller).', ok: () => after('bh-r1', 'ping-ok'), where: 'term' },
    ],
    quiz: [
      { q: 'R1 tiene <code>blackhole 192.168.10.0/24</code> y la red conectada 192.168.10.128/26. Un paquete para .150, ¿qué hace?', opts: ['Lo entrega en el aula: la /26 es más larga y gana', 'Lo tira, por el blackhole', 'Lo manda al nodo'], a: 0, why: 'Gana la ruta de prefijo más largo que cubra el destino: /26 frente a /24. El blackhole solo se queda con lo que no tiene nada más concreto.' },
      { q: '¿Por qué había bucle?', opts: ['Porque el nodo y R1 tienen la misma IP', 'Porque el nodo manda todo el /24 a R1 y R1, sin ruta para el hueco, lo devuelve por su ruta por defecto', 'Porque el traceroute lo provoca'], a: 1, why: 'Cada router hace lo correcto con su tabla; juntas, mandan el paquete de uno a otro hasta que muere por TTL.' },
    ],
    outro: 'Ya sabes partir, repartir con VLSM, llevarlo a los routers y resumir sin dejar agujeros. A por los retos.',
  },
];

const D1 = [dq.net('10.0.0.99', 26), dq.bcast('172.16.5.200', 27), dq.pfx(30), dq.count('10.0.0.0', 16, 22), dq.nth('192.168.1.0', 24, 28, 5), dq.mask(21)];
const AULAS = [need('a1', 'Aula 1', 50), need('a2', 'Aula 2', 50), need('a3', 'Aula 3', 50), need('a4', 'Aula 4', 50)];
const GRANDE = [need('wifi', 'Wi-Fi', 200), need('aula', 'Aula', 100), need('lab', 'Laboratorio', 50), need('dir', 'Dirección', 20), need('taller', 'Taller', 10), need('enl', 'Enlace', 2, 'link')];
const JUSTO = [need('cam', 'Cámaras', 120), need('ofi', 'Oficinas', 60), need('inv', 'Invitados', 28), need('srv', 'Servidores', 14), need('imp', 'Impresoras', 6), need('ea', 'Enlace A', 2, 'link'), need('eb', 'Enlace B', 2, 'link')];
const plain = (base: string, needs: Need[]) => make({ base: blockOf(base), leaves: [blockOf(base)], needs, school: false, auto: false });

export const CHALLENGES: Challenge[] = [
  {
    id: 'sc1', lvl: 'BÁSICO', title: 'Cálculo rápido', th: 'bits', view: 'bits',
    brief: 'Seis cuentas de subredes: en qué red cae una IP, un broadcast, el prefijo para un tamaño, cuántas subredes salen, dónde empieza una y una máscara. Usa el número mágico; la calculadora te deja comprobar.',
    hints: ['El salto es 256 menos el octeto interesante de la máscara. La red es el múltiplo del salto justo por debajo.', 'Para 30 direcciones: /27 da 30 útiles. Para contar subredes: 2 elevado a los bits prestados.', '10.0.0.99/26 → 10.0.0.64. 172.16.5.200/27 → broadcast 172.16.5.223. /21 → 255.255.248.0.'],
    setup: () => make({ calc: { net: '10.0.0.0', p: 16, np: 22 }, drill: D1 }),
    checks: D1.map((_, i) => [`Pregunta ${i + 1} bien`, () => G.S.ans[i] != null] as [string, () => boolean]),
  },
  {
    id: 'sc2', lvl: 'BÁSICO', title: 'Cuatro aulas iguales', th: 'two', view: 'plan',
    brief: 'Una escuela nueva tiene el bloque <code>10.20.0.0/24</code> y cuatro aulas de 50 equipos cada una. Reparte el bloque para que cada aula tenga su red, del tamaño justo.',
    hints: ['Todas piden lo mismo: aquí FLSM vale.', '50 direcciones piden un /26 (62 útiles). Un /24 da cuatro /26.', 'Usa «Todo en trozos de /26» y da un trozo a cada aula.'],
    setup: () => plain('10.20.0.0/24', AULAS),
    checks: [
      ['Cada aula tiene su trozo', () => AULAS.every((n) => stOf(n.id) !== 'none')],
      ['Todas caben', () => AULAS.every((n) => stOf(n.id) !== 'none' && stOf(n.id) !== 'small')],
      ['Ninguna con más de la cuenta', () => allOk()],
    ],
  },
  {
    id: 'sc3', lvl: 'INTERMEDIO', title: 'El plano grande', th: 'vlsm', view: 'plan',
    brief: 'El campus tiene <code>172.16.20.0/23</code> (512 direcciones). Hacen falta: Wi-Fi 200, Aula 100, Laboratorio 50, Dirección 20, Taller 10 y un enlace entre routers de 2. Haz el plano VLSM a mano: cada red, su trozo justo.',
    hints: ['De mayor a menor. El Wi-Fi, 200, pide un /24 (254).', 'Aula /25, Laboratorio /26, Dirección /27, Taller /28 y el enlace /30.', 'Wi-Fi 172.16.20.0/24, Aula 172.16.21.0/25, Laboratorio .128/26, Dirección .192/27, Taller .224/28, enlace .240/30.'],
    setup: () => plain('172.16.20.0/23', GRANDE),
    checks: [
      ['Wi-Fi y Aula, con su tamaño justo', () => stOf('wifi') === 'ok' && stOf('aula') === 'ok'],
      ['Laboratorio y Dirección, con su tamaño justo', () => stOf('lab') === 'ok' && stOf('dir') === 'ok'],
      ['Taller y enlace, con su tamaño justo', () => stOf('taller') === 'ok' && stOf('enl') === 'ok'],
      ['Queda sitio libre para crecer', () => GRANDE.every((n) => stOf(n.id) !== 'none') && freeAddr() > 0],
    ],
  },
  {
    id: 'sc4', lvl: 'INTERMEDIO', title: 'Tres averías', th: 'broken', view: 'red',
    brief: 'El plano es el bueno, pero alguien tocó la configuración a mano: el laboratorio no responde, Dirección no sale de su red y el taller tampoco. Encuentra las tres averías y arréglalas hasta que todos se vean, también desde el nodo.',
    hints: ['Haz Comprobar todo y prueba desde cada red. Lee qué dice el primer router o el propio equipo.', 'Mira las interfaces de R1 (algo se solapa) y la pestaña Equipos: máscaras y gateways.', 'R1 eth3 → 192.168.10.193/27 y PC-Lab 192.168.10.222/27 gw .193. Dirección: gateway 192.168.10.225. Taller: prefijo /29.'],
    setup: () => broken({ lab: true, taller: true, dirGw: true }),
    checks: [
      ['R1 sin interfaces que se solapen', () => overlaps(R('r1')).length === 0],
      ['El laboratorio, en su /27', () => ifOf('r1', 'eth3').p === 27 && hostOf('lab').p === 27],
      ['Dirección y el taller llegan a las otras redes', () => reach(G.S.net, 'dir', hostOf('aula').ip).res === 'ok' && reach(G.S.net, 'taller', hostOf('aula').ip).res === 'ok'],
      ['Todos se ven y el nodo llega a todos', () => allReach(G.S.net, 'core')],
    ],
  },
  {
    id: 'sc5', lvl: 'AVANZADO', title: 'Una sola ruta', th: 'sum', view: 'rtr',
    brief: 'El nodo de la universidad tiene seis rutas hacia la escuela. Déjalo con <b>una sola</b> que lo resuma todo, sin que nadie pierda conexión y sin bucles para las direcciones que no se usan (prueba <code>192.168.10.253</code>).',
    hints: ['Las seis salieron del mismo bloque: el resumen es ese bloque.', 'Con el resumen, lo que no está repartido rebota entre el nodo y R1. Eso se corta en R1.', 'Nodo: deja solo 192.168.10.0/24 via 10.255.0.2. R1: blackhole 192.168.10.0/24.'],
    setup: () => broken({ coreEach: true }),
    checks: [
      ['El nodo tiene una sola ruta', () => R('core').routes.length === 1],
      ['El nodo llega a todas las redes con esa ruta', () => R('core').routes.length === 1 && allReach(G.S.net, 'core')],
      ['Sin bucle para 192.168.10.253', () => R('core').routes.length === 1 && reach(G.S.net, 'core', '192.168.10.253').res !== 'loop'],
    ],
  },
  {
    id: 'sc6', lvl: 'AVANZADO', title: 'Al milímetro', th: 'star', view: 'plan',
    brief: 'Un edificio tiene <code>10.0.8.0/24</code> y necesita: Cámaras 120, Oficinas 60, Invitados 28, Servidores 14, Impresoras 6 y dos enlaces de 2. Cabe todo, pero sin sobrar ni una dirección: un solo trozo mal puesto y no entra.',
    hints: ['Suma los tamaños de bloque: 128 + 64 + 32 + 16 + 8 + 4 + 4 = 256. Tiene que quedar el bloque entero lleno.', 'De mayor a menor, cada uno en el primer hueco alineado.', 'Cámaras .0/25, Oficinas .128/26, Invitados .192/27, Servidores .224/28, Impresoras .240/29, enlaces .248/30 y .252/30.'],
    setup: () => plain('10.0.8.0/24', JUSTO),
    checks: [
      ['Cada red con su trozo justo', () => allOk()],
      ['No sobra ni una dirección', () => freeAddr() === 0],
    ],
  },
  {
    id: 'sc7', lvl: 'AVANZADO', title: 'El campus', th: 'route', view: 'plan',
    brief: 'La escuela crece y la universidad le da <code>10.34.0.0/16</code>, 65 536 direcciones. Hacen falta: Wi-Fi 6000, Aula 1000, Laboratorio 500, Dirección 200, Taller 60 y el enlace entre R1 y R2. Haz el plano a mano, llévalo a los routers y que lo que sobra del bloque no haga bucle.',
    hints: [
      'De mayor a menor: 6000 equipos piden un /19 (8190 útiles). Luego /22, /23, /24, /26 y el /30 del enlace.',
      'Para no partir veinte veces, escribe el trozo en «Ir a un trozo» (por ejemplo 10.34.39.64/30) y se parte solo. «Ver de cerca» acerca los trozos pequeños.',
      'Wi-Fi 10.34.0.0/19, Aula 10.34.32.0/22, Laboratorio 10.34.36.0/23, Dirección 10.34.38.0/24, Taller 10.34.39.0/26 y enlace 10.34.39.64/30. En Routers, «Aplicar el plano»; en R1, una ruta blackhole para 10.34.0.0/16.',
    ],
    setup: () => campus({ auto: false }),
    checks: [
      ['Cada red con su trozo justo', () => allOk()],
      ['El plano está en los routers', () => applied()],
      ['Todos se ven y el nodo llega a todos', () => applied() && allReach(G.S.net, 'core')],
      ['Lo que sobra del bloque no hace bucle', () => {
        const ip = spare();
        return applied() && !!ip && reach(G.S.net, 'core', ip).res !== 'loop';
      }],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'escuela', title: 'El bloque de la escuela', th: 'split', view: 'plan', desc: '192.168.10.0/24 sin partir y las seis redes que lo piden. Parte, reparte o pulsa «Repartir con VLSM».', make: () => make() },
  { id: 'red', title: 'La red funcionando', th: 'route', view: 'red', desc: 'El plano aplicado a R1 y R2, con el nodo resumiendo. Prueba entre redes, rompe algo y mira qué pasa.', make: () => done() },
  { id: 'calc', title: 'Calculadora', th: 'bits', view: 'bits', desc: 'Cualquier red y cualquier prefijo nuevo: los bits prestados, el salto y la tabla de subredes.', make: () => make({ calc: { net: '172.16.0.0', p: 16, np: 20 } }) },
  { id: 'resumen', title: 'Rutas sin resumir', th: 'sum', view: 'rtr', desc: 'El nodo con una ruta por red de la escuela. Resume, borra y prueba el hueco del bloque.', make: () => broken({ coreEach: true }) },
  { id: 'term', title: 'Terminal', th: 'build', view: 'term', desc: 'ipcalc, aggregate, ip route, ping y traceroute en el PC de Dirección, R1, R2 y el nodo.', make: () => done({ term: 'dir' }) },
  { id: 'campus', title: 'Campus 10.34.0.0/16', th: 'vlsm', view: 'plan', desc: 'La escuela convertida en campus: un /16 de la red 10 y miles de equipos (Wi-Fi 6000, Aula 1000…). Reparte, acércate a los trozos pequeños y lleva el plano a los routers.', make: () => campus() },
  { id: 'averia', title: 'Avería al azar', th: 'broken', view: 'red', desc: 'Un solape, una máscara o un gateway mal puestos. Cárgalo otra vez para otra.', make: () => FAULTS[Math.floor(Math.random() * FAULTS.length)]() },
];

