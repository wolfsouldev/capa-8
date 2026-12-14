<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { UI, toast, type LabDef } from './ui.svelte';
  import { store, labLoad, labSave } from '../../progress/store.svelte';
  import { thumb } from '../../kit/thumbs';
  import type { Lesson, Challenge, Preset } from '../../modules/types';
  import HudXp from '../../components/HudXp.svelte';

  interface Props {
    mod: { id: string; title: string; n: number; level: string };
    mode: 'aprender' | 'retos' | 'libre';
    lessons: Lesson[];
    challenges: Challenge[];
    presets: Preset[];
    lab: LabDef;
  }
  let { mod, mode, lessons, challenges, presets, lab }: Props = $props();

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
    const s = labLoad<Saved>(mod.id);
    if (s && s.learn && s.reto && s.free) {
      Object.assign(D, s);
      li = Math.min(Math.max(0, s.learn.i | 0), lessons.length - 1);
      ri = Math.min(Math.max(0, s.reto.i | 0), challenges.length - 1);
      quiz = s.learn.quiz || {};
      hints = s.reto.hints || {};
      preset = s.free.preset || presets[0]?.id || '';
      UI.speed = s.speed || 1;
    } else preset = presets[0]?.id || '';
    const q = new URLSearchParams(location.search);
    const n = Number(q.get('n'));
    if (n >= 1) {
      if (mode === 'aprender' && n <= lessons.length) li = n - 1;
      if (mode === 'retos' && n <= challenges.length) ri = n - 1;
    }
    store.visit(mod.id, mode);
    enter();
    ready = true;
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
  function check() {
    res = C.checks.map(([, f]) => {
      try {
        return !!f();
      } catch {
        return false;
      }
    });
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

<div class="lab-app grid gap-2 px-2 pb-2">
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
    <HudXp compact />
  </header>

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

  <aside class={['[grid-area:side] grid gap-2 min-h-0 max-[60rem]:contents', UI.big ? 'grid-rows-[minmax(0,0.42fr)_minmax(0,1.58fr)]' : 'grid-rows-[minmax(0,1fr)_minmax(0,1.05fr)]']}>
    <div class="sp {card} max-[60rem]:[grid-area:guide]">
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
          {@render pager('Reto', ri, challenges.length, `, nivel ${C.lvl.toLowerCase()}`, st)}
          <div class="intro prose">{@html C.brief}</div>
          <h3 class={sh}>Pistas <span class={shn}>{hints[C.id] || 0}/{C.hints.length}</span></h3>
          <p class="mut text-[14px]">Cada pista que abras quita una estrella (mínimo una).</p>
          <ol class="pl-[1.2em] mt-0 mb-2 text-[15px]">
            {#each C.hints.slice(0, hints[C.id] || 0) as h}<li class="my-1">{h}</li>{/each}
          </ol>
          {#if (hints[C.id] || 0) < C.hints.length}
            <button class="btn sm" onclick={hint}>Ver una pista</button>
          {/if}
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
        {:else}
          <h2 class={ttl}>{P.title}</h2>
          <div class="intro prose"><p>{P.desc}</p></div>
          <p class="mut text-[14px]">Aquí no hay pasos ni comprobaciones: cambia lo que quieras y prueba. Puedes cargar otro escenario abajo.</p>
        {/if}
      </div>
    </div>
    <div class="con {card} max-[60rem]:[grid-area:con]">
      <div class="flex items-center py-2 pr-2 pl-4 border-b border-line">
        <b class="font-display text-[16px]">Pruébalo tú</b>
        <button class="{ib} max-[60rem]:hidden" id="bigBtn" onclick={() => (UI.big = !UI.big)} title={UI.big ? 'Reducir' : 'Ampliar la consola'} aria-label="Ampliar la consola">
          <svg class="w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{#if UI.big}<path d="M9 4v5H4M15 20v-5h5" />{:else}<path d="M4 9V4h5M20 15v5h-5" />{/if}</svg>
        </button>
      </div>
      {#if ready}<lab.Console />{/if}
    </div>
  </aside>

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

  {#if ready && mode !== 'libre'}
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

  <div class="toasts" aria-live="polite">
    {#each UI.toasts as t (t.id)}<div class="tst {t.k || ''}">{t.t}</div>{/each}
  </div>
</div>

<style>
  .lab-app {
    height: 100vh;
    height: 100dvh;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(360px, 430px);
    grid-template-rows: 58px minmax(0, 1fr) 92px;
    grid-template-areas: 'top top' 'stage side' 'car side';
    gap: 8px;
    padding: 0 8px 8px;
  }
  .lt { grid-area: top; display: flex; align-items: center; gap: 16px; border-bottom: 1px solid var(--line); margin: 0 -8px; padding: 0 16px; background: var(--paper-glass); }
  .back { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; border: 1.5px solid var(--ink); color: var(--ink); background: var(--sheet); }
  .back svg { width: 18px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .mt { display: flex; flex-direction: column; line-height: 1.1; min-width: 0; }
  .mt small { font-family: var(--fb); font-size: 12px; color: var(--lv-ink); }
  .mt b { font-family: var(--fd); font-size: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .modes { display: flex; gap: 2px; margin: 0 auto; background: var(--paper-2); border-radius: 999px; padding: 4px; }
  .modes a { font-family: var(--fd); font-weight: 700; font-size: 14.5px; text-decoration: none; color: var(--ink-2); padding: 4px 12px; border-radius: 999px; }
  .modes a:hover { color: var(--ink); }
  .modes a.on { background: var(--ink); color: var(--paper); }

  .stage { grid-area: stage; display: flex; flex-direction: column; min-height: 0; background: var(--sheet); border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow); overflow: hidden; }
  .vtabs { display: flex; gap: 4px; padding: 8px 8px 0; border-bottom: 1px solid var(--line); background: var(--sheet-2); }
  .vtabs button { display: flex; align-items: center; gap: 8px; border: 1px solid transparent; border-bottom: none; background: none; padding: 8px 16px; border-radius: 8px 8px 0 0; font-family: var(--fd); font-weight: 700; font-size: 14px; color: var(--mute); cursor: pointer; margin-bottom: -1px; }
  .vtabs button :global(svg) { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; }
  .vtabs button.on { background: var(--sheet); border-color: var(--line); color: var(--ink); }
  .view { flex: 1; min-height: 0; position: relative; display: flex; flex-direction: column; }
  .zbar { display: none; }

  .side { grid-area: side; display: grid; grid-template-rows: minmax(0, 1fr) minmax(0, 1.05fr); gap: 8px; min-height: 0; }
  .big .side { grid-template-rows: minmax(0, 0.42fr) minmax(0, 1.58fr); }
  .sp, .con { background: var(--sheet); border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow); display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
  .stabs { display: flex; align-items: center; gap: 4px; padding: 8px 8px 0 8px; border-bottom: 1px solid var(--line); }
  .stabs button[role='tab'] { border: none; background: none; padding: 8px 12px 8px; font-family: var(--fd); font-weight: 700; font-size: 15px; color: var(--mute); cursor: pointer; border-bottom: 3px solid transparent; }
  .stabs button.on { color: var(--ink); border-color: var(--l8); }
  .ib { margin-left: auto; width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--line); background: var(--sheet); display: grid; place-items: center; cursor: pointer; color: var(--ink-2); flex: none; }
  .ib:hover { border-color: var(--ink); color: var(--ink); }
  .ib svg { width: 17px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .side-body { overflow: auto; padding: 16px 16px 24px; font-size: 16px; line-height: 1.55; }
  .kick { font-family: var(--fb); font-size: 11.5px; color: var(--mute); }
  .ttl { font-size: 25px; margin: 4px 0 4px; }
  .pos { font-size: 14.5px; color: var(--mute); margin: 0 0 12px; }
  .pager { display: flex; align-items: center; gap: 4px; margin: 0 0 12px; }
  .pager .pos { flex: 1; margin: 0; }
  .pg { flex: none; width: 36px; height: 36px; display: grid; place-items: center; border-radius: 8px; border: 1px solid var(--line); background: var(--sheet); color: var(--ink-2); cursor: pointer; }
  .pg svg { width: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .pg:hover:not(:disabled) { border-color: var(--ink); color: var(--ink); }
  .pg:disabled { opacity: 0.55; cursor: not-allowed; }
  @media (pointer: coarse) { .pg { width: 44px; height: 44px; } }
  .now { display: none; }
  .pos .stars { color: var(--note-ink); margin-left: 8px; letter-spacing: 0.02em; }
  .intro :global(p) { margin: 0 0 0.7em; }
  .intro :global(svg.anat) { width: 100%; height: auto; margin: 8px 0 8px; }
  .pts { list-style: none; padding: 0; margin: 8px 0 4px; display: grid; gap: 8px; }
  .pts li { padding: 8px 12px; background: var(--sheet-2); border-left: 3px solid var(--l2); border-radius: 0 8px 8px 0; font-size: 15px; color: var(--ink-2); }
  .sh { display: flex; justify-content: space-between; align-items: baseline; font-size: 17px; margin: 16px 0 8px; padding-bottom: 4px; border-bottom: 1.5px dashed var(--line-2); }
  .sh span { font-family: var(--fm); font-size: 13px; color: var(--mute); }
  .stps { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
  .stp { display: flex; gap: 8px; padding: 8px 8px; border-radius: 10px; border: 1px solid transparent; }
  .stp p { margin: 0; font-size: 15.5px; }
  .stp .ck { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 13px; background: var(--paper-2); color: var(--ink-2); }
  .stp.done .ck { background: var(--ok); color: var(--on-color); }
  .stp.done p { color: var(--mute); }
  .stp.cur { background: var(--key-t); border-color: var(--l2); }
  .stp.cur .ck { background: var(--ink); color: var(--paper); }
  .stp.lock { opacity: 0.5; }
  .gob { margin-top: 8px; border: none; background: var(--acc); color: var(--on-color); font-family: var(--fd); font-weight: 700; font-size: 13.5px; padding: 4px 12px; border-radius: 999px; cursor: pointer; }
  .lockq { font-size: 14.5px; color: var(--mute); font-style: italic; }
  .qq { margin-bottom: 16px; }
  .qt { font-weight: 700; margin: 0 0 8px; }
  .qo { display: grid; gap: 8px; }
  .qo button { text-align: left; padding: 8px 12px; border-radius: 8px; border: 1.5px solid var(--line-2); background: var(--sheet); cursor: pointer; font-size: 15px; }
  .qo button:hover:not(:disabled) { border-color: var(--ink); }
  .qo button.right { border-color: var(--ok); background: var(--ok-t); }
  .qo button.wrong { border-color: var(--bad); background: var(--bad-t); }
  .qo button:disabled { cursor: default; }
  .why { font-size: 14.5px; margin: 8px 0 0; padding: 8px 8px; border-radius: 8px; background: var(--bad-t); }
  .why.g { background: var(--ok-t); }
  .again { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; padding: 8px 12px; border-radius: 10px; background: var(--ok-t); font-size: 14.5px; color: var(--ok-ink); }
  .again span { flex: 1; }
  .win { margin-top: 16px; padding: 16px 16px; border-radius: 10px; background: var(--ok-t); border: 1.5px solid var(--ok); }
  .win h4 { font-size: 19px; margin: 0 0 4px; color: var(--ok-ink); }
  .win p { font-size: 15px; }
  .small { font-size: 14px; }
  .hints { padding-left: 1.2em; margin: 0 0 8px; font-size: 15px; }
  .hints li { margin: 4px 0; }
  .chk { list-style: none; padding: 0; margin: 0 0 12px; display: grid; gap: 4px; font-size: 14.5px; }
  .chk li { display: flex; gap: 8px; padding: 4px 8px; border-radius: 6px; background: var(--bad-t); }
  .chk li.ok { background: var(--ok-t); }
  .chk span { font-weight: 800; width: 14px; }

  .con-h { display: flex; align-items: center; padding: 8px 8px 8px 16px; border-bottom: 1px solid var(--line); }
  .con-h b { font-family: var(--fd); font-size: 16px; }
  .con :global(.con-body) { flex: 1; min-height: 0; display: flex; flex-direction: column; }

  .car { grid-area: car; display: flex; align-items: center; gap: 12px; min-width: 0; }
  .car-l { font-family: var(--fb); font-size: 12px; color: var(--mute); writing-mode: vertical-rl; transform: rotate(180deg); }
  .cards { display: flex; gap: 8px; overflow-x: auto; padding: 4px 2px 8px; flex: 1; }
  .cd { flex: none; display: flex; align-items: center; gap: 8px; width: 230px; padding: 8px 16px 8px 8px; border-radius: 10px; border: 1.5px solid var(--line); background: var(--sheet); cursor: pointer; text-align: left; }
  .cd:hover { border-color: var(--ink-2); }
  .cd.on { border-color: var(--ink); box-shadow: 0 2px 0 var(--ink); }
  .cd :global(svg) { flex: none; background: var(--sheet-2); border-radius: 8px; }
  .cd span { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }
  .cd small { font-family: var(--fm); font-size: 12px; color: var(--mute); }
  .cd small em { font-style: normal; color: var(--ok); }
  .cd b { font-family: var(--fd); font-size: 14.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .ov { position: fixed; inset: 0; background: var(--scrim); display: grid; place-items: center; z-index: 60; padding: 20px; }
  .dlg { padding: 24px 24px; max-width: 420px; }
  .dlg .row { display: flex; gap: 8px; justify-content: flex-end; }
  .toasts { position: fixed; left: 50%; bottom: 112px; transform: translateX(-50%); display: grid; gap: 8px; z-index: 70; justify-items: center; pointer-events: none; }
  .tst { background: var(--ink); color: var(--paper); padding: 8px 16px; border-radius: 10px; font-size: 15px; box-shadow: var(--shadow-lg); max-width: min(560px, 90vw); }
  .tst.e { background: var(--bad-ink); }
  .tst.g { background: var(--ok-ink); }

  :global(.coach) { animation: coach 1.4s ease-in-out infinite; outline: 3px solid var(--coach) !important; outline-offset: 2px; border-radius: 6px; }
  :global(g.coach), :global(rect.coach) { outline: none !important; filter: drop-shadow(0 0 6px var(--l2)); }
  @keyframes coach { 50% { outline-color: var(--l2); } }

  @media (max-width: 1100px) {
    .lab-app { grid-template-columns: minmax(0, 1fr) 360px; }
    .modes a { padding: 4px 8px; font-size: 13.5px; }
    .lt :global(.hud) { display: none; }
  }
  /* pantallas estrechas: la guía primero y entera, el laboratorio debajo y el paso actual siempre a mano */
  @media (max-width: 60rem) {
    .lab-app { height: auto; grid-template-columns: minmax(0, 1fr); grid-template-rows: none; grid-template-areas: 'top' 'guide' 'stage' 'con' 'car' 'now'; }
    .lt { flex-wrap: wrap; padding: 8px 12px; gap: 8px; }
    .modes { order: 3; width: 100%; overflow-x: auto; margin: 0; }
    .modes a { white-space: nowrap; }
    .side { display: contents; }
    .sp { grid-area: guide; }
    .side-body { overflow: visible; padding: 16px 16px 20px; }
    .con { grid-area: con; }
    #bigBtn { display: none; }
    .stage { min-height: 0; }
    .view { flex: none; }
    .vtabs { overflow-x: auto; }
    .vtabs button { flex: none; white-space: nowrap; }
    .modes { justify-content: space-between; }
    .car { flex-direction: column; align-items: stretch; gap: 4px; padding-bottom: 8px; }
    .car-l { writing-mode: horizontal-tb; transform: none; font-size: 14px; padding-left: 4px; }
    .now {
      grid-area: now; position: sticky; bottom: 0; z-index: 30;
      display: flex; align-items: center; gap: 8px;
      margin: 0 -8px -8px; padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
      background: var(--sheet); border-top: 1px solid var(--line); box-shadow: var(--shadow-lg);
      transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease;
    }
    /* la barra solo se aparta cuando hay script; sin él se queda visible */
    :global { .js .lab-app .now.away { transform: translateY(110%); opacity: 0; pointer-events: none; } }
    .nt { flex: 1; min-width: 0; margin: 0; font-size: 15px; line-height: 1.35; }
    .nt small { display: block; font-size: 13px; color: var(--mute); }
    .nt p { margin: 0; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .now :global(.btn) { flex: none; white-space: nowrap; }
    .toasts { bottom: 128px; }
  }
  @media (max-width: 60rem) and (prefers-reduced-motion: reduce) { .now { transition: none; } }
  @media (max-width: 40rem) {
    .zbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 8px 4px 12px; border-bottom: 1px solid var(--line); background: var(--sheet-2); font-size: 14px; color: var(--mute); }
    .zseg { display: flex; gap: 2px; background: var(--paper-2); border-radius: 999px; padding: 4px; }
    .zseg button { border: 0; background: none; padding: 4px 12px; border-radius: 999px; font: inherit; font-family: var(--fd); font-weight: 700; font-size: 14px; color: var(--ink-2); cursor: pointer; white-space: nowrap; }
    .zseg button.on { background: var(--ink); color: var(--paper); }
    .view.fit :global(.pan > svg) { min-width: 0 !important; }
    .vtabs { gap: 0; padding: 4px 4px 0; }
    .vtabs button { padding: 8px 8px; font-size: 14px; }
    .vtabs button :global(svg) { display: none; }
  }
</style>
