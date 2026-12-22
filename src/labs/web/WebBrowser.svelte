<script lang="ts">
  import { G, gev } from './store.svelte';
  import { nav } from './run.svelte';
  import { BROWSER_ERR, ISSUER, fecha, hstsActive, USER, type Hop } from '../../engine/web';

  const t = $derived(G.br.trace);
  const last = $derived(t?.hops.at(-1) ?? null);
  const origin = $derived(last ? `${last.u.scheme}://${last.u.host}${(last.u.scheme === 'https' && last.u.port === 443) || (last.u.scheme === 'http' && last.u.port === 80) ? '' : ':' + last.u.port}` : '');
  /** el candado */
  const lock = $derived(!t || !last ? 'none' : t.res === 'tls' ? 'bad' : t.res !== 'ok' && t.res !== 'http' ? 'none' : last.u.scheme === 'https' ? (last.tls?.v === 'ok' ? 'ok' : 'bad') : 'http');
  const page = $derived(t?.final?.page ?? '');
  const host = $derived(last?.u.host ?? '');
  let adv = $state(false);
  let pass = $state(USER.p);
  $effect(() => {
    void t;
    adv = false;
  });
  function go(url = G.br.input) {
    if (!url.trim()) return;
    nav(url.trim());
  }
  function login() {
    nav(origin + '/login', { method: 'POST', body: `user=${USER.u}&pass=${encodeURIComponent(pass)}`.replace(/%21/g, '!') });
  }
  function bypass() {
    gev.add('bypass-click');
    nav(last!.url, { insecure: true });
  }
  function openCert() {
    G.br = { ...G.br, tab: 'cert', pop: true };
    gev.add('cert-view');
  }
  const sel = $derived(t?.hops[Math.min(G.br.sel, (t?.hops.length ?? 1) - 1)] as Hop | undefined);
  const tlsHop = $derived(sel?.tls ? sel : t?.hops.findLast((h) => h.tls));
  const status = (h: Hop) => (h.res ? (h.res.status === 307 ? '307 HSTS' : String(h.res.status)) : '(falló)');
  const stC = (h: Hop) => (!h.res ? 'text-bad-ink' : h.res.status >= 400 ? 'text-bad-ink' : h.res.status >= 300 ? 'text-warn-ink' : 'text-ok-ink');
  const BM = ['http://moodle.umcc.cu/', 'https://moodle.umcc.cu/', 'https://notas.umcc.cu/', 'http://notas.umcc.cu/'];
  const TAB = 'py-1.5 px-3 text-[13.5px] font-semibold border-b-2 cursor-pointer bg-transparent';
  const KV = 'grid grid-cols-[minmax(9em,auto)_1fr] gap-x-3 gap-y-0.5 m-0 font-mono text-[12.5px]';
</script>

