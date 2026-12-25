// La consola de R1 y R2 (módulo 24): túneles, IKEv2 e IPsec con órdenes de Cisco.
import { isIp, sameNet } from './term/net';
import { maskIp, prefixOf } from './ipv4';
import { clone, cryGap, PORT, PUB, rib, SRV, trip, tunnel, type Permit, type RId, type Rt, type Vpn } from './vpn';

export type Tone = 'err' | 'mute' | 'ok' | 'val' | 'key';
export type OLine = [string, Tone?][];
export interface IosOut { out: OLine[]; ev: string[]; ok: boolean }
class Bad extends Error {
  constructor(public at: number, public hint: string) {
    super(hint);
  }
}
const T1 = (t: string, k?: Tone): OLine => [k ? [t, k] : [t]];
const is = (w: string | undefined, full: string, min: number) => !!w && w.length >= min && full.startsWith(w);
const SUB: Record<string, string> = { tun: 'config-if', kr: 'config-ikev2-keyring', kp: 'config-ikev2-keyring-peer', pf: 'config-ikev2-profile', pr: 'config-ikev2-proposal', ip: 'ipsec-profile', ts: 'cfg-crypto-trans', acl: 'config-ext-nacl', config: 'config' };
export const promptOf = (N: Vpn, d: RId) => `${d.toUpperCase()}${N[d].mode === 'exec' ? '#' : `(${SUB[N[d].mode]})#`}`;
export const TSETS = ['esp-gcm 256', 'esp-aes 256 esp-sha256-hmac', 'esp-aes esp-sha-hmac'];
export const ENCS = ['aes-cbc-256', 'aes-cbc-128', '3des'];
export const INTEGS = ['sha256', 'sha512', 'sha1'];
export const GROUPS = [14, 19, 20, 2];
export const ACLS: Record<Permit, { cmd: string; say: string }> = {
  ike: { cmd: 'permit udp any any eq isakmp', say: 'IKE, udp 500: la negociación' },
  natt: { cmd: 'permit udp any any eq non500-isakmp', say: 'udp 4500: IPsec cuando hay un NAT en medio' },
  esp: { cmd: 'permit esp any any', say: 'ESP: los datos ya cifrados' },
  gre: { cmd: 'permit gre any any', say: 'GRE: túneles sin cifrar' },
  wg: { cmd: `permit udp any any eq ${PORT}`, say: `udp ${PORT}: WireGuard` },
};
export const PFCMD = `ip nat inside source static udp ${SRV} ${PORT} interface GigabitEthernet0/3 ${PORT}`;
export const routeCmd = (r: Rt['routes'][number]) => `ip route ${r.net} ${maskIp(r.len)} ${r.dev ?? r.via}`;
export function tunCfg(N: Vpn, d: RId): string[] {
  const t = N[d].tun;
  if (!t.on) return [];
  return ['interface Tunnel0', ...(t.ip ? [` ip address ${t.ip} ${maskIp(t.len ?? 30)}`] : []), ...(t.src ? [` tunnel source ${wan(d)}`] : []), ...(t.mode === 'ipsec' ? [' tunnel mode ipsec ipv4'] : []), ...(t.dst ? [` tunnel destination ${t.dst}`] : []), ...(t.prot ? [' tunnel protection ipsec profile default'] : [])];
}
const wan = (d: RId) => (d === 'r1' ? 'GigabitEthernet0/3' : 'GigabitEthernet0/1');
export function cryCfg(N: Vpn, d: RId): string[] {
  const x = N[d].cry;
  return [
    'crypto ikev2 proposal default', ` encryption ${x.enc}`, ` integrity ${x.integ}`, ` group ${x.group}`,
    ...(x.kr ? [`crypto ikev2 keyring ${x.kr}`, ...(x.peer || x.psk ? [' peer OTRO', ...(x.peer ? [`  address ${x.peer}`] : []), ...(x.psk ? [`  pre-shared-key ${x.psk}`] : [])] : [])] : []),
    ...(x.pf ? [`crypto ikev2 profile ${x.pf}`, ...(x.match ? [` match identity remote address ${x.match} 255.255.255.255`] : []), ...(x.auth.r ? [' authentication remote pre-share'] : []), ...(x.auth.l ? [' authentication local pre-share'] : []), ...(x.pkr ? [` keyring local ${x.pkr}`] : [])] : []),
    `crypto ipsec transform-set default ${x.ts}`,
    ...(x.set ? ['crypto ipsec profile default', ` set ikev2-profile ${x.set}`] : []),
  ];
}
export function showRun(N: Vpn, d: RId): string[] {
  const r = N[d];
  return [
    `hostname ${d.toUpperCase()}`, '!', ...cryCfg(N, d), '!', ...(r.tun.on ? [...tunCfg(N, d), '!'] : []),
    ...(d === 'r1' ? ['interface GigabitEthernet0/0', ' ip address 10.34.10.1 255.255.255.0', ' ip nat inside', 'interface GigabitEthernet0/2', ' ip address 10.34.30.1 255.255.255.0', ' ip nat inside'] : ['interface GigabitEthernet0/0', ' ip address 10.35.10.1 255.255.255.0', ' ip nat inside']),
    `interface ${wan(d)}`, ` ip address ${PUB[d]} 255.255.255.252`, ' ip nat outside', ...(r.acl.on ? [' ip access-group DE-FUERA in'] : []), '!',
    ...(r.pf ? [PFCMD] : []), `ip route 0.0.0.0 0.0.0.0 ${d === 'r1' ? '203.0.113.1' : '198.51.100.1'}`, ...r.routes.map(routeCmd),
    ...(d === 'r1' ? ['!', 'ip access-list extended DE-FUERA', ' permit tcp any any established', ' permit icmp any any echo-reply', ...r.acl.permit.map((p) => ' ' + ACLS[p].cmd)] : []), 'end',
  ];
}
const HELP: Record<string, [string, string][]> = {
  exec: [['show crypto ikev2 sa', 'fase 1: ¿se han reconocido?'], ['show crypto ipsec sa', 'fase 2: cuántos paquetes cifra y descifra'], ['show logging', 'los avisos, con el motivo del fallo'], ['show interface tunnel0', 'el túnel'], ['show ip route', 'la tabla de rutas'], ['show access-lists', 'el filtro de Internet'], ['show running-config', 'todo lo configurado'], ['ping IP', 'desde la LAN del router'], ['conf t', 'configurar']],
  config: [['interface tunnel0', 'el túnel'], ['ip route RED MÁSCARA Tunnel0', 'qué va por el túnel'], ['crypto ikev2 keyring LLAVES', 'la clave compartida'], ['crypto ikev2 profile PERFIL', 'con quién y cómo se identifica'], ['crypto ikev2 proposal default', 'cifrado de la fase 1'], ['crypto ipsec transform-set default esp-gcm 256', 'cifrado de los datos'], ['crypto ipsec profile default', 'une la fase 1 con el túnel'], ['ip access-list extended DE-FUERA', 'el filtro (en R1)'], ['end', 'salir']],
  tun: [['ip address 10.34.254.1 255.255.255.252', 'la dirección dentro del túnel'], ['tunnel source g0/3', 'por qué interfaz sale'], ['tunnel destination IP', 'la pública del otro router'], ['tunnel mode ipsec ipv4', 'IPsec, en vez de GRE'], ['tunnel protection ipsec profile default', 'cifrar']],
  kr: [['peer OTRO', 'un bloque por cada router']],
  kp: [['address IP', 'la pública del otro'], ['pre-shared-key CLAVE', 'la misma en los dos']],
  pf: [['match identity remote address IP', 'a quién se aplica'], ['authentication remote pre-share', ''], ['authentication local pre-share', ''], ['keyring local LLAVES', 'dónde está la clave']],
  pr: [['encryption aes-cbc-256', ''], ['integrity sha256', ''], ['group 19', 'Diffie-Hellman']],
  ip: [['set ikev2-profile PERFIL', 'qué perfil de IKEv2 usa']],
  acl: [['permit udp any any eq isakmp', 'IKE'], ['permit esp any any', 'los datos de IPsec'], [`permit udp any any eq ${PORT}`, 'WireGuard'], ['no permit …', 'quitar']],
};
export function ios(N: Vpn, d: RId, line: string): IosOut {
  const R = N[d];
  const mode = R.mode;
  const ts = [...line.matchAll(/\S+/g)].map((m) => ({ t: m[0], at: m.index! }));
  const w = (k: number) => ts[k]?.t.toLowerCase();
  const ev: string[] = [];
  const o = (out: OLine[] = [], m = mode, ok = true): IosOut => ((R.mode = m), { out, ev, ok });
  const bad = (k: number, hint: string): never => {
    throw new Bad(ts[k]?.at ?? -1, hint);
  };
  const done = (e: string[], m = mode, out: OLine[] = []) => (ev.push('cfg', ...e.flatMap((x) => [x, `${x}-${d}`])), o(out, m));
  const ipAt = (k: number, what: string): string => (w(k) && isIp(w(k)!) ? w(k)! : bad(k, `Aquí va ${what}.`));
  const maskAt = (k: number): number => {
    const p = w(k) ? prefixOf(w(k)!) : null;
    return p === null ? bad(k, 'Aquí va la máscara, como 255.255.255.0.') : p;
  };
  const name = (k: number): string => ts[k]?.t ?? bad(k, 'Falta el nombre.');
  try {
    if (!ts.length) return o();
    if (w(0) === '?' || w(0) === 'help') return o((HELP[mode] ?? HELP.config).map(([a, b]) => [['  ' + a.padEnd(48), 'key'], [b, 'mute']] as OLine));
    if (mode === 'exec') return exec();
    if (is(w(0), 'end', 3)) return o([], 'exec');
    if (is(w(0), 'exit', 2)) return o([], mode === 'config' ? 'exec' : mode === 'kp' ? 'kr' : 'config');
    if (w(0) === 'do') {
      R.mode = 'exec';
      const x = ios(N, d, line.slice(ts[1]?.at ?? line.length));
      R.mode = mode;
      return x;
    }
    const no = w(0) === 'no';
    const k = no ? 1 : 0;
    return sub(no, k) ?? config(no, k);
  } catch (e) {
    if (!(e instanceof Bad)) throw e;
    ev.push('cli-err');
    R.mode = mode;
    return { out: [...(e.at >= 0 ? [T1(' '.repeat(promptOf(N, d).length + 1 + e.at) + '^', 'err')] : []), T1(e.at >= 0 ? "% Invalid input detected at '^' marker." : '% Incomplete command.', 'err'), T1(e.hint, 'mute')], ev, ok: false };
  }
  function sub(no: boolean, k: number): IosOut | null {
    const x = R.cry;
    const a = w(k);
    if (mode === 'tun') {
      const t = R.tun;
      if (a === 'ip' && is(w(k + 1), 'address', 3)) {
        if (no) return delete t.ip, delete t.len, done(['tun-ip']);
        const ip = ipAt(k + 2, 'la dirección dentro del túnel');
        t.len = maskAt(k + 3);
        t.ip = ip;
        return done(['tun-ip']);
      }
      if (a === 'ip' && (w(k + 1) === 'mtu' || w(k + 1) === 'tcp')) return done(['tun-mtu']);
      if (is(a, 'tunnel', 3)) {
        const b = w(k + 1);
        if (is(b, 'source', 1)) {
          if (no) return (t.src = false), done(['tun-src']);
          const s = (w(k + 2) ?? bad(k + 2, 'Falta la interfaz de Internet.')).replace(/^(g|gi|gig[a-z]*)(?=\d)/, '');
          if (s !== wan(d).slice(-3) && w(k + 2) !== PUB[d]) return bad(k + 2, `El túnel sale por la interfaz de Internet: g${wan(d).slice(-3)}.`);
          return (t.src = true), done(['tun-src']);
        }
        if (is(b, 'destination', 1)) return no ? delete t.dst : (t.dst = ipAt(k + 2, 'la IP pública del otro router')), done(['tun-dst']);
        if (is(b, 'mode', 1)) {
          if (no || is(w(k + 2), 'gre', 1)) return (t.mode = 'gre'), done(['tun-mode', 'tun-gre']);
          if (!is(w(k + 2), 'ipsec', 2) || w(k + 3) !== 'ipv4') return bad(k + 2, 'tunnel mode ipsec ipv4, o tunnel mode gre ip.');
          return (t.mode = 'ipsec'), done(['tun-mode', 'tun-ipsec']);
        }
        if (is(b, 'protection', 1)) {
          if (!no && (!is(w(k + 2), 'ipsec', 2) || !is(w(k + 3), 'profile', 3) || w(k + 4) !== 'default')) return bad(k + 2, 'tunnel protection ipsec profile default');
          return (t.prot = !no), done([no ? 'tun-noprot' : 'tun-prot']);
        }
        return bad(k + 1, 'tunnel source, destination, mode o protection.');
      }
      return null;
    }
    if (mode === 'kr' && is(a, 'peer', 2)) return name(k + 1), o([], 'kp');
    if (mode === 'kp') {
      if (is(a, 'address', 2)) return no ? delete x.peer : (x.peer = ipAt(k + 1, 'la IP pública del otro router')), done(['kr-addr']);
      if (is(a, 'pre-shared-key', 3)) return no ? delete x.psk : (x.psk = name(k + 1)), done(['psk']);
      return null;
    }
    if (mode === 'pf') {
      if (is(a, 'match', 2)) {
        if (!is(w(k + 1), 'identity', 2) || !is(w(k + 2), 'remote', 2) || !is(w(k + 3), 'address', 2)) return bad(k + 1, 'match identity remote address IP');
        return no ? delete x.match : (x.match = ipAt(k + 4, 'la IP pública del otro router')), done(['pf-match']);
      }
      if (is(a, 'authentication', 2)) {
        const s = is(w(k + 1), 'remote', 1) ? 'r' : is(w(k + 1), 'local', 1) ? 'l' : bad(k + 1, 'authentication remote pre-share, y lo mismo con local.');
        if (!is(w(k + 2), 'pre-share', 3)) return bad(k + 2, 'En este laboratorio, pre-share: una clave compartida.');
        return (x.auth[s] = !no), done(['pf-auth']);
      }
      if (is(a, 'keyring', 1)) return no ? delete x.pkr : (x.pkr = name(is(w(k + 1), 'local', 2) ? k + 2 : k + 1)), done(['pf-kr']);
      return null;
    }
    if (mode === 'pr') {
      if (is(a, 'encryption', 1)) return ENCS.includes(w(k + 1) ?? '') ? ((x.enc = w(k + 1)!), done(['ike-enc'])) : bad(k + 1, `Uno de estos: ${ENCS.join(', ')}.`);
      if (is(a, 'integrity', 3)) return INTEGS.includes(w(k + 1) ?? '') ? ((x.integ = w(k + 1)!), done(['ike-integ'])) : bad(k + 1, `Uno de estos: ${INTEGS.join(', ')}.`);
      if (is(a, 'group', 1)) return GROUPS.includes(+(w(k + 1) ?? 0)) ? ((x.group = +w(k + 1)!), done(['ike-group'])) : bad(k + 1, `Uno de estos: ${GROUPS.join(', ')}.`);
      return null;
    }
    if (mode === 'ip' && a === 'set') {
      if (is(w(k + 1), 'transform-set', 3)) return w(k + 2) === 'default' ? done(['ips-ts']) : bad(k + 2, 'Aquí se usa el default.');
      if (!is(w(k + 1), 'ikev2-profile', 3)) return bad(k + 1, 'set ikev2-profile PERFIL');
      return no ? delete x.set : (x.set = name(k + 2)), done(['ips-pf']);
    }
    if (mode === 'ts' && a === 'mode') return is(w(k + 1), 'tunnel', 1) ? done(['ts-mode']) : bad(k + 1, 'mode tunnel');
    if (mode === 'acl' && (is(a, 'permit', 1) || is(a, 'deny', 1))) {
      const s = ts.slice(k).map((y) => y.t.toLowerCase()).join(' ').replace(/^per\w*/, 'permit').replace(/eq 500$/, 'eq isakmp').replace(/eq 4500$/, 'eq non500-isakmp').replace(/ host 203\.0\.113\.2/, ' any').replace(/ host 198\.51\.100\.2/, ' any').replace(/^permit 50 /, 'permit esp ').replace(/^permit 47 /, 'permit gre ');
      const p = (Object.keys(ACLS) as Permit[]).find((q) => ACLS[q].cmd === s);
      if (!p) return bad(k + 1, 'En este filtro caben: udp isakmp, udp non500-isakmp, esp, gre y udp 51820. Las respuestas ya pasan.');
      R.acl.permit = R.acl.permit.filter((q) => q !== p);
      if (!no) R.acl.permit.push(p);
      return done([`${no ? 'acl-no' : 'acl'}-${p}`]);
    }
    return null;
  }
  function config(no: boolean, k: number): IosOut {
    const x = R.cry;
    const a = w(k);
    if (is(a, 'interface', 3)) {
      const nme = (w(k + 1) ?? '') + (w(k + 2) ?? '');
      if (/^tu(n(n(e(l)?)?)?)?0$/.test(nme)) {
        if (no) return (R.tun = { on: false, src: false, mode: 'gre', prot: false }), done(['tun-del'], 'config');
        R.tun.on = true;
        return done(['tun'], 'tun');
      }
      if (/^g[a-z]*0\/\d$/.test(nme)) return bad(k + 1, 'Las interfaces físicas ya están puestas. Aquí se trabaja con tunnel0.');
      return bad(k + 1, 'interface tunnel0');
    }
    if (a === 'ip') {
      const b = w(k + 1);
      if (is(b, 'route', 2)) {
        const net = ipAt(k + 2, 'la red de destino');
        const len = maskAt(k + 3);
        if (!sameNet(net, net, len) || net !== maskNet(net, len)) return o([T1(`%Inconsistent address and mask`, 'err'), T1(`(Con esa máscara la red es ${maskNet(net, len)})`, 'mute')], mode, false);
        const same = (r: Rt['routes'][number]) => r.net === net && r.len === len;
        if (no) {
          if (!R.routes.some(same)) return o([T1('%No matching route to delete', 'err')], mode, false);
          return (R.routes = R.routes.filter((r) => !same(r))), done(['route-del'], 'config');
        }
        const h = (w(k + 4) ?? '') + (/^tu[a-z]*$/.test(w(k + 4) ?? '') ? (w(k + 5) ?? '') : '');
        if (!h) return bad(k + 4, 'Falta por dónde: Tunnel0, o la IP del siguiente salto.');
        const viaTun = /^tu[a-z]*0$/.test(h);
        if (!viaTun && !isIp(h)) return bad(k + 4, 'Aquí va Tunnel0 o una IP.');
        if (len === 0) return bad(k + 2, 'La ruta por defecto ya está puesta, hacia el proveedor.');
        R.routes = [...R.routes.filter((r) => !same(r)), viaTun ? { net, len, dev: 'Tunnel0' as const } : { net, len, via: h }];
        return done(['route', viaTun ? 'route-tun' : 'route-via'], 'config');
      }
      if (is(b, 'access-list', 3)) {
        if (d === 'r2') return bad(k + 1, 'En este laboratorio el filtro está en R1.');
        if (!is(w(k + 2), 'extended', 1) || w(k + 3) !== 'de-fuera') return bad(k + 2, 'ip access-list extended DE-FUERA');
        return o([], 'acl');
      }
      if (is(b, 'nat', 2)) {
        if (d === 'r2') return bad(k + 1, 'El servidor VPN está detrás de R1.');
        const s = ts.slice(k + 2).map((y) => y.t.toLowerCase()).join(' ').replace(/interface g[a-z]*\s?0\/3/, 'interface gigabitethernet0/3').replace(` ${PUB.r1} `, ' interface gigabitethernet0/3 ');
        if (s !== PFCMD.slice(7).toLowerCase()) return bad(k + 2, PFCMD.replace('GigabitEthernet', 'g'));
        return (R.pf = !no), done([no ? 'pf-off' : 'pf-on'], 'config');
      }
      return bad(k + 1, 'ip route, ip access-list o ip nat.');
    }
    if (is(a, 'crypto', 2)) {
      const b = w(k + 1);
      if (is(b, 'ikev2', 3)) {
        const q = w(k + 2);
        if (is(q, 'keyring', 1)) return no ? (delete x.kr, delete x.psk, delete x.peer) : (x.kr = name(k + 3)), done(['kr'], no ? 'config' : 'kr');
        if (is(q, 'profile', 4)) return no ? (delete x.pf, delete x.match, delete x.pkr, (x.auth = { r: false, l: false })) : (x.pf = name(k + 3)), done(['pf'], no ? 'config' : 'pf');
        if (is(q, 'proposal', 4)) return w(k + 3) === 'default' ? o([], 'pr') : bad(k + 3, 'Aquí se cambia el default, y así no hace falta una policy.');
        return bad(k + 2, 'keyring, profile o proposal.');
      }
      if (is(b, 'ipsec', 3)) {
        const q = w(k + 2);
        if (w(k + 3) !== 'default') return bad(k + 3, 'Aquí se cambia el default.');
        if (is(q, 'profile', 1)) return no ? (delete x.set, done(['ips-pf'], 'config')) : o([], 'ip');
        if (is(q, 'transform-set', 1)) {
          const s = ts.slice(k + 4).map((y) => y.t.toLowerCase()).join(' ');
          if (!TSETS.includes(s)) return bad(k + 4, `Uno de estos: ${TSETS.join(', ')}.`);
          return (x.ts = s), done(['ips-set'], 'ts');
        }
        return bad(k + 2, 'transform-set o profile.');
      }
      if (is(b, 'isakmp', 3)) return bad(k + 1, 'Eso es IKEv1, el antiguo. Aquí se usa crypto ikev2.');
      return bad(k + 1, 'crypto ikev2 o crypto ipsec.');
    }
    return bad(k, 'No conozco esa orden en este modo. Escribe ? para ver las que hay.');
  }
  function exec(): IosOut {
    const T = tunnel(N);
    const a = w(0);
    if (is(a, 'configure', 4) || a === 'conf') return o([T1('Enter configuration commands, one per line.  End with CNTL/Z.', 'mute')], 'config');
    if (is(a, 'enable', 2) || is(a, 'write', 2)) return o(is(a, 'write', 2) ? [T1('[OK]', 'ok')] : []);
    if (is(a, 'clear', 2)) return ev.push('clear-sa'), o([]);
    if (is(a, 'ping', 1)) {
      const ip = ipAt(1, 'la IP a la que llamar');
      const t = trip(N, d, ip, 'ping', true);
      ev.push('rping', `rping-${t.res}`, `rping-${d}-${t.to ?? ip}-${t.res}`);
      return o([T1(`Sending 5, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:`), T1(`Packet sent with a source address of ${d === 'r1' ? '10.34.10.1' : '10.35.10.1'}`, 'mute'), T1(t.ok ? '!!!!!' : '.....', t.ok ? 'ok' : 'err'), T1(`Success rate is ${t.ok ? '100 percent (5/5)' : '0 percent (0/5)'}`), ...(t.ok ? [] : [T1(`(${t.why.replace(/<[^>]+>/g, '')})`, 'mute')])], mode, t.ok);
    }
    if (!is(a, 'show', 2)) return bad(0, 'En este modo: show …, ping, y conf t para configurar.');
    const b = w(1);
    if (is(b, 'crypto', 2)) {
      if (is(w(2), 'ikev2', 3)) {
        ev.push('show-ike', `show-ike-${d}`);
        if (!T.ike) return o([T1('There are no IKEv2 SAs', 'err'), T1('(No hay fase 1. En show logging está el motivo)', 'mute')]);
        return o([T1(' IPv4 Crypto IKEv2  SA'), T1('Tunnel-id Local                 Remote                fvrf/ivrf  Status', 'mute'), [[`1         ${(PUB[d] + '/500').padEnd(21)} ${(PUB[d === 'r1' ? 'r2' : 'r1'] + '/500').padEnd(21)} none/none  `], ['READY', 'ok']], T1(`      Encr: ${R.cry.enc.toUpperCase()}, Hash: ${R.cry.integ.toUpperCase()}, DH Grp:${R.cry.group}, Auth sign: PSK, Auth verify: PSK`)]);
      }
      if (is(w(2), 'ipsec', 3)) {
        ev.push('show-ipsec', `show-ipsec-${d}`);
        if (!T.sa) return o([T1(R.tun.prot ? `interface: Tunnel0\n    #pkts encaps: 0, #pkts decaps: 0` : 'No SAs found', 'err'), T1('(No hay fase 2: no se está cifrando nada)', 'mute')]);
        return o([T1('interface: Tunnel0'), T1(`   local crypto endpt.: ${PUB[d]}, remote crypto endpt.: ${PUB[d === 'r1' ? 'r2' : 'r1']}`), [['    #pkts encaps: '], [String(R.enc), R.enc ? 'ok' : 'err'], [`, #pkts encrypt: ${R.enc}`]], [['    #pkts decaps: '], [String(R.dec), R.dec ? 'ok' : 'err'], [`, #pkts decrypt: ${R.dec}`]], T1(`     inbound esp sas:  transform: ${R.cry.ts}, in use settings ={Tunnel, }`), T1(`     outbound esp sas: transform: ${R.cry.ts}, in use settings ={Tunnel, }`), ...(R.enc && !R.dec ? [T1('(Cifra y manda, pero no le llega nada de vuelta)', 'mute')] : [])]);
      }
      return bad(2, 'show crypto ikev2 sa, o show crypto ipsec sa.');
    }
    if (is(b, 'logging', 3)) {
      ev.push('show-log', `show-log-${d}`);
      return o(T.log ? [T1(T.log, T.code === 'ok' ? 'ok' : 'err'), ...(T.code === 'ok' ? [] : [T1(`(${T.why.replace(/<[^>]+>/g, '')})`, 'mute')])] : [T1('(sin avisos de los túneles)', 'mute'), ...(T.code === 'ok' ? [] : [T1(`(${T.why.replace(/<[^>]+>/g, '')})`, 'mute')])]);
    }
    if (is(b, 'interfaces', 3) && /^tu/.test(w(2) ?? '')) {
      ev.push('show-tun');
      if (!R.tun.on) return o([T1('% No existe Tunnel0', 'err')], mode, false);
      return o([[['Tunnel0 is up, line protocol is '], [T.up ? 'up' : 'down', T.up ? 'ok' : 'err']], T1(`  Internet address is ${R.tun.ip ? `${R.tun.ip}/${R.tun.len}` : 'unassigned'}`), T1(`  Tunnel source ${R.tun.src ? PUB[d] : 'UNKNOWN'}, destination ${R.tun.dst ?? 'UNKNOWN'}`), T1(`  Tunnel protocol/transport ${R.tun.mode === 'gre' ? 'GRE/IP' : 'IPSEC/IP'}`), ...(R.tun.prot ? [T1('  Tunnel protection via IPSec (profile "default")')] : [T1('  (sin tunnel protection: lo que lleva se puede leer)', 'mute')])]);
    }
    if (is(b, 'running-config', 3)) return ev.push('show-run'), o(showRun(N, d).map((l) => T1(l)));
    if (is(b, 'access-lists', 3) || (b === 'ip' && is(w(2), 'access-lists', 3))) {
      ev.push('show-acl');
      if (d === 'r2') return o([T1('(R2 no tiene filtro en este laboratorio)', 'mute')]);
      return o([T1('Extended IP access list DE-FUERA'), T1('    permit tcp any any established'), T1('    permit icmp any any echo-reply'), ...R.acl.permit.map((p) => T1('    ' + ACLS[p].cmd, 'val')), T1('    (deny ip any any)', 'mute'), ...(R.acl.on ? [] : [T1('(no está puesta en ninguna interfaz)', 'mute')])]);
    }
    if (b === 'ip') {
      if (is(w(2), 'route', 2)) {
        ev.push('show-route', `show-route-${d}`);
        return o([T1('Codes: C - connected, S - static, * - candidate default', 'mute'), ...rib(N, d).map((r) => [[r.code.padEnd(5), 'key'], [`${r.net}/${r.len}`, 'val'], [r.via ? ` [1/0] via ${r.via}` : ` is directly connected, ${r.dev}`]] as OLine), ...(R.routes.some((r) => r.dev) && !T.up ? [T1('(Las rutas por Tunnel0 no salen: el túnel está caído)', 'mute')] : [])]);
      }
      if (is(w(2), 'nat', 2)) return ev.push('show-nat'), o([T1('Pro  Inside global          Inside local', 'mute'), ...(R.pf ? [T1(`udp  ${PUB.r1}:${PORT}      ${SRV}:${PORT}`, 'val')] : [T1('(sin traducciones fijas)', 'mute')])]);
      if (is(w(2), 'interface', 3)) return ev.push('show-brief'), o([T1('Interface              IP-Address      Status  Protocol', 'mute'), ...(d === 'r1' ? [['GigabitEthernet0/0', '10.34.10.1'], ['GigabitEthernet0/2', '10.34.30.1']] : [['GigabitEthernet0/0', '10.35.10.1']]).concat([[wan(d), PUB[d]]]).map(([n, i]) => T1(`${n.padEnd(22)} ${i.padEnd(15)} up      up`)), ...(R.tun.on ? [[[`${'Tunnel0'.padEnd(22)} ${(R.tun.ip ?? 'unassigned').padEnd(15)} up      `], [T.up ? 'up' : 'down', T.up ? 'ok' : 'err']] as OLine] : [])]);
    }
    return bad(1, 'show crypto ikev2 sa, show crypto ipsec sa, show logging, show ip route, show running-config…');
  }
}
const maskNet = (ip: string, len: number) => {
  const m = maskIp(len).split('.').map(Number);
  return ip.split('.').map((x, i) => +x & m[i]).join('.');
};
/** aplica un trozo de configuración; para montar escenarios */
export function conf(N0: Vpn, lines: string[], d: RId): Vpn {
  const N = clone(N0);
  N[d].mode = 'config';
  for (const l of lines) {
    const r = ios(N, d, l);
    if (!r.ok) throw new Error(`${d}: «${l}»: ${r.out.map((x) => x.map((y) => y[0]).join('')).join(' ')}`);
  }
  N[d].mode = 'exec';
  return N;
}
export { cryGap };
