<script lang="ts">
  import { ev, G, set } from './store.svelte';
  import { drill, everyone, test } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { DIDS, DN, GN, groupsOf, SIDS, SN, type Dst } from '../../engine/cp';
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const SEL = 'appearance-auto text-[14px] text-ink max-w-52';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const UL = 'm-0 mb-2 pl-5 grid gap-1 text-[14.5px] [overflow-wrap:anywhere]';
</script>

<div class="flex-1 min-h-0 flex flex-col">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Lo que diseñas aparece ya escrito en los equipos:</p>
      <ul class={UL}><li><code>show running-config</code>: todo lo que lleva</li><li><code>show ip route</code>: a dónde sabe ir</li><li><code>show ip ospf neighbor</code>: con quién habla</li><li><code>nft list ruleset</code>: los permisos, en el cortafuegos</li></ul>
      <p class="m-0 text-mute text-[14px]">También se configura: OSPF, resumen, relay y direcciones.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde <select class={SEL} bind:value={G.from} disabled={G.busy} id="cpfrom">{#each SIDS as s (s)}<optgroup label={SN[s]}>{#each groupsOf(G.S, s) as g (g)}<option value={`${s}:${g}`}>{GN[g]}, {SN[s]}</option>{/each}</optgroup>{/each}<option value="net">Internet</option></select></label>
      <label class={LBL}>Hasta <select class={SEL} bind:value={G.to} disabled={G.busy} id="cpto">{#each DIDS as d (d)}<option value={d}>{DN[d]}</option>{/each}</select></label>
      <button class={SEND} id="cpgo" onclick={() => test(G.from, G.to as Dst)} disabled={G.busy}>Probar</button>
    </div>
    <div class={CTL}>
      <button class="btn sm whitespace-nowrap" id="cpall" onclick={everyone} disabled={G.busy}>Probar a todos</button>
      <button class="btn sm whitespace-nowrap" id="cpdrill" onclick={drill} disabled={G.busy}>Simulacro de averías</button>
      {#if G.S.cut.length}<button class="btn sm ghost whitespace-nowrap" id="cpmend" onclick={() => set((S) => { S.cut = []; }, 'mend')} disabled={G.busy}>Arreglar lo roto</button>{/if}
      {#if UI.view === 'lab'}<label class={LBL}>Animación <select class="appearance-auto" bind:value={UI.speed} onchange={() => ev('speed')}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select></label>{/if}
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">{#each [...G.hist].reverse() as p (p.id)}<li class={['py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px] [overflow-wrap:anywhere]', p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>{/each}</ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> manda a alguien a un sitio y dice en qué se queda. El <b>simulacro</b> rompe cada equipo y cada cable, de uno en uno.</p>
      {/if}
    </div>
  {/if}
</div>
