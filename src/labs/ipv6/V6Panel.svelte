<script lang="ts">
  import { G, gev, cfgRun, edit, nameOf } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { hv, ifc, llOf, on6, PORTS, sh, aceCmd, ISP, type Seg } from '../../engine/v6';
  import { ifCfg, routeCmd } from '../../engine/v6ios';
  import { DNS } from './scene';

  const S = $derived(G.S);
  const i = $derived(ifc(S, G.if));
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5';
  const H3 = 'm-0 font-display text-[16px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const ICON = 'flex-none w-7 h-7 rounded-md border border-line-2 bg-sheet cursor-pointer text-ink-2 hover:border-bad hover:text-bad-ink';
  const TH = 'text-left font-semibold text-[13px] text-mute py-1 px-2 border-b border-line-2';
  const TD = 'py-1.5 px-2 border-b border-line align-top';
  const CK = 'flex gap-2 items-center text-[14.5px] text-ink';
  const run = (l: string[], d: 'r1' | 'sw1' = 'r1') => {
    const e = cfgRun(l, d);
    if (e) toast(e, 'e');
    return !e;
  };
  const on = (l: string[]) => run([`interface g0/${G.if[1]}`, ...l]);
  const chk = (e: Event) => (e.currentTarget as HTMLInputElement).checked;
  const flag = (cmd: string) => (e: Event) => on([`${chk(e) ? '' : 'no '}${cmd}`]);
  let ad = $state('2001:db8:34:10::1/64');
  let nh = $state('');
  let dns = $state(DNS);
  const SUG: Record<Seg, string> = { g0: '10', g1: '20', g2: '30', g3: '' };
  function tab(x: Seg) {
    G.if = x;
    ad = x === 'g3' ? ISP.wan + '/64' : `2001:db8:34:${SUG[x]}::1/64`;
    gev.add('panel-' + x);
  }
  const pn = $derived('POOL-' + i.label.toUpperCase());
  function poolOn(e: Event) {
    if (!chk(e)) return on(['no ipv6 dhcp server ' + i.pool]);
    const net = i.addrs[0] ? i.addrs[0].ip.replace(/::.*$/, '::') + '/64' : null;
    run([`ipv6 dhcp pool ${pn}`, ...(net ? [`address prefix ${net}`] : []), `dns-server ${DNS}`, `interface g0/${G.if[1]}`, `ipv6 dhcp server ${pn}`]);
  }
  const FW = 'DE-FUERA';
  const L = $derived(S.acls.find((a) => a.name === FW) ?? S.acls[0]);
  let f = $state({ act: 'permit', what: 'est', dst: 'any', port: '443', type: 'packet-too-big' });
  function addAce() {
    const d = f.dst.trim();
    const dst = d === 'any' || d.includes('/') ? d : 'host ' + d;
    const c = f.what === 'est' ? 'tcp any any established' : f.what === 'tcp' ? `tcp any ${dst} eq ${f.port.trim()}` : f.what === 'icmp' ? `icmp any any${f.type ? ' ' + f.type : ''}` : `ipv6 any ${dst}`;
    run([`ipv6 access-list ${L?.name ?? FW}`, `${f.act} ${c}`]);
  }
  const SRC: Record<string, string> = { slaac: 'se la hace él', temp: 'temporal', dhcp: 'DHCPv6', static: 'a mano' };
  const EDGE: Seg[] = ['g0', 'g1', 'g2', 'g3'];
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <h3 class={H3}>R1</h3>
    <label class={CK}><input type="checkbox" checked={S.ur} onchange={(e) => run([`${chk(e) ? '' : 'no '}ipv6 unicast-routing`])} data-ur /> <span>Reenviar IPv6 y mandar anuncios (<code>ipv6 unicast-routing</code>)</span></label>
    <div class="grid gap-1">
      {#each S.routes as r (r.dst + r.len)}
        <div class="flex gap-2 items-center"><code class="text-[13.5px] [overflow-wrap:anywhere]">{routeCmd(r)}</code><button class={ICON} aria-label={`Quitar la ruta ${r.dst}/${r.len}`} onclick={() => run([`no ipv6 route ${r.dst}/${r.len}`])} data-route-del={`${r.dst}/${r.len}`}>✕</button></div>
      {/each}
      <div class="flex flex-wrap gap-2 items-end">
        <label class={LB}>Ruta por defecto (::/0), siguiente salto <input class={[IN, 'w-[15em]']} bind:value={nh} placeholder={ISP.ip} data-nh /></label>
        <button class="btn sm whitespace-nowrap" onclick={() => run([`ipv6 route ::/0 ${nh.trim().startsWith('fe80') ? 'g0/3 ' : ''}${nh.trim() || ISP.ip}`])} data-route-go>Guardar ruta</button>
      </div>
    </div>
  </section>

  <section class={SEC}>
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Interfaz">
      {#each EDGE as x (x)}<button class={['cursor-pointer rounded-full border-[1.5px] py-1 px-3 text-[14px] whitespace-nowrap', G.if === x ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink-2 hover:border-ink']} aria-pressed={G.if === x} onclick={() => tab(x)} data-if={x}><b>{sh(x)}</b> {ifc(S, x).label}</button>{/each}
    </div>
    <div class="grid gap-1">
      <span class="text-[13px] text-mute">Direcciones</span>
      {#if on6(i)}<div class="flex flex-wrap gap-2 items-center"><code class="text-[13.5px]">{llOf(i)}</code><span class="text-[13px] text-mute">de enlace local{i.ll ? ', a mano' : ''}</span></div>{:else}<p class="m-0 text-ink-2">Ninguna: IPv6 está apagado en esta interfaz.</p>{/if}
      {#each i.addrs as a (a.ip)}
        <div class="flex gap-2 items-center"><code class="text-[13.5px] font-bold [overflow-wrap:anywhere]">{a.ip}/{a.len}</code><button class={ICON} aria-label={`Quitar ${a.ip}`} onclick={() => on([`no ipv6 address ${a.ip}/${a.len}`])} data-addr-del={a.ip}>✕</button></div>
      {/each}
      <div class="flex flex-wrap gap-2 items-end">
        <label class={LB}>Dirección/prefijo <input class={[IN, 'w-[17em] max-sm:w-[15em]']} bind:value={ad} spellcheck="false" data-addr /></label>
        <button class="btn sm whitespace-nowrap" onclick={() => on([`ipv6 address ${ad.trim()}${ad.trim().startsWith('fe80') ? ' link-local' : ''}`])} data-addr-go>Añadir dirección</button>
      </div>
    </div>
    {#if G.if !== 'g3'}
      <div class="grid gap-1.5" data-ra>
        <span class="text-[13px] text-mute">Lo que dice R1 en sus anuncios (RA) por este cable</span>
        <label class={CK}><input type="checkbox" checked={!i.suppress} onchange={(e) => on([`${chk(e) ? 'no ' : ''}ipv6 nd ra suppress all`])} data-ra-on /> Mandar anuncios</label>
        <label class={CK}><input type="checkbox" checked={!i.noAuto} onchange={(e) => on([`${chk(e) ? 'no ' : ''}ipv6 nd prefix default no-autoconfig`])} data-ra-a /> <span><b>A</b>: haceos la dirección con mi prefijo</span></label>
        <label class={CK}><input type="checkbox" checked={!!i.M} onchange={flag('ipv6 nd managed-config-flag')} data-ra-m /> <span><b>M</b>: pedid la dirección por DHCPv6</span></label>
        <label class={CK}><input type="checkbox" checked={!!i.O} onchange={flag('ipv6 nd other-config-flag')} data-ra-o /> <span><b>O</b>: pedid lo demás (el DNS) por DHCPv6</span></label>
        <div class="flex flex-wrap gap-2 items-end">
          <label class={LB}>DNS dentro del anuncio <input class={[IN, 'w-[14em]']} bind:value={dns} data-rdnss /></label>
          <button class="btn sm whitespace-nowrap" onclick={() => on([`ipv6 nd ra dns server ${dns.trim()}`])} data-rdnss-go>Anunciar DNS</button>
          {#if i.rdnss}<button class="btn sm ghost whitespace-nowrap" onclick={() => on([`no ipv6 nd ra dns server ${i.rdnss}`])} data-rdnss-del>Quitar</button><span class="text-[13.5px] text-ok-ink self-center">anuncia {i.rdnss}</span>{/if}
        </div>
        <label class={CK}><input type="checkbox" checked={!!i.pool} onchange={poolOn} data-pool /> <span>Atender DHCPv6 aquí{i.pool ? ` (pool ${i.pool})` : ''}</span></label>
      </div>
    {/if}
    {#if ifCfg(i).length}<pre class="m-0 rounded-lg bg-term-bg text-term-ink font-mono text-[12.5px] p-3 overflow-x-auto">{`interface ${i.name}\n${ifCfg(i).join('\n')}`}</pre>{/if}
  </section>

  <section class={SEC} data-who>
    <h3 class={H3}>Qué consiguen los equipos</h3>
    <div class="grid gap-2">
      {#each ['aula', 'movil', 'profe'] as h (h)}
        {@const v = hv(S, h)}
        <div class={['rounded-lg border-l-4 bg-sheet-2 py-1.5 px-3 grid gap-0.5', v.gw?.by === 'intruso' ? 'border-l-bad' : v.addrs.length ? 'border-l-ok' : 'border-l-warn']} data-host={h} data-n={v.addrs.length}>
          <b>{nameOf(h)}</b>
          {#each v.addrs as a (a.ip)}<span class="font-mono text-[13px] [overflow-wrap:anywhere]">{a.ip}/{a.len} <span class="font-body text-mute">{SRC[a.src]}</span></span>{:else}<span class="text-[14px] text-ink-2">solo {v.ll}</span>{/each}
          <span class="text-[13.5px] text-ink-2">Puerta: <span class="font-mono">{v.gw?.ip ?? 'ninguna'}</span>. DNS: <span class="font-mono">{v.dns ?? 'nadie se lo ha dicho'}</span></span>
          {#if v.why.length}<span class="text-[13.5px] text-warn-ink">{v.why[0]}</span>{/if}
        </div>
      {/each}
    </div>
  </section>

  <section class={SEC} data-fw>
    <h3 class={H3}>Filtro de lo que entra de Internet</h3>
    {#if L}
      <label class={CK}><input type="checkbox" checked={ifc(S, 'g3').fin === L.name} onchange={(e) => run(['interface g0/3', `${chk(e) ? '' : 'no '}ipv6 traffic-filter ${L.name} in`])} data-fw-on /> <span>Puesto en Gi0/3, de entrada (lista {L.name})</span></label>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead><tr><th class={TH}>Línea</th><th class={TH}>Regla</th><th class={TH}>Veces</th><th class={TH}><span class="sr-only">Quitar</span></th></tr></thead>
          <tbody>
            {#each L.aces as a (a.seq)}
              <tr data-ace={aceCmd(a)}><td class={[TD, 'font-mono']}>{a.seq}</td><td class={[TD, 'font-mono text-[13px]', a.act === 'permit' ? 'text-ok-ink' : 'text-bad-ink']}>{aceCmd(a)}</td><td class={[TD, 'font-mono']}>{a.hits}</td><td class={TD}><button class={ICON} aria-label={`Quitar la línea ${a.seq}`} onclick={() => run([`ipv6 access-list ${L.name}`, `no sequence ${a.seq}`])} data-ace-del={a.seq}>✕</button></td></tr>
            {/each}
            <tr class="text-mute"><td class={TD}></td><td class={[TD, 'font-mono text-[13px]']}>permit icmp any any nd-na, nd-ns</td><td class={[TD, 'text-[12.5px]']} colspan="2">invisible</td></tr>
            <tr class="text-mute"><td class={TD}></td><td class={[TD, 'font-mono text-[13px]']}>deny ipv6 any any</td><td class={[TD, 'text-[12.5px]']} colspan="2">invisible</td></tr>
          </tbody>
        </table>
      </div>
    {:else}<p class="m-0 text-ink-2">No hay ninguno: de Internet puede entrar cualquiera a cualquier equipo.</p>{/if}
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LB}>Acción <select class="appearance-auto text-[14px] text-ink" bind:value={f.act} data-f-act><option value="permit">dejar pasar</option><option value="deny">tirar</option></select></label>
      <label class={LB}>Qué <select class="appearance-auto text-[14px] text-ink" bind:value={f.what} data-f-what><option value="est">respuestas TCP</option><option value="tcp">TCP a un puerto</option><option value="icmp">ICMPv6</option><option value="ipv6">todo</option></select></label>
      {#if f.what === 'tcp' || f.what === 'ipv6'}<label class={LB}>Hacia <input class={[IN, 'w-[13em]']} bind:value={f.dst} data-f-dst /></label>{/if}
      {#if f.what === 'tcp'}<label class={LB}>Puerto <input class={[IN, 'w-[4em]']} bind:value={f.port} data-f-port /></label>{/if}
      {#if f.what === 'icmp'}<label class={LB}>Tipo <select class="appearance-auto text-[14px] text-ink" bind:value={f.type} data-f-type><option value="">todos</option><option value="packet-too-big">packet-too-big</option><option value="echo-request">echo-request</option><option value="echo-reply">echo-reply</option><option value="nd-ns">nd-ns</option><option value="nd-na">nd-na</option></select></label>{/if}
      <button class="btn sm whitespace-nowrap" onclick={addAce} data-f-go>Añadir regla</button>
    </div>
  </section>

  <section class={SEC} data-guard>
    <h3 class={H3}>SW1: quién puede anunciarse como router</h3>
    <p class="m-0 text-[14px] text-ink-2">Con <b>RA Guard</b> en un puerto, el switch tira los RA que entren por ahí.</p>
    {#each PORTS as p (p.id)}
      <label class={CK}><input type="checkbox" checked={S.guard.includes(p.id)} onchange={(e) => run([`interface ${p.id}`, `${chk(e) ? '' : 'no '}ipv6 nd raguard`], 'sw1')} data-guard-p={p.id} /> <span><span class="font-mono text-[13.5px]">{p.id}</span> {p.to}</span></label>
    {/each}
  </section>

  <section class={SEC}>
    <h3 class={H3}>IPv4, al lado</h3>
    <label class={CK}><input type="checkbox" checked={S.v4} onchange={(e) => { const v = chk(e); edit((N) => (N.v4 = v)); gev.add(v ? 'v4-on' : 'v4-off'); G.last = null; }} data-v4-on /> El campus también tiene IPv4, con su DHCP, su DNS y su NAT</label>
  </section>

  {#if G.cmds.length}
    <section class={SEC} data-cmds>
      <h3 class={H3}>Lo último que has hecho, en la consola</h3>
      <pre class="m-0 rounded-lg bg-term-bg text-term-ink font-mono text-[13px] p-3 overflow-x-auto">{G.cmds.join('\n')}</pre>
    </section>
  {/if}
</div>
