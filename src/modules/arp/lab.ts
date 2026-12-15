// Módulo 6 · ARP y ping: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { A, aev, scene, host, cacheOf, WAN, HOPS, type ArpS } from '../../labs/arp/store.svelte';
import type { AHost, Caches } from '../../engine/arp';

type X = Partial<AHost>;
/** la red del aula: router, dos Linux, dos Windows y una impresora */
const aula = (o: { pcc?: X; srv?: X; pcb?: X; imp?: X; extra?: [AHost['kind'], string, string, X][] } = {}, s: Partial<ArpS> = {}) =>
  scene(
    [
      ['router', 'Router', '192.168.10.1'],
      ['pc', 'PC-A', '192.168.10.23'],
      ['pc', 'PC-B', '192.168.10.50', { os: 'windows', ...o.pcb }],
      ['server', 'Servidor', '192.168.10.10', o.srv],
      ['printer', 'Impresora', '192.168.10.200', o.imp],
      ['pc', 'PC-C', '192.168.10.77', { os: 'windows', ...o.pcc }],
      ...(o.extra ?? []),
    ],
    { term: 'pc-a', ...s },
  );
const H = (id: string) => host(id);
const entry = (who: string, ip: string) => cacheOf(who).find((e) => e.ip === ip);
const macOk = (who: string, ip: string, owner: string) => entry(who, ip)?.mac === H(owner)?.mac && entry(who, ip)?.st !== 'FAILED';
const noDupIps = () => {
  const ips = A.S.hosts.map((h) => h.ip).filter(Boolean);
  return new Set(ips).size === ips.length;
};

/** el atacante: suplanta al router y ya ha envenenado la caché de PC-A */
const ataque = (edit: ArpS['edit'] = 'all') => {
  const s = aula({ extra: [['pc', 'PC-Invitado', '192.168.10.66', { spoof: '192.168.10.1' }]] }, { edit, term: 'pc-a' });
  const now = Date.now();
  const evil = s.hosts.find((h) => h.spoof)!;
  const C: Caches = {
    'pc-a': [
      { ip: '192.168.10.1', mac: evil.mac, st: 'REACHABLE', t: now },
      { ip: '192.168.10.66', mac: evil.mac, st: 'STALE', t: now - 60000 },
      { ip: '192.168.10.10', mac: s.hosts.find((h) => h.id === 'servidor')!.mac, st: 'STALE', t: now - 90000 },
    ],
  };
  s.cache = C;
  return s;
};

const W = WAN[0].ip;
const NROUT = HOPS.length + 1;

