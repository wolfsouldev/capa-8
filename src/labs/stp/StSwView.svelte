<script lang="ts">
  import { G, gev, topo, eff, managed, sw, peerOf, setMode, setPrio, setPort, bounce, rootPrimary, rootSecondary, stName, ROLE } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { PRIOS, COST, bidTxt, ifName, macDots, type Mode } from '../../engine/stp';

  const T = $derived(topo());
  const st = $derived(eff());
  $effect(() => {
    if (!managed().some((s) => s.id === G.swTab)) G.swTab = managed()[0]?.id ?? '';
  });
  const S = $derived(sw(G.swTab));
  const b = $derived(S ? T.br[S.id] : null);
  let costs = $state<Record<string, string>>({});
  $effect(() => {
    const s = S;
    if (!s) return;
    const o: Record<string, string> = {};
    for (const p of s.ports) o[p.n] = p.cost != null ? String(p.cost) : '';
    costs = o;
  });
  function tab(id: string) {
    G.swTab = id;
    gev.add('swtab-' + id);
  }
  function mode(e: Event) {
    setMode((e.target as HTMLSelectElement).value as Mode);
  }
  function prio(e: Event) {
    const err = setPrio(G.swTab, +(e.target as HTMLSelectElement).value);
    if (err) toast(err, 'e');
  }
  function cost(n: number) {
    const v = (costs[n] ?? '').trim();
    const err = setPort(G.swTab, n, { cost: v === '' ? undefined : +v });
    if (err) toast(err, 'e');
  }
  function pprio(n: number, e: Event) {
    const err = setPort(G.swTab, n, { prio: +(e.target as HTMLSelectElement).value });
    if (err) toast(err, 'e');
  }
  const PP = Array.from({ length: 16 }, (_, i) => i * 16);
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle';
  const IN = 'leading-[inherit] font-mono text-[14px] py-0.5 px-1.5 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const RC: Record<string, string> = { root: 'bg-ok text-on-color', desig: 'bg-acc text-on-color', alt: 'bg-warn text-ink', backup: 'bg-warn text-ink', none: 'bg-paper-3 text-ink', off: 'bg-paper-3 text-mute' };
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <section class="flex flex-wrap gap-x-6 gap-y-2 items-end">
    <label class="grid gap-0.5 text-[13px] text-mute">Protocolo (en todos los switches)
      <select class="appearance-auto text-[15px]" value={G.S.mode} onchange={mode} data-mode-sel>
        <option value="stp">STP clásico (802.1D, pvst)</option>
        <option value="rstp">RSTP (802.1w, rapid-pvst)</option>
        <option value="off">Apagado (no spanning-tree)</option>
      </select>
    </label>
    <p class="m-0 text-[13.5px] text-ink-2 max-w-[44em]">{G.S.mode === 'off' ? 'Sin STP nadie bloquea nada: cualquier bucle se convierte en una tormenta.' : G.S.mode === 'rstp' ? 'RSTP converge en un segundo entre switches. Los puertos de los PC siguen necesitando PortFast.' : 'STP clásico: un puerto tarda 30 s en reenviar (15 escuchando y 15 aprendiendo), o 50 s si antes espera a que caduque la BPDU vieja.'}</p>
  </section>

  <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Switch">
    {#each managed() as s (s.id)}
      <button class={['border-[1.5px] rounded-lg py-1.5 px-3 text-[14px] font-semibold cursor-pointer', G.swTab === s.id ? 'bg-ink text-paper border-ink' : 'bg-sheet border-line-2 text-ink-2']} role="tab" aria-selected={G.swTab === s.id} onclick={() => tab(s.id)} data-swtab={s.id}>
        {s.name}{T.br[s.id]?.isRoot && G.S.mode !== 'off' ? ' (raíz)' : ''}
      </button>
    {/each}
  </div>

  {#if S && b}
    <section class="grid gap-3">
      <div class="flex flex-wrap gap-x-6 gap-y-2 items-end">
        <label class="grid gap-0.5 text-[13px] text-mute">Prioridad del switch
          <select class="appearance-auto font-mono text-[15px]" value={S.prio} onchange={prio} data-prio>
            {#each PRIOS as p (p)}<option value={p}>{p}{p === 32768 ? ' (por defecto)' : ''}</option>{/each}
          </select>
        </label>
        <div class="grid gap-0.5 text-[13px] text-mute">Bridge ID (prioridad.MAC)<code class="text-[15px] font-bold text-ink bg-transparent p-0">{bidTxt(S)}</code></div>
        <div class="grid gap-0.5 text-[13px] text-mute">MAC<code class="text-[14px] text-ink-2 bg-transparent p-0">{macDots(S.mac)}</code></div>
        <div class="flex gap-2">
          <button class="btn sm" onclick={() => { const e = rootPrimary(S.id); if (e) toast(e, 'e'); else gev.add('root-primary-' + S.id); }} data-root-primary>Hacerlo raíz</button>
          <button class="btn sm ghost" onclick={() => { rootSecondary(S.id); gev.add('root-secondary-' + S.id); }} data-root-secondary>Raíz de reserva</button>
        </div>
      </div>
      <p class="m-0 text-[14px] text-ink-2" data-br-sum>
        {#if G.S.mode === 'off'}STP apagado: este switch no manda ni escucha BPDU.
        {:else if b.isRoot}<b class="text-ok-ink">Es la raíz.</b> Todos sus puertos con cable son designados.
        {:else}Raíz: <b>{sw(b.rootId)?.name}</b> (<code>{b.root}</code>). Coste hasta ella: <b>{b.cost}</b>, por su puerto raíz <b>{b.rp ? ifName(b.rp) : 'ninguno'}</b>.{/if}
      </p>
      <p class="m-0 text-[13px] text-mute">La prioridad va de 0 a 61440 en saltos de 4096 (los 12 bits de abajo guardan el número de VLAN). Gana la BID <b class="text-ink-2">más baja</b>.</p>
    </section>

    <section class="overflow-x-auto">
      <table class="w-full border-collapse text-[14px]" data-ports>
        <thead>
          <tr><th class={TH}>Puerto</th><th class={TH}>Conectado a</th><th class={TH}>Coste</th><th class={TH}>Prio</th><th class={TH}>Papel</th><th class={TH}>Estado</th><th class={TH}>PortFast</th><th class={TH}>BPDU Guard</th><th class={TH}></th></tr>
        </thead>
        <tbody>
          {#each S.ports as p (p.n)}
            {@const k = `${S.id}:${p.n}`}
            {@const pi = T.ports[k]}
            {@const peer = peerOf(S.id, p.n)}
            {@const state = st[k] ?? pi?.state ?? 'dis'}
            {@const role = state === 'dis' ? 'off' : (pi?.role ?? 'off')}
            <tr class={G.port === k ? 'bg-acc-t' : ''} data-prow={p.n}>
              <td class={[TD, 'font-mono font-bold']}>{ifName(p.n)}</td>
              <td class={TD}>{#if peer}{peer.name}{#if !peer.live}<span class="text-bad-ink font-semibold"> (sin luz)</span>{/if}{:else}<span class="text-mute">sin cable</span>{/if}</td>
              <td class={TD}>
                <span class="inline-flex gap-1 items-center">
                  <input class={[IN, 'w-[4.5em]']} bind:value={costs[p.n]} placeholder={String(peer ? COST[peer.l.speed] : 4)} aria-label={`Coste de ${ifName(p.n)}`} onkeydown={(e) => e.key === 'Enter' && cost(p.n)} data-cost={p.n} />
                  <button class="btn sm ghost" onclick={() => cost(p.n)} data-cost-go={p.n}>OK</button>
                </span>
              </td>
              <td class={TD}>
                <select class="appearance-auto font-mono" value={p.prio} onchange={(e) => pprio(p.n, e)} aria-label={`Prioridad de ${ifName(p.n)}`} data-pprio={p.n}>{#each PP as v (v)}<option value={v}>{v}</option>{/each}</select>
              </td>
              <td class={TD}>{#if peer && G.S.mode !== 'off'}<span class={['rounded-md px-1.5 py-0.5 text-[12.5px] font-bold', RC[role]]}>{ROLE[role][0] || 'ninguno'}</span>{:else}<span class="text-mute">sin uso</span>{/if}</td>
              <td class={[TD, 'whitespace-nowrap']}>{#if p.err}<b class="text-bad-ink">err-disabled</b>{:else if p.shut}<span class="text-bad-ink">apagado</span>{:else if peer}{stName(state)}{:else}<span class="text-mute">sin uso</span>{/if}</td>
              <td class={TD}><input type="checkbox" checked={p.edge} onchange={(e) => setPort(S.id, p.n, { edge: (e.target as HTMLInputElement).checked })} aria-label={`PortFast en ${ifName(p.n)}`} data-edge={p.n} /></td>
              <td class={TD}><input type="checkbox" checked={p.guard} onchange={(e) => setPort(S.id, p.n, { guard: (e.target as HTMLInputElement).checked })} aria-label={`BPDU Guard en ${ifName(p.n)}`} data-guard={p.n} /></td>
              <td class={TD}>
                {#if p.err}<button class="btn sm" onclick={() => bounce(S.id, p.n)} data-recover={p.n}>Recuperar</button>
                {:else}<button class="btn sm ghost" onclick={() => setPort(S.id, p.n, { shut: !p.shut })} data-shut={p.n}>{p.shut ? 'Encender' : 'Apagar'}</button>{/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="mt-2 mb-0 text-[13px] text-mute">Coste vacío: el de la velocidad del cable (1 Gb/s = 4, 100 Mb/s = 19). <b class="text-ink-2">PortFast</b> solo en puertos de PC; <b class="text-ink-2">BPDU Guard</b> apaga el puerto si por él llega una BPDU (alguien enchufó un switch).</p>
    </section>
  {/if}
</div>
