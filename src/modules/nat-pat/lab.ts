// Módulo 17: NAT y PAT. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev } from '../../labs/nat/store.svelte';
import { works, probe, clone, send, aclPermits, ifOf, type Req, type NatNet } from '../../engine/nat';
import { net, typical, ACL_AULAS, POOL, PAT, type Opt } from '../../labs/nat/scene';

const S = (o: Opt | (() => NatNet)) => (typeof o === 'function' ? o : () => net(o));
const PCS = ['pc1', 'pc2', 'pc3', 'pc4'];
const WEB: Omit<Req, 'from'> = { dst: '203.0.113.80', proto: 'tcp', dport: 443 };
const out = (id: string, N: NatNet = G.S) => works(N, { from: id, ...WEB });
const seenAs = (id: string, N: NatNet = G.S) => probe(N, { from: id, ...WEB }).seen?.ip;
const home = (dst: string, dport: number) => works(G.S, { from: 'casa', dst, proto: 'tcp', dport });
const role = (f: string) => ifOf(G.S, f)?.role;
const hasFwd = (g: string, gp: number, l: string, lp: number) => G.S.statics.some((s) => s.global === g && s.gport === gp && s.local === l && s.lport === lp);
const ev = (re: RegExp) => [...gev].some((e) => re.test(e));
/** todos a la vez, en orden, sobre una copia */
const allAtOnce = (ids: string[]) => {
  const N = clone(G.S);
  return ids.map((id) => send(N, { from: id, ...WEB }));
};
const BROKEN: Opt = {
  roles: { g0: true, g2: true },
  acl: [{ net: '10.34.10.0', wild: '0.0.0.0' }],
  rule: PAT,
  statics: [{ proto: 'tcp', local: '10.34.1.10', lport: 8443, global: '198.51.100.2', gport: 443 }],
};

