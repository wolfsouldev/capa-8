<script lang="ts">
  import { pan } from '../../kit/pan';
  import { MS, mev, site, evalOf } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { MEDIA, fmt } from '../../engine/media';
  import type { Site } from '../../engine/media';

  const W = 1000,
    H = 560;
  const S = $derived(MS.S);
  const ENV: Record<string, string> = { oficina: 'oficina', nave: 'nave con máquinas', exterior: 'exterior', aula: 'interior con paredes' };

  function pick(id: string) {
    MS.sel = id;
    UI.side = 'ficha';
    mev.add('pick-' + id);
  }
  function key(e: KeyboardEvent, id: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(id);
    }
  }
  // iconos de cada tipo de puesto (trazo de 1.7, centrados en 0,0)
  const ICON: Record<Site['kind'], string> = {
    rack: '<rect x="-12" y="-11" width="24" height="22" rx="2"/><path d="M-8 -5h16M-8 0h16M-8 5h16"/>',
    pc: '<rect x="-10" y="-9" width="20" height="14" rx="1.5"/><path d="M-5 10h10M0 5v5"/>',
    ap: '<rect x="-10" y="3" width="20" height="7" rx="3"/><path d="M0 3v-5M-7 -6a10 10 0 0 1 14 0M-11 -10a16 16 0 0 1 22 0"/>',
    camera: '<rect x="-11" y="-6" width="16" height="11" rx="2"/><path d="M5 -3l7-3v11l-7-3M-6 5v6h-5"/>',
    building: '<path d="M-11 11v-19l11-5 11 5v19z"/><path d="M-5 -2h3M2 -2h3M-5 4h3M2 4h3"/>',
    server: '<rect x="-9" y="-11" width="18" height="6" rx="1"/><rect x="-9" y="-3" width="18" height="6" rx="1"/><rect x="-9" y="5" width="18" height="6" rx="1"/>',
    machine: '<circle cx="0" cy="0" r="6"/><path d="M0 -11v4M0 7v4M-11 0h4M7 0h4M-8 -8l3 3M5 5l3 3M8 -8l-3 3M-5 5l-3 3"/>',
  };
  const KIND: Record<Site['kind'], string> = { rack: 'switch', pc: 'PC', ap: 'punto de acceso', camera: 'cámara IP', building: 'edificio', server: 'servidor', machine: 'máquina' };
  const mid = (a: Site, b: Site) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  // zona: relleno y borde según el entorno
  const ZONE: Record<string, string> = { nave: 'fill-warn-t stroke-warn-line', exterior: 'fill-ok-t stroke-ok' };
  // cable del enlace según el medio (o sin medio)
  const CB: Record<string, string> = { none: 'stroke-cable stroke-4', copper: 'stroke-copper stroke-4', fiber: 'stroke-fiber stroke-6', radio: 'stroke-radio stroke-3' };
  const DASH: Record<string, string | undefined> = { none: '8 7', radio: '2 7' };
</script>

