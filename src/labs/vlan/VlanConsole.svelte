<script lang="ts">
  import { V, frames, fmt, pn } from '../../modules/vlan/engine.svelte';
  import { VS, send, color } from './state.svelte';
  import { UI } from '../shell/ui.svelte';

  const S = $derived(V.S);
  const ps = $derived(Object.keys(S.dev).map(Number).sort((a, b) => a - b));
  let fr = $state('');
  $effect(() => {
    if (VS.src == null || !ps.includes(VS.src)) VS.src = ps.length ? ps[0] : null;
  });
  const opts = $derived(VS.src != null && S.dev[VS.src] ? frames(S.dev[VS.src]) : []);
  $effect(() => {
    if (!opts.some((t) => (t == null ? '' : String(t)) === fr)) fr = opts.length ? (opts[0] == null ? '' : String(opts[0])) : '';
  });
  const r = $derived(VS.res);
  const lab: Record<string, string> = { s: 'Entrada', o: 'Reenvío', x: 'Descartada', w: 'Atención' };
  const sy: Record<string, string> = { s: '→', o: '✓', x: '✕', w: '!' };
  const ord = (d: any) => (!d.dev ? 3 : d.ok && !d.mix ? 0 : d.mix ? 1 : 2);
  function go() {
    if (VS.src == null) return;
    send(VS.src, fr === '' ? null : Number(fr));
  }
</script>

