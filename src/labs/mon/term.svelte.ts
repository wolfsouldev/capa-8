// Terminales del laboratorio de NTP, SNMP y syslog: el NOC (chronyc, snmpget/snmpwalk, los registros, tcpdump),
// Moodle (chronyc, logger), el switch y el router (una CLI tipo IOS con su modo de configuración) y un PC del aula.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { G, gev, D, setNtp, setLog, setAgent, log } from './store.svelte';
import { ask, find, mib, emit, setIf, trap, devByIp, clockOf, dateTs, hms, fmtOff, ntpSrc, iosConf, chronyConf, rsyslogConf, snmpdConf, sysTs, pri, realNow, SEV, IOS_SEV, FAC, NOC_IP, POOL_IP, PC_IP, type Dev, type Cred } from '../../engine/mon';
import { OTHERS } from './scene';

const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const one = (cmd: string, args: string[], lines: Line[], ok = true, wait = 0) => res(cmd, args, [{ lines, wait }], ok);
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);

export const TERMS = [
  { id: 'noc', name: 'NOC (sala de monitoreo)', ip: NOC_IP, user: 'root', host: 'noc' },
  { id: 'moodle', name: 'Servidor Moodle', ip: '10.34.1.10', user: 'root', host: 'moodle' },
  { id: 'sw-core', name: 'Switch central (IOS)', ip: '10.34.0.2', user: 'admin', host: 'sw-core' },
  { id: 'r-borde', name: 'Router de borde (IOS)', ip: '10.34.0.1', user: 'admin', host: 'r-borde' },
  { id: 'pc', name: 'PC del aula', ip: PC_IP, user: 'alumno', host: 'aula-pc' },
];
export const termOf = () => TERMS.find((t) => t.id === G.S.term) ?? TERMS[0];
export const isIos = () => G.S.term === 'sw-core' || G.S.term === 'r-borde';
const mode = $state({ cfg: false, dirty: false });
export const iosPrompt = () => `${D(G.S.term).sysName}${mode.cfg ? '(config)' : ''}#`;
/** al cambiar de terminal, se sale del modo configuración */
export function resetMode() {
  mode.cfg = false;
  mode.dirty = false;
}
export function termNet(): SimNet {
  const h = termOf();
  return new SimNet({
    hostname: h.host,
    user: h.user,
    iface: { name: 'eth0', kind: 'ether', mac: '52:54:00:34:00:' + h.ip.split('.')[3].padStart(2, '0').slice(-2), ip: h.ip, prefix: 16, up: true, carrier: true, mtu: 1500 },
    gw: '10.34.0.1',
    dns: ['10.34.0.53'],
    lan: [],
    internet: false,
    wan: [],
    zone: {},
  });
}
const help = (title: string, rows: [string, string][]) => one('help', [], [M(title), ...rows.map(([x, d]) => L([x.padEnd(48), 'key'], [d, 'mute']))]);

