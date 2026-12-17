import { describe, it, expect } from 'vitest';
import { dhcpFlow, renewFlow, releaseFlow, tick, pickIp, excluded, poolSize, clock, dur, type DScene } from '../src/engine/dhcp';
import { school, HOUR, SRV_IP } from '../src/labs/dhcp/scene';

const h = (sc: DScene, id: string) => sc.hosts.find((x) => x.id === id)!;
const types = (f: { msgs: { t: string }[] }) => f.msgs.map((m) => m.t);

describe('DORA', () => {
  it('PC-A recibe IP, máscara, gateway y DNS en cuatro mensajes', () => {
    const sc = school();
    const f = dhcpFlow(sc, 'pc-a');
    expect(f.res).toBe('bound');
    expect(types(f)).toEqual(['DISCOVER', 'OFFER', 'REQUEST', 'ACK']);
    const a = h(f.sc, 'pc-a');
    expect(a.ip).toBe('192.168.10.100');
    expect(a.prefix).toBe(24);
    expect(a.gw).toBe('192.168.10.1');
    expect(a.dns).toEqual([SRV_IP]);
    expect(a.lease?.secs).toBe(8 * HOUR);
    const [d, o] = f.msgs;
    expect([d.sip, d.dip, d.dmac, d.sport, d.dport]).toEqual(['0.0.0.0', '255.255.255.255', 'ff:ff:ff:ff:ff:ff', 68, 67]);
    expect(o.yiaddr).toBe('192.168.10.100');
    expect(o.opts.find(([k]) => k.startsWith('3 '))?.[1]).toBe('192.168.10.1');
    expect(f.sc.binds.srv.find((b) => b.ip === '192.168.10.100')?.state).toBe('bound');
    expect(f.sc.log.srv.some((l) => l.includes('DHCPACK on 192.168.10.100'))).toBe(true);
  });
  it('el siguiente recibe la siguiente IP libre, y Windows pide la respuesta en broadcast', () => {
    const f = dhcpFlow(school({ bound: ['pc-a'] }), 'pc-b');
    expect(h(f.sc, 'pc-b').ip).toBe('192.168.10.101');
    expect(f.msgs[1].dip).toBe('255.255.255.255');
  });
  it('sin servidor: Linux se queda sin IP y Windows usa APIPA', () => {
    const sc = school({ srv: { on: false } });
    expect(dhcpFlow(sc, 'pc-a').res).toBe('none');
    const f = dhcpFlow(sc, 'pc-b');
    expect(f.res).toBe('apipa');
    expect(h(f.sc, 'pc-b').ip).toMatch(/^169\.254\./);
    expect(h(f.sc, 'pc-b').prefix).toBe(16);
  });
  it('una IP fija dentro del rango provoca DECLINE y el cliente coge otra', () => {
    const f = dhcpFlow(school({ imp: { ip: '192.168.10.100' } }), 'pc-a');
    expect(f.declined).toEqual(['192.168.10.100']);
    expect(types(f)).toContain('DECLINE');
    expect(h(f.sc, 'pc-a').ip).toBe('192.168.10.101');
    expect(f.sc.binds.srv.find((b) => b.ip === '192.168.10.100')?.state).toBe('declined');
  });
  it('excluir la IP fija evita el conflicto', () => {
    const f = dhcpFlow(school({ imp: { ip: '192.168.10.100' }, aula: { excl: ['192.168.10.100'] } }), 'pc-a');
    expect(f.declined).toEqual([]);
    expect(h(f.sc, 'pc-a').ip).toBe('192.168.10.101');
  });
  it('una reserva da siempre la misma IP a esa MAC, aunque esté fuera del rango', () => {
    const sc = school({ imp: { mode: 'dhcp', ip: undefined } });
    const mac = h(sc, 'imp').mac;
    sc.hosts.find((x) => x.id === 'srv')!.srv!.scopes[0].res.push({ mac, ip: '192.168.10.250', name: 'impresora' });
    const f = dhcpFlow(sc, 'imp');
    expect(h(f.sc, 'imp').ip).toBe('192.168.10.250');
  });
  it('el ámbito agotado no ofrece nada', () => {
    const f = dhcpFlow(school({ aula: { to: '192.168.10.101' }, bound: ['pc-a', 'pc-b'] }), 'lap');
    expect(f.res).toBe('apipa');
    expect(f.sc.log.srv.some((l) => l.includes('no free leases'))).toBe(true);
  });
  it('el servicio parado no contesta', () => {
    expect(dhcpFlow(school({ srv: { on: false } }), 'pc-a').res).toBe('none');
  });
});

