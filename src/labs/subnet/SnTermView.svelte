<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, ev, rtr, seg, termNet, termPre, termRan, TERMS, sample } from './store.svelte';
  import { isIp } from '../../engine/subnet';

  const R = $derived(rtr(G.S.term));
  const sug = $derived.by(() => {
    const x = sample();
    if (G.S.term === 'dir') return [`ipcalc ${x.B} ${x.p2}`, `ipcalc ${x.B} -s ${x.sizes}`, `ipcalc ${x.ex}`, `echo ${x.halves} | aggregate`, 'ip -br a', 'ip route', `ping -c 2 ${x.wifi}`, `traceroute ${x.taller}`];
    if (G.S.term === 'core') return ['ip route', `ip route get ${x.get}`, `traceroute ${x.hole}`, `ping -c 2 ${x.aula}`, `sudo ip route add ${x.B} via 10.255.0.2`];
    if (G.S.term === 'r2') return ['ip -br a', 'ip route', `ping -c 2 ${x.wifi}`, 'traceroute 10.255.0.1'];
    return ['ip -br a', 'ip route', `ip route get ${x.hole}`, `traceroute ${x.taller}`, `sudo ip route add blackhole ${x.B}`, `ping -c 2 ${x.taller}`];
  });
  function pick(id: string) {
    G.S.term = id;
    ev('term-' + id);
  }
  const cfg = $derived(R ? R.ifs.filter((i) => isIp(i.ip)).length + ' interfaces con IP' : (() => {
    const h = seg('dir')?.host;
    return h && isIp(h.ip) ? `${h.ip}/${h.p}, gw ${h.gw || 'ninguno'}` : 'sin IP';
  })());
  const hello = $derived(
    G.S.term === 'dir'
      ? 'PC de Dirección. Calcula con ipcalc (también reparte con -s) y prueba el camino con ping y traceroute. Escribe help.'
      : `Router ${R?.name}. Mira su tabla con ip route, pregunta qué ruta gana con ip route get y cámbiala con sudo ip route add / del. Escribe help.`,
  );
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each TERMS as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
      </select>
    </label>
    <code class="text-[14px] text-ink-2" data-term-cfg>{cfg}</code>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l, n) => termPre(l, n)} onrun={(r) => termRan(r)} suggest={sug} rows={15} label={`Terminal de ${TERMS.find((t) => t.id === G.S.term)?.name ?? ''}`} {hello} />
  {/key}
</div>
