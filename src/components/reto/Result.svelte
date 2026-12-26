<script lang="ts">
  import { PASS, gradeRun, isRight, type Ans, type ModInfo } from '../../engine/reto';
  import type { QuizQ } from '../../modules/types';
  import type { Outcome } from './Runner.svelte';
  import { dur } from './fmt';
  let { o, mods, onagain, onweak, onsetup }: { o: Outcome; mods: Record<string, ModInfo>; onagain: () => void; onweak: (ids: string[]) => void; onsetup: () => void } = $props();

  const g = $derived(gradeRun(o.items, o.got, o.hints));
  const pct = $derived(Math.round(g.score * 100));
  const pass = $derived(g.score >= PASS);
  const topics = $derived(Object.entries(g.by).map(([id, [a, b]]) => ({ m: mods[id], a, b, r: a / b })).sort((x, y) => x.r - y.r || x.m.n - y.m.n));
  const weak = $derived(topics.filter((t) => t.r < PASS).map((t) => t.m.id));
  let only = $state(true);
  const rows = $derived(o.items.map((it, k) => ({ it, k })).filter(({ k }) => !only || o.got[k] < 1));

  const said = (q: QuizQ, a: Ans) =>
    a == null ? 'Sin contestar' : q.kind === 'order' ? (a as number[]).map((j) => q.opts[j]).join(' → ') : q.kind === 'many' ? (a as number[]).slice().sort((x, y) => x - y).map((j) => q.opts[j]).join('; ') : q.opts[a as number];
  const good = (q: QuizQ) => (q.kind === 'order' ? q.opts.join(' → ') : q.kind === 'many' ? (q.a as number[]).map((j) => q.opts[j]).join('; ') : q.opts[q.a as number]);
  const n = (x: number) => String(x).replace('.', ',');
</script>

