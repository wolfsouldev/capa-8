// La red del laboratorio de firewall (módulo 20): un OPNsense en el centro con cuatro patas.
// Aquí están las configuraciones de partida: la de fábrica, la buena y las rotas de los retos.
import { send, RFC1918, WAN_IP, type Cfg, type FwNet, type Rule, type Act, type RProto, type IfId, type Fwd, type Alias } from '../../engine/fw';

export type FwS = FwNet;
let rid = 0;
export const R = (act: Act, proto: RProto, src: string, dst: string, port = '', desc = '', log = false, on = true): Rule => ({ id: ++rid, on, act, proto, src, dst, port, log, desc });
export const F = (port: number, to: string, toPort = port, desc = '', proto: Fwd['proto'] = 'tcp'): Fwd => ({ id: ++rid, on: true, proto, port, to, toPort, desc });
export const nextId = () => ++rid;

/** OPNsense recién instalado: la LAN sale a todo, lo demás se bloquea */
export function factory(): Cfg {
  return {
    rules: { wan: [], lan: [R('pass', 'any', 'net:lan', 'any', '', 'Default allow LAN to any rule')], dmz: [], wifi: [] },
    aliases: [],
    fwd: [],
    opt: { antilock: true, blockPriv: true, blockBogon: true, logDefault: true },
  };
}
export const MOODLE = '10.34.100.10';
export const MAIL = '10.34.100.25';
export const NOTAS = '10.34.10.30';
export const ADMINS: Alias = { name: 'admins', type: 'host', items: ['10.34.10.5'], desc: 'Los PC de informática' };
export const WEBP: Alias = { name: 'puertos_web', type: 'port', items: ['80', '443'], desc: 'http y https' };
export const GEST: Alias = { name: 'puertos_gestion', type: 'port', items: ['22', '443'], desc: 'SSH y consola web' };

export type Part = 'dmz-pub' | 'dmz-out' | 'wifi' | 'gui' | 'smtp';
/** piezas que se pueden sumar a la configuración de fábrica */
export function cfg(parts: Part[] = []): Cfg {
  const C = factory();
  const has = (p: Part) => parts.includes(p);
  const al = (a: Alias) => C.aliases.some((x) => x.name === a.name) || C.aliases.push(JSON.parse(JSON.stringify(a)));
  if (has('dmz-pub')) {
    al(WEBP);
    C.fwd.push(F(443, MOODLE, 443, 'Moodle https'), F(80, MOODLE, 80, 'Moodle http'), F(25, MAIL, 25, 'Correo entrante'));
    C.rules.wan.push(R('pass', 'tcp', 'any', MOODLE, 'puertos_web', 'Moodle desde Internet', true), R('pass', 'tcp', 'any', MAIL, '25', 'Correo entrante', true));
  }
  if (has('dmz-out')) {
    al(RFC1918);
    C.rules.dmz.push(
      R('pass', 'tcp', MOODLE, NOTAS, '5432', 'Moodle a la base de notas'),
      R('pass', 'tcp/udp', 'net:dmz', 'addr:dmz', '53', 'DNS del firewall'),
      R('block', 'any', 'net:dmz', 'fw', '', 'Nada más al firewall'),
      R('pass', 'any', 'net:dmz', '!redes_privadas', '', 'DMZ a Internet'),
    );
  }
  if (has('wifi')) {
    al(RFC1918);
    C.rules.wifi.push(R('pass', 'tcp/udp', 'net:wifi', 'addr:wifi', '53', 'DNS del firewall'), R('block', 'any', 'net:wifi', 'fw', '', 'Nada más al firewall'), R('pass', 'any', 'net:wifi', '!redes_privadas', '', 'Invitados: solo Internet'));
  }
  if (has('gui')) {
    al(ADMINS);
    al(GEST);
    C.opt.antilock = false;
    C.rules.lan.unshift(R('pass', 'tcp', 'admins', 'fw', 'puertos_gestion', 'Consola y SSH: solo informática'), R('reject', 'tcp', 'net:lan', 'fw', 'puertos_gestion', 'Nadie más a la consola', true));
  }
  if (has('smtp')) {
    const i = C.rules.lan.findIndex((r) => r.desc === 'Default allow LAN to any rule');
    C.rules.lan.splice(i, 0, R('reject', 'tcp', 'net:lan', 'any', '25', 'Sin SMTP directo (antispam)', true));
  }
  return C;
}
export const good = () => cfg(['dmz-pub', 'dmz-out', 'wifi', 'gui', 'smtp']);

export interface Opt {
  parts?: Part[];
  /** cambios a mano sobre la configuración */
  mut?: (C: Cfg) => void;
  term?: string;
  /** el atacante ya tiene una sesión SSH abierta con Moodle */
  intruso?: boolean;
  /** dejar cambios sin aplicar: se edita esto después de aplicar */
  pending?: (C: Cfg) => void;
}
export function net(o: Opt = {}): FwNet {
  const C = cfg(o.parts);
  o.mut?.(C);
  const N: FwNet = { v: 1, cfg: C, run: JSON.parse(JSON.stringify(C)), states: [], logs: [], t: 0, seq: 0, term: o.term ?? 'pc-aula' };
  if (o.intruso) {
    send(N, 'atacante', WAN_IP, 'tcp', 22, true);
    N.t += 2400;
    for (const s of N.states) s.age += 2400;
    N.logs = [];
  }
  if (o.pending) o.pending(N.cfg);
  return N;
}

// ---------- el mapa ----------
export const POS: Record<string, { x: number; y: number }> = {
  fw: { x: 600, y: 310 },
  inet: { x: 345, y: 310 },
  sitio: { x: 140, y: 95 },
  dns8: { x: 140, y: 225 },
  casa: { x: 140, y: 395 },
  atacante: { x: 140, y: 525 },
  'sw-lan': { x: 880, y: 145 },
  'sw-dmz': { x: 880, y: 372 },
  'sw-wifi': { x: 880, y: 552 },
  'pc-it': { x: 1062, y: 76 },
  'pc-aula': { x: 1062, y: 145 },
  notas: { x: 1062, y: 214 },
  web: { x: 1062, y: 338 },
  mail: { x: 1062, y: 406 },
  movil: { x: 1062, y: 556 },
};
/** el punto del borde del firewall por donde sale cada interfaz */
export const PORT: Record<IfId, { x: number; y: number }> = {
  wan: { x: 505, y: 310 },
  lan: { x: 695, y: 245 },
  dmz: { x: 695, y: 345 },
  wifi: { x: 695, y: 425 },
};
export const SW: Record<string, string> = { lan: 'sw-lan', dmz: 'sw-dmz', wifi: 'sw-wifi', inet: 'inet' };
