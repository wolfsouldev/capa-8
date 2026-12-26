<script lang="ts">
  // «Ponte a prueba»: elegir temas, sortear, hacer el reto y ver el resultado.
  import { onMount, tick } from 'svelte';
  import { LEVELS, BLOCKS } from '../../data/curriculum';
  import { HINT_PTS, MAX_EXITS, PASS, estimate, gradeRun, keyOf, makePlan, weakOf, type Config, type Dif, type ModInfo, type Plan, type Ritmo } from '../../engine/reto';
  import { store, isDone } from '../../progress/store.svelte';
  import { loadItems, type Loaded } from './load';
  import { dur } from './fmt';
  import Runner, { type Outcome } from './Runner.svelte';
  import Result from './Result.svelte';

  let { infos }: { infos: ModInfo[] } = $props();
  const mods = $derived(Object.fromEntries(infos.map((m) => [m.id, m])));

  const KEY = 'capa8:reto';
  let cfg = $state<Config>({ mods: [], nq: 10, nl: 1, dif: 'mezcla', ritmo: 'normal', pistas: false });
  let seen: string[] = [];
  let phase = $state<'setup' | 'ready' | 'run' | 'end'>('setup');
  let plan = $state.raw<Plan | null>(null);
  let items = $state.raw<Loaded[] | null>(null);
  let outcome = $state.raw<Outcome | null>(null);
  let err = $state('');
  let run = $state(0);

  const NQ = [0, 5, 10, 15, 20, 30];
  const NL = [0, 1, 2, 3, 4];
  const DIF: { id: Dif; name: string }[] = [
    { id: 'facil', name: 'Básicos' },
    { id: 'mezcla', name: 'De todo' },
    { id: 'dificil', name: 'Avanzados' },
  ];
  const RIT: { id: Ritmo; name: string }[] = [
    { id: 'calma', name: 'Con calma' },
    { id: 'normal', name: 'Normal' },
    { id: 'justo', name: 'Contrarreloj' },
  ];

  onMount(() => {
    store.init();
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      const c = s?.cfg;
      if (c && Array.isArray(c.mods))
        cfg = {
          mods: c.mods.filter((x: string) => infos.some((m) => m.id === x)),
          nq: NQ.includes(c.nq) ? c.nq : 10,
          nl: NL.includes(c.nl) ? c.nl : 1,
          dif: DIF.some((d) => d.id === c.dif) ? c.dif : 'mezcla',
          ritmo: RIT.some((r) => r.id === c.ritmo) ? c.ritmo : 'normal',
          pistas: c.pistas === true,
        };
      if (Array.isArray(s?.seen)) seen = s.seen.filter((x: unknown) => typeof x === 'string');
    } catch {}
  });
  function remember() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ cfg: $state.snapshot(cfg), seen }));
    } catch {}
  }

  const est = $derived(estimate(infos, cfg));
  const runs = $derived(store.p.runs ?? []);
  const doneIds = $derived(infos.filter((m) => isDone(store.p, m.id)).map((m) => m.id));
  const weak = $derived(weakOf(runs).filter((id) => infos.some((m) => m.id === id)));
  const has = (id: string) => cfg.mods.includes(id);
  const allOn = (ids: string[]) => ids.length > 0 && ids.every(has);
  function toggle(ids: string[]) {
    cfg.mods = allOn(ids) ? cfg.mods.filter((x) => !ids.includes(x)) : [...new Set([...cfg.mods, ...ids])];
  }

  async function top() {
    await tick();
    document.querySelector('#reto')?.scrollIntoView({ block: 'start' });
  }
  function prepare() {
    err = '';
    plan = makePlan(infos, $state.snapshot(cfg), seen);
    items = null;
    phase = 'ready';
    remember();
    fetchItems();
    top();
  }
  async function fetchItems() {
    const p = plan!;
    err = '';
    try {
      const x = await loadItems(p.items);
      if (plan !== p) return;
      items = x;
      // listo para empezar con Enter
      await tick();
      document.querySelector<HTMLElement>('[data-begin]')?.focus({ preventScroll: true });
    } catch {
      if (plan === p) err = 'No se pudo cargar el reto. Comprueba la conexión y vuelve a intentarlo.';
    }
  }

  type KeyLock = Navigator & { keyboard?: { lock?: (k: string[]) => Promise<void>; unlock?: () => void } };
  async function begin() {
    err = '';
    if (document.fullscreenEnabled) {
      try {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        err = 'El navegador no dejó abrir la pantalla completa. Dale permiso y vuelve a pulsar el botón.';
        return;
      }
      // donde se puede, Esc queda para la terminal y para salir hay que mantenerla pulsada
      (navigator as KeyLock).keyboard?.lock?.(['Escape']).catch(() => {});
    }
    seen = [...seen.filter((k) => !plan!.items.some((it) => keyOf(it) === k)), ...plan!.items.map(keyOf)].slice(-600);
    remember();
    run++;
    phase = 'run';
  }
  async function end(o: Outcome) {
    const g = gradeRun(o.items, o.got, o.hints);
    store.addRun({ at: new Date().toISOString(), score: g.score, q: g.q, labs: g.labs, used: o.used, limit: o.limit, end: o.end, ...(g.hints ? { hints: g.hints } : {}), by: g.by });
    outcome = o;
    phase = 'end';
    (navigator as KeyLock).keyboard?.unlock?.();
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    await top();
    document.querySelector<HTMLElement>('[data-result-title]')?.focus({ preventScroll: true });
  }
  function insist(ids: string[]) {
    cfg.mods = ids;
    prepare();
  }

  const labsIn = $derived(plan?.items.filter((x) => x.kind === 'lab') ?? []);
  const qsIn = $derived((plan?.items.length ?? 0) - labsIn.length);
  const modsIn = $derived(new Set(plan?.items.map((x) => x.mod)).size);
  const when = (at: string) => new Date(at).toLocaleDateString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const topicsOf = (by: Record<string, unknown>) => {
    const t = Object.keys(by).map((id) => mods[id]?.title ?? id);
    return t.length > 3 ? `${t.slice(0, 2).join(', ')} y ${t.length - 2} temas más` : t.join(', ');
  };
  const seg = 'cursor-pointer rounded-full border-0 bg-transparent px-4 py-2 font-display text-[15px] font-bold text-ink-2 hover:text-ink aria-pressed:bg-ink aria-pressed:text-paper';
  const quick = 'cursor-pointer rounded-full border-[1.5px] border-line-2 bg-sheet px-3 py-1.5 font-display text-[14.5px] font-bold text-ink-2 enabled:hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper disabled:cursor-default disabled:opacity-50';
