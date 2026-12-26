// Terminales del laboratorio de Wi-Fi: el portátil de Ana, el servidor RADIUS y SW1 (Cisco).
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, edit, setCli } from './store.svelte';
import { connect, measure, RES, test } from './run.svelte';
import { APNAME, bandName, cli, DST, hear, link, rad, RAD, speed, type CliId, type Dst } from '../../engine/wlan';
import { ios, promptOf, type OLine } from '../../engine/swios';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const conv = (o: OLine[]) => o.map((x) => x.map(([t, k]) => (k ? [t, k] : [t])) as Line);
const plain = (s: string) => s.replace(/<[^>]+>/g, '');
export const TERMS = [
  { id: 'prof', name: 'Portátil de Ana', user: 'ana', host: 'portatil' },
  { id: 'radius', name: 'Servidor RADIUS', user: 'root', host: 'radius' },
  { id: 'sw1', name: 'SW1, el switch de los AP', user: 'admin', host: 'SW1' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isIos = () => G.S.term === 'sw1';
export const iosPrompt = () => promptOf(G.S);
export function termNet(): SimNet {
  const t = termOf();
  const ip = t.id === 'radius' ? RAD : (link(G.S, 'prof').ip ?? '169.254.24.51');
  return new SimNet({ hostname: t.host, user: t.user, iface: { name: t.id === 'prof' ? 'wlan0' : 'eth0', kind: 'ether', mac: '52:54:00:24:00:51', ip, prefix: 24, up: true, carrier: true, mtu: 1500 }, gw: ip.replace(/\d+$/, '1'), dns: [], lan: [], internet: false, wan: [], zone: {} });
}
const HELP: Record<string, [string, string][]> = {
  prof: [['nmcli dev wifi', 'las redes que se oyen desde aquí'], ['nmcli dev wifi connect RED password CLAVE', 'conectarse a una con clave'], ['iw dev wlan0 link', 'a qué AP estoy conectado, y con qué señal'], ['iw dev wlan0 scan', 'cada AP, con su canal'], ['ip a', 'mi dirección'], ['ping IP', ''], ['curl http://IP', 'pedir una web'], ['iperf3 -c 10.34.30.20', 'medir la velocidad']],
  radius: [['cat clients.conf', 'quién puede preguntar'], ['cat users', 'los usuarios y su VLAN'], ['radtest USUARIO CLAVE 127.0.0.1 0 testing123', 'probar un usuario sin la Wi-Fi'], ['tail radius.log', 'lo que ha pasado'], ['systemctl start freeradius', 'encenderlo (stop lo apaga)']],
};
/** lo que se oye en el aire desde un aparato: una línea por red y radio */
const scan = (id: CliId) => [
  ...hear(G.S, cli(G.S, id)).filter((n) => n.down >= -85).flatMap((n) => G.S.ssids.filter((s) => s.band === 'all' || s.band === n.band).map((s) => ({ name: s.name, ap: APNAME[n.ap], ch: rad(G.S.aps.find((a) => a.id === n.ap)!, n.band).ch, db: n.down, sec: { open: '--', wpa2: 'WPA2', wpa3: 'WPA3', ent: 'WPA3 802.1X' }[s.sec] }))),
  ...(G.S.evil.on ? [{ name: G.S.evil.ssid, ap: '¿?', ch: 11, db: -58, sec: { open: '--', wpa2: 'WPA2', wpa3: 'WPA3', ent: 'WPA3 802.1X' }[G.S.ssids.find((s) => s.name === G.S.evil.ssid)?.sec ?? 'open'] }] : []),
];
const bars = (d: number) => (d >= -57 ? '▂▄▆█' : d >= -67 ? '▂▄▆_' : d >= -75 ? '▂▄__' : '▂___');
function run(cmd: string, args: string[]): RunResult | null {
  const id = G.S.term;
  const o = (lines: Line[], ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
  if (cmd === 'help') return o(HELP[id].map(([a, b]) => L(['  ' + a.padEnd(46), 'key'], [b, 'mute'])));
  if (id === 'radius') {
    const R = G.S.rad;
    if (cmd === 'cat' || cmd === 'nano' || cmd === 'vim') {
      const f = args.join(' ');
      if (cmd !== 'cat') return o([M('Se edita en la vista Redes, en el apartado RADIUS.')]);
      if (/clients/.test(f)) return gev.add('cat-clients'), o(R.nas.length ? R.nas.flatMap((n) => [L([`client ${n.net} {`, 'key']), L(`    ipaddr = `, [n.net, 'val']), L(`    secret = `, [n.secret || '(vacío)', n.secret ? 'val' : 'err']), L('}')]) : [M('(vacío: nadie puede preguntar)')]);
      if (/users|authorize/.test(f)) return gev.add('cat-users'), o(R.users.flatMap((u) => [L([u.u || '(sin nombre)', 'key'], `  Cleartext-Password := "${u.p}"`), ...(u.vlan ? [L('      Tunnel-Type = VLAN,'), L('      Tunnel-Medium-Type = IEEE-802,'), L('      Tunnel-Private-Group-Id = ', [`"${u.vlan}"`, 'val'])] : [])]));
      if (/log/.test(f)) return log();
      return o([E(`cat: ${f || '(nada)'}: No such file or directory`), M('(hay clients.conf, users y radius.log)')], false);
    }
    if (cmd === 'tail' || cmd === 'journalctl') return log();
    if (cmd === 'radtest') {
      const u = R.users.find((x) => x.u === args[0]);
      if (args.length < 2) return o([E('radtest USUARIO CLAVE 127.0.0.1 0 testing123')], false);
      if (!R.on) return o([E('(0) No reply from server for ID 41 socket 3')], false);
      const ok = !!u && u.p === args[1];
      gev.add('radtest');
      gev.add(ok ? 'radtest-ok' : 'radtest-no');
      return o([L(`Sent Access-Request Id 41 to 127.0.0.1:1812`), ok ? L('Received ', ['Access-Accept', 'ok'], ' Id 41') : L('Received ', ['Access-Reject', 'err'], ' Id 41'), ...(ok && u!.vlan ? [L('    Tunnel-Private-Group-Id:0 = ', [`"${u!.vlan}"`, 'val'])] : [])], ok);
    }
    if (cmd === 'systemctl') {
      const on = args.some((a) => ['start', 'restart', 'enable'].includes(a));
      if (!on && !args.includes('stop')) return o([L(R.on ? ['● active (running)', 'ok'] : ['○ inactive (dead)', 'err'])]);
      edit((N) => (N.rad.on = on));
      return o([]);
    }
    if (cmd === 'ip') return o([L('2: eth0    inet ', [`${RAD}/24`, 'val'])]);
    return null;
    function log() {
      gev.add('rad-log');
      return o(G.S.rlog.length ? G.S.rlog.map((x) => L([x.t, x.ok ? 'ok' : 'err'])) : [M('(nada: ningún AP ha preguntado todavía)')]);
    }
  }
  const l = link(G.S, 'prof');
  if (cmd === 'nmcli') {
    const k = args.indexOf('connect');
    if (k < 0) {
      gev.add('scan');
      return o([M('SSID              SEÑAL    BARRAS  CANAL  SEGURIDAD'), ...scan('prof').map((x) => L([x.name.padEnd(18), 'val'], `${String(x.db).padEnd(9)}${bars(x.db).padEnd(8)}${String(x.ch).padEnd(7)}${x.sec}`))]);
    }
    const net = (args[k + 1] ?? '').replace(/^["']|["']$/g, '');
    const s = G.S.ssids.find((x) => x.name === net);
    if (!s) return o([E(`Error: No network with SSID '${net}' found.`)], false);
    if (s.sec === 'ent') return o([E('Error: 802.1X: hacen falta usuario y contraseña.'), M('(ponlos en la ficha del portátil)')], false);
    const p = args.indexOf('password');
    setCli('prof', { ssid: net, key: p > 0 ? (args[p + 1] ?? '') : '' });
    const r = connect('prof');
    return o(r.code === 'ok' ? [L(["Device 'wlan0' successfully activated.", 'ok'])] : [E(`Error: Connection activation failed: ${RES[r.code]}.`), M(`(${plain(r.why)})`)], r.code === 'ok');
  }
  if (cmd === 'iw') {
    if (args.includes('scan')) return gev.add('scan'), o(scan('prof').map((x) => L([x.ap.padEnd(5), 'key'], `canal ${String(x.ch).padEnd(4)} signal: ${x.db} dBm  SSID: `, [x.name, 'val'])));
    gev.add('iw-link');
    const s = speed(G.S, 'prof');
    return o(l.near && (l.code === 'ok' || l.code === 'dhcp') ? [L('Connected to ', [APNAME[l.near.ap], 'key'], ` (on wlan0, ${bandName(l.near.band)})`), L('    SSID: ', [cli(G.S, 'prof').ssid, 'val']), L('    signal: ', [`${l.near.down} dBm`, l.near.down >= -67 ? 'ok' : 'err']), ...(s ? [L(`    tx bitrate: ${s.phy} MBit/s`)] : [])] : [E('Not connected.'), M(`(${plain(l.why)})`)], l.code === 'ok' || l.code === 'dhcp');
  }
  if (cmd === 'ip') return gev.add('ip-a'), o([L('3: wlan0: <BROADCAST,MULTICAST,UP>'), l.ip ? L('    inet ', [`${l.ip}/24`, 'val'], ' scope global dynamic wlan0') : l.code === 'dhcp' ? L('    inet ', ['169.254.24.51/16', 'err'], ' scope link wlan0') : M('    (sin dirección)')]);
  if (cmd === 'iperf3') {
    measure('prof');
    const s = speed(G.S, 'prof');
    return o(s ? [L('[  5]   0.00-10.00  sec  ', [`${s.mbps} Mbits/sec`, 'ok'], '  receiver')] : [E('iperf3: error - unable to connect to server')], !!s);
  }
  if (cmd === 'ping' || cmd === 'curl') {
    const raw = (args.filter((a) => /\./.test(a)).at(-1) ?? '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const d = (Object.keys(DST).find((k) => DST[k].ip === raw || DST[k].t === raw) ?? (['alu', 'inv', 'imp'] as const).find((k) => link(G.S, k).ip === raw)) as Dst | undefined;
    if (!raw) return o([E(`${cmd}: falta el destino`)], false);
    if (!d) return o([L(`PING ${raw}`), E('3 packets transmitted, 0 received, 100% packet loss')], false);
    const r = test('prof', d, cmd === 'curl' ? 'http' : 'ping')!;
    if (cmd === 'curl') return o(r.ok ? [L(['HTTP/1.1 200 OK', 'ok'])] : [E('curl: (28) Connection timed out'), M(`(${plain(r.why)})`)], r.ok);
    return o([L(`PING ${raw} (${r.ip ?? raw}) 56(84) bytes of data.`), ...(r.ok ? [1, 2, 3].map((i) => L('64 bytes from ', [r.ip ?? raw, 'val'], `: icmp_seq=${i} ttl=${d === 'web' ? 56 : r.ip?.split('.')[2] === String(l.vlan) ? 64 : 63} time=${(d === 'web' ? 24.1 : 3.2) + i * 0.4} ms`)) : []), L([`3 packets transmitted, ${r.ok ? '3 received, 0%' : '0 received, 100%'} packet loss`, r.ok ? 'ok' : 'err']), ...(r.ok ? [] : [M(`(${plain(r.why)})`)])], r.ok);
  }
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
