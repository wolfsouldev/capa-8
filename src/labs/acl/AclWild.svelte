<script lang="ts">
  import { G, gev } from './store.svelte';
  import { HOSTS, isIp, wmatch, wnorm, wcount, wcontig, N, D, W } from '../../engine/acl';

  $effect(() => {
    gev.add('view-wild');
  });
  const ok = $derived(isIp(G.wc.ip.trim()) && isIp(G.wc.wc.trim()));
  const w = $derived(ok ? W(G.wc.ip.trim(), G.wc.wc.trim()) : null);
  const bits = (ip: string) => ip.split('.').map((x) => (+x).toString(2).padStart(8, '0').split('').map(Number));
  const norm = $derived(w ? wnorm(w) : null);
  const count = $derived(w ? wcount(w.wc) : 0);
  const contig = $derived(w ? wcontig(w.wc) : false);
  const last = $derived(norm ? D((N(norm.ip) | N(norm.wc)) >>> 0) : '');
  const match = $derived(w ? HOSTS.filter((h) => h.zone !== 'g4').map((h) => ({ h, m: wmatch(w, h.ip) })) : []);
  /** lo que se queda guardado para los pasos: qué equipos del campus abarca */
  $effect(() => {
    if (!w) return;
    const ids = match.filter((x) => x.m).map((x) => x.h.id).join('+') || 'nada';
    gev.add('wc-try');
    gev.add(`wc-${ids}`);
    gev.add(`wcn-${ids}-${count}`);
    if (norm && norm.ip !== w.ip) gev.add('wc-norm');
  });
  const PRE: [string, string, string][] = [
    ['un equipo', '10.34.10.21', '0.0.0.0'],
    ['las aulas (/24)', '10.34.10.0', '0.0.0.255'],
    ['primera mitad (/25)', '10.34.10.0', '0.0.0.127'],
    ['segunda mitad (/25)', '10.34.10.128', '0.0.0.127'],
    ['todo el campus (/16)', '10.34.0.0', '0.0.255.255'],
    ['any', '0.0.0.0', '255.255.255.255'],
  ];
  function pre(ip: string, wc: string) {
    G.wc = { ip, wc };
    gev.add('wc-preset');
  }
  // de máscara a wildcard
  let mask = $state('255.255.255.192');
  const mOk = $derived(isIp(mask.trim()));
  const fromMask = $derived(mOk ? mask.trim().split('.').map((x) => 255 - +x).join('.') : '');
  const IN = 'leading-[inherit] font-mono text-[15px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3';
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-3 auto-rows-max">
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-baseline">
      <h3 class="m-0 font-display text-[17px]">Calculadora de wildcards</h3>
      <span class="text-[13.5px] text-mute">un 0 en la wildcard: ese bit tiene que coincidir; un 1: da igual</span>
    </div>
    <div class="flex flex-wrap gap-3 items-end">
      <label class="grid gap-0.5 text-[13px] text-mute">Dirección <input class={[IN, 'w-[10em]']} bind:value={G.wc.ip} data-wc-ip /></label>
      <label class="grid gap-0.5 text-[13px] text-mute">Wildcard <input class={[IN, 'w-[10em]']} bind:value={G.wc.wc} data-wc-wc /></label>
    </div>
    <div class="flex flex-wrap gap-1.5">
      {#each PRE as [t, ip, wc] (t)}<button class="btn sm ghost whitespace-nowrap" onclick={() => pre(ip, wc)} data-wc-preset={t}>{t}</button>{/each}
    </div>
    {#if w && norm}
      <div class="overflow-x-auto">
        <table class="border-collapse font-mono text-[13px]" data-wc-bits>
          <tbody>
            {#each [['dirección', w.ip, 'a'], ['wildcard', w.wc, 'w']] as [lab, ip, k] (k)}
              <tr>
                <th class="text-left font-body font-normal text-mute pr-2 whitespace-nowrap">{lab}</th>
                {#each bits(ip) as oct, o (o)}
                  <td class="pr-2">
                    <span class="inline-flex gap-px">
                      {#each oct as b, i (i)}
                        {@const wb = bits(w.wc)[o][i]}
                        <span class={['w-[15px] h-[22px] grid place-items-center rounded-[3px] text-[12px]', k === 'w' ? (b ? 'bg-paper-2 text-mute' : 'bg-acc-t text-acc-d font-bold') : wb ? 'bg-paper-2 text-mute' : 'bg-ink text-paper font-bold']}>{b}</span>
                      {/each}
                    </span>
                  </td>
                {/each}
                <td class="pl-1 text-ink-2 whitespace-nowrap">{ip}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="m-0 text-[13.5px] text-ink-2"><span class="inline-block w-3 h-3 rounded-sm bg-ink align-middle"></span> bits que tienen que coincidir <span class="inline-block w-3 h-3 rounded-sm bg-paper-2 border border-line align-middle ml-3"></span> bits que dan igual</p>
      <div class="grid gap-1 rounded-lg bg-sheet-2 p-2.5 text-[14.5px]" data-wc-res data-count={count}>
        {#if norm.ip !== w.ip}<p class="m-0 text-warn-ink">IOS la guarda como <code>{norm.ip} {w.wc}</code>: los bits que dan igual se ponen a 0.</p>{/if}
        <p class="m-0">Abarca <b>{count.toLocaleString('es')}</b> {count === 1 ? 'dirección' : 'direcciones'}{contig ? `: de ${norm.ip} a ${last}` : ''}.</p>
        {#if !contig}<p class="m-0 text-[13.5px] text-mute">Los unos no están todos al final: es válida, pero abarca direcciones salteadas. Raro en la práctica.</p>{/if}
        <p class="m-0 font-mono text-[13.5px]">En una ACL: {w.wc === '0.0.0.0' ? `host ${w.ip}` : w.wc === '255.255.255.255' ? 'any' : `${norm.ip} ${w.wc}`}</p>
      </div>
      <ul class="list-none m-0 p-0 grid gap-1 sm:grid-cols-2" data-wc-hosts>
        {#each match as x (x.h.id)}
          <li class={['flex gap-2 items-center py-1 px-2 rounded-lg text-[14px]', x.m ? 'bg-ok-t text-ok-ink' : 'bg-paper-2 text-mute']} data-wc-host={x.h.id} data-match={x.m ? 1 : 0}><b>{x.m ? '✓' : '✕'}</b> {x.h.name} <span class="font-mono text-[12.5px] ml-auto">{x.h.ip}</span></li>
        {/each}
      </ul>
    {:else}
      <p class="m-0 text-bad-ink text-[14px]">Escribe una dirección y una wildcard con cuatro números de 0 a 255.</p>
    {/if}
  </section>

  <section class={SEC}>
    <h3 class="m-0 font-display text-[17px]">De máscara a wildcard</h3>
    <p class="m-0 text-[14px] text-ink-2">Para una red normal, la wildcard es la máscara al revés: <b>255 menos cada número</b>.</p>
    <div class="flex flex-wrap gap-3 items-center">
      <label class="grid gap-0.5 text-[13px] text-mute">Máscara <input class={[IN, 'w-[10em]']} bind:value={mask} data-mask /></label>
      {#if mOk}<p class="m-0 font-mono text-[15px]">255.255.255.255 − {mask.trim()} = <b data-mask-wc>{fromMask}</b></p>{/if}
    </div>
  </section>
</div>
