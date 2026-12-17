// Módulo 8 · DHCP: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, lab, node, scopeOf, SRV_IP, type DhS } from '../../labs/dhcp/store.svelte';
import { inRange, excluded, poolSize } from '../../engine/dhcp';

const H = (id: string) => node(id);
const inAula = (id: string) => !!H(id)?.ip?.startsWith('192.168.10.') && !H(id)?.apipa;
const inLab = (id: string) => !!H(id)?.ip?.startsWith('192.168.20.');
const fromSrv = (id: string) => H(id)?.lease?.server === SRV_IP;
const school = (): DhS => lab({ bound: ['pc-b', 'lap', 'pc-l2'] });

export const LESSONS: Lesson[] = [
  {
    id: 'd1', title: 'Sin DHCP no hay IP', th: 'warn', view: 'lab',
    setup: () => lab({ srv: { on: false } }),
    intro: `<p>Para hablar en la red, cada equipo necesita cuatro datos: <b>IP</b>, <b>máscara</b>, <b>gateway</b> y <b>DNS</b>. Ponerlos a mano en 30 ordenadores es lento, y un solo número mal escrito rompe un equipo.</p><p>Por eso existe el <b>DHCP</b>: un servidor que reparte esos datos solo, a cada equipo que se enciende. Ahora mismo el servicio DHCP de la escuela está <b>parado</b>. Mira qué pasa.</p>`,
    points: [['warn', 'Sin servidor: sin IP.'], ['dhcp', 'El DHCP da IP, máscara, gateway y DNS.'], ['server', 'Un servicio en un servidor.']],
    steps: [
      { t: 'Elige <b>PC-A</b> (Linux) y pulsa <b>Pedir IP</b>. Nadie contesta.', ok: () => gev.has('ask-pc-a-none'), where: 'lab', focus: '#dhcli,#dhask' },
      { t: 'Ahora <b>PC-B</b>, que es Windows. Fíjate en la IP que se pone cuando nadie le contesta.', ok: () => gev.has('ask-pc-b-apipa'), where: 'lab', focus: '#dhcli,#dhask' },
      { t: 'Pulsa el <b>Servidor</b> en el mapa y, en su ficha, pon en marcha el servicio <b>isc-dhcp-server</b>.', ok: () => gev.has('service-srv-on'), where: 'lab', focus: '[data-node="srv"]' },
      { t: 'Pide IP otra vez para <b>PC-A</b>. Ahora sí.', ok: () => gev.has('ask-pc-a-bound'), where: 'lab', focus: '#dhcli,#dhask' },
    ],
    quiz: [
      { q: 'PC-B (Windows) no recibe respuesta del DHCP y se pone <code>169.254.31.9</code>. ¿Qué significa?', opts: ['Que el DHCP le dio esa IP', 'Que nadie le dio IP y se puso una de emergencia (APIPA)', 'Que está en otra red'], a: 1, why: 'Las 169.254.x.x son APIPA: Windows se las pone solo cuando el DHCP no contesta. Con ella no tiene gateway ni sale de su cable.' },
      { q: '¿Qué datos reparte el DHCP?', opts: ['Solo la IP', 'IP, máscara, gateway, DNS y cuánto le dura', 'La MAC del equipo'], a: 1, why: 'Además de la IP manda la máscara, el gateway (opción 3), los DNS (opción 6) y la duración de la concesión. La MAC es de la tarjeta: no se reparte.' },
    ],
    outro: 'Ya has visto que funciona. Ahora, despacio: qué cuatro mensajes se cruzan para conseguir la IP.',
  },
  {
    id: 'd2', title: 'DORA, mensaje a mensaje', th: 'dhcp', view: 'lab', setup: () => lab(),
    intro: `<p>Conseguir IP por DHCP lleva cuatro mensajes, que se recuerdan por sus iniciales: <b>DORA</b>.</p><ol><li><b>D</b>iscover: el cliente grita a toda la red «¿hay algún servidor DHCP?».</li><li><b>O</b>ffer: el servidor ofrece una IP con todos sus datos.</li><li><b>R</b>equest: el cliente dice «me quedo con esa».</li><li><b>A</b>ck: el servidor lo confirma.</li></ol><p>Lo curioso: el cliente <b>aún no tiene IP</b>. ¿Desde qué dirección manda el Discover, y a cuál?</p>`,
    points: [['dhcp', 'Discover, Offer, Request, Ack.'], ['bcast', 'El cliente habla en broadcast.'], ['mac', 'Le reconocen por su MAC.']],
    steps: [
      { t: 'Pide IP para <b>PC-A</b> y mira los cuatro sobres y la tira de abajo.', ok: () => gev.has('ask-pc-a-bound') && gev.has('anim-ask'), where: 'lab', focus: '#dhcli,#dhask' },
      { t: 'En la lista de la consola, pulsa el <b>DISCOVER</b>. IP de origen <code>0.0.0.0</code> (no tiene) y destino <code>255.255.255.255</code> (todos). Puertos: del 68 al 67.', ok: () => gev.has('msg-DISCOVER'), where: 'lab', focus: '[data-msgi="1"]' },
      { t: 'Pulsa el <b>OFFER</b>. La IP que le ofrecen va en <b>yiaddr</b> («your IP address»), y abajo van las opciones: máscara, router, DNS…', ok: () => gev.has('msg-OFFER'), where: 'lab', focus: '[data-msgi="2"]' },
      { t: 'Pulsa el <b>REQUEST</b>. Va otra vez en broadcast, y en la opción 54 dice qué servidor eligió.', ok: () => gev.has('msg-REQUEST'), where: 'lab', focus: '[data-msgi="3"]' },
      { t: 'Pulsa el <b>ACK</b>: trae también cuándo renovar (T1) y cuándo hacer rebind (T2).', ok: () => gev.has('msg-ACK'), where: 'lab', focus: '[data-msgi="4"]' },
    ],
    quiz: [
      { q: 'El DISCOVER sale con IP de origen…', opts: ['La IP del cliente', '0.0.0.0, porque aún no tiene', 'La del servidor'], a: 1, why: 'Todavía no tiene IP: usa 0.0.0.0 como origen y 255.255.255.255 como destino. El servidor le reconoce por la MAC que va dentro (chaddr).' },
      { q: '¿Por qué el REQUEST también va en broadcast?', opts: ['Por error', 'Porque aún no tiene IP, y así los demás servidores saben que su oferta no se usa', 'Para que lo oiga el router'], a: 1, why: 'Hasta el ACK no puede usar la IP. Y si había otro servidor que también ofreció, al ver el REQUEST con otro servidor en la opción 54 libera su oferta.' },
      { q: '¿Qué puertos usa el DHCP?', opts: ['TCP 80', 'UDP 67 (servidor) y 68 (cliente)', 'UDP 53'], a: 1, why: 'El servidor escucha en UDP 67 y el cliente en UDP 68. (UDP 53 es el DNS, que verás en el módulo 9.)' },
    ],
    outro: 'Ahora lo mismo desde el terminal de Linux: dhclient enseña cada mensaje.',
  },
  {
    id: 'd3', title: 'Lo que trae el ACK, en Linux', th: 'build', view: 'term', setup: () => lab(),
    intro: `<p>En Linux, el que pide la IP es el cliente DHCP (<code>dhclient</code>, o NetworkManager por debajo). Con <code>-v</code> enseña cada mensaje del DORA.</p><p>Luego, con las órdenes de siempre, puedes ver dónde acabó cada dato: la IP en <code>ip a</code>, el gateway en <code>ip route</code> y el DNS en <code>/etc/resolv.conf</code>.</p>`,
    points: [['build', 'dhclient -v: el DORA en directo.'], ['route', 'proto dhcp: vino del DHCP.'], ['clock', 'El archivo de concesiones.']],
    steps: [
      { t: 'Pide IP: <code>sudo dhclient -v</code>. Busca DHCPDISCOVER, DHCPOFFER, DHCPREQUEST y DHCPACK.', ok: () => gev.has('dhclient') && inAula('pc-a'), where: 'term', focus: '.sug button' },
      { t: 'Mira la IP con <code>ip a</code>: pone <code>dynamic</code> y cuánto le queda (<code>valid_lft</code>).', ok: () => gev.has('ip-a'), where: 'term' },
      { t: 'El gateway: <code>ip route</code>. La ruta default dice <code>proto dhcp</code>.', ok: () => gev.has('ip-route'), where: 'term' },
      { t: 'El DNS: <code>cat /etc/resolv.conf</code>.', ok: () => gev.has('resolv'), where: 'term' },
      { t: 'Y la concesión entera: <code>cat /var/lib/dhcp/dhclient.leases</code>. Mira <code>renew</code>, <code>rebind</code> y <code>expire</code>.', ok: () => gev.has('leases-file'), where: 'term' },
    ],
    quiz: [
      { q: 'En <code>ip route</code> sale <code>default via 192.168.10.1 dev eth0 proto dhcp</code>. ¿Qué dice <code>proto dhcp</code>?', opts: ['Que el router es un servidor DHCP', 'Que esa ruta la puso el cliente DHCP con lo que le dieron', 'Que no hay gateway'], a: 1, why: 'proto dice quién creó la ruta. dhcp: la instaló el cliente DHCP con la opción 3 (router) del ACK.' },
      { q: 'En <code>ip a</code>, <code>valid_lft 14000sec</code> significa…', opts: ['Que la tarjeta va a 14000 bit/s', 'Que a la concesión le quedan unos 14000 segundos', 'Que la IP es fija'], a: 1, why: 'valid_lft es lo que le queda de vida a la dirección. Con IP fija pone forever.' },
    ],
    outro: 'En Windows se hace con otra orden, y es la que más vas a usar en la vida real.',
  },
  {
    id: 'd4', title: 'En Windows: ipconfig', th: 'build', view: 'term', setup: () => lab({ bound: ['pc-b', 'lap', 'pc-l2'] }, { term: 'pc-b' }),
    intro: `<p>En Windows todo pasa por <code>ipconfig</code>:</p><ul><li><code>ipconfig</code>: IP, máscara y puerta de enlace.</li><li><code>ipconfig /all</code>: además la MAC, si el DHCP está habilitado, qué servidor dio la IP y cuándo caduca.</li><li><code>ipconfig /release</code>: devuelve la IP.</li><li><code>ipconfig /renew</code>: la pide otra vez.</li></ul><p><code>/release</code> y <code>/renew</code> son el «apaga y enciende» de la red: lo primero que se prueba cuando un equipo no navega.</p>`,
    points: [['build', 'ipconfig /all: todo.'], ['dhcp', '/release y /renew.'], ['clock', 'Cuándo caduca.']],
    steps: [
      { t: 'En el terminal de PC-B: <code>ipconfig /all</code>. Busca «DHCP habilitado», «Servidor DHCP» y «La concesión expira».', ok: () => gev.has('ipconfig-all'), where: 'term', focus: '.sug button' },
      { t: 'Devuelve la IP: <code>ipconfig /release</code>. Se queda sin dirección.', ok: () => gev.has('ipconfig-release'), where: 'term' },
      { t: 'Pídela otra vez: <code>ipconfig /renew</code>. ¿Te dan la misma?', ok: () => gev.has('ipconfig-renew') && inAula('pc-b'), where: 'term' },
    ],
    quiz: [
      { q: 'Tras <code>ipconfig /release</code> y <code>/renew</code>, PC-B recibe la misma IP que tenía. ¿Por qué?', opts: ['Por casualidad', 'El servidor recuerda la MAC y le da la misma si sigue libre', 'Porque es fija'], a: 1, why: 'El servidor guarda a quién dio cada IP. Si vuelve la misma MAC y la IP sigue libre, se la da otra vez.' },
      { q: '¿Qué orden te dice qué servidor DHCP te dio la IP en Windows?', opts: ['ipconfig', 'ipconfig /all', 'ping'], a: 1, why: 'ipconfig a secas solo enseña IP, máscara y gateway. /all añade el servidor DHCP, la MAC y las fechas de la concesión.' },
    ],
    outro: 'La IP no es para siempre: es un préstamo. Vamos a mover el reloj.',
  },
  {
    id: 'd5', title: 'La IP es un préstamo', th: 'lease', view: 'lab', setup: () => lab({ bound: ['pc-a', 'pc-b'] }),
    intro: `<p>El DHCP no regala la IP: la <b>presta</b> por un tiempo, la <b>concesión</b> (lease). Aquí dura 8 horas. Así, las IP de los equipos que se van vuelven al servidor.</p><ul><li>A la <b>mitad</b> (T1), el cliente pide renovar al servidor que se la dio, con un REQUEST <b>unicast</b>.</li><li>Si no contesta, a los <b>7/8</b> (T2) pregunta a cualquiera, en <b>broadcast</b> (rebind).</li><li>Si llega al final sin respuesta, <b>suelta la IP</b>.</li></ul>`,
    points: [['lease', 'T1 a la mitad, T2 a los 7/8.'], ['clock', 'Renovar no corta nada.'], ['warn', 'Sin renovar, caduca.']],
    steps: [
      { t: 'Arriba está la concesión de PC-A. Pulsa <b>Siguiente aviso</b> en el reloj: llega T1 y PC-A renueva.', ok: () => gev.has('ev-renew-pc-a'), where: 'lab', focus: '[data-time="next"]' },
      { t: 'Pulsa el <b>REQUEST</b> de la lista: ahora va de su IP a la del servidor, sin broadcast.', ok: () => gev.has('msg-REQUEST') && gev.has('ev-renew-pc-a'), where: 'lab', focus: '[data-msgs]' },
      { t: 'Pulsa el <b>Servidor</b> y apágalo (Encendido y con cable).', ok: () => gev.has('on-srv-no'), where: 'lab', focus: '[data-node="srv"]' },
      { t: 'Avanza el reloj (<b>Siguiente aviso</b> o <b>+1 día</b>) hasta que a PC-A se le acabe la concesión.', ok: () => gev.has('ev-expire-pc-a'), where: 'lab', focus: '[data-time-row]' },
    ],
    quiz: [
      { q: 'Concesión de 8 h obtenida a las 08:00. ¿Cuándo intenta renovar por primera vez?', opts: ['A las 16:00', 'A las 12:00 (T1, la mitad)', 'A las 08:01'], a: 1, why: 'T1 es la mitad de la concesión: 4 horas. Si renueva, el reloj vuelve a empezar desde ese momento.' },
      { q: 'El servidor se cae un rato. ¿Pierden la red los equipos al momento?', opts: ['Sí, todos', 'No: siguen con su IP hasta que caduque la concesión', 'Solo los Windows'], a: 1, why: 'La IP ya es suya mientras dure la concesión. El problema llega si el servidor sigue caído cuando les caduca.' },
    ],
    outro: 'Ya sabes cómo vive una concesión. Ahora, el servidor por dentro: qué IP reparte y cuáles no.',
  },
  {
    id: 'd6', title: 'El rango y las exclusiones', th: 'warn', view: 'lab', setup: () => lab({ imp: { ip: '192.168.10.100' } }),
    intro: `<p>El servidor reparte las IP de un <b>rango</b>: aquí de la <code>.100</code> a la <code>.199</code>. Pero no sabe nada de los equipos con IP <b>puesta a mano</b>.</p><p>Alguien le ha puesto a la impresora la <code>192.168.10.100</code>, que está dentro del rango. ¿Qué pasará cuando el servidor se la ofrezca a otro?</p>`,
    points: [['warn', 'IP fija dentro del rango: conflicto.'], ['mac', 'El ARP lo detecta: DECLINE.'], ['save', 'La solución: excluirla.']],
    steps: [
      { t: 'Pide IP para <b>PC-A</b>. Le ofrecen la <code>.100</code>, pregunta por ARP si está libre… y la impresora contesta. PC-A la rechaza con un <b>DECLINE</b>.', ok: () => gev.has('decline'), where: 'lab', focus: '#dhcli,#dhask' },
      { t: 'Abre <b>Servidor DHCP</b>. En «El rango, IP a IP» la <code>.100</code> sale en rojo. Exclúyela: escribe <code>192.168.10.100</code> en Exclusiones y pulsa <b>Excluir</b>.', ok: () => gev.has('excl-aula-192.168.10.100'), where: 'srv', focus: '[data-f="excl"],[data-add-excl]' },
      { t: 'Vuelve al <b>Mapa</b> y pide IP para <b>PC-B</b>: esta vez sin sustos.', ok: () => gev.has('ask-pc-b-bound') && gev.has('excl-aula-192.168.10.100'), where: 'lab', focus: '#dhcli,#dhask' },
    ],
    quiz: [
      { q: '¿Cómo descubre el cliente que la IP ofrecida ya la usa otro?', opts: ['Se lo dice el servidor', 'Pregunta por ARP por esa IP antes de usarla; si alguien contesta, está ocupada', 'No lo descubre nunca'], a: 1, why: 'Antes de usar la IP, el cliente pregunta por ARP. Si contesta alguien, manda DHCPDECLINE y el servidor la marca como ocupada.' },
      { q: 'La forma correcta de tener equipos con IP fija en una red con DHCP es…', opts: ['Ponerles cualquier IP', 'Darles IP fuera del rango, o excluir esas IP en el servidor', 'Apagar el DHCP'], a: 1, why: 'El rango y las IP fijas no deben pisarse. Lo normal es dejar un trozo de la red fuera del rango (aquí, .2 a .99 y .200 a .254) para lo que va a mano.' },
    ],
    outro: '¿Y si quieres que un equipo tenga siempre la misma IP, pero sin ponerla a mano? Para eso están las reservas.',
  },
  {
    id: 'd7', title: 'Reservas: siempre la misma IP', th: 'save', view: 'srv', setup: () => lab({ imp: { mode: 'dhcp', ip: undefined }, bound: ['imp'] }),
    intro: `<p>Ahora la impresora pide su IP por DHCP y le ha tocado la <code>.100</code>. El problema: los ordenadores la tienen configurada por su IP, y si un día le toca otra, nadie puede imprimir.</p><p>Una <b>reserva</b> le dice al servidor: «a esta MAC, dale siempre esta IP». La impresora sigue en DHCP, pero su IP no cambia nunca. Y se gestiona todo desde el servidor.</p>`,
    points: [['save', 'Reserva: MAC → IP.'], ['dhcp', 'El equipo sigue en DHCP.'], ['warn', 'Si cambia, le llega un NAK.']],
    steps: [
      { t: 'En <b>Reservas</b>, elige la <b>Impresora</b> (se rellena su MAC), escribe <code>192.168.10.250</code> y pulsa <b>Reservar</b>.', ok: () => gev.has('res-imp-192.168.10.250'), where: 'srv', focus: '[data-f="rdev"],[data-f="rip"],[data-add-res]' },
      { t: 'En el <b>Mapa</b>, pide IP para la <b>Impresora</b>. Intenta quedarse la <code>.100</code>, el servidor le contesta <b>NAK</b> y empieza de cero… hasta la <code>.250</code>.', ok: () => gev.has('ip-imp-192.168.10.250') && gev.has('nak'), where: 'lab', focus: '#dhcli,#dhask' },
      { t: 'Pide IP otra vez para la Impresora: ahora le basta con REQUEST y ACK, y siempre es la misma.', ok: () => gev.has('ask-imp-renewed') && H('imp')?.ip === '192.168.10.250', where: 'lab', focus: '#dhcli,#dhask' },
    ],
    quiz: [
      { q: '¿En qué se basa una reserva DHCP?', opts: ['En el nombre del equipo', 'En la MAC del equipo', 'En su IP anterior'], a: 1, why: 'El servidor reconoce al cliente por su MAC (chaddr). La reserva asocia esa MAC a una IP.' },
      { q: 'Reserva o IP fija a mano: ¿qué ventaja tiene la reserva?', opts: ['Ninguna', 'Se gestiona desde el servidor, y el equipo recibe también gateway y DNS actualizados', 'Es más rápida'], a: 1, why: 'Si un día cambia el gateway o el DNS, basta con tocar el servidor. Con IP fija habría que ir equipo por equipo.' },
    ],
    outro: 'Todo esto en el aula, donde está el servidor. ¿Y en el laboratorio, que es otra red?',
  },
  {
    id: 'd8', title: 'El relay: DHCP para otra red', th: 'relay', view: 'lab', setup: () => lab({ helper: '' }, { term: 'pc-l1' }),
    intro: `<p>El DISCOVER es un <b>broadcast</b>, y los routers <b>no reenvían broadcast</b>. Así que el servidor del aula no oye a los equipos del laboratorio.</p><p>Poner un servidor DHCP en cada red sería un lío. La solución: el router hace de <b>relay</b> (<code>ip helper-address</code>). Coge el broadcast DHCP y lo manda como <b>unicast</b> al servidor, apuntando en el campo <b>giaddr</b> su IP en esa red. Por giaddr el servidor sabe de qué ámbito darle IP.</p>`,
    points: [['relay', 'El router no pasa broadcast.'], ['route', 'ip helper-address: relay.'], ['mask', 'giaddr elige el ámbito.']],
    steps: [
      { t: 'Elige <b>PC-L1</b> (laboratorio) y pide IP. El DISCOVER se queda en su red.', ok: () => gev.has('ask-pc-l1-none'), where: 'lab', focus: '#dhcli,#dhask' },
      { t: 'Pulsa el <b>Router</b> y, en su ficha, pon como relay de eth1 la IP del servidor: <code>192.168.10.5</code>.', ok: () => gev.has('helper-192.168.10.5'), where: 'lab', focus: '[data-node="router"]' },
      { t: 'Pide IP otra vez para <b>PC-L1</b>. Ahora el router reenvía cada mensaje.', ok: () => gev.has('relay-ok-pc-l1'), where: 'lab', focus: '#dhcli,#dhask' },
      { t: 'En la lista, pulsa el DISCOVER que reenvía el router (el 2): mira la IP de destino y el <b>giaddr</b>.', ok: () => gev.has('msg-giaddr'), where: 'lab', focus: '[data-msgs]' },
    ],
    quiz: [
      { q: '¿Por qué los equipos del laboratorio no reciben IP sin relay?', opts: ['Porque el servidor está apagado', 'Porque el DISCOVER es broadcast y el router no lo pasa a otra red', 'Porque no tienen gateway'], a: 1, why: 'Los broadcast se quedan en su red: el router los corta. El servidor del aula nunca oye el DISCOVER.' },
      { q: '¿Para qué sirve giaddr?', opts: ['Es la IP que recibe el cliente', 'Es la IP del relay en la red del cliente: dice al servidor de qué ámbito dar IP', 'Es el DNS'], a: 1, why: 'El servidor no ve la red del cliente: ve giaddr = 192.168.20.1 y elige el ámbito 192.168.20.0/24.' },
    ],
    outro: 'Último caso, y muy real: alguien enchufa en el aula un router WiFi de su casa.',
  },
  {
    id: 'd9', title: 'Un servidor DHCP pirata', th: 'rogue', view: 'lab', setup: () => lab({ rogue: true }),
    intro: `<p>Alguien ha enchufado en el aula un <b>router WiFi de casa</b>. Trae su propio DHCP encendido, reparte <code>192.168.0.x</code> y, como no tiene nada más que hacer, contesta <b>antes</b> que el servidor de la escuela.</p><p>El cliente se queda con la <b>primera oferta</b> que llega: no tiene forma de saber cuál es la buena. La defensa está en el switch: <b>DHCP snooping</b>.</p>`,
    points: [['rogue', 'Gana la oferta más rápida.'], ['warn', 'IP de otra red: sin servicio.'], ['switch', 'Snooping: puertos de confianza.']],
    steps: [
      { t: 'Pide IP para <b>PC-A</b>. Le llegan dos ofertas… y se queda con la del Router WiFi.', ok: () => gev.has('pc-a-from-wifi'), where: 'lab', focus: '#dhcli,#dhask' },
      { t: 'Pulsa el <b>switch del aula</b> y activa <b>DHCP snooping</b>. Mira qué puertos son de confianza.', ok: () => gev.has('snoop-on'), where: 'lab', focus: '[data-node="sw:aula"]' },
      { t: 'Pide IP otra vez para <b>PC-A</b>. El switch tira las respuestas del pirata y PC-A vuelve a la red buena.', ok: () => gev.has('drop') && gev.has('pc-a-from-srv') && inAula('pc-a'), where: 'lab', focus: '#dhcli,#dhask' },
    ],
    quiz: [
      { q: 'Llegan dos OFFER. ¿Con cuál se queda el cliente?', opts: ['Con la del servidor oficial', 'Con la primera que llega', 'Con la IP más baja'], a: 1, why: 'El DHCP no tiene forma de saber cuál es el servidor «bueno»: el cliente acepta la primera oferta.' },
      { q: '¿Qué hace el DHCP snooping?', opts: ['Cifra el DHCP', 'Solo deja pasar respuestas de servidor DHCP por los puertos marcados como de confianza', 'Apaga los routers WiFi'], a: 1, why: 'El switch tira los OFFER y ACK que entran por puertos sin confianza. Los clientes siguen pudiendo mandar DISCOVER por cualquier puerto.' },
    ],
    outro: 'Has visto el DHCP entero: DORA, concesiones, ámbitos, reservas, relay y seguridad. A por los retos.',
  },
];

