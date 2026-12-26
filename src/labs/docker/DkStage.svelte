<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { FIX, G, gev, HY, legX, pos, railY } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { BIB, brName, HIP, IMGS, PCIP, pubNet, pubText } from '../../engine/dk';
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
  const COL = ['acc', 'ok', 'warn', 'l7', 'mute'];
  const col = (id: string) => (id === 'bridge' ? 'acc' : COL[1 + ((S.nets.findIndex((n) => n.id === id) - 1) % 4)] ?? 'mute');
  const STR: Record<string, string> = { acc: 'stroke-acc', ok: 'stroke-ok', l7: 'stroke-l7', warn: 'stroke-warn', mute: 'stroke-mute' };
  const FILL: Record<string, string> = { acc: 'fill-acc', ok: 'fill-ok', l7: 'fill-l7', warn: 'fill-warn', mute: 'fill-mute' };
  const TXT: Record<string, string> = { acc: 'fill-on-color', ok: 'fill-on-color', l7: 'fill-on-color', warn: 'fill-ink', mute: 'fill-on-color' };
  const BG: Record<string, string> = { acc: 'fill-acc-t', ok: 'fill-ok-t', l7: 'fill-sheet', warn: 'fill-warn-t', mute: 'fill-paper-3' };
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const TONE = { ok: 'bg-ok-t border-ok text-ok-ink', bad: 'bg-bad-t border-bad text-bad-ink', off: 'bg-sheet border-line-2 text-ink-2' };
  const ring = (id: string, base: string) => { const m = G.mark[id]; return m === 'ok' ? 'stroke-ok stroke-[4]' : m ? 'stroke-bad stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : `${base} group-hover:stroke-acc group-focus-visible:stroke-acc`; };
  const TOP: [string, string, string, number, number][] = [['pc', 'Tu PC', PCIP, 72, 25], ['bib', 'Biblioteca', BIB, 72, 25], ['r1', 'R1', 'el router', 56, 25], ['inet', 'Internet', '', 56, 25]];
  const pubs = $derived(S.cts.filter((c) => c.on && c.mode === 'net' && pubNet(S, c)).flatMap((c) => c.pub.map((p) => `${pubText({ ...p, c: 0 }).replace(/:0$/, '')} → ${c.id}:${p.c}`)));
  /** si no cabe, primero se quita el puerto de dentro */
  const fit = (t: string) => { const u = t.length > 25 ? t.replace(/:\d+$/, '') : t; return u.length > 25 ? u.slice(0, 24) + '…' : u; };
  const outs = $derived(S.nets.filter((n) => n.drv === 'bridge' && !n.internal));
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-2 items-center" data-legend>
  <span class={[pill, S.ufw.on ? TONE.ok : TONE.off]} data-ufw={S.ufw.on ? 1 : 0}>ufw {S.ufw.on ? 'encendido' : 'apagado'}</span>
  <span class={[pill, TONE.off]}>{S.cts.filter((c) => c.on).length} contenedores en marcha</span>
  {#if G.last}<span class={[pill, G.last.ok ? TONE.ok : TONE.bad]} data-lastres>{G.last.t}</span>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-dk > *|.coach'}>
  <svg viewBox="0 0 1200 616" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/616]" role="group" aria-label="Un servidor con Docker visto por dentro: su tarjeta de red, el cortafuegos, el NAT, las redes de Docker y los contenedores. Fuera, el router, tu PC, la biblioteca e Internet">
    <defs>
      <filter id="dksh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#3c2d14" flood-opacity=".18" /></filter>
    </defs>
    <path d="M110 38L470 70L110 104M470 70H880" class="fill-none stroke-ink-2" stroke-width="3" />
    <rect x="20" y="146" width="1160" height="462" rx="16" class="fill-sheet-2 stroke-line-2 stroke-[1.6]" />
    <path d="M470 70V190" class="fill-none stroke-ink-2" stroke-width="4" />
    <path d="M130 190H1062" class="fill-none stroke-ink-2" stroke-width="3" />

    <!-- lo que cuelga por dentro -->
    <g class="pointer-events-none">
      {#each outs as n (n.id)}<path d={`M1062 210V${railY(n.id) - 15}`} class="fill-none stroke-ink-2 stroke-[3]" />{/each}
      {#each S.nets.filter((n) => n.drv === 'macvlan') as n (n.id)}<path d={`M470 210V${railY(n.id) - 15}`} class="fill-none stroke-ok stroke-[4]" />{/each}
      {#each S.cts as c (c.id)}
        {@const q = pos('c:' + c.id)}
        {#if c.mode === 'host'}
          <path d={`M${q.x} 520V${HY}H130V218`} class="fill-none stroke-l7 stroke-[3]" stroke-dasharray={c.on ? undefined : '5 5'} />
        {:else if c.mode === 'none'}
          <path d={`M${q.x} 520V504`} class="fill-none stroke-line-2 stroke-[3]" />
        {/if}
      {/each}
    </g>
    {#each S.nets as n (n.id)}
      {@const y = railY(n.id)}
      {@const k = col(n.id)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`Red ${n.id}, ${n.sub}`} onclick={() => pick('n:' + n.id)} onkeydown={(e) => key(e, 'n:' + n.id)} data-node={`n:${n.id}`}>
        <rect x="34" y={y - 15} width="1132" height="30" rx="8" class={[BG[k], G.sel === 'n:' + n.id ? 'stroke-acc stroke-3' : `${STR[k]} stroke-[1.8] group-hover:stroke-acc group-focus-visible:stroke-acc`]} />
        <text x="600" y={y + 5} text-anchor="middle" class="font-mono text-[12.5px] fill-ink"><tspan class="font-bold text-[14px]">{n.id}</tspan><tspan dx="10" class="fill-ink-2">{n.sub}</tspan><tspan dx="10" class="font-body fill-ink-2">{n.drv === 'macvlan' ? 'macvlan: la red de verdad' : n.internal ? 'internal: sin salida' : n.id === 'bridge' ? 'docker0, la de siempre: sin nombres' : brName(n)}</tspan></text>
      </g>
    {/each}
    <g class="pointer-events-none">
      {#each S.cts as c (c.id)}
        {#each c.nets as a, i (a.net)}
          {@const x = legX(c, i)}
          {@const k = col(a.net)}
          <path d={`M${x} 520V${railY(a.net) + 15}`} class={['fill-none stroke-[3]', c.on ? STR[k] : 'stroke-line-2']} stroke-dasharray={c.on ? undefined : '5 5'} />
          <circle cx={x} cy={railY(a.net) + 15} r="4.5" class={c.on ? FILL[k] : 'fill-line-2'} />
          {#if a.ip}
            {@const w = a.ip.length * 7 + 14}
            {@const py = 503 - (c.nets.length > 1 ? i * 22 : 0)}
            <rect x={x - w / 2} y={py - 14} width={w} height="19" rx="9.5" class={FILL[k]} /><text {x} y={py} text-anchor="middle" class={['font-mono font-bold text-[11.5px]', TXT[k]]}>{a.ip}</text>
          {/if}
        {/each}
        {#if c.mode === 'none'}<text x={pos('c:' + c.id).x} y="497" text-anchor="middle" class="font-display font-bold text-[12px] fill-mute">sin red</text>{/if}
        {#if c.mode === 'host'}<rect x={pos('c:' + c.id).x - 40} y="489" width="80" height="19" rx="9.500" class="fill-l7" /><text x={pos('c:' + c.id).x} y="503" text-anchor="middle" class="font-mono font-bold text-[11.5px] fill-on-color">modo host</text>{/if}
      {/each}
    </g>

    {#each TOP as [id, t, s, hw, hh] (id)}
      {@const p = pos(id)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={t} onclick={() => pick(id)} onkeydown={(e) => key(e, id)} data-node={id}>
        <rect x={p.x - hw} y={p.y - hh} width={hw * 2} height={hh * 2} rx="10" class={['fill-sheet', ring(id, 'stroke-line-2 stroke-[1.5]')]} filter="url(#dksh)" />
        <text x={p.x} y={s ? p.y - 3 : p.y + 5} text-anchor="middle" class="font-display font-bold text-[14px] fill-ink">{t}</text>
        {#if s}<text x={p.x} y={p.y + 14} text-anchor="middle" class="font-mono text-[11.5px] fill-ink-2">{s}</text>{/if}
      </g>
    {/each}

    <!-- el servidor -->
    <g class="group cursor-pointer" role="button" tabindex="0" aria-label="El propio servidor" onclick={() => pick('srv')} onkeydown={(e) => key(e, 'srv')} data-node="srv">
      <rect x="40" y="162" width="180" height="56" rx="10" class={['fill-ink', ring('host', G.sel === 'srv' ? 'stroke-acc stroke-3' : 'stroke-transparent stroke-3')]} />
      <text x="130" y="186" text-anchor="middle" class="font-display font-bold text-[16px] fill-paper">el servidor</text>
      <text x="130" y="206" text-anchor="middle" class="font-mono text-[12px] fill-paper">{HIP}</text>
    </g>
    {#each [['ufw', 'ufw', S.ufw.on ? `abiertos: ${S.ufw.allow.join(', ') || 'ninguno'}` : 'apagado', 66, S.ufw.on], ['du', 'DOCKER-USER', S.du.length ? `${S.du.length} ${S.du.length === 1 ? 'regla' : 'reglas'}` : 'vacía', 66, S.du.length > 0]] as const as [id, t, s, hw, on] (id)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${t}: ${s}`} onclick={() => pick(id)} onkeydown={(e) => key(e, id)} data-node={id}>
        <rect x={FIX[id].x - hw} y="170" width={hw * 2} height="40" rx="8" class={[on ? 'fill-ok-t' : 'fill-paper-3', ring(id, on ? 'stroke-ok stroke-[1.8]' : 'stroke-line-2 stroke-[1.5]')]} />
        <text x={FIX[id].x} y="187" text-anchor="middle" class="font-mono font-bold text-[12.5px] fill-ink">{t}</text>
        <text x={FIX[id].x} y="203" text-anchor="middle" class="font-body text-[11.5px] fill-ink-2">{s.length > 22 ? s.slice(0, 21) + '…' : s}</text>
      </g>
    {/each}
    <g class="group cursor-pointer" role="button" tabindex="0" aria-label="ens18, la tarjeta de red del servidor" onclick={() => pick('ens')} onkeydown={(e) => key(e, 'ens')} data-node="ens">
      <rect x="418" y="170" width="104" height="40" rx="8" class={['fill-sheet', ring('ens', 'stroke-ink-2 stroke-[1.8]')]} />
      <text x="470" y="187" text-anchor="middle" class="font-mono font-bold text-[12.5px] fill-ink">ens18</text><text x="470" y="203" text-anchor="middle" class="font-body text-[11.5px] fill-ink-2">la tarjeta</text>
    </g>
    <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`NAT de Docker: ${pubs.join(', ') || 'nada publicado'}`} onclick={() => pick('nat')} onkeydown={(e) => key(e, 'nat')} data-node="nat">
      <rect x="552" y="160" width="380" height="58" rx="10" class={['fill-key-t', ring('nat', 'stroke-ink-2 stroke-[1.5]')]} />
      <text x="568" y="180" class="font-display font-bold text-[13.5px] fill-ink">NAT de Docker</text>
      {#each pubs.slice(0, 4) as t, i (i)}<text x={i % 2 ? 748 : 568} y={197 + Math.floor(i / 2) * 15} class="font-mono text-[11.5px] fill-ink">{fit(t)}</text>{:else}<text x="568" y="203" class="font-body text-[12.5px] fill-ink-2">nada publicado: se sale, pero no se entra</text>{/each}
      {#if pubs.length > 4}<text x="918" y="180" text-anchor="end" class="font-body text-[11.5px] fill-ink-2">y {pubs.length - 4} más</text>{/if}
    </g>

    {#each S.cts as c (c.id)}
      {@const p = pos('c:' + c.id)}
      {@const I = IMGS[c.img]}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`Contenedor ${c.id}, ${I.what}, ${c.on ? 'en marcha' : 'parado'}`} onclick={() => pick('c:' + c.id)} onkeydown={(e) => key(e, 'c:' + c.id)} data-node={`c:${c.id}`} data-on={c.on ? 1 : 0}>
        <rect x={p.x - 74} y={p.y - 32} width="148" height="72" rx="11" class={[c.on ? 'fill-sheet' : 'fill-paper-3', ring('c:' + c.id, 'stroke-line-2 stroke-[1.5]')]} filter="url(#dksh)" />
        <g class="gl">{@html glyph('server', p.x - 54, p.y - 9)}</g>
        <text x={p.x - 34} y={p.y - 10} class="font-display font-bold text-[14px] fill-ink">{c.id.length > 13 ? c.id.slice(0, 12) + '…' : c.id}</text>
        <text x={p.x - 34} y={p.y + 6} class="font-mono text-[11px] fill-ink-2">{I.img}</text>
        <text x={p.x} y={p.y + 28} text-anchor="middle" class={['font-body text-[12px]', c.on && !c.lo ? 'fill-ink' : 'fill-warn-ink']}>{!c.on ? 'parado' : !I.port ? 'no escucha' : c.lo ? `solo 127.0.0.1:${I.port}` : `escucha en el ${I.port}`}</text>
      </g>
    {/each}
    {#if !S.cts.length}<text x="600" y="548" text-anchor="middle" class="font-body text-[15px] fill-mute">Todavía no hay contenedores</text>{/if}
    <g id="pk-dk" class="pointer-events-none"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{@html G.cap || 'Las barras son las <b>redes</b> de Docker. Pulsa un contenedor, una red o el cortafuegos para ver su ficha y cambiarlo.'}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-dk .pkt .bd) { fill: var(--acc); }
  :global(#pk-dk .pkt path) { stroke: var(--paper); }
  :global(#pk-dk .pkt.enc .bd) { fill: var(--l7); }
  :global(#pk-dk .pkt.ans .bd) { fill: var(--ok); }
  :global(#pk-dk .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-dk .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-dk .pkt.ans .lb rect) { fill: var(--ok-ink); }
  :global(#pk-dk .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-dk .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
