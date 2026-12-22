// Motor de HTTP y TLS del módulo 18: un navegador (o curl) en el Wi-Fi de un café, un espía en esa misma red,
// el DNS, y el proxy inverso del campus (nginx en 198.51.100.2) delante de Moodle y de la web de notas.
// Modela la petición y la respuesta HTTP, las redirecciones, las cookies de sesión, el handshake TLS con su
// certificado (fechas, nombres, cadena, CA), HSTS, el proxy inverso (Host, upstream, 502) y Let's Encrypt.
// Todo es puro: recibe la red, la modifica (cookies, HSTS, registros) y devuelve lo que pasó, paso a paso.

export type Day = number;
const BASE = Date.UTC(2026, 11, 21);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dateOf = (d: Day) => new Date(BASE + d * 864e5);
/** 21 dic 2026 */
export const fecha = (d: Day) => {
  const x = dateOf(d);
  return `${x.getUTCDate()} ${MES[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
};
/** Mar 21 00:00:00 2027 GMT (como openssl) */
export const gmt = (d: Day) => {
  const x = dateOf(d);
  return `${MON[x.getUTCMonth()]} ${String(x.getUTCDate()).padStart(2, ' ')} 00:00:00 ${x.getUTCFullYear()} GMT`;
};
/** Mon, 21 Dec 2026 10:00:00 GMT (cabecera Date) */
export const httpDate = (d: Day) => {
  const x = dateOf(d);
  return `${WD[x.getUTCDay()]}, ${String(x.getUTCDate()).padStart(2, '0')} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} 10:00:00 GMT`;
};

export type Issuer = 'le' | 'umcc' | 'self';
export const ISSUER: Record<Issuer, { cn: string; org: string; root: string; label: string }> = {
  le: { cn: 'R11', org: "Let's Encrypt", root: 'ISRG Root X1', label: "Let's Encrypt" },
  umcc: { cn: 'CA de la UMCC', org: 'UMCC', root: 'CA de la UMCC', label: 'CA de la UMCC' },
  self: { cn: '', org: '', root: '', label: 'autofirmado' },
};
export interface Cert {
  id: string;
  names: string[];
  issuer: Issuer;
  from: Day;
  to: Day;
  /** fullchain.pem: el servidor manda también el intermedio */
  chain: boolean;
  serial: string;
}
/** un bloque server de nginx */
export interface Site {
  name: string;
  cert: string | null;
  /** proxy_pass: ip:puerto */
  up: string;
}
export interface Back {
  id: string;
  name: string;
  ip: string;
  port: number;
  up: boolean;
  app: 'moodle' | 'notas';
}
export type SpyK = 'dns' | 'plain' | 'secret' | 'enc' | 'sni';
export interface Spy {
  t: string;
  k: SpyK;
}
export interface Proxy {
  l80: boolean;
  l443: boolean;
  /** en el 80: return 301 https://… */
  redirect: boolean;
  hsts: boolean;
  /** certbot.timer: renueva solo */
  auto: boolean;
  sites: Site[];
  certs: Cert[];
}
export interface WebNet {
  v: 1;
  term: string;
  now: Day;
  proxy: Proxy;
  back: Back[];
  /** el portátil confía en la CA de la UMCC */
  trust: boolean;
  /** dominios que el navegador recuerda como «solo https», hasta qué día */
  hstsOn: Record<string, Day>;
  /** cookies del navegador, por dominio */
  jar: Record<string, { v: string; secure: boolean }>;
  sess: string[];
  spy: Spy[];
  access: string[];
  errlog: string[];
  seq: number;
}

export const PROXY_IP = '198.51.100.2';
export const CLIENT_IP = '192.168.1.23';
export const CLIENT_PUB = '192.0.2.50';
export const LE_IP = '203.0.113.99';
export const DNS: Record<string, string> = {
  'moodle.umcc.cu': PROXY_IP,
  'notas.umcc.cu': PROXY_IP,
  'umcc.cu': PROXY_IP,
  'www.umcc.cu': PROXY_IP,
  'acme-v02.api.letsencrypt.org': LE_IP,
};
export const APP_OF: Record<string, 'moodle' | 'notas'> = { 'moodle.umcc.cu': 'moodle', 'notas.umcc.cu': 'notas' };
export const USER = { u: 'ana', p: 'Ana2026!' };
export const LOGIN_BODY = `user=${USER.u}&pass=${USER.p}`;
const UA = { browser: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0', curl: 'curl/8.11.1' };
const isIp = (s: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s);

// ---------- URL ----------
export interface U {
  scheme: 'http' | 'https';
  host: string;
  port: number;
  path: string;
}
export function parseUrl(s: string, def: 'http' | 'https' = 'http'): U | null {
  const m = s.trim().match(/^(?:(https?):\/\/)?([a-z0-9.-]+)(?::(\d{1,5}))?(\/[^\s#]*)?$/i);
  if (!m || !/[a-z0-9]/i.test(m[2])) return null;
  const scheme = (m[1]?.toLowerCase() ?? def) as U['scheme'];
  return { scheme, host: m[2].toLowerCase(), port: m[3] ? +m[3] : scheme === 'https' ? 443 : 80, path: m[4] || '/' };
}
const defPort = (u: U) => (u.scheme === 'https' ? u.port === 443 : u.port === 80);
export const urlStr = (u: U) => `${u.scheme}://${u.host}${defPort(u) ? '' : ':' + u.port}${u.path}`;

