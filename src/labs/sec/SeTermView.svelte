<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { iosPrompt, isIos, termNet, termPre, termRan, TERMS, termOf } from './term.svelte';
  const h = $derived(termOf());
  const sug = $derived.by(() => {
    if (!isIos()) return ['ip a', 'ip neigh', 'ip route', 'ping 10.34.10.1', 'traceroute 10.34.30.10', 'dhclient'];
    const m = G.S.mode;
    if (m === 'exec') return ['show interfaces status', 'show port-security', 'show mac address-table', 'show ip dhcp snooping binding', 'show logging', 'show running-config', 'conf t'];
    if (m === 'config') return ['interface range g1/0/1-6', 'interface g1/0/24', 'ip dhcp snooping', 'ip dhcp snooping vlan 10,20', 'ip arp inspection vlan 10', 'arp access-list FIJAS', 'end'];
    if (m === 'arp') return ['permit ip host 10.34.10.9 mac host 0021.b7aa.0009', 'end'];
    if (m === 'if:up') return ['ip dhcp snooping trust', 'ip arp inspection trust', 'switchport trunk native vlan 998', 'end'];
    return ['switchport mode access', 'switchport port-security', 'switchport port-security maximum 2', 'spanning-tree bpduguard enable', 'ip verify source', 'shutdown', 'no shutdown', 'end'];
  });
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
    <select class="appearance-auto text-[15px] font-semibold text-ink min-w-0" value={h.id} onchange={(e) => { G.S.term = e.currentTarget.value; gev.add('term-' + G.S.term); }} data-term-pick>{#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select>
  </label>
  {#key h.id}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={sug} rows={16} label={`Terminal de ${h.name}`.replace('de El ', 'del ')} prompt={isIos() ? iosPrompt : undefined} hello={isIos() ? 'Consola de SW1 (Cisco IOS), en modo privilegiado. Escribe ? para ver las órdenes, o conf t para configurar.' : `${h.name}, en un aula. Escribe help.`} />
  {/key}
</div>
