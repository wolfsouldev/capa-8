<script lang="ts">
  import { LY, lev, placePiece, removePiece, puzzle } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { PIECES, puzzleOk, want, CLASSIFY, CLASS_LAYERS, LAYER_NAME, MSG_NAME, type Msg } from '../../engine/layers';

  const pz = $derived(LY.S.pz);
  const layerCls = (n: number) => 'l' + n;
  function checkPz() {
    const w = want(pz.msg);
    LY.pzRes = pz.slots.map((s, i) => s === w[i]);
    lev.add('pz-try');
    if (puzzleOk(pz.msg, pz.slots)) lev.add('pz-ok-' + pz.msg);
  }
  function setMsg(m: Msg) {
    LY.S.pz = puzzle(m, pz.decoys);
    LY.pzRes = null;
  }
  function setCls(item: string, n: number) {
    LY.S.cls[item] = n;
    LY.clsRes = null;
  }
  function checkCls() {
    const r: Record<string, boolean> = {};
    for (const it of LY.S.items) r[it] = LY.S.cls[it] === CLASSIFY[it].layer;
    LY.clsRes = r;
    lev.add('cls-try');
    if (LY.S.items.length && Object.values(r).every(Boolean)) lev.add('cls-ok');
  }
  const done = $derived(LY.S.items.filter((i) => LY.S.cls[i] != null).length);
</script>

<div class="build">
  <section class="pz" aria-labelledby="pz-h">
    <div class="hd">
      <h2 id="pz-h">Arma la trama</h2>
      {#if UI.mode === 'libre'}
        <label>Mensaje
          <select value={pz.msg} onchange={(e) => setMsg((e.currentTarget as HTMLSelectElement).value as Msg)} id="pzmsg">
            <option value="web">{MSG_NAME.web}</option><option value="dns">{MSG_NAME.dns}</option><option value="ping">{MSG_NAME.ping}</option>
          </select>
        </label>
      {:else}<span class="msg">{MSG_NAME[pz.msg]}</span>{/if}
    </div>
    <p class="mut">Coloca las piezas en el orden en que salen por el cable, de izquierda a derecha.{pz.decoys ? ' Ojo: sobran piezas.' : ''}</p>
    <div class="slots" aria-label="Trama" style:grid-template-columns={`repeat(${pz.slots.length}, minmax(0, 1fr))`}>
      {#each pz.slots as s, i}
        <button class="slot {s ? layerCls(PIECES[s].layer) : ''}" class:empty={!s} class:right={LY.pzRes?.[i] === true} class:wrong={LY.pzRes?.[i] === false} disabled={!s} onclick={() => removePiece(i)} data-slot={i} title={s ? 'Pulsa para quitarla' : 'Hueco vacío'}>
          {s ? PIECES[s].name : i + 1}
        </button>
      {/each}
    </div>
    <div class="tray">
      {#each pz.tray as p}
        <button class="pc {layerCls(PIECES[p].layer)}" disabled={pz.slots.includes(p) || !pz.slots.includes(null)} onclick={() => placePiece(p)} data-piece={p}>{PIECES[p].name}</button>
      {/each}
    </div>
    <div class="acts">
      <button class="btn pri sm" onclick={checkPz} disabled={pz.slots.includes(null)} data-check-pz>Comprobar la trama</button>
      {#if LY.pzRes}
        <span class="res" class:ok={LY.pzRes.every(Boolean)} data-pz-result={LY.pzRes.every(Boolean) ? 'ok' : 'bad'}>
          {LY.pzRes.every(Boolean) ? '¡Correcto! Así sale por el cable.' : `${LY.pzRes.filter((x) => !x).length} pieza(s) fuera de su sitio. La de fuera es la de la capa más baja.`}
        </span>
        {#if LY.pzRes.every(Boolean)}
          {#each (['web', 'dns', 'ping'] as Msg[]).filter((m) => m !== pz.msg) as m}
            <button class="btn sm" onclick={() => setMsg(m)} data-load={m} data-load-dns={m === 'dns' ? '' : undefined}>Ahora: {MSG_NAME[m].toLowerCase()}</button>
          {/each}
        {/if}
      {/if}
    </div>
  </section>

  {#if LY.S.items.length}
    <section class="cl" aria-labelledby="cl-h">
      <div class="hd"><h2 id="cl-h">Cada cosa en su capa</h2><span class="msg">{done} de {LY.S.items.length}</span></div>
      <div class="tbl" role="table">
        <div class="tr th" role="row"><span role="columnheader">Elemento</span>{#each CLASS_LAYERS as n}<span role="columnheader" class="lh {layerCls(n)}">{n} {LAYER_NAME[n]}</span>{/each}</div>
        {#each LY.S.items as it}
          <div class="tr" role="row" class:right={LY.clsRes?.[it] === true} class:wrong={LY.clsRes?.[it] === false}>
            <span class="it" role="rowheader">{it}{#if LY.clsRes?.[it] === false}<small>{CLASSIFY[it].why}</small>{/if}</span>
            {#each CLASS_LAYERS as n}
              <span role="cell"><button class="lb {layerCls(n)}" class:on={LY.S.cls[it] === n} aria-pressed={LY.S.cls[it] === n} aria-label={`${it} en la capa ${n}, ${LAYER_NAME[n]}`} onclick={() => setCls(it, n)} data-cls={it} data-layer={n}>{n}</button></span>
            {/each}
          </div>
        {/each}
      </div>
      <div class="acts">
        <button class="btn pri sm" onclick={checkCls} disabled={done < LY.S.items.length} data-check-cls>Comprobar</button>
        {#if LY.clsRes}
          {@const bad = Object.values(LY.clsRes).filter((x) => !x).length}
          <span class="res" class:ok={!bad} data-cls-result={bad ? 'bad' : 'ok'}>{bad ? `${bad} en la capa equivocada. Debajo de cada una tienes una pista.` : '¡Todo en su capa!'}</span>
        {/if}
      </div>
    </section>
  {/if}
</div>
