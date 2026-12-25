<script lang="ts">
  // Lo que se toca en R1 y R2 desde los formularios: el filtro, el reenvío de puerto y las rutas.
  import { G, cfgRun } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { parseCidr, info } from '../../engine/ipv4';
  import type { Permit, RId } from '../../engine/vpn';
  import { ACLS, PFCMD, routeCmd } from '../../engine/vpnios';
  let { r, acls = [], pf = false, net0 = '', via0 = '' }: { r: RId; acls?: Permit[]; pf?: boolean; net0?: string; via0?: string } = $props();
  const R = $derived(G.S[r]);
  // svelte-ignore state_referenced_locally
  let net = $state(net0);
  // svelte-ignore state_referenced_locally
  let via = $state(via0);
  const run = (l: string[]) => {
    const e = cfgRun(l, r);
    if (e) toast(e, 'e');
  };
  const chk = (e: Event) => (e.currentTarget as HTMLInputElement).checked;
  function add() {
    const c = parseCidr(net.trim());
    if (!c) return toast('La red va con su máscara: 10.34.99.0/24.', 'e');
    if (!via.trim()) return toast('Falta por dónde se va a esa red.', 'e');
    run([`ip route ${c.ip} ${info(c.ip, c.prefix).mask} ${via.trim()}`]);
  }
  const CK = 'flex gap-2 items-start text-[14.5px] text-ink';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
</script>

{#if pf}<label class={CK}><input class="mt-1" type="checkbox" checked={R.pf} onchange={(e) => run([`${chk(e) ? '' : 'no '}${PFCMD}`])} data-pf /> <span>Pasar <code>udp 51820</code> al servidor VPN, <code>10.34.30.5</code></span></label>{/if}
{#if acls.length}
  <div class="grid gap-1.5" data-acl>
    <span class="text-[13px] text-mute">Qué deja entrar el filtro de Internet de R1{R.acl.on ? '' : ' (ahora mismo no está puesto)'}</span>
    {#each acls as p (p)}<label class={CK}><input class="mt-1" type="checkbox" checked={R.acl.permit.includes(p)} onchange={(e) => run(['ip access-list extended DE-FUERA', `${chk(e) ? '' : 'no '}${ACLS[p].cmd}`])} data-acl-p={p} /> <span>{ACLS[p].say}</span></label>{/each}
  </div>
{/if}
<div class="grid gap-1.5">
  <span class="text-[13px] text-mute">Rutas de {r.toUpperCase()}, además de la de por defecto</span>
  {#each R.routes as x (x.net + x.len)}
    <div class="flex gap-2 items-center"><code class="text-[13px] [overflow-wrap:anywhere]">{routeCmd(x)}</code><button class="flex-none w-7 h-7 rounded-md border border-line-2 bg-sheet cursor-pointer text-ink-2 hover:border-bad hover:text-bad-ink" aria-label={`Quitar la ruta a ${x.net}`} onclick={() => run(['no ' + routeCmd(x)])} data-rt-del={`${r}-${x.net}`}>✕</button></div>
  {/each}
  <div class="flex flex-wrap gap-2 items-end">
    <label class={LB}>Red <input class={[IN, 'w-[11.5em]']} bind:value={net} placeholder="10.35.10.0/24" spellcheck="false" data-rt-net={r} /></label>
    <label class={LB}>Por <input class={[IN, 'w-[8.5em]']} bind:value={via} placeholder="IP o Tunnel0" spellcheck="false" data-rt-via={r} /></label>
    <button class="btn sm whitespace-nowrap" onclick={add} data-rt-go={r}>Añadir ruta</button>
  </div>
</div>
