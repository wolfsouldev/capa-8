import { describe, it, expect } from 'vitest';
import { connect, send, big, close, reset, udp, tick, sockets, scan, exposed, fwEval, listener, stopSvc, clock, ms, hostOf, type TScene } from '../src/engine/tcp';
import { escuela, SRV_IP, PCA_IP } from '../src/labs/tcp/scene';

const flags = (sc: TScene, id: number) => sc.conns.find((c) => c.id === id)!.segs.map((s) => (s.lost ? '✕' : '') + (s.proto === 'icmp' ? 'ICMP' : s.flags.join(',') || 'UDP'));

describe('tcp: conectar', () => {
  it('saludo en tres pasos y ESTABLISHED', () => {
    const f = connect(escuela(), 'pc-a', SRV_IP, 80);
    expect(f.res).toBe('ok');
    expect(flags(f.sc, f.conn.id)).toEqual(['SYN', 'SYN,ACK', 'ACK']);
    const [a, b, c] = f.conn.segs;
    expect([a.seq, b.seq, b.ack, c.seq, c.ack]).toEqual([0, 0, 1, 1, 1]);
    expect(f.conn.cs).toBe('ESTABLISHED');
    expect(f.conn.ss).toBe('ESTABLISHED');
    expect(a.dport).toBe(80);
    expect(a.sport).toBeGreaterThanOrEqual(32768);
    expect(f.conn.svc).toBe('nginx');
  });
  it('nadie escucha: RST y rechazada', () => {
    const f = connect(escuela(), 'pc-a', SRV_IP, 8080);
    expect(f.res).toBe('refused');
    expect(flags(f.sc, f.conn.id)).toEqual(['SYN', 'RST,ACK']);
  });
  it('Windows reintenta tres veces ante un RST', () => {
    const f = connect(escuela(), 'pc-b', SRV_IP, 8080);
    expect(f.res).toBe('refused');
    expect(flags(f.sc, f.conn.id)).toEqual(['SYN', 'RST,ACK', 'SYN', 'RST,ACK', 'SYN', 'RST,ACK']);
  });
  it('mariadb en 127.0.0.1: rechaza desde la red, acepta desde el propio servidor', () => {
    const sc = escuela();
    expect(connect(sc, 'pc-a', SRV_IP, 3306).res).toBe('refused');
    expect(connect(sc, 'srv', '127.0.0.1', 3306).res).toBe('ok');
    expect(connect(sc, 'srv', SRV_IP, 3306).res).toBe('refused');
    const sc2 = escuela({ svc: { mariadb: { addr: '0.0.0.0' } } });
    expect(connect(sc2, 'pc-a', SRV_IP, 3306).res).toBe('ok');
  });
  it('el servidor habla primero en SSH', () => {
    const f = connect(escuela(), 'pc-a', SRV_IP, 22);
    expect(flags(f.sc, f.conn.id)).toEqual(['SYN', 'SYN,ACK', 'ACK', 'PSH,ACK', 'ACK']);
    expect(f.conn.segs[4].ack).toBe(1 + f.conn.segs[3].len);
  });
  it('cortafuegos: descartar da timeout; rechazar da RST', () => {
    const sc = escuela({ fw: { on: true, def: 'drop' }, rules: [{ act: 'allow', proto: 'tcp', port: 22 }, { act: 'reject', proto: 'tcp', port: 443 }] });
    expect(connect(sc, 'pc-a', SRV_IP, 22).res).toBe('ok');
    const d = connect(sc, 'pc-a', SRV_IP, 80);
    expect(d.res).toBe('timeout');
    expect(d.conn.segs.every((s) => s.lost && s.fw)).toBe(true);
    expect(d.conn.segs.length).toBe(4);
    expect(d.sc.log.at(-1)!.txt).toContain('UFW BLOCK');
    expect(connect(sc, 'pc-a', SRV_IP, 443).res).toBe('refused');
  });
  it('regla con origen: solo esa IP pasa', () => {
    const sc = escuela({ svc: { mariadb: { addr: '0.0.0.0' } }, fw: { on: true, def: 'drop' }, rules: [{ act: 'allow', proto: 'tcp', port: 3306, from: PCA_IP }] });
    expect(connect(sc, 'pc-a', SRV_IP, 3306).res).toBe('ok');
    expect(connect(sc, 'pc-b', SRV_IP, 3306).res).toBe('timeout');
    expect(fwEval(hostOf(sc, 'srv')!, 'tcp', 3306, '127.0.0.1').act).toBe('allow');
  });
  it('equipo apagado: no route to host', () => {
    expect(connect(escuela({ off: ['srv'] }), 'pc-a', SRV_IP, 80).res).toBe('unreach');
  });
  it('pérdidas en el saludo: se reenvía y conecta igual', () => {
    for (const lose of ['ida', 'vuelta', 'ack'] as const) {
      const f = connect(escuela(), 'pc-a', SRV_IP, 80, { lose });
      expect(f.res).toBe('ok');
      expect(f.conn.segs.some((s) => s.lost)).toBe(true);
      expect(f.conn.segs.some((s) => s.retx || s.dup)).toBe(true);
      expect(f.conn.cs).toBe('ESTABLISHED');
      expect(f.conn.ss).toBe('ESTABLISHED');
    }
  });
  it('puertos efímeros distintos para dos conexiones del mismo equipo', () => {
    const a = connect(escuela(), 'pc-a', SRV_IP, 80);
    const b = connect(a.sc, 'pc-a', SRV_IP, 80);
    expect(a.conn.cport).not.toBe(b.conn.cport);
    const w = connect(b.sc, 'pc-b', SRV_IP, 80);
    expect(w.conn.cport).toBeGreaterThanOrEqual(49152);
    expect(sockets(w.sc, 'srv').filter((s) => s.st === 'ESTABLISHED' && s.lport === 80).length).toBe(3);
  });
});

