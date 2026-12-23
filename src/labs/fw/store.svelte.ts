// Estado del laboratorio de firewall (módulo 20): la red, lo que se está editando en la pestaña Reglas,
// la última prueba (para resaltar la regla que decidió) y el historial.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { apply, dirty, tick, kill, addrOk, host, ifc, RFC1918, type IfId, type Rule, type Alias, type Fwd, type Opt, type Verdict, type Dest } from '../../engine/fw';
import { net, POS, nextId, type FwS } from './scene';

export const blank = (): FwS => net();
export const validS = (s: any): s is FwS => !!s && s.v === 1 && !!s.cfg?.rules && !!s.run?.rules && Array.isArray(s.states);

export interface Log {
  id: number;
  k: 'run' | 'cfg' | 'time';
  t: string;
  ok: boolean;
}
export type PTab = IfId | 'alias' | 'nat' | 'opt';
export interface Last {
  v: Verdict;
  from: string;
  dest?: Dest;
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  /** pestaña de Reglas */
  ptab: 'lan' as PTab,
  /** la regla que se está editando: su posición, o -1 si es nueva */
  edit: null as { iface: IfId; idx: number; r: Rule } | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hot: [] as string[],
  hist: [] as Log[],
  last: null as Last | null,
  /** la celda de la matriz que se está mirando */
  cell: null as { from: string; dest: Dest } | null,
  /** filtros del registro */
  lf: { iface: '' as IfId | '', act: '' as '' | 'pass' | 'block' },
});
export const gev = new SvelteSet<string>();
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
export const pos = (id: string) => POS[id] ?? { x: 0, y: 0 };
export const nameOf = (id: string) => (id === 'fw' ? 'el firewall' : id === 'inet' ? 'Internet' : (host(id)?.name ?? id));
export const isDirty = () => dirty(G.S);
const touch = () => {
  G.last = null;
  if (isDirty()) gev.add('dirty');
};