<div class="pan flex min-h-0 flex-1 flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-media > *|.coach'}>
<svg viewBox="0 0 {W} {H}" class="block min-h-0 w-full flex-1 select-none max-sm:aspect-[1000/560] max-sm:h-auto max-sm:min-w-[760px] max-sm:flex-none" role="group" aria-label="Mapa del campus con sus enlaces">
  <defs>
    <pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v10" class="stroke-warn-line stroke-2" /></pattern>
  </defs>
  {#each S.zones as z}
    <g>
      <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="16" class={ZONE[z.env] ?? 'fill-sheet-2 stroke-line-2'} stroke-dasharray="6 5" stroke-opacity={z.env === 'exterior' ? 0.35 : undefined} />
      <!-- fill-sheet-2 tapa el relleno de la trama, igual que hacía el CSS anterior -->
      {#if z.env === 'nave'}<rect x={z.x} y={z.y} width={z.w} height={z.h} rx="16" fill="url(#hatch)" class="fill-sheet-2 stroke-line-2 opacity-50" stroke-dasharray="6 5" />{/if}
      <text x={z.x + 16} y={z.y + 26} class="fill-ink-2 font-display text-[15px] font-bold">{z.label}</text>
    </g>
  {/each}

  {#each S.links as l (l.id)}
    {@const a = site(l.a)}
    {@const b = site(l.b)}
    {#if a && b}
      {@const m = l.medium ? MEDIA[l.medium] : null}
      {@const k = m ? m.kind : 'none'}
      {@const sel = MS.sel === l.id}
      {@const e = evalOf(l.id)}
      {@const p = mid(a, b)}
      {@const last = MS.last[l.id]}
      <g
        class="group cursor-pointer focus-visible:outline-none"
        role="button"
        tabindex="0"
        aria-label={`Enlace entre ${l.a} y ${l.b}, ${l.dist} metros, ${m ? m.name : 'sin medio'}`}
        data-link={l.id}
        onclick={() => pick(l.id)}
        onkeydown={(ev) => key(ev, l.id)}
      >
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} class="stroke-transparent stroke-[22]" />
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} class={[CB[k], 'group-hover:stroke-7', sel && 'drop-shadow-[0_0_4px_var(--acc)]']} stroke-linecap="round" stroke-dasharray={DASH[k]} />
        {#if k === 'fiber'}<line x1={a.x} y1={a.y} x2={b.x} y2={b.y} class="stroke-on-color stroke-[1.5]" stroke-dasharray="3 6" />{/if}
        <g transform="translate({p.x} {p.y})">
          <rect x="-58" y="-26" width="116" height="40" rx="10" class={['fill-sheet', sel ? 'stroke-acc stroke-[2.5]' : 'stroke-line-2 stroke-[1.4] group-focus-visible:stroke-acc group-focus-visible:stroke-3']} />
          <text y="-9" class="fill-ink font-mono text-[13px] font-bold" text-anchor="middle">{l.dist} m</text>
          <text y="7" class={['font-body text-[12px]', m ? 'fill-mute' : 'fill-bad']} text-anchor="middle">{m ? m.short : 'sin medio'}</text>
          {#if e && l.medium}
            <circle cx="52" cy="-22" r="8" class={['stroke-sheet stroke-2', !e.up ? 'fill-bad' : e.ok ? 'fill-ok' : 'fill-warn']} />
          {/if}
        </g>
        {#if last}
          <g transform="translate({b.x + (a.x < b.x ? -48 : -48)} {b.y + 44})" data-rx={l.id}>
            <rect x="-6" y="-14" width={8 * 13 + 12} height="24" rx="6" class={last.up ? 'fill-ok-t stroke-ok' : 'fill-bad-t stroke-bad'} />
            {#if last.up}
              {#each last.rx.split('') as bit, i}
                <text x={i * 13 + 4} y="3" class={['font-mono text-[13px] font-bold', last.flipped.includes(i) ? 'fill-bad underline' : 'fill-ok-ink']}>{bit}</text>
              {/each}
            {:else}
              <text x={(8 * 13) / 2} y="3" class="fill-bad-ink font-body text-[13px] font-bold" text-anchor="middle">sin señal</text>
            {/if}
          </g>
        {/if}
      </g>
    {/if}
  {/each}

  {#each S.sites as s (s.id)}
    <g transform="translate({s.x} {s.y})" data-site={s.id}>
      <rect x="-70" y="-26" width="140" height="52" rx="10" class="fill-sheet stroke-line-2 stroke-[1.4] drop-shadow-[0_4px_6px_var(--shade-soft)]" />
      <rect x="-62" y="-17" width="34" height="34" rx="8" class={s.kind === 'rack' ? 'fill-hw-body' : 'fill-paper-2'} />
      <!-- el icono hereda relleno y trazo de este grupo -->
      <g transform="translate(-45 0)" class={['fill-none stroke-[1.7]', s.kind === 'rack' ? 'stroke-hw-text' : 'stroke-ink']} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html ICON[s.kind]}</g>
      <text x="-20" y="-3" class="fill-ink font-display text-[14px] font-bold">{s.name}</text>
      <text x="-20" y="13" class="fill-mute font-body text-[11.5px]">{KIND[s.kind]}</text>
    </g>
  {/each}
  <g id="pk-media"></g>
</svg>
</div>

<div class="flex min-h-15.5 items-start gap-3 border-t border-line bg-sheet-2 px-4 py-2" aria-live="polite">
  <span class="grid size-7 flex-none place-items-center rounded-full bg-ink font-display text-[14px] font-extrabold text-paper" aria-hidden="true">i</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">
    {#if MS.cap}{@html MS.cap}
    {:else if MS.sel}
      {@const l = S.links.find((x) => x.id === MS.sel)}
      {#if l}Enlace entre <b>{l.a}</b> y <b>{l.b}</b>: {l.dist} m en {ENV[l.env]}, hacen falta {fmt(l.need)}.{/if}
    {:else}Pulsa un enlace del mapa para ver sus datos y elegir el medio. Con <b>Pruébalo tú</b> mandas 8 bits por él.{/if}
  </p>
</div>

<style>
  svg.map { flex: 1; min-height: 0; width: 100%; display: block; user-select: none; }
  .zone rect { fill: var(--sheet-2); stroke: var(--line-2); stroke-dasharray: 6 5; }
  .zone.nave rect:first-child { fill: var(--warn-t); stroke: var(--warn-line); }
  .zone.exterior rect:first-child { fill: var(--ok-t); stroke: var(--ok); stroke-opacity: 0.35; }
  .hatch { stroke: var(--warn-line); stroke-width: 2; }
  .hz { stroke: none; opacity: 0.5; }
  .zl { font-family: var(--fd); font-weight: 700; font-size: 15px; fill: var(--ink-2); }
  .lk { cursor: pointer; }
  .lk:focus-visible { outline: none; }
  .lk:focus-visible .pill { stroke: var(--acc); stroke-width: 3; }
  .hit { stroke: transparent; stroke-width: 22; }
  .cb { stroke: var(--cable); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 8 7; }
  .copper .cb { stroke: var(--copper); stroke-dasharray: none; }
  .fiber .cb { stroke: var(--fiber); stroke-width: 6; stroke-dasharray: none; }
  .fiber .core { stroke: var(--on-color); stroke-width: 1.5; stroke-dasharray: 3 6; }
  .radio .cb { stroke: var(--radio); stroke-width: 3; stroke-dasharray: 2 7; }
  .lk:hover .cb { stroke-width: 7; }
  .lk.sel .cb { filter: drop-shadow(0 0 4px var(--acc)); }
  .pill { fill: var(--sheet); stroke: var(--line-2); stroke-width: 1.4; }
  .lk.sel .pill { stroke: var(--acc); stroke-width: 2.5; }
  .pd { font-family: var(--fm); font-size: 13px; font-weight: 700; fill: var(--ink); text-anchor: middle; }
  .pm { font-family: var(--fb); font-size: 12px; fill: var(--mute); text-anchor: middle; }
  .none .pm { fill: var(--bad); }
  .st { stroke: var(--sheet); stroke-width: 2; }
  .st.ok { fill: var(--ok); }
  .st.warn { fill: var(--warn); }
  .st.bad { fill: var(--bad); }
  .rxb { fill: var(--ok-t); stroke: var(--ok); }
  .rxb.bad { fill: var(--bad-t); stroke: var(--bad); }
  .bit { font-family: var(--fm); font-size: 13px; font-weight: 700; fill: var(--ok-ink); }
  .bit.fl { fill: var(--bad); text-decoration: underline; }
  .bit.nos { fill: var(--bad-ink); text-anchor: middle; font-family: var(--fb); font-weight: 700; }
  .card { fill: var(--sheet); stroke: var(--line-2); stroke-width: 1.4; filter: drop-shadow(0 4px 6px var(--shade-soft)); }
  .tile { fill: var(--paper-2); }
  .rack .tile { fill: var(--hw-body); }
  .ic :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .rack .ic :global(*) { stroke: var(--hw-text); }
  .sn { font-family: var(--fd); font-weight: 700; font-size: 14px; fill: var(--ink); }
  .sk { font-family: var(--fb); font-size: 11.5px; fill: var(--mute); }
  :global(#pk-media .sg-bg) { fill: var(--sheet); stroke: var(--copper); stroke-width: 1.5; }
  :global(#pk-media .sg-bg.dark) { fill: var(--hw-body); stroke: var(--fiber); }
  :global(#pk-media .sg-cu) { fill: none; stroke: var(--copper); stroke-width: 2.6; stroke-linejoin: round; }
  :global(#pk-media .sg-ph) { fill: var(--hw-dim); }
  :global(#pk-media .sg-ph.on) { fill: var(--on-color); filter: drop-shadow(0 0 4px var(--fiber-glow)); }
  :global(#pk-media .sg-wave) { fill: none; stroke: var(--radio); stroke-width: 2.4; stroke-linecap: round; }
  :global(#pk-media .sg-rd) { fill: var(--radio); }
  :global(#pk-media .ring) { fill: none; stroke: var(--radio); stroke-width: 2; transform-box: fill-box; transform-origin: center; animation: ring 1.05s ease-out infinite; opacity: 0; }
  :global(#pk-media .xm) { stroke: var(--bad); stroke-width: 4; stroke-linecap: round; }
  @keyframes ring { from { transform: scale(1); opacity: 0.8; } to { transform: scale(4); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { :global(#pk-media .ring) { animation: none; opacity: 0.5; } }
  .cap { display: flex; gap: 12px; align-items: flex-start; padding: 8px 16px; border-top: 1px solid var(--line); background: var(--sheet-2); min-height: 62px; }
  .cap .n { flex: none; width: 28px; height: 28px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 14px; }
  .cap p { margin: 0; font-size: 15.5px; line-height: 1.45; color: var(--ink-2); }
  .pan { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  @media (max-width: 40rem) {
    .pan { flex: none; overflow-x: auto; overscroll-behavior-x: contain; }
    .pan > svg.map { flex: none; min-width: 760px; height: auto; aspect-ratio: 1000 / 560; }
  }
</style>