describe('tcp: datos', () => {
  it('petición y respuesta: ack = seq + len', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 80);
    const f = send(c.sc, c.conn.id);
    const [q, r, a] = f.conn.segs.slice(f.from);
    expect(q.seq).toBe(1);
    expect(r.ack).toBe(1 + q.len);
    expect(a.ack).toBe(r.seq + r.len);
    expect(f.sc.log.at(-1)!.txt).toContain('GET / HTTP/1.1');
  });
  it('se pierde la ida: retransmisión a los 200 ms con el mismo seq', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 80);
    const f = send(c.sc, c.conn.id, { lose: 'ida' });
    const s = f.conn.segs.slice(f.from);
    expect(s[0].lost).toBe(true);
    expect(s[1].retx).toBe(true);
    expect(s[1].seq).toBe(s[0].seq);
    expect(s[1].t - s[0].t).toBeCloseTo(200, 0);
  });
  it('se pierde el último ACK: el servidor repite y el cliente descarta el duplicado', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 80);
    const f = send(c.sc, c.conn.id, { lose: 'ack' });
    const s = f.conn.segs.slice(f.from);
    expect(s.map((x) => (x.lost ? 'L' : x.retx ? 'R' : x.dup ? 'D' : '.')).join('')).toBe('..LRD');
  });
  it('descarga: el seq cuenta bytes y un ACK cada dos segmentos', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 80);
    const f = big(c.sc, c.conn.id);
    const s = f.conn.segs.slice(f.from);
    const data = s.filter((x) => x.dir === 'sc');
    expect(data.length).toBe(5);
    expect(data[1].seq - data[0].seq).toBe(1448);
    const acks = s.filter((x) => x.dir === 'cs' && !x.len);
    expect(acks.at(-1)!.ack).toBe(data.at(-1)!.seq + data.at(-1)!.len);
  });
  it('descarga con un trozo perdido: tres ACK duplicados y retransmisión rápida', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 80);
    const f = big(c.sc, c.conn.id, { lose: 'vuelta' });
    const s = f.conn.segs.slice(f.from);
    const lost = s.find((x) => x.lost)!;
    const dupAcks = s.filter((x) => x.dir === 'cs' && !x.len && x.ack === lost.seq);
    expect(dupAcks.length).toBe(3);
    const rt = s.find((x) => x.retx)!;
    expect(rt.seq).toBe(lost.seq);
  });
});

