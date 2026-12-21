<script lang="ts">
  import { G, hosts, routers, toggleSeg, segName } from './store.svelte';
  import { ping, traceroute } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { reach } from '../../engine/rt';
  import { isIp } from '../../engine/term/net';

  const H = $derived(hosts().filter((h) => !h.fixed));
  const srcs = $derived([...H, ...routers()]);
  const dsts = $derived([...H, ...hosts().filter((h) => h.fixed)]);
  let src = $state('prof');
  let dst = $state('10.34.1.10');
  let other = $state('10.34.99.9');
  $effect(() => {
    if (!srcs.some((h) => h.id === src)) src = srcs[0]?.id ?? '';
  });
  const target = $derived(dst === 'otra' ? other.trim() : dst);
  const okT = $derived(isIp(target));
  const WEB = '203.0.113.80';
  const cols = $derived([...H.map((h) => ({ id: h.id, name: h.name, ip: h.ifs[0].ip })), { id: 'web', name: 'Internet', ip: WEB }]);
  const M = $derived(Object.fromEntries(H.map((a) => [a.id, Object.fromEntries(cols.map((c) => [c.id, c.id === a.id ? null : reach(G.S, a.id, c.ip)]))])));
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Arriba eliges el equipo. En los <b>routers</b>, la CLI de Cisco; en los PC y en Moodle, Linux.</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>enable</code> y <code>show ip route</code>: qué redes conoce y por dónde.</li>
        <li><code>configure terminal</code> y <code>ip route RED MÁSCARA SIGUIENTE-SALTO</code>.</li>
        <li><code>ping</code> y <code>traceroute</code>, desde el router o desde un PC, para comprobar.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">IOS quiere la máscara entera (<code>255.255.255.0</code>), no <code>/24</code>. Y la red tiene que ser la dirección de red: <code>10.34.20.0</code>, no <code>10.34.20.5</code>.</p>
    </div>
  {:else if UI.view === 'table'}
    <div class={LOG}>
      <p class="m-0 mb-2">Para cada paquete, el router busca en su tabla las rutas que <b>coinciden</b> con el destino y se queda con la de <b>prefijo más largo</b>. Si no coincide ninguna, lo tira y avisa.</p>
      <p class="m-0 mb-2">Una ruta estática dice: «para llegar a esta red, manda a este vecino». El vecino tiene que estar en una red conectada.</p>
      <p class="m-0 text-mute text-[14px]">Ojo con la <b>vuelta</b>: el router del otro lado también necesita una ruta hacia tu red.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="rtsrc" bind:value={src} disabled={G.busy}>{#each srcs as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select>
      </label>
      <label class={LBL}>A
        <select class="appearance-auto" id="rtdst" bind:value={dst} disabled={G.busy}>
          {#each dsts as h (h.id)}<option value={h.ifs[0].ip}>{h.name.replace('web.example.com', 'Internet (web)')}</option>{/each}
          <option value="otra">otra IP…</option>
        </select>
      </label>
      {#if dst === 'otra'}
        <label class={LBL}>IP
          <input class="font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet w-[8.5em]" bind:value={other} id="rtother" />
        </label>
      {/if}
      <button class={SEND} id="rtping" onclick={() => ping(src, target)} disabled={G.busy || !okT}>Ping</button>
      <button class="btn sm" id="rttrace" onclick={() => traceroute(src, target)} disabled={G.busy || !okT}>Traceroute</button>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>

    <div class={LOG} aria-live="polite">
      <p class="m-0 mb-1.5 text-[14px] font-bold">¿Quién llega a quién? <span class="font-normal text-mute">(ida y vuelta; pulsa una casilla para hacer ping)</span></p>
      <div class="overflow-x-auto mb-3">
        <table class="border-collapse text-[13px]" data-matrix>
          <thead><tr><th class="p-1 text-left text-mute font-normal">desde \ a</th>{#each cols as c (c.id)}<th class="p-1 text-mute font-normal whitespace-nowrap">{c.name.replace('PC-', '')}</th>{/each}</tr></thead>
          <tbody>
            {#each H as a (a.id)}
              <tr>
                <th class="p-1 pr-2 text-left font-semibold whitespace-nowrap">{a.name}</th>
                {#each cols as c (c.id)}
                  {@const v = M[a.id]?.[c.id]}
                  <td class="p-0.5">
                    {#if v == null}<span class="block w-9 h-7 rounded-md bg-paper-2"></span>
                    {:else}<button class={['w-9 h-7 rounded-md font-bold cursor-pointer border-none', v ? 'bg-ok text-on-color' : 'bg-bad-t text-bad-ink']} onclick={() => ((src = a.id), (dst = c.ip), ping(a.id, c.ip))} disabled={G.busy} aria-label={`${a.name} a ${c.name}: ${v ? 'llega' : 'no llega'}`} data-cell={`${a.id}-${c.id}`}>{v ? '✓' : '✕'}</button>{/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="m-0 mb-1.5 text-[14px] font-bold">Cables entre routers</p>
      <ul class="list-none m-0 mb-3 p-0 grid gap-1" data-cables>
        {#each G.S.segs.filter((s) => s.kind === 'p2p' && s.id !== 'wan') as s (s.id)}
          <li class="flex gap-2 items-center justify-between py-1 px-2 rounded-lg bg-sheet-2 text-[13.5px]">
            <span class={s.down ? 'text-bad-ink font-semibold' : ''}>{segName(s.id)}{s.id === 'dl' ? ' (reserva)' : ''}</span>
            <button class="btn sm ghost whitespace-nowrap" onclick={() => toggleSeg(s.id)} data-seg-toggle={s.id}>{s.down ? 'Enchufar' : 'Cortar'}</button>
          </li>
        {/each}
      </ul>
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : 'border-l-bad']}>{p.t}</li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
