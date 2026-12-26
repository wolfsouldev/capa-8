// Terminales del laboratorio: los dos Proxmox, la máquina web y SW1 (Cisco).
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { apply, edit, G, gev, pushSdn, setNic, undo } from './store.svelte';
import { moveVm, test } from './run.svelte';
import { active, bare, bondState, cluster, epsOf, helpers, ifText, link, NICS, NIP, NODES, ownerOf, PC, PNUM, vm, zoneOf, type NodeId, type Svc } from '../../engine/pve';
import { ios, promptOf } from '../../engine/pvsw';
import type { OLine } from '../../engine/swios';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const conv = (o: OLine[]) => o.map((x) => x.map(([t, k]) => (k ? [t, k] : [t])) as Line);
const plain = (s: string) => s.replace(/<[^>]+>/g, '');
export const TERMS = [
  { id: 'pve1', name: 'pve1', user: 'root', host: 'pve1' },
  { id: 'pve2', name: 'pve2', user: 'root', host: 'pve2' },
  { id: 'web', name: 'Máquina web (100)', user: 'ana', host: 'web' },
  { id: 'sw1', name: 'SW1, el switch', user: 'admin', host: 'SW1' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isIos = () => G.S.term === 'sw1';
export const iosPrompt = () => promptOf(G.S);
export function termNet(): SimNet {
  const t = termOf();
  const ip = t.id === 'web' ? bare(vm(G.S, 100)?.nics[0]?.ip ?? '') || '0.0.0.0' : (NIP[t.id as NodeId] ?? NIP.pve1);
  return new SimNet({ hostname: t.host, user: t.user, iface: { name: t.id === 'web' ? 'eth0' : 'vmbr0', kind: 'ether', mac: 'bc:24:11:00:00:64', ip, prefix: 24, up: true, carrier: true, mtu: 1500 }, gw: ip.replace(/\d+$/, '1'), dns: [], lan: [], internet: false, wan: [], zone: {} });
}
const HELP: Record<string, [string, string][]> = {
  pve: [
    ['qm list', 'las máquinas de este nodo'], ['qm config 100', 'su bridge, etiqueta y cortafuegos'], ['qm set 100 --net0 virtio,bridge=vmbr0,tag=30', 'cambiar su tarjeta'], ['qm migrate 100 pve2 --online', 'moverla sin apagarla'],
    ['ip -br a', 'interfaces y direcciones'], ['bridge vlan show', 'qué VLAN hay en cada puerto del bridge'], ['cat /etc/network/interfaces', 'la configuración de red'], ['ifreload -a', 'aplicar los cambios pendientes'], ['ifrestore', 'recuperar el archivo anterior (atajo de este laboratorio)'],
    ['cat /proc/net/bonding/bond0', 'cómo está el bond'], ['tcpdump -eni eno1', 'lo último que ha pasado por la tarjeta, con su etiqueta'], ['pvecm status', 'si el clúster está unido'], ['pvesh set /cluster/sdn', 'aplicar los cambios de SDN'], ['pve-firewall status', 'el cortafuegos'], ['ping 10.34.99.1', 'probar'],
  ],
  web: [['ip a', 'mi dirección'], ['ip route', 'mi puerta de enlace'], ['ping 10.34.30.101', 'probar'], ['curl http://10.50.0.103', 'abrir una web'], ['nc -zv 10.34.30.101 3306', 'probar un puerto']],
};
function send(me: string, cmd: string, args: string[], o: (l: Line[], ok?: boolean) => RunResult): RunResult {
  const ps = args.filter((a) => !a.startsWith('-'));
  const raw = (ps[0] ?? '').replace(/^https?:\/\//, '').replace(/[:/].*$/, '');
  if (!raw) return o([E(`${cmd}: falta el destino`)], false);
  const port = cmd === 'nc' ? +(ps[1] ?? 0) : cmd === 'curl' ? 80 : 0;
  const svc = (Object.keys(PNUM) as Svc[]).find((k) => PNUM[k] === port);
  if (!svc) return o([E(`nc: en este laboratorio solo hay 22, 80 y 3306`)], false);
  const own = ownerOf(G.S, raw)?.id ?? (raw === PC ? 'pc' : /^10\.|^192\.168\./.test(raw) ? raw : 'inet');
  const r = test(me, own, svc);
  if (!r) return o([L('64 bytes from ', [raw, 'val'], ': icmp_seq=1 ttl=64 time=0.03 ms')]);
  const why = M(`(${plain(r.why)})`);
  if (cmd === 'curl') return o(r.ok ? [L(['HTTP/1.1 200 OK', 'ok'])] : [E(r.code === 'mtu' ? 'curl: (28) Operation timed out after 5001 ms with 0 bytes received' : 'curl: (28) Connection timed out'), why], r.ok);
  if (cmd === 'nc') return o(r.ok ? [L('Connection to ', [raw, 'val'], ` ${port} port [tcp] `, ['succeeded!', 'ok'])] : [E(`nc: connect to ${raw} port ${port} (tcp) failed: Connection timed out`), why], r.ok);
  const far = r.st.some((s) => s.p === 'r1');
  return o([L(`PING ${raw} (${raw}) 56(84) bytes of data.`), ...(r.ok ? [1, 2, 3].map((i) => L('64 bytes from ', [raw, 'val'], `: icmp_seq=${i} ttl=${own === 'inet' ? 54 : far ? 63 : 64} time=${((own === 'inet' ? 22 : r.st.some((s) => s.p === 'sw') ? 0.4 : 0.1) + i * 0.03).toFixed(2)} ms`)) : []), L([`3 packets transmitted, ${r.ok ? 3 : 0} received, ${r.ok ? 0 : 100}% packet loss`, r.ok ? 'ok' : 'err']), ...(r.ok ? [] : [why])], r.ok);
}
function pve(n: NodeId, cmd: string, args: string[], o: (l: Line[], ok?: boolean) => RunResult): RunResult | null {
  const N = G.S;
  const cur = N.nodes[n].cur;
  const a0 = args[0] ?? '';
  if (cmd === 'qm') {
    if (a0 === 'list') return gev.add('qm-list'), o([M('      VMID NAME       STATUS     MEM(MB)'), ...N.vms.filter((v) => v.node === n).map((v) => L(`${String(v.id).padStart(10)} `, [v.name.padEnd(10), 'key'], [v.on ? ' running ' : ' stopped ', v.on ? 'ok' : 'mute'], '   2048'))]);
    const m = vm(N, args[1] ?? '');
    if (!m) return o([E('uso: qm list | config ID | set ID --net0 … | migrate ID NODO --online | start ID | stop ID')], false);
    if (m.node !== n) return o([E(`Configuration file 'nodes/${n}/qemu-server/${m.id}.conf' does not exist`), M(`(${m.name} está en ${m.node})`)], false);
    if (a0 === 'config') return gev.add('qm-config'), gev.add('qm-config-' + m.id), o([L(['name', 'key'], `: ${m.name}`), L(['memory', 'key'], ': 2048'), ...m.nics.flatMap((x, i) => [L([`net${i}`, 'key'], `: virtio=BC:24:11:00:0${i}:${m.id.toString(16).toUpperCase()},bridge=`, [x.br, 'val'], ...(x.fw ? [',firewall=1'] : []), ...(x.tag ? [',tag=', [String(x.tag), 'val'] as [string, string]] : [])), L([`ipconfig${i}`, 'key'], `: ip=${x.ip}${x.gw ? `,gw=${x.gw}` : ''}`)])]);
    if (a0 === 'start' || a0 === 'stop' || a0 === 'shutdown') return edit((K) => (vm(K, m.id)!.on = a0 === 'start')), o([]);
    if (a0 === 'migrate') {
      const to = args[2] as NodeId;
      if (!NODES.includes(to) || to === n) return o([E(`target node '${to ?? ''}' is not valid`)], false);
      if (m.on && !args.includes('--online') && !args.includes('-online')) return o([E("can't migrate running VM without --online")], false);
      const r = moveVm(m.id, to);
      return o(r.code === 'ok' ? [L(`starting migration of VM ${m.id} to node '${to}' (${NIP[to]})`), L('migration active, transferred 1.8 GiB of 2.0 GiB VM-state'), L(['migration finished successfully', 'ok'])] : [E('ERROR: migration aborted'), M(`(${plain(r.why)})`)], r.code === 'ok');
    }
    if (a0 === 'set') {
      const i = args.findIndex((x) => /^--?net[01]$/.test(x));
      const k = i < 0 ? -1 : +args[i].at(-1)!;
      const spec = args[i + 1];
      if (i < 0 || !spec || !m.nics[k]) return o([E('uso: qm set 100 --net0 virtio,bridge=vmbr0,tag=30,firewall=1')], false);
      const kv = Object.fromEntries(spec.split(',').map((x) => x.split('=')));
      if (!kv.bridge) return o([E('400 Parameter verification failed. net0: falta bridge=')], false);
      setNic(m.id, k, { br: kv.bridge, tag: +kv.tag || 0, fw: kv.firewall === '1' });
      return o([L(`update VM ${m.id}: -net${k} ${spec}`)]);
    }
    return null;
  }
  if (cmd === 'cat' || cmd === 'less') {
    if (/interfaces/.test(a0)) return gev.add('cat-if'), o([...ifText(cur).split('\n').map((l) => (/^(auto|iface)/.test(l) ? L([l, 'key']) : L(l.replace('\t', '    ')))), ...(N.nodes[n].nu ? [M('(hay cambios pendientes en interfaces.new: ifreload -a)')] : [])]);
    if (/bonding/.test(a0)) {
      const b = cur.find((i) => i.k === 'bond');
      if (!b) return o([E(`cat: ${a0}: No such file or directory`)], false);
      const s = bondState(N, n, b.n);
      gev.add('cat-bond');
      return o([L(`Bonding Mode: ${b.mode === '802.3ad' ? 'IEEE 802.3ad Dynamic link aggregation' : 'fault-tolerance (active-backup)'}`), ...(b.mode === '802.3ad' ? [L('Partner Mac Address: ', s.lacp ? ['00:1b:54:c2:10:01', 'ok'] : ['00:00:00:00:00:00', 'err'])] : [L('Currently Active Slave: ', [s.act[0] ?? 'None', s.act.length ? 'ok' : 'err'])]), ...b.ports.flatMap((x) => [L(''), L(`Slave Interface: ${x}`), L('MII Status: ', [link(N, n, x) ? 'up' : 'down', link(N, n, x) ? 'ok' : 'err'])]), ...(b.mode === '802.3ad' && !s.lacp ? [M('(todo ceros: nadie habla LACP al otro lado)')] : [])]);
    }
    return o([E(`cat: ${a0 || '(nada)'}: No such file or directory`)], false);
  }
  if (cmd === 'ifreload') {
    if (!N.nodes[n].nu) return o([M('(nada pendiente)')]);
    const e = apply(n);
    return e.length ? o(e.map(E), false) : o([L(['configuración aplicada', 'ok'])]);
  }
  if (cmd === 'ifrestore') return undo(n) ? o([L(['recuperado el archivo anterior', 'ok'])]) : o([M('(no hay copia anterior)')], false);
  if (cmd === 'nano' || cmd === 'vim' || cmd === 'vi') return o([M('(aquí no hay editor. En la vista Nodo se cambia lo mismo, con campos)')], false);
  if (cmd === 'ip') {
    if (args.includes('route') || args.includes('r')) return o([...cur.filter((i) => i.gw).map((i) => L('default via ', [i.gw, 'val'], ` dev ${i.n} proto kernel onlink`)), ...epsOf(N, n).map((e) => L(`${e.net.replace(/\d+\/(\d+)$/, '0/$1')} proto kernel scope link src `, [e.ip, 'val']))]);
    gev.add('ip-a');
    const row = (x: string, st: string, ip = '') => L([x.padEnd(16), 'key'], [st.padEnd(12), st === 'DOWN' ? 'err' : 'ok'], [ip, 'val']);
    return o([row('lo', 'UNKNOWN', '127.0.0.1/8'), ...NICS.map((x) => row(x, link(N, n, x) ? 'UP' : 'DOWN')), ...cur.map((i) => row(i.k === 'vlan' ? `${i.n}@${i.n.split('.')[0]}` : i.n, i.k === 'bond' && !active(N, n, i.n).length ? 'DOWN' : 'UP', i.ip)), ...cur.filter((i) => i.k === 'bridge').flatMap((i) => helpers(N, n, i.n).map((t) => row(`${i.n}v${t}`, 'UP'))), ...N.sdn.vnets.map((v) => row(v.id, 'UP', zoneOf(N, v.zone)?.k === 'simple' && v.gw ? `${v.gw}/${v.cidr.split('/')[1]}` : '')), ...N.vms.filter((v) => v.node === n && v.on).flatMap((v) => v.nics.map((_, i) => row(`tap${v.id}i${i}`, 'UP')))]);
  }
  if (cmd === 'bridge') {
    gev.add('bridge-vlan');
    const aw = cur.filter((i) => i.k === 'bridge' && i.aware);
    if (!aw.length) return o([M('(ningún bridge es VLAN aware)')]);
    return o([M('port              vlan-id'), ...aw.flatMap((b) => [...b.ports.map((p) => L([p.padEnd(18), 'key'], '1 PVID Egress Untagged, 2-4094')), L([b.n.padEnd(18), 'key'], '1 PVID Egress Untagged', ...cur.filter((i) => i.k === 'vlan' && i.n.startsWith(b.n + '.')).map((i) => `, ${i.n.split('.')[1]}`)), ...N.vms.filter((v) => v.on && v.node === n).flatMap((v) => v.nics.map((x, i) => [x, i] as const).filter(([x]) => x.br === b.n).map(([x, i]) => L([`tap${v.id}i${i}`.padEnd(18), 'key'], [String(x.tag || 1), 'val'], ' PVID Egress Untagged', ...(x.tag ? [] : [', 2-4094']), [`   # ${v.name}`, 'mute'])))])]);
  }
  if (cmd === 'tcpdump') {
    const d = args.find((x) => /^eno\d$/.test(x)) ?? args.join('').match(/eno\d/)?.[0];
    if (!d) return o([E('uso: tcpdump -eni eno1')], false);
    gev.add('tcpdump');
    const l = N.cap.filter((c) => c.nic === `${n}/${d}`).slice(-6);
    if (l.some((c) => c.tag)) gev.add('tcpdump-tag');
    if (l.some((c) => c.vx)) gev.add('tcpdump-vx');
    return o([M(`listening on ${d}, link-type EN10MB (Ethernet)`), ...l.map((c, i) => L(`10:24:0${i}.1${i}2 `, c.tag ? ['802.1Q', 'mute'] : ['IPv4', 'mute'], ...(c.tag ? [' vlan ', [String(c.tag), 'val'] as [string, string]] : [' (sin etiqueta)']), c.vx ? `, ${c.s} > ${NIP[n === 'pve1' ? 'pve2' : 'pve1']}.4789: ` : `, ${c.s} > ${c.d}${PNUM[c.svc] ? '.' + PNUM[c.svc] : ''}: `, c.vx ? ['VXLAN', 'ok'] : c.svc === 'ping' ? 'ICMP echo request' : 'tcp')), ...(l.length ? [] : [M('(nada todavía: manda algo desde el Mapa y vuelve)')])]);
  }
  if (cmd === 'pvecm') { const u = cluster(N); return o([L('Name:             umcc'), L('Nodes:            ', [u ? '2' : '1', u ? 'ok' : 'err']), L('Quorate:          ', u ? ['Yes', 'ok'] : ['No', 'err']), ...(u ? [] : [M('(sin quórum, este nodo no deja cambiar ni mover nada)')])]); }
  if (cmd === 'pve-firewall') return o([L('Status: ', N.fw.dc ? ['enabled/running', 'ok'] : ['disabled/running', 'err'])]);
  if (cmd === 'pvesh') {
    if (a0 === 'set' && /sdn/.test(args[1] ?? '')) { if (!N.sdnNu) return o([M('(nada pendiente en SDN)')]); const e = pushSdn(); return e.length ? o(e.map(E), false) : o([L(['SDN aplicado en los dos nodos', 'ok'])]); }
    if (a0 === 'get') return o([M('vnet      zona      tipo     etiqueta'), ...N.sdn.vnets.map((v) => L([v.id.padEnd(10), 'key'], v.zone.padEnd(10), (zoneOf(N, v.zone)?.k ?? '').padEnd(9), String(v.tag || '')))]);
    return o([E('uso: pvesh get /cluster/sdn/vnets | pvesh set /cluster/sdn')], false);
  }
  if (cmd === 'ping' || cmd === 'curl' || cmd === 'nc') return send(n, cmd, args, o);
  return null;
}
function run(cmd: string, args: string[]): RunResult | null {
  const id = G.S.term;
  const o = (lines: Line[], ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
  if (cmd === 'help') return o(HELP[id === 'web' ? 'web' : 'pve'].map(([a, b]) => L(['  ' + a.padEnd(46), 'key'], [b, 'mute'])));
  if (id !== 'web') return pve(id as NodeId, cmd, args, o);
  const m = vm(G.S, 100);
  if (!m?.on) return o([E('web está apagada')], false);
  if (cmd === 'ip') {
    if (args.includes('route') || args.includes('r')) return o(m.nics.filter((x) => x.gw).map((x) => L('default via ', [x.gw, 'val'], ' dev eth0')));
    return gev.add('ip-a'), o(m.nics.flatMap((x, i) => [L(`${i + 2}: eth${i}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu ${x.mtu}`), x.ip ? L('    inet ', [x.ip, 'val'], ` scope global eth${i}`) : M('    (sin dirección)')]));
  }
  if (cmd === 'ping' || cmd === 'curl' || cmd === 'nc') return send('100', cmd, args, o);
  return null;
}
export function termPre(lineIn: string): RunResult | null {
  const w = lineIn.trim().split(/\s+/);
  if (isIos()) {
    const r = edit((N) => ios(N, lineIn));
    for (const e of r.ev) gev.add(e);
    if (r.ev.includes('cfg')) G.last = null;
    return res(w[0] ?? '', w.slice(1), [{ lines: conv(r.out), wait: 0 }], r.ok);
  }
  if (!w[0]) return null;
  const [cmd, ...args] = w[0] === 'sudo' ? w.slice(1) : w;
  return run(cmd, args) ?? res(cmd, args, [{ lines: [E(`${cmd}: orden no encontrada`), M('(escribe help)')], wait: 0 }], false);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
