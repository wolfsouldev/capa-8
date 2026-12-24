<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, pos } from './store.svelte';
  import { BOX, edge } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { HOSTS, IFS, IF_IDS, aclOf, type IfId } from '../../engine/acl';
  import { PORT, SW } from './scene';

  const S = $derived(G.S);
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const P = (pts: { x: number; y: number }[]) => 'M' + pts.map((p) => `${p.x} ${p.y}`).join('L');
  const ZONE: Record<IfId, { x: number; y: number; w: number; h: number; c: string; line: string; ink: string; net: string }> = {
    g0: { x: 10, y: 10, w: 400, h: 232, c: 'fill-zone-a', line: 'stroke-zone-a-line', ink: 'fill-zone-a-ink', net: '10.34.10.0/24' },
    g1: { x: 10, y: 256, w: 400, h: 214, c: 'fill-zone-d', line: 'stroke-zone-d-line', ink: 'fill-zone-d-ink', net: '10.34.20.0/24' },
    g3: { x: 10, y: 484, w: 400, h: 126, c: 'fill-zone-e', line: 'stroke-zone-e-line', ink: 'fill-zone-e-ink', net: '10.34.99.0/24' },
    g2: { x: 790, y: 10, w: 400, h: 278, c: 'fill-zone-b', line: 'stroke-zone-b-line', ink: 'fill-zone-b-ink', net: '10.34.30.0/24' },
    g4: { x: 790, y: 302, w: 400, h: 308, c: 'fill-zone-c', line: 'stroke-zone-c-line', ink: 'fill-zone-c-ink', net: 'detrás del firewall' },
  };
  const ZNAME: Record<IfId, string> = { g0: 'Aulas', g1: 'Profesores', g3: 'Gestión', g2: 'Servidores', g4: 'Internet' };
  const cables = $derived([
    ...HOSTS.map((h) => {
      const sw = SW[h.zone];
      return { k: h.id, pts: [edge(h.id, pos(sw)), edge(sw, pos(h.id))] };
    }),
    ...IF_IDS.map((z) => ({ k: 'r1-' + z, pts: [PORT[z], edge(SW[z], PORT[z])] })),
  ]);
  const svcTxt = (id: string) => HOSTS.find((h) => h.id === id)!.svc.map((s) => (s.p === 'udp' ? `${s.port}/udp` : s.port)).join(' ');
  const nAcl = $derived(S.cfg.acls.length);
  const nBound = $derived(IF_IDS.reduce((a, z) => a + (S.cfg.bind[z].in ? 1 : 0) + (S.cfg.bind[z].out ? 1 : 0), 0));
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  /** cómo se pinta la ACL puesta en un sentido */
  const tag = (name: string | null) => (!name ? { t: '-', c: 'fill-mute' } : aclOf(S.cfg, name) ? { t: name, c: 'fill-zone-a' } : { t: `${name} (no existe)`, c: 'fill-warn' });
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <span class={[pill, 'bg-paper-2 border-line-2 text-ink-2']} data-nacl={nAcl}>ACL escritas: {nAcl}</span>
  <span class={[pill, nBound ? 'bg-acc-t border-acc text-acc-d' : 'bg-paper-2 border-line-2 text-ink-2']} data-nbound={nBound}>Aplicadas: {nBound}</span>
  <span class={[pill, S.cfg.vty.acl ? 'bg-ok-t border-ok text-ok-ink' : 'bg-warn-t border-warn text-warn-ink']} data-vty={S.cfg.vty.acl ?? ''}>Consola: {S.cfg.vty.acl ? `access-class ${S.cfg.vty.acl}` : 'abierta a todos'}{S.cfg.vty.tin.includes('telnet') ? ', con telnet' : ''}</span>
  {#if G.last}
    <span class={[pill, G.last.v.res === 'ok' ? 'bg-ok-t border-ok text-ok-ink' : 'bg-bad-t border-bad text-bad-ink']} data-lastres={G.last.v.res}>Última prueba: {G.last.v.res === 'ok' ? 'contesta' : G.last.v.res === 'prohibited' ? 'filtrada' : G.last.v.res === 'timeout' ? 'sin respuesta' : 'rechazada'}</span>
  {/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-acl > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="R1, el router del núcleo del campus, con cinco interfaces: aulas, profesores, gestión, servidores y la salida al firewall">
    <defs>
      <filter id="ash" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#each IF_IDS as z (z)}
      {@const r = ZONE[z]}
      <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="18" class={[r.c, r.line, 'stroke-[1.5]']} stroke-dasharray="7 6" />
      <text x={r.x + 18} y={r.y + 26} class={['font-display font-bold text-[14.5px]', r.ink]}>{ZNAME[z]}</text>
      <text x={r.x + r.w - 16} y={r.y + 26} text-anchor="end" class={['font-mono text-[11px]', r.ink]}>{r.net}</text>
    {/each}

    {#each cables as c (c.k)}
      <path d={P(c.pts)} class="fill-none stroke-ink" stroke-width="4" stroke-linecap="round" />
    {/each}

    {#each ['sw-g0', 'sw-g1', 'sw-g2', 'sw-g3'] as id (id)}
      {@const p = pos(id)}
      <g class="pointer-events-none">
        <rect x={p.x - 24} y={p.y - 14} width="48" height="28" rx="6" class="fill-hw-body" />
        {#each [0, 1, 2, 3] as k (k)}<rect x={p.x - 17 + k * 9} y={p.y - 3} width="6" height="6" rx="1" class="fill-zone-a" />{/each}
      </g>
    {/each}
    {#each ['fwup'] as id (id)}
      {@const p = pos(id)}
      <g class="pointer-events-none">
        <rect x={p.x - 50} y={p.y - 18} width="100" height="36" rx="10" class="fill-hw-body" filter="url(#ash)" />
        <text x={p.x} y={p.y + 5} text-anchor="middle" class="font-mono font-bold text-[12.5px] fill-code-ink">OPNsense</text>
      </g>
    {/each}

    <!-- el router -->
    {#each ['r1'] as id (id)}
      {@const p = pos(id)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label="R1, el router del núcleo, con cinco interfaces" onclick={() => pick('r1')} onkeydown={key(() => pick('r1'))} data-node="r1">
        <rect x={p.x - 120} y={p.y - 200} width="240" height="400" rx="16" class={['fill-hw-body', G.sel === 'r1' ? 'stroke-acc stroke-3' : 'stroke-transparent group-hover:stroke-acc stroke-3']} filter="url(#ash)" />
        <g class="gl gld">{@html glyph('router', p.x - 88, p.y - 168)}</g>
        <text x={p.x - 62} y={p.y - 170} class="font-display font-bold text-[17px] fill-code-ink">R1</text>
        <text x={p.x - 62} y={p.y - 153} class="font-mono text-[11px] fill-code-ink">router del núcleo</text>
        {#each IFS as f (f.id)}
          {@const q = PORT[f.id]}
          {@const left = q.x < p.x}
          {@const ti = tag(S.cfg.bind[f.id].in)}
          {@const to = tag(S.cfg.bind[f.id].out)}
          {@const x = left ? q.x + 14 : q.x - 14}
          {@const a = left ? 'start' : 'end'}
          <circle cx={q.x} cy={q.y} r="7" class="fill-zone-a stroke-hw-body stroke-2" />
          <text {x} y={q.y - 8} text-anchor={a} class="font-mono font-bold text-[12px] fill-code-ink">{f.name}</text>
          <text {x} y={q.y + 7} text-anchor={a} class="font-mono text-[10.5px] fill-mute">{f.ip}</text>
          <text {x} y={q.y + 23} text-anchor={a} class={['font-mono text-[11px]', ti.c]} data-port-in={f.id}>in: {ti.t}</text>
          <text {x} y={q.y + 38} text-anchor={a} class={['font-mono text-[11px]', to.c]} data-port-out={f.id}>out: {to.t}</text>
        {/each}
      </g>
    {/each}

    {#each HOSTS as h (h.id)}
      {@const p = pos(h.id)}
      {@const mk = G.mark[h.id]}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${h.name}, ${h.ip}`} onclick={() => pick(h.id)} onkeydown={key(() => pick(h.id))} data-node={h.id}>
        <rect x={p.x - 110} y={p.y - 30} width="220" height="60" rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk === 'bad' ? 'fill-bad-t stroke-bad stroke-[4]' : G.sel === h.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2']} filter="url(#ash)" />
        <g class="gl">{@html glyph(h.kind, p.x - 88, p.y)}</g>
        <text x={p.x - 64} y={p.y - 8} class="font-display font-bold text-[13.5px] fill-ink">{h.name}</text>
        <text x={p.x - 64} y={p.y + 8} class="font-mono text-[11px] fill-ink-2">{h.ip}</text>
        {#if h.svc.length}<text x={p.x - 64} y={p.y + 22} class="font-mono text-[10px] fill-mute">escucha: {svcTxt(h.id)}</text>{/if}
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.2 + 22}
      {@const top = id === 'r1' ? d.y - 236 : d.y - 46}
      {@const x0 = Math.min(1184 - w2, Math.max(16, d.x - w2 / 2))}
      <g class="pointer-events-none" data-say={id}>
        <rect x={x0} y={top} width={w2} height="26" rx="13" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : s.k === 'ok' ? 'fill-ok' : 'fill-acc'} />
        <text x={x0 + w2 / 2} y={top + 18} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-acl"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Cada red del campus entra en R1 por una interfaz. En cada una se puede poner una ACL para lo que <b>entra</b> (in) y otra para lo que <b>sale</b> (out). Prueba una conexión desde <b>Pruébalo tú</b>.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gld :global(*) { stroke: var(--code-ink); }
  :global(#pk-acl .pkt .bd) { fill: var(--acc); }
  :global(#pk-acl .pkt path) { stroke: var(--paper); }
  :global(#pk-acl .pkt.ok .bd) { fill: var(--ok); }
  :global(#pk-acl .pkt.bad .bd) { fill: var(--bad); }
  :global(#pk-acl .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-acl .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-acl .pkt.ok .lb rect) { fill: var(--ok-ink); }
  :global(#pk-acl .pkt.bad .lb rect) { fill: var(--bad-ink); }
  :global(#pk-acl .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-acl .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
