<script lang="ts">
  import { edit, editSdn, G, gev, pushSdn, sdnOf } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { lintSdn, NIP, vm, type Rule, type Svc, type Vnet, type Zone } from '../../engine/pve';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const BOX = 'm-0 rounded-lg border border-line-2 bg-sheet-2 p-2.5 grid gap-2 min-w-0';
  const H3 = 'm-0 font-display text-[16px]';
  const H4 = 'm-0 font-display text-[14.5px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0 content-start';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0 w-full';
  const CK = 'flex gap-2 items-center text-[14.5px]';
  const s = $derived(sdnOf());
  const pend = $derived(!!G.S.sdnNu);
  const errs = $derived(pend ? lintSdn(s) : []);
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  const zk = (v: Vnet) => s.zones.find((z) => z.id === v.zone)?.k;
  const free = (b: string, l: { id: string }[]) => (l.some((x) => x.id === b) ? [2, 3, 4, 5].map((i) => b + i).find((x) => !l.some((y) => y.id === x))! : b);
  const zone = (i: number, o: Partial<Zone>) => editSdn((q) => { const was = q.zones[i].id; Object.assign(q.zones[i], o); if (o.id !== undefined) for (const v of q.vnets) if (v.zone === was) v.zone = o.id; });
  const vnet = (i: number, o: Partial<Vnet>) => editSdn((q) => void Object.assign(q.vnets[i], o));
  function newZone() {
    editSdn((q) => void q.zones.push({ id: free('zona1', q.zones), k: 'vlan', bridge: 'vmbr0', peers: `${NIP.pve1}, ${NIP.pve2}` }));
    gev.add('zone-add');
  }
  function newVnet() {
    editSdn((q) => void q.vnets.push({ id: free('vnet1', q.vnets), zone: q.zones[0]?.id ?? '', tag: 0, cidr: '', gw: '', snat: false }));
    gev.add('vnet-add');
  }
  function push() {
    const e = pushSdn();
    if (e.length) toast(e[0], 'e');
    else toast('SDN aplicado en los dos nodos.', 'g');
  }
  const KN = { vlan: 'VLAN: una etiqueta sobre un bridge', vxlan: 'VXLAN: un túnel entre nodos', simple: 'Simple: solo dentro de cada nodo' };
  const fw = (f: (x: typeof G.S.fw) => void) => { edit((N) => f(N.fw)); G.last = null; gev.add('fw'); };
  const vf = (id: number, f: (x: { on: boolean; rules: Rule[] }) => void) => fw((x) => f((x.vms[id] ??= { on: false, rules: [] })));
  const SV: [Svc | 'any', string][] = [['any', 'todo'], ['ping', 'ping'], ['ssh', 'ssh (22)'], ['http', 'web (80)'], ['sql', 'base de datos (3306)']];
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center justify-between"><h3 class={H3}>SDN: redes para todo el clúster</h3>
      <div class="flex flex-wrap gap-1.5"><button class="btn sm ghost whitespace-nowrap" onclick={newZone} data-zone-add>+ Zona</button><button class="btn sm ghost whitespace-nowrap" onclick={newVnet} disabled={!s.zones.length} data-vnet-add>+ VNet</button></div>
    </div>
    <p class="m-0 text-[14px] text-mute">Una <b>zona</b> dice cómo viajan los datos. Una <b>VNet</b> es una red dentro de esa zona, y aparece como un bridge en los dos nodos.</p>
    {#each s.zones as z, i (i)}
      <div class={BOX} data-zone={i}>
        <div class="flex gap-2 items-center justify-between"><h4 class={H4}>Zona</h4><button class="btn sm ghost whitespace-nowrap" onclick={() => editSdn((q) => void q.zones.splice(i, 1))} aria-label={`Quitar la zona ${z.id}`} data-zone-del={i}>Quitar</button></div>
        <div class="grid grid-cols-3 max-sm:grid-cols-1 gap-2">
          <label class={LB}>Nombre <input class={IN} value={z.id} onchange={(e) => zone(i, { id: val(e).trim() })} maxlength="12" spellcheck="false" autocomplete="off" data-z-id={i} /></label>
          <label class={LB}>Tipo <select class={SEL} value={z.k} onchange={(e) => { zone(i, { k: val(e) as Zone['k'] }); gev.add('zone-' + val(e)); }} data-z-k={i}>{#each Object.entries(KN) as [k, t] (k)}<option value={k}>{t}</option>{/each}</select></label>
          {#if z.k === 'vlan'}<label class={LB}>Bridge <input class={IN} value={z.bridge} onchange={(e) => zone(i, { bridge: val(e).trim() })} spellcheck="false" autocomplete="off" data-z-br={i} /></label>
          {:else if z.k === 'vxlan'}<label class={LB}>Direcciones de los nodos <input class={IN} value={z.peers} onchange={(e) => zone(i, { peers: val(e) })} spellcheck="false" autocomplete="off" data-z-peers={i} /></label>{/if}
        </div>
      </div>
    {/each}
    {#each s.vnets as v, i (i)}
      {@const k = zk(v)}
      <div class={BOX} data-vnet={i}>
        <div class="flex gap-2 items-center justify-between"><h4 class={H4}>VNet</h4><button class="btn sm ghost whitespace-nowrap" onclick={() => editSdn((q) => void q.vnets.splice(i, 1))} aria-label={`Quitar la VNet ${v.id}`} data-vnet-del={i}>Quitar</button></div>
        <div class="grid grid-cols-3 max-sm:grid-cols-2 gap-2">
          <label class={LB}>Nombre <input class={IN} value={v.id} onchange={(e) => vnet(i, { id: val(e).trim() })} maxlength="12" spellcheck="false" autocomplete="off" data-v-id={i} /></label>
          <label class={LB}>Zona <select class={SEL} value={v.zone} onchange={(e) => vnet(i, { zone: val(e) })} data-v-zone={i}><option value="">ninguna</option>{#each s.zones as z (z.id)}<option value={z.id}>{z.id}</option>{/each}</select></label>
          {#if k !== 'simple'}<label class={LB}>{k === 'vxlan' ? 'Número VXLAN' : 'Etiqueta VLAN'} <input class={IN} inputmode="numeric" value={v.tag || ''} onchange={(e) => vnet(i, { tag: +val(e) || 0 })} autocomplete="off" data-v-tag={i} /></label>
          {:else}
            <label class={LB}>Subred <input class={IN} value={v.cidr} onchange={(e) => vnet(i, { cidr: val(e).trim() })} placeholder="10.50.0.0/24" spellcheck="false" autocomplete="off" data-v-cidr={i} /></label>
            <label class={LB}>Puerta de enlace <input class={IN} value={v.gw} onchange={(e) => vnet(i, { gw: val(e).trim() })} placeholder="10.50.0.1" spellcheck="false" autocomplete="off" data-v-gw={i} /></label>
            <label class={[CK, 'self-end pb-1']}><input type="checkbox" checked={v.snat} onchange={(e) => vnet(i, { snat: e.currentTarget.checked })} data-v-snat={i} /> SNAT</label>
          {/if}
        </div>
      </div>
    {/each}
    {#if pend}
      <div class="rounded-lg border-2 border-warn bg-warn-t p-2.5 grid gap-2">
        {#each errs as e (e)}<p class="m-0 text-[14px] text-bad-ink">{e}</p>{:else}<p class="m-0 text-[14px]">Hay cambios sin aplicar. Los nodos aún no saben nada.</p>{/each}
        <div class="flex flex-wrap gap-2"><button class="btn sm whitespace-nowrap" onclick={push} disabled={errs.length > 0} data-sdn-apply>Aplicar</button><button class="btn sm ghost whitespace-nowrap" onclick={() => edit((N) => (N.sdnNu = null))}>Descartar</button></div>
      </div>
    {/if}
  </section>

  <section class={SEC}>
    <h3 class={H3}>Cortafuegos</h3>
    <label class={CK}><input type="checkbox" checked={G.S.fw.dc} onchange={(e) => { const on = e.currentTarget.checked; fw((x) => (x.dc = on)); gev.add('fw-dc'); }} data-fw-dc /> Encendido en el <b>centro de datos</b></label>
    {#each G.S.vms as m (m.id)}
      {@const f = G.S.fw.vms[m.id] ?? { on: false, rules: [] }}
      {@const on = G.S.fw.dc && f.on && m.nics.every((x) => x.fw)}
      <div class={BOX} data-fw-vm={m.id}>
        <div class="flex flex-wrap gap-x-4 gap-y-1.5 items-center">
          <h4 class={[H4, 'min-w-16']}>{m.name} <span class="font-mono font-normal text-mute text-[13px]">{m.id}</span></h4>
          <label class={CK}><input type="checkbox" checked={f.on} onchange={(e) => { const v = e.currentTarget.checked; vf(m.id, (x) => (x.on = v)); }} data-fw-on={m.id} /> En la máquina</label>
          <label class={CK}><input type="checkbox" checked={m.nics.every((x) => x.fw)} onchange={(e) => { const v = e.currentTarget.checked; edit((N) => vm(N, m.id)!.nics.forEach((x) => (x.fw = v))); G.last = null; }} data-fw-nic={m.id} /> En su tarjeta</label>
          <span class={['rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold whitespace-nowrap', on ? 'bg-ok-t border-ok text-ok-ink' : 'bg-paper-2 border-line-2 text-ink-2']} data-fw-st={on ? 1 : 0}>{on ? 'filtra' : 'no filtra'}</span>
          <button class="btn sm ghost whitespace-nowrap" onclick={() => { vf(m.id, (x) => void x.rules.push({ src: '', svc: 'http', act: 'ACCEPT' })); gev.add('rule-add'); }} data-rule-add={m.id}>+ Regla</button>
        </div>
        {#each f.rules as r, i (i)}
          <div class="grid grid-cols-[auto_1fr_1fr_auto] max-sm:grid-cols-2 gap-2 items-end" data-rule={`${m.id}-${i}`}>
            <label class={LB}>Acción <select class={SEL} value={r.act} onchange={(e) => vf(m.id, (x) => (x.rules[i].act = val(e) as Rule['act']))}><option>ACCEPT</option><option>DROP</option></select></label>
            <label class={LB}>Desde <input class={IN} value={r.src} onchange={(e) => vf(m.id, (x) => (x.rules[i].src = val(e).trim()))} placeholder="cualquiera" spellcheck="false" autocomplete="off" data-r-src={`${m.id}-${i}`} /></label>
            <label class={LB}>A <select class={SEL} value={r.svc} onchange={(e) => vf(m.id, (x) => (x.rules[i].svc = val(e) as Rule['svc']))} data-r-svc={`${m.id}-${i}`}>{#each SV as [k, t] (k)}<option value={k}>{t}</option>{/each}</select></label>
            <button class="btn sm ghost whitespace-nowrap" onclick={() => vf(m.id, (x) => void x.rules.splice(i, 1))} aria-label={`Quitar la regla ${i + 1} de ${m.name}`}>Quitar</button>
          </div>
        {/each}
      </div>
    {/each}
    <p class="m-0 text-[14px] text-mute">Filtra solo si están los tres: centro de datos, máquina y tarjeta. Lo que entra y no cuadra con ninguna regla se tira.</p>
  </section>
</div>
