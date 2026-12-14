<script lang="ts">
  import { onMount } from 'svelte';
  import Quiz from './Quiz.svelte';
  import type { QuizQ } from '../modules/types';
  import { store, levelComplete, isDone } from '../progress/store.svelte';
  import { modulesOfLevel, levelOf, type LevelId } from '../data/curriculum';

  let { level, pool }: { level: LevelId; pool: (QuizQ & { tag?: string })[] } = $props();
  onMount(() => store.init());
  const lv = levelOf(level);
  const ms = modulesOfLevel(level);
  const open = $derived(levelComplete(store.p, level));
  const ex = $derived(store.p.exams[level]);
  let name = $state('');
  $effect(() => {
    if (ex?.name && !name) name = ex.name;
  });
  // 15 preguntas al azar del banco de los tests del nivel
  const pick = $derived.by(() => {
    const a = pool.slice();
    for (let k = a.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [a[k], a[j]] = [a[j], a[k]];
    }
    return a.slice(0, 15);
  });
  function finish(score: number) {
    store.examResult(level, score);
  }
  function disqualify() {
    store.examResult(level, 0);
  }
  function saveName() {
    if (name.trim()) store.setExamName(level, name.trim());
  }
</script>

{#if !store.loaded}
  <p class="mut">Cargando…</p>
{:else if !open}
  <div data-exam-locked>
    <h3 class="text-[22px]">El examen se abre al completar todos los módulos del nivel {lv.name}</h3>
    <ul class="grid list-none grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2 p-0">
      <!-- mb-5 en los completados: lo heredaban de la regla .ok de la caja de aprobado; se mantiene igual -->
      {#each ms as m}
        {@const d = isDone(store.p, m.id)}
        <li class={['flex items-center gap-2 rounded-lg p-2 text-[15px]', d ? 'mb-5 bg-ok-t' : 'bg-paper-2', !m.ready && 'opacity-65']}>
          <span class="w-4 font-extrabold">{d ? '✓' : m.ready ? '○' : '…'}</span><a class="text-ink" href={`/m/${m.id}/`}>{m.n}. {m.title}</a>{#if !m.ready}<small class="ml-auto font-mono text-[11px] text-mute">próximamente</small>{/if}
        </li>
      {/each}
    </ul>
    <p class="mut">Un módulo cuenta como completado cuando apruebas su test (o queda convalidado por la prueba de ubicación).</p>
  </div>
{:else}
  {#if ex?.passed}
    <div class="mb-5 rounded-[10px] bg-ok-t p-4">
      <p>Aprobaste con un <b>{Math.round(ex.score * 100)} %</b>. Escribe tu nombre tal como quieres que salga en el certificado:</p>
      <div class="flex flex-wrap gap-2"><input class="min-w-[220px] flex-1 rounded-lg border-[1.5px] border-field px-3 py-2 font-[inherit] text-[16px] leading-[inherit]" bind:value={name} placeholder="Nombre y apellidos" maxlength="60" /><button class="btn" onclick={saveName}>Guardar</button><a class="btn pri" href={`/certificado/${level}/`} onclick={saveName}>Ver el certificado</a></div>
    </div>
  {/if}
  <Quiz questions={pick} onfinish={finish} ondisqualify={disqualify} title="Examen" pass={0.75} />
{/if}