// ---------- certificados ----------
export const certOf = (N: WebNet, id: string | null) => (id ? (N.proxy.certs.find((c) => c.id === id) ?? null) : null);
export const nameOk = (c: Cert, h: string) => c.names.some((n) => n === h || (n.startsWith('*.') && h.endsWith(n.slice(1)) && h.split('.').length === n.split('.').length));
export type Verdict = 'ok' | 'expired' | 'future' | 'name' | 'untrusted' | 'self' | 'chain' | 'nocert';
/** lo que comprueba el cliente: quién lo firma, la cadena, las fechas y el nombre */
export function verify(N: WebNet, c: Cert | null, host: string, agent: 'browser' | 'curl'): { v: Verdict; aia: boolean } {
  if (!c) return { v: 'nocert', aia: false };
  if (c.issuer === 'self') return { v: 'self', aia: false };
  if (c.issuer === 'umcc' && !N.trust) return { v: 'untrusted', aia: false };
  let aia = false;
  if (c.issuer === 'le' && !c.chain) {
    if (agent === 'curl') return { v: 'chain', aia: false };
    aia = true;
  }
  if (N.now < c.from) return { v: 'future', aia };
  if (N.now > c.to) return { v: 'expired', aia };
  if (!nameOk(c, host)) return { v: 'name', aia };
  return { v: 'ok', aia };
}
export const BROWSER_ERR: Record<Verdict, string> = {
  ok: '',
  expired: 'NET::ERR_CERT_DATE_INVALID',
  future: 'NET::ERR_CERT_DATE_INVALID',
  name: 'NET::ERR_CERT_COMMON_NAME_INVALID',
  untrusted: 'NET::ERR_CERT_AUTHORITY_INVALID',
  self: 'NET::ERR_CERT_AUTHORITY_INVALID',
  chain: 'NET::ERR_CERT_AUTHORITY_INVALID',
  nocert: 'ERR_SSL_PROTOCOL_ERROR',
};
export function curlErr(v: Verdict, host: string): string {
  switch (v) {
    case 'expired':
      return 'curl: (60) SSL certificate problem: certificate has expired';
    case 'future':
      return 'curl: (60) SSL certificate problem: certificate is not yet valid';
    case 'name':
      return `curl: (60) SSL: no alternative certificate subject name matches target host name '${host}'`;
    case 'untrusted':
      return 'curl: (60) SSL certificate problem: self-signed certificate in certificate chain';
    case 'self':
      return 'curl: (60) SSL certificate problem: self-signed certificate';
    case 'chain':
      return 'curl: (60) SSL certificate problem: unable to get local issuer certificate';
    case 'nocert':
      return 'curl: (35) OpenSSL/3.4.0: error:0A000410:SSL routines::ssl/tls alert handshake failure';
    default:
      return '';
  }
}
/** la explicación en castellano */
export function whyTls(v: Verdict, c: Cert | null, host: string, now: Day): string {
  switch (v) {
    case 'expired':
      return `el certificado caducó el ${fecha(c!.to)} (hoy es ${fecha(now)})`;
    case 'future':
      return `el certificado no vale hasta el ${fecha(c!.from)}`;
    case 'name':
      return `el certificado es para ${c!.names.join(', ')}, no para ${host}`;
    case 'untrusted':
      return 'lo firma la CA de la UMCC, y el portátil no la tiene entre sus CA de confianza';
    case 'self':
      return 'es autofirmado: no lo respalda ninguna CA, cualquiera puede fabricar uno igual';
    case 'chain':
      return 'el servidor manda solo su certificado, sin el intermedio R11: no se puede llegar hasta ISRG Root X1';
    case 'nocert':
      return 'nginx escucha en el 443 pero ningún sitio tiene certificado: el handshake falla';
    default:
      return 'certificado válido';
  }
}

