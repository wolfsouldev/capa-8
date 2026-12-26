// Consola de SW1, el switch de los dos Proxmox (Cisco IOS, solo lo que hace falta aquí).
import { NODES, PORTN, PORTS, VN, link, nicOf, suspended, bondState, type Pve, type PortId, type SwPort } from './pve';
import { list, parseList, type IosOut, type OLine, type Tone } from './swios';
const T1 = (t: string, k?: Tone): OLine => [k ? [t, k] : [t]];
const is = (w: string | undefined, full: string, min = 2) => !!w && w.length >= min && full.startsWith(w);
export const promptOf = (N: Pve) => (N.mode === 'exec' ? 'SW1#' : N.mode === 'config' ? 'SW1(config)#' : N.mode.includes(',') ? 'SW1(config-if-range)#' : 'SW1(config-if)#');
/** la configuración de un puerto, escrita como se teclea */
export function portCmds(p: PortId, s: SwPort): string[] {
  return [`interface ${PORTN[p]}`, ...(s.mode === 'access' ? ['switchport mode access', `switchport access vlan ${s.acc}`] : ['switchport mode trunk', `switchport trunk native vlan ${s.native}`, `switchport trunk allowed vlan ${list(s.allowed)}`]), ...(s.ch ? [`channel-group ${s.ch} mode active`] : []), s.on ? 'no shutdown' : 'shutdown'];
}
const HELP: Record<string, [string, string][]> = {
  exec: [['show interfaces trunk', 'qué VLAN pasan por cada trunk'], ['show interfaces status', 'cables, modo y VLAN de cada puerto'], ['show etherchannel summary', 'los canales LACP'], ['show running-config', 'la configuración'], ['configure terminal', 'entrar a configurar']],
  config: [['interface g1/0/1', 'eno1 de pve1'], ['interface range g1/0/1-2', 'los dos cables de pve1 a la vez'], ['end', 'salir']],
  if: [['switchport mode trunk', 'varias VLAN por el cable'], ['switchport trunk allowed vlan add 40', 'dejar pasar una más'], ['switchport trunk native vlan 99', 'la que va sin etiqueta'], ['channel-group 1 mode active', 'meterlo en un canal LACP'], ['no channel-group', 'sacarlo'], ['shutdown', 'apagar el puerto'], ['end', 'salir']],
};
export function ios(N: Pve, line: string): IosOut {
  const raw = line.trim().replace(/\s+/g, ' ');
  let w = raw.toLowerCase().split(' ');
  const ev: string[] = [];
  const o = (out: OLine[] = [], ok = true): IosOut => ({ out, ev, ok });
  const bad = (t = "% Invalid input detected at '^' marker.") => o([T1(t, 'err')], false);
  if (!raw) return o();
  const kind = N.mode.split(':')[0];
  if (w[0] === '?' || is(w[0], 'help')) return o(HELP[kind].map(([a, b]) => [['  ' + a.padEnd(42), 'key'], [b, 'mute']] as OLine));
  if (is(w[0], 'end', 3)) return (N.mode = 'exec'), o();
  if (is(w[0], 'exit', 2)) return (N.mode = kind === 'if' ? 'config' : 'exec'), o();
  if (kind !== 'exec' && w[0] === 'do') w = w.slice(1);
  else if (kind !== 'exec') {
    const no = w[0] === 'no';
    if (no) w = w.slice(1);
    if (is(w[0], 'interface', 3)) {
      const m = w.slice(is(w[1], 'range') ? 2 : 1).join('').match(/^(?:g|gi|gig|gigabitethernet)1\/0\/([1-4])(?:-([1-4]))?$/);
      if (!m) return bad('% Los Proxmox están en Gi1/0/1 a Gi1/0/4.');
      N.mode = 'if:' + PORTS.slice(+m[1] - 1, +(m[2] ?? m[1])).join(',');
      return o();
    }
    if (w[0] === 'vlan') return o([T1('(las VLAN 10, 30, 40 y 99 ya existen en SW1)', 'mute')]);
    if (kind !== 'if') return bad();
    const ps = N.mode.slice(3).split(',').map((p) => N.sw[p as PortId]);
    const done = (...e: string[]) => { ev.push('cfg', ...e); return o(); };
    if (is(w[0], 'shutdown', 3)) return ps.forEach((p) => (p.on = no)), done('sw-shut');
    if (is(w[0], 'channel-group', 4)) {
      if (no) return ps.forEach((p) => (p.ch = 0)), done('sw-ch');
      if (!(+w[1] > 0 && +w[1] < 49) || !is(w[2], 'mode') || !w[3]) return bad('% Falta algo: channel-group 1 mode active');
      if (!is(w[3], 'active', 3)) return bad('% Aquí solo se usa LACP: mode active.');
      return ps.forEach((p) => (p.ch = +w[1])), done('sw-ch');
    }
    if (!is(w[0], 'switchport', 2)) return bad();
    if (is(w[1], 'mode')) {
      if (!is(w[2], 'trunk') && !is(w[2], 'access')) return bad();
      return ps.forEach((p) => (p.mode = is(w[2], 'trunk') ? 'trunk' : 'access')), done('sw-mode');
    }
    if (is(w[1], 'access') && w[2] === 'vlan') return +w[3] > 0 && +w[3] < 4095 ? (ps.forEach((p) => (p.acc = +w[3])), done('sw-acc')) : bad('% Bad VLAN id');
    if (is(w[1], 'trunk') && is(w[2], 'native') && w[3] === 'vlan') {
      const v = no ? 1 : +w[4];
      return v > 0 && v < 4095 ? (ps.forEach((p) => (p.native = v)), done('sw-native')) : bad('% Bad VLAN id');
    }
    if (is(w[1], 'trunk') && is(w[2], 'allowed') && w[3] === 'vlan') {
      const op = ['add', 'remove', 'all'].includes(w[4]) ? w[4] : '';
      const l = no || op === 'all' ? [1, 10, 30, 40, 99] : parseList(w[op ? 5 : 4] ?? '');
      if (!l) return bad('% Bad VLAN list');
      for (const p of ps) p.allowed = op === 'add' ? [...new Set([...p.allowed, ...l])].sort((a, b) => a - b) : op === 'remove' ? p.allowed.filter((x) => !l.includes(x)) : l;
      ev.push('cfg', 'sw-allowed');
      return o(!op && !no && l.length < 2 ? [T1('(sin «add», la lista nueva sustituye a la vieja)', 'mute')] : []);
    }
    return bad();
  }
  if (is(w[0], 'configure', 4)) return (N.mode = 'config'), o([T1('Enter configuration commands, one per line.  End with CNTL/Z.', 'mute')]);
  if (is(w[0], 'write', 2) || is(w[0], 'copy', 3)) return o([T1('Building configuration... [OK]', 'ok')]);
  if (!is(w[0], 'show', 2)) return bad();
  const st = (p: PortId) => (!link(N, ...nicOf(p)) ? (N.sw[p].on ? 'notconnect' : 'disabled') : suspended(N, p) ? 'suspended' : 'connected');
  if (is(w[1], 'interfaces', 3) && is(w[2], 'trunk', 2)) {
    ev.push('show-trunk');
    const t = PORTS.filter((p) => N.sw[p].mode === 'trunk' && st(p) === 'connected');
    if (!t.length) return o([T1('(ningún puerto en trunk)', 'mute')]);
    return o([T1('Port        Mode    Encapsulation  Status     Native vlan', 'mute'), ...t.map((p) => T1(`${PORTN[p].padEnd(11)} on      802.1q         trunking   ${N.sw[p].native}`)), T1(''), T1('Port        Vlans allowed on trunk', 'mute'), ...t.map((p) => [[`${PORTN[p].padEnd(11)} `], [list(N.sw[p].allowed), 'val']] as OLine)]);
  }
  if (is(w[1], 'interfaces', 3)) return ev.push('show-status'), o([T1('Port      Name        Status       Vlan', 'mute'), ...PORTS.map((p) => [[`${PORTN[p].padEnd(9)} ${nicOf(p).join(' ').padEnd(11)} `], [st(p).padEnd(12), st(p) === 'connected' ? 'ok' : 'err'], [N.sw[p].mode === 'trunk' ? ' trunk' : ` ${N.sw[p].acc}`]] as OLine)]);
  if (is(w[1], 'etherchannel', 3)) {
    ev.push('show-ch');
    const g = [...new Set(PORTS.map((p) => N.sw[p].ch).filter(Boolean))];
    if (!g.length) return o([T1('(no hay canales)', 'mute')]);
    return o([T1('Flags:  P - bundled   s - suspended   D - down', 'mute'), T1('Group  Port-channel  Protocol    Ports', 'mute'), ...g.map((c) => {
      const ps = PORTS.filter((p) => N.sw[p].ch === c);
      const f = (p: PortId) => (st(p) === 'connected' ? 'P' : st(p) === 'suspended' ? 's' : 'D');
      const up = ps.some((p) => f(p) === 'P');
      return [[`${String(c).padEnd(6)} `], [`Po${c}(${up ? 'SU' : 'SD'})`.padEnd(13), up ? 'ok' : 'err'], [' LACP       '], ...ps.map((p) => [` ${PORTN[p]}(${f(p)})`, f(p) === 'P' ? 'ok' : 'err'])] as OLine;
    })]);
  }
  if (w[1] === 'vlan') return o([T1('VLAN Name             Status', 'mute'), ...[1, 10, 30, 40, 99].map((v) => T1(`${String(v).padEnd(4)} ${VN[v].replace('ó', 'o').padEnd(16)} active`))]);
  if (is(w[1], 'running-config', 3)) return ev.push('show-run'), o(PORTS.flatMap((p) => { const [a, ...b] = portCmds(p, N.sw[p]); return [T1(a, 'key'), T1(` description ${nicOf(p).join(' ')}`), ...b.map((x) => T1(' ' + x)), T1('!', 'mute')]; }));
  return bad();
}
export { NODES, bondState };
