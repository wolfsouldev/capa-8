<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev, host, sw } from './store.svelte';
  import { termNet, termPre, termRan, terms, prompt, isCli } from './term.svelte';
  import { UI } from '../shell/ui.svelte';

  const h = $derived(host(G.S.term));
  const sug = $derived.by(() => {
    if (isCli())
      return G.cli.m === 'user'
        ? ['enable', 'show spanning-tree']
        : G.cli.m === 'priv'
          ? ['show spanning-tree', 'show spanning-tree summary', 'show interfaces status', 'show mac address-table', 'configure terminal']
          : G.cli.m === 'conf'
            ? ['spanning-tree mode rapid-pvst', 'spanning-tree vlan 1 root primary', 'interface gi0/5', 'interface range gi0/5-8', 'end']
            : ['spanning-tree portfast', 'spanning-tree bpduguard enable', 'shutdown', 'no shutdown', 'exit'];
    const srv = G.S.hosts.find((x) => x.kind === 'server' && x.id !== h?.id);
    const other = G.S.hosts.find((x) => x.kind !== 'server' && x.id !== h?.id);
    return [srv ? `ping -c 4 ${srv.ip}` : '', other ? `ping -c 4 ${other.ip}` : '', 'ip a'].filter(Boolean);
  });
  function pick(id: string) {
    G.S.term = id;
    G.cli = { m: 'user', ifs: [] };
    gev.add('term-' + id);
  }
  const what = $derived(isCli() ? `CLI de ${sw(G.S.term)?.name}` : `Terminal de ${h?.name ?? 'pc'}`);
  const hello = $derived(isCli() ? 'La consola del switch. Empieza con enable y show spanning-tree. Escribe ? para ver las órdenes.' : 'Prueba ping contra el servidor y los otros PC. Escribe help.');
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    {#if UI.mode === 'libre'}
      <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
        <select class="appearance-auto" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
          {#each terms() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
        </select>
      </label>
    {:else}<b>{what}</b>{/if}
    {#if h}<span class="text-[14px] text-ink-2"><code class="text-[14.5px] font-bold">{h.ip}/24</code></span>{/if}
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={what} {hello} prompt={isCli() ? prompt : undefined} />
  {/key}
</div>
