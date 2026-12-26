<script lang="ts" module>
  import type { Ans, End, ModInfo, Tip } from '../../engine/reto';
  import type { Check } from './exam';
  import type { Loaded } from './load';
  export interface LabRes {
    base: boolean[];
    now: Check[];
  }
  export interface Outcome {
    items: Loaded[];
    ans: Ans[];
    labs: Record<number, LabRes>;
    /** de 0 a 1 en cada punto */
    got: number[];
    /** pistas pedidas en cada punto */
    hints: number[];
    used: number;
    limit: number;
    end: End;
  }
</script>

<script lang="ts">
  // El reto en marcha: ocupa toda la pantalla, el reloj no para y se puede saltar de un punto a otro.
  import { onMount, tick } from 'svelte';
  import { HINT_PTS, MAX_EXITS, clock, isRight, labFrac, mixOrder, tipFor } from '../../engine/reto';
  import type { ExamHost } from './exam';
  import Ask from './Ask.svelte';
  import LabHost from './LabHost.svelte';

  let { items, secs, pistas, mods, onend }: { items: Loaded[]; secs: number; pistas: boolean; mods: Record<string, ModInfo>; onend: (o: Outcome) => void } = $props();

  // el corredor se monta nuevo en cada intento: los datos de partida no cambian mientras vive
  // svelte-ignore state_referenced_locally
  const total = items.length;
  // svelte-ignore state_referenced_locally
  const limit = secs;
  // svelte-ignore state_referenced_locally
  const starts = items.map((it) => (it.kind === 'q' && it.q.kind === 'order' ? mixOrder(it.q.opts.length) : []));

  let i = $state(0);
  let ans = $state<Ans[]>(Array.from({ length: total }, () => null));
  let seen = $state<boolean[]>(Array.from({ length: total }, () => false));
  // svelte-ignore state_referenced_locally
  const tips: (Tip | null)[] = items.map((x) => (pistas && x.kind === 'q' ? tipFor(x.q) : null));
  let hints = $state<number[]>(Array.from({ length: total }, () => 0));
  let left = $state(limit);
  let exits = $state(0);
  let away = $state(false);
  let asking = $state(false);
  let warn = $state('');
  let body = $state<HTMLElement>();
  let backBtn = $state<HTMLButtonElement>();
  let stayBtn = $state<HTMLButtonElement>();
  let askBox = $state<HTMLElement>();
  let askRef = $state<Ask>();

  const labs: Record<number, LabRes> = {};
  const saved: Record<number, unknown> = {};
  /** comprobaciones de «lo hiciste» (no de cómo está la red): recargar el laboratorio las borra, pero ya están ganadas */
  const kept: Record<number, boolean[]> = {};
  let grader: (() => Check[]) | null = null;
  let over = false;
  const t0 = Date.now();

  const it = $derived(items[i]);
  const done = $derived(items.map((x, k) => (x.kind === 'q' ? ans[k] != null : seen[k])));
  const blank = $derived(done.filter((d) => !d).length);
  const canFs = typeof document !== 'undefined' && document.fullscreenEnabled;

  const KBD = 'rounded border border-line-2 bg-paper-2 px-1 font-mono text-[11.5px] text-ink-2';

  function hostOf(k: number): ExamHost {
    const x = items[k];
    return {
      challenge: x.kind === 'lab' ? x.id : '',
      state: () => saved[k],
      save: (s) => void (saved[k] = s),
      hints: pistas ? hints[k] : null,
      onhint: (n) => void (hints[k] = n),
      ready(g) {
        grader = g;
        const r = g();
        // mismo estado que al salir: lo que estaba bien y ahora no, era algo hecho y no algo deshecho
        if (labs[k]) kept[k] = r.map((c, j) => !c[1] && labs[k].now[j][1]);
        else labs[k] = { base: r.map((c) => c[1]), now: r };
        seen[k] = true;
      },
    };
  }
  /** corrige el laboratorio abierto antes de que se desmonte */
  function leave() {
    if (grader && labs[i]) labs[i].now = grader().map(([t, ok], j) => [t, ok || !!kept[i]?.[j]]);
    grader = null;
  }
  function askTip() {
    const t = tips[i];
    if (!t || hints[i]) return;
    hints[i] = 1;
    if (typeof ans[i] === 'number' && t.off.includes(ans[i] as number)) ans[i] = null;
  }
  function go(k: number) {
    if (k === i || k < 0 || k >= total) return;
    leave();
    i = k;
    body?.scrollTo(0, 0);
  }
  /** pasa al punto de al lado; en el último, ofrece terminar */
  async function step(d: number) {
    if (d > 0 && i === total - 1) return ask();
    go(i + d);
    await tick();
    // el lector de pantalla lee la pregunta nueva, y Enter sigue sirviendo para pasar
    document.querySelector<HTMLElement>('[data-q-title]')?.focus({ preventScroll: true });
  }
  /** Teclado: Enter pasa, 1 a 9 o A a I eligen, las flechas mueven. En los laboratorios solo Ctrl+Enter: el resto es de la terminal. */
  function onKey(e: KeyboardEvent) {
    if (over || away) return;
    const take = () => (e.preventDefault(), e.stopPropagation());
    if (asking) {
      if (e.key === 'Escape') {
        take();
        asking = false;
      }
      return;
    }
    const ctrl = e.ctrlKey || e.metaKey;
    if (e.key === 'Enter' && ctrl) {
      take();
      if (!e.repeat) step(1);
      return;
    }
    if (it.kind !== 'q' || ctrl || e.altKey) return;
    if (e.key === 'Enter') {
      // con Enter mantenido no se salta de golpe
      if (e.repeat) return take();
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      // los demás botones (Terminar, pista, Anterior…) hacen lo suyo; las opciones se marcan con Espacio
      if (b && !askBox?.contains(b) && b.getAttribute('aria-current') !== 'step') return;
      take();
      step(1);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      take();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      if (i + d >= 0 && i + d < total) step(d);
    } else if (/^[1-9a-i]$/i.test(e.key) && !e.repeat) {
      const j = /\d/.test(e.key) ? +e.key - 1 : e.key.toLowerCase().charCodeAt(0) - 97;
      if (askRef?.pick(j)) take();
    }
  }
  function toBlank() {
    asking = false;
    const k = done.indexOf(false);
    if (k >= 0) step(k - i);
  }
  function finish(end: End) {
    if (over) return;
    over = true;
    leave();
    const got = items.map((x, k) => (x.kind === 'q' ? (isRight(x.q, $state.snapshot(ans[k]) as Ans) ? 1 : 0) : labs[k] ? labFrac(labs[k].base, labs[k].now.map((c) => c[1])) : 0));
    onend({ items, ans: $state.snapshot(ans) as Ans[], labs, got, hints: $state.snapshot(hints), used: Math.min(limit, Math.round((Date.now() - t0) / 1000)), limit, end });
  }

  function out() {
    if (over || away) return;
    exits++;
    if (exits > MAX_EXITS) return finish('salida');
    asking = false;
    away = true;
    tick().then(() => backBtn?.focus());
  }
  async function back() {
    if (canFs && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        return;
      }
    }
    if (!document.hidden) away = false;
  }
  function ask() {
    asking = true;
    tick().then(() => stayBtn?.focus());
  }

  onMount(() => {
    const onFs = () => !document.fullscreenElement && out();
    const onVis = () => document.hidden && out();
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    if (canFs) document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onLeave);
    window.addEventListener('keydown', onKey, true);
    // si se salió mientras se montaba
    if (canFs && !document.fullscreenElement) out();
    const t = setInterval(() => {
      const was = left;
      left = Math.max(0, limit - (Date.now() - t0) / 1000);
      for (const m of [5, 1]) if (was > m * 60 && left <= m * 60) warn = m === 1 ? 'Queda 1 minuto.' : `Quedan ${m} minutos.`;
      if (left <= 0) finish('tiempo');
    }, 250);
    const ov = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      clearInterval(t);
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onLeave);
      window.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = ov;
    };
  });
