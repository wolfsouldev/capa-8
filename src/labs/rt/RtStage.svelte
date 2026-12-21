<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, node, nameOf, pieces, ifPt, hosts, pos, RW, RH, HW, HH, SWW, SWH } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { rib, ifUp, reach, segOf, isRouter, codeOf, cidr, isDefault, NULL0, type RNode, type Entry } from '../../engine/rt';
  import { netOf } from '../../engine/term/net';

  const S = $derived(G.S);
  const H = $derived(hosts().filter((h) => !h.fixed));
  const WEB = '203.0.113.80';
  /** a cuántos llega cada equipo (los otros y la web) */
  const reachOf = $derived(Object.fromEntries(H.map((h) => [h.id, [...H.filter((x) => x !== h).map((x) => x.ifs[0].ip), WEB].filter((ip) => reach(S, h.id, ip)).length])));
  const total = $derived(H.length);

  function pick(id: string) {
    G.sel = id;
    G.port = null;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  function pickSeg(id: string) {
    G.sel = 'seg:' + id;
    G.port = null;
    gev.add('sel-seg-' + id);
    UI.side = 'ficha';
  }
  function pickIf(n: RNode, f: string) {
    G.sel = n.id;
    G.port = `${n.id}:${f}`;
    gev.add(`if-sel-${n.id}-${f}`);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const segNet = (id: string) => {
    const m = S.nodes.flatMap((n) => n.ifs.filter((i) => i.seg === id));
    const i = m.find((x) => x.ip);
    return i ? `${netOf(i.ip, i.prefix)}/${i.prefix}` : '';
  };
  const statics = (n: RNode) => rib(S, n).on.filter((e) => e.code === 'S').length;
  /** la tarjeta de decisión: a la izquierda o a la derecha del router */
  const decAt = $derived.by(() => {
    if (!G.dec) return null;
    const n = node(G.dec.node)!;
    const w = 330;
    const rows = G.dec.rows.slice(0, 4);
    const h = 44 + Math.max(1, rows.length) * 24;
    const left = n.x > 640;
    const x = left ? n.x - RW / 2 - w - 14 : n.x + RW / 2 + 14;
    const y = Math.min(620 - h - 8, Math.max(8, n.y - h / 2));
    return { n, x, y, w, h, rows };
  });
  const rowTxt = (e: Entry) => `${cidr(e.dst, e.prefix)}  ${e.code === 'C' ? 'conectada' : e.dev === NULL0 ? 'Null0' : e.via ? 'via ' + e.via : e.dev}`;
  const CODEC: Record<string, string> = { C: 'fill-ok', L: 'fill-mute', S: 'fill-acc', 'S*': 'fill-warn' };
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <span class="text-[13.5px] text-ink-2">¿A cuántos llega?</span>
  {#each H as h (h.id)}
    {@const k = reachOf[h.id]}
    <button class={['inline-flex gap-1.5 items-baseline rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold cursor-pointer', k === total ? 'bg-ok-t border-ok text-ok-ink' : k === 0 ? 'bg-bad-t border-bad text-bad-ink' : 'bg-warn-t border-warn text-warn-ink']} onclick={() => pick(h.id)} data-reach={h.id}>
      {h.name}: {k} de {total}
    </button>
  {/each}
  <span class="text-[12.5px] text-mute">(los otros equipos y la web)</span>
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-rt > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="Los routers del campus, sus redes y el camino de los paquetes">
    <defs>
      <filter id="rsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>

    <!-- cables -->
    {#each S.segs as s (s.id)}
      {@const ps = pieces(s.id)}
      {@const hot = G.hot.includes(s.id)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`Red ${segNet(s.id)}${s.down ? ', cable cortado' : ''}`} onclick={() => pickSeg(s.id)} onkeydown={key(() => pickSeg(s.id))} data-seg={s.id}>
        {#each ps as c, k (k)}
          {@const up = c.a.i && ifUp(S, c.a.i)}
          <path d="M{c.p.x} {c.p.y}L{c.q.x} {c.q.y}" class="stroke-transparent stroke-[16]" />
          <path d="M{c.p.x} {c.p.y}L{c.q.x} {c.q.y}" class={['fill-none [transition:stroke_0.25s]', s.down ? 'stroke-bad' : hot ? 'stroke-acc' : !up ? 'stroke-cable-2' : 'stroke-ink', G.sel === 'seg:' + s.id ? 'stroke-acc' : 'group-hover:stroke-acc group-focus-visible:stroke-acc']} stroke-width={hot ? 6 : 4} stroke-linecap="round" stroke-dasharray={s.down ? '8 7' : !up ? '10 8' : undefined} />
        {/each}
      </g>
    {/each}

    <!-- switches de las LAN y su red -->
    {#each S.segs.filter((s) => s.kind === 'lan') as s (s.id)}
      {@const net = segNet(s.id)}
      {@const above = s.id === 'srv' || s.id === 'inet'}
      <g class="pointer-events-none">
        <rect x={s.x! - SWW / 2} y={s.y! - SWH / 2} width={SWW} height={SWH} rx="4" class="fill-hw-body" />
        {#each [0, 1, 2, 3] as k (k)}<rect x={s.x! - 15 + k * 8} y={s.y! - 3} width="5" height="6" rx="1" class="fill-code-ink" />{/each}
        <text x={above ? s.x! : s.x! + (s.id === 'lab1' ? -30 : 30)} y={s.y! + (above ? -16 : 5)} text-anchor={s.id === 'lab1' ? 'end' : above ? 'middle' : 'start'} class="font-mono font-bold text-[12.5px] fill-ink-2">{net}</text>
      </g>
    {/each}

    <!-- red de cada punto a punto, y cortes -->
    {#each S.segs.filter((s) => s.kind === 'p2p') as s (s.id)}
      {@const c = pieces(s.id)[0]}
      {#if c}
        {@const t = segNet(s.id)}
        {@const w = t.length * 7 + 14}
        {@const flat = Math.abs(c.q.x - c.p.x) > Math.abs(c.q.y - c.p.y)}
        {@const short = Math.hypot(c.q.x - c.p.x, c.q.y - c.p.y) < w + 160}
        {@const m = { x: (c.p.x + c.q.x) / 2, y: (c.p.y + c.q.y) / 2 - (flat && short ? 24 : 0) }}
        <g class="pointer-events-none">
          {#if s.down}
            <circle cx={m.x} cy={m.y} r="11" class="fill-bad" /><path d="M{m.x - 4.5} {m.y - 4.5}l9 9M{m.x + 4.5} {m.y - 4.5}l-9 9" class="stroke-on-color stroke-[2.4]" stroke-linecap="round" />
          {:else}
            <rect x={m.x - w / 2} y={m.y - 10} width={w} height="20" rx="10" class="fill-sheet stroke-line-2 stroke-[1.3]" />
            <text x={m.x} y={m.y + 4.5} text-anchor="middle" class="font-mono text-[11.5px] font-bold fill-ink-2">{t}</text>
          {/if}
        </g>
      {/if}
    {/each}

    <!-- routers -->
    {#each S.nodes.filter((n) => isRouter(n)) as n (n.id)}
      {@const mk = G.mark[n.id]}
      {@const isp = n.kind === 'isp'}
      {@const w = isp ? 124 : RW}
      {@const h = isp ? 52 : RH}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={n.name} onclick={() => pick(n.id)} onkeydown={key(() => pick(n.id))} data-node={n.id}>
        <rect x={n.x - w / 2} y={n.y - h / 2} width={w} height={h} rx={isp ? 26 : 12} class={[isp ? 'fill-mute' : 'fill-hw-body', '[transition:stroke_0.2s]', mk === 'ok' ? 'stroke-ok stroke-[4]' : mk === 'bad' ? 'stroke-bad stroke-[4]' : G.sel === n.id ? 'stroke-acc stroke-3' : 'stroke-transparent group-hover:stroke-acc group-focus-visible:stroke-acc group-focus-visible:stroke-3']} filter="url(#rsh)" />
        {#if isp}
          <text x={n.x} y={n.y + 5} text-anchor="middle" class="font-display font-bold text-[15px] fill-on-color">{n.name}</text>
        {:else}
          <circle cx={n.x - w / 2 + 24} cy={n.y} r="13" class="fill-none stroke-code-ink stroke-[1.8]" />
          <path d="M{n.x - w / 2 + 17} {n.y}h14M{n.x - w / 2 + 24} {n.y - 7}v14" class="stroke-code-ink stroke-[1.8]" stroke-linecap="round" />
          <text x={n.x - w / 2 + 46} y={n.y - 3} class="font-display font-bold text-[16px] fill-code-ink">{n.name}</text>
          <text x={n.x - w / 2 + 46} y={n.y + 15} class="font-mono text-[11.5px] fill-code-ink">{statics(n) ? `${statics(n)} estática${statics(n) > 1 ? 's' : ''}` : 'solo conectadas'}</text>
        {/if}
      </g>
    {/each}

    <!-- etiquetas de interfaz -->
    {#each S.nodes.filter((n) => n.kind === 'router') as n (n.id)}
      {#each n.ifs as f (f.name)}
        {@const p = ifPt(n, f.name)}
        {@const up = ifUp(S, f)}
        {@const lab = `${f.name} .${f.ip.split('.')[3]}`}
        {@const w = lab.length * 6.6 + 12}
        {@const dy = p.y < n.y - RH / 2 ? -12 : p.y > n.y + RH / 2 ? 12 : 0}
        {@const dx = dy === 0 ? (p.x > n.x ? w / 2 + 4 : -w / 2 - 4) : 0}
        <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${n.name} ${f.name}, ${f.ip}${f.shut ? ', apagada' : !up ? ', caída' : ''}`} onclick={() => pickIf(n, f.name)} onkeydown={key(() => pickIf(n, f.name))} data-if={`${n.id}:${f.name}`}>
          <rect x={p.x + dx - w / 2} y={p.y + dy - 9.5} width={w} height="19" rx="5" class={[f.shut ? 'fill-bad' : !up ? 'fill-warn-t stroke-warn' : 'fill-sheet stroke-line-2', 'stroke-[1.2]', G.port === `${n.id}:${f.name}` ? 'stroke-acc stroke-2' : 'group-hover:stroke-acc']} />
          <text x={p.x + dx} y={p.y + dy + 4} text-anchor="middle" class={['font-mono text-[11px] font-bold', f.shut ? 'fill-on-color' : 'fill-ink']}>{lab}</text>
        </g>
      {/each}
    {/each}

    <!-- equipos -->
    {#each S.nodes.filter((n) => !isRouter(n)) as h (h.id)}
      {@const mk = G.mark[h.id]}
      {@const gw = h.routes.find(isDefault)?.via}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${h.name}, ${h.ifs[0].ip}`} onclick={() => pick(h.id)} onkeydown={key(() => pick(h.id))} data-node={h.id}>
        <rect x={h.x - HW / 2} y={h.y - HH / 2} width={HW} height={HH} rx="10" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk === 'bad' ? 'fill-bad-t stroke-bad stroke-3' : G.sel === h.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc']} filter="url(#rsh)" />
        <g class="gl">{@html glyph(h.kind === 'web' ? 'server' : h.kind, h.x - HW / 2 + 22, h.y - 4)}</g>
        <text x={h.x - HW / 2 + 42} y={h.y - 6} class="font-display font-bold text-[14px] fill-ink">{h.name.replace('web.example.com', 'web.example')}</text>
        <text x={h.x - HW / 2 + 42} y={h.y + 10} class="font-mono text-[11.5px] fill-ink-2">{h.ifs[0].ip}</text>
        {#if gw && !h.fixed}<text x={h.x - HW / 2 + 42} y={h.y + 23} class="font-mono text-[10px] fill-mute">gw {gw}</text>{/if}
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.4 + 22}
      {@const top = d.y - RH / 2 - 32}
      <g class="pointer-events-none" data-say={id}>
        <rect x={d.x - w2 / 2} y={top} width={w2} height="24" rx="12" class={s.k === 'bad' ? 'fill-bad' : s.k === 'ok' ? 'fill-ok' : 'fill-acc'} />
        <text x={d.x} y={top + 17} text-anchor="middle" class="font-mono font-bold text-[12.5px] fill-on-color">{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}

    <!-- la decisión del router -->
    {#if decAt}
      <g class="pointer-events-none" data-dec={decAt.n.id}>
        <rect x={decAt.x} y={decAt.y} width={decAt.w} height={decAt.h} rx="10" class="fill-sheet stroke-acc stroke-2" filter="url(#rsh)" />
        <text x={decAt.x + 12} y={decAt.y + 22} class="font-body font-bold text-[13px] fill-ink">{decAt.n.name}: ¿{G.dec?.dst}?</text>
        {#if !decAt.rows.length}
          <text x={decAt.x + 12} y={decAt.y + 48} class="font-body text-[12.5px] fill-bad-ink">ninguna ruta coincide</text>
        {/if}
        {#each decAt.rows as e, k (k)}
          {@const y = decAt.y + 36 + k * 24}
          <rect x={decAt.x + 8} y={y} width={decAt.w - 16} height="21" rx="5" class={k === 0 ? 'fill-acc-t' : 'fill-sheet'} />
          <rect x={decAt.x + 12} y={y + 3} width="26" height="15" rx="3" class={CODEC[codeOf(e)]} />
          <text x={decAt.x + 25} y={y + 14.5} text-anchor="middle" class="font-mono font-bold text-[10.5px] fill-on-color">{codeOf(e)}</text>
          <text x={decAt.x + 46} y={y + 15} class={['font-mono text-[12px]', k === 0 ? 'font-bold fill-ink' : 'fill-mute']}>{rowTxt(e).replace(/ /g, '\u00a0')}</text>
          {#if k === 0}<text x={decAt.x + decAt.w - 14} y={y + 15} text-anchor="end" class="font-body font-bold text-[11.5px] fill-acc-d">gana</text>{/if}
        {/each}
      </g>
    {/if}
    <g id="pk-rt"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Cada router sabe llegar a sus redes <b>conectadas</b>. Para las demás necesita una <b>ruta</b>: haz ping entre dos equipos y mira, router a router, qué decide cada uno. Pulsa un router para ver su tabla.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-rt .pkt .bd) { fill: var(--ink); }
  :global(#pk-rt .pkt path) { stroke: var(--paper); }
  :global(#pk-rt .pkt.echo .bd) { fill: var(--acc); }
  :global(#pk-rt .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-rt .pkt.err .bd) { fill: var(--bad); }
  :global(#pk-rt .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-rt .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-rt .pkt.err .lb rect) { fill: var(--bad-ink); }
  :global(#pk-rt .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
