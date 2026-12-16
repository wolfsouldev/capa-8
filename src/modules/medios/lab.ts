// Módulo 2 · Medios y cables: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { MS, mev, scene, link, evalOf, sentOk, allOk, cost, cableTest, nego, phaseOf, type Zone } from '../../labs/media/store.svelte';
import { T568B, T568A, MEDIA, emptyEnd, type End } from '../../engine/media';

const Z = (x: number, y: number, w: number, h: number, label: string, env: Zone['env']): Zone => ({ x, y, w, h, label, env });
const ok = (id: string) => !!evalOf(id)?.ok;
const kindOf = (id: string) => {
  const m = link(id)?.medium;
  return m ? MEDIA[m].kind : null;
};

// ---------- escenarios ----------
const tres = () =>
  scene(
    [['rack', 'Switch aula', 500, 150], ['pc', 'PC-1', 170, 150], ['rack', 'Switch planta', 830, 150], ['ap', 'AP aula', 500, 420], ['pc', 'Portátil', 170, 420]],
    [
      ['PC-1', 'Switch aula', 18, 'oficina', 1000, 'cat6'],
      ['Switch aula', 'Switch planta', 220, 'oficina', 10000, 'mm'],
      ['Portátil', 'AP aula', 9, 'aula', 100, 'wifi5', { wireless: true }],
      ['AP aula', 'Switch aula', 25, 'oficina', 1000, 'cat6', { poe: true }],
    ],
    [Z(40, 40, 920, 470, 'Edificio de docencia', 'oficina')],
    { edit: false },
  );
const largo = () =>
  scene(
    [['rack', 'Armario planta 1', 180, 150], ['rack', 'Armario planta 3', 520, 150], ['rack', 'Armario sótano', 830, 420], ['pc', 'PC biblioteca', 180, 420]],
    [
      ['Armario planta 1', 'Armario planta 3', 85, 'oficina', 1000, 'cat6'],
      ['Armario planta 3', 'Armario sótano', 135, 'oficina', 1000, 'cat6'],
      ['PC biblioteca', 'Armario planta 1', 108, 'oficina', 1000, 'cat5e'],
    ],
    [Z(40, 40, 920, 470, 'Biblioteca central', 'oficina')],
  );
const nave = () =>
  scene(
    [['rack', 'Switch taller', 200, 270], ['machine', 'Torno CNC', 640, 150], ['camera', 'Cámara nave', 820, 400], ['pc', 'PC oficina', 200, 470]],
    [
      ['Switch taller', 'Torno CNC', 45, 'nave', 100, 'cat5e'],
      ['Switch taller', 'Cámara nave', 70, 'nave', 100, 'cat5e', { poe: true }],
      ['PC oficina', 'Switch taller', 20, 'oficina', 1000, 'cat6'],
    ],
    [Z(420, 40, 540, 480, 'Nave de máquinas', 'nave'), Z(40, 380, 340, 140, 'Oficina del taller', 'oficina')],
  );
const wifi = () =>
  scene(
    [['ap', 'AP pasillo', 200, 270], ['pc', 'Portátil aula 2', 520, 150], ['pc', 'Móvil aula 5', 820, 400]],
    [
      ['AP pasillo', 'Portátil aula 2', 8, 'aula', 200, 'wifi5', { walls: 1, wireless: true }],
      ['AP pasillo', 'Móvil aula 5', 16, 'aula', 50, 'wifi5', { walls: 2, wireless: true }],
    ],
    [Z(40, 60, 300, 420, 'Pasillo', 'oficina'), Z(380, 40, 300, 220, 'Aula 2', 'aula'), Z(680, 290, 280, 220, 'Aula 5', 'aula')],
  );