describe('relay', () => {
  it('sin ip helper-address el laboratorio no recibe IP', () => {
    const f = dhcpFlow(school({ helper: '' }), 'pc-l1');
    expect(f.res).toBe('none');
    expect(f.relay).toBe(false);
  });
  it('con relay el servidor elige el ámbito del laboratorio por giaddr', () => {
    const f = dhcpFlow(school(), 'pc-l1');
    expect(f.res).toBe('bound');
    expect(f.relay).toBe(true);
    expect(h(f.sc, 'pc-l1').ip).toBe('192.168.20.100');
    expect(h(f.sc, 'pc-l1').gw).toBe('192.168.20.1');
    const fw = f.msgs.find((m) => m.t === 'DISCOVER' && m.leg === 'relay')!;
    expect([fw.sip, fw.dip, fw.giaddr, fw.sport, fw.dport]).toEqual(['192.168.10.1', SRV_IP, '192.168.20.1', 67, 67]);
    expect(f.sc.log.srv.some((l) => l.includes('via 192.168.20.1'))).toBe(true);
  });
  it('relay hacia una IP sin servidor no sirve', () => {
    expect(dhcpFlow(school({ helper: '192.168.10.9' }), 'pc-l1').res).toBe('none');
  });
  it('sin ámbito para la red del laboratorio no hay oferta', () => {
    const f = dhcpFlow(school({ lab: { on: false } }), 'pc-l1');
    expect(f.res).toBe('none');
    expect(f.sc.log.srv.some((l) => l.includes('unknown network segment'))).toBe(true);
  });
  it('el portátil que cambia de red recibe NAK y pide IP nueva', () => {
    let sc = dhcpFlow(school(), 'lap').sc;
    expect(h(sc, 'lap').ip).toBe('192.168.10.100');
    const lap = sc.hosts.find((x) => x.id === 'lap')!;
    lap.seg = 'lab';
    const f = dhcpFlow(sc, 'lap');
    expect(f.nak).toBe(true);
    expect(types(f).slice(0, 4)).toEqual(['REQUEST', 'REQUEST', 'NAK', 'NAK']);
    expect(h(f.sc, 'lap').ip).toBe('192.168.20.100');
  });
});

describe('servidor pirata', () => {
  it('el router WiFi contesta antes y PC-A se queda con su red', () => {
    const f = dhcpFlow(school({ rogue: true }), 'pc-a');
    expect(f.offers.length).toBe(2);
    expect(f.srv).toBe('wifi');
    expect(h(f.sc, 'pc-a').ip).toBe('192.168.0.100');
    expect(h(f.sc, 'pc-a').gw).toBe('192.168.0.1');
    expect(f.sc.binds.srv.some((b) => b.state === 'offered')).toBe(false);
  });
  it('con DHCP snooping el switch tira su oferta', () => {
    const f = dhcpFlow(school({ rogue: true, snoop: true }), 'pc-a');
    expect(f.dropped).toEqual(['wifi']);
    expect(f.srv).toBe('srv');
    expect(h(f.sc, 'pc-a').ip).toBe('192.168.10.100');
  });
});

