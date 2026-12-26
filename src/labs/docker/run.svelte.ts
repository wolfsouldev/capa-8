// Animación de una petición: hasta el destino, lo que ese destino pregunta a otros, y la vuelta.
import { move, wait, UI } from '../shell/ui.svelte';
import { edit, G, gev, HY, isRail, log, pos, RX, type P } from './store.svelte';
import { ct, go, HIP, IMGS, label, record, type Code, type Dk, type Res, type Step, type Svc } from '../../engine/dk';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-dk') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function env(k: string, text: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = text.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -7L0 3L12 -7" fill="none" stroke-width="1.8"/>${text ? `<g class="lb"><rect x="${-w / 2}" y="-33" width="${w}" height="19" rx="9.5"/><text x="0" y="-19.500" text-anchor="middle">${esc(text)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
let bn = 1;
const beat = (t: string, n: string | number = bn++) => {
  G.capN = String(n);
  G.cap = t;
};
const at = (id: string) => (id === 'srv' ? 'host' : ['pc', 'bib', 'inet', 'r1'].includes(id) ? id : 'c:' + id);
const clampX = (x: number) => Math.min(RX[1] - 20, Math.max(RX[0] + 20, x));
/** por dónde pasa: en los bridges se entra por un lado y se sale por otro */
function points(from: string, st: Step[]): P[][] {
  const names = [from, ...st.map((s) => s.p)];
  const leg = (c: string, rail: string) => { const x = ct(G.S, c.slice(2)); const i = x?.nets.findIndex((a) => 'n:' + a.net === rail) ?? 0; return x && x.nets.length > 1 ? pos(c).x + (i - (x.nets.length - 1) / 2) * (x.nets.length > 2 ? 44 : 70) : pos(c).x; };
  const side = (i: number, j: number): number => { const n = names[j]; if (!n || isRail(n)) return pos(names[i]).x; return n.startsWith('c:') ? leg(n, names[i]) : pos(n).x; };
  const inn = (i: number): P => (isRail(names[i]) ? { x: clampX(side(i, i - 1)), y: pos(names[i]).y } : pos(names[i]));
  const out = (i: number): P => (isRail(names[i]) ? { x: clampX(side(i, i + 1)), y: pos(names[i]).y } : pos(names[i]));
  return st.map((_, k) => {
    const a = out(k), z = inn(k + 1), o = out(k + 1);
    const pair = [names[k], names[k + 1]];
    const mid: P[] = pair.includes('host') && pair.some((x) => x.startsWith('c:')) ? [{ x: a.x, y: HY }, { x: z.x, y: HY }] : [];
    return [a, ...mid, z, o].filter((p, i, l) => !i || p.x !== l[i - 1].x || p.y !== l[i - 1].y);
  });
}
const len = (p: P[]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);
async function fly(from: string, st: Step[], k: string, name: string, ok: () => boolean, slow = 1, each?: (s: Step, i: number) => void) {
  for (const [i, pts] of points(from, st).entries()) {
    if (!ok()) return;
    if (pts.length < 2) continue;
    each?.(st[i], i);
    const g = env(k, name || st[i].l);
    await move(g, pts, Math.min(720, Math.max(190, len(pts) * 1.7)) * slow, ok);
    g.remove();
  }
}
async function fall(p: P, ok: () => boolean) {
  const g = env('lost', 'tirado');
  await move(g, [{ x: p.x, y: p.y - 6 }, { x: p.x, y: p.y + 40 }], 700, ok);
  g.remove();
}
/** la ida, lo que pregunte por detrás y la vuelta. Devuelve si hubo respuesta buena */
async function trip(S: Dk, from: string, r: Res, ok: () => boolean): Promise<void> {
  const A = at(from);
  await fly(A, r.st, 'req', '', ok, 1, (s, i) => {
    const prev = r.st[i - 1]?.p;
    if (s.p === 'nat' && prev === 'ens' && S.ufw.on) beat('Va para un contenedor: coge el camino del <b>NAT</b>. ufw se queda a un lado.');
    else if (s.p === 'du' && prev === 'nat') beat(`<b>DNAT</b>: Docker cambia el destino, de <code>${HIP}:${r.st[0].d.split(':')[1]}</code> a <code>${s.d}</code>.`);
    else if (s.p === 'ens' && prev === 'nat') beat(`<b>MASQUERADE</b>: sale con la dirección del servidor, <code>${HIP}</code>.`);
    else if (s.p === 'ufw') beat(S.ufw.on ? 'Es para el propio servidor: aquí sí mira <b>ufw</b>.' : 'Es para el propio servidor. ufw está apagado.');
  });
  if (!ok()) return;
  const lastP = r.st.at(-1)?.p ?? A;
  const lp = points(A, r.st).at(-1)?.at(-1) ?? pos(lastP);
  if (r.sub) {
    const who = r.sub.from;
    G.mark = { ...G.mark, [at(who)]: 'ok' };
    beat(`<b>${label(S, who)}</b> recibe la petición y pregunta a <code>${esc(ct(S, who)?.env ?? '')}</code>.`);
    if (!r.sub.r.st.length) await wait(500);
    await trip(S, who, r.sub.r, ok);
    if (!ok()) return;
  }
  if (r.ok || r.code === 'app') {
    if (!r.st.length) return;
    G.mark = { ...G.mark, [lastP]: r.ok ? 'ok' : 'bad' };
    const back: Step[] = [...[...r.st.slice(0, -1)].reverse(), { p: A, l: '', s: '', d: '' }];
    await fly(lastP, back, r.ok ? 'ans' : 'lost', r.ok ? 'respuesta' : `error ${ct(S, r.sub!.from)?.img === 'nginx' ? 502 : 500}`, ok, 0.5);
  } else {
    G.mark = { ...G.mark, ...(isRail(lastP) ? {} : { [lastP]: 'bad' }) };
    await fall(lp, ok);
  }
}
export const RC: Record<Code, string> = { ok: 'llega', off: 'está apagado', name: 'no conoce ese nombre', none: 'no tiene red', noroute: 'red desconocida', iso: 'redes separadas', internal: 'sin salida', noarp: 'nadie contesta', lo: 'es él mismo', noport: 'no hay nadie en ese puerto', pub127: 'solo desde el servidor', wrongport: 'puerto equivocado', bind: 'solo se escucha a sí mismo', ufw: 'lo para ufw', du: 'lo para DOCKER-USER', clash: 'la red choca', mac: 'macvlan no habla con su servidor', closed: 'no hay servicio', app: 'contesta con error' };
export const toLabel = (S: Dk, to: string) => (to.startsWith('h:') ? `${HIP}:${to.slice(2)}` : to.startsWith('l:') ? `localhost:${to.slice(2)}` : to.startsWith('n:') ? to.slice(2) : to.startsWith('i:') ? `${to.slice(2)} (${ct(S, to.slice(2))?.nets[0]?.ip || 'sin dirección'})` : label(S, to));
export function test(from: string, to: string, svc: Svc, port = 0): Res | null {
  if (from === to) return null;
  const r = edit((S) => { const x = go(S, from, to, svc, port); record(S, x); return x; });
  const own = /^[ni]:/.test(to) && port && port !== IMGS[ct(G.S, to.slice(2))?.img ?? 'alpine'].port ? `:${port}` : '';
  const t = to + own;
  for (const e of ['test', `t-${from}-${t}`, `t-${from}-${t}-${r.code}`, `code-${r.code}`, ...(r.ok ? [`ok-${from}-${t}`, `ok-${from}-${t}-${svc}`] : []), ...(r.ok && r.nat ? [r.nat + '-ok'] : []), ...(r.ok && r.nat === 'dnat' && /ufw/.test(r.why) ? ['ufw-skip'] : [])]) gev.add(e);
  G.last = null;
  const S = $state.snapshot(G.S) as Dk;
  const fin = () => {
    G.last = { t: `${label(S, from)} → ${toLabel(S, to)}: ${RC[r.code]}`, ok: r.ok };
    log('run', `${label(S, from)} → ${toLabel(S, to)}${svc === 'ping' ? ', ping' : ''}: ${RC[r.code]}.`, r.ok);
  };
  cancel();
  const my = tok;
  const ok = () => my === tok;
  G.mark = {};
  if (UI.view !== 'lab') return fin(), r;
  G.busy = true;
  bn = 1;
  void (async () => {
    beat(`<b>${label(S, from)}</b> llama a <b>${toLabel(S, to)}</b>${svc === 'ping' ? ' (ping)' : ''}.`);
    await trip(S, from, r, ok);
    if (!ok()) return;
    G.mark = { ...G.mark, [at(from)]: r.ok ? 'ok' : 'bad' };
    fin();
    beat(r.why, r.ok ? '✓' : '!');
    await wait(500);
    if (!ok()) return;
    G.busy = false;
  })();
  return r;
}
