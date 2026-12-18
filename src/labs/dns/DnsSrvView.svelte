<script lang="ts">
  // La consola de administración del servidor DNS: sus zonas con los registros, el archivo de zona, la caché,
  // el registro de consultas y las opciones. Es una versión mínima de lo que hay en un panel de BIND o en el
  // administrador de DNS de Windows Server.
  import { G, ev, server, zone, saveRR, delRR, setService, setRecursion, flushSrv, clock, dur, alive, relOf, valOut, zoneText, DOM, type RRForm, type RType, type RR } from './store.svelte';
  import { toast } from '../shell/ui.svelte';

  const srv = $derived(server());
  const S = $derived(srv?.srv);
  const now = $derived(G.S.sc.now);
  const zid = $derived(G.tab.startsWith('z:') ? G.tab.slice(2) : '');
  const z = $derived(zid ? zone(zid) : undefined);
  const cache = $derived(S ? alive(S.cache, now) : []);

  function nav(id: string) {
    G.tab = id;
    ev('srv-tab-' + id);
    reset();
  }

  // ---------- el formulario de un registro ----------
  let idx = $state(-1);
  let f = $state<RRForm>({ name: '', type: 'A', value: '', ttl: '', pri: '' });
  function reset() {
    idx = -1;
    f = { name: '', type: G.tab === 'z:rev' ? 'PTR' : 'A', value: '', ttl: '', pri: '' };
  }
  function edit(i: number) {
    if (!z) return;
    const r = z.rrs[i];
    idx = i;
    f = { name: relOf(z, r.name), type: r.type, value: r.value, ttl: r.ttl === z.ttl ? '' : String(r.ttl), pri: r.pri != null ? String(r.pri) : '' };
    ev('rr-open-' + r.type);
  }
  function save() {
    if (!z) return;
    const e = saveRR(z.id, idx, f);
    if (e) return toast(e, 'e');
    toast(`${idx >= 0 ? 'Registro cambiado' : 'Registro creado'}. La zona pasa a la serie ${z.serial} y el servidor la recarga.`, 'g');
    reset();
  }
  function del(i: number) {
    if (!z) return;
    const r = z.rrs[i];
    delRR(z.id, i);
    if (idx === i) reset();
    toast(`Borrado ${relOf(z, r.name)} ${r.type}. Serie ${z.serial}.`, 'g');
  }
  const TYPES = $derived<RType[]>(z?.rev ? ['PTR', 'NS'] : ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS']);
  const HELP: Record<string, [string, string, string]> = {
    A: ['nombre → IPv4', 'biblioteca', '192.168.10.30'],
    AAAA: ['nombre → IPv6', 'biblioteca', 'fd00:10::30'],
    CNAME: ['un alias: este nombre es otro', 'libros', 'biblioteca'],
    MX: ['el servidor de correo del dominio', '@', 'correo'],
    TXT: ['un texto (SPF, verificaciones…)', '@', 'v=spf1 mx -all'],
    NS: ['un servidor DNS de la zona', '@', 'ns1'],
    PTR: ['IP → nombre (el último número de la IP)', '30', 'biblioteca.escuela.lab'],
  };
  $effect(() => {
    if (!TYPES.includes(f.type)) f.type = TYPES[0];
  });
  const h = $derived(HELP[f.type] ?? HELP.A);
  const ORDER: RType[] = ['SOA', 'NS', 'MX', 'TXT', 'A', 'AAAA', 'CNAME', 'PTR'];
  const rows = $derived.by(() => {
    if (!z) return [] as { r: RR; i: number }[];
    const zz = z;
    return zz.rrs
      .map((r, i) => ({ r, i }))
      .sort((a, b) => (a.r.name === zz.origin ? 0 : 1) - (b.r.name === zz.origin ? 0 : 1) || (zz.rev ? Number(relOf(zz, a.r.name)) - Number(relOf(zz, b.r.name)) : relOf(zz, a.r.name).localeCompare(relOf(zz, b.r.name))) || ORDER.indexOf(a.r.type) - ORDER.indexOf(b.r.type));
  });
  const file = $derived(z ? (z.rev ? '/etc/bind/db.192.168.10' : '/etc/bind/db.escuela.lab') : '');
  const mail = (s: string) => s.replace('.', '@');

  const SH = 'text-[16px] font-bold mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const INP = 'leading-[inherit] font-mono text-[14.5px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const TOG = 'flex gap-2 items-center py-1 px-3 rounded-full border-[1.5px] text-[13.5px] font-semibold cursor-pointer';
  const NAV = 'w-full max-md:w-auto text-left flex gap-2 items-center py-1.5 px-2.5 rounded-lg border-[1.5px] border-transparent cursor-pointer text-[14px] text-ink-2 bg-transparent hover:bg-paper-2 aria-[current=page]:bg-ink aria-[current=page]:text-paper aria-[current=page]:border-ink';
  const GRP = 'm-0 mt-2.5 mb-1 text-[12.5px] font-semibold text-mute';
  const KTY: Record<string, string> = { A: 'bg-acc-t text-acc-d', AAAA: 'bg-acc-t text-acc-d', CNAME: 'bg-l2 text-ink', MX: 'bg-ok-t text-ok-ink', TXT: 'bg-paper-3 text-ink', NS: 'bg-warn-t text-warn-ink', PTR: 'bg-l2 text-ink', SOA: 'bg-paper-3 text-ink' };
  const DOT = (on: boolean) => ['size-2.5 rounded-full', on ? 'bg-ok' : 'bg-bad'];
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start" data-srv-view>
  {#if !srv || !S}
    <p class="text-mute">En este escenario no hay servidor DNS.</p>
  {:else}
    <div class="flex flex-wrap gap-3 items-center justify-between">
      <div>
        <h2 class="m-0 text-[19px]">Servidor DNS de la escuela</h2>
        <p class="m-0 text-[13.5px] text-mute"><code>{S.fqdn}</code> en <code>{srv.ip}</code>, con BIND 9. Escucha en el puerto 53 (UDP y TCP).</p>
      </div>
      <button class={[TOG, S.on ? 'border-ok bg-ok-t text-ok-ink' : 'border-bad bg-bad-t text-bad-ink']} role="switch" aria-checked={S.on} onclick={() => setService(!S.on)} data-service>
        <span class={DOT(S.on)}></span>{S.on ? 'named en marcha' : 'named parado'}
      </button>
    </div>

    <div class="grid grid-cols-[230px_minmax(0,1fr)] max-md:grid-cols-1 gap-4 items-start">
      <nav class="rounded-xl border-[1.5px] border-line bg-sheet-2 p-2 max-md:flex max-md:flex-wrap max-md:gap-1" aria-label="Partes del servidor">
        <p class="{GRP} max-md:hidden">Zonas directas</p>
        {#each S.zones.filter((x) => !x.rev) as x (x.id)}
          <button class={NAV} aria-current={G.tab === 'z:' + x.id ? 'page' : undefined} onclick={() => nav('z:' + x.id)} data-srv-nav={'z:' + x.id}><span aria-hidden="true">▸</span><span class="font-mono text-[13.5px] truncate">{x.origin}</span></button>
        {/each}
        <p class="{GRP} max-md:hidden">Zonas inversas</p>
        {#each S.zones.filter((x) => x.rev) as x (x.id)}
          <button class={NAV} aria-current={G.tab === 'z:' + x.id ? 'page' : undefined} onclick={() => nav('z:' + x.id)} data-srv-nav={'z:' + x.id}><span aria-hidden="true">▸</span><span class="font-mono text-[13px] truncate" title={x.origin}>{x.origin.replace('.in-addr.arpa', '')}<span class="text-mute">.in-addr…</span></span></button>
        {/each}
        <p class="{GRP} max-md:hidden">El servidor</p>
        <button class={NAV} aria-current={G.tab === 'cache' ? 'page' : undefined} onclick={() => nav('cache')} data-srv-nav="cache">Caché <span class="ml-auto font-mono text-[12.5px]">{cache.length}</span></button>
        <button class={NAV} aria-current={G.tab === 'log' ? 'page' : undefined} onclick={() => nav('log')} data-srv-nav="log">Registro de consultas</button>
        <button class={NAV} aria-current={G.tab === 'opts' ? 'page' : undefined} onclick={() => nav('opts')} data-srv-nav="opts">Opciones <span class={['ml-auto', ...DOT(S.recursion)]} aria-hidden="true"></span></button>
      </nav>

      <section class="min-w-0">
        {#if z}
          <div class="flex flex-wrap gap-x-4 gap-y-1 items-baseline">
            <h3 class="m-0 text-[18px] font-mono break-all" data-zone-title>{z.origin}</h3>
            <span class="text-[13.5px] text-mute">zona {z.rev ? 'inversa' : 'directa'}, principal (master), en <code>{file}</code></span>
          </div>
          <dl class="grid grid-cols-[repeat(auto-fit,minmax(128px,1fr))] gap-2 mt-2 mb-0" data-soa>
            <div class="rounded-lg border border-line bg-sheet-2 py-1 px-2.5"><dt class="text-[12px] text-mute">Número de serie</dt><dd class="m-0 font-mono font-bold text-[14.5px]" data-serial>{z.serial}</dd></div>
            <div class="rounded-lg border border-line bg-sheet-2 py-1 px-2.5"><dt class="text-[12px] text-mute">Servidor principal</dt><dd class="m-0 font-mono text-[13.5px] break-all">{z.mname}</dd></div>
            <div class="rounded-lg border border-line bg-sheet-2 py-1 px-2.5"><dt class="text-[12px] text-mute">Responsable</dt><dd class="m-0 font-mono text-[13.5px] break-all">{mail(z.rname)}</dd></div>
            <div class="rounded-lg border border-line bg-sheet-2 py-1 px-2.5"><dt class="text-[12px] text-mute">TTL por defecto</dt><dd class="m-0 font-mono text-[13.5px]">{z.ttl} s ({dur(z.ttl)})</dd></div>
            <div class="rounded-lg border border-line bg-sheet-2 py-1 px-2.5"><dt class="text-[12px] text-mute">TTL negativo</dt><dd class="m-0 font-mono text-[13.5px]">{z.neg} s ({dur(z.neg)})</dd></div>
          </dl>

          <h3 class={SH}>Registros <span class="font-normal text-[13.5px] text-mute">{z.rrs.length}, más el SOA</span></h3>
          <div class="overflow-x-auto">
            <table class="w-full min-w-[520px] border-collapse text-[13.5px]" data-rrs>
              <thead><tr><th class={TH}>Nombre</th><th class={TH}>Tipo</th><th class={TH}>Valor</th><th class={TH}>TTL</th><th class={TH}><span class="sr-only">Acciones</span></th></tr></thead>
              <tbody>
                {#each rows as { r, i } (i + r.name + r.type + r.value)}
                  <tr data-rr={`${relOf(z, r.name)} ${r.type}`} class={idx === i ? 'bg-acc-t' : ''}>
                    <td class={TD}><code class="font-bold">{relOf(z, r.name)}</code></td>
                    <td class={TD}><span class={['rounded-md py-px px-1.5 font-mono text-[12.5px] font-bold', KTY[r.type]]}>{r.type}</span></td>
                    <td class="{TD} font-mono text-[13px] whitespace-nowrap">{valOut(r)}</td>
                    <td class="{TD} font-mono text-[12.5px] whitespace-nowrap {r.ttl === z.ttl ? 'text-mute' : 'font-bold'}">{r.ttl}</td>
                    <td class="{TD} whitespace-nowrap text-right">
                      <button class="border-0 bg-transparent cursor-pointer text-ink-2 underline hover:text-acc-d text-[13px] px-1" onclick={() => edit(i)} data-edit-rr={`${relOf(z, r.name)} ${r.type}`}>Editar</button>
                      <button class="border-0 bg-transparent cursor-pointer text-mute hover:text-bad-ink px-1" aria-label={`Borrar ${relOf(z, r.name)} ${r.type}`} onclick={() => del(i)} data-del-rr={`${relOf(z, r.name)} ${r.type}`}>✕</button>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>

          <h3 class={SH}>{idx >= 0 ? 'Editar el registro' : 'Nuevo registro'} <span class="font-normal text-[13.5px] text-mute">{f.type}: {h[0]}</span></h3>
          <div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.4fr)] max-sm:grid-cols-2 gap-2 items-end" data-rr-form>
            <label class={LBL}>Nombre<input class={INP} bind:value={f.name} data-f="rname" placeholder={h[1]} autocomplete="off" spellcheck="false" /></label>
            <label class={LBL}>Tipo
              <select class="appearance-auto {INP} font-body" bind:value={f.type} data-f="rtype">
                {#each TYPES as t (t)}<option value={t}>{t}</option>{/each}
              </select>
            </label>
            <label class="{LBL} max-sm:col-span-2">Valor<input class={INP} bind:value={f.value} data-f="rval" placeholder={h[2]} autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && save()} /></label>
            {#if f.type === 'MX'}
              <label class={LBL}>Prioridad<input class={INP} bind:value={f.pri} data-f="rpri" placeholder="10" inputmode="numeric" autocomplete="off" /></label>
            {/if}
            <label class={LBL}>TTL en segundos<input class={INP} bind:value={f.ttl} data-f="rttl" placeholder={String(z.ttl)} inputmode="numeric" autocomplete="off" /></label>
            <div class="flex gap-2 items-end">
              <button class="btn sm acc" onclick={save} data-save-rr>{idx >= 0 ? 'Guardar' : 'Añadir'}</button>
              {#if idx >= 0}<button class="btn sm ghost" onclick={reset} data-cancel-rr>Cancelar</button>{/if}
            </div>
          </div>
          <p class="mt-2 mb-0 text-[13px] text-mute">{#if z.rev}En el nombre va el último número de la IP: <code>30</code> es <code>192.168.10.30</code>. En el valor, el nombre completo (si pones solo <code>biblioteca</code> se completa con <code>.{DOM}</code>).{:else}Un nombre sin punto final se completa con la zona: <code>biblioteca</code> es <code>biblioteca.{z.origin}</code>; <code>@</code> es la zona misma. Cada cambio sube el número de serie.{/if}</p>

          <h3 class={SH}>El archivo de la zona <span class="font-normal text-[13.5px] text-mute">{file}</span></h3>
          <pre class="m-0 rounded-xl bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.55] py-2 px-3 max-h-[320px] overflow-auto whitespace-pre" data-zonefile>{#each zoneText(z) as l, k (k)}<span class={l.startsWith('$') ? 'text-term-key' : /; serie/.test(l) ? 'text-term-hl' : ''}>{l}</span>{'\n'}{/each}</pre>
        {:else if G.tab === 'cache'}
          <div class="flex flex-wrap gap-3 items-center justify-between">
            <div>
              <h3 class="m-0 text-[18px]">Caché</h3>
              <p class="m-0 text-[13.5px] text-mute">Lo que ha averiguado preguntando fuera, guardado mientras dure su TTL. Reloj: {clock(now)}.</p>
            </div>
            <button class="btn sm" onclick={() => (flushSrv(), toast('Caché vaciada (rndc flush).', 'g'))} disabled={!cache.length} data-flush>Vaciar la caché</button>
          </div>
          {#if cache.length}
            <div class="overflow-x-auto mt-2">
              <table class="w-full border-collapse text-[13.5px]" data-cache>
                <thead><tr><th class={TH}>Nombre</th><th class={TH}>Tipo</th><th class={TH}>Valor</th><th class={TH}>Le quedan</th></tr></thead>
                <tbody>
                  {#each cache as e (e.name + e.type)}
                    <tr data-centry={`${e.name} ${e.type}`}>
                      <td class={TD}><code class="font-bold break-all">{e.name || '.'}</code></td>
                      <td class={TD}><span class={['rounded-md py-px px-1.5 font-mono text-[12.5px] font-bold', KTY[e.type]]}>{e.type}</span>{#if e.glue}<span class="ml-1 text-[12px] text-mute">referencia</span>{/if}</td>
                      <td class="{TD} font-mono text-[13px] break-all">{#if e.rrs.length}{e.rrs.map((r) => valOut(r)).join(', ')}{:else}<span class="text-warn-ink font-semibold">{e.rcode === 'NXDOMAIN' ? 'no existe (NXDOMAIN)' : 'sin registros de ese tipo'}</span>{/if}</td>
                      <td class="{TD} whitespace-nowrap font-mono text-[13px] {e.exp - now < 60 ? 'text-bad-ink font-bold' : ''}">{dur(e.exp - now)}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {:else}
            <p class="mt-3 text-[14px] text-mute">Vacía. Pregunta por un nombre de fuera (por ejemplo <code>www.umcc.cu</code>) y vuelve: verás aquí la respuesta y las referencias que guardó por el camino.</p>
          {/if}
          <p class="mt-3 mb-0 text-[13px] text-mute">Las de tipo NS con «referencia» son atajos: quién lleva <code>.cu</code> o <code>umcc.cu</code>. Con ellas no hace falta volver a preguntar a la raíz.</p>
        {:else if G.tab === 'log'}
          <h3 class="m-0 text-[18px]">Registro de consultas</h3>
          <p class="m-0 mb-2 text-[13.5px] text-mute">Lo mismo que <code>sudo journalctl -u named</code>: quién pregunta qué, y lo que hace el servidor.</p>
          <div class="rounded-xl bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.55] py-2 px-3 max-h-[420px] overflow-auto" data-qlog>
            {#each G.S.sc.log.slice(-40) as l, k (k)}
              <div class={['whitespace-pre-wrap wrap-anywhere', /denied|SERVFAIL|shutting/.test(l) ? 'text-term-err' : /loaded|starting|succeeded/.test(l) ? 'text-term-ok' : '']}>{l}</div>
            {:else}
              <div class="text-term-mute">Sin consultas todavía.</div>
            {/each}
          </div>
        {:else}
          <h3 class="m-0 text-[18px]">Opciones</h3>
          <div class="grid gap-3 mt-2">
            <div class="flex flex-wrap gap-3 items-center justify-between rounded-xl border-[1.5px] border-line bg-sheet-2 py-2 px-3">
              <div class="min-w-0 flex-1">
                <b class="text-[15px]">Recursión para la red de la escuela</b>
                <p class="m-0 text-[13.5px] text-ink-2">Si está activa, el servidor busca por Internet los nombres que no son suyos (<code>www.umcc.cu</code>). Si no, solo contesta los de sus zonas y a lo demás responde REFUSED.</p>
              </div>
              <button class={[TOG, S.recursion ? 'border-ok bg-ok-t text-ok-ink' : 'border-bad bg-bad-t text-bad-ink']} role="switch" aria-checked={S.recursion} onclick={() => setRecursion(!S.recursion)} data-recursion>
                <span class={DOT(S.recursion)}></span>{S.recursion ? 'Recursión activa' : 'Sin recursión'}
              </button>
            </div>
            <div class="flex flex-wrap gap-3 items-center justify-between rounded-xl border-[1.5px] border-line bg-sheet-2 py-2 px-3">
              <div class="min-w-0 flex-1">
                <b class="text-[15px]">Reenviadores (forwarders)</b>
                <p class="m-0 text-[13.5px] text-ink-2">Ninguno: pregunta él mismo, empezando por los servidores raíz que trae apuntados (<code>named.root</code>).</p>
              </div>
            </div>
          </div>
          <h3 class={SH}>named.conf.options</h3>
          <pre class="m-0 rounded-xl bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.55] py-2 px-3 overflow-auto" data-options>options {'{'}
        directory "/var/cache/bind";
        listen-on {'{'} any; {'}'};
<span class="text-term-mute">        // a quién le hace el trabajo de buscar nombres de fuera</span>
        recursion <span class={S.recursion ? 'text-term-ok' : 'text-term-err'}>{S.recursion ? 'yes' : 'no'}</span>;
        allow-recursion {'{'} <span class={S.recursion ? 'text-term-ok' : 'text-term-err'}>{S.recursion ? 'localnets' : 'none'}</span>; {'}'};
        dnssec-validation auto;
{'}'};</pre>
        {/if}
      </section>
    </div>
  {/if}
</div>
