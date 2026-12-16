<script lang="ts">
  import { Tween } from 'svelte/motion';
  import { cubicOut, cubicInOut } from 'svelte/easing';
  import { MS, mev, endOf, place, unplace, phaseOf, PHASES, refOf, advance, redo, copyEnd, setNorm, type Phase } from './store.svelte';
  import { runTester } from './run.svelte';
  import { WIRES, NORMS, normOf, type Wire, type Norm } from '../../engine/media';

  // ---------- geometría del banco (viewBox 1000 × 400) ----------
  const CY = 172; // eje del cable
  const MOUTH = 430; // donde termina la funda tras pelar
  const TWIST_END = 770; // largo de los pares pelados
  const TRIM = 560; // punta de los hilos tras cortar a 1,3 cm
  const LONG = 770; // punta de los hilos colocados antes de cortar
  const SLOT = 24; // separación entre hilos en el conector
  const CONN = 380; // x del conector ya metido
  // los 8 hilos por pares: naranja, verde, azul, marrón
  const ID: Wire[] = ['bn', 'n', 'bv', 'v', 'ba', 'a', 'bm', 'm'];
  // cada hilo colocado a mano queda de un largo distinto hasta que se igualan
  const JAG: Record<Wire, number> = { bn: 6, n: -14, bv: 18, v: -4, ba: 10, a: -18, bm: 2, m: 14 };
  const COL: Record<number, string> = { 1: 'azul', 2: 'naranja', 3: 'verde', 4: 'marron' };
  const wc = (w: Wire) => `var(--w-${COL[WIRES[w].pair]})`;
  const wbg = (w: Wire) => (WIRES[w].solid ? 'bg-(--wc)' : 'bg-[repeating-linear-gradient(160deg,var(--w-blanco)_0_8px,var(--wc)_8px_12px)]');
  const NAME = (w: Wire) => WIRES[w].name.replace('blanco-', 'blanco / ');
  const slotY = (i: number) => CY + (i - 3.5) * SLOT;
  const laneY = (j: number) => 292 + j * 17;

  const STEP: Record<Phase, { label: string; act: string; tip: string }> = {
    entero: { label: 'Pelar', act: 'Pelar 3,5 cm de funda', tip: 'Con el pelacables corta <b>solo la funda</b> exterior. Si muerdes el cobre, el hilo se parte al doblarlo y tendrás un pin sin continuidad.' },
    pelado: { label: 'Destrenzar', act: 'Destrenzar y separar los hilos', tip: 'Dentro hay <b>4 pares trenzados</b>. El trenzado anula las interferencias, así que destrenza solo lo que vas a meter en el conector.' },
    separado: { label: 'Ordenar', act: 'Cortar parejo a 1,3 cm', tip: 'Ordena los 8 hilos según la norma, del <b>pin 1</b> (arriba) al <b>8</b> (abajo). Pulsa un hilo suelto para llevarlo al siguiente pin libre; pulsa uno colocado para quitarlo.' },
    cortado: { label: 'Cortar', act: 'Meter en el conector RJ45', tip: 'Todos al <b>mismo largo</b>, unos 1,3 cm. Así llegan juntos al fondo del conector y la funda queda dentro, sujeta por la cuña.' },
    insertado: { label: 'Conector', act: 'Crimpar', tip: 'Empuja hasta que las 8 puntas toquen el fondo y la funda entre en el conector. Mira por la punta: tienen que verse los 8 cobres.' },
    crimpado: { label: 'Crimpar', act: '', tip: 'La crimpadora baja los <b>8 contactos dorados</b>, que atraviesan el aislante y muerden el cobre. La cuña de atrás aprieta la funda para que no se suelte de un tirón.' },
  };
  const KIND: Record<string, string> = { directo: 'Cable directo', cruzado: 'Cable cruzado', consola: 'Cable de consola', 'par-partido': 'Pares partidos', 'mal-cableado': 'Mal cableado', abierto: 'Hilos sin continuidad', vacio: 'Cable vacío' };

  const cur = $derived(endOf(MS.end));
  const ph = $derived(phaseOf(MS.end));
  const P = $derived(PHASES.indexOf(ph));
  const ref = $derived(refOf(MS.end));
  const loose = $derived(ID.filter((w) => !cur.includes(w)));
  const next = $derived(cur.indexOf(null));
  let anim = $state(false);
  const busy = $derived(MS.busy || anim);

  // ---------- animación ----------
  const opt = { duration: 750, easing: cubicOut };
  const strip = new Tween(0, opt);
  const untw = new Tween(0, { duration: 900, easing: cubicInOut });
  const trim = new Tween(0, opt);
  const ins = new Tween(0, { duration: 850, easing: cubicInOut });
  const crimp = new Tween(0, { duration: 1100, easing: cubicInOut });
  const tip = Object.fromEntries(ID.map((w) => [w, new Tween({ x: TWIST_END, y: CY }, { duration: 420, easing: cubicOut })])) as Record<Wire, Tween<{ x: number; y: number }>>;
  let lastEnd = -1;

  function target(w: Wire, e: (Wire | null)[], lo: Wire[], p: number) {
    const i = e.indexOf(w);
    if (i >= 0) return { x: p >= 3 ? TRIM : LONG + JAG[w], y: slotY(i) };
    return { x: 640 + ID.indexOf(w) * 18, y: laneY(lo.indexOf(w)) };
  }
  $effect(() => {
    const p = P;
    const e = [...cur];
    const lo = [...loose];
    const now = MS.end !== lastEnd;
    lastEnd = MS.end;
    const o = now ? { duration: 0 } : undefined;
    const run = [strip.set(p >= 1 ? 1 : 0, o), untw.set(p >= 2 ? 1 : 0, o), trim.set(p >= 3 ? 1 : 0, o), ins.set(p >= 4 ? 1 : 0, o), crimp.set(p >= 5 ? 1 : 0, o)];
    for (const w of ID) run.push(tip[w].set(target(w, e, lo, p), o));
    if (!now) {
      anim = true;
      Promise.all(run).then(() => (anim = false));
    }
  });

  // trayectoria de un hilo: trenzado con su pareja y, al destrenzar, hasta su punta
  const N = 40;
  function wirePath(w: Wire) {
    const k = ID.indexOf(w);
    const u = untw.current;
    const E = tip[w].current;
    const y0 = CY + (k - 3.5) * 6;
    const yc = CY + (Math.floor(k / 2) - 1.5) * 26;
    const phase = k % 2 ? Math.PI : 0;
    const bx = MOUTH + Math.min(110, (E.x - MOUTH) * 0.55);
    const m = (MOUTH + bx) / 2;
    let d = '';
    for (let n = 0; n <= N; n++) {
      const t = n / N;
      // trenzado: dos senos en contrafase alrededor del centro del par
      const tx = MOUTH + (TWIST_END - MOUTH) * t;
      const ty = yc + 8 * Math.sin(2 * Math.PI * 5 * t + phase) * Math.min(1, t * 6);
      // separado: curva desde la boca de la funda y luego recto hasta la punta
      let sx: number, sy: number;
      if (t < 0.4) {
        const s = t / 0.4;
        const a = (1 - s) ** 3, b = 3 * (1 - s) ** 2 * s, c = 3 * (1 - s) * s * s, f = s ** 3;
        sx = a * MOUTH + (b + c) * m + f * bx;
        sy = (a + b) * y0 + (c + f) * E.y;
      } else {
        const s = (t - 0.4) / 0.6;
        sx = bx + (E.x - bx) * s;
        sy = E.y;
      }
      d += `${n ? 'L' : 'M'}${(tx + (sx - tx) * u).toFixed(1)},${(ty + (sy - ty) * u).toFixed(1)}`;
    }
    return d;
  }
  const paths = $derived(Object.fromEntries(ID.map((w) => [w, wirePath(w)])) as Record<Wire, string>);
  // la funda cortada se desliza fuera del cable
  const sleeveX = $derived(strip.current * 420);
  const sleeveO = $derived(Math.max(0, 1 - Math.max(0, strip.current - 0.45) * 1.9));
  const connX = $derived(1040 + (CONN - 1040) * ins.current);
  // las mordazas de la crimpadora cierran a mitad de la animación
  const jaw = $derived(Math.sin(Math.PI * crimp.current));
  const pressed = $derived(crimp.current > 0.5);

  function pick(w: Wire) {
    if (busy || ph !== 'separado') return;
    const i = cur.indexOf(w);
    if (i >= 0) unplace(MS.end, i);
    else place(w);
  }
  function setEnd(k: 0 | 1) {
    MS.end = k;
    mev.add('end-' + k);
  }
  const STATUS: Record<Phase, string> = { entero: 'sin pelar', pelado: 'pelado', separado: '', cortado: 'cortado', insertado: 'en el conector', crimpado: 'listo' };
  const status = (k: 0 | 1) => (phaseOf(k) === 'separado' ? `ordenando ${endOf(k).filter(Boolean).length}/8` : STATUS[phaseOf(k)]);
