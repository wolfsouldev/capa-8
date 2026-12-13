// Módulo 5 · IPv4 y máscaras: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { IP, iev, blank, scene, host, endHosts, sceneOf, WAN, type IpS } from '../../labs/ip/store.svelte';
import { sameNet, isIp, hostIpProblem, problems, allTalk, pingSim, kindOf } from '../../engine/ipv4';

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
  {
    id: 'i5', title: 'Arregla la IP', th: 'warn', view: 'lab', setup: () => cuatro('ip'),
    intro: `<p>PC-C está en el aula, pero alguien le puso a mano una IP de otra red. El cable está bien: lo que falla es la <b>configuración</b>.</p><p>Dale una IP libre de la red del aula, <code>192.168.10.0/24</code>. Recuerda: ni la <code>.0</code> ni la <code>.255</code>, y ninguna que ya tenga otro.</p>`,
    points: [['warn', 'Una IP de otra red no se ve con las demás.'], ['check', 'Válidas: de .1 a .254 en un /24.'], ['broken', 'No repitas la IP de otro equipo.']],
    steps: [
      { t: 'Pulsa <b>PC-C</b> en el mapa para abrir su ficha.', ok: () => iev.has('sel-pc-c'), where: 'lab', focus: '[data-host="pc-c"]' },
      { t: 'Ponle una IP libre de <code>192.168.10.0/24</code> (por ejemplo <code>192.168.10.40</code>) y pulsa <b>Guardar</b>.', ok: () => iev.has('save-pc-c') && okIn('pc-c', '192.168.10.0', 24), where: 'lab', focus: '[data-f="ip"],[data-save]' },
      { t: 'Compruébalo: ping de <b>PC-A</b> a <b>PC-C</b>.', ok: () => iev.has('reply-pc-c'), where: 'lab', focus: '#ipsend' },
    ],
    quiz: [
      { q: '¿Cuál de estas puedes ponerle a un PC de <code>192.168.10.0/24</code>?', opts: ['192.168.10.0', '192.168.10.255', '192.168.10.254'], a: 2, why: 'La .0 es la dirección de red y la .255 el broadcast. La .254 es la última válida.' },
    ],
    outro: 'Cambiar la IP fue fácil. Ahora un fallo más traicionero: la IP está bien, pero la máscara no.',
  },
  {
    id: 'i6', title: 'La máscara equivocada', th: 'mask', view: 'lab', setup: mascara,
    intro: `<p>PC-B tiene una IP de la red del aula, pero alguien le puso <code>/25</code> en lugar de <code>/24</code>. Con /25, PC-B cree que su red va solo de .128 a .255.</p><p>Lo curioso: el ping <b>llega</b> a PC-B. Lo que no vuelve es la respuesta. Mira la comparación que hace cada uno.</p>`,
    points: [['mask', 'Cada equipo decide con su propia máscara.'], ['warn', 'Si no coinciden, la ida funciona y la vuelta no.'], ['check', 'El color del mapa lo delata.']],
    steps: [
      { t: 'Haz ping de <b>PC-A</b> a <b>PC-B</b> y lee las dos comparaciones: la de ida y la de vuelta.', ok: () => iev.has('ping-pc-a-no-reply'), where: 'lab', focus: '#ipsend' },
      { t: 'Abre la ficha de <b>PC-B</b>, pon el prefijo en <b>/24</b> y pulsa <b>Guardar</b>.', ok: () => iev.has('save-pc-b') && H('pc-b')?.prefix === 24, where: 'lab', focus: '[data-host="pc-b"],[data-f="prefix"],[data-save]' },
      { t: 'Repite el ping de PC-A a PC-B.', ok: () => iev.has('reply-pc-b'), where: 'lab', focus: '#ipsend' },
    ],
    quiz: [
      { q: 'PC-B tiene <code>192.168.10.200/25</code>. ¿En qué red cree que está?', opts: ['192.168.10.0', '192.168.10.128', '192.168.10.200'], a: 1, why: '/25 parte el último octeto en dos bloques de 128: de 0 a 127 y de 128 a 255. El 200 cae en el segundo.' },
      { q: 'Con una máscara mal puesta, lo típico es que…', opts: ['No funcione nada', 'Unos equipos se vean y otros no, o que solo vaya en un sentido', 'El cable se apague'], a: 1, why: 'Cada equipo hace su cuenta con su máscara. Si no coinciden, el resultado depende de con quién hables.' },
    ],
    outro: 'Ya has arreglado IP y máscara desde la ficha. Antes de ir al terminal: no todas las IP son iguales.',
  },
  {
    id: 'i7', title: 'Privadas y especiales', th: 'learn', view: 'bits', setup: () => calcAt('192.168.10.23', 24, { drill: { k: 'cls', items: CLS1 } }),
    intro: `<p>Las <b>IP privadas</b> se pueden repetir en millones de redes porque no salen a Internet tal cual: el router las traduce (NAT). Son tres rangos: <code>10.0.0.0/8</code>, <code>172.16.0.0/12</code> y <code>192.168.0.0/16</code>.</p><p>Hay otras especiales: <code>127.0.0.1</code> es el propio equipo y <code>169.254.x.x</code> aparece cuando el DHCP no contesta.</p>`,
    points: [['learn', '10, 172.16 a 172.31 y 192.168: privadas.'], ['warn', '169.254: el DHCP no contestó.'], ['check', '127.0.0.1: el propio equipo.']],
    steps: [
      { t: 'Escribe <code>169.254.10.20/16</code> en <b>IP y prefijo</b> y pulsa <b>Cargar</b>. Mira qué tipo marca arriba.', ok: () => iev.has('typed') && kindOf(IP.S.calc.ip) === 'apipa', where: 'bits', focus: '#bcidr' },
      { t: 'Baja hasta <b>¿Qué tipo de dirección es?</b> y marca la columna de cada dirección.', ok: () => CLS1.every((i) => IP.S.ans[i]), where: 'bits', focus: '[data-cls]' },
      { t: 'Pulsa <b>Comprobar</b> y corrige hasta que estén todas bien.', ok: () => iev.has('cls-ok'), where: 'bits', focus: '[data-check-cls]' },
    ],
    quiz: [
      { q: '¿Cuál es privada?', opts: ['172.32.0.10', '172.20.0.10', '192.169.0.10'], a: 1, why: 'El rango privado 172.16.0.0/12 va de 172.16 a 172.31.' },
      { q: 'Tu PC tiene <code>169.254.37.12</code>. ¿Qué pasa?', opts: ['Está perfecto', 'Pidió IP por DHCP y nadie le contestó', 'Tiene IP pública'], a: 1, why: 'Es una dirección de enlace local (APIPA) que el equipo se pone solo. Revisa el cable, la VLAN o el servidor DHCP.' },
    ],
    outro: 'Último paso: hacer todo esto desde el terminal de Linux, como en un servidor sin escritorio.',
  },
  {
    id: 'i8', title: 'La IP en Linux', th: 'build', view: 'term', setup: consola,
    intro: `<p>PC-Lab tiene una <code>169.254.x.x</code>: el DHCP no contestó. Vas a ponerle una IP fija desde el terminal, como se hace en un servidor sin escritorio.</p><p>Ver la configuración no necesita permisos. Cambiarla sí: hay que empezar con <code>sudo</code>.</p>`,
    points: [['build', 'ip a: ver. sudo ip addr: cambiar.'], ['check', 'Siempre con el prefijo: /24.'], ['learn', 'ipcalc te hace las cuentas.']],
    steps: [
      { t: 'Mira la configuración actual: <code>ip a</code>.', ok: () => iev.has('ip-a'), where: 'term', focus: '.sug button' },
      { t: 'Quita la IP de emergencia: <code>sudo ip addr del 169.254.37.12/16 dev eth0</code>.', ok: () => iev.has('ip-del'), where: 'term' },
      { t: 'Pon la buena: <code>sudo ip addr add 192.168.10.40/24 dev eth0</code>.', ok: () => H('pc-lab')?.ip === '192.168.10.40' && H('pc-lab')?.prefix === 24, where: 'term' },
      { t: 'Calcula tu red con <code>ipcalc 192.168.10.40/24</code>.', ok: () => iev.has('ipcalc'), where: 'term' },
      { t: 'Comprueba que ves a PC-B: <code>ping -c 2 192.168.10.50</code>.', ok: () => iev.has('ping-ok'), where: 'term' },
    ],
    quiz: [
      { q: '¿Qué pasa si escribes <code>sudo ip addr add 192.168.10.40 dev eth0</code>, sin el /24?', opts: ['Linux pone /24 solo', 'Linux pone /32: una red de un único equipo, sin vecinos', 'Da error'], a: 1, why: 'Sin prefijo, ip pone /32. El equipo no ve a nadie en su red: hay que indicar siempre el prefijo.' },
    ],
    outro: 'Has visto la IP en bits, la máscara, cuándo dos equipos se ven y cómo configurarla. Los retos te esperan.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'ic1', lvl: 'BÁSICO', title: 'Binario exprés', th: 'bits', view: 'bits', setup: () => S({ drill: { k: 'bin', targets: [172, 31, 200, 7, 255, 96] } }),
    brief: `<p>Forma estos seis números encendiendo bits. Nada de calculadora: suma los valores de los bits que enciendas.</p>`,
    hints: ['Empieza por el bit de 128: si el número es 128 o más, enciéndelo y resta.', '172 = 128 + 32 + 8 + 4.', '96 = 64 + 32.'],
    checks: [['Los seis números en binario', () => iev.has('bin-all')]],
  },
  {
    id: 'ic2', lvl: 'BÁSICO', title: '¿Privada o pública?', th: 'learn', view: 'bits', setup: () => calcAt('172.16.0.1', 12, { drill: { k: 'cls', items: CLS2 } }),
    brief: `<p>Diez direcciones. Di de qué tipo es cada una. Las que llevan prefijo pueden ser la dirección de red o la de broadcast.</p>`,
    hints: ['De 172.16 a 172.31 es privado; 172.15 y 172.32, no.', '192.168 es privado; 192.169, no.', 'Con prefijo, mira si todos los bits de host están a 0 o a 1.'],
    checks: [['Las diez bien clasificadas', () => iev.has('cls-ok')]],
  },
  {
    id: 'ic3', lvl: 'INTERMEDIO', title: '¿Misma red?', th: 'mask', view: 'bits', setup: () => calcAt('192.168.1.10', 25, { drill: { k: 'same', pairs: PAIRS } }),
    brief: `<p>Ocho parejas de direcciones. La primera lleva su prefijo: ¿la segunda está en su misma red?</p><p>Puedes usar la calculadora de arriba, pero intenta hacerlo de cabeza.</p>`,
    hints: ['Con /24 basta con comparar los tres primeros números. Con /8, solo el primero.', 'Con /25 el último octeto se parte en dos: de 0 a 127 y de 128 a 255.', 'Con /26, bloques de 64: 0, 64, 128 y 192. Con /30, bloques de 4.'],
    checks: [['Las ocho parejas bien', () => iev.has('same-ok')]],
  },
  {
    id: 'ic4', lvl: 'INTERMEDIO', title: 'El aula nueva', th: 'star', view: 'lab', setup: nueva,
    brief: `<p>Han montado un aula nueva. La red es <code>192.168.20.0/24</code> y el router ya tiene la <code>192.168.20.1</code>. Los cuatro PCs están sin configurar.</p><p>Configúralos para que se vean entre ellos y salgan a Internet.</p>`,
    hints: ['Pulsa cada PC y rellena su ficha: IP, prefijo y gateway.', 'Valen de 192.168.20.2 a 192.168.20.254: la .1 es del router.', 'El gateway de todos es 192.168.20.1.'],
    checks: [
      ['Los cuatro tienen una IP válida de 192.168.20.0/24', () => endHosts().every((h) => okIn(h.id, '192.168.20.0', 24))],
      ['Ninguna IP repetida', () => endHosts().every((h) => h.ip) && uniqueIps()],
      ['Todos se ven entre ellos', () => allTalk(sceneOf())],
      ['Todos salen a Internet', () => endHosts().every((h) => toWan(h.id))],
    ],
  },
  {
    id: 'ic5', lvl: 'INTERMEDIO', title: 'Nadie se entiende', th: 'broken', view: 'lab', setup: lio,
    brief: `<p>Desde que un becario «arregló» la red del aula, unos equipos se ven y otros no. La red buena es <code>192.168.10.0/24</code> con el router en la <code>.1</code>.</p><p>Hay tres averías de configuración. Encuéntralas y arréglalas.</p>`,
    hints: ['Mira los colores del mapa: cada color es una red distinta para su equipo.', 'Pulsa un equipo: los avisos en rojo de su ficha cuentan qué le pasa.', 'Hay una IP de otra red, una máscara rara y una IP repetida.'],
    checks: [
      ['PC-B está en la red del aula', () => okIn('pc-b', '192.168.10.0', 24)],
      ['PC-C tiene la máscara del aula', () => H('pc-c')?.prefix === 24],
      ['No hay IP repetidas', () => uniqueIps()],
      ['Todos se ven entre ellos', () => allTalk(sceneOf())],
    ],
  },
  {
    id: 'ic6', lvl: 'AVANZADO', title: 'El bloque /26', th: 'save', view: 'lab', setup: bloque,
    brief: `<p>Para el laboratorio de redes te han dado el bloque <code>10.8.4.64/26</code>. El router ya tiene la primera IP útil, <code>10.8.4.65</code>.</p><p>Configura los tres equipos con IP válidas de ese bloque, la máscara correcta y el gateway, y que salgan a Internet.</p>`,
    hints: ['/26 son bloques de 64: este va de 10.8.4.64 a 10.8.4.127.', 'La .64 es la red y la .127 el broadcast: no valen. La .65 es del router.', '/26 = 255.255.255.192. El gateway es 10.8.4.65.'],
    checks: [
      ['Los tres con IP válida de 10.8.4.64/26 y prefijo /26', () => endHosts().every((h) => okIn(h.id, '10.8.4.64', 26))],
      ['Ninguna IP repetida', () => endHosts().every((h) => h.ip) && uniqueIps()],
      ['Todos salen a Internet', () => endHosts().every((h) => toWan(h.id))],
    ],
  },
  {
    id: 'ic7', lvl: 'AVANZADO', title: 'Solo con el teclado', th: 'build', view: 'term', setup: consola,
    brief: `<p>Un servidor sin pantalla gráfica: solo tienes el terminal. PC-Lab tiene una <code>169.254</code> porque el DHCP no contesta.</p><p>Ponle <code>192.168.10.40/24</code> con gateway <code>192.168.10.1</code> y demuestra que llega a Internet haciendo ping a <code>${WAN[0].ip}</code>.</p>`,
    hints: ['Primero quita la 169.254 con sudo ip addr del, indicando su prefijo y dev eth0.', 'sudo ip addr add 192.168.10.40/24 dev eth0', 'El gateway: sudo ip route add default via 192.168.10.1'],
    checks: [
      ['IP 192.168.10.40/24', () => H('pc-lab')?.ip === '192.168.10.40' && H('pc-lab')?.prefix === 24],
      ['Gateway 192.168.10.1', () => H('pc-lab')?.gw === '192.168.10.1'],
      ['Ping a Internet desde el terminal', () => iev.has('ping-wan-ok')],
    ],
  },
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
  { id: 'calc', title: 'Calculadora IPv4', th: 'bits', view: 'bits', desc: 'Cualquier IP y prefijo: red, broadcast, rango, tipo y la operación en bits.', make: () => calcAt('172.16.40.9', 20) },
  { id: 'aula', title: 'Red del aula', th: 'ipnet', view: 'lab', desc: 'Router, tres PCs, un servidor y la impresora. Cambia lo que quieras y prueba con ping.', make: aulaSana },
  {
    id: 'averia', title: 'Avería al azar', th: 'spy', view: 'lab', desc: 'El aula con un fallo de configuración escondido. Cárgalo otra vez para otro.',
    make: () => {
      const s = aulaSana();
      FAULTS[Math.floor(Math.random() * FAULTS.length)](s);
      return s;
    },
  },
  { id: 'binario', title: 'Práctica de binario', th: 'two', view: 'bits', desc: 'Seis números al azar para formar con bits.', make: () => S({ drill: { k: 'bin', targets: randBytes() } }) },
  { id: 'term', title: 'Terminal', th: 'build', view: 'term', desc: 'PC-Lab sin configurar. Practica ip a, ipcalc y sudo ip addr.', make: () => ({ ...consola(), edit: 'all' }) },
];
