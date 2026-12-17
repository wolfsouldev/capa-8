<script lang="ts">
  import { G, gev, node, endNodes, setCfg, mainIf, gwOf, table, usable, routeLine, rkey, maskStr, TTL0 } from './store.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { OS_NAME } from '../../engine/arp';
  import { netOf, sameNet } from '../../engine/term/net';
  import { WAN_SEG } from '../../engine/gw';

  const id = $derived(G.sel ?? (UI.view === 'term' ? G.S.term : G.src || endNodes()[0]?.id));
  const n = $derived(id ? node(id) : undefined);
  const i = $derived(n ? mainIf(n) : undefined);
  const rt = $derived(n?.kind === 'router');
  let fIp = $state('');
  let fP = $state('24');
  let fGw = $state('');
  $effect(() => {
    if (n && i) {
      fIp = i.ip;
      fP = String(i.prefix);
      fGw = gwOf(n);
    }
  });
  const KIND: Record<string, string> = { pc: 'Ordenador', server: 'Servidor', printer: 'Impresora', router: 'Router' };
  function save() {
    if (!n) return;
    const e = setCfg(n.id, fIp.trim(), parseInt(fP, 10), fGw.trim());
    if (e) return toast(e, 'e');
    toast(`${n.name}: ${fIp.trim()}/${fP}${fGw.trim() ? `, gateway ${fGw.trim()}` : ', sin gateway'}.`, 'g');
  }
  function toggle(k: 'on' | 'fwd') {
    if (!n) return;
    n[k] = !n[k];
    gev.add(`${k}-${n.id}-${n[k] ? 'si' : 'no'}`);
  }
  const gwBad = $derived(!!n && !!i && !!gwOf(n) && !sameNet(gwOf(n), i.ip, i.prefix));
  const FT = 'text-[22px] m-0 mb-1';
  const SH = 'text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const KV = 'grid grid-cols-[96px_1fr] gap-x-2 gap-y-1 m-0 mb-2 text-[15px]';
  const DT = 'text-mute text-[14px]';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const INP = 'leading-[inherit] font-mono text-[15px] p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const SW = 'flex gap-3 items-center py-2 px-3 rounded-lg border-[1.5px] border-line bg-sheet cursor-pointer text-[14.5px] text-left w-full aria-checked:border-ok';
</script>