// ---------- la hora en Linux ----------
function linuxTime(d: Dev, cmd: string, args: string[]): RunResult | null {
  const a = args.join(' ');
  const S = G.S;
  if (cmd === 'date') {
    gev.add('cmd-date');
    return one(cmd, args, [L(dateTs(clockOf(S, d)))]);
  }
  if (cmd === 'timedatectl') {
    gev.add('cmd-timedatectl');
    const ms = clockOf(S, d);
    return one(cmd, args, [
      L(['               Local time: ', 'mute'], dateTs(ms).replace(/^(\w+) (\w+) +(\d+) (\S+) -05 (\d+)$/, '$1 $5-12-$3 $4 -05')),
      L(['           Universal time: ', 'mute'], `${hms(ms + 5 * 3600e3)} UTC`),
      L(['                Time zone: ', 'mute'], 'America/Havana (CST, -0500)'),
      L(['System clock synchronized: ', 'mute'], d.sync.ok ? ['yes', 'ok'] : ['no', 'err']),
      L(['              NTP service: ', 'mute'], d.ntp ? 'active' : ['inactive', 'err']),
    ]);
  }
  if (cmd === 'chronyc') {
    const src = ntpSrc(S, d);
    const name = d.ntp === POOL_IP ? POOL_IP : d.ntp;
    if (/^tracking/.test(a)) {
      gev.add('cmd-chronyc-tracking');
      if (d.sync.src === 'LOCAL')
        return one(cmd, args, [L(['Reference ID    : ', 'mute'], '7F7F0101 (LOCAL)'), L(['Stratum         : ', 'mute'], ['10', 'val']), L(['System time     : ', 'mute'], '0.000000000 seconds fast of NTP time'), L(['Leap status     : ', 'mute'], ['Normal', 'ok']), M('(sin fuente: da su propia hora, «local stratum 10». Todos de acuerdo, pero puede no ser la buena)')]);
      if (!d.ntp || !src.ok)
        return one(cmd, args, [L(['Reference ID    : ', 'mute'], '00000000 ()'), L(['Stratum         : ', 'mute'], ['0', 'err']), L(['System time     : ', 'mute'], '0.000000000 seconds fast of NTP time'), L(['Leap status     : ', 'mute'], ['Not synchronised', 'err']), M(`(${src.ok ? '' : src.why})`)]);
      return one(cmd, args, [
        L(['Reference ID    : ', 'mute'], `${name.split('.').map((x) => Number(x).toString(16).toUpperCase().padStart(2, '0')).join('')} (${name})`),
        L(['Stratum         : ', 'mute'], [String(d.sync.st), 'val']),
        L(['System time     : ', 'mute'], `${Math.abs(d.off).toFixed(9)} seconds ${d.off >= 0 ? 'fast' : 'slow'} of NTP time`),
        L(['Frequency       : ', 'mute'], `${(Math.abs(d.drift) * 11.57).toFixed(3)} ppm ${d.drift >= 0 ? 'fast' : 'slow'}`),
        L(['Leap status     : ', 'mute'], ['Normal', 'ok']),
      ]);
    }
    if (/^sources/.test(a)) {
      gev.add('cmd-chronyc-sources');
      if (!d.ntp) return one(cmd, args, [L('MS Name/IP address         Stratum Poll Reach LastRx Last sample'), L('==============================================================================='), M('(ninguna fuente configurada)')]);
      if (!src.ok) gev.add('chrony-unreach');
      const st = d.ntp === POOL_IP ? 2 : (devByIp(S, d.ntp)?.sync.st ?? 0);
      return one(cmd, args, [
        L('MS Name/IP address         Stratum Poll Reach LastRx Last sample'),
        L('==============================================================================='),
        src.ok ? L(['^* ', 'ok'], name.padEnd(24), `${String(st).padStart(4)}   6   377    35   ${(d.off * 1000 - (S.devs.find((x) => x.ip === d.ntp)?.off ?? 0) * 1000).toFixed(0).padStart(5)}us[ +12us] +/- 9ms`) : L(['^? ', 'err'], name.padEnd(24), '   0   6     0     -     +0ns[   +0ns] +/-    0ns'),
        ...(src.ok ? [] : [M(`(^? = no contesta: ${src.why})`)]),
      ]);
    }
    if (/^clients/.test(a)) {
      gev.add('cmd-chronyc-clients');
      if (d.id !== 'noc') return one(cmd, args, [M('(este equipo no da la hora a nadie)')]);
      const cl = S.devs.filter((x) => x.ntp === NOC_IP && x.on);
      return one(cmd, args, [L('Hostname                      NTP   Drop Int IntL Last'), L('========================================================'), ...cl.map((x) => L(x.sysName.padEnd(28), S.srv.allow ? ['  12      0', 'ok'] : ['   0     12', 'err'], '   6   -   22')), ...(cl.length && !S.srv.allow ? [M('(Drop: peticiones rechazadas. Falta «allow» en chrony.conf)')] : []), ...(cl.length ? [] : [M('(nadie le ha preguntado la hora)')])]);
    }
    if (/^makestep/.test(a)) return one(cmd, args, [L('200 OK')]);
    return one(cmd, args, [E(`Unrecognized command: ${a}`), M('Prueba: chronyc tracking, chronyc sources, chronyc clients')], false);
  }
  return null;
}
const cat = (cmd: string, args: string[], d: Dev): RunResult | null => {
  const f = args[0] ?? '';
  if (cmd !== 'cat') return null;
  if (/chrony/.test(f)) return one(cmd, args, chronyConf(G.S, d).map((x) => (x.startsWith('#') ? M(x) : L(x))));
  if (/rsyslog/.test(f)) return one(cmd, args, rsyslogConf(G.S, d).map((x) => (x.startsWith('#') ? M(x) : L(x))));
  if (/snmpd/.test(f)) return one(cmd, args, snmpdConf(d).map((x) => (x.startsWith('#') ? M(x) : L(x))));
  return one(cmd, args, [E(`cat: ${f || '?'}: No such file or directory`)], false);
};

