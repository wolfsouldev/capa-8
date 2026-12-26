<script lang="ts">
  import { G, pickRow, rows, setFilt, setPt, shown } from './store.svelte';
  import { ms, NN, PTS } from '../../engine/dg';
  import { tree, type Row } from '../../engine/dgcap';
  const all = $derived(rows());
  const v = $derived(shown(all));
  const cur = $derived(v.rows.find((r) => r.p.id === G.row) ?? null);
  const QUICK = ['dns', 'tcp.flags.syn == 1', 'tcp.flags.reset == 1', 'tcp.analysis.flags', 'icmp', 'frame.len > 1400', 'frame.time_delta > 1'];
  const SEG = 'cursor-pointer border-[1.5px] rounded-lg py-1 px-2.5 text-[14px] font-semibold whitespace-nowrap';
  const tone = (r: Row) => (r.p.id === G.row ? 'bg-acc text-on-color' : r.tag === 'rst' ? 'bg-bad text-on-color' : ['retr', 'fast', 'dup', 'gap'].includes(r.tag) ? 'bg-ink text-paper' : r.tag === 'icmp' ? 'bg-warn-t text-warn-ink' : r.p.proto === 'ICMP' ? 'bg-paper-2 text-ink' : r.p.proto === 'DNS' ? 'bg-acc-t text-ink' : r.p.f.startsWith('S') || r.p.f === 'FA' ? 'bg-paper-3 text-ink' : 'bg-sheet text-ink');
  const T = $derived(G.flow?.t);
  /** en qué se fue el tiempo, desde el lado de Ana */
  const parts = $derived.by(() => {
    if (!T || !T.conn) return [];
    const l: [string, number, string][] = [['nombre', T.dns, 'bg-mute'], ['saludo', T.conn - T.dns, 'bg-acc'], ...(T.tls ? [['TLS', T.tls - T.conn, 'bg-warn'] as [string, number, string]] : []), ...(T.first ? [['esperar al servidor', T.first - (T.tls || T.conn), 'bg-bad'] as [string, number, string], ['descargar', T.total - T.first, 'bg-ok'] as [string, number, string]] : [['parada', T.total - (T.tls || T.conn), 'bg-bad'] as [string, number, string]])];
    return l.filter((x) => x[1] > 0.4);
  });
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start text-[15px]">
  <div class="flex flex-wrap gap-1.5 items-center" role="group" aria-label="Dónde se captura">
    <span class="text-[14px] text-mute mr-1">Capturar en</span>
    {#each PTS as p (p)}<button class={[SEG, G.S.pt === p ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink']} aria-pressed={G.S.pt === p} onclick={() => setPt(p)} data-pt={p}>{p === 'srv' ? 'Servidor' : NN[p]}</button>{/each}
  </div>
  <div class="grid gap-1.5">
    <label class="grid gap-0.5 text-[13px] text-mute">Filtro de pantalla
      <input class={['w-full rounded-lg border-[1.5px] py-1.5 px-2.5 font-mono text-[14px] text-ink', !G.filt.trim() ? 'bg-sheet border-ink-2' : v.e ? 'bg-bad-t border-bad' : 'bg-ok-t border-ok']} value={G.filt} placeholder="tcp.port == 443" autocapitalize="off" autocomplete="off" spellcheck="false" onchange={(e) => setFilt(e.currentTarget.value)} data-filt />
    </label>
    {#if v.e}<p class="m-0 text-[14px] text-bad-ink" role="alert" data-filt-err>{v.e}</p>{/if}
    <div class="flex flex-wrap gap-1.5">{#each QUICK as q (q)}<button class="cursor-pointer border border-line-2 bg-sheet-2 text-ink rounded-md py-0.5 px-2 font-mono text-[12.5px] whitespace-nowrap" onclick={() => setFilt(q)} data-quick={q}>{q}</button>{/each}{#if G.filt}<button class="btn sm ghost whitespace-nowrap" onclick={() => setFilt('')} data-filt-clear>Quitar</button>{/if}</div>
  </div>

  {#if !G.pk.length}
    <p class="m-0 p-4 rounded-xl border border-line-2 bg-sheet-2 text-ink-2" data-empty>Todavía no ha pasado nada. Dale a <b>Abrir</b> en «Pruébalo tú», y aquí saldrá cada paquete.</p>
  {:else}
    <p class="m-0 text-[14px] text-mute" data-count={v.rows.length}>{G.what}. Aquí se ven <b class="text-ink">{v.rows.length}</b> de {all.length}{G.pk.length - all.length === 1 ? '. Otro no ha pasado por este punto' : G.pk.length > all.length ? `. Otros ${G.pk.length - all.length} no han pasado por este punto` : ''}.</p>
    {#if parts.length && G.flow}
      <div class="grid gap-1" data-times>
        <div class="flex h-5 rounded-md overflow-hidden border border-line-2" aria-hidden="true">{#each parts as [n, w, k] (n)}<span class={['block min-w-[3px]', k]} style:flex-grow={w}></span>{/each}</div>
        <div class="flex flex-wrap gap-x-4 gap-y-0.5 text-[13.5px] text-ink-2">{#each parts as [n, w, k] (n)}<span class="inline-flex gap-1.5 items-center whitespace-nowrap"><i class={['w-2.5 h-2.5 rounded-sm', k]}></i>{n}: <b class="text-ink">{ms(w)}</b></span>{/each}</div>
      </div>
    {/if}
    <div class="overflow-auto max-h-[330px] rounded-xl border border-line-2 bg-sheet" data-rows>
      <table class="w-full border-collapse text-left font-mono text-[12.5px] [&_td]:py-0.5 [&_td]:px-2 [&_th]:py-1 [&_th]:px-2 whitespace-nowrap">
        <thead class="sticky top-0 bg-paper-2 font-body text-[12.5px] text-ink-2"><tr><th>N.º</th><th>Tiempo</th><th>Origen</th><th>Destino</th><th>Protocolo</th><th>Bytes</th><th>Qué dice</th></tr></thead>
        <tbody>
          {#each v.rows as r (r.p.id)}
            <tr class={['cursor-pointer border-t border-line', tone(r)]} onclick={() => pickRow(r)} data-row={r.p.id} data-tag={r.tag} data-proto={r.p.proto}>
              <td><button class="border-none bg-transparent text-inherit font-inherit p-0 cursor-pointer" aria-label={`Abrir el paquete ${r.n}`}>{r.n}</button></td><td>{(r.t / 1000).toFixed(4)}</td><td>{r.src}</td><td>{r.dst}</td><td>{r.proto}</td><td>{r.len}</td><td>{r.info}{#if r.dead}<span class="ml-2 rounded px-1.5 bg-warn-t text-warn-ink">aquí se queda</span>{/if}</td>
            </tr>
          {:else}<tr><td colspan="7" class="font-body text-[14px] text-mute">{all.length ? 'Ningún paquete cumple el filtro en este punto.' : 'Por aquí no ha pasado nada.'}</td></tr>{/each}
        </tbody>
      </table>
    </div>
    {#if cur}
      <div class="grid gap-1.5" data-tree>
        {#each tree(cur) as l (l.k)}
          <details class="rounded-lg border border-line-2 bg-sheet" open={!['frame', 'eth'].includes(l.k)}>
            <summary class="cursor-pointer py-1.5 px-3 font-semibold text-[14.5px]">{l.t}</summary>
            <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 m-0 py-1.5 px-4 border-t border-line text-[14px] [overflow-wrap:anywhere]">{#each l.l as [a, b] (a)}<dt class="text-mute">{a}</dt><dd class="m-0 font-mono text-[13.5px]">{b}</dd>{/each}</dl>
          </details>
        {/each}
      </div>
    {:else}<p class="m-0 text-[14px] text-mute">Pulsa una línea para abrir el paquete por capas.</p>{/if}
  {/if}
</div>
