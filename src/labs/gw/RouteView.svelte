<script lang="ts">
  import { G, gev, node, routeQuery, noteQuery, mainIf, rkey, isDefault, maskStr, table, usable, WAN, ipOf } from './store.svelte';
  import { isIp, netOf } from '../../engine/term/net';
  import type { GRoute } from '../../engine/gw';

  const who = $derived(node(G.rqWho) ?? node(G.src) ?? node('pc-a') ?? G.S.nodes.find((n) => n.kind !== 'router'));
  $effect(() => {
    if (who && G.rqWho !== who.id) G.rqWho = who.id;
  });
  let dst = $state(G.rq);
  const q = $derived(who && isIp(G.rq) ? routeQuery(who.id, G.rq) : null);
  const me = $derived(who ? mainIf(who) : undefined);
  const rows = $derived(q?.rows ?? (who ? table(who).map((r) => ({ r, ok: usable(who, r), hit: false })) : []));
  const same = (a: GRoute | null | undefined, b: GRoute) => !!a && rkey(a) === rkey(b) && a.via === b.via && a.dev === b.dev;

  function ask(ip = dst.trim()) {
    dst = ip;
    if (!who || !isIp(ip)) {
      G.rq = '';
      return;
    }
    G.rq = ip;
    noteQuery(who.id, ip);
  }
  function setWho(id: string) {
    G.rqWho = id;
    gev.add('rq-who-' + id);
    if (isIp(G.rq)) noteQuery(id, G.rq);
  }
  function setFmt(f: 'linux' | 'win') {
    G.fmt = f;
    gev.add('fmt-' + f);
  }
  const chips = $derived.by(() => {
    const out: string[] = [];
    const ends = G.S.nodes.filter((n) => n.id !== who?.id && n.kind !== 'router' && ipOf(n));
    const loc = ends.find((n) => me && n.ifs.some((i) => i.seg === me.seg));
    const rem = ends.find((n) => me && !n.ifs.some((i) => i.seg === me.seg) && n.id !== 'pc-t');
    if (loc) out.push(ipOf(loc));
    if (rem) out.push(ipOf(rem));
    if (G.S.nodes.some((n) => n.id === 'pc-t')) out.push(ipOf(node('pc-t')));
    out.push(WAN[0].ip, '8.8.8.8');
    return out.filter((x, i) => x && out.indexOf(x) === i);
  });
  const and = (r: GRoute) => netOf(G.rq, r.prefix);
  const ifIp = (r: GRoute) => who?.ifs.find((i) => i.name === r.dev)?.ip ?? '';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1.5 px-2 border-b-2 border-line whitespace-nowrap';
  const TD = 'py-2 px-2 border-b border-paper-3 align-top font-mono text-[14px] max-sm:text-[12.5px]';
  const SEG = 'border-[1.5px] rounded-lg py-1 px-2.5 text-[13.5px] font-semibold cursor-pointer bg-sheet border-line-2 text-ink-2 aria-checked:bg-ink aria-checked:text-paper aria-checked:border-ink';
</script>

