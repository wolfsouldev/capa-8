<script lang="ts">
  import { G, passTime, nameOf } from './store.svelte';
  import { test, attack, ATKS, type Atk } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { DESTS, SOURCES, host, type Dest, type Proto } from '../../engine/fw';

  let from = $state('pc-aula');
  let dest = $state<Dest | 'otra'>('web-inet');
  let o = $state({ ip: '93.184.215.14', p: 'tcp' as Proto, port: '25' });
  let atk = $state<Atk>('scan');
  const SRC = [...SOURCES, 'notas'];
  function go() {
    const v = dest === 'otra' ? test(from, { ip: o.ip.trim(), p: o.p, port: +o.port || 0 }) : test(from, dest);
    if (!v) toast(dest === 'pc-smb' && host(from)?.zone === 'inet' ? 'Desde Internet no hay forma de apuntar a un PC de dentro: no tiene IP pública.' : 'Esa prueba no tiene sentido desde ese equipo.', 'e');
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
      <p class="m-0 mb-2">Arriba eliges desde dónde: un equipo de cada zona, alguien en Internet o la consola del propio firewall.</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li>Probar una conexión: <code>nc -vz IP PUERTO</code>, <code>curl https://…</code>, <code>ping</code>, <code>ssh</code> o <code>dig</code>.</li>
        <li>Fíjate en <b>cómo</b> falla: si contesta «refused» al momento, o si se queda esperando hasta el «timed out».</li>
        <li>En el firewall: <code>pfctl -sr</code> (reglas), <code>pfctl -ss</code> (estados) y <code>pfctl -k IP</code> (cortar).</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">Los nombres <code>moodle.umcc.cu</code>, <code>correo.umcc.cu</code>, <code>notas.umcc.cu</code> y <code>opnsense.umcc.cu</code> funcionan: dentro dan la IP privada y fuera, la pública.</p>
    </div>
  {:else if UI.view === 'panel'}
    <div class={LOG}>
      <p class="m-0 mb-2">Una pestaña por interfaz. Cada una tiene sus reglas, y miran lo que <b>entra</b> por ella: las de LAN deciden lo que mandan los PC; las de WAN, lo que llega de Internet.</p>
      <p class="m-0 mb-2">Se leen <b>de arriba abajo</b> y la primera que coincide decide. Si ninguna coincide, se bloquea.</p>
      <p class="m-0 text-mute text-[14px]">Lo que cambias no funciona hasta que pulsas <b>Aplicar cambios</b>, como en OPNsense.</p>
    </div>
  {:else if UI.view === 'dash'}
    <div class={LOG}>
      <p class="m-0 mb-2">Cada casilla es una prueba: desde el equipo de la fila, al servicio de la columna, con las reglas que están <b>aplicadas</b>.</p>
      <p class="m-0 mb-2">Desde Internet, Moodle, el correo y la consola están todos en la misma IP pública: lo que llega depende de la redirección de puertos (NAT).</p>
      <p class="m-0 text-mute text-[14px]">Una buena política se ve aquí de un vistazo: verde solo donde hace falta.</p>
    </div>
  {:else if UI.view === 'logs'}
    <div class={LOG}>
      <p class="m-0 mb-2">Arriba, la <b>tabla de estados</b>: las conexiones que el firewall recuerda. Sus paquetes pasan sin mirar las reglas, así que cambiar una regla no corta lo que ya está abierto.</p>
      <p class="m-0 mb-2">Abajo, el <b>registro</b>: lo que tira el bloqueo por defecto y lo que deciden las reglas que tienen <b>Registrar</b> marcado.</p>
      <p class="m-0 text-mute text-[14px]">Una sesión en rojo es de alguien de Internet que no debería estar dentro.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto text-[14px] text-ink" bind:value={from} disabled={G.busy} id="fwfrom">{#each SRC as s (s)}<option value={s}>{nameOf(s)}</option>{/each}</select>
      </label>
      <label class={LBL}>A
        <select class="appearance-auto text-[14px] text-ink max-w-[17em]" bind:value={dest} disabled={G.busy} id="fwdest">{#each DESTS as d (d.id)}<option value={d.id}>{d.label}</option>{/each}<option value="otra">otra IP y puerto…</option></select>
      </label>
      {#if dest === 'otra'}
        <label class={LBL}>IP <input class={[IN, 'w-[9.5em]']} bind:value={o.ip} id="fwip" /></label>
        <label class={LBL}>Proto <select class="appearance-auto text-[14px] text-ink" bind:value={o.p}><option value="tcp">TCP</option><option value="udp">UDP</option><option value="icmp">ICMP</option></select></label>
        {#if o.p !== 'icmp'}<label class={LBL}>Puerto <input class={[IN, 'w-[5em]']} bind:value={o.port} inputmode="numeric" id="fwport" /></label>{/if}
      {/if}
      <button class={SEND} id="fwgo" onclick={go} disabled={G.busy}>Probar</button>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>
    <div class={CTL}>
      <label class={LBL}>Desde Internet
        <select class="appearance-auto text-[14px] text-ink max-w-[19em]" bind:value={atk} disabled={G.busy} id="fwatk">{#each ATKS as a (a.id)}<option value={a.id}>{a.label}</option>{/each}</select>
      </label>
      <button class="btn sm" id="fwatkgo" onclick={() => attack(atk)} disabled={G.busy}>Lanzar</button>
      <button class="btn sm ghost whitespace-nowrap" onclick={() => passTime(60)} disabled={G.busy} data-time="60">Pasar 1 minuto</button>
    </div>
    <div class={LOG} aria-live="polite">
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : p.k === 'run' ? 'border-l-bad' : 'border-l-line-2']}>{p.t}</li>
          {/each}
        </ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Probar</b> manda una conexión y enseña por qué pata entra, qué regla decide y si vuelve respuesta. <b>Lanzar</b> hace lo que haría alguien malintencionado desde Internet.</p>
      {/if}
    </div>
  {/if}
</div>
