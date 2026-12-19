<script lang="ts">
  import { G, ev, rtr, seg, setIf, setHost, addRoute, delRoute, applyNow, overlaps, table, routeTxt, checks, key } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { isIp, netOf } from '../../engine/subnet';

  const R = $derived(rtr(G.rtr));
  const ro = $derived(G.rtr === 'core');
  const ov = $derived(R ? overlaps(R) : []);
  const ovOf = (name: string) => ov.filter((p) => p.includes(name)).map((p) => (p[0] === name ? p[1] : p[0]));
  const PFX = Array.from({ length: 23 }, (_, k) => k + 8);
  // borradores de los formularios (se rellenan con lo que hay al cambiar de router)
  let fIf = $state<Record<string, { ip: string; p: number }>>({});
  let fH = $state<Record<string, { ip: string; p: number; gw: string }>>({});
  $effect(() => {
    if (!R) return;
    fIf = Object.fromEntries(R.ifs.map((i) => [i.name, { ip: i.ip, p: i.p }]));
  });
  $effect(() => {
    fH = Object.fromEntries(G.S.net.segs.filter((s) => s.host).map((s) => [s.id, { ip: s.host!.ip, p: s.host!.p, gw: s.host!.gw }]));
  });
  let rDst = $state('');
  let rType = $state<'via' | 'blackhole'>('via');
  let rVia = $state('');
  function saveIf(name: string) {
    const f = fIf[name];
    const e = setIf(G.rtr, name, f.ip.trim(), +f.p);
    if (e) return toast(e, 'e');
    const o = R ? overlaps(R).filter((p) => p.includes(name)) : [];
    if (o.length) toast(`Guardado, pero ${name} se solapa con ${o.map((p) => (p[0] === name ? p[1] : p[0])).join(', ')}.`, 'e');
    else toast(`${R?.name}: ${name} guardada.`, 'g');
  }
  function saveHost(id: string) {
    const f = fH[id];
    const e = setHost(id, f.ip.trim(), +f.p, f.gw.trim());
    if (e) return toast(e, 'e');
    toast(`${seg(id)?.host?.name}: guardado.`, 'g');
  }
  function add() {
    const e = addRoute(G.rtr, rDst, rType === 'blackhole' ? 'blackhole' : rVia);
    if (e) return toast(e, 'e');
    toast(`Ruta añadida en ${R?.name}.`, 'g');
    rDst = '';
    rVia = '';
  }
  function tab(t: typeof G.tab) {
    G.tab = t;
    ev('rt-tab-' + t);
  }
  function pickR(id: string) {
    G.rtr = id;
    ev('rtr-' + id);
  }
  const planReady = $derived(checks().every((c) => c.st !== 'none'));
  const NAV = 'py-2.5 px-4 border-0 border-b-[3px] border-transparent bg-transparent font-display font-bold text-[14.5px] text-hw-text-2 cursor-pointer aria-selected:text-paper aria-selected:border-signal';
  const RB = 'py-1 px-3 rounded-full border-[1.5px] font-display font-bold text-[14px] cursor-pointer aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:border-ink border-line-2 bg-sheet text-ink-2';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle';
  const INP = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-[9.5em] min-w-0';
  const SEL = 'appearance-auto leading-[inherit] font-mono text-[14px] py-1 px-1 rounded-lg border-[1.5px] border-field bg-sheet text-ink';
</script>

