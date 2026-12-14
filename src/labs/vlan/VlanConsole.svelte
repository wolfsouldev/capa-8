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
  const lbl = 'grid gap-0.5 font-body text-[12px] text-mute';
  const sel = 'p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink font-body text-[15px] leading-[inherit] tracking-[0]';
  const dt: Record<string, string> = { s: 'bg-acc-t text-acc-d', o: 'bg-ok-t text-ok', x: 'bg-bad-t text-bad', w: 'bg-warn-t text-warn-ink' };
  const out: Record<string, string> = { ok: 'bg-ok-t border-ok', mix: 'bg-warn-t border-warn', bad: 'bg-bad-t border-bad' };
  const h5 = 'mt-4 mb-2 font-body text-[11px] text-mute';
  const miss = 'mt-2 mb-0 text-[14px] text-mute';
</script>

{#snippet vp(v: number | null, txt: string)}
  <span class={['inline-flex items-center gap-1 px-2 py-px rounded-full border font-mono text-[12px]', v == null ? 'bg-paper border-line' : 'bg-acc-t border-acc-line']}><i class="size-[9px] rounded-full" style="background:{color(v)}"></i>{txt}</span>
{/snippet}

<div class="con-body">
  <div class="flex flex-wrap items-end gap-2 px-3 py-2 border-b border-line">
    <label class={lbl}>Desde
      <select class="{sel} min-w-[100px]" id="ssrc" bind:value={VS.src} disabled={VS.busy}>
        {#each ps as p}<option value={p}>{S.dev[p].name} ({p})</option>{:else}<option value={null}>Sin equipos</option>{/each}
      </select>
    </label>
    <label class={lbl}>Trama
      <select class="{sel} min-w-[100px]" id="sfr" bind:value={fr} disabled={VS.busy}>
        {#each opts as t}<option value={t == null ? '' : String(t)}>{t == null ? 'Sin etiqueta' + (VS.src != null && S.dev[VS.src]?.nat != null ? ` (red ${S.dev[VS.src].nat})` : '') : 'VID ' + t}</option>{/each}
      </select>
    </label>
    <button class="send px-4 py-2 rounded-full border-0 bg-acc text-on-color font-display font-extrabold text-[16px] cursor-pointer shadow-[0_2px_0_var(--acc-d)] disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none" id="ssend" onclick={go} disabled={VS.busy || VS.src == null}>▶ Enviar</button>
    <label class={lbl}>Velocidad
      <select class="{sel} min-w-0" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
    </label>
    <button class={['px-3 py-2 rounded-full border-[1.5px] font-display font-bold text-[13px] cursor-pointer', UI.step ? 'bg-ink text-paper border-ink' : 'bg-sheet text-ink-2 border-line-2']} id="stepBtn" onclick={() => (UI.step = !UI.step)} title="Avanzar la animación paso a paso">Paso a paso</button>
  </div>
  <div class="flex-1 overflow-auto px-4 pt-3 pb-4 text-[15px]" aria-live="polite">
    {#if !r}
      <div class="flex items-center gap-3 text-mute">
        <svg class="w-10 flex-none fill-none stroke-line-2 stroke-[1.5]" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 8l9 6 9-6" /></svg>
        <p class="m-0">Elige un equipo en <b>Desde</b> y pulsa <b>Enviar</b>. Aquí verás, paso a paso, qué hace el switch con la trama.</p>
      </div>
    {:else}
      {@const d0 = S.dev[r.src]}
      <div class="flex flex-wrap items-center gap-2 text-[15.5px]"><b>{d0 ? d0.name : pn(r.src)}</b><span>envía</span>{@render vp(r.tag, r.tag == null ? 'sin etiqueta' : 'VID ' + r.tag)}<span>por {pn(r.src)}</span><span class="ml-auto font-mono text-[11px] text-mute">{VS.at}</span></div>
      <h5 class={h5}>Dentro del switch</h5>
      <ol class="grid gap-2 list-none m-0 pl-1">
        {#each r.steps.filter((x) => x.k !== 'i') as x}<li class="flex gap-2"><span class="grid flex-none size-6 place-items-center rounded-full text-[12px] font-bold {dt[x.k] || dt.s}">{sy[x.k]}</span><div><small class="font-body text-[10.5px] text-mute">{lab[x.k]}</small><p class="m-0 text-[14.5px] text-ink-2">{x.t}</p></div></li>{/each}
      </ol>
      {#if !r.drop && r.del.length}
        {@const withDev = r.del.filter((d) => d.dev).sort((a, b) => ord(a) - ord(b))}
        {@const empty = r.del.filter((d) => !d.dev).map((d) => d.port)}
        {#if withDev.length}
          <h5 class={h5}>Qué le llega a cada equipo</h5>
          <ul class="grid gap-2 list-none m-0 p-0">
            {#each withDev as d}
              {@const k = d.ok ? (d.mix ? 'mix' : 'ok') : 'bad'}
              <li class="p-2 rounded-lg border-l-4 {out[k]}">
                <div class="flex flex-wrap items-center gap-2"><span class="font-mono text-[11.5px] text-mute">{pn(d.port)}</span><b>{d.dev!.name}</b>{#if d.mode === 'untagged'}{@render vp(null, 'sin etiqueta')}{:else}{@render vp(r.vid, 'VID ' + r.vid)}{/if}<span class="ml-auto font-mono text-[11.5px] font-semibold">{k === 'ok' ? 'La recibe' : k === 'mix' ? 'Mezclada' : 'La descarta'}</span></div>
                <p class="mt-1 mb-0 text-[14px] text-ink-2">{d.why}</p>
              </li>
            {/each}
          </ul>
        {/if}
        {#if empty.length}<p class={miss}>También sale por {fmt(empty)}, pero ahí no hay ningún equipo conectado.</p>{/if}
      {/if}
      {#if !r.drop && r.miss.length}<p class={miss}>No le llega a <b>{r.miss.map((p) => S.dev[p]?.name).join(', ')}</b>: sus puertos no son miembros de la VLAN {r.vid}.</p>{/if}
    {/if}
  </div>
</div>
