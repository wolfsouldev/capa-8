<script lang="ts">
  import { G, ev, host, conn, toggleOn, setFw, sockets, nameOf, svcName, resTxt, ms } from './store.svelte';
  import { UI } from '../shell/ui.svelte';

  const c = $derived(conn(G.cid));
  const id = $derived(G.sel ?? c?.cli ?? 'pc-a');
  const h = $derived(host(id));
  const socks = $derived(h ? sockets(G.S.sc, h.id) : []);
  function openSrv(tab = 'svcs') {
    G.tab = tab;
    UI.view = 'srv';
    ev('view-srv');
  }
  const ST: Record<string, string> = { ESTABLISHED: 'ESTAB', 'SYN-RECEIVED': 'SYN-RECV' };
  const stK = (s: string) => (s === 'LISTEN' || s === 'UNCONN' ? 'text-ink-2' : s === 'ESTABLISHED' ? 'text-ok-ink font-bold' : 'text-warn-ink font-bold');
  const FT = 'text-[22px] m-0 mb-1';
  const SH = 'text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const KV = 'grid grid-cols-[128px_1fr] gap-x-2 gap-y-1 m-0 mb-2 text-[15px]';
  const DT = 'text-mute text-[14px]';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-1.5 border-b border-line';
  const TD = 'py-1 px-1.5 border-b border-paper-2 align-top font-mono text-[12.5px] whitespace-nowrap';
  const SW = 'flex gap-3 items-center py-2 px-3 rounded-lg border-[1.5px] border-line bg-sheet cursor-pointer text-[14.5px] text-left w-full aria-checked:border-ok';
  const DOT = (on: boolean) => ['flex-none size-3 rounded-full', on ? 'bg-ok' : 'bg-paper-3 border border-line-2'];
</script>

{#if h}
  <h2 class={FT}>{h.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">
    {#if h.id === 'srv'}El servidor de la escuela: una sola IP y varios programas escuchando, cada uno en su puerto.{:else if h.os === 'windows'}Un ordenador con Windows. Su cortafuegos (Windows Defender) viene puesto: descarta lo que llega sin pedirlo, incluido el ping.{:else}Un ordenador con Linux. Para él, cada conexión que abre sale de un puerto efímero distinto.{/if}
  </p>
  <dl class={KV}>
    <dt class={DT}>Nombre</dt><dd class="m-0"><code>{h.fqdn}</code></dd>
    <dt class={DT}>IP</dt><dd class="m-0"><code class="font-bold">{h.ip}</code></dd>
    <dt class={DT}>Sistema</dt><dd class="m-0">{h.os === 'windows' ? 'Windows 11' : h.id === 'srv' ? 'Debian 12' : 'Ubuntu 24.04'}</dd>
    <dt class={DT}>Puertos efímeros</dt><dd class="m-0"><code>{h.eph[0]}</code> a <code>{h.eph[1]}</code> <span class="text-[13px] text-mute">({h.os === 'windows' ? 'los de Windows' : 'los de Linux'})</span></dd>
  </dl>
  <button class={SW} role="switch" aria-checked={h.on} onclick={() => toggleOn(h.id)} data-toggle="on">
    <span class={DOT(h.on)}></span><span><b>Equipo</b> {h.on ? 'encendido' : 'apagado'}</span>
  </button>
  {#if h.os === 'windows'}
    <button class="{SW} mt-2" role="switch" aria-checked={h.fw.on} onclick={() => setFw(!h.fw.on, h.id)} data-winfw>
      <span class={DOT(h.fw.on)}></span><span><b>Cortafuegos de Windows</b> {h.fw.on ? 'activo' : 'desactivado'}</span>
    </button>
  {/if}
  {#if h.id === 'srv'}
    <div class="flex flex-wrap gap-2 mt-3">
      <button class="btn sm acc" onclick={() => openSrv('svcs')} data-open-srv>Abrir el panel del servidor</button>
      <button class="btn sm" onclick={() => openSrv('fw')} data-open-fw>Cortafuegos</button>
    </div>
  {/if}

  <h3 class={SH}>Sus sockets <span class="font-normal text-[13.5px] text-mute">como en {h.os === 'windows' ? 'netstat -ano' : 'ss -tuan'}</span></h3>
  {#if socks.length}
    <div class="overflow-x-auto">
      <table class="w-full border-collapse" data-ficha-socks>
        <thead><tr><th class={TH}>Proto</th><th class={TH}>Estado</th><th class={TH}>Local</th><th class={TH}>Otro lado</th></tr></thead>
        <tbody>
          {#each socks as s, k (k)}
            <tr data-fsock={`${s.proto} ${s.st} ${s.lport}`}>
              <td class={TD}>{s.proto}</td>
              <td class="{TD} {stK(s.st)}">{ST[s.st] ?? s.st}</td>
              <td class={TD}>{s.laddr}:<b>{s.lport}</b>{#if (s.st === 'LISTEN' || s.st === 'UNCONN') && s.proc}<span class="block font-body text-[11.5px] text-mute">{s.proc}</span>{/if}</td>
              <td class={TD}>{s.pport === '*' ? '*' : `${s.paddr}:${s.pport}`}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <p class="m-0 text-[14px] text-mute">Ninguno: ni escucha ni tiene conexiones.</p>
  {/if}
  {#if h.id !== 'srv'}
    <p class="text-[13.5px] text-ink-2 mt-2">Los de <code>127.0.0.1</code> son servicios solo para el propio equipo{h.os === 'linux' ? ` (como el resolutor DNS local, en el 53, y la impresión, en el 631)` : ''}: desde la red no se ven.</p>
  {/if}

  {#if c && (c.cli === h.id || c.srv === h.id)}
    <h3 class={SH}>La conexión del dibujo <span class="font-normal text-[13.5px] text-mute">n.º {c.id}</span></h3>
    <dl class={KV} data-ficha-conn>
      <dt class={DT}>Protocolo</dt><dd class="m-0">{c.proto.toUpperCase()}</dd>
      <dt class={DT}>Cliente</dt><dd class="m-0"><code>{c.cip}:{c.cport}</code> <span class="text-[13px] text-mute">{nameOf(c.cli)}, {c.prog}</span></dd>
      <dt class={DT}>Servidor</dt><dd class="m-0"><code>{c.sip}:{c.sport}</code> <span class="text-[13px] text-mute">{nameOf(c.srv)}{svcName(c.sport, c.proto) ? `, ${svcName(c.sport, c.proto)}` : ''}</span></dd>
      {#if c.proto === 'tcp'}
        <dt class={DT}>Estados</dt><dd class="m-0 font-mono text-[13.5px]">{c.cs} / {c.ss}</dd>
        <dt class={DT}>Bytes</dt><dd class="m-0">{c.bytes[0]} de ida, {c.bytes[1]} de vuelta</dd>
        <dt class={DT}>Seq reales</dt><dd class="m-0 text-[13.5px]">empiezan en <code>{c.isn[0]}</code> y <code>{c.isn[1]}</code></dd>
      {/if}
      <dt class={DT}>Resultado</dt><dd class="m-0">{resTxt(c.res) || 'en curso'}{c.segs.length ? `, ${c.segs.length} segmentos en ${ms(c.segs.at(-1)!.t)}` : ''}</dd>
    </dl>
    <p class="text-[13px] text-mute m-0">Estos cuatro datos (IP y puerto de cada lado) más el protocolo identifican la conexión. Dos pestañas al mismo servidor solo se diferencian en el puerto del cliente.</p>
  {/if}
{/if}
