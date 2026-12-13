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
