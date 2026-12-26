<script lang="ts">
  import { G, gev } from './store.svelte';
  import { ask, hit, test } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { AIDS, ATK, HN, type AId, type HId, type To } from '../../engine/sec';
  let from = $state<HId>('ana');
  let to = $state<To>('srv');
  let atk = $state<AId>('flood');
  const WHO: HId[] = ['ana', 'luis', 'eva', 'imp'];
  function go() {
    if (from === to) return toast('Es el mismo: elige otro.', 'e');
    test(from, to);
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const SEL = 'appearance-auto text-[14px] text-ink max-w-52';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px] [overflow-wrap:anywhere]';
  const UL = 'm-0 mb-2 pl-5 grid gap-1 text-[14.5px] [overflow-wrap:anywhere]';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Si alguien se queda sin red:</p>
      <ol class={UL}><li>¿Está caído el puerto? <code>show interfaces status</code></li><li>¿Qué ha pasado? <code>show logging</code></li><li>¿Está en la tabla? <code>show ip dhcp snooping binding</code></li><li>Quita la causa, y luego <code>shutdown</code> y <code>no shutdown</code></li></ol>
      <p class="m-0 text-mute text-[14px]">Con <code>?</code> salen las órdenes de cada modo.</p>
    </div>
  {:else if UI.view === 'sw'}
    <div class={LOG}>
      <p class="m-0 mb-2">El orden importa:</p>
      <ul class={UL}><li>Primero la <b>confianza</b> en el trunk, y luego encender DHCP snooping.</li><li>Primero la <b>tabla</b> llena, y luego ARP inspection e IP source guard.</li><li>Lo que tiene la dirección puesta a mano se apunta a mano.</li></ul>
    </div>
  {:else if UI.view === 'tab'}
    <div class={LOG}>
      <p class="m-0 mb-2">Tres tablas, tres preguntas:</p>
      <ul class={UL}><li><b>MAC:</b> ¿en qué puerto está cada uno?</li><li><b>DHCP snooping:</b> ¿qué dirección le han dado?</li><li><b>ARP:</b> ¿quién cree Ana que es el router?</li></ul>
    </div>
  {:else if UI.view === 'atk'}
    <div class={LOG}>
      <p class="m-0 mb-2">Es una maqueta: aquí no hay nada que se pueda usar fuera.</p>
      <p class="m-0 text-mute text-[14px]">En una red de verdad, estas pruebas solo se hacen con permiso escrito de quien la lleva.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>De <select class={SEL} bind:value={from} disabled={G.busy} id="sefrom">{#each WHO as h (h)}<option value={h}>{HN[h]}</option>{/each}</select></label>
      <label class={LBL}>A <select class={SEL} bind:value={to} disabled={G.busy} id="seto"><option value="srv">el servidor</option><option value="gw">el router</option>{#each WHO as h (h)}<option value={h}>{HN[h]}</option>{/each}</select></label>
      <button class={SEND} id="sego" onclick={go} disabled={G.busy}>Probar</button>
      <button class="btn sm ghost whitespace-nowrap" id="seask" onclick={() => ask(from)} disabled={G.busy || from === 'imp'}>Pedir dirección</button>
    </div>
    <div class={CTL}>
      <label class={LBL}>El intruso intenta <select class={SEL} bind:value={atk} disabled={G.busy} id="seatk">{#each AIDS as a (a)}<option value={a}>{ATK[a].t}</option>{/each}</select></label>
      <button class="btn sm whitespace-nowrap" id="sehit" onclick={() => hit(atk)} disabled={G.busy}>Atacar</button>
      <label class={LBL}>Animación <select class="appearance-auto" bind:value={UI.speed} onchange={() => gev.add('speed')}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select></label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">{#each [...G.hist].reverse() as p (p.id)}<li class={[LI, p.k === 'cfg' ? 'border-l-line-2' : p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>{/each}</ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> manda un mensaje y dice quién más lo ha visto. <b>Atacar</b> hace moverse al intruso.</p>
      {/if}
    </div>
  {/if}
</div>
