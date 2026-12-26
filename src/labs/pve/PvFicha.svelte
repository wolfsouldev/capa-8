<script lang="ts">
  import { edit, G, gev, plug, rails, setNic, vname } from './store.svelte';
  import { moveVm } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { active, bondState, epsOf, link, NODES, nicSeg, PORTN, portOf, stuck, suspended, vlansOf, vm, vnetOf, web, zoneOf, loops, type NodeId } from '../../engine/pve';
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px] [overflow-wrap:anywhere]';
  const MO = 'm-0 font-mono text-[13.5px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0 content-start';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0 w-full';
  const DT = 'text-mute';
  const S = $derived(G.S);
  const id = $derived(G.sel ?? '');
  const m = $derived(id.startsWith('vm:') ? vm(S, id.slice(3)) : undefined);
  const n = $derived((/^pve\d/.exec(id)?.[0] ?? '') as NodeId | '');
  const d = $derived(id.split('/')[1] ?? '');
  const isNic = $derived(/^eno/.test(d));
  const br = $derived([...new Set([...NODES.flatMap((x) => rails(S, x)), ...(m ? m.nics.map((x) => x.br) : [])])]);
  const other = $derived<NodeId>(m?.node === 'pve1' ? 'pve2' : 'pve1');
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  const ABOUT: Record<string, string> = {
    pc: 'Tu portátil de administrador, en un puerto de acceso de la VLAN 99. Desde aquí se abre la web de Proxmox.',
    sw: 'El switch donde se enchufan los dos servidores. Solo ve etiquetas VLAN: no sabe que dentro hay máquinas.',
    r1: 'El router del campus. Tiene una dirección en cada VLAN (la .1) y pasa de una a otra. No deja ir del laboratorio a gestión.',
    inet: 'Lo de fuera.',
  };
  const NAME: Record<string, string> = { pc: 'Tu PC', sw: 'SW1', r1: 'R1', inet: 'Internet' };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if m}
    <h3 class={H3}>{m.name} <span class="font-mono font-normal text-[14px] text-mute">{m.id}</span></h3>
    {#each m.nics as x, i (i)}
      {@const g = nicSeg(S, m, i)}
      {@const e = epsOf(S, String(m.id))[i]}
      {@const vt = vnetOf(S, x.br)}
      {@const out = g.seg ? vlansOf(S, g.seg) : []}
      <div class="grid gap-2 rounded-xl border border-line-2 p-3" data-nic={i}>
        <b class="text-[14.5px]">Tarjeta net{i}</b>
        <div class="grid grid-cols-2 gap-2">
          <label class={LB}>Bridge <select class={SEL} value={x.br} onchange={(ev) => setNic(m.id, i, vnetOf(S, val(ev)) ? { br: val(ev), tag: 0 } : { br: val(ev) })} data-n-br={i}>{#each br as b (b)}<option value={b}>{b}</option>{/each}</select></label>
          {#if !vt}<label class={LB}>Etiqueta VLAN <input class={IN} inputmode="numeric" value={x.tag || ''} placeholder="ninguna" onchange={(ev) => setNic(m.id, i, { tag: Math.min(4094, Math.max(0, +val(ev) || 0)) })} autocomplete="off" data-n-tag={i} /></label>
          {:else}<p class="m-0 self-end text-[13px] text-mute">La etiqueta la pone la VNet.</p>{/if}
          <label class={LB}>Dirección <input class={IN} value={x.ip} onchange={(ev) => setNic(m.id, i, { ip: val(ev).trim() })} spellcheck="false" autocomplete="off" data-n-ip={i} /></label>
          <label class={LB}>Puerta <input class={IN} value={x.gw} placeholder="ninguna" onchange={(ev) => setNic(m.id, i, { gw: val(ev).trim() })} spellcheck="false" autocomplete="off" data-n-gw={i} /></label>
          <label class={LB}>MTU <select class={SEL} value={String(x.mtu)} onchange={(ev) => setNic(m.id, i, { mtu: +val(ev) })} data-n-mtu={i}><option>1500</option><option>1450</option></select></label>
          <label class="flex gap-2 items-center text-[14px] self-end pb-0.5"><input type="checkbox" checked={x.fw} onchange={(ev) => setNic(m.id, i, { fw: ev.currentTarget.checked })} data-n-fw={i} /> Cortafuegos</label>
        </div>
        <p class={['m-0 rounded-lg border-l-4 py-1.5 px-3 text-[14px]', !g.seg ? 'border-l-bad bg-bad-t text-bad-ink' : out.length ? 'border-l-ok bg-ok-t text-ok-ink' : 'border-l-warn bg-warn-t text-warn-ink']} data-nic-st={i}>{#if out.length}Sale a SW1 en la VLAN <b>{vname(out[0])}</b>.{:else}{@html stuck(S, e)}{/if}</p>
      </div>
    {/each}
    <div class="flex flex-wrap gap-2">
      <button class="btn sm whitespace-nowrap" onclick={() => { UI.view = 'lab'; moveVm(m.id, other); }} disabled={G.busy} data-migrate>Migrar a {other}</button>
      <button class="btn sm ghost whitespace-nowrap" onclick={() => { edit((N) => { const v = vm(N, m.id)!; v.on = !v.on; }); G.last = null; gev.add('vm-power'); }} data-vm-pow>{m.on ? 'Apagar' : 'Encender'}</button>
      {#if m.nics.length < 2}<button class="btn sm ghost whitespace-nowrap" onclick={() => { edit((N) => void vm(N, m.id)!.nics.push({ br: 'vmbr0', tag: 0, ip: '', gw: '', mtu: 1500, fw: false })); gev.add('nic-add'); }} data-nic-add>Otra tarjeta</button>
      {:else}<button class="btn sm ghost whitespace-nowrap" onclick={() => { edit((N) => void vm(N, m.id)!.nics.pop()); G.last = null; }} data-nic-del>Quitar net1</button>{/if}
    </div>
  {:else if n && !d}
    <h3 class={H3}>{n}</h3>
    <p class="m-0 text-ink-2">Un servidor con Proxmox VE. Su dirección es la de su web de administración, en el puerto 8006.</p>
    <dl class={DL}>
      {#each S.nodes[n].cur.filter((i) => i.ip) as i (i.n)}<dt class={DT}>{i.n}</dt><dd class={MO}>{i.ip}</dd>{:else}<dt class={DT}>Dirección</dt><dd class="m-0">ninguna</dd>{/each}
      <dt class={DT}>Su web</dt><dd class="m-0">{web(S, n) ? 'abre desde tu PC' : 'no abre'}</dd>
      <dt class={DT}>Máquinas</dt><dd class="m-0">{S.vms.filter((v) => v.node === n).map((v) => v.name).join(', ') || 'ninguna'}</dd>
    </dl>
    <div><button class="btn sm whitespace-nowrap" onclick={() => { G.node = n; UI.view = 'host'; }} data-go-host>Configurar su red</button></div>
  {:else if n && isNic}
    {@const p = portOf(n, d)}
    <h3 class={H3}><code>{d}</code> de {n}</h3>
    <p class="m-0 text-ink-2">Una tarjeta de red de verdad. Su cable va a <b>{PORTN[p]}</b> de SW1.</p>
    <p class="m-0 text-[14.5px]">{!link(S, n, d) ? 'No tiene enlace.' : suspended(S, p) ? 'SW1 ha suspendido su puerto: espera LACP y aquí no lo habla nadie.' : loops(S, n).length ? 'Hay dos cables al mismo bridge. SW1 ve volver sus propios avisos y bloquea uno: por eso no hay una tormenta.' : 'Tiene enlace.'}</p>
    <div class="flex flex-wrap gap-2"><button class="btn sm whitespace-nowrap" onclick={() => plug(p)}>{S.cab[p] ? 'Quitar el cable' : 'Poner el cable'}</button><button class="btn sm ghost whitespace-nowrap" onclick={() => (UI.view = 'sw')}>Ver su puerto</button></div>
  {:else if n && /^bond/.test(d) && S.nodes[n].cur.some((i) => i.n === d)}
    {@const b = bondState(S, n, d)}
    <h3 class={H3}><code>{d}</code> de {n}</h3>
    <p class="m-0 text-ink-2">{b.b.mode === '802.3ad' ? 'Las dos tarjetas a la vez, de acuerdo con el switch por LACP.' : 'Una tarjeta trabaja y la otra espera. El switch no tiene que saber nada.'}</p>
    <dl class={DL}><dt class={DT}>Tarjetas</dt><dd class={MO}>{b.b.ports.join(', ')}</dd><dt class={DT}>En uso</dt><dd class={MO}>{b.act.join(', ') || 'ninguna'}</dd>{#if b.b.mode === '802.3ad'}<dt class={DT}>LACP</dt><dd class="m-0">{b.lacp ? 'SW1 contesta' : 'SW1 no contesta: solo se usa una'}</dd>{/if}</dl>
    <div><button class="btn sm whitespace-nowrap" onclick={() => { G.node = n; UI.view = 'host'; }}>Configurar</button></div>
  {:else if n}
    {@const v = vnetOf(S, d)}
    {@const i = S.nodes[n].cur.find((q) => q.n === d)}
    <h3 class={H3}><code>{d}</code> en {n}</h3>
    {#if v}<p class="m-0 text-ink-2">Una <b>VNet</b> de SDN, en la zona <code>{v.zone}</code> ({zoneOf(S, v.zone)?.k}). La han creado los dos nodos a la vez al aplicar.</p>
      <div><button class="btn sm whitespace-nowrap" onclick={() => (UI.view = 'dc')}>Configurar SDN</button></div>
    {:else if i}<p class="m-0 text-ink-2">Un <b>bridge</b>: un switch hecho con software. {i.ports.length ? '' : 'No tiene tarjetas, así que lo que entra no sale de este servidor.'}</p>
      <dl class={DL}><dt class={DT}>Puertos</dt><dd class={MO}>{i.ports.join(', ') || 'ninguno'} {i.ports.map((x) => (active(S, n, x).length ? '' : '(sin enlace)')).join('')}</dd><dt class={DT}>VLAN aware</dt><dd class="m-0">{i.aware ? 'sí' : 'no'}</dd><dt class={DT}>Máquinas</dt><dd class="m-0">{S.vms.filter((q) => q.node === n && q.nics.some((x) => x.br === d)).map((q) => q.name).join(', ') || 'ninguna'}</dd></dl>
      <div><button class="btn sm whitespace-nowrap" onclick={() => { G.node = n; UI.view = 'host'; }}>Configurar</button></div>
    {:else}<p class="m-0 text-ink-2">Ya no existe.</p>{/if}
  {:else if NAME[id]}
    <h3 class={H3}>{NAME[id]}</h3>
    <p class="m-0 text-ink-2">{ABOUT[id]}</p>
    {#if id === 'sw'}<div><button class="btn sm whitespace-nowrap" onclick={() => (UI.view = 'sw')}>Configurar puertos</button></div>{/if}
  {:else}
    <p class="m-0 text-ink-2">Pulsa una máquina, una tarjeta, un bridge o un nodo del mapa para ver su ficha.</p>
  {/if}
</div>
