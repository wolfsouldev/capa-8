<script lang="ts">
  import { G, gev, nameOf } from './store.svelte';
  import { test, open, plug } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { HOSTS, NAMES, type What } from '../../engine/v6';
  import { read6 } from '../../engine/ip6';
  let from = $state('aula');
  let dest = $state('moodle');
  let ip = $state('fe80::1');
  let what = $state<What>('ping');
  let web = $state('example.com');
  let pc = $state('aula');
  function go() {
    if (dest === 'otra') {
      const r = read6(ip);
      if (r.b === null) return toast(r.err, 'e');
    }
    if (!test(from, dest === 'otra' ? ip.trim() : dest, what)) toast('Es el mismo equipo: elige otro.', 'e');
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
      <p class="m-0 mb-2">En R1, lo mínimo para que las aulas tengan IPv6:</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px] [overflow-wrap:anywhere]">
        <li><code>conf t</code></li>
        <li><code>ipv6 unicast-routing</code></li>
        <li><code>interface g0/0</code></li>
        <li><code>ipv6 address 2001:db8:34:10::1/64</code></li>
      </ol>
      <p class="m-0 text-mute text-[14px]">En los equipos, <code>ip -6 a</code>, <code>ip -6 neigh</code> y <code>rdisc6 eth0</code>. Con <code>?</code> o <code>help</code> salen todas.</p>
    </div>
  {:else if UI.view === 'panel'}
    <div class={LOG}>
      <p class="m-0 mb-2">El proveedor ha dado al campus <code>2001:db8:34::/48</code>. El <b>cuarto grupo</b> es para tus subredes: aquí 10 para aulas, 20 para profesores y 30 para servidores.</p>
      <p class="m-0 mb-2">El cable con el proveedor es otro: R1 es <code>2001:db8:ffff:1::2/64</code> y él, <code>::1</code>.</p>
      <p class="m-0 text-mute text-[14px]">Todo lo que tocas aquí son órdenes de Cisco: las ves en la caja oscura.</p>
    </div>
  {:else if UI.view === 'dir'}
    <div class={LOG}>
      <p class="m-0 mb-2">Dos reglas para acortar:</p>
      <ol class="m-0 mb-2 pl-5 grid gap-1 text-[14.5px]">
        <li>Fuera los ceros <b>a la izquierda</b> de cada grupo: <code>0db8</code> es <code>db8</code>.</li>
        <li><b>Una sola vez</b>, los grupos a cero seguidos se cambian por <code>::</code>.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">Los de la derecha no se tocan: <code>10</code> no es <code>1</code>.</p>
    </div>
  {:else if UI.view === 'nd'}
    <div class={LOG}>
      <p class="m-0 mb-2">IPv6 no tiene ARP ni broadcast. Todo esto lo hace <b>NDP</b>, con mensajes ICMPv6:</p>
      <ul class="m-0 mb-2 pl-5 grid gap-1 text-[14.5px]"><li><b>RS y RA</b>: preguntar por el router y contestar.</li><li><b>NS y NA</b>: buscar la MAC de un vecino.</li><li><b>DAD</b>: comprobar que nadie tiene ya mi dirección.</li></ul>
      <p class="m-0 text-mute text-[14px]">Pulsa una trama para ver lo que lleva.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde <select class={SEL} bind:value={from} disabled={G.busy} id="v6from">{#each HOSTS.filter((h) => h.id !== 'web' && h.id !== 'dns') as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select></label>
      <label class={LBL}>A <select class={SEL} bind:value={dest} disabled={G.busy} id="v6dest">{#each HOSTS as h (h.id)}<option value={h.id}>{h.name}</option>{/each}<option value="r1">R1</option><option value="otra">otra IP…</option></select></label>
      {#if dest === 'otra'}<label class={LBL}>IPv6 <input class="leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-[15em]" bind:value={ip} id="v6ip" /></label>{/if}
      <label class={LBL}>Qué <select class={SEL} bind:value={what} disabled={G.busy} id="v6what"><option value="ping">ping</option><option value="web">su web (443)</option><option value="ssh">ssh (22)</option></select></label>
      <button class={SEND} id="v6go" onclick={go} disabled={G.busy}>Probar</button>
    </div>
    <div class={CTL}>
      <label class={LBL}>Abrir por su nombre <select class={SEL} bind:value={web} disabled={G.busy} id="v6web">{#each Object.keys(NAMES) as n (n)}<option value={n}>{n}</option>{/each}</select></label>
      <button class="btn sm whitespace-nowrap" id="v6open" onclick={() => open(from, web)} disabled={G.busy}>Abrir</button>
      <label class={LBL}>Enchufar <select class={SEL} bind:value={pc} disabled={G.busy} id="v6pc">{#each ['aula', 'movil', 'profe'] as n (n)}<option value={n}>{nameOf(n)}</option>{/each}</select></label>
      <button class="btn sm whitespace-nowrap" id="v6plug" onclick={() => plug(pc)} disabled={G.busy}>Enchufar</button>
      <label class={LBL}>Animación <select class="appearance-auto" bind:value={UI.speed} onchange={() => gev.add('speed')}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select></label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">{#each [...G.hist].reverse() as p (p.id)}<li class={[LI, p.k === 'cfg' ? 'border-l-line-2 font-mono text-[13px]' : p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>{/each}</ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> va a una dirección. <b>Abrir</b> hace lo que un navegador: pregunta al DNS y prueba primero IPv6. <b>Enchufar</b> enseña cómo consigue su dirección un equipo.</p>
      {/if}
    </div>
  {/if}
</div>
