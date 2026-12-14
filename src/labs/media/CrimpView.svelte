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

<style>
  .crimp { flex: 1; min-height: 0; overflow: auto; padding: 16px 20px; display: grid; gap: 16px; align-content: start; }
  .ends { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .end { border: 1.5px solid var(--line); border-radius: 12px; padding: 12px; background: var(--sheet-2); min-width: 0; }
  .end.on { border-color: var(--acc); background: var(--acc-t); }
  .eh { display: flex; justify-content: space-between; align-items: baseline; width: 100%; background: none; border: 0; padding: 0 0 8px; cursor: pointer; font: inherit; color: var(--ink); }
  .eh b { font-family: var(--fd); font-size: 16px; }
  .eh span { font-size: 13px; color: var(--mute); }
  .rj { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px; padding: 12px 12px 8px; background: var(--rj-body); border: 2px solid var(--rj-line); border-radius: 8px 8px 16px 16px; height: 120px; }
  .pin { border: 1px dashed var(--rj-line); border-radius: 4px; background: var(--sheet); padding: 0; display: flex; cursor: pointer; min-width: 0; }
  .pin.empty { cursor: default; }
  .pin:disabled:not(.empty) { cursor: not-allowed; }
  .pin .w { flex: 1; border-radius: 3px; }
  .nums { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px; padding: 4px 12px 0; text-align: center; font-family: var(--fm); font-size: 12px; color: var(--mute); }
  .w { display: inline-block; border: 1px solid var(--w-line); }
  .w.naranja { background: var(--w-naranja); }
  .w.verde { background: var(--w-verde); }
  .w.azul { background: var(--w-azul); }
  .w.marron { background: var(--w-marron); }
  .w.str.naranja { background: repeating-linear-gradient(160deg, var(--w-blanco) 0 8px, var(--w-naranja) 8px 12px); }
  .w.str.verde { background: repeating-linear-gradient(160deg, var(--w-blanco) 0 8px, var(--w-verde) 8px 12px); }
  .w.str.azul { background: repeating-linear-gradient(160deg, var(--w-blanco) 0 8px, var(--w-azul) 8px 12px); }
  .w.str.marron { background: repeating-linear-gradient(160deg, var(--w-blanco) 0 8px, var(--w-marron) 8px 12px); }
  .tray { display: grid; gap: 8px; }
  .tl { margin: 0; font-size: 14.5px; color: var(--ink-2); }
  .wires { display: flex; flex-wrap: wrap; gap: 8px; }
  .wb { display: flex; align-items: center; gap: 8px; border: 1px solid var(--line-2); background: var(--sheet); border-radius: 999px; padding: 4px 12px 4px 4px; font: inherit; font-size: 14px; cursor: pointer; color: var(--ink); }
  .wb .w { width: 28px; height: 16px; border-radius: 999px; }
  .wb:hover:not(:disabled) { border-color: var(--acc); }
  .wb:disabled { cursor: not-allowed; color: var(--mute); background: var(--paper-2); border-style: dashed; }
  .wb:disabled .w { filter: grayscale(0.8); }
  .acts { display: flex; flex-wrap: wrap; gap: 8px; }
  .tester { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding: 12px; background: var(--hw-body); border-radius: 12px; color: var(--hw-text); }
  .tb b { font-family: var(--fd); font-size: 14px; color: var(--code-ink); }
  .leds { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px; margin-top: 8px; }
  .led { display: grid; place-items: center; height: 28px; border-radius: 50%; background: var(--hw-port); border: 1px solid var(--hw-edge); font-family: var(--fm); font-size: 12px; color: var(--hw-text-2); }
  .led.on { background: var(--led); color: var(--hw-side); box-shadow: 0 0 12px var(--led); }
  .res { grid-column: 1 / -1; background: var(--sheet); color: var(--ink); border-radius: 8px; padding: 8px 12px; min-height: 56px; }
  .res b { font-family: var(--fd); font-size: 16px; color: var(--warn-ink); }
  .res b.ok { color: var(--ok-ink); }
  .res b.bad { color: var(--bad-ink); }
  .res p { margin: 4px 0 0; font-size: 14.5px; }
  .mut { color: var(--mute); }
  @media (max-width: 700px) { .ends, .tester { grid-template-columns: minmax(0, 1fr); } }
</style>
