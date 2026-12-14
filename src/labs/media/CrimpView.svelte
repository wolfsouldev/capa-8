<script lang="ts">
  import { MS, mev, endOf, place, unplace } from './store.svelte';
  import { runTester } from './run.svelte';
  import { WIRES, type Wire } from '../../engine/media';

  const ORDER: Wire[] = ['bn', 'n', 'bv', 'v', 'ba', 'a', 'bm', 'm'];
  const COL: Record<number, string> = { 1: 'azul', 2: 'naranja', 3: 'verde', 4: 'marron' };
  // color del hilo por variable --wc: liso o rayado con blanco
  const wc = (w: Wire) => `var(--w-${COL[WIRES[w].pair]})`;
  const wbg = (w: Wire) => (WIRES[w].solid ? 'bg-(--wc)' : 'bg-[repeating-linear-gradient(160deg,var(--w-blanco)_0_8px,var(--wc)_8px_12px)]');
  const cur = $derived(endOf(MS.end));
  const KIND: Record<string, string> = { directo: 'Cable directo', cruzado: 'Cable cruzado', 'par-partido': 'Pares partidos', 'mal-cableado': 'Mal cableado', abierto: 'Hilos sin continuidad', vacio: 'Cable vacío' };

  function setEnd(k: 0 | 1) {
    MS.end = k;
    mev.add('end-' + k);
  }
  function clear() {
    const e = endOf(MS.end);
    for (let i = 0; i < 8; i++) e[i] = null;
    MS.tested = null;
  }
  function copy() {
    for (let i = 0; i < 8; i++) MS.S.b[i] = MS.S.a[i];
    MS.tested = null;
    mev.add('copied');
  }
</script>

<div class="grid min-h-0 flex-1 content-start gap-4 overflow-auto px-5 py-4">
  <div class="grid grid-cols-2 gap-4 max-[700px]:grid-cols-1">
    {#each [0, 1] as k}
      {@const e = endOf(k as 0 | 1)}
      <section class={['min-w-0 rounded-xl border-[1.5px] p-3', MS.end === k ? 'border-acc bg-acc-t' : 'border-line bg-sheet-2']}>
        <button class="flex w-full cursor-pointer items-baseline justify-between border-0 bg-transparent p-0 pb-2 text-ink" onclick={() => setEnd(k as 0 | 1)} data-end={k} aria-pressed={MS.end === k}>
          <b class="font-display text-[16px]">Extremo {k + 1}</b><span class="text-[13px] text-mute">{e.filter(Boolean).length} de 8 hilos</span>
        </button>
        <div class="grid h-30 grid-cols-8 gap-1 rounded-t-lg rounded-b-2xl border-2 border-rj-line bg-rj-body px-3 pt-3 pb-2" aria-label={`Conector del extremo ${k + 1}`}>
          {#each e as w, i}
            <button class={['flex min-w-0 rounded-sm border border-dashed border-rj-line bg-sheet p-0', w ? 'cursor-pointer disabled:cursor-not-allowed' : 'cursor-default']} disabled={!w || MS.busy} onclick={() => unplace(k as 0 | 1, i)} title={w ? `Pin ${i + 1}: ${WIRES[w].name}. Pulsa para sacarlo.` : `Pin ${i + 1} vacío`} data-pin={`${k}-${i + 1}`}>
              {#if w}<span class="inline-block flex-1 rounded-[3px] border border-w-line {wbg(w)}" style:--wc={wc(w)}></span>{/if}
            </button>
          {/each}
        </div>
        <div class="grid grid-cols-8 gap-1 px-3 pt-1 text-center font-mono text-[12px] text-mute" aria-hidden="true">{#each [1, 2, 3, 4, 5, 6, 7, 8] as n}<span>{n}</span>{/each}</div>
      </section>
    {/each}
  </div>

  <div class="grid gap-2">
    <p class="m-0 text-[14.5px] text-ink-2">Hilos para el <b>extremo {MS.end + 1}</b>. Cada uno entra en el siguiente pin libre, de izquierda a derecha.</p>
    <div class="flex flex-wrap gap-2">
      {#each ORDER as w}
        <button class="group flex cursor-pointer items-center gap-2 rounded-full border border-line-2 bg-sheet py-1 pr-3 pl-1 text-[14px] text-ink enabled:hover:border-acc disabled:cursor-not-allowed disabled:border-dashed disabled:bg-paper-2 disabled:text-mute" disabled={cur.includes(w) || !cur.includes(null) || MS.busy} onclick={() => place(w)} data-wire={w}>
          <span class="inline-block h-4 w-7 rounded-full border border-w-line group-disabled:grayscale-80 {wbg(w)}" style:--wc={wc(w)}></span>{WIRES[w].name}
        </button>
      {/each}
    </div>
    <div class="flex flex-wrap gap-2">
      <button class="btn sm" onclick={clear} disabled={MS.busy}>Vaciar este extremo</button>
      {#if MS.end === 1}<button class="btn sm" onclick={copy} disabled={MS.busy} data-copy>Igual que el extremo 1</button>{/if}
      <button class="btn pri sm" id="mtest" onclick={runTester} disabled={MS.busy}>Probar con el tester</button>
    </div>
  </div>

  <div class="grid grid-cols-2 gap-3 rounded-xl bg-hw-body p-3 text-hw-text max-[700px]:grid-cols-1" aria-label="Tester de cables">
    {#each ['Tester', 'Remoto'] as name, side}
      <div>
        <b class="font-display text-[14px] text-code-ink">{name}</b>
        <div class="mt-2 grid grid-cols-8 gap-1">
          {#each [0, 1, 2, 3, 4, 5, 6, 7] as i}
            {@const on = MS.led && (side === 0 ? MS.led[0] === i : MS.led[1] === i)}
            <span class={['grid h-7 place-items-center rounded-[50%] border border-hw-edge font-mono text-[12px]', on ? 'bg-led text-hw-side shadow-[0_0_12px_var(--led)]' : 'bg-hw-port text-hw-text-2']}>{i + 1}</span>
          {/each}
        </div>
      </div>
    {/each}
    <div class="col-span-full min-h-14 rounded-lg bg-sheet px-3 py-2 text-ink" aria-live="polite" data-test-result={MS.tested?.kind ?? ''}>
      {#if MS.tested}
        <b class={['font-display text-[16px]', MS.tested.speed === 0 ? 'text-bad-ink' : MS.tested.speed >= 1000 && MS.tested.kind !== 'par-partido' ? 'text-ok-ink' : 'text-warn-ink']}>{KIND[MS.tested.kind]}</b>
        <p class="mt-1 mb-0 text-[14.5px]">{MS.tested.msg}</p>
      {:else}
        <p class="mut mt-1 mb-0 text-[14.5px]">El tester manda una señal por cada pin, del 1 al 8. Si el cable está bien, en el remoto se enciende el mismo número.</p>
      {/if}
    </div>
  </div>
</div>
