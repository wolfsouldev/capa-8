<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev, node, termNet, termPre, termRan, SRV_IP } from './store.svelte';
  import { UI } from '../shell/ui.svelte';

  const h = $derived(node(G.S.term));
  const win = $derived(h?.os === 'windows');
  const sug = $derived.by(() => {
    if (!h) return [];
    if (h.srv) return ['sudo journalctl -u isc-dhcp-server', 'dhcp-lease-list', 'systemctl status isc-dhcp-server', 'cat /var/lib/dhcp/dhcpd.leases'];
    if (win) return ['ipconfig', 'ipconfig /all', 'ipconfig /release', 'ipconfig /renew', `ping ${h.gw ?? SRV_IP}`];
    return ['sudo dhclient -v', 'ip a', 'ip route', 'cat /etc/resolv.conf', 'cat /var/lib/dhcp/dhclient.leases', 'sudo dhclient -r -v', `ping -c 2 ${h.gw ?? SRV_IP}`];
  });
  const pickable = $derived(G.S.sc.hosts.filter((x) => x.os !== 'net'));
  function pickTerm(id: string) {
    G.S.term = id;
    G.cli = node(id)?.srv ? G.cli : id;
    gev.add('term-' + id);
  }
</script>

<!-- el select lleva una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    {#if UI.mode === 'libre'}
      <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
        <select class="appearance-auto" value={G.S.term} onchange={(e) => pickTerm((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
          {#each pickable as x (x.id)}<option value={x.id}>{x.name} ({x.os === 'windows' ? 'Windows' : 'Linux'})</option>{/each}
        </select>
      </label>
    {:else}<b>Terminal de {h?.name ?? 'pc'}</b>{/if}
    <span class="flex flex-wrap gap-x-3 gap-y-1 items-baseline text-[14px] text-ink-2" data-term-cfg>
      <code class="text-[14.5px] font-bold">{h?.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</code>
      <span>{h?.srv ? 'IP fija: es el servidor' : h?.mode === 'static' ? 'IP fija' : h?.lease ? `por DHCP, de ${h.lease.server}` : h?.apipa ? 'APIPA' : 'sin concesión'}</span>
    </span>
  </div>
  {#key G.S.term}
    <Terminal
      net={termNet}
      pre={(l) => termPre(l)}
      onrun={(r) => termRan(r)}
      suggest={sug}
      rows={15}
      {win}
      label={`Terminal de ${h?.name ?? 'pc'}${win ? ' (Windows)' : ''}`}
      hello={h?.srv ? 'Este es el servidor DHCP. Mira su registro y sus concesiones, o para y arranca el servicio. Escribe help.' : win ? 'Este equipo es Windows: aquí se usa ipconfig. Prueba ipconfig /all, /release y /renew. Escribe help.' : 'Pide IP con sudo dhclient -v y mira el DORA en directo. Escribe help o pulsa una sugerencia.'}
    />
  {/key}
</div>
