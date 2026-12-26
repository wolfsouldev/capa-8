<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf, isIos, iosPrompt } from './term.svelte';
  const h = $derived(termOf());
  const sug = $derived.by(() => {
    if (h.id === 'sw1') {
      const m = G.S.mode.split(':')[0];
      if (m === 'exec') return ['show interfaces trunk', 'show interfaces status', 'show etherchannel summary', 'show running-config', 'conf t'];
      if (m === 'config') return ['interface range g1/0/1-2', 'interface range g1/0/3-4', 'interface g1/0/1', 'interface g1/0/3', 'end'];
      return ['switchport mode trunk', 'switchport trunk allowed vlan add 40', 'switchport trunk native vlan 99', 'channel-group 1 mode active', 'end'];
    }
    if (h.id === 'web') return ['ip a', 'ip route', 'ping 10.34.30.101', 'nc -zv 10.34.30.101 3306', 'ping 10.34.30.1'];
    const id = G.S.vms.find((v) => v.node === h.id)?.id ?? 100;
    return ['qm list', `qm config ${id}`, 'ip -br a', 'bridge vlan show', 'cat /etc/network/interfaces', 'tcpdump -eni eno1', 'cat /proc/net/bonding/bond0', 'pvecm status'];
  });
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
    <select class="appearance-auto text-[15px] font-semibold text-ink min-w-0" value={G.S.term} onchange={(e) => { G.S.term = e.currentTarget.value; gev.add('term-' + G.S.term); }} data-term-pick>{#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select>
  </label>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={isIos() ? 'Consola de SW1 (Cisco IOS), en modo privilegiado. Escribe ? para ver las órdenes, o conf t para configurar.' : h.id === 'web' ? 'Dentro de la máquina web. Escribe help.' : `Consola de ${h.name}, con Proxmox VE. Escribe help.`} prompt={isIos() ? iosPrompt : undefined} />
  {/key}
</div>
