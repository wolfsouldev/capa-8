<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { IP, iev, host, router, netColors, netKey, SW, INET, WAN } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { maskIp, isIp } from '../../engine/ipv4';

  const S = $derived(IP.S);
  const R = $derived(router());
  const cols = $derived(netColors());
  const groups = $derived(Object.entries(cols).map(([k, c]) => ({ k, c, names: S.hosts.filter((h) => netKey(h) === k).map((h) => h.name) })));
  const CW = 224,
    CH = 74;

  function pick(id: string) {
    IP.sel = id;
    iev.add('sel-' + id);
    UI.side = 'ficha';
  }
  /** octetos de una IP marcando cuáles son de red con ese prefijo */
  const parts = (ip: string, p: number) => ip.split('.').map((t, q) => ({ t, k: p >= (q + 1) * 8 ? 'n' : p > q * 8 ? 'np' : '' }));
  // octeto entero de red / octeto partido por el prefijo
  const PART: Record<string, string> = { n: 'bg-ok-t text-ok-ink font-bold rounded-sm px-0.5', np: 'text-ok-ink font-bold underline decoration-dashed underline-offset-3', '': '' };
  const NETBG: Partial<Record<string, string>> = { l3: 'bg-l3', l4: 'bg-l4', l7: 'bg-l7', l1: 'bg-l1', l8: 'bg-l8' };
  const NETFILL: Partial<Record<string, string>> = { l3: 'fill-l3', l4: 'fill-l4', l7: 'fill-l7', l1: 'fill-l1', l8: 'fill-l8' };
  // caja del equipo: la marca del ping manda sobre la selección, y esta sobre hover/foco
  const MK: Record<string, string> = {
    in: 'stroke-acc stroke-3 fill-acc-t',
    ok: 'stroke-ok stroke-3 fill-ok-t',
    warn: 'stroke-warn stroke-3 fill-warn-t',
    bad: 'stroke-bad stroke-3 fill-bad-t',
  };
  const box = (mk: string | undefined, sel: boolean) =>
    (mk && MK[mk]) || (sel ? 'stroke-acc stroke-3 fill-sheet' : 'fill-sheet stroke-line-2 stroke-[1.4] group-focus-visible:stroke-acc group-focus-visible:stroke-3 group-hover:stroke-ink-2');
  const CLOUD: Record<string, string> = { in: 'stroke-acc stroke-3 fill-sheet', ok: 'stroke-ok stroke-3 fill-ok-t', bad: 'stroke-bad stroke-3 fill-bad-t' };
  const RL = 'text-mute text-[13px]';
  const IPX = 'text-[15px] bg-transparent p-0';
  const lk = $derived(IP.look);
  const who = $derived(lk ? host(lk.who)?.name : '');
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14" aria-live="polite">
  {#if lk}
    <div class={['border-l-4 pl-3', lk.same ? 'border-l-ok' : 'border-l-bad']} data-look={lk.same ? 'same' : 'other'}>
      <p class="m-0 mb-1 text-[14.5px]"><b>{who}</b> compara con su máscara: <code>/{lk.prefix}</code> = <code>{maskIp(lk.prefix)}</code></p>
      <div class="grid grid-cols-[auto_auto_1fr] max-sm:grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 items-baseline text-[14px]">
        <span class={RL}>su IP</span>
        <code class={IPX}>{#each parts(lk.ip, lk.prefix) as o, q}<span class={PART[o.k]}>{o.t}</span>{q < 3 ? '.' : ''}{/each}</code>
        <span class="text-ink-2 max-sm:col-start-2">red <code>{lk.myNet}</code></span>
        <span class={RL}>destino</span>
        <code class={IPX}>{#each parts(lk.dst, lk.prefix) as o, q}<span class={PART[o.k]}>{o.t}</span>{q < 3 ? '.' : ''}{/each}</code>
        <span class="text-ink-2 max-sm:col-start-2">red <code>{lk.dstNet}</code></span>
      </div>
      <p class={['mt-1 mx-0 mb-0 font-bold text-[14.5px]', lk.same ? 'text-ok-ink' : 'text-bad-ink']}>{lk.same ? 'Las dos redes coinciden: misma red.' : 'Las redes no coinciden: es otra red.'}</p>
    </div>
  {:else if groups.length}
    <div class="flex flex-wrap gap-x-4 gap-y-1 items-center m-0 text-[14px] text-ink-2">
      <span class="text-[13px] text-mute">Redes según cada equipo</span>
      {#each groups as g (g.k)}<span class="inline-flex gap-2 items-center" data-net={g.k}><i class={['w-3 h-3 rounded-[3px]', NETBG[g.c] ?? 'bg-mute']} aria-hidden="true"></i><code class="text-[13px]">{g.k}</code> {g.names.join(', ')}</span>{/each}
    </div>
  {:else}
    <p class="flex flex-wrap gap-x-4 gap-y-1 items-center m-0 text-[13px] text-mute">Ningún equipo tiene IP todavía.</p>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-ip > *|.coach'}>
  <svg viewBox="0 0 1000 560" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[760px] max-sm:h-auto max-sm:aspect-[1000/560]" role="group" aria-label="Red del aula: equipos conectados a un switch">
    <defs>
      <filter id="ish" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#if R && S.internet}
      <path d="M{R.x} {R.y}L{INET.x} {INET.y}" class="fill-none stroke-cable-2 stroke-[3.5]" stroke-linecap="round" stroke-dasharray="8 6" />
    {/if}
    {#each S.hosts as h (h.id)}<path d="M{h.x} {h.y}L{SW.x} {SW.y}" class="fill-none stroke-signal stroke-[3.5]" stroke-linecap="round" />{/each}

    {#if S.internet}
      <g data-inet>
        <path d="M{INET.x - 70} {INET.y + 26}h128a30 30 0 0 0 0-60 42 42 0 0 0-78-14 32 32 0 0 0-50 74z" class={CLOUD[IP.mark.inet ?? ''] ?? 'fill-sheet stroke-line-2 stroke-[1.5]'} />
        <text x={INET.x - 6} y={INET.y + 2} class="font-display font-bold text-[16px] fill-ink" text-anchor="middle">Internet</text>
        <text x={INET.x - 6} y={INET.y + 46} class="font-mono text-[11.5px] fill-ink-2" text-anchor="middle">{WAN[0].name}, {WAN[0].ip}</text>
      </g>
    {/if}

    <g aria-hidden="true">
      <rect x={SW.x - 90} y={SW.y - 24} width="180" height="48" rx="9" class="fill-hw-body" filter="url(#ish)" />
      {#each Array(8) as _, i}<rect x={SW.x - 76 + i * 19} y={SW.y - 4} width="13" height="9" rx="2" class={['stroke-hw-dim', i < S.hosts.length ? 'fill-led' : 'fill-hw-port']} />{/each}
      <text x={SW.x - 76} y={SW.y - 10} class="font-mono text-[10px] font-semibold fill-code-ink tracking-[0.03em]">SWITCH DEL AULA</text>
    </g>

    {#each S.hosts as h (h.id)}
      {@const k = netKey(h)}
      {@const mk = IP.mark[h.id]}
      <g
        class="group cursor-pointer focus-visible:outline-none"
        data-host={h.id}
        role="button"
        tabindex="0"
        aria-label={`${h.name}, ${h.ip ? h.ip + '/' + h.prefix : 'sin IP'}`}
        onclick={() => pick(h.id)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(h.id)}
      >
        <rect x={h.x - CW / 2} y={h.y - CH / 2} width={CW} height={CH} rx="11" class="bx" filter="url(#ish)" />
        <rect x={h.x - CW / 2} y={h.y - CH / 2} width="9" height={CH} rx="4" class="nb" />
        <rect x={h.x - CW / 2 + 18} y={h.y - 18} width="36" height="36" rx="8" class="tile" />
        <g class="gl">{@html glyph(h.kind === 'pc' ? 'pc' : h.kind === 'printer' ? 'printer' : h.kind === 'router' ? 'router' : 'server', h.x - CW / 2 + 36, h.y)}</g>
        <text x={h.x - CW / 2 + 64} y={h.y - 13} class="dn">{h.name}</text>
        <text x={h.x - CW / 2 + 64} y={h.y + 6} class="di" class:no={!isIp(h.ip)}>{h.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</text>
        <text x={h.x - CW / 2 + 64} y={h.y + 23} class="dg">{h.kind === 'router' ? 'gateway del aula' : h.gw ? `gateway ${h.gw}` : 'sin gateway'}</text>
      </g>
    {/each}
    <g id="pk-ip"></g>
  </svg>
</div>

<div class="cap" aria-live="polite">
  <span class="n">{IP.capN}</span>
  <p>{@html IP.cap || 'Usa <b>Pruébalo tú</b> para hacer un ping. Pulsa un equipo para ver su configuración.'}</p>
</div>

<style>
  .top { padding: 8px 12px; border-bottom: 1px solid var(--line); background: var(--sheet-2); min-height: 56px; }
  .nets { display: flex; flex-wrap: wrap; gap: 4px 16px; align-items: center; margin: 0; font-size: 14px; color: var(--ink-2); }
  .nl { font-size: 13px; color: var(--mute); }
  .ng { display: inline-flex; gap: 8px; align-items: center; }
  .ng i { width: 12px; height: 12px; border-radius: 3px; background: var(--mute); }
  .ng code { font-size: 13px; }
  .ng.l3 i { background: var(--l3); }
  .ng.l4 i { background: var(--l4); }
  .ng.l7 i { background: var(--l7); }
  .ng.l1 i { background: var(--l1); }
  .ng.l8 i { background: var(--l8); }
  .look { border-left: 4px solid var(--bad); padding-left: 12px; }
  .look.same { border-color: var(--ok); }
  .lt { margin: 0 0 4px; font-size: 14.5px; }
  .rows { display: grid; grid-template-columns: auto auto 1fr; gap: 2px 12px; align-items: baseline; font-size: 14px; }
  .rl { color: var(--mute); font-size: 13px; }
  .ipx { font-size: 15px; background: none; padding: 0; }
  .ipx .n { background: var(--ok-t); color: var(--ok-ink); font-weight: 700; border-radius: 4px; padding: 0 2px; }
  .ipx .np { color: var(--ok-ink); font-weight: 700; text-decoration: underline dashed; text-underline-offset: 3px; }
  .rn { color: var(--ink-2); }
  .vd { margin: 4px 0 0; font-weight: 700; font-size: 14.5px; color: var(--bad-ink); }
  .look.same .vd { color: var(--ok-ink); }
  svg.ipmap { flex: 1; min-height: 0; width: 100%; display: block; user-select: none; }
  .cb { stroke: var(--signal); stroke-width: 3.5; stroke-linecap: round; fill: none; }
  .cb.wan { stroke: var(--cable-2); stroke-dasharray: 8 6; }
  .cl { fill: var(--sheet); stroke: var(--line-2); stroke-width: 1.5; }
  .inet.in .cl { stroke: var(--acc); stroke-width: 3; }
  .inet.ok .cl { stroke: var(--ok); stroke-width: 3; fill: var(--ok-t); }
  .inet.bad .cl { stroke: var(--bad); stroke-width: 3; fill: var(--bad-t); }
  .cn { font-family: var(--fd); font-weight: 700; font-size: 16px; fill: var(--ink); text-anchor: middle; }
  .cs { font-family: var(--fm); font-size: 11.5px; fill: var(--ink-2); text-anchor: middle; }
  .swb { fill: var(--hw-body); }
  .led { fill: var(--hw-port); stroke: var(--hw-dim); }
  .led.on { fill: var(--led); }
  .swn { font-family: var(--fm); font-size: 10px; font-weight: 600; fill: var(--code-ink); letter-spacing: 0.03em; }
  .dv { cursor: pointer; }
  .dv:focus-visible { outline: none; }
  .dv:focus-visible .bx { stroke: var(--acc); stroke-width: 3; }
  .bx { fill: var(--sheet); stroke: var(--line-2); stroke-width: 1.4; transition: stroke 0.2s, fill 0.2s; }
  .nb { fill: var(--cable-2); }
  .dv.l3 .nb { fill: var(--l3); }
  .dv.l4 .nb { fill: var(--l4); }
  .dv.l7 .nb { fill: var(--l7); }
  .dv.l1 .nb { fill: var(--l1); }
  .dv.l8 .nb { fill: var(--l8); }
  .tile { fill: var(--paper-2); }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .dn { font-family: var(--fd); font-weight: 700; font-size: 15px; fill: var(--ink); }
  .di { font-family: var(--fm); font-size: 13px; font-weight: 600; fill: var(--ink); }
  .di.no { fill: var(--bad-ink); }
  .dg { font-family: var(--fm); font-size: 11px; fill: var(--mute); }
  .dv:hover .bx { stroke: var(--ink-2); }
  .dv.sel .bx { stroke: var(--acc); stroke-width: 3; }
  .dv.in .bx { stroke: var(--acc); stroke-width: 3; fill: var(--acc-t); }
  .dv.ok .bx { stroke: var(--ok); stroke-width: 3; fill: var(--ok-t); }
  .dv.warn .bx { stroke: var(--warn); stroke-width: 3; fill: var(--warn-t); }
  .dv.bad .bx { stroke: var(--bad); stroke-width: 3; fill: var(--bad-t); }
  :global(#pk-ip .pkt rect:first-child) { fill: var(--ink); }
  :global(#pk-ip .pkt path) { stroke: var(--paper); }
  :global(#pk-ip .pkt.rep rect:first-child) { fill: var(--ok); }
  :global(#pk-ip .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-ip .pkt.rep .lb rect) { fill: var(--ok-ink); }
  :global(#pk-ip .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
  .cap { display: flex; gap: 12px; align-items: flex-start; padding: 8px 16px; border-top: 1px solid var(--line); background: var(--sheet-2); min-height: 62px; }
  .cap .n { flex: none; width: 28px; height: 28px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 14px; }
  .cap p { margin: 0; font-size: 15.5px; line-height: 1.45; color: var(--ink-2); }
  .pan { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  @media (max-width: 40rem) {
    .pan { flex: none; overflow-x: auto; overscroll-behavior-x: contain; }
    .pan > svg.ipmap { flex: none; min-width: 760px; height: auto; aspect-ratio: 1000 / 560; }
    .rows { grid-template-columns: auto 1fr; }
    .rn { grid-column: 2; }
  }
</style>
