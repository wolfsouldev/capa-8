<script lang="ts">
  import { G, gev } from './store.svelte';
  import { test } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import type { Svc } from '../../engine/pve';
  let from = $state('100');
  let to = $state('101');
  let svc = $state<Svc>('ping');
  // al cargar otra escena, la máquina elegida puede no existir
  $effect(() => {
    const ids = G.S.vms.map((m) => String(m.id));
    const gone = (x: string) => /^\d+$/.test(x) && !ids.includes(x);
    if (gone(from)) from = ids.find((x) => x !== to) ?? 'pc';
    if (gone(to)) to = ids.find((x) => x !== from) ?? 'inet';
  });
  const go = () => { if (!test(from, to, svc)) toast('Es la misma máquina: elige otra.', 'e'); };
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
      <p class="m-0 mb-2">Si una máquina no tiene red, ve de dentro afuera:</p>
      <ol class={UL}><li>¿En qué bridge y etiqueta está? <code>qm config 100</code></li><li>¿Sale la etiqueta por el cable? <code>tcpdump -eni eno1</code></li><li>¿La deja pasar el switch? <code>show interfaces trunk</code></li></ol>
      <p class="m-0 text-mute text-[14px]">Con <code>help</code> o <code>?</code> salen todas las órdenes.</p>
    </div>
  {:else if UI.view === 'host'}
    <div class={LOG}>
      <p class="m-0 mb-2">Los cambios se quedan <b>pendientes</b> hasta que pulsas Aplicar.</p>
      <ul class={UL}><li>Antes de aplicar, lee qué líneas cambian.</li><li>Si tocas la dirección del nodo, piensa por dónde vas a volver a entrar.</li><li>Las direcciones son <code>10.34.99.11</code> y <code>10.34.99.12</code>.</li></ul>
      <p class="m-0 text-mute text-[14px]">La puerta de enlace es <code>10.34.99.1</code>.</p>
    </div>
  {:else if UI.view === 'dc'}
    <div class={LOG}>
      <p class="m-0 mb-2">Lo de aquí vale para <b>todo el clúster</b>, no para un nodo.</p>
      <ul class={UL}><li><b>VLAN</b>: el switch tiene que dejar pasar la etiqueta.</li><li><b>VXLAN</b>: al switch no se le toca. Caben 50 bytes menos.</li><li><b>Simple</b>: cada nodo la suya, con SNAT para salir.</li></ul>
    </div>
  {:else if UI.view === 'sw'}
    <div class={LOG}>
      <p class="m-0 mb-2">Cada puerto lleva a una tarjeta de un servidor.</p>
      <ul class={UL}><li><b>30</b> Servidores, <b>40</b> Laboratorio, <b>99</b> Gestión.</li><li>La <b>nativa</b> es la que va sin etiqueta.</li><li>Dos puertos en el mismo <b>canal</b> se configuran a la vez.</li></ul>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>De <select class={SEL} bind:value={from} disabled={G.busy} id="pvfrom"><option value="pc">tu PC</option>{#each G.S.vms as m (m.id)}<option value={String(m.id)}>{m.name}</option>{/each}<option value="pve1">pve1</option><option value="pve2">pve2</option></select></label>
      <label class={LBL}>A <select class={SEL} bind:value={to} disabled={G.busy} id="pvto">{#each G.S.vms as m (m.id)}<option value={String(m.id)}>{m.name}</option>{/each}<option value="pc">tu PC</option><option value="pve1">pve1</option><option value="pve2">pve2</option><option value="inet">Internet</option></select></label>
      <label class={LBL}>Qué <select class={SEL} bind:value={svc} disabled={G.busy} id="pvsvc"><option value="ping">ping</option><option value="http">web</option><option value="sql">base de datos</option><option value="ssh">ssh</option></select></label>
      <button class={SEND} id="pvgo" onclick={go} disabled={G.busy}>Probar</button>
    </div>
    <div class={CTL}>
      <label class={LBL}>Animación <select class="appearance-auto" bind:value={UI.speed} onchange={() => gev.add('speed')}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select></label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">{#each [...G.hist].reverse() as p (p.id)}<li class={[LI, p.k === 'cfg' ? 'border-l-line-2' : p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>{/each}</ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> manda algo de una máquina a otra y enseña por dónde pasa. Para mover una máquina de servidor, púlsala en el mapa.</p>
      {/if}
    </div>
  {/if}
</div>
