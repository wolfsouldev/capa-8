<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { ev, G } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf } from './term.svelte';
  const h = $derived(termOf());
  const sug = $derived(h.id === 'ana' || h.id === 'luis' ? ['curl -v https://notas.umcc.lab/', 'ping -c 4 10.34.30.10', 'ping -M do -s 1472 10.34.30.10', 'traceroute 10.34.30.10', 'mtr -r 10.34.30.10', 'dig notas.umcc.lab', 'tcpdump -ni eth0 port 443', 'ip neigh', 'ethtool eth0'] : h.id === 'srv' ? ['systemctl status nginx', 'ss -tln', 'tcpdump -ni eth0 port 443', 'traceroute 10.34.10.21', 'journalctl -u notas'] : ['ip route', 'ip a', 'iptables -S', 'tcpdump -ni any port 443', 'tcpdump -ni any greater 1400']);
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <label class="flex gap-2 items-center text-mute text-[14px]">Estás en
    <select class="appearance-auto text-[15px] font-semibold text-ink min-w-0" value={h.id} onchange={(e) => { G.S.term = e.currentTarget.value; ev('term-' + G.S.term); }} data-term-pick>{#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select>
  </label>
  {#key h.id}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={sug} rows={16} label={`Terminal de ${h.name}`.replace('de el ', 'del ')} hello={`Estás en ${h.name}. Escribe help.`} />
  {/key}
</div>
