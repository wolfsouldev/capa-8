// Escenario del módulo 11: el bloque de la escuela, lo que necesita cada red y los routers que las unen.
// TS puro (sin Svelte) para poder probarlo.
import { firstHost, lastHost, key, isIp, type Block, type Need, type Leaf, type Net, type Router, type Seg, type Route } from '../../engine/subnet';

export const BASE: Block = { net: '192.168.10.0', p: 24 };
export const NEEDS: Need[] = [
  { id: 'wifi', name: 'Wi-Fi', n: 100, kind: 'lan' },
  { id: 'aula', name: 'Aula', n: 50, kind: 'lan' },
  { id: 'lab', name: 'Laboratorio', n: 25, kind: 'lan' },
  { id: 'dir', name: 'Dirección', n: 12, kind: 'lan' },
  { id: 'taller', name: 'Taller', n: 6, kind: 'lan' },
  { id: 'enl', name: 'Enlace R1–R2', n: 2, kind: 'link' },
];
/** color de zona de cada red (fill-zone-x, stroke-zone-x-line, fill-zone-x-ink) */
export const TONES = ['a', 'b', 'c', 'd', 'e', 'f'] as const;
export type Tone = (typeof TONES)[number];
export const toneOf = (needs: Need[], id?: string): Tone | null => {
  const i = needs.findIndex((n) => n.id === id);
  return i < 0 ? null : TONES[i % TONES.length];
};
/** qué hay en cada red: el equipo de prueba */
export const HOST_NAME: Record<string, string> = { wifi: 'Móvil', aula: 'PC del aula', lab: 'PC-Lab', dir: 'PC de Dirección', taller: 'PC del taller' };
/** interfaz de cada red en su router */
export const IFACE: Record<string, [string, string]> = { wifi: ['r1', 'eth1'], aula: ['r1', 'eth2'], lab: ['r1', 'eth3'], dir: ['r1', 'eth4'], taller: ['r2', 'eth1'] };
export const ENL: { r1: [string, string]; r2: [string, string] } = { r1: ['r1', 'eth5'], r2: ['r2', 'eth0'] };
export const CORE_IP = '10.255.0.1';
export const R1_UP = '10.255.0.2';

/** la red sin configurar: solo el enlace de R1 con el nodo de la universidad, que manda el bloque b a R1 */
export function bareNet(b: Block = BASE): Net {
  const segs: Seg[] = [
    { id: 'up', name: 'Enlace con el nodo' },
    ...['wifi', 'aula', 'lab', 'dir'].map((id) => ({ id, name: NEEDS.find((n) => n.id === id)!.name, host: { name: HOST_NAME[id], ip: '', p: 24, gw: '' } })),
    { id: 'enl', name: 'Enlace R1–R2' },
    { id: 'taller', name: 'Taller', host: { name: HOST_NAME.taller, ip: '', p: 24, gw: '' } },
  ];
  const routers: Router[] = [
    { id: 'core', name: 'Nodo UMCC', ifs: [{ name: 'eth0', seg: 'up', ip: CORE_IP, p: 30 }], routes: [{ net: b.net, p: b.p, via: R1_UP }] },
    {
      id: 'r1',
      name: 'R1',
      ifs: [
        { name: 'eth0', seg: 'up', ip: R1_UP, p: 30 },
        { name: 'eth1', seg: 'wifi', ip: '', p: 24 },
        { name: 'eth2', seg: 'aula', ip: '', p: 24 },
        { name: 'eth3', seg: 'lab', ip: '', p: 24 },
        { name: 'eth4', seg: 'dir', ip: '', p: 24 },
        { name: 'eth5', seg: 'enl', ip: '', p: 24 },
      ],
      routes: [{ net: '0.0.0.0', p: 0, via: CORE_IP }],
    },
    {
      id: 'r2',
      name: 'R2',
      ifs: [
        { name: 'eth0', seg: 'enl', ip: '', p: 24 },
        { name: 'eth1', seg: 'taller', ip: '', p: 24 },
      ],
      routes: [],
    },
  ];
  return { segs, routers };
}

/** el reparto «bueno» de la escuela (el de VLSM) */
export const GOOD: Record<string, string> = {
  wifi: '192.168.10.0/25',
  aula: '192.168.10.128/26',
  lab: '192.168.10.192/27',
  dir: '192.168.10.224/28',
  taller: '192.168.10.240/29',
  enl: '192.168.10.248/30',
};
export const blockOf = (s: string): Block => ({ net: s.split('/')[0], p: +s.split('/')[1] });

/**
 * Lleva un reparto a los routers: cada interfaz, la primera útil de su red; cada equipo de prueba, la última
 * (con la primera como gateway); el enlace, .1 para R1 y .2 para R2; R1 sabe que el taller está detrás de R2
 * y R2 sale por R1.
 */
