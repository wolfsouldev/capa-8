<script lang="ts">
  import { G, gev, cfgRun, formCmd, newForm, type AddrF } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { IFS, aclOf, aceCmd, aceSay, usedAt, numType, type Acl, type Dir, type IfId } from '../../engine/acl';

  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle text-[13.5px]';
  const ICON = 'w-7 h-7 grid place-items-center rounded-md border border-line bg-sheet text-[13px] cursor-pointer hover:border-ink-2';
  const SEL = 'appearance-auto text-[14px] text-ink';

  const S = $derived(G.S);
  $effect(() => {
    gev.add('view-acl');
  });
  const err = (e: string | null) => {
    if (e) toast(e, 'e');
    return !!e;
  };
  const head = (A: Acl) => `ip access-list ${A.type === 'std' ? 'standard' : 'extended'} ${A.name}`;
  // ---- aplicar en interfaces ----
  function bind(id: IfId, d: Dir, v: string) {
    const cur = S.cfg.bind[id][d];
    err(cfgRun([`interface ${IFS.find((i) => i.id === id)!.name.toLowerCase()}`, v ? `ip access-group ${v} ${d}` : `no ip access-group ${cur} ${d}`]));
  }
  function vtyAcl(v: string) {
    err(cfgRun(['line vty 0 4', v ? `access-class ${v} in` : 'no access-class in']));
  }
  function tin(k: 'ssh' | 'telnet', on: boolean) {
    const t = new Set(S.cfg.vty.tin);
    if (on) t.add(k);
    else t.delete(k);
    err(cfgRun(['line vty 0 4', `transport input ${[...t].join(' ') || 'none'}`]));
  }
  // ---- listas ----
  let nw = $state({ type: 'ext' as 'std' | 'ext', name: '' });
  function create() {
    const n = nw.name.trim();
    if (!n) return err('Ponle un nombre (AULAS-IN) o un número (10, 110…).');
    if (aclOf(S.cfg, n)) return err(`Ya hay una ACL ${n}.`);
    const t = numType(n);
    if (t && t !== nw.type) return err(`El ${n} es de las ${t === 'std' ? 'estándar (1-99)' : 'extendidas (100-199)'}.`);
    if (err(cfgRun([`ip access-list ${nw.type === 'std' ? 'standard' : 'extended'} ${n}`]))) return;
    G.edit = newForm(n);
    if (nw.type === 'std') G.edit.act = 'deny';
    nw.name = '';
  }
  function delAcl(A: Acl) {
    err(cfgRun([`no ip access-list ${A.type === 'std' ? 'standard' : 'extended'} ${A.name}`]));
    if (G.edit?.acl === A.name) G.edit = null;
  }
  function delAce(A: Acl, seq: number) {
    err(cfgRun([head(A), `no ${seq}`]));
  }
  function add(A: Acl) {
    G.edit = newForm(A.name);
    gev.add('ace-form');
  }
  const editAcl = $derived(G.edit ? aclOf(S.cfg, G.edit.acl) : undefined);
  const cmd = $derived(G.edit && editAcl ? formCmd(G.edit, editAcl.type) : '');
  function save() {
    if (!G.edit || !editAcl) return;
    if (err(cfgRun([head(editAcl), cmd]))) return;
    G.edit = null;
  }
  const ACT = { permit: 'bg-ok-t text-ok-ink border-ok', deny: 'bg-bad-t text-bad-ink border-bad' };
  const hit = $derived(G.last?.v.checks.filter((c) => c.idx >= 0) ?? []);
  const isHit = (name: string, i: number) => hit.some((c) => c.acl === name && c.idx === i);
  const names = $derived(S.cfg.acls.map((a) => a.name));
</script>

