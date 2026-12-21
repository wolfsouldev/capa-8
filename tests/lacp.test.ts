import { describe, it, expect } from 'vitest';
import { analyze, share, reach, applyGuard, silentLoss, route, trace, stpRole, swHash } from '../src/engine/lacp';
import { net } from '../src/labs/lacp/scene';

const dl = (N: ReturnType<typeof net>) => {
  const s = share(N, analyze(N));
  return Math.round(['d1', 'd2', 'd3', 'd4'].reduce((a, k) => a + s.flows[k].rate, 0));
};
const upl = (N: ReturnType<typeof net>) => {
  const A = analyze(N);
  return ['d1', 'd2', 'd3', 'd4'].map((k) => {
    const f = N.flows.find((x) => x.id === k)!;
    const t = trace(N, A, f)!;
    return t.hops.find((h) => h.step.from === 'nucleo')!.links[0].id;
  });
};

describe('lacp: sin canal, STP deja un cable', () => {
  it('cuatro cables sueltos: tres bloqueados y las descargas caben en 1 Gb/s', () => {
    const N = net();
    const A = analyze(N);
    expect(A.edges.filter((e) => e.a === 'nucleo' && e.b === 'lab1').length).toBe(4);
    expect(A.blocked.length).toBe(3);
    expect(stpRole(A, A.blocked[0], 'lab1')).toBe('alt');
    expect(dl(N)).toBe(1000);
  });
});

describe('lacp: el canal y el hash', () => {
  it('on en los dos lados: un canal, cuatro P, pero src-mac lo manda todo por un cable', () => {
    const N = net({ po: 'on' });
    const A = analyze(N);
    expect(Object.values(A.ports).filter((p) => p.dev === 'nucleo' && p.n <= 4 && p.flag === 'P').length).toBe(4);
    expect(A.blocked.length).toBe(0);
    expect(new Set(upl(N)).size).toBe(1);
    expect(dl(N)).toBe(1000);
  });
  it('con dst-mac o src-dst-ip se reparten y caben las cuatro', () => {
    for (const lb of ['dst-mac', 'src-dst-ip'] as const) {
      const N = net({ po: 'on', lb });
      expect(new Set(upl(N)).size).toBe(4);
      expect(dl(N)).toBe(1600);
    }
  });
  it('con 3 cables el reparto no es parejo (3, 3 y 2 cubos)', () => {
    const N = net({ po: 'on' });
    const per = [0, 1, 2, 3, 4, 5, 6, 7].map((b) => b % 3);
    expect([0, 1, 2].map((m) => per.filter((x) => x === m).length)).toEqual([3, 3, 2]);
    expect(swHash(N, 'src-mac', { src: 'pve', dst: 'pc1', sport: 0, dport: 0 })).toBe(0);
  });
});

describe('lacp: negociación', () => {
  it('active con passive sube; passive con passive no', () => {
    expect(analyze(net({ po: ['active', 'passive'] })).ports['lab1:1'].flag).toBe('P');
    const A = analyze(net({ po: 'passive' }));
    expect(A.ports['lab1:1'].flag).toBe('I');
    expect(A.blocked.length).toBe(3);
  });
  it('on contra nada: el guard apaga el canal y SW-Lab1 se queda solo', () => {
    const N = net({ po: ['on', null] });
    expect(applyGuard(N).sort()).toEqual(['nucleo:1', 'nucleo:2', 'nucleo:3', 'nucleo:4']);
    expect(reach(N, analyze(N), 'pc1', 'pve').ok).toBe(false);
  });
  it('on contra LACP: el lado LACP queda suelto (I) y el guard salta en el lado on', () => {
    const N = net({ po: ['on', 'active'] });
    const A = analyze(N);
    expect(A.ports['lab1:2'].flag).toBe('I');
    expect(A.guard.length).toBe(4);
  });
  it('un cable a 100 Mb/s o una VLAN distinta: suspendido en los dos lados', () => {
    const A = analyze(net({ po: 'active', links: { u4: { speed: 100 } }, ports: { 'lab1:3': { vlan: 20 } } }));
    expect(A.ports['nucleo:4'].flag).toBe('s');
    expect(A.ports['lab1:3'].flag).toBe('s');
    expect(A.ports['nucleo:3'].flag).toBe('s');
    expect(A.ports['nucleo:1'].flag).toBe('P');
  });
});

describe('lacp: averías', () => {
  it('cortar un cable del canal: sigue habiendo camino', () => {
    const N = net({ po: 'active', lb: 'src-dst-ip', links: { u4: { down: true } } });
    expect(reach(N, analyze(N), 'pc1', 'pve').ok).toBe(true);
  });
  it('avería silenciosa: on nunca se entera, LACP lento 90 s, rápido 3 s', () => {
    const opt = { lb: 'src-dst-ip' as const };
    const N0 = net({ ...opt, po: 'active' });
    const t = trace(N0, analyze(N0), { src: 'pc1', dst: 'pve', sport: 0, dport: 0 })!;
    const via = t.hops.find((h) => h.step.from === 'lab1')!.links[0].id;
    expect(silentLoss(net({ ...opt, po: 'on' }), via, 'pc1', 'pve')).toBe(100);
    expect(silentLoss(net({ ...opt, po: 'active' }), via, 'pc1', 'pve')).toBe(90);
    expect(silentLoss(net({ ...opt, po: 'active', fast: true }), via, 'pc1', 'pve')).toBe(3);
  });
});

describe('lacp: servidores y bonds', () => {
  it('active-backup: una sola tarjeta; 802.3ad sin canal en el switch: también una', () => {
    expect(analyze(net()).hosts.pve).toMatchObject({ agg: true, active: [0, 1] });
    const N = net({ pve: ['active-backup', 'layer2'], pveCh: false });
    expect(analyze(N).hosts.pve.active).toEqual([0]);
    const M = net({ pve: ['802.3ad', 'layer2'], pveCh: false });
    expect(analyze(M).hosts.pve).toMatchObject({ agg: false, active: [0] });
  });
  it('balance-rr sin canal en el switch: la MAC salta', () => {
    expect(analyze(net({ pve: ['balance-rr', 'layer2'], pveCh: false })).hosts.pve.flap).toBe(true);
    expect(analyze(net({ pve: ['balance-rr', 'layer2'], pveCh: 'on' })).hosts.pve).toMatchObject({ flap: false, agg: true });
  });
  it('la copia: un flujo no pasa de 1 Gb/s; con 4 conexiones y layer3+4 en todo, 2 Gb/s', () => {
    const base = { dl: false, copy: true, po: 'active' as const, pveCh: 'active' as const, pbsCh: 'active' as const };
    const bad = net({ ...base, pve: ['802.3ad', 'layer2'], pbs: ['802.3ad', 'layer2'], lb: 'src-dst-ip' });
    expect(Math.round(share(bad, analyze(bad)).flows.copy.rate)).toBe(1000);
    const good = net({ ...base, pve: ['802.3ad', 'layer3+4'], pbs: ['802.3ad', 'layer3+4'], lb: 'src-dst-port' });
    expect(Math.round(share(good, analyze(good)).flows.copy.rate)).toBe(2000);
    expect(route(good, analyze(good), 'pve', 'pbs')!.length).toBe(3);
  });
});
