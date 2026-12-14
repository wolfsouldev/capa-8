<script lang="ts">
  import { onMount } from 'svelte';
  import { store, xpOf, rankOf, streakOf, BADGES } from '../progress/store.svelte';
  import { sync } from '../progress/sync.svelte';
  import BadgeIcon from './BadgeIcon.svelte';
  let { compact = false }: { compact?: boolean } = $props();

  onMount(() => {
    store.init();
    sync.start();
  });
  const xp = $derived(xpOf(store.p));
  const rank = $derived(rankOf(xp));
  const streak = $derived(streakOf(store.p));

  let toasts = $state<{ id: number; b: string }[]>([]);
  let seq = 0;
  $effect(() => {
    if (!store.fresh.length) return;
    const list = store.fresh;
    store.fresh = [];
    for (const b of list) {
      const id = ++seq;
      toasts = [...toasts, { id, b }];
      setTimeout(() => (toasts = toasts.filter((t) => t.id !== id)), 5200);
    }
  });
</script>

<a class="hud flex items-center gap-2 rounded-full border border-line bg-sheet py-1 pr-3 pl-1 text-ink no-underline hover:border-ink" href="/perfil/" title="Mi progreso: rango, XP y racha" data-hud>
  <span class="rk relative grid size-9 place-items-center rounded-full before:absolute before:inset-1 before:rounded-full before:bg-sheet before:content-['']" style={`--p:${Math.round(rank.pct * 100)}%`}>
    <b class="relative font-hand text-[22px] leading-none text-ink">{rank.name.replace('Capa ', '')}</b>
  </span>
  <span class="flex flex-col text-[14px] leading-[1.15]">
    <small class={['font-mono text-[11px] text-mute', compact && 'hidden']}>{rank.name}, {rank.sub.toLowerCase()}</small>
    <span><b class="font-display" data-xp>{store.loaded ? xp : '…'}</b> XP{#if streak > 1}<span class="ml-2 inline-flex items-center gap-0.5 text-[13px] text-note-ink" title="Días seguidos"><svg class="size-[13px] fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 0-5 0-8z"/></svg>{streak}</span>{/if}</span>
  </span>
</a>

<div class="fixed right-[18px] bottom-[18px] z-80 grid gap-2" aria-live="polite">
  {#each toasts as t (t.id)}
    <div class="toast flex max-w-[340px] items-center gap-3 rounded-xl bg-ink px-4 py-3 text-paper shadow-sheet-lg">
      <span class="text-[30px] opacity-85"><BadgeIcon id={t.b} size={30} /></span>
      <div><small class="block font-body text-[11px] text-l2">Nueva insignia</small><b class="block font-display text-[17px]">{BADGES[t.b]?.name}</b><span class="text-[13.5px] opacity-85">{BADGES[t.b]?.desc}</span></div>
    </div>
  {/each}
</div>

<style>
  /* anillo de progreso del rango; el círculo de dentro es el ::before */
  .rk { background: conic-gradient(var(--l8) var(--p), var(--paper-2) 0); }
  .toast { animation: pop 0.35s cubic-bezier(0.16, 1, 0.3, 1); }
  @keyframes pop { from { transform: translateY(20px) scale(0.9); opacity: 0; } }
</style>
