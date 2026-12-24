import { describe, it, expect } from 'vitest';
import { decide, reach, probe, ios, wmatch, wnorm, W, showAcls, runCfg, aclOf, send, type AclNet, type IosOut } from '../src/engine/acl';
import { net, conf, good, P } from '../src/labs/acl/scene';

const C = (cmds: string[]) => net({ cmds });
const run = (Nn: AclNet, lines: string[], mode = 'exec') => {
  let m = mode;
  const outs: IosOut[] = [];
  for (const l of lines) {
    const r = ios(Nn, l, m);
    outs.push(r);
    m = r.mode;
  }
  return { outs, mode: m };
};

describe('wildcards', () => {
  it('los ceros tienen que coincidir, los unos dan igual', () => {
    expect(wmatch(W('10.34.10.0', '0.0.0.255'), '10.34.10.140')).toBe(true);
    expect(wmatch(W('10.34.10.0', '0.0.0.127'), '10.34.10.140')).toBe(false);
    expect(wmatch(W('10.34.10.128', '0.0.0.127'), '10.34.10.140')).toBe(true);
    expect(wmatch(W('10.34.0.0', '0.0.255.255'), '10.34.99.10')).toBe(true);
    expect(wnorm(W('10.34.10.77', '0.0.0.255')).ip).toBe('10.34.10.0');
  });
});

describe('de fábrica', () => {
  it('sin ACL todo pasa, también telnet al router', () => {
    const N = net();
    expect(reach(N, 'aula1', 'notas-ssh')).toBe(true);
    expect(reach(N, 'aula1', 'r1-telnet')).toBe(true);
    expect(reach(N, 'lab', 'web-inet')).toBe(true);
  });
  it('en la misma red no pasa por el router', () => {
    const N = C(['access-list 10 deny any', 'interface g0/0', 'ip access-group 10 in']);
    expect(probe(N, 'lab', 'pc-smb')!.local).toBe(true);
    expect(reach(N, 'lab', 'pc-smb')).toBe(true);
  });
});

describe('estándar', () => {
  it('cerca del destino: aulas fuera de los servidores, pero también de Moodle', () => {
    const N = C(['access-list 10 deny 10.34.10.0 0.0.0.255', 'access-list 10 permit any', 'interface g0/2', 'ip access-group 10 out']);
    expect(reach(N, 'aula1', 'notas-web')).toBe(false);
    expect(reach(N, 'aula1', 'moodle')).toBe(false);
    expect(reach(N, 'aula1', 'web-inet')).toBe(true);
    expect(reach(N, 'profe', 'moodle')).toBe(true);
    expect(probe(N, 'aula1', 'moodle')!.res).toBe('prohibited');
  });
  it('el deny implícito: solo un deny lo tira todo', () => {
    const N = C(['access-list 10 deny host 10.34.10.21', 'interface g0/2', 'ip access-group 10 out']);
    expect(reach(N, 'profe', 'moodle')).toBe(false);
    expect(probe(N, 'profe', 'moodle')!.drop!.idx).toBe(-1);
  });
  it('una ACL que no existe deja pasar todo', () => {
    const N = C(['interface g0/0', 'ip access-group 199 in']);
    expect(reach(N, 'aula1', 'notas-ssh')).toBe(true);
  });
});

