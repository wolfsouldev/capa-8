import { describe, it, expect } from 'vitest';
import { decide, send, reach, probe, scan, kill, tick, alive, apply, dirty, pfRules, addrOk, WAN_IP, SOURCES, DESTS, RFC1918, type FwNet } from '../src/engine/fw';
import { net, good, R, F, MOODLE, NOTAS } from '../src/labs/fw/scene';

const N0 = () => net();
const set = (N: FwNet, f: (N: FwNet) => void) => {
  f(N);
  apply(N);
  return N;
};

describe('fábrica', () => {
  it('la LAN sale a Internet y lo de fuera no entra', () => {
    const N = N0();
    expect(reach(N, 'pc-aula', 'web-inet')).toBe(true);
    expect(decide(N, '45.155.205.9', WAN_IP, 'tcp', 443).hit.sys).toBe('default');
    expect(reach(N, 'casa', 'moodle')).toBe(false);
  });
  it('invitados y DMZ sin reglas: todo bloqueado', () => {
    const N = N0();
    expect(reach(N, 'movil', 'web-inet')).toBe(false);
    expect(probe(N, 'movil', 'dns-fw')!.hit.sys).toBe('default');
    expect(reach(N, 'web', 'web-inet')).toBe(false);
  });
  it('anti-bloqueo: la LAN llega a la consola', () => {
    const N = N0();
    expect(probe(N, 'pc-aula', 'gui')!.hit.sys).toBe('antilock');
  });
  it('en la misma red el firewall no se entera', () => {
    const N = N0();
    expect(probe(N, 'pc-aula', 'notas')!.hit.sys).toBe('local');
  });
  it('desde Internet no se llega a una IP privada', () => {
    expect(decide(N0(), '190.6.80.15', MOODLE, 'tcp', 443).hit.sys).toBe('noroute');
  });
  it('origen privado por la WAN: falso, se tira', () => {
    expect(decide(N0(), '10.34.10.57', WAN_IP, 'tcp', 443, 'wan').hit.sys).toBe('private');
  });
});

describe('reglas', () => {
  it('la primera que coincide gana', () => {
    const N = set(N0(), (N) => N.cfg.rules.wifi.push(R('pass', 'any', 'net:wifi', 'any'), R('block', 'any', 'net:wifi', 'net:lan')));
    expect(reach(N, 'movil', 'notas')).toBe(true);
    N.cfg.rules.wifi.reverse();
    apply(N);
    expect(reach(N, 'movil', 'notas')).toBe(false);
    expect(reach(N, 'movil', 'web-inet')).toBe(true);
  });
  it('los cambios no cuentan hasta aplicar', () => {
    const N = N0();
    N.cfg.rules.wifi.push(R('pass', 'any', 'net:wifi', 'any'));
    expect(dirty(N)).toBe(true);
    expect(reach(N, 'movil', 'web-inet')).toBe(false);
    apply(N);
    expect(dirty(N)).toBe(false);
    expect(reach(N, 'movil', 'web-inet')).toBe(true);
  });
  it('alias negado: solo Internet, y el DNS del firewall cae', () => {
    const N = set(N0(), (N) => {
      N.cfg.aliases.push(RFC1918);
      N.cfg.rules.wifi.push(R('pass', 'any', 'net:wifi', '!redes_privadas'));
    });
    expect(reach(N, 'movil', 'web-inet')).toBe(true);
    expect(reach(N, 'movil', 'notas')).toBe(false);
    expect(reach(N, 'movil', 'dns-fw')).toBe(false);
  });
  it('bloquear tarda, rechazar contesta', () => {
    const N = set(N0(), (N) => N.cfg.rules.lan.unshift(R('block', 'tcp', 'net:lan', 'any', '25')));
    expect(probe(N, 'pc-aula', 'smtp')!.res).toBe('timeout');
    N.cfg.rules.lan[0].act = 'reject';
    apply(N);
    expect(probe(N, 'pc-aula', 'smtp')!.res).toBe('refused');
  });
  it('puerto con protocolo «any» no se aplica al ping, y los puertos van por alias', () => {
    const N = set(N0(), (N) => {
      N.cfg.aliases.push({ name: 'web', type: 'port', items: ['80', '443'], desc: '' });
      N.cfg.rules.wifi.push(R('pass', 'tcp', 'net:wifi', 'any', 'web'));
    });
    expect(reach(N, 'movil', 'web-inet')).toBe(true);
    expect(decide(N, '10.34.50.77', '8.8.8.8', 'icmp', 0).res).toBe('timeout');
  });
  it('valida direcciones y puertos', () => {
    const C = good();
    expect(addrOk(C, '!redes_privadas')).toBeNull();
    expect(addrOk(C, '10.34.0.0/16')).toBeNull();
    expect(addrOk(C, 'patata')).not.toBeNull();
    expect(addrOk(C, 'puertos_web', 'port')).toBeNull();
    expect(addrOk(C, 'admins', 'port')).not.toBeNull();
  });
});

