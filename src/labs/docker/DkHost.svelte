<script lang="ts">
  import { addNet, delNet, edit, G, gev, kill, power, runCt } from './store.svelte';
  import { toast, UI } from '../shell/ui.svelte';
  import { IMGS, isDef, okCidr, parsePub, pick, pubText, runText, type Ct, type ImgId } from '../../engine/dk';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const H3 = 'm-0 font-display text-[16px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0 content-start';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0 w-full';
  const ROW = 'rounded-lg border border-line-2 bg-sheet-2 py-1.5 px-2.5 flex flex-wrap gap-x-3 gap-y-1 items-center min-w-0';
  const S = $derived(G.S);
  let c = $state({ id: '', img: 'nginx' as ImgId, net: 'bridge', pub: '', env: '' });
  let n = $state({ id: '', drv: 'bridge' as 'bridge' | 'macvlan', sub: '', range: '10.34.30.200/29', internal: false });
  const pubs = $derived(c.pub.split(/[,\s]+/).filter(Boolean).map(parsePub));
  const mode = $derived<Ct['mode']>(c.net === 'host' || c.net === 'none' ? c.net : 'net');
  const prev = $derived(runText({ id: c.id || 'NOMBRE', img: c.img, on: true, mode, nets: [{ net: c.net, ip: '' }], pub: pubs.filter((p) => !!p), env: c.env, lo: false, proj: '' }));
  $effect(() => { if (!['host', 'none'].includes(c.net) && !S.nets.some((x) => x.id === c.net)) c.net = 'bridge'; });
  function mk() {
    if (pubs.some((p) => !p)) return toast('El puerto se escribe 8080:80. Varios, separados por comas.', 'e');
    if (S.cts.length > 6) return toast('En el mapa caben siete contenedores. Borra alguno.', 'e');
    if (!runCt({ id: c.id.trim(), img: c.img, mode, nets: mode === 'net' ? [c.net] : [], pub: pubs.map((p) => p!), env: c.env.trim() })) { c.id = ''; c.pub = ''; c.env = ''; }
  }
  function mkn() {
    if (S.nets.length > 4) return toast('En el mapa caben cinco redes. Borra alguna.', 'e');
    if (!addNet({ id: n.id.trim(), drv: n.drv, sub: n.drv === 'macvlan' ? '' : n.sub.trim(), internal: n.internal, range: n.range.trim() })) { n.id = ''; n.sub = ''; n.internal = false; }
  }
  function pool(v: string) {
    if (v && !okCidr(v)) return toast('Escribe una red, por ejemplo 10.200.0.0/16.', 'e');
    edit((X) => void (X.pool = v));
    gev.add('pool');
    G.cmds = [...G.cmds, 'nano /etc/docker/daemon.json', 'systemctl restart docker'].slice(-14);
    toast('Vale para las redes que crees a partir de ahora.', 'g');
  }
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <h3 class={H3}>Contenedores</h3>
    {#each S.cts as x (x.id)}
      <div class={ROW} data-ct={x.id}>
        <span class={['w-2.5 h-2.5 rounded-full flex-none', x.on ? 'bg-ok' : 'bg-line-2']}></span>
        <b class="font-mono text-[14px]">{x.id}</b><span class="font-mono text-[12.5px] text-mute">{IMGS[x.img].img}</span>
        <span class="text-[13.5px] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{x.mode !== 'net' ? `modo ${x.mode}` : x.nets.map((a) => `${a.net}${a.ip ? ` ${a.ip}` : ''}`).join(', ') || 'sin red'}{x.pub.length && x.mode === 'net' ? `, publica ${x.pub.map(pubText).join(', ')}` : ''}</span>
        <span class="ml-auto flex gap-1">
          <button class="btn sm ghost whitespace-nowrap" onclick={() => { G.sel = 'c:' + x.id; UI.side = 'ficha'; }} data-ct-open={x.id}>Ficha</button>
          <button class="btn sm ghost whitespace-nowrap" onclick={() => power(x.id, !x.on)} data-ct-pow={x.id}>{x.on ? 'Parar' : 'Arrancar'}</button>
          <button class="btn sm ghost whitespace-nowrap" onclick={() => kill(x.id)} aria-label={`Borrar ${x.id}`} data-ct-rm={x.id}>Borrar</button>
        </span>
      </div>
    {:else}<p class="m-0 text-[14px] text-mute">Ninguno todavía.</p>{/each}
    <div class="grid grid-cols-3 max-sm:grid-cols-2 gap-2 border-t border-line pt-2.5">
      <label class={LB}>Nombre <input class={IN} bind:value={c.id} placeholder="web" spellcheck="false" autocomplete="off" data-new-id /></label>
      <label class={LB}>Imagen <select class={SEL} bind:value={c.img} data-new-img>{#each Object.entries(IMGS) as [q, I] (q)}<option value={q}>{I.img}</option>{/each}</select></label>
      <label class={LB}>Red <select class={SEL} bind:value={c.net} data-new-net>{#each S.nets as x (x.id)}<option value={x.id}>{x.id}</option>{/each}<option value="host">host</option><option value="none">none</option></select></label>
      <label class={LB}>Puertos (fuera:dentro) <input class={IN} bind:value={c.pub} placeholder="8080:80" spellcheck="false" autocomplete="off" disabled={mode !== 'net'} data-new-pub /></label>
      {#if IMGS[c.img].env}<label class={LB}><span class="[overflow-wrap:anywhere]">{IMGS[c.img].env}</span> <input class={IN} bind:value={c.env} placeholder="a quién llama" spellcheck="false" autocomplete="off" data-new-env /></label>{/if}
    </div>
    <pre class="m-0 rounded-lg bg-code-bg text-code-ink py-2 px-3 text-[13px] whitespace-pre-wrap [overflow-wrap:anywhere]">{prev}</pre>
    <div><button class="btn sm whitespace-nowrap" onclick={mk} disabled={!c.id.trim()} data-new-go>Crear contenedor</button></div>
  </section>

  <section class={SEC}>
    <h3 class={H3}>Redes</h3>
    {#each S.nets as x (x.id)}
      <div class={ROW} data-net={x.id}>
        <b class="font-mono text-[14px]">{x.id}</b><span class="text-[13.5px] text-mute">{x.drv}{x.internal ? ', internal' : ''}</span><span class="font-mono text-[13px]">{x.sub}</span>
        <span class="text-[13.5px] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{S.cts.filter((q) => q.nets.some((a) => a.net === x.id)).map((q) => q.id).join(', ') || 'vacía'}</span>
        {#if !isDef(x.id)}<button class="btn sm ghost whitespace-nowrap ml-auto" onclick={() => delNet(x.id)} aria-label={`Borrar la red ${x.id}`} data-net-rm={x.id}>Borrar</button>{/if}
      </div>
    {/each}
    <div class="grid grid-cols-3 max-sm:grid-cols-2 gap-2 border-t border-line pt-2.5">
      <label class={LB}>Nombre <input class={IN} bind:value={n.id} placeholder="tienda" spellcheck="false" autocomplete="off" data-net-id /></label>
      <label class={LB}>Tipo <select class={SEL} bind:value={n.drv} data-net-drv><option value="bridge">bridge</option><option value="macvlan">macvlan</option></select></label>
      {#if n.drv === 'bridge'}<label class={LB}>Subred <input class={IN} bind:value={n.sub} placeholder={pick(S)} spellcheck="false" autocomplete="off" data-net-sub /></label>
      {:else}<label class={LB}>Direcciones a repartir <input class={IN} bind:value={n.range} spellcheck="false" autocomplete="off" data-net-range /></label>{/if}
    </div>
    {#if n.drv === 'bridge'}<label class="flex gap-2 items-center text-[14.5px]"><input type="checkbox" bind:checked={n.internal} data-net-int /> internal: sin salida</label>
    {:else}<p class="m-0 text-[14px] text-mute">Usa la red del servidor, 10.34.30.0/24. El rango tiene que estar libre: el DHCP no se entera.</p>{/if}
    <div><button class="btn sm whitespace-nowrap" onclick={mkn} disabled={!n.id.trim()} data-net-go>Crear red</button></div>
  </section>

  <section class={SEC}>
    <h3 class={H3}>De dónde salen las subredes</h3>
    <p class="m-0 text-[14px] text-ink-2">Si no dices nada, Docker reparte <code>172.17</code>, <code>172.18</code> y así hasta <code>172.31</code>. En <code>daemon.json</code> se le puede dar otra bolsa de números.</p>
    <label class={[LB, 'max-w-72']}>default-address-pools <input class={IN} value={S.pool} placeholder="la de fábrica" onchange={(e) => pool(e.currentTarget.value.trim())} spellcheck="false" autocomplete="off" data-pool /></label>
  </section>

  {#if G.cmds.length}
    <section class={SEC}><h3 class={H3}>Lo mismo, en la terminal</h3><pre class="m-0 rounded-lg bg-code-bg text-code-ink p-3 text-[13px] leading-[1.6] whitespace-pre-wrap [overflow-wrap:anywhere]" data-cmds>{G.cmds.join('\n')}</pre></section>
  {/if}
</div>