</script>

<div class="grid min-h-0 flex-1 content-start gap-3 overflow-auto px-5 py-4 max-sm:px-3">
  <!-- barra: norma, extremos y pasos -->
  <div class="flex flex-wrap items-end gap-x-5 gap-y-3">
    <label class="grid gap-1 text-[13px] text-mute">Norma
      <select class="appearance-auto min-w-56 rounded-lg border border-line-2 bg-sheet px-2 py-1.5 text-[15px] text-ink" id="mnorm" value={MS.norm} onchange={(e) => setNorm((e.currentTarget as HTMLSelectElement).value as Norm)} disabled={busy}>
        {#each NORMS as n}<option value={n.id}>{n.name}</option>{/each}
      </select>
    </label>
    <div class="flex gap-1 rounded-full bg-paper-2 p-1" role="group" aria-label="Extremo del cable">
      {#each [0, 1] as k}
        {@const kk = k as 0 | 1}
        <button class={['cursor-pointer rounded-full border-0 px-4 py-1.5 text-left leading-tight disabled:cursor-not-allowed', MS.end === k ? 'bg-ink text-paper' : 'bg-transparent text-ink hover:bg-sheet']} onclick={() => setEnd(kk)} disabled={busy} data-end={k} aria-pressed={MS.end === k}>
          <b class="font-display text-[15px]">Extremo {k + 1}</b>
          <span class={['block text-[12px]', MS.end === k ? 'text-paper-2' : phaseOf(kk) === 'crimpado' ? 'text-ok-ink' : 'text-mute']}>{phaseOf(kk) === 'crimpado' ? '✓ ' : ''}{status(kk)}</span>
        </button>
      {/each}
    </div>
    {#if MS.end === 1 && phaseOf(0) === 'crimpado' && phaseOf(1) !== 'crimpado'}
      <button class="btn sm" onclick={copyEnd} disabled={busy} data-copy>Igual que el extremo 1</button>
    {/if}
    <ol class="m-0 ml-auto flex list-none flex-wrap gap-1 p-0 max-[900px]:ml-0" aria-label="Pasos">
      {#each PHASES as p, i}
        <li class={['flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px]', i === P && P < 5 ? 'border-acc bg-acc-t font-bold text-ink' : i < P || P === 5 ? 'border-ok bg-ok-t text-ok-ink' : 'border-line text-mute']}>
          <span class="font-mono text-[12px]">{i < P || P === 5 ? '✓' : i + 1}</span>{STEP[p].label}
        </li>
      {/each}
    </ol>
  </div>

  <!-- banco de trabajo -->
  <div class="grid grid-cols-[minmax(0,1fr)_250px] gap-3 max-[1000px]:grid-cols-1">
    <section class="min-w-0 overflow-hidden rounded-xl border-[1.5px] border-line bg-sheet-2" aria-label={`Banco de trabajo, extremo ${MS.end + 1}`}>
      <svg viewBox="0 50 920 390" class="block h-auto w-full select-none" role="img" aria-label={`Extremo ${MS.end + 1}: ${status(MS.end)}`}>
        <!-- regla y marca de corte de la funda -->
        {#if P <= 1}
          <g opacity={1 - untw.current}>
            <path d="M{MOUTH} 250H{MOUTH + 350}" class="stroke-mute" stroke-width="1.5" />
            {#each [0, 1, 2, 3] as c}
              <path d="M{MOUTH + c * 100} 244V256" class="stroke-mute" stroke-width="1.5" />
              <text x={MOUTH + c * 100} y="276" text-anchor="middle" class="fill-mute font-mono text-[15px]">{c}{c === 3 ? ' cm' : ''}</text>
            {/each}
          </g>
        {/if}
        {#if P === 0}
          <path d="M{MOUTH} 118V228" class="stroke-bad" stroke-width="2.5" stroke-dasharray="7 6" />
          <text x={MOUTH} y="108" text-anchor="middle" class="fill-bad-ink font-hand text-[24px]">corta la funda aquí</text>
        {/if}

        <!-- hilos -->
        {#if strip.current > 0}
          {#each ID as w}
            {@const placed = cur.includes(w)}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <g class={['wire', ph === 'separado' && !busy ? 'cursor-pointer' : '']} onclick={() => pick(w)} role="button" tabindex="-1" aria-label={NAME(w)} data-svg-wire={w}>
              <title>{NAME(w)}{ph === 'separado' ? (placed ? ': pulsa para quitarlo' : ': pulsa para colocarlo') : ''}</title>
              <path d={paths[w]} fill="none" stroke="transparent" stroke-width="22" />
              <path d={paths[w]} fill="none" stroke="var(--w-line)" stroke-width="13.5" stroke-linecap="round" />
              <path d={paths[w]} fill="none" stroke={WIRES[w].solid ? wc(w) : 'var(--w-blanco)'} stroke-width="10.5" stroke-linecap="round" />
              {#if !WIRES[w].solid}<path d={paths[w]} fill="none" stroke={wc(w)} stroke-width="10.5" stroke-dasharray="8 10" />{/if}
              {#if P >= 3}<circle cx={tip[w].current.x} cy={tip[w].current.y} r="4" fill="var(--copper)" />{/if}
            </g>
          {/each}
        {/if}

        <!-- recortes que caen al igualar los hilos -->
        {#if P === 3 && trim.current < 1}
          {#each cur as w, i}
            {#if w}
              <path d="M{TRIM + 6} {slotY(i)}H{LONG + JAG[w]}" stroke={wc(w)} stroke-width="10" stroke-linecap="round" opacity={1 - trim.current} transform="translate(0 {trim.current * 160})" />
            {/if}
          {/each}
        {/if}

        <!-- números de pin y guía de corte mientras se ordena -->
        {#if ph === 'separado'}
          {#each [0, 1, 2, 3, 4, 5, 6, 7] as i}
            <text x={LONG + 44} y={slotY(i) + 5} class={['font-mono text-[15px]', i === next ? 'fill-acc-d font-bold' : 'fill-mute']}>{i === next ? '→ ' : ''}pin {i + 1}</text>
          {/each}
          {#if next < 0}
            <path d="M{TRIM} 76V268" class="stroke-bad" stroke-width="2.5" stroke-dasharray="7 6" />
            <text x={TRIM} y="68" text-anchor="middle" class="fill-bad-ink font-hand text-[24px]">corta aquí, a 1,3 cm</text>
          {:else if loose.length}
            <text x="790" y="340" class="fill-mute font-hand text-[22px]">hilos sueltos:</text>
            <text x="790" y="364" class="fill-mute font-hand text-[22px]">pulsa uno</text>
          {/if}
        {/if}

        <!-- funda: la parte fija y el trozo que se quita -->
        <rect x="-20" y={CY - 34} width={MOUTH + 20} height="68" rx="34" fill="var(--jacket)" />
        <rect x="-20" y={CY - 34} width={MOUTH + 20} height="15" rx="7" fill="var(--jacket-d)" opacity="0.35" />
        <text x="60" y={CY + 6} class="fill-jacket-d font-mono text-[17px] tracking-[0.12em]">CAT6 UTP 4PR 23AWG</text>
        {#if sleeveO > 0}
          <g transform="translate({sleeveX} 0)" opacity={sleeveO}>
            <rect x={MOUTH} y={CY - 34} width="350" height="68" rx="34" fill="var(--jacket)" />
            <rect x={MOUTH} y={CY - 34} width="350" height="15" rx="7" fill="var(--jacket-d)" opacity="0.35" />
          </g>
        {/if}

        <!-- conector RJ45 visto desde arriba, con los contactos dorados -->
        {#if ins.current > 0}
          <g transform="translate({connX} 0)">
            <rect x="0" y={CY - 108} width="220" height="216" rx="16" fill="var(--rj-clear)" stroke="var(--rj-line)" stroke-width="2.5" />
            {#each [0, 1, 2, 3, 4, 5, 6, 7] as i}
              <path d="M70 {slotY(i)}H205" stroke="var(--rj-line)" stroke-width="1" opacity="0.6" />
              <rect x="166" y={slotY(i) - 8} width="28" height="16" rx="2" fill={pressed ? 'var(--gold)' : 'none'} stroke="var(--gold)" stroke-width="2" />
              {#if pressed}<path d="M180 {slotY(i) - 8}V{slotY(i) + 8}" stroke="var(--hw-side)" stroke-width="1.5" />{/if}
              <text x="230" y={slotY(i) + 5} class="fill-mute font-mono text-[14px]">{i + 1}</text>
            {/each}
            <!-- cuña que sujeta la funda -->
            <rect x="34" y={CY - (pressed ? 38 : 52)} width="34" height={pressed ? 76 : 104} rx="4" fill={pressed ? 'var(--rj-line)' : 'none'} stroke="var(--rj-line)" stroke-width="2" stroke-dasharray={pressed ? '' : '5 4'} />
          </g>
        {/if}

        <!-- crimpadora -->
        {#if crimp.current > 0 && crimp.current < 1}
          <g transform="translate({CONN} 0)">
            <path d="M-10 {CY - 172 - (1 - jaw) * 130}h240v64h-240z" fill="var(--hw-body)" />
            <path d="M-10 {CY + 108 + (1 - jaw) * 130}h240v64h-240z" fill="var(--hw-body)" />
          </g>
        {/if}

        {#if ph === 'crimpado'}
          <g transform="translate(640 380)">
            <rect x="-6" y="-26" width="250" height="40" rx="20" class="fill-ok-t stroke-ok" stroke-width="2" />
            <text x="119" y="0" text-anchor="middle" class="fill-ok-ink font-display text-[17px] font-bold">✓ Extremo {MS.end + 1} terminado</text>
          </g>
        {/if}
      </svg>

      <div class="flex flex-wrap items-center gap-3 border-t border-line bg-sheet px-4 py-3">
        <p class="m-0 min-w-60 flex-1 text-[14.5px] text-ink-2">{@html STEP[ph].tip}</p>
        {#if ph !== 'crimpado'}
          <button class="btn pri sm" onclick={() => advance(MS.end)} disabled={busy || (ph === 'separado' && next >= 0)} data-act={ph}>{STEP[ph].act}</button>
        {/if}
        {#if ph !== 'entero'}
          <button class="btn sm" onclick={() => redo(MS.end)} disabled={busy} data-redo>{ph === 'crimpado' || ph === 'insertado' ? 'Cortar el conector y rehacer' : 'Empezar de nuevo'}</button>
        {/if}
      </div>

      {#if ph === 'separado'}
        <div class="flex flex-wrap gap-2 border-t border-dashed border-line px-4 py-3" aria-label="Hilos sueltos">
          {#each ID as w}
            <button class="group flex cursor-pointer items-center gap-2 rounded-full border border-line-2 bg-sheet py-1 pr-3 pl-1 text-[14px] text-ink enabled:hover:border-acc disabled:cursor-not-allowed disabled:border-dashed disabled:bg-paper-2 disabled:text-mute" disabled={cur.includes(w) || next < 0 || busy} onclick={() => place(w)} data-wire={w}>
              <span class="inline-block h-4 w-7 rounded-full border border-w-line group-disabled:grayscale-80 {wbg(w)}" style:--wc={wc(w)}></span>{WIRES[w].name}
            </button>
          {/each}
        </div>
      {/if}
    </section>

    <!-- chuleta de la norma -->
    <aside class="grid content-start gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3" aria-label="Orden de los hilos" data-cheat>
      <div>
        <b class="font-display text-[16px]">{normOf(MS.norm).name.replace(' (la más común)', '')}</b>
        <span class="text-[13px] text-mute"> · extremo {MS.end + 1}</span>
      </div>
      <ol class="m-0 grid list-none gap-1 p-0">
        {#each ref as w, i}
          {@const got = cur[i]}
          <li class={['flex items-center gap-2 rounded-md px-1.5 py-1 text-[14px]', ph === 'separado' && i === next ? 'bg-acc-t font-bold' : '']}>
            <span class="w-4 text-right font-mono text-[12px] text-mute">{i + 1}</span>
            <span class="inline-block h-3.5 w-8 flex-none rounded-full border border-w-line {wbg(w)}" style:--wc={wc(w)}></span>
            <span class="flex-1">{NAME(w)}</span>
            {#if got && P >= 2}<span class={got === w ? 'text-ok-ink' : 'text-bad-ink'} title={got === w ? 'Bien' : `Aquí has puesto ${NAME(got)}`}>{got === w ? '✓' : '✗'}</span>{/if}
          </li>
        {/each}
      </ol>
      <p class="m-0 text-[13px] leading-snug text-mute">{normOf(MS.norm).desc}</p>
      <p class="m-0 text-[13px] leading-snug text-mute">Pares trenzados: <b>1-2</b>, <b>3-6</b>, <b>4-5</b> y <b>7-8</b>.</p>
    </aside>
  </div>

  <!-- tester -->
  <div class="grid grid-cols-2 gap-3 rounded-xl bg-hw-body p-3 text-hw-text max-[700px]:grid-cols-1" aria-label="Tester de cables">
    {#each ['Tester', 'Remoto'] as name, side}
      {@const sk = side as 0 | 1}
      {@const e = endOf(sk)}
      <div>
        <div class="flex items-baseline justify-between gap-2">
          <b class="font-display text-[14px] text-code-ink">{name} · extremo {side + 1}</b>
          <span class="text-[12px] text-hw-text-2">{phaseOf(sk) === 'crimpado' ? 'conector crimpado' : 'sin conector'}</span>
        </div>
        <div class="mt-2 grid grid-cols-8 gap-1">
          {#each [0, 1, 2, 3, 4, 5, 6, 7] as i}
            {@const w = e[i]}
            {@const on = MS.led && (side === 0 ? MS.led[0] === i : MS.led[1] === i)}
            <div class="grid gap-1">
              <span class="flex h-6 rounded-sm border border-hw-edge bg-hw-port p-0.5" title={w ? `Pin ${i + 1}: ${NAME(w)}` : `Pin ${i + 1} vacío`} data-pin={`${side}-${i + 1}`}>
                {#if w && phaseOf(sk) === 'crimpado'}<span class="inline-block flex-1 rounded-[2px] {wbg(w)}" style:--wc={wc(w)}></span>{/if}
              </span>
              <span class={['grid h-7 place-items-center rounded-[50%] border border-hw-edge font-mono text-[12px]', on ? 'bg-led text-hw-side shadow-[0_0_12px_var(--led)]' : 'bg-hw-port text-hw-text-2']}>{i + 1}</span>
            </div>
          {/each}
        </div>
      </div>
    {/each}
    <div class="col-span-full flex flex-wrap items-center gap-3 rounded-lg bg-sheet px-3 py-2 text-ink" aria-live="polite" data-test-result={MS.tested?.kind ?? ''}>
      <div class="min-w-60 flex-1">
        {#if MS.tested}
          <b class={['font-display text-[16px]', MS.tested.kind === 'consola' ? 'text-warn-ink' : MS.tested.speed === 0 ? 'text-bad-ink' : MS.tested.speed >= 1000 && MS.tested.kind !== 'par-partido' ? 'text-ok-ink' : 'text-warn-ink']}>{KIND[MS.tested.kind]}</b>
          <p class="mt-1 mb-0 text-[14.5px]">{MS.tested.msg}</p>
        {:else if MS.pend}
          <b class="font-display text-[16px] text-warn-ink">Falta terminar el cable</b>
          <p class="mt-1 mb-0 text-[14.5px]">{MS.pend}</p>
        {:else}
          <p class="mut my-1 text-[14.5px]">El tester manda una señal por cada pin, del 1 al 8. Si el cable está bien, en el remoto se enciende el mismo número.</p>
        {/if}
      </div>
      <button class="btn pri sm" id="mtest" onclick={runTester} disabled={busy}>Probar con el tester</button>
    </div>
  </div>
</div>

<style>
  .wire:focus {
    outline: none;
  }
</style>