<div class="flex-1 min-h-0 overflow-auto p-3 grid gap-3 auto-rows-max">
  <div class="rounded-xl border-[1.5px] border-line-2 bg-sheet overflow-hidden shadow-md" data-browser>
    <div class="flex items-center gap-2 py-2 px-3 bg-paper-2 border-b border-line">
      <span class="flex gap-1.5 mr-1" aria-hidden="true"><i class="w-3 h-3 rounded-full bg-bad"></i><i class="w-3 h-3 rounded-full bg-warn"></i><i class="w-3 h-3 rounded-full bg-ok"></i></span>
      <div class="flex-1 min-w-0 flex items-center gap-2 rounded-full bg-sheet border-[1.5px] border-line py-1 pl-2 pr-1">
        <button class={['flex-none inline-flex items-center gap-1 whitespace-nowrap rounded-full py-0.5 px-2 text-[12.5px] font-bold whitespace-nowrap cursor-pointer border-0', lock === 'ok' ? 'bg-ok-t text-ok-ink' : lock === 'bad' ? 'bg-bad-t text-bad-ink' : lock === 'http' ? 'bg-paper-2 text-ink-2' : 'bg-transparent text-mute']} onclick={openCert} disabled={!tlsHop} data-lock={lock} title="Ver el certificado">
          {#if lock === 'ok'}<svg viewBox="0 0 16 16" class="w-3.5 h-3.5" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" class="fill-current" /><path d="M5 7V5a3 3 0 0 1 6 0v2" class="fill-none stroke-current stroke-[1.8]" /></svg>
          {:else if lock === 'bad'}<svg viewBox="0 0 16 16" class="w-3.5 h-3.5" aria-hidden="true"><path d="M8 2l7 12H1z" class="fill-current" /></svg>No seguro
          {:else if lock === 'http'}No seguro{/if}
        </button>
        <input class="flex-1 min-w-0 border-0 bg-transparent font-mono text-[14px] text-ink outline-none" bind:value={G.br.input} onkeydown={(e) => e.key === 'Enter' && go()} spellcheck="false" autocomplete="off" aria-label="Dirección" data-url />
        <button class="btn sm pri" onclick={() => go()} disabled={G.busy} data-go>Ir</button>
      </div>
    </div>
    <div class="flex flex-wrap gap-x-1 gap-y-1 py-1 px-3 border-b border-line bg-sheet-2 text-[13px]">
      {#each BM as b (b)}<button class="btn sm ghost font-mono whitespace-nowrap" onclick={() => ((G.br.input = b), go(b))} disabled={G.busy} data-bm={b}>{b.replace(/\/$/, '')}</button>{/each}
    </div>

    <div class="min-h-[250px] p-5 text-[15px]" data-page={t ? (t.final ? page : t.res) : 'start'}>
      {#if !t}
        <p class="m-0 text-mute">Escribe una dirección arriba o usa un marcador. Abajo verás cada petición, con sus cabeceras.</p>
      {:else if t.res === 'tls'}
        <div class="max-w-[560px] grid gap-3">
          <svg viewBox="0 0 24 24" class="w-11 h-11" aria-hidden="true"><path d="M12 2l10 18H2z" class="fill-bad" /><path d="M12 9v5M12 17v.5" class="stroke-on-color stroke-2" stroke-linecap="round" /></svg>
          <h3 class="m-0 font-display text-[22px]">La conexión no es privada</h3>
          <p class="m-0 text-ink-2">Es posible que alguien esté intentando robar tu información de <b>{host}</b> (contraseñas, mensajes o tarjetas).</p>
          <p class="m-0 font-mono text-[13px] text-bad-ink font-bold">{t.v ? BROWSER_ERR[t.v] : ''}</p>
          <p class="m-0 text-[14px] text-ink-2">{t.why}.</p>
          {#if hstsActive(G.S, host)}
            <p class="m-0 text-[14px] rounded-lg bg-paper-2 py-2 px-3">No puedes visitar <b>{host}</b> ahora porque usa <b>HSTS</b>: el sitio pidió que nunca se entre sin un certificado válido. No hay botón para saltárselo.</p>
          {:else if !adv}
            <button class="btn sm ghost justify-self-start" onclick={() => (adv = true)} data-adv>Configuración avanzada</button>
          {:else}
            <p class="m-0 text-[14px]">Si sigues, la conexión irá cifrada, pero no sabrás con quién hablas.</p>
            <button class="btn sm ghost justify-self-start whitespace-nowrap text-bad-ink" onclick={bypass} data-bypass>Acceder a {host} (sitio no seguro)</button>
          {/if}
        </div>
      {:else if t.res === 'dns' || t.res === 'refused' || t.res === 'loop' || t.res === 'bad'}
        <div class="max-w-[560px] grid gap-2">
          <h3 class="m-0 font-display text-[22px]">No se puede acceder a este sitio</h3>
          <p class="m-0 text-ink-2">{t.res === 'dns' ? `No se ha encontrado la dirección IP de ${host}.` : t.res === 'refused' ? `${host} ha rechazado la conexión.` : t.res === 'loop' ? `${host} te ha redirigido demasiadas veces.` : 'La dirección no es válida.'}</p>
          <p class="m-0 font-mono text-[13px] text-mute">{t.res === 'dns' ? 'DNS_PROBE_FINISHED_NXDOMAIN' : t.res === 'refused' ? 'ERR_CONNECTION_REFUSED' : t.res === 'loop' ? 'ERR_TOO_MANY_REDIRECTS' : 'ERR_INVALID_URL'}</p>
          <p class="m-0 text-[14px] text-ink-2">{t.why}.</p>
        </div>
      {:else if page === 'm-home' || page === 'm-login' || page === 'm-login-bad' || page === 'm-my'}
        <div class="rounded-lg overflow-hidden border border-line">
          <div class="flex items-center justify-between py-2 px-4 bg-warn text-ink"><b class="font-display text-[17px]">Moodle UMCC</b><span class="text-[13px]">{page === 'm-my' ? 'Ana López' : 'Campus virtual'}</span></div>
          <div class="p-4 grid gap-3">
            {#if page === 'm-home'}
              <p class="m-0">Campus virtual de la Universidad de Matanzas. Entra con tu usuario para ver tus asignaturas.</p>
              <button class="btn pri sm justify-self-start" onclick={() => nav(origin + '/login')} disabled={G.busy} data-to-login>Entrar</button>
            {:else if page === 'm-my'}
              <h3 class="m-0 font-display text-[19px]">Área personal</h3>
              <p class="m-0">Hola, Ana. Tus asignaturas:</p>
              <ul class="m-0 pl-5 grid gap-0.5"><li>Redes de computadoras II</li><li>Sistemas operativos</li><li>Matemática discreta</li></ul>
              <button class="btn sm ghost justify-self-start" onclick={() => nav(origin + '/logout')} disabled={G.busy} data-logout>Salir</button>
            {:else}
              <h3 class="m-0 font-display text-[19px]">Entrar</h3>
              {#if last?.u.scheme === 'http'}<p class="m-0 rounded-lg bg-bad-t text-bad-ink text-[14px] font-semibold py-1.5 px-3" data-insecure-form>No seguro: esta página no usa https. La contraseña viajará sin cifrar.</p>{/if}
              {#if page === 'm-login-bad'}<p class="m-0 text-bad-ink text-[14px] font-semibold">Usuario o contraseña incorrectos.</p>{/if}
              <div class="flex flex-wrap gap-3 items-end">
                <label class="grid gap-0.5 text-[13px] text-mute">Usuario <input class="font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-[9em]" value={USER.u} readonly /></label>
                <label class="grid gap-0.5 text-[13px] text-mute">Contraseña <input class="font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-[9em]" type="password" bind:value={pass} /></label>
                <button class="btn pri sm" onclick={login} disabled={G.busy} data-login>Entrar</button>
              </div>
            {/if}
          </div>
        </div>
      {:else if page === 'notas'}
        <div class="rounded-lg overflow-hidden border border-line">
          <div class="py-2 px-4 bg-acc text-on-color"><b class="font-display text-[17px]">Secretaría docente UMCC</b></div>
          <div class="p-4 grid gap-2">
            <h3 class="m-0 font-display text-[18px]">Notas del semestre</h3>
            <table class="text-[14px] border-collapse"><tbody>
              {#each [['Redes de computadoras II', '5'], ['Sistemas operativos', '4'], ['Matemática discreta', '5']] as [a, n] (a)}<tr><td class="py-1 pr-6 border-b border-paper-2">{a}</td><td class="py-1 font-bold border-b border-paper-2">{n}</td></tr>{/each}
            </tbody></table>
          </div>
        </div>
      {:else if page === '502' || page === '404' || page === 'plain-https'}
        <div class="text-center grid gap-2 font-serif">
          <h3 class="m-0 text-[26px]">{page === '502' ? '502 Bad Gateway' : page === '404' ? '404 Not Found' : '400 Bad Request'}</h3>
          {#if page === 'plain-https'}<p class="m-0 text-[15px]">The plain HTTP request was sent to HTTPS port</p>{/if}
          <hr class="w-full border-line" />
          <p class="m-0 text-[14px]">nginx/1.26.2</p>
        </div>
      {:else if page === 'nginx'}
        <h3 class="m-0 font-display text-[22px]">Welcome to nginx!</h3>
        <p class="m-0 mt-2 text-ink-2">nginx funciona, pero no tiene ningún sitio configurado: esta es su página de ejemplo.</p>
      {/if}
    </div>
  </div>

  <div class="rounded-xl border-[1.5px] border-line-2 bg-sheet overflow-hidden" data-dev>
    <div class="flex items-center gap-1 px-2 border-b border-line bg-paper-2" role="tablist">
      <span class="text-[12.5px] text-mute px-2">Herramientas</span>
      <button role="tab" class={[TAB, G.br.tab === 'red' ? 'border-acc text-ink' : 'border-transparent text-mute']} onclick={() => ((G.br.tab = 'red'), gev.add('dev-red'))} data-dev-tab="red">Red</button>
      <button role="tab" class={[TAB, G.br.tab === 'cert' ? 'border-acc text-ink' : 'border-transparent text-mute']} onclick={openCert} data-dev-tab="cert">Certificado</button>
    </div>
    {#if !t}
      <p class="m-0 p-3 text-[14px] text-mute">Aquí aparecerán las peticiones.</p>
    {:else if G.br.tab === 'red'}
      <div class="grid md:grid-cols-[minmax(260px,2fr)_3fr]">
        <table class="text-[13px] border-collapse self-start w-full">
          <thead><tr><th class="text-left font-normal text-mute py-1 px-2 border-b border-line">Estado</th><th class="text-left font-normal text-mute py-1 px-2 border-b border-line">Método</th><th class="text-left font-normal text-mute py-1 px-2 border-b border-line">URL</th></tr></thead>
          <tbody>
            {#each t.hops as h, i (i)}
              <tr class={['cursor-pointer', i === G.br.sel ? 'bg-acc-t' : 'hover:bg-paper-2']} onclick={() => ((G.br.sel = i), gev.add('dev-sel'))} data-hop={i}>
                <td class={['py-1 px-2 font-mono font-bold whitespace-nowrap', stC(h)]}>{status(h)}</td>
                <td class="py-1 px-2 font-mono">{h.req?.method ?? 'GET'}</td>
                <td class="py-1 px-2 font-mono break-all">{h.url}</td>
              </tr>
            {/each}
          </tbody>
        </table>
        {#if sel}
          <div class="p-3 grid gap-2.5 border-l border-line max-md:border-l-0 max-md:border-t text-[13px]" data-hop-detail>
            <div>
              <b class="text-[12.5px] text-mute">General</b>
              <dl class={KV}>
                <dt class="text-mute">URL</dt><dd class="m-0 break-all">{sel.url}</dd>
                <dt class="text-mute">Método</dt><dd class="m-0">{sel.req?.method ?? 'GET'}</dd>
                <dt class="text-mute">Estado</dt><dd class={['m-0 font-bold', stC(sel)]}>{sel.res ? `${sel.res.status} ${sel.res.reason}` : t.why}</dd>
                {#if sel.ip}<dt class="text-mute">Dirección remota</dt><dd class="m-0">{sel.ip}:{sel.u.port}</dd>{/if}
                {#if sel.tls}<dt class="text-mute">Seguridad</dt><dd class="m-0">TLS 1.3, {sel.tls.v === 'ok' ? 'certificado válido' : sel.tls.bypass ? 'certificado NO válido (aceptado a mano)' : 'certificado NO válido'}</dd>{/if}
              </dl>
            </div>
            {#if sel.res}
              <div>
                <b class="text-[12.5px] text-mute">Cabeceras de la respuesta</b>
                <dl class={KV}>{#each sel.res.headers as [k, v], i (i)}<dt class="font-bold">{k}</dt><dd class="m-0 break-all">{v}</dd>{/each}</dl>
              </div>
            {/if}
            {#if sel.req}
              <div>
                <b class="text-[12.5px] text-mute">Cabeceras de la petición</b>
                <dl class={KV}>{#each sel.req.headers as [k, v], i (i)}<dt class="font-bold">{k}</dt><dd class="m-0 break-all">{v}</dd>{/each}</dl>
              </div>
              {#if sel.req.body}<div><b class="text-[12.5px] text-mute">Datos del formulario</b><p class="m-0 font-mono text-[12.5px] break-all">{sel.req.body}</p></div>{/if}
            {/if}
          </div>
        {/if}
      </div>
    {:else}
      <div class="p-3 text-[14px]" data-cert>
        {#if tlsHop?.tls}
          {@const c = tlsHop.tls.cert}
          {@const I = ISSUER[c.issuer]}
          <div class="grid gap-3 md:grid-cols-2">
            <dl class={KV}>
              <dt class="text-mute">Para</dt><dd class="m-0 font-bold">{c.names[0]}</dd>
              <dt class="text-mute">Nombres (SAN)</dt><dd class="m-0">{c.names.join(', ')}</dd>
              <dt class="text-mute">Emitido por</dt><dd class="m-0">{c.issuer === 'self' ? `${c.names[0]} (él mismo)` : `${I.cn}, ${I.org}`}</dd>
              <dt class="text-mute">Válido desde</dt><dd class="m-0">{fecha(c.from)}</dd>
              <dt class="text-mute">Válido hasta</dt><dd class={['m-0', G.S.now > c.to ? 'text-bad-ink font-bold' : '']}>{fecha(c.to)}{G.S.now > c.to ? ' (caducado)' : ` (quedan ${c.to - G.S.now} días)`}</dd>
              <dt class="text-mute">Número de serie</dt><dd class="m-0">{c.serial}</dd>
            </dl>
            <div class="grid gap-1 content-start">
              <b class="text-[12.5px] text-mute">Cadena de confianza</b>
              {#if c.issuer === 'le'}
                <span class="font-mono text-[13px]">ISRG Root X1 <span class="text-mute">(raíz, ya está en el portátil)</span></span>
                <span class={['font-mono text-[13px] pl-4', c.chain ? '' : 'text-warn-ink']}>└ R11 <span class="text-mute">{c.chain ? '(intermedio, lo manda el servidor)' : '(intermedio: el servidor no lo manda)'}</span></span>
                <span class="font-mono text-[13px] pl-8 font-bold">└ {c.names[0]}</span>
              {:else if c.issuer === 'umcc'}
                <span class={['font-mono text-[13px]', G.S.trust ? '' : 'text-bad-ink']}>CA de la UMCC <span class="text-mute">{G.S.trust ? '(raíz instalada en el portátil)' : '(raíz desconocida para el portátil)'}</span></span>
                <span class="font-mono text-[13px] pl-4 font-bold">└ {c.names[0]}</span>
              {:else}
                <span class="font-mono text-[13px] text-bad-ink">{c.names[0]} <span class="text-mute">(se firma a sí mismo)</span></span>
              {/if}
              <p class={['m-0 mt-1 font-semibold', tlsHop.tls.v === 'ok' ? 'text-ok-ink' : 'text-bad-ink']}>{tlsHop.tls.v === 'ok' ? `Válido para ${tlsHop.u.host}.` : `${BROWSER_ERR[tlsHop.tls.v]}`}</p>
            </div>
          </div>
        {:else}
          <p class="m-0 text-mute">Esta navegación no ha usado https: no hay certificado que ver.</p>
        {/if}
      </div>
    {/if}
  </div>
</div>
