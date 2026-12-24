<script lang="ts">
  import { G, nameOf } from './store.svelte';
  import { test } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { DESTS, SOURCES, type Dest, type Proto } from '../../engine/acl';

  let from = $state('aula1');
  let dest = $state<Dest | 'otra'>('notas-web');
  let o = $state({ ip: '10.34.30.10', p: 'tcp' as Proto, port: '443' });
  function go() {
    const v = dest === 'otra' ? test(from, { ip: o.ip.trim(), p: o.p, port: +o.port || 0 }) : test(from, dest);
    if (!v) toast('Esa prueba no tiene sentido desde ese equipo: es él mismo.', 'e');
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">En <b>R1</b> se configura como en un Cisco de verdad:</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>conf t</code> para entrar a configurar, <code>end</code> para salir.</li>
        <li><code>access-list 110 deny tcp 10.34.10.0 0.0.0.255 host 10.34.30.10 eq 22</code></li>
        <li><code>interface g0/0</code> y <code>ip access-group 110 in</code></li>
        <li><code>show access-lists</code> enseña cada línea con sus aciertos.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">Se vale abreviar (<code>sh access</code>, <code>int g0/0</code>) y <code>?</code> enseña lo que se puede escribir en cada modo. En los equipos: <code>ping</code>, <code>ssh</code>, <code>telnet</code>, <code>curl</code>, <code>nc</code> y <code>dig</code>.</p>
    </div>
  {:else if UI.view === 'panel'}
    <div class={LOG}>
      <p class="m-0 mb-2">Arriba, <b>dónde</b> se aplica cada ACL. Abajo, las listas: se leen <b>de arriba abajo</b>, gana la primera línea que coincide, y al final hay un <b>deny</b> que no se ve.</p>
      <p class="m-0 mb-2">En IOS no hay flechas para mover líneas: cada una tiene un <b>número</b>. Para meter una entre la 10 y la 20, ponle el 15.</p>
      <p class="m-0 text-mute text-[14px]">Los cambios valen <b>al momento</b>, sin aplicar: así funciona un router. Debajo ves las órdenes IOS que hacen lo mismo.</p>
    </div>
  {:else if UI.view === 'dash'}
    <div class={LOG}>
      <p class="m-0 mb-2">Cada casilla es una prueba: del equipo de la fila al servicio de la columna, con las ACL de ahora.</p>
      <p class="m-0 mb-2">Fíjate en las <b>↺</b>: la ida pasa, pero la respuesta, que es otro paquete, la tira una ACL. Las ACL no recuerdan conexiones.</p>
      <p class="m-0 text-mute text-[14px]">Una buena política se ve de un vistazo: verde solo donde hace falta.</p>
    </div>
  {:else if UI.view === 'wild'}
    <div class={LOG}>
      <p class="m-0 mb-2">Las ACL no usan máscaras sino <b>wildcards</b>: cada bit a <b>0</b> tiene que coincidir, cada bit a <b>1</b> da igual.</p>
      <p class="m-0 mb-2">Para una red /24 la wildcard es <code>0.0.0.255</code>; para un solo equipo, <code>0.0.0.0</code> (o <code>host</code>); para todo, <code>255.255.255.255</code> (o <code>any</code>).</p>
      <p class="m-0 text-mute text-[14px]">Abajo ves qué equipos del campus caerían dentro.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto text-[14px] text-ink" bind:value={from} disabled={G.busy} id="acfrom">{#each SOURCES as s (s)}<option value={s}>{nameOf(s)}</option>{/each}</select>
      </label>
      <label class={LBL}>A
        <select class="appearance-auto text-[14px] text-ink max-w-[17em]" bind:value={dest} disabled={G.busy} id="acdest">{#each DESTS as d (d.id)}<option value={d.id}>{d.label}</option>{/each}<option value="otra">otra IP y puerto…</option></select>
      </label>
      {#if dest === 'otra'}
        <label class={LBL}>IP <input class={[IN, 'w-[9.5em]']} bind:value={o.ip} id="acip" /></label>
        <label class={LBL}>Proto <select class="appearance-auto text-[14px] text-ink" bind:value={o.p}><option value="tcp">TCP</option><option value="udp">UDP</option><option value="icmp">ICMP</option></select></label>
        {#if o.p !== 'icmp'}<label class={LBL}>Puerto <input class={[IN, 'w-[5em]']} bind:value={o.port} inputmode="numeric" id="acport" /></label>{/if}
      {/if}
      <button class={SEND} id="acgo" onclick={go} disabled={G.busy}>Probar</button>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : p.k === 'run' ? 'border-l-bad' : 'border-l-line-2', p.k === 'cfg' ? 'font-mono text-[13px]' : '']}>{p.t}</li>
          {/each}
        </ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> manda una conexión y enseña por qué interfaces pasa, qué ACL mira el router en cada una y si la respuesta consigue volver.</p>
      {/if}
    </div>
  {/if}
</div>
