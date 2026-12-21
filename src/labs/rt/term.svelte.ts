// Terminales del laboratorio de rutas: la CLI de los routers (show ip route, ip route, ping, traceroute)
// y Linux en los equipos (ip route, ping, traceroute).
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, node, byIp, nameOf, addR, delR, setShut, notePing, ifState } from './store.svelte';
import { rib, ping as pingE, trace as traceE, ifOf, ifUp, isRouter, prefixOf, maskStr, ciscoLine, codeOf, classful, gwLast, matching, cidr, NULL0, isDefault, ciscoCmd, sameRoute, type SRoute, type RNode } from '../../engine/rt';
import { isIp, netOf } from '../../engine/term/net';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const pad = (s: string | number, n: number) => String(s).padEnd(n);
const deacc = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slug = (s: string) => deacc(s).toLowerCase().replace(/\s+/g, '-');

export const cur = () => node(G.S.term)!;
export const isCli = () => isRouter(cur());
export const terms = () => G.S.nodes.filter((n) => !n.fixed).map((n) => ({ id: n.id, name: n.kind === 'router' ? n.name + ' (CLI)' : n.name }));
const H = () => deacc(cur().name);
export function prompt() {
  const c = G.cli;
  return c.m === 'user' ? `${H()}>` : c.m === 'priv' ? `${H()}#` : c.m === 'conf' ? `${H()}(config)#` : `${H()}(config-if)#`;
}
const resolve = (t: string) => (isIp(t) ? t : G.S.nodes.find((n) => slug(n.name) === t.toLowerCase() || n.name.toLowerCase() === t.toLowerCase())?.ifs[0]?.ip ?? null);