export function applyPlan(n: Net, plan: Record<string, Block | undefined>): Net {
  const out: Net = JSON.parse(JSON.stringify(n));
  const R = (id: string) => out.routers.find((r) => r.id === id)!;
  const setIf = ([rid, name]: [string, string], ip: string, p: number) => {
    const i = R(rid).ifs.find((x) => x.name === name)!;
    i.ip = ip;
    i.p = p;
  };
  for (const id of Object.keys(IFACE)) {
    const b = plan[id];
    const s = out.segs.find((x) => x.id === id)!;
    if (!b) {
      setIf(IFACE[id], '', 24);
      s.host = { ...s.host!, ip: '', p: 24, gw: '' };
      continue;
    }
    setIf(IFACE[id], firstHost(b), b.p);
    s.host = { ...s.host!, ip: lastHost(b), p: b.p, gw: firstHost(b) };
  }
  const e = plan.enl;
  setIf(ENL.r1, e ? firstHost(e) : '', e ? e.p : 24);
  setIf(ENL.r2, e ? lastHost(e) : '', e ? e.p : 24);
  const r1 = R('r1');
  const r2 = R('r2');
  const t = plan.taller;
  r1.routes = r1.routes.filter((r) => r.p === 0 || r.via === 'blackhole');
  if (t && e) r1.routes.push({ net: t.net, p: t.p, via: lastHost(e) });
  r2.routes = e ? [{ net: '0.0.0.0', p: 0, via: firstHost(e) }] : [];
  return out;
}
/** el reparto que hay en las hojas del plano */
export function planOf(leaves: Leaf[]): Record<string, Block | undefined> {
  const o: Record<string, Block | undefined> = {};
  for (const l of leaves) if (l.own && !o[l.own]) o[l.own] = { net: l.net, p: l.p };
  return o;
}
export const goodPlan = () => Object.fromEntries(Object.entries(GOOD).map(([k, v]) => [k, blockOf(v)]));
/** la red con el reparto bueno ya aplicado */
export const goodNet = () => applyPlan(bareNet(), goodPlan());
/** rutas del nodo: una por red de la escuela (sin resumir) */
export const eachRoute = (plan = goodPlan()): Route[] => Object.values(plan).map((b) => ({ net: b!.net, p: b!.p, via: R1_UP }));
export const routeTxt = (r: Route) => (r.via === 'blackhole' ? `blackhole ${r.p === 0 ? 'default' : `${r.net}/${r.p}`}` : `${r.p === 0 ? 'default' : `${r.net}/${r.p}`} via ${r.via}`);
export { key, isIp };

