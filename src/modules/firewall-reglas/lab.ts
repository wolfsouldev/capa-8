// Módulo 20: Firewall y reglas. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev } from '../../labs/fw/store.svelte';
import { reach, decide, alive, dirty, scan, host, IFS, WAN_IP, clone, type Cfg, type FwNet, type IfId, type Rule } from '../../engine/fw';
import { net, R, F, MOODLE, NOTAS, type Opt } from '../../labs/fw/scene';

const S = (o: Opt = {}) => () => net(o);
const st = () => G.S;
const ok = (f: string, d: Parameters<typeof reach>[2]) => reach(st(), f, d);
const ev = (re: RegExp) => [...gev].some((e) => re.test(e));
const ruleIn = (C: Cfg, i: IfId, f: (r: Rule) => boolean) => C.rules[i].findIndex((r) => r.on && f(r));
const ip = (id: string) => host(id)!.ip;
/** ¿llega a la consola del firewall por alguna de sus IP? (la WAN también es del firewall) */
const guiAny = (N: FwNet, from: string) => IFS.some((i) => {
  const v = decide(N, ip(from), i.ip, 'tcp', 443);
  return v.res === 'ok' && v.target === 'fw';
});
const http80 = (N: FwNet) => {
  const v = decide(N, ip('casa'), WAN_IP, 'tcp', 80);
  return v.res === 'ok' && v.target === 'web';
};
const openPorts = (N: FwNet) => scan(N, 'atacante', WAN_IP).filter((x) => x.st === 'open').map((x) => x.port).join(',');
/** la configuración que se está editando, como si se aplicara (para comprobar antes de aplicar) */
const asIf = (mut?: (C: Cfg) => void) => {
  const N = clone(st());
  N.run = clone(N.cfg);
  mut?.(N.run);
  return N;
};

