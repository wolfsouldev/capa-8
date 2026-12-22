<script lang="ts">
  import { G, setPort, setFlag, siteAdd, siteDel, siteUp, siteCert, certNew, certDel, certChain, doRenew, backSet, trustSet, clearBrowser, passDays } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { nginxConf, fecha, ISSUER, certPath, type Cert } from '../../engine/web';
  import { MOODLE, NOTAS, M_UP, N_UP } from './scene';

  const S = $derived(G.S);
  const P = $derived(S.proxy);
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const H3 = 'm-0 font-display text-[17px]';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle text-[13.5px]';
  const CHK = 'flex gap-2 items-center py-1.5 px-2.5 rounded-lg bg-sheet-2 text-[14px] cursor-pointer';

  // sitios
  let nName = $state(NOTAS);
  let nUp = $state(N_UP);
  function addSite() {
    const e = siteAdd({ name: nName.trim().toLowerCase(), cert: null, up: nUp.trim() });
    if (e) toast(e, 'e');
  }
  const ups = $state<Record<string, string>>({});
  $effect(() => {
    for (const s of P.sites) ups[s.name] = s.up;
  });
  function saveUp(name: string) {
    const e = siteUp(name, (ups[name] ?? '').trim());
    if (e) toast(e, 'e');
  }
  // certificados
  let cNames = $state(`${MOODLE}, ${NOTAS}`);
  let cKind = $state<'le' | 'umcc' | 'self'>('le');
  function newCert() {
    const names = cNames.split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    const e = certNew(names, cKind);
    if (e) toast(e, 'e');
  }
  const cstate = (c: Cert) => (S.now > c.to ? { t: 'caducado', c: 'text-bad-ink font-bold' } : S.now < c.from ? { t: 'aún no vale', c: 'text-bad-ink' } : c.to - S.now <= 30 ? { t: `caduca en ${c.to - S.now} días`, c: 'text-warn-ink font-bold' } : { t: `válido, quedan ${c.to - S.now} días`, c: 'text-ok-ink' });
  const certLabel = (c: Cert) => `${c.names.join(', ')} (${ISSUER[c.issuer].label})`;
  const conf = $derived(nginxConf(S));
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <section class={SEC}>
    <h3 class={H3}>1. Puertos <span class="font-body font-normal text-[13.5px] text-mute">(listen)</span></h3>
    <div class="flex flex-wrap gap-2">
      <label class={CHK}><input type="checkbox" checked={P.l80} onchange={(e) => setPort(80, e.currentTarget.checked)} data-l80 /> Escuchar en el <b>80</b> (http)</label>
      <label class={CHK}><input type="checkbox" checked={P.l443} onchange={(e) => setPort(443, e.currentTarget.checked)} data-l443 /> Escuchar en el <b>443</b> (https)</label>
    </div>
    <div class="flex flex-wrap gap-2">
      <label class={CHK}><input type="checkbox" checked={P.redirect} onchange={(e) => setFlag('redirect', e.currentTarget.checked)} data-redirect /> En el 80, <b>redirigir a https</b> (301)</label>
      <label class={CHK}><input type="checkbox" checked={P.hsts} onchange={(e) => setFlag('hsts', e.currentTarget.checked)} data-hsts /> Mandar <b>HSTS</b> (Strict-Transport-Security)</label>
    </div>
    <p class="m-0 text-[13px] text-mute">Con la redirección, quien llegue por http rebota a https. Con HSTS, el navegador recuerda durante un año que a este sitio solo se entra por https.</p>
  </section>

  <section class={SEC}>
    <h3 class={H3}>2. Sitios <span class="font-body font-normal text-[13.5px] text-mute">(server_name → proxy_pass)</span></h3>
    {#if P.sites.length}
      <div class="overflow-x-auto">
        <table class="w-full border-collapse" data-sites>
          <thead><tr><th class={TH}>server_name</th><th class={TH}>proxy_pass http://</th><th class={TH}>certificado</th><th class={TH}></th></tr></thead>
          <tbody>
            {#each P.sites as s, i (s.name)}
              <tr data-site={s.name}>
                <td class={[TD, 'font-mono font-bold whitespace-nowrap']}>{s.name}{#if i === 0}<span class="ml-1.5 font-body font-normal text-[12px] text-mute">(por defecto)</span>{/if}</td>
                <td class={TD}>
                  <span class="flex gap-1.5 items-center"><input class={[IN, 'w-[10.5em]']} bind:value={ups[s.name]} onkeydown={(e) => e.key === 'Enter' && saveUp(s.name)} data-site-up={s.name} /><button class="btn sm ghost" onclick={() => saveUp(s.name)} data-site-save={s.name}>Guardar</button></span>
                </td>
                <td class={TD}>
                  <select class="appearance-auto text-[13.5px] max-w-[16em]" value={s.cert ?? ''} onchange={(e) => siteCert(s.name, e.currentTarget.value || null)} data-site-cert={s.name}>
                    <option value="">sin certificado</option>
                    {#each P.certs as c (c.id)}<option value={c.id}>{certLabel(c)}</option>{/each}
                  </select>
                </td>
                <td class={TD}><button class="btn sm ghost" onclick={() => siteDel(s.name)}>Borrar</button></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}<p class="m-0 text-[14px] text-mute">Ningún sitio: nginx solo enseña su página de ejemplo.</p>{/if}
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LB}>server_name <input class={[IN, 'w-[11em]']} bind:value={nName} data-new-name /></label>
      <label class={LB}>proxy_pass <input class={[IN, 'w-[10.5em]']} bind:value={nUp} data-new-up /></label>
      <button class="btn" onclick={addSite} data-new-site>Añadir sitio</button>
    </div>
    <p class="m-0 text-[13px] text-mute">El proxy elige el sitio por la cabecera <code>Host</code> (y en https, por el SNI). Si ningún nombre coincide, usa el primero. Moodle escucha en <code>{M_UP}</code>; Notas, en <code>{N_UP}</code>.</p>
  </section>

  <section class={SEC}>
    <h3 class={H3}>3. Certificados</h3>
    {#if P.certs.length}
      <div class="overflow-x-auto">
        <table class="w-full border-collapse" data-certs>
          <thead><tr><th class={TH}>nombres</th><th class={TH}>lo firma</th><th class={TH}>validez</th><th class={TH}>ssl_certificate</th><th class={TH}></th></tr></thead>
          <tbody>
            {#each P.certs as c (c.id)}
              {@const st = cstate(c)}
              <tr data-cert-row={c.id}>
                <td class={[TD, 'font-mono']}>{c.names.join(', ')}</td>
                <td class={TD}>{ISSUER[c.issuer].label}</td>
                <td class={TD}><span class="whitespace-nowrap">{fecha(c.from)} a {fecha(c.to)}</span><br /><span class={['text-[12.5px]', st.c]}>{st.t}</span></td>
                <td class={TD}>
                  {#if c.issuer === 'le'}
                    <select class="appearance-auto text-[13px]" value={c.chain ? '1' : '0'} onchange={(e) => certChain(c.id, e.currentTarget.value === '1')} data-chain={c.id}>
                      <option value="1">fullchain.pem (con intermedio)</option>
                      <option value="0">cert.pem (solo el suyo)</option>
                    </select>
                  {:else}<code class="text-[12px]">{certPath(c)}</code>{/if}
                </td>
                <td class={TD}><button class="btn sm ghost" onclick={() => certDel(c.id)}>Borrar</button></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}<p class="m-0 text-[14px] text-mute">Ninguno: sin certificado no hay https.</p>{/if}
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LB}>Nombres (SAN) <input class={[IN, 'w-[20em]']} bind:value={cNames} data-cert-names /></label>
      <label class={LB}>Quién lo firma
        <select class="appearance-auto text-[14px]" bind:value={cKind} data-cert-kind>
          <option value="le">Let's Encrypt (gratis, 90 días)</option>
          <option value="umcc">la CA de la UMCC (1 año)</option>
          <option value="self">nadie: autofirmado</option>
        </select>
      </label>
      <button class="btn whitespace-nowrap" onclick={newCert} data-cert-new>{cKind === 'le' ? 'Pedir a Let\'s Encrypt' : 'Crear'}</button>
    </div>
    <div class="flex flex-wrap gap-2 items-center">
      <button class="btn sm ghost" onclick={() => doRenew()} data-renew>certbot renew</button>
      <label class={CHK}><input type="checkbox" checked={P.auto} onchange={(e) => setFlag('auto', e.currentTarget.checked)} data-auto /> Renovación automática (certbot.timer)</label>
      <span class="text-[13px] text-mute">Hoy es <b>{fecha(S.now)}</b>.</span>
      <button class="btn sm ghost" onclick={() => passDays(30)} data-days="30">Pasar 1 mes</button>
      <button class="btn sm ghost" onclick={() => passDays(90)} data-days="90">Pasar 3 meses</button>
    </div>
    <p class="m-0 text-[13px] text-mute">Let’s Encrypt entra por el puerto <b>80</b> para comprobar que el nombre es tuyo (reto http-01). El certificado nuevo se pone solo en los sitios cuyo nombre cubre.</p>
  </section>

  <section class={SEC}>
    <h3 class={H3}>4. Servidores de dentro</h3>
    <div class="flex flex-wrap gap-2">
      {#each S.back as b (b.id)}
        <label class={CHK}><input type="checkbox" checked={b.up} onchange={(e) => backSet(b.id, e.currentTarget.checked)} data-back={b.id} /> {b.name} en <code class="bg-transparent p-0">{b.ip}:{b.port}</code> {b.up ? 'funcionando' : 'parado'}</label>
      {/each}
    </div>
  </section>

  <section class={SEC}>
    <h3 class={H3}>5. El portátil de Ana</h3>
    <div class="flex flex-wrap gap-2 items-center">
      <label class={CHK}><input type="checkbox" checked={S.trust} onchange={(e) => trustSet(e.currentTarget.checked)} data-trust /> Tiene instalada la <b>CA de la UMCC</b></label>
      <button class="btn sm ghost" onclick={clearBrowser} data-clear-browser>Borrar cookies y HSTS</button>
    </div>
    <p class="m-0 text-[13px] text-mute">El sistema trae unas 150 CA raíz (ISRG Root X1, la de Let’s Encrypt, entre ellas). Una CA propia solo vale en los equipos donde la instales.</p>
  </section>

  <section class={SEC}>
    <h3 class={H3}>Lo que queda en nginx <span class="font-body font-normal text-[13.5px] text-mute">(nginx -T)</span></h3>
    <pre class="m-0 p-3 rounded-lg bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.5] overflow-x-auto" data-cfg>{conf}</pre>
  </section>
</div>
