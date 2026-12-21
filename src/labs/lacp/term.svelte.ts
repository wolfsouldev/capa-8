// Terminales del laboratorio de agregación: la CLI de los switches (EtherChannel y LACP), Linux en los
// servidores (el bond) e iperf3 en todos los equipos para medir cuánto pasa de verdad.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, ana, sw, host, byIp, nameOf, setCh, setFast, setLb, setVlan, setShut, bounce, errPorts, setBond, notePing } from './store.svelte';
import {
  share, reach, swHash, egressMembers, ifName, linkAt, far, near, isSw, physUp, macDots, hostMac, stpRole, endName, HASHES, XHASHES, BOND_MODES,
  type Hash, type XHash, type BondMode, type LSw, type Flow,
} from '../../engine/lacp';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const pad = (s: string | number, n: number) => String(s).padEnd(n);
const deacc = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slug = (s: string) => deacc(s).toLowerCase().replace(/\s+/g, '-');

export const isCli = () => isSw(G.S, G.S.term);
export const terms = () => [...G.S.sw.map((s) => ({ id: s.id, name: s.name + ' (CLI)' })), ...G.S.hosts.map((h) => ({ id: h.id, name: h.name }))];
const H = () => deacc(sw(G.S.term)?.name ?? 'Switch');
export function prompt() {
  const c = G.cli;
  const ifp = c.po ? 'config-if' : c.ifs.length > 1 ? 'config-if-range' : 'config-if';
  return c.m === 'user' ? `${H()}>` : c.m === 'priv' ? `${H()}#` : c.m === 'conf' ? `${H()}(config)#` : `${H()}(${ifp})#`;
}