const S = () => scopeOf('aula');
export const CHALLENGES: Challenge[] = [
  {
    id: 'dc1', lvl: 'BÁSICO', title: 'Lunes por la mañana', th: 'warn', view: 'lab',
    setup: () => lab({ srv: { on: false }, aula: { gw: '192.168.10.254' } }),
    brief: `<p>Lunes, 08:00. Nadie en el aula tiene red. El servidor DHCP no va, y además alguien tocó el ámbito del aula el viernes: el gateway que reparte no es el del router (<code>192.168.10.1</code>).</p><p>Arréglalo y consigue que <b>PC-A</b> y <b>PC-B</b> tengan IP del aula con el gateway correcto.</p>`,
    hints: ['Pulsa el Servidor: en su ficha se pone en marcha el servicio.', 'En la vista Servidor DHCP, ámbito Aula, corrige el gateway y guarda.', 'Los equipos recogen los datos nuevos al pedir o renovar la IP.'],
    checks: [
      ['El servicio DHCP está en marcha', () => !!H('srv')?.srv?.on && !!H('srv')?.on],
      ['El ámbito del aula reparte el gateway 192.168.10.1', () => S()?.gw === '192.168.10.1'],
      ['PC-A tiene IP del aula y gateway 192.168.10.1', () => inAula('pc-a') && H('pc-a')?.gw === '192.168.10.1'],
      ['PC-B también', () => inAula('pc-b') && H('pc-b')?.gw === '192.168.10.1'],
    ],
  },
  {
    id: 'dc2', lvl: 'BÁSICO', title: 'No caben todos', th: 'lease', view: 'srv',
    setup: () => lab({ aula: { to: '192.168.10.101' }, bound: ['pc-b', 'lap'] }),
    brief: `<p>A <b>PC-A</b> no le llega IP, y en el registro del servidor pone <code>no free leases</code>. El rango del aula es diminuto.</p><p>Amplíalo para que quepan los equipos de un aula normal (al menos 50 IP), <b>sin</b> meter dentro la IP del router (<code>.1</code>), la del servidor (<code>.5</code>) ni la de la impresora (<code>.250</code>). Luego consigue IP para PC-A.</p>`,
    hints: ['Mira el registro del servidor: «no free leases» quiere decir que no le quedan IP en el rango.', 'Con que el rango vaya de la .100 a la .199 sobra.', 'Guarda el ámbito y pide IP para PC-A en el mapa.'],
    checks: [
      ['El rango tiene al menos 50 IP', () => !!S() && poolSize(S()!) >= 50],
      ['No incluye ni el router, ni el servidor, ni la impresora', () => !!S() && ['192.168.10.1', '192.168.10.5', '192.168.10.250'].every((ip) => !inRange(ip, S()!.from, S()!.to) || excluded(S()!, ip))],
      ['PC-A tiene IP del aula', () => inAula('pc-a') && fromSrv('pc-a')],
    ],
  },
  {
    id: 'dc3', lvl: 'INTERMEDIO', title: 'La impresora de siempre', th: 'save', view: 'srv',
    setup: () => lab({ imp: { mode: 'dhcp', ip: undefined }, bound: ['pc-a', 'imp'] }),
    brief: `<p>La impresora va por DHCP y cada poco cambia de IP: los ordenadores la tienen apuntada en la <code>192.168.10.250</code> y no la encuentran.</p><p>Haz que tenga <b>siempre</b> la <code>192.168.10.250</code>, pero <b>sin</b> ponerle IP fija: que siga en DHCP.</p>`,
    hints: ['Lo que buscas es una reserva: esta MAC, siempre esta IP.', 'Después, la impresora tiene que pedir IP otra vez. Su concesión vieja ya no vale: le llegará un NAK.'],
    checks: [
      ['Hay una reserva para la MAC de la impresora con la .250', () => !!S()?.res.some((r) => r.mac === H('imp')?.mac && r.ip === '192.168.10.250')],
      ['La impresora sigue en DHCP', () => H('imp')?.mode === 'dhcp'],
      ['Y tiene la 192.168.10.250', () => H('imp')?.ip === '192.168.10.250' && fromSrv('imp')],
    ],
  },
  {
    id: 'dc4', lvl: 'INTERMEDIO', title: 'El laboratorio a oscuras', th: 'relay', view: 'lab',
    setup: () => lab({ helper: '', lab: { on: false } }, { term: 'pc-l1' }),
    brief: `<p>En el laboratorio ningún equipo recibe IP. Hay <b>dos</b> cosas mal: una en el router y otra en el servidor.</p><p>Consigue que <b>PC-L1</b> y <b>PC-L2</b> tengan IP del laboratorio (<code>192.168.20.0/24</code>) con su gateway <code>192.168.20.1</code>.</p>`,
    hints: ['Sin relay, el DISCOVER no sale del laboratorio. Mira la ficha del router.', 'Con el relay puesto, mira el registro del servidor: «unknown network segment» es que no tiene ámbito activo para esa red.', 'En Servidor DHCP, pestaña Laboratorio, activa el ámbito.'],
    checks: [
      ['El router reenvía el DHCP del laboratorio al servidor', () => G.S.sc.router?.ifs.find((i) => i.seg === 'lab')?.helper === SRV_IP],
      ['El ámbito del laboratorio está activo', () => !!scopeOf('lab')?.on],
      ['PC-L1 tiene IP del laboratorio y gateway .1', () => inLab('pc-l1') && H('pc-l1')?.gw === '192.168.20.1'],
      ['PC-L2 también', () => inLab('pc-l2') && H('pc-l2')?.gw === '192.168.20.1'],
    ],
  },
  {
    id: 'dc5', lvl: 'INTERMEDIO', title: 'El portátil viajero', th: 'clock', view: 'lab',
    setup: () => lab({ bound: ['lap'] }),
    brief: `<p>La profe tiene el <b>Portátil</b> en el aula, con su IP del aula. Ahora se lo lleva al <b>laboratorio</b> para dar clase allí.</p><p>Llévalo y haz que funcione en su nueva red: IP del laboratorio y gateway del laboratorio. Fíjate en qué le contesta el servidor cuando intenta quedarse su IP vieja.</p>`,
    hints: ['En la ficha del Portátil hay un botón para llevarlo a la otra red.', 'Al llegar sigue teniendo la IP del aula: tiene que pedir otra.', 'Al pedirla, primero intenta quedarse la que tenía (REQUEST). El servidor sabe que esa IP no es de esa red y le contesta NAK.'],
    checks: [
      ['El portátil está en el laboratorio', () => H('lap')?.seg === 'lab'],
      ['Tiene IP del laboratorio', () => inLab('lap')],
      ['Y su gateway es el del laboratorio', () => H('lap')?.gw === '192.168.20.1'],
      ['Has visto el NAK', () => gev.has('nak')],
    ],
  },
  {
    id: 'dc6', lvl: 'AVANZADO', title: 'Tres averías en el aula', th: 'broken', view: 'lab',
    setup: () => lab({ rogue: true, imp: { ip: '192.168.10.100' }, aula: { dns: [] } }),
    brief: `<p>Quejas en el aula: a unos no les va Internet, a otros no les resuelve nombres, y la impresora a veces «desaparece». Hay <b>tres</b> problemas:</p><ul><li>un servidor DHCP que no debería estar,</li><li>una IP que se pisa con el rango,</li><li>y un dato que el ámbito del aula no está repartiendo.</li></ul><p>Arréglalos y consigue que <b>PC-A</b> y <b>PC-B</b> tengan IP del servidor de la escuela, con DNS <code>192.168.10.5</code>.</p>`,
    hints: ['Pide IP para PC-A y mira quién contesta primero.', 'El switch del aula puede bloquear servidores DHCP que no sean de confianza. (O puedes desenchufar el intruso.)', 'La impresora tiene IP fija dentro del rango: exclúyela.', 'Mira la opción 6 en los mensajes: ¿lleva DNS?'],
    checks: [
      ['Ningún cliente acepta ofertas del Router WiFi', () => (G.S.sc.snoop && !G.S.sc.trust.includes('wifi')) || !H('wifi')?.on],
      ['La IP de la impresora ya no se reparte', () => !!S() && (!inRange('192.168.10.100', S()!.from, S()!.to) || excluded(S()!, '192.168.10.100'))],
      ['El ámbito del aula reparte el DNS 192.168.10.5', () => !!S()?.dns.includes(SRV_IP)],
      ['PC-A tiene IP del servidor de la escuela, con DNS', () => inAula('pc-a') && fromSrv('pc-a') && !!H('pc-a')?.dns.includes(SRV_IP)],
      ['PC-B también', () => inAula('pc-b') && fromSrv('pc-b') && !!H('pc-b')?.dns.includes(SRV_IP)],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'escuela', title: 'La escuela', th: 'dhcp', view: 'lab', desc: 'El aula y el laboratorio con un servidor DHCP de verdad y relay en el router. Pide IP, mueve el reloj, apaga el servidor… y mira qué pasa.', make: school },
  { id: 'servidor', title: 'El servidor por dentro', th: 'server', view: 'srv', desc: 'Los ámbitos, el rango IP a IP, las exclusiones, las reservas y el registro del servidor. Cámbialos y pide IP para verlo.', make: school },
  { id: 'terminal', title: 'Terminal', th: 'build', view: 'term', desc: 'dhclient en Linux, ipconfig en Windows y el registro del servidor. Cambia de equipo arriba.', make: school },
  { id: 'relay', title: 'Sin relay', th: 'relay', view: 'lab', desc: 'El laboratorio sin ip helper-address: sus equipos no llegan al servidor. Ponlo tú en el router.', make: () => lab({ helper: '' }, { term: 'pc-l1' }) },
  { id: 'pirata', title: 'El intruso', th: 'rogue', view: 'lab', desc: 'Un router WiFi de casa enchufado en el aula, con su propio DHCP. Pide IP y activa el snooping en el switch.', make: () => lab({ rogue: true, bound: ['pc-b'] }) },
];