// ---------- el proxy ----------
const site80 = (N: WebNet, host: string) => N.proxy.sites.find((s) => s.name === host) ?? N.proxy.sites[0] ?? null;
const ssl = (N: WebNet) => N.proxy.sites.filter((s) => certOf(N, s.cert));
const site443 = (N: WebNet, host: string) => {
  const L = ssl(N);
  return L.find((s) => s.name === host) ?? L[0] ?? null;
};
export const certPath = (c: Cert) =>
  c.issuer === 'le' ? `/etc/letsencrypt/live/${c.names[0]}/${c.chain ? 'fullchain' : 'cert'}.pem` : `/etc/ssl/${c.issuer}/${c.names[0]}.crt`;
export const keyPath = (c: Cert) => (c.issuer === 'le' ? `/etc/letsencrypt/live/${c.names[0]}/privkey.pem` : `/etc/ssl/${c.issuer}/${c.names[0]}.key`);
export const hstsActive = (N: WebNet, host: string) => (N.hstsOn[host] ?? -1) >= N.now;
export const backOf = (N: WebNet, up: string) => {
  const [ip, p] = up.split(':');
  const b = N.back.find((x) => x.ip === ip) ?? null;
  return { b, ok: !!b && b.up && b.port === +p };
};

// ---------- HTTP ----------
export type H = [string, string];
export interface HReq {
  method: string;
  path: string;
  headers: H[];
  body?: string;
}
export interface HRes {
  status: number;
  reason: string;
  headers: H[];
  page: string;
  title: string;
}
export type Step =
  | { k: 'dns'; name: string; ip: string | null }
  | { k: 'hsts'; host: string }
  | { k: 'tcp'; port: number; ok: boolean }
  | { k: 'tls'; sni: string; cert: Cert | null; v: Verdict; aia: boolean; bypass: boolean }
  | { k: 'req'; line: string; enc: boolean; secret: boolean }
  | { k: 'up'; site: string | null; def: boolean; to: string; back: string | null; ok: boolean }
  | { k: 'res'; status: number; reason: string; enc: boolean };
export interface Hop {
  url: string;
  u: U;
  ip: string | null;
  steps: Step[];
  req?: HReq;
  res?: HRes;
  tls?: { cert: Cert; v: Verdict; aia: boolean; bypass: boolean } | null;
}
export type Res = 'ok' | 'http' | 'dns' | 'refused' | 'tls' | 'loop' | 'bad';
export interface Trace {
  hops: Hop[];
  res: Res;
  why: string;
  final: HRes | null;
  url: string;
  v?: Verdict;
}
export interface Fetch {
  url: string;
  method?: 'GET' | 'POST' | 'HEAD';
  body?: string;
  agent: 'browser' | 'curl';
  /** curl -k, o «Continuar de todos modos» en el navegador */
  insecure?: boolean;
  /** curl -L (el navegador siempre sigue) */
  follow?: boolean;
  /** curl -b */
  cookie?: string;
}
export const REASON: Record<number, string> = { 200: 'OK', 301: 'Moved Permanently', 303: 'See Other', 307: 'Internal Redirect', 400: 'Bad Request', 404: 'Not Found', 502: 'Bad Gateway' };
export const PAGES: Record<string, string> = {
  'm-home': 'Moodle UMCC',
  'm-login': 'Moodle UMCC: Entrar',
  'm-login-bad': 'Moodle UMCC: Entrar',
  'm-my': 'Área personal',
  notas: 'Secretaría UMCC: notas',
  '404': '404 Not Found',
  '502': '502 Bad Gateway',
  redir: '301 Moved Permanently',
  nginx: 'Welcome to nginx!',
  'plain-https': '400 The plain HTTP request was sent to HTTPS port',
};
const mk = (status: number, page: string, more: H[] = []): HRes => ({ status, reason: REASON[status] ?? '', headers: more, page, title: PAGES[page] ?? '' });
const see = (loc: string, more: H[] = []) => mk(303, '', [['Location', loc], ...more]);
export const pageApp = (p?: string) => (!p ? null : p.startsWith('m-') ? 'moodle' : p === 'notas' ? 'notas' : null);

