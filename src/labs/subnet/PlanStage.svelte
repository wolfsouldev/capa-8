<script lang="ts">
  import { pan } from '../../kit/pan';
  import { G, checks, freeAddr, selLeaf, give, needOf, key, size, usable, zoomTo, type Leaf } from './store.svelte';
  import { toneOf, ZC, blockOf } from './scene';
  import { ip2n, netOf, contains, parent } from '../../engine/subnet';
  import { UI } from '../shell/ui.svelte';

  const S = $derived(G.S);
  /** lo que se ve: el bloque entero o el trozo al que te has acercado (si sigue existiendo) */
  const Z = $derived.by(() => {
    if (!G.zoom) return S.base;
    const z = blockOf(G.zoom);
    return contains(S.base, z) && S.leaves.some((l) => contains(z, l)) ? z : S.base;
  });
  const zoomed = $derived(Z.p > S.base.p);
  /** el camino desde el bloque hasta lo que se ve */
  const trail = $derived(Array.from({ length: Math.max(0, Z.p - S.base.p) }, (_, i) => ({ net: netOf(Z.net, S.base.p + i), p: S.base.p + i })));
  const NA = $derived(size(S.base.p));
  const N = $derived(size(Z.p));
  const minP = $derived(Z.p);
  const vis = $derived(S.leaves.filter((l) => contains(Z, l)));
  const maxP = $derived(Math.max(minP, ...vis.map((l) => l.p)));
  const X0 = 30,
    W = 940,
    Y0 = 16,
    RH = 30,
    BAR = 76;
  /** como mucho 7 pisos de partición: lo más hondo se dibuja en el último y se ve acercándose */
  const DEPTH = 7;
  const deep = $derived(maxP - minP > DEPTH);
  const BOT = $derived(Y0 + (Math.min(maxP - minP, DEPTH) + 1) * RH + BAR);
  const H = $derived(BOT + 44);
  const off = (ip: string) => ip2n(ip) - ip2n(Z.net);
  const xOf = (o: number) => X0 + (o / N) * W;
  const wOf = (p: number) => (size(p) / N) * W;
  const yOf = (p: number) => Y0 + Math.min(p - minP, DEPTH) * RH;
  /** nodos intermedios del árbol: los antepasados de las hojas */
  const inner = $derived.by(() => {
    const m = new Map<string, { net: string; p: number }>();
    for (const l of vis) for (let q = minP; q < Math.min(l.p, minP + DEPTH); q++) m.set(`${netOf(l.net, q)}/${q}`, { net: netOf(l.net, q), p: q });
    return [...m.values()];
  });
  const st = $derived(Object.fromEntries(checks().map((c) => [c.id, c])));
  const used = $derived(NA - freeAddr());
  const owned = $derived(S.leaves.filter((l) => l.own).length);
  const allOk = $derived(checks().every((c) => c.st === 'ok'));
  /** etiqueta corta de una red: solo los octetos que cambian dentro de lo que se ve (.64 en un /24, 34.128 en un /16…) */
  const tail = (ip: string) => ip.split('.').slice(Math.min(3, Math.floor(Z.p / 8))).join('.');
  const short = (ip: string) => (Z.p >= 24 ? '.' : '') + tail(ip);
  const lbl = (l: Leaf, w: number) => (w >= 150 ? `${l.net}/${l.p}` : w >= 56 ? `${short(l.net)}/${l.p}` : w >= 24 ? `/${l.p}` : '');
  const bounds = $derived([...new Set(vis.flatMap((l) => [off(l.net), off(l.net) + size(l.p)]))].sort((a, b) => a - b));
  const ruler = $derived.by(() => {
    const out: { o: number; t: string }[] = [];
    let lastX = -99;
    for (const o of bounds) {
      const x = xOf(o);
      if (x - lastX < 30 && o !== N) continue;
      if (o === N && x - lastX < 30) out.pop();
      lastX = x;
      const ip = o === N ? null : (ip2n(Z.net) + o) >>> 0;
      out.push({ o, t: ip == null ? (Z.p >= 24 ? String((ip2n(Z.net) & 255) + N) : '') : tail([24, 16, 8, 0].map((b) => (ip >>> b) & 255).join('.')) });
    }
    return out;
  });
  const ST_TXT: Record<string, string> = { ok: 'bien', none: 'sin red', small: 'no cabe', big: 'sobra', dup: 'repetida' };
  function clickNeed(id: string) {
    if (G.sel && S.leaves.some((l) => key(l) === G.sel)) give(G.sel, id);
    else UI.side = 'ficha';
  }
</script>

