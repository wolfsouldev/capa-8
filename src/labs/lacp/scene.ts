// La red del laboratorio de agregación: SW-Núcleo y SW-Lab1 unidos por cuatro cables, el servidor Proxmox
// (PVE) con dos tarjetas en el núcleo, el servidor de copias (PBS) con dos en SW-Lab1 y cuatro PC.
import type { LNet, LSw, LPort, LLink, LHost, Flow, ChMode, Hash, BondMode, XHash, Speed } from '../../engine/lacp';

export interface LaS extends LNet {
  v: 1;
  term: string;
}
export const NP = 12;
export const NET = '10.34.20';
export const UPS = [1, 2, 3, 4];

const ports = (): LPort[] => Array.from({ length: NP }, (_, i) => ({ n: i + 1, vlan: 1 }));
const sw = (id: string, name: string, mac: string, x: number, y: number, lb: Hash): LSw => ({ id, name, mac, x, y, lb, ports: ports() });
const pc = (n: number, x: number): LHost => ({ id: 'pc' + n, name: 'PC-' + n, kind: 'pc', ip: `${NET}.${100 + n}`, x, y: 560, nics: [{ name: 'eth0', mac: `00:50:56:aa:00:${(0x10 + n).toString(16)}` }] });
const srv = (id: string, name: string, ip: string, mac2: string, x: number, y: number, mode: BondMode, hash: XHash): LHost => ({
  id, name, kind: 'server', ip, x, y,
  nics: [{ name: 'eno1', mac: `bc:24:11:${mac2}:00` }, { name: 'eno2', mac: `bc:24:11:${mac2}:01` }],
  bond: { mode, hash, slaves: [0, 1] },
});
const L = (id: string, a: string, pa: number, b: string, pb: number, speed: Speed = 1000): LLink => ({ id, a: { dev: a, port: pa }, b: { dev: b, port: pb }, speed });

export interface Opt {
  /** canal entre los switches: un modo para los dos, o [núcleo, lab1]; false = cuatro cables sueltos */
  po?: false | ChMode | [ChMode | null, ChMode | null];
  lb?: Hash | [Hash, Hash];
  /** lacp rate fast en los cuatro cables (los dos lados) */
  fast?: boolean;
  /** bonds de los servidores */
  pve?: [BondMode, XHash];
  pbs?: [BondMode, XHash];
  /** canal hacia cada servidor en su switch (Gi0/9 y Gi0/10) */
  pveCh?: false | ChMode;
  pbsCh?: false | ChMode;
  dl?: boolean;
  copy?: boolean;
  ports?: Record<string, Partial<LPort>>;
  links?: Record<string, Partial<LLink>>;
  term?: string;
}

export function net(o: Opt = {}): LaS {
  const lb = Array.isArray(o.lb) ? o.lb : [o.lb ?? 'src-mac', o.lb ?? 'src-mac'];
  const N: LaS = {
    v: 1,
    term: o.term ?? 'nucleo',
    sw: [sw('nucleo', 'SW-Núcleo', '00:0c:85:12:7f:00', 600, 112, lb[0] as Hash), sw('lab1', 'SW-Lab1', '00:19:aa:31:02:00', 600, 392, lb[1] as Hash)],
    hosts: [
      srv('pve', 'PVE', `${NET}.10`, '5e:10', 1010, 112, ...(o.pve ?? ['802.3ad', 'layer2'])),
      srv('pbs', 'PBS', `${NET}.20`, '7a:20', 190, 392, ...(o.pbs ?? ['802.3ad', 'layer2'])),
      pc(1, 285), pc(2, 495), pc(3, 705), pc(4, 915),
    ],
    links: [
      ...UPS.map((n) => L('u' + n, 'nucleo', n, 'lab1', n)),
      L('s1', 'nucleo', 9, 'pve', 0), L('s2', 'nucleo', 10, 'pve', 1),
      L('b1', 'lab1', 9, 'pbs', 0), L('b2', 'lab1', 10, 'pbs', 1),
      ...[1, 2, 3, 4].map((n) => L('h' + n, 'lab1', 4 + n, 'pc' + n, 0)),
    ],
    flows: [
      ...[1, 2, 3, 4].map((n): Flow => ({ id: 'd' + n, name: 'Descarga PC-' + n, src: 'pve', dst: 'pc' + n, sport: 443, dport: 50000 + n, mbps: 400, on: o.dl ?? true })),
      { id: 'copy', name: 'Copia de seguridad', src: 'pve', dst: 'pbs', sport: 40000, dport: 8007, mbps: 4000, streams: 4, on: o.copy ?? false },
    ],
  };
  const po = o.po === undefined ? false : o.po;
  const modes: [ChMode | null, ChMode | null] = po === false ? [null, null] : Array.isArray(po) ? po : [po, po];
  N.sw.forEach((s, i) => {
    const m = modes[i];
    if (m) for (const n of UPS) Object.assign(s.ports[n - 1], { ch: 1, mode: m, fast: !!o.fast && m !== 'on' });
  });
  const sch = [o.pveCh ?? 'active', o.pbsCh ?? 'active'];
  N.sw.forEach((s, i) => {
    const m = sch[i];
    if (m) for (const n of [9, 10]) Object.assign(s.ports[n - 1], { ch: 2, mode: m });
  });
  for (const [k, p] of Object.entries(o.ports ?? {})) {
    const [d, n] = k.split(':');
    Object.assign(N.sw.find((s) => s.id === d)!.ports[+n - 1], p);
  }
  for (const [k, p] of Object.entries(o.links ?? {})) Object.assign(N.links.find((l) => l.id === k)!, p);
  return N;
}