</script>

<div class="fixed inset-0 z-60 flex flex-col bg-paper" data-reto-run>
  <header class="flex flex-none items-center gap-4 border-b border-line bg-sheet px-4 py-2 max-sm:flex-wrap max-sm:gap-x-3 max-sm:gap-y-1" inert={away || asking}>
    <div class="min-w-0 max-sm:flex-1">
      <small class="block font-mono text-[12px] text-mute">{it.kind === 'q' ? 'Pregunta' : 'Laboratorio'}, {i + 1} de {total}</small>
      <b class="block truncate font-display text-[16px] leading-tight">{mods[it.mod].title}</b>
    </div>
    <nav class="mx-auto flex min-w-0 gap-1 overflow-x-auto px-1 py-1.5 max-sm:order-3 max-sm:w-full" aria-label="Puntos del reto">
      {#each items as x, k}
        <button
          class={[
            'grid h-8 min-w-8 flex-none cursor-pointer place-items-center rounded-lg border-[1.5px] px-1.5 font-mono text-[13px] font-bold',
            x.kind === 'lab' && 'min-w-12',
            k === i ? 'border-ink bg-ink text-paper' : done[k] ? 'border-acc bg-acc-t text-acc-d' : 'border-line-2 bg-sheet text-ink-2 hover:border-ink',
          ]}
          aria-current={k === i ? 'step' : undefined}
          aria-label="{x.kind === 'q' ? 'Pregunta' : 'Laboratorio'} {k + 1}{done[k] ? (x.kind === 'q' ? ', contestada' : ', abierto') : ''}"
          onclick={() => go(k)}
          data-go={k}
        >{x.kind === 'lab' ? 'LAB' : k + 1}</button>
      {/each}
    </nav>
    <span class={['flex-none rounded-lg px-3 py-1 font-mono text-[20px] font-bold tabular-nums', left <= 60 ? 'bg-bad text-on-color' : left <= 300 ? 'bg-key-t text-ink' : 'bg-paper-2 text-ink']} role="timer" aria-label="Tiempo que queda" data-clock>{clock(left)}</span>
    <button class="btn sm flex-none" onclick={ask} data-finish>Terminar</button>
  </header>

  <div class="min-h-0 flex-1 overflow-auto" bind:this={body} inert={away || asking}>
    {#key i}
      {#if it.kind === 'lab'}
        <LabHost Lab={it.Lab} mod={{ id: it.mod, title: mods[it.mod].title, n: mods[it.mod].n, level: mods[it.mod].level }} host={hostOf(i)} />
      {:else}
        <div class="mx-auto max-w-[780px] px-5 py-[clamp(20px,5vh,56px)]">
          <div bind:this={askBox}><Ask bind:this={askRef} q={it.q} ans={ans[i]} start={starts[i]} tip={hints[i] ? tips[i] : null} onans={(a) => (ans[i] = a)} /></div>
          {#if tips[i]}
            <div class="mt-5" aria-live="polite">
              {#if hints[i]}<p class="m-0 rounded-[10px] bg-key-t px-4 py-3 text-[16px]" data-tip><b>Pista:</b> {tips[i]!.text}</p>
              {:else}<button class="btn sm" onclick={askTip} data-ask-tip>Pedir una pista</button> <span class="ml-2 text-[14.5px] text-mute">Quita {String(HINT_PTS).replace('.', ',')} puntos.</span>{/if}
            </div>
          {/if}
        </div>
      {/if}
    {/key}
  </div>

  <footer class="flex-none border-t border-line bg-sheet px-4 py-2" inert={away || asking}>
    <!-- en las preguntas, los botones quedan debajo de las respuestas y no en las esquinas -->
    <div class={['mx-auto flex items-center justify-between gap-3', it.kind === 'q' && 'max-w-[740px]']}>
      <button class="btn sm" onclick={() => go(i - 1)} disabled={i === 0} data-prev>Anterior</button>
      <span class="text-center text-[14.5px] text-mute">
        {warn || (blank ? `${blank} sin tocar` : 'Todo contestado')}
        {#if it.kind === 'q'}<small class="block text-[13px] max-[60rem]:hidden pointer-coarse:hidden" data-keys>{#if it.q.kind !== 'order'}<kbd class={KBD}>{it.q.kind === 'many' ? 1 : 'A'}</kbd> a <kbd class={KBD}>{it.q.kind === 'many' ? it.q.opts.length : String.fromCharCode(64 + it.q.opts.length)}</kbd> {it.q.kind === 'many' ? 'marcan' : 'eligen'},{' '}{/if}<kbd class={KBD}>←</kbd> <kbd class={KBD}>→</kbd> cambian de punto</small>{/if}
      </span>
      <button class="btn pri sm" onclick={() => (i < total - 1 ? go(i + 1) : ask())} data-next>{i < total - 1 ? 'Siguiente' : 'Terminar el reto'}<kbd class="ml-2 rounded border border-current/40 px-1.5 font-mono text-[11.5px] font-normal max-[60rem]:hidden pointer-coarse:hidden">{it.kind === 'q' ? 'Enter' : 'Ctrl+Enter'}</kbd></button>
    </div>
  </footer>
  <p class="sr-only" aria-live="polite">{warn}</p>

  {#if away}
    <div class="absolute inset-0 z-90 grid place-items-center bg-paper p-5" role="alertdialog" aria-modal="true" aria-labelledby="away-t" data-away>
      <div class="sheet max-w-[520px] p-8">
        <p class="mb-2 font-mono text-[28px] font-bold tabular-nums">{clock(left)}</p>
        <h2 id="away-t" class="mt-0 text-[28px]">Has salido del reto</h2>
        <p class="text-[17px]">El reloj sigue corriendo. {exits < MAX_EXITS ? `Te queda ${MAX_EXITS - exits} aviso más` : 'Era el último aviso'}: si vuelves a salir{exits < MAX_EXITS ? ' dos veces' : ''}, el reto termina y se corrige como esté.</p>
        <button class="btn pri" bind:this={backBtn} onclick={back} data-back>{canFs ? 'Volver a pantalla completa' : 'Seguir con el reto'}</button>
      </div>
    </div>
  {:else if asking}
    <div class="absolute inset-0 z-90 grid place-items-center bg-scrim p-5" role="presentation" onclick={(e) => e.target === e.currentTarget && (asking = false)}>
      <div class="sheet max-w-[440px] p-6" role="alertdialog" aria-modal="true" aria-labelledby="ask-t" data-ask>
        <h2 id="ask-t" class="mt-0 text-[24px]">¿Terminar ya?</h2>
        <p>{blank ? `Te ${blank === 1 ? 'queda 1 punto' : `quedan ${blank} puntos`} sin tocar y contarán como fallo.` : 'Lo has tocado todo.'} Quedan {clock(left)} de tiempo.</p>
        <div class="flex flex-wrap justify-end gap-2">
          {#if blank}<button class="btn sm" bind:this={stayBtn} onclick={toBlank} data-to-blank>Ir a lo que falta</button>
          {:else}<button class="btn sm" bind:this={stayBtn} onclick={() => (asking = false)}>Seguir</button>{/if}
          <button class="btn pri sm" onclick={() => finish('fin')} data-finish-yes>Terminar y corregir</button>
        </div>
      </div>
    </div>
  {/if}
</div>
