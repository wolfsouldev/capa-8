// Motor de seguridad en capa 2 (módulo 28): un switch de aula, sus vecinos, un intruso y las defensas.
export type PId = 'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'p6' | 'up';
export type HId = 'ana' | 'luis' | 'imp' | 'x' | 'tel' | 'eva';
export type Viol = 'shutdown' | 'restrict' | 'protect';
export type ErrD = '' | 'psecure-violation' | 'bpduguard' | 'dhcp-rate-limit';
export interface Port {
  on: boolean; mode: 'access' | 'auto' | 'trunk'; neg: boolean; vlan: number; voice: number;
  ps: { on: boolean; max: number; sticky: boolean; viol: Viol; macs: string[]; cnt: number };
  /** confianza para DHCP y para ARP, y mensajes DHCP por segundo (0: sin límite) */
  td: boolean; ta: boolean; rate: number;
  sg: boolean; bg: boolean; fast: boolean; cdp: boolean; dx: boolean; mab: boolean; err: ErrD;
}
/** gw: a quién usa de puerta de enlace. fix: dirección puesta a mano. user: tiene usuario para 802.1X */
export interface Host { id: HId; at: PId | ''; mac: string; ip: string; gw: '' | 'r1' | 'x'; fix: boolean; user: boolean }
export interface Bind { mac: string; ip: string; vlan: number; port: PId }
export interface Sec {
  v: 1; ports: Record<PId, Port>; hosts: Host[]; vlans: number[];
  snoop: { on: boolean; vlans: number[] }; dai: number[]; bind: Bind[]; src: Bind[]; acl: { ip: string; mac: string }[]; filter: boolean;
  native: number; allowed: number[]; tagn: boolean; cdp: boolean; act: AId[]; logs: string[]; mode: string; term: string;
}
export const PIDS: PId[] = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
export const ALLP: PId[] = [...PIDS, 'up'];
export const PN: Record<PId, string> = { p1: 'Gi1/0/1', p2: 'Gi1/0/2', p3: 'Gi1/0/3', p4: 'Gi1/0/4', p5: 'Gi1/0/5', p6: 'Gi1/0/6', up: 'Gi1/0/24' };
export const HN: Record<HId, string> = { ana: 'Ana', luis: 'Luis', imp: 'Impresora', x: 'Intruso', tel: 'Teléfono', eva: 'Eva' };
export const VN: Record<number, string> = { 1: 'default', 10: 'Usuarios', 20: 'Voz', 30: 'Servidores', 99: 'Gestion', 998: 'Nativa', 999: 'Aparcamiento' };
export const MAC: Record<HId | 'r1' | 'srv', string> = { ana: '5254.0010.0021', luis: '5254.0010.0022', imp: '0021.b7aa.0009', x: '0a66.6666.0066', tel: '001b.d4c0.0025', eva: '5254.0010.0025', r1: '0000.5e00.0110', srv: '5254.0030.0010' };
export const OLDMAC = '5254.0010.0077';
const LAST: Record<HId, number> = { ana: 21, luis: 22, imp: 9, x: 66, tel: 25, eva: 25 };
export const SRV = '10.34.30.10';
/** aabb.ccdd.eeff a aa:bb:cc:dd:ee:ff */
export const colon = (m: string) => m.replace(/\./g, '').match(/../g)!.join(':');
export const okMac = (m: string) => /^[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}$/.test(m);
export const b = (s: string) => `<b>${s}</b>`;
export const k = (s: string | number) => `<code>${s}</code>`;
export const hostOf = (S: Sec, id: HId) => S.hosts.find((h) => h.id === id)!;
export const at = (S: Sec, p: PId) => S.hosts.filter((h) => h.at === p);
export const gwIp = (v: number) => `10.34.${v}.1`;

