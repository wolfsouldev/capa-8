<script lang="ts">
  import { MS, link, setMedium, nego, cableTest } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { evalLink, MEDIA_LIST, fmt, radioRange, T568A, T568B, WIRES, type PortCfg } from '../../engine/media';

  const l = $derived(MS.sel ? link(MS.sel) : null);
  const e = $derived(l ? evalLink(l) : null);
  const ENV: Record<string, string> = { oficina: 'Oficina o aula, sin ruido', nave: 'Nave con motores y cables de fuerza', exterior: 'Al aire libre, entre edificios', aula: 'Interior con paredes' };
  const KIND: Record<string, string> = { copper: 'cobre', fiber: 'fibra', radio: 'radio' };
  const reach = (m: (typeof MEDIA_LIST)[number]) => (m.kind === 'radio' ? `${radioRange(m, l?.walls)} m${l?.walls ? ' con estas paredes' : ''}` : m.modes.map(([s, r]) => `${fmt(s)} hasta ${r >= 1000 ? r / 1000 + ' km' : r + ' m'}`).join(', '));
  const PORTS: [string, PortCfg][] = [
    ['Automático', { auto: true, speed: 1000, duplex: 'Full' }],
    ['1000 Mbps full', { auto: false, speed: 1000, duplex: 'Full' }],
    ['100 Mbps full', { auto: false, speed: 100, duplex: 'Full' }],
    ['100 Mbps half', { auto: false, speed: 100, duplex: 'Half' }],
    ['10 Mbps half', { auto: false, speed: 10, duplex: 'Half' }],
  ];
  const portIdx = $derived(PORTS.findIndex(([, p]) => p.auto === MS.S.sw.auto && (p.auto || (p.speed === MS.S.sw.speed && p.duplex === MS.S.sw.duplex))));
  const nicTxt = $derived(MS.S.nic.auto ? 'automático (autonegociación)' : `fijo a ${MS.S.nic.speed} Mbps ${MS.S.nic.duplex === 'Full' ? 'full' : 'half'}`);
  const n = $derived(nego());
  const ct = $derived(cableTest());
  const NAME = (w: string) => WIRES[w as keyof typeof WIRES].name;
  // muestra de cada medio: cobre, fibra (más gruesa) o radio (a trazos)
  const MK: Record<string, string> = { copper: 'h-1.5 bg-copper', fiber: 'h-2 bg-fiber', radio: 'h-1.5 bg-[repeating-linear-gradient(90deg,var(--radio)_0_4px,transparent_4px_8px)]' };
  const mk = 'inline-block w-7 flex-none rounded-[3px]';
</script>

