// Los terminales del laboratorio: el de los PC (Linux), el del router Linux (subinterfaces con ip link)
// y la CLI del switch (estilo IOS, la de muchos switches gestionables) para las SVI.
import { SimNet, isIp, netOf, maskOf, n2ip, bcastOf, ip2n, type NetSpec } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { ivFlow, ivTrace, sceneOf, lookup, routeLine, ifTrouble, vOfSeg, ifSeg, hostSeg, sviSeg, portOf, untaggedOn, WAN, FW, SW, HOPS, TTL0, type IvOut } from '../../engine/ivr';
import { table } from '../../engine/gw';
import { G, gev, host, byIp, nameOfIp, noteFlow, addSub, setIf, delSub, setFwd, setSvi, delSvi, setRouting, setPort, addVlan, delVlan, sviName } from './store.svelte';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-');
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);

export const isRtr = () => G.S.term === FW && G.S.r?.os === 'linux';
export const isCli = () => G.S.term === SW;
/** quién puede tener terminal: los PC Linux, el router si es Linux y el switch */
export function terms() {
  const t: { id: string; name: string }[] = G.S.hosts.filter((h) => h.os === 'linux' && h.kind !== 'printer').map((h) => ({ id: h.id, name: h.name }));
  if (G.S.r?.os === 'linux') t.push({ id: FW, name: G.S.r.name });
  t.push({ id: SW, name: G.S.sw.name + ' (CLI)' });
  return t;
}

// ---------- la red que ve el intérprete normal ----------
export function termNet(): SimNet {
  if (isCli()) return new SimNet({ hostname: slug(G.S.sw.name), user: 'admin', iface: { name: 'vlan1', kind: 'ether', mac: G.S.sw.mac, up: true, carrier: true, mtu: 1500 }, dns: [], lan: [], internet: false, wan: [], zone: {} });
  if (isRtr()) {
    const r = G.S.r!;
    const e0 = r.ifs.find((i) => i.name === 'eth0')!;
    return new SimNet({ hostname: 'router', user: 'root', iface: { name: 'eth0', kind: 'ether', mac: e0.mac, up: e0.up, carrier: true, mtu: 1500 }, dns: [], lan: [], internet: G.S.internet, wan: [], zone: {} });
  }
  const h = host(G.S.term) ?? G.S.hosts[0];
  const live = h ? !/^x:/.test(hostSeg(G.S, h)) : false;
  const spec: NetSpec = {
    hostname: slug(h?.name ?? 'pc'),
    user: 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: h?.mac ?? '52:54:00:00:00:01', ip: h?.ip || undefined, prefix: h?.ip ? h.prefix : undefined, up: !!h?.on, carrier: live, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true },
    gw: h?.gw || undefined,
    dns: [],
    lan: [],
    internet: G.S.internet,
    wan: WAN.map((w) => ({ ip: w.ip, name: w.name, up: true })),
    zone: {},
    hops: HOPS.map((x, k) => ({ ip: x.ip, name: x.name, ms: 4 + k * 6 })),
    hosts: Object.fromEntries([...G.S.hosts.filter((x) => x.id !== h?.id).map((x) => [slug(x.name), x.ip]), ...WAN.map((w) => [w.name, w.ip])]),
    reach: (ip) => {
      const o = ivFlow(G.S, h!.id, ip, { count: 1 });
      if (o.res === 'ok') return { ok: true, ttl: o.echoes[0].ttl ?? 64, ms: o.echoes[0].ms ?? 1 };
      return { ok: false, why: o.res === 'no-route' ? 'no-route' : o.res === 'unreach' || o.res === 'host-unreach' ? 'host-unreach' : 'timeout', from: o.p.from };
    },
  };
  return new SimNet(spec);
}

