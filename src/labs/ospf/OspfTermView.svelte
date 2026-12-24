<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf, isRt, rtPrompt } from './term.svelte';
  import { host, rt } from '../../engine/ospf';

  const h = $derived(termOf());
  const r = $derived(isRt() ? rt(G.S, h.id) : null);
  const sug = $derived.by(() => {
    if (!r) return ['ping 10.34.30.20', 'traceroute 10.34.30.20', 'traceroute 10.34.60.15', 'ping example.com', 'ip r'];
    if (r.mode === 'exec') return ['show ip ospf neighbor', 'show ip route', 'show ip ospf database', 'show ip ospf interface brief', 'debug ip ospf hello', 'conf t'];
    if (r.mode === 'config') return ['router ospf 1', `interface ${r.ifs[0].name.toLowerCase()}`, 'do show ip ospf neighbor', 'end'];
    if (r.mode === 'router') return ['network 10.34.0.0 0.0.255.255 area 0', `router-id ${r.id[1]}.${r.id[1]}.${r.id[1]}.${r.id[1]}`, 'auto-cost reference-bandwidth 1000', 'default-information originate', 'end'];
    return ['ip ospf cost 10', 'ip ospf priority 100', 'ip ospf hello-interval 5', 'no ip ospf hello-interval', 'end'];
  });
  function pick(id: string) {
    G.S.term = id;
    gev.add('term-' + id);
  }
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
      </select>
    </label>
    <code class="text-[14px] font-bold">{host(h.id)?.ip ?? r?.p?.ridNow ?? 'sin OSPF'}</code>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={r ? `Consola de ${h.name} (Cisco IOS), en modo privilegiado. Escribe ? para ver las órdenes, o conf t para configurar.` : `${h.name}. Escribe help.`} prompt={r ? rtPrompt : undefined} />
  {/key}
</div>
