<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, pos, insideHosts, outOk, homeOk } from './store.svelte';
  import { legPts, BOX } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { ep, outIf, type NHost } from '../../engine/nat';

  const S = $derived(G.S);
  const IN = $derived(insideHosts());
  /** ¿sale a Internet? (sin tocar la tabla) */
  const out = $derived(Object.fromEntries(IN.map((h) => [h.id, outOk(h.id)])));
  /** ¿desde casa se llega a Moodle por https? por la IP del router o por la de un estático */
  const fromHome = $derived.by(() => {
    const ips = [outIf(S).ip, ...S.statics.filter((s) => s.local === '10.34.1.10' && s.lport == null).map((s) => s.global)];
    return ips.some((ip) => homeOk(ip, 443));
  });

  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const GL: Record<string, string> = { pc: 'pc', server: 'server', web: 'server', dns: 'server', home: 'laptop' };
  /** los cables: equipo → su switch o su vecino */
  const cables = $derived([
    ...S.hosts.map((h) => ({ id: h.id, seg: h.seg, pts: h.seg === 'casa' ? legPts('isp', h.id, 'casa') : [pos(h.id), pos(h.seg)] })),
    { id: 'r-aulas', seg: 'aulas', pts: [pos('aulas'), pos('borde')] },
    { id: 'r-srv', seg: 'srv', pts: [pos('srv'), pos('borde')] },
    { id: 'r-wan', seg: 'wan', pts: legPts('borde', 'isp', 'wan') },
    { id: 'isp-inet', seg: 'inet', pts: [pos('isp'), pos('inet')] },
  ]);
  const P = (pts: { x: number; y: number }[]) => 'M' + pts.map((p) => `${p.x} ${p.y}`).join('L');
  /** dónde va la etiqueta de cada interfaz del router */
  const IFP: Record<string, { x: number; y: number }> = { 'G0/0': { x: 556, y: 392 }, 'G0/1': { x: 556, y: 268 }, 'G0/2': { x: 760, y: 300 } };
  const ROLE: Record<string, string> = { inside: 'inside', outside: 'outside' };
  const tbl = $derived([
    ...S.statics.map((s) => ({ k: 's', a: ep(s.local, s.lport), b: ep(s.global, s.gport), p: s.proto ?? '1:1' })),
    ...S.xl.map((x) => ({ k: 'd', a: ep(x.il, x.proto === 'icmp' ? undefined : x.ilp), b: ep(x.ig, x.proto === 'icmp' ? undefined : x.igp), p: x.proto })),
  ]);
  const shown = $derived(tbl.slice(-6));
  const hcard = (h: NHost) => ({ w: h.seg === 'aulas' ? 116 : 150, hh: 52 });
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <span class="text-[13.5px] text-ink-2">¿Sale a Internet?</span>
  {#each IN as h (h.id)}
    <button class={['inline-flex gap-1.5 items-baseline whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold cursor-pointer', out[h.id] ? 'bg-ok-t border-ok text-ok-ink' : 'bg-bad-t border-bad text-bad-ink']} onclick={() => pick(h.id)} data-out={h.id}>
      {h.name} {out[h.id] ? '✓' : '✕'}
    </button>
  {/each}
  <span class="text-[13.5px] text-ink-2 ml-2">Desde casa a Moodle:</span>
  <span class={['rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', fromHome ? 'bg-ok-t border-ok text-ok-ink' : 'bg-paper-2 border-line-2 text-mute']} data-home>{fromHome ? 'se llega ✓' : 'cerrado'}</span>
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-nat > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="El borde del campus: dentro, el router con NAT y fuera, Internet">
    <defs>
      <filter id="nsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    <!-- las dos zonas -->
    <rect x="10" y="10" width="514" height="600" rx="18" class="fill-zone-a stroke-zone-a-line stroke-[1.5]" stroke-dasharray="7 6" />
    <text x="30" y="40" class="font-display font-bold text-[15px] fill-zone-a-ink">Dentro: IP privadas</text>
    <text x="30" y="58" class="font-mono text-[11.5px] fill-zone-a-ink">10.34.0.0/16, no existen en Internet</text>
    <rect x="770" y="10" width="420" height="600" rx="18" class="fill-zone-c stroke-zone-c-line stroke-[1.5]" stroke-dasharray="7 6" />
    <text x="790" y="40" class="font-display font-bold text-[15px] fill-zone-c-ink">Fuera: Internet</text>
    <text x="790" y="58" class="font-mono text-[11.5px] fill-zone-c-ink">solo IP públicas</text>

    <!-- cables -->
    {#each cables as c (c.id)}
      <path d={P(c.pts)} class={['fill-none [transition:stroke_0.25s]', G.hot.includes(c.seg) ? 'stroke-acc' : 'stroke-ink']} stroke-width={G.hot.includes(c.seg) ? 6 : 4} stroke-linecap="round" stroke-linejoin="round" />
    {/each}

    <!-- switches -->
    {#each ['aulas', 'srv', 'inet'] as s (s)}
      {@const p = pos(s)}
      <g class="pointer-events-none">
        <rect x={p.x - 22} y={p.y - 9} width="44" height="18" rx="4" class="fill-hw-body" />
        {#each [0, 1, 2, 3] as k (k)}<rect x={p.x - 15 + k * 8} y={p.y - 3} width="5" height="6" rx="1" class="fill-code-ink" />{/each}
        {#if s !== 'inet'}<text x={p.x + 30} y={p.y + 5} class="font-mono font-bold text-[12.5px] fill-zone-a-ink">{s === 'aulas' ? '10.34.10.0/24' : '10.34.1.0/24'}</text>{/if}
      </g>
    {/each}

    <!-- el ISP -->
    {#each ['isp'] as id (id)}
      {@const p = pos(id)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label="ISP, el proveedor" onclick={() => pick('isp')} onkeydown={key(() => pick('isp'))} data-node="isp">
        <rect x={p.x - BOX.isp[0]} y={p.y - BOX.isp[1]} width={BOX.isp[0] * 2} height={BOX.isp[1] * 2} rx={BOX.isp[1]} class={['fill-mute', G.mark.isp === 'bad' ? 'stroke-bad stroke-[4]' : G.sel === 'isp' ? 'stroke-acc stroke-3' : 'stroke-transparent group-hover:stroke-acc']} filter="url(#nsh)" />
        <text x={p.x} y={p.y - 2} text-anchor="middle" class="font-display font-bold text-[15px] fill-on-color">ISP</text>
        <text x={p.x} y={p.y + 14} text-anchor="middle" class="font-mono text-[10.5px] fill-on-color">198.51.100.1</text>
      </g>
    {/each}

    <!-- el router -->
    {#each ['borde'] as id (id)}
      {@const p = pos(id)}
      {@const [w, h] = BOX.borde}
      {@const mk = G.mark.borde}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label="R-Borde, el router que hace NAT" onclick={() => pick('borde')} onkeydown={key(() => pick('borde'))} data-node="borde">
        <rect x={p.x - w} y={p.y - h} width={w * 2} height={h * 2} rx="14" class={['fill-hw-body', mk === 'bad' ? 'stroke-bad stroke-[4]' : mk === 'ok' ? 'stroke-ok stroke-[4]' : G.sel === 'borde' ? 'stroke-acc stroke-3' : 'stroke-transparent group-hover:stroke-acc']} filter="url(#nsh)" />
        <circle cx={p.x - w + 28} cy={p.y} r="14" class="fill-none stroke-code-ink stroke-[1.8]" />
        <path d="M{p.x - w + 20} {p.y}h16M{p.x - w + 28} {p.y - 8}v16" class="stroke-code-ink stroke-[1.8]" stroke-linecap="round" />
        <text x={p.x - w + 52} y={p.y - 4} class="font-display font-bold text-[17px] fill-code-ink">R-Borde</text>
        <text x={p.x - w + 52} y={p.y + 15} class="font-mono text-[11.5px] fill-code-ink">{S.rule ? (S.rule.overload ? 'PAT' : 'NAT con pool') : S.statics.length ? 'NAT estático' : 'sin NAT'}</text>
      </g>
      {#each S.ifs as f (f.name)}
        {@const q = IFP[f.name]}
        {@const lab = `${f.name} .${f.ip.split('.')[3]}`}
        <g class="pointer-events-none" data-if={f.name}>
          <rect x={q.x - 38} y={q.y - 11} width="76" height="22" rx="6" class="fill-sheet stroke-line-2 stroke-[1.2]" />
          <text x={q.x} y={q.y + 4} text-anchor="middle" class="font-mono text-[11.5px] font-bold fill-ink">{lab}</text>
          <rect x={q.x - 38} y={q.y + 13} width="76" height="20" rx="10" class={f.role === 'inside' ? 'fill-zone-a-ink' : f.role === 'outside' ? 'fill-zone-c-ink' : 'fill-paper-3'} />
          <text x={q.x} y={q.y + 27} text-anchor="middle" class={['font-mono text-[11px] font-bold', f.role ? 'fill-on-color' : 'fill-mute']}>{f.role ? ROLE[f.role] : 'sin marcar'}</text>
        </g>
      {/each}
    {/each}

    <!-- equipos -->
    {#each S.hosts as h (h.id)}
      {@const p = pos(h.id)}
      {@const c = hcard(h)}
      {@const mk = G.mark[h.id]}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${h.name}, ${h.ip}`} onclick={() => pick(h.id)} onkeydown={key(() => pick(h.id))} data-node={h.id}>
        <rect x={p.x - c.w / 2} y={p.y - c.hh / 2} width={c.w} height={c.hh} rx="10" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk === 'bad' ? 'fill-bad-t stroke-bad stroke-3' : G.sel === h.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc']} filter="url(#nsh)" />
        <g class="gl">{@html glyph(GL[h.kind], p.x - c.w / 2 + 20, p.y)}</g>
        <text x={p.x - c.w / 2 + 38} y={p.y - 4} class="font-display font-bold text-[13.5px] fill-ink">{h.kind === 'dns' ? 'DNS' : h.name}</text>
        <text x={p.x - c.w / 2 + 38} y={p.y + 13} class="font-mono text-[11px] fill-ink-2">{h.ip}</text>
      </g>
    {/each}

    <!-- la tabla de traducciones, debajo del router -->
    <g data-mini-xl>
      <rect x="530" y="430" width="230" height={42 + Math.max(1, shown.length) * 20 + (tbl.length > shown.length ? 16 : 0)} rx="10" class="fill-sheet stroke-line-2 stroke-[1.3]" />
      <text x="544" y="452" class="font-body font-bold text-[12.5px] fill-ink">Tabla NAT</text>
      <text x="746" y="452" text-anchor="end" class="font-mono text-[10.5px] fill-mute">dentro ⇄ fuera</text>
      {#if !tbl.length}<text x="544" y="478" class="font-body text-[12px] fill-mute">vacía</text>{/if}
      {#each shown as r, k (k)}
        <text x="544" y={478 + k * 20} class={['font-mono text-[10.5px]', r.k === 's' ? 'fill-zone-a-ink font-bold' : 'fill-ink']}>{`${r.a} ⇄ ${r.b}`.replace(/ /g, '\u00a0')}</text>
      {/each}
      {#if tbl.length > shown.length}<text x="544" y={478 + shown.length * 20} class="font-body text-[11px] fill-mute">y {tbl.length - shown.length} más (Panel)</text>{/if}
    </g>

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.4 + 22}
      {@const top = d.y - (id === 'borde' ? 80 : 60)}
      <g class="pointer-events-none" data-say={id}>
        <rect x={d.x - w2 / 2} y={top} width={w2} height="24" rx="12" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : s.k === 'ok' ? 'fill-ok' : 'fill-acc'} />
        <text x={d.x} y={top + 17} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}

    <!-- la reescritura -->
    {#if G.rw}
      {@const rw = G.rw}
      {@const src = rw.kind === 'snat' || rw.kind === 'un-dnat'}
      {@const fmt = (ip: string, p: number) => (rw.before.proto === 'icmp' ? ip : `${ip}:${p}`)}
      <g class="pointer-events-none" data-rw>
        <rect x="470" y="96" width="340" height="128" rx="12" class="fill-sheet stroke-acc stroke-2" filter="url(#nsh)" />
        <text x="486" y="120" class="font-body font-bold text-[13.5px] fill-ink">R-Borde cambia el {src ? 'origen' : 'destino'}</text>
        <text x="794" y="120" text-anchor="end" class="font-body text-[12px] fill-mute">{rw.how}</text>
        <text x="486" y="146" class="font-body text-[11.5px] fill-mute">antes</text>
        <text x="486" y="186" class="font-body text-[11.5px] fill-mute">después</text>
        {#each [rw.before, rw.after] as hd, k (k)}
          {@const y = 162 + k * 40}
          <text x="486" y={y} class="font-mono text-[12px]">
            <tspan class={src ? (k ? 'fill-acc-d font-bold' : 'fill-bad-ink') : 'fill-ink-2'}>{fmt(hd.src, hd.sp)}</tspan>
            <tspan class="fill-mute"> → </tspan>
            <tspan class={!src ? (k ? 'fill-acc-d font-bold' : 'fill-bad-ink') : 'fill-ink-2'}>{fmt(hd.dst, hd.dp)}</tspan>
          </text>
        {/each}
        {#if rw.isNew}<text x="794" y="214" text-anchor="end" class="font-body font-bold text-[11.5px] fill-ok-ink">nueva fila en la tabla</text>{/if}
      </g>
    {/if}
    <g id="pk-nat"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Dentro, todo el campus usa <b>IP privadas</b>: en Internet no existen. El router de borde tiene que <b>cambiar las direcciones</b> al pasar. Manda tráfico desde <b>Pruébalo tú</b> y mira la cabecera del paquete antes y después de R-Borde.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-nat .pkt .bd) { fill: var(--ink); }
  :global(#pk-nat .pkt path) { stroke: var(--paper); }
  :global(#pk-nat .pkt.echo .bd) { fill: var(--acc); }
  :global(#pk-nat .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-nat .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-nat .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-nat .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
