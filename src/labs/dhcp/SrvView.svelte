<script lang="ts">
  import { G, gev, server, scopeOf, binds, node, clients, saveScope, addExcl, delExcl, addRes, delRes, toggleScope, setService, clock, dur, poolSize, excluded } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { ip2n, n2ip } from '../../engine/term/net';
  import type { DBind } from '../../engine/dhcp';

  const srv = $derived(server());
  const s = $derived(scopeOf(G.tab));
  let fFrom = $state(''),
    fTo = $state(''),
    fGw = $state(''),
    fDns = $state(''),
    fH = $state('8');
  let fEx = $state(''),
    fMac = $state(''),
    fIp = $state(''),
    fDev = $state('');
  $effect(() => {
    if (s) {
      fFrom = s.from;
      fTo = s.to;
      fGw = s.gw ?? '';
      fDns = s.dns.join(', ');
      fH = String(Math.round((s.secs / 3600) * 100) / 100);
    }
  });
  function tab(id: string) {
    G.tab = id;
    gev.add('tab-' + id);
  }
  function save() {
    const e = saveScope(G.tab, { from: fFrom, to: fTo, gw: fGw, dns: fDns, hours: parseFloat(fH.replace(',', '.')) });
    if (e) return toast(e, 'e');
    toast(`Ámbito «${s?.name}» guardado. Los clientes lo verán al pedir o renovar su IP.`, 'g');
  }
  function ex() {
    const e = addExcl(G.tab, fEx);
    if (e) return toast(e, 'e');
    fEx = '';
  }
  function pickDev() {
    const h = node(fDev);
    if (h) fMac = h.mac;
  }
  function res() {
    const e = addRes(G.tab, fMac, fIp, node(fDev)?.name);
    if (e) return toast(e, 'e');
    toast(`Reserva hecha: ${fMac} siempre recibirá ${fIp}.`, 'g');
    fMac = fIp = fDev = '';
  }

  // ---------- el rango, IP a IP ----------
  const B = $derived(binds('srv'));
  const now = $derived(G.S.sc.now);
  const live = (b: DBind) => b.state === 'declined' || ((b.state === 'bound' || b.state === 'offered') && b.exp > now);
  const cells = $derived.by(() => {
    if (!s) return [];
    const n = poolSize(s);
    const out: { ip: string; k: string; who: string }[] = [];
    for (let i = 0; i < n; i++) {
      const ip = n2ip(ip2n(s.from) + i);
      const b = B.find((x) => x.ip === ip && live(x));
      const r = s.res.find((x) => x.ip === ip);
      const k = excluded(s, ip) ? 'ex' : b ? (b.state === 'declined' ? 'bad' : b.state === 'offered' ? 'off' : 'on') : r ? 'res' : 'free';
      out.push({ ip, k, who: b?.name ?? r?.name ?? '' });
    }
    return out;
  });
  const free = $derived(cells.filter((c) => c.k === 'free').length);
  const CK: Record<string, string> = { free: 'bg-sheet border-line-2', on: 'bg-ok border-ok', off: 'bg-l2 border-l2', bad: 'bg-bad border-bad', ex: 'bg-paper-3 border-line-2 [background-image:repeating-linear-gradient(45deg,transparent_0_2px,var(--line-2)_2px_3px)]', res: 'bg-sheet border-acc border-2' };
  const KT: Record<string, string> = { free: 'libre', on: 'concedida', off: 'ofrecida', bad: 'en uso por otro (DECLINE)', ex: 'excluida', res: 'reservada' };
  const ST: Record<string, [string, string]> = { bound: ['activa', 'text-ok-ink'], offered: ['ofrecida', 'text-l2'], free: ['libre', 'text-mute'], declined: ['en uso por otro', 'text-bad-ink'] };
  const shown = $derived([...B].filter((b) => b.scope === G.tab).sort((a, b) => ip2n(a.ip) - ip2n(b.ip)));
  const devs = $derived(clients().filter((h) => h.id !== 'wifi'));

  const SH = 'text-[16px] font-bold mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const INP = 'leading-[inherit] font-mono text-[14.5px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const SEG = 'border-[1.5px] rounded-lg py-1 px-3 text-[14px] font-semibold cursor-pointer bg-sheet border-line-2 text-ink-2 aria-selected:bg-ink aria-selected:text-paper aria-selected:border-ink';
  const TOG = 'flex gap-2 items-center py-1 px-3 rounded-full border-[1.5px] text-[13.5px] font-semibold cursor-pointer';
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] max-lg:grid-cols-1 gap-x-6 content-start" data-srv-view>
  {#if !srv?.srv}
    <p class="text-mute">En este escenario no hay servidor DHCP.</p>
  {:else}
    <section>
      <div class="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h2 class="m-0 text-[19px]">Servidor DHCP</h2>
          <p class="m-0 text-[13.5px] text-mute"><code>{srv.ip}</code> con <code>isc-dhcp-server</code>. Escucha en el puerto UDP 67.</p>
        </div>
        <button class={[TOG, srv.srv.on ? 'border-ok bg-ok-t text-ok-ink' : 'border-bad bg-bad-t text-bad-ink']} role="switch" aria-checked={srv.srv.on} onclick={() => setService(!srv.srv!.on)} data-service>
          <span class={['size-2.5 rounded-full', srv.srv.on ? 'bg-ok' : 'bg-bad']}></span>{srv.srv.on ? 'Servicio en marcha' : 'Servicio parado'}
        </button>
      </div>

      <div class="flex flex-wrap gap-2 items-center mt-3" role="tablist">
        <span class="text-[13.5px] text-mute">Ámbitos:</span>
        {#each srv.srv.scopes as x (x.id)}
          <button class={SEG} role="tab" aria-selected={G.tab === x.id} onclick={() => tab(x.id)} data-scope-tab={x.id}>{x.name} <span class="font-mono text-[12.5px] opacity-80">{x.net}/{x.prefix}</span>{#if !x.on}<span class="ml-1 text-bad-ink"> (inactivo)</span>{/if}</button>
        {/each}
      </div>

      {#if s}
        <div class="flex flex-wrap gap-2 items-center justify-between mt-3">
          <p class="m-0 text-[14.5px]">Red <code class="font-bold">{s.net}/{s.prefix}</code>: el servidor la reconoce por su propia IP o, si llega por un relay, por <b>giaddr</b>.</p>
          <button class={[TOG, s.on ? 'border-ok text-ok-ink' : 'border-bad text-bad-ink']} role="switch" aria-checked={s.on} onclick={() => toggleScope(s.id)} data-scope-on>{s.on ? 'Ámbito activo' : 'Ámbito inactivo'}</button>
        </div>

        <h3 class={SH}>Qué reparte</h3>
        <div class="grid grid-cols-2 gap-2 max-sm:grid-cols-1">
          <label class={LBL}>Rango: desde<input class={INP} bind:value={fFrom} data-f="from" autocomplete="off" /></label>
          <label class={LBL}>hasta<input class={INP} bind:value={fTo} data-f="to" autocomplete="off" /></label>
          <label class={LBL}>Gateway (opción 3)<input class={INP} bind:value={fGw} data-f="gw" placeholder="sin gateway" autocomplete="off" /></label>
          <label class={LBL}>DNS (opción 6)<input class={INP} bind:value={fDns} data-f="dns" placeholder="sin DNS" autocomplete="off" /></label>
          <label class={LBL}>Concesión, en horas (opción 51)<input class={INP} bind:value={fH} data-f="hours" inputmode="decimal" autocomplete="off" /></label>
          <div class="flex items-end"><button class="btn sm acc" onclick={save} data-save-scope>Guardar el ámbito</button></div>
        </div>
        <p class="mt-2 mb-0 text-[13px] text-mute">Máscara <code>{s.prefix === 24 ? '255.255.255.0' : s.prefix}</code>; dominio <code>{s.domain ?? '—'}</code>; renovación a {dur(s.secs / 2)}.</p>

        <h3 class={SH}>El rango, IP a IP <span class="font-normal text-[13.5px] text-mute">{free} libres de {cells.length}</span></h3>
        <div class="grid grid-cols-[repeat(25,minmax(0,1fr))] gap-[3px] max-w-[560px]" data-pool>
          {#each cells as c (c.ip)}
            <span class={['aspect-square rounded-[3px] border', CK[c.k]]} title={`${c.ip}: ${KT[c.k]}${c.who ? ` (${c.who})` : ''}`} data-ip={c.ip} data-k={c.k}></span>
          {/each}
        </div>
        <div class="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[12.5px] text-ink-2">
          {#each Object.entries(KT) as [k, t] (k)}<span class="flex gap-1 items-center"><span class={['size-3 rounded-[3px] border', CK[k]]}></span>{t}</span>{/each}
        </div>

        <h3 class={SH}>Exclusiones <span class="font-normal text-[13.5px] text-mute">IP del rango que no se dan nunca</span></h3>
        <div class="flex flex-wrap gap-1.5 mb-2" data-excl>
          {#each s.excl as e (e)}
            <span class="flex gap-1 items-center rounded-full border border-line-2 bg-sheet-2 py-0.5 pl-2.5 pr-1 font-mono text-[13px]">{e}<button class="size-5 rounded-full border-0 bg-transparent cursor-pointer text-mute hover:text-bad-ink" aria-label={`Quitar ${e}`} onclick={() => delExcl(s.id, e)}>✕</button></span>
          {:else}
            <span class="text-[13.5px] text-mute">Ninguna.</span>
          {/each}
        </div>
        <div class="flex gap-2 items-end">
          <label class={[LBL, 'flex-1']}>IP o rango (desde-hasta)<input class={INP} bind:value={fEx} data-f="excl" placeholder="192.168.10.100" autocomplete="off" onkeydown={(e) => e.key === 'Enter' && ex()} /></label>
          <button class="btn sm" onclick={ex} data-add-excl>Excluir</button>
        </div>

        <h3 class={SH}>Reservas <span class="font-normal text-[13.5px] text-mute">esta MAC, siempre esta IP</span></h3>
        {#if s.res.length}
          <table class="w-full border-collapse text-[13.5px] mb-2" data-res>
            <thead><tr><th class={TH}>MAC</th><th class={TH}>IP</th><th class={TH}>Equipo</th><th class={TH}></th></tr></thead>
            <tbody>
              {#each s.res as r (r.mac)}
                <tr><td class={TD}><code class="text-[12.5px]">{r.mac}</code></td><td class={TD}><code class="font-bold">{r.ip}</code></td><td class={TD}>{r.name}</td><td class={TD}><button class="border-0 bg-transparent cursor-pointer text-mute hover:text-bad-ink" aria-label={`Quitar la reserva de ${r.mac}`} onclick={() => delRes(s.id, r.mac)}>✕</button></td></tr>
              {/each}
            </tbody>
          </table>
        {:else}
          <p class="m-0 mb-2 text-[13.5px] text-mute">Ninguna.</p>
        {/if}
        <div class="grid grid-cols-[1fr_1fr_1fr_auto] max-sm:grid-cols-2 gap-2 items-end">
          <label class={LBL}>Equipo
            <select class="appearance-auto {INP} font-body" bind:value={fDev} onchange={pickDev} data-f="rdev">
              <option value="">elige…</option>
              {#each devs as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
            </select>
          </label>
          <label class={LBL}>MAC<input class={INP} bind:value={fMac} data-f="rmac" placeholder="00:1b:a9:…" autocomplete="off" /></label>
          <label class={LBL}>IP<input class={INP} bind:value={fIp} data-f="rip" placeholder="192.168.10.250" autocomplete="off" /></label>
          <button class="btn sm" onclick={res} data-add-res>Reservar</button>
        </div>
      {/if}
    </section>

    <section>
      <h3 class={SH}>Concesiones de «{s?.name}» <span class="font-normal text-[13.5px] text-mute">reloj: {clock(now)}</span></h3>
      {#if shown.length}
        <table class="w-full border-collapse text-[13.5px]" data-binds>
          <thead><tr><th class={TH}>IP</th><th class={TH}>MAC</th><th class={TH}>Equipo</th><th class={TH}>Estado</th><th class={TH}>Caduca</th></tr></thead>
          <tbody>
            {#each shown as b (b.ip)}
              {@const st = b.state === 'bound' && b.exp <= now ? 'free' : b.state}
              <tr data-bind={b.ip}>
                <td class={TD}><code class="font-bold">{b.ip}</code></td>
                <td class={TD}><code class="text-[12px]">{b.mac || '—'}</code></td>
                <td class={TD}>{b.name}</td>
                <td class={[TD, ST[st][1], 'font-semibold']}>{ST[st][0]}</td>
                <td class="{TD} text-[13px] whitespace-nowrap">{b.state === 'declined' ? '—' : clock(b.exp)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {:else}
        <p class="m-0 text-[13.5px] text-mute">Todavía no ha dado ninguna IP en esta red.</p>
      {/if}

      <h3 class={SH}>Registro del servidor <span class="font-normal text-[13.5px] text-mute">journalctl -u isc-dhcp-server</span></h3>
      <div class="rounded-xl bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.55] py-2 px-3 max-h-[300px] overflow-auto" data-srvlog>
        {#each (G.S.sc.log.srv ?? []).slice(-30) as l, k (k)}
          {@const bad = /NAK|DECLINE|no free|unknown/.test(l)}
          <div class={['whitespace-pre-wrap wrap-anywhere', bad ? 'text-term-err' : /DHCPACK/.test(l) ? 'text-term-ok' : '']}>{l}</div>
        {:else}
          <div class="text-term-mute">Sin mensajes todavía.</div>
        {/each}
      </div>
    </section>
  {/if}
</div>
