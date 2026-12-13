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
  <div class="lock" data-exam-locked>
    <h3>El examen se abre al completar todos los módulos del nivel {lv.name}</h3>
    <ul class="ms">
      {#each ms as m}
        {@const d = isDone(store.p, m.id)}
        <li class:ok={d} class:soon={!m.ready}><span>{d ? '✓' : m.ready ? '○' : '…'}</span><a href={`/m/${m.id}/`}>{m.n}. {m.title}</a>{#if !m.ready}<small>próximamente</small>{/if}</li>
      {/each}
    </ul>
    <p class="mut">Un módulo cuenta como completado cuando apruebas su test (o queda convalidado por la prueba de ubicación).</p>
  </div>
{:else}
  {#if ex?.passed}
    <div class="ok">
      <p>Aprobaste con un <b>{Math.round(ex.score * 100)} %</b>. Escribe tu nombre tal como quieres que salga en el certificado:</p>
      <div class="nm"><input bind:value={name} placeholder="Nombre y apellidos" maxlength="60" /><button class="btn" onclick={saveName}>Guardar</button><a class="btn pri" href={`/certificado/${level}/`} onclick={saveName}>Ver el certificado</a></div>
    </div>
  {/if}
  <Quiz questions={pick} onfinish={finish} ondisqualify={disqualify} title="Examen" pass={0.75} />
{/if}

<style>
  .lock h3 { font-size: 22px; }
  .ms { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 8px; }
  .ms li { display: flex; gap: 8px; align-items: center; padding: 8px 8px; border-radius: 8px; background: var(--paper-2); font-size: 15px; }
  .ms li.ok { background: var(--ok-t); }
  .ms li.soon { opacity: 0.65; }
  .ms span { font-weight: 800; width: 16px; }
  .ms small { margin-left: auto; font-family: var(--fm); font-size: 11px; color: var(--mute); }
  .ms a { color: var(--ink); }
  .ok { padding: 16px 16px; border-radius: 10px; background: var(--ok-t); margin-bottom: 20px; }
  .nm { display: flex; flex-wrap: wrap; gap: 8px; }
  .nm input { flex: 1; min-width: 220px; font: inherit; font-size: 16px; padding: 8px 12px; border-radius: 8px; border: 1.5px solid var(--field); }
</style>
