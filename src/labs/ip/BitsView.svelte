<script lang="ts">
  import { IP, iev, flipBit, setOct, setPrefix, flipByte, checkCls, checkSame } from './store.svelte';
  import { PLACE, bitsOf, info, kindOf, classOf, KIND_NAME, KIND_WHY, CATS, CAT_NAME, catOf } from '../../engine/ipv4';

  const c = $derived(IP.S.calc);
  const ipb = $derived(bitsOf(c.ip));
  const mb = $derived(Array.from({ length: 32 }, (_, i) => (i < c.prefix ? 1 : 0)));
  const rb = $derived(ipb.map((v, i) => (IP.row === 'bcast' ? (i < c.prefix ? v : 1) : v & mb[i])));
  const I = $derived(info(c.ip, c.prefix));
  const k = $derived(kindOf(c.ip));
  const octs = $derived(c.ip.split('.').map(Number));
  const done = $derived(IP.andAt === 32);
  const shown = (i: number) => done || IP.andAt > i;
  const octVal = (q: number) => rb.slice(q * 8, q * 8 + 8).reduce((a, v) => a * 2 + v, 0);
  const d = $derived(IP.S.drill);
  const target = $derived(d?.k === 'bin' ? d.targets[IP.binAt] : undefined);
  function row(r: 'red' | 'bcast') {
    IP.row = r;
    iev.add('row-' + r);
  }
  const ansCls = (it: string, cat: string) => {
    IP.S.ans[it] = cat;
    IP.clsRes = null;
  };
  const ansSame = (i: number, v: string) => {
    IP.S.ans['same' + i] = v;
    IP.sameRes = null;
  };
  const clsDone = $derived(d?.k === 'cls' ? d.items.filter((i) => IP.S.ans[i]).length : 0);
  const sameDone = $derived(d?.k === 'same' ? d.pairs.filter((_, i) => IP.S.ans['same' + i]).length : 0);

  // Las piezas que la guía resalta (bits, botones) llevan clases fijas: el estado va por class:x, aria-pressed
  // o disabled, porque si cambiara la clase entera Svelte borraría la .coach que añade la guía.
  const KIND_CLS: Partial<Record<string, string>> = {
    privada: 'bg-ok-t text-ok-ink',
    publica: 'bg-acc-t text-acc-d',
    doc: 'bg-acc-t text-acc-d',
    apipa: 'bg-warn-t text-warn-ink',
    loopback: 'bg-warn-t text-warn-ink',
  };
  const H2 = 'text-[20px] m-0';
  const HD = 'flex items-baseline justify-between gap-3 flex-wrap';
  const MSG = 'font-mono text-[13px] text-mute';
  const MUT = 'mut text-[14.5px] m-0 mt-2';
  const G = 'grid grid-cols-8 gap-0.5';
  const PV = 'font-mono text-[11px] text-mute text-center';
  // un bit: .cut marca el corte red/host y .cur la columna que se está calculando
  const BIT = 'h-8 pointer-coarse:h-10 rounded-md border-[1.5px] font-mono font-bold text-[15px] max-sm:text-[16px] grid place-items-center p-0 border-l4 [&.n]:border-l3 [&.cut]:shadow-[-4px_0_0_-1px_var(--ink)] [&.cur]:outline-3 [&.cur]:outline-coach [&.cur]:outline-offset-1';
  const BTN = 'cursor-pointer disabled:cursor-not-allowed';
  const IPBIT = `${BIT} ${BTN} bg-acc-t text-ink-2 [&.n]:bg-ok-t aria-pressed:bg-l4 aria-pressed:text-paper [&.n]:aria-pressed:bg-ok-ink [&.n]:aria-pressed:border-ok-ink`;
  const MBIT = `${BIT} ${BTN} bg-sheet-2 text-ink-2 [&.n]:bg-ok-t`;
  const RBIT = `${BIT} bg-sheet-2 text-ink border-dashed [&.on]:border-solid`;
  const DT = 'text-[13px] text-mute';
  const DD = 'm-0 font-mono font-bold text-[16px]';
  const DRILL = 'pt-4 [border-top:1.5px_dashed_var(--line-2)]';
  const ACTS = 'flex flex-wrap items-center gap-3 mt-3';
  const TR = 'grid grid-cols-[minmax(9rem,1.6fr)_repeat(5,minmax(3.4rem,1fr))] gap-1 items-center py-1 px-2 rounded-lg';
  const res = (ok: boolean) => ['text-[14.5px]', ok ? 'text-ok-ink font-bold' : 'text-bad-ink'];
  const mark = (r: boolean | undefined, i: number) => (r === true ? 'bg-ok-t' : r === false ? 'bg-bad-t' : i % 2 === 0 ? 'bg-sheet-2' : 'max-sm:bg-sheet-2');