describe('extendida', () => {
  it('aulas sin notas, con todo lo demás', () => {
    const N = C(P.aulas);
    expect(reach(N, 'aula1', 'notas-web') || reach(N, 'aula1', 'ping-notas')).toBe(false);
    for (const d of ['moodle', 'dns', 'web-inet', 'dns8'] as const) expect(reach(N, 'aula1', d)).toBe(true);
  });
  it('al revés: la ACL de entrada en la interfaz de destino no ve nada', () => {
    const N = C(['access-list 110 deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10', 'access-list 110 permit ip any any', 'interface g0/2', 'ip access-group 110 in']);
    expect(reach(N, 'aula1', 'notas-web')).toBe(true);
  });
  it('sin estado: si se filtra lo que vuelve, se pierde la respuesta', () => {
    const N = C(['access-list 120 deny ip any 10.34.10.0 0.0.0.255', 'interface g0/0', 'ip access-group 120 out']);
    const v = probe(N, 'aula1', 'moodle')!;
    expect(v.res).toBe('timeout');
    expect(v.drop!.leg).toBe('vuelta');
    conf(N, ['ip access-list extended 120', '5 permit tcp any 10.34.10.0 0.0.0.255 established']);
    expect(reach(N, 'aula1', 'moodle')).toBe(true);
    expect(reach(N, 'aula1', 'dns')).toBe(false);
    conf(N, ['ip access-list extended 120', '6 permit udp any eq domain 10.34.10.0 0.0.0.255', '7 permit icmp any 10.34.10.0 0.0.0.255 echo-reply']);
    expect(reach(N, 'aula1', 'dns') && reach(N, 'aula1', 'ping-notas')).toBe(true);
    // y nadie de fuera abre conexiones con los PC
    expect(reach(N, 'profe', 'pc-smb')).toBe(false);
  });
  it('números de secuencia: insertar y borrar líneas', () => {
    const N = C(['ip access-list extended X', 'permit ip any any', 'interface g0/0', 'ip access-group X in']);
    expect(reach(N, 'aula1', 'notas-ssh')).toBe(true);
    conf(N, ['ip access-list extended X', '5 deny tcp any any eq 22']);
    expect(aclOf(N.cfg, 'X')!.aces.map((a) => a.seq)).toEqual([5, 10]);
    expect(reach(N, 'aula1', 'notas-ssh')).toBe(false);
    conf(N, ['ip access-list extended X', 'no 5']);
    expect(reach(N, 'aula1', 'notas-ssh')).toBe(true);
  });
  it('no access-list borra la lista entera', () => {
    const N = C(['access-list 110 deny tcp any any eq 22', 'access-list 110 permit ip any any', 'interface g0/0', 'ip access-group 110 in']);
    conf(N, ['no access-list 110']);
    expect(aclOf(N.cfg, '110')).toBeUndefined();
    expect(N.cfg.bind.g0.in).toBe('110');
    expect(reach(N, 'aula1', 'notas-ssh')).toBe(true);
  });
});

describe('la consola del router', () => {
  it('access-class y transport input', () => {
    const N = C(P.vty);
    expect(reach(N, 'admin', 'r1-ssh')).toBe(true);
    expect(reach(N, 'aula1', 'r1-ssh')).toBe(false);
    expect(probe(N, 'aula1', 'r1-ssh')!.res).toBe('refused');
    expect(reach(N, 'admin', 'r1-telnet')).toBe(false);
  });
  it('la configuración buena', () => {
    const N = good();
    expect(reach(N, 'jefa', 'notas-ssh') && !reach(N, 'profe', 'notas-ssh') && reach(N, 'profe', 'notas-web')).toBe(true);
    expect(!reach(N, 'aula1', 'notas-web') && reach(N, 'aula1', 'moodle')).toBe(true);
  });
});

