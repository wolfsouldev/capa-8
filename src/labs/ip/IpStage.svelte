<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { IP, iev, host, router, netColors, netKey, SW, INET, WAN } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { maskIp, isIp } from '../../engine/ipv4';

  const S = $derived(IP.S);
  const R = $derived(router());
  const cols = $derived(netColors());
  const groups = $derived(Object.entries(cols).map(([k, c]) => ({ k, c, names: S.hosts.filter((h) => netKey(h) === k).map((h) => h.name) })));
  const CW = 224,
    CH = 74;

  function pick(id: string) {
    IP.sel = id;
    iev.add('sel-' + id);
    UI.side = 'ficha';
  }
  /** octetos de una IP marcando cuáles son de red con ese prefijo */
  const parts = (ip: string, p: number) => ip.split('.').map((t, q) => ({ t, k: p >= (q + 1) * 8 ? 'n' : p > q * 8 ? 'np' : '' }));
  // octeto entero de red / octeto partido por el prefijo
  const PART: Record<string, string> = { n: 'bg-ok-t text-ok-ink font-bold rounded-sm px-0.5', np: 'text-ok-ink font-bold underline decoration-dashed underline-offset-3', '': '' };
  const NETBG: Partial<Record<string, string>> = { l3: 'bg-l3', l4: 'bg-l4', l7: 'bg-l7', l1: 'bg-l1', l8: 'bg-l8' };
  const NETFILL: Partial<Record<string, string>> = { l3: 'fill-l3', l4: 'fill-l4', l7: 'fill-l7', l1: 'fill-l1', l8: 'fill-l8' };
  // caja del equipo: la marca del ping manda sobre la selección, y esta sobre hover/foco
  const MK: Record<string, string> = {
    in: 'stroke-acc stroke-3 fill-acc-t',
    ok: 'stroke-ok stroke-3 fill-ok-t',
    warn: 'stroke-warn stroke-3 fill-warn-t',
    bad: 'stroke-bad stroke-3 fill-bad-t',
  };
  const box = (mk: string | undefined, sel: boolean) =>
    (mk && MK[mk]) || (sel ? 'stroke-acc stroke-3 fill-sheet' : 'fill-sheet stroke-line-2 stroke-[1.4] group-focus-visible:stroke-acc group-focus-visible:stroke-3 group-hover:stroke-ink-2');
  const CLOUD: Record<string, string> = { in: 'stroke-acc stroke-3 fill-sheet', ok: 'stroke-ok stroke-3 fill-ok-t', bad: 'stroke-bad stroke-3 fill-bad-t' };
  const RL = 'text-mute text-[13px]';
  const IPX = 'text-[15px] bg-transparent p-0';
  const lk = $derived(IP.look);
  const who = $derived(lk ? host(lk.who)?.name : '');
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14" aria-live="polite">
  {#if lk}
    <div class={['border-l-4 pl-3', lk.same ? 'border-l-ok' : 'border-l-bad']} data-look={lk.same ? 'same' : 'other'}>
      <p class="m-0 mb-1 text-[14.5px]"><b>{who}</b> compara con su máscara: <code>/{lk.prefix}</code> = <code>{maskIp(lk.prefix)}</code></p>
      <div class="grid grid-cols-[auto_auto_1fr] max-sm:grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 items-baseline text-[14px]">
        <span class={RL}>su IP</span>
        <code class={IPX}>{#each parts(lk.ip, lk.prefix) as o, q}<span class={PART[o.k]}>{o.t}</span>{q < 3 ? '.' : ''}{/each}</code>
        <span class="text-ink-2 max-sm:col-start-2">red <code>{lk.myNet}</code></span>
        <span class={RL}>destino</span>
        <code class={IPX}>{#each parts(lk.dst, lk.prefix) as o, q}<span class={PART[o.k]}>{o.t}</span>{q < 3 ? '.' : ''}{/each}</code>
        <span class="text-ink-2 max-sm:col-start-2">red <code>{lk.dstNet}</code></span>
      </div>
      <p class={['mt-1 mx-0 mb-0 font-bold text-[14.5px]', lk.same ? 'text-ok-ink' : 'text-bad-ink']}>{lk.same ? 'Las dos redes coinciden: misma red.' : 'Las redes no coinciden: es otra red.'}</p>
    </div>
  {:else if groups.length}
    <div class="flex flex-wrap gap-x-4 gap-y-1 items-center m-0 text-[14px] text-ink-2">
      <span class="text-[13px] text-mute">Redes según cada equipo</span>
      {#each groups as g (g.k)}<span class="inline-flex gap-2 items-center" data-net={g.k}><i class={['w-3 h-3 rounded-[3px]', NETBG[g.c] ?? 'bg-mute']} aria-hidden="true"></i><code class="text-[13px]">{g.k}</code> {g.names.join(', ')}</span>{/each}
    </div>
  {:else}
    <p class="flex flex-wrap gap-x-4 gap-y-1 items-center m-0 text-[13px] text-mute">Ningún equipo tiene IP todavía.</p>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-ip > *|.coach'}>
  <svg viewBox="0 0 1000 560" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[760px] max-sm:h-auto max-sm:aspect-[1000/560]" role="group" aria-label="Red del aula: equipos conectados a un switch">
    <defs>
      <filter id="ish" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#if R && S.internet}
      <path d="M{R.x} {R.y}L{INET.x} {INET.y}" class="fill-none stroke-cable-2 stroke-[3.5]" stroke-linecap="round" stroke-dasharray="8 6" />
    {/if}
    {#each S.hosts as h (h.id)}<path d="M{h.x} {h.y}L{SW.x} {SW.y}" class="fill-none stroke-signal stroke-[3.5]" stroke-linecap="round" />{/each}

    {#if S.internet}
      <g data-inet>
        <path d="M{INET.x - 70} {INET.y + 26}h128a30 30 0 0 0 0-60 42 42 0 0 0-78-14 32 32 0 0 0-50 74z" class={CLOUD[IP.mark.inet ?? ''] ?? 'fill-sheet stroke-line-2 stroke-[1.5]'} />
        <text x={INET.x - 6} y={INET.y + 2} class="font-display font-bold text-[16px] fill-ink" text-anchor="middle">Internet</text>
        <text x={INET.x - 6} y={INET.y + 46} class="font-mono text-[11.5px] fill-ink-2" text-anchor="middle">{WAN[0].name}, {WAN[0].ip}</text>
      </g>
    {/if}

    <g aria-hidden="true">
      <rect x={SW.x - 90} y={SW.y - 24} width="180" height="48" rx="9" class="fill-hw-body" filter="url(#ish)" />
      {#each Array(8) as _, i}<rect x={SW.x - 76 + i * 19} y={SW.y - 4} width="13" height="9" rx="2" class={['stroke-hw-dim', i < S.hosts.length ? 'fill-led' : 'fill-hw-port']} />{/each}
      <text x={SW.x - 76} y={SW.y - 10} class="font-mono text-[10px] font-semibold fill-code-ink tracking-[0.03em]">SWITCH DEL AULA</text>
    </g>

    {#each S.hosts as h (h.id)}
      {@const k = netKey(h)}
      {@const mk = IP.mark[h.id]}
      <g
        class="group cursor-pointer focus-visible:outline-none"
        data-host={h.id}
        role="button"
        tabindex="0"
        aria-label={`${h.name}, ${h.ip ? h.ip + '/' + h.prefix : 'sin IP'}`}
        onclick={() => pick(h.id)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(h.id)}
      >
        <rect x={h.x - CW / 2} y={h.y - CH / 2} width={CW} height={CH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(mk, IP.sel === h.id)]} filter="url(#ish)" />
        <rect x={h.x - CW / 2} y={h.y - CH / 2} width="9" height={CH} rx="4" class={NETFILL[cols[k]] ?? 'fill-cable-2'} />
        <rect x={h.x - CW / 2 + 18} y={h.y - 18} width="36" height="36" rx="8" class="fill-paper-2" />
        <g class="gl">{@html glyph(h.kind === 'pc' ? 'pc' : h.kind === 'printer' ? 'printer' : h.kind === 'router' ? 'router' : 'server', h.x - CW / 2 + 36, h.y)}</g>
        <text x={h.x - CW / 2 + 64} y={h.y - 13} class="font-display font-bold text-[15px] fill-ink">{h.name}</text>
        <text x={h.x - CW / 2 + 64} y={h.y + 6} class={['font-mono text-[13px] font-semibold', isIp(h.ip) ? 'fill-ink' : 'fill-bad-ink']}>{h.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</text>
        <text x={h.x - CW / 2 + 64} y={h.y + 23} class="font-mono text-[11px] fill-mute">{h.kind === 'router' ? 'gateway del aula' : h.gw ? `gateway ${h.gw}` : 'sin gateway'}</text>
      </g>
    {/each}
    <g id="pk-ip"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{IP.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html IP.cap || 'Usa <b>Pruébalo tú</b> para hacer un ping. Pulsa un equipo para ver su configuración.'}</p>
</div>

<style>
  /* el dibujo del equipo llega con {@html}; los paquetes los crea run.svelte.ts */
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-ip .pkt rect:first-child) { fill: var(--ink); }
  :global(#pk-ip .pkt path) { stroke: var(--paper); }
  :global(#pk-ip .pkt.rep rect:first-child) { fill: var(--ok); }
  :global(#pk-ip .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-ip .pkt.rep .lb rect) { fill: var(--ok-ink); }
  :global(#pk-ip .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
