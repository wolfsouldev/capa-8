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
  const nm = (id?: string) => (id === 'inet' ? WAN[0].name : (host(id ?? '')?.name ?? '?'));
</script>

<div class="con-body">
  {#if UI.view === 'bits'}
    {#if IP.S.drill?.k !== 'bin'}
      <div class="ctl">
        <label>IP y prefijo
          <input id="bcidr" bind:value={cidr} placeholder="10.0.5.77/12" autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && load()} />
        </label>
        <button class="btn sm" onclick={load} disabled={IP.busy || !cidr.trim()} data-load-cidr>Cargar</button>
        <button class="send" id="bcalc" onclick={() => calc()} disabled={IP.busy}>Calcular la red</button>
        <label>Velocidad
          <select bind:value={UI.speed}>
            <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
          </select>
        </label>
      </div>
    {/if}
    <div class="log" aria-live="polite">
      {#if IP.cap && IP.andAt >= 0}<p class="now">{@html IP.cap}</p>{/if}
      {#if IP.calcs.length}
        <ul class="outs">
          {#each [...IP.calcs].reverse() as k (k.id)}
            {@const I = info(k.ip, k.prefix)}
            <li><code>{k.ip}/{k.prefix}</code><span>red <code>{I.net}</code>, broadcast <code>{I.bcast}</code>, {I.usable.toLocaleString('es')} equipos</span></li>
          {/each}
        </ul>
      {:else if IP.S.drill?.k === 'bin'}
        <p>Pulsa los bits para encenderlos. Cada uno vale lo que pone encima: el número es la suma de los encendidos.</p>
      {:else}
        <div class="empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h4M4 12h16M4 18h10" /></svg><p>Cambia bits, octetos o el prefijo y pulsa <b>Calcular la red</b> para ver la operación AND columna a columna. También puedes escribir una dirección como <code>172.16.40.9/20</code>.</p></div>
      {/if}
    </div>
  {:else if UI.view === 'lab'}
    <div class="ctl">
      <label>Desde
        <select id="ipsrc" bind:value={src} disabled={IP.busy}>
          {#each endHosts() as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
        </select>
      </label>
      <label>Ping a
        <select id="ipdst" bind:value={dst} disabled={IP.busy}>
          {#each targets as t (t.id)}<option value={t.ip}>{t.name} ({t.ip})</option>{/each}
          {#if IP.S.internet}<option value={WAN[0].ip}>Internet ({WAN[0].ip})</option>{/if}
          <option value="otra">Otra IP…</option>
        </select>
      </label>
      {#if dst === 'otra'}
        <label>IP<input id="ipother" bind:value={other} placeholder="192.168.10.99" autocomplete="off" onkeydown={(e) => e.key === 'Enter' && go()} /></label>
      {/if}
      <button class="send" id="ipsend" onclick={go} disabled={IP.busy || !src}>Hacer ping</button>
      <label>Velocidad
        <select bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class="log" aria-live="polite">
      {#if !IP.hist.length}
        <div class="empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4" /></svg><p>Elige quién hace el ping y a quién, y pulsa <b>Hacer ping</b>. Antes de enviar, cada equipo mira si el destino está <b>en su misma red</b>.</p></div>
      {:else}
        <ul class="outs">
          {#each [...IP.hist].reverse() as p (p.id)}
            <li class={p.res === 'ok' || p.res === 'self' ? 'ok' : 'bad'}>
              <b>{nm(p.src)} → {p.dst}</b>
              <span>{RES_TXT[p.res]}{p.to && p.to !== p.src && (p.res === 'ok') ? `, contesta ${nm(p.to)}` : ''}{p.via ? ', pasando por el router' : ''}{p.dup ? '. ¡IP duplicada!' : ''}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {:else}
    <div class="log">
      <p>Para ver tu IP: <code>ip a</code>. Para calcular la red: <code>ipcalc</code>. Para cambiarla hace falta <code>sudo</code>:</p>
      <p><code>sudo ip addr del 169.254.37.12/16 dev eth0</code><br /><code>sudo ip addr add 192.168.10.40/24 dev eth0</code><br /><code>sudo ip route add default via 192.168.10.1</code></p>
      <p class="mut">Si olvidas el prefijo, Linux pone /32: una red de un solo equipo, sin vecinos.</p>
    </div>
  {/if}
</div>

<style>
  .ctl { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; padding: 8px 12px; border-bottom: 1px solid var(--line); }
  .ctl label { display: grid; gap: 2px; font-size: 13px; color: var(--mute); }
  .ctl input { font: inherit; font-family: var(--fm); font-size: 15px; padding: 4px 8px; border-radius: 8px; border: 1.5px solid var(--field); background: var(--sheet); color: var(--ink); width: 12.5em; }
  .send { border: none; background: var(--acc); color: var(--on-color); font-family: var(--fd); font-weight: 800; font-size: 16px; padding: 8px 16px; border-radius: 999px; cursor: pointer; box-shadow: 0 2px 0 var(--acc-d); white-space: nowrap; }
  .send:disabled { opacity: 0.55; cursor: not-allowed; background: var(--mute); box-shadow: none; }
  .log { flex: 1; overflow: auto; padding: 12px 16px 16px; font-size: 15px; }
  .log p { margin: 0 0 8px; }
  .now { color: var(--ink); }
  .mut { color: var(--mute); font-size: 14px; }
  .empty { display: flex; gap: 12px; align-items: center; color: var(--mute); }
  .empty svg { width: 40px; flex: none; fill: none; stroke: var(--line-2); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .outs { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .outs li { display: grid; gap: 2px; padding: 8px 12px; border-radius: 8px; background: var(--sheet-2); border-left: 4px solid var(--line-2); font-size: 14.5px; }
  .outs li.ok { border-color: var(--ok); }
  .outs li.bad { border-color: var(--bad); }
  .outs li span { color: var(--ink-2); }
</style>