export const LESSONS: Lesson[] = [
  {
    id: 'n1', title: 'Una IP privada no vuelve', th: 'warn', view: 'lab', setup: S({ term: 'pc1' }),
    intro: `<p>Todo el campus usa direcciones <b>10.34.x.x</b>. Son <b>privadas</b> (RFC 1918): cualquiera puede usarlas dentro de su red, y por eso mismo <b>no existen en Internet</b>. Hay miles de redes 10.34.10.0 en el mundo; un router de Internet no sabría a cuál mandar.</p><p>R-Borde todavía no hace NAT. Veamos qué pasa cuando un PC del aula abre una web.</p>`,
    points: [['warn', 'Privadas: solo valen dentro.'], ['route', 'Internet no las enruta.'], ['two', 'La petición va; la respuesta, no.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>: desde <b>PC-1</b>, <b>Abrir una web</b>, y <b>Enviar</b>. Mira la cabecera del paquete y qué pasa con la respuesta.', ok: () => gev.has('send-pc1-web-443-timeout'), where: 'lab', focus: '#nsrc,#napp,#nsend' },
      { t: 'En el <b>Terminal</b> de PC-1: <code>curl ifconfig.me</code>. Se queda esperando.', ok: () => gev.has('send-pc1-web-80-timeout'), where: 'term', focus: '.sug button' },
      { t: 'Ahora al revés: desde <b>Casa del alumno</b>, en <b>A</b> escribe <code>10.34.1.10</code> (Moodle) y <b>Enviar</b>.', ok: () => gev.has('send-casa-moodle-443-timeout'), where: 'lab', focus: '#nsrc,#ndst,#nsend' },
      { t: 'Dentro sí funciona: desde <b>PC-1</b>, <b>Entrar en Moodle</b> (a <code>10.34.1.10</code>).', ok: () => gev.has('send-pc1-moodle-443-ok'), where: 'lab', focus: '#nsrc,#napp,#nsend' },
    ],
    quiz: [
      { q: '¿Por qué no vuelve la respuesta de la web a PC-1?', opts: ['Porque la web está apagada', 'Porque va a 10.34.10.11, una IP privada que Internet no sabe enrutar', 'Porque falta una ruta en R-Borde'], a: 1, why: 'La petición sale (los routers miran el destino, que es público). La respuesta va a una IP privada y el ISP la tira.' },
      { q: '¿Cuál de estas es privada?', opts: ['203.0.113.80', '172.20.5.1', '198.51.100.2'], a: 1, why: 'Privadas: 10.0.0.0/8, 172.16.0.0/12 (de 172.16 a 172.31) y 192.168.0.0/16.' },
    ],
    outro: 'Hace falta que alguien cambie la IP privada por una pública al salir. Eso es <b>NAT</b>.',
  },
  {
    id: 'n2', title: 'NAT estático: una IP para Moodle', th: 'two', view: 'panel', setup: S({ term: 'borde' }),
    intro: `<p>El ISP le ha dado al campus el bloque <code>198.51.100.0/29</code>: el router tiene la <b>.2</b> y quedan libres de la <b>.3</b> a la <b>.6</b>.</p><p>El NAT más simple es el <b>estático 1:1</b>: «<code>10.34.1.10</code> es, hacia fuera, <code>198.51.100.3</code>». Pero antes hay que decirle al router qué lado es <b>dentro</b> (inside) y cuál <b>fuera</b> (outside): solo traduce lo que cruza de uno al otro.</p>`,
    points: [['two', 'Una privada, una pública.'], ['route', 'inside y outside.'], ['route', 'Funciona en los dos sentidos.']],
    steps: [
      { t: 'En <b>NAT del router</b>, apartado 1: <b>G0/1</b> (servidores) como <b>inside</b> y <b>G0/2</b> (al ISP) como <b>outside</b>.', ok: () => role('G0/1') === 'inside' && role('G0/2') === 'outside', where: 'panel', focus: '[data-role="G0/1"],[data-role="G0/2"]' },
      { t: 'Apartado 4: tipo <b>1:1</b>, IP pública <code>198.51.100.3</code>, IP de dentro <code>10.34.1.10</code>. <b>Añadir</b>.', ok: () => G.S.statics.some((s) => s.local === '10.34.1.10' && s.global === '198.51.100.3' && s.lport == null), where: 'panel', focus: '[data-s-kind],[data-s-g],[data-s-l],[data-s-add]' },
      { t: 'En el <b>Mapa</b>: desde <b>Casa del alumno</b>, <b>Entrar en Moodle</b> a <code>198.51.100.3</code>.', ok: () => gev.has('send-casa-198.51.100.3-443-ok'), where: 'lab', focus: '#nsrc,#ndst,#nsend' },
      { t: 'En el <b>Terminal</b> de <b>Moodle</b>: <code>curl ifconfig.me</code>. Sale con su IP pública.', ok: () => gev.has('ifconfig-moodle-198.51.100.3'), where: 'term', focus: '[data-term-pick]' },
      { t: 'En <b>R-Borde (CLI)</b>: <code>enable</code> y <code>show ip nat translations</code>.', ok: () => gev.has('show-xl'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'Con <code>ip nat inside source static 10.34.1.10 198.51.100.3</code>, ¿qué pasa con lo que llega de fuera a 198.51.100.3?', opts: ['Se descarta', 'Va a 10.34.1.10, en cualquier puerto', 'Va al router'], a: 1, why: 'Un 1:1 traduce la IP entera, en los dos sentidos y con todos los puertos.' },
      { q: 'Nadie ha marcado <code>ip nat outside</code>. ¿Traduce?', opts: ['Sí, con el inside basta', 'No: solo traduce entre una interfaz inside y una outside', 'Solo la ida'], a: 1, why: 'Las dos marcas son obligatorias. Es el olvido más común.' },
    ],
    outro: 'Un 1:1 gasta una IP pública por equipo. Para 400 PC no hay tantas.',
  },
  {
    id: 'n3', title: 'NAT dinámico con un pool', th: 'lease', view: 'panel', setup: S({ roles: true, term: 'borde' }),
    intro: `<p>En lugar de asignar a mano, se le da al router un <b>pool</b> de IP públicas (<code>198.51.100.4</code> a <code>.6</code>) y una <b>ACL</b> que dice quién puede usarlas. Cuando un PC sale, el router le presta una IP libre del pool mientras la use.</p><p>Tres IP. Cuatro PC. Ya ves venir el problema.</p>`,
    points: [['lease', 'IP prestadas del pool.'], ['filter', 'La ACL dice quién.'], ['warn', 'Se agotan.']],
    steps: [
      { t: 'Apartado 2: permite <code>10.34.10.0</code> <b>/24</b> (atajo <b>aulas</b>). Fíjate en la wildcard: la máscara al revés.', ok: () => aclPermits(G.S, '10.34.10.11'), where: 'panel', focus: '[data-acl-net],[data-acl-pre],[data-acl-add]' },
      { t: 'Apartado 3: el pool <b>PUBLICAS</b> de <code>198.51.100.4</code> a <code>198.51.100.6</code>. <b>Guardar pool</b>.', ok: () => G.S.pools.length > 0, where: 'panel', focus: '[data-pool-a],[data-pool-b],[data-pool-save]' },
      { t: 'Traducir la ACL 1 con <b>el pool</b>, <b>sin overload</b>. <b>Aplicar</b>.', ok: () => !!G.S.rule?.pool && !G.S.rule.overload, where: 'panel', focus: '[data-rule-kind],[data-rule-ov],[data-rule-apply]' },
      { t: 'En el <b>Mapa</b>, que salgan <b>PC-1</b>, <b>PC-2</b> y <b>PC-3</b> (Abrir una web). Cada uno con su IP.', ok: () => ['pc1', 'pc2', 'pc3'].every((p) => gev.has(`send-${p}-web-443-ok`)), where: 'lab', focus: '#nsrc,#nsend' },
      { t: 'Y ahora <b>PC-4</b>.', ok: () => gev.has('exhausted'), where: 'lab', focus: '#nsrc,#nsend' },
    ],
    quiz: [
      { q: 'Pool de 3 IP sin overload y 4 PC queriendo salir a la vez. ¿Qué pasa?', opts: ['Comparten', 'El cuarto no sale hasta que se libere una', 'El router pide más IP al ISP'], a: 1, why: 'Sin overload, una IP pública por equipo. Cuando se acaban, los demás esperan.' },
      { q: '¿Qué wildcard corresponde a 10.34.10.0/24 en una ACL?', opts: ['255.255.255.0', '0.0.0.255', '0.0.255.255'], a: 1, why: 'La wildcard marca con 1 los bits que dan igual: la máscara al revés.' },
    ],
    outro: 'Si los equipos pudieran <b>compartir</b> la misma IP… pueden, gracias a los puertos.',
  },
  {
    id: 'n4', title: 'PAT: todos detrás de una IP', th: 'nat', view: 'panel', setup: S({ roles: true, acl: [ACL_AULAS], pools: [POOL], rule: { pool: 'PUBLICAS', overload: false }, term: 'pc2' }),
    intro: `<p>Cada conexión tiene un <b>puerto de origen</b> (el PC elige uno libre, por ejemplo 50000). Con <b>PAT</b> (Port Address Translation, en Cisco <b>overload</b>) el router traduce la IP y apunta también el puerto: así puede meter a cientos de equipos detrás de <b>una sola IP</b> y, cuando vuelve una respuesta, el puerto le dice de quién era.</p><p>Es lo que hace cualquier router de casa. Linux lo llama <b>MASQUERADE</b>.</p>`,
    points: [['nat', 'Una IP para todos.'], ['port', 'El puerto distingue.'], ['route', 'Casi todo NAT es PAT.']],
    steps: [
      { t: 'Apartado 3: traducir la ACL 1 con <b>la IP de G0/2 (PAT)</b>. <b>Aplicar</b>.', ok: () => !!G.S.rule?.iface, where: 'panel', focus: '[data-rule-kind],[data-rule-apply]' },
      { t: 'En el <b>Mapa</b>, que salga <b>PC-4</b>, el que antes se quedaba fuera.', ok: () => gev.has('send-pc4-web-443-ok'), where: 'lab', focus: '#nsrc,#nsend' },
      { t: 'En el <b>Terminal</b> de PC-2: <code>curl ifconfig.me</code>. ¿Qué IP ve Internet?', ok: () => ev(/^ifconfig-pc\d-198\.51\.100\.2$/), where: 'term', focus: '.sug button' },
      { t: 'En <b>R-Borde (CLI)</b>: <code>enable</code>, <code>show ip nat translations</code>. Misma IP de fuera, puertos distintos.', ok: () => gev.has('show-xl'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'Con PAT, ¿cómo sabe el router a qué PC devolver una respuesta?', opts: ['Por la MAC', 'Por el puerto de destino de la respuesta, que buscó en su tabla', 'Se la manda a todos'], a: 1, why: 'La respuesta llega a IP pública:puerto. La tabla dice qué IP privada:puerto era.' },
      { q: '¿Cuántas conexiones caben, en teoría, detrás de una IP con PAT?', opts: ['254', 'Unas 64 000 por protocolo y destino', 'Una'], a: 1, why: 'Los puertos son de 16 bits. En la práctica, muchos miles a la vez.' },
    ],
    outro: '¿Y si dos PC usan justo el mismo puerto de origen?',
  },
  {
    id: 'n5', title: 'Puertos que chocan', th: 'shake', view: 'lab', setup: S(() => typical({ term: 'borde' })),
    intro: `<p>Cada PC elige su puerto de origen sin saber nada de los demás. Si PC-1 y PC-2 usan los dos el <b>50000</b> hacia la misma web, el router no puede ponerles a los dos <code>198.51.100.2:50000</code>: no sabría distinguir las respuestas.</p><p>Lo que hace es intentar conservar el puerto y, si ya está cogido, <b>darle otro</b> al segundo.</p>`,
    points: [['shake', 'Mismo puerto, dos PC.'], ['port', 'El router cambia uno.'], ['seq', 'La tabla lo recuerda.']],
    steps: [
      { t: 'Desde <b>PC-1</b>, Abrir una web con <b>Puerto de origen</b> <code>50000</code>.', ok: () => gev.has('sport-pc1-50000') && gev.has('send-pc1-web-443-ok'), where: 'lab', focus: '#nsrc,#nsport,#nsend' },
      { t: 'Desde <b>PC-2</b>, lo mismo: puerto de origen <code>50000</code>. Mira la tarjeta del router.', ok: () => gev.has('sport-pc2-50000') && gev.has('pat-collision'), where: 'lab', focus: '#nsrc,#nsport,#nsend' },
      { t: 'Y <b>PC-3</b>, también con el 50000.', ok: () => gev.has('sport-pc3-50000') && gev.has('send-pc3-web-443-ok'), where: 'lab', focus: '#nsrc,#nsend' },
      { t: 'En el <b>Terminal</b>: <code>enable</code>, <code>show ip nat translations</code>. Tres PC, tres puertos públicos.', ok: () => gev.has('show-xl'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: 'PC-1 ya tiene 198.51.100.2:50000. PC-2 sale también desde el 50000. ¿Qué hace el router?', opts: ['Rechaza a PC-2', 'Le da otro puerto público a PC-2', 'Los dos comparten el 50000'], a: 1, why: 'Cada fila de la tabla tiene que ser única para poder devolver las respuestas.' },
      { q: 'La web ve las dos conexiones. ¿Desde dónde?', opts: ['Desde 10.34.10.11 y 10.34.10.12', 'Desde 198.51.100.2, con dos puertos distintos', 'Desde el ISP'], a: 1, why: 'Fuera solo existe la IP pública del router.' },
    ],
    outro: 'Cada fila de la tabla ocupa memoria. ¿Cuánto duran?',
  },
  {
    id: 'n6', title: 'La tabla y sus tiempos', th: 'clock', view: 'lab', setup: S(() => typical({ term: 'borde' })),
    intro: `<p>Las traducciones dinámicas <b>caducan</b>. Una conexión TCP avisa cuando termina (FIN), y el router la borra poco después. Pero un ping o una consulta DNS (UDP) no avisan de nada: el router no sabe si va a llegar algo más, así que espera un tiempo.</p><p>En un Cisco, por defecto: ICMP 60 s, UDP 300 s, TCP cerrada unos 60 s y TCP abierta 24 h.</p>`,
    points: [['clock', 'Cada fila caduca.'], ['udp', 'UDP: por tiempo.'], ['fin', 'TCP: al cerrar.']],
    steps: [
      { t: 'Desde <b>PC-1</b>, un <b>Ping</b>.', ok: () => gev.has('send-pc1-web-icmp-ok'), where: 'lab', focus: '#napp,#nsend' },
      { t: 'Desde <b>PC-1</b>, una <b>Consulta DNS</b>. Mira la tabla del mapa: dos filas.', ok: () => gev.has('send-pc1-dns-53-ok'), where: 'lab', focus: '#napp,#nsend' },
      { t: 'Pulsa <b>Esperar 1 min</b>. ¿Cuál desaparece?', ok: () => gev.has('tick-60') && gev.has('expired'), where: 'lab', focus: '[data-wait="60"]' },
      { t: 'Y <b>Esperar 5 min</b>: la del DNS también caduca.', ok: () => gev.has('tick-300') && G.S.xl.every((x) => x.proto !== 'udp'), where: 'lab', focus: '[data-wait="300"]' },
    ],
    quiz: [
      { q: '¿Por qué una traducción UDP caduca por tiempo y no al terminar?', opts: ['Porque UDP no tiene puertos', 'Porque UDP no avisa de cuándo termina', 'Porque es más rápido'], a: 1, why: 'Sin conexión no hay FIN. El router solo puede esperar.' },
      { q: 'Una sesión SSH abierta toda la tarde sin escribir nada. ¿Se cae por el NAT?', opts: ['Sí, al minuto', 'No con el valor por defecto (24 h); en routers con valores cortos, sí', 'Siempre a los 5 min'], a: 1, why: 'Por eso ssh tiene keepalive: mantiene viva la fila del NAT.' },
    ],
    outro: 'La tabla tiene otra consecuencia: lo que no está en ella no entra.',
  },
  {
    id: 'n7', title: 'Solo vuelve lo que alguien pidió', th: 'guard', view: 'lab', setup: S(() => typical({ term: 'casa' })),
    intro: `<p>Cuando algo llega de fuera a <code>198.51.100.2</code>, el router busca en su tabla <b>una conexión que alguien de dentro empezó</b>. Si no hay ninguna, no sabe a cuál de los 400 equipos dárselo, y lo tira.</p><p>Por eso el NAT <b>parece</b> un firewall: desde Internet no se puede abrir una conexión hacia dentro. Pero ojo, no es su trabajo: es un efecto secundario.</p>`,
    points: [['guard', 'Sin fila, no entra.'], ['listen', 'Dentro pide, fuera contesta.'], ['warn', 'No es un firewall.']],
    steps: [
      { t: 'Desde <b>PC-1</b>, Abrir una web con puerto de origen <code>50000</code>.', ok: () => gev.has('sport-pc1-50000') && gev.has('send-pc1-web-443-ok'), where: 'lab', focus: '#nsrc,#nsport,#nsend' },
      { t: 'Desde <b>Casa del alumno</b>, a <code>198.51.100.2</code> puerto <code>50000</code>: el mismo que tiene PC-1 en la tabla.', ok: () => gev.has('send-casa-198.51.100.2-50000-timeout'), where: 'lab', focus: '#nsrc,#ndport,#nsend' },
      { t: 'Y desde Casa, <b>Entrar en Moodle</b> (puerto 443).', ok: () => gev.has('send-casa-198.51.100.2-443-timeout'), where: 'lab', focus: '#napp,#nsend' },
    ],
    quiz: [
      { q: 'La tabla tiene <code>198.51.100.2:50000 ↔ 10.34.10.11:50000</code> hacia 203.0.113.80:443. Llega algo de 192.0.2.50 al puerto 50000. ¿Pasa?', opts: ['Sí, va a PC-1', 'No: la fila es para las respuestas de 203.0.113.80:443', 'Va a todos los PC'], a: 1, why: 'Un Cisco guarda también el otro extremo. Solo pasa lo que viene de quien se contactó.' },
      { q: '¿El NAT sustituye al firewall?', opts: ['Sí', 'No: bloquea por casualidad lo entrante, pero no filtra lo saliente ni protege lo que publicas', 'Solo con PAT'], a: 1, why: 'Para filtrar se usa un firewall (módulo 20). Y con IPv6, sin NAT, se nota enseguida.' },
    ],
    outro: '¿Y si queremos que desde casa <b>sí</b> se llegue a Moodle?',
  },
  {
    id: 'n8', title: 'Abrir un puerto', th: 'port', view: 'panel', setup: S(() => typical({ term: 'casa' })),
    intro: `<p>Una <b>redirección de puerto</b> (port forwarding, o DNAT) es un estático con puerto: «lo que llegue a <code>198.51.100.2:443</code> por TCP, mándalo a <code>10.34.1.10:443</code>». El resto de puertos de esa IP siguen como estaban.</p><p>El puerto de fuera y el de dentro pueden ser distintos: SSH en el 2222 público y el 22 de Moodle.</p>`,
    points: [['port', 'IP y puerto públicos.'], ['route', 'A una IP y puerto de dentro.'], ['guard', 'Solo lo que abras.']],
    steps: [
      { t: 'En <b>NAT del router</b>, apartado 4: <b>redirigir un puerto TCP</b>, <code>198.51.100.2</code> puerto <code>443</code> → <code>10.34.1.10</code> puerto <code>443</code>.', ok: () => hasFwd('198.51.100.2', 443, '10.34.1.10', 443), where: 'panel', focus: '[data-s-kind],[data-s-g],[data-s-gp],[data-s-l],[data-s-lp],[data-s-add]' },
      { t: 'En el <b>Mapa</b>, desde <b>Casa del alumno</b>, <b>Entrar en Moodle</b>.', ok: () => gev.has('send-casa-198.51.100.2-443-ok'), where: 'lab', focus: '#nsrc,#nsend' },
      { t: 'Otra: público <code>2222</code> → Moodle <code>22</code>.', ok: () => hasFwd('198.51.100.2', 2222, '10.34.1.10', 22), where: 'panel', focus: '[data-s-gp],[data-s-lp],[data-s-add]' },
      { t: 'En el <b>Terminal</b> de la casa: <code>ssh -p 2222 root@198.51.100.2</code>.', ok: () => gev.has('ssh-ok-casa-2222'), where: 'term', focus: '.sug button' },
      { t: 'El 22 público no está abierto: <code>nc -vz 198.51.100.2 22</code>.', ok: () => gev.has('send-casa-198.51.100.2-22-timeout'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: 'Con <code>ip nat inside source static tcp 10.34.1.10 22 198.51.100.2 2222</code>, ¿a qué te conectas desde fuera?', opts: ['198.51.100.2 puerto 22', '198.51.100.2 puerto 2222', '10.34.1.10 puerto 22'], a: 1, why: 'Fuera se ve IP global y puerto global. El router los cambia por los de dentro.' },
      { q: 'Moodle contesta desde 10.34.1.10:443. ¿Qué ve el de casa?', opts: ['10.34.1.10:443', '198.51.100.2:443', '192.0.2.50'], a: 1, why: 'A la vuelta el router deshace la traducción: el origen vuelve a ser la IP y el puerto públicos.' },
    ],
    outro: 'Hasta ahora la ACL lo dejaba pasar todo. ¿Qué pasa si se queda corta?',
  },
  {
    id: 'n9', title: 'La ACL decide', th: 'filter', view: 'panel', setup: S({ roles: true, acl: [ACL_AULAS], rule: PAT, term: 'borde' }),
    intro: `<p>El PAT está puesto y las aulas navegan. Pero Moodle tiene que descargar actualizaciones y no puede. El router solo traduce a quien la <b>access-list 1</b> permite, y el que no está sale con su IP privada… y ya sabes cómo acaba.</p>`,
    points: [['filter', 'La ACL elige quién.'], ['warn', 'Fuera de la ACL: sin traducir.'], ['mask', 'Resumir con wildcard.']],
    steps: [
      { t: 'En el <b>Mapa</b>, desde <b>Moodle</b>, <b>Abrir una web</b>.', ok: () => gev.has('send-moodle-web-443-timeout'), where: 'lab', focus: '#nsrc,#nsend' },
      { t: 'En el <b>Terminal</b> de R-Borde: <code>enable</code> y <code>show access-lists</code>.', ok: () => gev.has('show-acl'), where: 'term', focus: '.sug button' },
      { t: 'Arréglalo: permite también <code>10.34.1.0/24</code>, o todo el campus <code>10.34.0.0 0.0.255.255</code>.', ok: () => aclPermits(G.S, '10.34.1.10'), where: 'panel', focus: '[data-acl-net],[data-acl-add]' },
      { t: 'Desde <b>Moodle</b>, otra vez <b>Abrir una web</b>.', ok: () => gev.has('send-moodle-web-443-ok'), where: 'lab', focus: '#nsrc,#nsend' },
    ],
    quiz: [
      { q: '<code>access-list 1 permit 10.34.0.0 0.0.255.255</code> incluye…', opts: ['Solo 10.34.0.0', 'Todo 10.34.x.x', 'Todo 10.x.x.x'], a: 1, why: 'La wildcard 0.0.255.255 deja libres los dos últimos bytes.' },
      { q: 'Un equipo no está en la ACL del NAT. ¿Qué le pasa al salir?', opts: ['El router lo bloquea', 'Sale sin traducir, con su IP privada, y la respuesta se pierde', 'Usa la IP del router igualmente'], a: 1, why: 'La ACL del NAT no filtra: solo elige a quién traducir.' },
    ],
    outro: 'Último paso: arreglar un NAT que no funciona con las herramientas del router.',
  },
  {
    id: 'n10', title: 'Diagnóstico', th: 'scan', view: 'term', setup: S(() => typical({ roles: { g0: true, g1: true }, term: 'pc1' })),
    intro: `<p>Llamada del aula: «No hay Internet». Alguien tocó R-Borde. La configuración de NAT parece completa: ACL, regla con overload…</p><p>El método: probar desde un PC, mirar <code>show ip nat statistics</code> (¿qué interfaces son inside y outside? ¿hay aciertos?) y usar <code>debug ip nat</code> para ver si traduce.</p>`,
    points: [['scan', 'Probar.'], ['sum', 'statistics.'], ['spy', 'debug.']],
    steps: [
      { t: 'En el terminal de <b>PC-1</b>: <code>curl ifconfig.me</code>.', ok: () => gev.has('send-pc1-web-80-timeout'), where: 'term', focus: '.sug button' },
      { t: 'Cambia a <b>R-Borde (CLI)</b>: <code>enable</code> y <code>show ip nat statistics</code>. Mira las <b>Outside interfaces</b>.', ok: () => gev.has('show-stats'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Arréglalo: <code>configure terminal</code>, <code>interface g0/2</code>, <code>ip nat outside</code>, <code>end</code>.', ok: () => role('G0/2') === 'outside', where: 'term', focus: '.sug button' },
      { t: '<code>debug ip nat</code>, vuelve a PC-1, repite <code>curl ifconfig.me</code> y vuelve a R-Borde: cualquier orden muestra los mensajes.', ok: () => gev.has('debug-on') && gev.has('send-pc1-web-80-ok'), where: 'term', focus: '[data-term-pick]' },
    ],
    quiz: [
      { q: 'En <code>show ip nat statistics</code> los Hits no suben al navegar. ¿Qué es lo primero a mirar?', opts: ['El DNS', 'Las interfaces inside y outside, y la ACL', 'El cable'], a: 1, why: 'Sin las dos marcas o sin el equipo en la ACL, el router ni lo intenta.' },
      { q: 'Desde un PC del aula, <code>https://198.51.100.2</code> (la redirección a Moodle) no carga, pero desde casa sí. ¿Por qué?', opts: ['Moodle está caído', 'El router no traduce de dentro a dentro (hairpin): desde dentro hay que usar la IP privada o un DNS interno', 'Falta la ACL'], a: 1, why: 'Es el NAT loopback o hairpin. Muchos routers no lo hacen; la solución habitual es DNS partido.' },
    ],
    outro: 'Inside, outside, ACL, regla, estáticos y tabla. Con eso se monta (y se arregla) el NAT de casi cualquier red.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Internet para el campus', th: 'nat', view: 'panel',
    brief: '<p>R-Borde no tiene nada de NAT. Haz que <b>los cuatro PC y Moodle</b> salgan a Internet, todos con la <b>IP del router</b>, <code>198.51.100.2</code>.</p>',
    hints: ['Primero inside y outside en las tres interfaces que toquen.', 'Una ACL que incluya aulas y servidores: 10.34.0.0 0.0.255.255.', 'La regla: la IP de G0/2 con overload.'],
    setup: S({}),
    checks: [
      ['Los cuatro PC salen', () => PCS.every((p) => out(p))],
      ['Moodle sale', () => out('moodle')],
      ['Todos con 198.51.100.2', () => [...PCS, 'moodle'].every((p) => seenAs(p) === '198.51.100.2')],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Moodle desde casa', th: 'port', view: 'panel',
    brief: '<p>El campus navega con PAT. Ahora los alumnos tienen que entrar en Moodle desde casa por <code>198.51.100.2</code>, en <b>https</b> y en <b>http</b>, sin romper lo que ya funciona.</p>',
    hints: ['Dos redirecciones de puerto TCP.', '443 → 10.34.1.10:443 y 80 → 10.34.1.10:80.'],
    setup: S(() => typical()),
    checks: [
      ['Desde casa, https a 198.51.100.2', () => home('198.51.100.2', 443)],
      ['Desde casa, http a 198.51.100.2', () => home('198.51.100.2', 80)],
      ['Los PC siguen saliendo', () => PCS.every((p) => out(p))],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'SSH sin el 22', th: 'guard', view: 'panel',
    brief: '<p>El administrador quiere entrar por SSH a Moodle desde casa, pero el puerto 22 público recibe miles de intentos de robots al día. Publica el SSH en el <b>2222</b>, y que el <b>22</b> público siga cerrado.</p>',
    hints: ['Una redirección con puertos distintos fuera y dentro.', 'Público 2222 → 10.34.1.10:22.'],
    setup: S(() => typical()),
    checks: [
      ['Desde casa, SSH a 198.51.100.2:2222', () => home('198.51.100.2', 2222)],
      ['El 22 público no responde', () => !home('198.51.100.2', 22)],
      ['Los PC siguen saliendo', () => PCS.every((p) => out(p))],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Sin puertos de más', th: 'guard', view: 'panel',
    brief: '<p>Moodle tiene un NAT estático 1:1 con <code>198.51.100.3</code>: desde Internet se llega a <b>todos</b> sus puertos, incluido MySQL (3306). Deja abiertos en <code>198.51.100.3</code> solo <b>http y https</b>, y que Moodle siga saliendo a Internet.</p>',
    hints: ['Un 1:1 abre la IP entera. Hay que cambiarlo por redirecciones de puerto.', 'Las redirecciones pueden usar 198.51.100.3, no solo la del router.', 'Sin el 1:1, Moodle sale por el PAT: ¿está en la ACL?'],
    setup: S({ roles: true, acl: [ACL_AULAS], rule: PAT, statics: [{ local: '10.34.1.10', global: '198.51.100.3' }] }),
    checks: [
      ['https a 198.51.100.3', () => home('198.51.100.3', 443)],
      ['http a 198.51.100.3', () => home('198.51.100.3', 80)],
      ['MySQL (3306) cerrado', () => !home('198.51.100.3', 3306)],
      ['SSH (22) cerrado', () => !home('198.51.100.3', 22)],
      ['Moodle sale a Internet', () => out('moodle')],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Tres averías', th: 'scan', view: 'term',
    brief: '<p>Lunes por la mañana: ni las aulas navegan, ni Moodle sale, ni se llega a Moodle desde casa. Hay <b>tres</b> errores en el NAT de R-Borde. Encuéntralos con <code>show ip nat statistics</code>, <code>show access-lists</code> y <code>show running-config | include nat</code>.</p>',
    hints: ['Mira qué interfaces son inside.', 'Una wildcard 0.0.0.0 es un solo equipo.', 'Moodle escucha https en el 443, no en el 8443.'],
    setup: S(BROKEN),
    checks: [
      ['Los cuatro PC salen', () => PCS.every((p) => out(p))],
      ['Moodle sale', () => out('moodle')],
      ['Desde casa, https a 198.51.100.2', () => home('198.51.100.2', 443)],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'El pool justo', th: 'lease', view: 'panel',
    brief: '<p>El ISP pide que la IP del router (<code>.2</code>) no se use para navegar. Las aulas tienen que salir con el pool <code>198.51.100.4</code> a <code>.6</code>, <b>los cuatro PC a la vez</b>. Moodle, con su propia IP, <code>198.51.100.3</code>, para todo: para salir y para que se llegue a él desde casa.</p>',
    hints: ['Tres IP y cuatro PC a la vez: hace falta overload sobre el pool.', 'Moodle: un 1:1 con la .3.', 'Inside y outside, ACL de las aulas.'],
    setup: S({}),
    checks: [
      ['Los cuatro PC salen a la vez', () => allAtOnce(PCS).every((t) => t.res === 'ok')],
      ['Ninguno con 198.51.100.2', () => allAtOnce(PCS).every((t) => !!t.seen && ['198.51.100.4', '198.51.100.5', '198.51.100.6'].includes(t.seen.ip))],
      ['Moodle sale como 198.51.100.3', () => seenAs('moodle') === '198.51.100.3'],
      ['Desde casa, https a 198.51.100.3', () => home('198.51.100.3', 443)],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'El borde completo', th: 'build', view: 'term',
    brief: '<p>Monta el NAT del campus desde cero, con la CLI si te atreves. Todos salen con la IP del router; desde casa se llega a Moodle por <b>http</b>, <b>https</b> y <b>SSH en el 2222</b>; y nada más está abierto.</p>',
    hints: ['inside en G0/0 y G0/1, outside en G0/2.', 'access-list 1 permit 10.34.0.0 0.0.255.255 e ip nat inside source list 1 interface g0/2 overload.', 'Tres ip nat inside source static tcp …'],
    setup: S({}),
    checks: [
      ['Todos salen con 198.51.100.2', () => [...PCS, 'moodle'].every((p) => seenAs(p) === '198.51.100.2')],
      ['Desde casa: http, https y SSH 2222', () => home('198.51.100.2', 80) && home('198.51.100.2', 443) && home('198.51.100.2', 2222)],
      ['Cerrados: 22 y 3306', () => !home('198.51.100.2', 22) && !home('198.51.100.2', 3306)],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'sin-nat', title: 'Sin NAT', th: 'warn', desc: 'El router sin nada de NAT. Mira cómo se pierden las respuestas a las IP privadas.', make: S({}) },
  { id: 'pat', title: 'PAT para todos', th: 'nat', desc: 'Lo típico: todo el campus sale con la IP del router. Mira la tabla con los puertos.', make: S(() => typical()) },
  { id: 'estatico', title: 'Moodle con IP propia', th: 'two', desc: 'Un estático 1:1: Moodle es 198.51.100.3 hacia fuera, en los dos sentidos y en todos los puertos.', make: S({ roles: true, statics: [{ local: '10.34.1.10', global: '198.51.100.3' }] }) },
  { id: 'pool', title: 'Pool sin overload', th: 'lease', desc: 'Tres IP públicas para cuatro PC. Haz salir a los cuatro y espera a que caduquen.', make: S({ roles: true, acl: [ACL_AULAS], pools: [POOL], rule: { pool: 'PUBLICAS', overload: false } }) },
  {
    id: 'puertos', title: 'Moodle publicado', th: 'port', desc: 'PAT y tres redirecciones: http, https y SSH en el 2222. Prueba desde la casa.',
    make: S(() => typical({ statics: [{ proto: 'tcp', local: '10.34.1.10', lport: 443, global: '198.51.100.2', gport: 443 }, { proto: 'tcp', local: '10.34.1.10', lport: 80, global: '198.51.100.2', gport: 80 }, { proto: 'tcp', local: '10.34.1.10', lport: 22, global: '198.51.100.2', gport: 2222 }] })),
  },
  { id: 'rota', title: 'Tres averías', th: 'scan', view: 'term', desc: 'Una interfaz sin marcar, una ACL que no incluye a nadie y una redirección al puerto equivocado.', make: S(BROKEN) },
];
