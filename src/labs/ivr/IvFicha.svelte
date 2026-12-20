<script lang="ts">
  import { G, gev, host, setHost, setPower, liveVlan, vlanOfHost, gwAlive, lanIfs, ifLive, trouble, physIfs, sviLive, portOf, vlanOf, FW, SW } from './store.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { netOf } from '../../engine/term/net';
  import { vexists } from '../../engine/ivr';

  const S = $derived(G.S);
  const id = $derived(G.sel ?? (UI.view === 'router' ? FW : UI.view === 'switch' ? SW : G.src || S.hosts[0]?.id));
  const h = $derived(id ? host(id) : undefined);
  let fIp = $state('');
  let fP = $state('24');
  let fGw = $state('');
  $effect(() => {
    if (h) {
      fIp = h.ip;
      fP = String(h.prefix);
      fGw = h.gw;
    }
  });
  function save() {
    if (!h) return;
    const e = setHost(h.id, fIp.trim(), parseInt(fP, 10), fGw.trim());
    if (e) return toast(e, 'e');
    toast(`${h.name}: ${fIp.trim()}/${fP}${fGw.trim() ? `, gateway ${fGw.trim()}` : ''}.`, 'g');
  }
  function open(v: string) {
    UI.view = v;
    gev.add('view-' + v);
  }
  const p = $derived(h ? portOf(S, h.port) : G.port != null ? portOf(S, G.port) : undefined);
  const KIND: Record<string, string> = { pc: 'Ordenador', server: 'Servidor', printer: 'Impresora' };
  const FT = 'text-[22px] m-0 mb-1';
  const SH = 'text-[17px] mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const KV = 'grid grid-cols-[96px_1fr] gap-x-2 gap-y-1 m-0 mb-2 text-[15px]';
  const DT = 'text-mute text-[14px]';
  const INP = 'leading-[inherit] font-mono text-[15px] p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const portTxt = (n: number) => {
    const q = portOf(S, n);
    if (!q) return '';
    return q.mode === 'access' ? `acceso, VLAN ${q.vlan}${vexists(S, q.vlan) ? '' : ' (no existe: puerto inactivo)'}` : `troncal: con etiqueta ${q.allowed.filter((v) => v !== q.native).join(', ') || 'ninguna'}, nativa ${q.native}`;
  };
</script>

