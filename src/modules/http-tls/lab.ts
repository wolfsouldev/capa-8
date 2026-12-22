// Módulo 18: HTTP y TLS. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, siteOk } from '../../labs/web/store.svelte';
import { clone, fetch, tick, httpsOk, upgrades, loginFrom, visit } from '../../engine/web';
import { net, good, basic, site, cert, LE_BOTH, LE_M, MOODLE, NOTAS, N_UP, type Opt } from '../../labs/web/scene';
import type { WebNet } from '../../engine/web';

const S = (o: Opt | (() => WebNet)) => (typeof o === 'function' ? o : () => net(o));
const BOTH = [MOODLE, NOTAS];
/** después de la primera visita por https, ¿el navegador ya ni intenta http? */
function hstsWorks(host: string) {
  const C = clone(G.S);
  fetch(C, { url: `https://${host}/`, agent: 'browser' });
  const t = fetch(C, { url: `http://${host}/`, agent: 'browser' });
  return t.hops[0]?.steps[0]?.k === 'hsts' && t.res === 'ok';
}
/** ¿sigue todo válido dentro de unos días? */
function laterOk(days: number) {
  const C = clone(G.S);
  tick(C, days);
  return BOTH.every((h) => httpsOk(C, h));
}
const BROKEN: Opt = {
  l443: true,
  redirect: true,
  sites: [site(MOODLE, 'le-1', '10.34.1.10:80'), site(NOTAS, null)],
  certs: [cert('le-1', 'le', BOTH, -100, -10)],
};
const UMCC_CA: Opt = { l443: true, sites: [site(MOODLE, 'ca-1'), site(NOTAS, 'ca-1')], certs: [cert('ca-1', 'umcc', BOTH, -10, 355)] };