{#snippet vp(v: number | null, txt: string)}
  <span class="vp" class:u={v == null}><i style="background:{color(v)}"></i>{txt}</span>
{/snippet}

<div class="con-body">
  <div class="ctl">
    <label>Desde
      <select id="ssrc" bind:value={VS.src} disabled={VS.busy}>
        {#each ps as p}<option value={p}>{S.dev[p].name} ({p})</option>{:else}<option value={null}>Sin equipos</option>{/each}
      </select>
    </label>
    <label>Trama
      <select id="sfr" bind:value={fr} disabled={VS.busy}>
        {#each opts as t}<option value={t == null ? '' : String(t)}>{t == null ? 'Sin etiqueta' + (VS.src != null && S.dev[VS.src]?.nat != null ? ` (red ${S.dev[VS.src].nat})` : '') : 'VID ' + t}</option>{/each}
      </select>
    </label>
    <button class="send" id="ssend" onclick={go} disabled={VS.busy || VS.src == null}>▶ Enviar</button>
    <label class="spd">Velocidad
      <select bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
    </label>
    <button class="stp" id="stepBtn" class:on={UI.step} onclick={() => (UI.step = !UI.step)} title="Avanzar la animación paso a paso">Paso a paso</button>
  </div>
  <div class="log" aria-live="polite">
    {#if !r}
      <div class="empty">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 8l9 6 9-6" /></svg>
        <p>Elige un equipo en <b>Desde</b> y pulsa <b>Enviar</b>. Aquí verás, paso a paso, qué hace el switch con la trama.</p>
      </div>
    {:else}
      {@const d0 = S.dev[r.src]}
      <div class="lh"><b>{d0 ? d0.name : pn(r.src)}</b><span>envía</span>{@render vp(r.tag, r.tag == null ? 'sin etiqueta' : 'VID ' + r.tag)}<span>por {pn(r.src)}</span><span class="tm">{VS.at}</span></div>
      <h5>Dentro del switch</h5>
      <ol class="tl">
        {#each r.steps.filter((x) => x.k !== 'i') as x}<li class={x.k}><span class="dt">{sy[x.k]}</span><div><small>{lab[x.k]}</small><p>{x.t}</p></div></li>{/each}
      </ol>
      {#if !r.drop && r.del.length}
        {@const withDev = r.del.filter((d) => d.dev).sort((a, b) => ord(a) - ord(b))}
        {@const empty = r.del.filter((d) => !d.dev).map((d) => d.port)}
        {#if withDev.length}
          <h5>Qué le llega a cada equipo</h5>
          <ul class="outs">
            {#each withDev as d}
              {@const k = d.ok ? (d.mix ? 'mix' : 'ok') : 'bad'}
              <li class={k}>
                <div class="orow"><span class="pc">{pn(d.port)}</span><b>{d.dev!.name}</b>{#if d.mode === 'untagged'}{@render vp(null, 'sin etiqueta')}{:else}{@render vp(r.vid, 'VID ' + r.vid)}{/if}<span class="st">{k === 'ok' ? 'La recibe' : k === 'mix' ? 'Mezclada' : 'La descarta'}</span></div>
                <p>{d.why}</p>
              </li>
            {/each}
          </ul>
        {/if}
        {#if empty.length}<p class="miss">También sale por {fmt(empty)}, pero ahí no hay ningún equipo conectado.</p>{/if}
      {/if}
      {#if !r.drop && r.miss.length}<p class="miss">No le llega a <b>{r.miss.map((p) => S.dev[p]?.name).join(', ')}</b>: sus puertos no son miembros de la VLAN {r.vid}.</p>{/if}
    {/if}
  </div>
</div>

<style>
  .ctl { display: flex; flex-wrap: wrap; gap: 8px 8px; align-items: flex-end; padding: 8px 12px; border-bottom: 1px solid var(--line); }
  label { display: grid; gap: 2px; font-size: 12px; font-family: var(--fb); color: var(--mute); }
  select { font: inherit; font-family: var(--fb); text-transform: none; letter-spacing: 0; font-size: 15px; color: var(--ink); padding: 8px 8px; border-radius: 8px; border: 1.5px solid var(--field); background: var(--sheet); min-width: 100px; }
  .send { border: none; background: var(--acc); color: var(--on-color); font-family: var(--fd); font-weight: 800; font-size: 16px; padding: 8px 16px; border-radius: 999px; cursor: pointer; box-shadow: 0 2px 0 var(--acc-d); }
  .send:disabled { opacity: 0.55; cursor: not-allowed; background: var(--mute); box-shadow: none; }
  .spd select { min-width: 0; }
  .stp { border: 1.5px solid var(--line-2); background: var(--sheet); border-radius: 999px; padding: 8px 12px; font-family: var(--fd); font-weight: 700; font-size: 13px; cursor: pointer; color: var(--ink-2); }
  .stp.on { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .log { flex: 1; overflow: auto; padding: 12px 16px 16px; font-size: 15px; }
  .empty { display: flex; gap: 12px; align-items: center; color: var(--mute); }
  .empty svg { width: 40px; flex: none; fill: none; stroke: var(--line-2); stroke-width: 1.5; }
  .empty p { margin: 0; }
  .lh { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 15.5px; }
  .lh .tm { margin-left: auto; font-family: var(--fm); font-size: 11px; color: var(--mute); }
  .vp { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border-radius: 999px; font-family: var(--fm); font-size: 12px; background: var(--acc-t); border: 1px solid var(--acc-line); }
  .vp.u { background: var(--paper); border-color: var(--line); }
  .vp i { width: 9px; height: 9px; border-radius: 50%; }
  h5 { font-family: var(--fb); font-size: 11px; color: var(--mute); margin: 16px 0 8px; }
  .tl { list-style: none; margin: 0; padding: 0 0 0 4px; display: grid; gap: 8px; }
  .tl li { display: flex; gap: 8px; }
  .dt { flex: none; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 700; background: var(--acc-t); color: var(--acc-d); }
  .tl li.o .dt { background: var(--ok-t); color: var(--ok); }
  .tl li.x .dt { background: var(--bad-t); color: var(--bad); }
  .tl li.w .dt { background: var(--warn-t); color: var(--warn-ink); }
  .tl small { font-family: var(--fb); font-size: 10.5px; color: var(--mute); }
  .tl p { margin: 0; font-size: 14.5px; color: var(--ink-2); }
  .outs { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .outs li { padding: 8px 8px; border-radius: 8px; border-left: 4px solid; }
  .outs li.ok { background: var(--ok-t); border-color: var(--ok); }
  .outs li.mix { background: var(--warn-t); border-color: var(--warn); }
  .outs li.bad { background: var(--bad-t); border-color: var(--bad); }
  .orow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .orow .pc { font-family: var(--fm); font-size: 11.5px; color: var(--mute); }
  .orow .st { margin-left: auto; font-family: var(--fm); font-size: 11.5px; font-weight: 600; }
  .outs p { margin: 4px 0 0; font-size: 14px; color: var(--ink-2); }
  .miss { font-size: 14px; color: var(--mute); margin: 8px 0 0; }
</style>
