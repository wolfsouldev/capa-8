import { describe, it, expect } from 'vitest';
import { send, probe, works, tick, addStatic, setPool, checkStatic, checkPool, aclPermits, xlRows, type NatNet } from '../src/engine/nat';
import { net, typical, POOL, PAT, ACL_AULAS, ACL_CAMPUS } from '../src/labs/nat/scene';

const web = (N: NatNet, from: string, o: { sport?: number } = {}) => send(N, { from, dst: '203.0.113.80', proto: 'tcp', dport: 443, ...o });
const home = (N: NatNet, dport: number, dst = '198.51.100.2') => probe(N, { from: 'casa', dst, proto: 'tcp', dport });

describe('sin NAT', () => {
  it('la petición llega, pero la respuesta a una IP privada se pierde en el ISP', () => {
    const N = net();
    const t = web(N, 'pc1');
    expect(t.res).toBe('timeout');
    expect(t.seen?.ip).toBe('10.34.10.11');
    expect(t.steps.some((s) => s.k === 'drop' && s.at === 'isp')).toBe(true);
  });
  it('desde Internet no se llega a una IP privada', () => {
    expect(probe(net(), { from: 'casa', dst: '10.34.1.10', proto: 'tcp', dport: 443 }).res).toBe('timeout');
  });
  it('dentro, de un aula a Moodle, funciona sin NAT', () => {
    expect(works(net(), { from: 'pc1', dst: '10.34.1.10', proto: 'tcp', dport: 443 })).toBe(true);
  });
});

describe('NAT estático', () => {
  it('1:1 para Moodle: sale como .3 y se le alcanza desde casa', () => {
    const N = net({ roles: true, statics: [{ local: '10.34.1.10', global: '198.51.100.3' }] });
    const t = send(N, { from: 'moodle', dst: '203.0.113.80', proto: 'tcp', dport: 443 });
    expect(t.res).toBe('ok');
    expect(t.seen?.ip).toBe('198.51.100.3');
    expect(home(N, 443, '198.51.100.3').res).toBe('ok');
    expect(home(N, 3306, '198.51.100.3').res).toBe('ok'); // 1:1 lo expone todo
  });
  it('sin marcar inside/outside no traduce nada', () => {
    const N = net({ statics: [{ local: '10.34.1.10', global: '198.51.100.3' }] });
    expect(home(N, 443, '198.51.100.3').res).toBe('timeout');
  });
  it('rechaza un 1:1 sobre la IP del router y un global fuera del bloque', () => {
    const N = net({ roles: true });
    expect(checkStatic(N, { local: '10.34.1.10', global: '198.51.100.2' })).toMatch(/redirección/);
    expect(checkStatic(N, { local: '10.34.1.10', global: '203.0.113.9' })).toMatch(/bloque/);
  });
});

