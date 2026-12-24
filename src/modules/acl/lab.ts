// Módulo 21: Listas de control de acceso. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev } from '../../labs/acl/store.svelte';
import { reach, decide, aclOf, isAny, usedAt, type Ace, type Dest } from '../../engine/acl';
import { net, good, P, type Opt } from '../../labs/acl/scene';

const S = (o: Opt = {}) => () => net(o);
const st = () => G.S;
const ok = (f: string, d: Dest) => reach(st(), f, d);
const C = () => st().cfg;
/** la primera línea (sin comentarios) de la ACL que cumpla f; -1 si no hay */
const ace = (name: string, f: (a: Ace) => boolean) => (aclOf(C(), name)?.aces ?? []).findIndex((a) => a.rem === undefined && f(a));
const net0 = (a: Ace, ip: string, wc: string) => a.src.ip === ip && a.src.wc === wc;
const NOTAS = '10.34.30.10';
const MOODLE = '10.34.30.20';
const toNotas = (a: Ace) => (a.dst.ip === NOTAS && a.dst.wc === '0.0.0.0') || isAny(a.dst);

const WRONG_DIR = ['access-list 110 remark Que las aulas no lleguen al servidor de notas', 'access-list 110 deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10', 'access-list 110 permit ip any any', 'interface g0/2', 'ip access-group 110 in'];
const NO_RETURN = ['ip access-list extended PROTEGE-AULAS', 'remark Que nadie abra conexiones con los PC de las aulas', 'deny ip any 10.34.10.0 0.0.0.255', 'interface g0/0', 'ip access-group PROTEGE-AULAS out'];
const ONLY_DENY = ['access-list 10 remark Fuera el laboratorio de los servidores', 'access-list 10 deny host 10.34.10.140', 'interface g0/2', 'ip access-group 10 out'];
const BROKEN = ['ip access-list extended AULAS-IN', 'permit ip any any', 'deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10', 'interface g0/0', 'ip access-group AULAS-IN out', 'access-list 15 permit host 10.34.99.10', 'line vty 0 4', 'access-class 51 in'];

