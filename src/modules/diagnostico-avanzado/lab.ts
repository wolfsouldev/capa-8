// Módulo 29: diagnóstico avanzado. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, truth } from '../../labs/diag/store.svelte';
import { diffs, fine, type Cfg } from '../../engine/dg';
import { BREAK, net, type BreakId, type Opt } from '../../labs/diag/scene';

const S = (o: Opt = {}) => () => net(o);
const C = () => G.S.c;
const has = (...e: string[]) => () => e.every((x) => gev.has(x));
/** ha dicho bien todo lo que estaba roto */
const said = () => { const t = truth(G.S); return t.length > 0 && t.every((x) => G.S.dx.includes(x)); };
const works = () => fine(C());
/** arreglado sin ir cambiando cosas a ver si suena la flauta */
const clean = (n: number) => () => diffs(G.S).length <= n;
const OPEN = '#dgfrom,#dgpage,#dgopen';
const PING = '#dgto,#dgsize,#dgping';
const FILT = '[data-filt]';
const PT = (p: string) => `[data-pt="${p}"]`;
const LAY = (l: string) => `[data-lay-go="${l}"]`;
const DX = '[data-dx-sel],[data-dx-go]';
const IN = 'input[aria-label="Orden"]';
const TERM = `[data-term-pick],${IN}`;
const NODE = (n: string) => `[data-node="${n}"]`;

