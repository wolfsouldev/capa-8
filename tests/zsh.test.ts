import { describe, it, expect } from 'vitest';
import { candidates, chain, common, ghost, grep, hostsIn, known, nearest, paint, parseHelp, unfold, type Ctx } from '../src/engine/term/zsh';

const zsh: Ctx = { mode: 'zsh', specs: [{ c: 'docker ps -a', d: 'los contenedores' }, { c: 'docker stop web', d: 'pararlo' }, { c: 'nc -vz IP PUERTO', d: 'probar' }], base: true, hosts: [{ v: '10.34.1.10', d: '' }] };
const ios: Ctx = { mode: 'ios', specs: [{ c: 'show ip route', d: 'rutas' }, { c: 'show ip ospf neighbor', d: 'vecinos' }, { c: 'show running-config', d: 'todo' }, { c: 'configure terminal', d: 'configurar' }], base: false, hosts: [] };
const vs = (l: string, x: Ctx = zsh) => candidates(l, x).items.map((c) => c.v);

describe('aprender del help', () => {
  it('separa orden y explicación', () => {
    expect(parseHelp([[['Órdenes:', 'mute']], [['  ip a   ', 'key'], ['mi IP', 'mute']]])).toEqual([{ c: 'ip a', d: 'mi IP' }]);
    expect(parseHelp([[['show vlan    las VLAN']]])).toEqual([{ c: 'show vlan', d: 'las VLAN' }]);
  });
  it('desdobla varias en una', () => {
    expect(unfold('ip a / ip r')).toEqual(['ip a', 'ip r']);
    expect(unfold('docker stop | start | rm -f web')).toEqual(['docker stop', 'docker start', 'docker rm -f web']);
    expect(unfold('ip link set eth0 up|down')).toEqual(['ip link set eth0 up', 'ip link set eth0 down']);
    expect(unfold('show running-config | include nat')).toEqual(['show running-config | include nat']);
  });
});

describe('completar', () => {
  it('órdenes, subórdenes y archivos', () => {
    expect(vs('nsl')).toEqual(['nslookup']);
    expect(vs('ip ro')).toEqual(['route']);
    expect(vs('cat /etc/h')).toEqual(['/etc/hosts', '/etc/hostname']);
    expect(vs('docker ')).toEqual(['ps', 'stop']);
    expect(vs('sudo ip link set eth0 ')).toEqual(['up', 'down']);
  });
  it('direcciones y puertos donde tocan', () => {
    expect(vs('ping 10')).toEqual(['10.34.1.10']);
    expect(vs('nc -vz 10.34.1.10 4')).toEqual(['443']);
    expect(candidates('ip route add default via ', zsh).hint).toBe('ip');
  });
  it('detrás de una tubería o de &&', () => {
    expect(vs('ip a | g')).toEqual(['grep']);
    expect(vs('ip a && pin')).toEqual(['ping']);
  });
  it('en un Cisco entiende abreviaturas', () => {
    expect(vs('sh ip ', ios)).toEqual(['route', 'ospf']);
    expect(vs('do show run', ios)).toEqual(['running-config']);
    expect(vs('pin', ios)).toEqual([]);
  });
  it('prefijo común', () => expect(common(['traceroute', 'tracepath'])).toBe('trace'));
});

describe('sugerir y colorear', () => {
  it('primero el historial', () => {
    expect(ghost('ping', ['ping -c 4 10.0.0.1', 'ping umcc.cu'], [], zsh)).toBe(' umcc.cu');
    expect(ghost('docker p', [], [], zsh)).toBe('s -a');
    expect(ghost('', ['ip a'], [], zsh)).toBe('');
  });
  it('distingue lo que existe de lo que no', () => {
    const t = (l: string) => paint(l, zsh).filter(([x]) => x.trim());
    expect(t('sudo ip a')[1]).toEqual(['ip', 'cmd']);
    expect(t('pin')[0]).toEqual(['pin', '']);
    expect(t('pingg 1.1.1.1')).toEqual([['pingg', 'bad'], ['1.1.1.1', 'val']]);
    expect(t('ip a | grep "eth0"').map((x) => x[1])).toEqual(['cmd', '', 'op', 'cmd', 'str']);
    expect(paint('a  b', zsh).map((x) => x[0]).join('')).toBe('a  b');
  });
  it('dedazos', () => {
    expect(nearest('pign', zsh)).toBe('ping');
    expect(nearest('xyzxyz', zsh)).toBeNull();
    expect(known(ios).map((c) => c.v)).toEqual(['show', 'configure']);
  });
});

describe('tuberías y cadenas', () => {
  it('grep filtra y marca aunque el texto esté partido', () => {
    const r = grep([[['inet ', 'mute'], ['10.0.0.1', 'val']], [['nada']]], 't 10');
    expect(r).toHaveLength(1);
    expect(r[0].find((s) => s[1] === 'hit')![0]).toBe('t 10');
    expect(r[0].map((s) => s[0]).join('')).toBe('inet 10.0.0.1');
    expect(grep([[['UP']], [['down']]], 'up', '-i')).toHaveLength(1);
    expect(grep([[['UP']], [['down']]], 'UP', '-v')).toHaveLength(1);
  });
  it('separa órdenes sin romper comillas', () => {
    expect(chain('ip a && echo "a; b"; ip r')).toEqual([{ c: 'ip a', and: false }, { c: 'echo "a; b"', and: true }, { c: 'ip r', and: false }]);
  });
  it('recoge direcciones útiles', () => expect(hostsIn('inet 10.34.1.20/24 brd 10.34.1.255 gw 10.34.1.1 notas.umcc.lab 255.255.255.0')).toEqual(['10.34.1.20', '10.34.1.1', 'notas.umcc.lab']));
});
