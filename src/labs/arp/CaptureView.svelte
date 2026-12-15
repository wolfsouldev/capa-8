<script lang="ts">
  import { A, aev, nameOfMac, nameOfIp, clearCapture } from './store.svelte';
  import { dissect, frameInfo, frameProto, BCAST, type Field } from '../../engine/arp';
  import { LAYER_NAME } from './fields';

  const list = $derived(A.frames.filter((f) => A.filter === 'all' || (A.filter === 'arp' ? !!f.arp : !!f.icmp)));
  const cur = $derived(A.frames.find((f) => f.n === A.fsel) ?? null);
  const D = $derived(cur ? dissect(cur) : null);
  const layers = $derived(D ? (['eth', 'arp', 'ip', 'icmp'] as const).filter((l) => D.fields.some((f) => f.layer === l)) : []);
  const fsel = $derived(D?.fields.find((f) => f.k === A.fld) ?? null);
  let tbl: HTMLDivElement | undefined = $state();

  // la última trama se ve sola al llegar, si no se ha elegido otra
  $effect(() => {
    const n = A.frames.length;
    if (n && tbl) requestAnimationFrame(() => tbl?.scrollTo({ top: tbl.scrollHeight }));
  });
  function pick(n: number) {
    A.fsel = n;
    A.fld = null;
    const f = A.frames.find((x) => x.n === n);
    aev.add('fsel');
    if (f?.arp) aev.add(f.arp.op === 1 ? 'fsel-arp-req' : 'fsel-arp-rep');
    if (f?.icmp) aev.add('fsel-icmp-' + f.icmp.type);
  }
  function pickFld(f: Field) {
    A.fld = f.k;
    aev.add('fld-' + f.k);
    if (cur?.arp) aev.add(`fld-${f.k}-${cur.arp.op}`);
    if (cur?.icmp) aev.add(`fld-${f.k}-${cur.icmp.type}`);
  }
  function byteAt(i: number) {
    const f = D?.fields.filter((x) => i >= x.at && i < x.at + x.len).sort((a, b) => a.len - b.len)[0];
    if (f) pickFld(f);
  }
  const ROW: Record<string, string> = { arp: 'bg-warn-t', icmp: 'bg-acc-t', ttl: 'bg-bad-t' };
  const kindOf = (f: (typeof A.frames)[number]) => (f.arp ? 'arp' : f.icmp?.type === 11 ? 'ttl' : 'icmp');
  const who = (mac: string, ip?: string) => (mac === BCAST ? 'Broadcast' : ip ?? mac);
  const sub = (mac: string, ip?: string) => (mac === BCAST ? 'todos' : ip ? nameOfIp(ip) : nameOfMac(mac));
  const hx = (b: number) => b.toString(16).padStart(2, '0');
  const asc = (b: number) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '·');
  const rows = $derived(D ? Array.from({ length: Math.ceil(D.bytes.length / 16) }, (_, r) => D.bytes.slice(r * 16, r * 16 + 16)) : []);
  const inSel = (i: number) => !!fsel && i >= fsel.at && i < fsel.at + fsel.len;
  const TH = 'text-left text-[12px] font-semibold text-mute py-1 px-2 border-b border-line bg-sheet-2 sticky top-0';
  const TD = 'py-1 px-2 align-top whitespace-nowrap';
  const CHIP = 'border-[1.5px] rounded-full py-0.5 px-3 text-[13px] font-semibold cursor-pointer';
</script>