export const LESSONS: Lesson[] = [
  {
    id: 'l1', title: 'Arreglar es descartar', th: 'scan', view: 'lab', setup: S({ br: ['gw'], blind: true }),
    intro: `<p>«No me va Internet.» Puede ser el cable, el DNS, un router de otro edificio o la propia página. Ir cambiando cosas al azar <b>a veces lo arregla y siempre lo lía</b>.</p><p>Aquí el mapa no te va a decir qué falla. Vas a hacer preguntas que <b>quiten medio mapa de golpe</b>.</p>`,
    points: [['twin', '¿Le pasa a otro?'], ['bundle', 'Una capa, y luego la siguiente.'], ['scan', 'Una prueba descarta algo.']],
    steps: [
      { t: 'Abre la página de <b>notas</b> con Ana.', ok: has('open-ana'), where: 'lab', focus: OPEN },
      { t: 'Ahora con <b>Luis</b>, que está en la misma aula.', ok: has('open-luis'), where: 'lab', focus: OPEN },
      { t: 'En <b>Capas</b>, desde Ana, prueba <b>el cable</b>.', ok: has('lay-ana-cable-ok'), where: 'lay', focus: `[data-lay-who="ana"],${LAY('cable')}` },
      { t: 'Sube una: prueba <b>los vecinos</b>.', ok: has('lay-ana-arp-bad'), where: 'lay', focus: LAY('arp') },
      { t: 'Abajo, en <b>¿Qué es?</b>, elige la causa.', ok: has('dx-gw'), where: 'lay', focus: DX },
      { t: 'En el Mapa, pulsa en <b>Ana</b>, pon bien su puerta de enlace y abre la página otra vez.', ok: has('quick-ana'), where: 'lab', focus: `${NODE('ana')},[data-gw]` },
    ],
    quiz: [
      { q: 'A Ana no le va y a Luis, a su lado, sí. ¿Qué has descartado ya?', opts: ['Nada todavía', 'Los routers, el servidor y el DNS: los usan los dos'], a: 1, why: 'Queda lo que solo es de Ana: su cable y su configuración. Una pregunta, y medio mapa fuera.' },
      { q: '¿Por qué no empezar cambiando el cable, la IP y el DNS, a ver si suena?', opts: ['Porque si se arregla no sabrás qué era, y quizá hayas roto otra cosa', 'Porque tarda mucho'], a: 0, why: 'Un cambio cada vez, y se deshace si no era eso.' },
    ],
    outro: 'Ya sabes en qué zona mirar. Ahora, a ver lo que pasa de verdad por el cable.',
  },
  {
    id: 'l2', title: 'Un paquete por dentro', th: 'learn', view: 'lab', setup: S(),
    intro: `<p>Una captura es una <b>grabación</b> de lo que pasa por un punto de la red. No opina: enseña cada paquete, a qué hora pasó y qué decía.</p><p>Asusta la primera vez, porque sale mucho. El truco es preguntar algo concreto y <b>filtrar</b>.</p>`,
    points: [['scan', 'Se graba en un punto.'], ['filter', 'Se filtra lo que sobra.'], ['chain', 'Se abre capa a capa.']],
    steps: [
      { t: 'Con <b>Ana</b>, abre la página de notas.', ok: has('open-ana-notas-ok'), where: 'lab', focus: OPEN },
      { t: 'En <b>Captura</b>, filtra por <code>dns</code>. Es lo primero que pasó.', ok: has('f-dns'), where: 'cap', focus: `${FILT},[data-quick="dns"]` },
      { t: 'Cambia el filtro a <code>tcp.port == 443</code> y pulsa Intro.', ok: has('f-web'), where: 'cap', focus: FILT },
      { t: 'Pulsa la línea <b>Client Hello</b> y mira sus capas, de fuera adentro.', ok: has('row-hello'), where: 'cap', focus: '[data-rows]' },
      { t: 'Captura en el <b>Servidor</b>. Es el mismo paquete, con el TTL más bajo.', ok: has('pt-srv'), where: 'cap', focus: PT('srv') },
      { t: 'Abre la página <b>hola</b>, quita el filtro y pulsa una línea <b>HTTP</b>. Se lee entera.', ok: has('open-ana-hola-ok', 'row-http'), where: 'cap', focus: `${OPEN},[data-filt-clear],[data-rows]` },
    ],
    quiz: [
      { q: 'En el servidor, los paquetes de Ana llegan con TTL 61. Salieron con 64. ¿Qué sabes?', opts: ['Que han pasado tres routers', 'Que han tardado 3 ms', 'Que se han perdido tres'], a: 0, why: 'Cada router resta uno. Sin preguntar a nadie, ya sabes a qué distancia está.' },
      { q: 'Capturas una página https. ¿Qué puedes ver?', opts: ['La página entera', 'Con quién habla, cuándo y cuánto, pero no lo que dice', 'Nada'], a: 1, why: 'Para diagnosticar basta: los tiempos, los tamaños y quién contesta no van cifrados. Y el nombre suele verse en el Client Hello.' },
    ],
    outro: 'Has visto una conversación sana. Ahora vas a ver cómo acaban las enfermas.',
  },
  {
    id: 'l3', title: 'Te dicen que no, o no te dicen nada', th: 'fin', view: 'lab', setup: S({ br: ['parado'] }),
    intro: `<p>«No conecta» son dos averías distintas. En una, alguien contesta <b>«aquí no es»</b>. En la otra, <b>silencio</b>.</p><p>La diferencia se ve en los tres primeros paquetes, y te manda a sitios opuestos.</p>`,
    points: [['mute', 'RST: hay equipo, no servicio.'], ['wall', 'Silencio: algo lo tira.'], ['shake', 'Mira los tres primeros.']],
    steps: [
      { t: 'Abre <b>notas</b> con Ana. Fíjate en lo rápido que falla.', ok: has('open-ana-notas-refused'), where: 'lab', focus: OPEN },
      { t: 'En la Captura, filtra <code>tcp.flags.reset == 1</code>.', ok: has('f-rst'), where: 'cap', focus: `${FILT},[data-quick="tcp.flags.reset == 1"]` },
      { t: 'Pon a <b>funcionar</b> el servidor web. Luego, en <b>R3</b>, quita «Deja pasar el puerto 443», y abre otra vez.', ok: has('open-ana-notas-timeout'), where: 'lab', focus: `${NODE('srv')},${NODE('r3')},[data-web],[data-fw]` },
      { t: 'Filtra <code>tcp.flags.syn == 1</code>. El mismo SYN, cada vez más espaciado.', ok: has('f-syn'), where: 'cap', focus: `${FILT},[data-quick="tcp.flags.syn == 1"]` },
      { t: 'Captura en el <b>Servidor</b>: ni se ha enterado.', ok: has('pt-srv'), where: 'cap', focus: PT('srv') },
      { t: 'En R3, deja pasar el 443 y comprueba que abre.', ok: has('quick-ana'), where: 'lab', focus: `${NODE('r3')},[data-fw]` },
    ],
    quiz: [
      { q: '<code>Connection refused</code>. ¿Dónde miras primero?', opts: ['En el cortafuegos', 'En el servidor: el servicio está parado o en otro puerto', 'En el cable'], a: 1, why: 'Un RST ha hecho todo el viaje de ida y vuelta. El camino está bien.' },
      { q: '<code>Connection timed out</code>, y el ping sí contesta. ¿Qué es lo más probable?', opts: ['Un cortafuegos que tira ese puerto', 'El servidor está apagado', 'El DNS'], a: 0, why: 'Hay camino y hay equipo, pero los SYN desaparecen. Es lo que hace un DROP.' },
    ],
    outro: 'Rechazo y silencio. Con eso solo ya se resuelve la mitad de los «no conecta».',
  },
  {
    id: 'l4', title: 'Pedir solo lo que quieres ver', th: 'filter', view: 'lab', setup: S(),
    intro: `<p>En un servidor de verdad pasan miles de paquetes por segundo. Hay dos sitios donde filtrar, y <b>no se escriben igual</b>.</p><p><code>tcpdump</code> decide <b>qué se graba</b>. Wireshark decide <b>qué se enseña</b> de lo ya grabado.</p>`,
    points: [['filter', 'Capturar: port 443.'], ['learn', 'Enseñar: tcp.port == 443.'], ['save', 'Graba con -w y ábrelo luego.']],
    steps: [
      { t: 'Abre <b>notas</b> con Ana, para que haya algo.', ok: has('open-ana-notas-ok'), where: 'lab', focus: OPEN },
      { t: 'En la terminal de Ana: <code>tcpdump -ni eth0</code>. Sale todo.', ok: has('dump-ana'), where: 'term', focus: TERM },
      { t: 'Ahora solo el DNS: <code>tcpdump -ni eth0 port 53</code>.', ok: has('dump-f-ana'), where: 'term', focus: TERM },
      { t: 'En el <b>servidor web</b>: <code>tcpdump -ni eth0 host 10.34.10.21 and port 443</code>.', ok: has('dump-f-srv'), where: 'term', focus: TERM },
      { t: 'En la Captura, en Ana: <code>ip.src == 10.34.10.21 && tcp.len > 0</code>. Lo que ha dicho ella, sin los ACK vacíos.', ok: has('filt-and'), where: 'cap', focus: `${PT('ana')},${FILT}` },
    ],
    quiz: [
      { q: 'Entras al servidor por ssh y pones <code>tcpdump -ni eth0</code>. La pantalla se vuelve loca. ¿Por qué?', opts: ['Está capturando tu propio ssh, y cada línea que sale genera más', 'El servidor está siendo atacado'], a: 0, why: 'Se arregla con <code>not port 22</code>. A todo el mundo le pasa una vez.' },
      { q: '¿Cuál de estos es de tcpdump, y no de Wireshark?', opts: ['tcp.port == 443', 'host 10.34.30.10 and port 443', 'ip.addr == 10.34.30.10'], a: 1, why: 'Los de Wireshark llevan punto y ==. Los de tcpdump son palabras sueltas.' },
      { q: '¿Para qué sirve la <code>-n</code>?', opts: ['Para que no traduzca direcciones a nombres', 'Para capturar más'], a: 0, why: 'Sin ella, tcpdump pregunta al DNS por cada dirección. Va lento, y además ensucia la captura.' },
    ],
    outro: 'Saber filtrar es saber preguntar. Ahora, el camino.',
  },
  {
    id: 'l5', title: 'Los asteriscos no son averías', th: 'ttl', view: 'cam', setup: S({ fix: (c) => { c.ttl.r2 = false; c.echo = false; } }),
    intro: `<p><code>traceroute</code> manda paquetes con el <b>TTL</b> corto, para que caduquen en cada router y ese router se queje. Con las quejas se dibuja el camino.</p><p>Pero nadie está obligado a quejarse. Aquí la página <b>abre perfectamente</b>, y el traceroute sale feo.</p>`,
    points: [['ttl', 'Caduca, y el router avisa.'], ['mute', 'Algunos no contestan.'], ['fw', 'A veces hay que ir por TCP.']],
    steps: [
      { t: 'En <b>Camino</b>, traza desde Ana con <b>UDP</b>. Parece que se corta en R3.', ok: has('trace-udp-no'), where: 'cam', focus: '[data-tr-from],[data-tr-mode],[data-trace]' },
      { t: 'Prueba con <b>TCP al 443</b>, que es por donde va la web.', ok: has('trace-tcp-ok'), where: 'cam', focus: '[data-tr-mode],[data-trace]' },
      { t: 'En la Ficha de <b>R3</b>, deja pasar el ping. Traza otra vez con UDP.', ok: has('trace-udp-ok'), where: 'lab', focus: `${NODE('r3')},[data-echo]` },
      { t: 'En <b>R2</b>, marca que conteste a traceroute, pero a <b>pocos por segundo</b>.', ok: () => C().ttl.r2 && C().lim, where: 'lab', focus: `${NODE('r2')},[data-ttl],[data-lim]` },
      { t: 'En Camino, <b>Medir un rato</b>. R2 «pierde» mucho, y los de detrás nada.', ok: has('mtr-ana'), where: 'cam', focus: '[data-mtr]' },
    ],
    quiz: [
      { q: 'En mtr, el salto 2 pierde el 65 % y los saltos 3 y 4, el 0 %. ¿Qué arreglas?', opts: ['El salto 2', 'Nada: es un router que contesta a pocos ICMP'], a: 1, why: 'Si de verdad perdiera, también lo notarían los de detrás: sus paquetes pasan por él.' },
      { q: 'Un traceroute acaba en <code>* * *</code>. ¿El destino está caído?', opts: ['Sí', 'No se sabe: puede que un cortafuegos tire ese tipo de paquete'], a: 1, why: 'Pruébalo con <code>-T -p 443</code>, por el mismo puerto que el servicio.' },
    ],
    outro: 'Un traceroute se lee por el final. Y todavía te esconde una cosa.',
  },
  {
    id: 'l6', title: 'La vuelta va por otro lado', th: 'loop', view: 'cam', setup: S({ fix: (c) => { c.r3 = 'r1'; } }),
    intro: `<p>Cada router decide por su cuenta. Lo que va de Ana al servidor puede ir por un sitio, y la respuesta <b>volver por otro</b>.</p><p>Eso no es malo. Pero traceroute solo enseña la ida, y hay cortafuegos que se pierden si solo ven media conversación.</p>`,
    points: [['route', 'Ida y vuelta, por separado.'], ['mute', 'Traceroute no ve la vuelta.'], ['fw', 'Con estado: o todo, o nada.']],
    steps: [
      { t: 'Traza desde <b>Ana</b>. En R3 el tiempo salta, y su enlace es rápido.', ok: has('trace-ana'), where: 'cam', focus: '[data-tr-from],[data-trace]' },
      { t: 'Traza desde <b>el servidor</b>. La vuelta no pasa por R2.', ok: has('trace-srv'), where: 'cam', focus: '[data-tr-from],[data-trace]' },
      { t: 'En <b>R2</b>, enciende el <b>cortafuegos con estado</b> y abre notas con Ana.', ok: has('open-ana-notas-half'), where: 'lab', focus: `${NODE('r2')},[data-state],#dgopen` },
      { t: 'Captura en <b>R2</b>. Ve pasar el SYN, y nunca la respuesta.', ok: has('no-sa-at-r2'), where: 'cap', focus: PT('r2') },
      { t: 'Haz que R3 devuelva al aula <b>por R2</b>, sin apagar el cortafuegos.', ok: () => C().state && C().r3 === 'r2' && works(), where: 'lab', focus: `${NODE('r3')},[data-route]` },
    ],
    quiz: [
      { q: 'El ping va perfecto y la web se queda en el saludo. ¿Por qué el ping no se entera?', opts: ['Porque cada ping es una pregunta suelta: no hay una conexión que seguir', 'Porque es más pequeño'], a: 0, why: 'El cortafuegos con estado sigue conexiones TCP. Como no vio el SYN, ACK, lo siguiente le parece colado.' },
      { q: 'El tiempo sube en el salto 3 y se queda alto hasta el final. ¿Es culpa del salto 3?', opts: ['Seguro', 'O de su enlace, o de que desde ahí la vuelta va por otro sitio'], a: 1, why: 'El tiempo es de ida y vuelta, y la vuelta no sale en la lista.' },
    ],
    outro: 'Si algo va a medias, traza desde las dos puntas.',
  },
  {
    id: 'l7', title: '¿Qué tamaño cabe?', th: 'tunnel', view: 'lab', setup: S({ fix: (c) => { c.l3.mtu = 1420; } }),
    intro: `<p>Un paquete normal mide <b>1500 bytes</b>. Pero ahora los dos edificios se unen con un <b>túnel</b>, que añade su propia cabecera. Dentro solo caben 1420.</p><p>Los paquetes de TCP llevan la marca <b>no partir</b>. Si no caben, el router los tira y avisa de cuánto cabe.</p>`,
    points: [['tunnel', 'Un túnel quita sitio.'], ['warn', 'Si no cabe, avisa.'], ['split', 'MSS: la MTU menos 40.']],
    steps: [
      { t: 'Un <b>ping</b> normal al servidor. Va.', ok: has('ping-ana-srv-ok'), where: 'lab', focus: PING },
      { t: 'Ahora de <b>1500, sin partir</b>. Mira quién avisa.', ok: has('big-no'), where: 'lab', focus: PING },
      { t: 'En <b>Camino</b>, busca lo más grande que cabe. Prueba tamaños hasta dar con el justo.', ok: has('mtu-found'), where: 'cam', focus: '[data-size],[data-size-go]' },
      { t: 'Abre <b>notas</b>. En la Captura, en el <b>Servidor</b>, filtra <code>icmp</code>: ahí está el aviso.', ok: has('f-icmp-srv'), where: 'cap', focus: `#dgopen,${PT('srv')},${FILT}` },
      { t: 'Pulsa en el enlace de R2 con R3, <b>ajusta el MSS a 1380</b> y abre notas otra vez. Ya no hace falta avisar.', ok: () => C().mss > 0 && C().mss <= 1380 && !!G.flow?.ok && !G.pk.some((p) => p.proto === 'ICMP' && p.icmp === 3), where: 'lab', focus: `${NODE('l:l3')},[data-mss-in],#dgopen` },
    ],
    quiz: [
      { q: 'Con <code>ping -M do -s 1392</code> llega y con <code>-s 1393</code> no. ¿Cuál es la MTU del camino?', opts: ['1392', '1420', '1500'], a: 1, why: '1392 de datos, más 8 de ICMP, más 20 de IP: 1420.' },
      { q: '¿Qué hace ajustar el MSS?', opts: ['Parte los paquetes grandes', 'Cambia en el saludo lo que cada lado cree que puede mandar', 'Hace el túnel más grande'], a: 1, why: 'Se cambia un número en el SYN, y nadie llega a mandar nada que no quepa.' },
    ],
    outro: 'Todo esto funciona porque alguien avisa. ¿Y si no avisa nadie?',
  },
  {
    id: 'l8', title: 'El agujero negro', th: 'zone', view: 'lab', setup: S({ br: ['mtu'], blind: true }),
    intro: `<p>Es la avería que más horas roba. El ping va, el DNS va, alguna página abre, ssh conecta… y otras se quedan <b>cargando para siempre</b>.</p><p>Alguien leyó que «el ICMP es peligroso» y lo bloqueó entero. Con él se fue el aviso de <b>«no cabe»</b>.</p>`,
    points: [['save', 'Lo pequeño pasa.'], ['zone', 'Lo grande desaparece.'], ['mute', 'Y nadie dice nada.']],
    steps: [
      { t: 'Ping de Ana al servidor. Va.', ok: has('ping-ana-srv-ok'), where: 'lab', focus: PING },
      { t: 'Abre <b>hola</b>, que es pequeña. También va.', ok: has('open-ana-hola-ok'), where: 'lab', focus: OPEN },
      { t: 'Abre <b>notas</b>. Conecta, y se queda parada.', ok: has('open-ana-notas-stuck'), where: 'lab', focus: OPEN },
      { t: 'Captura en <b>R3</b> y filtra <code>frame.len > 1400</code>. Lo grande llega, una y otra vez.', ok: has('big-at-r3-some'), where: 'cap', focus: `${PT('r3')},${FILT},[data-quick="frame.len > 1400"]` },
      { t: 'Con el mismo filtro, captura en <b>R2</b>. Nada. Se pierde entre los dos.', ok: has('big-at-r2-none'), where: 'cap', focus: PT('r2') },
      { t: 'En <b>Capas</b>, di qué es.', ok: has('dx-mtu'), where: 'lay', focus: DX },
      { t: 'Arréglalo: que <b>R3 avise</b>, o ajusta el MSS del enlace. Que abra.', ok: () => works(), where: 'lab', focus: `${NODE('r3')},${NODE('l:l3')},[data-ptb],[data-mss-in]` },
    ],
    quiz: [
      { q: '¿Cuál es la pista de un agujero negro de MTU?', opts: ['No va nada', 'Conecta, pero se para en cuanto hay que mandar algo grande', 'Va todo lento'], a: 1, why: 'El saludo son paquetes de 60 bytes. El certificado ya no.' },
      { q: '¿Hay que bloquear el ICMP en el cortafuegos?', opts: ['Sí, entero', 'No entero: el «no cabe» (tipo 3, código 4) hace falta'], a: 1, why: 'Se puede limitar el ping. Los avisos de error, no. Y en IPv6 menos aún, porque allí los routers nunca parten.' },
    ],
    outro: 'Capturar a los dos lados de un salto te ha dicho exactamente dónde. Quédate con eso.',
  },
  {
    id: 'l9', title: 'Dónde se pierde', th: 'broken', view: 'lab', setup: S({ br: ['perdida'], fix: (c) => { c.lim = true; }, blind: true }),
    intro: `<p>La red «va, pero a tirones». TCP lo tapa todo: si algo se pierde, <b>lo manda otra vez</b>, y la página acaba abriendo.</p><p>En la captura se nota. Y hay que encontrar <b>qué enlace</b> es, sin caer en la trampa del router que contesta poco.</p>`,
    points: [['seq', 'TCP repite lo perdido.'], ['two', 'ACK duplicado: falta uno.'], ['scan', 'Desde dónde, hasta el final.']],
    steps: [
      { t: 'Abre <b>notas</b> con Ana.', ok: has('open-ana'), where: 'lab', focus: OPEN },
      { t: 'Filtra <code>tcp.analysis.flags</code>. Son los apuntes del analizador: repetidos, huecos y duplicados.', ok: has('f-retr'), where: 'cap', focus: `${FILT},[data-quick="tcp.analysis.flags"]` },
      { t: 'En Camino, <b>Medir un rato</b> desde Ana. ¿Desde qué salto se pierde <b>hasta el final</b>?', ok: has('mtr-ana'), where: 'cam', focus: '[data-mtr]' },
      { t: 'En <b>Capas</b>, di qué es.', ok: has('dx-perdida'), where: 'lay', focus: DX },
      { t: 'Pulsa en el enlace que pierde y cambia la fibra.', ok: () => !C().l3.loss && works(), where: 'lab', focus: `${NODE('l:l3')},[data-relink]` },
    ],
    quiz: [
      { q: 'Ves tres «Dup ACK» seguidos y luego una «Fast Retransmission». ¿Qué ha pasado?', opts: ['Se perdió un trozo, y quien recibe insiste en que le falta', 'Hay un bucle en la red'], a: 0, why: 'Cada ACK repetido dice «sigo esperando este». Al tercero, el otro lo manda sin esperar más.' },
      { q: '¿Cuánta pérdida es normal en una red por cable?', opts: ['Un 5 %', 'Un 1 %', 'Prácticamente ninguna'], a: 2, why: 'Un 1 % ya hunde la velocidad de TCP. En cable, busca errores en el puerto. En Wi-Fi algo hay siempre.' },
    ],
    outro: 'La red perdía. Pero muchas veces le echan la culpa y no ha hecho nada.',
  },
  {
    id: 'l10', title: '¿La red o el servidor?', th: 'clock', view: 'lab', setup: S({ br: ['lento'], blind: true }),
    intro: `<p>«La red va lenta.» Es la queja más repetida, y muchas veces <b>no es la red</b>.</p><p>La captura lo resuelve sin discutir: mira cuánto tarda el <b>saludo</b>, que es solo red, y cuánto pasa entre la <b>petición y la respuesta</b>, que es el servidor pensando.</p>`,
    points: [['shake', 'El saludo: solo red.'], ['clock', 'La espera: el servidor.'], ['learn', 'Con números no se discute.']],
    steps: [
      { t: 'Abre <b>notas</b>. Tarda, pero abre.', ok: has('open-ana-notas-ok'), where: 'lab', focus: OPEN },
      { t: 'En la Captura mira la barra de tiempos, y filtra <code>frame.time_delta > 1</code>.', ok: has('f-late'), where: 'cap', focus: `[data-times],${FILT},[data-quick="frame.time_delta > 1"]` },
      { t: 'En la terminal de Ana: <code>curl -w tiempos https://notas.umcc.lab/</code>.', ok: has('curl-w'), where: 'term', focus: TERM },
      { t: 'En <b>Capas</b>, di qué es.', ok: has('dx-lento'), where: 'lay', focus: DX },
      { t: 'En la terminal del <b>servidor web</b>, busca la prueba: <code>journalctl -u notas</code>.', ok: has('srv-look'), where: 'term', focus: TERM },
      { t: 'Arréglalo en la Ficha del servidor, o con <code>systemctl restart notas</code>.', ok: () => C().web === 'ok', where: 'lab', focus: `${NODE('srv')},[data-web]` },
    ],
    quiz: [
      { q: 'El saludo tarda 10 ms. El ACK de la petición llega en 10 ms, y los datos, 3 segundos después. ¿De quién es la culpa?', opts: ['De la red', 'De la aplicación o su base de datos'], a: 1, why: 'El ACK dice que la petición llegó. Desde ahí, el que tarda es el programa.' },
      { q: '¿Y si el saludo tardara 190 ms y todo lo demás también?', opts: ['Ahí sí es la red: distancia, o un enlace saturado', 'También es el servidor'], a: 0, why: 'Si cada ida y vuelta cuesta lo mismo, el tiempo está en el camino. traceroute te dice en qué salto.' },
    ],
    outro: 'Ya sabes defender a la red con números. Vamos con una que engaña.',
  },
  {
    id: 'l11', title: 'El primer error miente', th: 'dns', view: 'lab', setup: S({ br: ['vuelta'], blind: true }),
    intro: `<p>Ana dice que «no va el DNS», porque eso pone en su pantalla. El DNS está <b>perfectamente</b>.</p><p>El mensaje de error solo cuenta lo primero que ha fallado. Para saber qué pasa de verdad, captura <b>en dos sitios</b> y compara.</p>`,
    points: [['warn', 'El error: una pista.'], ['two', 'Dos puntos, y comparar.'], ['route', 'Ir no basta: hay que volver.']],
    steps: [
      { t: 'Abre <b>notas</b> con Ana.', ok: has('open-ana-notas-dns'), where: 'lab', focus: OPEN },
      { t: 'Captura en <b>Ana</b> con el filtro <code>dns</code>: pregunta y pregunta, sin respuesta.', ok: has('f-dns-ana'), where: 'cap', focus: `${PT('ana')},${FILT},[data-quick="dns"]` },
      { t: 'Con el mismo filtro, captura en <b>R3</b>. La respuesta sí sale, y <b>ahí se queda</b>.', ok: has('f-dns-r3'), where: 'cap', focus: PT('r3') },
      { t: 'En la terminal de <b>R3</b>: <code>ip route</code>. Mira qué red falta.', ok: has('route-r3'), where: 'term', focus: TERM },
      { t: 'En <b>Capas</b>, di qué es.', ok: has('dx-vuelta'), where: 'lay', focus: DX },
      { t: 'Ponle la ruta que le falta, en su Ficha o con <code>ip route add 10.34.10.0/24 via 10.34.0.5</code>.', ok: () => C().r3 === 'r2' && works(), where: 'term', focus: TERM },
    ],
    quiz: [
      { q: 'Un paquete sale en la captura de R3 y no en la de R2. ¿Qué sabes?', opts: ['Que se pierde en R3 o en el enlace entre los dos', 'Que R2 está apagado'], a: 0, why: 'Dos capturas encierran el problema. Si acercas los puntos, lo acorralas.' },
      { q: 'Desde el servidor, un ping a Ana falla. Desde Ana, uno al servidor también. ¿Eso te dice si falta la ida o la vuelta?', opts: ['Sí', 'No: un ping necesita las dos'], a: 1, why: 'Por eso se captura en el destino: si la pregunta llega, la ida está bien.' },
    ],
    outro: 'Dos puntos y comparar. Si solo te llevas una cosa de este módulo, que sea esa.',
  },
  {
    id: 'l12', title: 'Un caso entero, sin mapa', th: 'cont', view: 'term', setup: S({ br: ['bucle', 'fw'], blind: true }),
    intro: `<p>Lunes, ocho de la mañana. El fin de semana «tocaron algo» y no abren las notas. Tienes las terminales y nada más.</p><p>Aviso: cuando arregles lo primero, <b>saldrá otra cosa</b>. En la vida real pasa mucho, y no significa que lo primero estuviera mal arreglado.</p>`,
    points: [['learn', 'Mira antes de tocar.'], ['fast', 'Un cambio cada vez.'], ['save', 'Apunta qué era.']],
    steps: [
      { t: 'En Ana: <code>curl -v https://notas.umcc.lab/</code>.', ok: has('curl-ana'), where: 'term', focus: TERM },
      { t: 'Busca el camino: <code>traceroute 10.34.30.10</code>. Fíjate en los que se repiten.', ok: has('trace-loop'), where: 'term', focus: TERM },
      { t: 'Entra en <b>R2</b> y mira <code>ip route</code>.', ok: has('route-r2'), where: 'term', focus: TERM },
      { t: 'Corrígela: <code>ip route replace 10.34.30.0/24 via 10.34.0.6</code>.', ok: () => C().r2 === 'r3', where: 'term', focus: TERM },
      { t: 'Repite el <code>curl -v</code> en Ana. El error ha cambiado: ahora es silencio.', ok: has('open-ana-notas-timeout'), where: 'term', focus: TERM },
      { t: 'Entra en <b>R3</b> y mira sus reglas: <code>iptables -S</code>.', ok: has('fw-r3'), where: 'term', focus: TERM },
      { t: 'Quita la que sobra: <code>iptables -D FORWARD 1</code>. Y comprueba con <code>curl</code> desde Ana.', ok: () => !C().fw && gev.has('quick-ana'), where: 'term', focus: TERM },
    ],
    quiz: [
      { q: 'Arreglas la ruta y sigue sin abrir, pero con otro error. ¿Qué haces?', opts: ['Deshacer lo de la ruta', 'Seguir: el error ha cambiado, así que has avanzado'], a: 1, why: 'Lo malo es que siga exactamente igual. Un error nuevo es una capa más arriba.' },
      { q: 'Ya funciona. ¿Qué falta?', opts: ['Nada, a casa', 'Apuntar qué era, qué cambiaste y cómo evitar que vuelva'], a: 1, why: 'Dentro de seis meses pasará otra vez, y quizá no estés tú.' },
    ],
    outro: 'Has resuelto dos averías encadenadas sin ver el mapa. Ahora, los retos: ahí no hay pasos.',
  },
];

