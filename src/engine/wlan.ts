// Una Wi-Fi de empresa: puntos de acceso, SSID, VLAN, 802.1X y lo que ve quien escucha el aire.
import { FLOOR, LV, db, dfs, meet, mw, noise, phy, rssi, type Band, type Emit, type P, type Width } from './rf';

export interface Radio { on: boolean; ch: number; w: Width; tx: number }
export type ApId = 'ap1' | 'ap2' | 'ap3';
export interface Ap { id: ApId; x: number; y: number; on: boolean; r2: Radio; r5: Radio }
export type Sec = 'open' | 'wpa2' | 'wpa3' | 'ent';
export interface Ssid { name: string; sec: Sec; key: string; vlan: number; dyn: boolean; iso: boolean; band: 'all' | Band; ft: boolean }
export type CliId = 'prof' | 'alu' | 'inv' | 'imp';
export interface Cli { id: CliId; x: number; y: number; ssid: string; key: string; user: string; pass: string; valid: boolean }
export interface Port { native: number; allowed: number[] }
export interface Nas { net: string; secret: string }
export interface User { u: string; p: string; vlan: number | null }
export interface Frame { n: number; who: CliId; ap: ApId | 'evil'; up: boolean; ssid: string; k: Sec | 'mgmt' | 'eapol' | 'eap' | 'deauth'; t: string; txt?: string }
export interface Wlan {
  v: 1;
  aps: Ap[];
  ssids: Ssid[];
  clis: Cli[];
  ports: Record<ApId, Port>;
  vlans: number[];
  /** lo que los AP saben del servidor RADIUS */
  rs: { ip: string; secret: string };
  rad: { on: boolean; nas: Nas[]; users: User[] };
  rlog: { t: string; ok: boolean }[];
  bar: boolean;
  evil: { on: boolean; x: number; y: number; ssid: string };
  got: string[];
  spyKey: string;
  cap: Frame[];
  seq: number;
  term: string;
  mode: string;
}
export const APS: ApId[] = ['ap1', 'ap2', 'ap3'];
export const APNAME: Record<string, string> = { ap1: 'AP1', ap2: 'AP2', ap3: 'AP3', bar: 'Wi-Fi del bar', evil: 'AP del intruso' };
export const APIP: Record<ApId, string> = { ap1: '10.34.90.11', ap2: '10.34.90.12', ap3: '10.34.90.13' };
export const MGMT = 90;
export const RAD = '10.34.30.8';
export const VLANS: Record<number, string> = { 10: 'Alumnos', 20: 'Profesores', 30: 'Servidores', 40: 'Visitas', 50: 'Cosas', 90: 'Gestión' };
export const vname = (v: number) => (VLANS[v] ? `${v} ${VLANS[v]}` : String(v));
export const BAR: P & { r2: Emit; r5: Emit; tx: number } = { x: 110, y: 556, r2: { ch: 6, w: 20 }, r5: { ch: 36, w: 80 }, tx: 20 };
export const CLI: Record<CliId, { name: string; short: string; host: number; tx: number; b5: boolean; wpa3: boolean; ent: boolean; kind: string }> = {
  prof: { name: 'Portátil de Ana, profesora', short: 'Portátil', host: 51, tx: 15, b5: true, wpa3: true, ent: true, kind: 'laptop' },
  alu: { name: 'Móvil de Leo, alumno', short: 'Móvil', host: 52, tx: 12, b5: true, wpa3: true, ent: true, kind: 'phone' },
  inv: { name: 'Tableta de una visita', short: 'Tableta', host: 53, tx: 13, b5: true, wpa3: true, ent: true, kind: 'tablet' },
  imp: { name: 'Impresora antigua', short: 'Impresora', host: 54, tx: 14, b5: false, wpa3: false, ent: false, kind: 'printer' },
};
export const SECN: Record<Sec, string> = { open: 'Abierta', wpa2: 'WPA2 con clave', wpa3: 'WPA3 con clave', ent: 'WPA3-Enterprise' };
export const cli = (N: Wlan, id: string) => N.clis.find((c) => c.id === id)!;
export const ap = (N: Wlan, id: string) => N.aps.find((a) => a.id === id)!;
export const ssid = (N: Wlan, name: string) => N.ssids.find((s) => s.name === name);
export const rad = (a: Ap, b: Band) => (b === '2' ? a.r2 : a.r5);
const nm = (b: Band) => (b === '2' ? '2,4 GHz' : '5 GHz');
export const bandName = nm;