<div class="flex-1 min-h-0 overflow-auto bg-paper-2">
  <!-- cabecera del panel web -->
  <div class="flex flex-wrap items-end gap-x-4 px-4 pt-3 bg-hw-body">
    <div class="grid pb-2.5 leading-tight">
      <b class="font-display text-[18px] text-paper">{R?.name ?? ''}</b>
      <span class="text-[12.5px] text-hw-text-2">Panel de administración{ro ? ' (solo lectura de interfaces)' : ''}</span>
    </div>
    <nav class="flex gap-1 ml-auto" role="tablist" aria-label="Secciones del router">
      <button class={NAV} role="tab" aria-selected={G.tab === 'ifs'} onclick={() => tab('ifs')} data-rt-tab="ifs">Interfaces</button>
      <button class={NAV} role="tab" aria-selected={G.tab === 'routes'} onclick={() => tab('routes')} data-rt-tab="routes">Rutas</button>
      <button class={NAV} role="tab" aria-selected={G.tab === 'hosts'} onclick={() => tab('hosts')} data-rt-tab="hosts">Equipos</button>
    </nav>
  </div>

  <div class="flex flex-wrap gap-2 items-center py-2 px-4 border-b border-line bg-sheet">
    <span class="text-[13.5px] text-mute">Router:</span>
    {#each [['r1', 'R1'], ['r2', 'R2'], ['core', 'Nodo UMCC']] as [id, nm]}
      <button class={RB} aria-pressed={G.rtr === id} onclick={() => pickR(id)} data-rtr={id}>{nm}</button>
    {/each}
    {#if G.S.school}
      <button class="btn sm ml-auto" onclick={applyNow} disabled={!planReady} title={planReady ? 'Pone en R1 y R2 las redes del plano' : 'Primero da un trozo del plano a cada red'} data-apply>Aplicar el plano</button>
    {/if}
  </div>

  <div class="py-3 px-4 grid gap-3">
    {#if !R}
      <p class="m-0 text-mute">Elige un router.</p>
    {:else if G.tab === 'ifs'}
      <p class="m-0 text-[14px] text-ink-2">Cada interfaz es una red: la IP que le pongas (con su prefijo) decide qué red queda <b>conectada</b> a ese cable. Dos interfaces del mismo router no pueden estar en redes que se solapen.</p>
      <div class="overflow-x-auto rounded-lg border border-line bg-sheet">
        <table class="w-full border-collapse text-[14px]" data-ifs>
          <thead><tr><th class={TH}>Interfaz</th><th class={TH}>Cable a</th><th class={TH}>IP</th><th class={TH}>Prefijo</th><th class={TH}>Red conectada</th><th class={TH}></th></tr></thead>
          <tbody>
            {#each R.ifs as i (i.name)}
              {@const f = fIf[i.name]}
              {@const o = ovOf(i.name)}
              <tr data-if-row={i.name}>
                <td class="{TD} font-mono font-bold">{i.name}</td>
                <td class="{TD} text-ink-2 whitespace-nowrap">{seg(i.seg)?.name}</td>
                {#if f}
                  <td class={TD}><input class={INP} bind:value={f.ip} disabled={ro} placeholder="sin IP" aria-label={`IP de ${i.name}`} data-ifip={i.name} onkeydown={(e) => e.key === 'Enter' && saveIf(i.name)} /></td>
                  <td class={TD}><select class={SEL} bind:value={f.p} disabled={ro} aria-label={`Prefijo de ${i.name}`} data-ifp={i.name}>{#each PFX as p}<option value={p}>/{p}</option>{/each}</select></td>
                {:else}<td class={TD}></td><td class={TD}></td>{/if}
                <td class="{TD} font-mono whitespace-nowrap">
                  {#if isIp(i.ip)}{netOf(i.ip, i.p)}/{i.p}{#if o.length}<span class="block font-body text-[12px] font-bold text-bad-ink">se solapa con {o.join(', ')}</span>{/if}{:else}<span class="font-body text-bad-ink">sin IP</span>{/if}
                </td>
                <td class={TD}>{#if !ro}<button class="btn sm" onclick={() => saveIf(i.name)} data-ifsave={i.name}>Guardar</button>{/if}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if G.rtr === 'r1'}<p class="m-0 text-[13.5px] text-mute">Convenio de la escuela: el router lleva la <b>primera</b> dirección útil de cada red; así cada equipo sabe que su gateway es «la .1» (o la primera de su trozo).</p>{/if}
    {:else if G.tab === 'routes'}
      <p class="m-0 text-[14px] text-ink-2">La tabla de {R.name}: las redes <b>conectadas</b> salen solas de las interfaces; las <b>estáticas</b> se ponen a mano. Para cada paquete gana la ruta de <b>prefijo más largo</b> que cubra el destino.</p>
      <div class="overflow-x-auto rounded-lg border border-line bg-sheet">
        <table class="w-full border-collapse text-[14px]" data-routes>
          <thead><tr><th class={TH}>Destino</th><th class={TH}>Por</th><th class={TH}>Tipo</th><th class={TH}></th></tr></thead>
          <tbody>
            {#each table(R).filter((r) => r.dev) as r (r.dev)}
              <tr class="text-ink-2"><td class="{TD} font-mono">{r.net}/{r.p}</td><td class="{TD} font-mono">{r.dev}</td><td class={TD}>conectada</td><td class={TD}></td></tr>
            {/each}
            {#each R.routes as r, k (r.net + '/' + r.p + r.via)}
              <tr data-route={`${r.net}/${r.p}`}>
                <td class="{TD} font-mono font-bold">{r.p === 0 ? 'default' : `${r.net}/${r.p}`}</td>
                <td class="{TD} font-mono">{r.via === 'blackhole' ? '(se tira)' : `via ${r.via}`}</td>
                <td class={TD}>{r.via === 'blackhole' ? 'blackhole' : r.p === 0 ? 'por defecto' : 'estática'}</td>
                <td class={TD}><button class="btn sm" onclick={() => delRoute(G.rtr, k)} aria-label={`Borrar ${routeTxt(r)}`} data-rdel={k}>Borrar</button></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <div class="flex flex-wrap gap-2 items-end rounded-lg border border-line bg-sheet py-2 px-3" data-route-form>
        <label class="grid gap-0.5 text-[13px] text-mute">Red de destino<input class={INP} bind:value={rDst} placeholder={key(G.S.base)} data-rdst onkeydown={(e) => e.key === 'Enter' && add()} /></label>
        <label class="grid gap-0.5 text-[13px] text-mute">Qué hacer
          <select class={SEL} bind:value={rType} data-rtype><option value="via">mandar a</option><option value="blackhole">tirar (blackhole)</option></select>
        </label>
        {#if rType === 'via'}<label class="grid gap-0.5 text-[13px] text-mute">Siguiente salto<input class={INP} bind:value={rVia} placeholder="10.255.0.2" data-rvia onkeydown={(e) => e.key === 'Enter' && add()} /></label>{/if}
        <button class="btn sm" onclick={add} disabled={!rDst.trim()} data-radd>Añadir ruta</button>
      </div>
      <pre class="m-0 rounded-lg bg-code-bg text-code-ink py-2 px-3 text-[13px] overflow-x-auto" data-iproute>{['$ ip route', ...R.routes.filter((r) => r.p === 0).map(routeTxt), ...table(R).filter((r) => r.dev).map((r) => `${r.net}/${r.p} dev ${r.dev} proto kernel scope link src ${r.src}`), ...R.routes.filter((r) => r.p !== 0).map(routeTxt)].join('\n')}</pre>
    {:else}
      <p class="m-0 text-[14px] text-ink-2">Un equipo de prueba en cada red. En la escuela los configuraría el DHCP del router; aquí puedes tocarlos a mano para ver qué pasa con una máscara o un gateway mal puestos.</p>
      <div class="overflow-x-auto rounded-lg border border-line bg-sheet">
        <table class="w-full border-collapse text-[14px]" data-hosts>
          <thead><tr><th class={TH}>Equipo</th><th class={TH}>Red</th><th class={TH}>IP</th><th class={TH}>Prefijo</th><th class={TH}>Gateway</th><th class={TH}></th></tr></thead>
          <tbody>
            {#each G.S.net.segs.filter((s) => s.host) as s (s.id)}
              {@const f = fH[s.id]}
              <tr data-host-row={s.id}>
                <td class="{TD} font-bold whitespace-nowrap">{s.host!.name}</td>
                <td class="{TD} text-ink-2">{s.name}</td>
                {#if f}
                  <td class={TD}><input class={INP} bind:value={f.ip} placeholder="sin IP" aria-label={`IP de ${s.host!.name}`} data-hip={s.id} /></td>
                  <td class={TD}><select class={SEL} bind:value={f.p} aria-label={`Prefijo de ${s.host!.name}`} data-hp={s.id}>{#each PFX as p}<option value={p}>/{p}</option>{/each}</select></td>
                  <td class={TD}><input class={INP} bind:value={f.gw} placeholder="sin gateway" aria-label={`Gateway de ${s.host!.name}`} data-hgw={s.id} /></td>
                {:else}<td class={TD}></td><td class={TD}></td><td class={TD}></td>{/if}
                <td class={TD}><button class="btn sm" onclick={() => saveHost(s.id)} data-hsave={s.id}>Guardar</button></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
</div>
