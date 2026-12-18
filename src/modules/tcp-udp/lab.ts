// Módulo 10 · TCP, UDP y puertos: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, after, lab, svcOf, SRV_IP, PCB_IP, type TcS } from '../../labs/tcp/store.svelte';
import { exposed, fwEval, probe, type Rule } from '../../engine/tcp';

const school = (): TcS => lab();
const S = (id: string) => svcOf('srv', id);
const fw = () => G.S.sc.hosts.find((h) => h.id === 'srv')!.fw;
const allow = (port: number, proto: Rule['proto'] = 'tcp'): Rule => ({ act: 'allow', proto, port });
/** el servidor con el cortafuegos puesto: entra lo justo para una escuela */
const strict = (extra: Rule[] = []) => ({ fw: { on: true, def: 'drop' as const }, rules: [allow(22), allow(80), allow(443), ...extra] });
const listensOn = (id: string, port: number) => !!S(id)?.on && !!S(id)?.ls.some((l) => l.port === port);

export const LESSONS: Lesson[] = [
  {
    id: 'n1', title: 'Un puerto para cada programa', th: 'port', view: 'lab', setup: school,
    intro: `<p>La IP lleva el paquete hasta el <b>equipo</b>. Pero en el servidor de la escuela hay varios programas esperando: la web, SSH, el DNS, la base de datos… ¿Para cuál es? Lo dice el <b>puerto</b>: un número de 16 bits (de 0 a 65535) que va en la cabecera de TCP o de UDP, la capa 4.</p><p>Los servicios conocidos tienen su puerto fijo: <b>80</b> la web, <b>443</b> la web cifrada, <b>22</b> SSH, <b>53</b> el DNS. El cliente, en cambio, sale de un puerto alto que su sistema elige en ese momento: un puerto <b>efímero</b>.</p>`,
    points: [['port', 'IP: el equipo. Puerto: el programa.'], ['server', 'Los servicios, en puertos fijos.'], ['build', 'El cliente, en uno efímero.']],
    steps: [
      { t: 'Pulsa el atajo <b>Web 80/tcp</b> y luego <b>Conectar</b>. PC-A abre una conexión con el servidor web del Servidor.', ok: () => gev.has('conn-ok-pc-a-80'), where: 'lab', focus: '[data-svc="web"],#tcpgo' },
      { t: 'Pulsa la primera flecha, el <b>SYN</b>. Abajo salen sus campos: puerto destino <b>80</b>; puerto origen, un número alto que eligió PC-A.', ok: () => gev.has('pick-syn'), where: 'lab', focus: '[data-seg="1"]' },
      { t: 'Ahora el atajo <b>SSH 22/tcp</b> y <b>Conectar</b>: la misma IP, otro puerto… y otro programa al otro lado (<code>sshd</code>).', ok: () => gev.has('conn-ok-pc-a-22'), where: 'lab', focus: '[data-svc="ssh"],#tcpgo' },
      { t: 'Abre la vista <b>Servidor</b>: en <b>Servicios</b>, cada programa con su puerto.', ok: () => gev.has('view-srv') || gev.has('srv-tab-svcs') || gev.has('stage-srv'), where: 'srv' },
      { t: 'Y en <b>Conexiones</b>: los que escuchan (LISTEN) y tus dos conexiones, cada una en su puerto.', ok: () => gev.has('srv-tab-socks'), where: 'srv', focus: '[data-srv-nav="socks"]' },
    ],
    quiz: [
      { q: 'Un paquete llega al servidor. ¿Qué decide a qué programa va?', opts: ['La IP de destino', 'El puerto de destino', 'La MAC de origen'], a: 1, why: 'La IP lo lleva al equipo; una vez dentro, el sistema mira el puerto de destino (y el protocolo) para dárselo al programa que escucha ahí.' },
      { q: '¿Cuántos puertos distintos hay en TCP?', opts: ['256', '1024', '65 536 (del 0 al 65 535)'], a: 2, why: 'El puerto es un número de 16 bits: 2^16 = 65 536 valores. Y UDP tiene otros tantos, aparte: el 53/udp y el 53/tcp son puertas distintas.' },
    ],
    outro: '¿Qué son esas tres flechas del principio? Es el saludo de TCP.',
  },
  {
    id: 'n2', title: 'El saludo en tres pasos', th: 'shake', view: 'lab', setup: school,
    intro: `<p>TCP es un protocolo <b>con conexión</b>: antes de mandar datos, los dos lados se ponen de acuerdo. Es el <b>saludo en tres pasos</b> (three-way handshake):</p><ul><li><b>SYN</b>: «¿hablamos? Yo empiezo a contar en este número».</li><li><b>SYN-ACK</b>: «vale, recibido; yo empiezo a contar en este otro».</li><li><b>ACK</b>: «recibido el tuyo». Ya hay conexión.</li></ul><p>Cada lado pasa por sus <b>estados</b>: el cliente de CLOSED a SYN-SENT y a ESTABLISHED; el servidor de LISTEN a SYN-RECEIVED y a ESTABLISHED.</p>`,
    points: [['shake', 'SYN, SYN-ACK, ACK.'], ['seq', 'Cada lado su número inicial.'], ['clock', 'Si se pierde, se repite.']],
    steps: [
      { t: 'Pon la velocidad en <b>lenta</b> si quieres verlo con calma, y conecta PC-A a la web (80).', ok: () => gev.has('conn-ok-pc-a-80'), where: 'lab', focus: '[data-svc="web"],#tcpgo' },
      { t: 'Pulsa el <b>SYN</b>. Solo lleva encendida la flag SYN, su número de secuencia (0) y, en opciones, el <b>MSS</b>: el tamaño máximo de segmento que acepta.', ok: () => gev.has('pick-syn'), where: 'lab', focus: '[data-kind="syn"]' },
      { t: 'Pulsa el <b>SYN-ACK</b>. El servidor pone su propio número inicial y <b>ack 1</b>: «recibí tu SYN, espero tu byte 1».', ok: () => gev.has('pick-synack'), where: 'lab', focus: '[data-kind="synack"]' },
      { t: 'Pulsa el <b>ACK</b> del cliente. Mira los estados a cada lado del dibujo: los dos en <b>ESTABLISHED</b>.', ok: () => gev.has('pick-ack3'), where: 'lab', focus: '[data-kind="ack"]' },
      { t: 'En <b>Perder en lo próximo</b> elige <b>la respuesta</b> y conecta otra vez. El SYN-ACK no llega: ¿qué hace el cliente al segundo?', ok: () => gev.has('lost-synack'), where: 'lab', focus: '#tcplose,#tcpgo' },
    ],
    quiz: [
      { q: '¿Qué flags lleva el segundo segmento del saludo?', opts: ['Solo ACK', 'SYN y ACK', 'FIN y ACK'], a: 1, why: 'El servidor hace dos cosas a la vez: confirma el SYN del cliente (ACK) y manda el suyo (SYN) con su número inicial.' },
      { q: 'Termina el saludo. ¿En qué estado están los dos lados?', opts: ['LISTEN', 'ESTABLISHED', 'TIME-WAIT'], a: 1, why: 'ESTABLISHED: la conexión está abierta y los dos pueden mandar datos. LISTEN es el servidor esperando; TIME-WAIT llega al cerrar.' },
    ],
    outro: 'Ya hay conexión. Ahora, los datos: cada byte va numerado.',
  },
  {
    id: 'n3', title: 'Secuencia y ACK: nada se pierde', th: 'seq', view: 'lab', setup: school,
    intro: `<p>TCP numera cada byte que manda. El <b>seq</b> de un segmento dice qué número tiene su primer byte. El <b>ack</b> que contesta el otro dice «lo tengo todo hasta aquí: mándame este». Por eso <b>ack = seq + bytes recibidos</b>.</p><p>Si un segmento se pierde, a quien lo mandó no le llega su ACK. Pasado un tiempo (el <b>RTO</b>; en una red local, 200 ms) lo manda otra vez. Así TCP es <b>fiable</b>: lo que llega al programa llega entero y en orden, aunque por el camino se pierdan cosas.</p>`,
    points: [['seq', 'seq: el primer byte.'], ['save', 'ack: lo siguiente que espero.'], ['clock', 'Sin ACK, se repite.']],
    steps: [
      { t: 'Conecta PC-A a la web y pulsa <b>Pedir la página</b>: la petición, la respuesta y el ACK final.', ok: () => gev.has('send-ok-http'), where: 'lab', focus: '[data-svc="web"],#tcpgo,[data-act="send"]' },
      { t: 'Pulsa la respuesta del servidor (verde, hacia la izquierda). Su <b>ack</b> es el seq del cliente más los bytes que mandó.', ok: () => gev.has('pick-data-s'), where: 'lab', focus: '[data-kind="data-s"]' },
      { t: 'Pulsa <b>Descargar un archivo</b>: cinco trozos. El seq crece de 1448 en 1448 (cuenta bytes), y el cliente confirma uno de cada dos.', ok: () => gev.has('big-ok'), where: 'lab', focus: '[data-act="big"]' },
      { t: 'Elige perder <b>lo primero que manda el cliente</b> y pide la página otra vez. A los 200 ms sale el mismo segmento, con el mismo seq.', ok: () => gev.has('retx-data-c'), where: 'lab', focus: '#tcplose,[data-act="send"]' },
      { t: 'Ahora elige perder <b>la respuesta</b> y descarga el archivo. Se pierde un trozo en medio: el cliente repite su ACK y el servidor reenvía solo ese.', ok: () => gev.has('fast-retx'), where: 'lab', focus: '#tcplose,[data-act="big"]' },
    ],
    quiz: [
      { q: 'Un segmento lleva seq 1 y 78 bytes de datos. ¿Qué ack contesta el otro lado?', opts: ['78', '79', '1'], a: 1, why: 'Ha recibido los bytes del 1 al 78; el siguiente que espera es el 79. ack = seq + len = 1 + 78.' },
      { q: 'Se pierde un segmento TCP. ¿Quién lo vuelve a mandar?', opts: ['El navegador, al ver que falta algo', 'TCP solo, sin que el programa se entere', 'Nadie: se pierde'], a: 1, why: 'La retransmisión es cosa de TCP. El programa solo nota que tarda un poco más.' },
    ],
    outro: 'Abrir, mandar… y cerrar. Cerrar también tiene su ceremonia.',
  },
  {
    id: 'n4', title: 'Cerrar: FIN, TIME-WAIT y RST', th: 'fin', view: 'lab', setup: school,
    intro: `<p>Para cerrar con orden, cada lado avisa de que ha terminado con un <b>FIN</b> y el otro lo confirma: cuatro segmentos (FIN, ACK, FIN, ACK). El que cerró primero se queda un rato en <b>TIME-WAIT</b> (en Linux, 60 s): si su último ACK se pierde, el otro repetirá su FIN y todavía sabrá contestar.</p><p>Y hay una salida brusca: el <b>RST</b> (reset). Un solo segmento, sin despedida. Al otro le llega «Connection reset by peer».</p>`,
    points: [['fin', 'FIN, ACK, FIN, ACK.'], ['clock', 'TIME-WAIT: el que cierra.'], ['broken', 'RST: corte en seco.']],
    steps: [
      { t: 'Conecta PC-A a la web y pulsa <b>Cerrar (FIN)</b>. Mira los estados: PC-A acaba en TIME-WAIT; el servidor, en CLOSED.', ok: () => gev.has('close-c'), where: 'lab', focus: '[data-svc="web"],#tcpgo,[data-act="fin"]' },
      { t: 'Compruébalo en el <b>Terminal</b> de PC-A: <code>ss -tan</code>. La conexión sigue ahí, en TIME-WAIT.', ok: () => gev.has('ss-tw-pc-a'), where: 'term' },
      { t: 'Vuelve a <b>Conexión</b> y mueve el reloj <b>+1 min</b>. El TIME-WAIT se acaba.', ok: () => gev.has('tw-exp'), where: 'lab', focus: '[data-time="1m"]' },
      { t: 'Conecta por <b>SSH</b> y pulsa <b>Cortar (RST)</b>: un solo segmento y los dos en CLOSED.', ok: () => gev.has('rst-c'), where: 'lab', focus: '[data-svc="ssh"],#tcpgo,[data-act="rst"]' },
      { t: 'Conecta a la web otra vez y pulsa <b>Cierra el servidor</b>. Ahora el TIME-WAIT es suyo: míralo en <b>Servidor › Conexiones</b>.', ok: () => gev.has('close-s') && after('close-s', 'srv-tab-socks'), where: 'srv', focus: '[data-act="fin-s"],[data-srv-nav="socks"]' },
    ],
    quiz: [
      { q: '¿Quién se queda en TIME-WAIT?', opts: ['El que cierra primero', 'Siempre el servidor', 'Los dos'], a: 0, why: 'El que manda el primer FIN acaba mandando el último ACK, y es quien espera por si ese ACK se pierde.' },
      { q: 'Un programa recibe «Connection reset by peer». ¿Qué le llegó?', opts: ['Un FIN', 'Un RST', 'Un SYN'], a: 1, why: 'El RST corta la conexión en seco. Un FIN es un cierre ordenado: el programa lee «fin de los datos», no un error.' },
    ],
    outro: 'Todo esto es TCP. UDP es otra cosa: ni saludo ni despedida.',
  },
  {
    id: 'n5', title: 'UDP: sin saludo', th: 'udp', view: 'lab', setup: school,
    intro: `<p><b>UDP</b> no abre conexión: manda el datagrama y ya está. Su cabecera ocupa <b>8 bytes</b> (la de TCP, 20 como mínimo): puerto origen, puerto destino, longitud y checksum. Ni número de secuencia ni ACK: si algo se pierde, UDP no lo sabe.</p><p>Lo usa lo que es corto (una pregunta al DNS, la hora por NTP, el DHCP) y lo que va en tiempo real (llamadas, vídeo, juegos): ahí un paquete que llega tarde ya no sirve, mejor el siguiente. Si hace falta repetir, lo hace el <b>programa</b>.</p>`,
    points: [['udp', 'Sin conexión: un datagrama.'], ['dns', 'DNS, NTP, DHCP, voz.'], ['warn', 'Sin ACK: repite el programa.']],
    steps: [
      { t: 'Pulsa <b>DNS 53/udp</b> y <b>Enviar</b>: una pregunta, una respuesta. Nada de SYN.', ok: () => gev.has('udp-ok-pc-a-53'), where: 'lab', focus: '[data-svc="dns"],#tcpgo' },
      { t: 'Pulsa el datagrama de la pregunta: solo puertos, longitud y checksum.', ok: () => gev.has('pick-udp'), where: 'lab', focus: '[data-kind="udp"]' },
      { t: 'Prueba la <b>Hora 123/udp</b>: lo mismo, con NTP.', ok: () => gev.has('udp-ok-pc-a-123'), where: 'lab', focus: '[data-svc="ntp"],#tcpgo' },
      { t: 'Elige perder <b>lo primero que manda el cliente</b> y pregunta al DNS otra vez. Nadie lo reenvía… hasta que <b>dig</b>, a los 5 s, vuelve a preguntar.', ok: () => gev.has('udp-retry'), where: 'lab', focus: '#tcplose,[data-svc="dns"],#tcpgo' },
      { t: 'Escribe el puerto <code>9999</code> (en UDP) y <b>Enviar</b>. Nadie escucha: UDP no tiene RST, así que el servidor contesta con un <b>ICMP</b>.', ok: () => gev.has('udp-icmp-9999'), where: 'lab', focus: '#tcpport,#tcpgo' },
    ],
    quiz: [
      { q: '¿Cuánto ocupa la cabecera de UDP?', opts: ['8 bytes', '20 bytes', '64 bytes'], a: 0, why: 'Cuatro campos de 2 bytes: puerto origen, puerto destino, longitud y checksum. La de TCP tiene al menos 20.' },
      { q: 'Se pierde una pregunta DNS que iba por UDP. ¿Quién la repite?', opts: ['UDP, solo', 'El programa que preguntaba (dig, el resolutor)', 'El router'], a: 1, why: 'UDP no confirma nada. El programa espera un rato y, si no hay respuesta, pregunta otra vez.' },
    ],
    outro: 'Has visto llegar SYN a puertos donde nadie escucha. ¿Cómo se sabe quién escucha?',
  },
  {
    id: 'n6', title: '¿Quién escucha? ss y 127.0.0.1', th: 'listen', view: 'term',
    setup: () => lab({}, { term: 'srv' }),
    intro: `<p>Un servicio <b>escucha</b> cuando ha pedido al sistema un puerto y espera a que llegue alguien. <code>ss -tln</code> lo enseña: <code>t</code> TCP, <code>l</code> los que escuchan, <code>n</code> en números (sin traducir 22 a «ssh»).</p><p>Fíjate en la dirección: <code>0.0.0.0:80</code> es «en todas las IP de este equipo»; <code>127.0.0.1:3306</code> es «solo para mí». Desde la red, ese puerto está <b>cerrado</b> aunque el programa esté en marcha. MariaDB viene así de fábrica, y es a propósito.</p>`,
    points: [['listen', 'LISTEN: alguien espera.'], ['port', '0.0.0.0: todas las IP.'], ['warn', '127.0.0.1: solo él.']],
    steps: [
      { t: 'En el terminal del Servidor: <code>ss -tln</code>. ¿Qué puertos TCP escuchan? ¿En qué dirección?', ok: () => gev.has('ss-l-srv'), where: 'term', focus: '.sug button' },
      { t: 'Ahora con el programa: <code>sudo ss -tlnp</code>. Sin sudo no se ven los procesos de otros usuarios.', ok: () => gev.has('ss-p-srv'), where: 'term' },
      { t: 'Cambia arriba al terminal de <b>PC-A</b> y prueba <code>nc -zv 192.168.10.20 3306</code>. Rechazada: MariaDB está, pero solo para el servidor.', ok: () => gev.has('nc-pc-a-refused-3306'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En <b>Servidor › Servicios</b>, pon la base de datos a escuchar en <b>0.0.0.0</b> y pulsa <b>Guardar y reiniciar</b>.', ok: () => gev.has('bind-mariadb-0.0.0.0'), where: 'srv', focus: '[data-svc-card="mariadb"]' },
      { t: 'Vuelve al terminal de PC-A y repite el <code>nc -zv 192.168.10.20 3306</code>. Ahora sí.', ok: () => after('bind-mariadb-0.0.0.0', 'nc-pc-a-open-3306'), where: 'term' },
    ],
    quiz: [
      { q: 'Un servicio escucha en <code>127.0.0.1:5432</code>. ¿Quién puede conectarse?', opts: ['Cualquiera de la red', 'Solo los programas del propio equipo', 'Nadie'], a: 1, why: '127.0.0.1 es la dirección de bucle (loopback): solo existe dentro del equipo. Para la red, ese puerto está cerrado.' },
      { q: '¿Qué quiere decir la <code>l</code> de <code>ss -tln</code>?', opts: ['Lento', 'Solo los que escuchan (listening)', 'Linux'], a: 1, why: 't: TCP; l: los sockets que escuchan; n: números. Con -a salen también las conexiones; con -p, el programa.' },
    ],
    outro: 'Cerrado es una cosa. Filtrado por un cortafuegos, otra.',
  },
  {
    id: 'n7', title: 'Abierto, cerrado o filtrado', th: 'fw', view: 'srv', setup: school,
    intro: `<p>Llamas a un puerto y puede pasar:</p><ul><li><b>Abierto</b>: alguien escucha y contesta SYN-ACK.</li><li><b>Cerrado</b>: no escucha nadie; el sistema contesta <b>RST</b> al momento («conexión rechazada»).</li><li><b>Filtrado</b>: un cortafuegos tira el SYN sin decir nada; el cliente reintenta y acaba en «tiempo agotado».</li></ul><p>En un cortafuegos tú eliges: <b>rechazar</b> (contesta RST) o <b>descartar</b> (silencio). El servidor de la escuela trae <code>ufw</code>, apagado.</p>`,
    points: [['fw', 'Reglas por puerto.'], ['broken', 'Rechazar: RST al momento.'], ['clock', 'Descartar: tiempo agotado.']],
    steps: [
      { t: 'En <b>Cortafuegos</b>, añade <b>permitir 22/tcp</b> y <b>permitir 80/tcp</b>. Después actívalo: lo que no casa con ninguna regla se descarta.', ok: () => gev.has('fw-add-allow-tcp-22') && gev.has('fw-add-allow-tcp-80') && fw().on, where: 'srv', focus: '[data-srv-nav="fw"],[data-fw-form],[data-fw]' },
      { t: 'En <b>Conexión</b>, conecta PC-A al <b>443</b>. nginx escucha ahí, pero el SYN no llega: reintentos y tiempo agotado.', ok: () => gev.has('conn-timeout-pc-a-443'), where: 'lab', focus: '#tcpport,#tcpgo' },
      { t: 'Prueba el <b>8080</b>, donde no escucha nadie. Sin cortafuegos sería un RST; ahora, silencio igual. Desde fuera no se distinguen.', ok: () => gev.has('conn-timeout-pc-a-8080'), where: 'lab', focus: '#tcpport,#tcpgo' },
      { t: 'Vuelve a <b>Cortafuegos</b>, añade <b>rechazar 443/tcp</b> y conecta otra vez al 443: RST al momento.', ok: () => after('fw-add-reject-tcp-443', 'conn-refused-pc-a-443'), where: 'srv', focus: '[data-fw-form]' },
      { t: 'En el <b>Terminal</b> de PC-A: <code>nmap 192.168.10.20</code>. Puerto a puerto: open, closed y filtered.', ok: () => gev.has('nmap-pc-a'), where: 'term' },
    ],
    quiz: [
      { q: '<code>nc</code> contesta «Connection refused» al momento. ¿Qué pasa?', opts: ['Un cortafuegos lo descarta', 'El equipo está y contesta RST: no escucha nadie, o lo rechaza un cortafuegos', 'El equipo está apagado'], a: 1, why: 'Para que vuelva un RST alguien tiene que contestar. Si el equipo estuviera apagado, o un cortafuegos descartara, no volvería nada.' },
      { q: 'Un puerto da «timed out». Lo más probable:', opts: ['Un cortafuegos lo descarta', 'Nadie escucha en ese puerto', 'El servicio escucha en 127.0.0.1'], a: 0, why: 'Que no escuche nadie (o solo en 127.0.0.1) da RST al momento. El silencio es de un cortafuegos que descarta, o de un equipo que no está.' },
    ],
    outro: 'Un servidor atiende a muchos a la vez en el mismo puerto. ¿Cómo no se lía?',
  },
  {
    id: 'n8', title: 'Muchas conexiones, un solo puerto', th: 'socket', view: 'lab', setup: school,
    intro: `<p>Una conexión TCP se reconoce por cuatro datos: <b>IP y puerto del cliente, IP y puerto del servidor</b> (más el protocolo). Por eso el servidor web atiende a cientos de clientes en el mismo 80: cada conexión se distingue por el otro lado.</p><p>Y por eso dos pestañas del mismo navegador al mismo servidor salen de <b>puertos efímeros</b> distintos. Linux los saca del 32768 al 60999; Windows, del 49152 al 65535.</p>`,
    points: [['socket', 'Cuatro datos por conexión.'], ['port', 'El mismo 80 para todos.'], ['build', 'Efímeros: Linux y Windows.']],
    steps: [
      { t: 'Conecta PC-A a la web.', ok: () => gev.has('conn-ok-pc-a-80'), where: 'lab', focus: '[data-svc="web"],#tcpgo' },
      { t: 'Conecta PC-A a la web <b>otra vez</b>, como una segunda pestaña: el mismo destino y otro puerto de origen.', ok: () => gev.has('conn2-pc-a-80'), where: 'lab', focus: '#tcpgo' },
      { t: 'Elige <b>PC-B</b> como cliente y conéctalo a la web. Mira su puerto de origen: Windows usa otro rango.', ok: () => gev.has('conn-ok-pc-b-80'), where: 'lab', focus: '#tcpcli,#tcpgo' },
      { t: 'Abre <b>Servidor › Conexiones</b>: tres ESTAB en el :80, una por cliente y puerto.', ok: () => gev.has('estab-80-3') && after('estab-80-3', 'srv-tab-socks'), where: 'srv', focus: '[data-srv-nav="socks"]' },
      { t: 'En el <b>Terminal</b>, elige PC-B y escribe <code>netstat -ano</code>: su conexión, con el PID del navegador.', ok: () => gev.has('win-netstat-o'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'Dos pestañas abren la intranet a la vez. ¿Qué cambia entre sus dos conexiones?', opts: ['La IP del servidor', 'El puerto de origen del cliente', 'El puerto 80'], a: 1, why: 'La IP del cliente, la del servidor y el 80 son los mismos. Lo único que cambia es el puerto efímero de cada una.' },
      { q: '¿De qué rango saca Windows sus puertos efímeros?', opts: ['Del 1 al 1023', 'Del 49152 al 65535', 'Del 32768 al 60999'], a: 1, why: 'Windows usa el rango que recomienda la IANA (49152–65535). Linux, de serie, 32768–60999: está en /proc/sys/net/ipv4/ip_local_port_range.' },
    ],
    outro: 'Último paso: encontrar el fallo cuando algo no conecta.',
  },
  {
    id: 'n9', title: '¿Llega, escucha, deja pasar?', th: 'build', view: 'term',
    setup: () => lab({ add: ['notas'], svc: { notas: { on: true } }, ...strict([allow(53, 'any'), allow(123, 'udp')]) }, { term: 'pc-b' }),
    intro: `<p>Cuando algo «no conecta», se mira en orden:</p><ol><li>¿Llego al equipo? <code>ping</code>.</li><li>¿Qué contesta el puerto? <code>curl -v</code> o <code>nc -zv</code>: abierto, rechazado o tiempo agotado.</li><li>En el servidor, ¿el programa escucha, y dónde? <code>ss -tlnp</code>.</li><li>¿Lo deja pasar el cortafuegos? <code>ufw status</code>.</li></ol><p>Hoy la app de notas de clase (puerto 8080) no abre desde PC-B.</p>`,
    points: [['route', '1. ¿Llego?'], ['listen', '2 y 3. ¿Escucha?'], ['fw', '4. ¿Pasa?']],
    steps: [
      { t: 'En PC-B: <code>ping 192.168.10.20</code>. Contesta: la red va bien.', ok: () => gev.has('win-ping-ok'), where: 'term', focus: '.sug button' },
      { t: '<code>curl -v http://192.168.10.20:8080</code>. Ni rechazo ni respuesta: tiempo agotado.', ok: () => gev.has('curl-pc-b-fail-8080'), where: 'term' },
      { t: 'Cambia arriba al terminal del <b>Servidor</b>: <code>sudo ss -tlnp</code>. La app (<code>node</code>) escucha en <code>0.0.0.0:8080</code>: el programa está bien.', ok: () => gev.has('ss-p-srv'), where: 'term', focus: '[data-term-pick]' },
      { t: '<code>sudo ufw status numbered</code>: no hay regla para el 8080, y lo demás se descarta.', ok: () => gev.has('ufw-status'), where: 'term' },
      { t: 'Ábrelo: <code>sudo ufw allow 8080/tcp</code>.', ok: () => gev.has('fw-add-allow-tcp-8080') || gev.has('fw-add-allow-any-8080'), where: 'term' },
      { t: 'Vuelve a PC-B y repite el <code>curl</code>.', ok: () => (after('fw-add-allow-tcp-8080', 'curl-pc-b-ok-8080') || after('fw-add-allow-any-8080', 'curl-pc-b-ok-8080')), where: 'term' },
    ],
    quiz: [
      { q: 'ping contesta, pero el puerto da tiempo agotado. ¿Dónde miras?', opts: ['El cable', 'El cortafuegos del servidor (y si el servicio escucha)', 'El DNS'], a: 1, why: 'Si ping va, la red llega. El silencio en un puerto concreto suele ser un cortafuegos que descarta.' },
      { q: '<code>sudo ss -tlnp</code> no enseña nada en el 8080. ¿Qué pasa?', opts: ['El cortafuegos lo bloquea', 'El programa no está en marcha, o escucha en otro puerto', 'Hay que reiniciar el cliente'], a: 1, why: 'ss mira dentro del servidor: el cortafuegos no cambia lo que sale. Si no está en la lista, nadie escucha ahí.' },
    ],
    outro: 'Ya sabes abrir, mirar y cerrar puertos. A por los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'nc1', lvl: 'BÁSICO', title: 'La web no abre', th: 'broken', view: 'lab',
    setup: () => lab({ svc: { nginx: { on: false } } }),
    brief: `<p>Lunes, 08:00. La intranet no abre ni en PC-A ni en PC-B: «¡el viernes funcionaba!». El servidor está encendido y contesta al ping.</p><p>Arréglalo y compruébalo desde los <b>dos</b> equipos.</p>`,
    hints: ['Conecta PC-A al 80. Si vuelve un RST al momento, es que no escucha nadie.', 'Servidor › Servicios: ¿está en marcha el servidor web?', 'También vale sudo systemctl start nginx en el terminal del Servidor.'],
    checks: [
      ['nginx está en marcha', () => !!S('nginx')?.on],
      ['Escucha en el 80 para toda la red', () => !!S('nginx')?.ls.some((l) => l.port === 80 && l.addr === '0.0.0.0')],
      ['PC-A abre la web', () => gev.has('conn-ok-pc-a-80')],
      ['PC-B también', () => gev.has('conn-ok-pc-b-80')],
    ],
  },
  {
    id: 'nc2', lvl: 'BÁSICO', title: '¿En qué puerto anda?', th: 'listen', view: 'term',
    setup: () => lab({ add: ['notas'], svc: { notas: { on: true, port: 8088 } } }),
    brief: `<p>El profe de programación ha puesto en los carteles que la app de notas está en <code>http://192.168.10.20:8080</code>. Pero no abre. La app está en marcha… en algún puerto.</p><p>Encuéntralo y haz que escuche en el <b>8080</b>, el de los carteles. Compruébalo desde <b>PC-B</b>.</p>`,
    hints: ['Desde PC-A: curl http://192.168.10.20:8080. ¿Rechazada? Nadie escucha ahí.', 'En el terminal del Servidor, sudo ss -tlnp: ¿dónde escucha node?', 'Cámbialo en Servidor › Servicios (App de notas) y guarda.'],
    checks: [
      ['La app de notas escucha en el 8080', () => listensOn('notas', 8080)],
      ['Ya no ocupa el 8088', () => !listensOn('notas', 8088)],
      ['PC-B abre la app en el 8080', () => gev.has('conn-ok-pc-b-8080')],
    ],
  },
  {
    id: 'nc3', lvl: 'INTERMEDIO', title: 'La base de datos, solo para PC-A', th: 'fw', view: 'srv',
    setup: () => lab(strict()),
    brief: `<p>PC-A ejecuta la aplicación que guarda las notas y tiene que entrar en MariaDB (3306) por la red. <b>PC-B no</b>: ni siquiera debe saber si ese puerto existe.</p><p>Ahora mismo no entra nadie. El cortafuegos del servidor está activo y descarta lo que no está permitido.</p>`,
    hints: ['Son dos cosas: dónde escucha MariaDB y qué deja pasar el cortafuegos.', 'Servicios › Base de datos: tiene que escuchar en 0.0.0.0.', 'Una regla «permitir 3306/tcp desde 192.168.10.101». A PC-B ya lo descarta la política por defecto.'],
    checks: [
      ['MariaDB escucha en la red (0.0.0.0)', () => !!S('mariadb')?.on && S('mariadb')!.ls[0].addr === '0.0.0.0'],
      ['PC-A se conecta al 3306', () => gev.has('conn-ok-pc-a-3306')],
      ['A PC-B el cortafuegos se lo descarta (sin pistas)', () => fw().on && fwEval(G.S.sc.hosts.find((h) => h.id === 'srv')!, 'tcp', 3306, PCB_IP).act === 'drop'],
      ['Probado desde PC-B: tiempo agotado', () => after('bind-mariadb-0.0.0.0', 'conn-timeout-pc-b-3306')],
    ],
  },
  {
    id: 'nc4', lvl: 'INTERMEDIO', title: 'Rechazado y agotado', th: 'warn', view: 'lab',
    setup: () =>
      lab({
        svc: { nginx: { ls: [{ proto: 'tcp', port: 80, addr: '0.0.0.0' }, { proto: 'tcp', port: 443, addr: '127.0.0.1' }] } },
        fw: { on: true, def: 'allow' },
        rules: [{ act: 'drop', proto: 'tcp', port: 22 }],
      }),
    brief: `<p>Dos quejas el mismo día:</p><ul><li>«SSH se queda pensando y al final da <i>timed out</i>».</li><li>«La intranet por <b>https</b> dice <i>conexión rechazada</i> al momento».</li></ul><p>Son dos errores distintos y cada mensaje es una pista. Arregla los dos sin apagar el cortafuegos: que PC-A entre por SSH y por HTTPS.</p>`,
    hints: ['Rechazada al momento: vuelve un RST. O no escucha nadie, o escucha solo en otra dirección.', 'Tiempo agotado: algo lo tira por el camino sin contestar.', 'Mira Servicios › Servidor web y las reglas del Cortafuegos.'],
    checks: [
      ['PC-A entra por SSH (22)', () => gev.has('conn-ok-pc-a-22')],
      ['PC-A entra por HTTPS (443)', () => gev.has('conn-ok-pc-a-443')],
      ['El cortafuegos sigue activo', () => fw().on],
    ],
  },
  {
    id: 'nc5', lvl: 'INTERMEDIO', title: 'Ni hora ni nombres', th: 'udp', view: 'term',
    setup: () => lab(strict([allow(53, 'tcp')])),
    brief: `<p>Desde que activaron el cortafuegos del servidor, PC-A no resuelve nombres y su reloj se va desajustando. Curiosamente, <code>dig +tcp @192.168.10.20 escuela.lab</code> sí funciona.</p><p>Haz que vuelvan el DNS normal (por UDP) y la hora (NTP) sin abrir nada de más.</p>`,
    hints: ['dig @192.168.10.20 escuela.lab: tiempo agotado. Con +tcp, bien. ¿Qué cambia entre los dos?', 'En el Servidor: sudo ufw status numbered. La regla del 53 es solo /tcp.', 'Hacen falta el 53/udp y el 123/udp. Compruébalo con dig y con ntpdate -q 192.168.10.20.'],
    checks: [
      ['El DNS contesta a PC-A por UDP', () => gev.has('udp-ok-pc-a-53')],
      ['La hora (NTP) contesta a PC-A', () => gev.has('udp-ok-pc-a-123')],
      ['El cortafuegos sigue activo y descartando lo demás', () => fw().on && fw().def === 'drop'],
      ['No se abrió de más (la base de datos sigue fuera)', () => probe(G.S.sc, 'pc-b', SRV_IP, 3306, 'tcp') !== 'open' && !fw().rules.some((r) => r.act === 'allow' && r.port === 3306)],
    ],
  },
  {
    id: 'nc6', lvl: 'AVANZADO', title: 'Cierra lo que sobra', th: 'scan', view: 'term',
    setup: () => lab({ add: ['telnet', 'redis'], svc: { mariadb: { addr: '0.0.0.0' } } }),
    brief: `<p>Una auditoría dice que el servidor «enseña demasiado». Desde la red solo deben verse por TCP los puertos que la escuela usa: <b>22</b> (SSH), <b>53</b> (DNS), <b>80</b> y <b>443</b> (la web).</p><ul><li>Telnet manda las contraseñas en claro: no basta con taparlo, hay que <b>pararlo</b>.</li><li>La base de datos y Redis solo los usa el propio servidor.</li></ul><p>Cuando acabes, compruébalo con <code>nmap</code> desde PC-A, y que la web siga abriendo.</p>`,
    hints: ['Desde PC-A: nmap 192.168.10.20. ¿Qué sobra?', 'Telnet se para en Servicios (o sudo systemctl stop inetd).', 'MariaDB y Redis pueden escuchar solo en 127.0.0.1. O usa el cortafuegos: permitir lo justo y descartar lo demás.'],
    checks: [
      ['Telnet parado', () => !S('telnet')?.on],
      ['Redis y MariaDB no se ven desde la red', () => !exposed(G.S.sc, 'pc-b', 'srv').some((p) => p === 3306 || p === 6379)],
      ['Desde la red solo quedan 22, 53, 80 y 443', () => exposed(G.S.sc, 'pc-b', 'srv').join(',') === '22,53,80,443'],
      ['La web sigue abierta', () => probe(G.S.sc, 'pc-b', SRV_IP, 80, 'tcp') === 'open' && probe(G.S.sc, 'pc-a', SRV_IP, 443, 'tcp') === 'open'],
      ['Comprobado con nmap desde PC-A', () => gev.has('nmap-clean-pc-a')],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'escuela', title: 'La escuela', th: 'shake', view: 'lab', desc: 'Dos PC y un servidor con web, SSH, base de datos, DNS y hora. Conecta, manda datos, pierde segmentos a propósito y cierra.', make: school },
  { id: 'servidor', title: 'El servidor por dentro', th: 'server', view: 'srv', desc: 'Sus servicios con el puerto y la dirección en que escuchan, sus conexiones como en ss, el cortafuegos (ufw) y el registro.', make: school },
  { id: 'terminal', title: 'Terminal de Linux', th: 'build', view: 'term', desc: 'ss, nc, curl, telnet, nmap y dig en PC-A. Arriba puedes cambiar al Servidor (systemctl, ufw) o a PC-B.', make: school },
  { id: 'windows', title: 'Terminal de Windows', th: 'port', view: 'term', desc: 'netstat -ano y curl en PC-B, con sus puertos efímeros de Windows.', make: () => lab({}, { term: 'pc-b' }) },
  { id: 'estricto', title: 'Cortafuegos estricto', th: 'fw', view: 'lab', desc: 'El servidor con ufw activo: solo pasan el 22, el 80 y el 443. Prueba otros puertos y mira la diferencia entre rechazar y descartar.', make: () => lab(strict()) },
];