</script>

{#snippet clues()}
  {@render choice('Pistas', [{ v: 0, name: 'Sin pistas' }, { v: 1, name: 'Con pistas' }], cfg.pistas ? 1 : 0, (v) => (cfg.pistas = !!v))}
{/snippet}

{#snippet choice(label: string, opts: { v: string | number; name: string }[], cur: string | number, set: (v: any) => void, off = false)}
  <div class={off ? 'opacity-50' : ''}>
    <h3 class="mt-0 mb-2 text-[18px]">{label}</h3>
    <div class="inline-flex max-w-full flex-wrap rounded-3xl bg-paper-2 p-1" role="group" aria-label={label}>
      {#each opts as o}<button class={seg} aria-pressed={cur === o.v} disabled={off} onclick={() => set(o.v)} data-set={`${label}:${o.v}`}>{o.name}</button>{/each}
    </div>
  </div>
{/snippet}

<div id="reto" class="scroll-mt-24">
  {#if phase === 'setup'}
    <h2 class="mt-0 mb-2 text-[26px]">1. Elige los temas</h2>
    <div class="mb-5 flex flex-wrap gap-2">
      <button class={quick} aria-pressed={allOn(infos.map((m) => m.id))} onclick={() => toggle(infos.map((m) => m.id))} data-quick="todo">Todo el curso</button>
      <button class={quick} disabled={!doneIds.length} aria-pressed={allOn(doneIds)} onclick={() => (cfg.mods = allOn(doneIds) ? [] : doneIds.slice())} data-quick="hechos">Lo que ya completé</button>
      <button class={quick} disabled={!weak.length} aria-pressed={allOn(weak)} onclick={() => (cfg.mods = allOn(weak) ? [] : weak.slice())} data-quick="flojos">Mis puntos flojos</button>
      {#each BLOCKS as b}
        {@const ids = infos.filter((m) => m.block === b.id).map((m) => m.id)}
        <button class={quick} aria-pressed={allOn(ids)} onclick={() => toggle(ids)}>{b.name}</button>
      {/each}
      {#if cfg.mods.length}<button class="cursor-pointer border-0 bg-transparent px-2 text-[15px] text-acc underline underline-offset-3" onclick={() => (cfg.mods = [])}>Quitar todos</button>{/if}
    </div>
    <div class="grid grid-cols-3 gap-6 max-[900px]:grid-cols-1">
      {#each LEVELS as l}
        {@const ms = infos.filter((m) => m.level === l.id)}
        <fieldset class={`lv-${l.id} m-0 min-w-0 border-0 p-0`}>
          <legend class="mb-2 flex w-full items-baseline justify-between border-b-[3px] border-b-lv p-0 pb-1">
            <b class="font-display text-[19px]">{l.name}</b>
            <button class="cursor-pointer border-0 bg-transparent p-1 text-[14px] text-acc underline underline-offset-3" onclick={() => toggle(ms.map((m) => m.id))} aria-label="{allOn(ms.map((m) => m.id)) ? 'Quitar' : 'Marcar'} todo el nivel {l.name}">{allOn(ms.map((m) => m.id)) ? 'Quitar todos' : 'Marcar todos'}</button>
          </legend>
          <div class="grid gap-1">
            {#each ms as m (m.id)}
              <label class={['flex cursor-pointer items-center gap-2.5 rounded-lg border-[1.5px] px-2.5 py-1.5 text-[15.5px] leading-tight has-focus-visible:outline-3 has-focus-visible:outline-acc', has(m.id) ? 'border-ink bg-key-t' : 'border-transparent hover:bg-paper-2']}>
                <input class="size-4.5 flex-none accent-ink outline-none" type="checkbox" checked={has(m.id)} onchange={() => toggle([m.id])} data-topic={m.id} />
                <span class="min-w-0 flex-1">{m.n}. {m.title}</span>
                {#if isDone(store.p, m.id)}<small class="flex-none font-bold text-ok-ink" title="Módulo completado">✓<span class="sr-only"> completado</span></small>{/if}
              </label>
            {/each}
          </div>
        </fieldset>
      {/each}
    </div>

    <h2 class="mt-10 mb-4 text-[26px]">2. Ponle medida</h2>
    <div class="flex flex-wrap gap-x-10 gap-y-5">
      {@render choice('Preguntas', NQ.map((v) => ({ v, name: v ? String(v) : 'Ninguna' })), cfg.nq, (v) => (cfg.nq = v))}
      {@render choice('Laboratorios', NL.map((v) => ({ v, name: v ? String(v) : 'Ninguno' })), cfg.nl, (v) => (cfg.nl = v))}
      {@render choice('Nivel de los laboratorios', DIF.map((d) => ({ v: d.id, name: d.name })), cfg.dif, (v) => (cfg.dif = v), !cfg.nl)}
      {@render choice('Tiempo', RIT.map((d) => ({ v: d.id, name: d.name })), cfg.ritmo, (v) => (cfg.ritmo = v))}
      {@render clues()}
    </div>

    <div class="sticky bottom-3 z-10 mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-ink bg-sheet px-5 py-4 shadow-[0_4px_0_var(--ink)] max-sm:flex-nowrap max-sm:gap-3 max-sm:px-3 max-sm:py-2">
      <p class="m-0 text-[17px] max-sm:text-[15px] max-sm:leading-snug" aria-live="polite" data-est>
        {#if !cfg.mods.length}Marca al menos un tema para empezar.
        {:else if !est.nq && !est.nl}Pon alguna pregunta o algún laboratorio.
        {:else}<b>{cfg.mods.length} {cfg.mods.length === 1 ? 'tema' : 'temas'}</b>:
          {[est.nq ? `${est.nq} ${est.nq === 1 ? 'pregunta' : 'preguntas'}` : '', est.nl ? `${est.nl} ${est.nl === 1 ? 'laboratorio' : 'laboratorios'}` : ''].filter(Boolean).join(' y ')}, unos <b>{est.min} min</b>.{#if est.nq < cfg.nq} <span class="text-mute">No hay más preguntas de {cfg.mods.length === 1 ? 'ese tema' : 'esos temas'}.</span>{/if}
        {/if}
      </p>
      <button class="btn pri flex-none" onclick={prepare} disabled={!est.nq && !est.nl} data-prepare>Preparar<span class="max-sm:sr-only">&nbsp;el reto</span></button>
    </div>

    {#if runs.length}
      <h2 class="mt-12 mb-3 text-[26px]">Tus últimos retos</h2>
      <ul class="grid list-none gap-2 p-0" data-runs>
        {#each runs.slice(-8).reverse() as r (r.at)}
          <li class="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-4 rounded-[10px] border border-line bg-sheet px-4 py-2 max-sm:grid-cols-[60px_minmax(0,1fr)]">
            <b class={['font-display text-[24px]', r.score >= PASS ? 'text-ok-ink' : 'text-bad-ink']}>{Math.round(r.score * 100)}<small class="text-[14px]">%</small></b>
            <span class="min-w-0 leading-snug">{topicsOf(r.by)}<small class="block text-[14px] text-mute">{r.q[1] ? `${r.q[0]}/${r.q[1]} preguntas` : ''}{r.q[1] && r.labs[1] ? ', ' : ''}{r.labs[1] ? `${r.labs[0]}/${r.labs[1]} laboratorios` : ''}, {dur(r.used)}{r.hints ? `, ${r.hints} ${r.hints === 1 ? 'pista' : 'pistas'}` : ''}{r.end === 'tiempo' ? ', sin tiempo' : r.end === 'salida' ? ', cerrado por salir' : ''}</small></span>
            <time class="font-mono text-[13px] text-mute max-sm:col-start-2" datetime={r.at}>{when(r.at)}</time>
          </li>
        {/each}
      </ul>
    {/if}
  {:else if phase === 'ready' && plan}
    <h2 class="mt-0 mb-3 text-[30px]">Tu reto está listo</h2>
    <dl class="m-0 mb-6 flex flex-wrap gap-x-10 gap-y-3" data-plan>
      <div class="flex flex-col-reverse"><dt class="text-[15px] text-mute">minutos</dt><dd class="m-0 font-display text-[44px] leading-none font-extrabold">{plan.secs / 60}</dd></div>
      {#if qsIn}<div class="flex flex-col-reverse"><dt class="text-[15px] text-mute">{qsIn === 1 ? 'pregunta' : 'preguntas'}</dt><dd class="m-0 font-display text-[44px] leading-none font-extrabold">{qsIn}</dd></div>{/if}
      {#if labsIn.length}<div class="flex flex-col-reverse"><dt class="text-[15px] text-mute">{labsIn.length === 1 ? 'laboratorio' : 'laboratorios'}</dt><dd class="m-0 font-display text-[44px] leading-none font-extrabold">{labsIn.length}</dd></div>{/if}
      <div class="flex flex-col-reverse"><dt class="text-[15px] text-mute">{modsIn === 1 ? 'tema' : 'temas'}</dt><dd class="m-0 font-display text-[44px] leading-none font-extrabold">{modsIn}</dd></div>
    </dl>
    <ul class="max-w-[46em] pl-[1.2em] text-[17px] leading-relaxed">
      <li>Se hace a <b>pantalla completa</b>. Si sales o cambias de pestaña hay {MAX_EXITS} avisos; a la siguiente, el reto se cierra y se corrige como esté.</li>
      <li class="max-[60rem]:hidden pointer-coarse:hidden">Con el teclado vas más rápido: la letra o el número elige la respuesta y Enter pasa a la siguiente. En los laboratorios se pasa con Ctrl+Enter.</li>
      <li>El reloj no se para. Puedes saltar entre los puntos y cambiar tus respuestas hasta el final.</li>
      {#if labsIn.length}<li>En los laboratorios cuenta cómo dejes la red. Si resuelves una parte, suma esa parte.</li>{/if}
      <li>Los aciertos y las explicaciones salen al terminar. Se supera con un {PASS * 100} %.</li>
    </ul>
    <div class="mt-6 flex flex-wrap items-end gap-x-5 gap-y-2" data-clues>
      {@render clues()}
      <p class="m-0 max-w-[30em] pb-2 text-[15.5px] text-ink-2" aria-live="polite">{cfg.pistas ? `Podrás pedirlas en las preguntas y en los laboratorios. Cada una quita ${String(HINT_PTS).replace('.', ',')} puntos.` : 'Sin ayuda: solo cuenta lo que sepas.'}</p>
    </div>
    {#if err}<p class="rounded-[10px] border-[1.5px] border-bad-line bg-bad-t px-4 py-3 text-[17px]" role="alert">{err}</p>{/if}
    <div class="mt-6 flex flex-wrap gap-3">
      {#if err && !items}<button class="btn pri" onclick={fetchItems}>Volver a cargar</button>
      {:else}<button class="btn pri" onclick={begin} disabled={!items} data-begin>{items ? 'Empezar' : 'Cargando…'}</button>{/if}
      <button class="btn" onclick={() => { phase = 'setup'; top(); }}>Cambiar algo</button>
    </div>
  {:else if phase === 'run' && plan && items}
    {#key run}<Runner {items} secs={plan.secs} pistas={cfg.pistas} {mods} onend={end} />{/key}
  {:else if phase === 'end' && outcome}
    <Result o={outcome} {mods} onagain={prepare} onweak={insist} onsetup={() => { phase = 'setup'; top(); }} />
  {/if}
</div>
