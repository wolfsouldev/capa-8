// La consola de R1 y del switch SW1 (módulo 23): las órdenes de IPv6 de un Cisco, con sus avisos.
import { fmt6, in6, join6, kind6, net6, norm6, p6, read6, eui64, solicited, iidOf } from './ip6';
import { aceCmd, ifc, ITYPES, ISP, llOf, on6, PORTS, rib, sh, trip, clone, type Ace, type Addr, type IType, type Proto, type RIf, type Seg, type V6, type W6 } from './v6';

export type Tone = 'err' | 'mute' | 'ok' | 'val' | 'key';
export type OLine = [string, Tone?][];
export interface IosOut { out: OLine[]; ev: string[]; ok: boolean }
export type Dev = 'r1' | 'sw1';
class Bad extends Error {
  constructor(public at: number, public hint: string) {
    super(hint);
  }
}
const T1 = (t: string, k?: Tone): OLine => [k ? [t, k] : [t]];
const is = (w: string | undefined, full: string, min: number) => !!w && w.length >= min && full.startsWith(w);
export const modeOf = (N: V6, d: Dev) => (d === 'r1' ? N.mode : N.swMode);
export function promptOf(N: V6, d: Dev) {
  const m = modeOf(N, d);
  return `${d === 'r1' ? 'R1' : 'SW1'}${m === 'exec' ? '#' : m === 'config' ? '(config)#' : m.startsWith('if:') ? '(config-if)#' : m.startsWith('pool:') ? '(config-dhcpv6)#' : '(config-ipv6-acl)#'}`;
}
export function ifParse(s: string): Seg | null {
  const m = s.toLowerCase().match(/^(g|gi|gig[a-z]*)0\/([0-3])$/);
  return m ? (('g' + m[2]) as Seg) : null;
}
const swParse = (s: string) => {
  const m = s.toLowerCase().match(/^(g|gi|gig[a-z]*|f|fa|fas[a-z]*)0\/(\d)$/);
  const id = m ? `${m[1][0] === 'g' ? 'gi' : 'fa'}0/${m[2]}` : '';
  return PORTS.find((x) => x.id === id) ?? null;
};

