<script lang="ts">
  import { G, gev } from './store.svelte';
  import { test } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { IMGS } from '../../engine/dk';
  let from = $state('pc');
  let to = $state('srv');
  let port = $state('80');
  const S = $derived(G.S);
  const on = $derived(S.cts);
  /** al cambiar de destino se propone su puerto */
  function sug() {
    const c = S.cts.find((x) => x.id === to.slice(2));
    port = /^[ni]:/.test(to) ? String((c && IMGS[c.img].port) || 'ping') : to === 'srv' ? String(S.cts.flatMap((x) => x.pub)[0]?.h ?? 80) : to === 'lo' ? '5432' : to === 'inet' ? '443' : 'ping';
  }
  $effect(() => {
    const has = (x: string) => S.cts.some((c) => c.id === x);
    if (!['pc', 'bib', 'srv'].includes(from) && !has(from)) from = 'pc';
    if (/^[ni]:/.test(to) && !has(to.slice(2))) { to = 'srv'; sug(); }
  });
  function go() {
    const p = /^\s*(ping)?\s*$/i.test(port) ? 0 : +port;
    if (Number.isNaN(p) || p < 0 || p > 65535) return toast('El puerto es un número, o la palabra ping.', 'e');
    const t = to === 'srv' && p ? `h:${p}` : to === 'lo' ? `l:${p}` : to;
    if (from === to || from === to.slice(2)) return toast('Es él mismo: elige otro, o usa localhost.', 'e');
    test(from, t, p ? 'tcp' : 'ping', p);
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const SEL = 'appearance-auto text-[14px] text-ink max-w-44';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px] [overflow-wrap:anywhere]';
  const UL = 'm-0 mb-2 pl-5 grid gap-1 text-[14.5px] [overflow-wrap:anywhere]';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Si un contenedor «no va», de dentro afuera:</p>
      <ol class={UL}><li>¿Está en marcha? <code>docker ps -a</code></li><li>¿Qué dice? <code>docker logs api</code></li><li>¿Se llega desde dentro? <code>docker exec web curl api:3000</code></li><li>¿Está publicado? <code>docker port web</code></li></ol>
      <p class="m-0 text-mute text-[14px]">Con <code>help</code> salen todas las órdenes.</p>
    </div>
  {:else if UI.view === 'host'}
    <div class={LOG}>
      <p class="m-0 mb-2">Primero la red, luego los contenedores.</p>
      <ul class={UL}><li><b>8080:80</b>: el 8080 del servidor lleva al 80 de dentro.</li><li><b>127.0.0.1:5432:5432</b>: solo se entra desde el propio servidor.</li><li>En la red <b>bridge</b> no hay nombres. En las tuyas, sí.</li></ul>
    </div>
  {:else if UI.view === 'yml'}
    <div class={LOG}>
      <p class="m-0 mb-2">Cada nivel, dos espacios más.</p>
      <ul class={UL}><li>El nombre del servicio (<code>bd</code>) es su nombre en la red.</li><li>Sin <code>networks</code>, todos van a la red <code>default</code> del proyecto.</li><li>Las redes que uses se declaran también abajo.</li><li>Imágenes: {Object.keys(IMGS).join(', ')}.</li></ul>
    </div>
  {:else if UI.view === 'fw'}
    <div class={LOG}>
      <p class="m-0 mb-2">Dos caminos distintos:</p>
      <ul class={UL}><li>Para el servidor: <b>INPUT</b>, donde mira ufw.</li><li>Para un contenedor publicado: <b>FORWARD</b>, donde mira DOCKER-USER.</li></ul>
      <p class="m-0 text-mute text-[14px]">Lo más seguro es no publicar lo que no hace falta.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>De <select class={SEL} bind:value={from} disabled={G.busy} id="dkfrom"><option value="pc">tu PC</option><option value="bib">Biblioteca</option><option value="srv">el servidor</option>{#each on as c (c.id)}<option value={c.id}>{c.id}</option>{/each}</select></label>
      <label class={LBL}>A <select class={SEL} bind:value={to} onchange={sug} disabled={G.busy} id="dkto"><option value="srv">el servidor</option><option value="lo">localhost</option>{#each on as c (c.id)}<option value={`n:${c.id}`}>{c.id}, por nombre</option><option value={`i:${c.id}`}>{c.id}, por dirección</option>{/each}<option value="pc">tu PC</option><option value="bib">Biblioteca</option><option value="inet">Internet</option></select></label>
      <label class={LBL}>Puerto <input class="font-mono text-[14px] py-0.5 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-20" bind:value={port} placeholder="ping" disabled={G.busy} autocomplete="off" id="dkport" /></label>
      <button class={SEND} id="dkgo" onclick={go} disabled={G.busy}>Probar</button>
    </div>
    <div class={CTL}>
      <label class={LBL}>Animación <select class="appearance-auto" bind:value={UI.speed} onchange={() => gev.add('speed')}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select></label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">{#each [...G.hist].reverse() as p (p.id)}<li class={[LI, p.k === 'cfg' ? 'border-l-line-2' : p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>{/each}</ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> abre una conexión y enseña por dónde pasa. En el puerto puedes escribir <code>ping</code>.</p>
      {/if}
    </div>
  {/if}
</div>
