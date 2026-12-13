// Módulo 4 · Ethernet, MAC y switch — lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { NL, nev, scene, D, knows, tableSize, everDelivered, lastSend, sentAny } from '../../labs/net/store.svelte';
import { send, byName, BCAST, type NetState } from '../../engine/net';

type Rec = NonNullable<ReturnType<typeof lastSend>>;
const sent = (a: string, b: string, f: (h: Rec) => boolean = () => true) => NL.hist.some((h) => h.src === a && h.to === b && f(h));

const hub3 = () => scene([['hub', 'Hub-1', 500, 330], ['pc', 'PC-A', 170, 140], ['pc', 'PC-B', 500, 100], ['pc', 'PC-C', 830, 140]], [['PC-A', 'Hub-1'], ['PC-B', 'Hub-1'], ['PC-C', 'Hub-1']]);
const sw = (kind: 'switch' | 'hub', n = 3, name = 'Switch-1') =>
  scene(
    [[kind, name, 500, 250], ['pc', 'PC-A', 170, 110], ['pc', 'PC-B', 830, 110], ['pc', 'PC-C', 170, 420], ...(n > 3 ? ([['pc', 'PC-D', 830, 420]] as const) : [])] as any,
    [['PC-A', name], ['PC-B', name], ['PC-C', name], ...(n > 3 ? ([['PC-D', name]] as [string, string][]) : [])],
  );
const cascade = () =>
  scene(
    [['switch', 'SW-1', 320, 280], ['switch', 'SW-2', 680, 280], ['pc', 'PC-A', 150, 110], ['pc', 'PC-B', 150, 450], ['pc', 'PC-C', 850, 110], ['pc', 'PC-D', 850, 450]],
    [['PC-A', 'SW-1'], ['PC-B', 'SW-1'], ['SW-1', 'SW-2'], ['PC-C', 'SW-2'], ['PC-D', 'SW-2']],
  );
function learned(s: NetState) {
  for (const [a, b] of [['PC-A', 'PC-B'], ['PC-B', 'PC-A'], ['PC-C', 'PC-A']]) send(s, byName(s, a)!.id, byName(s, b)!.mac, true);
  return s;
}

