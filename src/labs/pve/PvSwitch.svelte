<script lang="ts">
  import { cfgRun, G, gev, plug, vname } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { link, nicOf, PORTN, PORTS, suspended, type PortId } from '../../engine/pve';
  import { list } from '../../engine/swios';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0 w-full';
  const CK = 'flex gap-2 items-center text-[14.5px]';
  const VL = [1, 30, 40, 99];
  const val = (e: Event) => (e.currentTarget as HTMLSelectElement).value;
  /** si está en un canal, los dos puertos cambian a la vez, como en el switch de verdad */
  function set(p: PortId, cmd: string) {
    const ch = G.S.sw[p].ch;
    const ps = ch && !cmd.includes('channel') && !cmd.includes('shut') ? PORTS.filter((q) => G.S.sw[q].ch === ch) : [p];
    const e = cfgRun(ps.flatMap((q) => [`interface ${PORTN[q]}`, cmd]));
    if (e) toast(e, 'e');
  }
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <div class="grid grid-cols-2 max-lg:grid-cols-1 gap-3">
    {#each PORTS as p (p)}
      {@const s = G.S.sw[p]}
      {@const [n, x] = nicOf(p)}
      {@const up = link(G.S, n, x)}
      {@const su = suspended(G.S, p)}
      <section class={SEC} data-port={p}>
        <div class="flex flex-wrap gap-2 items-center justify-between">
          <h3 class="m-0 font-display text-[16px]">{PORTN[p]} <span class="font-body font-normal text-[14px] text-mute">{x} de {n}</span></h3>
          <span class={['rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold whitespace-nowrap', su ? 'bg-bad-t border-bad text-bad-ink' : up ? 'bg-ok-t border-ok text-ok-ink' : 'bg-paper-2 border-line-2 text-ink-2']} data-port-st={su ? 'susp' : up ? 'up' : 'down'}>{su ? 'suspendido' : up ? 'con enlace' : 'sin enlace'}</span>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <label class={LB}>Modo <select class={SEL} value={s.mode} onchange={(e) => set(p, `switchport mode ${val(e)}`)} data-sw-mode={p}><option value="access">acceso</option><option value="trunk">trunk</option></select></label>
          {#if s.mode === 'access'}<label class={LB}>VLAN <select class={SEL} value={String(s.acc)} onchange={(e) => set(p, `switchport access vlan ${val(e)}`)} data-sw-acc={p}>{#each VL as v (v)}<option value={String(v)}>{vname(v)}</option>{/each}</select></label>
          {:else}<label class={LB}>Nativa <select class={SEL} value={String(s.native)} onchange={(e) => set(p, `switchport trunk native vlan ${val(e)}`)} data-sw-nat={p}>{#each VL as v (v)}<option value={String(v)}>{vname(v)}</option>{/each}</select></label>{/if}
          <label class={LB}>Canal LACP <select class={SEL} value={String(s.ch)} onchange={(e) => set(p, +val(e) ? `channel-group ${val(e)} mode active` : 'no channel-group')} data-sw-ch={p}><option value="0">ninguno</option><option value="1">Po1</option><option value="2">Po2</option></select></label>
        </div>
        {#if s.mode === 'trunk'}
          <div class="flex flex-wrap gap-x-4 gap-y-1.5" role="group" aria-label={`VLAN que pasan por ${PORTN[p]}`}>
            {#each VL.slice(1) as v (v)}<label class={CK}><input type="checkbox" checked={s.allowed.includes(v)} onchange={(e) => set(p, `switchport trunk allowed vlan ${list(e.currentTarget.checked ? [...s.allowed, v] : s.allowed.filter((q) => q !== v))}`)} data-sw-al={`${p}-${v}`} /> {vname(v)}</label>{/each}
          </div>
        {/if}
        <div class="flex flex-wrap gap-2">
          <button class="btn sm ghost whitespace-nowrap" onclick={() => plug(p)} data-sw-cab={p}>{G.S.cab[p] ? 'Quitar cable' : 'Poner cable'}</button>
          <button class="btn sm ghost whitespace-nowrap" onclick={() => { set(p, s.on ? 'shutdown' : 'no shutdown'); gev.add('sw-shut'); }}>{s.on ? 'Apagar puerto' : 'Encender puerto'}</button>
        </div>
      </section>
    {/each}
  </div>
  {#if G.cmds.length}
    <section class={SEC}>
      <h3 class="m-0 font-display text-[16px]">Lo mismo, en Cisco</h3>
      <pre class="m-0 rounded-lg bg-code-bg text-code-ink p-3 text-[13px] leading-[1.5] overflow-x-auto" data-cmds>{['configure terminal', ...G.cmds, 'end'].join('\n')}</pre>
    </section>
  {/if}
</div>
