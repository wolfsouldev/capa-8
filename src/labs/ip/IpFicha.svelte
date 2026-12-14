<script lang="ts">
  import { IP, iev, host, sceneOf } from './store.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { info, isIp, kindOf, KIND_NAME, maskIp, problems, hostIpProblem, MASK_OCT, PLACE } from '../../engine/ipv4';

  const h = $derived(IP.sel ? host(IP.sel) : undefined);
  let fIp = $state('');
  let fP = $state(24);
  let fGw = $state('');
  // al elegir otro equipo, o si cambia desde el terminal, el formulario se rellena con lo que tiene
  $effect(() => {
    if (!h) return;
    fIp = h.ip;
    fP = h.prefix;
    fGw = h.gw;
  });
  const can = $derived(IP.S.edit !== 'none');
  function save() {
    if (!h) return;
    const ip = fIp.trim();
    const gw = fGw.trim();
    if (ip && !isIp(ip)) return toast('Esa IP no vale: son cuatro números de 0 a 255 separados por puntos.', 'e');
    if (gw && !isIp(gw)) return toast('El gateway tiene que ser una IP, por ejemplo 192.168.10.1.', 'e');
    h.ip = ip;
    h.prefix = +fP;
    if (IP.S.edit === 'all') h.gw = gw;
    iev.add('save');
    iev.add('save-' + h.id);
    toast(`Configuración de ${h.name} guardada.`, 'g');
  }
  const I = $derived(h && isIp(h.ip) ? info(h.ip, h.prefix) : null);
  const warn = $derived(h ? problems(sceneOf(), h) : []);
  const PFX = Array.from({ length: 23 }, (_, k) => k + 8);
  const FT = 'text-[22px] m-0 mb-2';
  const SH = 'text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const MUT = 'mut text-[14.5px]';
  const TBL = 'w-full border-collapse text-[14px] mb-2';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const C = 'text-[13px]';
  const FLD = 'grid gap-1 text-[14px] text-mute mb-2';
  // font: inherit + fuente propia: queda el interlineado heredado
  const INP = 'leading-[inherit] font-mono text-[15px] p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink';
  const KV = 'grid grid-cols-[90px_1fr] gap-2 m-0 mb-3 text-[15px]';
  const ROWS: [number, string][] = [[8, '16.777.214'], [16, '65.534'], [24, '254'], [25, '126'], [26, '62'], [27, '30'], [28, '14'], [29, '6'], [30, '2']];
</script>

