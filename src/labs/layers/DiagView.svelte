<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { LY, lev, diagNet, diagRan } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { FAULT_LAYER, FAULT_FIX, LAYER_NAME } from '../../engine/layers';

  let term: ReturnType<typeof Terminal> | undefined = $state();
  const LADDER: { n: 1 | 2 | 3 | 4 | 7; q: string; cmds: string[] }[] = [
    { n: 7, q: '¿Se resuelve el nombre y contesta la aplicación?', cmds: ['nslookup intranet', 'curl -I http://intranet'] },
    { n: 4, q: '¿Está abierto el puerto del servicio?', cmds: ['nc -zv intranet 80'] },
    { n: 3, q: '¿Tengo IP en la red buena y llego por IP?', cmds: ['ip a', 'ip route', 'ping -c 2 192.168.10.1', 'ping -c 2 192.168.10.10'] },
    { n: 2, q: '¿Conozco la MAC del gateway (ARP)?', cmds: ['ip neigh'] },
    { n: 1, q: '¿Hay enlace en el cable?', cmds: ['ip link show eth0', 'ethtool eth0'] },
  ];
  const LN: Record<number, string> = { 7: 'bg-l7 text-on-color', 4: 'bg-l4 text-on-color', 3: 'bg-l3 text-on-color', 2: 'bg-l2 text-ink', 1: 'bg-l1 text-on-color' };
  function verdict(n: number) {
    if (LY.S.fault === 'none' || LY.S.fixed) return;
    const ok = FAULT_LAYER[LY.S.fault] === n;
    LY.verdict = { ok, n };
    if (ok) {
      LY.S.fixed = true;
      lev.add('diag-ok');
      toast('Diagnóstico correcto: avería arreglada.', 'g');
    } else {
      LY.S.guesses = [...LY.S.guesses, n];
      lev.add('diag-wrong');
    }
  }
</script>

<div class="grid min-h-0 flex-1 content-start gap-3 overflow-auto px-4 py-3">
  <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3 max-[1100px]:grid-cols-1">
    <div class="rounded-lg border-l-4 border-warn bg-warn-t px-3 py-2" data-complaint>
      <b>Aviso</b>
      <p class="my-1 text-[15px]">{LY.S.who || 'Prueba el terminal: aquí no hay ninguna avería.'}</p>
      <small class="text-[13px] text-ink-2">Red del aula: 192.168.10.0/24, gateway 192.168.10.1, intranet en 192.168.10.10.</small>
    </div>
    {#if LY.S.fault !== 'none'}
      <div class="rounded-lg border border-line bg-sheet-2 px-3 py-2">
        <b>¿En qué capa está la avería?</b>
        <div class="mt-2 flex flex-wrap gap-1">
          {#each [1, 2, 3, 4, 7] as n}
            <button class={['btn sm', LY.S.guesses.includes(n) && 'cursor-not-allowed border-dashed text-bad-ink line-through']} disabled={LY.S.fixed || LY.S.guesses.includes(n)} onclick={() => verdict(n)} data-verdict={n}>{n} {LAYER_NAME[n as 1]}</button>
          {/each}
        </div>
        {#if LY.S.fixed}<p class="mx-0 mt-2 mb-0 text-[14.5px] text-ok-ink" data-fixed>Arreglado. {FAULT_FIX[LY.S.fault]} Compruébalo con <code>curl -I http://intranet</code>.</p>
        {:else if LY.verdict && !LY.verdict.ok}<p class="mx-0 mt-2 mb-0 text-[14.5px] text-bad-ink">La capa {LY.verdict.n} no es. Sigue probando de abajo arriba: ¿qué es lo primero que falla?</p>{/if}
      </div>
    {/if}
  </div>
  <div class="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.4fr)] gap-3 max-[1100px]:grid-cols-1">
    <ol class="m-0 grid list-none content-start gap-1 p-0" aria-label="Escalera de diagnóstico, de abajo arriba">
      {#each LADDER as r}
        <li class="flex gap-2 rounded-lg border border-line bg-sheet p-2">
          <span class="grid size-7 flex-none place-items-center rounded-lg font-mono font-bold {LN[r.n]}">{r.n}</span>
          <div>
            <b class="font-display text-[14.5px]">{LAYER_NAME[r.n]}</b>
            <p class="mx-0 mt-0 mb-1 text-[13.5px] text-ink-2">{r.q}</p>
            <div class="flex flex-wrap gap-1">{#each r.cmds as c}<button class="cursor-pointer rounded-md border border-line-2 bg-sheet-2 px-2 py-0.5 hover:border-acc" onclick={() => term?.run(c)} data-run={c}><code class="bg-transparent p-0 font-mono text-[12px]">{c}</code></button>{/each}</div>
          </div>
        </li>
      {/each}
    </ol>
    <div class="flex min-w-0 flex-col">
      <Terminal bind:this={term} net={diagNet} onrun={(r) => diagRan(r)} rows={17} label="Terminal de pc-aula" hello="Empieza por abajo: ¿hay enlace? Pulsa las órdenes de la escalera o escríbelas tú." />
    </div>
  </div>
</div>
