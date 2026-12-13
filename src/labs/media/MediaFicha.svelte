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
</script>

{#if UI.view === 'taller'}
  <h2 class="ft">Normas de colores</h2>
  <p class="mut">Con la pestaña del conector hacia abajo y los pines mirando hacia ti, el pin 1 queda a la izquierda.</p>
  <div class="stds">
    {#each [['T568B', T568B], ['T568A', T568A]] as [nm, std]}
      <div class="std">
        <b>{nm}</b>
        <ol>{#each std as w}<li>{NAME(w as string)}</li>{/each}</ol>
      </div>
    {/each}
  </div>
  <p>Los pares viajan trenzados: <b>1 y 2</b> son un par, <b>3 y 6</b> otro, <b>4 y 5</b> otro y <b>7 y 8</b> el último. Por eso el 3 y el 6 están separados en el conector.</p>
  <p>Fast Ethernet (100 Mbps) usa solo los pares 1-2 y 3-6. Gigabit usa los cuatro.</p>
  {#if ct.kind !== 'vacio'}<p class="box">Ahora mismo el cable es: <b>{ct.kind.replace('-', ' ')}</b>{ct.speed ? `, daría ${fmt(ct.speed)}` : ', sin enlace'}.</p>{/if}
{:else if UI.view === 'term'}
  <h2 class="ft">Puerto 5 del switch</h2>
  <p class="mut">Así está configurado el puerto del switch donde va pc-taller. Se cambia desde el panel del switch; aquí lo tienes a mano.</p>
  <label class="fld">Velocidad y dúplex
    <select id="swcfg" value={portIdx} onchange={(ev) => (MS.S.sw = { ...PORTS[+(ev.currentTarget as HTMLSelectElement).value][1] })}>
      {#each PORTS as [nm], i}<option value={i}>{nm}</option>{/each}
    </select>
  </label>
  <h3 class="sh">Tarjeta de pc-taller</h3>
  <p>Configurada en <b>{nicTxt}</b>. Se cambia desde el terminal con <code>sudo ethtool -s eth0 …</code>.</p>
  <label class="chk"><input type="checkbox" bind:checked={MS.S.crimp} data-crimp /> Usar el cable que hice en el taller</label>
  <h3 class="sh">Qué ve cada lado</h3>
  <p>No lo mires todavía: compruébalo con <code>ethtool eth0</code>. Si ya lo hiciste, aquí tienes el resumen.</p>
  <details>
    <summary>Ver el resultado de la negociación</summary>
    <p>{n.msg}</p>
  </details>
{:else if l && e}
  <h2 class="ft">Enlace entre {l.a} y {l.b}</h2>
  <dl class="facts">
    <dt>Distancia</dt><dd>{l.dist} m</dd>
    <dt>Entorno</dt><dd>{ENV[l.env]}</dd>
    <dt>Hace falta</dt><dd>{fmt(l.need)}</dd>
    {#if l.poe}<dt>Alimentación</dt><dd>El equipo se alimenta por el cable (PoE)</dd>{/if}
    {#if l.walls}<dt>Paredes</dt><dd>{l.walls}</dd>{/if}
    {#if l.wireless}<dt>Puerto</dt><dd>Sin puerto de cable, solo radio</dd>{/if}
  </dl>
  <div class="ev" class:ok={e.ok} class:warn={!e.ok && e.up} class:bad={!e.up} data-eval={e.ok ? 'ok' : e.up ? 'warn' : 'bad'}>
    <b>{!l.medium ? 'Sin medio' : e.ok ? 'Cumple' : e.up ? 'Funciona, pero no cumple' : 'Sin enlace'}</b>
    {#if e.up}<span class="sp">{fmt(e.speed)}, {e.errors === 'none' ? 'sin errores' : e.errors === 'some' ? 'algunos errores' : 'muchos errores'}</span>{/if}
    <ul>{#each e.reasons as r}<li>{r}</li>{/each}</ul>
  </div>
  <h3 class="sh">Elige el medio</h3>
  {#if !MS.S.edit}<p class="mut">En esta lección el medio ya está puesto. Usa <b>Pruébalo tú</b> para enviar bits.</p>{/if}
  <div class="media" role="radiogroup" aria-label="Medio del enlace">
    {#each MEDIA_LIST as m}
      <button role="radio" aria-checked={l.medium === m.id} class:on={l.medium === m.id} disabled={!MS.S.edit || MS.busy} onclick={() => setMedium(l.id, m.id)} data-medium={m.id}>
        <span class="mk {m.kind}" aria-hidden="true"></span>
        <span class="mt"><b>{m.name}</b><small>{KIND[m.kind]}, {reach(m)}{m.poe ? ', lleva PoE' : ''}</small></span>
        <span class="cost" title="Coste relativo">{'€'.repeat(m.cost)}</span>
      </button>
    {/each}
  </div>
{:else}
  <h2 class="ft">El mapa</h2>
  <p>Pulsa un <b>enlace</b> del mapa para ver la distancia, el entorno y la velocidad que necesita. Aquí podrás elegir por qué medio va.</p>
  <ul class="leg">
    <li><span class="mk copper"></span>Cobre: cable de pares trenzados</li>
    <li><span class="mk fiber"></span>Fibra óptica</li>
    <li><span class="mk radio"></span>Radio: Wi-Fi</li>
  </ul>
  <p class="mut">El punto de color sobre cada enlace dice si cumple (verde), si funciona a medias (ámbar) o si no hay enlace (rojo).</p>
{/if}