// ---------- equipos ----------
export function termNet(): SimNet {
  const h = host(G.S.term);
  if (!h) return new SimNet({ hostname: slug(H()), user: 'admin', iface: { name: 'vlan1', kind: 'ether', mac: sw(G.S.term)!.mac, up: true, carrier: true, mtu: 1500 }, dns: [], lan: [], internet: false, wan: [], zone: {} });
  const A = ana();
  const up = (A.hosts[h.id]?.active.length ?? 0) > 0;
  return new SimNet({
    hostname: slug(h.name),
    user: h.kind === 'server' ? 'root' : 'alumno',
    iface: { name: h.bond ? 'vmbr0' : 'eth0', kind: 'ether', mac: hostMac(h), ip: h.ip, prefix: 24, up: true, carrier: up, mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true },
    dns: [],
    lan: G.S.hosts.filter((x) => x.id !== h.id).map((x) => ({ ip: x.ip, name: slug(x.name), mac: hostMac(x), up: true })),
    internet: false,
    wan: [],
    zone: {},
    hosts: Object.fromEntries(G.S.hosts.filter((x) => x.id !== h.id).map((x) => [slug(x.name), x.ip])),
  });
}
const findHost = (t: string) => byIp(t) ?? G.S.hosts.find((x) => slug(x.name) === t.toLowerCase());
function pingCmd(src: string, args: string[]): RunResult {
  const k = args.indexOf('-c');
  const n = k >= 0 ? Math.min(10, Math.max(1, parseInt(args[k + 1], 10) || 4)) : 4;
  const t = args.find((x, i) => !x.startsWith('-') && i !== k + 1);
  if (!t) return one('ping', args, [E('ping: usage error: Destination address required')], false);
  const to = findHost(t);
  if (!to) return one('ping', args, [E(`ping: ${t}: Name or service not known`)], false, 300);
  const r = reach(G.S, ana(), src, to.id);
  notePing(src, to.id, r.ok);
  gev.add('term-ping');
  const chunks: Chunk[] = [{ lines: [L('PING ', [t, 'key'], ` (${to.ip}) 56(84) bytes of data.`)] }];
  for (let i = 1; i <= n; i++) chunks.push(r.ok ? { wait: 500, lines: [L('64 bytes from ', [to.ip, 'val'], `: icmp_seq=${i} ttl=64 time=`, [`${(0.3 + i * 0.05).toFixed(2)} ms`, 'ok'])] } : { wait: 1000, lines: [] });
  chunks.push({ wait: 300, lines: [L(''), M(`--- ${t} ping statistics ---`), L(`${n} packets transmitted, ${r.ok ? n : 0} received, `, [`${r.ok ? 0 : 100}% packet loss`, r.ok ? 'ok' : 'err'])].concat(r.ok ? [] : [M(`(${r.why})`)]) });
  return res('ping', args, chunks, r.ok);
}
/** iperf3 -c destino [-P n] [-R]: mide con el resto del tráfico encendido */
function iperf(src: string, args: string[]): RunResult {
  const c = args.indexOf('-c');
  if (c < 0 || !args[c + 1]) return one('iperf3', args, [E('iperf3: parameter error - must either be a client (-c) or server (-s)'), M('Prueba: iperf3 -c 10.34.20.20 -P 4')], false);
  const to = findHost(args[c + 1]);
  if (!to) return one('iperf3', args, [E(`iperf3: error - unable to connect to server: No route to host`)], false, 400);
  const pI = args.indexOf('-P');
  const n = pI >= 0 ? Math.min(8, Math.max(1, parseInt(args[pI + 1], 10) || 1)) : 1;
  const rev = args.includes('-R');
  const me = host(src)!;
  const f: Flow = { id: 'iperf', name: 'iperf3', src: rev ? to.id : src, dst: rev ? src : to.id, sport: 41234, dport: 5201, mbps: 10000 * n, streams: n, on: true };
  const Sh = share(G.S, ana(), [...G.S.flows.filter((x) => x.on), f]);
  const ss = Sh.streams.filter((s) => s.flow === 'iperf');
  if (ss.every((s) => s.nopath)) return one('iperf3', args, [E('iperf3: error - unable to connect to server: No route to host')], false, 600);
  const bw = (r: number) => (r * 0.94).toFixed(0);
  const gb = (r: number) => ((r * 0.94 * 10) / 8 / 1000).toFixed(2);
  const lines: Line[] = [L(`Connecting to host ${to.ip}, port 5201`), ...(rev ? [L(`Reverse mode, remote host ${to.ip} is sending`)] : [])];
  ss.forEach((_, i) => lines.push(L(`[${String(5 + i * 2).padStart(3)}] local ${me.ip} port ${41234 + i} connected to ${to.ip} port 5201`)));
  lines.push(L('[ ID] Interval           Transfer     Bitrate'));
  ss.forEach((s, i) => lines.push(L(`[${String(5 + i * 2).padStart(3)}]   0.00-10.00  sec  `, [`${gb(s.rate)} GBytes`, 'val'], '  ', [`${bw(s.rate)} Mbits/sec`, s.lost ? 'err' : 'ok'], s.lost ? '  (se pierde en un cable mudo)' : '')));
  const sum = ss.reduce((a, s) => a + s.rate, 0);
  if (n > 1) lines.push(L('- - - - - - - - - - - - - - - - - - - - - - - - -'), L('[SUM]   0.00-10.00  sec  ', [`${gb(sum)} GBytes`, 'val'], '  ', [`${bw(sum)} Mbits/sec`, 'hl']));
  lines.push(L(''), L('iperf Done.'));
  const mid = new Set(ss.flatMap((s) => s.links).filter((id) => {
    const l = G.S.links.find((x) => x.id === id);
    return !!l && isSw(G.S, l.a.dev) && isSw(G.S, l.b.dev);
  }));
  lines.push(M(`(${n === 1 ? 'una sola conexión: el hash la manda siempre por el mismo cable' : `${n} conexiones repartidas en ${mid.size || 1} cable(s) entre los switches`}; el resto del tráfico sigue encendido)`));
  gev.add('iperf');
  gev.add(`iperf-P${n}`);
  gev.add(`iperf-${f.src}-${f.dst}`);
  if (sum > 1500) gev.add('iperf-gt1500');
  return res('iperf3', args, [{ lines: lines.slice(0, 1 + (rev ? 1 : 0) + n), wait: 400 }, { lines: lines.slice(1 + (rev ? 1 : 0) + n), wait: 2600 }], true);
}
function bondInfo(id: string): Line[] {
  const h = host(id)!;
  const b = h.bond;
  if (!b) return [E('cat: /proc/net/bonding/bond0: No such file or directory')];
  const A = ana();
  const hi = A.hosts[id];
  const MODE: Record<BondMode, string> = { 'active-backup': 'fault-tolerance (active-backup)', 'balance-rr': 'load balancing (round-robin)', 'balance-xor': 'load balancing (xor)', '802.3ad': 'IEEE 802.3ad Dynamic link aggregation' };
  const out: Line[] = [L('Ethernet Channel Bonding Driver: v6.8.12-4-pve'), L(''), L('Bonding Mode: ', [MODE[b.mode], 'key'])];
  if (b.mode === '802.3ad' || b.mode === 'balance-xor') out.push(L('Transmit Hash Policy: ', [`${b.hash} (${XHASHES.indexOf(b.hash) === 2 ? 1 : XHASHES.indexOf(b.hash) === 1 ? 2 : 0})`, 'val']));
  if (b.mode === 'active-backup') out.push(L('Primary Slave: None'), L('Currently Active Slave: ', [hi.active.length ? h.nics[hi.active[0]].name : 'None', 'val']));
  out.push(L(`MII Status: ${hi.active.length ? 'up' : 'down'}`), L('MII Polling Interval (ms): 100'));
  let partner = '00:00:00:00:00:00';
  if (b.mode === '802.3ad') {
    const l0 = hi.active.map((i) => linkAt(G.S, id, i)).find(Boolean);
    if (hi.agg && l0) partner = sw(far(l0, id).dev)!.mac;
    out.push(L(''), L('802.3ad info'), L('LACP active: on'), L(`LACP rate: ${b.fast ? 'fast' : 'slow'}`), L(`System MAC address: ${hostMac(h)}`), L('Active Aggregator Info:'), L(`\tNumber of ports: ${hi.active.length}`), L('\tPartner Mac Address: ', [partner, hi.agg ? 'val' : 'err']));
    if (!hi.agg) out.push(M('\t(nadie contesta LACP al otro lado: el switch no tiene canal LACP en esos puertos)'));
  }
  for (const i of b.slaves) {
    const l = linkAt(G.S, id, i);
    const upL = !!l && physUp(G.S, l);
    out.push(L(''), L('Slave Interface: ', [h.nics[i].name, 'key']), L('MII Status: ', [upL ? 'up' : 'down', upL ? 'ok' : 'err']), L(`Speed: ${upL ? l!.speed : 'Unknown'} Mbps`), L(`Permanent HW addr: ${h.nics[i].mac}`));
    if (b.mode === '802.3ad') out.push(L(`Aggregator ID: ${hi.agg && hi.active.includes(i) ? 1 : i + 2}`), L(`Actor Churn State: ${hi.agg && hi.active.includes(i) ? 'none' : 'churned'}`));
  }
  if (hi.flap) out.push(L(''), M('(el switch no tiene canal on en esos puertos: ve la MAC del bond saltar de un puerto a otro)'));
  return out;
}
function ipLink(id: string): Line[] {
  const h = host(id)!;
  const A = ana();
  const out: Line[] = [];
  h.nics.forEach((n, i) => {
    const l = linkAt(G.S, id, i);
    const upL = !!l && physUp(G.S, l);
    out.push(L(pad(n.name, 16), [pad(upL ? 'UP' : 'DOWN', 14), upL ? 'ok' : 'err'], pad(n.mac, 19), `<BROADCAST,MULTICAST${h.bond ? ',SLAVE' : ''},UP${upL ? ',LOWER_UP' : ''}>`));
  });
  if (h.bond) {
    const up = A.hosts[id].active.length > 0;
    out.push(L(pad('bond0', 16), [pad(up ? 'UP' : 'DOWN', 14), up ? 'ok' : 'err'], pad(hostMac(h), 19), '<BROADCAST,MULTICAST,MASTER,UP,LOWER_UP>'));
    out.push(L(pad('vmbr0', 16), [pad(up ? 'UP' : 'DOWN', 14), up ? 'ok' : 'err'], pad(hostMac(h), 19), '<BROADCAST,MULTICAST,UP,LOWER_UP>'));
  }
  return out;
}
function hostCmd(cmd: string, args: string[]): RunResult | null {
  const id = G.S.term;
  const h = host(id)!;
  if (cmd === 'ping') return pingCmd(id, args);
  if (cmd === 'iperf3' || cmd === 'iperf') return iperf(id, args);
  if (cmd === 'cat' && args[0] === '/proc/net/bonding/bond0') {
    gev.add('cat-bond');
    gev.add('cat-bond-' + id);
    return one(cmd, args, bondInfo(id));
  }
  if (cmd === 'ip' && (args[0] === '-br' || args[0] === '-brief') && args[1]?.startsWith('l')) {
    gev.add('ip-link');
    return one(cmd, args, ipLink(id));
  }
  if (cmd === 'ip' && args[0] === 'link' && args[1] === 'set' && args[2] === 'bond0' && args[3] === 'type' && args[4] === 'bond') {
    if (!h.bond) return one(cmd, args, [E('Cannot find device "bond0"')], false);
    const out: Line[] = [];
    for (let i = 5; i < args.length; i += 2) {
      const [k, v] = [args[i], args[i + 1]];
      if (k === 'mode' && BOND_MODES.includes(v as BondMode)) {
        setBond(id, { mode: v as BondMode });
        out.push(M(`(en un servidor real hay que bajar bond0 y soltar las tarjetas antes de cambiar el modo; aquí te lo ahorramos)`));
      } else if (k === 'xmit_hash_policy' && XHASHES.includes(v as XHash)) setBond(id, { hash: v as XHash });
      else if (k === 'lacp_rate' && (v === 'fast' || v === 'slow')) setBond(id, { fast: v === 'fast' });
      else return one(cmd, args, [E(`Error: argument "${k} ${v ?? ''}" is wrong.`), M('Valen: mode active-backup|balance-rr|balance-xor|802.3ad, xmit_hash_policy layer2|layer2+3|layer3+4, lacp_rate slow|fast')], false);
    }
    gev.add('ip-bond');
    return one(cmd, args, out);
  }
  if (cmd === 'ifreload') return one(cmd, args, [M('(la configuración de /etc/network/interfaces ya está aplicada)')]);
  if (cmd === 'help')
    return one('help', args, [
      M(`Órdenes en ${h.name}:`),
      L(['ping -c 4 <ip>'.padEnd(34), 'key'], ['¿llego?', 'mute']),
      L(['iperf3 -c <ip> [-P 4] [-R]'.padEnd(34), 'key'], ['¿cuánto pasa? -P: conexiones en paralelo; -R: al revés', 'mute']),
      ...(h.bond
        ? [
            L(['cat /proc/net/bonding/bond0'.padEnd(34), 'key'], ['el estado del bond y de cada tarjeta', 'mute']),
            L(['ip -br link'.padEnd(34), 'key'], ['las tarjetas, el bond y el bridge', 'mute']),
            L(['ip link set bond0 type bond mode 802.3ad'.padEnd(34), 'key'], ['cambia el modo', 'mute']),
            L(['ip link set bond0 type bond xmit_hash_policy layer3+4'.padEnd(34), 'key'], ['cambia el reparto', 'mute']),
            L(['ip link set bond0 type bond lacp_rate fast'.padEnd(34), 'key'], ['LACPDU cada segundo', 'mute']),
          ]
        : []),
    ]);
  return null;
}

