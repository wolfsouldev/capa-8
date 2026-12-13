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

<a class="hud" class:compact href="/perfil/" title="Mi progreso: rango, XP y racha" data-hud>
  <span class="rk" style={`--p:${Math.round(rank.pct * 100)}%`}>
    <b>{rank.name.replace('Capa ', '')}</b>
  </span>
  <span class="tx">
    <small>{rank.name}, {rank.sub.toLowerCase()}</small>
    <span><b data-xp>{store.loaded ? xp : '…'}</b> XP{#if streak > 1}<span class="fl" title="Días seguidos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 0-5 0-8z"/></svg>{streak}</span>{/if}</span>
  </span>
</a>

<div class="toasts" aria-live="polite">
  {#each toasts as t (t.id)}
    <div class="toast">
      <span class="ic"><BadgeIcon id={t.b} size={30} /></span>
      <div><small>Nueva insignia</small><b>{BADGES[t.b]?.name}</b><span>{BADGES[t.b]?.desc}</span></div>
    </div>
  {/each}
</div>

<style>
  .hud { display: flex; align-items: center; gap: 8px; text-decoration: none; color: var(--ink); padding: 4px 12px 4px 4px; border-radius: 999px; background: var(--sheet); border: 1px solid var(--line); }
  .hud:hover { border-color: var(--ink); }
  .rk { position: relative; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(var(--l8) var(--p), var(--paper-2) 0); }
  .rk::before { content: ''; position: absolute; inset: 4px; border-radius: 50%; background: var(--sheet); }
  .rk b { position: relative; font-family: var(--fh); font-size: 22px; line-height: 1; color: var(--ink); }
  .tx { display: flex; flex-direction: column; line-height: 1.15; font-size: 14px; }
  .tx small { font-size: 11px; color: var(--mute); font-family: var(--fm); }
  .tx b { font-family: var(--fd); }
  .fl { margin-left: 8px; font-size: 13px; display: inline-flex; align-items: center; gap: 2px; color: var(--note-ink); }
  .fl svg { width: 13px; height: 13px; fill: currentColor; }
  .compact .tx small { display: none; }
  .toasts { position: fixed; right: 18px; bottom: 18px; display: grid; gap: 8px; z-index: 80; }
  .toast { display: flex; gap: 12px; align-items: center; background: var(--ink); color: var(--paper); padding: 12px 16px 12px 16px; border-radius: 12px; box-shadow: var(--shadow-lg); animation: pop 0.35s cubic-bezier(0.16, 1, 0.3, 1); max-width: 340px; }
  .toast .ic { font-size: 30px; }
  .toast small { display: block; font-family: var(--fb); font-size: 11px; color: var(--l2); }
  .toast b { display: block; font-family: var(--fd); font-size: 17px; }
  .toast span { font-size: 13.5px; opacity: 0.85; }
  @keyframes pop { from { transform: translateY(20px) scale(0.9); opacity: 0; } }
</style>
