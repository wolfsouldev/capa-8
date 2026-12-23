<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, pos, isDirty } from './store.svelte';
  import { BOX } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { HOSTS, IFS, IF_IDS, hhmm, type IfId } from '../../engine/fw';
  import { PORT, SW } from './scene';

  const S = $derived(G.S);
  const dirty = $derived(isDirty());
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const P = (pts: { x: number; y: number }[]) => 'M' + pts.map((p) => `${p.x} ${p.y}`).join('L');
  const ZONE: Record<IfId, { x: number; y: number; w: number; h: number; c: string; line: string; ink: string }> = {
    wan: { x: 10, y: 10, w: 405, h: 600, c: 'fill-zone-c', line: 'stroke-zone-c-line', ink: 'fill-zone-c-ink' },
    lan: { x: 820, y: 10, w: 370, h: 245, c: 'fill-zone-a', line: 'stroke-zone-a-line', ink: 'fill-zone-a-ink' },
    dmz: { x: 820, y: 268, w: 370, h: 172, c: 'fill-zone-b', line: 'stroke-zone-b-line', ink: 'fill-zone-b-ink' },
    wifi: { x: 820, y: 453, w: 370, h: 157, c: 'fill-zone-d', line: 'stroke-zone-d-line', ink: 'fill-zone-d-ink' },
  };
  const ZNAME: Record<IfId, string> = { wan: 'Internet', lan: 'LAN: docencia', dmz: 'DMZ: servidores públicos', wifi: 'INVITADOS: Wi-Fi' };
  const ZNET: Record<IfId, string> = { wan: 'detrás de la WAN', lan: '10.34.10.0/24', dmz: '10.34.100.0/24', wifi: '10.34.50.0/24' };
  const half = (id: string): [number, number] => BOX[id] ?? [110, 30];
  function edge(id: string, to: { x: number; y: number }) {
    const p = pos(id);
    const [hw, hh] = half(id);
    const dx = to.x - p.x,
      dy = to.y - p.y;
    const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
    return { x: p.x + dx * t, y: p.y + dy * t };
  }
  const cables = $derived([
    ...HOSTS.map((h) => {
      const sw = SW[h.zone];
      return { k: h.id, pts: [edge(h.id, pos(sw)), edge(sw, pos(h.id))] };
    }),
    { k: 'inet-fw', pts: [edge('inet', PORT.wan), PORT.wan] },
    ...(['lan', 'dmz', 'wifi'] as const).map((z) => ({ k: 'fw-' + z, pts: [PORT[z], edge(SW[z], PORT[z])] })),
  ]);
  const nRules = (id: IfId) => S.run.rules[id].filter((r) => r.on).length;
  const svcTxt = (id: string) => HOSTS.find((h) => h.id === id)!.svc.map((s) => (s.p === 'udp' ? `${s.port}/udp` : s.port)).join(' ');
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <span class={[pill, dirty ? 'bg-warn-t border-warn text-warn-ink' : 'bg-ok-t border-ok text-ok-ink']} data-dirty={dirty ? 1 : 0}>{dirty ? 'Cambios sin aplicar' : 'Reglas aplicadas'}</span>
  <span class={[pill, 'bg-paper-2 border-line-2 text-ink-2']} data-nstates={S.states.length}>Estados abiertos: {S.states.length}</span>
  {#if G.last}
    <span class={[pill, G.last.v.res === 'ok' ? 'bg-ok-t border-ok text-ok-ink' : 'bg-bad-t border-bad text-bad-ink']} data-lastres={G.last.v.res}>Última prueba: {G.last.v.res === 'ok' ? 'contesta' : G.last.v.res === 'timeout' ? 'sin respuesta' : 'rechazada'}</span>
  {/if}
  <span class="ml-auto text-[13.5px] text-ink-2 whitespace-nowrap">Son las <b class="font-mono">{hhmm(S.t)}</b></span>
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-fw > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="El firewall del campus con sus cuatro patas: Internet por la WAN, la LAN de docencia, la DMZ con Moodle y el correo, y la Wi-Fi de invitados">
    <defs>
      <filter id="fsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#each IF_IDS as z (z)}
      {@const r = ZONE[z]}
      <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="18" class={[r.c, r.line, 'stroke-[1.5]']} stroke-dasharray="7 6" />
      <text x={r.x + 18} y={r.y + 26} class={['font-display font-bold text-[14.5px]', r.ink]}>{ZNAME[z]}</text>
      <text x={r.x + r.w - 16} y={r.y + 26} text-anchor="end" class={['font-mono text-[11px]', r.ink]}>{ZNET[z]}</text>
    {/each}

    {#each cables as c (c.k)}
      <path d={P(c.pts)} class={['fill-none [transition:stroke_0.25s]', G.hot.includes(c.k) ? 'stroke-acc' : 'stroke-ink']} stroke-width="4" stroke-linecap="round" />
    {/each}

    <!-- Internet -->
    {#each ['inet'] as id (id)}
      {@const p = pos(id)}
      <g class="pointer-events-none">
        <rect x={p.x - BOX.inet[0]} y={p.y - BOX.inet[1]} width={BOX.inet[0] * 2} height={BOX.inet[1] * 2} rx={BOX.inet[1]} class="fill-mute" filter="url(#fsh)" />
        <text x={p.x} y={p.y + 5} text-anchor="middle" class="font-display font-bold text-[14px] fill-on-color">Internet</text>
      </g>
    {/each}
    <!-- switches de cada zona -->
    {#each ['sw-lan', 'sw-dmz', 'sw-wifi'] as id (id)}
      {@const p = pos(id)}
      <g class="pointer-events-none">
        <rect x={p.x - 24} y={p.y - 14} width="48" height="28" rx="6" class="fill-hw-body" />
        {#each [0, 1, 2, 3] as k (k)}<rect x={p.x - 17 + k * 9} y={p.y - 3} width="6" height="6" rx="1" class="fill-zone-a" />{/each}
      </g>
    {/each}

    <!-- el firewall -->
    {#each ['fw'] as id (id)}
      {@const p = pos(id)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label="El firewall OPNsense, con cuatro interfaces" onclick={() => pick('fw')} onkeydown={key(() => pick('fw'))} data-node="fw">
        <rect x={p.x - 95} y={p.y - 150} width="190" height="300" rx="16" class={['fill-hw-body', G.sel === 'fw' ? 'stroke-acc stroke-3' : 'stroke-transparent group-hover:stroke-acc stroke-3']} filter="url(#fsh)" />
        <g class="gl gld">{@html glyph('fw', p.x - 66, p.y - 118)}</g>
        <text x={p.x - 42} y={p.y - 120} class="font-display font-bold text-[16px] fill-code-ink">OPNsense</text>
        <text x={p.x - 42} y={p.y - 103} class="font-mono text-[11px] fill-code-ink">firewall del campus</text>
        {#each IFS as f (f.id)}
          {@const q = PORT[f.id]}
          {@const left = f.id === 'wan'}
          <circle cx={q.x} cy={q.y} r="7" class="fill-zone-a stroke-hw-body stroke-2" />
          <text x={left ? q.x + 14 : q.x - 14} y={q.y - 4} text-anchor={left ? 'start' : 'end'} class="font-mono font-bold text-[12px] fill-code-ink">{f.name} <tspan class="fill-mute font-normal">{f.dev}</tspan></text>
          <text x={left ? q.x + 14 : q.x - 14} y={q.y + 11} text-anchor={left ? 'start' : 'end'} class="font-mono text-[10.5px] fill-code-ink">{f.ip}</text>
          <text x={left ? q.x + 14 : q.x - 14} y={q.y + 25} text-anchor={left ? 'start' : 'end'} class={['font-mono text-[10.5px]', nRules(f.id) ? 'fill-zone-a' : 'fill-warn']}>{nRules(f.id) ? `${nRules(f.id)} regla${nRules(f.id) > 1 ? 's' : ''}` : 'sin reglas'}</text>
        {/each}
      </g>
    {/each}

    {#each HOSTS as h (h.id)}
      {@const p = pos(h.id)}
      {@const mk = G.mark[h.id]}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${h.name}, ${h.ip}`} onclick={() => pick(h.id)} onkeydown={key(() => pick(h.id))} data-node={h.id}>
        <rect x={p.x - 110} y={p.y - 30} width="220" height="60" rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk === 'bad' ? 'fill-bad-t stroke-bad stroke-[4]' : G.sel === h.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2']} filter="url(#fsh)" />
        <g class="gl">{@html glyph(h.kind === 'fw' ? 'fw' : h.kind, p.x - 88, p.y)}</g>
        <text x={p.x - 64} y={p.y - 8} class="font-display font-bold text-[13.5px] fill-ink">{h.name}</text>
        <text x={p.x - 64} y={p.y + 8} class="font-mono text-[11px] fill-ink-2">{h.ip}</text>
        {#if h.svc.length}<text x={p.x - 64} y={p.y + 22} class="font-mono text-[10px] fill-mute">escucha: {svcTxt(h.id)}</text>{/if}
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.2 + 22}
      {@const top = id === 'fw' ? d.y - 186 : d.y - 58}
      {@const x0 = Math.min(1184 - w2, Math.max(16, d.x - w2 / 2))}
      <g class="pointer-events-none" data-say={id}>
        <rect x={x0} y={top} width={w2} height="26" rx="13" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : s.k === 'ok' ? 'fill-ok' : 'fill-acc'} />
        <text x={x0 + w2 / 2} y={top + 18} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-fw"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Todo lo que va de una zona a otra <b>pasa por el firewall</b>, y entra por una de sus cuatro patas. Las reglas de esa pata deciden. Prueba una conexión desde <b>Pruébalo tú</b>.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gld :global(*) { stroke: var(--code-ink); }
  :global(#pk-fw .pkt .bd) { fill: var(--acc); }
  :global(#pk-fw .pkt path) { stroke: var(--paper); }
  :global(#pk-fw .pkt.ok .bd) { fill: var(--ok); }
  :global(#pk-fw .pkt.bad .bd) { fill: var(--bad); }
  :global(#pk-fw .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-fw .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-fw .pkt.ok .lb rect) { fill: var(--ok-ink); }
  :global(#pk-fw .pkt.bad .lb rect) { fill: var(--bad-ink); }
  :global(#pk-fw .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-fw .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
