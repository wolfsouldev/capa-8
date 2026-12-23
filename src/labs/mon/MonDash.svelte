<script lang="ts">
  import { G, gev, D, nameOf } from './store.svelte';
  import { pollNow } from './run.svelte';
  import { rates, hms, dia, clockOf, fmtOff, SEV, noc, type Dev } from '../../engine/mon';
  import { OTHERS } from './scene';

  const S = $derived(G.S);
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle text-[13.5px]';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3';
  const H3 = 'm-0 font-display text-[17px]';
  function uptime(d: Dev) {
    const s = S.t - d.boot;
    const dd = Math.floor(s / 86400);
    return `${dd ? `${dd} d ` : ''}${Math.floor((s % 86400) / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  }
  /** la hora del NOC (las alertas se apuntan con su reloj) */
  const nocTs = (t: number) => {
    const ms = clockOf({ ...S, t }, noc(S));
    return `${dia(ms).replace(/ 20\d\d$/, '')} ${hms(ms)}`;
  };
  // la gráfica: Mbps de Internet (Gi0/0 del router de borde)
  const W = 640, H = 170, L = 44, B = 24;
  const pts = $derived(rates(S).slice(-96));
  const max = $derived(Math.max(100, ...pts.map((p) => p.mbps ?? 0)));
  const top = $derived(Math.ceil(max / 100) * 100);
  const X = (i: number) => L + (i / Math.max(1, pts.length - 1)) * (W - L - 8);
  const Y = (v: number) => H - B - (v / top) * (H - B - 10);
  const line = $derived.by(() => {
    let d = '';
    let pen = false;
    pts.forEach((p, i) => {
      if (p.mbps == null) return (pen = false);
      d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.mbps).toFixed(1)}`;
      pen = true;
    });
    return d;
  });
  const gaps = $derived(pts.map((p, i) => (p.mbps == null ? i : -1)).filter((i) => i >= 0));
  const last = $derived(pts.findLast((p) => p.mbps != null));
  const alerts = $derived([...S.srv.alerts].reverse().slice(0, 10));
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center">
      <h3 class={H3}>Equipos</h3>
      <span class="text-[13px] text-mute">el NOC pregunta a cada uno por SNMP (cada 5 minutos)</span>
      <button class="btn sm ml-auto whitespace-nowrap" onclick={() => { gev.add('dash-poll'); pollNow(); }} disabled={G.busy} data-poll>Sondear ahora</button>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full border-collapse" data-devs>
        <thead><tr><th class={TH}>Equipo</th><th class={TH}>SNMP</th><th class={TH}>Encendido desde hace</th><th class={TH}>Interfaces</th><th class={TH}>Su hora</th></tr></thead>
        <tbody>
          {#each OTHERS as id (id)}
            {@const d = D(id)}
            {@const p = S.srv.last[id]}
            <tr data-row={id}>
              <td class={TD}><b>{d.sysName}</b> <span class="font-mono text-[12px] text-mute">{d.ip}</span></td>
              <td class={[TD, p?.ok ? 'text-ok-ink font-semibold' : 'text-bad-ink']}>{p?.ok ? `contesta (${S.srv.cred[id].ver})` : `no contesta${p ? `: ${p.why}` : ''}`}</td>
              <td class={[TD, 'whitespace-nowrap']}>{p?.ok ? uptime(d) : '?'}</td>
              <td class={TD}>
                {#if p?.ok}
                  {#each d.ifs as f (f.idx)}<span class={['inline-block mr-1 mb-0.5 rounded px-1.5 font-mono text-[12px]', f.up ? 'bg-ok-t text-ok-ink' : 'bg-bad-t text-bad-ink font-bold']}>{f.name}</span>{/each}
                {:else}?{/if}
              </td>
              <td class={[TD, 'whitespace-nowrap', d.sync.ok ? 'text-ok-ink' : 'text-bad-ink']}>{d.sync.ok ? `NTP, st ${d.sync.st}` : `sin NTP, ${fmtOff(d.off)}`}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-baseline">
      <h3 class={H3}>Tráfico de Internet</h3>
      <span class="text-[13px] text-mute">r-borde, Gi0/0: <code>ifHCInOctets</code> cada sondeo, convertido en Mbps</span>
      {#if last}<span class="ml-auto font-mono text-[14px] font-bold" data-mbps>{last.mbps!.toFixed(0)} Mbps</span>{/if}
    </div>
    {#if pts.length < 2}
      <p class="m-0 text-[14px] text-mute" data-graph="vacia">Aún no hay datos: hacen falta al menos dos sondeos con un rato entre medias. Pulsa <b>Pasar 1 día</b> en Pruébalo tú.</p>
    {:else}
      <svg viewBox={`0 0 ${W} ${H}`} class="w-full h-auto max-w-[760px]" role="img" aria-label="Gráfica del tráfico de Internet en Mbps" data-graph="llena">
        {#each [0, 0.5, 1] as f (f)}
          <line x1={L} x2={W - 8} y1={Y(top * f)} y2={Y(top * f)} class="stroke-line" stroke-width="1" />
          <text x={L - 6} y={Y(top * f) + 4} text-anchor="end" class="font-mono text-[10.5px] fill-mute">{Math.round(top * f)}</text>
        {/each}
        {#each gaps as i (i)}<rect x={X(i) - 3} y="10" width="6" height={H - B - 10} class="fill-bad-t" />{/each}
        <path d={line} class="fill-none stroke-acc" stroke-width="2.2" stroke-linejoin="round" />
        <text x={L} y={H - 6} class="font-mono text-[10.5px] fill-mute">{nocTs(S.srv.samples[Math.max(0, S.srv.samples.length - pts.length - 1)].t)}</text>
        <text x={W - 8} y={H - 6} text-anchor="end" class="font-mono text-[10.5px] fill-mute">{nocTs(S.srv.samples.at(-1)!.t)}</text>
        <text x={L + 4} y="14" class="font-body text-[11px] fill-mute">Mbps</text>
      </svg>
      {#if gaps.length}<p class="m-0 text-[13px] text-bad-ink">Las franjas rojas son huecos: sondeos sin respuesta, o un contador que volvió a cero (reinicio).</p>{/if}
    {/if}
  </section>

  <section class={SEC}>
    <h3 class={H3}>Alertas</h3>
    {#if !alerts.length}
      <p class="m-0 text-[14px] text-mute">Ninguna. Provoca algo en un equipo desde <b>Pruébalo tú</b>.</p>
    {:else}
      <ul class="list-none m-0 p-0 grid gap-1" data-alerts>
        {#each alerts as a (a.id)}
          <li class={['grid grid-cols-[auto_auto_1fr] gap-x-2.5 items-baseline py-1.5 px-2.5 rounded-lg bg-sheet-2 border-l-4 text-[13.5px]', a.sev <= 3 ? 'border-l-bad' : 'border-l-warn']} data-alert={a.k}>
            <span class="font-mono text-[12px] text-mute">{nocTs(a.t)}</span>
            <span class={['rounded px-1.5 text-[12px] font-bold whitespace-nowrap', a.k === 'trap' ? 'bg-acc-t text-acc-d' : 'bg-paper-3 text-ink-2']}>{a.k === 'trap' ? 'trap' : 'sondeo'}</span>
            <span><b>{nameOf(a.dev)}</b>: {a.text} <span class="text-mute">({SEV[a.sev]})</span></span>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</div>
