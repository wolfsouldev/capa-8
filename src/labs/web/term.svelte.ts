// Terminales del laboratorio de HTTP y TLS: el portátil de Ana (curl, openssl s_client, dig), el espía (tcpdump),
// el proxy (nginx, certbot, los registros) y los servidores de dentro (systemctl).
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, setFlag, certNew, doRenew, backSet } from './store.svelte';
import { curlRun } from './run.svelte';
import { DNS, ISSUER, verify, curlErr, nginxConf, gmt, fecha, certPath, certOf, parseUrl, PROXY_IP, type Hop, type Trace, type Cert, type Verdict } from '../../engine/web';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);

export const TERMS = [
  { id: 'alumno', name: 'Portátil de Ana', ip: '192.168.1.23', user: 'ana', host: 'portatil' },
  { id: 'espia', name: 'Espía (mismo Wi-Fi)', ip: '192.168.1.66', user: 'root', host: 'espia' },
  { id: 'proxy', name: 'Proxy nginx', ip: '198.51.100.2', user: 'root', host: 'proxy' },
  { id: 'moodle', name: 'Servidor Moodle', ip: '10.34.1.10', user: 'root', host: 'moodle' },
  { id: 'notas', name: 'Servidor Notas', ip: '10.34.1.20', user: 'root', host: 'notas' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export function termNet(): SimNet {
  const h = termOf();
  return new SimNet({
    hostname: h.host,
    user: h.user,
    iface: { name: h.id === 'alumno' || h.id === 'espia' ? 'wlan0' : 'eth0', kind: 'ether', mac: '52:54:00:12:34:' + h.ip.split('.')[3].padStart(2, '0').slice(-2), ip: h.ip, prefix: 24, up: true, carrier: true, mtu: 1500 },
    gw: h.ip.replace(/\.\d+$/, '.1'),
    dns: ['203.0.113.53'],
    lan: [],
    internet: false,
    wan: [],
    zone: {},
  });
}

// ---------- curl ----------
function hdrLines(h: Hop, I: boolean): Line[] {
  const out: Line[] = [];
  if (h.req) {
    out.push(L(['> ', 'mute'], [`${h.req.method} ${h.req.path} HTTP/1.1`, 'key']));
    for (const [k, v] of h.req.headers) out.push(L(['> ', 'mute'], [k + ': ', 'key'], v));
    out.push(M('>'));
    if (h.req.body) out.push(L(['* ', 'mute'], ['upload: ', 'mute'], [h.req.body, 'val']));
  }
  if (h.res) {
    out.push(L(['< ', 'mute'], [`HTTP/1.1 ${h.res.status} ${h.res.reason}`, h.res.status >= 400 ? 'err' : h.res.status >= 300 ? 'val' : 'ok']));
    for (const [k, v] of h.res.headers) out.push(L(['< ', 'mute'], [k + ': ', 'key'], v));
    out.push(M('<'));
  }
  void I;
  return out;
}
function tlsLines(h: Hop): Line[] {
  const t = h.tls;
  if (!t) return [];
  const c = t.cert;
  const I = ISSUER[c.issuer];
  const iss = c.issuer === 'le' ? "C=US; O=Let's Encrypt; CN=R11" : c.issuer === 'umcc' ? 'O=UMCC; CN=CA de la UMCC' : `CN=${c.names[0]}`;
  return [
    M(`* TLSv1.3 (OUT), TLS handshake, Client hello (1):`),
    M(`* TLSv1.3 (IN), TLS handshake, Server hello (2):`),
    M(`* TLSv1.3 (IN), TLS handshake, Certificate (11):`),
    M(`* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519`),
    L(['* Server certificate:', 'mute']),
    L(['*  subject: ', 'mute'], `CN=${c.names[0]}`),
    L(['*  start date: ', 'mute'], gmt(c.from)),
    L(['*  expire date: ', 'mute'], [gmt(c.to), G.S.now > c.to ? 'err' : '']),
    L(['*  subjectAltName: ', 'mute'], c.names.includes(h.u.host) ? `host "${h.u.host}" matched cert's "${h.u.host}"` : [`no match for "${h.u.host}" (${c.names.join(', ')})`, 'err']),
    L(['*  issuer: ', 'mute'], iss),
    t.v === 'ok' ? L(['*  SSL certificate verify ok.', 'ok']) : L([`*  SSL certificate verify result: ${t.v} (aceptado con -k)`, 'err']),
    ...(I.cn ? [] : []),
  ];
}
function bodyLines(h: Hop): Line[] {
  const r = h.res;
  if (!r) return [];
  if (r.status === 301) return [L('<html><head><title>', ['301 Moved Permanently', 'val'], '</title></head>'), L('<body><center><h1>301 Moved Permanently</h1></center><hr><center>nginx/1.26.2</center></body></html>')];
  if (r.status === 303) return [];
  return [L('<!doctype html><title>', [r.title, r.status >= 400 ? 'err' : 'val'], '</title>…')];
}
function curl(args: string[]): RunResult {
  const v = args.includes('-v') || args.includes('--verbose');
  const I = args.includes('-I') || args.includes('--head');
  const Lf = args.includes('-L') || args.includes('--location');
  const k = args.includes('-k') || args.includes('--insecure');
  const di = args.findIndex((a) => a === '-d' || a === '--data');
  const bi = args.findIndex((a) => a === '-b' || a === '--cookie');
  const body = di >= 0 ? args[di + 1]?.replace(/^['"]|['"]$/g, '') : undefined;
  const cookie = bi >= 0 ? args[bi + 1]?.replace(/^['"]|['"]$/g, '') : undefined;
  const skip = new Set([di + 1, bi + 1, args.indexOf('-X') + 1].filter((x) => x > 0));
  const url = args.find((a, i) => !a.startsWith('-') && !skip.has(i));
  if (!url) return one('curl', args, [E("curl: try 'curl --help' for more information")], false);
  const u = parseUrl(url);
  if (!u) return one('curl', args, [E(`curl: (3) URL rejected: Malformed input to a URL function`)], false);
  const t: Trace = curlRun({ url, method: body ? 'POST' : I ? 'HEAD' : 'GET', body, insecure: k, follow: Lf, cookie });
  gev.add('cmd-curl' + (v ? '-v' : '') + (I ? '-I' : ''));
  const out: Line[] = [];
  for (const [i, h] of t.hops.entries()) {
    if (v) {
      if (i) out.push(M(`* Issue another request to this URL: '${h.url}'`));
      if (h.ip) out.push(M(`* Host ${h.u.host}:${h.u.port} was resolved.`), M(`*   Trying ${h.ip}:${h.u.port}...`));
      const tcp = h.steps.find((s) => s.k === 'tcp');
      if (tcp && tcp.k === 'tcp' && tcp.ok) out.push(M(`* Connected to ${h.u.host} (${h.ip}) port ${h.u.port}`));
      out.push(...tlsLines(h), ...hdrLines(h, I));
    } else if (I && h.res) {
      out.push(L([`HTTP/1.1 ${h.res.status} ${h.res.reason}`, h.res.status >= 400 ? 'err' : h.res.status >= 300 ? 'val' : 'ok']), ...h.res.headers.map(([a, b]) => L([a + ': ', 'key'], b)), L(''));
    }
  }
  const last = t.hops.at(-1);
  if (t.res === 'dns') out.push(E(`curl: (6) Could not resolve host: ${u.host}`));
  else if (t.res === 'refused') out.push(E(`curl: (7) Failed to connect to ${u.host} port ${last?.u.port} after 3 ms: Couldn't connect to server`), M(`(${t.why})`));
  else if (t.res === 'tls') {
    out.push(E(curlErr(t.v!, last!.u.host)));
    if (t.v !== 'nocert') out.push(M(`(${t.why}. curl -k se lo salta, pero entonces no sabes con quién hablas)`));
  } else if (t.res === 'loop') out.push(E('curl: (47) Maximum (50) redirects followed'));
  else if (!I && last) out.push(...bodyLines(last));
  if (!v && t.final && t.final.status >= 300 && t.final.status < 400 && !Lf && !I) out.push(M(`(redirige a ${t.final.headers.find((h) => h[0] === 'Location')?.[1]}; con -L, curl la sigue)`));
  return one('curl', args, out, t.res === 'ok' || t.res === 'http', 400);
}

// ---------- openssl s_client ----------
const VCODE: Record<Verdict, string> = { ok: '0 (ok)', expired: '10 (certificate has expired)', future: '9 (certificate is not yet valid)', name: '0 (ok)', untrusted: '19 (self-signed certificate in certificate chain)', self: '18 (self-signed certificate)', chain: '21 (unable to verify the first certificate)', nocert: '' };
function sClient(args: string[]): RunResult {
  const ci = args.indexOf('-connect');
  const si = args.indexOf('-servername');
  const tgt = ci >= 0 ? args[ci + 1] : args.find((a) => /:\d+$/.test(a));
  if (!tgt) return one('openssl', args, [E('uso: openssl s_client -connect moodle.umcc.cu:443 [-servername nombre]')], false);
  const [host, port] = tgt.split(':');
  const sni = si >= 0 ? args[si + 1] : host;
  gev.add('cmd-openssl');
  const ip = DNS[host] ?? (/^\d/.test(host) ? host : null);
  if (!ip) return one('openssl', args, [E(`BIO_lookup_ex:system lib: ${host}: Name or service not known`), E('connect:errno=2')], false);
  if (ip !== PROXY_IP || +port !== 443 || !G.S.proxy.l443) return one('openssl', args, [E(`${host}:${port}: Connection refused`), E('connect:errno=111')], false, 300);
  const L443 = G.S.proxy.sites.filter((s) => certOf(G.S, s.cert));
  const site = L443.find((s) => s.name === sni) ?? L443[0];
  const c = site ? certOf(G.S, site.cert) : null;
  if (!c) return one('openssl', args, [L('CONNECTED(00000003)'), E('40C7A1E3F27F0000:error:0A000410:SSL routines:ssl3_read_bytes:ssl/tls alert handshake failure'), M('(nginx escucha en el 443 pero no tiene certificado)')], false, 300);
  const { v } = verify(G.S, c, sni, 'curl');
  gev.add('openssl-' + v);
  const I = ISSUER[c.issuer];
  const leafI = c.issuer === 'le' ? "C = US, O = Let's Encrypt, CN = R11" : c.issuer === 'umcc' ? 'O = UMCC, CN = CA de la UMCC' : `CN = ${c.names[0]}`;
  const out: Line[] = [L('CONNECTED(00000003)')];
  if (c.issuer === 'le' && c.chain) out.push(M('depth=2 C = US, O = Internet Security Research Group, CN = ISRG Root X1'), M('verify return:1'), M("depth=1 C = US, O = Let's Encrypt, CN = R11"), M('verify return:1'));
  if (c.issuer === 'umcc') out.push(M('depth=1 O = UMCC, CN = CA de la UMCC'), v === 'untrusted' ? E('verify error:num=19:self-signed certificate in certificate chain') : M('verify return:1'));
  out.push(M(`depth=0 CN = ${c.names[0]}`));
  if (v === 'chain') out.push(E('verify error:num=20:unable to get local issuer certificate'), E('verify error:num=21:unable to verify the first certificate'));
  if (v === 'self') out.push(E('verify error:num=18:self-signed certificate'));
  if (v === 'expired') out.push(E('verify error:num=10:certificate has expired'));
  out.push(M('---'), L(['Certificate chain', 'key']), L(` 0 s:CN = ${c.names[0]}`), L(`   i:${leafI}`), L(`   v:NotBefore: ${gmt(c.from)}; NotAfter: `, [gmt(c.to), G.S.now > c.to ? 'err' : '']));
  if (c.issuer === 'le' && c.chain) out.push(L(" 1 s:C = US, O = Let's Encrypt, CN = R11"), L('   i:C = US, O = Internet Security Research Group, CN = ISRG Root X1'));
  out.push(M('---'), L(['Server certificate', 'key']), M('-----BEGIN CERTIFICATE-----'), M('MIIFBjCCA+6gAwIBAgISBK… (recortado)'), M('-----END CERTIFICATE-----'), L(`subject=CN = ${c.names[0]}`), L(`issuer=${leafI}`), M('---'), L('New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384'));
  out.push(L('Verify return code: ', [VCODE[v], v === 'ok' || v === 'name' ? 'ok' : 'err']));
  if (v === 'name') out.push(M(`(ojo: s_client no compara el nombre. El certificado es para ${c.names.join(', ')}, no para ${sni}: el navegador y curl sí lo rechazan. Prueba con -verify_hostname ${sni})`));
  void I;
  return one('openssl', args, out, v === 'ok', 500);
}
function x509(args: string[]): RunResult {
  const ii = args.indexOf('-in');
  const path = ii >= 0 ? args[ii + 1] : '';
  const c = G.S.proxy.certs.find((x) => certPath(x) === path || certPath({ ...x, chain: !x.chain }) === path);
  if (!c) return one('openssl', args, [E(`Could not open file or uri for loading certificate from ${path || '(nada)'}`), M(`(los que hay: ${G.S.proxy.certs.map(certPath).join(', ') || 'ninguno'})`)], false);
  gev.add('cmd-x509');
  return one('openssl', args, [L(`subject=CN = ${c.names[0]}`), L(`issuer=${c.issuer === 'le' ? "C = US, O = Let's Encrypt, CN = R11" : c.issuer === 'umcc' ? 'O = UMCC, CN = CA de la UMCC' : 'CN = ' + c.names[0]}`), L(`notBefore=${gmt(c.from)}`), L('notAfter=', [gmt(c.to), G.S.now > c.to ? 'err' : 'val']), L(`X509v3 Subject Alternative Name: ${c.names.map((n) => 'DNS:' + n).join(', ')}`)]);
}

// ---------- el portátil ----------
function alumno(cmd: string, args: string[]): RunResult | null {
  if (cmd === 'curl') return curl(args);
  if (cmd === 'openssl' && args[0] === 's_client') return sClient(args.slice(1));
  if (cmd === 'openssl') return one('openssl', args, [E('Aquí: openssl s_client -connect moodle.umcc.cu:443')], false);
  if (cmd === 'dig' || cmd === 'nslookup' || cmd === 'host') {
    const name = args.find((a) => !a.startsWith('@') && !a.startsWith('+') && !a.startsWith('-')) ?? 'moodle.umcc.cu';
    const ip = DNS[name];
    gev.add('cmd-dig');
    if (!ip) return one(cmd, args, [M(';; ->>HEADER<<- opcode: QUERY, status: '), E('NXDOMAIN'), M(`(${name} no existe)`)], false, 300);
    return one(cmd, args, [M(';; ->>HEADER<<- opcode: QUERY, status: NOERROR'), L(';; ANSWER SECTION:'), L(`${name}.\t300\tIN\tA\t`, [ip, 'val'])], true, 300);
  }
  if (cmd === 'help')
    return one('help', args, [
      M('Órdenes en el portátil de Ana:'),
      ...([
        ['curl -v http://moodle.umcc.cu', 'la petición y la respuesta, con cabeceras'],
        ['curl -I https://moodle.umcc.cu', 'solo las cabeceras de la respuesta'],
        ['curl -L http://moodle.umcc.cu', 'seguir las redirecciones'],
        ['curl -k https://…', 'no comprobar el certificado (¡ojo!)'],
        ["curl -d 'user=ana&pass=…' URL/login", 'mandar un formulario (POST)'],
        ['openssl s_client -connect moodle.umcc.cu:443', 'el handshake TLS y la cadena'],
        ['dig moodle.umcc.cu', 'la IP de un nombre'],
      ] as [string, string][]).map(([a, d]) => L([a.padEnd(44), 'key'], [d, 'mute'])),
    ]);
  return null;
}
// ---------- el espía ----------
function espia(cmd: string, args: string[]): RunResult | null {
  if (cmd === 'tcpdump') {
    const pi = args.indexOf('port');
    const port = pi >= 0 ? +args[pi + 1] : 0;
    const rows = G.S.spy.filter((s) => !port || (port === 80 ? s.k === 'plain' || s.k === 'secret' : port === 443 ? s.k === 'sni' || s.k === 'enc' : port === 53 ? s.k === 'dns' : false));
    gev.add('cmd-tcpdump');
    if (rows.some((r) => r.k === 'secret')) gev.add('tcpdump-secret');
    const head = [M(`tcpdump: listening on wlan0, link-type EN10MB (Ethernet), snapshot length 262144 bytes${port ? `, filtro: port ${port}` : ''}`)];
    if (!rows.length) return one('tcpdump', args, [...head, M('(nada todavía: que Ana abra alguna web y vuelve a mirar)')]);
    const T: Record<string, string> = { secret: 'err', plain: '', enc: 'ok', dns: 'val', sni: 'val' };
    return one('tcpdump', args, [...head, ...rows.slice(-16).map((r, i) => L([`10:0${Math.floor(i / 6)}:${String(10 + ((i * 7) % 50)).padStart(2, '0')}  `, 'mute'], [r.t, T[r.k]])), M(`${rows.length} paquetes capturados${rows.some((r) => r.k === 'secret') ? '. Los rojos llevan contraseñas o cookies, legibles.' : ''}`)], true, 300);
  }
  if (cmd === 'help') return one('help', args, [M('El espía está en el mismo Wi-Fi abierto que Ana. Ve pasar todo lo que ella manda.'), L(['tcpdump -i wlan0 -A'.padEnd(30), 'key'], ['todo lo capturado', 'mute']), L(['tcpdump port 80'.padEnd(30), 'key'], ['solo http', 'mute']), L(['tcpdump port 443'.padEnd(30), 'key'], ['solo https', 'mute'])]);
  return null;
}
// ---------- el proxy ----------
function proxy(cmd: string, args: string[]): RunResult | null {
  const a = args.join(' ');
  if (cmd === 'nginx') {
    if (args.includes('-T')) {
      gev.add('cmd-nginx-T');
      return one('nginx', args, [M('nginx: the configuration file /etc/nginx/nginx.conf syntax is ok'), ...nginxConf(G.S).split('\n').map((l) => (l.startsWith('#') ? M(l) : L(l)))]);
    }
    if (args.includes('-t')) {
      gev.add('cmd-nginx-t');
      return one('nginx', args, [L('nginx: the configuration file /etc/nginx/nginx.conf ', ['syntax is ok', 'ok']), L('nginx: configuration file /etc/nginx/nginx.conf ', ['test is successful', 'ok'])]);
    }
    return one('nginx', args, [E('Aquí: nginx -t (comprobar) o nginx -T (ver la configuración)')], false);
  }
  if (cmd === 'systemctl') {
    if (/certbot\.timer/.test(a) && /enable|start/.test(a)) {
      setFlag('auto', true);
      return one(cmd, args, [M('Created symlink /etc/systemd/system/timers.target.wants/certbot.timer → /usr/lib/systemd/system/certbot.timer.')]);
    }
    if (/certbot\.timer/.test(a) && /disable|stop/.test(a)) {
      setFlag('auto', false);
      return one(cmd, args, [M('Removed "/etc/systemd/system/timers.target.wants/certbot.timer".')]);
    }
    if (args[0] === 'list-timers') return one(cmd, args, G.S.proxy.auto ? [L('NEXT                         LEFT      UNIT'), L('Tue 2026-12-22 03:41:00 UTC  15h left  ', ['certbot.timer', 'val'])] : [M('0 timers listed. (certbot.timer no está activo: systemctl enable --now certbot.timer)')]);
    if (/reload|restart/.test(a)) {
      gev.add('nginx-reload');
      return one(cmd, args, [M('(nginx recarga la configuración sin cortar las conexiones. En el laboratorio, lo del panel ya está aplicado)')]);
    }
    if (/status/.test(a)) return one(cmd, args, [L(['● ', 'ok'], 'nginx.service - A high performance web server and a reverse proxy server'), L('     Active: ', ['active (running)', 'ok'], ' since Mon 2026-12-21')]);
  }
  if (cmd === 'certbot') {
    if (args[0] === 'certificates') {
      gev.add('cmd-certbot-certificates');
      const le = G.S.proxy.certs.filter((c) => c.issuer === 'le');
      if (!le.length) return one(cmd, args, [M('No certificates found.')]);
      return one(cmd, args, le.flatMap((c: Cert) => [L(`  Certificate Name: ${c.names[0]}`), L(`    Domains: ${c.names.join(' ')}`), L('    Expiry Date: ', [`${fecha(c.to)} (${G.S.now > c.to ? 'INVALID: EXPIRED' : `VALID: ${c.to - G.S.now} days`})`, G.S.now > c.to ? 'err' : 'ok']), L(`    Certificate Path: ${certPath({ ...c, chain: true })}`)]));
    }
    if (args[0] === 'renew') {
      gev.add('cmd-certbot-renew');
      const r = doRenew(args.includes('--force-renewal'));
      return one(cmd, args, [
        ...r.skip.map((n) => L(`Processing /etc/letsencrypt/renewal/${n}.conf: `, ['Certificate not yet due for renewal', 'mute'])),
        ...r.done.map((n) => L(`Processing /etc/letsencrypt/renewal/${n}.conf: `, ['Renewing an existing certificate', 'ok'])),
        ...r.fail.map((n) => E(`Failed to renew certificate ${n}: Timeout during connect (puerto 80 cerrado)`)),
        r.fail.length ? E('Some renewals failed.') : r.done.length ? L(['Congratulations, all renewals succeeded.', 'ok']) : M('No renewals were attempted.'),
      ], !r.fail.length, 700);
    }
    const names: string[] = [];
    args.forEach((x, i) => (x === '-d' || x === '--domains') && args[i + 1] && names.push(...args[i + 1].split(',')));
    if (!names.length) return one(cmd, args, [E('Uso: certbot --nginx -d moodle.umcc.cu -d notas.umcc.cu'), M('     certbot certificates  |  certbot renew')], false);
    gev.add('cmd-certbot');
    const e = certNew(names, 'le');
    if (e) return one(cmd, args, [L(`Requesting a certificate for ${names.join(' and ')}`), E('Certbot failed to authenticate some domains (authenticator: nginx).'), E(`  Detail: ${e}`)], false, 900);
    const c = G.S.proxy.certs.at(-1)!;
    return one(cmd, args, [L(`Requesting a certificate for ${names.join(' and ')}`), L(['Successfully received certificate.', 'ok']), L(`Certificate is saved at: ${certPath(c)}`), L(`This certificate expires on ${fecha(c.to)}.`), L(`Successfully deployed certificate for ${names.join(' and ')} to /etc/nginx/sites-enabled/umcc.conf`), M('(se ha puesto solo en los sitios cuyo nombre cubre, y nginx ya escucha en el 443)')], true, 1200);
  }
  if (cmd === 'tail' || cmd === 'cat' || cmd === 'less') {
    const f = args.find((x) => x.includes('/')) ?? '';
    if (/access/.test(f)) {
      gev.add('tail-access');
      return one(cmd, args, G.S.access.length ? G.S.access.slice(-10).map((l) => L(l)) : [M('(vacío)')]);
    }
    if (/error/.test(f)) {
      gev.add('tail-error');
      return one(cmd, args, G.S.errlog.length ? G.S.errlog.slice(-6).map((l) => E(l)) : [M('(vacío: ningún error)')]);
    }
    return one(cmd, args, [E(`${cmd}: ${f || '(nada)'}: No such file or directory`), M('(prueba /var/log/nginx/access.log o /var/log/nginx/error.log)')], false);
  }
  if (cmd === 'openssl' && args[0] === 'x509') return x509(args.slice(1));
  if (cmd === 'curl') {
    const url = args.find((x) => !x.startsWith('-')) ?? '';
    const m = url.match(/^(?:http:\/\/)?(\d+\.\d+\.\d+\.\d+):(\d+)/);
    if (!m) return one(cmd, args, [M('(desde el proxy, prueba los servidores de dentro: curl http://10.34.1.10:8080/ o curl http://10.34.1.20:3000/)')], false);
    const b = G.S.back.find((x) => x.ip === m[1]);
    gev.add('proxy-curl');
    if (!b || !b.up || b.port !== +m[2]) return one(cmd, args, [E(`curl: (7) Failed to connect to ${m[1]} port ${m[2]} after 0 ms: Couldn't connect to server`), M(b && b.up ? `(${b.name} escucha en el ${b.port}, no en el ${m[2]})` : b ? `(${b.name} está parado)` : '')], false);
    gev.add('proxy-curl-ok');
    return one(cmd, args, [L('<!doctype html><title>', [b.app === 'moodle' ? 'Moodle UMCC' : 'Secretaría UMCC: notas', 'val'], '</title>…')]);
  }
  if (cmd === 'ss' || cmd === 'netstat') return one(cmd, args, [L('State   Local Address:Port   Process'), ...(G.S.proxy.l80 ? [L('LISTEN  0.0.0.0:', ['80', 'val'], '            nginx')] : []), ...(G.S.proxy.l443 ? [L('LISTEN  0.0.0.0:', ['443', 'val'], '           nginx')] : [])]);
  if (cmd === 'help')
    return one('help', args, [
      M('Órdenes en el proxy (nginx):'),
      ...([
        ['nginx -T', 'ver la configuración entera'],
        ['certbot --nginx -d moodle.umcc.cu -d notas.umcc.cu', "pedir un certificado a Let's Encrypt"],
        ['certbot certificates', 'los certificados y cuándo caducan'],
        ['certbot renew', 'renovar los que caducan pronto'],
        ['systemctl enable --now certbot.timer', 'renovar solo, cada día'],
        ['tail /var/log/nginx/error.log', 'los errores (502…)'],
        ['tail /var/log/nginx/access.log', 'cada petición que llega'],
        ['curl http://10.34.1.10:8080/', 'probar Moodle sin pasar por el proxy'],
        ['openssl x509 -in <fichero> -noout -dates', 'las fechas de un certificado'],
      ] as [string, string][]).map(([x, d]) => L([x.padEnd(52), 'key'], [d, 'mute'])),
    ]);
  return null;
}
// ---------- Moodle y Notas ----------
function backend(cmd: string, args: string[]): RunResult | null {
  const b = G.S.back.find((x) => x.id === G.S.term)!;
  const a = args.join(' ');
  if (cmd === 'systemctl') {
    if (/start|restart/.test(a)) {
      backSet(b.id, true);
      gev.add('cmd-start-' + b.id);
      return one(cmd, args, [M(`(${b.id}.service arrancado)`)], true, 600);
    }
    if (/stop/.test(a)) {
      backSet(b.id, false);
      return one(cmd, args, [M(`(${b.id}.service parado)`)]);
    }
    if (/status/.test(a)) {
      gev.add('cmd-status-' + b.id);
      return one(cmd, args, [L([b.up ? '● ' : '○ ', b.up ? 'ok' : 'err'], `${b.id}.service - ${b.name} (puerto ${b.port})`), L('     Active: ', b.up ? ['active (running)', 'ok'] : ['inactive (dead)', 'err'])]);
    }
  }
  if (cmd === 'ss' || cmd === 'netstat') return one(cmd, args, [L('State   Local Address:Port'), ...(b.up ? [L('LISTEN  0.0.0.0:', [String(b.port), 'val'])] : [M('(nada escuchando)')])]);
  if (cmd === 'curl') return b.up ? one(cmd, args, [L('<!doctype html><title>', [b.app === 'moodle' ? 'Moodle UMCC' : 'Secretaría UMCC: notas', 'val'], '</title>…')]) : one(cmd, args, [E(`curl: (7) Failed to connect to localhost port ${b.port}: Connection refused`)], false);
  if (cmd === 'help') return one('help', args, [M(`El servidor ${b.name}. Escucha en el puerto ${b.port}, solo dentro del campus.`), L([`systemctl status ${b.id}`.padEnd(28), 'key'], ['¿está funcionando?', 'mute']), L([`systemctl start ${b.id}`.padEnd(28), 'key'], ['arrancarlo', 'mute']), L(['ss -tlnp'.padEnd(28), 'key'], ['en qué puerto escucha', 'mute'])]);
  return null;
}

export function termPre(lineIn: string): RunResult | null {
  const [c0, ...a0] = lineIn.trim().split(/\s+/).filter(Boolean);
  if (!c0) return null;
  const cmd = c0 === 'sudo' ? a0[0] : c0;
  const args = c0 === 'sudo' ? a0.slice(1) : a0;
  const t = G.S.term;
  return t === 'alumno' ? alumno(cmd, args) : t === 'espia' ? espia(cmd, args) : t === 'proxy' ? proxy(cmd, args) : backend(cmd, args);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
