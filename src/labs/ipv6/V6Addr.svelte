<script lang="ts">
  import { G, gev, type ExK } from './store.svelte';
  import { fmt6, full6, groups, join6, kind6, KIND, lean6, mcMac, read6, solicited, eui64, iidOf, net6 } from '../../engine/ip6';
  import { question, grade, CHOICES } from './practice';

  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5';
  const H3 = 'm-0 font-display text-[16px]';
  const IN = 'leading-[inherit] font-mono text-[14.5px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const EX = ['2001:0db8:0034:0010:0000:0000:0000:0001', 'fe80::5054:ff:fe12:3410', 'ff02::1', 'fd34:db8:34:10::1', '::1'];
  const r = $derived(read6(G.dir.ip));
  const b = $derived(r.b);
  const s = $derived(b === null ? '' : fmt6(b));
  const k = $derived(b === null ? null : kind6(s));
  const gs = $derived(b === null ? [] : groups(b).map((x) => x.toString(16).padStart(4, '0')));
  const eui = $derived(b !== null && ((iidOf(s) >> 24n) & 0xffffn) === 0xfffen);
  const part = (i: number) => (k === 'gua' || k === 'ula' ? (i < 3 ? 'site' : i === 3 ? 'sub' : 'iid') : k === 'll' ? (i < 4 ? 'site' : 'iid') : 'iid');
  const TONE: Record<string, string> = { site: 'bg-zone-b text-zone-b-ink', sub: 'bg-warn-t text-warn-ink', iid: 'bg-acc-t text-acc-d' };
  function set(v: string) {
    G.dir.ip = v;
    const x = read6(v);
    if (x.b !== null) gev.add('dir'), gev.add('dir-' + kind6(fmt6(x.b)));
    else gev.add('dir-bad'), v.split('::').length > 2 && gev.add('dir-two');
  }
  const macOk = $derived(/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(G.dir.mac.trim()));
  const m = $derived(G.dir.mac.trim().toLowerCase().split(':'));

  const E = $derived(G.ex);
  const q = $derived(question(E.k, E.i));
  const ASK: Record<ExK, string> = { corta: 'Escríbela lo más corta posible:', larga: 'Escríbela entera, con todos los ceros:', tipo: '¿De qué tipo es?' };
  function mode(x: ExK) {
    Object.assign(G.ex, { k: x, i: 0, q: '', msg: '', good: false, done: false });
    gev.add('ex-mode-' + x);
  }
  function answer(a: string) {
    if (E.done) return;
    const g = grade(E.k, E.i, a);
    G.ex.msg = g.msg;
    G.ex.good = g.ok;
    if (!g.ok) return (G.ex.racha = 0), gev.add('ex-no');
    G.ex.done = true;
    G.ex.ok++;
    G.ex.racha++;
    gev.add('ex-ok');
    let n = 1;
    while (gev.has(`ex-${E.k}-${n}`)) n++;
    gev.add(`ex-${E.k}-${n}`);
    gev.add('racha-' + G.ex.racha);
  }
  const next = () => Object.assign(G.ex, { i: E.i + 1, q: '', msg: '', good: false, done: false });
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <h3 class={H3}>Despieza una dirección</h3>
    <div class="flex flex-wrap gap-2 items-center">
      <input class={[IN, 'flex-1 basis-[20em]']} value={G.dir.ip} oninput={(e) => set((e.currentTarget as HTMLInputElement).value)} aria-label="Dirección IPv6" spellcheck="false" data-dir />
    </div>
    <div class="flex flex-wrap gap-1.5">{#each EX as x (x)}<button class="cursor-pointer rounded-lg border border-line-2 bg-sheet-2 py-0.5 px-2 font-mono text-[12.5px] text-ink-2 hover:border-ink whitespace-nowrap max-sm:whitespace-normal max-sm:text-left max-sm:[overflow-wrap:anywhere]" onclick={() => set(x)} data-dir-ex={x}>{x}</button>{/each}</div>
    {#if b === null}
      <p class="m-0 rounded-lg border-l-4 border-l-bad bg-bad-t py-1.5 px-3 text-bad-ink" data-dir-err>{r.err}</p>
    {:else}
      <div class="grid grid-cols-8 max-sm:grid-cols-4 gap-1" data-groups>
        {#each gs as g, i (i)}
          {@const z = g.match(/^0{1,3}(?=.)/)?.[0] ?? ''}
          <span class={['rounded-md py-1.5 text-center font-mono font-bold text-[16px]', TONE[part(i)]]}><span class="opacity-45">{z}</span>{g.slice(z.length)}</span>
        {/each}
      </div>
      {#if k === 'gua' || k === 'ula'}
        <div class="flex flex-wrap gap-x-4 gap-y-1 text-[13.5px]"><span class="text-zone-b-ink"><b>La organización</b>, /48</span><span class="text-warn-ink"><b>La subred</b>, el cuarto grupo</span><span class="text-acc-d"><b>El equipo</b>, los últimos 64 bits</span></div>
      {/if}
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 [overflow-wrap:anywhere]">
        <dt class="text-mute">Entera</dt><dd class="m-0 font-mono text-[14px]">{full6(b)}</dd>
        <dt class="text-mute">Sin ceros a la izquierda</dt><dd class="m-0 font-mono text-[14px]">{lean6(b)}</dd>
        <dt class="text-mute">Corta</dt><dd class="m-0 font-mono text-[14px] font-bold" data-dir-short>{s}</dd>
        <dt class="text-mute">Tipo</dt><dd class="m-0" data-dir-kind={k}><b>{KIND[k!].t}</b>{KIND[k!].p ? ` (${KIND[k!].p})` : ''}: {KIND[k!].say}</dd>
        {#if k === 'gua' || k === 'ula' || k === 'll'}
          <dt class="text-mute">Su red</dt><dd class="m-0 font-mono text-[14px]">{net6(s, 64)}/64</dd>
          <dt class="text-mute">Se la busca en</dt><dd class="m-0"><span class="font-mono text-[14px]">{solicited(s)}</span> <span class="text-mute text-[13.5px]">(multicast; en Ethernet, {mcMac(solicited(s))})</span></dd>
        {/if}
        {#if eui}<dt class="text-mute">Lleva la MAC</dt><dd class="m-0">Ese <code>ff:fe</code> en medio delata que salió de una MAC (EUI-64).</dd>{/if}
      </dl>
    {/if}
  </section>

  <section class={SEC} data-practice>
    <div class="flex flex-wrap gap-x-3 gap-y-2 items-center justify-between">
      <h3 class={H3}>Practica</h3>
      <span class="text-[14px] text-mute" data-racha={E.racha}>Seguidas sin fallar: <b class="text-ink">{E.racha}</b></span>
    </div>
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de ejercicio">
      {#each [['corta', 'Acortar'], ['larga', 'Alargar'], ['tipo', 'Decir el tipo']] as [id, t] (id)}
        <button class={['cursor-pointer rounded-full border-[1.5px] py-1 px-3 text-[14px] font-semibold whitespace-nowrap', E.k === id ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink-2 hover:border-ink']} aria-pressed={E.k === id} onclick={() => mode(id as ExK)} data-ex-mode={id}>{t}</button>
      {/each}
    </div>
    <p class="m-0">{ASK[E.k]}</p>
    <p class="m-0 font-mono font-bold text-[17px] [overflow-wrap:anywhere]" data-ex-q>{q}</p>
    {#if E.k === 'tipo'}
      <div class="flex flex-wrap gap-1.5">{#each CHOICES as c (c)}<button class="btn sm whitespace-nowrap" disabled={E.done} onclick={() => answer(c)} data-ex-a={c}>{KIND[c].t}</button>{/each}</div>
    {:else}
      <form class="flex flex-wrap gap-2 items-center" onsubmit={(e) => (e.preventDefault(), answer(E.q))}>
        <input class={[IN, 'flex-1 basis-[16em]']} bind:value={G.ex.q} disabled={E.done} aria-label="Tu respuesta" spellcheck="false" autocomplete="off" data-ex-in />
        <button class="btn sm whitespace-nowrap" disabled={E.done} data-ex-go>Comprobar</button>
      </form>
    {/if}
    {#if E.msg}
      <div class={['rounded-lg border-l-4 py-1.5 px-3 flex flex-wrap gap-3 items-center justify-between', E.good ? 'border-l-ok bg-ok-t text-ok-ink' : 'border-l-bad bg-bad-t text-bad-ink']} data-ex-msg={E.good ? 'ok' : 'no'} aria-live="polite">
        <span>{E.msg}</span>
        {#if E.done}<button class="btn sm whitespace-nowrap" onclick={next} data-ex-next>Otra</button>{/if}
      </div>
    {/if}
  </section>

  <section class={SEC} data-eui>
    <h3 class={H3}>De la MAC al identificador (EUI-64)</h3>
    <label class="flex flex-wrap gap-2 items-center text-mute text-[14px]">MAC <input class={[IN, 'w-[12em]']} bind:value={G.dir.mac} oninput={() => gev.add('eui')} spellcheck="false" data-mac /></label>
    {#if macOk}
      <ol class="m-0 pl-5 grid gap-1.5">
        <li>Se parte por la mitad y se mete <code>ff:fe</code>: <span class="font-mono">{m.slice(0, 3).join(':')}:<b class="text-warn-ink">ff:fe</b>:{m.slice(3).join(':')}</span></li>
        <li>Se cambia el séptimo bit del primer byte: <span class="font-mono">{m[0]}</span> pasa a <b class="font-mono text-warn-ink">{(parseInt(m[0], 16) ^ 2).toString(16).padStart(2, '0')}</b></li>
        <li>Detrás de la red: <b class="font-mono text-[14px] [overflow-wrap:anywhere]" data-eui-out>{join6('2001:db8:34:10::', eui64(m.join(':')))}</b></li>
      </ol>
      <p class="m-0 text-[14px] text-mute">Fácil, pero el mismo final te sigue a cualquier red. Por eso los sistemas de hoy usan un identificador al azar.</p>
    {:else}<p class="m-0 text-bad-ink">Una MAC son seis parejas: 52:54:00:12:34:10.</p>{/if}
  </section>
</div>