describe('NAT y DMZ', () => {
  it('redirección sin regla: no entra; regla a la IP pública: tampoco; a la interna: sí', () => {
    const N = set(N0(), (N) => N.cfg.fwd.push(F(443, MOODLE)));
    expect(reach(N, 'casa', 'moodle')).toBe(false);
    N.cfg.rules.wan.push(R('pass', 'tcp', 'any', 'addr:wan', '443'));
    apply(N);
    expect(reach(N, 'casa', 'moodle')).toBe(false);
    N.cfg.rules.wan[0].dst = MOODLE;
    apply(N);
    expect(reach(N, 'casa', 'moodle')).toBe(true);
    expect(probe(N, 'casa', 'moodle')!.fwd?.to).toBe(MOODLE);
  });
  it('la configuración buena', () => {
    const N = net({ parts: ['dmz-pub', 'dmz-out', 'wifi', 'gui', 'smtp'] });
    expect(reach(N, 'casa', 'moodle')).toBe(true);
    expect(reach(N, 'casa', 'moodle-ssh')).toBe(false);
    expect(reach(N, 'web', 'notas')).toBe(true);
    expect(reach(N, 'web', 'pc-smb')).toBe(false);
    expect(reach(N, 'mail', 'notas')).toBe(false);
    expect(reach(N, 'web', 'web-inet')).toBe(true);
    expect(reach(N, 'movil', 'web-inet')).toBe(true);
    expect(reach(N, 'movil', 'dns-fw')).toBe(true);
    expect(reach(N, 'movil', 'gui')).toBe(false);
    expect(reach(N, 'movil', 'notas')).toBe(false);
    expect(reach(N, 'pc-it', 'gui')).toBe(true);
    expect(reach(N, 'pc-aula', 'gui')).toBe(false);
    expect(probe(N, 'pc-aula', 'smtp')!.res).toBe('refused');
    expect(reach(N, 'pc-aula', 'web-inet')).toBe(true);
    expect(pfRules(N.run).some((l) => l.includes('<redes_privadas>'))).toBe(true);
  });
  it('escaneo: abierto, cerrado y filtrado', () => {
    const N = net({ parts: ['dmz-pub'] });
    const s = scan(N, 'atacante', WAN_IP);
    expect(s.filter((x) => x.st === 'open').map((x) => x.port)).toEqual([25, 80, 443]);
    expect(s.find((x) => x.port === 22)!.st).toBe('filtered');
  });
  it('matriz: todas las pruebas tienen respuesta', () => {
    const N = net({ parts: ['dmz-pub', 'dmz-out', 'wifi'] });
    for (const f of SOURCES) for (const d of DESTS) probe(N, f, d.id);
    expect(probe(N, 'pc-aula', 'pc-smb')).toBeNull();
    expect(probe(N, 'casa', 'pc-smb')).toBeNull();
  });
});