// ---------- los ataques
export type AId = 'toma' | 'cdp' | 'flood' | 'mac' | 'rogue' | 'starve' | 'arp' | 'ip' | 'dtp' | 'dtag' | 'bpdu';
export const AIDS: AId[] = ['toma', 'cdp', 'flood', 'mac', 'rogue', 'starve', 'arp', 'ip', 'dtp', 'dtag', 'bpdu'];
export const ATK: Record<AId, { t: string; d: string; fix: string }> = {
  toma: { t: 'Usar una toma vacía', d: 'Se enchufa en la toma que no usa nadie, la de Gi1/0/6.', fix: 'Apagar los puertos sin usar' },
  cdp: { t: 'Leer lo que cuenta el switch', d: 'Escucha los avisos CDP: modelo, versión y nombre.', fix: 'Quitar CDP en los puertos de usuario' },
  flood: { t: 'Llenar la tabla de MAC', d: 'Manda tramas con miles de MAC inventadas.', fix: 'Port security' },
  mac: { t: 'Copiar la MAC de Ana', d: 'Manda tramas con la MAC de Ana, y el switch cree que se ha mudado.', fix: 'Port security' },
  rogue: { t: 'Repartir direcciones falsas', d: 'Contesta al DHCP antes que el servidor, y se pone de puerta de enlace.', fix: 'DHCP snooping' },
  starve: { t: 'Agotar las direcciones', d: 'Pide direcciones con cientos de MAC distintas hasta que no queda ninguna.', fix: 'Port security, o límite de DHCP' },
  arp: { t: 'Hacerse pasar por el router', d: 'Contesta a los ARP de Ana con su propia MAC. Todo pasa por él.', fix: 'ARP inspection' },
  ip: { t: 'Usar la dirección de Luis', d: 'Manda paquetes firmados con la dirección de otro.', fix: 'IP source guard' },
  dtp: { t: 'Convertir su puerto en trunk', d: 'Negocia con el switch y recibe todas las VLAN.', fix: 'Modo access' },
  dtag: { t: 'Doble etiqueta', d: 'Mete una etiqueta dentro de otra para llegar a los servidores.', fix: 'VLAN nativa sin usar' },
  bpdu: { t: 'Hacerse el switch raíz', d: 'Manda avisos de spanning tree diciendo que es el mejor.', fix: 'BPDU Guard' },
};
export type By = '' | 'unplug' | 'shut' | 'err' | 'dot1x' | 'ps' | 'snoop' | 'rate' | 'dai' | 'ipsg' | 'access' | 'native' | 'allowed' | 'tag' | 'bpdu' | 'cdp' | 'vlan';
export const BYN: Record<By, string> = { '': 'pasa', unplug: 'no está enchufado', shut: 'puerto apagado', err: 'puerto en err-disabled', dot1x: '802.1X', ps: 'port security', snoop: 'DHCP snooping', rate: 'límite de DHCP', dai: 'ARP inspection', ipsg: 'IP source guard', access: 'modo access', native: 'VLAN nativa', allowed: 'VLAN permitidas', tag: 'nativa etiquetada', bpdu: 'BPDU Guard', cdp: 'CDP apagado', vlan: 'está en otra VLAN' };
export interface Judge { ok: boolean; by: By; why: string; port: PId | ''; err?: ErrD; log?: string }
const snoops = (S: Sec, v: number) => S.snoop.on && S.snoop.vlans.includes(v);
/** la VLAN en la que cae lo que manda ese equipo */
export const vlanOf = (S: Sec, h: Host): number => { const p = h.at && S.ports[h.at]; return !p ? 0 : h.id === 'tel' && p.voice ? p.voice : p.mode === 'trunk' ? S.native : p.vlan; };
/** ¿saldría bien ese ataque? Con real=false no cuenta que el puerto esté ya en err-disabled */
export function judge(S: Sec, id: AId, real = true): Judge {
  const X = hostOf(S, 'x');
  const pid: PId | '' = id === 'toma' ? 'p6' : X.at;
  const no = (by: By, why: string, o: Partial<Judge> = {}): Judge => ({ ok: false, by, why, port: pid, ...o });
  const yes = (why: string): Judge => ({ ok: true, by: '', why, port: pid });
  if (!pid) return no('unplug', 'El intruso no está enchufado a ningún puerto.');
  const P = S.ports[pid];
  const n = PN[pid];
  if (!P.on) return no('shut', `${b(n)} está apagado: enchufarse ahí no sirve de nada.`);
  if (real && P.err) return no('err', `${b(n)} está en ${b('err-disabled')} (${k(P.err)}). Hasta que alguien lo levante, no hay red.`);
  if (id === 'cdp') return S.cdp && P.cdp ? yes(`El switch le ha contado su modelo, su versión, su nombre y su dirección de gestión: ${k('SW1, IOS XE 17.9, 10.34.99.11')}. Ya sabe qué fallos buscarle.`) : no('cdp', 'Por ese puerto ya no sale CDP. No se entera de nada.');
  if (id === 'bpdu') return P.bg ? no('bpdu', `A un puerto de usuario no debe llegarle una BPDU. ${b('BPDU Guard')} lo apaga en el acto.`, { err: 'bpduguard', log: `%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port ${n} with BPDU Guard enabled. Disabling port.` }) : yes('Ahora el switch raíz es el suyo. La red se ha reorganizado alrededor de un portátil, y se corta cada vez que lo mueve.');
  if (P.dx) return no('dot1x', `${b(n)} pide usuario y contraseña (${b('802.1X')}), y no tiene. El puerto no deja pasar nada suyo.`);
  if (id === 'dtp') return P.mode === 'access' ? no('access', `${b(n)} está en ${k('mode access')}: por mucho que negocie, no será un trunk.`) : yes(P.mode === 'trunk' ? `Alguien dejó ${b(n)} como trunk. No ha tenido ni que pedirlo: le llegan todas las VLAN.` : `${b(n)} estaba en automático, y ha aceptado. Ahora es un ${b('trunk')}: el intruso ve y usa todas las VLAN, también la de servidores.`);
  const V = P.mode === 'trunk' ? S.native : P.vlan;
  if (id === 'dtag') {
    if (S.tagn) return no('tag', `El trunk etiqueta también la nativa (${k('vlan dot1q tag native')}). El primer switch no quita la etiqueta de fuera, y la de dentro no llega a verse.`);
    if (V !== S.native) return no('native', `El truco solo sirve si su VLAN (la ${V}) es la ${b('nativa')} del trunk, que es la ${S.native}. No coinciden.`);
    if (!S.allowed.includes(30)) return no('allowed', `El trunk no deja pasar la VLAN 30: la trama muere en ${k(PN.up)}.`);
    return yes(`SW1 ha quitado la etiqueta de fuera, porque es la de la nativa. SW2 ha leído la de dentro, la 30, y ha entregado la trama a los ${b('servidores')}. Solo de ida, pero ha llegado.`);
  }
  if (V !== 10) return no('vlan', V === 999 ? `${b(n)} está en la VLAN 999, donde no hay nadie. Se puede quedar ahí.` : `${b(n)} está en la VLAN ${V}: desde ahí no llega a los usuarios.`);
  const vio = (m: string): Partial<Judge> => ({ err: P.ps.viol === 'shutdown' ? 'psecure-violation' : '', log: P.ps.viol === 'protect' ? '' : `%PORT_SECURITY-2-PSECURE_VIOLATION: Security violation occurred, caused by MAC address ${m} on port ${n}.` });
  const how = P.ps.viol === 'shutdown' ? 'y apaga el puerto' : P.ps.viol === 'restrict' ? 'tira lo que sobra y lo apunta' : 'tira lo que sobra, sin avisar';
  switch (id) {
    case 'toma': return P.ps.on && P.ps.sticky && P.ps.macs.length >= P.ps.max && !P.ps.macs.includes(MAC.x) ? no('ps', `${b(n)} solo acepta la MAC que ya conoce.`, vio(MAC.x)) : yes('Coge dirección como uno más. Está dentro de la red de usuarios, y nadie se ha enterado.');
    case 'flood': return P.ps.on ? no('ps', `${b('Port security')} solo deja ${P.ps.max} MAC en ${b(n)}. A la siguiente, ${how}.`, vio('02aa.17c3.9e01')) : yes('La tabla está llena. El switch ya no sabe dónde está nadie, y manda cada trama a todos. También al intruso.');
    case 'starve':
      if (P.ps.on) return no('ps', `Cada petición lleva una MAC distinta, y ${b('port security')} solo deja ${P.ps.max}: ${how}.`, vio('02bb.40d1.7f22'));
      if (snoops(S, 10) && P.rate) return no('rate', `Más de ${P.rate} mensajes de DHCP por segundo: DHCP snooping apaga ${b(n)}.`, { err: 'dhcp-rate-limit', log: `%DHCP_SNOOPING-4-DHCP_SNOOPING_ERRDISABLE_WARNING: DHCP Snooping received ${P.rate + 1} DHCP packets on interface ${n}` });
      return yes('Se ha llevado todas las direcciones. El siguiente que encienda su PC se queda sin red.');
    case 'mac': return P.ps.on && (P.ps.max < 2 || S.ports.p1.ps.on) ? no('ps', P.ps.max < 2 ? `${b(n)} ya tiene su MAC, y no se admite otra: ${how}.` : `La MAC de Ana es de ${b(PN.p1)}, y no puede salir por otro puerto: ${how}.`, vio(MAC.ana)) : yes(`El switch cree que Ana se ha mudado a ${b(n)}. Lo que va para ella le llega a él, hasta que Ana vuelva a hablar.`);
    case 'rogue': return snoops(S, 10) && !P.td ? no('snoop', `${b(n)} no es de confianza: por ahí no puede ${b('contestar')} nadie al DHCP. El switch tira la oferta.`, { log: `%DHCP_SNOOPING-5-DHCP_SNOOPING_UNTRUSTED_PORT: DHCP_SNOOPING drop message on untrusted port, message type: DHCPOFFER, MAC sa: ${MAC.x}` }) : yes(P.td && snoops(S, 10) ? `${b(n)} está marcado como de confianza. DHCP snooping no lo mira.` : 'Ya hay un segundo servidor de DHCP en la VLAN. Está más cerca, y contestará antes. El próximo que pida dirección pica.');
    case 'arp': return S.dai.includes(10) && !P.ta ? no('dai', `Dice que la ${k(gwIp(10))} tiene su MAC, y en la tabla de DHCP snooping no consta. ${b('ARP inspection')} lo tira.`, { log: `%SW_DAI-4-DHCP_SNOOPING_DENY: 1 Invalid ARPs (Res) on ${n}, vlan 10.([${MAC.x}/10.34.10.1/${MAC.ana}/10.34.10.21])` }) : yes(`Ana cree que la MAC del router es la del intruso, y el router cree que la de Ana también. Todo pasa por en medio, y ella ${b('no nota nada')}.`);
    default: return P.sg ? no('ipsg', `${b(n)} solo deja salir la dirección que le dio el DHCP. La de Luis no es suya: ${b('IP source guard')} la tira.`) : yes('Los paquetes salen con la dirección de Luis. En los registros, lo ha hecho Luis.');
  }
}

