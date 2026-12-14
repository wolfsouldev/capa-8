<script lang="ts">
  import { pan } from '../../kit/pan';
  import { NL, nev } from './store.svelte';
  import { CAP, MARK } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { connect, disconnect, removeDev, addDev, isEnd, dev as getDev, KIND_NAME, type Kind, type Dev } from '../../engine/net';
  import { glyph } from '../../kit/diagram';

  const W = 1000,
    H = 560;
  let svg: SVGSVGElement;

  const S = $derived(NL.S);
  const end = (d: Dev) => isEnd(d.kind);
  const cardW = (d: Dev) => (end(d) ? 128 : 150);
  const cardH = (d: Dev) => (end(d) ? (NL.showMac ? 62 : 52) : 50);

  function pt(e: PointerEvent) {
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const r = p.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: r.x, y: r.y };
  }

  let drag: { id: string; dx: number; dy: number; sx: number; sy: number; moved: boolean } | null = null;
  function down(e: PointerEvent, d: Dev) {
    if (NL.tool !== 'sel') return;
    const p = pt(e);
    drag = { id: d.id, dx: d.x - p.x, dy: d.y - p.y, sx: p.x, sy: p.y, moved: false };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }
  function moveP(e: PointerEvent) {
    if (!drag || NL.busy) return;
    const p = pt(e);
    if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 5) return;
    drag.moved = true;
    const d = getDev(NL.S, drag.id);
    if (!d) return;
    d.x = Math.round(Math.min(W - 80, Math.max(80, p.x + drag.dx)));
    d.y = Math.round(Math.min(H - 60, Math.max(50, p.y + drag.dy)));
  }
  function up(d: Dev) {
    const moved = drag?.moved;
    drag = null;
    if (!moved) clickDev(d);
  }

  function clickDev(d: Dev) {
    if (NL.tool === 'cable') {
      if (!NL.pick) {
        NL.pick = d.id;
        return;
      }
      if (NL.pick === d.id) {
        NL.pick = null;
        return;
      }
      const r = connect(NL.S, NL.pick, d.id);
      if (r.ok) {
        const a = getDev(NL.S, NL.pick)!;
        toast(`Cable conectado: ${a.name} (puerto ${r.link.a.port}) ↔ ${d.name} (puerto ${r.link.b.port}).`);
        nev.add('cable');
      } else {
        toast(r.why, 'e');
        nev.add('cable-fail');
      }
      NL.pick = null;
      return;
    }
    if (NL.tool === 'del') {
      if (UI.mode !== 'libre') return toast('En este escenario solo puedes quitar cables. En el modo libre también equipos.', 'e');
      removeDev(NL.S, d.id);
      if (NL.sel?.id === d.id) NL.sel = null;
      return;
    }
    NL.sel = { k: 'dev', id: d.id };
    nev.add('insp-' + d.name);
    UI.side = 'ficha';
  }
  function clickLink(id: string) {
    if (NL.tool === 'del') {
      disconnect(NL.S, id);
      nev.add('uncable');
      if (NL.sel?.id === id) NL.sel = null;
      return;
    }
    if (NL.tool !== 'sel') return;
    NL.sel = { k: 'link', id };
    UI.side = 'ficha';
  }

  function addKind(k: Kind) {
    const n = NL.S.devs.filter((d) => d.kind === k).length + 1;
    const base = k === 'pc' ? 'PC-' : k === 'switch' ? 'Switch-' : k === 'hub' ? 'Hub-' : k === 'server' ? 'Servidor-' : 'Impresora-';
    let name = base + n,
      i = n;
    while (NL.S.devs.some((d) => d.name === name)) name = base + ++i;
    // busca un hueco libre en una rejilla
    for (let y = 90; y < H - 60; y += 110)
      for (let x = 110; x < W - 80; x += 170)
        if (!NL.S.devs.some((d) => Math.abs(d.x - x) < 140 && Math.abs(d.y - y) < 80)) {
          const d = addDev(NL.S, k, name, x, y);
          NL.sel = { k: 'dev', id: d.id };
          UI.side = 'ficha';
          return;
        }
    toast('No queda sitio en el laboratorio. Mueve o quita algún equipo.', 'e');
  }

  function mid(a: Dev, b: Dev) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  function portPos(d: Dev, o: Dev) {
    const dx = o.x - d.x,
      dy = o.y - d.y,
      L = Math.hypot(dx, dy) || 1;
    const r = end(d) ? 46 : 58;
    return { x: d.x + (dx / L) * r, y: d.y + (dy / L) * r * 0.78 };
  }
  const tableRows = (id: string) => Object.entries(NL.S.tables[id] || {}).sort((a, b) => a[1].port - b[1].port);
  const nameByMac = (mac: string) => NL.S.devs.find((d) => d.mac === mac)?.name ?? '?';
  const tablePos = (d: Dev) => {
    const rows = Math.max(1, tableRows(d.id).length);
    const h = 34 + rows * 20;
    const below = d.y + 30 + h < H - 8;
    return { x: Math.min(W - 212, Math.max(8, d.x - 102)), y: below ? d.y + 34 : d.y - 34 - h, h };
  };
  const tools = [
    { id: 'sel', label: 'Mover y ver', key: 'M' },
    { id: 'cable', label: 'Cable', key: 'C' },
    { id: 'del', label: 'Quitar', key: 'Q' },
  ] as const;

  // caja del equipo: la marca del envío manda sobre la selección; «elegido para el cable» deja además el trazo a rayas
  const MK: Record<string, string> = {
    ok: 'stroke-ok stroke-3 fill-ok-t',
    ign: 'stroke-cable-warm stroke-[2.5] fill-key-t',
    bad: 'stroke-bad stroke-3 fill-bad-t',
  };
  const box = (d: Dev, mk: string | undefined) =>
    (mk && MK[mk]) || [NL.pick === d.id ? 'stroke-l2 stroke-4' : NL.sel?.id === d.id ? 'stroke-acc stroke-3' : 'stroke-line-2 stroke-[1.4]', 'fill-sheet'];
  const swBox = (d: Dev) => [
    d.kind === 'hub' ? 'fill-hw-edge' : 'fill-hw-body',
    NL.pick === d.id ? 'stroke-l2 stroke-4' : NL.sel?.id === d.id ? 'stroke-acc stroke-3' : 'stroke-hw-body stroke-2',
  ];
  const cable = (sel: boolean, bad: boolean) => [
    'stroke-[3.5] group-hover:stroke-5',
    bad ? 'stroke-bad' : sel ? 'stroke-acc' : 'stroke-signal',
    sel && 'stroke-5',
    NL.tool === 'del' && 'group-hover:stroke-bad',
  ];
  const SEG = 'flex gap-0.5 bg-paper-2 p-1 rounded-full items-center';
  const SEGB = 'flex items-center gap-2 border-none py-1 px-3 rounded-full font-display font-bold text-[14px] text-ink-2 cursor-pointer whitespace-nowrap';
  const TOOL = `${SEGB} bg-transparent [&.on]:bg-ink [&.on]:text-paper`;
  const MONO9 = 'font-mono text-[9.5px] font-semibold fill-acc-d tracking-[0.03em]';
  const MTM = 'font-mono text-[11px] fill-ink';
