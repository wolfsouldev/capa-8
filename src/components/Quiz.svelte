<script lang="ts">
  // Test reutilizable: módulo, prueba de ubicación y examen de nivel.
  import { onMount } from 'svelte';
  import type { Snippet } from 'svelte';
  import type { QuizQ } from '../modules/types';

  interface Q extends QuizQ { tag?: string }
  let {
    questions,
    onfinish,
    ondisqualify,
    title = 'Test',
    pass = 0.7,
    shuffle = true,
    auto = false,
    secure = true,
    children,
  }: { questions: Q[]; onfinish?: (score: number, right: boolean[]) => void; ondisqualify?: () => void; title?: string; pass?: number; shuffle?: boolean; auto?: boolean; secure?: boolean; children?: Snippet<[number]> } = $props();

  type St = { order: number[]; ans: (number | number[] | null)[]; done: boolean[] };
  let qs = $state<Q[]>([]);
  let i = $state(0);
  let st = $state<St>({ order: [], ans: [], done: [] });
  let finished = $state(false);
  let started = $state(false);
  let ready = $state(!secure);
  let warning = $state('');
  let disqualified = $state(false);
  let active = $state(false);

  function mix<T>(a: T[]) {
    const b = a.slice();
    for (let k = b.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [b[k], b[j]] = [b[j], b[k]];
    }
    return b;
  }
  function start() {
    qs = shuffle ? mix(questions) : questions.slice();
    // para «ordenar» se barajan las opciones; para el resto se dejan como están
    st = { order: [], ans: qs.map((q) => (q.kind === 'order' ? mix(q.opts.map((_, k) => k)) : q.kind === 'many' ? [] : null)), done: qs.map(() => false) };
    i = 0;
    finished = false;
    started = true;
    active = secure;
  }
  type ScreenCheck = 'single' | 'multiple' | 'unknown';
  async function checkScreens(): Promise<ScreenCheck> {
    const screenInfo = window.screen as Screen & { isExtended?: boolean };
    if (screenInfo.isExtended === true) return 'multiple';

    if (screenInfo.isExtended === false) return 'single';
    const getScreenDetails = (window as Window & {
      getScreenDetails?: () => Promise<{ screens: unknown[] }>;
    }).getScreenDetails;
    if (!getScreenDetails) return 'unknown';

    try {
      const details = await getScreenDetails.call(window);
      return details.screens.length > 1 ? 'multiple' : 'single';
    } catch {
      return 'unknown';
    }
  }


  async function begin() {
    warning = '';
    const screens = await checkScreens();
    // if (screens === 'multiple') {
    //   warning = 'Para hacer esta prueba debes desconectar los monitores adicionales y dejar uno solo conectado.';
    //   return;
    // }
    // if (screens === 'unknown') {
    //   warning = 'No se pudo verificar el número de monitores. Usa un navegador compatible y concede el permiso para consultar las pantallas.';
    //   return;
    // }

    // try {
    //   await document.documentElement.requestFullscreen();
    // } catch {
    //   warning = 'No se pudo activar la pantalla completa. Debes permitirla en el navegador para comenzar.';
    //   return;
    // }
    ready = true;
    start();
  }

  function retry() {
    disqualified = false;
    started = false;
    finished = false;
    active = false;
    ready = !secure;
  }

  function onFullscreenChange() {
    if (secure && active && !document.fullscreenElement) {
      active = false;
      disqualified = true;
      ondisqualify?.();
    }
  }

  onMount(() => {
    document.addEventListener('fullscreenchange', onFullscreenChange);
    if (auto && !secure) start();
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  });

  const q = $derived(qs[i]);
  function isRight(k: number) {
    const x = qs[k],
      a = st.ans[k];
    if (x.kind === 'many') {
      const want = (x.a as number[]).slice().sort().join();
      return Array.isArray(a) && a.slice().sort().join() === want;
    }
    if (x.kind === 'order') return Array.isArray(a) && a.every((v, j) => v === j);
    return a === x.a;
  }
  const right = $derived(qs.map((_, k) => st.done[k] && isRight(k)));
  const score = $derived(qs.length ? right.filter(Boolean).length / qs.length : 0);

  function choose(j: number) {
    if (st.done[i]) return;
    if (q.kind === 'many') {
      const a = (st.ans[i] as number[]) || [];
      st.ans[i] = a.includes(j) ? a.filter((x) => x !== j) : [...a, j];
    } else {
      st.ans[i] = j;
      st.done[i] = true;
    }
  }

  function moveOpt(pos: number, d: number) {
    const a = (st.ans[i] as number[]).slice();
    const t = pos + d;
    if (t < 0 || t >= a.length) return;
    [a[pos], a[t]] = [a[t], a[pos]];
    st.ans[i] = a;
  }

  function confirm() {
    st.done[i] = true;
  }

  function next() {
    if (i < qs.length - 1) i++;
    else {
      active = false;
      finished = true;
      onfinish?.(score, right);
    }
  }
  
