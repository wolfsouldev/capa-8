<script lang="ts">
  import { G, gev, edit, log, cfgRun } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { APNAME, APS, MGMT, SECN, VLANS, vname, type Sec, type Ssid } from '../../engine/wlan';
  import { nativeCmd, PORT, trunkCmd } from '../../engine/swios';
  const S = $derived(G.S);
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0';
  const H3 = 'm-0 font-display text-[16px]';
  const H4 = 'm-0 font-display text-[14.5px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0';
  const CK = 'flex gap-2 items-center text-[14.5px]';
  const X = 'btn sm ghost whitespace-nowrap';
  const VL = [10, 20, 30, 40, 50, 90];
  const val = (e: Event) => (e.currentTarget as HTMLInputElement | HTMLSelectElement).value;
  function up(i: number, o: Partial<Ssid>) {
    edit((N) => void Object.assign(N.ssids[i], o));
    G.last = null;
    gev.add('ssid');
    for (const [k, v] of Object.entries(o)) gev.add(`ssid-${k}`), gev.add(`ssid-${k}-${v}`);
  }
  function add() {
    if (S.ssids.length >= 6) return toast('Con seis redes el aire ya se va en anuncios. Quita alguna.', 'e');
    let n = 'Red-nueva';
    for (let i = 2; S.ssids.some((s) => s.name === n); i++) n = `Red-nueva-${i}`;
    edit((N) => void N.ssids.push({ name: n, sec: 'open', key: '', vlan: 10, dyn: false, iso: false, band: 'all', ft: false }));
    gev.add('ssid-new');
    log('cfg', 'Red nueva en los AP', true);
  }
  const sw = (l: string[]) => {
    const e = cfgRun(l);
    if (e) toast(e, 'e');
  };
  const rs = (o: Partial<typeof S.rs>) => (edit((N) => void Object.assign(N.rs, o)), (G.last = null), gev.add('rs'));
  const rad = (f: (r: typeof S.rad) => void) => (edit((N) => f(N.rad)), (G.last = null), gev.add('rad'));
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center justify-between"><h3 class={H3}>Las redes que anuncian los AP</h3><button class="btn sm whitespace-nowrap" onclick={add} data-ssid-add>Añadir red</button></div>
    {#each S.ssids as s, i (i)}
      <div class="rounded-lg border border-line bg-sheet-2 p-2.5 grid gap-2 min-w-0" data-ssid={s.name}>
        <div class="grid grid-cols-4 gap-2 max-lg:grid-cols-2">
          <label class={LB}>Nombre (SSID) <input class={IN} value={s.name} oninput={(e) => up(i, { name: val(e) })} spellcheck="false" data-s-name={i} /></label>
          <label class={LB}>Seguridad <select class={SEL} value={s.sec} onchange={(e) => up(i, { sec: val(e) as Sec })} data-s-sec={i}>{#each Object.entries(SECN) as [k, t] (k)}<option value={k}>{t}</option>{/each}</select></label>
          <label class={LB}>VLAN <select class={SEL} value={String(s.vlan)} onchange={(e) => up(i, { vlan: +val(e) })} data-s-vlan={i}>{#each VL as v (v)}<option value={String(v)}>{vname(v)}</option>{/each}</select></label>
          <label class={LB}>Bandas <select class={SEL} value={s.band} onchange={(e) => up(i, { band: val(e) as Ssid['band'] })} data-s-band={i}><option value="all">2,4 y 5 GHz</option><option value="5">solo 5 GHz</option><option value="2">solo 2,4 GHz</option></select></label>
        </div>
        <div class="flex flex-wrap gap-x-4 gap-y-2 items-end">
          {#if s.sec === 'wpa2' || s.sec === 'wpa3'}<label class={LB}>Clave de la red <input class={IN} value={s.key} oninput={(e) => up(i, { key: val(e) })} spellcheck="false" autocomplete="off" data-s-key={i} /></label>{/if}
          {#if s.sec === 'ent'}<label class={CK}><input type="checkbox" checked={s.dyn} onchange={(e) => up(i, { dyn: e.currentTarget.checked })} data-s-dyn={i} /> La VLAN la dice RADIUS</label>{/if}
          {#if s.sec !== 'open'}<label class={CK}><input type="checkbox" checked={s.ft} onchange={(e) => up(i, { ft: e.currentTarget.checked })} data-s-ft={i} /> Cambio rápido (802.11r)</label>{/if}
          <label class={CK}><input type="checkbox" checked={s.iso} onchange={(e) => up(i, { iso: e.currentTarget.checked })} data-s-iso={i} /> Aislar a los clientes</label>
          <button class={[X, '-mb-2']} onclick={() => { edit((N) => void N.ssids.splice(i, 1)); gev.add('ssid-del'); }} data-s-del={i}>Quitar</button>
        </div>
      </div>
    {:else}<p class="m-0 text-ink-2">Los AP no anuncian ninguna red.</p>{/each}
  </section>

  <section class={SEC}>
    <h3 class={H3}>El puerto de cada AP en SW1</h3>
    <p class="m-0 text-[14px] text-mute">Son trunks. Tiene que pasar la VLAN de cada red. La nativa, sin etiqueta, es la de los propios AP: la {MGMT}.</p>
    <div class="grid gap-3 grid-cols-3 max-lg:grid-cols-1">
      {#each APS as a (a)}
        {@const p = S.ports[a]}
        <fieldset class="m-0 rounded-lg border border-line bg-sheet-2 p-2.5 grid gap-1.5 min-w-0" data-port={a}>
          <legend class="font-semibold text-[14px] px-1">{APNAME[a]} <span class="font-mono text-[13px] text-mute">{PORT[a]}</span></legend>
          <div class="grid grid-cols-2 gap-x-3 gap-y-1">
            {#each VL as v (v)}<label class={CK}><input type="checkbox" checked={p.allowed.includes(v)} onchange={(e) => sw(trunkCmd(a, e.currentTarget.checked ? [...p.allowed, v] : p.allowed.filter((x) => x !== v)))} data-tr={`${a}-${v}`} /> <span class="whitespace-nowrap">{v} <span class="text-mute text-[13px]">{VLANS[v]}</span></span></label>{/each}
          </div>
          <label class={LB}>Nativa <select class={SEL} value={String(p.native)} onchange={(e) => sw(nativeCmd(a, +val(e)))} data-nat={a}>{#each [1, ...VL] as v (v)}<option value={String(v)}>{v}</option>{/each}</select></label>
        </fieldset>
      {/each}
    </div>
    {#if G.cmds.length}<pre class="m-0 rounded-lg bg-code-bg text-code-ink p-2.5 font-mono text-[13px] whitespace-pre-wrap [overflow-wrap:anywhere]" data-cmds>{G.cmds.join('\n')}</pre>{/if}
  </section>

  <section class={SEC}>
    <h3 class={H3}>RADIUS, para las redes Enterprise</h3>
    <div class="grid gap-3 grid-cols-2 max-lg:grid-cols-1">
      <div class="grid gap-2 content-start min-w-0">
        <h4 class={H4}>En los AP: a quién preguntan</h4>
        <label class={LB}>Servidor <input class={IN} value={S.rs.ip} oninput={(e) => rs({ ip: val(e).trim() })} placeholder="10.34.30.8" spellcheck="false" data-rs-ip /></label>
        <label class={LB}>Secreto compartido <input class={IN} value={S.rs.secret} oninput={(e) => rs({ secret: val(e) })} spellcheck="false" autocomplete="off" data-rs-secret /></label>
      </div>
      <div class="grid gap-2 content-start min-w-0">
        <h4 class={H4}>En el servidor: quién puede preguntar</h4>
        {#each S.rad.nas as n, i (i)}
          <div class="flex gap-2 items-end">
            <label class={[LB, 'flex-1']}>Red de los AP <input class={IN} value={n.net} oninput={(e) => rad((r) => void (r.nas[i].net = val(e).trim()))} spellcheck="false" data-nas-net={i} /></label>
            <label class={[LB, 'flex-1']}>Secreto <input class={IN} value={n.secret} oninput={(e) => rad((r) => void (r.nas[i].secret = val(e)))} spellcheck="false" autocomplete="off" data-nas-secret={i} /></label>
          </div>
        {:else}<p class="m-0 text-ink-2 text-[14px]">Nadie. RADIUS no va a contestar a ningún AP.</p>{/each}
        {#if !S.rad.nas.length}<div><button class="btn sm whitespace-nowrap" onclick={() => rad((r) => void r.nas.push({ net: '10.34.90.0/24', secret: '' }))} data-nas-add>Dejar a los AP</button></div>{/if}
      </div>
    </div>
    <h4 class={H4}>Usuarios</h4>
    <div class="overflow-x-auto">
      <table class="w-full border-collapse">
        <thead><tr>{#each ['Usuario', 'Contraseña', 'VLAN', ''] as t, i (i)}<th class="text-left font-semibold text-[13px] text-mute py-1 pr-2">{t}</th>{/each}</tr></thead>
        <tbody>
          {#each S.rad.users as u, i (i)}
            <tr data-user={u.u}>
              <td class="py-0.5 pr-2"><input class={IN} value={u.u} aria-label="Usuario" oninput={(e) => rad((r) => void (r.users[i].u = val(e).trim()))} spellcheck="false" data-u-name={i} /></td>
              <td class="py-0.5 pr-2"><input class={IN} value={u.p} aria-label="Contraseña" oninput={(e) => rad((r) => void (r.users[i].p = val(e)))} spellcheck="false" autocomplete="off" data-u-pass={i} /></td>
              <td class="py-0.5 pr-2"><select class={SEL} value={String(u.vlan ?? '')} aria-label="VLAN" onchange={(e) => rad((r) => void (r.users[i].vlan = val(e) ? +val(e) : null))} data-u-vlan={i}><option value="">la de la red</option>{#each VL as v (v)}<option value={String(v)}>{v}</option>{/each}</select></td>
              <td class="py-0.5"><button class={X} aria-label={`Quitar a ${u.u}`} onclick={() => rad((r) => void r.users.splice(i, 1))} data-u-del={i}>×</button></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div><button class="btn sm whitespace-nowrap" onclick={() => { rad((r) => void r.users.push({ u: '', p: '', vlan: null })); gev.add('user-new'); }} data-u-add>Añadir usuario</button></div>
  </section>
</div>
