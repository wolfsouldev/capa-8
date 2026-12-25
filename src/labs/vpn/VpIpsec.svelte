<script lang="ts">
  import { G, cfgRun } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { cryGap, PUB, tunnel, type RId } from '../../engine/vpn';
  import { ENCS, GROUPS, TSETS } from '../../engine/vpnios';
  import { ike, tunIf } from './scene';
  import VpEdge from './VpEdge.svelte';
  const S = $derived(G.S);
  const T = $derived(tunnel(S));
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0 w-full';
  const val = (e: Event) => (e.currentTarget as HTMLInputElement | HTMLSelectElement).value.trim();
  const run = (r: RId, l: string[]) => {
    const e = cfgRun(l, r);
    if (e) toast(e, 'e');
  };
  const f = $state<Record<RId, { dst: string; psk: string }>>({ r1: { dst: '', psk: '' }, r2: { dst: '', psk: '' } });
  const kind = (r: RId) => S[r].tun.mode + (S[r].tun.prot ? '+' : '');
  const setKind = (r: RId, k: string) => run(r, ['interface tunnel0', k.startsWith('ipsec') ? 'tunnel mode ipsec ipv4' : 'tunnel mode gre ip', `${k.endsWith('+') ? '' : 'no '}tunnel protection ipsec profile default`]);
  function key(r: RId) {
    const p = f[r].psk.trim();
    if (!p || /\s/.test(p)) return toast('Escribe una clave, sin espacios.', 'e');
    run(r, ike(r, p));
    f[r].psk = '';
  }
  const gre = $derived(!S.r1.tun.prot && !S.r2.tun.prot);
  const ST = $derived<[string, string, boolean | null][]>(T.code === 'off' || T.code === 'dst' || T.code === 'mode' || T.code === 'noprot'
    ? [['Fase 1', 'IKE: reconocerse', null], ['Fase 2', 'ESP: cómo cifrar', null], ['Datos', 'ida y vuelta', T.code === 'off' ? null : false]]
    : gre ? [['Fase 1', 'no hay: es GRE', null], ['Fase 2', 'no hay: es GRE', null], ['Datos', 'sin cifrar', T.code === 'ok']]
    : [['Fase 1', 'IKE: reconocerse', T.ike], ['Fase 2', 'ESP: cómo cifrar', T.ike ? T.sa : null], ['Datos', 'ida y vuelta', T.sa ? T.code === 'ok' : null]]);
  const NAMES: Record<RId, string> = { r1: 'R1, el campus', r2: 'R2, la sede' };
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC} data-tst={T.code}>
    <div class="grid grid-cols-3 gap-2">
      {#each ST as [a, b, ok] (a)}
        <div class={['rounded-lg border-[1.5px] py-1.5 px-2.5 min-w-0', ok === null ? 'border-line-2 bg-paper-2 text-ink-2' : ok ? 'border-ok bg-ok-t text-ok-ink' : 'border-bad bg-bad-t text-bad-ink']} data-fase={a} data-ok={ok === null ? '' : ok ? 1 : 0}><b class="block">{a}</b><span class="text-[13px]">{b}</span></div>
      {/each}
    </div>
    <p class="m-0 text-ink-2" data-why>{@html T.why}</p>
  </section>

  <div class="grid gap-3 grid-cols-[repeat(auto-fit,minmax(290px,1fr))]">
    {#each ['r1', 'r2'] as const as r (r)}
      {@const R = S[r]}
      {@const o = r === 'r1' ? 'r2' : 'r1'}
      {@const gap = cryGap(S, r)}
      <section class={SEC} data-side-r={r}>
        <h3 class="m-0 font-display text-[16px]">{NAMES[r]} <code class="text-[13px] font-normal">{PUB[r]}</code></h3>
        {#if !R.tun.on}
          <p class="m-0 text-ink-2">No tiene túnel.</p>
          <div><button class="btn sm whitespace-nowrap" onclick={() => run(r, tunIf(r, false).slice(0, 3))} data-tun-new={r}>Crear Tunnel0</button></div>
        {:else}
          <div class="flex gap-2 items-end">
            <label class={[LB, 'flex-1']}>Destino (la pública del otro) <input class={IN} value={f[r].dst || (R.tun.dst ?? '')} oninput={(e) => (f[r].dst = val(e))} placeholder={PUB[o].replace(/\d+$/, '…')} spellcheck="false" data-dst={r} /></label>
            <button class="btn sm" onclick={() => { run(r, ['interface tunnel0', `tunnel destination ${f[r].dst || (R.tun.dst ?? '')}`]); f[r].dst = ''; }} data-dst-go={r}>Poner</button>
          </div>
          <label class={LB}>Qué hace <select class={SEL} value={kind(r)} onchange={(e) => setKind(r, val(e))} data-kind={r}><option value="gre">GRE: solo envuelve, sin cifrar</option><option value="gre+">GRE cifrado con IPsec</option><option value="ipsec+">IPsec: envuelve y cifra</option>{#if kind(r) === 'ipsec'}<option value="ipsec">IPsec sin tunnel protection</option>{/if}</select></label>
          <div class="flex gap-2 items-end">
            <label class={[LB, 'flex-1']}>Clave compartida{R.cry.psk ? ' (hay una puesta)' : ''} <input class={IN} bind:value={f[r].psk} placeholder={R.cry.psk ?? 'la misma en los dos'} spellcheck="false" autocomplete="off" data-psk={r} /></label>
            <button class="btn sm" onclick={() => key(r)} data-psk-go={r}>Poner</button>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <label class={LB}>Fase 1, cifrado <select class={SEL} value={R.cry.enc} onchange={(e) => run(r, ['crypto ikev2 proposal default', `encryption ${val(e)}`])} data-enc={r}>{#each ENCS as x (x)}<option value={x}>{x}</option>{/each}</select></label>
            <label class={LB}>Fase 1, grupo DH <select class={SEL} value={R.cry.group} onchange={(e) => run(r, ['crypto ikev2 proposal default', `group ${val(e)}`])} data-group={r}>{#each GROUPS as x (x)}<option value={x}>{x}</option>{/each}</select></label>
          </div>
          <label class={LB}>Fase 2, cifrado de los datos <select class={SEL} value={R.cry.ts} onchange={(e) => run(r, [`crypto ipsec transform-set default ${val(e)}`])} data-ts={r}>{#each TSETS as x (x)}<option value={x}>{x}</option>{/each}</select></label>
          {#if R.tun.prot && gap}<p class="m-0 rounded-lg border-l-4 border-l-warn bg-warn-t py-1 px-3 text-[14px] text-warn-ink">{@html gap}</p>{/if}
        {/if}
        <VpEdge {r} acls={r === 'r1' ? ['ike', 'esp', 'natt', 'gre'] : []} via0="Tunnel0" />
      </section>
    {/each}
  </div>
  {#if G.cmds.length}<section class={SEC}><h3 class="m-0 font-display text-[16px]">Lo último, en órdenes de Cisco</h3><pre class="m-0 rounded-lg bg-term-bg text-term-ink font-mono text-[12.5px] p-3 overflow-x-auto" data-cmds>{G.cmds.join('\n')}</pre></section>{/if}
</div>