describe('NAT dinámico y PAT', () => {
  it('pool sin overload: tres IP para tres equipos, el cuarto se queda fuera', () => {
    const N = net({ roles: true, acl: [ACL_AULAS], pools: [POOL], rule: { pool: 'PUBLICAS', overload: false } });
    const seen = ['pc1', 'pc2', 'pc3'].map((p) => web(N, p).seen?.ip);
    expect(new Set(seen).size).toBe(3);
    expect(web(N, 'pc4').res).toBe('exhausted');
    // la misma máquina reutiliza su IP
    expect(web(N, 'pc1').seen?.ip).toBe(seen[0]);
    // al caducar, se libera
    tick(N, 61);
    expect(web(N, 'pc4').res).toBe('ok');
  });
  it('PAT: los cuatro salen con la IP del router', () => {
    const N = typical();
    for (const p of ['pc1', 'pc2', 'pc3', 'pc4']) {
      const t = web(N, p);
      expect(t.res).toBe('ok');
      expect(t.seen?.ip).toBe('198.51.100.2');
    }
    expect(N.xl).toHaveLength(4);
  });
  it('PAT: dos equipos con el mismo puerto de origen; el segundo cambia de puerto', () => {
    const N = typical();
    const a = web(N, 'pc1', { sport: 50000 });
    const b = web(N, 'pc2', { sport: 50000 });
    expect(a.seen?.port).toBe(50000);
    expect(b.seen?.port).not.toBe(50000);
    expect(b.res).toBe('ok');
  });
  it('la ACL decide quién se traduce', () => {
    const N = net({ roles: true, acl: [ACL_AULAS], rule: PAT });
    expect(aclPermits(N, '10.34.1.10')).toBe(false);
    expect(send(N, { from: 'moodle', dst: '203.0.113.80', proto: 'tcp', dport: 443 }).res).toBe('timeout');
    N.acl.push(ACL_CAMPUS);
    expect(send(N, { from: 'moodle', dst: '203.0.113.80', proto: 'tcp', dport: 443 }).res).toBe('ok');
  });
  it('las entradas caducan: ping 60 s, dns 300 s', () => {
    const N = typical();
    send(N, { from: 'pc1', dst: '203.0.113.80', proto: 'icmp' });
    send(N, { from: 'pc1', dst: '203.0.113.53', proto: 'udp', dport: 53 });
    expect(N.xl).toHaveLength(2);
    tick(N, 61);
    expect(N.xl.map((x) => x.proto)).toEqual(['udp']);
    tick(N, 300);
    expect(N.xl).toHaveLength(0);
  });
  it('solo vuelve lo que alguien pidió', () => {
    const N = typical();
    const t = web(N, 'pc1', { sport: 50000 });
    expect(t.res).toBe('ok');
    expect(home(N, 50000).res).toBe('timeout');
  });
});

describe('redirección de puertos', () => {
  it('443 público a Moodle, y 2222 al 22', () => {
    const N = typical();
    expect(home(N, 443).res).toBe('timeout');
    addStatic(N, { proto: 'tcp', local: '10.34.1.10', lport: 443, global: '198.51.100.2', gport: 443 });
    addStatic(N, { proto: 'tcp', local: '10.34.1.10', lport: 22, global: '198.51.100.2', gport: 2222 });
    expect(home(N, 443).res).toBe('ok');
    expect(home(N, 2222).res).toBe('ok');
    expect(home(N, 22).res).toBe('timeout');
    expect(probe(N, { from: 'casa', dst: '198.51.100.2', proto: 'tcp', dport: 2222 }).seen?.port).toBe(probe(N, { from: 'casa', dst: '198.51.100.2', proto: 'tcp', dport: 2222 }).h0.sp);
    // los PC siguen saliendo
    expect(web(N, 'pc1').res).toBe('ok');
  });
  it('sin hairpin: desde dentro, la IP pública no sirve', () => {
    const N = typical({ statics: [{ proto: 'tcp', local: '10.34.1.10', lport: 443, global: '198.51.100.2', gport: 443 }] });
    expect(probe(N, { from: 'pc1', dst: '198.51.100.2', proto: 'tcp', dport: 443 }).res).toBe('timeout');
    expect(works(N, { from: 'pc1', dst: '10.34.1.10', proto: 'tcp', dport: 443 })).toBe(true);
  });
  it('si G0/1 no es inside, la respuesta de Moodle sale sin traducir', () => {
    const N = typical({ roles: { g0: true, g2: true }, statics: [{ proto: 'tcp', local: '10.34.1.10', lport: 443, global: '198.51.100.2', gport: 443 }] });
    const t = home(N, 443);
    expect(t.res).toBe('timeout');
    expect(t.why).toMatch(/sin traducir|origen 10\.34/);
  });
});

