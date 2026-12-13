// Módulo 5 · IPv4 y máscaras: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { IP, iev, blank, scene, host, sceneOf, WAN, type IpS } from '../../labs/ip/store.svelte';
import { sameNet, isIp, hostIpProblem, problems, pingSim } from '../../engine/ipv4';

const S = (o: Partial<IpS> = {}): IpS => ({ ...blank(), ...o });
const calcAt = (ip: string, prefix: number, o: Partial<IpS> = {}) => S({ calc: { ip, prefix }, ...o });
const H = (id: string) => host(id);
/** el equipo tiene una IP válida dentro de red/prefijo, con ese mismo prefijo y sin avisos */
const okIn = (id: string, net: string, p: number) => {
  const h = H(id);
  return !!h && isIp(h.ip) && !hostIpProblem(h.ip, h.prefix) && h.prefix === p && sameNet(h.ip, net, p) && !problems(sceneOf(), h).length;
};
const uniqueIps = () => {
  const ips = IP.S.hosts.map((h) => h.ip).filter(Boolean);
  return new Set(ips).size === ips.length;
};
const toWan = (id: string) => pingSim(sceneOf(), id, WAN[0].ip).res === 'ok';

// ---------- escenarios ----------
const cuatro = (edit: IpS['edit'] = 'none') =>
  scene(
    [
      ['pc', 'PC-A', '192.168.10.23'],
      ['pc', 'PC-B', '192.168.10.50'],
      ['pc', 'PC-C', '192.168.1.40'],
      ['printer', 'Impresora', '192.168.10.200'],
    ],
    { edit },
  );
const mascara = () =>
  scene(
    [
      ['pc', 'PC-A', '192.168.10.23'],
      ['pc', 'PC-B', '192.168.10.200', 25],
      ['pc', 'PC-C', '192.168.10.90'],
      ['printer', 'Impresora', '192.168.10.210'],
    ],
    { edit: 'ip' },
  );
const consola = () =>
  scene(
    [
      ['router', 'Router', '192.168.10.1'],
      ['pc', 'PC-Lab', '169.254.37.12', 16],
      ['pc', 'PC-B', '192.168.10.50', 24, '192.168.10.1'],
      ['printer', 'Impresora', '192.168.10.200', 24, '192.168.10.1'],
    ],
    { edit: 'none', term: 'pc-lab' },
  );
const nueva = () =>
  scene(
    [
      ['router', 'Router', '192.168.20.1'],
      ['pc', 'PC-1', ''],
      ['pc', 'PC-2', ''],
      ['pc', 'PC-3', ''],
      ['pc', 'PC-4', ''],
    ],
    { edit: 'all' },
  );
const lio = () =>
  scene(
    [
      ['router', 'Router', '192.168.10.1'],
      ['pc', 'PC-A', '192.168.10.23', 24, '192.168.10.1'],
      ['pc', 'PC-B', '192.168.1.50', 24, '192.168.10.1'],
      ['pc', 'PC-C', '192.168.10.40', 28, '192.168.10.1'],
      ['pc', 'PC-D', '192.168.10.23', 24, '192.168.10.1'],
      ['printer', 'Impresora', '192.168.10.200', 24, '192.168.10.1'],
    ],
    { edit: 'all' },
  );
const bloque = () =>
  scene(
    [
      ['router', 'Router', '10.8.4.65', 26],
      ['pc', 'Lab-1', ''],
      ['pc', 'Lab-2', ''],
      ['server', 'Lab-srv', ''],
    ],
    { edit: 'all' },
  );
const aulaSana = () =>
  scene(
    [
      ['router', 'Router', '192.168.10.1'],
      ['pc', 'PC-A', '192.168.10.23', 24, '192.168.10.1'],
      ['pc', 'PC-B', '192.168.10.50', 24, '192.168.10.1'],
      ['pc', 'PC-C', '192.168.10.77', 24, '192.168.10.1'],
      ['server', 'Servidor', '192.168.10.10', 24, '192.168.10.1'],
      ['printer', 'Impresora', '192.168.10.200', 24, '192.168.10.1'],
    ],
    { edit: 'all' },
  );

const CLS1 = ['192.168.1.20', '8.8.8.8', '10.200.3.4', '127.0.0.1', '172.20.5.5', '172.40.5.5', '169.254.10.20', '192.168.1.255/24'];
const CLS2 = ['10.10.10.10', '172.15.0.1', '172.31.255.1', '192.169.0.5', '169.254.1.1', '127.0.0.53', '1.1.1.1', '224.0.0.5', '10.0.0.0/8', '192.168.5.255/24'];
const PAIRS: [string, string][] = [
  ['192.168.1.10/24', '192.168.1.200'],
  ['192.168.1.10/24', '192.168.2.10'],
  ['10.1.2.3/8', '10.200.0.1'],
  ['172.16.5.1/16', '172.17.5.1'],
  ['192.168.1.10/25', '192.168.1.100'],
  ['192.168.1.10/25', '192.168.1.130'],
  ['192.168.1.70/26', '192.168.1.60'],
  ['10.0.0.5/30', '10.0.0.6'],
];

