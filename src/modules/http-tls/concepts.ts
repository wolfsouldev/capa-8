// Módulo 18: HTTP y TLS. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, GREY } from '../../kit/diagram';

const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string; h?: number; s?: number } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${o.h ?? 30}" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` + G.t(x + w / 2, y + (o.h ?? 30) / 2 + 4.5, nb(t), { f: FONT.m, s: o.s ?? 11.5, w: 700, c: o.c ?? INK });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 11) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c ?? '#e6e1d6' })).join('');
const tbl = (x: number, y: number, ws: number[], rows: string[][], o: { hi?: number[]; bad?: number[]; h?: number; s?: number } = {}) =>
  rows
    .map((r, i) =>
      r
        .map((t, j) => {
          const x0 = x + ws.slice(0, j).reduce((a, b) => a + b, 0);
          const head = i === 0;
          const hi = o.hi?.includes(i);
          const bad = o.bad?.includes(i);
          return cell(x0, y + i * (o.h ?? 28), ws[j], t, { h: o.h ?? 28, s: o.s, fill: head ? DARK : hi ? ACC_T : bad ? '#fbeaea' : SHEET, st: hi ? ACC : bad ? BAD : LINE, c: head ? '#fff' : hi ? ACC_D : bad ? BAD : INK });
        })
        .join(''),
    )
    .join('');
