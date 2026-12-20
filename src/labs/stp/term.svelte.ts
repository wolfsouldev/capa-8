// Terminales del laboratorio de Spanning Tree: los PC (ping) y la CLI de cada switch (estilo IOS):
// show spanning-tree, prioridades, PortFast, BPDU Guard, costes y shutdown.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, eff, topo, sw, host, byIp, managed, nameOf, setMode, setPrio, setPort, bounce, rootPrimary, rootSecondary, errPorts, notePing, peerOf } from './store.svelte';
import { path, hasLoop, linkLive, ifName, macDots, isSw, segments, prioOk, pprioOk, HELLO, MAX_AGE, FWD_DELAY, type SSw } from '../../engine/stp';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-');

export const isCli = () => isSw(G.S, G.S.term);
export const terms = () => [...managed().map((s) => ({ id: s.id, name: s.name + ' (CLI)' })), ...G.S.hosts.filter((h) => h.kind !== 'printer').map((h) => ({ id: h.id, name: h.name }))];
const H = () => (sw(G.S.term)?.name ?? 'Switch').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function prompt() {
  const c = G.cli;
  return c.m === 'user' ? `${H()}>` : c.m === 'priv' ? `${H()}#` : c.m === 'conf' ? `${H()}(config)#` : `${H()}(config-if${c.ifs.length > 1 ? '-range' : ''})#`;
}

// ---------- los PC ----------
export function termNet(): SimNet {
  const h = host(G.S.term) ?? G.S.hosts[0];
  if (isCli()) return new SimNet({ hostname: slug(H()), user: 'admin', iface: { name: 'vlan1', kind: 'ether', mac: sw(G.S.term)!.mac, up: true, carrier: true, mtu: 1500 }, dns: [], lan: [], internet: false, wan: [], zone: {} });
  const l = G.S.links.find((x) => x.a.dev === h.id || x.b.dev === h.id);
  return new SimNet({
    hostname: slug(h.name),
    user: 'alumno',
    iface: { name: 'eth0', kind: 'ether', mac: h.mac, ip: h.ip, prefix: 24, up: true, carrier: !!l && linkLive(G.S, l), mtu: 1500, speed: 1000, duplex: 'Full', autoneg: true },
    dns: [],
    lan: G.S.hosts.filter((x) => x.id !== h.id).map((x) => ({ ip: x.ip, name: slug(x.name), mac: x.mac, up: true })),
    internet: false,
    wan: [],
    zone: {},
    hosts: Object.fromEntries(G.S.hosts.filter((x) => x.id !== h.id).map((x) => [slug(x.name), x.ip])),
  });
}
function pingCmd(src: string, args: string[]): RunResult {
  const k = args.indexOf('-c');
  const n = k >= 0 ? Math.min(10, Math.max(1, parseInt(args[k + 1], 10) || 4)) : 4;
  const t = args.find((x, i) => !x.startsWith('-') && i !== k + 1);
  if (!t) return one('ping', args, [E('ping: usage error: Destination address required')], false);
  const to = byIp(t) ?? G.S.hosts.find((x) => slug(x.name) === t.toLowerCase());
  if (!to) return one('ping', args, [E(`ping: ${t}: Name or service not known`)], false, 300);
  const st = eff();
  const loop = hasLoop(G.S, st);
  const ok = !loop && !!path(G.S, st, src, to.id);
  notePing(src, to.id, ok);
  gev.add('term-ping');
  const chunks: Chunk[] = [{ lines: [L('PING ', [t, 'key'], ` (${to.ip}) 56(84) bytes of data.`)] }];
  for (let i = 1; i <= n; i++) {
    if (ok) chunks.push({ wait: 600, lines: [L('64 bytes from ', [to.ip, 'val'], `: icmp_seq=${i} ttl=64 time=`, [`${(0.4 + i * 0.07).toFixed(2)} ms`, 'ok'])] });
    else if (!loop) chunks.push({ wait: i === 1 ? 2400 : 900, lines: [L(`From ${host(src)!.ip} icmp_seq=${i} `, ['Destination Host Unreachable', 'err'])] });
    else chunks.push({ wait: 1000, lines: [] });
  }
  const got = ok ? n : 0;
  const st2: Line[] = [L(''), M(`--- ${t} ping statistics ---`), L(`${n} packets transmitted, ${got} received, `, [`${ok ? 0 : 100}% packet loss`, ok ? 'ok' : 'err'])];
  if (loop) st2.push(M('(hay un bucle sin bloquear: el ARP del ping se convirtió en una tormenta de broadcast)'));
  else if (!ok) st2.push(M(G.run ? '(la red está convergiendo: los puertos aún no reenvían)' : '(el ARP no encuentra a nadie: no hay camino con los puertos en Forwarding)'));
  chunks.push({ wait: 300, lines: st2 });
  return res('ping', args, chunks, ok);
}
function hostCmd(cmd: string, args: string[]): RunResult | null {
  if (cmd === 'ping') return pingCmd(G.S.term, args);
  if (cmd === 'help')
    return one('help', args, [
      M('Órdenes en este PC:'),
      L(['ping -c 4 <ip>'.padEnd(22), 'key'], ['¿llego? Si hay un bucle, el ARP se ahoga en la tormenta', 'mute']),
      L(['ip a'.padEnd(22), 'key'], ['mi IP y mi MAC', 'mute']),
      M('Para mirar el árbol, abre la CLI de un switch: show spanning-tree.'),
    ]);
  return null;
}

