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
  // clases compartidas por el botón y el avatar reales y por su hueco mientras carga
  const GH = 'inline-flex h-9.5 items-center gap-2 whitespace-nowrap rounded-full bg-ink pr-3.5 pl-3 font-display text-[15px] font-bold text-paper no-underline hover:bg-ink-2 max-sm:w-9.5 max-sm:justify-center max-sm:p-0';
  const ME = 'relative grid size-10 flex-none place-items-center rounded-full border-[1.5px] border-line bg-sheet text-ink no-underline hover:border-ink';
  const AV = 'block size-8.5 rounded-full';
  // punto de estado: verde = guardado, ámbar = guardando, rojo = error
  const DOT = 'absolute -right-px -bottom-px size-2.75 rounded-full border-2 border-sheet';
</script>

{#if sync.status === 'anon'}
  <a class={GH} {href} title="Guarda tu progreso en tu cuenta de GitHub y síguelo en otro dispositivo" data-login>
    <GitHubMark size={18} /><span class="max-sm:sr-only">Entrar</span>
  </a>
{:else if sync.status === 'in' && sync.user}
  <a class={ME} href="/perfil/" title={`Conectado como @${sync.user.login}. Tu progreso se guarda en tu cuenta.`} aria-label={`Tu cuenta, @${sync.user.login}`} data-account>
    {#if sync.avatarSmall}<img class={AV} src={sync.avatarSmall} alt="" width="34" height="34" />{:else}<b class="font-display text-[17px]">{sync.user.login.slice(0, 1).toUpperCase()}</b>{/if}
    <i class={[DOT, sync.error ? 'bg-bad' : sync.busy ? 'bg-l2' : 'bg-ok']} aria-hidden="true"></i>
  </a>
{:else if sync.status === 'cargando'}
  <!-- el avatar del hueco es la última foto conocida (--acct-av) sobre el fondo gris -->
  <span class="contents" aria-hidden="true">
    <span class="ph-me {ME}"><span class="{AV} bg-paper-2 bg-(image:--acct-av) bg-cover bg-center bg-no-repeat"></span><i class="{DOT} bg-ok"></i></span>
    <span class="ph-gh {GH}"><GitHubMark size={18} /><span class="max-sm:sr-only">Entrar</span></span>
  </span>
{/if}

<style>
  /* hueco mientras carga: solo se ve el que corresponde a la última cuenta conocida (lo pone Base.astro) */
  .ph-me, .ph-gh { display: none; }
  :global(html[data-acct='in']) .ph-me { display: grid; }
  :global(html[data-acct='anon']) .ph-gh { display: inline-flex; }
</style>
