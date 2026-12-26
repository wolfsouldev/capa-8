<script lang="ts">
  import { getContext, onMount, untrack } from 'svelte';
  import { EXAM, type ExamHost } from '../../components/reto/exam';
  import { HINT_PTS } from '../../engine/reto';
  import { UI, toast, type LabDef } from './ui.svelte';
  import { store, labLoad, labSave } from '../../progress/store.svelte';
  import { thumb } from '../../kit/thumbs';
  import type { Lesson, Challenge, Preset } from '../../modules/types';
  import HudXp from '../../components/HudXp.svelte';
  import LayoutMenu from './LayoutMenu.svelte';
  import { LAY, SCREEN, SIDE_MIN, SIDE_MAX, saveLay, setSide, setCon } from './layout.svelte';

  interface Props {
    mod: { id: string; title: string; n: number; level: string };
    mode: 'aprender' | 'retos' | 'libre';
    lessons: Lesson[];
    challenges: Challenge[];
    presets: Preset[];
    lab: LabDef;
  }
  let { mod, mode, lessons, challenges, presets, lab }: Props = $props();
  /** dentro de «Ponte a prueba»: un solo reto, sin pistas ni menús y sin tocar lo guardado del módulo */
  const exam = getContext<ExamHost | undefined>(EXAM);

  // ---------- datos guardados del laboratorio (no reactivos) ----------
  type Saved = {
    learn: { i: number; st: Record<string, unknown>; quiz: Record<string, Record<number, number>> };
    reto: { i: number; st: Record<string, unknown>; hints: Record<string, number> };
    free: { S: unknown; preset: string };
    speed: number;
  };
  const D: Saved = {
    learn: { i: 0, st: {}, quiz: {} },
    reto: { i: 0, st: {}, hints: {} },
    free: { S: null, preset: '' },
    speed: 1,
  };

  let li = $state(0);
  let ri = $state(0);
  let quiz = $state<Record<string, Record<number, number>>>({});
  let hints = $state<Record<string, number>>({});
  let preset = $state('');
  let res = $state<boolean[] | null>(null);
  let ready = $state(false);
  let confirmBox = $state<{ title: string; text: string; ok: () => void } | null>(null);

  const L = $derived(lessons[li]);
  const C = $derived(challenges[ri]);
  const P = $derived(presets.find((p) => p.id === preset) || presets[0]);
  const items = $derived(mode === 'aprender' ? lessons : mode === 'retos' ? challenges : presets);

  function persist() {
    if (exam) return exam.save(D.reto.st[exam.challenge]);
    D.learn.i = li;
    D.reto.i = ri;
    D.learn.quiz = $state.snapshot(quiz);
    D.reto.hints = $state.snapshot(hints);
    D.free.preset = preset;
    D.speed = UI.speed;
    labSave(mod.id, D);
  }

  function curS(): unknown {
    if (mode === 'aprender') {
      const id = lessons[li].id;
      if (!lab.valid(D.learn.st[id])) D.learn.st[id] = lessons[li].setup();
      return D.learn.st[id];
    }
    if (mode === 'retos') {
      const id = challenges[ri].id;
      if (!lab.valid(D.reto.st[id])) D.reto.st[id] = challenges[ri].setup();
      return D.reto.st[id];
    }
    if (!lab.valid(D.free.S)) D.free.S = (presets.find((p) => p.id === preset) || presets[0]).make();
    return D.free.S;
  }
  const narrow = () => matchMedia('(max-width: 60rem)').matches;
  const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  /** en móvil, lleva la vista a la guía (o a un punto de ella) */
  function toGuide(sel = '.sp') {
    UI.side = mode === 'libre' ? UI.side : 'guia';
    requestAnimationFrame(() => document.querySelector(sel)?.scrollIntoView({ behavior: smooth(), block: sel === '.sp' ? 'start' : 'center' }));
  }
  function enter() {
    lab.cancel();
    res = null;
    lab.load(structuredClone(curS()));
    const it = mode === 'aprender' ? lessons[li] : mode === 'retos' ? challenges[ri] : presets.find((p) => p.id === preset) || presets[0];
    UI.view = it?.view && lab.views.some((v) => v.id === it.view) ? it.view : lab.views[0].id;
    persist();
    document.querySelector('.side-body')?.scrollTo(0, 0);
    if (ready && narrow()) toGuide();
  }

  onMount(() => {
    store.init();
    UI.mode = mode;
    const s = exam ? null : labLoad<Saved>(mod.id);
    if (exam) {
      UI.side = 'guia';
      UI.toasts = [];
      ri = Math.max(0, challenges.findIndex((c) => c.id === exam.challenge));
      D.reto.st[exam.challenge] = exam.state();
      hints = { [exam.challenge]: exam.hints ?? 0 };
    } else if (s && s.learn && s.reto && s.free) {
      Object.assign(D, s);
      li = Math.min(Math.max(0, s.learn.i | 0), lessons.length - 1);
      ri = Math.min(Math.max(0, s.reto.i | 0), challenges.length - 1);
      quiz = s.learn.quiz || {};
      hints = s.reto.hints || {};
      preset = s.free.preset || presets[0]?.id || '';
      UI.speed = s.speed || 1;
    } else preset = presets[0]?.id || '';
    const q = new URLSearchParams(location.search);
    const n = exam ? 0 : Number(q.get('n'));
    if (n >= 1) {
      if (mode === 'aprender' && n <= lessons.length) li = n - 1;
      if (mode === 'retos' && n <= challenges.length) ri = n - 1;
    }
    if (!exam) store.visit(mod.id, mode);
    enter();
    ready = true;
    exam?.ready(() =>
      untrack(() => {
        const g = grade();
        return C.checks.map(([t], k) => [t, g[k]]);
      }),
    );
    const mo = new MutationObserver(() => requestAnimationFrame(coach));
    mo.observe(document.body, { childList: true, subtree: true });
    // en pantallas estrechas el escenario queda encima de la consola: al enviar, se muestra para ver la animación
    const onSend = (e: Event) => {
      if (!narrow() || !(e.target instanceof Element) || !e.target.closest('.con .send')) return;
      const st = document.querySelector('.stage');
      const top = st?.getBoundingClientRect().top ?? 0;
      if (st && (top < -8 || top > innerHeight * 0.2)) st.scrollIntoView({ behavior: smooth(), block: 'start' });
    };
    document.addEventListener('click', onSend);
    return () => {
      mo.disconnect();
      document.removeEventListener('click', onSend);
      if (exam) lab.cancel();
    };
  });

  // guarda el estado del escenario cada vez que cambia
  $effect(() => {
    if (!ready) return;
    const s = lab.snap();
    untrack(() => {
      if (mode === 'aprender') D.learn.st[lessons[li].id] = s;
      else if (mode === 'retos') D.reto.st[challenges[ri].id] = s;
      else D.free.S = s;
      persist();
    });
  });

  function go(i: number) {
    if (mode === 'aprender') li = i;
    else if (mode === 'retos') ri = i;
    else {
      const p = presets[i];
      confirmBox = {
        title: 'Cargar escenario',
        text: `Se cambia el laboratorio por «${p.title}». Lo que tengas ahora en el modo libre se pierde.`,
        ok: () => {
          preset = p.id;
          D.free.S = p.make();
          enter();
        },
      };
      return;
    }
    enter();
  }
  function reset() {
    confirmBox = {
      title: 'Reiniciar',
      text: 'El escenario vuelve a como estaba al principio.',
      ok: () => {
        if (mode === 'aprender') {
          D.learn.st[L.id] = L.setup();
          quiz[L.id] = {};
        } else if (mode === 'retos') D.reto.st[C.id] = C.setup();
        else D.free.S = P.make();
        enter();
      },
    };
  }

  // ---------- lección ----------
  const steps = $derived.by(() => {
    if (mode !== 'aprender' || !ready) return [] as boolean[];
    let prev = true;
    return L.steps.map((s) => {
      let ok = false;
      try {
        ok = !!s.ok();
      } catch {}
      prev = prev && ok;
      return prev;
    });
  });
  const cur = $derived(steps.findIndex((x) => !x));
  let guideSeen = $state(false);
  // en el teléfono los diagramas se ven ampliados (legibles, se desplazan) o enteros (vista general)
  let zoom = $state(true);
  let hasPan = $state(false);
  $effect(() => {
    if (!ready) return;
    void li;
    void ri;
    void UI.side;
    const el = document.querySelector('.sp');
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (guideSeen = e.isIntersecting), { rootMargin: '0px 0px -35% 0px' });
    io.observe(el);
    return () => io.disconnect();
  });
  const qa = $derived(quiz[L?.id] || {});
  const quizOk = $derived(mode === 'aprender' && L.quiz.every((x, k) => qa[k] === x.a));
  const lessonDone = $derived(mode === 'aprender' && ready && cur < 0 && quizOk);
  const doneMap = $derived(store.p.modules[mod.id]);

  $effect(() => {
    if (!lessonDone) return;
    const id = L.id;
    untrack(() => {
      if (!store.peek(mod.id)?.lessons[id]) {
        store.doneLesson(mod.id, id);
        toast(`Lección «${L.title}» completada. +20 XP`, 'g');
      }
    });
  });
  function answer(k: number, j: number) {
    quiz[L.id] = { ...(quiz[L.id] || {}), [k]: j };
    persist();
  }

  // ---------- retos ----------
  const grade = () =>
    C.checks.map(([, f]) => {
      try {
        return !!f();
      } catch {
        return false;
      }
    });
  function check() {
    res = grade();
    lab.note('checked');
    if (res.every(Boolean)) {
      const stars = Math.max(1, 3 - (hints[C.id] || 0));
      const before = store.peek(mod.id)?.challenges[C.id]?.stars ?? 0;
      store.doneChallenge(mod.id, C.id, stars);
      toast(before ? `Reto superado otra vez (${'★'.repeat(stars)}).` : `¡Reto superado! ${'★'.repeat(stars)}`, 'g');
    } else toast(`Faltan ${res.filter((x) => !x).length} de ${res.length} comprobaciones.`, 'e');
  }
  function hint() {
    hints[C.id] = Math.min(C.hints.length, (hints[C.id] || 0) + 1);
    exam?.onhint(hints[C.id]);
    persist();
  }

  // ---------- resaltado del paso actual ----------
  function coach() {
    hasPan = !!document.querySelector('.view .pan');
    document.querySelectorAll('.coach').forEach((e) => e.classList.remove('coach'));
    if (mode !== 'aprender' || cur < 0 || !L) return;
    const s = L.steps[cur];
    const modal = document.querySelector('.lab-modal');
    const sel = modal ? s.mfocus : s.focus;
    if (!sel) return;
    if (!modal && s.where && s.where !== UI.view && !sel.startsWith('[data-stage')) return;
    document.querySelectorAll(sel).forEach((e) => e.classList.add('coach'));
  }
  $effect(() => {
    void cur;
    void UI.view;
    void UI.side;
    requestAnimationFrame(coach);
  });

  const viewLabel = (id?: string) => lab.views.find((v) => v.id === id)?.label.toLowerCase() || id;
  const sideLabel = $derived(mode === 'aprender' ? 'Guía' : mode === 'retos' ? 'Reto' : 'Escenarios');
  const modes = [
    { id: 'conceptos', name: 'Conceptos' },
    { id: 'aprender', name: 'Aprender' },
    { id: 'retos', name: 'Retos' },
    { id: 'libre', name: 'Libre' },
    { id: 'test', name: 'Test' },
  ];
  function setView(id: string) {
    UI.view = id;
    lab.note('stage-' + id);
  }
  // ---------- clases que se repiten en el marcado ----------
  // ---------- diseño: paneles que se arrastran y se guardan (layout.svelte.ts) ----------
  let asideEl = $state<HTMLElement>();
  let dragging = $state(false);
  const conFr = $derived(UI.big ? 0.79 : LAY.w.con);
  /** parte de arriba del panel lateral (la guía, o la consola si va arriba) */
  const topFr = $derived(LAY.w.conTop ? conFr : 1 - conFr);
  const zoomNow = $derived(SCREEN.narrow ? LAY.n.zoom : LAY.w.zoom);
  const sideMax = () => Math.min(SIDE_MAX, Math.round(window.innerWidth * 0.62));
  const sideW = () => LAY.w.side || Math.round(asideEl?.getBoundingClientRect().width ?? 400);
  function drag(e: PointerEvent, at: (ev: PointerEvent) => void) {
    if (e.button !== 0) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    e.preventDefault();
    dragging = true;
    const up = () => {
      dragging = false;
      el.removeEventListener('pointermove', at);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', at);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  const sideAt = (ev: PointerEvent) => {
    const r = asideEl!.getBoundingClientRect();
    setSide(Math.min(sideMax(), LAY.w.left ? ev.clientX - r.left : r.right - ev.clientX));
  };
  const conAt = (ev: PointerEvent) => {
    const r = asideEl!.getBoundingClientRect();
    const top = (ev.clientY - r.top - 4) / Math.max(1, r.height - 8);
    UI.big = false;
    setCon(LAY.w.conTop ? top : 1 - top);
  };
  function keySide(e: KeyboardEvent) {
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    // la flecha mueve la barra: si el panel está a la derecha, hacia la izquierda lo ensancha
    setSide(Math.min(sideMax(), sideW() + (LAY.w.left ? d : -d) * 20));
  }
  function keyCon(e: KeyboardEvent) {
    const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    UI.big = false;
    const top = topFr + d * 0.04;
    setCon(LAY.w.conTop ? top : 1 - top);
  }
  const grip = 'absolute rounded-full bg-line-2 group-hover:bg-acc group-focus-visible:bg-acc group-active:bg-acc';

  const card = 'flex flex-col min-h-0 overflow-hidden bg-sheet border border-line rounded-[10px] shadow-sheet';
  const ib = 'grid flex-none size-8 place-items-center ml-auto rounded-lg border border-line bg-sheet text-ink-2 cursor-pointer hover:border-ink hover:text-ink';
  const pg = 'grid flex-none size-9 place-items-center rounded-lg border border-line bg-sheet text-ink-2 cursor-pointer enabled:hover:border-ink enabled:hover:text-ink disabled:opacity-55 disabled:cursor-not-allowed pointer-coarse:size-11';
  const stab = 'px-3 py-2 border-0 border-b-[3px] border-transparent bg-transparent font-display font-bold text-[15px] text-mute cursor-pointer aria-selected:text-ink aria-selected:border-l8';
  const zseg = 'px-3 py-1 rounded-full border-0 bg-transparent font-display font-bold text-[14px] text-ink-2 cursor-pointer whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-paper';
  const ttl = 'my-1 text-[25px]';
  const sh = 'flex justify-between items-baseline mt-4 mb-2 pb-1 border-b-[1.5px] border-dashed border-line-2 text-[17px]';
  const shn = 'font-mono text-[13px] text-mute';
  const win = 'mt-4 p-4 rounded-[10px] bg-ok-t border-[1.5px] border-ok';
  const winh = 'mb-1 text-[19px] text-ok-ink';
  const nt = 'flex-1 min-w-0 m-0 text-[15px] leading-[1.35]';
  const ntp = 'm-0 line-clamp-3';
</script>

{#snippet clues(cost: string)}
  <h3 class={sh}>Pistas <span class={shn}>{hints[C.id] || 0}/{C.hints.length}</span></h3>
  <p class="mut text-[14px]">{cost}</p>
  <ol class="pl-[1.2em] mt-0 mb-2 text-[15px]">
    {#each C.hints.slice(0, hints[C.id] || 0) as h}<li class="my-1">{h}</li>{/each}
  </ol>
  {#if (hints[C.id] || 0) < C.hints.length}
    <button class="btn sm" onclick={hint} data-hint>Ver una pista</button>
  {/if}
{/snippet}

{#snippet pager(what: string, i: number, n: number, tail: string, st = 0)}
  <div class="flex items-center gap-1 mb-3">
    <p class="flex-1 m-0 text-[14.5px] text-mute">{what} {i + 1} de {n}{tail}{#if st}<span class="ml-2 text-note-ink tracking-[0.02em]" aria-label="{st} estrellas">{'★'.repeat(st)}</span>{/if}</p>
    <button class={pg} onclick={() => go(i - 1)} disabled={i === 0} aria-label="{what} anterior" data-prev>
      <svg class="w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
    <button class={pg} onclick={() => go(i + 1)} disabled={i === n - 1} aria-label="{what} siguiente" data-next-item>
      <svg class="w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
    </button>
  </div>
{/snippet}

<div
  class="lab-app grid gap-2 px-2 pb-2"
  class:left={LAY.w.left}
  class:nocar={!LAY.w.car && !exam}
  class:exam={!!exam}
  class:labfirst={LAY.n.labFirst}
  class:select-none={dragging}
  style:--side={LAY.w.side ? `min(${LAY.w.side}px, 62vw)` : undefined}
>
  {#if !exam}
  <header class="lt [grid-area:top] flex items-center gap-4 -mx-2 px-4 border-b border-line bg-paper-glass max-[60rem]:flex-wrap max-[60rem]:gap-2 max-[60rem]:px-3 max-[60rem]:py-2">
    <a class="grid size-9 place-items-center rounded-full border-[1.5px] border-ink bg-sheet text-ink" href={`/m/${mod.id}/`} title="Volver a la ficha del módulo">
      <svg class="w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    </a>
    <div class="flex flex-col min-w-0 leading-[1.1]">
      <small class={`lv-${mod.level} font-body text-[12px] text-lv-ink`}>Módulo {mod.n}</small>
      <b class="font-display text-[19px] truncate">{mod.title}</b>
    </div>
    <nav class="flex gap-0.5 mx-auto p-1 rounded-full bg-paper-2 max-[60rem]:order-3 max-[60rem]:w-full max-[60rem]:mx-0 max-[60rem]:justify-between max-[60rem]:overflow-x-auto" aria-label="Modos del módulo">
      {#each modes as m}
        <a
          href={`/m/${mod.id}/${m.id}/`}
          class={['px-3 py-1 rounded-full font-display font-bold text-[14.5px] no-underline max-[1100px]:px-2 max-[1100px]:text-[13.5px] max-[60rem]:whitespace-nowrap', m.id === mode ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink']}
          data-mode={m.id}>{m.name}</a
        >
      {/each}
    </nav>
    <LayoutMenu />
    <HudXp />
  </header>
  {/if}

  <section class="stage [grid-area:stage] {card}">
    {#if lab.views.length > 1}
      <div class="vtabs flex gap-1 px-2 pt-2 border-b border-line bg-sheet-2 max-[60rem]:overflow-x-auto max-sm:gap-0 max-sm:px-1 max-sm:pt-1" role="tablist">
        {#each lab.views as v}
          <button
            role="tab"
            aria-selected={UI.view === v.id}
            class="flex items-center gap-2 -mb-px px-4 py-2 rounded-t-lg border border-b-0 border-transparent bg-transparent font-display font-bold text-[14px] text-mute cursor-pointer aria-selected:bg-sheet aria-selected:border-line aria-selected:text-ink max-[60rem]:flex-none max-[60rem]:whitespace-nowrap max-sm:px-2"
            data-stage={v.id}
            onclick={() => setView(v.id)}
          >
            {@html v.icon}{v.label}
          </button>
        {/each}
      </div>
    {/if}
    {#if hasPan}
      <div class="hidden max-sm:flex items-center justify-between gap-2 py-1 pr-2 pl-3 border-b border-line bg-sheet-2 text-[14px] text-mute">
        <span id="zlab">Diagrama</span>
        <div class="flex gap-0.5 p-1 rounded-full bg-paper-2" role="group" aria-labelledby="zlab">
          <button class={zseg} aria-pressed={zoom} onclick={() => (zoom = true)} data-zoom="in">Ampliado</button>
          <button class={zseg} aria-pressed={!zoom} onclick={() => (zoom = false)} data-zoom="fit">Entero</button>
        </div>
      </div>
    {/if}
    <div class="view relative flex flex-1 flex-col min-h-0 max-[60rem]:flex-none" class:fit={!zoom}>
      {#if ready}
        {#each lab.views as v (v.id)}
          {#if UI.view === v.id}<v.comp />{/if}
        {/each}
      {/if}
    </div>
  </section>

  <aside bind:this={asideEl} class="[grid-area:side] relative grid min-h-0 max-[60rem]:contents" style:grid-template-rows={`minmax(0, ${topFr}fr) 8px minmax(0, ${1 - topFr}fr)`}>
    <!-- barra para cambiar el ancho del panel (pantallas anchas) -->
    <div
      class={['group absolute inset-y-0 z-20 w-2 cursor-col-resize touch-none outline-none max-[60rem]:hidden', LAY.w.left ? '-right-2' : '-left-2']}
      role="separator"
      aria-orientation="vertical"
      aria-label="Ancho del panel de la guía y la consola"
      aria-valuemin={SIDE_MIN}
      aria-valuemax={SIDE_MAX}
      aria-valuenow={LAY.w.side || undefined}
      tabindex="0"
      title="Arrastra para cambiar el ancho; doble clic para volver al de siempre"
      onpointerdown={(e) => drag(e, sideAt)}
      ondblclick={() => ((LAY.w.side = 0), saveLay())}
      onkeydown={keySide}
      data-split-side
    >
      <span class="{grip} inset-y-[42%] left-[3px] w-0.5"></span>
    </div>
    <!-- barra entre la guía y la consola -->
    <div
      class="group relative order-2 cursor-row-resize touch-none outline-none max-[60rem]:hidden"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Reparto entre la guía y la consola"
      aria-valuemin={20}
      aria-valuemax={80}
      aria-valuenow={Math.round(conFr * 100)}
      tabindex="0"
      title="Arrastra para repartir el alto; doble clic para volver al reparto de siempre"
      onpointerdown={(e) => drag(e, conAt)}
      ondblclick={() => ((UI.big = false), (LAY.w.con = 0.51), saveLay())}
      onkeydown={keyCon}
      data-split-con
    >
      <span class="{grip} inset-x-[42%] top-[3px] h-0.5"></span>
    </div>
    <div class={['sp', card, 'max-[60rem]:[grid-area:guide]', LAY.w.conTop ? 'order-3' : 'order-1']} style:zoom={zoomNow !== 1 ? zoomNow : undefined}>
      <div class="flex items-center gap-1 px-2 pt-2 border-b border-line" role="tablist">
        <button class={stab} role="tab" aria-selected={UI.side === 'guia'} data-side="guia" onclick={() => { UI.side = 'guia'; lab.note('side-guia'); }}>{sideLabel}</button>
        <button class={stab} role="tab" aria-selected={UI.side === 'ficha'} data-side="ficha" onclick={() => { UI.side = 'ficha'; lab.note('side-ficha'); }}>{lab.fichaLabel}</button>
        <button class={ib} onclick={reset} title="Reiniciar el escenario" aria-label="Reiniciar el escenario">
          <svg class="w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
        </button>
      </div>
      <div class="side-body overflow-auto px-4 pt-4 pb-6 text-[16px] leading-[1.55] max-[60rem]:overflow-visible max-[60rem]:pb-5">
        {#if !ready}
          <p class="mut">Cargando el laboratorio…</p>
        {:else if UI.side === 'ficha'}
          <lab.Ficha />
        {:else if mode === 'aprender'}
          {@const done = !!doneMap?.lessons[L.id]}
          <h2 class={ttl}>{L.title}</h2>
          {@render pager('Lección', li, lessons.length, done ? ', completada' : '')}
          {#if done && !lessonDone}
            <div class="flex items-center gap-2 mb-3 px-3 py-2 rounded-[10px] bg-ok-t text-[14.5px] text-ok-ink" data-again>
              <span class="flex-1">Ya completaste esta lección. Puedes repetirla para practicar{li < lessons.length - 1 ? ' o seguir con la siguiente' : ''}.</span>
              {#if li < lessons.length - 1}<button class="btn sm" onclick={() => go(li + 1)}>Siguiente lección</button>{/if}
            </div>
          {/if}
          <div class="intro prose">{@html L.intro}</div>
          <ul class="grid gap-2 list-none p-0 mt-2 mb-1">
            {#each L.points as [, t]}<li class="px-3 py-2 rounded-r-lg border-l-[3px] border-l-l2 bg-sheet-2 text-[15px] text-ink-2">{@html t}</li>{/each}
          </ul>
          <h3 class={sh}>Paso a paso <span class={shn}>{steps.filter(Boolean).length}/{L.steps.length}</span></h3>
          <ol class="grid gap-2 list-none p-0 m-0">
            {#each L.steps as s, k}
              <li class={['stp flex gap-2 p-2 rounded-[10px] border', k === cur ? 'cur bg-key-t border-l2' : 'border-transparent', cur >= 0 && k > cur && 'opacity-50']}>
                <span class={['grid flex-none size-6.5 place-items-center rounded-full font-display font-extrabold text-[13px]', steps[k] ? 'bg-ok text-on-color' : k === cur ? 'bg-ink text-paper' : 'bg-paper-2 text-ink-2']}>{steps[k] ? '✓' : k + 1}</span>
                <div>
                  <p class={['m-0 text-[15.5px]', steps[k] && 'text-mute']}>{@html s.t}</p>
                  {#if k === cur && s.where && s.where !== UI.view}
                    <button class="mt-2 px-3 py-1 rounded-full border-0 bg-acc text-on-color font-display font-bold text-[13.5px] cursor-pointer" onclick={() => setView(s.where!)}>Abrir {viewLabel(s.where)}</button>
                  {/if}
                </div>
              </li>
            {/each}
          </ol>
          <h3 class={sh}>Comprueba que lo entendiste <span class={shn}>{L.quiz.filter((x, k) => qa[k] === x.a).length}/{L.quiz.length}</span></h3>
          {#if cur >= 0}
            <p class="text-[14.5px] text-mute italic">Se desbloquea al terminar los pasos.</p>
          {:else}
            {#each L.quiz as x, k}
              <div class="qq mb-4">
                <p class="mb-2 font-bold">{@html x.q}</p>
                <div class="grid gap-2">
                  {#each x.opts as o, j}
                    <button
                      class={['px-3 py-2 rounded-lg border-[1.5px] text-left text-[15px] cursor-pointer enabled:hover:border-ink disabled:cursor-default', qa[k] !== j ? 'border-line-2 bg-sheet' : j === x.a ? 'border-ok bg-ok-t' : 'border-bad bg-bad-t']}
                      disabled={qa[k] === x.a}
                      onclick={() => answer(k, j)}>{o}</button
                    >
                  {/each}
                </div>
                {#if qa[k] != null}
                  <p class={['mt-2 mb-0 p-2 rounded-lg text-[14.5px]', qa[k] === x.a ? 'bg-ok-t' : 'bg-bad-t']}>{qa[k] === x.a ? 'Correcto. ' : 'No exactamente. '}{x.why}</p>
                {/if}
              </div>
            {/each}
          {/if}
          {#if lessonDone}
            <div class={win}>
              <h4 class={winh}>¡Lección completada!</h4>
              <p class="text-[15px]">{L.outro}</p>
              {#if li < lessons.length - 1}
                <button class="btn pri sm" onclick={() => go(li + 1)}>Siguiente lección</button>
              {:else}
                <a class="btn pri sm" href={`/m/${mod.id}/retos/`}>Pasar a los retos</a>
              {/if}
            </div>
          {/if}
        {:else if mode === 'retos'}
          {@const st = doneMap?.challenges[C.id]?.stars ?? 0}
          <h2 class={ttl}>{C.title}</h2>
          {#if exam}
            <p class="mut mb-3 text-[14.5px]">Nivel {C.lvl.toLowerCase()}</p>
          {:else}
            {@render pager('Reto', ri, challenges.length, `, nivel ${C.lvl.toLowerCase()}`, st)}
          {/if}
          <div class="intro prose">{@html C.brief}</div>
          {#if exam}
            <p class="mt-4 rounded-[10px] bg-paper-2 px-3 py-2 text-[14.5px]" data-exam-note>Se corrige solo cuando termines el reto, tal como dejes la red. Si el laboratorio tiene su propio botón de comprobar respuestas, púlsalo. Puedes pasar a otro punto y volver: aquí se queda todo como estaba.</p>
            {#if exam.hints != null}{@render clues(`Cada pista que abras quita ${String(HINT_PTS).replace('.', ',')} puntos.`)}{/if}
          {:else}
          {@render clues('Cada pista que abras quita una estrella (mínimo una).')}
          <h3 class={sh}>Comprobación</h3>
          {#if res}
            <ul class="grid gap-1 list-none p-0 mt-0 mb-3 text-[14.5px]">
              {#each C.checks as [t], k}<li class={['flex gap-2 px-2 py-1 rounded-md', res[k] ? 'bg-ok-t' : 'bg-bad-t']}><span class="w-3.5 font-extrabold">{res[k] ? '✓' : '✕'}</span>{t}</li>{/each}
            </ul>
          {/if}
          <button class="btn acc" data-check onclick={check}>Comprobar mi solución</button>
          {#if res && res.every(Boolean)}
            <div class={win}>
              <h4 class={winh}>¡Reto superado!</h4>
              {#if ri < challenges.length - 1}
                <button class="btn pri sm" onclick={() => go(ri + 1)}>Siguiente reto</button>
              {:else}
                <a class="btn pri sm" href={`/m/${mod.id}/test/`}>Hacer el test del módulo</a>
              {/if}
            </div>
          {/if}
          {/if}
        {:else}
          <h2 class={ttl}>{P.title}</h2>
          <div class="intro prose"><p>{P.desc}</p></div>
          <p class="mut text-[14px]">Aquí no hay pasos ni comprobaciones: cambia lo que quieras y prueba. Puedes cargar otro escenario abajo.</p>
        {/if}
      </div>
    </div>
    <div class={['con', card, 'max-[60rem]:[grid-area:con]', LAY.w.conTop ? 'order-1' : 'order-3']} style:zoom={zoomNow !== 1 ? zoomNow : undefined}>
      <div class="flex items-center py-2 pr-2 pl-4 border-b border-line">
        <b class="font-display text-[16px]">Pruébalo tú</b>
        <button class="{ib} max-[60rem]:hidden" id="bigBtn" onclick={() => (UI.big = !UI.big)} title={UI.big ? 'Reducir' : 'Ampliar la consola'} aria-label="Ampliar la consola">
          <svg class="w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{#if UI.big}<path d="M9 4v5H4M15 20v-5h5" />{:else}<path d="M4 9V4h5M20 15v5h-5" />{/if}</svg>
        </button>
      </div>
      {#if ready}<lab.Console />{/if}
    </div>
  </aside>

  {#if !exam}
  <footer class="[grid-area:car] flex items-center gap-3 min-w-0 max-[60rem]:flex-col max-[60rem]:items-stretch max-[60rem]:gap-1 max-[60rem]:pb-2" aria-label={mode === 'aprender' ? 'Lecciones' : mode === 'retos' ? 'Retos' : 'Escenarios'}>
    <span class="font-body text-[12px] text-mute [writing-mode:vertical-rl] rotate-180 max-[60rem]:[writing-mode:horizontal-tb] max-[60rem]:rotate-none max-[60rem]:pl-1 max-[60rem]:text-[14px]">{mode === 'aprender' ? 'Lecciones' : mode === 'retos' ? 'Retos' : 'Escenarios'}</span>
    <div class="flex flex-1 gap-2 overflow-x-auto px-0.5 pt-1 pb-2">
      {#each items as it, i}
        {@const on = mode === 'aprender' ? i === li : mode === 'retos' ? i === ri : it.id === preset}
        {@const ok = mode === 'aprender' ? !!doneMap?.lessons[it.id] : mode === 'retos' ? (doneMap?.challenges[it.id]?.stars ?? 0) : 0}
        <button
          class={['cd flex flex-none items-center gap-2 w-57.5 py-2 pr-4 pl-2 rounded-[10px] border-[1.5px] bg-sheet text-left cursor-pointer', on ? 'border-ink shadow-[0_2px_0_var(--ink)]' : 'border-line hover:border-ink-2']}
          onclick={() => go(i)}
          data-item={i}
        >
          {@html thumb(it.th)}
          <span class="flex flex-col min-w-0 leading-[1.2]">
            <small class="font-mono text-[12px] text-mute">{mode === 'libre' ? 'Escenario' : (mode === 'aprender' ? 'Lección ' : 'Reto ') + (i + 1)}{#if ok}<em class="not-italic text-ok">{mode === 'retos' ? ' ' + '★'.repeat(Number(ok)) : ' ✓'}</em>{/if}</small>
            <b class="font-display text-[14.5px] truncate">{it.title}</b>
          </span>
        </button>
      {/each}
    </div>
  </footer>
  {/if}

  {#if ready && mode !== 'libre' && !exam}
    {@const s = mode === 'aprender' && cur >= 0 ? L.steps[cur] : null}
    <div
      class="now hidden max-[60rem]:flex [grid-area:now] sticky bottom-0 z-30 items-center gap-2 -mx-2 -mb-2 px-3 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] bg-sheet border-t border-line shadow-sheet-lg"
      class:away={guideSeen && !lessonDone}
      data-now
      aria-live="polite"
    >
      {#if mode === 'aprender'}
        {#if lessonDone}
          <p class={nt}><b>Lección completada.</b></p>
          {#if li < lessons.length - 1}
            <button class="btn pri sm flex-none" onclick={() => go(li + 1)} data-now-next>Siguiente lección</button>
          {:else}
            <a class="btn pri sm flex-none" href={`/m/${mod.id}/retos/`}>Pasar a los retos</a>
          {/if}
        {:else if s}
          <div class={nt}>
            <small class="block text-[13px] text-mute">Paso {cur + 1} de {L.steps.length}</small>
            <p class={ntp}>{@html s.t}</p>
          </div>
          {#if s.where && s.where !== UI.view}
            <button class="btn sm flex-none" onclick={() => setView(s.where!)}>Abrir {viewLabel(s.where)}</button>
          {/if}
        {:else}
          <p class={nt}>Pasos hechos. Falta comprobar que lo entendiste.</p>
          <button class="btn pri sm flex-none" onclick={() => toGuide('.qq')}>Responder</button>
        {/if}
      {:else}
        <div class={nt}>
          <small class="block text-[13px] text-mute">Reto {ri + 1} de {challenges.length}</small>
          <p class={ntp}>{C.title}</p>
        </div>
        {#if res && res.every(Boolean)}
          {#if ri < challenges.length - 1}
            <button class="btn pri sm flex-none" onclick={() => go(ri + 1)}>Siguiente reto</button>
          {:else}
            <a class="btn pri sm flex-none" href={`/m/${mod.id}/test/`}>Hacer el test</a>
          {/if}
        {:else}
          <button class="btn acc sm flex-none" onclick={check}>Comprobar</button>
        {/if}
      {/if}
      <button class={pg} onclick={() => toGuide(mode === 'aprender' && cur >= 0 ? '.stp.cur' : '.sp')} aria-label="Ver la guía">
        <svg class="w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z" /></svg>
      </button>
    </div>
  {/if}

  {#if confirmBox}
    <div class="fixed inset-0 z-60 grid place-items-center p-5 bg-scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && (confirmBox = null)}>
      <div class="sheet p-6 max-w-105" role="dialog" aria-modal="true" aria-label={confirmBox.title}>
        <h3>{confirmBox.title}</h3>
        <p>{confirmBox.text}</p>
        <div class="flex justify-end gap-2">
          <button class="btn sm" onclick={() => (confirmBox = null)}>Cancelar</button>
          <button class="btn pri sm" onclick={() => { const f = confirmBox!.ok; confirmBox = null; f(); }}>Seguir</button>
        </div>
      </div>
    </div>
  {/if}

  <div class="fixed left-1/2 bottom-28 z-70 grid gap-2 justify-items-center -translate-x-1/2 pointer-events-none max-[60rem]:bottom-32" aria-live="polite">
    {#each UI.toasts as t (t.id)}<div class={['max-w-[min(560px,90vw)] px-4 py-2 rounded-[10px] text-[15px] text-paper shadow-sheet-lg', t.k === 'e' ? 'bg-bad-ink' : t.k === 'g' ? 'bg-ok-ink' : 'bg-ink']}>{t.t}</div>{/each}
  </div>
</div>

<style>
  /* Rejilla del laboratorio: áreas con nombre que cambian con el ancho, y 100vh de reserva para navegadores sin dvh.
     Los cortes usan la misma sintaxis que las variantes max-[…] de Tailwind para cambiar en el mismo píxel. */
  /* --side: el ancho que eligió el estudiante (layout.svelte.ts); si no, el de siempre (--side-w) */
  .lab-app {
    --side-w: minmax(360px, 430px);
    height: 100vh;
    height: 100dvh;
    grid-template-columns: minmax(0, 1fr) var(--side, var(--side-w));
    grid-template-rows: 58px minmax(0, 1fr) 92px;
    grid-template-areas: 'top top' 'stage side' 'car side';
  }
  @media (width < 1100px) {
    .lab-app { --side-w: 360px; }
    .lt :global(.hud) { display: none; }
  }
  /* diseño elegido: panel a la izquierda y sin la barra de abajo (solo en pantallas anchas) */
  @media (width >= 60rem) {
    .lab-app.left { grid-template-columns: var(--side, var(--side-w)) minmax(0, 1fr); grid-template-areas: 'top top' 'side stage' 'side car'; }
    .lab-app.nocar { grid-template-rows: 58px minmax(0, 1fr); grid-template-areas: 'top top' 'stage side'; }
    .lab-app.left.nocar { grid-template-areas: 'top top' 'side stage'; }
    .lab-app.nocar > footer { display: none; }
  }
  /* dentro de un reto a medida: sin cabecera ni barra de abajo; el alto lo da quien lo aloja */
  @media (width >= 60rem) {
    .lab-app.exam { height: 100%; padding-top: 8px; grid-template-rows: minmax(0, 1fr); grid-template-areas: 'stage side'; }
    .lab-app.exam.left { grid-template-areas: 'side stage'; }
  }
  /* pantallas estrechas: la guía primero y entera, el laboratorio debajo y el paso actual siempre a mano */
  @media (width < 60rem) {
    .lab-app { height: auto; grid-template-columns: minmax(0, 1fr); grid-template-rows: none; grid-template-areas: 'top' 'guide' 'stage' 'con' 'car' 'now'; }
    .lab-app.labfirst { grid-template-areas: 'top' 'stage' 'con' 'guide' 'car' 'now'; }
  }

  /* lo que llega con {@html} (iconos de las pestañas, miniaturas, textos de lección) o de la consola de cada laboratorio */
  .vtabs button :global(svg) { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; }
  .cd :global(svg) { flex: none; background: var(--sheet-2); border-radius: 8px; }
  .intro :global(p) { margin: 0 0 0.7em; }
  .intro :global(svg.anat) { width: 100%; height: auto; margin: 8px 0 8px; }
  .con :global(.con-body) { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  @media (width < 40rem) {
    .vtabs button :global(svg) { display: none; }
    .view.fit :global(.pan > svg) { min-width: 0 !important; }
  }

  /* barra del paso actual (móvil): se aparta mientras se ve la guía, solo si hay script */
  .now { transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease; }
  :global(.js) .now.away { transform: translateY(110%); opacity: 0; pointer-events: none; }
  @media (prefers-reduced-motion: reduce) { .now { transition: none; } }

  /* resaltado del paso actual: lo pone coach() en piezas de cualquier laboratorio */
  :global(.coach) { animation: coach 1.4s ease-in-out infinite; outline: 3px solid var(--coach) !important; outline-offset: 2px; }
  /* sin capa le ganaría a cualquier rounded-* de Tailwind: solo redondea lo que no trae radio propio */
  :global(.coach:where(:not([class*='rounded']))) { border-radius: 6px; }
  :global(g.coach), :global(rect.coach) { outline: none !important; filter: drop-shadow(0 0 6px var(--l2)); }
  @keyframes coach { 50% { outline-color: var(--l2); } }
</style>