export const LESSONS: Lesson[] = [
  {
    id: 'a1', title: '¿Quién tiene esta IP?', th: 'bcast', view: 'lab', setup: () => aula(),
    intro: `<p>PC-A quiere hacer ping a <code>192.168.10.50</code>. Sabe la <b>IP</b>, pero en un cable Ethernet las tramas van de <b>MAC</b> a MAC: sin la MAC del destino no puede montar la trama.</p><p>Para averiguarla usa <b>ARP</b>: grita a toda la red «¿quién tiene la 192.168.10.50?» y el dueño contesta con su MAC.</p>`,
    points: [['bcast', 'La pregunta va en broadcast: la oyen todos.'], ['check', 'Solo contesta el que tiene la IP.'], ['learn', 'La respuesta se guarda en la caché ARP.']],
    steps: [
      { t: 'Haz ping de <b>PC-A</b> a <b>PC-B</b>. Mira la <b>caché ARP</b> de arriba: está vacía, así que tendrá que preguntar.', ok: () => aev.has('ping-to-pc-b-ok') && aev.has('arp-asked'), where: 'lab', focus: '#arpsend' },
      { t: 'Haz el mismo ping otra vez. ¿Ha vuelto a preguntar?', ok: () => aev.has('arp-hit'), where: 'lab', focus: '#arpsend' },
      { t: 'Pulsa <b>PC-B</b> en el mapa. En su ficha verás que él también apuntó la MAC de PC-A: venía en la pregunta.', ok: () => aev.has('sel-pc-b'), where: 'lab', focus: '[data-host="pc-b"]' },
    ],
    quiz: [
      { q: '¿Por qué PC-A necesita la MAC de PC-B si ya sabe su IP?', opts: ['Porque la IP es secreta', 'Porque las tramas Ethernet van dirigidas a una MAC', 'No la necesita'], a: 1, why: 'El paquete IP viaja dentro de una trama Ethernet, y la trama necesita una MAC de destino para que el switch sepa a quién entregarla.' },
      { q: 'La petición ARP la reciben…', opts: ['Solo el destino', 'Todos los equipos de la red local', 'Todos los equipos de Internet'], a: 1, why: 'Va a ff:ff:ff:ff:ff:ff, el broadcast: el switch la reenvía por todos sus puertos. Pero no pasa del router.' },
    ],
    outro: 'Ya viste la conversación ARP desde fuera. Ahora vamos a abrir esas tramas y leer cada campo, como en Wireshark.',
  },
  {
    id: 'a2', title: 'ARP en la captura', th: 'mac', view: 'cap', setup: () => aula(),
    intro: `<p>Un <b>sniffer</b> como Wireshark copia cada trama que pasa por la tarjeta y la enseña campo a campo. Aquí la captura está en el switch, en un <b>puerto espejo</b>: ve todo lo que pasa por la red.</p><p>Vas a leer la petición y la respuesta ARP. Fíjate sobre todo en las MAC de destino y en el <b>opcode</b>.</p>`,
    points: [['mac', 'Petición: destino ff:ff:ff:ff:ff:ff.'], ['check', 'Opcode 1 = pregunta, 2 = respuesta.'], ['learn', 'Pulsa un campo y verás sus bytes.']],
    steps: [
      { t: 'Pulsa <b>Hacer ping</b> (de PC-A a PC-B). Las tramas van apareciendo en la lista.', ok: () => aev.has('cap-arp-req') && aev.has('cap-reply'), where: 'cap', focus: '#arpsend' },
      { t: 'Abre la <b>petición ARP</b> (la primera, en amarillo) y pulsa su campo <b>Destino</b>.', ok: () => aev.has('fld-eth-dst-1'), where: 'cap', focus: '[data-kind="arp-req"],[data-fld="eth-dst"]' },
      { t: 'En esa misma trama, pulsa <b>MAC de destino</b>, dentro de ARP. ¿Por qué va a ceros?', ok: () => aev.has('fld-arp-tha-1'), where: 'cap', focus: '[data-fld="arp-tha"]' },
      { t: 'Abre la <b>respuesta ARP</b> y pulsa su <b>Opcode</b>.', ok: () => aev.has('fld-arp-op-2'), where: 'cap', focus: '[data-kind="arp-rep"],[data-fld="arp-op"]' },
    ],
    quiz: [
      { q: 'En la petición ARP, el campo «MAC de destino» va a <code>00:00:00:00:00:00</code> porque…', opts: ['Está estropeada', 'Es justo lo que se pregunta: aún no se sabe', 'Es la MAC del switch'], a: 1, why: 'Quien pregunta no sabe la MAC que busca. La rellena a ceros y la trama va en broadcast.' },
      { q: 'La respuesta ARP va a…', opts: ['ff:ff:ff:ff:ff:ff', 'La MAC de quien preguntó', 'La MAC del router'], a: 1, why: 'Es unicast: quien contesta ya sabe la MAC del que preguntó porque venía en la petición.' },
      { q: 'El campo Tipo de Ethernet de una trama ARP vale…', opts: ['0x0800', '0x0806', '0x86dd'], a: 1, why: '0x0806 es ARP. 0x0800 es IPv4 y 0x86dd, IPv6. ARP no va dentro de IP: va directo en la trama.' },
    ],
    outro: 'Lo que ARP aprende se guarda en una caché. Vamos a verla y a vaciarla desde el terminal.',
  },
  {
    id: 'a3', title: 'La caché ARP en Linux', th: 'build', view: 'term', setup: () => aula(),
    intro: `<p>Cada equipo guarda lo que aprende con ARP en su <b>caché ARP</b> (en Linux, la tabla de vecinos). Así no tiene que preguntar antes de cada paquete.</p><p>Las entradas caducan: si no se usan, pasan de <b>REACHABLE</b> a <b>STALE</b> y al final se borran. Si el equipo cambia de tarjeta, la caché se pone al día sola.</p>`,
    points: [['build', 'ip neigh: ver la caché.'], ['check', 'REACHABLE, STALE, FAILED, PERMANENT.'], ['learn', 'sudo ip neigh flush all: vaciarla.']],
    steps: [
      { t: 'Mira la caché de PC-A: <code>ip neigh</code>. Todavía está vacía.', ok: () => aev.has('neigh-show'), where: 'term', focus: '.sug button' },
      { t: 'Haz ping a PC-B: <code>ping -c 2 192.168.10.50</code>.', ok: () => aev.has('term-ping') && aev.has('ping-to-pc-b-ok'), where: 'term' },
      { t: 'Vuelve a mirar: <code>ip neigh</code>. Ahí está su MAC, en estado REACHABLE.', ok: () => aev.has('neigh-show-full'), where: 'term' },
      { t: 'Vacíala: <code>sudo ip neigh flush all</code>. Sin sudo no te deja.', ok: () => aev.has('flush'), where: 'term' },
      { t: 'Prueba la orden antigua: <code>arp -n</code>. Hace lo mismo que ip neigh.', ok: () => aev.has('arp-n'), where: 'term' },
    ],
    quiz: [
      { q: 'Una entrada en estado <b>STALE</b> significa que…', opts: ['La MAC es falsa', 'Hace rato que no se confirma; se usa, pero se comprobará', 'El equipo está apagado'], a: 1, why: 'STALE es «antigua». Linux la sigue usando y, si hace falta, vuelve a comprobarla. FAILED es la que indica que nadie contestó.' },
      { q: '¿Qué orden vacía la caché ARP en Linux?', opts: ['ip neigh show', 'sudo ip neigh flush all', 'ping -c 1'], a: 1, why: 'flush borra las entradas. Necesita sudo porque cambia la configuración del sistema.' },
    ],
    outro: 'ARP ya no tiene secretos. Ahora la otra mitad del módulo: el ping por dentro.',
  },
  {
    id: 'a4', title: 'Echo request y echo reply', th: 'two', view: 'cap', setup: () => aula(),
    intro: `<p><b>ping</b> usa el protocolo <b>ICMP</b>. Manda un <b>echo request</b> (tipo 8) y, si el destino está vivo y no lo bloquea, este devuelve un <b>echo reply</b> (tipo 0) con los mismos datos.</p><p>Cada respuesta lleva el <b>TTL</b> con el que llegó. Vamos a encontrarlo en la captura.</p>`,
    points: [['two', 'Tipo 8: pregunta. Tipo 0: respuesta.'], ['check', 'icmp_seq numera cada ping.'], ['learn', 'ICMP va dentro de un paquete IP.']],
    steps: [
      { t: 'Pulsa <b>Hacer ping</b>. Verás primero el ARP y después el ICMP.', ok: () => aev.has('cap-reply'), where: 'cap', focus: '#arpsend' },
      { t: 'Abre el <b>echo request</b> y pulsa el campo <b>Tipo</b> de ICMP.', ok: () => aev.has('fld-icmp-type-8'), where: 'cap', focus: '[data-kind="icmp-8"],[data-fld="icmp-type"]' },
      { t: 'Ahora abre el <b>echo reply</b> y pulsa su <b>TTL</b>, dentro de IPv4.', ok: () => aev.has('fld-ip-ttl-0'), where: 'cap', focus: '[data-kind="icmp-0"],[data-fld="ip-ttl"]' },
      { t: 'En la misma trama, pulsa el <b>Número de secuencia</b>: es el <code>icmp_seq</code> del terminal.', ok: () => aev.has('fld-icmp-seq-0'), where: 'cap', focus: '[data-fld="icmp-seq"]' },
    ],
    quiz: [
      { q: 'Un echo reply es un ICMP de tipo…', opts: ['8', '0', '11'], a: 1, why: 'El 8 es la pregunta (echo request), el 0 la respuesta y el 11 el aviso de TTL agotado.' },
      { q: '¿Por qué en la captura sale ARP antes que ICMP?', opts: ['Por casualidad', 'Porque sin la MAC del destino no se puede mandar el ping', 'Porque ARP es más importante'], a: 1, why: 'El echo request va dentro de una trama Ethernet, y para montarla hace falta la MAC: primero ARP, luego ICMP.' },
    ],
    outro: 'El TTL de la respuesta cuenta mucho más de lo que parece. Vamos a usarlo como detective.',
  },
  {
    id: 'a5', title: 'El TTL delata al sistema', th: 'clock', view: 'term', setup: () => aula(),
    intro: `<p>El <b>TTL</b> (Time To Live) es un contador que lleva cada paquete IP. Cada router le resta 1, y si llega a 0, el paquete muere. Evita que un paquete perdido dé vueltas para siempre.</p><p>Cada sistema empieza con un valor: <b>64</b> Linux, Android y macOS; <b>128</b> Windows; <b>255</b> muchos equipos de red. Por el <code>ttl=</code> de una respuesta se puede adivinar qué hay al otro lado.</p>`,
    points: [['clock', 'Cada router resta 1 al TTL.'], ['check', '64 Linux, 128 Windows, 255 red.'], ['learn', 'Si llega a 0, el paquete muere.']],
    steps: [
      { t: 'Haz ping al <b>Servidor</b>: <code>ping -c 1 192.168.10.10</code>. ¿Qué <code>ttl=</code> trae?', ok: () => aev.has('ttl-64'), where: 'term' },
      { t: 'Ahora a <b>PC-B</b>: <code>ping -c 1 192.168.10.50</code>.', ok: () => aev.has('ttl-128'), where: 'term' },
      { t: 'Y al <b>router</b>: <code>ping -c 1 192.168.10.1</code>.', ok: () => aev.has('ttl-255'), where: 'term' },
      { t: `Por último, un servidor Linux de Internet: <code>ping -c 1 ${WAN[0].name}</code>. ¿Por qué no llega con 64?`, ok: () => aev.has('ttl-' + (64 - NROUT)), where: 'term' },
    ],
    quiz: [
      { q: 'Un ping a un equipo de tu red responde con <code>ttl=128</code>. Seguramente es…', opts: ['Un Linux', 'Un Windows', 'Un router'], a: 1, why: 'Windows empieza en 128 y, en tu misma red, no hay routers que lo resten.' },
      { q: `Un Linux de Internet responde con <code>ttl=${64 - NROUT}</code>. ¿Cuántos routers hay en medio?`, opts: ['64', String(NROUT), String(64 - NROUT)], a: 1, why: `Empezó en 64 y llegó con ${64 - NROUT}: le restaron ${NROUT}, uno por router.` },
    ],
    outro: 'Si el TTL se agota en un router, ese router te avisa. Con ese truco se descubre el camino entero.',
  },
  {
    id: 'a6', title: 'El camino, salto a salto', th: 'star', view: 'term', setup: () => aula(),
    intro: `<p>Con <code>ping -t</code> puedes elegir el TTL con el que sale el paquete. Si pones <b>1</b>, muere en el primer router, el gateway, que te avisa: <b>Time to live exceeded</b>, y en el aviso va su IP.</p><p>Con TTL 2 muere en el segundo router, con 3 en el tercero… Así funciona <b>traceroute</b> por dentro.</p>`,
    points: [['star', 'ping -t n: muere en el router n.'], ['warn', 'El router avisa con ICMP tipo 11.'], ['check', 'traceroute lo hace solo.']],
    steps: [
      { t: `Manda un ping con TTL 1: <code>ping -c 1 -t 1 ${W}</code>. ¿Quién avisa?`, ok: () => aev.has('tx-192.168.10.1'), where: 'term' },
      { t: `Ahora con TTL 2: <code>ping -c 1 -t 2 ${W}</code>. Es un router de tu proveedor.`, ok: () => aev.has('tx-' + HOPS[0].ip), where: 'term' },
      { t: `Compáralo con traceroute: <code>traceroute ${W}</code>.`, ok: () => aev.has('traceroute'), where: 'term' },
    ],
    quiz: [
      { q: '<code>ping -t 1</code> a una IP de Internet devuelve «Time to live exceeded» desde…', opts: ['El destino', 'Tu gateway, el primer router', 'Tu propio PC'], a: 1, why: 'El primer router resta 1, el TTL llega a 0 y avisa él. En el aviso va su IP.' },
      { q: 'traceroute descubre el camino…', opts: ['Preguntando al DNS', 'Mandando paquetes con TTL 1, 2, 3… y apuntando quién avisa', 'Mirando la caché ARP'], a: 1, why: 'Cada router donde muere un paquete se delata con su ICMP tipo 11.' },
    ],
    outro: 'Hasta ahora todo contestaba. Toca ver qué dice ping cuando algo va mal, y cómo saber qué es.',
  },
  {
    id: 'a7', title: 'Cuando el ping falla', th: 'broken', view: 'lab', setup: () => aula({ pcc: { on: false }, srv: { icmp: false } }, { edit: 'all' }),
    intro: `<p>Un ping sin respuesta no dice por sí solo qué pasa. Pero la forma de fallar sí da pistas:</p><ul><li><b>Destination Host Unreachable</b>: nadie contestó al ARP. El equipo está apagado, sin cable o esa IP no existe.</li><li><b>Sin respuesta</b> (timeout): el ARP sí funcionó, así que el equipo está vivo, pero no devuelve el ping. Lo típico es un <b>firewall</b>.</li></ul>`,
    points: [['broken', 'Unreachable: nadie contestó al ARP.'], ['warn', 'Timeout con MAC en caché: firewall.'], ['check', 'La caché ARP es la prueba.']],
    steps: [
      { t: 'Haz ping de <b>PC-A</b> a <b>PC-C</b>, que está apagado. Mira cómo queda en la caché.', ok: () => aev.has('ping-to-pc-c-unreach'), where: 'lab', focus: '#arpdst,#arpsend' },
      { t: 'Ahora de PC-A al <b>Servidor</b>, que tiene el firewall cerrado al ping.', ok: () => aev.has('ping-to-servidor-timeout'), where: 'lab', focus: '#arpdst,#arpsend' },
      { t: 'Abre la ficha del <b>Servidor</b> y activa <b>Contesta al ping</b>. Repite el ping.', ok: () => aev.has('ping-to-servidor-ok'), where: 'lab', focus: '[data-host="servidor"],[data-toggle="icmp"],#arpsend' },
    ],
    quiz: [
      { q: 'ping dice <code>From 192.168.10.23 … Destination Host Unreachable</code>, y esa es tu propia IP. ¿Qué pasó?', opts: ['El destino te rechazó', 'Tu PC no consiguió la MAC del destino por ARP', 'El router no tiene Internet'], a: 1, why: 'Lo dice tu propio equipo: preguntó por ARP tres veces y nadie contestó, así que ni siquiera envió el ping.' },
      { q: 'Un ping no contesta, pero <code>ip neigh</code> tiene su MAC. El equipo…', opts: ['Está apagado', 'Está encendido: probablemente un firewall bloquea el ping', 'Tiene la IP repetida'], a: 1, why: 'Si contestó al ARP, está encendido y conectado. Que no devuelva el ping es cosa de su firewall.' },
    ],
    outro: 'ARP confía en lo que le contesten. Eso trae problemas cuando dos equipos dicen tener la misma IP.',
  },
  {
    id: 'a8', title: 'La IP duplicada', th: 'warn', view: 'lab', setup: () => aula({ pcc: { ip: '192.168.10.50' } }, { edit: 'ip' }),
    intro: `<p>A PC-C le pusieron a mano la <code>192.168.10.50</code>… que ya tenía PC-B. Cuando alguien pregunta por ARP, <b>contestan los dos</b>, cada uno con su MAC, y gana la última respuesta.</p><p>Resultado: unas veces llegas a uno y otras al otro. Es de los fallos más desconcertantes de una red.</p>`,
    points: [['warn', 'Dos respuestas ARP con distinta MAC.'], ['broken', 'Gana la última: llegas al equivocado.'], ['check', 'arping -D lo detecta.']],
    steps: [
      { t: 'Haz ping de PC-A a <code>192.168.10.50</code> y mira quién contesta al ARP.', ok: () => aev.has('dup-seen'), where: 'lab', focus: '#arpsend' },
      { t: 'Abre la ficha de <b>PC-C</b>, ponle <code>192.168.10.77</code> y pulsa <b>Guardar</b>.', ok: () => H('pc-c')?.ip !== '192.168.10.50' && noDupIps(), where: 'lab', focus: '[data-host="pc-c"],[data-f="ip"],[data-save]' },
      { t: 'La caché de PC-A sigue con la MAC equivocada. Pulsa <b>Vaciar su caché</b> y repite el ping a PC-B.', ok: () => macOk('pc-a', '192.168.10.50', 'pc-b'), where: 'lab', focus: '[data-flush],#arpsend' },
    ],
    quiz: [
      { q: 'Dos equipos con la misma IP. Al hacer ping a esa IP…', opts: ['Contestan siempre los dos', 'Llegas a uno u otro según quién respondió el último al ARP', 'El switch lo arregla'], a: 1, why: 'La caché se queda con la última respuesta ARP. Por eso a veces funciona y a veces no.' },
      { q: '¿Qué orden comprueba si alguien más usa una IP?', opts: ['ip neigh flush all', 'sudo arping -D -c 2 <ip>', 'ping -t 1 <ip>'], a: 1, why: 'arping -D pregunta por ARP sin decir quién es (IP 0.0.0.0). Si alguien contesta, la IP ya está en uso.' },
    ],
    outro: 'Has visto ARP y ping por dentro y por fuera. Los retos te esperan, incluido un espía en la red.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'ac1', lvl: 'BÁSICO', title: 'Llena la caché', th: 'learn', view: 'term', setup: () => aula(),
    brief: `<p>Desde el terminal de PC-A, consigue que su caché ARP tenga la MAC de <b>todos</b> los equipos del aula: el router, el servidor, la impresora, PC-B y PC-C.</p>`,
    hints: ['Cada ping a un equipo de tu red llena una entrada.', 'Las IP están en el mapa: .1, .10, .50, .77 y .200.', 'Comprueba con ip neigh.'],
    checks: [
      ['Router', () => macOk('pc-a', '192.168.10.1', 'router')],
      ['Servidor', () => macOk('pc-a', '192.168.10.10', 'servidor')],
      ['Impresora', () => macOk('pc-a', '192.168.10.200', 'impresora')],
      ['PC-B y PC-C', () => macOk('pc-a', '192.168.10.50', 'pc-b') && macOk('pc-a', '192.168.10.77', 'pc-c')],
    ],
  },
  {
    id: 'ac2', lvl: 'BÁSICO', title: '¿Qué hay al otro lado?', th: 'clock', view: 'term',
    setup: () => {
      const s = aula({ imp: { os: 'net' }, srv: { os: 'windows' }, pcc: { os: 'linux' } }, { hide: true });
      s.drill = { k: 'os', ids: ['servidor', 'pc-b', 'impresora', 'pc-c'] };
      return s;
    },
    brief: `<p>Alguien ha reinstalado varios equipos y nadie apuntó qué sistema lleva cada uno. Haz ping a cada uno y, por el <code>ttl=</code> de la respuesta, di con qué valor empieza.</p>`,
    hints: ['Están todos en tu red: el TTL llega sin restar nada.', '64 suele ser Linux, 128 Windows y 255 un equipo de red.', 'ping -c 1 192.168.10.10, .50, .200 y .77.'],
    checks: [['Los cuatro bien', () => aev.has('os-ok')]],
  },
  {
    id: 'ac3', lvl: 'INTERMEDIO', title: '¿Apagado o firewall?', th: 'spy', view: 'lab',
    setup: () => {
      const s = aula({ pcb: { on: false }, srv: { icmp: false }, pcc: { icmp: false } }, { hide: true });
      s.drill = { k: 'why', ids: ['pc-b', 'servidor', 'impresora', 'pc-c'] };
      return s;
    },
    brief: `<p>El técnico dice que «no responden» varios equipos. Unos están apagados, otros tienen el firewall cerrado al ping y alguno funciona bien. Desde aquí no se ve cuál es cuál: averígualo con ping y la caché ARP.</p>`,
    hints: ['Haz ping desde PC-A a cada uno y mira la caché ARP de arriba.', 'Si nadie contestó al ARP, la entrada queda FAILED: apagado o sin cable.', 'Si hay MAC pero el ping no vuelve, está vivo: es el firewall.'],
    checks: [['Los cuatro diagnosticados', () => aev.has('why-ok')]],
  },
  {
    id: 'ac4', lvl: 'INTERMEDIO', title: 'El servidor intermitente', th: 'warn', view: 'lab', setup: () => aula({ pcc: { ip: '192.168.10.10' } }, { edit: 'ip' }),
    brief: `<p>Desde PC-A, el servidor <code>192.168.10.10</code> a veces funciona y a veces no. Encuentra el problema, arréglalo y deja a PC-A hablando con el servidor de verdad.</p>`,
    hints: ['Haz ping al servidor y mira cuántos equipos contestan al ARP.', 'Hay una IP repetida: mira las IP del mapa.', 'Cambia la IP del intruso, vacía la caché de PC-A y repite el ping.'],
    checks: [
      ['Ninguna IP repetida', () => noDupIps()],
      ['PC-A tiene la MAC del servidor de verdad', () => macOk('pc-a', '192.168.10.10', 'servidor')],
      ['Ping de PC-A al servidor', () => aev.has('ping-to-servidor-ok')],
    ],
  },
  {
    id: 'ac5', lvl: 'AVANZADO', title: 'Traceroute a mano', th: 'star', view: 'term', setup: () => aula(),
    brief: `<p>Descubre todos los routers que hay entre PC-A y <code>${W}</code> usando solo <code>ping -t</code>, sin traceroute. Después llega al destino con el TTL justo: el más pequeño que funcione.</p>`,
    hints: ['ping -c 1 -t 1 te da el primer router.', 'Ve subiendo: -t 2, -t 3…', `Hay ${NROUT} routers: el TTL justo es ${NROUT + 1}.`],
    checks: [
      ['Router 1 (el gateway)', () => aev.has('tx-192.168.10.1')],
      ...HOPS.map((h, i): [string, () => boolean] => [`Router ${i + 2}`, () => aev.has('tx-' + h.ip)]),
      ['Llegar con el TTL justo', () => aev.has('ttl-min')],
      ['Sin usar traceroute', () => !aev.has('cmd-traceroute')],
    ],
  },
  {
    id: 'ac6', lvl: 'AVANZADO', title: 'Alguien en medio', th: 'spy', view: 'term', setup: () => ataque(),
    brief: `<p>PC-A navega «bien», pero el router contesta a los ping con <code>ttl=254</code> y siempre había sido 255. Sospechas que alguien de la red <b>envenenó su caché ARP</b> para que todo pase por él.</p><p>Encuéntralo, desconéctalo y protege a PC-A con una entrada ARP fija para el gateway con la MAC <b>verdadera</b> del router.</p>`,
    hints: ['ip neigh: busca dos IP con la misma MAC.', 'sudo arping -c 2 192.168.10.1 muestra quién contesta por el gateway. La MAC del router está en su ficha.', 'Desconecta el cable del intruso en su ficha y luego: sudo ip neigh replace 192.168.10.1 lladdr <MAC del router> dev eth0'],
    checks: [
      ['Intruso desconectado', () => A.S.hosts.some((h) => h.spoof && !h.on)],
      ['PC-A apunta al router de verdad', () => macOk('pc-a', '192.168.10.1', 'router')],
      ['Entrada fija (PERMANENT) para el gateway', () => entry('pc-a', '192.168.10.1')?.st === 'PERMANENT' && macOk('pc-a', '192.168.10.1', 'router')],
    ],
  },
];

