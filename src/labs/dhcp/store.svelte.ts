// Estado del laboratorio del DHCP (módulo 8): la escuela, el servidor y sus ámbitos, el relay, el snooping y el terminal.
import { SvelteSet } from 'svelte/reactivity';
import { SimNet, isIp, sameNet, ip2n, type NetSpec, type Peer } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import type { Mark, Say } from '../../engine/arp';
import { dhcpFlow, releaseFlow, clock, dur, leaseEnd, nextAt, scopeFor, poolSize, excluded, inRange, maskStr, T1, T2, BMAC, type DScene, type DHost, type DMsg, type DFlow, type DScope, type DBind } from '../../engine/dhcp';
import { school, SEGS, SPOT, SRV_IP, type SchoolOpt } from './scene';

export interface DhS {
  v: 1;
  sc: DScene;
  /** equipo cuyo terminal se ve */
  term: string;
}
export interface Log {
  id: number;
  who: string;
  act: 'ask' | 'renew' | 'release' | 'tick' | 'term';
  ok: boolean;
  txt: string;
  at: number;
}

export function blank(): DhS {
  return { v: 1, sc: school({ bound: ['pc-b', 'lap', 'pc-l2'] }), term: 'pc-a' };
}
/** un escenario: la escuela con cambios */
export function lab(o: SchoolOpt = {}, s: Partial<Omit<DhS, 'sc'>> = {}): DhS {
  return { v: 1, sc: school(o), term: 'pc-a', ...s };
}

// ---------- estado vivo ----------
export const G = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  /** cliente elegido en la consola: su concesión se ve arriba del mapa */
  cli: 'pc-a',
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  /** el mensaje que se está viendo, y la lista del último intercambio */
  msg: null as DMsg | null,
  msgs: [] as DMsg[],
  msel: null as number | null,
  hist: [] as Log[],
  /** ámbito abierto en la vista del servidor */
  tab: 'aula',
});
export const gev = new SvelteSet<string>();

export const sc = () => G.S.sc;
export const node = (id: string) => G.S.sc.hosts.find((h) => h.id === id);
/** los que piden IP (todo menos los servidores) */
export const clients = () => G.S.sc.hosts.filter((h) => !h.srv);
export const server = () => node('srv');
export const scopeOf = (id: string) => server()?.srv?.scopes.find((s) => s.id === id);
export const binds = (sid = 'srv'): DBind[] => G.S.sc.binds[sid] ?? [];
export const nameOf = (id: string) => (id === G.S.sc.router?.id ? G.S.sc.router.name : (node(id)?.name ?? id));
export function whoMac(m: string) {
  if (m === BMAC) return 'todos';
  const h = G.S.sc.hosts.find((x) => x.mac === m);
  if (h) return h.name;
  const i = G.S.sc.router?.ifs.find((x) => x.mac === m);
  return i ? `Router (${i.name})` : '';
}
export function whoIp(ip: string) {
  if (ip === '0.0.0.0') return 'sin IP';
  if (ip === '255.255.255.255') return 'todos';
  const h = G.S.sc.hosts.find((x) => x.ip === ip);
  if (h) return h.name;
  const i = G.S.sc.router?.ifs.find((x) => x.ip === ip);
  return i ? `Router (${i.name})` : '';
}
/** posición de un punto del dibujo: equipo, router o 'sw:<red>' */
export function pos(id: string) {
  if (id.startsWith('sw:')) {
    const s = SEGS[id.slice(3)];
    return s ? { x: s.x, y: s.y } : { x: 600, y: 300 };
  }
  const r = G.S.sc.router;
  if (r && id === r.id) return { x: r.x, y: r.y };
  const n = node(id);
  return n ? { x: n.x, y: n.y } : { x: 600, y: 300 };
}
/** «quedan 6 h», «sin concesión»… */
export function leaseNote(h: DHost) {
  if (!h.on) return { t: 'apagado', k: 'mute' };
  if (h.srv) return { t: h.srv.on ? 'servidor DHCP' : 'DHCP parado', k: h.srv.on ? 'ok' : 'bad' };
  if (h.mode === 'static') return { t: 'IP fija (a mano)', k: 'mute' };
  if (h.apipa) return { t: 'APIPA: nadie le dio IP', k: 'bad' };
  if (!h.lease) return { t: 'DHCP: sin concesión', k: 'warn' };
  return { t: `DHCP: quedan ${dur(leaseEnd(h.lease) - G.S.sc.now)}`, k: h.lease.stage ? 'warn' : 'ok' };
}

