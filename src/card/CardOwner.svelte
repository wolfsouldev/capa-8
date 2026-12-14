<script lang="ts">
  // Página pública de una credencial: copiar el enlace y, si es la tuya, ir a personalizarla.
  import { onMount } from 'svelte';
  import { sync } from '../progress/sync.svelte';

  let { login }: { login: string } = $props();
  let copied = $state(false);
  onMount(() => sync.start());
  const mine = $derived(!!sync.user && sync.user.login.toLowerCase() === login.toLowerCase());

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {}
  }
</script>

<div class="mt-2 flex flex-wrap justify-center gap-2">
  <button class="btn sm" type="button" onclick={copy}>{copied ? 'Enlace copiado' : 'Copiar enlace'}</button>
  {#if mine}<a class="btn sm ghost" href="/perfil/#cred-h">Es tu credencial: personalízala</a>{/if}
</div>