function sidOf(N: WebNet) {
  N.seq++;
  return (0x7f3a90 + N.seq * 7919).toString(16) + 'e1c' + ((N.seq * 31) % 97).toString(16);
}
/** las aplicaciones de dentro: Moodle (con sesión) y la web de notas */
function app(N: WebNet, b: Back, method: string, path: string, body: string | undefined, cookie: string | undefined, https: boolean): HRes {
  const p = path.split('?')[0];
  const html: H = ['Content-Type', 'text/html; charset=utf-8'];
  if (b.app === 'notas') return p === '/' ? mk(200, 'notas', [html]) : mk(404, '404', [html]);
  const sid = cookie?.match(/MoodleSession=(\w+)/)?.[1];
  const logged = !!sid && N.sess.includes(sid);
  if (p === '/') return logged ? see('/my') : mk(200, 'm-home', [html]);
  if (p === '/login') {
    if (method === 'POST') {
      const q = new URLSearchParams(body ?? '');
      if (q.get('user') === USER.u && q.get('pass') === USER.p) {
        const s = sidOf(N);
        N.sess.push(s);
        return see('/my', [['Set-Cookie', `MoodleSession=${s}; path=/; HttpOnly${https ? '; Secure' : ''}; SameSite=Lax`]]);
      }
      return mk(200, 'm-login-bad', [html]);
    }
    return logged ? see('/my') : mk(200, 'm-login', [html]);
  }
  if (p === '/my') return logged ? mk(200, 'm-my', [html, ['Cache-Control', 'no-store']]) : see('/login');
  if (p === '/logout') {
    N.sess = N.sess.filter((x) => x !== sid);
    return see('/', [['Set-Cookie', 'MoodleSession=deleted; path=/; Max-Age=0']]);
  }
  return mk(404, '404', [html]);
}

const spy = (N: WebNet, t: string, k: SpyK) => (N.spy = [...N.spy.slice(-39), { t, k }]);

