<script lang="ts">
  import { onMount } from 'svelte';
  import Quiz from './Quiz.svelte';
  import type { QuizQ } from '../modules/types';
  import { store, isDone } from '../progress/store.svelte';
  import { MODULES } from '../data/curriculum';

  let { mod, questions }: { mod: string; questions: QuizQ[] } = $props();
  onMount(() => {
    store.init();
    store.visit(mod, 'test');
  });
  const best = $derived(store.p.modules[mod]?.quiz);
  const next = MODULES.filter((m) => m.prereqs.includes(mod));
  let wasDone = false;
  let unlocked = $state<typeof next>([]);
  function finish(score: number) {
    wasDone = isDone(store.p, mod);
    store.quizResult(mod, score);
    unlocked = !wasDone && score >= 0.7 ? next : [];
  }
  function disqualify() {
    store.quizResult(mod, 0);
  }
</script>

{#if best}
  <p class="mb-4 text-[16px] text-ink-2" data-best>Tu mejor nota: <b>{Math.round(best.best * 100)} %</b> {best.passed ? '· aprobado ✓' : '· aún sin aprobar'}</p>
{/if}
<Quiz {questions} onfinish={finish} ondisqualify={disqualify} title="Test">
  {#snippet children(score)}
    {#if score >= 0.7}
      {#if unlocked.length}
        <p class="text-[16px]">Has desbloqueado: {#each unlocked as m, i}{i ? ', ' : ''}<a href={`/m/${m.id}/`}>{m.title}</a>{#if !m.ready} (próximamente){/if}{/each}.</p>
      {:else if next.length}
        <p class="text-[16px]">Sigue con: {#each next as m, i}{i ? ', ' : ''}<a href={`/m/${m.id}/`}>{m.title}</a>{/each}.</p>
      {/if}
      <a class="btn pri" href="/catalogo/">Volver al catálogo</a>
    {:else}
      <a class="btn" href={`/m/${mod}/conceptos/`}>Repasar los conceptos</a>
    {/if}
  {/snippet}
</Quiz>

<style>
  .prev { font-size: 16px; color: var(--ink-2); margin-bottom: 16px; }
  .unl { font-size: 16px; }
</style>
