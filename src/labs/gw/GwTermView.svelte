<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev, node, endNodes, termNet, termPre, termRan, mainIf, gwOf, ipOf, WAN } from './store.svelte';
  import { UI } from '../shell/ui.svelte';

  const h = $derived(node(G.S.term));
  const i = $derived(h ? mainIf(h) : undefined);
  const sug = $derived.by(() => {
    const s = ['ip route'];
    const far = endNodes().find((x) => x.id !== h?.id && ipOf(x) && i && !x.ifs.some((f) => f.seg === i.seg) && x.id !== 'pc-t');
    if (far) s.push(`ip route get ${ipOf(far)}`, `ping -c 2 ${ipOf(far)}`);
    if (G.S.nodes.some((x) => x.id === 'pc-t')) s.push('traceroute 10.99.0.20');
    else s.push(`traceroute ${WAN[0].ip}`);
    s.push('route -n', 'ip neigh');
    return s;
  });
  function pickTerm(id: string) {
    G.S.term = id;
    gev.add('term-' + id);
  }
</script>

<!-- el select lleva una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    {#if UI.mode === 'libre'}
      <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
        <select class="appearance-auto" value={G.S.term} onchange={(e) => pickTerm((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
          {#each endNodes() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
        </select>
      </label>
    {:else}<b>Terminal de {h?.name ?? 'pc'}</b>{/if}
    <span class="flex flex-wrap gap-x-3 gap-y-1 items-baseline text-[14px] text-ink-2" data-term-cfg>
      <code class="text-[14.5px] font-bold">{i ? `${i.ip}/${i.prefix}` : 'sin IP'}</code>
      <span>{h && gwOf(h) ? `gateway ${gwOf(h)}` : 'sin gateway'}</span>
    </span>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={`Terminal de ${h?.name ?? 'pc'}`} hello="Aquí puedes ver y cambiar la tabla de rutas del equipo. Escribe help o pulsa una sugerencia." />
  {/key}
</div>
