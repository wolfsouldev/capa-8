import { describe, it, expect } from 'vitest';
import { solve, reach, allInner, after, trip, rt, ios, nbrs, clearProc, cutLeg, lookup, lsdb, spfSteps, roleOf, ifN, linkState, host, lseq, type ONet } from '../src/engine/ospf';
import { net, conf, good, C } from '../src/labs/ospf/scene';

const path = (N: ONet, a: string, b: string) => trip(solve(N), a, host(b)!.ip).go.path.join();
const code = (N: ONet, r: string, ip: string) => {
  const e = lookup(solve(N), r, ip);
  return e ? `${e.code} ${e.dst}/${e.prefix} ${e.metric}` : null;
};
const say = (N: ONet, r: string, l: string) => ios(N, r, l).out.map((x) => x.map((y) => y[0]).join('')).join('\n');

describe('vecinos', () => {
  it('sin OSPF solo hay conectadas', () => {
    const N = net();
    expect(reach(solve(N), 'profe', 'moodle')).toBe(false);
    expect(trip(solve(N), 'profe', '10.34.30.20').res).toBe('noroute');
  });
  it('dos routers se cuentan sus redes', () => {
    const N = net();
    conf(N, { r1: ['router ospf 1', 'network 10.34.0.0 0.0.255.255 area 0'], r2: ['router ospf 1', 'network 10.34.0.0 0.0.255.255 area 0'] });
    expect(reach(solve(N), 'profe', 'moodle')).toBe(true);
    expect(rt(N, 'r1').p!.ridNow).toBe('10.34.255.5');
  });
  it('en la troncal hay DR, BDR y el resto', () => {
    const N = net({ cmds: [C.base] });
    expect(['r5', 'r4', 'r1'].map((x) => roleOf(N, rt(N, x), rt(N, x).ifs.find((i) => i.seg === 't')!))).toEqual(['DR', 'BDR', 'DROTHER']);
    expect(nbrs(N, rt(N, 'r1')).length).toBe(4);
  });
  it('el DR no se quita aunque llegue uno mejor; hay que reiniciar', () => {
    const N = net({ cmds: [C.base] });
    conf(N, { r1: ['interface g0/2', 'ip ospf priority 100'] });
    const role = () => roleOf(N, rt(N, 'r1'), ifN(rt(N, 'r1'), 'Gi0/2')!);
    expect(role()).toBe('DROTHER');
    clearProc(N, 'r5');
    expect(role()).toBe('BDR');
    clearProc(N, 'r4');
    expect(role()).toBe('DR');
  });
  it('hello, área, clave, pasiva, MTU y router-id repetido', () => {
    const t = (c: Record<string, string[]>) => linkState(net({ cmds: [C.base, c] }), 'r1', 'r2', 'a');
    expect(t({}).st).toBe('full');
    expect(t({ r2: ['interface g0/0', 'ip ospf hello-interval 5'] })).toMatchObject({ st: 'none' });
    expect(t({ r2: ['interface g0/0', 'ip ospf 1 area 3'] }).why[0]).toContain('áreas distintas');
    expect(t({ r2: ['interface g0/0', 'ip ospf authentication message-digest', 'ip ospf message-digest-key 1 md5 umcc'] }).why[0]).toContain('autenticación');
    expect(t({ r2: ['router ospf 1', 'passive-interface g0/0'] }).why[0]).toContain('pasiva');
    expect(t({ r2: ['interface g0/0', 'ip mtu 1400'] }).st).toBe('exstart');
    const N = net({ cmds: [C.base] });
    conf(N, { r2: ['router ospf 1', 'router-id 1.1.1.1'] });
    expect(linkState(N, 'r1', 'r2', 'a').st).toBe('full');
    clearProc(N, 'r2');
    expect(linkState(N, 'r1', 'r2', 'a').why[0]).toContain('router-id');
    expect(reach(solve(N), 'profe', 'moodle')).toBe(false);
  });
  it('point-to-point en los dos lados funciona; en uno solo, no hay rutas por ahí', () => {
    const p = ['interface g0/0', 'ip ospf network point-to-point'];
    const N = net({ cmds: [C.base, C.ref, { r1: p, r2: p }] });
    expect(path(N, 'profe', 'moodle')).toBe('r2,r1');
    const M = net({ cmds: [C.base, C.ref, { r1: p }] });
    expect(linkState(M, 'r1', 'r2', 'a').st).toBe('full');
    expect(path(M, 'profe', 'moodle')).toBe('r2,r3,r1');
  });
});

describe('coste y caída', () => {
  it('con la referencia de fábrica, el cable de 100 cuesta igual que el de 1000', () => {
    const N = net({ cmds: [C.base] });
    expect(path(N, 'aula', 'profe')).toBe('r3,r2');
    conf(N, C.ref);
    expect(path(N, 'aula', 'profe')).toBe('r3,r1,r2');
    expect(code(N, 'r3', '10.34.20.15')).toBe('O 10.34.20.0/24 3');
  });
  it('si cae un cable, por el otro lado; en la troncal, a los 40 s', () => {
    const N = good();
    expect(cutLeg(N, 'a', true)).toBe(1);
    expect(path(N, 'profe', 'moodle')).toBe('r2,r3,r1');
    cutLeg(N, 'a', false);
    expect(path(N, 'profe', 'moodle')).toBe('r2,r1');
    expect(cutLeg(N, 't:r5', true)).toBe(40);
    expect(reach(solve(N), 'profe', 'sede')).toBe(false);
    expect(N.log.some((l) => l.r === 'r1' && l.m.includes('Dead timer'))).toBe(true);
  });
  it('dos caminos iguales se usan los dos', () => {
    const N = net({ cmds: [C.base, C.ref, { r2: ['interface f1/0', 'ip ospf cost 2'], r3: ['interface g0/0', 'ip ospf cost 1'] }] });
    const e = lookup(solve(N), 'r2', '10.34.10.21')!;
    expect(e.nh.length).toBe(2);
  });
  it('una estática olvidada gana a OSPF', () => {
    const N = good({ cmds: [{ r2: ['ip route 10.34.30.0 255.255.255.0 10.34.255.10'], r3: ['ip route 10.34.30.0 255.255.255.0 10.34.255.9'] }] });
    expect(trip(solve(N), 'profe', '10.34.30.20').res).toBe('loop');
  });
});

