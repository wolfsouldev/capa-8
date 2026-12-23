<script lang="ts">
  import { G, gev, D } from './store.svelte';
  import { SEV, SEV_ES, hms, dia, realNow, NOC_IP, clockOf, noc } from '../../engine/mon';
  import { OTHERS } from './scene';

  const S = $derived(G.S);
  const F = $derived(G.lf);
  const hosts = $derived(OTHERS.map((id) => D(id).sysName));
  const rows = $derived.by(() => {
    const q = F.q.trim().toLowerCase();
    const r = S.logs.filter((l) => (!F.host || l.host === F.host) && l.sev <= F.sev && (!q || l.msg.toLowerCase().includes(q)));
    return F.by === 'dt' ? [...r].sort((a, b) => a.dt - b.dt || a.id - b.id) : r;
  });
  const shown = $derived(rows.slice(-120));
  const year = new Date(realNow(G.S)).getUTCFullYear();
  /** la hora tal como la puso el equipo */
  const ts = (ms: number) => {
    const d = dia(ms);
    return `${new Date(ms).getUTCFullYear() === year ? d.replace(/ \d{4}$/, '') : d} ${hms(ms)}`;
  };
  const rxTs = (t: number) => hms(clockOf({ ...S, t }, noc(S)));
  const SEVC = ['bg-bad text-on-color', 'bg-bad text-on-color', 'bg-bad text-on-color', 'bg-bad-t text-bad-ink', 'bg-warn-t text-warn-ink', 'bg-acc-t text-acc-d', 'bg-paper-3 text-ink-2', 'bg-paper-2 text-mute'];
  const set = (k: string, f: () => void) => {
    f();
    gev.add('logs-' + k);
  };
  const IN = 'font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const why = $derived(!S.srv.udp && !S.srv.tcp ? 'El NOC no escucha syslog (ni UDP ni TCP 514): lo que manden los equipos se pierde.' : !OTHERS.some((id) => D(id).log.host === NOC_IP) ? 'Ningún equipo manda sus registros al NOC.' : 'Todavía no ha llegado nada. Provoca algo en un equipo desde Pruébalo tú.');
</script>

<div class="flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line bg-sheet-2">
  <label class={LB}>Equipo
    <select class="appearance-auto text-[14px]" value={F.host} onchange={(e) => set('host', () => (G.lf.host = e.currentTarget.value))} data-lf-host>
      <option value="">todos</option>
      {#each hosts as h (h)}<option value={h}>{h}</option>{/each}
    </select>
  </label>
  <label class={LB}>Gravedad: de 0 hasta
    <select class="appearance-auto text-[14px]" value={F.sev} onchange={(e) => set('sev-' + e.currentTarget.value, () => (G.lf.sev = Number(e.currentTarget.value)))} data-lf-sev>
      {#each SEV as s, i (s)}<option value={i}>{i} {s}</option>{/each}
    </select>
  </label>
  <label class={LB}>Buscar <input class={[IN, 'w-[11em]']} value={F.q} oninput={(e) => set('q', () => (G.lf.q = e.currentTarget.value))} placeholder="password, Gi0/24…" data-lf-q /></label>
  <label class={LB}>Ordenar por
    <select class="appearance-auto text-[14px]" value={F.by} onchange={(e) => set('by-' + e.currentTarget.value, () => (G.lf.by = e.currentTarget.value as 'dt' | 'rx'))} data-lf-by>
      <option value="dt">la hora que pone cada equipo</option>
      <option value="rx">cuándo llegó al NOC</option>
    </select>
  </label>
  <span class="ml-auto text-[13px] text-mute whitespace-nowrap" data-lcount={rows.length}>{rows.length} de {S.logs.length} líneas</span>
</div>

<div class="flex-1 min-h-0 overflow-auto">
  {#if !shown.length}
    <p class="m-0 p-4 text-[14.5px] text-ink-2">{S.logs.length ? 'Ninguna línea cumple el filtro.' : why}</p>
  {:else}
    <table class="w-full border-collapse font-mono text-[12.5px]" data-logs>
      <thead class="sticky top-0 bg-sheet">
        <tr>
          <th class="text-left font-body font-normal text-[12px] text-mute py-1 px-2 border-b border-line whitespace-nowrap">Hora del equipo</th>
          <th class="text-left font-body font-normal text-[12px] text-mute py-1 px-2 border-b border-line">Equipo</th>
          <th class="text-left font-body font-normal text-[12px] text-mute py-1 px-2 border-b border-line">Gravedad</th>
          <th class="text-left font-body font-normal text-[12px] text-mute py-1 px-2 border-b border-line">Mensaje</th>
          <th class="text-left font-body font-normal text-[12px] text-mute py-1 px-2 border-b border-line whitespace-nowrap">Llegó</th>
        </tr>
      </thead>
      <tbody>
        {#each shown as l (l.id)}
          <tr class={l.tag === 'inc' ? 'bg-warn-t' : ''} data-line={l.host}>
            <td class="py-1 px-2 border-b border-paper-2 whitespace-nowrap align-top">{ts(l.dt)}</td>
            <td class="py-1 px-2 border-b border-paper-2 whitespace-nowrap align-top font-bold">{l.host}</td>
            <td class="py-1 px-2 border-b border-paper-2 align-top"><span class={['inline-block rounded px-1.5 font-bold whitespace-nowrap', SEVC[l.sev]]} title={SEV_ES[l.sev]}>{l.sev} {SEV[l.sev]}</span></td>
            <td class="py-1 px-2 border-b border-paper-2 align-top break-all">{l.fac}: {l.msg}</td>
            <td class="py-1 px-2 border-b border-paper-2 whitespace-nowrap align-top text-mute">{rxTs(l.rx ?? l.t)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</div>
