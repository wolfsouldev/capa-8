<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf, isIos, iosPrompt } from './term.svelte';
  import type { RId } from '../../engine/vpn';
  const h = $derived(termOf());
  const sug = $derived.by(() => {
    if (h.id === 'r1' || h.id === 'r2') {
      const r1 = h.id === 'r1';
      const m = G.S[h.id as RId].mode;
      if (m === 'exec') return ['show crypto ikev2 sa', 'show crypto ipsec sa', 'show logging', 'show ip route', 'show interface tunnel0', 'show running-config', `ping ${r1 ? '10.35.10.15' : '10.34.30.20'}`, 'conf t'];
      if (m === 'config') return ['interface tunnel0', `ip route ${r1 ? '10.35.0.0' : '10.34.0.0'} 255.255.0.0 Tunnel0`, 'crypto ikev2 keyring LLAVES', 'crypto ikev2 profile PERFIL', 'crypto ipsec profile default', ...(r1 ? ['ip access-list extended DE-FUERA'] : []), 'end'];
      if (m === 'tun') return ['tunnel mode ipsec ipv4', 'tunnel protection ipsec profile default', `tunnel destination ${r1 ? '198.51.100.2' : '203.0.113.2'}`, 'exit', 'end'];
      if (m === 'acl') return ['permit udp any any eq isakmp', 'permit esp any any', 'permit udp any any eq 51820', 'end'];
      return ['?', 'exit', 'end'];
    }
    if (h.id === 'vpn') return ['wg show', 'cat /etc/wireguard/wg0.conf', 'sysctl net.ipv4.ip_forward', 'sysctl -w net.ipv4.ip_forward=1', 'ip r', 'ping 10.34.99.2'];
    if (h.id === 'casa') return ['wg show', 'wg-quick up wg0', 'wg-quick down wg0', 'ip r', 'ip route get 10.34.30.20', 'ping 10.34.99.1', 'ping 10.34.30.20', 'curl http://example.com', 'tcpdump -ni eth0'];
    return ['ip r', h.id === 'sede' ? 'ping 10.34.30.20' : 'ping 10.35.10.15', h.id === 'sede' ? 'curl http://10.34.30.20' : 'ping 10.34.99.2', 'traceroute 10.35.10.15'];
  });
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink min-w-0" value={G.S.term} onchange={(e) => { G.S.term = (e.currentTarget as HTMLSelectElement).value; gev.add('term-' + G.S.term); }} data-term-pick>{#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select>
    </label>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={isIos() ? `Consola de ${h.name} (Cisco IOS), en modo privilegiado. Escribe ? para ver las órdenes, o conf t para configurar.` : `${h.name}. Escribe help.`} prompt={isIos() ? iosPrompt : undefined} />
  {/key}
</div>
