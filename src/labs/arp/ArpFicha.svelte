<script lang="ts">
  import { A, aev, host, cacheOf, flush, endHosts } from './store.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { stateOf, OS_NAME, TTL0, sharedMacs } from '../../engine/arp';
  import { isIp, sameNet } from '../../engine/term/net';

  const id = $derived(A.sel ?? (UI.view === 'term' ? A.S.term : (A.src || endHosts()[0]?.id)));
  const h = $derived(id ? host(id) : undefined);
  const rows = $derived(h ? cacheOf(h.id) : []);
  const dupIps = $derived(sharedMacs(rows));
  let fIp = $state('');
  $effect(() => {
    if (h) fIp = h.ip;
  });
  const KIND: Record<string, string> = { pc: 'Ordenador', server: 'Servidor', printer: 'Impresora', router: 'Router' };
  function save() {
    if (!h) return;
    const ip = fIp.trim();
    if (!isIp(ip)) return toast('Esa IP no vale: son cuatro números de 0 a 255 separados por puntos.', 'e');
    if (!sameNet(ip, h.ip || ip, h.prefix)) return toast(`Usa una IP de la misma red (/${h.prefix}).`, 'e');
    h.ip = ip;
    aev.add('save');
    aev.add('save-' + h.id);
    toast(`${h.name} ahora tiene la ${ip}.`, 'g');
  }
  function toggle(k: 'on' | 'icmp') {
    if (!h) return;
    h[k] = !h[k];
    aev.add(`${k}-${h.id}-${h[k] ? 'si' : 'no'}`);
    if (k === 'on' && !h.on) aev.add('unplug-' + h.id);
  }
  function wipe() {
    if (!h) return;
    flush(h.id);
    toast(`Caché ARP de ${h.name} vaciada.`, 'g');
  }
  const FT = 'text-[22px] m-0 mb-1';
  const SH = 'text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const KV = 'grid grid-cols-[96px_1fr] gap-x-2 gap-y-1 m-0 mb-2 text-[15px]';
  const DT = 'text-mute text-[14px]';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const ST: Record<string, string> = { REACHABLE: 'text-ok-ink', STALE: 'text-warn-ink', FAILED: 'text-bad-ink', PERMANENT: 'text-acc-d' };
  const SW = 'flex gap-3 items-center py-2 px-3 rounded-lg border-[1.5px] border-line bg-sheet cursor-pointer text-[14.5px] text-left w-full aria-checked:border-ok';
</script>

{#if !h}
  <p class="mut">Pulsa un equipo en el mapa para ver su ficha.</p>
{:else}
  <h2 class={FT}>{h.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">{KIND[h.kind]}{A.S.drill?.k === 'os' ? '' : ` · ${OS_NAME[h.os]}`}</p>
  <dl class={KV}>
    <dt class={DT}>IP</dt><dd class="m-0"><code>{h.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</code></dd>
    <dt class={DT}>MAC</dt><dd class="m-0"><code>{h.mac}</code></dd>
    {#if h.kind !== 'router'}<dt class={DT}>Gateway</dt><dd class="m-0">{#if h.gw}<code>{h.gw}</code>{:else}<span class="text-mute">ninguno</span>{/if}</dd>{/if}
    {#if A.S.drill?.k !== 'os'}<dt class={DT}>TTL inicial</dt><dd class="m-0"><code>{TTL0[h.os]}</code></dd>{/if}
    {#if !A.S.hide}<dt class={DT}>Estado</dt><dd class="m-0">{h.on ? 'encendido' : 'apagado o sin cable'}{h.icmp ? '' : ', firewall sin ping'}</dd>{/if}
  </dl>

  <h3 class={SH}>Su caché ARP</h3>
  {#if rows.length}
    <table class="w-full border-collapse text-[13.5px] mb-2" data-ficha-cache>
      <thead><tr><th class={TH}>IP</th><th class={TH}>MAC</th><th class={TH}>Estado</th></tr></thead>
      <tbody>
        {#each rows as e (e.ip)}
          {@const st = stateOf(e, A.now)}
          <tr class={dupIps.includes(e.ip) ? 'bg-warn-t' : ''}><td class={TD}><code class="text-[12.5px]">{e.ip}</code></td><td class={TD}><code class="text-[12.5px]">{e.mac || '—'}</code></td><td class="{TD} {ST[st]} font-bold text-[12px]">{st}</td></tr>
        {/each}
      </tbody>
    </table>
    {#if dupIps.length}<p class="text-[14px] text-warn-ink m-0 mb-2"><b>Ojo:</b> {dupIps.join(' y ')} tienen la misma MAC. Un equipo no suele tener dos IP… a menos que alguien esté suplantando a otro.</p>{/if}
  {:else}
    <p class="mut text-[14px]">Vacía.</p>
  {/if}
  <button class="btn sm" onclick={wipe} disabled={A.busy || !rows.length} data-ficha-flush>Vaciar caché</button>

  {#if A.S.edit !== 'none'}
    <h3 class={SH}>Cambiar</h3>
    <label class="grid gap-1 text-[14px] text-mute mb-2">IP
      <span class="flex gap-2"><input class="leading-[inherit] font-mono text-[15px] p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 flex-1" bind:value={fIp} data-f="ip" autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && save()} /><button class="btn sm" onclick={save} data-save>Guardar</button></span>
    </label>
    {#if A.S.edit === 'all'}
      <div class="grid gap-2">
        <button class={SW} role="switch" aria-checked={h.on} onclick={() => toggle('on')} data-toggle="on"><span class={['w-9 h-5 rounded-full relative flex-none', h.on ? 'bg-ok' : 'bg-line-2']}><i class={['absolute top-0.5 w-4 h-4 rounded-full bg-sheet [transition:left_0.15s]', h.on ? 'left-[18px]' : 'left-0.5']}></i></span>Cable conectado</button>
        <button class={SW} role="switch" aria-checked={h.icmp} onclick={() => toggle('icmp')} data-toggle="icmp"><span class={['w-9 h-5 rounded-full relative flex-none', h.icmp ? 'bg-ok' : 'bg-line-2']}><i class={['absolute top-0.5 w-4 h-4 rounded-full bg-sheet [transition:left_0.15s]', h.icmp ? 'left-[18px]' : 'left-0.5']}></i></span>Contesta al ping (firewall)</button>
      </div>
    {/if}
  {/if}
{/if}
