// Módulo 19: NTP, SNMP y syslog. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, glyph, INK, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, GREY } from '../../kit/diagram';

const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string; h?: number; s?: number } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${o.h ?? 30}" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` + G.t(x + w / 2, y + (o.h ?? 30) / 2 + 4.5, nb(t), { f: FONT.m, s: o.s ?? 11.5, w: 700, c: o.c ?? INK });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 11) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c || '#e6e1d6' })).join('');
const tbl = (x: number, y: number, ws: number[], rows: string[][], o: { hi?: number[]; bad?: number[]; h?: number; s?: number } = {}) =>
  rows
    .map((r, i) =>
      r
        .map((t, j) => {
          const x0 = x + ws.slice(0, j).reduce((a, b) => a + b, 0);
          const head = i === 0;
          const hi = o.hi?.includes(i);
          const bad = o.bad?.includes(i);
          return cell(x0, y + i * (o.h ?? 28), ws[j], t, { h: o.h ?? 28, s: o.s, fill: head ? DARK : hi ? ACC_T : bad ? '#fbeaea' : SHEET, st: hi ? ACC : bad ? BAD : LINE, c: head ? '#fff' : hi ? ACC_D : bad ? BAD : INK });
        })
        .join(''),
    )
    .join('');
const note = (y: number, t: string, c = INK) => G.t(320, y, t, { s: 12.5, w: 700, c });
const sub = (y: number, t: string) => G.t(320, y, t, { s: 12, c: SOFT });
const box = (x: number, y: number, w: number, t: string, s?: string, st = LINE) => G.box(x, y, w, s ? 44 : 34, s ? [t, s] : t, { s: 12, mono2: true, st });
const lanes = (xs: [number, string][], y0: number, y1: number) => xs.map(([x, t]) => G.t(x, y0, t, { s: 12.5, w: 700, c: INK }) + `<path d="M${x} ${y0 + 10}V${y1}" stroke="${LINE}" stroke-width="2" stroke-dasharray="4 4"/>`).join('');
const dark = (x: number, y: number, w: number, t: string, s = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="44" rx="9" fill="${DARK}"/>` + G.t(x + w / 2, y + (s ? 20 : 27), t, { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) + (s ? G.t(x + w / 2, y + 35, nb(s), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '');
const card = (x: number, y: number, w: number, h: number, t: string, s: string, c: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${SHEET}" stroke="${c}" stroke-width="2"/>` + G.t(x + w / 2, y + 30, t, { s: 14, w: 700, c }) + G.t(x + w / 2, y + 54, s, { s: 11.5, c: SOFT });

const DG: Record<string, () => string> = {
  hora: () =>
    G.svg(226, 'Qué se rompe cuando los relojes no están de acuerdo: los registros, los certificados, el inicio de sesión de Windows y los códigos de un solo uso',
      card(20, 20, 140, 84, 'registros', 'el orden miente', WARN) + card(176, 20, 140, 84, 'certificados', '«aún no vale»', BAD) + card(332, 20, 140, 84, 'Kerberos (AD)', 'más de 5 min: fuera', BAD) + card(488, 20, 140, 84, 'códigos 2FA', 'cambian cada 30 s', WARN) +
      note(148, 'Muchas cosas comparan la hora de dos equipos.') +
      sub(172, 'Un reloj que va mal no da error: da resultados raros, y cuesta encontrar por qué.') +
      sub(196, 'Y para investigar algo, hay que saber qué pasó antes y qué después.')),
  deriva: () => {
    const X = (d: number) => 60 + d * 12.5;
    const Y = (s: number) => 110 - s * 0.85;
    const ln = (rate: number, c: string, lab: string) => G.w([[X(0), Y(0)], [X(35), Y(rate * 35)]], c, { sw: 2.6 }) + G.t(X(35) + 8, Y(rate * 35) + 4, lab, { s: 11.5, w: 700, c, a: 'start' });
    return G.svg(250, 'Tres relojes que se desvían: uno se adelanta 1,8 segundos al día, otro se atrasa 2,6, y sin NTP la diferencia crece cada semana',
      `<path d="M${X(0)} 20V200M${X(0)} ${Y(0)}H${X(35)}" fill="none" stroke="${LINE}" stroke-width="1.5"/>` +
      ln(1.8, ACC, 'router +1,8 s/día') + ln(-2.6, BAD, 'switch −2,6 s/día') + ln(0.9, OK, 'NOC +0,9 s/día') +
      G.t(X(0) - 8, Y(0) + 4, '0 s', { f: FONT.m, s: 11, c: SOFT, a: 'end' }) + G.t(X(35), 214, '5 semanas', { f: FONT.m, s: 11, c: SOFT, a: 'end' }) + G.t(X(0), 214, 'hoy', { f: FONT.m, s: 11, c: SOFT, a: 'start' }) +
      sub(238, 'Un cristal de cuarzo normal se desvía 20 a 50 ppm: unos segundos al día, según la temperatura.'));
  },
  utc: () =>
    G.svg(232, 'Hora local y UTC: el mismo instante se escribe distinto en cada zona; lo seguro es guardar en UTC o con la zona',
      tbl(40, 16, [190, 180, 190], [['escrito', 'zona', 'en UTC'], ['10:03:11', '¿cuál?', '¿?'], ['10:03:11 -05:00', 'Cuba (CST)', '15:03:11'], ['2026-12-22T15:03:11Z', 'UTC', '15:03:11']], { bad: [1], hi: [3], h: 32 }) +
      note(170, 'NTP da la hora en UTC. La zona horaria la pone cada equipo.') +
      sub(194, 'Un registro sin zona no se puede comparar con otro de otro país (o del cambio de hora).') +
      sub(216, 'syslog moderno (RFC 5424) escribe la fecha completa con su zona.')),
  ntp: () =>
    G.svg(298, 'Una consulta NTP: el cliente apunta cuándo sale (t1), el servidor cuándo llega (t2) y cuándo contesta (t3), y el cliente cuándo vuelve (t4)',
      lanes([[150, 'Cliente (Moodle)'], [490, 'Servidor (NOC)']], 26, 250) +
      G.w([[150, 66], [490, 110]], ACC, { sw: 2.2, m: true }) + G.t(320, 78, 'petición, UDP 123', { f: FONT.m, s: 11, w: 700, c: ACC }) +
      G.w([[490, 150], [150, 200]], OK, { sw: 2.2, m: true }) + G.t(320, 166, 'respuesta: t1, t2 y t3', { f: FONT.m, s: 11, w: 700, c: OK }) +
      code(138, 70, 't1', { a: 'end', w: 700 }) + code(502, 114, 't2', { w: 700 }) + code(502, 154, 't3', { w: 700 }) + code(138, 204, 't4', { a: 'end', w: 700 }) +
      note(278, 'Con cuatro horas, el cliente sabe cuánto tarda el viaje y cuánto va desfasado.')),
  calculo: () =>
    G.svg(262, 'El cálculo de NTP con un ejemplo: el retraso es 24 ms y el desfase, casi 5 segundos de atraso',
      tbl(30, 16, [120, 180, 280], [['marca', 'hora', 'la mide'], ['t1', '10:00:00.000', 'el cliente, al salir'], ['t2', '10:00:05.010', 'el servidor, al llegar'], ['t3', '10:00:05.011', 'el servidor, al contestar'], ['t4', '10:00:00.025', 'el cliente, al volver']], { h: 28 }) +
      code(40, 176, 'retraso = (t4 − t1) − (t3 − t2) = 25 − 1 = 24 ms', { s: 12.5, w: 700, c: ACC_D }) +
      code(40, 202, 'desfase = ((t2 − t1) + (t3 − t4)) / 2 = 4,998 s', { s: 12.5, w: 700, c: BAD }) +
      sub(242, 'El cliente va casi 5 s atrasado. Supone que la ida y la vuelta tardan lo mismo.')),
  estratos: () =>
    G.svg(272, 'Los estratos de NTP: el reloj atómico o GPS es stratum 0, su servidor stratum 1, y cada nivel suma uno hasta los equipos del campus',
      ([['stratum 0', 'reloj atómico, GPS', OK], ['stratum 1', 'servidor pegado a él', OK], ['stratum 2', 'pool.ntp.org', ACC], ['stratum 3', 'el NOC', ACC], ['stratum 4', 'switch, router, Moodle, AP', INK]] as [string, string, string][])
        .map(([t, s, c], i) => box(30 + i * 22, 8 + i * 46, 250, t, s, c)).join('') +
      G.hand(400, 80, ['cada salto', 'suma uno'], ACC_D, { a: 'start' }) +
      G.hand(400, 160, ['16 =', 'no sincronizado'], BAD, { a: 'start' }) +
      sub(262, 'Más stratum no es peor hora: es más saltos. Un 3 bien conectado va de sobra.')),
  campus: () =>
    G.svg(262, 'NTP en el campus: solo el NOC pregunta a Internet a través del firewall, y todos los equipos le preguntan a él',
      box(20, 30, 150, 'pool.ntp.org', 'stratum 2', OK) + dark(240, 26, 150, 'firewall', 'deja UDP 123 al NOC') + dark(460, 26, 160, 'NOC (chrony)', 'stratum 3, allow') +
      G.w([[388, 48], [458, 48]], ACC, { sw: 2.2, m: true }) + G.w([[238, 48], [170, 52]], ACC, { sw: 2.2, m: true }) +
      ([['switch', 360], ['router', 430], ['Moodle', 500], ['AP', 570]] as [string, number][]).map(([t, x]) => box(x - 32, 140, 64, t) + G.w([[x, 138], [540, 72]], LINE, { sw: 1.5, m: true })).join('') +
      note(214, 'Una sola salida a Internet. Todos con la misma referencia.') +
      sub(238, 'Si cae Internet, siguen de acuerdo entre ellos: lo que importa para los registros.')),
  'slew-step': () => {
    const X = (t: number) => 60 + t * 50;
    return G.svg(250, 'Dos formas de corregir el reloj: de golpe (step) o poco a poco (slew), que no hace saltar la hora hacia atrás',
      `<path d="M${X(0)} 30V170H${X(10.6)}" fill="none" stroke="${LINE}" stroke-width="1.5"/>` +
      G.w([[X(0), 150], [X(3), 150], [X(3), 60], [X(10), 60]], BAD, { sw: 2.6 }) + G.t(X(3) + 8, 100, 'step: salta', { s: 12, w: 700, c: BAD, a: 'start' }) +
      G.w([[X(0), 156], [X(3), 156], [X(10), 66]], OK, { sw: 2.6 }) + G.t(X(7.2), 132, 'slew: acelera un poco', { s: 12, w: 700, c: OK, a: 'start' }) +
      G.t(X(0) - 6, 64, 'bien', { s: 11, c: SOFT, a: 'end' }) + G.t(X(0) - 6, 154, 'mal', { s: 11, c: SOFT, a: 'end' }) +
      note(204, 'chrony: «makestep 1 3» salta solo en los tres primeros ajustes; luego, poco a poco.') +
      sub(228, 'Saltar hacia atrás confunde a bases de datos y registros: por eso, una vez en marcha, slew.'));
  },
  chrony: () =>
    G.svg(262, 'La configuración de chrony en el NOC y lo que enseña chronyc sources',
      darkCode(20, 14, 290, [['# /etc/chrony/chrony.conf', '#8e95a1'], ['pool pool.ntp.org iburst', '#ffd27a'], ['makestep 1 3'], ['allow 10.34.0.0/16', '#9fc3ff'], ['local stratum 10', '#9fe0b5']], 11.5) +
      G.hand(330, 46, ['de dónde saca la hora'], ACC_D, { a: 'start' }) + G.hand(330, 86, ['a quién se la da'], ACC_D, { a: 'start' }) + G.hand(330, 110, ['si se queda sin fuente'], OK, { a: 'start' }) +
      darkCode(20, 146, 600, [['MS Name/IP address    Stratum Poll Reach LastRx Last sample'], ['^* 203.0.113.123            2   6   377    35   +412us[ +12us] +/- 9ms', '#9fe0b5']], 11) +
      sub(226, '^* = la fuente elegida. ^? = no contesta. Reach 377 = las últimas 8 respuestas llegaron.') +
      sub(248, 'Lo ideal: 3 o 4 fuentes, para descartar la que mienta.')),
  syslog: () =>
    G.svg(262, 'syslog centralizado: cada equipo manda sus registros al colector por UDP 514 y el colector los guarda por equipo',
      ([['switch', 30], ['router', 100], ['Moodle', 170]] as [string, number][]).map(([t, y]) => box(20, y, 130, t) + G.w([[150, y + 17], [258, 118]], WARN, { sw: 2, m: true })).join('') +
      G.t(204, 92, 'UDP 514', { f: FONT.m, s: 11, w: 700, c: WARN }) +
      dark(260, 96, 160, 'rsyslog', 'NOC, el colector') +
      ([['sw-core.log', 40], ['r-borde.log', 100], ['moodle.log', 160]] as [string, number][]).map(([t, y]) => box(480, y, 140, t) + G.w([[420, 118], [478, y + 17]], LINE, { sw: 1.5, m: true })).join('') +
      note(234, 'Un sitio para buscar, cruzar y guardar. Y que nadie borre el rastro en el equipo.')),
  gravedad: () =>
    G.svg(316, 'Las ocho gravedades de syslog, de 0 emergencia a 7 depuración, con un ejemplo de cada una',
      tbl(20, 12, [50, 100, 450], [['n.º', 'nombre', 'ejemplo'], ['0', 'emerg', 'el sistema no sirve'], ['1', 'alert', 'hay que actuar ya: disco de la base de datos lleno'], ['2', 'crit', 'falla un componente: el disco RAID degradado'], ['3', 'err', 'se cae un enlace; un proceso muere'], ['4', 'warning', 'CPU al 90 %; quedan pocos días al certificado'], ['5', 'notice', 'alguien cambió la configuración'], ['6', 'info', 'un usuario entra; un cliente pide IP por DHCP'], ['7', 'debug', 'detalles para buscar un fallo: mucho ruido']], { bad: [1, 2, 3, 4], h: 28 }) +
      sub(282, 'Cuanto más bajo, más grave. Al mandar, cada equipo filtra «hasta» una gravedad.') +
      sub(304, 'En IOS: logging trap warnings (4). En rsyslog: *.warning.')),
  pri: () =>
    G.svg(270, 'Una línea de syslog: la prioridad entre ángulos es facility por 8 más la gravedad; después la fecha, el equipo y el mensaje',
      code(20, 46, '<187>Dec 22 10:03:11 sw-core %LINK-3-UPDOWN: …', { s: 15, w: 700 }) +
      `<rect x="20" y="56" width="48" height="4" rx="2" fill="${ACC}"/><rect x="72" y="56" width="136" height="4" rx="2" fill="${WARN}"/><rect x="214" y="56" width="66" height="4" rx="2" fill="${OK}"/><rect x="286" y="56" width="300" height="4" rx="2" fill="${GREY}"/>` +
      G.t(44, 80, 'PRI', { s: 11.5, w: 700, c: ACC }) + G.t(140, 80, 'su hora', { s: 11.5, w: 700, c: WARN }) + G.t(247, 80, 'equipo', { s: 11.5, w: 700, c: OK }) + G.t(436, 80, 'mensaje', { s: 11.5, w: 700, c: SOFT }) +
      tbl(20, 102, [160, 80], [['facility', 'n.º'], ['kern', '0'], ['auth / authpriv', '4 / 10'], ['local7 (red)', '23']], { h: 26 }) +
      code(290, 138, '187 = 23 × 8 + 3', { s: 14, w: 700, c: ACC_D }) +
      G.t(290, 164, 'local7, gravedad 3 (err)', { s: 12, c: SOFT, a: 'start' }) +
      sub(254, 'Este es el formato clásico (RFC 3164): sin año ni zona. RFC 5424 lo arregla.')),
  transporte: () =>
    G.svg(236, 'Cómo viajan los registros: UDP 514 sin confirmación, TCP 514 fiable, TLS en el 6514 cifrado, y RELP sin pérdidas',
      tbl(20, 16, [170, 140, 140, 150], [['transporte', '¿se pierden?', '¿cifrado?', 'en rsyslog'], ['UDP 514', 'sí, sin aviso', 'no', '@colector'], ['TCP 514', 'casi nunca', 'no', '@@colector'], ['TLS 6514', 'casi nunca', 'sí', 'gtls'], ['RELP 2514', 'no', 'con TLS', 'omrelp']], { bad: [1], hi: [3], h: 30 }) +
      sub(182, 'UDP es lo de siempre y lo que soportan todos los equipos de red.') +
      sub(204, 'Para lo importante (seguridad, auditoría), TCP o TLS, con cola en disco.')),
  rsyslog: () =>
    G.svg(262, 'rsyslog en los dos lados: el equipo manda a la IP del colector y el colector escucha y guarda cada equipo en su fichero',
      G.t(160, 24, 'en Moodle', { s: 12.5, w: 700, c: INK }) + G.t(470, 24, 'en el NOC (colector)', { s: 12.5, w: 700, c: INK }) +
      darkCode(20, 36, 280, [['# /etc/rsyslog.d/90-remoto.conf', '#8e95a1'], ['*.info @10.34.0.10:514', '#ffd27a']], 11) +
      darkCode(320, 36, 300, [['module(load="imudp")', '#9fc3ff'], ['input(type="imudp" port="514")', '#9fc3ff'], ['template(name="PorEquipo" …', ''], ['  "/var/log/remote/%HOSTNAME%.log")', '']], 11) +
      G.hand(30, 128, ['@ = UDP', '@@ = TCP'], ACC_D, { a: 'start' }) +
      note(206, 'Si el colector no carga imudp, lo que llega por UDP se tira sin decir nada.') +
      sub(230, 'Rota los ficheros (logrotate) o el disco se llena: los registros crecen sin parar.')),
  correlacion: () =>
    G.svg(286, 'El mismo incidente ordenado por la hora de cada equipo: con los relojes mal el orden es al revés; con NTP sale la historia real',
      G.t(160, 24, 'relojes mal', { s: 13, w: 700, c: BAD }) + G.t(480, 24, 'con NTP', { s: 13, w: 700, c: OK }) +
      tbl(20, 36, [90, 190], [['hora', 'qué'], ['09:58:20', 'sw-core: Gi0/24 down'], ['10:01:18', 'r-borde: login'], ['10:09:00', 'moodle: Accepted']], { bad: [1], h: 30 }) +
      tbl(340, 36, [90, 190], [['hora', 'qué'], ['10:00:00', 'moodle: Accepted'], ['10:00:40', 'r-borde: login'], ['10:01:20', 'sw-core: Gi0/24 down']], { hi: [1], h: 30 }) +
      note(198, 'Con el orden real: entraron en Moodle y desde ahí saltaron al router.') +
      sub(222, 'Con los relojes mal, parece que la caída del puerto vino antes que todo.') +
      sub(246, 'NTP primero: sin él, ningún análisis de registros es de fiar.')),
  snmp: () =>
    G.svg(262, 'SNMP: el gestor pregunta a los agentes por UDP 161 y ellos contestan; los agentes avisan por su cuenta con traps al puerto 162',
      dark(20, 98, 170, 'gestor (NOC)', 'LibreNMS, Zabbix…') +
      ([['switch', 30], ['router', 100], ['AP', 170]] as [string, number][]).map(([t, y]) => box(470, y, 150, t, 'agente snmpd')).join('') +
      G.w([[190, 112], [468, 52]], ACC, { sw: 2.2, m: true }) + G.t(320, 66, 'GET, UDP 161', { f: FONT.m, s: 11, w: 700, c: ACC }) +
      G.w([[468, 132], [190, 120]], OK, { sw: 2.2, m: true }) + G.t(320, 118, 'Response', { f: FONT.m, s: 11, w: 700, c: OK }) +
      G.w([[468, 192], [190, 134]], BAD, { sw: 2.2, m: true }) + G.t(320, 186, 'Trap, UDP 162', { f: FONT.m, s: 11, w: 700, c: BAD }) +
      note(246, 'El gestor pregunta cada pocos minutos; el agente avisa si pasa algo.')),
  mib: () =>
    G.svg(268, 'El árbol de OID: de iso a internet, mgmt, mib-2, system y sysUpTime; cada número es una rama',
      ([['1 iso', 0], ['3 org', 1], ['6 dod', 2], ['1 internet', 3], ['2 mgmt', 4], ['1 mib-2', 5], ['1 system', 6], ['3 sysUpTime', 7]] as [string, number][])
        .map(([t, i]) => {
          const x = 20 + i * 72;
          const y = 26 + (i % 2) * 34;
          return box(x, y, i === 7 ? 104 : 82, t, '', i === 7 ? ACC : LINE);
        }).join('') +
      code(24, 136, '1.3.6.1.2.1.1.3.0 = SNMPv2-MIB::sysUpTimeInstance', { s: 13, w: 700, c: ACC_D }) +
      code(24, 164, '1.3.6.1.2.1.2.2.1.2.7 = IF-MIB::ifDescr.7', { s: 13, w: 700 }) +
      sub(206, 'El .0 del final: un valor único. Si es una tabla, el último número es la fila.') +
      sub(230, 'Las MIB son los ficheros que dan nombre a los números. Cada fabricante añade las suyas.') +
      sub(252, 'Las de los fabricantes cuelgan de 1.3.6.1.4.1 (Cisco es la 9).')),
  operaciones: () =>
    G.svg(262, 'Las operaciones de SNMP: get, getnext, getbulk, set, trap e inform, con su orden de net-snmp',
      tbl(20, 12, [110, 270, 220], [['operación', 'qué hace', 'en net-snmp'], ['GET', 'pide un OID', 'snmpget'], ['GETNEXT', 'el siguiente del árbol', 'snmpgetnext'], ['GETBULK', 'muchos de golpe (v2c y v3)', 'snmpbulkwalk'], ['SET', 'cambia un valor', 'snmpset'], ['TRAP', 'el agente avisa', 'snmptrapd lo recibe'], ['INFORM', 'trap que pide confirmación', 'snmptrapd']], { bad: [4], h: 28 }) +
      sub(226, 'snmpwalk = GETNEXT repetido hasta salirse de la rama.') +
      sub(248, 'SET es poder: apagar un puerto, cambiar la configuración. Casi nunca hace falta.')),
  contadores: () =>
    G.svg(272, 'De un contador a una velocidad: dos lecturas de ifHCInOctets separadas 300 segundos dan la velocidad media',
      tbl(20, 16, [130, 230, 240], [['lectura', 'ifHCInOctets', 'cuándo'], ['1', '61 004 112 000 000', '10:00:00'], ['2', '61 011 612 000 000', '10:05:00']], { h: 30 }) +
      code(20, 140, '(61 011 612 000 000 − 61 004 112 000 000) × 8 / 300', { s: 12.5, w: 700 }) +
      code(20, 164, '= 7 500 000 000 × 8 / 300 = 200 Mbps', { s: 12.5, w: 700, c: ACC_D }) +
      note(206, 'Counter32 (ifInOctets) vuelve a 0 al pasar de 4 294 967 295 bytes.') +
      sub(230, 'A 1 Gbps eso son 34 s: entre dos lecturas puede dar varias vueltas. Counter64: ifHC…') +
      sub(254, 'Si el equipo se reinicia, el contador vuelve a cero: la gráfica tiene un hueco.')),
  traps: () => {
    const X = (m: number) => 90 + m * 24;
    return G.svg(240, 'Sondeo frente a trap: el enlace cae a los 7 minutos; el sondeo lo ve a los 10, el trap al momento',
      `<path d="M${X(0)} 80H${X(21)}" stroke="${INK}" stroke-width="2"/>` +
      [0, 5, 10, 15, 20].map((m) => `<path d="M${X(m)} 72v16" stroke="${ACC}" stroke-width="3"/>` + G.t(X(m), 106, `${m} min`, { f: FONT.m, s: 11, c: SOFT })).join('') +
      G.t(X(0) - 12, 84, 'sondeos', { s: 12, w: 700, c: ACC, a: 'end' }) +
      G.bad(X(7), 44, 9) + G.t(X(7), 26, 'cae el enlace', { s: 11.5, w: 700, c: BAD }) +
      G.w([[X(7), 56], [X(7), 132]], BAD, { sw: 1.8, d: '4 3', m: true }) + box(X(7) - 150, 136, 170, 'trap: al momento', '', BAD) +
      G.w([[X(10), 90], [X(10), 132]], ACC, { sw: 1.8, m: true }) + box(X(10) - 30, 136, 200, 'sondeo: 3 min tarde', '', ACC) +
      sub(206, 'Las dos cosas: sondeo para las gráficas y para ver si sigue vivo; traps para enterarse ya.'));
  },
  sondeo: () =>
    G.svg(240, 'Sondeo frente a avisos: el sondeo da gráficas y nota los equipos que se apagan; los avisos llegan al momento pero se pierden si el equipo muere',
      tbl(20, 16, [170, 215, 215], [['', 'sondeo (poll)', 'avisos (push)'], ['quién empieza', 'el gestor, cada 5 min', 'el equipo, cuando pasa'], ['cuándo te enteras', 'hasta 5 min tarde', 'al momento'], ['equipo apagado', 'lo nota: no contesta', 'silencio'], ['sirve para', 'gráficas, ¿sigue vivo?', 'caídas, inicios de sesión']], { h: 30 }) +
      note(188, 'Uno tapa los huecos del otro: se usan los dos.') +
      sub(212, 'Sondeo: SNMP GET. Avisos: traps y syslog.')),
  versiones: () =>
    G.svg(240, 'Las versiones de SNMP: v1 y v2c con community en claro; v3 con usuario, contraseña y cifrado',
      tbl(20, 16, [90, 210, 150, 150], [['versión', 'quién eres', '¿cifrado?', 'contadores 64'], ['v1', 'community (en claro)', 'no', 'no'], ['v2c', 'community (en claro)', 'no', 'sí, y GETBULK'], ['v3', 'usuario + contraseña', 'sí (authPriv)', 'sí']], { bad: [1], hi: [3], h: 32 }) +
      note(176, 'v2c es la más usada. v3 es la que hay que usar.') +
      sub(200, 'v3 tiene tres niveles: noAuthNoPriv, authNoPriv y authPriv (contraseña y cifrado).') +
      sub(222, 'snmpwalk -v3 -l authPriv -u noc -a SHA -A clave -x AES -X clave 10.34.0.2')),
  'snmp-seguro': () =>
    G.svg(262, 'Lo que hay que hacer con SNMP: quitar public y private, ACL al gestor, SNMPv3 y nada de escritura',
      ([['community «public» y «private»', false], ['contesta a cualquiera de la red', false], ['community de escritura (RW)', false], ['SNMPv3 con authPriv', true], ['ACL: solo el NOC', true], ['solo lectura; traps al NOC', true]] as [string, boolean][])
        .map(([t, ok], i) => (ok ? G.ok(48, 34 + i * 30, 9) : G.bad(48, 34 + i * 30, 9)) + G.t(68, 38 + i * 30, t, { s: 13, w: 700, c: ok ? OK : BAD, a: 'start' })).join('') +
      G.hand(380, 70, ['lo de fábrica'], BAD, { a: 'start' }) + G.hand(380, 150, ['lo que se pone'], OK, { a: 'start' }) +
      sub(226, 'Con public, cualquiera lee la versión exacta del equipo y busca sus fallos conocidos.') +
      sub(248, 'Con private, puede apagar puertos. Hay gusanos que lo prueban en Internet.')),
  herramientas: () =>
    G.svg(262, 'Herramientas de monitoreo: LibreNMS y Zabbix sondean por SNMP; Prometheus y Grafana para métricas; Graylog, Loki o Elastic para los registros',
      tbl(20, 16, [180, 270, 150], [['herramienta', 'para', 'habla'], ['LibreNMS, Zabbix', 'equipos de red, gráficas, alertas', 'SNMP, traps'], ['Prometheus + Grafana', 'métricas y paneles', 'snmp_exporter'], ['Graylog, Loki, Elastic', 'buscar en los registros', 'syslog'], ['chrony + chronyc', 'la hora', 'NTP']], { h: 32 }) +
      note(204, 'Todas usan lo de este módulo por debajo.') +
      sub(228, 'Lo difícil no es instalarlas: es decidir qué alerta despierta a alguien a las 3 de la mañana.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['La hora', 'NTP', 'syslog', 'SNMP', 'Monitoreo'],
  items: [
    {
      id: 'hora', sec: 0, t: 'Por qué importa la hora', s: 'Registros, certificados, inicio de sesión, códigos de un solo uso.',
      cap: 'Muchas cosas comparan relojes.',
      b: `<p>Un reloj que va mal no da error: da resultados raros. Los <b>registros</b> de varios equipos no se pueden ordenar. Un <b>certificado</b> sale «caducado» o «aún no válido». <b>Kerberos</b> (el inicio de sesión de Active Directory) rechaza a quien vaya más de 5 minutos desfasado. Los <b>códigos 2FA</b> del móvil cambian cada 30 segundos.</p>
      <p>Y en un incidente, la primera pregunta es «¿qué pasó primero?». Sin relojes de acuerdo, no hay respuesta.</p>`,
      k: ['Orden de los registros.', 'Certificados, Kerberos, 2FA.', 'Falla sin avisar.'],
      rel: ['deriva', 'correlacion'], les: 0, dg: DG.hora,
    },
    {
      id: 'deriva', sec: 0, t: 'Los relojes se desvían', s: 'El cuarzo gana o pierde unos segundos al día. Sin pila, vuelve a la fecha de fábrica.',
      cap: 'Deriva.',
      b: `<p>El reloj de un equipo es un cristal de <b>cuarzo</b> que vibra a una frecuencia casi exacta. Ese «casi» (20 a 50 partes por millón, según la temperatura) son unos segundos al día, y en unos meses, minutos.</p>
      <p>Además, el reloj de hardware (RTC) necesita una <b>pila</b> para seguir contando apagado. Muchos equipos baratos, routers domésticos y la Raspberry Pi no la tienen: al arrancar sin NTP vuelven a una fecha fija, como el 1 de enero de 2000.</p>`,
      k: ['Segundos al día.', 'Depende de la temperatura.', 'Sin pila, fecha de fábrica.'],
      rel: ['ntp', 'hora'], les: 0, dg: DG.deriva,
    },
    {
      id: 'utc', sec: 0, t: 'UTC y zona horaria', s: 'NTP da la hora universal; la zona la pone cada equipo.',
      cap: 'El mismo instante, escrito distinto.',
      b: `<p>NTP trabaja en <b>UTC</b>, la hora universal. La hora local (Cuba es UTC−5, y UTC−4 en verano) es UTC más la <b>zona horaria</b>, que se configura en cada equipo.</p>
      <p>Un registro que dice <code>10:03:11</code> sin zona es ambiguo: no se puede comparar con el de un servidor en otro país, ni con el mismo equipo después del cambio de hora. Por eso muchos administradores ponen todos los servidores en UTC, o usan formatos con la zona escrita (<code>2026-12-22T10:03:11-05:00</code>).</p>`,
      k: ['NTP: UTC.', 'Zona: en cada equipo.', 'Registros con zona.'],
      rel: ['pri', 'correlacion'], dg: DG.utc,
    },
    {
      id: 'ntp', sec: 1, t: 'NTP', s: 'Preguntar la hora a un servidor, por UDP 123, descontando lo que tarda el paquete.',
      cap: 'Cuatro marcas de tiempo.',
      b: `<p><b>NTP</b> (Network Time Protocol) es de los protocolos más antiguos de Internet que siguen en uso. El cliente manda una petición con la hora a la que sale (<b>t1</b>); el servidor apunta cuándo llega (<b>t2</b>) y cuándo contesta (<b>t3</b>); el cliente apunta cuándo vuelve (<b>t4</b>).</p>
      <p>Con las cuatro marcas calcula cuánto tarda el viaje y cuánto va desfasado, y corrige. Repite la consulta cada poco (de 64 segundos a unos 17 minutos) y aprende cuánto se desvía su reloj para compensarlo entre consulta y consulta.</p>`,
      k: ['UDP 123.', 't1, t2, t3, t4.', 'Pregunta a menudo.'],
      net: 'En Windows: w32tm /query /status. En Linux: timedatectl o chronyc tracking.',
      rel: ['calculo', 'estratos'], les: 1, dg: DG.ntp,
    },
    {
      id: 'calculo', sec: 1, t: 'Retraso y desfase', s: 'Dos restas: cuánto tarda la red y cuánto va mal el reloj.',
      cap: 'Las cuentas de NTP.',
      b: `<p><b>Retraso</b> (delay) = (t4 − t1) − (t3 − t2): el tiempo total menos lo que tardó el servidor en contestar. <b>Desfase</b> (offset) = ((t2 − t1) + (t3 − t4)) / 2: cuánto va adelantado o atrasado el cliente.</p>
      <p>La fórmula supone que la ida y la vuelta tardan lo mismo. En una red local es casi cierto (precisión de décimas de milisegundo); por Internet, unos milisegundos. Más que suficiente para los registros.</p>`,
      k: ['delay = (t4−t1) − (t3−t2).', 'offset = ((t2−t1)+(t3−t4))/2.', 'Ida = vuelta.'],
      rel: ['ntp'], les: 1, dg: DG.calculo,
    },
    {
      id: 'estratos', sec: 1, t: 'Estratos', s: 'La distancia, en saltos, a un reloj de referencia.',
      cap: 'Stratum 0, 1, 2…',
      b: `<p><b>Stratum 0</b> es la referencia: un reloj atómico o un receptor GPS. <b>Stratum 1</b>, el servidor conectado directamente a él. Quien pregunta a un stratum 1 es stratum 2, y así. <code>pool.ntp.org</code> suele dar servidores de stratum 1 o 2.</p>
      <p><b>Stratum 16</b> significa «no sincronizado»: un servidor así no da la hora a nadie. Un número más alto no quiere decir peor hora, solo más saltos.</p>`,
      k: ['0: atómico o GPS.', 'Cada salto suma uno.', '16: sin sincronizar.'],
      rel: ['campus', 'ntp'], les: 1, dg: DG.estratos,
    },
    {
      id: 'campus', sec: 1, t: 'Un servidor para la red', s: 'Uno pregunta a Internet; los demás, a él.',
      cap: 'La hora del campus.',
      b: `<p>Lo habitual es tener uno o dos servidores NTP propios que preguntan a Internet, y que todos los equipos les pregunten a ellos. Ventajas: el firewall solo deja salir UDP 123 a esos servidores, todos tienen <b>la misma referencia</b> y, si cae Internet, siguen de acuerdo entre ellos.</p>
      <p>En redes con Active Directory, los controladores de dominio hacen este papel para los Windows. Los switches y routers se configuran con <code>ntp server</code>.</p>`,
      k: ['Una salida a Internet.', 'Misma referencia.', 'Aguanta sin Internet.'],
      net: 'En IOS: ntp server 10.34.0.10 y show ntp status.',
      rel: ['chrony', 'estratos'], les: 2, dg: DG.campus,
    },
    {
      id: 'slew-step', sec: 1, t: 'De golpe o poco a poco', s: 'Saltar la hora (step) o ir acelerando el reloj (slew).',
      cap: 'Cómo se corrige.',
      b: `<p>Si el reloj va muy mal, lo rápido es <b>saltar</b> a la hora buena (step). Pero saltar hacia atrás hace que una línea de registro sea «anterior» a la que se escribió antes, y confunde a bases de datos y programas.</p>
      <p>Por eso, una vez en marcha, NTP corrige <b>poco a poco</b> (slew): acelera o frena el reloj ligeramente hasta alcanzar la hora. chrony salta solo al arrancar (<code>makestep 1 3</code>); el viejo ntpd se niega si la diferencia pasa de 1000 segundos.</p>`,
      k: ['step: salto.', 'slew: poco a poco.', 'Saltar solo al arrancar.'],
      rel: ['chrony'], dg: DG['slew-step'],
    },
    {
      id: 'chrony', sec: 1, t: 'chrony', s: 'El cliente y servidor NTP de casi todos los Linux de hoy.',
      cap: 'chrony.conf y chronyc.',
      b: `<p><code>pool</code> o <code>server</code> dicen de dónde saca la hora (mejor 3 o 4 fuentes, para descartar la que mienta). <code>allow</code> dice a quién se la da: sin esa línea, chrony solo se pone en hora a sí mismo. <code>local stratum 10</code> hace que, si se queda sin fuentes, siga dando su propia hora: todos de acuerdo, aunque no sea exacta.</p>
      <p>Para mirar: <code>chronyc tracking</code> (estado), <code>chronyc sources</code> (fuentes: <code>^*</code> la elegida, <code>^?</code> no contesta) y <code>chronyc clients</code> (quién le pregunta).</p>`,
      k: ['pool / server.', 'allow.', 'local stratum.'],
      net: 'NTS (Network Time Security) añade autenticación a NTP: chrony lo soporta con «server … nts».',
      rel: ['campus', 'slew-step'], les: 2, dg: DG.chrony,
    },
    {
      id: 'syslog', sec: 2, t: 'syslog', s: 'Mandar los registros de todos los equipos a un servidor central.',
      cap: 'El colector.',
      b: `<p>Cada equipo escribe lo que le pasa. Con <b>syslog</b>, además de guardarlo, lo manda a un <b>colector</b> (por defecto, UDP 514). Ahí se juntan los de todos: se busca en un solo sitio, se cruzan, se guardan meses y no los puede borrar quien entre en un equipo.</p>
      <p>Lo hablan los routers y switches, las impresoras, los firewalls y los Linux (rsyslog, syslog-ng, journald). Windows usa su propio sistema (el Visor de eventos), y se le añade un agente para mandar a syslog.</p>`,
      k: ['Un colector central.', 'UDP 514.', 'Lo hablan todos.'],
      net: 'En IOS: logging host 10.34.0.10 y logging trap warnings.',
      rel: ['gravedad', 'rsyslog'], les: 3, dg: DG.syslog,
    },
    {
      id: 'gravedad', sec: 2, t: 'Gravedad', s: 'De 0 (emergencia) a 7 (depuración).',
      cap: 'Severity.',
      b: `<p>Cada línea lleva una gravedad: <b>0</b> emerg, <b>1</b> alert, <b>2</b> crit, <b>3</b> err, <b>4</b> warning, <b>5</b> notice, <b>6</b> info, <b>7</b> debug. Al revés de lo que parece: cuanto más bajo, más grave.</p>
      <p>Cada equipo elige hasta qué gravedad manda. Muy poco (solo 3) y te pierdes los inicios de sesión fallidos (6); todo (7) y el colector se llena de ruido que nadie lee.</p>`,
      k: ['0 grave, 7 ruido.', 'Se manda «hasta» un nivel.', 'Lo normal: 4 a 6.'],
      rel: ['pri', 'syslog'], les: 4, dg: DG.gravedad,
    },
    {
      id: 'pri', sec: 2, t: 'Facility y prioridad', s: 'Quién lo escribe y cómo de grave, en un número.',
      cap: 'El <PRI> de cada línea.',
      b: `<p>La <b>facility</b> dice de dónde viene: <code>kern</code> (0), <code>auth</code> (4), <code>daemon</code> (3), <code>authpriv</code> (10)… y <code>local0</code> a <code>local7</code> (16 a 23) para lo demás; los equipos de red usan <code>local7</code>.</p>
      <p>La línea empieza con la <b>prioridad</b>, facility × 8 + gravedad: <code>&lt;187&gt;</code> es local7 (23) y err (3). El formato clásico (RFC 3164) pone la fecha sin año ni zona; el moderno (RFC 5424), la fecha completa.</p>`,
      k: ['facility: de dónde.', 'PRI = facility × 8 + gravedad.', 'RFC 3164 y 5424.'],
      rel: ['gravedad', 'utc'], les: 4, dg: DG.pri,
    },
    {
      id: 'transporte', sec: 2, t: 'UDP, TCP o TLS', s: 'Lo de siempre se pierde sin avisar. Para lo importante, TCP o TLS.',
      cap: 'Cómo viajan los registros.',
      b: `<p>Por <b>UDP 514</b>, el equipo manda y se olvida: si el colector no escucha o se pierde un paquete, nadie se entera. Por <b>TCP 514</b> hay conexión y, con una cola, no se pierde nada aunque el colector se reinicie. <b>TLS</b> (puerto 6514) además lo cifra: los registros llevan nombres de usuario e IPs.</p>
      <p>En rsyslog: <code>@colector</code> es UDP, <code>@@colector</code> es TCP. En el colector hay que cargar el módulo de cada uno (<code>imudp</code>, <code>imtcp</code>).</p>`,
      k: ['UDP: sin aviso.', 'TCP: con cola.', 'TLS 6514: cifrado.'],
      rel: ['rsyslog', 'syslog'], dg: DG.transporte,
    },
    {
      id: 'rsyslog', sec: 2, t: 'rsyslog', s: 'El demonio de syslog de casi todos los Linux, de cliente y de colector.',
      cap: 'Los dos lados.',
      b: `<p>En el equipo: <code>*.info @10.34.0.10:514</code> manda todo lo de info para arriba al colector. En el colector: cargar <code>imudp</code> (o <code>imtcp</code>), escuchar en el 514 y, con una plantilla, guardar cada equipo en su fichero (<code>/var/log/remote/sw-core.log</code>).</p>
      <p>No olvides <b>logrotate</b>: los registros crecen sin parar y llenar el disco del colector es la mejor forma de perderlos todos.</p>`,
      k: ['Cliente: @ o @@.', 'Colector: imudp, imtcp.', 'logrotate.'],
      net: 'Prueba desde cualquier Linux: logger -p auth.err "prueba".',
      rel: ['transporte', 'syslog'], les: 3, dg: DG.rsyslog,
    },
    {
      id: 'correlacion', sec: 2, t: 'Correlacionar', s: 'Juntar los registros de varios equipos para contar lo que pasó.',
      cap: 'La historia completa.',
      b: `<p>Un incidente casi nunca deja rastro en un solo equipo: alguien entra en un servidor, desde ahí salta a un router, y al final cae un servicio. Juntando los registros de todos por la hora se reconstruye la historia.</p>
      <p>Si los relojes no cuadran, la historia sale desordenada: el efecto antes que la causa. Por eso <b>NTP va antes que syslog</b>. Ordenar por la hora de llegada al colector ayuda, pero los paquetes UDP pueden llegar tarde o desordenados.</p>`,
      k: ['Varios equipos, una historia.', 'Ordenar por hora.', 'NTP primero.'],
      rel: ['hora', 'syslog'], les: 5, dg: DG.correlacion,
    },
    {
      id: 'snmp', sec: 3, t: 'SNMP', s: 'Un gestor pregunta a los agentes cómo están; los agentes avisan si pasa algo.',
      cap: 'Gestor y agentes.',
      b: `<p><b>SNMP</b> (Simple Network Management Protocol) tiene dos papeles. El <b>agente</b> vive en cada equipo (switch, router, impresora, servidor) y sabe su estado. El <b>gestor</b> (LibreNMS, Zabbix…) le pregunta por <b>UDP 161</b> cada pocos minutos: si sigue vivo, sus interfaces, el tráfico, la CPU.</p>
      <p>Al revés, el agente puede avisar por su cuenta con un <b>trap</b> a <b>UDP 162</b> cuando pasa algo.</p>`,
      k: ['Agente: en el equipo.', 'Gestor: pregunta, 161.', 'Trap: avisa, 162.'],
      rel: ['mib', 'traps'], les: 6, dg: DG.snmp,
    },
    {
      id: 'mib', sec: 3, t: 'OID y MIB', s: 'Cada dato tiene una dirección en un árbol de números.',
      cap: '1.3.6.1.2.1.1.3.0',
      b: `<p>Todo lo que se puede preguntar por SNMP tiene un <b>OID</b>: un camino en un árbol, número a número. <code>1.3.6.1.2.1</code> es la rama estándar (mib-2); dentro, <code>.1</code> es <code>system</code> y <code>.2</code> las interfaces.</p>
      <p>Las <b>MIB</b> son los ficheros que dan nombre a los números: <code>1.3.6.1.2.1.1.3.0</code> es <code>SNMPv2-MIB::sysUpTime.0</code>. Cada fabricante tiene su rama en <code>1.3.6.1.4.1</code> (Cisco es la 9) para lo suyo.</p>`,
      k: ['OID: números.', 'MIB: nombres.', '.0: valor único.'],
      net: 'snmptranslate -On SNMPv2-MIB::sysUpTime.0 traduce de nombre a número.',
      rel: ['operaciones', 'snmp'], les: 6, dg: DG.mib,
    },
    {
      id: 'operaciones', sec: 3, t: 'GET, WALK y SET', s: 'Leer un valor, recorrer una rama, cambiar algo.',
      cap: 'Las operaciones.',
      b: `<p><code>snmpget</code> pide un OID concreto. <code>snmpwalk</code> recorre una rama entera pidiendo «el siguiente» (GETNEXT) hasta salirse. <code>snmpbulkwalk</code> pide muchos de golpe (GETBULK, desde v2c). <code>snmpset</code> <b>cambia</b> un valor: el nombre del equipo, o apagar un puerto (<code>ifAdminStatus</code>).</p>
      <p>SET es tanto poder que lo normal es no permitirlo: el monitoreo solo necesita leer.</p>`,
      k: ['get: uno.', 'walk: una rama.', 'set: cambiar (peligroso).'],
      rel: ['mib', 'snmp-seguro'], les: 6, dg: DG.operaciones,
    },
    {
      id: 'contadores', sec: 3, t: 'Contadores', s: 'Bytes desde el arranque: restando dos lecturas sale la velocidad.',
      cap: 'Counter32 y Counter64.',
      b: `<p>Las interfaces no dicen «voy a 200 Mbps»: cuentan bytes (<code>ifInOctets</code>, <code>ifOutOctets</code>) desde que arrancaron. El gestor los lee cada 5 minutos, resta, multiplica por 8 y divide por los segundos: la velocidad media.</p>
      <p><b>Counter32</b> vuelve a cero al pasar de 4 294 967 295; a 1 Gbps, en 34 segundos, así que entre dos lecturas no sabes cuántas vueltas dio. Para enlaces rápidos, <b>Counter64</b>: <code>ifHCInOctets</code> (HC, high capacity), desde SNMPv2c.</p>`,
      k: ['Solo sube.', 'Resta × 8 / segundos.', 'ifHC… para 1 Gbps.'],
      rel: ['versiones'], les: 7, dg: DG.contadores,
    },
    {
      id: 'traps', sec: 3, t: 'Traps', s: 'El agente avisa en el momento, sin esperar a que le pregunten.',
      cap: 'linkDown, coldStart…',
      b: `<p>Con solo sondeo, una caída se ve en la siguiente pregunta: hasta 5 minutos tarde. Con un <b>trap</b>, el equipo avisa en cuanto pasa: <code>linkDown</code>, <code>linkUp</code>, <code>coldStart</code> (acabo de arrancar), <code>authenticationFailure</code>…</p>
      <p>Un trap va por UDP y nadie confirma que llegó; un <b>INFORM</b> sí pide confirmación. Por eso se combinan: traps para enterarse ya, sondeo para las gráficas y como red de seguridad.</p>`,
      k: ['Al momento.', 'UDP 162.', 'Con sondeo detrás.'],
      net: 'En IOS: snmp-server enable traps y snmp-server host 10.34.0.10 version 2c comunidad.',
      rel: ['snmp', 'sondeo'], les: 8, dg: DG.traps,
    },
    {
      id: 'versiones', sec: 3, t: 'v1, v2c y v3', s: 'La community viaja en claro; v3 tiene usuarios y cifrado.',
      cap: 'Tres versiones.',
      b: `<p><b>v1</b> y <b>v2c</b> identifican al gestor con una <b>community</b>, un texto que viaja en claro en cada paquete. v2c añade contadores de 64 bits y GETBULK, y es la más usada.</p>
      <p><b>v3</b> usa usuarios con contraseña (auth, con SHA) y puede cifrar el contenido (priv, con AES). El nivel <b>authPriv</b> tiene las dos cosas, y es el que hay que usar. En v2c una community mala da silencio; en v3, un error de autenticación.</p>`,
      k: ['v2c: community.', 'v3: usuario y contraseña.', 'authPriv.'],
      rel: ['snmp-seguro', 'contadores'], les: 9, dg: DG.versiones,
    },
    {
      id: 'snmp-seguro', sec: 3, t: 'SNMP seguro', s: 'Fuera public y private, ACL al gestor, v3 y solo lectura.',
      cap: 'Cerrar la puerta.',
      b: `<p>Muchos equipos vienen con <code>public</code> de lectura y <code>private</code> de escritura. Con la primera, cualquiera de la red lee la versión exacta del firmware y busca sus fallos conocidos; con la segunda, cambia la configuración o apaga puertos.</p>
      <p>Lo mínimo: una <b>ACL</b> para que el agente solo conteste al gestor, sin community de escritura y, mejor, <b>SNMPv3 authPriv</b>. Y que el firewall no deje llegar UDP 161 desde fuera.</p>`,
      k: ['Fuera public y private.', 'ACL.', 'v3 y solo lectura.'],
      rel: ['versiones', 'operaciones'], les: 9, dg: DG['snmp-seguro'],
    },
    {
      id: 'sondeo', sec: 4, t: 'Sondeo y avisos', s: 'Preguntar cada pocos minutos, o que el equipo avise.',
      cap: 'Poll y push.',
      b: `<p>Hay dos formas de enterarse: <b>preguntar</b> (sondeo, poll) a cada equipo cada pocos minutos, o que el equipo <b>avise</b> (push: traps, syslog). El sondeo sirve para las gráficas y para notar lo que no avisa (un equipo que se apaga no manda nada). Los avisos, para enterarse al momento.</p>
      <p>Un buen monitoreo usa las dos, y algo más difícil: decidir qué merece una alerta. Demasiadas, y nadie las mira.</p>`,
      k: ['Sondeo: gráficas, ¿vivo?', 'Avisos: al momento.', 'Pocas alertas, buenas.'],
      rel: ['traps', 'herramientas'], les: 8, dg: DG.sondeo,
    },
    {
      id: 'herramientas', sec: 4, t: 'Herramientas', s: 'LibreNMS, Zabbix, Prometheus, Grafana, Graylog…',
      cap: 'Lo que hay montado encima.',
      b: `<p><b>LibreNMS</b> y <b>Zabbix</b> descubren los equipos, los sondean por SNMP, reciben traps y syslog, dibujan gráficas y mandan alertas. <b>Prometheus</b> (con <code>snmp_exporter</code>) y <b>Grafana</b> son lo habitual para métricas y paneles. <b>Graylog</b>, <b>Loki</b> o <b>Elastic</b>, para buscar en montañas de registros.</p>
      <p>Todas descansan en lo de este módulo: la hora bien puesta, syslog y SNMP.</p>`,
      k: ['LibreNMS, Zabbix.', 'Prometheus + Grafana.', 'Graylog, Loki.'],
      rel: ['sondeo', 'syslog'], dg: DG.herramientas,
    },
  ],
};
void glyph;
void GREY;