export interface Near { ap: ApId; band: Band; down: number; up: number }
/** qué oye un aparato en un punto, de mejor a peor. down: lo que le llega; up: lo que le llega de él al AP */
export function hear(N: Wlan, p: P, o: { b5?: boolean; tx?: number; band?: 'all' | Band } = {}): Near[] {
  const r: Near[] = [];
  for (const a of N.aps) {
    if (!a.on) continue;
    for (const band of ['5', '2'] as Band[]) {
      const x = rad(a, band);
      if (!x.on || (band === '5' && o.b5 === false) || (o.band && o.band !== 'all' && o.band !== band)) continue;
      const down = Math.round(rssi(x.tx, a, p, band));
      r.push({ ap: a.id, band, down, up: down - x.tx + (o.tx ?? 12) });
    }
  }
  return r.sort((a, b) => score(b) - score(a));
}
/** los aparatos prefieren 5 GHz mientras llegue decente; y solo miran lo que ELLOS oyen */
export const score = (n: Near) => n.down + (n.band === '5' && n.down >= -76 ? 14 : 0);

/** quién más está en el aire de una radio, visto desde el AP */
export function crowd(N: Wlan, id: ApId, band: Band): { same: string[]; over: string[] } {
  const me = ap(N, id);
  const r = rad(me, band);
  const out = { same: [] as string[], over: [] as string[] };
  if (!me.on || !r.on) return out;
  const add = (who: string, p: P, e: Emit, tx: number) => {
    if (rssi(tx, p, me, band) < LV.min) return;
    const m = meet(r, e, band);
    if (m !== 'no') out[m].push(who);
  };
  for (const a of N.aps) if (a.id !== id && a.on && rad(a, band).on) add(a.id, a, rad(a, band), rad(a, band).tx);
  if (N.bar) add('bar', BAR, band === '2' ? BAR.r2 : BAR.r5, BAR.tx);
  return out;
}
/** choques entre los AP de casa, sin contar al vecino */
export function clashes(N: Wlan, band: Band): [ApId, ApId, 'same' | 'over'][] {
  const r: [ApId, ApId, 'same' | 'over'][] = [];
  for (const a of APS) {
    const c = crowd(N, a, band);
    for (const k of ['same', 'over'] as const) for (const b of c[k]) if (b !== 'bar' && a < b) r.push([a, b as ApId, k]);
  }
  return r;
}
const BEACON: Record<Band, number> = { '2': 0.035, '5': 0.01 };
/** parte del tiempo que le toca a un AP: los del mismo canal hacen cola, y cada SSID gasta en anunciarse */
export function share(N: Wlan, id: ApId, band: Band): { turn: number; ads: number; net: number } {
  const n = crowd(N, id, band).same.length;
  const s = N.ssids.filter((x) => x.band === 'all' || x.band === band).length;
  const ads = Math.min(0.7, s * (1 + n) * BEACON[band]);
  return { turn: 1 / (1 + n), ads, net: (1 / (1 + n)) * (1 - ads) };
}
/** relación señal/ruido, con el ruido que meten los que se pisan a medias */
export function snr(N: Wlan, p: P, n: Near): number {
  const me = ap(N, n.ap);
  const r = rad(me, n.band);
  let bad = mw(noise(r.w));
  const add = (q: P, e: Emit, tx: number) => {
    if (meet(r, e, n.band) !== 'over') return;
    bad += mw(rssi(tx, q, p, n.band) - [0, 1, 4, 9, 18][Math.min(4, Math.abs(r.ch - e.ch))]);
  };
  for (const a of N.aps) if (a.id !== n.ap && a.on && rad(a, n.band).on) add(a, rad(a, n.band), rad(a, n.band).tx);
  if (N.bar) add(BAR, n.band === '2' ? BAR.r2 : BAR.r5, BAR.tx);
  return Math.round(Math.min(n.down, n.up + 3) - db(bad));
}