/** una petición (y las redirecciones que siga): lo que pasa en la red, paso a paso */
export function fetch(N: WebNet, f: Fetch): Trace {
  const hops: Hop[] = [];
  let url = f.url;
  let method = f.method ?? 'GET';
  let body = f.body;
  const follow = f.agent === 'browser' || !!f.follow;
  const end = (res: Res, why: string, v?: Verdict): Trace => ({ hops, res, why, final: null, url: hops.at(-1)?.url ?? url, v });
  for (let n = 0; n < 10; n++) {
    const u = parseUrl(url, f.agent === 'browser' ? 'https' : 'http');
    if (!u) return end('bad', `${url} no es una URL válida`);
    const hop: Hop = { url: urlStr(u), u, ip: null, steps: [] };
    hops.push(hop);
    // HSTS: el navegador ni lo intenta por http
    if (f.agent === 'browser' && u.scheme === 'http' && hstsActive(N, u.host)) {
      const to = urlStr({ ...u, scheme: 'https', port: u.port === 80 ? 443 : u.port });
      hop.steps.push({ k: 'hsts', host: u.host });
      hop.res = { status: 307, reason: 'Internal Redirect', headers: [['Location', to], ['Non-Authoritative-Reason', 'HSTS']], page: '', title: '' };
      url = to;
      continue;
    }
    const ip = isIp(u.host) ? u.host : (DNS[u.host] ?? null);
    if (!isIp(u.host)) spy(N, `DNS: ¿la IP de ${u.host}?`, 'dns');
    hop.steps.push({ k: 'dns', name: u.host, ip });
    if (!ip) return end('dns', `${u.host} no existe en el DNS`);
    hop.ip = ip;
    if (ip !== PROXY_IP) {
      hop.steps.push({ k: 'tcp', port: u.port, ok: false });
      return end('refused', ip.startsWith('10.') ? `${ip} es una IP privada del campus: desde el café no se llega` : `en ${ip} no hay ninguna web en el puerto ${u.port}`);
    }
    const open = u.port === 80 ? N.proxy.l80 : u.port === 443 ? N.proxy.l443 : false;
    hop.steps.push({ k: 'tcp', port: u.port, ok: open });
    if (!open) return end('refused', `el proxy no escucha en el puerto ${u.port}`);
    let enc = false;
    if (u.scheme === 'https') {
      if (u.port !== 443) return end('tls', 'en ese puerto no hay TLS');
      const s = site443(N, u.host);
      const c = s ? certOf(N, s.cert) : null;
      spy(N, `TLS → ${PROXY_IP}:443, SNI: ${u.host}`, 'sni');
      const { v, aia } = verify(N, c, u.host, f.agent);
      const bypass = v !== 'ok' && v !== 'nocert' && !!f.insecure && !(f.agent === 'browser' && hstsActive(N, u.host));
      hop.steps.push({ k: 'tls', sni: u.host, cert: c, v, aia, bypass });
      hop.tls = c ? { cert: c, v, aia, bypass } : null;
      if (v !== 'ok' && !bypass) return end('tls', whyTls(v, c, u.host, N.now), v);
      enc = true;
    }
    // la petición
    const jar = N.jar[u.host];
    const cookie = f.agent === 'browser' ? (jar && (!jar.secure || enc) ? `MoodleSession=${jar.v}` : undefined) : f.cookie;
    const headers: H[] = [['Host', u.host + (defPort(u) ? '' : ':' + u.port)], ['User-Agent', UA[f.agent]], ['Accept', f.agent === 'browser' ? 'text/html' : '*/*']];
    if (cookie) headers.push(['Cookie', cookie]);
    if (method === 'POST') headers.push(['Content-Type', 'application/x-www-form-urlencoded'], ['Content-Length', String(body?.length ?? 0)]);
    hop.req = { method, path: u.path, headers, body: method === 'POST' ? body : undefined };
    const line = `${method} ${u.path} HTTP/1.1`;
    const secret = !!cookie || (method === 'POST' && !!body);
    if (enc) spy(N, `${180 + (body?.length ?? 0) + (cookie ? 40 : 0)} bytes cifrados → ${PROXY_IP}:443`, 'enc');
    else {
      spy(N, `${line}  Host: ${u.host}`, 'plain');
      if (cookie) spy(N, `Cookie: ${cookie}`, 'secret');
      if (method === 'POST' && body) spy(N, body, /pass=/.test(body) ? 'secret' : 'plain');
    }
    hop.steps.push({ k: 'req', line, enc, secret });
    // el proxy
    let res: HRes;
    if (!enc && u.port === 443) res = mk(400, 'plain-https');
    else if (!enc && N.proxy.redirect && !u.path.startsWith('/.well-known/acme-challenge/')) res = mk(301, 'redir', [['Location', `https://${u.host}${u.path}`]]);
    else {
      const s = enc ? site443(N, u.host) : site80(N, u.host);
      if (!s) res = mk(200, 'nginx', [['Content-Type', 'text/html']]);
      else {
        const { b, ok } = backOf(N, s.up);
        hop.steps.push({ k: 'up', site: s.name, def: s.name !== u.host, to: s.up, back: b?.id ?? null, ok });
        if (!ok) {
          res = mk(502, '502', [['Content-Type', 'text/html']]);
          N.errlog = [
            ...N.errlog.slice(-19),
            `${fecha(N.now)} [error] connect() failed (111: Connection refused) while connecting to upstream, client: ${CLIENT_PUB}, server: ${s.name}, request: "${line}", upstream: "http://${s.up}${u.path}", host: "${u.host}"`,
          ];
        } else res = app(N, b!, method, u.path, body, cookie, enc);
      }
      if (enc && N.proxy.hsts) res.headers.push(['Strict-Transport-Security', 'max-age=31536000']);
    }
    res.headers = [['Server', 'nginx/1.26.2'], ['Date', httpDate(N.now)], ...res.headers];
    hop.res = res;
    N.access = [...N.access.slice(-19), `${CLIENT_PUB} - - [${fecha(N.now)}] "${line}" ${res.status} ${res.page ? 1800 + res.page.length * 37 : 0} "${UA[f.agent].split(' ')[0]}"${enc ? '' : ' (http)'}`];
    if (enc) spy(N, `${res.page === 'm-my' ? 2600 : 1400} bytes cifrados ← ${PROXY_IP}:443`, 'enc');
    else {
      spy(N, `HTTP/1.1 ${res.status} ${res.reason}${res.title && res.status === 200 ? `  «${res.title}»` : ''}`, 'plain');
      const sc = res.headers.find((h) => h[0] === 'Set-Cookie');
      if (sc) spy(N, `Set-Cookie: ${sc[1].split(';')[0]}`, 'secret');
    }
    hop.steps.push({ k: 'res', status: res.status, reason: res.reason, enc });
    // lo que guarda el navegador
    if (f.agent === 'browser') {
      const sc = res.headers.find((h) => h[0] === 'Set-Cookie');
      if (sc) {
        const v = sc[1].match(/MoodleSession=(\w+)/)?.[1];
        if (/Max-Age=0/.test(sc[1])) delete N.jar[u.host];
        else if (v) N.jar[u.host] = { v, secure: /Secure/.test(sc[1]) };
      }
      if (enc && !hop.tls?.bypass && res.headers.some((h) => h[0] === 'Strict-Transport-Security')) N.hstsOn[u.host] = N.now + 365;
    }
    const loc = res.headers.find((h) => h[0] === 'Location')?.[1];
    if (loc && res.status >= 300 && res.status < 400 && follow) {
      url = loc.startsWith('/') ? `${u.scheme}://${u.host}${defPort(u) ? '' : ':' + u.port}${loc}` : loc;
      if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === 'POST')) {
        method = 'GET';
        body = undefined;
      }
      continue;
    }
    const why = res.status >= 400 ? (res.status === 502 ? 'el proxy no consigue hablar con el servidor de dentro' : res.status === 404 ? 'esa página no existe' : res.reason) : res.status >= 300 ? `redirige a ${loc}` : `«${res.title}»`;
    return { hops, res: res.status >= 400 ? 'http' : 'ok', why, final: res, url: hop.url };
  }
  return end('loop', 'demasiadas redirecciones');
}

