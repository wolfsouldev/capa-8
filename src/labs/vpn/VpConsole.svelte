<script lang="ts">
  import { G, gev, setUp } from './store.svelte';
  import { test } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { HOSTS, type What } from '../../engine/vpn';
  let from = $state('casa');
  let dest = $state('moodle');
  let what = $state<What>('ping');
  function go() {
    if (!test(from, dest, what)) toast('Es el mismo equipo: elige otro.', 'e');
  }
  function wg(id: 'casa' | 'movil') {
    const e = setUp(id, !G.S.wg[id].up);
    if (e) toast(e, 'e');
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SEL = 'appearance-auto text-[14px] text-ink';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px] [overflow-wrap:anywhere]';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Cuando WireGuard no va, el orden es siempre el mismo:</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px] [overflow-wrap:anywhere]">
        <li><code>wg show</code>: ¿hay <i>latest handshake</i>?</li>
        <li>Si no lo hay: claves, Endpoint, puerto y filtro.</li>
        <li>Si lo hay: AllowedIPs, reenvío y rutas.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">En los Cisco, <code>show crypto ikev2 sa</code>, <code>show crypto ipsec sa</code> y <code>show logging</code>. Con <code>?</code> o <code>help</code> salen todas.</p>
    </div>
  {:else if UI.view === 'wg'}
    <div class={LOG}>
      <p class="m-0 mb-2">En cada lado, <b>su</b> clave privada y la <b>pública del otro</b>.</p>
      <ul class="m-0 mb-2 pl-5 grid gap-1 text-[14.5px] [overflow-wrap:anywhere]">
        <li>El túnel usa <code>10.34.99.0/24</code>: el servidor es <code>.1</code>, el portátil <code>.2</code> y el móvil <code>.3</code>.</li>
        <li>Desde fuera, el servidor está en <code>203.0.113.2:51820</code>.</li>
        <li><b>AllowedIPs</b>, en el cliente: qué se mete en el túnel. En el servidor: qué dirección tiene cada uno.</li>
      </ul>
      <p class="m-0 text-mute text-[14px]">El campus es <code>10.34.0.0/16</code>, y la sede, <code>10.35.0.0/16</code>.</p>
    </div>
  {:else if UI.view === 'ipsec'}
    <div class={LOG}>
      <p class="m-0 mb-2">Los dos routers tienen que decir <b>lo mismo</b>, menos el destino, que es el del otro.</p>
      <ul class="m-0 mb-2 pl-5 grid gap-1 text-[14.5px]"><li><b>Fase 1</b>: se reconocen con la clave y acuerdan cómo hablar.</li><li><b>Fase 2</b>: acuerdan cómo cifrar los datos.</li><li>Y cada uno necesita una <b>ruta</b> hacia la red del otro, por <code>Tunnel0</code>.</li></ul>
      <p class="m-0 text-mute text-[14px]">Campus: <code>10.34.0.0/16</code>. Sede: <code>10.35.10.0/24</code>.</p>
    </div>
  {:else if UI.view === 'spy'}
    <div class={LOG}>
      <p class="m-0 mb-2">Un espía puede guardar todo lo que pasa por un cable o por una Wi-Fi. La pregunta es <b>qué entiende</b>.</p>
      <p class="m-0 text-mute text-[14px]">Pulsa una trama para abrirla. Verde: no lee nada. Rojo: lo lee todo.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde <select class={SEL} bind:value={from} disabled={G.busy} id="vpfrom">{#each HOSTS.filter((h) => h.id !== 'web') as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select></label>
      <label class={LBL}>A <select class={SEL} bind:value={dest} disabled={G.busy} id="vpdest">{#each HOSTS as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select></label>
      <label class={LBL}>Qué <select class={SEL} bind:value={what} disabled={G.busy} id="vpwhat"><option value="ping">ping</option><option value="http">su web (http)</option><option value="ssh">ssh (22)</option></select></label>
      <button class={SEND} id="vpgo" onclick={go} disabled={G.busy}>Probar</button>
    </div>
    <div class={CTL}>
      <button class="btn sm whitespace-nowrap" onclick={() => wg('casa')} disabled={G.busy} data-con="casa">{G.S.wg.casa.up ? 'Desconectar' : 'Conectar'} el portátil</button>
      <button class="btn sm whitespace-nowrap" onclick={() => wg('movil')} disabled={G.busy} data-con="movil">{G.S.wg.movil.up ? 'Desconectar' : 'Conectar'} el móvil</button>
      <label class={LBL}>Animación <select class="appearance-auto" bind:value={UI.speed} onchange={() => gev.add('speed')}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select></label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">{#each [...G.hist].reverse() as p (p.id)}<li class={[LI, p.k === 'cfg' ? 'border-l-line-2 font-mono text-[13px]' : p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>{/each}</ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> manda un paquete y enseña si va cifrado. Después, en <b>Espía</b>, mira lo que se ha podido leer por el camino.</p>
      {/if}
    </div>
  {/if}
</div>