export function showRun(N: V6): string[] {
  const o = ['hostname R1', '!'];
  if (N.ur) o.push('ipv6 unicast-routing', '!');
  for (const p of N.pools) o.push(`ipv6 dhcp pool ${p.name}`, ...(p.prefix ? [` address prefix ${p.prefix.ip}/${p.prefix.len}`] : []), ...(p.dns ? [` dns-server ${p.dns}`] : []), ...(p.domain ? [` domain-name ${p.domain}`] : []), '!');
  for (const i of N.I) o.push(`interface ${i.name}`, ` description ${i.label}`, ...ifCfg(i), '!');
  for (const r of N.routes) o.push(routeCmd(r));
  if (N.routes.length) o.push('!');
  for (const a of N.acls) o.push(`ipv6 access-list ${a.name}`, ...a.aces.map((x) => ` sequence ${x.seq} ${aceCmd(x)}`), '!');
  return [...o, 'end'];
}
export const routeCmd = (r: V6['routes'][number]) => `ipv6 route ${r.dst}/${r.len}${r.dev ? ` GigabitEthernet0/${r.dev[1]}` : ''}${r.via ? ` ${r.via}` : ''}`;
export function ifCfg(i: RIf): string[] {
  return [
    ...(i.shut ? [' shutdown'] : []),
    ...(i.ll ? [` ipv6 address ${i.ll} link-local`] : []),
    ...i.addrs.map((a) => ` ipv6 address ${a.ip}/${a.len}`),
    ...(i.enable ? [' ipv6 enable'] : []),
    ...(i.suppress ? [' ipv6 nd ra suppress all'] : []),
    ...(i.noAuto ? [' ipv6 nd prefix default no-autoconfig'] : []),
    ...(i.M ? [' ipv6 nd managed-config-flag'] : []),
    ...(i.O ? [' ipv6 nd other-config-flag'] : []),
    ...(i.pref ? [` ipv6 nd router-preference ${i.pref}`] : []),
    ...(i.rdnss ? [` ipv6 nd ra dns server ${i.rdnss}`] : []),
    ...(i.pool ? [` ipv6 dhcp server ${i.pool}`] : []),
    ...(i.fin ? [` ipv6 traffic-filter ${i.fin} in`] : []),
    ...(i.fout ? [` ipv6 traffic-filter ${i.fout} out`] : []),
  ];
}
const HELP: Record<string, [string, string][]> = {
  exec: [['show ipv6 interface brief', 'las direcciones de cada interfaz'], ['show ipv6 interface g0/0', 'una interfaz: grupos, RA y banderas'], ['show ipv6 route', 'la tabla de rutas'], ['show ipv6 neighbors', 'la tabla de vecinos (el ARP de IPv6)'], ['show ipv6 access-list', 'los filtros y sus contadores'], ['show ipv6 dhcp pool', 'los pools de DHCPv6'], ['show running-config', 'toda la configuración'], ['ping IPV6', 'probar'], ['clear ipv6 neighbors', 'vaciar la tabla de vecinos'], ['conf t', 'configurar']],
  config: [['ipv6 unicast-routing', 'reenviar IPv6 y mandar RA'], ['interface g0/0', 'entrar en una interfaz'], ['ipv6 route ::/0 IP', 'ruta por defecto'], ['ipv6 dhcp pool NOMBRE', 'un pool de DHCPv6'], ['ipv6 access-list NOMBRE', 'un filtro'], ['no …', 'quitar'], ['end', 'salir']],
  if: [['ipv6 address IP/64', 'una dirección'], ['ipv6 address fe80::1 link-local', 'la de enlace, a mano'], ['ipv6 nd ra dns server IP', 'decir el DNS en el RA'], ['ipv6 nd other-config-flag', 'O: lo demás, por DHCPv6'], ['ipv6 nd managed-config-flag', 'M: la dirección, por DHCPv6'], ['ipv6 nd prefix default no-autoconfig', 'A=0: que no se la hagan solos'], ['ipv6 nd ra suppress all', 'no mandar RA'], ['ipv6 nd router-preference high', 'preferencia de este router'], ['ipv6 dhcp server NOMBRE', 'atender DHCPv6 aquí'], ['ipv6 traffic-filter NOMBRE in', 'poner un filtro'], ['shutdown', 'apagar']],
  pool: [['address prefix RED/64', 'de dónde da direcciones'], ['dns-server IP', 'el DNS'], ['domain-name umcc.cu', 'el dominio']],
  acl: [['permit tcp any host IP eq 443', 'dejar pasar'], ['permit tcp any any established', 'las respuestas'], ['permit icmp any any packet-too-big', 'un tipo de ICMPv6'], ['deny ipv6 any any', 'tirar todo'], ['no sequence 10', 'quitar una línea']],
  sw: [['show ipv6 nd raguard', 'qué puertos tiran los RA'], ['show interfaces status', 'los puertos'], ['conf t', 'configurar'], ['interface fa0/3', 'entrar en un puerto'], ['ipv6 nd raguard', 'tirar los RA que entren por él']],
};