const said1: [string, () => boolean] = ['Has dicho qué era', said];
const opens: [string, () => boolean] = ['Abre bien para Ana y para Luis', works];
const tidy = (n: number): [string, () => boolean] => ['No has tocado nada que no hiciera falta', clean(n)];
const pack = (id: string, lvl: Challenge['lvl'], title: string, th: string, o: Opt, brief: string, hints: string[], more: [string, () => boolean][] = [], n = 1): Challenge => ({ id, lvl, title, th, view: 'lab', setup: S({ ...o, blind: true }), brief, hints, checks: [said1, opens, ...more, tidy(n)] });

export const CHALLENGES: Challenge[] = [
  pack('c1', 'BÁSICO', 'A Luis le va perfecto', 'cable', { br: ['cable'] }, 'A Ana la página le tarda <b>más de un segundo</b>, y a veces ni abre. Luis, a su lado, no nota nada. Di qué es y arréglalo.', ['Si a Luis le va, los routers y el servidor están bien.', 'Prueba de abajo arriba, desde Ana, en Capas.', 'ethtool eth0 enseña a qué velocidad va el cable, y si es half o full.']),
  pack('c2', 'BÁSICO', 'Ayer cambiaron el servidor', 'dns', { br: ['dns'] }, 'Desde ayer, la página de notas <b>no abre a nadie</b>. El servidor está encendido y contesta al ping en la <code>10.34.30.10</code>.', ['Por dirección va. ¿Y por nombre?', 'Mira qué dirección contesta el DNS: dig notas.umcc.lab.', 'El servidor de la dirección vieja ya no existe. Se cambia en el DNS.'], [['El DNS da la dirección buena', () => C().dns === 'ok']]),
  pack('c3', 'INTERMEDIO', 'A tirones para todos', 'broken', { fix: (c: Cfg) => { c.l2.loss = 10; c.lim = true; c.ttl.r3 = false; } }, 'La página abre unas veces rápido y otras lento, <b>a los dos</b>. Un compañero dice que es R3, porque en el traceroute sale con asteriscos.', ['Los asteriscos en medio no son una avería, si detrás hay respuesta.', 'Mide un rato y busca desde qué salto se pierde hasta el final.', 'La pérdida empieza en R2: es el enlace que llega a él.'], [['Ningún enlace pierde paquetes', () => !C().l2.loss && !C().l3.loss]]),
  pack('c4', 'INTERMEDIO', 'La culpa es de la red', 'clock', { br: ['lento'], fix: (c) => { c.lim = true; c.ttl.r2 = false; } }, 'Quien programó las notas jura que <b>va lento por la red</b>. Demuestra con números de quién es la culpa, y arréglalo donde toque.', ['Compara el saludo con la espera de los datos.', 'En la Captura hay una barra con los tiempos.', 'Si el ACK llega en 10 ms y los datos en 3 segundos, la red ha cumplido.']),
  pack('c5', 'INTERMEDIO', 'Se queda en blanco', 'zone', { br: ['mtu'] }, 'Cambiaron la fibra entre edificios por un túnel. El ping va, <b>hola abre</b>, y notas se queda <b>cargando sin fin</b>. No vuelvas a la fibra: ya no está.', ['Lo que falla es lo grande. Prueba un ping de 1500 sin partir.', 'Alguien debería avisar de que no cabe, y no lo hace.', 'Vale con que R3 avise, o con ajustar el MSS del enlace a 1380.'], [['El túnel sigue ahí, con sus 1420', () => C().l3.mtu === 1420]], 2),
  pack('c6', 'AVANZADO', 'El ping va y la web no', 'loop', { br: ['asim'] }, 'Pusieron un cortafuegos nuevo en R2. Desde entonces el ping va a todas partes, pero <b>ninguna página abre</b>. El cortafuegos se queda.', ['Mira en la Captura hasta dónde llega el saludo.', 'Compara lo que se ve en Ana con lo que se ve en R2.', 'Traza desde el servidor: la vuelta no pasa por R2.'], [['El cortafuegos de R2 sigue encendido', () => C().state]]),
  pack('c7', 'AVANZADO', 'Dos a la vez', 'mix', { br: ['fw', 'perdida'], fix: (c) => { c.ttl.r1 = false; } }, 'No abre a nadie, y además el ping <b>pierde paquetes</b>. Son <b>dos averías distintas</b>. Encuentra las dos antes de tocar nada.', ['Una explica el silencio al conectar. La otra, las pérdidas.', 'SYN repetidos sin respuesta, y con el ping contestando: alguien tira ese puerto.', 'Para la otra, mide un rato y mira desde qué salto se pierde.', 'La lista de causas te deja elegir varias, una detrás de otra.'], [['Has encontrado las dos antes de arreglar', () => G.S.dx.includes('fw') && G.S.dx.includes('perdida')]], 2),
];