const taller = (a: End = emptyEnd(), b: End = emptyEnd()) => ({ ...scene([], []), a: [...a], b: [...b] });
const puesto = (over: Partial<ReturnType<typeof scene>> = {}) => ({ ...scene([], []), ...over });
const campus = (withMedia = false) =>
  scene(
    [
      ['pc', 'PC aula', 140, 110], ['rack', 'Edificio A', 420, 110], ['building', 'Edificio B', 860, 110],
      ['camera', 'Cámara taller', 140, 330], ['pc', 'Portátiles', 420, 470], ['building', 'Sede remota', 860, 400],
    ],
    [
      ['PC aula', 'Edificio A', 32, 'oficina', 1000, withMedia ? 'cat6' : null],
      ['Edificio A', 'Edificio B', 180, 'exterior', 10000, withMedia ? 'mm' : null],
      ['Cámara taller', 'Edificio A', 60, 'nave', 100, withMedia ? 'stp' : null, { poe: true }],
      ['Portátiles', 'Edificio A', 12, 'aula', 100, withMedia ? 'wifi5' : null, { walls: 1, wireless: true }],
      ['Edificio A', 'Sede remota', 3200, 'exterior', 1000, withMedia ? 'sm' : null],
    ],
    [Z(40, 40, 520, 190, 'Edificio A', 'oficina'), Z(40, 260, 220, 150, 'Taller', 'nave'), Z(300, 400, 260, 140, 'Aula de portátiles', 'aula'), Z(640, 40, 340, 500, 'Fuera del edificio', 'exterior')],
  );

