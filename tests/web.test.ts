import { describe, it, expect } from 'vitest';
import { fetch, visit, httpsOk, upgrades, loginFrom, acme, issue, renew, tick, nginxConf, parseUrl, verify, LOGIN_BODY, type WebNet } from '../src/engine/web';
import { net, good, basic, site, cert, MOODLE, NOTAS, LE_BOTH, LE_M } from '../src/labs/web/scene';

const B = (N: WebNet, url: string, o = {}) => fetch(N, { url, agent: 'browser', ...o });
const C = (N: WebNet, url: string, o = {}) => fetch(N, { url, agent: 'curl', ...o });

describe('HTTP', () => {
  it('una petición http llega a Moodle a través del proxy', () => {
    const N = net();
    const t = C(N, 'http://moodle.umcc.cu/');
    expect(t.res).toBe('ok');
    expect(t.final?.page).toBe('m-home');
    expect(t.hops[0].steps.map((s) => s.k)).toEqual(['dns', 'tcp', 'req', 'up', 'res']);
    expect(N.access.length).toBe(1);
  });
  it('404, nombre que no existe y puerto cerrado', () => {
    const N = net();
    expect(C(N, 'http://moodle.umcc.cu/nada').final?.status).toBe(404);
    expect(C(N, 'http://intranet.umcc.cu/').res).toBe('dns');
    expect(C(N, 'https://moodle.umcc.cu/').res).toBe('refused');
    expect(C(N, 'http://10.34.1.10:8080/').res).toBe('refused');
  });
  it('el Host decide: sin sitio para notas, sale Moodle (el sitio por defecto)', () => {
    const N = net({ sites: [site(MOODLE)] });
    expect(C(N, 'http://notas.umcc.cu/').final?.page).toBe('m-home');
    N.proxy.sites.push(site(NOTAS));
    expect(C(N, 'http://notas.umcc.cu/').final?.page).toBe('notas');
  });
  it('login por http: el espía ve la contraseña y la cookie', () => {
    const N = net();
    const t = B(N, 'http://moodle.umcc.cu/login', { method: 'POST', body: LOGIN_BODY });
    expect(t.final?.page).toBe('m-my');
    expect(N.spy.some((s) => s.k === 'secret' && s.t.includes('Ana2026!'))).toBe(true);
    expect(N.jar[MOODLE]).toBeTruthy();
    expect(B(N, 'http://moodle.umcc.cu/my').final?.page).toBe('m-my');
    expect(C(N, 'http://moodle.umcc.cu/my', { follow: true }).final?.page).toBe('m-login');
  });
  it('curl no sigue redirecciones sin -L', () => {
    const N = basic({ redirect: true });
    expect(C(N, 'http://moodle.umcc.cu/').final?.status).toBe(301);
    expect(C(N, 'http://moodle.umcc.cu/', { follow: true }).url).toBe('https://moodle.umcc.cu/');
  });
  it('502 si el servidor de dentro está caído o el puerto está mal', () => {
    const N = net({ moodleUp: false });
    expect(C(N, 'http://moodle.umcc.cu/').final?.status).toBe(502);
    expect(N.errlog[0]).toMatch(/Connection refused/);
    const M = net({ sites: [site(MOODLE, null, '10.34.1.10:80')] });
    expect(C(M, 'http://moodle.umcc.cu/').final?.status).toBe(502);
  });
});

describe('TLS', () => {
  it('https con certificado válido: el espía solo ve el SNI y bytes cifrados', () => {
    const N = basic();
    const t = B(N, 'https://moodle.umcc.cu/login', { method: 'POST', body: LOGIN_BODY });
    expect(t.final?.page).toBe('m-my');
    expect(N.spy.some((s) => s.k === 'secret')).toBe(false);
    expect(N.spy.some((s) => s.k === 'sni' && s.t.includes(MOODLE))).toBe(true);
    expect(N.jar[MOODLE].secure).toBe(true);
  });
  it('errores de certificado: nombre, caducado, CA desconocida, autofirmado, cadena', () => {
    const name = basic({ certs: [LE_M], sites: [site(MOODLE, 'le-1'), site(NOTAS)] });
    expect(B(name, 'https://notas.umcc.cu/').v).toBe('name');
    const exp = basic({ now: 75 });
    expect(B(exp, 'https://moodle.umcc.cu/').v).toBe('expired');
    const ca = basic({ certs: [cert('le-1', 'umcc', [MOODLE, NOTAS], 0, 365)] });
    expect(B(ca, 'https://moodle.umcc.cu/').v).toBe('untrusted');
    ca.trust = true;
    expect(httpsOk(ca, MOODLE)).toBe(true);
    const self = basic({ certs: [cert('le-1', 'self', [MOODLE, NOTAS], 0, 365)] });
    expect(verify(self, self.proxy.certs[0], MOODLE, 'browser').v).toBe('self');
    const ch = basic({ certs: [{ ...LE_BOTH, chain: false }] });
    expect(httpsOk(ch, MOODLE, 'browser')).toBe(true);
    expect(httpsOk(ch, MOODLE, 'curl')).toBe(false);
    expect(C(ch, 'https://moodle.umcc.cu/').v).toBe('chain');
  });
  it('saltarse el aviso funciona, salvo con HSTS', () => {
    const N = good();
    B(N, 'https://moodle.umcc.cu/');
    expect(N.hstsOn[MOODLE]).toBeGreaterThan(0);
    tick(N, 0);
    N.proxy.certs[0].to = -1;
    N.now = 5;
    expect(B(N, 'https://moodle.umcc.cu/', { insecure: true }).res).toBe('tls');
    const M = basic({ now: 75 });
    expect(B(M, 'https://moodle.umcc.cu/', { insecure: true }).res).toBe('ok');
    expect(C(M, 'https://moodle.umcc.cu/', { insecure: true }).res).toBe('ok');
  });
  it('redirección y HSTS: después de la primera visita, http ni sale a la red', () => {
    const N = good();
    expect(upgrades(N, MOODLE)).toBe(true);
    const a = B(N, 'http://moodle.umcc.cu/');
    expect(a.hops[0].res?.status).toBe(301);
    const b = B(N, 'http://moodle.umcc.cu/');
    expect(b.hops[0].steps[0].k).toBe('hsts');
    expect(b.hops[0].steps.length).toBe(1);
  });
  it('un enlace http viejo: con redirección, la contraseña ya no se ve', () => {
    expect(loginFrom(basic(), 'http://moodle.umcc.cu/login')).toEqual({ ok: true, leak: true });
    expect(loginFrom(basic({ redirect: true }), 'http://moodle.umcc.cu/login')).toEqual({ ok: true, leak: false });
  });
});

