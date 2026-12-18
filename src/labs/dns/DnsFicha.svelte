<script lang="ts">
  import { G, ev, node, zone, setNs, addHost, delHost, flushClient, flushSrv, setService, setRecursion, setWan, toggleOn, clock, dur, alive, relOf, valOut, DOM, SRV_IP } from './store.svelte';
  import { UI, toast } from '../shell/ui.svelte';

  const id = $derived(G.sel ?? G.cli);
  const R = $derived(G.S.sc.router);
  const n = $derived(id && id !== 'sw' && id !== 'router' ? node(id) : undefined);
  const now = $derived(G.S.sc.now);
  let fNs = $state(''),
    fSearch = $state(''),
    fHip = $state(''),
    fHname = $state('');
  $effect(() => {
    if (n) {
      fNs = n.ns.join(', ');
      fSearch = n.search ?? '';
    }
  });
  function saveNs() {
    if (!n) return;
    const e = setNs(n.id, fNs, fSearch);
    if (e) return toast(e, 'e');
    toast(`${n.name}: DNS ${n.ns.join(', ') || 'ninguno'}${n.search ? `, busca en ${n.search}` : ''}.`, 'g');
  }
  function addH() {
    if (!n) return;
    const e = addHost(n.id, fHip, fHname);
    if (e) return toast(e, 'e');
    toast(`Añadido al archivo hosts de ${n.name}: ${fHip.trim()} ${fHname.trim()}.`, 'g');
    fHip = fHname = '';
  }
  function openSrv(tab = 'z:fwd') {
    G.tab = tab;
    UI.view = 'srv';
    ev('view-srv');
  }
  /** nombres de la zona que llevan a este equipo */
  const names = $derived.by(() => {
    const z = zone('fwd');
    if (!n || !z) return [] as string[];
    const direct = z.rrs.filter((r) => (r.type === 'A' || r.type === 'AAAA') && r.value === n.ip).map((r) => r.name);
    const alias = z.rrs.filter((r) => r.type === 'CNAME' && direct.includes(r.value)).map((r) => r.name);
    return [...new Set([...direct, ...alias])];
  });
  const ROLE: Record<string, string> = {
    root: 'Uno de los 13 nombres de servidores raíz (en realidad cientos de máquinas repartidas por el mundo). No sabe la IP de casi nada, pero sabe quién lleva cada dominio de primer nivel: .cu, .com, .org…',
    tld: 'Servidor de un dominio de primer nivel (TLD). No sabe la IP de www.umcc.cu, pero sabe qué servidor lleva umcc.cu.',
    auth: 'Servidor autoritativo: es el dueño de la zona y contesta con autoridad (aa). Aquí termina la búsqueda.',
  };
  const ROLEN: Record<string, string> = { root: 'Servidor raíz', tld: 'Servidor de TLD', auth: 'Servidor autoritativo' };
  const FT = 'text-[22px] m-0 mb-1';
  const SH = 'text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const KV = 'grid grid-cols-[118px_1fr] gap-x-2 gap-y-1 m-0 mb-2 text-[15px]';
  const DT = 'text-mute text-[14px]';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const INP = 'leading-[inherit] font-mono text-[15px] p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SW = 'flex gap-3 items-center py-2 px-3 rounded-lg border-[1.5px] border-line bg-sheet cursor-pointer text-[14.5px] text-left w-full aria-checked:border-ok';
  const DOT = (on: boolean) => ['flex-none size-3 rounded-full', on ? 'bg-ok' : 'bg-paper-3 border border-line-2'];
</script>

