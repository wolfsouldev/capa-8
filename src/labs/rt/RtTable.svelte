<script lang="ts">
  import { G, gev, node, routers, addR, delR, setShut, ifState } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { rib, matching, codeOf, cidr, maskStr, ciscoCmd, isDefault, sameRoute, NULL0, type SRoute } from '../../engine/rt';
  import { isIp } from '../../engine/term/net';

  $effect(() => {
    if (!routers().some((r) => r.id === G.tab)) G.tab = routers()[0]?.id ?? '';
  });
  const N = $derived(node(G.tab));
  const R = $derived(N ? rib(G.S, N) : null);
  function tab(id: string) {
    G.tab = id;
    gev.add('rtab-' + id);
  }
  // el formulario
  let dst = $state('');
  let pre = $state(24);
  let how = $state<'via' | 'dev' | 'null'>('via');
  let via = $state('');
  let dev = $state('');
  let ad = $state('');
  $effect(() => {
    if (N && !N.ifs.some((i) => i.name === dev)) dev = N.ifs[0]?.name ?? '';
  });
  /** los vecinos: la IP del otro lado de cada punto a punto */
  const peers = $derived(N ? N.ifs.flatMap((i) => G.S.nodes.filter((x) => x !== N).flatMap((x) => x.ifs.filter((j) => j.seg === i.seg && j.ip).map((j) => ({ ip: j.ip, name: x.name, via: i.name })))) : []);
  function add() {
    if (!N) return;
    const r: SRoute = { dst: dst.trim(), prefix: +pre };
    if (how === 'via') r.via = via.trim();
    else if (how === 'dev') r.dev = dev;
    else r.dev = NULL0;
    if (ad.trim()) r.ad = +ad;
    const err = addR(N.id, r);
    if (err) toast(err, 'e');
    else {
      const off = rib(G.S, N).off.find((o) => sameRoute(o.r, r));
      if (off) toast(`Guardada, pero no entra en la tabla: ${off.why}.`, 'e');
      else toast(`Añadida: ${ciscoCmd(r)}`, 'g');
    }
  }
  function preset(d: string, p: number) {
    dst = d;
    pre = p;
  }
  let probe = $state('');
  const hits = $derived(N && isIp(probe.trim()) ? matching(G.S, N, probe.trim()) : null);
  $effect(() => {
    if (hits && N) gev.add('lookup-' + N.id);
  });
  const PRE = Array.from({ length: 33 }, (_, i) => 32 - i);
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const CC: Record<string, string> = { C: 'bg-ok text-on-color', L: 'bg-paper-3 text-ink-2', S: 'bg-acc text-on-color', 'S*': 'bg-warn text-ink' };
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Router">
    {#each routers() as r (r.id)}
      <button class={['border-[1.5px] rounded-lg py-1.5 px-3 text-[14px] font-semibold cursor-pointer', G.tab === r.id ? 'bg-ink text-paper border-ink' : 'bg-sheet border-line-2 text-ink-2']} role="tab" aria-selected={G.tab === r.id} onclick={() => tab(r.id)} data-rtab={r.id}>{r.name}</button>
    {/each}
  </div>

  {#if N && R}
    <section class="grid gap-1.5">
      <h3 class="m-0 font-display text-[17px]">La tabla de rutas <span class="font-body font-normal text-[13.5px] text-mute">(lo que de verdad usa: <code>show ip route</code>)</span></h3>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-[14px]" data-rib>
          <thead><tr><th class={TH}>Código</th><th class={TH}>Red</th><th class={TH}>Distancia</th><th class={TH}>Por dónde</th></tr></thead>
          <tbody>
            {#each R.on as e, k (k)}
              <tr data-rrow={cidr(e.dst, e.prefix)}>
                <td class={TD}><span class={['rounded-md px-1.5 py-0.5 text-[12.5px] font-bold font-mono', CC[codeOf(e)]]}>{codeOf(e)}</span></td>
                <td class={[TD, 'font-mono font-bold']}>{cidr(e.dst, e.prefix)}</td>
                <td class={[TD, 'font-mono']}>{e.ad}</td>
                <td class={[TD, 'font-mono text-[13.5px]']}>{e.code === 'L' ? 'esta misma IP' : e.code === 'C' ? `conectada, ${e.dev}` : e.dev === NULL0 ? 'Null0 (descartar)' : e.via ? `via ${e.via}` : e.dev}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="m-0 text-[13px] text-mute"><b class="text-ink-2">C</b> conectada, <b class="text-ink-2">L</b> la IP del propio router, <b class="text-ink-2">S</b> estática, <b class="text-ink-2">S*</b> estática por defecto. Distancia: 0 las conectadas, 1 las estáticas.</p>
    </section>

    <section class="grid gap-1.5">
      <h3 class="m-0 font-display text-[17px]">Rutas estáticas configuradas</h3>
      {#if N.routes.length}
        <ul class="list-none m-0 p-0 grid gap-1" data-statics>
          {#each N.routes as r, k (k)}
            {@const off = R.off.find((o) => o.r === r)}
            <li class="flex flex-wrap gap-x-3 gap-y-1 items-center justify-between py-1.5 px-2.5 rounded-lg bg-sheet-2 text-[14px]">
              <code class="font-bold bg-transparent p-0">{ciscoCmd(r)}</code>
              <span class="flex gap-2 items-center">
                <span class={['text-[13px] font-semibold', off ? 'text-warn-ink' : 'text-ok-ink']}>{off ? `fuera: ${off.why}` : 'en la tabla'}</span>
                <button class="btn sm ghost" onclick={() => delR(N.id, r)} data-del={k}>Borrar</button>
              </span>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="m-0 text-[14px] text-mute">Ninguna: este router solo conoce sus redes conectadas.</p>
      {/if}
    </section>

    <section class="grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3" data-add-form>
      <h3 class="m-0 font-display text-[17px]">Añadir una ruta</h3>
      <div class="flex flex-wrap gap-x-3 gap-y-2 items-end">
        <label class="grid gap-0.5 text-[13px] text-mute">Red de destino
          <input class={[IN, 'w-[9.5em]']} bind:value={dst} placeholder="10.34.10.0" data-f-dst />
        </label>
        <label class="grid gap-0.5 text-[13px] text-mute">Prefijo
          <select class="appearance-auto font-mono text-[14px]" bind:value={pre} data-f-pre>{#each PRE as p (p)}<option value={p}>/{p} ({maskStr(p)})</option>{/each}</select>
        </label>
        <label class="grid gap-0.5 text-[13px] text-mute">Por
          <select class="appearance-auto text-[14px]" bind:value={how} data-f-how><option value="via">siguiente salto (IP)</option><option value="dev">interfaz de salida</option><option value="null">Null0 (descartar)</option></select>
        </label>
        {#if how === 'via'}
          <label class="grid gap-0.5 text-[13px] text-mute">Siguiente salto
            <input class={[IN, 'w-[9.5em]']} bind:value={via} placeholder="10.34.255.2" list="rt-peers" data-f-via />
            <datalist id="rt-peers">{#each peers as p (p.ip)}<option value={p.ip}>{p.name}, por {p.via}</option>{/each}</datalist>
          </label>
        {:else if how === 'dev'}
          <label class="grid gap-0.5 text-[13px] text-mute">Interfaz
            <select class="appearance-auto font-mono text-[14px]" bind:value={dev} data-f-dev>{#each N.ifs as i (i.name)}<option value={i.name}>{i.name} ({i.ip})</option>{/each}</select>
          </label>
        {/if}
        <label class="grid gap-0.5 text-[13px] text-mute">Distancia
          <input class={[IN, 'w-[4.5em]']} bind:value={ad} placeholder="1" data-f-ad />
        </label>
        <button class="btn" onclick={add} data-f-add>Añadir</button>
      </div>
      <p class="m-0 text-[13px] text-mute flex flex-wrap gap-x-2 gap-y-1 items-center">Atajos:
        <button class="btn sm ghost whitespace-nowrap" onclick={() => preset('0.0.0.0', 0)} data-f-default>ruta por defecto (0.0.0.0/0)</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => preset('10.34.0.0', 16)}>todo el campus (10.34.0.0/16)</button>
      </p>
      <p class="m-0 text-[13px] text-mute">Vecinos de {N.name}: {#each peers as p, k (p.ip)}{k ? ', ' : ''}<button class="underline decoration-dotted cursor-pointer text-ink-2 font-mono" onclick={() => ((how = 'via'), (via = p.ip))}>{p.ip}</button> ({p.name}){/each}.</p>
    </section>

    <section class="grid gap-1.5">
      <h3 class="m-0 font-display text-[17px]">¿Qué ruta usaría?</h3>
      <div class="flex flex-wrap gap-2 items-center">
        <input class={[IN, 'w-[10em]']} bind:value={probe} placeholder="10.34.21.10" aria-label="IP de destino" data-probe />
        {#if hits}
          {#if !hits.length}<span class="text-bad-ink font-semibold text-[14px]">ninguna: lo descarta y avisa (red inalcanzable)</span>
          {:else}
            <span class="text-[14px]">{#each hits as e, k (k)}{k ? ', ' : ''}<code class={k === 0 ? 'font-bold text-acc-d' : 'text-mute'}>{cidr(e.dst, e.prefix)}</code>{/each}: gana <b>/{hits[0].prefix}</b>, la más larga.</span>
          {/if}
        {/if}
      </div>
    </section>

    <section class="grid gap-1.5">
      <h3 class="m-0 font-display text-[17px]">Interfaces</h3>
      <ul class="list-none m-0 p-0 grid gap-1" data-ifs>
        {#each N.ifs as i (i.name)}
          {@const st = ifState(N, i.name)}
          <li class={['flex flex-wrap gap-x-3 gap-y-1 items-center justify-between py-1 px-2.5 rounded-lg text-[14px]', G.port === `${N.id}:${i.name}` ? 'bg-acc-t' : 'bg-sheet-2']}>
            <span><b class="font-mono">{i.name}</b> <code class="bg-transparent p-0">{i.ip}/{i.prefix}</code></span>
            <span class="flex gap-2 items-center"><span class={['text-[13px] font-semibold', st === 'up' ? 'text-ok-ink' : 'text-bad-ink']}>{st === 'up' ? 'arriba' : st === 'down' ? 'caída' : 'apagada'}</span>
              <button class="btn sm ghost" onclick={() => setShut(N.id, i.name, !i.shut)} data-shut={i.name}>{i.shut ? 'Encender' : 'Apagar'}</button></span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</div>
