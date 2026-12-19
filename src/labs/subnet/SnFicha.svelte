<script lang="ts">
  import { G, leafOf, needOf, rtr, seg, usable, size, maskTxt, firstHost, lastHost, bcast, key, table, overlaps, routeTxt, TERMS } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { isIp, netOf } from '../../engine/subnet';

  const L = $derived(leafOf(G.sel));
  const node = $derived(G.node);
  const R = $derived(node ? rtr(node) : undefined);
  const H = $derived(node && !R ? seg(node) : undefined);
  const rows = $derived(Array.from({ length: Math.max(0, 31 - Math.max(G.S.base.p, 16)) }, (_, k) => Math.max(G.S.base.p, 16) + k).filter((p) => p <= 30));
  const MAGIC: [number, number][] = [[128, 25], [192, 26], [224, 27], [240, 28], [248, 29], [252, 30]];
  const FT = 'text-[22px] m-0 mb-2';
  const SH = 'text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const MUT = 'text-mute text-[14.5px]';
  const TBL = 'w-full border-collapse text-[14px] mb-2';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const KV = 'grid grid-cols-[100px_1fr] gap-x-2 gap-y-1 m-0 mb-3 text-[15px]';
</script>

{#if UI.view === 'plan'}
  {#if L}
    <h2 class={FT}>{key(L)}</h2>
    <dl class={KV} data-ficha-leaf>
      <dt class="text-mute">Máscara</dt><dd class="m-0"><code>{maskTxt(L.p)}</code></dd>
      <dt class="text-mute">Direcciones</dt><dd class="m-0">{size(L.p).toLocaleString('es')} ({usable(L.p).toLocaleString('es')} útiles)</dd>
      <dt class="text-mute">Rango útil</dt><dd class="m-0"><code>{firstHost(L)}</code> a <code>{lastHost(L)}</code></dd>
      <dt class="text-mute">Broadcast</dt><dd class="m-0"><code>{bcast(L)}</code></dd>
      <dt class="text-mute">Para</dt><dd class="m-0">{L.own ? `${needOf(L.own)?.name} (pide ${needOf(L.own)?.n})` : 'nadie todavía'}</dd>
    </dl>
  {:else}
    <h2 class={FT}>El plano</h2>
    <p class={MUT}>Elige un trozo del plano para ver aquí su rango.</p>
  {/if}
  <h3 class={SH}>Lo que pide cada red</h3>
  <ul class="m-0 pl-5 text-[14.5px] grid gap-1">
    {#each G.S.needs as n (n.id)}<li><b>{n.name}</b>: {n.n} direcciones{n.kind === 'link' ? ', un enlace entre dos routers' : ', contando la del router'}</li>{/each}
  </ul>
  <h3 class={SH}>Tamaños</h3>
  <table class={TBL}>
    <thead><tr><th class={TH}>Prefijo</th><th class={TH}>Direcciones</th><th class={TH}>Útiles</th></tr></thead>
    <tbody>{#each rows as p}<tr><td class={TD}><code>/{p}</code></td><td class={TD}>{size(p).toLocaleString('es')}</td><td class={TD}>{usable(p).toLocaleString('es')}</td></tr>{/each}</tbody>
  </table>
  <p class={MUT}>Un trozo de /p solo puede empezar en un múltiplo de su tamaño: un /27 (32) empieza en .0, .32, .64…, nunca en .40.</p>
{:else if UI.view === 'bits'}
  <h2 class={FT}>Chuleta</h2>
  <h3 class={SH}>El último octeto de la máscara</h3>
  <table class={TBL}>
    <thead><tr><th class={TH}>Octeto</th><th class={TH}>Prefijo (en el 4.º)</th><th class={TH}>Salto</th></tr></thead>
    <tbody>{#each MAGIC as [m, p]}<tr><td class={TD}><code>{m}</code></td><td class={TD}><code>/{p}</code></td><td class={TD}><b>{256 - m}</b></td></tr>{/each}</tbody>
  </table>
  <p class={MUT}>En el 3.er octeto es igual, ocho bits antes: 255.255.<b>240</b>.0 es /20 y salta de 16 en 16 en el tercero.</p>
  <h3 class={SH}>Potencias de 2</h3>
  <div class="grid grid-cols-4 gap-1">{#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as e}<span class="grid text-center bg-sheet-2 rounded-md py-1"><small class="text-[12px] text-mute">2<sup>{e}</sup></small><b class="font-mono text-[14px]">{2 ** e}</b></span>{/each}</div>
  <h3 class={SH}>Las dos fórmulas</h3>
  <p class="m-0 text-[15px]">n bits prestados: <b>2<sup>n</sup></b> subredes.<br />h bits de equipo: <b>2<sup>h</sup> − 2</b> equipos por subred.</p>
{:else if UI.view === 'term'}
  <h2 class={FT}>Terminal</h2>
  <p class={MUT}>Equipos: {TERMS.map((t) => t.name).join(', ')}.</p>
  <h3 class={SH}>ipcalc</h3>
  <ul class="m-0 pl-5 text-[14.5px] grid gap-1">
    <li><code>ipcalc RED/P NUEVO</code>: las subredes al pasar de /P a /NUEVO.</li>
    <li><code>ipcalc RED/P -s 100 50 25</code>: reparte con VLSM para esos tamaños y dice qué sobra.</li>
    <li><code>ipcalc RED/P MENOR</code>: si el prefijo nuevo es más corto, la superred que la contiene.</li>
  </ul>
  <h3 class={SH}>En los routers</h3>
  <ul class="m-0 pl-5 text-[14.5px] grid gap-1">
    <li><code>ip route get IP</code> dice qué ruta gana para esa IP.</li>
    <li><code>sudo ip route add RED/P via IP</code> y <code>… del RED/P</code>.</li>
    <li><code>sudo ip route add blackhole RED/P</code> tira el tráfico a esa red sin rebotarlo.</li>
  </ul>
{:else if R}
  <h2 class={FT}>{R.name}</h2>
  <h3 class={SH}>Interfaces</h3>
  <table class={TBL} data-ficha-ifs>
    <tbody>
      {#each R.ifs as i (i.name)}
        <tr><td class="{TD} font-mono font-bold">{i.name}</td><td class={TD}>{seg(i.seg)?.name}</td><td class="{TD} font-mono">{isIp(i.ip) ? `${i.ip}/${i.p}` : 'sin IP'}</td></tr>
      {/each}
    </tbody>
  </table>
  {#if overlaps(R).length}<p class="text-bad-ink text-[14.5px] font-bold m-0 mb-2">Se solapan: {overlaps(R).map((p) => p.join(' y ')).join(', ')}.</p>{/if}
  <h3 class={SH}>Tabla de rutas</h3>
  <ul class="m-0 pl-5 text-[14px] grid gap-1 font-mono">
    {#each table(R).filter((r) => r.dev) as r (r.dev)}<li>{r.net}/{r.p} dev {r.dev}</li>{/each}
    {#each R.routes as r (r.net + r.p + r.via)}<li>{routeTxt(r)}</li>{/each}
  </ul>
  <p class="{MUT} mt-2">Para cambiarlo, la vista <b>Routers</b> o su terminal.</p>
{:else if H?.host}
  {@const h = H.host}
  <h2 class={FT}>{h.name}</h2>
  <dl class={KV}>
    <dt class="text-mute">Red</dt><dd class="m-0">{H.name}</dd>
    <dt class="text-mute">IP</dt><dd class="m-0"><code>{isIp(h.ip) ? `${h.ip}/${h.p}` : 'sin IP'}</code></dd>
    {#if isIp(h.ip)}
      <dt class="text-mute">Su red</dt><dd class="m-0"><code>{netOf(h.ip, h.p)}/{h.p}</code></dd>
      <dt class="text-mute">Vecinos</dt><dd class="m-0">de <code>{firstHost({ net: netOf(h.ip, h.p), p: h.p })}</code> a <code>{lastHost({ net: netOf(h.ip, h.p), p: h.p })}</code></dd>
    {/if}
    <dt class="text-mute">Gateway</dt><dd class="m-0"><code>{h.gw || 'ninguno'}</code></dd>
  </dl>
  <p class={MUT}>Todo lo que esté entre sus «vecinos» lo busca en su propio cable; lo demás, se lo da al gateway. Si su máscara es más corta que la del router, creerá vecinos a equipos de otras redes.</p>
{:else}
  <h2 class={FT}>Ficha</h2>
  <p class={MUT}>Pulsa un router o un equipo del mapa para ver su configuración.</p>
{/if}