<div class={['flex items-center gap-6 rounded-xl border-[1.5px] p-6 max-sm:flex-col max-sm:items-start max-sm:gap-3', pass ? 'border-ok bg-ok-t' : 'border-bad-line bg-bad-t']} data-result={pass ? 'pass' : 'fail'}>
  <div class="font-display text-[72px] leading-none font-extrabold" data-score={pct}>{pct}<small class="text-[30px]">%</small></div>
  <div>
    <h2 class="m-0 text-[28px]" tabindex="-1" data-result-title>{pass ? '¡Reto superado!' : 'Todavía no'}</h2>
    <p class="mb-2 text-[17px]">
      {#if o.end === 'tiempo'}Se acabó el tiempo y se corrigió como estaba. {:else if o.end === 'salida'}Saliste demasiadas veces de la pantalla y el reto se cerró. {/if}{n(g.pts)} de {g.max} puntos en {dur(o.used)}{#if g.q[1]}, {g.q[0]} de {g.q[1]} preguntas{/if}{#if g.labs[1]}{g.q[1] ? ' y ' : ', '}{g.labs[1] === 1 ? (g.labs[0] ? 'el laboratorio completo' : 'el laboratorio sin completar') : `${g.labs[0]} de ${g.labs[1]} laboratorios completos`}{/if}.{#if g.hints} Pediste {g.hints} {g.hints === 1 ? 'pista' : 'pistas'}{g.lost ? `, que ${g.hints === 1 ? 'te quitó' : 'te quitaron'} ${n(g.lost)} puntos` : ''}.{/if}
    </p>
    <div class="flex flex-wrap gap-2">
      <button class="btn pri" onclick={onagain} data-again-reto>Otro reto igual</button>
      {#if weak.length}<button class="btn" onclick={() => onweak(weak)} data-weak-reto>Insistir en lo que falló</button>{/if}
      <button class="btn" onclick={onsetup}>Cambiar los temas</button>
    </div>
  </div>
</div>

<h3 class="mt-8 mb-3 text-[22px]">Por temas</h3>
<ul class="grid list-none gap-2 p-0">
  {#each topics as t (t.m.id)}
    <li class="grid grid-cols-[minmax(0,1.2fr)_minmax(80px,1fr)_auto_auto] items-center gap-4 rounded-[10px] border border-line bg-sheet px-4 py-2 max-sm:grid-cols-[1fr_auto] max-sm:gap-x-3 max-sm:gap-y-1">
      <b class="min-w-0">{t.m.n}. {t.m.title}</b>
      <span class="h-2.5 overflow-hidden rounded-full bg-paper-2 max-sm:order-3" aria-hidden="true"><i class={['block h-full rounded-full', t.r >= PASS ? 'bg-ok' : 'bg-bad']} style:width="{t.r * 100}%"></i></span>
      <span class="font-mono text-[14px] whitespace-nowrap">{n(t.a)} / {t.b}</span>
      <a class="text-[15px] max-sm:order-4" href={`/m/${t.m.id}/conceptos/`}>Repasar</a>
    </li>
  {/each}
</ul>

<div class="mt-8 mb-3 flex flex-wrap items-center justify-between gap-3">
  <h3 class="m-0 text-[22px]">Corrección</h3>
  <label class="flex cursor-pointer items-center gap-2 text-[15px]"><input class="size-4.5 accent-ink" type="checkbox" bind:checked={only} />Ver solo los fallos</label>
</div>
{#if !rows.length}<p class="rounded-lg bg-ok-t px-4 py-3">Ni un fallo. Quita la casilla si quieres repasarlo entero.</p>{/if}
<ol class="grid list-none gap-3 p-0" data-review>
  {#each rows as { it, k } (k)}
    {@const full = o.got[k] === 1}
    <li class={['rounded-[10px] border-l-4 bg-sheet px-4 py-3 text-[16px] shadow-sheet', full ? 'border-l-ok' : 'border-l-bad']}>
      <small class="block font-mono text-[12.5px] text-mute">{it.kind === 'q' ? 'Pregunta' : 'Laboratorio'} {k + 1}, {mods[it.mod].title}{o.hints[k] ? `, con ${o.hints[k] === 1 ? 'una pista' : `${o.hints[k]} pistas`}` : ''}</small>
      {#if it.kind === 'q'}
        <p class="mt-1 mb-2 font-bold">{@html it.q.q}</p>
        <p class="m-0"><b class={full ? 'text-ok-ink' : 'text-bad-ink'}>{isRight(it.q, o.ans[k]) ? '✓' : '✕'} Tu respuesta:</b> {said(it.q, o.ans[k])}</p>
        {#if !full}<p class="m-0"><b class="text-ok-ink">✓ Correcta:</b> {good(it.q)}</p>{/if}
        <p class="mt-2 mb-0 text-[15px] text-ink-2">{it.q.why}</p>
      {:else}
        {@const r = o.labs[k]}
        <p class="mt-1 mb-2 font-bold">{it.title} <span class="font-normal text-mute">({it.lvl.toLowerCase()}, {Math.round(o.got[k] * 100)} %)</span></p>
        {#if r}
          <ul class="m-0 grid list-none gap-1 p-0 text-[15px]">
            {#each r.now as [t, ok], j}<li class={['flex gap-2 rounded-md px-2 py-1', ok ? 'bg-ok-t' : 'bg-bad-t']}><span class="w-3.5 font-extrabold">{ok ? '✓' : '✕'}</span><span>{t}{#if ok && r.base[j]}<span class="text-mute"> (ya estaba bien al empezar)</span>{/if}</span></li>{/each}
          </ul>
        {:else}<p class="m-0">No llegaste a abrirlo.</p>{/if}
        {#if !full}<p class="mt-2 mb-0 text-[15px]"><a href={`/m/${it.mod}/retos/?n=${it.n}`}>Hacerlo con calma y con pistas</a></p>{/if}
      {/if}
    </li>
  {/each}
</ol>
