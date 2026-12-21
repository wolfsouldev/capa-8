import { describe, it, expect } from 'vitest';
import { rib, ping, reach, trace, lookup, egress, addRoute, delRoute, prefixOf, checkRoute, nodeOf, codeOf, ciscoCmd, NULL0 } from '../src/engine/rt';
import { net, route, BACKUP } from '../src/labs/rt/scene';

const nd = (N: ReturnType<typeof net>, id: string) => nodeOf(N, id)!;
const HOSTS = ['moodle', 'prof', 'lab1pc', 'lab2pc'];
const IPS: Record<string, string> = { moodle: '10.34.1.10', prof: '10.34.10.10', lab1pc: '10.34.20.10', lab2pc: '10.34.21.10', web: '203.0.113.80' };

describe('tabla de rutas', () => {
  it('sin estáticas: solo conectadas y locales', () => {
    const N = net();
    const R = rib(N, nd(N, 'nucleo'));
    expect(R.on.filter((e) => e.code === 'C')).toHaveLength(4);
    expect(R.on.filter((e) => e.code === 'L')).toHaveLength(4);
    expect(R.on.some((e) => e.code === 'S')).toBe(false);
  });
  it('una interfaz apagada se lleva su conectada y las estáticas que dependían de ella', () => {
    const N = net({ base: 'full', shut: ['nucleo:G0/2'] });
    const R = rib(N, nd(N, 'nucleo'));
    expect(R.on.some((e) => e.dst === '10.34.255.4')).toBe(false);
    expect(R.on.some((e) => e.dst === '10.34.20.0')).toBe(false);
    expect(R.off[0].why).toContain('no sabe llegar');
  });
  it('la ruta flotante entra solo cuando cae la principal', () => {
    const N = net({ base: 'full', add: BACKUP });
    const n = nd(N, 'nucleo');
    expect(lookup(N, n, '10.34.20.10')!.via).toBe('10.34.255.6');
    expect(rib(N, n).off.some((o) => o.why.startsWith('de reserva'))).toBe(true);
    N.segs.find((s) => s.id === 'nl')!.down = true;
    expect(lookup(N, n, '10.34.20.10')!.via).toBe('10.34.255.2');
    expect(reach(N, 'moodle', IPS.lab1pc)).toBe(true);
    expect(reach(N, 'lab2pc', IPS.web)).toBe(true);
  });
  it('prefijo más largo: /24 conectada antes que /23 Null0 antes que la ruta por defecto', () => {
    const N = net({ base: 'full', add: { labs: [route('10.34.20.0', 23, undefined, { dev: NULL0 })] } });
    const n = nd(N, 'labs');
    expect(lookup(N, n, '10.34.21.10')!.code).toBe('C');
    expect(lookup(N, n, '10.34.22.5')!.code).toBe('S');
    nd(N, 'labs').ifs.find((i) => i.name === 'G0/2')!.shut = true;
    expect(egress(N, n, '10.34.21.10')).toBe('null0');
  });
  it('máscaras y validación', () => {
    expect(prefixOf('255.255.254.0')).toBe(23);
    expect(prefixOf('255.0.255.0')).toBeNull();
    const N = net();
    expect(checkRoute(nd(N, 'nucleo'), { dst: '10.34.20.5', prefix: 23, via: '10.34.255.6' })).toContain('no es una dirección de red');
    expect(addRoute(nd(N, 'nucleo'), { dst: '10.34.20.0', prefix: 23, via: '10.34.255.6' })).toBeNull();
    expect(ciscoCmd(nd(N, 'nucleo').routes[0])).toBe('ip route 10.34.20.0 255.255.254.0 10.34.255.6');
    expect(delRoute(nd(N, 'nucleo'), { dst: '10.34.20.0', prefix: 23 })).toBe(1);
  });
});