{#if h}
  {@const v = liveVlan(h)}
  <h2 class={FT}>{h.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">{KIND[h.kind]}{h.os === 'net' ? '' : h.os === 'windows' ? ' con Windows' : ' con Linux'}.</p>
  <dl class={KV}>
    <dt class={DT}>Puerto</dt><dd class="m-0">{h.port}: {portTxt(h.port)}</dd>
    <dt class={DT}>VLAN</dt><dd class="m-0">{#if v != null}<b>{v}</b> {vlanOf(S, v)?.name ?? (v === 1 ? '(default)' : '')}{:else}<span class="text-bad-ink font-bold">ninguna: {h.on ? `la VLAN ${vlanOfHost(h)} no existe` : 'apagado'}</span>{/if}</dd>
    <dt class={DT}>IP</dt><dd class="m-0"><code>{h.ip}/{h.prefix}</code> <span class="text-mute text-[13px]">red {netOf(h.ip, h.prefix)}</span></dd>
    <dt class={DT}>Gateway</dt><dd class="m-0">{#if h.gw}<code>{h.gw}</code> <span class={['text-[13px] font-bold', gwAlive(h) ? 'text-ok-ink' : 'text-bad-ink']}>{gwAlive(h) ? 'contesta en su VLAN' : 'nadie lo tiene en su VLAN'}</span>{:else}<span class="text-bad-ink">ninguno</span>{/if}</dd>
    <dt class={DT}>MAC</dt><dd class="m-0"><code class="text-[13px]">{h.mac}</code></dd>
    {#if Object.keys(h.svc).length}<dt class={DT}>Escucha</dt><dd class="m-0 text-[14px]">{Object.entries(h.svc).map(([k, s]) => `TCP ${k} (${s})`).join(', ')}</dd>{/if}
  </dl>
  <p class="m-0 text-[13.5px] text-ink-2">El PC no sabe nada de VLAN: manda tramas sin etiqueta y el switch decide la VLAN por el puerto.</p>
  {#if S.edit !== 'none'}
    <h3 class={SH}>Cambiar la configuración</h3>
    <div class="grid gap-2">
      <label class="grid gap-1 text-[14px] text-mute">IP y prefijo
        <span class="flex gap-2 items-center"><input class="{INP} flex-1" bind:value={fIp} data-f="ip" autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && save()} /><span class="text-ink font-mono">/</span><input class="{INP} w-[3.6em]" bind:value={fP} data-f="prefix" inputmode="numeric" onkeydown={(e) => e.key === 'Enter' && save()} /></span>
      </label>
      <label class="grid gap-1 text-[14px] text-mute">Gateway
        <input class={INP} bind:value={fGw} data-f="gw" placeholder="vacío = sin gateway" autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && save()} />
      </label>
      <div class="flex gap-2"><button class="btn sm" onclick={save} data-save>Guardar</button><button class="btn sm ghost" onclick={() => setPower(h.id, !h.on)} data-power-host>{h.on ? 'Desconectar el cable' : 'Conectar el cable'}</button></div>
    </div>
  {/if}
{:else if id === FW && S.r}
  {@const r = S.r}
  <h2 class={FT}>{r.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">{r.os === 'opnsense' ? 'Firewall OPNsense: enruta y filtra.' : 'Un Linux que hace de router.'} {r.fwd ? 'Reenvía paquetes.' : 'No reenvía paquetes.'}</p>
  <p class="text-[14.5px] m-0 mb-2">{physIfs().filter((i) => i.port != null).length > 1 ? 'Un cable por VLAN: cada interfaz física va a un puerto de acceso.' : 'Un solo cable (troncal) y una subinterfaz por VLAN: el router en un palo.'}</p>
  <ul class="list-none m-0 p-0 grid gap-1.5 text-[14px]" data-ficha-ifs>
    {#each lanIfs() as i (i.name)}
      <li class={['py-1.5 px-2.5 rounded-lg border-l-4 bg-sheet-2', ifLive(i) ? 'border-l-ok' : i.parent || i.ip ? 'border-l-bad' : 'border-l-line-2']}>
        <b class="font-mono">{i.name}</b> {i.ip ? `${i.ip}/${i.prefix}` : 'sin IP'}{i.port != null ? `, cable al puerto ${i.port}` : ''}
        {#if (i.parent || i.ip) && !ifLive(i)}<span class="block text-[13px] text-bad-ink">{trouble(i)}</span>{/if}
      </li>
    {/each}
  </ul>
  <div class="mt-3"><button class="btn sm" onclick={() => open('router')} data-open-router>Abrir el panel del router</button></div>
{:else if id === SW}
  <h2 class={FT}>{S.sw.name}</h2>
  <p class="mut text-[14px] m-0 mb-3">Switch de {S.sw.l3 ? 'capa 3' : 'capa 2'} con {S.sw.ports.length} puertos.{S.sw.l3 ? (S.sw.routing ? ' Enruta entre VLAN (ip routing).' : ' Sin ip routing: no enruta.') : ''}</p>
  {#if G.port != null && p}
    <h3 class={SH}>Puerto {G.port}</h3>
    <p class="m-0 mb-1 text-[14.5px]">{portTxt(G.port)}</p>
    <p class="m-0 text-[14px] text-ink-2">Conectado: {S.hosts.find((x) => x.port === G.port)?.name ?? (physIfs().find((i) => i.port === G.port) ? `${S.r?.name} (${physIfs().find((i) => i.port === G.port)!.name})` : 'nada')}</p>
  {/if}
  {#if S.sw.l3}
    <h3 class={SH}>Interfaces de VLAN (SVI)</h3>
    {#each S.sw.svis as s (s.vlan)}<p class="m-0 text-[14px]"><b class="font-mono">Vlan{s.vlan}</b> {s.ip || 'sin IP'}{s.ip ? '/' + s.prefix : ''} <span class={sviLive(s.vlan) ? 'text-ok-ink' : 'text-bad-ink'}>{sviLive(s.vlan) ? 'activa' : 'inactiva'}</span></p>{:else}<p class="m-0 text-[14px] text-mute">Ninguna.</p>{/each}
  {/if}
  <div class="mt-3"><button class="btn sm" onclick={() => open('switch')} data-open-switch>Abrir el panel del switch</button></div>
{:else}
  <p class="mut">Pulsa un equipo, un puerto o el router en el mapa.</p>
{/if}
