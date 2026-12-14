<script lang="ts">
  // Credencial de Capa 8: tarjeta 3D que se inclina con el ratón, se gira para ver el reverso
  // (con QR) y enseña nivel y módulos en pestañas. Se usa en Mi progreso y en la página
  // pública /tarjeta/<usuario>/. Todo se mide en --u (1/340 del ancho) para que la tarjeta,
  // y la imagen que se descarga, sean iguales en cualquier pantalla.
  import { onMount, type Snippet } from 'svelte';
  import { Spring, prefersReducedMotion } from 'svelte/motion';
  import { avatarAt, monthYear, type CardData, type CardSettings } from './data';
  import { barcode, qrPath } from './art';
  import { downloadCard, shareCardImage } from './capture';

  let {
    data,
    settings,
    qr,
    ready = true,
    extra,
  }: { data: CardData; settings: CardSettings; qr: string; ready?: boolean; extra?: Snippet } = $props();

  type Tab = 'nivel' | 'modulos';
  const TABS: { id: Tab; label: string }[] = [
    { id: 'nivel', label: 'Nivel' },
    { id: 'modulos', label: 'Módulos' },
  ];
  const uid = $props.id();
  let tab = $state<Tab>('nivel');
  let flipped = $state(false);
  let hover = $state(false);
  let gx = $state(50);
  let gy = $state(35);
  let busy = $state(false);
  let note = $state('');
  let canShareFiles = $state(false);
  const tilt = new Spring({ x: 0, y: 0 }, { stiffness: 0.09, damping: 0.42 });
  let stage: HTMLDivElement;
  let front: HTMLElement;
  let back: HTMLElement;

  onMount(() => {
    try {
      canShareFiles = !!navigator.canShare?.({ files: [new File([''], 'c.png', { type: 'image/png' })] });
    } catch {}
  });

  const avatar = $derived(avatarAt(data.avatar, 240));
  const code = $derived(qrPath(qr));
  const bars = $derived(barcode(data.login ?? data.name));
  const since = $derived(monthYear(data.since));
  const qrLabel = $derived(qr.replace(/^https?:\/\//, '').replace(/\/$/, ''));
  const fileName = $derived(`capa8-credencial-${(data.login ?? 'local').toLowerCase()}${flipped ? '-reverso' : ''}.png`);

  function move(e: PointerEvent) {
    if (prefersReducedMotion.current || !stage) return;
    const r = stage.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    hover = true;
    tilt.target = { x: (0.5 - py) * 18, y: (px - 0.5) * 24 };
    gx = px * 100;
    gy = py * 100;
  }
  function leave() {
    hover = false;
    tilt.target = { x: 0, y: 0 };
  }
  function tabKey(e: KeyboardEvent, i: number) {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!k) return;
    e.preventDefault();
    const n = (i + k + TABS.length) % TABS.length;
    tab = TABS[n].id;
    (e.currentTarget as HTMLElement).parentElement?.querySelectorAll('button')[n]?.focus();
  }
  async function run(fn: () => Promise<unknown>) {
    busy = true;
    note = '';
    try {
      await fn();
    } catch (e) {
      console.error(e);
      note = 'No se pudo crear la imagen. Inténtalo de nuevo.';
    } finally {
      busy = false;
    }
  }
  // clases que se repiten (dentro de la tarjeta 1 unidad de espaciado = --u)
  const face =
    'face absolute inset-0 overflow-hidden rounded-u-18 bg-[linear-gradient(158deg,var(--c-bg)_0%,var(--c-bg2)_100%)] font-body text-c-fg backface-hidden [box-shadow:var(--shadow-lg),inset_0_0_0_var(--u)_var(--c-line)]';
  const slot = 'absolute top-13 left-1/2 -ml-27 h-9 w-54 rounded-full bg-paper shadow-[inset_0_calc(2*var(--u))_calc(3*var(--u))_var(--slot-shade)]';
  const stat = 'rounded-u-8 bg-c-soft px-3 py-10 text-center';
  const dt = 'font-mono text-u-8.5 leading-none tracking-[0.08em] text-c-sub uppercase';
  const dd = 'm-0 mt-5 font-display text-u-17 leading-none font-extrabold whitespace-nowrap';
  const unit = 'ml-[0.25em] font-mono text-u-9 leading-none font-medium text-c-sub';
  const dot = 'size-7 flex-none rounded-full bg-lv shadow-[0_0_0_calc(1.5*var(--u))_var(--c-bg)]';
  const hide = $derived(ready ? '' : 'invisible');

  const download = () => run(() => downloadCard(flipped ? back : front, fileName));
  const shareImg = () =>
    run(async () => {
      const ok = await shareCardImage(flipped ? back : front, fileName, `Mi credencial de Capa 8: ${data.rank.name}, ${data.xp} XP`);
      if (!ok) note = 'Tu navegador no deja enviar imágenes; usa «Descargar PNG».';
    });
</script>

<div class="idc grid w-full justify-items-center gap-3.5" data-ct={settings.theme} data-finish={settings.finish} data-pattern={settings.pattern} class:hover class:ready>
  <div class="stage relative w-[min(340px,100%)] touch-pan-y pt-2 pb-3.5 perspective-[1100px] @container" bind:this={stage} onpointermove={move} onpointerleave={leave} onpointercancel={leave} role="presentation">
    <div class="float transform-3d">
      <div class="tilt relative aspect-[54/85.6] transform-3d" style:--rx={`${tilt.current.x}deg`} style:--ry={`${tilt.current.y}deg`} style:--mx={`${gx}%`} style:--my={`${gy}%`}>
        <div class={['absolute inset-0 transform-3d transition-transform duration-750 ease-[cubic-bezier(0.2,0.75,0.2,1)] motion-reduce:transition-none', flipped && 'rotate-y-180']}>
          <article class="{face} front flex flex-col px-20 pt-34 pb-16 text-left" bind:this={front} aria-label={`Credencial de ${data.name}`} inert={flipped}>
            <span class={slot} aria-hidden="true"></span>
            <header class="relative flex items-center justify-between">
              <span class="inline-flex items-center gap-6"
                ><svg class="h-22 w-20" viewBox="0 0 40 44" aria-hidden="true"
                  >{#each [0, 1, 2, 3, 4, 5, 6] as i (i)}<rect class="fill-current" x={4 + (i % 2) * 1.5} y={38 - i * 4.6} width="32" height="3.2" rx="1.6" opacity={0.35 + i * 0.1} />{/each}<path
                    class="fill-none stroke-c-acc stroke-[3.4] [stroke-linecap:round]"
                    d="M3.5 6.2c5-1.6 10.5.9 16.4-.4 5.4-1.2 10.6-1 16.6.3"
                  /></svg
                ><b class="font-display text-u-16 leading-none font-extrabold tracking-[-0.03em]">Capa<i class="ml-[0.1em] font-hand text-u-22 leading-none font-semibold text-c-acc not-italic">8</i></b></span
              >
              <span class="id flex flex-col items-end font-mono leading-tight"
                ><small class="text-u-8.5 tracking-[0.16em] text-c-sub uppercase">Credencial</small><span class="text-u-10">Nº {data.code}</span></span
              >
            </header>

            <div class="who relative mt-18 flex flex-col items-center text-center {hide}">
              <div class="relative size-112 rounded-full bg-[conic-gradient(var(--c-acc)_var(--p),var(--c-soft)_0)] p-5" style:--p={`${Math.round(data.rank.pct * 100)}%`}>
                {#if avatar}
                  <img class="block size-full rounded-full border-u-3 border-solid border-c-bg bg-c-soft object-cover" src={avatar} alt="" crossorigin="anonymous" width="120" height="120" />
                {:else}
                  <span class="grid size-full place-items-center rounded-full border-u-3 border-solid border-c-bg bg-c-soft font-display text-u-46 leading-none font-extrabold">{data.name.slice(0, 1).toUpperCase()}</span>
                {/if}
                <b
                  class="absolute -right-3 bottom-1 grid size-31 place-items-center rounded-full border-u-2.5 border-solid border-c-bg bg-c-acc font-hand text-u-22 leading-none font-semibold text-c-bg"
                  title={`Rango ${data.rank.i + 1} de 8`}>{data.rank.i + 1}</b
                >
              </div>
              <h3 class="mt-12 mb-0 line-clamp-2 max-w-full font-display text-u-22 leading-[1.1] font-extrabold tracking-[-0.02em] wrap-anywhere">{data.name}</h3>
              {#if data.login || data.name !== 'Estudiante'}<p class="mt-3 mb-0 font-mono text-u-11 leading-[1.2] text-c-sub">{data.login ? `@${data.login}` : 'Estudiante de Capa 8'}</p>{/if}
              <p class="mt-3 mb-0 font-hand text-u-19 leading-[1.1] font-semibold text-c-acc">{data.title}</p>
            </div>

            <div class="relative mt-12 flex flex-wrap items-center justify-center gap-8 {hide}">
              <span class="rounded-full border-u-1.5 border-solid border-c-line px-9 py-5 font-display text-u-11 leading-none font-bold">{data.rank.name} · {data.rank.sub}</span>
              <span class="xp font-mono text-u-11 leading-none text-c-sub"><b class="font-display text-u-15 leading-none font-extrabold text-c-fg">{data.xp}</b> XP</span>
            </div>

            <div class="relative mt-18 flex gap-3 rounded-full bg-c-soft p-3" role="tablist" aria-label="Datos de la credencial">
              {#each TABS as t, i (t.id)}
                <button
                  type="button"
                  role="tab"
                  class="flex-1 cursor-pointer appearance-none rounded-full border-0 bg-transparent py-7 font-display text-u-12 leading-none font-bold text-c-sub hover:text-c-fg focus-visible:outline-[calc(2*var(--u))] focus-visible:outline-offset-[calc(2*var(--u))] focus-visible:outline-c-acc aria-selected:bg-c-fg aria-selected:text-c-bg"
                  id={`${uid}-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls={`${uid}-panel`}
                  tabindex={tab === t.id ? 0 : -1}
                  onclick={() => (tab = t.id)}
                  onkeydown={(e) => tabKey(e, i)}>{t.label}</button
                >
              {/each}
            </div>

            <div class="relative mt-14 flex flex-col gap-10 {hide}" id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${tab}`}>
              {#if tab === 'nivel'}
                <div class="h-8 overflow-hidden rounded-full bg-c-soft" role="img" aria-label={`${Math.round(data.rank.pct * 100)} % del camino al siguiente rango`}>
                  <i class="block h-full rounded-full bg-c-acc" style:width={`${Math.max(3, data.rank.pct * 100)}%`}></i>
                </div>
                <p class="m-0 font-mono text-u-10.5 leading-[1.3] text-c-sub">{data.rank.next ? `${data.rank.toNext} XP para ${data.rank.next.name} · ${data.rank.next.sub}` : 'Rango máximo: dominas la red'}</p>
                <dl class="stats m-0 grid grid-cols-4 gap-4">
                  <div class={stat}><dt class={dt}>Racha</dt><dd class={dd}>{data.streak}<small class={unit}>{data.streak === 1 ? 'día' : 'días'}</small></dd></div>
                  <div class={stat}><dt class={dt}>Activo</dt><dd class={dd}>{data.active}<small class={unit}>{data.active === 1 ? 'día' : 'días'}</small></dd></div>
                  <div class={stat}><dt class={dt}>Retos</dt><dd class={dd}>{data.challenges}</dd></div>
                  <div class={stat}><dt class={dt}>Módulos</dt><dd class={dd}>{data.done}<small class={unit}>/{data.total}</small></dd></div>
                </dl>
                <ul class="m-0 flex list-none gap-4 p-0" aria-label="Exámenes de nivel">
                  {#each data.levels as l (l.id)}
                    <li
                      class={[
                        `lv-${l.id}`,
                        'flex min-w-0 flex-1 items-center gap-4 rounded-u-6 border-u-1 border-c-line px-5 py-7 font-body text-u-9.5 leading-none font-semibold whitespace-nowrap',
                        l.exam?.passed ? 'border-solid text-c-fg' : 'border-dashed text-c-sub',
                      ]}
                    >
                      <i class={dot} aria-hidden="true"></i>{l.name}{#if l.exam?.passed}<b class="ml-auto font-mono text-u-9 leading-none font-normal">{Math.round(l.exam.score * 100)} %</b>{:else}<span class="sr-only">, sin certificar</span>{/if}
                    </li>
                  {/each}
                </ul>
              {:else}
                <ul class="lvls m-0 grid list-none gap-12 p-0">
                  {#each data.levels as l (l.id)}
                    <li class="lv-{l.id} grid gap-5">
                      <span class="ln flex items-center gap-6 font-display text-u-11 leading-none font-bold"
                        ><i class={dot} aria-hidden="true"></i>{l.name}<b class="ml-auto font-mono text-u-10 leading-none font-normal text-c-sub">{l.done}/{l.total}</b></span
                      >
                      <span class="flex gap-3" aria-hidden="true">
                        {#each l.mods as m (m.n)}<i
                            class={[
                              'h-12 flex-1 rounded-u-3 border-[calc(1.2*var(--u))]',
                              m.done ? 'border-solid border-transparent bg-c-acc' : 'border-c-line',
                              !m.done && (m.ready ? 'border-solid' : 'border-dashed'),
                              !m.ready && 'opacity-55',
                            ]}
                            title={`${m.n}. ${m.title}${m.done ? ' (completado)' : m.ready ? '' : ' (próximamente)'}`}
                          ></i>{/each}
                      </span>
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>

            <footer class="relative mt-auto flex items-end justify-between gap-10 pt-10 font-mono text-u-9.5 leading-none tracking-[0.08em] text-c-sub uppercase">
              <svg class="h-20 w-110 fill-c-fg opacity-80" viewBox={`0 0 ${bars.w} 1`} preserveAspectRatio="none" aria-hidden="true"><path d={bars.d} /></svg>
              <span>{since ? `Desde ${since}` : 'Capa 8'}</span>
            </footer>
            <span class="glare" aria-hidden="true"></span><span class="holo" aria-hidden="true"></span>
          </article>

          <article class="{face} back flex rotate-y-180 flex-col items-center px-22 pt-32 pb-18 text-center" bind:this={back} aria-label="Reverso de la credencial" inert={!flipped}>
            <span class={slot} aria-hidden="true"></span>
            <div class="relative -mx-22 mt-8 h-34 self-stretch bg-[linear-gradient(var(--hw-side),var(--hw-body))]" aria-hidden="true"></div>
            <p class="relative mt-16 mb-0 font-body text-u-11 leading-[1.3] text-c-sub">Esta credencial acredita que</p>
            <p class="relative mt-4 mb-0 max-w-full border-b-[calc(1.2*var(--u))] border-solid border-c-line px-12 pb-2 font-hand text-u-32 leading-[1.05] font-semibold wrap-anywhere">{data.name}</p>
            <p class="relative mt-6 mb-0 font-body text-u-11 leading-[1.3] text-c-sub">estudia redes en Capa 8, de 0 a 100.</p>
            <div class="relative mt-16 w-150 rounded-u-12 bg-qr-paper p-8">
              <svg class="block h-auto w-full" viewBox={`-2 -2 ${code.size + 4} ${code.size + 4}`} role="img" aria-label={`Código QR que abre ${qrLabel}`}
                ><rect class="fill-qr-paper" x="-2" y="-2" width={code.size + 4} height={code.size + 4} /><path class="fill-qr-ink" d={code.d} /></svg
              >
            </div>
            <p class="relative mt-8 mb-0 font-mono text-u-10 leading-[1.3] text-c-sub wrap-anywhere">{qrLabel}</p>
            <p class="relative mt-auto mb-0 flex flex-col gap-5 font-body text-u-10.5 leading-[1.35] text-c-sub italic">
              Si la encuentras, haz ping a su dueño.<span class="font-mono text-u-9 leading-none tracking-[0.12em] not-italic">Nº {data.code}</span>
            </p>
            <span class="glare" aria-hidden="true"></span><span class="holo" aria-hidden="true"></span>
          </article>
        </div>
      </div>
    </div>
  </div>

  <div class="flex flex-wrap justify-center gap-2">
    <button class="btn sm" type="button" onclick={() => (flipped = !flipped)} aria-pressed={flipped}>{flipped ? 'Ver el frente' : 'Girar'}</button>
    <button class="btn sm" type="button" onclick={download} disabled={busy}>{busy ? 'Preparando…' : 'Descargar PNG'}</button>
    {#if canShareFiles}<button class="btn sm" type="button" onclick={shareImg} disabled={busy}>Enviar imagen</button>{/if}
    {@render extra?.()}
  </div>
  {#if note}<p class="m-0 text-center font-mono text-[13px] leading-[1.4] text-bad-ink" role="status">{note}</p>{/if}
</div>

<style>
  /* Lo que queda aquí es lo que no cabe bien en clases: la unidad --u, la inclinación y el vaivén 3D,
     las tramas del fondo y el brillo/holograma que dependen del acabado elegido y del puntero. */
  .idc { --u: 1px; }
  @supports (width: 1cqw) {
    .tilt { --u: calc(100cqw / 340); }
  }
  /* dentro de la tarjeta, una unidad de espaciado de Tailwind = --u (p-20 = 20 px de tarjeta) */
  .tilt { --spacing: var(--u); transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); }
  .idc:not(.hover) .float { animation: sway 7s ease-in-out infinite alternate; }
  @keyframes sway {
    from { transform: rotateY(-5deg) rotateX(2deg); }
    to { transform: rotateY(5deg) rotateX(-1deg) translateY(-6px); }
  }

  /* tramas */
  .face::before { content: ''; position: absolute; inset: 0; pointer-events: none; }
  .idc[data-pattern='cuadricula'] .face::before {
    background-image: linear-gradient(var(--c-pat) calc(1 * var(--u)), transparent 0), linear-gradient(90deg, var(--c-pat) calc(1 * var(--u)), transparent 0);
    background-size: calc(17 * var(--u)) calc(17 * var(--u));
  }
  .idc[data-pattern='puntos'] .face::before {
    background-image: radial-gradient(var(--c-pat) calc(1.5 * var(--u)), transparent calc(1.9 * var(--u)));
    background-size: calc(13 * var(--u)) calc(13 * var(--u));
  }
  .idc[data-pattern='topologia'] .face::before {
    --m: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='170' height='170'%3E%3Cg fill='none' stroke='%23000' stroke-width='1.3'%3E%3Cpath d='M22 28L84 16L146 44L170 40M84 16L72 88L22 28L0 40M72 88L132 116L146 44M72 88L34 146L0 130M132 116L160 170M132 116L104 170M34 146L84 170M146 44L170 96'/%3E%3C/g%3E%3Cg%3E%3Ccircle cx='22' cy='28' r='4.5'/%3E%3Ccircle cx='84' cy='16' r='4.5'/%3E%3Ccircle cx='146' cy='44' r='4.5'/%3E%3Ccircle cx='72' cy='88' r='5.5'/%3E%3Ccircle cx='132' cy='116' r='4.5'/%3E%3Ccircle cx='34' cy='146' r='4.5'/%3E%3C/g%3E%3C/svg%3E");
    background: var(--c-line);
    opacity: 0.75;
    -webkit-mask: var(--m) 0 0 / calc(170 * var(--u)) calc(170 * var(--u)) repeat;
    mask: var(--m) 0 0 / calc(170 * var(--u)) calc(170 * var(--u)) repeat;
  }
  .idc[data-pattern='ondas'] .face::before {
    --m: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='84' height='28'%3E%3Cpath d='M0 14C7 4 14 4 21 14S35 24 42 14 56 4 63 14 77 24 84 14' fill='none' stroke='%23000' stroke-width='1.3'/%3E%3C/svg%3E");
    background: var(--c-line);
    -webkit-mask: var(--m) 0 0 / calc(84 * var(--u)) calc(28 * var(--u)) repeat;
    mask: var(--m) 0 0 / calc(84 * var(--u)) calc(28 * var(--u)) repeat;
  }

  /* brillo y holograma (siguen al puntero; no salen en el PNG) */
  .glare, .holo { position: absolute; inset: 0; pointer-events: none; border-radius: inherit; }
  .glare { opacity: 0; transition: opacity 0.35s; background: radial-gradient(circle at var(--mx, 50%) var(--my, 35%), var(--glare), transparent 58%); mix-blend-mode: soft-light; }
  .idc.hover:not([data-finish='mate']) .glare { opacity: 1; }
  .holo {
    display: none; opacity: 0.16; transition: opacity 0.35s; mix-blend-mode: color-dodge;
    background: linear-gradient(115deg, transparent 20%, var(--holo-a) 34%, var(--holo-b) 44%, var(--holo-c) 54%, var(--holo-d) 64%, transparent 78%);
    background-size: 260% 260%; background-position: var(--mx, 50%) var(--my, 35%);
  }
  .idc[data-finish='holo'] .holo { display: block; }
  .idc.hover[data-finish='holo'] .holo { opacity: 0.42; }
  .idc[data-ct='papel'] .holo { mix-blend-mode: multiply; }

  @media (prefers-reduced-motion: reduce) {
    .float { animation: none !important; }
  }
</style>