// ---------- equipos (Linux) ----------
export function termNet(): SimNet {
  const n = cur();
  const i = n.ifs[0];
  const gw = n.routes.find(isDefault)?.via;
  return new SimNet({
    hostname: slug(n.name),
    user: isRouter(n) ? 'admin' : n.kind === 'server' ? 'root' : 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:' + (i?.ip ?? '0.0.0.0').split('.').slice(1).map((x) => (+x).toString(16).padStart(2, '0')).join(':'), ip: i?.ip, prefix: i?.prefix, up: true, carrier: !!i && ifUp(G.S, i), mtu: 1500 },
    gw,
    dns: [],
    lan: [],
    internet: false,
    wan: [],
    zone: {},
  });
}
function linuxPing(id: string, args: string[]): RunResult {
  const k = args.indexOf('-c');
  const n = k >= 0 ? Math.min(10, Math.max(1, parseInt(args[k + 1], 10) || 4)) : 4;
  const t = args.find((x, i) => !x.startsWith('-') && i !== k + 1);
  if (!t) return one('ping', args, [E('ping: usage error: Destination address required')], false);
  const ip = resolve(t);
  if (!ip) return one('ping', args, [E(`ping: ${t}: Name or service not known`)], false, 300);
  const p = pingE(G.S, id, ip);
  notePing(id, ip, p.res);
  gev.add('term-ping');
  const chunks: Chunk[] = [{ lines: [L('PING ', [t, 'key'], ` (${ip}) 56(84) bytes of data.`)] }];
  for (let s = 1; s <= n; s++) {
    if (p.res === 'ok') chunks.push({ wait: 450, lines: [L('64 bytes from ', [ip, 'val'], `: icmp_seq=${s} ttl=${64 - Math.max(0, p.back!.hops.length - 2)} time=`, [`${(0.6 + p.fwd.hops.length * 0.3 + s * 0.04).toFixed(2)} ms`, 'ok'])] });
    else if (p.res === 'unreach') chunks.push({ wait: 450, lines: [L('From ', [p.fromIp ?? '', 'val'], ` icmp_seq=${s} `, ['Destination Net Unreachable', 'err'])] });
    else if (p.res === 'ttl') chunks.push({ wait: 450, lines: [L('From ', [p.fromIp ?? '', 'val'], ` icmp_seq=${s} `, ['Time to live exceeded', 'err'])] });
    else chunks.push({ wait: 1000, lines: [] });
  }
  const got = p.res === 'ok' ? n : 0;
  chunks.push({ wait: 200, lines: [L(''), M(`--- ${t} ping statistics ---`), L(`${n} packets transmitted, ${got} received, `, ...(p.res === 'unreach' || p.res === 'ttl' ? [`+${n} errors, `] : []), [`${got ? 0 : 100}% packet loss`, got ? 'ok' : 'err']), ...(got ? [] : [M(`(${p.why})`)])] });
  return res('ping', args, chunks, p.res === 'ok');
}
function traceOut(id: string, ip: string, t: string, cisco: boolean): Chunk[] {
  const tr = traceE(G.S, id, ip, cisco ? 10 : 12);
  gev.add('trace');
  gev.add(`trace-${id}-${byIp(ip)?.id ?? ip}`);
  const nodes = tr.lines.filter((x) => x.node).map((x) => x.node);
  if (nodes.length >= 3 && new Set(nodes).size < nodes.length) gev.add('trace-loop');
  const head: Line[] = cisco ? [L('Type escape sequence to abort.'), L(`Tracing the route to ${ip}`), L('VRF info: (vrf in name/id, vrf out name/id)')] : [L(`traceroute to ${t} (${ip}), 30 hops max, 60 byte packets`)];
  const out: Chunk[] = [{ lines: head }];
  for (const l of tr.lines) {
    const ms = (k: number) => (cisco ? `${Math.max(1, Math.round(l.ttl * 0.6 + k * 0.4))} msec` : `${(0.5 + l.ttl * 0.35 + k * 0.07).toFixed(3)} ms`);
    const line = !l.ip
      ? L(`${String(l.ttl).padStart(cisco ? 3 : 2)}  `, ['* * *', 'err'])
      : cisco
        ? L(`${String(l.ttl).padStart(3)} `, [l.ip, l.mark ? 'err' : 'val'], l.mark ? `  ${l.mark}  ${l.mark}  ${l.mark}` : ` ${ms(0)} ${ms(1)} ${ms(2)}`)
        : L(`${String(l.ttl).padStart(2)}  `, [`${slug(nameOf(l.node!))} (${l.ip})`, l.mark ? 'err' : 'val'], l.mark ? `  ${ms(0)} ${l.mark}  ${ms(1)} ${l.mark}` : `  ${ms(0)}  ${ms(1)}  ${ms(2)}`);
    out.push({ wait: l.ip ? 380 : 1100, lines: [line] });
  }
  if (!tr.done) out.push({ wait: 200, lines: [M(`(no llega: ${pingE(G.S, id, ip).why}; corto aquí, el real seguiría hasta 30)`)] });
  return out;
}
function hostCmd(cmd: string, args: string[]): RunResult | null {
  const n = cur();
  if (cmd === 'ping') return linuxPing(n.id, args);
  if (cmd === 'traceroute' || cmd === 'tracepath' || cmd === 'mtr') {
    const t = args.find((x) => !x.startsWith('-'));
    if (!t) return one(cmd, args, [E('Usage: traceroute host')], false);
    const ip = resolve(t);
    if (!ip) return one(cmd, args, [E(`${t}: Name or service not known`)], false);
    return res(cmd, args, traceOut(n.id, ip, t, false));
  }
  if (cmd === 'ip' && /^(r|ro|rou|rout|route)$/.test(args[0] ?? '') && !args[1]) {
    gev.add('ip-route');
    const i = n.ifs[0];
    const gw = n.routes.find(isDefault)?.via;
    return one(cmd, args, [...(gw ? [L(['default', 'key'], ` via ${gw} dev eth0`)] : []), L(`${netOf(i.ip, i.prefix)}/${i.prefix} dev eth0 proto kernel scope link src ${i.ip}`)]);
  }
  if (cmd === 'help')
    return one('help', args, [M(`Órdenes en ${n.name}:`), L(['ping -c 4 <ip>'.padEnd(26), 'key'], ['¿llego y vuelvo?', 'mute']), L(['traceroute <ip>'.padEnd(26), 'key'], ['por qué routers pasa', 'mute']), L(['ip route'.padEnd(26), 'key'], ['la tabla del equipo: su red y su gateway', 'mute']), L(['ip a'.padEnd(26), 'key'], ['su IP', 'mute'])]);
  return null;
}

