<script lang="ts">
  import { ev, G, set } from './store.svelte';
  import { toast, UI } from '../shell/ui.svelte';
  import { auto, blockFor, CAMPUS, GN, ipS, net, parse, plan, prefFor, SIDS, sizeOf, SN, usable, vlanFor, type GId, type SId } from '../../engine/cp';
  const S = $derived(G.S);
  const P = $derived(plan(S));
  const INP = 'w-full min-w-0 rounded-lg border-[1.5px] bg-sheet py-1 px-2 font-mono text-[14px] text-ink';
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value.trim();
  function chNet(e: Event, was: string, f: (S: typeof G.S, v: string) => void) {
    const el = e.currentTarget as HTMLInputElement, v = el.value.trim();
    if (v) { const r = parse(v); if (!r.ok) { el.value = was; ev('net-bad'); return toast(r.e, 'e'); } }
    set((n) => f(n, v), 'net');
  }
  function doAuto(s: SId) {
    const r = auto($state.snapshot(S) as typeof G.S, s);
    if (!r) return toast(S.site[s].block ? `En ese bloque no caben todos. Hace falta una /${blockFor(S, s)}.` : 'Primero, el bloque del edificio.', 'e');
    set((n) => { n.site[s].rows = r; }, 'auto', 'auto-' + s);
  }
  function chVlan(e: Event, s: SId, g: GId) {
    const n = Math.round(Number(val(e)));
    if (!(n >= 0 && n <= 4094)) { (e.currentTarget as HTMLInputElement).value = String(S.site[s].rows[g]?.vlan || ''); return toast('Una VLAN va del 2 al 4094.', 'e'); }
    set((x) => { x.site[s].rows[g] = { vlan: n, net: x.site[s].rows[g]?.net ?? '' }; });
  }
  function chNeed(e: Event, s: SId, g: GId) {
    const n = Math.round(Number(val(e)));
    if (!(n >= 1 && n <= 4000)) { (e.currentTarget as HTMLInputElement).value = String(S.need[s][g]); return toast('De 1 a 4000 equipos.', 'e'); }
    set((x) => { x.need[s][g] = n; });
  }
  // ---------- el espacio, dibujado
  const bl = $derived(SIDS.map((s) => ({ s, n: net(S.site[s].block) })));
  const span = $derived.by(() => { let p = 20; const top = Math.max(0, ...bl.flatMap((b) => (b.n ? [b.n.a + sizeOf(b.n.p) - CAMPUS.a] : [])), ...P.flatMap((r) => (r.n ? [r.n.a + sizeOf(r.n.p) - CAMPUS.a] : []))); while (sizeOf(p) < top) p--; return p; });
  const X = (a: number) => ((a - CAMPUS.a) / sizeOf(span)) * 1000;
  const FILL: Record<SId, string> = { a: 'fill-acc-t stroke-acc', b: 'fill-ok-t stroke-ok', c: 'fill-warn-t stroke-warn', s: 'fill-paper-3 stroke-ink-2' };
  const INK: Record<SId, string> = { a: 'fill-acc', b: 'fill-ok', c: 'fill-warn', s: 'fill-ink-2' };
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start text-[15px]">
  <section class="rounded-xl border-[1.5px] border-line-2 bg-sheet p-3 grid gap-1.5">
    <h3 class="m-0 font-display text-[16px]">El espacio: 10.34.0.0/{span}</h3>
    <svg viewBox="0 0 1000 84" class="w-full block" role="img" aria-label="Bloques de los edificios y subredes dentro del espacio de direcciones del campus">
      <rect x="1" y="8" width="998" height="50" rx="6" class="fill-sheet-2 stroke-line-2" />
      {#each bl as b (b.s)}{#if b.n}<rect x={X(b.n.a) + 1} y="8" width={Math.max(3, (sizeOf(b.n.p) / sizeOf(span)) * 1000 - 2)} height="50" rx="5" class={FILL[b.s]} stroke-width="1.8" />{/if}{/each}
      {#each P as r (r.s + r.g)}{#if r.n}<rect x={X(r.n.a) + 3} y="30" width={Math.max(1.5, (sizeOf(r.n.p) / sizeOf(span)) * 1000 - 5)} height="24" rx="3" class={r.e.startsWith('pisa') ? 'fill-bad' : INK[r.s]} />{/if}{/each}
      {#each bl as b (b.s)}{#if b.n && sizeOf(b.n.p) / sizeOf(span) > 0.1}<text x={X(b.n.a) + 9} y="24" class="font-body font-bold text-[13px] fill-ink">{SN[b.s]}</text>{/if}{/each}
      {#each [0, 0.25, 0.5, 0.75] as k (k)}<text x={k * 1000 + 2} y="78" class="font-mono text-[12.5px] fill-ink-2">{ipS(CAMPUS.a + k * sizeOf(span))}</text>{/each}
    </svg>
    <p class="m-0 text-[13.5px] text-mute">Fondo claro: el bloque del edificio. Dentro, sus subredes. Lo que queda claro está libre para crecer.</p>
  </section>
  {#each SIDS as s (s)}
    {@const p = blockFor(S, s)}
    <section class="rounded-xl border-[1.5px] border-line-2 bg-sheet p-3 grid gap-2 min-w-0" data-site={s}>
      <div class="flex flex-wrap gap-x-4 gap-y-2 items-end">
        <h3 class="m-0 font-display text-[16px] flex-1 basis-40">{SN[s]}</h3>
        <label class="grid gap-0.5 text-[13px] text-mute">Bloque del edificio <input class={[INP, 'max-w-44', S.site[s].block ? 'border-ink-2' : 'border-warn']} value={S.site[s].block} placeholder="10.34.0.0/21" autocomplete="off" onchange={(e) => chNet(e, S.site[s].block, (n, v) => { n.site[s].block = v; })} data-block={s} /></label>
        <button class="btn sm whitespace-nowrap" onclick={() => doAuto(s)} data-auto={s}>Repartir</button>
      </div>
      <p class="m-0 text-[13.5px] text-mute">Sumando sus grupos, le hace falta al menos una <b>/{p}</b> ({sizeOf(p)} direcciones).</p>
      <div class="overflow-x-auto rounded-lg border-[1.5px] border-line-2">
        <table class="w-full border-collapse text-[14px]">
          <thead class="bg-paper-3 text-left text-[13px] text-ink-2"><tr><th class="py-1.5 px-2">Grupo</th><th class="py-1.5 px-2">Hoy</th><th class="py-1.5 px-2 whitespace-nowrap">Con margen</th><th class="py-1.5 px-2">VLAN</th><th class="py-1.5 px-2">Subred</th><th class="py-1.5 px-2">Qué tal</th></tr></thead>
          <tbody>
            {#each P.filter((r) => r.s === s) as r (r.g)}
              <tr class="border-t border-line" data-row={`${s}-${r.g}`}>
                <td class="py-1 px-2 font-semibold whitespace-nowrap">{GN[r.g]}</td>
                <td class="py-1 px-2 font-mono">{#if UI.mode === 'libre'}<input class={[INP, 'border-line-2 max-w-20']} type="number" value={S.need[s][r.g]} aria-label={`Equipos de ${GN[r.g]} en ${SN[s]}`} onchange={(e) => chNeed(e, s, r.g)} data-need={`${s}-${r.g}`} />{:else}{S.need[s][r.g]}{/if}</td>
                <td class="py-1 px-2 font-mono whitespace-nowrap">{r.need}, /{prefFor(S.need[s][r.g]!)}</td>
                <td class="py-1 px-2"><input class={[INP, 'border-line-2 max-w-18']} type="number" value={r.vlan || ''} placeholder={String(vlanFor(s, r.g))} aria-label={`VLAN de ${GN[r.g]} en ${SN[s]}`} onchange={(e) => chVlan(e, s, r.g)} data-vlan={`${s}-${r.g}`} /></td>
                <td class="py-1 px-2 min-w-40"><input class={[INP, r.n && !r.e ? 'border-line-2' : r.n ? 'border-bad' : 'border-warn']} value={r.txt} placeholder="sin subred" autocomplete="off" aria-label={`Subred de ${GN[r.g]} en ${SN[s]}`} onchange={(e) => chNet(e, r.txt, (n, v) => { n.site[s].rows[r.g] = { vlan: n.site[s].rows[r.g]?.vlan ?? 0, net: v }; })} data-net={`${s}-${r.g}`} /></td>
                <td class={['py-1 px-2 text-[13.5px] min-w-36', !r.n ? 'text-mute' : r.e ? 'text-bad-ink font-semibold' : 'text-ok-ink']}>{!r.n ? 'falta' : r.e || `bien: caben ${usable(r.n.p)}`}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  {/each}
</div>
