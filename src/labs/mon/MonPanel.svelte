<script lang="ts">
  import { G, gev, D, nameOf, setNtp, setSrv, setFw, setLog, setAgent, setCred, clockTxt } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { ntpSrc, whyLost, SEV, SEV_ES, NOC_IP, POOL_IP, iosConf, chronyConf, rsyslogConf, snmpdConf, type Agent, type Cred } from '../../engine/mon';
  import { IDS, OTHERS } from './scene';

  const S = $derived(G.S);
  const d = $derived(D(G.pdev));
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const H3 = 'm-0 font-display text-[17px]';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3';
  const CHK = 'flex gap-2 items-center py-1.5 px-2.5 rounded-lg bg-sheet-2 text-[14px] cursor-pointer';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle text-[13.5px]';

  function pick(id: string) {
    G.pdev = id;
    gev.add('pdev-' + id);
  }
  // formularios: se rellenan al cambiar de equipo
  let ntp = $state('');
  let lh = $state('');
  let ll = $state(5);
  let lt = $state(false);
  let ag = $state<Agent>({ on: true, ver: 'v2c', ro: '', rw: '', user: '', pass: '', acl: '', trap: '' });
  $effect(() => {
    const x = D(G.pdev);
    ntp = x.ntp === POOL_IP ? 'pool.ntp.org' : x.ntp;
    lh = x.log.host;
    ll = x.log.level;
    lt = x.log.tcp;
    ag = { ...x.snmp };
  });
  const creds = $state<Record<string, Cred>>({});
  $effect(() => {
    for (const id of OTHERS) creds[id] = { ...S.srv.cred[id] };
  });
  const err = (e: string | null) => e && toast(e, 'e');
  const src = $derived(ntpSrc(S, d));
  const lost = $derived(d.id === 'noc' ? null : whyLost(S, d));
  const conf = $derived(d.os === 'ios' ? iosConf(S, d) : [...chronyConf(S, d), '', ...rsyslogConf(S, d), '', ...(d.id === 'noc' ? [] : snmpdConf(d))]);
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Equipo">
    {#each IDS as id (id)}
      {@const x = D(id)}
      <button role="tab" aria-selected={G.pdev === id} class={['btn sm whitespace-nowrap', G.pdev === id ? '' : 'ghost']} onclick={() => pick(id)} data-dev={id}>{x.name} <span class={['font-mono text-[12px]', x.sync.ok ? 'text-ok-ink' : 'text-bad-ink']}>{clockTxt(x).t}</span></button>
    {/each}
  </div>

  <section class={SEC}>
    <h3 class={H3}>1. La hora <span class="font-body font-normal text-[13.5px] text-mute">(NTP{d.os === 'ios' ? '' : ', chrony'})</span></h3>
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LB}>{d.id === 'noc' ? 'Fuente de hora del NOC' : 'Servidor NTP'} <input class={[IN, 'w-[12em]']} bind:value={ntp} placeholder="(ninguno)" onkeydown={(e) => e.key === 'Enter' && err(setNtp(d.id, ntp))} data-ntp /></label>
      <button class="btn" onclick={() => err(setNtp(d.id, ntp))} data-ntp-save>Guardar</button>
      {#if d.id !== 'noc'}<button class="btn sm ghost whitespace-nowrap" onclick={() => (ntp = NOC_IP)} data-ntp-noc>el NOC</button>{/if}
      <button class="btn sm ghost whitespace-nowrap" onclick={() => (ntp = 'pool.ntp.org')} data-ntp-pool>pool.ntp.org</button>
    </div>
    <p class={['m-0 text-[13.5px]', src.ok ? 'text-ok-ink' : d.sync.ok ? 'text-warn-ink' : 'text-bad-ink']} data-ntp-state>{d.sync.src === 'LOCAL' ? `Sin fuente, da su propia hora (stratum 10). Los demás estarán de acuerdo con él, aunque va ${clockTxt(d).off} de la buena.` : src.ok ? `En hora: stratum ${d.sync.st}, a ${clockTxt(d).off} de la hora buena.` : `Sin hora: ${src.why}. Va ${clockTxt(d).off}.`}</p>
    {#if d.id === 'noc'}
      <div class="flex flex-wrap gap-2">
        <label class={CHK}><input type="checkbox" checked={S.srv.allow} onchange={(e) => setSrv('allow', e.currentTarget.checked)} data-allow /> Dar la hora a la red <code>allow 10.34.0.0/16</code></label>
        <label class={CHK}><input type="checkbox" checked={S.srv.local} onchange={(e) => setSrv('local', e.currentTarget.checked)} data-local /> Si no tengo fuente, dar mi hora <code>local stratum 10</code></label>
      </div>
    {/if}
    {#if d.id === 'r-borde'}
      <label class={CHK}><input type="checkbox" checked={S.fw.ntpOut} onchange={(e) => setFw(e.currentTarget.checked)} data-fw-ntp /> Firewall: dejar salir <b>NTP</b> (UDP 123) del campus hacia Internet</label>
    {/if}
  </section>

  <section class={SEC}>
    <h3 class={H3}>2. Registros <span class="font-body font-normal text-[13.5px] text-mute">(syslog{d.id === 'noc' ? ', rsyslog como colector' : ''})</span></h3>
    {#if d.id === 'noc'}
      <div class="flex flex-wrap gap-2">
        <label class={CHK}><input type="checkbox" checked={S.srv.udp} onchange={(e) => setSrv('udp', e.currentTarget.checked)} data-rx-udp /> Escuchar en <b>UDP 514</b> <code>imudp</code></label>
        <label class={CHK}><input type="checkbox" checked={S.srv.tcp} onchange={(e) => setSrv('tcp', e.currentTarget.checked)} data-rx-tcp /> Escuchar en <b>TCP 514</b> <code>imtcp</code></label>
      </div>
      <p class="m-0 text-[13px] text-mute">Guarda lo de cada equipo en <code>/var/log/remote/&lt;equipo&gt;.log</code>. Ahora tiene {S.logs.length} línea{S.logs.length === 1 ? '' : 's'}.</p>
    {:else}
      <div class="flex flex-wrap gap-2 items-end">
        <label class={LB}>Mandar a <input class={[IN, 'w-[9.5em]']} bind:value={lh} placeholder="(a nadie)" data-log-host /></label>
        <label class={LB}>Hasta la gravedad
          <select class="appearance-auto text-[14px]" bind:value={ll} data-log-level>
            {#each SEV as s, i (s)}<option value={i}>{i} {s} ({SEV_ES[i]})</option>{/each}
          </select>
        </label>
        <label class={LB}>Por
          <select class="appearance-auto text-[14px]" bind:value={lt} data-log-proto><option value={false}>UDP 514</option><option value={true}>TCP 514</option></select>
        </label>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => (lh = NOC_IP)} data-log-noc>el NOC</button>
        <button class="btn" onclick={() => err(setLog(d.id, lh, Number(ll), lt === true || String(lt) === 'true'))} data-log-save>Guardar</button>
      </div>
      <p class={['m-0 text-[13.5px]', lost ? 'text-bad-ink' : 'text-ok-ink']}>{lost ? `No llegan al NOC: ${lost}.` : `Llegan al NOC los de gravedad 0 a ${d.log.level} (${SEV[d.log.level]}).`}</p>
    {/if}
  </section>

  <section class={SEC}>
    {#if d.id === 'noc'}
      <h3 class={H3}>3. SNMP: cómo pregunta el NOC <span class="font-body font-normal text-[13.5px] text-mute">(el gestor)</span></h3>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead><tr><th class={TH}>Equipo</th><th class={TH}>Versión</th><th class={TH}>Community / usuario</th><th class={TH}>Contraseña v3</th><th class={TH}></th><th class={TH}>¿Contesta?</th></tr></thead>
          <tbody>
            {#each OTHERS as id (id)}
              {#if creds[id]}
                {@const p = S.srv.last[id]}
                <tr data-cred={id}>
                  <td class={[TD, 'font-semibold whitespace-nowrap']}>{nameOf(id)}</td>
                  <td class={TD}><select class="appearance-auto text-[13.5px]" bind:value={creds[id].ver} data-cred-ver={id}><option value="v2c">v2c</option><option value="v3">v3</option></select></td>
                  <td class={TD}>{#if creds[id].ver === 'v2c'}<input class={[IN, 'w-[8em]']} bind:value={creds[id].comm} data-cred-comm={id} />{:else}<input class={[IN, 'w-[8em]']} bind:value={creds[id].user} data-cred-user={id} />{/if}</td>
                  <td class={TD}>{#if creds[id].ver === 'v3'}<input class={[IN, 'w-[9em]']} type="text" bind:value={creds[id].pass} data-cred-pass={id} />{:else}<span class="text-mute">-</span>{/if}</td>
                  <td class={TD}><button class="btn sm ghost" onclick={() => setCred(id, creds[id])} data-cred-save={id}>Guardar</button></td>
                  <td class={[TD, p?.ok ? 'text-ok-ink font-semibold' : 'text-bad-ink']}>{p ? (p.ok ? 'sí' : 'no') : '-'}</td>
                </tr>
              {/if}
            {/each}
          </tbody>
        </table>
      </div>
      <p class="m-0 text-[13px] text-mute">Las credenciales tienen que coincidir con las del agente de cada equipo. En SNMPv2c, si no coinciden, el equipo no contesta (no hay mensaje de error).</p>
    {:else}
      <h3 class={H3}>3. SNMP: el agente <span class="font-body font-normal text-[13.5px] text-mute">(UDP 161, traps al 162)</span></h3>
      <div class="flex flex-wrap gap-2 items-end">
        <label class={CHK}><input type="checkbox" bind:checked={ag.on} data-snmp-on /> Agente activado</label>
        <label class={LB}>Versión <select class="appearance-auto text-[14px]" bind:value={ag.ver} data-snmp-ver><option value="v2c">SNMPv2c (community)</option><option value="v3">SNMPv3 (usuario y contraseña)</option></select></label>
      </div>
      {#if ag.ver === 'v2c'}
        <div class="flex flex-wrap gap-2 items-end">
          <label class={LB}>Community de lectura (RO) <input class={[IN, 'w-[9em]']} bind:value={ag.ro} data-snmp-ro /></label>
          <label class={LB}>Community de escritura (RW) <input class={[IN, 'w-[9em]']} bind:value={ag.rw} placeholder="(ninguna)" data-snmp-rw /></label>
        </div>
      {:else}
        <div class="flex flex-wrap gap-2 items-end">
          <label class={LB}>Usuario <input class={[IN, 'w-[8em]']} bind:value={ag.user} data-snmp-user /></label>
          <label class={LB}>Contraseña (auth SHA, priv AES) <input class={[IN, 'w-[10em]']} type="text" bind:value={ag.pass} data-snmp-pass /></label>
        </div>
      {/if}
      <div class="flex flex-wrap gap-2 items-end">
        <label class={LB}>Solo contestar a <input class={[IN, 'w-[9.5em]']} bind:value={ag.acl} placeholder="(a cualquiera)" data-snmp-acl /></label>
        <label class={LB}>Mandar traps a <input class={[IN, 'w-[9.5em]']} bind:value={ag.trap} placeholder="(a nadie)" data-snmp-trap /></label>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => (ag = { ...ag, acl: NOC_IP, trap: NOC_IP })} data-snmp-noc>los dos: el NOC</button>
        <button class="btn" onclick={() => err(setAgent(d.id, { ...ag, acl: ag.acl.trim(), trap: ag.trap.trim(), ro: ag.ro.trim(), rw: ag.rw.trim(), user: ag.user.trim() }))} data-snmp-save>Guardar</button>
      </div>
      <p class="m-0 text-[13px] text-mute">Con escritura (RW), quien sepa la community puede cambiar cosas: el nombre del equipo o apagar un puerto.</p>
    {/if}
  </section>

  <section class={SEC}>
    <h3 class={H3}>Configuración de {d.sysName}</h3>
    <pre class="m-0 p-3 rounded-lg bg-term-bg text-term-ink font-mono text-[12.5px] leading-[1.5] overflow-x-auto" data-cfg>{conf.join('\n')}</pre>
  </section>
</div>
