import { describe, it, expect } from 'vitest';
import { V, put, pv, addV, simulate, reach } from '../src/modules/vlan/engine.svelte';
import { CH, LS } from '../src/modules/vlan/legacy-lab';

const ch = (id: string) => CH.find((c) => c.id === id)!;
const fails = (id: string) => ch(id).checks.filter(([, f]) => !f()).map(([t]) => t);

describe('motor 802.1Q', () => {
  it('sin etiqueta usa el PVID y sale sin etiqueta por los Untagged', () => {
    V.S = LS[2].setup() as any; // l3: VLAN 10 con puertos 1 y 2, PVID todavía 1
    expect(simulate(1, null).drop).toBe(true); // Ingress Checking
    pv(V.S, { 1: 10, 2: 10 });
    const r = simulate(1, null);
    expect(r.vid).toBe(10);
    expect(r.del.map((d) => [d.port, d.mode, d.ok])).toEqual([[2, 'untagged', true]]);
  });
  it('un PC descarta tramas etiquetadas', () => {
    V.S = LS[3].setup() as any; // l4
    put(V.S, 10, [], [24]);
    expect(reach(24, 10, 1)).toBe(true);
    expect(reach(1, null, 24, { mode: 'tagged', vid: 10 })).toBe(true);
  });
});

describe('retos de VLAN', () => {
  it('c1 empieza sin resolver y se resuelve', () => {
    V.S = ch('c1').setup() as any;
    expect(fails('c1').length).toBeGreaterThan(0);
    addV(V.S, 16, 'Economia', [3, 4]);
    pv(V.S, { 3: 16, 4: 16 });
    expect(fails('c1')).toEqual([]);
  });
  it('c3 troncal', () => {
    V.S = ch('c3').setup() as any;
    for (const v of [10, 20, 30]) put(V.S, v, [], [24]);
    expect(fails('c3')).toEqual([]);
  });
  it('c4 DMZ mezclada', () => {
    V.S = ch('c4').setup() as any;
    expect(fails('c4').length).toBeGreaterThan(0);
    V.S.vlans[172] = { name: 'DMZ', u: [], t: [19, 20] };
    V.S.vlans[1].u = V.S.vlans[1].u.filter((p) => p !== 19 && p !== 20);
    expect(fails('c4')).toEqual([]);
  });
  it('c5 réplica del cambio real', () => {
    V.S = ch('c5').setup() as any;
    addV(V.S, 8, 'Servidores', [20], [19]);
    addV(V.S, 172, 'DMZ', [], [19, 20]);
    pv(V.S, { 20: 8 });
    for (const v of [10, 16, 120, 1000]) put(V.S, v, [], [19, 21]);
    expect(fails('c5')).toEqual([]);
  });
});
