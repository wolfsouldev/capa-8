// Animaciones del laboratorio de firewall: el paquete llega al firewall, se ve qué regla decide,
// y sigue, se tira (timeout) o vuelve rechazado. La respuesta vuelve por el estado, sin mirar reglas.
import { move, wait, UI } from '../shell/ui.svelte';
import { G, gev, log, pos, nameOf } from './store.svelte';
import { send, scan, alive, kill, decide, host, hostByIp, isFw, destIp, destOf, reach, pname, ifOf, WAN_IP, type Dest, type Proto, type Verdict, type Zone } from '../../engine/fw';
import { PORT, SW } from './scene';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-fw') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  G.hot = [];
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-13" y="-9" width="26" height="18" rx="4"/><path d="M-11 -7 L0 2 L11 -7" fill="none" stroke-width="1.8"/>${label ? `<g class="lb"><rect x="${-w / 2}" y="-34" width="${w}" height="20" rx="10"/><text y="-20" text-anchor="middle">${esc(label)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
export const BOX: Record<string, [number, number]> = { inet: [62, 30], fw: [95, 150], 'sw-lan': [24, 14], 'sw-dmz': [24, 14], 'sw-wifi': [24, 14] };
const half = (id: string): [number, number] => BOX[id] ?? [110, 30];
function edge(id: string, to: { x: number; y: number }) {
  const p = pos(id);
  const [hw, hh] = half(id);
  const dx = to.x - p.x,
    dy = to.y - p.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
const zoneOf = (id: string): Zone => (host(id)?.zone ?? 'inet') as Zone;
const swOf = (id: string) => SW[zoneOf(id)];
const portOf = (z: Zone) => PORT[z === 'inet' ? 'wan' : z];
/** del equipo hasta la pata del firewall por la que entra */
export function toFw(id: string) {
  const sw = swOf(id);
  return [edge(id, pos(sw)), pos(sw), portOf(zoneOf(id))];
}
export const seg = (a: string, b: string) => [a, b].sort().join('|');
async function go(pts: { x: number; y: number }[], k: string, label: string, alive: () => boolean, ms = 300) {
  const g = env(k, label);
  await move(g, pts, ms * Math.max(1, pts.length - 1), alive);
  g.remove();
}
async function drop(at: { x: number; y: number }, alive: () => boolean) {
  const g = env('lost', 'tirado');
  await move(g, [at, { x: at.x, y: at.y + 40 }], 700, alive);
  g.remove();
}
async function run(f: (alive: () => boolean) => Promise<void>) {
  if (G.busy) return;
  cancel();
  const my = tok;
  const ok = () => my === tok;
  G.mark = {};
  if (UI.view !== 'lab') return f(() => false);
  G.busy = true;
  await f(ok);
  if (!ok()) return;
  G.hot = [];
  G.say = {};
  G.busy = false;
}
const code = (s: string) => `<code>${esc(s)}</code>`;
const RES: Record<Verdict['res'], string> = { ok: 'contesta', timeout: 'sin respuesta (timeout)', refused: 'rechazada', closed: 'puerto cerrado' };

/** apunta lo que pasó en una prueba (eventos e historial); devuelve el veredicto */
function note(from: string, v: Verdict & { state?: unknown }, dest?: Dest) {
  const key = dest ?? `${v.proto}-${v.port}`;
  gev.add('test');
  gev.add(`test-${from}-${key}`);
  gev.add(`test-${from}-${key}-${v.res}`);
  if (dest && reach(G.S, from, dest)) gev.add(`reach-${from}-${dest}`);
  if (v.hit.sys) gev.add('hit-' + v.hit.sys);
  // la regla anti-bloqueo gana aunque haya reglas para cerrar la consola
  if (v.hit.sys === 'antilock' && G.S.run.rules.lan.some((r) => r.on && r.act !== 'pass' && (r.dst === 'fw' || r.dst === 'addr:lan'))) gev.add('antilock-wins');
  if (v.hit.act === 'reject') gev.add('hit-reject');
  if (v.fwd) gev.add('fwd-used');
  if (v.state) gev.add('state-new');
  G.last = { v, from, dest };
  const what = dest ? destOf(dest).label : `${pname(v.proto, v.port)} a ${v.odst}`;
  log('run', `${nameOf(from)} → ${what}: ${RES[v.res]}. ${v.hit.idx >= 0 || v.hit.sys === 'default' || v.hit.sys === 'antilock' ? `Decide: ${v.hit.label}.` : ''}`, v.res === 'ok');
}

/** una prueba de conexión, con su animación si se está mirando el mapa */
export function test(from: string, dest: Dest | { ip: string; p: Proto; port: number }, sess = false) {
  const h = host(from)!;
  const d = typeof dest === 'string' ? destOf(dest) : null;
  const ip = d ? destIp(h, dest as Dest) : (dest as { ip: string }).ip;
  if (!ip) return null;
  const p = d ? d.p : (dest as { p: Proto }).p;
  const port = d ? d.port : (dest as { port: number }).port;
  const v = send(G.S, from, ip, p, port, sess);
  note(from, v, d ? (dest as Dest) : undefined);
  void run((ok) => anim(from, v, ok));
  return v;
}

async function anim(from: string, v: Verdict, ok: () => boolean) {
  const fw = pos('fw');
  const tgt = v.target;
  const local = v.hit.sys === 'local';
  const lab = pname(v.proto, v.port);
  beat(1, `${nameOf(from)} manda ${code(lab)} a ${code(v.odst)}.`);
  if (local) {
    const sw = pos(swOf(from));
    const there = tgt ? [pos(swOf(tgt)), edge(tgt, sw)] : [sw];
    await go([edge(from, sw), sw, ...there], 'req', lab, ok);
    if (!ok()) return;
    beat(2, v.why);
    if (tgt) G.mark = { ...G.mark, [tgt]: v.res === 'ok' ? 'ok' : 'bad' };
    if (tgt) await go([edge(tgt, sw), sw, edge(from, sw)], v.res === 'ok' ? 'ok' : 'bad', v.res === 'ok' ? 'respuesta' : 'RST', ok);
    await wait(900);
    return;
  }
  const inPts = toFw(from);
  await go(inPts, 'req', lab, ok);
  if (!ok()) return;
  const pass = v.hit.act === 'pass';
  G.say = { fw: { t: `${pass ? '✓' : '✕'} ${v.hit.label}`, k: pass ? 'ok' : 'bad' } };
  beat(2, `Entra por ${code(ifOf(v.src) === 'wan' || zoneOf(from) === 'inet' ? 'WAN' : (host(from)!.zone as string).toUpperCase())}. ${v.why}`);
  await wait(1100);
  if (!ok()) return;
  if (v.hit.act === 'block') {
    G.mark = { [from]: 'bad' };
    await drop(inPts.at(-1)!, ok);
    beat(3, `Nadie contesta: ${nameOf(from)} espera unos segundos y se rinde (${code('timeout')}).`);
    await wait(1400);
    return;
  }
  if (v.hit.act === 'reject') {
    G.mark = { [from]: 'bad' };
    await go([...inPts].reverse(), 'bad', 'RST', ok);
    beat(3, `El firewall contesta que no: ${nameOf(from)} lo sabe al momento (${code('Connection refused')}).`);
    await wait(1200);
    return;
  }
  if (v.fwd) {
    G.say = { fw: { t: `NAT: ${WAN_IP}:${v.fwd.port} → ${v.dst}:${v.port}`, k: 'warn' } };
    await wait(1000);
    if (!ok()) return;
  }
  // pasa: hasta el destino
  let outPts: { x: number; y: number }[] = [];
  if (tgt && tgt !== 'fw') {
    const sw = swOf(tgt);
    outPts = [portOf(zoneOf(tgt)), pos(sw), edge(tgt, pos(sw))];
    await go([inPts.at(-1)!, ...outPts], 'req', lab, ok);
  } else if (!tgt) {
    const z = isFw(v.dst) ? null : hostByIp(v.dst)?.zone ?? (ifOf(v.dst) === 'wan' ? 'inet' : ifOf(v.dst));
    if (z) {
      outPts = [portOf(z as Zone), pos(SW[z])];
      await go([inPts.at(-1)!, ...outPts], 'req', lab, ok);
      await drop(outPts.at(-1)!, ok);
    }
    beat(3, v.why);
    G.mark = { [from]: 'bad' };
    await wait(1300);
    return;
  }
  if (!ok()) return;
  const good = v.res === 'ok';
  if (tgt) G.mark = { [tgt]: good ? 'ok' : 'bad' };
  G.say = good ? { fw: { t: '✓ estado: vuelve sin mirar reglas', k: 'ok' } } : {};
  beat(3, good ? `Contesta ${nameOf(tgt!)}. La respuesta entra en el firewall por otra pata, pero no hace falta regla: la deja pasar el <b>estado</b> que se abrió a la ida.` : v.why);
  const back = [...(outPts.length ? [...outPts].reverse() : [fw]), ...[...inPts].reverse()];
  await go(back, good ? 'ok' : 'bad', good ? 'respuesta' : 'RST', ok);
  if (good) G.mark = { ...G.mark, [from]: 'ok' };
  await wait(1200);
}

// ---------- ataques desde Internet ----------
export type Atk = 'scan' | 'brute' | 'spoof' | 'session';
export const ATKS: { id: Atk; label: string }[] = [
  { id: 'scan', label: 'Escaneo de puertos a la IP pública' },
  { id: 'brute', label: 'Probar contraseñas por SSH' },
  { id: 'spoof', label: 'Paquete con una IP de dentro falsificada' },
  { id: 'session', label: 'El intruso escribe en su sesión SSH' },
];
export function attack(a: Atk) {
  gev.add('atk-' + a);
  const S = G.S;
  if (a === 'scan') {
    const r = scan(S, 'atacante', WAN_IP);
    for (const x of r) send(S, 'atacante', WAN_IP, 'tcp', x.port);
    kill(S, (s) => s.from === 'atacante' && !s.sess);
    const open = r.filter((x) => x.st === 'open').map((x) => x.port);
    const closed = r.filter((x) => x.st === 'closed').map((x) => x.port);
    gev.add('scan-open-' + open.length);
    log('run', `nmap ${WAN_IP}: abiertos ${open.join(', ') || 'ninguno'}; cerrados ${closed.join(', ') || 'ninguno'}; el resto, filtrados (sin respuesta)`, !open.some((p) => ![80, 443, 25].includes(p)));
    void run(async (ok) => {
      beat(1, `El atacante prueba ${r.length} puertos de ${code(WAN_IP)}: ${code('nmap')}.`);
      await Promise.all(r.slice(0, 6).map((x, i) => wait(i * 140).then(() => go(toFw('atacante'), x.st === 'open' ? 'req' : 'lost', String(x.port), ok, 220))));
      beat(2, `Abiertos: ${open.join(', ') || 'ninguno'}. ${closed.length ? `Cerrados (contesta «no»): ${closed.join(', ')}. ` : ''}Filtrados (silencio): los demás. Mira el <b>Registro</b>.`);
      await wait(1800);
    });
    return;
  }
  if (a === 'spoof') {
    const v = send(S, '10.34.10.57', WAN_IP, 'tcp', 22, false, 'wan');
    gev.add(v.res === 'ok' ? 'spoof-in' : 'spoof-blocked');
    log('run', `Paquete falsificado (origen 10.34.10.57) por la WAN: ${v.hit.sys === 'private' ? 'tirado por «Bloquear redes privadas»' : RES[v.res]}`, v.res !== 'ok');
    void run(async (ok) => {
      beat(1, `Desde Internet llega un paquete que dice venir de ${code('10.34.10.57')}, un PC de dentro. Es mentira: espera que alguna regla «LAN net» lo deje pasar.`);
      await go(toFw('atacante'), 'bad', 'de 10.34.10.57', ok);
      G.say = { fw: { t: `${v.res === 'ok' ? '✓' : '✕'} ${v.hit.label}`, k: v.res === 'ok' ? 'bad' : 'ok' } };
      beat(2, v.why);
      await drop(PORT.wan, ok);
      await wait(1300);
    });
    return;
  }
  if (a === 'brute') {
    let v: Verdict | null = null;
    for (let i = 0; i < 4; i++) v = send(S, 'atacante', WAN_IP, 'tcp', 22, i === 3);
    const inside = v!.res === 'ok';
    gev.add(inside ? 'brute-in' : 'brute-out');
    log('run', inside ? 'El atacante prueba contraseñas por SSH… y acierta: tiene una sesión abierta en Moodle' : `El atacante prueba contraseñas por SSH: ${RES[v!.res]}`, !inside);
    void run(async (ok) => {
      beat(1, `El atacante prueba contraseñas contra el SSH de ${code(WAN_IP)}.`);
      await go(toFw('atacante'), 'req', 'TCP 22', ok);
      G.say = { fw: { t: `${v!.hit.act === 'pass' ? '✓' : '✕'} ${v!.hit.label}`, k: v!.hit.act === 'pass' ? 'bad' : 'ok' } };
      beat(2, inside ? 'Pasa, y Moodle tiene el SSH abierto a Internet. A la cuarta, entra: ahora tiene una <b>sesión abierta</b> (mira los <b>Estados</b>).' : v!.why);
      if (inside) {
        const sw = swOf('web');
        await go([PORT.wan, PORT.dmz, pos(sw), edge('web', pos(sw))], 'bad', 'ssh', ok);
        G.mark = { web: 'bad' };
      } else await drop(PORT.wan, ok);
      await wait(1300);
    });
    return;
  }
  // la sesión ya abierta
  const live = alive(S, 'atacante', 'web');
  gev.add(live ? 'sess-alive' : 'sess-dead');
  // sigue dentro aunque las reglas ya no le dejarían entrar
  if (live && decide(S, host('atacante')!.ip, WAN_IP, 'tcp', 22).res !== 'ok') gev.add('sess-alive-blocked');
  log('run', live ? 'El intruso sigue dentro: su sesión SSH pasa por el estado, sin mirar reglas' : 'El intruso ya no tiene sesión: su conexión se cortó', !live);
  void run(async (ok) => {
    beat(1, live ? 'El intruso teclea en su sesión SSH abierta con Moodle.' : 'El intruso intenta seguir escribiendo en su sesión.');
    await go(toFw('atacante'), live ? 'bad' : 'lost', 'cat /etc/passwd', ok);
    G.say = { fw: live ? { t: '✓ estado ya abierto', k: 'bad' } : { t: '✕ sin estado: nueva conexión', k: 'ok' } };
    beat(2, live ? 'Pasa: es una conexión que ya existe y el firewall solo mira su <b>tabla de estados</b>. Cambiar las reglas no la corta; hay que <b>matar el estado</b>.' : 'Su estado ya no existe: el paquete cuenta como conexión nueva y las reglas lo paran.');
    if (live) {
      const sw = swOf('web');
      await go([PORT.wan, PORT.dmz, pos(sw), edge('web', pos(sw))], 'bad', 'cat /etc/passwd', ok);
      G.mark = { web: 'bad' };
    } else await drop(PORT.wan, ok);
    await wait(1300);
  });
}
