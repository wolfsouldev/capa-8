<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { BX, ev, G, line, pos } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { exists, GN, groupsOf, LIDS, linkN, linkUp, MEDN, NN, present, reaches, SIDS, SN, score, total, works, ENDS, type LId, type SId } from '../../engine/cp';
  const S = $derived(G.S);
  const W = $derived(Object.fromEntries(SIDS.map((s) => [s, groupsOf(S, s).map((g) => ({ g, r: works(S, s, g) }))])) as Record<SId, { g: keyof typeof GN; r: ReturnType<typeof works> }[]>);
  function pick(id: string) {
    G.sel = id;
    ev('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (e: KeyboardEvent, id: string) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id); } };
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const TONE = { ok: 'bg-ok-t border-ok text-ok-ink', bad: 'bg-bad-t border-bad text-bad-ink', off: 'bg-sheet border-line-2 text-ink-2' };
  const ring = (id: string, base: string) => { const m = G.mark[id]; return m === 'ok' ? 'stroke-ok stroke-[4]' : m || S.cut.includes(id) ? 'stroke-bad stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : `${base} group-hover:stroke-acc group-focus-visible:stroke-acc`; };
  const DEV: [string, string, string][] = [['isp1', 'cloud', 'operador'], ['isp2', 'cloud', 'operador'], ['fw1', 'fw', 'cortafuegos'], ['fw2', 'fw', 'cortafuegos'], ['core1', 'sw', 'núcleo'], ['core2', 'sw', 'núcleo']];
  const used = (l: LId) => G.path.some((d, i) => i > 0 && ENDS[l].includes(d) && ENDS[l].includes(G.path[i - 1]));
  const col = (l: LId) => (G.mark[l] === 'bad' ? 'stroke-bad' : used(l) ? 'stroke-acc' : !present(S, l) ? 'stroke-line-2' : linkUp(S, l) ? 'stroke-ink-2' : 'stroke-bad');
  const SHORT = { cu: 'cobre', mm: 'multi', sm: 'mono' };
  const OUT = ['fw1', 'fw2'].flatMap((f) => ['isp1', 'isp2'].map((i) => [f, i]));
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-2 items-center">
  <span class={[pill, TONE.off]} data-score-pill>Auditoría: {score(S)} %</span>
  <span class={[pill, total(S) > S.money ? TONE.bad : TONE.off]}>Coste: {total(S)} de {S.money}</span>
  {#if S.cut.length}<span class={[pill, TONE.bad]}>Roto: {S.cut.length}</span>{/if}
  {#if G.last}<span class={[pill, 'max-sm:whitespace-normal', G.last.ok ? TONE.ok : TONE.bad]} data-lastres>{G.last.t}</span>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-cp > *|.coach'}>
  <svg viewBox="0 0 1200 570" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/570]" role="group" aria-label="El campus: arriba los operadores y los cortafuegos, en medio los dos núcleos, y abajo cuatro edificios">
    <defs><filter id="cpsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#3c2d14" flood-opacity=".18" /></filter></defs>
    <text x="24" y="54" class="font-display font-bold text-[16px] fill-ink-2">La calle</text>
    <text x="24" y="152" class="font-display font-bold text-[16px] fill-ink-2">La puerta</text>
    <text x="24" y="256" class="font-display font-bold text-[16px] fill-ink-2">El núcleo</text>
    <path d="M12 98H1188M12 198H300M900 198H1188" class="fill-none stroke-line" stroke-width="1.5" stroke-dasharray="3 7" />
    <g class="pointer-events-none fill-none" stroke-width="3.5">
      {#each OUT as [f, i] (f + i)}
        {@const on = exists(S, f) && exists(S, i)}
        <path d={`M${pos(f).x} ${pos(f).y}L${pos(i).x} ${pos(i).y}`} class={!on ? 'stroke-line' : S.cut.includes(f) || S.cut.includes(i) ? 'stroke-bad' : G.path.includes(f) && G.path.includes(i) ? 'stroke-acc' : 'stroke-ink-2'} stroke-dasharray={on ? undefined : '3 8'} />
      {/each}
      {#each LIDS as l (l)}
        {@const p = line(l)}
        <path d={`M${p.a.x} ${p.a.y}L${p.z.x} ${p.z.y}`} class={col(l)} stroke-width={used(l) ? 6 : S.w[l].gb === 10 && present(S, l) ? 5 : 3} stroke-dasharray={!present(S, l) ? '3 8' : linkUp(S, l) ? undefined : '8 7'} />
      {/each}
    </g>
    {#each LIDS as l (l)}
      {@const p = line(l).t}
      {@const on = present(S, l)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`Enlace de ${linkN(l)}: ${on ? `${MEDN[S.w[l].med]} a ${S.w[l].gb} Gb/s${reaches(S, l) ? '' : ', no llega'}` : 'sin poner'}`} onclick={() => pick(l)} onkeydown={(e) => key(e, l)} data-node={l}>
        <rect x={p.x - 34} y={p.y - 17} width="68" height="34" rx="9" class={[S.cut.includes(l) || (on && !reaches(S, l)) ? 'fill-bad-t' : 'fill-sheet', ring(l, 'stroke-line-2 stroke-[1.5]')]} stroke-dasharray={on ? undefined : '4 4'} />
        {#if on}
          <text x={p.x} y={p.y - 2} text-anchor="middle" class="font-mono font-bold text-[12px] fill-ink">{S.cut.includes(l) ? 'cortado' : `${S.w[l].gb} Gb/s`}</text>
          <text x={p.x} y={p.y + 12} text-anchor="middle" class={['font-body text-[12px]', reaches(S, l) ? 'fill-ink-2' : 'fill-bad-ink font-bold']}>{reaches(S, l) ? SHORT[S.w[l].med] : 'no llega'}</text>
        {:else}<text x={p.x} y={p.y + 4} text-anchor="middle" class="font-body text-[12px] fill-mute">sin cable</text>{/if}
      </g>
    {/each}
    {#each DEV as [id, g, s] (id)}
      {@const q = pos(id)}
      {@const on = exists(S, id)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${NN[id]}${on ? (S.cut.includes(id) ? ', roto' : '') : ', sin poner'}`} onclick={() => pick(id)} onkeydown={(e) => key(e, id)} data-node={id}>
        <rect x={q.x - 88} y={q.y - (g === 'sw' ? 34 : 24)} width="176" height={g === 'sw' ? 68 : 48} rx="12" class={[S.cut.includes(id) ? 'fill-bad-t' : on ? 'fill-sheet' : 'fill-sheet-2', ring(id, 'stroke-line-2 stroke-[1.5]')]} stroke-dasharray={on ? undefined : '6 5'} filter={on ? 'url(#cpsh)' : undefined} />
        <g class={['gl', !on && 'off']}>{@html glyph(g, q.x - 62, q.y)}</g>
        <text x={q.x + 18} y={q.y + (on && !S.cut.includes(id) ? 5 : -2)} text-anchor="middle" class={['font-display font-bold text-[14.5px]', on ? 'fill-ink' : 'fill-mute']}>{NN[id]}</text>
        {#if !on || S.cut.includes(id)}<text x={q.x + 18} y={q.y + 14} text-anchor="middle" class={['font-body text-[12px]', on ? 'fill-bad-ink font-bold' : 'fill-mute']}>{on ? 'roto' : `sin ${s}`}</text>{/if}
      </g>
    {/each}
    {#each SIDS as s (s)}
      {@const x = BX[s]}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`Edificio ${SN[s]}, ${S.site[s].block || 'sin bloque'}`} onclick={() => pick(s)} onkeydown={(e) => key(e, s)} data-node={s}>
        <rect x={x - 135} y="420" width="270" height="138" rx="14" class={['fill-sheet', ring(s, 'stroke-line-2 stroke-[1.5]')]} filter="url(#cpsh)" />
        <g class="gl">{@html glyph(s === 's' ? 'server' : 'sw', x - 108, 448)}</g>
        <text x={x - 82} y="446" class="font-display font-bold text-[15px] fill-ink">{SN[s]}</text>
        <text x={x - 82} y="464" class={['font-mono text-[12.5px]', S.site[s].block ? 'fill-ink-2' : 'fill-mute']}>{S.site[s].block || 'sin direcciones'}</text>
        {#each W[s] as { g, r }, i (g)}
          {@const cx = x - 118 + (i % 3) * 86}
          {@const cy = 490 + Math.floor(i / 3) * 21}
          <circle {cx} {cy} r="5.5" class={r.ok ? 'fill-ok' : r.code === 'noplan' || r.code === 'noacc' ? 'fill-line-2' : 'fill-bad'} />
          <text x={cx + 10} y={cy + 4.5} class="font-body text-[12.5px] fill-ink">{GN[g]}</text>
        {/each}
        <text {x} y="547" text-anchor="middle" class="font-body text-[12px] fill-ink-2">{S.site[s].n ? `${S.site[s].n} ${S.site[s].n === 1 ? 'switch' : 'switches'}${S.site[s].poe ? `, ${S.site[s].poe} con PoE` : ''}` : 'sin switches'}</text>
      </g>
    {/each}
    <g id="pk-cp" class="pointer-events-none"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{@html G.cap || 'Punto verde: ese grupo puede trabajar. Rojo: algo se lo impide. Gris: aún no tiene nada.'}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gl.off :global(*) { stroke: var(--mute); }
  :global(#pk-cp .pkt .bd) { fill: var(--acc); }
  :global(#pk-cp .pkt path) { stroke: var(--paper); }
  :global(#pk-cp .pkt.spy .bd) { fill: var(--bad); }
  :global(#pk-cp .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-cp .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-cp .pkt.spy .lb rect) { fill: var(--bad-ink); }
  :global(#pk-cp .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-cp .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