// ---------- certificados: crear, Let's Encrypt, renovar ----------
function newCert(N: WebNet, names: string[], issuer: Issuer, from: Day, to: Day, chain: boolean): Cert {
  N.seq++;
  const c: Cert = { id: `${issuer}-${N.seq}`, names: [...names], issuer, from, to, chain, serial: (0x3a7f00 + N.seq * 4099).toString(16).toUpperCase() + '9C1E' };
  N.proxy.certs.push(c);
  return c;
}
/** pone el certificado en los sitios cuyo nombre cubre */
function attach(N: WebNet, c: Cert) {
  for (const s of N.proxy.sites) if (nameOk(c, s.name)) s.cert = c.id;
}
export function checkNames(names: string[]): string | null {
  if (!names.length) return 'Escribe al menos un nombre';
  for (const n of names) if (!/^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(n)) return `${n} no es un nombre válido`;
  return null;
}
/** certbot: Let's Encrypt comprueba (por el puerto 80) que el dominio es tuyo */
export function acme(N: WebNet, names: string[]): { cert?: Cert; err?: string } {
  const e = checkNames(names);
  if (e) return { err: e };
  for (const n of names) {
    if (n.startsWith('*.')) return { err: `${n}: los comodines solo se pueden validar por DNS (dns-01), no por el puerto 80` };
    if (DNS[n] !== PROXY_IP) return { err: `DNS problem: NXDOMAIN looking up A for ${n}` };
  }
  if (!N.proxy.l80) return { err: `${names[0]}: Timeout during connect (likely firewall problem). Let's Encrypt entra por el puerto 80 para comprobar que el dominio es tuyo, y está cerrado` };
  const c = newCert(N, names, 'le', N.now, N.now + 90, true);
  attach(N, c);
  N.proxy.l443 = true;
  return { cert: c };
}
/** un certificado firmado por la CA de la UMCC, o autofirmado */
export function issue(N: WebNet, names: string[], issuer: 'umcc' | 'self'): { cert?: Cert; err?: string } {
  const e = checkNames(names);
  if (e) return { err: e };
  const c = newCert(N, names, issuer, N.now, N.now + 365, true);
  attach(N, c);
  return { cert: c };
}
export function delCert(N: WebNet, id: string) {
  N.proxy.certs = N.proxy.certs.filter((c) => c.id !== id);
  for (const s of N.proxy.sites) if (s.cert === id) s.cert = null;
}
/** certbot renew: renueva los de Let's Encrypt a los que les quedan 30 días o menos */
export function renew(N: WebNet, force = false): { done: string[]; fail: string[]; skip: string[] } {
  const r = { done: [] as string[], fail: [] as string[], skip: [] as string[] };
  for (const c of N.proxy.certs) {
    if (c.issuer !== 'le') continue;
    if (!force && c.to - N.now > 30) {
      r.skip.push(c.names[0]);
      continue;
    }
    if (!N.proxy.l80 || c.names.some((n) => DNS[n] !== PROXY_IP)) {
      r.fail.push(c.names[0]);
      continue;
    }
    c.from = N.now;
    c.to = N.now + 90;
    r.done.push(c.names[0]);
  }
  return r;
}
/** pasa el tiempo (con certbot.timer, cada día se intenta renovar) */
export function tick(N: WebNet, days: number) {
  let renewed = 0;
  for (let d = 0; d < days; d++) {
    N.now++;
    if (N.proxy.auto) renewed += renew(N).done.length;
  }
  return renewed;
}