// ---------- órdenes comunes: ping, traceroute, nc ----------
function target(t: string | undefined) {
  if (!t) return '';
  if (isIp(t)) return t;
  const h = G.S.hosts.find((x) => slug(x.name) === t.toLowerCase());
  return h ? h.ip : (WAN.find((w) => w.name === t)?.ip ?? '');
}
function pingCmd(src: string, args: string[]): RunResult {
  const k = args.indexOf('-c');
  const n = k >= 0 ? Math.min(10, Math.max(1, parseInt(args[k + 1], 10) || 4)) : 4;
  const skip = new Set([k + 1].filter((x) => x > 0));
  const t = args.find((x, i) => !x.startsWith('-') && !skip.has(i));
  if (!t) return one('ping', args, [E('ping: usage error: Destination address required')], false);
  const ip = target(t);
  if (!ip) return one('ping', args, [E(`ping: ${t}: Name or service not known`)], false, 300);
  const o = ivFlow(G.S, src, ip, { count: n });
  G.S.cache = o.cache;
  noteFlow(src, ip, o, 'icmp');
  G.legs = o.legs;
  gev.add('term-ping');
  if (o.res === 'no-route' || o.res === 'down') return one('ping', args, [E('ping: connect: Network is unreachable')], false, 120);
  const shown = t !== ip ? `${t} (${ip})` : ip;
  const chunks: Chunk[] = [{ lines: [L('PING ', [t, 'key'], ` (${ip}) 56(84) bytes of data.`)] }];
  const MSG: Record<string, [string, string]> = { unreach: ['Destination Host Unreachable', 'err'], 'host-unreach': ['Destination Host Unreachable', 'err'], 'net-unreach': ['Destination Net Unreachable', 'err'], ttl: ['Time to live exceeded', 'warn'] };
  for (const e of o.echoes) {
    if (e.ok) chunks.push({ wait: 600, lines: [L('64 bytes from ', [shown, 'val'], `: icmp_seq=${e.seq} `, [`ttl=${e.ttl}`, 'hl'], ' time=', [`${e.ms} ms`, 'ok'])] });
    else if (MSG[e.res]) chunks.push({ wait: e.seq === 1 ? 2400 : 600, lines: [L(`From ${e.from} icmp_seq=${e.seq} `, MSG[e.res])] });
    else chunks.push({ wait: 1000, lines: [] });
  }
  const got = o.echoes.filter((e) => e.ok).length;
  const errs = o.echoes.filter((e) => MSG[e.res]).length;
  const loss = Math.round(((n - got) / n) * 100);
  const st: Line[] = [L(''), M(`--- ${t} ping statistics ---`), L(`${n} packets transmitted, ${got} received, ${errs ? `+${errs} errors, ` : ''}`, [`${loss}% packet loss`, loss ? 'err' : 'ok'], `, time ${(n - 1) * 1001 + 3}ms`)];
  if (o.why === 'rule') st.push(M(`(el firewall descartó el ping en ${o.p.verdict?.ifc}: sin aviso, solo silencio)`));
  chunks.push({ wait: 300, lines: st });
  return res('ping', args, chunks, got > 0);
}
function traceCmd(src: string, args: string[], cmd: string): RunResult {
  const t = args.find((x) => !x.startsWith('-'));
  if (!t) return one(cmd, args, [L(`Uso: ${cmd} <destino>`)], false);
  const ip = target(t);
  if (!ip) return one(cmd, args, [E(`${t}: Name or service not known`)], false, 300);
  const tr = ivTrace(G.S, src, ip);
  G.S.cache = tr.cache;
  gev.add('traceroute');
  if (tr.hops[0]?.ip) gev.add('trace-first-' + tr.hops[0].ip);
  if (tr.res === 'down' || tr.res === 'no-route') return one(cmd, args, [E('connect: Network is unreachable')], false, 200);
  const chunks: Chunk[] = [{ lines: [L(`traceroute to ${t} (${ip}), 30 hops max, 60 byte packets`)] }];
  if (tr.res === 'unreach') {
    chunks.push({ wait: 3000, lines: [L(' 1  ', ['* * * (nadie contesta al ARP del gateway)', 'err'])] });
    return res(cmd, args, chunks, false);
  }
  const me = host(src);
  for (const x of tr.hops) {
    const n = String(x.n).padStart(2, ' ');
    if (!x.ip) chunks.push({ wait: 900, lines: [L(`${n}  `, ['* * *', 'mute'])] });
    else {
      const ms = (k: number) => (x.ms! * (0.92 + k * 0.06)).toFixed(3) + ' ms' + (x.mark ? ' ' + x.mark : '');
      const nm = me && x.ip === me.gw ? '_gateway' : slug(nameOfIp(x.ip).replace(/ \(.*\)$/, '')) || x.ip;
      chunks.push({ wait: 350, lines: [L(`${n}  `, [nm, 'key'], ` (${x.ip})  `, [ms(0), x.mark ? 'err' : ''], `  ${ms(1)}  ${ms(2)}`)] });
    }
  }
  if (tr.res !== 'ok' && !tr.hops.at(-1)?.mark) chunks.push({ wait: 200, lines: [M('(el simulador corta aquí: el traceroute real seguiría con * * * hasta el salto 30)')] });
  return res(cmd, args, chunks, tr.res === 'ok');
}
function ncCmd(src: string, args: string[]): RunResult {
  const pos = args.filter((x) => !x.startsWith('-'));
  const [t, ps] = pos;
  const port = parseInt(ps, 10);
  if (!t || !(port >= 1 && port <= 65535)) return one('nc', args, [L('Uso en el simulador: nc -zv <host> <puerto>')], false);
  const ip = target(t);
  if (!ip) return one('nc', args, [E(`nc: getaddrinfo for host "${t}" port ${port}: Name or service not known`)], false, 300);
  const o = ivFlow(G.S, src, ip, { proto: 'tcp', port });
  G.S.cache = o.cache;
  noteFlow(src, ip, o, 'tcp', port);
  G.legs = o.legs;
  gev.add('term-nc');
  const svc = byIp(ip)?.svc[String(port)] ?? 'tcp';
  const tt = o.tcp;
  if (tt === 'open') return one('nc', args, [L(`Connection to ${t} (${ip}) ${port} port [tcp/${slug(svc)}] `, ['succeeded!', 'ok'])], true, 200);
  if (tt === 'refused') return one('nc', args, [E(`nc: connect to ${t} (${ip}) port ${port} (tcp) failed: Connection refused`)], false, 200);
  if (tt === 'timeout') return one('nc', args, [E(`nc: connect to ${t} (${ip}) port ${port} (tcp) timed out: Operation now in progress`), ...(o.why === 'rule' ? [M(`(el firewall lo tiró en ${o.p.verdict?.ifc}: un puerto «filtrado» no contesta nada)`)] : [])], false, 2200);
  return one('nc', args, [E(`nc: connect to ${t} (${ip}) port ${port} (tcp) failed: ${tt === 'no-route' ? 'Network is unreachable' : 'No route to host'}`)], false, 900);
}

