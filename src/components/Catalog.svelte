<script lang="ts">
  import { onMount } from 'svelte';
  import { MODULES, LEVELS, BLOCKS, LAYER_NAMES, type LevelId, type BlockId } from '../data/curriculum';
  import { store, stateOf, pctOf, isDone, type ModState } from '../progress/store.svelte';

  let { totals }: { totals: Record<string, { concepts: number; lessons: number; challenges: number }> } = $props();
  onMount(() => {
    store.init();
    const h = location.hash.slice(1);
    if (LEVELS.some((l) => l.id === h)) document.getElementById(h)?.scrollIntoView();
  });
  let q = $state('');
  let lv = $state<LevelId | ''>('');
  let bl = $state<BlockId | ''>('');
  let only = $state<'' | 'listos' | 'pendientes'>('');

  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const st = (id: string): ModState => stateOf(store.p, id);
  const shown = $derived(
    MODULES.filter((m) => {
      if (lv && m.level !== lv) return false;
      if (bl && m.block !== bl) return false;
      if (only === 'listos' && !m.ready) return false;
      if (only === 'pendientes' && (!m.ready || isDone(store.p, m.id))) return false;
      if (q.trim()) {
        const hay = norm([m.title, m.summary, ...(m.tags || []), ...m.goals, 'modulo ' + m.n].join(' '));
        return norm(q.trim()).split(/\s+/).every((w) => hay.includes(w));
      }
      return true;
    }),
  );
  const LBL: Record<ModState, string> = { disponible: 'Disponible', 'en-curso': 'En curso', completado: 'Completado', convalidado: 'Convalidado', bloqueado: 'Bloqueado', pronto: 'Próximamente' };
  const lvDone = (l: LevelId) => MODULES.filter((m) => m.level === l && isDone(store.p, m.id)).length;
  // siguiente recomendado: el primero listo y no completado cuyos prerrequisitos estén hechos
  const SEL = 'rounded-lg border-[1.5px] border-field bg-sheet p-2 font-[inherit] text-[15px] leading-[inherit]';
  const TAG: Record<ModState, string> = { disponible: 'bg-ink text-paper', 'en-curso': 'bg-acc-t text-acc-d', completado: 'bg-ok-t text-ok-ink', convalidado: 'bg-ok-t text-ok-ink', bloqueado: 'bg-bad-t text-bad-ink', pronto: 'bg-paper-2' };
  const seg = (on: boolean) => ['cursor-pointer rounded-full border-0 px-3 py-2 font-display text-[14px] font-bold', on ? 'bg-ink text-paper' : 'bg-transparent text-ink-2'];
  const rec = $derived(MODULES.find((m) => m.ready && !isDone(store.p, m.id) && st(m.id) !== 'bloqueado')?.id);
</script>

