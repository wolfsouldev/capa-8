<script lang="ts">
  import { G, gev, edit, nameOf } from './store.svelte';
  import { plug } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { host, hv, ifc, llOf, on6, sh, ISP, TUN } from '../../engine/v6';
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px] [overflow-wrap:anywhere]';
  const h = $derived(G.sel ? host(G.sel) : undefined);
  const v = $derived(h ? hv(G.S, h.id) : null);
  const st = $derived(h ? G.S.H[h.id] : undefined);
  const ABOUT: Record<string, string> = {
    aula: 'Un PC de un aula, con Linux. Se hace el identificador con su MAC (EUI-64), a la antigua.',
    movil: 'Un teléfono en la Wi-Fi de las aulas. Android no usa DHCPv6: todo lo que necesita tiene que venir en el RA.',
    profe: 'El portátil de un profesor. Usa identificadores al azar.',
    moodle: 'El campus virtual. Un servidor lleva la dirección puesta a mano, para que no cambie nunca.',
    dns: 'El que traduce nombres, también con registros AAAA.',
    web: 'Una web cualquiera de Internet, con IPv6 y con IPv4.',
    casa: 'Alguien en su casa. Puede ser un estudiante… o cualquiera.',
    r1: 'El router del campus. El proveedor le ha dado un /48 entero: 65.536 subredes.',
    sw1: 'El switch de las aulas. No tiene que saber de IPv6 para pasarlo, pero puede vigilar quién manda RA.',
    isp: `El proveedor. Manda a R1 todo lo de ${ISP.site}/48. Su tramo hacia las casas solo admite paquetes de ${TUN}.`,
    intruso: 'Alguien ha enchufado un portátil en una toma libre, y se anuncia como router.',
  };
  const SRC: Record<string, string> = { slaac: 'se la ha hecho él', temp: 'temporal, para salir', dhcp: 'dada por DHCPv6', static: 'puesta a mano' };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if G.sel}
    <h3 class={H3}>{nameOf(G.sel)}</h3>
    <p class="m-0 text-ink-2">{ABOUT[G.sel]}</p>
    {#if h && v}
      <dl class={DL} data-ficha={h.id}>
        {#each v.addrs as a (a.ip)}<dt class="text-mute">Global</dt><dd class="m-0"><span class="font-mono text-[13.5px]">{a.ip}/{a.len}</span><br /><span class="text-[13px] text-mute">{SRC[a.src]}</span></dd>{/each}
        <dt class="text-mute">De enlace</dt><dd class="m-0 font-mono text-[13.5px]" data-ll>{v.ll}</dd>
        {#if h.seg !== 'g3'}
          <dt class="text-mute">Puerta</dt><dd class="m-0 font-mono text-[13.5px]">{v.gw?.ip ?? 'ninguna'}</dd>
          <dt class="text-mute">DNS</dt><dd class="m-0 font-mono text-[13.5px]">{v.dns ?? 'nadie se lo ha dicho'}</dd>
        {/if}
        {#if h.mac}<dt class="text-mute">MAC</dt><dd class="m-0 font-mono text-[13.5px]">{h.mac}</dd>{/if}
        {#if G.S.v4 || h.seg === 'g3'}<dt class="text-mute">IPv4</dt><dd class="m-0 font-mono text-[13.5px]">{h.v4}</dd>{/if}
      </dl>
      {#each v.why as w (w)}<p class="m-0 rounded-lg border-l-4 border-l-warn bg-warn-t py-1.5 px-3 text-[14px] text-warn-ink">{w}</p>{/each}
      {#if st}
        <label class="flex gap-2 items-center text-[14.5px]"><input type="checkbox" checked={st.priv} onchange={(e) => { const x = (e.currentTarget as HTMLInputElement).checked; const id = h.id; edit((N) => (N.H[id].priv = x)); gev.add(x ? 'priv-on' : 'priv-off'); }} data-priv /> Usar direcciones temporales para salir</label>
        <div class="flex flex-wrap gap-2">
          <button class="btn sm whitespace-nowrap" disabled={G.busy} onclick={() => { UI.view = 'lab'; plug(h.id); }} data-ficha-plug>Volver a enchufarlo</button>
          {#if st.priv}<button class="btn sm ghost whitespace-nowrap" onclick={() => { const id = h.id; edit((N) => N.H[id].rot++); gev.add('rot'); }} data-rot>Un día después</button>{/if}
        </div>
      {/if}
    {:else if G.sel === 'r1'}
      <dl class={DL}>{#each G.S.I as i (i.id)}<dt class="text-mute">{sh(i.id)}</dt><dd class="m-0 font-mono text-[13.5px]">{on6(i) ? [...i.addrs.map((a) => `${a.ip}/${a.len}`), llOf(i)].join(', ') : 'sin IPv6'}</dd>{/each}</dl>
      <div><button class="btn sm whitespace-nowrap" onclick={() => { UI.view = 'panel'; G.if = ifc(G.S, 'g0').id; }}>Configurar</button></div>
    {:else if G.sel === 'isp'}
      <dl class={DL}><dt class="text-mute">Hacia R1</dt><dd class="m-0 font-mono text-[13.5px]">{ISP.ip}, {ISP.ll}</dd><dt class="text-mute">Espera a R1 en</dt><dd class="m-0 font-mono text-[13.5px]">{ISP.wan}</dd></dl>
    {/if}
  {:else}
    <p class="m-0 text-ink-2">Pulsa un equipo, R1 o el switch en el mapa para ver su ficha.</p>
  {/if}
</div>
