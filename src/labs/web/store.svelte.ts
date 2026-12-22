// Estado del laboratorio de HTTP y TLS (módulo 18): la red, el navegador de Ana y el historial.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { acme, issue, delCert, renew, tick, certOf, fecha, httpsOk, type Trace, type Site } from '../../engine/web';
import { net, POS, NODES, type WebS } from './scene';

export const blank = (): WebS => net();
export const validS = (s: any): s is WebS => !!s && s.v === 1 && !!s.proxy && Array.isArray(s.back) && Array.isArray(s.spy);

export interface Log {
  id: number;
  k: 'nav' | 'cfg' | 'time';
  t: string;
  ok: boolean;
}
/** el navegador: la última navegación y lo que se ve en las herramientas */
export interface Br {
  trace: Trace | null;
  input: string;
  /** petición elegida en la pestaña Red */
  sel: number;
  tab: 'red' | 'cert';
  /** ¿se ve el certificado (al pulsar el candado)? */
  pop: boolean;
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hot: [] as string[],
  hist: [] as Log[],
  br: { trace: null, input: 'http://moodle.umcc.cu/', sel: 0, tab: 'red', pop: false } as Br,
  /** desde qué fila del espía son nuevas */
  spyFrom: 0,
});
export const gev = new SvelteSet<string>();
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
export const nameOf = (id: string) => (id === 'proxy' ? 'Proxy nginx' : id === 'ap' ? 'Wi-Fi del café' : id === 'inet' ? 'Internet' : (NODES.find((n) => n.id === id)?.name ?? id));
export const pos = (id: string) => POS[id] ?? { x: 0, y: 0 };

// ---------- cambios en el proxy ----------
function change(mut: () => void) {
  mut();
  G.mark = {};
  G.say = {};
  G.hot = [];
}
const P = () => G.S.proxy;
export function setPort(p: 80 | 443, on: boolean) {
  if ((p === 80 ? P().l80 : P().l443) === on) return;
  change(() => (p === 80 ? (P().l80 = on) : (P().l443 = on)));
  gev.add(`cfg-l${p}-${on ? 'on' : 'off'}`);
  log('cfg', `nginx: ${on ? 'escucha' : 'deja de escuchar'} en el puerto ${p}`, true);
}
export function setFlag(k: 'redirect' | 'hsts' | 'auto', on: boolean) {
  if (P()[k] === on) return;
  change(() => (P()[k] = on));
  gev.add(`cfg-${k}-${on ? 'on' : 'off'}`);
  const T = { redirect: 'el puerto 80 redirige a https (301)', hsts: 'cabecera Strict-Transport-Security (HSTS)', auto: 'renovación automática (certbot.timer)' };
  log('cfg', `${on ? 'Activa' : 'Quita'}: ${T[k]}`, true);
}
export function siteAdd(s: Site): string | null {
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s.name)) return `${s.name} no es un nombre válido`;
  if (P().sites.some((x) => x.name === s.name)) return `Ya hay un sitio ${s.name}`;
  if (!/^\d{1,3}(\.\d{1,3}){3}:\d{1,5}$/.test(s.up)) return 'proxy_pass tiene que ser IP:puerto, por ejemplo 10.34.1.20:3000';
  change(() => {
    const c = P().certs.find((c) => c.names.includes(s.name));
    P().sites.push({ ...s, cert: s.cert ?? c?.id ?? null });
  });
  gev.add('site-add');
  gev.add('site-add-' + s.name);
  log('cfg', `Nuevo sitio: server_name ${s.name} → proxy_pass http://${s.up}`, true);
  return null;
}
export function siteDel(name: string) {
  change(() => (P().sites = P().sites.filter((s) => s.name !== name)));
  gev.add('site-del');
  log('cfg', `Borrado el sitio ${name}`, true);
}
export function siteUp(name: string, up: string): string | null {
  if (!/^\d{1,3}(\.\d{1,3}){3}:\d{1,5}$/.test(up)) return 'proxy_pass tiene que ser IP:puerto';
  const s = P().sites.find((x) => x.name === name);
  if (!s || s.up === up) return null;
  change(() => (s.up = up));
  gev.add('site-up-' + name);
  log('cfg', `${name}: proxy_pass http://${up}`, true);
  return null;
}
export function siteCert(name: string, id: string | null) {
  const s = P().sites.find((x) => x.name === name);
  if (!s || s.cert === id) return;
  change(() => (s.cert = id));
  gev.add('site-cert-' + name);
  log('cfg', `${name}: ${id ? `certificado ${certOf(G.S, id)?.names.join(', ')}` : 'sin certificado'}`, true);
}
export function certNew(names: string[], issuer: 'le' | 'umcc' | 'self'): string | null {
  let r: { err?: string } = {};
  change(() => (r = issuer === 'le' ? acme(G.S, names) : issue(G.S, names, issuer)));
  if (r.err) {
    gev.add('cert-fail');
    log('cfg', `Certificado: ${r.err}`, false);
    return r.err;
  }
  gev.add('cert-new');
  gev.add('cert-new-' + issuer);
  for (const n of names) gev.add(`cert-new-${issuer}-${n}`);
  log('cfg', `Certificado nuevo (${issuer === 'le' ? "Let's Encrypt, 90 días" : issuer === 'umcc' ? 'CA de la UMCC, 1 año' : 'autofirmado'}): ${names.join(', ')}`, true);
  return null;
}
export function certDel(id: string) {
  change(() => delCert(G.S, id));
  gev.add('cert-del');
  log('cfg', 'Certificado borrado', true);
}
export function certChain(id: string, on: boolean) {
  const c = certOf(G.S, id);
  if (!c || c.chain === on) return;
  change(() => (c.chain = on));
  gev.add(`cert-chain-${on ? 'on' : 'off'}`);
  log('cfg', `ssl_certificate: ${on ? 'fullchain.pem (con el intermedio)' : 'cert.pem (sin el intermedio)'}`, true);
}
export function doRenew(force = false) {
  let r = { done: [] as string[], fail: [] as string[], skip: [] as string[] };
  change(() => (r = renew(G.S, force)));
  gev.add('renew');
  if (r.done.length) gev.add('renew-ok');
  log('cfg', `certbot renew: ${r.done.length ? `renovados ${r.done.join(', ')}` : 'nada que renovar'}${r.fail.length ? `; fallan ${r.fail.join(', ')}` : ''}`, !r.fail.length);
  return r;
}
export function backSet(id: string, up: boolean) {
  const b = G.S.back.find((x) => x.id === id);
  if (!b || b.up === up) return;
  change(() => (b.up = up));
  gev.add(`back-${id}-${up ? 'up' : 'down'}`);
  log('cfg', `${b.name}: ${up ? 'arrancado' : 'parado'}`, up);
}
export function trustSet(on: boolean) {
  if (G.S.trust === on) return;
  change(() => (G.S.trust = on));
  gev.add(`trust-${on ? 'on' : 'off'}`);
  log('cfg', `El portátil ${on ? 'confía' : 'deja de confiar'} en la CA de la UMCC`, true);
}
export function clearBrowser() {
  change(() => {
    G.S.jar = {};
    G.S.hstsOn = {};
  });
  gev.add('clear-browser');
  log('cfg', 'Borradas las cookies y la lista HSTS del navegador', true);
}
export function passDays(d: number) {
  let k = 0;
  change(() => (k = tick(G.S, d)));
  gev.add('tick');
  gev.add('tick-' + d);
  log('time', `Pasan ${d} días: hoy es ${fecha(G.S.now)}${k ? `. certbot.timer renovó ${k} certificado${k > 1 ? 's' : ''}` : ''}.`, true);
}

