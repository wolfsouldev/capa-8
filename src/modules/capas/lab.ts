// Módulo 3 · El modelo por capas: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { LY, lev, blank, puzzle, classify, ALL_ITEMS, type LayersS } from '../../labs/layers/store.svelte';
import { UI } from '../../labs/shell/ui.svelte';
import type { Fault, Msg } from '../../engine/layers';

const S = (o: Partial<LayersS> = {}): LayersS => ({ ...blank(), ...o });
const DEVICES = ['Switch', 'Router', 'Hub', 'Cable UTP', 'Dirección MAC', 'Dirección IP'];
const fault = (f: Fault, who: string, extra: Partial<LayersS> = {}) => S({ fault: f, who, ...extra });
const WHO: Record<Exclude<Fault, 'none'>, string> = {
  cable: 'Desde el aula 3: «No me abre la intranet ni nada. Esta mañana funcionaba».',
  vlan: 'Desde el aula 3: «Después de que movieran el switch, este PC no navega. Los de al lado sí».',
  ip: 'Desde el aula 3: «Un alumno estuvo tocando la configuración de red y ahora no va nada».',
  port: 'Desde el aula 3: «El ping a la intranet funciona, pero el navegador se queda cargando hasta que da error».',
  dns: 'Desde el aula 3: «No abre ninguna página por su nombre. Dice que no encuentra el servidor».',
  http: 'Desde el aula 3: «La intranet abre, pero sale una página de error del servidor».',
};
const sent = (m: Msg) => lev.has('sent-' + m);
const allCls = () => LY.S.items.length > 0 && LY.S.items.every((i) => LY.S.cls[i] != null);

