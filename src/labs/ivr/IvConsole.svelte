<script lang="ts">
  import { G, gev, host, nameOf, nameOfIp, whoMac, WAN, FW } from './store.svelte';
  import { send } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { isIp } from '../../engine/term/net';
  import type { IvLeg } from '../../engine/ivr';

  let src = $state('');
  let dst = $state('');
  let other = $state('');
  let proto = $state<'icmp' | 'tcp'>('icmp');
  let port = $state('8006');
  const srcs = $derived(G.S.hosts.filter((h) => h.on && h.ip));
  $effect(() => {
    if (!srcs.some((h) => h.id === src)) src = srcs[0]?.id ?? '';
  });
  $effect(() => {
    if (src && G.src !== src && !G.busy) G.src = src;
  });
  const me = $derived(host(src));
  const targets = $derived(G.S.hosts.filter((h) => h.id !== src && h.ip));
  $effect(() => {
    if (dst !== 'otra' && dst !== 'gw' && dst !== WAN[0].ip && !targets.some((t) => t.ip === dst)) {
      const far = targets.find((t) => me && t.ip.split('.')[2] !== me.ip.split('.')[2]);
      dst = far?.ip ?? targets[0]?.ip ?? 'gw';
    }
  });
  function go() {
    const to = dst === 'otra' ? other.trim() : dst === 'gw' ? (me?.gw ?? '') : dst;
    if (!isIp(to)) return toast(dst === 'gw' ? 'Este equipo no tiene gateway.' : 'Escribe una IPv4 válida, por ejemplo 10.34.16.30.', 'e');
    const pt = parseInt(port, 10);
    if (proto === 'tcp' && !(pt >= 1 && pt <= 65535)) return toast('El puerto va de 1 a 65535.', 'e');
    send(src, to, proto, proto === 'tcp' ? pt : undefined);
  }
  function showLeg(l: IvLeg) {
    const k = G.legs.indexOf(l);
    G.phdr = k > 0 ? G.legs[k - 1].hdr : null;
    G.hdr = l.hdr;
    G.lsel = l.n;
    gev.add('leg-' + l.n);
    if (l.dir === 'vuelta') gev.add('leg-back');
    if (l.hdr.trunk && l.hdr.tag != null) gev.add('leg-tag-' + l.hdr.tag);
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const INP = 'leading-[inherit] font-mono text-[15px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[16px] py-2 px-4 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
  const RES: Record<string, string> = {
    ok: 'Contesta',
    self: 'Es él mismo',
    'no-route': 'Network is unreachable: no tiene gateway en su red',
    unreach: 'Destination Host Unreachable: nadie contestó al ARP',
    'net-unreach': 'Destination Net Unreachable: el router no tiene ruta',
    'host-unreach': 'Destination Host Unreachable: lo dice el router',
    timeout: 'Sin respuesta (timeout)',
    ttl: 'Time to live exceeded',
    down: 'El equipo no tiene red',
  };
  const TCP: Record<string, string> = { open: 'Puerto abierto: conectado', refused: 'Connection refused: llega, pero nadie escucha en ese puerto', timeout: 'Timed out: nadie contesta', 'no-route': 'Network is unreachable', 'host-unreach': 'No route to host', down: 'El equipo no tiene red' };
  const WHY: Record<string, string> = { rule: 'Lo bloqueó una regla del firewall.', 'not-router': 'El router no reenvía.', 'no-return': 'La respuesta no sabe volver.', 'back-lost': 'La respuesta se perdió.', 'no-inet': 'Sin salida a Internet.' };
  const nm = (ip: string) => nameOfIp(ip) || ip;
  const DIR: Record<string, string> = { ida: 'ida', vuelta: 'vuelta', wan: 'a Internet' };
  const good = (p: (typeof G.hist)[number]) => (p.proto === 'tcp' ? p.tcp === 'open' : p.res === 'ok' || p.res === 'self');
</script>

<!-- los select llevan una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      {#if G.S.term === 'sw'}
        <p class="m-0 mb-2">La CLI del switch funciona por <b>modos</b>: <code>&gt;</code> mirar, <code>#</code> privilegiado, <code>(config)#</code> configurar, <code>(config-if)#</code> dentro de una interfaz.</p>
        <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
          <li><code>enable</code> y <code>configure terminal</code></li>
          <li><code>interface vlan 10</code>, <code>ip address 10.34.10.1 255.255.255.0</code>, <code>no shutdown</code>, <code>exit</code></li>
          <li>Lo mismo para cada VLAN, y al final <code>ip routing</code></li>
          <li><code>end</code> y <code>show ip interface brief</code></li>
        </ol>
      {:else if G.S.term === FW}
        <p class="m-0 mb-2">Así se monta el router en un palo en Linux, para la VLAN 16:</p>
        <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
          <li><code>ip link add link eth0 name eth0.16 type vlan id 16</code></li>
          <li><code>ip addr add 10.34.16.1/24 dev eth0.16</code></li>
          <li><code>ip link set eth0.16 up</code></li>
          <li><code>sysctl -w net.ipv4.ip_forward=1</code> (una vez)</li>
        </ol>
        <p class="m-0 text-mute text-[14px]">Para que dure tras reiniciar, va en <code>/etc/network/interfaces</code> o en netplan. OPNsense y Proxmox lo hacen desde su web.</p>
      {:else}
        <ul class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
          <li><code>ping</code>: ¿contesta? El <code>ttl=63</code> delata que pasó por un router.</li>
          <li><code>traceroute</code>: el primer salto es el gateway de tu VLAN.</li>
          <li><code>nc -zv &lt;ip&gt; &lt;puerto&gt;</code>: ¿llego a ese servicio? Las reglas del firewall se notan aquí.</li>
        </ul>
      {/if}
    </div>
  {:else if UI.view === 'switch' || UI.view === 'router'}
    <div class={LOG}>
      {#if UI.view === 'switch'}
        <p class="m-0 mb-2">El switch separa las VLAN; no las une. Para el router en un palo, el puerto del router es <b>troncal</b> y lleva <b>con etiqueta</b> cada VLAN que debe enrutar.</p>
        <p class="m-0 text-mute text-[14px]">Cuidado con la <b>nativa</b>: viaja sin etiqueta, así que no llega a ninguna subinterfaz. Déjala en una VLAN que no uses (la 1).</p>
      {:else}
        <p class="m-0 mb-2">Una <b>subinterfaz</b> por VLAN: etiqueta = número de VLAN, IP = gateway de esa VLAN. Todas cuelgan de la misma tarjeta (eth0) y comparten su MAC.</p>
        <p class="m-0 text-mute text-[14px]">En <b>Reglas</b> decides quién pasa de una VLAN a otra. Cuando acabes, pruébalo desde el Mapa.</p>
      {/if}
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="ivsrc" bind:value={src} disabled={G.busy}>
          {#each srcs as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
        </select>
      </label>
      <label class={LBL}>A
        <select class="appearance-auto" id="ivdst" bind:value={dst} disabled={G.busy}>
          {#each targets as t (t.id)}<option value={t.ip}>{t.name} ({t.ip})</option>{/each}
          {#if me?.gw}<option value="gw">Su gateway ({me.gw})</option>{/if}
          {#if G.S.r && G.S.internet}<option value={WAN[0].ip}>Internet ({WAN[0].ip})</option>{/if}
          <option value="otra">Otra IP…</option>
        </select>
      </label>
      {#if dst === 'otra'}
        <label class={LBL}>IP<input class={[INP, 'w-[9em]']} id="ivother" bind:value={other} placeholder="10.34.16.1" autocomplete="off" onkeydown={(e) => e.key === 'Enter' && go()} /></label>
      {/if}
      <label class={LBL}>Qué
        <select class="appearance-auto" id="ivproto" bind:value={proto} disabled={G.busy}>
          <option value="icmp">Ping</option><option value="tcp">Conexión TCP</option>
        </select>
      </label>
      {#if proto === 'tcp'}<label class={LBL}>Puerto<input class={[INP, 'w-[5em]']} id="ivport" bind:value={port} inputmode="numeric" /></label>{/if}
      <button class={SEND} id="ivsend" onclick={go} disabled={G.busy || !src}>{proto === 'tcp' ? 'Conectar' : 'Hacer ping'}</button>
      <label class={LBL}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>

    <div class={LOG} aria-live="polite">
      {#if G.legs.length && !G.busy}
        <p class="m-0 mb-1.5 text-[14px] font-bold">Tramos del último envío <span class="font-normal text-mute">(pulsa uno para ver su trama)</span></p>
        <ol class="list-none m-0 mb-3 p-0 grid gap-1" data-legs>
          {#each G.legs as l (l.n)}
            <li>
              <button class={['w-full text-left grid gap-0.5 py-1.5 px-2.5 rounded-lg border-[1.5px] cursor-pointer text-[13.5px]', G.lsel === l.n ? 'border-acc bg-acc-t' : 'border-line bg-sheet']} onclick={() => showLeg(l)} data-leg={l.n}>
                <span><b>Tramo {l.n}:</b> {nameOf(l.from)} → {nameOf(l.to)} <span class="text-mute">({DIR[l.dir]})</span></span>
                <span class="text-[12.5px] text-ink-2">{l.hdr.vlan != null ? `VLAN ${l.hdr.vlan}; ` : ''}{l.hdr.trunk ? (l.hdr.tag != null ? `por el troncal con etiqueta ${l.hdr.tag}; ` : 'por el troncal sin etiqueta; ') : ''}MAC de {whoMac(l.hdr.smac, l.hdr.rif) || l.hdr.smac} a {whoMac(l.hdr.dmac, l.hdr.rif) || l.hdr.dmac}; TTL {l.hdr.ttl}</span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}
      {#if !G.hist.length}
        <p class="m-0 mb-2">Elige quién manda y a quién, y pulsa <b>Hacer ping</b>. Prueba primero con alguien de su misma VLAN y luego con alguien de otra.</p>
      {:else}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, good(p) ? 'border-l-ok' : p.res === 'ttl' ? 'border-l-warn' : 'border-l-bad']}>
              <b>{nameOf(p.src)} → {nm(p.dst)}{p.proto === 'tcp' ? `, TCP ${p.port}` : ''}</b>
              <span class="text-ink-2">{p.proto === 'tcp' ? TCP[p.tcp ?? 'timeout'] : RES[p.res]}{p.ttl != null ? `, ttl=${p.ttl}` : ''}. {p.via.length ? `Pasó por ${p.via.map(nameOf).join(' y ')}.` : 'Sin router: en su VLAN.'} {p.tags.length ? `Etiquetas en el troncal: ${p.tags.join(' y ')}.` : ''} {p.why ? WHY[p.why] ?? '' : ''}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
