<script lang="ts">
  import { onMount } from 'svelte';
  import { ev, G } from './store.svelte';
  import { toast, UI } from '../shell/ui.svelte';
  import { AREAS, audit, doc, score, type Cp } from '../../engine/cp';
  const S = $derived(G.S);
  const A = $derived(audit(S));
  const n = $derived(score(S));
  const text = $derived(doc(S));
  const WHERE: Record<string, string> = { lab: 'Mapa', plan: 'Plan', eq: 'Equipos', pol: 'Permisos' };
  onMount(() => ev('saw-aud'));
  async function copy() {
    try { await navigator.clipboard.writeText(text); toast('Copiado.', 'g'); } catch { toast('El navegador no deja copiar. Descárgalo.', 'e'); }
    ev('doc', ...(score($state.snapshot(S) as Cp) === 100 ? ['doc-100'] : []));
  }
  function down() {
    const u = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    const a = document.createElement('a');
    a.href = u;
    a.download = 'red-del-campus.md';
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
    ev('doc', ...(n === 100 ? ['doc-100'] : []));
  }
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start text-[15px]">
  <section class={['rounded-xl border-2 bg-sheet p-3 flex flex-wrap gap-4 items-center', n === 100 ? 'border-ok' : 'border-ink']}>
    <svg viewBox="0 0 80 80" class="w-20 h-20 flex-none" role="img" aria-label={`${n} por ciento`}><circle cx="40" cy="40" r="33" class="fill-none stroke-paper-3" stroke-width="9" /><circle cx="40" cy="40" r="33" class={['fill-none', n === 100 ? 'stroke-ok' : 'stroke-acc']} stroke-width="9" stroke-dasharray={`${(n / 100) * 207.3} 207.3`} transform="rotate(-90 40 40)" /><text x="40" y="47" text-anchor="middle" class="font-display font-extrabold text-[20px] fill-ink">{n}</text></svg>
    <div class="flex-1 basis-56 min-w-0"><h3 class="m-0 font-display text-[18px]" data-score={n}>{n === 100 ? 'Listo para entregar' : `Faltan ${A.filter((c) => !c.ok).length} de ${A.length}`}</h3><p class="m-0 text-ink-2 text-[14.5px]">{n === 100 ? 'La auditoría no encuentra nada que objetar. Descarga el documento.' : 'Cada línea en rojo dice qué falla y dónde se arregla.'}</p></div>
  </section>
  {#each AREAS as a (a)}
    {@const l = A.filter((c) => c.area === a)}
    <section class="rounded-xl border-[1.5px] border-line-2 bg-sheet p-3 grid gap-1.5" data-area={a}>
      <h3 class="m-0 font-display text-[16px] flex justify-between gap-2">{a}<span class={['font-mono text-[14px]', l.every((c) => c.ok) ? 'text-ok-ink' : 'text-bad-ink']}>{l.filter((c) => c.ok).length} de {l.length}</span></h3>
      <ul class="list-none m-0 p-0 grid gap-1">
        {#each l as c (c.id)}
          <li class={['grid grid-cols-[22px_1fr_auto] gap-2 items-center rounded-lg py-1.5 px-2', c.ok ? 'bg-ok-t' : 'bg-bad-t']} data-chk={c.id} data-chk-ok={c.ok ? 1 : 0}>
            <span class={['font-extrabold', c.ok ? 'text-ok-ink' : 'text-bad-ink']} aria-hidden="true">{c.ok ? '✓' : '✕'}</span>
            <span class="min-w-0 text-[14.5px]">{c.t}{#if !c.ok}<span class="block text-[13.5px] text-bad-ink [overflow-wrap:anywhere]">{c.why}</span>{/if}</span>
            {#if !c.ok}<button class="btn sm ghost whitespace-nowrap" onclick={() => (UI.view = c.view)} data-go-view={c.id}>Ir a {WHERE[c.view]}</button>{/if}
          </li>
        {/each}
      </ul>
    </section>
  {/each}
  <section class="rounded-xl border-2 border-ink bg-sheet p-3 grid gap-2.5 min-w-0">
    <div class="flex flex-wrap gap-2 items-center"><h3 class="m-0 font-display text-[16px] flex-1 basis-48">El documento</h3><button class="btn sm ghost whitespace-nowrap" onclick={copy} data-copy>Copiar</button><button class="btn sm whitespace-nowrap" onclick={down} data-down>Descargar .md</button></div>
    <p class="m-0 text-[14px] text-ink-2">Se escribe solo con lo que has diseñado: el plan, los equipos, los permisos, lo que pasa si algo se rompe y las configuraciones.</p>
    <pre class="m-0 max-h-80 overflow-auto rounded-lg bg-sheet-2 border border-line p-3 font-mono text-[12.5px] leading-[1.5] text-ink" data-docpre>{text}</pre>
  </section>
</div>
