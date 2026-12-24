<script lang="ts">
  import { G, CABLES, nameOf, RS } from './store.svelte';
  import { test, toggle, hellos } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { HOSTS, INNER } from '../../engine/ospf';
  import { isIp } from '../../engine/term/net';

  let from = $state('profe');
  let dest = $state('moodle');
  let ip = $state('10.34.255.14');
  let cable = $state('a');
  function go() {
    const to = dest === 'otra' ? ip.trim() : dest;
    if (dest === 'otra' && !isIp(to)) return toast('Eso no es una IP.', 'e');
    if (!test(from, to)) toast('Es el mismo equipo: elige otro.', 'e');
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SEL = 'appearance-auto text-[14px] text-ink';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Cada router tiene su consola. Lo mínimo para encender OSPF:</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>conf t</code></li>
        <li><code>router ospf 1</code></li>
        <li><code>network 10.34.0.0 0.0.255.255 area 0</code></li>
        <li><code>end</code> y <code>show ip ospf neighbor</code></li>
      </ol>
      <p class="m-0 text-mute text-[14px]">Si un vecino no aparece, <code>debug ip ospf hello</code> dice qué no encaja. <code>?</code> enseña las órdenes de cada modo.</p>
    </div>
  {:else if UI.view === 'panel'}
    <div class={LOG}>
      <p class="m-0 mb-2">Elige un router arriba. Todo lo que tocas aquí se convierte en órdenes de Cisco: las ves abajo del todo.</p>
      <p class="m-0 mb-2">Un <code>network</code> no «anuncia una red»: dice <b>qué interfaces</b> entran en OSPF, y en qué área.</p>
      <p class="m-0 text-mute text-[14px]">En verde, las rutas que le han contado los demás.</p>
    </div>
  {:else if UI.view === 'db'}
    <div class={LOG}>
      <p class="m-0 mb-2">OSPF no reparte rutas: reparte <b>trozos de mapa</b>. Cada router junta los de todos y calcula él solo.</p>
      <p class="m-0 mb-2">Dentro de un área, todos tienen <b>el mismo mapa</b>. Compáralos.</p>
      <p class="m-0 text-mute text-[14px]">La versión (número de secuencia) sube cada vez que algo cambia: gana la más nueva.</p>
    </div>
  {:else if UI.view === 'spf'}
    <div class={LOG}>
      <p class="m-0 mb-2"><b>Dijkstra</b>, en tres frases:</p>
      <ol class="m-0 mb-2 pl-5 grid gap-1 text-[14.5px]">
        <li>De los candidatos, saca el que está a menos coste total.</li>
        <li>Mira sus vecinos: los nuevos pasan a candidatos; a los que ya estaban, bájales el coste si por aquí sale mejor.</li>
        <li>Repite hasta que no quede ninguno.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">Verde, ya en el árbol. Azul, candidatos. Gris, sin descubrir.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Ping desde
        <select class={SEL} bind:value={from} disabled={G.busy} id="osfrom">{#each INNER as s (s)}<option value={s}>{nameOf(s)}</option>{/each}{#each RS as s (s)}<option value={s}>{nameOf(s)}</option>{/each}</select>
      </label>
      <label class={LBL}>A
        <select class={SEL} bind:value={dest} disabled={G.busy} id="osdest">{#each HOSTS as d (d.id)}<option value={d.id}>{d.name}</option>{/each}<option value="otra">otra IP…</option></select>
      </label>
      {#if dest === 'otra'}<label class={LBL}>IP <input class={[IN, 'w-[9.5em]']} bind:value={ip} id="osip" /></label>{/if}
      <button class={SEND} id="osgo" onclick={go} disabled={G.busy}>Probar</button>
    </div>
    <div class={CTL}>
      <label class={LBL}>Cable
        <select class={SEL} bind:value={cable} disabled={G.busy} id="oscable">{#each CABLES as c (c.id)}<option value={c.id}>{c.name}{G.S.cuts.includes(c.id) ? ', cortado' : ''}</option>{/each}</select>
      </label>
      <button class="btn sm whitespace-nowrap" id="oscut" onclick={() => toggle(cable)} disabled={G.busy}>{G.S.cuts.includes(cable) ? 'Reparar' : 'Cortar'}</button>
      <button class="btn sm ghost whitespace-nowrap" id="oshello" onclick={hellos} disabled={G.busy}>Ver los hello</button>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.k === 'cfg' ? 'border-l-line-2 font-mono text-[13px]' : p.ok ? 'border-l-ok' : p.k === 'net' ? 'border-l-warn' : 'border-l-bad']}>{p.t}</li>
          {/each}
        </ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> manda un ping y enseña qué ruta usa cada router. <b>Cortar</b> rompe un cable y enseña cómo se entera la red.</p>
      {/if}
    </div>
  {/if}
</div>
