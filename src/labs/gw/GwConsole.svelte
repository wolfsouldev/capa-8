<script lang="ts">
  import { G, gev, node, endNodes, checkDrill, whoMac, ipOf, nameOfIp, LR, WAN } from './store.svelte';
  import { ping } from './run.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { isIp } from '../../engine/term/net';
  import type { LegRow } from './store.svelte';

  let src = $state('');
  let dst = $state('');
  let other = $state('');
  $effect(() => {
    const hs = endNodes().filter((h) => h.on && ipOf(h));
    if (!hs.some((h) => h.id === src)) src = hs[0]?.id ?? '';
  });
  $effect(() => {
    if (src && G.src !== src && !G.busy) G.src = src;
  });
  const targets = $derived(G.S.nodes.filter((h) => h.id !== src && ipOf(h)).sort((a, b) => +(a.kind === 'router') - +(b.kind === 'router')));
  $effect(() => {
    if (dst !== 'otra' && dst !== WAN[0].ip && !targets.some((t) => ipOf(t) === dst)) {
      const me = node(src);
      const far = targets.find((t) => t.kind !== 'router' && me && !t.ifs.some((f) => me.ifs.some((g) => g.seg === f.seg)));
      dst = (far ? ipOf(far) : ipOf(targets[0])) || WAN[0].ip;
    }
  });
  function go() {
    const to = dst === 'otra' ? other.trim() : dst;
    if (!isIp(to)) return toast('Escribe una IPv4 válida, por ejemplo 10.99.0.20.', 'e');
    ping(src, to);
  }
  function showLeg(l: LegRow) {
    const k = G.legs.indexOf(l);
    G.phdr = k > 0 ? G.legs[k - 1].hdr : null;
    G.hdr = l.hdr;
    G.lsel = l.n;
    gev.add('leg-' + l.n);
    if (l.dir === 'vuelta') gev.add('leg-back');
  }
  const D = $derived(G.S.drill);
  const dn = $derived(D ? node(D.who) : undefined);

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
    'no-route': 'Network is unreachable: no tiene ruta (falta el gateway)',
    unreach: 'Destination Host Unreachable: nadie contestó al ARP',
    'net-unreach': 'Destination Net Unreachable: un router no tenía ruta',
    'host-unreach': 'Destination Host Unreachable: lo dice un router',
    timeout: 'Sin respuesta (timeout)',
    ttl: 'Time to live exceeded',
    down: 'El equipo no tiene red',
  };
  const WHY: Record<string, string> = {
    fw: 'El firewall del destino no contesta.',
    'no-return': 'La ida llegó; la respuesta no sabe volver.',
    'not-router': 'El «gateway» no es un router: no reenvía.',
    'no-inet': 'El router no tiene salida a Internet.',
    lost: 'Salió a Internet, donde esa red no existe.',
    'back-lost': 'La respuesta se perdió al volver.',
  };
  const nm = (ip: string) => nameOfIp(ip) || ip;
  const DIR: Record<string, string> = { ida: 'ida', vuelta: 'vuelta', wan: 'a Internet' };
</script>

