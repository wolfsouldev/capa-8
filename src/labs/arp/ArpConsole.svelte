<script lang="ts">
  import { A, aev, host, endHosts, flush, checkDrill, WAN, WHY, OS_ANS } from './store.svelte';
  import { ping } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { fieldHelp, LAYER_TIP } from './fields';
  import { dissect } from '../../engine/arp';
  import { isIp } from '../../engine/term/net';

  let src = $state('');
  let dst = $state('');
  let other = $state('');
  $effect(() => {
    const hs = endHosts().filter((h) => h.on);
    if (!hs.some((h) => h.id === src)) src = hs[0]?.id ?? '';
  });
  $effect(() => {
    if (src && A.src !== src && !A.busy) A.src = src;
  });
  const targets = $derived(A.S.hosts.filter((h) => h.id !== src && h.ip).sort((a, b) => +(a.kind === 'router') - +(b.kind === 'router')));
  $effect(() => {
    if (dst !== 'otra' && dst !== WAN[0].ip && !targets.some((t) => t.ip === dst)) dst = targets[0]?.ip ?? (A.S.internet ? WAN[0].ip : 'otra');
  });
  function go() {
    const to = dst === 'otra' ? other.trim() : dst;
    if (!isIp(to)) return toast('Escribe una IPv4 válida, por ejemplo 192.168.10.99.', 'e');
    ping(src, to);
  }
  function wipe() {
    flush(src);
    A.fresh = '';
    toast(`Caché ARP de ${host(src)?.name} vaciada.`, 'g');
  }
  const cur = $derived(A.frames.find((f) => f.n === A.fsel) ?? null);
  const fl = $derived(cur && A.fld ? dissect(cur).fields.find((f) => f.k === A.fld) : null);
  const D = $derived(A.S.drill);

  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const INP = 'leading-[inherit] font-mono text-[15px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-[10em]';
  // .send: LabShell la busca para enseñar la animación al enviar en el teléfono
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[16px] py-2 px-4 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const P = 'm-0 mb-2';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
  const SEG = 'border-[1.5px] rounded-lg py-1 px-2 text-[13px] font-semibold cursor-pointer bg-sheet border-line-2 text-ink-2 aria-checked:bg-ink aria-checked:text-paper aria-checked:border-ink';
  const RES: Record<string, string> = {
    ok: 'Contesta',
    self: 'Contesta: es él mismo',
    'no-route': 'Network is unreachable: otra red y sin gateway',
    unreach: 'Destination Host Unreachable: nadie contestó al ARP',
    timeout: 'Sin respuesta (timeout)',
    ttl: 'Time to live exceeded',
    down: 'El equipo no tiene red',
  };
  const nm = (ip: string) => A.S.hosts.find((h) => h.ip === ip)?.name ?? (ip === WAN[0].ip ? WAN[0].name : ip);
</script>