// ---------- el terminal de un PC ----------
function hostCmd(cmd: string, args: string[]): RunResult | null {
  const h = host(G.S.term);
  if (!h) return null;
  const sc = sceneOf(G.S);
  const N = sc.nodes.find((n) => n.id === h.id)!;
  if (cmd === 'help') {
    const H: [string, string][] = [
      ['ip a', 'tu IP, tu máscara y tu MAC'],
      ['ip route', 'tu red y tu gateway'],
      ['ip route get <ip>', '¿directo o por el gateway?'],
      ['ping -c 2 <ip>', '¿contesta?'],
      ['traceroute <ip>', 'los routers del camino'],
      ['nc -zv <ip> <puerto>', '¿está abierto ese puerto TCP?'],
      ['ip neigh', 'la caché ARP'],
      ['clear', 'limpia la pantalla'],
    ];
    return one('help', args, [M('Órdenes de este laboratorio:'), ...H.map(([c, d]) => L([c.padEnd(26), 'key'], [d, 'mute']))]);
  }
  if (cmd === 'ping') return pingCmd(h.id, args);
  if (cmd === 'traceroute' || cmd === 'tracepath') return traceCmd(h.id, args, cmd);
  if (cmd === 'nc' || cmd === 'netcat') return ncCmd(h.id, args);
  if (cmd === 'tracert') return one(cmd, args, [E('tracert: orden no encontrada'), L(['En Linux: ', 'mute'], ['traceroute ' + (args[0] ?? '<ip>'), 'key'])], false);
  if (cmd === 'ip' && /^(-\S+\s+)*(r|ro|route)\b/.test(args.join(' '))) {
    const a = args.filter((x) => !x.startsWith('-'));
    if (a[1] === 'get') {
      const ip = a[2];
      if (!ip || !isIp(ip)) return one('ip', args, [E('Uso: ip route get <ip>')], false);
      gev.add('route-get');
      const r = lookup(N, ip);
      if (!r || !h.on) return one('ip', args, [E('RTNETLINK answers: Network is unreachable')], false);
      gev.add('route-get-' + (r.via ? 'via' : 'direct'));
      return one('ip', args, [L([ip, 'key'], ...(r.via ? [' via ', [r.via, 'hl'] as [string, string]] : []), ` dev eth0 src ${h.ip} uid 1000`), L('    cache')]);
    }
    gev.add('route-show');
    return one('ip', args, table(N).map((r) => L([routeLine(r), r.via ? 'hl' : ''])));
  }
  if (cmd === 'ip' && /^(-\S+\s+)*(n|neigh)\b/.test(args.join(' '))) {
    gev.add('neigh');
    const C = G.S.cache[h.id] ?? {};
    const ks = Object.keys(C);
    return one('ip', args, ks.length ? ks.map((ip) => (C[ip] ? L([ip, 'key'], ' dev eth0 lladdr ', [C[ip], 'val'], ' ', ['REACHABLE', 'ok']) : L([ip, 'key'], ' dev eth0 ', ['FAILED', 'err']))) : [M('(vacía: todavía no ha hablado con nadie)')]);
  }
  if (cmd === 'curl') return one('curl', args, [M('En este laboratorio, para probar un puerto usa nc -zv <ip> <puerto>.')], false);
  return null;
}

// ---------- el router Linux ----------
function ifLines(brief: boolean): Line[] {
  const r = G.S.r!;
  const out: Line[] = [];
  let k = 2;
  if (!brief) out.push(L('1: ', ['lo', 'key'], ': <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN'), L('    inet 127.0.0.1/8 scope host lo'));
  for (const i of r.ifs) {
    const nm = i.parent ? `${i.name}@${i.parent}` : i.name;
    const st = i.up ? (ifSeg(G.S, i).startsWith('x:') && !i.wan ? 'UP' : 'UP') : 'DOWN';
    if (brief) {
      out.push(L([nm.padEnd(16), 'key'], [(i.up ? 'UP' : 'DOWN').padEnd(14), i.up ? 'ok' : 'err'], i.ip ? `${i.ip}/${i.prefix}` : ''));
      continue;
    }
    out.push(L(`${k++}: `, [nm, 'key'], `: <BROADCAST,MULTICAST${i.up ? ',UP,LOWER_UP' : ''}> mtu 1500 state `, [st === 'UP' && i.up ? 'UP' : 'DOWN', i.up ? 'ok' : 'err']));
    out.push(L('    link/ether ', [i.mac, 'val'], ' brd ff:ff:ff:ff:ff:ff'));
    if (i.ip) out.push(L('    inet ', [`${i.ip}/${i.prefix}`, 'hl'], ` brd ${bcastOf(i.ip, i.prefix)} scope global ${i.name}`));
  }
  return out;
}

