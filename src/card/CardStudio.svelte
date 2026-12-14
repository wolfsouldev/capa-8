<script lang="ts">
  // «Tu credencial» en Mi progreso: la tarjeta 3D y sus opciones (color, acabado, fondo, nombre
  // y frase) más el enlace público para compartirla.
  import { onMount, untrack } from 'svelte';
  import IdCard from './IdCard.svelte';
  import { card } from './card.svelte';
  import { store, rankOf, xpOf } from '../progress/store.svelte';
  import { sync } from '../progress/sync.svelte';
  import GitHubMark from '../components/GitHubMark.svelte';
  import { cardData, FINISHES, MAX_NAME, MAX_TITLE, PATTERNS, RANK_TITLES, THEMES } from './data';

  let origin = $state('https://capa-8.vercel.app');
  let loginHref = $state('/api/auth/login/');
  let canShare = $state(false);
  let copied = $state(false);

  onMount(() => {
    card.load();
    origin = location.origin;
    loginHref = sync.loginHref();
    canShare = typeof navigator.share === 'function';
  });
  // con sesión, la tarjeta se guarda también en la cuenta
  $effect(() => {
    const st = sync.status;
    untrack(() => {
      if (st === 'in') card.attach();
      else if (st === 'anon') card.detach();
    });
  });

  const who = $derived(sync.user ? { ...sync.user, created: card.since } : {});
  const data = $derived(cardData(store.p, card.s, who));
  const qr = $derived(card.pub && card.url ? card.url : `${origin}/`);
  const namePh = $derived(sync.user?.name || sync.user?.login || 'Estudiante');
  const titlePh = $derived(RANK_TITLES[rankOf(xpOf(store.p)).i]);

  // clases repetidas
  const segBtn =
    'cursor-pointer appearance-none rounded-[9px] border-0 bg-transparent px-3 py-2 font-body text-[14px] leading-none font-semibold text-ink-2 aria-pressed:bg-sheet aria-pressed:text-ink aria-pressed:shadow-[inset_0_0_0_1.5px_var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc';
  const legend = 'mb-2 p-0 font-display text-[15px] font-bold';
  const field = 'min-w-0 rounded-[10px] border-[1.5px] border-field bg-sheet px-3 py-[9px] text-ink';
  const hint = 'mt-2 mb-0 max-w-[60ch] text-[13.5px] text-mute';

  async function copy() {
    if (!card.url) return;
    try {
      await navigator.clipboard.writeText(card.url);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {}
  }
  async function share() {
    if (!card.url) return;
    try {
      await navigator.share({ title: 'Mi credencial de Capa 8', text: `${data.rank.name} · ${data.xp} XP en Capa 8`, url: card.url });
    } catch {}
  }
</script>

<section
  class="studio mt-1 mb-10 grid grid-cols-[minmax(280px,360px)_minmax(0,1fr)] items-start gap-x-12 gap-y-6 rounded-2xl border-[1.5px] border-line bg-sheet px-8 py-7 max-[900px]:grid-cols-1 max-[900px]:px-4 max-[900px]:py-5"
  aria-labelledby="cred-h"
  data-studio
>
  <div class="cardcol sticky top-[84px] max-[900px]:static">
    <IdCard {data} settings={card.s} {qr} ready={store.loaded} />
  </div>

  <div>
    <h2 id="cred-h" class="mt-1 mb-1.5 text-[28px]">Tu credencial</h2>
    <p class="mb-5 max-w-[56ch] text-ink-2">Tu carnet de Capa 8 con tu rango, tu experiencia y tus módulos. Muévela con el ratón, gírala para ver el QR, personalízala y descárgala o compártela.</p>

    <fieldset class="m-0 mb-[18px] min-w-0 border-0 p-0">
      <legend class={legend}>Color</legend>
      <div class="sw flex flex-wrap gap-2">
        {#each THEMES as t (t.id)}
          <button
            type="button"
            class="size-[38px] cursor-pointer rounded-full border-2 border-line bg-[linear-gradient(158deg,var(--c-bg),var(--c-bg2))] shadow-[inset_0_0_0_3px_var(--sheet)] aria-pressed:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc"
            data-ct={t.id}
            aria-pressed={card.s.theme === t.id}
            title={t.label}
            onclick={() => card.set({ theme: t.id })}><span class="sr-only">{t.label}</span></button
          >
        {/each}
      </div>
    </fieldset>

    <div class="flex flex-wrap gap-x-6">
      <fieldset class="m-0 mb-[18px] min-w-0 border-0 p-0">
        <legend class={legend}>Acabado</legend>
        <div class="seg inline-flex flex-wrap gap-1 rounded-xl bg-paper-2 p-1">
          {#each FINISHES as f (f.id)}<button type="button" class={segBtn} aria-pressed={card.s.finish === f.id} onclick={() => card.set({ finish: f.id })}>{f.label}</button>{/each}
        </div>
      </fieldset>
      <fieldset class="m-0 mb-[18px] min-w-0 border-0 p-0">
        <legend class={legend}>Fondo</legend>
        <div class="seg inline-flex flex-wrap gap-1 rounded-xl bg-paper-2 p-1">
          {#each PATTERNS as p (p.id)}<button type="button" class={segBtn} aria-pressed={card.s.pattern === p.id} onclick={() => card.set({ pattern: p.id })}>{p.label}</button>{/each}
        </div>
      </fieldset>
    </div>

    <div class="mb-[18px] grid grid-cols-2 gap-3 max-[900px]:grid-cols-1">
      <label class="grid gap-1.5">
        <span class="font-display text-[15px] leading-none font-bold">Nombre</span>
        <input class="{field} font-body text-[15px] leading-[1.2]" type="text" maxlength={MAX_NAME} value={card.s.name} placeholder={namePh} autocomplete="off" oninput={(e) => card.set({ name: e.currentTarget.value })} data-card-name />
      </label>
      <label class="grid gap-1.5">
        <span class="font-display text-[15px] leading-none font-bold">Frase</span>
        <input class="{field} font-body text-[15px] leading-[1.2]" type="text" maxlength={MAX_TITLE} value={card.s.title} placeholder={titlePh} autocomplete="off" oninput={(e) => card.set({ title: e.currentTarget.value })} />
      </label>
    </div>

    <div class="border-t border-dashed border-line-2 pt-4">
      <h3 class="mt-0 mb-2.5 text-[18px]">Compartir con un enlace</h3>
      {#if sync.status === 'in'}
        <label class="inline-flex cursor-pointer items-center gap-2.5 font-display text-[15px] leading-none font-bold">
          <input class="size-5 accent-ok" type="checkbox" checked={card.pub} disabled={card.busy} onchange={(e) => card.setPublic(e.currentTarget.checked)} data-card-public />
          <span>Tarjeta pública</span>
        </label>
        {#if card.pub && card.url}
          <div class="mt-3 flex flex-wrap gap-2">
            <input class="{field} flex-[1_1_240px] font-mono text-[13.5px] leading-[1.2]" type="text" readonly value={card.url} aria-label="Enlace a tu credencial" onfocus={(e) => e.currentTarget.select()} data-card-url />
            <button class="btn sm" type="button" onclick={copy}>{copied ? 'Copiado' : 'Copiar'}</button>
            {#if canShare}<button class="btn sm" type="button" onclick={share}>Compartir…</button>{/if}
            <a class="btn sm ghost" href={card.url} target="_blank" rel="noopener">Abrir</a>
          </div>
        {/if}
        <p class={hint}>Con el enlace, cualquiera ve tu nombre, tu avatar de GitHub, tu rango y tus módulos; nada más. Puedes desactivarlo cuando quieras.</p>
      {:else if sync.status === 'anon'}
        <p class={hint}>Para tener un enlace que puedas mandar a quien quieras, entra con GitHub. Mientras, puedes descargarla en PNG.</p>
        <a class="btn mt-2.5" href={loginHref}><GitHubMark size={18} /> Entrar con GitHub</a>
      {:else}
        <p class={hint}>Descárgala en PNG para compartirla.</p>
      {/if}
      {#if card.error}<p class="mt-2 mb-0 text-[14px] text-bad-ink" role="alert">{card.error}</p>{/if}
    </div>
  </div>
</section>
