<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, ev, node, termNet, termPre, termRan } from './store.svelte';
  import { UI } from '../shell/ui.svelte';

  const h = $derived(node(G.S.term));
  const win = $derived(h?.os === 'windows');
  const sug = $derived.by(() => {
    if (!h) return [];
    if (h.srv) return ['dig @localhost intranet.escuela.lab', 'cat /etc/bind/db.escuela.lab', 'sudo journalctl -u named', 'sudo rndc dumpdb -cache', 'cat /var/cache/bind/named_dump.db', 'sudo rndc flush', 'named-checkzone escuela.lab /etc/bind/db.escuela.lab', 'systemctl status named'];
    if (win) return ['nslookup intranet.escuela.lab', 'ping intranet.escuela.lab', 'ipconfig /displaydns', 'ipconfig /flushdns', 'ipconfig /all', 'nslookup -type=MX umcc.cu', 'type C:\\Windows\\System32\\drivers\\etc\\hosts'];
    return ['cat /etc/resolv.conf', 'dig intranet.escuela.lab', 'dig www.umcc.cu', 'dig +short umcc.cu MX', 'dig +trace www.umcc.cu', 'dig -x 192.168.10.20', 'nslookup www.example.com', 'host intranet', 'getent hosts intranet', 'ping -c 2 intranet', 'cat /etc/hosts'];
  });
  const pickable = $derived(G.S.sc.nodes.filter((x) => x.net === 'lan'));
  function pickTerm(id: string) {
    G.S.term = id;
    if (!node(id)?.srv) G.cli = id;
    ev('term-' + id);
  }
  const hello = $derived(
    h?.srv
      ? 'Este es el servidor DNS (BIND). Mira sus zonas, su caché y el registro de consultas. Escribe help.'
      : win
        ? 'Este equipo es Windows: nslookup, ping e ipconfig /displaydns. Escribe help.'
        : 'Pregunta al DNS con dig, nslookup o host, o resuelve como el sistema con ping y getent. Escribe help o pulsa una sugerencia.',
  );
</script>

<!-- el select lleva una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    {#if UI.mode === 'libre'}
      <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
        <select class="appearance-auto" value={G.S.term} onchange={(e) => pickTerm((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
          {#each pickable as x (x.id)}<option value={x.id}>{x.name} ({x.os === 'windows' ? 'Windows' : 'Linux'})</option>{/each}
        </select>
      </label>
    {:else}<b>Terminal de {h?.name ?? 'pc'}</b>{/if}
    <span class="flex flex-wrap gap-x-3 gap-y-1 items-baseline text-[14px] text-ink-2" data-term-cfg>
      <code class="text-[14.5px] font-bold">{h?.ip}/24</code>
      <span>DNS: <code class="font-bold">{h?.ns.join(', ') || 'ninguno'}</code></span>
      {#if h?.search}<span>busca en <code>{h.search}</code></span>{/if}
      {#if h?.hosts.length}<span class="text-warn-ink font-semibold">hosts con {h.hosts.length} entrada{h.hosts.length > 1 ? 's' : ''}</span>{/if}
    </span>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l, n) => termPre(l, n)} onrun={(r) => termRan(r)} suggest={sug} rows={15} {win} label={`Terminal de ${h?.name ?? 'pc'}${win ? ' (Windows)' : ''}`} {hello} />
  {/key}
</div>