export const LESSONS: Lesson[] = [
  {
    id: 'm1', title: 'Del bit a la señal', th: 'cable', setup: tres,
    intro: `<p>Tu ordenador piensa en <b>bits</b>, pero por un cable no puede viajar un «1». Viaja una <b>señal</b>: voltaje en el cobre, luz en la fibra y ondas en el aire.</p><p>En este edificio hay los tres medios. Vamos a mandar los mismos 8 bits, <code>10110010</code>, por cada uno y ver cómo cambia la forma de la señal.</p>`,
    points: [['cable', 'Cobre: pulsos de voltaje.'], ['star', 'Fibra: pulsos de luz.'], ['check', 'Wi-Fi: una onda de radio.']],
    steps: [
      { t: 'Pulsa el enlace entre <b>PC-1</b> y <b>Switch aula</b> en el mapa y mira su ficha.', ok: () => mev.has('pick-L1'), focus: '[data-link="L1"]' },
      { t: 'En <b>Pruébalo tú</b>, con ese enlace elegido, pulsa <b>Enviar 8 bits</b>. Fíjate en la onda cuadrada: es voltaje.', ok: () => sentOk('L1'), focus: '#msend' },
      { t: 'Ahora elige el enlace <b>Switch aula y Switch planta</b> (fibra) y envía. La luz se enciende y se apaga.', ok: () => sentOk('L2'), focus: '#mlink' },
      { t: 'Por último, el enlace <b>Portátil y AP aula</b>: los bits van por el aire.', ok: () => sentOk('L3'), focus: '#mlink' },
    ],
    quiz: [
      { q: '¿Cómo viajan los bits por una fibra óptica?', opts: ['Como cambios de voltaje', 'Como pulsos de luz', 'Como ondas de sonido'], a: 1, why: 'La fibra es un hilo de vidrio: lleva luz. Encendida y apagada representan los bits.' },
      { q: '¿Qué capa del modelo se encarga de convertir los bits en señal?', opts: ['La capa 1, física', 'La capa 3, de red', 'La capa 7, de aplicación'], a: 0, why: 'La capa física solo sabe de bits y señales. No conoce direcciones ni mensajes.' },
    ],
    outro: 'Cada medio tiene sus límites. El primero que vas a chocar es la distancia.',
  },
  {
    id: 'm2', title: 'Los 100 metros', th: 'broken', setup: largo,
    intro: `<p>La señal eléctrica se <b>atenúa</b>: cuanto más largo es el cable de cobre, más débil llega. El estándar marca <b>100 m por tramo</b>.</p><p>En esta biblioteca alguien ha tirado cables más largos de la cuenta. Vamos a ver qué pasa y a arreglarlo.</p>`,
    points: [['warn', 'Cobre: 100 m como máximo por tramo.'], ['broken', 'Pasarse un poco: errores. Pasarse mucho: sin enlace.'], ['check', 'Para más distancia: fibra.']],
    steps: [
      { t: 'Envía por el enlace entre <b>Armario planta 1</b> y <b>Armario planta 3</b> (85 m de Cat6). Llega bien.', ok: () => sentOk('L1'), focus: '#msend' },
      { t: 'Envía por el enlace entre <b>Armario planta 3</b> y <b>Armario sótano</b>: 135 m de cobre.', ok: () => mev.has('sent-L2'), focus: '#mlink' },
      { t: 'Pulsa ese enlace en el mapa y, en la ficha, cámbialo a <b>Fibra multimodo OM3</b>.', ok: () => link('L2')?.medium === 'mm' || link('L2')?.medium === 'sm', focus: '[data-link="L2"],[data-medium="mm"]' },
      { t: 'Vuelve a enviar por ese enlace. Ahora la luz llega sin problema.', ok: () => sentOk('L2'), focus: '#msend' },
      { t: 'Prueba el enlace del <b>PC biblioteca</b>: 108 m. Mira qué bits llegan.', ok: () => mev.has('sent-L3'), focus: '#mlink' },
    ],
    quiz: [
      { q: 'Un cable de cobre de 108 m…', opts: ['Funciona perfecto, el límite es orientativo', 'Puede subir, pero a menos velocidad y con errores', 'Va más rápido porque es más largo'], a: 1, why: 'Un poco por encima de 100 m la señal llega débil: el enlace puede bajar a 100 Mbps y la tarjeta descarta tramas con el CRC mal.' },
      { q: 'Tienes que unir dos armarios a 135 m dentro del mismo edificio. ¿Qué pones?', opts: ['Un cable Cat6A, que es mejor', 'Fibra multimodo, o un switch a mitad de camino', 'Dos cables Cat5e en paralelo'], a: 1, why: 'Todas las categorías de cobre tienen el mismo límite de 100 m. Para más distancia: fibra o un equipo que regenere la señal.' },
    ],
    outro: 'La distancia no es el único enemigo del cobre. En un taller con máquinas aparece otro: el ruido.',
  },
  {
    id: 'm3', title: 'Ruido en la nave', th: 'warn', setup: nave,
    intro: `<p>En la nave de máquinas hay motores grandes. Crean un <b>campo electromagnético</b> que se mete en los cables de cobre sin protección y cambia bits.</p><p>Además, la cámara de seguridad no tiene enchufe: se alimenta por el cable de red (<b>PoE</b>).</p>`,
    points: [['warn', 'UTP junto a motores: errores CRC.'], ['check', 'STP (apantallado) o fibra aguantan el ruido.'], ['cable', 'PoE solo viaja por cobre.']],
    steps: [
      { t: 'Envía por el enlace entre <b>Switch taller</b> y <b>Torno CNC</b>. Mira los bits que llegan en rojo.', ok: () => mev.has('sent-L1'), focus: '#msend' },
      { t: 'Cambia ese enlace a un medio que aguante el ruido: <b>STP apantallado</b> o <b>fibra</b>. Después envía otra vez.', ok: () => sentOk('L1'), focus: '[data-link="L1"]' },
      { t: 'Ahora la <b>Cámara nave</b>. Prueba a ponerle <b>fibra</b> y mira la ficha: ¿qué le pasa a la cámara?', ok: () => kindOf('L2') === 'fiber' || mev.has('medium-L2-stp'), focus: '[data-link="L2"]' },
      { t: 'Elige para la cámara un medio que aguante el ruido <b>y lleve corriente</b>, y envía.', ok: () => sentOk('L2'), focus: '[data-medium="stp"]' },
    ],
    quiz: [
      { q: 'Un switch muestra errores CRC en un puerto que solo suben cuando arranca una máquina. ¿Qué sospechas?', opts: ['Un virus en el PC', 'Ruido eléctrico en un cable sin apantallar', 'Que el switch es lento'], a: 1, why: 'Los errores CRC son tramas que llegan con bits cambiados. Si van con la maquinaria, es interferencia electromagnética.' },
      { q: '¿Por qué la cámara no puede ir por fibra?', opts: ['Porque la fibra es más lenta', 'Porque se alimenta por el cable (PoE) y la fibra no lleva corriente', 'Porque las cámaras no entienden la luz'], a: 1, why: 'PoE manda la corriente por los pares de cobre. La fibra es vidrio.' },
    ],
    outro: 'Hasta ahora todo eran cables. Veamos qué pasa cuando el medio es el aire.',
  },
  {
    id: 'm4', title: 'Wi-Fi y paredes', th: 'bcast', setup: wifi,
    intro: `<p>El Wi-Fi usa dos bandas principales. <b>2,4 GHz</b> llega más lejos y atraviesa mejor las paredes. <b>5 GHz</b> va mucho más rápido, pero cada pared lo frena más.</p><p>El punto de acceso está en el pasillo. Un portátil está en el aula de al lado y un móvil dos aulas más allá.</p>`,
    points: [['bcast', '5 GHz: rápido, pero corto.'], ['star', '2,4 GHz: más alcance, menos velocidad.'], ['warn', 'Cada pared resta alcance.']],
    steps: [
      { t: 'Envía al <b>Portátil aula 2</b> (una pared, 8 m, necesita 200 Mbps) por 5 GHz.', ok: () => sentOk('L1'), focus: '#msend' },
      { t: 'Envía al <b>Móvil aula 5</b> (dos paredes, 16 m) por 5 GHz. ¿Llega?', ok: () => mev.has('sent-L2'), focus: '#mlink' },
      { t: 'Cambia el enlace del móvil a <b>Wi-Fi 2,4 GHz</b> y envía otra vez.', ok: () => link('L2')?.medium === 'wifi24' && sentOk('L2'), focus: '[data-link="L2"],[data-medium="wifi24"]' },
      { t: 'Prueba a poner el portátil también en 2,4 GHz. Mira en la ficha si sigue cumpliendo los 200 Mbps.', ok: () => mev.has('medium-L1-wifi24'), focus: '[data-link="L1"]' },
    ],
    quiz: [
      { q: 'Quieres la máxima velocidad para un portátil en la misma sala que el AP. ¿Qué banda?', opts: ['2,4 GHz', '5 GHz', 'Da igual'], a: 1, why: 'Cerca y sin paredes, 5 GHz es mucho más rápido.' },
      { q: 'Un móvil a dos paredes no conecta por 5 GHz pero sí por 2,4. ¿Por qué?', opts: ['El móvil es viejo', '2,4 GHz atraviesa mejor las paredes', 'El AP está apagado en 5 GHz'], a: 1, why: 'Las frecuencias más bajas se atenúan menos al atravesar obstáculos.' },
    ],
    outro: 'Volvamos al cobre, pero ahora con las manos: vas a hacer un cable.',
  },
  {
    id: 'm5', title: 'Arma tu cable', th: 'port', view: 'taller', setup: () => taller(),
    intro: `<p>Un cable de red tiene 8 hilos y el conector <b>RJ45</b> tiene 8 pines. El orden importa: casi todo el mundo usa la norma <b>T568B</b>.</p><p>Vas a armar los dos extremos como en la vida real (pelar, destrenzar, ordenar, cortar, meter en el conector y crimpar) y probarlo con el <b>tester</b>, que comprueba pin a pin que cada hilo llega a su sitio.</p>`,
    points: [['port', 'T568B: bl-naranja, naranja, bl-verde, azul, bl-azul, verde, bl-marrón, marrón.'], ['check', 'Misma norma en los dos extremos: cable directo.'], ['warn', 'Pares: 1-2, 3-6, 4-5 y 7-8.']],
    steps: [
      { t: 'Empieza por el <b>extremo 1</b>: pulsa <b>Pelar 3,5 cm de funda</b>. Mira la regla: solo se quita la funda, el cobre no se toca.', ok: () => mev.has('pelado-0'), where: 'taller', focus: '[data-act]' },
      { t: 'Ahí están los 4 pares trenzados. Pulsa <b>Destrenzar y separar los hilos</b>.', ok: () => mev.has('separado-0'), where: 'taller', focus: '[data-act]' },
      { t: 'Ordena los 8 hilos en <b>T568B</b>: pulsa cada hilo en el orden de la chuleta de la derecha (pin 1 arriba).', ok: () => MS.S.a.every((w, i) => w === T568B[i]), where: 'taller', focus: '[data-wire]' },
      { t: 'Ahora <b>corta parejo</b>, <b>mételos en el conector</b> y <b>crimpa</b>. Fíjate en cómo bajan los contactos dorados.', ok: () => mev.has('crimpado-0') && MS.S.a.every((w, i) => w === T568B[i]), where: 'taller', focus: '[data-act]' },
      { t: 'Cambia al <b>extremo 2</b> y arma el otro lado igual, en T568B (o usa «Igual que el extremo 1»).', ok: () => phaseOf(1) === 'crimpado' && MS.S.b.every((w, i) => w === T568B[i]), where: 'taller', focus: '[data-end="1"]' },
      { t: 'Pulsa <b>Probar con el tester</b>. Tienen que encenderse del 1 al 8 en los dos lados.', ok: () => mev.has('tested-directo') && cableTest().kind === 'directo', where: 'taller', focus: '#mtest' },
    ],
    quiz: [
      { q: '¿Qué hilos van en los pines 3 y 6 en T568B?', opts: ['Blanco-azul y azul', 'Blanco-verde y verde', 'Naranja y marrón'], a: 1, why: 'El par verde va separado, en los pines 3 y 6. Los pares son 1-2, 3-6, 4-5 y 7-8.' },
      { q: 'Si pones T568A en un extremo y T568B en el otro, el cable es…', opts: ['Directo', 'Cruzado', 'Inservible'], a: 1, why: 'A con B es cruzado. Hoy casi todas las tarjetas lo aceptan gracias a Auto-MDIX.' },
    ],
    outro: 'Un cable bien hecho da 1 Gbps. Pero la velocidad la deciden también la tarjeta y el switch.',
  },
  {
    id: 'm6', title: 'Velocidad y dúplex', th: 'clock', view: 'term', setup: () => puesto({ sw: { auto: false, speed: 100, duplex: 'Full' } }),
    intro: `<p>Un usuario se queja: «la red va lentísima y se corta». Su cable está bien. Alguien configuró el puerto del switch a mano.</p><p>Vas a usar el terminal de Linux para mirar el enlace con <code>ethtool</code>, la herramienta que enseña velocidad, dúplex y si hay señal.</p>`,
    points: [['clock', 'ethtool eth0: velocidad, dúplex, enlace.'], ['warn', 'Un lado fijo y otro automático: half dúplex.'], ['check', 'Regla: automático en los dos lados.']],
    steps: [
      { t: 'Abre la vista <b>Terminal</b> y ejecuta <code>ip link show eth0</code>. ¿Está UP?', ok: () => mev.has('ip-link'), where: 'term', focus: '[data-stage="term"],[data-cmd="ip link show eth0"]' },
      { t: 'Ejecuta <code>ethtool eth0</code>. Fíjate en <b>Speed</b> y en <b>Duplex</b>.', ok: () => mev.has('ethtool-mismatch'), where: 'term', focus: '[data-cmd="ethtool eth0"]' },
      { t: 'Haz un <code>ping -c 4 192.168.10.1</code>. Mira el porcentaje de paquetes perdidos.', ok: () => mev.has('cmd-ping'), where: 'term', focus: '[data-cmd^="ping"]' },
      { t: 'En la <b>Ficha</b>, pon el puerto 5 del switch en <b>Automático</b>.', ok: () => MS.S.sw.auto, where: 'term', focus: '#swcfg,[data-side="ficha"]' },
      { t: 'Vuelve a ejecutar <code>ethtool eth0</code>: ahora debería decir <b>1000Mb/s</b> y <b>Full</b>.', ok: () => mev.has('ethtool-1000'), where: 'term', focus: '[data-cmd="ethtool eth0"]' },
    ],
    quiz: [
      { q: 'El switch está fijo a 100 Mbps full y el PC en automático. ¿Qué dúplex pone el PC?', opts: ['Full', 'Half', 'Ninguno, no hay enlace'], a: 1, why: 'El lado automático no recibe la negociación: adivina la velocidad, pero el dúplex lo pone en half por norma. Dúplex distinto.' },
      { q: '¿Qué orden de Linux enseña la velocidad y el dúplex de la tarjeta?', opts: ['ip route', 'ethtool eth0', 'nslookup eth0'], a: 1, why: 'ethtool habla directamente con el driver de la tarjeta. ip link dice si hay señal, pero no la velocidad.' },
    ],
    outro: 'Ya sabes elegir el medio, hacer un cable y revisar un enlace. Ponlo a prueba en los retos.',
  },
];


