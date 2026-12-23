<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf, isIos, iosPrompt, resetMode } from './term.svelte';

  const sug = $derived.by(() => {
    switch (G.S.term) {
      case 'moodle':
        return ['date', 'chronyc tracking', 'logger -p auth.err "prueba desde Moodle"', 'tail /var/log/syslog', 'cat /etc/rsyslog.d/90-remoto.conf'];
      case 'sw-core':
      case 'r-borde':
        return ['show clock', 'show ntp status', 'show logging', 'show snmp', 'show running-config', 'configure terminal', 'ntp server 10.34.0.10', 'logging host 10.34.0.10', 'end'];
      case 'pc':
        return ['snmpwalk -v2c -c public 10.34.0.2', 'snmpget -v2c -c public 10.34.0.1 sysDescr.0', 'snmpset -v2c -c private 10.34.0.2 sysName.0 s pwned', 'snmpset -v2c -c private 10.34.0.2 ifAdminStatus.24 i 2'];
      default:
        return ['date', 'chronyc sources', 'chronyc tracking', 'chronyc clients', 'snmpget -v2c -c public 10.34.0.2 sysUpTime.0', 'snmpwalk -v2c -c public 10.34.0.2 ifDescr', 'tail /var/log/remote/sw-core.log', 'tcpdump port 514', 'ss -ulnp'];
    }
  });
  function pick(id: string) {
    resetMode();
    G.S.term = id;
    gev.add('term-' + id);
  }
  const h = $derived(termOf());
  const HELLO: Record<string, string> = {
    noc: 'El servidor de monitoreo: chrony (NTP), rsyslog (recibe los registros) y las herramientas SNMP. Escribe help.',
    moodle: 'El servidor de Moodle (Debian). Escribe help.',
    'sw-core': 'Switch central, CLI tipo Cisco IOS. show para mirar; configure terminal para cambiar. Escribe help.',
    'r-borde': 'Router de borde (también hace de firewall), CLI tipo Cisco IOS. Escribe help.',
    pc: 'Un PC de un aula cualquiera, en la red del campus. ¿Qué puede averiguar (o cambiar) por SNMP? Escribe help.',
  };
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
      </select>
    </label>
    <code class="text-[14.5px] font-bold">{h.ip}</code>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={HELLO[h.id]} prompt={isIos() ? iosPrompt : undefined} />
  {/key}
</div>
