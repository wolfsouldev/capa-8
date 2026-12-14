<script lang="ts">
  import { onMount } from 'svelte';
  import { store, stateOf } from '../progress/store.svelte';
  interface Item { id: string; t: string; sec: number; text: string }
  let { mod, sections, items, current }: { mod: string; sections: string[]; items: Item[]; current: string } = $props();
  let q = $state('');
  onMount(() => {
    store.init();
    // centra la ficha actual dentro del índice, sin mover la página (en móvil el índice va al final)
    const l = document.querySelector('.cxl');
    const a = l?.querySelector('.on');
    if (l && a && l.scrollHeight > l.clientHeight + 4) l.scrollTop += a.getBoundingClientRect().top - l.getBoundingClientRect().top - l.clientHeight / 2;
  });
  // solo cuenta como leído si el módulo no está bloqueado (o tras «entrar igualmente»)
  $effect(() => {
    if (store.loaded && stateOf(store.p, mod) !== 'bloqueado') store.readConcept(mod, current);
  });
  const read = $derived(store.p.modules[mod]?.concepts ?? {});
  const hit = (c: Item) => !q.trim() || (c.t + ' ' + c.text).toLowerCase().includes(q.trim().toLowerCase());
  const n = $derived(Object.keys(read).filter((k) => items.some((i) => i.id === k)).length);
</script>

<div class="grid gap-2 border-b border-line px-4 pt-4 pb-2">
  <div class="font-mono text-[12px] text-mute"><b class="text-[15px] text-ink">{n}</b>/{items.length} leídos</div>
  <div class="bar h-1.5"><i style="width:{(n / items.length) * 100}%"></i></div>
  <input class="rounded-full border-[1.5px] border-field bg-sheet px-3 py-2 font-[inherit] text-[15px] leading-[inherit]" type="search" placeholder="Buscar un concepto…" bind:value={q} aria-label="Buscar un concepto" />
</div>
<div class="cxl overflow-auto px-2 pt-1 pb-4">
  {#each sections as s, si}
    {@const it = items.map((c, i) => [c, i] as const).filter(([c]) => c.sec === si && hit(c))}
    {#if it.length}
      <h4 class="mx-2 mt-4 mb-2 font-body text-[11px] font-semibold text-mute">{s}</h4>
      {#each it as [c, i]}
        {@const on = c.id === current}
        <a
          href={`/m/${mod}/conceptos/${c.id}/`}
          class={['flex items-center gap-2 rounded-lg p-2 text-[15px] leading-tight no-underline', on ? 'on bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2 hover:text-ink']}
          data-cid={c.id}
        >
          <i class={['grid size-6 flex-none place-items-center rounded-full font-display text-[12px] font-extrabold not-italic', on ? 'bg-l2 text-ink' : read[c.id] ? 'bg-ok-t text-ok' : 'bg-paper-2 text-ink-2']}>{read[c.id] && !on ? '✓' : i + 1}</i><span>{c.t}</span>
        </a>
      {/each}
    {/if}
  {/each}
  {#if !items.some(hit)}<p class="mut p-2 text-[14px]">No hay conceptos con ese texto.</p>{/if}
</div>