describe('el mapa y Dijkstra', () => {
  it('todos los de un área tienen el mismo mapa', () => {
    const K = solve(net({ cmds: [C.base] }));
    const db = (r: string) => JSON.stringify(lsdb(K, r, 0));
    for (const r of ['r2', 'r3', 'r4', 'r5', 'r6']) expect(db(r)).toBe(db('r1'));
  });
  it('al caer un cable sube el número de secuencia', () => {
    const N = net({ cmds: [C.base] });
    const s = () => lseq(N, solve(N).own.r3[0]);
    expect(s()).toBe('0x80000001');
    cutLeg(N, 'c', true);
    expect(s()).toBe('0x80000002');
  });
  it('los pasos llegan a todos y dan los costes de la tabla', () => {
    const K = solve(net({ cmds: [C.base, C.ref] }));
    const { steps } = spfSteps(K, 'r2', 0);
    expect(steps.map((s) => `${s.pick.id}:${s.pick.d}`).join(' ')).toBe('r2:0 r1:1 r3:2 r4:2 r5:2 r6:12');
  });
});

describe('áreas y salida', () => {
  it('todo el campus bien montado', () => {
    const N = good();
    const K = solve(N);
    expect(allInner(K)).toBe(true);
    for (const h of ['aula', 'profe', 'moodle', 'sede', 'wifi']) expect(reach(K, h, 'web')).toBe(true);
    expect(K.abr).toMatchObject({ r5: true, r1: false });
    expect(code(N, 'r2', '10.34.60.15')).toBe('O IA 10.34.60.0/23 13');
    expect(code(N, 'r6', '10.34.20.15')).toBe('O IA 10.34.20.0/24 13');
    expect(code(N, 'r6', '8.8.8.8')).toBe('O E2 0.0.0.0/0 1');
    expect(lookup(K, 'r5', '10.34.60.99')!.prefix).toBe(24);
    for (const l of ['a', 'b', 'c']) expect(allInner(after(N, l))).toBe(true);
  });
  it('áreas distintas en los dos lados: la sede se queda sola', () => {
    const N = net({ cmds: [C.base, { r6: C.area1.r6 }] });
    expect(linkState(N, 'r5', 'r6', 'd').st).toBe('none');
    conf(N, { r5: C.area1.r5 });
    expect(reach(solve(N), 'sede', 'profe')).toBe(true);
    expect(code(N, 'r2', '10.34.61.30')).toBe('O IA 10.34.61.0/24 4');
  });
  it('si cae Internet, la ruta por defecto desaparece de todos', () => {
    const N = good();
    cutLeg(N, 'isp', true);
    expect(code(N, 'r6', '8.8.8.8')).toBe(null);
    expect(trip(solve(N), 'aula', '93.184.215.14').go.at).toBe('r3');
  });
});

describe('el intruso', () => {
  it('se hace pasar por Moodle hasta que la interfaz es pasiva', () => {
    const N = net({ cmds: [C.base, C.ref], rogue: true });
    expect(trip(solve(N), 'profe', '10.34.30.20').res).toBe('hijack');
    conf(N, { r3: ['router ospf 1', 'passive-interface g0/1'] });
    expect(reach(solve(N), 'profe', 'moodle')).toBe(true);
  });
});

describe('la consola', () => {
  it('modos, abreviaturas, errores y salidas', () => {
    const N = net({ cmds: [C.base] });
    expect(ios(N, 'r1', 'conf t').mode).toBe('config');
    expect(ios(N, 'r1', 'int gi0/0').mode).toBe('if:Gi0/0');
    expect(ios(N, 'r1', 'router ospf 1').mode).toBe('router');
    expect(ios(N, 'r1', 'network 10.34.0.0 area 0').ok).toBe(false);
    expect(say(N, 'r1', 'network 10.35.0.0 255.255.0.0 area 0')).toContain('0.0.255.255');
    ios(N, 'r1', 'end');
    expect(say(N, 'r1', 'sh ip os nei')).toMatch(/5\.5\.5\.5 +1 +FULL\/DR/);
    expect(say(N, 'r1', 'show ip route')).toMatch(/O +10\.34\.20\.0\/24 \[110\/2\] via 10\.34\.255\.2, GigabitEthernet0\/0/);
    expect(say(N, 'r1', 'show ip ospf database')).toContain('Net Link States (Area 0)');
    expect(say(N, 'r1', 'ping 10.34.20.15')).toContain('!!!!!');
    expect(say(N, 'r2', 'traceroute 10.34.60.15').split('\n').length).toBe(5);
  });
  it('debug enseña qué no encaja', () => {
    const N = net({ cmds: [C.base, { r2: ['interface g0/0', 'ip ospf hello-interval 5'] }] });
    expect(say(N, 'r1', 'debug ip ospf hello')).toContain('Dead R 20 C 40, Hello R 5 C 10');
  });
});
