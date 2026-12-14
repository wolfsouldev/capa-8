<script lang="ts">
  // Cabecera: «Entrar» con GitHub, o el avatar si ya hay sesión. No aparece si el sitio no
  // tiene la API configurada (sync.status === 'off'). Mientras carga, un hueco igual al
  // definitivo se pinta con la última cuenta conocida (data-acct y --acct-av, ver Base.astro),
  // así el avatar no parpadea al cambiar de página.
  import { onMount } from 'svelte';
  import { sync } from '../progress/sync.svelte';
  import GitHubMark from './GitHubMark.svelte';

  let href = $state('/api/auth/login/');
  onMount(() => {
    sync.start();
    href = sync.loginHref();
  });
  const avatar = $derived(sync.user?.avatar ? `${sync.user.avatar}${sync.user.avatar.includes('?') ? '&' : '?'}s=72` : null);
</script>

{#if sync.status === 'anon'}
  <a class="gh" {href} title="Guarda tu progreso en tu cuenta de GitHub y síguelo en otro dispositivo" data-login>
    <GitHubMark size={18} /><span>Entrar</span>
  </a>
{:else if sync.status === 'in' && sync.user}
  <a class="me" href="/perfil/" title={`Conectado como @${sync.user.login}. Tu progreso se guarda en tu cuenta.`} aria-label={`Tu cuenta, @${sync.user.login}`} data-account>
    {#if avatar}<img src={avatar} alt="" width="36" height="36" />{:else}<b>{sync.user.login.slice(0, 1).toUpperCase()}</b>{/if}
    <i class:busy={sync.busy} class:err={!!sync.error} aria-hidden="true"></i>
  </a>
{/if}

<style>
  .gh { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px 0 12px; border-radius: 999px; background: var(--ink); color: var(--paper); text-decoration: none; font-family: var(--fd); font-weight: 700; font-size: 15px; white-space: nowrap; }
  .gh:hover { background: var(--ink-2); }
  .me { position: relative; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; border: 1.5px solid var(--line); background: var(--sheet); text-decoration: none; color: var(--ink); flex: none; }
  .me:hover { border-color: var(--ink); }
  .me img { width: 34px; height: 34px; border-radius: 50%; display: block; }
  .me b { font-family: var(--fd); font-size: 17px; }
  /* punto de estado: verde = guardado, ámbar = guardando, rojo = error */
  .me i { position: absolute; right: -1px; bottom: -1px; width: 11px; height: 11px; border-radius: 50%; background: var(--ok); border: 2px solid var(--sheet); }
  .me i.busy { background: var(--l2); }
  .me i.err { background: var(--bad); }
  @media (max-width: 40rem) {
    .gh { width: 38px; padding: 0; justify-content: center; }
    .gh span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  }
</style>
