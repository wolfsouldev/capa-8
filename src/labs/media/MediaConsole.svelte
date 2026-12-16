<script lang="ts">
  import { untrack } from 'svelte';
  import { MS, link, linkName } from './store.svelte';
  import { send } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { MEDIA, fmt } from '../../engine/media';

  let pickL = $state('');
  // si eliges un enlace en el mapa, también queda elegido aquí
  $effect(() => {
    const s = MS.sel;
    if (s && untrack(() => MS.S.links.some((l) => l.id === s))) pickL = s;
  });
  $effect(() => {
    if (!MS.S.links.some((l) => l.id === pickL)) pickL = MS.S.links[0]?.id ?? '';
  });
  const cur = $derived(link(pickL));
  const recent = $derived(MS.hist.slice(-6).reverse());
  const lbl = 'grid min-w-0 gap-0.5 text-[13px] text-mute';
  const log = 'flex-1 overflow-auto px-4 pt-3 pb-4 text-[15px]';
</script>

<div class="con-body">
  {#if UI.view === 'lab'}
    <div class="flex flex-wrap items-end gap-2 border-b border-line px-3 py-2">
      <label class={lbl}>Enlace
        <select class="max-w-full" id="mlink" bind:value={pickL} onchange={() => (MS.sel = pickL)} disabled={MS.busy}>
          {#each MS.S.links as l}<option value={l.id}>{linkName(l)}{l.medium ? '' : ' (sin medio)'}</option>{/each}
        </select>
      </label>
      <button class="send cursor-pointer rounded-full border-0 bg-acc px-4 py-2 font-display text-[16px] font-extrabold text-on-color shadow-[0_2px_0_var(--acc-d)] disabled:cursor-not-allowed disabled:bg-mute disabled:opacity-55 disabled:shadow-none" id="msend" onclick={() => send(pickL)} disabled={MS.busy || !cur?.medium}>Enviar 8 bits</button>
      <label class={lbl}>Velocidad
        <select class="max-w-full" bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class={log} aria-live="polite">
      {#if cur && !cur.medium}<p class="mt-0 mb-2 text-warn-ink">Ese enlace no tiene medio todavía. Elígelo en la ficha.</p>{/if}
      {#if !recent.length}
        <div class="flex items-center gap-3 text-mute"><svg class="w-10 flex-none fill-none stroke-line-2 stroke-[1.8]" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h3l2-6 4 12 2-6h7" /></svg><p class="mt-0 mb-2">Elige un enlace y pulsa <b>Enviar 8 bits</b>. Mandamos siempre <code>10110010</code> para que compares lo que sale con lo que llega.</p></div>
      {:else}
        <ul class="m-0 grid list-none gap-1 p-0">
          {#each recent as h (h.id)}
            {@const l = link(h.link)}
            <li class={['flex justify-between gap-2 rounded-md border-l-4 p-2 text-[14.5px]', h.ok ? 'border-ok bg-ok-t' : h.up ? 'border-warn bg-warn-t' : 'border-bad bg-bad-t']}>
              <div>
                <b>{l ? linkName(l) : h.link}</b>, por {MEDIA[h.medium].name}
                <p class="m-0 text-[13.5px] text-ink-2">{h.up ? (h.flipped.length ? `${8 - h.flipped.length} de 8 bits bien a ${fmt(h.speed)}: trama descartada por CRC.` : h.ok ? `8 de 8 bits bien a ${fmt(h.speed)}.` : `Llega a ${fmt(h.speed)}, pero no cumple lo que pide el enlace.`) : 'No llega nada: sin enlace.'}</p>
              </div>
              <span class="self-center font-mono text-[13px] whitespace-nowrap">{#each (h.up ? h.rx : '--------').split('') as b, i}<i class={h.flipped.includes(i) ? 'font-extrabold text-bad not-italic underline' : 'not-italic'}>{b}</i>{/each}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {:else if UI.view === 'taller'}
    <div class={log}>
      <p class="mt-0 mb-2">Arma cada extremo paso a paso: <b>pelar</b>, <b>destrenzar</b>, <b>ordenar</b>, <b>cortar</b>, <b>meter en el conector</b> y <b>crimpar</b>. Luego pulsa <b>Probar con el tester</b>, que comprueba la continuidad pin a pin.</p>
      <p class="mt-0 mb-2 text-[14px] text-mute">Con el selector <b>Norma</b> cambias la chuleta: T568B, T568A, cruzado o consola (rollover). El tester te dirá qué cable has hecho de verdad.</p>
      <p class="mt-0 mb-2 text-[14px] text-mute">Truco de electricista: la mayoría de las redes usan <b>T568B en los dos extremos</b>. Así el cable es «directo».</p>
    </div>
  {:else}
    <div class={log}>
      <p class="mt-0 mb-2">Prueba en el terminal:</p>
      <ul class="grid gap-1 pl-5 text-[14.5px]">
        <li><code>ip link show eth0</code>: si la interfaz está UP y hay señal (LOWER_UP).</li>
        <li><code>ethtool eth0</code>: velocidad, dúplex y si se detecta enlace.</li>
        <li><code>sudo ethtool -s eth0 autoneg on</code>: deja que la tarjeta negocie sola.</li>
        <li><code>ping -c 4 192.168.10.1</code>: si se pierden paquetes.</li>
      </ul>
      <p class="mt-0 mb-2 text-[14px] text-mute">Usa ↑ y ↓ para repetir órdenes y Tab para completar.</p>
    </div>
  {/if}
</div>
