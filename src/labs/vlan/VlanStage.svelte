<script lang="ts">
  import { pan } from '../../kit/pan';
  import { V, ev, ids, isU, isT, pn, TL, type Dev } from '../../modules/vlan/engine.svelte';
  import { VS, color, PX, PY, up, BP, CT, CB, CH_, edgeY, layoutRow, CAB, N, nextBeat } from './state.svelte';
  import { UI } from '../shell/ui.svelte';

  const S = $derived(V.S);
  const devs = $derived(Object.keys(S.dev).map(Number).sort((a, b) => a - b));
  const trunc = (s: string, n: number) => {
    n = Math.max(3, Math.floor(n));
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };
  function devSum(d: Dev) {
    if (d.type === 'pc') return 'sin etiqueta';
    const t = d.tags.filter((x) => x !== d.nat),
      tl = t.length > 4 ? t.slice(0, 3).join(',') + ' +' + (t.length - 3) : t.join(',');
    return (d.nat != null ? 'nativa ' + d.nat + (t.length ? ', ' : '') : '') + (t.length ? 'tag ' + tl : '');
  }
  const rows = $derived.by(() => {
    const out: { p: number; cx: number; y: number; w: number; pts: { x: number; y: number }[]; top: boolean }[] = [];
    for (const [list, top] of [[devs.filter(up), true], [devs.filter((p) => !up(p)), false]] as const) {
      const { w, xs } = layoutRow(list.map(PX));
      list.forEach((p, i) => {
        const cx = xs[i],
          ay = top ? CT + CH_ : CB,
          x = PX(p),
          ey = edgeY(p);
        const lane = top ? 118 + (i % 8) * 13 : 366 + (i % 6) * 8;
        const pts = Math.abs(cx - x) < 1 ? [{ x: cx, y: ay }, { x, y: ey }] : [{ x: cx, y: ay }, { x: cx, y: lane }, { x, y: lane }, { x, y: ey }];
        out.push({ p, cx, y: top ? CT : CB, w, pts, top });
      });
    }
    return out;
  });
  $effect(() => {
    for (const k of Object.keys(CAB)) delete CAB[+k];
    for (const r of rows) CAB[r.p] = r.pts;
  });
  const pathD = (pts: { x: number; y: number }[]) => 'M' + pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L');
  const col = $derived(VS.hl != null ? color(VS.hl) : null);
  function cableStyle(p: number) {
    if (VS.hl == null) return '';
    if (isU(VS.hl, p)) return `stroke:${col};stroke-width:3.5`;
    if (isT(VS.hl, p)) return `stroke:${col};stroke-width:3.5;stroke-dasharray:8 5`;
    return 'opacity:.35';
  }
  function pick(p: number) {
    VS.sel = p;
    if (S.dev[p]) ev.add('insp-' + p);
    UI.side = 'ficha';
  }
  function setHl(v: number | null) {
    VS.hl = v;
    if (v != null) ev.add('hl-' + v);
  }
  const chip = 'chip flex-none cursor-pointer';
  const chipOn = 'border-acc bg-acc-t shadow-[0_0_0_1px_var(--acc)]';
  const ports = Array.from({ length: N }, (_, i) => i + 1);
</script>

<div class="absolute top-2.5 right-3 z-5 flex items-center gap-3 px-3 py-1 rounded-[10px] border border-line bg-sheet text-[12px] max-[1240px]:hidden" aria-hidden="true">
  <span class="inline-flex items-center gap-2 whitespace-nowrap"><svg width="44" height="20" viewBox="-30 -10 44 20"><path d="M-14 -7 h-14 a3 3 0 0 0 -3 3 v8 a3 3 0 0 0 3 3 h14 z" fill="#2b59c3" /><rect x="-13" y="-8" width="24" height="16" rx="4" fill="#2b59c3" stroke="#fff" stroke-width="1.4" /></svg>Con etiqueta</span>
  <span class="inline-flex items-center gap-2 whitespace-nowrap"><svg width="28" height="20" viewBox="-14 -10 28 20"><rect x="-12" y="-8" width="24" height="16" rx="4" fill="#9aa1ab" /><path d="M-10 -6 L0 1 L10 -6" fill="none" stroke="#fff" stroke-width="1.2" /></svg>Sin etiqueta</span>
  <span class="inline-flex items-center gap-2 whitespace-nowrap"><svg width="22" height="18"><rect x="2" y="2" width="18" height="14" rx="3" fill="#2b59c3" /></svg>Puerto U</span>
  <span class="inline-flex items-center gap-2 whitespace-nowrap"><svg width="22" height="18"><rect x="2" y="2" width="18" height="14" rx="3" fill="#262c38" stroke="#2b59c3" stroke-width="2" stroke-dasharray="4 2" /></svg>Puerto T</span>
</div>

