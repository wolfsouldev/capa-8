// Animaciones del laboratorio de ACL: el paquete entra en el router por una pata, se mira la ACL de
// entrada, cruza, se mira la de salida, y la respuesta hace lo mismo al revés: nadie recuerda nada.
import { move, wait, UI } from '../shell/ui.svelte';
import { G, gev, log, pos, nameOf } from './store.svelte';
import { send, host, ifOf, isR1, destIp, destOf, reach, checkSay, ifc, type Dest, type Proto, type Verdict, type Check, type IfId } from '../../engine/acl';
import { PORT, SW } from './scene';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-acl') as SVGGElement | null;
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
export const BOX: Record<string, [number, number]> = { r1: [120, 200], fwup: [50, 18], 'sw-g0': [24, 14], 'sw-g1': [24, 14], 'sw-g2': [24, 14], 'sw-g3': [24, 14] };
const half = (id: string): [number, number] => BOX[id] ?? [110, 30];
export function edge(id: string, to: { x: number; y: number }) {
  const p = pos(id);
  const [hw, hh] = half(id);
  const dx = to.x - p.x,
    dy = to.y - p.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
type P = { x: number; y: number };
/** del equipo a su switch y a la pata del router */
const toR = (id: string): P[] => {
  const z = host(id)!.zone;
  const sw = SW[z];
  return [edge(id, pos(sw)), pos(sw), PORT[z]];
};
async function go(pts: P[], k: string, label: string, alive: () => boolean, ms = 300) {
  const g = env(k, label);
  await move(g, pts, ms * Math.max(1, pts.length - 1), alive);
  g.remove();
}
async function drop(at: P, alive: () => boolean) {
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
export const RES: Record<Verdict['res'], string> = { ok: 'contesta', prohibited: 'filtrado por una ACL', timeout: 'sin respuesta (timeout)', refused: 'rechazada' };

function note(from: string, v: Verdict, dest?: Dest) {
  const key = dest ?? `${v.proto}-${v.port}`;
  gev.add('test');
  gev.add(`test-${from}-${key}`);
  gev.add(`test-${from}-${key}-${v.res}`);
  if (dest && reach(G.S, from, dest)) gev.add(`reach-${from}-${dest}`);
  if (v.drop) {
    gev.add(`drop-${v.drop.leg}`);
    if (v.drop.idx === -1) gev.add('drop-implicit');
  }
  if (v.local) gev.add('local');
  G.last = { v, from, dest };
  const what = dest ? destOf(dest).label : `${v.proto === 'icmp' ? 'ping' : `${v.proto.toUpperCase()} ${v.port}`} a ${v.dst}`;
  log('run', `${nameOf(from)} → ${what}: ${RES[v.res]}.${v.drop ? ` ${checkSay(G.S, v.drop)} (${v.drop.leg}).` : ''}`, v.res === 'ok');
}

export function test(from: string, dest: Dest | { ip: string; p: Proto; port: number }) {
  const h = host(from)!;
  const d = typeof dest === 'string' ? destOf(dest) : null;
  const ip = d ? destIp(from, dest as Dest) : (dest as { ip: string }).ip;
  if (!ip || ip === h.ip) return null;
  const p = d ? d.p : (dest as { p: Proto }).p;
  const port = d ? d.port : (dest as { port: number }).port;
  const v = send(G.S, from, ip, p, port);
  note(from, v, d ? (dest as Dest) : undefined);
  void run((ok) => anim(from, v, ok));
  return v;
}

const sayKey = (c: Check) => (c.at === 'vty' ? 'r1' : 'p-' + c.at);
const sayTxt = (c: Check) => {
  if (c.at === 'vty') return `${c.act === 'permit' ? '✓' : '✕'} access-class ${c.acl}`;
  const tail = c.idx === -1 ? 'deny implícito' : c.idx === -2 ? 'no existe: pasa' : (() => { const a = G.S.cfg.acls.find((x) => x.name === c.acl)!.aces[c.idx]; return `${a.seq} ${a.act}`; })();
  return `${c.act === 'permit' ? '✓' : '✕'} ${c.dir} ${c.acl}: ${tail}`;
};
/** enseña lo que dice cada ACL del tramo; devuelve false si tira el paquete */
async function filters(v: Verdict, at: IfId | 'vty', dir: 'in' | 'out', leg: Check['leg'], ok: () => boolean) {
  const c = v.checks.find((x) => x.at === at && x.dir === dir && x.leg === leg);
  if (!c || c.idx === -3) return true;
  G.say = { [sayKey(c)]: { t: sayTxt(c), k: c.act === 'permit' ? 'ok' : 'bad' } };
  await wait(c.act === 'permit' ? 750 : 1000);
  return ok() && c.act === 'permit';
}

async function anim(from: string, v: Verdict, ok: () => boolean) {
  const lab = v.proto === 'icmp' ? 'ping' : `${v.proto.toUpperCase()} ${v.port}`;
  const zf = host(from)!.zone;
  beat(1, `${nameOf(from)} manda ${code(lab)} a ${code(v.dst)}.`);
  if (v.local) {
    const sw = pos(SW[zf]);
    const t = v.target!;
    await go([edge(from, sw), sw, edge(t, sw)], 'req', lab, ok);
    if (!ok()) return;
    G.mark = { [t]: v.res === 'ok' ? 'ok' : 'bad' };
    beat(2, v.why);
    await go([edge(t, sw), sw, edge(from, sw)], v.res === 'ok' ? 'ok' : 'bad', v.res === 'ok' ? 'respuesta' : 'RST', ok);
    await wait(1100);
    return;
  }
  const inP = toR(from);
  await go(inP, 'req', lab, ok);
  if (!ok()) return;
  beat(2, `Entra en el router por ${code(ifc(zf).name)}: se mira la ACL de <b>entrada</b> de esa interfaz, si tiene.`);
  if (!(await filters(v, zf, 'in', 'ida', ok))) return deny(v, from, inP, ok);
  const r1 = pos('r1');
  if (isR1(v.dst)) {
    await go([PORT[zf], { x: r1.x, y: r1.y + 40 }], 'req', lab, ok);
    if (!ok()) return;
    const vc = v.checks.find((c) => c.at === 'vty');
    if (vc) {
      G.say = { r1: { t: sayTxt(vc), k: vc.act === 'permit' ? 'ok' : 'bad' } };
      await wait(1000);
    }
    beat(3, v.why);
    const good = v.res === 'ok';
    G.mark = { [from]: good ? 'ok' : 'bad' };
    await go([{ x: r1.x, y: r1.y + 40 }, ...[...inP].reverse()], good ? 'ok' : 'bad', good ? 'respuesta' : 'RST', ok);
    await wait(1100);
    return;
  }
  const ze = ifOf(v.dst);
  await go([PORT[zf], { x: r1.x, y: r1.y + 40 }, PORT[ze]], 'req', lab, ok);
  if (!ok()) return;
  beat(3, `Sale por ${code(ifc(ze).name)}: ahora la ACL de <b>salida</b> de esa interfaz.`);
  if (!(await filters(v, ze, 'out', 'ida', ok))) return deny(v, from, [...inP, { x: r1.x, y: r1.y + 40 }, PORT[ze]], ok);
  const t = v.target;
  const sw = SW[ze];
  const outP = t ? [PORT[ze], pos(sw), edge(t, pos(sw))] : [PORT[ze], pos(sw)];
  await go(outP, 'req', lab, ok);
  if (!ok()) return;
  if (!t) {
    beat(4, v.why);
    G.mark = { [from]: 'bad' };
    await drop(pos(sw), ok);
    await wait(1100);
    return;
  }
  G.mark = { [t]: 'ok' };
  const rl = v.res === 'refused' ? (v.proto === 'tcp' ? 'RST' : 'ICMP') : 'respuesta';
  beat(4, `${nameOf(t)} contesta. La respuesta es <b>otro paquete</b>, de ${code(v.dst)} a ${code(v.src)}: el router lo mira igual, sin acordarse de la ida.`);
  const back = [...outP].reverse();
  await go(back, v.res === 'ok' ? 'ok' : 'bad', rl, ok);
  if (!ok()) return;
  if (!(await filters(v, ze, 'in', 'vuelta', ok))) return lost(v, from, PORT[ze], ok);
  await go([PORT[ze], { x: r1.x, y: r1.y + 40 }, PORT[zf]], v.res === 'ok' ? 'ok' : 'bad', rl, ok);
  if (!ok()) return;
  if (!(await filters(v, zf, 'out', 'vuelta', ok))) return lost(v, from, PORT[zf], ok);
  await go([...inP].reverse(), v.res === 'ok' ? 'ok' : 'bad', rl, ok);
  if (!ok()) return;
  G.mark = { ...G.mark, [from]: v.res === 'ok' ? 'ok' : 'bad' };
  beat(5, v.why);
  await wait(1300);
}
async function deny(v: Verdict, from: string, path: P[], ok: () => boolean) {
  const at = path.at(-1)!;
  await drop(at, ok);
  if (!ok()) return;
  G.mark = { [from]: 'bad' };
  beat(3, v.why);
  await go([...path].reverse(), 'bad', 'ICMP: prohibido', ok);
  await wait(1300);
}
async function lost(v: Verdict, from: string, at: P, ok: () => boolean) {
  await drop(at, ok);
  if (!ok()) return;
  G.mark = { ...G.mark, [from]: 'bad' };
  beat(5, v.why);
  await wait(1600);
}
