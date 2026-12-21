<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, ana, shareNow, pos, linkPts, portPt, nameOf, between, FC, SWW, SWH, HW, HH } from './store.svelte';
  import { explain } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { trace, ifName, near, isSw, stpRole, physUp, linkAt, useKey, type LLink, type Edge } from '../../engine/lacp';

  const S = $derived(G.S);
  const A = $derived(ana());
  const SH = $derived(shareNow(A));

  const edgeOf = (l: LLink) => A.edges.find((e) => e.links.includes(l));
  const blocked = (l: LLink) => {
    const e = edgeOf(l);
    return !!e && A.blocked.includes(e);
  };
  /** hebras: cada conexión de cada flujo, cable por cable, con su sentido */
  const strands = $derived.by(() => {
    if (!G.flows) return [] as { l: LLink; from: string; flow: string; lost: boolean }[];
    const out: { l: LLink; from: string; flow: string; lost: boolean }[] = [];
    for (const s of SH.streams) {
      if (s.nopath || (!s.lost && s.rate < 0.5)) continue;
      const f = S.flows.find((x) => x.id === s.flow)!;
      const tr = trace(S, A, { src: f.src, dst: f.dst, sport: s.sport, dport: f.dport });
      if (!tr) continue;
      let dead = false;
      for (const h of tr.hops) {
        if (dead) break;
        for (const l of h.links) out.push({ l, from: h.step.from, flow: s.flow, lost: l.mute != null });
        if (h.links.some((l) => l.mute != null)) dead = true;
      }
    }
    return out;
  });
  const strandsOn = (l: LLink) => strands.filter((x) => x.l.id === l.id);
  const use = (l: LLink) => Object.entries(SH.use).filter(([k]) => k.startsWith(l.id + '>')).reduce((a, [, v]) => a + v, 0);
  const full = (l: LLink) => Object.entries(SH.use).some(([k, v]) => k.startsWith(l.id + '>') && v >= l.speed - 0.5);
  const fmt = (v: number) => (v >= 999.5 ? (v / 1000).toFixed(v % 1000 < 50 ? 0 : 1) + ' G' : Math.round(v) + ' M');
  const W: Record<number, number> = { 100: 3, 1000: 5 };

  function pick(id: string) {
    G.sel = id;
    G.port = null;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  function pickPort(dev: string, n: number) {
    G.sel = dev;
    G.port = `${dev}:${n}`;
    gev.add('sel-' + dev);
    gev.add(`port-sel-${dev}-${n}`);
    UI.side = 'ficha';
  }
  function pickLink(id: string) {
    G.sel = 'link:' + id;
    G.port = null;
    gev.add('sel-link-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());

  /** óvalo de cada canal, por encima de sus cables */
  const pos2 = $derived.by(() =>
    A.groups
      .filter((g) => g.bundled.length && g.dev === (between(linkAt(S, g.dev, g.bundled[0])!) ? 'nucleo' : g.dev))
      .map((g) => {
        const ls = g.bundled.map((n) => linkAt(S, g.dev, n)!).filter(Boolean);
        const mids = ls.map((l) => {
          const [p, q] = linkPts(l);
          return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, v: Math.abs(q.y - p.y) > Math.abs(q.x - p.x) };
        });
        const xs = mids.map((m) => m.x),
          ys = mids.map((m) => m.y);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
          cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const v = mids[0]?.v;
        const rx = v ? (Math.max(...xs) - Math.min(...xs)) / 2 + 24 : 20;
        const ry = v ? 20 : (Math.max(...ys) - Math.min(...ys)) / 2 + 22;
        const between2 = between(ls[0]);
        return { g, cx, cy: between2 ? cy - 30 : cy, rx, ry, v };
      }),
  );
  const flagC: Record<string, [string, string, string]> = {
    P: ['fill-ok', 'fill-on-color', 'P'],
    I: ['fill-warn', 'fill-ink', 'I'],
    s: ['fill-warn', 'fill-ink', 's'],
    D: ['fill-paper-3', 'fill-mute', 'D'],
    E: ['fill-bad', 'fill-on-color', '!'],
  };
  const portLook = (dev: string, n: number, l: LLink) => {
    const pi = A.ports[`${dev}:${n}`];
    if (pi.flag !== '-') return flagC[pi.flag];
    if (between(l)) {
      const e = edgeOf(l);
      if (e && stpRole(A, e, dev) === 'alt') return ['fill-warn', 'fill-ink', 'A'];
    }
    return ['fill-paper-3', 'fill-ink-2', ''];
  };
  const totDl = $derived(['d1', 'd2', 'd3', 'd4'].reduce((a, k) => a + (S.flows.find((f) => f.id === k)?.on ? (SH.flows[k]?.rate ?? 0) : 0), 0));
  const wantDl = $derived(S.flows.filter((f) => f.id.startsWith('d') && f.on).reduce((a, f) => a + f.mbps, 0));
  const inRate = (id: string) => S.flows.filter((f) => f.on && f.dst === id).reduce((a, f) => a + (SH.flows[f.id]?.rate ?? 0), 0);
  const inWant = (id: string) => S.flows.filter((f) => f.on && f.dst === id).reduce((a, f) => a + f.mbps, 0);
  const lbOf = (id: string) => S.sw.find((s) => s.id === id)?.lb;
  const mutes = $derived(S.links.filter((l) => l.mute != null));
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-4 gap-y-1.5 items-center" data-legend>
  {#each A.groups.filter((g) => g.ch === 1 && between(linkAt(S, g.dev, g.members[0]) ?? S.links[0])) as g (g.dev + g.ch)}
    <span class={['inline-flex gap-1.5 items-baseline rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', g.err ? 'bg-bad-t border-bad text-bad-ink' : g.up ? 'bg-ok-t border-ok text-ok-ink' : 'bg-warn-t border-warn text-warn-ink']} data-po-chip={`${g.dev}-${g.ch}`}>
      {nameOf(g.dev).replace('SW-', '')} Po{g.ch}: {g.err ? 'err-disabled' : g.up ? `${g.bundled.length} de ${g.members.length} cables` : 'no sube'}
    </span>
  {/each}
  {#if !A.groups.some((g) => g.ch === 1)}
    <span class="inline-flex rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold bg-warn-t border-warn text-warn-ink" data-po-chip="none">Sin canal entre los switches</span>
  {/if}
  {#if wantDl}
    <span class="text-[13.5px] text-ink-2" data-dl>Descargas: <b class={totDl >= wantDl - 1 ? 'text-ok-ink' : 'text-bad-ink'}>{Math.round(totDl)}</b> de {wantDl} Mb/s</span>
  {/if}
  <span class="flex flex-wrap gap-2 text-[12.5px] text-ink-2" aria-hidden="true">
    <span class="inline-flex items-center gap-1"><i class="w-4 h-4 rounded-full bg-ok inline-grid place-items-center text-[10px] not-italic font-bold text-on-color">P</i>en el canal</span>
    <span class="inline-flex items-center gap-1"><i class="w-4 h-4 rounded-full bg-warn inline-grid place-items-center text-[10px] not-italic font-bold text-ink">s</i>suspendido</span>
    <span class="inline-flex items-center gap-1"><i class="w-4 h-4 rounded-full bg-warn inline-grid place-items-center text-[10px] not-italic font-bold text-ink">A</i>bloqueado por STP</span>
  </span>
  {#if mutes.length}
    <span class="ml-auto inline-flex items-center gap-2 rounded-lg border-[1.5px] border-warn bg-warn-t py-0.5 px-2 text-[13px]" data-clock>
      <b class="font-mono text-[14px]">t = {Math.floor(G.clock - Math.min(...mutes.map((l) => l.mute!)))} s</b><span class="text-ink-2">desde la avería</span>
    </span>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-la > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="Los switches, sus cables, los canales y el tráfico">
    <defs>
      <filter id="lsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>

    <!-- cables -->
    {#each S.links as l (l.id)}
      {@const [p, q] = linkPts(l)}
      {@const live = physUp(S, l)}
      {@const blk = live && blocked(l)}
      {@const unused = live && !blk && !edgeOf(l)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`Cable ${nameOf(l.a.dev)} a ${nameOf(l.b.dev)}${!live ? ', cortado' : l.mute != null ? ', avería silenciosa' : blk ? ', bloqueado por STP' : unused ? ', sin usar' : ''}`} onclick={() => pickLink(l.id)} onkeydown={key(() => pickLink(l.id))} data-link={l.id} data-blocked={blk || undefined} data-down={!live || undefined}>
        <path d="M{p.x} {p.y}L{q.x} {q.y}" class="stroke-transparent stroke-[16]" />
        <path d="M{p.x} {p.y}L{q.x} {q.y}" class={['fill-none [transition:stroke_0.3s]', !live ? 'stroke-bad' : l.mute != null ? 'stroke-warn' : blk || unused ? 'stroke-cable-2' : 'stroke-ink', G.sel === 'link:' + l.id ? 'sel' : 'group-hover:stroke-acc group-focus-visible:stroke-acc']} stroke-width={W[l.speed]} stroke-linecap="round" stroke-dasharray={!live ? '7 7' : blk || unused ? '10 8' : undefined} />
      </g>
    {/each}

    <!-- canales -->
    {#each pos2 as o (o.g.dev + o.g.ch)}
      <g class="pointer-events-none" data-po={`${o.g.dev}-${o.g.ch}`}>
        <ellipse cx={o.cx} cy={o.cy} rx={o.rx} ry={o.ry} class={['fill-none stroke-[2.5]', o.g.err ? 'stroke-bad' : 'stroke-acc']} />
        <rect x={o.v ? o.cx + o.rx + 6 : o.cx - 22} y={o.v ? o.cy - 11 : o.cy - o.ry - 26} width="44" height="22" rx="11" class={o.g.err ? 'fill-bad' : 'fill-acc'} />
        <text x={o.v ? o.cx + o.rx + 28 : o.cx} y={o.v ? o.cy + 4.5 : o.cy - o.ry - 10.5} text-anchor="middle" class="font-mono font-bold text-[12px] fill-on-color">Po{o.g.ch}</text>
      </g>
    {/each}

    <!-- tráfico: una hebra de color por conexión -->
    {#each S.links as l (l.id)}
      {@const ss = strandsOn(l)}
      {#if ss.length}
        {@const [p, q] = linkPts(l)}
        {@const n = Math.hypot(q.x - p.x, q.y - p.y) || 1}
        {#each ss as s, k (k)}
          {@const o = (k - (ss.length - 1) / 2) * 4.2}
          {@const ox = (-(q.y - p.y) / n) * o}
          {@const oy = ((q.x - p.x) / n) * o}
          {@const fw = near(l, s.from) === l.a}
          <path d="M{(fw ? p.x : q.x) + ox} {(fw ? p.y : q.y) + oy}L{(fw ? (s.lost ? (p.x + q.x) / 2 : q.x) : s.lost ? (p.x + q.x) / 2 : p.x) + ox} {(fw ? (s.lost ? (p.y + q.y) / 2 : q.y) : s.lost ? (p.y + q.y) / 2 : p.y) + oy}" class={['fill-none flow pointer-events-none', FC[s.flow][0]]} stroke-width="2.6" stroke-linecap="round" data-strand={s.flow} />
        {/each}
      {/if}
    {/each}

    <!-- carga de cada cable -->
    {#each S.links as l (l.id)}
      {@const u = use(l)}
      {@const [p, q] = linkPts(l)}
      {@const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }}
      {@const bt = between(l)}
      {@const lift = bt ? (Number(l.id.slice(1)) % 2 ? 8 : 40) : 0}
      {#if l.mute != null && physUp(S, l)}
        <g class="pointer-events-none" transform="translate({m.x} {m.y + (bt ? -10 : 0)})" data-mute={l.id}><rect x="-26" y="-11" width="52" height="22" rx="11" class="fill-warn" /><text y="4.5" text-anchor="middle" class="font-body font-bold text-[12px] fill-ink">muda</text></g>
      {:else if !physUp(S, l)}
        <g class="pointer-events-none" transform="translate({m.x} {m.y})"><circle r="11" class="fill-bad" /><path d="M-4.5 -4.5l9 9M4.5 -4.5l-9 9" class="stroke-on-color stroke-[2.4]" stroke-linecap="round" /></g>
      {:else if u >= 0.5 && (bt || !isSw(S, l.b.dev))}
        {@const t = fmt(u)}
        {@const w = t.length * 7 + 14}
        {@const y = bt ? m.y + lift : p.y + (q.y - p.y) * 0.66}
        {@const x = bt ? m.x : p.x + (q.x - p.x) * 0.66}
        <g class="pointer-events-none" data-use={l.id}>
          <rect x={x - w / 2} y={y - 10} width={w} height="20" rx="10" class={['stroke-[1.3]', full(l) ? 'fill-bad-t stroke-bad' : 'fill-sheet stroke-line-2']} />
          <text x={x} y={y + 4.5} text-anchor="middle" class={['font-mono text-[11.5px] font-bold', full(l) ? 'fill-bad-ink' : 'fill-ink-2']}>{t.replace(' ', '\u00a0')}</text>
        </g>
      {/if}
    {/each}

    <!-- switches -->
    {#each S.sw as s (s.id)}
      {@const mk = G.mark[s.id]}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${s.name}`} onclick={() => pick(s.id)} onkeydown={key(() => pick(s.id))} data-node={s.id}>
        <rect x={s.x - SWW / 2} y={s.y - SWH / 2} width={SWW} height={SWH} rx="12" class={['fill-hw-body [transition:stroke_0.2s]', mk === 'ok' ? 'stroke-ok stroke-[4]' : mk === 'bad' ? 'stroke-bad stroke-[4]' : G.sel === s.id ? 'stroke-acc stroke-3' : 'stroke-transparent group-hover:stroke-acc group-focus-visible:stroke-acc group-focus-visible:stroke-3']} filter="url(#lsh)" />
        <text x={s.x} y={s.y - 2} text-anchor="middle" class="font-display font-bold text-[16.5px] fill-code-ink">{s.name}</text>
        <text x={s.x} y={s.y + 16} text-anchor="middle" class="font-mono text-[11.5px] fill-code-ink">reparto {lbOf(s.id)}{A.root === s.id ? '  raíz STP' : ''}</text>
      </g>
    {/each}

    <!-- puertos -->
    {#each S.sw as s (s.id)}
      {#each s.ports as p (p.n)}
        {@const l = linkAt(S, s.id, p.n)}
        {#if l}
          {@const at = portPt(s.id, p.n)}
          {@const [fill, ink, ch] = portLook(s.id, p.n, l)}
          {@const k = `${s.id}:${p.n}`}
          {@const c = pos(s.id)}
          {@const inX = Math.abs(at.y - c.y) > SWH / 2 ? at.x : at.x + (at.x > c.x ? -30 : 30)}
          {@const inY = Math.abs(at.y - c.y) > SWH / 2 ? (at.y > c.y ? c.y + SWH / 2 - 8 : c.y - SWH / 2 + 15) : at.y + 4}
          <text x={inX} y={inY} text-anchor="middle" class="font-mono text-[10.5px] fill-code-ink pointer-events-none" aria-hidden="true">{p.n}</text>
          <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${s.name} ${ifName(p.n)}: ${A.ports[k].why || A.ports[k].flag}`} onclick={() => pickPort(s.id, p.n)} onkeydown={key(() => pickPort(s.id, p.n))} data-port={k} data-flag={A.ports[k].flag}>
            <circle cx={at.x} cy={at.y} r="11.5" class={[fill, p.err ? 'stroke-bad stroke-[3]' : G.port === k ? 'stroke-acc stroke-[3]' : 'stroke-sheet stroke-2 group-hover:stroke-acc group-focus-visible:stroke-acc']} />
            <text x={at.x} y={at.y + 4.5} text-anchor="middle" class={['font-display font-extrabold text-[12.5px] pointer-events-none', ink]}>{ch}</text>
          </g>
        {/if}
      {/each}
    {/each}

    <!-- equipos -->
    {#each S.hosts as h (h.id)}
      {@const mk = G.mark[h.id]}
      {@const r = inRate(h.id)}
      {@const want = inWant(h.id)}
      {@const hi = A.hosts[h.id]}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${h.name}, ${h.ip}`} onclick={() => pick(h.id)} onkeydown={key(() => pick(h.id))} data-node={h.id}>
        <rect x={h.x - HW / 2} y={h.y - HH / 2} width={HW} height={HH} rx="10" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk === 'bad' ? 'fill-bad-t stroke-bad stroke-3' : G.sel === h.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc group-focus-visible:stroke-3']} filter="url(#lsh)" />
        <g class="gl">{@html glyph(h.kind, h.x - HW / 2 + 24, h.y - 6)}</g>
        <text x={h.x - HW / 2 + 44} y={h.y - 10} class="font-display font-bold text-[15px] fill-ink">{h.name}</text>
        <text x={h.x - HW / 2 + 44} y={h.y + 7} class="font-mono text-[11.5px] fill-ink-2">{h.ip}</text>
        {#if h.bond}
          <text x={h.x - HW / 2 + 12} y={h.y + 25} class={['font-mono text-[11px]', hi?.flap ? 'fill-bad-ink' : 'fill-ink-2']}>bond0 {h.bond.mode}{hi?.agg ? ' ×' + hi.active.length : ''}</text>
        {:else if want}
          <text x={h.x - HW / 2 + 12} y={h.y + 25} class={['font-mono text-[11.5px] font-bold', r >= want - 1 ? 'fill-ok-ink' : 'fill-bad-ink']}>recibe {Math.round(r)} de {want}</text>
        {/if}
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.4 + 22}
      {@const top = d.y - (isSw(S, id) ? SWH / 2 : HH / 2) - 34}
      <g class="pointer-events-none" data-say={id}>
        <rect x={d.x - w2 / 2} y={top} width={w2} height="26" rx="13" class={s.k === 'bad' ? 'fill-bad' : s.k === 'ok' ? 'fill-ok' : 'fill-acc'} />
        <text x={d.x} y={top + 18} text-anchor="middle" class="font-body font-bold text-[13px] fill-on-color">{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-la"></g>
  </svg>
</div>

<div class="py-1.5 px-3 border-t border-line bg-sheet min-h-[58px] grid grid-cols-[6.5em_1fr] max-md:grid-cols-1 gap-x-3 gap-y-1 items-center" data-flows>
  <p class="m-0 text-[13px] leading-tight text-ink-2"><b class="text-ink">El tráfico</b><span class="max-md:hidden"><br /></span><span class="md:hidden"> </span>(pulsa uno)</p>
  <div class="grid grid-cols-5 max-lg:grid-cols-3 max-sm:grid-cols-2 gap-1.5">
    {#each S.flows as f (f.id)}
      {@const r = SH.flows[f.id]}
      <button class={['rounded-lg border-[1.5px] py-0.5 px-2 min-w-0 text-left bg-sheet-2 cursor-pointer hover:border-acc disabled:opacity-55', f.on ? 'border-line' : 'border-dashed border-line']} onclick={() => explain(f.id)} disabled={!f.on || G.busy} data-flow={f.id}>
        <span class="flex gap-1.5 items-center min-w-0"><i class={['w-2.5 h-2.5 rounded-full flex-none', FC[f.id][1]]}></i><span class="text-[12px] font-bold truncate">{f.name}</span></span>
        <code class={['block text-[12.5px] font-bold truncate bg-transparent p-0', !f.on ? 'text-mute' : r && r.rate >= r.want - 1 ? 'text-ok-ink' : 'text-bad-ink']}>{f.on ? `${Math.round(r?.rate ?? 0)} de ${f.mbps}${r?.lost ? ' (perdido)' : ''}` : 'apagado'}</code>
      </button>
    {/each}
  </div>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Las hebras de colores son el tráfico: cada una va por el cable que eligió el hash. <b>P</b> es un cable dentro del canal; <b>A</b>, uno que STP bloquea. Pulsa un flujo de abajo para ver por qué va por donde va, o un cable para cortarlo.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .sel { stroke: var(--acc); }
  .flow { stroke-dasharray: 9 7; animation: flow 0.9s linear infinite; }
  @keyframes flow { to { stroke-dashoffset: -32; } }
  @media (prefers-reduced-motion: reduce) { .flow { animation: none; } }
  :global(#pk-la .pkt .bd) { fill: var(--ink); }
  :global(#pk-la .pkt path) { stroke: var(--paper); }
  :global(#pk-la .pkt.echo .bd) { fill: var(--acc); }
  :global(#pk-la .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-la .pkt.flow .bd) { fill: var(--zone-e-ink); }
  :global(#pk-la .pkt.lacp .bd) { fill: var(--zone-d-ink); }
  :global(#pk-la .pkt.lost .bd) { fill: var(--bad); }
  :global(#pk-la .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-la .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-la .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
