// Terminales del laboratorio: el servidor con Docker, tu PC y el interior de cada contenedor.
import { SimNet } from '../../engine/term/net';
import type { RunResult, Line, Chunk } from '../../engine/term/shell';
import { addNet, compose, delNet, edit, G, gev, kill, plug, power, runCt } from './store.svelte';
import { test } from './run.svelte';
import { brName, byName, call, cid, ct, duText, full, GW, HIP, IMGS, imgOf, isDef, mac, natText, net, nid, okCidr, okIp, OUT, parsePub, PCIP, pubNet, resolve, veth, type Ct, type Pub, type Res } from '../../engine/dk';
import { PROJ } from '../../engine/dkyml';

type O = (l: Line[], ok?: boolean) => RunResult;
const L = (...segs: (string | [string, string?])[]): Line => segs.map((s) => (typeof s === 'string' ? [s] : s)) as Line;
const res = (cmd: string, args: string[], chunks: Chunk[], ok = true): RunResult => ({ cmd, args, chunks, ok });
const E = (t: string): Line => L([t, 'err']);
const M = (t: string): Line => L([t, 'mute']);
const plain = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
export const terms = () => [{ id: 'srv', name: 'El servidor', user: 'root', host: 'srv' }, { id: 'pc', name: 'Tu PC', user: 'ana', host: 'aula' }, ...G.S.cts.filter((c) => c.on).map((c) => ({ id: c.id, name: `dentro de ${c.id}`, user: 'root', host: cid(c) }))];
export const termOf = () => terms().find((t) => t.id === G.S.term) ?? terms()[0];
export function termNet(): SimNet {
  const t = termOf();
  const c = ct(G.S, t.id);
  const ip = c ? c.nets[0]?.ip || HIP : t.id === 'pc' ? PCIP : HIP;
  return new SimNet({ hostname: t.host, user: t.user, iface: { name: c ? 'eth0' : 'ens18', kind: 'ether', mac: '02:42:ac:11:00:02', ip, prefix: 24, up: true, carrier: true, mtu: 1500 }, gw: ip.replace(/\d+$/, '1'), dns: [], lan: [], internet: false, wan: [], zone: {} });
}
const HELP: Record<string, [string, string][]> = {
  srv: [
    ['docker ps -a', 'los contenedores'], ['docker run -d --name web -p 8080:80 nginx', 'crear uno'], ['docker stop | start | rm -f web', 'parar, arrancar, borrar'], ['docker logs api', 'qué dice'], ['docker port web', 'qué publica'], ['docker inspect web', 'sus redes'], ['docker exec web ping bd', 'hacer algo desde dentro'],
    ['docker network ls | inspect | create | rm', 'las redes'], ['docker network connect tienda web', 'enchufarlo a otra red'], ['docker compose up -d | ps | down', 'el proyecto entero'],
    ['ip -br a', 'los bridges y los cables (veth)'], ['ip route', 'por dónde va cada red'], ['ss -ltnp', 'quién escucha en el servidor'], ['iptables -t nat -S', 'las reglas de NAT'], ['iptables -S DOCKER-USER', 'tus reglas para contenedores'], ['iptables -A DOCKER-USER -i ens18 -s 10.34.10.0/24 -j RETURN', 'añadir una'], ['ufw status | allow 80', 'el cortafuegos del servidor'], ['tcpdump -ni docker0', 'lo último que ha pasado'], ['curl http://localhost:8080', 'probar'],
  ],
  in: [['ip a', 'mis direcciones'], ['ip route', 'mi salida'], ['cat /etc/resolv.conf', 'a qué DNS pregunto'], ['getent hosts bd', 'quién es bd'], ['ping bd', 'probar'], ['curl http://api:3000', 'pedir una web'], ['nc -zv bd 5432', 'probar un puerto']],
  pc: [['curl http://10.34.30.20:8080', 'abrir la web'], ['ping 10.34.30.20', 'probar'], ['nc -zv 10.34.30.20 5432', 'probar un puerto'], ['ip route', 'mi salida']],
};
/** el destino, como lo llama el resto del laboratorio */
function target(me: string, h: string, port: number): string | null {
  const S = G.S;
  if (h === 'localhost' || h === '127.0.0.1') return `l:${port}`;
  if (h === HIP || h === 'srv') return port ? `h:${port}` : 'srv';
  const o = Object.keys(OUT).find((k) => OUT[k] === h);
  if (o) return o;
  const c = byName(S, h);
  if (c) return `n:${c.id}`;
  const t = S.cts.find((x) => x.nets.some((a) => a.ip === h));
  return t && !(ct(S, me)?.nets.some((a) => a.ip === h)) ? `i:${t.id}` : null;
}
function send(me: string, cmd: string, args: string[], o: O): RunResult {
  const ps = args.filter((a) => !a.startsWith('-'));
  const url = (ps[0] ?? '').replace(/^https?:\/\//, '');
  const raw = url.replace(/[:/].*$/, '');
  if (!raw) return o([E(`${cmd}: falta el destino`)], false);
  const port = cmd === 'nc' ? +(ps[1] ?? 0) : cmd === 'curl' ? +(/^[^:/]+:(\d+)/.exec(url)?.[1] ?? 80) : 0;
  if (cmd === 'nc' && !port) return o([E('uso: nc -zv bd 5432')], false);
  const t = target(me, raw, port);
  const r: Res | null = t && t !== me ? test(me, t, port ? 'tcp' : 'ping', port) : call(G.S, me, raw, port);
  if (!r) return o([L('64 bytes from ', [raw, 'val'], ': icmp_seq=1 ttl=64 time=0.03 ms')]);
  const why = M(`(${plain(r.why)})`);
  if (r.code === 'name') return o([E(cmd === 'ping' ? `ping: bad address '${raw}'` : cmd === 'curl' ? `curl: (6) Could not resolve host: ${raw}` : `nc: getaddrinfo for host "${raw}" port ${port}: Name or service not known`), why], false);
  const rst = ['noport', 'wrongport', 'bind', 'lo', 'closed', 'pub127'].includes(r.code);
  if (cmd === 'curl') return o(r.ok ? [L(['HTTP/1.1 200 OK', 'ok']), L(`Server: ${plain(raw)}:${port}`)] : r.code === 'app' ? [E(`HTTP/1.1 ${/502/.test(r.why) ? '502 Bad Gateway' : '500 Internal Server Error'}`), why] : [E(rst ? `curl: (7) Failed to connect to ${raw} port ${port}: Connection refused` : `curl: (28) Failed to connect to ${raw} port ${port}: Connection timed out`), why], r.ok);
  if (cmd === 'nc') return o(r.ok || r.code === 'app' ? [L('Connection to ', [raw, 'val'], ` ${port} port [tcp/*] `, ['succeeded!', 'ok'])] : [E(`nc: connect to ${raw} port ${port} (tcp) failed: ${rst ? 'Connection refused' : 'Connection timed out'}`), why], r.ok);
  return o([L(`PING ${raw}: 56 data bytes`), ...(r.ok ? [0, 1, 2].map((i) => L(`64 bytes from `, [resolve(G.S, me, raw).ip || raw, 'val'], `: seq=${i} ttl=${r.st.some((s) => s.p === 'inet') ? 54 : 64} time=${((r.st.some((s) => s.p === 'inet') ? 22 : 0.1) + i * 0.03).toFixed(2)} ms`)) : []), L([`3 packets transmitted, ${r.ok ? 3 : 0} received, ${r.ok ? 0 : 100}% packet loss`, r.ok ? 'ok' : 'err']), ...(r.ok ? [] : [why])], r.ok);
}
const err = (e: [string, string] | null, o: O, good: Line[] = []) => (e ? o([E(`Error response from daemon: ${e[0]}`), M(`(${e[1]})`)], false) : o(good));
const ago = (c: Ct) => (c.on ? 'Up 2 minutes' : 'Exited (0)');
const pubLs = (c: Ct) => (c.on && c.mode === 'net' ? (pubNet(G.S, c) ? c.pub.map((p) => `${p.ip || '0.0.0.0'}:${p.h}->${p.c}/tcp`) : []) : []);
const table = (rows: string[][]): Line[] => { const w = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)) + 3); return rows.map((r, j) => (j ? L(...r.map((x, i) => (i ? x.padEnd(w[i]) : ([x.padEnd(w[i]), 'key'] as [string, string])))) : M(r.map((x, i) => x.padEnd(w[i])).join('')))); };
function runCmd(a: string[], o: O): RunResult {
  let id = '', nw = '', env = '', i = 0, lo = false;
  const pub: Pub[] = [];
  const NEED = ['--name', '--network', '--net', '-p', '--publish', '-e', '--env', '--restart', '-v', '--volume', '--hostname', '-h'];
  const E2 = (t: string) => o([E(t)], false);
  for (; i < a.length && a[i].startsWith('-'); i++) {
    let k = a[i], v = '';
    if (k.startsWith('--') && k.includes('=')) [k, v] = [k.slice(0, k.indexOf('=')), k.slice(k.indexOf('=') + 1)];
    else if (NEED.includes(k)) v = a[++i] ?? '';
    if (k === '--name') id = v;
    else if (k === '--network' || k === '--net') nw = v;
    else if (k === '-p' || k === '--publish') { const p = parsePub(v); if (!p) return E2(`invalid containerPort: ${v}. Se escribe -p 8080:80`); pub.push(p); }
    else if (k === '-e' || k === '--env') { if (v === 'HOST=127.0.0.1') lo = true; else env = v.slice(v.indexOf('=') + 1); }
    else if (!NEED.includes(k) && !/^(-[ditP]+|--rm|--detach|--interactive|--tty)$/.test(k)) return E2(`unknown flag: ${k}`);
  }
  const img = imgOf(a[i] ?? '');
  if (!img) return E2(a[i] ? `Unable to find image '${a[i]}'. Aquí hay: ${Object.keys(IMGS).join(', ')}` : '"docker run" requires at least 1 argument. Falta la imagen');
  if (G.S.cts.length > 6) return E2('En el mapa caben siete contenedores: borra alguno');
  id ||= ['listo_turing', 'feliz_lovelace', 'sabio_cerf', 'veloz_perlman', 'noble_postel', 'bravo_kahn', 'calmo_metcalfe'].find((x) => !ct(G.S, x))!;
  const mode = nw === 'host' || nw === 'none' ? nw : 'net';
  const e = runCt({ id, img, mode, nets: mode === 'net' ? [nw || 'bridge'] : [], pub: mode === 'net' ? pub : [], env, lo });
  const c = ct(G.S, id);
  return err(e, o, [...(mode === 'host' && pub.length ? [M('WARNING: Published ports are discarded when using host network mode')] : []), L(c ? cid(c) : '')]);
}
function docker(a: string[], o: O): RunResult {
  const S = G.S;
  const [sub, ...r] = a[0] === 'container' ? a.slice(1) : a;
  const who = (x?: string) => byName(S, x ?? '') ?? S.cts.find((c) => !!x && x.length > 2 && cid(c).startsWith(x));
  const miss = (x?: string) => o([E(x ? `Error response from daemon: No such container: ${x}` : `"docker ${sub}" requires at least 1 argument`)], false);
  if (sub === 'ps' || sub === 'ls') {
    gev.add('docker-ps');
    const all = r.some((x) => /^(-a|--all|-qa|-aq)$/.test(x));
    return o(table([['CONTAINER ID', 'IMAGE', 'STATUS', 'PORTS', 'NAMES'], ...S.cts.filter((c) => all || c.on).map((c) => [cid(c), IMGS[c.img].img, ago(c), pubLs(c).join(', ') || (c.on && IMGS[c.img].port && c.mode === 'net' ? `${IMGS[c.img].port}/tcp` : ''), full(c)])]));
  }
  if (sub === 'run') return runCmd(r, o);
  if (sub === 'stop' || sub === 'start' || sub === 'restart' || sub === 'rm' || sub === 'kill') {
    const ids = r.filter((x) => !x.startsWith('-'));
    if (!ids.length) return miss();
    const out: Line[] = [];
    for (const x of ids) {
      const c = who(x);
      if (!c) return miss(x);
      if (sub === 'rm' && c.on && !r.some((q) => /^(-f|--force)$/.test(q))) return o([E(`cannot remove container "${full(c)}": container is running: stop the container before removing or force remove`)], false);
      const e = sub === 'rm' ? kill(c.id) : sub === 'restart' ? (power(c.id, false), power(c.id, true)) : power(c.id, sub === 'start');
      if (e) return err(e, o);
      out.push(L(x));
    }
    return o(out);
  }
  if (sub === 'port') { const c = who(r[0]); if (!c) return miss(r[0]); gev.add('docker-port'); return o(pubLs(c).length ? c.pub.map((p) => L([`${p.c}/tcp`, 'key'], ' -> ', [`${p.ip || '0.0.0.0'}:${p.h}`, 'val'])) : [M('(no publica nada)')]); }
  if (sub === 'logs') {
    const c = who(r.find((x) => !x.startsWith('-')));
    if (!c) return miss(r[0]);
    gev.add('logs-' + c.id);
    const I = IMGS[c.img];
    if (!c.on) return o([M('(parado)')]);
    const out: Line[] = I.port ? [L(`${I.what}: escuchando en ${c.lo ? '127.0.0.1' : '0.0.0.0'}:${I.port}`)] : [M('(no dice nada)')];
    if (c.env && I.dp) { const [h, p] = c.env.split(':'); const x = call(S, c.id, h, +(p || I.dp)); out.push(x.ok ? L([`conectado con ${c.env}`, 'ok']) : E(x.code === 'name' ? `getaddrinfo ENOTFOUND ${h}` : `connect ${['lo', 'wrongport', 'bind', 'noport'].includes(x.code) ? 'ECONNREFUSED' : 'ETIMEDOUT'} ${resolve(S, c.id, h).ip}:${p || I.dp}`)); }
    return o(out);
  }
  if (sub === 'inspect') {
    const c = who(r.find((x) => !x.startsWith('-')));
    if (!c) return miss(r[0]);
    gev.add('inspect'); gev.add('inspect-' + c.id);
    return o([L(['Name', 'key'], `: /${full(c)}`), L(['State', 'key'], ': ', [c.on ? 'running' : 'exited', c.on ? 'ok' : 'err']), L(['NetworkMode', 'key'], `: ${c.mode === 'net' ? (c.nets[0]?.net ?? 'none') : c.mode}`), ...(c.env ? [L(['Env', 'key'], `: ${IMGS[c.img].env}=${c.env}`)] : []), L(['Networks', 'key'], ':'), ...c.nets.flatMap((a) => [L(`  ${a.net}:`), L('    IPAddress: ', [a.ip || '(ninguna: está parado)', 'val']), L(`    Gateway: ${net(S, a.net)?.gw}`), ...(isDef(a.net) ? [] : [L('    DNSNames: ', [c.id, 'val'], `, ${cid(c)}`)])]), M('(resumido: el de verdad es un JSON muy largo)')]);
  }
  if (sub === 'exec') {
    const w = r.filter((x, i) => !(x.startsWith('-') && r.slice(0, i).every((y) => y.startsWith('-'))));
    const c = who(w[0]);
    if (!c) return miss(w[0]);
    if (!c.on) return o([E(`Error response from daemon: container ${cid(c)} is not running`)], false);
    if (!w[1]) return o([E('"docker exec" requires at least 2 arguments')], false);
    gev.add('exec');
    if (/^(sh|bash|ash)$/.test(w[1])) { gev.add('exec-sh'); return o([M(`(para quedarte dentro, elige «dentro de ${c.id}» arriba, en «Terminal de»)`)]); }
    return inside(c.id, w[1], w.slice(2), o) ?? o([E(`OCI runtime exec failed: exec: "${w[1]}": executable file not found in $PATH`)], false);
  }
  if (sub === 'network') return network(r, o);
  if (sub === 'compose') {
    const w = r.find((x) => !x.startsWith('-'));
    if (w === 'up' || w === 'down') { const x = compose(w === 'up'); return o([...x.out.map(([t, k]) => L([` ${k === 'ok' ? '✔' : '✘'} ${t}`, k])), ...(w === 'up' && !r.includes('-d') && x.ok ? [M('(sin -d, la terminal se quedaría enseñando los registros)')] : [])], x.ok); }
    if (w === 'ps') return o(table([['NAME', 'IMAGE', 'SERVICE', 'STATUS', 'PORTS'], ...S.cts.filter((c) => c.proj === PROJ).map((c) => [full(c), IMGS[c.img].img, c.id, ago(c), pubLs(c).join(', ')])]));
    if (w === 'config') return o(S.yml.split('\n').map((l) => L(l)));
    return o([E('uso: docker compose up -d | down | ps | config')], false);
  }
  return o([E(`docker: '${sub ?? ''}' is not a docker command.`), M('(escribe help)')], false);
}
function network(a: string[], o: O): RunResult {
  const S = G.S;
  const [s, ...r] = a;
  const ps = r.filter((x) => !x.startsWith('-'));
  if (s === 'ls' || s === 'list') return gev.add('net-ls'), o(table([['NETWORK ID', 'NAME', 'DRIVER', 'SCOPE'], ...S.nets.map((n) => [nid(n), n.id, n.drv, 'local']), [nid({ id: 'host' }), 'host', 'host', 'local'], [nid({ id: 'none' }), 'none', 'null', 'local']]));
  if (s === 'inspect') {
    const n = net(S, ps[0] ?? '');
    if (!n) return o([E(`Error response from daemon: network ${ps[0] ?? ''} not found`)], false);
    gev.add('net-inspect'); gev.add('net-inspect-' + n.id);
    return o([L(['Name', 'key'], `: ${n.id}`), L(['Driver', 'key'], `: ${n.drv}`), L(['Subnet', 'key'], ': ', [n.sub, 'val']), L(['Gateway', 'key'], ': ', [n.gw, 'val']), L(['Internal', 'key'], `: ${n.internal}`), L(['Containers', 'key'], ':'), ...S.cts.filter((c) => c.on).flatMap((c) => c.nets.filter((x) => x.net === n.id).map((x) => L(`  ${full(c).padEnd(16)} `, [x.ip, 'val'])))]);
  }
  if (s === 'create') {
    const q: Parameters<typeof addNet>[0] = { id: '' };
    for (let i = 0; i < r.length; i++) {
      let k = r[i], v = '';
      if (!k.startsWith('-')) { q.id = k; continue; }
      if (k.includes('=') && k.startsWith('--')) [k, v] = [k.slice(0, k.indexOf('=')), k.slice(k.indexOf('=') + 1)];
      else if (k !== '--internal') v = r[++i] ?? '';
      if (k === '--internal') q.internal = v !== 'false';
      else if (k === '-d' || k === '--driver') { if (v !== 'bridge' && v !== 'macvlan') return o([E(`Error response from daemon: could not find plugin ${v}. Aquí hay bridge y macvlan`)], false); q.drv = v; }
      else if (k === '--subnet') q.sub = v;
      else if (k === '--ip-range') q.range = v;
      else if (k === '-o' || k === '--opt') { if (v.startsWith('parent=') && v !== 'parent=ens18') return o([E(`Error response from daemon: invalid subinterface: ${v.slice(7)} no existe. La tarjeta es ens18`)], false); }
      else if (k !== '--gateway') return o([E(`unknown flag: ${k}`)], false);
    }
    if (!q.id) return o([E('"docker network create" requires exactly 1 argument. Falta el nombre')], false);
    if (S.nets.length > 4) return o([E('En el mapa caben cinco redes: borra alguna')], false);
    const e = addNet(q);
    return err(e, o, [L(nid({ id: q.id }))]);
  }
  if (s === 'rm' || s === 'remove') return ps[0] ? err(delNet(ps[0]), o, [L(ps[0])]) : o([E('falta el nombre de la red')], false);
  if (s === 'prune') { const gone = S.nets.filter((n) => !isDef(n.id) && !S.cts.some((c) => c.nets.some((x) => x.net === n.id))); for (const n of gone) delNet(n.id); return o(gone.length ? [L('Deleted Networks:'), ...gone.map((n) => L(n.id))] : []); }
  if (s === 'connect' || s === 'disconnect') { const c = byName(S, ps[1] ?? ''); return ps[1] ? err(plug(ps[0], c?.id ?? ps[1], s === 'connect'), o) : o([E(`uso: docker network ${s} RED CONTENEDOR`)], false); }
  return o([E('uso: docker network ls | inspect | create | rm | connect | disconnect | prune')], false);
}
function iptables(a: string[], o: O): RunResult {
  const nat = a.includes('nat');
  const w = a.filter((x, i) => x !== '-t' && a[i - 1] !== '-t' && !/^-?-?(n|v|line-numbers)$/.test(x) && x !== '-nv' && x !== '-vn');
  const op = w[0]?.replace(/^-(L|S)[nv]+$/, '-$1');
  const col = (l: string) => { const [, x, y] = /^(-A \S+)(.*)$/.exec(l)!; return L([x, 'key'], y); };
  if (nat) return gev.add('ipt-nat'), o(natText(G.S).map(col));
  if (op === '-S' || op === '-L') { gev.add('ipt-du'); const t = duText(G.S); return o(t.length ? t.map(col) : [L(['-N DOCKER-USER', 'key']), M('(vacía: no filtra nada)')]); }
  if (w[1] !== 'DOCKER-USER') return o([E('en este laboratorio solo se tocan las reglas de DOCKER-USER'), M('(las demás las escribe Docker, y las volvería a poner)')], false);
  if (op === '-F') return edit((S) => void (S.du = [])), o([]);
  if (op === '-D') { const i = +(w[2] ?? 0) - 1; if (!G.S.du[i]) return o([E('iptables: Index of deletion too big.')], false); return edit((S) => void S.du.splice(i, 1)), o([]); }
  if (op !== '-A' && op !== '-I') return o([E('uso: iptables -A DOCKER-USER -i ens18 -s 10.34.10.0/24 -j RETURN')], false);
  let src = '', port = 0, act = '', not = false;
  for (let i = 2; i < w.length; i++) {
    const v = w[i + 1] ?? '';
    if (w[i] === '!') { not = true; continue; }
    if (w[i] === '-s') { src = v; i++; }
    else if (w[i] === '--ctorigdstport') { port = +v; i++; }
    else if (w[i] === '--dport') return o([E('aquí el DNAT ya ha pasado: --dport sería el puerto de dentro'), M('(usa -m conntrack --ctorigdstport 8080, que es el de fuera)')], false);
    else if (w[i] === '-j') { act = v; i++; }
    else if (['-i', '-p', '-m', '--ctstate', '--ctdir'].includes(w[i])) i++;
    else if (/^\d+$/.test(w[i]) && i === 2) continue;
    else return o([E(`iptables: unknown option "${w[i]}"`)], false);
  }
  if (a.includes('--ctstate')) return o([M('(esa línea ya la pone el laboratorio)')]);
  if (!['DROP', 'REJECT', 'RETURN', 'ACCEPT'].includes(act)) return o([E('iptables: falta -j DROP o -j RETURN')], false);
  if (src && !okIp(src) && !okCidr(src)) return o([E(`iptables: host/network \`${src}' not found`)], false);
  const A = act === 'DROP' || act === 'REJECT' ? 'DROP' : 'RETURN';
  const rs = not ? [{ src, port, act: A === 'DROP' ? 'RETURN' : 'DROP' } as const, { src: '', port, act: A } as const] : [{ src, port, act: A } as const];
  edit((S) => void (S.du = op === '-I' ? [...rs, ...S.du] : [...S.du, ...rs]));
  gev.add('du-edit');
  G.last = null;
  return o([]);
}
function srv(cmd: string, args: string[], o: O): RunResult | null {
  const S = G.S;
  const a0 = args[0] ?? '';
  if (cmd === 'docker') return docker(args, o);
  if (cmd === 'docker-compose') return docker(['compose', ...args], o);
  if (cmd === 'iptables') return iptables(args, o);
  if (cmd === 'ufw') {
    const p = +(args.at(-1) ?? '').split('/')[0];
    if (a0 === 'status') return gev.add('ufw-status'), o(S.ufw.on ? [L('Status: ', ['active', 'ok']), M('To                         Action      From'), ...S.ufw.allow.map((x) => L([`${x}/tcp`.padEnd(27), 'key'], 'ALLOW       Anywhere'))] : [L('Status: ', ['inactive', 'err'])]);
    if (a0 === 'enable' || a0 === 'disable') return edit((X) => void (X.ufw.on = a0 === 'enable')), gev.add(a0 === 'enable' ? 'ufw-on' : 'ufw-off'), o([L(a0 === 'enable' ? 'Firewall is active and enabled on system startup' : 'Firewall stopped and disabled on system startup')]);
    if (['allow', 'deny', 'delete'].includes(a0) && p > 0) return edit((X) => void (X.ufw.allow = a0 === 'allow' ? [...new Set([...X.ufw.allow, p])] : X.ufw.allow.filter((x) => x !== p))), gev.add('ufw-allow'), o([L(a0 === 'allow' ? 'Rule added' : 'Rule updated')]);
    return o([E('uso: ufw status | enable | disable | allow 80 | deny 80')], false);
  }
  if (cmd === 'ss' || cmd === 'netstat') {
    gev.add('ss');
    const row = (ip: string, p: number, w: string) => L([`LISTEN  ${`${ip}:${p}`.padEnd(24)}`, 'key'], w);
    return o([M('State   Local Address:Port      Process'), row('0.0.0.0', 22, 'sshd'), ...S.cts.filter((c) => c.on).flatMap((c) => (c.mode === 'host' && IMGS[c.img].port ? [row(c.lo ? '127.0.0.1' : '0.0.0.0', IMGS[c.img].port, `${c.img} (${c.id}, en modo host)`)] : c.mode === 'net' && pubNet(S, c) ? c.pub.map((p) => row(p.ip || '0.0.0.0', p.h, `docker-proxy (${c.id})`)) : []))]);
  }
  if (cmd === 'tcpdump') {
    const i = args.find((x) => /^(docker0|ens18|any|br-\w+)$/.test(x));
    if (!i) return o([E('uso: tcpdump -ni docker0 | ens18 | any')], false);
    gev.add('tcpdump'); gev.add('tcpdump-' + i);
    const l = S.cap.filter((c) => i === 'any' || c.i === i).slice(-8);
    return o([M(`listening on ${i}, link-type EN10MB (Ethernet)`), ...l.map((c, k) => L(`10:24:0${k}.1${k}2 `, ...(i === 'any' ? [[c.i.padEnd(16), 'mute'] as [string, string]] : []), 'IP ', [c.s, 'val'], ' > ', [c.d.replace(':', '.'), 'val'], c.d.includes(':') ? ': tcp' : ': ICMP echo request')), ...(l.length ? [] : [M('(nada todavía: manda algo y vuelve)')])]);
  }
  if (cmd === 'cat') {
    if (/daemon\.json/.test(a0)) return o(S.pool ? ['{', '  "default-address-pools": [', `    { "base": "${S.pool}", "size": 24 }`, '  ]', '}'].map((x) => L(x)) : [E(`cat: ${a0}: No such file or directory`), M('(no existe: Docker usa los valores de fábrica. Se cambia en la vista Docker)')], !!S.pool);
    if (/compose\.ya?ml/.test(a0)) return o(S.yml.split('\n').map((l) => L(l)));
    return o([E(`cat: ${a0 || '(nada)'}: No such file or directory`)], false);
  }
  if (cmd === 'nano' || cmd === 'vim' || cmd === 'vi') return o([M('(aquí no hay editor. El compose se escribe en la vista Compose)')], false);
  if (cmd === 'ip') {
    if (args.includes('route') || args.includes('r')) return gev.add('ip-route'), o([L('default via ', [GW, 'val'], ' dev ens18'), L(`10.34.30.0/24 dev ens18 proto kernel scope link src ${HIP}`), ...S.nets.filter((n) => n.drv === 'bridge').map((n) => L([n.sub, 'val'], ` dev ${brName(n)} proto kernel scope link src ${n.gw}`))]);
    gev.add('ip-a');
    const row = (x: string, st: string, ip = '') => L([x.padEnd(22), 'key'], [st.padEnd(10), st === 'DOWN' ? 'err' : 'ok'], [ip, 'val']);
    return o([row('lo', 'UNKNOWN', '127.0.0.1/8'), row('ens18', 'UP', `${HIP}/24`), ...S.nets.filter((n) => n.drv === 'bridge').map((n) => row(brName(n), S.cts.some((c) => c.on && c.nets.some((x) => x.net === n.id)) ? 'UP' : 'DOWN', `${n.gw}/${n.sub.split('/')[1]}`)), ...S.cts.filter((c) => c.on).flatMap((c) => c.nets.filter((x) => net(S, x.net)?.drv === 'bridge').map((x) => L([`${veth(c, x.net)}@if2`.padEnd(22), 'key'], ['UP        ', 'ok'], `en ${brName(net(S, x.net)!)}`, [`   # ${c.id}`, 'mute'])))]);
  }
  if (cmd === 'bridge') return o(S.cts.filter((c) => c.on).flatMap((c) => c.nets.filter((x) => net(S, x.net)?.drv === 'bridge').map((x) => L([veth(c, x.net), 'key'], ` master ${brName(net(S, x.net)!)} state forwarding`, [`   # ${c.id}`, 'mute']))));
  if (cmd === 'systemctl') return o([M('(hecho)')]);
  if (['ping', 'curl', 'nc'].includes(cmd)) return send('srv', cmd, args, o);
  return null;
}
function inside(id: string, cmd: string, args: string[], o: O): RunResult | null {
  const S = G.S;
  const c = ct(S, id)!;
  if (c.mode === 'host' && ['ip', 'ss'].includes(cmd)) return srv(cmd, args, o);
  if (cmd === 'ip') {
    if (args.includes('route') || args.includes('r')) { const w = c.nets.map((a) => net(S, a.net)!).find((n) => !n.internal); return o([...(w ? [L('default via ', [w.gw, 'val'], ` dev eth${c.nets.findIndex((a) => a.net === w.id)}`)] : [M('(sin puerta de enlace: no hay salida)')]), ...c.nets.map((a, i) => L(`${net(S, a.net)!.sub} dev eth${i} scope link src `, [a.ip, 'val']))]); }
    gev.add('ip-a-in');
    return o([L('1: lo: <LOOPBACK,UP> inet 127.0.0.1/8'), ...c.nets.flatMap((a, i) => [L(`${i + 2}: eth${i}@if${i + 7}: <BROADCAST,MULTICAST,UP> mtu 1500`), L(`    link/ether ${mac(c, a.net)}`), L('    inet ', [`${a.ip}/${net(S, a.net)!.sub.split('/')[1]}`, 'val'])])]);
  }
  if (cmd === 'cat') {
    if (/resolv/.test(args[0] ?? '')) { gev.add('resolv'); const own = c.nets.some((a) => !isDef(a.net)); return o(c.mode === 'none' ? [M('(vacío)')] : own ? [L('nameserver ', ['127.0.0.11', 'val']), M('(el DNS de Docker, dentro del propio contenedor)')] : [L('nameserver ', ['10.34.30.1', 'val']), M('(el mismo DNS que usa el servidor: no sabe de contenedores)')]); }
    if (/hosts/.test(args[0] ?? '')) return o([L('127.0.0.1  localhost'), ...c.nets.map((a) => L([a.ip, 'val'], `  ${cid(c)}`))]);
    return o([E(`cat: can't open '${args[0] ?? ''}': No such file or directory`)], false);
  }
  if (cmd === 'getent' || cmd === 'nslookup' || cmd === 'dig') { const h = args.filter((x) => !x.startsWith('-') && x !== 'hosts' && x !== '+short')[0] ?? ''; const r = resolve(S, id, h); gev.add('getent'); return r.ip ? o([L([r.ip, 'val'], `  ${h}`)]) : o([E(cmd === 'getent' ? '(sin respuesta)' : `** server can't find ${h}: NXDOMAIN`), M(`(${plain(r.why ?? '')})`)], false); }
  if (cmd === 'env') return o([L(`HOSTNAME=${cid(c)}`), ...(c.env ? [L(`${IMGS[c.img].env}=${c.env}`)] : []), ...(c.lo ? [L('HOST=127.0.0.1')] : [])]);
  if (cmd === 'ss' || cmd === 'netstat') return gev.add('ss-in'), o([M('State   Local Address:Port'), ...(IMGS[c.img].port ? [L([`LISTEN  ${c.lo ? '127.0.0.1' : '0.0.0.0'}:${IMGS[c.img].port}`, 'key'])] : [])]);
  if (cmd === 'hostname') return o([L(cid(c))]);
  if (['ping', 'curl', 'nc', 'wget'].includes(cmd)) return send(id, cmd === 'wget' ? 'curl' : cmd, args, o);
  return null;
}
export function termPre(lineIn: string): RunResult | null {
  const w = (lineIn.trim().match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((x: string) => x.replace(/^["']|["']$/g, ''));
  if (!w[0]) return null;
  const [cmd = '', ...args] = w[0] === 'sudo' ? w.slice(1) : w;
  const o: O = (lines, ok = true) => res(cmd, args, [{ lines, wait: 0 }], ok);
  const id = termOf().id;
  if (cmd === 'help') return o(HELP[id === 'srv' || id === 'pc' ? id : 'in'].map(([a, b]) => L(['  ' + a.padEnd(46), 'key'], [b, 'mute'])));
  const r = id === 'srv' ? srv(cmd, args, o) : id === 'pc' ? (cmd === 'ip' ? o([L('default via ', ['10.34.10.1', 'val'], ' dev eth0'), L('10.34.10.0/24 dev eth0 src ', [PCIP, 'val'])]) : ['ping', 'curl', 'nc'].includes(cmd) ? send('pc', cmd, args, o) : cmd === 'docker' ? o([E('docker: orden no encontrada'), M('(Docker está en el servidor. Cambia de terminal arriba)')], false) : null) : inside(id, cmd, args, o);
  return r ?? o([E(`${cmd}: orden no encontrada`), M('(escribe help)')], false);
}
export function termRan(r: RunResult) {
  if (r.cmd) gev.add('cmd-' + r.cmd);
}
