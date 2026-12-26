<script lang="ts">
  import { calm, G, moveX, stopped } from './store.svelte';
  import { hit } from './run.svelte';
  import { AIDS, ATK, BYN, health, HN, hostOf, judge, PN, WORK, type PId } from '../../engine/sec';
  const S = $derived(G.S);
  const X = $derived(hostOf(S, 'x'));
  const n = $derived(stopped(S));
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2 min-w-0 content-start';
  const H3 = 'm-0 font-display text-[16px]';
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const TONE = { ok: 'bg-ok-t border-ok text-ok-ink', bad: 'bg-bad-t border-bad text-bad-ink' };
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center justify-between">
      <h3 class={H3}>El switch para {n} de {AIDS.length}</h3>
      <span class="flex flex-wrap gap-2 items-center">
        <label class="flex gap-1.5 items-center text-[13px] text-mute">Intruso en <select class="appearance-auto text-[14px] text-ink" value={X.at} onchange={(e) => moveX(e.currentTarget.value as PId | '')} data-x-at><option value="p4">{PN.p4}</option><option value="p6">{PN.p6}</option><option value="">ningún sitio</option></select></label>
        <button class="btn sm ghost whitespace-nowrap" onclick={calm} disabled={!S.act.length} data-calm>Parar los ataques</button>
      </span>
    </div>
    <div class="flex flex-wrap gap-1.5" data-people>{#each WORK as w (w)}{@const h = health(S, w)}<span class={[pill, h.ok ? TONE.ok : TONE.bad]} data-health={w} data-ok={h.ok ? 1 : 0}>{HN[w]}: {h.t}</span>{/each}</div>
  </section>
  <ul class="list-none m-0 p-0 grid grid-cols-2 max-lg:grid-cols-1 gap-2.5">
    {#each AIDS as a (a)}
      {@const j = judge(S, a, false)}
      {@const r = G.res[a]}
      <li class={[SEC, S.act.includes(a) ? 'border-bad' : '']} data-atk-card={a}>
        <div class="flex flex-wrap gap-2 items-start justify-between"><h4 class="m-0 font-display text-[15.5px] min-w-0">{ATK[a].t}</h4><span class={[pill, j.ok ? TONE.bad : TONE.ok]} data-atk-st={j.ok ? 'pasa' : j.by}>{j.ok ? 'hoy pasa' : BYN[j.by]}</span></div>
        <p class="m-0 text-[14.5px] text-ink-2">{ATK[a].d}</p>
        {#if r}<p class={['m-0 rounded-lg border-l-4 py-1.5 px-3 text-[14px] [overflow-wrap:anywhere]', r.ok ? 'border-l-bad bg-bad-t text-bad-ink' : 'border-l-ok bg-ok-t text-ok-ink']}>{@html r.why}</p>{/if}
        <div class="flex flex-wrap gap-2 items-center"><button class="btn sm whitespace-nowrap" onclick={() => hit(a)} data-atk={a}>Atacar</button><span class="text-[13.5px] text-mute">Lo para: {ATK[a].fix}</span></div>
      </li>
    {/each}
  </ul>
</div>