/** apunta lo que ha pasado (para las lecciones y los retos) */
export function noteNav(t: Trace, agent: 'browser' | 'curl', spy0: number) {
  const pre = agent === 'browser' ? 'nav' : 'curl';
  const last = t.hops.at(-1);
  const host = last?.u.host ?? '';
  gev.add(pre);
  gev.add(`${pre}-${t.res}`);
  gev.add(`${pre}-${last?.u.scheme}-${host}-${t.res}`);
  if (t.v) {
    gev.add(`${pre}-tls-${t.v}`);
    gev.add(`tlserr-${t.v}`);
    gev.add(`tlserr-${t.v}-${host}`);
  }
  for (const h of t.hops) {
    if (h.res) gev.add('status-' + h.res.status);
    if (h.steps.some((s) => s.k === 'hsts')) gev.add('hsts-upgrade');
    if (h.res?.status === 301) gev.add('redir-301');
    if (h.tls?.v === 'ok') gev.add('tls-ok');
    if (h.tls?.bypass) gev.add('bypass');
    if (h.tls?.aia) gev.add('aia');
    if (h.req?.method === 'POST' && h.req.path === '/login' && h.res?.headers.some((x) => x[0] === 'Set-Cookie')) gev.add(`login-ok-${h.u.scheme}`);
    if (h.res?.headers.some((x) => x[0] === 'Strict-Transport-Security')) gev.add('hsts-header');
    if (h.steps.some((s) => s.k === 'up' && s.def)) gev.add('vhost-default');
  }
  if (t.res === 'ok' && t.hops.every((h) => !h.tls || h.tls.v === 'ok')) gev.add(`${pre}-clean-${last?.u.scheme}-${host}`);
  if (t.final) {
    gev.add('page-' + t.final.page);
    gev.add(`page-${t.final.page}-at-${host}`);
  }
  const fresh = G.S.spy.slice(spy0);
  if (fresh.some((s) => s.k === 'secret')) gev.add('spy-secret');
  if (fresh.some((s) => s.k === 'secret' && /pass=/.test(s.t))) gev.add('spy-pass');
  if (fresh.some((s) => s.k === 'enc')) gev.add('spy-enc');
}
/** ¿se entra por https sin avisos? (sin tocar nada) */
export const siteOk = (host: string) => httpsOk(G.S, host);
export { POS, NODES };
