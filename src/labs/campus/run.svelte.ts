// Pruebas del campus: un grupo contra un destino, todos a la vez, y el simulacro de averías.
import { move, wait, UI } from '../shell/ui.svelte';
import { ev, G, log, pos } from './store.svelte';
import { CN, DN, flow, GN, groupsOf, ofS, partN, parts, SIDS, SN, spofs, works, type Cp, type Dst, type GId, type Res, type SId } from '../../engine/cp';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-cp') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  const l = layer();
  if (l) l.innerHTML = '';
}
const snap = () => $state.snapshot(G.S) as Cp;
function env(k: string, text: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = text.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -7L0 3L12 -7" fill="none" stroke-width="1.8"/><g class="lb"><rect x="${-w / 2}" y="-33" width="${w}" height="19" rx="9.5"/><text x="0" y="-19.5" text-anchor="middle">${text}</text></g>`;
  layer()?.appendChild(g);
  return g;
}
export const whoN = (f: string) => { if (f === 'net') return 'Internet'; const [s, g] = f.split(':') as [SId, GId]; return `${GN[g]} ${ofS(s)}`; };
export const parseFrom = (f: string): { s: SId; g: GId } | 'net' => { if (f === 'net') return 'net'; const [s, g] = f.split(':') as [SId, GId]; return { s, g }; };
export function test(from: string, to: Dst): Res {
  const r = flow(snap(), parseFrom(from), to);
  const key = `try-${from.replace(':', '-')}-${to}`;
  ev('try', key, `${key}-${r.ok ? 'ok' : 'no'}`, `${key}-${r.code}`);
  const t = `${whoN(from)} a ${DN[to]}: ${CN[r.code]}`;
  const fin = () => { G.last = { t, ok: r.ok }; G.path = r.st; log(`${t}. ${r.why}`, r.ok); };
  cancel();
  G.mark = {};
  G.path = [];
  if (UI.view !== 'lab') return fin(), r;
  const my = tok, ok = () => my === tok;
  G.busy = true;
  G.capN = '1';
  G.cap = `<b>${whoN(from)}</b> quiere llegar a <b>${DN[to]}</b>.`;
  void (async () => {
    const pts = r.st.map(pos);
    if (pts.length > 1) { const g = env(r.ok ? 'req' : 'spy', DN[to]); await move(g, pts, 380 * (pts.length - 1), ok); g.remove(); }
    if (!ok()) return;
    const end = r.st.at(-1)!;
    G.mark = { [end]: r.ok ? 'ok' : 'bad' };
    if (!r.ok) { const q = pos(end), g = env('lost', CN[r.code]); await move(g, [q, { x: q.x, y: q.y + 50 }], 620, ok); g.remove(); }
    if (!ok()) return;
    fin();
    G.capN = r.ok ? '✓' : '!';
    G.cap = r.why;
    await wait(150);
    if (ok()) G.busy = false;
  })();
  return r;
}
/** lo que cada grupo necesita para trabajar, uno por uno */
export function everyone() {
  cancel();
  const S = snap();
  const l = SIDS.flatMap((s) => groupsOf(S, s).filter((g) => g !== 'srv').map((g) => ({ s, g, r: works(S, s, g) })));
  const bad = l.filter((x) => !x.r.ok);
  ev('all', bad.length ? 'all-no' : 'all-ok');
  for (const x of bad.slice(0, 5).reverse()) log(`${GN[x.g]} ${ofS(x.s)}: ${CN[x.r.code]}. ${x.r.why}`, false);
  const t = bad.length ? `${l.length - bad.length} de ${l.length} grupos pueden trabajar` : `Los ${l.length} grupos pueden trabajar`;
  G.last = { t, ok: !bad.length };
  log(t + '.', !bad.length);
  G.capN = bad.length ? '!' : '✓';
  G.cap = bad.length ? `Falla en ${bad.length}. El primero: <b>${GN[bad[0].g]} ${ofS(bad[0].s)}</b>, ${CN[bad[0].r.code]}.` : 'Todos llegan a lo que necesitan para trabajar.';
}
/** romper cada cosa por separado, y ver quién se queda sin red */
export function drill() {
  cancel();
  const S = snap(), all = parts(S), sp = spofs(S), island = sp.filter((x) => !x.net);
  const my = tok, ok = () => my === tok;
  G.path = [];
  G.last = null;
  const fin = () => {
    G.mark = Object.fromEntries(sp.map((x) => [x.id, 'bad' as const]));
    ev('drill', ...(island.length ? [] : ['drill-island']), ...(sp.length ? [] : ['drill-ok']));
    const t = sp.length ? `Simulacro: ${sp.length} de ${all.length} averías dejan a alguien sin red` : `Simulacro: ${all.length} averías, y ninguna deja a nadie sin red`;
    G.last = { t, ok: !sp.length };
    for (const x of sp.slice(0, 6).reverse()) log(`Si falla ${partN(x.id)}: ${x.net ? 'el campus se queda sin Internet' : `${x.hit.map((s) => SN[s]).join(', ')} sin servidores`}.`, false);
    log(t + '.', !sp.length);
    G.capN = sp.length ? '!' : '✓';
    G.cap = sp.length ? `En rojo, lo que no puede fallar solo. ${island.length ? `Aíslan edificios: ${island.length}.` : 'Ninguna aísla edificios: solo cortan Internet.'}` : 'Lo que se rompa, que se rompa. Hay otro camino para todos.';
  };
  if (UI.view !== 'lab') return fin();
  G.busy = true;
  void (async () => {
    for (const [i, id] of all.entries()) {
      if (!ok()) return;
      G.mark = { [id]: 'bad' };
      G.capN = String(i + 1);
      G.cap = `Se rompe <b>${partN(id)}</b>...`;
      await wait(210);
    }
    if (!ok()) return;
    fin();
    G.busy = false;
  })();
}
