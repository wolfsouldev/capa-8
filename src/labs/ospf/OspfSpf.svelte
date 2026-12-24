<script lang="ts">
  import { G, K, gev, pos, RS, nameOf } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { graph, spfRun } from '../../engine/ospf';

  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3 min-w-0 content-start';
  const SEL = 'appearance-auto text-[14.5px] font-semibold text-ink';
  const k = $derived(K());
  $effect(() => {
    gev.add('view-spf');
  });
  const areas = $derived(k.areas[G.spf.root] ?? []);
  const area = $derived(areas.includes(G.spf.area) ? G.spf.area : (areas[0] ?? 0));
  const edges = $derived(areas.length ? graph(k, G.spf.root, area) : []);
  const st = $derived(spfRun(edges, G.spf.order));
  const over = $derived(st.done.length > 0 && !st.cand.length && edges.length > 0);
  $effect(() => {
    if (over) {
      gev.add('spf-done');
      gev.add('spf-done-' + G.spf.root);
    }
  });
  function reset(root = G.spf.root) {
    G.spf.root = root;
    G.spf.order = [root];
    G.spf.bad = '';
    gev.add('spf-root-' + root);
  }
  function guess(id: string) {
    const c = st.cand.find((x) => x.id === id);
    if (!c) return;
    const min = st.cand[0].d;
    gev.add('spf-step');
    if (c.d === min) {
      G.spf.order = [...G.spf.order, id];
      G.spf.bad = '';
      gev.add('spf-ok');
    } else {
      G.spf.bad = id;
      gev.add('spf-bad');
      toast(`${nameOf(id)} está a ${c.d}, pero hay otro más cerca. Dijkstra saca siempre el más barato.`, 'e');
    }
  }
  const lines = $derived.by(() => {
    const m = new Map<string, { a: string; b: string; ab: number; ba: number }>();
    for (const e of edges) {
      const [a, b] = [e.a, e.b].sort();
      const q = m.get(a + b) ?? { a, b, ab: 0, ba: 0 };
      if (e.a === a) q.ab = e.cost;
      else q.ba = e.cost;
      m.set(a + b, q);
    }
    return [...m.values()];
  });
  const at = (id: string) => {
    const Q: Record<string, [number, number]> = { r2: [90, 70], r3: [90, 310], r1: [280, 190], r4: [470, 70], r5: [470, 310], r6: [650, 310] };
    const [x, y] = Q[id] ?? [pos(id).x * 0.6, pos(id).y * 0.6];
    return { x, y };
  };
  const inTree = (a: string, b: string) => st.done.some((n) => (n.id === a && n.via === b) || (n.id === b && n.via === a));
  const isCand = (a: string, b: string) => st.cand.some((n) => (n.id === a && n.via === b) || (n.id === b && n.via === a));
  const nodes = $derived([...new Set([G.spf.root, ...edges.flatMap((e) => [e.a, e.b])])].filter((x) => RS.includes(x)));
  const first = (id: string): string => {
    const n = st.done.find((x) => x.id === id);
    return !n?.via ? '-' : n.via === G.spf.root ? id : first(n.via);
  };
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-3 auto-rows-max">
  <section class={SEC}>
    <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[14px] text-mute">
      <label class="flex gap-2 items-center">El árbol que calcula <select class={SEL} value={G.spf.root} onchange={(e) => reset((e.currentTarget as HTMLSelectElement).value)} data-spf-root>{#each RS as r (r)}<option value={r}>{nameOf(r)}</option>{/each}</select></label>
      {#if areas.length > 1}<label class="flex gap-2 items-center">en el área <select class={SEL} value={String(area)} onchange={(e) => { G.spf.area = +(e.currentTarget as HTMLSelectElement).value; reset(); }} data-spf-area>{#each areas as a (a)}<option value={String(a)}>{a}</option>{/each}</select></label>{/if}
      <button class="btn sm whitespace-nowrap" onclick={() => guess(st.cand[0].id)} disabled={!st.cand.length} data-spf-next>Siguiente paso</button>
      <button class="btn sm ghost whitespace-nowrap" onclick={() => reset()} data-spf-reset>Empezar de nuevo</button>
    </div>
    <p class="m-0 text-[14.5px] text-ink-2">{over ? `Terminado: ${nameOf(G.spf.root)} ya sabe el camino más barato a cada router. Eso va a su tabla de rutas.` : edges.length ? '¿Cuál entra ahora en el árbol? Pulsa el candidato con el coste total más bajo, o deja que lo haga el router con «Siguiente paso».' : `${nameOf(G.spf.root)} no tiene vecinos en FULL: no hay mapa que recorrer.`}</p>
  </section>

  <div class="grid gap-3 grid-cols-[minmax(0,1.7fr)_minmax(230px,1fr)] max-lg:grid-cols-1">
    <section class={[SEC, 'p-1']}>
      <svg viewBox="0 0 740 380" class="w-full block select-none" role="group" aria-label={`Grafo de routers del área ${area}, con el árbol de ${nameOf(G.spf.root)}`} data-spf-graph>
        {#each lines as l (l.a + l.b)}
          {@const p = at(l.a)}
          {@const q = at(l.b)}
          {@const tree = inTree(l.a, l.b)}
          {@const t = l.ab === l.ba ? String(l.ab) : `${nameOf(l.a)}:${l.ab} ${nameOf(l.b)}:${l.ba}`}
          {@const w = t.length * 8 + 14}
          <path d={`M${p.x} ${p.y}L${q.x} ${q.y}`} class={['fill-none', tree ? 'stroke-ok' : isCand(l.a, l.b) ? 'stroke-acc' : 'stroke-line-2']} stroke-width={tree ? 8 : 4} stroke-dasharray={!tree && isCand(l.a, l.b) ? '9 7' : undefined} />
          <rect x={(p.x + q.x) / 2 - w / 2} y={(p.y + q.y) / 2 - 12} width={w} height="24" rx="7" class="fill-sheet stroke-line-2" />
          <text x={(p.x + q.x) / 2} y={(p.y + q.y) / 2 + 5} text-anchor="middle" class="font-mono font-bold text-[13px] fill-ink">{t.replace(/ /g, '\u00a0')}</text>
        {/each}
        {#each nodes as id (id)}
          {@const p = at(id)}
          {@const d = st.done.find((n) => n.id === id)}
          {@const c = st.cand.find((n) => n.id === id)}
          <g class={['focus-visible:outline-none group', c && 'cursor-pointer']} role="button" tabindex={c ? 0 : -1} aria-disabled={!c} aria-label={`${nameOf(id)}${d ? `, en el árbol a ${d.d}` : c ? `, candidato a ${c.d}` : ', sin descubrir'}`} onclick={() => guess(id)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), guess(id))}>
            <circle cx={p.x} cy={p.y} r="36" class={[d ? 'fill-ok stroke-ok-ink' : c ? (G.spf.bad === id ? 'fill-bad-t stroke-bad' : 'fill-acc-t stroke-acc group-hover:stroke-ink') : 'fill-paper-2 stroke-line-2', 'stroke-3']} />
            <text x={p.x} y={p.y - 1} text-anchor="middle" class={['font-display font-bold text-[17px]', d ? 'fill-on-color' : 'fill-ink']}>{nameOf(id)}</text>
            <text x={p.x} y={p.y + 17} text-anchor="middle" class={['font-mono font-bold text-[13px]', d ? 'fill-on-color' : c ? 'fill-acc-d' : 'fill-mute']}>{d ? d.d : c ? c.d : '?'}</text>
          </g>
        {/each}
      </svg>
    </section>
    <div class="grid gap-3 content-start">
      <section class={SEC} data-spf-cands>
        <h3 class="m-0 font-display text-[16px]">Candidatos</h3>
        {#each st.cand as c (c.id)}
          <button class={['flex justify-between gap-2 items-center rounded-lg border-[1.5px] py-1.5 px-3 cursor-pointer text-[14.5px] whitespace-nowrap hover:border-ink', G.spf.bad === c.id ? 'bg-bad-t border-bad' : 'bg-acc-t border-acc']} onclick={() => guess(c.id)} data-spf-cand={c.id}><span><b>{nameOf(c.id)}</b> por {nameOf(c.via!)}</span><b class="font-mono">{c.d}</b></button>
        {:else}<p class="m-0 text-[14px] text-mute">No queda ninguno.</p>{/each}
      </section>
      <section class={SEC}>
        <h3 class="m-0 font-display text-[16px]">En el árbol</h3>
        <table class="border-collapse w-full text-[14px]" data-spf-tree>
          <thead><tr class="text-left text-[12.5px] text-mute"><th class="font-normal pb-1">Router</th><th class="font-normal pb-1">Coste</th><th class="font-normal pb-1">Primer salto</th></tr></thead>
          <tbody>{#each st.done as n (n.id)}<tr class="border-t border-paper-2"><td class="py-1 font-bold">{nameOf(n.id)}</td><td class="py-1 font-mono">{n.d}</td><td class="py-1">{n.via ? nameOf(first(n.id)) : 'soy yo'}</td></tr>{/each}</tbody>
        </table>
      </section>
    </div>
  </div>
</div>