// ---------- reglas ----------
export function ruleErr(r: Rule): string | null {
  const C = G.S.cfg;
  if (r.port && !['tcp', 'udp', 'tcp/udp'].includes(r.proto)) return 'Los puertos solo tienen sentido con TCP o UDP: cambia el protocolo o deja el puerto vacío.';
  return addrOk(C, r.src) ?? addrOk(C, r.dst) ?? addrOk(C, r.port, 'port');
}
export function newRule(iface: IfId): Rule {
  return { id: nextId(), on: true, act: 'pass', proto: 'any', src: `net:${iface}`, dst: 'any', port: '', log: false, desc: '' };
}
export function saveRule(iface: IfId, idx: number, r: Rule): string | null {
  const e = ruleErr(r);
  if (e) return e;
  const rs = G.S.cfg.rules[iface];
  const clean = { ...r, src: r.src.trim() || 'any', dst: r.dst.trim() || 'any', port: r.port.trim(), desc: r.desc.trim() };
  if (idx < 0) {
    rs.push(clean);
    gev.add(`rule-add-${iface}`);
    gev.add(`rule-add-${iface}-${clean.act}`);
    log('cfg', `${ifc(iface).name}: regla nueva al final (sin aplicar)`, true);
  } else {
    rs[idx] = clean;
    gev.add(`rule-edit-${iface}`);
    log('cfg', `${ifc(iface).name}: regla ${idx + 1} cambiada (sin aplicar)`, true);
  }
  G.edit = null;
  touch();
  return null;
}
export function delRule(iface: IfId, idx: number) {
  G.S.cfg.rules[iface].splice(idx, 1);
  gev.add(`rule-del-${iface}`);
  log('cfg', `${ifc(iface).name}: regla ${idx + 1} borrada (sin aplicar)`, true);
  G.edit = null;
  touch();
}
export function moveRule(iface: IfId, idx: number, d: -1 | 1) {
  const rs = G.S.cfg.rules[iface];
  const j = idx + d;
  if (j < 0 || j >= rs.length) return;
  [rs[idx], rs[j]] = [rs[j], rs[idx]];
  gev.add(`rule-move-${iface}`);
  if (d < 0) gev.add(`rule-up-${iface}`);
  G.edit = null;
  touch();
}
export function toggleRule(iface: IfId, idx: number) {
  const r = G.S.cfg.rules[iface][idx];
  r.on = !r.on;
  gev.add(`rule-${r.on ? 'on' : 'off'}-${iface}`);
  touch();
}
export function setOpt(k: keyof Opt, v: boolean) {
  G.S.cfg.opt[k] = v;
  gev.add(`opt-${k}-${v ? 'on' : 'off'}`);
  touch();
}
export function addAlias(a: Alias): string | null {
  const name = a.name.trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,31}$/.test(name)) return 'El nombre: letras, números y _, sin espacios, y que no empiece por número.';
  const items = a.items.map((x) => x.trim()).filter(Boolean);
  if (!items.length) return 'Pon al menos una IP, red o puerto.';
  for (const x of items) {
    const e = a.type === 'port' ? addrOk(G.S.cfg, x, 'port') : addrOk(G.S.cfg, x);
    if (e || (a.type !== 'port' && !/^\d/.test(x))) return e ?? `«${x}» no vale en un alias de ${a.type === 'host' ? 'equipos' : 'redes'}.`;
    if (a.type === 'host' && x.includes('/')) return 'En un alias de equipos van IP sueltas; para redes, elige el tipo «redes».';
  }
  const C = G.S.cfg;
  const i = C.aliases.findIndex((x) => x.name === name);
  const al = { name, type: a.type, items, desc: a.desc.trim() };
  if (i >= 0) C.aliases[i] = al;
  else C.aliases.push(al);
  gev.add('alias-add');
  gev.add('alias-' + name);
  log('cfg', `Alias ${name}: ${items.join(', ')} (sin aplicar)`, true);
  touch();
  return null;
}
export const addRfc = () => addAlias(RFC1918);
export function delAlias(name: string): string | null {
  const C = G.S.cfg;
  const used = Object.values(C.rules).flat().some((r) => [r.src, r.dst, r.port].some((x) => x.replace(/^!/, '') === name));
  if (used) return `El alias ${name} se usa en alguna regla: cámbiala antes.`;
  C.aliases = C.aliases.filter((x) => x.name !== name);
  gev.add('alias-del');
  touch();
  return null;
}
export function addFwd(f: Fwd, withRule: boolean): string | null {
  if (!(f.port > 0 && f.port < 65536 && f.toPort > 0 && f.toPort < 65536)) return 'Los puertos van de 1 a 65535.';
  if (addrOk(G.S.cfg, f.to) || f.to.includes('/')) return 'El destino tiene que ser una IP de dentro.';
  const C = G.S.cfg;
  if (C.fwd.some((x) => x.on && x.port === f.port && (x.proto === f.proto || x.proto === 'tcp/udp' || f.proto === 'tcp/udp'))) return `Ya hay una redirección en el puerto ${f.port}.`;
  C.fwd.push({ ...f, id: nextId() });
  if (withRule) C.rules.wan.push({ id: nextId(), on: true, act: 'pass', proto: f.proto, src: 'any', dst: f.to, port: String(f.toPort), log: false, desc: `NAT: ${f.desc || `${f.port} a ${f.to}`}` });
  gev.add('fwd-add');
  gev.add('fwd-add-' + f.port);
  if (withRule) gev.add('fwd-rule');
  log('cfg', `Redirección: ${f.proto.toUpperCase()} ${f.port} de la WAN a ${f.to}:${f.toPort}${withRule ? ', con su regla' : ', sin regla'} (sin aplicar)`, true);
  touch();
  return null;
}
export function delFwd(id: number) {
  G.S.cfg.fwd = G.S.cfg.fwd.filter((f) => f.id !== id);
  gev.add('fwd-del');
  touch();
}
export function applyCfg() {
  if (!isDirty()) return;
  apply(G.S);
  gev.add('apply');
  gev.delete('dirty');
  G.last = null;
  log('cfg', 'Cambios aplicados: el firewall ya usa las reglas nuevas', true);
}
export function revert() {
  G.S.cfg = JSON.parse(JSON.stringify(G.S.run));
  G.edit = null;
  gev.add('revert');
  gev.delete('dirty');
  log('cfg', 'Cambios deshechos', true);
}

// ---------- estados y tiempo ----------
export function killState(id: number) {
  const s = G.S.states.find((x) => x.id === id);
  kill(G.S, (x) => x.id === id);
  gev.add('kill');
  if (s?.sess) gev.add(`kill-${s.from}`);
  log('cfg', 'Estado borrado: esa conexión se corta', true);
}
export function killAll() {
  const n = kill(G.S, () => true);
  gev.add('kill-all');
  log('cfg', `Tabla de estados vacía (${n} borrados): todas las conexiones se cortan`, true);
}
export function passTime(secs: number) {
  tick(G.S, secs);
  gev.add('tick');
  log('time', `Pasa ${secs >= 3600 ? `${secs / 3600} h` : `${secs / 60} min`}: los estados que nadie usa caducan`, true);
}
