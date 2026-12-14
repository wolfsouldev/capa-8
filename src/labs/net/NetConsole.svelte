<script lang="ts">
  import { NL } from './store.svelte';
  import { run } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { isEnd, BCAST, dev as getDev } from '../../engine/net';

  let src = $state('');
  let dst = $state('');
  const ends = $derived(NL.S.devs.filter((d) => isEnd(d.kind)));
  $effect(() => {
    if (!ends.some((d) => d.id === src)) src = ends[0]?.id ?? '';
    const others = ends.filter((d) => d.id !== src);
    if (dst !== BCAST && !others.some((d) => d.id === dst)) dst = others[0]?.id ?? BCAST;
  });
  const nm = (id: string) => getDev(NL.S, id)?.name ?? id;

  function go() {
    if (!src) return;
    const to = dst === BCAST ? null : getDev(NL.S, dst);
    run(src, to ? to.mac : BCAST, to ? to.name : '*');
  }
  const t = $derived(NL.trace);
  const steps = $derived.by(() => {
    if (!t) return [];
    const o: { k: string; s: string }[] = [];
    for (const e of t.evs) {
      if (e.k === 'learn') o.push({ k: 'l', s: `${nm(e.sw)} aprende: la MAC …${t.srcMac.slice(-5)} (${nm(t.src)}) está en su puerto ${e.port}${e.moved ? ' (antes estaba en otro)' : ''}.` });
      if (e.k === 'flood') o.push({ k: 'f', s: e.why === 'hub' ? `${nm(e.dev)} (hub) repite la señal por los puertos ${e.ports.join(', ') || '—'}.` : e.why === 'bcast' ? `${nm(e.dev)}: es un broadcast, sale por los puertos ${e.ports.join(', ') || '—'}.` : `${nm(e.dev)} no conoce el destino: inunda por los puertos ${e.ports.join(', ') || '—'}.` });
      if (e.k === 'forward') o.push({ k: 'o', s: `${nm(e.dev)} conoce el destino: sale solo por el puerto ${e.port}.` });
      if (e.k === 'filter') o.push({ k: 'x', s: `${nm(e.dev)}: el destino está en el puerto por el que entró. La descarta.` });
      if (e.k === 'broken') o.push({ k: 'x', s: `Cable roto entre ${nm(e.from)} y el siguiente equipo: la señal se pierde.` });
      if (e.k === 'nolink') o.push({ k: 'x', s: `${nm(e.dev)} no tiene cable: la trama no sale.` });
      if (e.k === 'loop') o.push({ k: 'x', s: 'Bucle: la trama vuelve a entrar una y otra vez en los switches.' });
    }
    return o;
  });
  const sy: Record<string, string> = { l: '✎', f: '⇶', o: '→', x: '✕' };
  const SYC: Record<string, string> = { l: 'bg-acc-t text-acc-d', o: 'bg-ok-t text-ok', f: 'bg-warn-t text-warn-ink', x: 'bg-bad-t text-bad' };
  const OUTC: Record<string, string> = { ok: 'bg-ok-t border-l-ok', mix: 'bg-warn-t border-l-warn', bad: 'bg-paper border-l-cable-2 text-mute' };
  const LBL = 'grid gap-0.5 text-[12px] font-body text-mute';
  // font: inherit + fuente propia: queda el interlineado heredado
  const SEL = 'leading-[inherit] font-body normal-case tracking-normal text-[15px] text-ink p-2 rounded-lg border-[1.5px] border-field bg-sheet';
  const H5 = 'font-body text-[11px] text-mute mt-4 mb-2 mx-0';
  const FR = 'grid py-1 px-2 rounded-md border';
  const SM = 'text-[9.5px] text-mute';
</script>

<div class="con-body">
  <div class="flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line">
    <label class={LBL}>Desde
      <select class="{SEL} min-w-[110px]" id="ssrc" bind:value={src} disabled={NL.busy}>
        {#each ends as d}<option value={d.id}>{d.name}</option>{:else}<option value="">Sin equipos</option>{/each}
      </select>
    </label>
    <label class={LBL}>Para
      <select class="{SEL} min-w-[110px]" id="sdst" bind:value={dst} disabled={NL.busy}>
        {#each ends.filter((d) => d.id !== src) as d}<option value={d.id}>{d.name}{NL.showMac ? ` (…${d.mac.slice(-5)})` : ''}</option>{/each}
        <option value={BCAST}>Todos (broadcast)</option>
      </select>
    </label>
    <button class="send border-none bg-acc text-on-color font-display font-extrabold text-[16px] py-2 px-4 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none" id="ssend" onclick={go} disabled={NL.busy || !src}>▶ Enviar</button>
    <label class={LBL}>Velocidad
      <select class="{SEL} min-w-0" bind:value={UI.speed}>
        <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
      </select>
    </label>
  </div>
  <div class="flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]" aria-live="polite">
    {#if !t}
      <div class="flex gap-3 items-center text-mute">
        <svg class="w-10 flex-none fill-none stroke-line-2 stroke-[1.5]" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 8l9 6 9-6" /></svg>
        <p class="m-0">Elige quién envía y a quién, y pulsa <b>Enviar</b>. Aquí verás qué hace cada equipo con la trama.</p>
      </div>
    {:else}
      <div class="text-[16px] mb-2">
        <b>{nm(t.src)}</b> → <b>{t.dst === BCAST ? 'todos' : (NL.S.devs.find((d) => d.mac === t.dst)?.name ?? t.dst)}</b>
        {#if NL.showMac}<div class="flex gap-1 mt-2 font-mono text-[11.5px]"><span class="{FR} bg-acc-t border-acc-line"><small class={SM}>MAC destino</small>{t.dst}</span><span class="{FR} bg-acc-t border-acc-line"><small class={SM}>MAC origen</small>{t.srcMac}</span><span class="{FR} bg-sheet-2 border-line"><small class={SM}>Datos</small>«hola»</span></div>{/if}
      </div>
      {#if steps.length}
        <h5 class={H5}>Por el camino</h5>
        <ol class="list-none m-0 p-0 grid gap-1">
          {#each steps as s}<li class="flex gap-2 items-start"><span class={['flex-none size-5.5 rounded-full grid place-items-center text-[12px]', SYC[s.k] ?? 'bg-paper-2']}>{sy[s.k]}</span><p class="m-0 text-[14.5px] text-ink-2">{s.s}</p></li>{/each}
        </ol>
      {/if}
      <h5 class={H5}>Qué le pasa a cada equipo</h5>
      <ul class="list-none m-0 p-0 grid gap-1">
        {#each NL.S.devs.filter((d) => isEnd(d.kind) && d.id !== t.src) as d}
          {@const k = t.got.includes(d.id) ? 'ok' : t.heard.includes(d.id) ? 'mix' : 'bad'}
          <li class={['flex justify-between p-2 rounded-md border-l-4 text-[14.5px]', OUTC[k]]}><b>{d.name}</b><span class="font-mono text-[12px]">{k === 'ok' ? 'La recibe' : k === 'mix' ? 'La oye y la ignora' : 'No le llega'}</span></li>
        {/each}
      </ul>
    {/if}
  </div>
</div>