// ---------- la CLI del router ----------
function showRoute(n: RNode, filter?: string): Line[] {
  const R = rib(G.S, n);
  if (filter === 'static') R.on = R.on.filter((e) => e.code === 'S');
  const out: Line[] = [
    L('Codes: L - local, C - connected, S - static, * - candidate default'),
    L('       U - per-user static route, o - ODR, P - periodic downloaded static route'),
    L(''),
  ];
  const g = gwLast(rib(G.S, n));
  out.push(g ? L('Gateway of last resort is ', [g.via ?? g.dev ?? '', 'hl'], ' to network 0.0.0.0') : L('Gateway of last resort is not set'), L(''));
  const groups = new Map<string, typeof R.on>();
  for (const e of R.on.filter((x) => !isDefault(x))) {
    const [c, p] = classful(e.dst);
    const k = cidr(c, p);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const df = R.on.filter((x) => isDefault(x));
  for (const e of df) out.push(L([pad('S*', 6), 'key'], ciscoLine(e)));
  for (const [k, es] of groups) {
    const masks = new Set(es.map((e) => e.prefix)).size;
    const sub = es.length;
    if (masks > 1 || es.some((e) => e.prefix !== +k.split('/')[1])) out.push(L(`      ${k} is ${masks > 1 ? 'variably subnetted' : 'subnetted'}, ${sub} subnets${masks > 1 ? `, ${masks} masks` : ''}`));
    for (const e of es) out.push(L([pad(codeOf(e), 9), e.code === 'S' ? 'hl' : 'key'], ciscoLine(e)));
  }
  if (!R.on.length) out.push(M('(vacía: ninguna interfaz arriba)'));
  return out;
}
function showRouteFor(n: RNode, ip: string): Line[] {
  const m = matching(G.S, n, ip);
  if (!m.length) return [E('% Network not in table')];
  const w = m[0];
  const out: Line[] = [L(`Routing entry for ${cidr(w.dst, w.prefix)}${isDefault(w) ? ', supernet' : ''}`), L(`  Known via "${w.code === 'S' ? 'static' : 'connected'}", distance ${w.ad}, metric 0${isDefault(w) ? ', candidate default path' : ''}`), L('  Routing Descriptor Blocks:'), L('  * ', [w.via ?? `directly connected, via ${w.dev}`, 'hl'])];
  if (m.length > 1) out.push(M(`(también coinciden ${m.slice(1).map((e) => cidr(e.dst, e.prefix)).join(', ')}; gana la de prefijo más largo, /${w.prefix})`));
  return out;
}
function ipBrief(n: RNode): Line[] {
  return [L('Interface              IP-Address      OK? Method Status                Protocol'), ...n.ifs.map((i) => {
    const st = ifState(n, i.name);
    return L(pad(`GigabitEthernet${i.name.slice(1)}`, 23), pad(i.ip, 16), 'YES manual ', [pad(st, 22), st === 'up' ? 'ok' : 'err'], [st === 'up' ? 'up' : 'down', st === 'up' ? 'ok' : 'err']);
  })];
}
function runCfg(n: RNode, only?: boolean): Line[] {
  const rs = n.routes.map((r) => L(['ip route', 'key'], ciscoCmd(r).slice(8)));
  if (only) return rs.length ? rs : [M('(ninguna ruta estática)')];
  const out: Line[] = [L('Building configuration...'), L(''), L(`hostname ${H()}`), L('!')];
  for (const i of n.ifs) out.push(L(`interface GigabitEthernet${i.name.slice(1)}`), L(` ip address ${i.ip} ${maskStr(i.prefix)}`), ...(i.shut ? [L(' shutdown')] : []), L('!'));
  return [...out, ...rs, L('!'), L('end')];
}
function ciscoPing(n: RNode, ip: string): Line[] {
  const p = pingE(G.S, n.id, ip);
  notePing(n.id, ip, p.res);
  gev.add('cli-ping');
  const ch = p.res === 'ok' ? '!!!!!' : p.res === 'unreach' ? 'U.U.U' : p.res === 'ttl' ? '&&&&&' : '.....';
  const ok = p.res === 'ok';
  return [L('Type escape sequence to abort.'), L(`Sending 5, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:`), L([ch, ok ? 'ok' : 'err']), L(`Success rate is ${ok ? 100 : 0} percent (${ok ? 5 : 0}/5)${ok ? ', round-trip min/avg/max = 1/1/2 ms' : ''}`), ...(ok ? [] : [M(`(${p.why}; origen ${p.src})`)])];
}
const is = (w: string[], ...pat: string[]) => pat.length <= w.length && pat.every((p, i) => p.split('|').some((q) => w[i] === q || (q.length > 2 && w[i].length >= 2 && q.startsWith(w[i]))));
/** gi0/1, g0/1, gigabitethernet0/1, null0 → G0/1 o Null0 */
function ifArg(n: RNode, w: string[]): [string | null, number] {
  const t = (w[0] ?? '').toLowerCase();
  if (/^nu(l(l)?)?0?$/.test(t)) return w[0].endsWith('0') ? [NULL0, 1] : w[1] === '0' ? [NULL0, 2] : [null, 0];
  const m = (t + (w[1] && /^\d/.test(w[1]) ? w[1] : '')).match(/^g(?:i|ig|igabitethernet)?(\d\/\d+)$/);
  if (!m) return [null, 0];
  const i = ifOf(n, 'G' + m[1]);
  return [i ? i.name : null, w[1] && /^\d/.test(w[1]) ? 2 : 1];
}
/** ip route RED MÁSCARA [interfaz] [siguiente-salto] [distancia] */
function parseRoute(n: RNode, w: string[]): SRoute | string {
  const [d, m, ...rest] = w;
  if (!d || !isIp(d) || !m) return '% Uso: ip route <red> <máscara> <siguiente salto | interfaz> [distancia]';
  const p = prefixOf(m);
  if (p == null) return `% Máscara no válida: ${m}${/^\d+$/.test(m) ? ' (IOS quiere la máscara entera, p. ej. 255.255.255.0, no /24)' : ''}`;
  const r: SRoute = { dst: d, prefix: p };
  let k = 0;
  if (rest[k] && !isIp(rest[k]) && !/^\d+$/.test(rest[k])) {
    const [f, used] = ifArg(n, rest.slice(k));
    if (!f) return `% Interfaz no válida: ${rest[k]}`;
    r.dev = f;
    k += used;
  }
  if (rest[k] && isIp(rest[k])) r.via = rest[k++];
  if (rest[k] && /^\d+$/.test(rest[k])) r.ad = +rest[k++];
  if (rest[k]) return `% Invalid input detected at '${rest[k]}'`;
  if (!r.via && !r.dev) return '% Incomplete command. Falta el siguiente salto o la interfaz.';
  if (netOf(d, p) !== d) return `% Inconsistent address and mask (la red de ${d}/${p} es ${netOf(d, p)})`;
  return r;
}
function cliCmd(lineIn: string): RunResult {
  const raw = lineIn.trim().split(/\s+/).filter(Boolean);
  const c = G.cli;
  if (!raw.length) return one('', [], []);
  const w = raw.map((x) => x.toLowerCase());
  const args = raw.slice(1);
  gev.add('cli');
  if (w[0] === 'help' || w[0] === '?') {
    const T: [string, string][] = [
      ['enable  /  configure terminal', 'modo privilegiado y de configuración'],
      ['show ip route', 'la tabla de rutas (C, L, S, S*)'],
      ['show ip route 10.34.21.10', 'qué ruta usaría para esa IP'],
      ['show ip interface brief', 'interfaces, IP y si están arriba'],
      ['show running-config | include ip route', 'las estáticas configuradas'],
      ['ping 10.34.1.10  /  traceroute 10.34.1.10', 'probar desde el router'],
      ['ip route 10.34.10.0 255.255.255.0 10.34.255.2', 'ruta estática por siguiente salto'],
      ['ip route 0.0.0.0 0.0.0.0 10.34.255.10', 'ruta por defecto'],
      ['ip route 10.34.20.0 255.255.254.0 10.34.255.2 200', 'ruta flotante (distancia 200)'],
      ['ip route 10.34.0.0 255.255.0.0 Null0', 'descartar lo que no tiene ruta más concreta'],
      ['no ip route <red> <máscara> [salto]', 'borrar una estática'],
      ['interface g0/2, luego shutdown / no shutdown', 'apagar o encender una interfaz'],
    ];
    return one(raw[0], args, [M('CLI del router (estilo IOS). Se puede abreviar: conf t, sh ip ro, sh ip int br.'), ...T.map(([a, d]) => L([a.padEnd(52), 'key'], [d, 'mute']))]);
  }
  if (w[0] === 'clear') return { cmd: 'clear', args, chunks: [], ok: true, clear: true };
  if (w[0] === 'end') {
    if (c.m !== 'user') c.m = 'priv';
    return one(raw[0], args, []);
  }
  if (w[0] === 'exit') {
    c.m = c.m === 'if' ? 'conf' : c.m === 'conf' ? 'priv' : 'user';
    return one(raw[0], args, []);
  }
  if (w[0] === 'do' && (c.m === 'conf' || c.m === 'if')) return exec(raw.slice(1), w.slice(1));
  if (c.m === 'user' || c.m === 'priv') return exec(raw, w);
  return conf(raw, w);
}
function exec(raw: string[], w: string[]): RunResult {
  const c = G.cli;
  const n = cur();
  const args = raw.slice(1);
  const ok = (lines: Line[] = [], wait = 0) => one(raw[0], args, lines, true, wait);
  const bad = (t: string) => one(raw[0], args, [E(t)], false);
  if (is(w, 'enable')) {
    if (c.m === 'user') c.m = 'priv';
    return ok();
  }
  if (is(w, 'configure', 'terminal') || (w[0] === 'conf' && w[1] === 't')) {
    if (c.m === 'user') return bad('% Primero «enable».');
    c.m = 'conf';
    gev.add('cli-conf');
    return ok([M('Enter configuration commands, one per line.  End with CNTL/Z.')]);
  }
  if (is(w, 'show|sh')) {
    if (is(w, 'show|sh', 'ip', 'route|ro')) {
      gev.add('show-route');
      gev.add('show-route-' + n.id);
      if (w[3] && isIp(w[3])) {
        gev.add('show-route-ip');
        return ok(showRouteFor(n, w[3]));
      }
      return ok(showRoute(n, w[3] && 'static'.startsWith(w[3]) ? 'static' : undefined));
    }
    if (is(w, 'show|sh', 'ip', 'interface|int', 'brief|br')) {
      gev.add('show-brief');
      return ok(ipBrief(n));
    }
    if (is(w, 'show|sh', 'running-config|run')) {
      if (c.m === 'user') return bad('% Primero «enable».');
      gev.add('show-run');
      return ok(runCfg(n, raw.includes('|')));
    }
    return bad('% Prueba: show ip route, show ip route <ip>, show ip interface brief, show running-config');
  }
  if (w[0] === 'ping') {
    const ip = w[1] && resolve(w[1]);
    if (!ip) return bad('% Uso: ping <ip>');
    return ok(ciscoPing(n, ip), 900);
  }
  if (w[0] === 'traceroute' || w[0] === 'trace') {
    const ip = w[1] && resolve(w[1]);
    if (!ip) return bad('% Uso: traceroute <ip>');
    return res(raw[0], args, traceOut(n.id, ip, ip, true));
  }
  return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
}
function conf(raw: string[], w: string[]): RunResult {
  const c = G.cli;
  const n = cur();
  const args = raw.slice(1);
  const ok = (lines: Line[] = []) => one(raw[0], args, lines);
  const bad = (t: string) => one(raw[0], args, [E(t)], false);
  if (is(w, 'interface|int')) {
    const [f] = ifArg(n, raw.slice(1));
    if (!f || f === NULL0) return bad('% Interfaz no válida. Ejemplo: interface g0/2');
    c.m = 'if';
    c.ifc = f;
    gev.add('cli-int');
    return ok();
  }
  if (c.m === 'conf') {
    if (w[0] === 'ip' && w[1] === 'route') {
      const r = parseRoute(n, raw.slice(2));
      if (typeof r === 'string') return bad(r);
      const err = addR(n.id, r);
      if (err) return bad('% ' + err);
      const R = rib(G.S, n);
      const off = R.off.find((o) => sameRoute(o.r, r));
      return ok(off ? [M(`(guardada, pero no entra en la tabla: ${off.why})`)] : []);
    }
    if (w[0] === 'no' && w[1] === 'ip' && w[2] === 'route') {
      const [d, m, ...rest] = raw.slice(3);
      const p = m ? prefixOf(m) : null;
      if (!d || p == null) return bad('% Uso: no ip route <red> <máscara> [siguiente salto]');
      const via = rest.find((x) => isIp(x));
      const [dev] = rest.length && !isIp(rest[0]) ? ifArg(n, rest) : [null];
      const k = delR(n.id, { dst: d, prefix: p, ...(via ? { via } : {}), ...(dev ? { dev } : {}) });
      return k ? ok() : bad('%No matching route to delete');
    }
    if (w[0] === 'router') return bad('% Los protocolos de enrutamiento (OSPF…) llegan en el módulo 22. Aquí, todo a mano.');
    return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
  }
  if (is(w, 'shutdown|shut')) {
    setShut(n.id, c.ifc, true);
    return ok([L([`%LINK-5-CHANGED: Interface GigabitEthernet${c.ifc.slice(1)}, changed state to administratively down`, 'warn'])]);
  }
  if (is(w, 'no', 'shutdown|shut')) {
    setShut(n.id, c.ifc, false);
    const st = ifState(n, c.ifc);
    return ok([L([`%LINK-3-UPDOWN: Interface GigabitEthernet${c.ifc.slice(1)}, changed state to ${st === 'up' ? 'up' : 'down'}`, st === 'up' ? 'ok' : 'warn'])]);
  }
  if (w[0] === 'ip' && w[1] === 'address') return bad('% En este laboratorio las IP ya están puestas: el trabajo son las rutas.');
  return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
}

export function termPre(lineIn: string): RunResult | null {
  if (isCli()) return cliCmd(lineIn);
  const [cmd, ...args] = lineIn.trim().split(/\s+/).filter(Boolean);
  if (!cmd) return null;
  return hostCmd(cmd === 'sudo' ? args[0] : cmd, cmd === 'sudo' ? args.slice(1) : args);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