describe('tcp: cierre', () => {
  it('FIN, ACK, FIN, ACK y TIME-WAIT en quien cierra', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 80);
    const f = close(c.sc, c.conn.id);
    expect(flags(f.sc, c.conn.id).slice(3)).toEqual(['FIN,ACK', 'ACK', 'FIN,ACK', 'ACK']);
    expect(f.conn.cs).toBe('TIME-WAIT');
    expect(f.conn.ss).toBe('CLOSED');
    expect(sockets(f.sc, 'pc-a').some((s) => s.st === 'TIME-WAIT')).toBe(true);
    const t = tick(f.sc, 60);
    expect(t.exp.length).toBe(1);
    expect(sockets(t.sc, 'pc-a').some((s) => s.st === 'TIME-WAIT')).toBe(false);
  });
  it('el servidor cierra: TIME-WAIT en el servidor', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 80);
    const f = close(c.sc, c.conn.id, 's');
    expect(f.conn.ss).toBe('TIME-WAIT');
    expect(sockets(f.sc, 'srv').some((s) => s.st === 'TIME-WAIT')).toBe(true);
  });
  it('RST corta en seco', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 22);
    const f = reset(c.sc, c.conn.id);
    expect(f.conn.cs).toBe('CLOSED');
    expect(f.conn.ss).toBe('CLOSED');
    expect(f.conn.segs.at(-1)!.flags).toContain('RST');
  });
  it('parar un servicio cierra sus conexiones desde el servidor', () => {
    const c = connect(escuela(), 'pc-a', SRV_IP, 80);
    const r = stopSvc(c.sc, 'srv', 'nginx');
    expect(r.closed).toEqual([c.conn.id]);
    expect(r.sc.conns[0].ss).toBe('TIME-WAIT');
    expect(connect(r.sc, 'pc-a', SRV_IP, 80).res).toBe('refused');
  });
});

describe('udp', () => {
  it('pregunta y respuesta, sin saludo', () => {
    const f = udp(escuela(), 'pc-a', SRV_IP, 53, { prog: 'dig' });
    expect(f.res).toBe('ok');
    expect(flags(f.sc, f.conn.id)).toEqual(['UDP', 'UDP']);
    expect(f.sc.log.at(-1)!.txt).toContain('query: escuela.lab');
  });
  it('nadie escucha: ICMP puerto inalcanzable', () => {
    const f = udp(escuela(), 'pc-a', SRV_IP, 9999);
    expect(f.res).toBe('icmp');
    expect(flags(f.sc, f.conn.id)).toEqual(['UDP', 'ICMP']);
  });
  it('perdido: es el programa el que repite', () => {
    const f = udp(escuela(), 'pc-a', SRV_IP, 53, { prog: 'dig', lose: 'ida' });
    expect(f.res).toBe('ok');
    const s = f.conn.segs;
    expect(s[0].lost).toBe(true);
    expect(s[1].t - s[0].t).toBe(5000);
  });
  it('cortafuegos que solo deja 53/tcp: UDP se agota y TCP pasa', () => {
    const sc = escuela({ fw: { on: true, def: 'drop' }, rules: [{ act: 'allow', proto: 'tcp', port: 53 }] });
    expect(udp(sc, 'pc-a', SRV_IP, 53).res).toBe('timeout');
    expect(connect(sc, 'pc-a', SRV_IP, 53).res).toBe('ok');
  });
});

describe('ss y nmap', () => {
  it('ss del servidor: escuchas TCP y UDP', () => {
    const s = sockets(escuela(), 'srv');
    expect(s.find((x) => x.lport === 3306)!.laddr).toBe('127.0.0.1');
    expect(s.filter((x) => x.st === 'UNCONN').map((x) => x.lport).sort()).toEqual([123, 53]);
  });
  it('nmap: abierto, cerrado y filtrado', () => {
    const sc = escuela({ fw: { on: true, def: 'allow' }, rules: [{ act: 'drop', proto: 'tcp', port: 22 }] });
    const r = Object.fromEntries(scan(sc, 'pc-b', SRV_IP, [22, 80, 3306, 8080], 'tcp').map((x) => [x.port, x.st]));
    expect(r).toEqual({ 22: 'filtered', 80: 'open', 3306: 'closed', 8080: 'closed' });
    expect(exposed(escuela({ add: ['telnet', 'redis'] }), 'pc-b', 'srv')).toEqual([22, 23, 53, 80, 443, 6379]);
  });
  it('listener: 127.0.0.1 no vale para la IP de la red', () => {
    const h = hostOf(escuela(), 'srv')!;
    expect(listener(h, 'tcp', 3306, SRV_IP).svc).toBeUndefined();
    expect(listener(h, 'tcp', 3306, SRV_IP).local?.id).toBe('mariadb');
  });
  it('reloj y milisegundos', () => {
    expect(clock(0)).toBe('lun 08:00:00');
    expect(clock(75)).toBe('lun 08:01:15');
    expect(ms(0.42)).toBe('0,42 ms');
    expect(ms(1000)).toBe('1 s');
    expect(ms(2500)).toBe('2,5 s');
  });
});
