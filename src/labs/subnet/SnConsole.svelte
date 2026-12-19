<script lang="ts">
  import { G, ev, leafOf, needOf, split, join, give, unown, autoPlan, resetPlan, equal, setCalc, checkAll, placeName, seg, usable, firstHost, lastHost, bcast, key, prefixFor, size, carve, zoomTo, setBlock, schoolBlock, findIp, newDrill, EQUAL_MAX, sample } from './store.svelte';
  import { probe } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { toneOf, ZC, blockOf, BASE, CAMPUS, CAMPUS_N } from './scene';
  import { isIp, parseBlock, bitsFor, sibling, parent, n2ip, ip2n } from '../../engine/subnet';

  const L = $derived(leafOf(G.sel));
  const sibLeaf = $derived(L ? !!leafOf(key(sibling(L))) : false);
  /** prefijo de lo que se ve en el plano */
  const zp = $derived(G.zoom ? blockOf(G.zoom).p : G.S.base.p);
  const big = $derived(G.S.base.p < 24);
  const smp = $derived(sample());
  const isSchool = $derived(G.S.base.net === BASE.net && G.S.base.p === BASE.p);
  // ---- ir a un trozo ----
  let cut = $state('');
  function goCut() {
    const e = carve(cut);
    if (e) toast(e, 'e');
  }
  const cutEx = $derived(n2ip(ip2n(G.S.base.net) + size(Math.min(30, G.S.base.p + 2)) * 1) + '/' + Math.min(30, G.S.base.p + 4));
  // ---- otro bloque ----
  let bTxt = $state('');
  let bN = $state<Record<string, number>>({});
  $effect(() => {
    // al cambiar de bloque, el formulario enseña el actual
    void G.S.base;
    bTxt = key(G.S.base);
    bN = Object.fromEntries(G.S.needs.map((n) => [n.id, n.n]));
  });
  function useBlock() {
    const e = setBlock(bTxt, bN);
    if (e) toast(e, 'e');
  }
  function useCampus() {
    bTxt = key(CAMPUS);
    bN = { ...CAMPUS_N };
    useBlock();
  }
  const RES: Record<string, string> = { ok: 'llega y vuelve', 'no-route': 'sin ruta', 'no-gw': 'gateway inalcanzable', 'wrong-if': 'sale por la red equivocada (solape)', loop: 'bucle: TTL agotado', drop: 'tirado (blackhole)', 'no-host': 'nadie tiene esa IP', 'no-back': 'llega pero no vuelve', 'bad-ip': 'IP no válida' };

  // ---- calculadora ----
  let cnet = $state('');
  let csubs = $state('');
  let chosts = $state('');
  function load() {
    const b = parseBlock(cnet, false);
    if (!b) return toast('Escribe la red con su prefijo, por ejemplo 172.16.0.0/16.', 'e');
    if (b.p > 30) return toast('Con un prefijo mayor que /30 ya no hay nada que partir.', 'e');
    setCalc(b.net, b.p, Math.min(30, Math.max(b.p, G.S.calc.np)));
  }
  function bySubs() {
    const n = +csubs;
    if (!Number.isInteger(n) || n < 1) return toast('Escribe cuántas subredes necesitas, por ejemplo 6.', 'e');
    const np = G.S.calc.p + bitsFor(n);
    if (np > 30) return toast(`No caben ${n} subredes en un /${G.S.calc.p}.`, 'e');
    setCalc(G.S.calc.net, G.S.calc.p, np);
    ev('need-subs-' + n);
  }
  function byHosts() {
    const n = +chosts;
    if (!Number.isInteger(n) || n < 1) return toast('Escribe cuántos equipos necesita cada subred, por ejemplo 50.', 'e');
    const np = prefixFor(n);
    if (np < G.S.calc.p) return toast(`Una subred de ${n} equipos no cabe en un /${G.S.calc.p}.`, 'e');
    setCalc(G.S.calc.net, G.S.calc.p, np);
    ev('need-hosts-' + n);
  }
  const np = (d: number) => setCalc(G.S.calc.net, G.S.calc.p, G.S.calc.np + d);
  let cfind = $state('');
  function find() {
    const e = findIp(cfind);
    if (e) toast(e, 'e');
  }
  const findEx = $derived(n2ip(ip2n(G.S.calc.net) + Math.floor((size(G.S.calc.p) * 77) / 256) + 9));
  const drillDone = $derived(!G.S.drill || G.S.drill.every((_, k) => G.S.ans[k] != null));

  // ---- mapa ----
  const froms = $derived([...G.S.net.segs.filter((s) => s.host).map((s) => ({ id: s.id, t: `${s.host!.name} (${s.name})` })), { id: 'core', t: 'Nodo UMCC' }, { id: 'r1', t: 'R1' }]);
  let from = $state('aula');
  let to = $state('');
  let other = $state('');
  /** una dirección del bloque que nadie usa (la penúltima): para probar el hueco */
  const hole = $derived(n2ip(ip2n(G.S.base.net) + size(G.S.base.p) - 3));
  let wantOther = false; // «Otra IP…» solo se queda si la eligió el usuario
  const tos = $derived(G.S.net.segs.filter((s) => s.host && isIp(s.host.ip) && s.id !== from));
  $effect(() => {
    const stale = to === 'otra' ? !wantOther : !tos.some((s) => s.host!.ip === to);
    if (stale) to = tos[0]?.host!.ip ?? 'otra';
  });
  function go() {
    const d = to === 'otra' ? other.trim() : to;
    if (!isIp(d)) return toast(`Escribe una IPv4, por ejemplo ${hole}.`, 'e');
    probe(from, d);
  }
  const grid = $derived(G.grid);
  const gridOk = $derived(grid ? grid.filter((x) => x.res === 'ok').length : 0);

  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const INP = 'leading-[inherit] font-mono text-[15px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-[11em]';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[16px] py-2 px-4 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const P = 'm-0 mb-2';
  const CHIP = 'inline-flex gap-1.5 items-center py-1 px-2.5 rounded-full border-[1.5px] font-display font-bold text-[13.5px] cursor-pointer bg-sheet';
