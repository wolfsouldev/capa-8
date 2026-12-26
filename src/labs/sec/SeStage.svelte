<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { BUS, G, gev, portX, pos, stopped, UPX } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { AIDS, ATK, health, HN, hostOf, lst, PIDS, PN, SRV, type HId, type PId } from '../../engine/sec';
  const S = $derived(G.S);
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  function key(e: KeyboardEvent, id: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(id);
    }
  }
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const TONE = { ok: 'bg-ok-t border-ok text-ok-ink', bad: 'bg-bad-t border-bad text-bad-ink', off: 'bg-sheet border-line-2 text-ink-2' };
  const ring = (id: string, base: string) => { const m = G.mark[id]; return m === 'ok' ? 'stroke-ok stroke-[4]' : m ? 'stroke-bad stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : `${base} group-hover:stroke-acc group-focus-visible:stroke-acc`; };
  const TOP = [['r1', 'Router', 'la .1 de cada VLAN', 'router'], ['sw2', 'SW2', 'el del edificio', 'switch'], ['srv', 'Servidor', `${SRV}, DHCP`, 'server']] as const;
  const GL: Record<HId, string> = { ana: 'pc', luis: 'pc', imp: 'printer', x: 'laptop', tel: 'phone', eva: 'pc' };
  /** las defensas de un puerto, en corto */
  function tags(id: PId): string[] {
    const p = S.ports[id];
    const l = [p.ps.on && `PS ${p.ps.max}`, p.dx && (p.mab ? '1X+MAB' : '1X'), p.sg && 'IPSG', p.bg && 'BPDU', p.rate && 'DHCP', p.td && 'trust DHCP', p.ta && 'trust ARP'].filter(Boolean) as string[];
    return [l.slice(0, 3).join(', '), l.slice(3).join(', ')].filter(Boolean);
  }
  const glob = $derived([S.snoop.on && S.snoop.vlans.length ? `DHCP snooping: ${lst(S.snoop.vlans)}` : '', S.dai.length ? `ARP inspection: ${lst(S.dai)}` : ''].filter(Boolean));
  const mine = $derived(S.hosts.filter((h) => h.at));
  const X = $derived(hostOf(S, 'x'));
  const n = $derived(stopped(S));
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-2 items-center" data-legend>
  <span class={[pill, n === AIDS.length ? TONE.ok : TONE.off]} data-stopped={n}>para {n} de {AIDS.length} ataques</span>
  {#each S.act as a (a)}<span class={[pill, TONE.bad]} data-act={a}>en marcha: {ATK[a].t.toLowerCase().replace('mac', 'MAC').replace(' ana', ' Ana').replace(' luis', ' Luis')}</span>{/each}
  {#if G.last}<span class={[pill, G.last.ok ? TONE.ok : TONE.bad]} data-lastres>{G.last.t}</span>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-se > *|.coach'}>
  <svg viewBox="0 0 1200 568" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/568]" role="group" aria-label="El switch de un aula con seis tomas, sus equipos y un intruso. Arriba, el router, otro switch y el servidor">
    <defs><filter id="sesh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#3c2d14" flood-opacity=".18" /></filter></defs>
    <path d={`M210 46H990M${UPX} 46V160`} class="fill-none stroke-ink-2" stroke-width="4" />
    <g class="pointer-events-none">
      {#each PIDS as p (p)}
        {@const P = S.ports[p]}
        {@const l = mine.filter((h) => h.at === p)}
        <path d={`M${portX(p)} 312V${l.length > 1 ? 480 : 376}`} class={['fill-none stroke-[3.5]', !P.on || P.err ? 'stroke-line-2' : l.some((h) => h.id === 'x') ? 'stroke-bad' : 'stroke-ink-2']} stroke-dasharray={!P.on || P.err || !l.length ? '6 6' : undefined} />
      {/each}
    </g>

    <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`SW1, el switch del aula. ${glob.join('. ') || 'Sin defensas generales'}`} onclick={() => pick('sw1')} onkeydown={(e) => key(e, 'sw1')} data-node="sw1">
      <rect x="10" y="128" width="1180" height="194" rx="16" class={['fill-sheet-2', ring('sw1', 'stroke-line-2 stroke-[1.6]')]} />
      <text x="32" y="160" class="font-display font-bold text-[18px] fill-ink">SW1</text><text x="80" y="160" class="font-body text-[13px] fill-ink-2">el switch del aula</text>
      {#each glob as t, i (t)}<rect x={i ? 960 : 730} y="142" width="212" height="26" rx="8" class="fill-ok-t stroke-ok stroke-[1.5]" /><text x={(i ? 960 : 730) + 106} y="160" text-anchor="middle" class="font-body font-bold text-[13px] fill-ok-ink">{t}</text>{/each}
    </g>
    <path d={`M${portX('p1')} 240V${BUS}H${portX('p6')}V240M${UPX} 182V${BUS}${PIDS.slice(1, 5).map((p) => `M${portX(p)} ${BUS}V240`).join('')}`} class="fill-none stroke-line-2 pointer-events-none" stroke-width="3" />

    <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${PN.up}, el trunk hacia SW2`} onclick={() => pick('p:up')} onkeydown={(e) => key(e, 'p:up')} data-node="p:up">
      <rect x={UPX - 108} y="136" width="216" height="48" rx="9" class={['fill-sheet', ring('p:up', 'stroke-ink-2 stroke-[1.6]')]} />
      <text x={UPX} y="155" text-anchor="middle" class="font-mono font-bold text-[13px] fill-ink">{PN.up} <tspan class="font-normal fill-ink-2">trunk, nativa {S.native}</tspan></text>
      <text x={UPX} y="174" text-anchor="middle" class="font-body text-[12px] fill-ink-2">{tags('up').join(', ') || 'sin confianza en nada'}</text>
    </g>
    {#each PIDS as p (p)}
      {@const P = S.ports[p]}
      {@const x = portX(p)}
      {@const tr = P.mode === 'trunk' || (S.act.includes('dtp') && X.at === p)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`Puerto ${PN[p]}, ${P.err || (P.on ? 'encendido' : 'apagado')}`} onclick={() => pick('p:' + p)} onkeydown={(e) => key(e, 'p:' + p)} data-node={`p:${p}`} data-err={P.err}>
        <rect x={x - 90} y="238" width="180" height="76" rx="9" class={[P.err ? 'fill-bad-t' : P.on ? 'fill-sheet' : 'fill-paper-3', ring('p:' + p, P.err ? 'stroke-bad stroke-2' : 'stroke-line-2 stroke-[1.6]')]} />
        <text {x} y="256" text-anchor="middle" class="font-mono font-bold text-[13px] fill-ink">{PN[p]}</text>
        <text {x} y="273" text-anchor="middle" class={['font-body text-[12.5px]', P.err ? 'fill-bad-ink font-bold' : tr ? 'fill-bad-ink font-bold' : 'fill-ink-2']}>{P.err ? 'err-disabled' : !P.on ? 'apagado' : tr ? 'trunk: todas las VLAN' : `VLAN ${P.vlan}, ${P.mode === 'auto' ? 'automático' : 'access'}`}</text>
        {#each tags(p) as t, i (i)}<text {x} y={290 + i * 15} text-anchor="middle" class="font-body font-bold text-[12px] fill-ok-ink">{t}</text>{/each}
      </g>
    {/each}

    {#each TOP as [id, t, s, g] (id)}
      {@const q = pos(id)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={t} onclick={() => pick(id)} onkeydown={(e) => key(e, id)} data-node={id}>
        <rect x={q.x - 92} y={q.y - 30} width="184" height="60" rx="11" class={['fill-sheet', ring(id, 'stroke-line-2 stroke-[1.5]')]} filter="url(#sesh)" />
        <g class="gl">{@html glyph(g, q.x - 66, q.y)}</g>
        <text x={q.x + 18} y={q.y - 3} text-anchor="middle" class="font-display font-bold text-[14.5px] fill-ink">{t}</text>
        <text x={q.x + 18} y={q.y + 15} text-anchor="middle" class="font-body text-[12px] fill-ink-2">{s}</text>
      </g>
    {/each}

    {#each mine as h (h.id)}
      {@const q = pos('h:' + h.id)}
      {@const w = h.id === 'x' ? { ok: false, t: S.act.length ? 'atacando' : 'esperando' } : health(S, h.id)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${HN[h.id]}, ${h.ip || 'sin dirección'}, ${w.t}`} onclick={() => pick('h:' + h.id)} onkeydown={(e) => key(e, 'h:' + h.id)} data-node={`h:${h.id}`} data-ok={w.ok ? 1 : 0}>
        <rect x={q.x - 82} y={q.y - 32} width="164" height="64" rx="11" class={[h.id === 'x' ? 'fill-bad-t' : 'fill-sheet', ring('h:' + h.id, h.id === 'x' ? 'stroke-bad stroke-[1.8]' : 'stroke-line-2 stroke-[1.5]')]} filter="url(#sesh)" />
        <g class="gl">{@html glyph(GL[h.id], q.x - 58, q.y)}</g>
        <text x={q.x + 18} y={q.y - 12} text-anchor="middle" class="font-display font-bold text-[14px] fill-ink">{HN[h.id]}</text>
        <text x={q.x + 18} y={q.y + 5} text-anchor="middle" class="font-mono text-[11.5px] fill-ink-2">{h.ip || 'sin dirección'}</text>
        <text x={q.x + 18} y={q.y + 22} text-anchor="middle" class={['font-body font-bold text-[12px]', w.ok ? 'fill-ok-ink' : 'fill-bad-ink']}>{w.t.length > 19 ? w.t.slice(0, 18) + '…' : w.t}</text>
      </g>
    {/each}
    {#if X.at !== 'p6'}
      {@const t = S.act.includes('toma')}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={t ? 'La toma vacía, usada por el intruso' : 'Una toma vacía'} onclick={() => pick('h:toma')} onkeydown={(e) => key(e, 'h:toma')} data-node="h:toma">
        <rect x={portX('p6') - 82} y="376" width="164" height="64" rx="11" class={[t ? 'fill-bad-t' : 'fill-sheet-2', ring('h:toma', t ? 'stroke-bad stroke-2' : 'stroke-line-2 stroke-[1.5]')]} stroke-dasharray={t ? undefined : '6 5'} />
        <text x={portX('p6')} y="405" text-anchor="middle" class="font-display font-bold text-[14px] fill-ink">Toma vacía</text><text x={portX('p6')} y="424" text-anchor="middle" class={['font-body text-[12px]', t ? 'fill-bad-ink font-bold' : 'fill-ink-2']}>{t ? 'la usa el intruso' : 'en el pasillo'}</text>
      </g>
    {/if}
    <g id="pk-se" class="pointer-events-none"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{@html G.cap || 'El intruso está enchufado en una toma del aula. Pulsa un equipo o un puerto para ver su ficha.'}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-se .pkt .bd) { fill: var(--acc); }
  :global(#pk-se .pkt path) { stroke: var(--paper); }
  :global(#pk-se .pkt.spy .bd) { fill: var(--bad); }
  :global(#pk-se .pkt.ans .bd) { fill: var(--ok); }
  :global(#pk-se .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-se .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-se .pkt.spy .lb rect) { fill: var(--bad-ink); }
  :global(#pk-se .pkt.ans .lb rect) { fill: var(--ok-ink); }
  :global(#pk-se .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-se .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