// ---------- la CLI del switch ----------
const ROLE3: Record<string, string> = { root: 'Root', desig: 'Desg', alt: 'Altn', backup: 'Back', none: '', off: '' };
const STS: Record<string, string> = { fwd: 'FWD', blk: 'BLK', lis: 'LIS', lrn: 'LRN', dis: 'DIS' };
const pad = (s: string | number, n: number) => String(s).padEnd(n);
function showStp(s: SSw, sum: boolean): Line[] {
  if (G.S.mode === 'off') return [M('No spanning tree instance exists.')];
  const t = topo();
  const st = eff();
  const b = t.br[s.id];
  const root = sw(b.rootId)!;
  if (sum) {
    const ps = s.ports.filter((p) => t.ports[`${s.id}:${p.n}`].role !== 'off');
    const cnt = (f: (x: string) => boolean) => ps.filter((p) => f(st[`${s.id}:${p.n}`])).length;
    return [
      L(`Switch is in ${G.S.mode === 'rstp' ? 'rapid-pvst' : 'pvst'} mode`),
      L(`Root bridge for: ${b.isRoot ? 'VLAN0001' : 'none'}`),
      L(`Portfast Default            is disabled`),
      L(`PortFast BPDU Guard Default is disabled`),
      L(''),
      L('Name                   Blocking Listening Learning Forwarding STP Active'),
      L('---------------------- -------- --------- -------- ---------- ----------'),
      L(`VLAN0001               ${pad(cnt((x) => x === 'blk'), 9)}${pad(cnt((x) => x === 'lis'), 10)}${pad(cnt((x) => x === 'lrn'), 9)}${pad(cnt((x) => x === 'fwd'), 11)}${ps.length}`),
    ];
  }
  const tm = `Hello Time   ${HELLO} sec  Max Age ${MAX_AGE} sec  Forward Delay ${FWD_DELAY} sec`;
  const out: Line[] = [L(['VLAN0001', 'key']), L(`  Spanning tree enabled protocol ${G.S.mode === 'rstp' ? 'rstp' : 'ieee'}`)];
  out.push(L('  Root ID    Priority    ', [String(root.prio + 1), 'val']), L('             Address     ', [macDots(root.mac), 'val']));
  if (b.isRoot) out.push(L('             ', ['This bridge is the root', 'ok']));
  else out.push(L(`             Cost        ${b.cost}`), L(`             Port        ${b.rp} (GigabitEthernet0/${b.rp})`));
  out.push(L(`             ${tm}`), L(''));
  out.push(L('  Bridge ID  Priority    ', [String(s.prio + 1), 'val'], `  (priority ${s.prio} sys-id-ext 1)`), L(`             Address     ${macDots(s.mac)}`), L(`             ${tm}`), L('             Aging Time  300 sec'), L(''));
  out.push(L('Interface           Role Sts Cost      Prio.Nbr Type'), L('------------------- ---- --- --------- -------- --------------------------------'));
  const segs = segments(G.S);
  for (const p of s.ports) {
    const k = `${s.id}:${p.n}`;
    const pi = t.ports[k];
    if (pi.role === 'off' || st[k] === 'dis') continue;
    const sg = segs.find((x) => x.id === pi.seg);
    const type = sg && (sg.minis.length || sg.br.length > 2) ? 'Shr' : pi.edge ? 'P2p Edge' : 'P2p';
    const sts = STS[st[k]];
    out.push(L(pad(ifName(p.n), 20), [pad(ROLE3[pi.role], 5), pi.role === 'alt' || pi.role === 'backup' ? 'warn' : pi.role === 'root' ? 'ok' : ''], [pad(sts, 4), sts === 'FWD' ? '' : 'err'], pad(pi.cost, 10), pad(pi.pid, 9), type));
  }
  return out;
}
function showStatus(s: SSw): Line[] {
  const out: Line[] = [L('Port      Name               Status       Vlan       Duplex  Speed Type'), L('--------- ------------------ ------------ ---------- ------- ----- ----')];
  for (const p of s.ports) {
    const peer = peerOf(s.id, p.n);
    const status = p.err ? 'err-disabled' : p.shut ? 'disabled' : peer?.live ? 'connected' : 'notconnect';
    out.push(L(pad(ifName(p.n), 10), pad(peer ? peer.name.slice(0, 18) : '', 19), [pad(status, 13), p.err ? 'err' : status === 'connected' ? 'ok' : 'mute'], pad('1', 11), pad(peer?.live ? 'a-full' : 'auto', 8), pad(peer?.live ? `a-${peer.l.speed}` : 'auto', 6), '10/100/1000BaseTX'));
  }
  return out;
}
function showMac(s: SSw): Line[] {
  const st = eff();
  const out: Line[] = [L('          Mac Address Table'), L('-------------------------------------------'), L('Vlan    Mac Address       Type        Ports'), L('----    -----------       --------    -----')];
  for (const h of G.S.hosts) {
    const p = path(G.S, st, s.id, h.id);
    if (!p) continue;
    const l = G.S.links.find((x) => (x.a.dev === s.id && x.b.dev === p[1]) || (x.b.dev === s.id && x.a.dev === p[1]));
    if (!l) continue;
    const n = l.a.dev === s.id ? l.a.port : l.b.port;
    out.push(L(`   1    ${pad(macDots(h.mac), 18)}DYNAMIC     ${ifName(n)}`, ['   ' + h.name, 'mute']));
  }
  if (hasLoop(G.S, st)) out.push(M('(hay un bucle: con tráfico, estas entradas saltarían de puerto sin parar)'));
  return out;
}
function runCfg(s: SSw): Line[] {
  const out: Line[] = [L('Building configuration...'), L(''), L(`hostname ${H()}`), L('!')];
  if (G.S.mode === 'off') out.push(L('no spanning-tree vlan 1'));
  else out.push(L(`spanning-tree mode ${G.S.mode === 'rstp' ? 'rapid-pvst' : 'pvst'}`));
  if (s.prio !== 32768) out.push(L(`spanning-tree vlan 1 priority ${s.prio}`));
  out.push(L('!'));
  for (const p of s.ports) {
    out.push(L(`interface GigabitEthernet0/${p.n}`));
    if (p.cost != null) out.push(L(` spanning-tree cost ${p.cost}`));
    if (p.prio !== 128) out.push(L(` spanning-tree port-priority ${p.prio}`));
    if (p.edge) out.push(L(' spanning-tree portfast'));
    if (p.guard) out.push(L(' spanning-tree bpduguard enable'));
    if (p.shut) out.push(L(' shutdown'));
    out.push(L('!'));
  }
  return out.concat(L('end'));
}
/** gi0/5, g0/5, gigabitethernet 0/5; rangos gi0/5-8 o gi0/5 - 8 */
function ports(a: string[]): number[] | null {
  const t = a.join(' ').toLowerCase().replace(/\s+/g, '');
  const m = t.match(/^g(?:i|ig|igabitethernet)?0\/(\d+)(?:-(?:g(?:i|ig|igabitethernet)?0\/)?(\d+))?$/);
  if (!m) return null;
  const a1 = +m[1],
    b1 = m[2] ? +m[2] : a1;
  if (a1 < 1 || b1 > 8 || b1 < a1) return null;
  return Array.from({ length: b1 - a1 + 1 }, (_, i) => a1 + i);
}
const lc = (w: string[]) => w.map((x) => x.toLowerCase());
const is = (w: string[], ...pat: string[]) => pat.length <= w.length && pat.every((p, i) => p.split('|').some((q) => w[i] === q || (q.length > 2 && w[i].length >= 2 && q.startsWith(w[i]))));

