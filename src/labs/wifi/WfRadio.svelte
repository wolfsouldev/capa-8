<script lang="ts">
  import { G, gev, edit, log } from './store.svelte';
  import { block5, CH2, CH5, dfs, span2, type Band, type Width } from '../../engine/rf';
  import { APNAME, BAR, crowd, rad, share, type Ap, type ApId, type Radio } from '../../engine/wlan';
  const S = $derived(G.S);
  const B = $derived(G.band);
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const H3 = 'm-0 font-display text-[16px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0';
  const FC: Record<string, string> = { ap1: 'fill-acc', ap2: 'fill-ok', ap3: 'fill-l7', bar: 'fill-mute' };
  const SC: Record<string, string> = { ap1: 'stroke-acc', ap2: 'stroke-ok', ap3: 'stroke-l7', bar: 'stroke-mute' };
  const POW: Record<Band, number[]> = { '2': [5, 8, 11, 14, 17, 20], '5': [8, 11, 14, 17, 20, 23, 26] };
  /** centro horizontal de cada canal en el dibujo */
  const x2 = (c: number) => 70 + (c + 1) * 46;
  const x5 = (c: number) => 70 + CH5.indexOf(c) * 45 + Math.floor(CH5.indexOf(c) / 4) * 22;
  type Hump = { id: string; a: number; b: number; h: number };
  const humps = $derived.by(() => {
    const r: Hump[] = [];
    const add = (id: string, ch: number, w: Width, tx: number) => {
      if (B === '2') {
        const [p, q] = span2(ch, w);
        r.push({ id, a: x2(p), b: x2(q), h: 60 + tx * 4.4 });
      } else {
        const k = block5(ch, w);
        r.push({ id, a: x5(k[0]) - 20, b: x5(k.at(-1)!) + 20, h: 48 + tx * 3.6 });
      }
    };
    if (S.bar) add('bar', (B === '2' ? BAR.r2 : BAR.r5).ch, (B === '2' ? BAR.r2 : BAR.r5).w, 14);
    for (const a of S.aps) if (a.on && rad(a, B).on) add(a.id, rad(a, B).ch, rad(a, B).w, rad(a, B).tx);
    return r;
  });
  const Y = 226;
  const hump = (h: Hump) => `M${h.a} ${Y}C${h.a + 8} ${Y - h.h} ${h.a + 14} ${Y - h.h} ${h.a + 26} ${Y - h.h}H${h.b - 26}C${h.b - 14} ${Y - h.h} ${h.b - 8} ${Y - h.h} ${h.b} ${Y}Z`;
  /** los que ocupan justo lo mismo se dibujan uno dentro de otro, y comparten rótulo */
  const twins = (i: number) => humps.slice(0, i).filter((o) => o.a === humps[i].a && o.b === humps[i].b).length;
  const inner = (h: Hump, n: number): Hump => ({ ...h, a: h.a + n * 5, b: h.b - n * 5, h: h.h - n * 10 });
  const labels = $derived.by(() => {
    const g: { c: number; ids: string[]; top: number; y: number }[] = [];
    humps.forEach((h, i) => {
      const c = (h.a + h.b) / 2;
      const o = twins(i) ? g.find((x) => x.c === c && x.ids.includes(humps.find((z) => z.a === h.a && z.b === h.b)!.id)) : undefined;
      if (o) return void (o.ids.push(h.id), (o.top = Math.min(o.top, Y - h.h)));
      g.push({ c, ids: [h.id], top: Y - h.h, y: 20 + g.filter((x) => Math.abs(x.c - c) < 40 + 26 * x.ids.length).length * 18 });
    });
    return g;
  });
  function set(a: Ap, o: Partial<Radio>) {
    edit((N) => void Object.assign(rad(N.aps.find((x) => x.id === a.id)!, B), o));
    G.last = null;
    gev.add('radio');
    for (const k of Object.keys(o)) gev.add(`radio-${k}`);
    const r = rad(G.S.aps.find((x) => x.id === a.id)!, B);
    log('cfg', `${APNAME[a.id]}, ${B === '2' ? '2,4' : '5'} GHz: ${r.on ? `canal ${r.ch}, ${r.w} MHz, ${r.tx} dBm` : 'apagada'}`, true);
  }
  const num = (e: Event) => +(e.currentTarget as HTMLSelectElement).value;
  const ls = (v: string[]) => v.map((x) => (x === 'bar' ? 'el bar' : APNAME[x])).join(' y ');
  const C = $derived(Object.fromEntries(S.aps.map((a) => [a.id, { ...crowd(S, a.id, B), sh: share(S, a.id, B) }])) as Record<ApId, { same: string[]; over: string[]; sh: { turn: number; ads: number; net: number } }>);
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center justify-between">
      <h3 class={H3}>El aire, por canales</h3>
      <div class="flex gap-1.5" role="group" aria-label="Banda">
        {#each [['2', '2,4 GHz'], ['5', '5 GHz']] as [id, t] (id)}<button class={['cursor-pointer rounded-full border-[1.5px] py-1 px-3 text-[14px] whitespace-nowrap font-semibold', B === id ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink-2 hover:border-ink']} aria-pressed={B === id} onclick={() => { G.band = id as Band; gev.add('band-' + id); }} data-band={id}>{t}</button>{/each}
      </div>
    </div>
    <div class="overflow-x-auto">
      <svg viewBox="0 0 860 272" class="w-full block min-w-[600px]" role="img" aria-label={`Canales ocupados en ${B === '2' ? '2,4' : '5'} GHz: ${humps.map((h) => APNAME[h.id]).join(', ')}`}>
        {#if B === '5'}
          <rect x={x5(52) - 24} y="6" width={x5(112) - x5(52) + 48} height="254" class="fill-paper-2" />
          <text x={(x5(52) + x5(112)) / 2} y="269" text-anchor="middle" class="font-body text-[11.5px] fill-mute">hay que ceder el paso a los radares (DFS)</text>
        {/if}
        {#each humps as h, i (h.id)}
          <path d={hump(inner(h, twins(i)))} class={[FC[h.id], SC[h.id], 'stroke-2']} fill-opacity="0.2" stroke-dasharray={h.id === 'bar' ? '6 4' : undefined} data-hump={h.id} />
        {/each}
        {#each labels as g (g.ids.join())}
          <path d={`M${g.c} ${g.y + 5}V${Math.max(g.y + 5, g.top)}`} class="fill-none stroke-ink-2" stroke-width="1" stroke-dasharray="2 3" />
          <text x={g.c} y={g.y} text-anchor="middle" class="font-display font-bold text-[13px] fill-ink stroke-sheet stroke-4 [paint-order:stroke]">{g.ids.map((x) => (x === 'bar' ? 'Bar' : APNAME[x])).join(', ')}</text>
        {/each}
        <path d={`M20 ${Y}H840`} class="fill-none stroke-ink stroke-2" />
        {#each B === '2' ? CH2 : CH5 as c (c)}<text x={B === '2' ? x2(c) : x5(c)} y={Y + 18} text-anchor="middle" class={['font-mono text-[12px]', B === '2' && [1, 6, 11].includes(c) ? 'fill-acc-d font-bold' : 'fill-ink-2']}>{c}</text>{/each}
      </svg>
    </div>
    <p class="m-0 text-[14px] text-mute">{B === '2' ? 'Cada red ocupa cuatro o cinco números de canal. Solo 1, 6 y 11 caben sin tocarse.' : 'Hay mucho más sitio. Cuanto más ancho el canal, más corre y menos quedan libres.'}</p>
  </section>

  <div class="grid gap-3 grid-cols-3 max-lg:grid-cols-1">
    {#each S.aps as a (a.id)}
      {@const r = rad(a, B)}
      {@const c = C[a.id]}
      <section class={SEC} data-ap-card={a.id}>
        <h3 class={[H3, 'flex gap-2 items-center']}><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="6" class={FC[a.id]} /></svg>{APNAME[a.id]}</h3>
        {#if !a.on}
          <p class="m-0 text-ink-2">Está apagado.</p>
          <div><button class="btn sm whitespace-nowrap" onclick={() => { edit((N) => void (N.aps.find((x) => x.id === a.id)!.on = true)); gev.add('ap-on'); }}>Encender {APNAME[a.id]}</button></div>
        {:else}
          <label class="flex gap-2 items-center text-[14.5px]"><input type="checkbox" checked={r.on} onchange={(e) => set(a, { on: e.currentTarget.checked })} data-r-on={a.id} /> Radio encendida</label>
          <div class="grid grid-cols-2 gap-2">
            <label class={LB}>Canal <select class={SEL} value={r.ch} onchange={(e) => set(a, { ch: num(e) })} disabled={!r.on} data-r-ch={a.id}>{#each B === '2' ? CH2 : CH5 as x (x)}<option value={x}>{x}{B === '5' && dfs(x) ? ' (DFS)' : ''}</option>{/each}</select></label>
            <label class={LB}>Ancho <select class={SEL} value={r.w} onchange={(e) => set(a, { w: num(e) as Width })} disabled={!r.on} data-r-w={a.id}>{#each B === '2' ? [20, 40] : [20, 40, 80] as x (x)}<option value={x}>{x} MHz</option>{/each}</select></label>
            <label class={[LB, 'col-span-2']}>Potencia <select class={SEL} value={r.tx} onchange={(e) => set(a, { tx: num(e) })} disabled={!r.on} data-r-tx={a.id}>{#each POW[B] as x (x)}<option value={x}>{x} dBm ({x >= 20 ? 'alta' : x >= 14 || (B === '2' && x >= 11) ? 'media' : 'baja'})</option>{/each}</select></label>
          </div>
          {#if r.on}
            <ul class="list-none m-0 p-0 grid gap-1 text-[14px]" data-crowd={a.id}>
              {#if c.same.length}<li class="rounded-lg border-l-4 border-l-warn bg-warn-t text-warn-ink py-1 px-2.5">Hace cola con {ls(c.same)}: habla 1 de cada {c.same.length + 1} turnos.</li>{/if}
              {#if c.over.length}<li class="rounded-lg border-l-4 border-l-bad bg-bad-t text-bad-ink py-1 px-2.5">Se pisa a medias con {ls(c.over)}: todos oyen ruido.</li>{/if}
              {#if !c.same.length && !c.over.length}<li class="rounded-lg border-l-4 border-l-ok bg-ok-t text-ok-ink py-1 px-2.5">Tiene el canal para él.</li>{/if}
              <li class="text-mute px-2.5" data-ads={a.id}>En anunciar {S.ssids.length} {S.ssids.length === 1 ? 'red' : 'redes'} se va un {Math.max(1, Math.round(c.sh.ads * 100))} % del tiempo.</li>
            </ul>
          {/if}
        {/if}
      </section>
    {/each}
  </div>
</div>
