<script lang="ts">
  import { G, pickRow, answer, size, usable, maskTxt, firstHost, lastHost, bcast } from './store.svelte';
  import { count, magic, ip2n, n2ip } from '../../engine/subnet';

  const c = $derived(G.S.calc);
  const base = $derived({ net: c.net, p: c.p });
  const n = $derived(count(base, c.np));
  /** la subred número i, sin hacer la lista entera (de un /8 en /30 salen 4 millones) */
  const sub = (i: number) => ({ net: n2ip(ip2n(c.net) + i * size(c.np)), p: c.np });
  const k = $derived(Math.max(0, Math.min(G.row, n - 1)));
  const cur = $derived(sub(k));
  /** se ven 64 filas: desde el principio o alrededor de la elegida */
  const ROWS = 64;
  const from = $derived(n <= ROWS || k < ROWS - 8 ? 0 : Math.min(n - ROWS, k - 8));
  const rows = $derived(Array.from({ length: Math.min(ROWS, n - from) }, (_, j) => ({ i: from + j, b: sub(from + j) })));
  const bits = $derived(cur ? ip2n(cur.net).toString(2).padStart(32, '0').split('').map(Number) : []);
  const borrowed = $derived(c.np - c.p);
  const hb = $derived(32 - c.np);
  const mg = $derived(magic(c.np));
  const ORD = ['1.er', '2.º', '3.er', '4.º'];
  const octVal = (o: number) => (cur ? (ip2n(cur.net) >>> ((3 - o) * 8)) & 255 : 0);
  const maskOct = $derived(+maskTxt(c.np).split('.')[mg.oct]);
  const CW = 27,
    GAP = 14,
    X0 = 30;
  const cx = (i: number) => X0 + i * CW + Math.floor(i / 8) * GAP;
  const kind = (i: number) => (i < c.p ? 'net' : i < c.np ? 'sub' : 'host');
  const CELL: Record<string, [string, string]> = { net: ['fill-ink', 'fill-paper'], sub: ['fill-acc', 'fill-on-color'], host: ['fill-paper-2', 'fill-ink-2'] };
  const sup = (e: number) => String(e).split('').map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('');
  /** número de la subred elegida en binario, con los bits prestados */
  const subBin = $derived(borrowed > 0 ? k.toString(2).padStart(borrowed, '0') : '');

  let draft = $state<Record<number, string>>({});
  let miss = $state<Record<number, boolean>>({});
  function check(i: number) {
    const ok = answer(i, draft[i] ?? '');
    miss = { ...miss, [i]: !ok };
  }
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line';
  const TD = 'py-1 px-2 border-b border-paper-2 font-mono text-[13.5px]';
  const INP = 'leading-[inherit] font-mono text-[15px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink w-[11em]';
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid auto-rows-max gap-3 content-start">
  <div class="flex flex-wrap gap-x-4 gap-y-1 items-baseline">
    <span class="text-[14px] text-mute">Red de partida <code class="text-[15px] font-bold text-ink" data-calc-base>{c.net}/{c.p}</code></span>
    <span class="text-[14px] text-mute">partida en <code class="text-[15px] font-bold text-acc-d" data-calc-np>/{c.np}</code></span>
    <span class="text-[14px] text-ink-2">subred elegida: la <b>{(k + 1).toLocaleString('es')}.ª</b>, <code>{cur?.net}/{c.np}</code></span>
  </div>

  <div class="overflow-x-auto">
    <svg viewBox="0 0 960 132" class="w-full min-w-[640px] block" role="img" aria-label={`Los 32 bits de ${cur?.net}/${c.np}: ${c.p} de red, ${borrowed} prestados y ${hb} de equipo`} data-bits>
      {#each [0, 1, 2, 3] as o}
        <text x={cx(o * 8) + 4 * CW - 1} y="16" text-anchor="middle" class={['font-mono text-[14px] font-bold', o === mg.oct && borrowed ? 'fill-acc-d' : 'fill-ink']}>{octVal(o)}</text>
        {#if o < 3}<text x={cx(o * 8 + 7) + CW + GAP / 2 - 1} y="52" text-anchor="middle" class="font-mono text-[18px] font-bold fill-ink-2">.</text>{/if}
      {/each}
      {#each bits as b, i}
        {@const kd = kind(i)}
        <g data-bit={i} data-kind={kd}>
          <rect x={cx(i)} y="26" width={CW - 3} height="34" rx="4" class={CELL[kd][0]} />
          <text x={cx(i) + (CW - 3) / 2} y="49" text-anchor="middle" class={['font-mono text-[15px] font-bold', CELL[kd][1]]}>{b}</text>
        </g>
      {/each}
      <!-- llaves con el reparto de bits -->
      {#each [{ a: 0, b: c.p, t: `red: ${c.p} bits`, cl: 'fill-ink' }, { a: c.p, b: c.np, t: borrowed ? `prestados: ${borrowed}` : '', cl: 'fill-acc-d' }, { a: c.np, b: 32, t: hb ? `equipos: ${hb}` : '', cl: 'fill-ink-2' }] as z}
        {#if z.b > z.a}
          {@const x1 = cx(z.a)}
          {@const x2 = cx(z.b - 1) + CW - 3}
          <path d="M{x1} 68v6h{x2 - x1}v-6" class="fill-none stroke-ink-2 stroke-[1.4]" />
          {#if x2 - x1 > 40}<text x={(x1 + x2) / 2} y="92" text-anchor="middle" class={['font-body font-bold text-[13px]', z.cl]}>{z.t}</text>{/if}
        {/if}
      {/each}
      {#if borrowed > 0 && borrowed <= 16}
        <text x={(cx(c.p) + cx(c.np - 1) + CW - 3) / 2} y="114" text-anchor="middle" class="font-mono text-[12.5px] fill-acc-d">{subBin} = {k} (la {k + 1}.ª)</text>
      {/if}
    </svg>
  </div>

  <div class="grid gap-2 sm:grid-cols-2" data-calc-sums>
    <div class="rounded-lg bg-sheet-2 border border-line py-2 px-3 text-[15px]">
      <b class="block text-[13px] text-mute font-normal">Subredes</b>
      {borrowed} bit{borrowed === 1 ? '' : 's'} prestado{borrowed === 1 ? '' : 's'}: 2{sup(borrowed)} = <b data-count>{n.toLocaleString('es')}</b> subred{n === 1 ? '' : 'es'}
    </div>
    <div class="rounded-lg bg-sheet-2 border border-line py-2 px-3 text-[15px]">
      <b class="block text-[13px] text-mute font-normal">Equipos en cada una</b>
      {hb} bits de equipo: 2{sup(hb)} − 2 = <b data-hosts>{usable(c.np).toLocaleString('es')}</b>{c.np >= 31 ? ' (enlace sin red ni broadcast)' : ''}
    </div>
    <div class="rounded-lg bg-sheet-2 border border-line py-2 px-3 text-[15px]">
      <b class="block text-[13px] text-mute font-normal">Máscara nueva</b>
      <code class="text-[15px]">{maskTxt(c.np)}</code> (/{c.np})
    </div>
    <div class="rounded-lg bg-acc-t border border-acc-line py-2 px-3 text-[15px]" data-magic>
      <b class="block text-[13px] text-acc-d font-normal">Número mágico (el salto)</b>
      {#if c.np % 8 === 0}
        Prefijo múltiplo de 8: el salto es de <b>1</b> en el {ORD[mg.oct]} octeto.
      {:else}
        256 − {maskOct} = <b>{mg.step}</b>: las subredes van de {mg.step} en {mg.step} en el {ORD[mg.oct]} octeto.
      {/if}
    </div>
  </div>

  <div class="overflow-x-auto">
    <table class="w-full border-collapse text-[14px]" data-table>
      <thead><tr><th class={TH}>N.º</th><th class={TH}>Red</th><th class={TH}>Primera útil</th><th class={TH}>Última útil</th><th class={TH}>Broadcast</th></tr></thead>
      <tbody>
        {#if from > 0}
          <tr><td class="{TD} font-body text-mute" colspan="5">… {from.toLocaleString('es')} subredes antes</td></tr>
        {/if}
        {#each rows as { i, b: r } (r.net)}
          <tr class={['cursor-pointer', i === k ? 'bg-acc-t' : 'hover:bg-sheet-2']} data-row={i} onclick={() => pickRow(i)}>
            <td class="{TD} font-body text-mute">{(i + 1).toLocaleString('es')}</td>
            <td class="{TD} font-bold">{r.net}/{r.p}</td>
            <td class={TD}>{firstHost(r)}</td>
            <td class={TD}>{lastHost(r)}</td>
            <td class={TD}>{bcast(r)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if n > rows.length}<p class="m-0 mt-1 text-[13.5px] text-mute">Se ven {rows.length} de {n.toLocaleString('es')}. La última empieza en <code>{sub(n - 1).net}</code>. Para ir a otra, busca una IP en <b>¿En qué subred está?</b>.</p>{/if}
  </div>

  {#if G.S.drill}
    <section class="rounded-[10px] border-[1.5px] border-line-2 bg-sheet py-3 px-4 grid gap-2" data-drill>
      <h3 class="m-0 text-[17px]">Ejercicios <span class="font-body font-normal text-[14px] text-mute">{Object.keys(G.S.ans).length} de {G.S.drill.length}</span></h3>
      {#each G.S.drill as q, i}
        {@const ok = G.S.ans[i] != null}
        <div class={['grid gap-1 py-2 px-3 rounded-lg border-l-4', ok ? 'border-l-ok bg-ok-t' : miss[i] ? 'border-l-bad bg-sheet-2' : 'border-l-line-2 bg-sheet-2']} data-q={i} data-ok={ok || undefined}>
          <p class="m-0 text-[15px]">{@html q.q}</p>
          {#if ok}
            <p class="m-0 text-[14px] text-ok-ink"><b>{q.k === 'pfx' ? '/' + q.a : q.a}</b>. {q.why}</p>
          {:else}
            <div class="flex flex-wrap gap-2 items-center">
              <input class={INP} bind:value={draft[i]} placeholder={q.k === 'pfx' ? '/26' : q.k === 'num' ? 'número' : '192.168.10.0'} autocomplete="off" spellcheck="false" aria-label={`Respuesta ${i + 1}`} data-ans={i} onkeydown={(e) => e.key === 'Enter' && check(i)} />
              <button class="btn sm" onclick={() => check(i)} data-try={i}>Comprobar</button>
              {#if miss[i]}<span class="text-[13.5px] text-bad-ink">No. Prueba otra vez: usa la tabla y el número mágico.</span>{/if}
            </div>
          {/if}
        </div>
      {/each}
    </section>
  {/if}
</div>
