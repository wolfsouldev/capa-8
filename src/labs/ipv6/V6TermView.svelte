<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf, isIos, iosPrompt } from './term.svelte';
  import { host, mainIp } from '../../engine/v6';
  const h = $derived(termOf());
  const sug = $derived.by(() => {
    const m = G.S.mode;
    if (h.id === 'sw1') return G.S.swMode === 'exec' ? ['show ipv6 nd raguard', 'show interfaces status', 'conf t'] : G.S.swMode === 'config' ? ['interface fa0/3', 'interface gi0/1', 'end'] : ['ipv6 nd raguard', 'no ipv6 nd raguard', 'end'];
    if (h.id === 'r1') {
      if (m === 'exec') return ['show ipv6 interface brief', 'show ipv6 interface g0/0', 'show ipv6 route', 'show ipv6 neighbors', 'show ipv6 access-list', 'show running-config', 'conf t'];
      if (m === 'config') return ['ipv6 unicast-routing', 'interface g0/0', 'ipv6 route ::/0 2001:db8:ffff:1::1', 'ipv6 access-list DE-FUERA', 'do show ipv6 route', 'end'];
      if (m.startsWith('if:')) return ['ipv6 address 2001:db8:34:10::1/64', 'ipv6 address fe80::1 link-local', 'ipv6 nd ra dns server 2001:db8:34:30::53', 'exit', 'end'];
      if (m.startsWith('pool:')) return ['address prefix 2001:db8:34:10::/64', 'dns-server 2001:db8:34:30::53', 'end'];
      return ['permit tcp any any established', 'permit icmp any any packet-too-big', 'permit tcp any host 2001:db8:34:30::20 eq 443', 'end'];
    }
    if (h.id === 'casa') return ['ping 2001:db8:34:30::20', 'curl https://moodle.umcc.cu', 'ssh 2001:db8:34:10:5054:ff:fe12:3410', 'ip -6 a'];
    return ['ip -6 a', 'ip -6 r', 'ip -6 neigh', 'ping fe80::1%eth0', 'ping 2001:db8:34:30::20', 'dig AAAA example.com', 'curl https://example.com', 'rdisc6 eth0'];
  });
  function pick(id: string) {
    G.S.term = id;
    gev.add('term-' + id);
  }
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink min-w-0" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>{#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select>
    </label>
    {#if host(h.id)}<code class="text-[13.5px] font-bold [overflow-wrap:anywhere]">{mainIp(G.S, h.id) ?? 'sin dirección global'}</code>{/if}
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={isIos() ? `Consola de ${h.name} (Cisco IOS), en modo privilegiado. Escribe ? para ver las órdenes, o conf t para configurar.` : `${h.name}. Escribe help.`} prompt={isIos() ? iosPrompt : undefined} />
  {/key}
</div>
