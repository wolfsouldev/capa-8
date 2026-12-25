<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, pos } from './store.svelte';
  import { cliSt, edge, half, RES, ROUND, tunnel } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { HOSTS, lanIp, PUB, running, type WId } from '../../engine/vpn';
  const S = $derived(G.S);
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const ZONES = [
    { t: 'Una cafetería', x: 8, y: 14, w: 462, h: 146, c: 'fill-zone-c', line: 'stroke-zone-c-line', ink: 'fill-zone-c-ink' },
    { t: 'La red del móvil (4G)', x: 8, y: 176, w: 462, h: 142, c: 'fill-zone-d', line: 'stroke-zone-d-line', ink: 'fill-zone-d-ink' },
    { t: 'Campus de Matanzas', x: 726, y: 8, w: 466, h: 334, c: 'fill-zone-a', line: 'stroke-zone-a-line', ink: 'fill-zone-a-ink' },
    { t: 'Sede de Cárdenas', x: 190, y: 366, w: 486, h: 142, c: 'fill-zone-b', line: 'stroke-zone-b-line', ink: 'fill-zone-b-ink' },
  ];
  const WIRES: [string, string][] = [['casa', 'cafe'], ['cafe', 'isp'], ['movil', 'op'], ['op', 'isp'], ['isp', 'web'], ['isp', 'r1'], ['r1', 'vpn'], ['r1', 'moodle'], ['r1', 'aula'], ['isp', 'r2'], ['r2', 'sede']];
  const casa = $derived(cliSt(S, 'casa'));
  const movil = $derived(cliSt(S, 'movil'));
  const T = $derived(tunnel(S));
  const line = (a: string, b: string) => {
    const p = edge(a, pos(b));
    const q = edge(b, pos(a));
    return `M${p.x} ${p.y}L${q.x} ${q.y}`;
  };
  /** los tubos: por dónde va cada túnel que está vivo */
  const wgPipe = $derived([...(casa === 'ok' ? ['casa cafe', 'cafe isp'] : []), ...(movil === 'ok' ? ['movil op', 'op isp'] : []), ...(casa === 'ok' || movil === 'ok' ? ['isp r1', 'r1 vpn'] : [])]);
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const TONE = { ok: 'bg-ok-t border-ok text-ok-ink', bad: 'bg-bad-t border-bad text-bad-ink', off: 'bg-paper-2 border-line-2 text-ink-2', warn: 'bg-warn-t border-warn text-warn-ink' };
  const CS = { ok: 'conectado', bad: 'sin respuesta', off: 'sin VPN' };
  const tt = $derived(T.code === 'ok' ? (T.enc ? 'ok' : 'warn') : T.code === 'off' ? 'off' : 'bad');
  const sub = (id: string) => (id === 'casa' || id === 'movil' || id === 'vpn' ? (running(S, id as WId)?.addr?.ip ?? null) : null);
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <span class={[pill, TONE[casa]]} data-st-casa={casa}>Portátil: {CS[casa]}</span>
  <span class={[pill, TONE[movil]]} data-st-movil={movil}>Móvil: {CS[movil]}</span>
  <span class={[pill, TONE[tt]]} data-st-sede={T.code}>Sede: {T.code === 'ok' ? (T.enc ? 'unida por IPsec' : 'unida, sin cifrar') : T.code === 'off' ? 'sin túnel' : 'el túnel falla'}</span>
  {#if G.last}<span class={[pill, G.last.ok ? TONE.ok : TONE.bad]} data-lastres={G.last.res}>Última prueba: {RES[G.last.res]}</span>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-vpn > *|.coach'}>
  <svg viewBox="0 0 1200 520" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/520]" role="group" aria-label="A la izquierda, un portátil en una cafetería y un móvil; en medio, Internet; a la derecha, el campus con su servidor VPN; abajo, la sede de Cárdenas">
    <defs>
      <filter id="vpsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#each ZONES as z (z.t)}
      <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="18" class={[z.c, z.line, 'stroke-[1.5]']} stroke-dasharray="7 6" />
      <text x={z.x + 16} y={z.y + 24} class={['font-display font-bold text-[14px]', z.ink]}>{z.t}</text>
    {/each}
    {#if T.up}
      {#each ['r1 isp', 'isp r2'] as k (k)}
        {@const [a, b] = k.split(' ')}
        <path d={line(a, b)} class={['fill-none', T.enc ? 'stroke-ok' : 'stroke-warn']} stroke-width="26" stroke-dasharray={T.enc ? undefined : '10 8'} opacity="0.32" data-pipe-sede={T.enc ? 'esp' : 'gre'} />
      {/each}
    {/if}
    {#each wgPipe as k (k)}
      {@const [a, b] = k.split(' ')}
      <path d={line(a, b)} class="fill-none stroke-acc" stroke-width="14" opacity="0.38" data-pipe-wg={k} />
    {/each}
    {#each WIRES as [a, b] (a + b)}
      <path d={line(a, b)} class="fill-none stroke-ink-2" stroke-width="3.2" stroke-linecap="round" />
    {/each}
    {#if T.up}
      {@const lb = T.enc ? 'IPsec, cifrado' : 'GRE, sin cifrar'}
      <rect x={600 - lb.length * 3.6 - 10} y="312" width={lb.length * 7.2 + 20} height="26" rx="13" class={T.enc ? 'fill-ok' : 'fill-warn'} />
      <text x="600" y="329.5" text-anchor="middle" class={['font-mono font-bold text-[12px]', T.enc ? 'fill-on-color' : 'fill-ink']}>{lb}</text>
    {/if}

    {#each ROUND as id (id)}
      {@const p = pos(id)}
      {@const [hw, hh] = half(id)}
      {@const mk = G.mark[id]}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={{ cafe: 'El router de la cafetería', op: 'La operadora del móvil', isp: 'Internet', r1: 'R1, el router del campus', r2: 'R2, el router de la sede' }[id]} onclick={() => pick(id)} onkeydown={key(() => pick(id))} data-node={id}>
        <rect x={p.x - hw} y={p.y - hh} width={hw * 2} height={hh * 2} rx="11" class={['fill-hw-body', mk === 'ok' ? 'stroke-ok stroke-[4]' : mk ? 'stroke-bad stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : 'stroke-transparent stroke-3 group-hover:stroke-acc group-focus-visible:stroke-acc']} filter="url(#vpsh)" />
        <text x={p.x} y={p.y - 3} text-anchor="middle" class="font-display font-bold text-[13.5px] fill-code-ink">{{ cafe: 'Router Wi-Fi', op: 'Operadora', isp: 'Internet', r1: 'R1', r2: 'R2' }[id]}</text>
        <text x={p.x} y={p.y + 14} text-anchor="middle" class="font-mono text-[10.5px] fill-code-ink">{id === 'isp' ? 'mucha gente' : PUB[id as 'r1']}</text>
      </g>
    {/each}

    {#each HOSTS as h (h.id)}
      {@const p = pos(h.id)}
      {@const [hw, hh] = half(h.id)}
      {@const mk = G.mark[h.id]}
      {@const t = sub(h.id)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${h.name}, ${lanIp(S, h.id)}${t ? `, en el túnel ${t}` : ''}`} onclick={() => pick(h.id)} onkeydown={key(() => pick(h.id))} data-node={h.id}>
        <rect x={p.x - hw} y={p.y - hh} width={hw * 2} height={hh * 2} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk ? 'fill-bad-t stroke-bad stroke-[4]' : G.sel === h.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc']} filter="url(#vpsh)" />
        <g class="gl">{@html glyph(h.kind === 'phone' ? 'wifi' : (h.kind as 'pc'), p.x - hw + 24, p.y)}</g>
        <text x={p.x - hw + 48} y={p.y - (t ? 13 : 4)} class="font-display font-bold text-[13.5px] fill-ink">{h.name}</text>
        <text x={p.x - hw + 48} y={p.y + (t ? 5 : 14)} class="font-mono text-[11.5px] fill-ink-2">{lanIp(S, h.id)}</text>
        {#if t}<text x={p.x - hw + 48} y={p.y + 22} class="font-mono font-bold text-[11.5px] fill-acc-d" data-tip={h.id}>{'wg0 ' + t}</text>{/if}
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.3 + 22}
      {@const y0 = d.y + half(id)[1] + 6}
      {@const x0 = Math.min(1190 - w2, Math.max(10, d.x - w2 / 2))}
      <g class="pointer-events-none" data-say={id}>
        <rect x={x0} y={y0} width={w2} height="26" rx="13" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : 'fill-ok'} />
        <text x={x0 + w2 / 2} y={y0 + 18} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-vpn"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{@html G.cap || 'Un cable grueso de color es un <b>túnel</b> levantado: azul, WireGuard; verde, IPsec. Los sobres con candado van cifrados. Pulsa cualquier equipo para ver su ficha.'}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-vpn .pkt .bd) { fill: var(--acc); }
  :global(#pk-vpn .pkt path) { stroke: var(--paper); }
  :global(#pk-vpn .pkt rect.lk) { fill: var(--paper); }
  :global(#pk-vpn .pkt.enc .bd, #pk-vpn .pkt.hs .bd) { fill: var(--ok); }
  :global(#pk-vpn .pkt.gre .bd) { fill: var(--bad); }
  :global(#pk-vpn .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-vpn .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-vpn .pkt.enc .lb rect, #pk-vpn .pkt.hs .lb rect) { fill: var(--ok-ink); }
  :global(#pk-vpn .pkt.gre .lb rect) { fill: var(--bad-ink); }
  :global(#pk-vpn .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-vpn .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