{#if !n}
  <p class="mut">Pulsa un equipo en el mapa para ver su ficha.</p>
{:else}
  <h2 class={FT}>{n.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">{KIND[n.kind]}{n.os === 'net' ? '' : ` con ${OS_NAME[n.os]}`}.{rt ? '' : ` TTL inicial: ${TTL0[n.os]}.`}</p>

  {#if rt}
    <p class="text-[14.5px] m-0 mb-2">Un router tiene <b>una IP en cada red</b> a la que está conectado. Para los equipos de cada red, su gateway es la IP del router <b>en esa red</b>.</p>
    <table class="w-full border-collapse text-[13.5px] mb-2" data-ficha-ifs>
      <thead><tr><th class={TH}>Interfaz</th><th class={TH}>IP</th><th class={TH}>Red</th></tr></thead>
      <tbody>
        {#each n.ifs as f (f.name)}
          <tr><td class={TD}><code>{f.name}</code></td><td class={TD}><code class="text-[12.5px]">{f.ip}/{f.prefix}</code></td><td class="{TD} text-[13px]">{f.seg === WAN_SEG ? 'Internet (proveedor)' : `${netOf(f.ip, f.prefix)}/${f.prefix}`}</td></tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <dl class={KV}>
      <dt class={DT}>IP</dt><dd class="m-0"><code>{i ? `${i.ip}/${i.prefix}` : 'sin IP'}</code></dd>
      {#if i}<dt class={DT}>Máscara</dt><dd class="m-0"><code>{maskStr(i.prefix)}</code></dd>
      <dt class={DT}>Su red</dt><dd class="m-0"><code>{netOf(i.ip, i.prefix)}/{i.prefix}</code></dd>{/if}
      <dt class={DT}>Gateway</dt><dd class="m-0">{#if gwOf(n)}<code>{gwOf(n)}</code>{#if gwBad}<span class="block text-[13px] text-bad-ink font-bold">¡No está en su red! Es como no tener gateway.</span>{/if}{:else}<span class="text-bad-ink">ninguno: solo llega a su red</span>{/if}</dd>
      <dt class={DT}>MAC</dt><dd class="m-0"><code class="text-[13px]">{i?.mac}</code></dd>
      <dt class={DT}>Estado</dt><dd class="m-0">{n.on ? 'encendido' : 'apagado o sin cable'}{n.icmp ? '' : ', firewall sin ping'}</dd>
    </dl>
  {/if}

  <h3 class={SH}>Su tabla de rutas</h3>
  <table class="w-full border-collapse text-[13px] mb-1" data-ficha-routes>
    <thead><tr><th class={TH}>Destino</th><th class={TH}>Por dónde</th></tr></thead>
    <tbody>
      {#each table(n) as r (rkey(r) + (r.via ?? '') + r.dev)}
        <tr class={usable(n, r) ? '' : 'bg-bad-t'}>
          <td class={TD}><code class="text-[12.5px]">{r.prefix === 0 ? 'default' : `${r.dst}/${r.prefix}`}</code></td>
          <td class="{TD} text-[13px]">{#if r.via}via <code class="text-[12.5px]">{r.via}</code>{rt ? ` (${r.dev})` : ''}{:else}directa{rt ? ` por ${r.dev}` : ''}{/if}{#if !usable(n, r)}<span class="block text-bad-ink text-[12px]">no sirve: el gateway no es de su red</span>{/if}</td>
        </tr>
      {/each}
    </tbody>
  </table>
  <p class="text-[12.5px] text-mute m-0 mb-2 font-mono break-all">{table(n).map(routeLine).join(' · ')}</p>

  {#if !rt && G.S.edit !== 'none' && i}
    <h3 class={SH}>Cambiar la configuración</h3>
    <div class="grid gap-2">
      <label class="grid gap-1 text-[14px] text-mute">IP y prefijo
        <span class="flex gap-2 items-center"><input class="{INP} flex-1" bind:value={fIp} data-f="ip" autocomplete="off" spellcheck="false" disabled={G.S.edit === 'gw'} onkeydown={(e) => e.key === 'Enter' && save()} /><span class="text-ink font-mono">/</span><input class="{INP} w-[3.6em]" bind:value={fP} data-f="prefix" inputmode="numeric" autocomplete="off" disabled={G.S.edit === 'gw'} onkeydown={(e) => e.key === 'Enter' && save()} /></span>
      </label>
      <label class="grid gap-1 text-[14px] text-mute">Gateway (puerta de enlace)
        <input class={INP} bind:value={fGw} data-f="gw" placeholder="vacío = sin gateway" autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && save()} />
      </label>
      <div><button class="btn sm" onclick={save} data-save>Guardar</button></div>
    </div>
  {/if}
  {#if G.S.edit === 'all'}
    <h3 class={SH}>Cable{rt ? ' y reenvío' : ''}</h3>
    <div class="grid gap-2">
      <button class={SW} role="switch" aria-checked={n.on} onclick={() => toggle('on')} data-toggle="on"><span class={['w-9 h-5 rounded-full relative flex-none', n.on ? 'bg-ok' : 'bg-line-2']}><i class={['absolute top-0.5 w-4 h-4 rounded-full bg-sheet [transition:left_0.15s]', n.on ? 'left-[18px]' : 'left-0.5']}></i></span>{rt ? 'Encendido' : 'Cable conectado'}</button>
      {#if rt}
        <button class={SW} role="switch" aria-checked={n.fwd} onclick={() => toggle('fwd')} data-toggle="fwd"><span class={['w-9 h-5 rounded-full relative flex-none', n.fwd ? 'bg-ok' : 'bg-line-2']}><i class={['absolute top-0.5 w-4 h-4 rounded-full bg-sheet [transition:left_0.15s]', n.fwd ? 'left-[18px]' : 'left-0.5']}></i></span>Reenvía paquetes (ip_forward)</button>
      {/if}
    </div>
  {/if}
{/if}
