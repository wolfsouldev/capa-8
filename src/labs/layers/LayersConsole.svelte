<script lang="ts">
  import { LY } from './store.svelte';
  import { send } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { MSG_NAME, LAYER_NAME, type Msg, type Model } from '../../engine/layers';
  import { lev } from './store.svelte';

  let msg = $state<Msg>('web');
  $effect(() => {
    msg = LY.S.msg;
  });
  function setModel(m: Model) {
    if (LY.busy) return;
    LY.S.model = m;
    lev.add('model-' + m);
  }
  const DEV: Record<string, string> = { pc: 'PC', sw: 'Switch', rt: 'Router', srv: 'Servidor' };
</script>

<div class="con-body">
  {#if UI.view === 'lab'}
    <div class="ctl">
      <label>Enviar
        <select id="lmsg" bind:value={msg} disabled={LY.busy}>
          {#each Object.entries(MSG_NAME) as [k, v]}<option value={k}>{v}</option>{/each}
        </select>
      </label>
      <div class="seg" role="group" aria-label="Modelo">
        <button class:on={LY.S.model === 'tcpip'} aria-pressed={LY.S.model === 'tcpip'} onclick={() => setModel('tcpip')} data-model="tcpip" disabled={LY.busy}>TCP/IP</button>
        <button class:on={LY.S.model === 'osi'} aria-pressed={LY.S.model === 'osi'} onclick={() => setModel('osi')} data-model="osi" disabled={LY.busy}>OSI</button>
      </div>
      <button class="send" id="lsend" onclick={() => send(msg)} disabled={LY.busy}>Enviar</button>
      <label class="chk"><input type="checkbox" id="lstep" bind:checked={UI.step} /> Paso a paso</label>
      <label>Velocidad
        <select bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class="log" aria-live="polite">
      {#if !LY.log.length}
        <div class="empty"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="4" rx="1" /><rect x="5" y="10" width="14" height="4" rx="1" /><rect x="5" y="17" width="14" height="4" rx="1" /></svg><p>Pulsa <b>Enviar</b> y mira cómo baja por tu PC, cruza la red y sube por el servidor. Con <b>Paso a paso</b> la animación se para en cada capa.</p></div>
      {:else}
        <ol class="tl">
          {#each LY.log as s, i}
            <li class={'l' + (s.n >= 5 ? 7 : s.n)} class:cur={i === LY.log.length - 1 && LY.busy}><span>{s.n}</span><p><b>{DEV[s.dev]}, {LAYER_NAME[s.n].toLowerCase()}.</b> {@html s.cap}</p></li>
          {/each}
        </ol>
      {/if}
    </div>
  {:else if UI.view === 'build'}
    <div class="log">
      <p>Pulsa una pieza para ponerla en el siguiente hueco libre. Si te equivocas, pulsa la pieza colocada para devolverla.</p>
      <p class="mut">Recuerda: la cabecera de la capa más baja va la primera, y la FCS al final.</p>
    </div>
  {:else}
    <div class="log">
      <p>Diagnostica <b>de abajo arriba</b>: física, enlace, red, transporte y aplicación. La primera capa que falla es la avería.</p>
      <p class="mut">Cuando lo tengas claro, elige la capa arriba. Cada fallo cuenta.</p>
    </div>
  {/if}
</div>

<style>
  .ctl { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; padding: 8px 12px; border-bottom: 1px solid var(--line); }
  .ctl label { display: grid; gap: 2px; font-size: 13px; color: var(--mute); }
  .ctl .chk { display: flex; align-items: center; gap: 4px; font-size: 14px; color: var(--ink-2); padding-bottom: 8px; }
  .seg { display: flex; gap: 2px; background: var(--paper-2); padding: 4px; border-radius: 999px; }
  .seg button { border: 0; background: none; padding: 4px 12px; border-radius: 999px; font-family: var(--fd); font-weight: 700; font-size: 16px; cursor: pointer; color: var(--ink-2); }
  .seg button.on { background: var(--ink); color: var(--paper); }
  .seg button:disabled { cursor: not-allowed; }
  .send { border: none; background: var(--acc); color: var(--on-color); font-family: var(--fd); font-weight: 800; font-size: 16px; padding: 8px 16px; border-radius: 999px; cursor: pointer; box-shadow: 0 2px 0 var(--acc-d); }
  .send:disabled { opacity: 0.55; cursor: not-allowed; background: var(--mute); box-shadow: none; }
  .log { flex: 1; overflow: auto; padding: 12px 16px 16px; font-size: 15px; }
  .log p { margin: 0 0 8px; }
  .mut { color: var(--mute); font-size: 14px; }
  .empty { display: flex; gap: 12px; align-items: center; color: var(--mute); }
  .empty svg { width: 40px; flex: none; fill: none; stroke: var(--line-2); stroke-width: 1.6; }
  .tl { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .tl li { display: flex; gap: 8px; align-items: flex-start; }
  .tl li span { flex: none; width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; font-family: var(--fm); font-size: 12px; font-weight: 700; color: var(--on-color); }
  .tl li.l7 span { background: var(--l7); }
  .tl li.l4 span { background: var(--l4); }
  .tl li.l3 span { background: var(--l3); }
  .tl li.l2 span { background: var(--l2); color: var(--ink); }
  .tl li.l1 span { background: var(--l1); }
  .tl li p { margin: 0; font-size: 14px; color: var(--ink-2); }
  .tl li.cur p { color: var(--ink); }
</style>
