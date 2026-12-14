<script lang="ts">
  import { pan } from '../../kit/pan';
  import { LY, POS } from './store.svelte';
  import { DEV_X, Y0, TOTAL, CABLE_Y, next } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { rows, frame, SRV_NAME, type Layer, type Dev } from '../../engine/layers';

  const R = $derived(rows(LY.S.model, Y0, TOTAL));
  const hdrs = $derived(LY.stage?.hdrs ?? frame(LY.S.msg, 'lan'));
  const top = $derived(hdrs.find((h) => h.id !== 'fcs'));
  const tokLayer = $derived(LY.stage ? (LY.stage.n === 1 ? 1 : (top?.layer ?? 7)) : 7);
  const DEVS: { id: Dev; name: string; sub: string; ns: Layer[]; w: number }[] = $derived([
    { id: 'pc', name: 'Tu PC', sub: '192.168.10.23', ns: R.map((r) => r.n), w: 210 },
    { id: 'sw', name: 'Switch', sub: 'capa 2', ns: [2, 1], w: 170 },
    { id: 'rt', name: 'Router', sub: 'capa 3', ns: [3, 2, 1], w: 170 },
    { id: 'srv', name: SRV_NAME[LY.S.msg], sub: '10.0.20.80', ns: R.map((r) => r.n), w: 210 },
  ]);
  const rowOf = (n: Layer) => R.find((r) => r.n === n)!;
  const ln = (n: number) => (n >= 5 ? 7 : n);
  // color de cada capa (5 y 6 de OSI van con la 7)
  const BG: Record<number, string> = { 7: 'bg-l7 text-on-color', 4: 'bg-l4 text-on-color', 3: 'bg-l3 text-on-color', 2: 'bg-l2 text-ink', 1: 'bg-l1 text-on-color' };
  const FILL: Record<number, string> = { 7: 'fill-l7', 4: 'fill-l4', 3: 'fill-l3', 2: 'fill-l2', 1: 'fill-l1' };
  const STROKE: Record<number, string> = { 7: 'stroke-l7', 4: 'stroke-l4', 3: 'stroke-l3', 2: 'stroke-l2', 1: 'stroke-l1' };
  const isOn = (d: Dev, n: Layer) => LY.stage?.dev === d && LY.stage.n === n && !(LY.busy && LY.cap.startsWith('Los bits viajan'));
</script>

