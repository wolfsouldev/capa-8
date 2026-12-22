// Estado del laboratorio de NAT (módulo 17): la red, la traducción en curso y el historial.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { hostOf, hostByIp, ifOf, addStatic, delStatic, setPool, addAcl, delAcl, tick, clearXl, works, staticCmd, ruleCmd, aclCmd, poolCmd, type Hdr, type Kind, type Static, type AclE, type Pool, type Rule, type Role, type Proto, type Trace } from '../../engine/nat';
import { net, POS, type NatS } from './scene';

export const blank = (): NatS => net();
export const validS = (s: any): s is NatS => !!s && s.v === 1 && Array.isArray(s.hosts) && Array.isArray(s.ifs) && Array.isArray(s.xl);

export interface Log {
  id: number;
  k: 'send' | 'cfg' | 'time';
  t: string;
  ok: boolean;
}
/** la reescritura que se ve junto al router */
export interface Rw {
  kind: Kind;
  how: string;
  before: Hdr;
  after: Hdr;
  isNew: boolean;
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  rw: null as Rw | null,
  /** segmento por el que va el paquete */
  hot: [] as string[],
  /** la fila de la tabla recién usada */
  flash: '' as string,
  hist: [] as Log[],
  cli: { m: 'user' as 'user' | 'priv' | 'conf' | 'if', ifc: '' },
  /** debug ip nat: lo que se traduce mientras está puesto */
  debug: false,
  dbg: [] as string[],
});
export const gev = new SvelteSet<string>();
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
export const host = (id: string) => hostOf(G.S, id);
export const nameOf = (id: string) => (id === 'borde' ? 'R-Borde' : id === 'isp' ? 'ISP' : (host(id)?.name ?? id));
export const insideHosts = () => G.S.hosts.filter((h) => h.seg === 'aulas' || h.seg === 'srv');
export const outsideHosts = () => G.S.hosts.filter((h) => h.seg === 'inet' || h.seg === 'casa');
export const pos = (id: string) => POS[id] ?? (host(id) ? { x: host(id)!.x, y: host(id)!.y } : { x: 0, y: 0 });

// ---------- las aplicaciones ----------
export interface App {
  id: string;
  label: string;
  proto: Proto;
  dport?: number;
  dst: string;
  open?: boolean;
  out?: boolean;
}
export const APPS: App[] = [
  { id: 'https', label: 'Abrir una web (https)', proto: 'tcp', dport: 443, dst: '203.0.113.80' },
  { id: 'ping', label: 'Ping', proto: 'icmp', dst: '203.0.113.80' },
  { id: 'dns', label: 'Consulta DNS', proto: 'udp', dport: 53, dst: '203.0.113.53' },
  { id: 'moodle', label: 'Entrar en Moodle (https)', proto: 'tcp', dport: 443, dst: '198.51.100.2', out: true },
  { id: 'ssh', label: 'SSH', proto: 'tcp', dport: 22, dst: '198.51.100.2', open: true, out: true },
  { id: 'mysql', label: 'MySQL (3306)', proto: 'tcp', dport: 3306, dst: '198.51.100.2', out: true },
];