<!-- el select lleva una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start" data-routes>
  <div class="flex flex-wrap gap-x-4 gap-y-2 items-end">
    <label class="grid gap-0.5 text-[13px] text-mute">Tabla de
      <select class="appearance-auto" value={who?.id} onchange={(e) => setWho((e.currentTarget as HTMLSelectElement).value)} id="rqwho">
        {#each G.S.nodes.filter((n) => ipOf(n)) as n (n.id)}<option value={n.id}>{n.name}</option>{/each}
      </select>
    </label>
    <div class="grid gap-0.5 text-[13px] text-mute">Formato
      <div class="flex gap-1" role="radiogroup" aria-label="Formato de la tabla">
        <button class={SEG} role="radio" aria-checked={G.fmt === 'linux'} onclick={() => setFmt('linux')} data-fmt="linux">Linux (ip route)</button>
        <button class={SEG} role="radio" aria-checked={G.fmt === 'win'} onclick={() => setFmt('win')} data-fmt="win">Windows (route print)</button>
      </div>
    </div>
  </div>

  <form class="flex flex-wrap gap-2 items-end" onsubmit={(e) => (e.preventDefault(), ask())}>
    <label class="grid gap-0.5 text-[13px] text-mute">¿Por dónde sale un paquete a…?
      <input class="leading-[inherit] font-mono text-[15px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-[11em]" bind:value={dst} placeholder="192.168.20.30" autocomplete="off" spellcheck="false" id="rqdst" />
    </label>
    <button class="btn sm" type="submit" data-rq>Buscar ruta</button>
    <span class="flex flex-wrap gap-1.5">
      {#each chips as c (c)}<button type="button" class="chip font-mono text-[13px] cursor-pointer" onclick={() => ask(c)} data-rq-chip={c}>{c}</button>{/each}
    </span>
  </form>

  {#if who}
    <div class="overflow-x-auto">
      <table class="w-full border-collapse min-w-[560px]" data-rtable>
        <thead>
          {#if G.fmt === 'linux'}
            <tr><th class={TH}>Destino</th><th class={TH}>Gateway</th><th class={TH}>Interfaz</th><th class={TH}>Origen</th>{#if q}<th class={TH}>¿{G.rq} está ahí?</th>{/if}</tr>
          {:else}
            <tr><th class={TH}>Destino de red</th><th class={TH}>Máscara de red</th><th class={TH}>Puerta de enlace</th><th class={TH}>Interfaz</th><th class={TH}>Métrica</th>{#if q}<th class={TH}>¿Coincide?</th>{/if}</tr>
          {/if}
        </thead>
        <tbody>
          {#each rows as row (rkey(row.r) + (row.r.via ?? '') + row.r.dev)}
            {@const r = row.r}
            {@const win = !!q && same(q.win, r)}
            <tr class={[win ? 'bg-acc-t' : '', q && !row.hit ? 'opacity-60' : '']} data-row={rkey(r)} data-win={win || undefined}>
              {#if G.fmt === 'linux'}
                <td class="{TD} font-bold">{isDefault(r) ? 'default' : `${r.dst}/${r.prefix}`}</td>
                <td class={TD}>{#if r.via}via {r.via}{:else}<span class="font-body text-ink-2">directa (en tu red)</span>{/if}{#if !row.ok}<span class="block font-body text-[12px] text-bad-ink">no está en la red de {r.dev}: no sirve</span>{/if}</td>
                <td class={TD}>{r.dev}{#if r.dev === 'wan'}<span class="font-body text-[12px] text-mute"> (Internet)</span>{/if}</td>
                <td class="{TD} font-body text-[13px] text-ink-2">{r.proto === 'kernel' ? 'conectada (sale de la IP)' : r.proto === 'dhcp' ? 'DHCP' : 'puesta a mano'}</td>
              {:else}
                <td class="{TD} font-bold">{r.dst}</td>
                <td class={TD}>{maskStr(r.prefix)}</td>
                <td class={TD}>{r.via ?? 'En vínculo'}</td>
                <td class={TD}>{ifIp(r)}</td>
                <td class={TD}>{r.via ? 25 : 281}</td>
              {/if}
              {#if q}
                <td class="{TD} font-body text-[13px]">
                  <span class="font-mono text-[12.5px]">{G.rq} /{r.prefix} → {and(r)}</span>
                  {#if row.hit}<b class="block text-ok-ink">✓ {r.prefix === 0 ? 'la default coincide con todo' : `= ${r.dst}`}</b>{:else}<span class="block text-mute">✕ {r.dst} es otra red</span>{/if}
                </td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    {#if q}
      {@const hits = q.rows.filter((x) => x.hit)}
      <div class={['rounded-xl border-[1.5px] py-2.5 px-3.5 text-[15px] leading-[1.5]', q.win ? 'border-acc bg-sheet' : 'border-bad bg-bad-t']} data-verdict>
        {#if !q.win}
          <b>Ninguna ruta sirve.</b> {who.name} no sabe llegar a <code>{G.rq}</code>: un ping diría <code>Network is unreachable</code>. Le falta un gateway.
        {:else}
          <b>Gana {isDefault(q.win) ? 'la ruta por defecto' : `${q.win.dst}/${q.win.prefix}`}.</b>
          {#if hits.length > 1}Coinciden {hits.length} rutas y gana la de <b>prefijo más largo</b> (/{q.win.prefix}): es la más concreta.{/if}
          {#if q.win.via}
            El paquete va al router <code>{q.win.via}</code>{q.win.dev === 'wan' ? ', el del proveedor' : ''}: la trama lleva la MAC de ese router y la IP <code>{G.rq}</code>.
          {:else}
            <code>{G.rq}</code> está en su misma red: se entrega <b>directo</b>, preguntando por ARP la MAC de <code>{G.rq}</code>.
          {/if}
        {/if}
      </div>
    {:else}
      <p class="m-0 text-[14px] text-mute">Escribe una IP o pulsa una de las de arriba. Para cada fila se hace la cuenta del módulo 5: IP de destino AND máscara de la fila. Si da la red de la fila, coincide.</p>
    {/if}

    {#if G.fmt === 'win'}
      <p class="m-0 text-[13.5px] text-mute">Así la enseña Windows con <code>route print</code>. «En vínculo» quiere decir directa, sin router. La ruta por defecto es <code>0.0.0.0</code> con máscara <code>0.0.0.0</code>: coincide con cualquier IP, por eso es la de último recurso.</p>
    {/if}
  {/if}
</div>
