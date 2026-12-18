<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, ev, host, termNet, termPre, termRan, sockets } from './store.svelte';

  const h = $derived(host(G.S.term));
  const win = $derived(h?.os === 'windows');
  const sug = $derived.by(() => {
    if (!h) return [];
    if (h.id === 'srv') return ['sudo ss -tulpn', 'ss -tan', 'sudo systemctl status nginx', 'sudo ufw status numbered', 'nc -zv 127.0.0.1 3306', 'nc -l 9000', 'sudo tail /var/log/ufw.log', 'grep -w 3306 /etc/services'];
    if (win) return ['netstat -an', 'netstat -ano', 'curl -v http://192.168.10.20', 'netstat -an | findstr 80', 'ping 192.168.10.20'];
    return ['ss -tln', 'nc -zv 192.168.10.20 22', 'nc -zv 192.168.10.20 3306', 'curl -v http://192.168.10.20', 'ss -tan', 'telnet 192.168.10.20 22', 'nmap 192.168.10.20', 'dig @192.168.10.20 escuela.lab', 'dig +tcp @192.168.10.20 escuela.lab', 'cat /proc/sys/net/ipv4/ip_local_port_range'];
  });
  function pickTerm(id: string) {
    G.S.term = id;
    ev('term-' + id);
  }
  const hello = $derived(
    h?.id === 'srv'
      ? 'Este es el Servidor. Mira qué escucha (sudo ss -tulpn), maneja servicios con systemctl y el cortafuegos con ufw. Escribe help.'
      : win
        ? 'Este equipo es Windows: netstat -ano para ver puertos y conexiones, y curl para probar una web. Escribe help.'
        : 'Prueba puertos con nc, curl, telnet o nmap, y mira los sockets de este equipo con ss. Escribe help o pulsa una sugerencia.',
  );
  const nListen = $derived(h ? sockets(G.S.sc, h.id).filter((s) => s.st === 'LISTEN' || s.st === 'UNCONN').length : 0);
</script>

<!-- el select lleva una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto" value={G.S.term} onchange={(e) => pickTerm((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each G.S.sc.hosts as x (x.id)}<option value={x.id}>{x.name} ({x.os === 'windows' ? 'Windows' : 'Linux'})</option>{/each}
      </select>
    </label>
    <span class="flex flex-wrap gap-x-3 gap-y-1 items-baseline text-[14px] text-ink-2" data-term-cfg>
      <code class="text-[14.5px] font-bold">{h?.ip}/24</code>
      <span>{nListen} socket{nListen === 1 ? '' : 's'} en escucha</span>
      {#if h?.id === 'srv'}<span>cortafuegos <b class={h.fw.on ? 'text-warn-ink' : ''}>{h.fw.on ? 'activo' : 'inactivo'}</b></span>{/if}
    </span>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l, n) => termPre(l, n)} onrun={(r) => termRan(r)} suggest={sug} rows={15} {win} label={`Terminal de ${h?.name ?? 'pc'}${win ? ' (Windows)' : ''}`} {hello} />
  {/key}
</div>
