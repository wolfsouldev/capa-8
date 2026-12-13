import { describe, it, expect } from 'vitest';
import { stages, frame, rows, want, trayFor, puzzleOk, faultSpec, FAULT_LAYER, ADDR, CLASSIFY } from '../src/engine/layers';
import { SimNet } from '../src/engine/term/net';
import { exec } from '../src/engine/term/shell';

const val = (h: { fields: [string, string][] }, k: string) => h.fields.find((f) => f[0] === k)?.[1];
const text = (r: ReturnType<typeof exec>) => r.chunks.flatMap((c) => c.lines.map((l) => l.map((s) => s[0]).join(''))).join('\n');

describe('pilas', () => {
  it('TCP/IP tiene 5 filas en el dibujo y OSI 7', () => {
    expect(rows('tcpip').map((r) => r.n)).toEqual([7, 4, 3, 2, 1]);
    expect(rows('osi')).toHaveLength(7);
  });
});

describe('encapsulación', () => {
  it('la trama web lleva ETH, IP, TCP, HTTP y FCS en orden', () => {
    expect(frame('web', 'lan').map((h) => h.id)).toEqual(['eth', 'ip', 'tcp', 'http', 'fcs']);
    expect(frame('dns', 'lan').map((h) => h.id)).toEqual(['eth', 'ip', 'udp', 'dns', 'fcs']);
    expect(frame('ping', 'lan').map((h) => h.id)).toEqual(['eth', 'ip', 'icmp', 'fcs']);
  });
  it('el router cambia las MAC y resta 1 al TTL, pero no toca las IP', () => {
    const a = frame('web', 'lan'), b = frame('web', 'srv');
    expect(val(a[0], 'MAC destino')).toBe(ADDR.rtIn.mac);
    expect(val(b[0], 'MAC destino')).toBe(ADDR.srv.mac);
    expect(val(a[1], 'IP destino')).toBe(val(b[1], 'IP destino'));
    expect(val(a[1], 'TTL')).toBe('64');
    expect(val(b[1], 'TTL')).toBe('63');
  });
  it('las etapas bajan por el PC, pasan por switch y router y suben en el servidor', () => {
    const s = stages('web', 'tcpip');
    expect(s[0]).toMatchObject({ dev: 'pc', n: 7, pdu: 'datos' });
    expect(s.filter((x) => x.dev === 'pc').map((x) => x.n)).toEqual([7, 4, 3, 2, 1]);
    expect(Math.max(...s.filter((x) => x.dev === 'sw').map((x) => x.n))).toBe(2);
    expect(Math.max(...s.filter((x) => x.dev === 'rt').map((x) => x.n))).toBe(3);
    expect(s[s.length - 1]).toMatchObject({ dev: 'srv', n: 7 });
    expect(s.find((x) => x.dev === 'pc' && x.n === 4)!.hdrs.map((h) => h.id)).toEqual(['tcp', 'http']);
  });
  it('OSI pasa por presentación y sesión', () => {
    expect(stages('web', 'osi').filter((x) => x.dev === 'pc').map((x) => x.n)).toEqual([7, 6, 5, 4, 3, 2, 1]);
  });
  it('ping no lleva cabecera de transporte y termina en la capa 3 del servidor', () => {
    const s = stages('ping', 'tcpip');
    expect(s.flatMap((x) => x.hdrs.map((h) => h.id))).not.toContain('tcp');
    expect(s[s.length - 1]).toMatchObject({ dev: 'srv', n: 3 });
    expect(s[0].hdrs.map((h) => h.id)).toEqual(['icmp']);
  });
});

describe('puzzle', () => {
  it('orden correcto y señuelos', () => {
    expect(puzzleOk('web', want('web'))).toBe(true);
    expect(puzzleOk('web', ['ip', 'eth', 'tcp', 'http', 'fcs'])).toBe(false);
    const t = trayFor('ping', true);
    expect(t).toContain('tcp');
    expect(t.length).toBeGreaterThan(4);
    expect([...trayFor('web')].sort()).toEqual([...want('web')].sort());
  });
  it('clasificación: los dispositivos van a su capa', () => {
    expect(CLASSIFY.Switch.layer).toBe(2);
    expect(CLASSIFY.Router.layer).toBe(3);
    expect(CLASSIFY.Hub.layer).toBe(1);
  });
});

describe('averías', () => {
  const run = (f: Parameters<typeof faultSpec>[0], cmd: string) => exec(cmd, new SimNet(faultSpec(f)));
  it('sin avería la intranet responde', () => {
    expect(text(run('none', 'curl -I http://intranet'))).toContain('200 OK');
  });
  it('capa 1: NO-CARRIER', () => {
    expect(text(run('cable', 'ip link'))).toContain('NO-CARRIER');
    expect(FAULT_LAYER.cable).toBe(1);
  });
  it('capa 2: hay enlace pero el ARP con el gateway falla', () => {
    expect(text(run('vlan', 'ip link'))).toContain('LOWER_UP');
    expect(text(run('vlan', 'ip neigh'))).toContain('FAILED');
    expect(run('vlan', 'ping -c 1 192.168.10.1').ok).toBe(false);
  });
  it('capa 3: IP de otra red, sin ruta por defecto', () => {
    expect(text(run('ip', 'ip a'))).toContain('192.168.1.23/24');
    expect(text(run('ip', 'ip route'))).not.toContain('default');
    expect(text(run('ip', 'ping -c 1 192.168.10.1'))).toContain('Network is unreachable');
  });
  it('capa 4: ping va, el puerto 80 no contesta', () => {
    expect(run('port', 'ping -c 1 intranet').ok).toBe(true);
    expect(text(run('port', 'nc -zv intranet 80'))).toContain('timed out');
  });
  it('capa 7: DNS caído, la IP sí responde', () => {
    expect(text(run('dns', 'nslookup intranet'))).toContain('SERVFAIL');
    expect(run('dns', 'ping -c 1 192.168.10.10').ok).toBe(true);
  });
  it('capa 7: la web da 500', () => {
    expect(text(run('http', 'curl -I http://intranet'))).toContain('500 Internal Server Error');
    expect(text(run('http', 'nc -zv intranet 80'))).toContain('succeeded');
  });
});