function cliCmd(lineIn: string): RunResult {
  const raw = lineIn.trim().split(/\s+/).filter(Boolean);
  const c = G.cli;
  if (!raw.length) return one('', [], []);
  const w = lc(raw);
  const args = raw.slice(1);
  const ok = (lines: Line[] = []) => one(raw[0], args, lines);
  gev.add('cli');
  if (w[0] === 'help' || w[0] === '?') {
    const T: [string, string][] = [
      ['enable  /  configure terminal', 'modo privilegiado y de configuración'],
      ['show spanning-tree', 'raíz, coste, papel y estado de cada puerto'],
      ['show spanning-tree summary', 'el modo y cuántos puertos hay en cada estado'],
      ['show interfaces status', 'qué puertos están conectados o en err-disabled'],
      ['show mac address-table', 'por qué puerto ve cada MAC'],
      ['spanning-tree mode pvst|rapid-pvst', 'STP clásico o RSTP'],
      ['spanning-tree vlan 1 priority <n>', 'prioridad del switch (de 4096 en 4096)'],
      ['spanning-tree vlan 1 root primary', 'que sea la raíz (o root secondary)'],
      ['no spanning-tree vlan 1', 'apaga STP (¡cuidado con los bucles!)'],
      ['interface gi0/<n>  /  interface range gi0/5-8', 'un puerto o varios'],
      ['spanning-tree portfast', 'puerto de borde: reenvía al momento'],
      ['spanning-tree bpduguard enable', 'apaga el puerto si le llega una BPDU'],
      ['spanning-tree cost <n>  /  port-priority <n>', 'cambia el coste o la prioridad del puerto'],
      ['shutdown  /  no shutdown', 'apaga y enciende (así se recupera un err-disabled)'],
      ['exit  /  end', 'sube un nivel / vuelve a #'],
    ];
    return ok([M('CLI del switch (estilo IOS). Se puede abreviar: conf t, sh span, int gi0/5, no shut.'), ...T.map(([a, d]) => L([a.padEnd(46), 'key'], [d, 'mute']))]);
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
    c.m = c.m === 'user' ? 'priv' : c.m;
    gev.add('cli-enable');
    return ok();
  }
  if (is(w, 'configure', 'terminal') || (w[0] === 'conf' && w[1] === 't')) {
    if (c.m === 'user') return bad('% Primero «enable».');
    c.m = 'conf';
    gev.add('cli-conf');
    return ok([M('Enter configuration commands, one per line.  End with CNTL/Z.')]);
  }
  if (is(w, 'show|sh')) {
    if (is(w, 'show|sh', 'spanning-tree|span')) {
      const sum = !!w[2] && 'summary'.startsWith(w[2]);
      gev.add(sum ? 'show-stp-sum' : 'show-stp');
      gev.add('show-stp-' + s.id);
      return ok(showStp(s, sum));
    }
    if (is(w, 'show|sh', 'interfaces|int', 'status')) {
      gev.add('show-status');
      return ok(showStatus(s));
    }
    if (is(w, 'show|sh', 'mac', 'address-table')) {
      gev.add('show-mac');
      return ok(showMac(s));
    }
    if (is(w, 'show|sh', 'running-config|run')) {
      if (c.m === 'user') return bad('% Primero «enable».');
      gev.add('show-run');
      return ok(runCfg(s));
    }
    return bad('% Prueba: show spanning-tree, show spanning-tree summary, show interfaces status, show mac address-table, show running-config');
  }
  if (w[0] === 'ping') return bad('% En este laboratorio el ping se hace desde los PC.');
  return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
}
function conf(raw: string[], w: string[]): RunResult {
  const c = G.cli;
  const s = sw(G.S.term)!;
  const args = raw.slice(1);
  const ok = (lines: Line[] = []) => one(raw[0], args, lines);
  const bad = (t: string) => one(raw[0], args, [E(t)], false);
  const errsB = new Set(errPorts());
  const guardLog = (): Line[] =>
    errPorts()
      .filter((k) => !errsB.has(k))
      .flatMap((k) => {
        const [d, n] = k.split(':');
        const nm = ifName(+n);
        return d === s.id
          ? [L([`%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port ${nm} with BPDU Guard enabled. Disabling port.`, 'err']), L([`%PM-4-ERR_DISABLE: bpduguard error detected on ${nm}, putting ${nm} in err-disable state`, 'err'])]
          : [M(`(${nameOf(d)} ${nm} pasó a err-disabled)`)];
      });
  // ---- global ----
  if (is(w, 'interface|int')) {
    const range = w[1] === 'range';
    const ps = ports(raw.slice(range ? 2 : 1));
    if (!ps || (!range && ps.length > 1)) return bad('% Interfaz no válida. Ejemplos: interface gi0/5, interface range gi0/5-8');
    c.m = 'if';
    c.ifs = ps;
    gev.add('cli-int-' + ps.join('-'));
    return ok();
  }
  if (c.m === 'conf') {
    if (is(w, 'spanning-tree', 'mode')) {
      const m = w[2] === 'rapid-pvst' ? 'rstp' : w[2] === 'pvst' ? 'stp' : null;
      if (!m) return bad('% Modos: pvst (STP clásico) o rapid-pvst (RSTP).');
      setMode(m);
      return ok([M(m === 'rstp' ? '(RSTP en todos los switches del laboratorio)' : '(STP clásico en todos los switches del laboratorio)')]);
    }
    if (is(w, 'no', 'spanning-tree', 'vlan')) {
      setMode('off');
      return ok([M('(STP apagado en todos los switches del laboratorio: si hay un bucle, prepárate)')]);
    }
    if (is(w, 'spanning-tree', 'vlan') && w[2] === '1') {
      if (!w[3]) {
        if (G.S.mode === 'off') setMode('stp');
        return ok();
      }
      if (is(w.slice(3), 'priority')) {
        const n = +(w[4] ?? '');
        if (!prioOk(n)) return one(raw[0], args, [E('% Bridge Priority must be in increments of 4096.'), E('% Allowed values are:'), L('  0     4096  8192  12288 16384 20480 24576 28672'), L('  32768 36864 40960 45056 49152 53248 57344 61440')], false);
        setPrio(s.id, n);
        return ok(guardLog());
      }
      if (is(w.slice(3), 'root', 'primary')) {
        const e = rootPrimary(s.id);
        if (e) return bad('% ' + e);
        gev.add('root-primary-' + s.id);
        return ok([M(`(prioridad ${sw(s.id)!.prio})`)]);
      }
      if (is(w.slice(3), 'root', 'secondary')) {
        rootSecondary(s.id);
        gev.add('root-secondary-' + s.id);
        return ok([M('(prioridad 28672)')]);
      }
    }
    if (w[0] === 'spanning-tree' && w[1] === 'vlan' && w[2] !== '1') return bad('% En este laboratorio solo existe la VLAN 1.');
    if (w[0] === 'hostname') return bad('% El nombre no se cambia en este laboratorio.');
    return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
  }
  // ---- dentro de una interfaz ----
  const all = (f: (n: number) => string) => {
    for (const n of c.ifs) {
      const e = f(n);
      if (e) return e;
    }
    return '';
  };
  const done = (e: string, extra: Line[] = []) => (e ? bad('% ' + e) : ok([...extra, ...guardLog()]));
  if (is(w, 'spanning-tree', 'portfast')) {
    const warn: Line[] = c.ifs.some((n) => {
      const p = peerOf(s.id, n);
      return p && isSw(G.S, p.e.dev);
    })
      ? [L(['%Warning: portfast should only be enabled on ports connected to a single host. Connecting hubs, concentrators, switches, bridges, etc... to this interface when portfast is enabled, can cause temporary bridging loops.', 'warn'])]
      : [M(`%Portfast has been configured on ${c.ifs.map(ifName).join(', ')} but will only have effect when the interface is in a non-trunking mode.`)];
    return done(all((n) => setPort(s.id, n, { edge: true })), warn);
  }
  if (is(w, 'no', 'spanning-tree', 'portfast')) return done(all((n) => setPort(s.id, n, { edge: false })));
  if (is(w, 'spanning-tree', 'bpduguard')) {
    if (w[2] !== 'enable' && w[2] !== 'disable') return bad('% spanning-tree bpduguard enable | disable');
    return done(all((n) => setPort(s.id, n, { guard: w[2] === 'enable' })));
  }
  if (is(w, 'no', 'spanning-tree', 'bpduguard')) return done(all((n) => setPort(s.id, n, { guard: false })));
  if (is(w, 'spanning-tree', 'cost')) {
    const n = +(w[2] ?? '');
    if (!(Number.isInteger(n) && n >= 1)) return bad('% spanning-tree cost <1-200000000>');
    return done(all((x) => setPort(s.id, x, { cost: n })));
  }
  if (is(w, 'no', 'spanning-tree', 'cost')) return done(all((x) => setPort(s.id, x, { cost: undefined })));
  if (is(w, 'spanning-tree', 'port-priority')) {
    const n = +(w[2] ?? '');
    if (!pprioOk(n)) return bad('% Port Priority in increments of 16 is required (0-240).');
    return done(all((x) => setPort(s.id, x, { prio: n })));
  }
  if (is(w, 'shutdown|shut')) return done(all((n) => setPort(s.id, n, { shut: true })));
  if (is(w, 'no', 'shutdown|shut')) {
    for (const n of c.ifs) {
      const p = s.ports.find((x) => x.n === n)!;
      if (p.err) bounce(s.id, n);
      else setPort(s.id, n, { shut: false });
    }
    return ok(guardLog());
  }
  if (is(w, 'switchport')) return ok([M('(en este laboratorio todos los puertos están en la VLAN 1)')]);
  return bad(`% Invalid input detected: ${raw.join(' ')}  (escribe ? para ver las órdenes)`);
}

export function termPre(lineIn: string): RunResult | null {
  if (isCli()) return cliCmd(lineIn);
  const [cmd, ...args] = lineIn.trim().split(/\s+/).filter(Boolean);
  if (!cmd) return null;
  return hostCmd(cmd === 'sudo' ? args[0] : cmd, cmd === 'sudo' ? args.slice(1) : args);
}
export function termRan(r: RunResult) {
  if (!r.cmd) return;
  gev.add('cmd-' + r.cmd);
}