describe('concesión', () => {
  it('pedir otra vez con la concesión viva: REQUEST y ACK', () => {
    const f = dhcpFlow(school({ bound: ['pc-a'] }), 'pc-a');
    expect(f.res).toBe('renewed');
    expect(types(f)).toEqual(['REQUEST', 'ACK']);
  });
  it('a la mitad renueva por unicast', () => {
    const { sc, evs } = tick(school({ bound: ['pc-a'] }), 4 * HOUR);
    expect(evs.map((e) => e.k)).toEqual(['renew']);
    const m = evs[0].flow!.msgs[0];
    expect([m.t, m.sip, m.dip, m.ciaddr, m.leg]).toEqual(['REQUEST', '192.168.10.100', SRV_IP, '192.168.10.100', 'unicast']);
    expect(h(sc, 'pc-a').lease!.at).toBe(4 * HOUR);
  });
  it('con el servidor caído: falla T1, falla T2 y al final caduca', () => {
    const sc0 = school({ bound: ['pc-a', 'pc-b'] });
    sc0.hosts.find((x) => x.id === 'srv')!.on = false;
    const r1 = tick(sc0, 5 * HOUR);
    expect(r1.evs.map((e) => e.k)).toEqual(['renew-fail', 'renew-fail']);
    expect(h(r1.sc, 'pc-a').ip).toBe('192.168.10.100');
    const r2 = tick(r1.sc, 3 * HOUR);
    expect(r2.evs.map((e) => e.k)).toEqual(['rebind-fail', 'rebind-fail', 'expire', 'expire']);
    expect(h(r2.sc, 'pc-a').ip).toBeUndefined();
    expect(h(r2.sc, 'pc-b').ip).toMatch(/^169\.254\./);
  });
  it('la renovación recoge un gateway nuevo del ámbito', () => {
    const sc = school({ bound: ['pc-a'] });
    sc.hosts.find((x) => x.id === 'srv')!.srv!.scopes[0].gw = '192.168.10.254';
    const f = renewFlow(sc, 'pc-a');
    expect(f.res).toBe('renewed');
    expect(h(f.sc, 'pc-a').gw).toBe('192.168.10.254');
  });
  it('una reserva nueva hace que la renovación reciba NAK', () => {
    const sc = school({ bound: ['pc-a'] });
    sc.hosts.find((x) => x.id === 'srv')!.srv!.scopes[0].res.push({ mac: h(sc, 'pc-a').mac, ip: '192.168.10.20' });
    const f = renewFlow(sc, 'pc-a');
    expect(f.res).toBe('nak');
    expect(dhcpFlow(f.sc, 'pc-a').ip).toBe('192.168.10.20');
  });
  it('RELEASE libera la IP y al volver recibe la misma', () => {
    const f = releaseFlow(school({ bound: ['pc-a'] }), 'pc-a');
    expect(f.res).toBe('released');
    expect(h(f.sc, 'pc-a').ip).toBeUndefined();
    expect(f.sc.binds.srv[0].state).toBe('free');
    expect(dhcpFlow(f.sc, 'pc-a').ip).toBe('192.168.10.100');
  });
  it('no toca la escena que recibe', () => {
    const sc = school();
    const before = JSON.stringify(sc);
    dhcpFlow(sc, 'pc-a');
    tick(sc, 10 * HOUR);
    expect(JSON.stringify(sc)).toBe(before);
  });
});

describe('utilidades', () => {
  it('rangos, exclusiones, reloj y duraciones', () => {
    const s = school().hosts[0].srv!.scopes[0];
    expect(poolSize(s)).toBe(100);
    expect(excluded({ ...s, excl: ['192.168.10.100-192.168.10.110'] }, '192.168.10.105')).toBe(true);
    expect(pickIp(school(), 'srv', { ...s, excl: ['192.168.10.100-192.168.10.102'] }, 'aa:aa:aa:aa:aa:aa')?.ip).toBe('192.168.10.103');
    expect(clock(0)).toBe('lun 08:00');
    expect(clock(17 * HOUR)).toBe('mar 01:00');
    expect(dur(8 * HOUR)).toBe('8 h');
    expect(dur(3 * HOUR + 30 * 60)).toBe('3 h 30 min');
  });
});