describe('ping y traceroute', () => {
  it('sin rutas: R-Docentes no sabe llegar a Moodle y lo dice', () => {
    const N = net();
    const p = ping(N, 'prof', IPS.moodle);
    expect(p.res).toBe('unreach');
    expect(p.from).toBe('docentes');
  });
  it('ida sin vuelta: llega, pero la respuesta no vuelve', () => {
    const N = net({ add: { docentes: [route('10.34.1.0', 24, '10.34.255.1')] } });
    expect(ping(N, 'docentes', IPS.moodle).res).toBe('ok');
    const p = ping(N, 'prof', IPS.moodle);
    expect(p.res).toBe('timeout');
    expect(p.why).toContain('no tiene ruta de vuelta');
    addRoute(nd(N, 'nucleo'), route('10.34.10.0', 24, '10.34.255.2'));
    expect(ping(N, 'prof', IPS.moodle).res).toBe('ok');
  });
  it('la red completa: todos con todos e Internet', () => {
    for (const base of ['full', 'long'] as const) {
      const N = net({ base });
      for (const a of HOSTS) for (const b of HOSTS) if (a !== b) expect(reach(N, a, IPS[b]), `${base} ${a}→${b}`).toBe(true);
    }
    const N = net({ base: 'full' });
    for (const a of HOSTS) expect(reach(N, a, IPS.web)).toBe(true);
  });
  it('traceroute muestra los saltos con la IP de entrada', () => {
    const N = net({ base: 'full' });
    const t = trace(N, 'prof', IPS.lab2pc);
    expect(t.done).toBe(true);
    expect(t.lines.map((l) => l.ip)).toEqual(['10.34.10.1', '10.34.255.1', '10.34.255.6', '10.34.21.10']);
  });
  it('bucle: red que no existe entre la ruta por defecto y el resumen', () => {
    const N = net({ base: 'full' });
    const p = ping(N, 'prof', '10.34.99.9');
    expect(p.res).toBe('ttl');
    const t = trace(N, 'prof', '10.34.99.9', 8);
    expect(t.lines.slice(2, 6).map((l) => l.node)).toEqual(['borde', 'nucleo', 'borde', 'nucleo']);
    addRoute(nd(N, 'nucleo'), route('10.34.0.0', 16, undefined, { dev: NULL0 }));
    expect(ping(N, 'prof', '10.34.99.9').res).toBe('unreach');
    expect(reach(N, 'prof', IPS.web)).toBe(true);
    expect(reach(N, 'prof', IPS.lab1pc)).toBe(true);
  });
  it('si cae una LAN del resumen, sin Null0 hay bucle; con Null0, aviso', () => {
    const N = net({ base: 'full', shut: ['labs:G0/2'] });
    expect(ping(N, 'prof', IPS.lab2pc).res).toBe('ttl');
    addRoute(nd(N, 'labs'), route('10.34.20.0', 23, undefined, { dev: NULL0 }));
    expect(ping(N, 'prof', IPS.lab2pc).res).toBe('unreach');
  });
  it('sin la ruta de vuelta en R-Borde, traceroute a Internet se queda en asteriscos', () => {
    const N = net({ base: 'full', drop: ['borde:10.34.0.0/16'] });
    expect(reach(N, 'prof', IPS.web)).toBe(false);
    const t = trace(N, 'prof', IPS.web, 8);
    expect(t.lines[0].ip).toBe('10.34.10.1');
    expect(t.lines[2].ip).toBeNull();
  });
  it('la ruta S* se marca y la recursiva resuelve la interfaz', () => {
    const N = net({ base: 'full' });
    const e = lookup(N, nd(N, 'nucleo'), IPS.web)!;
    expect(codeOf(e)).toBe('S*');
    const eg = egress(N, nd(N, 'nucleo'), IPS.web);
    expect(eg !== 'null0' && eg?.dev).toBe('G0/3');
  });
});

