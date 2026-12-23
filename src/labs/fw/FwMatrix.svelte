<script lang="ts">
  import { G, gev, nameOf } from './store.svelte';
  import { test } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { probe, reach, host, destIp, DESTS, SOURCES, WANT, ifc, type Dest } from '../../engine/fw';

  const S = $derived(G.S);
  $effect(() => {
    gev.add('view-dash');
  });
  type Cell = { k: 'na' | 'ok' | 'no' | 'ref' | 'other'; t: string };
  function cell(from: string, d: Dest): Cell {
    const v = probe(S, from, d);
    if (!v) return { k: 'na', t: '' };
    if (reach(S, from, d)) return { k: 'ok', t: '✓' };
    if (v.res === 'ok') return { k: 'other', t: '≠' };
    return v.res === 'timeout' ? { k: 'no', t: '✕' } : { k: 'ref', t: '⟂' };
  }
  const grid = $derived(SOURCES.map((f) => ({ f, cells: DESTS.map((d) => ({ d: d.id, ...cell(f, d.id) })) })));
  const C: Record<Cell['k'], string> = {
    ok: 'bg-ok-t text-ok-ink',
    no: 'bg-bad-t text-bad-ink',
    ref: 'bg-warn-t text-warn-ink',
    other: 'bg-acc-t text-acc-d',
    na: 'bg-paper-2 text-mute',
  };
  function pick(from: string, d: Dest) {
    G.cell = { from, dest: d };
    gev.add('cell');
    gev.add(`cell-${from}-${d}`);
  }
  const sel = $derived(G.cell ? probe(S, G.cell.from, G.cell.dest) : null);
  const selIp = $derived(G.cell ? destIp(host(G.cell.from)!, G.cell.dest) : null);
  function show() {
    if (!G.cell) return;
    test(G.cell.from, G.cell.dest);
    UI.view = 'lab';
  }
  function goRule() {
    if (!sel) return;
    G.ptab = sel.hit.iface;
    UI.view = 'panel';
    G.last = { v: sel, from: G.cell!.from, dest: G.cell!.dest };
    gev.add('cell-rule');
  }
  const TH = 'text-[12px] text-mute font-normal py-1 px-1.5 border-b border-line align-bottom';
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <section class="grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3">
    <div class="flex flex-wrap gap-2 items-baseline">
      <h3 class="m-0 font-display text-[17px]">Matriz de acceso</h3>
      <span class="text-[13.5px] text-mute">quién llega a qué con las reglas <b>aplicadas</b>; pulsa una casilla para ver qué regla decide</span>
    </div>
    <div class="overflow-x-auto">
      <table class="border-collapse" data-matrix>
        <thead>
          <tr>
            <th class={[TH, 'text-left']}>Desde ↓ / a →</th>
            {#each DESTS as d (d.id)}<th class={[TH, 'max-w-[6.5em] leading-tight text-center']}>{d.short}</th>{/each}
          </tr>
        </thead>
        <tbody>
          {#each grid as row (row.f)}
            <tr>
              <th class="text-left text-[13.5px] font-semibold py-1 px-2 border-b border-paper-2 whitespace-nowrap">{nameOf(row.f)} <span class="font-mono font-normal text-[11px] text-mute">{host(row.f)!.zone === 'inet' ? 'Internet' : ifc(host(row.f)!.zone as 'lan').name}</span></th>
              {#each row.cells as c (c.d)}
                <td class="p-0.5 border-b border-paper-2">
                  {#if c.k === 'na'}
                    <span class="mx-auto grid place-items-center w-11 h-9 rounded-md bg-paper-2 text-mute text-[12px]">-</span>
                  {:else}
                    <button class={['mx-auto grid place-items-center w-11 h-9 rounded-md font-bold text-[16px] cursor-pointer border-2', C[c.k], G.cell?.from === row.f && G.cell?.dest === c.d ? 'border-ink' : 'border-transparent hover:border-ink-2']} onclick={() => pick(row.f, c.d)} aria-label={`${nameOf(row.f)} a ${DESTS.find((d) => d.id === c.d)!.label}: ${c.k === 'ok' ? 'llega' : c.k === 'no' ? 'bloqueado' : c.k === 'ref' ? 'rechazado o cerrado' : 'llega a otro sitio'}`} data-cell={`${row.f}:${c.d}`} data-res={c.k}>{c.t}</button>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="m-0 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2">
      <span><b class="text-ok-ink">✓</b> llega</span><span><b class="text-bad-ink">✕</b> bloqueado: sin respuesta</span><span><b class="text-warn-ink">⟂</b> rechazado o puerto cerrado</span><span><b class="text-acc-d">≠</b> contesta otro equipo</span><span><b class="text-mute">-</b> no aplica</span>
    </p>
  </section>

  {#if G.cell && sel}
    {@const d = DESTS.find((x) => x.id === G.cell!.dest)!}
    <section class="grid gap-2 rounded-xl border-[1.5px] border-acc bg-sheet p-3" data-why>
      <h3 class="m-0 font-display text-[16px]">{nameOf(G.cell.from)} → {d.label}</h3>
      <p class="m-0 font-mono text-[13px] text-ink-2">{host(G.cell.from)!.ip} → {selIp}{sel.fwd ? ` (redirigido a ${sel.dst}:${sel.port})` : ''}, {d.p.toUpperCase()} {d.port}</p>
      <p class="m-0 text-[14.5px]">{sel.why}</p>
      {#if sel.res === 'ok' && sel.target !== WANT[G.cell.dest]}<p class="m-0 text-[14px] text-acc-d">Contesta {nameOf(sel.target ?? '')}, no {nameOf(WANT[G.cell.dest])}.</p>{/if}
      <div class="flex flex-wrap gap-2">
        <button class="btn sm" onclick={show} data-cell-show>Verlo en el mapa</button>
        {#if sel.hit.idx >= 0 || sel.hit.sys === 'default' || sel.hit.sys === 'antilock' || sel.hit.sys === 'private'}<button class="btn sm ghost whitespace-nowrap" onclick={goRule} data-cell-rule>Ir a la regla ({ifc(sel.hit.iface).name})</button>{/if}
      </div>
    </section>
  {/if}
</div>
