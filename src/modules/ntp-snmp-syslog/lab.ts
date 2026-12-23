// Módulo 19: NTP, SNMP y syslog. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, D, allSync } from '../../labs/mon/store.svelte';
import { clone, emit, fire, ask, tick, inTime, dev, NOC_IP, POOL_IP, PC_IP, type MonNet } from '../../engine/mon';
import { net, good, CRED, OTHERS, IDS, type Opt } from '../../labs/mon/scene';

const S = (o: Opt | (() => MonNet)) => (typeof o === 'function' ? o : () => net(o));
const st = () => G.S;
/** ¿llega al NOC un registro de esta gravedad desde este equipo? (sin tocar nada) */
const arrives = (id: string, sev: number) => emit(clone(st()), id, 'daemon', sev, 'prueba').fate === 'ok';
/** ¿están todos los relojes de acuerdo (aunque no sea la hora buena)? */
const agree = (N: MonNet) => N.devs.every((d) => d.sync.ok && Math.abs(d.off - N.devs[2].off) < 1);
/** ¿el NOC puede sondear a todos? */
const pollsAll = (N: MonNet) => OTHERS.every((id) => ask(N, dev(N, id), N.srv.cred[id]).ok);
/** ¿le contesta algún equipo al PC del aula, aunque sepa la community o el usuario? */
const pcReads = (N: MonNet) => OTHERS.some((id) => { const d = dev(N, id)!; return ['public', 'private', d.snmp.ro, d.snmp.rw].some((c) => c && ask(N, d, CRED({ comm: c }), PC_IP).ok) || ask(N, d, { ver: 'v3', comm: '', user: d.snmp.user, pass: d.snmp.pass }, PC_IP).ok; });
const canWrite = (N: MonNet) => OTHERS.some((id) => { const d = dev(N, id)!; return !!d.snmp.rw && d.snmp.ver === 'v2c' && ask(N, d, CRED({ comm: d.snmp.rw }), NOC_IP, true).ok; });
const trapOk = (ev: 'link-down' | 'reboot', id: string) => fire(clone(st()), ev).traps.some((t) => t.dev === id && t.ok);
const laterSync = (days: number) => { const C = clone(st()); tick(C, days * 86400); return C.devs.every((d) => inTime(C, d)); };
const withDay = (o: Opt) => () => { const N = net(o); tick(N, 86400); return N; };

const CAMPUS: Opt = { ntp: 'campus', allow: true, fwNtp: true };
const INC: Opt = { log: 'all', udp: true, ntp: { noc: POOL_IP }, fwNtp: true, allow: true, off: { moodle: 540, 'r-borde': 38, 'sw-core': -360 } };
const BROKEN: Opt = { ...CAMPUS, ntp: { noc: POOL_IP, 'r-borde': NOC_IP, 'sw-core': NOC_IP, moodle: '10.34.0.100', ap: NOC_IP }, log: 'all', udp: false, tcp: true, cred: { 'sw-core': { comm: 'publico' } } };