// ---------- poner la red en orden después de cada cambio
export function log(S: Sec, t?: string) { if (t) S.logs = [...S.logs.slice(-19), t]; }
export function errd(S: Sec, p: PId, e: ErrD) {
  if (!e || S.ports[p].err) return;
  S.ports[p].err = e;
  log(S, `%PM-4-ERR_DISABLE: ${e} error detected on ${PN[p]}, putting ${PN[p]} in err-disable state`);
}
const authed = (P: Port, h: Host) => !P.dx || h.user || (P.mab && (h.id === 'imp' || h.id === 'tel'));
/** las MAC que el puerto da por buenas y las que se quedan fuera */
export function secure(S: Sec, p: PId): { ok: string[]; out: HId[] } {
  const P = S.ports[p];
  const ok = P.ps.sticky ? P.ps.macs.slice(0, P.ps.max) : [];
  const out: HId[] = [];
  if (P.on && !P.err) for (const h of at(S, p)) if (authed(P, h) && !ok.includes(h.mac)) ok.length < P.ps.max ? ok.push(h.mac) : out.push(h.id);
  return { ok, out };
}
export function settle(S: Sec) {
  for (const p of PIDS) {
    const P = S.ports[p];
    if (!P.on) { P.err = ''; continue; }
    if (P.err || !P.ps.on) continue;
    const { ok, out } = secure(S, p);
    if (P.ps.sticky) P.ps.macs = [...new Set([...P.ps.macs, ...ok])];
    if (out.length) {
      P.ps.cnt++;
      if (P.ps.viol !== 'protect') log(S, `%PORT_SECURITY-2-PSECURE_VIOLATION: Security violation occurred, caused by MAC address ${hostOf(S, out[0]).mac} on port ${PN[p]}.`);
      if (P.ps.viol === 'shutdown') errd(S, p, 'psecure-violation');
    }
  }
  S.bind = S.bind.filter((x) => snoops(S, x.vlan));
  S.act = S.act.filter((a) => judge(S, a).ok);
}
export function attack(S: Sec, id: AId): Judge {
  const r = judge(S, id);
  if (r.ok) { if (!S.act.includes(id)) S.act.push(id); if (id === 'mac') log(S, `%SW_MATM-4-MACFLAP_NOTIF: Host ${MAC.ana} in vlan 10 is flapping between port ${PN.p1} and port ${PN[r.port as PId]}`); return r; }
  log(S, r.log);
  if (r.port && r.by === 'ps') S.ports[r.port].ps.cnt++;
  if (r.port && r.err) errd(S, r.port, r.err);
  settle(S);
  return r;
}