</script>

<div class="flex flex-wrap items-center gap-x-3 gap-y-2 py-2 px-3 border-b border-line bg-sheet-2">
  <div class={SEG} role="toolbar" aria-label="Herramientas">
    {#each tools as t}
      <button class={TOOL} class:on={NL.tool === t.id} data-tool={t.id} onclick={() => { NL.tool = t.id; NL.pick = null; }}>
        <svg class="w-[15px] h-[15px] fill-none stroke-current stroke-2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
          {#if t.id === 'sel'}<path d="M5 3l13 8-6 1.5L9 19z" />
          {:else if t.id === 'cable'}<path d="M4 18c5 0 4-12 9-12 3 0 3 3 7 3" /><circle cx="4" cy="18" r="2" /><circle cx="20" cy="9" r="2" />
          {:else}<path d="M6 6l12 12M18 6L6 18" />{/if}
        </svg>
        {t.label}
      </button>
    {/each}
  </div>
  {#if UI.mode === 'libre'}
    <div class={SEG} aria-label="Añadir equipos">
      <span class="font-body text-[11px] text-mute px-2">Añadir</span>
      {#each ['pc', 'switch', 'hub', 'server'] as k}
        <button class="{SEGB} bg-sheet hover:bg-ink hover:text-paper" onclick={() => addKind(k as Kind)} data-add={k}>＋ {KIND_NAME[k as Kind]}</button>
      {/each}
    </div>
  {/if}
  <span class="text-[13.5px] text-mute">
    {#if NL.tool === 'cable'}{NL.pick ? `Ahora pulsa el otro extremo del cable.` : 'Pulsa el primer equipo del cable.'}
    {:else if NL.tool === 'del'}Pulsa un cable{UI.mode === 'libre' ? ' o un equipo' : ''} para quitarlo.
    {:else}Arrastra los equipos para moverlos. Púlsalos para ver su ficha.{/if}
  </span>
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-net > *|.coach'}>
<svg bind:this={svg} viewBox="0 0 {W} {H}" class="flex-1 min-h-0 w-full block touch-none select-none max-sm:flex-none max-sm:min-w-[760px] max-sm:h-auto max-sm:aspect-[1000/560] max-sm:touch-pan-x max-sm:touch-pan-y" class:cabling={NL.tool === 'cable'} class:deleting={NL.tool === 'del'} onpointermove={moveP} role="application" aria-label="Laboratorio de red">
  <defs>
    <filter id="nsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
  </defs>
  <!-- cables (la guía señala .lnk.bad) -->
  {#each S.links as l (l.id)}
    {@const a = getDev(S, l.a.dev)}
    {@const b = getDev(S, l.b.dev)}
    {#if a && b}
      {@const m = mid(a, b)}
      {@const bad = l.broken && l.seen}
      <g class="lnk group cursor-pointer" class:sel={NL.sel?.id === l.id} class:bad role="button" tabindex="-1" data-link={l.id} onclick={() => clickLink(l.id)} onkeydown={() => {}}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} class="stroke-transparent stroke-[18]" />
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} class={cable(NL.sel?.id === l.id, bad)} stroke-linecap="round" stroke-dasharray={bad ? '7 6' : undefined} />
        {#if bad}<path d="M{m.x - 8} {m.y - 8}l16 16m0-16l-16 16" class="stroke-bad stroke-[3.5]" stroke-linecap="round" />{/if}
        {#each [[a, b, l.a.port], [b, a, l.b.port]] as [d, o, p]}
          {#if !end(d as Dev)}
            {@const q = portPos(d as Dev, o as Dev)}
            <circle cx={q.x} cy={q.y} r="9" class="fill-sheet stroke-cable-2" /><text x={q.x} y={q.y + 3.5} class="font-mono text-[10px] font-semibold fill-ink" text-anchor="middle">{p}</text>
          {/if}
        {/each}
      </g>
    {/if}
  {/each}

  <!-- equipos -->
  {#each S.devs as d (d.id)}
    {@const w = cardW(d)}
    {@const h = cardH(d)}
    {@const mk = MARK.dev[d.id]}
    <g
      class="cursor-grab in-[.cabling]:cursor-pointer in-[.deleting]:cursor-pointer max-sm:touch-none"
      data-dev={d.name}
      role="button"
      tabindex="0"
      aria-label={d.name}
      onpointerdown={(e) => down(e, d)}
      onpointerup={() => up(d)}
      onkeydown={(e) => e.key === 'Enter' && clickDev(d)}
    >
      <title>{d.name}{NL.showMac ? ', ' + d.mac : ''}</title>
      {#if end(d)}
        <rect x={d.x - w / 2} y={d.y - h / 2} width={w} height={h} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(d, mk)]} stroke-dasharray={NL.pick === d.id ? '6 4' : undefined} filter="url(#nsh)" />
        <rect x={d.x - w / 2 + 8} y={d.y - 18} width="36" height="36" rx="8" class="fill-paper-2" />
        <g class="gl">{@html glyph(d.kind === 'printer' ? 'printer' : d.kind, d.x - w / 2 + 26, d.y)}</g>
        <text x={d.x - w / 2 + 52} y={d.y - (NL.showMac ? 6 : 0) + 4} class="font-display font-bold text-[14.5px] fill-ink">{d.name}</text>
        {#if NL.showMac}<text x={d.x - w / 2 + 52} y={d.y + 13} class="font-mono text-[10.5px] fill-mute">…{d.mac.slice(-5)}</text>{/if}
      {:else}
        <rect x={d.x - w / 2} y={d.y - h / 2} width={w} height={h} rx="9" class={swBox(d)} stroke-dasharray={NL.pick === d.id ? '6 4' : undefined} filter="url(#nsh)" />
        {#each Array(8) as _, i}
          {@const on = S.links.some((l) => (l.a.dev === d.id && l.a.port === i + 1) || (l.b.dev === d.id && l.b.port === i + 1))}
          <rect x={d.x - w / 2 + 12 + i * 16} y={d.y - 4} width="11" height="9" rx="2" class={['stroke-hw-dim', !on ? 'fill-hw-port' : d.kind === 'hub' ? 'fill-l2' : 'fill-led']} />
        {/each}
        <text x={d.x - w / 2 + 12} y={d.y - 10} class="font-mono text-[10px] font-semibold fill-code-ink tracking-[0.03em]">{d.name.toUpperCase()}</text>
        <text x={d.x + w / 2 - 10} y={d.y + 20} class="font-mono text-[8.5px] fill-hw-text-2 tracking-[0.03em]" text-anchor="end">{d.kind === 'hub' ? 'HUB' : 'SWITCH'}</text>
      {/if}
      {#if mk === 'ok'}<g>{@html `<circle cx="${d.x + w / 2 - 4}" cy="${d.y - h / 2 + 2}" r="11" fill="#2e9e6a"/><path d="M${d.x + w / 2 - 9} ${d.y - h / 2 + 2}l4 4 6-7" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>`}</g>{/if}
      {#if mk === 'ign'}<g><rect x={d.x - 38} y={d.y + h / 2 + 4} width="76" height="17" rx="8.5" fill="#8a6a1c" /><text x={d.x} y={d.y + h / 2 + 16} class="font-mono text-[10px] fill-on-color" text-anchor="middle">la ignora</text></g>{/if}
    </g>
  {/each}

  <!-- tablas MAC -->
  {#if NL.showMac}
    {#each S.devs.filter((d) => d.kind === 'switch') as d (d.id)}
      {@const p = tablePos(d)}
      {@const rows = tableRows(d.id)}
      <g data-table={d.name}>
        <rect x={p.x} y={p.y} width="204" height={p.h} rx="8" class="fill-sheet stroke-acc stroke-[1.5]" />
        <text x={p.x + 10} y={p.y + 16} class={MONO9}>TABLA MAC · {d.name}</text>
        <text x={p.x + 194} y={p.y + 16} class={MONO9} text-anchor="end">PUERTO</text>
        {#if !rows.length}<text x={p.x + 10} y={p.y + 38} class="font-body text-[12px] fill-mute italic">vacía: aún no ha aprendido nada</text>{/if}
        {#each rows as [mac, e], i}
          <rect x={p.x + 4} y={p.y + 24 + i * 20} width="196" height="19" rx="4" class="fill-acc-t" class:flash={MARK.flash === d.id + '|' + mac} />
          <text x={p.x + 10} y={p.y + 38 + i * 20} class={MTM}>{mac.slice(-8)} <tspan class="font-display font-bold fill-acc-d">{nameByMac(mac)}</tspan></text>
          <text x={p.x + 194} y={p.y + 38 + i * 20} class={MTM} text-anchor="end">{e.port}</text>
        {/each}
      </g>
    {/each}
  {/if}
  <g id="pk-net"></g>
</svg>
</div>

<div class="cap" aria-live="polite">
  <span class="n">{CAP.n}</span>
  <p>{@html CAP.t || (S.devs.length ? 'Usa <b>Pruébalo tú</b> para enviar una trama y ver por dónde viaja.' : 'El laboratorio está vacío. Añade equipos desde la barra de arriba.')}</p>
</div>

<style>
  .tb { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 8px 12px; border-bottom: 1px solid var(--line); background: var(--sheet-2); }
  .seg { display: flex; gap: 2px; background: var(--paper-2); padding: 4px; border-radius: 999px; align-items: center; }
  .seg button { display: flex; align-items: center; gap: 8px; border: none; background: none; padding: 4px 12px; border-radius: 999px; font-family: var(--fd); font-weight: 700; font-size: 14px; color: var(--ink-2); cursor: pointer; white-space: nowrap; }
  .seg button svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .seg button.on { background: var(--ink); color: var(--paper); }
  .seg.add span { font-family: var(--fb); font-size: 11px; color: var(--mute); padding: 0 8px 0 8px; }
  .seg.add button { background: var(--sheet); }
  .seg.add button:hover { background: var(--ink); color: var(--paper); }
  .hint { font-size: 13.5px; color: var(--mute); }
  svg.net { flex: 1; min-height: 0; width: 100%; display: block; touch-action: none; user-select: none; }
  .lnk { cursor: pointer; }
  .hit { stroke: transparent; stroke-width: 18; }
  .cb { stroke: var(--signal); stroke-width: 3.5; stroke-linecap: round; }
  .lnk:hover .cb { stroke-width: 5; }
  .lnk.sel .cb { stroke: var(--acc); stroke-width: 5; }
  .lnk.bad .cb { stroke: var(--bad); stroke-dasharray: 7 6; }
  .cx { stroke: var(--bad); stroke-width: 3.5; stroke-linecap: round; }
  .deleting .lnk:hover .cb { stroke: var(--bad); }
  .pn { fill: var(--sheet); stroke: var(--cable-2); }
  .pnt { font-family: var(--fm); font-size: 10px; font-weight: 600; fill: var(--ink); text-anchor: middle; }
  .dv { cursor: grab; }
  .cabling .dv, .deleting .dv { cursor: pointer; }
  .bx { fill: var(--sheet); stroke: var(--line-2); stroke-width: 1.4; transition: stroke 0.2s, fill 0.2s; }
  .tile { fill: var(--paper-2); }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .dn { font-family: var(--fd); font-weight: 700; font-size: 14.5px; fill: var(--ink); }
  .dm { font-family: var(--fm); font-size: 10.5px; fill: var(--mute); }
  .sw { fill: var(--hw-body); stroke: var(--hw-body); stroke-width: 2; }
  .hub .sw { fill: var(--hw-edge); }
  .led { fill: var(--hw-port); stroke: var(--hw-dim); }
  .led.on { fill: var(--led); }
  .hub .led.on { fill: var(--l2); }
  .swn { font-family: var(--fm); font-size: 10px; font-weight: 600; fill: var(--code-ink); letter-spacing: 0.03em; }
  .swk { font-family: var(--fm); font-size: 8.5px; fill: var(--hw-text-2); text-anchor: end; letter-spacing: 0.03em; }
  .dv.sel .bx, .dv.sel .sw { stroke: var(--acc); stroke-width: 3; }
  .dv.pick .bx, .dv.pick .sw { stroke: var(--l2); stroke-width: 4; stroke-dasharray: 6 4; }
  .dv.ok .bx { stroke: var(--ok); stroke-width: 3; fill: var(--ok-t); }
  .dv.ign .bx { stroke: var(--cable-warm); stroke-width: 2.5; fill: var(--key-t); }
  .dv.bad .bx { stroke: var(--bad); stroke-width: 3; fill: var(--bad-t); }
  .igt { font-family: var(--fm); font-size: 10px; fill: var(--on-color); text-anchor: middle; }
  .mtb { fill: var(--sheet); stroke: var(--acc); stroke-width: 1.5; }
  .mth { font-family: var(--fm); font-size: 9.5px; font-weight: 600; fill: var(--acc-d); letter-spacing: 0.03em; }
  .mth.r, .mtm.r { text-anchor: end; }
  .mte { font-family: var(--fb); font-size: 12px; fill: var(--mute); font-style: italic; }
  .mtr { fill: var(--acc-t); }
  .mtm { font-family: var(--fm); font-size: 11px; fill: var(--ink); }
  .mtn { font-family: var(--fd); font-weight: 700; fill: var(--acc-d); }
  .flash .mtr { animation: fl 1.2s ease-out; }
  @keyframes fl { 0% { fill: var(--l2); } 100% { fill: var(--acc-t); } }
  :global(#pk-net .burst) { fill: none; stroke-width: 3; animation: bst 0.85s ease-out forwards; }
  :global(#pk-net .burst.ok) { stroke: var(--ok); }
  :global(#pk-net .burst.in) { stroke: var(--acc); }
  :global(#pk-net .burst.bad) { stroke: var(--bad); }
  :global(#pk-net .xm) { stroke: var(--bad); stroke-width: 4; stroke-linecap: round; }
  @keyframes bst { to { r: 34; opacity: 0; } }
  .cap { display: flex; gap: 12px; align-items: flex-start; padding: 8px 16px; border-top: 1px solid var(--line); background: var(--sheet-2); min-height: 62px; }
  .cap .n { flex: none; width: 28px; height: 28px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 14px; }
  .cap p { margin: 0; font-size: 15.5px; line-height: 1.45; color: var(--ink-2); }
  .pan { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  @media (max-width: 40rem) {
    .pan { flex: none; overflow-x: auto; overscroll-behavior-x: contain; }
    .pan > svg.net { flex: none; min-width: 760px; height: auto; aspect-ratio: 1000 / 560; }
    .pan > svg.net { touch-action: pan-x pan-y; }
    .net .dv { touch-action: none; }
  }
</style>
