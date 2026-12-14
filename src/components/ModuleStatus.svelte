<script lang="ts">
  import { onMount } from 'svelte';
  import { store, stateOf, pctOf, missingPrereqs } from '../progress/store.svelte';
  import { MODES } from '../data/curriculum';

  interface T { concepts: number; lessons: number; challenges: number }
  let { id, totals, lessons, challenges }: { id: string; totals: T; lessons: { id: string; title: string }[]; challenges: { id: string; title: string; lvl: string }[] } = $props();
  onMount(() => store.init());
  const x = $derived(store.p.modules[id]);
  const st = $derived(stateOf(store.p, id));
  const pct = $derived(pctOf(store.p, id, totals));
  const miss = $derived(missingPrereqs(store.p, id));
  const nC = $derived(x ? Object.keys(x.concepts).length : 0);
  const nL = $derived(x ? lessons.filter((l) => x.lessons[l.id]).length : 0);
  const nR = $derived(x ? challenges.filter((c) => x.challenges[c.id]).length : 0);
  const stars = $derived(x ? Object.values(x.challenges).reduce((n, c) => n + c.stars, 0) : 0);
  const LBL: Record<string, string> = { disponible: 'Sin empezar', 'en-curso': 'En curso', completado: 'Completado', convalidado: 'Convalidado', bloqueado: 'Bloqueado', pronto: 'Próximamente' };
  const sub = (m: string) =>
    m === 'conceptos' ? `${nC}/${totals.concepts} fichas leídas`
    : m === 'aprender' ? `${nL}/${totals.lessons} lecciones`
    : m === 'retos' ? `${nR}/${totals.challenges} retos · ${stars}★`
    : m === 'test' ? (x?.quiz ? `Mejor nota ${Math.round(x.quiz.best * 100)} %${x.quiz.passed ? ' ✓' : ''}` : 'Sin hacer')
    : 'Escenarios y laboratorio vacío';
  const done = (m: string) =>
    m === 'conceptos' ? nC >= totals.concepts : m === 'aprender' ? nL >= totals.lessons : m === 'retos' ? nR >= totals.challenges : m === 'test' ? !!x?.quiz?.passed : false;
  const nextMode = $derived(MODES.find((m) => m.id !== 'libre' && !done(m.id))?.id ?? 'libre');
  const ICON: Record<string, string> = {
    conceptos: '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h6M8 11h6"/>',
    aprender: '<path d="M5 4l14 8-14 8z"/>',
    retos: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    libre: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    test: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  };
  const TONE: Record<string, string> = { 'en-curso': 'bg-acc-t text-acc-d', completado: 'bg-ok-t text-ok-ink', convalidado: 'bg-ok-t text-ok-ink', bloqueado: 'bg-bad-t text-bad-ink' };
</script>

<div class="rounded-xl border-[1.5px] border-ink bg-sheet p-4 shadow-[0_3px_0_var(--ink)]">
  <div class="mb-2 flex items-center justify-between">
    <span class={['rounded-full px-2 py-1 font-body text-[12px]', TONE[st] ?? 'bg-paper-2']} data-state={st}>{LBL[st]}</span>
    <span class="font-display text-[22px] font-extrabold">{Math.round(pct * 100)} %</span>
  </div>
  <div class="bar"><i style="width:{pct * 100}%"></i></div>
  {#if st === 'bloqueado'}
    <div>
      <p class="mt-3 mb-2 text-[15px]">Te falta: {#each miss as m, i}{i ? ', ' : ''}<a href={`/m/${m.id}/`}>{m.title}</a>{/each}. Apruébalo para desbloquear este módulo.</p>
      <button class="btn sm" data-override onclick={() => store.setOverride(id)}>Entrar igualmente</button>
    </div>
  {:else}
    <a class="btn pri mt-4 w-full justify-center" href={`/m/${id}/${nextMode}/`} data-continue>{st === 'disponible' ? 'Empezar' : 'Continuar'} con {MODES.find((m) => m.id === nextMode)?.name.toLowerCase()}</a>
  {/if}
</div>

<div class="modes mt-6 grid grid-cols-5 gap-3 max-[980px]:grid-cols-2 max-[520px]:grid-cols-[1fr]">
  {#each MODES as m, i}
    {@const ok = done(m.id)}
    <a
      class={[
        'md relative flex flex-col gap-1 rounded-xl border-[1.5px] p-4 text-ink no-underline transition-[translate,border-color] duration-150 hover:-translate-y-0.5',
        ok ? 'border-ok bg-[linear-gradient(var(--ok-t),var(--sheet)_60%)]' : 'border-line bg-sheet hover:border-ink',
      ]}
      href={`/m/${id}/${m.id}/`}
      data-mode={m.id}
    >
      <span class="absolute top-2.5 right-3 font-hand text-[26px] leading-none text-mute">{i + 1}</span>
      <svg class="size-7.5 fill-none stroke-lv stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]" viewBox="0 0 24 24" aria-hidden="true">{@html ICON[m.id]}</svg>
      <b class="font-display text-[19px]">{m.name}</b>
      <span class="flex-1 text-[14px] leading-[1.35] text-ink-2">{m.blurb}</span>
      <small class={['mt-2 font-mono text-[11.5px]', ok ? 'text-ok-ink' : 'text-mute']}>{sub(m.id)}</small>
    </a>
  {/each}
</div>
