// Módulo 15: agregación de enlaces (EtherChannel, LACP y bonds de Linux). Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, ana, shareNow, errPorts } from '../../labs/lacp/store.svelte';
import { reach, silentLoss, clone, portOf, type LPort } from '../../engine/lacp';
import { net, UPS, type Opt } from '../../labs/lacp/scene';

const SWS = ['nucleo', 'lab1'];
const PCS = ['pc1', 'pc2', 'pc3', 'pc4'];
const po = (dev: string, ch = 1) => ana().groups.find((g) => g.dev === dev && g.ch === ch);
/** Po1 arriba con los cuatro cables, en los dos switches */
const up4 = () => SWS.every((d) => {
  const g = po(d);
  return !!g && g.up && g.bundled.length === 4;
});
const P = (dev: string, n: number) => portOf(G.S, dev, n) as LPort;
const ups = (dev: string, f: (p: LPort) => boolean) => UPS.every((n) => f(P(dev, n)));
const lacp = () => SWS.every((d) => ups(d, (p) => p.ch === 1 && (p.mode === 'active' || p.mode === 'passive')));
const lk = (id: string) => G.S.links.find((l) => l.id === id)!;
const noCut = () => G.S.links.every((l) => !l.down && l.mute == null);
const dl = () => ['d1', 'd2', 'd3', 'd4'].reduce((a, k) => a + (shareNow().flows[k]?.rate ?? 0), 0);
const copy = () => shareNow().flows.copy?.rate ?? 0;
const allReach = () => {
  const A = ana();
  return PCS.every((p) => reach(G.S, A, p, 'pve').ok) && reach(G.S, A, 'pve', 'pbs').ok;
};
const host = (id: string) => G.S.hosts.find((h) => h.id === id)!;
const bonded = (id: string) => {
  const hi = ana().hosts[id];
  return host(id).bond?.mode === '802.3ad' && hi.agg && hi.active.length === 2;
};
/** con cada cable entre switches en avería silenciosa, cuántos segundos pierde el peor ping */
const worstSilent = () => Math.max(...UPS.map((n) => Math.max(...PCS.map((p) => silentLoss(clone(G.S), 'u' + n, p, 'pve', 10)))));
const S = (o: Opt, f?: (n: ReturnType<typeof net>) => void) => () => {
  const n = net(o);
  f?.(n);
  return n;
};
const ERR = Object.fromEntries(UPS.map((n) => [`nucleo:${n}`, { err: true }]));