{#if id === 'sw'}
  <h2 class={FT}>Switch de la escuela</h2>
  <p class="mut text-[14px] m-0 mb-3">Une los equipos de <code>192.168.10.0/24</code> con el router. Las preguntas al DNS de la escuela no salen de aquí: van de un equipo al servidor por el switch.</p>
{:else if id === 'router'}
  <h2 class={FT}>{R.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">El gateway de la escuela (<code>{R.ip}</code>) y su salida a Internet.</p>
  <button class={SW} role="switch" aria-checked={R.wan} onclick={() => setWan(!R.wan)} data-wan>
    <span class={DOT(R.wan)}></span><span><b>Salida a Internet</b> {R.wan ? 'conectada' : 'cortada'}</span>
  </button>
  <p class="text-[14px] text-ink-2 mt-2">Sin Internet, el servidor DNS de la escuela sigue contestando lo suyo (<code>escuela.lab</code>), pero no puede llegar a la raíz: lo de fuera da <b>SERVFAIL</b>, salvo lo que tenga todavía en caché.</p>
{:else if n?.net === 'inet' && n.srv}
  {@const z = n.srv.zones[0]}
  <h2 class={FT}>{ROLEN[n.srv.role]}</h2>
  <p class="mut text-[14px] m-0 mb-3">{ROLE[n.srv.role]}</p>
  <dl class={KV}>
    <dt class={DT}>Nombre</dt><dd class="m-0"><code class="font-bold">{n.srv.fqdn}</code></dd>
    <dt class={DT}>IP</dt><dd class="m-0"><code>{n.ip}</code></dd>
    <dt class={DT}>Zona</dt><dd class="m-0"><code>{z.origin || '. (la raíz)'}</code></dd>
    <dt class={DT}>Recursión</dt><dd class="m-0">no: solo contesta lo suyo o da una referencia</dd>
  </dl>
  <button class={SW} role="switch" aria-checked={n.on} onclick={() => toggleOn(n.id)} data-toggle="on">
    <span class={DOT(n.on)}></span><span><b>Servidor</b> {n.on ? 'funcionando' : 'caído'}</span>
  </button>
  <h3 class={SH}>Su zona <span class="font-normal text-[13.5px] text-mute">solo lectura</span></h3>
  <div class="overflow-x-auto">
    <table class="w-full border-collapse text-[13px]" data-ficha-zone>
      <thead><tr><th class={TH}>Nombre</th><th class={TH}>Tipo</th><th class={TH}>Valor</th></tr></thead>
      <tbody>
        {#each z.rrs as r, k (k)}
          <tr><td class={TD}><code class="text-[12.5px] break-all">{relOf(z, r.name)}</code></td><td class="{TD} font-mono font-bold text-[12.5px]">{r.type}</td><td class="{TD} font-mono text-[12.5px] break-all">{valOut(r)}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if n.srv.role !== 'auth'}<p class="text-[13.5px] text-mute mt-2">Los NS de un nombre que no es el suyo son una <b>delegación</b>: «eso lo lleva otro». La IP que los acompaña es el <b>glue</b>, para poder llegar a él.</p>{/if}
{:else if n?.srv}
  {@const S = n.srv}
  {@const c = alive(S.cache, now)}
  <h2 class={FT}>{n.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">El servidor DNS de la escuela (BIND). Es <b>autoritativo</b> para <code>{DOM}</code> y su zona inversa, y hace de <b>resolutor recursivo</b> para los equipos de la red.</p>
  <dl class={KV}>
    <dt class={DT}>IP</dt><dd class="m-0"><code class="font-bold">{n.ip}</code></dd>
    <dt class={DT}>Nombre</dt><dd class="m-0"><code>{S.fqdn}</code></dd>
    <dt class={DT}>Zonas</dt><dd class="m-0 grid">{#each S.zones as z (z.id)}<code class="text-[13.5px] break-all">{z.origin} <span class="text-mute">serie {z.serial}</span></code>{/each}</dd>
    <dt class={DT}>Caché</dt><dd class="m-0">{c.length} entrada{c.length === 1 ? '' : 's'}</dd>
  </dl>
  <div class="grid gap-1.5">
    <button class={SW} role="switch" aria-checked={S.on} onclick={() => setService(!S.on)} data-service-ficha>
      <span class={DOT(S.on)}></span><span><b>Servicio named</b> {S.on ? 'en marcha' : 'parado'}</span>
    </button>
    <button class={SW} role="switch" aria-checked={S.recursion} onclick={() => setRecursion(!S.recursion)} data-recursion-ficha>
      <span class={DOT(S.recursion)}></span><span><b>Recursión</b> {S.recursion ? 'activa: busca nombres de fuera' : 'desactivada: solo lo suyo'}</span>
    </button>
  </div>
  <div class="flex flex-wrap gap-2 mt-3">
    <button class="btn sm acc" onclick={() => openSrv('z:fwd')} data-open-srv>Abrir la administración</button>
    <button class="btn sm" onclick={() => (flushSrv(), toast('Caché del servidor vaciada.', 'g'))} disabled={!c.length} data-flush-srv>Vaciar su caché</button>
  </div>
  <p class="text-[13.5px] text-mute mt-2">Si lo paras, los equipos no podrán convertir ningún nombre en IP. Por IP todo seguiría funcionando.</p>
{:else if n}
  {@const c = alive(n.cache, now)}
  <h2 class={FT}>{n.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">{n.web ? `Servidor web de la escuela: ${n.web.toLowerCase()}.` : n.os === 'windows' ? 'Ordenador con Windows. Guarda en caché lo que pregunta.' : 'Ordenador con Linux. No guarda caché DNS propia: pregunta al servidor cada vez.'}</p>
  <dl class={KV}>
    <dt class={DT}>IP</dt><dd class="m-0"><code class="font-bold">{n.ip}/24</code></dd>
    <dt class={DT}>Sistema</dt><dd class="m-0">{n.os === 'windows' ? 'Windows' : 'Linux'}</dd>
    {#if n.web}<dt class={DT}>Sus nombres</dt><dd class="m-0 grid">{#each names as x (x)}<code class="text-[13.5px]">{x}</code>{:else}<span class="text-bad-ink font-semibold text-[14px]">ninguno apunta a {n.ip}</span>{/each}</dd>{/if}
  </dl>
  <button class={SW} role="switch" aria-checked={n.on} onclick={() => toggleOn(n.id)} data-toggle="on">
    <span class={DOT(n.on)}></span><span><b>Equipo</b> {n.on ? 'encendido y conectado' : 'apagado'}</span>
  </button>

  <h3 class={SH}>Servidor DNS <span class="font-normal text-[13.5px] text-mute">{n.os === 'windows' ? 'propiedades de IPv4' : '/etc/resolv.conf'}</span></h3>
  <div class="grid gap-2">
    <label class={LBL}>Servidores DNS, en orden<input class={INP} bind:value={fNs} data-f="ns" placeholder={SRV_IP} autocomplete="off" spellcheck="false" /></label>
    <label class={LBL}>Dominio de búsqueda<input class={INP} bind:value={fSearch} data-f="search" placeholder={DOM} autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && saveNs()} /></label>
    <div><button class="btn sm acc" onclick={saveNs} data-save-ns>Guardar</button></div>
  </div>
  <p class="text-[13.5px] text-mute mt-2">Con el dominio de búsqueda, <code>intranet</code> a secas se completa como <code>intranet.{n.search ?? DOM}</code>.</p>

  <h3 class={SH}>Archivo hosts <span class="font-normal text-[13.5px] text-mute">{n.os === 'windows' ? 'C:\\Windows\\System32\\drivers\\etc\\hosts' : '/etc/hosts'}</span></h3>
  <p class="text-[14px] text-ink-2 m-0 mb-2">Se mira <b>antes</b> que el DNS. Lo que pongas aquí gana siempre, aunque esté mal.</p>
  {#if n.hosts.length}
    <ul class="list-none m-0 mb-2 p-0 grid gap-1" data-hosts>
      {#each n.hosts as [hn, ip] (hn)}
        <li class="flex gap-2 items-center rounded-lg border-[1.5px] border-warn bg-warn-t py-1 px-2.5 font-mono text-[13.5px]">
          <b>{ip}</b><span class="flex-1 break-all">{hn}</span>
          <button class="size-6 rounded-full border-0 bg-transparent cursor-pointer text-ink-2 hover:text-bad-ink" aria-label={`Quitar ${hn} del archivo hosts`} onclick={() => delHost(n.id, hn)} data-del-host={hn}>✕</button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="m-0 mb-2 text-[13.5px] text-mute">Sin entradas propias (solo localhost).</p>
  {/if}
  <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] gap-2 items-end">
    <label class={LBL}>IP<input class={INP} bind:value={fHip} data-f="hip" placeholder="192.168.10.20" autocomplete="off" /></label>
    <label class={LBL}>Nombre<input class={INP} bind:value={fHname} data-f="hname" placeholder="intranet.escuela.lab" autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && addH()} /></label>
    <button class="btn sm" onclick={addH} data-add-host>Añadir</button>
  </div>

  {#if n.os === 'windows'}
    <h3 class={SH}>Caché DNS de Windows <span class="font-normal text-[13.5px] text-mute">ipconfig /displaydns</span></h3>
    {#if c.length}
      <table class="w-full border-collapse text-[13px] mb-2" data-client-cache>
        <thead><tr><th class={TH}>Nombre</th><th class={TH}>Valor</th><th class={TH}>Le quedan</th></tr></thead>
        <tbody>
          {#each c as e (e.name + e.type)}
            <tr><td class={TD}><code class="text-[12.5px] break-all">{e.name}</code> <span class="text-mute text-[12px]">{e.type}</span></td><td class="{TD} font-mono text-[12.5px] break-all">{#if e.rrs.length}{e.rrs.map((r) => r.value).join(', ')}{:else}<span class="font-body text-warn-ink font-semibold">no existe</span>{/if}</td><td class="{TD} whitespace-nowrap text-[12.5px]">{dur(e.exp - now)}</td></tr>
          {/each}
        </tbody>
      </table>
    {:else}
      <p class="m-0 mb-2 text-[13.5px] text-mute">Vacía.</p>
    {/if}
    <button class="btn sm" onclick={() => (flushClient(n.id), toast('Caché de Windows vaciada (ipconfig /flushdns).', 'g'))} disabled={!c.length} data-flush-client>Vaciar (ipconfig /flushdns)</button>
    <p class="text-[13.5px] text-mute mt-2">Lo que guarda dura lo que diga su TTL (los «no existe», como mucho 15 minutos). Reloj: {clock(now)}.</p>
  {/if}
{:else}
  <p class="text-mute">Pulsa un equipo del mapa para ver su ficha.</p>
{/if}
