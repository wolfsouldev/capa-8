// Consola de SW1, el switch del aula (Cisco IOS, solo lo que hace falta aquí).
import { ALLP, at, colon, globalCmds, HN, link, lst, MAC, macTable, okMac, PIDS, PN, portCmds, secure, setPort, settle, VN, vlanOf, type Patch, type PId, type Sec, type Viol } from './sec';
import { parseList, type IosOut, type OLine, type Tone } from './swios';
const T1 = (t: string, c?: Tone): OLine => [c ? [t, c] : [t]];
const is = (w: string | undefined, full: string, min = 2) => !!w && w.length >= min && full.startsWith(w);
export const promptOf = (S: Sec) => `SW1${S.mode === 'exec' ? '' : S.mode === 'config' ? '(config)' : S.mode === 'arp' ? '(config-arp-nacl)' : S.mode.startsWith('vlan') ? '(config-vlan)' : S.mode.includes(',') ? '(config-if-range)' : '(config-if)'}#`;
const HELP: Record<string, [string, string][]> = {
  exec: [['show interfaces status', 'cada puerto: VLAN y si está en err-disabled'], ['show port-security', 'port security, puerto por puerto'], ['show port-security interface g1/0/4', 'un puerto al detalle'], ['show port-security address', 'las MAC que tiene por buenas'], ['clear port-security sticky interface g1/0/1', 'olvidar las aprendidas'], ['show mac address-table [count]', 'quién está en cada puerto'], ['show ip dhcp snooping [binding]', 'quién es de confianza, y la tabla'], ['show ip arp inspection', 'dónde se miran los ARP'], ['show ip verify source', 'IP source guard'], ['show interfaces g1/0/4 switchport', 'el modo de un puerto'], ['show interfaces trunk', 'la nativa y las permitidas'], ['show authentication sessions', '802.1X y MAB'], ['show logging', 'qué ha pasado'], ['show running-config', 'la configuración'], ['configure terminal', 'entrar a configurar']],
  config: [['interface g1/0/4', 'un puerto. El trunk es g1/0/24'], ['interface range g1/0/1-6', 'varios a la vez'], ['ip dhcp snooping', 'encenderlo'], ['ip dhcp snooping vlan 10,20', 'en qué VLAN'], ['ip arp inspection vlan 10', 'mirar los ARP'], ['arp access-list FIJAS', 'las direcciones puestas a mano'], ['ip arp inspection filter FIJAS vlan 10', 'usar esa lista'], [`ip source binding ${MAC.imp} vlan 10 10.34.10.9 interface g1/0/3`, 'para IP source guard'], ['vlan dot1q tag native', 'etiquetar también la nativa'], ['no cdp run', 'callarse en todos los puertos'], ['end', 'salir']],
  if: [['switchport mode access', 'nunca será un trunk'], ['switchport nonegotiate', 'ni lo intentará'], ['switchport access vlan 999', 'su VLAN'], ['switchport port-security', 'encenderlo'], ['switchport port-security maximum 2', 'cuántas MAC'], ['switchport port-security violation restrict', 'shutdown, restrict o protect'], ['switchport port-security mac-address sticky', 'aprender la MAC y guardarla'], ['ip dhcp snooping trust', 'aquí hay un servidor. Solo en el trunk'], ['ip dhcp snooping limit rate 15', 'mensajes por segundo'], ['ip arp inspection trust', 'no mirar sus ARP. Solo en el trunk'], ['ip verify source', 'IP source guard'], ['spanning-tree bpduguard enable', 'apagarlo si llega una BPDU'], ['authentication port-control auto', '802.1X'], ['mab', 'dejar entrar por la MAC a lo que no sabe'], ['no cdp enable', 'no contar nada'], ['shutdown | no shutdown', 'apagar y encender'], ['switchport trunk native vlan 998', 'en el trunk'], ['end', 'salir']],
  arp: [[`permit ip host 10.34.10.9 mac host ${MAC.imp}`, 'la impresora'], ['end', 'salir']],
  vlan: [['name Aparcamiento', 'ponerle nombre'], ['end', 'salir']],
};
/** «g1/0/1-3» o «g1/0/1, g1/0/4» */
export function parseIf(t: string): PId[] | null {
  const r: PId[] = [];
  for (const p of t.replace(/\s+/g, '').split(',')) {
    const m = /^(?:g|gi|gig|gigabitethernet)?(?:1\/0\/)?(\d+)(?:-(\d+))?$/.exec(p);
    if (!m) return null;
    for (let i = +m[1]; i <= +(m[2] ?? m[1]); i++) {
      const id = ALLP.find((x) => PN[x] === `Gi1/0/${i}`);
      if (!id) return null;
      r.push(id);
    }
  }
  return r.length ? r : null;
}
export function ios(S: Sec, line: string): IosOut {
  const raw = line.trim().replace(/\s+/g, ' ');
  let w = raw.toLowerCase().split(' ');
  const ev: string[] = [];
  const o = (out: OLine[] = [], ok = true): IosOut => ({ out, ev, ok });
  const bad = (t = "% Invalid input detected at '^' marker.") => o([T1(t, 'err')], false);
  const done = (...e: string[]) => { settle(S); ev.push('cfg', ...e); return o(); };
  if (!raw || raw === '!') return o();
  const kind = S.mode.split(':')[0];
  if (w[0] === '?' || is(w[0], 'help')) return o(HELP[kind].map(([a, c]) => [['  ' + a.padEnd(46) + ' ', 'key'], [c, 'mute']] as OLine));
  if (is(w[0], 'end', 3)) return (S.mode = 'exec'), o();
  if (is(w[0], 'exit', 2)) return (S.mode = kind === 'exec' || kind === 'config' ? 'exec' : 'config'), o();
  if (kind !== 'exec' && w[0] === 'do') w = w.slice(1);
  else if (kind !== 'exec') {
    const no = w[0] === 'no';
    if (no) w = w.slice(1);
    const vl = (t = '') => (t ? parseList(t) : null);
    if (is(w[0], 'interface', 3)) {
      const l = parseIf(w.slice(is(w[1], 'range') ? 2 : 1).join(''));
      if (!l) return bad('% Este switch tiene de Gi1/0/1 a Gi1/0/6, y el trunk Gi1/0/24.');
      if (l.length > 1 && !is(w[1], 'range')) return bad('% Para varios: interface range g1/0/1-6');
      S.mode = 'if:' + l.join(',');
      return o();
    }
    if (w[0] === 'vlan' && w[1] === 'dot1q') { S.tagn = !no; return done('tagn'); }
    if (w[0] === 'vlan') {
      const v = +w[1];
      if (!(v > 1 && v < 4095)) return bad('% Bad VLAN list');
      S.vlans = no ? S.vlans.filter((x) => x !== v) : [...new Set([...S.vlans, v])].sort((a, z) => a - z);
      if (!no) S.mode = 'vlan:' + v;
      return done('vlan');
    }
    if (kind === 'vlan' && is(w[0], 'name')) return o();
    if (w[0] === 'ip' && w[1] === 'dhcp' && is(w[2], 'snooping', 4) && !['trust', 'limit'].includes(w[3])) {
      if (!w[3]) { S.snoop.on = !no; return done('snoop'); }
      if (w[3] === 'vlan') { const l = vl(w.slice(4).join('')); if (!l) return bad('% Bad VLAN list'); S.snoop.vlans = no ? S.snoop.vlans.filter((x) => !l.includes(x)) : [...new Set([...S.snoop.vlans, ...l])]; return done('snoop'); }
      if (is(w[3], 'information', 3) || w[3] === 'verify') return o();
      return bad();
    }
    if (w[0] === 'ip' && w[1] === 'arp' && is(w[2], 'inspection', 3) && !['trust', 'limit'].includes(w[3])) {
      if (w[3] === 'vlan') { const l = vl(w.slice(4).join('')); if (!l) return bad('% Bad VLAN list'); S.dai = no ? S.dai.filter((x) => !l.includes(x)) : [...new Set([...S.dai, ...l])]; return done('dai'); }
      if (w[3] === 'filter') { if (!w[4] || w[5] !== 'vlan') return bad('% Falta algo: ip arp inspection filter FIJAS vlan 10'); S.filter = !no; return done('filter'); }
      if (w[3] === 'validate') return o();
      return bad();
    }
    if (w[0] === 'arp' && is(w[1], 'access-list', 3)) { if (!w[2]) return bad('% Incomplete command.'); if (no) { S.acl = []; return done('acl'); } S.mode = 'arp'; return o(); }
    if (kind === 'arp' && is(w[0], 'permit', 3)) {
      const m = /^permit ip host (\d+\.\d+\.\d+\.\d+) mac host (\S+)$/.exec(w.join(' '));
      if (!m || !okMac(m[2])) return bad(`% Se escribe: permit ip host 10.34.10.9 mac host ${MAC.imp}`);
      S.acl = [...S.acl.filter((x) => x.ip !== m[1]), ...(no ? [] : [{ ip: m[1], mac: m[2] }])];
      return done('acl');
    }
    if (w[0] === 'ip' && w[1] === 'source' && w[2] === 'binding') {
      const m = /binding (\S+) vlan (\d+) (\d+\.\d+\.\d+\.\d+) interface (.+)$/.exec(w.join(' '));
      const p = m && parseIf(m[4]);
      if (!m || !okMac(m[1]) || p?.length !== 1) return bad(`% Se escribe: ip source binding ${MAC.imp} vlan 10 10.34.10.9 interface g1/0/3`);
      S.src = [...S.src.filter((x) => x.ip !== m[3]), ...(no ? [] : [{ mac: m[1], vlan: +m[2], ip: m[3], port: p[0] }])];
      return done('src');
    }
    if (w[0] === 'cdp' && w[1] === 'run') { S.cdp = !no; return done('cdp'); }
    if (is(w[0], 'spanning-tree', 4) && w[w.length - 1] === 'default') { for (const p of PIDS) { S.ports[p].fast = !no; if (w[2] === 'bpduguard') S.ports[p].bg = !no; } return done('bpdu'); }
    if (is(w[0], 'errdisable', 4)) return o([T1('(vale. En el laboratorio no pasa el tiempo: levanta el puerto a mano)', 'mute')]);
    if (w[0] === 'aaa' || w[0] === 'radius' || (w[0] === 'dot1x' && w[1] === 'system-auth-control')) return o([T1('(aquí el servidor RADIUS ya está puesto)', 'mute')]);
    if (kind !== 'if') return bad();
    const ids = S.mode.slice(3).split(',') as PId[];
    const set = (q: Patch, ...e: string[]) => { const r = setPort(S, ids, q); return r ? bad(r) : (ev.push('cfg', ...e), o()); };
    const up = ids.includes('up');
    if (is(w[0], 'description', 4)) return o();
    if (is(w[0], 'shutdown', 4)) return set({ on: no }, no ? 'noshut' : 'shut');
    if (w[0] === 'cdp' && w[1] === 'enable') return set({ cdp: !no }, 'cdp');
    if (w[0] === 'mab') return set({ mab: !no }, 'mab');
    if (is(w[0], 'authentication', 4) && w[1] === 'port-control') return up ? bad('% En el trunk no.') : set({ dx: !no && w[2] === 'auto' }, 'dx');
    if (is(w[0], 'authentication', 4) || w[0] === 'dot1x') return o();
    if (is(w[0], 'spanning-tree', 4)) {
      if (w[1] === 'portfast') return set({ fast: !no }, 'fast');
      if (w[1] === 'bpduguard') return set({ bg: !no && w[2] !== 'disable' }, 'bpdu');
      return bad();
    }
    if (w[0] === 'ip' && w[1] === 'verify' && w[2] === 'source') return set({ sg: !no }, 'sg');
    if (w[0] === 'ip' && w[1] === 'dhcp' && w[3] === 'trust') return set({ td: !no }, 'trust');
    if (w[0] === 'ip' && w[1] === 'dhcp' && w[3] === 'limit') { const n = no ? 0 : +w[5]; return no || (n > 0 && n <= 2048) ? set({ rate: n }, 'rate') : bad('% Se escribe: ip dhcp snooping limit rate 15'); }
    if (w[0] === 'ip' && w[1] === 'arp' && w[3] === 'trust') return set({ ta: !no }, 'atrust');
    if (w[0] === 'ip' && w[1] === 'arp' && w[3] === 'limit') return o();
    if (!is(w[0], 'switchport', 2)) return bad();
    if (is(w[1], 'nonegotiate', 3)) return set({ neg: no }, 'neg');
    if (is(w[1], 'mode')) {
      const m = no ? 'auto' : is(w[2], 'access') ? 'access' : is(w[2], 'trunk') ? 'trunk' : is(w[2], 'dynamic') ? 'auto' : null;
      if (!m) return bad();
      return up && m !== 'trunk' ? bad('% Es el cable a SW2: tiene que seguir siendo un trunk.') : set({ mode: m }, 'mode');
    }
    if ((is(w[1], 'access') || w[1] === 'voice') && (no || w[2] === 'vlan')) {
      const v = no ? (w[1] === 'voice' ? 0 : 1) : +w[3];
      if (!no && !(v > 0 && v < 4095)) return bad('% Bad VLAN id');
      const nw = v && !S.vlans.includes(v);
      if (nw) S.vlans = [...S.vlans, v].sort((a, z) => a - z);
      const r = set(w[1] === 'voice' ? { voice: v } : { vlan: v }, 'acc');
      return nw ? { ...r, out: [T1(`% Access VLAN does not exist. Creating vlan ${v}`, 'mute')] } : r;
    }
    if (is(w[1], 'trunk')) {
      if (!up) return bad('% La nativa y las permitidas se ponen en el trunk: interface g1/0/24');
      if (is(w[2], 'native')) { const v = no ? 1 : +w[4]; if (!(v > 0 && v < 4095)) return bad('% Bad VLAN id'); S.native = v; done('native'); return o([T1('(tu compañera pone la misma en SW2: tiene que coincidir en las dos puntas)', 'mute')]); }
      if (is(w[2], 'allowed')) {
        const op = ['add', 'remove', 'all'].includes(w[4]) ? w[4] : '';
        const l = no || op === 'all' ? [1, 10, 20, 30, 99] : parseList(w[op ? 5 : 4] ?? '');
        if (!l) return bad('% Bad VLAN list');
        S.allowed = op === 'add' ? [...new Set([...S.allowed, ...l])].sort((a, z) => a - z) : op === 'remove' ? S.allowed.filter((x) => !l.includes(x)) : l;
        return done('allowed');
      }
      return bad();
    }
    if (is(w[1], 'port-security', 4)) {
      if (up) return bad('% Command rejected: por un trunk pasan las MAC de todos.');
      if (!w[2]) return set({ ps: { on: !no } }, 'ps');
      if (is(w[2], 'maximum', 3)) { const n = no ? 1 : +w[3]; return n > 0 && n < 4097 ? set({ ps: { max: n } }, 'psmax') : bad(); }
      if (is(w[2], 'violation', 3)) { const v = no ? 'shutdown' : ['shutdown', 'restrict', 'protect'].find((x) => is(w[3], x, 3)); return v ? set({ ps: { viol: v as Viol } }, 'psviol') : bad(); }
      if (is(w[2], 'mac-address', 3) && w[3] === 'sticky') {
        if (!w[4]) return set({ ps: { sticky: !no } }, 'sticky');
        if (!okMac(w[4])) return bad('% Invalid mac-address');
        for (const p of ids) { const q = S.ports[p].ps; q.macs = no ? q.macs.filter((x) => x !== w[4]) : [...new Set([...q.macs, w[4]])]; }
        return done('sticky');
      }
      return bad();
    }
    return bad();
  }
  if (is(w[0], 'configure', 4)) return (S.mode = 'config'), o([T1('Enter configuration commands, one per line.  End with CNTL/Z.', 'mute')]);
  if (is(w[0], 'write', 2) || is(w[0], 'copy', 3)) return o([T1('Building configuration... [OK]', 'ok')]);
  if (is(w[0], 'clear', 3)) {
    if (is(w[1], 'port-security', 4)) {
      const l = w.includes('interface') ? parseIf(w.slice(w.indexOf('interface') + 1).join('')) : PIDS;
      if (!l) return bad();
      for (const p of l) S.ports[p].ps.macs = [];
      return done('clear-sticky');
    }
    if (is(w[1], 'logging', 3)) return (S.logs = []), o();
    if (is(w[1], 'mac', 3)) return o();
    return bad();
  }
  if (!is(w[0], 'show', 2)) return bad();
  const head = (t: string) => T1(t, 'mute');
  if (is(w[1], 'interfaces', 3) && is(w[2], 'trunk', 2)) return ev.push('show-trunk'), o([head('Port        Mode    Encapsulation  Status     Native vlan'), T1(`${PN.up.padEnd(11)} on      802.1q         trunking   ${S.native}`), ...(S.act.includes('dtp') ? PIDS.filter((p) => at(S, p).some((h) => h.id === 'x')).map((p) => T1(`${PN[p].padEnd(11)} auto    802.1q         trunking   1      <- un puerto de usuario`, 'err')) : []), T1(''), head('Port        Vlans allowed on trunk'), T1(`${PN.up.padEnd(11)} ${lst(S.allowed)}`)]);
  if (is(w[1], 'interfaces', 3) && is(w[2], 'status', 2)) {
    ev.push('show-status');
    const er = is(w[3], 'err-disabled', 3);
    if (er) { const l = PIDS.filter((p) => S.ports[p].err); return o([head('Port         Status        Reason'), ...(l.length ? l.map((p) => T1(`${PN[p].padEnd(12)} err-disabled  ${S.ports[p].err}`, 'err')) : [head('(ninguno)')])]); }
    return o([head('Port       Status        Vlan   Quién'), ...ALLP.map((p) => { const P = S.ports[p]; const l = at(S, p); const s = !P.on ? 'disabled' : P.err ? 'err-disabled' : l.length || p === 'up' ? 'connected' : 'notconnect'; return [[PN[p].padEnd(11), 'key'], [s.padEnd(14), s === 'connected' ? 'ok' : s === 'err-disabled' ? 'err' : 'mute'], [(P.mode === 'trunk' ? 'trunk' : String(P.vlan)).padEnd(7)], [p === 'up' ? 'SW2' : l.map((h) => HN[h.id]).join(', '), 'mute']] as OLine; })]);
  }
  if (is(w[1], 'interfaces', 3)) {
    const sw = w.findIndex((x) => is(x, 'switchport', 4));
    const l = sw > 2 ? parseIf(w.slice(2, sw).join('')) : null;
    if (!l) return bad('% Se escribe: show interfaces g1/0/4 switchport');
    ev.push('show-swp');
    const P = S.ports[l[0]];
    const tr = P.mode === 'trunk' || (S.act.includes('dtp') && at(S, l[0]).some((h) => h.id === 'x'));
    return o([T1(`Name: ${PN[l[0]]}`), T1(`Administrative Mode: ${P.mode === 'auto' ? 'dynamic auto' : P.mode === 'access' ? 'static access' : 'trunk'}`, P.mode === 'auto' ? 'val' : 'ok'), T1(`Operational Mode: ${tr ? 'trunk' : 'static access'}`, tr && l[0] !== 'up' ? 'err' : undefined), T1(`Negotiation of Trunking: ${P.neg && P.mode !== 'access' ? 'On' : 'Off'}`), T1(`Access Mode VLAN: ${P.vlan} (${VN[P.vlan] ?? 'VLAN' + P.vlan})`)]);
  }
  if (is(w[1], 'port-security', 4)) {
    ev.push('show-ps');
    if (is(w[2], 'interface', 3)) {
      const l = parseIf(w.slice(3).join(''));
      if (!l) return bad();
      const P = S.ports[l[0]];
      const c = secure(S, l[0]).ok;
      return o([T1(`Port Security              : ${P.ps.on ? 'Enabled' : 'Disabled'}`), T1(`Port Status                : ${!P.ps.on || !P.on ? 'Secure-down' : P.err === 'psecure-violation' ? 'Secure-shutdown' : 'Secure-up'}`, P.err ? 'err' : undefined), T1(`Violation Mode             : ${P.ps.viol[0].toUpperCase() + P.ps.viol.slice(1)}`), T1(`Maximum MAC Addresses      : ${P.ps.max}`), T1(`Total MAC Addresses        : ${P.ps.on ? c.length : 0}`), T1(`Sticky MAC Addresses       : ${P.ps.macs.length}`), T1(`Security Violation Count   : ${P.ps.cnt}`, P.ps.cnt ? 'err' : undefined)]);
    }
    const on = PIDS.filter((p) => S.ports[p].ps.on);
    if (is(w[2], 'address', 3)) return o([head('Vlan    Mac Address       Type              Ports'), ...on.flatMap((p) => secure(S, p).ok.map((m) => T1(`${String(S.ports[p].vlan).padEnd(7)} ${m}    ${(S.ports[p].ps.macs.includes(m) ? 'SecureSticky' : 'SecureDynamic').padEnd(17)} ${PN[p]}`)))]);
    return o([head('Secure Port   MaxSecureAddr  CurrentAddr  SecurityViolation  Security Action'), ...(on.length ? on.map((p) => T1(`${PN[p].padEnd(13)} ${String(S.ports[p].ps.max).padEnd(14)} ${String(secure(S, p).ok.length).padEnd(12)} ${String(S.ports[p].ps.cnt).padEnd(18)} ${S.ports[p].ps.viol}`)) : [head('(ningún puerto)')])]);
  }
  if (is(w[1], 'mac', 3)) {
    ev.push('show-mac');
    const fl = S.act.includes('flood');
    if (w.includes('count')) return o([T1(`Dynamic Address Count  : ${fl ? 32768 : macTable(S).length}`, fl ? 'err' : undefined), T1(`Total Mac Address Space Available: ${fl ? 0 : 32768 - macTable(S).length}`, fl ? 'err' : undefined)]);
    if (fl) { const p = PN[S.hosts.find((h) => h.id === 'x')!.at as PId]; return o([head('Vlan    Mac Address       Type        Ports'), ...['02aa.17c3.9e01', '02aa.5b20.11f4', '02aa.9d47.c038', '02aa.e60b.72aa', '02aa.03f9.d815'].map((m) => T1(`10      ${m}    DYNAMIC     ${p}`)), T1(`... y 32763 más, todas en ${p}`, 'err')]); }
    return o([head('Vlan    Mac Address       Type        Ports'), ...macTable(S).map((r) => [[`${String(r.vlan).padEnd(7)} ${r.mac}    ${r.type.padEnd(11)} ${PN[r.port].padEnd(10)}`], [r.who, 'mute']] as OLine)]);
  }
  if (w[1] === 'ip' && w[2] === 'dhcp' && is(w[3], 'snooping', 4)) {
    if (is(w[4], 'binding', 3)) return ev.push('show-bind'), o([head('MacAddress          IpAddress        Type           VLAN  Interface'), ...S.bind.map((x) => T1(`${colon(x.mac).toUpperCase().padEnd(19)} ${x.ip.padEnd(16)} dhcp-snooping  ${String(x.vlan).padEnd(5)} ${PN[x.port]}`)), T1(`Total number of bindings: ${S.bind.length}`, S.bind.length ? 'ok' : 'mute')]);
    ev.push('show-snoop');
    const l = ALLP.filter((p) => S.ports[p].td || S.ports[p].rate);
    return o([T1(`Switch DHCP snooping is ${S.snoop.on ? 'enabled' : 'disabled'}`, S.snoop.on ? 'ok' : 'err'), T1(`DHCP snooping is configured on following VLANs: ${lst(S.snoop.vlans)}`), T1(''), head('Interface     Trusted    Rate limit (pps)'), ...(l.length ? l.map((p) => T1(`${PN[p].padEnd(13)} ${(S.ports[p].td ? 'yes' : 'no').padEnd(10)} ${S.ports[p].rate || 'unlimited'}`)) : [head('(ningún puerto de confianza)')])]);
  }
  if (w[1] === 'ip' && w[2] === 'arp') return ev.push('show-dai'), o([head('Vlan   Configuration    ACL Match'), ...(S.dai.length ? S.dai.map((v) => T1(`${String(v).padEnd(6)} Enabled          ${S.filter && v === 10 ? 'FIJAS' : ''}`)) : [head('(ninguna VLAN)')]), T1(''), head('Interface     Trust State'), ...ALLP.map((p) => T1(`${PN[p].padEnd(13)} ${S.ports[p].ta ? 'Trusted' : 'Untrusted'}`))]);
  if (w[1] === 'ip' && (w[2] === 'verify' || w[2] === 'source')) return ev.push('show-sg'), o([head('Interface  Filter-type  Filter-mode  IP-address       Vlan'), ...PIDS.filter((p) => S.ports[p].sg).flatMap((p) => { const l = [...S.bind, ...S.src].filter((x) => x.port === p); return l.length ? l.map((x) => T1(`${PN[p].padEnd(10)} ip           active       ${x.ip.padEnd(16)} ${x.vlan}`)) : [T1(`${PN[p].padEnd(10)} ip           active       deny-all         ${S.ports[p].vlan}`, 'err')]; })]);
  if (is(w[1], 'authentication', 4) || w[1] === 'dot1x') return ev.push('show-dx'), o([head('Interface  Method  Status        Quién'), ...PIDS.filter((p) => S.ports[p].dx).flatMap((p) => at(S, p).map((h) => { const c = link(S, h).code !== 'dot1x'; return [[`${PN[p].padEnd(10)} ${(h.user ? 'dot1x' : 'mab').padEnd(7)} `], [(c ? 'Auth' : 'Unauth').padEnd(13), c ? 'ok' : 'err'], [HN[h.id], 'mute']] as OLine; }))]);
  if (w[1] === 'vlan') return ev.push('show-vlan'), o([head('VLAN Name             Ports'), ...S.vlans.map((v) => T1(`${String(v).padEnd(4)} ${(VN[v] ?? 'VLAN' + String(v).padStart(4, '0')).padEnd(16)} ${PIDS.filter((p) => S.ports[p].mode !== 'trunk' && S.ports[p].vlan === v).map((p) => PN[p]).join(', ')}`))]);
  if (is(w[1], 'logging', 3)) return ev.push('show-log'), o(S.logs.length ? S.logs.map((x) => T1(x, /ERR_DISABLE|VIOLATION|BLOCK/.test(x) ? 'err' : 'val')) : [head('(nada todavía)')]);
  if (is(w[1], 'running-config', 3)) return ev.push('show-run'), o([...globalCmds(S).map((x) => T1(x)), ...ALLP.flatMap((p) => [T1(`interface ${PN[p]}`, 'key'), ...portCmds(S, p).map((x) => T1(' ' + x))])]);
  if (is(w[1], 'cdp', 3)) return o([head('Device ID   Local Intrfce   Platform    Port ID'), T1(`SW2         ${PN.up}        C9300       Gi1/0/24`)]);
  return bad();
}
/** en qué VLAN está cada equipo, para los terminales */
export const hostVlan = (S: Sec, id: string) => { const h = S.hosts.find((x) => x.id === id); return h ? vlanOf(S, h) : 0; };
