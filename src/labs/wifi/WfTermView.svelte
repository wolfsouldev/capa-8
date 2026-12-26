<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf, isIos, iosPrompt } from './term.svelte';
  const h = $derived(termOf());
  const sug = $derived.by(() => {
    if (h.id === 'sw1') {
      const m = G.S.mode.split(':')[0];
      if (m === 'exec') return ['show interfaces trunk', 'show vlan brief', 'show power inline', 'show mac address-table', 'show running-config', 'conf t'];
      if (m === 'config') return ['interface g1/0/1', 'interface g1/0/2', 'interface g1/0/3', 'vlan 40', 'end'];
      if (m === 'if') return ['switchport trunk allowed vlan add 40', 'switchport trunk native vlan 90', 'exit', 'end'];
      return ['name Visitas', 'exit', 'end'];
    }
    if (h.id === 'radius') return ['cat clients.conf', 'cat users', 'radtest ana Bellamar-7 127.0.0.1 0 testing123', 'tail radius.log'];
    return ['nmcli dev wifi', 'iw dev wlan0 link', 'iw dev wlan0 scan', 'ip a', 'ping 10.34.30.20', 'curl http://example.com', 'iperf3 -c 10.34.30.20'];
  });
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
    <select class="appearance-auto text-[15px] font-semibold text-ink min-w-0" value={G.S.term} onchange={(e) => { G.S.term = e.currentTarget.value; gev.add('term-' + G.S.term); }} data-term-pick>{#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select>
  </label>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={isIos() ? 'Consola de SW1 (Cisco IOS), en modo privilegiado. Escribe ? para ver las órdenes, o conf t para configurar.' : `${h.name}. Escribe help.`} prompt={isIos() ? iosPrompt : undefined} />
  {/key}
</div>