function rtrCmd(cmd: string, args: string[]): RunResult | null {
  const r = G.S.r!;
  const a = args.filter((x) => !x.startsWith('-'));
  const detail = args.includes('-d') || args.includes('-details');
  if (cmd === 'sudo') return null;
  if (cmd === 'help') {
    const H: [string, string][] = [
      ['ip link add link eth0 name eth0.<v> type vlan id <v>', 'crea la subinterfaz de la VLAN <v>'],
      ['ip addr add <ip>/<p> dev eth0.<v>', 'le pone la IP (el gateway de esa VLAN)'],
      ['ip link set eth0.<v> up', 'la enciende (nace apagada)'],
      ['ip -d link show eth0.<v>', 'detalles: «vlan protocol 802.1Q id <v>»'],
      ['ip link del eth0.<v>', 'la borra'],
      ['cat /proc/net/vlan/config', 'todas las subinterfaces y su etiqueta'],
      ['ip -br a', 'interfaces e IP, una por línea'],
      ['ip route', 'una ruta conectada por cada VLAN'],
      ['sysctl net.ipv4.ip_forward', '¿reenvía paquetes? (1 = sí)'],
      ['sysctl -w net.ipv4.ip_forward=1', 'activa el reenvío'],
      ['ping -c 2 <ip>', 'ping desde el router'],
    ];
    return one('help', args, [M('Órdenes del router (eres root: no hace falta sudo):'), ...H.map(([c, d]) => L([c.padEnd(50), 'key'], [d, 'mute']))]);
  }
  if (cmd === 'cat' && a[0] === '/proc/net/vlan/config') {
    gev.add('vlan-show');
    const ss = r.ifs.filter((i) => i.parent);
    return one('cat', args, [L('VLAN Dev name    | VLAN ID'), L('Name-Type: VLAN_NAME_TYPE_RAW_PLUS_VID_NO_PAD'), ...ss.map((i) => L([i.name.padEnd(15), 'key'], '| ', [String(i.tag).padStart(4), 'hl'], `  | ${i.parent}`)), ...(ss.length ? [] : [M('(ninguna subinterfaz todavía)')])]);
  }
  if (cmd === 'sysctl') {
    const w = args.find((x) => x.includes('='));
    if (w) {
      const [k, v] = w.split('=');
      if (k !== 'net.ipv4.ip_forward' || !['0', '1'].includes(v)) return one('sysctl', args, [E(`sysctl: cannot stat /proc/sys/${k.replace(/\./g, '/')}: No such file or directory`)], false);
      setFwd(v === '1');
      return one('sysctl', args, [L(`net.ipv4.ip_forward = ${v}`)]);
    }
    if (a[0] === 'net.ipv4.ip_forward') {
      gev.add('sysctl-show');
      return one('sysctl', args, [L('net.ipv4.ip_forward = ', [r.fwd ? '1' : '0', r.fwd ? 'ok' : 'err'])]);
    }
    return one('sysctl', args, [M('En el simulador: sysctl net.ipv4.ip_forward')], false);
  }
  if (cmd === 'ping') return pingCmd(FW, args);
  if (cmd === 'traceroute') return traceCmd(FW, args, cmd);
  if (cmd !== 'ip') return null;
  const obj = a[0];
  // ip link …
  if (obj === 'link' || obj === 'l') {
    const verb = a[1] ?? 'show';
    if (verb === 'add') {
      const li = a.indexOf('link');
      const parent = a[a.indexOf('link', 1) + 1];
      const ni = a.indexOf('name');
      const name = ni > 0 ? a[ni + 1] : '';
      const ti = a.indexOf('type');
      const idi = a.indexOf('id');
      if (li < 0 || ti < 0 || a[ti + 1] !== 'vlan' || idi < 0 || !name) return one('ip', args, [E('Uso: ip link add link eth0 name eth0.16 type vlan id 16')], false);
      if (parent !== 'eth0') return one('ip', args, [E(`Cannot find device "${parent}"`)], false);
      const tag = parseInt(a[idi + 1], 10);
      if (!(tag >= 1 && tag <= 4094)) return one('ip', args, [E(`Error: argument "${a[idi + 1]}" is wrong: id is invalid`)], false);
      if (name !== `eth0.${tag}`) return one('ip', args, [M(`En el simulador la subinterfaz se llama como su etiqueta: eth0.${tag}. Ponerle otro nombre se puede en Linux, pero confunde.`)], false);
      const e = addSub(tag, '', 24, '', false);
      if (e) return one('ip', args, [E(e.startsWith('Ya existe') ? 'RTNETLINK answers: File exists' : e)], false);
      return one('ip', args, []);
    }
    if (verb === 'del' || verb === 'delete') {
      const nm = a[2] === 'dev' ? a[3] : a[2];
      const e = delSub(nm ?? '');
      return e ? one('ip', args, [E(`Cannot find device "${nm}"`)], false) : one('ip', args, []);
    }
    if (verb === 'set') {
      const nm = a[2] === 'dev' ? a[3] : a[2];
      const st = a.find((x) => x === 'up' || x === 'down');
      const i = r.ifs.find((x) => x.name === nm);
      if (!i) return one('ip', args, [E(`Cannot find device "${nm}"`)], false);
      if (!st) return one('ip', args, [E('Uso: ip link set eth0.16 up')], false);
      setIf(i.name, { up: st === 'up' });
      return one('ip', args, []);
    }
    // show
    const nm = a[2] === 'dev' ? a[3] : a[2];
    const list = nm ? r.ifs.filter((i) => i.name === nm) : r.ifs;
    if (nm && !list.length) return one('ip', args, [E(`Device "${nm}" does not exist.`)], false);
    if (detail) gev.add('vlan-show');
    const out: Line[] = [];
    list.forEach((i, k) => {
      out.push(L(`${k + 2}: `, [i.parent ? `${i.name}@${i.parent}` : i.name, 'key'], `: <BROADCAST,MULTICAST${i.up ? ',UP,LOWER_UP' : ''}> mtu 1500 state `, [i.up ? 'UP' : 'DOWN', i.up ? 'ok' : 'err']));
      out.push(L('    link/ether ', [i.mac, 'val'], ' brd ff:ff:ff:ff:ff:ff'));
      if (detail && i.parent) out.push(L('    ', [`vlan protocol 802.1Q id ${i.tag}`, 'hl'], ' <REORDER_HDR>'));
    });
    return one('ip', args, out);
  }
  if (obj === 'addr' || obj === 'address' || obj === 'a') {
    const verb = a[1];
    if (verb === 'add' || verb === 'del' || verb === 'delete') {
      const cidr = a[2] ?? '';
      const di = a.indexOf('dev');
      const nm = di > 0 ? a[di + 1] : '';
      const i = r.ifs.find((x) => x.name === nm);
      if (!i) return one('ip', args, [E(`Cannot find device "${nm}"`)], false);
      const [ip, p] = cidr.split('/');
      if (!isIp(ip)) return one('ip', args, [E(`Error: inet prefix is expected rather than "${cidr}".`)], false);
      if (verb === 'add') {
        if (i.ip) return one('ip', args, [E('RTNETLINK answers: File exists'), M(`${nm} ya tiene ${i.ip}/${i.prefix}. Quítala antes con ip addr del.`)], false);
        const e = setIf(nm, { ip, prefix: p ? +p : 32 });
        if (e) return one('ip', args, [E(e)], false);
        return one('ip', args, p ? [] : [M('Sin /prefijo, Linux pone /32: una IP sola, sin red. Bórrala y ponla con su máscara.')]);
      }
      if (i.ip !== ip) return one('ip', args, [E('RTNETLINK answers: Cannot assign requested address')], false);
      setIf(nm, { ip: '' });
      return one('ip', args, []);
    }
    gev.add('ip-a');
    return one('ip', args, ifLines(args.includes('-br')));
  }
  if (obj === 'route' || obj === 'r' || obj === 'ro') {
    const sc = sceneOf(G.S);
    const N = sc.nodes.find((n) => n.id === FW)!;
    gev.add('route-show');
    return one('ip', args, table(N).filter((rt) => r.ifs.find((i) => i.name === rt.dev)?.up !== false).map((rt) => L([routeLine(rt), rt.via ? 'hl' : ''])));
  }
  return null;
}