describe('los retos tienen solución', () => {
  const all = (N: ReturnType<typeof net>) => HOSTS.every((a) => HOSTS.every((b) => a === b || reach(N, a, IPS[b]))) && HOSTS.every((a) => reach(N, a, IPS.web));
  it('la tabla más corta: siete rutas bastan', () => {
    const N = net();
    addRoute(nd(N, 'docentes'), route('0.0.0.0', 0, '10.34.255.1'));
    addRoute(nd(N, 'labs'), route('0.0.0.0', 0, '10.34.255.5'));
    addRoute(nd(N, 'nucleo'), route('10.34.10.0', 24, '10.34.255.2'));
    addRoute(nd(N, 'nucleo'), route('10.34.20.0', 23, '10.34.255.6'));
    addRoute(nd(N, 'nucleo'), route('0.0.0.0', 0, '10.34.255.10'));
    addRoute(nd(N, 'borde'), route('0.0.0.0', 0, '198.51.100.1'));
    expect(all(N)).toBe(false); // falta la vuelta del campus en R-Borde
    delRoute(nd(N, 'borde'), { dst: '0.0.0.0', prefix: 0 });
    addRoute(nd(N, 'borde'), route('10.34.0.0', 16, '10.34.255.9'));
    addRoute(nd(N, 'borde'), route('0.0.0.0', 0, '198.51.100.1'));
    expect(all(N)).toBe(true);
    expect(['docentes', 'labs', 'nucleo', 'borde'].reduce((a, id) => a + nd(N, id).routes.length, 0)).toBe(7);
  });
  it('tres averías: rotas de salida y arregladas', () => {
    const N = net({ base: 'full', drop: ['borde:10.34.0.0/16', 'nucleo:10.34.10.0/24'], add: { borde: [route('10.34.0.0', 16, '10.34.255.10')], nucleo: [route('10.34.10.0', 24, '10.34.255.6')] }, shut: ['labs:G0/2'] });
    expect(reach(N, 'prof', IPS.moodle)).toBe(false);
    expect(reach(N, 'lab2pc', IPS.moodle)).toBe(false);
    expect(reach(N, 'moodle', IPS.web)).toBe(false);
    delRoute(nd(N, 'borde'), { dst: '10.34.0.0', prefix: 16 });
    addRoute(nd(N, 'borde'), route('10.34.0.0', 16, '10.34.255.9'));
    delRoute(nd(N, 'nucleo'), { dst: '10.34.10.0', prefix: 24 });
    addRoute(nd(N, 'nucleo'), route('10.34.10.0', 24, '10.34.255.2'));
    nd(N, 'labs').ifs.find((i) => i.name === 'G0/2')!.shut = false;
    expect(all(N)).toBe(true);
  });
  it('lección 10: salto que no es vecino, ruta fuera; con el bueno, todo vuelve', () => {
    const N = net({ base: 'full', drop: ['labs:0.0.0.0/0'], add: { labs: [route('0.0.0.0', 0, '10.34.255.1')] } });
    expect(rib(N, nd(N, 'labs')).off).toHaveLength(1);
    expect(reach(N, 'prof', IPS.lab1pc)).toBe(false);
    delRoute(nd(N, 'labs'), { dst: '0.0.0.0', prefix: 0 });
    addRoute(nd(N, 'labs'), route('0.0.0.0', 0, '10.34.255.5'));
    expect(all(N)).toBe(true);
  });
  it('plan B: con el cable directo usa .6; cortado, la reserva', () => {
    const N = net({ base: 'full', add: BACKUP });
    expect(all(N)).toBe(true);
    expect(trace(N, 'moodle', IPS.lab1pc).lines.some((l) => l.ip === '10.34.255.6')).toBe(true);
    N.segs.find((s) => s.id === 'nl')!.down = true;
    expect(all(N)).toBe(true);
    expect(trace(N, 'moodle', IPS.lab1pc).lines.some((l) => l.ip === '10.34.255.14')).toBe(true);
  });
});

