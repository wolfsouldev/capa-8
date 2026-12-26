// Módulo 28: seguridad en capa 2. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, stopped } from '../../labs/sec/store.svelte';
import { AIDS, health, hostOf, judge, MAC, OLDMAC, PIDS, WORK, type AId, type By, type HId, type PId, type Port } from '../../engine/sec';
import { FULL, net, PS, SAFE, type Opt } from '../../labs/sec/scene';

const S = (o: Opt = {}) => () => net(o);
const N = () => G.S;
const P = (p: PId) => N().ports[p];
const every = (f: (p: Port) => boolean, ids: PId[] = PIDS) => ids.every((p) => f(P(p)));
const has = (e: string) => () => gev.has(e);
const works = (...h: HId[]) => h.every((x) => health(N(), x).ok);
/** el intruso sigue en su toma, y aun así no le sale */
const stops = (a: AId, ...by: By[]) => { if (a !== 'toma' && hostOf(N(), 'x').at !== 'p4') return false; const j = judge(N(), a, false); return !j.ok && (!by.length || by.includes(j.by)); };
const bound = (...h: HId[]) => h.every((x) => N().bind.some((b) => b.mac === MAC[x]));
const snoop = (...v: number[]) => N().snoop.on && v.every((x) => N().snoop.vlans.includes(x));
const noTrust = () => every((p) => !p.td && !p.ta);
const usable = () => P('p4').on && P('p4').vlan === 10;
const SND = '#sefrom,#seto,#sego';
const ASK = '#sefrom,#seask';
const HIT = '#seatk,#sehit';
const IN = 'input[aria-label="Orden"]';
const PT = (p: PId, x: string) => `[data-port="${p}"],${x}`;
const ACC = { mode: 'access' as const };

