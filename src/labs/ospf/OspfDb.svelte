<script lang="ts">
  import { G, K, gev, RS, nameOf } from './store.svelte';
  import { lsdb, externals, lkey, lseq, KSAY, type Lsa } from '../../engine/ospf';

  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3 min-w-0';
  const SEL = 'appearance-auto text-[14.5px] font-semibold text-ink';
  const k = $derived(K());
  $effect(() => {
    gev.add('view-db');
  });
  const areas = $derived(k.areas[G.db.r] ?? []);
  const area = $derived(areas.includes(G.db.area) ? G.db.area : (areas[0] ?? 0));
  const L = $derived(areas.length ? [...lsdb(k, G.db.r, area), ...externals(k, G.db.r)] : []);
  const Q = $derived((k.areas[G.db.cmp] ?? []).includes(area) ? [...lsdb(k, G.db.cmp, area), ...externals(k, G.db.cmp)] : null);
  const same = $derived(!!Q && JSON.stringify(L.map(lkey).sort()) === JSON.stringify(Q.map(lkey).sort()));
  const groups = $derived(([1, 2, 3, 4, 5] as const).map((t) => ({ t, ls: L.filter((l) => l.k === t) })).filter((g) => g.ls.length));
  const who = (rid: string) => k.N.R.find((r) => r.p?.ridNow === rid)?.name ?? rid;
  const sel = $derived(L.find((l) => lkey(l) === G.db.lsa));
  function open(l: Lsa) {
    G.db.lsa = lkey(l);
    gev.add('lsa');
    gev.add(`lsa-${l.k}`);
    gev.add(`lsa-${l.k}-${l.adv}`);
  }
  function setR(v: string) {
    G.db.r = v;
    gev.add('db-' + v);
  }
  function setC(v: string) {
    G.db.cmp = v;
    gev.add('db-cmp');
    gev.add(`db-cmp-${G.db.r}-${v}`);
  }
  const title = (l: Lsa) => (l.k === 1 ? who(l.adv) : l.k === 2 ? `red ${l.id}/${l.prefix}` : l.k === 4 ? `hacia ${who(l.id)}` : `${l.id}/${l.prefix}`);
  const TONE: Record<number, string> = { 1: 'bg-acc-t border-acc', 2: 'bg-ok-t border-ok', 3: 'bg-warn-t border-warn', 4: 'bg-warn-t border-warn', 5: 'bg-bad-t border-bad' };
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-3 auto-rows-max">
  <section class={SEC}>
    <div class="flex flex-wrap gap-x-4 gap-y-2 items-center text-[14px] text-mute">
      <label class="flex gap-2 items-center">El mapa que guarda <select class={SEL} value={G.db.r} onchange={(e) => setR((e.currentTarget as HTMLSelectElement).value)} data-db-r>{#each RS as r (r)}<option value={r}>{nameOf(r)}</option>{/each}</select></label>
      {#if areas.length > 1}<label class="flex gap-2 items-center">del área <select class={SEL} value={String(area)} onchange={(e) => { G.db.area = +(e.currentTarget as HTMLSelectElement).value; gev.add(`db-area-${G.db.r}-${G.db.area}`); }} data-db-area>{#each areas as a (a)}<option value={String(a)}>{a}</option>{/each}</select></label>{:else if areas.length}<span>del área <b class="text-ink">{area}</b></span>{/if}
      <label class="flex gap-2 items-center">Compáralo con el de <select class={SEL} value={G.db.cmp} onchange={(e) => setC((e.currentTarget as HTMLSelectElement).value)} data-db-cmp>{#each RS as r (r)}<option value={r}>{nameOf(r)}</option>{/each}</select></label>
      {#if areas.length && G.db.cmp !== G.db.r}<span class={['whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold', same ? 'bg-ok-t border-ok text-ok-ink' : 'bg-warn-t border-warn text-warn-ink']} data-same={same}>{same ? 'Son iguales' : Q ? 'Son distintos' : `${nameOf(G.db.cmp)} no está en el área ${area}`}</span>{/if}
    </div>
    <p class="m-0 text-[14px] text-ink-2">Cada ficha es una <b>LSA</b>: un trozo del mapa que escribe un router y copian todos los de su área. Pulsa una para leerla.</p>
  </section>

  {#if !areas.length}
    <section class={SEC}><p class="m-0 text-[15px] text-ink-2">{nameOf(G.db.r)} no tiene OSPF en ninguna interfaz: su mapa está vacío.</p></section>
  {/if}
  {#each groups as g (g.t)}
    <section class={SEC}>
      <h3 class="m-0 font-display text-[16px]">Tipo {g.t}. {KSAY[g.t]}</h3>
      <div class="grid gap-2 grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">
        {#each g.ls as l (lkey(l))}
          <button class={['grid gap-0.5 text-left rounded-lg border-[1.5px] py-2 px-3 cursor-pointer hover:border-ink', TONE[l.k], G.db.lsa === lkey(l) && 'outline-2 outline-ink outline-offset-1']} onclick={() => open(l)} data-lsa={`${l.k}-${l.adv}`}>
            <b class="font-display text-[14.5px] text-ink">{title(l)}</b>
            <span class="text-[12.5px] text-ink-2">{l.k === 1 ? `${l.links.length} ${l.links.length === 1 ? 'enlace' : 'enlaces'}` : `la escribe ${who(l.adv)}`}</span>
            <span class="font-mono text-[11.5px] text-ink-2">versión {parseInt(lseq(k.N, l).slice(-4), 16)}</span>
          </button>
        {/each}
      </div>
    </section>
  {/each}

  {#if sel}
    <section class="grid gap-2 rounded-xl border-[1.5px] border-acc bg-sheet p-3" data-lsa-detail>
      <h3 class="m-0 font-display text-[16px]">{sel.k === 1 ? `Lo que ${who(sel.adv)} cuenta de sí mismo` : sel.k === 2 ? `Quién está conectado a ${sel.id}/${sel.prefix}` : sel.k === 3 ? `Una red de otra área` : sel.k === 4 ? 'Cómo llegar al que tiene la salida' : 'Una ruta de fuera de OSPF'}</h3>
      <p class="m-0 font-mono text-[13px] text-mute">Link ID {sel.id}, ADV Router {sel.adv}, Seq {lseq(k.N, sel)}</p>
      {#if sel.k === 1}
        <ul class="m-0 pl-5 grid gap-1 text-[14.5px]">
          {#each sel.links as e, n (n)}
            <li>{#if e.t === 'stub'}Tengo la red <code>{e.dst}/{e.prefix}</code>, con coste <b>{e.cost}</b>. Ahí no hay más routers.{:else if e.t === 'transit'}Estoy (con <code>{e.self}</code>) en la red cuyo DR es <code>{e.net}</code>, con coste <b>{e.cost}</b>.{:else}Estoy unido a <b>{who(e.rid)}</b> por un cable directo, con coste <b>{e.cost}</b>.{/if}</li>
          {/each}
        </ul>
      {:else if sel.k === 2}
        <p class="m-0 text-[14.5px]">La escribe el <b>DR</b>, {who(sel.adv)}, en nombre de la red: aquí estamos <b>{sel.att.map(who).join(', ')}</b>.</p>
      {:else if sel.k === 3}
        <p class="m-0 text-[14.5px]">{who(sel.adv)}, que está en dos áreas, dice: «por mí se llega a <code>{sel.id}/{sel.prefix}</code> con coste <b>{sel.cost}</b>». No cuenta cómo es la otra área por dentro.</p>
      {:else if sel.k === 4}
        <p class="m-0 text-[14.5px]">{who(sel.adv)} dice: «{who(sel.id)}, el que trae rutas de fuera, está a coste <b>{sel.cost}</b> de mí».</p>
      {:else}
        <p class="m-0 text-[14.5px]">{who(sel.adv)} trae esta ruta de fuera, con métrica <b>{sel.cost}</b>. Llega a todas las áreas sin cambiar.</p>
      {/if}
    </section>
  {/if}
</div>
