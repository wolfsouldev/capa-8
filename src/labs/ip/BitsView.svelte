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
</script>

<div class="bits">
  {#if !d || d.k !== 'bin'}
    <section aria-labelledby="b-h">
      <div class="hd">
        <h2 id="b-h">La dirección, bit a bit</h2>
        <span class="kind k-{k}" data-kind={k}>{KIND_NAME[k]}</span>
      </div>
      <div class="pf">
        <span class="pl" id="pf-l">Prefijo</span>
        <div class="stp" role="group" aria-labelledby="pf-l">
          <button onclick={() => setPrefix(c.prefix - 1)} disabled={IP.busy || c.prefix <= 1} aria-label="Prefijo más corto" data-pfx="-">−</button>
          <output data-prefix>/{c.prefix}</output>
          <button onclick={() => setPrefix(c.prefix + 1)} disabled={IP.busy || c.prefix >= 32} aria-label="Prefijo más largo" data-pfx="+">+</button>
        </div>
        <span class="mk">máscara <code data-mask>{I.mask}</code></span>
      </div>
      <ul class="leg">
        <li><span class="sw n" aria-hidden="true"></span> parte de red</li>
        <li><span class="sw h" aria-hidden="true"></span> parte de host</li>
        <li>Filas: tu IP, la máscara (pulsa un bit para mover el corte) y {IP.row === 'red' ? 'la red, que es IP AND máscara' : 'el broadcast: la red con los bits de host a 1'}.</li>
      </ul>
      <div class="octs">
        {#each [0, 1, 2, 3] as q}
          <div class="oct" data-octet={q}>
            <label class="ov">Octeto {q + 1}
              <input type="number" min="0" max="255" value={octs[q]} disabled={IP.busy} onchange={(e) => setOct(q, +(e.currentTarget as HTMLInputElement).value)} data-oct={q} />
            </label>
            <div class="g pv" aria-hidden="true">{#each PLACE as v}<span>{v}</span>{/each}</div>
            <div class="g" role="group" aria-label="Bits del octeto {q + 1} de la IP">
              {#each PLACE as v, j}
                {@const i = q * 8 + j}
                <button class="b" class:n={i < c.prefix} class:one={ipb[i] === 1} class:cut={i === c.prefix} class:cur={IP.andAt === i} aria-pressed={ipb[i] === 1} aria-label="Bit de valor {v}" disabled={IP.busy} onclick={() => flipBit(i)} data-bit={i}>{ipb[i]}</button>
              {/each}
            </div>
            <div class="g" role="group" aria-label="Bits del octeto {q + 1} de la máscara">
              {#each PLACE as _, j}
                {@const i = q * 8 + j}
                <button class="b m" class:n={i < c.prefix} class:cut={i === c.prefix} class:cur={IP.andAt === i} aria-label="Máscara hasta este bit, /{i + 1}" disabled={IP.busy} onclick={() => setPrefix(i + 1)} data-mbit={i}>{mb[i]}</button>
              {/each}
            </div>
            <div class="g" aria-label="Resultado del octeto {q + 1}">
              {#each PLACE as _, j}
                {@const i = q * 8 + j}
                <span class="b r" class:n={i < c.prefix} class:cut={i === c.prefix} class:cur={IP.andAt === i} class:on={shown(i)}>{shown(i) || IP.andAt === i ? rb[i] : ''}</span>
              {/each}
            </div>
            <p class="res-o">{IP.row === 'red' ? 'red' : 'broadcast'} <b>{done ? octVal(q) : '?'}</b></p>
          </div>
        {/each}
      </div>
      <div class="rs">
        <div class="seg" role="group" aria-label="Qué muestra la tercera fila">
          <button class:on={IP.row === 'red'} aria-pressed={IP.row === 'red'} onclick={() => row('red')} data-row="red">Red</button>
          <button class:on={IP.row === 'bcast'} aria-pressed={IP.row === 'bcast'} onclick={() => row('bcast')} data-row="bcast">Broadcast</button>
        </div>
        {#if !done}<span class="mut">Pulsa <b>Calcular la red</b> en Pruébalo tú para rellenar la tercera fila.</span>{/if}
      </div>
      <dl class="out" data-result>
        <div><dt>Red</dt><dd data-net>{I.net}/{c.prefix}</dd></div>
        <div><dt>Broadcast</dt><dd data-bcast>{I.bcast}</dd></div>
        <div><dt>Primer equipo</dt><dd>{I.first}</dd></div>
        <div><dt>Último equipo</dt><dd>{I.last}</dd></div>
        <div><dt>Equipos posibles</dt><dd data-hosts>{I.usable.toLocaleString('es')}{#if c.prefix <= 30} <small>= 2<sup>{I.hostBits}</sup> − 2</small>{/if}</dd></div>
        <div><dt>Clase (histórica)</dt><dd>{classOf(c.ip)}</dd></div>
      </dl>
      <p class="why"><b>{KIND_NAME[k]}.</b> {KIND_WHY[k]}</p>
    </section>
  {/if}

  {#if d?.k === 'bin'}
    <section aria-labelledby="bin-h" class="drill">
      <div class="hd"><h2 id="bin-h">Binario a mano</h2><span class="msg">{IP.binDone.length} de {d.targets.length}</span></div>
      <ol class="tg">
        {#each d.targets as t, i}<li class:ok={i < IP.binAt || IP.binDone.length > i} class:now={i === IP.binAt}>{t}</li>{/each}
      </ol>
      {#if target !== undefined}
        <p class="goal">Enciende los bits que suman <b data-target>{target}</b>.</p>
        <div class="oct one">
          <div class="g pv" aria-hidden="true">{#each PLACE as v}<span>{v}</span>{/each}</div>
          <div class="g" role="group" aria-label="Bits del número">
            {#each PLACE as v, j}<button class="b big" class:one={(IP.byte & (128 >> j)) !== 0} aria-pressed={(IP.byte & (128 >> j)) !== 0} aria-label="Bit de valor {v}" onclick={() => flipByte(j)} data-byte={j}>{(IP.byte & (128 >> j)) !== 0 ? 1 : 0}</button>{/each}
          </div>
          <p class="sum" class:ok={IP.byte === target}>
            {#if IP.byte}{PLACE.filter((v) => IP.byte & v).join(' + ')} = <b>{IP.byte}</b>{:else}todos a 0 = <b>0</b>{/if}
            {#if IP.byte === target} ¡Correcto!{:else if IP.byte > target} Te pasas: apaga alguno.{/if}
          </p>
        </div>
      {:else}
        <p class="sum ok" data-bin-done>¡Hecho! Los {d.targets.length} números en binario.</p>
      {/if}
      <p class="mut">Truco: empieza por el bit más grande que quepa (128, 64, 32…) y ve restando.</p>
    </section>
  {/if}

  {#if d?.k === 'cls'}
    <section aria-labelledby="cls-h" class="drill">
      <div class="hd"><h2 id="cls-h">¿Qué tipo de dirección es?</h2><span class="msg">{clsDone} de {d.items.length}</span></div>
      <div class="tbl" role="table">
        <div class="tr th" role="row"><span role="columnheader">Dirección</span>{#each CATS as ct}<span role="columnheader">{CAT_NAME[ct]}</span>{/each}</div>
        {#each d.items as it}
          <div class="tr" role="row" class:right={IP.clsRes?.[it] === true} class:wrong={IP.clsRes?.[it] === false}>
            <span class="it" role="rowheader"><code>{it}</code>{#if IP.clsRes?.[it] === false}<small>{catOf(it).why}</small>{/if}</span>
            {#each CATS as ct}
              <span role="cell"><button class="lb" class:on={IP.S.ans[it] === ct} aria-pressed={IP.S.ans[it] === ct} aria-label="{it}: {CAT_NAME[ct]}" onclick={() => ansCls(it, ct)} data-cls={it} data-cat={ct}><i aria-hidden="true"></i><span class="ct" aria-hidden="true">{ct === 'novale' ? 'No vale' : CAT_NAME[ct]}</span></button></span>
            {/each}
          </div>
        {/each}
      </div>
      <div class="acts">
        <button class="btn pri sm" onclick={checkCls} disabled={clsDone < d.items.length} data-check-cls>Comprobar</button>
        {#if IP.clsRes}
          {@const bad = Object.values(IP.clsRes).filter((x) => !x).length}
          <span class="res" class:ok={!bad} data-cls-result={bad ? 'bad' : 'ok'}>{bad ? `${bad} mal. Debajo de cada una tienes el porqué.` : '¡Todas bien!'}</span>
        {/if}
      </div>
    </section>
  {/if}

  {#if d?.k === 'same'}
    <section aria-labelledby="same-h" class="drill">
      <div class="hd"><h2 id="same-h">¿Están en la misma red?</h2><span class="msg">{sameDone} de {d.pairs.length}</span></div>
      <p class="mut">El primero lleva su prefijo. Usa la calculadora de arriba si lo necesitas.</p>
      <ol class="pairs">
        {#each d.pairs as [a, b], i}
          <li class:right={IP.sameRes?.[i] === true} class:wrong={IP.sameRes?.[i] === false}>
            <span class="pp"><code>{a}</code> y <code>{b}</code></span>
            <span class="yn">
              <button class="btn sm" class:on={IP.S.ans['same' + i] === 'si'} aria-pressed={IP.S.ans['same' + i] === 'si'} onclick={() => ansSame(i, 'si')} data-same={i} data-v="si">Misma red</button>
              <button class="btn sm" class:on={IP.S.ans['same' + i] === 'no'} aria-pressed={IP.S.ans['same' + i] === 'no'} onclick={() => ansSame(i, 'no')} data-same={i} data-v="no">Otra red</button>
            </span>
          </li>
        {/each}
      </ol>
      <div class="acts">
        <button class="btn pri sm" onclick={checkSame} disabled={sameDone < d.pairs.length} data-check-same>Comprobar</button>
        {#if IP.sameRes}
          {@const bad = Object.values(IP.sameRes).filter((x) => !x).length}
          <span class="res" class:ok={!bad} data-same-result={bad ? 'bad' : 'ok'}>{bad ? `${bad} mal. Calcula la red de los dos con el mismo prefijo.` : '¡Todas bien!'}</span>
        {/if}
      </div>
    </section>
  {/if}
</div>

<style>
  .bits { flex: 1; min-height: 0; overflow: auto; padding: 16px 20px; display: grid; gap: 24px; align-content: start; container-type: inline-size; }
  .hd { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  h2 { font-size: 20px; margin: 0; }
  .msg { font-family: var(--fm); font-size: 13px; color: var(--mute); }
  .mut { color: var(--mute); font-size: 14.5px; margin: 8px 0 0; }
  .kind { font-size: 14px; font-weight: 700; padding: 4px 12px; border-radius: 999px; background: var(--paper-2); color: var(--ink-2); }
  .kind.k-privada { background: var(--ok-t); color: var(--ok-ink); }
  .kind.k-publica, .kind.k-doc { background: var(--acc-t); color: var(--acc-d); }
  .kind.k-apipa, .kind.k-loopback { background: var(--warn-t); color: var(--warn-ink); }
  .pf { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin: 12px 0 8px; }
  .pl { font-size: 14px; color: var(--mute); }
  .stp { display: flex; align-items: center; gap: 4px; background: var(--paper-2); border-radius: 999px; padding: 4px; }
  .stp button { width: 32px; height: 32px; border-radius: 50%; border: 0; background: var(--sheet); font-size: 18px; font-weight: 700; cursor: pointer; color: var(--ink); }
  .stp button:disabled { opacity: 0.55; cursor: not-allowed; }
  .stp output { font-family: var(--fm); font-weight: 700; font-size: 17px; min-width: 3.2ch; text-align: center; }
  .mk { font-size: 14px; color: var(--ink-2); }
  .mk code { font-size: 15px; }
  .leg { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 13.5px; color: var(--ink-2); }
  .leg li { display: flex; align-items: center; gap: 8px; }
  .sw { display: inline-block; width: 14px; height: 14px; border-radius: 3px; border: 1.5px solid var(--l3); background: var(--ok-t); }
  .sw.h { border-color: var(--l4); background: var(--acc-t); }
  /* los cuatro octetos en fila; si no caben, de dos en dos o uno debajo de otro, nunca 3 + 1 */
  .octs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
  @container (max-width: 46rem) { .octs { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @container (max-width: 26rem) { .octs { grid-template-columns: minmax(0, 1fr); } }
  .oct { background: var(--sheet); border: 1px solid var(--line); border-radius: 10px; padding: 8px; display: grid; gap: 4px; }
  .oct.one { max-width: 26rem; }
  .ov { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; color: var(--mute); }
  .ov input { width: 5.2em; font: inherit; font-family: var(--fm); font-size: 16px; font-weight: 700; padding: 4px 8px; border-radius: 8px; border: 1.5px solid var(--field); background: var(--sheet); color: var(--ink); }
  .g { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 2px; }
  .pv span { font-family: var(--fm); font-size: 11px; color: var(--mute); text-align: center; }
  .b { height: 32px; border-radius: 6px; border: 1.5px solid var(--l4); background: var(--acc-t); font-family: var(--fm); font-weight: 700; font-size: 15px; color: var(--ink-2); display: grid; place-items: center; padding: 0; }
  .b.n { border-color: var(--l3); background: var(--ok-t); }
  button.b { cursor: pointer; }
  button.b:disabled { cursor: not-allowed; }
  .b.one { color: var(--paper); background: var(--l4); }
  .b.n.one { background: var(--ok-ink); border-color: var(--ok-ink); }
  .b.m { background: var(--sheet-2); }
  .b.m.n { background: var(--ok-t); }
  .b.r { background: var(--sheet-2); border-style: dashed; color: var(--ink); }
  .b.r.on { border-style: solid; }
  .b.cut { box-shadow: -4px 0 0 -1px var(--ink); }
  .b.cur { outline: 3px solid var(--coach); outline-offset: 1px; }
  .b.big { height: 44px; font-size: 18px; border-color: var(--line-2); background: var(--sheet-2); }
  .b.big.one { background: var(--ink); border-color: var(--ink); color: var(--paper); }
  .res-o { margin: 0; font-size: 13px; color: var(--mute); text-align: right; }
  .res-o b { font-family: var(--fm); font-size: 16px; color: var(--ink); }
  .rs { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin-top: 12px; }
  .seg { display: flex; gap: 2px; background: var(--paper-2); padding: 4px; border-radius: 999px; }
  .seg button { border: 0; background: none; padding: 4px 12px; border-radius: 999px; font-family: var(--fd); font-weight: 700; font-size: 15px; cursor: pointer; color: var(--ink-2); white-space: nowrap; }
  .seg button.on { background: var(--ink); color: var(--paper); }
  .rs .mut { margin: 0; }
  .out { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 8px; margin: 12px 0 0; }
  .out div { background: var(--sheet-2); border-radius: 8px; padding: 8px 12px; }
  .out dt { font-size: 13px; color: var(--mute); }
  .out dd { margin: 0; font-family: var(--fm); font-weight: 700; font-size: 16px; }
  .out small { font-weight: 400; font-size: 13px; color: var(--mute); }
  .why { font-size: 14.5px; color: var(--ink-2); margin: 12px 0 0; }
  .drill { border-top: 1.5px dashed var(--line-2); padding-top: 16px; }
  .bits > .drill:first-child { border-top: 0; padding-top: 0; }
  .tg { list-style: none; margin: 12px 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .tg li { font-family: var(--fm); font-weight: 700; font-size: 15px; padding: 4px 12px; border-radius: 999px; background: var(--paper-2); color: var(--ink-2); }
  .tg li.now { background: var(--ink); color: var(--paper); }
  .tg li.ok { background: var(--ok-t); color: var(--ok-ink); text-decoration: line-through; }
  .goal { font-size: 16px; margin: 0 0 8px; }
  .goal b { font-family: var(--fm); font-size: 22px; }
  .sum { margin: 4px 0 0; font-family: var(--fm); font-size: 15px; color: var(--ink-2); }
  .sum.ok { color: var(--ok-ink); font-weight: 700; }
  .tbl { display: grid; gap: 2px; margin-top: 12px; overflow-x: auto; }
  .tr { display: grid; grid-template-columns: minmax(9rem, 1.6fr) repeat(5, minmax(3.4rem, 1fr)); gap: 4px; align-items: center; padding: 4px 8px; border-radius: 8px; }
  .tr:nth-child(even) { background: var(--sheet-2); }
  .tr.right { background: var(--ok-t); }
  .tr.wrong { background: var(--bad-t); }
  .th { font-size: 12.5px; color: var(--mute); text-align: center; }
  .th span:first-child { text-align: left; }
  .it { display: grid; }
  .it code { font-size: 14.5px; background: none; padding: 0; }
  .it small { font-size: 12.5px; color: var(--bad-ink); }
  [role='cell'] { display: grid; place-items: center; }
  .lb { width: 36px; height: 32px; border-radius: 8px; border: 1.5px solid var(--field); background: var(--sheet); cursor: pointer; display: grid; place-items: center; }
  .lb i { width: 12px; height: 12px; border-radius: 50%; }
  .lb.on { background: var(--ink); border-color: var(--ink); }
  .lb.on i { background: var(--paper); }
  .ct { display: none; }
  .pairs { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 4px; }
  .pairs li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 8px; border-radius: 8px; background: var(--sheet-2); }
  .pairs li.right { background: var(--ok-t); }
  .pairs li.wrong { background: var(--bad-t); }
  .pp code { font-size: 14.5px; }
  .yn { display: flex; gap: 4px; }
  .yn .on { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 12px; }
  .res { font-size: 14.5px; color: var(--bad-ink); }
  .res.ok { color: var(--ok-ink); font-weight: 700; }
  @media (pointer: coarse) {
    .b { height: 40px; }
    .lb { width: 44px; height: 40px; }
  }
  @media (max-width: 40rem) {
    .bits { padding: 12px; }
    .b { font-size: 16px; }
    /* en el teléfono cada dirección es una tarjeta con botones rotulados */
    .tbl { overflow: visible; gap: 8px; }
    .tr { grid-template-columns: 1fr; padding: 8px; background: var(--sheet-2); }
    .tr.th { display: none; }
    .tr { display: flex; flex-wrap: wrap; gap: 4px; }
    .it { flex: 1 0 100%; }
    [role='cell'] { display: block; }
    .lb { width: auto; height: 40px; padding: 0 12px; gap: 8px; display: flex; align-items: center; }
    .lb i { border: 1.5px solid var(--field); }
    .lb.on i { border-color: var(--paper); }
    .ct { display: inline; font-size: 14px; color: var(--ink-2); white-space: nowrap; }
    .lb.on .ct { color: var(--paper); }
  }
</style>
