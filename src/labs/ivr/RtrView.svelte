<script lang="ts">
  import { G, gev, addSub, setIf, delSub, setFwd, setPower, addRule, delRule, moveRule, rulesOf, ruleTxt, trouble, ifLive, lanIfs, subs, physIfs, tone, planHint, VLANS, FW } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { addrTxt, type IRule } from '../../engine/ivr';
  import { GW } from './scene';

  const S = $derived(G.S);
  const r = $derived(S.r);
  const ro = $derived(S.edit === 'none');
  const TB: Record<string, string> = { a: 'bg-zone-a text-zone-a-ink border-zone-a-line', b: 'bg-zone-b text-zone-b-ink border-zone-b-line', c: 'bg-zone-c text-zone-c-ink border-zone-c-line', d: 'bg-zone-d text-zone-d-ink border-zone-d-line', e: 'bg-zone-e text-zone-e-ink border-zone-e-line', f: 'bg-zone-f text-zone-f-ink border-zone-f-line' };
  const tb = (v: number | null | undefined) => TB[tone(v) ?? ''] ?? 'bg-paper-2 text-ink-2 border-line';

  function tab(t: 'ifs' | 'rules' | 'sys') {
    G.rtab = t;
    gev.add('rtab-' + t);
  }

  // ---------- subinterfaces ----------
  let nTag = $state('');
  let nIp = $state('');
  let nP = $state('24');
  let nDesc = $state('');
  let touched = false;
  $effect(() => {
    const t = parseInt(nTag, 10);
    if (!touched && GW[t]) {
      nIp = GW[t];
      nP = String(VLANS.find((v) => v.id === t)?.prefix ?? 24);
    }
  });
  function newSub() {
    const t = parseInt(nTag, 10);
    const ip = nIp.trim();
    const e = addSub(t, ip, parseInt(nP, 10), nDesc.trim());
    if (e) return toast(e, 'e');
    const hint = ip ? planHint(t, ip) : '';
    toast(hint || `Creada eth0.${t}${ip ? ` con ${ip}/${nP}` : ''}. Las tramas con etiqueta ${t} irán a ella.`, hint ? 'e' : 'g');
    G.rIf = 'eth0.' + t;
    nTag = '';
    nIp = '';
    nDesc = '';
    touched = false;
  }
  const eIp = $state<Record<string, string>>({});
  const eP = $state<Record<string, string>>({});
  $effect(() => {
    for (const i of lanIfs()) {
      if (eIp[i.name] === undefined) eIp[i.name] = i.ip;
      if (eP[i.name] === undefined) eP[i.name] = String(i.prefix);
    }
  });
  function saveIf(name: string) {
    const i = r?.ifs.find((x) => x.name === name);
    const ip = (eIp[name] ?? '').trim();
    const e = setIf(name, { ip, prefix: parseInt(eP[name] ?? '24', 10) });
    if (e) return toast(e, 'e');
    const hint = i?.tag != null && ip ? planHint(i.tag, ip) : '';
    toast(hint || `${name}: ${ip || 'sin IP'}${ip ? '/' + eP[name] : ''}.`, hint ? 'e' : 'g');
  }

  // ---------- reglas ----------
  const ifs = $derived(lanIfs().filter((i) => i.ip));
  $effect(() => {
    if (!ifs.some((i) => i.name === G.rIf)) G.rIf = ifs[0]?.name ?? '';
  });
  const list = $derived(G.rIf ? rulesOf(S, G.rIf) : []);
  let act = $state<'pass' | 'block'>('block');
  let proto = $state<IRule['proto']>('any');
  let port = $state('');
  let src = $state('');
  let dst = $state('any');
  let other = $state('');
  let desc = $state('');
  let top = $state(true);
  // el origen sigue a la interfaz elegida: las reglas filtran lo que entra por ella
  let srcIf = '';
  $effect(() => {
    if (G.rIf && G.rIf !== srcIf) {
      srcIf = G.rIf;
      src = 'net:' + G.rIf;
    }
  });
  const ADDR = $derived([
    ['any', 'cualquiera'],
    ['fw', 'este firewall'],
    ...ifs.map((i) => ['net:' + i.name, addrTxt(S, 'net:' + i.name)]),
    ['!10.34.0.0/16', 'Internet (todo menos 10.34.0.0/16)'],
    ['otra', 'otra IP o red…'],
  ]);
  function newRule() {
    const d = dst === 'otra' ? other.trim() : dst;
    const e = addRule({ ifc: G.rIf, act, src, dst: d, proto, port: proto === 'tcp' && port ? parseInt(port, 10) : undefined, desc: desc.trim() }, top);
    if (e) return toast(e, 'e');
    toast(`Regla añadida ${top ? 'al principio' : 'al final'} de ${G.rIf}.`, 'g');
    desc = '';
  }
  function quick() {
    const e = addRule({ ifc: G.rIf, act: 'pass', src: 'net:' + G.rIf, dst: 'any', proto: 'any', desc: 'Permitir todo desde esta red' });
    if (e) toast(e, 'e');
  }
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const TAB = 'border-[1.5px] rounded-lg py-1.5 px-3 text-[14px] font-semibold cursor-pointer bg-sheet border-line-2 text-ink-2 aria-selected:bg-ink aria-selected:text-paper aria-selected:border-ink';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle';
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-4 content-start auto-rows-max">
  {#if !r}
    <p class="m-0 text-[15px] text-mute">En este escenario no hay router: {S.sw.l3 ? 'enruta el propio switch de capa 3 (mira el Panel del switch).' : 'cada VLAN está aislada.'}</p>
  {:else}
    <div class="flex flex-wrap gap-x-4 gap-y-2 items-center">
      <b class="text-[17px]">{r.name}</b>
      <div class="flex gap-1.5" role="tablist" aria-label="Partes del panel">
        <button class={TAB} role="tab" aria-selected={G.rtab === 'ifs'} onclick={() => tab('ifs')} data-rtab="ifs">Interfaces</button>
        <button class={TAB} role="tab" aria-selected={G.rtab === 'rules'} onclick={() => tab('rules')} data-rtab="rules">Reglas</button>
        <button class={TAB} role="tab" aria-selected={G.rtab === 'sys'} onclick={() => tab('sys')} data-rtab="sys">Sistema</button>
      </div>
    </div>

    {#if G.rtab === 'ifs'}
      <section class="grid gap-2" data-subs>
        <h3 class="text-[16px] m-0">Interfaces físicas</h3>
        {#each physIfs() as i (i.name)}
          <form class="flex flex-wrap gap-2 items-center text-[14px]" onsubmit={(e) => (e.preventDefault(), saveIf(i.name))}>
            <b class="font-mono">{i.name}</b><span class="text-mute">cable al puerto {i.port}</span>
            {#if !subs().length || i.ip}
              <input class={[IN, 'w-[9.5em]']} bind:value={eIp[i.name]} placeholder="sin IP" disabled={ro} aria-label={`IP de ${i.name}`} data-if-ip={i.name} />
              <span class="text-mute">/</span><input class={[IN, 'w-[3.5em]']} bind:value={eP[i.name]} disabled={ro} aria-label="Prefijo" />
              {#if !ro}<button class="btn sm">Guardar</button>{/if}
            {:else}<span class="text-ink-2">sin IP: solo lleva las subinterfaces</span>{/if}
          </form>
        {/each}

        <h3 class="text-[16px] mt-2 mb-0">Subinterfaces 802.1Q <span class="text-[13px] font-normal text-mute">(en OPNsense: Interfaces, Otros tipos, VLAN)</span></h3>
        {#if !subs().length}<p class="m-0 text-[14px] text-mute">Ninguna todavía. Crea una por VLAN: cada una recibe las tramas con su etiqueta.</p>{/if}
        {#each subs() as i (i.name)}
          {@const live = ifLive(i)}
          <form class={['grid gap-1 py-2 px-3 rounded-lg border-[1.5px]', live ? 'border-line bg-sheet' : 'border-bad bg-bad-t']} onsubmit={(e) => (e.preventDefault(), saveIf(i.name))} data-sub-row={i.tag}>
            <div class="flex flex-wrap gap-2 items-center text-[14px]">
              <b class={['font-mono rounded-md border px-2 py-0.5', tb(i.tag)]}>{i.name}</b>
              <span class="text-ink-2">etiqueta <b class="font-mono">{i.tag}</b>, padre {i.parent}{i.desc ? `, ${i.desc}` : ''}</span>
              <span class={['font-bold text-[13px]', live ? 'text-ok-ink' : 'text-bad-ink']}>{live ? 'llega a su VLAN' : 'aislada'}</span>
            </div>
            <div class="flex flex-wrap gap-2 items-center">
              <input class={[IN, 'w-[9.5em]']} bind:value={eIp[i.name]} placeholder={GW[i.tag!] ?? 'sin IP'} disabled={ro} aria-label={`IP de ${i.name}`} data-if-ip={i.name} />
              <span class="text-mute">/</span><input class={[IN, 'w-[3.5em]']} bind:value={eP[i.name]} disabled={ro} aria-label="Prefijo" data-if-p={i.name} />
              {#if !ro}
                <button class="btn sm" data-if-go={i.name}>Guardar</button>
                <button type="button" class="btn sm ghost" onclick={() => setIf(i.name, { up: !i.up })} data-if-up={i.name}>{i.up ? 'Apagar' : 'Encender'}</button>
                <button type="button" class="btn sm ghost" onclick={() => delSub(i.name)} aria-label={`Borrar ${i.name}`} data-sub-del={i.tag}>✕</button>
              {/if}
            </div>
            {#if !live}<p class="m-0 text-[13.5px] text-bad-ink">No llega a la VLAN {i.tag}: {trouble(i)}.</p>{/if}
          </form>
        {/each}
        {#if !ro}
          <form class="flex flex-wrap gap-2 items-end pt-2 border-t border-dashed border-line-2" onsubmit={(e) => (e.preventDefault(), newSub())} data-sub-new>
            <label class={LBL}>Padre<input class={[IN, 'w-[4.5em]']} value="eth0" disabled /></label>
            <label class={LBL}>Etiqueta (VLAN)<input class={[IN, 'w-[6em]']} bind:value={nTag} inputmode="numeric" placeholder="16" data-sub-tag /></label>
            <label class={LBL}>IP (gateway de la VLAN)<input class={[IN, 'w-[9.5em]']} bind:value={nIp} oninput={() => (touched = true)} placeholder="10.34.16.1" data-sub-ip /></label>
            <label class={LBL}>Prefijo<input class={[IN, 'w-[3.5em]']} bind:value={nP} data-sub-p /></label>
            <label class={LBL}>Descripción<input class={[IN, 'w-[8em]']} bind:value={nDesc} placeholder="Economía" /></label>
            <button class="btn sm acc" disabled={!nTag} data-sub-go>Crear subinterfaz</button>
          </form>
        {/if}
      </section>
    {:else if G.rtab === 'rules'}
      <section class="grid gap-2" data-rules>
        {#if !r.filter}
          <p class="m-0 text-[14.5px] text-ink-2">Este router Linux <b>no filtra</b>: reenvía todo lo que puede enrutar. Las reglas son cosa del firewall (OPNsense, o nftables en Linux).</p>
        {:else}
          <p class="m-0 text-[14px] text-ink-2">Las reglas van en la interfaz por la que <b>entra</b> el tráfico. Se miran de arriba abajo y <b>gana la primera</b> que coincide. Si no coincide ninguna, se <b>bloquea</b>. Las respuestas vuelven solas: el firewall recuerda cada conexión.</p>
          <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Interfaz">
            {#each ifs as i (i.name)}
              <button class={['border-[1.5px] rounded-lg py-1 px-2.5 text-[13.5px] font-mono font-bold cursor-pointer', G.rIf === i.name ? 'outline-2 outline-acc outline-offset-1' : '', tb(i.tag)]} role="tab" aria-selected={G.rIf === i.name} onclick={() => ((G.rIf = i.name), gev.add('rif-' + i.name))} data-rif={i.name}>{i.name}{i.tag != null ? '' : ` (${i.desc})`} <span class="font-body font-normal">({rulesOf(S, i.name).length})</span></button>
            {/each}
          </div>
          {#if G.rIf}
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-[14px]" data-rule-list>
                <thead><tr><th class={TH}>#</th><th class={TH}>Acción</th><th class={TH}>Qué</th><th class={TH}>Origen</th><th class={TH}>Destino</th><th class={TH}>Descripción</th><th class={TH}></th></tr></thead>
                <tbody>
                  {#each list as x, k (x.id)}
                    <tr class={G.verdict?.rule?.id === x.id ? 'bg-warn-t' : ''} data-rule={x.id}>
                      <td class={TD}>{k + 1}</td>
                      <td class={TD}><b class={x.act === 'pass' ? 'text-ok-ink' : 'text-bad-ink'}>{x.act === 'pass' ? 'Permitir' : 'Bloquear'}</b></td>
                      <td class={[TD, 'whitespace-nowrap']}>{x.proto === 'any' ? 'todo' : x.proto === 'icmp' ? 'ICMP' : `TCP ${x.port ?? ''}`}</td>
                      <td class={TD}>{addrTxt(S, x.src)}</td>
                      <td class={TD}>{addrTxt(S, x.dst)}</td>
                      <td class={[TD, 'text-ink-2']}>{x.desc || ruleTxt(S, x)}</td>
                      <td class={[TD, 'whitespace-nowrap']}>
                        {#if !ro}
                          <button class="btn sm ghost" disabled={k === 0} onclick={() => moveRule(x.id, -1)} aria-label="Subir" data-rule-up={x.id}>↑</button>
                          <button class="btn sm ghost" disabled={k === list.length - 1} onclick={() => moveRule(x.id, 1)} aria-label="Bajar" data-rule-down={x.id}>↓</button>
                          <button class="btn sm ghost" onclick={() => delRule(x.id)} aria-label="Borrar" data-rule-del={x.id}>✕</button>
                        {/if}
                      </td>
                    </tr>
                  {/each}
                  <tr><td class={[TD, 'text-mute']} colspan="7">Si nada coincide: <b class="text-bad-ink">bloquear</b> (regla por defecto)</td></tr>
                </tbody>
              </table>
            </div>
            {#if !ro}
              <form class="grid gap-2 pt-2 border-t border-dashed border-line-2" onsubmit={(e) => (e.preventDefault(), newRule())} data-rule-new>
                <div class="flex flex-wrap gap-2 items-end">
                  <label class={LBL}>Acción<select class="appearance-auto" bind:value={act} data-rule-act><option value="pass">Permitir</option><option value="block">Bloquear</option></select></label>
                  <label class={LBL}>Qué<select class="appearance-auto" bind:value={proto} data-rule-proto><option value="any">todo</option><option value="icmp">ICMP (ping)</option><option value="tcp">TCP</option></select></label>
                  {#if proto === 'tcp'}<label class={LBL}>Puerto<input class={[IN, 'w-[5em]']} bind:value={port} inputmode="numeric" placeholder="8006" data-rule-port /></label>{/if}
                  <label class={LBL}>Origen<select class="appearance-auto" bind:value={src} data-rule-src>{#each ADDR.filter((a) => a[0] !== 'otra' && a[0] !== 'fw' && !a[0].startsWith('!')) as [v, t] (v)}<option value={v}>{t}</option>{/each}</select></label>
                  <label class={LBL}>Destino<select class="appearance-auto" bind:value={dst} data-rule-dst>{#each ADDR as [v, t] (v)}<option value={v}>{t}</option>{/each}</select></label>
                  {#if dst === 'otra'}<label class={LBL}>IP o red<input class={[IN, 'w-[10em]']} bind:value={other} placeholder="10.34.9.50" data-rule-other /></label>{/if}
                </div>
                <div class="flex flex-wrap gap-2 items-end">
                  <label class={LBL}>Descripción<input class={[IN, 'w-[14em] font-body']} bind:value={desc} placeholder="Aulas no entra en Admin" data-rule-desc /></label>
                  <label class="flex gap-1.5 items-center text-[13.5px] text-ink-2"><input type="checkbox" bind:checked={top} data-rule-top />al principio</label>
                  <button class="btn sm acc" data-rule-go>Añadir regla</button>
                  <button type="button" class="btn sm" onclick={quick} data-rule-quick>Permitir todo desde esta red</button>
                </div>
              </form>
            {/if}
          {/if}
        {/if}
      </section>
    {:else}
      <section class="grid gap-3" data-sys>
        <label class="flex gap-2 items-center text-[15px] cursor-pointer">
          <input type="checkbox" checked={r.fwd} disabled={ro} onchange={(e) => setFwd((e.currentTarget as HTMLInputElement).checked)} data-fwd />
          <span><b>Reenviar paquetes</b> entre interfaces (en Linux, <code>net.ipv4.ip_forward = 1</code>)</span>
        </label>
        <label class="flex gap-2 items-center text-[15px] cursor-pointer">
          <input type="checkbox" checked={r.on} disabled={ro} onchange={(e) => setPower(FW, (e.currentTarget as HTMLInputElement).checked)} data-power />
          <span>Encendido</span>
        </label>
        <p class="m-0 text-[14px] text-mute">Sin reenvío, el router contesta a los ping que van a sus propias IP, pero no pasa nada de una VLAN a otra.</p>
      </section>
    {/if}
  {/if}
</div>
