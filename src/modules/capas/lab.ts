// Módulo 3 · El modelo por capas: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { LY, lev, blank, puzzle, type LayersS } from '../../labs/layers/store.svelte';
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
];

export const CHALLENGES: Challenge[] = [
];

const RANDOM: Exclude<Fault, 'none'>[] = ['cable', 'vlan', 'ip', 'port', 'dns', 'http'];
export const PRESETS: Preset[] = [
];
