<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { IP, iev, host, endHosts, termNet, termRan, WAN } from './store.svelte';
  import { UI } from '../shell/ui.svelte';

  const h = $derived(host(IP.S.term));
  const sug = $derived.by(() => {
    const me = h;
    const other = endHosts().find((x) => x.id !== me?.id && x.ip);
    const s = ['ip a', 'ip route'];
    if (me?.ip) s.push(`ipcalc ${me.ip}/${me.prefix}`);
    if (other) s.push(`ping -c 2 ${other.ip}`);
    if (me?.gw) s.push(`ping -c 2 ${WAN[0].ip}`);
    return s;
  });
  function pickTerm(id: string) {
    IP.S.term = id;
    iev.add('term-' + id);
  }
</script>

<!-- el select lleva una clase (inocua) para no recibir el estilo global de select:not([class]), como antes -->
<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    {#if UI.mode === 'libre'}
      <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
        <select class="appearance-auto" value={IP.S.term} onchange={(e) => pickTerm((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
          {#each endHosts() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
        </select>
      </label>
    {:else}<b>Terminal de {h?.name ?? 'pc'}</b>{/if}
    <span class="flex flex-wrap gap-x-3 gap-y-1 items-baseline text-[14px] text-ink-2" data-term-cfg>
      <code class="text-[14.5px] font-bold">{h?.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</code>
      <span>{h?.gw ? `gateway ${h.gw}` : 'sin gateway'}</span>
    </span>
  </div>
  {#key IP.S.term}
    <Terminal net={termNet} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={`Terminal de ${h?.name ?? 'pc'}`} hello="Lo que cambies aquí con sudo se ve también en la Red del aula. Escribe help o pulsa una sugerencia." />
  {/key}
</div>

<style>
  .tv { flex: 1; min-height: 0; overflow: auto; padding: 12px 16px; display: grid; gap: 8px; align-content: start; }
  .who { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; font-size: 15px; }
  .who label { display: flex; gap: 8px; align-items: center; color: var(--mute); font-size: 14px; }
  .cfg { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; font-size: 14px; color: var(--ink-2); }
  .cfg code { font-size: 14.5px; font-weight: 700; }
</style>
