<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, pos, D, clockTxt, IDS } from './store.svelte';
  import { path, seg, BOX } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { hms, dia, realNow, inTime, NOC_IP } from '../../engine/mon';
  import { KIND } from './scene';

  const S = $derived(G.S);
  const nSync = $derived(IDS.filter((id) => inTime(S, S.devs.find((d) => d.id === id)!)).length);
  const nPoll = $derived(Object.values(S.srv.last).filter((p) => p.ok).length);
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const P = (pts: { x: number; y: number }[]) => 'M' + pts.map((p) => `${p.x} ${p.y}`).join('L');
  const PORT: Record<string, string> = { 'r-borde': 'Gi0/1', noc: 'Gi0/5', moodle: 'Gi0/7', pc: 'Gi0/12', ap: 'Gi0/24' };
  const linkUp = (to: string) => S.devs.find((d) => d.id === 'sw-core')!.ifs.find((f) => f.name === PORT[to])?.up ?? true;
  const cables = $derived([
    { k: seg('inet', 'pool'), pts: path(['inet', 'pool']), up: true },
    { k: seg('inet', 'r-borde'), pts: path(['inet', 'r-borde']), up: true },
    ...(['r-borde', 'noc', 'moodle', 'ap', 'pc'] as const).map((id) => ({ k: seg(id, 'sw-core'), pts: path([id, 'sw-core']), up: linkUp(id), port: PORT[id], id })),
  ]);
  const now = $derived(realNow(S));
  const badges = (id: string) => {
    const d = S.devs.find((x) => x.id === id)!;
    if (id === 'noc') return [{ t: S.srv.udp || S.srv.tcp ? `recibe syslog (${[S.srv.udp && 'UDP', S.srv.tcp && 'TCP'].filter(Boolean).join(' y ')})` : 'no recibe syslog', on: S.srv.udp || S.srv.tcp }, { t: S.srv.allow ? 'da la hora' : 'no da la hora', on: S.srv.allow }];
    return [
      { t: d.log.host === NOC_IP ? 'syslog → NOC' : d.log.host ? `syslog → ${d.log.host}` : 'syslog: local', on: d.log.host === NOC_IP },
      { t: d.snmp.on ? `SNMP${d.snmp.ver}${d.snmp.trap === NOC_IP ? ' + traps' : ''}` : 'sin SNMP', on: S.srv.last[id]?.ok ?? false },
    ];
  };
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <span class={['inline-flex gap-1.5 items-baseline whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', nSync === 5 ? 'bg-ok-t border-ok text-ok-ink' : 'bg-paper-2 border-line-2 text-ink-2']} data-sync={nSync}>En hora: {nSync} de 5</span>
  <span class={['whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', S.logs.length ? 'bg-ok-t border-ok text-ok-ink' : 'bg-paper-2 border-line-2 text-ink-2']} data-nlogs={S.logs.length}>Registros en el NOC: {S.logs.length}</span>
  <span class={['whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', nPoll === 4 ? 'bg-ok-t border-ok text-ok-ink' : 'bg-paper-2 border-line-2 text-ink-2']} data-npoll={nPoll}>SNMP: contestan {nPoll} de 4</span>
  <span class="ml-auto text-[13.5px] text-ink-2 whitespace-nowrap">Hora de verdad: <b class="font-mono">{hms(now)}</b>, {dia(now)}</span>
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-mon > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="La red del campus con su sala de monitoreo: router de borde, switch central, NOC, Moodle, el AP de la biblioteca y un PC del aula">
    <defs>
      <filter id="msh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    <rect x="10" y="10" width="250" height="600" rx="18" class="fill-zone-c stroke-zone-c-line stroke-[1.5]" stroke-dasharray="7 6" />
    <text x="28" y="38" class="font-display font-bold text-[15px] fill-zone-c-ink">Internet</text>
    <rect x="276" y="10" width="914" height="600" rx="18" class="fill-zone-a stroke-zone-a-line stroke-[1.5]" stroke-dasharray="7 6" />
    <text x="294" y="38" class="font-display font-bold text-[15px] fill-zone-a-ink">Campus UMCC</text>
    <text x="294" y="56" class="font-mono text-[11.5px] fill-zone-a-ink">10.34.0.0/16</text>

    {#each cables as c (c.k)}
      <path d={P(c.pts)} class={['fill-none [transition:stroke_0.25s]', !c.up ? 'stroke-bad' : G.hot.includes(c.k) ? 'stroke-acc' : 'stroke-ink']} stroke-width={G.hot.includes(c.k) ? 6 : 4} stroke-dasharray={c.up ? undefined : '6 6'} stroke-linecap="round" />
    {/each}
    {#each cables as c (c.k)}
      {#if c.port}
        {@const a = c.pts.at(-1)!}
        {@const b = c.pts[0]}
        {@const f = c.id === 'r-borde' ? 0.5 : c.id === 'pc' ? 0.55 : 0.3}
        {@const x = a.x + (b.x - a.x) * f}
        {@const y = a.y + (b.y - a.y) * f}
        <g class="pointer-events-none">
          <rect x={x - 25} y={y - 10} width="50" height="20" rx="6" class={c.up ? 'fill-paper' : 'fill-bad'} />
          <text x={x} y={y + 4.5} text-anchor="middle" class={['font-mono font-bold text-[11px]', c.up ? 'fill-ink-2' : 'fill-on-color']}>{c.port}</text>
        </g>
      {/if}
    {/each}

    <!-- Internet -->
    {#each ['inet'] as id (id)}
      {@const p = pos(id)}
      <g class="pointer-events-none">
        <rect x={p.x - BOX.inet[0]} y={p.y - BOX.inet[1]} width={BOX.inet[0] * 2} height={BOX.inet[1] * 2} rx={BOX.inet[1]} class="fill-mute" filter="url(#msh)" />
        <text x={p.x} y={p.y + 5} text-anchor="middle" class="font-display font-bold text-[15px] fill-on-color">Internet</text>
      </g>
    {/each}
    {#each ['pool'] as id (id)}
      {@const p = pos(id)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label="pool.ntp.org, servidores de hora públicos" onclick={() => pick('pool')} onkeydown={key(() => pick('pool'))} data-node="pool">
        <rect x={p.x - 98} y={p.y - 38} width="196" height="76" rx="12" class={['fill-sheet', G.mark.pool === 'bad' ? 'stroke-bad stroke-3' : G.sel === 'pool' ? 'stroke-acc stroke-3' : 'stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2']} filter="url(#msh)" />
        <g class="gl">{@html glyph('cloud', p.x - 74, p.y - 12)}</g>
        <text x={p.x - 52} y={p.y - 14} class="font-display font-bold text-[14px] fill-ink">pool.ntp.org</text>
        <text x={p.x - 52} y={p.y + 2} class="font-mono text-[11px] fill-ink-2">stratum 2</text>
        <text x={p.x - 84} y={p.y + 27} class="font-mono font-bold text-[15px] fill-ok-ink">{hms(now)}</text>
        <text x={p.x + 84} y={p.y + 27} text-anchor="end" class="font-body text-[11.5px] fill-ok-ink">la hora buena</text>
      </g>
    {/each}

    <!-- el PC del aula -->
    {#each ['pc'] as id (id)}
      {@const p = pos(id)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label="Un PC del aula, 10.34.20.57" onclick={() => pick('pc')} onkeydown={key(() => pick('pc'))} data-node="pc">
        <rect x={p.x - BOX.pc[0]} y={p.y - BOX.pc[1]} width={BOX.pc[0] * 2} height={BOX.pc[1] * 2} rx="10" class={['fill-sheet', G.mark.pc === 'bad' ? 'stroke-bad stroke-3' : G.sel === 'pc' ? 'stroke-acc stroke-3' : 'stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2']} filter="url(#msh)" />
        <g class="gl">{@html glyph('pc', p.x - 58, p.y)}</g>
        <text x={p.x - 38} y={p.y - 3} class="font-display font-bold text-[13.5px] fill-ink">PC del aula</text>
        <text x={p.x - 38} y={p.y + 14} class="font-mono text-[11px] fill-ink-2">10.34.20.57</text>
      </g>
    {/each}

    <!-- equipos con reloj -->
    {#each S.devs as d (d.id)}
      {@const p = pos(d.id)}
      {@const c = clockTxt(d)}
      {@const mk = G.mark[d.id]}
      {@const dark = d.id === 'noc'}
      {@const ok = inTime(S, d)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${d.name}, ${d.ip}, marca las ${c.t}`} onclick={() => pick(d.id)} onkeydown={key(() => pick(d.id))} data-node={d.id}>
        <rect x={p.x - 98} y={p.y - 38} width="196" height="76" rx="12" class={['[transition:stroke_0.2s,fill_0.2s]', dark ? 'fill-hw-body' : mk === 'ok' ? 'fill-ok-t' : mk === 'bad' ? 'fill-bad-t' : 'fill-sheet', mk === 'ok' ? 'stroke-ok stroke-3' : mk === 'bad' ? 'stroke-bad stroke-[4]' : G.sel === d.id ? 'stroke-acc stroke-3' : dark ? 'stroke-transparent group-hover:stroke-acc' : 'stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2']} filter="url(#msh)" />
        <g class={dark ? 'gl gld' : 'gl'}>{@html glyph(KIND[d.id], p.x - 74, p.y - 12)}</g>
        <text x={p.x - 52} y={p.y - 14} class={['font-display font-bold text-[14px]', dark ? 'fill-code-ink' : 'fill-ink']}>{d.name}</text>
        <text x={p.x - 52} y={p.y + 2} class={['font-mono text-[11px]', dark ? 'fill-code-ink' : 'fill-ink-2']}>{d.ip}</text>
        <text x={p.x - 84} y={p.y + 27} class={['font-mono font-bold text-[15px]', ok ? (dark ? 'fill-zone-a' : 'fill-ok-ink') : dark ? 'fill-warn' : 'fill-bad-ink']} data-clock={d.id}>{c.t}{c.d ? ` ${c.d}` : ''}</text>
        {#if !c.d}<text x={p.x + 84} y={p.y + 27} text-anchor="end" class={['font-body text-[11.5px]', ok ? (dark ? 'fill-zone-a' : 'fill-ok-ink') : dark ? 'fill-warn' : 'fill-bad-ink']}>{ok ? `NTP, stratum ${d.sync.st}` : c.off}</text>{/if}
      </g>
      {#each badges(d.id) as b, k (k)}
        <text x={p.x - 96 + (k ? badges(d.id)[0].t.length * 6.4 + 14 : 0)} y={d.id === 'noc' ? p.y - 46 : p.y + 56} stroke-width="4" class={['font-mono text-[10.5px] pointer-events-none stroke-zone-a [paint-order:stroke]', b.on ? 'fill-zone-a-ink font-bold' : 'fill-mute']}>{b.t}</text>
      {/each}
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.4 + 22}
      {@const top = d.y - 66}
      {@const x0 = Math.min(1184 - w2, Math.max(16, d.x - w2 / 2))}
      <g class="pointer-events-none" data-say={id}>
        <rect x={x0} y={top} width={w2} height="24" rx="12" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : s.k === 'ok' ? 'fill-ok' : 'fill-acc'} />
        <text x={x0 + w2 / 2} y={top + 17} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-mon"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Cada equipo tiene <b>su reloj</b>, y cada uno marca una hora distinta. Desde <b>Pruébalo tú</b>: sincroniza con NTP, provoca algo en un equipo para ver viajar sus registros, o sondea con SNMP.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gld :global(*) { stroke: var(--code-ink); }
  :global(#pk-mon .pkt .bd) { fill: var(--ink); }
  :global(#pk-mon .pkt path) { stroke: var(--paper); }
  :global(#pk-mon .pkt.ntp .bd) { fill: var(--acc); }
  :global(#pk-mon .pkt.syslog .bd) { fill: var(--warn); }
  :global(#pk-mon .pkt.snmp .bd) { fill: var(--acc); }
  :global(#pk-mon .pkt.trap .bd), :global(#pk-mon .pkt.bad .bd) { fill: var(--bad); }
  :global(#pk-mon .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-mon .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-mon .pkt.trap .lb rect), :global(#pk-mon .pkt.bad .lb rect) { fill: var(--bad-ink); }
  :global(#pk-mon .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-mon .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
