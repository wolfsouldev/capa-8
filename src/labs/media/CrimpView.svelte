<script lang="ts">
  import { MS, mev, endOf, place, unplace } from './store.svelte';
  import { runTester } from './run.svelte';
  import { WIRES, type Wire } from '../../engine/media';

  const ORDER: Wire[] = ['bn', 'n', 'bv', 'v', 'ba', 'a', 'bm', 'm'];
  const COL: Record<number, string> = { 1: 'azul', 2: 'naranja', 3: 'verde', 4: 'marron' };
  const cls = (w: Wire) => `w ${COL[WIRES[w].pair]}${WIRES[w].solid ? '' : ' str'}`;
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

<div class="crimp">
  <div class="ends">
    {#each [0, 1] as k}
      {@const e = endOf(k as 0 | 1)}
      <section class="end" class:on={MS.end === k}>
        <button class="eh" onclick={() => setEnd(k as 0 | 1)} data-end={k} aria-pressed={MS.end === k}>
          <b>Extremo {k + 1}</b><span>{e.filter(Boolean).length} de 8 hilos</span>
        </button>
        <div class="rj" aria-label={`Conector del extremo ${k + 1}`}>
          {#each e as w, i}
            <button class="pin" class:empty={!w} disabled={!w || MS.busy} onclick={() => unplace(k as 0 | 1, i)} title={w ? `Pin ${i + 1}: ${WIRES[w].name}. Pulsa para sacarlo.` : `Pin ${i + 1} vacío`} data-pin={`${k}-${i + 1}`}>
              {#if w}<span class={cls(w)}></span>{/if}
            </button>
          {/each}
        </div>
        <div class="nums" aria-hidden="true">{#each [1, 2, 3, 4, 5, 6, 7, 8] as n}<span>{n}</span>{/each}</div>
      </section>
    {/each}
  </div>

  <div class="tray">
    <p class="tl">Hilos para el <b>extremo {MS.end + 1}</b>. Cada uno entra en el siguiente pin libre, de izquierda a derecha.</p>
    <div class="wires">
      {#each ORDER as w}
        <button class="wb" disabled={cur.includes(w) || !cur.includes(null) || MS.busy} onclick={() => place(w)} data-wire={w}>
          <span class={cls(w)}></span>{WIRES[w].name}
        </button>
      {/each}
    </div>
    <div class="acts">
      <button class="btn sm" onclick={clear} disabled={MS.busy}>Vaciar este extremo</button>
      {#if MS.end === 1}<button class="btn sm" onclick={copy} disabled={MS.busy} data-copy>Igual que el extremo 1</button>{/if}
      <button class="btn pri sm" id="mtest" onclick={runTester} disabled={MS.busy}>Probar con el tester</button>
    </div>
  </div>

  <div class="tester" aria-label="Tester de cables">
    {#each ['Tester', 'Remoto'] as name, side}
      <div class="tb">
        <b>{name}</b>
        <div class="leds">
          {#each [0, 1, 2, 3, 4, 5, 6, 7] as i}
            {@const on = MS.led && (side === 0 ? MS.led[0] === i : MS.led[1] === i)}
            <span class="led" class:on>{i + 1}</span>
          {/each}
        </div>
      </div>
    {/each}
    <div class="res" aria-live="polite" data-test-result={MS.tested?.kind ?? ''}>
      {#if MS.tested}
        <b class:ok={MS.tested.speed >= 1000 && MS.tested.kind !== 'par-partido'} class:bad={MS.tested.speed === 0}>{KIND[MS.tested.kind]}</b>
        <p>{MS.tested.msg}</p>
      {:else}
        <p class="mut">El tester manda una señal por cada pin, del 1 al 8. Si el cable está bien, en el remoto se enciende el mismo número.</p>
      {/if}
    </div>
  </div>
</div>
