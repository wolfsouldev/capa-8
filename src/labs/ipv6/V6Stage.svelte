<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, pos } from './store.svelte';
  import { edge, half, RES } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { HOSTS, hv, mainIp, on6, can, rasOn, sh, type Seg } from '../../engine/v6';
  import { net6 } from '../../engine/ip6';
  const S = $derived(G.S);
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const ZONES = [
    { t: 'Profesores', x: 8, y: 14, w: 330, h: 146, c: 'fill-zone-d', line: 'stroke-zone-d-line', ink: 'fill-zone-d-ink' },
    { t: 'Aulas', x: 8, y: 184, w: 470, h: 424, c: 'fill-zone-a', line: 'stroke-zone-a-line', ink: 'fill-zone-a-ink' },
    { t: 'Internet', x: 712, y: 8, w: 480, h: 292, c: 'fill-zone-c', line: 'stroke-zone-c-line', ink: 'fill-zone-c-ink' },
    { t: 'Servidores', x: 870, y: 338, w: 322, h: 270, c: 'fill-zone-b', line: 'stroke-zone-b-line', ink: 'fill-zone-b-ink' },
  ];
  const nodes = $derived([...HOSTS.map((h) => h.id), ...(S.rogue ? ['intruso'] : [])]);
  const WIRES = $derived<[string, string][]>([['aula', 'sw1'], ['movil', 'sw1'], ...(S.rogue ? [['intruso', 'sw1'] as [string, string]] : []), ['sw1', 'r1'], ['profe', 'r1'], ['r1', 'moodle'], ['r1', 'dns'], ['r1', 'isp'], ['isp', 'web'], ['isp', 'casa']]);
  /** dónde va el cartel de cada subred */
  const TAGS: Record<Seg, { x: number; y: number }> = { g0: { x: 500, y: 336 }, g1: { x: 470, y: 176 }, g2: { x: 770, y: 352 }, g3: { x: 700, y: 182 } };
  const ip = (id: string) => mainIp(S, id);
  const inner = ['aula', 'movil', 'profe', 'moodle'];
  const has = $derived(['aula', 'movil', 'profe'].filter((h) => hv(S, h).addrs.length > 0).length);
  const pairs = $derived(inner.flatMap((a) => inner.filter((b) => b !== a).map((b) => can(S, a, b))));
  const seen = $derived(pairs.filter(Boolean).length);
  const inet = $derived(inner.filter((a) => can(S, a, 'web', 'web')).length);
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const tone = (n: number, m: number) => (n === m ? 'bg-ok-t border-ok text-ok-ink' : n ? 'bg-warn-t border-warn text-warn-ink' : 'bg-paper-2 border-line-2 text-ink-2');
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <span class={[pill, tone(has, 3)]} data-has={has}>Con dirección global: {has} de 3</span>
  <span class={[pill, tone(seen, 12)]} data-seen={seen}>Parejas que se ven: {seen} de 12</span>
  <span class={[pill, tone(inet, 4)]} data-inet={inet}>Con Internet: {inet} de 4</span>
  <span class={[pill, S.v4 ? 'bg-paper-2 border-line-2 text-ink-2' : 'bg-acc-t border-acc text-acc-d']} data-v4={S.v4 ? 1 : 0}>{S.v4 ? 'También hay IPv4' : 'Solo IPv6'}</span>
  {#if G.last?.t}<span class={[pill, G.last.t.ok ? 'bg-ok-t border-ok text-ok-ink' : 'bg-bad-t border-bad text-bad-ink']} data-lastres={G.last.t.res}>Última prueba: {RES[G.last.t.res]}</span>{/if}
  {#if G.last?.b}<span class={[pill, G.last.b.ok ? 'bg-ok-t border-ok text-ok-ink' : 'bg-bad-t border-bad text-bad-ink']} data-lastvia={G.last.b.via ?? 'no'}>{G.last.b.name}: {G.last.b.ok ? `por IP${G.last.b.via}` : 'no entra'}</span>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-v6 > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="El campus con IPv6: R1 en el centro; a la izquierda profesores y aulas; a la derecha Internet y los servidores">
    <defs>
      <filter id="v6sh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#each ZONES as z (z.t)}
      <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="18" class={[z.c, z.line, 'stroke-[1.5]']} stroke-dasharray="7 6" />
      <text x={z.x + 16} y={z.y + 24} class={['font-display font-bold text-[14px]', z.ink]}>{z.t}</text>
    {/each}
    {#each WIRES as [a, b] (a + b)}
      {@const p = edge(a, pos(b))}
      {@const q = edge(b, pos(a))}
      <path d={`M${p.x} ${p.y}L${q.x} ${q.y}`} class={['fill-none', a === 'intruso' ? 'stroke-bad' : 'stroke-ink-2']} stroke-width="3.5" stroke-linecap="round" />
    {/each}

    {#each S.I as i (i.id)}
      {@const at = TAGS[i.id]}
      {@const g = i.addrs[0]}
      {@const t = on6(i) ? (g ? `${net6(g.ip, g.len)}/${g.len}` : 'solo fe80::') : 'sin IPv6'}
      {@const ra = rasOn(S, i.id).some((r) => r.by === 'r1')}
      {@const w = Math.max(t.length * 6.8 + 20, 96)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${i.name}: ${t}`} onclick={() => ((G.if = i.id), (UI.view = 'panel'), gev.add('tag-' + i.id))} onkeydown={key(() => ((G.if = i.id), (UI.view = 'panel'), gev.add('tag-' + i.id)))} data-tag={i.id}>
        <rect x={at.x - w / 2} y={at.y - 19} width={w} height="38" rx="9" class={['group-hover:stroke-acc group-focus-visible:stroke-acc stroke-[1.5]', g ? 'fill-acc-t stroke-acc' : 'fill-sheet stroke-line-2']} />
        <text x={at.x} y={at.y - 4} text-anchor="middle" class="font-display font-bold text-[11.5px] fill-ink-2">{sh(i.id)}{ra ? ', manda RA' : ''}</text>
        <text x={at.x} y={at.y + 12} text-anchor="middle" class={['font-mono font-bold text-[11.5px]', g ? 'fill-acc-d' : 'fill-mute']}>{t}</text>
      </g>
    {/each}

    {#each ['r1', 'isp', 'sw1'] as id (id)}
      {@const p = pos(id)}
      {@const [hw, hh] = half(id)}
      {@const mk = G.mark[id]}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={id === 'r1' ? 'R1, el router' : id === 'isp' ? 'El proveedor' : 'SW1, el switch de las aulas'} onclick={() => pick(id)} onkeydown={key(() => pick(id))} data-node={id}>
        <rect x={p.x - hw} y={p.y - hh} width={hw * 2} height={hh * 2} rx="11" class={['fill-hw-body', mk === 'ok' ? 'stroke-ok stroke-[4]' : mk ? 'stroke-bad stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : 'stroke-transparent stroke-3 group-hover:stroke-acc group-focus-visible:stroke-acc']} filter="url(#v6sh)" />
        {#if id === 'sw1'}
          <text x={p.x} y={p.y + 5} text-anchor="middle" class="font-display font-bold text-[13px] fill-code-ink">SW1</text>
        {:else}
          <g class="gl gld">{@html glyph('router', p.x - hw + 24, p.y)}</g>
          <text x={p.x - hw + 46} y={p.y - 3} class="font-display font-bold text-[13.5px] fill-code-ink">{id === 'r1' ? 'R1' : 'Proveedor'}</text>
          <text x={p.x - hw + 46} y={p.y + 14} class="text-[11.5px] fill-code-ink">{id === 'r1' ? (S.ur ? 'reenvía IPv6' : 'sin IPv6') : `tramo ${1400}`}</text>
        {/if}
      </g>
    {/each}

    {#each nodes as id (id)}
      {@const p = pos(id)}
      {@const h = HOSTS.find((x) => x.id === id)}
      {@const a = h ? ip(id) : null}
      {@const v = h ? hv(S, id) : null}
      {@const mk = G.mark[id]}
      {@const bad = id === 'intruso' || v?.gw?.by === 'intruso'}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${h?.name ?? 'Intruso'}, ${a ?? 'sin dirección global'}`} onclick={() => pick(id)} onkeydown={key(() => pick(id))} data-node={id}>
        <rect x={p.x - 146} y={p.y - 38} width="292" height="76" rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk ? 'fill-bad-t stroke-bad stroke-[4]' : G.sel === id ? 'fill-sheet stroke-acc stroke-3' : bad ? 'fill-bad-t stroke-bad stroke-2' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc']} filter="url(#v6sh)" />
        <g class="gl">{@html glyph(id === 'intruso' ? 'laptop' : h!.kind === 'phone' ? 'wifi' : h!.kind === 'cloud' ? 'cloud' : (h!.kind as 'pc'), p.x - 122, p.y - 12)}</g>
        <text x={p.x - 98} y={p.y - 15} class="font-display font-bold text-[13.5px] fill-ink">{h?.name ?? 'Un portátil en la toma libre'}</text>
        <text x={p.x - 98} y={p.y + 4} class={['font-mono text-[11.5px] font-bold', a ? 'fill-acc-d' : 'fill-bad-ink']} data-ip={id}>{id === 'intruso' ? 'manda RA falsos' : a ? a.split(':').slice(0, 4).join(':').replace(/:+$/, '') + (a.includes('::') && a.split('::')[0].split(':').length <= 4 ? '::' : ':') : 'sin dirección global'}</text>
        <text x={p.x - 98} y={p.y + 21} class="font-mono text-[11.5px] fill-ink-2">{id === 'intruso' ? 'fe80::bad' : a ? (a.includes('::') && a.split('::')[0].split(':').length <= 4 ? a.split('::')[1] : a.split(':').slice(4).join(':')) : v!.ll}</text>
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.3 + 22}
      {@const y0 = id === 'isp' ? d.y + half(id)[1] + 6 : d.y - half(id)[1] - 32}
      {@const x0 = Math.min(1190 - w2, Math.max(10, d.x - w2 / 2))}
      <g class="pointer-events-none" data-say={id}>
        <rect x={x0} y={y0} width={w2} height="26" rx="13" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : 'fill-ok'} />
        <text x={x0 + w2 / 2} y={y0 + 18} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-v6"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{@html G.cap || 'Cada equipo enseña su dirección en dos líneas: arriba <b>la red</b> (los cuatro primeros grupos) y abajo <b>él</b> (los otros cuatro). Pulsa un equipo para ver su ficha, o un cartel azul para configurar esa interfaz.'}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gld :global(*) { stroke: var(--code-ink); }
  :global(#pk-v6 .pkt .bd) { fill: var(--acc); }
  :global(#pk-v6 .pkt path) { stroke: var(--paper); }
  :global(#pk-v6 .pkt.ok .bd) { fill: var(--ok); }
  :global(#pk-v6 .pkt.bad .bd) { fill: var(--bad); }
  :global(#pk-v6 .pkt.lost .bd, #pk-v6 .pkt.v4 .bd) { fill: var(--mute); }
  :global(#pk-v6 .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-v6 .pkt.ok .lb rect) { fill: var(--ok-ink); }
  :global(#pk-v6 .pkt.bad .lb rect) { fill: var(--bad-ink); }
  :global(#pk-v6 .pkt.lost .lb rect, #pk-v6 .pkt.v4 .lb rect) { fill: var(--mute); }
  :global(#pk-v6 .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
