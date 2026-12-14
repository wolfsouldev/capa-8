<script lang="ts">
  import { onMount } from 'svelte';
  import { store, stateOf, missingPrereqs } from '../progress/store.svelte';
  import { byId } from '../data/curriculum';

  let { id }: { id: string } = $props();
  onMount(() => store.init());
  const st = $derived(store.loaded ? stateOf(store.p, id) : 'disponible');
  const miss = $derived(store.loaded ? missingPrereqs(store.p, id) : []);
  const m = byId(id)!;
</script>

{#if st === 'bloqueado'}
  <div class="gate fixed inset-0 z-90 grid place-items-center bg-paper-glass p-5 backdrop-blur-[4px]" role="dialog" aria-modal="true" aria-label="Módulo bloqueado">
    <div class="sheet tape max-w-[520px] px-8 pt-8 pb-6">
      <div class="mb-3 grid size-13.5 place-items-center rounded-full bg-ink" aria-hidden="true">
        <svg class="w-6.5 fill-none stroke-paper stroke-2" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
      </div>
      <h2 class="text-[28px]">Antes de «{m.title}»</h2>
      <p>Este módulo da por sabido lo que se ve en:</p>
      <ul class="pl-[1.2em]">
        {#each miss as x}
          <li class="my-1"><a href={`/m/${x.id}/`}><b>Módulo {x.n}:</b> {x.title}</a></li>
        {/each}
      </ul>
      <p class="mut text-[15px]">Se desbloquea al aprobar su test. Si ya lo sabes, puedes hacer la <a href="/ubicacion/">prueba de ubicación</a> o entrar igualmente.</p>
      <div class="mt-4 flex flex-wrap gap-2">
        <a class="btn pri" href={`/m/${miss[0]?.id}/`}>Ir al módulo {miss[0]?.n}</a>
        <button class="btn" data-override onclick={() => store.setOverride(id)}>Entrar igualmente</button>
      </div>
    </div>
  </div>
{/if}
