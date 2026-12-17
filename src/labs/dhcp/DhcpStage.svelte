<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, node, leaseNote, whoMac, whoIp, clock, dur, leaseEnd, T1, T2 } from './store.svelte';
  import { SEGS } from './scene';
  import { UI } from '../shell/ui.svelte';
  import type { DHost, DIf, DMsg } from '../../engine/dhcp';

  const S = $derived(G.S.sc);
  const R = $derived(S.router);
  const CW = 226,
    CH = 78,
    RW = 164,
    RH = 62;

  // ---------- la concesión del cliente elegido ----------
  const who = $derived(node(G.cli) ?? S.hosts.find((h) => !h.srv));
  const L = $derived(who?.lease ?? null);
  const pct = (t: number) => (L ? Math.min(100, Math.max(0, ((t - L.at) / L.secs) * 100)) : 0);
  const now = $derived(L ? pct(S.now) : 0);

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
  };
  const NOTE: Record<string, string> = { ok: 'fill-ok-ink', warn: 'fill-warn-ink font-bold', bad: 'fill-bad-ink font-bold', mute: 'fill-mute' };
  /** etiqueta de cada interfaz, al lado del router por donde sale su cable */
  const tag = (i: DIf, w: number) => {
    const s = SEGS[i.seg];
    const left = s.x < (R?.x ?? 600);
    return { x: (R?.x ?? 600) + (left ? -1 : 1) * (RW / 2 + 8 + w / 2), y: (R?.y ?? 80) - RH / 2 + 2 };
  };
  const gl = (h: DHost) => (h.id === 'wifi' ? 'wifi' : h.kind === 'laptop' ? 'laptop' : h.kind === 'phone' ? 'pc' : h.kind);

  // ---------- el mensaje ----------
  const KC: Record<string, string> = { DISCOVER: 'bg-acc text-on-color', REQUEST: 'bg-acc text-on-color', OFFER: 'bg-l2 text-ink', ACK: 'bg-ok text-on-color', NAK: 'bg-bad text-on-color', DECLINE: 'bg-warn text-ink', RELEASE: 'bg-paper-3 text-ink' };
  const LEG: Record<string, string> = { bcast: 'en su red', relay: 'por el relay', unicast: 'unicast' };
  const CELLS: [keyof DMsg, string, (m: DMsg) => string][] = [
    ['smac', 'MAC origen', (m) => whoMac(m.smac)],
    ['dmac', 'MAC destino', (m) => whoMac(m.dmac)],
    ['sip', 'IP origen', (m) => whoIp(m.sip)],
    ['dip', 'IP destino', (m) => whoIp(m.dip)],
    ['yiaddr', 'yiaddr', () => 'tu IP'],
    ['giaddr', 'giaddr', () => 'relay'],
  ];
  const val = (m: DMsg, k: keyof DMsg) => (k === 'sip' ? `${m.sip}:${m.sport}` : k === 'dip' ? `${m.dip}:${m.dport}` : String(m[k]));
  const dim = (m: DMsg, k: keyof DMsg) => (k === 'yiaddr' || k === 'giaddr') && m[k] === '0.0.0.0';
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14" aria-live="polite" data-lease-bar>
  <div class="flex flex-wrap gap-x-4 gap-y-1 items-baseline">
    <span class="flex gap-1.5 items-baseline"><span class="text-[13px] text-mute">Reloj</span><code class="text-[14.5px] font-bold" data-clock>{clock(S.now)}</code></span>
    {#if who}
      <b class="text-[14.5px]">Concesión de {who.name}</b>
      {#if L}
        <span class="text-[13.5px] text-ink-2"><code class="font-bold">{L.ip}</code> de <code>{L.server}</code>, dura {dur(L.secs)}; quedan <b>{dur(leaseEnd(L) - S.now)}</b></span>
      {:else}
        <span class="text-[13.5px] text-mute">{who.mode === 'static' ? 'IP puesta a mano: no tiene concesión.' : who.srv ? 'Es el servidor: tiene IP fija.' : who.apipa ? `Sin concesión: ${who.ip} es APIPA.` : 'Ninguna todavía: pide IP desde «Pruébalo tú».'}</span>
      {/if}
    {/if}
  </div>
  {#if L}
    <div class="relative mt-1.5 mb-4 h-3.5 rounded-full overflow-hidden border border-line-2 flex" data-lease-line>
      <span class="h-full bg-ok-t" style:width="{T1 * 100}%"></span>
      <span class="h-full bg-warn-t border-l border-line-2" style:width="{(T2 - T1) * 100}%"></span>
      <span class="h-full bg-bad-t border-l border-line-2 flex-1"></span>
    </div>
    <div class="relative -mt-4 h-4 text-[11.5px] text-ink-2" aria-hidden="true">
      <span class="absolute -translate-x-1/2 whitespace-nowrap" style:left="{T1 * 100}%">T1 {clock(L.at + L.secs * T1).slice(4)}</span>
      <span class="absolute -translate-x-1/2 whitespace-nowrap max-sm:hidden" style:left="{T2 * 100}%">T2 {clock(L.at + L.secs * T2).slice(4)}</span>
      <span class="absolute right-0 whitespace-nowrap">caduca {clock(leaseEnd(L)).slice(4)}</span>
      <span class="absolute left-0 whitespace-nowrap">{clock(L.at).slice(4)}</span>
    </div>
    <span class="relative block h-0" aria-hidden="true"><span class="absolute -top-[34px] w-[3px] h-[22px] rounded bg-ink -translate-x-1/2 [transition:left_0.4s]" style:left="{now}%" data-now-mark></span></span>
  {:else}
    <div class="mt-1.5 mb-4 h-3.5 rounded-full border border-dashed border-line-2" aria-hidden="true"></div>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-dh > *|.coach'}>
  <svg viewBox="0 0 1200 560" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/560]" role="group" aria-label="La red de la escuela con el servidor DHCP">
    <defs>
      <filter id="dsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>

    {#each Object.values(SEGS) as z (z.id)}
      {@const c = ZONE[z.tone]}
      <g aria-hidden="true">
        <rect x={z.z[0]} y={z.z[1]} width={z.z[2]} height={z.z[3]} rx="16" class={[c[0], c[1], 'stroke-[1.5]']} stroke-dasharray="7 5" />
        <text x={z.z[0] + 16} y={z.z[1] + 24} class={['font-display font-bold text-[16px] tracking-[0.02em]', c[2]]}>{z.name}</text>
        <text x={z.z[0] + 16} y={z.z[1] + 43} class={['font-mono text-[14px] font-semibold', c[2]]}>{z.net}</text>
      </g>
    {/each}

    <!-- cables -->
    {#if R}
      {#each R.ifs as i (i.name)}
        <path d="M{R.x} {R.y}L{SEGS[i.seg].x} {SEGS[i.seg].y}" class="fill-none stroke-[3.5] stroke-signal" stroke-linecap="round" />
      {/each}
    {/if}
    {#each S.hosts as h (h.id)}
      <path d="M{h.x} {h.y}L{SEGS[h.seg].x} {SEGS[h.seg].y}" class={['fill-none stroke-[3.5]', h.on ? 'stroke-signal' : 'stroke-bad']} stroke-linecap="round" stroke-dasharray={h.on ? undefined : '6 7'} />
    {/each}

    <!-- switches -->
    {#each Object.values(SEGS) as z (z.id)}
      {@const cnt = S.hosts.filter((h) => h.seg === z.id)}
      <g class="group cursor-pointer focus-visible:outline-none" data-node={'sw:' + z.id} role="button" tabindex="0" aria-label={`Switch de la ${z.name.toLowerCase()}`} onclick={() => pick('sw:' + z.id)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick('sw:' + z.id)}>
        <rect x={z.x - 64} y={z.y - 21} width="128" height="42" rx="8" class={['fill-hw-body', G.sel === 'sw:' + z.id ? 'stroke-acc stroke-3' : 'group-hover:stroke-ink-2 stroke-2 stroke-transparent']} filter="url(#dsh)" />
        {#each Array(6) as _, k}<rect x={z.x - 54 + k * 18.5} y={z.y - 1} width="13" height="9" rx="2" class={['stroke-hw-dim', k < cnt.length + 1 ? 'fill-led' : 'fill-hw-port']} />{/each}
        <text x={z.x - 54} y={z.y - 7} class="font-body text-[11px] font-semibold fill-code-ink">Switch</text>
        {#if S.snoop}
          <rect x={z.x - 52} y={z.y + 24} width="104" height="22" rx="11" class="fill-ok" />
          <text x={z.x} y={z.y + 39.5} text-anchor="middle" class="font-body text-[12.5px] font-bold fill-on-color">DHCP snooping</text>
        {/if}
      </g>
    {/each}

    <!-- router -->
    {#if R}
      {#each R.ifs as i (i.name)}
        {@const lab = `${i.name}: ${i.ip}`}
        {@const w = lab.length * 7.8 + 18}
        {@const m = tag(i, w)}
        <g aria-hidden="true" data-if={i.name}>
          <rect x={m.x - w / 2} y={m.y - 11} width={w} height="22" rx="11" class="fill-ink" />
          <text x={m.x} y={m.y + 4.5} text-anchor="middle" class="font-mono text-[12.5px] font-semibold fill-paper">{lab}</text>
          {#if i.seg !== 'aula'}
            <text x={m.x} y={m.y + 32} text-anchor="middle" class={['font-mono text-[13px]', i.helper ? 'fill-ok-ink font-bold' : 'fill-mute']} data-helper>{i.helper ? `relay a ${i.helper}` : 'sin relay'}</text>
          {/if}
        </g>
      {/each}
      <g class="group cursor-pointer focus-visible:outline-none" data-node="router" role="button" tabindex="0" aria-label="Router" onclick={() => pick('router')} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick('router')}>
        <rect x={R.x - RW / 2} y={R.y - RH / 2} width={RW} height={RH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(G.mark.router, G.sel === 'router')]} filter="url(#dsh)" />
        <rect x={R.x - RW / 2 + 11} y={R.y - 19} width="38" height="38" rx="8" class="fill-ink" />
        <g class="gl gl-r">{@html glyph('router', R.x - RW / 2 + 30, R.y)}</g>
        <text x={R.x - RW / 2 + 58} y={R.y - 3} class="font-display font-bold text-[18px] fill-ink">{R.name}</text>
        <text x={R.x - RW / 2 + 58} y={R.y + 16} class="font-body text-[13px] fill-mute">une las dos redes</text>
        {#if G.say.router}
          {@const s = G.say.router}
          {@const sw = s.t.length * 7.4 + 22}
          <g class="pointer-events-none" data-say={s.k}>
            <rect x={R.x - sw / 2} y={R.y + RH / 2 + 8} width={sw} height="26" rx="13" class={SAY[s.k][0]} />
            <text x={R.x} y={R.y + RH / 2 + 26} text-anchor="middle" class={['font-body font-bold text-[13px]', SAY[s.k][1]]}>{s.t}</text>
          </g>
        {/if}
      </g>
    {/if}

    <!-- equipos -->
    {#each S.hosts as n (n.id)}
      {@const mk = G.mark[n.id]}
      {@const note = leaseNote(n)}
      <g
        class="group cursor-pointer focus-visible:outline-none"
        data-node={n.id}
        role="button"
        tabindex="0"
        aria-label={`${n.name}, ${n.ip ?? 'sin IP'}`}
        onclick={() => pick(n.id)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(n.id)}
      >
        <g opacity={n.on ? 1 : 0.5}>
          <rect x={n.x - CW / 2} y={n.y - CH / 2} width={CW} height={CH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(mk, G.sel === n.id || (G.cli === n.id && !G.sel))]} filter="url(#dsh)" />
          <rect x={n.x - CW / 2 + 11} y={n.y - 19} width="38" height="38" rx="8" class={n.id === 'wifi' ? 'fill-warn-t' : n.srv ? 'fill-ink' : 'fill-paper-2'} />
          <g class={n.srv && n.id !== 'wifi' ? 'gl gl-r' : 'gl'}>{@html glyph(gl(n), n.x - CW / 2 + 30, n.y)}</g>
          <text x={n.x - CW / 2 + 58} y={n.y - 14} class="font-display font-bold text-[18px] fill-ink">{n.name}</text>
          <text x={n.x - CW / 2 + 58} y={n.y + 6} class={['font-mono text-[14.5px] font-semibold', n.apipa ? 'fill-bad-ink' : 'fill-ink']}>{n.ip ? `${n.ip}/${n.prefix}` : 'sin IP'}</text>
          <text x={n.x - CW / 2 + 58} y={n.y + 25} class={['font-body text-[13px]', NOTE[note.k]]}>{note.t}</text>
        </g>
        {#if G.say[n.id]}
          {@const s = G.say[n.id]}
          {@const sw = s.t.length * 7.4 + 22}
          <g class="pointer-events-none" data-say={s.k}>
            <rect x={n.x - sw / 2} y={n.y - CH / 2 - 34} width={sw} height="26" rx="13" class={SAY[s.k][0]} />
            <path d="M{n.x - 6} {n.y - CH / 2 - 9}l6 7 6-7z" class={SAY[s.k][0]} />
            <text x={n.x} y={n.y - CH / 2 - 16} text-anchor="middle" class={['font-body font-bold text-[13px]', SAY[s.k][1]]}>{s.t}</text>
          </g>
        {/if}
      </g>
    {/each}
    <g id="pk-dh"></g>
  </svg>
</div>

<div class="py-1.5 px-3 border-t border-line bg-sheet min-h-[58px] grid gap-1" aria-live="polite" data-msg>
  {#if G.msg}
    {@const m = G.msg}
    <div class="grid grid-rows-2 grid-flow-col grid-cols-[auto_repeat(3,minmax(0,1fr))] max-md:grid-cols-2 max-md:grid-rows-none max-md:grid-flow-row gap-1 items-stretch">
      <div class="grid content-center gap-0.5 pr-1 row-span-2 max-md:row-span-1 max-md:col-span-2" data-cell="t">
        <span class={['justify-self-start rounded-md py-0.5 px-2 font-mono text-[13.5px] font-bold', KC[m.t]]}>DHCP{m.t}</span>
        <span class="text-[11.5px] text-ink-2">{m.n}.º mensaje, {LEG[m.leg]}</span>
      </div>
      {#each CELLS as [k, lab, sub] (k)}
        <div class={['rounded-lg border-[1.5px] py-px px-2 min-w-0 flex flex-wrap gap-x-2 items-baseline', dim(m, k) ? 'bg-sheet border-line opacity-60' : k === 'yiaddr' || k === 'giaddr' ? 'bg-warn-t border-warn' : 'bg-sheet-2 border-line']} data-cell={k}>
          <span class="flex gap-1.5 items-baseline min-w-0"><span class={['text-[11.5px] font-bold whitespace-nowrap', k === 'smac' || k === 'dmac' ? 'text-l2' : 'text-l3']}>{lab}</span><span class="text-[11.5px] text-ink-2 font-semibold truncate">{dim(m, k) ? 'vacío' : sub(m)}</span></span>
          <code class="text-[13px] max-sm:text-[12px] font-bold truncate bg-transparent p-0 ml-auto">{val(m, k)}</code>
        </div>
      {/each}
    </div>
    <div class="flex flex-wrap gap-1.5 items-center text-[12.5px]">
      {#each m.opts as [k, v] (k)}<span class="rounded-md border border-line bg-sheet-2 py-px px-1.5"><span class="text-mute">{k}:</span> <b class="font-mono">{v}</b></span>{/each}
      <span class="text-ink-2">{m.note}</span>
    </div>
  {:else}
    <p class="m-0 text-[13.5px] text-mute">Aquí verás cada mensaje DHCP: quién lo manda y a quién (MAC e IP, con los puertos 67 y 68), la IP que se ofrece (<b class="text-ink-2">yiaddr</b>), la IP del relay (<b class="text-ink-2">giaddr</b>) y las opciones: máscara, gateway, DNS y tiempo de concesión.</p>
  {/if}
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none min-w-7 h-7 px-1 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Elige un equipo en <b>Pruébalo tú</b> y pulsa <b>Pedir IP</b>: verás los cuatro mensajes del DHCP (Discover, Offer, Request, Ack). Pulsa un equipo, el router o un switch para ver su ficha.'}</p>
</div>

<style>
  /* el dibujo del equipo llega con {@html}; los sobres los crea run.svelte.ts */
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gl-r :global(*) { stroke: var(--paper); }
  :global(#pk-dh .pkt .bd) { fill: var(--ink); }
  :global(#pk-dh .pkt path) { stroke: var(--paper); }
  :global(#pk-dh .pkt.disc .bd), :global(#pk-dh .pkt.req .bd) { fill: var(--acc); }
  :global(#pk-dh .pkt.offer .bd) { fill: var(--l2); }
  :global(#pk-dh .pkt.offer path) { stroke: var(--ink); }
  :global(#pk-dh .pkt.ack .bd) { fill: var(--ok); }
  :global(#pk-dh .pkt.nak .bd), :global(#pk-dh .pkt.drop .bd) { fill: var(--bad); }
  :global(#pk-dh .pkt.decl .bd), :global(#pk-dh .pkt.arp .bd) { fill: var(--warn); }
  :global(#pk-dh .pkt.decl path), :global(#pk-dh .pkt.arp path) { stroke: var(--ink); }
  :global(#pk-dh .pkt.rel .bd) { fill: var(--mute); }
  :global(#pk-dh .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-dh .pkt.ack .lb rect) { fill: var(--ok-ink); }
  :global(#pk-dh .pkt.nak .lb rect), :global(#pk-dh .pkt.drop .lb rect) { fill: var(--bad-ink); }
  :global(#pk-dh .pkt.arp .lb rect), :global(#pk-dh .pkt.decl .lb rect) { fill: var(--warn-ink); }
  :global(#pk-dh .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
