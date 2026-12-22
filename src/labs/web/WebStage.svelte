<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, pos, siteOk, NODES } from './store.svelte';
  import { path, BOX } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { fecha } from '../../engine/web';
  import { MOODLE, NOTAS } from './scene';

  const S = $derived(G.S);
  const ok = $derived({ [MOODLE]: siteOk(MOODLE), [NOTAS]: siteOk(NOTAS) });
  const leaked = $derived(S.spy.some((s) => s.k === 'secret' && /pass=/.test(s.t)));
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const P = (pts: { x: number; y: number }[]) => 'M' + pts.map((p) => `${p.x} ${p.y}`).join('L');
  const cables = $derived([
    { id: 'a', seg: 'wifi', pts: path(['alumno', 'ap']), air: true },
    { id: 'e', seg: 'wifi', pts: path(['espia', 'ap']), air: true },
    { id: 'w', seg: 'wan', pts: [pos('ap'), pos('inet')] },
    { id: 'd', seg: 'dnsl', pts: [pos('inet'), pos('dns')] },
    { id: 'l', seg: 'le', pts: [pos('inet'), pos('le')] },
    { id: 'p', seg: 'web', pts: [pos('inet'), pos('proxy')] },
    { id: 'm', seg: 'lan-moodle', pts: path(['proxy', 'moodle']) },
    { id: 'n', seg: 'lan-notas', pts: path(['proxy', 'notas']) },
  ]);
  const back = (id: string) => S.back.find((b) => b.id === id);
  const spyRows = $derived(S.spy.map((s, i) => ({ ...s, i })).slice(-8));
  const SPYC: Record<string, string> = { secret: 'fill-bad-ink font-bold', plain: 'fill-ink', enc: 'fill-ok-ink', dns: 'fill-warn-ink', sni: 'fill-warn-ink' };
  const cut = (t: string) => (t.length > 40 ? t.slice(0, 39) + '…' : t);
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  {#each [MOODLE, NOTAS] as h (h)}
    <span class={['inline-flex gap-1.5 items-baseline whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', ok[h] ? 'bg-ok-t border-ok text-ok-ink' : 'bg-paper-2 border-line-2 text-mute']} data-ok={h}>https://{h} {ok[h] ? '✓' : '✕'}</span>
  {/each}
  <span class={['whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', leaked ? 'bg-bad-t border-bad text-bad-ink' : 'bg-paper-2 border-line-2 text-mute']} data-leak>{leaked ? 'El espía tiene la contraseña' : 'Contraseña a salvo'}</span>
  <span class="ml-auto text-[13.5px] text-ink-2 whitespace-nowrap">Hoy: <b>{fecha(S.now)}</b></span>
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-web > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="Ana en el Wi-Fi de un café, Internet y el proxy del campus delante de Moodle y Notas">
    <defs>
      <filter id="wsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    <rect x="10" y="10" width="330" height="600" rx="18" class="fill-zone-b stroke-zone-b-line stroke-[1.5]" stroke-dasharray="7 6" />
    <text x="28" y="38" class="font-display font-bold text-[15px] fill-zone-b-ink">Wi-Fi del café</text>
    <text x="28" y="56" class="font-mono text-[11.5px] fill-zone-b-ink">red abierta, cualquiera escucha</text>
    <rect x="356" y="10" width="408" height="600" rx="18" class="fill-zone-c stroke-zone-c-line stroke-[1.5]" stroke-dasharray="7 6" />
    <text x="374" y="38" class="font-display font-bold text-[15px] fill-zone-c-ink">Internet</text>
    <rect x="780" y="10" width="410" height="600" rx="18" class="fill-zone-a stroke-zone-a-line stroke-[1.5]" stroke-dasharray="7 6" />
    <text x="798" y="38" class="font-display font-bold text-[15px] fill-zone-a-ink">Campus UMCC</text>
    <text x="798" y="56" class="font-mono text-[11.5px] fill-zone-a-ink">moodle.umcc.cu y notas.umcc.cu → 198.51.100.2</text>

    {#each cables as c (c.id)}
      <path d={P(c.pts)} class={['fill-none [transition:stroke_0.25s]', G.hot.includes(c.seg) ? 'stroke-acc' : 'stroke-ink']} stroke-width={G.hot.includes(c.seg) ? 6 : c.air ? 3 : 4} stroke-dasharray={c.air ? '2 8' : undefined} stroke-linecap="round" />
    {/each}

    <!-- lo que ve el espía -->
    <g data-spy>
      <rect x="22" y="168" width="306" height="222" rx="12" class="fill-sheet stroke-line-2 stroke-[1.3]" />
      <text x="36" y="192" class="font-body font-bold text-[13px] fill-ink">Lo que ve el espía</text>
      <text x="314" y="192" text-anchor="end" class="font-mono text-[10.5px] fill-mute">tcpdump</text>
      {#if !spyRows.length}<text x="36" y="218" class="font-body text-[12px] fill-mute">nada todavía</text>{/if}
      {#each spyRows as r, k (r.i)}
        <g>
          {#if r.i >= G.spyFrom}<circle cx="31" cy={214 + k * 22} r="3" class="fill-acc" />{/if}
          <text x="38" y={218 + k * 22} class={['font-mono text-[10.5px]', SPYC[r.k]]}>{cut(r.t).replace(/ /g, '\u00a0')}</text>
        </g>
      {/each}
    </g>

    <!-- el punto de acceso -->
    {#each ['ap'] as id (id)}
      {@const p = pos(id)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label="El Wi-Fi del café" onclick={() => pick('ap')} onkeydown={key(() => pick('ap'))} data-node="ap">
        <circle cx={p.x} cy={p.y} r={BOX.ap[0]} class={['fill-sheet [transition:stroke_0.2s]', G.sel === 'ap' ? 'stroke-acc stroke-3' : 'stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2']} filter="url(#wsh)" />
        <g class="gl">{@html glyph('wifi', p.x, p.y)}</g>
        <text x={p.x} y={p.y + 52} text-anchor="middle" class="font-mono text-[11px] fill-zone-b-ink">sale como 192.0.2.50</text>
      </g>
    {/each}

    <!-- Internet -->
    {#each ['inet'] as id (id)}
      {@const p = pos(id)}
      <g class="pointer-events-none">
        <rect x={p.x - BOX.inet[0]} y={p.y - BOX.inet[1]} width={BOX.inet[0] * 2} height={BOX.inet[1] * 2} rx={BOX.inet[1]} class="fill-mute" filter="url(#wsh)" />
        <text x={p.x} y={p.y + 5} text-anchor="middle" class="font-display font-bold text-[15px] fill-on-color">Internet</text>
      </g>
    {/each}

    <!-- el proxy -->
    {#each ['proxy'] as id (id)}
      {@const p = pos(id)}
      {@const [w, h] = BOX.proxy}
      {@const mk = G.mark.proxy}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label="El proxy inverso nginx" onclick={() => pick('proxy')} onkeydown={key(() => pick('proxy'))} data-node="proxy">
        <rect x={p.x - w} y={p.y - h} width={w * 2} height={h * 2} rx="14" class={['fill-hw-body', mk === 'bad' ? 'stroke-bad stroke-[4]' : G.sel === 'proxy' ? 'stroke-acc stroke-3' : 'stroke-transparent group-hover:stroke-acc']} filter="url(#wsh)" />
        <text x={p.x - w + 18} y={p.y - 22} class="font-display font-bold text-[17px] fill-code-ink">Proxy nginx</text>
        <text x={p.x - w + 18} y={p.y - 4} class="font-mono text-[11.5px] fill-code-ink">198.51.100.2{S.proxy.hsts ? ', HSTS' : ''}</text>
      </g>
      {#each [[80, S.proxy.l80], [443, S.proxy.l443]] as [port, on], k (port)}
        {@const x = p.x - 47 + k * 94}
        <g class="pointer-events-none" data-port={port}>
          <rect x={x - 44} y={p.y + 12} width="88" height="24" rx="12" class={on ? 'fill-zone-a' : 'fill-code-ink'} />
          <text x={x} y={p.y + 28} text-anchor="middle" class={['font-mono font-bold text-[10.5px]', on ? 'fill-zone-a-ink' : 'fill-hw-body']}>:{port} {on ? (port === 80 && S.proxy.redirect ? '→ 443' : 'abierto') : 'cerrado'}</text>
        </g>
      {/each}
    {/each}

    <!-- equipos -->
    {#each NODES as nd (nd.id)}
      {@const p = pos(nd.id)}
      {@const b = back(nd.id)}
      {@const down = b && !b.up}
      {@const mk = G.mark[nd.id]}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${nd.name}, ${nd.sub}`} onclick={() => pick(nd.id)} onkeydown={key(() => pick(nd.id))} data-node={nd.id}>
        <rect x={p.x - 80} y={p.y - 26} width="160" height="52" rx="10" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk === 'bad' ? 'fill-bad-t stroke-bad stroke-3' : down ? 'fill-paper-2 stroke-bad stroke-[1.6]' : G.sel === nd.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2']} stroke-dasharray={down && !mk ? '5 4' : undefined} filter="url(#wsh)" />
        <g class="gl">{@html glyph(nd.kind, p.x - 60, p.y)}</g>
        <text x={p.x - 42} y={p.y - 4} class="font-display font-bold text-[13.5px] fill-ink">{nd.name}{down ? ' (parado)' : ''}</text>
        <text x={p.x - 42} y={p.y + 13} class="font-mono text-[11px] fill-ink-2">{nd.sub}</text>
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.4 + 22}
      {@const top = d.y - (id === 'proxy' ? 90 : id === 'espia' ? 58 : 60)}
      <g class="pointer-events-none" data-say={id}>
        <rect x={Math.max(16, d.x - w2 / 2)} y={top} width={w2} height="24" rx="12" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : s.k === 'ok' ? 'fill-ok' : 'fill-acc'} />
        <text x={Math.max(16, d.x - w2 / 2) + w2 / 2} y={top + 17} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-web"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Ana está en el <b>Wi-Fi de un café</b>, y en esa misma red hay alguien escuchando. Abre una web desde <b>Pruébalo tú</b> o desde el <b>Navegador</b> y mira qué viaja a la vista y qué va cifrado.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-web .pkt .bd) { fill: var(--ink); }
  :global(#pk-web .pkt path) { stroke: var(--paper); }
  :global(#pk-web .pkt.plain .bd), :global(#pk-web .pkt.syn .bd), :global(#pk-web .pkt.dns .bd) { fill: var(--warn); }
  :global(#pk-web .pkt.secret .bd), :global(#pk-web .pkt.bad .bd) { fill: var(--bad); }
  :global(#pk-web .pkt.enc .bd), :global(#pk-web .pkt.tls .bd) { fill: var(--ok); }
  :global(#pk-web .pkt.pong .bd) { fill: var(--acc); }
  :global(#pk-web .pkt .lk) { fill: var(--paper); }
  :global(#pk-web .pkt .lkp) { stroke: var(--paper); stroke-width: 1.8; }
  :global(#pk-web .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-web .pkt.secret .lb rect) { fill: var(--bad-ink); }
  :global(#pk-web .pkt.enc .lb rect), :global(#pk-web .pkt.tls .lb rect) { fill: var(--ok-ink); }
  :global(#pk-web .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
