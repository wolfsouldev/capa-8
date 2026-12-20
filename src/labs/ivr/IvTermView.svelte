<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev, host, nameOf, FW, SW } from './store.svelte';
  import { termNet, termPre, termRan, terms, prompt, isCli, isRtr } from './term.svelte';
  import { UI } from '../shell/ui.svelte';

  const h = $derived(host(G.S.term));
  const sug = $derived.by(() => {
    if (isCli()) return G.cli.m === 'user' ? ['enable', 'show vlan brief'] : G.cli.m === 'priv' ? ['configure terminal', 'show ip interface brief', 'show interfaces trunk', 'show ip route'] : G.cli.m === 'conf' ? ['interface vlan 10', 'ip routing', 'end'] : ['ip address 10.34.10.1 255.255.255.0', 'no shutdown', 'exit'];
    if (isRtr()) return ['cat /proc/net/vlan/config', 'ip -br a', 'ip -d link show eth0.10', 'ip route', 'sysctl net.ipv4.ip_forward'];
    const far = G.S.hosts.find((x) => x.id !== h?.id && x.kind === 'pc' && x.ip.split('.')[2] !== h?.ip.split('.')[2]);
    const s = ['ip route'];
    if (h?.gw) s.push(`ping -c 2 ${h.gw}`);
    if (far) s.push(`ping -c 2 ${far.ip}`, `traceroute ${far.ip}`);
    if (G.S.hosts.some((x) => x.id === 'pve50') && h?.id !== 'pve50') s.push('nc -zv 10.34.9.50 8006');
    return s;
  });
  function pick(id: string) {
    G.S.term = id;
    if (id === SW) G.cli = { m: 'user', ifc: '' };
    gev.add('term-' + id);
  }
  const what = $derived(isCli() ? 'CLI del switch' : isRtr() ? 'Terminal del router (root)' : `Terminal de ${h?.name ?? 'pc'}`);
  const hello = $derived(
    isCli()
      ? 'La consola del switch. Empieza con enable y luego configure terminal. Escribe ? para ver las órdenes.'
      : isRtr()
        ? 'El router es un Linux. Aquí creas las subinterfaces a mano con ip link. Escribe help.'
        : 'Prueba ping, traceroute y nc -zv contra equipos de otras VLAN. Escribe help.',
  );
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
    {#if h}<span class="text-[14px] text-ink-2" data-term-cfg><code class="text-[14.5px] font-bold">{h.ip}/{h.prefix}</code> {h.gw ? `gateway ${h.gw}` : 'sin gateway'}</span>{/if}
    {#if G.S.term === FW}<span class="text-[14px] text-ink-2">{nameOf(FW)}</span>{/if}
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={what} {hello} prompt={isCli() ? prompt : isRtr() ? () => 'root@router:~#' : undefined} />
  {/key}
</div>
