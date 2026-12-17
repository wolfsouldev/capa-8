<script lang="ts">
  import { G, gev, node, setHelper, setSnoop, toggleTrust, toggleOn, setMode, moveHost, setService, nameOf, clock, dur, leaseEnd, T1, T2, maskStr, SRV_IP } from './store.svelte';
  import { SEGS } from './scene';
  import { UI, toast } from '../shell/ui.svelte';

  const id = $derived(G.sel ?? G.cli);
  const sw = $derived(id?.startsWith('sw:') ? SEGS[id.slice(3)] : undefined);
  const swRed = $derived(sw?.name.toLowerCase() ?? '');
  const R = $derived(G.S.sc.router);
  const n = $derived(id && !sw && id !== R?.id ? node(id) : undefined);
  let fHelper = $state('');
  let fIp = $state(''),
    fP = $state('24'),
    fGw = $state('');
  $effect(() => {
    fHelper = R?.ifs.find((i) => i.seg === 'lab')?.helper ?? '';
  });
  $effect(() => {
    if (n) {
      fIp = n.ip && !n.apipa ? n.ip : n.seg === 'lab' ? '192.168.20.' : '192.168.10.';
      fP = String(n.prefix && !n.apipa ? n.prefix : 24);
      fGw = n.gw ?? (n.seg === 'lab' ? '192.168.20.1' : '192.168.10.1');
    }
  });
  const KIND: Record<string, string> = { pc: 'Ordenador', laptop: 'Portátil', printer: 'Impresora', server: 'Servidor', router: 'Router WiFi doméstico', phone: 'Teléfono' };
  const OS: Record<string, string> = { linux: 'Linux', windows: 'Windows', net: 'su propio sistema' };
  function helper() {
    const e = setHelper(fHelper);
    if (e) return toast(e, 'e');
    toast(fHelper.trim() ? `El router reenviará el DHCP del laboratorio a ${fHelper.trim()}.` : 'Relay quitado: el DHCP del laboratorio ya no sale de su red.', 'g');
  }
  function stat() {
    if (!n) return;
    const e = setMode(n.id, 'static', fIp.trim(), parseInt(fP, 10) || 24, fGw.trim());
    if (e) return toast(e, 'e');
    toast(`${n.name}: IP fija ${fIp.trim()}.`, 'g');
  }
  function openSrv() {
    UI.view = 'srv';
    gev.add('view-srv');
  }
  const FT = 'text-[22px] m-0 mb-1';
  const SH = 'text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const KV = 'grid grid-cols-[118px_1fr] gap-x-2 gap-y-1 m-0 mb-2 text-[15px]';
  const DT = 'text-mute text-[14px]';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const INP = 'leading-[inherit] font-mono text-[15px] p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const SW = 'flex gap-3 items-center py-2 px-3 rounded-lg border-[1.5px] border-line bg-sheet cursor-pointer text-[14.5px] text-left w-full aria-checked:border-ok';
  const DOT = (on: boolean) => ['flex-none size-3 rounded-full', on ? 'bg-ok' : 'bg-paper-3 border border-line-2'];
</script>

