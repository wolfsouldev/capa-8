<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, terms, termOf } from './term.svelte';
  import { ct, IMGS } from '../../engine/dk';
  const h = $derived(termOf());
  const c = $derived(ct(G.S, h.id));
  const first = $derived(G.S.cts.find((x) => x.id === 'web') ?? G.S.cts[0]);
  const sug = $derived.by(() => {
    if (h.id === 'pc') return ['curl http://10.34.30.20:8080', 'ping 10.34.30.20', 'nc -zv 10.34.30.20 5432', 'ip route'];
    if (c) return ['ip a', 'ip route', 'cat /etc/resolv.conf', ...G.S.cts.filter((x) => x !== c).slice(0, 2).flatMap((x) => [`ping ${x.id}`, ...(IMGS[x.img].port ? [`nc -zv ${x.id} ${IMGS[x.img].port}`] : [])]), 'ping 1.1.1.1'];
    return ['docker ps -a', 'docker network ls', ...(first ? [`docker inspect ${first.id}`, `docker logs ${first.id}`] : []), 'ip -br a', 'ss -ltnp', 'iptables -t nat -S', 'ufw status', 'docker compose up -d'];
  });
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
    <select class="appearance-auto text-[15px] font-semibold text-ink min-w-0" value={h.id} onchange={(e) => { G.S.term = e.currentTarget.value; gev.add('term-' + G.S.term); }} data-term-pick>{#each terms() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select>
  </label>
  {#key h.id}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={c ? `Dentro de ${c.id}, como con «docker exec -it ${c.id} sh». Escribe help.` : h.id === 'pc' ? 'Tu PC, en un aula. Escribe help.' : 'El servidor con Docker, como administrador. Escribe help.'} />
  {/key}
</div>
