<script lang="ts">
  // Cabecera: «Estrella» con el número de estrellas del repo. Si hay sesión se sabe de verdad si
  // ya se la diste (api/estrella); sin sesión solo se recuerda que pulsaste el botón.
  import { onMount } from 'svelte';

  const REPO = 'https://github.com/wolfsouldev/capa-8';
  const KEY = 'capa8:estrella';
  let stars = $state<number | null>(null);
  let starred = $state<boolean | null>(null);
  let clicked = $state(false);
  let waiting = false;

  async function check() {
    try {
      const r = await fetch('/api/estrella/', { headers: { accept: 'application/json' } });
      if (!r.ok) return;
      const d = (await r.json()) as { stars: number | null; starred: boolean | null };
      stars = d.stars;
      starred = d.starred;
    } catch {}
  }
  // al volver de GitHub se vuelve a mirar, por si la acaba de dar
  function back() {
    if (document.visibilityState !== 'visible' || !waiting) return;
    waiting = false;
    check();
  }
  function click() {
    clicked = true;
    waiting = true;
    try {
      localStorage.setItem(KEY, '1');
    } catch {}
  }
  onMount(() => {
    try {
      clicked = localStorage.getItem(KEY) === '1';
    } catch {}
    check();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  });

  // la respuesta del servidor manda; sin sesión vale lo que se recuerda
  const done = $derived(starred ?? clicked);
  const title = $derived(
    starred ? '¡Gracias por tu estrella!' : starred === null && clicked ? 'Gracias. Si ya le diste la estrella, ya cuenta.' : 'Dale una estrella a Capa 8 en GitHub: ayuda a que más estudiantes lo encuentren',
  );
</script>

<a
  class={[
    'inline-flex h-9.5 items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-3 font-display text-[14.5px] font-bold no-underline max-sm:px-2.5',
    done ? 'border-warn-line bg-warn-t text-warn-ink' : 'border-line-2 bg-sheet text-ink-2 hover:border-ink hover:text-ink',
  ]}
  href={REPO}
  target="_blank"
  rel="noopener"
  {title}
  aria-label={done ? 'Ya le diste estrella al proyecto. Abrir el repositorio' : 'Dar una estrella al proyecto en GitHub'}
  onclick={click}
  data-star
  data-starred={done}
>
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill={done ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
  <span class="max-[48rem]:sr-only min-[60rem]:max-[78rem]:sr-only">{done ? 'Gracias' : 'Estrella'}</span>
  {#if stars != null}<span class="font-mono text-[13px] font-normal text-mute max-sm:hidden min-[60rem]:hidden">{stars}</span>{/if}
</a>
