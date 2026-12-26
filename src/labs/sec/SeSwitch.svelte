<script lang="ts">
  import { change, G, patch, raise, runText } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { ALLP, at, globalCmds, HN, lst, MAC, PN, type PId, type Port, type Viol } from '../../engine/sec';
  import { parseList } from '../../engine/swios';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const H3 = 'm-0 font-display text-[16px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0 content-start';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0 w-full';
  const CK = 'flex gap-2 items-start text-[14.5px] text-ink';
  const PRE = 'm-0 rounded-lg bg-code-bg text-code-ink p-3 text-[13px] leading-[1.6] whitespace-pre-wrap [overflow-wrap:anywhere]';
  const S = $derived(G.S);
  const p = $derived(S.ports[G.port]);
  const up = $derived(G.port === 'up');
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  const chk = (e: Event) => (e.currentTarget as HTMLInputElement).checked;
  /** si el switch lo rechaza, la casilla vuelve a como estaba */
  function put(e: Event, o: Parameters<typeof patch>[0], ev: string) {
    if (!patch(o, ev)) { const x = e.currentTarget as HTMLInputElement; if (x.type === 'checkbox') x.checked = !x.checked; else { const v = G.port; G.port = v === 'p1' ? 'p2' : 'p1'; queueMicrotask(() => (G.port = v)); } }
  }
  function vl(e: Event, f: (l: number[]) => void) {
    const l = parseList(val(e).replace(/\s/g, '') || 'none');
    if (!l) return toast('Números de VLAN separados por comas: 10,20.', 'e');
    f(l);
  }
  function num(e: Event, lo: number, hi: number, f: (n: number) => void) {
    const n = +val(e) || 0;
    if (n < lo || n > hi) return toast(`Un número entre ${lo} y ${hi}.`, 'e');
    f(n);
  }
  const known = $derived(S.acl.some((a) => a.mac === MAC.imp) && S.filter);
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <h3 class={H3}>Todo el switch</h3>
    <div class="grid grid-cols-2 max-sm:grid-cols-1 gap-x-4 gap-y-2.5">
      <label class={CK}><input type="checkbox" class="mt-1" checked={S.snoop.on} onchange={(e) => { const v = chk(e); change((X) => (X.snoop.on = v), 'snoop'); }} data-g-snoop /> <span>DHCP snooping encendido</span></label>
      <label class={LB}>En las VLAN <input class={IN} value={S.snoop.vlans.length ? lst(S.snoop.vlans) : ''} placeholder="ninguna. Por ejemplo 10,20" onchange={(e) => vl(e, (l) => change((X) => (X.snoop.vlans = l), 'snoop'))} autocomplete="off" data-g-snoopv /></label>
      <label class={LB}>ARP inspection en las VLAN <input class={IN} value={S.dai.length ? lst(S.dai) : ''} placeholder="ninguna" onchange={(e) => vl(e, (l) => change((X) => (X.dai = l), 'dai'))} autocomplete="off" data-g-dai /></label>
      <div class="grid gap-1.5 content-start">
        <label class={CK}><input type="checkbox" class="mt-1" checked={known} onchange={(e) => { const v = chk(e); change((X) => { X.acl = v ? [{ ip: '10.34.10.9', mac: MAC.imp }] : []; X.filter = v; }, 'acl'); }} data-g-acl /> <span>Impresora apuntada para ARP</span></label>
        <label class={CK}><input type="checkbox" class="mt-1" checked={S.src.length > 0} onchange={(e) => { const v = chk(e); change((X) => (X.src = v ? [{ mac: MAC.imp, ip: '10.34.10.9', vlan: 10, port: 'p3' }] : []), 'src'); }} data-g-src /> <span>Impresora apuntada para IP source guard</span></label>
        <label class={CK}><input type="checkbox" class="mt-1" checked={S.cdp} onchange={(e) => { const v = chk(e); change((X) => (X.cdp = v), 'cdp'); }} data-g-cdp /> <span>CDP encendido</span></label>
      </div>
    </div>
    {#if globalCmds(S).length}<pre class={PRE}>{globalCmds(S).join('\n')}</pre>{/if}
  </section>
  <section class={SEC}>
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Puerto">
      {#each ALLP as id (id)}<button class={['rounded-lg border-[1.5px] py-1 px-2.5 text-[13.5px] font-mono cursor-pointer whitespace-nowrap', G.port === id ? 'border-ink bg-ink text-paper' : S.ports[id].err ? 'border-bad bg-bad-t text-bad-ink' : 'border-line-2 bg-sheet text-ink hover:border-acc']} aria-pressed={G.port === id} onclick={() => (G.port = id as PId)} data-port={id}>{PN[id]}</button>{/each}
    </div>
    <p class="m-0 text-[14.5px] text-ink-2">{up ? 'El trunk hacia SW2. Por aquí llegan el router y el servidor de DHCP.' : at(S, G.port).length ? `Aquí está: ${at(S, G.port).map((h) => HN[h.id]).join(' y ')}.` : 'Una toma de la pared sin nadie.'}</p>
    {#if p.err}<div class="rounded-lg border-l-4 border-l-bad bg-bad-t text-bad-ink py-2 px-3 text-[14.5px] flex flex-wrap gap-2 items-center justify-between"><span>En err-disabled por <b>{p.err}</b>.</span><button class="btn sm whitespace-nowrap" onclick={() => raise(G.port)} data-raise>Apagar y encender</button></div>{/if}
    {#if !up}<label class={[CK, 'rounded-lg bg-sheet-2 py-1.5 px-3']}><input type="checkbox" class="mt-1" bind:checked={G.multi} data-multi /> <span>Lo que cambie, <b>a los seis puertos de usuario</b> (interface range)</span></label>{/if}
    {#key G.port}
      {#if up}
        <div class="grid grid-cols-2 max-sm:grid-cols-1 gap-x-4 gap-y-2.5">
          <label class={LB}>VLAN nativa <input class={IN} value={S.native} inputmode="numeric" onchange={(e) => num(e, 1, 4094, (n) => change((X) => (X.native = n), 'native'))} autocomplete="off" data-native /></label>
          <label class={LB}>VLAN permitidas <input class={IN} value={lst(S.allowed)} onchange={(e) => vl(e, (l) => change((X) => (X.allowed = l), 'allowed'))} autocomplete="off" data-allowed /></label>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.td} onchange={(e) => put(e, { td: chk(e) }, 'trust')} data-td /> <span>De confianza para DHCP</span></label>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.ta} onchange={(e) => put(e, { ta: chk(e) }, 'atrust')} data-ta /> <span>De confianza para ARP</span></label>
        </div>
      {:else}
        <div class="grid grid-cols-3 max-sm:grid-cols-2 gap-x-4 gap-y-2.5">
          <label class={LB}>Estado <select class={SEL} value={p.on ? '1' : '0'} onchange={(e) => put(e, { on: val(e) === '1' }, 'shut')} data-on><option value="1">encendido</option><option value="0">apagado</option></select></label>
          <label class={LB}>Modo <select class={SEL} value={p.mode} onchange={(e) => put(e, { mode: val(e) as Port['mode'] }, 'mode')} data-pmode><option value="auto">automático</option><option value="access">access</option><option value="trunk">trunk</option></select></label>
          <label class={LB}>VLAN <input class={IN} value={p.vlan} inputmode="numeric" onchange={(e) => num(e, 1, 4094, (n) => { patch({ vlan: n }, 'acc'); })} autocomplete="off" data-vlan /></label>
        </div>
        <fieldset class="m-0 rounded-lg border border-line p-3 grid gap-2.5 min-w-0"><legend class="px-1 font-bold text-[14px]">Port security</legend>
          <div class="grid grid-cols-3 max-sm:grid-cols-2 gap-x-4 gap-y-2.5 items-end">
            <label class={LB}>MAC como mucho <input class={IN} value={p.ps.max} inputmode="numeric" onchange={(e) => num(e, 1, 4096, (n) => { patch({ ps: { max: n } }, 'psmax'); })} autocomplete="off" data-ps-max /></label>
            <label class={LB}>Si hay más <select class={SEL} value={p.ps.viol} onchange={(e) => put(e, { ps: { viol: val(e) as Viol } }, 'psviol')} data-ps-viol><option value="shutdown">shutdown: apagar</option><option value="restrict">restrict: tirar y apuntar</option><option value="protect">protect: tirar y callar</option></select></label>
            <label class={CK}><input type="checkbox" class="mt-1" checked={p.ps.on} onchange={(e) => put(e, { ps: { on: chk(e) } }, 'ps')} data-ps-on /> <span>Encendido</span></label>
          </div>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.ps.sticky} onchange={(e) => put(e, { ps: { sticky: chk(e) } }, 'sticky')} data-ps-sticky /> <span>Sticky: guardar las MAC que aprenda</span></label>
          {#if p.ps.macs.length}<p class="m-0 text-[14px] flex flex-wrap gap-2 items-center"><span class="font-mono text-[13px] min-w-0 [overflow-wrap:anywhere]">{p.ps.macs.join(', ')}</span><button class="btn sm ghost whitespace-nowrap" onclick={() => patch({ ps: { macs: [] } }, 'clear-sticky')} data-ps-clear>Olvidarlas</button></p>{/if}
          {#if p.ps.cnt}<p class="m-0 text-[13.5px] text-mute">Violaciones: {p.ps.cnt}</p>{/if}
        </fieldset>
        <div class="grid grid-cols-2 max-sm:grid-cols-1 gap-x-4 gap-y-2">
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.sg} onchange={(e) => put(e, { sg: chk(e) }, 'sg')} data-sg /> <span>IP source guard</span></label>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.bg} onchange={(e) => put(e, { bg: chk(e), fast: chk(e) }, 'bpdu')} data-bg /> <span>PortFast y BPDU Guard</span></label>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.dx} onchange={(e) => put(e, { dx: chk(e) }, 'dx')} data-dx /> <span>802.1X: pedir usuario</span></label>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.mab} onchange={(e) => put(e, { mab: chk(e) }, 'mab')} data-mab /> <span>MAB: si no sabe, por su MAC</span></label>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.cdp} onchange={(e) => put(e, { cdp: chk(e) }, 'cdp')} data-cdp /> <span>Manda CDP</span></label>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.td} onchange={(e) => put(e, { td: chk(e) }, 'trust')} data-td /> <span>De confianza para DHCP</span></label>
          <label class={CK}><input type="checkbox" class="mt-1" checked={p.ta} onchange={(e) => put(e, { ta: chk(e) }, 'atrust')} data-ta /> <span>De confianza para ARP</span></label>
          <label class={LB}>Mensajes DHCP por segundo <input class={IN} value={p.rate || ''} placeholder="sin límite" inputmode="numeric" onchange={(e) => num(e, 0, 2048, (n) => { patch({ rate: n }, 'rate'); })} autocomplete="off" data-rate /></label>
        </div>
      {/if}
    {/key}
    <pre class={PRE} data-cmds>{runText(S, G.port).join('\n')}</pre>
  </section>
</div>