// ---------- cambios ----------
function change(mut: () => void) {
  mut();
  G.mark = {};
  G.say = {};
  G.rw = null;
  G.hot = [];
}
export function setRole(ifc: string, role: Role) {
  const i = ifOf(G.S, ifc);
  if (!i || i.role === role) return;
  change(() => (i.role = role));
  gev.add(`role-${i.name}-${role ?? 'none'}`);
  log('cfg', `${i.name}: ${role ? `ip nat ${role}` : 'sin marcar'}`, true);
}
export function aclAdd(a: AclE) {
  change(() => addAcl(G.S, a));
  gev.add('acl-add');
  gev.add(`acl-add-${a.net}`);
  log('cfg', aclCmd(a), true);
}
export function aclDel(a: AclE) {
  let k = 0;
  change(() => (k = delAcl(G.S, a)));
  if (k) {
    gev.add('acl-del');
    log('cfg', 'no ' + aclCmd(a), true);
  }
}
export function poolSet(p: Pool): string | null {
  let e: string | null = null;
  change(() => (e = setPool(G.S, p)));
  if (e) return e;
  gev.add('pool-set');
  log('cfg', poolCmd(p), true);
  return null;
}
export function poolDel(name: string) {
  change(() => {
    G.S.pools = G.S.pools.filter((p) => p.name !== name);
    if (G.S.rule?.pool === name) G.S.rule = null;
  });
  gev.add('pool-del');
  log('cfg', `no ip nat pool ${name}`, true);
}
export function ruleSet(r: Rule | null) {
  change(() => (G.S.rule = r ? { ...r } : null));
  gev.add(r ? (r.iface ? 'rule-iface' : 'rule-pool') + (r.overload ? '-overload' : '') : 'rule-none');
  if (r) gev.add('rule-set');
  log('cfg', r ? ruleCmd(r) : 'no ip nat inside source list 1', true);
}
export function staticAdd(s: Static): string | null {
  let e: string | null = null;
  change(() => (e = addStatic(G.S, s)));
  if (e) return e;
  gev.add('static-add');
  gev.add(s.lport != null ? `static-port-${s.global}-${s.gport}` : `static-1to1-${s.local}`);
  log('cfg', staticCmd(s), true);
  return null;
}
export function staticDel(s: Static) {
  let k = 0;
  change(() => (k = delStatic(G.S, s)));
  if (k) {
    gev.add('static-del');
    gev.add(s.lport != null ? `static-del-port-${s.gport}` : `static-del-1to1-${s.local}`);
    log('cfg', 'no ' + staticCmd(s), true);
  }
}
export function wait(s: number) {
  let k = 0;
  change(() => (k = tick(G.S, s)));
  gev.add('tick');
  gev.add('tick-' + s);
  if (k) gev.add('expired');
  log('time', `Pasan ${s >= 60 ? s / 60 + ' min' : s + ' s'}: ${k ? `caducan ${k} entrada${k > 1 ? 's' : ''}` : 'no caduca nada'}.`, true);
}
export function clearTable() {
  let k = 0;
  change(() => (k = clearXl(G.S)));
  gev.add('clear');
  log('cfg', `clear ip nat translation *: ${k} entrada${k === 1 ? '' : 's'} borrada${k === 1 ? '' : 's'}`, true);
}
/** apunta lo que ha pasado con un envío (para las lecciones y los retos) */
export function noteSend(from: string, dst: string, dport: number | undefined, proto: Proto, t: Trace) {
  const tgt = hostByIp(G.S, dst)?.id ?? dst;
  const what = proto === 'icmp' ? 'icmp' : String(dport);
  gev.add('send');
  gev.add('send-' + t.res);
  gev.add(`send-${from}-${t.res}`);
  gev.add(`send-${from}-${tgt}-${t.res}`);
  gev.add(`send-${from}-${tgt}-${what}-${t.res}`);
  if (t.seen) gev.add(`seen-${from}-${t.seen.ip}`);
  gev.add(`sport-${from}-${t.h0.sp}`);
  for (const s of t.steps) if (s.k === 'nat') {
    gev.add('nat-' + s.kind);
    gev.add('nat-' + s.how);
    if (s.kind === 'snat' && s.how === 'pat' && s.after.sp !== s.before.sp) gev.add('pat-collision');
  }
  if (t.res === 'exhausted') gev.add('exhausted');
  if (G.debug)
    for (const s of t.steps)
      if (s.k === 'nat') G.dbg = [...G.dbg.slice(-30), `NAT${s.kind === 'snat' || s.kind === 'un-dnat' ? '*' : ''}: s=${s.before.src}->${s.after.src}, d=${s.before.dst}${s.after.dst !== s.before.dst ? '->' + s.after.dst : ''} [${s.before.proto === 'icmp' ? 'icmp' : s.before.proto + ' ' + s.before.sp + (s.after.sp !== s.before.sp ? '->' + s.after.sp : '')}]`];
}
/** ¿sale este equipo a Internet? (sin tocar la tabla) */
export const outOk = (id: string) => works(G.S, { from: id, dst: '203.0.113.80', proto: 'tcp', dport: 443 });
export const homeOk = (dst: string, dport: number) => works(G.S, { from: 'casa', dst, proto: 'tcp', dport });
export { POS };