export const LESSONS: Lesson[] = [
  {
    id: 'n1', title: 'Cada reloj va a su aire', th: 'clock', view: 'lab', setup: S({ term: 'sw-core' }),
    intro: `<p>Cada equipo tiene un reloj, y ninguno es perfecto: el cristal de cuarzo se adelanta o se atrasa unos segundos al día. Al cabo de unas semanas, el switch y el router ya no están de acuerdo.</p><p>¿Y qué más da? Que los <b>registros</b> de cada equipo dicen cuándo pasó cada cosa, y si las horas no cuadran no hay forma de saber qué pasó primero. Además, los <b>certificados</b> (módulo 18), las contraseñas de un solo uso del móvil y la autenticación de Windows fallan si el reloj va mal.</p>`,
    points: [['clock', 'Cada reloj, a su ritmo.'], ['broken', 'Sin pila, vuelve al 2000.'], ['seq', 'Registros sin orden.']],
    steps: [
      { t: 'En el mapa, pulsa el <b>AP de la biblioteca</b>. ¿En qué año cree que está?', ok: () => gev.has('sel-ap'), where: 'lab', focus: '[data-node="ap"]' },
      { t: 'En <b>Pruébalo tú</b>, pulsa <b>Pasar 1 semana</b> y mira cómo se separan los relojes.', ok: () => gev.has('tick-604800'), where: 'lab', focus: '[data-time="604800"]' },
      { t: 'En el <b>Terminal</b> del switch: <code>show clock</code>. El <code>*</code> delante dice que esa hora no es de fiar.', ok: () => gev.has('cmd-show-clock'), where: 'term', focus: '.sug button' },
      { t: 'Cambia al terminal del <b>NOC</b> y escribe <code>date</code>.', ok: () => gev.has('cmd-date'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: '¿Por qué el AP cree que es el año 2000?', opts: ['Tiene un virus', 'Su reloj no tiene pila: al quedarse sin luz se reinicia a una fecha fija', 'Está en otra zona horaria'], a: 1, why: 'Muchos equipos baratos (y las Raspberry Pi) no tienen reloj con batería. Sin NTP, cada arranque vuelve a la fecha de fábrica.' },
      { q: 'El switch se atrasa 2,6 segundos al día. En tres meses, ¿cuánto?', opts: ['Nada, se corrige solo', 'Unos 4 minutos', 'Un día entero'], a: 1, why: '2,6 × 90 ≈ 234 s. Poco por día, mucho al cabo de un tiempo.' },
    ],
    outro: 'Hace falta que todos le pregunten la hora a alguien que la sepa. Eso es NTP.',
  },
  {
    id: 'n2', title: 'Preguntar la hora a Internet', th: 'ntp', view: 'panel', setup: S({ term: 'noc' }),
    intro: `<p><b>NTP</b> (Network Time Protocol, UDP 123) pone en hora un equipo preguntando a un servidor. No basta con «¿qué hora es?»: el paquete tarda en ir y volver, así que NTP apunta cuatro horas (salida, llegada, respuesta, vuelta) y calcula el <b>retraso</b> y el <b>desfase</b>.</p><p>Los servidores se organizan por <b>estratos</b>: stratum 0 es un reloj atómico o un GPS, stratum 1 el servidor conectado a él, stratum 2 el que pregunta al 1… En Internet hay miles en <code>pool.ntp.org</code>. En Linux, el cliente suele ser <b>chrony</b>.</p>`,
    points: [['ntp', 'UDP 123.'], ['tree', 'Estratos: 0, 1, 2…'], ['fw', 'Que el firewall lo deje salir.']],
    steps: [
      { t: 'En <b>Equipos</b>, con el <b>NOC</b> elegido, pon como fuente <code>pool.ntp.org</code> y pulsa Guardar.', ok: () => gev.has('ntp-pool-noc'), where: 'panel', focus: '[data-ntp-pool],[data-ntp-save]' },
      { t: 'No se pone en hora. En el <b>Terminal</b> del NOC: <code>chronyc sources</code>. <code>^?</code> quiere decir que nadie contesta.', ok: () => gev.has('chrony-unreach'), where: 'term', focus: '.sug button' },
      { t: 'El culpable es el firewall. En <b>Equipos</b>, elige el <b>Router de borde</b> y deja salir NTP (UDP 123).', ok: () => st().fw.ntpOut, where: 'panel', focus: '[data-dev="r-borde"],[data-fw-ntp]' },
      { t: 'En el NOC: <code>chronyc tracking</code>. ¿Qué stratum tiene ahora?', ok: () => gev.has('cmd-chronyc-tracking') && D('noc').sync.ok, where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: 'pool.ntp.org es stratum 2. ¿Qué stratum tendrá el NOC?', opts: ['1', '3', '16'], a: 1, why: 'Uno más que su fuente. Stratum 16 significa «no sincronizado».' },
      { q: '¿Por qué NTP manda cuatro marcas de tiempo y no una?', opts: ['Por seguridad', 'Para descontar lo que tarda el paquete en ir y volver', 'Para elegir el servidor más cercano'], a: 1, why: 'Con las cuatro horas calcula el retraso de la red y lo quita del desfase.' },
    ],
    outro: 'El NOC ya sabe la hora. ¿Tienen que salir a Internet todos los demás?',
  },
  {
    id: 'n3', title: 'Un reloj para todo el campus', th: 'tree', view: 'panel', setup: S({ ntp: { noc: POOL_IP }, fwNtp: true, term: 'noc' }),
    intro: `<p>Lo habitual: <b>un</b> servidor del campus (aquí, el NOC) pregunta a Internet, y todos los demás le preguntan a él. Así solo sale una conexión, todos tienen exactamente la misma referencia y, si se cae Internet, siguen de acuerdo entre ellos.</p><p>chrony, por defecto, solo se pone en hora: no da la hora a nadie. Hay que decirle a quién: <code>allow 10.34.0.0/16</code>.</p>`,
    points: [['tree', 'Uno pregunta fuera; el resto, a él.'], ['listen', 'allow en chrony.'], ['ok', 'stratum 4 para todos.']],
    steps: [
      { t: 'En <b>Equipos</b>, elige <b>Moodle</b> y pon como servidor NTP <b>el NOC</b> (<code>10.34.0.10</code>). Lee el motivo de que no funcione.', ok: () => gev.has('ntp-noc-moodle'), where: 'panel', focus: '[data-dev="moodle"],[data-ntp-noc]' },
      { t: 'Vuelve al <b>NOC</b> y marca <b>Dar la hora a la red</b> (<code>allow</code>).', ok: () => st().srv.allow, where: 'panel', focus: '[data-dev="noc"],[data-allow]' },
      { t: 'Haz lo mismo con el <b>switch</b>, el <b>router</b> y el <b>AP</b>: los cinco en hora.', ok: () => allSync() && OTHERS.every((id) => D(id).ntp === NOC_IP), where: 'panel', focus: '[data-dev]' },
      { t: 'En el <b>Terminal</b> del NOC: <code>chronyc clients</code>. Ahí están los que le piden la hora.', ok: () => gev.has('cmd-chronyc-clients'), where: 'term', focus: '.sug button' },
      { t: 'En el <b>Mapa</b>, pulsa <b>Sincronizar (NTP)</b> y mira el camino de cada pregunta.', ok: () => gev.has('ntp-run'), where: 'lab', focus: '#mntp' },
    ],
    quiz: [
      { q: 'Moodle pregunta al NOC, que pregunta a pool.ntp.org (stratum 2). ¿Stratum de Moodle?', opts: ['2', '3', '4'], a: 2, why: 'pool 2 → NOC 3 → Moodle 4.' },
      { q: '¿Qué ganas con que todos pregunten al NOC y no a Internet?', opts: ['Nada, es igual', 'Una sola salida, la misma referencia para todos y seguir de acuerdo aunque caiga Internet', 'Más precisión que un reloj atómico'], a: 1, why: 'Y el firewall solo tiene que dejar salir NTP a un equipo.' },
    ],
    outro: 'Todos en hora. Ahora que sus relojes cuadran, vale la pena juntar sus registros.',
  },
  {
    id: 'n4', title: 'Los registros, en el NOC', th: 'syslog', view: 'lab', setup: S({ ...CAMPUS, term: 'noc' }),
    intro: `<p>Cada equipo escribe lo que le pasa: un cable que se suelta, alguien que entra, un servicio que se cae. Por defecto lo guarda <b>él mismo</b>, y si el equipo se rompe (o alguien que ha entrado borra el rastro), se pierde.</p><p><b>syslog</b> manda cada línea a un servidor central (el <b>colector</b>), normalmente por <b>UDP 514</b>. En el NOC, rsyslog las recibe y guarda las de cada equipo en su fichero.</p>`,
    points: [['syslog', 'Un sitio para todo.'], ['udp', 'UDP 514.'], ['guard', 'Que no se pueda borrar el rastro.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, elige <b>Alguien cambia la configuración del router</b> y pulsa <b>Provocar</b>. El registro se queda en el router.', ok: () => gev.has('local-r-borde'), where: 'lab', focus: '#mev,#mfire' },
      { t: 'En <b>Equipos</b>, en el <b>NOC</b>: marca <b>Escuchar en UDP 514</b>.', ok: () => st().srv.udp, where: 'panel', focus: '[data-dev="noc"],[data-rx-udp]' },
      { t: 'Ahora el <b>Router de borde</b>: mandar registros a <b>el NOC</b> y Guardar.', ok: () => D('r-borde').log.host === NOC_IP, where: 'panel', focus: '[data-dev="r-borde"],[data-log-noc],[data-log-save]' },
      { t: 'Provoca otra vez el cambio de configuración y mira el sobre camino del NOC.', ok: () => gev.has('rx-r-borde'), where: 'lab', focus: '#mfire' },
      { t: 'En el <b>Terminal</b> del NOC: <code>tail /var/log/remote/r-borde.log</code>.', ok: () => gev.has('tail-remote'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: 'El colector no escucha y el router manda por UDP. ¿Qué pasa?', opts: ['El router lo reintenta', 'Se pierde sin que nadie se entere', 'El router guarda la línea hasta que funcione'], a: 1, why: 'UDP no confirma nada. Para no perder líneas se usa TCP (o RELP), con cola.' },
      { q: '¿Para qué sirve juntar los registros en un servidor?', opts: ['Para ahorrar disco en los equipos', 'Para buscarlos en un sitio, cruzarlos y que no los borre quien entre en un equipo', 'Es obligatorio en syslog'], a: 1, why: 'Además, el colector puede avisar cuando aparece algo grave.' },
    ],
    outro: 'Llegan registros. Pero no todos importan igual.',
  },
  {
    id: 'n5', title: 'Gravedad: de 0 a 7', th: 'filter', view: 'logs',
    setup: withDay({ ...CAMPUS, udp: true, log: { 'r-borde': { level: 5 }, 'sw-core': { level: 7 }, moodle: { level: 3 }, ap: { level: 5 } }, term: 'moodle' }),
    intro: `<p>Cada línea de syslog lleva una <b>gravedad</b> (severity), de <b>0</b> (emergencia: el sistema no sirve) a <b>7</b> (depuración). Por el medio: 3 error, 4 aviso (warning), 5 notificación, 6 información.</p><p>Y una <b>facility</b>: quién lo escribe (<code>kern</code>, <code>auth</code>, <code>daemon</code>, <code>local7</code> para los equipos de red…). En cada equipo se elige hasta qué gravedad se manda: poco y te pierdes cosas; todo y el colector se llena de ruido.</p>`,
    points: [['warn', '0 grave, 7 ruido.'], ['filter', 'Filtrar al mandar.'], ['scan', 'Filtrar al buscar.']],
    steps: [
      { t: 'En <b>Registros</b>, pon la gravedad <b>hasta 4 warning</b>. Casi todo era ruido del switch (7, depuración).', ok: () => gev.has('logs-sev-4'), where: 'logs', focus: '[data-lf-sev]' },
      { t: 'En <b>Pruébalo tú</b> (Mapa), provoca <b>Contraseñas fallidas por SSH en Moodle</b>. Moodle escribe 5 líneas; ¿cuántas llegan?', ok: () => gev.has('filtered-moodle'), where: 'lab', focus: '#mev,#mfire' },
      { t: 'En <b>Equipos</b>, Moodle: que mande hasta <b>6 info</b>.', ok: () => D('moodle').log.level >= 6 && D('moodle').log.host === NOC_IP, where: 'panel', focus: '[data-dev="moodle"],[data-log-level],[data-log-save]' },
      { t: 'Provócalo otra vez: ahora llegan los cuatro <code>Failed password</code> (gravedad 6).', ok: () => gev.has('rx-moodle-6'), where: 'lab', focus: '#mfire' },
      { t: 'Y el switch, que deje de mandar depuración: hasta <b>6 info</b> como mucho.', ok: () => D('sw-core').log.level <= 6 && D('sw-core').log.host === NOC_IP, where: 'panel', focus: '[data-dev="sw-core"],[data-log-level],[data-log-save]' },
    ],
    quiz: [
      { q: '¿Cuál es más grave?', opts: ['7 debug', '4 warning', '2 crit'], a: 2, why: 'Al revés de lo que parece: cuanto más bajo, más grave.' },
      { q: 'Un equipo manda «hasta 4». ¿Llega una línea de gravedad 6?', opts: ['Sí', 'No', 'Solo por TCP'], a: 1, why: 'Manda las de 0 a 4. La de 6 se queda en el equipo.' },
    ],
    outro: 'Ya llega lo que importa. Toca usarlo para averiguar algo.',
  },
  {
    id: 'n6', title: '¿Qué pasó primero?', th: 'seq', view: 'logs', setup: S({ ...INC, term: 'noc' }),
    intro: `<p>Lunes por la mañana: alguien ha apagado el puerto Gi0/24 del switch. El colector tiene registros de tres equipos, y la pregunta es la de siempre: <b>¿qué pasó primero?</b></p><p>Los registros se ordenan por la hora que pone <b>cada equipo</b>. Si sus relojes no están de acuerdo, el orden miente: la causa puede aparecer <b>después</b> del efecto.</p>`,
    points: [['seq', 'Ordenar por hora.'], ['clock', 'La de cada equipo.'], ['ntp', 'NTP antes que nada.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b> (Mapa), provoca <b>El incidente</b>. Luego mira en <b>Registros</b> las líneas resaltadas: ¿qué pasó primero?', ok: () => gev.has('inc'), where: 'lab', focus: '#mev,#mfire' },
      { t: 'En <b>Registros</b>, ordena por <b>cuándo llegó al NOC</b>. Ahora el orden cambia.', ok: () => gev.has('logs-by-rx'), where: 'logs', focus: '[data-lf-by]' },
      { t: 'El NOC ya está en hora. En <b>Equipos</b>, pon a Moodle, el router, el switch y el AP a preguntar la hora al NOC.', ok: () => allSync(), where: 'panel', focus: '[data-dev],[data-ntp-noc]' },
      { t: 'Provoca <b>El incidente</b> otra vez y míralo ordenado por la hora de cada equipo.', ok: () => gev.has('inc-ordered') && gev.has('inc-synced'), where: 'lab', focus: '#mev,#mfire' },
    ],
    quiz: [
      { q: 'Con los relojes bien, ¿qué pasó primero?', opts: ['Se cayó Gi0/24', 'Alguien entró en Moodle desde 45.155.205.9, y desde Moodle saltó al router', 'Cambiaron el router desde la consola'], a: 1, why: 'Entró por SSH en Moodle (Accepted password), desde Moodle (10.34.1.10) entró al router y, al final, cayó el puerto.' },
      { q: 'Ordenar por la hora de llegada al NOC, ¿lo arregla siempre?', opts: ['Sí', 'No: por UDP pueden llegar tarde o desordenados, y los que se guardan y se mandan después llegan todos juntos', 'Solo con TCP'], a: 1, why: 'Sirve como pista, pero lo bueno es que cada equipo ponga la hora correcta.' },
    ],
    outro: 'Sin NTP, los registros cuentan otra historia. Ahora, a preguntar a los equipos cómo están.',
  },
  {
    id: 'n7', title: 'SNMP: preguntar a los equipos', th: 'snmp', view: 'dash', setup: S({ ...CAMPUS, log: 'all', udp: true, cred: { ap: { comm: 'publico' } }, term: 'noc' }),
    intro: `<p><b>SNMP</b> (UDP 161) deja a un <b>gestor</b> (el NOC) preguntar a los <b>agentes</b> (los equipos) por su estado: cuánto llevan encendidos, sus interfaces, el tráfico, la CPU.</p><p>Cada dato tiene un <b>OID</b>, una dirección en un árbol: <code>1.3.6.1.2.1.1.3.0</code> es <code>sysUpTime</code>. Las <b>MIB</b> les ponen nombre. En SNMPv2c, el gestor se identifica con una <b>community</b>, que es como una contraseña… que viaja sin cifrar.</p>`,
    points: [['snmp', 'Gestor y agentes.'], ['tree', 'OID y MIB.'], ['mute', 'Community mal: silencio.']],
    steps: [
      { t: 'En <b>Monitoreo</b>, pulsa <b>Sondear ahora</b>. Uno no contesta.', ok: () => gev.has('poll') || gev.has('dash-poll'), where: 'dash', focus: '[data-poll]' },
      { t: 'En el <b>Terminal</b> del NOC: <code>snmpget -v2c -c public 10.34.0.2 sysUpTime.0</code>.', ok: () => gev.has('noc-snmpget-ok'), where: 'term', focus: '.sug button' },
      { t: 'Recorre las interfaces del switch: <code>snmpwalk -v2c -c public 10.34.0.2 ifDescr</code>.', ok: () => gev.has('snmpwalk-ifDescr'), where: 'term', focus: '.sug button' },
      { t: 'El AP no contesta porque el NOC le pregunta con <code>publico</code>. Arréglalo en <b>Equipos</b> → NOC → la tabla de SNMP.', ok: () => !!st().srv.last.ap?.ok, where: 'panel', focus: '[data-cred="ap"]' },
    ],
    quiz: [
      { q: 'Preguntas con una community equivocada. ¿Qué contesta el agente?', opts: ['«Community incorrecta»', 'Nada: Timeout', 'Los datos igualmente'], a: 1, why: 'SNMPv2c descarta la petición sin avisar. Un Timeout puede ser community, ACL, firewall o equipo apagado.' },
      { q: '¿Qué es <code>1.3.6.1.2.1.1.3.0</code>?', opts: ['Una IP', 'Un OID: sysUpTime, cuánto lleva encendido', 'Una versión de SNMP'], a: 1, why: 'Los OID son ramas del árbol de la MIB. Las MIB les dan nombre.' },
    ],
    outro: 'Una lectura sola dice poco. Repetida cada 5 minutos, da gráficas.',
  },
  {
    id: 'n8', title: 'Contadores y gráficas', th: 'sum', view: 'dash', setup: S({ ...CAMPUS, log: 'all', udp: true, term: 'noc' }),
    intro: `<p>Las interfaces no dicen «voy a 200 Mbps». Dicen cuántos <b>bytes</b> han recibido desde que arrancaron: un <b>contador</b> que solo sube. El gestor lo lee cada 5 minutos, resta, multiplica por 8 y divide por los segundos: eso es la velocidad media.</p><p>Ojo con el tamaño: <code>ifInOctets</code> es de 32 bits y vuelve a cero al llegar a 4 GB (a 1 Gbps, en 34 segundos). Para enlaces rápidos se usa <code>ifHCInOctets</code>, de 64 bits.</p>`,
    points: [['sum', 'Contador: solo sube.'], ['snmp', 'Resta y divide.'], ['loop', '32 bits: da la vuelta.']],
    steps: [
      { t: 'En el NOC: <code>snmpget -v2c -c public 10.34.0.1 ifHCInOctets.1</code>: los bytes que han entrado de Internet.', ok: () => gev.has('snmpget-ifHCInOctets'), where: 'term', focus: '.sug button' },
      { t: 'Compara con el de 32 bits: <code>snmpget -v2c -c public 10.34.0.1 ifInOctets.1</code>. ¿Por qué es mucho más pequeño?', ok: () => gev.has('snmpget-ifInOctets'), where: 'term', focus: '.sug button' },
      { t: 'En <b>Pruébalo tú</b>, pulsa <b>Pasar 1 día</b> y mira la gráfica en <b>Monitoreo</b>.', ok: () => gev.has('tick-86400') && st().srv.samples.length > 10, where: 'dash', focus: '[data-time="86400"]' },
    ],
    quiz: [
      { q: 'Dos lecturas, 300 s entre ellas, el contador subió 7 500 000 000 bytes. ¿Velocidad media?', opts: ['25 Mbps', '200 Mbps', '7,5 Gbps'], a: 1, why: '7,5e9 × 8 / 300 = 200e6 bits/s.' },
      { q: '¿Por qué en un enlace de 1 Gbps se usa ifHCInOctets?', opts: ['Es más preciso', 'El de 32 bits da la vuelta en segundos y entre dos lecturas no sabes cuántas', 'Es obligatorio en SNMPv3'], a: 1, why: '2³² bytes son 4,29 GB: a 1 Gbps, unos 34 s. Con 64 bits, siglos.' },
    ],
    outro: 'Preguntar cada 5 minutos está bien para gráficas. Para enterarse de una caída, es lento.',
  },
  {
    id: 'n9', title: 'Traps: que avise el equipo', th: 'bell', view: 'lab', setup: S({ ...CAMPUS, log: 'all', udp: true, term: 'sw-core' }),
    intro: `<p>Sondear tiene un problema: si un enlace se cae justo después de una pregunta, no te enteras hasta la siguiente. Por eso los agentes pueden mandar un <b>trap</b> (UDP 162) en cuanto pasa algo: <code>linkDown</code>, <code>linkUp</code>, <code>coldStart</code> (acabo de arrancar)…</p><p>Lo normal es usar las dos cosas: sondeo para las gráficas y para saber si un equipo sigue vivo, y traps para enterarse al momento.</p>`,
    points: [['bell', 'El agente avisa.'], ['udp', 'UDP 162.'], ['clock', 'Sin esperar al sondeo.']],
    steps: [
      { t: 'Provoca <b>Se cae el enlace Gi0/12 del switch</b>. En <b>Monitoreo</b>, ¿hay alguna alerta?', ok: () => gev.has('ev-link-down'), where: 'lab', focus: '#mev,#mfire' },
      { t: 'Pulsa <b>Pasar 1 hora</b>: al siguiente sondeo aparece, 5 minutos tarde.', ok: () => gev.has('tick-3600'), where: 'lab', focus: '[data-time="3600"]' },
      { t: 'En el <b>Terminal</b> del switch, configura los traps: <code>configure terminal</code>, <code>snmp-server host 10.34.0.10 version 2c public</code>, <code>end</code>. (O en <b>Equipos</b>.)', ok: () => D('sw-core').snmp.trap === NOC_IP, where: 'term', focus: '.sug button' },
      { t: 'Provoca <b>Vuelve el enlace Gi0/12</b>: el trap llega al momento.', ok: () => gev.has('trap-sw-core'), where: 'lab', focus: '#mev,#mfire' },
    ],
    quiz: [
      { q: '¿Quién empieza la conversación en un trap?', opts: ['El gestor', 'El agente', 'El colector de syslog'], a: 1, why: 'Al revés que un GET: el equipo avisa sin que le pregunten.' },
      { q: 'Un trap viaja por UDP y se pierde. ¿Cómo te enteras?', opts: ['No te enteras nunca', 'Al siguiente sondeo', 'El agente lo repite siempre'], a: 1, why: 'Por eso se combinan. (Los INFORM de SNMPv2c sí piden confirmación.)' },
    ],
    outro: 'Todo funciona. Falta lo más importante: que nadie más pueda hacer lo mismo.',
  },
  {
    id: 'n10', title: 'SNMP sin puertas abiertas', th: 'guard', view: 'term', setup: S({ ...CAMPUS, log: 'all', udp: true, term: 'pc' }),
    intro: `<p>Las communities de fábrica son <code>public</code> (leer) y <code>private</code> (escribir), y muchos equipos se quedan así. Cualquiera de la red puede leer su configuración, su versión (y buscar sus fallos conocidos)… y con <code>private</code>, cambiarla.</p><p>Las defensas: <b>SNMPv3</b> (usuario, contraseña y cifrado), una <b>ACL</b> para que solo conteste al NOC, y nada de escritura si no hace falta.</p>`,
    points: [['spy', 'public y private.'], ['lock', 'SNMPv3: authPriv.'], ['guard', 'ACL: solo el NOC.']],
    steps: [
      { t: 'Desde el <b>PC del aula</b>: <code>snmpwalk -v2c -c public 10.34.0.2</code>. El switch le cuenta todo.', ok: () => gev.has('pc-snmpwalk-ok'), where: 'term', focus: '.sug button' },
      { t: 'Peor: <code>snmpset -v2c -c private 10.34.0.2 sysName.0 s pwned</code>.', ok: () => gev.has('pc-snmpset-ok'), where: 'term', focus: '.sug button' },
      { t: 'En <b>Equipos</b>, el <b>switch</b>: SNMPv3 (usuario <code>noc</code>, una contraseña de 8 o más) y <b>Solo contestar a</b> el NOC. Guardar.', ok: () => D('sw-core').snmp.ver === 'v3' && D('sw-core').snmp.acl === NOC_IP, where: 'panel', focus: '[data-dev="sw-core"],[data-snmp-ver]' },
      { t: 'Ahora el NOC tampoco puede. En <b>Equipos</b> → NOC, pon para el switch la versión v3 con el mismo usuario y contraseña.', ok: () => !!st().srv.last['sw-core']?.ok && D('sw-core').snmp.ver === 'v3', where: 'panel', focus: '[data-cred="sw-core"]' },
      { t: 'Vuelve al PC del aula y repite el <code>snmpwalk</code>.', ok: () => gev.has('pc-snmpwalk-fail') && D('sw-core').snmp.acl === NOC_IP, where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: '¿Qué protege SNMPv3 con authPriv que no protege v2c?', opts: ['Nada, es más rápido', 'Usuario y contraseña de verdad, y el contenido cifrado', 'Solo cambia el puerto'], a: 1, why: 'En v2c la community viaja en claro: cualquiera con tcpdump en el camino la ve.' },
      { q: 'El switch solo contesta al NOC (ACL). ¿Sigue haciendo falta cambiar public?', opts: ['No', 'Sí: alguien puede falsificar la IP de origen en UDP, y la community sigue viajando en claro', 'Solo si hay Wi-Fi'], a: 1, why: 'Las defensas se suman: ACL, community difícil (o mejor v3) y nada de escritura.' },
    ],
    outro: 'La hora, los registros y el estado de cada equipo, en un solo sitio, y sin dejar puertas abiertas: eso es una sala de monitoreo.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Todos en hora', th: 'ntp', view: 'panel',
    brief: '<p>Ningún equipo tiene NTP. Haz que los cinco estén en hora, con el NOC preguntando a <code>pool.ntp.org</code> y el resto al NOC (solo el NOC sale a Internet).</p>',
    hints: ['El NOC: pool.ntp.org.', 'Mira el firewall del router.', 'chrony solo da la hora si tiene «allow».'],
    setup: S({}),
    checks: [
      ['El NOC, en hora desde pool.ntp.org', () => D('noc').ntp === POOL_IP && inTime(st(), D('noc'))],
      ['Los cinco en hora', () => allSync()],
      ['Los demás preguntan al NOC', () => OTHERS.every((id) => D(id).ntp === NOC_IP)],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Todos los avisos al NOC', th: 'syslog', view: 'panel',
    brief: '<p>Haz que los avisos (gravedad 4, warning) y todo lo más grave de los cuatro equipos lleguen al NOC. Pero sin ruido: nadie manda depuración (7).</p>',
    hints: ['El NOC tiene que escuchar.', 'Cada equipo: el NOC, hasta 4, 5 o 6.'],
    setup: S({ ...CAMPUS, log: { 'sw-core': { level: 7 } } }),
    checks: [
      ['Los warning de los cuatro llegan', () => OTHERS.every((id) => arrives(id, 4))],
      ['Lo grave (error) también', () => OTHERS.every((id) => arrives(id, 3))],
      ['Nadie manda depuración', () => OTHERS.every((id) => !arrives(id, 7))],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Sin salida a Internet', th: 'fw', view: 'panel',
    brief: '<p>La política del campus no deja sacar NTP a Internet, y el firewall <b>se queda cerrado</b>. Aun así, los cinco equipos tienen que estar <b>de acuerdo</b> en la hora (aunque no sea exacta), para que los registros cuadren.</p>',
    hints: ['Todos preguntan al NOC.', 'Sin fuente, chrony no da la hora... salvo que se lo digas: local stratum.'],
    setup: S({ term: 'noc' }),
    checks: [
      ['Los cuatro sincronizados con el NOC', () => OTHERS.every((id) => D(id).sync.ok && D(id).ntp === NOC_IP)],
      ['Los cinco relojes, a menos de un segundo entre ellos', () => agree(st())],
      ['El firewall sigue cerrado', () => !st().fw.ntpOut],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Tres averías', th: 'scan', view: 'dash',
    brief: '<p>La sala de monitoreo no ve nada bien: no llega ningún registro, el switch no contesta a SNMP y Moodle no está en hora. Hay <b>tres</b> errores de configuración, uno por cada cosa.</p>',
    hints: ['¿Cómo mandan los equipos y cómo escucha el NOC?', 'Compara la community del agente con la que usa el NOC.', 'chronyc sources en Moodle.'],
    setup: S(BROKEN),
    checks: [
      ['Los registros de los cuatro llegan al NOC', () => OTHERS.every((id) => arrives(id, 3))],
      ['El NOC sondea a los cuatro', () => pollsAll(st())],
      ['Los cinco en hora', () => allSync()],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Que avise al momento', th: 'bell', view: 'panel',
    brief: '<p>Que el NOC se entere <b>en el momento</b> de que se cae un enlace del switch y de que el AP se ha reiniciado. Y que el AP, después de reiniciarse, no se quede en el año 2000.</p>',
    hints: ['Traps al NOC en el switch y en el AP.', 'El AP no tiene NTP.'],
    setup: S({ ...CAMPUS, ntp: { noc: POOL_IP, 'r-borde': NOC_IP, 'sw-core': NOC_IP, moodle: NOC_IP }, log: 'all', udp: true }),
    checks: [
      ['Caída de un enlace del switch: trap en el NOC', () => trapOk('link-down', 'sw-core')],
      ['Reinicio del AP: trap en el NOC', () => trapOk('reboot', 'ap')],
      ['El AP, tras reiniciarse, en hora', () => { const C = clone(st()); fire(C, 'reboot'); return inTime(C, dev(C, 'ap')!); }],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'SNMP blindado', th: 'lock', view: 'panel',
    brief: '<p>Los cuatro equipos contestan a cualquiera con <code>public</code>, y el switch y el router dejan escribir con <code>private</code>. Haz que desde el PC del aula no se pueda leer <b>nada</b> (ni sabiendo la contraseña), que nadie pueda escribir, y que el NOC siga viéndolo todo.</p>',
    hints: ['Solo contestar al NOC (ACL), en los cuatro.', 'Quita las communities de escritura (o pasa a SNMPv3).', 'Lo que cambies en un agente, cámbialo en el NOC.'],
    setup: S({ ...CAMPUS, log: 'all', udp: true, term: 'pc' }),
    checks: [
      ['Desde el PC del aula, nadie contesta', () => !pcReads(st())],
      ['Nadie deja escribir', () => !canWrite(st())],
      ['El NOC sondea a los cuatro', () => pollsAll(st())],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'La sala completa', th: 'build', view: 'panel',
    brief: '<p>Desde cero: los cinco en hora (por el NOC), los registros de warning para arriba de los cuatro en el NOC, el NOC sondeando a todos sin que el PC del aula pueda leer nada, y el trap de caída de enlace del switch. Y dentro de un mes, todos siguen en hora.</p>',
    hints: ['Primero la hora: pool, firewall, allow, todos al NOC.', 'Luego syslog; luego SNMP (ACL y traps).'],
    setup: S({}),
    checks: [
      ['Los cinco en hora, por el NOC', () => allSync() && OTHERS.every((id) => D(id).ntp === NOC_IP)],
      ['Los warning de los cuatro, en el NOC', () => OTHERS.every((id) => arrives(id, 4))],
      ['El NOC sondea a todos y el PC no lee nada', () => pollsAll(st()) && !pcReads(st())],
      ['Trap de caída de enlace del switch', () => trapOk('link-down', 'sw-core')],
      ['Dentro de un mes, igual', () => laterSync(30)],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'caos', title: 'Cada uno a su aire', th: 'clock', desc: 'Sin NTP, sin syslog central y con SNMP de fábrica. Como recién instalado.', make: S({}) },
  { id: 'bien', title: 'Sala bien montada', th: 'guard', desc: 'NTP desde el NOC, todos los registros en el NOC, SNMPv3 con ACL y traps.', make: S(() => good()) },
  { id: 'incidente', title: 'El incidente', th: 'seq', view: 'logs', desc: 'Los registros llegan, pero los relojes no cuadran. Provoca el incidente y míralo.', make: S(INC) },
  { id: 'sin-internet', title: 'NTP bloqueado', th: 'fw', desc: 'El NOC no puede preguntar a Internet: el firewall corta UDP 123.', make: S({ ntp: 'campus', allow: true, log: 'all', udp: true }) },
  { id: 'snmp-abierto', title: 'SNMP de fábrica', th: 'spy', view: 'term', desc: 'public y private en todos, sin ACL. Pruébalo desde el PC del aula.', make: S({ ...CAMPUS, log: 'all', udp: true, term: 'pc' }) },
  { id: 'rota', title: 'Tres averías', th: 'scan', view: 'dash', desc: 'rsyslog escucha por TCP y todos mandan por UDP, una community mal escrita y un servidor NTP que no existe.', make: S(BROKEN) },
];
void IDS;