const OPEN_WIFI = (C: Cfg) => C.rules.wifi.push(R('pass', 'any', 'net:wifi', 'any', '', 'Invitados: todo'));
const INTRUSO: Opt = {
  parts: ['dmz-pub'],
  intruso: true,
  term: 'fw',
  mut: (C) => {
    C.fwd.push(F(22, MOODLE, 22, 'SSH de Moodle (provisional)'));
    C.rules.wan.unshift(R('pass', 'any', 'any', MOODLE, '', 'Moodle: todo abierto (provisional)', true));
  },
};
const BROKEN: Opt = {
  parts: [],
  mut: (C) => {
    C.rules.lan.unshift(R('block', 'any', 'net:lan', 'any', '', 'Pruebas: cortar todo', true));
    C.fwd.push(F(443, MOODLE, 443, 'Moodle https'));
    C.rules.wan.push(R('pass', 'tcp', 'any', 'addr:wan', '443', 'Moodle desde Internet', true));
    C.aliases.push({ name: 'redes_privadas', type: 'network', items: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'], desc: 'RFC 1918' });
    C.rules.wifi.push(R('pass', 'tcp', 'net:wifi', 'addr:wifi', '53', 'DNS del firewall'), R('pass', 'any', 'net:wifi', '!redes_privadas', '', 'Invitados: solo Internet'));
  },
};

export const LESSONS: Lesson[] = [
  {
    id: 'f1', title: 'El portero de la red', th: 'fw', view: 'lab', setup: S(),
    intro: `<p>El campus tiene cuatro zonas: <b>Internet</b>, la <b>LAN</b> de las aulas, la <b>DMZ</b> donde viven Moodle y el correo, y la <b>Wi-Fi de invitados</b>. En medio, un firewall con una tarjeta de red para cada una. Todo lo que pasa de una zona a otra <b>tiene que atravesarlo</b>.</p><p>Este es un OPNsense, como el que hay en muchas universidades y empresas (y su primo pfSense). Recién instalado hace dos cosas: deja que la LAN salga a todo, y <b>bloquea</b> lo demás.</p>`,
    points: [['fw', 'Entre zonas.'], ['filter', 'Decide con reglas.'], ['lock', 'Lo demás, bloqueado.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>: desde el <b>PC del aula</b>, a <b>una web de Internet</b>. Pulsa Probar y mira el camino.', ok: () => gev.has('test-pc-aula-web-inet-ok'), where: 'lab', focus: '#fwfrom,#fwdest,#fwgo' },
      { t: 'Ahora desde el <b>estudiante en casa</b> a <b>Moodle (443)</b>. Nadie contesta.', ok: () => gev.has('test-casa-moodle-timeout'), where: 'lab', focus: '#fwfrom,#fwdest,#fwgo' },
      { t: 'Abre el <b>Registro</b>: el firewall apuntó lo que tiró.', ok: () => gev.has('view-logs') && st().logs.length > 0, where: 'logs', focus: '[data-logs]' },
      { t: 'En la <b>Matriz</b>, pulsa la casilla <b>Un estudiante en casa → Moodle 443</b> y lee por qué.', ok: () => gev.has('cell-casa-moodle'), where: 'dash', focus: '[data-cell="casa:moodle"]' },
    ],
    quiz: [
      { q: '¿Por qué el estudiante en casa no llega a Moodle?', opts: ['Moodle está apagado', 'Ninguna regla de la WAN lo deja pasar: se aplica el bloqueo por defecto', 'Su ordenador no tiene Internet'], a: 1, why: 'Lo que no permite una regla, se bloquea. Es la base de cualquier firewall bien puesto.' },
      { q: '¿Qué hace el firewall recién instalado?', opts: ['Bloquea todo, también a la LAN', 'Deja salir a la LAN y bloquea lo demás', 'Deja pasar todo'], a: 1, why: 'OPNsense trae una regla en LAN: «Default allow LAN to any rule». Las otras interfaces empiezan sin reglas.' },
    ],
    outro: 'Todo lo que cruza entre zonas pasa por el firewall, y lo que ninguna regla permite se bloquea. Ahora, a escribir reglas.',
  },
  {
    id: 'f2', title: 'Reglas por interfaz', th: 'filter', view: 'lab', setup: S({ term: 'movil' }),
    intro: `<p>Cada interfaz tiene <b>sus propias reglas</b>, y miran el tráfico que <b>entra</b> por ella. Lo que mandan los invitados entra por INVITADOS: lo deciden las reglas de esa pestaña, y de ninguna otra.</p><p>La Wi-Fi de invitados está recién creada y no tiene ninguna regla, así que ahora mismo no puede hacer nada. Y en OPNsense, lo que cambias no funciona hasta que pulsas <b>Aplicar</b>.</p>`,
    points: [['filter', 'Una lista por interfaz.'], ['port', 'Mira lo que entra.'], ['save', 'Hay que aplicar.']],
    steps: [
      { t: 'Prueba desde el <b>Móvil de un invitado</b> a <b>una web de Internet</b>: bloqueado.', ok: () => gev.has('test-movil-web-inet-timeout'), where: 'lab', focus: '#fwfrom,#fwdest,#fwgo' },
      { t: 'En <b>Reglas</b>, pestaña <b>INVITADOS</b>, pulsa <b>Añadir regla</b>: dejar pasar, todos, de <b>INVITADOS net</b> a <b>cualquiera</b>. Guardar.', ok: () => ruleIn(st().cfg, 'wifi', (r) => r.act === 'pass' && r.src === 'net:wifi') >= 0, where: 'panel', focus: '[data-ptab="wifi"],[data-add-rule]' },
      { t: 'Arriba sale el aviso amarillo: pulsa <b>Aplicar cambios</b>.', ok: () => ruleIn(st().run, 'wifi', (r) => r.act === 'pass' && r.src === 'net:wifi') >= 0, where: 'panel', focus: '[data-apply]' },
      { t: 'Prueba otra vez: <b>Invitado → web de Internet</b>.', ok: () => gev.has('reach-movil-web-inet'), where: 'lab', focus: '#fwgo' },
      { t: 'Y ahora <b>Invitado → Base de datos de notas (5432)</b>. ¿Debería llegar?', ok: () => gev.has('test-movil-notas-ok'), where: 'lab', focus: '#fwdest,#fwgo' },
    ],
    quiz: [
      { q: 'Un invitado manda algo a un servidor de la LAN. ¿Qué reglas lo deciden?', opts: ['Las de LAN, que es adonde va', 'Las de INVITADOS, que es por donde entra', 'Las dos'], a: 1, why: 'Las reglas miran lo que entra por cada interfaz. La salida está permitida.' },
      { q: 'Guardas una regla y la prueba sigue fallando. ¿Qué es lo primero que miras?', opts: ['Reiniciar el firewall', 'Si he pulsado Aplicar', 'Cambiar de cable'], a: 1, why: 'Hasta aplicar, el firewall sigue con las reglas de antes. Pasa a menudo.' },
    ],
    outro: 'La regla funciona... demasiado bien: destino «cualquiera» incluye los servidores del campus. Hay que afinarla.',
  },
  {
    id: 'f3', title: 'La primera que coincide', th: 'seq', view: 'panel', setup: S({ mut: OPEN_WIFI, term: 'movil' }),
    intro: `<p>Las reglas se leen <b>de arriba abajo</b>, y la <b>primera</b> que coincide con el paquete decide. Las de debajo ni se miran.</p><p>Ahora INVITADOS tiene «dejar pasar todo». Si añades debajo «bloquear lo que vaya a la LAN», no sirve de nada: el paquete ya coincidió con la de arriba.</p>`,
    points: [['seq', 'De arriba abajo.'], ['gw', 'Gana la primera.'], ['warn', 'Lo concreto, arriba.']],
    steps: [
      { t: 'En <b>Reglas → INVITADOS</b>, añade: <b>bloquear</b>, todos, de <b>INVITADOS net</b> a <b>LAN net</b>. Guarda.', ok: () => ruleIn(st().cfg, 'wifi', (r) => r.act !== 'pass' && r.src === 'net:wifi' && r.dst === 'net:lan') >= 0, where: 'panel', focus: '[data-ptab="wifi"],[data-add-rule]' },
      { t: '<b>Aplica</b> y prueba <b>Invitado → notas (5432)</b>: sigue llegando. ¿Qué regla decide?', ok: () => ruleIn(st().run, 'wifi', (r) => r.act !== 'pass' && r.dst === 'net:lan') >= 0 && gev.has('test-movil-notas-ok'), where: 'lab', focus: '#fwdest,#fwgo' },
      { t: 'Sube el bloqueo por encima de «Invitados: todo» con la flecha <b>↑</b>.', ok: () => { const C = st().cfg; const b = ruleIn(C, 'wifi', (r) => r.act !== 'pass' && r.dst === 'net:lan'); const p = ruleIn(C, 'wifi', (r) => r.act === 'pass' && r.dst === 'any'); return b >= 0 && (p < 0 || b < p); }, where: 'panel', focus: '[data-up]' },
      { t: 'Aplica y prueba otra vez <b>Invitado → notas</b>.', ok: () => !ok('movil', 'notas') && ev(/^test-movil-notas-(timeout|refused)$/), where: 'lab', focus: '#fwgo' },
      { t: 'Comprueba que <b>Invitado → web de Internet</b> sigue funcionando.', ok: () => gev.has('reach-movil-web-inet'), where: 'lab', focus: '#fwdest,#fwgo' },
    ],
    quiz: [
      { q: 'Regla 1: dejar pasar todo. Regla 2: bloquear lo que va a la LAN. ¿Llega un invitado a la LAN?', opts: ['No, la regla 2 lo bloquea', 'Sí: coincide con la 1 y ya no se mira la 2', 'Depende del puerto'], a: 1, why: 'Gana la primera que coincide. Las excepciones (lo concreto) van arriba; lo general, abajo.' },
    ],
    outro: 'Lo concreto arriba, lo general abajo. Pero aún llegan a la DMZ, y a cualquier red nueva que montes. Mejor decir «solo Internet».',
  },
  {
    id: 'f4', title: 'Alias: solo Internet', th: 'mask', view: 'panel',
    setup: S({ term: 'movil', mut: (C) => C.rules.wifi.push(R('block', 'any', 'net:wifi', 'net:lan', '', 'Nada a la LAN'), R('pass', 'any', 'net:wifi', 'any', '', 'Invitados: todo')) }),
    intro: `<p>Los invitados ya no llegan a la LAN, pero sí a Moodle y al correo, en la DMZ. Ir bloqueando red por red se olvida fácil.</p><p>Mejor al revés: «dejar pasar a todo <b>menos</b> las redes privadas». Las tres redes privadas (10.x, 172.16-31.x y 192.168.x) se guardan con un nombre: un <b>alias</b>. Y la casilla <b>no</b> delante del destino lo da la vuelta.</p>`,
    points: [['mask', 'Un nombre para varias redes.'], ['filter', '«no» = todo menos esto.'], ['dns', 'Ojo con el DNS.']],
    steps: [
      { t: 'En <b>Reglas → Alias</b>, crea <b>redes_privadas</b> (hay un botón que la rellena).', ok: () => st().cfg.aliases.some((a) => a.name === 'redes_privadas' && a.items.includes('10.0.0.0/8')), where: 'panel', focus: '[data-ptab="alias"],[data-a-rfc]' },
      { t: 'En <b>INVITADOS</b>, cambia «Invitados: todo» para que el destino sea <b>no redes_privadas</b>. Guarda y aplica.', ok: () => ruleIn(st().run, 'wifi', (r) => r.act === 'pass' && r.dst === '!redes_privadas') >= 0 && ruleIn(st().run, 'wifi', (r) => r.act === 'pass' && r.dst === 'any') < 0, where: 'panel', focus: '[data-ptab="wifi"],[data-edit]' },
      { t: 'Prueba <b>Invitado → Moodle (443)</b>: ya no llega.', ok: () => !ok('movil', 'moodle') && gev.has('test-movil-moodle-timeout'), where: 'lab', focus: '#fwdest,#fwgo' },
      { t: 'Prueba <b>Invitado → DNS del firewall</b>: ¡tampoco! Sin DNS no hay web que valga.', ok: () => gev.has('test-movil-dns-fw-timeout'), where: 'lab', focus: '#fwdest,#fwgo' },
      { t: 'Arriba del todo en INVITADOS: dejar pasar <b>TCP/UDP</b> de INVITADOS net a <b>INVITADOS address</b>, puerto <b>53</b>. Aplica y prueba el DNS.', ok: () => gev.has('reach-movil-dns-fw'), where: 'panel', focus: '[data-add-rule],[data-up]' },
    ],
    quiz: [
      { q: 'Destino «no redes_privadas». ¿A cuál de estas llega un invitado?', opts: ['10.34.100.10', '192.168.1.1', '93.184.215.14'], a: 2, why: 'Las dos primeras son privadas. La tercera es de Internet.' },
      { q: '¿Por qué falló el DNS del firewall?', opts: ['Unbound estaba apagado', 'El firewall, para los invitados, es 10.34.50.1: una IP privada', 'El DNS va por TCP'], a: 1, why: 'Su puerta de enlace y su DNS es la IP del firewall en esa red, que es privada. Hay que dejarla pasar aparte, y antes.' },
    ],
    outro: 'Un alias, una regla y una excepción para el DNS: la Wi-Fi de invitados como se monta de verdad.',
  },
  {
    id: 'f5', title: 'El firewall recuerda', th: 'shake', view: 'lab', setup: S({ term: 'atacante' }),
    intro: `<p>El PC del aula pide una web. La petición entra por la LAN y la deja pasar «LAN a todo». Pero la <b>respuesta</b> vuelve de Internet, entra por la <b>WAN</b>... y la WAN no tiene ninguna regla. ¿Cómo pasa?</p><p>El firewall es <b>con estado</b> (stateful): cuando deja pasar una conexión, la apunta en su <b>tabla de estados</b>. Lo que llega y pertenece a una conexión apuntada pasa sin mirar las reglas. Lo que llega sin que nadie lo haya pedido, no.</p>`,
    points: [['shake', 'Recuerda las conexiones.'], ['seq', 'La respuesta pasa sola.'], ['lock', 'Lo no pedido, fuera.']],
    steps: [
      { t: 'Prueba <b>PC del aula → web de Internet</b> y mira volver la respuesta.', ok: () => gev.has('test-pc-aula-web-inet-ok'), where: 'lab', focus: '#fwfrom,#fwdest,#fwgo' },
      { t: 'En el <b>Registro</b>, arriba, la tabla de <b>Estados</b>: ahí está esa conexión.', ok: () => gev.has('view-logs') && gev.has('state-new'), where: 'logs', focus: '[data-state]' },
      { t: 'En el <b>Terminal</b> del <b>atacante</b>, manda algo que nadie pidió: <code>nc -vz 198.51.100.2 50123</code>.', ok: () => ev(/^test-atacante-tcp-\d+-timeout$/), where: 'term', focus: '[data-term-pick]' },
      { t: 'Cambia a la <b>Consola del firewall</b> y mira los estados como los ve pf: <code>pfctl -ss</code>.', ok: () => gev.has('pfctl-ss'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En el Mapa, <b>Pasar 1 minuto</b>: las conexiones cortas se olvidan.', ok: () => gev.has('tick'), where: 'lab', focus: '[data-time="60"]' },
    ],
    quiz: [
      { q: 'Para que la LAN navegue, ¿hace falta una regla en la WAN que deje entrar las respuestas?', opts: ['Sí, una por cada web', 'No: las respuestas pasan por el estado que se abrió a la ida', 'Sí, la del puerto 443'], a: 1, why: 'Eso es un firewall con estado. Uno sin estado (como las ACL simples de un router) sí necesitaría reglas para la vuelta.' },
      { q: '¿Qué guarda la tabla de estados?', opts: ['Las reglas', 'Las conexiones abiertas: origen, destino, puertos y en qué punto van', 'Las contraseñas'], a: 1, why: 'Cada fila es una conexión. pfctl -ss las enseña.' },
    ],
    outro: 'Las reglas deciden quién puede empezar una conversación; el estado deja que siga. Lo vas a necesitar en la lección 9.',
  },
  {
    id: 'f6', title: 'Bloquear o rechazar', th: 'mute', view: 'panel', setup: S({ term: 'pc-aula' }),
    intro: `<p>Un PC infectado del aula puede mandar spam directamente al puerto <b>25</b> de servidores de Internet, y el campus acaba en listas negras. Se corta en la LAN.</p><p>Hay dos formas de cortar. <b>Bloquear</b> tira el paquete sin decir nada: el programa espera hasta rendirse. <b>Rechazar</b> contesta «no» al momento. Dentro de casa, rechazar es más amable (los programas fallan enseguida); hacia Internet se bloquea: al atacante, ni una pista.</p>`,
    points: [['mute', 'Bloquear: silencio.'], ['warn', 'Rechazar: «no».'], ['scan', 'Lo que ve un escaneo.']],
    steps: [
      { t: 'En <b>Reglas → LAN</b>, añade <b>bloquear</b>, <b>TCP</b>, de LAN net a cualquiera, puerto <b>25</b>, y súbela <b>encima</b> de «Default allow». Aplica.', ok: () => { const C = st().run; const b = ruleIn(C, 'lan', (r) => r.act !== 'pass' && r.port === '25'); const a = ruleIn(C, 'lan', (r) => r.act === 'pass' && r.dst === 'any'); return b >= 0 && (a < 0 || b < a); }, where: 'panel', focus: '[data-add-rule],[data-up],[data-apply]' },
      { t: 'En el <b>Terminal</b> del PC del aula: <code>nc -vz 93.184.215.14 25</code>. Cuenta lo que tarda.', ok: () => gev.has('test-pc-aula-tcp-25-timeout'), where: 'term', focus: '.sug button' },
      { t: 'Cambia esa regla a <b>Rechazar</b> y aplica.', ok: () => { const C = st().run; const b = ruleIn(C, 'lan', (r) => r.act === 'reject' && r.port === '25'); const a = ruleIn(C, 'lan', (r) => r.act === 'pass' && r.dst === 'any'); return b >= 0 && (a < 0 || b < a); }, where: 'panel', focus: '[data-edit]' },
      { t: 'Repite el <code>nc</code>: ahora el «no» llega al momento.', ok: () => gev.has('test-pc-aula-tcp-25-refused'), where: 'term', focus: '.sug button' },
      { t: 'Desde el <b>atacante</b>: <code>nmap 198.51.100.2</code>. Lo bloqueado sale <b>filtered</b>.', ok: () => gev.has('nmap-atacante'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'Un escaneo dice «filtered». ¿Qué ha pasado?', opts: ['El puerto está abierto', 'No contestó nadie: un firewall lo tiró', 'El equipo dijo que no hay nada'], a: 1, why: '«closed» es que alguien contestó «no» (rechazo o puerto cerrado). «filtered» es silencio.' },
      { q: '¿Qué usarías en la WAN para lo que llega de Internet?', opts: ['Rechazar, para que lo sepan', 'Bloquear: sin respuesta, el atacante aprende menos y gasta más tiempo', 'Da igual'], a: 1, why: 'Hacia fuera, silencio. Hacia dentro, rechazar evita esperas a tus usuarios.' },
    ],
    outro: 'El mismo «no», dicho de dos maneras. Y se nota en cuánto tarda en fallar el programa.',
  },
  {
    id: 'f7', title: 'Publicar Moodle', th: 'nat', view: 'panel', setup: S({ term: 'casa', mut: (C) => C.fwd.push(F(443, MOODLE, 443, 'Moodle https')) }),
    intro: `<p>Desde casa, el campus es <b>una sola IP</b>: 198.51.100.2, la del firewall. Moodle tiene una privada, 10.34.100.10, que en Internet no existe. La <b>redirección de puertos</b> (NAT) dice: «lo que llegue a la WAN por el 443, mándalo a Moodle».</p><p>Pero redirigir no es permitir: hace falta además una <b>regla en la WAN</b>. Y como el firewall cambia el destino <b>antes</b> de mirar las reglas, la regla tiene que apuntar a la IP de <b>dentro</b>.</p>`,
    points: [['nat', 'Una IP para todo.'], ['route', 'Redirigir el puerto.'], ['filter', 'Y además, la regla.']],
    steps: [
      { t: 'Prueba <b>Un estudiante en casa → Moodle (443)</b>: no llega.', ok: () => gev.has('test-casa-moodle-timeout'), where: 'lab', focus: '#fwfrom,#fwdest,#fwgo' },
      { t: 'Mira la pestaña <b>NAT</b> de Reglas: la redirección ya está.', ok: () => gev.has('ptab-nat'), where: 'panel', focus: '[data-ptab="nat"]' },
      { t: 'En <b>WAN</b>, añade: dejar pasar <b>TCP</b> de cualquiera a <b>10.34.100.10</b> (otra IP), puerto <b>443</b>. Aplica.', ok: () => ruleIn(st().run, 'wan', (r) => r.act === 'pass' && r.dst === MOODLE && (r.port === '443' || r.port === '')) >= 0, where: 'panel', focus: '[data-ptab="wan"],[data-add-rule]' },
      { t: 'Prueba otra vez desde casa.', ok: () => gev.has('reach-casa-moodle'), where: 'lab', focus: '#fwgo' },
      { t: 'Moodle también contesta en el 80 (para mandar a https). Añade en <b>NAT</b> la redirección del <b>80</b> a Moodle, con su regla, y aplica.', ok: () => http80(st()), where: 'panel', focus: '[data-ptab="nat"],[data-f-port],[data-f-save]' },
    ],
    quiz: [
      { q: 'La redirección del 443 a Moodle existe. ¿Basta?', opts: ['Sí', 'No: hace falta una regla en la WAN que lo deje pasar', 'Solo con reiniciar'], a: 1, why: 'NAT cambia la dirección; las reglas deciden si pasa. Por eso OPNsense ofrece crear la regla a la vez.' },
      { q: '¿A qué destino apunta la regla de la WAN?', opts: ['A la IP pública, 198.51.100.2', 'A la IP de Moodle, 10.34.100.10', 'A cualquiera'], a: 1, why: 'Cuando se miran las reglas, el destino ya se ha cambiado. Con la pública, no coincide.' },
    ],
    outro: 'Moodle se ve desde fuera por el 80 y el 443, y nada más del campus. Pero ¿y si alguien rompe Moodle?',
  },
  {
    id: 'f8', title: 'Una DMZ que no entra en la LAN', th: 'split', view: 'dash', setup: S({ parts: ['dmz-pub'], term: 'web' }),
    intro: `<p>Moodle está abierto a Internet: si tiene un fallo, alguien puede acabar dentro. Por eso no vive en la LAN sino en la <b>DMZ</b>, una zona aparte. Si lo rompen, desde ahí no tienen que poder tocar los PC ni los servidores internos.</p><p>Moodle necesita dos cosas: <b>Internet</b> (actualizaciones) y la <b>base de datos de notas</b>, en la LAN, por el 5432. Ni una más. Ahora mismo la DMZ no tiene reglas: no puede nada.</p>`,
    points: [['split', 'Una zona aparte.'], ['server', 'Solo lo que necesita.'], ['guard', 'Si cae, no salta.']],
    steps: [
      { t: 'En la <b>Matriz</b>, pulsa <b>Moodle → Web de Internet</b>: bloqueado.', ok: () => gev.has('cell-web-web-inet'), where: 'dash', focus: '[data-cell="web:web-inet"]' },
      { t: 'En <b>Reglas → DMZ</b>: dejar pasar <b>TCP</b> de <b>10.34.100.10</b> a <b>10.34.10.30</b>, puerto <b>5432</b>.', ok: () => ruleIn(st().cfg, 'dmz', (r) => r.act === 'pass' && (r.src === MOODLE || r.src === 'net:dmz') && r.dst === NOTAS && r.port === '5432') >= 0, where: 'panel', focus: '[data-ptab="dmz"],[data-add-rule]' },
      { t: 'Y debajo, la salida a Internet: de DMZ net a <b>no redes_privadas</b> (crea el alias si no está). Aplica.', ok: () => ok('web', 'web-inet') && ok('web', 'notas'), where: 'panel', focus: '[data-add-rule],[data-apply]' },
      { t: 'En la Matriz, <b>Moodle → PC del aula 445</b>: tiene que seguir bloqueado.', ok: () => !ok('web', 'pc-smb') && gev.has('cell-web-pc-smb'), where: 'dash', focus: '[data-cell="web:pc-smb"]' },
      { t: 'En el <b>Terminal</b> de Moodle: <code>nc -vz notas.umcc.cu 5432</code> (sí) y <code>ssh admin@10.34.10.30</code> (no).', ok: () => gev.has('test-web-tcp-5432-ok') && ev(/^test-web-tcp-22-(timeout|refused)$/), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: '¿Por qué Moodle está en la DMZ y no en la LAN?', opts: ['Va más rápido', 'Está expuesto a Internet: si lo rompen, que no esté junto a los PC', 'Para tener otra IP'], a: 1, why: 'La DMZ limita el daño. Desde ahí solo se llega a lo que dejan sus reglas.' },
      { q: 'Moodle → notas por el 5432 sí, por SSH no. ¿Por qué no abrir todo a notas?', opts: ['Da igual', 'Mínimo privilegio: si Moodle cae, el atacante solo tiene la puerta de la base de datos', 'SSH no funciona en la DMZ'], a: 1, why: 'Cada puerto abierto es un camino más. Solo lo que hace falta.' },
    ],
    outro: 'La DMZ sale a Internet y habla con la base de datos por un único puerto. Lo demás de la LAN, cerrado.',
  },
  {
    id: 'f9', title: 'Quitar la regla no basta', th: 'spy', view: 'logs', setup: S(INTRUSO),
    intro: `<p>Alguien abrió «provisionalmente» todo Moodle a Internet, SSH incluido. Un atacante probó contraseñas y entró: tiene una <b>sesión SSH abierta</b> desde hace 40 minutos.</p><p>Quitas la regla y la redirección del 22, aplicas... y el atacante sigue dentro. Su conexión ya está en la <b>tabla de estados</b>, y los paquetes de una conexión que existe pasan sin mirar las reglas. Hay que <b>matar el estado</b>.</p>`,
    points: [['spy', 'Sigue dentro.'], ['shake', 'Su estado sigue vivo.'], ['broken', 'Hay que cortarlo.']],
    steps: [
      { t: 'Mira los <b>Estados</b>: la fila roja es la sesión del atacante. En <b>Pruébalo tú</b> (Mapa), lanza <b>El intruso escribe en su sesión SSH</b>.', ok: () => gev.has('sess-alive'), where: 'lab', focus: '#fwatk,#fwatkgo' },
      { t: 'En <b>Reglas → WAN</b>, borra (o desactiva) «Moodle: todo abierto», y en <b>NAT</b> la redirección del 22. Aplica.', ok: () => !ok('atacante', 'moodle-ssh'), where: 'panel', focus: '[data-ptab="wan"],[data-del],[data-on]' },
      { t: 'Lanza otra vez <b>El intruso escribe en su sesión</b>: ¡sigue dentro!', ok: () => gev.has('sess-alive-blocked'), where: 'lab', focus: '#fwatk,#fwatkgo' },
      { t: 'Mata su estado: botón <b>Matar</b> en el Registro, o <code>pfctl -k 45.155.205.9</code> en la consola del firewall.', ok: () => gev.has('kill-atacante') && !alive(st(), 'atacante', 'web'), where: 'logs', focus: '[data-kill]' },
      { t: 'Una vez más: <b>El intruso escribe en su sesión</b>.', ok: () => gev.has('sess-dead'), where: 'lab', focus: '#fwatkgo' },
    ],
    quiz: [
      { q: 'Quitas una regla que permitía SSH. ¿Qué pasa con las sesiones SSH ya abiertas?', opts: ['Se cortan solas', 'Siguen: pasan por su estado', 'Se cortan al aplicar'], a: 1, why: 'pf no revisa los estados al cambiar las reglas. Hay que borrarlos (pfctl -k, o Diagnóstico → Estados en OPNsense).' },
      { q: 'Y después de echarlo, ¿qué más harías en Moodle?', opts: ['Nada', 'Cambiar contraseñas, mirar qué hizo y quitar SSH con contraseña', 'Reiniciar el firewall'], a: 1, why: 'Cortar la conexión no deshace lo que hizo dentro.' },
    ],
    outro: 'Cambiar reglas afecta a las conexiones nuevas. Para echar a alguien que ya está, se mata su estado.',
  },
  {
    id: 'f10', title: 'La consola, solo para informática', th: 'lock', view: 'panel', setup: S({ parts: ['dmz-pub', 'dmz-out', 'wifi'], term: 'pc-aula' }),
    intro: `<p>Desde cualquier PC del aula se abre la consola del firewall (https://10.34.10.1). Con una contraseña robada, cualquiera la cambia. Tiene que verla solo <b>informática</b>.</p><p>Hay una trampa: OPNsense trae la <b>regla anti-bloqueo</b>, que deja entrar a la consola desde la LAN <b>antes que ninguna otra regla</b>. Existe para que no te dejes fuera tú mismo. Así que primero se escribe la regla para informática, y solo después se quita la anti-bloqueo.</p>`,
    points: [['lock', 'La consola, cerrada.'], ['mask', 'Un alias: los de IT.'], ['warn', 'Cuidado: no te encierres.']],
    steps: [
      { t: 'Prueba <b>PC del aula → Consola del firewall</b>: entra.', ok: () => gev.has('test-pc-aula-gui-ok'), where: 'lab', focus: '#fwfrom,#fwdest,#fwgo' },
      { t: 'Crea el alias <b>admins</b> (equipos) con <code>10.34.10.5</code>.', ok: () => st().cfg.aliases.some((a) => a.type === 'host' && a.items.includes('10.34.10.5')), where: 'panel', focus: '[data-ptab="alias"],[data-a-name]' },
      { t: 'En <b>LAN</b>, arriba del todo: dejar pasar TCP de <b>admins</b> a <b>Este firewall</b>, puerto 443. Justo debajo: <b>rechazar</b> TCP de LAN net a <b>Este firewall</b>, puerto 443.', ok: () => { const N = asIf((C) => (C.opt.antilock = false)); return reach(N, 'pc-it', 'gui') && !guiAny(N, 'pc-aula') && reach(N, 'pc-aula', 'web-inet'); }, where: 'panel', focus: '[data-ptab="lan"],[data-add-rule],[data-up]' },
      { t: 'Aplica y prueba <b>PC del aula → Consola</b>: ¡sigue entrando! Mira qué regla decide.', ok: () => gev.has('antilock-wins'), where: 'lab', focus: '#fwgo' },
      { t: 'En <b>Ajustes</b>, quita la <b>regla anti-bloqueo</b> y aplica.', ok: () => !st().run.opt.antilock && ok('pc-it', 'gui'), where: 'panel', focus: '[data-ptab="opt"],[data-opt="antilock"]' },
      { t: 'Prueba: <b>PC de informática → Consola</b> (sí) y <b>PC del aula → Consola</b> (no).', ok: () => gev.has('reach-pc-it-gui') && ev(/^test-pc-aula-gui-(timeout|refused)$/), where: 'lab', focus: '#fwfrom,#fwgo' },
    ],
    quiz: [
      { q: '¿Para qué existe la regla anti-bloqueo?', opts: ['Para bloquear atacantes', 'Para que un error en las reglas no te deje sin acceso a la consola desde la LAN', 'Para la Wi-Fi'], a: 1, why: 'Por eso va antes que todo. Se quita solo cuando ya hay otra regla que te deja entrar.' },
      { q: 'Destino «LAN address» o «Este firewall»: ¿cuál cierra mejor la consola?', opts: ['LAN address', 'Este firewall: incluye todas sus IP, también la de la WAN', 'Son iguales'], a: 1, why: 'La consola escucha en todas las IP del firewall. Si cierras solo 10.34.10.1, desde la LAN aún se entra por 198.51.100.2.' },
    ],
    outro: 'La consola, solo desde informática. Siempre en ese orden: primero la regla que te deja entrar, luego quitar la anti-bloqueo.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'r1', lvl: 'BÁSICO', title: 'Wi-Fi de invitados', th: 'mix', view: 'panel',
    brief: 'La Wi-Fi de invitados acaba de crearse y no tiene reglas. Que naveguen, y nada más: ni el campus ni la consola del firewall.',
    hints: ['El DNS del firewall está en una IP privada: déjalo pasar antes.', '«no redes_privadas» deja pasar 198.51.100.2, que también es el firewall.', 'Un bloqueo a «Este firewall» lo arregla, si va antes de la salida a Internet.'],
    setup: S({ term: 'movil' }),
    checks: [
      ['Los invitados navegan y resuelven nombres', () => ok('movil', 'web-inet') && ok('movil', 'dns-fw')],
      ['No llegan a nada del campus (LAN ni DMZ)', () => !ok('movil', 'notas') && !ok('movil', 'moodle') && !ok('movil', 'pc-smb') && !ok('movil', 'smtp')],
      ['Ni a la consola del firewall, por ninguna de sus IP', () => !guiAny(st(), 'movil')],
    ],
  },
  {
    id: 'r2', lvl: 'BÁSICO', title: 'Publicar Moodle', th: 'web', view: 'panel',
    brief: 'Moodle (10.34.100.10) tiene que verse desde Internet por http y https. Desde fuera no se tiene que ver nada más.',
    hints: ['NAT: una redirección por puerto.', 'Marca «crear también la regla», o escríbela a mano con la IP de dentro.'],
    setup: S({ term: 'casa' }),
    checks: [
      ['Desde casa se entra en Moodle por https', () => ok('casa', 'moodle')],
      ['Y por http (80)', () => http80(st())],
      ['Un escaneo desde Internet solo ve abiertos el 80 y el 443', () => openPorts(st()) === '80,443'],
    ],
  },
  {
    id: 'r3', lvl: 'INTERMEDIO', title: 'Una DMZ con lo justo', th: 'split', view: 'dash',
    brief: 'Moodle y el correo ya se ven desde Internet, pero la DMZ no tiene reglas. Moodle necesita Internet y la base de notas (5432). El correo, solo Internet. Nada más hacia la LAN.',
    hints: ['Origen: la IP de Moodle, no toda la DMZ, para la base de datos.', 'Para Internet: destino «no redes_privadas».'],
    setup: S({ parts: ['dmz-pub'], term: 'web' }),
    checks: [
      ['Moodle llega a la base de notas y a Internet', () => ok('web', 'notas') && ok('web', 'web-inet')],
      ['Moodle no llega a nada más de la LAN', () => !ok('web', 'pc-smb') && decide(st(), MOODLE, NOTAS, 'tcp', 22).res !== 'ok' && decide(st(), MOODLE, ip('pc-it'), 'tcp', 22).res !== 'ok'],
      ['El correo sale a Internet y no toca la LAN', () => ok('mail', 'web-inet') && !ok('mail', 'notas') && !ok('mail', 'pc-smb')],
    ],
  },
  {
    id: 'r4', lvl: 'INTERMEDIO', title: 'Tres reglas mal puestas', th: 'broken', view: 'dash',
    brief: 'Alguien estuvo haciendo pruebas y se fue sin terminar. Los PC no salen, Moodle no se ve desde casa y los invitados no resuelven nombres.',
    hints: ['En la LAN, ¿qué regla está arriba?', 'En la WAN, ¿a qué IP apunta la regla de Moodle?', 'El DNS va por UDP.'],
    setup: S(BROKEN),
    checks: [
      ['Los PC del aula salen a Internet', () => ok('pc-aula', 'web-inet')],
      ['Desde casa se llega a Moodle', () => ok('casa', 'moodle')],
      ['Los invitados resuelven nombres', () => ok('movil', 'dns-fw')],
    ],
  },
  {
    id: 'r5', lvl: 'INTERMEDIO', title: 'Echar al intruso', th: 'spy', view: 'logs',
    brief: 'Moodle quedó abierto entero a Internet y alguien entró por SSH. Échalo, que no pueda volver, y que Moodle siga funcionando para los estudiantes.',
    hints: ['Cambiar las reglas no corta lo que ya está abierto.', 'Estados: Matar, o pfctl -k.'],
    setup: S(INTRUSO),
    checks: [
      ['El intruso ya no tiene sesión', () => !alive(st(), 'atacante', 'web')],
      ['No puede volver a entrar por SSH', () => !ok('atacante', 'moodle-ssh') && !openPorts(st()).split(',').includes('22')],
      ['Moodle sigue abierto (443)', () => ok('casa', 'moodle')],
    ],
  },
  {
    id: 'r6', lvl: 'AVANZADO', title: 'Solo informática toca el firewall', th: 'lock', view: 'panel',
    brief: 'La consola web (443) y el SSH del firewall, solo desde el PC de informática (10.34.10.5). Que nadie más pueda, por ninguna de las IP del firewall. Y sin romper la navegación.',
    hints: ['Antes de quitar la anti-bloqueo, la regla para informática.', '«Este firewall» incluye todas sus IP.', 'Un alias de puertos: 22 y 443.'],
    setup: S({ parts: ['dmz-pub', 'dmz-out', 'wifi'], term: 'pc-it' }),
    checks: [
      ['Informática entra en la consola y por SSH', () => ok('pc-it', 'gui') && decide(st(), ip('pc-it'), '10.34.10.1', 'tcp', 22).target === 'fw' && decide(st(), ip('pc-it'), '10.34.10.1', 'tcp', 22).res === 'ok'],
      ['Nadie más: ni el aula, ni los invitados, ni la DMZ', () => !['pc-aula', 'movil', 'web'].some((f) => guiAny(st(), f))],
      ['El aula sigue navegando', () => ok('pc-aula', 'web-inet')],
    ],
  },
  {
    id: 'r7', lvl: 'AVANZADO', title: 'El campus completo', th: 'build', view: 'panel',
    brief: 'Firewall recién instalado. Móntalo entero: Moodle y correo publicados, la DMZ con lo justo, invitados solo a Internet y la consola solo para informática. Y todo aplicado.',
    hints: ['Por partes: NAT y WAN, luego DMZ, luego INVITADOS, luego la consola.', 'Usa la Matriz para ver cómo va.'],
    setup: S({ term: 'pc-it' }),
    checks: [
      ['Desde Internet: Moodle (80 y 443) y correo (25), nada más', () => ok('casa', 'moodle') && http80(st()) && ok('casa', 'smtp') && openPorts(st()) === '25,80,443'],
      ['DMZ: Moodle a notas y a Internet; nada más a la LAN', () => ok('web', 'notas') && ok('web', 'web-inet') && !ok('web', 'pc-smb') && !ok('mail', 'notas')],
      ['Invitados: solo Internet', () => ok('movil', 'web-inet') && ok('movil', 'dns-fw') && !ok('movil', 'notas') && !ok('movil', 'moodle') && !guiAny(st(), 'movil')],
      ['La consola, solo para informática', () => ok('pc-it', 'gui') && !['pc-aula', 'movil', 'web'].some((f) => guiAny(st(), f))],
      ['Todo aplicado', () => !dirty(st()) && st().run.rules.wan.length > 0],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'fabrica', title: 'Recién instalado', th: 'fw', desc: 'La LAN sale a todo; WAN, DMZ e invitados sin reglas.', make: S() },
  { id: 'bien', title: 'Bien montado', th: 'guard', view: 'dash', desc: 'Moodle y correo publicados, DMZ con lo justo, invitados a Internet y la consola solo para informática.', make: S({ parts: ['dmz-pub', 'dmz-out', 'wifi', 'gui', 'smtp'] }) },
  { id: 'wifi-abierta', title: 'Invitados sin límites', th: 'mix', view: 'dash', desc: 'Una sola regla en INVITADOS: todo a todo. Mira la Matriz.', make: S({ mut: OPEN_WIFI, term: 'movil' }) },
  { id: 'dmz-abierta', title: 'DMZ sin muros', th: 'warn', view: 'dash', desc: 'Moodle publicado, y la DMZ puede ir a cualquier sitio, LAN incluida.', make: S({ parts: ['dmz-pub'], mut: (C) => C.rules.dmz.push(R('pass', 'any', 'net:dmz', 'any', '', 'DMZ a todo')), term: 'web' }) },
  { id: 'intruso', title: 'Un intruso dentro', th: 'spy', view: 'logs', desc: 'Alguien entró por SSH en Moodle y tiene la sesión abierta.', make: S(INTRUSO) },
  { id: 'rota', title: 'Tres reglas mal puestas', th: 'broken', view: 'dash', desc: 'Una regla de pruebas arriba, una regla a la IP equivocada y un DNS que solo deja TCP.', make: S(BROKEN) },
];
