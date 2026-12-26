<script lang="ts">
  import { ev, G } from './store.svelte';
  import { doPing, open } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import type { NId, Page } from '../../engine/dg';
  let page = $state<Page>('notas');
  let to = $state<NId>('srv');
  let big = $state(false);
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
      <p class="m-0 mb-2">Orden por orden, qué pregunta responde:</p>
      <ul class={UL}><li><code>ping</code>: ¿llega?</li><li><code>traceroute</code>: ¿hasta dónde?</li><li><code>nc -zv</code>: ¿hay alguien en el puerto?</li><li><code>curl -v</code>: ¿en qué paso se para?</li><li><code>tcpdump</code>: ¿qué ha pasado de verdad?</li></ul>
      <p class="m-0 text-mute text-[14px]">Puedes entrar en los seis equipos.</p>
    </div>
  {:else if UI.view === 'cam'}
    <div class={LOG}>
      <p class="m-0 mb-2">Para no equivocarse con un traceroute:</p>
      <ul class={UL}><li>Un <code>* * *</code> en medio no es una avería, si luego sigue.</li><li>El tiempo que cuenta es el que <b>ya no baja</b>.</li><li>Solo enseña la <b>ida</b>. Para la vuelta, trázalo desde el servidor.</li></ul>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Quién <select class={SEL} bind:value={G.S.from} disabled={G.busy} onchange={() => { G.lay = {}; }} id="dgfrom"><option value="ana">Ana</option><option value="luis">Luis</option></select></label>
      <label class={LBL}>Página <select class={SEL} bind:value={page} disabled={G.busy} id="dgpage"><option value="notas">notas, con https</option><option value="hola">hola, pequeña y sin cifrar</option></select></label>
      <button class={SEND} id="dgopen" onclick={() => open(G.S.from, page)} disabled={G.busy}>Abrir</button>
    </div>
    {#if UI.view !== 'lay'}
      <div class={CTL}>
        <label class={LBL}>Ping a <select class={SEL} bind:value={to} disabled={G.busy} id="dgto"><option value="srv">el servidor</option><option value="r1">R1</option><option value="r2">R2</option><option value="r3">R3</option><option value="dns">el DNS</option></select></label>
        <label class={LBL}>Tamaño <select class={SEL} bind:value={big} disabled={G.busy} id="dgsize"><option value={false}>pequeño (84)</option><option value={true}>1500, sin partir</option></select></label>
        <button class="btn sm whitespace-nowrap" id="dgping" onclick={() => doPing(G.S.from, to, big ? 1472 : 56, big, 4)} disabled={G.busy}>Ping</button>
        <label class={LBL}>Animación <select class="appearance-auto" bind:value={UI.speed} onchange={() => ev('speed')}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select></label>
      </div>
    {/if}
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">{#each [...G.hist].reverse() as p (p.id)}<li class={[LI, p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>{/each}</ul>
      {:else if UI.view === 'lay'}
        <p class="m-0 text-[14px] text-mute">Cada prueba descarta algo. Si con <b>Luis</b> va y con <b>Ana</b> no, ya has quitado medio mapa.</p>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Abrir</b> pide la página entera: nombre, saludo, cifrado y datos. Todo queda en la Captura.</p>
      {/if}
    </div>
  {/if}
</div>
