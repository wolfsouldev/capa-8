// La red del laboratorio de ACL (módulo 21): R1, el router del núcleo del campus, con cinco patas.
// Las configuraciones de partida se escriben como en un Cisco de verdad y pasan por la misma consola.
import { ios, type AclNet, type Cfg, type IfId } from '../../engine/acl';

export type AclS = AclNet;
export function factory(): Cfg {
  return { acls: [], bind: { g0: { in: null, out: null }, g1: { in: null, out: null }, g2: { in: null, out: null }, g3: { in: null, out: null }, g4: { in: null, out: null } }, vty: { acl: null, tin: ['ssh', 'telnet'] } };
}
/** ejecuta órdenes IOS desde el modo configuración; si alguna falla, avisa (es un error del laboratorio) */
export function conf(Nn: AclNet, cmds: string[]) {
  let m = 'config';
  for (const l of cmds) {
    const r = ios(Nn, l, m);
    if (!r.ok) throw new Error(`orden mala en el escenario: ${l}`);
    m = r.mode;
  }
  return Nn;
}
export interface Opt {
  cmds?: string[];
  term?: string;
}
export function net(o: Opt = {}): AclNet {
  const Nn: AclNet = { v: 1, cfg: factory(), mode: 'exec', term: o.term ?? 'r1', logs: [], t: 0, eph: 49152 };
  if (o.cmds) conf(Nn, o.cmds);
  return Nn;
}

// piezas de configuración
export const P = {
  aulas: ['ip access-list extended AULAS-IN', 'remark Las aulas no tocan el servidor de notas', 'deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10', 'permit ip 10.34.10.0 0.0.0.255 any', 'interface g0/0', 'ip access-group AULAS-IN in'],
  profes: ['ip access-list extended PROFES-IN', 'remark SSH a notas: solo la jefa', 'permit tcp host 10.34.20.5 host 10.34.30.10 eq 22', 'deny tcp 10.34.20.0 0.0.0.255 host 10.34.30.10 eq 22', 'permit ip 10.34.20.0 0.0.0.255 any', 'interface g0/1', 'ip access-group PROFES-IN in'],
  vty: ['access-list 5 remark Consola del router: solo informatica', 'access-list 5 permit host 10.34.99.10', 'line vty 0 4', 'access-class 5 in', 'transport input ssh'],
};
export const good = () => net({ cmds: [...P.aulas, ...P.profes, ...P.vty] });

// ---------- el mapa ----------
export const POS: Record<string, { x: number; y: number }> = {
  r1: { x: 600, y: 310 },
  aula1: { x: 175, y: 85 },
  lab: { x: 175, y: 165 },
  profe: { x: 175, y: 320 },
  jefa: { x: 175, y: 400 },
  admin: { x: 175, y: 550 },
  notas: { x: 1050, y: 72 },
  moodle: { x: 1050, y: 150 },
  dns: { x: 1050, y: 228 },
  fwup: { x: 862, y: 470 },
  sitio: { x: 1070, y: 400 },
  dns8: { x: 1070, y: 545 },
  'sw-g0': { x: 352, y: 125 },
  'sw-g1': { x: 352, y: 360 },
  'sw-g3': { x: 352, y: 550 },
  'sw-g2': { x: 862, y: 150 },
  // dónde salen los avisos de cada pata
  'p-g0': { x: 405, y: 205 },
  'p-g1': { x: 405, y: 335 },
  'p-g3': { x: 405, y: 465 },
  'p-g2': { x: 795, y: 205 },
  'p-g4': { x: 795, y: 440 },
};
/** el punto del borde del router por donde sale cada interfaz */
export const PORT: Record<IfId, { x: number; y: number }> = {
  g0: { x: 480, y: 205 },
  g1: { x: 480, y: 335 },
  g3: { x: 480, y: 465 },
  g2: { x: 720, y: 205 },
  g4: { x: 720, y: 440 },
};
export const SW: Record<IfId, string> = { g0: 'sw-g0', g1: 'sw-g1', g2: 'sw-g2', g3: 'sw-g3', g4: 'fwup' };
