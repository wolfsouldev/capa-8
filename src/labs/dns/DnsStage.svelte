<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, ev, node, noteOf, whoIp, clock, alive, rrText } from './store.svelte';
  import { LAN, INET, TREE } from './scene';
  import { UI } from '../shell/ui.svelte';
  import type { DNode, QMsg, RR } from '../../engine/dns';

  const S = $derived(G.S.sc);
  const R = $derived(S.router);
  const srv = $derived(node('srv'));
  const CW = 226,
    CH = 78,
    IW = 206,
    IH = 74,
    RW = 176,
    RH = 62;

  function pick(id: string) {
    G.sel = id;
    ev('sel-' + id);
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
  const NOTE: Record<string, string> = { ok: 'fill-ok-ink', warn: 'fill-warn-ink font-bold', bad: 'fill-bad-ink font-bold', mute: 'fill-mute' };
  const lans = $derived(S.nodes.filter((n) => n.net === 'lan'));
  const inets = $derived(S.nodes.filter((n) => n.net === 'inet'));
  const gl = (n: DNode) => (n.kind === 'laptop' ? 'laptop' : n.kind);
  /** de qué zona es cada servidor de Internet, para la línea de delegación */
  const DELEG: Record<string, string> = { 'tld-cu': 'delega .cu', 'tld-com': 'delega .com', umcc: 'delega umcc.cu', example: 'delega example.com' };
  const edge = (a: DNode, b: DNode) => {
    const dy = b.y - a.y;
    return { x1: a.x + (b.x - a.x) * (IH / 2 / Math.abs(dy)), y1: a.y + Math.sign(dy) * (IH / 2), x2: b.x - (b.x - a.x) * (IH / 2 / Math.abs(dy)), y2: b.y - Math.sign(dy) * (IH / 2) };
  };

  // ---------- el mensaje ----------
  const KIND: Record<string, [string, string]> = {
    query: ['Pregunta', 'bg-acc text-on-color'],
    answer: ['Respuesta', 'bg-ok text-on-color'],
    referral: ['Referencia', 'bg-l2 text-ink'],
    nx: ['NXDOMAIN', 'bg-warn text-ink'],
    nodata: ['Sin datos', 'bg-warn text-ink'],
    servfail: ['SERVFAIL', 'bg-bad text-on-color'],
    refused: ['REFUSED', 'bg-bad text-on-color'],
    lost: ['Perdido', 'bg-paper-3 text-ink'],
  };
  const sec = (rs: RR[]) => (rs.length ? rs.map((r) => (r.type === 'SOA' ? `SOA ${r.name || '.'}` : `${r.type} ${rrText(r)}`)).join(', ') : '');
  const leg = (m: QMsg) => {
    const a = node(m.from),
      b = node(m.to);
    if (!m.qr) return b?.net === 'inet' ? 'iterativa' : m.flags.includes('rd') ? 'recursiva' : 'sin recursión';
    return a?.net === 'inet' ? (m.flags.includes('aa') ? 'con autoridad' : 'de Internet') : m.flags.includes('aa') ? 'con autoridad' : 'al equipo';
  };
  const last = $derived(G.last);
  const lastWho = $derived(last ? (node(last.who)?.name ?? '') : '');
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-4 gap-y-1 items-center" aria-live="polite" data-dns-bar>
  <span class="flex gap-1.5 items-baseline"><span class="text-[13px] text-mute">Reloj</span><code class="text-[14.5px] font-bold" data-clock>{clock(S.now)}</code></span>
  {#if srv?.srv}
    <span class="text-[13.5px] text-ink-2">Servidor DNS: <b class={srv.srv.on ? 'text-ok-ink' : 'text-bad-ink'}>{srv.srv.on ? 'en marcha' : 'parado'}</b>, recursión <b class={srv.srv.recursion ? 'text-ok-ink' : 'text-bad-ink'}>{srv.srv.recursion ? 'sí' : 'no'}</b>, caché de {alive(srv.srv.cache, S.now).length}</span>
  {/if}
  <span class="text-[13.5px] text-ink-2">Internet: <b class={R.wan ? 'text-ok-ink' : 'text-bad-ink'}>{R.wan ? 'conectado' : 'sin conexión'}</b></span>
  {#if last}
    <span class={['rounded-md border py-0.5 px-2 text-[13.5px] min-w-0', last.res === 'ok' ? 'border-ok bg-ok-t' : 'border-bad bg-bad-t']} data-last={last.res}>
      <b>{last.res === 'ok' ? '✓' : '✕'} {lastWho}:</b> <span class="font-mono text-[13px] break-all">{last.txt}</span>
    </span>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-dns > *|.coach'}>
  <svg viewBox="0 0 1200 560" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/560]" role="group" aria-label="La red de la escuela con su servidor DNS y la jerarquía del DNS en Internet">
    <defs>
      <filter id="dnsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>

    <!-- zonas -->
    <g aria-hidden="true">
      <rect x={LAN.z[0]} y={LAN.z[1]} width={LAN.z[2]} height={LAN.z[3]} rx="16" class="fill-zone-a stroke-zone-a-line stroke-[1.5]" stroke-dasharray="7 5" />
      <text x={LAN.z[0] + 16} y={LAN.z[1] + 24} class="font-display font-bold text-[16px] tracking-[0.02em] fill-zone-a-ink">{LAN.name}</text>
      <text x={LAN.z[0] + 16} y={LAN.z[1] + 43} class="font-mono text-[14px] font-semibold fill-zone-a-ink">{LAN.net}</text>
      <text x={LAN.z[0] + LAN.z[2] - 16} y={LAN.z[1] + 24} text-anchor="end" class="font-mono text-[14px] font-semibold fill-zone-a-ink">escuela.lab</text>
      <rect x={INET.z[0]} y={INET.z[1]} width={INET.z[2]} height={INET.z[3]} rx="16" class="fill-zone-c stroke-zone-c-line stroke-[1.5]" stroke-dasharray="7 5" />
      <text x={INET.z[0] + 16} y={INET.z[1] + 24} class="font-display font-bold text-[16px] tracking-[0.02em] fill-zone-c-ink">{INET.name}</text>
      <text x={INET.z[0] + 16} y={INET.z[1] + 43} class="font-body text-[14px] font-semibold fill-zone-c-ink">{INET.sub}</text>
    </g>

    <!-- cables de la escuela y salida a Internet -->
    <path d="M{R.x} {R.y}L{LAN.x} {LAN.y}" class="fill-none stroke-[3.5] stroke-signal" stroke-linecap="round" />
    <path d="M{R.x} {R.y}L{INET.x} {INET.y}" class={['fill-none stroke-[3.5]', R.wan ? 'stroke-signal' : 'stroke-bad']} stroke-linecap="round" stroke-dasharray={R.wan ? undefined : '6 7'} data-wan-line />
    {#if !R.wan}
      <g aria-hidden="true">
        <rect x={(R.x + INET.x) / 2 - 52} y={(R.y + INET.y) / 2 - 13} width="104" height="26" rx="13" class="fill-bad" />
        <text x={(R.x + INET.x) / 2} y={(R.y + INET.y) / 2 + 4.5} text-anchor="middle" class="font-body font-bold text-[13px] fill-on-color">sin Internet</text>
      </g>
    {/if}
    {#each lans as n (n.id)}
      <path d="M{n.x} {n.y}L{LAN.x} {LAN.y}" class={['fill-none stroke-[3.5]', n.on ? 'stroke-signal' : 'stroke-bad']} stroke-linecap="round" stroke-dasharray={n.on ? undefined : '6 7'} />
    {/each}

    <!-- delegaciones -->
    {#each TREE as [a, b] (b)}
      {@const A = node(a)}
      {@const B = node(b)}
      {#if A && B}
        {@const e = edge(A, B)}
        {@const lab = DELEG[b]}
        {@const w = lab.length * 7 + 16}
        <g aria-hidden="true">
          <path d="M{e.x1} {e.y1}L{e.x2} {e.y2}" class="fill-none stroke-zone-c-line stroke-[2.2]" stroke-dasharray="2 6" stroke-linecap="round" />
          <rect x={(e.x1 + e.x2) / 2 - w / 2} y={(e.y1 + e.y2) / 2 - 11} width={w} height="22" rx="11" class="fill-sheet stroke-zone-c-line" />
          <text x={(e.x1 + e.x2) / 2} y={(e.y1 + e.y2) / 2 + 4.5} text-anchor="middle" class="font-body text-[12.5px] font-semibold fill-zone-c-ink">{lab}</text>
        </g>
      {/if}
    {/each}

    <!-- Internet -->
    <g aria-hidden="true">
      <circle cx={INET.x} cy={INET.y} r="32" class="fill-sheet stroke-zone-c-line stroke-2" />
      <g class="gl">{@html glyph('cloud', INET.x, INET.y)}</g>
    </g>

    <!-- switch -->
    <g class="group cursor-pointer focus-visible:outline-none" data-node="sw" role="button" tabindex="0" aria-label="Switch de la escuela" onclick={() => pick('sw')} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick('sw')}>
      <rect x={LAN.x - 64} y={LAN.y - 21} width="128" height="42" rx="8" class={['fill-hw-body', G.sel === 'sw' ? 'stroke-acc stroke-3' : 'group-hover:stroke-ink-2 stroke-2 stroke-transparent']} filter="url(#dnsh)" />
      {#each Array(6) as _, k}<rect x={LAN.x - 54 + k * 18.5} y={LAN.y - 1} width="13" height="9" rx="2" class={['stroke-hw-dim', k < lans.filter((n) => n.on).length + 1 ? 'fill-led' : 'fill-hw-port']} />{/each}
      <text x={LAN.x - 54} y={LAN.y - 7} class="font-body text-[11px] font-semibold fill-code-ink">Switch</text>
    </g>

    <!-- router -->
    <g class="group cursor-pointer focus-visible:outline-none" data-node="router" role="button" tabindex="0" aria-label="Router" onclick={() => pick('router')} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick('router')}>
      <rect x={R.x - RW / 2} y={R.y - RH / 2} width={RW} height={RH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(G.mark.router, G.sel === 'router')]} filter="url(#dnsh)" />
      <rect x={R.x - RW / 2 + 11} y={R.y - 19} width="38" height="38" rx="8" class="fill-ink" />
      <g class="gl gl-r">{@html glyph('router', R.x - RW / 2 + 30, R.y)}</g>
      <text x={R.x - RW / 2 + 58} y={R.y - 3} class="font-display font-bold text-[18px] fill-ink">{R.name}</text>
      <text x={R.x - RW / 2 + 58} y={R.y + 16} class={['font-mono text-[13px] font-semibold', R.wan ? 'fill-mute' : 'fill-bad-ink']}>{R.ip}</text>
    </g>

    <!-- equipos de la escuela -->
    {#each lans as n (n.id)}
      {@const mk = G.mark[n.id]}
      {@const note = noteOf(n)}
      <g class="group cursor-pointer focus-visible:outline-none" data-node={n.id} role="button" tabindex="0" aria-label={`${n.name}, ${n.ip}`} onclick={() => pick(n.id)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(n.id)}>
        <g opacity={n.on ? 1 : 0.5}>
          <rect x={n.x - CW / 2} y={n.y - CH / 2} width={CW} height={CH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(mk, G.sel === n.id || (G.cli === n.id && !G.sel))]} filter="url(#dnsh)" />
          <rect x={n.x - CW / 2 + 11} y={n.y - 19} width="38" height="38" rx="8" class={n.srv ? 'fill-ink' : 'fill-paper-2'} />
          <g class={n.srv ? 'gl gl-r' : 'gl'}>{@html glyph(gl(n), n.x - CW / 2 + 30, n.y)}</g>
          <text x={n.x - CW / 2 + 58} y={n.y - 14} class="font-display font-bold text-[18px] fill-ink">{n.name}</text>
          <text x={n.x - CW / 2 + 58} y={n.y + 6} class="font-mono text-[14.5px] font-semibold fill-ink">{n.ip}</text>
          <text x={n.x - CW / 2 + 58} y={n.y + 25} class={['font-body text-[13px]', NOTE[note.k]]}>{note.t}</text>
          {#if !n.srv && !n.web}
            <text x={n.x + CW / 2 - 10} y={n.y - 14} text-anchor="end" class="font-body text-[12px] fill-mute">{n.os === 'windows' ? 'Windows' : 'Linux'}</text>
          {/if}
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

    <!-- servidores de Internet -->
    {#each inets as n (n.id)}
      {@const mk = G.mark[n.id]}
      <g class="group cursor-pointer focus-visible:outline-none" data-node={n.id} role="button" tabindex="0" aria-label={`${n.name}, ${n.srv?.fqdn}, ${n.ip}`} onclick={() => pick(n.id)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(n.id)}>
        <g opacity={n.on ? 1 : 0.5}>
          <rect x={n.x - IW / 2} y={n.y - IH / 2} width={IW} height={IH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(mk, G.sel === n.id)]} filter="url(#dnsh)" />
          <rect x={n.x - IW / 2 + 10} y={n.y - 18} width="36" height="36" rx="8" class={n.srv?.role === 'root' ? 'fill-l7' : 'fill-paper-2'} />
          <g class={n.srv?.role === 'root' ? 'gl gl-r' : 'gl'}>{@html glyph('server', n.x - IW / 2 + 28, n.y)}</g>
          <text x={n.x - IW / 2 + 54} y={n.y - 15} class="font-display font-bold text-[17px] fill-ink">{n.name}</text>
          <text x={n.x - IW / 2 + 54} y={n.y + 4} class="font-mono text-[12.5px] font-semibold fill-ink">{n.srv?.fqdn}</text>
          <text x={n.x - IW / 2 + 54} y={n.y + 22} class={['font-mono text-[12.5px]', n.on ? 'fill-mute' : 'fill-bad-ink font-bold']}>{n.on ? n.ip : 'caído'}</text>
        </g>
      </g>
    {/each}
    <g id="pk-dns"></g>
  </svg>
</div>

<div class="py-1.5 px-3 border-t border-line bg-sheet min-h-[58px] grid gap-1" aria-live="polite" data-msg>
  {#if G.msg}
    {@const m = G.msg}
    {@const k = KIND[m.kind]}
    <div class="grid grid-rows-2 grid-flow-col grid-cols-[auto_repeat(3,minmax(0,1fr))] max-md:grid-cols-2 max-md:grid-rows-none max-md:grid-flow-row gap-1 items-stretch">
      <div class="grid content-center gap-0.5 pr-1 row-span-2 max-md:row-span-1 max-md:col-span-2" data-cell="t">
        <span class={['justify-self-start rounded-md py-0.5 px-2 font-mono text-[13.5px] font-bold', k[1]]}>{k[0]}</span>
        <span class="text-[11.5px] text-ink-2">{m.n}.º mensaje, {leg(m)}</span>
      </div>
      <div class="rounded-lg border-[1.5px] py-px px-2 min-w-0 flex gap-x-2 items-baseline bg-sheet-2 border-line" data-cell="q">
        <span class="text-[11.5px] font-bold text-l7 whitespace-nowrap">Pregunta</span>
        <code class="text-[13px] max-sm:text-[12px] font-bold truncate min-w-0 bg-transparent p-0 ml-auto">{m.q.name || '.'} {m.q.type}</code>
      </div>
      <div class="rounded-lg border-[1.5px] py-px px-2 min-w-0 flex gap-x-2 items-baseline bg-sheet-2 border-line" data-cell="id">
        <span class="text-[11.5px] font-bold text-l7 whitespace-nowrap">ID</span><span class="text-[11.5px] text-ink-2 font-semibold truncate min-w-0">flags {m.flags.join(' ') || 'ninguna'}</span>
        <code class="text-[13px] max-sm:text-[12px] font-bold flex-none bg-transparent p-0 ml-auto">{m.id}</code>
      </div>
      <div class="rounded-lg border-[1.5px] py-px px-2 min-w-0 flex gap-x-2 items-baseline bg-sheet-2 border-line" data-cell="sip">
        <span class="flex gap-1.5 items-baseline min-w-0"><span class="text-[11.5px] font-bold text-l3 whitespace-nowrap">IP origen</span><span class="text-[11.5px] text-ink-2 font-semibold truncate">{whoIp(m.sip)}</span></span>
        <code class="text-[13px] max-sm:text-[12px] font-bold flex-none bg-transparent p-0 ml-auto">{m.sip}:{m.sport}</code>
      </div>
      <div class="rounded-lg border-[1.5px] py-px px-2 min-w-0 flex gap-x-2 items-baseline bg-sheet-2 border-line" data-cell="dip">
        <span class="flex gap-1.5 items-baseline min-w-0"><span class="text-[11.5px] font-bold text-l3 whitespace-nowrap">IP destino</span><span class="text-[11.5px] text-ink-2 font-semibold truncate">{whoIp(m.dip) || 'nadie'}</span></span>
        <code class="text-[13px] max-sm:text-[12px] font-bold flex-none bg-transparent p-0 ml-auto">{m.dip}:{m.dport}</code>
      </div>
      <div class={['rounded-lg border-[1.5px] py-px px-2 min-w-0 flex gap-x-2 items-baseline', m.an.length ? 'bg-ok-t border-ok' : 'bg-sheet border-line']} data-cell="an">
        <span class="text-[11.5px] font-bold text-ok-ink whitespace-nowrap">Respuesta</span>
        <code class="text-[13px] max-sm:text-[12px] font-bold truncate min-w-0 bg-transparent p-0 ml-auto" title={sec(m.an)}>{sec(m.an) || 'vacía'}</code>
      </div>
      <div class={['rounded-lg border-[1.5px] py-px px-2 min-w-0 flex gap-x-2 items-baseline', m.ns.length ? 'bg-warn-t border-warn' : 'bg-sheet border-line']} data-cell="ns">
        <span class="text-[11.5px] font-bold text-warn-ink whitespace-nowrap">Autoridad</span>
        <code class="text-[13px] max-sm:text-[12px] font-bold truncate min-w-0 bg-transparent p-0 ml-auto" title={sec(m.ns)}>{sec(m.ns) || 'vacía'}</code>
      </div>
    </div>
    <div class="flex flex-wrap gap-1.5 items-center text-[12.5px]">
      {#each m.ar as r (r.name + r.value)}<span class="rounded-md border border-line bg-sheet-2 py-px px-1.5"><span class="text-mute">adicional:</span> <b class="font-mono">{r.name} {r.value}</b></span>{/each}
      <span class="text-ink-2">{m.note}</span>
    </div>
  {:else}
    <p class="m-0 text-[13.5px] text-mute">Aquí verás cada mensaje DNS: la <b class="text-ink-2">pregunta</b> (nombre y tipo), el <b class="text-ink-2">ID</b> que une pregunta y respuesta, las <b class="text-ink-2">flags</b> (rd: quiero recursión; ra: la ofrezco; aa: respuesta con autoridad), las IP con el puerto 53 y las secciones de <b class="text-ink-2">respuesta</b> y <b class="text-ink-2">autoridad</b>.</p>
  {/if}
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none min-w-7 h-7 px-1 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Elige un equipo y un nombre en <b>Pruébalo tú</b> y pulsa <b>Resolver</b>: verás la pregunta viajar al servidor DNS y, si hace falta, a la raíz, al TLD y al servidor autoritativo. Pulsa cualquier equipo para ver su ficha.'}</p>
</div>

<style>
  /* el dibujo del equipo llega con {@html}; los sobres los crea run.svelte.ts */
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gl-r :global(*) { stroke: var(--paper); }
  :global(#pk-dns .pkt .bd) { fill: var(--ink); }
  :global(#pk-dns .pkt path) { stroke: var(--paper); }
  :global(#pk-dns .pkt .mk) { font-family: var(--fd); font-size: 15px; font-weight: 800; fill: var(--paper); }
  :global(#pk-dns .pkt.q .bd) { fill: var(--acc); }
  :global(#pk-dns .pkt.a .bd) { fill: var(--ok); }
  :global(#pk-dns .pkt.ref .bd) { fill: var(--l2); }
  :global(#pk-dns .pkt.ref path) { stroke: var(--ink); }
  :global(#pk-dns .pkt.nx .bd) { fill: var(--warn); }
  :global(#pk-dns .pkt.nx path) { stroke: var(--ink); }
  :global(#pk-dns .pkt.err .bd), :global(#pk-dns .pkt.icmp .bd) { fill: var(--bad); }
  :global(#pk-dns .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-dns .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-dns .pkt.a .lb rect) { fill: var(--ok-ink); }
  :global(#pk-dns .pkt.err .lb rect), :global(#pk-dns .pkt.icmp .lb rect), :global(#pk-dns .pkt.lost .lb rect) { fill: var(--bad-ink); }
  :global(#pk-dns .pkt.nx .lb rect) { fill: var(--warn-ink); }
  :global(#pk-dns .pkt .lb text) { font-family: var(--fm); font-size: 11.5px; fill: var(--paper); }
</style>
