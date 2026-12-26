// Piezas para montar escenarios de Docker.
import { mkNet, run, stop, type Dk, type Pub, type Rule, type RunO } from '../../engine/dk';
import { up } from '../../engine/dkyml';

export const p = (h: number, c: number, ip = ''): Pub => ({ ip, h, c });
export const rule = (act: Rule['act'], src = '', port = 0): Rule => ({ act, src, port });
type NetO = Parameters<typeof mkNet>[1];
export interface Opt { nets?: NetO[]; cts?: RunO[]; ufw?: number[] | null; du?: Rule[]; yml?: string; up?: boolean; pool?: string; term?: string; off?: string[] }
export const YML0 = `services:
  web:
    image: nginx:1.29
    ports:
      - "8080:80"
`;
/** un servidor recién instalado, y encima lo que se pida */
export function host(o: Opt = {}): Dk {
  const S: Dk = { v: 1, nets: [{ id: 'bridge', drv: 'bridge', sub: '172.17.0.0/16', gw: '172.17.0.1', internal: false, range: '', proj: '' }], cts: [], pool: o.pool ?? '', ufw: { on: !!o.ufw, allow: o.ufw ?? [22] }, du: o.du ?? [], yml: o.yml ?? YML0, cap: [], term: o.term ?? 'srv' };
  for (const n of o.nets ?? []) mkNet(S, n);
  for (const c of o.cts ?? []) run(S, c);
  if (o.up) up(S);
  for (const x of o.off ?? []) stop(S, x);
  return S;
}
export const WEB = (o: Partial<RunO> = {}): RunO => ({ id: 'web', img: 'nginx', ...o });
export const API = (o: Partial<RunO> = {}): RunO => ({ id: 'api', img: 'api', ...o });
export const DB = (o: Partial<RunO> = {}): RunO => ({ id: 'bd', img: 'postgres', ...o });
export const BOX = (o: Partial<RunO> = {}): RunO => ({ id: 'caja', img: 'alpine', ...o });
export const GOOD = `services:
  web:
    image: nginx:1.29
    ports:
      - "80:80"
    environment:
      BACKEND: api:3000
    networks: [frente]

  api:
    image: campus/api:2
    environment:
      DB_HOST: bd
    networks: [frente, datos]

  bd:
    image: postgres:18
    networks: [datos]

networks:
  frente:
  datos:
    internal: true
`;
