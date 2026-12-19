<script lang="ts">
  // Botón y panel «Diseño»: dónde va cada bloque del laboratorio y de qué tamaño. Se guarda en este navegador.
  import { LAY, SCREEN, ZOOMS, SIDE_MIN, SIDE_MAX, CON_MIN, CON_MAX, saveLay, setSide, setCon, resetLay, isDefault } from './layout.svelte';
  import { UI } from './ui.svelte';

  let open = $state(false);
  let box = $state<HTMLDivElement>();
  let btn = $state<HTMLButtonElement>();
  const narrow = $derived(SCREEN.narrow);
  const zoom = $derived(narrow ? LAY.n.zoom : LAY.w.zoom);
  /** ancho real del panel lateral ahora mismo (si no se ha tocado, el de la rejilla) */
  const sideNow = () => Math.round(document.querySelector('.lab-app > aside')?.getBoundingClientRect().width ?? 400);
  let sideV = $state(400);
  $effect(() => {
    if (open) sideV = LAY.w.side || sideNow();
  });
  const sideMax = () => Math.min(SIDE_MAX, Math.round(window.innerWidth * 0.62));

  function setZoom(z: number) {
    if (narrow) LAY.n.zoom = z;
    else LAY.w.zoom = z;
    saveLay();
  }
  function set<K extends 'left' | 'conTop' | 'car'>(k: K, v: boolean) {
    LAY.w[k] = v;
    saveLay();
  }
  function close(e: Event) {
    if (!open) return;
    if (e instanceof KeyboardEvent) {
      if (e.key !== 'Escape') return;
      open = false;
      btn?.focus();
      return;
    }
    const t = e.target as Node;
    if (!box?.contains(t) && !btn?.contains(t)) open = false;
  }

  const seg = 'px-3 py-1 rounded-full border-0 bg-transparent font-display font-bold text-[13.5px] text-ink-2 cursor-pointer whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-paper active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc';
  const grp = 'flex flex-wrap gap-0.5 p-1 rounded-full bg-paper-2 w-fit';
  const row = 'grid gap-1.5';
  const lbl = 'text-[13.5px] font-bold text-ink-2';
</script>

<svelte:window onpointerdown={close} onkeydown={close} />

<div class="relative">
  <button
    bind:this={btn}
    class="grid size-9 place-items-center rounded-full border-[1.5px] border-line-2 bg-sheet text-ink-2 cursor-pointer hover:border-ink hover:text-ink aria-expanded:border-ink aria-expanded:text-ink active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc"
    aria-expanded={open}
    aria-controls="lay-menu"
    title="Diseño: tamaño y posición de los paneles"
    aria-label="Diseño del laboratorio"
    onclick={() => (open = !open)}
    data-lay-btn
  >
    <svg class="w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M14 4v16M14 11h7" /></svg>
  </button>

  {#if open}
    <div
      bind:this={box}
      id="lay-menu"
      class="absolute right-0 top-[calc(100%+8px)] z-80 grid gap-4 w-[min(340px,calc(100vw-24px))] max-h-[calc(100dvh-90px)] overflow-auto p-4 rounded-xl border border-line bg-sheet shadow-sheet-lg text-ink"
      role="dialog"
      aria-label="Diseño del laboratorio"
      data-lay-menu
    >
      <div class="grid gap-0.5">
        <b class="font-display text-[17px]">Diseño del laboratorio</b>
        <span class="text-[13px] text-mute">{narrow ? 'Para pantallas estrechas, como esta.' : 'Para pantallas anchas, como esta.'} Se guarda en este navegador y vale para todos los módulos.</span>
      </div>

      {#if narrow}
        <div class={row}>
          <span class={lbl} id="lay-ord">Qué va primero</span>
          <div class={grp} role="group" aria-labelledby="lay-ord">
            <button class={seg} aria-pressed={!LAY.n.labFirst} onclick={() => ((LAY.n.labFirst = false), saveLay())} data-lay="guide-first">La guía</button>
            <button class={seg} aria-pressed={LAY.n.labFirst} onclick={() => ((LAY.n.labFirst = true), saveLay())} data-lay="lab-first">El laboratorio</button>
          </div>
        </div>
      {:else}
        <div class={row}>
          <span class={lbl} id="lay-pos">Panel de la guía y la consola</span>
          <div class={grp} role="group" aria-labelledby="lay-pos">
            <button class={seg} aria-pressed={LAY.w.left} onclick={() => set('left', true)} data-lay="left">A la izquierda</button>
            <button class={seg} aria-pressed={!LAY.w.left} onclick={() => set('left', false)} data-lay="right">A la derecha</button>
          </div>
        </div>
        <label class={row}>
          <span class="flex justify-between {lbl}">Ancho del panel <code class="font-mono text-[13px] text-mute">{sideV} px</code></span>
          <input
            class="w-full accent-acc"
            type="range"
            min={SIDE_MIN}
            max={sideMax()}
            step="10"
            bind:value={sideV}
            oninput={() => setSide(sideV)}
            data-lay="side"
          />
        </label>
        <div class={row}>
          <span class={lbl} id="lay-top">Arriba en el panel</span>
          <div class={grp} role="group" aria-labelledby="lay-top">
            <button class={seg} aria-pressed={!LAY.w.conTop} onclick={() => set('conTop', false)} data-lay="guide-top">La guía</button>
            <button class={seg} aria-pressed={LAY.w.conTop} onclick={() => set('conTop', true)} data-lay="con-top">La consola</button>
          </div>
        </div>
        <label class={row}>
          <span class="flex justify-between {lbl}">Alto de la consola <code class="font-mono text-[13px] text-mute">{Math.round(LAY.w.con * 100)} %</code></span>
          <input
            class="w-full accent-acc"
            type="range"
            min={CON_MIN * 100}
            max={CON_MAX * 100}
            step="1"
            value={Math.round(LAY.w.con * 100)}
            oninput={(e) => ((UI.big = false), setCon(+(e.currentTarget as HTMLInputElement).value / 100))}
            data-lay="con"
          />
        </label>
        <div class={row}>
          <span class={lbl} id="lay-car">Barra de lecciones de abajo</span>
          <div class={grp} role="group" aria-labelledby="lay-car">
            <button class={seg} aria-pressed={LAY.w.car} onclick={() => set('car', true)} data-lay="car-on">Visible</button>
            <button class={seg} aria-pressed={!LAY.w.car} onclick={() => set('car', false)} data-lay="car-off">Oculta</button>
          </div>
          {#if !LAY.w.car}<span class="text-[12.5px] text-mute">Para cambiar de lección, usa las flechas de la guía.</span>{/if}
        </div>
      {/if}

      <div class={row}>
        <span class={lbl} id="lay-zoom">Tamaño del texto de la guía y la consola</span>
        <div class={grp} role="group" aria-labelledby="lay-zoom">
          {#each ZOOMS as z}
            <button class={seg} aria-pressed={zoom === z} onclick={() => setZoom(z)} data-lay-zoom={z}>{Math.round(z * 100)} %</button>
          {/each}
        </div>
      </div>

      {#if !narrow}<p class="m-0 text-[13px] text-mute">También puedes <b>arrastrar</b> las barras entre los paneles (o usar las flechas del teclado sobre ellas). Doble clic en una barra la devuelve a su sitio.</p>{/if}
      <button class="btn sm w-fit" onclick={() => ((UI.big = false), resetLay(narrow), (sideV = sideNow()))} disabled={isDefault(narrow)} data-lay="reset">Restablecer el diseño</button>
    </div>
  {/if}
</div>
