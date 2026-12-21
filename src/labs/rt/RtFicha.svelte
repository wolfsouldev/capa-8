<script lang="ts">
  import { G, gev, node, segName, toggleSeg, setShut, ifState } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { rib, segOf, ifOf, codeOf, cidr, isDefault, isRouter, NULL0 } from '../../engine/rt';
  import { netOf } from '../../engine/term/net';

  const sid = $derived(G.sel?.startsWith('seg:') ? G.sel.slice(4) : null);
  const Sg = $derived(sid ? segOf(G.S, sid) : null);
  const N = $derived(G.sel && !sid ? node(G.sel) : undefined);
  const pf = $derived(G.port && N ? ifOf(N, G.port.split(':')[1]) : undefined);
  function open(id: string) {
    G.tab = id;
    UI.view = 'table';
    gev.add('open-table');
  }
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  const members = (id: string) => G.S.nodes.flatMap((n) => n.ifs.filter((i) => i.seg === id).map((i) => ({ n, i })));
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if Sg && sid}
    {@const m = members(sid)}
    {@const ip = m.find((x) => x.i.ip)?.i}
    <h3 class={H3}>{Sg.kind === 'p2p' ? 'Enlace entre routers' : 'Red local'}</h3>
    <p class="m-0">{segName(sid)}</p>
    <dl class={DL}>
      {#if ip}<dt class="text-mute">Red</dt><dd class="m-0 font-mono font-bold">{netOf(ip.ip, ip.prefix)}/{ip.prefix}</dd>{/if}
      {#each m as x (x.n.id + x.i.name)}<dt class="text-mute">{x.n.name}</dt><dd class="m-0 font-mono">{x.i.ip}{isRouter(x.n) ? ` (${x.i.name})` : ''}</dd>{/each}
    </dl>
    {#if Sg.kind === 'p2p'}
      <p class="m-0 text-[14px] text-ink-2">Una /30 tiene 4 direcciones: la de red, dos para los routers y la de broadcast. Justo lo que necesita un cable entre dos.</p>
      {#if sid !== 'wan'}<button class={['btn', Sg.down ? 'acc' : '']} onclick={() => toggleSeg(sid)} data-cut={sid}>{Sg.down ? 'Enchufar el cable' : 'Cortar el cable'}</button>{/if}
      <p class="m-0 text-[13.5px] text-mute">Si se corta, las dos interfaces caen y sus rutas conectadas desaparecen. Las estáticas que iban por ahí, también. Una estática no busca otro camino sola.</p>
    {/if}
  {:else if N && isRouter(N)}
    {@const R = rib(G.S, N)}
    <h3 class={H3}>{N.name}</h3>
    {#if N.fixed}
      <p class="m-0 text-ink-2">El router del proveedor. No es tuyo: no se configura. Sabe llegar a Internet y tiene una ruta de vuelta a <code>10.34.0.0/16</code> por R-Borde (en la vida real, ahí habría NAT: módulo 17).</p>
    {:else}
      {#if pf}
        {@const st = ifState(N, pf.name)}
        <div class="grid gap-1.5 rounded-lg border-[1.5px] border-acc bg-acc-t p-2.5">
          <p class="m-0"><b class="font-mono">{pf.name}</b> <code class="bg-transparent p-0">{pf.ip}/{pf.prefix}</code>: <b class={st === 'up' ? 'text-ok-ink' : 'text-bad-ink'}>{st === 'up' ? 'arriba' : st === 'down' ? 'caída (el cable o el otro lado)' : 'apagada (shutdown)'}</b></p>
          <button class="btn sm justify-self-start" onclick={() => setShut(N.id, pf.name, !pf.shut)} data-if-shut>{pf.shut ? 'no shutdown' : 'shutdown'}</button>
        </div>
      {/if}
      <ul class="list-none m-0 p-0 grid gap-0.5 font-mono text-[13.5px]" data-ficha-rib>
        {#each R.on.filter((e) => e.code !== 'L') as e, k (k)}
          <li><b class={e.code === 'C' ? 'text-ok-ink' : isDefault(e) ? 'text-warn-ink' : 'text-acc-d'}>{codeOf(e).padEnd(3, '\u00a0')}</b> {cidr(e.dst, e.prefix)} {e.code === 'C' ? e.dev : e.dev === NULL0 ? 'Null0' : `via ${e.via}`}</li>
        {/each}
      </ul>
      {#if R.off.length}<p class="m-0 text-[13.5px] text-warn-ink">{R.off.length} estática{R.off.length > 1 ? 's' : ''} fuera de la tabla: {R.off.map((o) => `${cidr(o.r.dst, o.r.prefix)} (${o.why})`).join('; ')}.</p>{/if}
      <button class="btn" onclick={() => open(N.id)} data-open-table>Abrir su tabla de rutas</button>
    {/if}
  {:else if N}
    {@const i = N.ifs[0]}
    {@const gw = N.routes.find(isDefault)?.via}
    <h3 class={H3}>{N.name}</h3>
    <dl class={DL}>
      <dt class="text-mute">IP</dt><dd class="m-0 font-mono">{i.ip}/{i.prefix}</dd>
      <dt class="text-mute">Gateway</dt><dd class="m-0 font-mono">{gw ?? 'ninguno'}</dd>
    </dl>
    <p class="m-0 text-[14px] text-ink-2">{N.fixed ? 'Un servidor de Internet. Para llegar, el paquete tiene que salir por R-Borde hacia el ISP… y la respuesta tiene que saber volver.' : 'Un equipo no enruta: lo que no es de su red lo manda a su gateway, y a partir de ahí deciden los routers. Su tabla tiene dos líneas: su red y la ruta por defecto.'}</p>
  {:else}
    <p class="m-0 text-ink-2">Pulsa un router, un equipo, un cable o una etiqueta de interfaz para ver su ficha.</p>
  {/if}
</div>
