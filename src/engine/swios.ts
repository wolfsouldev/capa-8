// Consola de SW1, el switch PoE donde se conectan los AP (Cisco IOS, solo lo que hace falta aquí).
import { APNAME, APS, CLI, VLANS, link, type ApId, type Wlan } from './wlan';
export type Tone = 'key' | 'val' | 'ok' | 'err' | 'mute';
export type OLine = [string, Tone?][];
export interface IosOut { out: OLine[]; ev: string[]; ok: boolean }
const T1 = (t: string, k?: Tone): OLine => [k ? [t, k] : [t]];
export const PORT: Record<ApId, string> = { ap1: 'Gi1/0/1', ap2: 'Gi1/0/2', ap3: 'Gi1/0/3' };
export const promptOf = (N: Wlan) => ({ exec: 'SW1#', config: 'SW1(config)#' })[N.mode] ?? (N.mode.startsWith('vlan') ? 'SW1(config-vlan)#' : 'SW1(config-if)#');
export const list = (v: number[]) => [...new Set(v)].sort((a, b) => a - b).join(',') || 'none';
/** «10,20-22» → números, o null si no se entiende */
export function parseList(t: string): number[] | null {
  if (t === 'none') return [];
  const r: number[] = [];
  for (const p of t.split(',')) {
    const m = p.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const a = +m[1], b = +(m[2] ?? m[1]);
    if (a < 1 || b > 4094 || b < a || b - a > 200) return null;
    for (let i = a; i <= b; i++) r.push(i);
  }
  return r;
}
const is = (w: string | undefined, full: string, min = 2) => !!w && w.length >= min && full.startsWith(w);
export const trunkCmd = (id: ApId, v: number[]) => [`interface ${PORT[id]}`, `switchport trunk allowed vlan ${list(v)}`];
export const nativeCmd = (id: ApId, v: number) => [`interface ${PORT[id]}`, `switchport trunk native vlan ${v}`];
const HELP: Record<string, [string, string][]> = {
  exec: [['show interfaces trunk', 'qué VLAN pasan por el puerto de cada AP'], ['show vlan brief', 'las VLAN que existen'], ['show power inline', 'la corriente que toman los AP'], ['show mac address-table', 'por qué puerto y VLAN entra cada aparato'], ['show running-config', 'la configuración'], ['configure terminal', 'entrar a configurar']],
  config: [['interface g1/0/2', 'el puerto de AP2'], ['vlan 40', 'crear una VLAN'], ['no vlan 40', 'borrarla'], ['end', 'salir']],
  if: [['switchport trunk allowed vlan add 40', 'dejar pasar una más'], ['switchport trunk allowed vlan 10,20,40,90', 'poner la lista entera'], ['switchport trunk native vlan 90', 'la que va sin etiqueta: la de los propios AP'], ['end', 'salir']],
  vlan: [['name Visitas', 'ponerle nombre'], ['end', 'salir']],
};
export function ios(N: Wlan, line: string): IosOut {
  const raw = line.trim().replace(/\s+/g, ' ');
  let w = raw.toLowerCase().split(' ');
  const ev: string[] = [];
  const o = (out: OLine[] = [], ok = true): IosOut => ({ out, ev, ok });
  const bad = (t = "% Invalid input detected at '^' marker.") => o([T1(t, 'err')], false);
  if (!raw) return o();
  const kind = N.mode.split(':')[0];
  if (w[0] === '?' || is(w[0], 'help')) return o(HELP[kind].map(([a, b]) => [['  ' + a.padEnd(44), 'key'], [b, 'mute']] as OLine));
  if (is(w[0], 'end', 3)) return (N.mode = 'exec'), o();
  if (is(w[0], 'exit', 2)) return (N.mode = kind === 'exec' || kind === 'config' ? 'exec' : 'config'), o();
  if (kind !== 'exec' && w[0] === 'do') w = w.slice(1);
  else if (kind !== 'exec') {
    const no = w[0] === 'no';
    if (no) w = w.slice(1);
    if (is(w[0], 'interface', 3)) {
      const m = w.slice(1).join('').match(/^(?:g|gi|gig|gigabitethernet)1\/0\/([123])$/);
      if (!m) return bad('% Los AP están en Gi1/0/1, Gi1/0/2 y Gi1/0/3.');
      N.mode = 'if:ap' + m[1];
      return o();
    }
    if (w[0] === 'vlan') {
      const v = +w[1];
      if (!(v > 1 && v < 4095)) return bad('% Bad VLAN list');
      if (no) N.vlans = N.vlans.filter((x) => x !== v);
      else {
        N.vlans = [...new Set([...N.vlans, v])].sort((a, b) => a - b);
        N.mode = 'vlan:' + v;
      }
      ev.push('cfg', no ? 'vlan-del' : 'vlan-new');
      return o();
    }
    if (kind === 'vlan' && is(w[0], 'name')) return o();
    if (kind === 'if' && is(w[0], 'switchport', 2)) {
      const p = N.ports[N.mode.split(':')[1] as ApId];
      if (is(w[1], 'mode') && is(w[2], 'trunk')) return o();
      if (is(w[1], 'mode')) return bad('% Este puerto lleva varias VLAN: tiene que ser un trunk.');
      if (!is(w[1], 'trunk')) return bad();
      if (is(w[2], 'native') && w[3] === 'vlan') {
        const v = no ? 1 : +w[4];
        if (!(v > 0 && v < 4095)) return bad('% Bad VLAN id');
        p.native = v;
        ev.push('cfg', 'sw-native');
        return o();
      }
      if (is(w[2], 'allowed') && w[3] === 'vlan') {
        const op = ['add', 'remove', 'all'].includes(w[4]) ? w[4] : '';
        const l = no || op === 'all' ? [...N.vlans] : parseList(w[op ? 5 : 4] ?? '');
        if (!l) return bad('% Bad VLAN list');
        p.allowed = op === 'add' ? [...new Set([...p.allowed, ...l])].sort((a, b) => a - b) : op === 'remove' ? p.allowed.filter((x) => !l.includes(x)) : l;
        ev.push('cfg', 'sw-allowed');
        return o(!op && !no && l.length < 2 ? [T1('(sin «add», la lista nueva sustituye a la vieja)', 'mute')] : []);
      }
      return bad();
    }
    return bad();
  }
  if (is(w[0], 'configure', 4)) return (N.mode = 'config'), o([T1('Enter configuration commands, one per line.  End with CNTL/Z.', 'mute')]);
  if (is(w[0], 'write', 2) || is(w[0], 'copy', 3)) return o([T1('Building configuration... [OK]', 'ok')]);
  if (!is(w[0], 'show', 2)) return bad();
  if (is(w[1], 'interfaces', 3) && is(w[2], 'trunk', 2)) {
    ev.push('show-trunk');
    return o([T1('Port        Mode    Encapsulation  Status     Native vlan', 'mute'), ...APS.map((a) => T1(`${PORT[a].padEnd(11)} on      802.1q         trunking   ${N.ports[a].native}`)), T1(''), T1('Port        Vlans allowed on trunk', 'mute'), ...APS.map((a) => [[`${PORT[a].padEnd(11)} `], [list(N.ports[a].allowed), 'val'], [`   (${APNAME[a]})`, 'mute']] as OLine)]);
  }
  if (w[1] === 'vlan') return ev.push('show-vlan'), o([T1('VLAN Name             Status', 'mute'), ...N.vlans.map((v) => [[String(v).padEnd(5), 'val'], [(VLANS[v]?.replace('ó', 'o') ?? `VLAN${String(v).padStart(4, '0')}`).padEnd(17)], ['active']] as OLine)]);
  if (is(w[1], 'power', 2)) return ev.push('show-power'), o([T1('Interface Admin  Oper  Power(W)  Device', 'mute'), ...APS.map((a) => { const on = N.aps.find((x) => x.id === a)!.on; return T1(`${PORT[a].padEnd(9)} auto   ${on ? 'on ' : 'off'}   ${on ? '13.4' : ' 0.0'}      ${on ? APNAME[a] : 'n/a'}`); })]);
  if (is(w[1], 'mac', 3)) return ev.push('show-mac'), o([T1('Vlan    Mac Address       Type     Ports', 'mute'), ...N.clis.flatMap((c) => { const l = link(N, c.id); return l.code === 'ok' ? [T1(`${String(l.vlan).padEnd(7)} 5254.0024.00${CLI[c.id].host}    DYNAMIC  ${PORT[l.near!.ap]}`)] : []; })]);
  if (is(w[1], 'running-config', 3)) return ev.push('show-run'), o([...N.vlans.map((v) => T1(`vlan ${v}`)), ...APS.flatMap((a) => [T1(`interface ${PORT[a]}`, 'key'), T1(` description ${APNAME[a]}`), T1(` switchport trunk native vlan ${N.ports[a].native}`), T1(` switchport trunk allowed vlan ${list(N.ports[a].allowed)}`), T1(' switchport mode trunk')])]);
  return bad();
}
