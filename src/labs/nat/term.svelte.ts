// Terminales del laboratorio de NAT: la CLI de R-Borde (ip nat…, show ip nat translations, debug ip nat)
// y Linux en los equipos (curl, ping, dig, nc, ssh).
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, host, noteSend, setRole, aclAdd, aclDel, poolSet, poolDel, ruleSet, staticAdd, staticDel, clearTable, wait } from './store.svelte';
import { send, ifOf, outIf, xlRows, staticCmd, ruleCmd, aclCmd, poolCmd, longIf, isPrivate, inPub, hostByIp, type Proto, type Static } from '../../engine/nat';
import { isIp, prefixOf } from '../../engine/ipv4';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const pad = (s: string | number, n: number) => String(s).padEnd(n);

export const isCli = () => G.S.term === 'borde';
export const terms = () => [{ id: 'borde', name: 'R-Borde (CLI)' }, ...G.S.hosts.filter((h) => h.id !== 'web' && h.id !== 'dns').map((h) => ({ id: h.id, name: h.name }))];
export function prompt() {
  const c = G.cli;
  return c.m === 'user' ? 'R-Borde>' : c.m === 'priv' ? 'R-Borde#' : c.m === 'conf' ? 'R-Borde(config)#' : 'R-Borde(config-if)#';
}
const NAMES: Record<string, string> = { 'ifconfig.me': '203.0.113.80', 'web.example': '203.0.113.80', 'moodle.campus': '198.51.100.2', dns: '203.0.113.53' };
const resolve = (t: string) => (isIp(t) ? t : (NAMES[t.toLowerCase()] ?? null));