const note = (y: number, t: string, c = INK) => G.t(320, y, t, { s: 12.5, w: 700, c });
const sub = (y: number, t: string) => G.t(320, y, t, { s: 12, c: SOFT });
const box = (x: number, y: number, w: number, t: string, s?: string, st = LINE) => G.box(x, y, w, s ? 44 : 34, s ? [t, s] : t, { s: 12, mono2: true, st });
/** carriles de un diagrama de secuencia */
const lanes = (xs: [number, string][], y0: number, y1: number) => xs.map(([x, t]) => G.t(x, y0, t, { s: 12.5, w: 700, c: INK }) + `<path d="M${x} ${y0 + 10}V${y1}" stroke="${LINE}" stroke-width="2" stroke-dasharray="4 4"/>`).join('');
const msg = (x1: number, x2: number, y: number, t: string, c = ACC) => G.w([[x1, y], [x2, y]], c, { sw: 2.2, m: true }) + G.t((x1 + x2) / 2, y - 7, nb(t), { f: FONT.m, s: 11, w: 700, c });
const dark = (x: number, y: number, w: number, t: string, s = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="44" rx="9" fill="${DARK}"/>` + G.t(x + w / 2, y + (s ? 20 : 27), t, { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) + (s ? G.t(x + w / 2, y + 35, nb(s), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '');

const DG: Record<string, () => string> = {
  url: () => {
    const parts: [string, string, string, number][] = [['https://', 'protocolo', ACC, 0], ['moodle.umcc.cu', 'nombre (el DNS da la IP)', OK, 1], [':443', 'puerto', WARN, 0], ['/course/view.php', 'ruta', INK, 1], ['?id=42', 'consulta', GREY, 0]];
    let x = 44;
    const body = parts.map(([t, l, c, row]) => {
      const w = t.length * 10.3;
      const g = code(x, 70, t, { s: 17, w: 700, c }) + `<rect x="${x + 1}" y="80" width="${w - 2}" height="4" rx="2" fill="${c}"/>` + G.t(x + w / 2, 106 + row * 22, l, { s: 11.5, w: 700, c });
      x += w + 4;
      return g;
    }).join('');
    return G.svg(218, 'Las partes de una URL: protocolo, nombre, puerto, ruta y consulta', body +
      note(164, 'El puerto casi nunca se escribe: http es el 80 y https el 443.') +
      sub(188, 'Lo de después de # (el fragmento) no se manda al servidor: es para el navegador.'));
  },
  peticion: () =>
    G.svg(250, 'Una petición HTTP: la línea con método, ruta y versión, las cabeceras, una línea en blanco y el cuerpo',
      darkCode(20, 16, 400, [
        ['POST /login HTTP/1.1', '#ffd27a'],
        ['Host: moodle.umcc.cu', '#9fc3ff'],
        ['User-Agent: Mozilla/5.0 … Chrome/131'],
        ['Cookie: MoodleSession=7f3a9c'],
        ['Content-Type: application/x-www-form-urlencoded'],
        ['', ''],
        ['user=ana&pass=Ana2026!', '#ff9b9b'],
      ], 11.5) +
      G.hand(440, 42, ['método, ruta', 'y versión'], ACC_D, { a: 'start' }) +
      G.hand(440, 92, ['cabeceras:', 'nombre: valor'], ACC_D, { a: 'start' }) +
      G.hand(440, 160, ['línea en blanco,', 'y el cuerpo'], ACC_D, { a: 'start' }) +
      note(212, 'Texto, línea a línea. Por http viaja tal cual.') +
      sub(234, 'GET no lleva cuerpo; POST sí (el formulario).')),
  respuesta: () =>
    G.svg(236, 'Una respuesta HTTP: el código de estado, las cabeceras y el contenido',
      darkCode(20, 16, 400, [
        ['HTTP/1.1 303 See Other', '#9fe0b5'],
        ['Server: nginx/1.26.2'],
        ['Location: /my', '#ffd27a'],
        ['Set-Cookie: MoodleSession=7f3a9c; Secure; HttpOnly', '#ff9b9b'],
        ['Strict-Transport-Security: max-age=31536000', '#9fc3ff'],
        ['Content-Length: 0'],
      ], 11) +
      G.hand(440, 42, ['el código'], ACC_D, { a: 'start' }) +
      G.hand(440, 76, ['adónde ir'], ACC_D, { a: 'start' }) +
      G.hand(440, 112, ['la sesión'], ACC_D, { a: 'start' }) +
      note(184, 'La respuesta a «entrar»: una redirección que de paso te da la cookie.') +
      sub(208, 'Las cabeceras son las instrucciones; el cuerpo, lo que se ve.')),
  codigos: () =>
    G.svg(262, 'Las familias de códigos de estado HTTP: 2xx éxito, 3xx redirección, 4xx error del cliente, 5xx error del servidor',
      tbl(30, 16, [80, 170, 330], [['', 'qué significa', 'los que verás'], ['2xx', 'todo bien', '200 OK, 204 No Content'], ['3xx', 've a otro sitio', '301, 302, 303, 307, 308 + Location'], ['4xx', 'lo que pides está mal', '400, 401, 403, 404, 429'], ['5xx', 'falla el servidor', '500, 502, 503, 504']], { hi: [1], bad: [4], h: 32 }) +
      note(206, '4xx: la culpa es de la petición. 5xx: del servidor (o del de detrás).') +
      sub(230, '401: falta identificarse. 403: identificado, pero no tienes permiso.')),
  metodos: () =>
    G.svg(240, 'Los métodos HTTP más usados y para qué sirve cada uno',
      tbl(40, 16, [100, 300, 160], [['método', 'para', '¿cambia algo?'], ['GET', 'pedir una página o un dato', 'no'], ['POST', 'mandar un formulario, crear', 'sí'], ['PUT / PATCH', 'reemplazar / modificar', 'sí'], ['DELETE', 'borrar', 'sí'], ['HEAD', 'como GET, solo cabeceras (curl -I)', 'no']], { h: 28 }) +
      sub(214, 'GET se puede repetir sin miedo; un POST repetido puede pagar dos veces.')),
  cookies: () =>
    G.svg(272, 'Cómo funciona una sesión: al entrar el servidor manda Set-Cookie y el navegador la devuelve en cada petición',
      lanes([[150, 'Navegador'], [490, 'Moodle']], 26, 228) +
      msg(150, 490, 68, 'POST /login (usuario y contraseña)') +
      msg(490, 150, 108, '303 + Set-Cookie: MoodleSession=7f3a', OK) +
      msg(150, 490, 152, 'GET /my  Cookie: MoodleSession=7f3a') +
      msg(490, 150, 192, '200 «Área personal de Ana»', OK) +
      note(250, 'HTTP no recuerda nada entre peticiones. La cookie es la memoria (y la llave).')),
  'http-claro': () =>
    G.svg(250, 'Lo que ve alguien en la misma red: con http, el texto entero; con https, el nombre del sitio y bytes cifrados',
      G.t(160, 30, 'http', { s: 13, w: 700, c: BAD }) + G.t(480, 30, 'https', { s: 13, w: 700, c: OK }) +
      darkCode(20, 44, 280, [['POST /login HTTP/1.1', '#ffd27a'], ['Host: moodle.umcc.cu'], ['Cookie: MoodleSession=7f3a', '#ff9b9b'], ['user=ana&pass=Ana2026!', '#ff9b9b']], 11) +
      darkCode(340, 44, 280, [['→ 198.51.100.2:443', '#ffd27a'], ['SNI: moodle.umcc.cu', '#ffd27a'], ['17 03 03 01 2a 8f c4 e1 9b…', '#9fe0b5'], ['(612 bytes cifrados)', '#8e95a1']], 11) +
      note(186, 'En un Wi-Fi abierto, cualquiera lo captura con tcpdump o Wireshark.') +
      sub(210, 'Con https ve a qué sitio vas, cuánto y cuándo. No qué haces.')),
  tls: () =>
    G.svg(210, 'Las tres cosas que da TLS: confidencialidad, integridad y autenticación',
      ([['cifrado', 'nadie más lo lee', 40, OK], ['íntegro', 'si lo cambian, se nota', 240, ACC], ['auténtico', 'hablas con quien dice ser', 440, WARN]] as [string, string, number, string][])
        .map(([t, s, x, c]) => `<rect x="${x}" y="26" width="170" height="86" rx="12" fill="${SHEET}" stroke="${c}" stroke-width="2"/>` + G.t(x + 85, 60, t, { s: 15, w: 700, c }) + G.t(x + 85, 86, s, { s: 11.5, c: SOFT })).join('') +
      note(154, 'https = HTTP dentro de TLS. Lo mismo para IMAPS, SMTPS, LDAPS…') +
      sub(178, 'TLS 1.2 y 1.3 están bien. SSL, TLS 1.0 y 1.1, retirados.')),
  handshake: () =>
    G.svg(298, 'El handshake de TLS 1.3: ClientHello con el SNI, ServerHello con el certificado y Finished; después, datos cifrados',
      lanes([[150, 'Navegador'], [490, 'Servidor']], 26, 248) +
      msg(150, 490, 66, 'ClientHello: SNI y su parte de la clave') +
      msg(490, 150, 110, 'ServerHello: su parte de la clave', OK) +
      msg(490, 150, 148, 'cifrado: certificado, firma, Finished', OK) +
      msg(150, 490, 190, 'cifrado: Finished + GET /', ACC) +
      msg(490, 150, 228, 'cifrado: 200 OK', OK) +
      note(278, 'Un solo viaje de ida y vuelta, y desde el certificado todo va cifrado.')),
  sni: () =>
    G.svg(240, 'Con SNI, una sola IP sirve varios sitios con su certificado: el navegador dice el nombre en el ClientHello',
      box(30, 50, 170, 'ClientHello', 'SNI: notas.umcc.cu', ACC) + dark(260, 50, 130, 'nginx', '198.51.100.2') +
      box(450, 24, 160, 'cert moodle', 'moodle.umcc.cu') + box(450, 84, 160, 'cert notas', 'notas.umcc.cu', OK) +
      G.w([[200, 72], [258, 72]], ACC, { sw: 2.4, m: true }) + G.w([[390, 72], [448, 106]], OK, { sw: 2.4, m: true }) + G.w([[390, 72], [448, 46]], GREY, { sw: 1.6, d: '4 4' }) +
      note(176, 'El SNI va sin cifrar: el espía sabe a qué sitio vas.') +
      sub(200, 'ECH (Encrypted Client Hello) lo cifra, pero aún no está en todas partes.')),
  certificado: () =>
    G.svg(262, 'Lo que lleva un certificado X.509: para quién, nombres SAN, quién lo firma, fechas, la clave pública y la firma',
      `<rect x="40" y="16" width="380" height="200" rx="12" fill="#fffaf0" stroke="${WARN}" stroke-width="2"/>` +
      ([['Sujeto', 'CN = moodle.umcc.cu'], ['Nombres (SAN)', 'moodle.umcc.cu, notas.umcc.cu'], ['Emisor', "Let's Encrypt R11"], ['Válido', '21 nov 2026 a 19 feb 2027'], ['Clave pública', 'EC P-256 04:a1:9f…'], ['Firma', 'la de R11, sobre todo lo anterior']] as [string, string][])
        .map(([k, v], i) => G.t(58, 48 + i * 28, k, { s: 11.5, c: SOFT, a: 'start' }) + code(170, 48 + i * 28, v, { s: 11.5, w: 700 })).join('') +
      G.hand(446, 76, ['el navegador', 'mira el nombre,'], ACC_D, { a: 'start' }) +
      G.hand(446, 132, ['las fechas', 'y la firma'], ACC_D, { a: 'start' }) +
      sub(246, 'La clave privada se queda en el servidor (privkey.pem). Nunca se manda.')),
  cadena: () =>
    G.svg(262, 'La cadena de confianza: la raíz ISRG Root X1 firma el intermedio R11, que firma el certificado del sitio',
      box(40, 24, 190, 'ISRG Root X1', 'raíz: está en el sistema', OK) + box(40, 96, 190, 'R11', 'intermedio', ACC) + box(40, 168, 190, 'moodle.umcc.cu', 'el del sitio') +
      G.w([[135, 68], [135, 94]], INK, { sw: 2.2, m: true }) + G.w([[135, 140], [135, 166]], INK, { sw: 2.2, m: true }) +
      G.t(150, 84, 'firma', { s: 11, c: SOFT, a: 'start' }) + G.t(150, 156, 'firma', { s: 11, c: SOFT, a: 'start' }) +
      `<rect x="290" y="92" width="320" height="120" rx="12" fill="${SHEET}" stroke="${LINE}" stroke-width="1.4"/>` +
      G.t(306, 116, 'lo que manda el servidor', { s: 12, w: 700, c: INK, a: 'start' }) +
      code(306, 144, 'fullchain.pem = sitio + R11', { s: 12, c: OK, w: 700 }) + G.ok(590, 140, 9) +
      code(306, 172, 'cert.pem      = solo el sitio', { s: 12, c: BAD, w: 700 }) + G.bad(590, 168, 9) +
      G.t(306, 198, 'la raíz no se manda: ya la tiene el cliente', { s: 11, c: SOFT, a: 'start' }) +
      sub(246, 'Sin el intermedio, el cliente no puede subir de tu certificado a la raíz.')),
  confianza: () =>
    G.svg(248, 'En qué confía el cliente: las CA públicas del sistema, una CA propia si se instala, y un autofirmado en nada',
      tbl(30, 16, [190, 210, 180], [['lo firma', 'quién lo acepta', 'para'], ["Let's Encrypt, DigiCert…", 'todo el mundo', 'webs públicas'], ['CA de la UMCC', 'donde la instales', 'red interna'], ['él mismo (autofirmado)', 'nadie (salvo a mano)', 'pruebas']], { hi: [1], bad: [3], h: 32 }) +
      note(176, 'El sistema trae unas 150 CA raíz. Si alguna firma, el candado sale.') +
      sub(200, 'Una CA propia se instala en los equipos de la organización (por GPO, MDM…).') +
      sub(222, 'Pulsar «Continuar» ante un aviso enseña a ignorar justo el aviso que protege.')),
  'errores-cert': () =>
    G.svg(250, 'Los avisos de certificado del navegador y qué los causa',
      tbl(20, 16, [290, 310], [['aviso', 'por qué'], ['ERR_CERT_DATE_INVALID', 'caducado (o el reloj del PC está mal)'], ['ERR_CERT_COMMON_NAME_INVALID', 'el nombre no está en el SAN'], ['ERR_CERT_AUTHORITY_INVALID', 'CA desconocida o autofirmado'], ['(curl) unable to get local issuer', 'falta el intermedio']], { h: 32 }) +
      note(200, 'Primero mira el candado: fechas, nombres y quién lo firma.') +
      sub(224, 'Un PC con la fecha mal ve caducados todos los certificados.')),
  'lets-encrypt': () =>
    G.svg(300, "Cómo funciona Let's Encrypt: certbot pide el certificado, Let's Encrypt comprueba por el puerto 80 que el dominio es tuyo y lo firma",
      lanes([[120, 'certbot (proxy)'], [500, "Let's Encrypt"]], 26, 250) +
      msg(120, 500, 66, 'quiero un certificado para moodle.umcc.cu') +
      msg(500, 120, 106, 'pon este token en /.well-known/acme-challenge/', WARN) +
      msg(500, 120, 150, 'GET /.well-known/… por el puerto 80', WARN) +
      msg(120, 500, 190, 'el token (prueba que el nombre es tuyo)') +
      msg(500, 120, 230, 'certificado firmado por R11, 90 días', OK) +
      note(280, 'Gratis y automático: certbot --nginx -d moodle.umcc.cu')),
  hsts: () =>
    G.svg(262, 'HSTS: la primera visita recibe la cabecera; después el navegador cambia a https él solo, sin salir a la red',
      tbl(20, 16, [130, 250, 220], [['visita', 'qué pasa', 'por http, en claro'], ['primera', 'http → 301 → https + cabecera HSTS', '1 petición'], ['siguientes', '307 interno: va directo a https', 'nada'], ['cert. mal', 'aviso sin botón de «Continuar»', 'nada']], { hi: [2], h: 34 }) +
      darkCode(20, 166, 600, [['Strict-Transport-Security: max-age=31536000; includeSubDomains', '#9fc3ff']], 12) +
      sub(244, 'La lista «preload» de los navegadores evita incluso la primera petición.')),
  proxy: () =>
    G.svg(262, 'Un proxy inverso recibe todo en una IP pública, termina TLS y pasa cada petición al servidor de dentro',
      box(20, 98, 120, 'Ana', 'Internet') + dark(210, 92, 160, 'nginx', '198.51.100.2 : 443') + box(450, 40, 170, 'Moodle', '10.34.1.10:8080') + box(450, 150, 170, 'Notas', '10.34.1.20:3000') +
      G.w([[140, 120], [208, 120]], OK, { sw: 2.6, m: true }) + G.t(174, 108, 'https', { f: FONT.m, s: 11, w: 700, c: OK }) +
      G.w([[370, 110], [448, 62]], ACC, { sw: 2.2, m: true }) + G.w([[370, 130], [448, 172]], ACC, { sw: 2.2, m: true }) + G.t(410, 124, 'http', { f: FONT.m, s: 11, w: 700, c: ACC }) +
      note(226, 'Una IP pública, los certificados en un solo sitio y los servidores escondidos.') +
      sub(250, 'nginx, HAProxy, Traefik, Caddy, Apache. También reparte carga y cachea.')),
  vhost: () =>
    G.svg(262, 'El proxy elige el bloque server por la cabecera Host; si ninguno coincide usa el primero',
      darkCode(20, 16, 360, [['server {', '#8e95a1'], ['  server_name moodle.umcc.cu;', '#ffd27a'], ['  proxy_pass http://10.34.1.10:8080;'], ['}', '#8e95a1'], ['server {', '#8e95a1'], ['  server_name notas.umcc.cu;', '#ffd27a'], ['  proxy_pass http://10.34.1.20:3000;'], ['}', '#8e95a1']], 11) +
      tbl(400, 16, [130, 90], [['Host', 'va a'], ['moodle.umcc.cu', 'Moodle'], ['notas.umcc.cu', 'Notas'], ['umcc.cu', 'Moodle']], { bad: [3], h: 30 }) +
      G.hand(400, 160, ['sin coincidencia:', 'el primero'], BAD, { a: 'start' }) +
      sub(228, 'Por eso un nombre sin su bloque acaba en otra web.') +
      sub(250, 'En https, antes que el Host manda el SNI para elegir certificado.')),
  xff: () =>
    G.svg(240, 'El proxy añade X-Forwarded-For y X-Forwarded-Proto para que el servidor sepa la IP real del cliente y si vino por https',
      box(20, 40, 150, 'Ana', '192.0.2.50') + dark(240, 34, 150, 'nginx') + box(460, 40, 160, 'Moodle', 've 10.34.1.2') +
      G.w([[170, 62], [238, 62]], INK, { sw: 2.2, m: true }) + G.w([[390, 62], [458, 62]], INK, { sw: 2.2, m: true }) +
      darkCode(150, 106, 470, [['X-Forwarded-For: 192.0.2.50', '#ffd27a'], ['X-Forwarded-Proto: https', '#9fc3ff'], ['Host: moodle.umcc.cu']], 11.5) +
      sub(200, 'La conexión TCP es del proxy: sin estas cabeceras, todos los visitantes son el proxy.') +
      sub(222, 'Solo hay que fiarse de ellas si vienen del proxy propio.')),
  '5xx': () =>
    G.svg(240, 'Los errores 5xx de un proxy: 502, 503 y 504, y qué mirar en cada uno',
      tbl(20, 16, [90, 300, 210], [['código', 'qué pasa', 'qué mirar'], ['502', 'el de detrás rechaza o contesta mal', 'error.log, proxy_pass'], ['503', 'no hay servidor disponible', 'mantenimiento, límites'], ['504', 'el de detrás tarda demasiado', 'la app, timeouts']], { hi: [1], h: 34 }) +
      darkCode(20, 160, 600, [['connect() failed (111: Connection refused) while connecting to upstream', '#ff9b9b']], 11) +
      sub(226, 'Siempre: curl al servidor de dentro, sin pasar por el proxy.')),
  versiones: () =>
    G.svg(250, 'HTTP/1.1, HTTP/2 y HTTP/3: texto sobre TCP, binario con varias peticiones a la vez, y sobre QUIC en UDP',
      tbl(20, 16, [110, 170, 320], [['versión', 'va sobre', 'lo nuevo'], ['HTTP/1.1', 'TCP (+ TLS)', 'texto, una petición tras otra'], ['HTTP/2', 'TCP + TLS', 'binario, muchas a la vez por una conexión'], ['HTTP/3', 'QUIC (UDP 443)', 'sin esperas de TCP, TLS 1.3 dentro']], { h: 34 }) +
      note(186, 'Lo que viaja sigue siendo lo mismo: métodos, cabeceras, códigos.') +
      sub(210, 'curl -v --http2, o la columna «Protocolo» de las herramientas del navegador.')),
  herramientas: () =>
    G.svg(250, 'Tres herramientas para ver HTTP y TLS: curl -v, openssl s_client y las herramientas del navegador',
      darkCode(20, 16, 600, [
        ['$ curl -v https://moodle.umcc.cu', '#9fc3ff'],
        ['* SSL certificate verify ok.', '#9fe0b5'],
        ['> GET / HTTP/1.1', '#ffd27a'],
        ['< HTTP/1.1 200 OK'],
        ['$ openssl s_client -connect moodle.umcc.cu:443', '#9fc3ff'],
        ['Verify return code: 0 (ok)', '#9fe0b5'],
      ], 11.5) +
      note(166, 'curl -v: la conversación entera. -I: solo cabeceras. -L: seguir. -k: no comprobar.') +
      sub(190, 's_client: el certificado y la cadena tal como los manda el servidor.') +
      sub(212, 'En el navegador, F12 → Red: cada petición con su estado y cabeceras.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['HTTP', 'TLS', 'Certificados', 'Proxy inverso', 'Más allá'],
  items: [
    {
      id: 'url', sec: 0, t: 'Las partes de una URL', s: 'Protocolo, nombre, puerto, ruta y consulta.',
      cap: 'Cada trozo tiene su papel.',
      b: `<p><code>https://moodle.umcc.cu:443/course/view.php?id=42</code>: el <b>protocolo</b> dice cómo hablar (https: HTTP con TLS), el <b>nombre</b> lo traduce el DNS a una IP, el <b>puerto</b> casi nunca se escribe (80 para http, 443 para https), la <b>ruta</b> dice qué recurso y la <b>consulta</b> lleva parámetros.</p>
      <p>El nombre también viaja dentro de la petición, en la cabecera <code>Host</code>: así un servidor sabe a cuál de sus sitios te refieres.</p>`,
      k: ['Protocolo, nombre, puerto, ruta.', '80 http, 443 https.', 'El nombre va también en Host.'],
      rel: ['peticion', 'vhost'], les: 0, dg: DG.url,
    },
    {
      id: 'peticion', sec: 0, t: 'La petición', s: 'Método, ruta, versión, cabeceras y (a veces) un cuerpo.',
      cap: 'Lo que manda el navegador.',
      b: `<p>HTTP es texto. La primera línea dice el <b>método</b>, la <b>ruta</b> y la versión: <code>GET /my HTTP/1.1</code>. Después, las <b>cabeceras</b>, una por línea: <code>Host</code>, <code>User-Agent</code> (qué programa), <code>Cookie</code>, <code>Accept</code>…</p>
      <p>Una línea en blanco separa el <b>cuerpo</b>, que solo llevan algunos métodos: un formulario de POST, un JSON. Con <code>curl -v</code> la ves entera: las líneas que empiezan por <code>&gt;</code>.</p>`,
      k: ['Línea de petición.', 'Cabeceras.', 'Cuerpo (POST).'],
      rel: ['respuesta', 'metodos'], les: 0, dg: DG.peticion,
    },
    {
      id: 'respuesta', sec: 0, t: 'La respuesta', s: 'Un código de estado, cabeceras y el contenido.',
      cap: 'Lo que contesta el servidor.',
      b: `<p>La primera línea es el <b>código de estado</b>: <code>HTTP/1.1 200 OK</code>. Las cabeceras son instrucciones para el navegador: <code>Content-Type</code> (qué es), <code>Location</code> (adónde ir), <code>Set-Cookie</code> (guárdate esto), <code>Cache-Control</code>, <code>Strict-Transport-Security</code>…</p>
      <p>Y después, el contenido: el HTML, una imagen o nada (una redirección no lo necesita).</p>`,
      k: ['Código de estado.', 'Cabeceras = instrucciones.', 'El contenido.'],
      rel: ['codigos', 'cookies'], les: 0, dg: DG.respuesta,
    },
    {
      id: 'codigos', sec: 0, t: 'Códigos de estado', s: '2xx bien, 3xx a otro sitio, 4xx error tuyo, 5xx error del servidor.',
      cap: 'El primer dígito lo dice todo.',
      b: `<p>No hace falta saberlos todos: el primer dígito da la pista. <b>2xx</b>, funcionó. <b>3xx</b>, ve a otra dirección (la de <code>Location</code>): 301 y 308 para siempre, 302, 303 y 307 de momento. <b>4xx</b>, la petición tiene un problema: 404 no existe, 401 falta identificarse, 403 prohibido. <b>5xx</b>, falla el servidor: 500 la aplicación, 502 y 504 lo que hay detrás del proxy.</p>`,
      k: ['2xx, 3xx, 4xx, 5xx.', '301 permanente.', '502: el de detrás.'],
      rel: ['5xx', 'respuesta'], les: 0, dg: DG.codigos,
    },
    {
      id: 'metodos', sec: 0, t: 'Métodos', s: 'GET para pedir, POST para mandar, y otros para modificar y borrar.',
      cap: 'Qué quieres hacer.',
      b: `<p><code>GET</code> pide algo y no debería cambiar nada: se puede repetir, guardar en marcadores y cachear. <code>POST</code> manda datos (un formulario, un pago) y sí cambia cosas. Las API usan también <code>PUT</code>, <code>PATCH</code> y <code>DELETE</code>.</p>
      <p><code>HEAD</code> es un GET sin cuerpo: solo las cabeceras. Es lo que hace <code>curl -I</code>.</p>`,
      k: ['GET: pedir.', 'POST: mandar.', 'HEAD: solo cabeceras.'],
      rel: ['peticion'], dg: DG.metodos,
    },
    {
      id: 'cookies', sec: 0, t: 'Cookies y sesión', s: 'HTTP no recuerda nada: la cookie es la memoria, y la llave.',
      cap: 'Set-Cookie y Cookie.',
      b: `<p>Cada petición HTTP va sola: el servidor no sabe que la anterior era tuya. Al entrar, el servidor contesta con <code>Set-Cookie: MoodleSession=…</code> y el navegador la devuelve en cada petición siguiente con <code>Cookie:</code>.</p>
      <p>Esa cookie <b>vale tanto como la contraseña</b>: quien la tenga, entra como tú. Por eso lleva atributos: <code>Secure</code> (solo por https), <code>HttpOnly</code> (JavaScript no la lee) y <code>SameSite</code> (no la mandes desde otras webs).</p>`,
      k: ['Set-Cookie al entrar.', 'Cookie en cada petición.', 'Secure, HttpOnly, SameSite.'],
      rel: ['http-claro', 'respuesta'], les: 1, dg: DG.cookies,
    },
    {
      id: 'http-claro', sec: 1, t: 'http viaja en claro', s: 'En un Wi-Fi abierto, cualquiera lee contraseñas y cookies.',
      cap: 'Lo que ve el de al lado.',
      b: `<p>Sin TLS, todo lo que mandas pasa como texto por cada red del camino: el Wi-Fi del café, el router, el proveedor. Cualquiera de ellos puede leerlo y también <b>cambiarlo</b> (meter anuncios, un script).</p>
      <p>Con https, el de al lado ve que hablas con <code>198.51.100.2</code>, el nombre del SNI, cuántos bytes y cuándo. No qué páginas, ni qué formularios, ni las cookies.</p>`,
      k: ['http: legible y modificable.', 'https: solo metadatos.', 'Las consultas DNS también se ven.'],
      rel: ['tls', 'cookies'], les: 1, dg: DG['http-claro'],
    },
    {
      id: 'tls', sec: 1, t: 'Qué da TLS', s: 'Cifrado, integridad y saber con quién hablas.',
      cap: 'Tres garantías.',
      b: `<p><b>Confidencialidad</b>: solo los dos extremos leen. <b>Integridad</b>: si alguien cambia un byte por el camino, se nota. <b>Autenticación</b>: el servidor prueba con su certificado que es quien dice ser.</p>
      <p>La tercera es la que más se olvida: cifrar con un impostor no sirve de nada. TLS no solo vale para la web: correo (IMAPS, SMTPS), LDAPS, VPN… Las versiones buenas hoy son TLS 1.2 y 1.3.</p>`,
      k: ['Cifra.', 'Detecta cambios.', 'Autentica al servidor.'],
      rel: ['handshake', 'certificado'], les: 2, dg: DG.tls,
    },
    {
      id: 'handshake', sec: 1, t: 'El handshake', s: 'Cómo acuerdan una clave dos que no se conocen, con alguien mirando.',
      cap: 'TLS 1.3, en un viaje.',
      b: `<p>El navegador manda el <b>ClientHello</b>: versiones, cifrados, el nombre que busca (SNI) y su mitad de un intercambio de claves (ECDHE). El servidor contesta con el <b>ServerHello</b> y su mitad: con las dos, cada lado calcula la misma clave, que el espía no puede sacar aunque lo vea todo.</p>
      <p>Ya cifrado, el servidor manda su <b>certificado</b> y una firma que prueba que tiene la clave privada. Con TLS 1.3, todo en un solo viaje de ida y vuelta.</p>`,
      k: ['ClientHello con SNI.', 'Intercambio de claves.', 'Certificado y firma.'],
      net: 'openssl s_client -connect moodle.umcc.cu:443 enseña el resultado: versión, cifrado y cadena.',
      rel: ['sni', 'certificado'], les: 2, dg: DG.handshake,
    },
    {
      id: 'sni', sec: 1, t: 'SNI', s: 'El nombre que el navegador dice al empezar, para que el servidor elija certificado.',
      cap: 'Muchos sitios, una IP.',
      b: `<p>Antes de cifrar nada, el servidor tiene que elegir qué certificado enseñar, y en una IP puede haber cientos de sitios. El navegador le dice el nombre en el ClientHello: es el <b>SNI</b> (Server Name Indication).</p>
      <p>El SNI va <b>sin cifrar</b>: el espía, el proveedor o un firewall saben a qué sitio vas (no qué haces). ECH (Encrypted Client Hello) lo cifra, pero aún no está en todas partes.</p>`,
      k: ['Elige el certificado.', 'Va en claro.', 'ECH lo cifra.'],
      rel: ['vhost', 'handshake'], les: 4, dg: DG.sni,
    },
    {
      id: 'certificado', sec: 2, t: 'El certificado', s: 'Un documento firmado que dice «esta clave pública es de este nombre».',
      cap: 'X.509.',
      b: `<p>Lleva el <b>sujeto</b> y la lista de <b>nombres</b> (SAN), la <b>clave pública</b>, las fechas de validez, el <b>emisor</b> y la <b>firma</b> del emisor sobre todo lo anterior. El navegador comprueba la firma, las fechas y que el nombre que escribiste esté en la lista.</p>
      <p>La <b>clave privada</b> nunca sale del servidor. Con ella firma en el handshake: así prueba que el certificado es suyo y no copiado.</p>`,
      k: ['Nombre + clave pública.', 'Fechas.', 'Firma del emisor.'],
      net: 'openssl x509 -in fullchain.pem -noout -dates -subject -ext subjectAltName',
      rel: ['cadena', 'errores-cert'], les: 2, dg: DG.certificado,
    },
    {
      id: 'cadena', sec: 2, t: 'La cadena', s: 'Raíz → intermedio → tu certificado. El servidor manda los dos últimos.',
      cap: 'fullchain.pem.',
      b: `<p>Las CA no firman con su raíz (se guarda desconectada): firman con un <b>intermedio</b>. El cliente tiene la raíz; el servidor tiene que mandar su certificado <b>y</b> el intermedio para que se pueda subir de uno a otro.</p>
      <p>Con Let's Encrypt, eso es <code>fullchain.pem</code>. Si pones <code>cert.pem</code>, los navegadores de escritorio suelen arreglarlo solos y no te das cuenta; curl, las apps del móvil y otros servidores fallan.</p>`,
      k: ['Raíz en el cliente.', 'Intermedio: lo manda el servidor.', 'fullchain.pem.'],
      rel: ['certificado', 'confianza'], les: 7, dg: DG.cadena,
    },
    {
      id: 'confianza', sec: 2, t: 'En quién confía el cliente', s: 'Unas 150 CA raíz del sistema. Una CA propia, solo donde la instales.',
      cap: 'El almacén de confianza.',
      b: `<p>Cada sistema y navegador trae una lista de <b>CA raíz</b>. Cualquier certificado que encadene hasta una de ellas es aceptado: por eso una CA que falla (y alguna ha fallado) es un problema para todos.</p>
      <p>Una organización puede tener <b>su propia CA</b> para lo interno, y la instala en sus equipos. Un certificado <b>autofirmado</b> no lo respalda nadie: sirve para pruebas. Y saltarse el aviso por costumbre es exactamente lo que necesita un atacante.</p>`,
      k: ['CA del sistema.', 'CA propia: instalarla.', 'Autofirmado: pruebas.'],
      rel: ['cadena', 'errores-cert'], les: 6, dg: DG.confianza,
    },
    {
      id: 'errores-cert', sec: 2, t: 'Avisos de certificado', s: 'Caducado, otro nombre, CA desconocida, falta el intermedio.',
      cap: 'Qué dice cada uno.',
      b: `<p><code>ERR_CERT_DATE_INVALID</code>: caducado, o el reloj del equipo está mal. <code>ERR_CERT_COMMON_NAME_INVALID</code>: el nombre que escribiste no está en el certificado. <code>ERR_CERT_AUTHORITY_INVALID</code>: lo firma una CA que el equipo no conoce, o es autofirmado.</p>
      <p>Para diagnosticar: el candado del navegador (o la pestaña Seguridad de F12), <code>curl -v</code> y <code>openssl s_client</code>, que además enseña si el servidor manda la cadena completa.</p>`,
      k: ['DATE: fechas.', 'COMMON_NAME: nombre.', 'AUTHORITY: CA.'],
      rel: ['certificado', 'herramientas'], les: 5, dg: DG['errores-cert'],
    },
    {
      id: 'lets-encrypt', sec: 2, t: "Let's Encrypt", s: 'Certificados gratis y automáticos, de 90 días, con certbot.',
      cap: 'ACME y el reto http-01.',
      b: `<p>Let's Encrypt es una CA gratuita. Para firmar, comprueba que controlas el nombre: certbot deja un token en <code>http://nombre/.well-known/acme-challenge/</code> y Let's Encrypt lo va a buscar por el <b>puerto 80</b> (reto http-01). Para comodines (<code>*.umcc.cu</code>) hay que usar el reto DNS.</p>
      <p>Los certificados duran <b>90 días</b>, a propósito: obliga a automatizar. <code>certbot renew</code> renueva los que caducan en 30 días o menos, y <code>certbot.timer</code> lo lanza cada día.</p>`,
      k: ['Gratis, 90 días.', 'Comprueba por el 80.', 'certbot.timer.'],
      net: 'certbot --nginx -d moodle.umcc.cu -d notas.umcc.cu, y luego systemctl list-timers | grep certbot.',
      rel: ['cadena', 'hsts'], les: 5, dg: DG['lets-encrypt'],
    },
    {
      id: 'proxy', sec: 3, t: 'Proxy inverso', s: 'Una puerta delante de tus servidores: recibe, termina TLS y reparte.',
      cap: 'nginx delante.',
      b: `<p>Un <b>proxy inverso</b> recibe las peticiones de Internet en nombre de tus servidores. Ventajas: una sola IP pública (y un solo NAT), los <b>certificados en un único sitio</b> (termina TLS), servidores de dentro escondidos, reparto de carga, caché y un lugar donde filtrar ataques.</p>
      <p>Entre el proxy y los de dentro se suele hablar http normal, por la red interna. Si esa red no es de fiar, también se cifra.</p>`,
      k: ['Una IP para todo.', 'Termina TLS.', 'Esconde los de dentro.'],
      net: 'Es justo lo que hace Docker con -p o un Ingress en Kubernetes, con otros nombres.',
      rel: ['vhost', 'xff', '5xx'], les: 8, dg: DG.proxy,
    },
    {
      id: 'vhost', sec: 3, t: 'Sitios virtuales', s: 'Muchos sitios en una IP: el proxy elige por el nombre.',
      cap: 'server_name.',
      b: `<p>nginx tiene un bloque <code>server</code> por sitio. Para cada petición busca el <code>server_name</code> que coincide con la cabecera <code>Host</code> (en https, primero con el SNI). Si ninguno coincide, usa el <b>servidor por defecto</b>: el primero, o el marcado con <code>default_server</code>.</p>
      <p>Por eso un nombre que apunta a tu IP sin su bloque acaba enseñando otra web. Muchos administradores ponen un bloque por defecto que contesta 444 (cerrar) o una página neutra.</p>`,
      k: ['Host → server_name.', 'Si no, el por defecto.', 'En https, el SNI.'],
      rel: ['sni', 'proxy'], les: 8, dg: DG.vhost,
    },
    {
      id: 'xff', sec: 3, t: 'X-Forwarded-For', s: 'Cómo sabe el servidor de dentro la IP real y si vino por https.',
      cap: 'Cabeceras del proxy.',
      b: `<p>Para Moodle, la conexión TCP viene del proxy: sin más, todos los visitantes serían el proxy. nginx añade <code>X-Forwarded-For</code> con la IP del cliente, <code>X-Forwarded-Proto</code> con el protocolo (para que la aplicación sepa que es https y marque las cookies como Secure) y conserva el <code>Host</code>.</p>
      <p>Ojo: un cliente puede inventarse esas cabeceras. La aplicación solo debe creerlas si vienen de su proxy.</p>`,
      k: ['X-Forwarded-For: la IP.', 'X-Forwarded-Proto: https.', 'Solo del proxy propio.'],
      rel: ['proxy'], les: 8, dg: DG.xff,
    },
    {
      id: '5xx', sec: 3, t: '502, 503, 504', s: 'Errores del proxy cuando el servidor de detrás falla.',
      cap: 'Bad Gateway y compañía.',
      b: `<p><b>502 Bad Gateway</b>: el de detrás rechaza la conexión o contesta algo roto (parado, puerto equivocado en <code>proxy_pass</code>). <b>504 Gateway Timeout</b>: tarda demasiado. <b>503</b>: no hay ninguno disponible o está en mantenimiento.</p>
      <p>Método: el <code>error.log</code> del proxy dice qué upstream falló y por qué; luego <code>curl</code> directo al servidor de dentro, sin el proxy.</p>`,
      k: ['502: rechaza.', '504: tarda.', 'error.log y curl directo.'],
      rel: ['codigos', 'proxy'], les: 9, dg: DG['5xx'],
    },
    {
      id: 'hsts', sec: 4, t: 'HSTS', s: 'El sitio pide al navegador: «conmigo, solo https», durante un año.',
      cap: 'Strict-Transport-Security.',
      b: `<p>La redirección 301 deja una ventana: la primera petición por http sale en claro (y alguien puede interceptarla y no redirigir nunca). Con la cabecera <code>Strict-Transport-Security</code>, el navegador recuerda que el sitio es solo https: las siguientes veces cambia él mismo a https (un 307 interno) y, si el certificado falla, <b>no deja continuar</b>.</p>
      <p>Para cerrar hasta la primera visita, los dominios se pueden apuntar a la lista <b>preload</b> que traen los navegadores.</p>`,
      k: ['El navegador lo recuerda.', 'Sin botón de «Continuar».', 'preload.'],
      rel: ['codigos', 'lets-encrypt'], les: 3, dg: DG.hsts,
    },
    {
      id: 'versiones', sec: 4, t: 'HTTP/2 y HTTP/3', s: 'Lo mismo de siempre (métodos, cabeceras, códigos), más rápido.',
      cap: 'Tres versiones.',
      b: `<p><b>HTTP/1.1</b> es texto y una petición tras otra por conexión. <b>HTTP/2</b> es binario y mezcla muchas peticiones a la vez por una sola conexión TLS. <b>HTTP/3</b> va sobre <b>QUIC</b>, en UDP 443: evita que un paquete perdido frene todo y lleva TLS 1.3 integrado.</p>
      <p>Para quien administra, cambia poco: <code>http2 on;</code> en nginx y abrir UDP 443 para HTTP/3. Los conceptos de este módulo valen igual.</p>`,
      k: ['1.1: texto.', '2: varias a la vez.', '3: QUIC, UDP 443.'],
      rel: ['tls', 'peticion'], dg: DG.versiones,
    },
    {
      id: 'herramientas', sec: 4, t: 'Ver HTTP y TLS', s: 'curl -v, openssl s_client y las herramientas del navegador.',
      cap: 'Tres formas de mirar.',
      b: `<p><code>curl -v URL</code> enseña la conversación entera: la resolución, el handshake, el certificado, la petición (<code>&gt;</code>) y la respuesta (<code>&lt;</code>). <code>-I</code> solo cabeceras, <code>-L</code> sigue redirecciones, <code>-k</code> no comprueba el certificado (solo para diagnosticar).</p>
      <p><code>openssl s_client -connect host:443</code> enseña la cadena tal como la manda el servidor. Y en el navegador, <b>F12 → Red</b>: cada petición con su estado, sus cabeceras y su tiempo.</p>`,
      k: ['curl -v.', 'openssl s_client.', 'F12 → Red.'],
      rel: ['errores-cert', 'peticion'], les: 0, dg: DG.herramientas,
    },
  ],
};
