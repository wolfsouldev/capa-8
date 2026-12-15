<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { A, aev, host, endHosts, router, termNet, termPre, termRan, WAN } from './store.svelte';
  import { UI } from '../shell/ui.svelte';

  const h = $derived(host(A.S.term));
  const sug = $derived.by(() => {
    const other = endHosts().find((x) => x.id !== h?.id && x.ip && x.on);
    const s = ['ip neigh'];
    if (other) s.push(`ping -c 2 ${other.ip}`);
    const r = router();
    if (r) s.push(`ping -c 1 ${r.ip}`);
    if (other) s.push(`sudo arping -c 2 ${other.ip}`);
    s.push('sudo ip neigh flush all');
    if (A.S.internet) s.push(`ping -c 1 -t 1 ${WAN[0].ip}`);
    return s;
  });
  function pickTerm(id: string) {
    A.S.term = id;
    aev.add('term-' + id);
  }
</script>

<!-- el select lleva una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    {#if UI.mode === 'libre'}
      <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
        <select class="appearance-auto" value={A.S.term} onchange={(e) => pickTerm((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
          {#each endHosts() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
        </select>
      </label>
    {:else}<b>Terminal de {h?.name ?? 'pc'}</b>{/if}
    <span class="flex flex-wrap gap-x-3 gap-y-1 items-baseline text-[14px] text-ink-2" data-term-cfg>
      <code class="text-[14.5px] font-bold">{h?.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</code>
      <code class="text-[13px]">{h?.mac}</code>
      <span>{h?.gw ? `gateway ${h.gw}` : 'sin gateway'}</span>
    </span>
  </div>
  {#key A.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={`Terminal de ${h?.name ?? 'pc'}`} hello="Todo lo que hagas aquí sale en la Captura y cambia la caché ARP del equipo. Escribe help o pulsa una sugerencia." />
  {/key}
</div>
