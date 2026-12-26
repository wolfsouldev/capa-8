// Piezas para montar averías en la red del módulo 29.
import { cfg0, type Cfg, type Dg, type NId, type Who } from '../../engine/dg';

/** cada avería, tal como se rompe */
export const BREAK = {
  cable: (c: Cfg) => { c.la.half = true; },
  gw: (c: Cfg) => { c.gw = '10.34.10.254'; },
  dns: (c: Cfg) => { c.dns = 'bad'; },
  ruta: (c: Cfg) => { c.r2 = ''; },
  bucle: (c: Cfg) => { c.r2 = 'r1'; },
  vuelta: (c: Cfg) => { c.r3 = ''; },
  asim: (c: Cfg) => { c.r3 = 'r1'; c.state = true; },
  mtu: (c: Cfg) => { c.l3.mtu = 1420; c.ptb.r2 = false; c.ptb.r3 = false; },
  perdida: (c: Cfg) => { c.l3.loss = 8; },
  cola: (c: Cfg) => { c.l3.ms = 190; },
  fw: (c: Cfg) => { c.fw = true; },
  parado: (c: Cfg) => { c.web = 'stop'; },
  lento: (c: Cfg) => { c.web = 'slow'; },
  e500: (c: Cfg) => { c.web = 'e500'; },
};
export type BreakId = keyof typeof BREAK;
export interface Opt { br?: BreakId[]; fix?: (c: Cfg) => void; blind?: boolean; term?: string; pt?: NId; from?: Who }
export function net(o: Opt = {}): Dg {
  const c = cfg0();
  for (const b of o.br ?? []) BREAK[b](c);
  o.fix?.(c);
  return { v: 1, c, base: JSON.parse(JSON.stringify(c)), blind: !!o.blind, dx: [], term: o.term ?? 'ana', pt: o.pt ?? 'ana', from: o.from ?? 'ana' };
}