<!-- los select llevan una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="con-body">
  {#if D && dn}
    {@const me = dn.ifs[0]}
    <div class="py-3 px-4 border-b border-line grid gap-2" data-drill="lr">
      <p class="m-0 text-[14.5px]"><b>{dn.name}</b> tiene <code>{me.ip}/{me.prefix}</code>. Para cada destino, ¿lo entrega directo o se lo manda al gateway?</p>
      {#each D.dsts as x (x)}
        <div class="flex flex-wrap gap-2 items-center" role="radiogroup" aria-label={x}>
          <code class="min-w-[8.5em] text-[14px] font-bold">{x}</code>
          {#each Object.entries(LR) as [v, t] (v)}
            <button class={SEG} role="radio" aria-checked={G.S.ans['lr-' + x] === v} onclick={() => ((G.S.ans['lr-' + x] = v), (G.drillRes = null))} data-ans={'lr-' + x + '=' + v}>{t}</button>
          {/each}
          {#if G.drillRes && x in G.drillRes}<span class={G.drillRes[x] ? 'text-ok-ink font-bold' : 'text-bad-ink font-bold'}>{G.drillRes[x] ? '✓' : '✕'}</span>{/if}
        </div>
      {/each}
      <div><button class="btn sm" onclick={checkDrill} disabled={!D.dsts.every((x) => G.S.ans['lr-' + x])} data-check-drill>Comprobar</button></div>
    </div>
  {/if}

  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class={P}>Las órdenes de este laboratorio:</p>
      <ul class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>ip route</code>: la tabla de rutas. <code>default via</code> es el gateway.</li>
        <li><code>ip route get &lt;ip&gt;</code>: qué ruta usaría para esa IP.</li>
        <li><code>route -n</code>: la misma tabla con máscaras.</li>
        <li><code>sudo ip route add default via &lt;ip&gt;</code>: pone el gateway.</li>
        <li><code>sudo ip route add &lt;red&gt;/&lt;p&gt; via &lt;ip&gt;</code>: ruta a una red concreta.</li>
        <li><code>ping</code>, <code>traceroute</code> e <code>ip neigh</code>.</li>
      </ul>
      <p class="{P} text-mute text-[14px]">En Windows: <code>ipconfig</code> enseña la «Puerta de enlace predeterminada», <code>route print</code> la tabla y <code>tracert</code> el camino.</p>
    </div>
  {:else if UI.view === 'rutas'}
    <div class={LOG}>
      <p class={P}>Así decide <b>cada</b> equipo, y también cada router, por dónde mandar un paquete:</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li>Para cada fila, IP de destino AND la máscara de la fila. Si da la red de la fila, <b>coincide</b>.</li>
        <li>Si coinciden varias, gana la de <b>prefijo más largo</b>: la más concreta.</li>
        <li>La <code>default</code> (<code>0.0.0.0/0</code>) coincide siempre, pero es la de prefijo más corto: solo gana si no hay otra.</li>
        <li>Si no coincide ninguna: <code>Network is unreachable</code>.</li>
      </ol>
      <p class="{P} text-mute text-[14px]">Cambia de equipo arriba y mira la tabla del router: tiene una ruta directa por cada red que toca.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="gwsrc" bind:value={src} disabled={G.busy}>
          {#each endNodes().filter((h) => h.on && ipOf(h)) as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
        </select>
      </label>
      <label class={LBL}>Ping a
        <select class="appearance-auto" id="gwdst" bind:value={dst} disabled={G.busy}>
          {#each targets as t (t.id)}<option value={ipOf(t)}>{t.name} ({ipOf(t)})</option>{/each}
          {#if G.S.internet}<option value={WAN[0].ip}>Internet ({WAN[0].ip})</option>{/if}
          <option value="otra">Otra IP…</option>
        </select>
      </label>
      {#if dst === 'otra'}
        <label class={LBL}>IP<input class={INP} id="gwother" bind:value={other} placeholder="10.99.0.20" autocomplete="off" onkeydown={(e) => e.key === 'Enter' && go()} /></label>
      {/if}
      <button class={SEND} id="gwsend" onclick={go} disabled={G.busy || !src}>Hacer ping</button>
      <label class={LBL}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>

    <div class={LOG} aria-live="polite">
      {#if G.legs.length && !G.busy}
        <p class="m-0 mb-1.5 text-[14px] font-bold">Tramos del último ping <span class="font-normal text-mute">(pulsa uno para ver su trama)</span></p>
        <ol class="list-none m-0 mb-3 p-0 grid gap-1" data-legs>
          {#each G.legs as l (l.n)}
            <li>
              <button class={['w-full text-left grid gap-0.5 py-1.5 px-2.5 rounded-lg border-[1.5px] cursor-pointer text-[13.5px]', G.lsel === l.n ? 'border-acc bg-acc-t' : 'border-line bg-sheet']} onclick={() => showLeg(l)} data-leg={l.n}>
                <span><b>Tramo {l.n}:</b> {node(l.from)?.name ?? l.from} → {l.to === 'inet' ? 'Internet' : (node(l.to)?.name ?? l.to)} <span class="text-mute">({DIR[l.dir]})</span></span>
                <span class="text-[12.5px] text-ink-2">MAC de {whoMac(l.hdr.smac) || l.hdr.smac} a {whoMac(l.hdr.dmac) || l.hdr.dmac}; IP <code class="text-[12px]">{l.hdr.sip}</code> a <code class="text-[12px]">{l.hdr.dip}</code>; TTL <code class="text-[12px]">{l.hdr.ttl}</code></span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}
      {#if !G.hist.length}
        <p class={P}>Elige quién hace el ping y a quién, y pulsa <b>Hacer ping</b>. Prueba primero con alguien de tu red y luego con alguien de la otra: fíjate en qué ruta gana arriba.</p>
      {:else}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.res === 'ok' || p.res === 'self' ? 'border-l-ok' : p.res === 'ttl' ? 'border-l-warn' : 'border-l-bad']}>
              <b>{node(p.src)?.name} → {nm(p.dst)}</b>
              <span class="text-ink-2">{RES[p.res]}{p.ttl != null ? `, ttl=${p.ttl}` : ''}{p.from && p.res !== 'ok' && p.res !== 'unreach' ? ` (desde ${p.from})` : ''}. {p.local ? 'Directo, en su red.' : p.via.length ? `Pasó por ${p.via.map((v) => node(v)?.name).join(' y ')}.` : ''} {p.why ? WHY[p.why] : ''}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
