<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, node, segsOn, whoMac, mainIf, gwOf, table, usable, rkey, isDefault, SEGS, INET, WAN } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { sameNet } from '../../engine/term/net';
  import { WAN_SEG, type GNode, type GRoute, type Hdr } from '../../engine/gw';

  const S = $derived(G.S);
  const segs = $derived(segsOn());
  const CW = 226,
    CH = 78,
    RW = 164,
    RH = 62;

  // ---------- la tabla de rutas de quien decide ----------
  const who = $derived(node(G.dec?.who ?? G.src) ?? S.nodes.find((n) => n.id === 'pc-a') ?? S.nodes.find((n) => n.kind !== 'router'));
  const rows = $derived(who ? table(who) : []);
  const dst = $derived(G.dec?.dst ?? '');
  const isWin = (r: GRoute) => !!G.dec?.route && rkey(G.dec.route) === rkey(r) && G.dec.route.via === r.via && G.dec.route.dev === r.dev;
  const rtxt = (r: GRoute) => (isDefault(r) ? `default via ${r.via}` : r.via ? `${r.dst}/${r.prefix} via ${r.via}` : `${r.dst}/${r.prefix} directa`);
  const RT = 'inline-flex gap-1.5 items-center rounded-lg border-[1.5px] py-0.5 px-2 font-mono text-[13px] max-sm:text-[12px] bg-sheet [transition:border-color_0.25s,background-color_0.25s]';

  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const MK: Record<string, string> = {
    in: 'stroke-acc stroke-3 fill-acc-t',
    ok: 'stroke-ok stroke-3 fill-ok-t',
    warn: 'stroke-warn stroke-3 fill-warn-t',
    bad: 'stroke-bad stroke-3 fill-bad-t',
  };
  const box = (mk: string | undefined, sel: boolean) =>
    (mk && MK[mk]) || (sel ? 'stroke-acc stroke-3 fill-sheet' : 'fill-sheet stroke-line-2 stroke-[1.4] group-focus-visible:stroke-acc group-focus-visible:stroke-3 group-hover:stroke-ink-2');
  const SAY: Record<string, [string, string]> = {
    ok: ['fill-ok', 'fill-on-color'],
    no: ['fill-paper-3', 'fill-mute'],
    ask: ['fill-acc', 'fill-on-color'],
    warn: ['fill-warn', 'fill-ink'],
    bad: ['fill-bad', 'fill-on-color'],
  };
  const ZONE: Record<string, [string, string, string]> = {
    a: ['fill-zone-a', 'stroke-zone-a-line', 'fill-zone-a-ink'],
    b: ['fill-zone-b', 'stroke-zone-b-line', 'fill-zone-b-ink'],
    c: ['fill-zone-c', 'stroke-zone-c-line', 'fill-zone-c-ink'],
  };
  const CLOUD: Record<string, string> = { ok: 'stroke-ok stroke-3 fill-ok-t', bad: 'stroke-bad stroke-3 fill-bad-t', warn: 'stroke-warn stroke-3 fill-warn-t', in: 'stroke-acc stroke-3 fill-sheet' };

  /** dónde termina el cable de cada interfaz */
  const end = (seg: string) => (seg === WAN_SEG ? INET : SEGS[seg] ? { x: SEGS[seg].x, y: SEGS[seg].y } : INET);
  /** etiqueta de cada interfaz, pegada al lado de la tarjeta del router por donde sale su cable */
  const mid = (n: GNode, seg: string, w: number) => {
    const e = end(seg);
    const ux = e.x - n.x,
      uy = e.y - n.y;
    if (Math.abs(ux) >= Math.abs(uy)) return { x: n.x + Math.sign(ux) * (RW / 2 + 8 + w / 2), y: n.y - RH / 2 + 2 };
    return { x: n.x - 12 - w / 2, y: uy < 0 ? n.y - RH / 2 - 24 : n.y + RH / 2 + 24 };
  };
  const gwNote = (n: GNode) => {
    const g = gwOf(n);
    const i = mainIf(n);
    if (!g) return { t: 'sin gateway', bad: true };
    if (i && !sameNet(g, i.ip, i.prefix)) return { t: `gw ${g} (¡otra red!)`, bad: true };
    return { t: `gw ${g}`, bad: false };
  };

  // ---------- la trama del tramo ----------
  const CELLS: [keyof Hdr, string][] = [
    ['smac', 'MAC origen'],
    ['dmac', 'MAC destino'],
    ['sip', 'IP origen'],
    ['dip', 'IP destino'],
    ['ttl', 'TTL'],
  ];
  const changed = (k: keyof Hdr) => !!G.hdr && !!G.phdr && G.hdr[k] !== G.phdr[k];
  const sub = (k: keyof Hdr, h: Hdr) => (k === 'smac' || k === 'dmac' ? whoMac(String(h[k])) : k === 'sip' && h.nat ? 'NAT' : '');
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14" aria-live="polite" data-route-bar>
  <div class="flex flex-wrap gap-x-3 gap-y-1 items-baseline mb-1">
    <b class="text-[14.5px]">Tabla de rutas de {who?.name ?? '—'}</b>
    <span class="text-[13px] text-mute">{dst ? `¿por dónde va ${dst}?` : 'cada fila: una red y por dónde se llega a ella'}</span>
  </div>
  {#if rows.length}
    <div class="flex flex-wrap gap-2">
      {#each rows as r (rkey(r) + (r.via ?? '') + r.dev)}
        {@const hit = !!dst && usable(who!, r) && sameNet(dst, r.dst, r.prefix)}
        {@const win = isWin(r)}
        <span class={[RT, win ? 'border-acc bg-acc-t' : hit ? 'border-line-2 border-dashed' : 'border-line', dst && !hit && !win ? 'opacity-55' : '', !usable(who!, r) ? 'line-through text-bad-ink' : '']} data-route={rkey(r)} data-win={win || undefined}>
          {rtxt(r)}{#if r.dev === 'wan'}<span class="text-mute">(Internet)</span>{:else if who?.kind === 'router'}<span class="text-mute">por {r.dev}</span>{/if}
          {#if win}<b class="font-body text-[11px] text-acc-d tracking-[0.03em]">GANA</b>{/if}
        </span>
      {/each}
    </div>
  {:else}
    <p class="m-0 text-[13.5px] text-mute">Sin rutas: este equipo no tiene IP.</p>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-gw > *|.coach'}>
  <svg viewBox="0 0 1200 560" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/560]" role="group" aria-label="Las redes de la escuela unidas por el router">
    <defs>
      <filter id="gsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>

    {#each segs as z (z.id)}
      {@const c = ZONE[z.tone]}
      <g aria-hidden="true">
        <rect x={z.z[0]} y={z.z[1]} width={z.z[2]} height={z.id === 'lab' && !segs.some((x) => x.id === 'taller') ? 436 : z.z[3]} rx="16" class={[c[0], c[1], 'stroke-[1.5]']} stroke-dasharray="7 5" />
        <text x={z.right ? z.z[0] + z.z[2] - 16 : z.z[0] + 16} y={z.z[1] + 24} text-anchor={z.right ? 'end' : 'start'} class={['font-display font-bold text-[16px] tracking-[0.02em]', c[2]]}>{z.name}</text>
        <text x={z.right ? z.z[0] + z.z[2] - 16 : z.z[0] + 16} y={z.z[1] + 43} text-anchor={z.right ? 'end' : 'start'} class={['font-mono text-[14px] font-semibold', c[2]]}>{z.net}</text>
      </g>
    {/each}

    <!-- cables -->
    {#each S.nodes as n (n.id)}
      {#each n.ifs as i (i.name)}
        {@const e = end(i.seg)}
        {#if i.seg !== WAN_SEG || S.internet}
          <path d="M{n.x} {n.y}L{e.x} {e.y}" class={['fill-none stroke-[3.5]', i.seg === WAN_SEG ? 'stroke-cable-2' : n.on ? 'stroke-signal' : 'stroke-bad']} stroke-linecap="round" stroke-dasharray={i.seg === WAN_SEG ? '8 6' : n.on ? undefined : '6 7'} />
        {/if}
      {/each}
    {/each}

    {#if S.internet}
      <g data-inet>
        <path d="M{INET.x - 70} {INET.y + 26}h128a30 30 0 0 0 0-60 42 42 0 0 0-78-14 32 32 0 0 0-50 74z" class={CLOUD[G.mark.inet ?? ''] ?? 'fill-sheet stroke-line-2 stroke-[1.5]'} />
        <text x={INET.x - 6} y={INET.y + 3} class="font-display font-bold text-[18px] fill-ink" text-anchor="middle">Internet</text>
        <text x={INET.x + 104} y={INET.y - 8} class="font-mono text-[13px] fill-ink-2">{WAN[0].name}</text>
        <text x={INET.x + 104} y={INET.y + 10} class="font-mono text-[13px] fill-ink-2">{WAN[0].ip}</text>
      </g>
    {/if}

    <!-- switches -->
    {#each segs as z (z.id)}
      {@const cnt = S.nodes.filter((n) => n.ifs.some((i) => i.seg === z.id))}
      <g aria-hidden="true">
        <rect x={z.x - 64} y={z.y - 21} width="128" height="42" rx="8" class="fill-hw-body" filter="url(#gsh)" />
        {#each Array(6) as _, k}<rect x={z.x - 54 + k * 18.5} y={z.y - 1} width="13" height="9" rx="2" class={['stroke-hw-dim', k < cnt.length && cnt[k].on ? 'fill-led' : 'fill-hw-port']} />{/each}
        <text x={z.x - 54} y={z.y - 7} class="font-body text-[11px] font-semibold fill-code-ink">Switch</text>
      </g>
    {/each}

    <!-- etiquetas de interfaz de los routers -->
    {#each S.nodes.filter((n) => n.kind === 'router') as r (r.id)}
      {#each r.ifs.filter((i) => i.seg !== WAN_SEG || S.internet) as i (i.name)}
        {@const lab = `${i.name} · ${i.ip}`}
        {@const w = lab.length * 7.8 + 18}
        {@const m = mid(r, i.seg, w)}
        <g aria-hidden="true" data-if={r.id + '-' + i.name}>
          <rect x={m.x - w / 2} y={m.y - 11} width={w} height="22" rx="11" class="fill-ink" />
          <text x={m.x} y={m.y + 4.5} text-anchor="middle" class="font-mono text-[12.5px] font-semibold fill-paper">{lab}</text>
        </g>
      {/each}
    {/each}

    <!-- equipos -->
    {#each S.nodes as n (n.id)}
      {@const mk = G.mark[n.id]}
      {@const dim = !n.on}
      {@const i = mainIf(n)}
      {@const rt = n.kind === 'router'}
      {@const w = rt ? RW : CW}
      {@const h = rt ? RH : CH}
      <g
        class="group cursor-pointer focus-visible:outline-none"
        data-node={n.id}
        role="button"
        tabindex="0"
        aria-label={`${n.name}, ${rt ? n.ifs.map((x) => x.ip).join(', ') : (i?.ip ?? 'sin IP')}`}
        onclick={() => pick(n.id)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(n.id)}
      >
        <g opacity={dim ? 0.5 : 1}>
          <rect x={n.x - w / 2} y={n.y - h / 2} width={w} height={h} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(mk, G.sel === n.id)]} filter="url(#gsh)" />
          <rect x={n.x - w / 2 + 11} y={n.y - 19} width="38" height="38" rx="8" class={rt ? 'fill-ink' : 'fill-paper-2'} />
          <g class={rt ? 'gl gl-r' : 'gl'}>{@html glyph(n.kind, n.x - w / 2 + 30, n.y)}</g>
          {#if rt}
            <text x={n.x - w / 2 + 58} y={n.y - 3} class="font-display font-bold text-[18px] fill-ink">{n.name}</text>
            <text x={n.x - w / 2 + 58} y={n.y + 16} class="font-body text-[13px] fill-mute">{dim ? 'apagado' : n.fwd ? 'reenvía paquetes' : 'NO reenvía'}</text>
          {:else}
            <text x={n.x - w / 2 + 58} y={n.y - 14} class="font-display font-bold text-[18px] fill-ink">{n.name}</text>
            <text x={n.x - w / 2 + 58} y={n.y + 6} class="font-mono text-[14.5px] font-semibold fill-ink">{i ? `${i.ip}/${i.prefix}` : 'sin IP'}</text>
            {#if dim}
              <text x={n.x - w / 2 + 58} y={n.y + 25} class="font-body text-[13px] fill-mute">apagado / sin cable</text>
            {:else}
              {@const g = gwNote(n)}
              <text x={n.x - w / 2 + 58} y={n.y + 25} class={['font-mono text-[13px]', g.bad ? 'fill-bad-ink font-bold' : 'fill-ink-2']}>{g.t}</text>
            {/if}
          {/if}
        </g>
        {#if G.say[n.id]}
          {@const s = G.say[n.id]}
          {@const sw = s.t.length * 7.4 + 22}
          <g class="pointer-events-none" data-say={s.k}>
            <rect x={n.x - sw / 2} y={n.y - h / 2 - 34} width={sw} height="26" rx="13" class={SAY[s.k][0]} />
            <path d="M{n.x - 6} {n.y - h / 2 - 9}l6 7 6-7z" class={SAY[s.k][0]} />
            <text x={n.x} y={n.y - h / 2 - 16} text-anchor="middle" class={['font-body font-bold text-[13px]', SAY[s.k][1]]}>{s.t}</text>
          </g>
        {/if}
      </g>
    {/each}
    <g id="pk-gw"></g>
  </svg>
</div>

<div class="py-1.5 px-3 border-t border-line bg-sheet min-h-[58px] grid grid-cols-[7.5em_1fr] max-md:grid-cols-1 gap-x-3 gap-y-1 items-center" aria-live="polite" data-hdr>
  <p class="m-0 text-[13px] leading-tight text-ink-2"><b class="text-ink">La trama</b><span class="max-md:hidden"><br /></span><span class="md:hidden"> · </span>{G.hdr ? (G.phdr ? 'amarillo: lo que cambió' : 'de este tramo') : 'de cada tramo'}</p>
  {#if G.hdr}
    {@const h = G.hdr}
    <div class="grid grid-cols-[1fr_1fr_1fr_1fr_auto] max-md:grid-cols-2 gap-1.5">
      {#each CELLS as [k, lab] (k)}
        <div class={['rounded-lg border-[1.5px] py-0.5 px-2 min-w-0 [transition:background-color_0.3s,border-color_0.3s]', changed(k) ? 'bg-warn-t border-warn' : 'bg-sheet-2 border-line', k === 'ttl' ? 'max-md:col-span-2' : '']} data-cell={k} data-changed={changed(k) || undefined}>
          <span class="flex gap-1.5 items-baseline min-w-0"><span class={['text-[11.5px] font-bold whitespace-nowrap', k === 'smac' || k === 'dmac' ? 'text-l2' : 'text-l3']}>{lab}</span>{#if sub(k, h)}<span class="text-[11.5px] text-ink-2 font-semibold truncate">{sub(k, h)}</span>{/if}</span>
          <code class="block text-[13.5px] max-sm:text-[12.5px] font-bold truncate bg-transparent p-0">{h[k]}</code>
        </div>
      {/each}
    </div>
  {:else}
    <p class="m-0 text-[13.5px] text-mute">Al hacer un ping verás aquí la <b class="text-ink-2">MAC</b> y la <b class="text-ink-2">IP</b> de origen y destino, y el <b class="text-ink-2">TTL</b>, tramo a tramo. Fíjate en qué cambia al cruzar el router.</p>
  {/if}
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Usa <b>Pruébalo tú</b> para hacer un ping. Arriba verás qué ruta elige cada equipo y abajo, la trama de cada tramo. Pulsa un equipo para ver su ficha.'}</p>
</div>

<style>
  /* el dibujo del equipo llega con {@html}; los sobres los crea run.svelte.ts */
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gl-r :global(*) { stroke: var(--paper); }
  :global(#pk-gw .pkt .bd) { fill: var(--ink); }
  :global(#pk-gw .pkt path) { stroke: var(--paper); }
  :global(#pk-gw .pkt.arp .bd) { fill: var(--warn); }
  :global(#pk-gw .pkt.arp path) { stroke: var(--ink); }
  :global(#pk-gw .pkt.rep .bd) { fill: var(--l2); }
  :global(#pk-gw .pkt.rep path) { stroke: var(--ink); }
  :global(#pk-gw .pkt.echo .bd) { fill: var(--acc); }
  :global(#pk-gw .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-gw .pkt.err .bd) { fill: var(--bad); }
  :global(#pk-gw .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-gw .pkt.arp .lb rect) { fill: var(--warn-ink); }
  :global(#pk-gw .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-gw .pkt.err .lb rect) { fill: var(--bad-ink); }
  :global(#pk-gw .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
