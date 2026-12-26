<script lang="ts">
  import { diagnose, doLay, G, truth } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { CAUSE, CIDS, LAYS, NN, type Cause, type Who } from '../../engine/dg';
  const who = $derived(G.S.from);
  const done = $derived(G.S.dx.length > 0 && truth(G.S).every((c) => G.S.dx.includes(c)));
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start text-[15px]">
  <div class="flex flex-wrap gap-2 items-center">
    <span class="text-[14px] text-mute">Probar desde</span>
    {#each ['ana', 'luis'] as Who[] as w (w)}<button class={['cursor-pointer border-[1.5px] rounded-lg py-1 px-3 text-[14px] font-semibold', who === w ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink']} aria-pressed={who === w} onclick={() => { G.S.from = w; G.lay = {}; }} data-lay-who={w}>{NN[w]}</button>{/each}
    <span class="text-[14px] text-mute ml-auto" data-tests={G.tests}>{G.tests === 1 ? '1 prueba' : `${G.tests} pruebas`}</span>
  </div>
  <ol class="list-none m-0 p-0 grid gap-1.5" data-lays>
    {#each LAYS as l (l.id)}
      {@const r = G.lay[l.id]}
      <li class={['grid grid-cols-[34px_1fr_auto] gap-3 items-center rounded-xl border-[1.5px] py-2 px-3', !r ? 'bg-sheet border-line-2' : r.ok ? 'bg-ok-t border-ok' : 'bg-bad-t border-bad']} data-lay={l.id} data-lay-ok={r ? (r.ok ? 1 : 0) : ''}>
        <span class={['w-8 h-8 rounded-full grid place-items-center font-display font-extrabold text-[15px]', !r ? 'bg-paper-3 text-ink' : r.ok ? 'bg-ok-ink text-paper' : 'bg-bad-ink text-paper']} title={`Capa ${l.n}`}>{l.n}</span>
        <span class="min-w-0 grid gap-0.5"><span><b>{l.t}</b> <span class="text-ink-2 text-[14px]">{l.q}</span></span>
          {#if r}<span class={['text-[14px] [overflow-wrap:anywhere]', r.ok ? 'text-ok-ink' : 'text-bad-ink font-semibold']} aria-live="polite">{r.t}</span>{:else}<code class="text-[12.5px] text-mute [overflow-wrap:anywhere] justify-self-start">{l.cmd}</code>{/if}</span>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => doLay(l.id, who)} data-lay-go={l.id}>Probar</button>
      </li>
    {/each}
  </ol>
  <section class="rounded-xl border-2 border-ink bg-sheet p-3 grid gap-2.5" data-dx>
    <h3 class="m-0 font-display text-[16px]">¿Qué es?</h3>
    <div class="flex flex-wrap gap-2 items-end">
      <label class="grid gap-0.5 text-[13px] text-mute min-w-0 flex-1 basis-64">Tu diagnóstico
        <select class="appearance-auto text-[15px] text-ink w-full min-w-0" bind:value={G.guess} data-dx-sel><option value="">elige una causa</option>{#each CIDS as c (c)}<option value={c}>{CAUSE[c].t}</option>{/each}</select></label>
      <button class="btn sm whitespace-nowrap" disabled={!G.guess} onclick={() => diagnose(G.guess as Cause)} data-dx-go>Es esto</button>
    </div>
    {#each G.S.dx as d (d)}<p class="m-0 rounded-lg border-l-4 border-l-ok bg-ok-t text-ok-ink py-1.5 px-3 text-[14.5px]" data-dx-ok={d}><b>{CAUSE[d].t}</b> ({CAUSE[d].s}). Se nota en que {CAUSE[d].see}.</p>{/each}
    {#if done}<div><button class="btn sm ghost whitespace-nowrap" onclick={() => { UI.view = 'lab'; UI.side = 'ficha'; }} data-dx-fix>Ir a arreglarlo</button></div>
    {:else if G.miss}<p class="m-0 text-[14px] text-mute">Intentos que no cuadraban: {G.miss}.</p>{/if}
  </section>
</div>
