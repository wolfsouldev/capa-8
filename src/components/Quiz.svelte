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
    if (screens === 'multiple') {
      warning = 'Para hacer esta prueba debes desconectar los monitores adicionales y dejar uno solo conectado.';
      return;
    }
    if (screens === 'unknown') {
      warning = 'No se pudo verificar el número de monitores. Usa un navegador compatible y concede el permiso para consultar las pantallas.';
      return;
    }

    try {
      await document.documentElement.requestFullscreen();
    } catch {
      warning = 'No se pudo activar la pantalla completa. Debes permitirla en el navegador para comenzar.';
      return;
    }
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

<div class="quiz">
  {#if disqualified}
    <div class="res" data-result="fail">
      <div>
        <h3>Prueba descalificada</h3>
        <p>Saliste del modo de pantalla completa antes de terminar. La nota registrada es 0 %.</p>
        <button class="btn pri" onclick={retry}>Volver a intentar</button>
      </div>
    </div>
  {:else if secure && !ready}
    <div class="intro">
      <h3>Antes de empezar</h3>
      <p>Comprueba que solo haya <b>un monitor conectado</b>. La prueba se abrirá en modo de pantalla completa.</p>
      <p class="mut">Si sales de la pantalla completa antes de terminar, quedarás descalificado.</p>
      {#if warning}<p class="warning" role="alert">{warning}</p>{/if}
      <button class="btn pri" onclick={begin}>Comenzar {title.toLowerCase()}</button>
    </div>
  {:else if !started}
    <div class="intro">
      {#if pass > 0}
        <p>{questions.length} preguntas. Para aprobar necesitas un <b>{Math.round(pass * 100)} %</b>. Puedes repetirlo las veces que quieras: se guarda tu mejor nota.</p>
      {:else}
        <p>{questions.length} preguntas. Ve a tu ritmo: al final verás la explicación de cada una.</p>
      {/if}
      <button class="btn pri" data-start onclick={start}>Empezar el {title.toLowerCase()}</button>
    </div>
  {:else if !finished && q}
    <div class="top">
      <span class="prog" aria-live="polite">Pregunta {i + 1} de {qs.length}{q.tag ? `, ${q.tag}` : ''}</span>
      <div class="dots">{#each qs as _, k}<i class:on={k === i} class:ok={st.done[k] && right[k]} class:ko={st.done[k] && !right[k]}></i>{/each}</div>
    </div>
    <h3 class="qt">{@html q.q}</h3>
    {#if q.fig}<div class="fig">{@html q.fig}</div>{/if}
    {#if q.kind === 'many'}<p class="hint">Marca todas las correctas y pulsa Comprobar.</p>{/if}
    {#if q.kind === 'order'}
      <p class="hint">Usa las flechas para ordenar y pulsa Comprobar.</p>
      <ol class="ord">
        {#each (st.ans[i] as number[]) as o, pos (o)}
          <li class:ok={st.done[i] && o === pos} class:ko={st.done[i] && o !== pos}>
            <span>{q.opts[o]}</span>
            {#if !st.done[i]}
              <button aria-label="Subir" onclick={() => moveOpt(pos, -1)} disabled={pos === 0}>↑</button>
              <button aria-label="Bajar" onclick={() => moveOpt(pos, 1)} disabled={pos === q.opts.length - 1}>↓</button>
            {/if}
          </li>
        {/each}
      </ol>
    {:else}
      <div class="opts">
        {#each q.opts as o, j}
          {@const sel = q.kind === 'many' ? ((st.ans[i] as number[]) || []).includes(j) : st.ans[i] === j}
          {@const good = q.kind === 'many' ? (q.a as number[]).includes(j) : q.a === j}
          <button class="op" class:sel class:right={st.done[i] && good} class:wrong={st.done[i] && sel && !good} disabled={st.done[i]} onclick={() => choose(j)} data-opt={j}>
            <span class="l" class:box={q.kind === 'many'}>{#if q.kind === 'many'}{#if sel}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" /></svg>{/if}{:else}{String.fromCharCode(65 + j)}{/if}</span>{o}
          </button>
        {/each}
      </div>
    {/if}
    {#if st.done[i]}
      <p class="why" class:g={right[i]}><b>{right[i] ? 'Correcto.' : 'No es así.'}</b> {q.why}</p>
      <button class="btn pri" data-next onclick={next}>{i < qs.length - 1 ? 'Siguiente pregunta' : 'Ver resultado'}</button>
    {:else if q.kind === 'many' || q.kind === 'order'}
      <button class="btn pri" data-confirm onclick={confirm}>Comprobar</button>
    {/if}
  {:else}
    <div class="res" class:pass={score >= pass} data-result={pass > 0 ? (score >= pass ? 'pass' : 'fail') : 'done'}>
      <div class="big">{Math.round(score * 100)}<small>%</small></div>
      <div>
        <h3>{pass === 0 ? 'Prueba terminada' : score >= pass ? '¡Aprobado!' : 'Aún no'}</h3>
        <p>{right.filter(Boolean).length} de {qs.length} correctas. {score >= pass || pass === 0 ? '' : `Necesitas un ${Math.round(pass * 100)} %. Repasa los conceptos y vuelve a intentarlo.`}</p>
        {@render children?.(score)}
        <button class="btn" onclick={secure ? retry : start}>Repetir</button>
      </div>
    </div>
    <h4 class="rv">Repaso</h4>
    <ol class="review">
      {#each qs as x, k}
        <li class:ok={right[k]}><b>{right[k] ? '✓' : '✕'}</b> {x.q}<small>{x.why}</small></li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  .quiz { max-width: 760px; }
  .intro p { font-size: 18px; }
  .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 8px; }
  .prog { font-size: 15px; color: var(--mute); }
  .dots { display: flex; gap: 4px; flex-wrap: wrap; }
  .dots i { width: 12px; height: 12px; border-radius: 50%; background: var(--paper-3); }
  .dots i.on { outline: 2px solid var(--ink); outline-offset: 1px; }
  .dots i.ok { background: var(--ok); }
  .dots i.ko { background: var(--bad); }
  .qt { font-size: 25px; margin: 8px 0 16px; line-height: 1.3; }
  .fig { margin: 0 0 16px; }
  .hint { color: var(--mute); font-size: 15px; margin-top: -8px; }
  .opts { display: grid; gap: 8px; margin-bottom: 16px; }
  .op { display: flex; gap: 12px; align-items: center; text-align: left; padding: 12px 16px; border-radius: 10px; border: 1.5px solid var(--line-2); background: var(--sheet); cursor: pointer; font-size: 17px; }
  .op:hover:not(:disabled) { border-color: var(--ink); }
  .op .l { flex: none; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--paper-2); font-family: var(--fd); font-weight: 800; font-size: 14px; }
  .op .l.box { border-radius: 6px; background: var(--sheet); border: 1.5px solid var(--ink-2); }
  .op .l.box svg { width: 18px; height: 18px; fill: none; stroke: var(--ink); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .op.sel { border-color: var(--ink); box-shadow: 0 2px 0 var(--ink); }
  .op.right { border-color: var(--ok); background: var(--ok-t); }
  .op.wrong { border-color: var(--bad); background: var(--bad-t); }
  .op:disabled { cursor: default; color: var(--ink); }
  .ord { list-style: none; padding: 0; margin: 0 0 16px; display: grid; gap: 8px; counter-reset: o; }
  .ord li { counter-increment: o; display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 10px; border: 1.5px solid var(--line-2); background: var(--sheet); font-size: 17px; }
  .ord li::before { content: counter(o); width: 26px; height: 26px; flex: none; border-radius: 50%; background: var(--paper-2); display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 13px; }
  .ord li span { flex: 1; }
  .ord li.ok { border-color: var(--ok); background: var(--ok-t); }
  .ord li.ko { border-color: var(--bad); background: var(--bad-t); }
  .ord button { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--line-2); background: var(--sheet); cursor: pointer; }
  .why { padding: 12px 16px; border-radius: 10px; background: var(--bad-t); font-size: 16px; }
  .why.g { background: var(--ok-t); }
  .res { display: flex; gap: 24px; align-items: center; padding: 24px; border-radius: 12px; background: var(--bad-t); border: 1.5px solid var(--bad-line); }
  .res.pass { background: var(--ok-t); border-color: var(--ok); }
  .big { font-family: var(--fd); font-weight: 800; font-size: 72px; line-height: 1; }
  .big small { font-size: 30px; }
  .res h3 { font-size: 26px; margin: 0; }
  .rv { margin-top: 24px; }
  .review { padding-left: 0; list-style: none; display: grid; gap: 8px; }
  .review li { padding: 8px 12px; border-radius: 8px; background: var(--bad-t); font-size: 15px; }
  .review li.ok { background: var(--ok-t); }
  .review small { display: block; color: var(--ink-2); font-size: 14px; margin-top: 2px; }
  .warning { padding: 14px 16px; border-radius: 10px; background: var(--bad-t); border: 1.5px solid var(--bad-line); }
</style>