// ---------- eventos ----------
export function noteFlow(act: 'ask' | 'renew' | 'release', id: string, f: DFlow) {
  gev.add(act);
  gev.add(`${act}-${id}`);
  gev.add(`${act}-${id}-${f.res}`);
  gev.add('res-' + f.res);
  const h = f.sc.hosts.find((x) => x.id === id);
  if (h?.ip) gev.add(`ip-${id}-${h.ip}`);
  if (f.srv) gev.add(`from-${f.srv}`);
  if (f.srv) gev.add(`${id}-from-${f.srv}`);
  if (f.declined.length) gev.add('decline');
  if (f.nak) gev.add('nak');
  if (f.relay) gev.add('relay');
  if (f.relay && f.res === 'bound') gev.add(`relay-ok-${id}`);
  if (f.dropped.length) gev.add('drop');
  if (f.offers.length > 1) gev.add('offers-2');
  for (const m of f.msgs) gev.add('saw-' + m.t);
}
function logHist(l: Omit<Log, 'id' | 'at'>) {
  G.hist = [...G.hist.slice(-7), { ...l, id: G.hist.length ? G.hist[G.hist.length - 1].id + 1 : 1, at: G.S.sc.now }];
}
export const RES_TXT: Record<string, string> = {
  bound: 'tiene IP',
  renewed: 'sigue con su IP',
  nak: 'NAK: tuvo que soltarla',
  none: 'se quedó sin IP',
  apipa: 'APIPA (169.254.x.x)',
  static: 'tiene IP fija: no pide nada',
  down: 'está apagado',
  released: 'devolvió la IP',
  'no-answer': 'el servidor no contestó',
  'no-lease': 'no tenía concesión',
};
export function histOf(act: 'ask' | 'renew' | 'release', id: string, f: DFlow) {
  const h = f.sc.hosts.find((x) => x.id === id);
  const ok = f.res === 'bound' || f.res === 'renewed' || f.res === 'released';
  const sv = f.srv ? f.sc.hosts.find((x) => x.id === f.srv)?.name : '';
  const extra = [f.declined.length ? `DECLINE de ${f.declined.join(', ')}` : '', f.nak ? 'hubo NAK' : '', f.relay ? 'por el relay' : '', f.dropped.length ? 'el snooping tiró una oferta' : '', f.offers.length > 1 ? `${f.offers.length} ofertas` : ''].filter(Boolean).join('; ');
  logHist({ who: id, act, ok: ok && !h?.apipa, txt: `${RES_TXT[f.res]}${h?.ip && f.res !== 'released' ? `: ${h.ip}` : ''}${sv && f.res !== 'released' ? ` (de ${sv})` : ''}${extra ? `. ${extra}` : ''}` });
}
export function logTick(txt: string, ok: boolean, who = '') {
  logHist({ who, act: 'tick', ok, txt });
}