// ---------- la CLI del switch ----------
const H = () => G.S.sw.name;
export function prompt() {
  const c = G.cli;
  return c.m === 'user' ? `${H()}>` : c.m === 'priv' ? `${H()}#` : c.m === 'conf' ? `${H()}(config)#` : c.m === 'vlan' ? `${H()}(config-vlan)#` : `${H()}(config-if)#`;
}
const pfxOf = (mask: string) => {
  if (!isIp(mask)) return -1;
  const n = ip2n(mask);
  for (let p = 0; p <= 32; p++) if (maskOf(p) === n) return p;
  return -1;
};
/** 8,10-12 → [8,10,11,12] */
function vlist(s: string): number[] | null {
  const out: number[] = [];
  for (const part of s.split(',')) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const a = +m[1];
    const b = m[2] ? +m[2] : a;
    if (a < 1 || b > 4094 || b < a || b - a > 64) return null;
    for (let v = a; v <= b; v++) out.push(v);
  }
  return out;
}
function cliShow(w: string[]): Line[] | null {
  const what = w.join(' ');
  const S = G.S;
  if (/^vlan( brief)?$/.test(what) || what === 'vlan br') {
    gev.add('show-vlan');
    const rows: Line[] = [L(['VLAN Name                 Status    Ports', 'mute']), L(['---- -------------------- --------- -------------------------------', 'mute'])];
    for (const v of [{ id: 1, name: 'default' }, ...S.vlans]) {
      const ps = S.sw.ports.filter((p) => p.mode === 'access' && p.vlan === v.id).map((p) => 'Gi1/0/' + p.n);
      rows.push(L([String(v.id).padEnd(5), 'key'], v.name.slice(0, 20).padEnd(21), ['active    ', 'ok'], ps.join(', ')));
    }
    return rows;
  }
  if (/^int(erfaces?)? trunk$/.test(what)) {
    gev.add('show-trunk');
    const tr = S.sw.ports.filter((p) => p.mode === 'trunk');
    if (!tr.length) return [M('(no hay ningún puerto troncal)')];
    return [L(['Port      Mode    Native  Vlans allowed and active', 'mute']), ...tr.map((p) => L([('Gi1/0/' + p.n).padEnd(10), 'key'], 'on      ', String(p.native).padEnd(8), [p.allowed.filter((v) => v !== p.native).join(',') || 'none', 'hl']))];
  }
  if (/^ip int(erface)? br(ief)?$/.test(what)) {
    gev.add('show-ip-int');
    const rows: Line[] = [L(['Interface      IP-Address      Status   Protocol', 'mute'])];
    if (!S.sw.l3) return [...rows, M('(switch de capa 2: no tiene interfaces con IP aparte de la de gestión)')];
    for (const s of S.sw.svis) {
      const live = !sviSeg(S, s).startsWith('x:');
      rows.push(L([sviName(s.vlan).padEnd(15), 'key'], (s.ip || 'unassigned').padEnd(16), [(s.up ? 'up' : 'admin down').padEnd(9), s.up ? 'ok' : 'err'], [live ? 'up' : 'down', live ? 'ok' : 'err']));
    }
    if (!S.sw.svis.length) rows.push(M('(todavía no hay interfaces de VLAN: interface vlan <n>)'));
    return rows;
  }
  if (/^ip route$/.test(what)) {
    gev.add('show-route');
    if (!S.sw.routing) return [M('% IP routing table does not exist: activa ip routing')];
    const live = S.sw.svis.filter((s) => s.ip && !sviSeg(S, s).startsWith('x:'));
    return [M('Codes: C - connected, L - local'), L(''), ...live.flatMap((s) => [L(['C', 'key'], `    ${netOf(s.ip, s.prefix)}/${s.prefix} is directly connected, ${sviName(s.vlan)}`), L(['L', 'key'], `    ${s.ip}/32 is directly connected, ${sviName(s.vlan)}`)]), ...(live.length ? [] : [M('(vacía: ninguna SVI con IP está activa)')])];
  }
  if (/^run(ning-config)?$/.test(what)) {
    gev.add('show-run');
    const out: Line[] = [L(`hostname ${S.sw.name}`), L('!')];
    if (S.sw.routing) out.push(L(['ip routing', 'hl']), L('!'));
    for (const v of S.vlans) out.push(L(`vlan ${v.id}`), L(` name ${v.name}`), L('!'));
    for (const p of S.sw.ports) {
      out.push(L(['interface GigabitEthernet1/0/' + p.n, 'key']));
      if (p.mode === 'access') out.push(L(' switchport mode access'), L(` switchport access vlan ${p.vlan}`));
      else out.push(L(' switchport mode trunk'), L(` switchport trunk native vlan ${p.native}`), L(` switchport trunk allowed vlan ${p.allowed.join(',') || 'none'}`));
      out.push(L('!'));
    }
    for (const s of S.sw.svis) out.push(L(['interface ' + sviName(s.vlan), 'key']), L(s.ip ? ` ip address ${s.ip} ${n2ip(maskOf(s.prefix))}` : ' no ip address'), L(s.up ? ' no shutdown' : ' shutdown'), L('!'));
    return out;
  }
  return null;
}
function cliCmd(lineIn: string): RunResult {
  const w = lineIn.trim().split(/\s+/).filter(Boolean);
  const c = G.cli;
  const args = w.slice(1);
  const ok = (lines: Line[] = []) => one(w[0], args, lines);
  if (!w.length) return ok();
  const w0 = w[0].toLowerCase();
  gev.add('cli');
  if (w0 === 'help' || w0 === '?') {
    const T: [string, string][] = [
      ['enable', 'modo privilegiado (#)'],
      ['configure terminal', 'modo configuración'],
      ['vlan <n>  /  name <nombre>', 'crea una VLAN y la nombra'],
      ['interface vlan <n>', 'la SVI: la «pata» del switch en esa VLAN'],
      ['ip address <ip> <máscara>', 'IP de la SVI (el gateway de la VLAN)'],
      ['no shutdown', 'enciende la interfaz'],
      ['ip routing', 'que enrute entre sus SVI'],
      ['interface gi1/0/<n>', 'un puerto físico'],
      ['switchport mode access|trunk', 'modo del puerto'],
      ['switchport access vlan <n>', 'VLAN de un puerto de acceso'],
      ['switchport trunk allowed vlan <lista>', 'VLAN del troncal (add <n> para sumar)'],
      ['switchport trunk native vlan <n>', 'la VLAN sin etiqueta del troncal'],
      ['show ip interface brief', 'las SVI y su estado'],
      ['show vlan brief  /  show interfaces trunk', 'VLAN y troncales'],
      ['show ip route  /  show running-config', 'rutas y configuración'],
      ['ping <ip>', 'ping desde el switch'],
      ['exit  /  end', 'sube un nivel / vuelve a #'],
    ];
    return ok([M('CLI del switch (estilo IOS). Se pueden abreviar: conf t, int vlan 10, no shut, sh ip int br.'), ...T.map(([a, d]) => L([a.padEnd(42), 'key'], [d, 'mute']))]);
  }
  if (w0 === 'clear') return { cmd: 'clear', args, chunks: [], ok: true, clear: true };
  if (w0 === 'end') {
    if (c.m !== 'user') c.m = 'priv';
    return ok();
  }
  if (w0 === 'exit') {
    c.m = c.m === 'if' || c.m === 'vlan' ? 'conf' : c.m === 'conf' ? 'priv' : 'user';
    return ok();
  }
  if (w0 === 'do' && c.m !== 'user' && c.m !== 'priv') return cliRun(w.slice(1), true);
  return cliRun(w, false);
}
function cliRun(w: string[], viaDo: boolean): RunResult {
  const c = G.cli;
  const S = G.S;
  const w0 = (w[0] ?? '').toLowerCase();
  const args = w.slice(1);
  const ok = (lines: Line[] = []) => one(w0, args, lines);
  const bad = (t: string) => one(w0, args, [E(t)], false);
  const exec = viaDo || c.m === 'user' || c.m === 'priv';
  if (exec) {
    if (w0 === 'enable' || w0 === 'en') {
      c.m = 'priv';
      return ok();
    }
    if (w0 === 'disable') {
      c.m = 'user';
      return ok();
    }
    if (/^sh(ow?)?$/.test(w0)) {
      const r = cliShow(args.map((x) => x.toLowerCase()));
      return r ? ok(r) : bad('% Invalid input detected. Prueba: show vlan brief, show ip interface brief, show interfaces trunk, show ip route');
    }
    if (w0 === 'ping') {
      if (!S.sw.l3 || !S.sw.svis.some((s) => s.ip)) return bad('% El switch no tiene ninguna IP desde la que hacer ping (interface vlan …)');
      const ip = args[0];
      if (!ip || !isIp(ip)) return bad('% Uso: ping <ip>');
      const o = ivFlow(S, SW as string, ip, { count: 5 });
      G.S.cache = o.cache;
      const marks = o.echoes.map((e) => (e.ok ? '!' : e.res === 'host-unreach' || e.res === 'unreach' ? 'U' : '.')).join('');
      gev.add('cli-ping-' + (o.res === 'ok' ? 'ok' : 'fail'));
      return res('ping', args, [
        { lines: [M('Type escape sequence to abort.'), L(`Sending 5, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:`)] },
        { wait: 900, lines: [L([marks, o.res === 'ok' ? 'ok' : 'err'])] },
        { wait: 100, lines: [L(`Success rate is ${o.res === 'ok' ? 100 : 0} percent (${o.res === 'ok' ? 5 : 0}/5)`)] },
      ], o.res === 'ok');
    }
    if (c.m === 'user' && /^conf/.test(w0)) return bad('% Primero entra en modo privilegiado: enable');
    if (c.m === 'priv' && /^conf/.test(w0)) {
      c.m = 'conf';
      gev.add('cli-conf');
      return ok([M('Enter configuration commands, one per line.  End with CNTL/Z.')]);
    }
    if (!viaDo) return bad(c.m === 'user' ? '% Comando no reconocido. Empieza con enable.' : '% Comando no reconocido. Para configurar: configure terminal');
  }
  // ---- modo configuración ----
  const neg = w0 === 'no';
  const v = neg ? w.slice(1) : w;
  const k0 = (v[0] ?? '').toLowerCase();
  const k1 = (v[1] ?? '').toLowerCase();
  if (k0 === 'ip' && k1 === 'routing') {
    if (!S.sw.l3) return bad('% Este switch es de capa 2: no puede enrutar');
    setRouting(!neg);
    return ok();
  }
  if (/^vlan$/.test(k0) && c.m !== 'if') {
    const n = parseInt(v[1], 10);
    if (neg) {
      const e = delVlan(n);
      return e ? bad('% ' + e) : ok();
    }
    if (!vexistsSafe(n)) {
      const e = addVlan(n, '');
      if (e) return bad('% ' + e);
    }
    c.m = 'vlan';
    c.ifc = String(n);
    return ok();
  }
  if (c.m === 'vlan' && k0 === 'name') {
    const vl = S.vlans.find((x) => x.id === +c.ifc);
    if (vl && v[1]) {
      vl.name = v.slice(1).join(' ');
      S.vlans = [...S.vlans];
      gev.add('vlan-name-' + vl.id);
    }
    return ok();
  }
  if (/^int(erface)?$/.test(k0)) {
    const rest = v.slice(1).join('').toLowerCase();
    let m = rest.match(/^vlan(\d+)$/);
    if (m) {
      if (!S.sw.l3) return bad('% Este switch es de capa 2: no tiene interfaces de VLAN con IP');
      const n = +m[1];
      if (neg) {
        delSvi(n);
        return ok();
      }
      if (!vexistsSafe(n)) return bad(`% La VLAN ${n} no existe: créala con vlan ${n}`);
      if (!S.sw.svis.some((s) => s.vlan === n)) setSvi(n, {});
      c.m = 'if';
      c.ifc = 'vlan' + n;
      gev.add('cli-int-vlan-' + n);
      return ok();
    }
    m = rest.match(/^(?:gigabitethernet|gi|g)?(?:1\/0\/)?(\d+)$/);
    if (m && +m[1] >= 1 && +m[1] <= S.sw.ports.length) {
      c.m = 'if';
      c.ifc = 'gi' + m[1];
      return ok();
    }
    return bad('% Interfaz no válida. Prueba: interface vlan 10, o interface gi1/0/5');
  }
  if (c.m === 'if' && c.ifc.startsWith('vlan')) {
    const n = +c.ifc.slice(4);
    if (k0 === 'ip' && /^add/.test(k1)) {
      if (neg) {
        setSvi(n, { ip: '' });
        return ok();
      }
      const ip = v[2];
      const p = pfxOf(v[3] ?? '');
      if (!isIp(ip ?? '') || p < 8) return bad('% Uso: ip address 10.34.10.1 255.255.255.0 (la máscara, no /24)');
      const e = setSvi(n, { ip, prefix: p });
      return e ? bad('% ' + e) : ok();
    }
    if (/^shut/.test(k0)) {
      setSvi(n, { up: neg });
      return ok(neg ? [M(`%LINK-5-CHANGED: Interface ${sviName(n)}, changed state to up`)] : []);
    }
    return bad('% En una interfaz de VLAN: ip address <ip> <máscara>, no shutdown, exit');
  }
  if (c.m === 'if' && c.ifc.startsWith('gi')) {
    const n = +c.ifc.slice(2);
    const p = portOf(S, n)!;
    if (k0 !== 'switchport') return bad('% En un puerto: switchport mode …, switchport access vlan …, switchport trunk …');
    if (k1 === 'mode') {
      const md = (v[2] ?? '').toLowerCase();
      if (md !== 'access' && md !== 'trunk') return bad('% switchport mode access | trunk');
      const e = setPort(n, { mode: md, allowed: md === 'trunk' && !p.allowed.length ? S.vlans.map((x) => x.id) : p.allowed });
      return e ? bad('% ' + e) : ok();
    }
    if (k1 === 'access') {
      const vv = parseInt(v[3], 10);
      if (!(vv >= 1)) return bad('% switchport access vlan <n>');
      const e = setPort(n, { vlan: vv });
      if (e) return bad('% ' + e);
      if (vexistsSafe(vv)) return ok();
      addVlan(vv, '');
      return ok([M(`% Access VLAN does not exist. Creating vlan ${vv}`)]);
    }
    if (k1 === 'trunk') {
      const what = (v[2] ?? '').toLowerCase();
      if (what === 'native') {
        const vv = parseInt(v[4], 10);
        const e = setPort(n, { native: vv });
        return e ? bad('% ' + e) : ok();
      }
      if (what === 'allowed') {
        const op = (v[4] ?? '').toLowerCase();
        let list = p.allowed;
        if (op === 'add' || op === 'remove') {
          const l = vlist(v[5] ?? '');
          if (!l) return bad('% Lista de VLAN no válida');
          list = op === 'add' ? [...list, ...l] : list.filter((x) => !l.includes(x));
        } else if (op === 'all') list = S.vlans.map((x) => x.id);
        else if (op === 'none') list = [];
        else {
          const l = vlist(v[4] ?? '');
          if (!l) return bad('% switchport trunk allowed vlan 8,10,16  (o add 120)');
          list = l;
        }
        const e = setPort(n, { allowed: list });
        return e ? bad('% ' + e) : ok();
      }
    }
    return bad('% No entiendo esa opción de switchport');
  }
  return bad('% Invalid input detected. Escribe ? para ver las órdenes.');
}
const vexistsSafe = (n: number) => n === 1 || G.S.vlans.some((x) => x.id === n);

/** órdenes propias del laboratorio; las demás las resuelve el intérprete normal */
export function termPre(lineIn: string): RunResult | null {
  if (isCli()) return cliCmd(lineIn);
  const words = lineIn.trim().split(/\s+/).filter(Boolean);
  let [cmd, ...args] = words;
  if (!cmd) return null;
  if (cmd === 'sudo') {
    [cmd, ...args] = args;
    if (!cmd) return null;
  }
  if (isRtr()) return rtrCmd(cmd, args);
  return hostCmd(cmd, args);
}
export function termRan(r: RunResult) {
  if (!r.cmd) return;
  gev.add('cmd-' + r.cmd);
  if (r.cmd === 'ip' && /^(-\S+\s+)*(a|addr|address)\b/.test(r.args.join(' '))) gev.add('ip-a');
}
export { untaggedOn, vOfSeg, TTL0, ifTrouble };
export type { IvOut };
