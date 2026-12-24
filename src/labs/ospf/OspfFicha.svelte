<script lang="ts">
  import { G, K, gev, cableName, nameOf, ENDS } from './store.svelte';
  import { toggle, PAIRS } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { host, linkState, rt, costOf, areaOf, helloOf, deadOf, roleOf, segOf } from '../../engine/ospf';

  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  const k = $derived(K());
  const h = $derived(G.sel ? host(G.sel) : null);
  const r = $derived(G.sel ? k.N.R.find((x) => x.id === G.sel) : null);
  const c = $derived(G.sel?.startsWith('l-') ? G.sel.slice(2) : null);
  const cut = $derived(!!c && G.S.cuts.includes(c));
  const links = $derived(c ? PAIRS.filter((p) => (c.startsWith('t:') ? p[2] === 't' && p.includes(c.slice(2)) : p[2] === c)).map((p) => ({ p, ...linkState(k.N, p[0], p[1], p[2]) })) : []);
  const ends = $derived(c ? ENDS[c].filter((x) => x.startsWith('r')).map((x) => rt(k.N, x)).map((x) => ({ x, i: x.ifs.find((i) => i.seg === (c.startsWith('t:') ? 't' : c))! })) : []);
  const ABOUT: Record<string, string> = {
    r1: 'El centro del campus: une los edificios con los servidores y con la troncal.',
    r2: 'El edificio de profesores. Dos salidas: el cable rápido a R1 y uno viejo de 100 Mb/s a R3.',
    r3: 'Las aulas. También con dos salidas.',
    r4: 'El borde: por aquí se sale a Internet. Tiene la única ruta por defecto escrita a mano.',
    r5: 'El enlace con la sede. Con un pie en el campus y otro en el cable hacia R6.',
    r6: 'La sede, al otro lado de la ciudad. Un solo cable la une al resto.',
    r7: 'Un portátil de un aula con software de router. Habla OSPF y anuncia la IP de Moodle como suya.',
    aula: 'Un PC de un aula. Su puerta de enlace es R3.',
    profe: 'El portátil de un profesor. Su puerta de enlace es R2.',
    moodle: 'El campus virtual, en la red de los servidores, detrás de R1.',
    sede: 'Un PC de la sede. Su puerta de enlace es R6.',
    wifi: 'Un portátil en la Wi-Fi de la sede: otra red, el mismo router.',
    web: 'Cualquier web. No está en las tablas de OSPF: se llega por la ruta por defecto.',
  };
  function conf(id: string) {
    G.r = id;
    UI.view = 'panel';
    gev.add('ficha-conf');
  }
  const ST = { full: 'FULL', '2way': '2-WAY', exstart: 'EXSTART', none: 'no son vecinos', down: 'caído' };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if c}
    <h3 class={H3}>Cable: {cableName(c)}</h3>
    {#if c !== 'isp'}
      <ul class="m-0 p-0 list-none grid gap-1.5">
        {#each links as l (l.p.join())}
          <li class={['rounded-lg border-l-4 bg-sheet-2 py-1.5 px-3 text-[14.5px]', l.st === 'full' ? 'border-l-ok' : l.st === '2way' ? 'border-l-acc' : 'border-l-bad']}><b>{nameOf(l.p[0])} y {nameOf(l.p[1])}</b>: {ST[l.st]}{#if l.why.length && l.st !== 'down'}<br /><span class="text-ink-2">{l.why.join('; ')}</span>{/if}</li>
        {/each}
      </ul>
      <dl class={DL}>
        {#each ends as e (e.x.id)}
          <dt class="text-mute">{e.x.name}</dt>
          <dd class="m-0"><span class="font-mono text-[13.5px]">{e.i.name} {e.i.ip}/{e.i.prefix}</span><br /><span class="text-[13.5px] text-ink-2">{areaOf(e.x, e.i) === null ? 'fuera de OSPF' : `área ${areaOf(e.x, e.i)}, coste ${costOf(e.x, e.i)}, hello ${helloOf(e.i)} y dead ${deadOf(e.i)}, ${roleOf(k.N, e.x, e.i)}`}</span></dd>
        {/each}
      </dl>
      <p class="m-0 text-[14px] text-mute">{segOf(c.startsWith('t:') ? 't' : c).bw} Mb/s, red {segOf(c.startsWith('t:') ? 't' : c).net}.</p>
    {:else}
      <p class="m-0 text-ink-2">La salida del campus. El otro lado es del proveedor y no habla OSPF: R4 tiene una ruta por defecto escrita a mano.</p>
    {/if}
    <div class="flex flex-wrap gap-2"><button class="btn sm whitespace-nowrap" disabled={G.busy} onclick={() => { UI.view = 'lab'; toggle(c); }} data-ficha-cut>{cut ? 'Reparar el cable' : 'Cortar el cable'}</button></div>
  {:else if h}
    <h3 class={H3}>{h.name}</h3>
    <p class="m-0 text-ink-2">{ABOUT[h.id]}</p>
    <dl class={DL}><dt class="text-mute">IP</dt><dd class="m-0 font-mono">{h.ip}</dd></dl>
  {:else if r}
    <h3 class={H3}>{r.name}, {r.label}</h3>
    <p class="m-0 text-ink-2">{ABOUT[r.id]}</p>
    <dl class={DL}>
      <dt class="text-mute">Router-id</dt><dd class="m-0 font-mono">{r.p?.ridNow ?? 'sin OSPF'}</dd>
      <dt class="text-mute">Vecinos</dt><dd class="m-0">{(k.nb[r.id] ?? []).map((n) => `${n.o.name} (${n.state})`).join(', ') || 'ninguno'}</dd>
      <dt class="text-mute">Áreas</dt><dd class="m-0">{(k.areas[r.id] ?? []).join(' y ') || '-'}</dd>
      <dt class="text-mute">Rutas OSPF</dt><dd class="m-0">{k.rib[r.id].filter((e) => e.code.startsWith('O')).length}</dd>
      {#each r.ifs as i (i.name)}<dt class="text-mute font-mono">{i.name}</dt><dd class="m-0 font-mono text-[13.5px]">{i.ip}/{i.prefix}</dd>{/each}
    </dl>
    {#if r.id !== 'r7'}<div class="flex flex-wrap gap-2"><button class="btn sm whitespace-nowrap" onclick={() => conf(r.id)}>Configurar</button></div>{/if}
  {:else}
    <p class="m-0 text-ink-2">Pulsa un router, un equipo o un cable en el mapa para ver su ficha.</p>
  {/if}
</div>
