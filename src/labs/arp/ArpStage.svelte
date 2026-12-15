<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { A, aev, host, router, cacheOf, SW, INET, WAN } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { stateOf, OS_NAME, TTL0 } from '../../engine/arp';

  const S = $derived(A.S);
  const R = $derived(router());
  const src = $derived(host(A.src) ?? S.hosts.find((h) => h.kind !== 'router'));
  const rows = $derived(src ? cacheOf(src.id) : []);
  const CW = 228,
    CH = 80;
  $effect(() => {
    const t = setInterval(() => (A.now = Date.now()), 4000);
    return () => clearInterval(t);
  });

  function pick(id: string) {
    A.sel = id;
    aev.add('sel-' + id);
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
  const CLOUD: Record<string, string> = { ok: 'stroke-ok stroke-3 fill-ok-t', bad: 'stroke-bad stroke-3 fill-bad-t', in: 'stroke-acc stroke-3 fill-sheet' };
  // bocadillo sobre cada equipo mientras se anima la petición ARP
  const SAY: Record<string, [string, string]> = {
    ok: ['fill-ok', 'fill-on-color'],
    no: ['fill-paper-3', 'fill-mute'],
    ask: ['fill-acc', 'fill-on-color'],
    warn: ['fill-warn', 'fill-ink'],
    bad: ['fill-bad', 'fill-on-color'],
  };
  const ST: Record<string, string> = { REACHABLE: 'bg-ok-t text-ok-ink', STALE: 'bg-warn-t text-warn-ink', FAILED: 'bg-bad-t text-bad-ink', PERMANENT: 'bg-acc-t text-acc-d' };
  const sub = (h: (typeof S.hosts)[number]) => (h.kind === 'router' ? 'gateway del aula' : S.hide ? '' : OS_NAME[h.os] + ` · TTL ${TTL0[h.os]}`);
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14" aria-live="polite" data-cache-bar>
  <div class="flex flex-wrap gap-x-3 gap-y-1 items-baseline mb-1">
    <b class="text-[14.5px]">Caché ARP de {src?.name ?? '—'}</b>
    <span class="text-[13px] text-mute">lo que sabe: qué MAC tiene cada IP de su red</span>
  </div>
  {#if rows.length}
    <div class="flex flex-wrap gap-2">
      {#each rows as e (e.ip)}
        {@const st = stateOf(e, A.now)}
        <span class={['inline-flex flex-wrap gap-x-2 gap-y-0.5 items-center max-w-full rounded-lg border-[1.5px] py-0.5 px-2 text-[13.5px] max-sm:text-[12.5px] bg-sheet [transition:border-color_0.3s]', A.fresh === e.ip ? 'border-acc' : 'border-line']} data-entry={e.ip}>
          <code class="font-bold">{e.ip}</code>
          {#if st !== 'FAILED'}<span class="text-mute" aria-hidden="true">→</span><code class="text-[12.5px]">{e.mac}</code>{/if}
          <span class={['rounded-full px-2 text-[11px] font-bold tracking-[0.03em]', ST[st]]}>{st}</span>
        </span>
      {/each}
    </div>
  {:else}
    <p class="m-0 text-[13.5px] text-mute">Vacía: todavía no ha hablado con nadie. El primer ping tendrá que preguntar por ARP.</p>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-arp > *|.coach'}>
  <svg viewBox="0 0 1000 570" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[760px] max-sm:h-auto max-sm:aspect-[1000/570]" role="group" aria-label="Red del aula: equipos conectados a un switch">
    <defs>
      <filter id="ash" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#if R && S.internet}
      <path d="M{R.x} {R.y}L{INET.x} {INET.y}" class="fill-none stroke-cable-2 stroke-[3.5]" stroke-linecap="round" stroke-dasharray="8 6" />
    {/if}
    {#each S.hosts as h (h.id)}
      <path d="M{h.x} {h.y}L{SW.x} {SW.y}" class={['fill-none stroke-[3.5]', h.on || S.hide ? 'stroke-signal' : 'stroke-bad']} stroke-linecap="round" stroke-dasharray={h.on || S.hide ? undefined : '6 7'} />
    {/each}

    {#if S.internet}
      <g data-inet>
        <path d="M{INET.x - 70} {INET.y + 26}h128a30 30 0 0 0 0-60 42 42 0 0 0-78-14 32 32 0 0 0-50 74z" class={CLOUD[A.mark.inet ?? ''] ?? 'fill-sheet stroke-line-2 stroke-[1.5]'} />
        <text x={INET.x - 6} y={INET.y + 2} class="font-display font-bold text-[16px] fill-ink" text-anchor="middle">Internet</text>
        <text x={INET.x - 6} y={INET.y + 46} class="font-mono text-[11.5px] fill-ink-2" text-anchor="middle">{WAN[0].name}, {WAN[0].ip}</text>
      </g>
    {/if}

    <g aria-hidden="true">
      <rect x={SW.x - 90} y={SW.y - 24} width="180" height="48" rx="9" class="fill-hw-body" filter="url(#ash)" />
      {#each Array(8) as _, i}<rect x={SW.x - 76 + i * 19} y={SW.y - 4} width="13" height="9" rx="2" class={['stroke-hw-dim', i < S.hosts.length && (S.hosts[i].on || S.hide) ? 'fill-led' : 'fill-hw-port']} />{/each}
      <text x={SW.x - 76} y={SW.y - 10} class="font-mono text-[10px] font-semibold fill-code-ink tracking-[0.03em]">SWITCH DEL AULA</text>
    </g>

    {#each S.hosts as h (h.id)}
      {@const mk = A.mark[h.id]}
      {@const dim = !h.on && !S.hide}
      <g
        class="group cursor-pointer focus-visible:outline-none"
        data-host={h.id}
        role="button"
        tabindex="0"
        aria-label={`${h.name}, ${h.ip || 'sin IP'}, MAC ${h.mac}`}
        onclick={() => pick(h.id)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(h.id)}
      >
        <g opacity={dim ? 0.5 : 1}>
          <rect x={h.x - CW / 2} y={h.y - CH / 2} width={CW} height={CH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(mk, A.sel === h.id)]} filter="url(#ash)" />
          <rect x={h.x - CW / 2 + 14} y={h.y - 18} width="36" height="36" rx="8" class="fill-paper-2" />
          <g class="gl">{@html glyph(h.kind === 'pc' ? 'pc' : h.kind, h.x - CW / 2 + 32, h.y)}</g>
          <text x={h.x - CW / 2 + 60} y={h.y - 17} class="font-display font-bold text-[15px] fill-ink">{h.name}</text>
          <text x={h.x - CW / 2 + 60} y={h.y + 2} class="font-mono text-[13px] font-semibold fill-ink">{h.ip || 'sin IP'}</text>
          <text x={h.x - CW / 2 + 60} y={h.y + 18} class="font-mono text-[11px] fill-ink-2">{h.mac}</text>
          <text x={h.x - CW / 2 + 60} y={h.y + 32} class="font-body text-[10.5px] fill-mute">{dim ? 'apagado / sin cable' : sub(h)}</text>
          {#if !h.icmp && !S.hide}
            <g transform="translate({h.x + CW / 2 - 22} {h.y - CH / 2 + 8})" aria-hidden="true">
              <path d="M7 0l7 3v5c0 5-3 8-7 9-4-1-7-4-7-9V3z" class="fill-warn stroke-warn-ink stroke-[1.2]" />
              <path d="M4 8h6" class="stroke-ink stroke-[1.6]" stroke-linecap="round" />
            </g>
          {/if}
        </g>
        {#if A.say[h.id]}
          {@const s = A.say[h.id]}
          {@const w = s.t.length * 7.4 + 22}
          <g class="pointer-events-none" data-say={s.k}>
            <rect x={h.x - w / 2} y={h.y - CH / 2 - 34} width={w} height="26" rx="13" class={SAY[s.k][0]} />
            <path d="M{h.x - 6} {h.y - CH / 2 - 9}l6 7 6-7z" class={SAY[s.k][0]} />
            <text x={h.x} y={h.y - CH / 2 - 16} text-anchor="middle" class={['font-body font-bold text-[13px]', SAY[s.k][1]]}>{s.t}</text>
          </g>
        {/if}
      </g>
    {/each}
    <g id="pk-arp"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{A.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html A.cap || 'Usa <b>Pruébalo tú</b> para hacer un ping y mira la caché ARP de arriba. Pulsa un equipo para ver su ficha.'}</p>
</div>

<style>
  /* el dibujo del equipo llega con {@html}; los sobres los crea run.svelte.ts */
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-arp .pkt .bd) { fill: var(--ink); }
  :global(#pk-arp .pkt path) { stroke: var(--paper); }
  :global(#pk-arp .pkt.req .bd) { fill: var(--warn); }
  :global(#pk-arp .pkt.req path) { stroke: var(--ink); }
  :global(#pk-arp .pkt.rep .bd) { fill: var(--l2); }
  :global(#pk-arp .pkt.rep path) { stroke: var(--ink); }
  :global(#pk-arp .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-arp .pkt.err .bd) { fill: var(--bad); }
  :global(#pk-arp .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-arp .pkt.req .lb rect) { fill: var(--warn-ink); }
  :global(#pk-arp .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-arp .pkt.err .lb rect) { fill: var(--bad-ink); }
  :global(#pk-arp .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
