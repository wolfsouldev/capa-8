<script lang="ts">
  import { LY, lev, placePiece, removePiece, puzzle } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { PIECES, puzzleOk, want, CLASSIFY, CLASS_LAYERS, LAYER_NAME, MSG_NAME, type Msg } from '../../engine/layers';

  const pz = $derived(LY.S.pz);
  // pieza o hueco ocupado, con el color de su capa
  const PIECE: Record<number, string> = { 7: 'border-l7 bg-l7 text-on-color', 4: 'border-l4 bg-l4 text-on-color', 3: 'border-l3 bg-l3 text-on-color', 2: 'border-l2 bg-l2 text-ink' };
  // botón de capa elegido en la tabla
  const PICKED: Record<number, string> = {
    7: 'aria-pressed:border-l7 aria-pressed:bg-l7 aria-pressed:text-on-color',
    4: 'aria-pressed:border-l4 aria-pressed:bg-l4 aria-pressed:text-on-color',
    3: 'aria-pressed:border-l3 aria-pressed:bg-l3 aria-pressed:text-on-color',
    2: 'aria-pressed:border-l2 aria-pressed:bg-l2 aria-pressed:text-ink',
    1: 'aria-pressed:border-l1 aria-pressed:bg-l1 aria-pressed:text-on-color',
  };
  const hd = 'flex flex-wrap items-baseline justify-between gap-3';
  const msgc = 'font-mono text-[13px] text-mute';
  const acts = 'mt-3 flex flex-wrap items-center gap-3';
  const row = 'grid grid-cols-[minmax(0,1.6fr)_repeat(5,minmax(0,1fr))] items-center gap-1 rounded-lg px-2 py-1';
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

<div class="grid min-h-0 flex-1 content-start gap-6 overflow-auto px-5 py-4">
  <section aria-labelledby="pz-h">
    <div class={hd}>
      <h2 class="m-0 text-[20px]" id="pz-h">Arma la trama</h2>
      {#if UI.mode === 'libre'}
        <label>Mensaje
          <select class="appearance-auto" value={pz.msg} onchange={(e) => setMsg((e.currentTarget as HTMLSelectElement).value as Msg)} id="pzmsg">
            <option value="web">{MSG_NAME.web}</option><option value="dns">{MSG_NAME.dns}</option><option value="ping">{MSG_NAME.ping}</option>
          </select>
        </label>
      {:else}<span class={msgc}>{MSG_NAME[pz.msg]}</span>{/if}
    </div>
    <p class="mx-0 mt-1 mb-3 text-[14.5px] text-mute">Coloca las piezas en el orden en que salen por el cable, de izquierda a derecha.{pz.decoys ? ' Ojo: sobran piezas.' : ''}</p>
    <div class="grid gap-1" aria-label="Trama" style:grid-template-columns={`repeat(${pz.slots.length}, minmax(0, 1fr))`}>
      {#each pz.slots as s, i}
        <button
          class={[
            'min-h-14 min-w-0 rounded-lg border-2 px-2 py-1 text-[14px] font-bold wrap-anywhere',
            s ? `cursor-pointer ${PIECE[PIECES[s].layer]}` : 'cursor-default border-dashed border-line-2 bg-sheet-2 font-mono text-mute',
            LY.pzRes?.[i] === true && 'outline-3 outline-offset-2 outline-ok',
            LY.pzRes?.[i] === false && 'outline-3 outline-offset-2 outline-bad',
          ]}
          disabled={!s} onclick={() => removePiece(i)} data-slot={i} title={s ? 'Pulsa para quitarla' : 'Hueco vacío'}>
          {s ? PIECES[s].name : i + 1}
        </button>
      {/each}
    </div>
    <div class="mt-3 flex flex-wrap gap-2">
      {#each pz.tray as p}
        <button class="cursor-pointer rounded-full border-0 px-4 py-2 text-[14px] font-bold disabled:cursor-not-allowed disabled:bg-paper-2 disabled:text-mute disabled:line-through {PIECE[PIECES[p].layer]}" disabled={pz.slots.includes(p) || !pz.slots.includes(null)} onclick={() => placePiece(p)} data-piece={p}>{PIECES[p].name}</button>
      {/each}
    </div>
    <div class={acts}>
      <button class="btn pri sm" onclick={checkPz} disabled={pz.slots.includes(null)} data-check-pz>Comprobar la trama</button>
      {#if LY.pzRes}
        <span class={['text-[14.5px]', LY.pzRes.every(Boolean) ? 'font-bold text-ok-ink' : 'text-bad-ink']} data-pz-result={LY.pzRes.every(Boolean) ? 'ok' : 'bad'}>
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
    <section aria-labelledby="cl-h">
      <div class={hd}><h2 class="m-0 text-[20px]" id="cl-h">Cada cosa en su capa</h2><span class={msgc}>{done} de {LY.S.items.length}</span></div>
      <div class="mt-3 grid gap-0.5" role="table">
        <div class="{row} text-[12.5px] text-mute" role="row"><span role="columnheader">Elemento</span>{#each CLASS_LAYERS as n}<span role="columnheader" class="text-center">{n} {LAYER_NAME[n]}</span>{/each}</div>
        {#each LY.S.items as it}
          <div class={[row, LY.clsRes?.[it] === true ? 'bg-ok-t' : LY.clsRes?.[it] === false ? 'bg-bad-t' : 'even:bg-sheet-2']} role="row">
            <span class="grid text-[14.5px] font-bold" role="rowheader">{it}{#if LY.clsRes?.[it] === false}<small class="text-[12.5px] font-normal text-bad-ink">{CLASSIFY[it].why}</small>{/if}</span>
            {#each CLASS_LAYERS as n}
              <span class="grid place-items-center" role="cell"><button class="h-8 w-9 cursor-pointer rounded-lg border-[1.5px] border-line-2 bg-sheet font-mono font-bold text-ink-2 not-aria-pressed:hover:border-ink-2 {PICKED[n]}" aria-pressed={LY.S.cls[it] === n} aria-label={`${it} en la capa ${n}, ${LAYER_NAME[n]}`} onclick={() => setCls(it, n)} data-cls={it} data-layer={n}>{n}</button></span>
            {/each}
          </div>
        {/each}
      </div>
      <div class={acts}>
        <button class="btn pri sm" onclick={checkCls} disabled={done < LY.S.items.length} data-check-cls>Comprobar</button>
        {#if LY.clsRes}
          {@const bad = Object.values(LY.clsRes).filter((x) => !x).length}
          <span class={['text-[14.5px]', bad ? 'text-bad-ink' : 'font-bold text-ok-ink']} data-cls-result={bad ? 'bad' : 'ok'}>{bad ? `${bad} en la capa equivocada. Debajo de cada una tienes una pista.` : '¡Todo en su capa!'}</span>
        {/if}
      </div>
    </section>
  {/if}
</div>