export type Code = 'ok' | 'none' | 'nossid' | 'far' | 'up' | 'band' | 'sec' | 'key' | 'mgmt' | 'radmute' | 'reject' | 'evil' | 'dhcp';
export interface Link { code: Code; sub?: string; why: string; near?: Near; vlan?: number; ip?: string; dodged?: boolean; s?: Ssid }
const c = (t: string | number) => `<code>${t}</code>`;
const inNet = (ip: string, net: string) => {
  const [n, l] = net.split('/');
  const v = (x: string) => x.split('.').reduce((a, b) => a * 256 + Number(b), 0);
  const k = 2 ** (32 - Number(l ?? 32));
  return Math.floor(v(ip) / k) === Math.floor(v(n) / k);
};
export const nasOf = (N: Wlan, ip: string) => [...N.rad.nas].sort((a, b) => Number(b.net.split('/')[1] ?? 32) - Number(a.net.split('/')[1] ?? 32)).find((x) => inNet(ip, x.net));
/** cómo está conectado un aparato, o por qué no lo está */
export function link(N: Wlan, id: string): Link {
  const me = cli(N, id);
  const cap = CLI[me.id];
  const s = ssid(N, me.ssid);
  if (!me.ssid) return { code: 'none', why: 'No está conectado a ninguna Wi-Fi.' };
  const hr = s ? hear(N, me, { ...cap, band: s.band }) : [];
  const near = hr.find((x) => x.down >= LV.min);
  if (N.evil.on && N.evil.ssid === me.ssid) {
    const e = Math.round(rssi(20, N.evil, me, '2'));
    if (e >= LV.min && e > (near ? near.down : -200) - (near?.band === '5' ? 10 : 0)) {
      if (s?.sec !== 'ent') return { code: 'evil', s, why: `Se ha conectado al <b>AP del intruso</b>: se llama igual, ${s?.sec === 'open' ? 'la red es abierta' : 'la clave la sabe todo el mundo'} y su señal es más fuerte (${e} dBm).` };
      if (!me.valid) return { code: 'evil', s, sub: 'cred', why: `Se ha fiado del <b>AP del intruso</b> sin mirar el certificado, y le ha entregado el usuario ${c(me.user)} con su contraseña.` };
      const l = join(N, me, s, near);
      return { ...l, dodged: true };
    }
  }
  if (!s) return { code: 'nossid', why: `Nadie anuncia una red que se llame ${c(me.ssid)}.` };
  return join(N, me, s, near);
}
function join(N: Wlan, me: Cli, s: Ssid, near?: Near): Link {
  const cap = CLI[me.id];
  if (!cap.b5 && s.band === '5') return { code: 'band', s, why: `${cap.short}: solo tiene radio de 2,4 GHz, y ${c(s.name)} solo se anuncia en 5 GHz.` };
  if (!near) return { code: 'far', s, why: `Desde aquí no se oye ${c(s.name)}: demasiada distancia o demasiadas paredes.` };
  const A = APNAME[near.ap];
  const b = { s, near };
  if (near.up < -85) return { ...b, code: 'up', why: `Oye a ${A} (${near.down} dBm), pero ${A} no le oye a él (${near.up} dBm). El AP grita y el aparato no puede.` };
  if ((s.sec === 'wpa3' && !cap.wpa3) || (s.sec === 'ent' && !cap.ent)) return { ...b, code: 'sec', why: `Es un aparato antiguo: no sabe ${s.sec === 'ent' ? 'entrar con usuario (802.1X)' : 'WPA3'}.` };
  if ((s.sec === 'wpa2' || s.sec === 'wpa3') && s.key !== me.key) return { ...b, code: 'key', why: 'La clave de la Wi-Fi no es esa.' };
  const pt = N.ports[near.ap];
  let vlan = s.vlan;
  if (s.sec === 'ent') {
    if (pt.native !== MGMT) return { ...b, code: 'mgmt', why: `${A} no llega al servidor RADIUS: su puerto del switch tiene la VLAN nativa ${c(pt.native)}, y los AP viven en la ${c(MGMT)}.` };
    if (!N.rad.on) return { ...b, code: 'radmute', sub: 'off', why: 'El servidor RADIUS está apagado. Nadie puede decir si el usuario vale.' };
    if (N.rs.ip !== RAD) return { ...b, code: 'radmute', sub: 'ip', why: `${A} pregunta a ${c(N.rs.ip || '(nada)')}, y el servidor RADIUS está en otra dirección.` };
    const n = nasOf(N, APIP[near.ap]);
    if (!n) return { ...b, code: 'radmute', sub: 'nas', why: `RADIUS no contesta a ${A}: su dirección, ${c(APIP[near.ap])}, no está en la lista de quién puede preguntar.` };
    if (n.secret !== N.rs.secret) return { ...b, code: 'radmute', sub: 'secret', why: `RADIUS tira la pregunta de ${A} sin contestar: el secreto compartido no coincide.` };
    const u = N.rad.users.find((x) => x.u === me.user);
    if (!u || u.p !== me.pass) return { ...b, code: 'reject', sub: u ? 'pass' : 'user', why: `RADIUS contesta que no: ${u ? `la contraseña de ${c(me.user)} no es esa` : `no conoce a ${c(me.user || '(vacío)')}`}.` };
    if (s.dyn && u.vlan) vlan = u.vlan;
  }
  if (!N.vlans.includes(vlan)) return { ...b, vlan, code: 'dhcp', sub: 'novlan', why: `Se conecta, pero la VLAN ${c(vlan)} no existe en el switch: no hay quien le dé una dirección.` };
  if (vlan !== pt.native && !pt.allowed.includes(vlan)) return { ...b, vlan, code: 'dhcp', sub: 'trunk', why: `Se conecta a ${A}, pero no recibe dirección: el puerto del switch donde está ${A} no deja pasar la VLAN ${c(vlan)}.` };
  return { ...b, vlan, code: 'ok', ip: `10.34.${vlan}.${cap.host}`, why: `Conectado a ${A} en ${nm(near.band)}, en la VLAN ${c(vname(vlan))}.` };
}
export interface Speed { mbps: number; phy: number; snr: number; turn: number; ads: number; peers: number }
export function speed(N: Wlan, id: string): Speed | null {
  const l = link(N, id);
  if (l.code !== 'ok') return null;
  const n = l.near!;
  const w = rad(ap(N, n.ap), n.band).w;
  const q = snr(N, cli(N, id), n);
  const r = phy(q, w);
  const peers = N.clis.filter((x) => x.id !== id).map((x) => link(N, x.id)).filter((x) => x.code === 'ok' && x.near!.ap === n.ap && x.near!.band === n.band).length;
  const sh = share(N, n.ap, n.band);
  return { mbps: Math.round((r * 0.65 * sh.net) / (1 + peers)), phy: r, snr: q, turn: sh.turn, ads: sh.ads, peers };
}
export type Dst = 'moodle' | 'web' | 'gest' | CliId;
export const DST: Record<string, { t: string; ip?: string }> = { moodle: { t: 'Moodle', ip: '10.34.30.20' }, web: { t: 'example.com', ip: '192.0.2.80' }, gest: { t: 'la gestión de AP1', ip: '10.34.90.11' } };
export interface Reach { ok: boolean; code: 'ok' | 'nolink' | 'fw' | 'iso' | 'nodst' | 'evil'; why: string; l: Link; ip?: string }
/** las reglas del cortafuegos (módulo 19): visitas y cosas, solo a donde les toca */
export function reach(N: Wlan, id: string, dst: Dst): Reach {
  const l = link(N, id);
  if (l.code === 'evil') return { ok: true, code: 'evil', l, ip: DST[dst]?.ip, why: 'Funciona… pero todo pasa antes por el intruso.' };
  if (l.code !== 'ok') return { ok: false, code: 'nolink', l, why: l.why };
  const v = l.vlan!;
  if (dst in CLI) {
    const o = link(N, dst);
    if (o.code !== 'ok') return { ok: false, code: 'nodst', l, why: `${CLI[dst as CliId].name}: no está conectado.` };
    if (o.vlan === v && o.s!.name === l.s!.name && l.s!.iso) return { ok: false, code: 'iso', l, ip: o.ip, why: `Están en la misma Wi-Fi, pero ${c(l.s!.name)} <b>aísla</b> a sus clientes: entre ellos no se ven.` };
    const ok = o.vlan === v || (o.vlan === 50 && v === 20) || v === MGMT;
    return { ok, code: ok ? 'ok' : 'fw', l, ip: o.ip, why: ok ? 'Llega.' : `El cortafuegos no deja pasar de la VLAN ${c(vname(v))} a la ${c(vname(o.vlan!))}.` };
  }
  const ok = dst === 'web' ? v !== 50 : dst === 'moodle' ? v !== 40 && v !== 50 : v === MGMT || v === 30;
  return { ok, code: ok ? 'ok' : 'fw', l, ip: DST[dst].ip, why: ok ? `Llega, desde la VLAN ${c(vname(v))}.` : `El cortafuegos no deja ir de la VLAN ${c(vname(v))} a ${DST[dst].t}.` };
}
const push = (N: Wlan, f: Omit<Frame, 'n'>) => {
  N.cap = [...N.cap.slice(-40), { ...f, n: ++N.seq }];
};
/** apunta en el aire y en el registro de RADIUS lo que pasa al conectar */
export function record(N: Wlan, id: string): Link {
  const l = link(N, id);
  const me = cli(N, id);
  const A = l.code === 'evil' ? 'evil' : l.near?.ap;
  if (!A) return l;
  const f = (up: boolean, k: Frame['k'], t: string, txt?: string) => push(N, { who: me.id, ap: A, up, ssid: me.ssid, k, t, txt });
  f(false, 'mgmt', 'Anuncio (beacon)', `Red: ${me.ssid}`);
  if (l.code === 'up') return l;
  f(true, 'mgmt', 'Petición de entrar', `Red: ${me.ssid}`);
  const sec = l.s?.sec ?? 'open';
  if (l.code === 'sec') return l;
  if (sec === 'ent') {
    f(true, 'eap', 'EAP: identidad', `Usuario: ${l.code === 'evil' ? me.user : 'anonymous'}`);
    if (l.code === 'evil') {
      f(true, 'eap', 'EAP: contraseña, al intruso', `${me.user} / ${me.pass}`);
      N.got = [...new Set([...N.got, `${me.user} / ${me.pass}`])];
      return l;
    }
    f(false, 'eap', 'EAP: certificado del servidor', 'radius.umcc.cu');
    f(true, 'eap', 'EAP: usuario y contraseña, dentro de TLS');
    const say = (t: string, ok: boolean) => (N.rlog = [...N.rlog.slice(-9), { t, ok }]);
    const ip = APIP[A as ApId];
    if (l.code === 'reject') say(`Auth: Login incorrect: [${me.user}] (from client ${ip})`, false);
    else if (l.sub === 'nas') say(`Error: Ignoring request to auth address from unknown client ${ip}`, false);
    else if (l.sub === 'secret') say(`Error: Received packet from ${ip} with invalid Message-Authenticator! (Shared secret is incorrect.)`, false);
    else if (l.code === 'ok' || l.code === 'dhcp') say(`Auth: Login OK: [${me.user}] (from client ${ip}) Tunnel-Private-Group-Id = "${l.vlan}"`, true);
    if (l.code !== 'ok' && l.code !== 'dhcp') return l;
  }
  if (sec === 'wpa3') f(true, 'eapol', 'SAE: prueba de que sabe la clave');
  if (sec !== 'open') {
    f(false, 'eapol', 'Saludo de 4 pasos (1 y 2)');
    if (l.code === 'key') return l;
    f(true, 'eapol', 'Saludo de 4 pasos (3 y 4)');
  }
  if (l.code === 'ok') f(true, sec, 'DHCP', `Pide dirección: ${l.ip}`);
  return l;
}
export function recData(N: Wlan, id: string, what: 'ping' | 'http', dst: Dst) {
  const r = reach(N, id, dst);
  const me = cli(N, id);
  const A = r.code === 'evil' ? 'evil' : r.l.near?.ap;
  if (!A || r.code === 'nolink') return r;
  const sec = r.l.s?.sec ?? 'open';
  push(N, { who: me.id, ap: A, up: true, ssid: me.ssid, k: r.code === 'evil' ? 'open' : sec, t: 'Datos', txt: what === 'http' ? 'POST /login usuario=visita&clave=Mariposa24' : `ping a ${r.ip}` });
  if (r.ok) push(N, { who: me.id, ap: A, up: false, ssid: me.ssid, k: r.code === 'evil' ? 'open' : sec, t: 'Datos', txt: what === 'http' ? '200 OK «Hola, visita»' : `respuesta de ${r.ip}` });
  return r;
}
/** ¿lo lee quien escucha? En WPA2 basta con saber la clave y haber visto el saludo */
export function reads(N: Wlan, f: Frame): { ok: boolean; why: string } {
  if (f.ap === 'evil') return { ok: true, why: 'Va directo al intruso: lo lee todo.' };
  if (f.k === 'mgmt') return { ok: true, why: 'Los anuncios y las peticiones de entrar van siempre a la vista. Así se sabe qué redes hay.' };
  if (f.k === 'open') return { ok: true, why: 'La red es <b>abierta</b>: cualquiera a cincuenta metros lo lee, sin conectarse.' };
  if (f.k === 'eap' || f.k === 'eapol' || f.k === 'deauth') return { ok: !!f.txt, why: f.k === 'eapol' ? 'No lleva la clave, pero en WPA2 quien la sepa y guarde este saludo puede abrir después los datos.' : f.k === 'deauth' ? 'Una orden de «desconéctate» falsa.' : f.txt ? 'La conversación con RADIUS empieza a la vista: aquí todavía no hay nada secreto.' : 'El usuario y la contraseña van dentro de un túnel TLS.' };
  const s = ssid(N, f.ssid);
  if (f.k === 'wpa2') {
    const seen = N.cap.some((x) => x.k === 'eapol' && x.who === f.who && x.ssid === f.ssid && x.n < f.n);
    if (N.spyKey && s && N.spyKey === s.key) return seen ? { ok: true, why: 'Va cifrado, pero el espía <b>sabe la clave</b> de la Wi-Fi y vio el saludo: con eso saca la clave de este aparato.' } : { ok: false, why: 'El espía sabe la clave, pero no vio el saludo de este aparato. Le falta esa pieza.' };
    return { ok: false, why: 'Cifrado, y el espía no sabe la clave de la Wi-Fi.' };
  }
  return { ok: false, why: f.k === 'wpa3' ? 'Cifrado con WPA3: cada conexión tiene su secreto, y <b>saber la clave de la Wi-Fi no basta</b> para leer a los demás.' : 'Cifrado con claves propias de este usuario, recién hechas por RADIUS. No hay una clave común que robar.' };
}
/** «desconéctate» falso: solo cuela si la red no protege los avisos (802.11w) */
export function kick(N: Wlan, id: string): { ok: boolean; why: string } {
  const l = link(N, id);
  if (l.code !== 'ok') return { ok: false, why: 'Ese aparato no está conectado.' };
  push(N, { who: cli(N, id).id, ap: l.near!.ap, up: false, ssid: l.s!.name, k: 'deauth', t: 'Desconéctate (falso)', txt: `Para ${CLI[id as CliId].short}, firmado por nadie` });
  const pmf = l.s!.sec === 'wpa3' || l.s!.sec === 'ent';
  return pmf ? { ok: false, why: 'No hace caso: con WPA3 estos avisos van firmados (802.11w), y este no lo está.' } : { ok: true, why: 'Se ha desconectado, y vuelve a entrar. Con eso el espía ha conseguido ver un <b>saludo nuevo</b>.' };
}

