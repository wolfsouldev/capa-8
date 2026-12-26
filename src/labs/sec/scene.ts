// Piezas para montar escenarios de seguridad en capa 2.
import { MAC, PIDS, attack, renew, settle, type AId, type HId, type PId, type Port, type Sec } from '../../engine/sec';

type PO = Partial<Omit<Port, 'ps'>> & { ps?: Partial<Port['ps']> };
export interface Opt { ports?: Partial<Record<PId, PO>>; all?: PO; snoop?: number[]; dai?: number[]; src?: boolean; acl?: boolean; native?: number; allowed?: number[]; cdp?: boolean; at?: PId | ''; act?: AId[]; fresh?: boolean; hosts?: Partial<Record<HId, { ip?: string; gw?: 'x' | '' }>>; term?: string; fix?: (S: Sec) => void }
const mk = (o: PO = {}, q: PO = {}): Port => ({ on: true, mode: 'auto', neg: true, vlan: 10, voice: 0, td: false, ta: false, rate: 0, sg: false, bg: false, fast: false, cdp: true, dx: false, mab: false, err: '', ...o, ...q, ps: { on: false, max: 1, sticky: false, viol: 'shutdown', macs: [], cnt: 0, ...o.ps, ...q.ps } });
/** el switch del aula tal como sale de la caja, y encima lo que se pida */
export function net(o: Opt = {}): Sec {
  const ports = Object.fromEntries(PIDS.map((p) => [p, mk({ ...(p === 'p5' ? { voice: 20 } : {}), ...o.all }, o.ports?.[p])])) as Record<PId, Port>;
  ports.up = mk({ mode: 'trunk' }, o.ports?.up);
  const S: Sec = {
    v: 1, ports, vlans: [1, 10, 20, 30, 99], snoop: { on: !!o.snoop, vlans: o.snoop ?? [] }, dai: o.dai ?? [], bind: [], src: [], acl: [], filter: false,
    native: o.native ?? 1, allowed: o.allowed ?? [1, 10, 20, 30, 99], tagn: false, cdp: o.cdp ?? true, act: [], logs: [], mode: 'exec', term: o.term ?? 'sw',
    hosts: ([['ana', 'p1', '10.34.10.21'], ['luis', 'p2', '10.34.10.22'], ['imp', 'p3', '10.34.10.9'], ['x', o.at ?? 'p4', '10.34.10.66'], ['tel', 'p5', '10.34.20.25'], ['eva', 'p5', '10.34.10.25']] as [HId, PId | '', string][]).map(([id, at, ip]) => ({ id, at, mac: MAC[id], ip, gw: 'r1' as const, fix: id === 'imp', user: !['x', 'imp', 'tel'].includes(id) })),
  };
  if (o.src) S.src = [{ mac: MAC.imp, ip: '10.34.10.9', vlan: 10, port: 'p3' }];
  if (o.acl) { S.acl = [{ ip: '10.34.10.9', mac: MAC.imp }]; S.filter = true; }
  o.fix?.(S);
  settle(S);
  if (o.snoop && o.fresh !== false) for (const h of ['ana', 'luis', 'tel', 'eva'] as HId[]) renew(S, h);
  for (const a of o.act ?? []) attack(S, a);
  for (const [h, v] of Object.entries(o.hosts ?? {})) Object.assign(S.hosts.find((x) => x.id === h)!, v);
  settle(S);
  return S;
}
export const PS = { on: true, max: 1, sticky: false, viol: 'shutdown' as const };
/** un puerto de usuario bien puesto */
export const SAFE: PO = { mode: 'access', neg: false, ps: { on: true, max: 1, viol: 'restrict' }, rate: 15, sg: true, bg: true, fast: true, cdp: false };
export const FULL: Opt = { all: SAFE, ports: { p5: { ps: { max: 3 }, cdp: true }, p6: { on: false, vlan: 999 }, up: { td: true, ta: true } }, snoop: [10, 20], dai: [10, 20], src: true, acl: true, native: 998, allowed: [10, 20, 30, 99] };