const ANY = Object.keys(BREAK) as BreakId[];
export const PRESETS: Preset[] = [
  { id: 'sano', title: 'Todo funciona', th: 'fast', view: 'lab', desc: 'Una captura sana, para saber cómo es. Luego rompe lo que quieras desde la Ficha.', make: S() },
  { id: 'sorpresa', title: 'Avería sorpresa', th: 'cont', view: 'lab', desc: 'Una distinta cada vez que lo abres. El mapa no dice nada: di qué es en Capas.', make: () => net({ br: [ANY[Math.floor(Math.random() * ANY.length)]], blind: true }) },
  { id: 'agujero', title: 'Agujero negro, a la vista', th: 'zone', view: 'lab', desc: 'Un túnel de 1420 y dos routers que no avisan. Abre notas y míralo despacio.', make: S({ br: ['mtu'] }) },
  { id: 'asim', title: 'Ida por un lado, vuelta por otro', th: 'loop', view: 'lab', desc: 'Con un cortafuegos con estado en medio. Apágalo y enciéndelo.', make: S({ br: ['asim'] }) },
  { id: 'tirones', title: 'Un enlace que pierde el 8 %', th: 'broken', view: 'lab', desc: 'Para ver ACK duplicados y retransmisiones en la captura. Sube la pérdida poco a poco.', make: S({ br: ['perdida'] }) },
  { id: 'lejos', title: 'Un enlace saturado', th: 'clock', view: 'cam', desc: 'Nada se pierde, pero cada ida y vuelta cuesta 190 ms. Compáralo con un servidor lento.', make: S({ br: ['cola'] }) },
];
