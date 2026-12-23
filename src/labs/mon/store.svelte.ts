// Estado del laboratorio de NTP, SNMP y syslog (módulo 19): la red, los filtros del visor de registros y el historial.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { settle, poll, dev, inTime, ordered, tick, ntpSrc, NOC_IP, POOL_IP, SEV, fmtOff, hms, clockOf, realNow, dia, type Agent, type Cred, type FireRes, type Dev } from '../../engine/mon';
import { net, POS, OTHERS, IDS, type MonS } from './scene';

export const blank = (): MonS => net();
export const validS = (s: any): s is MonS => !!s && s.v === 1 && Array.isArray(s.devs) && !!s.srv && Array.isArray(s.logs);

export interface Log {
  id: number;
  k: 'run' | 'cfg' | 'time';
  t: string;
  ok: boolean;
}
export interface LogF {
  host: string;
  /** enseña hasta esta gravedad */
  sev: number;
  q: string;
  /** ordenar por la hora que puso el equipo o por la hora de llegada */
  by: 'dt' | 'rx';
}
export const G = $state({
  S: blank(),
  sel: null as string | null,
  /** equipo elegido en la pestaña Equipos */
  pdev: 'noc',
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hot: [] as string[],
  hist: [] as Log[],
  lf: { host: '', sev: 7, q: '', by: 'dt' } as LogF,
});
export const gev = new SvelteSet<string>();
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
export const D = (id: string) => dev(G.S, id)!;
export const nameOf = (id: string) => (id === 'pool' ? 'pool.ntp.org' : id === 'inet' ? 'Internet' : id === 'pc' ? 'PC del aula' : (dev(G.S, id)?.name ?? id));
export const pos = (id: string) => POS[id] ?? { x: 0, y: 0 };
export const allSync = () => IDS.every((id) => inTime(G.S, D(id)));
/** la hora de un equipo, en texto: «10:04:12» y el día si no es hoy */
export function clockTxt(d: Dev) {
  const ms = clockOf(G.S, d);
  const same = dia(ms) === dia(realNow(G.S));
  return { t: hms(ms), d: same ? '' : dia(ms), off: fmtOff(d.off) };
}

/** después de cualquier cambio: NTP se aplica y se apunta quién está en hora */
function after() {
  const before = new Set(IDS.filter((id) => D(id).sync.ok));
  const st = settle(G.S);
  for (const id of IDS) {
    if (D(id).sync.ok) gev.add('sync-' + id);
    if (D(id).sync.ok && !before.has(id)) log('cfg', `${nameOf(id)} se pone en hora (stratum ${D(id).sync.st})${(() => { const s = st.find((x) => x.id === id); return s ? `: corrige ${fmtOff(s.by)}` : ''; })()}`, true);
  }
  if (allSync()) gev.add('all-sync');
}
function change(mut: () => void) {
  mut();
  G.mark = {};
  G.say = {};
  G.hot = [];
  after();
}

// ---------- NTP ----------
export function setNtp(id: string, server: string): string | null {
  const s = server.trim();
  if (s && s !== 'pool.ntp.org' && !/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) return 'Escribe una IP (10.34.0.10) o pool.ntp.org';
  const v = s === 'pool.ntp.org' ? POOL_IP : s;
  if (D(id).ntp === v) return null;
  change(() => (D(id).ntp = v));
  gev.add('ntp-' + id);
  if (v === NOC_IP) gev.add('ntp-noc-' + id);
  if (v === POOL_IP) gev.add('ntp-pool-' + id);
  const r = ntpSrc(G.S, D(id));
  log('cfg', `${nameOf(id)}: servidor NTP ${v === POOL_IP ? 'pool.ntp.org' : v || '(ninguno)'}${r.ok ? '' : `. No se pone en hora: ${r.why}`}`, r.ok);
  return null;
}
export function setSrv(k: 'allow' | 'local' | 'udp' | 'tcp', on: boolean) {
  if (G.S.srv[k] === on) return;
  change(() => (G.S.srv[k] = on));
  gev.add(`${k}-${on ? 'on' : 'off'}`);
  const T = { allow: 'chrony da la hora a la red (allow 10.34.0.0/16)', local: 'chrony da su propia hora si no tiene fuente (local stratum 10)', udp: 'rsyslog escucha en UDP 514', tcp: 'rsyslog escucha en TCP 514' };
  log('cfg', `NOC: ${on ? '' : 'ya no: '}${T[k]}`, true);
}
export function setFw(on: boolean) {
  if (G.S.fw.ntpOut === on) return;
  change(() => (G.S.fw.ntpOut = on));
  gev.add(`fw-ntp-${on ? 'on' : 'off'}`);
  log('cfg', `Firewall: ${on ? 'permite' : 'bloquea'} NTP (UDP 123) hacia Internet`, true);
}

