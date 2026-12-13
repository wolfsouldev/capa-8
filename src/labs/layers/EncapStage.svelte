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
  const cls = (n: number) => 'l' + (n >= 5 ? 7 : n);
  const isOn = (d: Dev, n: Layer) => LY.stage?.dev === d && LY.stage.n === n && !(LY.busy && LY.cap.startsWith('Los bits viajan'));
</script>

<div class="lupa" aria-live="polite" aria-label="Unidad de datos en este momento">
  <span class="lt">{LY.stage ? `${LY.stage.pdu[0].toUpperCase()}${LY.stage.pdu.slice(1)} en ${DEVS.find((d) => d.id === LY.stage?.dev)?.name.toLowerCase()}` : 'Trama completa'}</span>
  {#if LY.stage?.n === 1}
    <span class="bits">0100 0101 0000 0000 0000 0001 1100 0011 1010 …</span>
  {:else}
    <div class="blocks">
      {#each hdrs as h (h.id + h.fields.map((f) => f[1]).join())}
        <span class="blk {cls(h.layer)}" data-hdr={h.id}>{h.short}</span>
      {/each}
    </div>
  {/if}
</div>

<div class="pan" use:pan={'.tok|.coach'}>
<svg viewBox="0 40 1000 470" class="enc" role="img" aria-label="Pilas de capas del PC, el switch, el router y el servidor">
  <path d="M{DEV_X.pc} {CABLE_Y}H{DEV_X.srv}" class="cable" />
  {#each DEVS as d}
    {@const x0 = DEV_X[d.id] - d.w / 2}
    <g class="dev" data-dev={d.id}>
      <text x={DEV_X[d.id]} y={Y0 - 32} class="dn">{d.name}</text>
      <text x={DEV_X[d.id]} y={Y0 - 14} class="ds">{d.sub}</text>
      {#each d.ns as n}
        {@const r = rowOf(n)}
        {#if r}
          <g class="row {cls(n)}" class:on={isOn(d.id, n)}>
            <rect x={x0} y={r.y + 2} width={d.w} height={r.h - 4} rx="8" class="rb" />
            <rect x={x0} y={r.y + 2} width="8" height={r.h - 4} rx="3" class="rc" />
            <text x={x0 + 18} y={r.y + r.h / 2 + 5} class="rn">{d.id === 'pc' || d.id === 'srv' ? r.name : n === 1 ? 'Física' : n === 2 ? 'Enlace' : 'Red'}</text>
            
          </g>
        {/if}
      {/each}
      <path d="M{DEV_X[d.id]} {rowOf(1).y + rowOf(1).h - 2}V{CABLE_Y}" class="drop" />
    </g>
  {/each}
  {#if LY.S.model === 'tcpip'}
    <path d="M{DEV_X.pc - 105} {rowOf(2).y + 4}v{rowOf(2).h * 2 - 8}" class="brk" />
    <text x={DEV_X.pc - 112} y={rowOf(2).y + rowOf(2).h} class="bt" transform="rotate(-90 {DEV_X.pc - 112} {rowOf(2).y + rowOf(2).h})">acceso a la red</text>
  {:else}
    <path d="M{DEV_X.pc - 105} {rowOf(7).y + 4}v{rowOf(7).h * 3 - 8}" class="brk" />
    <text x={DEV_X.pc - 112} y={rowOf(6).y + rowOf(6).h / 2} class="bt" transform="rotate(-90 {DEV_X.pc - 112} {rowOf(6).y + rowOf(6).h / 2})">aplicación en TCP/IP</text>
  {/if}
  {#if LY.stage || LY.busy}
    <g class="tok {'l' + tokLayer}" transform="translate({POS.current.x} {POS.current.y})">
      <rect x="-44" y="-14" width="88" height="28" rx="14" />
      <text y="5">{LY.stage?.pdu ?? 'datos'}</text>
    </g>
  {/if}
</svg>
</div>

<div class="cap" aria-live="polite">
  <span class="n" aria-hidden="true">{LY.log.length || 'i'}</span>
  <p>{@html LY.cap || 'Elige qué enviar en <b>Pruébalo tú</b> y pulsa <b>Enviar</b>. Verás cómo cada capa añade su cabecera al bajar y la quita al subir.'}</p>
  {#if LY.waiting}<button class="btn pri sm" onclick={next} data-next-step>Siguiente</button>{/if}
  {#if !LY.busy && UI.step && !LY.waiting}<span class="hint">Modo paso a paso activo</span>{/if}
</div>

<style>
  .lupa { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 8px 16px; border-bottom: 1px solid var(--line); background: var(--sheet-2); min-height: 56px; }
  .lt { font-family: var(--fd); font-weight: 700; font-size: 15px; color: var(--ink); }
  .blocks { display: flex; gap: 2px; flex-wrap: wrap; }
  .blk { font-family: var(--fm); font-size: 13px; font-weight: 700; padding: 4px 12px; border-radius: 6px; color: var(--on-color); animation: pop 0.35s ease-out; }
  .blk.l2 { color: var(--ink); }
  .bits { font-family: var(--fm); font-size: 13px; color: var(--l1); overflow-wrap: anywhere; }
  @keyframes pop { from { transform: translateY(-6px); opacity: 0; } to { transform: none; opacity: 1; } }
  .blk.l7 { background: var(--l7); }
  .row.l7 .rc { fill: var(--l7); }
  .row.on.l7 .rb { stroke: var(--l7); }
  .tok.l7 rect { fill: var(--l7); }
  .blk.l4 { background: var(--l4); }
  .row.l4 .rc { fill: var(--l4); }
  .row.on.l4 .rb { stroke: var(--l4); }
  .tok.l4 rect { fill: var(--l4); }
  .blk.l3 { background: var(--l3); }
  .row.l3 .rc { fill: var(--l3); }
  .row.on.l3 .rb { stroke: var(--l3); }
  .tok.l3 rect { fill: var(--l3); }
  .blk.l2 { background: var(--l2); }
  .row.l2 .rc { fill: var(--l2); }
  .row.on.l2 .rb { stroke: var(--l2); }
  .tok.l2 rect { fill: var(--l2); }
  .blk.l1 { background: var(--l1); }
  .row.l1 .rc { fill: var(--l1); }
  .row.on.l1 .rb { stroke: var(--l1); }
  .tok.l1 rect { fill: var(--l1); }
  svg.enc { flex: 1; min-height: 0; width: 100%; display: block; }
  .cable { stroke: var(--copper); stroke-width: 5; fill: none; stroke-linecap: round; }
  .drop { stroke: var(--copper); stroke-width: 3; fill: none; }
  .dn { font-family: var(--fd); font-weight: 800; font-size: 16px; fill: var(--ink); text-anchor: middle; }
  .ds { font-family: var(--fm); font-size: 11px; fill: var(--mute); text-anchor: middle; }
  .rb { fill: var(--sheet); stroke: var(--line-2); stroke-width: 1.3; }
  .row.on .rb { fill: var(--key-t); stroke-width: 3; }
  .rn { font-family: var(--fb); font-size: 14px; font-weight: 700; fill: var(--ink-2); }
  .rk { font-family: var(--fm); font-size: 12px; fill: var(--mute); text-anchor: end; }
  .brk { stroke: var(--mute); stroke-width: 1.5; fill: none; }
  .bt { font-family: var(--fh); font-size: 17px; fill: var(--acc-d); text-anchor: middle; }
  .tok rect { stroke: var(--sheet); stroke-width: 2; filter: drop-shadow(0 4px 6px var(--shade)); }
  .tok text { font-family: var(--fd); font-weight: 800; font-size: 14px; fill: var(--on-color); text-anchor: middle; }
  .tok.l2 text { fill: var(--ink); }
  .cap { display: flex; gap: 12px; align-items: center; padding: 8px 16px; border-top: 1px solid var(--line); background: var(--sheet-2); min-height: 62px; }
  .cap .n { flex: none; width: 28px; height: 28px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 14px; }
  .cap p { margin: 0; font-size: 15.5px; line-height: 1.45; color: var(--ink-2); flex: 1; min-width: 0; }
  .hint { font-size: 13px; color: var(--mute); }
  @media (prefers-reduced-motion: reduce) { .blk { animation: none; } }
  .pan { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  @media (max-width: 40rem) {
    .pan { flex: none; overflow-x: auto; overscroll-behavior-x: contain; }
    .pan > svg.enc { flex: none; min-width: 720px; height: auto; aspect-ratio: 1000 / 470; }
  }
</style>
