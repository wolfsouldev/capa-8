// Módulo 25: Wi-Fi empresarial. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev } from '../../labs/wifi/store.svelte';
import { APIP, APS, clashes, cli, cover, crowd, link, nasOf, reach, ssid, walk, type CliId, type Dst } from '../../engine/wlan';
import { ANA, CAMPUS, good, GOODAPS, GUEST, IMP, LEO, mkAp, mkSsid, net, SECRET, THINGS, USERS, VIS, type Opt } from '../../labs/wifi/scene';

const S = (o: Opt = {}) => () => net(o);
const N = () => G.S;
const on = (id: CliId) => link(N(), id).code === 'ok';
const vl = (id: CliId, v: number) => { const l = link(N(), id); return l.code === 'ok' && l.vlan === v; };
const to = (id: CliId, d: Dst) => { const r = reach(N(), id, d); return r.ok && r.code === 'ok'; };
const apx = (i: number) => N().aps[i];
const free = (b: '2' | '5') => clashes(N(), b).length === 0;
const alone = (b: '2' | '5') => APS.every((a) => { const c = crowd(N(), a, b); return !c.same.length && !c.over.length; });
const calls = () => { const w = walk(N(), 'alu'); return on('alu') && w.lost + w.bad === 0; };
const K: [string, string] = ['UMCC', 'Matanzas1828'];
const PSK = (o = {}) => [mkSsid('UMCC', 'wpa2', 10, o)];
const OFF = { on: false };

