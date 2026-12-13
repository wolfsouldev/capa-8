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
</script>

<div class="con-body">
  {#if UI.view === 'lab'}
    <div class="ctl">
      <label>Enlace
        <select id="mlink" bind:value={pickL} onchange={() => (MS.sel = pickL)} disabled={MS.busy}>
          {#each MS.S.links as l}<option value={l.id}>{linkName(l)}{l.medium ? '' : ' (sin medio)'}</option>{/each}
        </select>
      </label>
      <button class="send" id="msend" onclick={() => send(pickL)} disabled={MS.busy || !cur?.medium}>Enviar 8 bits</button>
      <label class="spd">Velocidad
        <select bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class="log" aria-live="polite">
      {#if cur && !cur.medium}<p class="warn">Ese enlace no tiene medio todavía. Elígelo en la ficha.</p>{/if}
      {#if !recent.length}
        <div class="empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h3l2-6 4 12 2-6h7" /></svg><p>Elige un enlace y pulsa <b>Enviar 8 bits</b>. Mandamos siempre <code>10110010</code> para que compares lo que sale con lo que llega.</p></div>
      {:else}
        <ul class="outs">
          {#each recent as h (h.id)}
            {@const l = link(h.link)}
            <li class={h.ok ? 'ok' : h.up ? 'mix' : 'bad'}>
              <div>
                <b>{l ? linkName(l) : h.link}</b>, por {MEDIA[h.medium].name}
                <p>{h.up ? (h.flipped.length ? `${8 - h.flipped.length} de 8 bits bien a ${fmt(h.speed)}: trama descartada por CRC.` : h.ok ? `8 de 8 bits bien a ${fmt(h.speed)}.` : `Llega a ${fmt(h.speed)}, pero no cumple lo que pide el enlace.`) : 'No llega nada: sin enlace.'}</p>
              </div>
              <span class="bits">{#each (h.up ? h.rx : '--------').split('') as b, i}<i class:f={h.flipped.includes(i)}>{b}</i>{/each}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {:else if UI.view === 'taller'}
    <div class="log">
      <p>Pon los 8 hilos en cada extremo y pulsa <b>Probar con el tester</b>. El tester comprueba la continuidad pin a pin.</p>
      <p class="mut">Truco de electricista: la mayoría de las redes usan <b>T568B en los dos extremos</b>. Así el cable es «directo».</p>
    </div>
  {:else}
    <div class="log">
      <p>Prueba en el terminal:</p>
      <ul class="cmds">
        <li><code>ip link show eth0</code>: si la interfaz está UP y hay señal (LOWER_UP).</li>
        <li><code>ethtool eth0</code>: velocidad, dúplex y si se detecta enlace.</li>
        <li><code>sudo ethtool -s eth0 autoneg on</code>: deja que la tarjeta negocie sola.</li>
        <li><code>ping -c 4 192.168.10.1</code>: si se pierden paquetes.</li>
      </ul>
      <p class="mut">Usa ↑ y ↓ para repetir órdenes y Tab para completar.</p>
    </div>
  {/if}
</div>

<style>
  .ctl { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; padding: 8px 12px; border-bottom: 1px solid var(--line); }
  .ctl label { display: grid; gap: 2px; font-size: 13px; color: var(--mute); min-width: 0; }
  .ctl select { max-width: 100%; }
  .send { border: none; background: var(--acc); color: var(--on-color); font-family: var(--fd); font-weight: 800; font-size: 16px; padding: 8px 16px; border-radius: 999px; cursor: pointer; box-shadow: 0 2px 0 var(--acc-d); }
  .send:disabled { opacity: 0.55; cursor: not-allowed; background: var(--mute); box-shadow: none; }
  .log { flex: 1; overflow: auto; padding: 12px 16px 16px; font-size: 15px; }
  .log p { margin: 0 0 8px; }
  .mut { color: var(--mute); font-size: 14px; }
  .warn { color: var(--warn-ink); }
  .empty { display: flex; gap: 12px; align-items: center; color: var(--mute); }
  .empty svg { width: 40px; flex: none; fill: none; stroke: var(--line-2); stroke-width: 1.8; stroke-linejoin: round; }
  .outs { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .outs li { display: flex; justify-content: space-between; gap: 8px; padding: 8px; border-radius: 6px; border-left: 4px solid; font-size: 14.5px; }
  .outs li p { margin: 0; color: var(--ink-2); font-size: 13.5px; }
  .outs li.ok { background: var(--ok-t); border-color: var(--ok); }
  .outs li.mix { background: var(--warn-t); border-color: var(--warn); }
  .outs li.bad { background: var(--bad-t); border-color: var(--bad); }
  .bits { font-family: var(--fm); font-size: 13px; white-space: nowrap; align-self: center; }
  .bits i { font-style: normal; }
  .bits i.f { color: var(--bad); font-weight: 800; text-decoration: underline; }
  .cmds { padding-left: 20px; display: grid; gap: 4px; font-size: 14.5px; }
</style>
