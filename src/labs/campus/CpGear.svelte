<script lang="ts">
  import { ev, G, set } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { areaOf, cost, gbFor, LIDS, LIMIT, linkN, MEDN, metersOf, poeFor, portsFor, present, reaches, SIDS, siteOf, SN, swFor, total, type LId, type Med, type SId, type Svc } from '../../engine/cp';
  const S = $derived(G.S);
  const sum = $derived(total(S));
  const CARD = 'rounded-xl border-[1.5px] border-line-2 bg-sheet p-3 grid auto-rows-max gap-2 content-start min-w-0';
  const CHK = 'flex gap-2 items-start text-[14.5px]';
  const SEL = 'appearance-auto text-[14px] text-ink';
  const NUM = 'w-16 rounded-lg border-[1.5px] border-ink-2 bg-sheet py-1 px-2 font-mono text-[14px] text-ink';
  const H = 'm-0 font-display text-[16px]';
  const on = (e: Event) => (e.currentTarget as HTMLInputElement).checked;
  const val = (e: Event) => (e.currentTarget as HTMLSelectElement).value;
  function num(e: Event, s: SId, k: 'n' | 'poe') {
    const el = e.currentTarget as HTMLInputElement, n = Math.round(Number(el.value)), max = k === 'n' ? 30 : S.site[s].n;
    if (el.value.trim() === '' || !(n >= 0 && n <= max)) { el.value = String(S.site[s][k]); return toast(k === 'n' ? 'De 0 a 30 switches.' : `Como mucho, los ${max} que hay.`, 'e'); }
    set((x) => { x.site[s][k] = n; if (x.site[s].poe > x.site[s].n) x.site[s].poe = x.site[s].n; });
  }
  const SITE: { k: 'ospf' | 'sum' | 'relay' | 'tpl'; t: string }[] = [{ k: 'ospf', t: 'Su router habla OSPF' }, { k: 'sum', t: 'Anuncia solo su bloque, resumido' }, { k: 'relay', t: 'Lleva el DHCP al servidor (relay)' }, { k: 'tpl', t: 'Plantilla de seguridad en los puertos' }];
  const ALL: { k: 'core2' | 'fw2' | 'isp2' | 'area' | 'pas'; t: string }[] = [{ k: 'core2', t: 'Un segundo switch de núcleo' }, { k: 'fw2', t: 'Un segundo cortafuegos' }, { k: 'isp2', t: 'Un segundo operador' }, { k: 'area', t: 'OSPF con un área por edificio' }, { k: 'pas', t: 'OSPF callado hacia los usuarios' }];
  const SVC: { k: keyof Svc; t: string }[] = [{ k: 'ntp', t: 'Misma hora en todos (NTP)' }, { k: 'log', t: 'Registros en un servidor (syslog)' }, { k: 'snmp', t: 'Gráficas y avisos (SNMPv3)' }, { k: 'bak', t: 'Copia de configuraciones cada noche' }, { k: 'ssh', t: 'Solo SSH, y solo desde Gestión' }, { k: 'eap', t: 'Wi-Fi del personal con su usuario (802.1X)' }, { k: 'iso', t: 'Los invitados no se ven entre ellos' }];
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start text-[15px]">
  <section class={CARD}>
    <div class="flex flex-wrap gap-2 items-baseline"><h3 class={[H, 'flex-1']}>El presupuesto</h3><b class={['font-mono text-[15px]', sum > S.money ? 'text-bad-ink' : 'text-ok-ink']} data-total={sum}>{sum} de {S.money}</b></div>
    <div class="h-3.5 rounded-full bg-paper-3 overflow-hidden"><div class={['h-full', sum > S.money ? 'bg-bad' : 'bg-ok']} style:width={`${Math.min(100, (sum / S.money) * 100)}%`}></div></div>
    <p class="m-0 text-[13.5px] text-ink-2">{cost(S).filter((c) => c.v).map((c) => `${c.t}: ${c.v}`).join('. ')}.</p>
  </section>
  <div class="grid gap-3 sm:grid-cols-2">
    {#each SIDS as s (s)}
      {@const T = S.site[s]}
      {@const need = portsFor(S, s)}
      <section class={CARD} data-gear={s}>
        <h3 class={H}>{SN[s]}</h3>
        <p class="m-0 text-[13.5px] text-ink-2">Tomas: <b>{need}</b>. Con PoE: <b>{poeFor(S, s)}</b>. Cada switch tiene 48.</p>
        <div class="flex flex-wrap gap-3 items-center">
          <label class="flex gap-2 items-center text-[14px]">Switches <input class={NUM} type="number" value={T.n} onchange={(e) => num(e, s, 'n')} data-n={s} /></label>
          <label class="flex gap-2 items-center text-[14px]">con PoE <input class={NUM} type="number" value={T.poe} onchange={(e) => num(e, s, 'poe')} data-poe={s} /></label>
        </div>
        <p class={['m-0 text-[13.5px]', T.n < swFor(S, s) || T.poe * 48 < poeFor(S, s) ? 'text-bad-ink font-semibold' : 'text-ok-ink']}>{T.n < swFor(S, s) ? `Hay ${T.n * 48} tomas: faltan ${need - T.n * 48}.` : T.poe * 48 < poeFor(S, s) ? `PoE para ${T.poe * 48}: faltan ${poeFor(S, s) - T.poe * 48}.` : `Hay ${T.n * 48} tomas: caben.`}</p>
        {#each SITE.filter((k) => !(s === 's' && k.k === 'relay')) as k (k.k)}
          <label class={CHK}><input type="checkbox" class="mt-1" checked={T[k.k]} onchange={(e) => { const v = on(e); set((x) => { x.site[s][k.k] = v; }); }} data-site-chk={`${k.k}-${s}`} />{k.t}{k.k === 'ospf' && S.area ? `, área ${areaOf(S, s)}` : ''}</label>
        {/each}
      </section>
    {/each}
  </div>
  <section class={CARD}>
    <h3 class={H}>Los enlaces</h3>
    <div class="overflow-x-auto rounded-lg border-[1.5px] border-line-2">
      <table class="w-full border-collapse text-[14px]">
        <thead class="bg-paper-3 text-left text-[13px] text-ink-2"><tr><th class="py-1.5 px-2">Puesto</th><th class="py-1.5 px-2">Entre</th><th class="py-1.5 px-2">Metros</th><th class="py-1.5 px-2">Medio</th><th class="py-1.5 px-2">Velocidad</th><th class="py-1.5 px-2">Qué tal</th></tr></thead>
        <tbody>
          {#each LIDS as l (l)}
            {@const k = S.w[l]}
            {@const s = siteOf(l)}
            {@const g = s ? gbFor(S, s) : 0}
            <tr class="border-t border-line" data-link={l}>
              <td class="py-1 px-2"><input type="checkbox" checked={k.on} aria-label={`Poner el enlace de ${linkN(l)}`} onchange={(e) => { const v = on(e); set((x) => { x.w[l].on = v; }); }} data-on={l} /></td>
              <td class="py-1 px-2 min-w-44">{linkN(l)}</td>
              <td class="py-1 px-2 font-mono">{metersOf(l)}</td>
              <td class="py-1 px-2"><select class={SEL} value={k.med} disabled={!k.on} aria-label={`Medio de ${linkN(l)}`} onchange={(e) => { const v = val(e) as Med; set((x) => { x.w[l].med = v; }); }} data-med={l}>{#each Object.entries(MEDN) as [m, t] (m)}<option value={m}>{t}</option>{/each}</select></td>
              <td class="py-1 px-2"><select class={SEL} value={String(k.gb)} disabled={!k.on} aria-label={`Velocidad de ${linkN(l)}`} onchange={(e) => { const v = Number(val(e)) as 1 | 10; set((x) => { x.w[l].gb = v; }); }} data-gb={l}><option value="1">1 Gb/s</option><option value="10">10 Gb/s</option></select></td>
              <td class={['py-1 px-2 text-[13.5px] min-w-44', !k.on ? 'text-mute' : !present(S, l) || !reaches(S, l) || k.gb < g ? 'text-bad-ink font-semibold' : 'text-ok-ink']}>{!k.on ? 'sin poner' : !present(S, l) ? 'falta el equipo del otro lado' : !reaches(S, l) ? `no llega: hasta ${LIMIT(k.med, k.gb)} m` : k.gb < g ? `justo: mueve ${g.toFixed(1)} Gb/s` : 'bien'}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
  <div class="grid gap-3 sm:grid-cols-2">
    <section class={CARD}>
      <h3 class={H}>Todo el campus</h3>
      {#each ALL as k (k.k)}<label class={CHK}><input type="checkbox" class="mt-1" checked={S[k.k]} onchange={(e) => { const v = on(e); set((x) => { x[k.k] = v; }); }} data-all={k.k} />{k.t}</label>{/each}
    </section>
    <section class={CARD}>
      <h3 class={H}>Cuidados</h3>
      {#each SVC as k (k.k)}<label class={CHK}><input type="checkbox" class="mt-1" checked={S.svc[k.k]} onchange={(e) => { const v = on(e); set((x) => { x.svc[k.k] = v; }); ev('svc-' + k.k); }} data-svc={k.k} />{k.t}</label>{/each}
    </section>
  </div>
</div>