/** el paseo: de la biblioteca a secretaría por el pasillo */
export const WALK: P[] = [{ x: 325, y: 120 }, { x: 325, y: 319 }, { x: 1060, y: 319 }, { x: 1060, y: 110 }];
export interface Step extends P { near: Near | null; roam?: number; lost?: boolean }
export function walk(N: Wlan, id: CliId): { steps: Step[]; roams: number; gap: number; lost: number; bad: number } {
  const me = cli(N, id);
  const s = ssid(N, me.ssid);
  const pts: P[] = [];
  for (let i = 1; i < WALK.length; i++) {
    const a = WALK[i - 1], b = WALK[i];
    const n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 20);
    for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  const ms = !s ? 0 : s.sec === 'open' ? 40 : s.ft ? 40 : s.sec === 'ent' ? 620 : s.sec === 'wpa3' ? 180 : 90;
  let cur: Near | null = null;
  let roams = 0, lost = 0, bad = 0;
  const steps = pts.map((p): Step => {
    const hr = s ? hear(N, p, { ...CLI[id], band: s.band }).filter((x) => x.down >= LV.min) : [];
    const was = cur;
    if (cur) cur = hr.find((x) => x.ap === cur!.ap && x.band === cur!.band) ?? null;
    // un aparato no busca otro AP hasta que el suyo le llega mal
    if (!cur || cur.down < -70) {
      const o = hr[0];
      if (o && (!cur || (o.ap !== cur.ap || o.band !== cur.band) && score(o) > score(cur) + 6)) cur = o;
    }
    const dead = !cur || cur.up < -82;
    if (dead) lost++;
    else if (Math.min(cur!.down, cur!.up + 6) < LV.fair) bad++;
    const r = was && cur && was.ap !== cur.ap;
    if (r) roams++;
    return { ...p, near: cur, ...(r ? { roam: ms } : {}), ...(dead ? { lost: true } : {}) };
  });
  return { steps, roams, gap: roams ? ms : 0, lost, bad };
}
/** parte del edificio con buena señal en una banda, contando también la vuelta */
export const CELL = 30;
export const CELLS: P[] = Array.from({ length: (FLOOR.w / CELL) * (FLOOR.h / CELL) }, (_, i) => ({ x: FLOOR.x + CELL / 2 + (i % (FLOOR.w / CELL)) * CELL, y: FLOOR.y + CELL / 2 + Math.floor(i / (FLOOR.w / CELL)) * CELL }));
export const best = (N: Wlan, p: P, band: Band) => hear(N, p, { band })[0] ?? null;
export function cover(N: Wlan, band: Band, min = LV.good): number {
  return CELLS.filter((p) => { const b = best(N, p, band); return b && b.down >= min && b.up >= min - 10; }).length / CELLS.length;
}
export { dfs };