describe('IOS', () => {
  it('modos, errores y contadores', () => {
    const N = net();
    const r = run(N, ['conf t', 'access-list 110 deny tcp 10.34.10.0 host 10.34.30.10 eq 22']);
    expect(r.outs[1].ok).toBe(false);
    expect(r.outs[1].out.flat().map((x) => x[0]).join('')).toContain('Invalid input');
    const r2 = run(N, ['access-list 10 permit any', 'access-list 10 deny tcp any any'], 'config');
    expect(r2.outs[1].ok).toBe(false);
    run(N, ['int g0/0', 'ip access-group 10 in', 'end'], 'config');
    send(N, 'aula1', '10.34.30.20', 'tcp', 443);
    send(N, 'lab', '10.34.30.20', 'tcp', 443);
    expect(showAcls(N.cfg).join('\n')).toContain('(2 matches)');
    expect(runCfg(N.cfg)).toContain(' ip access-group 10 in');
    expect(run(N, ['show ip interface g0/0']).outs[0].out.flat().map((x) => x[0]).join('|')).toContain('Inbound  access list is 10');
  });
  it('abreviaturas y nombres de puertos', () => {
    const N = net();
    const r = run(N, ['conf t', 'ip access-l ext WEB', 'permit tcp any host 10.34.30.20 eq www log', 'deny ip any any', 'exit', 'int gi0/2', 'ip access-group WEB out', 'end']);
    expect(r.outs.every((x) => x.ok)).toBe(true);
    expect(r.mode).toBe('exec');
    expect(reach(N, 'aula1', 'moodle')).toBe(false);
    expect(probe(N, 'aula1', 'moodle')!.drop!.idx).toBe(1);
  });
});

describe('los retos tienen solución', () => {
  it('examen: la segunda mitad sin Internet', () => {
    const N = C(['ip access-list extended EXAMEN', 'permit ip 10.34.10.128 0.0.0.127 10.34.0.0 0.0.255.255', 'deny ip 10.34.10.128 0.0.0.127 any', 'permit ip any any', 'interface g0/0', 'ip access-group EXAMEN in']);
    expect(reach(N, 'lab', 'web-inet') || reach(N, 'lab', 'dns8')).toBe(false);
    expect(reach(N, 'lab', 'moodle') && reach(N, 'lab', 'dns') && reach(N, 'aula1', 'web-inet')).toBe(true);
    expect(decide(N, '10.34.10.200', '93.184.215.14', 'tcp', 443).res).not.toBe('ok');
    expect(decide(N, '10.34.10.100', '93.184.215.14', 'tcp', 443).res).toBe('ok');
  });
  it('servidores que no llaman', () => {
    const N = C(['ip access-list extended SERV-IN', 'permit tcp 10.34.30.0 0.0.0.255 any established', 'permit udp host 10.34.30.53 eq 53 any', 'permit icmp 10.34.30.0 0.0.0.255 any echo-reply', 'permit tcp host 10.34.30.20 any eq 443', 'permit udp host 10.34.30.53 any eq 53', 'interface g0/2', 'ip access-group SERV-IN in']);
    for (const [f, d] of [['aula1', 'moodle'], ['profe', 'notas-web'], ['jefa', 'notas-ssh'], ['aula1', 'dns'], ['admin', 'ping-notas'], ['moodle', 'web-inet']] as const) expect(reach(N, f, d)).toBe(true);
    expect(reach(N, 'moodle', 'pc-smb')).toBe(false);
    expect(decide(N, '10.34.30.20', '10.34.20.15', 'icmp', 0).res).not.toBe('ok');
    expect(decide(N, '10.34.30.53', '8.8.8.8', 'udp', 53).res).toBe('ok');
  });
  it('tres fallos: se arreglan', () => {
    const N = C(['ip access-list extended AULAS-IN', 'permit ip any any', 'deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10', 'interface g0/0', 'ip access-group AULAS-IN out', 'access-list 15 permit host 10.34.99.10', 'line vty 0 4', 'access-class 51 in']);
    expect(reach(N, 'aula1', 'notas-web') && reach(N, 'aula1', 'r1-ssh')).toBe(true);
    conf(N, ['ip access-list extended AULAS-IN', '5 deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10', 'no 20', 'interface g0/0', 'no ip access-group AULAS-IN out', 'ip access-group AULAS-IN in', 'line vty 0 4', 'access-class 15 in']);
    expect(reach(N, 'aula1', 'notas-web') || reach(N, 'aula1', 'r1-ssh')).toBe(false);
    expect(reach(N, 'aula1', 'moodle') && reach(N, 'admin', 'r1-ssh') && reach(N, 'profe', 'notas-web')).toBe(true);
  });
});