export const LESSONS: Lesson[] = [
  {
    id: 'a1', title: 'Un router que lo deja pasar todo', th: 'route', view: 'lab', setup: S(),
    intro: `<p>En el núcleo del campus hay un router, <b>R1</b>, con una interfaz para cada red: las aulas, los profesores, los servidores, la red de gestión de informática y la salida hacia el firewall. Todo lo que va de una red a otra <b>pasa por él</b>.</p><p>Un router enruta: si sabe llegar, deja pasar. Así que ahora mismo un estudiante llega al servidor de notas por SSH, y a la consola del router por telnet. Para poner orden, el router tiene <b>listas de control de acceso</b> (ACL): listas de líneas <code>permit</code> y <code>deny</code> que se cuelgan de una interfaz, en un sentido.</p>`,
    points: [['route', 'R1 une las redes.'], ['warn', 'Sin ACL, todo pasa.'], ['filter', 'Una ACL filtra.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>: desde el <b>PC del aula</b> a <b>Notas por SSH (22)</b>. Llega. Mala noticia.', ok: () => gev.has('test-aula1-notas-ssh-ok'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
      { t: 'Ahora <b>PC del aula</b> a <b>El router por telnet (23)</b>. También.', ok: () => gev.has('test-aula1-r1-telnet-ok'), where: 'lab', focus: '#acdest,#acgo' },
      { t: 'En la <b>Terminal</b>, la de <b>R1</b>, escribe <code>show access-lists</code>: no hay ninguna.', ok: () => gev.has('show-acl'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En la <b>Matriz</b>, todo verde. Pulsa <b>PC del aula → Notas SSH</b> y lee por qué.', ok: () => gev.has('cell-aula1-notas-ssh'), where: 'dash', focus: '[data-cell="aula1:notas-ssh"]' },
    ],
    quiz: [
      { q: '¿Qué hace un router sin ACL con un paquete que sabe enrutar?', opts: ['Lo tira por seguridad', 'Lo deja pasar', 'Pregunta al firewall'], a: 1, why: 'Un router enruta. Filtrar es algo que hay que pedirle, con ACL.' },
      { q: 'El PC del aula y el del laboratorio están en la misma red. ¿Puede una ACL de R1 filtrar lo que se mandan?', opts: ['Sí', 'No: van directo por el switch, sin pasar por el router', 'Solo con una extendida'], a: 1, why: 'Las ACL de un router solo ven lo que lo atraviesa.' },
    ],
    outro: 'Una ACL es una lista de líneas permit y deny que se pone en una interfaz, para lo que entra o para lo que sale. Antes de escribirlas, hay que aprender a decir «qué direcciones»: las wildcards.',
  },
  {
    id: 'a2', title: 'Wildcards: la máscara al revés', th: 'mask', view: 'wild', setup: S(),
    intro: `<p>Las ACL no dicen «10.34.10.0/24». Dicen <code>10.34.10.0 0.0.0.255</code>: una dirección y una <b>wildcard</b>. Cada bit de la wildcard dice si ese bit de la IP <b>importa</b> (0) o <b>da igual</b> (1).</p><p>Para una red normal, la wildcard es la máscara al revés: 255.255.255.0 da 0.0.0.255. Un solo equipo es 0.0.0.0 (se escribe <code>host</code>) y todo es 255.255.255.255 (se escribe <code>any</code>).</p>`,
    points: [['mask', '0: tiene que coincidir.'], ['bits', '1: da igual.'], ['ipnet', 'Máscara al revés.']],
    steps: [
      { t: 'Pulsa <b>las aulas (/24)</b>: abarca el PC del aula y el del laboratorio. Mira los bits.', ok: () => gev.has('wc-aula1+lab'), where: 'wild', focus: '[data-wc-preset]' },
      { t: 'Escribe la wildcard de <b>un solo equipo</b>: el PC del aula, <code>10.34.10.21</code>.', ok: () => gev.has('wcn-aula1-1'), where: 'wild', focus: '[data-wc-ip],[data-wc-wc]' },
      { t: 'Ahora solo la <b>segunda mitad</b> de las aulas (de .128 a .255), donde está el laboratorio.', ok: () => gev.has('wcn-lab-128'), where: 'wild', focus: '[data-wc-ip],[data-wc-wc]' },
      { t: 'Y <b>todo el campus</b>: 10.34.0.0 con la wildcard que corresponda a un /16.', ok: () => [...gev].some((e) => /^wcn-.*admin-65536$/.test(e)), where: 'wild', focus: '[data-wc-ip],[data-wc-wc]' },
      { t: 'Escribe <code>10.34.10.77</code> con <code>0.0.0.255</code>: mira cómo la guarda IOS.', ok: () => gev.has('wc-norm'), where: 'wild', focus: '[data-wc-ip]' },
    ],
    quiz: [
      { q: '¿Qué wildcard corresponde a la máscara 255.255.255.224 (/27)?', opts: ['0.0.0.224', '0.0.0.31', '0.0.0.32'], a: 1, why: '255 − 224 = 31. Los 5 últimos bits dan igual: 32 direcciones.' },
      { q: '¿Qué abarca 10.34.10.128 0.0.0.127?', opts: ['Solo 10.34.10.128', 'De 10.34.10.128 a 10.34.10.255', 'Toda la red 10.34.10.0/24'], a: 1, why: 'Los 7 últimos bits dan igual: 128 direcciones a partir de la .128.' },
    ],
    outro: 'Con wildcards se dice cualquier grupo de direcciones: un equipo, una red, media red o todo. Ahora, la primera ACL.',
  },
  {
    id: 'a3', title: 'ACL estándar: solo mira el origen', th: 'filter', view: 'panel', setup: S(),
    intro: `<p>La ACL más sencilla es la <b>estándar</b> (números del 1 al 99): solo mira <b>de dónde viene</b> el paquete. No sabe adónde va ni a qué puerto.</p><p>Por eso se pone <b>cerca del destino</b>: si la pones en la entrada de las aulas, les cortas también Internet. Puesta en la salida hacia los servidores (<b>Gi0/2 out</b>), solo afecta a lo que va a los servidores.</p>`,
    points: [['filter', 'Solo el origen.'], ['port', 'Cerca del destino.'], ['seq', 'De arriba abajo.']],
    steps: [
      { t: 'En <b>ACL</b>, abajo: crea una ACL <b>estándar</b> con el número <b>10</b>.', ok: () => aclOf(C(), '10')?.type === 'std', where: 'panel', focus: '[data-new-type],[data-new-name],[data-new-go]' },
      { t: 'Añádele <code>deny 10.34.10.0 0.0.0.255</code>: origen red + wildcard.', ok: () => ace('10', (a) => a.act === 'deny' && net0(a, '10.34.10.0', '0.0.0.255')) >= 0, where: 'panel', focus: '[data-ace-add="10"],[data-form]' },
      { t: 'Y debajo <code>permit any</code>. (Sin ella, lo demás también se tira: ya verás por qué.)', ok: () => { const d = ace('10', (a) => a.act === 'deny' && net0(a, '10.34.10.0', '0.0.0.255')); const p = ace('10', (a) => a.act === 'permit' && isAny(a.src)); return d >= 0 && p > d; }, where: 'panel', focus: '[data-ace-add="10"],[data-form]' },
      { t: 'Arriba, en <b>Gi0/2</b> (servidores), pon la 10 en <b>out</b>.', ok: () => C().bind.g2.out === '10', where: 'panel', focus: '[data-bind="g2-out"]' },
      { t: 'Prueba <b>PC del aula → Moodle</b>: filtrado.', ok: () => gev.has('test-aula1-moodle-prohibited'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
      { t: 'Y <b>Profesor → Moodle</b>: llega.', ok: () => gev.has('reach-profe-moodle'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
    ],
    quiz: [
      { q: 'Con una ACL estándar, ¿se puede prohibir a las aulas el servidor de notas pero dejarles Moodle?', opts: ['Sí, con dos líneas', 'No: solo mira el origen, no sabe adónde va el paquete', 'Sí, poniéndola en out'], a: 1, why: 'Para distinguir destinos o puertos hace falta una extendida.' },
      { q: '¿Dónde conviene poner una ACL estándar?', opts: ['Cerca del origen', 'Cerca del destino', 'Da igual'], a: 1, why: 'Cerca del origen cortaría todo lo que mandan esos equipos, vaya adonde vaya.' },
    ],
    outro: 'Funciona, pero las aulas se quedan también sin Moodle y sin el DNS: la estándar no distingue. Antes de arreglarlo, una trampa que todo el mundo pisa.',
  },
  {
    id: 'a4', title: 'El deny que no se ve', th: 'warn', view: 'lab', setup: S({ cmds: ONLY_DENY }),
    intro: `<p>Alguien quiso dejar al <b>laboratorio</b> sin servidores y escribió una ACL de una sola línea: <code>deny host 10.34.10.140</code>. La puso en Gi0/2 out.</p><p>Toda ACL termina con una línea que no se ve: <b>deny any</b>. Lo que no coincide con ninguna línea, se tira. Una ACL con solo un deny lo tira <b>todo</b>.</p>`,
    points: [['warn', 'Al final, deny any.'], ['filter', 'Lo no permitido, fuera.'], ['seq', 'Termina en permit.']],
    steps: [
      { t: 'Prueba <b>Profesor → Moodle</b>. Él no tenía nada que ver.', ok: () => gev.has('test-profe-moodle-prohibited'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
      { t: 'En la <b>Matriz</b>, pulsa <b>Profesor → Moodle</b> y lee qué línea decide.', ok: () => gev.has('cell-profe-moodle'), where: 'dash', focus: '[data-cell="profe:moodle"]' },
      { t: 'En <b>ACL</b>, añade a la 10 una línea <code>permit any</code> (va al final).', ok: () => { const d = ace('10', (a) => a.act === 'deny'); const p = ace('10', (a) => a.act === 'permit' && isAny(a.src)); return p > d; }, where: 'panel', focus: '[data-ace-add="10"]' },
      { t: 'Prueba otra vez <b>Profesor → Moodle</b>.', ok: () => gev.has('reach-profe-moodle'), where: 'lab', focus: '#acgo' },
      { t: 'Y el <b>PC del laboratorio → Moodle</b> sigue filtrado.', ok: () => !ok('lab', 'moodle') && gev.has('test-lab-moodle-prohibited'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
    ],
    quiz: [
      { q: 'Una ACL tiene una sola línea: deny host 10.34.10.140. ¿Qué deja pasar?', opts: ['Todo menos ese equipo', 'Nada', 'Solo ese equipo'], a: 1, why: 'Detrás de la última línea siempre hay un deny any.' },
      { q: '¿Por qué show access-lists no enseña el deny del final?', opts: ['Porque no existe', 'Porque es implícito: está siempre, sin escribirse', 'Porque está desactivado'], a: 1, why: 'Si quieres verlo y contar lo que tira, escribe tú un deny any al final, con log.' },
    ],
    outro: 'Toda ACL acaba en un deny invisible. Si quieres «todo menos esto», la última línea tiene que ser un permit.',
  },
  {
    id: 'a5', title: 'ACL extendida: origen, destino y puerto', th: 'split', view: 'panel', setup: S(),
    intro: `<p>La <b>extendida</b> (100 a 199, o con nombre) mira el <b>protocolo</b>, el <b>origen</b>, el <b>destino</b> y los <b>puertos</b>. Con ella se dice «las aulas no van al servidor de notas, a todo lo demás sí».</p><p>Como sabe exactamente qué cortar, se pone <b>cerca del origen</b>: en la entrada de las aulas (<b>Gi0/0 in</b>). Así lo prohibido se tira nada más llegar, sin cruzar el router.</p>`,
    points: [['split', 'Origen, destino, puerto.'], ['port', 'Cerca del origen.'], ['lock', 'Lo justo.']],
    steps: [
      { t: 'Crea una ACL <b>extendida</b> llamada <b>AULAS-IN</b>.', ok: () => aclOf(C(), 'AULAS-IN')?.type === 'ext', where: 'panel', focus: '[data-new-type],[data-new-name],[data-new-go]' },
      { t: 'Línea 1: <code>deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10</code> (las aulas, al servidor de notas).', ok: () => ace('AULAS-IN', (a) => a.act === 'deny' && net0(a, '10.34.10.0', '0.0.0.255') && a.dst.ip === NOTAS && a.dst.wc === '0.0.0.0') >= 0, where: 'panel', focus: '[data-ace-add="AULAS-IN"],[data-form]' },
      { t: 'Línea 2: <code>permit ip 10.34.10.0 0.0.0.255 any</code>.', ok: () => { const d = ace('AULAS-IN', (a) => a.act === 'deny' && a.dst.ip === NOTAS); const p = ace('AULAS-IN', (a) => a.act === 'permit' && isAny(a.dst)); return d >= 0 && p > d; }, where: 'panel', focus: '[data-ace-add="AULAS-IN"],[data-form]' },
      { t: 'Ponla en <b>Gi0/0 in</b>: lo que entra en el router desde las aulas.', ok: () => C().bind.g0.in === 'AULAS-IN', where: 'panel', focus: '[data-bind="g0-in"]' },
      { t: 'Prueba <b>PC del aula → Notas (443)</b>: filtrado. Y <b>PC del aula → Moodle</b>: llega.', ok: () => gev.has('test-aula1-notas-web-prohibited') && gev.has('reach-aula1-moodle'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
    ],
    quiz: [
      { q: 'Una extendida que corta a las aulas el servidor de notas. ¿Dónde la pones?', opts: ['Gi0/0 in: cerca del origen', 'Gi0/2 in', 'Gi0/4 out'], a: 0, why: 'Sabe exactamente qué cortar, así que cuanto antes, mejor: no viaja por el router para nada.' },
    ],
    outro: 'Con una extendida se corta lo justo. Pero el orden de las líneas importa, y en IOS no hay flechas para moverlas.',
  },
  {
    id: 'a6', title: 'Números de línea', th: 'seq', view: 'term',
    setup: S({ term: 'r1', cmds: ['ip access-list extended PROFES-IN', 'permit ip 10.34.20.0 0.0.0.255 any', 'deny tcp 10.34.20.0 0.0.0.255 host 10.34.30.10 eq 22', 'interface g0/1', 'ip access-group PROFES-IN in'] }),
    intro: `<p>Los profesores no tienen que entrar al servidor de notas por SSH. Alguien escribió el <code>deny</code>… <b>debajo</b> del <code>permit ip ... any</code>. La primera línea que coincide gana: el deny nunca llega a mirarse.</p><p>En IOS cada línea tiene un <b>número</b> (10, 20, 30…). Para meter una arriba, se le pone un número más pequeño. Y cuidado: <code>no access-list 110</code> borra la lista <b>entera</b>; para quitar una línea se entra en la lista y se escribe <code>no 20</code>.</p>`,
    points: [['seq', 'Cada línea, un número.'], ['gw', 'Gana la primera.'], ['warn', 'no access-list: todo.']],
    steps: [
      { t: 'Desde el <b>PC de un profesor</b>, prueba <b>Notas por SSH</b> (o en su terminal, <code>ssh root@notas.umcc.cu</code>): entra.', ok: () => gev.has('test-profe-notas-ssh-ok') || gev.has('test-profe-tcp-22-ok'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
      { t: 'En la terminal de <b>R1</b>: <code>show access-lists</code>. La línea 20 tiene 0 aciertos.', ok: () => gev.has('show-acl'), where: 'term', focus: '[data-term-pick]' },
      { t: '<code>conf t</code>, <code>ip access-list extended PROFES-IN</code> y <code>5 deny tcp 10.34.20.0 0.0.0.255 host 10.34.30.10 eq 22</code>.', ok: () => { const d = ace('PROFES-IN', (a) => a.act === 'deny' && a.dp?.a === 22); const p = ace('PROFES-IN', (a) => a.act === 'permit' && isAny(a.dst)); return d >= 0 && d < p; }, where: 'term' },
      { t: 'Ahora la 20 sobra: <code>no 20</code>. Luego <code>end</code> y <code>show access-lists</code>.', ok: () => !(aclOf(C(), 'PROFES-IN')?.aces ?? []).some((a) => a.seq === 20) && ace('PROFES-IN', (a) => a.act === 'deny') >= 0, where: 'term' },
      { t: 'Prueba <b>Profesor → Notas SSH</b> (filtrado) y <b>Profesor → Notas (443)</b> (llega).', ok: () => (gev.has('test-profe-notas-ssh-prohibited') || gev.has('test-profe-tcp-22-prohibited')) && ok('profe', 'notas-web') && (gev.has('reach-profe-notas-web') || gev.has('test-profe-tcp-443-ok')), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
    ],
    quiz: [
      { q: 'La lista tiene las líneas 10 y 20. ¿Cómo metes una entre las dos?', opts: ['Con una flecha', 'Dándole el número 15', 'Borrando y escribiendo todo'], a: 1, why: 'En una ACL con nombre (o con ip access-list extended 110) se escribe la línea con su número.' },
      { q: '¿Qué hace no access-list 110?', opts: ['Borra la última línea', 'Borra la ACL 110 entera', 'Nada si está aplicada'], a: 1, why: 'Y la interfaz se queda con ip access-group 110 apuntando a una ACL que no existe: deja pasar todo.' },
    ],
    outro: 'Lo concreto arriba, lo general abajo, y los números para colocar cada línea. Ahora, el sentido: in u out.',
  },
  {
    id: 'a7', title: 'Entrada o salida', th: 'port', view: 'lab', setup: S({ cmds: WRONG_DIR }),
    intro: `<p>La ACL 110 dice «las aulas no van al servidor de notas»… y está puesta en <b>Gi0/2 in</b>. Pero <b>in</b> es lo que <b>entra en el router</b> por esa interfaz: desde los servidores. Los paquetes de las aulas entran por Gi0/0 y <b>salen</b> por Gi0/2.</p><p>Hay que mirarlo desde el router: ¿por dónde entra este paquete y por dónde sale?</p>`,
    points: [['port', 'in: entra en el router.'], ['gw', 'out: sale del router.'], ['route', 'Míralo desde R1.']],
    steps: [
      { t: 'Prueba <b>PC del aula → Notas (443)</b>: llega, aunque la 110 lo prohíbe. Mira por dónde pasa.', ok: () => gev.has('test-aula1-notas-web-ok'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
      { t: 'En <b>ACL</b>, pasa la 110 de <b>Gi0/2 in</b> a <b>Gi0/2 out</b>.', ok: () => gev.has('bind-g2-out-110') && C().bind.g2.in !== '110', where: 'panel', focus: '[data-bind="g2-in"],[data-bind="g2-out"]' },
      { t: 'Prueba otra vez: ahora sí, filtrado.', ok: () => gev.has('test-aula1-notas-web-prohibited'), where: 'lab', focus: '#acgo' },
      { t: 'Es extendida: mejor cerca del origen. Quítala de Gi0/2 y ponla en <b>Gi0/0 in</b>.', ok: () => C().bind.g0.in === '110' && C().bind.g2.out !== '110' && C().bind.g2.in !== '110', where: 'panel', focus: '[data-bind="g0-in"],[data-bind="g2-out"]' },
      { t: 'Comprueba: <b>PC del aula → Notas</b> filtrado, <b>Profesor → Notas</b> llega.', ok: () => !ok('aula1', 'notas-web') && gev.has('reach-profe-notas-web'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
    ],
    quiz: [
      { q: 'Un paquete de las aulas (Gi0/0) a un servidor (Gi0/2). ¿Qué ACL lo pueden mirar?', opts: ['Gi0/0 in y Gi0/2 out', 'Gi0/0 out y Gi0/2 in', 'Solo Gi0/2 in'], a: 0, why: 'Entra en el router por Gi0/0 y sale por Gi0/2.' },
      { q: '¿Cuántas ACL puede tener una interfaz?', opts: ['Una', 'Una por sentido (in y out)', 'Todas las que quieras'], a: 1, why: 'Por protocolo, una de entrada y una de salida. Si pones otra, sustituye a la anterior.' },
    ],
    outro: 'In es lo que entra en el router, out lo que sale. Y el paquete de vuelta va en sentido contrario: pasa por las mismas interfaces al revés.',
  },
  {
    id: 'a8', title: 'La vuelta también cuenta', th: 'shake', view: 'lab', setup: S({ cmds: NO_RETURN }),
    intro: `<p>Alguien quiso que <b>nadie</b> pudiera abrir conexiones con los PC de las aulas (por ejemplo, un servidor infectado). Puso en <b>Gi0/0 out</b> una ACL con <code>deny ip any 10.34.10.0 0.0.0.255</code>.</p><p>Pero una ACL <b>no recuerda nada</b>: no sabe que la respuesta de Moodle es una respuesta. Es un paquete que va a las aulas, y lo tira. Para dejar pasar solo las respuestas TCP está <code>established</code>: coincide con los paquetes que llevan ACK, es decir, los que no abren conexión.</p>`,
    points: [['shake', 'La vuelta es otro paquete.'], ['seq', 'established: respuestas TCP.'], ['udp', 'UDP no tiene.']],
    steps: [
      { t: 'Prueba <b>PC del aula → Moodle</b>: nada. Mira dónde se pierde.', ok: () => gev.has('test-aula1-moodle-timeout'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
      { t: 'En la <b>Matriz</b>, pulsa <b>PC del aula → Moodle</b>: la ida pasa, la vuelta no.', ok: () => gev.has('cell-aula1-moodle'), where: 'dash', focus: '[data-cell="aula1:moodle"]' },
      { t: 'En <b>ACL</b>, añade a PROTEGE-AULAS, con <b>Nº 5</b>: <code>permit tcp any 10.34.10.0 0.0.0.255 established</code>.', ok: () => { const e = ace('PROTEGE-AULAS', (a) => a.act === 'permit' && !!a.est); const d = ace('PROTEGE-AULAS', (a) => a.act === 'deny'); return e >= 0 && (d < 0 || e < d); }, where: 'panel', focus: '[data-ace-add="PROTEGE-AULAS"],[data-form]' },
      { t: 'Prueba <b>PC del aula → Moodle</b>: ya vuelve.', ok: () => gev.has('reach-aula1-moodle'), where: 'lab', focus: '#acgo' },
      { t: 'Pero <b>PC del aula → DNS del campus</b> sigue sin volver: es UDP. Añade con <b>Nº 6</b>: <code>permit udp any eq 53 10.34.10.0 0.0.0.255</code> (respuestas del puerto 53). En el editor no hay puerto de origen: hazlo en la terminal de R1, dentro de <code>ip access-list extended PROTEGE-AULAS</code>.', ok: () => ok('aula1', 'dns') && gev.has('reach-aula1-dns'), where: 'term' },
      { t: 'Y lo que se quería: <b>Moodle → Carpetas del PC del aula (445)</b>, filtrado.', ok: () => gev.has('test-moodle-pc-smb-prohibited'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
    ],
    quiz: [
      { q: '¿Con qué paquetes coincide established?', opts: ['Con los de una conexión que el router recuerda', 'Con los TCP que llevan ACK o RST: los que no abren conexión', 'Con todos los TCP'], a: 1, why: 'No recuerda nada: mira un bit de la cabecera. El primer paquete de una conexión (SYN) no lo lleva.' },
      { q: '¿Por qué el DNS necesita una línea aparte?', opts: ['Porque va por UDP, que no tiene ACK', 'Porque el DNS es especial', 'No la necesita'], a: 0, why: 'Para UDP solo queda fijarse en el puerto de origen de la respuesta (eq 53). Es más flojo: un firewall con estado lo hace mejor.' },
    ],
    outro: 'Las ACL no tienen estado: la vuelta hay que permitirla aparte. established ayuda con TCP; para lo demás, puertos. Por eso entre redes de confianza distinta se pone un firewall de verdad.',
  },
  {
    id: 'a9', title: 'Quién entra en el router', th: 'lock', view: 'panel', setup: S(),
    intro: `<p>Cualquiera del campus puede abrir la consola de R1 por <b>telnet</b>, que además manda la contraseña sin cifrar. Para las conexiones al propio router hay dos cosas en <code>line vty 0 4</code>:</p><p><code>access-class 5 in</code>, que usa una ACL <b>estándar</b> para decir quién puede entrar, y <code>transport input ssh</code>, que deja solo SSH.</p>`,
    points: [['lock', 'access-class: quién.'], ['cert', 'transport: solo SSH.'], ['spy', 'Telnet, en claro.']],
    steps: [
      { t: 'Prueba <b>PC del aula → El router por telnet</b>: entra.', ok: () => gev.has('test-aula1-r1-telnet-ok'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
      { t: 'En <b>ACL</b>, crea una estándar <b>5</b> con <code>permit 10.34.99.10</code> (el PC de informática, como host).', ok: () => aclOf(C(), '5')?.type === 'std' && ace('5', (a) => a.act === 'permit' && a.src.ip === '10.34.99.10' && a.src.wc === '0.0.0.0') >= 0, where: 'panel', focus: '[data-new-type],[data-new-name],[data-new-go]' },
      { t: 'Arriba, en <b>Consola del router</b>: access-class <b>5</b>.', ok: () => C().vty.acl === '5', where: 'panel', focus: '[data-vty-acl]' },
      { t: 'Quita <b>telnet</b>: solo SSH.', ok: () => !C().vty.tin.includes('telnet') && C().vty.tin.includes('ssh'), where: 'panel', focus: '[data-tin="telnet"]' },
      { t: 'Prueba <b>PC de informática → router por SSH</b> (entra) y <b>PC del aula → router por SSH</b> (rechazado).', ok: () => gev.has('reach-admin-r1-ssh') && gev.has('test-aula1-r1-ssh-refused'), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
    ],
    quiz: [
      { q: '¿Qué ACL usa access-class en las líneas VTY?', opts: ['Una estándar: mira de dónde viene quien se conecta', 'Una extendida con el puerto 22', 'Ninguna'], a: 0, why: 'El destino ya se sabe (el router) y el puerto también: solo importa el origen.' },
    ],
    outro: 'Una access-class y transport input ssh: la consola del router, solo para informática y cifrada. Queda un detalle: saber qué está pasando.',
  },
  {
    id: 'a10', title: 'Contadores y log', th: 'syslog', view: 'term', setup: S({ term: 'r1', cmds: P.aulas }),
    intro: `<p><code>show access-lists</code> enseña cuántos paquetes ha decidido cada línea: los <b>aciertos</b> (matches). Una línea que siempre tiene 0 o sobra, o está detrás de otra que la tapa.</p><p>Con <code>log</code> al final de una línea, el router apunta cada acierto en su registro (<code>show logging</code>), que se puede mandar a un servidor syslog (módulo 19).</p>`,
    points: [['seq', 'Aciertos por línea.'], ['syslog', 'log: apuntarlo.'], ['bell', 'Una línea a 0, sospechosa.']],
    steps: [
      { t: 'Prueba <b>PC del aula → Notas (443)</b> y <b>PC del aula → Moodle</b>.', ok: () => (gev.has('test-aula1-notas-web-prohibited') || gev.has('test-aula1-tcp-443-prohibited')) && (gev.has('test-aula1-moodle-ok') || gev.has('test-aula1-tcp-443-ok')), where: 'lab', focus: '#acfrom,#acdest,#acgo' },
      { t: 'En la terminal de <b>R1</b>: <code>show access-lists</code>. Mira los aciertos.', ok: () => gev.has('show-acl'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Añade <code>log</code> al deny: en la lista, <code>no 20</code> y <code>20 deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10 log</code>.', ok: () => ace('AULAS-IN', (a) => a.act === 'deny' && !!a.log && toNotas(a)) >= 0, where: 'term' },
      { t: 'Vuelve a probar <b>PC del aula → Notas</b> y mira <code>show logging</code>.', ok: () => gev.has('show-log') && st().logs.length > 0, where: 'term' },
      { t: 'Contadores a cero: <code>clear access-list counters</code>.', ok: () => gev.has('clear-counters'), where: 'term' },
    ],
    quiz: [
      { q: 'Una línea de la ACL lleva meses con 0 aciertos. ¿Qué puede pasar?', opts: ['Que está rota', 'Que sobra, o que otra de arriba coincide antes', 'Que el router no la carga'], a: 1, why: 'Los contadores son la forma rápida de ver si una línea sirve para algo.' },
    ],
    outro: 'Contadores para ver qué línea trabaja, log para apuntarlo. Con eso ya puedes montar la política del campus entera: a los retos.',
  },
];

const aulasSinNotas = (f: string) => !ok(f, 'notas-web') && !ok(f, 'notas-ssh') && !ok(f, 'ping-notas');
export const CHALLENGES: Challenge[] = [
  {
    id: 'r1', lvl: 'BÁSICO', title: 'Las aulas, lejos de las notas', th: 'lock', view: 'panel',
    brief: 'Ningún PC de las aulas (las dos mitades) puede llegar al servidor de notas, por nada. Todo lo demás tiene que seguir funcionando: Moodle, el DNS, Internet. Y los profesores no deben notar nada.',
    hints: ['Una extendida, cerca del origen: Gi0/0 in.', 'deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10, y luego un permit.', 'Sin el permit del final, el deny invisible corta todo.'],
    setup: S(),
    checks: [
      ['Las aulas no llegan al servidor de notas (web, SSH ni ping)', () => aulasSinNotas('aula1') && aulasSinNotas('lab')],
      ['Siguen teniendo Moodle, DNS e Internet', () => ok('aula1', 'moodle') && ok('aula1', 'dns') && ok('aula1', 'web-inet') && ok('lab', 'moodle')],
      ['Los profesores no notan nada', () => ok('profe', 'notas-web') && ok('profe', 'notas-ssh') && ok('profe', 'moodle')],
    ],
  },
  {
    id: 'r2', lvl: 'BÁSICO', title: 'SSH a notas: solo la jefa', th: 'cert', view: 'panel',
    brief: 'Al servidor de notas por SSH solo entra la jefa de departamento (10.34.20.5). Los demás profesores siguen poniendo notas por la web (443), y nadie de las aulas entra por SSH.',
    hints: ['El orden: primero el permit de la jefa, luego el deny para el resto.', 'host 10.34.20.5 es la jefa; 10.34.20.0 0.0.0.255, todos los profesores.', 'Una sola ACL en Gi0/2 out lo resuelve para todos los orígenes.'],
    setup: S(),
    checks: [
      ['La jefa entra por SSH', () => ok('jefa', 'notas-ssh')],
      ['Nadie más entra por SSH (profesores, aulas)', () => !ok('profe', 'notas-ssh') && !ok('aula1', 'notas-ssh') && !ok('lab', 'notas-ssh')],
      ['La web de notas y Moodle siguen funcionando', () => ok('profe', 'notas-web') && ok('jefa', 'notas-web') && ok('aula1', 'moodle') && ok('profe', 'moodle')],
    ],
  },
  {
    id: 'r3', lvl: 'INTERMEDIO', title: 'Examen en el laboratorio', th: 'mask', view: 'wild',
    brief: 'Hay examen en el laboratorio: la segunda mitad de la red de aulas (de 10.34.10.128 a .255). Durante el examen no pueden salir a Internet, pero sí usar Moodle y el DNS del campus. La primera mitad sigue como siempre.',
    hints: ['La segunda mitad: 10.34.10.128 0.0.0.127. Compruébalo en Wildcards.', 'Internet es todo lo que no es 10.34.x.x: deny ip ... any, después de permitir 10.34.0.0 0.0.255.255.', 'Que valga para todo el laboratorio, no solo para el PC que ves.'],
    setup: S(),
    checks: [
      ['El laboratorio no sale a Internet (web ni DNS de fuera)', () => !ok('lab', 'web-inet') && !ok('lab', 'dns8') && decide(st(), '10.34.10.200', '93.184.215.14', 'tcp', 443).res !== 'ok'],
      ['El laboratorio sigue con Moodle y el DNS del campus', () => ok('lab', 'moodle') && ok('lab', 'dns')],
      ['La primera mitad de las aulas, como siempre', () => ok('aula1', 'web-inet') && ok('aula1', 'dns8') && ok('aula1', 'moodle') && decide(st(), '10.34.10.100', '93.184.215.14', 'tcp', 443).res === 'ok'],
    ],
  },
  {
    id: 'r4', lvl: 'INTERMEDIO', title: 'Tres fallos', th: 'broken', view: 'dash', setup: S({ cmds: BROKEN }),
    brief: 'Otro técnico dejó escrito: «AULAS-IN: las aulas no llegan al servidor de notas. ACL 15: la consola del router, solo para informática». No funciona nada de eso. Hay tres fallos.',
    hints: ['¿En qué orden están las líneas de AULAS-IN?', '¿En qué interfaz y en qué sentido está puesta?', 'Mira el número de la access-class: ¿existe esa ACL?'],
    checks: [
      ['Las aulas no llegan al servidor de notas', () => !ok('aula1', 'notas-web') && !ok('lab', 'notas-web')],
      ['Pero sí a Moodle e Internet, y los profesores a notas', () => ok('aula1', 'moodle') && ok('aula1', 'web-inet') && ok('profe', 'notas-web')],
      ['La consola de R1: informática sí, los demás no', () => ok('admin', 'r1-ssh') && !ok('aula1', 'r1-ssh') && !ok('profe', 'r1-ssh')],
    ],
  },
  {
    id: 'r5', lvl: 'INTERMEDIO', title: 'La consola del router', th: 'lock', view: 'panel', setup: S(),
    brief: 'La consola de R1 está abierta a todo el campus, y con telnet. Que solo entre el PC de informática (10.34.99.10), y solo por SSH. Sin romper nada más.',
    hints: ['Una estándar con permit host 10.34.99.10.', 'line vty 0 4: access-class y transport input ssh.'],
    checks: [
      ['Informática entra por SSH', () => ok('admin', 'r1-ssh')],
      ['Telnet, nadie (ni informática)', () => !ok('admin', 'r1-telnet') && !ok('aula1', 'r1-telnet') && !ok('profe', 'r1-telnet')],
      ['Nadie más entra por SSH', () => !ok('aula1', 'r1-ssh') && !ok('profe', 'r1-ssh') && !ok('jefa', 'r1-ssh') && !ok('moodle', 'r1-ssh')],
      ['Lo demás sigue igual', () => ok('aula1', 'moodle') && ok('profe', 'notas-web')],
    ],
  },
  {
    id: 'r6', lvl: 'AVANZADO', title: 'Servidores que no llaman', th: 'server', view: 'panel', setup: S(),
    brief: 'Si alguien rompe Moodle, que no pueda saltar a los PC. Los servidores solo contestan: no abren conexiones con nadie del campus. Las dos excepciones: Moodle se actualiza desde Internet (443) y el DNS del campus pregunta a otros DNS de fuera (53/udp). Todos siguen usando los servidores con normalidad.',
    hints: ['Lo que mandan los servidores entra en R1 por Gi0/2: una extendida en Gi0/2 in.', 'Las respuestas TCP: established. Las del DNS: udp desde el puerto 53. Las del ping: icmp echo-reply.', 'Las excepciones van con su destino: Moodle a cualquiera por el 443, el DNS a cualquiera por el 53.'],
    checks: [
      ['Todos siguen usando Moodle, notas y el DNS (y el ping)', () => ok('aula1', 'moodle') && ok('profe', 'notas-web') && ok('jefa', 'notas-ssh') && ok('aula1', 'dns') && ok('admin', 'ping-notas')],
      ['Moodle no abre conexiones con los PC', () => !ok('moodle', 'pc-smb') && decide(st(), MOODLE, '10.34.99.10', 'tcp', 22).res !== 'ok' && decide(st(), MOODLE, '10.34.20.15', 'icmp', 0).res !== 'ok'],
      ['Moodle se actualiza y el DNS pregunta fuera', () => ok('moodle', 'web-inet') && decide(st(), '10.34.30.53', '8.8.8.8', 'udp', 53).res === 'ok'],
    ],
  },
  {
    id: 'r7', lvl: 'AVANZADO', title: 'La política del campus', th: 'build', view: 'panel', setup: S({ term: 'r1' }),
    brief: 'Todo junto, como se haría de verdad: las aulas sin el servidor de notas pero con lo demás; SSH a notas solo para la jefa; la consola del router solo para informática y por SSH. Y cada ACL que uses, con un remark que diga para qué es.',
    hints: ['Por partes: aulas, profesores, consola.', 'Comprueba cada parte en la Matriz.', 'remark se añade como una línea más (en la terminal: remark TEXTO dentro de la lista).'],
    checks: [
      ['Aulas: Moodle, DNS e Internet; nada del servidor de notas', () => aulasSinNotas('aula1') && aulasSinNotas('lab') && ok('aula1', 'moodle') && ok('aula1', 'dns') && ok('lab', 'web-inet')],
      ['Notas por SSH solo la jefa; la web, todos los profesores', () => ok('jefa', 'notas-ssh') && !ok('profe', 'notas-ssh') && ok('profe', 'notas-web')],
      ['La consola de R1: solo informática, solo SSH', () => ok('admin', 'r1-ssh') && !ok('admin', 'r1-telnet') && !ok('aula1', 'r1-ssh') && !ok('profe', 'r1-ssh')],
      ['Cada ACL puesta lleva su remark', () => { const used = C().acls.filter((a) => usedAt(C(), a.name).length); return used.length > 0 && used.every((a) => a.aces.some((x) => x.rem !== undefined)); }],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'fabrica', title: 'Sin ACL', th: 'route', view: 'dash', desc: 'R1 recién configurado: enruta todo, y la consola se abre por telnet desde cualquier sitio.', make: S() },
  { id: 'bien', title: 'Bien montado', th: 'guard', view: 'dash', desc: 'Las aulas sin el servidor de notas, SSH a notas solo para la jefa y la consola del router solo para informática.', make: () => good() },
  { id: 'al-reves', title: 'ACL al revés', th: 'port', view: 'lab', desc: 'La ACL que debía frenar a las aulas está en Gi0/2 in: no ve ni un paquete de las aulas.', make: S({ cmds: WRONG_DIR }) },
  { id: 'sin-vuelta', title: 'Sin vuelta', th: 'shake', view: 'dash', desc: 'Una ACL que protege a las aulas… y les tira también todas las respuestas.', make: S({ cmds: NO_RETURN }) },
  { id: 'solo-deny', title: 'Solo un deny', th: 'warn', view: 'dash', desc: 'Una ACL de una línea para echar al laboratorio: el deny invisible echa a todos.', make: S({ cmds: ONLY_DENY }) },
  { id: 'rota', title: 'Tres fallos', th: 'broken', view: 'panel', desc: 'Una ACL con las líneas al revés, puesta en el sentido que no es, y una access-class con un número que no existe.', make: S({ cmds: BROKEN }) },
];