<div class="cap flex items-start gap-2 px-3 py-2 rounded-[10px] border border-l-4 border-line border-l-l2 bg-sheet shadow-sheet">
  <span class="grid flex-none size-6 place-items-center rounded-full bg-ink text-paper font-display font-extrabold text-[12.5px]">{VS.cap.n}</span>
  <p class="flex-1 mt-px mb-0 text-[14.5px] leading-[1.4] text-ink-2">{@html VS.cap.t || (UI.mode === 'aprender' ? 'Sigue la <b>guía</b>. Pulsa <b>Enviar</b> en <b>Pruébalo tú</b> para mandar un broadcast y ver qué hace el switch.' : 'Pulsa un puerto o equipo para ver su ficha. Con <b>Enviar</b> mandas un broadcast desde el equipo elegido.')}</p>
  {#if VS.wait}<button class="btn pri sm self-center" onclick={nextBeat}>Siguiente ▸</button>{/if}
</div>

<div class="pan flex flex-1 flex-col min-h-0 max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-vlan > *|.coach'}>
<svg id="topo" class="block flex-1 w-full min-h-0 mt-11 mb-13 max-sm:flex-none max-sm:min-w-[820px] max-sm:h-auto max-sm:aspect-[1000/500] max-sm:m-0" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Switch de 28 puertos con los equipos conectados">
  <defs><filter id="vsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#3c2d14" flood-opacity=".14" /></filter></defs>
  <polygon points="100,250 128,228 928,228 900,250" class="fill-hw-top" />
  <polygon points="900,250 928,228 928,334 900,356" class="fill-hw-side" />
  <rect x="100" y="250" width="800" height="106" rx="4" class="fill-hw-body" />
  <text x="176" y="243" class="fill-hw-text font-mono font-semibold text-[11px] tracking-[0.03em]">CAPA8 SG-28  802.1Q</text>
  <text x="700" y="243" class="fill-hw-text-2 font-mono font-medium text-[9.5px] tracking-[0.03em]" text-anchor="end">COBRE 1 A 24</text>
  <text x="815" y="243" class="fill-hw-text-2 font-mono font-medium text-[9.5px] tracking-[0.03em]" text-anchor="middle">SFP 25 A 28</text>
  <circle cx="878" cy="266" r="3" class="fill-led" />
  <line x1="150" y1={BP} x2="840" y2={BP} class="stroke-hw-bus stroke-2 [stroke-dasharray:4_6]" />
  {#each ports as p}
    {@const u = VS.hl != null && isU(VS.hl, p)}
    {@const t = VS.hl != null && isT(VS.hl, p)}
    <g class="prt" class:sfp={p > 24} class:sel={VS.sel === p} data-sp={p} role="button" tabindex="-1" onclick={() => pick(p)} onkeydown={() => {}}>
      <title>{pn(p)}, PVID {S.ports[p]!.pvid}{S.dev[p] ? ', ' + S.dev[p].name : ''}</title>
      <rect x={PX(p) - 15} y={PY(p) - 12} width="30" height="24" rx="3" style={u ? `fill:${col};stroke:${col}` : t ? `stroke:${col};stroke-width:2.4;stroke-dasharray:4 2` : ''} />
      <text x={PX(p)} y={PY(p) + 4} text-anchor="middle" style={u ? 'fill:#fff;font-weight:600' : t ? `fill:${col};font-weight:600` : ''}>{p}</text>
      {#if S.dev[p]}<circle cx={PX(p) + 11} cy={up(p) ? PY(p) - 8 : PY(p) + 8} r="2" class="led" />{/if}
    </g>
  {/each}
  {#each rows as r (r.p)}
    <path d={pathD(r.pts)} class="cable" style={cableStyle(r.p)} />
    <circle cx={r.cx} cy={r.top ? CT + CH_ : CB} r="4" class="cdot" />
    <circle cx={PX(r.p)} cy={edgeY(r.p)} r="3" class="pdot" />
  {/each}
  {#each rows as r (r.p)}
    {@const d = S.dev[r.p]}
    {@const x = r.cx - r.w / 2}
    {@const nm = d.name.toUpperCase()}
    <g class="dcard" class:sel={VS.sel === r.p} data-sp={r.p} role="button" tabindex="0" aria-label={d.name} onclick={() => pick(r.p)} onkeydown={(e) => e.key === 'Enter' && pick(r.p)}>
      <title>{d.name}, {pn(r.p)}, {TL[d.type]}</title>
      <rect class="bx {VS.mark[r.p] || ''}" data-db={r.p} x={x} y={r.y} width={r.w} height={CH_} rx="12" filter="url(#vsh)" />
      {#if r.w >= 140}
        <rect class="tile" x={x + 10} y={r.y + 13} width="46" height="46" rx="10" />
        {@render icon(d.type, x + 33, r.y + 36)}
        <text class="dn" x={x + 66} y={r.y + 28}>{trunc(nm, (r.w - 74) / 8)}</text>
        <text class="dsub" x={x + 66} y={r.y + 45}>{trunc(TL[d.type].split(' ')[0] + ' en ' + pn(r.p), (r.w - 74) / 6)}</text>
        <text class="dmono" x={x + 66} y={r.y + 60}>{trunc(devSum(d), (r.w - 74) / 6.2)}</text>
      {:else}
        <rect class="tile" x={r.cx - 17} y={r.y + 8} width="34" height="34" rx="8" />
        {@render icon(d.type, r.cx, r.y + 25)}
        <text class="dn sm" x={r.cx} y={r.y + 60} text-anchor="middle">{trunc(nm, r.w / 6.5)}</text>
      {/if}
    </g>
  {/each}
  <g id="pk-vlan"></g>
</svg>
</div>

<div class="pill flex items-center gap-2 px-2 py-1 rounded-xl border border-line bg-sheet overflow-x-auto" id="hlbar">
  <span class="flex-none px-2 font-display font-bold text-[12px] tracking-[0.03em]">VLAN</span>
  <button class={[chip, VS.hl == null && chipOn]} data-hl="" onclick={() => setHl(null)}>Ninguna</button>
  {#each ids() as v}
    <button class={[chip, VS.hl === v && chipOn]} data-hl={v} title={S.vlans[v].name} onclick={() => setHl(v)}><i style="background:{color(v)}"></i>{v}</button>
  {/each}
</div>

{#snippet icon(t: string, x: number, y: number)}
  {#if t === 'pc'}
    <rect x={x - 12} y={y - 11} width="24" height="16" rx="2" class="ico" /><path d="M{x - 6} {y + 10}h12M{x} {y + 5}v5" class="ico" />
  {:else if t === 'server'}
    {#each [-11, -4, 3] as d}<rect x={x - 12} y={y + d} width="24" height="6.5" rx="1.5" class="ico" /><circle cx={x - 7} cy={y + d + 3.2} r="1.3" fill="#2e9e6a" />{/each}
  {:else if t === 'firewall'}
    <rect x={x - 13} y={y - 10} width="26" height="20" rx="2" class="ico" /><path d="M{x - 13} {y - 3.3}h26M{x - 13} {y + 3.3}h26M{x - 4} {y - 10}v6.7M{x + 5} {y - 3.3}v6.6M{x - 4} {y + 3.3}v6.7" class="ico" />
  {:else}
    <rect x={x - 14} y={y - 7} width="28" height="14" rx="2" class="ico" />{#each [-9, -4, 1] as d}<rect x={x + d} y={y - 2} width="3" height="4" fill="#2b59c3" />{/each}<circle cx={x + 9} cy={y} r="1.4" fill="#2e9e6a" />
  {/if}
{/snippet}

<style>
  #topo { flex: 1; min-height: 0; width: 100%; display: block; margin-top: 44px; margin-bottom: 52px; }
  .legend { position: absolute; top: 10px; right: 12px; z-index: 5; display: flex; gap: 12px; align-items: center; background: var(--sheet); border: 1px solid var(--line); border-radius: 10px; padding: 4px 12px; font-size: 12px; }
  .legend span { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
  .cap { position: absolute; top: 10px; left: 12px; z-index: 6; width: min(560px, calc(100% - 420px)); min-width: 280px; display: flex; align-items: flex-start; gap: 8px; background: var(--sheet); border: 1px solid var(--line); border-left: 4px solid var(--l2); border-radius: 10px; padding: 8px 12px; box-shadow: var(--shadow); }
  .cap .n { flex: none; width: 24px; height: 24px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; font-family: var(--fd); font-weight: 800; font-size: 12.5px; }
  .cap p { margin: 1px 0 0; flex: 1; font-size: 14.5px; color: var(--ink-2); line-height: 1.4; }
  .cap .btn { align-self: center; }
  .pill { position: absolute; bottom: 10px; left: 50%; transform: translateX(-50%); z-index: 5; display: flex; align-items: center; gap: 8px; background: var(--sheet); border: 1px solid var(--line); border-radius: 12px; padding: 4px 8px; max-width: calc(100% - 24px); overflow-x: auto; }
  .pill > * { flex: none; }
  .pl { font-family: var(--fd); font-weight: 700; font-size: 12px; letter-spacing: 0.03em; padding: 0 8px; }
  .chip { cursor: pointer; }
  .chip.on { border-color: var(--acc); background: var(--acc-t); box-shadow: 0 0 0 1px var(--acc); }
  .sw-front { fill: var(--hw-body); }
  .sw-top { fill: var(--hw-top); }
  .sw-side { fill: var(--hw-side); }
  .swt { fill: var(--hw-text); font: 600 11px var(--fm); letter-spacing: 0.03em; }
  .swl { fill: var(--hw-text-2); font: 500 9.5px var(--fm); letter-spacing: 0.03em; }
  .pwr { fill: var(--led); }
  .bp { stroke: var(--hw-bus); stroke-width: 2; stroke-dasharray: 4 6; }
  .prt { cursor: pointer; }
  .prt rect { fill: var(--hw-port); stroke: var(--hw-port-line); stroke-width: 1.2; transition: fill 0.25s, stroke 0.25s; }
  .prt.sfp rect { fill: var(--hw-port-2); }
  .prt text { fill: var(--hw-text); font: 500 10px var(--fm); pointer-events: none; }
  .prt:hover rect { stroke: var(--acc); }
  .prt.sel rect { stroke: var(--on-color); stroke-width: 2.2; }
  .led { fill: var(--led); }
  .cable { fill: none; stroke: var(--cable); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; transition: stroke 0.25s, opacity 0.25s; }
  .cdot { fill: var(--sheet); stroke: var(--acc); stroke-width: 2; }
  .pdot { fill: var(--acc); }
  .dcard { cursor: pointer; }
  .dcard .bx { fill: var(--sheet); stroke: var(--line); stroke-width: 1.2; transition: stroke 0.25s; }
  .dcard:hover .bx, .dcard.sel .bx { stroke: var(--acc); stroke-width: 1.8; }
  .dcard .bx.ok { stroke: var(--ok); stroke-width: 2.6; }
  .dcard .bx.bad { stroke: var(--bad); stroke-width: 2.6; }
  .dcard .bx.warn { stroke: var(--warn); stroke-width: 2.6; }
  .dcard .tile { fill: var(--paper-2); }
  .ico { fill: none; stroke: var(--ink); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .dn { font: 700 14px var(--fd); fill: var(--ink); letter-spacing: 0.02em; }
  .dn.sm { font-size: 11.5px; }
  .dsub { font: 400 11.5px var(--fb); fill: var(--ink-2); }
  .dmono { font: 500 10px var(--fm); fill: var(--mute); }
  :global(#pk-vlan .pkt .body) { stroke: var(--on-color); stroke-width: 1.6; }
  :global(#pk-vlan .pkt .flap) { fill: none; stroke: var(--on-color-soft); stroke-width: 1.3; }
  :global(#pk-vlan .pkt .tagp) { transition: transform 0.35s cubic-bezier(0.3, 1.6, 0.5, 1), opacity 0.3s; transform-box: fill-box; transform-origin: 100% 50%; }
  :global {
    .js #pk-vlan .pkt .tagp.off { transform: scale(0); opacity: 0; }
  }
  :global(#pk-vlan .pkt .tg) { stroke: var(--on-color); stroke-width: 1.3; }
  :global(#pk-vlan .pkt .tgt) { fill: var(--on-color); font: 700 8.5px var(--fm); }
  :global(#pk-vlan .pkt .lbg) { fill: var(--ink); }
  :global(#pk-vlan .pkt .lt) { fill: var(--on-color); font: 600 10px var(--fm); }
  :global(#pk-vlan .pkt.dead .body) { fill: var(--bad) !important; }
  :global(#pk-vlan .pkt.dead .lbg) { fill: var(--bad); }
  :global(#pk-vlan .fall) { animation: vfall 1s ease-in forwards; transform-box: fill-box; transform-origin: center; }
  @keyframes vfall { to { transform: translate(-18px, 70px) rotate(-55deg); opacity: 0; } }
  :global(#pk-vlan .burst) { fill: none; stroke-width: 3; transform-box: fill-box; transform-origin: center; animation: vbu 0.8s ease-out forwards; }
  :global(#pk-vlan .burst.ok) { stroke: var(--ok); }
  :global(#pk-vlan .burst.bad) { stroke: var(--bad); }
  :global(#pk-vlan .burst.in) { stroke: var(--acc); }
  @keyframes vbu { from { transform: scale(0.6); opacity: 1; } to { transform: scale(3.4); opacity: 0; } }
  :global(#pk-vlan .xm) { stroke: var(--bad); stroke-width: 3.5; stroke-linecap: round; }
  @media (max-width: 1240px) {
    .legend { display: none; }
    .cap { width: calc(100% - 24px); }
  }
  .pan { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  @media (max-width: 40rem) {
    .pan { flex: none; overflow-x: auto; overscroll-behavior-x: contain; }
    .pan > svg#topo { flex: none; min-width: 820px; height: auto; aspect-ratio: 1000 / 500; }
    .cap { position: relative; top: auto; left: auto; width: auto; min-width: 0; margin: 8px 8px 0; }
    .pill { position: relative; bottom: auto; left: auto; transform: none; margin: 0 8px 8px; align-self: center; }
    svg#topo { margin: 0; }
  }
</style>
