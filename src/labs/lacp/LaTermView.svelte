<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev, host, sw } from './store.svelte';
  import { termNet, termPre, termRan, terms, prompt, isCli } from './term.svelte';

  const h = $derived(host(G.S.term));
  const sug = $derived.by(() => {
    if (isCli())
      return G.cli.m === 'user'
        ? ['enable', 'show etherchannel summary']
        : G.cli.m === 'priv'
          ? ['show etherchannel summary', 'show lacp neighbor', 'show etherchannel load-balance', 'test etherchannel load-balance interface port-channel 1 ip 10.34.20.10 10.34.20.101', 'show spanning-tree', 'configure terminal']
          : G.cli.m === 'conf'
            ? ['interface range gi0/1 - 4', 'port-channel load-balance src-dst-ip', 'interface port-channel 1', 'end']
            : ['channel-group 1 mode active', 'lacp rate fast', 'no channel-group', 'shutdown', 'no shutdown', 'end'];
    if (h?.bond) return ['cat /proc/net/bonding/bond0', 'ip -br link', `iperf3 -c ${G.S.hosts.find((x) => x.bond && x.id !== h.id)?.ip ?? '10.34.20.20'} -P 4`, 'ip link set bond0 type bond xmit_hash_policy layer3+4'];
    return ['ping -c 4 10.34.20.10', 'iperf3 -c 10.34.20.10 -R', 'ip a'];
  });
  function pick(id: string) {
    G.S.term = id;
    G.cli = { m: 'user', ifs: [], po: 0 };
    gev.add('term-' + id);
  }
  const what = $derived(isCli() ? `CLI de ${sw(G.S.term)?.name}` : `Terminal de ${h?.name ?? 'pc'}`);
  const hello = $derived(isCli() ? 'La consola del switch. Empieza con enable y show etherchannel summary. Escribe ? para ver las órdenes.' : h?.bond ? 'Linux con un bond de dos tarjetas. Mira cat /proc/net/bonding/bond0 y mide con iperf3. Escribe help.' : 'Prueba ping e iperf3 contra los servidores. Escribe help.');
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each terms() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
      </select>
    </label>
    {#if h}<span class="text-[14px] text-ink-2"><code class="text-[14.5px] font-bold">{h.ip}/24</code></span>{/if}
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={what} {hello} prompt={isCli() ? prompt : undefined} />
  {/key}
</div>