// ---------- cambios de configuración (devuelven un error, o '') ----------
const inNet = (s: DScope, ip: string) => isIp(ip) && sameNet(ip, s.net, s.prefix) && ip !== s.net;
export function saveScope(id: string, p: { from: string; to: string; gw: string; dns: string; hours: number }): string {
  const s = scopeOf(id);
  if (!s) return 'Ese ámbito no existe.';
  const from = p.from.trim(),
    to = p.to.trim(),
    gw = p.gw.trim();
  if (!inNet(s, from) || !inNet(s, to)) return `El rango tiene que estar dentro de ${s.net}/${s.prefix}.`;
  if (ip2n(to) < ip2n(from)) return 'El final del rango va antes que el principio.';
  if (gw && !inNet(s, gw)) return `El gateway tiene que ser de la red ${s.net}/${s.prefix}: si no, los clientes no pueden usarlo.`;
  const dns = p.dns.split(/[\s,]+/).filter(Boolean);
  if (dns.some((d) => !isIp(d))) return 'Los DNS tienen que ser IP, separadas por comas.';
  if (!(p.hours > 0 && p.hours <= 24 * 30)) return 'La concesión tiene que durar entre unos minutos y 30 días.';
  const secs = Math.round(p.hours * 3600);
  if (s.from !== from || s.to !== to) gev.add(`range-${id}-${from}-${to}`);
  if ((s.gw ?? '') !== gw) gev.add(`gw-${id}-${gw || 'none'}`);
  if (s.dns.join(',') !== dns.join(',')) gev.add(`dns-${id}-${dns.join(',') || 'none'}`);
  if (s.secs !== secs) gev.add(`secs-${id}-${secs}`);
  Object.assign(s, { from, to, gw: gw || undefined, dns, secs });
  gev.add('scope-save');
  gev.add('scope-save-' + id);
  return '';
}
export function addExcl(id: string, txt: string): string {
  const s = scopeOf(id);
  if (!s) return 'Ese ámbito no existe.';
  const t = txt.replace(/\s+/g, '');
  const [a, b] = t.split('-');
  if (!inNet(s, a) || (b !== undefined && (!inNet(s, b) || ip2n(b) < ip2n(a)))) return `Escribe una IP de ${s.net}/${s.prefix} o un rango «desde-hasta».`;
  if (s.excl.includes(t)) return 'Ya está excluida.';
  s.excl.push(t);
  gev.add(`excl-${id}-${t}`);
  gev.add('excl');
  return '';
}
export function delExcl(id: string, t: string) {
  const s = scopeOf(id);
  if (!s) return;
  s.excl = s.excl.filter((x) => x !== t);
  gev.add(`excl-del-${id}-${t}`);
}
const MAC_RE = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i;
export function addRes(id: string, macIn: string, ip: string, name = ''): string {
  const s = scopeOf(id);
  if (!s) return 'Ese ámbito no existe.';
  const mac = macIn.trim().toLowerCase().replace(/-/g, ':');
  if (!MAC_RE.test(mac)) return 'La MAC son 6 pares hexadecimales: 00:1b:a9:2b:4d:30.';
  ip = ip.trim();
  if (!inNet(s, ip)) return `La IP tiene que ser de ${s.net}/${s.prefix}.`;
  if (s.res.some((r) => r.mac === mac)) return 'Esa MAC ya tiene una reserva.';
  if (s.res.some((r) => r.ip === ip)) return 'Esa IP ya está reservada para otra MAC.';
  const h = G.S.sc.hosts.find((x) => x.mac === mac);
  s.res.push({ mac, ip, name: name || h?.name || '' });
  gev.add(`res-${id}-${ip}`);
  if (h) gev.add(`res-${h.id}-${ip}`);
  return '';
}
export function delRes(id: string, mac: string) {
  const s = scopeOf(id);
  if (!s) return;
  s.res = s.res.filter((r) => r.mac !== mac);
  gev.add(`res-del-${id}`);
}
export function toggleScope(id: string) {
  const s = scopeOf(id);
  if (!s) return;
  s.on = !s.on;
  gev.add(`scope-${id}-${s.on ? 'on' : 'off'}`);
}
export function setService(on: boolean, id = 'srv') {
  const h = node(id);
  if (!h?.srv) return;
  h.srv.on = on;
  gev.add(`service-${id}-${on ? 'on' : 'off'}`);
}
export function setHelper(ip: string): string {
  const r = G.S.sc.router;
  const i = r?.ifs.find((x) => x.seg === 'lab');
  if (!i) return 'No hay router.';
  ip = ip.trim();
  if (ip && !isIp(ip)) return 'Escribe la IP del servidor DHCP, por ejemplo 192.168.10.5.';
  i.helper = ip || undefined;
  gev.add(ip ? `helper-${ip}` : 'helper-none');
  return '';
}
export function setSnoop(on: boolean) {
  G.S.sc.snoop = on;
  gev.add(`snoop-${on ? 'on' : 'off'}`);
}
export function toggleTrust(id: string) {
  const t = G.S.sc.trust;
  G.S.sc.trust = t.includes(id) ? t.filter((x) => x !== id) : [...t, id];
  gev.add(`trust-${id}-${G.S.sc.trust.includes(id) ? 'on' : 'off'}`);
}
export function toggleOn(id: string) {
  const h = node(id);
  if (!h) return;
  h.on = !h.on;
  gev.add(`on-${id}-${h.on ? 'si' : 'no'}`);
}
/** pasa un equipo a IP fija (con estos datos) o a DHCP */
export function setMode(id: string, mode: 'dhcp' | 'static', ip = '', prefix = 24, gw = ''): string {
  const h = node(id);
  if (!h) return '';
  if (mode === 'static') {
    const seg = SEGS[h.seg];
    if (!isIp(ip)) return 'Escribe una IP válida.';
    if (gw && !isIp(gw)) return 'El gateway tiene que ser una IP.';
    if (seg && !sameNet(ip, seg.net.split('/')[0], +seg.net.split('/')[1]) && h.id !== 'wifi') return `Esa IP no es de ${seg.net}, la red donde está conectado.`;
    Object.assign(h, { mode, ip, prefix, gw: gw || undefined, lease: null, apipa: false });
    gev.add(`static-${id}-${ip}`);
  } else {
    Object.assign(h, { mode, lease: null, apipa: false, ip: undefined, prefix: undefined, gw: undefined, dns: [] });
  }
  gev.add(`mode-${id}-${mode}`);
  return '';
}
/** lleva el portátil a la otra red: conserva su IP y su concesión */
export function moveHost(id: string) {
  const h = node(id);
  if (!h) return;
  const to = h.seg === 'aula' ? 'lab' : 'aula';
  h.seg = to;
  [h.x, h.y] = to === 'lab' ? SPOT.lapLab : SPOT.lap;
  gev.add(`move-${id}-${to}`);
}