// ---------- la gente que trabaja
export type Code = 'ok' | 'unplug' | 'shut' | 'err' | 'dot1x' | 'ps' | 'noip' | 'net' | 'ipsg' | 'dai' | 'daiup' | 'trunk' | 'stolen';
export const CN: Record<Code, string> = { ok: 'llega', unplug: 'sin cable', shut: 'puerto apagado', err: 'err-disabled', dot1x: 'lo para 802.1X', ps: 'lo para port security', noip: 'sin dirección', net: 'dirección de otra red', ipsg: 'lo para IP source guard', dai: 'lo para ARP inspection', daiup: 'no encuentra al router', trunk: 'no pasa por el trunk', stolen: 'las respuestas van a otro' };
interface Chk { code: Code; why: string }
/** ¿puede ese equipo usar su puerto? */
export function link(S: Sec, h: Host): Chk {
  if (!h.at) return { code: 'unplug', why: `${b(HN[h.id])} no tiene cable.` };
  const P = S.ports[h.at];
  const n = b(PN[h.at]);
  if (!P.on) return { code: 'shut', why: `${n} está apagado.` };
  if (P.err) return { code: 'err', why: `${n} está en ${b('err-disabled')} por ${k(P.err)}. Quita la causa, y luego ${k('shutdown')} y ${k('no shutdown')}.` };
  if (!authed(P, h)) return { code: 'dot1x', why: h.id === 'imp' || h.id === 'tel' ? `${n} pide usuario, y ${h.id === 'imp' ? 'una impresora' : 'un teléfono'} no sabe escribirlo. Le hace falta ${b('MAB')}: entrar por su MAC.` : `${n} pide usuario y contraseña, y no tiene.` };
  if (P.ps.on && secure(S, h.at).out.includes(h.id)) return { code: 'ps', why: `${n} ya tiene sus ${P.ps.max} MAC, y la de ${b(HN[h.id])} sobra.` };
  return { code: 'ok', why: '' };
}
export function check(S: Sec, h: Host, local = false): Chk {
  const l = link(S, h);
  if (l.code !== 'ok') return l;
  const P = S.ports[h.at as PId];
  const n = b(PN[h.at as PId]);
  const V = vlanOf(S, h);
  if (!h.ip) return { code: 'noip', why: `${b(HN[h.id])} no tiene dirección. Que la pida otra vez.` };
  if (h.gw !== 'x' && !h.ip.startsWith(`10.34.${V}.`)) return { code: 'net', why: `${n} está en la VLAN ${V}, y ${b(HN[h.id])} tiene la ${k(h.ip)}, que es de otra.` };
  const own = (l2: Bind[]) => l2.some((x) => x.mac === h.mac && x.ip === h.ip && x.port === h.at && x.vlan === V);
  if (P.sg && !own(S.bind) && !own(S.src)) return { code: 'ipsg', why: h.fix ? `${b(HN[h.id])} tiene la dirección puesta a mano, y ${b('IP source guard')} no la conoce. Hay que apuntarla: ${k('ip source binding')}.` : `${b(HN[h.id])} cogió la dirección ${b('antes')} de encender DHCP snooping, y no está en la tabla. Que la pida otra vez.` };
  if (S.dai.includes(V)) {
    if (!P.ta && !own(S.bind) && !(S.filter && S.acl.some((a) => a.ip === h.ip && a.mac === h.mac))) return { code: 'dai', why: h.fix ? `${b(HN[h.id])} tiene la dirección puesta a mano, y ${b('ARP inspection')} no la conoce. Hay que apuntarla en una ${k('arp access-list')}.` : `${b(HN[h.id])} no está en la tabla de DHCP snooping, y ${b('ARP inspection')} tira sus ARP. ${S.snoop.on ? 'Que pida la dirección otra vez.' : 'DHCP snooping está apagado, y esa tabla está vacía.'}` };
    if (!local && !S.ports.up.ta) return { code: 'daiup', why: `El router contesta al ARP por ${b(PN.up)}, que no es de confianza. ${b('ARP inspection')} tira la respuesta: hay que poner ${k('ip arp inspection trust')} en el trunk.` };
  }
  if (!local && !S.allowed.includes(V)) return { code: 'trunk', why: `El trunk no deja pasar la VLAN ${V}.` };
  return { code: 'ok', why: '' };
}
export type To = 'gw' | 'srv' | HId;
export const TN = (t: To) => (t === 'gw' ? 'el router' : t === 'srv' ? 'Servidor' : HN[t]);
export type Spy = '' | 'arp' | 'dhcp' | 'flood' | 'mac';
export interface Res { ok: boolean; code: Code; why: string; spy: Spy; st: string[] }
/** un mensaje de un equipo a otro. st: por dónde pasa; spy: cómo lo ve el intruso */
export function send(S: Sec, from: HId, to: To): Res {
  const h = hostOf(S, from);
  const X = hostOf(S, 'x');
  const st = ['h:' + from];
  const V = vlanOf(S, h);
  const local = to !== 'gw' && to !== 'srv';
  const end = (c: Chk, spy: Spy = ''): Res => ({ ok: c.code === 'ok', code: c.code, why: c.why, spy, st });
  const a = check(S, h, local);
  if (h.at) st.push('p:' + h.at);
  if (a.code !== 'ok') return end(a);
  const act = (x: AId) => S.act.includes(x);
  if (local) {
    const d = hostOf(S, to);
    const c = check(S, d, true);
    if (d.at) st.push('p:' + d.at);
    if (c.code !== 'ok') return end(c);
    st.push('h:' + to);
    return end({ code: 'ok', why: act('flood') ? `Llega a ${b(HN[to])}. Y como la tabla está llena, el switch lo ha mandado ${b('también al intruso')}.` : `Van directos por el switch.` }, act('flood') ? 'flood' : '');
  }
  const mitm: Spy = h.gw === 'x' && X.at ? 'dhcp' : act('arp') && from === 'ana' && V === 10 ? 'arp' : '';
  if (h.gw === 'x' && (!X.at || link(S, X).code !== 'ok')) return end({ code: 'daiup', why: `Su puerta de enlace era el intruso, y ya no está. Que ${b(HN[from])} pida la dirección otra vez.` });
  if (mitm) st.push('p:' + X.at, 'h:x', 'p:' + X.at);
  st.push('p:up', 'sw2', 'r1', ...(to === 'srv' ? ['sw2', 'srv'] : []));
  if (act('mac') && from === 'ana') { st.push('sw2', 'p:up', 'p:' + X.at, 'h:x'); return end({ code: 'stolen', why: `La ida llega, pero la ${b('respuesta')} va a la MAC de Ana, y el switch cree que está en ${b(PN[X.at as PId])}. Se la queda el intruso.` }, 'mac'); }
  if (mitm) return end({ code: 'ok', why: `Llega, pero ${b('pasando por el intruso')}: ${mitm === 'arp' ? 'su tabla ARP dice que el router es él' : 'el DHCP falso le dijo que la puerta de enlace es él'}. Lo lee todo, y Ana ve la red funcionando.`.replace('Ana ve', `${HN[from]} ve`) }, mitm);
  if (act('flood') && V === 10) return end({ code: 'ok', why: `Llega. Y como la tabla está llena, el switch ha mandado una ${b('copia al intruso')}.` }, 'flood');
  return end({ code: 'ok', why: 'Llega, y no lo ve nadie más.' });
}
export interface Lease { ok: boolean; code: Code | 'fix' | 'drop' | 'empty' | 'novlan'; who: '' | 'srv' | 'x'; why: string; st: string[] }
/** qué pasaría si pidiera dirección ahora */
export function lease(S: Sec, id: HId): Lease {
  const h = hostOf(S, id);
  const st = ['h:' + id, ...(h.at ? ['p:' + h.at] : [])];
  const no = (code: Lease['code'], why: string): Lease => ({ ok: false, code, who: '', why, st });
  if (h.fix) return no('fix', `${b(HN[id])} tiene la dirección puesta a mano: no usa DHCP.`);
  const l = link(S, h);
  if (l.code !== 'ok') return no(l.code, l.why);
  const V = vlanOf(S, h);
  const X = hostOf(S, 'x');
  if (S.act.includes('rogue') && V === 10 && X.at) return { ok: true, code: 'ok', who: 'x', why: `Ha contestado antes ${b('el intruso')}. La dirección parece buena, pero la puerta de enlace es ${b('él')}.`, st: [...st, 'p:' + X.at, 'h:x'] };
  st.push('p:up');
  if (![10, 20].includes(V)) return no('novlan', `En la VLAN ${V} no hay DHCP.`);
  if (!S.allowed.includes(V)) return no('trunk', `El trunk no deja pasar la VLAN ${V}.`);
  st.push('sw2', 'srv');
  if (snoops(S, V) && !S.ports.up.td) { st.push('sw2', 'p:up'); return no('drop', `El servidor contesta, pero la oferta entra por ${b(PN.up)}, que no es de confianza, y ${b('DHCP snooping la tira')}. Hace falta ${k('ip dhcp snooping trust')} en el trunk.`); }
  if (S.act.includes('starve') && V === 10) return no('empty', `Al servidor ${b('no le quedan direcciones')}: se las ha llevado todas el intruso.`);
  return { ok: true, code: 'ok', who: 'srv', why: `El servidor le da la ${k(`10.34.${V}.${LAST[id]}`)}.${snoops(S, V) ? ` Y el switch lo ${b('apunta')}: esa dirección, con esa MAC, en ese puerto.` : ''}`, st };
}
export function renew(S: Sec, id: HId): Lease {
  const r = lease(S, id);
  const h = hostOf(S, id);
  if (h.fix) return r;
  const V = vlanOf(S, h);
  S.bind = S.bind.filter((x) => x.mac !== h.mac);
  h.ip = r.ok ? `10.34.${V}.${LAST[id]}` : '';
  h.gw = r.who === 'x' ? 'x' : r.ok ? 'r1' : '';
  if (r.who === 'srv' && snoops(S, V)) S.bind.push({ mac: h.mac, ip: h.ip, vlan: V, port: h.at as PId });
  return r;
}
/** todos los que tienen que poder trabajar, y si pueden: ahora y al renovar */
export const WORK: HId[] = ['ana', 'luis', 'imp', 'tel', 'eva'];
/** lo mismo que CN, para que quepa debajo de cada equipo en el mapa */
const SHORT: Partial<Record<Code, string>> = { ps: 'lo para port sec.', ipsg: 'lo para IPSG', dai: 'lo para DAI', daiup: 'no ve al router', net: 'IP de otra red', trunk: 'no pasa el trunk', stolen: 'responden a otro' };
export function health(S: Sec, id: HId): { ok: boolean; t: string } {
  const r = send(S, id, 'gw');
  if (!r.ok) return { ok: false, t: SHORT[r.code] ?? CN[r.code] };
  if (r.spy) return { ok: false, t: 'alguien lo lee' };
  const l = lease(S, id);
  return l.code === 'fix' || l.who === 'srv' ? { ok: true, t: 'trabaja' } : { ok: false, t: l.who === 'x' ? 'picará al renovar' : 'no podrá renovar' };
}
/** la MAC que cada uno tiene apuntada para el router */
export const arpGw = (S: Sec, id: HId) => (S.act.includes('arp') && id === 'ana' ? MAC.x : hostOf(S, id).gw === 'x' ? MAC.x : MAC.r1);
export interface MacRow { vlan: number; mac: string; type: string; port: PId; who: string }
export function macTable(S: Sec): MacRow[] {
  const X = hostOf(S, 'x');
  const r: MacRow[] = S.hosts.flatMap((h) => {
    if (link(S, h).code !== 'ok') return [];
    const P = S.ports[h.at as PId];
    const port = h.id === 'ana' && S.act.includes('mac') ? (X.at as PId) : (h.at as PId);
    return [{ vlan: vlanOf(S, h), mac: h.mac, type: P.ps.on ? 'STATIC' : 'DYNAMIC', port, who: HN[h.id] }];
  });
  return [...r, { vlan: 10, mac: MAC.r1, type: 'DYNAMIC', port: 'up' as PId, who: 'Router' }].sort((a, z) => ALLP.indexOf(a.port) - ALLP.indexOf(z.port));
}