// ---------- la CLI del switch ----------
const LB_TXT: Record<Hash, string> = { 'src-mac': 'Source MAC address', 'dst-mac': 'Destination MAC address', 'src-dst-mac': 'Source XOR Destination MAC address', 'src-ip': 'Source IP address', 'dst-ip': 'Destination IP address', 'src-dst-ip': 'Source XOR Destination IP address', 'src-dst-port': 'Source XOR Destination TCP/UDP port' };
function ecSummary(s: LSw): Line[] {
  const A = ana();
  const gs = A.groups.filter((g) => g.dev === s.id);
  const out: Line[] = [
    L('Flags:  D - down        P - bundled in port-channel'),
    L('        I - stand-alone s - suspended'),
    L('        S - Layer2      U - in use      w - waiting to be aggregated'),
    L(''),
    L(`Number of channel-groups in use: ${gs.length}`),
    L(`Number of aggregators:           ${gs.length}`),
    L(''),
    L('Group  Port-channel  Protocol    Ports'),
    L('------+-------------+-----------+-----------------------------------------------'),
  ];
  for (const g of gs) {
    const fl = (n: number) => {
      const f = A.ports[`${s.id}:${n}`].flag;
      return f === 'E' || f === '-' ? 'D' : f;
    };
    out.push(L(pad(g.ch, 7), [pad(`Po${g.ch}(${g.up ? 'SU' : 'SD'})`, 14), g.up ? 'ok' : 'err'], pad(g.mode === 'on' ? '-' : 'LACP', 12), ...g.members.map((n): [string, string] => [pad(`Gi0/${n}(${fl(n)})`, 12), fl(n) === 'P' ? '' : 'warn'])));
  }
  if (!gs.length) out.push(M('(sin canales: usa interface range y channel-group)'));
  return out;
}
function lacpNeighbor(s: LSw): Line[] {
  const A = ana();
  const gs = A.groups.filter((g) => g.dev === s.id && g.mode !== 'on');
  if (!gs.length) return [M('(ningún canal LACP en este switch)')];
  const out: Line[] = [L('Flags:  S - Device is requesting Slow LACPDUs'), L('        F - Device is requesting Fast LACPDUs'), L('        A - Device is in Active mode       P - Device is in Passive mode')];
  for (const g of gs) {
    out.push(L(''), L(`Channel group ${g.ch} neighbors`), L(''), L('                  LACP port                        Admin  Oper   Port    Port'), L('Port      Flags   Priority  Dev ID          Age    key    Key    Number  State'));
    for (const n of g.members) {
      const l = linkAt(G.S, s.id, n);
      const pi = A.ports[`${s.id}:${n}`];
      if (!l || !physUp(G.S, l)) continue;
      const pe = far(l, s.id, n);
      const ps = sw(pe.dev)?.ports.find((p) => p.n === pe.port);
      const ph = host(pe.dev);
      const lacp = ps ? !!ps.ch && ps.mode !== 'on' : ph?.bond?.mode === '802.3ad';
      if (!lacp || pi.silent) {
        out.push(L(pad(ifName(n), 10), [pi.silent ? '(caducado: no llegan LACPDU)' : '(nadie contesta LACP)', 'err']));
        continue;
      }
      const fast = ps ? !!ps.fast : !!ph?.bond?.fast;
      const act = ps ? ps.mode === 'active' : true;
      const dev = ps ? macDots(sw(pe.dev)!.mac) : macDots(hostMac(ph!));
      out.push(L(pad(ifName(n), 10), pad(`${fast ? 'F' : 'S'}${act ? 'A' : 'P'}`, 8), pad(ps ? 32768 : 255, 10), [pad(dev, 16), 'val'], pad(`${fast ? 1 : 12}s`, 7), pad('0x0', 7), pad(`0x${ps?.ch ?? 9}`, 7), pad(`0x${(pe.port + 1).toString(16)}`, 8), pi.flag === 'P' ? '0x3D' : '0x45'));
    }
  }
  return out;
}
function showStatus(s: LSw): Line[] {
  const out: Line[] = [L('Port      Name               Status       Vlan       Duplex  Speed Type'), L('--------- ------------------ ------------ ---------- ------- ----- ----')];
  for (const p of s.ports) {
    const l = linkAt(G.S, s.id, p.n);
    const live = !!l && physUp(G.S, l);
    const st = p.err ? 'err-disabled' : p.shut ? 'disabled' : live ? 'connected' : 'notconnect';
    out.push(L(pad(ifName(p.n), 10), pad(l ? deacc(endName(G.S, far(l, s.id, p.n))).slice(0, 18) : '', 19), [pad(st, 13), p.err ? 'err' : st === 'connected' ? 'ok' : 'mute'], pad(p.trunk ? 'trunk' : p.vlan, 11), pad(live ? 'a-full' : 'auto', 8), pad(live ? `a-${l!.speed}` : 'auto', 6), '10/100/1000BaseTX'));
  }
  return out;
}
function showStp(s: LSw): Line[] {
  const A = ana();
  const out: Line[] = [L(['VLAN0001', 'key']), L('  Spanning tree enabled protocol rstp'), L(`  Root ID    Address     ${macDots(sw(A.root)!.mac)}`), L(A.root === s.id ? '             This bridge is the root' : `             Cost        ${A.dist[s.id] ?? '?'}`), L(''), L('Interface           Role Sts Cost      Prio.Nbr Type'), L('------------------- ---- --- --------- -------- ----------')];
  for (const e of A.edges.filter((x) => x.a === s.id || x.b === s.id)) {
    const role = stpRole(A, e, s.id);
    const po = e.po[s.id];
    const name = po != null ? `Po${po}` : ifName(near(e.links[0], s.id).port);
    const nbr = po != null ? 64 + po : near(e.links[0], s.id).port;
    out.push(L(pad(name, 20), [pad(role === 'root' ? 'Root' : role === 'alt' ? 'Altn' : 'Desg', 5), role === 'alt' ? 'warn' : ''], [pad(role === 'alt' ? 'BLK' : 'FWD', 4), role === 'alt' ? 'err' : ''], pad(e.cost, 10), pad(`128.${nbr}`, 9), 'P2p'));
  }
  if (A.blocked.some((e) => e.a === s.id || e.b === s.id)) out.push(M('(STP bloquea los cables sueltos de más: sin canal, entre dos switches solo trabaja uno)'));
  return out;
}
function runCfg(s: LSw): Line[] {
  const out: Line[] = [L('Building configuration...'), L(''), L(`hostname ${H()}`), L('!'), L(`port-channel load-balance ${s.lb}`), L('spanning-tree mode rapid-pvst'), L('!')];
  for (const ch of [...new Set(s.ports.filter((p) => p.ch).map((p) => p.ch!))]) out.push(L(`interface Port-channel${ch}`), L('!'));
  for (const p of s.ports) {
    out.push(L(`interface GigabitEthernet0/${p.n}`));
    if (p.trunk) out.push(L(' switchport mode trunk'));
    else if (p.vlan !== 1) out.push(L(` switchport access vlan ${p.vlan}`));
    if (p.ch) out.push(L(` channel-group ${p.ch} mode ${p.mode}`));
    if (p.fast) out.push(L(' lacp rate fast'));
    if (p.shut) out.push(L(' shutdown'));
    out.push(L('!'));
  }
  return out.concat(L('end'));
}
function testLb(s: LSw, w: string[]): Line[] {
  // test etherchannel load-balance interface port-channel 1 ip A B | mac A B
  const po = +(w[5] ?? w[4]?.replace(/\D/g, '') ?? '');
  const kind = w.find((x) => x === 'ip' || x === 'mac');
  const i = kind ? w.indexOf(kind) : -1;
  const [a, b] = i >= 0 ? [w[i + 1], w[i + 2]] : [];
  const fa = a && (kind === 'ip' ? byIp(a) : G.S.hosts.find((h) => h.nics.some((n) => macDots(n.mac) === a || n.mac === a)));
  const fb = b && (kind === 'ip' ? byIp(b) : G.S.hosts.find((h) => h.nics.some((n) => macDots(n.mac) === b || n.mac === b)));
  if (!po || !kind || !fa || !fb) return [E('% Uso: test etherchannel load-balance interface port-channel 1 ip <origen> <destino>'), M('  ejemplo: test etherchannel load-balance interface port-channel 1 ip 10.34.20.10 10.34.20.101')];
  const A = ana();
  const e = A.edges.find((x) => x.po[s.id] === po);
  if (!e) return [E(`% Po${po} no está activo en este switch`)];
  const ms = egressMembers(G.S, A, e, s.id);
  const p = { src: fa.id, dst: fb.id, sport: 0, dport: 0 };
  const bkt = swHash(G.S, s.lb, p);
  const pick = ms[bkt % ms.length];
  gev.add('test-lb');
  gev.add(`test-lb-${fa.id}-${fb.id}`);
  return [L(`Computed RBH: 0x${bkt}`), L('Would select ', [ifName(near(pick, s.id).port), 'hl'], ` of Po${po}`), M(`(reparto ${s.lb}: cubo ${bkt} de 8, entre ${ms.length} cables)`)];
}
/** gi0/5, g0/5, gigabitethernet 0/5; rangos gi0/1-4 o gi0/1 - 4 */
function ports(a: string[]): number[] | null {
  const t = a.join(' ').toLowerCase().replace(/\s+/g, '');
  const m = t.match(/^g(?:i|ig|igabitethernet)?0\/(\d+)(?:-(?:g(?:i|ig|igabitethernet)?0\/)?(\d+))?$/);
  if (!m) return null;
  const a1 = +m[1],
    b1 = m[2] ? +m[2] : a1;
  if (a1 < 1 || b1 > 12 || b1 < a1) return null;
  return Array.from({ length: b1 - a1 + 1 }, (_, i) => a1 + i);
}
const is = (w: string[], ...pat: string[]) => pat.length <= w.length && pat.every((p, i) => p.split('|').some((q) => w[i] === q || (q.length > 2 && w[i].length >= 2 && q.startsWith(w[i]))));