<div class="flex flex-wrap gap-x-5 gap-y-1 items-baseline py-2 px-4 border-b border-line bg-sheet-2" data-plan-bar>
  <span class="text-[14px] text-mute">Bloque <code class="text-[15px] font-bold text-ink">{S.base.net}/{S.base.p}</code></span>
  <span class="text-[14px] text-ink-2">{NA.toLocaleString('es')} direcciones</span>
  <span class="text-[14px] text-ink-2">repartidas <b data-used>{used.toLocaleString('es')}</b>, libres <b data-free>{(NA - used).toLocaleString('es')}</b></span>
  <span class="text-[14px] text-ink-2">{owned} de {S.needs.length} redes con su trozo</span>
  {#if allOk}<span class="ml-auto rounded-full bg-ok-t border border-ok text-ok-ink font-bold text-[13px] px-3 py-0.5" data-plan-ok>Plano correcto</span>{/if}
</div>

{#if zoomed}
  <nav class="flex flex-wrap gap-1.5 items-center py-1.5 px-4 border-b border-line bg-acc-t text-[13.5px]" aria-label="Qué parte del bloque se ve" data-zoom-bar>
    <span class="text-acc-d font-bold">De cerca:</span>
    {#each trail as t (key(t))}
      <button class="rounded-md border border-acc-line bg-sheet px-2 py-0.5 font-mono text-[13px] text-ink cursor-pointer hover:border-acc" onclick={() => zoomTo(key(t))} data-zoom-to={key(t)}>{key(t)}</button>
      <span class="text-mute" aria-hidden="true">›</span>
    {/each}
    <code class="font-bold text-[13.5px] text-acc-d">{key(Z)}</code>
    <button class="btn sm ml-auto" onclick={() => zoomTo(null)} data-zoom-out>Ver todo el bloque</button>
  </nav>
{/if}

<div class="pan flex-1 min-h-0 overflow-auto max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'.coach'}>
  <svg viewBox="0 0 1000 {H}" class="w-full block select-none max-sm:min-w-[900px]" role="group" aria-label={`El bloque ${key(S.base)} partido en subredes${zoomed ? `, visto de cerca en ${key(Z)}` : ''}`}>
    <!-- nodos intermedios: por dónde se ha ido partiendo -->
    {#each inner as b (b.net + '/' + b.p)}
      {@const x = xOf(off(b.net))}
      {@const w = wOf(b.p)}
      {@const top = b.p === Z.p}
      {@const go = () => zoomTo(top ? (zoomed ? key(parent(b)) : null) : key(b))}
      <g
        class={['group outline-none', top && !zoomed ? '' : 'cursor-pointer']}
        role="button"
        tabindex={top && !zoomed ? -1 : 0}
        aria-label={top ? (zoomed ? `Alejarse a ${key(parent(b))}` : `${key(b)}, el bloque entero`) : `Ver de cerca ${key(b)}`}
        data-inner={key(b)}
        onclick={() => !(top && !zoomed) && go()}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && !(top && !zoomed) && (e.preventDefault(), go())}
      >
        <title>{top ? (zoomed ? `Alejarse a ${key(parent(b))}` : key(b)) : `Ver de cerca ${key(b)}`}</title>
        <rect x={x + Math.min(1, w / 4)} y={yOf(b.p) + 2} width={Math.max(0.5, w - 2)} height={RH - 5} rx="5" class={['fill-paper-2 stroke-[1.2]', top && !zoomed ? 'stroke-line' : 'stroke-line group-hover:stroke-acc group-focus-visible:stroke-acc']} />
        {#if w >= 34}<text x={x + w / 2} y={yOf(b.p) + RH / 2 + 3} text-anchor="middle" class="font-mono text-[12px] font-semibold fill-ink-2">{w >= 240 ? `${key(b)}\u00a0\u00a0${size(b.p).toLocaleString('es')}\u00a0dir.` : w >= 110 ? `/${b.p}\u00a0\u00a0${size(b.p).toLocaleString('es')}\u00a0dir.` : `/${b.p}`}</text>{/if}
      </g>
    {/each}

    <!-- hojas: los trozos que se pueden repartir -->
    {#each vis as l (key(l))}
      {@const k = key(l)}
      {@const x = xOf(off(l.net))}
      {@const w = wOf(l.p)}
      {@const y = yOf(l.p)}
      {@const t = toneOf(S.needs, l.own)}
      {@const c = l.own ? st[l.own] : null}
      {@const bad = c && (c.st === 'small' || c.st === 'dup')}
      {@const sel = G.sel === k}
      <g
        class="group cursor-pointer outline-none"
        role="button"
        tabindex="0"
        data-leaf={k}
        data-own={l.own}
        aria-label={`${k}, ${usable(l.p)} direcciones útiles, ${l.own ? `para ${needOf(l.own)?.name}` : 'libre'}`}
        aria-pressed={sel}
        onclick={() => selLeaf(k)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), selLeaf(k))}
      >
        <rect
          x={x + Math.min(1, w / 4)}
          y={y + 2}
          width={Math.max(0.5, w - 2)}
          height={BOT - y - 2}
          rx="6"
          class={[
            t ? ZC[t].fill : 'fill-sheet',
            sel ? 'stroke-acc stroke-[3]' : bad ? 'stroke-bad stroke-[2.5]' : t ? `${ZC[t].line} stroke-[1.5]` : 'stroke-line-2 stroke-[1.2] group-hover:stroke-ink-2 group-focus-visible:stroke-acc',
          ]}
          stroke-dasharray={l.own || sel ? undefined : '5 4'}
        />
        {#if w >= 18}
          <text x={x + w / 2} y={y + RH / 2 + 3} text-anchor="middle" class={['font-mono text-[12px] font-bold', t ? ZC[t].ink : 'fill-ink-2']}>{lbl(l, w)}</text>
        {/if}
        {#if w >= 44}
          <text x={x + w / 2} y={BOT - 46} text-anchor="middle" class={['font-display font-bold text-[14px]', t ? ZC[t].ink : 'fill-mute']}>{l.own ? (w >= 84 ? needOf(l.own)?.name : needOf(l.own)?.name.slice(0, 4) + '.') : 'libre'}</text>
        {/if}
        {#if w >= 64}
          <text x={x + w / 2} y={BOT - 28} text-anchor="middle" class="font-body text-[12.5px] fill-ink-2">{usable(l.p).toLocaleString('es')} útiles</text>
        {/if}
        {#if c && c.st !== 'ok' && w >= 40}
          <text x={x + w / 2} y={BOT - 11} text-anchor="middle" class={['font-body font-bold text-[12px]', bad ? 'fill-bad-ink' : 'fill-warn-ink']}>{ST_TXT[c.st]}</text>
        {:else if c && w >= 40}
          <text x={x + w / 2} y={BOT - 11} text-anchor="middle" class="font-body text-[12px] fill-ok-ink">{needOf(l.own)?.n} de {usable(l.p)}</text>
        {/if}
      </g>
    {/each}

    <!-- regla de direcciones -->
    <line x1={X0} y1={BOT + 6} x2={X0 + W} y2={BOT + 6} class="stroke-ink-2 stroke-[1.2]" />
    {#each ruler as r (r.o)}
      <line x1={xOf(r.o)} y1={BOT + 2} x2={xOf(r.o)} y2={BOT + 12} class="stroke-ink-2 stroke-[1.2]" />
      <text x={xOf(r.o)} y={BOT + 28} text-anchor="middle" class="font-mono text-[12px] fill-ink-2">{r.t}</text>
    {/each}
  </svg>
</div>

<div class="flex flex-wrap gap-2 py-2 px-3 border-t border-line bg-sheet-2" data-needs>
  {#each S.needs as n (n.id)}
    {@const t = toneOf(S.needs, n.id)}
    {@const c = st[n.id]}
    <button
      class={['grid gap-0 text-left rounded-lg border-[1.5px] py-1 px-2.5 cursor-pointer bg-sheet min-w-[8.5em]', c?.st === 'ok' ? 'border-ok' : c?.st === 'small' || c?.st === 'dup' ? 'border-bad' : c?.st === 'big' ? 'border-warn' : 'border-line hover:border-ink-2']}
      data-need={n.id}
      data-st={c?.st}
      onclick={() => clickNeed(n.id)}
      title={G.sel ? `Dar ${G.sel} a ${n.name}` : 'Elige antes un trozo del plano'}
    >
      <span class="flex gap-1.5 items-center"><span class={['size-3 rounded-sm border', t ? ZC[t].bg : '', t ? ZC[t].border : '']} aria-hidden="true"></span><b class="text-[14px]">{n.name}</b></span>
      <span class="text-[12.5px] text-ink-2">{n.n} direcciones{n.kind === 'link' ? ' (enlace)' : ''}</span>
      <span class={['text-[12.5px] font-semibold', c?.st === 'ok' ? 'text-ok-ink' : c?.st === 'small' || c?.st === 'dup' ? 'text-bad-ink' : c?.st === 'big' ? 'text-warn-ink' : 'text-mute']}>
        {#if !c || c.st === 'none'}sin red{:else}{c.b?.net}/{c.b?.p}: {ST_TXT[c.st]}{/if}
      </span>
    </button>
  {/each}
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet min-h-[52px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">i</span>
  <p class="m-0 text-[15px] leading-[1.45] text-ink-2">
    {#if G.sel}
      Elegido <code>{G.sel}</code>. Abajo puedes <b>partirlo</b> en dos mitades, <b>juntarlo</b> con su pareja o <b>dárselo</b> a una red (también pulsando su tarjeta).
    {:else}
      Pulsa un trozo del plano para elegirlo. Cada vez que partes uno, el prefijo sube en 1 y cada mitad tiene la mitad de direcciones.{#if deep} Los trozos más pequeños se ven apretados abajo: pulsa una barra gris de arriba para <b>verla de cerca</b>.{:else if S.base.p < 22} Con un bloque tan grande, pulsa una barra gris de arriba para <b>verla de cerca</b>.{/if}
    {/if}
  </p>
</div>
