<script lang="ts">
  import { apply, canEdit, drop, editIfs, G, gev, ifsOf, lint, undo } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { ifText, NICS, NIP, NODES, type Ifc, type Mode } from '../../engine/pve';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const H3 = 'm-0 font-display text-[16px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0 content-start';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0';
  const CK = 'flex gap-2 items-center text-[14.5px]';
  const n = $derived(G.node);
  const ifs = $derived(ifsOf(n));
  const nd = $derived(G.S.nodes[n]);
  const free = $derived(canEdit(n));
  const byWeb = $derived(free && !G.phys[n]);
  const errs = $derived(nd.nu ? lint(nd.nu) : []);
  const KIND = { bridge: 'Linux Bridge', bond: 'Linux Bond', vlan: 'Linux VLAN' };
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  function up(i: number, o: Partial<Ifc>) {
    editIfs(n, (l) => void Object.assign(l[i], o));
    for (const k of Object.keys(o)) gev.add(`if-${k}`);
  }
  const nextBr = () => [0, 1, 2, 3, 4, 5].map((i) => `vmbr${i}`).find((x) => !ifs.some((i) => i.n === x))!;
  function add(k: Ifc['k']) {
    const base: Ifc = { n: '', k, ports: [], aware: false, ip: '', gw: '', mode: 'active-backup' };
    editIfs(n, (l) => void l.push({ ...base, n: k === 'bridge' ? nextBr() : k === 'bond' ? `bond${l.filter((x) => x.k === 'bond').length}` : 'vmbr0.99' }));
    gev.add('add-' + k);
  }
  /** lo que cambia en el archivo, línea a línea */
  const diff = $derived.by(() => {
    if (!nd.nu) return [];
    const a = ifText(nd.cur).split('\n'), b = ifText(nd.nu).split('\n');
    const m = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) m[i][j] = a[i] === b[j] ? m[i + 1][j + 1] + 1 : Math.max(m[i + 1][j], m[i][j + 1]);
    const r: { k: ' ' | '+' | '-'; t: string }[] = [];
    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) r.push({ k: ' ', t: a[i++] }), j++;
      else if (j >= b.length || (i < a.length && m[i + 1][j] >= m[i][j + 1])) r.push({ k: '-', t: a[i++] });
      else r.push({ k: '+', t: b[j++] });
    }
    return r.filter((x, q) => x.k !== ' ' || (/^(auto|iface)/.test(x.t) && r.slice(q + 1, q + 9).some((y) => y.k !== ' ')));
  });
  function go() {
    const e = apply(n);
    if (e.length) toast(e[0], 'e');
    else toast(G.S.nodes[n].nu ? '' : `${n}: aplicado.`, 'g');
  }
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <div class="flex flex-wrap gap-2 items-center">
    <div class="flex gap-1.5" role="group" aria-label="Nodo">
      {#each NODES as x (x)}<button class={['cursor-pointer rounded-full border-[1.5px] py-1 px-3 text-[14px] whitespace-nowrap font-semibold', n === x ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink-2 hover:border-ink']} aria-pressed={n === x} onclick={() => { G.node = x; gev.add('node-' + x); }} data-pick-node={x}>{x}</button>{/each}
    </div>
    <span class="text-[14px] text-mute">Sistema, Red</span>
    {#if G.phys[n]}<span class="rounded-lg border-[1.5px] border-warn bg-warn-t text-warn-ink py-0.5 px-2 text-[13px] font-bold whitespace-nowrap">consola física</span><button class="btn sm ghost whitespace-nowrap" onclick={() => (G.phys[n] = false)}>Volver al PC</button>{/if}
  </div>

  {#if !free}
    <div class="rounded-xl border-2 border-bad bg-bad-t p-3 grid gap-2" data-locked={n}>
      <h3 class="m-0 font-display text-[16px] text-bad-ink">https://{NIP[n]}:8006 no contesta</h3>
      <p class="m-0 text-[14.5px]">Desde tu PC ya no se llega a la red de <b>{n}</b>, así que su web tampoco abre. Hay que ir hasta el servidor (o entrar por su iDRAC o iLO).</p>
      <div class="flex flex-wrap gap-2">
        <button class="btn sm whitespace-nowrap" onclick={() => { G.phys[n] = true; gev.add('phys'); gev.add('phys-' + n); }} data-phys>Ir a la consola física</button>
        {#if nd.prev}<button class="btn sm ghost whitespace-nowrap" onclick={() => undo(n)} data-restore>Recuperar el archivo anterior</button>{/if}
      </div>
    </div>
  {:else if G.phys[n] && nd.prev}<div><button class="btn sm ghost whitespace-nowrap" onclick={() => undo(n)} data-restore>Recuperar el archivo anterior</button></div>{/if}

  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center justify-between">
      <h3 class={H3}>Interfaces de {n}</h3>
      <div class="flex flex-wrap gap-1.5">{#each ['bridge', 'bond', 'vlan'] as const as k (k)}<button class="btn sm ghost whitespace-nowrap" onclick={() => add(k)} disabled={!free} data-add-if={k}>+ {KIND[k].slice(6)}</button>{/each}</div>
    </div>
    {#each ifs as i, q (q)}
      <fieldset class="m-0 rounded-lg border border-line-2 bg-sheet-2 p-2.5 grid gap-2 min-w-0" disabled={!free} data-if={i.n}>
        <div class="flex flex-wrap gap-2 items-center justify-between">
          <span class="text-[14px]"><b class="font-mono">{i.n}</b> <span class="text-mute">{KIND[i.k]}</span></span>
          <button class="btn sm ghost whitespace-nowrap" onclick={() => { editIfs(n, (l) => void l.splice(q, 1)); gev.add('if-del'); }} aria-label={`Quitar ${i.n}`} data-if-del={i.n}>Quitar</button>
        </div>
        <div class="grid grid-cols-3 max-sm:grid-cols-2 gap-2">
          {#if i.k === 'vlan'}<label class={LB}>Nombre <input class={IN} value={i.n} oninput={(e) => up(q, { n: val(e).trim() })} spellcheck="false" autocomplete="off" data-if-name /></label>{/if}
          {#if i.k !== 'vlan'}<label class={LB}>{i.k === 'bond' ? 'Tarjetas' : 'Puertos del bridge'} <input class={IN} value={i.ports.join(' ')} onchange={(e) => up(q, { ports: val(e).split(/[ ,]+/).filter(Boolean) })} placeholder="ninguno" spellcheck="false" autocomplete="off" data-if-ports={i.n} /></label>{/if}
          {#if i.k === 'bond'}<label class={LB}>Modo <select class={SEL} value={i.mode} onchange={(e) => up(q, { mode: val(e) as Mode })} data-if-mode={i.n}><option value="active-backup">active-backup</option><option value="802.3ad">LACP (802.3ad)</option></select></label>
          {:else}
            <label class={LB}>Dirección <input class={IN} value={i.ip} onchange={(e) => up(q, { ip: val(e).trim() })} placeholder="ninguna" spellcheck="false" autocomplete="off" data-if-ip={i.n} /></label>
            <label class={LB}>Puerta de enlace <input class={IN} value={i.gw} onchange={(e) => up(q, { gw: val(e).trim() })} placeholder="ninguna" spellcheck="false" autocomplete="off" data-if-gw={i.n} /></label>
          {/if}
        </div>
        {#if i.k === 'bridge'}<label class={CK}><input type="checkbox" checked={i.aware} onchange={(e) => up(q, { aware: e.currentTarget.checked })} data-if-aware={i.n} /> VLAN aware</label>{/if}
      </fieldset>
    {/each}
    <p class="m-0 text-[13.5px] text-mute">Tarjetas de este servidor: {#each NICS as x, k (x)}{k ? ' y ' : ''}<code>{x}</code>{/each}. {byWeb ? 'Nada cambia hasta que lo apliques.' : ''}</p>
  </section>

  {#if nd.nu}
    <section class="rounded-xl border-2 border-warn bg-warn-t p-3 grid gap-2 min-w-0" data-pending={n}>
      <h3 class={H3}>Cambios pendientes</h3>
      <pre class="m-0 rounded-lg bg-code-bg text-code-ink p-3 text-[13px] leading-[1.5] overflow-x-auto" data-diff>{#each diff as d, i (i)}<span class={['block', d.k === '+' ? 'text-led' : d.k === '-' ? 'text-bad-line line-through' : '']}>{d.k} {d.t.replace('\t', '  ')}</span>{/each}</pre>
      {#each errs as e (e)}<p class="m-0 text-[14px] text-bad-ink">{e}</p>{/each}
      <div class="flex flex-wrap gap-2">
        <button class="btn sm whitespace-nowrap" onclick={go} disabled={!free || errs.length > 0} data-apply>Aplicar configuración</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => drop(n)} data-discard>Descartar</button>
      </div>
    </section>
  {/if}

  <details class="rounded-xl border border-line-2 bg-sheet p-3 min-w-0"><summary class="cursor-pointer font-semibold text-[14.5px]">Ver /etc/network/interfaces</summary><pre class="m-0 mt-2 rounded-lg bg-code-bg text-code-ink p-3 text-[13px] leading-[1.5] overflow-x-auto">{ifText(nd.cur).replaceAll('\t', '  ')}</pre></details>
</div>