export function ios(N: V6, d: Dev, line: string): IosOut {
  const mode = modeOf(N, d);
  const setM = (m: string) => (d === 'r1' ? (N.mode = m) : (N.swMode = m));
  const ts = [...line.matchAll(/\S+/g)].map((m) => ({ t: m[0], at: m.index! }));
  const w = (k: number) => ts[k]?.t.toLowerCase();
  const ev: string[] = [];
  const o = (out: OLine[] = [], m = mode, ok = true): IosOut => (setM(m), { out, ev, ok });
  const bad = (k: number, hint: string): never => {
    throw new Bad(ts[k]?.at ?? -1, hint);
  };
  const done = (e: string[], out: OLine[] = [], m = mode) => (ev.push('cfg', ...e), o(out, m));
  const ipAt = (k: number, what: string) => {
    const x = w(k);
    if (!x) return bad(k, `Aquí va ${what}.`);
    const r = read6(x);
    return r.b === null ? bad(k, x.includes('/') ? 'Aquí va la dirección sola, sin /64.' : `Aquí va ${what}. ${r.err}`) : fmt6(r.b);
  };
  const preAt = (k: number, what: string): Addr => {
    const x = w(k);
    if (!x) return bad(k, `Aquí va ${what}.`);
    const [ip, n, z] = x.split('/');
    const r = read6(ip);
    if (r.b === null) return bad(k, r.err);
    if (n === undefined) return bad(k, `Falta la longitud del prefijo: ${ip}/64.`);
    if (z !== undefined || !/^\d+$/.test(n) || +n > 128) return bad(k, 'El prefijo va de /0 a /128.');
    return { ip: fmt6(r.b), len: +n };
  };
  const name = (k: number) => ts[k]?.t ?? bad(k, 'Falta el nombre.');
  try {
    if (!ts.length) return o();
    if (w(0) === '?' || w(0) === 'help') {
      const h = d === 'sw1' ? 'sw' : mode.split(':')[0];
      return o((HELP[h] ?? HELP.config).map(([a, b]) => [['  ' + a.padEnd(40), 'key'], [b, 'mute']] as OLine));
    }
    if (mode !== 'exec') {
      if (is(w(0), 'end', 3)) return o([], 'exec');
      if (is(w(0), 'exit', 2)) return o([], mode === 'config' ? 'exec' : 'config');
      if (w(0) === 'do') {
        setM('exec');
        const x = ios(N, d, line.slice(ts[1]?.at ?? line.length));
        setM(mode);
        return x;
      }
    }
    if (mode === 'exec') return d === 'r1' ? exec() : swExec();
    const no = w(0) === 'no';
    const k = no ? 1 : 0;
    if (d === 'sw1') return sw(no, k);
    const x = mode.startsWith('if:') ? iface(no, k, ifc(N, mode.slice(3) as Seg)) : mode.startsWith('pool:') ? pool(no, k) : mode.startsWith('acl:') ? acl(no, k) : null;
    return x ?? config(no, k);
  } catch (e) {
    if (!(e instanceof Bad)) throw e;
    ev.push('cli-err');
    setM(mode);
    const caret = e.at >= 0 ? ' '.repeat(promptOf(N, d).length + 1 + e.at) + '^' : '';
    return { out: [...(caret ? [T1(caret, 'err')] : []), T1(e.at >= 0 ? "% Invalid input detected at '^' marker." : '% Incomplete command.', 'err'), T1(e.hint, 'mute')], ev, ok: false };
  }

  function config(no: boolean, k: number): IosOut {
    if (is(w(k), 'interface', 3)) {
      const i = ifParse((w(k + 1) ?? '') + (/^[a-z]+$/.test(w(k + 1) ?? '') ? (w(k + 2) ?? '') : '')) ?? bad(k + 1, 'R1 tiene de GigabitEthernet0/0 a 0/3.');
      return ev.push('if-' + i), o([], 'if:' + i);
    }
    if (w(k) === 'ip' ) return bad(k, 'Eso es de IPv4. Aquí todas empiezan por ipv6.');
    if (w(k) !== 'ipv6') return bad(k, 'No conozco esa orden en este modo. Escribe ? para ver las que hay.');
    const a = w(k + 1);
    if (is(a, 'unicast-routing', 3)) return (N.ur = !no), done([no ? 'ur-off' : 'ur-on']);
    if (is(a, 'route', 2)) {
      const n = preAt(k + 2, 'la red de destino, como ::/0');
      const dst = net6(n.ip, n.len);
      if (dst !== n.ip) return o([T1(`% ${n.ip}/${n.len} no es una red: sería ${dst}/${n.len}`, 'err')], mode, false);
      let j = k + 3;
      const dev = ifParse(w(j) ?? '') ?? undefined;
      if (dev) j++;
      const via = w(j) ? ipAt(j, 'el siguiente salto') : undefined;
      const same = (r: V6['routes'][number]) => r.dst === dst && r.len === n.len;
      if (no) {
        if (!N.routes.some(same)) return o([T1('%No matching route to delete', 'err')], mode, false);
        N.routes = N.routes.filter((r) => !same(r));
        return done(['route-del']);
      }
      if (!via && !dev) return bad(j, 'Falta el siguiente salto.');
      if (via && kind6(via) === 'll' && !dev) return o([T1('% Interface has to be specified for a link-local nexthop', 'err'), T1('(fe80:: está en todos los cables: hay que decir en cuál, ipv6 route ::/0 g0/3 fe80::1)', 'mute')], mode, false);
      N.routes = [...N.routes.filter((r) => !same(r)), { dst, len: n.len, via, dev }];
      return done(['route-add', ...(n.len === 0 ? ['route-def'] : [])]);
    }
    if (is(a, 'dhcp', 2)) {
      if (!is(w(k + 2), 'pool', 2)) return bad(k + 2, 'ipv6 dhcp pool NOMBRE');
      const nm = name(k + 3);
      if (no) return (N.pools = N.pools.filter((p) => p.name !== nm)), done(['pool-del'], [], 'config');
      if (!N.pools.some((p) => p.name === nm)) N.pools.push({ name: nm });
      return done(['pool-add'], [], 'pool:' + nm);
    }
    if (is(a, 'access-list', 2)) {
      const nm = name(k + 2);
      if (no) return (N.acls = N.acls.filter((x) => x.name !== nm)), done(['acl-del'], [], 'config');
      if (!N.acls.some((x) => x.name === nm)) N.acls.push({ name: nm, aces: [] });
      return done(['acl-add'], [], 'acl:' + nm);
    }
    if (['address', 'nd', 'traffic-filter', 'enable'].some((x) => is(a, x, 2))) return bad(k + 1, 'Eso va dentro de una interfaz: primero interface g0/0.');
    return bad(k + 1, 'No conozco esa orden. Escribe ? para ver las que hay.');
  }
  function iface(no: boolean, k: number, i: RIf): IosOut | null {
    const flag = (key: 'suppress' | 'noAuto' | 'M' | 'O' | 'enable' | 'shut', e: string, out: OLine[] = []) => {
      if (no) delete i[key];
      else i[key] = true;
      return done([e, `${e}-${i.id}`], out);
    };
    if (is(w(k), 'shutdown', 4)) return flag('shut', 'shut', [T1(`%LINK-5-CHANGED: Interface ${i.name}, changed state to ${no ? 'up' : 'administratively down'}`, no ? 'ok' : 'err')]);
    if (w(k) !== 'ipv6') return null;
    const a = w(k + 1);
    if (is(a, 'enable', 2)) return flag('enable', 'v6-enable');
    if (is(a, 'address', 3)) {
      if (no && !w(k + 2)) return (i.addrs = []), delete i.ll, done(['addr-del']);
      if (w(k + 2)?.includes('/')) {
        const n = preAt(k + 2, 'la dirección con su prefijo');
        let ip = n.ip;
        if (is(w(k + 3), 'eui-64', 3)) {
          if (n.len > 64) return bad(k + 2, 'Con eui-64 el prefijo es de /64 como mucho.');
          ip = join6(net6(ip, 64), eui64(i.mac));
        } else if (w(k + 3)) return bad(k + 3, 'Después de la dirección solo puede ir eui-64.');
        if (no) {
          if (!i.addrs.some((x) => x.ip === ip && x.len === n.len)) return o([T1('% Address not found', 'err')], mode, false);
          i.addrs = i.addrs.filter((x) => x.ip !== ip);
          return done(['addr-del', `addr-del-${i.id}`]);
        }
        if (kind6(ip) === 'mc' || kind6(ip) === 'unspec' || kind6(ip) === 'loop') return o([T1(`%${ip}/${n.len} is invalid`, 'err')], mode, false);
        if (kind6(ip) === 'll') return bad(k + 2, `Las fe80:: van sin prefijo y con link-local detrás: ipv6 address ${ip} link-local.`);
        if (n.len < 127 && net6(ip, n.len) === ip) return o([T1(`% ${ip}/${n.len} should not be configured on ${i.name}, a subnet router anycast`, 'err'), T1(`(Eso es la red entera. Ponle un equipo al final: ${net6(ip, n.len)}1/${n.len})`, 'mute')], mode, false);
        const other = N.I.find((x) => x.id !== i.id && x.addrs.some((y) => in6(y.ip, ip, Math.min(n.len, y.len))));
        if (other) return o([T1(`% ${net6(ip, n.len)}/${n.len} overlaps with ${other.name}`, 'err'), T1('(Cada cable, su propia subred: cambia el cuarto grupo)', 'mute')], mode, false);
        i.addrs = [...i.addrs.filter((x) => x.ip !== ip), { ip, len: n.len }];
        return done(['addr', `addr-${i.id}`, `addr-${i.id}-${n.len}`], n.len !== 64 ? [T1(`(Vale, pero con /${n.len} los equipos no se harán su dirección: SLAAC pide /64)`, 'mute')] : []);
      }
      const ip = ipAt(k + 2, 'la dirección con su prefijo');
      if (!is(w(k + 3), 'link-local', 4)) return bad(k + 3, kind6(ip) === 'll' ? 'Falta link-local al final.' : `Falta el prefijo: ${ip}/64.`);
      if (kind6(ip) !== 'll') return o([T1('% Invalid link-local address', 'err')], mode, false);
      if (no) delete i.ll;
      else i.ll = ip;
      return done(['ll', `ll-${i.id}`]);
    }
    if (is(a, 'nd', 2)) {
      const b = w(k + 2);
      if (is(b, 'managed-config-flag', 2)) return flag('M', 'm-flag');
      if (is(b, 'other-config-flag', 2)) return flag('O', 'o-flag');
      if (is(b, 'prefix', 2)) {
        if (!is(w(k + 3), 'default', 3) || !is(w(k + 4), 'no-autoconfig', 4)) return bad(k + 3, 'En este laboratorio: ipv6 nd prefix default no-autoconfig.');
        return flag('noAuto', 'no-auto');
      }
      if (is(b, 'router-preference', 6)) {
        const v = w(k + 3);
        if (no || v === 'medium') delete i.pref;
        else if (v === 'high' || v === 'low') i.pref = v;
        else return bad(k + 3, 'high, medium o low.');
        return done(['pref']);
      }
      if (b === 'ra') {
        if (is(w(k + 3), 'suppress', 3)) return flag('suppress', 'ra-suppress');
        if (w(k + 3) === 'dns' && is(w(k + 4), 'server', 3)) {
          if (no) delete i.rdnss;
          else i.rdnss = ipAt(k + 5, 'la dirección del DNS');
          return done(['rdnss', `rdnss-${i.id}`]);
        }
        return bad(k + 3, 'suppress all, o dns server IP.');
      }
      return bad(k + 2, 'managed-config-flag, other-config-flag, prefix, ra o router-preference.');
    }
    if (is(a, 'dhcp', 2)) {
      if (!is(w(k + 2), 'server', 3)) return bad(k + 2, 'ipv6 dhcp server NOMBRE');
      if (no) delete i.pool;
      else i.pool = name(k + 3);
      return done(['dhcp-srv', `dhcp-srv-${i.id}`], !no && !N.pools.some((p) => p.name === i.pool) ? [T1(`(Todavía no hay ningún pool ${i.pool})`, 'mute')] : []);
    }
    if (is(a, 'traffic-filter', 2)) {
      const nm = name(k + 2);
      const dir = w(k + 3);
      if (dir !== 'in' && dir !== 'out') return bad(k + 3, 'in (lo que entra a R1 por aquí) o out.');
      const key = dir === 'in' ? 'fin' : 'fout';
      if (no) delete i[key];
      else i[key] = nm;
      return done(['bind', `bind-${i.id}-${dir}`], !no && !N.acls.some((x) => x.name === nm && x.aces.length) ? [T1(`(La lista ${nm} está vacía o no existe: por ahora deja pasar todo)`, 'mute')] : []);
    }
    return null;
  }
  function pool(no: boolean, k: number): IosOut | null {
    const p = N.pools.find((x) => x.name === mode.slice(5));
    if (!p) return o([], 'config');
    if (is(w(k), 'address', 3)) {
      if (!is(w(k + 1), 'prefix', 3)) return bad(k + 1, 'address prefix 2001:db8:34:10::/64');
      const n = preAt(k + 2, 'la red de la que da direcciones');
      if (no) delete p.prefix;
      else p.prefix = { ip: net6(n.ip, n.len), len: n.len };
      return done(['pool-prefix']);
    }
    if (is(w(k), 'dns-server', 3)) {
      if (no) delete p.dns;
      else p.dns = ipAt(k + 1, 'la dirección del DNS');
      return done(['pool-dns']);
    }
    if (is(w(k), 'domain-name', 3)) {
      if (no) delete p.domain;
      else p.domain = name(k + 1);
      return done(['pool-domain']);
    }
    return null;
  }
  function acl(no: boolean, k0: number): IosOut | null {
    const L = N.acls.find((x) => x.name === mode.slice(4));
    if (!L) return o([], 'config');
    let k = k0;
    let seq = 0;
    if (is(w(k), 'sequence', 3)) {
      seq = /^\d+$/.test(w(k + 1) ?? '') ? +w(k + 1)! : bad(k + 1, 'Aquí va el número de línea.');
      k += 2;
      if (no && !w(k)) {
        if (!L.aces.some((x) => x.seq === seq)) return o([T1('% No hay esa línea', 'err')], mode, false);
        L.aces = L.aces.filter((x) => x.seq !== seq);
        return done(['ace-del']);
      }
    }
    const act = is(w(k), 'permit', 1) ? 'permit' : is(w(k), 'deny', 3) ? 'deny' : null;
    if (!act) return seq ? bad(k, 'permit o deny.') : null;
    const proto = (w(k + 1) === 'icmpv6' ? 'icmp' : w(k + 1)) as Proto;
    if (!['ipv6', 'tcp', 'udp', 'icmp'].includes(proto)) return bad(k + 1, w(k + 1) === 'ip' ? 'En una lista de IPv6 se escribe ipv6, no ip.' : 'ipv6, tcp, udp o icmp.');
    let j = k + 2;
    const wild = (): W6 => {
      if (w(j) === 'any') return j++, null;
      if (w(j) === 'host') return (j += 2), { ip: ipAt(j - 1, 'la dirección'), len: 128 };
      if (!w(j)?.includes('/')) return bad(j, 'any, host IP o RED/64 (aquí no hay wildcard).');
      const n = preAt(j++, 'la red');
      return { ip: net6(n.ip, n.len), len: n.len };
    };
    const a: Ace = { seq, act, proto, src: wild(), dst: wild(), hits: 0 };
    while (w(j)) {
      const t = w(j)!;
      if (t === 'eq') {
        if (proto !== 'tcp' && proto !== 'udp') return bad(j, 'Los puertos solo van con tcp o udp.');
        const PN: Record<string, number> = { www: 80, domain: 53, ssh: 22, https: 443 };
        a.port = PN[w(j + 1) ?? ''] ?? (/^\d+$/.test(w(j + 1) ?? '') && +w(j + 1)! < 65536 ? +w(j + 1)! : bad(j + 1, 'Aquí va el puerto.'));
        j += 2;
      } else if (is(t, 'established', 3)) {
        if (proto !== 'tcp') return bad(j, 'established solo va con tcp.');
        (a.est = true), j++;
      } else if (is(t, 'log', 3)) j++;
      else if (proto === 'icmp' && (ITYPES as readonly string[]).includes(t)) (a.type = t as IType), j++;
      else return bad(j, proto === 'icmp' ? `Tipos: ${ITYPES.slice(0, 5).join(', ')}…` : 'No esperaba eso aquí.');
    }
    const key = aceCmd(a);
    if (no) {
      if (!L.aces.some((x) => aceCmd(x) === key)) return o([T1('% No hay esa línea', 'err')], mode, false);
      L.aces = L.aces.filter((x) => aceCmd(x) !== key);
      return done(['ace-del']);
    }
    if (L.aces.some((x) => aceCmd(x) === key)) return o([T1('% Esa línea ya está', 'err')], mode, false);
    a.seq = seq || Math.floor(Math.max(0, ...L.aces.map((x) => x.seq)) / 10) * 10 + 10;
    L.aces = [...L.aces.filter((x) => x.seq !== a.seq), a].sort((x, y) => x.seq - y.seq);
    return done(['ace-add']);
  }

  function exec(): IosOut {
    if (is(w(0), 'configure', 4)) return ev.push('conf'), o([T1('Enter configuration commands, one per line.  End with CNTL/Z.', 'mute')], 'config');
    if (is(w(0), 'clear', 2) && w(1) === 'ipv6' && is(w(2), 'neighbors', 2)) return (N.cache.r1 = []), ev.push('clear-nb'), o();
    if (w(0) === 'ping') {
      const k = w(1) === 'ipv6' ? 2 : 1;
      const ip = ipAt(k, 'la dirección');
      if (kind6(ip) === 'll') return o([T1('% Con una fe80:: hay que decir la interfaz de salida. Prueba con la dirección global.', 'err')], mode, false);
      const t = trip(N, 'r1', ip, 'ping', true);
      ev.push('rping', `rping-${t.res}`);
      return o([T1(`Sending 5, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:`), T1(t.ok ? '!!!!!' : t.res === 'noroute' ? '% No valid route for destination' : '.....', t.ok ? 'ok' : 'err'), T1(`Success rate is ${t.ok ? 100 : 0} percent (${t.ok ? 5 : 0}/5)`), ...(t.ok ? [] : [T1(`(${t.why.replace(/<[^>]+>/g, '')})`, 'mute')])], mode, t.ok);
    }
    if (is(w(0), 'write', 2) || is(w(0), 'copy', 3)) return o([T1('Building configuration...'), T1('[OK]', 'ok')]);
    if (!is(w(0), 'show', 2)) return bad(0, 'No conozco esa orden. Escribe ? para ver las que hay.');
    if (is(w(1), 'running-config', 3)) return ev.push('show-run'), o(showRun(N).map((x) => T1(x)));
    if (w(1) !== 'ipv6') return bad(1, 'Aquí se mira todo con show ipv6 …, o show running-config.');
    const a = w(2);
    if (is(a, 'interface', 3)) {
      const id = ifParse(w(3) ?? '');
      if (id) {
        const i = ifc(N, id);
        ev.push('show-if', 'show-if-' + id);
        if (!on6(i)) return o([T1(`${i.name}: IPv6 is not enabled`, 'mute')]);
        const gs = ['ff02::1', ...(N.ur ? ['ff02::2'] : []), ...new Set([llOf(i), ...i.addrs.map((x) => x.ip)].map(solicited))];
        return o([
          T1(`${i.name} is up, line protocol is up`),
          [['  IPv6 is enabled, link-local address is '], [llOf(i), 'val']],
          T1(i.addrs.length ? '  Global unicast address(es):' : '  No global unicast address is configured'),
          ...i.addrs.map((x): OLine => [['    '], [x.ip, 'val'], [`, subnet is ${net6(x.ip, x.len)}/${x.len}`]]),
          T1('  Joined group address(es):'),
          ...gs.map((g) => T1('    ' + g, 'mute')),
          T1(`  ND router advertisements ${!N.ur ? 'are not sent (no hay ipv6 unicast-routing)' : i.suppress ? 'are suppressed (all)' : 'are sent every 200 seconds'}`, N.ur && !i.suppress ? undefined : 'err'),
          ...(N.ur && !i.suppress ? [T1(`  Hosts use ${i.M ? 'DHCP to obtain routable addresses' : 'stateless autoconfig for addresses'}.`), ...(i.O ? [T1('  Hosts use DHCP to obtain other configuration.')] : []), ...(i.rdnss ? [T1(`  ND RA DNS server: ${i.rdnss}`)] : [])] : []),
        ]);
      }
      ev.push('show-brief');
      return o(N.I.flatMap((i) => [[[i.name.padEnd(24)], [`[${i.shut ? 'administratively down/down' : 'up/up'}]`, i.shut ? 'err' : 'ok']] as OLine, ...(on6(i) ? [llOf(i), ...i.addrs.map((x) => x.ip)].map((x) => T1('    ' + x, 'val')) : [T1('    unassigned', 'mute')])]));
    }
    if (is(a, 'route', 2)) {
      ev.push('show-route');
      const R = rib(N).sort((x, y) => (p6(x.dst)! < p6(y.dst)! ? -1 : p6(x.dst)! > p6(y.dst)! ? 1 : x.len - y.len));
      return o([T1(`IPv6 Routing Table - ${R.length} entries`), T1('Codes: C - Connected, L - Local, S - Static', 'mute'), ...R.flatMap((r): OLine[] => [[[`${r.code}   `, r.code === 'S' ? 'key' : undefined], [`${r.dst}/${r.len}`, 'val'], [` [${r.code === 'S' ? 1 : 0}/0]`]] as OLine, T1(`     via ${r.via ?? ifc(N, r.dev).name}${r.via ? '' : r.code === 'L' ? ', receive' : ', directly connected'}`)])]);
    }
    if (is(a, 'neighbors', 2)) {
      ev.push('show-nb');
      const L = N.cache.r1 ?? [];
      return o(L.length ? [T1('IPv6 Address                              Link-layer Addr  State', 'mute'), ...L.map((x): OLine => [[x.ip.padEnd(42)], [x.mac.replace(/:/g, '').match(/..../g)!.join('.') + '   ', 'val'], [x.st === 'REACHABLE' ? 'REACH' : 'STALE', x.st === 'REACHABLE' ? 'ok' : 'mute']])] : [T1('(vacía: todavía no ha tenido que buscar a nadie)', 'mute')]);
    }
    if (is(a, 'access-list', 2)) {
      ev.push('show-acl');
      return o(N.acls.length ? N.acls.flatMap((L) => [T1(`IPv6 access list ${L.name}`), ...L.aces.map((x): OLine => [[`    ${aceCmd(x)}`, x.act === 'permit' ? 'ok' : 'err'], [`${x.hits ? ` (${x.hits} matches)` : ''} sequence ${x.seq}`, 'mute']])]) : [T1('(no hay ninguna)', 'mute')]);
    }
    if (is(a, 'dhcp', 2)) {
      ev.push('show-dhcp');
      return o(N.pools.length ? N.pools.flatMap((p) => [T1(`DHCPv6 pool: ${p.name}`), T1(p.prefix ? `  Address allocation prefix: ${p.prefix.ip}/${p.prefix.len}` : '  (sin prefijo: solo da el DNS)', p.prefix ? undefined : 'mute'), ...(p.dns ? [T1(`  DNS server: ${p.dns}`)] : []), ...(p.domain ? [T1(`  Domain name: ${p.domain}`)] : [])]) : [T1('(no hay ningún pool)', 'mute')]);
    }
    return bad(2, 'interface, route, neighbors, access-list o dhcp pool.');
  }
  function swExec(): IosOut {
    if (is(w(0), 'configure', 4)) return o([T1('Enter configuration commands, one per line.  End with CNTL/Z.', 'mute')], 'config');
    if (!is(w(0), 'show', 2)) return bad(0, 'No conozco esa orden. Escribe ? para ver las que hay.');
    if (w(1) === 'ipv6') return ev.push('show-guard'), o(PORTS.map((p): OLine => [[p.long.padEnd(22)], [N.guard.includes(p.id) ? 'RA Guard: tira los RA' : 'deja pasar los RA', N.guard.includes(p.id) ? 'ok' : 'mute']]));
    if (is(w(1), 'interfaces', 3)) return o(PORTS.map((p): OLine => [[p.long.padEnd(22)], [p.to.padEnd(26)], ['connected', 'ok']]));
    if (is(w(1), 'running-config', 3)) return o(['hostname SW1', '!', ...PORTS.flatMap((p) => [`interface ${p.long}`, ` description ${p.to}`, ...(N.guard.includes(p.id) ? [' ipv6 nd raguard'] : []), '!'])].map((x) => T1(x)));
    return bad(1, 'show ipv6 nd raguard, show interfaces status o show running-config.');
  }
  function sw(no: boolean, k: number): IosOut {
    if (is(w(k), 'interface', 3)) {
      const p = swParse((w(k + 1) ?? '') + (/^[a-z]+$/.test(w(k + 1) ?? '') ? (w(k + 2) ?? '') : '')) ?? bad(k + 1, `SW1 tiene: ${PORTS.map((x) => x.id).join(', ')}.`);
      return o([], 'if:' + p.id);
    }
    if (w(k) === 'ipv6' && w(k + 1) === 'nd' && is(w(k + 2), 'raguard', 3)) {
      if (!mode.startsWith('if:')) return bad(k, 'Eso va en un puerto: primero interface fa0/3.');
      const p = mode.slice(3);
      N.guard = N.guard.filter((x) => x !== p);
      if (!no) N.guard.push(p);
      return done(['guard', `guard-${p}`]);
    }
    return bad(k, 'En este switch solo se configura el RA Guard. Escribe ? para verlo.');
  }
}
/** ejecuta órdenes seguidas desde conf t */
export function conf(N: V6, lines: string[], d: Dev = 'r1') {
  const n = clone(N);
  const m = d === 'r1' ? 'mode' : 'swMode';
  n[m] = 'config';
  for (const l of lines) if (!ios(n, d, l).ok) throw new Error(`orden mala en el escenario: ${l}`);
  n[m] = 'exec';
  return n;
}
export { norm6, iidOf, ISP, sh };
