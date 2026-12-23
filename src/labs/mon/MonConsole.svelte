<script lang="ts">
  import { G, passTime } from './store.svelte';
  import { syncNow, fireEv, pollNow } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { EVENTS, hms, dia, realNow, type EvId } from '../../engine/mon';

  let ev = $state<EvId>('link-down');
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
  const now = $derived(realNow(G.S));
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Arriba eliges el equipo: el NOC, Moodle, el switch, el router o un PC del aula.</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li>La hora: <code>date</code> y <code>chronyc sources</code> en Linux; <code>show clock</code> y <code>show ntp status</code> en el switch.</li>
        <li>Registros: <code>tail /var/log/remote/sw-core.log</code> en el NOC; <code>logger</code> en Moodle.</li>
        <li>SNMP: <code>snmpget</code> y <code>snmpwalk</code> desde el NOC (o desde el PC del aula, que no debería poder).</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">En el switch y el router, para cambiar algo: <code>configure terminal</code> y al acabar <code>end</code>.</p>
    </div>
  {:else if UI.view === 'panel'}
    <div class={LOG}>
      <p class="m-0 mb-2">Arriba eliges el equipo. Cada uno tiene tres cosas que configurar: de dónde saca la <b>hora</b>, adónde manda sus <b>registros</b> y su agente <b>SNMP</b>.</p>
      <p class="m-0 mb-2">El <b>NOC</b> es distinto: es el servidor. Da la hora a los demás, recibe sus registros y les pregunta por SNMP.</p>
      <p class="m-0 text-mute text-[14px]">Abajo del todo, la configuración que sale de lo que eliges.</p>
    </div>
  {:else if UI.view === 'dash'}
    <div class={LOG}>
      <p class="m-0 mb-2">Lo que ve un programa de monitoreo (LibreNMS, Zabbix…): cada 5 minutos pregunta a cada equipo por SNMP si sigue vivo, cuánto lleva encendido y cuánto tráfico pasa.</p>
      <p class="m-0 mb-2">La gráfica sale de un <b>contador</b>: bytes recibidos desde el arranque. Restando dos lecturas y dividiendo por el tiempo sale la velocidad.</p>
      <p class="m-0 text-mute text-[14px]">Las alertas llegan de dos formas: al sondear (cada 5 minutos) o al momento, si el equipo manda un <b>trap</b>.</p>
    </div>
  {:else if UI.view === 'logs'}
    <div class={LOG}>
      <p class="m-0 mb-2">Todo lo que ha llegado al NOC por syslog, de todos los equipos. Filtra por equipo, por <b>gravedad</b> (0 es lo más grave, 7 depuración) o busca un texto.</p>
      <p class="m-0 mb-2">La primera columna es la hora que puso <b>cada equipo</b>. Si sus relojes no están de acuerdo, el orden engaña.</p>
      <p class="m-0 text-mute text-[14px]">Las líneas del incidente salen resaltadas.</p>
    </div>
  {:else}
    <div class={CTL}>
      <button class={SEND} id="mntp" onclick={() => syncNow()} disabled={G.busy}>Sincronizar (NTP)</button>
      <button class="btn sm" id="mpoll" onclick={() => pollNow()} disabled={G.busy}>Sondear (SNMP)</button>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>
    <div class={CTL}>
      <label class={LBL}>Que pase algo
        <select class="appearance-auto text-[14px] max-w-[19em]" bind:value={ev} disabled={G.busy} id="mev">
          {#each EVENTS as e (e.id)}<option value={e.id}>{e.label}</option>{/each}
        </select>
      </label>
      <button class="btn sm" id="mfire" onclick={() => fireEv(ev)} disabled={G.busy}>Provocar</button>
    </div>
    <div class={LOG} aria-live="polite">
      <div class="flex flex-wrap gap-2 items-center mb-3">
        <span class="text-[14px] whitespace-nowrap">Son las <b class="font-mono">{hms(now)}</b> del {dia(now)}</span>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => passTime(3600)} disabled={G.busy} data-time="3600">Pasar 1 hora</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => passTime(86400)} disabled={G.busy} data-time="86400">Pasar 1 día</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => passTime(604800)} disabled={G.busy} data-time="604800">Pasar 1 semana</button>
      </div>
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : p.k === 'run' ? 'border-l-bad' : 'border-l-line-2']}>{p.t}</li>
          {/each}
        </ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Sincronizar</b> enseña cómo pide cada equipo la hora. <b>Provocar</b> hace que pase algo en un equipo y verás si su registro llega al NOC. <b>Sondear</b> pregunta a todos por SNMP.</p>
      {/if}
    </div>
  {/if}
</div>
