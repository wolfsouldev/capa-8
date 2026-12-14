<script lang="ts">
  import { IP, iev, host, endHosts, WAN, setCalc } from './store.svelte';
  import { calc, ping } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { parseCidr, isIp, info, RES_TXT } from '../../engine/ipv4';

  let src = $state('');
  let dst = $state('');
  let other = $state('');
  let cidr = $state('');
  $effect(() => {
    const hs = endHosts();
    if (!hs.some((h) => h.id === src)) src = hs[0]?.id ?? '';
  });
  const targets = $derived(IP.S.hosts.filter((h) => h.id !== src && h.ip));
  $effect(() => {
    if (dst !== 'otra' && dst !== WAN[0].ip && !targets.some((t) => t.ip === dst)) dst = targets[0]?.ip ?? (IP.S.internet ? WAN[0].ip : 'otra');
  });
  function go() {
    const to = dst === 'otra' ? other.trim() : dst;
    if (!isIp(to)) return toast('Escribe una IPv4 válida, por ejemplo 192.168.10.50.', 'e');
    ping(src, to);
  }
  function load() {
    const c = parseCidr(cidr);
    if (!c) return toast('Escríbela así: 192.168.10.23/24 o 192.168.10.23 255.255.255.0', 'e');
    setCalc(c.ip, c.prefix);
    iev.add('typed');
    iev.add('pfx-' + c.prefix);
    calc();
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const INP = 'leading-[inherit] font-mono text-[15px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-[12.5em]';
  // .send: LabShell la busca para enseñar la animación al enviar en el teléfono
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[16px] py-2 px-4 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const P = 'm-0 mb-2';
  const EMPTY = 'flex gap-3 items-center text-mute';
  const ICON = 'w-10 flex-none fill-none stroke-line-2 stroke-[1.8]';
  const OUTS = 'list-none m-0 p-0 grid gap-1';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
  const nm = (id?: string) => (id === 'inet' ? WAN[0].name : (host(id ?? '')?.name ?? '?'));
</script>

<!-- los select llevan una clase (inocua) para no recibir el estilo global de select:not([class]), como antes -->
<div class="con-body">
  {#if UI.view === 'bits'}
    {#if IP.S.drill?.k !== 'bin'}
      <div class={CTL}>
        <label class={LBL}>IP y prefijo
          <input class={INP} id="bcidr" bind:value={cidr} placeholder="10.0.5.77/12" autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && load()} />
        </label>
        <button class="btn sm" onclick={load} disabled={IP.busy || !cidr.trim()} data-load-cidr>Cargar</button>
        <button class={SEND} id="bcalc" onclick={() => calc()} disabled={IP.busy}>Calcular la red</button>
        <label class={LBL}>Velocidad
          <select class="appearance-auto" bind:value={UI.speed}>
            <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
          </select>
        </label>
      </div>
    {/if}
    <div class={LOG} aria-live="polite">
      {#if IP.cap && IP.andAt >= 0}<p class="{P} text-ink">{@html IP.cap}</p>{/if}
      {#if IP.calcs.length}
        <ul class={OUTS}>
          {#each [...IP.calcs].reverse() as k (k.id)}
            {@const I = info(k.ip, k.prefix)}
            <li class="{LI} border-l-line-2"><code>{k.ip}/{k.prefix}</code><span class="text-ink-2">red <code>{I.net}</code>, broadcast <code>{I.bcast}</code>, {I.usable.toLocaleString('es')} equipos</span></li>
          {/each}
        </ul>
      {:else if IP.S.drill?.k === 'bin'}
        <p class={P}>Pulsa los bits para encenderlos. Cada uno vale lo que pone encima: el número es la suma de los encendidos.</p>
      {:else}
        <div class={EMPTY}><svg class={ICON} stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h4M4 12h16M4 18h10" /></svg><p class={P}>Cambia bits, octetos o el prefijo y pulsa <b>Calcular la red</b> para ver la operación AND columna a columna. También puedes escribir una dirección como <code>172.16.40.9/20</code>.</p></div>
      {/if}
    </div>
  {:else if UI.view === 'lab'}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="ipsrc" bind:value={src} disabled={IP.busy}>
          {#each endHosts() as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
        </select>
      </label>
      <label class={LBL}>Ping a
        <select class="appearance-auto" id="ipdst" bind:value={dst} disabled={IP.busy}>
          {#each targets as t (t.id)}<option value={t.ip}>{t.name} ({t.ip})</option>{/each}
          {#if IP.S.internet}<option value={WAN[0].ip}>Internet ({WAN[0].ip})</option>{/if}
          <option value="otra">Otra IP…</option>
        </select>
      </label>
      {#if dst === 'otra'}
        <label class={LBL}>IP<input class={INP} id="ipother" bind:value={other} placeholder="192.168.10.99" autocomplete="off" onkeydown={(e) => e.key === 'Enter' && go()} /></label>
      {/if}
      <button class={SEND} id="ipsend" onclick={go} disabled={IP.busy || !src}>Hacer ping</button>
      <label class={LBL}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class={LOG} aria-live="polite">
      {#if !IP.hist.length}
        <div class={EMPTY}><svg class={ICON} stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4" /></svg><p class={P}>Elige quién hace el ping y a quién, y pulsa <b>Hacer ping</b>. Antes de enviar, cada equipo mira si el destino está <b>en su misma red</b>.</p></div>
      {:else}
        <ul class={OUTS}>
          {#each [...IP.hist].reverse() as p (p.id)}
            <li class={[LI, p.res === 'ok' || p.res === 'self' ? 'border-l-ok' : 'border-l-bad']}>
              <b>{nm(p.src)} → {p.dst}</b>
              <span class="text-ink-2">{RES_TXT[p.res]}{p.to && p.to !== p.src && (p.res === 'ok') ? `, contesta ${nm(p.to)}` : ''}{p.via ? ', pasando por el router' : ''}{p.dup ? '. ¡IP duplicada!' : ''}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {:else}
    <div class={LOG}>
      <p class={P}>Para ver tu IP: <code>ip a</code>. Para calcular la red: <code>ipcalc</code>. Para cambiarla hace falta <code>sudo</code>:</p>
      <p class={P}><code>sudo ip addr del 169.254.37.12/16 dev eth0</code><br /><code>sudo ip addr add 192.168.10.40/24 dev eth0</code><br /><code>sudo ip route add default via 192.168.10.1</code></p>
      <p class="{P} text-mute text-[14px]">Si olvidas el prefijo, Linux pone /32: una red de un solo equipo, sin vecinos.</p>
    </div>
  {/if}
</div>
