<script lang="ts">
  import { cut, G, set } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { AREAS, audit, aps, CN, exists, gbFor, GN, groupsOf, gwOf, LIDS, LIMIT, linkN, MEDN, METERS, metersOf, NN, p2pNet, portsFor, present, siteOf, SN, spofs, works, type LId, type Med, type SId } from '../../engine/cp';
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const LBL = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const SEL = 'appearance-auto text-[14.5px] text-ink w-full min-w-0';
  const NOTE = 'm-0 rounded-lg border-l-4 py-1.5 px-3 text-[14px] [overflow-wrap:anywhere]';
  const S = $derived(G.S);
  const id = $derived(G.sel ?? '');
  const l = $derived(LIDS.includes(id as LId) ? (id as LId) : undefined);
  const s = $derived(id in SN ? (id as SId) : undefined);
  const A = $derived(audit(S));
  const weak = $derived(spofs(S).find((x) => x.id === id));
  const val = (e: Event) => (e.currentTarget as HTMLSelectElement).value;
  const on = (e: Event) => (e.currentTarget as HTMLInputElement).checked;
  const ABOUT: Record<string, string> = { a: 'Laboratorios y aulas. Es donde hay más gente, y a 420 metros.', b: 'Mesas, ordenadores y mucho Wi-Fi.', c: 'Despachos, con un teléfono en cada uno. Es el que queda más lejos.', s: 'Los servidores: la web de notas, la base de datos, la central de teléfonos, el DNS y el DHCP.', core1: 'El centro de la estrella. Une los cuatro edificios y no hace nada más: rápido y simple.', core2: 'El gemelo del primero. Si uno se rompe, el otro sigue.', fw1: 'Decide quién habla con quién y saca el campus a Internet.', fw2: 'El suplente. Se copian el estado, y si uno cae el otro sigue.', isp1: 'Quien da Internet.', isp2: 'Otra empresa y, si se puede, por otra calle.' };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if !id}
    <h3 class={H3}>El campus</h3>
    <p class="m-0 text-ink-2">Pulsa un edificio, un equipo o un enlace para verlo y cambiarlo.</p>
    <ul class="list-none m-0 p-0 grid gap-1.5">{#each AREAS as a (a)}{@const k = A.filter((c) => c.area === a)}<li class="grid grid-cols-[92px_1fr_auto] gap-2 items-center text-[14px]"><b>{a}</b><span class="h-2 rounded-full bg-paper-3 overflow-hidden"><span class={['block h-full', k.every((c) => c.ok) ? 'bg-ok' : 'bg-acc']} style:width={`${(k.filter((c) => c.ok).length / k.length) * 100}%`}></span></span><span class="font-mono">{k.filter((c) => c.ok).length}/{k.length}</span></li>{/each}</ul>
    <div><button class="btn sm ghost whitespace-nowrap" onclick={() => (UI.view = 'aud')}>Ver qué falta</button></div>
  {:else if s}
    <h3 class={H3}>{SN[s]}</h3>
    <p class="m-0 text-ink-2">{ABOUT[s]}</p>
    <p class="m-0 text-[14px]">A <b>{METERS[s]} m</b> del núcleo. Necesita <b>{portsFor(S, s)}</b> tomas{aps(S, s) ? `, contando ${aps(S, s)} puntos de acceso` : ''}, y mueve unos <b>{gbFor(S, s).toFixed(1)} Gb/s</b>.</p>
    <ul class="list-none m-0 p-0 grid gap-1">
      {#each groupsOf(S, s) as g (g)}
        {@const r = works(S, s, g)}
        <li class={['rounded-lg border-l-4 py-1.5 px-3 text-[14px]', r.ok ? 'border-l-ok bg-ok-t' : r.code === 'noplan' || r.code === 'noacc' ? 'border-l-line-2 bg-sheet-2' : 'border-l-bad bg-bad-t']} data-grp={g} data-grp-ok={r.ok ? 1 : 0}><b>{GN[g]}</b>, {S.need[s][g]} equipos: {r.ok ? 'bien' : CN[r.code]}.{#if r.why}<span class="block text-[13.5px]">{r.why}</span>{/if}{#if gwOf(S.site[s].rows[g])}<span class="block font-mono text-[12.5px] text-ink-2">VLAN {S.site[s].rows[g]!.vlan || '?'}, {S.site[s].rows[g]!.net}, puerta {gwOf(S.site[s].rows[g])}</span>{/if}</li>
      {/each}
    </ul>
    <div class="flex flex-wrap gap-2"><button class="btn sm ghost whitespace-nowrap" onclick={() => (UI.view = 'plan')}>Ir al Plan</button><button class="btn sm ghost whitespace-nowrap" onclick={() => (UI.view = 'eq')}>Ir a Equipos</button></div>
  {:else if l}
    {@const k = S.w[l]}
    {@const h = siteOf(l)}
    <h3 class={H3}>{linkN(l)}</h3>
    <p class="m-0 text-ink-2">Son <b>{metersOf(l)} metros</b>. {h ? `A la hora punta pasan unos ${gbFor(S, h).toFixed(1)} Gb/s.` : 'Van en el mismo armario.'} {k.on ? `Su red es la ${p2pNet(l)}.` : ''}</p>
    <label class="flex gap-2 items-start text-[14.5px]"><input type="checkbox" class="mt-1" checked={k.on} onchange={(e) => { const v = on(e); set((x) => { x.w[l].on = v; }); }} data-f-on />Poner este enlace</label>
    {#if k.on}
      <div class="grid grid-cols-2 gap-2.5">
        <label class={LBL}>Medio <select class={SEL} value={k.med} onchange={(e) => { const v = val(e) as Med; set((x) => { x.w[l].med = v; }); }} data-f-med>{#each Object.entries(MEDN) as [m, t] (m)}<option value={m}>{t}</option>{/each}</select></label>
        <label class={LBL}>Velocidad <select class={SEL} value={String(k.gb)} onchange={(e) => { const v = Number(val(e)) as 1 | 10; set((x) => { x.w[l].gb = v; }); }} data-f-gb><option value="1">1 Gb/s</option><option value="10">10 Gb/s</option></select></label>
      </div>
      <p class={[NOTE, metersOf(l) <= LIMIT(k.med, k.gb) ? 'border-l-ok bg-ok-t text-ok-ink' : 'border-l-bad bg-bad-t text-bad-ink']}>A {k.gb} Gb/s, {MEDN[k.med]} llega hasta {LIMIT(k.med, k.gb)} metros.</p>
      {#if !present(S, l)}<p class={[NOTE, 'border-l-warn bg-warn-t text-warn-ink']}>Falta el equipo del otro lado.</p>{/if}
    {/if}
  {:else}
    <h3 class={H3}>{NN[id]}</h3>
    <p class="m-0 text-ink-2">{ABOUT[id]}</p>
    {#if id === 'core2' || id === 'fw2' || id === 'isp2'}<label class="flex gap-2 items-start text-[14.5px]"><input type="checkbox" class="mt-1" checked={S[id]} onchange={(e) => { const v = on(e), k = id as 'core2'; set((x) => { x[k] = v; x.cut = x.cut.filter((c) => c !== k); }); }} data-f-dev />Ponerlo</label>{/if}
  {/if}
  {#if (l && present(S, l)) || (id && !l && !s && exists(S, id))}
    {#if weak && !S.cut.includes(id)}<p class={[NOTE, 'border-l-warn bg-warn-t text-warn-ink']}>Si falla solo esto, {weak.net ? 'el campus se queda sin Internet' : `${weak.hit.map((x) => SN[x]).join(', ')} se ${weak.hit.length > 1 ? 'quedan' : 'queda'} sin servidores`}.</p>{/if}
    <div><button class="btn sm whitespace-nowrap" onclick={() => cut(id)} data-cut>{S.cut.includes(id) ? 'Arreglarlo' : 'Romperlo'}</button></div>
  {/if}
  {#if id}<p class="m-0"><button class="btn sm ghost whitespace-nowrap" onclick={() => (G.sel = null)}>Ver el campus entero</button></p>{/if}
</div>
