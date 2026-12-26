<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, kindOf, moveTo, pos, type Heat } from './store.svelte';
  import { RES, TONE_OF } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { FLOOR, level, ROOMS, WALLS, block5 } from '../../engine/rf';
  import { best, CELL, CELLS, CLI, cover, link, score, type ApId } from '../../engine/wlan';
  const S = $derived(G.S);
  let svg: SVGSVGElement;
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  function pt(e: PointerEvent) {
    const r = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: r.x, y: r.y };
  }
  let drag: { id: string; dx: number; dy: number; sx: number; sy: number; moved: boolean } | null = null;
  function down(e: PointerEvent, id: string) {
    const p = pt(e);
    const o = pos(id);
    drag = { id, dx: o.x - p.x, dy: o.y - p.y, sx: p.x, sy: p.y, moved: false };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }
  function over(e: PointerEvent) {
    if (!drag || G.busy) return;
    const p = pt(e);
    if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 5) return;
    drag.moved = true;
    moveTo(drag.id, p.x + drag.dx, p.y + drag.dy);
  }
  function up() {
    if (drag && !drag.moved) pick(drag.id);
    drag = null;
  }
  const ARR: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
  function key(e: KeyboardEvent, id: string, mv = false) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(id);
    } else if (mv && ARR[e.key] && !G.busy) {
      e.preventDefault();
      const o = pos(id);
      moveTo(id, o.x + ARR[e.key][0], o.y + ARR[e.key][1]);
    }
  }
  const HEATS: [Heat, string][] = [['5', '5 GHz'], ['2', '2,4 GHz'], ['ch', 'Quién cubre qué'], ['off', 'Nada']];
  const APC: Record<ApId, string> = { ap1: 'fill-acc', ap2: 'fill-ok', ap3: 'fill-l7' };
  const LVC = ['', 'fill-bad', 'fill-warn', 'fill-ok', 'fill-ok'];
  const LVO = [0, 0.22, 0.26, 0.24, 0.42];
  /** el mapa de calor, un trazo por nivel */
  const heat = $derived.by(() => {
    if (G.heat === 'off') return [];
    const d: Record<string, string> = {};
    for (const p of CELLS) {
      const b = G.heat === 'ch' ? [best(S, p, '5'), best(S, p, '2')].filter((x) => x && x.down >= -75).sort((x, y) => score(y!) - score(x!))[0] : best(S, p, G.heat);
      if (!b) continue;
      const k = G.heat === 'ch' ? b.ap : String(level(b.down));
      if (k !== '0') d[k] = (d[k] ?? '') + `M${p.x - CELL / 2} ${p.y - CELL / 2}h${CELL}v${CELL}h-${CELL}z`;
    }
    return Object.entries(d).map(([k, v]) => ({ d: v, c: k.startsWith('ap') ? APC[k as ApId] : LVC[+k], o: k.startsWith('ap') ? 0.24 : LVO[+k] }));
  });
  const cov = $derived(Math.round(cover(S, G.heat === '2' ? '2' : '5') * 100));
  const L = $derived(Object.fromEntries(S.clis.map((c) => [c.id, link(S, c.id)])));
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const TONE = { ok: 'bg-ok-t border-ok text-ok-ink', bad: 'bg-bad-t border-bad text-bad-ink', off: 'bg-paper-2 border-line-2 text-ink-2', warn: 'bg-warn-t border-warn text-warn-ink' };
  const WC = { ladrillo: 'stroke-cable-warm stroke-[6]', hormigon: 'stroke-ink-2 stroke-[11]', cristal: 'stroke-acc stroke-[3]' };
  const FIX: [string, string, string, number, number][] = [['radius', 'RADIUS', '10.34.30.8', 86, 20], ['moodle', 'Moodle', '10.34.30.20', 86, 20], ['sw1', 'SW1', 'switch PoE', 70, 26], ['r1', 'R1 e Internet', 'cortafuegos', 88, 26]];
  const ALT: Record<string, string> = { radius: 'Servidor RADIUS', moodle: 'Moodle', sw1: 'SW1, el switch de los AP', r1: 'R1 y la salida a Internet' };
  const chs = (id: ApId) => {
    const a = S.aps.find((x) => x.id === id)!;
    const b = block5(a.r5.ch, a.r5.w);
    return !a.on ? 'apagado' : `${a.r2.on ? a.r2.ch : 'no'} | ${a.r5.on ? (b.length > 1 ? `${b[0]}-${b.at(-1)}` : b[0]) : 'no'}`;
  };
  const DOT = { ok: 'fill-ok', bad: 'fill-bad', off: 'fill-line-2', warn: 'fill-warn' };
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <div class="flex flex-wrap gap-1 items-center" role="group" aria-label="Qué pinta el mapa de señal">
    {#each HEATS as [id, t] (id)}<button class={['cursor-pointer rounded-full border-[1.5px] py-0.5 px-2.5 text-[13px] whitespace-nowrap font-semibold', G.heat === id ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink-2 hover:border-ink']} aria-pressed={G.heat === id} onclick={() => { G.heat = id; gev.add('heat-' + id); }} data-heat={id}>{t}</button>{/each}
  </div>
  {#if G.heat === '5' || G.heat === '2'}<span class={[pill, cov >= 75 ? TONE.ok : cov >= 50 ? TONE.warn : TONE.bad]} data-cover={cov}>Con buena señal: {cov} %</span>{/if}
  {#if G.last}<span class={[pill, G.last.ok ? TONE.ok : TONE.bad]} data-lastres>{G.last.t}</span>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-wifi > *|.coach'}>
  <svg bind:this={svg} viewBox="0 0 1200 616" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/616]" role="group" aria-label="Plano del edificio docente: biblioteca, dos aulas y secretaría arriba; pasillo en medio; vestíbulo y sala de profesores abajo. Tres puntos de acceso y cuatro aparatos que se pueden arrastrar">
    <defs>
      <filter id="wfsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#3c2d14" flood-opacity=".18" /></filter>
    </defs>
    <rect x={FLOOR.x} y={FLOOR.y} width={FLOOR.w} height={FLOOR.h} class="fill-sheet" />
    <g class="pointer-events-none" data-heatmap={G.heat}>{#each heat as h, i (i)}<path d={h.d} class={h.c} opacity={h.o} />{/each}</g>
    {#each WALLS as [x1, y1, x2, y2, m], i (i)}<path d={`M${x1} ${y1}L${x2} ${y2}`} class={['fill-none', WC[m]]} stroke-linecap={m === 'cristal' ? 'butt' : 'square'} />{/each}
    {#each ROOMS as r (r.id)}<text x={r.id === 'pro' ? r.x + r.w - 14 : r.x + 14} y={r.id === 'pro' ? r.y + r.h - 14 : r.y + 25} text-anchor={r.id === 'pro' ? 'end' : 'start'} class="font-display font-bold text-[14px] fill-ink-2">{r.t}</text>{/each}

    {#each S.aps as a (a.id)}<path d={`M${a.x} ${a.y}L700 564`} class="fill-none stroke-hw-side" stroke-width="1.6" stroke-dasharray="2 5" opacity={a.on ? 0.55 : 0.15} />{/each}
    <path d="M506 540H560V564H630M506 588H560V564M770 564H912" class="fill-none stroke-ink-2" stroke-width="3" stroke-linejoin="round" />

    {#each S.clis as c (c.id)}
      {@const l = L[c.id]}
      {@const p = pos(c.id)}
      {@const gh = G.ghost?.id === c.id ? G.ghost : null}
      {@const to = gh ? (gh.near && !gh.lost ? gh.near.ap : null) : l.code === 'evil' ? 'evil' : l.code === 'ok' || l.code === 'dhcp' ? l.near!.ap : null}
      {#if to}{@const q = pos(to)}<path d={`M${p.x} ${p.y}L${q.x} ${q.y}`} class={['fill-none', to === 'evil' ? 'stroke-bad' : (gh ? gh.near!.down : l.near!.down) >= -67 ? 'stroke-ok' : 'stroke-warn']} stroke-width="3" stroke-dasharray="8 6" data-assoc={`${c.id}-${to}`} />{/if}
    {/each}

    {#if S.bar}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label="La Wi-Fi del bar de al lado" onclick={() => pick('bar')} onkeydown={(e) => key(e, 'bar')} data-node="bar">
        <rect x="24" y="540" width="172" height="46" rx="10" class={['fill-paper-2 stroke-[1.6]', G.sel === 'bar' ? 'stroke-acc' : 'stroke-line-2 group-hover:stroke-ink-2 group-focus-visible:stroke-acc']} stroke-dasharray="6 4" />
        <g class="gl">{@html glyph('wifi', 46, 562)}</g>
        <text x="68" y="560" class="font-display font-bold text-[13px] fill-ink-2">Wi-Fi del bar</text>
        <text x="68" y="576" class="font-mono text-[11px] fill-ink-2">6 | 36-48</text>
      </g>
    {/if}
    {#each FIX as [id, t, s, hw, hh] (id)}
      {@const p = pos(id)}
      {@const mk = G.mark[id]}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={ALT[id]} onclick={() => pick(id)} onkeydown={(e) => key(e, id)} data-node={id}>
        <rect x={p.x - hw} y={p.y - hh} width={hw * 2} height={hh * 2} rx="9" class={['fill-hw-body', mk === 'ok' ? 'stroke-ok stroke-[4]' : mk ? 'stroke-bad stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : 'stroke-transparent stroke-3 group-hover:stroke-acc group-focus-visible:stroke-acc']} />
        <text x={p.x} y={p.y - 2} text-anchor="middle" class="font-display font-bold text-[13px] fill-code-ink">{t}</text>
        <text x={p.x} y={p.y + 13} text-anchor="middle" class="font-mono text-[10.5px] fill-code-ink">{id === 'radius' && !S.rad.on ? 'apagado' : s}</text>
      </g>
    {/each}

    {#each S.aps as a (a.id)}
      {@const mk = G.mark[a.id]}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <g class="group cursor-grab touch-none" role="button" tabindex="0" aria-label={`${a.id.toUpperCase()}, ${a.on ? 'encendido' : 'apagado'}. Flechas para moverlo, Intro para su ficha`} onpointerdown={(e) => down(e, a.id)} onpointermove={over} onpointerup={up} onkeydown={(e) => key(e, a.id, true)} data-node={a.id}>
        <circle cx={a.x} cy={a.y - 4} r="22" class={[a.on ? APC[a.id] : 'fill-mute', mk === 'ok' ? 'stroke-ok stroke-[4]' : mk ? 'stroke-bad stroke-[4]' : G.sel === a.id ? 'stroke-ink stroke-3' : 'stroke-paper stroke-2 group-hover:stroke-ink group-focus-visible:stroke-ink']} filter="url(#wfsh)" />
        <path d={`M${a.x - 11} ${a.y - 6}a15.5 15.5 0 0 1 22 0M${a.x - 6} ${a.y - 1}a8.5 8.5 0 0 1 12 0`} class="fill-none stroke-on-color stroke-[2.6]" stroke-linecap="round" />
        <circle cx={a.x} cy={a.y + 5} r="2.6" class="fill-on-color" />
        <rect x={a.x - 47} y={a.y + 21} width="94" height="32" rx="7" class="fill-sheet stroke-line-2 stroke-1" />
        <text x={a.x} y={a.y + 34} text-anchor="middle" class="font-display font-bold text-[12px] fill-ink">{a.id.toUpperCase()}</text>
        <text x={a.x} y={a.y + 48} text-anchor="middle" class="font-mono text-[10.5px] fill-ink-2">{chs(a.id)}</text>
      </g>
    {/each}
    {#if S.evil.on}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <g class="group cursor-grab touch-none" role="button" tabindex="0" aria-label="El AP del intruso. Flechas para moverlo, Intro para su ficha" onpointerdown={(e) => down(e, 'evil')} onpointermove={over} onpointerup={up} onkeydown={(e) => key(e, 'evil', true)} data-node="evil">
        <circle cx={S.evil.x} cy={S.evil.y - 4} r="20" class={['fill-bad', G.sel === 'evil' ? 'stroke-ink stroke-3' : 'stroke-paper stroke-2 group-hover:stroke-ink group-focus-visible:stroke-ink']} filter="url(#wfsh)" />
        <path d={`M${S.evil.x - 10} ${S.evil.y - 6}a14 14 0 0 1 20 0M${S.evil.x - 5} ${S.evil.y - 1}a7 7 0 0 1 10 0`} class="fill-none stroke-on-color stroke-[2.6]" stroke-linecap="round" />
        <circle cx={S.evil.x} cy={S.evil.y + 5} r="2.6" class="fill-on-color" />
        <text x={S.evil.x} y={S.evil.y + 32} text-anchor="middle" class="font-display font-bold text-[12px] fill-bad-ink stroke-sheet stroke-4 [paint-order:stroke]">Intruso: «{S.evil.ssid}»</text>
      </g>
    {/if}
    {#each S.clis as c (c.id)}
      {@const p = pos(c.id)}
      {@const l = L[c.id]}
      {@const tn = TONE_OF(l)}
      {@const mk = G.mark[c.id]}
      {@const db = G.ghost?.id === c.id ? G.ghost.near?.down : l.near?.down}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <g class="group cursor-grab touch-none" role="button" tabindex="0" aria-label={`${CLI[c.id].name}: ${RES[l.code]}. Flechas para moverlo, Intro para su ficha`} onpointerdown={(e) => down(e, c.id)} onpointermove={over} onpointerup={up} onkeydown={(e) => key(e, c.id, true)} data-node={c.id}>
        <rect x={p.x - 56} y={p.y - 21} width="112" height="42" rx="10" class={[mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk === 'warn' ? 'fill-warn-t stroke-warn stroke-3' : mk ? 'fill-bad-t stroke-bad stroke-3' : G.sel === c.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc']} filter="url(#wfsh)" />
        {#if CLI[c.id].kind === 'phone' || CLI[c.id].kind === 'tablet'}{@const pw = CLI[c.id].kind === 'phone' ? 6.5 : 9}<g class="gl"><rect x={p.x - 38 - pw} y={p.y - 11} width={pw * 2} height="22" rx="2.5" /><path d={`M${p.x - 40} ${p.y + 7.5}h4`} /></g>{:else}<g class="gl">{@html glyph(CLI[c.id].kind, p.x - 38, p.y)}</g>{/if}
        <text x={p.x - 20} y={p.y - 3} class="font-display font-bold text-[12.5px] fill-ink">{CLI[c.id].short}</text>
        <circle cx={p.x - 16} cy={p.y + 9} r="4" class={DOT[tn]} />
        <text x={p.x - 8} y={p.y + 13} class="font-mono text-[10.5px] fill-ink-2">{l.code === 'none' ? 'sin red' : l.code === 'evil' && G.ghost?.id !== c.id ? 'intruso' : db ? `${db} dBm` : 'sin señal'}</text>
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.3 + 22}
      {@const x0 = Math.min(1190 - w2, Math.max(10, d.x - w2 / 2))}
      {@const y0 = kindOf(id) === 'cli' ? d.y + 26 : d.y - 52}
      <g class="pointer-events-none" data-say={id}>
        <rect x={x0} y={y0} width={w2} height="26" rx="13" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : 'fill-ok'} />
        <text x={x0 + w2 / 2} y={y0 + 18} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-wifi" class="pointer-events-none"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{@html G.cap || (G.heat === 'ch' ? 'Cada color es un AP: hasta dónde lo elegiría un móvil.' : 'Verde, buena señal; amarillo, justa; rojo, mala. Arrastra los <b>AP</b> y los <b>aparatos</b>. Pared gruesa y oscura: hormigón. Marrón: ladrillo. Azul: cristal.')}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-wifi .pkt .bd) { fill: var(--acc); }
  :global(#pk-wifi .pkt path) { stroke: var(--paper); }
  :global(#pk-wifi .pkt rect.lk) { fill: var(--paper); }
  :global(#pk-wifi .pkt.enc .bd) { fill: var(--ok); }
  :global(#pk-wifi .pkt.mg .bd) { fill: var(--ink-2); }
  :global(#pk-wifi .pkt.gre .bd) { fill: var(--bad); }
  :global(#pk-wifi .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-wifi .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-wifi .pkt.enc .lb rect) { fill: var(--ok-ink); }
  :global(#pk-wifi .pkt.gre .lb rect) { fill: var(--bad-ink); }
  :global(#pk-wifi .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-wifi .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