<div class="sheet sticky top-[72px] z-5 mb-6 grid gap-2 px-4 py-3 max-[760px]:static max-[760px]:top-0">
  <input class="rounded-full border-[1.5px] border-ink bg-surface-bright px-4 py-2 font-[inherit] text-[17px] leading-[inherit]" type="search" placeholder="Busca un tema: VLAN, DNS, máscara, cable…" bind:value={q} aria-label="Buscar un módulo" data-search />
  <div class="flex flex-wrap items-center gap-2">
    <select class={SEL} bind:value={lv} aria-label="Nivel"><option value="">Todos los niveles</option>{#each LEVELS as l}<option value={l.id}>{l.name}</option>{/each}</select>
    <select class={SEL} bind:value={bl} aria-label="Bloque"><option value="">Todos los bloques</option>{#each BLOCKS as b}<option value={b.id}>{b.name}</option>{/each}</select>
    <div class="flex rounded-full bg-paper-2 p-1" role="group" aria-label="Estado">
      <button class={seg(only === '')} onclick={() => (only = '')}>Todos</button>
      <button class={seg(only === 'listos')} onclick={() => (only = 'listos')} data-only="listos">Con laboratorio</button>
      <button class={seg(only === 'pendientes')} onclick={() => (only = 'pendientes')}>Por hacer</button>
    </div>
  </div>
</div>

{#each LEVELS as l}
  {@const ms = shown.filter((m) => m.level === l.id)}
  {#if ms.length}
    <section class="lv-{l.id} mb-11 scroll-mt-[170px]" id={l.id}>
      <header class="mb-4 grid grid-cols-[auto_1fr_auto] items-center gap-4 max-[760px]:grid-cols-[auto_1fr]">
        <div class="grid size-14.5 place-items-center rounded-full border-2 border-ink bg-lv font-display text-[28px] font-extrabold text-on-color shadow-[0_3px_0_var(--ink)]">{l.n}</div>
        <div>
          <h2 class="m-0 text-[30px]">{l.name}</h2>
          <p class="mt-0.5 mb-0 max-w-[42em] text-ink-2">{l.blurb} <span class="ml-2 font-mono text-[14px] font-medium text-lv-ink">Del {l.range} del curso.</span></p>
        </div>
        <div class="grid justify-items-end gap-2 font-mono text-[12.5px] text-mute max-[760px]:col-span-full max-[760px]:justify-items-start">
          <span>{lvDone(l.id)}/{MODULES.filter((m) => m.level === l.id).length} completados</span>
          <a class="btn sm" href={`/examen/${l.id}/`}>Examen del nivel</a>
        </div>
      </header>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
        {#each ms as m (m.id)}
          {@const s = st(m.id)}
          {@const p = m.ready ? pctOf(store.p, m.id, totals[m.id]) : 0}
          <a
            class={[
              'layer-' + m.layer,
              'relative flex min-h-[178px] flex-col gap-2 rounded-xl border-[1.5px] border-t-[5px] border-line border-t-lc p-4 text-ink no-underline',
              'transition-[translate,rotate,border-color,box-shadow] duration-150 hover:-translate-y-[3px] hover:-rotate-[0.3deg] hover:border-ink hover:border-t-lc hover:shadow-sheet-lg',
              s === 'pronto' ? 'border-dashed bg-transparent opacity-[.78] [border-top-style:solid]' : 'bg-sheet',
              rec === m.id && 'shadow-[0_0_0_3px_var(--l2),var(--shadow)]',
            ]}
            href={`/m/${m.id}/`} data-mod={m.id} data-state={s}>
            <span class="font-display text-[30px] leading-none font-extrabold text-lv">{String(m.n).padStart(2, '0')}</span>
            <span class="absolute top-3.5 right-3.5 rounded-md bg-lc px-2 py-0.5 font-mono text-[11px] font-bold text-on-color" title={LAYER_NAMES[m.layer]}>L{m.layer}</span>
            <b class={['font-display text-[19px] leading-[1.15]', s === 'pronto' && 'text-ink-2']}>{m.title}</b>
            <span class="flex-1 text-[14.5px] leading-[1.35] text-ink-2">{m.summary}</span>
            <span class="mt-2 flex items-center gap-2">
              <span class={['whitespace-nowrap rounded-full px-2 py-0.5 font-body text-[11px]', TAG[s]]}>{#if s === 'bloqueado'}<svg class="mr-1 size-2.75 fill-none stroke-current stroke-[2.4] align-[-1px]" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>{/if}{LBL[s]}</span>
              {#if m.ready}<span class="bar h-1.5 flex-1"><i style="width:{p * 100}%"></i></span>{:else}<span class="font-mono text-[11.5px] text-mute">≈ {m.min} min</span>{/if}
            </span>
            {#if rec === m.id}<span class="hand absolute right-3 -bottom-4 -rotate-3 bg-paper px-2 text-[22px] text-note-ink">¡sigue por aquí!</span>{/if}
          </a>
        {/each}
      </div>
    </section>
  {/if}
{/each}
{#if !shown.length}<p class="text-[17px]">No hay módulos con esos filtros. <button class="btn sm" onclick={() => { q = ''; lv = ''; bl = ''; only = ''; }}>Quitar filtros</button></p>{/if}

