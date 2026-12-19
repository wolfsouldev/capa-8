<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, ev, rtr, seg, overlaps, key } from './store.svelte';
  import { X, POS } from './run.svelte';
  import { toneOf, ZC, IFACE, ENL } from './scene';
  import { UI } from '../shell/ui.svelte';
  import { isIp, netOf, sameNet, type RIf } from '../../engine/subnet';

  const S = $derived(G.S);
  const lans = Object.keys(X);
  const ov = $derived(new Set((['r1', 'r2'] as const).flatMap((id) => (rtr(id) ? overlaps(rtr(id)!).flat().map((n) => id + '-' + n) : []))));
  const ifOf = (rid: string, name: string) => rtr(rid)?.ifs.find((i) => i.name === name);
  const ifTxt = (i?: RIf) => (i && isIp(i.ip) ? `${i.name} ${i.ip}/${i.p}` : `${i?.name ?? '?'} sin IP`);
  const bad = (rid: string, i?: RIf) => !i || !isIp(i.ip) || ov.has(rid + '-' + i.name);
  const MK: Record<string, string> = { in: 'stroke-acc stroke-3 fill-acc-t', ok: 'stroke-ok stroke-3 fill-ok-t', bad: 'stroke-bad stroke-3 fill-bad-t', warn: 'stroke-warn stroke-3 fill-warn-t' };
  const card = (id: string) => MK[G.mark[id] ?? ''] ?? (G.node === id ? 'stroke-acc stroke-3 fill-sheet' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc group-focus-visible:stroke-3');
  function pick(id: string) {
    G.node = id;
    ev('sel-' + id);
    UI.side = 'ficha';
  }
  const hostNote = (id: string) => {
    const h = seg(id)?.host;
    if (!h || !isIp(h.ip)) return { t: 'sin IP', bad: true };
    const [rid, nm] = IFACE[id];
    const i = ifOf(rid, nm);
    if (!h.gw) return { t: 'sin gateway', bad: true };
    if (!sameNet(h.gw, h.ip, h.p)) return { t: `gw ${h.gw} (otra red)`, bad: true };
    if (!i || i.ip !== h.gw) return { t: `gw ${h.gw} (no es R)`, bad: true };
    return { t: `gw ${h.gw}`, bad: false };
  };
  const pill = (x: number, y: number, t: string) => ({ x, y, t, w: t.length * 7.4 + 18 });
</script>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-sn > *|.coach'}>
  <svg viewBox="0 0 1200 600" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[2/1]" role="group" aria-label="Las redes de la escuela, R1, R2 y el nodo de la universidad">
    <defs>
      <filter id="snsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>

    <!-- zonas de cada red -->
    {#each lans as id (id)}
      {@const t = toneOf(S.needs, id) ?? 'a'}
      {@const [rid, nm] = IFACE[id]}
      {@const i = ifOf(rid, nm)}
      <g aria-hidden="true" data-zone={id}>
        <rect x={X[id] - 99} y="330" width="198" height="252" rx="14" class={[ZC[t].fill, ZC[t].line, 'stroke-[1.5]']} stroke-dasharray="7 5" />
        <text x={X[id] - 85} y="354" class={['font-display font-bold text-[16px]', ZC[t].ink]}>{seg(id)?.name}</text>
        <text x={X[id] - 85} y="374" class={['font-mono text-[13.5px] font-semibold', ZC[t].ink]}>{i && isIp(i.ip) ? `${netOf(i.ip, i.p)}/${i.p}` : 'sin red'}</text>
      </g>
    {/each}

    <!-- cables -->
    <path d="M600 90V188" class="fill-none stroke-cable-2 stroke-[3.5]" stroke-linecap="round" />
    <path d="M690 218H970" class="fill-none stroke-signal stroke-[3.5]" stroke-linecap="round" />
    {#each lans as id (id)}
      {@const from = id === 'taller' ? POS.r2 : POS.r1}
      <path d="M{from.x} {from.y + 30}L{X[id]} 330" class="fill-none stroke-signal stroke-[3.5]" stroke-linecap="round" />
    {/each}
    <text x="488" y="144" text-anchor="middle" class="font-mono text-[12.5px] fill-mute">10.255.0.0/30</text>

    <!-- etiquetas de interfaz -->
    {#each [
      { rid: 'core', i: ifOf('core', 'eth0'), p: pill(716, 112, ifTxt(ifOf('core', 'eth0'))) },
      { rid: 'r1', i: ifOf('r1', 'eth0'), p: pill(716, 168, ifTxt(ifOf('r1', 'eth0'))) },
      { rid: 'r1', i: ifOf(...ENL.r1), p: pill(800, 196, ifTxt(ifOf(...ENL.r1))) },
      { rid: 'r2', i: ifOf(...ENL.r2), p: pill(880, 242, ifTxt(ifOf(...ENL.r2))) },
      ...lans.map((id) => ({ rid: IFACE[id][0], i: ifOf(...IFACE[id]), p: pill(X[id], 308, ifTxt(ifOf(...IFACE[id]))) })),
    ] as e (e.rid + (e.i?.name ?? '') + e.p.y)}
      {@const b = bad(e.rid, e.i)}
      <g aria-hidden="true" data-if={e.rid + '-' + e.i?.name} data-bad={b || undefined}>
        <rect x={e.p.x - e.p.w / 2} y={e.p.y - 11} width={e.p.w} height="22" rx="11" class={b ? 'fill-bad' : 'fill-ink'} />
        <text x={e.p.x} y={e.p.y + 4.5} text-anchor="middle" class="font-mono text-[12.5px] font-semibold fill-paper">{e.p.t}</text>
      </g>
    {/each}

    <!-- routers -->
    {#each [{ id: 'core', w: 230, sub: 'red de la universidad' }, { id: 'r1', w: 180, sub: 'router de la escuela' }, { id: 'r2', w: 180, sub: 'router del taller' }] as r (r.id)}
      {@const p = POS[r.id]}
      <g class="group cursor-pointer outline-none" role="button" tabindex="0" data-node={r.id} aria-label={`${rtr(r.id)?.name}, ${r.sub}`} onclick={() => pick(r.id)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(r.id)}>
        <rect x={p.x - r.w / 2} y={p.y - 29} width={r.w} height="58" rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', card(r.id)]} filter="url(#snsh)" />
        <rect x={p.x - r.w / 2 + 10} y={p.y - 18} width="36" height="36" rx="8" class="fill-ink" />
        <g class="gl gl-r">{@html glyph('router', p.x - r.w / 2 + 28, p.y)}</g>
        <text x={p.x - r.w / 2 + 56} y={p.y - 3} class="font-display font-bold text-[18px] fill-ink">{rtr(r.id)?.name}</text>
        <text x={p.x - r.w / 2 + 56} y={p.y + 15} class="font-body text-[12.5px] fill-mute">{r.sub}</text>
      </g>
    {/each}

    <!-- equipos de prueba -->
    {#each lans as id (id)}
      {@const h = seg(id)?.host}
      {@const p = POS[id]}
      {@const nt = hostNote(id)}
      <g class="group cursor-pointer outline-none" role="button" tabindex="0" data-node={id} aria-label={`${h?.name}, ${h?.ip || 'sin IP'}`} onclick={() => pick(id)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(id)}>
        <rect x={p.x - 88} y={p.y - 40} width="176" height="80" rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', card(id)]} filter="url(#snsh)" />
        <rect x={p.x - 78} y={p.y - 30} width="32" height="32" rx="7" class="fill-paper-2" />
        <g class="gl">{@html glyph(id === 'wifi' ? 'laptop' : 'pc', p.x - 62, p.y - 14)}</g>
        <text x={p.x - 38} y={p.y - 16} class="font-display font-bold text-[15px] fill-ink">{h?.name}</text>
        <text x={p.x - 78} y={p.y + 15} class="font-mono text-[13.5px] font-semibold fill-ink">{h && isIp(h.ip) ? `${h.ip}/${h.p}` : 'sin IP'}</text>
        <text x={p.x - 78} y={p.y + 32} class={['font-mono text-[12.5px]', nt.bad ? 'fill-bad-ink font-bold' : 'fill-ink-2']}>{nt.t}</text>
      </g>
    {/each}
    <g id="pk-sn"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Elige abajo desde dónde y a quién, y pulsa <b>Probar</b>: el paquete recorre las redes y cada router explica qué ruta usa. <b>Comprobar todo</b> prueba todas las parejas de golpe.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gl-r :global(*) { stroke: var(--paper); }
  :global(#pk-sn .pkt .bd) { fill: var(--acc); }
  :global(#pk-sn .pkt path) { stroke: var(--paper); }
  :global(#pk-sn .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-sn .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-sn .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-sn .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