{#if UI.view === 'taller'}
  <h2 class="m-0 mb-2 text-[22px]">Normas de colores</h2>
  <p class="text-[14.5px] text-mute">Con la pestaña del conector hacia abajo y los pines mirando hacia ti, el pin 1 queda a la izquierda.</p>
  <div class="grid grid-cols-2 gap-3">
    {#each [['T568B', T568B], ['T568A', T568A]] as [nm, std]}
      <div class="rounded-lg border border-line bg-sheet-2 px-3 py-2">
        <b>{nm}</b>
        <ol class="mt-1 mb-0 pl-5 text-[14px]">{#each std as w}<li>{NAME(w as string)}</li>{/each}</ol>
      </div>
    {/each}
  </div>
  <p>Los pares viajan trenzados: <b>1 y 2</b> son un par, <b>3 y 6</b> otro, <b>4 y 5</b> otro y <b>7 y 8</b> el último. Por eso el 3 y el 6 están separados en el conector.</p>
  <p>Fast Ethernet (100 Mbps) usa solo los pares 1-2 y 3-6. Gigabit usa los cuatro.</p>
  {#if ct.kind !== 'vacio'}<p class="rounded-lg bg-acc-t px-3 py-2">Ahora mismo el cable es: <b>{ct.kind.replace('-', ' ')}</b>{ct.speed ? `, daría ${fmt(ct.speed)}` : ', sin enlace'}.</p>{/if}
{:else if UI.view === 'term'}
  <h2 class="m-0 mb-2 text-[22px]">Puerto 5 del switch</h2>
  <p class="text-[14.5px] text-mute">Así está configurado el puerto del switch donde va pc-taller. Se cambia desde el panel del switch; aquí lo tienes a mano.</p>
  <label class="grid gap-1 text-[14px] text-ink-2">Velocidad y dúplex
    <select class="appearance-auto" id="swcfg" value={portIdx} onchange={(ev) => (MS.S.sw = { ...PORTS[+(ev.currentTarget as HTMLSelectElement).value][1] })}>
      {#each PORTS as [nm], i}<option value={i}>{nm}</option>{/each}
    </select>
  </label>
  <h3 class="mt-4 mb-2 text-[16px]">Tarjeta de pc-taller</h3>
  <p>Configurada en <b>{nicTxt}</b>. Se cambia desde el terminal con <code>sudo ethtool -s eth0 …</code>.</p>
  <label class="mt-2 flex items-center gap-2 text-[15px]"><input type="checkbox" bind:checked={MS.S.crimp} data-crimp /> Usar el cable que hice en el taller</label>
  <h3 class="mt-4 mb-2 text-[16px]">Qué ve cada lado</h3>
  <p>No lo mires todavía: compruébalo con <code>ethtool eth0</code>. Si ya lo hiciste, aquí tienes el resumen.</p>
  <details class="rounded-lg bg-sheet-2 px-3 py-2">
    <summary class="cursor-pointer font-bold">Ver el resultado de la negociación</summary>
    <p>{n.msg}</p>
  </details>
{:else if l && e}
  <h2 class="m-0 mb-2 text-[22px]">Enlace entre {l.a} y {l.b}</h2>
  <dl class="mt-0 mb-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[15px]">
    <dt class="text-mute">Distancia</dt><dd class="m-0 font-bold">{l.dist} m</dd>
    <dt class="text-mute">Entorno</dt><dd class="m-0 font-bold">{ENV[l.env]}</dd>
    <dt class="text-mute">Hace falta</dt><dd class="m-0 font-bold">{fmt(l.need)}</dd>
    {#if l.poe}<dt class="text-mute">Alimentación</dt><dd class="m-0 font-bold">El equipo se alimenta por el cable (PoE)</dd>{/if}
    {#if l.walls}<dt class="text-mute">Paredes</dt><dd class="m-0 font-bold">{l.walls}</dd>{/if}
    {#if l.wireless}<dt class="text-mute">Puerto</dt><dd class="m-0 font-bold">Sin puerto de cable, solo radio</dd>{/if}
  </dl>
  <div class={['rounded-lg border-l-4 px-3 py-2', !e.up ? 'border-bad bg-bad-t' : e.ok ? 'border-ok bg-ok-t' : 'border-warn bg-warn-t']} data-eval={e.ok ? 'ok' : e.up ? 'warn' : 'bad'}>
    <b class="font-display text-[16px]">{!l.medium ? 'Sin medio' : e.ok ? 'Cumple' : e.up ? 'Funciona, pero no cumple' : 'Sin enlace'}</b>
    {#if e.up}<span class="ml-2 font-mono text-[13px]">{fmt(e.speed)}, {e.errors === 'none' ? 'sin errores' : e.errors === 'some' ? 'algunos errores' : 'muchos errores'}</span>{/if}
    <ul class="mt-1 mb-0 pl-5 text-[14.5px]">{#each e.reasons as r}<li>{r}</li>{/each}</ul>
  </div>
  <h3 class="mt-4 mb-2 text-[16px]">Elige el medio</h3>
  {#if !MS.S.edit}<p class="text-[14.5px] text-mute">En esta lección el medio ya está puesto. Usa <b>Pruébalo tú</b> para enviar bits.</p>{/if}
  <div class="grid gap-1" role="radiogroup" aria-label="Medio del enlace">
    {#each MEDIA_LIST as m}
      <button class="flex cursor-pointer items-center gap-3 rounded-lg border-[1.5px] border-line bg-sheet px-3 py-2 text-left text-ink enabled:hover:border-acc aria-checked:border-acc aria-checked:enabled:bg-acc-t disabled:cursor-not-allowed disabled:bg-paper-2 disabled:text-mute" role="radio" aria-checked={l.medium === m.id} disabled={!MS.S.edit || MS.busy} onclick={() => setMedium(l.id, m.id)} data-medium={m.id}>
        <span class="{mk} {MK[m.kind]}" aria-hidden="true"></span>
        <span class="grid min-w-0 flex-1"><b class="text-[15px]">{m.name}</b><small class="text-[12.5px] text-mute">{KIND[m.kind]}, {reach(m)}{m.poe ? ', lleva PoE' : ''}</small></span>
        <span class="text-[12.5px] text-note-ink" title="Coste relativo">{'€'.repeat(m.cost)}</span>
      </button>
    {/each}
  </div>
{:else}
  <h2 class="m-0 mb-2 text-[22px]">El mapa</h2>
  <p>Pulsa un <b>enlace</b> del mapa para ver la distancia, el entorno y la velocidad que necesita. Aquí podrás elegir por qué medio va.</p>
  <ul class="grid list-none gap-2 p-0">
    <li class="flex items-center gap-3"><span class="{mk} {MK.copper}"></span>Cobre: cable de pares trenzados</li>
    <li class="flex items-center gap-3"><span class="{mk} {MK.fiber}"></span>Fibra óptica</li>
    <li class="flex items-center gap-3"><span class="{mk} {MK.radio}"></span>Radio: Wi-Fi</li>
  </ul>
  <p class="text-[14.5px] text-mute">El punto de color sobre cada enlace dice si cumple (verde), si funciona a medias (ámbar) o si no hay enlace (rojo).</p>
{/if}
