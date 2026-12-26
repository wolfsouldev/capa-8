<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, ev, LOW, pos } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { IP, lossOf, ms, NN, type LId, type NId, type RId } from '../../engine/dg';
  const S = $derived(G.S);
  const c = $derived(S.c);
  function pick(id: string) {
    G.sel = id;
    ev('sel-' + id);
    UI.side = 'ficha';
  }
  function key(e: KeyboardEvent, id: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(id);
    }
  }
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const TONE = { ok: 'bg-ok-t border-ok text-ok-ink', bad: 'bg-bad-t border-bad text-bad-ink', off: 'bg-sheet border-line-2 text-ink-2', warn: 'bg-warn-t border-warn text-warn-ink' };
  const ring = (id: string, base: string) => { const m = G.mark[id]; return m === 'ok' ? 'stroke-ok stroke-[4]' : m ? 'stroke-bad stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : `${base} group-hover:stroke-acc group-focus-visible:stroke-acc`; };
  const NODES: [NId, string, string][] = [['ana', 'pc', IP.ana], ['luis', 'pc', IP.luis], ['r1', 'router', 'router del aula'], ['r2', 'router', 'router del núcleo'], ['r3', 'router', 'router de servidores'], ['srv', 'server', IP.srv], ['dns', 'server', IP.dns]];
  const L: { id: LId; x: number; y: number }[] = [{ id: 'l2', x: 469.5, y: 228 }, { id: 'l3', x: 740.5, y: 228 }, { id: 'l5', x: 605, y: LOW }];
  const way: Record<string, string> = { r1: 'R1', r2: 'R2', r3: 'R3' };
  /** por dónde manda cada router */
  const says = (r: RId) => (S.blind ? '' : c[r] ? `${r === 'r3' ? 'al aula' : 'a servidores'} por ${way[c[r]]}` : `sin ruta ${r === 'r3' ? 'al aula' : 'a servidores'}`);
  const notes = (r: RId): [string, boolean][] => (S.blind ? [] : ([!c.ptb[r] && ['no avisa si algo no cabe', true], !c.ttl[r] && ['no contesta a traceroute', false], r === 'r2' && c.lim && ['contesta a pocos ICMP', false], r === 'r2' && c.state && ['cortafuegos con estado', false], r === 'r3' && c.fw && ['tira el puerto 443', true], r === 'r3' && !c.echo && ['tira el ping', false]] as ([string, boolean] | false)[]).filter((x): x is [string, boolean] => !!x));
  const bad = (l: LId) => !S.blind && (!c[l].up || lossOf(c[l]) > 0);
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-2 items-center" data-legend>
  {#if S.blind}<span class={[pill, TONE.warn]} data-blind>Un caso: el mapa no enseña lo que falla</span>{/if}
  {#if G.last}<span class={[pill, G.last.ok ? TONE.ok : TONE.bad]} data-lastres>{G.last.t}</span>{:else if !S.blind}<span class={[pill, TONE.off]}>De Ana al servidor hay tres routers</span>{/if}
  {#if G.pk.length}<button class="btn sm ghost whitespace-nowrap" onclick={() => (UI.view = 'cap')} data-tocap>Ver la captura</button>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-dg > *|.coach'}>
  <svg viewBox="0 0 1200 500" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/500]" role="group" aria-label="Ana y Luis en un aula, tres routers en fila y dos servidores en otro edificio. Un enlace de reserva une el primer router con el tercero">
    <defs><filter id="dgsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#3c2d14" flood-opacity=".18" /></filter></defs>
    <rect x="12" y="24" width="440" height="368" rx="18" class="fill-sheet-2 stroke-line" stroke-width="1.5" />
    <text x="32" y="54" class="font-display font-bold text-[16px] fill-ink">Edificio de aulas</text>
    <rect x="758" y="24" width="430" height="368" rx="18" class="fill-sheet-2 stroke-line" stroke-width="1.5" />
    <text x="1168" y="54" text-anchor="end" class="font-display font-bold text-[16px] fill-ink">Edificio de servidores</text>
    <g class="pointer-events-none fill-none" stroke-width="4">
      <path d="M112 128L334 228" class={bad('la') ? 'stroke-bad' : 'stroke-ink-2'} stroke-dasharray={!S.blind && !c.la.up ? '7 7' : undefined} />
      <path d="M112 330L334 228M876 228L1086 128M876 228L1086 330" class="stroke-ink-2" />
      <path d="M334 228H605" class={bad('l2') ? 'stroke-bad' : 'stroke-ink-2'} stroke-dasharray={!S.blind && !c.l2.up ? '7 7' : undefined} />
      <path d="M605 228H876" class={bad('l3') ? 'stroke-bad' : 'stroke-ink-2'} stroke-dasharray={!S.blind && !c.l3.up ? '7 7' : undefined} />
      <path d={`M334 228V${LOW}H876V228`} class="stroke-line-2" stroke-dasharray={!S.blind && (c.r1 === 'r3' || c.r3 === 'r1') ? undefined : '9 7'} />
    </g>
    {#each L as l (l.id)}
      {@const k = c[l.id]}
      {@const n = S.blind ? 1 : 2 + (k.loss ? 1 : 0) + (l.id === 'l3' && c.mss ? 1 : 0)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={S.blind ? `Enlace ${l.id}` : `Enlace de ${k.mtu} bytes y ${ms(k.ms)}${k.loss ? `, pierde el ${k.loss} %` : ''}`} onclick={() => pick('l:' + l.id)} onkeydown={(e) => key(e, 'l:' + l.id)} data-node={`l:${l.id}`}>
        <rect x={l.x - 41} y={l.y - 5 - n * 8} width="82" height={10 + n * 16} rx="9" class={[bad(l.id) ? 'fill-bad-t' : !S.blind && k.mtu < 1500 ? 'fill-warn-t' : 'fill-sheet', ring('l:' + l.id, 'stroke-line-2 stroke-[1.5]')]} />
        {#if S.blind}<text x={l.x} y={l.y + 5} text-anchor="middle" class="font-body text-[12.5px] fill-ink-2">{l.id === 'l5' ? 'reserva' : '¿...?'}</text>
        {:else}
          <text x={l.x} y={l.y + 7 - n * 8 + 5} text-anchor="middle" class="font-mono font-bold text-[12.5px] fill-ink">{k.up ? `MTU ${k.mtu}` : 'cortado'}</text>
          <text x={l.x} y={l.y + 7 - n * 8 + 21} text-anchor="middle" class="font-mono text-[12px] fill-ink-2">{ms(k.ms)}</text>
          {#if k.loss}<text x={l.x} y={l.y + 7 - n * 8 + 37} text-anchor="middle" class="font-body font-bold text-[12px] fill-bad-ink">pierde {k.loss} %</text>{/if}
          {#if l.id === 'l3' && c.mss}<text x={l.x} y={l.y + 7 - n * 8 + (k.loss ? 53 : 37)} text-anchor="middle" class="font-mono text-[12px] fill-ok-ink">MSS {c.mss}</text>{/if}
        {/if}
      </g>
    {/each}
    {#each NODES as [id, g, s] (id)}
      {@const q = pos(id)}
      {@const r = id === 'r1' || id === 'r2' || id === 'r3' ? id : undefined}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${NN[id]}, ${s}`} onclick={() => pick(id)} onkeydown={(e) => key(e, id)} data-node={id}>
        <rect x={q.x - 80} y={q.y - 34} width="160" height="68" rx="12" class={['fill-sheet', ring(id, 'stroke-line-2 stroke-[1.5]')]} filter="url(#dgsh)" />
        <g class="gl">{@html glyph(g, q.x - 56, q.y)}</g>
        <text x={q.x + 18} y={q.y - (r && !S.blind ? 11 : 4)} text-anchor="middle" class="font-display font-bold text-[14.5px] fill-ink">{id === 'srv' ? 'Web' : id === 'dns' ? 'DNS' : NN[id]}</text>
        <text x={q.x + 18} y={q.y + (r && !S.blind ? 6 : 15)} text-anchor="middle" class={r ? 'font-body text-[11.5px] fill-ink-2' : 'font-mono text-[11.5px] fill-ink-2'}>{r ? s.replace('router ', '') : s}</text>
        {#if r && !S.blind}<text x={q.x + 18} y={q.y + 23} text-anchor="middle" class={['font-body text-[11.5px]', c[r] ? 'fill-ink-2' : 'fill-bad-ink font-bold']}>{says(r)}</text>{/if}
      </g>
      {#if r}{#each notes(r) as [t, b], i (t)}<text x={q.x} y={q.y - 46 - i * 16} text-anchor="middle" class={['font-body font-bold text-[12.5px] pointer-events-none', b ? 'fill-bad-ink' : 'fill-ink-2']}>{t}</text>{/each}{/if}
    {/each}
    <g id="pk-dg" class="pointer-events-none"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{@html G.cap || 'Abre la página o manda un ping. Lo que pase queda grabado en la Captura.'}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-dg .pkt .bd) { fill: var(--acc); }
  :global(#pk-dg .pkt path) { stroke: var(--paper); }
  :global(#pk-dg .pkt.spy .bd) { fill: var(--bad); }
  :global(#pk-dg .pkt.ans .bd) { fill: var(--ok); }
  :global(#pk-dg .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-dg .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-dg .pkt.spy .lb rect) { fill: var(--bad-ink); }
  :global(#pk-dg .pkt.ans .lb rect) { fill: var(--ok-ink); }
  :global(#pk-dg .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-dg .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
