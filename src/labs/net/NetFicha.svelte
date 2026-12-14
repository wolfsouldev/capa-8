<script lang="ts">
  import { NL, nev } from './store.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { dev as getDev, linksOf, other, isEnd, disconnect, removeDev, swapKind, KIND_NAME, PORTS, tick } from '../../engine/net';

  const S = $derived(NL.S);
  const d = $derived(NL.sel?.k === 'dev' ? getDev(S, NL.sel.id) : undefined);
  const l = $derived(NL.sel?.k === 'link' ? S.links.find((x) => x.id === NL.sel!.id) : undefined);
  const nm = (id: string) => getDev(S, id)?.name ?? id;
  const rows = $derived(d && d.kind === 'switch' ? Object.entries(S.tables[d.id] || {}).sort((a, b) => a[1].port - b[1].port) : []);
  const byMac = (m: string) => S.devs.find((x) => x.mac === m)?.name ?? '?';

  const KV = 'grid grid-cols-[90px_1fr] gap-2 m-0 mb-3 text-[15px]';
  const NOTE = 'text-[14.5px] text-ink-2 bg-sheet-2 border-l-[3px] border-l-l2 py-2 px-3 rounded-r-lg';
  const SH = 'flex justify-between items-baseline text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const TH = 'text-left font-mono text-[11px] text-mute font-semibold py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2';
  const ROW = 'flex flex-wrap gap-2 my-2 mx-0';
  const TTL = 'text-[24px] mt-1 mb-2 mx-0';

  function repair() {
    if (!l) return;
    l.broken = false;
    l.seen = false;
    nev.add('repair');
    toast('Cable cambiado por uno nuevo.', 'g');
  }
  function rename(e: Event) {
    if (!d) return;
    const v = (e.target as HTMLInputElement).value.trim().slice(0, 14);
    if (!v) return;
    if (S.devs.some((x) => x !== d && x.name === v)) return toast('Ya hay un equipo con ese nombre.', 'e');
    d.name = v;
  }
</script>

