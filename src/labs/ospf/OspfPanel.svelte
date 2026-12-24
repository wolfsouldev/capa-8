<script lang="ts">
  import { G, K, gev, cfgRun, RS } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { areaOf, costOf, helloOf, deadOf, isPassive, netFor, ifUp, roleOf, speaks, longIf, type OIf } from '../../engine/ospf';
  import { maskStr } from '../../engine/rt';

  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const NUM = 'leading-[inherit] font-mono text-[13.5px] py-0.5 px-1.5 rounded-md border-[1.5px] border-field bg-sheet text-ink w-[4.2em]';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3 min-w-0';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle text-[13.5px]';
  const ICON = 'w-7 h-7 grid place-items-center rounded-md border border-line bg-sheet text-[13px] cursor-pointer hover:border-ink-2';
  const SEL = 'appearance-auto text-[14px] text-ink';
  const H3 = 'm-0 font-display text-[17px]';

  $effect(() => {
    gev.add('view-panel');
  });
  const k = $derived(K());
  const r = $derived(k.N.R.find((x) => x.id === G.r)!);
  const p = $derived(r.p);
  const err = (e: string | null) => {
    if (e) toast(e, 'e');
    return !!e;
  };
  function proc(lines: string[]) {
    const e = cfgRun(r.id, [`router ospf ${p?.pid ?? 1}`, ...lines]);
    err(e);
    return !e;
  }
  const iface = (i: OIf, l: string) => err(cfgRun(r.id, [`interface ${i.name}`, l]));
  function pick(id: string) {
    G.r = id;
    gev.add('panel-' + id);
  }
  let rid = $state('');
  let nw = $state({ ip: '10.34.0.0', wc: '0.0.255.255', area: '0' });
  let rg = $state({ area: '1', ip: '10.34.60.0', mask: '255.255.254.0' });
  $effect(() => {
    rid = k.N.R.find((x) => x.id === G.r)?.p?.rid ?? '';
  });
  function setRid() {
    const v = rid.trim();
    if (!proc([v ? `router-id ${v}` : 'no router-id'])) return;
    if (v && G.S.R.find((x) => x.id === r.id)!.p!.ridNow !== v) toast('Guardado, pero ya tiene vecinos: no lo usará hasta que reinicies el proceso.', 'e');
  }
  function refAll(v: string) {
    for (const id of RS) if (G.S.R.find((x) => x.id === id)!.p) err(cfgRun(id, ['router ospf 1', `auto-cost reference-bandwidth ${v}`]));
    gev.add('ref-all');
  }
  function num(i: OIf, key: 'cost' | 'priority' | 'hello-interval', v: string) {
    iface(i, v.trim() ? `ip ospf ${key} ${v.trim()}` : `no ip ospf ${key}`);
  }
  function area(i: OIf, v: string) {
    if (v.trim()) return iface(i, `ip ospf ${p!.pid} area ${v.trim()}`);
    if (i.area !== undefined) return iface(i, `no ip ospf ${p!.pid} area ${i.area}`);
    const n = netFor(r, i);
    if (n) toast(`Esa interfaz entra por «network ${n.ip} ${n.wc} area ${n.area}»: quítalo arriba.`, 'e');
  }
  const rows = $derived(k.rib[r.id].filter((e) => e.code !== 'L'));
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  const chk = (e: Event) => (e.currentTarget as HTMLInputElement).checked;
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-3 auto-rows-max">
  <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Router">
    {#each RS as id (id)}
      {@const x = k.N.R.find((q) => q.id === id)!}
      <button class={['py-1 px-3 rounded-full border-[1.5px] text-[14px] font-bold cursor-pointer whitespace-nowrap', G.r === id ? 'bg-ink text-paper border-ink' : 'bg-sheet border-line-2 text-ink-2 hover:border-ink-2']} role="tab" aria-selected={G.r === id} onclick={() => pick(id)} data-rt={id}>{x.name} <span class="font-normal max-sm:hidden">{x.label}</span></button>
    {/each}
  </div>

  <section class={SEC} data-proc>
    <div class="flex flex-wrap gap-x-3 gap-y-1 items-baseline">
      <h3 class={H3}>El proceso OSPF de {r.name}</h3>
      {#if p}<span class="text-[13.5px] text-mute">router-id en uso: <b class="font-mono text-ink" data-ridnow>{p.ridNow}</b>{k.abr[r.id] ? ', une dos áreas (ABR)' : ''}{k.asbr[r.id] ? ', trae rutas de fuera (ASBR)' : ''}</span>{/if}
    </div>
    {#if !p}
      <p class="m-0 text-[14.5px] text-ink-2">Apagado: {r.name} solo conoce las redes que tiene conectadas{r.st.length ? ' y su ruta estática' : ''}.</p>
      <div><button class="btn sm acc whitespace-nowrap" onclick={() => err(cfgRun(r.id, ['router ospf 1']))} data-ospf-on>Encender OSPF</button></div>
    {:else}
      <div class="flex flex-wrap gap-3 items-end">
        <label class={LB}>router-id <input class={[IN, 'w-[8em]']} bind:value={rid} placeholder="1.1.1.1" data-rid onkeydown={(e) => e.key === 'Enter' && setRid()} /></label>
        <button class="btn sm whitespace-nowrap" onclick={setRid} data-rid-go>Guardar</button>
        <label class={LB}>Referencia de coste
          <select class={SEL} value={String(p.ref)} onchange={(e) => proc([`auto-cost reference-bandwidth ${(e.currentTarget as HTMLSelectElement).value}`])} data-ref><option value="100">100 Mb/s (de fábrica)</option><option value="1000">1000 Mb/s</option><option value="10000">10 000 Mb/s</option>{#if ![100, 1000, 10000].includes(p.ref)}<option value={String(p.ref)}>{p.ref} Mb/s</option>{/if}</select>
        </label>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => refAll(String(p.ref))} data-ref-all>Igual en todos</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => err(cfgRun(r.id, ['clear ip ospf process'], true))} data-clear>Reiniciar el proceso</button>
      </div>
      <label class="flex gap-1.5 items-center text-[14px] cursor-pointer"><input type="checkbox" checked={!!p.defOrig} onchange={(e) => proc([chk(e) ? 'default-information originate' : 'no default-information originate'])} data-def /> Repartir mi ruta por defecto a los demás</label>
      <div class="grid gap-1">
        <span class="text-[13px] text-mute">Qué interfaces entran en OSPF (<code>network</code>)</span>
        {#each p.nets as n (n.ip + n.wc)}
          <div class="flex gap-2 items-center"><code class="text-[13.5px]">network {n.ip} {n.wc} area {n.area}</code><button class={ICON} aria-label={`Quitar network ${n.ip}`} onclick={() => proc([`no network ${n.ip} ${n.wc} area ${n.area}`])} data-net-del={`${n.ip}/${n.area}`}>✕</button></div>
        {/each}
        <div class="flex flex-wrap gap-2 items-end">
          <label class={LB}>Red <input class={[IN, 'w-[8.5em]']} bind:value={nw.ip} data-net-ip /></label>
          <label class={LB}>Wildcard <input class={[IN, 'w-[8.5em]']} bind:value={nw.wc} data-net-wc /></label>
          <label class={LB}>Área <input class={[IN, 'w-[3.5em]']} bind:value={nw.area} inputmode="numeric" data-net-area /></label>
          <button class="btn sm whitespace-nowrap" onclick={() => proc([`network ${nw.ip.trim()} ${nw.wc.trim()} area ${nw.area.trim()}`])} data-net-go>Añadir</button>
        </div>
      </div>
      {#if k.abr[r.id] || p.ranges.length}
        <div class="grid gap-1">
          <span class="text-[13px] text-mute">Resumir un área para las demás (<code>area range</code>)</span>
          {#each p.ranges as g (g.ip + g.prefix)}
            <div class="flex gap-2 items-center"><code class="text-[13.5px]">area {g.area} range {g.ip} {maskStr(g.prefix)}</code><button class={ICON} aria-label={`Quitar el resumen ${g.ip}`} onclick={() => proc([`no area ${g.area} range ${g.ip} ${maskStr(g.prefix)}`])}>✕</button></div>
          {/each}
          <div class="flex flex-wrap gap-2 items-end">
            <label class={LB}>Área <input class={[IN, 'w-[3.5em]']} bind:value={rg.area} data-range-area /></label>
            <label class={LB}>Red <input class={[IN, 'w-[8.5em]']} bind:value={rg.ip} data-range-ip /></label>
            <label class={LB}>Máscara <input class={[IN, 'w-[9em]']} bind:value={rg.mask} data-range-mask /></label>
            <button class="btn sm whitespace-nowrap" onclick={() => proc([`area ${rg.area.trim()} range ${rg.ip.trim()} ${rg.mask.trim()}`])} data-range-go>Resumir</button>
          </div>
        </div>
      {/if}
    {/if}
  </section>

  {#if p}
    <section class={SEC} data-ifs>
      <h3 class={H3}>Sus interfaces</h3>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead><tr><th class={TH}>Interfaz</th><th class={TH}>Área</th><th class={TH}>Coste</th><th class={TH}>Prioridad</th><th class={TH}>Hello (s)</th><th class={TH}>Pasiva</th><th class={TH}>Papel</th><th class={TH}>Encendida</th></tr></thead>
          <tbody>
            {#each r.ifs as i (i.name)}
              {@const a = areaOf(r, i)}
              <tr>
                <td class={[TD, 'whitespace-nowrap']}><b class="font-mono">{i.name}</b> <span class="font-mono text-[12px] text-mute">{i.ip}/{i.prefix}</span></td>
                <td class={TD}><input class={NUM} value={a ?? ''} placeholder="-" onchange={(e) => area(i, val(e))} data-if-area={i.name} aria-label={`Área de ${i.name}`} /></td>
                <td class={TD}><input class={NUM} value={i.cost ?? ''} placeholder={String(costOf(r, i))} disabled={a === null} onchange={(e) => num(i, 'cost', val(e))} data-if-cost={i.name} aria-label={`Coste de ${i.name}`} /></td>
                <td class={TD}><input class={NUM} value={i.prio ?? ''} placeholder="1" disabled={a === null} onchange={(e) => num(i, 'priority', val(e))} data-if-prio={i.name} aria-label={`Prioridad de ${i.name}`} /></td>
                <td class={[TD, 'whitespace-nowrap']}><input class={NUM} value={i.hello ?? ''} placeholder={String(helloOf(i))} disabled={a === null} onchange={(e) => num(i, 'hello-interval', val(e))} data-if-hello={i.name} aria-label={`Hello de ${i.name}`} /> <span class="text-[12px] text-mute">dead {deadOf(i)}</span></td>
                <td class={TD}><input type="checkbox" checked={isPassive(r, i)} disabled={a === null} onchange={(e) => proc([`${chk(e) ? '' : 'no '}passive-interface ${i.name}`])} data-if-pass={i.name} aria-label={`${i.name} pasiva`} /></td>
                <td class={[TD, 'font-mono text-[12.5px]']}>{speaks(k.N, r, i) ? roleOf(k.N, r, i) : '-'}</td>
                <td class={TD}><input type="checkbox" checked={!i.shut} onchange={(e) => iface(i, chk(e) ? 'no shutdown' : 'shutdown')} data-if-up={i.name} aria-label={`${i.name} encendida`} />{#if !ifUp(k.N, r, i) && !i.shut} <span class="text-[12px] text-bad-ink">sin cable</span>{/if}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="m-0 text-[13px] text-mute">En gris, lo que vale si no lo tocas. Clave, MTU y point-to-point se ponen en la terminal.</p>
    </section>

    <section class={SEC} data-nbrs>
      <h3 class={H3}>Sus vecinos</h3>
      {#if k.nb[r.id].length}
        <div class="overflow-x-auto">
          <table class="w-full border-collapse">
            <thead><tr><th class={TH}>Vecino</th><th class={TH}>Estado</th><th class={TH}>Por</th></tr></thead>
            <tbody>
              {#each k.nb[r.id] as n (n.o.id + n.i.name)}
                <tr data-nbr={n.o.id}><td class={TD}><b>{n.o.name}</b> <span class="font-mono text-[12.5px]">{n.o.p!.ridNow}</span></td><td class={[TD, 'font-mono font-bold', n.state === 'FULL' ? 'text-ok-ink' : n.state === '2WAY' ? 'text-acc-d' : 'text-bad-ink']}>{n.state}{n.role === '-' ? '' : '/' + n.role}</td><td class={[TD, 'font-mono text-[12.5px]']}>{n.i.name}</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}<p class="m-0 text-[14.5px] text-ink-2">Ninguno. Nadie que encaje ha contestado a sus hello.</p>{/if}
    </section>
  {/if}

  <section class={SEC} data-rib>
    <h3 class={H3}>Su tabla de rutas</h3>
    <div class="overflow-x-auto">
      <table class="w-full border-collapse">
        <thead><tr><th class={TH}>Origen</th><th class={TH}>Red</th><th class={TH}>Distancia/coste</th><th class={TH}>Por</th></tr></thead>
        <tbody>
          {#each rows as e (e.dst + e.prefix)}
            <tr class={e.code.startsWith('O') ? 'bg-ok-t' : ''}>
              <td class={[TD, 'font-mono font-bold whitespace-nowrap']}>{e.code}</td>
              <td class={[TD, 'font-mono whitespace-nowrap']}>{e.dst}/{e.prefix}</td>
              <td class={[TD, 'font-mono whitespace-nowrap']}>{e.code === 'C' ? 'conectada' : `[${e.ad}/${e.metric}]`}</td>
              <td class={[TD, 'font-mono text-[12.5px]']}>{e.nh.map((h) => (h.via ? `${h.via}${h.dev ? ` (${h.dev})` : ''}` : h.dev)).join(' y ')}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  {#if G.cmds.length}
    <section class={SEC} data-cmds>
      <h3 class={H3}>Lo mismo, en la consola</h3>
      <pre class="m-0 rounded-lg bg-term-bg text-term-ink font-mono text-[13px] p-3 overflow-x-auto">{G.cmds.join('\n').replace(/Gi0/g, longIf('Gi0')).replace(/Fa1/g, longIf('Fa1'))}</pre>
    </section>
  {/if}
</div>