describe('configuración y texto', () => {
  it('el pool no puede incluir la IP del router', () => {
    const N = net();
    expect(checkPool(N, { ...POOL, start: '198.51.100.2' })).toMatch(/router/);
    expect(setPool(N, POOL)).toBeNull();
  });
  it('show ip nat translations con un estático y una entrada PAT', () => {
    const N = typical({ statics: [{ local: '10.34.1.10', global: '198.51.100.3' }] });
    web(N, 'pc1', { sport: 50001 });
    expect(xlRows(N)).toEqual([
      ['---', '198.51.100.3', '10.34.1.10', '---', '---'],
      ['tcp', '198.51.100.2:50001', '10.34.10.11:50001', '203.0.113.80:443', '203.0.113.80:443'],
    ]);
    expect(PAT.overload).toBe(true);
  });
});

describe('los retos tienen solución', () => {
  const W = { dst: '203.0.113.80', proto: 'tcp' as const, dport: 443 };
  const fwd = (lp: number, gp: number, g = '198.51.100.2') => ({ proto: 'tcp' as const, local: '10.34.1.10', lport: lp, global: g, gport: gp });
  it('sin puertos de más: del 1:1 a dos redirecciones en la .3', () => {
    const N = net({ roles: true, acl: [ACL_AULAS], rule: PAT, statics: [{ local: '10.34.1.10', global: '198.51.100.3' }] });
    expect(home(N, 3306, '198.51.100.3').res).toBe('ok');
    N.statics = [];
    expect(addStatic(N, fwd(443, 443, '198.51.100.3'))).toBeNull();
    expect(addStatic(N, fwd(80, 80, '198.51.100.3'))).toBeNull();
    N.acl.push({ net: '10.34.1.0', wild: '0.0.0.255' });
    expect(home(N, 443, '198.51.100.3').res).toBe('ok');
    expect(home(N, 80, '198.51.100.3').res).toBe('ok');
    expect(home(N, 3306, '198.51.100.3').res).toBe('timeout');
    expect(works(N, { from: 'moodle', ...W })).toBe(true);
  });
  it('tres averías', () => {
    const N = net({ roles: { g0: true, g2: true }, acl: [{ net: '10.34.10.0', wild: '0.0.0.0' }], rule: PAT, statics: [fwd(8443, 443)] });
    expect(works(N, { from: 'pc1', ...W })).toBe(false);
    expect(home(N, 443).res).not.toBe('ok');
    N.ifs[1].role = 'inside';
    N.acl = [ACL_CAMPUS];
    N.statics = [fwd(443, 443)];
    expect(['pc1', 'pc2', 'pc3', 'pc4', 'moodle'].every((p) => works(N, { from: p, ...W }))).toBe(true);
    expect(home(N, 443).res).toBe('ok');
  });
  it('el pool justo: pool con overload y Moodle 1:1 en la .3', () => {
    const N = net({ roles: true, acl: [ACL_AULAS], pools: [POOL], rule: { pool: 'PUBLICAS', overload: true }, statics: [{ local: '10.34.1.10', global: '198.51.100.3' }] });
    const ts = ['pc1', 'pc2', 'pc3', 'pc4'].map((p) => send(N, { from: p, ...W }));
    expect(ts.every((t) => t.res === 'ok' && ['198.51.100.4', '198.51.100.5', '198.51.100.6'].includes(t.seen!.ip))).toBe(true);
    expect(probe(N, { from: 'moodle', ...W }).seen?.ip).toBe('198.51.100.3');
    expect(home(N, 443, '198.51.100.3').res).toBe('ok');
  });
  it('el borde completo', () => {
    const N = typical();
    [fwd(80, 80), fwd(443, 443), fwd(22, 2222)].forEach((s) => expect(addStatic(N, s)).toBeNull());
    expect(['pc1', 'moodle'].every((p) => probe(N, { from: p, ...W }).seen?.ip === '198.51.100.2')).toBe(true);
    expect([80, 443, 2222].every((p) => home(N, p).res === 'ok')).toBe(true);
    expect([22, 3306].every((p) => home(N, p).res !== 'ok')).toBe(true);
  });
});
