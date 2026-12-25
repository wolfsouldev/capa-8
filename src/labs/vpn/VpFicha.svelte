<script lang="ts">
  import { G, gev, nameOf, setUp } from './store.svelte';
  import { toast, UI } from '../shell/ui.svelte';
  import { handshake, host, lanIp, PUB, running, tunnel, type WId } from '../../engine/vpn';
  import { pubOf, short } from '../../engine/wg';
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px] [overflow-wrap:anywhere]';
  const MO = 'm-0 font-mono text-[13.5px]';
  const S = $derived(G.S);
  const id = $derived(G.sel);
  const h = $derived(id ? host(id) : undefined);
  const wid = $derived(id === 'casa' || id === 'movil' || id === 'vpn' ? (id as WId) : null);
  const w = $derived(wid ? running(S, wid) : null);
  const hs = $derived(id === 'casa' || id === 'movil' ? (w ? handshake(S, id) : null) : null);
  const ABOUT: Record<string, string> = {
    casa: 'Alguien que quiere trabajar desde una cafetería. La Wi-Fi es de otro, y no hay que fiarse.',
    movil: 'El móvil de quien está de guardia. Sale por la red 4G, detrás del NAT de la operadora.',
    vpn: 'Un Linux dentro del campus, en la red de servidores. Es quien abre los paquetes de WireGuard.',
    moodle: 'El campus virtual. Esta copia solo tiene dirección privada: desde Internet no existe.',
    aula: 'Un PC cualquiera de un aula.',
    sede: 'Un PC de la oficina de Cárdenas. No tiene nada de VPN: se encarga su router.',
    web: 'Una web cualquiera de Internet, de las que todavía van sin https.',
    cafe: 'El router de la cafetería. Hace NAT, como el de cualquier casa.',
    op: 'La operadora. También hace NAT: el móvil no tiene IP pública propia.',
    isp: 'Todo lo que hay en medio. Cualquiera de ellos puede mirar lo que pasa sin cifrar.',
    r1: 'El router del campus, un Cisco. Hace NAT, filtra lo que entra y puede montar un túnel con R2.',
    r2: 'El router de la sede. Con un túnel hacia R1, los PC de aquí ven el campus como si estuvieran allí.',
  };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if id}
    <h3 class={H3}>{nameOf(id)}</h3>
    <p class="m-0 text-ink-2">{ABOUT[id]}</p>
    <dl class={DL} data-ficha={id}>
      {#if h}<dt class="text-mute">En su red</dt><dd class={MO}>{lanIp(S, h.id)}</dd>{/if}
      {#if id === 'casa' || id === 'cafe'}<dt class="text-mute">Hacia fuera</dt><dd class={MO}>{PUB.cafe}</dd>{/if}
      {#if id === 'movil' || id === 'op'}<dt class="text-mute">Hacia fuera</dt><dd class={MO}>{PUB.op}</dd>{/if}
      {#if id === 'r1' || id === 'r2'}<dt class="text-mute">Pública</dt><dd class={MO}>{PUB[id]}</dd><dt class="text-mute">Túnel</dt><dd class="m-0">{@html tunnel(S).why}</dd>{/if}
      {#if w}
        <dt class="text-mute">En el túnel</dt><dd class={MO}>{w.addr?.ip}</dd>
        <dt class="text-mute">Su pública</dt><dd class={MO}>{short(pubOf(w.priv))}</dd>
        {#each w.peers as p, k (k)}<dt class="text-mute">Vecino</dt><dd class="m-0"><span class="font-mono text-[13.5px]">{short(p.pub)}</span><br /><span class="text-[13px] text-mute">{p.allowed.map((a) => `${a.ip}/${a.len}`).join(', ')}</span></dd>{/each}
      {/if}
    </dl>
    {#if hs}<p class={['m-0 rounded-lg border-l-4 py-1.5 px-3 text-[14px]', hs.ok ? 'border-l-ok bg-ok-t text-ok-ink' : 'border-l-bad bg-bad-t text-bad-ink']}>{@html hs.why}</p>{/if}
    {#if wid}
      <div class="flex flex-wrap gap-2">
        <button class="btn sm whitespace-nowrap" onclick={() => { const e = setUp(wid!, !S.wg[wid!].up); if (e) toast(e, 'e'); }} data-ficha-up>{S.wg[wid].up ? 'Apagar wg0' : 'Levantar wg0'}</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => { G.wg = wid!; UI.view = 'wg'; gev.add('wgtab-' + wid); }}>Ver su wg0.conf</button>
      </div>
    {:else if id === 'r1' || id === 'r2'}<div><button class="btn sm whitespace-nowrap" onclick={() => (UI.view = 'ipsec')}>Configurar el túnel</button></div>{/if}
  {:else}
    <p class="m-0 text-ink-2">Pulsa un equipo o un router en el mapa para ver su ficha.</p>
  {/if}
</div>