</script>

<div class="max-w-[760px]">
  {#if disqualified}
    <div class="flex items-center gap-6 rounded-xl border-[1.5px] border-bad-line bg-bad-t p-6" data-result="fail">
      <div>
        <h3 class="m-0 text-[26px]">Prueba descalificada</h3>
        <p>Saliste del modo de pantalla completa antes de terminar. La nota registrada es 0 %.</p>
        <button class="btn pri" onclick={retry}>Volver a intentar</button>
      </div>
    </div>
  {:else if secure && !ready}
    <div>
      <h3>Antes de empezar</h3>
      <p class="text-[18px]">Comprueba que solo haya <b>un monitor conectado</b>. La prueba se abrirá en modo de pantalla completa.</p>
      <p class="mut text-[18px]">Si sales de la pantalla completa antes de terminar, quedarás descalificado.</p>
      {#if warning}<p class="rounded-[10px] border-[1.5px] border-bad-line bg-bad-t px-4 py-3.5 text-[18px]" role="alert">{warning}</p>{/if}
      <button class="btn pri" onclick={begin}>Comenzar {title.toLowerCase()}</button>
    </div>
  {:else if !started}
    <div>
      {#if pass > 0}
        <p class="text-[18px]">{questions.length} preguntas. Para aprobar necesitas un <b>{Math.round(pass * 100)} %</b>. Puedes repetirlo las veces que quieras: se guarda tu mejor nota.</p>
      {:else}
        <p class="text-[18px]">{questions.length} preguntas. Ve a tu ritmo: al final verás la explicación de cada una.</p>
      {/if}
      <button class="btn pri" data-start onclick={start}>Empezar el {title.toLowerCase()}</button>
    </div>
  {:else if !finished && q}
    <div class="mb-2 flex flex-wrap items-center justify-between gap-4">
      <span class="text-[15px] text-mute" aria-live="polite">Pregunta {i + 1} de {qs.length}{q.tag ? `, ${q.tag}` : ''}</span>
      <div class="flex flex-wrap gap-1">{#each qs as _, k}<i class={['size-3 rounded-full', k === i && 'outline-2 outline-offset-1 outline-ink', !st.done[k] ? 'bg-paper-3' : right[k] ? 'bg-ok' : 'bg-bad']}></i>{/each}</div>
    </div>
    <h3 class="mt-2 mb-4 text-[25px] leading-[1.3]">{@html q.q}</h3>
    {#if q.fig}<div class="mb-4">{@html q.fig}</div>{/if}
    {#if q.kind === 'many'}<p class="-mt-2 text-[15px] text-mute">Marca todas las correctas y pulsa Comprobar.</p>{/if}
    {#if q.kind === 'order'}
      <p class="-mt-2 text-[15px] text-mute">Usa las flechas para ordenar y pulsa Comprobar.</p>
      <ol class="ord m-0 mb-4 grid list-none gap-2 p-0">
        {#each (st.ans[i] as number[]) as o, pos (o)}
          <li class={['flex items-center gap-2 rounded-[10px] border-[1.5px] px-3 py-2 text-[17px]', !st.done[i] ? 'border-line-2 bg-sheet' : o === pos ? 'border-ok bg-ok-t' : 'border-bad bg-bad-t']}>
            <span class="flex-1">{q.opts[o]}</span>
            {#if !st.done[i]}
              <button class="size-8 cursor-pointer rounded-lg border border-line-2 bg-sheet" aria-label="Subir" onclick={() => moveOpt(pos, -1)} disabled={pos === 0}>↑</button>
              <button class="size-8 cursor-pointer rounded-lg border border-line-2 bg-sheet" aria-label="Bajar" onclick={() => moveOpt(pos, 1)} disabled={pos === q.opts.length - 1}>↓</button>
            {/if}
          </li>
        {/each}
      </ol>
    {:else}
      <div class="mb-4 grid gap-2">
        {#each q.opts as o, j}
          {@const sel = q.kind === 'many' ? ((st.ans[i] as number[]) || []).includes(j) : st.ans[i] === j}
          {@const good = q.kind === 'many' ? (q.a as number[]).includes(j) : q.a === j}
          {@const ok = st.done[i] && good}
          {@const bad = st.done[i] && sel && !good}
          <button
            class={[
              'flex cursor-pointer items-center gap-3 rounded-[10px] border-[1.5px] px-4 py-3 text-left text-[17px] hover:not-disabled:border-ink disabled:cursor-default disabled:text-ink',
              bad ? 'border-bad bg-bad-t' : ok ? 'border-ok bg-ok-t' : sel ? 'border-ink bg-sheet' : 'border-line-2 bg-sheet',
              sel && 'shadow-[0_2px_0_var(--ink)]',
            ]}
            disabled={st.done[i]}
            onclick={() => choose(j)}
            data-opt={j}
          >
            <span class={['grid size-7 flex-none place-items-center font-display text-[14px] font-extrabold', q.kind === 'many' ? 'rounded-md border-[1.5px] border-ink-2 bg-sheet' : 'rounded-full bg-paper-2']}>{#if q.kind === 'many'}{#if sel}<svg class="size-4.5 fill-none stroke-ink stroke-3 [stroke-linecap:round] [stroke-linejoin:round]" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" /></svg>{/if}{:else}{String.fromCharCode(65 + j)}{/if}</span>{o}
          </button>
        {/each}
      </div>
    {/if}
    {#if st.done[i]}
      <p class={['rounded-[10px] px-4 py-3 text-[16px]', right[i] ? 'bg-ok-t' : 'bg-bad-t']}><b>{right[i] ? 'Correcto.' : 'No es así.'}</b> {q.why}</p>
      <button class="btn pri" data-next onclick={next}>{i < qs.length - 1 ? 'Siguiente pregunta' : 'Ver resultado'}</button>
    {:else if q.kind === 'many' || q.kind === 'order'}
      <button class="btn pri" data-confirm onclick={confirm}>Comprobar</button>
    {/if}
  {:else}
    <div class={['flex items-center gap-6 rounded-xl border-[1.5px] p-6', score >= pass ? 'border-ok bg-ok-t' : 'border-bad-line bg-bad-t']} data-result={pass > 0 ? (score >= pass ? 'pass' : 'fail') : 'done'}>
      <div class="font-display text-[72px] leading-none font-extrabold">{Math.round(score * 100)}<small class="text-[30px]">%</small></div>
      <div>
        <h3 class="m-0 text-[26px]">{pass === 0 ? 'Prueba terminada' : score >= pass ? '¡Aprobado!' : 'Aún no'}</h3>
        <p>{right.filter(Boolean).length} de {qs.length} correctas. {score >= pass || pass === 0 ? '' : `Necesitas un ${Math.round(pass * 100)} %. Repasa los conceptos y vuelve a intentarlo.`}</p>
        {@render children?.(score)}
        <button class="btn" onclick={secure ? retry : start}>Repetir</button>
      </div>
    </div>
    <h4 class="mt-6">Repaso</h4>
    <ol class="grid list-none gap-2 pl-0">
      {#each qs as x, k}
        <li class={['rounded-lg px-3 py-2 text-[15px]', right[k] ? 'bg-ok-t' : 'bg-bad-t']}><b>{right[k] ? '✓' : '✕'}</b> {x.q}<small class="mt-0.5 block text-[14px] text-ink-2">{x.why}</small></li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  /* número de cada opción al ordenar (contador CSS) */
  .ord { counter-reset: o; }
  .ord li { counter-increment: o; }
  .ord li::before { content: counter(o); width: 26px; height: 26px; flex: none; border-radius: 50%; background: var(--paper-2); display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 13px; }
</style>
