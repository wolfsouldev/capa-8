<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev, host } from './store.svelte';
  import { termNet, termPre, termRan, terms, prompt, isCli } from './term.svelte';

  const sug = $derived.by(() => {
    if (isCli())
      return G.cli.m === 'user'
        ? ['enable', 'show ip nat translations']
        : G.cli.m === 'priv'
          ? ['show ip nat translations', 'show ip nat statistics', 'show running-config | include nat', 'show access-lists', 'debug ip nat', 'clear ip nat translation *', 'configure terminal']
          : G.cli.m === 'conf'
            ? ['interface g0/2', 'access-list 1 permit 10.34.0.0 0.0.255.255', 'ip nat inside source list 1 interface g0/2 overload', 'ip nat inside source static tcp 10.34.1.10 443 198.51.100.2 443', 'do show ip nat translations', 'end']
            : ['ip nat inside', 'ip nat outside', 'no ip nat inside', 'exit'];
    if (G.S.term === 'casa') return ['curl https://198.51.100.2', 'nc -vz 198.51.100.2 443', 'ssh -p 2222 root@198.51.100.2', 'nc -vz 198.51.100.2 3306', 'ping 198.51.100.2'];
    return ['curl ifconfig.me', 'curl https://203.0.113.80', 'dig @203.0.113.53 umcc.cu', 'ping 203.0.113.80', 'ip a'];
  });
  function pick(id: string) {
    G.S.term = id;
    G.cli = { m: 'user', ifc: '' };
    gev.add('term-' + id);
  }
  const h = $derived(host(G.S.term));
  const what = $derived(isCli() ? 'CLI de R-Borde' : `Terminal de ${h?.name ?? ''}`);
  const hello = $derived(isCli() ? 'La consola del router de borde. Empieza con enable y show ip nat translations. Escribe ? para ver las órdenes.' : G.S.term === 'casa' ? 'Estás en casa, fuera del campus. Prueba a entrar en Moodle por la IP pública 198.51.100.2. Escribe help.' : 'Un equipo del campus. Prueba curl ifconfig.me: te dice con qué IP te ve Internet. Escribe help.');
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each terms() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
      </select>
    </label>
    {#if !isCli() && h}<code class="text-[14.5px] font-bold">{h.ip}</code>{/if}
    {#if isCli() && G.debug}<span class="text-[13px] font-semibold text-warn-ink">debug ip nat activo</span>{/if}
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={what} {hello} prompt={isCli() ? prompt : undefined} />
  {/key}
</div>
