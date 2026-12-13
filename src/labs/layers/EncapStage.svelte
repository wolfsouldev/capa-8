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
