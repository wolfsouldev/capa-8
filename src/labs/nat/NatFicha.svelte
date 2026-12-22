<script lang="ts">
  import { G, gev, host } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { ep, aclPermits, outIf } from '../../engine/nat';

  const H = $derived(G.sel && G.sel !== 'borde' && G.sel !== 'isp' ? host(G.sel) : undefined);
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  function open() {
    UI.view = 'panel';
    gev.add('open-panel');
  }
  const mine = $derived(H ? G.S.xl.filter((x) => x.il === H.ip) : []);
  const st = $derived(H ? G.S.statics.filter((s) => s.local === H.ip) : []);
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if G.sel === 'borde'}
    <h3 class={H3}>R-Borde</h3>
    <p class="m-0 text-ink-2">El router entre el campus e Internet. Tiene una IP pública, <code>{outIf(G.S).ip}</code>, y el ISP le da el bloque <code>198.51.100.0/29</code> (de la .2 a la .6 son suyas).</p>
    <dl class={DL}>
      {#each G.S.ifs as i (i.name)}<dt class="font-mono font-bold">{i.name}</dt><dd class="m-0"><code>{i.ip}/{i.prefix}</code> <span class={i.role ? 'text-ok-ink font-semibold' : 'text-mute'}>{i.role ?? 'sin marcar'}</span></dd>{/each}
    </dl>
    <p class="m-0 text-[14px] text-ink-2">{G.S.statics.length} estático{G.S.statics.length === 1 ? '' : 's'}, {G.S.xl.length} traducción{G.S.xl.length === 1 ? '' : 'es'} dinámica{G.S.xl.length === 1 ? '' : 's'}.</p>
    <button class="btn whitespace-nowrap" onclick={open} data-open-panel>Configurar NAT</button>
  {:else if G.sel === 'isp'}
    <h3 class={H3}>ISP</h3>
    <p class="m-0 text-ink-2">El proveedor. Sabe llegar a las IP públicas y le ha dado al campus el bloque <code>198.51.100.0/29</code>. Las IP privadas (<code>10.x</code>, <code>172.16-31.x</code>, <code>192.168.x</code>) no las enruta: en Internet hay millones de redes <code>10.34.10.0</code>, ¿a cuál iría?</p>
  {:else if H}
    <h3 class={H3}>{H.name}</h3>
    <dl class={DL}>
      <dt class="text-mute">IP</dt><dd class="m-0 font-mono">{H.ip}</dd>
      {#if H.svc.length}<dt class="text-mute">Servicios</dt><dd class="m-0">{H.svc.map((s) => `${s.name} (${s.proto}/${s.port})`).join(', ')}</dd>{/if}
    </dl>
    {#if H.seg === 'aulas' || H.seg === 'srv'}
      <p class="m-0 text-[14px] text-ink-2">IP privada. Para salir a Internet, R-Borde tiene que cambiarla. {aclPermits(G.S, H.ip) ? 'La ACL 1 lo incluye.' : 'La ACL 1 no lo incluye.'}</p>
      {#if st.length}<p class="m-0 text-[14px]">Estáticos: {#each st as s, k (k)}{k ? ', ' : ''}<code>{ep(s.global, s.gport)} → {ep(s.local, s.lport)}</code>{/each}</p>{/if}
      {#if mine.length}
        <p class="m-0 text-[14px] font-semibold">Sus traducciones ahora:</p>
        <ul class="list-none m-0 p-0 grid gap-0.5 font-mono text-[13px]">{#each mine as x, k (k)}<li>{x.proto} {ep(x.il, x.ilp)} ⇄ {ep(x.ig, x.igp)}</li>{/each}</ul>
      {/if}
    {:else if H.id === 'casa'}
      <p class="m-0 text-[14px] text-ink-2">Un alumno en su casa, en Internet. Para él, el campus es solo <code>198.51.100.2</code> (y las otras IP del bloque). No ve nada de dentro salvo lo que el router redirija.</p>
    {:else if H.id === 'web'}
      <p class="m-0 text-[14px] text-ink-2">Una web que contesta con la IP desde la que la visitas: así se ve qué IP pública usa cada equipo (<code>curl ifconfig.me</code> en el terminal).</p>
    {:else}
      <p class="m-0 text-[14px] text-ink-2">Un servidor DNS de Internet. Las consultas van por UDP al puerto 53: sin conexión, así que el router no sabe cuándo terminan y la traducción caduca por tiempo.</p>
    {/if}
  {:else}
    <p class="m-0 text-ink-2">Pulsa el router, el ISP o un equipo para ver su ficha.</p>
  {/if}
</div>
