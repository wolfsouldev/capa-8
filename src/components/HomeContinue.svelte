<script lang="ts">
  import { onMount } from 'svelte';
  import { store, xpOf, rankOf, isDone } from '../progress/store.svelte';
  import { MODULES, MODES, byId, levelOf } from '../data/curriculum';
  onMount(() => store.init());
  const last = $derived(store.p.last);
  const lm = $derived(last ? byId(last.module) : null);
  const xp = $derived(xpOf(store.p));
  const rank = $derived(rankOf(xp));
  const done = $derived(MODULES.filter((m) => isDone(store.p, m.id)).length);
  const next = $derived(MODULES.find((m) => m.ready && !isDone(store.p, m.id)));
  const modeName = (id: string) => MODES.find((m) => m.id === id)?.name ?? id;
</script>

{#if store.loaded && lm && last}
  <div class="sheet mt-8 flex flex-wrap items-center justify-between gap-4 border-2 border-ink px-6 py-4 shadow-[0_4px_0_var(--ink)]" data-continue-home>
    <div>
      <h3 class="mt-1 mb-0.5 text-[24px]">Sigue con «{lm.title}»</h3>
      <ul class="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-[15px] text-ink-2">
        <li>Módulo {lm.n}, modo {modeName(last.mode).toLowerCase()}</li>
        <li>{xp} XP, rango {rank.name}</li>
        <li>{done} {done === 1 ? 'módulo completado' : 'módulos completados'}</li>
      </ul>
    </div>
    <div class="flex flex-wrap gap-2">
      <a class="btn pri" href={`/m/${lm.id}/${last.mode}/`}>Continuar</a>
      {#if next && next.id !== lm.id}<a class="btn" href={`/m/${next.id}/`}>Siguiente: {next.title}</a>{/if}
    </div>
  </div>
{/if}