export const LESSONS: Lesson[] = [
  {
    id: 'e1', title: 'El hub: todos oyen todo', th: 'hub', setup: hub3,
    intro: `<p>Antes de los switches existían los <b>hubs</b>. Un hub es un repetidor: lo que entra por un puerto lo copia, tal cual, por <b>todos</b> los demás.</p><p>Entonces, ¿cómo sabe cada PC si una trama es para él? Porque cada trama lleva la <b>dirección MAC de destino</b>. La tarjeta de red mira esa dirección y, si no es la suya, <b>ignora</b> la trama.</p>`,
    points: [['hub', 'Hub = repetidor: copia la señal a todos los puertos.'], ['mac', 'Cada trama lleva la MAC de destino.'], ['warn', 'Todos oyen todo: es lento e inseguro.']],
    steps: [
      { t: 'Envía una trama de <b>PC-A</b> a <b>PC-B</b>.', ok: () => everDelivered('PC-A', 'PC-B'), focus: '#ssend' },
      { t: 'Fíjate en <b>PC-C</b>: también le llegó y la ignoró. Púlsalo para ver su ficha y su MAC.', ok: () => sent('PC-A', 'PC-B', (h) => h.heard.includes('PC-C')) && nev.has('insp-PC-C'), focus: '[data-dev="PC-C"]' },
      { t: 'Envía de <b>PC-C</b> a <b>PC-A</b>: ahora es <b>PC-B</b> quien la oye sin querer.', ok: () => sent('PC-C', 'PC-A', (h) => h.heard.includes('PC-B')), focus: '#ssrc' },
    ],
    quiz: [{ q: 'PC-A envía una trama a PC-B a través de un hub. ¿Quién la recibe físicamente?', opts: ['Solo PC-B', 'Todos los equipos conectados al hub', 'Nadie: el hub la descarta'], a: 1, why: 'El hub la repite por todos los puertos. Cada tarjeta decide después si la acepta o la ignora según la MAC de destino.' }],
    outro: 'El hub funciona, pero desperdicia ancho de banda y cualquiera puede escuchar lo que no es suyo. El switch lo arregla.',
  },
  {
    id: 'e2', title: 'Direcciones MAC', th: 'mac', setup: () => sw('switch', 4),
    intro: `<p>Cada tarjeta de red tiene una <b>dirección MAC</b> de 48 bits, escrita como seis pares hexadecimales: <code>AA:BB:CC:00:00:12</code>. Viene grabada de fábrica y la primera mitad identifica al fabricante.</p><p>Toda trama Ethernet empieza con dos MAC: la de <b>destino</b> y la de <b>origen</b>. Hay una MAC especial, <code>FF:FF:FF:FF:FF:FF</code>, que significa «para todos»: el <b>broadcast</b>.</p>`,
    points: [['mac', 'MAC = 48 bits, 6 pares hexadecimales.'], ['check', 'Trama: MAC destino + MAC origen + datos.'], ['bcast', '<code>FF:FF:FF:FF:FF:FF</code> = broadcast.']],
    steps: [
      { t: 'Pulsa <b>PC-A</b> y lee su MAC en la ficha.', ok: () => nev.has('insp-PC-A'), focus: '[data-dev="PC-A"]' },
      { t: 'Envía de <b>PC-A</b> a <b>PC-B</b> y mira el registro: arriba verás las dos MAC de la trama.', ok: () => sent('PC-A', 'PC-B'), focus: '#ssend' },
      { t: 'Envía un <b>broadcast</b> desde <b>PC-D</b> (Para: Todos). Su MAC de destino es FF:FF:FF:FF:FF:FF.', ok: () => sent('PC-D', '*'), focus: '#sdst' },
    ],
    quiz: [
      { q: '¿Cuántos bits tiene una dirección MAC?', opts: ['32', '48', '128'], a: 1, why: '48 bits, escritos como 6 bytes en hexadecimal. (32 son las IPv4 y 128 las IPv6.)' },
      { q: '¿Qué indica la primera mitad de la MAC (los 3 primeros bytes)?', opts: ['El fabricante de la tarjeta', 'La VLAN', 'El puerto del switch'], a: 0, why: 'Es el OUI, el identificador del fabricante asignado por el IEEE.' },
    ],
    outro: 'Ya sabes leer una trama. Ahora verás cómo el switch usa la MAC de origen para aprender.',
  },
  {
    id: 'e3', title: 'El switch aprende', th: 'learn', setup: () => sw('switch'),
    intro: `<p>El switch tiene una <b>tabla MAC</b> (también llamada tabla CAM) donde apunta en qué puerto está cada MAC. Empieza vacía y la llena él solo:</p><ol><li><b>Aprende</b>: cuando entra una trama, apunta su <b>MAC de origen</b> y el puerto por el que entró.</li><li><b>Busca</b> la MAC de destino en la tabla. Si la conoce, envía la trama <b>solo por ese puerto</b>.</li><li>Si no la conoce, la <b>inunda</b>: la envía por todos los puertos menos por el que entró.</li></ol>`,
    points: [['learn', 'Aprende de la MAC de <b>origen</b>.'], ['check', 'Reenvía según la MAC de <b>destino</b>.'], ['bcast', 'Destino desconocido → inunda.']],
    steps: [
      { t: 'Envía de <b>PC-A</b> a <b>PC-B</b>. La tabla está vacía: el switch <b>inunda</b> y PC-C también la oye.', ok: () => sent('PC-A', 'PC-B', (h) => h.flooded), focus: '#ssend' },
      { t: 'Mira la tabla MAC bajo el switch: apuntó la MAC de PC-A en el <b>puerto 1</b>.', ok: () => knows('Switch-1', 'PC-A'), focus: '[data-table="Switch-1"]' },
      { t: 'Ahora responde de <b>PC-B</b> a <b>PC-A</b>. El switch ya sabe dónde está PC-A: <b>no inunda</b>.', ok: () => sent('PC-B', 'PC-A', (h) => !h.flooded && h.got.includes('PC-A')), focus: '#ssrc' },
      { t: 'Repite de <b>PC-A</b> a <b>PC-B</b>. Esta vez PC-C ya no se entera.', ok: () => sent('PC-A', 'PC-B', (h) => !h.flooded && !h.heard.length && h.got.includes('PC-B')), focus: '#ssend' },
    ],
    quiz: [
      { q: '¿Qué MAC usa el switch para aprender?', opts: ['La de origen', 'La de destino', 'La del propio switch'], a: 0, why: 'La MAC de origen le dice quién está detrás del puerto por el que entró la trama.' },
      { q: 'Llega una trama para una MAC que no está en la tabla. ¿Qué hace el switch?', opts: ['La descarta', 'La envía por todos los puertos menos el de entrada', 'La devuelve al origen'], a: 1, why: 'Inunda (flooding): así seguro que llega, y cuando el destino responda aprenderá dónde está.' },
    ],
    outro: 'Así un switch se configura solo: aprende con cada trama que pasa.',
  },
  {
    id: 'e4', title: 'El broadcast', th: 'bcast', setup: () => sw('switch', 4),
    intro: `<p>Algunos mensajes tienen que llegar a <b>todos</b>: «¿quién tiene esta IP?» (ARP) o «¿hay algún servidor DHCP?». Para eso se usa la MAC de destino <code>FF:FF:FF:FF:FF:FF</code>.</p><p>El switch <b>siempre inunda</b> los broadcast. Todos los equipos que reciben un broadcast forman un <b>dominio de broadcast</b>: sin VLAN, es toda la red.</p>`,
    points: [['bcast', 'El broadcast llega a todos los equipos de la red.'], ['learn', 'El switch aprende igual la MAC de origen.'], ['vlan', 'Las VLAN sirven para partir el dominio de broadcast.']],
    steps: [
      { t: 'Envía un broadcast desde <b>PC-A</b> (Para: Todos).', ok: () => sent('PC-A', '*', (h) => h.got.length >= 3), focus: '#sdst' },
      { t: 'Pulsa el switch y mira su tabla: aprendió a PC-A, pero no hay ninguna entrada para FF:FF:…, porque esa dirección nunca es origen.', ok: () => knows('Switch-1', 'PC-A') && nev.has('insp-Switch-1'), focus: '[data-dev="Switch-1"]' },
      { t: 'Envía otro broadcast desde <b>PC-D</b>. Aunque el switch ya conoce a todos, un broadcast se inunda siempre.', ok: () => sent('PC-D', '*', (h) => h.got.length >= 3), focus: '#ssrc' },
    ],
    quiz: [{ q: 'El switch ya conoce las MAC de los cuatro PC. Llega un broadcast. ¿Qué hace?', opts: ['Lo envía solo al primero de la tabla', 'Lo inunda por todos los puertos menos el de entrada', 'Lo descarta porque ya conoce a todos'], a: 1, why: 'Un broadcast es para todos: se inunda siempre, conozca o no las MAC.' }],
    outro: 'Muchos broadcast cargan la red entera. En el nivel intermedio aprenderás a partirla con VLAN.',
  },
  {
    id: 'e5', title: 'La tabla envejece', th: 'clock', setup: () => learned(sw('switch')),
    intro: `<p>Los equipos se mueven, se apagan o cambian de puerto. Si el switch recordara todo para siempre, acabaría enviando tramas al sitio equivocado.</p><p>Por eso cada entrada de la tabla <b>caduca</b> si no se ve tráfico de esa MAC durante un tiempo: el <b>aging time</b>, normalmente <b>300 segundos</b>. Después, el switch vuelve a inundar hasta aprenderla otra vez.</p>`,
    points: [['clock', 'Aging time típico: 300 s.'], ['learn', 'Cada trama del equipo refresca su entrada.'], ['check', 'Si un equipo cambia de puerto, el switch lo reaprende.']],
    steps: [
      { t: 'La tabla ya tiene entradas. Envía de <b>PC-A</b> a <b>PC-B</b>: va directa, sin inundar.', ok: () => sent('PC-A', 'PC-B', (h) => !h.flooded), focus: '#ssend' },
      { t: 'Pulsa el switch y, en su ficha, pulsa <b>⏱ Pasar 5 minutos</b>.', ok: () => nev.has('aging'), focus: '[data-age],[data-dev="Switch-1"]' },
      { t: 'Envía otra vez de <b>PC-A</b> a <b>PC-B</b>: la tabla se vació y el switch vuelve a inundar.', ok: () => nev.has('aging') && lastSend('PC-A', 'PC-B')?.flooded === true, focus: '#ssend' },
    ],
    quiz: [{ q: 'Desconectas un PC del puerto 3 y lo conectas en el 7. ¿Qué pasa con la tabla?', opts: ['Se queda mal para siempre', 'En cuanto el PC envíe algo, el switch apunta el puerto 7', 'Hay que borrarla a mano'], a: 1, why: 'El switch aprende de cada trama: la nueva MAC de origen aparece en el puerto 7 y sustituye la entrada vieja.' }],
    outro: 'La tabla MAC es dinámica: se llena y se vacía sola.',
  },
  {
    id: 'e6', title: 'Dos switches en cascada', th: 'two', setup: cascade,
    intro: `<p>Cuando hay varios switches unidos, cada uno tiene su propia tabla. El puerto que une los dos switches es especial: detrás de él hay <b>muchos equipos</b>, así que en ese puerto se aprenden <b>muchas MAC</b>.</p>`,
    points: [['two', 'Cada switch tiene su tabla.'], ['learn', 'En el puerto entre switches se aprenden varias MAC.'], ['check', 'Para el switch, todo lo que está «al otro lado» está en ese puerto.']],
    steps: [
      { t: 'Envía de <b>PC-A</b> a <b>PC-D</b>.', ok: () => everDelivered('PC-A', 'PC-D'), focus: '#ssend' },
      { t: 'Mira la tabla de <b>SW-2</b>: PC-A aparece en el puerto que va hacia SW-1.', ok: () => knows('SW-2', 'PC-A'), focus: '[data-table="SW-2"]' },
      { t: 'Haz que <b>SW-2</b> aprenda también a <b>PC-B</b>: envía algo desde PC-B.', ok: () => knows('SW-2', 'PC-B'), focus: '#ssrc' },
      { t: 'Responde de <b>PC-D</b> a <b>PC-A</b>: ahora ningún switch necesita inundar.', ok: () => sent('PC-D', 'PC-A', (h) => !h.flooded && h.got.includes('PC-A')), focus: '#ssrc' },
    ],
    quiz: [{ q: 'En la tabla de SW-2, ¿en qué puerto aparecen PC-A y PC-B?', opts: ['En el mismo: el que va hacia SW-1', 'Cada uno en un puerto distinto', 'No aparecen: están en otro switch'], a: 0, why: 'Para SW-2, todo lo que está detrás de SW-1 llega por el mismo puerto.' }],
    outro: 'Así funcionan las redes con muchos switches. Ahora pon a prueba lo aprendido en los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'ec1', lvl: 'BÁSICO', title: 'Tabla completa', th: 'learn',
    brief: '<p>El switch acaba de arrancar y su tabla está vacía.</p><ul><li>Haz que la tabla tenga las <b>MAC de los cuatro PC</b>.</li><li>Usa <b>cuatro tramas o menos</b>.</li></ul>',
    hints: ['El switch aprende de la MAC de ORIGEN, no de la de destino.', 'Basta con que cada PC envíe una trama, a quien sea.'],
    setup: () => sw('switch', 4),
    checks: [['La tabla tiene las 4 MAC', () => tableSize('Switch-1') === 4], ['Has usado entre 1 y 4 tramas', () => NL.hist.length > 0 && NL.hist.length <= 4]],
  },
  {
    id: 'ec2', lvl: 'INTERMEDIO', title: 'El hub espía', th: 'spy',
    brief: '<p>En esta oficina hay un hub. El PC llamado <b>Espía</b> se entera de todo lo que PC-A le envía a PC-B.</p><ul><li>Cambia la red para que eso deje de pasar, <b>sin tocar los cables</b>.</li><li>Demuéstralo: el último envío de PC-A a PC-B debe llegar <b>sin que Espía lo oiga</b>.</li></ul>',
    hints: ['Pulsa el hub: en su ficha puedes cambiarlo por otro aparato.', 'Un switch nuevo no conoce a nadie: la primera trama la inunda. Haz que aprenda dónde está PC-B antes de la prueba.'],
    setup: () =>
      scene([['hub', 'Hub-1', 500, 300], ['pc', 'PC-A', 170, 130], ['pc', 'PC-B', 830, 130], ['pc', 'Espía', 500, 480]], [['PC-A', 'Hub-1'], ['PC-B', 'Hub-1'], ['Espía', 'Hub-1']]),
    checks: [
      ['Ya no hay ningún hub', () => !NL.S.devs.some((d) => d.kind === 'hub')],
      ['Siguen los 3 cables', () => NL.S.links.length === 3],
      ['El último envío de PC-A a PC-B llegó', () => !!lastSend('PC-A', 'PC-B')?.got.includes('PC-B')],
      ['…y Espía no lo oyó', () => { const h = lastSend('PC-A', 'PC-B'); return !!h && !h.heard.includes('Espía'); }],
    ],
  },
  {
    id: 'ec3', lvl: 'INTERMEDIO', title: 'Las dos tablas', th: 'two',
    brief: '<p>Dos switches en cascada, con dos PC cada uno. Sus tablas están vacías.</p><ul><li>Llena <b>las dos tablas</b> con las <b>cuatro MAC</b>.</li><li>Intenta hacerlo con el menor número de tramas.</li></ul>',
    hints: ['Una trama que va de un switch al otro enseña algo a los dos.', 'Si cada PC envía un broadcast, los dos switches ven pasar su MAC de origen.'],
    setup: cascade,
    checks: [['SW-1 conoce las 4 MAC', () => tableSize('SW-1') === 4], ['SW-2 conoce las 4 MAC', () => tableSize('SW-2') === 4], ['Has enviado tráfico', () => sentAny()]],
  },
];

export const PRESETS: Preset[] = [
  { id: 'switch', title: 'Switch y cuatro PC', th: 'switch', desc: 'Un switch con su tabla MAC vacía. Envía tramas y mira cómo aprende.', make: () => sw('switch', 4) },
  { id: 'hub', title: 'Hub y cuatro PC', th: 'hub', desc: 'El mismo montaje con un hub. Compara quién oye cada trama. Puedes cambiar el hub por un switch desde su ficha.', make: () => sw('hub', 4, 'Hub-1') },
  { id: 'cascada', title: 'Dos switches', th: 'two', desc: 'Dos switches en cascada. Prueba a mover un PC de un switch a otro y mira cómo cambian las tablas.', make: cascade },
];

void D;
void BCAST;