// ---------- la configuración, escrita como se teclea
export const lst = (v: number[]) => [...new Set(v)].sort((a, z) => a - z).join(',') || 'none';
export function portCmds(S: Sec, id: PId): string[] {
  const p = S.ports[id];
  return [
    ...(id === 'up' ? [`switchport trunk native vlan ${S.native}`, `switchport trunk allowed vlan ${lst(S.allowed)}`, 'switchport mode trunk'] : [`switchport access vlan ${p.vlan}`, ...(p.voice ? [`switchport voice vlan ${p.voice}`] : []), `switchport mode ${p.mode === 'auto' ? 'dynamic auto' : p.mode}`]),
    ...(p.neg ? [] : ['switchport nonegotiate']),
    ...(p.ps.on ? ['switchport port-security', `switchport port-security maximum ${p.ps.max}`, `switchport port-security violation ${p.ps.viol}`, ...(p.ps.sticky ? ['switchport port-security mac-address sticky', ...p.ps.macs.map((m) => `switchport port-security mac-address sticky ${m}`)] : [])] : []),
    ...(p.dx ? ['authentication port-control auto', 'dot1x pae authenticator'] : []), ...(p.mab ? ['mab'] : []),
    ...(p.td ? ['ip dhcp snooping trust'] : []), ...(p.rate ? [`ip dhcp snooping limit rate ${p.rate}`] : []), ...(p.ta ? ['ip arp inspection trust'] : []), ...(p.sg ? ['ip verify source'] : []),
    ...(p.fast ? ['spanning-tree portfast'] : []), ...(p.bg ? ['spanning-tree bpduguard enable'] : []), ...(p.cdp ? [] : ['no cdp enable']), ...(p.on ? [] : ['shutdown']),
  ];
}
export function globalCmds(S: Sec): string[] {
  return [
    ...(S.snoop.vlans.length ? [`ip dhcp snooping vlan ${lst(S.snoop.vlans)}`] : []), ...(S.snoop.on ? ['no ip dhcp snooping information option', 'ip dhcp snooping'] : []),
    ...(S.dai.length ? [`ip arp inspection vlan ${lst(S.dai)}`] : []),
    ...(S.acl.length ? ['arp access-list FIJAS', ...S.acl.map((a) => ` permit ip host ${a.ip} mac host ${a.mac}`)] : []), ...(S.filter ? ['ip arp inspection filter FIJAS vlan 10'] : []),
    ...S.src.map((a) => `ip source binding ${a.mac} vlan ${a.vlan} ${a.ip} interface ${PN[a.port]}`), ...(S.tagn ? ['vlan dot1q tag native'] : []), ...(S.cdp ? [] : ['no cdp run']),
  ];
}
export type Patch = Partial<Omit<Port, 'ps'>> & { ps?: Partial<Port['ps']> };
/** cambia uno o varios puertos, con las mismas pegas que pone el switch de verdad */
export function setPort(S: Sec, ids: PId[], o: Patch): string | null {
  for (const id of ids) {
    const P = S.ports[id];
    const mode = o.mode ?? P.mode;
    if (mode === 'auto' && (o.ps?.on ?? P.ps.on)) return `Command rejected: ${PN[id]} is a dynamic port.`;
    if (mode !== 'access' && (o.dx ?? P.dx)) return `Command rejected: 802.1X needs ${PN[id]} in access mode.`;
    if (o.ps?.max && P.ps.macs.length > o.ps.max) return `Maximum is less than number of currently secured mac-addresses on ${PN[id]}.`;
  }
  for (const id of ids) {
    const P = S.ports[id];
    const { ps, ...r } = o;
    Object.assign(P, r);
    if (ps) Object.assign(P.ps, JSON.parse(JSON.stringify(ps)));
    if (ps?.sticky === false || ps?.on === false) P.ps.macs = [];
  }
  settle(S);
  return null;
}
/** shutdown y no shutdown: así se saca un puerto de err-disabled */
export function cycle(S: Sec, ids: PId[]) {
  for (const id of ids) S.ports[id].on = false;
  settle(S);
  for (const id of ids) S.ports[id].on = true;
  settle(S);
}