export const CHALLENGES: Challenge[] = [
  {
    id: 'mc1', lvl: 'BÁSICO', title: 'Cablea el campus', th: 'star', setup: () => campus(),
    brief: `<p>Hay que conectar el campus entero y ningún enlace tiene medio todavía. Cada enlace tiene su distancia, su entorno y la velocidad que necesita.</p><p>Elige para cada uno un medio que <b>cumpla</b>: punto verde en el mapa.</p>`,
    hints: ['Entre edificios y a más de 100 m: fibra. A 3 km, solo la monomodo llega.', 'La cámara del taller está en una nave con motores y se alimenta por el cable.', 'Los portátiles no tienen puerto de cable.'],
    checks: [
      ['El PC del aula cumple', () => ok('L1')],
      ['El enlace entre edificios cumple (10 Gbps a 180 m, al aire libre)', () => ok('L2')],
      ['La cámara del taller cumple (ruido y PoE)', () => ok('L3')],
      ['Los portátiles cumplen', () => ok('L4')],
      ['La sede remota cumple (3,2 km)', () => ok('L5')],
    ],
  },
  {
    id: 'mc2', lvl: 'INTERMEDIO', title: 'Con lo justo', th: 'save', setup: () => campus(),
    brief: `<p>Mismo campus, pero el presupuesto es ajustado. Cada medio tiene un coste relativo (los símbolos € de la ficha).</p><p>Haz que <b>todo cumpla</b> gastando <b>12 € o menos</b> en total.</p>`,
    hints: ['Si un enlace cumple con un medio más barato, no pongas el caro.', 'Para el PC del aula, el Cat5e da 1 Gbps hasta 100 m.', 'Entre los edificios, la multimodo llega y es más barata que la monomodo.'],
    checks: [
      ['Todos los enlaces cumplen', () => allOk()],
      ['El coste total es de 12 € o menos', () => allOk() && cost() <= 12],
    ],
  },
  {
    id: 'mc3', lvl: 'INTERMEDIO', title: 'El latiguillo del rack', th: 'port', view: 'taller', setup: () => taller([...T568A], [...T568B]),
    brief: `<p>Un compañero dejó un cable a medio hacer: un extremo con una norma y el otro con otra. En el rack todo es <b>T568B</b>.</p><p>Rehaz el extremo que esté mal y pruébalo con el tester.</p>`,
    hints: ['Mira en la ficha las dos normas y compáralas con cada extremo.', 'El extremo 1 está en T568A: corta el conector, pélalo de nuevo y ordénalo en T568B (los pares naranja y verde cambian de sitio).'],
    checks: [
      ['Extremo 1 en T568B', () => MS.S.a.every((w, i) => w === T568B[i])],
      ['Extremo 2 en T568B', () => MS.S.b.every((w, i) => w === T568B[i])],
      ['Probado con el tester: cable directo', () => mev.has('tested-directo') && cableTest().kind === 'directo'],
    ],
  },
  {
    id: 'mc4', lvl: 'AVANZADO', title: 'La red va lenta', th: 'spy', view: 'term',
    setup: () => puesto({ crimp: true, a: T568B.map((w, i) => ([3, 4, 6, 7].includes(i) ? null : w)) as any, b: T568B.map((w, i) => ([3, 4, 6, 7].includes(i) ? null : w)) as any, nic: { auto: false, speed: 100, duplex: 'Half' }, sw: { auto: true, speed: 1000, duplex: 'Full' } }),
    brief: `<p>pc-taller va lento. Lo conectaron con un cable hecho en el taller y alguien tocó la configuración de la tarjeta.</p><p>Diagnostícalo con el terminal y déjalo a <b>1 Gbps full dúplex</b>. Hay <b>dos</b> problemas.</p>`,
    hints: ['Empieza por ethtool eth0. ¿La autonegociación está activa?', 'sudo ethtool -s eth0 autoneg on devuelve la tarjeta a automático.', 'Aun en automático no pasa de 100 Mbps: mira el cable en el taller. Gigabit necesita los cuatro pares.'],
    checks: [
      ['La tarjeta negocia sola (autoneg on)', () => MS.S.nic.auto],
      ['El cable tiene los 8 hilos bien', () => cableTest().kind === 'directo' && phaseOf(0) === 'crimpado' && phaseOf(1) === 'crimpado'],
      ['El enlace va a 1 Gbps full, sin dúplex distinto', () => { const n = nego(); return n.up && n.speed === 1000 && n.pc === 'Full' && !n.mismatch; }],
      ['Comprobado con ethtool después del arreglo', () => mev.has('ethtool-1000')],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'campus', title: 'Campus en blanco', th: 'star', desc: 'El campus sin medios. Prueba combinaciones y mira cómo cambian velocidad, errores y coste.', make: () => campus() },
  { id: 'campus-ok', title: 'Campus resuelto', th: 'learn', desc: 'Una solución válida del campus. Cambia medios y rómpela para ver por qué cada elección tiene sentido.', make: () => campus(true) },
  { id: 'nave', title: 'Nave de máquinas', th: 'warn', desc: 'Ruido eléctrico y una cámara PoE.', make: nave },
  { id: 'taller', title: 'Taller de cables', th: 'port', view: 'taller', desc: 'Un cable entero para pelar, ordenar y crimpar en T568B, T568A, cruzado o consola.', make: () => taller() },
  { id: 'puesto', title: 'Puesto con terminal', th: 'clock', view: 'term', desc: 'pc-taller con su terminal. Cambia el puerto del switch y la tarjeta con ethtool -s.', make: () => puesto() },
];
