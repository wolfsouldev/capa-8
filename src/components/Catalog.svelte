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
    <section class="lvl lv-{l.id}" id={l.id}>
      <header>
        <div class="ln">{l.n}</div>
        <div>
          <h2>{l.name}</h2>
          <p>{l.blurb} <span class="rg">Del {l.range} del curso.</span></p>
        </div>
        <div class="lp">
          <span>{lvDone(l.id)}/{MODULES.filter((m) => m.level === l.id).length} completados</span>
          <a class="btn sm" href={`/examen/${l.id}/`}>Examen del nivel</a>
        </div>
      </header>
      <div class="path">
        {#each ms as m (m.id)}
          {@const s = st(m.id)}
          {@const p = m.ready ? pctOf(store.p, m.id, totals[m.id]) : 0}
          <a class="card s-{s} layer-{m.layer}" class:rec={rec === m.id} href={`/m/${m.id}/`} data-mod={m.id} data-state={s}>
            <span class="nn">{String(m.n).padStart(2, '0')}</span>
            <span class="lay" title={LAYER_NAMES[m.layer]}>L{m.layer}</span>
            <b>{m.title}</b>
            <span class="sm">{m.summary}</span>
            <span class="ft">
              <span class="tag">{#if s === 'bloqueado'}<svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>{/if}{LBL[s]}</span>
              {#if m.ready}<span class="bar"><i style="width:{p * 100}%"></i></span>{:else}<span class="min">≈ {m.min} min</span>{/if}
            </span>
            {#if rec === m.id}<span class="hand nx">¡sigue por aquí!</span>{/if}
          </a>
        {/each}
      </div>
    </section>
  {/if}
{/each}
{#if !shown.length}<p class="none">No hay módulos con esos filtros. <button class="btn sm" onclick={() => { q = ''; lv = ''; bl = ''; only = ''; }}>Quitar filtros</button></p>{/if}

<style>
  .filters { position: sticky; top: 72px; z-index: 5; padding: 12px 16px; display: grid; gap: 8px; margin-bottom: 24px; }
  input { font: inherit; font-size: 17px; padding: 8px 16px; border-radius: 999px; border: 1.5px solid var(--ink); background: var(--surface-bright); }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  select { font: inherit; font-size: 15px; padding: 8px 8px; border-radius: 8px; border: 1.5px solid var(--field); background: var(--sheet); }
  .seg { display: flex; background: var(--paper-2); border-radius: 999px; padding: 4px; }
  .seg button { border: 0; background: none; font-family: var(--fd); font-weight: 700; font-size: 14px; padding: 8px 12px; border-radius: 999px; cursor: pointer; color: var(--ink-2); }
  .seg button.on { background: var(--ink); color: var(--paper); }
  .lvl { margin: 0 0 44px; scroll-margin-top: 170px; }
  .lvl header { display: grid; grid-template-columns: auto 1fr auto; gap: 16px; align-items: center; margin-bottom: 16px; }
  .ln { width: 58px; height: 58px; border-radius: 50%; background: var(--lv); color: var(--on-color); display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 28px; box-shadow: 0 3px 0 var(--ink); border: 2px solid var(--ink); }
  h2 { font-size: 30px; margin: 0; }
  .rg { font-family: var(--fm); font-size: 14px; font-weight: 500; color: var(--lv-ink); margin-left: 8px; }
  header p { margin: 2px 0 0; color: var(--ink-2); max-width: 42em; }
  .lp { display: grid; gap: 8px; justify-items: end; font-family: var(--fm); font-size: 12.5px; color: var(--mute); }
  .path { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 16px; }
  .card { position: relative; display: flex; flex-direction: column; gap: 8px; min-height: 178px; padding: 16px 16px 16px; border-radius: 12px; background: var(--sheet); border: 1.5px solid var(--line); text-decoration: none; color: var(--ink); transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s; border-top: 5px solid var(--lc); }
  .card:hover { transform: translateY(-3px) rotate(-0.3deg); border-color: var(--ink); border-top-color: var(--lc); box-shadow: var(--shadow-lg); }
  .nn { font-family: var(--fd); font-weight: 800; font-size: 30px; line-height: 1; color: var(--lv); }
  .lay { position: absolute; top: 14px; right: 14px; font-family: var(--fm); font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 6px; background: var(--lc); color: var(--on-color); }
  .card b { font-family: var(--fd); font-size: 19px; line-height: 1.15; }
  .card .sm { font-size: 14.5px; color: var(--ink-2); line-height: 1.35; flex: 1; }
  .ft { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
  .tag { font-family: var(--fb); font-size: 11px; padding: 2px 8px; border-radius: 999px; background: var(--paper-2); white-space: nowrap; }
  .tag .lk { width: 11px; height: 11px; fill: none; stroke: currentColor; stroke-width: 2.4; margin-right: 4px; vertical-align: -1px; }
  .ft .bar { flex: 1; height: 6px; }
  .min { font-family: var(--fm); font-size: 11.5px; color: var(--mute); }
  .s-pronto { background: transparent; border-style: dashed; border-top-style: solid; opacity: 0.78; }
  .s-pronto b { color: var(--ink-2); }
  .s-en-curso .tag { background: var(--acc-t); color: var(--acc-d); }
  .s-completado .tag, .s-convalidado .tag { background: var(--ok-t); color: var(--ok-ink); }
  .s-bloqueado .tag { background: var(--bad-t); color: var(--bad-ink); }
  .s-disponible .tag { background: var(--ink); color: var(--paper); }
  .rec { box-shadow: 0 0 0 3px var(--l2), var(--shadow); }
  .nx { position: absolute; right: 12px; bottom: -16px; background: var(--paper); padding: 0 8px; font-size: 22px; transform: rotate(-3deg); color: var(--note-ink); }
  .none { font-size: 17px; }
  @media (max-width: 760px) {
    .filters { top: 0; position: static; }
    .lvl header { grid-template-columns: auto 1fr; }
    .lp { grid-column: 1 / -1; justify-items: start; }
  }
</style>