export const LESSONS: Lesson[] = [
  {
    id: 'k1', title: 'Un mensaje baja y sube', th: 'build', setup: () => S(),
    intro: `<p>Vas a pedir una página web a un servidor que está en otra red. Entre los dos hay un <b>switch</b> y un <b>router</b>.</p><p>Fíjate en cómo el mensaje <b>baja</b> por las capas de tu PC, ganando una cabecera en cada una, cruza la red y <b>sube</b> por las del servidor perdiéndolas.</p>`,
    points: [['build', 'Cada capa añade su cabecera al bajar.'], ['learn', 'Arriba de la vista ves el mensaje en cada momento.'], ['check', 'Al subir, cada capa quita la suya.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, con «Página web (HTTP)», pulsa <b>Enviar</b> y mira la animación entera.', ok: () => sent('web'), focus: '#lsend' },
      { t: 'Abre la <b>Ficha</b>: ahí tienes los campos de cada cabecera de la última etapa.', ok: () => lev.has('side-ficha'), focus: '[data-side="ficha"]' },
      { t: 'Ahora envía una <b>Consulta DNS</b>. ¿Qué cabecera cambia en transporte?', ok: () => sent('dns'), focus: '#lmsg' },
    ],
    quiz: [
      { q: '¿En qué orden se añaden las cabeceras al enviar?', opts: ['Ethernet, IP, TCP', 'TCP, IP, Ethernet', 'IP, TCP, Ethernet'], a: 1, why: 'Al bajar: transporte (TCP), luego red (IP), luego enlace (Ethernet). Cada una se pone delante de lo anterior.' },
      { q: 'La consulta DNS de la animación usa en transporte…', opts: ['TCP', 'UDP', 'Ninguno'], a: 1, why: 'Las consultas DNS normales van por UDP, al puerto 53.' },
    ],
    outro: 'Lo que acabas de ver es la encapsulación. Ahora veamos cómo se llaman esas capas en los dos modelos.',
  },
  {
    id: 'k2', title: 'OSI y TCP/IP', th: 'vlan', setup: () => S(),
    intro: `<p>Hay dos formas de contar las capas. <b>OSI</b> tiene 7 y es el modelo de referencia con el que todo el mundo habla. <b>TCP/IP</b> es el que usa Internet: junta las tres de arriba en «aplicación».</p>`,
    points: [['vlan', 'OSI: 7 capas. TCP/IP: 4.'], ['check', 'Sesión y presentación viven dentro de la aplicación en TCP/IP.'], ['learn', 'Los números (capa 2, capa 3) vienen de OSI.']],
    steps: [
      { t: 'Cambia el modelo a <b>OSI</b> en Pruébalo tú.', ok: () => lev.has('model-osi'), focus: '[data-model="osi"]' },
      { t: 'Envía la <b>Página web</b> otra vez: ahora pasa por presentación y sesión.', ok: () => lev.has('sent-web-osi'), focus: '#lsend' },
      { t: 'Vuelve a <b>TCP/IP</b> y fíjate en la llave de la izquierda: «acceso a la red» junta enlace y física.', ok: () => lev.has('sent-web-osi') && lev.has('model-tcpip'), focus: '[data-model="tcpip"]' },
    ],
    quiz: [
      { q: '¿Qué número tiene la capa de red en OSI?', opts: ['2', '3', '4'], a: 1, why: 'Física 1, enlace 2, red 3, transporte 4. Por eso un router es «de capa 3».' },
      { q: 'En TCP/IP, ¿dónde quedan sesión y presentación?', opts: ['Dentro de aplicación', 'Dentro de transporte', 'No existen'], a: 0, why: 'TCP/IP las agrupa con la aplicación: cada programa se ocupa de su sesión y su formato.' },
    ],
    outro: 'Sabes cómo se llaman. Ahora vas a construir tú una trama pieza a pieza.',
  },
  {
    id: 'k3', title: 'Arma la trama', th: 'mac', view: 'build', setup: () => S({ pz: puzzle('web') }),
    intro: `<p>Tienes las piezas sueltas de una trama que lleva una petición web. Colócalas en el orden en que salen por el cable.</p><p>Recuerda: cada capa pone su cabecera <b>delante</b> de lo que recibe.</p>`,
    points: [['mac', 'La primera pieza es la de la capa más baja.'], ['check', 'La FCS va al final.'], ['warn', 'Pulsa una pieza colocada para quitarla.']],
    steps: [
      { t: 'Coloca las cinco piezas de la <b>petición web</b> en orden y pulsa <b>Comprobar la trama</b>.', ok: () => lev.has('pz-ok-web'), where: 'build', focus: '[data-piece],[data-check-pz]' },
      { t: 'Ahora una <b>consulta DNS</b>. Pulsa el botón de abajo para cambiar las piezas.', ok: () => LY.S.pz.msg === 'dns', where: 'build', focus: '[data-load-dns]' },
      { t: 'Arma la trama de la consulta DNS y compruébala.', ok: () => lev.has('pz-ok-dns'), where: 'build', focus: '[data-piece]' },
    ],
    quiz: [
      { q: '¿Qué va justo después de la cabecera Ethernet?', opts: ['La cabecera TCP', 'La cabecera IP', 'Los datos'], a: 1, why: 'Ethernet (2), luego IP (3), luego TCP o UDP (4), luego datos.' },
      { q: '¿Por qué la FCS va al final?', opts: ['Porque es la menos importante', 'Porque se calcula sobre toda la trama y se añade al terminar', 'Por costumbre'], a: 1, why: 'La FCS es una suma de comprobación de toda la trama: se calcula cuando ya está entera.' },
    ],
    outro: 'Ya sabes qué hay dentro de una trama. ¿Y quién lee cada parte?',
  },
  {
    id: 'k4', title: 'Cada cosa en su capa', th: 'learn', view: 'build', setup: () => S({ ...classify([...DEVICES, 'HTTP', 'TCP', 'IP']) }),
    intro: `<p>Saber en qué capa vive cada cosa es lo que te permite decir «esto es un problema de capa 2» y acertar.</p><p>Clasifica aparatos, direcciones y protocolos en su capa.</p>`,
    points: [['learn', 'Switch y MAC: capa 2.'], ['check', 'Router e IP: capa 3.'], ['warn', 'Hub y cable: capa 1.']],
    steps: [
      { t: 'Elige la capa de cada elemento en la tabla de <b>Cada cosa en su capa</b>.', ok: () => allCls(), where: 'build', focus: '[data-cls]' },
      { t: 'Pulsa <b>Comprobar</b>. Si alguno está mal, debajo verás por qué.', ok: () => lev.has('cls-try'), where: 'build', focus: '[data-check-cls]' },
      { t: 'Corrige hasta que estén todos bien.', ok: () => lev.has('cls-ok'), where: 'build', focus: '[data-check-cls]' },
    ],
    quiz: [
      { q: 'Un switch reenvía tramas mirando…', opts: ['La IP destino', 'La MAC destino', 'El puerto TCP'], a: 1, why: 'El switch trabaja en capa 2: solo mira la MAC.' },
      { q: '¿En qué capa está el puerto 443?', opts: ['Red', 'Transporte', 'Aplicación'], a: 1, why: 'Los puertos son de transporte: identifican al programa dentro del equipo.' },
    ],
    outro: 'Veamos ahora con calma qué hace el router con la trama.',
  },
  {
    id: 'k5', title: 'Lo que hace el router', th: 'clock', setup: () => S({ msg: 'ping' }),
    intro: `<p>El router está entre dos redes. Recibe una trama, quita la cabecera Ethernet, mira la IP y crea una <b>trama nueva</b> para el siguiente tramo.</p><p>Vamos a verlo paso a paso con un <b>ping</b>, que además tiene una curiosidad: no usa transporte.</p>`,
    points: [['clock', 'Paso a paso: la animación espera a que pulses Siguiente.'], ['check', 'Las MAC cambian; las IP no.'], ['warn', 'El TTL baja 1 en cada router.']],
    steps: [
      { t: 'Marca <b>Paso a paso</b> en Pruébalo tú.', ok: () => UI.step || lev.has('stepped'), focus: '#lstep' },
      { t: 'Elige <b>Ping (ICMP)</b> y pulsa <b>Enviar</b>. Avanza con <b>Siguiente</b> en la barra de abajo de la vista.', ok: () => lev.has('sent-ping') && lev.has('stepped'), focus: '#lmsg,[data-next-step]' },
      { t: 'Abre la <b>Ficha</b>: en amarillo verás lo que cambió el router (MAC y TTL).', ok: () => lev.has('side-ficha') && lev.has('sent-ping'), focus: '[data-side="ficha"]' },
    ],
    quiz: [
      { q: 'Al pasar por el router, ¿qué cambia?', opts: ['Las IP de origen y destino', 'Las MAC y el TTL', 'El puerto TCP'], a: 1, why: 'El router pone una cabecera Ethernet nueva (MAC nuevas) y resta 1 al TTL. Las IP viajan intactas.' },
      { q: '¿Qué cabecera de transporte lleva un ping?', opts: ['TCP', 'UDP', 'Ninguna: ICMP va dentro de IP'], a: 2, why: 'ICMP es parte de la capa de red. No hay puertos.' },
    ],
    outro: 'Ya conoces las capas por dentro. Ahora úsalas para encontrar averías.',
  },
  {
    id: 'k6', title: 'De abajo arriba', th: 'broken', view: 'diag', setup: () => fault('cable', WHO.cable),
    intro: `<p>Llega un aviso: «no me abre la intranet». El síntoma está en la capa de aplicación, pero la causa puede estar en cualquiera.</p><p>Vas a diagnosticar con el terminal de Linux <b>empezando por abajo</b>: la primera capa que falla es la avería.</p>`,
    points: [['broken', 'ip link: ¿hay señal en el cable?'], ['check', 'La escalera de capas tiene las órdenes de cada una.'], ['warn', 'Elige la capa solo cuando la hayas comprobado.']],
    steps: [
      { t: 'Empieza por la capa 1: ejecuta <code>ip link show eth0</code>. Busca <b>NO-CARRIER</b> o <b>LOWER_UP</b>.', ok: () => lev.has('ip-link'), where: 'diag', focus: '[data-run="ip link show eth0"]' },
      { t: 'Ya sabes dónde está. Elige la capa de la avería arriba.', ok: () => lev.has('diag-ok'), where: 'diag', focus: '[data-verdict]' },
      { t: 'Comprueba que la intranet ya responde: <code>curl -I http://intranet</code>.', ok: () => lev.has('curl-ok'), where: 'diag', focus: '[data-run="curl -I http://intranet"]' },
    ],
    quiz: [
      { q: '<code>ip link</code> muestra NO-CARRIER. ¿Qué significa?', opts: ['No hay señal en el cable', 'No hay IP', 'El DNS no funciona'], a: 0, why: 'NO-CARRIER: la tarjeta no detecta señal. Cable desconectado, roto o puerto apagado.' },
      { q: '¿Por qué se empieza por abajo?', opts: ['Porque es más rápido de escribir', 'Porque si una capa falla, todas las de encima fallan también', 'Porque lo dice el manual'], a: 1, why: 'Cada capa depende de la de abajo. El primer fallo desde abajo es la causa.' },
    ],
    outro: 'El cable era lo fácil. Ahora una avería que engaña: la red funciona, pero no lo parece.',
  },
  {
    id: 'k7', title: 'Cuando falla el nombre', th: 'spy', view: 'diag', setup: () => fault('dns', WHO.dns),
    intro: `<p>Otro aviso: «no abre ninguna página». Si pruebas solo con el navegador, parece que no hay red. Pero hay una prueba que lo aclara: <b>¿funciona por IP y no por nombre?</b></p>`,
    points: [['spy', 'ping a una IP prueba la capa 3.'], ['check', 'nslookup prueba el DNS.'], ['warn', 'Si va por IP y no por nombre, es DNS.']],
    steps: [
      { t: 'Capa 3: <code>ping -c 2 192.168.10.1</code> (el gateway).', ok: () => lev.has('ping-gw-ok'), where: 'diag', focus: '[data-run="ping -c 2 192.168.10.1"]' },
      { t: 'Ahora por IP a la intranet: <code>ping -c 2 192.168.10.10</code>.', ok: () => lev.has('ping-ok') && lev.has('cmd-ping'), where: 'diag', focus: '[data-run="ping -c 2 192.168.10.10"]' },
      { t: 'Prueba el nombre: <code>nslookup intranet</code>.', ok: () => lev.has('dns-bad') || lev.has('dns-ok'), where: 'diag', focus: '[data-run="nslookup intranet"]' },
      { t: 'Elige la capa de la avería.', ok: () => lev.has('diag-ok'), where: 'diag', focus: '[data-verdict]' },
      { t: 'Comprueba con <code>curl -I http://intranet</code>.', ok: () => lev.has('curl-ok'), where: 'diag', focus: '[data-run="curl -I http://intranet"]' },
    ],
    quiz: [
      { q: 'El ping a la IP funciona y nslookup da SERVFAIL. ¿Dónde está la avería?', opts: ['Capa 1', 'Capa 3', 'Capa 7: el DNS'], a: 2, why: 'La red llega (capa 3 bien). Lo que falla es la traducción de nombres, un servicio de aplicación.' },
    ],
    outro: 'Has visto las capas por dentro y has diagnosticado dos averías. En los retos te esperan más.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'kc1', lvl: 'BÁSICO', title: 'La trama del ping', th: 'mac', view: 'build', setup: () => S({ pz: puzzle('ping', true) }),
    brief: `<p>Arma la trama que sale de tu PC al hacer un <b>ping</b>. Hay piezas de sobra en la bandeja: no todas hacen falta.</p>`,
    hints: ['Un ping no usa ni TCP ni UDP.', 'Son cuatro piezas: Ethernet, IP, ICMP y la FCS.'],
    checks: [['La trama del ping está bien armada', () => lev.has('pz-ok-ping')]],
  },
  {
    id: 'kc2', lvl: 'INTERMEDIO', title: 'Todo en su capa', th: 'learn', view: 'build', setup: () => S({ ...classify([...ALL_ITEMS]) }),
    brief: `<p>Quince elementos: protocolos, direcciones, aparatos y medios. Pon cada uno en su capa y compruébalo.</p>`,
    hints: ['Los puertos son de transporte.', 'ICMP va dentro de IP: capa 3.', 'Una trama es la PDU de la capa 2.'],
    checks: [['Los 15 elementos están en su capa', () => lev.has('cls-ok')]],
  },
  {
    id: 'kc3', lvl: 'INTERMEDIO', title: 'Después de la mudanza', th: 'switch', view: 'diag', setup: () => fault('vlan', WHO.vlan),
    brief: `<p>Movieron el switch del aula y un PC se ha quedado sin red. El cable está puesto. Encuentra la capa de la avería.</p>`,
    hints: ['Mira primero ip link: ¿hay señal?', 'Si hay señal pero no llegas ni al gateway, mira ip neigh: ¿conoces su MAC?', 'Un ARP que falla con el cable bien suele ser una VLAN equivocada en el switch.'],
    checks: [
      ['Avería encontrada', () => lev.has('diag-ok')],
      ['Probaste la capa 1 antes de decidir', () => lev.has('ip-link') || lev.has('ethtool')],
      ['Comprobado con curl después del arreglo', () => lev.has('curl-ok')],
    ],
  },
  {
    id: 'kc4', lvl: 'INTERMEDIO', title: 'El alumno curioso', th: 'warn', view: 'diag', setup: () => fault('ip', WHO.ip),
    brief: `<p>Alguien tocó la configuración de red del PC. Diagnostica sin fallar la capa.</p>`,
    hints: ['ip a: ¿la IP está en la red 192.168.10.0/24?', 'Si la IP es de otra red, no hay ruta al gateway: «Network is unreachable».'],
    checks: [
      ['Avería encontrada', () => lev.has('diag-ok')],
      ['Sin fallar ninguna vez', () => lev.has('diag-ok') && LY.S.guesses.length === 0],
      ['Miraste la configuración IP', () => lev.has('ip-addr') || lev.has('ip-route')],
    ],
  },
  {
    id: 'kc5', lvl: 'AVANZADO', title: 'Se queda cargando', th: 'fw', view: 'diag', setup: () => fault('port', WHO.port),
    brief: `<p>El ping a la intranet funciona, pero el navegador se queda cargando hasta que da error. Encuentra la capa exacta y demuéstralo con la orden que corresponde.</p>`,
    hints: ['Si el ping funciona, las capas 1, 2 y 3 están bien.', 'Prueba el puerto con nc -zv intranet 80.', 'Un puerto que no contesta (timed out) suele ser un firewall.'],
    checks: [
      ['Avería encontrada sin fallar', () => lev.has('diag-ok') && LY.S.guesses.length === 0],
      ['Probaste el puerto con nc', () => lev.has('cmd-nc')],
      ['Comprobado con curl después del arreglo', () => lev.has('curl-ok')],
    ],
  },
];

const RANDOM: Exclude<Fault, 'none'>[] = ['cable', 'vlan', 'ip', 'port', 'dns', 'http'];
export const PRESETS: Preset[] = [
  { id: 'encap', title: 'Encapsulación', th: 'build', desc: 'Envía web, DNS o ping, en TCP/IP u OSI, normal o paso a paso.', make: () => S() },
  { id: 'build', title: 'Armar y clasificar', th: 'mac', view: 'build', desc: 'El puzzle de la trama con cualquier mensaje y la tabla completa de clasificación.', make: () => S({ pz: puzzle('web', true), ...classify([...ALL_ITEMS]) }) },
  {
    id: 'random', title: 'Avería al azar', th: 'spy', view: 'diag', desc: 'Una de seis averías posibles, de la capa 1 a la 7. Vuelve a cargarlo para otra.',
    make: () => {
      const f = RANDOM[Math.floor(Math.random() * RANDOM.length)];
      return fault(f, WHO[f]);
    },
  },
  { id: 'sano', title: 'Red sana', th: 'check', view: 'diag', desc: 'Sin averías: practica las órdenes y mira cómo es una salida normal.', make: () => S({ who: 'Todo funciona. Prueba las órdenes para ver cómo es una red sana.' }) },
];
