<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf } from './term.svelte';

  const sug = $derived.by(() => {
    switch (G.S.term) {
      case 'espia':
        return ['tcpdump -i wlan0 -A', 'tcpdump port 80', 'tcpdump port 443', 'tcpdump port 53'];
      case 'proxy':
        return ['nginx -T', 'certbot certificates', 'certbot --nginx -d moodle.umcc.cu -d notas.umcc.cu', 'certbot renew', 'tail /var/log/nginx/error.log', 'tail /var/log/nginx/access.log', 'curl http://10.34.1.10:8080/'];
      case 'moodle':
      case 'notas':
        return [`systemctl status ${G.S.term}`, `systemctl start ${G.S.term}`, 'ss -tlnp'];
      default:
        return ['curl -v http://moodle.umcc.cu', 'curl -I https://moodle.umcc.cu', 'curl -L http://moodle.umcc.cu', 'openssl s_client -connect moodle.umcc.cu:443', "curl -d 'user=ana&pass=Ana2026!' http://moodle.umcc.cu/login", 'dig moodle.umcc.cu'];
    }
  });
  function pick(id: string) {
    G.S.term = id;
    gev.add('term-' + id);
  }
  const h = $derived(termOf());
  const HELLO: Record<string, string> = {
    alumno: 'El portátil de Ana, en el Wi-Fi del café. Prueba curl -v http://moodle.umcc.cu. Escribe help.',
    espia: 'El espía, en el mismo Wi-Fi abierto. tcpdump le enseña lo que pasa por el aire. Escribe help.',
    proxy: 'El proxy nginx del campus. nginx -T enseña su configuración; certbot pide certificados. Escribe help.',
    moodle: 'El servidor de Moodle, dentro del campus. Escribe help.',
    notas: 'El servidor de la web de notas, dentro del campus. Escribe help.',
  };
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
      </select>
    </label>
    <code class="text-[14.5px] font-bold">{h.ip}</code>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={HELLO[h.id]} />
  {/key}
</div>
