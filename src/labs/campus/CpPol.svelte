<script lang="ts">
  import { G, set } from './store.svelte';
  import { DIDS, DN, fwConf, SRCS, srcN, type Dst, type Src } from '../../engine/cp';
  const S = $derived(G.S);
  const NEEDS: [string, string][] = [['Alumnos', 'la web de notas e Internet'], ['Personal', 'la web de notas e Internet'], ['Invitados', 'solo Internet'], ['Teléfonos', 'solo su central'], ['Gestión', 'todo: son quienes cuidan la red'], ['Internet', 'solo la web de notas, que es pública']];
  function flip(s: Src, d: Dst) {
    const has = S.pol[s].includes(d);
    set((n) => { n.pol[s] = has ? n.pol[s].filter((x) => x !== d) : DIDS.filter((x) => x === d || n.pol[s].includes(x)); }, 'pol');
  }
  const on = (e: Event) => (e.currentTarget as HTMLInputElement).checked;
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start text-[15px]">
  <section class="rounded-xl border-[1.5px] border-line-2 bg-sheet p-3 grid gap-2 min-w-0">
    <h3 class="m-0 font-display text-[16px]">Quién puede llegar a qué</h3>
    <p class="m-0 text-[14px] text-ink-2">Lee cada fila de izquierda a derecha. Pulsa una casilla para cambiarla. Lo que no esté permitido, se tira.</p>
    <div class="overflow-x-auto rounded-lg border-[1.5px] border-line-2">
      <table class="w-full border-collapse text-[13.5px]">
        <thead class="bg-paper-3 text-ink-2"><tr><th class="py-1.5 px-2 text-left">Desde</th>{#each DIDS as d (d)}<th class="py-1.5 px-1 font-semibold leading-tight min-w-20">{DN[d]}</th>{/each}</tr></thead>
        <tbody>
          {#each SRCS as s (s)}
            <tr class="border-t border-line">
              <th class="py-1 px-2 text-left font-semibold whitespace-nowrap">{srcN(s)}</th>
              {#each DIDS as d (d)}
                {@const v = S.pol[s].includes(d)}
                <td class="p-1 text-center">{#if s === 'net' && d === 'net'}<span class="text-mute text-[12.5px]">es la calle</span>{:else}<button class={['cursor-pointer w-full min-w-12 rounded-lg border-[1.5px] py-1.5 font-bold text-[14px]', v ? 'bg-ok-t border-ok text-ok-ink' : 'bg-sheet-2 border-line-2 text-mute']} aria-pressed={v} aria-label={`${srcN(s)} a ${DN[d]}`} onclick={() => flip(s, d)} data-cell={`${s}-${d}`}>{v ? 'sí' : 'no'}</button>{/if}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
  <div class="grid gap-3 sm:grid-cols-2">
    <section class="rounded-xl border-[1.5px] border-line-2 bg-sheet p-3 grid auto-rows-max gap-1.5 content-start">
      <h3 class="m-0 font-display text-[16px]">Lo que han pedido</h3>
      <ul class="m-0 pl-5 grid gap-1 text-[14.5px]">{#each NEEDS as [a, b] (a)}<li><b>{a}</b>: {b}.</li>{/each}</ul>
    </section>
    <section class="rounded-xl border-[1.5px] border-line-2 bg-sheet p-3 grid auto-rows-max gap-2 content-start">
      <h3 class="m-0 font-display text-[16px]">La puerta a Internet</h3>
      <label class="flex gap-2 items-start text-[14.5px]"><input type="checkbox" class="mt-1" checked={S.nat} onchange={(e) => { const v = on(e); set((x) => { x.nat = v; }); }} data-all="nat" />Salir con la dirección pública (NAT)</label>
      <label class="flex gap-2 items-start text-[14.5px]"><input type="checkbox" class="mt-1" checked={S.pub} onchange={(e) => { const v = on(e); set((x) => { x.pub = v; }); }} data-all="pub" />Publicar la web de notas en el 443</label>
      <p class="m-0 text-[13.5px] text-mute">Publicar es traer lo que llega al 443 hasta la web. El permiso de la fila «Internet» dice si pasa.</p>
    </section>
  </div>
  <details class="rounded-xl border-[1.5px] border-line-2 bg-sheet p-3 min-w-0" data-fwconf><summary class="cursor-pointer font-semibold">Así queda escrito en el cortafuegos</summary><pre class="m-0 mt-2 overflow-x-auto rounded-lg bg-ink text-paper p-3 font-mono text-[12.5px] leading-[1.5]">{fwConf(S).join('\n')}</pre></details>
</div>