<div class="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-sheet-2 px-4 py-2" aria-live="polite" aria-label="Unidad de datos en este momento">
  <span class="font-display text-[15px] font-bold text-ink">{LY.stage ? `${LY.stage.pdu[0].toUpperCase()}${LY.stage.pdu.slice(1)} en ${DEVS.find((d) => d.id === LY.stage?.dev)?.name.toLowerCase()}` : 'Trama completa'}</span>
  {#if LY.stage?.n === 1}
    <span class="font-mono text-[13px] wrap-anywhere text-l1">0100 0101 0000 0000 0000 0001 1100 0011 1010 …</span>
  {:else}
    <div class="flex flex-wrap gap-0.5">
      {#each hdrs as h (h.id + h.fields.map((f) => f[1]).join())}
        <span class="animate-[enc-pop_0.35s_ease-out] rounded-md px-3 py-1 font-mono text-[13px] font-bold motion-reduce:animate-none {BG[ln(h.layer)]}" data-hdr={h.id}>{h.short}</span>
      {/each}
    </div>
  {/if}
</div>

<div class="pan flex min-h-0 flex-1 flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'.tok|.coach'}>
<svg viewBox="0 40 1000 470" class="block min-h-0 w-full flex-1 max-sm:aspect-[1000/470] max-sm:h-auto max-sm:min-w-[720px] max-sm:flex-none" role="img" aria-label="Pilas de capas del PC, el switch, el router y el servidor">
  <path d="M{DEV_X.pc} {CABLE_Y}H{DEV_X.srv}" class="fill-none stroke-copper stroke-5" stroke-linecap="round" />
  {#each DEVS as d}
    {@const x0 = DEV_X[d.id] - d.w / 2}
    <g data-dev={d.id}>
      <text x={DEV_X[d.id]} y={Y0 - 32} class="fill-ink font-display text-[16px] font-extrabold" text-anchor="middle">{d.name}</text>
      <text x={DEV_X[d.id]} y={Y0 - 14} class="fill-mute font-mono text-[11px]" text-anchor="middle">{d.sub}</text>
      {#each d.ns as n}
        {@const r = rowOf(n)}
        {#if r}
          {@const on = isOn(d.id, n)}
          <g>
            <rect x={x0} y={r.y + 2} width={d.w} height={r.h - 4} rx="8" class={on ? `fill-key-t stroke-3 ${STROKE[ln(n)]}` : 'fill-sheet stroke-line-2 stroke-[1.3]'} />
            <rect x={x0} y={r.y + 2} width="8" height={r.h - 4} rx="3" class={FILL[ln(n)]} />
            <text x={x0 + 18} y={r.y + r.h / 2 + 5} class="fill-ink-2 font-body text-[14px] font-bold">{d.id === 'pc' || d.id === 'srv' ? r.name : n === 1 ? 'Física' : n === 2 ? 'Enlace' : 'Red'}</text>
            
          </g>
        {/if}
      {/each}
      <path d="M{DEV_X[d.id]} {rowOf(1).y + rowOf(1).h - 2}V{CABLE_Y}" class="fill-none stroke-copper stroke-3" />
    </g>
  {/each}
  {#if LY.S.model === 'tcpip'}
    <path d="M{DEV_X.pc - 105} {rowOf(2).y + 4}v{rowOf(2).h * 2 - 8}" class="fill-none stroke-mute stroke-[1.5]" />
    <text x={DEV_X.pc - 112} y={rowOf(2).y + rowOf(2).h} class="fill-acc-d font-hand text-[17px]" text-anchor="middle" transform="rotate(-90 {DEV_X.pc - 112} {rowOf(2).y + rowOf(2).h})">acceso a la red</text>
  {:else}
    <path d="M{DEV_X.pc - 105} {rowOf(7).y + 4}v{rowOf(7).h * 3 - 8}" class="fill-none stroke-mute stroke-[1.5]" />
    <text x={DEV_X.pc - 112} y={rowOf(6).y + rowOf(6).h / 2} class="fill-acc-d font-hand text-[17px]" text-anchor="middle" transform="rotate(-90 {DEV_X.pc - 112} {rowOf(6).y + rowOf(6).h / 2})">aplicación en TCP/IP</text>
  {/if}
  {#if LY.stage || LY.busy}
    <g class="tok" transform="translate({POS.current.x} {POS.current.y})">
      <rect x="-44" y="-14" width="88" height="28" rx="14" class="stroke-sheet stroke-2 drop-shadow-[0_4px_6px_var(--shade)] {FILL[tokLayer]}" />
      <text y="5" class={['font-display text-[14px] font-extrabold', tokLayer === 2 ? 'fill-ink' : 'fill-on-color']} text-anchor="middle">{LY.stage?.pdu ?? 'datos'}</text>
    </g>
  {/if}
</svg>
</div>

<div class="flex min-h-15.5 items-center gap-3 border-t border-line bg-sheet-2 px-4 py-2" aria-live="polite">
  <span class="grid size-7 flex-none place-items-center rounded-full bg-ink font-display text-[14px] font-extrabold text-paper" aria-hidden="true">{LY.log.length || 'i'}</span>
  <p class="m-0 min-w-0 flex-1 text-[15.5px] leading-[1.45] text-ink-2">{@html LY.cap || 'Elige qué enviar en <b>Pruébalo tú</b> y pulsa <b>Enviar</b>. Verás cómo cada capa añade su cabecera al bajar y la quita al subir.'}</p>
  {#if LY.waiting}<button class="btn pri sm" onclick={next} data-next-step>Siguiente</button>{/if}
  {#if !LY.busy && UI.step && !LY.waiting}<span class="text-[13px] text-mute">Modo paso a paso activo</span>{/if}
</div>

<style>
  /* aparición de cada cabecera en la lupa (animate-[enc-pop…]) */
  @keyframes -global-enc-pop { from { transform: translateY(-6px); opacity: 0; } to { transform: none; opacity: 1; } }
</style>