{#if UI.view === 'bits'}
  <h2 class={FT}>Chuleta</h2>
  <h3 class={SH}>Valor de cada bit</h3>
  <div class="grid grid-cols-8 gap-0.5">{#each PLACE as v}<span class="grid text-center bg-sheet-2 rounded-md py-1 px-0"><b class="font-mono text-[14px]">{v}</b><small class="text-[12px] text-mute">2<sup>{Math.log2(v)}</sup></small></span>{/each}</div>
  <p class={MUT}>Con los 8 encendidos: 128 + 64 + 32 + 16 + 8 + 4 + 2 + 1 = <b>255</b>. Por eso un octeto va de 0 a 255.</p>
  <h3 class={SH}>Máscaras que más vas a ver</h3>
  <table class={TBL}>
    <thead><tr><th class={TH}>Prefijo</th><th class={TH}>Máscara</th><th class={TH}>Equipos</th></tr></thead>
    <tbody>{#each ROWS as [p, n]}<tr><td class={TD}><code class={C}>/{p}</code></td><td class={TD}><code class={C}>{maskIp(p)}</code></td><td class={TD}>{n}</td></tr>{/each}</tbody>
  </table>
  <p class={MUT}>Un octeto de máscara solo puede valer {MASK_OCT.join(', ')}.</p>
  <h3 class={SH}>Rangos privados</h3>
  <ul class="m-0 pl-5 text-[14.5px] grid gap-1">
    <li><code>10.0.0.0/8</code> de 10.0.0.0 a 10.255.255.255</li>
    <li><code>172.16.0.0/12</code> de 172.16.0.0 a 172.31.255.255</li>
    <li><code>192.168.0.0/16</code> de 192.168.0.0 a 192.168.255.255</li>
  </ul>
{:else if UI.view === 'term'}
  <h2 class={FT}>Órdenes de este módulo</h2>
  <table class={TBL}>
    <tbody>
      {#each [['ip a', 'tus IP y su prefijo'], ['ip route', 'tu red y tu gateway'], ['ipcalc 192.168.10.23/24', 'red, broadcast y rango en decimal y en bits'], ['sudo ip addr add IP/P dev eth0', 'pone una IP'], ['sudo ip addr del IP/P dev eth0', 'la quita'], ['sudo ip route add default via IP', 'pone el gateway'], ['ping -c 2 IP', '¿contesta?']] as [c, t]}
        <tr><td class={TD}><code class={C}>{c}</code></td><td class={TD}>{t}</td></tr>
      {/each}
    </tbody>
  </table>
  <p class="text-[14.5px] text-ink-2 bg-sheet-2 border-l-[3px] border-l-l3 py-2 px-3 rounded-r-lg">Estos cambios duran hasta que reinicias. Para que se queden, se guardan en la configuración de red del sistema (NetworkManager o netplan).</p>
  <p class={MUT}>En Windows: <code>ipconfig</code> para verla y el panel de adaptadores de red para cambiarla.</p>
{:else if h}
  <h2 class="text-[24px] my-1 mx-0">{h.name}</h2>
  <p class="text-[13.5px] text-mute m-0 mb-3">{h.kind === 'router' ? 'Router: el gateway del aula' : h.kind === 'server' ? 'Servidor' : h.kind === 'printer' ? 'Impresora' : 'PC'}, MAC <code class="text-[12.5px]">{h.mac}</code></p>
  {#if can}
    <form class="grid gap-1" onsubmit={(e) => { e.preventDefault(); save(); }}>
      <label class={FLD}>Dirección IP<input class={INP} bind:value={fIp} inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="192.168.10.23" data-f="ip" /></label>
      <label class={FLD}>Prefijo (máscara)
        <select class={INP} bind:value={fP} data-f="prefix">
          {#if !PFX.includes(fP)}<option value={fP}>/{fP} ({maskIp(fP)})</option>{/if}
          {#each PFX as p}<option value={p}>/{p} ({maskIp(p)})</option>{/each}
        </select>
      </label>
      {#if h.kind !== 'router'}
        <label class={FLD}>Gateway<input class="{INP} disabled:bg-paper-2 disabled:text-mute" bind:value={fGw} inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="192.168.10.1" disabled={IP.S.edit !== 'all'} data-f="gw" /></label>
      {/if}
      <button class="btn pri sm justify-self-start mt-1" type="submit" data-save={h.id}>Guardar</button>
    </form>
  {:else}
    <dl class={KV}>
      <dt class="text-mute">IP</dt><dd class="m-0"><code>{h.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</code></dd>
      <dt class="text-mute">Máscara</dt><dd class="m-0"><code>{maskIp(h.prefix)}</code></dd>
      {#if h.kind !== 'router'}<dt class="text-mute">Gateway</dt><dd class="m-0"><code>{h.gw || 'ninguno'}</code></dd>{/if}
    </dl>
    <p class={MUT}>En este escenario la configuración no se puede cambiar.</p>
  {/if}
  {#if warn.length}
    <ul class="list-none my-3 mx-0 p-0 grid gap-1" data-warn>{#each warn as w}<li class="bg-bad-t text-bad-ink border-l-[3px] border-l-bad rounded-r-lg py-2 px-3 text-[14.5px]">{@html w}</li>{/each}</ul>
  {/if}
  {#if I && !hostIpProblem(h.ip, h.prefix)}
    <h3 class={SH}>Su red</h3>
    <dl class={KV}>
      <dt class="text-mute">Red</dt><dd class="m-0"><code>{I.net}/{h.prefix}</code></dd>
      <dt class="text-mute">Broadcast</dt><dd class="m-0"><code>{I.bcast}</code></dd>
      <dt class="text-mute">Equipos</dt><dd class="m-0"><code>{I.first}</code> a <code>{I.last}</code> ({I.usable.toLocaleString('es')})</dd>
      <dt class="text-mute">Tipo</dt><dd class="m-0">{KIND_NAME[kindOf(h.ip)]}</dd>
    </dl>
  {/if}
{:else}
  <h2 class={FT}>Equipos del aula</h2>
  <table class={TBL}>
    <thead><tr><th class={TH}>Equipo</th><th class={TH}>IP</th><th class={TH}>Gateway</th></tr></thead>
    <tbody>
      {#each IP.S.hosts as x (x.id)}
        {@const td = [TD, problems(sceneOf(), x).length > 0 && 'bg-bad-t']}
        <tr>
          <td class={td}><button class="border-none bg-transparent text-acc cursor-pointer underline p-0" onclick={() => (IP.sel = x.id)}>{x.name}</button></td>
          <td class={td}><code class={C}>{x.ip ? `${x.ip}/${x.prefix}` : 'sin IP'}</code></td>
          <td class={td}><code class={C}>{x.kind === 'router' ? '' : x.gw || 'ninguno'}</code></td>
        </tr>
      {/each}
    </tbody>
  </table>
  <p class={MUT}>Pulsa un equipo del mapa o de la tabla para ver su configuración{IP.S.edit !== 'none' ? ' y cambiarla' : ''}.</p>
{/if}