export const LESSONS: Lesson[] = [
  {
    id: 'h1', title: 'Una petición HTTP', th: 'web', view: 'browser', setup: S({}),
    intro: `<p>Abrir una web es una conversación de texto. El navegador manda una <b>petición</b>: un método (<code>GET</code>), una ruta (<code>/</code>) y unas <b>cabeceras</b>, entre ellas <code>Host</code>, el nombre del sitio. El servidor contesta con un <b>código</b> (<code>200 OK</code>, <code>404 Not Found</code>…), sus cabeceras y el contenido.</p><p>En la URL <code>http://moodle.umcc.cu/my</code>: <code>http</code> es el protocolo, <code>moodle.umcc.cu</code> el nombre (el DNS lo convierte en IP) y <code>/my</code> la ruta. El puerto, si no se escribe, es el 80.</p>`,
    points: [['web', 'Petición y respuesta.'], ['seq', 'Método, ruta, cabeceras.'], ['sum', '200, 301, 404, 502.']],
    steps: [
      { t: 'En el <b>Navegador</b>, pulsa el marcador <code>http://moodle.umcc.cu</code>.', ok: () => gev.has('nav-http-moodle.umcc.cu-ok'), where: 'browser', focus: '[data-bm="http://moodle.umcc.cu/"]' },
      { t: 'Abajo, en <b>Red</b>, pulsa la petición y mira sus cabeceras: <code>Host</code> en la petición, <code>Content-Type</code> y <code>Server</code> en la respuesta.', ok: () => gev.has('dev-sel'), where: 'browser', focus: '[data-hop]' },
      { t: 'Escribe en la barra <code>http://moodle.umcc.cu/nada</code> y pulsa <b>Ir</b>. ¿Qué código contesta?', ok: () => gev.has('status-404'), where: 'browser', focus: '[data-url],[data-go]' },
      { t: 'Lo mismo desde el <b>Terminal</b>: <code>curl -v http://moodle.umcc.cu</code>. <code>&gt;</code> es lo que manda curl; <code>&lt;</code>, lo que contesta el servidor.', ok: () => gev.has('cmd-curl-v'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: '¿Para qué sirve la cabecera <code>Host</code>?', opts: ['Dice la IP del cliente', 'Dice qué sitio quieres: un mismo servidor puede tener muchos', 'Es la contraseña'], a: 1, why: 'Varios sitios comparten IP. El servidor elige por el Host (lo verás en la lección 9).' },
      { q: 'La página no existe. ¿Qué código contesta el servidor?', opts: ['200', '404', '502'], a: 1, why: '4xx: el error es de lo que pediste. 5xx: el fallo es del servidor.' },
    ],
    outro: 'Todo eso viaja como texto. ¿Quién más puede leerlo?',
  },
  {
    id: 'h2', title: 'El espía del café', th: 'spy', view: 'lab', setup: S({ term: 'espia' }),
    intro: `<p>Ana está en el <b>Wi-Fi abierto</b> de un café. En la mesa de al lado, alguien con un portátil captura todo lo que pasa por el aire. Con http, la petición viaja tal cual: el espía lee la ruta, las cabeceras… y el formulario de entrar, con la contraseña.</p><p>Y hay algo peor que la contraseña: la <b>cookie de sesión</b>. Después de entrar, el servidor le da a Ana una cookie (<code>MoodleSession</code>) y el navegador la manda en cada petición. Quien la tenga, es Ana.</p>`,
    points: [['spy', 'Wi-Fi abierto: todos oyen.'], ['warn', 'http: texto legible.'], ['mask', 'La cookie es la llave.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, con <code>http://moodle.umcc.cu/</code>, pulsa <b>Entrar con usuario</b>. Mira el sobre rojo y la caja del espía.', ok: () => gev.has('login-ok-http'), where: 'lab', focus: '#wurl,#wlogin' },
      { t: 'En el <b>Terminal</b> del espía: <code>tcpdump port 80</code>. Las líneas rojas son la contraseña y la cookie.', ok: () => gev.has('tcpdump-secret'), where: 'term', focus: '.sug button' },
      { t: 'En el <b>Navegador</b>, abre <code>http://moodle.umcc.cu/my</code>: entras sin escribir la contraseña. Es la cookie, y el espía también la tiene.', ok: () => gev.has('page-m-my-at-moodle.umcc.cu') && gev.has('nav-http-moodle.umcc.cu-ok'), where: 'browser', focus: '[data-url],[data-go]' },
    ],
    quiz: [
      { q: 'En un Wi-Fi abierto, ¿qué ve el espía de una web por http?', opts: ['Solo la IP', 'Todo: la ruta, las cabeceras, el formulario y las cookies', 'Nada, el Wi-Fi lo cifra'], a: 1, why: 'Sin TLS, HTTP es texto plano de punta a punta.' },
      { q: 'El espía tiene la cookie de sesión de Ana. ¿Qué puede hacer?', opts: ['Nada sin la contraseña', 'Mandarla en sus peticiones y entrar como Ana', 'Solo ver su nombre'], a: 1, why: 'Se llama secuestro de sesión. Por eso las cookies llevan Secure: solo viajan por https.' },
    ],
    outro: 'Hace falta cifrar, y saber con quién se habla. Eso es TLS.',
  },
  {
    id: 'h3', title: 'https y el candado', th: 'lock', view: 'lab', setup: S(() => basic({ term: 'alumno' })),
    intro: `<p><b>https</b> es HTTP dentro de <b>TLS</b>. Antes de mandar nada, el navegador y el servidor hacen el <b>handshake</b>: el navegador dice qué nombre busca (SNI), el servidor le enseña su <b>certificado</b> y entre los dos acuerdan una clave que el espía no puede calcular aunque lo vea todo.</p><p>El certificado dice «esta clave es de <code>moodle.umcc.cu</code>», y lo firma una <b>autoridad de certificación</b> (CA) en la que el navegador confía: aquí, Let's Encrypt.</p>`,
    points: [['lock', 'Cifrado.'], ['cert', 'Sabes con quién hablas.'], ['guard', 'Nadie lo cambia por el camino.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, escribe <code>https://moodle.umcc.cu/</code> y pulsa <b>Abrir</b>. Mira el handshake: ClientHello con el SNI, el certificado de vuelta.', ok: () => gev.has('nav-clean-https-moodle.umcc.cu'), where: 'lab', focus: '#wurl,#wgo' },
      { t: 'Ahora <b>Entrar con usuario</b> por https. ¿Qué ve el espía esta vez?', ok: () => gev.has('login-ok-https'), where: 'lab', focus: '#wlogin' },
      { t: 'En el <b>Navegador</b>, pulsa el <b>candado</b>: quién lo firma, para qué nombres y hasta cuándo.', ok: () => gev.has('cert-view'), where: 'browser', focus: '[data-lock]' },
      { t: 'En el <b>Terminal</b>: <code>openssl s_client -connect moodle.umcc.cu:443</code>. Ahí está la cadena: el certificado, R11 y la raíz.', ok: () => gev.has('cmd-openssl'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: 'Con https, ¿qué sigue viendo el espía?', opts: ['La contraseña', 'A qué IP va, el nombre del SNI, cuánto y cuándo', 'Nada en absoluto'], a: 1, why: 'El contenido va cifrado, pero los metadatos no. El SNI (el nombre) va en claro.' },
      { q: '¿Qué garantiza el certificado?', opts: ['Que la web es honrada', 'Que la clave es de ese nombre, según una CA en la que confías', 'Que el servidor no tiene virus'], a: 1, why: 'Una web de estafa también puede tener candado. El certificado solo dice de quién es el nombre.' },
    ],
    outro: 'Pero si Ana escribe solo <code>moodle.umcc.cu</code>, o sigue un enlace viejo con http, sigue entrando sin cifrar.',
  },
  {
    id: 'h4', title: 'Siempre https', th: 'guard', view: 'panel', setup: S(() => basic({ term: 'alumno' })),
    intro: `<p>El certificado ya está, pero el puerto 80 sigue sirviendo Moodle por http. Dos piezas lo cierran:</p><p>1. Una <b>redirección 301</b>: lo que llegue al 80 contesta «vete a <code>https://…</code>».<br>2. <b>HSTS</b> (<code>Strict-Transport-Security</code>): una cabecera que hace que el navegador recuerde, durante un año, que a este sitio solo se entra por https. Las siguientes veces, ni siquiera intenta http.</p>`,
    points: [['route', '301 a https.'], ['clock', 'HSTS: lo recuerda.'], ['guard', 'Ni un byte en claro.']],
    steps: [
      { t: 'En el <b>Navegador</b>, abre el marcador <code>http://moodle.umcc.cu</code>: sigue entrando sin candado.', ok: () => gev.has('nav-http-moodle.umcc.cu-ok'), where: 'browser', focus: '[data-bm="http://moodle.umcc.cu/"]' },
      { t: 'En <b>Proxy</b>, apartado 1: marca <b>redirigir a https</b>.', ok: () => G.S.proxy.redirect, where: 'panel', focus: '[data-redirect]' },
      { t: 'Abre otra vez <code>http://moodle.umcc.cu</code>. En <b>Red</b> verás dos peticiones: el 301 y la de https.', ok: () => gev.has('redir-301') && gev.has('nav-clean-https-moodle.umcc.cu'), where: 'browser', focus: '[data-bm="http://moodle.umcc.cu/"]' },
      { t: 'En <b>Proxy</b>, marca <b>HSTS</b>.', ok: () => G.S.proxy.hsts, where: 'panel', focus: '[data-hsts]' },
      { t: 'Abre <code>http://moodle.umcc.cu</code> dos veces. La segunda, la primera petición es <b>307 HSTS</b>: el navegador cambió solo a https.', ok: () => gev.has('hsts-upgrade'), where: 'browser', focus: '[data-bm="http://moodle.umcc.cu/"]' },
    ],
    quiz: [
      { q: 'Con solo la redirección 301, ¿qué viaja en claro la primera vez?', opts: ['Nada', 'La primera petición http (y su cookie, si la manda)', 'Todo'], a: 1, why: 'El 301 llega después de que la petición haya salido. HSTS evita incluso eso.' },
      { q: 'Con HSTS, el certificado caduca. ¿Puede Ana saltarse el aviso?', opts: ['Sí, con «Continuar»', 'No: el navegador no deja seguir', 'Solo en el móvil'], a: 1, why: 'HSTS quita el botón. Es a propósito: si el certificado no vale, puede ser un ataque.' },
    ],
    outro: 'Ahora, ¿y la web de notas? Usa la misma IP…',
  },
  {
    id: 'h5', title: 'Un certificado para cada nombre', th: 'cert', view: 'browser', setup: S({ l443: true, sites: [site(MOODLE, 'le-1'), site(NOTAS)], certs: [LE_M], term: 'proxy' }),
    intro: `<p>Moodle y Notas están en la misma IP. En el handshake, el navegador dice qué nombre busca (<b>SNI</b>) y el proxy elige qué certificado enseñar. El certificado lleva una lista de nombres (<b>SAN</b>, Subject Alternative Names) y el navegador exige que el que escribiste esté en ella.</p><p>Ahora mismo solo hay certificado para <code>moodle.umcc.cu</code>.</p>`,
    points: [['cert', 'SAN: la lista de nombres.'], ['two', 'SNI: el que buscas.'], ['warn', 'Si no está: aviso.']],
    steps: [
      { t: 'Abre <code>https://notas.umcc.cu</code> (marcador).', ok: () => gev.has('tlserr-name-notas.umcc.cu'), where: 'browser', focus: '[data-bm="https://notas.umcc.cu/"]' },
      { t: 'Pulsa la pestaña <b>Certificado</b>: ¿para qué nombres es el que te ha dado?', ok: () => gev.has('cert-view'), where: 'browser', focus: '[data-dev-tab="cert"]' },
      { t: 'En <b>Proxy</b>, apartado 3: pide a <b>Let\'s Encrypt</b> uno para <code>moodle.umcc.cu, notas.umcc.cu</code>. Se pone solo en los dos sitios.', ok: () => siteOk(NOTAS), where: 'panel', focus: '[data-cert-names],[data-cert-kind],[data-cert-new]' },
      { t: 'Vuelve a abrir <code>https://notas.umcc.cu</code>.', ok: () => gev.has('nav-clean-https-notas.umcc.cu'), where: 'browser', focus: '[data-bm="https://notas.umcc.cu/"]' },
    ],
    quiz: [
      { q: 'Certificado para <code>moodle.umcc.cu</code>. Entras en <code>https://umcc.cu</code>. ¿Qué pasa?', opts: ['Funciona: es el mismo dominio', 'Aviso: ese nombre no está en el certificado', 'Te lleva a Moodle'], a: 1, why: 'El nombre tiene que coincidir exacto, o con un comodín (*.umcc.cu cubre un nivel).' },
      { q: '¿Para qué sirve el SNI?', opts: ['Para cifrar', 'Para que el servidor sepa qué certificado dar cuando hay varios sitios en una IP', 'Para el DNS'], a: 1, why: 'Sin SNI, una IP solo podría tener un certificado.' },
    ],
    outro: 'Los certificados de Let\'s Encrypt duran 90 días. ¿Qué pasa el día 91?',
  },
  {
    id: 'h6', title: 'Caducado', th: 'clock', view: 'panel', setup: S(() => basic({ certs: [cert('le-1', 'le', [MOODLE, NOTAS], -80, 10)], term: 'proxy' })),
    intro: `<p>Un certificado tiene <b>fecha de caducidad</b>. Los de Let's Encrypt duran 90 días a propósito: tan poco que hay que automatizar la renovación. Con <code>certbot renew</code> se renuevan los que caducan en 30 días o menos; <code>certbot.timer</code> lo lanza solo cada día.</p><p>Al de hoy le quedan 10 días. Nadie lo ha automatizado.</p>`,
    points: [['clock', 'Caduca.'], ['save', 'certbot renew.'], ['loop', 'Automatízalo.']],
    steps: [
      { t: 'En <b>Proxy</b>, apartado 3, pulsa <b>Pasar 1 mes</b>.', ok: () => gev.has('tick-30'), where: 'panel', focus: '[data-days="30"]' },
      { t: 'En el <b>Navegador</b>, abre <code>https://moodle.umcc.cu</code>.', ok: () => gev.has('tlserr-expired'), where: 'browser', focus: '[data-bm="https://moodle.umcc.cu/"]' },
      { t: 'En el <b>Terminal</b> del proxy: <code>certbot renew</code>.', ok: () => gev.has('renew-ok'), where: 'term', focus: '.sug button' },
      { t: 'Que no vuelva a pasar: <code>systemctl enable --now certbot.timer</code>, o en el panel, <b>Renovación automática</b>.', ok: () => G.S.proxy.auto, where: 'term', focus: '.sug button' },
      { t: 'En <b>Proxy</b>, <b>Pasar 3 meses</b>. ¿Sigue valiendo?', ok: () => gev.has('tick-90') && G.S.proxy.auto && siteOk(MOODLE), where: 'panel', focus: '[data-days="90"]' },
    ],
    quiz: [
      { q: '¿Por qué Let\'s Encrypt da certificados de solo 90 días?', opts: ['Para cobrar más', 'Para obligar a automatizar y limitar el daño si roban la clave', 'Por un error'], a: 1, why: 'Y la tendencia sigue: los certificados públicos irán bajando hasta 47 días.' },
      { q: '<code>certbot renew</code> un día cualquiera, al certificado le quedan 60 días. ¿Qué hace?', opts: ['Lo renueva', 'Nada: «not yet due for renewal»', 'Lo borra'], a: 1, why: 'Solo renueva cuando quedan 30 días o menos. Por eso puede ejecutarse a diario.' },
    ],
    outro: 'Let\'s Encrypt sirve para nombres públicos. Para lo de dentro, algunas organizaciones tienen su propia CA.',
  },
  {
    id: 'h7', title: 'La CA de la casa', th: 'tree', view: 'browser', setup: S({ ...UMCC_CA, term: 'alumno' }),
    intro: `<p>El navegador trae una lista de unas 150 <b>CA raíz</b> en las que confía. Una empresa o una universidad puede montar <b>su propia CA</b> y firmar sus certificados, pero esa CA no está en la lista: solo vale en los equipos donde se instale.</p><p>La UMCC ha firmado los certificados con su CA. El portátil de Ana no la tiene.</p>`,
    points: [['tree', 'Raíces de confianza.'], ['warn', 'CA propia: hay que instalarla.'], ['spy', 'Saltarse el aviso: no.']],
    steps: [
      { t: 'Abre <code>https://notas.umcc.cu</code>.', ok: () => gev.has('tlserr-untrusted-notas.umcc.cu'), where: 'browser', focus: '[data-bm="https://notas.umcc.cu/"]' },
      { t: 'Haz lo que hace todo el mundo (y no se debe): <b>Configuración avanzada</b> y <b>Acceder (sitio no seguro)</b>. Mira el candado tachado.', ok: () => gev.has('bypass'), where: 'browser', focus: '[data-adv],[data-bypass]' },
      { t: 'La forma buena: en <b>Proxy</b>, apartado 5, instala la <b>CA de la UMCC</b> en el portátil.', ok: () => G.S.trust, where: 'panel', focus: '[data-trust]' },
      { t: 'Abre de nuevo <code>https://notas.umcc.cu</code>: sin aviso.', ok: () => gev.has('nav-clean-https-notas.umcc.cu'), where: 'browser', focus: '[data-bm="https://notas.umcc.cu/"]' },
    ],
    quiz: [
      { q: 'Te acostumbras a pulsar «Continuar» en la web de la universidad. Un día alguien suplanta el Wi-Fi. ¿Qué pasa?', opts: ['El navegador lo detecta', 'Pulsas «Continuar» como siempre, y le das tu contraseña', 'No puede pasar'], a: 1, why: 'El aviso es el que te protege del ataque. Si lo ignoras siempre, deja de servir.' },
      { q: 'Un certificado autofirmado…', opts: ['es tan bueno como uno de una CA', 'no prueba nada: cualquiera puede hacer uno con el mismo nombre', 'es ilegal'], a: 1, why: 'Sirve para pruebas, o si instalas ese certificado exacto en cada cliente.' },
    ],
    outro: 'Hay otro fallo de confianza, más escondido: el navegador no se queja, y curl sí.',
  },
  {
    id: 'h8', title: 'Falta un eslabón', th: 'chain', view: 'term', setup: S(() => basic({ certs: [{ ...LE_BOTH, chain: false }], term: 'alumno' })),
    intro: `<p>Let's Encrypt no firma con su raíz (ISRG Root X1) sino con un <b>intermedio</b> (R11). La cadena es: raíz → R11 → <code>moodle.umcc.cu</code>. El cliente tiene la raíz; el servidor tiene que mandar su certificado <b>y el intermedio</b>: el fichero <code>fullchain.pem</code>.</p><p>Si el servidor manda solo <code>cert.pem</code>, los navegadores suelen arreglarlo (descargan el intermedio por su cuenta). curl, las apps del móvil y casi cualquier programa, no.</p>`,
    points: [['tree', 'raíz → intermedio → sitio.'], ['chain', 'fullchain.pem.'], ['warn', 'El navegador lo disimula.']],
    steps: [
      { t: 'En el <b>Navegador</b>, abre <code>https://moodle.umcc.cu</code>. Funciona.', ok: () => gev.has('nav-clean-https-moodle.umcc.cu') && gev.has('aia'), where: 'browser', focus: '[data-bm="https://moodle.umcc.cu/"]' },
      { t: 'En el <b>Terminal</b> del portátil: <code>curl -I https://moodle.umcc.cu</code>.', ok: () => gev.has('curl-tls-chain'), where: 'term', focus: '.sug button' },
      { t: '<code>openssl s_client -connect moodle.umcc.cu:443</code>: en <b>Certificate chain</b> solo hay un certificado.', ok: () => gev.has('openssl-chain'), where: 'term', focus: '.sug button' },
      { t: 'En <b>Proxy</b>, apartado 3: <code>fullchain.pem</code>.', ok: () => G.S.proxy.certs.every((c) => c.chain), where: 'panel', focus: '[data-chain]' },
      { t: 'Repite el <code>curl -I https://moodle.umcc.cu</code>.', ok: () => gev.has('curl-clean-https-moodle.umcc.cu'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: '¿Qué fichero hay que poner en <code>ssl_certificate</code> con Let\'s Encrypt?', opts: ['cert.pem', 'fullchain.pem', 'privkey.pem'], a: 1, why: 'fullchain.pem = tu certificado + el intermedio. privkey.pem va en ssl_certificate_key.' },
      { q: 'En el navegador va bien, pero la app del móvil dice «certificado no válido». ¿Primera sospecha?', opts: ['El móvil está roto', 'Falta el intermedio en el servidor', 'El DNS'], a: 1, why: 'Clásico. openssl s_client lo confirma: «unable to verify the first certificate».' },
    ],
    outro: 'Volvamos al proxy: cómo sabe a qué servidor mandar cada petición.',
  },
  {
    id: 'h9', title: 'El proxy elige por el nombre', th: 'route', view: 'browser', setup: S({ sites: [site(MOODLE)], term: 'proxy' }),
    intro: `<p>Un <b>proxy inverso</b> recibe las peticiones de Internet y las pasa a los servidores de dentro, que nadie ve desde fuera. nginx tiene un bloque <code>server</code> por sitio: con <code>server_name</code> dice qué nombre atiende y con <code>proxy_pass</code>, a dónde lo manda.</p><p>Para elegir bloque mira la cabecera <b>Host</b>. Si ningún <code>server_name</code> coincide, usa el <b>primero</b> (el de por defecto). Ahora solo hay uno, el de Moodle.</p>`,
    points: [['route', 'Host → server_name.'], ['server', 'proxy_pass → dentro.'], ['warn', 'Sin coincidencia: el primero.']],
    steps: [
      { t: 'Abre <code>http://notas.umcc.cu</code>. ¿Qué web sale?', ok: () => gev.has('page-m-home-at-notas.umcc.cu'), where: 'browser', focus: '[data-bm="http://notas.umcc.cu/"]' },
      { t: 'En el <b>Terminal</b> del proxy: <code>nginx -T</code>. Solo hay un <code>server_name</code>.', ok: () => gev.has('cmd-nginx-T'), where: 'term', focus: '.sug button' },
      { t: 'En <b>Proxy</b>, apartado 2: añade <code>notas.umcc.cu</code> con <code>proxy_pass</code> <code>10.34.1.20:3000</code>.', ok: () => G.S.proxy.sites.some((s) => s.name === NOTAS && s.up === N_UP), where: 'panel', focus: '[data-new-name],[data-new-up],[data-new-site]' },
      { t: 'Abre otra vez <code>http://notas.umcc.cu</code>.', ok: () => gev.has('page-notas-at-notas.umcc.cu'), where: 'browser', focus: '[data-bm="http://notas.umcc.cu/"]' },
      { t: 'En el proxy: <code>tail /var/log/nginx/access.log</code>. Cada petición deja una línea, con la IP de Ana: <code>192.0.2.50</code>.', ok: () => gev.has('tail-access'), where: 'term', focus: '.sug button' },
    ],
    quiz: [
      { q: 'Moodle, detrás del proxy, ¿qué IP ve como cliente?', opts: ['La de Ana', 'La del proxy, salvo que lea X-Forwarded-For', 'Ninguna'], a: 1, why: 'La conexión TCP es del proxy. Por eso el proxy añade X-Forwarded-For con la IP real.' },
      { q: '¿Qué ventaja tiene poner un proxy inverso delante?', opts: ['Ninguna', 'Una sola IP pública, los certificados en un sitio y los servidores escondidos', 'Más velocidad de Internet'], a: 1, why: 'También reparte carga, guarda en caché y filtra ataques.' },
    ],
    outro: 'Y cuando el servidor de dentro falla, el proxy contesta por él.',
  },
  {
    id: 'h10', title: '502 Bad Gateway', th: 'broken', view: 'browser', setup: S(() => good({ moodleUp: false, term: 'proxy' })),
    intro: `<p>Mensaje de un compañero: «Moodle da <b>502 Bad Gateway</b>». Un <b>502</b> lo genera el <b>proxy</b>: él funciona, pero el servidor al que pasa la petición no le contesta bien. No es culpa del certificado ni del DNS.</p><p>El método: ver el error, leer el <code>error.log</code> del proxy, probar el servidor de dentro directamente y arreglarlo.</p>`,
    points: [['broken', '502: falla el de detrás.'], ['scan', 'error.log.'], ['save', 'Arrancarlo.']],
    steps: [
      { t: 'Abre <code>https://moodle.umcc.cu</code>.', ok: () => gev.has('status-502'), where: 'browser', focus: '[data-bm="https://moodle.umcc.cu/"]' },
      { t: 'En el <b>Terminal</b> del proxy: <code>tail /var/log/nginx/error.log</code>.', ok: () => gev.has('tail-error'), where: 'term', focus: '.sug button' },
      { t: 'Prueba Moodle sin el proxy: <code>curl http://10.34.1.10:8080/</code>.', ok: () => gev.has('proxy-curl'), where: 'term', focus: '.sug button' },
      { t: 'Cambia al terminal del <b>Servidor Moodle</b> y arráncalo: <code>systemctl start moodle</code>.', ok: () => !!G.S.back.find((b) => b.id === 'moodle')?.up, where: 'term', focus: '[data-term-pick]' },
      { t: 'Abre <code>https://moodle.umcc.cu</code> otra vez.', ok: () => gev.has('nav-clean-https-moodle.umcc.cu'), where: 'browser', focus: '[data-bm="https://moodle.umcc.cu/"]' },
    ],
    quiz: [
      { q: '¿Quién genera un 502?', opts: ['El navegador', 'El proxy, cuando el servidor de detrás falla', 'El DNS'], a: 1, why: '502 Bad Gateway, 504 Gateway Timeout: los dos los da el intermediario.' },
      { q: 'En el error.log: <code>connect() failed (111: Connection refused) … upstream: "http://10.34.1.10:80/"</code>, y Moodle escucha en el 8080. ¿Qué pasa?', opts: ['Moodle está caído', 'El proxy_pass apunta al puerto equivocado', 'Falta el certificado'], a: 1, why: 'Connection refused: en esa IP y puerto no escucha nadie. Mira el proxy_pass.' },
    ],
    outro: 'Petición, respuesta, TLS, certificados y el proxy: con eso se monta (y se arregla) casi cualquier web.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Moodle con candado', th: 'lock', view: 'panel',
    brief: '<p>Moodle solo funciona por http. Ponle https con un certificado válido, que quien llegue por http acabe en https, y que Ana, aunque siga un enlace viejo <code>http://…/login</code>, no mande nunca la contraseña en claro.</p>',
    hints: ["Let's Encrypt, para moodle.umcc.cu.", 'En el 80: redirigir a https.'],
    setup: S({}),
    checks: [
      ['https://moodle.umcc.cu sin avisos', () => siteOk(MOODLE)],
      ['http://moodle.umcc.cu acaba en https', () => upgrades(G.S, MOODLE)],
      ['La contraseña no viaja en claro', () => { const r = loginFrom(G.S, 'http://moodle.umcc.cu/login'); return r.ok && !r.leak; }],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Dos webs, una IP', th: 'two', view: 'panel',
    brief: '<p>En <code>198.51.100.2</code> solo está Moodle, por http. Haz que <code>notas.umcc.cu</code> lleve a la web de notas (que escucha en <code>10.34.1.20:3000</code>) y que las dos funcionen por https sin avisos.</p>',
    hints: ['Un sitio nuevo con su server_name y su proxy_pass.', 'Un certificado con los dos nombres.'],
    setup: S({ sites: [site(MOODLE)] }),
    checks: [
      ['http://notas.umcc.cu da la web de notas', () => visit(G.S, 'http://notas.umcc.cu/').final?.page === 'notas'],
      ['https://moodle.umcc.cu sin avisos', () => siteOk(MOODLE)],
      ['https://notas.umcc.cu sin avisos', () => siteOk(NOTAS)],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Que no caduque', th: 'clock', view: 'term',
    brief: '<p>Al certificado le quedan <b>5 días</b>. Haz que hoy siga valiendo y que, dentro de un año, Moodle y Notas sigan sin avisos sin que nadie toque nada.</p>',
    hints: ['certbot renew.', 'certbot.timer, o Renovación automática.', 'Let\'s Encrypt renueva por el puerto 80: no lo cierres.'],
    setup: S(() => basic({ certs: [cert('le-1', 'le', BOTH, -85, 5)], term: 'proxy' })),
    checks: [
      ['Hoy, las dos sin avisos', () => BOTH.every(siteOk)],
      ['Dentro de 6 meses, igual', () => laterOk(180)],
      ['Dentro de un año, igual', () => laterOk(365)],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Tres averías', th: 'scan', view: 'browser',
    brief: '<p>Lunes: nadie entra en Moodle ni en Notas por https. Hay <b>tres</b> errores en el proxy. Usa el navegador, <code>tail /var/log/nginx/error.log</code> y <code>nginx -T</code>.</p>',
    hints: ['Mira las fechas del certificado.', 'Moodle escucha en el 8080.', 'Si un sitio no tiene certificado, en https se lo come el primero.'],
    setup: S(BROKEN),
    checks: [
      ['https://moodle.umcc.cu da Moodle, sin avisos', () => siteOk(MOODLE)],
      ['https://notas.umcc.cu da las notas, sin avisos', () => siteOk(NOTAS)],
      ['Ana puede entrar en Moodle', () => loginFrom(G.S, 'https://moodle.umcc.cu/login').ok],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Ni un byte en claro', th: 'guard', view: 'panel',
    brief: '<p>https funciona, pero http también. Haz que la contraseña no viaje nunca en claro y que, después de la primera visita, el navegador de Ana <b>ni intente</b> http, ni en Moodle ni en Notas.</p>',
    hints: ['La redirección no basta para lo segundo.', 'Strict-Transport-Security.'],
    setup: S(() => basic()),
    checks: [
      ['Un enlace http viejo: la contraseña va cifrada', () => { const r = loginFrom(G.S, 'http://moodle.umcc.cu/login'); return r.ok && !r.leak; }],
      ['Moodle: la segunda vez, ni intenta http', () => hstsWorks(MOODLE)],
      ['Notas: la segunda vez, ni intenta http', () => hstsWorks(NOTAS)],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Que funcione con curl', th: 'chain', view: 'term',
    brief: '<p>En el navegador de la oficina todo va bien, pero los scripts (curl) fallan con los dos sitios. Arréglalo <b>en el servidor</b>: no vale instalar nada en los clientes ni usar <code>-k</code>.</p>',
    hints: ['Prueba con curl -v y openssl s_client.', 'Uno manda la cadena incompleta.', 'Al otro lo firma una CA que los clientes no tienen.'],
    setup: S({ l443: true, sites: [site(MOODLE, 'le-1'), site(NOTAS, 'ca-1')], certs: [{ ...LE_M, chain: false }, cert('ca-1', 'umcc', [NOTAS], -10, 355)], trust: false, term: 'alumno' }),
    checks: [
      ['curl https://moodle.umcc.cu sin errores', () => httpsOk(G.S, MOODLE, 'curl')],
      ['curl https://notas.umcc.cu sin errores', () => httpsOk(G.S, NOTAS, 'curl')],
      ['Sin tocar los clientes', () => !G.S.trust],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'El proxy completo', th: 'build', view: 'panel',
    brief: '<p>Un nginx recién instalado, sin ningún sitio. Móntalo: Moodle (<code>10.34.1.10:8080</code>) y Notas (<code>10.34.1.20:3000</code>) por https sin avisos, http que acabe en https, HSTS, y que dentro de un año siga funcionando solo.</p>',
    hints: ['Primero los dos sitios en el 80.', "Luego Let's Encrypt para los dos nombres.", 'Redirección, HSTS y certbot.timer.'],
    setup: S({ sites: [] }),
    checks: [
      ['Moodle y Notas por https, cada uno lo suyo', () => BOTH.every(siteOk)],
      ['http acaba en https', () => BOTH.every((h) => upgrades(G.S, h))],
      ['HSTS', () => hstsWorks(MOODLE)],
      ['Dentro de un año, igual', () => laterOk(365)],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'solo-http', title: 'Solo http', th: 'warn', desc: 'Moodle y Notas sin cifrar. Entra con usuario y mira la caja del espía.', make: S({}) },
  { id: 'https', title: 'https bien hecho', th: 'lock', desc: "Let's Encrypt para los dos, redirección a https, HSTS y renovación automática.", make: S(() => good()) },
  { id: 'caducado', title: 'Certificado caducado', th: 'clock', desc: 'Caducó hace 5 días. Pruébalo en el navegador y con curl, y renuévalo.', make: S(() => basic({ certs: [cert('le-1', 'le', BOTH, -95, -5)] })) },
  { id: 'ca-umcc', title: 'CA de la UMCC', th: 'tree', desc: 'Certificados firmados por una CA propia que el portátil no conoce.', make: S(UMCC_CA) },
  { id: 'sin-intermedio', title: 'Sin el intermedio', th: 'chain', view: 'term', desc: 'El servidor manda cert.pem en vez de fullchain.pem: el navegador no se queja, curl sí.', make: S(() => basic({ certs: [{ ...LE_BOTH, chain: false }] })) },
  { id: 'rota', title: 'Tres averías', th: 'scan', desc: 'Un certificado caducado, un proxy_pass al puerto equivocado y un sitio sin certificado.', make: S(BROKEN) },
];
