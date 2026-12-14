<script lang="ts">
  import { onMount } from 'svelte';
  import { store } from '../progress/store.svelte';
  import { levelOf, modulesOfLevel, type LevelId } from '../data/curriculum';
  let { level }: { level: LevelId } = $props();
  onMount(() => store.init());
  const ex = $derived(store.p.exams[level]);
  const lv = levelOf(level);
  const date = $derived(ex ? new Date(ex.at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  let name = $state('');
  $effect(() => {
    if (ex?.name && !name) name = ex.name;
  });
</script>

{#if !store.loaded}
  <p>Cargando…</p>
{:else if !ex?.passed}
  <div class="py-8">
    <h2>Aún no hay certificado del nivel {lv.name}</h2>
    <p>Aparece aquí cuando apruebas el examen del nivel con un 75 % o más.</p>
    <a class="btn pri" href={`/examen/${level}/`}>Ir al examen</a>
  </div>
{:else}
  <div class="no-print mb-4 flex flex-wrap gap-2">
    <input class="min-w-[220px] flex-1 rounded-lg border-[1.5px] border-field px-3 py-2 font-[inherit] text-[16px] leading-[inherit]" bind:value={name} placeholder="Tu nombre" aria-label="Nombre en el certificado" />
    <button class="btn" onclick={() => store.setExamName(level, name.trim())}>Guardar nombre</button>
    <button class="btn pri" onclick={() => window.print()}>Imprimir o guardar en PDF</button>
  </div>
  <article class="lv-{level} aspect-[1.414] border-2 border-ink bg-sheet p-4 shadow-sheet-lg print:shadow-none">
    <div class="cert-in flex h-full flex-col items-center justify-center gap-2 border-[1.5px] border-dashed border-lv p-[clamp(20px,5%,56px)] text-center">
      <div class="mb-4 flex items-center gap-2"><span class="flex flex-col items-center gap-1">{#each [1, 2, 3, 4, 5, 6, 7] as i}<i class="h-1 rounded-[2px] bg-ink" style="width:{40 + i * 6}px"></i>{/each}</span><b class="font-display text-[32px]">Capa<em class="font-hand text-[1.3em] text-l8 not-italic">8</em></b></div>
      <h1 class="m-0 text-[length:clamp(20px,2.4vw,28px)]">Certificado del nivel {lv.name}</h1>
      <p class="my-2 border-b-[1.5px] border-ink px-8 pt-0 pb-1 font-hand text-[length:clamp(40px,7vw,72px)] text-acc-d">{name || 'Tu nombre aquí'}</p>
      <p class="max-w-[32em] text-[length:clamp(16px,2vw,21px)]">ha superado el examen del nivel <b>{lv.name}</b> ({lv.range}) del curso de redes Capa 8, con una nota de <b>{Math.round(ex.score * 100)} %</b>.</p>
      <p class="mt-2 max-w-[60em] text-[12.5px] text-mute">{modulesOfLevel(level).map((m) => m.title).join(', ')}</p>
      <div class="mt-6 flex w-full items-end justify-between font-mono text-[13px]"><span>{date}</span><span class="hand text-[24px]">Capa 8, cuaderno de laboratorio</span></div>
    </div>
  </article>
{/if}

<style>
  /* cuadrícula de cuaderno de fondo */
  .cert-in { background-image: linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px); background-size: 22px 22px; }
</style>
