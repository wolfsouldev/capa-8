<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf, isFwTerm, fwPrompt } from './term.svelte';
  import { host, WAN_IP } from '../../engine/fw';

  const sug = $derived.by(() => {
    switch (G.S.term) {
      case 'fw':
        return ['pfctl -sr', 'pfctl -ss', 'pfctl -k 45.155.205.9', 'pfctl -F states', 'configctl filter reload', 'tail /var/log/filter/latest.log'];
      case 'atacante':
        return [`nmap ${WAN_IP}`, `ssh root@${WAN_IP}`, `curl https://${WAN_IP}`, 'ping moodle.umcc.cu'];
      case 'casa':
        return ['curl https://moodle.umcc.cu', `ssh admin@moodle.umcc.cu`, 'dig @8.8.8.8 example.com', 'ping moodle.umcc.cu'];
      case 'movil':
        return ['curl https://example.com', 'dig example.com', 'dig @8.8.8.8 example.com', 'nc -vz notas.umcc.cu 5432', 'curl https://opnsense.umcc.cu'];
      case 'web':
        return ['nc -vz notas.umcc.cu 5432', 'nc -vz 10.34.10.57 445', 'curl https://example.com', 'dig example.com', 'ssh admin@10.34.10.30'];
      case 'pc-it':
        return ['curl https://opnsense.umcc.cu', 'ssh root@opnsense.umcc.cu', 'nmap moodle.umcc.cu', 'nc -vz 10.34.100.25 25'];
      default:
        return ['curl https://example.com', 'curl https://moodle.umcc.cu', 'nc -vz 10.34.100.25 25', 'nc -vz 93.184.215.14 25', 'ping example.com', 'curl https://opnsense.umcc.cu'];
    }
  });
  function pick(id: string) {
    G.S.term = id;
    gev.add('term-' + id);
  }
  const h = $derived(termOf());
  const ip = $derived(host(h.id)?.ip ?? '10.34.10.1');
  const HELLO: Record<string, string> = {
    'pc-aula': 'Un PC de un aula, en la LAN de docencia. Escribe help.',
    'pc-it': 'El PC del departamento de informática, también en la LAN. Escribe help.',
    movil: 'El móvil de alguien conectado a la Wi-Fi de invitados. Escribe help.',
    web: 'El servidor de Moodle, en la DMZ. Escribe help.',
    casa: 'Un estudiante en su casa, en Internet. Para él, el campus es una sola IP: 198.51.100.2. Escribe help.',
    atacante: 'Alguien en Internet con malas intenciones (y nmap). Escribe help.',
    fw: 'La consola del firewall: FreeBSD con pf debajo de OPNsense. Escribe help.',
  };
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-2 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
      </select>
    </label>
    <code class="text-[14.5px] font-bold">{ip}</code>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={HELLO[h.id]} prompt={isFwTerm() ? fwPrompt : undefined} />
  {/key}
</div>
