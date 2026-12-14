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

<div class="diag">
  <div class="top">
    <div class="who" data-complaint>
      <b>Aviso</b>
      <p>{LY.S.who || 'Prueba el terminal: aquí no hay ninguna avería.'}</p>
      <small>Red del aula: 192.168.10.0/24, gateway 192.168.10.1, intranet en 192.168.10.10.</small>
    </div>
    {#if LY.S.fault !== 'none'}
      <div class="ver">
        <b>¿En qué capa está la avería?</b>
        <div class="vb">
          {#each [1, 2, 3, 4, 7] as n}
            <button class="btn sm" class:ko={LY.S.guesses.includes(n)} disabled={LY.S.fixed || LY.S.guesses.includes(n)} onclick={() => verdict(n)} data-verdict={n}>{n} {LAYER_NAME[n as 1]}</button>
          {/each}
        </div>
        {#if LY.S.fixed}<p class="ok" data-fixed>Arreglado. {FAULT_FIX[LY.S.fault]} Compruébalo con <code>curl -I http://intranet</code>.</p>
        {:else if LY.verdict && !LY.verdict.ok}<p class="bad">La capa {LY.verdict.n} no es. Sigue probando de abajo arriba: ¿qué es lo primero que falla?</p>{/if}
      </div>
    {/if}
  </div>
  <div class="grid">
    <ol class="ladder" aria-label="Escalera de diagnóstico, de abajo arriba">
      {#each LADDER as r}
        <li class={'l' + r.n}>
          <span class="ln">{r.n}</span>
          <div>
            <b>{LAYER_NAME[r.n]}</b>
            <p>{r.q}</p>
            <div class="cm">{#each r.cmds as c}<button onclick={() => term?.run(c)} data-run={c}><code>{c}</code></button>{/each}</div>
          </div>
        </li>
      {/each}
    </ol>
    <div class="tw">
      <Terminal bind:this={term} net={diagNet} onrun={(r) => diagRan(r)} rows={17} label="Terminal de pc-aula" hello="Empieza por abajo: ¿hay enlace? Pulsa las órdenes de la escalera o escríbelas tú." />
    </div>
  </div>
</div>

<style>
  .diag { flex: 1; min-height: 0; overflow: auto; padding: 12px 16px; display: grid; gap: 12px; align-content: start; }
  .top { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 12px; }
  .who { background: var(--warn-t); border-left: 4px solid var(--warn); border-radius: 8px; padding: 8px 12px; }
  .who p { margin: 4px 0; font-size: 15px; }
  .who small { color: var(--ink-2); font-size: 13px; }
  .ver { background: var(--sheet-2); border: 1px solid var(--line); border-radius: 8px; padding: 8px 12px; }
  .vb { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
  .vb .ko { text-decoration: line-through; color: var(--bad-ink); border-style: dashed; cursor: not-allowed; }
  .ok { color: var(--ok-ink); margin: 8px 0 0; font-size: 14.5px; }
  .bad { color: var(--bad-ink); margin: 8px 0 0; font-size: 14.5px; }
  .grid { display: grid; grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.4fr); gap: 12px; align-items: start; }
  .ladder { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .ladder li { display: flex; gap: 8px; background: var(--sheet); border: 1px solid var(--line); border-radius: 8px; padding: 8px; }
  .ln { flex: none; width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; font-family: var(--fm); font-weight: 700; color: var(--on-color); }
  .l7 .ln { background: var(--l7); }
  .l4 .ln { background: var(--l4); }
  .l3 .ln { background: var(--l3); }
  .l2 .ln { background: var(--l2); color: var(--ink); }
  .l1 .ln { background: var(--l1); }
  .ladder b { font-family: var(--fd); font-size: 14.5px; }
  .ladder p { margin: 0 0 4px; font-size: 13.5px; color: var(--ink-2); }
  .cm { display: flex; flex-wrap: wrap; gap: 4px; }
  .cm button { border: 1px solid var(--line-2); background: var(--sheet-2); border-radius: 6px; padding: 2px 8px; cursor: pointer; }
  .cm button:hover { border-color: var(--acc); }
  .cm code { font-family: var(--fm); font-size: 12px; background: none; padding: 0; }
  .tw { min-width: 0; }
  @media (max-width: 1100px) { .grid, .top { grid-template-columns: minmax(0, 1fr); } }
</style>
