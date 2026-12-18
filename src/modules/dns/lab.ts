// Módulo 9 · DNS: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, after, lab, node, zone, SRV_IP, type DnS } from '../../labs/dns/store.svelte';
import { setRR, delRR, REV } from '../../labs/dns/scene';

const H = (id: string) => node(id);
const has = (zid: string, name: string, type: string, value?: string) => !!zone(zid)?.rrs.some((r) => r.name === name && r.type === type && (value == null || r.value === value));
const A = (name: string) => zone('fwd')?.rrs.find((r) => r.name === name && r.type === 'A')?.value;
const school = (): DnS => lab();
/** la intranet se mudó a la .21, la zona aún dice .20 y PC-B ya lo tiene en caché */
const moved = (): DnS =>
  lab({ web: { ip: '192.168.10.21' }, warm: [['pc-b', 'intranet.escuela.lab']] }, { term: 'pc-b' });

export const LESSONS: Lesson[] = [
  {
    id: 'n1', title: 'Del nombre a la IP', th: 'dns', view: 'lab', setup: school,
    intro: `<p>Los equipos se hablan con <b>IP</b>: <code>192.168.10.20</code>. Las personas preferimos <b>nombres</b>: <code>intranet.escuela.lab</code>. El <b>DNS</b> (Domain Name System) es la agenda que traduce unos en otros, como los contactos del teléfono: tú buscas «Mamá» y el teléfono marca el número.</p><p>Cada equipo sabe a qué <b>servidor DNS</b> preguntar (se lo dio el DHCP, módulo 8). En la escuela es el <b>Servidor DNS</b>, en <code>${SRV_IP}</code>. La pregunta va por <b>UDP al puerto 53</b>.</p>`,
    points: [['dns', 'Nombre → IP.'], ['server', 'Un servidor contesta, puerto 53.'], ['warn', 'Sin DNS, solo por IP.']],
    steps: [
      { t: 'Con <b>PC-A</b> y <code>intranet.escuela.lab</code>, pulsa <b>Resolver</b>. Mira la pregunta ir al servidor y la respuesta volver.', ok: () => gev.has('anim-ask') && gev.has('okq-pc-a-intranet.escuela.lab'), where: 'lab', focus: '#dnscli,#dnsname,#dnsask' },
      { t: 'En la lista de la consola pulsa la <b>respuesta</b> (el mensaje 2). Mira la flag <b>aa</b>: contesta con autoridad, porque esa zona es suya.', ok: () => gev.has('msg-aa'), where: 'lab', focus: '[data-msgi="2"]' },
      { t: 'Pulsa el <b>Servidor DNS</b> en el mapa y, en su ficha, para el servicio <b>named</b>.', ok: () => gev.has('service-srv-off'), where: 'lab', focus: '[data-node="srv"]' },
      { t: 'Resuelve otra vez desde PC-A. El servidor sigue encendido, pero nadie escucha en el puerto 53.', ok: () => after('service-srv-off', 'res-refused'), where: 'lab', focus: '#dnsask' },
      { t: 'Vuelve a ponerlo en marcha y resuelve de nuevo.', ok: () => after('service-srv-on', 'res-ok'), where: 'lab', focus: '[data-node="srv"],#dnsask' },
    ],
    quiz: [
      { q: 'Con el servicio DNS parado, ¿puede PC-A hacer ping a <code>192.168.10.20</code>?', opts: ['No: sin DNS no hay red', 'Sí: por IP todo funciona; lo que falla son los nombres', 'Solo si reinicia'], a: 1, why: 'El DNS solo traduce nombres. La red sigue igual: por IP se llega. Por eso «por IP va pero por nombre no» apunta siempre al DNS.' },
      { q: '¿A qué puerto va una pregunta DNS?', opts: ['TCP 80', 'UDP 53', 'UDP 67'], a: 1, why: 'El DNS usa el puerto 53, normalmente por UDP (una pregunta, una respuesta). Usa TCP para respuestas grandes y para copiar zonas entre servidores.' },
    ],
    outro: 'Antes de preguntar al servidor, el propio equipo mira en dos sitios. Vamos al terminal.',
  },
  {
    id: 'n2', title: 'resolv.conf y el archivo hosts', th: 'hosts', view: 'term',
    setup: () => lab({ a: { hosts: [['intranet.escuela.lab', '192.168.10.99']] } }),
    intro: `<p>En Linux, a quién preguntar está en <code>/etc/resolv.conf</code>: una línea <code>nameserver</code> por servidor, y <code>search</code> con el dominio que se añade a los nombres cortos.</p><p>Pero hay un archivo que se mira <b>antes</b>: <code>/etc/hosts</code> (en Windows, <code>C:\\Windows\\System32\\drivers\\etc\\hosts</code>). Lo que esté ahí gana siempre, aunque esté mal. Alguien dejó en PC-A una línea vieja.</p>`,
    points: [['hosts', 'hosts va primero.'], ['build', 'resolv.conf: a quién preguntar.'], ['warn', 'dig no mira hosts.']],
    steps: [
      { t: 'Mira a quién pregunta PC-A: <code>cat /etc/resolv.conf</code>.', ok: () => gev.has('resolv'), where: 'term', focus: '.sug button' },
      { t: 'Ahora el archivo hosts: <code>cat /etc/hosts</code>. ¿Ves la línea de la intranet?', ok: () => gev.has('hosts-file'), where: 'term' },
      { t: 'Haz <code>ping -c 2 intranet.escuela.lab</code>. Va a la <code>.99</code>, donde no hay nadie.', ok: () => gev.has('ping-hosts') && gev.has('ping-fail-intranet.escuela.lab'), where: 'term' },
      { t: 'Compara <code>getent hosts intranet.escuela.lab</code> (como resuelve el sistema) con <code>dig intranet.escuela.lab</code> (pregunta directamente al DNS).', ok: () => gev.has('getent') && gev.has('dig-intranet.escuela.lab'), where: 'term' },
      { t: 'Abre la <b>Ficha</b> de PC-A y borra la línea del archivo hosts.', ok: () => gev.has('hosts-del-pc-a-intranet.escuela.lab'), where: 'term', focus: '[data-side="ficha"],[data-del-host]' },
      { t: 'Haz <code>ping -c 2 intranet</code> otra vez (a secas: el <code>search</code> completa el nombre).', ok: () => after('hosts-del-pc-a-intranet.escuela.lab', 'ping-ok-intranet.escuela.lab'), where: 'term' },
    ],
    quiz: [
      { q: 'El archivo hosts dice <code>192.168.10.99 intranet.escuela.lab</code> y el DNS dice <code>.20</code>. ¿A dónde va el navegador?', opts: ['A la .20, el DNS manda', 'A la .99: hosts se mira antes que el DNS', 'A las dos'], a: 1, why: 'El sistema mira primero hosts. Si encuentra el nombre, ni pregunta al DNS. dig y nslookup sí van directos al DNS, por eso a veces no coinciden con ping.' },
      { q: 'En resolv.conf pone <code>search escuela.lab</code>. Escribes <code>ping intranet</code>. ¿Qué nombre se busca?', opts: ['intranet a secas', 'intranet.escuela.lab', 'www.intranet.com'], a: 1, why: 'El dominio de búsqueda se añade a los nombres cortos. Por eso dentro de la escuela basta con escribir intranet.' },
    ],
    outro: 'La intranet es de la escuela: su servidor la sabe. ¿Y un nombre de fuera, que no conoce?',
  },
  {
    id: 'n3', title: 'De la raíz a la respuesta', th: 'tree', view: 'lab', setup: school,
    intro: `<p>Nadie guarda todos los nombres del mundo. El DNS es un <b>árbol</b>: arriba está la <b>raíz</b> (<code>.</code>), debajo los dominios de primer nivel o <b>TLD</b> (<code>.cu</code>, <code>.com</code>), y debajo cada dominio (<code>umcc.cu</code>). Cada nivel <b>delega</b> en el de abajo: «de eso se encarga aquel».</p><p>Cuando el servidor de la escuela no sabe un nombre, hace el trabajo él: pregunta a la raíz, que le manda al <code>.cu</code>, que le manda a <code>umcc.cu</code>, que sí lo sabe. PC-A hace una pregunta <b>recursiva</b> («dame la respuesta»); el servidor hace preguntas <b>iterativas</b> («¿sabes esto, o a quién pregunto?»).</p>`,
    points: [['tree', 'Raíz, TLD, dominio.'], ['route', 'Referencias: «pregunta a aquel».'], ['server', 'Solo el último sabe la IP.']],
    steps: [
      { t: 'Pulsa el atajo <code>www.umcc.cu</code> y luego <b>Resolver</b>. Sigue el viaje: escuela, raíz, <code>.cu</code>, <code>umcc.cu</code> y de vuelta.', ok: () => gev.has('anim-ask') && gev.has('contact-umcc'), where: 'lab', focus: '[data-qn="www.umcc.cu"],#dnsask' },
      { t: 'En la lista, pulsa la respuesta de la <b>raíz</b>: no trae la IP, sino una <b>referencia</b> («pregunta a ns.nic.cu») con su IP aparte (el glue).', ok: () => gev.has('msg-ref-root'), where: 'lab', focus: '[data-msgs]' },
      { t: 'Pulsa la del <b>TLD .cu</b>: otra referencia, ahora a <code>ns1.umcc.cu</code>.', ok: () => gev.has('msg-ref-tld-cu'), where: 'lab', focus: '[data-msgs]' },
      { t: 'Pulsa la de <b>umcc.cu</b>: la respuesta con autoridad (<b>aa</b>), con la IP.', ok: () => gev.has('msg-aa-umcc'), where: 'lab', focus: '[data-msgs]' },
      { t: 'Y la última, la que el servidor de la escuela le da a PC-A: ya no lleva <b>aa</b>. No es el dueño de ese nombre: lo ha averiguado.', ok: () => gev.has('msg-final') && gev.has('msg-aa-umcc'), where: 'lab', focus: '[data-msgs]' },
    ],
    quiz: [
      { q: 'Sin nada en caché, ¿a quién pregunta <b>primero</b> el servidor de la escuela para resolver <code>www.umcc.cu</code>?', opts: ['Al servidor de umcc.cu', 'A un servidor raíz', 'Al TLD .cu'], a: 1, why: 'De arriba abajo: la raíz sabe quién lleva .cu; el de .cu sabe quién lleva umcc.cu; el de umcc.cu sabe la IP de www.' },
      { q: '¿Qué contesta un servidor raíz cuando le preguntan por <code>www.umcc.cu</code>?', opts: ['La IP de www.umcc.cu', 'Quién lleva .cu (registros NS) y su IP', 'Que no existe'], a: 1, why: 'La raíz no sabe la IP: contesta con una referencia. Los NS dicen qué servidor lleva .cu, y el registro A adicional (glue) cómo llegar a él.' },
    ],
    outro: 'Cuatro preguntas para un nombre es mucho. Por eso el servidor guarda lo que averigua.',
  },
  {
    id: 'n4', title: 'La caché y el TTL', th: 'ttl', view: 'lab', setup: school,
    intro: `<p>Cada respuesta trae un <b>TTL</b> (time to live): cuántos segundos se puede guardar. El servidor la mete en su <b>caché</b> y, mientras dure, contesta sin salir a Internet. Guarda también las referencias: si ya sabe quién lleva <code>umcc.cu</code>, no vuelve a molestar a la raíz.</p><p>En <code>umcc.cu</code>, <code>www</code> tiene un TTL corto, de 300 s (5 minutos). Así, si cambian su IP, en 5 minutos todo el mundo lo nota.</p>`,
    points: [['ttl', 'TTL: cuánto se guarda.'], ['clock', 'Al caducar, se pregunta otra vez.'], ['route', 'Las referencias también.']],
    steps: [
      { t: 'Resuelve <code>www.umcc.cu</code> desde PC-A: el viaje completo.', ok: () => gev.has('ask-www.umcc.cu-recursion'), where: 'lab', focus: '[data-qn="www.umcc.cu"],#dnsask' },
      { t: 'Ahora elige <b>PC-B</b> y resuelve el mismo nombre. El servidor ya lo tiene en <b>caché</b>: ni sale de la escuela.', ok: () => gev.has('ask-www.umcc.cu-cache'), where: 'lab', focus: '#dnscli,#dnsask' },
      { t: 'Abre <b>Servidor DNS</b> y pulsa <b>Caché</b>: la respuesta, las referencias de <code>.cu</code> y <code>umcc.cu</code>, y lo que le queda a cada una.', ok: () => gev.has('srv-tab-cache'), where: 'srv', focus: '[data-srv-nav="cache"]' },
      { t: 'Vuelve al <b>Mapa</b> y resuelve <code>moodle.umcc.cu</code>. Como sabe quién lleva <code>umcc.cu</code>, se salta la raíz y el <code>.cu</code>.', ok: () => gev.has('skip-root'), where: 'lab', focus: '[data-qn="moodle.umcc.cu"],#dnsask' },
      { t: 'Mueve el reloj <b>+5 min</b>. Caduca <code>www.umcc.cu</code> (TTL 300 s).', ok: () => gev.has('exp-srv-www.umcc.cu'), where: 'lab', focus: '[data-time="5m"]' },
      { t: 'Resuelve <code>www.umcc.cu</code> otra vez. Tiene que volver a preguntar… pero solo a <code>umcc.cu</code>: la delegación aún dura un día.', ok: () => after('exp-srv-www.umcc.cu', 'ask-www.umcc.cu-recursion'), where: 'lab', focus: '#dnsask' },
    ],
    quiz: [
      { q: 'Un registro tiene TTL 3600. El servidor lo guardó hace 1000 s. ¿Qué TTL ve el que pregunta ahora?', opts: ['3600', '2600: lo que le queda', '1000'], a: 1, why: 'Desde la caché, el TTL que se da es lo que queda. Por eso, si haces dig dos veces seguidas, el TTL va bajando.' },
      { q: 'Vas a cambiar la IP de tu web mañana. ¿Qué haces hoy con su TTL?', opts: ['Subirlo a una semana', 'Bajarlo (por ejemplo a 300 s), para que el cambio se note rápido', 'Nada, no influye'], a: 1, why: 'Con un TTL largo, las cachés de medio mundo seguirán dando la IP vieja hasta que caduque. Bajarlo antes del cambio hace que se propague en minutos.' },
    ],
    outro: 'Ya sabes qué pasa por dentro. Ahora, las herramientas para verlo: dig y nslookup.',
  },
  {
    id: 'n5', title: 'dig y nslookup', th: 'build', view: 'term', setup: school,
    intro: `<p><code>dig</code> es la herramienta de quien administra DNS: pregunta y enseña la respuesta <b>entera</b>: el estado (<code>NOERROR</code>, <code>NXDOMAIN</code>…), las flags, la sección de respuesta con su TTL y qué servidor contestó.</p><p><code>nslookup</code> existe en Linux y en Windows y es más corto. Y <code>host</code>, más aún. Ninguno de los tres mira el archivo hosts: preguntan directamente al servidor DNS.</p>`,
    points: [['build', 'dig: todo el detalle.'], ['dns', 'Tipos: A, MX, CNAME…'], ['tree', '+trace: paso a paso.']],
    steps: [
      { t: 'Pregunta con <code>dig www.umcc.cu</code>. Busca <code>status</code>, <code>flags</code>, el TTL de la respuesta y <code>SERVER</code>.', ok: () => gev.has('dig-www.umcc.cu'), where: 'term', focus: '.sug button' },
      { t: '¿Quién recibe el correo de <code>umcc.cu</code>? <code>dig umcc.cu MX</code>.', ok: () => gev.has('dig-type-MX'), where: 'term' },
      { t: 'Un alias: <code>dig www.example.com</code>. Primero sale un <b>CNAME</b> y después la IP del nombre de verdad.', ok: () => gev.has('dig-cname'), where: 'term' },
      { t: 'Lo mismo, más corto: <code>nslookup intranet</code>.', ok: () => gev.has('nslookup'), where: 'term' },
      { t: 'Solo la respuesta: <code>dig +short moodle.umcc.cu</code>.', ok: () => gev.has('dig-short'), where: 'term' },
      { t: 'Y el camino entero: <code>dig +trace www.umcc.cu</code>. PC-A pregunta él mismo a la raíz, al <code>.cu</code> y a <code>umcc.cu</code>.', ok: () => gev.has('dig-trace-ok'), where: 'term' },
    ],
    quiz: [
      { q: 'dig contesta <code>status: NXDOMAIN</code>. ¿Qué significa?', opts: ['Que el servidor está caído', 'Que ese nombre no existe', 'Que no hay Internet'], a: 1, why: 'NXDOMAIN (non-existent domain) es una respuesta válida: el dueño de la zona dice que ese nombre no existe. Casi siempre es un nombre mal escrito.' },
      { q: '¿Qué registro dice qué servidor recibe el correo de un dominio?', opts: ['A', 'MX', 'PTR'], a: 1, why: 'MX (mail exchanger) apunta al nombre del servidor de correo, con una prioridad: el número más bajo se prueba primero.' },
    ],
    outro: 'Hasta ahora solo has preguntado. Ahora vas a administrar la zona de la escuela.',
  },
  {
    id: 'n6', title: 'Tu propia zona', th: 'zone', view: 'srv', setup: school,
    intro: `<p>Una <b>zona</b> es la parte del árbol de la que un servidor es dueño. El de la escuela lleva <code>escuela.lab</code>. Cada línea es un <b>registro</b>:</p><ul><li><b>A</b> / <b>AAAA</b>: nombre → IPv4 / IPv6.</li><li><b>CNAME</b>: un alias, «este nombre es aquel otro».</li><li><b>MX</b>: el servidor de correo.</li><li><b>NS</b>: los servidores DNS de la zona.</li><li><b>TXT</b>: texto libre (SPF, verificaciones).</li></ul><p>Han puesto el servidor de la biblioteca en <code>192.168.10.30</code>. Dale nombre.</p>`,
    points: [['zone', 'Una zona, muchos registros.'], ['save', 'Cada cambio sube la serie.'], ['warn', 'MX y CNAME, a nombres.']],
    steps: [
      { t: 'En <code>escuela.lab</code>, añade un registro <b>A</b>: nombre <code>biblioteca</code>, valor <code>192.168.10.30</code>.', ok: () => gev.has('rr-add-escuela.lab-biblioteca.escuela.lab-A'), where: 'srv', focus: '[data-rr-form]' },
      { t: 'Añade un alias: nombre <code>libros</code>, tipo <b>CNAME</b>, valor <code>biblioteca</code>. Mira el archivo de la zona abajo: los dos registros y la serie, que ha subido.', ok: () => gev.has('rr-add-escuela.lab-libros.escuela.lab-CNAME'), where: 'srv', focus: '[data-rr-form]' },
      { t: 'Vuelve al <b>Mapa</b> y resuelve <code>libros</code> desde PC-A. El servidor es el dueño de la zona: el cambio vale al momento.', ok: () => gev.has('okq-pc-a-libros.escuela.lab'), where: 'lab', focus: '#dnsname,#dnsask' },
      { t: 'Un error típico: en <b>Servidor DNS</b> intenta un <b>MX</b> con nombre <code>@</code> y valor <code>192.168.10.5</code>. El servidor no te deja: ¿por qué?', ok: () => gev.has('rr-err-mx-ip'), where: 'srv', focus: '[data-rr-form]' },
    ],
    quiz: [
      { q: '¿Por qué un MX no puede apuntar a una IP?', opts: ['Por capricho', 'Porque el estándar dice que apunta a un nombre, que a su vez tiene su registro A', 'Porque el correo no usa IP'], a: 1, why: 'MX, CNAME, NS y PTR apuntan siempre a nombres. El MX dice «correo.escuela.lab» y el A de correo dice la IP.' },
      { q: '¿Cuál de estos registros apunta a una <b>IP</b>?', opts: ['CNAME', 'A', 'MX'], a: 1, why: 'A y AAAA guardan direcciones. CNAME, MX, PTR (y NS) guardan nombres.' },
    ],
    outro: 'Cambiar un registro es fácil. Que los equipos se enteren… depende de sus cachés.',
  },
  {
    id: 'n7', title: 'Windows guarda lo que pregunta', th: 'clock', view: 'term', setup: moved,
    intro: `<p>Ayer movieron la intranet a la <code>192.168.10.21</code>, pero nadie cambió el DNS: sigue diciendo <code>.20</code>. Y PC-B, que es Windows, ya preguntó esta mañana.</p><p>Windows tiene su propia <b>caché DNS</b> (el servicio Cliente DNS): guarda cada respuesta lo que diga su TTL. Aunque arregles el servidor, PC-B seguirá usando lo que guardó.</p>`,
    points: [['clock', 'Windows guarda en caché.'], ['build', 'ipconfig /displaydns.'], ['save', 'ipconfig /flushdns.']],
    steps: [
      { t: 'En PC-B: <code>ping intranet.escuela.lab</code>. Falla: va a la <code>.20</code>.', ok: () => gev.has('win-ping-fail-intranet.escuela.lab'), where: 'term', focus: '.sug button' },
      { t: 'Mira la caché: <code>ipconfig /displaydns</code>. Ahí está la <code>.20</code> y el tiempo que le queda.', ok: () => gev.has('displaydns'), where: 'term' },
      { t: 'Arregla el DNS: en <b>Servidor DNS</b>, edita el <b>A</b> de <code>intranet</code> y pon <code>192.168.10.21</code>.', ok: () => A('intranet.escuela.lab') === '192.168.10.21', where: 'srv', focus: '[data-edit-rr="intranet A"]' },
      { t: 'Vuelve al <b>Terminal</b> y haz ping otra vez. ¡Sigue fallando!', ok: () => after('rr-edit-escuela.lab-intranet.escuela.lab-A', 'win-ping-fail-intranet.escuela.lab'), where: 'term' },
      { t: 'Vacía la caché de Windows: <code>ipconfig /flushdns</code>.', ok: () => gev.has('flushdns'), where: 'term' },
      { t: 'Y ping por última vez.', ok: () => gev.has('win-ping-ok-intranet.escuela.lab'), where: 'term' },
    ],
    quiz: [
      { q: 'Cambias un registro en el servidor y un Windows sigue yendo a la IP vieja. ¿Qué haces en ese equipo?', opts: ['Reinstalar Windows', 'ipconfig /flushdns (o esperar a que caduque el TTL)', 'ipconfig /release'], a: 1, why: '/flushdns vacía la caché del cliente DNS. /release suelta la IP del DHCP, que no tiene nada que ver.' },
      { q: '¿nslookup usa la caché de Windows?', opts: ['Sí, siempre', 'No: pregunta directamente al servidor DNS', 'Solo como administrador'], a: 1, why: 'nslookup habla directamente con el servidor. Por eso nslookup puede dar la IP nueva mientras ping o el navegador siguen con la vieja.' },
    ],
    outro: 'Hasta ahora, de nombre a IP. El DNS también sabe hacerlo al revés.',
  },
  {
    id: 'n8', title: 'Al revés: de la IP al nombre', th: 'ptr', view: 'term',
    setup: () => lab({ edit: (sc) => setRR(sc, 'fwd', 'biblioteca.escuela.lab', 'A', '192.168.10.30') }),
    intro: `<p>A veces tienes una IP y quieres saber de quién es: en los registros de un servidor, en un <code>traceroute</code>… Para eso está la resolución <b>inversa</b>, con registros <b>PTR</b>.</p><p>Viven en una zona especial: la IP al revés, terminada en <code>in-addr.arpa</code>. La red <code>192.168.10.x</code> es la zona <code>10.168.192.in-addr.arpa</code>, y el PTR de la <code>.20</code> se llama <code>20.10.168.192.in-addr.arpa</code>. La biblioteca (<code>.30</code>) ya tiene su A, pero nadie le puso el PTR.</p>`,
    points: [['ptr', 'PTR: IP → nombre.'], ['zone', 'Zona in-addr.arpa.'], ['warn', 'A y PTR, por separado.']],
    steps: [
      { t: '¿De quién es la <code>.20</code>? <code>dig -x 192.168.10.20</code>. Mira el nombre que se pregunta en QUESTION.', ok: () => gev.has('ptr-ok-192.168.10.20'), where: 'term', focus: '.sug button' },
      { t: 'Con nslookup basta darle la IP: <code>nslookup 192.168.10.101</code>.', ok: () => gev.has('nslookup-ptr'), where: 'term' },
      { t: 'Ahora la biblioteca: <code>dig -x 192.168.10.30</code>. <b>NXDOMAIN</b>: no tiene PTR.', ok: () => gev.has('ptr-nx-192.168.10.30'), where: 'term' },
      { t: 'En <b>Servidor DNS</b>, abre la zona inversa (<code>10.168.192</code>) y añade un <b>PTR</b>: nombre <code>30</code>, valor <code>biblioteca.escuela.lab</code>.', ok: () => has('rev', '30.' + REV, 'PTR', 'biblioteca.escuela.lab'), where: 'srv', focus: '[data-srv-nav="z:rev"],[data-rr-form]' },
      { t: 'Vuelve al terminal y repite <code>dig -x 192.168.10.30</code>.', ok: () => gev.has('ptr-ok-192.168.10.30'), where: 'term' },
    ],
    quiz: [
      { q: '¿Cómo se llama el registro PTR de la IP <code>192.168.10.30</code>?', opts: ['192.168.10.30.in-addr.arpa', '30.10.168.192.in-addr.arpa', 'ptr.192.168.10.30'], a: 1, why: 'La IP se escribe al revés, porque en los nombres lo más general va a la derecha (como en www.umcc.cu), y en las IP va a la izquierda.' },
      { q: 'Creas el A de un servidor nuevo. ¿Tiene ya su PTR?', opts: ['Sí, se crea solo', 'No: el PTR va en la zona inversa y hay que crearlo aparte', 'No hace falta nunca'], a: 1, why: 'Son dos zonas distintas, a veces incluso en servidores distintos. Algunos paneles ofrecen crear el PTR a la vez, pero son dos registros.' },
    ],
    outro: 'Último paso: reconocer cada fallo por su mensaje.',
  },
  {
    id: 'n9', title: 'Cuando falla', th: 'broken', view: 'lab', setup: school,
    intro: `<p>Cada fallo del DNS tiene su mensaje, y cada mensaje apunta a un sitio distinto:</p><ul><li><b>NXDOMAIN</b>: el nombre no existe. ¿Está bien escrito?</li><li><b>SERVFAIL</b>: el servidor lo intentó y no pudo (sin Internet, el servidor de esa zona caído…).</li><li><b>REFUSED</b>: el servidor no quiere contestarte (no te hace recursión).</li><li><b>Tiempo agotado</b>: no contesta nadie. ¿Es la IP correcta del servidor DNS?</li></ul>`,
    points: [['warn', 'NXDOMAIN: no existe.'], ['broken', 'SERVFAIL: no pudo.'], ['clock', 'Timeout: nadie contesta.']],
    steps: [
      { t: 'Resuelve <code>intarnet.escuela.lab</code> (mal escrito) desde PC-A.', ok: () => gev.has('res-nx'), where: 'lab', focus: '#dnsname,#dnsask' },
      { t: 'Pulsa el <b>Router</b> y corta la salida a Internet.', ok: () => gev.has('wan-off'), where: 'lab', focus: '[data-node="router"]' },
      { t: 'Resuelve <code>www.example.com</code>: <b>SERVFAIL</b>. (Prueba también <code>intranet.escuela.lab</code>: lo de la escuela sigue funcionando.)', ok: () => after('wan-off', 'res-servfail'), where: 'lab', focus: '[data-qn="www.example.com"],#dnsask' },
      { t: 'Vuelve a conectar Internet en el Router.', ok: () => gev.has('wan-on'), where: 'lab', focus: '[data-node="router"]' },
      { t: 'Pulsa <b>PC-B</b> y, en su ficha, pon como servidor DNS <code>192.168.10.50</code> (ahí no hay nadie). Guarda.', ok: () => gev.has('ns-pc-b-192.168.10.50'), where: 'lab', focus: '[data-node="pc-b"]' },
      { t: 'Elige PC-B en la consola y resuelve <code>moodle.umcc.cu</code>: <b>tiempo agotado</b>.', ok: () => after('ns-pc-b-192.168.10.50', 'res-timeout'), where: 'lab', focus: '#dnscli,#dnsask' },
    ],
    quiz: [
      { q: 'Por nombre no va nada, pero <code>ping 8.8.8.8</code> funciona. ¿Dónde miras?', opts: ['El cable', 'El DNS: el servidor configurado, o el servicio', 'La tarjeta de red'], a: 1, why: 'Si por IP llega, la red está bien. Lo que falla es convertir nombres: mira resolv.conf (o ipconfig /all) y si el servidor DNS contesta.' },
      { q: '<code>dig</code> dice <code>SERVFAIL</code> con <code>www.example.com</code>, pero <code>intranet.escuela.lab</code> va bien. Lo más probable:', opts: ['El nombre está mal escrito', 'El servidor de la escuela no puede salir a Internet', 'PC-A está apagado'], a: 1, why: 'Lo de su zona lo contesta él solo. Lo de fuera necesita llegar a la raíz y a los demás: si no puede, SERVFAIL.' },
    ],
    outro: 'Ya sabes cómo funciona el DNS, cómo se administra y cómo se diagnostica. Toca demostrarlo en los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'nc1', lvl: 'BÁSICO', title: 'Lunes sin nombres', th: 'warn', view: 'lab',
    setup: () => lab({ srvOn: false, a: { ns: ['192.168.10.50'] } }),
    brief: `<p>Lunes, 08:00. En la escuela nadie entra en la intranet por su nombre, aunque por IP todo va. Hay <b>dos</b> cosas mal: una en el servidor y otra en PC-A, que alguien estuvo «probando cosas».</p><p>Consigue que <b>PC-A</b> y <b>PC-B</b> resuelvan <code>intranet.escuela.lab</code>.</p>`,
    hints: ['Resuelve desde PC-B: ¿qué te dice el mensaje de error?', 'El servicio named se pone en marcha en la ficha del Servidor DNS.', 'Mira a qué servidor DNS pregunta PC-A (su ficha, o cat /etc/resolv.conf).'],
    checks: [
      ['named está en marcha', () => !!H('srv')?.srv?.on],
      ['PC-A pregunta al servidor de la escuela', () => H('pc-a')?.ns[0] === SRV_IP],
      ['PC-A resuelve intranet.escuela.lab', () => gev.has('okdns-pc-a-intranet.escuela.lab')],
      ['PC-B también', () => gev.has('okdns-pc-b-intranet.escuela.lab')],
    ],
  },
  {
    id: 'nc2', lvl: 'BÁSICO', title: 'La biblioteca nueva', th: 'zone', view: 'srv', setup: school,
    brief: `<p>Han instalado el servidor de la biblioteca en <code>192.168.10.30</code>. Dale de alta en el DNS:</p><ul><li>que se llame <code>biblioteca.escuela.lab</code>,</li><li>que también responda como <code>libros.escuela.lab</code> (un alias),</li><li>y que la IP <code>.30</code> diga su nombre al revés.</li></ul><p>Comprueba desde PC-A que <code>libros</code> lleva a la <code>.30</code>.</p>`,
    hints: ['Tres registros: un A, un CNAME y un PTR.', 'El PTR va en la zona inversa, con nombre 30.', 'Para comprobarlo, resuelve libros desde el Mapa o con dig en el terminal.'],
    checks: [
      ['biblioteca.escuela.lab A 192.168.10.30', () => has('fwd', 'biblioteca.escuela.lab', 'A', '192.168.10.30')],
      ['libros.escuela.lab es un alias de biblioteca', () => has('fwd', 'libros.escuela.lab', 'CNAME', 'biblioteca.escuela.lab')],
      ['El PTR de la .30 dice biblioteca.escuela.lab', () => has('rev', '30.' + REV, 'PTR', 'biblioteca.escuela.lab')],
      ['PC-A resuelve libros y llega a la .30', () => gev.has('okip-pc-a-libros.escuela.lab-192.168.10.30')],
    ],
  },
  {
    id: 'nc3', lvl: 'INTERMEDIO', title: 'Correo de la escuela', th: 'server', view: 'srv',
    setup: () => lab({ edit: (sc) => (delRR(sc, 'fwd', 'escuela.lab', 'MX'), delRR(sc, 'fwd', 'correo.escuela.lab')) }),
    brief: `<p>Desde fuera no llega correo a las direcciones <code>@escuela.lab</code>: los demás servidores preguntan quién recibe el correo de la escuela y nadie les contesta.</p><p>El servidor de correo es el mismo equipo del DNS (<code>192.168.10.5</code>). Haz que se llame <code>correo.escuela.lab</code> y que sea el servidor de correo de <code>escuela.lab</code>, con prioridad 10. Compruébalo con dig desde PC-A.</p>`,
    hints: ['El correo busca registros MX del dominio (nombre @).', 'Un MX apunta a un nombre, nunca a una IP: primero crea el A de correo.', 'En el terminal de PC-A: dig escuela.lab MX.'],
    checks: [
      ['correo.escuela.lab A 192.168.10.5', () => has('fwd', 'correo.escuela.lab', 'A', SRV_IP)],
      ['escuela.lab tiene un MX 10 a correo.escuela.lab', () => !!zone('fwd')?.rrs.some((r) => r.name === 'escuela.lab' && r.type === 'MX' && r.value === 'correo.escuela.lab' && r.pri === 10)],
      ['Una consulta MX de escuela.lab da respuesta', () => gev.has('okt-MX-escuela.lab')],
    ],
  },
  {
    id: 'nc4', lvl: 'INTERMEDIO', title: 'La intranet se mudó', th: 'clock', view: 'term', setup: moved,
    brief: `<p>La intranet está ahora en <code>192.168.10.21</code>, pero el DNS sigue diciendo <code>.20</code>, hacia delante y hacia atrás. Y PC-B ya tiene la IP vieja en su caché.</p><p>Arregla los dos registros (el A y el PTR) y consigue que <b>PC-B</b> haga ping a <code>intranet.escuela.lab</code>.</p>`,
    hints: ['Edita el A de intranet en la zona directa.', 'En la zona inversa, el PTR de la intranet tiene que ser el 21, no el 20.', 'PC-B sigue con la .20 en su caché: ipconfig /displaydns lo enseña. Tú sabes vaciarla.'],
    checks: [
      ['intranet.escuela.lab A 192.168.10.21', () => A('intranet.escuela.lab') === '192.168.10.21'],
      ['El PTR de la .21 dice intranet, y el de la .20 ya no', () => has('rev', '21.' + REV, 'PTR', 'intranet.escuela.lab') && !has('rev', '20.' + REV, 'PTR', 'intranet.escuela.lab')],
      ['PC-B hace ping a intranet.escuela.lab', () => gev.has('win-ping-ok-intranet.escuela.lab')],
    ],
  },
  {
    id: 'nc5', lvl: 'INTERMEDIO', title: 'Sin Internet por nombre', th: 'tree', view: 'lab',
    setup: () => lab({ recursion: false, wan: false }),
    brief: `<p>La intranet va bien por nombre, pero ningún nombre de fuera resuelve: ni <code>www.umcc.cu</code> ni <code>www.example.com</code>. Hay <b>dos</b> problemas, y los mensajes de error te dicen cuál es cuál.</p><p>Consigue que <b>PC-A</b> resuelva <code>www.umcc.cu</code> y <b>PC-B</b> <code>www.example.com</code>.</p>`,
    hints: ['Resuelve www.umcc.cu y fíjate en el error: REFUSED no es lo mismo que SERVFAIL.', 'REFUSED: el servidor no hace recursión. Míralo en sus opciones.', 'SERVFAIL: el servidor no llega a la raíz. ¿Hay salida a Internet?'],
    checks: [
      ['El router tiene salida a Internet', () => G.S.sc.router.wan],
      ['El servidor hace recursión para la escuela', () => !!H('srv')?.srv?.recursion],
      ['PC-A resuelve www.umcc.cu', () => gev.has('okq-pc-a-www.umcc.cu')],
      ['PC-B resuelve www.example.com', () => gev.has('okq-pc-b-www.example.com')],
    ],
  },
  {
    id: 'nc6', lvl: 'AVANZADO', title: 'Tres pistas falsas', th: 'spy', view: 'term',
    setup: () =>
      lab({
        a: { search: undefined },
        b: { hosts: [['www.umcc.cu', '203.0.113.66']] },
        edit: (sc) => setRR(sc, 'fwd', 'intranet.escuela.lab', 'A', '192.168.10.200'),
      }),
    brief: `<p>Tres quejas el mismo día:</p><ul><li>En PC-B, <code>www.umcc.cu</code> abre una página rara que pide la contraseña.</li><li>Nadie llega a la intranet por nombre, aunque el nombre «existe».</li><li>En PC-A hay que escribir <code>intranet.escuela.lab</code> entero: <code>intranet</code> a secas no va.</li></ul><p>Encuentra las tres causas y arréglalas.</p>`,
    hints: ['En PC-B, nslookup www.umcc.cu y ping www.umcc.cu no dan la misma IP. ¿Qué mira ping que nslookup no mira?', 'dig intranet.escuela.lab: ¿esa IP es la de la Intranet del mapa?', 'cat /etc/resolv.conf en PC-A: ¿falta algo?'],
    checks: [
      ['El archivo hosts de PC-B ya no secuestra www.umcc.cu', () => !H('pc-b')?.hosts.some(([n]) => n === 'www.umcc.cu')],
      ['intranet.escuela.lab vuelve a apuntar a la .20', () => A('intranet.escuela.lab') === '192.168.10.20'],
      ['PC-A tiene el dominio de búsqueda escuela.lab', () => H('pc-a')?.search === 'escuela.lab'],
      ['PC-A llega a la intranet escribiendo solo intranet', () => gev.has('oktyped-pc-a-intranet-192.168.10.20')],
      ['PC-B resuelve www.umcc.cu con su IP de verdad', () => gev.has('okip-pc-b-www.umcc.cu-203.0.113.80')],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'escuela', title: 'La escuela', th: 'dns', view: 'lab', desc: 'La red de la escuela con su servidor DNS y la jerarquía de Internet: raíz, .cu, .com y sus dominios. Resuelve nombres, mueve el reloj, corta Internet…', make: school },
  { id: 'servidor', title: 'El servidor por dentro', th: 'zone', view: 'srv', desc: 'La administración del DNS: las zonas directa e inversa con sus registros, el archivo de zona, la caché y el registro de consultas.', make: school },
  { id: 'terminal', title: 'Terminal de Linux', th: 'build', view: 'term', desc: 'dig, nslookup, host, getent y los archivos resolv.conf y hosts, en PC-A. Cambia de equipo arriba: el servidor tiene rndc y sus zonas.', make: school },
  { id: 'windows', title: 'Terminal de Windows', th: 'clock', view: 'term', desc: 'nslookup, ping e ipconfig /displaydns y /flushdns en PC-B, con su caché DNS.', make: () => lab({}, { term: 'pc-b' }) },
  { id: 'sininternet', title: 'Sin Internet', th: 'broken', view: 'lab', desc: 'El router sin salida: lo de la escuela resuelve, lo de fuera da SERVFAIL. Vuelve a conectarlo en su ficha.', make: () => lab({ wan: false }) },
];
