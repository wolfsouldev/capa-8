<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, eff, topo, pos, exitPt, portPt, nameOf, runT, skip, stName, ROLE, STATE, SWW, SWH, HW, HH, MW, MH } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { fwdLinks, linkLive, bidTxt, ifName, isSw, COST, type SLink } from '../../engine/stp';

  const S = $derived(G.S);
  const T = $derived(topo());
  const st = $derived(eff());
  const fwd = $derived(new Set(fwdLinks(S, st).map((l) => l.id)));
  const rootSw = $derived(T.roots.map((r) => S.sw.find((s) => s.id === r)!).filter(Boolean));

  const MK: Record<string, string> = {
    in: 'stroke-acc stroke-3 fill-acc-t',
    ok: 'stroke-ok stroke-3 fill-ok-t',
    warn: 'stroke-warn stroke-3 fill-warn-t',
    bad: 'stroke-bad stroke-3 fill-bad-t',
  };
  const SAY: Record<string, [string, string]> = {
    ok: ['fill-ok', 'fill-on-color'],
    no: ['fill-paper-3', 'fill-ink-2'],
    ask: ['fill-acc', 'fill-on-color'],
    warn: ['fill-warn', 'fill-ink'],
    bad: ['fill-bad', 'fill-on-color'],
  };
  /** color del puerto según su papel */
  const ROLEC: Record<string, [string, string]> = {
    root: ['fill-ok', 'fill-on-color'],
    desig: ['fill-acc', 'fill-on-color'],
    alt: ['fill-warn', 'fill-ink'],
    backup: ['fill-warn', 'fill-ink'],
    none: ['fill-paper-3', 'fill-ink'],
    off: ['fill-paper-3', 'fill-mute'],
  };
  const LETTER: Record<string, string> = { root: 'R', desig: 'D', alt: 'A', backup: 'B', none: '·', off: '×' };
  const W: Record<number, number> = { 10: 2, 100: 3, 1000: 5, 10000: 7 };

  function pick(id: string) {
    G.sel = id;
    G.port = null;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  function pickPort(dev: string, n: number) {
    G.sel = dev;
    G.port = `${dev}:${n}`;
    const pi = T.ports[G.port];
    const bp = pi?.recv ?? pi?.send;
    if (bp && S.mode !== 'off') G.bpdu = { ...bp, at: `${nameOf(dev)} ${ifName(n)}` };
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
  /** la etiqueta Gi0/n, a un lado del cable y por fuera de la tarjeta del switch */
  function labelPt(id: string, at: { x: number; y: number }) {
    const c = pos(id);
    const dx = at.x - c.x,
      dy = at.y - c.y;
    const n = Math.hypot(dx, dy) || 1;
    const vx = -dy / n,
      vy = dx / n;
    const a = { x: at.x + vx * 32 + (dx / n) * 6, y: at.y + vy * 28 + (dy / n) * 6 };
    const b = { x: at.x - vx * 32 + (dx / n) * 6, y: at.y - vy * 28 + (dy / n) * 6 };
    const out = (p: { x: number; y: number }) => Math.max(Math.abs(p.x - c.x) - SWW / 2, (Math.abs(p.y - c.y) - SWH / 2) * 3);
    return out(a) >= out(b) ? a : b;
  }
  const ends = (l: SLink) => [exitPt(l.a.dev, pos(l.b.dev)), exitPt(l.b.dev, pos(l.a.dev))];
  const sws = (l: SLink) => isSw(S, l.a.dev) && isSw(S, l.b.dev);
  const shortSp = (v: number) => (v >= 1000 ? v / 1000 + 'G' : v + 'M');

  // ---------- la BPDU de la tira ----------
  const CELLS: [string, string, string][] = [
    ['root', 'Raíz', 'Root ID'],
    ['cost', 'Coste a la raíz', 'Root Path Cost'],
    ['sender', 'Quién la manda', 'Bridge ID'],
    ['port', 'Por qué puerto', 'Port ID'],
  ];
  const phase = $derived.by(() => {
    if (!G.run) return '';
    const t = runT();
    const nx = G.run.c.evs.find((e) => e.t > t);
    return nx ? `${nameOf(nx.key.split(':')[0])} ${ifName(+nx.key.split(':')[1])} pasa a ${stName(nx.state)} en el segundo ${nx.t}` : 'casi listo';
  });
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-4 gap-y-1.5 items-center" data-legend>
  <span class={['inline-flex gap-1.5 items-baseline rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', S.mode === 'off' ? 'bg-bad-t border-bad text-bad-ink' : 'bg-ok-t border-ok text-ok-ink']} data-mode-chip={S.mode}>
    {S.mode === 'off' ? 'STP apagado' : S.mode === 'rstp' ? 'RSTP (802.1w)' : 'STP clásico (802.1D)'}
  </span>
  {#if S.mode !== 'off' && rootSw.length}
    <span class="text-[13.5px] text-ink-2" data-root-sum>Raíz: {#each rootSw as r, k (r.id)}{k ? ', ' : ''}<b class="text-ink">{r.name}</b> <code class="text-[12.5px] bg-transparent p-0">{bidTxt(r)}</code>{/each}</span>
  {/if}
  <span class="flex flex-wrap gap-2 text-[12.5px] text-ink-2" aria-hidden="true">
    <span class="inline-flex items-center gap-1"><i class="w-4 h-4 rounded-full bg-ok inline-grid place-items-center text-[10px] not-italic font-bold text-on-color">R</i>raíz</span>
    <span class="inline-flex items-center gap-1"><i class="w-4 h-4 rounded-full bg-acc inline-grid place-items-center text-[10px] not-italic font-bold text-on-color">D</i>designado</span>
    <span class="inline-flex items-center gap-1"><i class="w-4 h-4 rounded-full bg-warn inline-grid place-items-center text-[10px] not-italic font-bold text-ink">A</i>bloqueado</span>
  </span>
  {#if G.run}
    <span class="ml-auto inline-flex items-center gap-2 rounded-lg border-[1.5px] border-warn bg-warn-t py-0.5 px-2 text-[13px]" data-clock>
      <b class="font-mono text-[14px]">t = {Math.floor(runT())} s</b><span class="text-ink-2">de {G.run.c.end} s</span>
      <span class="text-ink-2 max-md:hidden">{phase}</span>
      <button class="btn sm ghost" onclick={skip} data-skip>Saltar</button>
    </span>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-st > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="Los switches, sus cables y el árbol de Spanning Tree">
    <defs>
      <filter id="ssh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>

    <!-- cables -->
    {#each S.links as l (l.id)}
      {@const [p, q] = ends(l)}
      {@const live = linkLive(S, l)}
      {@const on = fwd.has(l.id)}
      {@const hot = G.hot.includes(l.id)}
      {@const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`Cable ${nameOf(l.a.dev)} a ${nameOf(l.b.dev)}, ${shortSp(l.speed)}, ${!live ? 'cortado' : on ? 'pasa tráfico' : 'bloqueado'}`} onclick={() => pickLink(l.id)} onkeydown={key(() => pickLink(l.id))} data-link={l.id} data-on={on || undefined} data-down={!live || undefined}>
        <path d="M{p.x} {p.y}L{q.x} {q.y}" class="stroke-transparent stroke-[18]" />
        <path d="M{p.x} {p.y}L{q.x} {q.y}" class={['fill-none [transition:stroke_0.3s]', hot ? 'stroke-bad hot' : !live ? 'stroke-bad' : on ? 'stroke-ink' : 'stroke-cable-2', G.sel === 'link:' + l.id ? 'sel' : 'group-hover:stroke-acc group-focus-visible:stroke-acc']} stroke-width={hot ? W[l.speed] + 3 : W[l.speed]} stroke-linecap="round" stroke-dasharray={!live ? '7 7' : on || hot ? undefined : '10 8'} />
        {#if sws(l)}
          {@const lab = `${shortSp(l.speed)}  coste ${COST[l.speed]}`}
          {@const w = lab.length * 6.6 + 16}
          <rect x={m.x - w / 2} y={m.y - 10} width={w} height="20" rx="10" class={['stroke-[1.3]', !live ? 'fill-bad-t stroke-bad' : 'fill-sheet stroke-line-2']} />
          <text x={m.x} y={m.y + 4.5} text-anchor="middle" class="font-mono text-[11.5px] font-semibold fill-ink-2">{lab.replace(/ /g, '\u00a0')}</text>
        {/if}
        {#if !live}
          <g transform="translate({m.x} {m.y + (sws(l) ? 24 : 0)})"><circle r="11" class="fill-bad" /><path d="M-4.5 -4.5l9 9M4.5 -4.5l-9 9" class="stroke-on-color stroke-[2.4]" stroke-linecap="round" /></g>
        {/if}
      </g>
    {/each}

    <!-- switches -->
    {#each S.sw as s (s.id)}
      {@const b = T.br[s.id]}
      {@const mk = G.mark[s.id]}
      {@const isRoot = S.mode !== 'off' && b?.isRoot}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={s.kind === 'mini' ? `${s.name}, sin gestión` : `${s.name}, BID ${bidTxt(s)}${isRoot ? ', raíz' : b ? `, coste a la raíz ${b.cost}` : ''}`} onclick={() => pick(s.id)} onkeydown={key(() => pick(s.id))} data-node={s.id}>
        {#if s.kind === 'mini'}
          <rect x={s.x - MW / 2} y={s.y - MH / 2} width={MW} height={MH} rx="10" class={['[transition:stroke_0.2s]', mk ? MK[mk] : G.sel === s.id ? 'fill-paper-3 stroke-acc stroke-3' : 'fill-paper-3 stroke-line-2 stroke-[1.5] group-hover:stroke-ink-2']} stroke-dasharray="6 4" filter="url(#ssh)" />
          <text x={s.x} y={s.y - 4} text-anchor="middle" class="font-display font-bold text-[14.5px] fill-ink">{s.name}</text>
          <text x={s.x} y={s.y + 14} text-anchor="middle" class="font-body text-[12px] fill-ink-2">sin gestión, sin STP</text>
        {:else}
          <rect x={s.x - SWW / 2} y={s.y - SWH / 2} width={SWW} height={SWH} rx="12" class={['fill-hw-body [transition:stroke_0.2s]', mk === 'ok' ? 'stroke-ok stroke-[4]' : mk === 'bad' ? 'stroke-bad stroke-[4]' : G.sel === s.id ? 'stroke-acc stroke-3' : 'stroke-transparent group-hover:stroke-acc group-focus-visible:stroke-acc group-focus-visible:stroke-3']} filter="url(#ssh)" />
          <text x={s.x - SWW / 2 + 14} y={s.y - SWH / 2 + 24} class="font-display font-bold text-[16.5px] fill-code-ink">{s.name}</text>
          <text x={s.x - SWW / 2 + 14} y={s.y - SWH / 2 + 44} class="font-mono text-[12px] fill-code-ink">{bidTxt(s)}</text>
          <text x={s.x - SWW / 2 + 14} y={s.y - SWH / 2 + 63} class="font-body text-[12.5px] fill-code-ink">{S.mode === 'off' ? 'STP apagado' : isRoot ? 'es la raíz (coste 0)' : `coste a la raíz: ${b?.cost ?? '?'}`}</text>
          {#if isRoot}
            <g aria-hidden="true" data-root-badge={s.id}>
              <rect x={s.x + SWW / 2 - 86} y={s.y - SWH / 2 - 13} width="80" height="24" rx="12" class="fill-ok" />
              <path d="M{s.x + SWW / 2 - 77} {s.y - SWH / 2 + 5}l2-12 5 6 4-8 4 8 5-6 2 12z" class="fill-on-color" />
              <text x={s.x + SWW / 2 - 31} y={s.y - SWH / 2 + 3.5} text-anchor="middle" class="font-body font-bold text-[11.5px] fill-on-color">RAÍZ</text>
            </g>
          {/if}
        {/if}
      </g>
    {/each}

    <!-- puertos de los switches con STP -->
    {#each S.sw.filter((x) => x.kind === 'sw') as s (s.id)}
      {#each s.ports as p (p.n)}
        {@const k = `${s.id}:${p.n}`}
        {@const pi = T.ports[k]}
        {#if pi?.link}
          {@const at = portPt(s.id, p.n)}
          {@const state = st[k] ?? pi.state}
          {@const role = state === 'dis' ? 'off' : pi.role}
          {@const c = ROLEC[role] ?? ROLEC.none}
          {@const moving = state === 'lis' || state === 'lrn'}
          {@const mk = G.mark[k]}
          <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${s.name} ${ifName(p.n)}: ${ROLE[role]?.[1] ?? ''}, ${STATE[state][1]}${p.err ? ', err-disabled' : ''}`} onclick={() => pickPort(s.id, p.n)} onkeydown={key(() => pickPort(s.id, p.n))} data-port={k} data-role={role} data-state={state}>
            {#if mk}<circle cx={at.x} cy={at.y} r="19" class={['fill-none stroke-[3]', mk === 'ok' ? 'stroke-ok' : mk === 'bad' ? 'stroke-bad' : 'stroke-acc']} />{/if}
            <circle cx={at.x} cy={at.y} r="13" class={[moving ? 'fill-paper-3' : c[0], p.err ? 'stroke-bad stroke-[3]' : G.port === k ? 'stroke-acc stroke-[3]' : 'stroke-sheet stroke-2 group-hover:stroke-acc group-focus-visible:stroke-acc']} />
            <text x={at.x} y={at.y + 4.5} text-anchor="middle" class={['font-display font-extrabold text-[13px] pointer-events-none', moving ? 'fill-ink' : c[1]]}>{p.err ? '!' : moving ? (state === 'lis' ? 'E' : 'Ap') : LETTER[role]}</text>
            {#if state !== 'fwd' && state !== 'dis' && !moving}
              <rect x={at.x - 15} y={at.y + 15} width="30" height="5" rx="2" class="fill-bad" />
            {/if}
            <text x={labelPt(s.id, at).x} y={labelPt(s.id, at).y + 4} text-anchor="middle" class="font-mono text-[11px] font-semibold fill-ink-2 pointer-events-none">{ifName(p.n)}</text>
          </g>
        {/if}
      {/each}
    {/each}

    <!-- equipos -->
    {#each S.hosts as h (h.id)}
      {@const mk = G.mark[h.id]}
      {@const n = G.got[h.id] ?? 0}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${h.name}, ${h.ip}`} onclick={() => pick(h.id)} onkeydown={key(() => pick(h.id))} data-node={h.id}>
        <rect x={h.x - HW / 2} y={h.y - HH / 2} width={HW} height={HH} rx="10" class={['[transition:stroke_0.2s,fill_0.2s]', mk ? MK[mk] : G.sel === h.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc group-focus-visible:stroke-3']} filter="url(#ssh)" />
        <g class="gl">{@html glyph(h.kind, h.x - HW / 2 + 24, h.y)}</g>
        <text x={h.x - HW / 2 + 44} y={h.y - 4} class="font-display font-bold text-[15px] fill-ink">{h.name}</text>
        <text x={h.x - HW / 2 + 44} y={h.y + 15} class="font-mono text-[12px] fill-ink-2">{h.ip}</text>
        {#if n}
          <g aria-hidden="true" data-got={h.id}>
            <rect x={h.x + HW / 2 - 50} y={h.y - HH / 2 - 12} width="58" height="22" rx="11" class={n > 1 ? 'fill-bad' : 'fill-ok'} />
            <text x={h.x + HW / 2 - 21} y={h.y - HH / 2 + 3.5} text-anchor="middle" class="font-mono font-bold text-[12px] fill-on-color">×{n}</text>
          </g>
        {/if}
      </g>
    {/each}

    <!-- bocadillos -->
    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const sw2 = s.t.length * 7.2 + 22}
      {@const top = d.y - (S.sw.some((x) => x.id === id) ? SWH / 2 : HH / 2) - 34}
      <g class="pointer-events-none" data-say={id}>
        <rect x={d.x - sw2 / 2} y={top} width={sw2} height="26" rx="13" class={SAY[s.k][0]} />
        <text x={d.x} y={top + 18} text-anchor="middle" class={['font-body font-bold text-[13px]', SAY[s.k][1]]}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}

    {#if G.frames && G.hot.length}
      <g aria-hidden="true" data-storm>
        <rect x="24" y="20" width="250" height="58" rx="12" class="fill-bad-t stroke-bad stroke-2" />
        <text x="40" y="44" class="font-display font-extrabold text-[16px] fill-bad-ink">Tormenta de broadcast</text>
        <text x="40" y="65" class="font-mono text-[13px] fill-bad-ink">{G.frames} copias y subiendo</text>
      </g>
    {/if}
    <g id="pk-st"></g>
  </svg>
</div>

<div class="py-1.5 px-3 border-t border-line bg-sheet min-h-[58px] grid grid-cols-[7.5em_1fr] max-md:grid-cols-1 gap-x-3 gap-y-1 items-center" aria-live="polite" data-bpdu>
  <p class="m-0 text-[13px] leading-tight text-ink-2"><b class="text-ink">La BPDU</b><span class="max-md:hidden"><br /></span><span class="md:hidden"> </span>{G.bpdu ? 'que llega a ' + G.bpdu.at : 'de un puerto'}</p>
  {#if G.bpdu}
    {@const b = G.bpdu}
    <div class="grid grid-cols-4 max-lg:grid-cols-2 gap-1.5">
      {#each CELLS as [k, lab, en] (k)}
        <div class="rounded-lg border-[1.5px] py-0.5 px-2 min-w-0 bg-sheet-2 border-line" data-cell={k}>
          <span class="flex gap-1.5 items-baseline min-w-0"><span class="text-[11.5px] font-bold whitespace-nowrap text-l2">{lab}</span><span class="text-[11.5px] text-ink-2 truncate">{en}</span></span>
          <code class="block text-[13.5px] max-sm:text-[12.5px] font-bold truncate bg-transparent p-0">{k === 'root' ? `${b.root} (${nameOf(b.rootId)})` : k === 'sender' ? `${b.sender} (${nameOf(b.senderId)})` : k === 'cost' ? b.cost : b.port}</code>
        </div>
      {/each}
    </div>
  {:else}
    <p class="m-0 text-[13.5px] text-mute">Pulsa <b class="text-ink-2">BPDU</b> en Pruébalo tú, o un puerto del mapa, para ver qué dice la BPDU: quién es la <b class="text-ink-2">raíz</b>, a qué <b class="text-ink-2">coste</b> está y quién la manda.</p>
  {/if}
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Cada letra junto a un cable es un puerto: <b>R</b> raíz, <b>D</b> designado, <b>A</b> bloqueado. Pulsa un cable para cortarlo, un switch o un puerto para ver su ficha, o usa <b>Pruébalo tú</b> para mandar pings, broadcasts y BPDU.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .sel { stroke: var(--acc); }
  .hot { stroke-dasharray: 14 10; animation: hot 0.5s linear infinite; }
  @keyframes hot { to { stroke-dashoffset: -24; } }
  @media (prefers-reduced-motion: reduce) { .hot { animation: none; } }
  :global(#pk-st .pkt .bd) { fill: var(--ink); }
  :global(#pk-st .pkt path) { stroke: var(--paper); }
  :global(#pk-st .pkt.bc .bd) { fill: var(--warn); }
  :global(#pk-st .pkt.bc path) { stroke: var(--ink); }
  :global(#pk-st .pkt.storm .bd) { fill: var(--bad); }
  :global(#pk-st .pkt.bpdu .bd) { fill: var(--zone-d-ink); }
  :global(#pk-st .pkt.bpdu path) { stroke: var(--paper); }
  :global(#pk-st .pkt.echo .bd) { fill: var(--acc); }
  :global(#pk-st .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-st .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-st .pkt.bpdu .lb rect) { fill: var(--zone-d-ink); }
  :global(#pk-st .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-st .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
