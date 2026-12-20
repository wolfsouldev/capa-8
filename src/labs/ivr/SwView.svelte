<script lang="ts">
  import { G, gev, addVlan, delVlan, setPort, setSvi, delSvi, setRouting, physIfs, tone, sviLive, planHint, VLANS } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { vexists } from '../../engine/ivr';
  import { GW } from './scene';

  const S = $derived(G.S);
  const ro = $derived(S.edit === 'none');
  const devOf = (n: number) => S.hosts.find((h) => h.port === n)?.name ?? (S.r && physIfs().find((i) => i.port === n) ? `${S.r.name} (${physIfs().find((i) => i.port === n)!.name})` : '');
  const allV = $derived([1, ...S.vlans.map((v) => v.id)]);
  const TB: Record<string, string> = { a: 'bg-zone-a text-zone-a-ink border-zone-a-line', b: 'bg-zone-b text-zone-b-ink border-zone-b-line', c: 'bg-zone-c text-zone-c-ink border-zone-c-line', d: 'bg-zone-d text-zone-d-ink border-zone-d-line', e: 'bg-zone-e text-zone-e-ink border-zone-e-line', f: 'bg-zone-f text-zone-f-ink border-zone-f-line' };
  const tb = (v: number) => TB[tone(v) ?? ''] ?? 'bg-paper-2 text-ink-2 border-line';

  let nId = $state('');
  let nName = $state('');
  function newVlan() {
    const e = addVlan(parseInt(nId, 10), nName);
    if (e) return toast(e, 'e');
    toast(`VLAN ${nId} creada. Ahora mete puertos en ella.`, 'g');
    nId = '';
    nName = '';
  }
  function dropVlan(id: number) {
    const used = S.sw.ports.filter((p) => (p.mode === 'access' && p.vlan === id) || (p.mode === 'trunk' && p.allowed.includes(id)));
    delVlan(id);
    if (used.length) toast(`Borrada. Los puertos ${used.map((p) => p.n).join(', ')} se quedan apuntando a una VLAN que ya no existe: no pasan tráfico.`, 'e');
  }
  const set = (n: number, patch: Parameters<typeof setPort>[1]) => {
    const e = setPort(n, patch);
    if (e) toast(e, 'e');
  };
  function toggleAllow(n: number, v: number, on: boolean) {
    const p = S.sw.ports.find((x) => x.n === n)!;
    set(n, { allowed: on ? [...p.allowed, v] : p.allowed.filter((x) => x !== v) });
  }
  function mode(n: number, m: 'access' | 'trunk') {
    const p = S.sw.ports.find((x) => x.n === n)!;
    set(n, { mode: m, allowed: m === 'trunk' && !p.allowed.length ? S.vlans.map((v) => v.id) : p.allowed });
  }

  // ---------- SVI ----------
  const sviIp = $state<Record<number, string>>({});
  const sviP = $state<Record<number, string>>({});
  $effect(() => {
    for (const s of S.sw.svis) {
      if (sviIp[s.vlan] === undefined) sviIp[s.vlan] = s.ip;
      if (sviP[s.vlan] === undefined) sviP[s.vlan] = String(s.prefix);
    }
  });
  let nSvi = $state('');
  function saveSvi(v: number) {
    const ip = (sviIp[v] ?? '').trim();
    const e = setSvi(v, { ip, prefix: parseInt(sviP[v] ?? '24', 10), up: true });
    if (e) return toast(e, 'e');
    const hint = planHint(v, ip);
    toast(hint || `Vlan${v}: ${ip}/${sviP[v]}, encendida.`, hint ? 'e' : 'g');
  }
  function newSvi() {
    const v = parseInt(nSvi, 10);
    if (!v) return;
    const e = setSvi(v, {});
    if (e) return toast(e, 'e');
    sviIp[v] = GW[v] ?? '';
    sviP[v] = String(VLANS.find((x) => x.id === v)?.prefix ?? 24);
    nSvi = '';
  }
  const H2 = 'text-[17px] m-0 mb-2';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle';
  const INP = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-5 content-start auto-rows-max">
  <section class="grid gap-2" data-vlans>
    <h3 class={H2}>VLAN del switch <span class="text-[13.5px] font-normal text-mute">(la 1 existe siempre)</span></h3>
    <div class="flex flex-wrap gap-2">
      {#each S.vlans as v (v.id)}
        <span class={['inline-flex gap-2 items-center rounded-lg border-[1.5px] py-1 pl-2.5 pr-1.5 text-[14px]', tb(v.id)]}>
          <b>{v.id}</b>{v.name}
          {#if !ro}<button class="btn sm ghost" onclick={() => dropVlan(v.id)} aria-label={`Borrar la VLAN ${v.id}`} data-vlan-del={v.id}>✕</button>{/if}
        </span>
      {/each}
    </div>
    {#if !ro}
      <form class="flex flex-wrap gap-2 items-end" onsubmit={(e) => (e.preventDefault(), newVlan())}>
        <label class="grid gap-0.5 text-[13px] text-mute">Número<input class={[INP, 'w-[6em]']} bind:value={nId} inputmode="numeric" placeholder="120" data-new-vlan-id /></label>
        <label class="grid gap-0.5 text-[13px] text-mute">Nombre<input class={[INP, 'w-[10em]']} bind:value={nName} placeholder="Aulas" data-new-vlan-name /></label>
        <button class="btn sm" data-new-vlan>Crear VLAN</button>
      </form>
    {/if}
  </section>

  <section class="grid gap-2">
    <h3 class={H2}>Puertos</h3>
    <p class="m-0 text-[14px] text-ink-2"><b>Acceso</b>: una VLAN, sin etiqueta (para un PC). <b>Troncal</b>: varias VLAN con etiqueta 802.1Q, más la <b>nativa</b>, que va sin etiqueta (para el router u otro switch).</p>
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-[14px]" data-ports>
        <thead><tr><th class={TH}>Puerto</th><th class={TH}>Conectado</th><th class={TH}>Modo</th><th class={TH}>VLAN</th></tr></thead>
        <tbody>
          {#each S.sw.ports as p (p.n)}
            <tr class={G.port === p.n ? 'bg-acc-t' : ''} data-port-row={p.n}>
              <td class={TD}><b class="font-mono">{p.n}</b></td>
              <td class={[TD, 'text-ink-2 whitespace-nowrap']}>{devOf(p.n) || '—'}</td>
              <td class={TD}>
                <select class="appearance-auto" value={p.mode} disabled={ro} onchange={(e) => mode(p.n, (e.currentTarget as HTMLSelectElement).value as 'access' | 'trunk')} data-pmode={p.n} aria-label={`Modo del puerto ${p.n}`}>
                  <option value="access">Acceso</option><option value="trunk">Troncal</option>
                </select>
              </td>
              <td class={TD}>
                {#if p.mode === 'access'}
                  <span class="inline-flex gap-2 items-center">
                    <select class="appearance-auto" value={String(p.vlan)} disabled={ro} onchange={(e) => set(p.n, { vlan: +(e.currentTarget as HTMLSelectElement).value })} data-pvlan={p.n} aria-label={`VLAN del puerto ${p.n}`}>
                      {#each allV as v (v)}<option value={String(v)}>{v}{v === 1 ? ' (default)' : ' ' + (S.vlans.find((x) => x.id === v)?.name ?? '')}</option>{/each}
                      {#if !vexists(S, p.vlan)}<option value={String(p.vlan)}>{p.vlan} (no existe)</option>{/if}
                    </select>
                    {#if !vexists(S, p.vlan)}<span class="text-[12.5px] text-bad-ink font-bold">inactivo</span>{/if}
                  </span>
                {:else}
                  <div class="flex flex-wrap gap-x-3 gap-y-1 items-center">
                    <span class="text-[12.5px] text-mute">Con etiqueta:</span>
                    {#each S.vlans as v (v.id)}
                      <label class={['inline-flex gap-1 items-center rounded-md border px-1.5 text-[13px] cursor-pointer', tb(v.id)]}>
                        <input type="checkbox" checked={p.allowed.includes(v.id)} disabled={ro} onchange={(e) => toggleAllow(p.n, v.id, (e.currentTarget as HTMLInputElement).checked)} data-allow={`${p.n}-${v.id}`} />{v.id}
                      </label>
                    {/each}
                    <label class="inline-flex gap-1 items-center text-[13px] text-mute">nativa
                      <select class="appearance-auto" value={String(p.native)} disabled={ro} onchange={(e) => set(p.n, { native: +(e.currentTarget as HTMLSelectElement).value })} data-native={p.n} aria-label={`VLAN nativa del puerto ${p.n}`}>
                        {#each allV as v (v)}<option value={String(v)}>{v}</option>{/each}
                      </select>
                    </label>
                  </div>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="grid gap-2" data-l3>
    <h3 class={H2}>Capa 3</h3>
    {#if !S.sw.l3}
      <p class="m-0 text-[14px] text-mute">Este switch es de capa 2: separa VLAN, pero no enruta entre ellas. Para eso está el router.</p>
    {:else}
      <label class="flex gap-2 items-center text-[14.5px] cursor-pointer">
        <input type="checkbox" checked={S.sw.routing} disabled={ro} onchange={(e) => setRouting((e.currentTarget as HTMLInputElement).checked)} data-routing />
        <span><b>ip routing</b>: enruta entre sus interfaces de VLAN</span>
      </label>
      <p class="m-0 text-[14px] text-ink-2">Cada <b>SVI</b> (interfaz de VLAN) es la «pata» del switch en una VLAN. Su IP es el gateway de esa VLAN.</p>
      <div class="grid gap-1.5">
        {#each S.sw.svis as s (s.vlan)}
          <form class="flex flex-wrap gap-2 items-center" onsubmit={(e) => (e.preventDefault(), saveSvi(s.vlan))} data-svi-row={s.vlan}>
            <b class={['font-mono text-[14px] rounded-md border px-2 py-0.5', tb(s.vlan)]}>Vlan{s.vlan}</b>
            <input class={[INP, 'w-[9.5em]']} bind:value={sviIp[s.vlan]} placeholder={GW[s.vlan] ?? '10.34.30.1'} disabled={ro} aria-label={`IP de la Vlan${s.vlan}`} data-svi-ip={s.vlan} />
            <span class="text-mute">/</span><input class={[INP, 'w-[3.5em]']} bind:value={sviP[s.vlan]} disabled={ro} aria-label="Prefijo" data-svi-p={s.vlan} />
            {#if !ro}<button class="btn sm" data-svi-go={s.vlan}>Guardar</button>
              <button type="button" class="btn sm ghost" onclick={() => setSvi(s.vlan, { up: !s.up })} data-svi-up={s.vlan}>{s.up ? 'Apagar' : 'Encender'}</button>
              <button type="button" class="btn sm ghost" onclick={() => delSvi(s.vlan)} aria-label={`Borrar la Vlan${s.vlan}`}>✕</button>{/if}
            <span class={['text-[13px] font-bold', sviLive(s.vlan) ? 'text-ok-ink' : 'text-bad-ink']}>{sviLive(s.vlan) ? 'activa' : s.up ? 'sin VLAN' : 'apagada'}</span>
          </form>
        {/each}
      </div>
      {#if !ro}
        <form class="flex flex-wrap gap-2 items-end" onsubmit={(e) => (e.preventDefault(), newSvi())}>
          <label class="grid gap-0.5 text-[13px] text-mute">Nueva SVI para la VLAN
            <select class="appearance-auto" bind:value={nSvi} data-new-svi>
              <option value="">elige…</option>
              {#each S.vlans.filter((v) => !S.sw.svis.some((s) => s.vlan === v.id)) as v (v.id)}<option value={String(v.id)}>{v.id} {v.name}</option>{/each}
            </select>
          </label>
          <button class="btn sm" disabled={!nSvi} data-new-svi-go>Crear</button>
        </form>
      {/if}
    {/if}
    {#if !ro && S.edit === 'all'}
      <label class="flex gap-2 items-center text-[13.5px] text-mute cursor-pointer">
        <input type="checkbox" checked={S.sw.l3} onchange={(e) => ((S.sw.l3 = (e.currentTarget as HTMLInputElement).checked), gev.add(S.sw.l3 ? 'l3-on' : 'l3-off'))} data-l3-toggle />
        Es un switch de capa 3
      </label>
    {/if}
  </section>
</div>