describe('certificados', () => {
  it("Let's Encrypt necesita el puerto 80 y un nombre que exista", () => {
    const N = net();
    expect(acme(N, ['intranet.umcc.cu']).err).toMatch(/NXDOMAIN/);
    N.proxy.l80 = false;
    expect(acme(N, [MOODLE]).err).toMatch(/puerto 80/);
    N.proxy.l80 = true;
    const r = acme(N, [MOODLE, NOTAS]);
    expect(r.cert?.to).toBe(90);
    expect(N.proxy.l443).toBe(true);
    expect(httpsOk(N, MOODLE) && httpsOk(N, NOTAS)).toBe(true);
  });
  it('caduca a los 90 días; certbot renew lo arregla; el timer lo hace solo', () => {
    const N = basic();
    tick(N, 80);
    expect(httpsOk(N, MOODLE)).toBe(false);
    expect(renew(N).done.length).toBe(1);
    expect(httpsOk(N, MOODLE)).toBe(true);
    const A = basic({ auto: true });
    tick(A, 400);
    expect(httpsOk(A, MOODLE)).toBe(true);
  });
  it('la CA de la UMCC solo vale si el portátil confía en ella', () => {
    const N = net({ l443: true });
    issue(N, [MOODLE], 'umcc');
    expect(httpsOk(N, MOODLE)).toBe(false);
    N.trust = true;
    expect(httpsOk(N, MOODLE)).toBe(true);
  });
  it('nginx -T y las URL', () => {
    expect(nginxConf(good())).toMatch(/return 301 https/);
    expect(nginxConf(good())).toMatch(/fullchain\.pem/);
    expect(parseUrl('moodle.umcc.cu/my')).toEqual({ scheme: 'http', host: MOODLE, port: 80, path: '/my' });
    expect(parseUrl('https://notas.umcc.cu:8443')?.port).toBe(8443);
  });
  it('visit no toca la red', () => {
    const N = net();
    visit(N, 'http://moodle.umcc.cu/');
    expect(N.access.length).toBe(0);
  });
});

describe('los retos tienen solución', () => {
  it('tres averías: renovar, puerto 8080 y certificado para notas', () => {
    const N = net({ l443: true, redirect: true, sites: [site(MOODLE, 'le-1', '10.34.1.10:80'), site(NOTAS, null)], certs: [cert('le-1', 'le', [MOODLE, NOTAS], -100, -10)] });
    expect(httpsOk(N, MOODLE) || httpsOk(N, NOTAS)).toBe(false);
    expect(renew(N).done.length).toBe(1);
    N.proxy.sites[0].up = '10.34.1.10:8080';
    N.proxy.sites[1].cert = 'le-1';
    expect(httpsOk(N, MOODLE) && httpsOk(N, NOTAS)).toBe(true);
    expect(loginFrom(N, 'https://moodle.umcc.cu/login').ok).toBe(true);
  });
  it('que funcione con curl: fullchain y Let’s Encrypt para notas', () => {
    const N = net({ l443: true, sites: [site(MOODLE, 'le-1'), site(NOTAS, 'ca-1')], certs: [{ ...LE_M, chain: false }, cert('ca-1', 'umcc', [NOTAS], -10, 355)] });
    expect(httpsOk(N, MOODLE, 'curl') || httpsOk(N, NOTAS, 'curl')).toBe(false);
    N.proxy.certs[0].chain = true;
    acme(N, [NOTAS]);
    expect(httpsOk(N, MOODLE, 'curl') && httpsOk(N, NOTAS, 'curl')).toBe(true);
  });
  it('el proxy completo, desde cero', () => {
    const N = net({ sites: [] });
    expect(fetch(N, { url: 'http://moodle.umcc.cu/', agent: 'curl' }).final?.page).toBe('nginx');
    N.proxy.sites.push(site(MOODLE), site(NOTAS));
    acme(N, [MOODLE, NOTAS]);
    Object.assign(N.proxy, { redirect: true, hsts: true, auto: true });
    expect([MOODLE, NOTAS].every((h) => httpsOk(N, h) && upgrades(N, h))).toBe(true);
    tick(N, 365);
    expect([MOODLE, NOTAS].every((h) => httpsOk(N, h))).toBe(true);
  });
});