{#if sw}
  <h2 class={FT}>Switch de la {swRed}</h2>
  <p class="mut text-[14px] m-0 mb-3">Conecta los equipos de <code>{sw.net}</code>. Los broadcast (como el DISCOVER) los reparte por todos sus puertos.</p>
  <h3 class={SH}>DHCP snooping</h3>
  <p class="text-[14.5px] m-0 mb-2">Con el snooping encendido, el switch solo deja pasar respuestas de servidor DHCP (OFFER, ACK, NAK) que entren por un <b>puerto de confianza</b>. Las demás las tira: así un router doméstico enchufado por error no reparte IP.</p>
  <button class={SW} role="switch" aria-checked={G.S.sc.snoop} onclick={() => setSnoop(!G.S.sc.snoop)} data-snoop>
    <span class={DOT(G.S.sc.snoop)}></span><span><b>DHCP snooping</b> {G.S.sc.snoop ? 'activo' : 'apagado'}</span>
  </button>
  <h3 class={SH}>Puertos</h3>
  <div class="grid gap-1.5" data-ports>
    {#each [...G.S.sc.hosts.filter((h) => h.seg === sw.id).map((h) => h.id), ...(R?.ifs.some((i) => i.seg === sw.id) ? [R.id] : [])] as p (p)}
      {@const t = G.S.sc.trust.includes(p)}
      <button class={SW} role="switch" aria-checked={t} onclick={() => toggleTrust(p)} data-trust={p}>
        <span class={DOT(t)}></span><span class="flex-1">{nameOf(p)}</span><span class={['text-[13px] font-semibold', t ? 'text-ok-ink' : 'text-mute']}>{t ? 'de confianza' : 'sin confianza'}</span>
      </button>
    {/each}
  </div>
  <p class="text-[13.5px] text-mute mt-2">De confianza deben ser solo los puertos del servidor DHCP de verdad y del router (por donde llegan las respuestas del relay).</p>
{:else if R && id === R.id}
  <h2 class={FT}>{R.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">Une el aula y el laboratorio. Es el gateway de las dos redes.</p>
  <table class="w-full border-collapse text-[13.5px] mb-2" data-ficha-ifs>
    <thead><tr><th class={TH}>Interfaz</th><th class={TH}>IP</th><th class={TH}>Red</th><th class={TH}>Relay</th></tr></thead>
    <tbody>
      {#each R.ifs as f (f.name)}
        <tr><td class={TD}><code>{f.name}</code></td><td class={TD}><code class="text-[12.5px]">{f.ip}/{f.prefix}</code></td><td class="{TD} text-[13px]">{SEGS[f.seg].name}</td><td class="{TD} text-[13px]">{f.helper ? f.helper : '—'}</td></tr>
      {/each}
    </tbody>
  </table>
  <h3 class={SH}>Relay DHCP en eth1 (laboratorio)</h3>
  <p class="text-[14.5px] m-0 mb-2">Un router <b>no reenvía broadcast</b>. Para que el DHCP del laboratorio llegue al servidor del aula, el router hace de <b>relay</b>: coge el DISCOVER y lo manda como unicast al servidor, apuntando en <b>giaddr</b> su IP del laboratorio. En Cisco se configura así:</p>
  <pre class="m-0 mb-2 rounded-lg bg-term-bg text-term-ink py-2 px-3 text-[13px] font-mono">interface eth1
 ip helper-address {fHelper || SRV_IP}</pre>
  <div class="flex gap-2 items-end">
    <label class="grid gap-0.5 text-[13px] text-mute flex-1">IP del servidor DHCP (helper)<input class={INP} bind:value={fHelper} data-f="helper" placeholder="vacío: sin relay" autocomplete="off" onkeydown={(e) => e.key === 'Enter' && helper()} /></label>
    <button class="btn sm acc" onclick={helper} data-save-helper>Guardar</button>
  </div>
{:else if n}
  <h2 class={FT}>{n.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">{KIND[n.kind]} con {OS[n.os]}, en la {SEGS[n.seg].name.toLowerCase()}.</p>

  {#if n.id === 'wifi'}
    <p class="text-[14.5px] m-0 mb-2">Un router WiFi <b>de casa</b> que alguien ha enchufado en el aula. Trae su propio servidor DHCP encendido, que reparte <code>192.168.0.x</code> con gateway <code>192.168.0.1</code>, y contesta <b>más rápido</b> que el servidor de la escuela.</p>
    <p class="text-[14.5px] m-0 mb-2">Quien se quede con su oferta tendrá IP, sí, pero de otra red: no llegará al laboratorio ni al servidor.</p>
  {/if}

  <h3 class={SH}>Configuración de red</h3>
  <dl class={KV}>
    <dt class={DT}>IP</dt><dd class="m-0"><code class={n.apipa ? 'text-bad-ink font-bold' : ''}>{n.ip ? `${n.ip}/${n.prefix}` : 'ninguna'}</code>{#if n.apipa} <b class="text-bad-ink text-[13.5px]">APIPA</b>{/if}</dd>
    <dt class={DT}>Máscara</dt><dd class="m-0"><code>{n.prefix != null ? maskStr(n.prefix) : '—'}</code></dd>
    <dt class={DT}>Gateway</dt><dd class="m-0"><code>{n.gw ?? '—'}</code></dd>
    <dt class={DT}>DNS</dt><dd class="m-0"><code>{n.dns.length ? n.dns.join(', ') : '—'}</code></dd>
    <dt class={DT}>MAC</dt><dd class="m-0"><code class="text-[13.5px]">{n.mac}</code></dd>
    <dt class={DT}>Cómo la obtiene</dt><dd class="m-0">{n.srv ? 'IP fija (es servidor)' : n.mode === 'static' ? 'IP fija, puesta a mano' : 'DHCP (automática)'}</dd>
  </dl>

  {#if n.lease}
    {@const l = n.lease}
    <h3 class={SH}>Concesión</h3>
    <dl class={KV} data-ficha-lease>
      <dt class={DT}>Servidor</dt><dd class="m-0"><code>{l.server}</code></dd>
      <dt class={DT}>Obtenida</dt><dd class="m-0">{clock(l.at)}</dd>
      <dt class={DT}>Dura</dt><dd class="m-0">{dur(l.secs)}</dd>
      <dt class={DT}>Renueva (T1)</dt><dd class="m-0">{clock(l.at + l.secs * T1)}</dd>
      <dt class={DT}>Rebind (T2)</dt><dd class="m-0">{clock(l.at + l.secs * T2)}</dd>
      <dt class={DT}>Caduca</dt><dd class="m-0"><b>{clock(leaseEnd(l))}</b></dd>
    </dl>
  {/if}

  {#if n.srv && n.id !== 'wifi'}
    <h3 class={SH}>Servicio DHCP</h3>
    <button class={SW} role="switch" aria-checked={n.srv.on} onclick={() => setService(!n.srv!.on, n.id)} data-service-ficha>
      <span class={DOT(n.srv.on)}></span><span><b>isc-dhcp-server</b> {n.srv.on ? 'en marcha' : 'parado'}</span>
    </button>
    <button class="btn sm mt-2" onclick={openSrv} data-open-srv>Ver ámbitos y concesiones</button>
  {/if}

  <h3 class={SH}>Cambiar</h3>
  <div class="grid gap-2">
    <button class={SW} role="switch" aria-checked={n.on} onclick={() => toggleOn(n.id)} data-toggle="on">
      <span class={DOT(n.on)}></span><span>{n.id === 'wifi' ? (n.on ? 'Enchufado al switch del aula' : 'Desenchufado') : n.on ? 'Encendido y con cable' : 'Apagado o sin cable'}</span>
    </button>
    {#if n.id === 'lap'}
      <button class="btn sm" onclick={() => moveHost(n.id)} data-move>Llevarlo {n.seg === 'aula' ? 'al laboratorio' : 'al aula'}</button>
      <p class="m-0 text-[13.5px] text-mute">Al cambiarlo de red conserva la IP y la concesión que tenía: tendrá que pedir otra.</p>
    {/if}
    {#if !n.srv}
      <div class="flex gap-2" role="radiogroup" aria-label="Cómo obtiene la IP">
        <button class={['btn sm', n.mode === 'dhcp' && 'pri']} role="radio" aria-checked={n.mode === 'dhcp'} onclick={() => setMode(n.id, 'dhcp')} data-mode="dhcp">DHCP</button>
        <button class={['btn sm', n.mode === 'static' && 'pri']} role="radio" aria-checked={n.mode === 'static'} onclick={stat} data-mode="static">IP fija</button>
      </div>
      <div class="grid grid-cols-[1fr_64px] gap-2">
        <label class="grid gap-0.5 text-[13px] text-mute">IP fija<input class={INP} bind:value={fIp} data-f="sip" autocomplete="off" /></label>
        <label class="grid gap-0.5 text-[13px] text-mute">/<input class={INP} bind:value={fP} data-f="sprefix" inputmode="numeric" autocomplete="off" /></label>
        <label class="grid gap-0.5 text-[13px] text-mute col-span-2">Gateway<input class={INP} bind:value={fGw} data-f="sgw" autocomplete="off" /></label>
      </div>
      <button class="btn sm" onclick={stat} data-save-static>Poner esta IP fija</button>
      <p class="m-0 text-[13.5px] text-mute">Una IP fija dentro del rango del DHCP es una mala idea: el servidor no sabe que está ocupada y puede dársela a otro.</p>
    {/if}
  </div>
{:else}
  <p class="mut">Pulsa un equipo, el router o un switch en el mapa para ver su ficha.</p>
{/if}