</script>

<div class="flex-1 min-h-0 overflow-auto py-4 px-5 max-sm:p-3 grid gap-6 content-start @container">
  {#if !d || d.k !== 'bin'}
    <section aria-labelledby="b-h">
      <div class={HD}>
        <h2 id="b-h" class={H2}>La dirección, bit a bit</h2>
        <span class={['text-[14px] font-bold py-1 px-3 rounded-full', KIND_CLS[k] ?? 'bg-paper-2 text-ink-2']} data-kind={k}>{KIND_NAME[k]}</span>
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-2 items-center mt-3 mb-2">
        <span class="text-[14px] text-mute" id="pf-l">Prefijo</span>
        <div class="flex items-center gap-1 bg-paper-2 rounded-full p-1" role="group" aria-labelledby="pf-l">
          <button class="w-8 h-8 rounded-full border-0 bg-sheet text-[18px] font-bold cursor-pointer text-ink disabled:opacity-55 disabled:cursor-not-allowed" onclick={() => setPrefix(c.prefix - 1)} disabled={IP.busy || c.prefix <= 1} aria-label="Prefijo más corto" data-pfx="-">−</button>
          <output class="font-mono font-bold text-[17px] min-w-[3.2ch] text-center" data-prefix>/{c.prefix}</output>
          <button class="w-8 h-8 rounded-full border-0 bg-sheet text-[18px] font-bold cursor-pointer text-ink disabled:opacity-55 disabled:cursor-not-allowed" onclick={() => setPrefix(c.prefix + 1)} disabled={IP.busy || c.prefix >= 32} aria-label="Prefijo más largo" data-pfx="+">+</button>
        </div>
        <span class="text-[14px] text-ink-2">máscara <code class="text-[15px]" data-mask>{I.mask}</code></span>
      </div>
      <ul class="list-none m-0 mb-3 p-0 flex flex-wrap gap-x-4 gap-y-1 text-[13.5px] text-ink-2">
        <li class="flex items-center gap-2"><span class="inline-block w-3.5 h-3.5 rounded-[3px] border-[1.5px] border-l3 bg-ok-t" aria-hidden="true"></span> parte de red</li>
        <li class="flex items-center gap-2"><span class="inline-block w-3.5 h-3.5 rounded-[3px] border-[1.5px] border-l4 bg-acc-t" aria-hidden="true"></span> parte de host</li>
        <li class="flex items-center gap-2">Filas: tu IP, la máscara (pulsa un bit para mover el corte) y {IP.row === 'red' ? 'la red, que es IP AND máscara' : 'el broadcast: la red con los bits de host a 1'}.</li>
      </ul>
      <!-- los cuatro octetos en fila; si no caben, de dos en dos o uno debajo de otro, nunca 3 + 1 -->
      <div class="grid grid-cols-4 @max-[46rem]:grid-cols-2 @max-[26rem]:grid-cols-1 gap-3">
        {#each [0, 1, 2, 3] as q}
          <div class="bg-sheet border border-line rounded-[10px] p-2 grid gap-1" data-octet={q}>
            <label class="flex justify-between items-center gap-2 text-[13px] text-mute">Octeto {q + 1}
              <input class="w-[5.2em] leading-[inherit] font-mono text-[16px] font-bold py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink" type="number" min="0" max="255" value={octs[q]} disabled={IP.busy} onchange={(e) => setOct(q, +(e.currentTarget as HTMLInputElement).value)} data-oct={q} />
            </label>
            <div class={G} aria-hidden="true">{#each PLACE as v}<span class={PV}>{v}</span>{/each}</div>
            <div class={G} role="group" aria-label="Bits del octeto {q + 1} de la IP">
              {#each PLACE as v, j}
                {@const i = q * 8 + j}
                <button class={IPBIT} class:n={i < c.prefix} class:cut={i === c.prefix} class:cur={IP.andAt === i} aria-pressed={ipb[i] === 1} aria-label="Bit de valor {v}" disabled={IP.busy} onclick={() => flipBit(i)} data-bit={i}>{ipb[i]}</button>
              {/each}
            </div>
            <div class={G} role="group" aria-label="Bits del octeto {q + 1} de la máscara">
              {#each PLACE as _, j}
                {@const i = q * 8 + j}
                <button class={MBIT} class:n={i < c.prefix} class:cut={i === c.prefix} class:cur={IP.andAt === i} aria-label="Máscara hasta este bit, /{i + 1}" disabled={IP.busy} onclick={() => setPrefix(i + 1)} data-mbit={i}>{mb[i]}</button>
              {/each}
            </div>
            <div class={G} aria-label="Resultado del octeto {q + 1}">
              {#each PLACE as _, j}
                {@const i = q * 8 + j}
                <span class={RBIT} class:n={i < c.prefix} class:cut={i === c.prefix} class:cur={IP.andAt === i} class:on={shown(i)}>{shown(i) || IP.andAt === i ? rb[i] : ''}</span>
              {/each}
            </div>
            <p class="m-0 text-[13px] text-mute text-right">{IP.row === 'red' ? 'red' : 'broadcast'} <b class="font-mono text-[16px] text-ink">{done ? octVal(q) : '?'}</b></p>
          </div>
        {/each}
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-2 items-center mt-3">
        <div class="flex gap-0.5 bg-paper-2 p-1 rounded-full" role="group" aria-label="Qué muestra la tercera fila">
          {#each [['red', 'Red'], ['bcast', 'Broadcast']] as const as [r, t]}
            <button class="border-0 bg-transparent py-1 px-3 rounded-full font-display font-bold text-[15px] cursor-pointer text-ink-2 whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-paper" aria-pressed={IP.row === r} onclick={() => row(r)} data-row={r}>{t}</button>
          {/each}
        </div>
        {#if !done}<span class="mut text-[14.5px]">Pulsa <b>Calcular la red</b> en Pruébalo tú para rellenar la tercera fila.</span>{/if}
      </div>
      <dl class="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-2 m-0 mt-3 *:bg-sheet-2 *:rounded-lg *:py-2 *:px-3" data-result>
        <div><dt class={DT}>Red</dt><dd class={DD} data-net>{I.net}/{c.prefix}</dd></div>
        <div><dt class={DT}>Broadcast</dt><dd class={DD} data-bcast>{I.bcast}</dd></div>
        <div><dt class={DT}>Primer equipo</dt><dd class={DD}>{I.first}</dd></div>
        <div><dt class={DT}>Último equipo</dt><dd class={DD}>{I.last}</dd></div>
        <div><dt class={DT}>Equipos posibles</dt><dd class={DD} data-hosts>{I.usable.toLocaleString('es')}{#if c.prefix <= 30} <small class="font-normal text-[13px] text-mute">= 2<sup>{I.hostBits}</sup> − 2</small>{/if}</dd></div>
        <div><dt class={DT}>Clase (histórica)</dt><dd class={DD}>{classOf(c.ip)}</dd></div>
      </dl>
      <p class="text-[14.5px] text-ink-2 m-0 mt-3"><b>{KIND_NAME[k]}.</b> {KIND_WHY[k]}</p>
    </section>
  {/if}

  {#if d?.k === 'bin'}
    <!-- aquí es el primer hijo: sin la raya de separación -->
    <section aria-labelledby="bin-h">
      <div class={HD}><h2 id="bin-h" class={H2}>Binario a mano</h2><span class={MSG}>{IP.binDone.length} de {d.targets.length}</span></div>
      <ol class="list-none my-3 mx-0 p-0 flex flex-wrap gap-2">
        {#each d.targets as t, i}
          {@const ok = i < IP.binAt || IP.binDone.length > i}
          <li class={['font-mono font-bold text-[15px] py-1 px-3 rounded-full', ok ? 'bg-ok-t text-ok-ink line-through' : i === IP.binAt ? 'bg-ink text-paper' : 'bg-paper-2 text-ink-2']}>{t}</li>
        {/each}
      </ol>
      {#if target !== undefined}
        <p class="text-[16px] m-0 mb-2">Enciende los bits que suman <b class="font-mono text-[22px]" data-target>{target}</b>.</p>
        <div class="bg-sheet border border-line rounded-[10px] p-2 grid gap-1 max-w-[26rem]">
          <div class={G} aria-hidden="true">{#each PLACE as v}<span class={PV}>{v}</span>{/each}</div>
          <div class={G} role="group" aria-label="Bits del número">
            {#each PLACE as v, j}<button class="h-11 rounded-md border-[1.5px] font-mono font-bold text-[18px] grid place-items-center p-0 cursor-pointer border-line-2 bg-sheet-2 text-ink-2 aria-pressed:bg-ink aria-pressed:border-ink aria-pressed:text-paper" aria-pressed={(IP.byte & (128 >> j)) !== 0} aria-label="Bit de valor {v}" onclick={() => flipByte(j)} data-byte={j}>{(IP.byte & (128 >> j)) !== 0 ? 1 : 0}</button>{/each}
          </div>
          <p class={['mt-1 mx-0 mb-0 font-mono text-[15px]', IP.byte === target ? 'text-ok-ink font-bold' : 'text-ink-2']}>
            {#if IP.byte}{PLACE.filter((v) => IP.byte & v).join(' + ')} = <b>{IP.byte}</b>{:else}todos a 0 = <b>0</b>{/if}
            {#if IP.byte === target} ¡Correcto!{:else if IP.byte > target} Te pasas: apaga alguno.{/if}
          </p>
        </div>
      {:else}
        <p class="mt-1 mx-0 mb-0 font-mono text-[15px] text-ok-ink font-bold" data-bin-done>¡Hecho! Los {d.targets.length} números en binario.</p>
      {/if}
      <p class={MUT}>Truco: empieza por el bit más grande que quepa (128, 64, 32…) y ve restando.</p>
    </section>
  {/if}

  {#if d?.k === 'cls'}
    <section aria-labelledby="cls-h" class={DRILL}>
      <div class={HD}><h2 id="cls-h" class={H2}>¿Qué tipo de dirección es?</h2><span class={MSG}>{clsDone} de {d.items.length}</span></div>
      <!-- en el teléfono cada dirección es una tarjeta con botones rotulados -->
      <div class="grid gap-0.5 max-sm:gap-2 mt-3 overflow-x-auto max-sm:overflow-visible" role="table">
        <div class="{TR} text-[12.5px] text-mute text-center max-sm:hidden" role="row"><span class="text-left" role="columnheader">Dirección</span>{#each CATS as ct}<span role="columnheader">{CAT_NAME[ct]}</span>{/each}</div>
        {#each d.items as it, n}
          <div class={[TR, 'max-sm:flex max-sm:flex-wrap max-sm:p-2', mark(IP.clsRes?.[it], n)]} role="row">
            <span class="grid max-sm:flex-[1_0_100%]" role="rowheader"><code class="text-[14.5px] bg-transparent p-0">{it}</code>{#if IP.clsRes?.[it] === false}<small class="text-[12.5px] text-bad-ink">{catOf(it).why}</small>{/if}</span>
            {#each CATS as ct}
              <span class="grid place-items-center max-sm:block" role="cell"><button class="group w-9 h-8 sm:pointer-coarse:w-11 pointer-coarse:h-10 rounded-lg border-[1.5px] border-field bg-sheet cursor-pointer grid place-items-center aria-pressed:bg-ink aria-pressed:border-ink max-sm:w-auto max-sm:h-10 max-sm:py-0 max-sm:px-3 max-sm:gap-2 max-sm:flex max-sm:items-center" aria-pressed={IP.S.ans[it] === ct} aria-label="{it}: {CAT_NAME[ct]}" onclick={() => ansCls(it, ct)} data-cls={it} data-cat={ct}><i class="w-3 h-3 rounded-full max-sm:border-[1.5px] max-sm:border-field group-aria-pressed:bg-paper max-sm:group-aria-pressed:border-paper" aria-hidden="true"></i><span class="hidden max-sm:inline max-sm:text-[14px] max-sm:text-ink-2 max-sm:whitespace-nowrap max-sm:group-aria-pressed:text-paper" aria-hidden="true">{ct === 'novale' ? 'No vale' : CAT_NAME[ct]}</span></button></span>
            {/each}
          </div>
        {/each}
      </div>
      <div class={ACTS}>
        <button class="btn pri sm" onclick={checkCls} disabled={clsDone < d.items.length} data-check-cls>Comprobar</button>
        {#if IP.clsRes}
          {@const bad = Object.values(IP.clsRes).filter((x) => !x).length}
          <span class={res(!bad)} data-cls-result={bad ? 'bad' : 'ok'}>{bad ? `${bad} mal. Debajo de cada una tienes el porqué.` : '¡Todas bien!'}</span>
        {/if}
      </div>
    </section>
  {/if}

  {#if d?.k === 'same'}
    <section aria-labelledby="same-h" class={DRILL}>
      <div class={HD}><h2 id="same-h" class={H2}>¿Están en la misma red?</h2><span class={MSG}>{sameDone} de {d.pairs.length}</span></div>
      <p class={MUT}>El primero lleva su prefijo. Usa la calculadora de arriba si lo necesitas.</p>
      <ol class="list-none m-0 mt-3 p-0 grid gap-1">
        {#each d.pairs as [a, b], i}
          {@const r = IP.sameRes?.[i]}
          <li class={['flex flex-wrap justify-between items-center gap-2 p-2 rounded-lg', r === true ? 'bg-ok-t' : r === false ? 'bg-bad-t' : 'bg-sheet-2']}>
            <span><code class="text-[14.5px]">{a}</code> y <code class="text-[14.5px]">{b}</code></span>
            <span class="flex gap-1">
              <button class="btn sm aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:border-ink" aria-pressed={IP.S.ans['same' + i] === 'si'} onclick={() => ansSame(i, 'si')} data-same={i} data-v="si">Misma red</button>
              <button class="btn sm aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:border-ink" aria-pressed={IP.S.ans['same' + i] === 'no'} onclick={() => ansSame(i, 'no')} data-same={i} data-v="no">Otra red</button>
            </span>
          </li>
        {/each}
      </ol>
      <div class={ACTS}>
        <button class="btn pri sm" onclick={checkSame} disabled={sameDone < d.pairs.length} data-check-same>Comprobar</button>
        {#if IP.sameRes}
          {@const bad = Object.values(IP.sameRes).filter((x) => !x).length}
          <span class={res(!bad)} data-same-result={bad ? 'bad' : 'ok'}>{bad ? `${bad} mal. Calcula la red de los dos con el mismo prefijo.` : '¡Todas bien!'}</span>
        {/if}
      </div>
    </section>
  {/if}
</div>
