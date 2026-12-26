<script lang="ts">
  import { G, gev } from './store.svelte';
  import { measure, stroll, test } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { CLI, type CliId, type Dst } from '../../engine/wlan';
  let from = $state<CliId>('alu');
  let what = $state<'speed' | 'ping' | 'http'>('speed');
  let dest = $state<Dst>('moodle');
  function go() {
    if (what === 'speed') measure(from);
    else if (!test(from, dest, what)) toast('Es el mismo aparato: elige otro.', 'e');
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SEL = 'appearance-auto text-[14px] text-ink';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px] [overflow-wrap:anywhere]';
  const UL = 'm-0 mb-2 pl-5 grid gap-1 text-[14.5px] [overflow-wrap:anywhere]';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Si alguien dice «la Wi-Fi no va», ve por orden:</p>
      <ol class={UL}><li>¿Se oye? <code>iw dev wlan0 link</code></li><li>¿Le dejan entrar? El registro de RADIUS.</li><li>¿Tiene dirección? Si es <code>169.254</code>, mira el trunk del AP.</li></ol>
      <p class="m-0 text-mute text-[14px]">Con <code>help</code> o <code>?</code> salen todas las órdenes.</p>
    </div>
  {:else if UI.view === 'radio'}
    <div class={LOG}>
      <p class="m-0 mb-2">El aire es <b>uno solo</b>: en un canal habla uno cada vez.</p>
      <ul class={UL}><li><b>Mismo canal</b>: se oyen y hacen cola.</li><li><b>Canales que se tocan</b>: no se entienden, y es peor.</li><li>Dos AP que <b>no se oyen</b> pueden repetir canal.</li></ul>
      <p class="m-0 text-mute text-[14px]">Con 3 dB más, el doble de potencia. El móvil no pasa de 12 dBm.</p>
    </div>
  {:else if UI.view === 'nets'}
    <div class={LOG}>
      <p class="m-0 mb-2">Cada red Wi-Fi acaba en una <b>VLAN</b> del cable.</p>
      <ul class={UL}><li><b>10</b> Alumnos, <b>20</b> Profesores, <b>30</b> Servidores.</li><li><b>40</b> Visitas: solo salen a Internet.</li><li><b>50</b> Cosas: solo las alcanzan los profesores.</li><li><b>90</b> Gestión: los propios AP.</li></ul>
      <p class="m-0 text-mute text-[14px]">RADIUS está en <code>10.34.30.8</code>, y los AP, en <code>10.34.90.0/24</code>.</p>
    </div>
  {:else if UI.view === 'air'}
    <div class={LOG}>
      <p class="m-0 mb-2">En el cable hay que pinchar. En el aire basta con <b>estar cerca</b>: todo llega a todos.</p>
      <p class="m-0 text-mute text-[14px]">Pulsa una trama para abrirla. Verde: no la entiende. Rojo: hay una contraseña a la vista.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Aparato <select class={SEL} bind:value={from} disabled={G.busy} id="wfrom">{#each Object.entries(CLI) as [id, c] (id)}<option value={id}>{c.short}</option>{/each}</select></label>
      <label class={LBL}>Qué <select class={SEL} bind:value={what} disabled={G.busy} id="wfwhat"><option value="speed">medir velocidad</option><option value="ping">ping</option><option value="http">abrir su web</option></select></label>
      {#if what !== 'speed'}<label class={LBL}>A <select class={SEL} bind:value={dest} disabled={G.busy} id="wfdest"><option value="moodle">Moodle</option><option value="web">example.com</option><option value="gest">la gestión de AP1</option>{#each Object.entries(CLI) as [id, c] (id)}<option value={id}>{c.short}</option>{/each}</select></label>{/if}
      <button class={SEND} id="wfgo" onclick={go} disabled={G.busy}>Probar</button>
    </div>
    <div class={CTL}>
      <button class="btn sm whitespace-nowrap" onclick={() => stroll('alu')} disabled={G.busy} data-walk>Pasear con el móvil</button>
      <label class={LBL}>Animación <select class="appearance-auto" bind:value={UI.speed} onchange={() => gev.add('speed')}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select></label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">{#each [...G.hist].reverse() as p (p.id)}<li class={[LI, p.k === 'cfg' ? 'border-l-line-2 font-mono text-[13px]' : p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>{/each}</ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> usa la Wi-Fi desde un aparato. <b>Pasear</b> lleva el móvil de la biblioteca a secretaría con una llamada en marcha. Para conectar un aparato, púlsalo en el plano.</p>
      {/if}
    </div>
  {/if}
</div>