export const LESSONS: Lesson[] = [
  {
    id: 's1', title: 'La señal y las paredes', th: 'wall', view: 'lab', setup: S({ ssids: PSK({ band: '5' }), on: { alu: K }, aps: [mkAp('ap1', null, [149]), mkAp('ap2', null, [157], OFF), mkAp('ap3', null, [36], OFF)] }),
    intro: `<p>Este es el edificio docente. Hay un solo <b>punto de acceso</b> (AP) encendido, en la biblioteca, y en las aulas se quejan. El mapa pinta la señal: verde, bien; rojo, mal.</p><p>La señal se mide en <b>dBm</b>, y son números negativos: −50 es muy buena, −67 es lo mínimo para una videollamada, y a −80 casi no hay nada. La distancia la baja, y una pared de <b>hormigón</b> la hunde.</p>`,
    points: [['wifi', '−67 dBm: la frontera.'], ['wall', 'El hormigón la hunde.'], ['two', 'Tienen que oírse los dos.']],
    steps: [
      { t: 'Mide la velocidad del <b>móvil</b> en la biblioteca.', ok: () => gev.has('spd-alu-bib'), where: 'lab', focus: '#wfgo' },
      { t: 'Arrástralo al <b>Aula 1</b>, al otro lado del hormigón, y mide otra vez.', ok: () => gev.has('spd-alu-a1'), where: 'lab', focus: '[data-node="alu"],#wfgo' },
      { t: 'En <b>Canales</b>, 5 GHz, sube la potencia de AP1 a <b>26 dBm</b>.', ok: () => gev.has('radio-tx') && (apx(0).r5.tx >= 23 || gev.has('spd-loud')), where: 'radio', focus: '[data-band="5"],[data-r-tx="ap1"]' },
      { t: 'Mide de nuevo. El móvil enseña más rayas y va <b>igual de mal</b>: AP1 sigue sin oírle a él.', ok: () => gev.has('spd-loud'), where: 'lab', focus: '#wfgo' },
      { t: 'Pulsa <b>AP2</b>, en el pasillo, y enciéndelo. Mide una vez más.', ok: () => gev.has('spd-alu-a1-ap2'), where: 'lab', focus: '[data-node="ap2"],[data-ap-pow],#wfgo' },
    ],
    quiz: [
      { q: '¿Qué señal es mejor?', opts: ['−80 dBm', '−55 dBm', 'Son iguales'], a: 1, why: 'Cuanto más cerca del cero, más fuerte. Cada 3 dB es el doble.' },
      { q: 'El móvil marca todas las rayas y no carga nada. ¿Qué puede pasar?', opts: ['Que el AP grita mucho y no oye al móvil', 'Que la señal es demasiado buena', 'Que falta una VLAN en el móvil'], a: 0, why: 'Las rayas cuentan lo que oye el móvil. Lo que oye el AP no sale en la pantalla.' },
    ],
    outro: 'Más AP a potencia media ganan siempre a uno solo gritando.',
  },
  {
    id: 's2', title: '2,4 o 5 GHz', th: 'split', view: 'lab', setup: S({ ssids: PSK(), on: { alu: K } }),
    intro: `<p>Cada AP tiene dos radios. La de <b>2,4 GHz</b> llega más lejos y atraviesa mejor las paredes, pero tiene poco sitio y mucho vecino. La de <b>5 GHz</b> corre mucho más y se queda antes por el camino.</p><p>Lo normal es encender las dos: los aparatos modernos se van a 5, y los antiguos, que solo saben 2,4, también entran.</p>`,
    points: [['wall', '2,4: llega más lejos.'], ['fast', '5: corre más.'], ['hosts', 'Los antiguos, solo 2,4.']],
    steps: [
      { t: 'Cambia el mapa a <b>2,4 GHz</b>: casi todo verde.', ok: () => gev.has('heat-2'), where: 'lab', focus: '[data-heat="2"]' },
      { t: 'Mide la velocidad del <b>móvil</b>. Va por 5 GHz.', ok: () => gev.has('spd-alu-5'), where: 'lab', focus: '#wfgo' },
      { t: 'En <b>Redes</b>, deja UMCC en <b>solo 2,4 GHz</b>, y mide otra vez.', ok: () => gev.has('spd-alu-2'), where: 'nets', focus: '[data-s-band="0"]' },
      { t: 'Vuelve a poner <b>2,4 y 5 GHz</b>.', ok: () => N().ssids[0]?.band === 'all', where: 'nets', focus: '[data-s-band="0"]' },
      { t: 'Pulsa la <b>impresora</b> y conéctala a UMCC con la clave <code>Matanzas1828</code>.', ok: () => gev.has('con-imp-ok'), where: 'lab', focus: '[data-node="imp"],[data-c-ssid],[data-c-key],[data-connect]' },
    ],
    quiz: [
      { q: 'Para la zona donde se hacen videollamadas, ¿qué banda buscas?', opts: ['2,4 GHz', '5 GHz'], a: 1, why: 'Más canales libres y más velocidad. A cambio, los AP van más juntos.' },
      { q: 'Una bombilla con Wi-Fi no encuentra tu red. ¿Qué compruebas?', opts: ['Que la red se anuncie en 2,4 GHz', 'Que esté en 5 GHz', 'La VLAN de la bombilla'], a: 0, why: 'Casi todo lo barato solo tiene 2,4.' },
    ],
    outro: 'En 2,4 GHz el problema no es llegar, sino que no cabe nadie. Vamos a verlo.',
  },
  {
    id: 's3', title: 'Los canales 1, 6 y 11', th: 'hump', view: 'radio', setup: S({ ssids: PSK({ band: '2' }), on: { alu: K, imp: K, prof: K }, aps: [mkAp('ap1', [4], [149]), mkAp('ap2', [6], [157]), mkAp('ap3', [8, 20, 11], [36])] }),
    intro: `<p>El aire es <b>uno para todos</b>. En un mismo canal habla uno cada vez, y los demás esperan. Eso es una cola, y se lleva bien.</p><p>Lo malo de verdad son los canales que <b>se tocan</b>, como el 4 y el 6: no se entienden, así que no esperan, y cada uno es ruido para el otro. En 2,4 GHz solo hay tres que no se tocan: <b>1, 6 y 11</b>.</p>`,
    points: [['mute', 'Mismo canal: cola.'], ['overlap', 'Canales vecinos: ruido.'], ['hump', '1, 6 y 11, y ya.']],
    steps: [
      { t: 'En el Plano, mide la velocidad de la <b>impresora</b>.', ok: () => gev.has('spd-imp'), where: 'lab', focus: '#wfrom,#wfgo' },
      { t: 'En <b>Canales</b>, mira los montes: se pisan. Pon <b>AP1</b> en el canal <b>1</b>.', ok: () => apx(0).r2.ch === 1, where: 'radio', focus: '[data-r-ch="ap1"]' },
      { t: 'El 6 ya lo usa el bar. Pon <b>AP2</b> en el <b>11</b>.', ok: () => apx(1).r2.ch === 11, where: 'radio', focus: '[data-r-ch="ap2"]' },
      { t: 'Para <b>AP3</b> busca uno que no se toque con AP2. AP1 está tan lejos que se puede <b>repetir</b> el suyo.', ok: () => free('2'), where: 'radio', focus: '[data-r-ch="ap3"],[data-crowd="ap3"]' },
      { t: 'Mide otra vez la impresora.', ok: () => gev.has('spd-clean-imp'), where: 'lab', focus: '#wfgo' },
    ],
    quiz: [
      { q: 'Tu vecino está en el 6. ¿Cuál es peor para ti?', opts: ['El 6', 'El 8', 'El 11'], a: 1, why: 'En el 6 os turnáis. En el 8 os estropeáis el uno al otro sin saberlo.' },
      { q: '¿Se puede repetir canal en un edificio?', opts: ['Nunca', 'Sí, entre AP que no se oyen'], a: 1, why: 'Es lo que hace posible cubrir un campus con tres canales.' },
    ],
    outro: 'Tres canales dan para poco. Por eso lo serio se hace en 5 GHz.',
  },
  {
    id: 's4', title: 'Más ancho no es mejor', th: 'bundle', view: 'radio', setup: S({ ssids: PSK({ band: '5' }), on: { alu: K, prof: K, inv: K }, aps: [mkAp('ap1', [1], [36, 80], { x: 235, y: 319 }), mkAp('ap2', [11], [36, 80]), mkAp('ap3', [1, 20, 11], [36, 80], { x: 1080, y: 319 })] }),
    intro: `<p>En 5 GHz se pueden <b>juntar</b> canales: 40 MHz son dos, y 80 son cuatro. Con el doble de ancho, el doble de velocidad… si estás solo. Aquí alguien ha puesto los tres AP en fila en el pasillo, todos con 80 MHz en el mismo sitio.</p><p>En el pasillo no hay paredes que los separen: se oyen, y hacen cola. Tres AP valen por uno.</p>`,
    points: [['bundle', 'Ancho: más velocidad.'], ['hump', 'Y menos canales libres.'], ['ap', 'El pasillo los junta.']],
    steps: [
      { t: 'Mide el <b>portátil</b>, en la sala de profesores. Fíjate en los turnos.', ok: () => gev.has('spd-prof'), where: 'lab', focus: '#wfrom,#wfgo' },
      { t: 'En <b>Canales</b>, mira la banda de <b>5 GHz</b>: están los tres encima, y el bar también.', ok: () => gev.has('band-5'), where: 'radio', focus: '[data-band="5"]' },
      { t: 'Reparte los canales hasta que ninguno de los tres haga cola con otro.', ok: () => free('5'), where: 'radio', focus: '[data-r-ch]' },
      { t: 'Mide otra vez el portátil.', ok: () => gev.has('spd-clean-prof'), where: 'lab', focus: '#wfgo' },
      { t: 'Ahora baja los tres a <b>40 MHz</b>: corren menos en la prueba, y dejan sitio para más AP.', ok: () => N().aps.every((a) => a.r5.w <= 40), where: 'radio', focus: '[data-r-w]' },
    ],
    quiz: [
      { q: 'Un edificio con 20 AP. ¿Qué ancho pones en 5 GHz?', opts: ['80 MHz, que es más rápido', '20 o 40 MHz, para que haya canales para todos'], a: 1, why: 'Un canal ancho compartido entre cinco rinde menos que uno estrecho para ti solo.' },
      { q: 'Un AP en un canal DFS se cambia solo de canal de vez en cuando. ¿Por qué?', opts: ['Está averiado', 'Ha creído oír un radar, y tiene que apartarse', 'Por la carga'], a: 1, why: 'Del 52 al 144 tienen preferencia los radares. Es obligatorio cederles el sitio.' },
    ],
    outro: 'Y un AP dentro de cada sala rinde más que una fila en el pasillo: las paredes, por una vez, ayudan.',
  },
  {
    id: 's5', title: 'Una red abierta se lee', th: 'spy', view: 'lab', setup: S({ ssids: [mkSsid('UMCC', 'open', 10)], on: { inv: ['UMCC'] } }),
    intro: `<p>En un cable hay que pinchar. En el aire, no: lo que dice tu tableta le llega a <b>todo el que esté cerca</b>. Si la red es abierta, lo leen.</p><p>Con <b>WPA2</b> va cifrado, pero con una clave que sabe todo el mundo. Quien la sepa y te vea entrar puede leerte. <b>WPA3</b> arregla eso: cada conexión tiene un secreto propio, aunque la clave sea la misma.</p>`,
    points: [['spy', 'Abierta: todo a la vista.'], ['lock', 'WPA2: clave compartida.'], ['guard', 'WPA3: uno por conexión.']],
    steps: [
      { t: 'Abre desde la <b>tableta</b> la web de <b>example.com</b>.', ok: () => gev.has('ok-inv-web-http'), where: 'lab', focus: '#wfrom,#wfwhat,#wfdest,#wfgo' },
      { t: 'En <b>Aire</b>, abre los datos de la tableta: la contraseña está ahí.', ok: () => gev.has('air-open-1'), where: 'air', focus: '[data-fr="open"]' },
      { t: 'En <b>Redes</b>, ponle <b>WPA2 con clave</b>, y una clave de 8 letras o más.', ok: () => gev.has('ssid-sec-wpa2') && (N().ssids[0]?.key.length ?? 0) >= 8, where: 'nets', focus: '[data-s-sec="0"],[data-s-key="0"]' },
      { t: 'Pulsa la tableta, ponle esa clave y conéctala.', ok: () => gev.has('con-inv-ok'), where: 'lab', focus: '[data-node="inv"],[data-c-key],[data-connect]' },
      { t: 'En <b>Aire</b>, abre la trama nueva de la tableta: cifrada.', ok: () => gev.has('air-wpa2-0'), where: 'air', focus: '[data-fr="wpa2"]' },
      { t: 'Pero la clave está pegada en la pared. Escríbesela al <b>intruso</b> y abre otra vez la trama.', ok: () => gev.has('air-wpa2-1'), where: 'air', focus: '[data-spykey],[data-fr="wpa2"]' },
      { t: 'Cambia la red a <b>WPA3</b>, abre otra vez la web y mira la trama. Ahora no puede.', ok: () => gev.has('air-wpa3-0'), where: 'nets', focus: '[data-s-sec="0"],[data-fr="wpa3"]' },
    ],
    quiz: [
      { q: 'La cafetería tiene WPA2 y la clave escrita en la carta. ¿Vas seguro?', opts: ['Sí, tiene candado', 'No del todo: otro cliente que te vea entrar puede leer lo que no vaya por https'], a: 1, why: 'El candado protege de quien no sabe la clave. Allí la saben todos.' },
      { q: '¿Se puede esconder el nombre de la red para que no la encuentren?', opts: ['Sí, es una buena protección', 'No sirve: sale en cuanto alguien se conecta'], a: 1, why: 'Los avisos y las peticiones de entrar van siempre a la vista.' },
    ],
    outro: 'Una clave para todos es cómoda, y un problema: no sabes quién la tiene.',
  },
  {
    id: 's6', title: 'Una red Wi-Fi, una VLAN', th: 'trunk', view: 'nets', setup: S({ ssids: [CAMPUS()], on: { prof: ANA, alu: LEO }, trunk: [10, 20, 90] }),
    intro: `<p>Las visitas quieren Internet, y no deben ver nada más. La solución es una segunda red en los mismos AP, que acabe en <b>otra VLAN</b>, la 40. Allí el cortafuegos solo deja salir a Internet.</p><p>El AP pone la etiqueta de la VLAN. Por eso su puerto en el switch es un <b>trunk</b>, y tiene que dejar pasar la VLAN de cada red. Olvidarlo es el fallo más repetido: te conectas y te quedas sin dirección.</p>`,
    points: [['vlan', 'Cada SSID, su VLAN.'], ['trunk', 'El puerto del AP: trunk.'], ['warn', '169.254: falta la VLAN.']],
    steps: [
      { t: 'Añade una red <code>UMCC-Visitas</code>, <b>WPA3</b>, con una clave de 8 letras o más, en la <b>VLAN 40</b>.', ok: () => N().ssids.some((s) => s.name === 'UMCC-Visitas' && (s.sec === 'wpa3' || s.sec === 'wpa2') && s.key.length >= 8 && s.vlan === 40), where: 'nets', focus: '[data-ssid-add],[data-s-name="1"],[data-s-sec="1"],[data-s-key="1"],[data-s-vlan="1"]' },
      { t: 'Conecta la <b>tableta</b> a esa red. Entra, y se queda <b>sin dirección</b>.', ok: () => gev.has('con-inv-dhcp'), where: 'lab', focus: '[data-node="inv"],[data-c-ssid],[data-c-key],[data-connect]' },
      { t: 'En la terminal de <b>SW1</b>, <code>show interfaces trunk</code>: falta la 40.', ok: () => gev.has('show-trunk'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En <b>Redes</b>, deja pasar la <b>40</b> en los tres puertos.', ok: () => APS.every((a) => N().ports[a].allowed.includes(40)), where: 'nets', focus: '[data-tr="ap1-40"],[data-tr="ap2-40"],[data-tr="ap3-40"]' },
      { t: 'Abre <b>example.com</b> desde la tableta.', ok: () => gev.has('ok-inv-web'), where: 'lab', focus: '#wfrom,#wfwhat,#wfdest,#wfgo' },
      { t: 'Haz un ping de la tableta a <b>Moodle</b>: lo para el cortafuegos.', ok: () => gev.has('t-inv-moodle-fw'), where: 'lab', focus: '#wfwhat,#wfdest,#wfgo' },
      { t: 'Y marca <b>Aislar a los clientes</b> en la red de visitas, para que no se vean entre ellas.', ok: () => !!ssid(N(), 'UMCC-Visitas')?.iso, where: 'nets', focus: '[data-s-iso="1"]' },
    ],
    quiz: [
      { q: 'Un móvil se conecta a la Wi-Fi y le sale 169.254.24.52. ¿Dónde miras primero?', opts: ['La clave', 'Si el puerto del AP deja pasar esa VLAN', 'El canal'], a: 1, why: 'Si está conectado, clave y señal están bien. Lo que no llega es el DHCP.' },
      { q: '¿Por qué no poner diez redes, una por departamento?', opts: ['Los AP no pueden', 'Cada una se anuncia diez veces por segundo, y se come el aire'], a: 1, why: 'Tres o cuatro como mucho. Para separar departamentos hay algo mejor, y viene ahora.' },
    ],
    outro: 'Mira en Canales cuánto tiempo se va en anuncios: cada red cuesta.',
  },
  {
    id: 's7', title: 'Cada persona, su usuario', th: 'cert', view: 'lab', setup: S({ ssids: [CAMPUS({ dyn: false })], rs: { secret: '' }, rad: { nas: [] }, term: 'radius' }),
    intro: `<p>Con <b>802.1X</b> (en los menús, «Enterprise») no hay clave de la Wi-Fi. Cada persona entra con <b>su usuario</b>. El AP no sabe si vale: se lo pregunta a un servidor <b>RADIUS</b>.</p><p>RADIUS tampoco contesta a cualquiera. Solo a los AP que tiene apuntados, y que sepan un <b>secreto compartido</b>. Si algo de eso falla, no dice que no: se <b>calla</b>.</p>`,
    points: [['cert', 'Un usuario por persona.'], ['two', 'El AP pregunta.'], ['mute', 'Si no conoce al AP, calla.']],
    steps: [
      { t: 'Conecta el <b>portátil</b> a UMCC como <code>ana</code>, contraseña <code>Bellamar-7</code>. Nadie contesta.', ok: () => gev.has('con-prof-radmute'), where: 'lab', focus: '[data-node="prof"],[data-c-ssid],[data-c-user],[data-c-pass],[data-connect]' },
      { t: 'En <b>Redes</b>, en el servidor, pulsa <b>Dejar a los AP</b>. Inventa un secreto y ponlo <b>igual en los dos lados</b>.', ok: () => APS.every((a) => { const n = nasOf(N(), APIP[a]); return !!n && !!n.secret && n.secret === N().rs.secret; }), where: 'nets', focus: '[data-nas-add],[data-nas-secret],[data-rs-secret]' },
      { t: 'Vuelve a conectar a Ana.', ok: () => gev.has('con-prof-ok'), where: 'lab', focus: '[data-connect]' },
      { t: 'Conecta el <b>móvil</b> como <code>leo</code>, con una contraseña <b>equivocada</b>.', ok: () => gev.has('con-alu-reject'), where: 'lab', focus: '[data-node="alu"],[data-c-ssid],[data-c-user],[data-c-pass],[data-connect]' },
      { t: 'En la terminal de RADIUS, <code>tail radius.log</code>: ahí queda quién, cuándo y por qué no.', ok: () => gev.has('rad-log'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Y ahora con la buena: <code>Yumuri-52</code>.', ok: () => gev.has('con-alu-ok'), where: 'lab', focus: '[data-c-pass],[data-connect]' },
    ],
    quiz: [
      { q: 'Un profesor deja la universidad. ¿Qué cambia en la Wi-Fi?', opts: ['La clave, en todos los aparatos', 'Se borra su usuario, y a los demás no les afecta'], a: 1, why: 'Esa es la gran ventaja sobre una clave para todos.' },
      { q: 'En el registro de RADIUS no aparece nada de un AP nuevo que falla. ¿Qué significa?', opts: ['Que la contraseña está mal', 'Que la pregunta no llega: servidor equivocado, o el AP no llega a él'], a: 1, why: 'Si llegara y no valiera, quedaría apuntado.' },
    ],
    outro: 'Con silencio, mira el servidor y el secreto. Con un «no», mira el usuario.',
  },
  {
    id: 's8', title: 'RADIUS elige la VLAN', th: 'vlan', view: 'nets', setup: S({ ssids: [CAMPUS({ dyn: false }), THINGS()], on: { prof: ANA, alu: LEO, imp: IMP }, rad: { users: USERS.map((u) => ({ ...u, vlan: null })) } }),
    intro: `<p>Ahora mismo Ana y Leo entran en la misma red, y los dos caen en la VLAN de <b>alumnos</b>. ¿Hace falta otra Wi-Fi para profesores? No. Cuando RADIUS dice «sí, vale», puede añadir <b>a qué VLAN va</b> esa persona.</p><p>Una sola red en el aire, y cada uno en su sitio en el cable.</p>`,
    points: [['wifi', 'Una sola red.'], ['cert', 'RADIUS sabe quién eres.'], ['split', 'Cada uno, a su VLAN.']],
    steps: [
      { t: 'Haz un ping del <b>portátil</b> a la <b>impresora</b>: desde la VLAN de alumnos no se llega.', ok: () => gev.has('t-prof-imp-fw'), where: 'lab', focus: '#wfrom,#wfwhat,#wfdest,#wfgo' },
      { t: 'En los usuarios de RADIUS, pon a <b>ana</b> en la <b>20</b> y a <b>leo</b> en la <b>10</b>.', ok: () => N().rad.users.some((u) => u.u === 'ana' && u.vlan === 20) && N().rad.users.some((u) => u.u === 'leo' && u.vlan === 10), where: 'nets', focus: '[data-u-vlan="0"],[data-u-vlan="1"]' },
      { t: 'En la red UMCC, marca <b>La VLAN la dice RADIUS</b>.', ok: () => !!ssid(N(), 'UMCC')?.dyn, where: 'nets', focus: '[data-s-dyn="0"]' },
      { t: 'Conecta otra vez el portátil y mira qué le contesta RADIUS.', ok: () => gev.has('con-prof-ok') && vl('prof', 20), where: 'lab', focus: '[data-node="prof"],[data-connect]' },
      { t: 'Repite el ping a la impresora.', ok: () => gev.has('ok-prof-imp'), where: 'lab', focus: '#wfgo' },
      { t: 'Prueba lo mismo desde el <b>móvil</b> de Leo: no debe llegar.', ok: () => gev.has('t-alu-imp-fw'), where: 'lab', focus: '#wfrom,#wfgo' },
    ],
    quiz: [
      { q: 'RADIUS manda a Ana a la VLAN 20 y el puerto de un AP no la deja pasar. ¿Qué ve Ana?', opts: ['Contraseña incorrecta', 'Que en esa zona se conecta y no navega'], a: 1, why: 'Entra, pero el DHCP no pasa. Y solo falla con ese AP, que es lo que despista.' },
    ],
    outro: 'Es como trabajan las redes universitarias, eduroam incluida: una red, y RADIUS detrás.',
  },
  {
    id: 's9', title: 'El gemelo malvado', th: 'twin', view: 'air', setup: S({ on: { alu: LEO }, at: { alu: { x: 330, y: 440 } }, valid: false }),
    intro: `<p>El nombre de una Wi-Fi no prueba nada: cualquiera puede poner un AP que se llame <b>UMCC</b>. Si emite más fuerte, tu móvil lo prefiere. Se llama <b>gemelo malvado</b>.</p><p>Con 802.1X hay defensa. El servidor enseña un <b>certificado</b>, como las webs con https, y el móvil puede comprobarlo antes de dar la contraseña. Si en su configuración pone «no validar», se la entrega al primero que pase.</p>`,
    points: [['twin', 'El nombre se copia.'], ['cert', 'El certificado, no.'], ['warn', '«No validar»: nunca.']],
    steps: [
      { t: 'En <b>Aire</b>, abajo, pon un <b>AP gemelo</b> que se llame UMCC.', ok: () => gev.has('evil-on'), where: 'air', focus: '[data-evil]' },
      { t: 'En el Plano, pulsa el <b>móvil</b> y conéctalo.', ok: () => gev.has('con-alu-evil'), where: 'lab', focus: '[data-node="alu"],[data-connect]' },
      { t: 'Vuelve a <b>Aire</b> y abre lo que le ha mandado al intruso.', ok: () => gev.has('air-evil-1'), where: 'air', focus: '[data-fr="evil"]' },
      { t: 'En la ficha del móvil, marca <b>Comprobar el certificado del servidor</b>.', ok: () => cli(N(), 'alu').valid, where: 'lab', focus: '[data-node="alu"],[data-c-valid]' },
      { t: 'Conéctalo otra vez, con el gemelo todavía puesto.', ok: () => gev.has('dodged'), where: 'lab', focus: '[data-connect]' },
    ],
    quiz: [
      { q: 'Tu móvil avisa: «certificado no de confianza» al entrar en la Wi-Fi del trabajo. ¿Qué haces?', opts: ['Aceptar, es la de siempre', 'No aceptar y preguntar a informática'], a: 1, why: 'Ese aviso es justo lo que sale cuando alguien se hace pasar por ella.' },
      { q: 'Y con una red de clave (WPA2 o WPA3), ¿sirve el gemelo?', opts: ['No, hace falta la clave', 'Sí, si el intruso sabe la clave, como cualquiera que la haya leído en la pared'], a: 1, why: 'La clave prueba que la sabes, no quién eres.' },
    ],
    outro: 'En una empresa, los aparatos se configuran solos, con el certificado puesto y sin botón de «aceptar».',
  },
  {
    id: 's10', title: 'Hablar mientras andas', th: 'walk', view: 'lab', setup: S({ ssids: [CAMPUS({ band: '5' })], on: { alu: LEO }, aps: GOODAPS().map((a) => (a.id === 'ap2' ? { ...a, on: false } : a)) }),
    intro: `<p>Leo va de la biblioteca a secretaría hablando por teléfono. Por el camino tiene que cambiar de AP, y eso se llama <b>itinerancia</b> (roaming). Quien decide cuándo es <b>el móvil</b>, no la red.</p><p>Hace falta que donde se acaba un AP ya empiece el siguiente. Y que el cambio sea rápido: con 802.1X, preguntar otra vez a RADIUS tarda más de medio segundo. <b>802.11r</b> lo evita.</p>`,
    points: [['walk', 'Decide el móvil.'], ['overlap', 'Que se solapen un poco.'], ['fast', '802.11r: cambio rápido.']],
    steps: [
      { t: 'Pulsa <b>Pasear con el móvil</b> y síguelo: se queda sin red en el pasillo.', ok: () => gev.has('walk-cut'), where: 'lab', focus: '[data-walk]' },
      { t: 'Enciende <b>AP2</b>.', ok: () => apx(1).on, where: 'lab', focus: '[data-node="ap2"],[data-ap-pow]' },
      { t: 'Paséalo otra vez. No se corta, pero en cada cambio hay un hueco.', ok: () => gev.has('walk-gap'), where: 'lab', focus: '[data-walk]' },
      { t: 'En <b>Redes</b>, marca <b>Cambio rápido (802.11r)</b> en UMCC.', ok: () => !!ssid(N(), 'UMCC')?.ft, where: 'nets', focus: '[data-s-ft="0"]' },
      { t: 'Y el último paseo.', ok: () => gev.has('walk-ok'), where: 'lab', focus: '[data-walk]' },
    ],
    quiz: [
      { q: 'Tienes un AP al lado y el móvil sigue agarrado al de la otra punta. ¿Qué ayuda?', opts: ['Bajar la potencia de los AP, para que el lejano deje de oírse bien', 'Subirla en todos'], a: 0, why: 'El móvil no busca otro mientras el suyo le llegue. Si todos gritan, nunca cambia.' },
      { q: '¿A partir de cuánto se nota un corte en una llamada?', opts: ['5 ms', 'Unos 150 ms', '10 segundos'], a: 1, why: 'Con menos, el propio teléfono lo tapa.' },
    ],
    outro: 'Cobertura, solape y cambio rápido. Con eso, una llamada cruza el edificio entero.',
  },
  {
    id: 's11', title: '«La Wi-Fi no va»', th: 'scan', view: 'term', setup: () => good({ ports: { ap2: { allowed: [10, 40, 50, 90] } }, term: 'prof' }),
    intro: `<p>Es la queja más repetida del mundo, y puede ser cualquier cosa: señal, contraseña, VLAN, DHCP… La forma de no volverse loco es ir <b>por orden</b>, de abajo arriba.</p><p>Ana dice que en la sala de profesores no va, y que en la biblioteca sí. Vamos a buscarlo con la terminal.</p>`,
    points: [['wifi', '¿Se oye?'], ['cert', '¿Le dejan entrar?'], ['dhcp', '¿Tiene dirección?']],
    steps: [
      { t: 'En el portátil, <code>nmcli dev wifi</code>: la red se oye.', ok: () => gev.has('scan'), where: 'term', focus: '[data-term-pick]' },
      { t: '<code>iw dev wlan0 link</code>: está conectado a <b>AP2</b>, y con buena señal.', ok: () => gev.has('iw-link'), where: 'term' },
      { t: '<code>ip a</code>: la dirección es <code>169.254</code>. No le ha contestado ningún DHCP.', ok: () => gev.has('ip-a'), where: 'term' },
      { t: 'En <b>SW1</b>, <code>show interfaces trunk</code>. Compara el puerto de AP2 con los otros.', ok: () => gev.has('show-trunk'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Arréglalo: <code>conf t</code>, <code>interface g1/0/2</code> y <code>switchport trunk allowed vlan add 20</code>. Con <b>add</b>, o borras las demás.', ok: () => N().ports.ap2.allowed.includes(20) && N().ports.ap2.allowed.length > 3, where: 'term' },
      { t: 'En el portátil, <code>ping 10.34.30.20</code>.', ok: () => gev.has('ok-prof-moodle'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'Escribes «switchport trunk allowed vlan 20» en un trunk que llevaba cuatro VLAN. ¿Qué pasa?', opts: ['Se añade la 20', 'Se queda solo la 20, y se cae todo lo demás'], a: 1, why: 'Es un clásico, y da mucho miedo. Para añadir, siempre «add».' },
      { q: 'Falla solo en una zona del edificio. ¿Qué te dice eso?', opts: ['Que es el servidor RADIUS', 'Que mires el AP de esa zona, y su puerto'], a: 1, why: 'Lo que es de todos fallaría en todas partes.' },
    ],
    outro: 'Señal, permiso, dirección. En ese orden, casi todas las quejas se resuelven en tres preguntas.',
  },
];

const CHAOS = [mkAp('ap1', [6, 20, 14], [36, 80]), mkAp('ap2', [6, 20, 14], [36, 80]), mkAp('ap3', [6, 20, 14], [36, 80])];
export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Tres AP en una sala', th: 'ap', view: 'lab',
    setup: S({ ssids: PSK({ band: '5' }), on: { prof: K, alu: K, inv: K }, aps: [mkAp('ap1', [1], [149], { x: 120, y: 110 }), mkAp('ap2', [11], [157], { x: 240, y: 215 }), mkAp('ap3', [1, 20, 11], [100], { x: 385, y: 80 })] }),
    brief: 'El instalador dejó los tres AP en la <b>biblioteca</b>, que era donde había enchufes. Muévelos para que haya buena señal en <b>todo el edificio</b>.',
    hints: ['Los AP se arrastran. El mapa se repinta mientras los mueves.', 'El hormigón separa el edificio en tres partes, y hay tres AP.', 'Mira también el pasillo: por ahí va el paseo.'],
    checks: [
      ['Buena señal de 5 GHz en tres cuartas partes del edificio', () => cover(N(), '5') >= 0.75],
      ['El portátil, en la sala de profesores, a −67 dBm o mejor', () => on('prof') && link(N(), 'prof').near!.down >= -67],
      ['De la biblioteca a secretaría, sin perder la llamada', calls],
      ['Ningún AP hace cola con otro', () => free('5')],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Todos en el mismo canal', th: 'hump', view: 'radio', setup: S({ ssids: PSK(), on: { prof: K, alu: K, inv: K, imp: K }, aps: CHAOS }),
    brief: 'Los tres AP vinieron de fábrica en el canal <b>6</b> y en el <b>36</b>, con 80 MHz. El bar de al lado, también. Reparte el aire para que <b>nadie espere a nadie</b>.',
    hints: ['En 2,4 GHz, solo 1, 6 y 11. ¿Quién oye al bar?', 'AP1 y AP3 no se oyen: pueden repetir.', 'En 5 GHz hay sitio de sobra. El bar está en 36-48.'],
    checks: [
      ['En 2,4 GHz, cada AP tiene su canal para él', () => alone('2')],
      ['En 5 GHz, también', () => alone('5')],
      ['Las dos radios de los tres AP siguen encendidas', () => N().aps.every((a) => a.on && a.r2.on && a.r5.on)],
      ['Y nadie se ha quedado sin red', () => (['prof', 'alu', 'inv', 'imp'] as CliId[]).every(on)],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Las visitas no navegan', th: 'trunk', view: 'lab', setup: () => good({ vlans: [10, 20, 30, 50, 90], trunk: [10, 20, 50, 90], ports: { ap1: { allowed: [10, 20, 40, 50, 90] } }, term: 'sw1' }),
    brief: 'La tableta se conecta a UMCC-Visitas y no tiene Internet. Los demás van bien. Que funcione <b>en todo el edificio</b>, y que las visitas sigan sin ver el campus.',
    hints: ['¿Qué dirección tiene la tableta?', '¿Existe la VLAN 40 en SW1? Míralo con show vlan brief.', 'Y después, el trunk de cada AP.'],
    checks: [
      ['La tableta abre example.com', () => to('inv', 'web')],
      ['La 40 pasa por los tres AP', () => APS.every((a) => N().ports[a].allowed.includes(40))],
      ['La tableta no llega a Moodle', () => vl('inv', 40) && !to('inv', 'moodle')],
      ['Ana, Leo y la impresora siguen en su sitio', () => vl('prof', 20) && vl('alu', 10) && vl('imp', 50)],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'La impresora de 2014', th: 'hosts', view: 'nets', setup: () => good({ ssids: [CAMPUS({ ft: true }), GUEST()], on: { prof: ANA, alu: LEO, inv: VIS }, trunk: [10, 20, 40, 90] }),
    brief: 'La impresora de secretaría no sabe usuarios ni WPA3, y solo tiene 2,4 GHz. Métela en la red <b>sin rebajar la seguridad de los demás</b>. Tiene que imprimir Ana, y no Leo.',
    hints: ['Una red más, solo para cosas así.', 'WPA2 con clave, solo en 2,4 GHz, y en la VLAN 50.', 'No olvides el trunk.'],
    checks: [
      ['La impresora está conectada, en la VLAN 50', () => vl('imp', 50)],
      ['Ana llega a la impresora', () => to('prof', 'imp')],
      ['Leo no llega', () => vl('alu', 10) && !to('alu', 'imp')],
      ['UMCC sigue siendo Enterprise, y Visitas, WPA3', () => ssid(N(), 'UMCC')?.sec === 'ent' && ssid(N(), 'UMCC-Visitas')?.sec === 'wpa3'],
      ['La red de la impresora no gasta aire en 5 GHz', () => { const l = link(N(), 'imp'); return !!l.s && l.s.band === '2'; }],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'RADIUS no contesta', th: 'mute', view: 'lab', setup: () => good({ rs: { secret: 'S4nSeverin0' }, rad: { nas: [{ net: '10.34.9.0/24', secret: SECRET }], users: [{ u: 'ana', p: 'Bellamar-7', vlan: 20 }, { u: 'leo', p: 'Yumuri-25', vlan: 10 }] }, term: 'radius' }),
    brief: 'Desde esta mañana nadie entra en UMCC. Las visitas, sí. Hay tres cosas mal, y cada una da un mensaje distinto. La contraseña buena de Leo es <code>Yumuri-52</code>.',
    hints: ['Intenta conectar y lee radius.log cada vez.', '«unknown client» es un AP que no está en la lista. ¿En qué red viven los AP?', 'Y mira bien el secreto: ¿es una o o es un cero?'],
    checks: [
      ['RADIUS acepta preguntas de los tres AP', () => APS.every((a) => nasOf(N(), APIP[a])?.secret === N().rs.secret)],
      ['Solo de la red de los AP, no de cualquiera', () => N().rad.nas.length > 0 && N().rad.nas.every((n) => Number(n.net.split('/')[1]) >= 24)],
      ['Ana entra, en la VLAN 20', () => vl('prof', 20)],
      ['Leo entra con Yumuri-52, en la VLAN 10', () => vl('alu', 10) && cli(N(), 'alu').pass === 'Yumuri-52'],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'La auditoría', th: 'guard', view: 'air',
    setup: () => good({ ssids: [CAMPUS({ ft: true }), GUEST({ sec: 'open', key: '', vlan: 20, iso: false }), THINGS()], on: { prof: ANA, alu: LEO, inv: ['UMCC-Visitas'], imp: IMP }, valid: false, evil: { on: true, x: 720, y: 450 }, at: { alu: { x: 560, y: 440 } }, rad: { users: [{ u: 'ana', p: 'Bellamar-7', vlan: 20 }, { u: 'leo', p: 'Yumuri-52', vlan: 20 }] } }),
    brief: 'Todo «funciona», y es un desastre: hay un intruso en la sala de profesores, y las visitas y los alumnos están donde no deben. Déjalo seguro, <b>con el gemelo todavía encendido</b>.',
    hints: ['¿Quién está conectado al intruso? ¿Por qué se fían de él?', '¿En qué VLAN cae cada uno?', 'La red de visitas: con clave, aislada y en la 40.'],
    checks: [
      ['Ana y Leo entran por los AP buenos, con el gemelo encendido', () => N().evil.on && N().evil.ssid === 'UMCC' && on('prof') && on('alu') && cli(N(), 'prof').valid && cli(N(), 'alu').valid],
      ['Leo está con los alumnos, y Ana, con los profesores', () => vl('alu', 10) && vl('prof', 20)],
      ['La red de visitas va cifrada y aislada', () => { const s = ssid(N(), 'UMCC-Visitas'); return !!s && s.sec === 'wpa3' && s.key.length >= 8 && s.iso; }],
      ['La tableta navega, y no ve el campus', () => vl('inv', 40) && to('inv', 'web') && !to('inv', 'moodle')],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'El edificio, desde cero', th: 'build', view: 'nets',
    setup: S({ ssids: [], aps: CHAOS.map((a) => ({ ...a, on: false })), trunk: [90], rs: { ip: '', secret: '' }, rad: { nas: [], users: USERS.map((u) => ({ ...u, vlan: null })) } }),
    brief: 'Los AP acaban de salir de la caja. <b>Ana</b> (<code>Bellamar-7</code>) va a la VLAN 20 y <b>Leo</b> (<code>Yumuri-52</code>) a la 10, con la misma red. Las <b>visitas</b>, a la 40, aisladas. La <b>impresora</b>, a la 50. Y Leo tiene que cruzar el edificio hablando.',
    hints: ['Orden: encender y repartir canales, trunks, RADIUS, redes y, al final, los aparatos.', 'RADIUS está en 10.34.30.8, y los AP en 10.34.90.0/24.', 'Para el paseo: 802.11r.'],
    checks: [
      ['Los tres AP encendidos, y nadie se pisa', () => N().aps.every((a) => a.on) && free('2') && free('5')],
      ['Ana en la 20 y Leo en la 10, por la misma red', () => vl('prof', 20) && vl('alu', 10) && cli(N(), 'prof').ssid === cli(N(), 'alu').ssid],
      ['La tableta navega, aislada y sin ver el campus', () => vl('inv', 40) && to('inv', 'web') && !!link(N(), 'inv').s?.iso],
      ['Ana imprime', () => vl('imp', 50) && to('prof', 'imp')],
      ['Leo cruza el edificio sin cortes ni huecos', () => calls() && walk(N(), 'alu').gap <= 150],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'bien', title: 'El edificio terminado', th: 'wifi', view: 'lab', desc: 'Tres redes, cuatro VLAN, RADIUS y los canales bien repartidos.', make: () => good() },
  { id: 'cero', title: 'Recién sacado de la caja', th: 'build', view: 'nets', desc: 'Los AP encendidos, sin redes y todos en el mismo canal. Móntalo como quieras.', make: S({ ssids: [], aps: CHAOS, trunk: [90] }) },
  { id: 'uno', title: 'Un AP a gritos', th: 'wall', view: 'lab', desc: 'Uno solo, a la máxima potencia. Mueve los aparatos y mira dónde dejan de ir.', make: S({ ssids: PSK(), on: { alu: K, inv: K, prof: K, imp: K }, aps: [mkAp('ap1', [1, 20, 20], [149, 40, 26]), mkAp('ap2', [11], [157], OFF), mkAp('ap3', [1], [36], OFF)] }) },
  { id: 'seis', title: 'Todos en el 6', th: 'hump', view: 'radio', desc: 'Los tres AP y el bar, en la misma cola.', make: S({ ssids: PSK(), on: { alu: K, inv: K, prof: K, imp: K }, aps: CHAOS }) },
  { id: 'abierta', title: 'Una red abierta', th: 'spy', view: 'air', desc: 'Sin clave ni cifrado. Usa los aparatos y mira lo que se oye.', make: S({ ssids: [mkSsid('UMCC', 'open', 10)], on: { alu: ['UMCC'], inv: ['UMCC'], prof: ['UMCC'] } }) },
  { id: 'gemelo', title: 'El gemelo malvado', th: 'twin', view: 'lab', desc: 'Un AP con el mismo nombre, y aparatos que no comprueban el certificado.', make: () => good({ valid: false, evil: { on: true, x: 700, y: 440 } }) },
];