// ---------- ejercicios de cálculo ----------
import { netOf as _net, bcastOf as _bc, prefixFor as _pf, count as _count, subnets as _subs, summary as _sum, maskTxt as _mask } from '../../engine/subnet';
/** k: ip (una dirección), pfx (un prefijo; vale /26, 26 o la máscara), num (un número) */
export interface DQ {
  q: string;
  a: string;
  k: 'ip' | 'pfx' | 'num';
  /** explicación que sale al acertar o al rendirse */
  why: string;
}
export const dq = {
  net: (ip: string, p: number): DQ => ({ q: `¿En qué subred está <code>${ip}/${p}</code>?`, a: _net(ip, p), k: 'ip', why: `Con /${p} las subredes van de ${magicTxt(p)}: ${ip} cae en la que empieza en ${_net(ip, p)}.` }),
  bcast: (ip: string, p: number): DQ => ({ q: `¿Cuál es el broadcast de la subred de <code>${ip}/${p}</code>?`, a: _bc(ip, p), k: 'ip', why: `La subred es ${_net(ip, p)}/${p}; su broadcast es la última antes de la siguiente: ${_bc(ip, p)}.` }),
  pfx: (n: number): DQ => ({ q: `Una red necesita <b>${n}</b> direcciones (con la del router). ¿Qué prefijo le das, el más pequeño que sirva?`, a: String(_pf(n)), k: 'pfx', why: `/${_pf(n)} da ${2 ** (32 - _pf(n)) - 2} útiles; /${_pf(n) + 1} solo ${Math.max(2 ** (31 - _pf(n)) - 2, 0)}, que no llegan.` }),
  count: (net: string, p: number, np: number): DQ => ({ q: `¿Cuántas subredes /${np} salen de <code>${net}/${p}</code>?`, a: String(_count({ net, p }, np)), k: 'num', why: `Se piden ${np - p} bits prestados: 2^${np - p} = ${_count({ net, p }, np)}.` }),
  nth: (net: string, p: number, np: number, k: number): DQ => {
    const s = _subs({ net, p }, np, k + 1)[k];
    return { q: `Partes <code>${net}/${p}</code> en /${np}. ¿Dónde empieza la subred número <b>${k + 1}</b>?`, a: s.net, k: 'ip', why: `Saltos de ${magicTxt(np)}: la ${k + 1}.ª empieza en ${s.net}.` };
  },
  sum: (nets: string[]): DQ => {
    const s = _sum(nets.map(blockOf))!;
    return { q: `¿Qué ruta resume, en una sola, ${nets.map((x) => `<code>${x}</code>`).join(', ')}?`, a: `${s.net}/${s.p}`, k: 'ip', why: `Los bits iguales al principio de todas son ${s.p}: ${s.net}/${s.p}.` };
  },
  mask: (p: number): DQ => ({ q: `¿Qué máscara es <b>/${p}</b>, en decimal?`, a: _mask(p), k: 'ip', why: `/${p} son ${p} unos: ${_mask(p)}.` }),
};
function magicTxt(p: number) {
  const oct = Math.min(3, Math.floor((p - 1) / 8));
  const step = 256 - ((0xffffffff << (32 - p)) >>> ((3 - oct) * 8) & 255);
  return `${step} en ${step} en el ${['primer', 'segundo', 'tercer', 'cuarto'][oct]} octeto`;
}
/** ¿vale la respuesta? */
export function right(q: DQ, given: string): boolean {
  const g = given.trim().replace(/\s+/g, '');
  if (!g) return false;
  if (q.k === 'num') return g.replace(/\./g, '') === q.a;
  if (q.k === 'pfx') {
    const p = g.replace(/^\//, '');
    if (/^\d{1,2}$/.test(p)) return p === q.a;
    return g === _mask(+q.a);
  }
  if (q.a.includes('/')) return g === q.a;
  return g === q.a;
}

/** clases de cada color de zona, escritas enteras para que Tailwind las vea */
export const ZC: Record<Tone, { fill: string; line: string; ink: string; bg: string; border: string; text: string }> = {
  a: { fill: 'fill-zone-a', line: 'stroke-zone-a-line', ink: 'fill-zone-a-ink', bg: 'bg-zone-a', border: 'border-zone-a-line', text: 'text-zone-a-ink' },
  b: { fill: 'fill-zone-b', line: 'stroke-zone-b-line', ink: 'fill-zone-b-ink', bg: 'bg-zone-b', border: 'border-zone-b-line', text: 'text-zone-b-ink' },
  c: { fill: 'fill-zone-c', line: 'stroke-zone-c-line', ink: 'fill-zone-c-ink', bg: 'bg-zone-c', border: 'border-zone-c-line', text: 'text-zone-c-ink' },
  d: { fill: 'fill-zone-d', line: 'stroke-zone-d-line', ink: 'fill-zone-d-ink', bg: 'bg-zone-d', border: 'border-zone-d-line', text: 'text-zone-d-ink' },
  e: { fill: 'fill-zone-e', line: 'stroke-zone-e-line', ink: 'fill-zone-e-ink', bg: 'bg-zone-e', border: 'border-zone-e-line', text: 'text-zone-e-ink' },
  f: { fill: 'fill-zone-f', line: 'stroke-zone-f-line', ink: 'fill-zone-f-ink', bg: 'bg-zone-f', border: 'border-zone-f-line', text: 'text-zone-f-ink' },
};

// ---------- bloques grandes ----------
/** el campus: la misma escuela con un /16 de la red 10 y muchos más equipos */
export const CAMPUS: Block = { net: '10.34.0.0', p: 16 };
export const CAMPUS_N: Record<string, number> = { wifi: 6000, aula: 1000, lab: 500, dir: 200, taller: 60, enl: 2 };
/** las seis redes de la escuela con otros tamaños (el enlace siempre pide 2) */
export const needsWith = (n: Record<string, number>): Need[] => NEEDS.map((x) => ({ ...x, n: x.kind === 'link' ? 2 : Math.max(1, Math.round(n[x.id] ?? x.n)) }));

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const anyIp = () => {
  const k = rnd(0, 2);
  return k === 0 ? `10.${rnd(0, 255)}.${rnd(0, 255)}.${rnd(1, 254)}` : k === 1 ? `172.${rnd(16, 31)}.${rnd(0, 255)}.${rnd(1, 254)}` : `192.168.${rnd(0, 255)}.${rnd(1, 254)}`;
};
/** siete cuentas al azar con bloques grandes: prefijos de /9 a /28, saltos en el 2.º, 3.er y 4.º octeto */
export function bigDrill(): DQ[] {
  const cp = rnd(8, 16);
  const cnet = _net(anyIp(), cp);
  const sp = rnd(14, 22);
  const sbase = _net(anyIp(), sp);
  const sums = _subs({ net: sbase, p: sp }, sp + 2, 4).map((b) => `${b.net}/${b.p}`);
  const tb = `10.${rnd(0, 255)}.0.0`;
  const np2 = rnd(19, 24);
  return [
    dq.net(anyIp(), rnd(12, 22)),
    dq.bcast(anyIp(), rnd(17, 27)),
    dq.pfx(rnd(300, 9000)),
    dq.count(cnet, cp, cp + rnd(4, 10)),
    dq.nth(tb, 16, np2, rnd(1, Math.min(40, 2 ** (np2 - 16) - 1))),
    dq.mask(rnd(9, 23)),
    dq.sum(sums),
  ];
}