// ---------- syslog ----------
export function setLog(id: string, host: string, level: number, tcp: boolean): string | null {
  const h = host.trim();
  if (h && !/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return 'El servidor de registros tiene que ser una IP';
  const L = D(id).log;
  if (L.host === h && L.level === level && L.tcp === tcp) return null;
  change(() => (D(id).log = { host: h, level, tcp }));
  gev.add('log-' + id);
  if (h === NOC_IP) gev.add('log-noc-' + id);
  gev.add(`log-level-${id}-${level}`);
  log('cfg', `${nameOf(id)}: ${h ? `manda registros hasta «${SEV[level]}» (${level}) a ${h} por ${tcp ? 'TCP' : 'UDP'}` : 'ya no manda registros fuera'}`, true);
  return null;
}

// ---------- SNMP ----------
export function setAgent(id: string, a: Agent): string | null {
  if (a.acl && !/^\d{1,3}(\.\d{1,3}){3}$/.test(a.acl)) return 'La ACL tiene que ser una IP';
  if (a.trap && !/^\d{1,3}(\.\d{1,3}){3}$/.test(a.trap)) return 'El destino de los traps tiene que ser una IP';
  if (a.on && a.ver === 'v3' && (!a.user || a.pass.length < 8)) return 'SNMPv3 necesita un usuario y una contraseña de 8 caracteres o más';
  if (a.on && a.ver === 'v2c' && !a.ro && !a.rw) return 'Pon al menos una community';
  change(() => {
    D(id).snmp = { ...a };
    poll(G.S, id);
  });
  gev.add('snmp-' + id);
  if (a.ver === 'v3') gev.add('snmp-v3-' + id);
  if (a.acl) gev.add('snmp-acl-' + id);
  if (a.trap === NOC_IP) gev.add('trap-host-' + id);
  if (!a.rw || a.ver === 'v3') gev.add('rw-off-' + id);
  log('cfg', `${nameOf(id)}: agente SNMP ${!a.on ? 'apagado' : a.ver === 'v3' ? `SNMPv3 (usuario ${a.user})` : `SNMPv2c (community ${a.ro || '-'}${a.rw ? `, escritura ${a.rw}` : ''})`}${a.acl ? `, solo ${a.acl}` : ''}${a.trap ? `, traps a ${a.trap}` : ''}`, true);
  return null;
}
export function setCred(id: string, c: Cred) {
  change(() => {
    G.S.srv.cred[id] = { ...c };
    poll(G.S, id);
  });
  gev.add('cred-' + id);
  log('cfg', `NOC: pregunta a ${nameOf(id)} con ${c.ver === 'v3' ? `SNMPv3 (${c.user})` : `SNMPv2c (community ${c.comm})`}`, true);
}

// ---------- el tiempo ----------
export function passTime(secs: number) {
  change(() => tick(G.S, secs));
  gev.add('tick');
  gev.add('tick-' + secs);
  const T: Record<number, string> = { 3600: '1 hora', 86400: '1 día', 604800: '1 semana' };
  const off = IDS.filter((id) => !D(id).sync.ok).map((id) => `${nameOf(id)} ${fmtOff(D(id).off)}`);
  log('time', `Pasa ${T[secs] ?? secs + ' s'}. ${off.length ? `Sin NTP: ${off.join(', ')}.` : 'Todos siguen en hora.'}`, !off.length);
}

/** apunta lo que ha pasado al provocar un evento */
export function noteFire(ev: string, r: FireRes) {
  gev.add('ev-' + ev);
  for (const o of r.out) {
    gev.add(`${o.fate === 'ok' ? 'rx' : o.fate}-${o.dev}`);
    if (o.fate === 'ok') gev.add(`rx-${o.dev}-${o.line.sev}`);
  }
  for (const t of r.traps) if (t.ok) gev.add('trap-' + t.dev);
  if (ev === 'incidente' && r.out.some((o) => o.fate === 'ok')) {
    gev.add('inc');
    if (allSync()) gev.add('inc-synced');
    if (ordered(G.S.logs.filter((l) => l.t >= r.out[0].line.t))) gev.add('inc-ordered');
  }
  after();
}
export { POS, OTHERS, IDS };
