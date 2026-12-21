<script lang="ts">
  import { G, ana, shareNow, nameOf, ends, between, toggleLink, toggleMute, startWatch, stopWatch, setRate, setFlow, setDownloads, setStreams, FC } from './store.svelte';
  import { ping, explain, lacpdu } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { physUp } from '../../engine/lacp';

  let src = $state('');
  let dst = $state('');
  const hs = $derived(G.S.hosts);
  $effect(() => {
    if (!hs.some((h) => h.id === src)) src = hs.find((h) => h.kind !== 'server')?.id ?? hs[0]?.id ?? '';
  });
  $effect(() => {
    if (!hs.some((h) => h.id === dst) || dst === src) dst = hs.find((h) => h.kind === 'server' && h.id !== src)?.id ?? hs.find((h) => h.id !== src)?.id ?? '';
  });
  function watch() {
    if (G.watch) stopWatch();
    else startWatch(src, dst);
  }
  const SH = $derived(shareNow(ana()));
  const links = $derived(G.S.links.filter((l) => between(l)).concat(G.S.links.filter((l) => !between(l) && G.S.hosts.some((h) => h.kind === 'server' && (h.id === l.a.dev || h.id === l.b.dev)))));
  const copy = $derived(G.S.flows.find((f) => f.id === 'copy'));
  const dlOn = $derived(G.S.flows.some((f) => f.id.startsWith('d') && f.on));
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Arriba eliges el equipo. En los <b>switches</b>, la CLI de Cisco; en <b>PVE</b> y <b>PBS</b>, Linux con su bond; en los PC, ping e iperf3.</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>enable</code> y <code>show etherchannel summary</code>: el canal y una letra por cable (P, I, s, D).</li>
        <li><code>configure terminal</code>, <code>interface range gi0/1 - 4</code> y <code>channel-group 1 mode active</code>.</li>
        <li>En PBS: <code>iperf3 -c 10.34.20.10 -R -P 4</code> mide la copia de verdad.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">El canal se configura <b>en los dos switches</b>. Hazlo en uno, mira el summary, y luego en el otro.</p>
    </div>
  {:else if UI.view === 'switch'}
    <div class={LOG}>
      <p class="m-0 mb-2">Un canal junta varios puertos en uno lógico, <b>Po1</b>. Para STP y para la tabla MAC deja de haber cuatro cables: hay uno solo, más gordo.</p>
      <p class="m-0 mb-2"><b>active</b> manda LACPDU, <b>passive</b> solo contesta. Dos passive no se hablan nunca. <b>on</b> no pregunta: si el otro lado no está igual, bucle.</p>
      <p class="m-0 text-mute text-[14px]">En los servidores, el modo del bond tiene que casar con el canal del switch: <code>802.3ad</code> con LACP, <code>balance-rr</code> o <code>balance-xor</code> con on.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="lasrc" bind:value={src} disabled={G.busy}>{#each hs as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select>
      </label>
      <label class={LBL}>A
        <select class="appearance-auto" id="ladst" bind:value={dst} disabled={G.busy}>{#each hs.filter((h) => h.id !== src) as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select>
      </label>
      <button class={SEND} id="laping" onclick={() => ping(src, dst)} disabled={G.busy || !src || !dst}>Ping</button>
      <button class={['btn sm', G.watch ? 'acc' : '']} id="lawatch" onclick={watch} disabled={!src || !dst} aria-pressed={!!G.watch}>{G.watch ? 'Parar ping continuo' : 'Ping continuo'}</button>
      <button class="btn sm" id="lapdu" onclick={lacpdu} disabled={G.busy}>LACPDU</button>
    </div>
    <div class={CTL}>
      <label class="flex gap-1.5 items-center text-[14px]"><input type="checkbox" checked={dlOn} onchange={(e) => setDownloads((e.target as HTMLInputElement).checked)} id="ladl" /> Descargas</label>
      <label class="flex gap-1.5 items-center text-[14px]"><input type="checkbox" checked={!!copy?.on} onchange={(e) => setFlow('copy', (e.target as HTMLInputElement).checked)} id="lacopy" /> Copia PVE a PBS</label>
      {#if copy}
        <label class={LBL}>Conexiones de la copia
          <select class="appearance-auto" id="lastreams" value={copy.streams ?? 1} onchange={(e) => setStreams('copy', +(e.target as HTMLSelectElement).value)}>{#each [1, 2, 4, 8] as n (n)}<option value={n}>{n}</option>{/each}</select>
        </label>
      {/if}
      <label class="flex gap-1.5 items-center text-[14px]"><input type="checkbox" bind:checked={G.flows} id="laflows" /> Dibujar el tráfico</label>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
      <label class={LBL}>Reloj
        <select class="appearance-auto" id="larate" value={G.rate} onchange={(e) => setRate(+(e.target as HTMLSelectElement).value)}><option value={1}>tiempo real</option><option value={5}>×5</option><option value={10}>×10</option><option value={25}>×25</option></select>
      </label>
    </div>

    <div class={LOG} aria-live="polite">
      {#if G.watch}
        <div class="mb-3 grid gap-1 rounded-lg border-[1.5px] border-line bg-sheet p-2.5" data-watch>
          <p class="m-0 text-[14px]"><b>ping {nameOf(G.watch.a)} → {nameOf(G.watch.b)}</b>, uno por segundo. <span class={G.watch.lost ? 'text-bad-ink font-bold' : 'text-ok-ink'}>{G.watch.lost} perdidos</span></p>
          <code class="block bg-term-bg text-[14px] leading-tight break-all rounded-md p-1.5 min-h-[2.2em]" data-watch-log>{#each G.watch.log.split('') as ch, k (k)}<span class={ch === '!' ? 'text-term-ok' : 'text-term-err'}>{ch}</span>{/each}</code>
          <p class="m-0 text-[12.5px] text-mute"><code>!</code> contesta, <code>.</code> se pierde. Provoca una avería y cuenta los puntos.</p>
        </div>
      {/if}
      <p class="m-0 mb-1.5 text-[14px] font-bold">El tráfico <span class="font-normal text-mute">(pulsa ¿Por dónde? para ver el hash)</span></p>
      <ul class="list-none m-0 mb-3 p-0 grid gap-1" data-flowlist>
        {#each G.S.flows as f (f.id)}
          {@const r = SH.flows[f.id]}
          <li class="flex gap-2 items-center justify-between py-1 px-2 rounded-lg bg-sheet-2 text-[13.5px]">
            <span class="flex gap-1.5 items-center min-w-0"><i class={['w-2.5 h-2.5 rounded-full flex-none', FC[f.id][1]]}></i><span class="truncate">{f.name}</span></span>
            <span class="flex gap-2 items-center">
              <b class={['font-mono whitespace-nowrap', !f.on ? 'text-mute' : r && r.rate >= r.want - 1 ? 'text-ok-ink' : 'text-bad-ink']}>{f.on ? `${Math.round(r?.rate ?? 0)}/${f.mbps}` : 'apagado'}</b>
              <button class="btn sm ghost whitespace-nowrap" onclick={() => explain(f.id)} disabled={!f.on || G.busy} data-explain={f.id}>¿Por dónde?</button>
            </span>
          </li>
        {/each}
      </ul>
      <p class="m-0 mb-1.5 text-[14px] font-bold">Cables <span class="font-normal text-mute">(un corte se nota al momento; una avería silenciosa, no)</span></p>
      <ul class="list-none m-0 mb-3 p-0 grid gap-1" data-cables>
        {#each links as l (l.id)}
          {@const live = physUp(G.S, l)}
          <li class="flex flex-wrap gap-x-2 gap-y-1 items-center justify-between py-1 px-2 rounded-lg bg-sheet-2 text-[13.5px]">
            <span class={!live ? 'text-bad-ink' : l.mute != null ? 'text-warn-ink font-semibold' : ''}>{ends(l)}{l.mute != null ? ' (muda)' : ''} <span class="text-mute">({l.speed >= 1000 ? '1 Gb/s' : '100 Mb/s'})</span></span>
            <span class="flex gap-1">
              <button class="btn sm ghost whitespace-nowrap" onclick={() => toggleLink(l.id)} data-link-toggle={l.id}>{l.down ? 'Enchufar' : 'Cortar'}</button>
              <button class="btn sm ghost whitespace-nowrap" onclick={() => toggleMute(l.id)} disabled={!!l.down} data-mute-toggle={l.id}>{l.mute != null ? 'Reparar' : 'Avería silenciosa'}</button>
            </span>
          </li>
        {/each}
      </ul>
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
