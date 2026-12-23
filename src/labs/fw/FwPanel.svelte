<script lang="ts">
  import { G, gev, saveRule, delRule, moveRule, toggleRule, setOpt, addAlias, addRfc, delAlias, addFwd, delFwd, applyCfg, revert, isDirty, newRule, ruleErr, type PTab } from './store.svelte';
  import AddrPick from './AddrPick.svelte';
  import { toast } from '../shell/ui.svelte';
  import { ifc, ADDR_NAME, ruleSay, WAN_IP, HOSTS, type IfId, type Rule, type Alias, type Fwd, type Opt } from '../../engine/fw';

  const TABS: [PTab, string][] = [['wan', 'WAN'], ['lan', 'LAN'], ['dmz', 'DMZ'], ['wifi', 'INVITADOS'], ['alias', 'Alias'], ['nat', 'NAT'], ['opt', 'Ajustes']];
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3';
  const CHK = 'flex gap-2 items-start py-1.5 px-2.5 rounded-lg bg-sheet-2 text-[14px] cursor-pointer';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle text-[13.5px]';
  const ICON = 'w-7 h-7 grid place-items-center rounded-md border border-line bg-sheet text-[13px] cursor-pointer hover:border-ink-2 disabled:opacity-40 disabled:cursor-not-allowed';

  const S = $derived(G.S);
  const dirty = $derived(isDirty());
  const iface = $derived((['wan', 'lan', 'dmz', 'wifi'] as string[]).includes(G.ptab) ? (G.ptab as IfId) : null);
  const rules = $derived(iface ? S.cfg.rules[iface] : []);
  const hitRid = $derived(G.last && iface && G.last.v.hit.iface === iface ? G.last.v.hit.rid : undefined);
  const hitSys = $derived(G.last && iface && G.last.v.hit.iface === iface ? G.last.v.hit.sys : undefined);
  function tab(t: PTab) {
    G.ptab = t;
    G.edit = null;
    gev.add('ptab-' + t);
  }
  const err = (e: string | null) => e && toast(e, 'e');
  function edit(idx: number) {
    if (!iface) return;
    G.edit = { iface, idx, r: idx < 0 ? newRule(iface) : JSON.parse(JSON.stringify(rules[idx])) };
    gev.add(idx < 0 ? 'rule-new' : 'rule-open');
  }
  const formErr = $derived(G.edit ? ruleErr(G.edit.r) : null);
  const portable = (r: Rule) => r.proto === 'tcp' || r.proto === 'udp' || r.proto === 'tcp/udp';
  const ACT: Record<Rule['act'], { t: string; c: string; i: string }> = {
    pass: { t: 'pasar', c: 'bg-ok-t text-ok-ink border-ok', i: '✓' },
    block: { t: 'bloquear', c: 'bg-bad-t text-bad-ink border-bad', i: '✕' },
    reject: { t: 'rechazar', c: 'bg-warn-t text-warn-ink border-warn', i: '⟂' },
  };
  const PROTO: Record<Rule['proto'], string> = { any: 'todos', tcp: 'TCP', udp: 'UDP', 'tcp/udp': 'TCP/UDP', icmp: 'ICMP' };

  // alias
  let al = $state<Alias & { txt: string }>({ name: '', type: 'host', items: [], desc: '', txt: '' });
  function saveAlias() {
    const e = addAlias({ ...al, items: al.txt.split(/[,\s]+/) });
    if (e) return err(e);
    al = { name: '', type: 'host', items: [], desc: '', txt: '' };
  }
  // redirecciones
  let fw = $state({ proto: 'tcp' as Fwd['proto'], port: '443', to: '10.34.100.10', toPort: '', desc: '', rule: true });
  function saveFwd() {
    const e = addFwd({ id: 0, on: true, proto: fw.proto, port: +fw.port, to: fw.to.trim(), toPort: +(fw.toPort || fw.port), desc: fw.desc.trim() }, fw.rule);
    if (e) return err(e);
    fw = { ...fw, port: '', toPort: '', desc: '' };
  }
  const inside = HOSTS.filter((h) => h.zone === 'dmz' || h.zone === 'lan');
  const OPTS: [keyof Opt, string, string][] = [
    ['antilock', 'Regla anti-bloqueo', 'Desde la LAN siempre se llega a la consola del firewall (22, 80 y 443), pase lo que pase con las reglas. Va antes que todas. Quitarla sin tener otra regla para la consola te deja fuera.'],
    ['blockPriv', 'Bloquear redes privadas en la WAN', 'Lo que llega de Internet con origen 10.x, 172.16-31.x o 192.168.x es falso: se tira antes de mirar las reglas.'],
    ['blockBogon', 'Bloquear bogons en la WAN', 'Igual con las direcciones que no pueden existir en Internet (0.x, 127.x, 169.254.x…).'],
    ['logDefault', 'Registrar lo que tira el bloqueo por defecto', 'Cada paquete que no deja pasar ninguna regla deja una línea en el Registro.'],
  ];
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-3 auto-rows-max">
  <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Interfaces y ajustes">
    {#each TABS as [id, t] (id)}
      {@const n = id === 'wan' || id === 'lan' || id === 'dmz' || id === 'wifi' ? S.cfg.rules[id].length : null}
      <button role="tab" aria-selected={G.ptab === id} class={['btn sm whitespace-nowrap', G.ptab === id ? '' : 'ghost']} onclick={() => tab(id)} data-ptab={id}>{t}{#if n !== null}<span class="ml-1 font-mono text-[12px] text-mute">{n}</span>{/if}</button>
    {/each}
  </div>

  {#if dirty}
    <div class="flex flex-wrap gap-2 items-center rounded-xl border-[1.5px] border-warn bg-warn-t py-2 px-3" data-pending>
      <p class="m-0 flex-1 min-w-[14em] text-[14px] text-warn-ink"><b>Hay cambios sin aplicar.</b> El firewall sigue funcionando con las reglas de antes hasta que pulses Aplicar.</p>
      <button class="btn sm ghost whitespace-nowrap" onclick={revert} data-revert>Deshacer</button>
      <button class="btn sm acc whitespace-nowrap" onclick={applyCfg} data-apply>Aplicar cambios</button>
    </div>
  {/if}

  {#if iface}
    <section class={SEC}>
      <div class="flex flex-wrap gap-2 items-baseline">
        <h3 class="m-0 font-display text-[17px]">Reglas de {ifc(iface).name}</h3>
        <span class="text-[13.5px] text-mute">lo que <b>entra</b> por {ifc(iface).dev} ({ifc(iface).ip}/{ifc(iface).prefix}), de arriba abajo: la primera que coincide decide</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse min-w-[640px]" data-rules={iface}>
          <thead><tr><th class={TH}>#</th><th class={TH}>Activa</th><th class={TH}>Acción</th><th class={TH}>Proto</th><th class={TH}>Origen</th><th class={TH}>Destino</th><th class={TH}>Puerto</th><th class={TH}>Descripción</th><th class={TH}></th></tr></thead>
          <tbody>
            {#if iface === 'wan' && S.cfg.opt.blockPriv}
              <tr class={hitSys === 'private' ? 'bg-acc-t' : 'text-mute'}><td class={TD}></td><td class={TD}>sí</td><td class={TD}><span class={['inline-block rounded-md border px-1.5 text-[12.5px] font-bold', ACT.block.c]}>✕ bloquear</span></td><td class={TD}>todos</td><td class={[TD, 'font-mono']}>redes privadas</td><td class={TD}>cualquiera</td><td class={TD}></td><td class={[TD, 'italic']} colspan="2">del sistema: Bloquear redes privadas</td></tr>
            {/if}
            {#if iface === 'lan' && S.cfg.opt.antilock}
              <tr class={hitSys === 'antilock' ? 'bg-acc-t' : 'text-mute'} data-antilock><td class={TD}></td><td class={TD}>sí</td><td class={TD}><span class={['inline-block rounded-md border px-1.5 text-[12.5px] font-bold', ACT.pass.c]}>✓ pasar</span></td><td class={TD}>TCP</td><td class={TD}>cualquiera</td><td class={[TD, 'font-mono']}>LAN address</td><td class={[TD, 'font-mono']}>22, 80, 443</td><td class={[TD, 'italic']} colspan="2">del sistema: regla anti-bloqueo (Ajustes)</td></tr>
            {/if}
            {#each rules as r, i (r.id)}
              <tr class={[r.id === hitRid ? 'bg-acc-t' : '', !r.on ? 'opacity-55' : '']} data-rule={i} title={ruleSay(r)}>
                <td class={[TD, 'font-mono text-mute']}>{i + 1}</td>
                <td class={TD}><input type="checkbox" checked={r.on} onchange={() => toggleRule(iface!, i)} aria-label={`Activar la regla ${i + 1}`} data-on /></td>
                <td class={TD}><span class={['inline-block whitespace-nowrap rounded-md border px-1.5 text-[12.5px] font-bold', ACT[r.act].c]}>{ACT[r.act].i} {ACT[r.act].t}</span>{#if r.log}<span class="ml-1 text-[11px] text-mute" title="Se registra">log</span>{/if}</td>
                <td class={[TD, 'whitespace-nowrap']}>{PROTO[r.proto]}</td>
                <td class={[TD, 'font-mono whitespace-nowrap']}>{ADDR_NAME(r.src)}</td>
                <td class={[TD, 'font-mono whitespace-nowrap']}>{ADDR_NAME(r.dst)}</td>
                <td class={[TD, 'font-mono whitespace-nowrap']}>{r.port || '*'}</td>
                <td class={[TD, 'min-w-[9em]']}>{r.desc}</td>
                <td class={[TD, 'whitespace-nowrap']}>
                  <span class="inline-flex gap-1">
                    <button class={ICON} onclick={() => moveRule(iface!, i, -1)} disabled={i === 0} aria-label="Subir" data-up>↑</button>
                    <button class={ICON} onclick={() => moveRule(iface!, i, 1)} disabled={i === rules.length - 1} aria-label="Bajar" data-down>↓</button>
                    <button class={ICON} onclick={() => edit(i)} aria-label="Editar" data-edit>✎</button>
                    <button class={ICON} onclick={() => delRule(iface!, i)} aria-label="Borrar" data-del>×</button>
                  </span>
                </td>
              </tr>
            {/each}
            <tr class={hitSys === 'default' ? 'bg-acc-t' : 'text-mute'} data-default><td class={TD}></td><td class={TD}>sí</td><td class={TD}><span class={['inline-block rounded-md border px-1.5 text-[12.5px] font-bold', ACT.block.c]}>✕ bloquear</span></td><td class={TD}>todos</td><td class={TD}>cualquiera</td><td class={TD}>cualquiera</td><td class={TD}></td><td class={[TD, 'italic']} colspan="2">bloqueo por defecto: todo lo demás</td></tr>
          </tbody>
        </table>
      </div>
      {#if G.edit && G.edit.iface === iface}
        <div class="grid gap-2.5 rounded-xl border-[1.5px] border-acc bg-sheet-2 p-3" data-form>
          <p class="m-0 font-display font-bold text-[15px]">{G.edit.idx < 0 ? 'Regla nueva (va al final)' : `Cambiar la regla ${G.edit.idx + 1}`}</p>
          <div class="flex flex-wrap gap-3 items-end">
            <label class={LB}>Acción
              <select class="appearance-auto text-[14px] text-ink" bind:value={G.edit.r.act} data-r-act><option value="pass">Dejar pasar (pass)</option><option value="block">Bloquear (block)</option><option value="reject">Rechazar (reject)</option></select>
            </label>
            <label class={LB}>Protocolo
              <select class="appearance-auto text-[14px] text-ink" bind:value={G.edit.r.proto} data-r-proto><option value="any">todos</option><option value="tcp">TCP</option><option value="udp">UDP</option><option value="tcp/udp">TCP/UDP</option><option value="icmp">ICMP (ping)</option></select>
            </label>
            <label class={LB}>Puerto de destino
              <input class={[IN, 'w-[11em]']} bind:value={G.edit.r.port} disabled={!portable(G.edit.r)} placeholder={portable(G.edit.r) ? 'cualquiera' : 'solo TCP/UDP'} data-r-port />
            </label>
          </div>
          <div class="flex flex-wrap gap-4 items-end">
            <AddrPick bind:value={G.edit.r.src} label="Origen" name="src" />
            <AddrPick bind:value={G.edit.r.dst} label="Destino" name="dst" />
          </div>
          <div class="flex flex-wrap gap-3 items-end">
            <label class={[LB, 'flex-1 min-w-[12em]']}>Descripción
              <input class={[IN, 'font-body']} bind:value={G.edit.r.desc} placeholder="Para qué es esta regla" data-r-desc />
            </label>
            <label class="flex gap-1.5 items-center text-[14px] cursor-pointer pb-1"><input type="checkbox" bind:checked={G.edit.r.log} data-r-log /> Registrar</label>
          </div>
          <p class={['m-0 text-[13.5px]', formErr ? 'text-bad-ink' : 'text-ink-2']}>{formErr ?? ruleSay(G.edit.r) + '.'}</p>
          <div class="flex gap-2">
            <button class="btn sm acc" onclick={() => err(saveRule(G.edit!.iface, G.edit!.idx, G.edit!.r))} data-r-save>Guardar</button>
            <button class="btn sm ghost" onclick={() => (G.edit = null)} data-r-cancel>Cancelar</button>
          </div>
        </div>
      {:else}
        <div><button class="btn sm" onclick={() => edit(-1)} data-add-rule>+ Añadir regla</button></div>
      {/if}
    </section>
  {:else if G.ptab === 'alias'}
    <section class={SEC}>
      <h3 class="m-0 font-display text-[17px]">Alias <span class="font-body font-normal text-[13.5px] text-mute">un nombre para un grupo de IP, redes o puertos</span></h3>
      {#if S.cfg.aliases.length}
        <div class="overflow-x-auto">
          <table class="w-full border-collapse">
            <thead><tr><th class={TH}>Nombre</th><th class={TH}>Tipo</th><th class={TH}>Contenido</th><th class={TH}>Descripción</th><th class={TH}></th></tr></thead>
            <tbody>
              {#each S.cfg.aliases as a (a.name)}
                <tr data-alias={a.name}><td class={[TD, 'font-mono font-bold']}>{a.name}</td><td class={TD}>{a.type === 'host' ? 'equipos' : a.type === 'network' ? 'redes' : 'puertos'}</td><td class={[TD, 'font-mono']}>{a.items.join(', ')}</td><td class={TD}>{a.desc}</td><td class={TD}><button class={ICON} onclick={() => err(delAlias(a.name))} aria-label={`Borrar ${a.name}`}>×</button></td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="m-0 text-[14px] text-mute">No hay ningún alias.</p>
      {/if}
      <div class="flex flex-wrap gap-3 items-end">
        <label class={LB}>Nombre <input class={[IN, 'w-[10em]']} bind:value={al.name} placeholder="servidores" data-a-name /></label>
        <label class={LB}>Tipo <select class="appearance-auto text-[14px] text-ink" bind:value={al.type} data-a-type><option value="host">equipos (IP sueltas)</option><option value="network">redes</option><option value="port">puertos</option></select></label>
        <label class={[LB, 'flex-1 min-w-[12em]']}>Contenido, separado por comas <input class={IN} bind:value={al.txt} placeholder={al.type === 'port' ? '80, 443' : al.type === 'network' ? '10.0.0.0/8, 192.168.0.0/16' : '10.34.10.5, 10.34.10.6'} data-a-items /></label>
        <label class={LB}>Descripción <input class={[IN, 'font-body w-[12em]']} bind:value={al.desc} data-a-desc /></label>
        <button class="btn sm acc" onclick={saveAlias} data-a-save>Guardar alias</button>
      </div>
      {#if !S.cfg.aliases.some((a) => a.name === 'redes_privadas')}
        <div><button class="btn sm ghost whitespace-nowrap" onclick={() => err(addRfc())} data-a-rfc>+ redes_privadas (RFC 1918)</button></div>
      {/if}
      <p class="m-0 text-[13.5px] text-mute">En una regla, el alias se elige en Origen o Destino (o se escribe en Puerto). Con «no» delante: todo menos lo del alias.</p>
    </section>
  {:else if G.ptab === 'nat'}
    <section class={SEC}>
      <h3 class="m-0 font-display text-[17px]">NAT: redirección de puertos <span class="font-body font-normal text-[13.5px] text-mute">lo que llega a {WAN_IP} por un puerto, se manda a un equipo de dentro</span></h3>
      {#if S.cfg.fwd.length}
        <div class="overflow-x-auto">
          <table class="w-full border-collapse">
            <thead><tr><th class={TH}>Proto</th><th class={TH}>Llega a</th><th class={TH}>Se manda a</th><th class={TH}>Descripción</th><th class={TH}></th></tr></thead>
            <tbody>
              {#each S.cfg.fwd as f (f.id)}
                <tr data-fwd={f.port}><td class={TD}>{f.proto.toUpperCase()}</td><td class={[TD, 'font-mono']}>{WAN_IP}:{f.port}</td><td class={[TD, 'font-mono']}>{f.to}:{f.toPort}</td><td class={TD}>{f.desc}</td><td class={TD}><button class={ICON} onclick={() => delFwd(f.id)} aria-label="Borrar la redirección">×</button></td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="m-0 text-[14px] text-mute">No hay ninguna redirección: desde Internet no se llega a nada de dentro.</p>
      {/if}
      <div class="flex flex-wrap gap-3 items-end">
        <label class={LB}>Protocolo <select class="appearance-auto text-[14px] text-ink" bind:value={fw.proto} data-f-proto><option value="tcp">TCP</option><option value="udp">UDP</option><option value="tcp/udp">TCP/UDP</option></select></label>
        <label class={LB}>Puerto en la WAN <input class={[IN, 'w-[6em]']} bind:value={fw.port} inputmode="numeric" data-f-port /></label>
        <label class={LB}>A este equipo
          <select class="appearance-auto text-[14px] text-ink" bind:value={fw.to} data-f-to>{#each inside as h (h.id)}<option value={h.ip}>{h.name} ({h.ip})</option>{/each}</select>
        </label>
        <label class={LB}>Su puerto <input class={[IN, 'w-[6em]']} bind:value={fw.toPort} placeholder={fw.port || 'igual'} inputmode="numeric" data-f-toport /></label>
        <label class={LB}>Descripción <input class={[IN, 'font-body w-[11em]']} bind:value={fw.desc} data-f-desc /></label>
      </div>
      <label class={CHK}><input type="checkbox" bind:checked={fw.rule} class="mt-1" data-f-rule /> <span>Crear también la regla en la WAN que lo deje pasar <span class="text-mute">(OPNsense lo ofrece marcado: la redirección sola no abre nada)</span></span></label>
      <div><button class="btn sm acc" onclick={saveFwd} data-f-save>Añadir redirección</button></div>
    </section>
  {:else}
    <section class={SEC}>
      <h3 class="m-0 font-display text-[17px]">Ajustes del firewall</h3>
      {#each OPTS as [k, t, d] (k)}
        <label class={CHK}><input type="checkbox" class="mt-1" checked={S.cfg.opt[k]} onchange={(e) => setOpt(k, e.currentTarget.checked)} data-opt={k} /> <span><b>{t}</b><br /><span class="text-[13.5px] text-ink-2">{d}</span></span></label>
      {/each}
    </section>
  {/if}
</div>
