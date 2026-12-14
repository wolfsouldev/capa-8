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
