<script lang="ts">
  import { G, gev, edit, nameOf } from './store.svelte';
  import type { FType } from '../../engine/v6';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5';
  const H3 = 'm-0 font-display text-[16px]';
  const TH = 'text-left font-semibold text-[13px] text-mute py-1 px-2 border-b border-line-2';
  const TD = 'py-1.5 px-2 border-b border-line';
  const S = $derived(G.S);
  const f = $derived(S.cap.find((x) => x.n === G.nd.n));
  const C: Record<FType, string> = { RS: 'bg-warn-t text-warn-ink', RA: 'bg-ok-t text-ok-ink', DAD: 'bg-paper-2 text-ink-2', NS: 'bg-acc-t text-acc-d', NA: 'bg-ok-t text-ok-ink' };
  const NM: Record<FType, string> = { RS: 'Router Solicitation: ¿hay algún router?', RA: 'Router Advertisement: soy el router, y este es el prefijo', DAD: 'Neighbor Solicitation de comprobación (DAD): ¿la tiene alguien?', NS: 'Neighbor Solicitation: ¿quién tiene esta IP?', NA: 'Neighbor Advertisement: yo, y esta es mi MAC' };
  const IN4: Record<FType, string> = { RS: 'el DHCP Discover, más o menos', RA: 'lo que en IPv4 cuenta DHCP: red y puerta de enlace', DAD: 'el ARP gratuito', NS: 'el ARP Request, pero sin gritarlo a todos', NA: 'el ARP Reply' };
  const WHO = ['aula', 'movil', 'profe', 'r1'];
  const nb = $derived(S.cache[G.nd.who] ?? []);
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center justify-between"><h3 class={H3}>Lo que se ha dicho en los cables</h3>{#if S.cap.length}<button class="btn sm ghost whitespace-nowrap" onclick={() => { edit((N) => (N.cap = [])); G.nd.n = 0; }} data-cap-clear>Vaciar</button>{/if}</div>
    {#if S.cap.length}
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead><tr><th class={TH}>Tipo</th><th class={TH}>Quién</th><th class={[TH, 'max-sm:hidden']}>Para</th><th class={TH}>Dice</th></tr></thead>
          <tbody>
            {#each [...S.cap].reverse() as x (x.n)}
              <tr class={['cursor-pointer hover:bg-sheet-2', G.nd.n === x.n && 'bg-acc-t']} onclick={() => { G.nd.n = x.n; gev.add('nd'); gev.add('nd-' + x.type); }} data-frame={x.type}>
                <td class={TD}><button class={['cursor-pointer border-0 rounded-md py-0.5 px-2 font-mono font-bold text-[13px]', C[x.type]]} aria-label={`Ver la trama ${x.n}, ${x.type}`}>{x.type}</button></td>
                <td class={[TD, 'text-[14px]']}>{nameOf(x.by)}</td>
                <td class={[TD, 'font-mono text-[12.5px] max-sm:hidden']}>{x.dst}</td>
                <td class={[TD, 'text-[14px] [overflow-wrap:anywhere]']}>{x.say}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}<p class="m-0 text-ink-2">Nada todavía. Haz un ping o enchufa un equipo en el Mapa, y vuelve.</p>{/if}
  </section>
  {#if f}
    <section class={SEC} data-frame-detail={f.type}>
      <h3 class={H3}>{NM[f.type]}</h3>
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 [overflow-wrap:anywhere]">
        <dt class="text-mute">IPv6 origen</dt><dd class="m-0 font-mono text-[14px]">{f.src}</dd>
        <dt class="text-mute">IPv6 destino</dt><dd class="m-0 font-mono text-[14px]">{f.dst}</dd>
        <dt class="text-mute">MAC destino</dt><dd class="m-0"><span class="font-mono text-[14px]">{f.dmac}</span>{f.dmac.startsWith('33:33') ? ' (multicast: solo la leen los del grupo)' : ''}</dd>
        {#each f.f as [k, v] (k)}<dt class="text-mute">{k}</dt><dd class="m-0 font-mono text-[14px]">{v}</dd>{/each}
        <dt class="text-mute">En IPv4 sería</dt><dd class="m-0">{IN4[f.type]}</dd>
      </dl>
    </section>
  {/if}
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center"><h3 class={H3}>Tabla de vecinos de</h3>
      <select class="appearance-auto text-[15px] font-semibold text-ink" value={G.nd.who} onchange={(e) => { G.nd.who = (e.currentTarget as HTMLSelectElement).value; gev.add('nb-' + G.nd.who); }} aria-label="Equipo" data-nb-who>{#each WHO as w (w)}<option value={w}>{nameOf(w)}</option>{/each}</select>
      {#if nb.length}<button class="btn sm ghost whitespace-nowrap" onclick={() => { const w = G.nd.who; edit((N) => (N.cache[w] = [])); gev.add('nb-clear'); }} data-nb-clear>Olvidar</button>{/if}
    </div>
    {#if nb.length}
      <div class="overflow-x-auto"><table class="w-full border-collapse"><thead><tr><th class={TH}>IPv6</th><th class={TH}>MAC</th><th class={TH}>Estado</th></tr></thead><tbody>
        {#each nb as x (x.ip)}<tr data-nb={x.ip}><td class={[TD, 'font-mono text-[13px] [overflow-wrap:anywhere]']}>{x.ip}</td><td class={[TD, 'font-mono text-[13px]']}>{x.mac}</td><td class={[TD, 'font-mono text-[12.5px] font-bold', x.st === 'REACHABLE' ? 'text-ok-ink' : 'text-mute']}>{x.st}</td></tr>{/each}
      </tbody></table></div>
    {:else}<p class="m-0 text-ink-2">Vacía: todavía no ha tenido que buscar a nadie.</p>{/if}
  </section>
</div>
