<script lang="ts">
  import { G, gev, ana, sw, host, nameOf, setCh, setFast, setLb, setVlan, setShut, bounce, setBond, setSpeed, FLAG, BOND_TXT } from './store.svelte';
  import { HASHES, BOND_MODES, XHASHES, ifName, linkAt, far, endName, physUp, stpRole, type LLink, type ChMode, type Hash, type BondMode, type XHash, type Speed } from '../../engine/lacp';

  const A = $derived(ana());
  const TABS = $derived([...G.S.sw.map((s) => ({ id: s.id, name: s.name })), ...G.S.hosts.filter((h) => h.bond).map((h) => ({ id: h.id, name: h.name + ' (Linux)' }))]);
  $effect(() => {
    if (!TABS.some((t) => t.id === G.tab)) G.tab = TABS[0]?.id ?? '';
  });
  const S = $derived(sw(G.tab));
  const H = $derived(host(G.tab));
  function tab(id: string) {
    G.tab = id;
    gev.add('tab-' + id);
  }
  let mkMode = $state<ChMode>('active');
  const uplinks = $derived(S ? S.ports.filter((p) => {
    const l = linkAt(G.S, S.id, p.n);
    return l && G.S.sw.some((x) => x.id === far(l, S.id, p.n).dev);
  }).map((p) => p.n) : []);
  const blk = (l: LLink) => {
    const e = A.edges.find((x) => x.links.includes(l));
    return !!e && A.blocked.includes(e) && stpRole(A, e, S!.id) === 'alt';
  };
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle';
  const FC: Record<string, string> = { P: 'bg-ok text-on-color', I: 'bg-warn text-ink', s: 'bg-warn text-ink', D: 'bg-paper-3 text-mute', E: 'bg-bad text-on-color', '-': 'bg-paper-3 text-ink-2' };
  const vlanVal = (p: { vlan: number; trunk?: boolean }) => (p.trunk ? 'trunk' : String(p.vlan));
  function vlan(n: number, v: string) {
    setVlan(S!.id, [n], v === 'trunk' ? { trunk: true } : { trunk: false, vlan: +v });
  }
  function ch(n: number, v: string) {
    const p = S!.ports.find((x) => x.n === n)!;
    setCh(S!.id, [n], v === '' ? null : +v, p.mode ?? 'active');
  }
  const ifaces = $derived(H?.bond ? `auto bond0
iface bond0 inet manual
    bond-slaves ${H.bond.slaves.map((i) => H.nics[i].name).join(' ')}
    bond-miimon 100
    bond-mode ${H.bond.mode}${H.bond.mode === '802.3ad' || H.bond.mode === 'balance-xor' ? `\n    bond-xmit-hash-policy ${H.bond.hash}` : ''}${H.bond.mode === '802.3ad' ? `\n    bond-lacp-rate ${H.bond.fast ? 'fast' : 'slow'}` : ''}

auto vmbr0
iface vmbr0 inet static
    address ${H.ip}/24
    bridge-ports bond0` : '');
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Equipo">
    {#each TABS as t (t.id)}
      <button class={['border-[1.5px] rounded-lg py-1.5 px-3 text-[14px] font-semibold cursor-pointer', G.tab === t.id ? 'bg-ink text-paper border-ink' : 'bg-sheet border-line-2 text-ink-2']} role="tab" aria-selected={G.tab === t.id} onclick={() => tab(t.id)} data-tab={t.id}>{t.name}</button>
    {/each}
  </div>

  {#if S}
    <section class="flex flex-wrap gap-x-6 gap-y-3 items-end">
      <label class="grid gap-0.5 text-[13px] text-mute">Reparto (port-channel load-balance)
        <select class="appearance-auto font-mono text-[15px]" value={S.lb} onchange={(e) => setLb(S.id, (e.target as HTMLSelectElement).value as Hash)} data-lb>
          {#each HASHES as h (h)}<option value={h}>{h}</option>{/each}
        </select>
      </label>
      {#if uplinks.length}
        <div class="flex flex-wrap gap-2 items-end">
          <label class="grid gap-0.5 text-[13px] text-mute">Canal con {ifName(uplinks[0])} a {ifName(uplinks[uplinks.length - 1])}
            <select class="appearance-auto text-[15px]" bind:value={mkMode} data-mk-mode>
              <option value="active">LACP active</option><option value="passive">LACP passive</option><option value="on">on (estático, sin LACP)</option>
            </select>
          </label>
          <button class="btn sm" onclick={() => setCh(S.id, uplinks, 1, mkMode)} data-mk-po>Crear Po1</button>
          <button class="btn sm ghost" onclick={() => setCh(S.id, uplinks, null)} data-rm-po>Quitar el canal</button>
        </div>
      {/if}
    </section>
    <p class="m-0 text-[13.5px] text-ink-2 max-w-[60em]">El reparto decide qué datos del paquete entran en el <b>hash</b>. Con un servidor que manda a muchos PC, <code>src-mac</code> lo mete todo por un cable: el origen es siempre el mismo.</p>

    <section class="grid gap-1" data-ec-summary>
      {#each A.groups.filter((g) => g.dev === S.id) as g (g.ch)}
        <p class="m-0 font-mono text-[14px]"><b class={g.err ? 'text-bad-ink' : g.up ? 'text-ok-ink' : 'text-warn-ink'}>Po{g.ch}({g.err ? 'SD, err-disabled' : g.up ? 'SU' : 'SD'})</b> <span class="text-ink-2">{g.mode === 'on' ? 'sin LACP' : 'LACP'}</span> {#each g.members as n (n)}<span class="mr-2">{ifName(n)}({A.ports[`${S.id}:${n}`].flag === '-' ? 'D' : A.ports[`${S.id}:${n}`].flag === 'E' ? 'err' : A.ports[`${S.id}:${n}`].flag})</span>{/each}</p>
      {:else}
        <p class="m-0 text-[14px] text-mute">Este switch no tiene ningún canal.</p>
      {/each}
    </section>

    <section class="overflow-x-auto">
      <table class="w-full border-collapse text-[14px]" data-ports>
        <thead><tr><th class={TH}>Puerto</th><th class={TH}>Conectado a</th><th class={TH}>Cable</th><th class={TH}>Canal</th><th class={TH}>Modo</th><th class={TH}>LACP rápido</th><th class={TH}>VLAN</th><th class={TH}>Estado</th><th class={TH}></th></tr></thead>
        <tbody>
          {#each S.ports.filter((p) => linkAt(G.S, S.id, p.n) || p.ch) as p (p.n)}
            {@const k = `${S.id}:${p.n}`}
            {@const pi = A.ports[k]}
            {@const l = linkAt(G.S, S.id, p.n)}
            <tr class={G.port === k ? 'bg-acc-t' : ''} data-prow={p.n}>
              <td class={[TD, 'font-mono font-bold']}>{ifName(p.n)}</td>
              <td class={TD}>{#if l}{endName(G.S, far(l, S.id, p.n))}{#if !physUp(G.S, l)}<span class="text-bad-ink font-semibold"> (sin luz)</span>{/if}{:else}<span class="text-mute">sin cable</span>{/if}</td>
              <td class={TD}>{#if l}<select class="appearance-auto font-mono" value={l.speed} onchange={(e) => setSpeed(l.id, +(e.target as HTMLSelectElement).value as Speed)} aria-label={`Velocidad del cable de ${ifName(p.n)}`} data-speed={p.n}><option value={1000}>1 Gb/s</option><option value={100}>100 Mb/s</option></select>{/if}</td>
              <td class={TD}><select class="appearance-auto font-mono" value={p.ch ? String(p.ch) : ''} onchange={(e) => ch(p.n, (e.target as HTMLSelectElement).value)} aria-label={`Canal de ${ifName(p.n)}`} data-ch={p.n}><option value="">ninguno</option><option value="1">Po1</option><option value="2">Po2</option></select></td>
              <td class={TD}>{#if p.ch}<select class="appearance-auto" value={p.mode} onchange={(e) => setCh(S.id, [p.n], p.ch!, (e.target as HTMLSelectElement).value as ChMode)} aria-label={`Modo de ${ifName(p.n)}`} data-mode={p.n}><option value="active">active</option><option value="passive">passive</option><option value="on">on</option></select>{/if}</td>
              <td class={TD}>{#if p.ch && p.mode !== 'on'}<input type="checkbox" checked={!!p.fast} onchange={(e) => setFast(S.id, [p.n], (e.target as HTMLInputElement).checked)} aria-label={`lacp rate fast en ${ifName(p.n)}`} data-fast={p.n} />{/if}</td>
              <td class={TD}><select class="appearance-auto font-mono" value={vlanVal(p)} onchange={(e) => vlan(p.n, (e.target as HTMLSelectElement).value)} aria-label={`VLAN de ${ifName(p.n)}`} data-vlan={p.n}><option value="1">1</option><option value="20">20</option><option value="trunk">troncal</option></select></td>
              <td class={TD}>
                <span class="inline-flex gap-1.5 items-baseline">
                  <span class={['rounded-md px-1.5 py-0.5 text-[12.5px] font-bold whitespace-nowrap', pi.flag === '-' && l && blk(l) ? 'bg-warn text-ink' : FC[pi.flag]]}>{pi.flag === '-' ? (l && physUp(G.S, l) ? (blk(l) ? 'bloqueado por STP' : 'suelto') : 'sin uso') : FLAG[pi.flag][1]}</span>
                  {#if pi.why && pi.flag !== 'P'}<span class="text-[12.5px] text-ink-2">{pi.why}</span>{/if}
                </span>
              </td>
              <td class={TD}>
                {#if p.err}<button class="btn sm" onclick={() => bounce(S.id, [p.n])} data-recover={p.n}>Recuperar</button>
                {:else}<button class="btn sm ghost" onclick={() => setShut(S.id, [p.n], !p.shut)} data-shut={p.n}>{p.shut ? 'Encender' : 'Apagar'}</button>{/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="mt-2 mb-0 text-[13px] text-mute">Para entrar en un canal, los cables deben ir al <b class="text-ink-2">mismo vecino</b>, a la <b class="text-ink-2">misma velocidad</b> y con la <b class="text-ink-2">misma VLAN</b>. <b class="text-ink-2">active</b> pregunta, <b class="text-ink-2">passive</b> solo contesta, <b class="text-ink-2">on</b> no pregunta nada.</p>
    </section>
  {:else if H?.bond}
    {@const hi = A.hosts[H.id]}
    <section class="flex flex-wrap gap-x-6 gap-y-3 items-end">
      <label class="grid gap-0.5 text-[13px] text-mute">Modo del bond
        <select class="appearance-auto font-mono text-[15px]" value={H.bond.mode} onchange={(e) => setBond(H.id, { mode: (e.target as HTMLSelectElement).value as BondMode })} data-bond-mode>
          {#each BOND_MODES as m (m)}<option value={m}>{m}</option>{/each}
        </select>
      </label>
      <label class="grid gap-0.5 text-[13px] text-mute">Reparto (xmit_hash_policy)
        <select class="appearance-auto font-mono text-[15px]" value={H.bond.hash} onchange={(e) => setBond(H.id, { hash: (e.target as HTMLSelectElement).value as XHash })} data-bond-hash disabled={H.bond.mode !== '802.3ad' && H.bond.mode !== 'balance-xor'}>
          {#each XHASHES as x (x)}<option value={x}>{x}</option>{/each}
        </select>
      </label>
      <label class="flex gap-2 items-center text-[14px]"><input type="checkbox" checked={!!H.bond.fast} onchange={(e) => setBond(H.id, { fast: (e.target as HTMLInputElement).checked })} disabled={H.bond.mode !== '802.3ad'} data-bond-fast /> lacp_rate fast</label>
    </section>
    <p class="m-0 text-[14px] text-ink-2 max-w-[60em]">{BOND_TXT[H.bond.mode]}. Ahora: <b class={hi.flap ? 'text-bad-ink' : hi.agg ? 'text-ok-ink' : 'text-ink'}>{hi.why || 'sin cambios'}</b>.</p>
    <ul class="list-none m-0 p-0 grid gap-1" data-slaves>
      {#each H.nics as n, i (n.name)}
        {@const l = linkAt(G.S, H.id, i)}
        <li class="flex flex-wrap gap-x-3 items-baseline text-[14px]"><code class="font-bold">{n.name}</code><span class="text-ink-2">{l ? endName(G.S, far(l, H.id, i)) : 'sin cable'}</span><b class={hi.active.includes(i) ? 'text-ok-ink' : 'text-mute'}>{hi.active.includes(i) ? 'manda' : l && physUp(G.S, l) ? 'de reserva' : 'sin enlace'}</b></li>
      {/each}
    </ul>
    <div class="grid gap-1">
      <p class="m-0 text-[13px] text-mute">Así queda en Proxmox, en <code>/etc/network/interfaces</code>:</p>
      <pre class="m-0 bg-term-bg text-term-ink rounded-lg p-3 text-[13px] leading-snug overflow-x-auto" data-ifaces>{ifaces}</pre>
    </div>
    <p class="m-0 text-[13px] text-mute">Con <code>802.3ad</code> el switch tiene que tener esos dos puertos en un canal <b class="text-ink-2">LACP</b>; con <code>balance-rr</code> o <code>balance-xor</code>, en un canal <b class="text-ink-2">on</b>; <code>active-backup</code> funciona sin tocar el switch, pero solo usa una tarjeta.</p>
  {/if}
</div>
