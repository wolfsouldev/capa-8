// Terminales del campus: los switches de capa 3 (IOS), el cortafuegos (Linux) y dos PC.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { ev, G, set } from './store.svelte';
import { test } from './run.svelte';
import { areaOf, conf, ENDS, fmt, fwConf, groupsOf, gwOf, HOSTN, hostIp, ifOf, inside, ipS, LIDS, linkUp, net, NN, ofS, p2p, plan, present, reaches, road, routes, SIDS, sizeOf, SN, srvIp, VNAME, works, type Dst, type GId, type SId } from '../../engine/cp';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
export const TERMS: { id: string; name: string }[] = [
  { id: 'a', name: 'DIS-AULAS, el router de Aulas' }, { id: 'b', name: 'DIS-BIBLIO, el de la Biblioteca' }, { id: 'c', name: 'DIS-RECTOR, el del Rectorado' }, { id: 's', name: 'DIS-CPD, el del centro de datos' },
  { id: 'core1', name: 'NUCLEO-1' }, { id: 'core2', name: 'NUCLEO-2' }, { id: 'fw', name: 'el cortafuegos' }, { id: 'ana', name: 'el PC de Ana, alumna en Aulas' }, { id: 'marta', name: 'el PC de Marta, en el Rectorado' },
];
export const terms = () => TERMS.filter((t) => t.id !== 'core2' || G.S.core2);
export const termOf = () => terms().find((t) => t.id === G.S.term) ?? TERMS[0];
const PC: Record<string, { s: SId; g: GId }> = { ana: { s: 'a', g: 'alu' }, marta: { s: 'c', g: 'per' } };
export const isIos = () => termOf().id !== 'fw' && !(termOf().id in PC);
export const iosPrompt = () => { const m = G.S.mode; return HOSTN[termOf().id] + (m === 'exec' ? '#' : m === 'config' ? '(config)#' : m === 'rtr' ? '(config-router)#' : '(config-if)#'); };
export function setTerm(id: string) { G.S.term = id; G.S.mode = 'exec'; ev('term-' + id); }
export function termNet(): SimNet {
  const id = termOf().id, w = PC[id], n = w && net(G.S.site[w.s].rows[w.g]?.net ?? '');
  const ip = n ? ipS(n.a + 20) : '10.34.255.254';
  return new SimNet({ hostname: id === 'fw' ? 'fw1' : w ? 'pc-' + id : HOSTN[id], user: w ? id : 'admin', iface: { name: 'eth0', kind: 'ether', mac: '00:1a:2b:00:00:14', ip, prefix: n?.p ?? 30, up: true, carrier: true, mtu: 1500 }, gw: n ? ipS(n.a + 1) : '10.34.255.253', dns: [], lan: [], internet: false, wan: [], zone: {} });
}
type O = (l: Line[], ok?: boolean) => RunResult;
const toN = (ip: string) => ip.split('.').reduce((a, b) => a * 256 + Number(b), 0);
const isIp = (s = '') => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((x) => +x < 256);
const preOf = (m: string) => { for (let p = 8; p <= 30; p++) if (ipS(2 ** 32 - sizeOf(p)) === m) return p; return 0; };
/** de quién es una dirección */
const owner = (ip: string) => { const a = toN(ip); return plan(G.S).find((r) => r.n && inside({ a, p: 32 }, r.n)); };
const NAMES: Record<string, Dst> = { 'notas.umcc.lab': 'web', notas: 'web', 'datos.umcc.lab': 'dat', 'central.umcc.lab': 'cen' };
function dstOf(x: string): Dst | null {
  if (NAMES[x]) return NAMES[x];
  if (!isIp(x)) return /\.\w+$/.test(x) ? 'net' : null;
  if (!x.startsWith('10.')) return 'net';
  const o = owner(x);
  if (!o) return null;
  if (o.g === 'srv') return x === srvIp(G.S, 'dat') ? 'dat' : x === srvIp(G.S, 'cen') ? 'cen' : 'web';
  return o.g === 'per' || o.g === 'alu' || o.g === 'ges' ? o.g : null;
}
function pc(id: string, cmd: string, a: string[], o: O): RunResult | null {
  const S = G.S, w = PC[id], mine = net(S.site[w.s].rows[w.g]?.net ?? ''), from = `${w.s}:${w.g}`;
  const got = works(S, w.s, w.g), blind = !mine || ['noacc', 'nodhcp', 'noplan'].includes(got.code);
  if (cmd === 'ip') {
    if (/^r/.test(a[0] ?? '')) return o(blind ? [M('(vacía: no tiene dirección)')] : [L('default via ', [ipS(mine!.a + 1), 'val'], ' dev eth0 proto dhcp')]);
    return o([L('2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500'), L('    inet ', blind ? ['169.254.18.77/16', 'err'] : [`${ipS(mine!.a + 20)}/${mine!.p}`, 'val']), ...(blind ? [M('(nadie le ha dado dirección: se la ha inventado)')] : [])]);
  }
  if (['ping', 'traceroute', 'curl'].includes(cmd)) {
    const x = (a.filter((k) => !k.startsWith('-') && !/^\d+$/.test(k)).at(-1) ?? '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!x) return o([E(`${cmd}: falta el destino`)], false);
    const d = dstOf(x);
    if (!d) return o([E(`${x}: no contesta nadie`), M('(prueba con notas.umcc.lab, datos.umcc.lab o 8.8.8.8)')], false);
    const r = test(from, d);
    ev(`pc-${id}-${d}-${r.ok ? 'ok' : 'no'}`);
    if (cmd === 'curl') return o(r.ok ? [L(['HTTP/2 200', 'ok']), L('<h1>Notas</h1>')] : [E(`curl: (28) Failed to connect to ${x}: Connection timed out`), M(`(${r.why})`)], r.ok);
    if (cmd === 'traceroute') {
      const inn = r.st.filter((k) => !k.startsWith('isp'));
      const ips = inn.map((k, i) => (k === w.s && !i ? gwOf(S.site[w.s].rows[w.g]) : (() => { const l = LIDS.find((q) => ENDS[q].includes(k) && ENDS[q].includes(inn[i - 1])); return l ? p2p(l, ENDS[l][0] === k ? 0 : 1) : ''; })()));
      return o([...ips.map((ip, i) => L(`${String(i + 1).padStart(2)}  `, [ip.padEnd(15), 'val'], ` ${NN[inn[i]]}`)), ...(r.ok ? [L(`${String(ips.length + 1).padStart(2)}  `, [d === 'net' ? x : hostIp(S, 's', 'srv', 10), 'ok'])] : [L(`${String(ips.length + 1).padStart(2)}  * * *`), M(`(${r.why})`)])], r.ok);
    }
    return o(r.ok ? [1, 2, 3].map((i) => L(`64 bytes from ${x}: icmp_seq=${i} time=${(0.6 + r.st.length * 0.2).toFixed(1)} ms`)) : [E('3 packets transmitted, 0 received, 100% packet loss'), M(`(${r.why})`)], r.ok);
  }
  return null;
}
const UP = [L(['up', 'ok']), L(['down', 'err'])];
function show(d: string, a: string, o: O): RunResult | null {
  const S = G.S, me = d in SN ? (d as SId) : null, links = LIDS.filter((l) => ENDS[l].includes(d) && present(S, l));
  const far = (l: (typeof LIDS)[number]) => ENDS[l][ENDS[l][0] === d ? 1 : 0];
  if (/^run|^conf/.test(a)) { ev('show-run', 'show-run-' + d); return o(conf(S, d).map((l) => (l === '!' ? M('!') : L(l)))); }
  if (/^ip ro/.test(a)) {
    const r = routes(S, d), n = r.filter((x) => x.c[0] === 'O' && x.net !== '0.0.0.0/0').length;
    ev('show-route', 'show-route-' + d, ...(!me && n > 0 && n <= 4 ? ['routes-few'] : n > 4 ? ['routes-many'] : []));
    return o([M('C - conectada, O - OSPF, IA - de otra área, *E2 - la de salida'), ...r.flatMap((x) => x.via.map((v, i) => L([i ? '      ' : x.c.padEnd(6), 'key'], [(i ? '' : x.net).padEnd(20), 'val'], v.ip ? ` via ${v.ip}, ${v.dev}` : ` directamente, ${v.dev}`))), L([`${n} rutas aprendidas de los edificios`, 'mute'])]);
  }
  if (/^ip o\S* n/.test(a)) {
    ev('show-neigh');
    const talk = (x: string) => !x.startsWith('fw') && (!(x in SN) || S.site[x as SId].ospf);
    const l = !me || S.site[me].ospf ? links.filter((x) => linkUp(S, x) && talk(far(x))) : [];
    return o([M('Vecino             Estado     Interfaz'), ...(l.length ? l.map((x) => L([NN[far(x)].padEnd(19), 'val'], ['FULL', 'ok'], `       ${ifOf(d, x)}`)) : [M(me && !S.site[me].ospf ? '(OSPF no está encendido)' : '(ninguno)')])]);
  }
  if (/^vl/.test(a)) return o(me ? [M('VLAN  Nombre'), ...groupsOf(S, me).filter((g) => S.site[me].rows[g]?.vlan).map((g) => L([String(S.site[me].rows[g]!.vlan).padEnd(6), 'val'], VNAME[g]))] : [M('(en el núcleo no hay VLAN: todos sus puertos son de capa 3)')]);
  if (/^ip int/.test(a)) return o([...(me ? groupsOf(S, me).filter((g) => S.site[me].rows[g]?.vlan && gwOf(S.site[me].rows[g])).map((g) => L([`Vlan${S.site[me].rows[g]!.vlan}`.padEnd(12), 'key'], [gwOf(S.site[me].rows[g]).padEnd(16), 'val'], ...UP[0])) : []), ...links.map((l) => L([ifOf(d, l).padEnd(12), 'key'], [p2p(l, ENDS[l][0] === d ? 0 : 1).padEnd(16), 'val'], ...UP[linkUp(S, l) ? 0 : 1]))]);
  if (/^int/.test(a)) return o(links.map((l) => L([ifOf(d, l).padEnd(12), 'key'], linkUp(S, l) ? ['connected ', 'ok'] : ['notconnect', 'err'], `  ${S.w[l].gb}G  ${NN[far(l)]}`, ...(reaches(S, l) ? [] : [['  sin señal: demasiado lejos', 'err'] as [string, string]]))));
  return null;
}
const IHELP: [string, string][] = [['show running-config', 'todo lo que lleva'], ['show ip route', 'a dónde sabe ir'], ['show ip ospf neighbor', 'con quién habla OSPF'], ['show vlan', 'sus VLAN'], ['show ip interface brief', 'sus direcciones'], ['show interfaces status', 'los enlaces'], ['ping 10.34.14.10', 'llegar a un sitio'], ['conf t', 'configurar'], ['router ospf 1', 'encender OSPF'], ['area 10 range 10.34.0.0 255.255.248.0', 'resumir, dentro de OSPF'], ['passive-interface default', 'OSPF callado hacia los usuarios'], ['interface vlan 110', 'entrar en una VLAN'], ['ip helper-address 10.34.14.5', 'relay de DHCP'], ['end', 'salir']];
function ios(d: string, raw: string, o: O): RunResult {
  const S = G.S, me = d in SN ? (d as SId) : null, t = raw.toLowerCase().replace(/\s+/g, ' ').trim(), m = S.mode;
  if (t === '?' || t === 'help') return o(IHELP.map(([a, c]) => L(['  ' + a.padEnd(40), 'key'], [c, 'mute'])));
  const sh = t.match(/^(?:do )?sh(?:ow?)? (.+)$/);
  if (sh) return show(d, sh[1], o) ?? o([E('% Invalid input detected'), M('(escribe ? para ver las órdenes)')], false);
  if (t === 'end' || t === 'exit') { G.S.mode = t === 'end' || m === 'config' ? 'exec' : m === 'exec' ? 'exec' : 'config'; return o([]); }
  if (/^(wr|write|copy run)/.test(t)) return o([L(['[OK]', 'ok'])]);
  if (t.startsWith('ping ')) {
    const x = t.slice(5), w = isIp(x) ? owner(x) : undefined;
    const p = w && (w.s === me ? [d] : road($state.snapshot(S) as typeof S, d, w.s));
    const ok = !!w && !!p && (w.s === me || (S.site[w.s].ospf && (!me || S.site[me].ospf)));
    return o([L(`Sending 5, 100-byte ICMP Echos to ${x}`), L([ok ? '!!!!!' : '.....', ok ? 'ok' : 'err']), L(`Success rate is ${ok ? 100 : 0} percent`), ...(ok ? [] : [M(w ? '(no sabe llegar, o el otro no sabe volver)' : '(esa dirección no es de ninguna subred del plan)')])], ok);
  }
  if (/^conf/.test(t)) { G.S.mode = 'config'; return o([M('Configurando. Se sale con end.')]); }
  if (m === 'exec') return o([E('% Invalid input detected'), M('(para configurar, antes: conf t)')], false);
  if (/^(no )?router ospf/.test(t)) {
    if (!me) { if (t.startsWith('no')) return o([M('(el núcleo tiene que hablar OSPF)')], false); G.S.mode = 'rtr'; return o([]); }
    const on = !t.startsWith('no');
    if (S.site[me].ospf !== on) set((n) => { n.site[me].ospf = on; }, on ? 't-ospf' : 't-no-ospf', `t-ospf-${me}`);
    G.S.mode = on ? 'rtr' : 'config';
    return o([]);
  }
  const iv = t.match(/^int(?:erface)? vlan ?(\d+)$/);
  if (iv) {
    if (!me || !groupsOf(S, me).some((g) => S.site[me].rows[g]?.vlan === +iv[1])) return o([E(`% La VLAN ${iv[1]} no es de este equipo`), M('(las suyas, con show vlan)')], false);
    G.S.mode = 'if:' + iv[1];
    return o([]);
  }
  if (m === 'rtr') {
    if (/^(no )?passive-interface default/.test(t)) { const v = !t.startsWith('no'); set((n) => { n.pas = v; }, 't-pas'); G.S.mode = 'rtr'; return o([M('(en esta maqueta se aplica a los cuatro edificios)')]); }
    if (/^no passive-interface/.test(t) || /^router-id /.test(t)) return o([M('(ya está puesto)')]);
    if (/^network /.test(t)) return o([M('(esta parte la escribe el Plan: mírala con show run)')]);
    const ar = t.match(/^area (\d+) range (\S+) (\S+)$/);
    if (ar) {
      if (!me) return o([E('Se resume en el router del edificio, no en el núcleo.')], false);
      const b = net(S.site[me].block), want = me === 'a' ? 10 : me === 'b' ? 20 : me === 'c' ? 30 : 40;
      if (!b) return o([E('Este edificio no tiene bloque en el plan.')], false);
      if (+ar[1] !== want) return o([E(`El área ${ofS(me)} es la ${want}.`)], false);
      if (ar[2] !== ipS(b.a) || preOf(ar[3]) !== b.p) return o([E(`Su bloque es ${fmt(b)}: ${ipS(b.a)} ${ipS(2 ** 32 - sizeOf(b.p))}`)], false);
      set((n) => { n.area = true; n.site[me].sum = true; }, 't-sum', 't-sum-' + me);
      return o([]);
    }
  }
  if (m.startsWith('if:') && me) {
    const g = groupsOf(S, me).find((x) => S.site[me].rows[x]?.vlan === +m.slice(3))!;
    const hp = t.match(/^(no )?ip helper-address ?(\S*)$/);
    if (hp) {
      const want = srvIp(S, 'dhcp');
      if (!hp[1] && hp[2] !== want) return o([E(want ? `Ahí no hay ningún servidor de DHCP. Está en la ${want}.` : 'El servidor de DHCP aún no tiene dirección en el plan.')], false);
      const v = !hp[1];
      set((n) => { n.site[me].relay = v; }, 't-relay', 't-relay-' + me);
      return o([M(`(en esta maqueta se aplica a todas las VLAN ${ofS(me)})`)]);
    }
    const ad = t.match(/^ip add(?:ress)? (\S+) (\S+)$/);
    if (ad) {
      const p = preOf(ad[2]);
      if (!isIp(ad[1]) || !p) return o([E('% Bad mask'), M('(por ejemplo: ip address 10.34.0.1 255.255.254.0)')], false);
      const a = Math.floor(toN(ad[1]) / sizeOf(p)) * sizeOf(p);
      if (toN(ad[1]) !== a + 1) return o([E(`En este campus la puerta es siempre la primera: ${ipS(a + 1)}`)], false);
      set((n) => { n.site[me].rows[g] = { vlan: n.site[me].rows[g]!.vlan, net: `${ipS(a)}/${p}` }; }, 't-ip');
      return o([]);
    }
    if (/^(desc|no shut)/.test(t)) return o([]);
  }
  return o([E('% Invalid input detected'), M('(aquí se configura OSPF, el resumen, el relay y las direcciones; lo demás, en Equipos)')], false);
}
export function termPre(line: string): RunResult | null {
  const raw = line.trim().replace(/^sudo\s+/, '');
  if (!raw) return null;
  const [cmd = '', ...args] = raw.split(/\s+/);
  const o: O = (lines, ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
  const id = termOf().id;
  if (isIos()) return ios(id, raw, o);
  if (id === 'fw') {
    if (cmd === 'help') return o([['nft list ruleset', 'los permisos, escritos'], ['ip route', 'por dónde llega a cada edificio']].map(([a, c]) => L(['  ' + a.padEnd(24), 'key'], [c, 'mute'])));
    if (cmd === 'nft') { ev('nft'); return o(fwConf(G.S).map((l) => L([l, /policy drop/.test(l) ? 'ok' : '']))); }
    if (cmd === 'ip') return o([L('default via ', ['203.0.113.1', 'val'], ' dev wan'), ...SIDS.filter((s) => G.S.site[s].block && G.S.site[s].ospf).map((s) => L([G.S.site[s].block, 'val'], ` via ${p2p('f1', 0)} dev lan proto ospf`))]);
    return o([E(`${cmd}: orden no encontrada`), M('(escribe help)')], false);
  }
  if (cmd === 'help') return o([['ip a', 'mi dirección'], ['ping notas.umcc.lab', 'llegar a la web de notas'], ['curl https://notas.umcc.lab', 'abrirla'], ['ping datos.umcc.lab', 'la base de datos'], ['traceroute 8.8.8.8', 'por dónde salgo a Internet']].map(([a, c]) => L(['  ' + a.padEnd(32), 'key'], [c, 'mute'])));
  return pc(id, cmd, args, o) ?? o([E(`${cmd}: orden no encontrada`), M('(escribe help)')], false);
}
export function termRan(r: RunResult) {
  if (r.cmd) ev('cmd-' + r.cmd);
}
export const suggest = (): string[] => {
  const id = termOf().id, S = G.S, m = S.mode;
  if (id === 'fw') return ['nft list ruleset', 'ip route', 'help'];
  if (id in PC) return ['ip a', 'curl https://notas.umcc.lab', 'ping datos.umcc.lab', 'traceroute notas.umcc.lab', 'traceroute 8.8.8.8'];
  if (m === 'exec') return ['show running-config', 'show ip route', 'show ip ospf neighbor', 'show ip interface brief', 'show interfaces status', 'conf t'];
  const b = id in SN ? net(S.site[id as SId].block) : null;
  if (m === 'rtr') return [...(b ? [`area ${areaOf({ ...S, area: true }, id as SId)} range ${ipS(b.a)} ${ipS(2 ** 32 - sizeOf(b.p))}`] : []), 'passive-interface default', 'end'];
  if (m === 'config') return ['router ospf 1', ...(id in SN ? groupsOf(S, id as SId).filter((g) => S.site[id as SId].rows[g]?.vlan).slice(0, 2).map((g) => `interface vlan ${S.site[id as SId].rows[g]!.vlan}`) : []), 'end'];
  return [`ip helper-address ${srvIp(S, 'dhcp') || '10.34.14.5'}`, 'end'];
};
