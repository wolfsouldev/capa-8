<script lang="ts">
  import { G, gev, killState, killAll } from './store.svelte';
  import { ifc, hhmm, IFS } from '../../engine/fw';

  const S = $derived(G.S);
  $effect(() => {
    gev.add('view-logs');
  });
  const rows = $derived([...S.logs].reverse().filter((l) => (!G.lf.iface || l.iface === G.lf.iface) && (!G.lf.act || (G.lf.act === 'pass' ? l.act === 'pass' : l.act !== 'pass'))));
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1 px-2 border-b border-paper-2 align-middle text-[13px] font-mono whitespace-nowrap';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3';
  const ACT = { pass: ['✓ pasa', 'text-ok-ink'], block: ['✕ bloquea', 'text-bad-ink'], reject: ['⟂ rechaza', 'text-warn-ink'] } as const;
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-baseline">
      <h3 class="m-0 font-display text-[17px]">Estados <span class="font-body font-normal text-[13.5px] text-mute">las conexiones que el firewall recuerda: su respuesta pasa sin mirar reglas</span></h3>
      {#if S.states.length}<button class="btn sm ghost ml-auto whitespace-nowrap" onclick={killAll} data-kill-all>Borrar todos</button>{/if}
    </div>
    {#if S.states.length}
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead><tr><th class={TH}>Int.</th><th class={TH}>Proto</th><th class={TH}>Origen</th><th class={TH}>Destino</th><th class={TH}>Estado</th><th class={TH}>Abierto hace</th><th class={TH}>Caduca en</th><th class={TH}>Regla</th><th class={TH}></th></tr></thead>
          <tbody>
            {#each S.states as s (s.id)}
              <tr class={s.sess && s.from === 'atacante' ? 'bg-bad-t' : ''} data-state={s.from}>
                <td class={TD}>{ifc(s.iface).name}</td>
                <td class={TD}>{s.proto}</td>
                <td class={TD}>{s.src}:{s.sport}</td>
                <td class={TD}>{s.dst}:{s.dport}{#if s.odst}<span class="text-mute"> ({s.odst})</span>{/if}</td>
                <td class={TD}>{s.st}</td>
                <td class={TD}>{s.age >= 60 ? `${Math.round(s.age / 60)} min` : `${s.age} s`}</td>
                <td class={TD}>{s.sess ? 'sesión abierta' : `${s.exp} s`}</td>
                <td class={[TD, 'font-body']}>{s.label}</td>
                <td class={TD}><button class="btn sm ghost" onclick={() => killState(s.id)} data-kill>Matar</button></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="m-0 text-[14px] text-mute">Ninguna. Cada conexión que pasa abre una; las cortas caducan solas (pulsa <b>Pasar 1 minuto</b> en el Mapa).</p>
    {/if}
  </section>

  <section class={SEC}>
    <div class="flex flex-wrap gap-3 items-end">
      <h3 class="m-0 font-display text-[17px] mr-auto">Registro del firewall</h3>
      <label class="grid gap-0.5 text-[13px] text-mute">Interfaz
        <select class="appearance-auto text-[14px] text-ink" bind:value={G.lf.iface} onchange={() => gev.add('logs-filter')} data-lf-if><option value="">todas</option>{#each IFS as f (f.id)}<option value={f.id}>{f.name}</option>{/each}</select>
      </label>
      <label class="grid gap-0.5 text-[13px] text-mute">Qué
        <select class="appearance-auto text-[14px] text-ink" bind:value={G.lf.act} onchange={() => gev.add('logs-filter')} data-lf-act><option value="">todo</option><option value="block">lo bloqueado</option><option value="pass">lo que pasa</option></select>
      </label>
      <span class="text-[13px] text-mute" data-lcount={rows.length}>{rows.length} de {S.logs.length}</span>
    </div>
    {#if rows.length}
      <div class="overflow-x-auto max-h-[420px]">
        <table class="w-full border-collapse" data-logs>
          <thead class="sticky top-0 bg-sheet"><tr><th class={TH}>Hora</th><th class={TH}>Int.</th><th class={TH}>Qué</th><th class={TH}>Origen</th><th class={TH}>Destino</th><th class={TH}>Proto</th><th class={TH}>Regla</th></tr></thead>
          <tbody>
            {#each rows.slice(0, 120) as l (l.id)}
              <tr data-log={l.act}>
                <td class={TD}>{hhmm(l.t)}</td>
                <td class={TD}>{ifc(l.iface).name}</td>
                <td class={[TD, 'font-body font-bold', ACT[l.act][1]]}>{ACT[l.act][0]}</td>
                <td class={TD}>{l.src}{l.sport ? `:${l.sport}` : ''}</td>
                <td class={TD}>{l.dst}{l.dport ? `:${l.dport}` : ''}</td>
                <td class={TD}>{l.proto}</td>
                <td class={[TD, 'font-body whitespace-normal min-w-[12em]']}>{l.label}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="m-0 text-[14px] text-mute">Nada {S.logs.length ? 'con ese filtro' : 'todavía'}. Se registra lo que tira el bloqueo por defecto y lo que deciden las reglas con <b>Registrar</b> marcado.</p>
    {/if}
  </section>
</div>