// ---------- equipos (Linux) ----------
export function termNet(): SimNet {
  const h = host(G.S.term) ?? host('pc1')!;
  return new SimNet({
    hostname: isCli() ? 'r-borde' : h.id === 'casa' ? 'casa' : h.name.toLowerCase(),
    user: isCli() ? 'admin' : h.kind === 'server' ? 'root' : 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:12:34:' + (h.ip.split('.')[3].padStart(2, '0')).slice(-2), ip: h.ip, prefix: h.id === 'casa' ? 24 : 24, up: true, carrier: true, mtu: 1500 },
    gw: h.id === 'casa' ? '192.0.2.1' : h.ip.replace(/\.\d+$/, '.1'),
    dns: ['203.0.113.53'],
    lan: [],
    internet: false,
    wan: [],
    zone: {},
  });
}
/** manda de verdad (modifica la tabla) y deja huella para las lecciones */
function go(proto: Proto, dst: string, dport?: number, o: { sport?: number; open?: boolean } = {}) {
  const t = send(G.S, { from: G.S.term, dst, proto, dport, sport: o.sport, open: o.open });
  noteSend(G.S.term, dst, dport, proto, t);
  gev.add('term-send');
  return t;
}
function curl(args: string[]): RunResult {
  const url = args.find((a) => !a.startsWith('-'));
  if (!url) return one('curl', args, [E('curl: try \'curl --help\' for more information')], false);
  const m = url.match(/^(?:(https?):\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/);
  if (!m) return one('curl', args, [E(`curl: (3) URL rejected: ${url}`)], false);
  const ip = resolve(m[2]);
  if (!ip) return one('curl', args, [E(`curl: (6) Could not resolve host: ${m[2]}`)], false, 300);
  const port = m[3] ? +m[3] : m[1] === 'https' ? 443 : 80;
  const t = go('tcp', ip, port);
  if (t.res === 'ok') {
    const dn = t.steps.find((s) => s.k === 'nat' && s.kind === 'dnat');
    const T = dn && dn.k === 'nat' ? hostByIp(G.S, dn.after.dst) : hostByIp(G.S, ip);
    if (ip === '203.0.113.80') {
      gev.add('ifconfig');
      gev.add(`ifconfig-${G.S.term}-${t.seen?.ip}`);
      return one('curl', args, [L([t.seen!.ip, 'val']), M(`(es la IP con la que te ve Internet; la tuya es ${host(G.S.term)?.ip})`)], true, 500);
    }
    const who = T?.name ?? ip;
    return one('curl', args, [L('<!doctype html><title>', [who === 'Moodle' ? 'Moodle UMCC' : who, 'val'], '</title>'), M(`(${t.why})`)], true, 500);
  }
  if (t.res === 'refused') return one('curl', args, [E(`curl: (7) Failed to connect to ${m[2]} port ${port}: Connection refused`), M(`(${t.why})`)], false, 400);
  if (t.res === 'exhausted') return one('curl', args, [E(`curl: (28) Failed to connect to ${m[2]} port ${port}: Connection timed out`), M(`(${t.why})`)], false, 1500);
  return one('curl', args, [E(`curl: (28) Failed to connect to ${m[2]} port ${port} after 10001 ms: Timeout was reached`), M(`(${t.why})`)], false, 1500);
}
function hostCmd(cmd: string, args: string[]): RunResult | null {
  const h = host(G.S.term)!;
  if (cmd === 'curl' || cmd === 'wget') return curl(args.filter((a) => a !== '-s' && a !== '-I' && a !== '-k'));
  if (cmd === 'ping') {
    const tgt = args.find((a, i) => !a.startsWith('-') && args[i - 1] !== '-c');
    const ip = tgt && resolve(tgt);
    if (!ip) return one('ping', args, [E(`ping: ${tgt ?? ''}: Name or service not known`)], false);
    const t = go('icmp', ip);
    const chunks: Chunk[] = [{ lines: [L(`PING ${tgt} (${ip}) 56(84) bytes of data.`)] }];
    for (let k = 1; k <= 4; k++) chunks.push(t.res === 'ok' ? { wait: 400, lines: [L(`64 bytes from ${ip}: icmp_seq=${k} ttl=${isPrivate(ip) ? 63 : 52} time=`, [`${(isPrivate(ip) ? 0.8 : 18) + k * 0.3}`.slice(0, 4) + ' ms', 'ok'])] } : { wait: 1000, lines: [] });
    chunks.push({ wait: 200, lines: [L(''), M(`--- ${tgt} ping statistics ---`), L(`4 packets transmitted, ${t.res === 'ok' ? 4 : 0} received, `, [`${t.res === 'ok' ? 0 : 100}% packet loss`, t.res === 'ok' ? 'ok' : 'err']), ...(t.res === 'ok' ? [] : [M(`(${t.why})`)])] });
    return res('ping', args, chunks, t.res === 'ok');
  }
  if (cmd === 'dig' || cmd === 'nslookup' || cmd === 'host') {
    const at = args.find((a) => a.startsWith('@'))?.slice(1) ?? '203.0.113.53';
    const name = args.find((a) => !a.startsWith('@') && !a.startsWith('+')) ?? 'umcc.cu';
    const t = go('udp', at, 53);
    if (t.res !== 'ok') return one(cmd, args, [L(';; communications error to ', [`${at}#53`, 'err'], ': timed out'), E(';; no servers could be reached'), M(`(${t.why})`)], false, 1500);
    return one(cmd, args, [M(`;; ->>HEADER<<- opcode: QUERY, status: NOERROR`), L(';; ANSWER SECTION:'), L(`${name}.		300	IN	A	`, ['200.55.140.1', 'val']), M(`;; SERVER: ${at}#53(${at}) (UDP)`)], true, 400);
  }
  if (cmd === 'nc' || cmd === 'ncat' || cmd === 'telnet') {
    const rest = args.filter((a) => !a.startsWith('-'));
    const ip = rest[0] && resolve(rest[0]);
    const port = +(rest[1] ?? 0);
    if (!ip || !port) return one(cmd, args, [E('uso: nc -vz <ip> <puerto>')], false);
    const t = go(args.includes('-u') ? 'udp' : 'tcp', ip, port);
    if (t.res === 'ok') return one(cmd, args, [L(`Connection to ${rest[0]} ${port} port [tcp/*] `, ['succeeded!', 'ok'])], true, 300);
    if (t.res === 'refused') return one(cmd, args, [E(`nc: connect to ${rest[0]} port ${port} (tcp) failed: Connection refused`)], false, 300);
    return one(cmd, args, [E(`nc: connect to ${rest[0]} port ${port} (tcp) failed: Connection timed out`), M(`(${t.why})`)], false, 1500);
  }
  if (cmd === 'ssh') {
    const pi = args.indexOf('-p');
    const port = pi >= 0 ? +args[pi + 1] : 22;
    const tgt = args.filter((a, i) => !a.startsWith('-') && i !== pi + 1)[0]?.split('@').pop();
    const ip = tgt && resolve(tgt);
    if (!ip) return one('ssh', args, [E('usage: ssh [-p port] destination')], false);
    const t = go('tcp', ip, port, { open: true });
    if (t.res === 'ok') {
      const T = hostByIp(G.S, ip) ?? (inPub(G.S, ip) ? host('moodle') : null);
      gev.add(`ssh-ok-${G.S.term}-${port}`);
      return one('ssh', args, [L(['Welcome to Ubuntu 24.04 LTS', 'ok']), L(`root@${(T?.name ?? 'servidor').toLowerCase()}:~# `), M('(sesión simulada: la conexión queda abierta en la tabla de NAT, 24 h)')], true, 600);
    }
    if (t.res === 'refused') return one('ssh', args, [E(`ssh: connect to host ${tgt} port ${port}: Connection refused`)], false, 300);
    return one('ssh', args, [E(`ssh: connect to host ${tgt} port ${port}: Connection timed out`), M(`(${t.why})`)], false, 1500);
  }
  if (cmd === 'help')
    return one('help', args, [
      M(`Órdenes en ${h.name}:`),
      ...([
        ['curl ifconfig.me', '¿con qué IP me ve Internet?'],
        ['curl https://203.0.113.80', 'abrir una web de fuera'],
        ['ping 203.0.113.80', 'un ping hacia fuera'],
        ['dig @203.0.113.53 umcc.cu', 'una consulta DNS (UDP 53)'],
        ['nc -vz 198.51.100.2 443', '¿está abierto ese puerto?'],
        ['ssh -p 2222 root@198.51.100.2', 'SSH (se queda abierta)'],
        ['ip a  /  ip route', 'tu IP y tu gateway'],
      ] as [string, string][]).map(([a, d]) => L([a.padEnd(34), 'key'], [d, 'mute'])),
    ]);
  return null;
}

// ---------- la CLI del router ----------
function showXl(verbose: boolean): Line[] {
  gev.add('show-xl');
  const rows = xlRows(G.S);
  if (!rows.length) return [M('(tabla vacía)')];
  const out: Line[] = [L(['Pro  Inside global         Inside local          Outside local         Outside global', 'key'])];
  rows.forEach((r, i) => {
    out.push(L([pad(r[0], 5), r[0] === '---' ? 'mute' : ''], [pad(r[1], 22), 'val'], pad(r[2], 22), pad(r[3], 22), r[4]));
    if (verbose && i >= G.S.statics.length) {
      const x = G.S.xl[i - G.S.statics.length];
      out.push(M(`  create 00:00:${String(10 + i).padStart(2, '0')}, use 00:00:0${i}, timeout:${x.ttl * 1000}, left ${fmt(x.ttl)}${x.open ? ', abierta' : ''}`));
    }
  });
  out.push(M(`Total number of translations: ${rows.length}`));
  return out;
}
const fmt = (s: number) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
function stats(): Line[] {
  gev.add('show-stats');
  const S = G.S;
  const role = (r: 'inside' | 'outside') => S.ifs.filter((i) => i.role === r).map((i) => longIf(i.name)).join(', ') || '(ninguna)';
  const pl = S.rule?.pool ? S.pools.find((p) => p.name === S.rule!.pool) : null;
  const used = pl ? new Set(S.xl.map((x) => x.ig)).size : 0;
  return [
    L(`Total active translations: ${S.statics.length + S.xl.length} (${S.statics.length} static, ${S.xl.length} dynamic; ${S.xl.length} extended)`),
    L('Outside interfaces:'), L(['  ' + role('outside'), S.ifs.some((i) => i.role === 'outside') ? 'val' : 'err']),
    L('Inside interfaces:'), L(['  ' + role('inside'), S.ifs.some((i) => i.role === 'inside') ? 'val' : 'err']),
    L(`Hits: ${S.stats.hits}  Misses: ${S.stats.misses}`),
    L(`Expired translations: ${S.stats.expired}`),
    L('Dynamic mappings:'),
    ...(S.rule ? [L(`-- Inside Source`), L(`[Id: 1] access-list 1 ${S.rule.iface ? `interface ${longIf(S.rule.iface)}` : `pool ${S.rule.pool}`} refcount ${S.xl.length}${S.rule.overload ? '' : ''}`), ...(pl ? [L(` pool ${pl.name}: netmask 255.255.255.248`), L(`        start ${pl.start} end ${pl.end}`), L(`        type generic, total addresses ${ipCount(pl.start, pl.end)}, allocated ${used} (${Math.round((used * 100) / ipCount(pl.start, pl.end))}%), misses ${S.stats.misses}`)] : [])] : [M('  (ninguna regla dinámica)')]),
  ];
}
const ipCount = (a: string, b: string) => +b.split('.')[3] - +a.split('.')[3] + 1;
function runCfg(only: boolean): Line[] {
  gev.add('show-run');
  const S = G.S;
  const nat: Line[] = [...S.pools.map((p) => L(poolCmd(p))), ...(S.rule ? [L(ruleCmd(S.rule))] : []), ...S.statics.map((s) => L(staticCmd(s))), ...S.acl.map((a) => L(aclCmd(a)))];
  if (only) {
    const roles = S.ifs.filter((i) => i.role).map((i) => L(` ip nat ${i.role}`, ['   ! ' + i.name, 'mute']));
    return [...roles, ...nat].length ? [...roles, ...nat] : [M('(nada de NAT configurado)')];
  }
  const out: Line[] = [L('Building configuration...'), L(''), L('hostname R-Borde'), L('!')];
  for (const i of S.ifs) out.push(L(`interface ${longIf(i.name)}`), L(` ip address ${i.ip} ${i.prefix === 24 ? '255.255.255.0' : '255.255.255.248'}`), ...(i.role ? [L([` ip nat ${i.role}`, 'hl'])] : []), L('!'));
  return [...out, ...nat.map((l) => l), L(`ip route 0.0.0.0 0.0.0.0 ${S.gw}`), L('!'), L('end')];
}
const is = (w: string[], ...pat: string[]) => pat.length <= w.length && pat.every((p, i) => p.split('|').some((q) => w[i] === q || (q.length > 2 && w[i].length >= 2 && q.startsWith(w[i]))));
function ifArg(a: string, b?: string): string | null {
  const t = (a + (b && /^\d/.test(b) ? b : '')).toLowerCase();
  const m = t.match(/^g(?:i|ig|igabitethernet)?(\d\/\d+)$/);
  return m && ifOf(G.S, 'G' + m[1]) ? 'G' + m[1] : null;
}
/** ip nat inside source static [tcp|udp] L [lp] G [gp]  (sin «ip nat inside source») */
function parseStatic(w: string[]): Static | string {
  let k = 0;
  let proto: 'tcp' | 'udp' | undefined;
  if (w[0] === 'tcp' || w[0] === 'udp') proto = w[k++] as 'tcp' | 'udp';
  const local = w[k++];
  if (!local || !isIp(local)) return '% Uso: ip nat inside source static [tcp|udp] <ip local> [puerto] <ip global> [puerto]';
  if (proto) {
    const lp = +w[k++],
      g = w[k++],
      gp = +w[k++];
    if (!lp || !g || !isIp(g) || !gp) return '% Con tcp/udp: ip nat inside source static tcp <ip local> <puerto> <ip global> <puerto>';
    return { proto, local, lport: lp, global: g, gport: gp };
  }
  const g = w[k++];
  if (!g || !isIp(g)) return '% Falta la IP global';
  if (w[k]) return `% Invalid input detected at '${w[k]}'`;
  return { local, global: g };
}
function cliCmd(lineIn: string): RunResult {
  const raw = lineIn.trim().split(/\s+/).filter(Boolean);
  const c = G.cli;
  if (!raw.length) return one('', [], []);
  const w = raw.map((x) => x.toLowerCase());
  const args = raw.slice(1);
  gev.add('cli');
  // los mensajes de debug que han salido desde la última orden
  const dbg: Line[] = G.dbg.length ? [M('(mensajes de debug desde la última orden)'), ...G.dbg.map((t) => L([t, 'hl']))] : [];
  G.dbg = [];
  let r: RunResult;
  if (w[0] === '?' || w[0] === 'help') {
    const T: [string, string][] = [
      ['enable  /  configure terminal', 'modo privilegiado y de configuración'],
      ['show ip nat translations [verbose]', 'la tabla de traducciones'],
      ['show ip nat statistics', 'interfaces inside/outside, pool, aciertos'],
      ['show running-config | include nat', 'lo configurado de NAT'],
      ['debug ip nat  /  undebug all', 'ver cada traducción'],
      ['clear ip nat translation *', 'vaciar la tabla dinámica'],
      ['interface g0/0  →  ip nat inside', 'marcar el lado de dentro'],
      ['interface g0/2  →  ip nat outside', 'marcar el lado de fuera'],
      ['access-list 1 permit 10.34.0.0 0.0.255.255', 'quién se traduce'],
      ['ip nat inside source list 1 interface g0/2 overload', 'PAT con la IP del router'],
      ['ip nat pool PUB 198.51.100.4 198.51.100.6 netmask 255.255.255.248', 'un pool de IP públicas'],
      ['ip nat inside source list 1 pool PUB [overload]', 'NAT dinámico con el pool'],
      ['ip nat inside source static 10.34.1.10 198.51.100.3', 'NAT estático 1:1'],
      ['ip nat inside source static tcp 10.34.1.10 443 198.51.100.2 443', 'redirigir un puerto'],
    ];
    r = one(raw[0], args, [M('CLI del router (estilo IOS). Se puede abreviar: conf t, sh ip nat tr.'), ...T.map(([a, d]) => L([a.padEnd(70), 'key'], [d, 'mute']))]);
  } else if (w[0] === 'clear' && w[1] !== 'ip') r = { cmd: 'clear', args, chunks: [], ok: true, clear: true };
  else if (w[0] === 'end') {
    if (c.m !== 'user') c.m = 'priv';
    r = one(raw[0], args, []);
  } else if (w[0] === 'exit') {
    c.m = c.m === 'if' ? 'conf' : c.m === 'conf' ? 'priv' : 'user';
    r = one(raw[0], args, []);
  } else if (w[0] === 'do' && (c.m === 'conf' || c.m === 'if')) r = exec(raw.slice(1), w.slice(1));
  else r = c.m === 'user' || c.m === 'priv' ? exec(raw, w) : conf(raw, w);
  if (dbg.length) r = { ...r, chunks: [{ lines: dbg }, ...r.chunks] };
  return r;
}
function exec(raw: string[], w: string[]): RunResult {
  const c = G.cli;
  const args = raw.slice(1);
  const ok = (lines: Line[] = []) => one(raw[0], args, lines);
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
    if (is(w, 'show|sh', 'ip', 'nat', 'translations|tr')) return ok(showXl(w[4]?.startsWith('v') ?? false));
    if (is(w, 'show|sh', 'ip', 'nat', 'statistics|st')) return ok(stats());
    if (is(w, 'show|sh', 'access-lists|acc')) {
      gev.add('show-acl');
      return ok(G.S.acl.length ? [L('Standard IP access list 1'), ...G.S.acl.map((a, i) => L(`    ${(i + 1) * 10} ${aclCmd(a).replace('access-list 1 ', '')}`))] : [M('(no hay ninguna)')]);
    }
    if (is(w, 'show|sh', 'ip', 'interface|int', 'brief|br'))
      return ok([L('Interface              IP-Address      OK? Method Status                Protocol'), ...G.S.ifs.map((i) => L(pad(longIf(i.name), 23), pad(i.ip, 16), 'YES manual ', [pad('up', 22), 'ok'], ['up', 'ok']))]);
    if (is(w, 'show|sh', 'running-config|run')) {
      if (c.m === 'user') return bad('% Primero «enable».');
      return ok(runCfg(raw.includes('|')));
    }
    return bad('% Prueba: show ip nat translations, show ip nat statistics, show access-lists, show running-config | include nat');
  }
  if (is(w, 'debug', 'ip', 'nat')) {
    if (c.m === 'user') return bad('% Primero «enable».');
    G.debug = true;
    gev.add('debug-on');
    return ok([L('IP NAT debugging is on'), M('(los mensajes salen en la consola cuando algo se traduce: manda tráfico desde el mapa o desde un PC y vuelve aquí)')]);
  }
  if (is(w, 'undebug', 'all') || is(w, 'no', 'debug', 'all') || w[0] === 'u') {
    G.debug = false;
    return ok([L('All possible debugging has been turned off')]);
  }
  if (is(w, 'clear', 'ip', 'nat', 'translation|translations') && w[4] === '*') {
    if (c.m === 'user') return bad('% Primero «enable».');
    clearTable();
    return ok();
  }
  if (w[0] === 'ping') {
    const ip = w[1];
    if (!ip || !isIp(ip)) return bad('% Uso: ping <ip>');
    const okp = !isPrivate(ip) ? !!hostByIp(G.S, ip) || ip === G.S.gw : !!hostByIp(G.S, ip);
    return one(raw[0], args, [L('Type escape sequence to abort.'), L(`Sending 5, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:`), L([okp ? '!!!!!' : '.....', okp ? 'ok' : 'err']), L(`Success rate is ${okp ? 100 : 0} percent (${okp ? 5 : 0}/5)`), ...(okp && !isPrivate(ip) ? [M(`(desde el router sale con su IP pública ${outIf(G.S).ip}: no hace falta NAT)`)] : [])], okp, 900);
  }
  return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
}
function conf(raw: string[], w: string[]): RunResult {
  const c = G.cli;
  const args = raw.slice(1);
  const ok = (lines: Line[] = []) => one(raw[0], args, lines);
  const bad = (t: string) => one(raw[0], args, [E(t)], false);
  if (is(w, 'interface|int')) {
    const f = ifArg(raw[1] ?? '', raw[2]);
    if (!f) return bad('% Interfaz no válida. Ejemplo: interface g0/2');
    c.m = 'if';
    c.ifc = f;
    gev.add('cli-int');
    return ok();
  }
  if (c.m === 'if') {
    if (is(w, 'ip', 'nat', 'inside|outside')) {
      setRole(c.ifc, w[2].startsWith('i') ? 'inside' : 'outside');
      return ok();
    }
    if (is(w, 'no', 'ip', 'nat')) {
      setRole(c.ifc, null);
      return ok();
    }
    if (is(w, 'shutdown|shut') || is(w, 'no', 'shutdown')) return bad('% En este laboratorio las interfaces se quedan encendidas.');
    return bad(`% Invalid input detected: ${raw.join(' ')}  (aquí: ip nat inside, ip nat outside, exit)`);
  }
  const neg = w[0] === 'no';
  const W = neg ? w.slice(1) : w;
  const R = neg ? raw.slice(1) : raw;
  if (W[0] === 'access-list') {
    if (W[1] !== '1') return bad('% En este laboratorio se usa la access-list 1');
    if (neg && !W[2]) {
      for (const a of [...G.S.acl]) aclDel(a);
      return ok();
    }
    if (W[2] !== 'permit') return bad('% Uso: access-list 1 permit <red> <wildcard>  |  permit host <ip>  |  permit any');
    let a: { net: string; wild: string };
    if (W[3] === 'any') a = { net: '0.0.0.0', wild: '255.255.255.255' };
    else if (W[3] === 'host' && isIp(W[4] ?? '')) a = { net: W[4], wild: '0.0.0.0' };
    else if (isIp(W[3] ?? '') && isIp(W[4] ?? '')) {
      if (prefixOf(W[4]) != null && W[4] !== '0.0.0.0' && W[4].startsWith('255')) return bad(`% ${W[4]} parece una máscara. La ACL quiere la wildcard: la máscara al revés (255.255.255.0 → 0.0.0.255).`);
      a = { net: W[3], wild: W[4] };
    } else if (isIp(W[3] ?? '') && !W[4]) a = { net: W[3], wild: '0.0.0.0' };
    else return bad('% Uso: access-list 1 permit 10.34.0.0 0.0.255.255');
    if (neg) aclDel(a);
    else aclAdd(a);
    return ok();
  }
  if (W[0] === 'ip' && W[1] === 'nat' && W[2] === 'pool') {
    const name = R[3];
    if (!name) return bad('% Uso: ip nat pool NOMBRE <primera> <última> netmask <máscara>');
    if (neg) {
      poolDel(name);
      return ok();
    }
    const [a, b] = [W[4], W[5]];
    let p: number | null = null;
    if (W[6] === 'netmask') p = prefixOf(W[7] ?? '');
    else if (W[6] === 'prefix-length') p = +W[7] || null;
    if (!isIp(a ?? '') || !isIp(b ?? '') || p == null) return bad('% Uso: ip nat pool PUB 198.51.100.4 198.51.100.6 netmask 255.255.255.248');
    const e = poolSet({ name, start: a, end: b, prefix: p });
    return e ? bad('% ' + e) : ok();
  }
  if (W[0] === 'ip' && W[1] === 'nat' && W[2] === 'inside' && W[3] === 'source') {
    if (W[4] === 'list') {
      if (W[5] !== '1') return bad('% Usa la list 1');
      if (neg) {
        ruleSet(null);
        return ok([M('(las traducciones dinámicas que ya hay siguen hasta que caduquen o hagas clear ip nat translation *)')]);
      }
      const ov = W.includes('overload');
      if (W[6] === 'pool') {
        const name = R[7];
        if (!G.S.pools.some((p) => p.name === name)) return bad(`%Pool ${name ?? ''} not found`);
        ruleSet({ pool: name, overload: ov });
        return ok();
      }
      if (W[6] === 'interface') {
        const f = ifArg(R[7] ?? '', R[8]);
        if (!f) return bad('% Interfaz no válida');
        if (!ov) return bad('% Con interface hay que poner overload (todos comparten la IP del router)');
        ruleSet({ iface: f, overload: true });
        return ok();
      }
      return bad('% Uso: ip nat inside source list 1 pool NOMBRE [overload]  |  list 1 interface g0/2 overload');
    }
    if (W[4] === 'static') {
      const s = parseStatic(W.slice(5));
      if (typeof s === 'string') return bad(s);
      if (neg) {
        staticDel(s);
        return ok();
      }
      const e = staticAdd(s);
      return e ? bad('% ' + e) : ok();
    }
  }
  if (W[0] === 'ip' && W[1] === 'route') return bad('% La ruta por defecto ya está puesta. Aquí toca NAT.');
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
export { wait as passTime };
