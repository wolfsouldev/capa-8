// La red del laboratorio de HTTP y TLS: Ana en el Wi-Fi de un café (con un espía en la misma red),
// Internet (el DNS y Let's Encrypt) y el campus: el proxy inverso nginx (198.51.100.2) delante de
// Moodle (10.34.1.10:8080) y de la web de notas (10.34.1.20:3000).
import type { WebNet, Site, Cert, Issuer, Day } from '../../engine/web';

export type WebS = WebNet;
export const MOODLE = 'moodle.umcc.cu';
export const NOTAS = 'notas.umcc.cu';
export const M_UP = '10.34.1.10:8080';
export const N_UP = '10.34.1.20:3000';

/** un certificado ya hecho (para preparar escenarios) */
export const cert = (id: string, issuer: Issuer, names: string[], from: Day, to: Day, chain = true): Cert => ({ id, issuer, names, from, to, chain, serial: '04' + id.toUpperCase().replace(/[^A-Z0-9]/g, '').padEnd(6, '7') + 'A91C' });
export const LE_BOTH = cert('le-1', 'le', [MOODLE, NOTAS], -20, 70);
export const LE_M = cert('le-1', 'le', [MOODLE], -20, 70);
export const site = (name: string, c: string | null = null, up = name === NOTAS ? N_UP : M_UP): Site => ({ name, cert: c, up });

export interface Opt {
  l80?: boolean;
  l443?: boolean;
  redirect?: boolean;
  hsts?: boolean;
  auto?: boolean;
  sites?: Site[];
  certs?: Cert[];
  moodleUp?: boolean;
  notasUp?: boolean;
  trust?: boolean;
  term?: string;
  now?: Day;
}
export function net(o: Opt = {}): WebS {
  return {
    v: 1,
    term: o.term ?? 'alumno',
    now: o.now ?? 0,
    proxy: {
      l80: o.l80 ?? true,
      l443: o.l443 ?? false,
      redirect: o.redirect ?? false,
      hsts: o.hsts ?? false,
      auto: o.auto ?? false,
      sites: (o.sites ?? [site(MOODLE), site(NOTAS)]).map((s) => ({ ...s })),
      certs: (o.certs ?? []).map((c) => ({ ...c, names: [...c.names] })),
    },
    back: [
      { id: 'moodle', name: 'Moodle', ip: '10.34.1.10', port: 8080, up: o.moodleUp ?? true, app: 'moodle' },
      { id: 'notas', name: 'Notas', ip: '10.34.1.20', port: 3000, up: o.notasUp ?? true, app: 'notas' },
    ],
    trust: o.trust ?? false,
    hstsOn: {},
    jar: {},
    sess: [],
    spy: [],
    access: [],
    errlog: [],
    seq: 10,
  };
}
/** lo bien hecho: https con Let's Encrypt para los dos, el 80 redirige, HSTS y renovación automática */
export const good = (more: Opt = {}) =>
  net({ l443: true, redirect: true, hsts: true, auto: true, sites: [site(MOODLE, 'le-1'), site(NOTAS, 'le-1')], certs: [LE_BOTH], ...more });
/** https puesto, pero sin redirección ni HSTS */
export const basic = (more: Opt = {}) => net({ l443: true, sites: [site(MOODLE, 'le-1'), site(NOTAS, 'le-1')], certs: [LE_BOTH], ...more });

/** dónde está cada cosa en el dibujo */
export const POS: Record<string, { x: number; y: number }> = {
  espia: { x: 120, y: 124 },
  alumno: { x: 120, y: 540 },
  ap: { x: 272, y: 440 },
  inet: { x: 560, y: 330 },
  dns: { x: 560, y: 118 },
  le: { x: 560, y: 546 },
  proxy: { x: 905, y: 330 },
  moodle: { x: 1095, y: 190 },
  notas: { x: 1095, y: 476 },
};
export const NODES: { id: string; name: string; sub: string; kind: string }[] = [
  { id: 'alumno', name: 'Portátil de Ana', sub: '192.168.1.23', kind: 'laptop' },
  { id: 'espia', name: 'Espía', sub: '192.168.1.66', kind: 'laptop' },
  { id: 'dns', name: 'DNS', sub: '203.0.113.53', kind: 'server' },
  { id: 'le', name: "Let's Encrypt", sub: 'CA, 203.0.113.99', kind: 'server' },
  { id: 'moodle', name: 'Moodle', sub: '10.34.1.10:8080', kind: 'server' },
  { id: 'notas', name: 'Notas', sub: '10.34.1.20:3000', kind: 'server' },
];