// ---------- pruebas sin tocar nada ----------
export const clone = (N: WebNet): WebNet => JSON.parse(JSON.stringify(N));
export const visit = (N: WebNet, url: string, o: Partial<Fetch> = {}) => fetch(clone(N), { url, agent: 'browser', ...o });
/** ¿se llega por https, sin avisos, a la aplicación que toca? */
export function httpsOk(N: WebNet, host: string, agent: 'browser' | 'curl' = 'browser') {
  const t = fetch(clone(N), { url: `https://${host}/`, agent, follow: true });
  return t.res === 'ok' && t.hops.every((h) => !h.tls || h.tls.v === 'ok') && pageApp(t.final?.page) === APP_OF[host];
}
/** ¿http://… acaba en https? */
export function upgrades(N: WebNet, host: string) {
  const t = visit(N, `http://${host}/`);
  return t.res === 'ok' && t.url.startsWith('https://') && t.hops.every((h) => !h.tls || h.tls.v === 'ok');
}
/** Ana entra en Moodle desde un enlace (http o https): ¿llega a su área? ¿vio el espía la contraseña? */
export function loginFrom(N0: WebNet, start: string) {
  const N = clone(N0);
  N.spy = [];
  const a = fetch(N, { url: start, agent: 'browser' });
  if (a.res !== 'ok' || !a.final?.page.startsWith('m-login')) return { ok: false, leak: N.spy.some((s) => s.k === 'secret') };
  const o = parseUrl(a.url)!;
  const b = fetch(N, { url: `${o.scheme}://${o.host}/login`, method: 'POST', body: LOGIN_BODY, agent: 'browser' });
  return { ok: b.final?.page === 'm-my', leak: N.spy.some((s) => s.k === 'secret') };
}
/** quedan días del certificado de un sitio */
export const daysLeft = (N: WebNet, c: Cert) => c.to - N.now;

// ---------- nginx -T ----------
export function nginxConf(N: WebNet): string {
  const P = N.proxy;
  const out: string[] = ['# /etc/nginx/sites-enabled/umcc.conf'];
  const loc = (s: Site) => [`    location / {`, `        proxy_pass http://${s.up};`, `        proxy_set_header Host $host;`, `        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`, `        proxy_set_header X-Forwarded-Proto $scheme;`, `    }`];
  if (P.l80)
    for (const s of P.sites) {
      out.push('server {', '    listen 80;', `    server_name ${s.name};`);
      if (P.redirect) out.push('    location /.well-known/acme-challenge/ { root /var/www/certbot; }', '    location / { return 301 https://$host$request_uri; }');
      else out.push(...loc(s));
      out.push('}');
    }
  if (P.l443)
    for (const s of P.sites) {
      const c = certOf(N, s.cert);
      if (!c) continue;
      out.push('server {', '    listen 443 ssl;', '    http2 on;', `    server_name ${s.name};`, `    ssl_certificate     ${certPath(c)};`, `    ssl_certificate_key ${keyPath(c)};`, '    ssl_protocols TLSv1.2 TLSv1.3;');
      if (P.hsts) out.push('    add_header Strict-Transport-Security "max-age=31536000" always;');
      out.push(...loc(s), '}');
    }
  if (out.length === 1) out.push('# (vacío: nginx no escucha en ningún puerto)');
  return out.join('\n');
}
