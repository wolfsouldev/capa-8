import { describe, it, expect } from 'vitest';
import { stp, statesOf, reach, hasLoop, flood, converge, failover, pings, applyGuard, clone, bidTxt, macDots, prioOk, path } from '../src/engine/stp';
import { net } from '../src/labs/stp/scene';

const role = (t: ReturnType<typeof stp>, k: string) => t.ports[k].role;

describe('elección', () => {
  it('sin tocar nada gana la MAC más baja (SW-Lab2)', () => {
    const t = stp(net());
    expect(t.roots).toEqual(['lab2']);
    expect(macDots('00:0c:85:12:7f:00')).toBe('000c.8512.7f00');
    expect(bidTxt(net().sw[2])).toBe('32768.000c.8512.7f00');
    // SW-Lab1 es designado en l1 (mejor BID que el núcleo, mismo coste): el núcleo bloquea
    expect(role(t, 'nucleo:1')).toBe('alt');
    expect(role(t, 'lab1:1')).toBe('desig');
    expect(t.br.nucleo.rp).toBe(2);
    expect(t.br.lab1.rp).toBe(2);
    // el PC-Lab1 llega al servidor dando la vuelta por SW-Lab2
    expect(path(net(), statesOf(t), 'pc1', 'srv')).toEqual(['pc1', 'lab1', 'lab2', 'nucleo', 'srv']);
  });
  it('con prioridad 4096 el núcleo es la raíz y el bloqueo pasa a l3', () => {
    const N = net({ prio: { nucleo: 4096 } });
    const t = stp(N);
    expect(t.roots).toEqual(['nucleo']);
    expect(role(t, 'lab2:2')).toBe('desig');
    expect(role(t, 'lab1:2')).toBe('alt');
    expect(t.ports['lab1:2'].state).toBe('blk');
    expect(t.ports['lab1:2'].recv?.root).toBe('4096.001e.7a4c.1000');
    expect(path(N, statesOf(t), 'pc1', 'srv')).toEqual(['pc1', 'lab1', 'nucleo', 'srv']);
    expect(prioOk(4096) && !prioOk(5000)).toBe(true);
  });
  it('el coste manda: SW-Docente prefiere 4 + 4 a un cable directo de 100 Mb/s (19)', () => {
    const t = stp(net({ topo: 'campus' }));
    expect(t.roots).toEqual(['lab2']);
    expect(t.br.doc.rp).toBe(1);
    expect(t.br.doc.cost).toBe(8);
    expect(role(t, 'doc:3')).toBe('alt');
    const u = stp(net({ topo: 'campus', links: { c5: { speed: 1000 } } }));
    expect(u.br.doc.rp).toBe(3);
    expect(u.br.doc.cost).toBe(4);
  });
  it('sin STP hay bucle y el broadcast da vueltas', () => {
    const N = net({ mode: 'off' });
    const st = statesOf(stp(N));
    expect(hasLoop(N, st)).toBe(true);
    const f = flood(N, st, 'pc1');
    expect(f.storm).toBe(true);
    expect(f.got.pc2).toBeGreaterThan(1);
    expect(f.flap.lab1.length).toBeGreaterThan(1);
    const g = flood(net(), statesOf(stp(net())), 'pc1');
    expect(g.storm).toBe(false);
    expect(g.got).toEqual({ srv: 1, pc2: 1 });
  });
});

describe('convergencia', () => {
  const core = () => net({ prio: { nucleo: 4096 } });
  it('fallo directo: 30 s con STP', () => {
    const { M, before, after, c } = failover(core(), 'l1');
    expect(c.end).toBe(30);
    expect(after.br.lab1.rp).toBe(2);
    const p = pings(M, before, after, c, 'pc1', 'srv');
    expect(p.split('').filter((x) => x === '.').length).toBe(30);
  });
  it('fallo indirecto: 50 s (max age + 30)', () => {
    const { M, before, after, c } = failover(core(), 'l2');
    expect(c.end).toBe(50);
    expect(c.aged).toEqual(['lab1:2']);
    expect(pings(M, before, after, c, 'pc2', 'srv').split('.').length - 1).toBe(50);
  });
  it('RSTP: alternativo a raíz al momento, y en un segundo si es indirecto', () => {
    const N = net({ prio: { nucleo: 4096 }, mode: 'rstp' });
    expect(failover(N, 'l1').c.end).toBe(0);
    const r = failover(N, 'l2');
    expect(r.c.end).toBe(1);
    expect(pings(r.M, r.before, r.after, r.c, 'pc2', 'srv').split('.').length - 1).toBeLessThanOrEqual(1);
  });
  it('PortFast: el PC nuevo reenvía al momento; sin él, 30 s (también en RSTP)', () => {
    for (const mode of ['stp', 'rstp'] as const) {
      const N = net({ nuevo: true, mode });
      const before = stp(N);
      const M = clone(N);
      M.links.find((l) => l.id === 'h-pcn')!.down = false;
      expect(converge(before, stp(M), { k: 'up' }).end).toBe(30);
      M.sw.find((s) => s.id === 'lab2')!.ports[5].edge = true;
      expect(converge(before, stp(M), { k: 'up' }).end).toBe(0);
    }
  });
});

describe('el switch del alumno', () => {
  it('con dos cables, STP bloquea uno (backup); sin STP, tormenta', () => {
    const N = net({ prio: { nucleo: 4096 }, mini: 'loop' });
    const t = stp(N);
    expect([role(t, 'lab1:6'), role(t, 'lab1:7')].sort()).toEqual(['backup', 'desig']);
    expect(reach(N, statesOf(t), 'lap', 'srv')).toBe(true);
    const O = net({ mini: 'loop', mode: 'off' });
    expect(hasLoop(O, statesOf(stp(O)))).toBe(true);
  });
  it('BPDU Guard apaga el puerto que recibe BPDU', () => {
    const N = net({ prio: { nucleo: 4096 }, mini: 'loop', ports: { 'lab1:6': { edge: true, guard: true }, 'lab1:7': { edge: true, guard: true } } });
    const hit = applyGuard(N);
    expect(hit.sort()).toEqual(['lab1:6', 'lab1:7']);
    const M = net({ prio: { nucleo: 4096 }, mini: 'one', ports: { 'lab1:6': { edge: true, guard: true } } });
    expect(applyGuard(M)).toEqual([]);
    expect(stp(M).ports['lab1:6'].edge).toBe(true);
  });
});
