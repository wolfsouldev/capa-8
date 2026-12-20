<script lang="ts">
  import { G, nameOf, ends, between, toggleLink, startWatch, stopWatch, setRate } from './store.svelte';
  import { ping, bcast, hello, elect } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { linkLive } from '../../engine/stp';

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
  const links = $derived(G.S.links.filter((l) => between(l)).concat(G.S.links.filter((l) => !between(l))));
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">La CLI del switch funciona por <b>modos</b>: <code>&gt;</code> mirar, <code>#</code> privilegiado, <code>(config)#</code> configurar, <code>(config-if)#</code> dentro de un puerto.</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>enable</code> y <code>show spanning-tree</code>: raíz, coste y el papel de cada puerto.</li>
        <li><code>configure terminal</code> y <code>spanning-tree vlan 1 root primary</code> para que este switch sea la raíz.</li>
        <li><code>interface gi0/5</code>, <code>spanning-tree portfast</code> y <code>spanning-tree bpduguard enable</code> en los puertos de los PC.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">El modo (<code>spanning-tree mode rapid-pvst</code>) se aplica a todos los switches del laboratorio, como harías en una red real: todos igual.</p>
    </div>
  {:else if UI.view === 'switch'}
    <div class={LOG}>
      <p class="m-0 mb-2">La <b>raíz</b> la decide la BID más baja: primero la prioridad, luego la MAC. Si nadie la toca, gana el switch más viejo. Pon la prioridad más baja en el núcleo.</p>
      <p class="m-0 mb-2">El <b>coste</b> de cada puerto decide el camino hasta la raíz. Por defecto sale de la velocidad del cable.</p>
      <p class="m-0 text-mute text-[14px]"><b>PortFast</b> y <b>BPDU Guard</b>, solo en los puertos de los PC. Nunca PortFast en un cable entre switches.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="stsrc" bind:value={src} disabled={G.busy}>{#each hs as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select>
      </label>
      <label class={LBL}>A
        <select class="appearance-auto" id="stdst" bind:value={dst} disabled={G.busy}>{#each hs.filter((h) => h.id !== src) as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select>
      </label>
      <button class={SEND} id="stping" onclick={() => ping(src, dst)} disabled={G.busy || !src || !dst}>Ping</button>
      <button class="btn sm" id="stbcast" onclick={() => bcast(src)} disabled={G.busy || !src}>Broadcast</button>
      <button class={['btn sm', G.watch ? 'acc' : '']} id="stwatch" onclick={watch} disabled={!src || !dst} aria-pressed={!!G.watch}>{G.watch ? 'Parar ping continuo' : 'Ping continuo'}</button>
    </div>
    <div class={CTL}>
      <button class="btn sm" id="sthello" onclick={hello} disabled={G.busy}>BPDU</button>
      <button class="btn sm" id="stelect" onclick={elect} disabled={G.busy}>Elección paso a paso</button>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
      <label class={LBL}>Reloj
        <select class="appearance-auto" id="strate" value={G.rate} onchange={(e) => setRate(+(e.target as HTMLSelectElement).value)}><option value={1}>tiempo real</option><option value={5}>×5</option><option value={10}>×10</option><option value={25}>×25</option></select>
      </label>
    </div>

    <div class={LOG} aria-live="polite">
      {#if G.watch}
        <div class="mb-3 grid gap-1 rounded-lg border-[1.5px] border-line bg-sheet p-2.5" data-watch>
          <p class="m-0 text-[14px]"><b>ping {nameOf(G.watch.a)} → {nameOf(G.watch.b)}</b>, uno por segundo. <span class={G.watch.lost ? 'text-bad-ink font-bold' : 'text-ok-ink'}>{G.watch.lost} perdidos</span></p>
          <code class="block bg-term-bg text-[14px] leading-tight break-all rounded-md p-1.5 min-h-[2.2em]" data-watch-log>{#each G.watch.log.split('') as ch, k (k)}<span class={ch === '!' ? 'text-term-ok' : 'text-term-err'}>{ch}</span>{/each}</code>
          <p class="m-0 text-[12.5px] text-mute"><code>!</code> contesta, <code>.</code> se pierde. Corta un cable y cuenta los puntos.</p>
        </div>
      {/if}
      <p class="m-0 mb-1.5 text-[14px] font-bold">Cables <span class="font-normal text-mute">(córtalos para ver cómo reacciona el árbol)</span></p>
      <ul class="list-none m-0 mb-3 p-0 grid gap-1" data-cables>
        {#each links as l (l.id)}
          {@const live = linkLive(G.S, l)}
          <li class="flex gap-2 items-center justify-between py-1 px-2 rounded-lg bg-sheet-2 text-[13.5px]">
            <span class={live ? '' : 'text-bad-ink'}>{ends(l)} <span class="text-mute">({l.speed >= 1000 ? l.speed / 1000 + ' Gb/s' : l.speed + ' Mb/s'})</span></span>
            <button class="btn sm ghost whitespace-nowrap" onclick={() => toggleLink(l.id)} data-link-toggle={l.id}>{l.down ? 'Enchufar' : 'Cortar'}</button>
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
