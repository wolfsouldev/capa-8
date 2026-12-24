<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { G, gev } from './store.svelte';
  import { termNet, termPre, termRan, TERMS, termOf, isR1Term, r1Prompt } from './term.svelte';
  import { host } from '../../engine/acl';

  const sug = $derived.by(() => {
    if (G.S.term === 'r1') {
      const m = G.S.mode;
      if (m === 'exec') return ['show access-lists', 'show ip interface g0/0', 'show running-config', 'show logging', 'conf t'];
      if (m === 'config') return ['access-list 110 deny tcp 10.34.10.0 0.0.0.255 host 10.34.30.10 eq 22', 'ip access-list extended AULAS-IN', 'interface g0/0', 'line vty 0 4', 'end'];
      if (m.startsWith('if:')) return ['ip access-group 110 in', 'no ip access-group 110 in', 'exit', 'end'];
      if (m === 'line') return ['access-class 5 in', 'transport input ssh', 'end'];
      return ['15 deny tcp any host 10.34.30.10 eq 22', 'permit ip any any', 'remark Para qué es', 'no 20', 'end'];
    }
    if (G.S.term === 'moodle') return ['nc -vz 10.34.10.21 445', 'curl https://example.com', 'dig example.com', 'ping 10.34.20.15'];
    if (G.S.term === 'admin') return ['ssh admin@10.34.99.1', 'telnet 10.34.99.1', 'ssh root@notas.umcc.cu', 'ping notas.umcc.cu'];
    return ['curl https://notas.umcc.cu', 'ssh root@notas.umcc.cu', 'ping notas.umcc.cu', 'curl https://moodle.umcc.cu', 'dig example.com', `telnet ${host(G.S.term)?.zone === 'g1' ? '10.34.20.1' : '10.34.10.1'}`];
  });
  function pick(id: string) {
    G.S.term = id;
    gev.add('term-' + id);
  }
  const h = $derived(termOf());
  const ip = $derived(host(h.id)?.ip ?? '10.34.99.1');
  const HELLO: Record<string, string> = {
    r1: 'Consola de R1 (Cisco IOS), en modo privilegiado. Escribe ? para ver las órdenes, o conf t para configurar.',
    aula1: 'Un PC de un aula. Escribe help.',
    lab: 'Un PC del laboratorio (segunda mitad de la red de aulas). Escribe help.',
    profe: 'El portátil de un profesor. Escribe help.',
    jefa: 'El portátil de la jefa de departamento. Escribe help.',
    admin: 'El PC de informática, en la red de gestión. Escribe help.',
    moodle: 'El servidor de Moodle. Escribe help.',
  };
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[15px]">
    <label class="flex gap-2 items-center text-mute text-[14px]">Terminal de
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.S.term} onchange={(e) => pick((e.currentTarget as HTMLSelectElement).value)} data-term-pick>
        {#each TERMS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
      </select>
    </label>
    <code class="text-[14.5px] font-bold">{ip}</code>
  </div>
  {#key G.S.term}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={sug} rows={16} label={`Terminal de ${h.name}`} hello={HELLO[h.id]} prompt={isR1Term() ? r1Prompt : undefined} />
  {/key}
</div>
