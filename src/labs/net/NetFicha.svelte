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
  <h2 class="ttl">{d.name}</h2>
  <dl class="kv">
    <dt>Tipo</dt><dd>{KIND_NAME[d.kind]}</dd>
    {#if isEnd(d.kind) || NL.showMac}<dt>MAC</dt><dd><code>{d.mac}</code></dd>{/if}
    <dt>Puertos</dt><dd>{linksOf(S, d.id).length} de {PORTS[d.kind]} en uso</dd>
  </dl>
  {#if isEnd(d.kind)}
    <p class="note">Un {KIND_NAME[d.kind].toLowerCase()} tiene <b>una sola tarjeta de red</b>: solo admite un cable. Para conectar varios equipos entre sí hace falta un switch.</p>
  {:else if d.kind === 'hub'}
    <p class="note">Un <b>hub</b> es un repetidor: todo lo que entra por un puerto lo copia por todos los demás. No mira direcciones y no tiene tabla.</p>
  {:else}
    <p class="note">Un <b>switch</b> aprende en qué puerto está cada MAC y envía cada trama solo por donde hace falta.</p>
  {/if}

  <h3 class="sh">Cables</h3>
  <ul class="cl">
    {#each linksOf(S, d.id) as k (k.id)}
      {@const o = other(k, d.id)}
      <li class:bad={k.broken && k.seen}>
        <span>{#if !isEnd(d.kind)}<b>puerto {k.a.dev === d.id ? k.a.port : k.b.port}</b> → {/if}{nm(o.dev)}{#if !isEnd(getDev(S, o.dev)?.kind ?? 'pc')} (puerto {o.port}){/if}</span>
        <button class="lk" onclick={() => (NL.sel = { k: 'link', id: k.id })}>ver</button>
      </li>
    {:else}
      <li class="mut">Sin cables. Usa la herramienta <b>Cable</b> de arriba.</li>
    {/each}
  </ul>

  {#if d.kind === 'switch' && NL.showMac}
    <h3 class="sh">Tabla MAC <span>{rows.length} entradas</span></h3>
    <table class="t">
      <thead><tr><th>MAC</th><th>Equipo</th><th>Puerto</th><th>Edad</th></tr></thead>
      <tbody>
        {#each rows as [mac, e]}
          <tr><td><code>{mac}</code></td><td>{byMac(mac)}</td><td>{e.port}</td><td>{S.clock - e.t} s</td></tr>
        {:else}
          <tr><td colspan="4" class="mut">Vacía. Se llena con la MAC de origen de cada trama que entra.</td></tr>
        {/each}
      </tbody>
    </table>
    <div class="row">
      <button class="btn sm" data-age onclick={() => { tick(S, 300); nev.add('aging'); toast('Pasan 5 minutos: las entradas sin tráfico caducan.'); }}>⏱ Pasar 5 minutos</button>
      <button class="btn sm ghost" onclick={() => { S.tables[d.id] = {}; nev.add('clear'); }}>Vaciar tabla</button>
    </div>
  {/if}

  {#if !isEnd(d.kind)}
    <div class="row">
      <button class="btn sm" data-swap onclick={() => { swapKind(S, d.id, d.kind === 'hub' ? 'switch' : 'hub'); nev.add('swap-' + d.kind); toast(`${d.name} ahora es un ${d.kind}.`); }}>
        Cambiar por un {d.kind === 'hub' ? 'switch' : 'hub'}
      </button>
    </div>
  {/if}
  {#if UI.mode === 'libre'}
    <h3 class="sh">Editar</h3>
    <label class="fld">Nombre<input value={d.name} maxlength="14" onchange={rename} /></label>
    <button class="btn sm ghost danger" onclick={() => { removeDev(S, d.id); NL.sel = null; }}>Quitar el equipo</button>
  {/if}
{:else if l}
  {@const a = getDev(S, l.a.dev)}
  {@const b = getDev(S, l.b.dev)}
  <h2 class="ttl">{a?.name} ↔ {b?.name}</h2>
  <dl class="kv">
    <dt>Extremo A</dt><dd>{a?.name}{a && !isEnd(a.kind) ? ` · puerto ${l.a.port}` : ''}</dd>
    <dt>Extremo B</dt><dd>{b?.name}{b && !isEnd(b.kind) ? ` · puerto ${l.b.port}` : ''}</dd>
    <dt>Estado</dt><dd>{l.broken && l.seen ? '✕ roto: la señal no pasa' : l.broken ? 'sin comprobar' : 'parece bien'}</dd>
  </dl>
  <p class="note">Un cable no avisa cuando se estropea. La única forma de saberlo es enviar tráfico y ver dónde se pierde.</p>
  <div class="row">
    <button class="btn sm" data-repair onclick={repair}>Cambiar el cable</button>
    <button class="btn sm ghost" onclick={() => { disconnect(S, l.id); NL.sel = null; nev.add('uncable'); }}>Desconectar</button>
  </div>
{:else}
  <p class="mut">Pulsa un equipo o un cable del laboratorio para ver sus datos aquí.</p>
{/if}

<style>
  .kick { font-family: var(--fb); font-size: 11.5px; color: var(--mute); }
  .ttl { font-size: 24px; margin: 4px 0 8px; }
  .kv { display: grid; grid-template-columns: 90px 1fr; gap: 8px 8px; margin: 0 0 12px; font-size: 15px; }
  .kv dt { color: var(--mute); }
  .kv dd { margin: 0; }
  .note { font-size: 14.5px; color: var(--ink-2); background: var(--sheet-2); border-left: 3px solid var(--l2); padding: 8px 12px; border-radius: 0 8px 8px 0; }
  .sh { display: flex; justify-content: space-between; align-items: baseline; font-size: 17px; margin: 16px 0 8px; padding-bottom: 4px; border-bottom: 1.5px dashed var(--line-2); }
  .sh span { font-family: var(--fm); font-size: 13px; color: var(--mute); }
  .cl { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; font-size: 15px; }
  .cl li { display: flex; justify-content: space-between; gap: 8px; padding: 8px 8px; background: var(--sheet-2); border-radius: 6px; }
  .cl li.bad { background: var(--bad-t); }
  .lk { border: none; background: none; color: var(--acc); cursor: pointer; text-decoration: underline; font-size: 14px; }
  .t { width: 100%; border-collapse: collapse; font-size: 13.5px; margin-bottom: 8px; }
  .t th { text-align: left; font-family: var(--fm); font-size: 11px; color: var(--mute); font-weight: 600; padding: 4px 8px; border-bottom: 1px solid var(--line); }
  .t td { padding: 4px 8px; border-bottom: 1px solid var(--paper-2); }
  .t code { font-size: 11.5px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
  .fld { display: grid; gap: 4px; font-size: 14px; color: var(--mute); margin-bottom: 8px; }
  .fld input { font: inherit; font-size: 15px; padding: 8px 8px; border-radius: 8px; border: 1.5px solid var(--field); background: var(--sheet); color: var(--ink); }
  .danger { color: var(--bad); }
</style>
