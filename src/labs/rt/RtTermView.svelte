<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, terms, prompt, isCli, cur } from './term.svelte';

  const n = $derived(cur());
  /** en configuración, las rutas típicas de cada router */
  const CONF: Record<string, string[]> = {
    docentes: ['ip route 0.0.0.0 0.0.0.0 10.34.255.1'],
    labs: ['ip route 0.0.0.0 0.0.0.0 10.34.255.5'],
    nucleo: ['ip route 10.34.10.0 255.255.255.0 10.34.255.2', 'ip route 10.34.20.0 255.255.254.0 10.34.255.6', 'ip route 0.0.0.0 0.0.0.0 10.34.255.10'],
    borde: ['ip route 10.34.0.0 255.255.0.0 10.34.255.9', 'ip route 0.0.0.0 0.0.0.0 198.51.100.1'],
  };
  const sug = $derived.by(() => {
    if (isCli())
      return G.cli.m === 'user'
        ? ['enable', 'show ip route']
        : G.cli.m === 'priv'
          ? ['show ip route', 'show ip route 10.34.21.10', 'show ip interface brief', 'ping 10.34.1.10', 'traceroute 203.0.113.80', 'configure terminal']
          : G.cli.m === 'conf'
            ? [...(CONF[n.id] ?? []), 'do show ip route', 'do show running-config | include ip route', 'interface g0/1', 'end']
            : ['shutdown', 'no shutdown', 'exit', 'end'];
    return ['ping -c 4 10.34.1.10', 'traceroute 203.0.113.80', 'ip route', 'ip a'];
  });
  function pick(id: string) {
    G.S.term = id;
    G.cli = { m: 'user', ifc: '' };
    gev.add('term-' + id);
  }
  const what = $derived(isCli() ? `CLI de ${n.name}` : `Terminal de ${n.name}`);
  const hello = $derived(isCli() ? 'La consola del router. Empieza con enable y show ip route. Escribe ? para ver las órdenes.' : 'Prueba ping y traceroute hacia los otros equipos y hacia 203.0.113.80 (Internet). Escribe help.');
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each terms() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
      </select>
    </label>
    {#if !isCli()}<span class="text-[14px] text-ink-2"><code class="text-[14.5px] font-bold">{n.ifs[0]?.ip}/24</code></span>{/if}
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={what} {hello} prompt={isCli() ? prompt : undefined} />
  {/key}
</div>
