<script lang="ts">
  // Terminal de las guías de comandos, con escenarios de avería para comparar salidas.
  import Terminal from './Terminal.svelte';
  import { SimNet } from '../engine/term/net';
  import { faultSpec, type Fault } from '../engine/layers';

  let { suggest = [], scenarios = [['Red sana', 'none']], rows = 14 }: { suggest?: string[]; scenarios?: [string, Fault][]; rows?: number } = $props();
  let sc = $state(0);
  const mk = (i: number) => new SimNet(faultSpec(scenarios[i][1]));
  let net = mk(0);
  function pick(i: number) {
    if (i === sc) return;
    net = mk(i);
    sc = i;
  }
</script>

<div class="grid min-w-0 gap-2">
  {#if scenarios.length > 1}
    <div class="flex flex-wrap items-center gap-1 text-[14px] text-ink-2" role="radiogroup" aria-label="Escenario">
      <span class="mr-1">Escenario:</span>
      {#each scenarios as [label], i}
        <button
          role="radio"
          aria-checked={sc === i}
          class={['cursor-pointer rounded-full border-[1.5px] px-3 py-1 text-[14px]', sc === i ? 'border-ink bg-ink text-paper' : 'border-line-2 bg-sheet text-ink hover:border-ink-2']}
          onclick={() => pick(i)} data-scenario={i}>{label}</button>
      {/each}
    </div>
  {/if}
  {#key sc}
    <Terminal net={() => net} {suggest} {rows} label="Terminal de pc-aula" hello={scenarios.length > 1 && sc > 0 ? `Escenario «${scenarios[sc][0]}»: prueba las mismas órdenes y compara la salida.` : 'Escribe una orden o pulsa una sugerencia. Escribe help para ver todas.'} />
  {/key}
</div>

<style>
  .ct { display: grid; gap: 8px; min-width: 0; }
  .sc { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; font-size: 14px; color: var(--ink-2); }
  .sc span { margin-right: 4px; }
  .sc button { border: 1.5px solid var(--line-2); background: var(--sheet); border-radius: 999px; padding: 4px 12px; font: inherit; font-size: 14px; cursor: pointer; color: var(--ink); }
  .sc button:hover { border-color: var(--ink-2); }
  .sc button.on { background: var(--ink); border-color: var(--ink); color: var(--paper); }
</style>