// averías del escenario al azar
const FAULTS: (() => ArpS)[] = [
  () => aula({ pcb: { on: false } }, { edit: 'all', hide: true }),
  () => aula({ srv: { icmp: false } }, { edit: 'all', hide: true }),
  () => aula({ pcc: { ip: '192.168.10.50' } }, { edit: 'all' }),
  () => aula({ imp: { ip: '192.168.10.10' } }, { edit: 'all' }),
  () => ataque(),
];

export const PRESETS: Preset[] = [
  { id: 'aula', title: 'Red del aula', th: 'star', view: 'lab', desc: 'Router, dos PCs con Windows, un Linux, un servidor y una impresora. Haz ping entre ellos y mira la caché ARP.', make: () => aula({}, { edit: 'all' }) },
  { id: 'captura', title: 'Captura', th: 'mac', view: 'cap', desc: 'La misma red con la captura abierta: cada ping, campo a campo y byte a byte.', make: () => aula({}, { edit: 'all' }) },
  { id: 'term', title: 'Terminal', th: 'build', view: 'term', desc: 'ping, ip neigh, arping y ping -t desde cualquier equipo del aula.', make: () => aula({}, { edit: 'all' }) },
  { id: 'averia', title: 'Avería al azar', th: 'broken', view: 'lab', desc: 'Un equipo apagado, un firewall, una IP repetida o un espía. Cárgalo otra vez para otro.', make: () => FAULTS[Math.floor(Math.random() * FAULTS.length)]() },
  { id: 'ataque', title: 'Envenenamiento ARP', th: 'spy', view: 'lab', desc: 'Un invitado suplanta al router. Haz ping a Internet y mira por dónde pasa todo.', make: () => ataque() },
];

