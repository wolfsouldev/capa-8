// Animaciones del laboratorio de Proxmox: mandar algo y mudar una máquina.
import { move, wait, UI } from '../shell/ui.svelte';
import { G, edit, gev, isRail, log, NX, pos, type P } from './store.svelte';
import { fwIn, label, migrate, record, SVC, vm, type Code, type MigCode, type NodeId, type Res, type Step, type Svc } from '../../engine/pve';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-pve') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  G.ghost = null;
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -7L0 3L12 -7" fill="none" stroke-width="1.8"/>${label ? `<g class="lb"><rect x="${-w / 2}" y="-33" width="${w}" height="19" rx="9.5"/><text x="0" y="-19.500" text-anchor="middle">${esc(label)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
const at = (id: string): string => (id in NX ? `${id}/host` : id === 'pc' || id === 'inet' ? id : `vm:${id}`);
/** los puntos por los que pasa: en el switch y en los bridges se entra por un lado y se sale por otro */
function points(from: string, st: Step[]): { pts: P[]; s: Step }[] {
  const names = [from, ...st.map((s) => s.p)];
  const xy = (i: number): P => pos(names[i]);
  const clamp = (n: string, x: number) => (n === 'sw' ? Math.min(890, Math.max(310, x)) : Math.min(NX[n.slice(0, 4) as NodeId] + 545, Math.max(NX[n.slice(0, 4) as NodeId] + 25, x)));
  const near = (i: number, d: 1 | -1): number => { for (let j = i + d; j >= 0 && j < names.length; j += d) if (!isRail(names[j])) return xy(j).x; return xy(i).x; };
  const inn = (i: number): P => (isRail(names[i]) ? { x: clamp(names[i], near(i, -1)), y: xy(i).y } : xy(i));
  const out = (i: number): P => (isRail(names[i]) ? { x: clamp(names[i], near(i, 1)), y: xy(i).y } : xy(i));
  return st.map((s, k) => ({ s, pts: [out(k), inn(k + 1), out(k + 1)].filter((p, i, l) => !i || p.x !== l[i - 1].x || p.y !== l[i - 1].y) }));
}
const len = (p: P[]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);
async function fly(from: string, st: Step[], k: string, name: string, ok: () => boolean, slow = 1, each?: (s: Step, i: number) => void) {
  const segs = points(from, st);
  for (const [i, { s, pts }] of segs.entries()) {
    if (!ok()) return;
    if (pts.length < 2) continue;
    each?.(s, i);
    const wire = s.p.includes('/eno') || (i > 0 && st[i - 1].p.includes('/eno'));
    const g = env(s.vx ? 'enc' : k, wire ? (s.vx ? `VXLAN${s.t ? `, VLAN ${s.t}` : ''}` : s.t ? `VLAN ${s.t}` : 'sin etiqueta') : name);
    await move(g, pts, Math.min(620, Math.max(170, len(pts) * 1.7)) * slow, ok);
    g.remove();
  }
}
async function fall(p: P, ok: () => boolean) {
  const g = env('lost', 'tirado');
  await move(g, [{ x: p.x, y: p.y - 6 }, { x: p.x, y: p.y + 44 }], 700, ok);
  g.remove();
}
async function run(f: (ok: () => boolean) => Promise<void>) {
  cancel();
  const my = tok;
  const ok = () => my === tok;
  G.mark = {};
  if (UI.view !== 'lab') return;
  G.busy = true;
  await f(ok);
  if (!ok()) return;
  G.say = {};
  G.busy = false;
}
const RC: Record<Code, string> = { ok: 'llega', off: 'apagada', nobr: 'sin bridge', nophys: 'sin salida', noip: 'sin dirección', noarp: 'nadie contesta', nogw: 'sin puerta de enlace', noroute: 'red desconocida', noback: 'no sabe volver', nosnat: 'no sabe volver', r1: 'R1 no deja', fw: 'cortafuegos', mtu: 'no cabe' };
export function test(from: string, to: string, svc: Svc): Res | null {
  if (from === to) return null;
  const r = edit((N) => record(N, from, to, svc));
  const m = vm(G.S, to);
  const open = r.ok && m && G.S.fw.vms[m.id]?.on && fwIn(G.S, m, 0, r.s, svc).by !== 'rule';
  for (const e of ['test', `t-${from}-${to}`, `t-${from}-${to}-${svc}`, `t-${from}-${to}-${r.code}`, `code-${r.code}`, ...(r.ok ? [`ok-${from}-${to}`, `ok-${from}-${to}-${svc}`] : []), ...(r.ok && r.vx ? ['vx-ok'] : []), ...(r.ok && r.nat ? ['nat-ok'] : []), ...(r.ok && !r.st.some((s) => s.p === 'sw') ? ['inside', ...(G.S.cab.p1 ? [] : ['inside-cut'])] : []), ...(r.ok ? r.st.filter((s) => s.p.includes('/eno')).map((s) => `via-${s.p}`) : []), ...(open ? [`fw-open-${to}`] : [])]) gev.add(e);
  G.last = null;
  const A = at(from);
  const fin = () => {
    G.last = { t: `${label(G.S, from)} → ${label(G.S, to)}: ${RC[r.code]}`, ok: r.ok };
    log('run', `${label(G.S, from)} → ${label(G.S, to)}, ${SVC[svc]}: ${RC[r.code]}.`, r.ok);
  };
  if (UI.view !== 'lab') fin();
  void run(async (ok) => {
    let n = 1;
    let told = '';
    beat(n++, `<b>${label(G.S, from)}</b> manda a <b>${label(G.S, to)}</b> (${SVC[svc]}).`);
    await fly(A, r.st, 'req', svc, ok, 1, (s, i) => {
      if (s.p.includes('/eno') && !(i && r.st[i - 1].p === 'sw') && told !== s.p) {
        told = s.p;
        beat(n++, s.vx ? `Sale por <code>${s.p.replace('/', ', ')}</code> metido en un paquete <b>UDP 4789</b>, de nodo a nodo.` : s.t ? `Sale por <code>${s.p.replace('/', ', ')}</code> con la etiqueta <b>VLAN ${s.t}</b>.` : `Sale por <code>${s.p.replace('/', ', ')}</code> <b>sin etiqueta</b>: SW1 decide su VLAN.`);
      } else if (s.p === 'r1') beat(n++, 'Va a otra red, así que pasa por <b>R1</b>.');
    });
    if (!ok()) return;
    const lastP = r.st.at(-1)?.p ?? A;
    const end = isRail(lastP) ? { x: points(A, r.st).at(-1)?.pts.at(-1)?.x ?? pos(lastP).x, y: pos(lastP).y } : pos(lastP);
    if (r.ok) {
      G.mark = { [lastP]: 'ok' };
      const back = [...r.st.slice(0, -1)].reverse();
      const first = r.st.length ? [...back.map((s, i) => ({ ...s, t: r.st[r.st.length - 1 - i].t, vx: r.st[r.st.length - 1 - i].vx })), { p: A, t: r.st[0].t }] : [];
      await fly(lastP, first, 'ans', 'respuesta', ok, 0.55);
    } else await fall(end, ok);
    if (!ok()) return;
    G.mark = { [A]: r.ok ? 'ok' : 'bad', ...(isRail(lastP) ? {} : { [lastP]: r.ok ? 'ok' : 'bad' }) };
    fin();
    beat(r.ok ? '✓' : '!', r.why);
    await wait(700);
  });
  return r;
}
export function moveVm(id: number, to: NodeId): { code: MigCode; why: string } {
  const from = pos(`vm:${id}`);
  const nm = vm(G.S, id)!.name;
  const r = edit((N) => migrate(N, id, to));
  for (const e of ['mig', `mig-${r.code}`, `mig-${id}-${r.code}`, ...(r.code === 'ok' ? [`mig-${id}-${to}`] : [])]) gev.add(e);
  const good = r.code === 'ok';
  G.last = null;
  const fin = () => {
    G.last = { t: good ? `${nm} está en ${to}` : 'la migración se para', ok: good };
    log('run', `Migrar ${nm} a ${to}: ${good ? 'hecho, sin apagarla' : 'se para antes de empezar'}.`, good);
  };
  if (UI.view !== 'lab') fin();
  void run(async (ok) => {
    if (!good) {
      G.mark = { [`vm:${id}`]: 'bad' };
      fin();
      return beat('!', r.why);
    }
    const slot = pos(`vm:${id}`);
    beat(1, `Copia la memoria de <b>${nm}</b> por la red de gestión, sin apagarla.`);
    const steps = 26;
    for (let i = 0; i <= steps && ok(); i++) {
      const k = i / steps;
      G.ghost = { id: String(id), x: from.x + (slot.x - from.x) * k, y: from.y - Math.sin(k * Math.PI) * 70 };
      await wait(34);
    }
    if (!ok()) return;
    G.ghost = null;
    fin();
    G.mark = { [`vm:${id}`]: 'ok' };
    beat('✓', `${r.why} Avisa a SW1 de que ahora está por otro puerto. Prueba si se sigue llegando a ella.`);
    await wait(500);
  });
  return r;
}
export { RC };