// ---------- el terminal ----------
const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
export const termHost = () => node(G.S.term) ?? clients()[0];
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-');
const WEEK = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
/** fecha de la simulación: el lunes 14 de diciembre de 2026 a las 08:00 es el segundo 0 */
function when(t: number) {
  const d = new Date(Date.UTC(2026, 11, 14, 8, 0, 0) + t * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return { dow: (d.getUTCDay() + 6) % 7, y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hms: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}` };
}
const MON = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const winDate = (t: number) => {
  const w = when(t);
  return `${WEEK[w.dow]}, ${w.d} de ${MON[w.m - 1]} de ${w.y} ${w.hms.replace(/^0/, '')}`;
};
const isoDate = (t: number) => {
  const w = when(t);
  return `${(w.dow + 1) % 7} ${w.y}/${String(w.m).padStart(2, '0')}/${String(w.d).padStart(2, '0')} ${w.hms}`;
};

export function termNet(): SimNet {
  const h = termHost();
  const S = G.S.sc;
  const r = S.router;
  const ri = h && r?.ifs.find((i) => i.seg === h.seg);
  const peers = (seg: string): Peer[] => [
    ...S.hosts.filter((x) => x.id !== h?.id && x.seg === seg && x.ip).map((x) => ({ ip: x.ip!, name: slug(x.name), mac: x.mac, up: x.on, dns: !!x.srv || x.id === 'srv' })),
    ...(r?.ifs.filter((i) => i.seg === seg).map((i) => ({ ip: i.ip, name: '_gateway', mac: i.mac, up: true })) ?? []),
  ];
  const viaRouter = !!h?.gw && !!ri && h.gw === ri.ip;
  const far = S.hosts.filter((x) => h && x.seg !== h.seg && x.ip && x.gw && r?.ifs.some((i) => i.seg === x.seg && i.ip === x.gw));
  const spec: NetSpec = {
    hostname: slug(h?.name ?? 'pc'),
    user: 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: h?.mac ?? '52:54:00:00:00:01', ip: h?.ip, prefix: h?.ip ? h.prefix : undefined, up: !!h?.on, carrier: !!h?.on, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true, dhcp: !!h?.lease, lft: h?.lease ? Math.max(0, leaseEnd(h.lease) - S.now) : undefined },
    gw: h?.gw,
    dns: h?.dns ?? [],
    search: h?.domain,
    lan: h ? peers(h.seg) : [],
    internet: viaRouter,
    wan: far.map((x) => ({ ip: x.ip!, name: slug(x.name), mac: x.mac, up: x.on, dns: x.id === 'srv' })),
    hops: [],
    zone: Object.fromEntries(S.hosts.filter((x) => x.ip && !x.apipa && x.id !== 'wifi').map((x) => [`${slug(x.name)}.escuela.lab`, x.ip!])),
    hosts: {},
  };
  return new SimNet(spec);
}

/** las líneas de dhclient a partir de los mensajes que vio el cliente */
function dhclientLines(h: DHost, f: DFlow): Chunk[] {
  const out: Chunk[] = [{ lines: [L(['Internet Systems Consortium DHCP Client 4.4.3-P1', 'mute']), L(['Copyright 2004-2022 Internet Systems Consortium.', 'mute']), L(['All rights reserved.', 'mute']), L(['For info, please visit https://www.isc.org/software/dhcp/', 'mute']), L(''), L(`Listening on LPF/eth0/${h.mac}`), L(`Sending on   LPF/eth0/${h.mac}`), L('Sending on   Socket/fallback')], wait: 250 }];
  let iv = 3;
  for (const m of f.msgs) {
    if (m.from === h.id) {
      const dst = m.dip === '255.255.255.255' ? '255.255.255.255' : m.dip;
      if (m.t === 'DISCOVER') {
        out.push({ lines: [L([`DHCPDISCOVER`, 'key'], ` on eth0 to ${dst} port 67 interval ${iv} (xid=${m.xid})`)], wait: 500 });
        iv = iv * 2 + 1;
      } else if (m.t === 'REQUEST') out.push({ lines: [L([`DHCPREQUEST`, 'key'], ` for ${m.opts.find(([k]) => k.startsWith('50'))?.[1] ?? m.ciaddr} on eth0 to ${dst} port 67 (xid=${m.xid})`)], wait: 400 });
      else if (m.t === 'DECLINE') out.push({ lines: [L([`DHCPDECLINE`, 'err'], ` of ${m.opts.find(([k]) => k.startsWith('50'))?.[1]} on eth0 to ${dst} port 67 (xid=${m.xid})`), L(['La IP ya la usaba otro equipo (lo dijo el ARP). Vuelve a empezar.', 'mute'])], wait: 600 });
    } else if (m.to === h.id && !m.drop) {
      if (m.t === 'OFFER') out.push({ lines: [L([`DHCPOFFER`, 'key'], ' of ', [m.yiaddr, 'hl'], ` from ${m.sip}`)], wait: 500 });
      else if (m.t === 'ACK') out.push({ lines: [L([`DHCPACK`, 'ok'], ' of ', [m.yiaddr, 'hl'], ` from ${m.sip} (xid=${m.xid})`)], wait: 400 });
      else if (m.t === 'NAK') out.push({ lines: [L([`DHCPNAK`, 'err'], ` from ${m.sip} (xid=${m.xid})`), L([`El servidor dice que no: ${m.opts.find(([k]) => k.startsWith('56'))?.[1] ?? ''}.`, 'mute'])], wait: 400 });
    }
  }
  const c = f.sc.hosts.find((x) => x.id === h.id)!;
  if (c.ip && c.lease) out.push({ lines: [L('bound to ', [c.ip, 'hl'], ` -- renewal in ${Math.round(c.lease.secs * T1)} seconds.`)], wait: 300 });
  else
    out.push({
      lines: [
        ...(f.offers.length || f.msgs.some((m) => m.t === 'OFFER') ? [] : [L(['DHCPDISCOVER', 'key'], ` on eth0 to 255.255.255.255 port 67 interval ${iv}`), L(['DHCPDISCOVER', 'key'], ` on eth0 to 255.255.255.255 port 67 interval ${iv * 2 + 1}`)]),
        L(['No DHCPOFFERS received.', 'err']),
        L('No working leases in persistent database - sleeping.'),
      ],
      wait: 900,
    });
  return out;
}

/** el archivo de concesiones de dhclient */
function leaseFile(h: DHost): Line[] {
  const l = h.lease;
  if (!l) return [L(['(vacío: este equipo no tiene ninguna concesión)', 'mute'])];
  return [
    L('lease {'),
    L('  interface "eth0";'),
    L('  fixed-address ', [l.ip, 'hl'], ';'),
    L('  option subnet-mask ', [maskStr(l.prefix), 'val'], ';'),
    ...(l.gw ? [L('  option routers ', [l.gw, 'hl'], ';')] : []),
    L(`  option dhcp-lease-time ${l.secs};`),
    L('  option dhcp-message-type 5;'),
    ...(l.dns.length ? [L('  option domain-name-servers ', [l.dns.join(','), 'val'], ';')] : []),
    L('  option dhcp-server-identifier ', [l.server, 'key'], ';'),
    ...(l.domain ? [L(`  option domain-name "${l.domain}";`)] : []),
    L(['  renew ', 'key'], `${isoDate(l.at + l.secs * T1)};`),
    L(['  rebind ', 'key'], `${isoDate(l.at + l.secs * T2)};`),
    L(['  expire ', 'key'], `${isoDate(leaseEnd(l))};`),
    L('}'),
  ];
}

function winIpconfig(h: DHost, all: boolean): Line[] {
  const dots = (t: string) => `   ${t} `.padEnd(48, '. ').slice(0, 48) + ': ';
  const out: Line[] = [L(''), L('Configuración IP de Windows'), L('')];
  if (all) {
    out.push(L(dots('Nombre de host'), slug(h.name)), L(dots('Tipo de nodo'), 'híbrido'), L(dots('Enrutamiento IP habilitado'), 'no'), L(''));
  }
  out.push(L('Adaptador de Ethernet Ethernet:'), L(''));
  if (!h.on) return [...out, L(dots('Estado de los medios'), 'medios desconectados')];
  out.push(L(dots('Sufijo DNS específico para la conexión'), h.domain ?? ''));
  if (all) out.push(L(dots('Descripción'), 'Intel(R) Ethernet Connection'), L(dots('Dirección física'), h.mac.toUpperCase().replace(/:/g, '-')), L(dots('DHCP habilitado'), [h.mode === 'dhcp' ? 'sí' : 'no', 'hl']), L(dots('Configuración automática habilitada'), 'sí'));
  if (h.apipa && h.ip) out.push(L(dots('Dirección IPv4 de configuración automática'), [`${h.ip}(Preferido)`, 'err']));
  else if (h.ip) out.push(L(dots('Dirección IPv4'), [`${h.ip}${all ? '(Preferido)' : ''}`, 'hl']));
  if (h.ip) out.push(L(dots('Máscara de subred'), maskStr(h.prefix ?? 24)));
  if (all && h.lease) out.push(L(dots('Concesión obtenida'), winDate(h.lease.at)), L(dots('La concesión expira'), winDate(leaseEnd(h.lease))));
  out.push(L(dots('Puerta de enlace predeterminada'), [h.gw ?? '', 'hl']));
  if (all && h.lease) out.push(L(dots('Servidor DHCP'), [h.lease.server, 'key']));
  if (all) out.push(L(dots('Servidores DNS'), h.dns.join(', ')));
  return out;
}

function winPing(h: DHost, ip: string): Chunk[] {
  const n = termNet();
  const head = { lines: [L(''), L(`Haciendo ping a ${ip} con 32 bytes de datos:`)], wait: 200 };
  if (!h.ip || !h.on) return [head, { lines: [L(['PING: error en la transmisión. Error general.', 'err'])], wait: 600 }];
  const lines: Chunk[] = [];
  let ok = 0;
  for (let k = 0; k < 4; k++) {
    const r = n.ping(ip);
    if (r.ok) {
      ok++;
      lines.push({ lines: [L(`Respuesta desde ${ip}: bytes=32 tiempo${r.ms < 1 ? '<1m' : `=${Math.round(r.ms)}ms`} TTL=${r.ttl}`)], wait: 500 });
    } else if (r.why === 'host-unreach') lines.push({ lines: [L([`Respuesta desde ${h.ip}: Host de destino inaccesible.`, 'err'])], wait: 900 });
    else if (r.why === 'no-route') lines.push({ lines: [L(['PING: error en la transmisión. Error general.', 'err'])], wait: 300 });
    else lines.push({ lines: [L(['Tiempo de espera agotado para esta solicitud.', 'err'])], wait: 1200 });
  }
  lines.push({ lines: [L(''), L(`Estadísticas de ping para ${ip}:`), L(`    Paquetes: enviados = 4, recibidos = ${ok}, perdidos = ${4 - ok}`), L(`    (${(4 - ok) * 25}% perdidos),`)], wait: 200 });
  gev.add('term-ping');
  return [head, ...lines];
}

/** lo que pasa en la red cuando se pide IP desde el terminal */
function runFlow(act: 'ask' | 'release', h: DHost): DFlow {
  const f = act === 'ask' ? dhcpFlow(G.S.sc, h.id) : releaseFlow(G.S.sc, h.id);
  G.S.sc = f.sc;
  G.msgs = f.msgs;
  G.msg = f.msgs.at(-1) ?? null;
  G.msel = null;
  G.cli = h.id;
  noteFlow(act, h.id, f);
  histOf(act, h.id, f);
  return f;
}

function srvLog(id: string): Line[] {
  const lines = G.S.sc.log[id] ?? [];
  if (!lines.length) return [L(['-- No entries --', 'mute'])];
  return lines.slice(-24).map((l) => {
    const [t, ...rest] = l.split('  ');
    const msg = rest.join('  ');
    const tone = /NAK|DECLINE|no free|unknown/.test(msg) ? 'err' : /ACK/.test(msg) ? 'ok' : 'key';
    return L([`${t} servidor dhcpd[812]: `, 'mute'], [msg.split(' ')[0], tone], ' ' + msg.split(' ').slice(1).join(' '));
  });
}

/** órdenes propias del laboratorio; las demás las resuelve el intérprete normal con termNet() */
export function termPre(lineIn: string): RunResult | null {
  const words = lineIn.trim().split(/\s+/).filter(Boolean);
  let [cmd, ...args] = words;
  if (!cmd) return null;
  let sudo = false;
  if (cmd === 'sudo') {
    sudo = true;
    [cmd, ...args] = args;
    if (!cmd) return null;
  }
  const h = termHost();
  if (!h) return null;
  const lc = cmd.toLowerCase();

  // ---- Windows ----
  if (h.os === 'windows') {
    if (lc === 'help' || lc === 'ayuda')
      return one('help', args, [L(['Órdenes de este equipo (Windows):', 'mute']), ...[['ipconfig', 'tu IP, máscara y gateway'], ['ipconfig /all', 'todo: MAC, servidor DHCP, cuándo caduca la concesión'], ['ipconfig /release', 'devuelve la IP al servidor'], ['ipconfig /renew', 'pide IP otra vez'], ['ping <ip>', '¿contesta? (4 veces)'], ['cls', 'limpia la pantalla']].map(([c, d]) => L([c.padEnd(22), 'key'], [d, 'mute']))]);
    if (lc === 'cls' || lc === 'clear') return { cmd, args, chunks: [], ok: true, clear: true };
    if (lc === 'ipconfig') {
      const a = (args[0] ?? '').toLowerCase();
      if (!a) {
        gev.add('ipconfig');
        return one(cmd, args, winIpconfig(h, false));
      }
      if (a === '/all') {
        gev.add('ipconfig-all');
        return one(cmd, args, winIpconfig(h, true));
      }
      if (a === '/release') {
        if (!h.lease) return one(cmd, args, [L(''), L('Configuración IP de Windows'), L(''), L(['No se puede realizar ninguna operación en Ethernet mientras los medios estén desconectados o sin concesión.', 'err'])], false);
        runFlow('release', h);
        gev.add('ipconfig-release');
        return res(cmd, args, [{ lines: winIpconfig(node(h.id)!, false), wait: 600 }]);
      }
      if (a === '/renew') {
        const f = runFlow('ask', h);
        gev.add('ipconfig-renew');
        const n = node(h.id)!;
        if (f.res === 'bound' || f.res === 'renewed') return res(cmd, args, [{ lines: winIpconfig(n, false), wait: 1400 }]);
        return res(cmd, args, [{ lines: [L(''), L('Configuración IP de Windows'), L(''), L(['Error al renovar la interfaz Ethernet: no se pudo conectar con el servidor DHCP. Se agotó el tiempo de espera de la solicitud.', 'err']), ...(n.apipa ? [L([`Windows se pone ${n.ip} (APIPA) mientras tanto.`, 'mute'])] : [])], wait: 2600 }], false);
      }
      return one(cmd, args, [L([`Error: no se reconoce la opción ${args[0]}. Prueba /all, /release o /renew.`, 'err'])], false);
    }
    if (lc === 'ping') {
      const ip = args.find((x) => isIp(x));
      if (!ip) return one(cmd, args, [L(['Uso: ping 192.168.10.5', 'err'])], false);
      return res(cmd, args, winPing(h, ip));
    }
    if (lc === 'dhclient' || lc === 'ip' || lc === 'cat') return one(cmd, args, [L([`"${cmd}" no se reconoce como un comando interno o externo,`, 'err']), L(['programa o archivo por lotes ejecutable.', 'err']), L(['Este equipo es Windows: aquí se usa ', 'mute'], ['ipconfig', 'key'], [' (prueba ', 'mute'], ['ipconfig /all', 'key'], [').', 'mute'])], false);
    return one(cmd, args, [L([`"${cmd}" no se reconoce como un comando interno o externo,`, 'err']), L(['programa o archivo por lotes ejecutable.', 'err']), L(['Escribe ', 'mute'], ['help', 'key'], [' para ver lo que hay en este equipo.', 'mute'])], false);
  }

  // ---- Linux ----
  if (cmd === 'help') {
    const Hs: [string, string][] = h.srv
      ? [
          ['sudo journalctl -u isc-dhcp-server', 'el registro del servidor DHCP'],
          ['dhcp-lease-list', 'las concesiones que ha dado'],
          ['systemctl status isc-dhcp-server', '¿está en marcha el servicio?'],
          ['sudo systemctl stop isc-dhcp-server', 'lo para (start lo arranca)'],
          ['ip a', 'la IP del servidor (fija)'],
          ['ping <ip>', '¿contesta?'],
        ]
      : [
          ['sudo dhclient -v', 'pide IP por DHCP y enseña el DORA'],
          ['sudo dhclient -r -v', 'devuelve la IP (RELEASE)'],
          ['ip a', 'tu IP; «dynamic» si vino del DHCP'],
          ['ip route', 'el gateway (proto dhcp)'],
          ['cat /etc/resolv.conf', 'el DNS que te dieron'],
          ['cat /var/lib/dhcp/dhclient.leases', 'la concesión: cuándo renueva y caduca'],
          ['ping <ip>', '¿contesta?'],
        ];
    return one('help', args, [L(['Órdenes de este laboratorio:', 'mute']), ...Hs.map(([c, d]) => L([c.padEnd(38), 'key'], [d, 'mute'])), L(['clear'.padEnd(38), 'key'], ['limpia la pantalla', 'mute'])]);
  }
  if (cmd === 'dhclient') {
    if (!sudo) return one(cmd, args, [L(["can't create /var/lib/dhcp/dhclient.leases: Permission denied", 'err']), L(['Hace falta ser administrador: ', 'mute'], ['sudo dhclient -v', 'key'])], false);
    if (h.srv) return one(cmd, args, [L(['Este es el servidor: tiene IP fija y no pide IP a nadie.', 'mute'])], false);
    if (h.mode === 'static') return one(cmd, args, [L(['Este equipo tiene la IP puesta a mano. Cámbialo a DHCP en su ficha para poder pedirla.', 'mute'])], false);
    if (!h.on) return one(cmd, args, [L(['eth0: no hay cable (NO-CARRIER).', 'err'])], false);
    if (args.includes('-r') || args.includes('-x')) {
      const ip = h.ip;
      const srv = h.lease?.server;
      const f = runFlow('release', h);
      gev.add('dhclient-r');
      if (f.res !== 'released') return one(cmd, args, [L('Killed old client process'), L(['(no había ninguna concesión que devolver)', 'mute'])]);
      return res(cmd, args, [{ lines: [L('Killed old client process')], wait: 200 }, { lines: args.includes('-v') ? [L(['DHCPRELEASE', 'key'], ` of ${ip} on eth0 to ${srv} port 67 (xid=${f.msgs[0]?.xid})`)] : [], wait: 300 }]);
    }
    const f = runFlow('ask', h);
    gev.add('dhclient');
    const ch = dhclientLines(h, f);
    if (!args.includes('-v')) return res(cmd, args, [{ lines: [], wait: ch.reduce((a, c) => a + (c.wait ?? 0), 0) }], f.res === 'bound' || f.res === 'renewed');
    return res(cmd, args, ch, f.res === 'bound' || f.res === 'renewed');
  }
  if (cmd === 'cat' && args[0]?.startsWith('/var/lib/dhcp/dhclient')) {
    gev.add('leases-file');
    return one(cmd, args, leaseFile(h));
  }
  if (cmd === 'cat' && args[0] === '/var/lib/dhcp/dhcpd.leases') {
    if (!h.srv) return one(cmd, args, [L([`cat: ${args[0]}: No existe el archivo o el directorio`, 'err']), L(['Ese archivo está en el servidor DHCP.', 'mute'])], false);
    gev.add('srv-leases');
    return one(cmd, args, binds(h.id).flatMap((b) => [L(`lease ${b.ip} {`), L(`  ends ${b.state === 'declined' ? 'never' : isoDate(b.exp)};`), L(`  binding state ${b.state === 'bound' ? 'active' : b.state === 'declined' ? 'abandoned' : b.state};`), L(`  hardware ethernet ${b.mac || '00:00:00:00:00:00'};`), L(`  client-hostname "${b.name}";`), L('}')]));
  }
  if ((cmd === 'journalctl' && args.includes('isc-dhcp-server')) || (cmd === 'tail' && args.some((a) => a.includes('syslog')))) {
    if (!h.srv) return one(cmd, args, [L(['-- No entries --', 'mute']), L(['Este equipo no es el servidor DHCP: abre el terminal del Servidor.', 'mute'])]);
    gev.add('srv-log');
    return one(cmd, args, srvLog(h.id));
  }
  if (cmd === 'dhcp-lease-list') {
    if (!h.srv) return one(cmd, args, [L(['dhcp-lease-list: no encuentro /var/lib/dhcp/dhcpd.leases (esto va en el servidor).', 'err'])], false);
    gev.add('srv-leases');
    const act = binds(h.id).filter((b) => b.state === 'bound' && b.exp > G.S.sc.now);
    return one(cmd, args, [L(['MAC                IP               hostname        valid until', 'mute']), L(['=================================================================', 'mute']), ...act.map((b) => L([b.mac.padEnd(19), 'val'], [b.ip.padEnd(17), 'hl'], b.name.padEnd(16), isoDate(b.exp).slice(2)))]);
  }
  if (cmd === 'systemctl' && args.some((a) => a.startsWith('isc-dhcp-server'))) {
    if (!h.srv) return one(cmd, args, [L(['Unit isc-dhcp-server.service could not be found.', 'err'])], false);
    const v = args[0];
    if (v === 'status') {
      gev.add('srv-status');
      return one(cmd, args, [L([h.srv.on ? '● ' : '○ ', h.srv.on ? 'ok' : 'mute'], 'isc-dhcp-server.service - ISC DHCP IPv4 server'), L('     Loaded: loaded (/lib/systemd/system/isc-dhcp-server.service; enabled)'), L('     Active: ', h.srv.on ? ['active (running)', 'ok'] : ['inactive (dead)', 'err']), ...srvLog(h.id).slice(-4)]);
    }
    if (v === 'stop' || v === 'start' || v === 'restart') {
      if (!sudo) return one(cmd, args, [L(['Failed to ' + v + ' isc-dhcp-server.service: Access denied', 'err']), L(['Usa ', 'mute'], ['sudo', 'key'])], false);
      setService(v !== 'stop');
      return one(cmd, args, []);
    }
  }
  return null;
}

export function termRan(r: RunResult) {
  if (r.cmd === 'ip' && (r.args[0] === 'a' || r.args[0]?.startsWith('addr'))) gev.add('ip-a');
  if (r.cmd === 'ip' && (r.args[0] === 'route' || r.args[0] === 'r')) gev.add('ip-route');
  if (r.cmd === 'cat' && r.args[0] === '/etc/resolv.conf') gev.add('resolv');
  if (r.cmd === 'ping') gev.add('term-ping');
  gev.add('term-' + r.cmd);
}

export { clock, dur, leaseEnd, nextAt, scopeFor, poolSize, excluded, inRange, maskStr, T1, T2, SRV_IP };
