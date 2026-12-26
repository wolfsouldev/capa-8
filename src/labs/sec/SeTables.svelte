<script lang="ts">
  import { G } from './store.svelte';
  import { arpGw, gwIp, HN, hostOf, MAC, macTable, PN, vlanOf, type HId, type PId } from '../../engine/sec';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2 min-w-0 content-start overflow-x-auto';
  const H3 = 'm-0 font-display text-[16px]';
  const TB = 'w-full text-[14px] border-collapse text-left [&_td]:py-1 [&_th]:py-1 [&_td]:pr-2.5 [&_th]:pr-2.5 max-sm:text-[13px]';
  const TH = 'text-[13px] text-mute [&_th]:font-normal';
  const TR = 'border-t border-line';
  const MO = 'font-mono text-[13px] max-sm:text-[12px]';
  const S = $derived(G.S);
  const flood = $derived(S.act.includes('flood'));
  const FAKE = ['02aa.17c3.9e01', '02aa.5b20.11f4', '02aa.9d47.c038', '02aa.e60b.72aa'];
  const x = $derived(hostOf(S, 'x').at as PId);
  const who = (m: string) => (m === MAC.r1 ? 'el router' : m === MAC.x ? 'el intruso' : (Object.keys(HN) as HId[]).filter((h) => MAC[h] === m).map((h) => HN[h])[0] ?? '');
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start text-[15px]">
  <section class={SEC} data-t-mac>
    <h3 class={H3}>Tabla de MAC {#if flood}<span class="text-bad-ink">llena: 32768 de 32768</span>{/if}</h3>
    <table class={TB}><thead class={TH}><tr><th>VLAN</th><th>MAC</th><th>Puerto</th><th>Quién</th></tr></thead><tbody>
      {#if flood}{#each FAKE as m (m)}<tr class={TR}><td>10</td><td class={MO}>{m}</td><td class={MO}>{PN[x]}</td><td class="text-bad-ink">nadie</td></tr>{/each}<tr class={TR}><td colspan="4" class="text-mute">y 32764 más, todas en {PN[x]}. No cabe nadie de verdad.</td></tr>
      {:else}{#each macTable(S) as r (r.mac)}<tr class={TR}><td>{r.vlan}</td><td class={MO}>{r.mac}</td><td class={[MO, r.mac === MAC.ana && r.port !== 'p1' && 'text-bad-ink font-bold']}>{PN[r.port]}</td><td>{r.who}</td></tr>{/each}{/if}
    </tbody></table>
  </section>
  <section class={SEC} data-t-bind>
    <h3 class={H3}>Tabla de DHCP snooping</h3>
    {#if S.bind.length}<table class={TB}><thead class={TH}><tr><th>MAC</th><th>Dirección</th><th>VLAN</th><th>Puerto</th></tr></thead><tbody>{#each S.bind as r (r.mac)}<tr class={TR}><td class={MO}>{r.mac}</td><td class={MO}>{r.ip}</td><td>{r.vlan}</td><td class={MO}>{PN[r.port]}</td></tr>{/each}</tbody></table>
    {:else}<p class="m-0 text-[14.5px] text-mute">{S.snoop.on ? 'Vacía. Solo se apunta a quien pide dirección con DHCP snooping ya encendido.' : 'Vacía: DHCP snooping está apagado.'}</p>{/if}
    <p class="m-0 text-[13.5px] text-mute">La impresora no sale: tiene la dirección puesta a mano. {S.src.length || S.acl.length ? 'Está apuntada aparte.' : ''}</p>
  </section>
  <section class={SEC} data-t-arp>
    <h3 class={H3}>Quién cree cada uno que es el router</h3>
    <table class={TB}><thead class={TH}><tr><th>Equipo</th><th>Puerta de enlace</th><th>MAC apuntada</th><th>Es</th></tr></thead><tbody>
      {#each ['ana', 'luis', 'eva'] as const as h (h)}{@const H = hostOf(S, h)}{@const m = arpGw(S, h)}<tr class={TR}><td>{HN[h]}</td><td class={MO}>{!H.ip ? 'ninguna' : H.gw === 'x' ? hostOf(S, 'x').ip : gwIp(vlanOf(S, H))}</td><td class={MO}>{H.ip ? m : ''}</td><td class={m === MAC.x ? 'text-bad-ink font-bold' : 'text-ok-ink'}>{H.ip ? who(m) : ''}</td></tr>{/each}
    </tbody></table>
  </section>
  <section class={SEC}>
    <h3 class={H3}>Registro del switch</h3>
    <pre class="m-0 rounded-lg bg-code-bg text-code-ink p-3 text-[12.5px] leading-[1.6] whitespace-pre-wrap [overflow-wrap:anywhere]" data-t-log>{S.logs.length ? S.logs.slice(-8).join('\n') : '(nada todavía)'}</pre>
  </section>
</div>
