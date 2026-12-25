// Estado del laboratorio de VPN (módulo 24): la red, lo que se mira en cada vista y la última prueba.
import { SvelteSet } from 'svelte/reactivity';
import type { Mark, Say } from '../../engine/arp';
import { host, type RId, type Tap, type Trip, type Vpn, type WId } from '../../engine/vpn';
import { ios } from '../../engine/vpnios';
import { genKey, parseWg, pubOf } from '../../engine/wg';
import { net, POS } from './scene';

export const validS = (s: any): s is Vpn => !!s && s.v === 1 && !!s.wg?.casa && !!s.wg?.vpn && !!s.r1?.cry && !!s.r2?.tun && Array.isArray(s.cap);
export interface Log { id: number; k: 'run' | 'cfg'; t: string; ok: boolean }
export const G = $state({
  S: net() as Vpn,
  sel: null as string | null,
  busy: false,
  cap: '',
  capN: 'i',
  say: {} as Record<string, Say>,
  mark: {} as Record<string, Mark>,
  hist: [] as Log[],
  last: null as Trip | null,
  /** qué wg0.conf se está editando */
  wg: 'casa' as WId,
  spy: { tap: 'cafe' as Tap, n: 0 },
  cmds: [] as string[],
});
export const gev = new SvelteSet<string>();
export function edit<T>(f: (N: Vpn) => T): T {
  const n = $state.snapshot(G.S) as Vpn;
  const r = f(n);
  G.S = n;
  return r;
}
let seq = 0;
export function log(k: Log['k'], t: string, ok: boolean) {
  G.hist = [...G.hist.slice(-7), { id: ++seq, k, t, ok }];
}
export const pos = (id: string) => POS[id] ?? { x: 0, y: 0 };
export const nameOf = (id: string) => host(id)?.name ?? ({ r1: 'R1', r2: 'R2', isp: 'Internet', cafe: 'El router de la cafetería', op: 'La operadora' } as Record<string, string>)[id] ?? id;
/** la clave pública de un equipo, si su fichero ya tiene la privada */
export function pubKey(N: Vpn, id: WId): string | null {
  const { cfg } = parseWg(N.wg[id].conf);
  return cfg.priv ? pubOf(cfg.priv) : null;
}
export function setConf(id: WId, text: string) {
  edit((N) => {
    N.wg[id].conf = text;
    const p = parseWg(text).cfg.priv;
    if (p) N.wg[id].key = p;
  });
  gev.add('conf-' + id);
}
/** par de claves nuevo: la privada va a su fichero, y sale la pública */
export function newKeys(id: WId): string {
  const k = genKey(id, G.S.gen);
  const t = G.S.wg[id].conf;
  edit((N) => void N.gen++);
  setConf(id, /^\s*PrivateKey\s*=.*$/im.test(t) ? t.replace(/^\s*PrivateKey\s*=.*$/im, `PrivateKey = ${k}`) : t.replace(/^\s*\[Interface\]\s*$/im, `[Interface]\nPrivateKey = ${k}`));
  gev.add('gen');
  gev.add('gen-' + id);
  return pubOf(k);
}
/** añade al fichero de «id» un bloque para «of», con lo que falta en blanco */
export function addPeer(id: WId, of: WId): string | null {
  const k = pubKey(G.S, of);
  if (!k) return `${of === 'vpn' ? 'El servidor' : of === 'casa' ? 'El portátil' : 'El móvil'} todavía no tiene claves. Genera las suyas primero.`;
  const N = { vpn: 'Servidor del campus', casa: 'Portátil', movil: 'Móvil' }[of];
  setConf(id, `${G.S.wg[id].conf.trimEnd()}\n\n[Peer]\n# ${N}\nPublicKey = ${k}\nAllowedIPs = \n${of === 'vpn' ? 'Endpoint = \n' : ''}`);
  gev.add(`peer-${id}-${of}`);
  return null;
}
export function setUp(id: WId, on: boolean): string | null {
  if (on) {
    const e = parseWg(G.S.wg[id].conf).errs[0];
    if (e) return `No se levanta. Línea ${e.line}: ${e.t}`;
  }
  edit((N) => (N.wg[id].up = on));
  G.last = null;
  gev.add(`${on ? 'up' : 'down'}-${id}`);
  log('cfg', `${{ vpn: 'Servidor', casa: 'Portátil', movil: 'Móvil' }[id]}: wg-quick ${on ? 'up' : 'down'} wg0`, true);
  return null;
}
/** ejecuta órdenes como si se escribieran en conf t; si una falla no cambia nada y devuelve el aviso */
export function cfgRun(lines: string[], d: RId): string | null {
  const n = $state.snapshot(G.S) as Vpn;
  const m = n[d].mode;
  n[d].mode = 'config';
  const evs: string[] = [];
  for (const l of lines) {
    const x = ios(n, d, l);
    evs.push(...x.ev);
    if (!x.ok) return x.out.map((y) => y.map((z) => z[0]).join('')).filter((y) => !/^\s*\^$/.test(y)).join(' ').replace(/% (Invalid input detected at '\^' marker\.|Incomplete command\.)\s*/, '') || 'Esa orden no vale.';
  }
  n[d].mode = m;
  G.S = n;
  for (const e of evs) gev.add(e);
  gev.add('gui-cfg');
  G.cmds = [`${d.toUpperCase()}:`, ...lines];
  G.last = null;
  log('cfg', `${d.toUpperCase()}: ${lines.at(-1)}`, true);
  return null;
}
