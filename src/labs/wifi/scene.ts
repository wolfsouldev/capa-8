// Escenas del laboratorio de Wi-Fi: el edificio docente, sus AP, sus redes y sus aparatos.
import type { P, Width } from '../../engine/rf';
import { APS, MGMT, RAD, type Ap, type ApId, type Cli, type CliId, type Port, type Ssid, type Wlan } from '../../engine/wlan';

export const SPOT: Record<ApId, P> = { ap1: { x: 235, y: 170 }, ap2: { x: 690, y: 319 }, ap3: { x: 1080, y: 200 } };
export const HOME: Record<CliId, P> = { prof: { x: 850, y: 440 }, alu: { x: 325, y: 120 }, inv: { x: 200, y: 430 }, imp: { x: 1110, y: 80 } };
type R3 = [number, Width?, number?];
/** un AP: posición y radios como [canal, ancho, potencia] */
export const mkAp = (id: ApId, r2: R3 | null = [1], r5: R3 | null = [36], o: Partial<Ap> = {}): Ap => ({ id, ...SPOT[id], on: true, r2: { on: !!r2, ch: r2?.[0] ?? 1, w: r2?.[1] ?? 20, tx: r2?.[2] ?? 11 }, r5: { on: !!r5, ch: r5?.[0] ?? 36, w: r5?.[1] ?? 40, tx: r5?.[2] ?? 17 }, ...o });
export const mkSsid = (name: string, sec: Ssid['sec'], vlan: number, o: Partial<Ssid> = {}): Ssid => ({ name, sec, vlan, key: sec === 'wpa2' || sec === 'wpa3' ? 'Matanzas1828' : '', dyn: false, iso: false, band: 'all', ft: false, ...o });
export const GOODAPS = () => [mkAp('ap1', [1], [149]), mkAp('ap2', [11], [157]), mkAp('ap3', [1, 20, 11], [36])];
export const USERS = [
  { u: 'ana', p: 'Bellamar-7', vlan: 20 },
  { u: 'leo', p: 'Yumuri-52', vlan: 10 },
];
export const SECRET = 'S4nSeverino';
export const CAMPUS = (o: Partial<Ssid> = {}) => mkSsid('UMCC', 'ent', 10, { dyn: true, ...o });
export const GUEST = (o: Partial<Ssid> = {}) => mkSsid('UMCC-Visitas', 'wpa3', 40, { iso: true, ...o });
export const THINGS = (o: Partial<Ssid> = {}) => mkSsid('UMCC-Cosas', 'wpa2', 50, { band: '2', key: 'Tornillo-88', ...o });
export interface Opt {
  aps?: Ap[];
  ssids?: Ssid[];
  /** aparato → [red, clave o usuario:contraseña] */
  on?: Partial<Record<CliId, [string, string?]>>;
  at?: Partial<Record<CliId, P>>;
  valid?: boolean;
  trunk?: number[];
  ports?: Partial<Record<ApId, Partial<Port>>>;
  vlans?: number[];
  rs?: Partial<Wlan['rs']>;
  rad?: Partial<Wlan['rad']>;
  bar?: boolean;
  evil?: Partial<Wlan['evil']>;
  spyKey?: string;
  term?: string;
}
export function net(o: Opt = {}): Wlan {
  const cl = (id: CliId): Cli => {
    const [ssid, k = ''] = o.on?.[id] ?? [''];
    const u = k.includes(':') ? k.split(':') : null;
    return { id, ...(o.at?.[id] ?? HOME[id]), ssid: ssid ?? '', key: u ? '' : k, user: u?.[0] ?? '', pass: u?.[1] ?? '', valid: o.valid ?? true };
  };
  return {
    v: 1,
    aps: (o.aps ?? GOODAPS()).map((a) => ({ ...a })),
    ssids: o.ssids ?? [CAMPUS()],
    clis: (['prof', 'alu', 'inv', 'imp'] as CliId[]).map(cl),
    ports: Object.fromEntries(APS.map((a) => [a, { native: MGMT, allowed: [...(o.trunk ?? [10, 20, 40, 50, 90])], ...o.ports?.[a] }])) as Wlan['ports'],
    vlans: o.vlans ?? [10, 20, 30, 40, 50, 90],
    rs: { ip: RAD, secret: SECRET, ...o.rs },
    rad: { on: true, nas: [{ net: '10.34.90.0/24', secret: SECRET }], users: USERS.map((u) => ({ ...u })), ...o.rad },
    rlog: [],
    bar: o.bar ?? true,
    evil: { on: false, x: 560, y: 430, ssid: 'UMCC', ...o.evil },
    got: [],
    spyKey: o.spyKey ?? '',
    cap: [],
    seq: 0,
    term: o.term ?? 'prof',
    mode: 'exec',
  };
}
export const ANA: [string, string] = ['UMCC', 'ana:Bellamar-7'];
export const LEO: [string, string] = ['UMCC', 'leo:Yumuri-52'];
export const VIS: [string, string] = ['UMCC-Visitas', 'Matanzas1828'];
export const IMP: [string, string] = ['UMCC-Cosas', 'Tornillo-88'];
export const good = (o: Opt = {}) => net({ ssids: [CAMPUS({ ft: true }), GUEST(), THINGS()], on: { prof: ANA, alu: LEO, inv: VIS, imp: IMP }, ...o });
