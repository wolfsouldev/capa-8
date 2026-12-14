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
  const NUM: Record<number, string> = { 7: 'bg-l7 text-on-color', 4: 'bg-l4 text-on-color', 3: 'bg-l3 text-on-color', 2: 'bg-l2 text-ink', 1: 'bg-l1 text-on-color' };
  const lbl = 'grid gap-0.5 text-[13px] text-mute';
  const seg = 'cursor-pointer rounded-full border-0 bg-transparent px-3 py-1 font-display text-[16px] font-bold text-ink-2 disabled:cursor-not-allowed aria-pressed:bg-ink aria-pressed:text-paper';
  const log = 'flex-1 overflow-auto px-4 pt-3 pb-4 text-[15px]';
  const DEV: Record<string, string> = { pc: 'PC', sw: 'Switch', rt: 'Router', srv: 'Servidor' };
</script>

<div class="con-body">
  {#if UI.view === 'lab'}
    <div class="flex flex-wrap items-end gap-2 border-b border-line px-3 py-2">
      <label class={lbl}>Enviar
        <select class="appearance-auto" id="lmsg" bind:value={msg} disabled={LY.busy}>
          {#each Object.entries(MSG_NAME) as [k, v]}<option value={k}>{v}</option>{/each}
        </select>
      </label>
      <div class="flex gap-0.5 rounded-full bg-paper-2 p-1" role="group" aria-label="Modelo">
        <button class={seg} aria-pressed={LY.S.model === 'tcpip'} onclick={() => setModel('tcpip')} data-model="tcpip" disabled={LY.busy}>TCP/IP</button>
        <button class={seg} aria-pressed={LY.S.model === 'osi'} onclick={() => setModel('osi')} data-model="osi" disabled={LY.busy}>OSI</button>
      </div>
      <button class="send cursor-pointer rounded-full border-0 bg-acc px-4 py-2 font-display text-[16px] font-extrabold text-on-color shadow-[0_2px_0_var(--acc-d)] disabled:cursor-not-allowed disabled:bg-mute disabled:opacity-55 disabled:shadow-none" id="lsend" onclick={() => send(msg)} disabled={LY.busy}>Enviar</button>
      <label class="flex items-center gap-1 pb-2 text-[14px] text-ink-2"><input type="checkbox" id="lstep" bind:checked={UI.step} /> Paso a paso</label>
      <label class={lbl}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class={log} aria-live="polite">
      {#if !LY.log.length}
        <div class="flex items-center gap-3 text-mute"><svg class="w-10 flex-none fill-none stroke-line-2 stroke-[1.6]" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="4" rx="1" /><rect x="5" y="10" width="14" height="4" rx="1" /><rect x="5" y="17" width="14" height="4" rx="1" /></svg><p class="mt-0 mb-2">Pulsa <b>Enviar</b> y mira cómo baja por tu PC, cruza la red y sube por el servidor. Con <b>Paso a paso</b> la animación se para en cada capa.</p></div>
      {:else}
        <ol class="m-0 grid list-none gap-1 p-0">
          {#each LY.log as s, i}
            <li class="flex items-start gap-2"><span class="grid size-5.5 flex-none place-items-center rounded-md font-mono text-[12px] font-bold {NUM[s.n >= 5 ? 7 : s.n]}">{s.n}</span><p class={['m-0 text-[14px]', i === LY.log.length - 1 && LY.busy ? 'text-ink' : 'text-ink-2']}><b>{DEV[s.dev]}, {LAYER_NAME[s.n].toLowerCase()}.</b> {@html s.cap}</p></li>
          {/each}
        </ol>
      {/if}
    </div>
  {:else if UI.view === 'build'}
    <div class={log}>
      <p class="mt-0 mb-2">Pulsa una pieza para ponerla en el siguiente hueco libre. Si te equivocas, pulsa la pieza colocada para devolverla.</p>
      <p class="mt-0 mb-2 text-[14px] text-mute">Recuerda: la cabecera de la capa más baja va la primera, y la FCS al final.</p>
    </div>
  {:else}
    <div class={log}>
      <p class="mt-0 mb-2">Diagnostica <b>de abajo arriba</b>: física, enlace, red, transporte y aplicación. La primera capa que falla es la avería.</p>
      <p class="mt-0 mb-2 text-[14px] text-mute">Cuando lo tengas claro, elige la capa arriba. Cada fallo cuenta.</p>
    </div>
  {/if}
</div>
