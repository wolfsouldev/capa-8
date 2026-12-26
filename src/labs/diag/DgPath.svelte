<script lang="ts">
  import { ev, G } from './store.svelte';
  import { doPing, doTrace } from './run.svelte';
  import { NN, type Mode, type NId } from '../../engine/dg';
  let from = $state<NId>('ana');
  let mode = $state<Mode>('udp');
  let size = $state(1500);
  const to = $derived<NId>(from === 'srv' ? 'ana' : 'srv');
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const LBL = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const SEL = 'appearance-auto text-[14px] text-ink max-w-60';
  const t = $derived(G.tr);
  const top = $derived(Math.max(8, ...(t?.m ? t.m.map((m) => m.worst) : (t?.hops ?? []).flatMap((h) => h.ms.map((x) => x ?? 0)))));
  const list = $derived((t?.hops ?? []).map((h, i) => ({ h, m: t?.m?.[i] ?? null, avg: h.ms.filter((x): x is number => x !== null).reduce((a, b, _, l) => a + b / l.length, 0) })));
  const good = $derived(Math.max(0, ...G.sizes.filter((s) => s.ok).map((s) => s.size)));
  const worst = $derived(Math.min(1501, ...G.sizes.filter((s) => !s.ok).map((s) => s.size)));
  const w = (n: number) => `${Math.max(0, Math.min(100, ((n - 1200) / 320) * 100))}%`;
  function probe() {
    const n = Math.max(576, Math.min(1500, Math.round(Number(size) || 1500)));
    size = n;
    doPing(from, to, n - 28, true, 3);
    ev('size');
  }
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start text-[15px]">
  <section class={SEC}>
    <h3 class="m-0 font-display text-[16px]">Los saltos del camino</h3>
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LBL}>Desde <select class={SEL} bind:value={from} onchange={() => { G.sizes = []; }} data-tr-from><option value="ana">Ana, hasta el servidor</option><option value="luis">Luis, hasta el servidor</option><option value="srv">el servidor, hasta Ana</option></select></label>
      <label class={LBL}>Con paquetes <select class={SEL} bind:value={mode} data-tr-mode><option value="udp">UDP (lo normal en Linux)</option><option value="icmp">ICMP (como Windows)</option><option value="tcp">TCP al 443</option></select></label>
      <button class="btn sm whitespace-nowrap" onclick={() => doTrace(from, to, mode)} data-trace>Trazar</button>
      <button class="btn sm ghost whitespace-nowrap" onclick={() => doTrace(from, to, 'icmp', true)} data-mtr>Medir un rato (mtr)</button>
    </div>
    {#if t}
      <p class="m-0 text-[14px] text-mute">De {NN[t.from]} a {NN[t.to]}. {t.ok ? 'Llega al final.' : 'No llega al final.'}</p>
      <ol class="list-none m-0 p-0 grid gap-1" data-hops>
        {#each list as { h, m, avg } (h.n)}
          {@const v = m ? m.avg : avg}
          <li class={['grid grid-cols-[26px_minmax(120px,170px)_1fr] max-sm:grid-cols-[22px_1fr] gap-x-3 gap-y-0.5 items-center rounded-lg py-1.5 px-2.5', h.node ? 'bg-sheet-2' : 'bg-paper-2']} data-hop={h.n} data-hop-node={h.node}>
            <b class="font-display text-[15px]">{h.n}</b>
            <span class="min-w-0"><b class="block text-[14.5px] leading-tight">{h.node ? NN[h.node] : 'sin respuesta'}</b><span class="font-mono text-[12.5px] text-ink-2">{h.ip || '* * *'}</span></span>
            <span class="grid gap-0.5 min-w-0 max-sm:col-start-2">
              <span class="flex items-center gap-2"><span class="flex-1 h-2.5 rounded-full bg-paper-3 overflow-hidden" aria-hidden="true"><span class="block h-full rounded-full bg-acc" style:width={`${h.node ? Math.max(1.5, (100 * v) / top) : 0}%`}></span></span><span class="font-mono text-[12.5px] w-[92px] text-right whitespace-nowrap">{h.node ? `${v.toFixed(1)} ms` : ''}</span></span>
              {#if m}<span class={['text-[13px] font-bold', m.loss ? 'text-bad-ink' : 'text-ok-ink']} data-hop-loss={m.loss}>{h.node ? `pierde el ${m.loss} %` : ''}</span>{:else}<span class="font-mono text-[12px] text-mute">{h.ms.map((x) => (x === null ? '*' : x.toFixed(1))).join('  ')}</span>{/if}
            </span>
          </li>
        {/each}
      </ol>
      {#if t.m}<p class="m-0 text-[14px] text-ink-2">Mira la <b>última línea</b>. Si la pérdida no llega hasta ahí, es un router que contesta poco, no un enlace que pierde. Se cuenta la ida y la vuelta: un 8 % en cada sentido sale como un 15 %.</p>{/if}
    {:else}<p class="m-0 text-[14px] text-mute">Cada router del camino, y lo que tarda en contestar.</p>{/if}
  </section>

  <section class={SEC} data-mtu>
    <h3 class="m-0 font-display text-[16px]">¿Qué tamaño cabe?</h3>
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LBL}>Paquete entero, en bytes <input class="w-32 rounded-lg border-[1.5px] border-ink-2 bg-sheet py-1 px-2.5 font-mono text-[14px] text-ink" type="number" min="576" max="1500" bind:value={size} data-size /></label>
      <button class="btn sm whitespace-nowrap" onclick={probe} data-size-go>Probar sin partir</button>
      <span class="font-mono text-[13px] text-ink-2 pb-1.5">ping -M do -s {Math.max(0, (Number(size) || 0) - 28)}</span>
    </div>
    {#if G.sizes.length}
      <div class="relative h-9 rounded-lg bg-paper-3 overflow-hidden border border-line-2" aria-hidden="true">
        {#if good}<span class="absolute inset-y-0 left-0 bg-ok-t border-r-2 border-ok" style:width={w(good)}></span>{/if}
        {#if worst <= 1500}<span class="absolute inset-y-0 right-0 bg-bad-t border-l-2 border-bad" style:left={w(worst)}></span>{/if}
        <span class="absolute left-2 top-1.5 text-[13px] font-bold text-ok-ink">{good ? `cabe ${good}` : ''}</span><span class="absolute right-2 top-1.5 text-[13px] font-bold text-bad-ink">{worst <= 1500 ? `${worst} no` : ''}</span>
      </div>
      <ul class="list-none m-0 p-0 flex flex-wrap gap-1.5" data-sizes>{#each G.sizes as s (s.size)}<li class={['rounded-md border-[1.5px] py-0.5 px-2 text-[13px] font-semibold', s.ok ? 'bg-ok-t border-ok text-ok-ink' : 'bg-bad-t border-bad text-bad-ink']}>{s.size}: {s.ok ? 'cabe' : s.by ? `no, y avisan: ${s.mtu}` : 'silencio'}</li>{/each}</ul>
    {:else}<p class="m-0 text-[14px] text-mute">Un paquete normal es de 1500. Los túneles dejan menos sitio.</p>{/if}
  </section>
</div>