describe('estados', () => {
  it('lo que pasa abre un estado, y caduca', () => {
    const N = N0();
    const v = send(N, 'pc-aula', '93.184.215.14', 'tcp', 443);
    expect(v.state).toBeTruthy();
    expect(N.states.length).toBe(1);
    tick(N, 60);
    expect(N.states.length).toBe(0);
  });
  it('quitar la regla no corta una sesión abierta; matar el estado sí', () => {
    const N = net({ parts: ['dmz-pub'], intruso: true, mut: (C) => { C.fwd.push(F(22, MOODLE)); C.rules.wan.push(R('pass', 'any', 'any', MOODLE)); } });
    expect(alive(N, 'atacante', 'web')).toBe(true);
    N.cfg.rules.wan.pop();
    apply(N);
    expect(reach(N, 'atacante', 'moodle-ssh')).toBe(false);
    expect(alive(N, 'atacante', 'web')).toBe(true);
    kill(N, (s) => s.src === '45.155.205.9');
    expect(alive(N, 'atacante', 'web')).toBe(false);
  });
  it('lo bloqueado se registra; lo que pasa, solo si la regla lo pide', () => {
    const N = N0();
    send(N, 'atacante', WAN_IP, 'tcp', 22);
    send(N, 'pc-aula', '93.184.215.14', 'tcp', 443);
    expect(N.logs.length).toBe(1);
    expect(N.logs[0].act).toBe('block');
  });
  it('lo de la DMZ no llega a notas salvo Moodle al 5432', () => {
    const N = net({ parts: ['dmz-out'] });
    expect(decide(N, MOODLE, NOTAS, 'tcp', 5432).res).toBe('ok');
    expect(decide(N, MOODLE, NOTAS, 'tcp', 22).res).toBe('timeout');
  });
});

describe('los retos tienen solución', () => {
  const guiAny = (N: FwNet, _from: string, ip: string) => ['198.51.100.2', '10.34.10.1', '10.34.100.1', '10.34.50.1'].some((x) => { const v = decide(N, ip, x, 'tcp', 443); return v.res === 'ok' && v.target === 'fw'; });
  const open = (N: FwNet) => scan(N, 'atacante', WAN_IP).filter((x) => x.st === 'open').map((x) => x.port).join(',');
  it('invitados: solo Internet, sin consola', () => {
    const N = net({ parts: ['wifi'] });
    expect(reach(N, 'movil', 'web-inet') && reach(N, 'movil', 'dns-fw')).toBe(true);
    expect(guiAny(N, 'movil', '10.34.50.77')).toBe(false);
    N.cfg.rules.wifi.splice(1, 1);
    apply(N);
    expect(guiAny(N, 'movil', '10.34.50.77')).toBe(true);
  });
  it('la consola solo para informática, por todas las IP', () => {
    const N = net({ parts: ['dmz-pub', 'dmz-out', 'wifi', 'gui'] });
    expect(reach(N, 'pc-it', 'gui')).toBe(true);
    expect(decide(N, '10.34.10.5', '10.34.10.1', 'tcp', 22).res).toBe('ok');
    for (const [f, ip] of [['pc-aula', '10.34.10.57'], ['movil', '10.34.50.77'], ['web', '10.34.100.10']]) expect(guiAny(N, f, ip)).toBe(false);
    expect(reach(N, 'pc-aula', 'web-inet')).toBe(true);
  });
  it('el campus completo', () => {
    const N = net({ parts: ['dmz-pub', 'dmz-out', 'wifi', 'gui', 'smtp'] });
    expect(open(N)).toBe('25,80,443');
    expect(reach(N, 'casa', 'smtp') && reach(N, 'web', 'notas') && !reach(N, 'mail', 'notas')).toBe(true);
    expect(dirty(N)).toBe(false);
  });
  it('tres reglas mal puestas: se arreglan', () => {
    const N = net({ mut: (C) => { C.rules.lan.unshift(R('block', 'any', 'net:lan', 'any')); C.fwd.push(F(443, MOODLE)); C.rules.wan.push(R('pass', 'tcp', 'any', 'addr:wan', '443')); C.aliases.push(RFC1918); C.rules.wifi.push(R('pass', 'tcp', 'net:wifi', 'addr:wifi', '53'), R('pass', 'any', 'net:wifi', '!redes_privadas')); } });
    expect(reach(N, 'pc-aula', 'web-inet') || reach(N, 'casa', 'moodle') || reach(N, 'movil', 'dns-fw')).toBe(false);
    N.cfg.rules.lan.shift();
    N.cfg.rules.wan[0].dst = MOODLE;
    N.cfg.rules.wifi[0].proto = 'tcp/udp';
    apply(N);
    expect(reach(N, 'pc-aula', 'web-inet') && reach(N, 'casa', 'moodle') && reach(N, 'movil', 'dns-fw')).toBe(true);
  });
});