{#snippet addr(a: AddrF, nm: string, std: boolean)}
  <div class="flex flex-wrap gap-1.5 items-end">
    <select class={SEL} bind:value={a.k} data-f={`${nm}-k`}>
      <option value="any">any (cualquiera)</option>
      <option value="host">host (un equipo)</option>
      <option value="net">red + wildcard</option>
    </select>
    {#if a.k !== 'any'}<input class={[IN, 'w-[9.5em]']} bind:value={a.ip} placeholder="10.34.10.0" data-f={`${nm}-ip`} aria-label={`IP de ${nm === 'src' ? 'origen' : 'destino'}`} />{/if}
    {#if a.k === 'net'}<input class={[IN, 'w-[8.5em]']} bind:value={a.wc} placeholder="0.0.0.255" data-f={`${nm}-wc`} aria-label={`Wildcard de ${nm === 'src' ? 'origen' : 'destino'}`} />{/if}
    {#if std && a.k === 'host'}<span class="text-[12px] text-mute pb-1">(en una estándar basta la IP)</span>{/if}
  </div>
{/snippet}

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-3 auto-rows-max">
  <section class={SEC} data-binds>
    <div class="flex flex-wrap gap-2 items-baseline">
      <h3 class="m-0 font-display text-[17px]">Dónde se aplican</h3>
      <span class="text-[13.5px] text-mute">una ACL por interfaz y sentido: <b>in</b> lo que entra en el router por ahí, <b>out</b> lo que sale</span>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full border-collapse">
        <thead><tr><th class={TH}>Interfaz</th><th class={[TH, 'max-sm:hidden']}>Red</th><th class={TH}>in</th><th class={TH}>out</th></tr></thead>
        <tbody>
          {#each IFS as f (f.id)}
            <tr>
              <td class={[TD, 'font-mono font-bold whitespace-nowrap']}>{f.name}<span class="sm:hidden block font-sans font-normal text-[12px] text-mute">{f.label.toLowerCase()}</span></td>
              <td class={[TD, 'whitespace-nowrap max-sm:hidden']}>{f.label.toLowerCase()} <span class="font-mono text-[12px] text-mute">{f.ip}/{f.prefix}</span></td>
              {#each ['in', 'out'] as const as d (d)}
                {@const cur = S.cfg.bind[f.id][d]}
                <td class={TD}>
                  <select class={SEL} value={cur ?? ''} onchange={(e) => bind(f.id, d, (e.currentTarget as HTMLSelectElement).value)} data-bind={`${f.id}-${d}`} aria-label={`ACL de ${d === 'in' ? 'entrada' : 'salida'} en ${f.name}`}>
                    <option value="">sin ACL</option>
                    {#each names as n (n)}<option value={n}>{n}</option>{/each}
                    {#if cur && !names.includes(cur)}<option value={cur}>{cur} (no existe)</option>{/if}
                  </select>
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[14px] pt-1">
      <b class="font-display">Consola del router (line vty 0 4)</b>
      <label class="flex gap-1.5 items-center">access-class
        <select class={SEL} value={S.cfg.vty.acl ?? ''} onchange={(e) => vtyAcl((e.currentTarget as HTMLSelectElement).value)} data-vty-acl>
          <option value="">ninguna</option>
          {#each S.cfg.acls.filter((a) => a.type === 'std') as a (a.name)}<option value={a.name}>{a.name}</option>{/each}
        </select>
      </label>
      <label class="flex gap-1.5 items-center cursor-pointer"><input type="checkbox" checked={S.cfg.vty.tin.includes('ssh')} onchange={(e) => tin('ssh', (e.currentTarget as HTMLInputElement).checked)} data-tin="ssh" /> SSH</label>
      <label class="flex gap-1.5 items-center cursor-pointer"><input type="checkbox" checked={S.cfg.vty.tin.includes('telnet')} onchange={(e) => tin('telnet', (e.currentTarget as HTMLInputElement).checked)} data-tin="telnet" /> telnet <span class="text-mute text-[12.5px]">(sin cifrar)</span></label>
    </div>
  </section>

  {#each S.cfg.acls as A (A.name)}
    {@const used = usedAt(S.cfg, A.name)}
    <section class={SEC} data-acl={A.name}>
      <div class="flex flex-wrap gap-2 items-baseline">
        <h3 class="m-0 font-display text-[17px]"><span class="font-mono">{A.name}</span></h3>
        <span class="text-[13.5px] text-mute">{A.type === 'std' ? 'estándar: solo mira el origen' : 'extendida: origen, destino, protocolo y puerto'}</span>
        <span class={['text-[13px] font-bold', used.length ? 'text-acc-d' : 'text-warn-ink']}>{used.length ? `puesta en ${used.join(', ')}` : 'escrita, pero no está puesta en ninguna interfaz'}</span>
        <button class="btn sm ghost ml-auto whitespace-nowrap" onclick={() => delAcl(A)} data-acl-del={A.name}>Borrar la lista</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse min-w-[560px]" data-aces={A.name}>
          <thead><tr><th class={TH}>Nº</th><th class={TH}>Línea</th><th class={TH}>Aciertos</th><th class={TH}></th></tr></thead>
          <tbody>
            {#each A.aces as a, i (a.seq)}
              <tr class={isHit(A.name, i) ? 'bg-acc-t' : ''} data-ace={a.seq} title={aceSay(A.type, a)}>
                <td class={[TD, 'font-mono text-mute w-[3.5em]']}>{a.seq}</td>
                <td class={[TD, 'font-mono']}>
                  {#if a.rem !== undefined}<span class="text-mute italic">remark {a.rem}</span>
                  {:else}<span class={['inline-block rounded-md border px-1.5 mr-1 text-[12.5px] font-bold', ACT[a.act]]}>{a.act}</span>{aceCmd(A.type, a).replace(/^(permit|deny) /, '')}{/if}
                </td>
                <td class={[TD, 'font-mono text-[12.5px] whitespace-nowrap']}>{a.rem === undefined ? a.hits : ''}</td>
                <td class={[TD, 'w-8']}><button class={ICON} onclick={() => delAce(A, a.seq)} aria-label={`Borrar la línea ${a.seq}`} data-ace-del={a.seq}>×</button></td>
              </tr>
            {/each}
            <tr class={G.last?.v.drop?.acl === A.name && G.last.v.drop.idx === -1 ? 'bg-acc-t' : 'text-mute'} data-implicit>
              <td class={TD}></td>
              <td class={[TD, 'font-mono italic']} colspan="3">{A.aces.some((a) => a.rem === undefined) ? `deny ${A.type === 'std' ? 'any' : 'ip any any'}  (invisible: el final de toda ACL)` : 'vacía: mientras no tenga líneas, deja pasar todo'}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {#if G.edit && G.edit.acl === A.name}
        <div class="grid gap-2.5 rounded-xl border-[1.5px] border-acc bg-sheet-2 p-3" data-form>
          <p class="m-0 font-display font-bold text-[15px]">Línea nueva en {A.name}</p>
          <div class="flex flex-wrap gap-3 items-end">
            <label class={LB}>Nº <input class={[IN, 'w-[5.5em]']} bind:value={G.edit.seq} placeholder="al final" inputmode="numeric" data-f="seq" /></label>
            <label class={LB}>Acción <select class={SEL} bind:value={G.edit.act} data-f="act"><option value="permit">permit</option><option value="deny">deny</option></select></label>
            {#if A.type === 'ext'}
              <label class={LB}>Protocolo <select class={SEL} bind:value={G.edit.proto} data-f="proto"><option value="ip">ip (todo)</option><option value="tcp">tcp</option><option value="udp">udp</option><option value="icmp">icmp</option></select></label>
            {/if}
          </div>
          <div class="grid gap-1"><span class="text-[13px] text-mute">Origen</span>{@render addr(G.edit.src, 'src', A.type === 'std')}</div>
          {#if A.type === 'ext'}
            <div class="grid gap-1"><span class="text-[13px] text-mute">Destino</span>{@render addr(G.edit.dst, 'dst', false)}</div>
            <div class="flex flex-wrap gap-3 items-end">
              {#if G.edit.proto === 'tcp' || G.edit.proto === 'udp'}<label class={LB}>Puerto de destino (eq) <input class={[IN, 'w-[7em]']} bind:value={G.edit.port} placeholder="cualquiera" data-f="port" /></label>{/if}
              {#if G.edit.proto === 'tcp'}<label class="flex gap-1.5 items-center text-[14px] cursor-pointer pb-1"><input type="checkbox" bind:checked={G.edit.est} data-f="est" /> established <span class="text-mute text-[12.5px]">(solo respuestas)</span></label>{/if}
              {#if G.edit.proto === 'icmp'}<label class={LB}>Tipo <select class={SEL} bind:value={G.edit.icmp} data-f="icmp"><option value="">todos</option><option value="echo">echo (el ping)</option><option value="echo-reply">echo-reply (su respuesta)</option><option value="unreachable">unreachable</option></select></label>{/if}
            </div>
          {/if}
          <label class="flex gap-1.5 items-center text-[14px] cursor-pointer"><input type="checkbox" bind:checked={G.edit.log} data-f="log" /> log <span class="text-mute text-[12.5px]">(apuntar cada acierto)</span></label>
          <p class="m-0 font-mono text-[13.5px] bg-term-bg text-term-ink rounded-lg py-1.5 px-2.5" data-f-cmd>{A.name}: {cmd}</p>
          <div class="flex gap-2">
            <button class="btn sm acc" onclick={save} data-f-save>Añadir la línea</button>
            <button class="btn sm ghost" onclick={() => (G.edit = null)} data-f-cancel>Cancelar</button>
          </div>
        </div>
      {:else}
        <div><button class="btn sm" onclick={() => add(A)} data-ace-add={A.name}>+ Línea</button></div>
      {/if}
    </section>
  {/each}

  <section class={SEC}>
    <h3 class="m-0 font-display text-[17px]">ACL nueva</h3>
    <div class="flex flex-wrap gap-3 items-end">
      <label class={LB}>Tipo <select class={SEL} bind:value={nw.type} data-new-type><option value="ext">extendida</option><option value="std">estándar</option></select></label>
      <label class={LB}>Nombre o número <input class={[IN, 'w-[11em]']} bind:value={nw.name} placeholder={nw.type === 'std' ? '10 o SOLO-ADMIN' : '110 o AULAS-IN'} data-new-name /></label>
      <button class="btn sm" onclick={create} data-new-go>Crear</button>
    </div>
  </section>

  {#if G.cmds.length}
    <section class="grid gap-1.5 rounded-xl border-[1.5px] border-line bg-sheet p-3" data-cmds>
      <h3 class="m-0 font-display text-[15px]">Lo último, en la consola de R1</h3>
      <pre class="m-0 font-mono text-[13px] bg-term-bg text-term-ink rounded-lg py-2 px-3 whitespace-pre-wrap">R1(config)# {G.cmds.join('\n  ')}</pre>
    </section>
  {/if}
</div>
