<script lang="ts">
  import { onMount } from 'svelte';
  import Quiz from './Quiz.svelte';
  import { PLACEMENT, recommend } from '../data/placement';
  import { store } from '../progress/store.svelte';
  import { LEVELS, MODULES, levelOf, type LevelId } from '../data/curriculum';

  onMount(() => store.init());
  let res = $state<ReturnType<typeof recommend> | null>(null);
  function finish(score: number, right: boolean[]) {
    res = recommend(right);
    store.setPlacement(res.level, score);
  }
  const prev = $derived(store.p.placement);
  const first = (l: LevelId | 'fin') => (l === 'fin' ? MODULES.find((m) => m.level === 'avanzado') : MODULES.find((m) => m.level === l && m.ready) ?? MODULES.find((m) => m.level === l))!;
  const name = (l: LevelId | 'fin') => (l === 'fin' ? 'Lo dominas todo' : levelOf(l).name);
</script>

{#if prev && !res}
  <p class="mb-4 text-[16px]">Ya hiciste la prueba: te recomendó <b>{name(prev.level)}</b> ({Math.round(prev.score * 100)} %). Puedes repetirla.</p>
{/if}
<Quiz questions={PLACEMENT} onfinish={finish} title="Prueba" pass={0} shuffle={false}>
  {#snippet children()}
    {#if res}
      {@const r = res}
      <div class="mt-2 mb-4 rounded-[10px] border-[1.5px] border-ink bg-sheet p-4" data-rec={r.level}>
        <h4 class="mt-1 mb-2 text-[22px]">{r.level === 'fin' ? 'Ya dominas el temario: ve al proyecto final' : `Te recomendamos empezar en el nivel ${name(r.level)}`}</h4>
        <ul class="mt-0 mb-2 grid list-none gap-2 p-0">
          {#each LEVELS as l}<li class="lv-{l.id} grid grid-cols-[100px_1fr_40px] items-center gap-2 font-mono text-[13px]"><b class="font-display text-[15px]">{l.name}</b><span class="bar"><i style="width:{(r.per[l.id] / 5) * 100}%"></i></span>{r.per[l.id]}/5</li>{/each}
        </ul>
        {#if r.level !== 'basico'}<p>Los módulos de los niveles anteriores quedan <b>convalidados</b>: no bloquean nada, pero puedes repasarlos cuando quieras.</p>{/if}
        <div class="flex flex-wrap gap-2">
          <a class="btn pri" href={`/m/${first(r.level).id}/`}>Empezar por {first(r.level).title}</a>
          <a class="btn" href={r.level === 'fin' ? '/catalogo/' : `/catalogo/#${r.level}`}>Ver el nivel en el catálogo</a>
        </div>
      </div>
    {/if}
  {/snippet}
</Quiz>

<style>
  .prev { font-size: 16px; margin-bottom: 16px; }
  .rec { margin: 8px 0 16px; padding: 16px 16px; border-radius: 10px; background: var(--sheet); border: 1.5px solid var(--ink); }
  h4 { font-size: 22px; margin: 4px 0 8px; }
  .per { list-style: none; padding: 0; display: grid; gap: 8px; margin: 0 0 8px; }
  .per li { display: grid; grid-template-columns: 100px 1fr 40px; gap: 8px; align-items: center; font-family: var(--fm); font-size: 13px; }
  .per b { font-family: var(--fd); font-size: 15px; }
  .bt { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