function cliCmd(lineIn: string): RunResult {
  const raw = lineIn.trim().split(/\s+/).filter(Boolean);
  const c = G.cli;
  if (!raw.length) return one('', [], []);
  const w = raw.map((x) => x.toLowerCase());
  const args = raw.slice(1);
  const ok = (lines: Line[] = []) => one(raw[0], args, lines);
  gev.add('cli');
  if (w[0] === 'help' || w[0] === '?') {
    const T: [string, string][] = [
      ['enable  /  configure terminal', 'modo privilegiado y de configuración'],
      ['show etherchannel summary', 'los canales y el estado de cada cable (P, I, s, D)'],
      ['show etherchannel load-balance', 'qué datos usa el reparto'],
      ['show lacp neighbor', 'quién contesta LACP al otro lado'],
      ['show interfaces status', 'puertos, VLAN y velocidad'],
      ['show spanning-tree', 'qué ve STP: el canal es un solo enlace'],
      ['test etherchannel load-balance interface port-channel 1 ip A B', 'por qué cable iría un paquete'],
      ['port-channel load-balance src-dst-ip', 'cambia el reparto'],
      ['interface range gi0/1 - 4', 'varios puertos a la vez'],
      ['channel-group 1 mode active|passive|on', 'mete los puertos en el canal'],
      ['lacp rate fast', 'LACPDU cada segundo (avería detectada en 3 s)'],
      ['switchport access vlan N  /  switchport mode trunk', 'VLAN del puerto'],
      ['interface port-channel 1', 'el canal entero (para shutdown / no shutdown)'],
      ['shutdown  /  no shutdown', 'apaga y enciende (así se recupera un err-disabled)'],
    ];
    return ok([M('CLI del switch (estilo IOS). Se puede abreviar: conf t, sh eth sum, int ra gi0/1 - 4.'), ...T.map(([a, d]) => L([a.padEnd(64), 'key'], [d, 'mute']))]);
  }
  if (w[0] === 'clear') return { cmd: 'clear', args, chunks: [], ok: true, clear: true };
  if (w[0] === 'end') {
    if (c.m !== 'user') c.m = 'priv';
    return ok();
  }
  if (w[0] === 'exit') {
    c.m = c.m === 'if' ? 'conf' : c.m === 'conf' ? 'priv' : 'user';
    return ok();
  }
  if (w[0] === 'do' && (c.m === 'conf' || c.m === 'if')) return exec(raw.slice(1), w.slice(1));
  if (c.m === 'user' || c.m === 'priv') return exec(raw, w);
  return conf(raw, w);
}
function exec(raw: string[], w: string[]): RunResult {
  const c = G.cli;
  const s = sw(G.S.term)!;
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
    if (is(w, 'show|sh', 'etherchannel|eth', 'summary|sum')) {
      gev.add('show-ec');
      gev.add('show-ec-' + s.id);
      return ok(ecSummary(s));
    }
    if (is(w, 'show|sh', 'etherchannel|eth', 'load-balance|load')) {
      gev.add('show-ec-lb');
      return ok([L('EtherChannel Load-Balancing Configuration:'), L('        ', [s.lb, 'hl']), L(''), L('EtherChannel Load-Balancing Addresses Used Per-Protocol:'), L(`Non-IP: ${LB_TXT[s.lb].includes('IP') ? 'Source XOR Destination MAC address' : LB_TXT[s.lb]}`), L(`  IPv4: ${LB_TXT[s.lb]}`)]);
    }
    if (is(w, 'show|sh', 'lacp', 'neighbor|neighbors')) {
      gev.add('show-lacp');
      return ok(lacpNeighbor(s));
    }
    if (is(w, 'show|sh', 'interfaces|int', 'status')) {
      gev.add('show-status');
      return ok(showStatus(s));
    }
    if (is(w, 'show|sh', 'spanning-tree|span')) {
      gev.add('show-stp');
      return ok(showStp(s));
    }
    if (is(w, 'show|sh', 'running-config|run')) {
      if (c.m === 'user') return bad('% Primero «enable».');
      gev.add('show-run');
      return ok(runCfg(s));
    }
    return bad('% Prueba: show etherchannel summary, show etherchannel load-balance, show lacp neighbor, show interfaces status, show spanning-tree');
  }
  if (is(w, 'test', 'etherchannel|eth')) {
    if (c.m === 'user') return bad('% Primero «enable».');
    return ok(testLb(s, w));
  }
  if (w[0] === 'ping') return bad('% En este laboratorio el ping se hace desde los equipos.');
  return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
}
function conf(raw: string[], w: string[]): RunResult {
  const c = G.cli;
  const s = sw(G.S.term)!;
  const args = raw.slice(1);
  const ok = (lines: Line[] = []) => one(raw[0], args, lines);
  const bad = (t: string) => one(raw[0], args, [E(t)], false);
  const errsB = new Set(errPorts());
  const guardLog = (): Line[] => {
    const nu = errPorts().filter((k) => !errsB.has(k));
    if (!nu.length) return [];
    const mine = nu.filter((k) => k.startsWith(s.id + ':')).map((k) => ifName(+k.split(':')[1]));
    return [
      ...mine.map((nm) => L([`%PM-4-ERR_DISABLE: channel-misconfig (STP) error detected on ${nm}, putting ${nm} in err-disable state`, 'err'])),
      ...(mine.length ? [L(['%SPANTREE-2-CHNL_MISCFG: Detected loop due to etherchannel misconfiguration', 'err'])] : []),
      ...nu.filter((k) => !k.startsWith(s.id + ':')).map((k) => M(`(${nameOf(k.split(':')[0])} ${ifName(+k.split(':')[1])} pasó a err-disabled)`)),
    ];
  };
  if (is(w, 'interface|int')) {
    if (w[1] && 'port-channel'.startsWith(w[1].replace(/\d+$/, '')) && w[1].length >= 2 && w[1].startsWith('po')) {
      const n = +(w[1].replace(/\D/g, '') || w[2]);
      const ms = s.ports.filter((p) => p.ch === n).map((p) => p.n);
      if (!ms.length) return bad(`% Po${n} no existe: primero mete puertos con channel-group ${n || 1}`);
      c.m = 'if';
      c.po = n;
      c.ifs = ms;
      gev.add('cli-int-po');
      return ok();
    }
    const range = w[1] === 'range';
    const ps = ports(raw.slice(range ? 2 : 1));
    if (!ps || (!range && ps.length > 1)) return bad('% Interfaz no válida. Ejemplos: interface gi0/5, interface range gi0/1 - 4, interface port-channel 1');
    c.m = 'if';
    c.po = 0;
    c.ifs = ps;
    gev.add('cli-int-' + ps.join('-'));
    return ok();
  }
  if (c.m === 'conf') {
    if (is(w, 'port-channel', 'load-balance')) {
      const h = w[2] as Hash;
      if (!HASHES.includes(h)) return bad(`% Valores: ${HASHES.join(', ')}`);
      setLb(s.id, h);
      return ok();
    }
    if (w[0] === 'hostname') return bad('% El nombre no se cambia en este laboratorio.');
    return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
  }
  // dentro de una interfaz
  const ns = c.ifs;
  if (is(w, 'channel-group|channel')) {
    const n = +(w[1] ?? '');
    const m = w[2] === 'mode' ? w[3] : '';
    if (!(n >= 1 && n <= 6) || !['active', 'passive', 'on'].includes(m)) return bad(m === 'desirable' || m === 'auto' ? '% desirable y auto son de PAgP (de Cisco). Aquí: active, passive u on.' : '% channel-group <1-6> mode active | passive | on');
    if (c.po) return bad('% channel-group se pone en los puertos, no en el port-channel.');
    const other = s.ports.find((p) => p.ch === n && p.mode && p.mode !== m && !ns.includes(p.n));
    if (other) return bad(`% Command rejected: conflicts with Port-channel mode of existing interface (${ifName(other.n)} está en mode ${other.mode})`);
    setCh(s.id, ns, n, m as 'active' | 'passive' | 'on');
    return ok([...(s.ports.some((p) => p.ch === n && !ns.includes(p.n)) ? [] : [M(`Creating a port-channel interface Port-channel ${n}`)]), ...guardLog()]);
  }
  if (is(w, 'no', 'channel-group|channel')) {
    setCh(s.id, ns, null);
    return ok(guardLog());
  }
  if (is(w, 'lacp', 'rate')) {
    if (w[2] !== 'fast' && w[2] !== 'normal') return bad('% lacp rate fast | normal');
    setFast(s.id, ns, w[2] === 'fast');
    return ok();
  }
  if (is(w, 'switchport', 'mode')) {
    if (w[2] !== 'trunk' && w[2] !== 'access') return bad('% switchport mode access | trunk');
    setVlan(s.id, ns, { trunk: w[2] === 'trunk' });
    return ok(guardLog());
  }
  if (is(w, 'switchport', 'access', 'vlan')) {
    const v = +(w[3] ?? '');
    if (!(v >= 1 && v <= 4094)) return bad('% switchport access vlan <1-4094>');
    setVlan(s.id, ns, { trunk: false, vlan: v });
    return ok(guardLog());
  }
  if (is(w, 'shutdown|shut')) {
    setShut(s.id, ns, true);
    return ok();
  }
  if (is(w, 'no', 'shutdown|shut')) {
    const errs = ns.filter((n) => s.ports.find((p) => p.n === n)?.err);
    if (errs.length) bounce(s.id, ns);
    else setShut(s.id, ns, false);
    return ok(guardLog());
  }
  if (is(w, 'speed')) return ok([M('(la velocidad la pone el cable: cámbiala en su ficha)')]);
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