// ---------- SNMP (net-snmp) ----------
function snmpArgs(args: string[]) {
  const c: Cred = { ver: 'v2c', comm: '', user: '', pass: '' };
  const rest: string[] = [];
  let ok = true;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const nx = () => args[++i] ?? '';
    if (a === '-v') c.ver = nx() === '3' ? 'v3' : 'v2c';
    else if (a === '-v2c' || a === '-v1') c.ver = 'v2c';
    else if (a === '-v3') c.ver = 'v3';
    else if (a === '-c') c.comm = nx();
    else if (a === '-u') c.user = nx();
    else if (a === '-A') c.pass = nx();
    else if (a === '-X') {
      const x = nx();
      if (!c.pass) c.pass = x;
    } else if (a === '-l' || a === '-a' || a === '-x' || a === '-On') {
      if (a !== '-On') nx();
    } else if (a.startsWith('-')) ok = false;
    else rest.push(a.replace(/^['"]|['"]$/g, ''));
  }
  return { c, host: rest[0], oids: rest.slice(1), ok };
}
const fmtRow = (r: [string, string, string, string]) => L([r[0], 'key'], ' = ', [r[2] + ': ', 'mute'], [r[3], 'val']);
function snmp(cmd: string, args: string[], from: string): RunResult {
  const { c, host, oids, ok } = snmpArgs(args);
  if (!ok || !host) return one(cmd, args, [E(`USAGE: ${cmd} [OPTIONS] AGENT OID${cmd === 'snmpset' ? ' TYPE VALUE' : ''}`), M(`Ejemplo: ${cmd} -v2c -c public 10.34.0.2 ${cmd === 'snmpset' ? 'sysName.0 s nuevo' : cmd === 'snmpwalk' ? 'ifDescr' : 'sysUpTime.0'}`)], false);
  if (c.ver === 'v2c' && !c.comm) return one(cmd, args, [E('No community name specified.')], false);
  if (c.ver === 'v3' && !c.user) return one(cmd, args, [E('No securityName specified.')], false);
  const d = devByIp(G.S, host) ?? (host === 'localhost' ? D('noc') : undefined);
  const write = cmd === 'snmpset';
  const r = ask(G.S, d, c, from, write);
  const who = from === PC_IP ? 'pc' : 'noc';
  gev.add('cmd-' + cmd);
  if (c.ver === 'v2c') {
    const w = G.S.wire;
    w.push({ id: ++G.S.seq, t: G.S.t, k: 'snmp', src: from, dst: host + ':161', text: `${write ? 'SetRequest' : 'GetRequest'} community=${c.comm} ${oids[0] ?? ''}`, secret: true });
    if (w.length > 80) w.splice(0, w.length - 80);
  }
  if (!r.ok) {
    gev.add(`${who}-${cmd}-fail`);
    if (r.err === 'timeout') return one(cmd, args, [E(`Timeout: No Response from ${host}.`), M(`(${r.why})`)], false, 900);
    if (r.err === 'user') return one(cmd, args, [E(`${cmd}: Unknown user name`)], false);
    return one(cmd, args, [E(`${cmd}: Authentication failure (incorrect password, community or key)`)], false);
  }
  const dv = d!;
  gev.add(`${who}-${cmd}-ok`);
  gev.add(`${who}-${cmd}-ok-${dv.id}`);
  if (write) {
    const [oid, type, ...vv] = oids;
    const val = vv.join(' ').replace(/^['"]|['"]$/g, '');
    if (!oid || !type || !val) return one(cmd, args, [E('snmpset: Missing type/value for variable')], false);
    const k = oid.replace(/^[A-Z0-9-]+::/, '');
    if (/^sysName(\.0)?$|^1\.3\.6\.1\.2\.1\.1\.5\.0$/.test(k)) {
      dv.sysName = val;
      gev.add('set-sysname');
      log('cfg', `snmpset desde ${from}: ${dv.name} se llama ahora «${val}»`, from === NOC_IP);
      return one(cmd, args, [fmtRow(['SNMPv2-MIB::sysName.0', '', 'STRING', val])]);
    }
    const m = k.match(/^(?:ifAdminStatus|1\.3\.6\.1\.2\.1\.2\.2\.1\.7)\.(\d+)$/);
    if (m) {
      const f = dv.ifs.find((x) => x.idx === Number(m[1]));
      if (!f) return one(cmd, args, [E(`Error in packet: (noSuchName) There is no such variable name in this MIB.`)], false);
      const up = val === '1' || val === 'up';
      setIf(G.S, dv, f.name, up);
      gev.add('set-ifadmin');
      if (!up) gev.add('set-ifdown');
      emit(G.S, dv.id, 'local7', 5, `%LINK-5-CHANGED: Interface ${f.name.replace('Gi', 'GigabitEthernet')}, changed state to ${up ? 'up' : 'administratively down'}`);
      trap(G.S, dv.id, up ? 'linkUp' : 'linkDown', `ifIndex=${f.idx} ifDescr=${f.name}`, up ? 5 : 3);
      log('cfg', `snmpset desde ${from}: ${dv.name} ${f.name} ${up ? 'encendido' : 'APAGADO'}`, from === NOC_IP);
      return one(cmd, args, [fmtRow([`IF-MIB::ifAdminStatus.${f.idx}`, '', 'INTEGER', up ? 'up(1)' : 'down(2)'])]);
    }
    return one(cmd, args, [E('Error in packet: (notWritable) That object does not support modification')], false);
  }
  if (cmd === 'snmpget') {
    if (!oids.length) return one(cmd, args, [E('Missing object name')], false);
    const out: Line[] = [];
    for (const o of oids) {
      const f = find(G.S, dv, o);
      if (f.exact) {
        out.push(fmtRow(f.rows[0]));
        gev.add('snmpget-' + f.rows[0][0].split('::')[1].replace(/\.\d+$/, ''));
      } else out.push(L([o, 'key'], ' = ', ['No Such Instance currently exists at this OID', 'err']));
    }
    return one(cmd, args, out, true, 300);
  }
  const base = oids[0];
  const rows = base ? find(G.S, dv, base).rows : mib(G.S, dv);
  if (base && !rows.length) return one(cmd, args, [L([base, 'key'], ' = ', ['No Such Object available on this agent at this OID', 'err'])], false);
  gev.add('snmpwalk-' + (base ?? 'all'));
  return one(cmd, args, rows.map(fmtRow), true, 400);
}

// ---------- NOC ----------
function wireLines(port: string) {
  const W = G.S.wire.filter((w) => !port || w.dst.includes(':' + port) || (port === '514' && w.k === 'lost'));
  return W.slice(-14).map((w) => {
    const ts = hms(clockOf({ ...G.S, t: w.t }, D('noc')));
    const proto = w.k === 'syslog' || w.k === 'lost' ? (w.dst.endsWith('tcp') ? 'TCP' : 'UDP') : 'UDP';
    return L([ts + '.' + String(w.id % 1000).padStart(6, '0') + ' ', 'mute'], `IP ${w.src} > ${w.dst.replace('/udp', '').replace('/tcp', '')}: ${proto}: `, [w.text.slice(0, 110), w.secret ? 'err' : w.k === 'lost' ? 'mute' : 'val']);
  });
}
function nocCmd(cmd: string, args: string[]): RunResult | null {
  const d = D('noc');
  const S = G.S;
  const a = args.join(' ');
  if (cmd === 'snmpget' || cmd === 'snmpwalk' || cmd === 'snmpset') return snmp(cmd, args, NOC_IP);
  if (cmd === 'ls' && /remote/.test(a)) return one(cmd, args, [L(OTHERS.map((id) => D(id).sysName + '.log').filter((f) => S.logs.some((l) => l.host + '.log' === f)).join('  ') || '(vacío)')]);
  if (cmd === 'tail' || cmd === 'grep') {
    const file = args.find((x) => x.startsWith('/')) ?? '';
    const m = file.match(/remote\/([\w.-]+)\.log/);
    const pat = cmd === 'grep' ? args.find((x) => !x.startsWith('-') && !x.startsWith('/'))?.replace(/^['"]|['"]$/g, '') : undefined;
    const n = Number(args[args.indexOf('-n') + 1]) || 12;
    let lines = S.logs.filter((l) => (!m || m[1] === '*' || l.host === m[1]) && (!pat || l.msg.toLowerCase().includes(pat.toLowerCase())));
    if (!file) return one(cmd, args, [E(`${cmd}: falta el fichero. Prueba: ${cmd === 'grep' ? 'grep password /var/log/remote/moodle.log' : 'tail /var/log/remote/sw-core.log'}`)], false);
    if (m && m[1] !== '*' && !S.logs.some((l) => l.host === m[1])) return one(cmd, args, [E(`${cmd}: cannot open '${file}' for reading: No such file or directory`), M('(no ha llegado nada de ese equipo)')], false);
    gev.add('cmd-' + cmd);
    gev.add('tail-remote');
    if (cmd === 'tail') lines = lines.slice(-n);
    return one(cmd, args, lines.length ? lines.map((l) => L([sysTs(l.dt) + ' ', 'mute'], [l.host + ' ', 'key'], [l.msg, l.sev <= 3 ? 'err' : l.sev === 4 ? 'val' : ''])) : [M('(nada)')]);
  }
  if (cmd === 'ss' || cmd === 'netstat') {
    gev.add('cmd-ss');
    return one(cmd, args, [
      L('Netid State  Local Address:Port  Process'),
      ...(d.ntp || S.srv.allow ? [L('udp   UNCONN 0.0.0.0:', ['123', 'val'], '         users:(("chronyd"))')] : []),
      ...(S.srv.udp ? [L('udp   UNCONN 0.0.0.0:', ['514', 'val'], '         users:(("rsyslogd"))')] : []),
      L('udp   UNCONN 0.0.0.0:', ['162', 'val'], '         users:(("snmptrapd"))'),
      ...(S.srv.tcp ? [L('tcp   LISTEN 0.0.0.0:', ['514', 'val'], '         users:(("rsyslogd"))')] : []),
    ]);
  }
  if (cmd === 'tcpdump') {
    const pi = args.indexOf('port');
    const port = pi >= 0 ? args[pi + 1] : '';
    gev.add('cmd-tcpdump');
    if (port) gev.add('tcpdump-' + port);
    const out = wireLines(port);
    if (out.some((l) => l.some((s) => s[1] === 'err'))) gev.add('tcpdump-secret');
    return res(cmd, args, [
      { lines: [M(`tcpdump: listening on eth0, link-type EN10MB (Ethernet)${port ? `, filtro: port ${port}` : ''}`)], wait: 300 },
      { lines: out.length ? out : [M('(nada todavía: provoca algo, sondea o sincroniza)')], wait: 500 },
      { lines: [M(`${out.length} packets captured`)], wait: 0 },
    ]);
  }
  if (cmd === 'systemctl') {
    if (/restart|reload/.test(a)) return one(cmd, args, [M('(reiniciado)')]);
    if (/status/.test(a)) return one(cmd, args, [L(['● ', 'ok'], `${args.at(-1)}.service`), L('     Active: ', ['active (running)', 'ok'])]);
  }
  if (cmd === 'help')
    return help('Órdenes en el NOC:', [
      ['date', 'la hora de este equipo'],
      ['chronyc tracking', '¿está en hora? ¿con qué stratum?'],
      ['chronyc sources', 'de dónde saca la hora'],
      ['chronyc clients', 'quién le pide la hora'],
      ['snmpget -v2c -c public 10.34.0.2 sysUpTime.0', 'un valor por SNMP'],
      ['snmpwalk -v2c -c public 10.34.0.2 ifDescr', 'recorrer un trozo de la MIB'],
      ['snmpwalk -v3 -l authPriv -u noc -a SHA -A clave -x AES -X clave 10.34.0.2', 'lo mismo, con SNMPv3'],
      ['tail /var/log/remote/sw-core.log', 'los registros que mandó un equipo'],
      ['grep password /var/log/remote/moodle.log', 'buscar en los registros'],
      ['tcpdump port 514', 'qué llega (123 NTP, 161 SNMP, 162 traps)'],
      ['ss -ulnp', 'qué puertos escucha'],
      ['cat /etc/chrony/chrony.conf', 'la configuración (también rsyslog)'],
    ]);
  return linuxTime(d, cmd, args) ?? cat(cmd, args, d);
}

// ---------- Moodle ----------
function moodleCmd(cmd: string, args: string[]): RunResult | null {
  const d = D('moodle');
  if (cmd === 'logger') {
    const pi = args.indexOf('-p');
    const [fac, sv] = (pi >= 0 ? args[pi + 1] : 'user.notice').split('.');
    const sev = SEV.indexOf(sv as (typeof SEV)[number]);
    const msg = args.filter((_, i) => i !== pi && i !== pi + 1).join(' ').replace(/^['"]|['"]$/g, '');
    if (sev < 0 || !(fac in FAC)) return one(cmd, args, [E(`logger: unknown priority name: ${pi >= 0 ? args[pi + 1] : ''}`), M('Ejemplo: logger -p auth.err "prueba"')], false);
    const r = emit(G.S, 'moodle', fac, sev, `root: ${msg || 'prueba'}`);
    gev.add('cmd-logger');
    gev.add('logger-' + r.fate);
    log('run', `logger en Moodle (${fac}.${SEV[sev]}): ${r.fate === 'ok' ? 'llega al NOC' : r.fate === 'local' ? 'se queda en Moodle' : r.why}`, r.fate === 'ok');
    return one(cmd, args, [M(`(<${pri(fac, sev)}> ${r.fate === 'ok' ? `enviado a ${d.log.host}` : r.fate === 'local' ? 'guardado solo en /var/log/syslog' : r.why})`)]);
  }
  if (cmd === 'tail' && /syslog|auth/.test(args.join(' '))) return one(cmd, args, d.buf.slice(-10).map((l) => L([sysTs(l.dt) + ' ', 'mute'], [l.host + ' ', 'key'], l.msg)));
  if (cmd === 'systemctl') return one(cmd, args, [M(/status/.test(args.join(' ')) ? `● ${args.at(-1)}.service: active (running)` : '(hecho)')]);
  if (cmd === 'help')
    return help('Órdenes en Moodle:', [
      ['date', 'la hora de este equipo'],
      ['timedatectl', '¿sincronizado?'],
      ['chronyc tracking', 'el estado de NTP'],
      ['logger -p auth.err "prueba"', 'escribir un registro (facility.gravedad)'],
      ['tail /var/log/syslog', 'los registros que tiene Moodle'],
      ['cat /etc/rsyslog.d/90-remoto.conf', 'adónde los manda'],
    ]);
  return linuxTime(d, cmd, args) ?? cat(cmd, args, d);
}

// ---------- el PC del aula ----------
function pcCmd(cmd: string, args: string[]): RunResult | null {
  if (cmd === 'snmpget' || cmd === 'snmpwalk' || cmd === 'snmpset') return snmp(cmd, args, PC_IP);
  if (cmd === 'date') return one(cmd, args, [L(dateTs(realNow(G.S) + 41e3))]);
  if (cmd === 'help')
    return help('Un PC cualquiera del aula, en la red del campus:', [
      ['snmpwalk -v2c -c public 10.34.0.2', '¿me contesta el switch?'],
      ['snmpget -v2c -c public 10.34.0.1 sysDescr.0', 'qué equipo es y qué versión lleva'],
      ['snmpset -v2c -c private 10.34.0.2 sysName.0 s pwned', 'cambiarle el nombre (si deja escribir)'],
      ['snmpset -v2c -c private 10.34.0.2 ifAdminStatus.24 i 2', 'apagar un puerto'],
    ]);
  return null;
}

// ---------- IOS ----------
const LV = (s: string) => {
  const n = Number(s);
  if (!Number.isNaN(n) && n >= 0 && n <= 7) return n;
  const i = IOS_SEV.findIndex((x) => x.startsWith(s));
  return i;
};
function ios(cmd: string, args: string[]): RunResult | null {
  const d = D(G.S.term);
  const S = G.S;
  const line = [cmd, ...args].join(' ');
  const out = (ls: Line[], ok = true) => one(cmd, args, ls, ok);
  const bad = () => out([E("% Invalid input detected at '^' marker.")], false);
  const done = () => {
    mode.dirty = true;
    return out([]);
  };
  if (/^(conf|configure)( t| terminal)?$/.test(line)) {
    if (mode.cfg) return bad();
    mode.cfg = true;
    gev.add('ios-conf');
    return out([L('Enter configuration commands, one per line.  End with CNTL/Z.')]);
  }
  if (line === 'end' || line === 'exit') {
    if (mode.cfg) {
      mode.cfg = false;
      if (mode.dirty) emit(S, d.id, 'local7', 5, '%SYS-5-CONFIG_I: Configured from console by admin on vty0 (10.34.0.10)');
      mode.dirty = false;
    }
    return out([]);
  }
  if (/^(wr|write)( mem| memory)?$|^copy run/.test(line)) return out([L('Building configuration...'), L(['[OK]', 'ok'])]);
  const sh = (mode.cfg && cmd === 'do' ? args.join(' ') : line).replace(/^sh(o|ow)? /, 'show ');
  if (sh.startsWith('show ')) {
    const w = sh.slice(5);
    if (/^clock/.test(w)) {
      gev.add('cmd-show-clock');
      const ms = clockOf(S, d);
      const x = new Date(ms);
      return out([L([d.sync.ok ? '' : '*', 'err'], `${hms(ms)}.${String(Math.floor(Math.abs(d.off * 1000)) % 1000).padStart(3, '0')} CST ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x.getUTCDay()]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getUTCMonth()]} ${x.getUTCDate()} ${x.getUTCFullYear()}`), ...(d.sync.ok ? [] : [M('(el * delante: la hora no es fiable, no viene de NTP)')])]);
    }
    if (/^ntp status/.test(w)) {
      gev.add('cmd-show-ntp');
      const s = ntpSrc(S, d);
      return out(d.sync.ok ? [L(['Clock is synchronized', 'ok'], `, stratum ${d.sync.st}, reference is ${d.ntp}`), L(`clock offset is ${(d.off * 1000).toFixed(4)} msec, root delay is 1.22 msec`)] : [L(['Clock is unsynchronized', 'err'], ', stratum 16, no reference clock'), ...(s.ok ? [] : [M(`(${s.why})`)])]);
    }
    if (/^ntp assoc/.test(w)) {
      gev.add('cmd-show-ntp');
      const s = ntpSrc(S, d);
      return out([L('  address         ref clock       st   when   poll reach  delay  offset   disp'), ...(d.ntp ? [L(s.ok ? ['*~', 'ok'] : [' ~', 'err'], d.ntp.padEnd(16), s.ok ? `${POOL_IP === d.ntp ? '.GPS.' : POOL_IP}       ${s.st - 1}     35     64   377  1.220   ${(d.off * 1000).toFixed(3)}  0.937` : '.INIT.          16      -     64     0  0.000   0.000 15937.')] : [M('(ninguna)')]), L(' * sys.peer, # selected, + candidate, - outlyer, x falseticker, ~ configured')]);
    }
    if (/^logging/.test(w)) {
      gev.add('cmd-show-logging');
      return out([
        L(`Syslog logging: enabled (0 messages dropped, 0 flushes, 0 overruns)`),
        L(`    Buffer logging:  level debugging, ${d.buf.length} messages logged`),
        L(`    Trap logging: level ${IOS_SEV[d.log.level]}, ${d.buf.filter((l) => l.sev <= d.log.level).length} message lines logged`),
        d.log.host ? L(`        Logging to ${d.log.host}  (${d.log.tcp ? 'tcp' : 'udp'} port 514, audit disabled,`) : M('        (no manda a ningún servidor)'),
        L(''),
        L('Log Buffer (8192 bytes):'),
        ...d.buf.slice(-8).map((l) => L([`*${sysTs(l.dt).replace(/ (\d\d:)/, ' $1')}: `, 'mute'], [l.msg, l.sev <= 3 ? 'err' : ''])),
      ]);
    }
    if (/^run/.test(w)) {
      gev.add('cmd-show-run');
      return out(iosConf(S, d).map((x) => (x === '!' ? M(x) : L(x))));
    }
    if (/^snmp/.test(w)) {
      gev.add('cmd-show-snmp');
      const a = d.snmp;
      return out(a.on ? [L(`SNMP agent enabled, version ${a.ver}`), ...(a.ver === 'v2c' ? [L(`Community: ${a.ro || '-'} (RO)${a.rw ? `, ${a.rw} (RW)` : ''}`)] : [L(`User: ${a.user} (auth SHA, priv AES)`)]), L(`Access list: ${a.acl || 'ninguna (contesta a cualquiera)'}`), L(`Traps to: ${a.trap || 'nadie'}`)] : [L('%SNMP agent not enabled')]);
    }
    if (/^(ip )?int/.test(w)) return out([L('Port      Status       Speed'), ...d.ifs.map((f) => L(f.name.padEnd(10), f.up ? ['connected  ', 'ok'] : ['disabled   ', 'err'], ` a-${f.speed}`))]);
    return bad();
  }
  if (cmd === 'clock' && args[0] === 'set' && !mode.cfg) {
    const m = args[1]?.match(/^(\d\d?):(\d\d):(\d\d)$/);
    if (!m) return out([E('% Incomplete command.'), M('Ejemplo: clock set 10:00:00 22 Dec 2026')], false);
    const want = (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000;
    const nowMs = clockOf(S, d);
    const day = nowMs - (nowMs % 864e5);
    d.off += (day + want - nowMs) / 1000;
    gev.add('cmd-clock-set');
    log('cfg', `${d.name}: hora puesta a mano (${args[1]}), ${fmtOff(d.off)} de la buena`, Math.abs(d.off) < 2);
    return out([]);
  }
  if (cmd === 'help' || cmd === '?')
    return help(`Router o switch con CLI tipo Cisco IOS. ${mode.cfg ? 'Estás en modo configuración.' : 'Para cambiar algo: configure terminal.'}`, [
      ['show clock', 'la hora de este equipo'],
      ['show ntp status', '¿sincronizado?'],
      ['show ntp associations', 'sus servidores NTP'],
      ['show logging', 'sus registros y adónde los manda'],
      ['show snmp', 'el agente SNMP'],
      ['show running-config', 'toda la configuración'],
      ['configure terminal', 'entrar en modo configuración'],
      ['  ntp server 10.34.0.10', 'pedir la hora al NOC'],
      ['  logging host 10.34.0.10', 'mandar los registros al NOC'],
      ['  logging trap warnings', 'hasta qué gravedad (0 a 7)'],
      ['  snmp-server community NOMBRE RO', 'community de solo lectura'],
      ['  no snmp-server community private', 'quitar una community'],
      ['  snmp-server host 10.34.0.10 version 2c NOMBRE', 'mandar traps al NOC'],
      ['  access-list 10 permit 10.34.0.10', 'que solo pregunte el NOC'],
      ['end', 'salir del modo configuración'],
    ]);
  if (!mode.cfg) {
    if (/^(no )?(ntp|logging|snmp-server|access-list)/.test(line)) return out([E("% Invalid input detected at '^' marker."), M('(eso es configuración: primero configure terminal)')], false);
    return null;
  }
  // ----- modo configuración -----
  let m: RegExpMatchArray | null;
  const ip = '(\\d{1,3}(?:\\.\\d{1,3}){3}|pool\\.ntp\\.org)';
  if ((m = line.match(new RegExp(`^ntp server ${ip}`)))) {
    setNtp(d.id, m[1]);
    gev.add('ios-ntp');
    return done();
  }
  if (/^no ntp server/.test(line)) {
    setNtp(d.id, '');
    return done();
  }
  if ((m = line.match(new RegExp(`^logging (?:host )?${ip}( transport tcp)?`)))) {
    setLog(d.id, m[1], d.log.level, !!m[2]);
    gev.add('ios-logging');
    return done();
  }
  if (/^no logging host/.test(line)) {
    setLog(d.id, '', d.log.level, false);
    return done();
  }
  if ((m = line.match(/^logging trap (\S+)$/))) {
    const lv = LV(m[1]);
    if (lv < 0) return bad();
    setLog(d.id, d.log.host, lv, d.log.tcp);
    gev.add('ios-trap-level');
    return done();
  }
  if ((m = line.match(/^snmp-server community (\S+) (RO|RW|ro|rw)(?: (\d+))?$/))) {
    const a = { ...d.snmp, on: true, ver: 'v2c' as const };
    if (m[2].toUpperCase() === 'RO') a.ro = m[1];
    else a.rw = m[1];
    setAgent(d.id, a);
    return done();
  }
  if ((m = line.match(/^no snmp-server community (\S+)/))) {
    const a = { ...d.snmp };
    if (a.ro === m[1]) a.ro = '';
    if (a.rw === m[1]) a.rw = '';
    if (!a.ro && !a.rw && a.ver === 'v2c') a.on = false;
    const e = a.on ? setAgent(d.id, a) : setAgent(d.id, { ...a, ro: '', rw: '' });
    if (e) return out([E('% ' + e)], false);
    gev.add('ios-no-comm');
    return done();
  }
  if ((m = line.match(/^snmp-server user (\S+) \S+ v3 auth sha (\S+)(?: priv aes(?: 128)? \S+)?/))) {
    const e = setAgent(d.id, { ...d.snmp, on: true, ver: 'v3', user: m[1], pass: m[2], ro: '', rw: '' });
    if (e) return out([E('% ' + e)], false);
    return done();
  }
  if (/^snmp-server group/.test(line) || /^snmp-server enable traps/.test(line)) return done();
  if ((m = line.match(/^snmp-server host (\d{1,3}(?:\.\d{1,3}){3})/))) {
    setAgent(d.id, { ...d.snmp, trap: m[1] });
    gev.add('ios-trap-host');
    return done();
  }
  if ((m = line.match(/^access-list \d+ permit (?:host )?(\d{1,3}(?:\.\d{1,3}){3})/))) {
    setAgent(d.id, { ...d.snmp, acl: m[1] });
    gev.add('ios-acl');
    return done();
  }
  if (/^no snmp-server$/.test(line)) {
    setAgent(d.id, { ...d.snmp, on: false });
    return done();
  }
  if (/^hostname /.test(line) || /^service timestamps/.test(line)) return done();
  return bad();
}

export function termPre(lineIn: string): RunResult | null {
  const [c0, ...a0] = lineIn.trim().split(/\s+/).filter(Boolean);
  if (!c0) return null;
  const cmd = c0 === 'sudo' ? a0[0] : c0;
  const args = c0 === 'sudo' ? a0.slice(1) : a0;
  const t = G.S.term;
  if (t === 'sw-core' || t === 'r-borde') return ios(cmd, args) ?? one(cmd, args, [E("% Invalid input detected at '^' marker."), M('(escribe help)')], false);
  return t === 'noc' ? nocCmd(cmd, args) : t === 'moodle' ? moodleCmd(cmd, args) : pcCmd(cmd, args);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