<div class="flex flex-wrap gap-2 items-center py-2 px-3 border-b border-line bg-sheet-2" data-cap-bar>
  <b class="text-[14.5px] mr-1">Captura en el switch</b>
  <span class="text-[13px] text-mute mr-auto">puerto espejo: ve todas las tramas de la red</span>
  {#each [['all', 'Todo'], ['arp', 'ARP'], ['icmp', 'ICMP']] as [k, t] (k)}
    <button class={[CHIP, A.filter === k ? 'bg-ink text-paper border-ink' : 'bg-sheet text-ink-2 border-line-2']} aria-pressed={A.filter === k} onclick={() => ((A.filter = k as typeof A.filter), aev.add('filter-' + k))} data-filter={k}>{t}</button>
  {/each}
  <button class="btn sm" onclick={clearCapture} disabled={!A.frames.length} data-cap-clear>Borrar</button>
</div>

{#if !A.frames.length}
  <div class="flex-1 grid place-items-center p-6">
    <div class="max-w-[440px] text-center grid gap-2 justify-items-center">
      <svg viewBox="0 0 64 52" class="w-20 fill-none stroke-line-2 stroke-2" aria-hidden="true"><rect x="6" y="6" width="52" height="40" rx="5" /><path d="M6 16h52M14 24h22M14 31h30M14 38h16" stroke-linecap="round" /></svg>
      <p class="m-0 text-[15.5px] text-ink-2">Todavía no ha pasado ninguna trama. Haz un <b>ping</b> desde <b>Pruébalo tú</b> o desde el terminal y aparecerán aquí, una por línea, como en Wireshark.</p>
    </div>
  </div>
{:else}
  <div class="flex-1 min-h-0 grid grid-rows-[minmax(120px,38%)_1fr] max-sm:grid-rows-[auto_auto] max-sm:flex-none">
    <div class="overflow-auto border-b border-line max-sm:max-h-[260px]" bind:this={tbl}>
      <table class="w-full border-collapse font-mono text-[12.5px]">
        <thead><tr><th class={TH}>N.º</th><th class={TH}>Tiempo</th><th class={TH}>Origen</th><th class={TH}>Destino</th><th class={TH}>Proto.</th><th class={TH}>Info</th></tr></thead>
        <tbody>
          {#each list as f (f.n)}
            {@const k = kindOf(f)}
            <tr
              class={['cursor-pointer border-b border-sheet', A.fsel === f.n ? 'bg-ink text-paper' : ROW[k] + ' text-ink hover:brightness-95']}
              onclick={() => pick(f.n)}
              onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick(f.n))}
              tabindex="0"
              aria-selected={A.fsel === f.n}
              data-frame={f.n}
              data-kind={f.arp ? (f.arp.op === 1 ? 'arp-req' : 'arp-rep') : 'icmp-' + f.icmp?.type}
            >
              <td class={TD}>{f.n}</td>
              <td class={TD}>{f.t.toFixed(6)}</td>
              <td class={TD}>{who(f.src, f.ip?.src)}<small class={['block font-body text-[11px]', A.fsel === f.n ? 'text-paper-3' : 'text-mute']}>{sub(f.src, f.ip?.src)}</small></td>
              <td class={TD}>{who(f.dst, f.ip?.dst)}<small class={['block font-body text-[11px]', A.fsel === f.n ? 'text-paper-3' : 'text-mute']}>{sub(f.dst, f.ip?.dst)}</small></td>
              <td class={TD}>{frameProto(f)}</td>
              <td class="{TD} whitespace-normal min-w-[16em]">{frameInfo(f)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <div class="min-h-0 overflow-auto grid grid-cols-[minmax(0,1fr)_auto] gap-0 max-[1100px]:grid-cols-[1fr]">
      {#if D && cur}
        <div class="py-2 px-3 min-w-0" data-tree>
          {#each layers as l (l)}
            <details open class="mb-1">
              <summary class="cursor-pointer font-bold text-[13.5px] py-0.5">{LAYER_NAME[l]}{#if l === 'eth'}<span class="font-normal text-mute">, de {cur.src} a {cur.dst === BCAST ? 'Broadcast' : cur.dst}</span>{/if}</summary>
              <ul class="list-none m-0 pl-4 grid">
                {#each D.fields.filter((x) => x.layer === l) as f (f.k)}
                  <li>
                    <button
                      class={['w-full text-left font-mono text-[12.5px] py-[3px] px-2 rounded-md border-none cursor-pointer', A.fld === f.k ? 'bg-acc text-on-color' : 'bg-transparent text-ink hover:bg-paper-2']}
                      onclick={() => pickFld(f)}
                      data-fld={f.k}
                    ><span class={A.fld === f.k ? '' : 'text-ink-2'}>{f.name}:</span> <b>{f.val}</b></button>
                  </li>
                {/each}
              </ul>
            </details>
          {/each}
        </div>
        <div class="py-2 px-3 border-l border-line max-[1100px]:border-l-0 max-[1100px]:border-t bg-code-bg overflow-x-auto" data-hex>
          <p class="m-0 mb-1 font-body text-[12px] text-code-ink">{D.bytes.length} bytes · pulsa un byte para ver su campo</p>
          {#each rows as r, ri (ri)}
            <div class="flex gap-3 font-mono text-[12.5px] leading-[1.6] text-code-ink whitespace-pre">
              <span class="opacity-60">{(ri * 16).toString(16).padStart(4, '0')}</span>
              <span>{#each r as b, j (j)}{@const i = ri * 16 + j}<button class={['border-none p-0 font-mono text-[12.5px] cursor-pointer rounded-[3px]', j === 8 ? 'ml-2' : j ? 'ml-[0.5ch]' : '', inSel(i) ? 'bg-acc text-on-color' : 'bg-transparent text-code-ink hover:underline']} onclick={() => byteAt(i)} tabindex="-1" aria-hidden="true">{hx(b)}</button>{/each}</span>
              <span class="opacity-75">{#each r as b, j (j)}<span class={inSel(ri * 16 + j) ? 'bg-acc text-on-color' : ''}>{asc(b)}</span>{/each}</span>
            </div>
          {/each}
        </div>
      {:else}
        <p class="m-0 p-4 text-[14.5px] text-mute">Pulsa una trama de la lista para abrirla: verás sus capas, cada campo y sus bytes.</p>
      {/if}
    </div>
  </div>
{/if}