export const LESSONS: Lesson[] = [
  {
    id: 'i1', title: '32 bits en cuatro números', th: 'bits', view: 'bits', setup: () => calcAt('192.168.10.23', 24),
    intro: `<p>Una dirección IPv4 como <code>192.168.10.23</code> son en realidad <b>32 bits</b>: ceros y unos. Para que sea legible se parten en <b>cuatro octetos</b> de 8 bits y cada uno se escribe en decimal.</p><p>Cada bit de un octeto vale el doble que el de su derecha: 128, 64, 32, 16, 8, 4, 2 y 1. El número es la suma de los bits encendidos.</p>`,
    points: [['bits', 'Cuatro octetos de 8 bits: 32 bits.'], ['check', 'Cada octeto va de 0 a 255.'], ['learn', 'El número es la suma de los bits encendidos.']],
    steps: [
      { t: 'Mira el octeto 1: 192 = 128 + 64. Pulsa el bit de valor <b>64</b> para apagarlo. ¿Qué número queda?', ok: () => iev.has('oct-0-128'), where: 'bits', focus: '[data-bit="1"]' },
      { t: 'Ahora escribe <b>10</b> en la casilla del octeto 1 y mira qué bits se encienden.', ok: () => iev.has('oct-0-10'), where: 'bits', focus: '[data-oct="0"]' },
      { t: 'Enciende bits en el <b>octeto 4</b> hasta formar el <b>255</b>, el máximo.', ok: () => iev.has('oct-3-255'), where: 'bits', focus: '[data-octet="3"] [data-bit]' },
    ],
    quiz: [
      { q: '¿Cuánto vale el octeto <code>11000000</code>?', opts: ['3', '192', '128'], a: 1, why: 'Están encendidos los bits de 128 y 64: 128 + 64 = 192.' },
      { q: '¿Por qué un octeto no puede pasar de 255?', opts: ['Porque lo decidió un comité', 'Porque con 8 bits encendidos la suma máxima es 255', 'Porque 256 es para el broadcast'], a: 1, why: '128 + 64 + 32 + 16 + 8 + 4 + 2 + 1 = 255. Con 8 bits hay 256 combinaciones: de 0 a 255.' },
    ],
    outro: 'Ya sabes leer una IP en bits. Ahora la parte importante: la máscara, que dice qué bits son de la red.',
  },
  {
    id: 'i2', title: 'La máscara parte en dos', th: 'mask', view: 'bits', setup: () => calcAt('192.168.10.23', 24),
    intro: `<p>Una IP tiene dos partes: la <b>red</b> (igual para todos los equipos de la misma red) y el <b>host</b> (distinta para cada equipo). La <b>máscara</b> dice dónde está el corte: unos en la parte de red y ceros en la de host.</p><p><code>/24</code> significa 24 unos: <code>255.255.255.0</code>. Para saber la red de un equipo se hace <b>IP AND máscara</b>: donde la máscara tiene un 1 el bit pasa, donde tiene un 0 sale 0.</p>`,
    points: [['mask', 'Máscara: unos (red) y luego ceros (host).'], ['check', '/24 = 255.255.255.0.'], ['learn', 'Red = IP AND máscara.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, pulsa <b>Calcular la red</b> y mira la operación columna a columna.', ok: () => iev.has('calc'), where: 'bits', focus: '#bcalc' },
      { t: 'Cambia el prefijo a <b>/16</b>: usa el botón − o pulsa el último bit del octeto 2 en la fila de la máscara.', ok: () => IP.S.calc.prefix === 16 || iev.has('calc-p16'), where: 'bits', focus: '[data-pfx="-"],[data-mbit="15"]' },
      { t: 'Calcula otra vez. ¿Qué octetos de la red quedan a 0?', ok: () => iev.has('calc-p16'), where: 'bits', focus: '#bcalc' },
    ],
    quiz: [
      { q: '¿Qué máscara es <code>/24</code>?', opts: ['255.255.0.0', '255.255.255.0', '255.255.255.255'], a: 1, why: '24 unos: tres octetos con los 8 bits a 1 (255) y el último a 0.' },
      { q: 'La red de <code>172.16.5.9/16</code> es…', opts: ['172.16.5.0', '172.16.0.0', '172.0.0.0'], a: 1, why: 'Con /16 solo los dos primeros octetos son de red. Los otros dos se ponen a 0.' },
    ],
    outro: 'La red sale de la máscara. Con ella también se calculan el broadcast y cuántos equipos caben.',
  },
  {
    id: 'i3', title: 'Red, broadcast y equipos', th: 'bcast', view: 'bits', setup: () => calcAt('192.168.10.100', 24),
    intro: `<p>En cada red hay dos direcciones que <b>no se pueden poner a un equipo</b>:</p><ul><li>la <b>dirección de red</b>: todos los bits de host a 0;</li><li>la de <b>broadcast</b>: todos los bits de host a 1, sirve para hablar a todos a la vez.</li></ul><p>Las que quedan entre las dos son para los equipos. Con <i>h</i> bits de host caben 2<sup><i>h</i></sup> − 2.</p>`,
    points: [['bcast', 'Broadcast: bits de host a 1.'], ['check', 'Red: bits de host a 0.'], ['learn', 'Equipos: 2 elevado a los bits de host, menos 2.']],
    steps: [
      { t: 'Pulsa <b>Broadcast</b> debajo de los octetos: la tercera fila pone a 1 todos los bits de host.', ok: () => iev.has('row-bcast'), where: 'bits', focus: '[data-row="bcast"]' },
      { t: 'Sube el prefijo a <b>/26</b> y pulsa <b>Calcular la red</b>. ¿Cuántos equipos caben ahora?', ok: () => iev.has('calc-p26'), where: 'bits', focus: '[data-pfx="+"],#bcalc' },
      { t: 'Escribe <code>10.0.0.77/30</code> en <b>IP y prefijo</b> y pulsa <b>Cargar</b>: la red más pequeña que se usa, para unir dos routers.', ok: () => iev.has('calc-10.0.0.77/30'), where: 'bits', focus: '#bcidr' },
    ],
    quiz: [
      { q: 'Broadcast de <code>192.168.10.100/26</code>:', opts: ['192.168.10.255', '192.168.10.127', '192.168.10.63'], a: 1, why: '/26 hace bloques de 64. .100 está en el bloque de 64 a 127: la red es .64 y el broadcast .127.' },
      { q: '¿Cuántos equipos caben en un <code>/26</code>?', opts: ['64', '62', '26'], a: 1, why: 'Quedan 6 bits de host: 2⁶ = 64 direcciones, menos la de red y la de broadcast: 62.' },
    ],
    outro: 'Con esto ya puedes responder la gran pregunta: ¿dos equipos están en la misma red?',
  },
  {
    id: 'i4', title: '¿Misma red?', th: 'ipnet', view: 'lab', setup: () => cuatro(),
    intro: `<p>Antes de enviar un paquete, el equipo hace una cuenta: aplica <b>su máscara</b> a su IP y a la del destino. Si las dos redes coinciden, el destino está <b>en su misma red</b> y se lo entrega directamente por el switch.</p><p>Si no coinciden, tiene que mandarlo a un <b>gateway</b>, un router que lo saque. Aquí no hay ninguno: veamos qué pasa.</p>`,
    points: [['ipnet', 'Misma red: entrega directa.'], ['warn', 'Otra red: hace falta un gateway.'], ['check', 'Cada color del mapa es una red.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, haz ping de <b>PC-A</b> a <b>PC-B</b>. Arriba verás la comparación.', ok: () => iev.has('reply-pc-b'), where: 'lab', focus: '#ipsend' },
      { t: 'Ahora de <b>PC-A</b> a <b>PC-C</b>. Elige PC-C en «Ping a».', ok: () => iev.has('ping-pc-a-net-unreach'), where: 'lab', focus: '#ipdst' },
      { t: 'Pulsa <b>PC-C</b> en el mapa para ver su ficha. ¿En qué red está?', ok: () => iev.has('sel-pc-c'), where: 'lab', focus: '[data-host="pc-c"]' },
    ],
    quiz: [
      { q: 'PC-A (<code>192.168.10.23/24</code>) quiere hablar con <code>192.168.1.40</code>. Sin gateway…', opts: ['Se lo entrega por el switch', 'No puede: «Network is unreachable»', 'Lo manda en broadcast'], a: 1, why: 'Con /24, su red es 192.168.10.0 y la del destino 192.168.1.0. Son distintas y no tiene gateway: no sabe por dónde sacarlo.' },
      { q: 'Dos equipos están en la misma red si…', opts: ['Su primer número coincide', 'Al aplicar la máscara sale la misma dirección de red', 'Están en el mismo switch'], a: 1, why: 'Estar en el mismo switch no basta: lo que decide es la cuenta con la máscara.' },
    ],
    outro: 'PC-C está enchufado al mismo switch, pero con una IP de otra red. Vamos a arreglarlo.',
  },
];

export const CHALLENGES: Challenge[] = [
];

// averías del escenario al azar: cada una estropea un equipo del aula sana
const FAULTS: ((s: IpS) => void)[] = [
  (s) => (s.hosts[2].ip = '192.168.1.50'),
  (s) => (s.hosts[3].prefix = 28),
  (s) => (s.hosts[2].ip = s.hosts[1].ip),
  (s) => (s.hosts[1].gw = ''),
  (s) => (s.hosts[4].ip = '192.168.10.255'),
  (s) => (s.hosts[3].gw = '192.168.1.1'),
];
const randBytes = () => Array.from({ length: 6 }, () => 1 + Math.floor(Math.random() * 254));

export const PRESETS: Preset[] = [
];
