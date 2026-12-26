<script lang="ts">
  import { G, gev, edit, kindOf, moveTo, nameOf, setCli } from './store.svelte';
  import { connect } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { block5, qual, ROOMS, roomOf } from '../../engine/rf';
  import { ap, APIP, bandName, CLI, cli, link, SECN, ssid, vname, type ApId, type CliId } from '../../engine/wlan';
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px] [overflow-wrap:anywhere]';
  const MO = 'm-0 font-mono text-[13.5px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const S = $derived(G.S);
  const id = $derived(G.sel);
  const k = $derived(id ? kindOf(id) : '');
  const c = $derived(k === 'cli' ? cli(S, id!) : null);
  const l = $derived(k === 'cli' ? link(S, id!) : null);
  const a = $derived(k === 'ap' ? ap(S, id!) : null);
  const s = $derived(c ? ssid(S, c.ssid) : null);
  const nets = $derived([...new Set([...S.ssids.map((x) => x.name), ...(S.evil.on ? [S.evil.ssid] : []), ...(c?.ssid ? [c.ssid] : [])])]);
  const ABOUT: Record<string, string> = {
    prof: 'El portátil de Ana. Tiene dos antenas buenas y sabe entrar en cualquier tipo de red.',
    alu: 'El móvil de Leo. Pequeño, con batería que cuidar: le habla flojo al AP.',
    inv: 'La tableta de alguien que viene a una reunión y solo quiere Internet.',
    imp: 'Una impresora de hace diez años. Solo tiene 2,4 GHz, y solo sabe WPA2 con clave.',
    ap: 'Un punto de acceso. Se alimenta por el cable de red (PoE) y anuncia todas las redes.',
    sw1: 'El switch donde se enchufan los tres AP. Les da corriente y lleva cada red en su VLAN.',
    radius: 'Sabe qué usuarios valen y en qué VLAN va cada uno. Los AP le preguntan por cada persona.',
    moodle: 'El campus virtual, en la red de servidores.',
    r1: 'El router del campus, con las reglas del cortafuegos: las visitas (40) solo salen a Internet, y las cosas (50) no salen.',
    bar: 'La Wi-Fi de un vecino. No es tuya y no la puedes cambiar: hay que convivir con ella.',
    evil: 'Alguien ha escondido un AP con el mismo nombre que el tuyo, y emite fuerte. Quien se conecte se lo cuenta todo.',
  };
  const step = (e: string) => gev.add(e);
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if id}
    <h3 class={H3}>{nameOf(id)}</h3>
    <p class="m-0 text-ink-2">{ABOUT[k === 'ap' ? 'ap' : id]}</p>
    {#if c && l}
      <p class={['m-0 rounded-lg border-l-4 py-1.5 px-3 text-[14px]', l.code === 'ok' ? 'border-l-ok bg-ok-t text-ok-ink' : l.code === 'none' ? 'border-l-line-2 bg-sheet-2 text-ink-2' : 'border-l-bad bg-bad-t text-bad-ink']} data-link={l.code}>{@html l.why}</p>
      <div class="grid gap-2 rounded-xl border border-line-2 p-3">
        <label class={LB}>Red Wi-Fi <select class="appearance-auto text-[14px] text-ink" value={c.ssid} onchange={(e) => setCli(id, { ssid: e.currentTarget.value })} data-c-ssid><option value="">ninguna</option>{#each nets as n (n)}<option value={n}>{n}</option>{/each}</select></label>
        {#if s && (s.sec === 'wpa2' || s.sec === 'wpa3')}<label class={LB}>Clave <input class={IN} value={c.key} oninput={(e) => setCli(id, { key: e.currentTarget.value })} spellcheck="false" autocomplete="off" data-c-key /></label>{/if}
        {#if s?.sec === 'ent'}
          <div class="grid grid-cols-2 gap-2">
            <label class={LB}>Usuario <input class={IN} value={c.user} oninput={(e) => setCli(id, { user: e.currentTarget.value.trim() })} spellcheck="false" autocomplete="off" data-c-user /></label>
            <label class={LB}>Contraseña <input class={IN} value={c.pass} oninput={(e) => setCli(id, { pass: e.currentTarget.value })} spellcheck="false" autocomplete="off" data-c-pass /></label>
          </div>
          <label class="flex gap-2 items-start text-[14px]"><input class="mt-1" type="checkbox" checked={c.valid} onchange={(e) => { setCli(id, { valid: e.currentTarget.checked }); step('valid'); }} data-c-valid /> Comprobar el certificado del servidor</label>
        {/if}
        <div><button class="btn sm whitespace-nowrap" onclick={() => { if (matchMedia('(max-width: 640px)').matches || UI.view !== 'lab') UI.view = 'lab'; connect(id as CliId); }} disabled={G.busy || !c.ssid} data-connect>Conectar</button></div>
      </div>
      <dl class={DL} data-ficha={id}>
        {#if l.near}<dt class="text-mute">Señal</dt><dd class="m-0">{l.near.down} dBm, {qual(l.near.down)}</dd><dt class="text-mute">Le oyen a</dt><dd class="m-0">{l.near.up} dBm</dd><dt class="text-mute">Por</dt><dd class="m-0">{l.near.ap.toUpperCase()}, {bandName(l.near.band)}</dd>{/if}
        {#if s}<dt class="text-mute">Seguridad</dt><dd class="m-0">{SECN[s.sec]}</dd>{/if}
        {#if l.vlan}<dt class="text-mute">VLAN</dt><dd class="m-0">{vname(l.vlan)}</dd><dt class="text-mute">Dirección</dt><dd class={MO} data-ip>{l.ip ?? '169.254.24.' + CLI[id as CliId].host}</dd>{/if}
      </dl>
    {:else if a}
      <dl class={DL} data-ficha={id}>
        <dt class="text-mute">Dirección</dt><dd class={MO}>{APIP[id as ApId]}</dd>
        <dt class="text-mute">2,4 GHz</dt><dd class="m-0">{a.r2.on ? `canal ${a.r2.ch}, ${a.r2.tx} dBm` : 'apagada'}</dd>
        <dt class="text-mute">5 GHz</dt><dd class="m-0">{a.r5.on ? `canales ${block5(a.r5.ch, a.r5.w).join(', ')}, ${a.r5.tx} dBm` : 'apagada'}</dd>
        <dt class="text-mute">Está en</dt><dd class="m-0">{roomOf(a)?.t}</dd>
      </dl>
      <div class="flex flex-wrap gap-2">
        <button class="btn sm whitespace-nowrap" onclick={() => { const on = !a.on; edit((N) => void (ap(N, id).on = on)); G.last = null; step(on ? 'ap-on' : 'ap-off'); step(`${on ? 'ap-on' : 'ap-off'}-${id}`); }} data-ap-pow>{a.on ? 'Apagar' : 'Encender'}</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => { UI.view = 'radio'; }}>Ver sus canales</button>
      </div>
    {:else if id === 'sw1' || id === 'radius'}<div><button class="btn sm whitespace-nowrap" onclick={() => (UI.view = 'nets')}>Configurar</button></div>
    {:else if id === 'evil'}<div><button class="btn sm whitespace-nowrap" onclick={() => { edit((N) => (N.evil.on = false)); G.sel = null; step('evil-off'); }}>Encontrarlo y quitarlo</button></div>{/if}
    {#if k === 'cli' || k === 'ap' || k === 'evil'}
      <label class={LB}>Llevar a <select class="appearance-auto text-[14px] text-ink" value={roomOf(k === 'evil' ? S.evil : (a ?? c!))?.id} onchange={(e) => { const r = ROOMS.find((x) => x.id === e.currentTarget.value)!; moveTo(id, r.x + r.w / 2, r.y + r.h / 2 + (r.h > 100 ? 20 : 0)); step(`room-${id}-${r.id}`); }} disabled={G.busy} data-room>{#each ROOMS as r (r.id)}<option value={r.id}>{r.t}</option>{/each}</select></label>
    {/if}
  {:else}
    <p class="m-0 text-ink-2">Pulsa un AP, un aparato o un equipo del plano para ver su ficha. Desde la de cada aparato se conecta a la Wi-Fi.</p>
  {/if}
</div>
