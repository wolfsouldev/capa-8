<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { iosPrompt, isIos, setTerm, suggest, termNet, termPre, termRan, terms, termOf } from './term.svelte';
  const h = $derived(termOf());
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <label class="flex gap-2 items-center text-mute text-[14px]">Estás en
    <select class="appearance-auto text-[15px] font-semibold text-ink min-w-0" value={h.id} onchange={(e) => setTerm(e.currentTarget.value)} data-term-pick>{#each terms() as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select>
  </label>
  {#key h.id}
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(x) => termRan(x)} suggest={suggest()} rows={16} label={`Terminal de ${h.name}`.replace('de el ', 'del ')} prompt={isIos() ? iosPrompt : undefined} hello={isIos() ? 'Consola de Cisco IOS, en modo privilegiado. Escribe ? para ver las órdenes.' : `Estás en ${h.name}. Escribe help.`} />
  {/key}
</div>