</script>

<div class="con-body">
  {#if UI.view === 'plan'}
    <div class={CTL}>
      {#if L}
        <span class="self-center text-[14px] text-ink-2"><code class="font-bold text-ink">{key(L)}</code>: {usable(L.p).toLocaleString('es')} útiles</span>
        <button class={SEND} onclick={() => split(key(L))} disabled={L.p >= 30} data-split>Partir en dos</button>
        <button class="btn sm" onclick={() => join(key(L))} disabled={L.p <= G.S.base.p || !sibLeaf} data-join>Juntar con su pareja</button>
        {#if L.own}<button class="btn sm" onclick={() => unown(key(L))} data-unown>Quitar a {needOf(L.own)?.name}</button>{/if}
        {#if L.p - zp >= 4}<button class="btn sm" onclick={() => zoomTo(L.p > G.S.base.p ? key(parent(L)) : null)} data-zoom-leaf>Ver de cerca</button>{/if}
      {:else}
        <span class="self-center text-[14px] text-mute">Pulsa un trozo del plano para partirlo, juntarlo o dárselo a una red.</span>
      {/if}
    </div>
    <div class={LOG}>
      {#if L}
        <p class={P}>De <code>{firstHost(L)}</code> a <code>{lastHost(L)}</code>, broadcast <code>{bcast(L)}</code>{#if big}: {usable(L.p).toLocaleString('es')} útiles{/if}. Dar este trozo a:</p>
        <div class="flex flex-wrap gap-2 mb-3" data-gives>
          {#each G.S.needs as n (n.id)}
            {@const t = toneOf(G.S.needs, n.id)}
            {@const fits = usable(L.p) >= n.n}
            <button class={[CHIP, L.own === n.id ? 'border-ink' : 'border-line-2', t ? ZC[t].bg : '']} onclick={() => give(key(L), n.id)} data-give={n.id} aria-pressed={L.own === n.id}>
              {n.name}<span class={['font-body font-normal text-[12px]', fits ? 'text-ink-2' : 'text-bad-ink']}>{n.n}</span>
            </button>
          {/each}
        </div>
      {/if}
      <div class="flex flex-wrap gap-2 items-center">
        {#if G.S.auto}<button class="btn sm" onclick={autoPlan} data-auto>Repartir con VLSM</button>{/if}
        <button class="btn sm" onclick={resetPlan} data-plan-reset>Empezar de nuevo</button>
        <label class="flex gap-1.5 items-center text-[13.5px] text-mute">Todo en trozos de
          <select class="appearance-auto" onchange={(e) => equal(+(e.currentTarget as HTMLSelectElement).value)} data-equal>
            <option value="">…</option>
            {#each Array.from({ length: Math.min(30, G.S.base.p + EQUAL_MAX) - G.S.base.p }, (_, k) => G.S.base.p + 1 + k) as p}<option value={p}>/{p} ({(size(p) - 2).toLocaleString('es')})</option>{/each}
          </select>
        </label>
      </div>
      <form class="flex flex-wrap gap-2 items-end mt-3" onsubmit={(e) => (e.preventDefault(), goCut())} data-cut-form>
        <label class={LBL}>Ir a un trozo<input class={INP} bind:value={cut} placeholder={cutEx} autocomplete="off" spellcheck="false" data-cut /></label>
        <button class="btn sm" disabled={!cut.trim()} data-cut-go>Ir</button>
      </form>
      <p class="{P} mt-1 text-[13.5px] text-mute">Escribe un trozo (red y prefijo) y se parte solo hasta dejarlo listo para dárselo a una red.</p>
      {#if G.S.school}
        <details class="mt-3 rounded-lg border border-line bg-sheet-2 py-2 px-3" open={big || undefined} data-block-ed>
          <summary class="cursor-pointer font-display font-bold text-[15px]">Otro bloque y otros tamaños</summary>
          <p class="{P} mt-2 text-[14px] text-ink-2">Las mismas seis redes con un bloque más grande (de la red 10, de la 172.16 a la 172.31…) y los equipos que quieras. El mapa, los routers y el terminal usan el bloque nuevo.</p>
          <form class="grid gap-2" onsubmit={(e) => (e.preventDefault(), useBlock())}>
            <label class={LBL}>Bloque<input class={INP} bind:value={bTxt} placeholder="10.34.0.0/16" autocomplete="off" spellcheck="false" data-block /></label>
            <div class="grid grid-cols-2 gap-2">
              {#each G.S.needs as n (n.id)}
                <label class={LBL}>{n.name}<input class="{INP} w-full" type="number" min="1" bind:value={bN[n.id]} disabled={n.kind === 'link'} data-size={n.id} /></label>
              {/each}
            </div>
            <div class="flex flex-wrap gap-2">
              <button class="btn sm acc" data-block-go>Usar este bloque</button>
              <button type="button" class="btn sm" onclick={useCampus} data-campus>Campus 10.34.0.0/16</button>
              {#if !isSchool}<button type="button" class="btn sm" onclick={() => schoolBlock()} data-school>Volver a 192.168.10.0/24</button>{/if}
            </div>
          </form>
        </details>
      {/if}
      <p class="{P} mt-3 text-[14px] text-mute">Truco: reparte de la red <b>más grande a la más pequeña</b>. Así cada trozo cae alineado y no quedan huecos sueltos en medio.</p>
    </div>
  {:else if UI.view === 'bits'}
    <div class={CTL}>
      <label class={LBL}>Red de partida<input class={INP} id="cnet" bind:value={cnet} placeholder={`${G.S.calc.net}/${G.S.calc.p}`} autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && load()} /></label>
      <button class="btn sm" onclick={load} disabled={!cnet.trim()} data-cload>Cargar</button>
      <span class="grid gap-0.5 text-[13px] text-mute">Partir en
        <span class="flex gap-1 items-center">
          <button class="btn sm" onclick={() => np(-1)} disabled={G.S.calc.np <= G.S.calc.p} aria-label="Prefijo más corto (subredes más grandes)" data-np="-">−</button>
          <code class="text-[16px] font-bold text-ink w-[2.6em] text-center" data-np-val>/{G.S.calc.np}</code>
          <button class="btn sm" onclick={() => np(1)} disabled={G.S.calc.np >= 30} aria-label="Prefijo más largo (subredes más pequeñas)" data-np="+">+</button>
        </span>
      </span>
    </div>
    <div class={CTL}>
      <label class={LBL}>Necesito subredes<input class="{INP} w-[6em]" id="csubs" bind:value={csubs} inputmode="numeric" placeholder="6" onkeydown={(e) => e.key === 'Enter' && bySubs()} /></label>
      <button class="btn sm" onclick={bySubs} disabled={!csubs.trim()} data-by-subs>Calcular</button>
      <label class={LBL}>Equipos por subred<input class="{INP} w-[6em]" id="chosts" bind:value={chosts} inputmode="numeric" placeholder="50" onkeydown={(e) => e.key === 'Enter' && byHosts()} /></label>
      <button class="btn sm" onclick={byHosts} disabled={!chosts.trim()} data-by-hosts>Calcular</button>
    </div>
    <div class={CTL}>
      <label class={LBL}>¿En qué subred está?<input class={INP} id="cfind" bind:value={cfind} placeholder={findEx} autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && find()} /></label>
      <button class="btn sm" onclick={find} disabled={!cfind.trim()} data-find>Buscar</button>
      {#if drillDone}<button class="btn sm whitespace-nowrap" onclick={newDrill} data-drill-new>{G.S.drill ? 'Otros ejercicios' : 'Ejercicios con redes grandes'}</button>{/if}
    </div>
    <div class={LOG}>
      <p class={P}>Cada bit que pides prestado al equipo <b>duplica</b> las subredes y <b>parte por la mitad</b> lo que cabe en cada una. Pulsa una fila de la tabla para ver su número en los bits prestados.</p>
      <p class="{P} text-[14px] text-mute">Prueba con bloques grandes: <code>10.34.0.0/16</code> partido en /20, o <code>10.0.0.0/8</code> en /16. Con <b>¿En qué subred está?</b> la tabla salta a la subred de esa IP, aunque sea la número 5000.</p>
    </div>
  {:else if UI.view === 'red'}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="snfrom" bind:value={from} disabled={G.busy}>
          {#each froms as f (f.id)}<option value={f.id}>{f.t}</option>{/each}
        </select>
      </label>
      <label class={LBL}>Hacia
        <select class="appearance-auto" id="snto" bind:value={to} onchange={() => (wantOther = to === 'otra')} disabled={G.busy}>
          {#each tos as s (s.id)}<option value={s.host!.ip}>{s.host!.name} ({s.host!.ip})</option>{/each}
          <option value="otra">Otra IP…</option>
        </select>
      </label>
      {#if to === 'otra'}<label class={LBL}>IP<input class={INP} id="snother" bind:value={other} placeholder={hole} autocomplete="off" onkeydown={(e) => e.key === 'Enter' && go()} /></label>{/if}
      <button class={SEND} id="sngo" onclick={go} disabled={G.busy}>Probar</button>
      <button class="btn sm" onclick={checkAll} disabled={G.busy} data-checkall>Comprobar todo</button>
      <label class={LBL}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if grid}
        <p class={P}><b class={gridOk === grid.length ? 'text-ok-ink' : 'text-bad-ink'} data-grid-sum>{gridOk} de {grid.length} pruebas bien</b>{gridOk === grid.length ? ': todos se ven entre sí y desde el nodo.' : '. Las que fallan:'}</p>
        {#if gridOk < grid.length}
          <ul class="list-none m-0 p-0 grid gap-1 mb-3" data-grid>
            {#each grid.filter((x) => x.res !== 'ok').slice(0, 8) as x (x.from + x.to)}
              <li class="py-1 px-3 rounded-lg bg-sheet-2 border-l-4 border-l-bad text-[14px]"><b>{placeName(x.from)} → {seg(x.to)?.host?.name}</b> <span class="text-ink-2">{RES[x.res]}</span></li>
            {/each}
          </ul>
        {/if}
      {/if}
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as h (h.id)}
            <li class={['grid gap-0.5 py-1.5 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]', h.res === 'ok' ? 'border-l-ok' : 'border-l-bad']} data-res={h.res}>
              <b>{placeName(h.from)} → {h.dst}</b><span class="text-ink-2">{h.txt !== h.dst ? h.txt + ': ' : ''}{RES[h.res]}</span>
            </li>
          {/each}
        </ul>
      {:else if !grid}
        <p class={P}>Prueba una pareja con <b>Probar</b>, o todas con <b>Comprobar todo</b>. Si algo falla, el texto de cada salto dice dónde.</p>
      {/if}
    </div>
  {:else if UI.view === 'rtr'}
    <div class={LOG}>
      <p class={P}>Este es el panel web de cada router. En <b>Interfaces</b> se pone la IP de cada red, en <b>Rutas</b> las rutas estáticas y en <b>Equipos</b> la configuración del equipo de prueba de cada red.</p>
      {#if G.S.school}<p class={P}><b>Aplicar el plano</b> copia tu reparto: la primera útil de cada trozo para el router, la última para el equipo, y el enlace entre R1 y R2 con sus dos extremos.</p>{/if}
      <p class={P}>Después, prueba en la vista <b>Mapa</b>.</p>
    </div>
  {:else}
    <div class={LOG}>
      <p class={P}>En el <b>PC de Dirección</b>: <code>ipcalc {smp.B} {smp.p2}</code> lista las subredes /{smp.p2}, y <code>ipcalc {smp.B} -s {smp.sizes}</code> hace el reparto VLSM.</p>
      <p class={P}>En los <b>routers</b>: <code>ip route</code>, <code>ip route get {smp.get}</code> y, con sudo, <code>ip route add</code> y <code>ip route del</code>.</p>
      <p class="{P} text-mute text-[14px]">Para juntar redes en una sola ruta: <code>echo 10.0.0.0/25 10.0.0.128/25 | aggregate</code>.</p>
    </div>
  {/if}
</div>