<!-- los select llevan una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="con-body">
  {#if D}
    <div class="py-3 px-4 border-b border-line grid gap-2" data-drill={D.k}>
      <p class="m-0 text-[14.5px]">{@html D.k === 'os' ? 'Por el <b>ttl=</b> de su respuesta, ¿con qué valor empieza cada equipo?' : '¿Qué le pasa a cada uno? Haz ping desde PC-A y mira la caché ARP.'}</p>
      {#each D.ids as id (id)}
        {@const h = host(id)}
        {@const k = (D.k === 'os' ? 'os-' : 'why-') + id}
        <div class="flex flex-wrap gap-2 items-center" role="radiogroup" aria-label={h?.name}>
          <b class="min-w-[7.5em] text-[14px]">{h?.name}</b>
          {#each D.k === 'os' ? Object.values(OS_ANS).map((v) => [v, 'TTL ' + v]) : Object.entries(WHY) as [v, t] (v)}
            <button class={SEG} role="radio" aria-checked={A.S.ans[k] === v} onclick={() => ((A.S.ans[k] = v), (A.drillRes = null))} data-ans={k + '=' + v}>{t}</button>
          {/each}
          {#if A.drillRes && id in A.drillRes}<span class={A.drillRes[id] ? 'text-ok-ink font-bold' : 'text-bad-ink font-bold'}>{A.drillRes[id] ? '✓' : '✕'}</span>{/if}
        </div>
      {/each}
      <div><button class="btn sm" onclick={checkDrill} disabled={!D.ids.every((id) => A.S.ans[(D.k === 'os' ? 'os-' : 'why-') + id])} data-check-drill>Comprobar</button></div>
    </div>
  {/if}
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class={P}>Las órdenes de este laboratorio:</p>
      <ul class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>ping -c 2 &lt;ip&gt;</code>: ¿contesta? Fíjate en el <code>ttl=</code>.</li>
        <li><code>ip neigh</code> o <code>arp -n</code>: la caché ARP.</li>
        <li><code>sudo ip neigh flush all</code>: la vacía.</li>
        <li><code>sudo arping -c 2 &lt;ip&gt;</code>: pregunta por ARP sin hacer ping.</li>
        <li><code>ping -c 1 -t 2 &lt;ip&gt;</code>: ping con TTL 2.</li>
        <li><code>sudo ip neigh replace &lt;ip&gt; lladdr &lt;mac&gt; dev eth0</code>: entrada fija.</li>
      </ul>
      <p class="{P} text-mute text-[14px]">Estados de la caché: <b>REACHABLE</b> confirmada hace poco, <b>STALE</b> antigua (se usa, pero se comprobará), <b>FAILED</b> nadie contestó, <b>PERMANENT</b> puesta a mano.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="arpsrc" bind:value={src} disabled={A.busy}>
          {#each endHosts().filter((h) => h.on) as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
        </select>
      </label>
      <label class={LBL}>Ping a
        <select class="appearance-auto" id="arpdst" bind:value={dst} disabled={A.busy}>
          {#each targets as t (t.id)}<option value={t.ip}>{t.name} ({t.ip})</option>{/each}
          {#if A.S.internet}<option value={WAN[0].ip}>Internet ({WAN[0].ip})</option>{/if}
          <option value="otra">Otra IP…</option>
        </select>
      </label>
      {#if dst === 'otra'}
        <label class={LBL}>IP<input class={INP} id="arpother" bind:value={other} placeholder="192.168.10.99" autocomplete="off" onkeydown={(e) => e.key === 'Enter' && go()} /></label>
      {/if}
      <button class={SEND} id="arpsend" onclick={go} disabled={A.busy || !src}>Hacer ping</button>
      <button class="btn sm" onclick={wipe} disabled={A.busy || !src} data-flush>Vaciar su caché</button>
      <label class={LBL}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>


    <div class={LOG} aria-live="polite">
      {#if UI.view === 'cap'}
        {#if fl && cur}
          <p class="m-0 mb-1 text-[13px] text-mute">{fl.name}</p>
          <p class="{P} font-mono text-[15px] font-bold">{fl.val}</p>
          <p class="{P} text-ink-2">{@html fieldHelp(fl.k, cur)}</p>
          <p class="{P} text-[13.5px] text-mute">{LAYER_TIP[fl.layer]}</p>
        {:else}
          <p class={P}>Haz un ping y abre las tramas en la captura. Pulsa un campo para saber qué significa.</p>
          <p class="{P} text-[14px] text-mute">Colores como en Wireshark: <span class="bg-warn-t px-1 rounded">ARP</span>, <span class="bg-acc-t px-1 rounded">ICMP</span> y <span class="bg-bad-t px-1 rounded">errores</span>.</p>
        {/if}
      {:else if !A.hist.length}
        <p class={P}>Elige quién hace el ping y a quién, y pulsa <b>Hacer ping</b>. Antes del ping verás la conversación ARP: hace falta la MAC del destino para montar la trama.</p>
      {:else}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...A.hist].reverse() as p (p.id)}
            <li class={[LI, p.res === 'ok' || p.res === 'self' ? 'border-l-ok' : p.res === 'ttl' ? 'border-l-warn' : 'border-l-bad']}>
              <b>{host(p.src)?.name} → {nm(p.dst)}</b>
              <span class="text-ink-2">{RES[p.res]}{p.ttl != null ? `, ttl=${p.ttl}` : ''}. {p.arp ? 'Preguntó por ARP.' : p.res === 'ok' ? 'Ya tenía la MAC en caché.' : ''}{p.dup ? ' ¡Contestaron dos MAC distintas!' : ''}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
