<script lang="ts">
  import { G, gev, D, clockTxt } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { ntpSrc, whyLost, SEV, NOC_IP, POOL_IP, hms, realNow } from '../../engine/mon';

  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  const d = $derived(G.S.devs.find((x) => x.id === G.sel));
  function open() {
    if (!d) return;
    G.pdev = d.id;
    UI.view = 'panel';
    gev.add('open-panel');
  }
  const ABOUT: Record<string, string> = {
    'r-borde': 'Une el campus con Internet y hace de firewall. Su reloj lo pone a mano el que lo instaló, hace 41 días.',
    'sw-core': 'Todos los equipos cuelgan de él. Es el que más registros escribe: cada cable que se conecta o se suelta.',
    noc: 'La sala de monitoreo: chrony da la hora al campus, rsyslog recoge los registros de todos y el gestor SNMP pregunta a cada equipo cómo está.',
    moodle: 'El servidor de Moodle. Linux, con chrony, rsyslog y el agente snmpd.',
    ap: 'Un punto de acceso barato: su reloj no tiene pila. Cada vez que se va la luz, arranca creyendo que es el 1 de enero de 2000.',
  };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if d}
    {@const c = clockTxt(d)}
    {@const s = ntpSrc(G.S, d)}
    {@const lost = d.id === 'noc' ? null : whyLost(G.S, d)}
    <h3 class={H3}>{d.name}</h3>
    <p class="m-0 text-ink-2">{ABOUT[d.id]}</p>
    <dl class={DL}>
      <dt class="text-mute">IP</dt><dd class="m-0 font-mono">{d.ip}</dd>
      <dt class="text-mute">Su hora</dt><dd class={['m-0 font-mono font-bold', d.sync.ok ? 'text-ok-ink' : 'text-bad-ink']}>{c.t}{c.d ? ` (${c.d})` : ''}</dd>
      <dt class="text-mute">Desfase</dt><dd class="m-0">{c.off}</dd>
      <dt class="text-mute">NTP</dt><dd class="m-0">{s.ok ? `de ${d.ntp === POOL_IP ? 'pool.ntp.org' : d.ntp}, stratum ${d.sync.st}` : s.why}</dd>
      {#if d.id !== 'noc'}
        <dt class="text-mute">Registros</dt><dd class="m-0">{lost ?? `al NOC, hasta «${SEV[d.log.level]}»`}</dd>
        <dt class="text-mute">SNMP</dt><dd class="m-0">{d.snmp.on ? `${d.snmp.ver}${d.snmp.ver === 'v2c' ? `, community «${d.snmp.ro}»${d.snmp.rw ? ` y de escritura «${d.snmp.rw}»` : ''}` : `, usuario ${d.snmp.user}`}${d.snmp.acl ? `, solo ${d.snmp.acl}` : ', contesta a cualquiera'}${d.snmp.trap === NOC_IP ? ', traps al NOC' : ''}` : 'apagado'}</dd>
      {/if}
    </dl>
    <button class="btn whitespace-nowrap" onclick={open} data-open-panel>Configurar {d.sysName}</button>
  {:else if G.sel === 'pool'}
    <h3 class={H3}>pool.ntp.org</h3>
    <p class="m-0 text-ink-2">Miles de servidores de hora voluntarios en todo el mundo. Los de stratum 1 tienen un reloj atómico o un receptor GPS al lado; estos de stratum 2 se sincronizan con ellos. Ahora marcan las <b class="font-mono">{hms(realNow(G.S))}</b>.</p>
    <p class="m-0 text-[14px] text-ink-2">Lo normal es que solo un equipo de la red (aquí, el NOC) les pregunte, y que el resto le pregunte a él.</p>
  {:else if G.sel === 'pc'}
    <h3 class={H3}>PC del aula</h3>
    <p class="m-0 text-ink-2">Un ordenador cualquiera de un aula, en <code>10.34.20.57</code>. Si los equipos de red contestan por SNMP a cualquiera con la community <code>public</code>, desde aquí se puede leer su configuración. Y si tienen <code>private</code> de escritura, cambiarla.</p>
  {:else}
    <p class="m-0 text-ink-2">Pulsa un equipo del mapa para ver su hora y cómo está configurado.</p>
  {/if}
</div>
