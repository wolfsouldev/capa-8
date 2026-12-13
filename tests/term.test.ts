import { describe, it, expect } from 'vitest';
import { SimNet, demoSpec, netOf, bcastOf } from '../src/engine/term/net';
import { exec, complete } from '../src/engine/term/shell';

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

describe('ping', () => {
  it('a la puerta de enlace responde, 0% de pérdida', () => {
    const r = run('ping -c 3 192.168.10.1');
    expect(r.ok).toBe(true);
    const t = text(r);
    expect(t.match(/icmp_seq=/g)).toHaveLength(3);
    expect(t).toContain('3 packets transmitted, 3 received');
    expect(t).toContain('0% packet loss');
  });
  it('un equipo apagado de la LAN: Destination Host Unreachable', () => {
    const r = run('ping -c 2 192.168.10.30');
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('Destination Host Unreachable');
  });
  it('por nombre resuelve con DNS', () => {
    const t = text(run('ping -c 1 example.com'));
    expect(t).toContain('PING example.com (203.0.113.10)');
  });
  it('sin DNS: fallo de resolución, pero la IP sí responde', () => {
    const o = { dnsBroken: true };
    expect(text(run('ping -c 1 example.com', o))).toContain('Temporary failure in name resolution');
    expect(run('ping -c 1 8.8.8.8', o).ok).toBe(true);
  });
  it('sin gateway: Network is unreachable hacia fuera', () => {
    expect(text(run('ping -c 1 8.8.8.8', { gw: undefined }))).toContain('Network is unreachable');
  });
  it('sin Internet en el router: 100% de pérdida', () => {
    const r = run('ping -c 2 8.8.8.8', { internet: false });
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('100% packet loss');
  });
});

describe('DNS', () => {
  it('nslookup devuelve la IP', () => {
    const t = text(run('nslookup example.com'));
    expect(t).toContain('Server:\t\t192.168.10.1');
    expect(t).toContain('Address: 203.0.113.10');
    expect(t).toContain('Non-authoritative answer');
  });
  it('nombre corto con dominio de búsqueda', () => {
    expect(text(run('nslookup web'))).toContain('192.168.10.10');
  });
  it('NXDOMAIN', () => {
    const r = run('nslookup noexiste.example.com');
    expect(r.ok).toBe(false);
    expect(text(r)).toContain("server can't find noexiste.example.com: NXDOMAIN");
  });
  it('servidor DNS inalcanzable: timeout', () => {
    expect(text(run('nslookup example.com', { dns: ['192.168.10.99'] }))).toContain('no servers could be reached');
  });
  it('dig MX y +short', () => {
    expect(text(run('dig example.com MX'))).toContain('10 mail.example.com.');
    expect(text(run('dig +short example.com'))).toBe('203.0.113.10');
    expect(text(run('dig noexiste.lab'))).toContain('status: NXDOMAIN');
  });
  it('cat /etc/resolv.conf', () => {
    expect(text(run('cat /etc/resolv.conf'))).toContain('nameserver 192.168.10.1');
  });
});

describe('transporte y aplicación', () => {
  it('nc a un puerto abierto, cerrado y filtrado', () => {
    expect(text(run('nc -zv web 80'))).toContain('succeeded!');
    expect(text(run('nc -zv web 443'))).toContain('Connection refused');
    expect(text(run('nc -zv repo.example.org 22'))).toContain('timed out');
  });
  it('curl -I muestra el código HTTP', () => {
    expect(text(run('curl -I http://web'))).toContain('HTTP/1.1 200 OK');
    expect(text(run('curl -I http://example.com'))).toContain('301 Moved Permanently');
    expect(text(run('curl http://noexiste.example.com'))).toContain('Could not resolve host');
  });
  it('ss -tln lista los puertos en escucha', () => {
    const t = text(run('ss -tln'));
    expect(t).toContain('0.0.0.0:22');
    expect(t).not.toContain(':68');
  });
  it('traceroute enseña los saltos y termina en el destino', () => {
    const r = run('traceroute example.com');
    const t = text(r);
    expect(t).toContain('_gateway (192.168.10.1)');
    expect(t).toContain('* * *');
    expect(r.ok).toBe(true);
  });
});

describe('ethtool', () => {
  it('velocidad, dúplex y enlace', () => {
    const t = text(run('ethtool eth0'));
    expect(t).toContain('Speed: 1000Mb/s');
    expect(t).toContain('Duplex: Full');
    expect(t).toContain('Link detected: yes');
  });
  it('sin cable', () => {
    const t = text(run('ethtool eth0', { iface: { ...demoSpec().iface, carrier: false } }));
    expect(t).toContain('Speed: Unknown!');
    expect(t).toContain('Link detected: no');
  });
});

describe('shell', () => {
  it('orden desconocida', () => {
    const r = run('foo');
    expect(r.ok).toBe(false);
    expect(text(r)).toContain('foo: orden no encontrada');
  });
  it('ipconfig sugiere ip a', () => {
    expect(text(run('ipconfig'))).toContain('ip a');
  });
  it('clear', () => {
    expect(run('clear').clear).toBe(true);
  });
  it('autocompletado', () => {
    expect(complete('nsl')).toBe('nslookup ');
    expect(complete('ip ro')).toBe('ip route ');
    expect(complete('c')).toBe('c');
    expect(complete('tr')).toBe('trace');
  });
});
