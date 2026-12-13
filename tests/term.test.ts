import { describe, it, expect } from 'vitest';
import { SimNet, demoSpec, netOf, bcastOf } from '../src/engine/term/net';
import { exec } from '../src/engine/term/shell';

const text = (r: ReturnType<typeof exec>) => r.chunks.flatMap((c) => c.lines.map((l) => l.map((s) => s[0]).join(''))).join('\n');
const run = (line: string, over = {}) => exec(line, new SimNet(demoSpec(over)));

describe('utilidades IPv4', () => {
  it('red y broadcast', () => {
    expect(netOf('192.168.10.23', 24)).toBe('192.168.10.0');
    expect(bcastOf('192.168.10.23', 24)).toBe('192.168.10.255');
    expect(netOf('10.1.2.3', 8)).toBe('10.0.0.0');
  });
});

describe('ip', () => {
  it('ip a muestra lo, eth0, la IP y el estado UP', () => {
    const t = text(run('ip a'));
    expect(t).toContain('1: lo:');
    expect(t).toContain('2: eth0:');
    expect(t).toContain('inet 192.168.10.23/24 brd 192.168.10.255');
    expect(t).toContain('state UP');
    expect(t).toContain('LOWER_UP');
  });
  it('sin cable: NO-CARRIER y state DOWN', () => {
    const t = text(run('ip link show eth0', { iface: { ...demoSpec().iface, carrier: false } }));
    expect(t).toContain('NO-CARRIER');
    expect(t).toContain('state DOWN');
  });
  it('ip -br a, una línea por interfaz', () => {
    const t = text(run('ip -br a'));
    expect(t.split('\n')).toHaveLength(2);
    expect(t).toMatch(/eth0\s+UP\s+192\.168\.10\.23\/24/);
  });
  it('ip route muestra la puerta de enlace', () => {
    const t = text(run('ip route'));
    expect(t).toContain('default via 192.168.10.1 dev eth0');
    expect(t).toContain('192.168.10.0/24 dev eth0');
  });
  it('objeto desconocido', () => {
    expect(run('ip foo').ok).toBe(false);
  });
  it('sudo ip link set eth0 down apaga la interfaz', () => {
    const n = new SimNet(demoSpec());
    exec('sudo ip link set eth0 down', n);
    expect(text(exec('ip link', n))).toContain('state DOWN');
    expect(exec('ping -c 1 192.168.10.1', n).ok).toBe(false);
  });
});