export const LESSONS: Lesson[] = [
  {
    id: 'l1', title: 'La toma de la pared', th: 'socket', view: 'lab', setup: S(),
    intro: `<p>Los cortafuegos miran lo que viene de fuera. Pero quien se enchufa en una toma del pasillo <b>ya está dentro</b>, y el switch se fía de él.</p><p>Aquí tienes el switch de un aula, y un intruso con un portátil. Le vas a dejar probar, y luego lo vas a parar. Empieza por lo más tonto: una toma que no usa nadie.</p>`,
    points: [['spy', 'Ya está dentro.'], ['switch', 'El switch se fía.'], ['lock', 'Lo que no se usa, apagado.']],
    steps: [
      { t: 'Haz que el intruso intente <b>Usar una toma vacía</b>.', ok: has('atk-toma-ok'), where: 'lab', focus: HIT },
      { t: 'Ahora, <b>Leer lo que cuenta el switch</b>. Mira todo lo que averigua.', ok: has('atk-cdp-ok'), where: 'lab', focus: HIT },
      { t: 'En <b>Switch</b>, abre <code>Gi1/0/6</code>: ponlo en la VLAN <code>999</code> y apágalo.', ok: () => !P('p6').on && P('p6').vlan === 999, where: 'sw', focus: PT('p6', '[data-on],[data-vlan]') },
      { t: 'En <code>Gi1/0/4</code>, quita <b>Manda CDP</b>.', ok: () => !P('p4').cdp || !N().cdp, where: 'sw', focus: PT('p4', '[data-cdp]') },
      { t: 'Que lo intente otra vez con la toma vacía.', ok: has('atk-toma-shut'), where: 'lab', focus: HIT },
    ],
    quiz: [
      { q: '¿Por qué no para esto el cortafuegos de la entrada?', opts: ['Porque está mal puesto', 'Porque el intruso no entra por ahí: ya está enchufado dentro'], a: 1, why: 'Dentro de una VLAN, los equipos se hablan sin pasar por ningún cortafuegos.' },
      { q: 'El puerto ya está apagado. ¿Para qué cambiarlo también de VLAN?', opts: ['Por si alguien lo enciende sin pensar: que no caiga en la red de usuarios', 'Para que vaya más rápido'], a: 0, why: 'La VLAN 999 no lleva a ningún sitio. Es una segunda cerradura.' },
    ],
    outro: 'Una toma menos. Pero en las que se usan también se puede enchufar cualquiera.',
  },
  {
    id: 'l2', title: 'La tabla que se llena', th: 'mac', view: 'lab', setup: S({ all: ACC }),
    intro: `<p>El switch apunta en una tabla <b>en qué puerto está cada MAC</b>. Así manda cada trama solo a quien toca.</p><p>La tabla tiene un tamaño. Si alguien la llena de MAC inventadas, el switch ya no sabe dónde está nadie, y hace lo único que puede: <b>mandarlo todo a todos</b>.</p>`,
    points: [['mac', 'Una tabla con sitio limitado.'], ['bcast', 'Llena, reparte a todos.'], ['lock', 'Pocas MAC por puerto.']],
    steps: [
      { t: 'De <b>Ana</b> al <b>servidor</b>. No lo ve nadie más.', ok: has('send-ana-srv-ok'), where: 'lab', focus: SND },
      { t: 'El intruso intenta <b>Llenar la tabla de MAC</b>.', ok: has('atk-flood-ok'), where: 'lab', focus: HIT },
      { t: 'Repite el mensaje de Ana, y mira a quién le llega una copia.', ok: has('spy-flood'), where: 'lab', focus: SND },
      { t: 'En <code>Gi1/0/4</code>, enciende <b>port security</b> con 1 MAC como mucho.', ok: () => P('p4').ps.on && P('p4').ps.max === 1, where: 'sw', focus: PT('p4', '[data-ps-on],[data-ps-max]') },
      { t: 'Que lo intente otra vez.', ok: has('atk-flood-ps'), where: 'lab', focus: HIT },
      { t: 'En la <b>terminal</b> de SW1, mira cómo ha quedado: <code>show interfaces status</code>.', ok: has('show-status'), where: 'term', focus: IN },
    ],
    quiz: [
      { q: 'Con la tabla llena, ¿qué hace el switch con una trama para Ana?', opts: ['La tira', 'La manda por todos los puertos de la VLAN', 'Se la devuelve a quien la mandó'], a: 1, why: 'Es lo que hace siempre que no sabe dónde está alguien. Aquí no lo sabe nunca.' },
      { q: '¿Qué hace port security, de fábrica, cuando aparece una MAC de más?', opts: ['Avisa y sigue', 'Apaga el puerto (err-disabled)'], a: 1, why: 'El modo de fábrica es shutdown. Hay otros dos, y los verás ahora.' },
    ],
    outro: 'Apagar el puerto funciona, pero no siempre es lo que quieres.',
  },
  {
    id: 'l3', title: 'Cuántas MAC, y qué hacer si sobran', th: 'lock', view: 'sw', setup: S({ all: ACC }),
    intro: `<p>Un puerto no siempre lleva un solo equipo. El PC de Eva está enchufado <b>detrás del teléfono</b>: por <code>Gi1/0/5</code> entran dos MAC, y las dos son buenas.</p><p>Y cuando sobra una, puedes elegir: <b>shutdown</b> apaga el puerto, <b>restrict</b> tira lo que sobra y lo apunta, <b>protect</b> lo tira sin decir nada.</p>`,
    points: [['two', 'Teléfono y PC: dos MAC.'], ['warn', 'shutdown, restrict, protect.'], ['ptr', 'sticky: se la aprende.']],
    steps: [
      { t: 'En <code>Gi1/0/5</code>, enciende port security <b>con 1 MAC</b>. Se cae.', ok: has('down-p5'), where: 'sw', focus: PT('p5', '[data-ps-on]') },
      { t: 'Sube el máximo a <code>2</code>, y luego <b>Apagar y encender</b> el puerto.', ok: () => P('p5').ps.on && P('p5').ps.max >= 2 && !P('p5').err, where: 'sw', focus: PT('p5', '[data-ps-max],[data-raise]') },
      { t: 'En <code>Gi1/0/1</code>, enciende port security y marca <b>sticky</b>. Se aprende la MAC de Ana.', ok: () => P('p1').ps.on && P('p1').ps.sticky && P('p1').ps.macs.includes(MAC.ana), where: 'sw', focus: PT('p1', '[data-ps-on],[data-ps-sticky]') },
      { t: 'En <code>Gi1/0/4</code>, port security con <b>restrict</b>.', ok: () => P('p4').ps.on && P('p4').ps.viol === 'restrict', where: 'sw', focus: PT('p4', '[data-ps-on],[data-ps-viol]') },
      { t: 'El intruso intenta <b>Llenar la tabla de MAC</b>. No le sirve, y el puerto sigue en marcha.', ok: () => gev.has('atk-flood-ps') && !P('p4').err, where: 'lab', focus: HIT },
      { t: 'Mira el contador en la terminal: <code>show port-security</code>.', ok: has('show-ps'), where: 'term', focus: IN },
    ],
    quiz: [
      { q: 'Has quitado la causa y el puerto sigue en err-disabled. ¿Qué falta?', opts: ['Esperar un poco', 'Entrar en el puerto: shutdown y no shutdown', 'Reiniciar el switch'], a: 1, why: 'De fábrica no se recupera solo. Se puede configurar para que lo haga a los minutos.' },
      { q: 'Con <b>sticky</b>, cambian el PC de Ana por uno nuevo. ¿Qué pasa?', opts: ['Nada, aprende la nueva', 'El puerto se cae: tiene guardada la MAC vieja'], a: 1, why: 'Es la avería más típica de port security. Hay que olvidar la vieja y levantar el puerto.' },
    ],
    outro: 'Ya controlas quién se enchufa. Ahora, lo que dice cuando está dentro.',
  },
  {
    id: 'l4', title: 'Un DHCP que no es el tuyo', th: 'rogue', view: 'lab', setup: S({ all: ACC }),
    intro: `<p>Cuando un PC pide dirección, pregunta <b>a toda la VLAN</b> y se cree al primero que conteste. El intruso está al lado, y contesta antes que el servidor.</p><p>Da una dirección buena, pero dice que la <b>puerta de enlace es él</b>. <b>DHCP snooping</b> arregla esto: solo pueden contestar los puertos que tú digas.</p>`,
    points: [['rogue', 'Gana el primero.'], ['gw', 'Y dice quién es el router.'], ['filter', 'Solo contestan los de confianza.']],
    steps: [
      { t: 'El intruso intenta <b>Repartir direcciones falsas</b>.', ok: has('atk-rogue-ok'), where: 'lab', focus: HIT },
      { t: 'Que <b>Ana</b> pida dirección.', ok: has('renew-ana-x'), where: 'lab', focus: ASK },
      { t: 'De <b>Ana</b> al <b>servidor</b>. Funciona, pero mira por dónde pasa.', ok: has('spy-dhcp'), where: 'lab', focus: SND },
      { t: 'En <b>Switch</b>: primero, <code>Gi1/0/24</code> <b>de confianza para DHCP</b>. Después, enciende DHCP snooping en las VLAN <code>10,20</code>.', ok: () => P('up').td && snoop(10, 20), where: 'sw', focus: PT('up', '[data-td],[data-g-snoop],[data-g-snoopv]') },
      { t: 'Que Ana pida dirección otra vez.', ok: () => bound('ana') && works('ana'), where: 'lab', focus: ASK },
      { t: 'El intruso vuelve a <b>Repartir direcciones falsas</b>.', ok: has('atk-rogue-snoop'), where: 'lab', focus: HIT },
    ],
    quiz: [
      { q: '¿Qué puerto tiene que ser de confianza?', opts: ['El de Ana', 'El que lleva hacia el servidor de DHCP: el trunk', 'Todos'], a: 1, why: 'Por ahí llegan las ofertas buenas. Los de los usuarios, nunca.' },
      { q: 'La mayoría de las veces, ¿quién monta un DHCP falso?', opts: ['Un espía', 'Alguien que ha traído un router de casa para tener Wi-Fi'], a: 1, why: 'Pasa mucho, y sin mala intención. La defensa es la misma.' },
    ],
    outro: 'DHCP snooping hace algo más: apunta lo que ve. Esa tabla vale oro.',
  },
  {
    id: 'l5', title: 'La tabla que lo apunta todo', th: 'lease', view: 'term', setup: S({ all: ACC, snoop: [10, 20], ports: { up: { td: true } }, fresh: false }),
    intro: `<p>Cada vez que el servidor da una dirección, DHCP snooping anota <b>MAC, dirección, VLAN y puerto</b>. Es la lista de quién es quién.</p><p>Tiene una trampa: solo apunta a los que piden dirección <b>con él encendido</b>. Los de antes no están. Y queda un ataque por parar: pedir direcciones hasta que no quede ninguna.</p>`,
    points: [['lease', 'MAC, dirección, puerto.'], ['clock', 'Los de antes no salen.'], ['filter', 'Un límite por segundo.']],
    steps: [
      { t: 'En la terminal de SW1: <code>show ip dhcp snooping binding</code>. Está vacía.', ok: has('show-bind'), where: 'term', focus: IN },
      { t: 'Que <b>Ana</b> y <b>Luis</b> pidan dirección. Mira la tabla en <b>Tablas</b>.', ok: () => bound('ana', 'luis'), where: 'lab', focus: ASK },
      { t: 'El intruso intenta <b>Agotar las direcciones</b>.', ok: has('atk-starve-ok'), where: 'lab', focus: HIT },
      { t: 'Que <b>Eva</b> pida dirección. Ya no queda ninguna.', ok: has('renew-eva-empty'), where: 'lab', focus: ASK },
      { t: 'Marca <b>a los seis puertos</b> y pon <code>15</code> mensajes DHCP por segundo.', ok: () => every((p) => p.rate > 0), where: 'sw', focus: PT('p4', '[data-multi],[data-rate]') },
      { t: 'Que lo intente otra vez.', ok: has('atk-starve-rate'), where: 'lab', focus: HIT },
    ],
    quiz: [
      { q: 'Acabas de encender DHCP snooping. ¿Quién sale en la tabla?', opts: ['Todos los que tienen dirección', 'Nadie, hasta que pidan o renueven'], a: 1, why: 'Por eso se enciende días antes de usar la tabla para bloquear a alguien.' },
      { q: '¿Y la impresora, con la dirección puesta a mano?', opts: ['Sale en cuanto imprime', 'No sale nunca: no usa DHCP'], a: 1, why: 'Lo que va a mano hay que apuntarlo a mano. Volverá a salir en las dos lecciones que vienen.' },
    ],
    outro: 'Con esa tabla ya se puede pillar a quien miente. Primero, mira una mentira.',
  },
  {
    id: 'l6', title: 'El router que no era', th: 'spy', view: 'term', setup: S({ all: ACC, term: 'ana' }),
    intro: `<p>Antes de hablar con el router, Ana pregunta por ARP: «¿quién tiene la 10.34.10.1?». <b>Cualquiera puede contestar</b>, y ARP no comprueba nada.</p><p>El intruso contesta que es él. Le dice lo mismo al router, pero de Ana. Desde ese momento está <b>en medio</b>, y todo sigue funcionando. Por eso cuesta tanto verlo.</p>`,
    points: [['mac', 'ARP se lo cree todo.'], ['twin', 'Engaña a los dos.'], ['spy', 'Y nadie nota nada.']],
    steps: [
      { t: 'En el <b>PC de Ana</b>, escribe <code>ip neigh</code> y quédate con la MAC del router.', ok: has('neigh-ana'), where: 'term', focus: IN },
      { t: 'El intruso intenta <b>Hacerse pasar por el router</b>.', ok: has('atk-arp-ok'), where: 'lab', focus: HIT },
      { t: 'Otra vez <code>ip neigh</code> en el PC de Ana. Hay <b>dos direcciones con la misma MAC</b>.', ok: has('neigh-bad'), where: 'term', focus: IN },
      { t: 'Ahora <code>traceroute 10.34.30.10</code>: un salto de más.', ok: has('trace-spy'), where: 'term', focus: IN },
      { t: 'Compara con el <b>PC de Luis</b>: <code>ip neigh</code>. A él no le han engañado.', ok: has('neigh-luis'), where: 'term', focus: `[data-term-pick],${IN}` },
    ],
    quiz: [
      { q: '¿Cuál es la pista más clara?', opts: ['Que Internet va lento', 'Que el router y otro equipo tienen la misma MAC'], a: 1, why: 'Una MAC, una tarjeta. Si el router comparte la suya con un PC, hay alguien en medio.' },
      { q: 'Ana entra en una web con https mientras el intruso está en medio. ¿Qué ve él?', opts: ['Todo, también la contraseña', 'Con qué servidor habla, pero no lo que se dicen'], a: 1, why: 'El cifrado protege lo que va dentro. Si el navegador avisa del certificado, no sigas.' },
    ],
    outro: 'Tu tabla de DHCP snooping sabe que la 10.34.10.1 no es de ese puerto. Vamos a usarla.',
  },
  {
    id: 'l7', title: 'Que el switch lea los ARP', th: 'filter', view: 'sw', setup: S({ all: ACC, snoop: [10, 20], ports: { up: { td: true } }, act: ['arp'] }),
    intro: `<p><b>ARP inspection</b> (DAI) mira cada ARP que entra por un puerto y lo compara con la tabla de DHCP snooping. Si la pareja de dirección y MAC no consta, lo tira.</p><p>Es muy eficaz, y por eso rompe cosas: el router y la impresora <b>tampoco constan</b>. Lo vas a romper y arreglar, que es como se aprende.</p>`,
    points: [['lease', 'Compara con la tabla.'], ['gw', 'El router no sale en ella.'], ['ptr', 'Ni lo puesto a mano.']],
    steps: [
      { t: 'Pon ARP inspection en la VLAN <code>10</code>.', ok: () => N().dai.includes(10), where: 'sw', focus: '[data-g-dai]' },
      { t: 'De <b>Ana</b> al <b>router</b>. Ya no hay intruso, y tampoco red.', ok: has('send-ana-gw-daiup'), where: 'lab', focus: SND },
      { t: 'En <code>Gi1/0/24</code>, marca <b>de confianza para ARP</b>.', ok: () => P('up').ta, where: 'sw', focus: PT('up', '[data-ta]') },
      { t: 'De la <b>impresora</b> al <b>router</b>. Sigue fuera.', ok: has('send-imp-gw-dai'), where: 'lab', focus: SND },
      { t: 'Marca <b>Impresora apuntada para ARP</b>, y mira la lista que se escribe.', ok: () => N().filter && N().acl.length > 0 && works('ana', 'luis', 'imp'), where: 'sw', focus: '[data-g-acl]' },
      { t: 'El intruso intenta <b>Hacerse pasar por el router</b>.', ok: has('atk-arp-dai'), where: 'lab', focus: HIT },
    ],
    quiz: [
      { q: 'La impresora no va desde que pusiste DAI. Un compañero dice: «pon su puerto de confianza y ya». ¿Qué le dices?', opts: ['Que sí, es lo mismo', 'Que no: quien se enchufe ahí podrá mentir. Mejor apuntarla en la lista'], a: 1, why: 'De confianza quiere decir «no mires». Solo para el trunk.' },
      { q: '¿Qué necesita DAI para funcionar?', opts: ['Port security', 'DHCP snooping, con la tabla ya llena'], a: 1, why: 'Sin esa tabla no tiene con qué comparar, y lo tira todo.' },
    ],
    outro: 'Los ARP ya no mienten. Los paquetes, todavía pueden.',
  },
  {
    id: 'l8', title: 'Firmar con la dirección de otro', th: 'twin', view: 'lab', setup: S({ all: ACC, snoop: [10, 20], dai: [10], acl: true, ports: { up: { td: true, ta: true } } }),
    intro: `<p>DAI solo lee los ARP. Un paquete normal puede salir con <b>cualquier dirección de origen</b>, y el switch no dice nada. No espera respuesta, pero ensucia los registros de otro o se salta una regla.</p><p><b>IP source guard</b> usa la misma tabla para esto: por un puerto solo sale la dirección que se le dio.</p>`,
    points: [['twin', 'La dirección se inventa.'], ['syslog', 'La culpa, a otro.'], ['filter', 'Un puerto, su dirección.']],
    steps: [
      { t: 'El intruso intenta <b>Usar la dirección de Luis</b>.', ok: has('atk-ip-ok'), where: 'lab', focus: HIT },
      { t: 'Marca <b>a los seis puertos</b> y enciende <b>IP source guard</b>.', ok: () => every((p) => p.sg), where: 'sw', focus: PT('p4', '[data-multi],[data-sg]') },
      { t: 'De la <b>impresora</b> al <b>router</b>. Otra vez ella.', ok: has('send-imp-gw-ipsg'), where: 'lab', focus: SND },
      { t: 'Marca <b>Impresora apuntada para IP source guard</b>.', ok: () => N().src.length > 0 && works('imp'), where: 'sw', focus: '[data-g-src]' },
      { t: 'El intruso lo intenta otra vez.', ok: has('atk-ip-ipsg'), where: 'lab', focus: HIT },
    ],
    quiz: [
      { q: '¿Qué mira cada uno?', opts: ['DAI los ARP; IP source guard, la dirección de cada paquete', 'Los dos lo mismo'], a: 0, why: 'Se ponen juntos, y los dos beben de la tabla de DHCP snooping.' },
      { q: 'Enciendes IP source guard y un PC que iba bien se queda sin red. ¿Qué miras?', opts: ['El cable', 'Si sale en la tabla de DHCP snooping'], a: 1, why: 'Si cogió la dirección antes de encender snooping, no está. Que la pida otra vez.' },
    ],
    outro: 'La VLAN de usuarios está controlada. ¿Y si se sale de ella?',
  },
  {
    id: 'l9', title: 'El puerto que quería ser trunk', th: 'trunk', view: 'term', setup: S(),
    intro: `<p>Muchos switches Cisco traen los puertos en <b>automático</b>: si lo que hay enchufado pide un trunk, se lo dan. Está pensado para conectar switches sin pensar.</p><p>Pero también puede pedirlo un portátil. Y por un trunk pasan <b>todas las VLAN</b>: usuarios, voz, servidores y gestión.</p>`,
    points: [['trunk', 'Lo pide, y se lo dan.'], ['vlan', 'Todas las VLAN, de golpe.'], ['lock', 'Modo access, y se acabó.']],
    steps: [
      { t: 'En SW1, mira el modo: <code>show interfaces g1/0/4 switchport</code>.', ok: has('show-swp'), where: 'term', focus: IN },
      { t: 'El intruso intenta <b>Convertir su puerto en trunk</b>.', ok: has('atk-dtp-ok'), where: 'lab', focus: HIT },
      { t: 'Pon los seis puertos en <b>access</b>. Por la terminal: <code>interface range g1/0/1-6</code> y <code>switchport mode access</code>.', ok: () => every((p) => p.mode === 'access'), where: 'term', focus: IN },
      { t: 'Y que ni siquiera lo hablen: <code>switchport nonegotiate</code>.', ok: () => every((p) => !p.neg), where: 'term', focus: IN },
      { t: 'El intruso lo intenta otra vez.', ok: has('atk-dtp-access'), where: 'lab', focus: HIT },
    ],
    quiz: [
      { q: 'Un puerto pone «dynamic auto» y ahora funciona como access. ¿Está bien?', opts: ['Sí, si funciona', 'No: es access solo mientras nadie pida otra cosa'], a: 1, why: 'El modo se escribe siempre a mano, en todos los puertos.' },
      { q: '¿Qué deja fuera «switchport mode access»?', opts: ['El tráfico etiquetado de otras VLAN, y la negociación del trunk', 'Los teléfonos'], a: 0, why: 'La VLAN de voz es un caso aparte, y sigue funcionando.' },
    ],
    outro: 'Hay otra forma de saltar, y no necesita un trunk.',
  },
  {
    id: 'l10', title: 'Una etiqueta dentro de otra', th: 'vlan', view: 'lab', setup: S({ all: ACC, native: 10 }),
    intro: `<p>La VLAN <b>nativa</b> cruza el trunk <b>sin etiqueta</b>. Si es la misma que la de los usuarios, hay un truco: mandar una trama con <b>dos etiquetas</b>.</p><p>SW1 quita la de fuera, porque es la nativa. SW2 lee la de dentro, y la entrega en esa VLAN. No hay respuesta, pero el paquete ha llegado donde no debía.</p>`,
    points: [['twin', 'Dos etiquetas.'], ['trunk', 'SW1 quita una.'], ['hump', 'SW2 lee la otra.']],
    steps: [
      { t: 'El intruso intenta <b>Doble etiqueta</b>. Sigue la trama hasta el servidor.', ok: has('atk-dtag-ok'), where: 'lab', focus: HIT },
      { t: 'En <code>Gi1/0/24</code>, cambia la VLAN nativa a <code>998</code>, que no usa nadie.', ok: () => N().native !== 1 && every((p) => p.vlan !== N().native), where: 'sw', focus: PT('up', '[data-native]') },
      { t: 'El intruso lo intenta otra vez.', ok: has('atk-dtag-native'), where: 'lab', focus: HIT },
      { t: 'Deja en el trunk solo las VLAN que hacen falta: <code>10,20,30,99</code>.', ok: () => !N().allowed.includes(1) && [10, 20, 30].every((v) => N().allowed.includes(v)), where: 'sw', focus: PT('up', '[data-allowed]') },
      { t: 'Compruébalo en la terminal: <code>show interfaces trunk</code>.', ok: has('show-trunk'), where: 'term', focus: IN },
    ],
    quiz: [
      { q: '¿Cuándo funciona la doble etiqueta?', opts: ['Siempre', 'Solo si la VLAN del intruso es la nativa del trunk'], a: 1, why: 'Por eso la nativa tiene que ser una que no use ningún puerto.' },
      { q: 'Pones los puertos vacíos en la 999, y la nativa también en la 999. ¿Bien?', opts: ['Sí, no la usa nadie', 'No: quien se enchufe en uno de esos puertos está en la nativa'], a: 1, why: 'Dos números distintos: uno para aparcar y otro para la nativa.' },
    ],
    outro: 'Ya no salta. Queda lo mejor: que ni entre.',
  },
  {
    id: 'l11', title: 'Pedir el carné en la puerta', th: 'cert', view: 'sw', setup: S({ all: ACC }),
    intro: `<p>Con <b>802.1X</b>, el puerto está cerrado hasta que alguien pone <b>su usuario</b>. El switch pregunta a un servidor RADIUS, igual que el Wi-Fi de empresa.</p><p>Lo que no sabe escribir un usuario, como una impresora, entra por <b>MAB</b>: con su MAC en una lista. Y ojo, que hay algo que pasa incluso con la puerta cerrada.</p>`,
    points: [['cert', 'Usuario, y luego red.'], ['ptr', 'MAB para impresoras.'], ['bpdu', 'Los BPDU pasan igual.']],
    steps: [
      { t: 'Marca <b>a los seis puertos</b> y enciende <b>802.1X</b>.', ok: () => every((p) => p.dx), where: 'sw', focus: PT('p4', '[data-multi],[data-dx]') },
      { t: 'El intruso intenta <b>Hacerse pasar por el router</b>.', ok: has('atk-arp-dot1x'), where: 'lab', focus: HIT },
      { t: 'De la <b>impresora</b> al <b>router</b>. La has dejado fuera.', ok: has('send-imp-gw-dot1x'), where: 'lab', focus: SND },
      { t: 'Pon <b>MAB</b> en <code>Gi1/0/3</code> (impresora) y en <code>Gi1/0/5</code> (teléfono).', ok: () => P('p3').mab && P('p5').mab && works(...WORK), where: 'sw', focus: PT('p3', '[data-mab]') },
      { t: 'El intruso intenta <b>Hacerse el switch raíz</b>. Le sale: eso va antes de pedir el usuario.', ok: has('atk-bpdu-ok'), where: 'lab', focus: HIT },
      { t: 'Marca <b>PortFast y BPDU Guard</b> en los seis, y que lo intente de nuevo.', ok: () => every((p) => p.bg) && gev.has('atk-bpdu-bpdu'), where: 'sw', focus: PT('p4', '[data-multi],[data-bg]') },
    ],
    quiz: [
      { q: '¿Qué punto débil tiene MAB?', opts: ['Que es lento', 'Que una MAC se puede copiar: está escrita en la pegatina de la impresora'], a: 1, why: 'Por eso esos aparatos van a una VLAN aparte, con permiso para lo justo.' },
      { q: 'Con 802.1X puesto, ¿sobra lo demás?', opts: ['Sí', 'No: un usuario con cuenta también puede atacar'], a: 1, why: 'Sabes quién es, pero hay que seguir parando lo que haga. Se ponen capas.' },
    ],
    outro: 'Tienes todas las piezas. Falta escribirlas de una vez, en orden.',
  },
  {
    id: 'l12', title: 'La plantilla de tus switches', th: 'build', view: 'term', setup: S({ native: 10 }),
    intro: `<p>En un campus hay cien switches. Esto no se hace puerto a puerto: se escribe <b>una plantilla</b> y se pega en todos.</p><p>Aquí la montas entera por la terminal, y en el orden que no deja a nadie sin red. Al final paran los 11 ataques, y todos siguen trabajando.</p>`,
    points: [['build', 'Una plantilla para todos.'], ['walk', 'El orden importa.'], ['bell', 'Y todos trabajando.']],
    steps: [
      { t: '<code>interface range g1/0/1-6</code>: <code>switchport mode access</code>, <code>spanning-tree portfast</code>, <code>spanning-tree bpduguard enable</code>.', ok: () => every((p) => p.mode === 'access' && p.bg), where: 'term', focus: IN },
      { t: 'Port security en los seis, en este orden: <code>switchport port-security maximum 3</code>, <code>... violation restrict</code>, y <code>switchport port-security</code>.', ok: () => every((p) => p.ps.on && p.ps.viol === 'restrict'), where: 'term', focus: IN },
      { t: 'La toma vacía, <code>interface g1/0/6</code>: <code>shutdown</code>. Y en <code>g1/0/4</code>, <code>no cdp enable</code>.', ok: () => !P('p6').on && !P('p4').cdp, where: 'term', focus: IN },
      { t: 'El trunk, <code>interface g1/0/24</code>: <code>switchport trunk native vlan 998</code>, <code>ip dhcp snooping trust</code>, <code>ip arp inspection trust</code>.', ok: () => N().native !== 10 && P('up').td && P('up').ta, where: 'term', focus: IN },
      { t: 'Enciende <code>ip dhcp snooping</code> y <code>ip dhcp snooping vlan 10,20</code>. Luego, que <b>Ana, Luis, Eva y el teléfono</b> pidan dirección desde su ficha.', ok: () => snoop(10, 20) && bound('ana', 'luis', 'eva', 'tel'), where: 'term', focus: `${IN},[data-node="h:tel"],[data-h-ask]` },
      { t: 'Apunta la impresora: <code>arp access-list FIJAS</code>, <code>permit ip host 10.34.10.9 mac host 0021.b7aa.0009</code>, <code>exit</code>, <code>ip arp inspection filter FIJAS vlan 10</code>, y <code>ip source binding 0021.b7aa.0009 vlan 10 10.34.10.9 interface g1/0/3</code>.', ok: () => N().filter && N().acl.length > 0 && N().src.length > 0, where: 'term', focus: IN },
      { t: 'Y ahora sí: <code>ip arp inspection vlan 10</code>, e <code>ip verify source</code> en los seis. Paran los 11, y trabajan todos.', ok: () => stopped(N()) === AIDS.length && works(...WORK), where: 'term', focus: IN },
    ],
    quiz: [
      { q: '¿Qué se enciende antes?', opts: ['ARP inspection, que es lo más importante', 'La confianza en el trunk y DHCP snooping. Días después, lo que usa su tabla'], a: 1, why: 'Al revés, dejas a todo el edificio sin red.' },
      { q: '¿Dónde NO pondrías port security con una MAC?', opts: ['En el PC de un aula', 'En el puerto de un servidor con máquinas virtuales, o de un punto de acceso'], a: 1, why: 'Por ahí entran muchas MAC, y todas son buenas.' },
    ],
    outro: 'Tu switch ya no se fía de cualquiera. A por los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'La puerta de enlace rara', th: 'rogue', view: 'lab', setup: S({ all: ACC, act: ['rogue'], hosts: { ana: { gw: 'x' } } }),
    brief: 'Ana dice que la red «va, pero rara». Su puerta de enlace es la <code>10.34.10.66</code>. Haz que solo el servidor reparta direcciones, y deja a Ana bien.',
    hints: ['Hay alguien más contestando al DHCP.', 'DHCP snooping, y el trunk de confianza. En ese orden, al revés.', 'Ana tiene que pedir la dirección otra vez.'],
    checks: [
      ['El intruso no puede repartir direcciones', () => stops('rogue', 'snoop')],
      ['Ana trabaja, y nadie la lee', () => works('ana')],
      ['Los demás también', () => works('luis', 'eva', 'tel', 'imp')],
      ['Ningún puerto de usuario es de confianza', noTrust],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Nadie coge dirección', th: 'dhcp', view: 'lab', setup: S({ all: ACC, snoop: [10, 20] }),
    brief: 'Ayer encendieron DHCP snooping «porque lo decía un vídeo». Hoy <b>nadie tiene dirección</b>. No lo apagues: arréglalo.',
    hints: ['Pide dirección con Ana y mira dónde se pierde la oferta.', 'El servidor está al otro lado del trunk.', 'Después, que todos la pidan. El teléfono también: pulsa en él.'],
    checks: [
      ['Ana, Luis y Eva trabajan', () => works('ana', 'luis', 'eva')],
      ['El teléfono también', () => works('tel')],
      ['DHCP snooping sigue encendido', () => snoop(10, 20)],
      ['Ningún puerto de usuario es de confianza', noTrust],
    ],
  },
  {
    id: 'c3', lvl: 'BÁSICO', title: 'El PC nuevo no tiene red', th: 'ptr', view: 'lab', setup: S({ all: ACC, ports: { p1: { ps: { ...PS, sticky: true, macs: [OLDMAC] } } } }),
    brief: 'A <b>Ana</b> le han cambiado el PC, y no tiene red. El cable está bien. El puerto tiene que seguir igual de protegido, pero con el PC nuevo.',
    hints: ['Mira el puerto en Switch, o el registro en Tablas.', 'El switch recuerda la MAC del PC viejo.', 'Olvidar la vieja no levanta el puerto: hay que apagarlo y encenderlo.'],
    checks: [
      ['Ana trabaja', () => works('ana')],
      ['Port security encendido, con una sola MAC', () => P('p1').ps.on && P('p1').ps.max === 1],
      ['Con sticky, y solo la MAC nueva', () => P('p1').ps.sticky && P('p1').ps.macs.join() === MAC.ana],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'La impresora ha desaparecido', th: 'warn', view: 'lab', setup: S({ all: { ...ACC, sg: true }, snoop: [10, 20], dai: [10, 20], ports: { up: { td: true, ta: true } } }),
    brief: 'Desde que «aseguraron el switch», la <b>impresora</b> no contesta. Los demás van bien. Hazla volver sin quitar ninguna defensa, tampoco en su puerto.',
    hints: ['Tiene la dirección puesta a mano. ¿Dónde lo sabe el switch?', 'Son dos defensas distintas, y cada una tiene su lista.', 'Ponerla de confianza sería hacer trampa.'],
    checks: [
      ['La impresora trabaja', () => works('imp')],
      ['Su puerto sigue vigilado', () => P('p3').sg && !P('p3').ta && !P('p3').td],
      ['ARP inspection para al intruso', () => stops('arp', 'dai')],
      ['IP source guard también', () => stops('ip', 'ipsg')],
      ['Los demás siguen bien', () => works('ana', 'luis', 'eva', 'tel')],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Alguien está escuchando', th: 'spy', view: 'lab', setup: S({ all: ACC, act: ['flood', 'arp'] }),
    brief: 'El intruso tiene <b>dos cosas en marcha</b> a la vez. Páralas, y que no pueda copiar la MAC de Ana. No vale apagar su toma: mañana se sienta ahí un estudiante.',
    hints: ['Una defensa cuenta MAC. La otra lee ARP.', 'La que lee ARP necesita una tabla antes, y la tabla se llena pidiendo direcciones.', 'Cuidado con el puerto que lleva teléfono y PC.', 'Y con la impresora.'],
    checks: [
      ['No puede llenar la tabla', () => stops('flood', 'ps')],
      ['No puede copiar la MAC de Ana', () => stops('mac', 'ps')],
      ['No puede hacerse pasar por el router', () => stops('arp', 'dai')],
      ['La toma Gi1/0/4 sigue sirviendo', usable],
      ['Trabajan todos', () => works(...WORK)],
      ['Ningún puerto de usuario es de confianza', noTrust],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Los servidores no son para ti', th: 'hump', view: 'lab', setup: S({ native: 10, allowed: [1, 10, 20, 30, 99], ports: { p2: { mode: 'trunk' }, p6: { vlan: 999, on: true } }, act: ['dtp'] }),
    brief: 'Desde una toma de usuario se llega a la VLAN de servidores, de dos maneras. Ciérralas en <b>los seis puertos</b>. La red tiene que seguir funcionando, y nadie en la VLAN de otro.',
    hints: ['Un puerto en automático es un trunk esperando.', 'Alguien dejó un puerto de usuario como trunk.', 'La nativa no puede ser la de ningún puerto. Tampoco la de aparcar.'],
    checks: [
      ['Ningún puerto de usuario puede ser un trunk', () => every((p) => p.mode === 'access') && stops('dtp')],
      ['La doble etiqueta no llega', () => stops('dtag')],
      ['La nativa no la usa ningún puerto', () => every((p) => p.vlan !== N().native) && N().native !== 1],
      ['Los servidores siguen en el trunk', () => N().allowed.includes(30)],
      ['Trabajan todos', () => works(...WORK)],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'La auditoría', th: 'guard', view: 'atk', setup: S({ native: 10 }),
    brief: 'Mañana viene alguien a revisar el switch, y va a probar <b>los 11 ataques</b> desde Gi1/0/4. Tienen que fallar todos, y los cinco del aula tienen que seguir trabajando. La toma del intruso no se apaga ni se cambia de VLAN.',
    hints: ['En Ataques ves en vivo cuáles pasan y quién se ha quedado sin red.', 'Marca «a los seis puertos», y luego arregla el del teléfono.', 'DHCP snooping, pedir direcciones, y después ARP inspection e IP source guard.', 'La impresora va apuntada en dos sitios.'],
    checks: [
      ['Fallan los 11 ataques', () => hostOf(N(), 'x').at === 'p4' && stopped(N()) === AIDS.length],
      ['Trabajan los cinco', () => works(...WORK)],
      ['La toma Gi1/0/4 sigue sirviendo', usable],
      ['Ningún puerto de usuario es de confianza', noTrust],
      ['Nadie está en err-disabled', () => every((p) => !p.err)],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'caja', title: 'Recién sacado de la caja', th: 'broken', view: 'lab', desc: 'Sin ninguna defensa. Pasan los 11 ataques.', make: S({ native: 10 }) },
  { id: 'lleno', title: 'Con la plantilla puesta', th: 'guard', view: 'lab', desc: 'Todas las defensas, y todos trabajando. Quita una y mira qué se cuela.', make: S(FULL) },
  { id: 'ps', title: 'Solo port security', th: 'lock', view: 'atk', desc: 'Cuenta las MAC de cada puerto. Mira todo lo que no para.', make: S({ all: { mode: 'access', ps: PS }, ports: { p5: { ps: { max: 3 } } } }) },
  { id: 'medio', title: 'El intruso, en medio', th: 'spy', view: 'lab', desc: 'Está leyendo a Ana, y ella no lo nota. Búscalo en Tablas y en su terminal.', make: S({ all: ACC, act: ['arp'], term: 'ana' }) },
  { id: 'prisa', title: 'Asegurado con prisas', th: 'warn', view: 'lab', desc: 'Lo encendieron todo de golpe y en mal orden. No trabaja nadie.', make: S({ all: { ...SAFE, ps: { on: true, max: 1, viol: 'shutdown' } }, snoop: [10, 20], dai: [10, 20] }) },
  { id: 'carne', title: 'Con usuario y contraseña', th: 'cert', view: 'lab', desc: '802.1X en todos los puertos, y MAB para la impresora y el teléfono.', make: S({ all: { mode: 'access', dx: true }, ports: { p3: { mab: true }, p5: { mab: true } } }) },
];