{#if d}
  <h2 class={TTL}>{d.name}</h2>
  <dl class={KV}>
    <dt class="text-mute">Tipo</dt><dd class="m-0">{KIND_NAME[d.kind]}</dd>
    {#if isEnd(d.kind) || NL.showMac}<dt class="text-mute">MAC</dt><dd class="m-0"><code>{d.mac}</code></dd>{/if}
    <dt class="text-mute">Puertos</dt><dd class="m-0">{linksOf(S, d.id).length} de {PORTS[d.kind]} en uso</dd>
  </dl>
  {#if isEnd(d.kind)}
    <p class={NOTE}>Un {KIND_NAME[d.kind].toLowerCase()} tiene <b>una sola tarjeta de red</b>: solo admite un cable. Para conectar varios equipos entre sí hace falta un switch.</p>
  {:else if d.kind === 'hub'}
    <p class={NOTE}>Un <b>hub</b> es un repetidor: todo lo que entra por un puerto lo copia por todos los demás. No mira direcciones y no tiene tabla.</p>
  {:else}
    <p class={NOTE}>Un <b>switch</b> aprende en qué puerto está cada MAC y envía cada trama solo por donde hace falta.</p>
  {/if}

  <h3 class={SH}>Cables</h3>
  <ul class="list-none m-0 p-0 grid gap-1 text-[15px]">
    {#each linksOf(S, d.id) as k (k.id)}
      {@const o = other(k, d.id)}
      <li class={['flex justify-between gap-2 p-2 rounded-md', k.broken && k.seen ? 'bg-bad-t' : 'bg-sheet-2']}>
        <span>{#if !isEnd(d.kind)}<b>puerto {k.a.dev === d.id ? k.a.port : k.b.port}</b> → {/if}{nm(o.dev)}{#if !isEnd(getDev(S, o.dev)?.kind ?? 'pc')} (puerto {o.port}){/if}</span>
        <button class="border-none bg-transparent text-acc cursor-pointer underline text-[14px]" onclick={() => (NL.sel = { k: 'link', id: k.id })}>ver</button>
      </li>
    {:else}
      <li class="mut flex justify-between gap-2 p-2 rounded-md bg-sheet-2">Sin cables. Usa la herramienta <b>Cable</b> de arriba.</li>
    {/each}
  </ul>

  {#if d.kind === 'switch' && NL.showMac}
    <h3 class={SH}>Tabla MAC <span class="font-mono text-[13px] text-mute">{rows.length} entradas</span></h3>
    <table class="w-full border-collapse text-[13.5px] mb-2">
      <thead><tr><th class={TH}>MAC</th><th class={TH}>Equipo</th><th class={TH}>Puerto</th><th class={TH}>Edad</th></tr></thead>
      <tbody>
        {#each rows as [mac, e]}
          <tr><td class={TD}><code class="text-[11.5px]">{mac}</code></td><td class={TD}>{byMac(mac)}</td><td class={TD}>{e.port}</td><td class={TD}>{S.clock - e.t} s</td></tr>
        {:else}
          <tr><td colspan="4" class="mut {TD}">Vacía. Se llena con la MAC de origen de cada trama que entra.</td></tr>
        {/each}
      </tbody>
    </table>
    <div class={ROW}>
      <button class="btn sm" data-age onclick={() => { tick(S, 300); nev.add('aging'); toast('Pasan 5 minutos: las entradas sin tráfico caducan.'); }}>⏱ Pasar 5 minutos</button>
      <button class="btn sm ghost" onclick={() => { S.tables[d.id] = {}; nev.add('clear'); }}>Vaciar tabla</button>
    </div>
  {/if}

  {#if !isEnd(d.kind)}
    <div class={ROW}>
      <button class="btn sm" data-swap onclick={() => { swapKind(S, d.id, d.kind === 'hub' ? 'switch' : 'hub'); nev.add('swap-' + d.kind); toast(`${d.name} ahora es un ${d.kind}.`); }}>
        Cambiar por un {d.kind === 'hub' ? 'switch' : 'hub'}
      </button>
    </div>
  {/if}
  {#if UI.mode === 'libre'}
    <h3 class={SH}>Editar</h3>
    <label class="grid gap-1 text-[14px] text-mute mb-2">Nombre<input class="leading-[inherit] [font-family:inherit] text-[15px] p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink" value={d.name} maxlength="14" onchange={rename} /></label>
    <button class="btn sm ghost text-bad" onclick={() => { removeDev(S, d.id); NL.sel = null; }}>Quitar el equipo</button>
  {/if}
{:else if l}
  {@const a = getDev(S, l.a.dev)}
  {@const b = getDev(S, l.b.dev)}
  <h2 class={TTL}>{a?.name} ↔ {b?.name}</h2>
  <dl class={KV}>
    <dt class="text-mute">Extremo A</dt><dd class="m-0">{a?.name}{a && !isEnd(a.kind) ? ` · puerto ${l.a.port}` : ''}</dd>
    <dt class="text-mute">Extremo B</dt><dd class="m-0">{b?.name}{b && !isEnd(b.kind) ? ` · puerto ${l.b.port}` : ''}</dd>
    <dt class="text-mute">Estado</dt><dd class="m-0">{l.broken && l.seen ? '✕ roto: la señal no pasa' : l.broken ? 'sin comprobar' : 'parece bien'}</dd>
  </dl>
  <p class={NOTE}>Un cable no avisa cuando se estropea. La única forma de saberlo es enviar tráfico y ver dónde se pierde.</p>
  <div class={ROW}>
    <button class="btn sm" data-repair onclick={repair}>Cambiar el cable</button>
    <button class="btn sm ghost" onclick={() => { disconnect(S, l.id); NL.sel = null; nev.add('uncable'); }}>Desconectar</button>
  </div>
{:else}
  <p class="mut">Pulsa un equipo o un cable del laboratorio para ver sus datos aquí.</p>
{/if}
