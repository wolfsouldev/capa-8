<script lang="ts">
  // El panel del servidor: sus servicios (en marcha o parados, en qué puerto y en qué dirección escuchan),
  // los sockets como los enseña ss, el cortafuegos (como ufw) y el registro del sistema.
  import { G, ev, srv, setSvc, saveListen, setFw, setFwDef, addRule, delRule, ufwStatus, sockets, svcName, fwTxt, clock, nameOf, PCA_IP, type Bind, type RuleForm } from './store.svelte';
  import { toast } from '../shell/ui.svelte';

  const h = $derived(srv());
  const socks = $derived(h ? sockets(G.S.sc, h.id) : []);
  function nav(id: string) {
    G.tab = id;
    ev('srv-tab-' + id);
  }

  // ---------- servicios ----------
  /** lo que se está editando de cada servicio: puerto y dirección de cada escucha */
  let draft = $state<Record<string, { port: string; addr: Bind }[]>>({});
  const cur = (id: string) => draft[id] ?? h?.svcs.find((s) => s.id === id)?.ls.map((l) => ({ port: String(l.port), addr: l.addr })) ?? [];
  function edit(id: string, k: number, f: 'port' | 'addr', v: string) {
    const d = cur(id).map((x) => ({ ...x }));
    if (f === 'port') d[k].port = v;
    else d[k].addr = v as Bind;
    draft[id] = d;
  }
  const dirty = (id: string) => {
    const s = h?.svcs.find((x) => x.id === id);
    return !!draft[id] && !!s && JSON.stringify(draft[id]) !== JSON.stringify(s.ls.map((l) => ({ port: String(l.port), addr: l.addr })));
  };
  function save(id: string) {
    const e = saveListen(id, cur(id));
    if (e) return toast(e, 'e');
    delete draft[id];
    const s = h?.svcs.find((x) => x.id === id);
    toast(`${s?.unit} reiniciado: escucha en ${s?.ls.map((l) => `${l.addr}:${l.port}/${l.proto}`).join(', ')}.`, 'g');
  }
  function toggle(id: string, on: boolean) {
    const e = setSvc(id, on);
    if (e) return toast(e, 'e');
    const s = h?.svcs.find((x) => x.id === id);
    toast(`${s?.unit}: ${on ? 'en marcha' : 'parado'}.`, 'g');
  }
  const CONF: Record<string, (ls: { port: string; addr: Bind }[]) => [string, string]> = {
    sshd: (l) => ['/etc/ssh/sshd_config', `Port ${l[0]?.port}\nListenAddress ${l[0]?.addr}`],
    nginx: (l) => ['/etc/nginx/sites-enabled/intranet', `listen ${l[0]?.addr === '0.0.0.0' ? '' : l[0]?.addr + ':'}${l[0]?.port};\nlisten ${l[1]?.addr === '0.0.0.0' ? '' : l[1]?.addr + ':'}${l[1]?.port} ssl;`],
    mariadb: (l) => ['/etc/mysql/mariadb.conf.d/50-server.cnf', `port         = ${l[0]?.port}\nbind-address = ${l[0]?.addr}`],
    named: (l) => ['/etc/bind/named.conf.options', `listen-on port ${l[0]?.port} { ${l[0]?.addr === '0.0.0.0' ? 'any' : l[0]?.addr}; };`],
    chronyd: (l) => ['/etc/chrony/chrony.conf', `port ${l[0]?.port}\nallow 192.168.10.0/24`],
    notas: (l) => ['/etc/notas/config.json', `{ "host": "${l[0]?.addr}", "port": ${l[0]?.port} }`],
    telnet: (l) => ['/etc/inetd.conf', `${svcName(Number(l[0]?.port), 'tcp') || l[0]?.port}  stream  tcp  nowait  root  /usr/sbin/telnetd`],
    redis: (l) => ['/etc/redis/redis.conf', `bind ${l[0]?.addr}\nport ${l[0]?.port}\nprotected-mode no`],
  };

  // ---------- sockets ----------
  let sf = $state<'all' | 'listen' | 'conn' | 'tcp' | 'udp'>('all');
  const shown = $derived(socks.filter((s) => (sf === 'listen' ? s.st === 'LISTEN' || s.st === 'UNCONN' : sf === 'conn' ? s.st !== 'LISTEN' && s.st !== 'UNCONN' : sf === 'tcp' ? s.proto === 'tcp' : sf === 'udp' ? s.proto === 'udp' : true)));
  const ST: Record<string, string> = { ESTABLISHED: 'ESTAB', 'SYN-RECEIVED': 'SYN-RECV' };
  const stK = (s: string) => (s === 'LISTEN' || s === 'UNCONN' ? 'bg-sheet-2 text-ink border border-line-2' : s === 'ESTABLISHED' ? 'bg-ok-t text-ok-ink' : 'bg-warn-t text-warn-ink');

  // ---------- cortafuegos ----------
  let rf = $state<RuleForm>({ act: 'allow', proto: 'tcp', port: '', from: '' });
  function add() {
    const e = addRule(rf);
    if (e) return toast(e, 'e');
    toast(`Regla añadida: ${fwTxt({ act: rf.act, proto: rf.proto, port: Number(rf.port), from: rf.from.trim() || undefined })}.`, 'g');
    rf = { ...rf, port: '', from: '' };
  }
  function fwToggle() {
    if (!h) return;
    const on = !h.fw.on;
    setFw(on);
    if (on && h.fw.def === 'drop' && !h.fw.rules.some((r) => r.port === 22 && r.act === 'allow')) toast('Cortafuegos activo. Ojo: sin una regla que permita el 22, nadie podrá entrar por SSH (ni tú desde casa).', 'e');
    else toast(on ? 'Cortafuegos activo.' : 'Cortafuegos parado: todo lo que llega pasa.', 'g');
  }
  const ACT: Record<string, [string, string]> = { allow: ['permitir', 'text-ok-ink'], drop: ['descartar', 'text-bad-ink'], reject: ['rechazar', 'text-warn-ink'] };

  const SH = 'text-[16px] font-bold mt-4 mb-2 mx-0 pb-1 [border-bottom:1.5px_dashed_var(--line-2)]';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const INP = 'leading-[inherit] font-mono text-[14.5px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const SEL = 'leading-[inherit] font-body text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 max-w-full';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 align-top';
  const TOG = 'flex gap-2 items-center py-1 px-3 rounded-full border-[1.5px] text-[13.5px] font-semibold cursor-pointer whitespace-nowrap';
  const NAV = 'w-full max-md:w-auto text-left flex gap-2 items-center py-1.5 px-2.5 rounded-lg border-[1.5px] border-transparent cursor-pointer text-[14px] text-ink-2 bg-transparent hover:bg-paper-2 aria-[current=page]:bg-ink aria-[current=page]:text-paper aria-[current=page]:border-ink';
  const DOT = (on: boolean) => ['size-2.5 rounded-full flex-none', on ? 'bg-ok' : 'bg-bad'];
  const CHIP = 'border-[1.5px] border-line bg-sheet-2 text-ink-2 text-[12.5px] py-0.5 px-2 rounded-full cursor-pointer whitespace-nowrap hover:border-ink aria-pressed:border-acc aria-pressed:text-acc-d';
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start" data-srv-view>
  {#if !h}
    <p class="text-mute">En este escenario no hay servidor.</p>
  {:else}
    <div class="flex flex-wrap gap-3 items-center justify-between">
      <div>
        <h2 class="m-0 text-[19px]">Servidor de la escuela</h2>
        <p class="m-0 text-[13.5px] text-mute"><code>{h.fqdn}</code> en <code>{h.ip}</code>, con Debian 12. Una IP y muchos programas, cada uno en su puerto.</p>
      </div>
      <span class={['rounded-full border-[1.5px] py-1 px-3 text-[13.5px] font-semibold', h.on ? 'border-ok bg-ok-t text-ok-ink' : 'border-bad bg-bad-t text-bad-ink']}>{h.on ? 'encendido' : 'apagado'}</span>
    </div>

    <div class="grid grid-cols-[210px_minmax(0,1fr)] max-md:grid-cols-1 gap-4 items-start">
      <nav class="rounded-xl border-[1.5px] border-line bg-sheet-2 p-2 grid gap-0.5 max-md:flex max-md:flex-wrap max-md:gap-1" aria-label="Partes del servidor">
        <button class={NAV} aria-current={G.tab === 'svcs' ? 'page' : undefined} onclick={() => nav('svcs')} data-srv-nav="svcs">Servicios <span class="ml-auto font-mono text-[12.5px]">{h.svcs.filter((s) => s.on).length}/{h.svcs.length}</span></button>
        <button class={NAV} aria-current={G.tab === 'socks' ? 'page' : undefined} onclick={() => nav('socks')} data-srv-nav="socks">Conexiones <span class="ml-auto font-mono text-[12.5px]">{socks.filter((s) => s.st !== 'LISTEN' && s.st !== 'UNCONN').length}</span></button>
        <button class={NAV} aria-current={G.tab === 'fw' ? 'page' : undefined} onclick={() => nav('fw')} data-srv-nav="fw">Cortafuegos <span class={['ml-auto', ...DOT(h.fw.on)]} aria-hidden="true"></span></button>
        <button class={NAV} aria-current={G.tab === 'log' ? 'page' : undefined} onclick={() => nav('log')} data-srv-nav="log">Registro</button>
      </nav>

      <section class="min-w-0">
        {#if G.tab === 'svcs'}
          <h3 class="m-0 text-[18px]">Servicios</h3>
          <p class="m-0 mb-2 text-[13.5px] text-mute">Lo mismo que <code>systemctl</code> y los archivos de configuración de cada programa. Cambiar el puerto o la dirección reinicia el servicio.</p>
          <div class="grid gap-2" data-svcs>
            {#each h.svcs as s (s.id)}
              {@const d = cur(s.id)}
              {@const cf = CONF[s.id]?.(d)}
              <article class={['rounded-xl border-[1.5px] py-2 px-3 grid gap-1.5', s.on ? 'border-line bg-sheet' : 'border-line bg-paper-2']} data-svc-card={s.id}>
                <div class="flex flex-wrap gap-x-3 gap-y-1 items-center">
                  <b class="text-[16px]">{s.name}</b>
                  <code class="text-[13px] text-ink-2">{s.unit}</code>
                  <button class={[TOG, 'ml-auto', s.on ? 'border-ok bg-ok-t text-ok-ink' : 'border-bad bg-bad-t text-bad-ink']} role="switch" aria-checked={s.on} onclick={() => toggle(s.id, !s.on)} data-svc-toggle={s.id}>
                    <span class={DOT(s.on)}></span>{s.on ? 'en marcha' : 'parado'}
                  </button>
                </div>
                <p class="m-0 text-[13.5px] text-ink-2">{s.desc} <span class="text-mute">Proceso <code>{s.proc}</code>{s.on ? `, PID ${s.pid}` : ''}.</span></p>
                <div class="grid gap-1.5">
                  {#each d as l, k (k)}
                    <div class="flex flex-wrap gap-2 items-end">
                      <span class="font-mono text-[13px] font-bold rounded-md bg-paper-2 py-1 px-2 self-end">{s.ls[k].proto.toUpperCase()}</span>
                      <label class={LBL}>Escucha en
                        <select class="appearance-auto {SEL}" value={l.addr} onchange={(e) => edit(s.id, k, 'addr', (e.currentTarget as HTMLSelectElement).value)} data-bind={`${s.id}-${k}`}>
                          <option value="0.0.0.0">0.0.0.0, todas las direcciones</option>
                          <option value="127.0.0.1">127.0.0.1, solo este equipo</option>
                        </select>
                      </label>
                      <label class={LBL}>Puerto
                        <input class="{INP} w-[96px]" value={l.port} oninput={(e) => edit(s.id, k, 'port', (e.currentTarget as HTMLInputElement).value)} inputmode="numeric" autocomplete="off" data-port={`${s.id}-${k}`} onkeydown={(e) => e.key === 'Enter' && save(s.id)} />
                      </label>
                      {#if svcName(Number(l.port), s.ls[k].proto)}<span class="text-[12.5px] text-mute self-center">«{svcName(Number(l.port), s.ls[k].proto)}» en /etc/services</span>{/if}
                    </div>
                  {/each}
                </div>
                {#if dirty(s.id)}
                  <div class="flex gap-2 items-center">
                    <button class="btn sm acc" onclick={() => save(s.id)} data-svc-save={s.id}>Guardar y reiniciar</button>
                    <button class="btn sm ghost" onclick={() => delete draft[s.id]}>Deshacer</button>
                  </div>
                {/if}
                {#if cf}
                  <p class="m-0 text-[12.5px] text-mute">En <code>{cf[0]}</code>:</p>
                  <pre class="m-0 rounded-lg bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.5] py-1.5 px-2.5 overflow-auto" data-conf={s.id}>{cf[1]}</pre>
                {/if}
              </article>
            {/each}
          </div>
        {:else if G.tab === 'socks'}
          <h3 class="m-0 text-[18px]">Conexiones</h3>
          <p class="m-0 mb-2 text-[13.5px] text-mute">Lo mismo que <code>sudo ss -tuanp</code>: cada socket con su dirección y puerto, el del otro lado y el programa. Un servicio escucha (<b>LISTEN</b>, o <b>UNCONN</b> en UDP) y cada cliente que llega abre una conexión nueva en el mismo puerto.</p>
          <div class="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Filtrar">
            {#each [['all', 'Todos'], ['listen', 'Escuchando'], ['conn', 'Conexiones'], ['tcp', 'TCP'], ['udp', 'UDP']] as [k, t] (k)}
              <button class={CHIP} aria-pressed={sf === k} onclick={() => ((sf = k as typeof sf), ev('socks-filter-' + k))} data-sf={k}>{t}</button>
            {/each}
          </div>
          <div class="overflow-x-auto">
            <table class="w-full min-w-[560px] border-collapse text-[13.5px]" data-socks>
              <thead><tr><th class={TH}>Proto</th><th class={TH}>Estado</th><th class={TH}>Local</th><th class={TH}>Del otro lado</th><th class={TH}>Programa</th></tr></thead>
              <tbody>
                {#each shown as s, k (k + s.laddr + s.lport + s.paddr + s.pport + s.st)}
                  <tr data-sock={`${s.proto} ${s.st} ${s.lport}`}>
                    <td class="{TD} font-mono font-bold">{s.proto}</td>
                    <td class={TD}><span class={['rounded py-px px-1.5 font-mono text-[12.5px] font-bold', stK(s.st)]}>{ST[s.st] ?? s.st}</span></td>
                    <td class="{TD} font-mono whitespace-nowrap">{s.laddr}:<b>{s.lport}</b></td>
                    <td class="{TD} font-mono whitespace-nowrap">{s.pport === '*' ? `${s.paddr}:*` : `${s.paddr}:${s.pport}`}{#if s.pport !== '*'}<span class="font-body text-[12px] text-mute"> {nameOf(G.S.sc.hosts.find((x) => x.ip === s.paddr)?.id ?? '')}</span>{/if}</td>
                    <td class="{TD} font-mono text-[13px]">{s.proc || '-'}</td>
                  </tr>
                {:else}
                  <tr><td class="{TD} text-mute" colspan="5">Nada con ese filtro.</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
          <p class="mt-2 mb-0 text-[13px] text-mute">Las que salen en <b>TIME-WAIT</b> ya están cerradas: el que cerró primero las guarda {60} s por si llega un segmento rezagado.</p>
        {:else if G.tab === 'fw'}
          <div class="flex flex-wrap gap-3 items-center justify-between">
            <div>
              <h3 class="m-0 text-[18px]">Cortafuegos</h3>
              <p class="m-0 text-[13.5px] text-mute">Como <code>ufw</code>: las reglas se miran en orden y gana la primera que encaje. Lo que no encaja con ninguna sigue la política por defecto.</p>
            </div>
            <button class={[TOG, h.fw.on ? 'border-ok bg-ok-t text-ok-ink' : 'border-line-2 bg-sheet text-ink-2']} role="switch" aria-checked={h.fw.on} onclick={fwToggle} data-fw>
              <span class={DOT(h.fw.on)}></span>{h.fw.on ? 'Activo' : 'Inactivo'}
            </button>
          </div>
          <label class="flex flex-wrap gap-2 items-center mt-3 text-[14px]">Lo que llega y no casa con ninguna regla:
            <select class="appearance-auto" value={h.fw.def} onchange={(e) => setFwDef((e.currentTarget as HTMLSelectElement).value as 'allow' | 'drop')} data-fw-def>
              <option value="drop">se descarta (deny)</option>
              <option value="allow">pasa (allow)</option>
            </select>
          </label>
          <h3 class={SH}>Reglas <span class="font-normal text-[13.5px] text-mute">{h.fw.rules.length}</span></h3>
          {#if h.fw.rules.length}
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-[13.5px]" data-fw-rules>
                <thead><tr><th class={TH}>N.º</th><th class={TH}>Acción</th><th class={TH}>Puerto</th><th class={TH}>Desde</th><th class={TH}><span class="sr-only">Borrar</span></th></tr></thead>
                <tbody>
                  {#each h.fw.rules as r, k (k + fwTxt(r))}
                    <tr data-rule={fwTxt(r)}>
                      <td class="{TD} font-mono">[{k + 1}]</td>
                      <td class="{TD} font-semibold {ACT[r.act][1]}">{ACT[r.act][0]}</td>
                      <td class="{TD} font-mono font-bold">{r.port}{r.proto === 'any' ? '' : '/' + r.proto}</td>
                      <td class="{TD} font-mono">{r.from ?? 'cualquiera'}</td>
                      <td class="{TD} text-right"><button class="border-0 bg-transparent cursor-pointer text-mute hover:text-bad-ink px-1" aria-label={`Borrar la regla ${k + 1}`} onclick={() => delRule(k)} data-fw-del={k}>✕</button></td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {:else}
            <p class="m-0 text-[14px] text-mute">Ninguna.</p>
          {/if}
          <h3 class={SH}>Nueva regla</h3>
          <div class="flex flex-wrap gap-2 items-end" data-fw-form>
            <label class={LBL}>Acción
              <select class="appearance-auto {SEL}" bind:value={rf.act} data-f="fact">
                <option value="allow">permitir</option><option value="reject">rechazar (RST)</option><option value="drop">descartar (sin respuesta)</option>
              </select>
            </label>
            <label class={LBL}>Protocolo
              <select class="appearance-auto {SEL}" bind:value={rf.proto} data-f="fproto">
                <option value="tcp">TCP</option><option value="udp">UDP</option><option value="any">los dos</option>
              </select>
            </label>
            <label class={LBL}>Puerto<input class="{INP} w-[96px]" bind:value={rf.port} inputmode="numeric" autocomplete="off" placeholder="8080" data-f="fport" onkeydown={(e) => e.key === 'Enter' && add()} /></label>
            <label class={LBL}>Desde (vacío: cualquiera)<input class="{INP} w-[170px]" bind:value={rf.from} autocomplete="off" spellcheck="false" placeholder={PCA_IP} data-f="ffrom" onkeydown={(e) => e.key === 'Enter' && add()} /></label>
            <button class="btn sm acc" onclick={add} data-fw-add>Añadir</button>
          </div>
          <p class="mt-2 mb-0 text-[13px] text-mute"><b>Rechazar</b> contesta al momento (el cliente ve «conexión rechazada»). <b>Descartar</b> no contesta nada (el cliente espera hasta el «tiempo agotado»): da menos pistas a un atacante, pero también a ti.</p>
          <h3 class={SH}>sudo ufw status numbered</h3>
          <pre class="m-0 rounded-xl bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.55] py-2 px-3 overflow-auto" data-ufw>{#each ufwStatus(h, true, true) as l, k (k)}{#each l as [t, c2], j (j)}<span class={c2 === 'ok' ? 'text-term-ok' : c2 === 'err' ? 'text-term-err' : c2 === 'warn' ? 'text-term-warn' : c2 === 'key' ? 'text-term-key' : c2 === 'mute' ? 'text-term-mute' : ''}>{t}</span>{/each}{'\n'}{/each}</pre>
        {:else}
          <h3 class="m-0 text-[18px]">Registro</h3>
          <p class="m-0 mb-2 text-[13.5px] text-mute">Lo que apuntan el sistema y los servicios: <code>sudo journalctl</code>. Los bloqueos del cortafuegos salen como <code>[UFW BLOCK]</code>.</p>
          <div class="rounded-xl bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.55] py-2 px-3 max-h-[440px] overflow-auto" data-slog>
            {#each G.S.sc.log.filter((x) => x.host === 'srv').slice(-40) as x, k (k)}
              <div class={['whitespace-pre-wrap wrap-anywhere', x.k === 'bad' ? 'text-term-err' : x.k === 'ok' ? 'text-term-ok' : '']}><span class="text-term-mute">Dec 14 {clock(x.t).split(' ')[1]} srv {x.src}:</span> {x.txt}</div>
            {:else}
              <div class="text-term-mute">Nada todavía. Conéctate a algún servicio, o prueba un puerto que el cortafuegos tire.</div>
            {/each}
          </div>
        {/if}
      </section>
    </div>
  {/if}
</div>