export const LESSONS: Lesson[] = [
  {
    id: 'l1', title: 'Cuatro cables, un solo camino', th: 'two', view: 'lab', setup: S({ po: false, lb: 'src-dst-ip' }),
    intro: `<p>El servidor <b>PVE</b> (un Proxmox con las máquinas virtuales) está en el núcleo, y los PC del laboratorio descargan de él a la vez, 400 Mb/s cada uno: <b>1600 Mb/s</b> en total. Un cable de 1 Gb/s no basta.</p><p>Así que alguien puso <b>cuatro cables</b> entre SW-Núcleo y SW-Lab1. Cuatro gigas… en teoría. Mira lo que hace Spanning Tree con ellos.</p>`,
    points: [['two', 'Cuatro cables entre dos switches.'], ['loop', 'Para STP son tres bucles.'], ['warn', 'Trabaja uno; tres de adorno.']],
    steps: [
      { t: 'Mira la barra de arriba: las descargas llegan a <b>1000 de 1600</b>. Pulsa uno de los cables grises a rayas entre los switches.', ok: () => ['u2', 'u3', 'u4'].some((id) => gev.has('sel-link-' + id)), where: 'lab', focus: '[data-link="u2"],[data-link="u3"],[data-link="u4"]' },
      { t: 'En <b>Pruébalo tú</b>, pulsa <b>¿Por dónde?</b> en la <b>Descarga PC-3</b>. Sigue el camino.', ok: () => gev.has('explain-d3'), where: 'lab', focus: '[data-explain="d3"]' },
      { t: 'En el <b>Terminal</b> de SW-Núcleo: <code>enable</code> y <code>show spanning-tree</code>. Tres puertos <b>Altn BLK</b>.', ok: () => gev.has('show-stp'), where: 'term', focus: '.sug button' },
      { t: 'Vuelve al <b>Mapa</b> y <b>corta</b> el cable que trabaja (<b>Gi0/1</b>). STP desbloquea otro, pero sigue habiendo uno solo.', ok: () => !!lk('u1').down, where: 'lab', focus: '[data-link-toggle="u1"]' },
    ],
    quiz: [
      { q: 'Hay 4 cables de 1 Gb/s entre los switches y nada configurado. ¿Cuánto pasa entre ellos?', opts: ['4 Gb/s', '1 Gb/s: STP bloquea tres para que no haya bucle', '2 Gb/s'], a: 1, why: 'Para STP, cuatro cables entre los mismos dos switches son bucles. Deja uno en reenvío y bloquea los demás: quedan de reserva, no suman.' },
      { q: 'Si se corta el cable que trabaja, ¿qué pasa?', opts: ['Se cae la red', 'STP desbloquea otro de los tres: sigue funcionando, con 1 Gb/s', 'Pasan a trabajar los tres'], a: 1, why: 'Los bloqueados son la reserva. Con RSTP vuelve en un segundo, pero sigue siendo un solo cable.' },
    ],
    outro: 'Hace falta que los switches vean los cuatro cables como <b>uno solo</b>. Eso es un EtherChannel.',
  },
  {
    id: 'l2', title: 'EtherChannel estático', th: 'bundle', view: 'term', setup: S({ po: false, lb: 'src-dst-ip' }),
    intro: `<p>Un <b>EtherChannel</b> (o LAG, o port-channel) junta varios puertos en uno lógico, <b>Po1</b>. STP ve un solo enlace, así que no bloquea nada, y la tabla MAC apunta a Po1, no a un cable.</p><p>La forma más simple es el modo <b>on</b>: «estos cuatro son un canal», sin preguntar nada al otro lado. Por eso se hace con cuidado: primero se <b>apagan</b> los puertos, se configura en <b>los dos</b> switches y luego se encienden.</p>`,
    points: [['bundle', 'Cuatro puertos, un Po1.'], ['tree', 'STP ve un solo enlace.'], ['warn', 'on: apaga, configura los dos, enciende.']],
    steps: [
      { t: 'En SW-Núcleo: <code>enable</code>, <code>conf t</code>, <code>interface range gi0/1 - 4</code> y <code>shutdown</code>.', ok: () => UPS.every((n) => gev.has(`shut-nucleo-${n}`)), where: 'term', focus: '.sug button' },
      { t: 'Ahí mismo: <code>channel-group 1 mode on</code>.', ok: () => ups('nucleo', (p) => p.ch === 1 && p.mode === 'on'), where: 'term', focus: '.sug button' },
      { t: 'Cambia arriba a <b>SW-Lab1 (CLI)</b> y haz lo mismo: <code>enable</code>, <code>conf t</code>, <code>interface range gi0/1 - 4</code>, <code>channel-group 1 mode on</code>.', ok: () => ups('lab1', (p) => p.ch === 1 && p.mode === 'on'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Vuelve a <b>SW-Núcleo</b> y enciende los puertos: <code>conf t</code>, <code>interface range gi0/1 - 4</code>, <code>no shutdown</code>.', ok: up4, where: 'term', focus: '[data-term-pick]' },
      { t: 'Sal con <code>end</code> y mira <code>show etherchannel summary</code>: <b>Po1(SU)</b> y una <b>P</b> en cada cable.', ok: () => up4() && gev.has('show-ec'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: '¿Qué significa <code>Po1(SU)</code> en el summary?', opts: ['Suspendido y sin uso', 'Capa 2 (S) y en uso (U): el canal funciona', 'Que está en modo on'], a: 1, why: 'S = Layer2, U = in use. Si sale SD, el canal existe pero está caído.' },
      { q: '¿Por qué apagar los puertos antes de poner <code>mode on</code>?', opts: ['Por costumbre', 'Porque mientras un lado es canal y el otro no, hay un bucle; el switch lo detecta y apaga el canal', 'Porque si no, no deja escribir el comando'], a: 1, why: 'on no negocia: un lado se cree canal y el otro ve cuatro cables sueltos. Lo verás en la lección de la trampa del on.' },
    ],
    outro: 'Ya hay 4 Gb/s entre los switches… pero mira las descargas. ¿Han subido?',
  },
  {
    id: 'l3', title: 'El reparto (hash)', th: 'hash', view: 'lab', setup: S({ po: 'on' }),
    intro: `<p>Un canal <b>no reparte paquete a paquete</b>: eso los desordenaría. Para cada trama, el switch calcula un <b>hash</b> con algunos datos de la cabecera (MAC, IP o puertos) y le sale un número del 0 al 7, un <b>cubo</b>. Cada cubo va siempre por el mismo cable.</p><p>Aquí el canal ya está hecho, con el reparto por defecto de muchos switches: <code>src-mac</code>. Las descargas salen del núcleo hacia los PC… ¿y qué MAC de origen tienen todas?</p>`,
    points: [['hash', 'Hash de la cabecera: un cubo de 8.'], ['seq', 'Mismo flujo, mismo cable: en orden.'], ['warn', 'src-mac: un servidor, un cable.']],
    steps: [
      { t: 'Las descargas siguen en <b>1000 de 1600</b>. Pulsa <b>¿Por dónde?</b> en la <b>Descarga PC-1</b>.', ok: () => gev.has('explain-d1'), where: 'lab', focus: '[data-explain="d1"]' },
      { t: 'Y en la <b>Descarga PC-2</b>. Mismo origen, mismo cubo, mismo cable.', ok: () => gev.has('explain-d2'), where: 'lab', focus: '[data-explain="d2"]' },
      { t: 'Compruébalo en la CLI del núcleo: <code>enable</code> y <code>test etherchannel load-balance interface port-channel 1 ip 10.34.20.10 10.34.20.102</code>.', ok: () => gev.has('test-lb'), where: 'term', focus: '.sug button' },
      { t: 'En el <b>Panel</b>, cambia el reparto de <b>SW-Núcleo</b> a uno que mire el <b>destino</b> (<code>dst-mac</code>, <code>src-dst-ip</code>…). Las descargas deben llegar a 1600.', ok: () => dl() >= 1599, where: 'switch', focus: '[data-lb]' },
    ],
    quiz: [
      { q: 'Un servidor manda a muchos PC por un canal con reparto <code>src-mac</code>. ¿Qué pasa?', opts: ['Se reparte perfecto', 'Todo va por un cable: el origen es siempre el mismo', 'Se reparte por turnos'], a: 1, why: 'El hash con src-mac solo mira el origen. Mismo origen, mismo cubo, mismo cable. Para tráfico de un servidor hacia muchos, hay que meter el destino en el hash.' },
      { q: '¿Por qué no se reparte paquete a paquete, por turnos?', opts: ['Porque es más lento de calcular', 'Porque los paquetes de una misma conexión llegarían desordenados', 'Porque el estándar lo prohíbe'], a: 1, why: 'Cables distintos tienen colas distintas. Si una conexión TCP se reparte entre ellos, llegan desordenados y TCP lo interpreta como pérdida.' },
    ],
    outro: 'El reparto se elige en cada switch para el tráfico que <b>sale</b> de él. Cada lado puede tener el suyo.',
  },
  {
    id: 'l4', title: 'LACP: active y passive', th: 'shake', view: 'switch', setup: S({ po: false, lb: 'src-dst-ip' }),
    intro: `<p>El modo on tiene un peligro: si el otro lado no está igual, no se entera. <b>LACP</b> (IEEE 802.3ad, hoy 802.1AX) arregla eso: los dos lados se mandan <b>LACPDU</b> por cada cable y solo agregan los que se confirman.</p><p>Tiene dos modos. <b>active</b> pregunta; <b>passive</b> solo contesta si le preguntan. ¿Qué pasará si los dos esperan?</p>`,
    points: [['shake', 'Se preguntan antes de agregar.'], ['listen', 'active pregunta, passive contesta.'], ['warn', 'passive con passive: nada.']],
    steps: [
      { t: 'En <b>SW-Núcleo</b>, elige <b>LACP passive</b> y pulsa <b>Crear Po1</b>.', ok: () => gev.has('ch-nucleo-1-passive'), where: 'switch', focus: '[data-mk-mode],[data-mk-po]' },
      { t: 'Cambia a la pestaña <b>SW-Lab1</b> y haz lo mismo: <b>passive</b>.', ok: () => gev.has('ch-lab1-1-passive'), where: 'switch', focus: '[data-tab="lab1"],[data-mk-po]' },
      { t: 'No sube nada. En el <b>Mapa</b>, pulsa <b>LACPDU</b>: nadie empieza la conversación.', ok: () => gev.has('lacpdu'), where: 'lab', focus: '#lapdu' },
      { t: 'En el <b>Panel</b>, pon <b>SW-Lab1</b> en <b>LACP active</b> (Crear Po1 otra vez).', ok: up4, where: 'switch', focus: '[data-mk-mode],[data-mk-po]' },
      { t: 'En el <b>Terminal</b> de SW-Núcleo: <code>enable</code> y <code>show lacp neighbor</code>. Ahí está el otro switch, con su MAC.', ok: () => up4() && gev.has('show-lacp'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: '¿Qué combinación NO forma canal?', opts: ['active con active', 'active con passive', 'passive con passive'], a: 2, why: 'Hace falta que al menos uno pregunte: dos passive se quedan esperando. Y on no habla LACP: un lado LACP frente a un on se queda suelto (I).' },
      { q: '¿Qué ventaja tiene LACP sobre on?', opts: ['Es más rápido', 'Comprueba que al otro lado hay un canal igual antes de agregar, y vigila los cables mientras tanto', 'Permite más cables'], a: 1, why: 'Con LACP un cable mal enchufado o mal configurado no entra en el canal. Y si deja de recibir LACPDU, lo saca.' },
    ],
    outro: 'La norma en la práctica: <b>active en los dos lados</b>. Pasivo solo si sabes por qué.',
  },
  {
    id: 'l5', title: 'La trampa del on', th: 'guard', view: 'switch', setup: S({ po: false, lb: 'src-dst-ip' }),
    intro: `<p>Un lunes por la mañana, alguien configura el canal en el núcleo con <b>mode on</b>… y se olvida de SW-Lab1. El núcleo cree que los cuatro cables son uno; SW-Lab1 ve cuatro cables sueltos. Un broadcast que el núcleo manda por un cable vuelve por otro: <b>bucle</b>.</p><p>Los switches Cisco traen un <b>guard</b> para esto: si lo detecta, apaga el canal entero (<b>err-disabled</b>). Provócalo.</p>`,
    points: [['guard', 'El guard lo detecta.'], ['broken', 'Apaga el canal: err-disabled.'], ['build', 'Arregla y shutdown / no shutdown.']],
    steps: [
      { t: 'En <b>SW-Núcleo</b>, elige <b>on</b> y pulsa <b>Crear Po1</b>.', ok: () => gev.has('guard'), where: 'switch', focus: '[data-mk-mode],[data-mk-po]' },
      { t: 'En el <b>Mapa</b>, los cuatro puertos del núcleo tienen <b>!</b>. Pulsa uno.', ok: () => UPS.some((n) => gev.has(`port-sel-nucleo-${n}`)), where: 'lab', focus: '[data-port="nucleo:1"]' },
      { t: 'En el <b>Terminal</b> del núcleo: <code>enable</code> y <code>show interfaces status</code>. Cuatro <b>err-disabled</b>.', ok: () => gev.has('show-status'), where: 'term', focus: '.sug button' },
      { t: 'Arregla la causa: en el <b>Panel</b>, crea el Po1 en <b>SW-Lab1</b> también en modo <b>on</b>.', ok: () => ups('lab1', (p) => p.ch === 1 && p.mode === 'on'), where: 'switch', focus: '[data-tab="lab1"],[data-mk-po]' },
      { t: 'El núcleo sigue apagado: no se recupera solo. Pulsa <b>Recuperar</b> en sus cuatro puertos (o <code>shutdown</code> y <code>no shutdown</code>).', ok: up4, where: 'switch', focus: '[data-tab="nucleo"],[data-recover="1"]' },
    ],
    quiz: [
      { q: 'Un lado está en <code>mode on</code> y el otro no tiene canal. ¿Qué pasa sin guard?', opts: ['Nada: el canal no sube', 'Bucle: lo que sale por un cable vuelve por otro', 'Funciona con un cable'], a: 1, why: 'El lado on manda broadcast por un miembro; el otro switch lo reenvía por los otros tres cables, que vuelven al canal. Con LACP no pasaría: sin respuesta, no agrega.' },
      { q: 'Un puerto en err-disabled, ¿cómo se recupera?', opts: ['Solo, al cabo de un rato', 'Quitando la causa y haciendo shutdown y no shutdown', 'Reiniciando el otro switch'], a: 1, why: 'Por defecto se queda apagado hasta que alguien lo levanta a mano (salvo que se configure errdisable recovery).' },
    ],
    outro: 'Con LACP esto no pasa: el lado que pregunta y no recibe respuesta se queda con los cables sueltos (I), y STP hace su trabajo.',
  },
  {
    id: 'l6', title: 'Miembros que no encajan', th: 'mix', view: 'term', setup: S({ po: 'active', lb: 'src-dst-ip', links: { u4: { speed: 100 } }, ports: { 'lab1:3': { vlan: 20 } } }),
    intro: `<p>El canal está en LACP, pero solo trabajan <b>dos</b> cables. Para entrar en un canal, todos los miembros tienen que ser iguales: <b>misma velocidad</b>, <b>misma VLAN</b> (o troncal con las mismas VLAN) y <b>mismo vecino</b>.</p><p>Si uno no encaja, el switch lo deja <b>suspendido</b> (<code>s</code>) y el canal sigue con los demás.</p>`,
    points: [['mix', 'Miembros idénticos.'], ['warn', 'El distinto queda suspendido.'], ['bundle', 'El canal sigue con el resto.']],
    steps: [
      { t: 'En SW-Núcleo: <code>enable</code> y <code>show etherchannel summary</code>. Busca las <b>s</b>.', ok: () => gev.has('show-ec'), where: 'term', focus: '.sug button' },
      { t: 'En el <b>Mapa</b>, Gi0/4 es un cable de <b>100 Mb/s</b> (más fino). Púlsalo y ponlo a <b>1 Gb/s</b>.', ok: () => lk('u4').speed === 1000, where: 'lab', focus: '[data-link="u4"]' },
      { t: 'En el <b>Panel</b>, en <b>SW-Lab1</b>, Gi0/3 está en la VLAN 20. Ponla en la <b>1</b>, como las demás.', ok: () => P('lab1', 3).vlan === 1 && !P('lab1', 3).trunk, where: 'switch', focus: '[data-tab="lab1"],[data-vlan="3"]' },
      { t: 'Vuelve al <b>Mapa</b>: cuatro <b>P</b> y un óvalo con los cuatro cables.', ok: up4, where: 'lab', focus: '[data-po="nucleo-1"]' },
    ],
    quiz: [
      { q: '¿Qué NO hace falta que coincida entre los miembros de un canal?', opts: ['La velocidad', 'La VLAN (o el modo troncal)', 'La longitud del cable'], a: 2, why: 'La longitud da igual. Lo que sí: velocidad, dúplex, VLAN de acceso o troncal y el mismo vecino. Si no, el miembro queda suspendido o suelto.' },
      { q: 'Un miembro sale con <code>(s)</code> en el summary. ¿El canal funciona?', opts: ['No, se cae entero', 'Sí, con los demás miembros; ese cable no se usa', 'Sí, y ese cable va más lento'], a: 1, why: 'Suspendido quiere decir fuera del reparto. El canal sigue con los que encajan.' },
    ],
    outro: 'Por eso se configuran los miembros con <code>interface range</code>: todos a la vez, todos iguales.',
  },
  {
    id: 'l7', title: 'Se corta un cable', th: 'broken', view: 'lab', setup: S({ po: 'active', lb: 'src-dst-ip' }),
    intro: `<p>La gran ventaja de un canal, además de la velocidad: si un cable se corta, el switch lo nota al instante (se apaga la luz) y reparte sus cubos entre los que quedan. No hay que esperar a STP: para él, Po1 sigue arriba.</p>`,
    points: [['broken', 'Se corta: se nota al instante.'], ['hash', 'Los cubos se reparten de nuevo.'], ['tree', 'STP ni se entera.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, pon un <b>Ping continuo</b> de <b>PC-1</b> a <b>PVE</b>.', ok: () => gev.has('watch'), where: 'lab', focus: '#lasrc,#ladst,#lawatch' },
      { t: 'En la lista de cables, <b>corta</b> el de <b>Gi0/4</b> (por ahí va ese ping).', ok: () => gev.has('cut-u4'), where: 'lab', focus: '[data-link-toggle="u4"]' },
      { t: 'Mira el ping: <b>ningún punto</b>. Pulsa <b>¿Por dónde?</b> en una descarga: ahora reparte entre <b>3</b> cables.', ok: () => gev.has('explain-members-3'), where: 'lab', focus: '[data-explain="d1"]' },
      { t: 'Enchufa el cable otra vez: Po1 vuelve a tener cuatro.', ok: () => gev.has('plug-u4') && up4(), where: 'lab', focus: '[data-link-toggle="u4"]' },
    ],
    quiz: [
      { q: 'Con 3 cables y 8 cubos, ¿cómo se reparten?', opts: ['Igual: 8/3 cada uno', '3, 3 y 2: un cable recibe menos', 'Uno se queda sin cubos'], a: 1, why: 'Los cubos son enteros. Por eso se recomiendan canales de 2, 4 u 8 miembros: el reparto sale parejo.' },
      { q: 'Se corta un miembro del canal. ¿Qué hace STP?', opts: ['Recalcula el árbol', 'Nada: Po1 sigue arriba con los demás', 'Bloquea el canal'], a: 1, why: 'Para STP el enlace es Po1. Mientras quede un miembro, sigue arriba y el árbol no cambia.' },
    ],
    outro: 'Un corte es fácil: se apaga la luz. ¿Y si el cable falla pero la luz sigue encendida?',
  },
  {
    id: 'l8', title: 'Avería silenciosa', th: 'mute', view: 'lab', setup: S({ po: 'active', lb: 'src-dst-ip' }),
    intro: `<p>Un transceptor de fibra que solo transmite en un sentido, o un conversor de medios que se cuelga: la <b>luz sigue encendida</b> y el switch cree que el cable está bien. Los paquetes que el hash manda por ahí <b>desaparecen</b>.</p><p>Solo LACP se da cuenta: si un miembro deja de recibir LACPDU durante 3 envíos, lo saca. Pero por defecto se mandan cada <b>30 s</b>: tarda <b>90 s</b>. Con <code>lacp rate fast</code> se mandan cada segundo: <b>3 s</b>.</p>`,
    points: [['mute', 'Hay luz, pero no pasa nada.'], ['clock', 'LACP normal: 90 s.'], ['fast', 'lacp rate fast: 3 s.']],
    steps: [
      { t: 'Pon un <b>Ping continuo</b> de <b>PC-1</b> a <b>PVE</b>. Sube el <b>Reloj</b> a ×25 para no esperar tanto.', ok: () => gev.has('watch'), where: 'lab', focus: '#lawatch,#larate' },
      { t: 'Provoca una <b>Avería silenciosa</b> en el cable de <b>Gi0/4</b>.', ok: () => gev.has('mute-u4'), where: 'lab', focus: '[data-mute-toggle="u4"]' },
      { t: 'Cuenta los puntos: el ping se pierde unos <b>90 s</b> y luego vuelve, cuando LACP saca el cable.', ok: () => gev.has('loss-90'), where: 'lab', focus: '[data-watch]' },
      { t: 'Pon <code>lacp rate fast</code> en los <b>dos</b> switches: en el Panel (casilla LACP rápido) o en la CLI con <code>interface range gi0/1 - 4</code>.', ok: () => SWS.every((d) => ups(d, (p) => !!p.fast)), where: 'switch', focus: '[data-fast="1"]' },
      { t: 'En el <b>Mapa</b>, <b>Repara</b> el cable y provoca la avería otra vez. Ahora se pierden 3 pings o menos.', ok: () => gev.has('loss-small') || gev.has('loss-none'), where: 'lab', focus: '[data-mute-toggle="u4"]' },
    ],
    quiz: [
      { q: 'Avería silenciosa en un canal en <code>mode on</code>. ¿Cuándo se entera el switch?', opts: ['A los 3 s', 'A los 90 s', 'Nunca: sin LACP nadie comprueba el cable'], a: 2, why: 'on no manda nada por el cable. Mientras haya luz, el miembro sigue en el reparto y su tráfico se pierde para siempre.' },
      { q: '¿Qué hace <code>lacp rate fast</code>?', opts: ['Sube la velocidad del canal', 'Pide al vecino que mande LACPDU cada segundo, no cada 30', 'Agrega más rápido al encender'], a: 1, why: 'Cada lado pide su ritmo. Con 3 LACPDU perdidas el miembro sale: 3 s con fast, 90 s con normal.' },
    ],
    outro: 'En enlaces importantes, LACP con <b>rate fast en los dos lados</b>. Y nunca mode on si puedes evitarlo.',
  },
  {
    id: 'l9', title: 'El bond de Linux', th: 'bond', view: 'switch', setup: S({ po: 'active', lb: 'src-dst-ip', pve: ['active-backup', 'layer2'], pveCh: false }),
    intro: `<p>Los servidores también tienen dos tarjetas. En Linux (y en Proxmox) se juntan en un <b>bond</b>. Hay varios modos: <code>active-backup</code> usa una y deja la otra de reserva (no necesita nada del switch); <code>802.3ad</code> es LACP de verdad, y suma.</p><p>PVE está en active-backup: sus descargas no pasan de <b>1 Gb/s</b> aunque tenga dos cables.</p>`,
    points: [['bond', 'Dos tarjetas, un bond0.'], ['warn', 'active-backup: solo una.'], ['shake', '802.3ad: LACP con el switch.']],
    steps: [
      { t: 'En el <b>Terminal</b>, elige <b>PVE</b> y escribe <code>cat /proc/net/bonding/bond0</code>.', ok: () => gev.has('cat-bond-pve'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En el <b>Panel</b>, pestaña <b>PVE (Linux)</b>, pon el modo <code>802.3ad</code>.', ok: () => host('pve').bond?.mode === '802.3ad', where: 'switch', focus: '[data-tab="pve"],[data-bond-mode]' },
      { t: 'Sigue con una tarjeta: el switch no contesta LACP. En <b>SW-Núcleo</b>, mete <b>Gi0/9</b> y <b>Gi0/10</b> en <b>Po2</b> (columna Canal) en modo active.', ok: () => bonded('pve'), where: 'switch', focus: '[data-tab="nucleo"],[data-ch="9"],[data-ch="10"]' },
      { t: 'En el <b>Mapa</b>, las descargas llegan a <b>1600</b>.', ok: () => bonded('pve') && dl() >= 1599, where: 'lab', focus: '[data-dl]' },
    ],
    quiz: [
      { q: 'Un bond en <code>802.3ad</code> contra dos puertos del switch sin canal. ¿Qué pasa?', opts: ['Funciona con las dos', 'Nadie contesta LACP: usa una sola tarjeta', 'Se cae la red'], a: 1, why: 'El bond espera un compañero LACP. Sin él, Linux deja una tarjeta activa para no hacer un lío.' },
      { q: '¿Qué modo de bond funciona contra dos puertos normales, sin canal en el switch?', opts: ['802.3ad', 'balance-rr', 'active-backup'], a: 2, why: 'active-backup usa una tarjeta y no necesita nada del switch. balance-rr y balance-xor necesitan un canal on; 802.3ad, uno LACP.' },
    ],
    outro: 'En Proxmox va en <code>/etc/network/interfaces</code>: el panel del servidor te enseña cómo queda.',
  },
  {
    id: 'l10', title: 'Un flujo no pasa de un cable', th: 'sum', view: 'lab', setup: S({ po: 'active', lb: 'src-dst-ip', dl: false, copy: true }, (n) => (n.flows.find((f) => f.id === 'copy')!.streams = 1)),
    intro: `<p>La copia de seguridad va de <b>PVE</b> a <b>PBS</b>, y los dos tienen bond de 2 Gb/s con LACP. Pero la copia va a <b>1 Gb/s</b>. ¿Por qué?</p><p>Un canal reparte <b>flujos</b>, no paquetes. Una sola conexión da siempre el mismo hash: va por un cable. Para pasar de 1 Gb/s hacen falta <b>varias conexiones</b>, y un hash que las distinga (por <b>puertos</b>).</p>`,
    points: [['sum', 'Reparte flujos, no paquetes.'], ['socket', 'Varias conexiones.'], ['hash', 'Hash con puertos (capa 4).']],
    steps: [
      { t: 'Pulsa <b>¿Por dónde?</b> en la <b>Copia de seguridad</b>.', ok: () => gev.has('explain-copy'), where: 'lab', focus: '[data-explain="copy"]' },
      { t: 'Sube las <b>Conexiones de la copia</b> a <b>4</b>. ¿Sube la velocidad?', ok: () => (G.S.flows.find((f) => f.id === 'copy')!.streams ?? 1) >= 4, where: 'lab', focus: '#lastreams' },
      { t: 'No: las 4 tienen las mismas IP y MAC. En el <b>Panel</b>, pon el reparto <code>src-dst-port</code> en los <b>dos</b> switches.', ok: () => SWS.every((d) => G.S.sw.find((s) => s.id === d)!.lb === 'src-dst-port'), where: 'switch', focus: '[data-lb]' },
      { t: 'Y en los bonds de <b>PVE</b> y <b>PBS</b>, el reparto <code>layer3+4</code>.', ok: () => copy() >= 1800, where: 'switch', focus: '[data-tab="pve"],[data-tab="pbs"],[data-bond-hash]' },
      { t: 'Mídelo de verdad: en el <b>Terminal</b> de <b>PBS</b>, <code>iperf3 -c 10.34.20.10 -R -P 4</code>.', ok: () => gev.has('iperf-P4') && copy() >= 1800, where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'Un canal de 4 × 1 Gb/s. ¿Cuánto puede ir una sola descarga?', opts: ['4 Gb/s', '1 Gb/s: un flujo va por un cable', '2 Gb/s'], a: 1, why: 'El hash de un flujo siempre da lo mismo. El canal suma capacidad para muchos flujos, no velocidad para uno.' },
      { q: '<code>iperf3 -P 4</code> abre 4 conexiones. ¿Qué hace falta para que vayan por cables distintos?', opts: ['Nada', 'Un reparto que mire los puertos (src-dst-port, layer3+4)', 'Un canal en mode on'], a: 1, why: 'Las 4 conexiones solo se diferencian en el puerto de origen. Si el hash no lo mira, caen todas en el mismo cubo.' },
    ],
    outro: 'Ya sabes por qué un canal de 4 Gb/s no copia un fichero a 4 Gb/s… y cómo sacarle el máximo.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Los cuatro cables trabajan', th: 'bundle', view: 'switch',
    brief: '<p>Entre el núcleo y el laboratorio hay cuatro cables, pero Spanning Tree bloquea tres y las descargas no pasan de 1 Gb/s.</p><p>Haz que trabajen los cuatro, <b>con LACP</b> (nada de mode on).</p>',
    hints: ['Un canal en los dos switches, con los puertos Gi0/1 a Gi0/4.', 'En el Panel: elige LACP active y Crear Po1, en cada switch.', 'En la CLI: interface range gi0/1 - 4 y channel-group 1 mode active.'],
    setup: S({ po: false, lb: 'src-dst-ip' }),
    checks: [
      ['Po1 con 4 cables en los dos switches', up4],
      ['Con LACP, no mode on', lacp],
      ['Las descargas llegan a 1600 Mb/s', () => dl() >= 1599],
      ['Todos los PC llegan a PVE', allReach],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Descargas repartidas', th: 'hash', view: 'lab',
    brief: '<p>El canal funciona con sus cuatro cables, pero las descargas siguen en 1000 de 1600 Mb/s. Hay tres cables sin hacer nada.</p><p>Que lleguen las cuatro descargas completas, sin tocar cables ni el canal.</p>',
    hints: ['Pulsa ¿Por dónde? en dos descargas: van por el mismo cable.', 'El reparto lo elige cada switch para lo que sale de él. Las descargas salen del núcleo.', 'src-mac con un solo servidor de origen: un cubo. Mira el destino.'],
    setup: S({ po: 'active' }),
    checks: [
      ['Las descargas llegan a 1600 Mb/s', () => dl() >= 1599],
      ['Po1 sigue con 4 cables', up4],
      ['Ningún cable cortado', noCut],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'El canal que no sube', th: 'mix', view: 'term',
    brief: '<p>El técnico anterior dejó un canal LACP configurado en los dos switches y se fue. No sube, y cuando suba, sobra un cable.</p><p>Usa la CLI para averiguar qué pasa y deja <b>Po1 con los cuatro cables</b>.</p>',
    hints: ['show etherchannel summary y show lacp neighbor, en los dos switches.', 'passive con passive no habla. Hay más: mira velocidad y VLAN de cada miembro (show interfaces status).', 'Un cable es de 100 Mb/s (cámbialo en su ficha) y un puerto del núcleo está en troncal.'],
    setup: S({ po: ['passive', 'passive'], lb: 'src-dst-ip', links: { u3: { speed: 100 } }, ports: { 'nucleo:4': { trunk: true } } }),
    checks: [
      ['Po1 con 4 cables en los dos switches', up4],
      ['Con LACP', lacp],
      ['Todos los PC llegan a PVE', allReach],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Lunes sin red', th: 'guard', view: 'term',
    brief: '<p>El viernes alguien puso <code>channel-group 1 mode on</code> en el núcleo y se fue de fin de semana. El lunes, el laboratorio no tiene red: los cuatro puertos del núcleo están en err-disabled.</p><p>Devuelve la red, esta vez <b>bien hecha</b>: con LACP en los dos lados.</p>',
    hints: ['show interfaces status en el núcleo: err-disabled.', 'Cambia los dos lados a LACP active. El orden importa poco con LACP.', 'Un puerto en err-disabled no vuelve solo: shutdown y no shutdown (o Recuperar).'],
    setup: S({ po: ['on', null], lb: 'src-dst-ip', ports: ERR }),
    checks: [
      ['Ningún puerto en err-disabled', () => errPorts().length === 0],
      ['Po1 con 4 cables en los dos switches', up4],
      ['Con LACP en los dos lados', lacp],
      ['Todos los PC llegan a PVE', allReach],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Servidores a 2 Gb/s', th: 'bond', view: 'switch',
    brief: '<p>PBS se conecta con un bond en <code>balance-rr</code> a dos puertos normales de SW-Lab1. El switch ve su MAC saltar de un puerto a otro y la red del servidor va a trompicones.</p><p>Deja los <b>dos servidores</b> con un bond <b>802.3ad</b> que use las dos tarjetas.</p>',
    hints: ['En el Panel, pestaña PBS (Linux): cambia el modo.', 'Un bond 802.3ad necesita, al otro lado, un canal LACP.', 'En SW-Lab1, Gi0/9 y Gi0/10 en Po2, modo active.'],
    setup: S({ po: 'active', lb: 'src-dst-ip', pbs: ['balance-rr', 'layer2'], pbsCh: false, copy: true, dl: false }),
    checks: [
      ['PVE con 802.3ad y dos tarjetas', () => bonded('pve')],
      ['PBS con 802.3ad y dos tarjetas', () => bonded('pbs')],
      ['La MAC de PBS ya no salta de puerto', () => !ana().hosts.pbs.flap],
      ['PVE llega a PBS', allReach],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Avería en 3 segundos', th: 'mute', view: 'term',
    brief: '<p>El mes pasado un transceptor se quedó mudo y el laboratorio estuvo dos horas con la red a medias: el canal estaba en <b>mode on</b> y nadie se enteró.</p><p>Deja el canal de forma que, si <b>cualquiera</b> de los cuatro cables falla en silencio, ningún PC pierda más de <b>3 pings</b>.</p>',
    hints: ['on nunca detecta una avería silenciosa: hace falta LACP.', 'Pasar de on a LACP en un lado y no en el otro dispara el guard. Mejor apaga los puertos antes, o recupéralos después.', 'Y lacp rate fast en los dos lados: 3 s en vez de 90.'],
    setup: S({ po: 'on', lb: 'src-dst-ip' }),
    checks: [
      ['Po1 con 4 cables en los dos switches', up4],
      ['Con LACP', lacp],
      ['Cualquier avería silenciosa cuesta 3 pings o menos', () => up4() && worstSilent() <= 3],
      ['Ningún puerto en err-disabled', () => errPorts().length === 0],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'La copia a más de 1,8 Gb/s', th: 'sum', view: 'switch',
    brief: '<p>La copia nocturna de PVE a PBS tarda demasiado: va a 1 Gb/s aunque todo está agregado. Los dos servidores tienen bond LACP y hay cuatro cables entre los switches.</p><p>Haz que la copia pase de <b>1800 Mb/s</b>.</p>',
    hints: ['Una conexión va por un cable. ¿Cuántas usa la copia?', 'Si todas las conexiones tienen las mismas IP y MAC, el hash tiene que mirar los puertos.', 'src-dst-port en los dos switches y layer3+4 en los dos bonds.'],
    setup: S({ po: 'active', dl: false, copy: true }),
    checks: [
      ['La copia pasa de 1800 Mb/s', () => copy() >= 1800],
      ['Po1 con 4 cables en los dos switches', up4],
      ['Los dos servidores con bond 802.3ad de dos tarjetas', () => bonded('pve') && bonded('pbs')],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'inicio', title: 'Cuatro cables sueltos', th: 'two', desc: 'Sin canal: STP bloquea tres cables y las descargas no pasan de 1 Gb/s. Configura el canal como quieras.', make: S({ po: false, lb: 'src-dst-ip' }) },
  { id: 'po-on', title: 'Canal estático', th: 'bundle', desc: 'Po1 en mode on con reparto src-mac. Prueba los repartos y fíjate en las hebras de colores.', make: S({ po: 'on' }) },
  { id: 'lacp', title: 'LACP bien hecho', th: 'shake', desc: 'LACP active con rate fast en los dos lados y reparto src-dst-ip. Corta cables y provoca averías con el ping continuo en marcha.', make: S({ po: 'active', fast: true, lb: 'src-dst-ip' }) },
  { id: 'servidores', title: 'Bonds mal casados', th: 'bond', view: 'switch', desc: 'PVE en balance-rr y PBS en 802.3ad, los dos contra puertos sin canal. Mira qué hace cada modo.', make: S({ po: 'active', lb: 'src-dst-ip', pve: ['balance-rr', 'layer2'], pveCh: false, pbsCh: false, copy: true }) },
  { id: 'averia', title: 'Avería silenciosa', th: 'mute', desc: 'Canal on con una avería silenciosa en Gi0/4. El ping de PC-1 se pierde para siempre. Cámbialo a LACP.', make: S({ po: 'on', lb: 'src-dst-ip', links: { u4: { mute: 0 } } }) },
  { id: 'copia', title: 'La copia nocturna', th: 'sum', desc: 'Todo agregado, descargas apagadas y la copia de PVE a PBS en marcha. Busca el reparto que la acelere.', make: S({ po: 'active', dl: false, copy: true, lb: 'src-dst-ip' }) },
];
