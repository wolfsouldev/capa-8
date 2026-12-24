<script lang="ts">
  // La terminal del curso. En los equipos Linux se porta como una zsh: completa con explicaciones, sugiere en gris,
  // colorea al escribir y busca en el historial. En un Cisco o en Windows conserva el indicador de allí.
  import { onMount, tick, untrack } from 'svelte';
  import { exec, type Line, type RunResult } from '../engine/term/shell';
  import type { SimNet } from '../engine/term/net';
  import { candidates, chain, common, ghost, grep, hostsIn, known, nearest, paint, parseHelp, SHELL_OWN, type Cand, type Ctx, type Mode, type Spec, type Tone } from '../engine/term/zsh';
  import { FS, histOf, loadPrefs, savePrefs, TP } from './term.svelte';
  import { RM } from '../labs/shell/ui.svelte';

  interface Props {
    /** red que ve el equipo; se pide en cada orden para que refleje el estado actual */
    net: () => SimNet;
    /** órdenes sugeridas (botones que se escriben solas) */
    suggest?: string[];
    /** intercepta órdenes propias del laboratorio; devuelve null para seguir con el intérprete */
    pre?: (line: string, net: SimNet) => RunResult | null;
    onrun?: (r: RunResult, line: string) => void;
    /** texto de bienvenida */
    hello?: string;
    /** alto mínimo, en líneas; si hay sitio, crece */
    rows?: number;
    label?: string;
    /** indicador de Windows (C:\Users\alumno>) en vez del de Linux */
    win?: boolean;
    /** indicador propio (p. ej. la CLI de un switch: «SW#»); se lee en cada orden */
    prompt?: () => string;
  }
  let { net, suggest = [], pre, onrun, hello = 'Escribe help para ver las órdenes, o pulsa una de las de abajo.', rows = 16, label = 'Terminal', win = false, prompt }: Props = $props();

  type Out = { id: number; line: Line; cmd?: { p: string; zsh: boolean; src: [string, Tone][]; ok?: boolean; ms?: number } };
  let out = $state<Out[]>([]);
  let input = $state('');
  let busy = $state(false);
  let last = $state<{ ok: boolean; ms: number } | null>(null);
  let focused = $state(false);
  let big = $state(false);
  let caret = $state(0);
  let sx = $state(0);
  let menu = $state<{ items: Cand[]; sel: number; from: number; base: string; hint: string; find: boolean } | null>(null);
  let hist = untrack(() => histOf(label));
  let hi = -1;
  let upBase = '';
  let seq = 0;
  let stop = false;
  let leave = false;
  let box: HTMLDivElement | undefined = $state();
  let field: HTMLInputElement | undefined = $state();
  const uid = $props.id();

  const host = $derived.by(() => {
    try {
      const n = net();
      return { user: n.s.user, name: n.s.hostname };
    } catch {
      return { user: 'alumno', name: 'pc' };
    }
  });
  /** quién soy y dónde estoy; «root@router:~#» también es Linux aunque lo mande el laboratorio */
  const P = $derived.by((): { mode: Mode; text: string; user: string; host: string; dir: string } => {
    if (win) return { mode: 'win', text: `C:\\Users\\${host.user}>`, user: host.user, host: host.name, dir: '~' };
    const raw = prompt?.();
    const m = raw == null ? null : /^(\S+?)@([\w.-]+)\s*:\s*(\S*?)\s*[#$%>]$/.exec(raw);
    if (raw != null && !m) return { mode: 'ios', text: raw, user: '', host: '', dir: '' };
    return { mode: 'zsh', text: '❯', user: m?.[1] ?? host.user, host: m?.[2] ?? host.name, dir: m?.[3] || '~' };
  });
  const SHELL: Record<Mode, string> = { zsh: 'zsh', ios: 'Cisco IOS', win: 'cmd' };

  onMount(() => {
    loadPrefs();
    return () => (stop = true);
  });

  // ---------- lo que sabe completar ----------
  let specs = $state<Spec[]>([]);
  let base = $state(true);
  let seen = $state<string[]>([]);
  let learnt = '';
  /** lee el «help» del equipo sin enseñarlo; en un Cisco cambia con el modo */
  function learn() {
    const k = P.mode === 'ios' ? P.text : P.mode;
    if (learnt === k) return;
    learnt = k;
    untrack(() => {
      const n = net();
      const ask = (l: string) => {
        try {
          return pre?.(l, n) ?? null;
        } catch {
          return null;
        }
      };
      const r = ask(P.mode === 'ios' ? '?' : 'help');
      specs = [...(r ? parseHelp(r.chunks.flatMap((c) => c.lines)) : []), ...suggest.map((c) => ({ c, d: '' }))];
      base = P.mode === 'zsh' && (!pre || ask('whoami') === null);
    });
  }
  const ctx = $derived<Ctx>({
    mode: P.mode,
    specs,
    base,
    hosts: [...new Set([...suggest.flatMap(hostsIn), ...specs.flatMap((s) => hostsIn(s.c)), ...seen])].map((v) => ({ v, d: seen.includes(v) ? 'ha salido en pantalla' : '' })),
  });
  const cmds = $derived(new Set(known(ctx).map((c) => c.v.toLowerCase())));
  const inked = $derived(paint(input, ctx, cmds));
  const gray = $derived(focused && !busy && !menu && caret === input.length ? ghost(input, hist, suggest, ctx) : '');

  // ---------- pantalla ----------
  function push(line: Line, cmd?: Out['cmd']) {
    out.push({ id: ++seq, line, cmd });
    if (out.length > 500) out.splice(0, out.length - 500);
    const found = hostsIn(line.map((s) => s[0]).join('')).filter((h) => !seen.includes(h));
    if (found.length) seen = [...found, ...seen].slice(0, 14);
    return out[out.length - 1];
  }
  async function scroll() {
    await tick();
    box?.scrollTo({ top: box.scrollHeight });
  }
  const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, RM ? 0 : ms));
  function wipe() {
    out = [];
    last = null;
    menu = null;
  }

  /** una orden suelta: la resuelve el laboratorio, o si no el intérprete común */
  function one(line: string, n: SimNet): RunResult {
    const pipe = P.mode === 'zsh' ? /^(.*\S)\s*\|\s*grep\s+((?:-\w+\s+)*)(["']?)(.+?)\3\s*$/.exec(line) : null;
    if (pipe) {
      const r = one(pipe[1], n);
      let hits = 0;
      const chunks = r.chunks.map((c) => ({ ...c, lines: grep(c.lines, pipe[4], pipe[2]) }));
      for (const c of chunks) hits += c.lines.length;
      return { ...r, chunks, ok: hits > 0 };
    }
    const w = line.trim().split(/\s+/)[0];
    if (P.mode === 'win' && w.toLowerCase() === 'cls') return { cmd: 'cls', args: [], chunks: [], ok: true, clear: true };
    let r = pre?.(line, n) ?? null;
    // clear, history, date… existen en cualquier Linux: si el laboratorio no las conoce, las resuelve el armazón
    if (!r || (!r.ok && P.mode === 'zsh' && SHELL_OWN.includes(w) && r.chunks.some((c) => c.lines.some((l) => l.some((s) => /no encontrada|not found/.test(s[0])))))) r = exec(line, n, hist);
    const inc = P.mode === 'ios' && r.ok ? /\|\s*inc?l?u?d?e?\s+(.+)$/.exec(line) : null;
    if (inc) {
      const chunks = r.chunks.map((c) => ({ ...c, lines: grep(c.lines, inc[1].trim()) }));
      if (chunks.some((c) => c.lines.length)) return { ...r, chunks };
    }
    return r;
  }

  export async function run(line: string) {
    if (busy) return;
    learn();
    const zsh = P.mode === 'zsh';
    const src = zsh && hist.length ? line.replace(/!!/g, hist[hist.length - 1]) : line;
    const row = push([[src]], { p: P.text, zsh, src: paint(src, ctx, cmds) });
    if (src.trim() && hist[hist.length - 1] !== src.trim()) {
      hist.push(src.trim());
      if (hist.length > 100) hist.shift();
    }
    hi = -1;
    input = '';
    caret = 0;
    menu = null;
    const parts = zsh ? chain(src) : [{ c: src, and: false }];
    if (!src.trim() || !parts.length) return scroll();
    busy = true;
    stop = false;
    const t0 = performance.now();
    let ok = true;
    for (const p of parts) {
      if (stop) break;
      if (p.and && !ok) continue;
      const r = one(p.c, net());
      if (r.clear) {
        wipe();
        onrun?.(r, p.c);
        continue;
      }
      for (const c of r.chunks) {
        if (c.wait) await pause(c.wait);
        if (stop) {
          push([['^C', 'mute']]);
          break;
        }
        for (const l of c.lines) push(l);
        await scroll();
      }
      ok = r.ok && !stop;
      const w = p.c.replace(/^sudo\s+/, '').split(/\s+/)[0];
      const near = zsh && !r.ok && !cmds.has(w.toLowerCase()) ? nearest(w, ctx) : null;
      if (near) push([['zsh: ¿querías decir ', 'mute'], [near, 'key'], ['?', 'mute']]);
      onrun?.(r, p.c);
    }
    const ms = performance.now() - t0;
    if (row.cmd) Object.assign(row.cmd, { ok, ms });
    last = out.length ? { ok, ms } : null;
    busy = false;
    learn();
    await scroll();
    field?.focus({ preventScroll: true });
  }

  // ---------- teclado ----------
  function sync() {
    if (!field) return;
    caret = field.selectionStart ?? input.length;
    sx = field.scrollLeft;
  }
  async function put(v: string, at = v.length) {
    input = v;
    await tick();
    field?.setSelectionRange(at, at);
    if (field && at === v.length) field.scrollLeft = field.scrollWidth;
    sync();
    if (menu) scrollMenu();
  }
  async function scrollMenu() {
    await tick();
    box?.querySelector('[data-comp] [aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  const seconds = (ms: number) => (ms / 1000).toLocaleString('es', { maximumFractionDigits: 1 }) + ' s';

  function openMenu(items: Cand[], from: number, hint = '', find = false) {
    menu = { items, sel: find && items.length ? 0 : -1, from, base: input, hint, find };
    scroll();
  }
  function finder() {
    const q = input.trim().toLowerCase();
    return [...new Set([...hist].reverse())].filter((h) => h.toLowerCase().includes(q)).slice(0, 30).map((v) => ({ v, d: '' }));
  }
  function take(i: number) {
    if (!menu) return;
    const it = menu.items[i];
    const v = menu.find ? it.v : menu.base.slice(0, menu.from) + it.v + ' ';
    menu = null;
    put(v);
    field?.focus({ preventScroll: true });
  }
  function move(d: number) {
    if (!menu?.items.length) return;
    const n = menu.items.length;
    menu.sel = menu.sel < 0 ? (d > 0 ? 0 : n - 1) : (menu.sel + d + n) % n;
    if (menu.find) scrollMenu();
    else put(menu.base.slice(0, menu.from) + menu.items[menu.sel].v);
  }
  function tab(back = false) {
    learn();
    if (menu) return move(back ? -1 : 1);
    const c = candidates(input, ctx);
    const cur = input.slice(c.from);
    if (c.items.length === 1) return void put(input.slice(0, c.from) + c.items[0].v + ' ');
    if (c.items.length) {
      const lcp = common(c.items.map((x) => x.v));
      if (lcp.length > cur.length) input = input.slice(0, c.from) + lcp;
      openMenu(c.items, c.from, c.hint);
      put(input);
    } else if (gray) put(input + gray);
    else if (c.hint) openMenu([], c.from, c.hint);
  }
  function typed() {
    sync();
    hi = -1;
    leave = false;
    if (!menu) return;
    if (menu.find) return openMenu(finder(), 0, '', true);
    const c = candidates(input, ctx);
    if (!c.items.length || /\s$/.test(input) || !input) menu = null;
    else openMenu(c.items, c.from);
  }
  function older() {
    if (hi < 0) upBase = input;
    let k = hi < 0 ? hist.length : hi;
    while (--k >= 0) if (hist[k].startsWith(upBase) && hist[k] !== input) break;
    if (k >= 0) (hi = k), put(hist[k]);
  }
  function newer() {
    if (hi < 0) return;
    let k = hi;
    while (++k < hist.length) if (hist[k].startsWith(upBase) && hist[k] !== input) break;
    if (k < hist.length) (hi = k), put(hist[k]);
    else (hi = -1), put(upBase);
  }
  function cut() {
    if (busy) stop = true;
    else {
      push([[input + '^C']], { p: P.text, zsh: P.mode === 'zsh', src: [...paint(input, ctx, cmds), ['^C', '']] });
      menu = null;
      put('');
      scroll();
    }
  }
  const atEnd = () => field?.selectionStart === input.length && field?.selectionEnd === input.length;

  function key(e: KeyboardEvent) {
    const k = e.key;
    const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
    const eat = (f: () => void) => {
      e.preventDefault();
      f();
    };
    requestAnimationFrame(sync);
    if (ctrl && k === 'c') {
      if (field && field.selectionStart !== field.selectionEnd) return;
      if (getSelection()?.toString()) return;
      return eat(cut);
    }
    if (busy) return;
    if (k === 'Tab') {
      // Esc y luego Tab sale de la terminal: el teclado nunca se queda encerrado
      if (leave || (e.shiftKey && !menu)) return;
      return eat(() => tab(e.shiftKey));
    }
    if (k === 'Escape') {
      if (menu) {
        const b = menu;
        e.stopPropagation();
        return eat(() => ((menu = null), b.find ? undefined : put(b.base)));
      }
      if (big) return eat(() => (big = false));
      leave = true;
      return;
    }
    if (k === 'Enter') return eat(() => (menu && menu.sel >= 0 ? take(menu.sel) : run(input)));
    if (k === 'ArrowUp') return eat(() => (menu ? move(-1) : older()));
    if (k === 'ArrowDown') return eat(() => (menu ? move(1) : newer()));
    if ((k === 'ArrowRight' || k === 'End' || (ctrl && k === 'e')) && gray && atEnd()) return eat(() => put(input + (e.ctrlKey && k === 'ArrowRight' ? /^\s*\S+/.exec(gray)![0] : gray)));
    if (k === '?' && P.mode === 'ios' && atEnd()) {
      learn();
      if (!input.trim()) return eat(() => run('?'));
      const c = candidates(input, ctx);
      if (c.items.length || c.hint) return eat(() => openMenu(c.items, c.from, c.hint));
    }
    if (e.altKey && k === '.') return eat(() => put(input + (hist[hist.length - 1]?.split(' ').pop() ?? '')));
    if (!ctrl) return;
    const at = field?.selectionStart ?? input.length;
    if (k === 'l') eat(wipe);
    else if (k === 'r') eat(() => (menu?.find ? move(1) : openMenu(finder(), 0, '', true)));
    else if (k === 'a') eat(() => put(input, 0));
    else if (k === 'e') eat(() => put(input));
    else if (k === 'u') eat(() => put(input.slice(at), 0));
    else if (k === 'k') eat(() => put(input.slice(0, at)));
  }
  const hold = (e: Event) => e.preventDefault();
  const KEYS: [string, string, () => void][] = [
    ['Tab', 'Completar', () => tab()],
    ['↑', 'Orden anterior', () => (menu ? move(-1) : older())],
    ['↓', 'Orden siguiente', () => (menu ? move(1) : newer())],
    ['→', 'Aceptar la sugerencia', () => gray && put(input + gray)],
    ['Ctrl+C', 'Cortar', cut],
  ];

  function size(d: number) {
    TP.fs = FS[Math.min(FS.length - 1, Math.max(0, FS.indexOf(TP.fs) + d))];
    savePrefs();
  }
  function theme() {
    TP.th = TP.th === 'noche' ? 'papel' : 'noche';
    savePrefs();
  }
  function focusField(e: MouseEvent) {
    if (getSelection()?.toString()) return;
    if ((e.target as HTMLElement).closest('button')) return;
    field?.focus({ preventScroll: true });
  }

  // color de cada trozo de salida según su tono
  const TONE: Record<string, string> = {
    key: 'text-term-key',
    val: 'text-term-val',
    hl: 'text-term-hl font-semibold',
    ok: 'text-term-ok',
    err: 'text-term-err',
    warn: 'text-term-warn',
    mute: 'text-term-mute',
    prompt: 'text-term-prompt',
    hit: 'text-term-err font-bold underline underline-offset-4',
  };
  const INK: Record<Tone, string> = { cmd: 'text-term-ok', bad: 'text-term-err underline decoration-dotted underline-offset-4', opt: 'text-term-key', str: 'text-term-val', val: 'text-term-val', path: 'text-term-key underline underline-offset-4', op: 'text-term-prompt', '': '' };
  const tb = 'grid h-7 min-w-7 cursor-pointer place-items-center rounded-md border-0 bg-transparent px-1 font-display text-[13px] font-bold text-ink-2 hover:bg-paper-3 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40';
  const ic = { class: 'w-4', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
</script>

{#snippet ink(l: [string, Tone][])}{#each l as [t, c]}<span class={INK[c]}>{t}</span>{/each}{/snippet}

<div
  class={['flex min-w-0 flex-[1_0_auto] flex-col overflow-hidden rounded-xl border-[1.5px] border-ink bg-sheet-2 shadow-sheet', big && 'fixed inset-2 z-50 shadow-sheet-lg']}
  data-term data-term-theme={TP.th}>
  <div class="flex items-center gap-1 border-b-[1.5px] border-ink bg-paper-2 py-1 pr-1.5 pl-3 max-sm:flex-wrap">
    <svg {...ic} aria-hidden="true" class="w-4.5 flex-none text-ink"><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M7 9l3 3-3 3M13 15h4" /></svg>
    <b class="min-w-0 truncate pl-1 font-display text-[14.5px] text-ink">{label}</b>
    <span class="ml-1 flex-none rounded-full border border-line-2 bg-sheet px-2 font-mono text-[11.5px] leading-[1.6] text-ink-2">{SHELL[P.mode]}</span>
    <span class="ml-auto flex flex-none items-center">
      <button class={tb} onclick={() => size(-1)} disabled={TP.fs === FS[0]} title="Letra más pequeña" aria-label="Letra más pequeña" data-term-minus>A−</button>
      <button class={[tb, 'text-[16px]']} onclick={() => size(1)} disabled={TP.fs === FS[FS.length - 1]} title="Letra más grande" aria-label="Letra más grande" data-term-plus>A+</button>
      <button class={tb} onclick={theme} title={TP.th === 'noche' ? 'Fondo de papel' : 'Fondo oscuro'} aria-label={TP.th === 'noche' ? 'Cambiar a fondo de papel' : 'Cambiar a fondo oscuro'} data-term-look>
        {#if TP.th === 'noche'}<svg {...ic} aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></svg>{:else}<svg {...ic} aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></svg>{/if}
      </button>
      <button class={tb} onclick={wipe} title="Limpiar la pantalla (Ctrl+L)" aria-label="Limpiar la pantalla" data-term-wipe><svg {...ic} aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg></button>
      <button class={tb} onclick={() => { big = !big; scroll(); field?.focus({ preventScroll: true }); }} aria-pressed={big} title={big ? 'Volver a su sitio (Esc)' : 'Pantalla completa'} aria-label={big ? 'Volver a su sitio' : 'Pantalla completa'} data-term-big>
        <svg {...ic} aria-hidden="true">{#if big}<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />{:else}<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />{/if}</svg>
      </button>
    </span>
  </div>

  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="screen min-h-0 cursor-text overflow-auto overscroll-contain bg-term-bg px-4 pt-3 pb-5 font-mono leading-[1.6] text-term-ink selection:bg-term-sel" bind:this={box} style:font-size={TP.fs + 'px'} style:flex={`1 1 calc(${rows} * 1.6em)`} onclick={focusField}>
    <div role="log" aria-live="polite" aria-label="Salida del terminal">
      {#if !out.length}
        <p class="mt-0 mb-2 max-w-[70ch] font-body text-term-mute">{hello}</p>
        <p class="mt-0 mb-3 flex flex-wrap gap-x-4 gap-y-1 font-body text-[0.92em] text-term-mute pointer-coarse:hidden">
          {#each P.mode === 'ios' ? [['Tab', 'completa'], ['?', 'qué puede ir aquí'], ['↑', 'lo anterior']] : [['Tab', 'completa'], ['→', 'acepta lo gris'], ['↑', 'lo anterior'], ['Ctrl+R', 'busca en lo escrito']] as [k, d]}
            <span><kbd class="rounded border border-term-mute bg-transparent px-1.5 text-[0.9em] text-term-ink {k.length > 1 ? 'font-mono' : 'font-[system-ui] font-bold'}">{k}</kbd> {d}</span>
          {/each}
        </p>
      {/if}
      {#each out as o (o.id)}
        {#if o.cmd}
          <div class="mt-2 flex items-baseline gap-3" data-ran>
            <span class="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere"><span class={['select-none', o.cmd.zsh ? (o.cmd.ok === false ? 'text-term-err' : 'text-term-hl') : TONE.prompt]}>{o.cmd.p}{o.cmd.zsh || P.mode === 'ios' ? ' ' : ''}</span>{@render ink(o.cmd.src)}</span>
            {#if o.cmd.zsh && o.cmd.ms != null && (o.cmd.ms > 900 || o.cmd.ok === false)}<span class="flex-none text-[0.85em] text-term-mute select-none">{o.cmd.ms > 900 ? seconds(o.cmd.ms) : ''}{#if o.cmd.ok === false}<span class="ml-2 text-term-err" title="La orden ha fallado">✕</span>{/if}</span>{/if}
          </div>
        {:else}
          <div class="min-h-[1.6em] whitespace-pre-wrap wrap-anywhere [tab-size:8]">{#each o.line as [t, c]}<span class={c ? TONE[c] : undefined}>{t}</span>{/each}</div>
        {/if}
      {/each}
    </div>

    <div class={['mt-2', busy && 'opacity-0']}>
      {#if P.mode === 'zsh'}
        <div class="mb-0.5 flex items-center text-[0.9em] leading-[1.7] font-semibold select-none" aria-hidden="true">
          <span class={['seg rounded-l-md pr-4 pl-2.5', P.user === 'root' ? 'bg-term-root' : 'bg-term-seg', 'text-term-on']}>{P.user}@{P.host}</span>
          <span class="seg seg2 -ml-2 bg-term-seg2 pr-4 pl-4 text-term-on2">{P.dir}</span>
          {#if last}<span class={['ml-auto pl-3 font-normal', last.ok ? 'text-term-ok' : 'text-term-err']}>{last.ok ? '✓' : '✕'}{last.ms > 900 ? ' ' + seconds(last.ms) : ''}</span>{/if}
        </div>
      {/if}
      <label class="flex items-start">
        <span class={['flex-none whitespace-pre select-none', P.mode !== 'zsh' ? TONE.prompt : last && !last.ok ? 'text-term-err' : 'text-term-hl']}>{menu?.find ? 'buscar: ' : P.text + (P.mode === 'win' ? '' : ' ')}</span>
        <span class="relative block h-[1.6em] min-w-0 flex-1">
          <span class="pointer-events-none absolute inset-0 block overflow-hidden whitespace-pre" aria-hidden="true">
            <span class="relative block" style:transform={sx ? `translateX(${-sx}px)` : undefined} data-inked>{@render ink(inked)}<span class="text-term-mute" data-ghost>{gray}</span><span class={['caret absolute top-[0.15em] h-[1.3em] w-[1ch]', focused ? 'on' : 'off']} style:left={caret + 'ch'}></span></span>
          </span>
          <input
            class="absolute inset-0 m-0 h-full w-full border-0 bg-transparent p-0 text-transparent caret-transparent outline-none [font:inherit] [font-variant-ligatures:none]"
            bind:this={field} bind:value={input} onkeydown={key} oninput={typed} onselect={sync} onclick={sync} onscroll={sync} onfocus={() => ((focused = true), learn(), sync())} onblur={() => ((focused = false), (leave = false))}
            readonly={busy} spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" role="combobox" aria-autocomplete="both" aria-expanded={!!menu} aria-controls="{uid}-m" aria-label="Orden. Tab completa; Esc y luego Tab sale." data-term-input />
        </span>
      </label>
      {#if menu}
        <div class="mt-1 max-h-[14.5em] overflow-auto overscroll-contain rounded-lg border border-term-line bg-term-bar p-1" id="{uid}-m" role="listbox" aria-label={menu.find ? 'Historial' : 'Lo que puede ir aquí'} data-comp>
          {#each menu.items as it, i (it.v)}
            <button type="button" role="option" aria-selected={menu.sel === i} tabindex="-1" class="flex w-full cursor-pointer items-baseline gap-4 rounded border-0 bg-transparent px-2 py-0 text-left text-term-ink [font:inherit] hover:bg-term-sel aria-selected:bg-term-hl aria-selected:text-term-bg" onpointerdown={hold} onclick={() => take(i)}>
              <span class={[menu.find ? 'whitespace-pre-wrap wrap-anywhere' : 'min-w-[14ch] flex-none max-w-[60%] wrap-anywhere']}>{it.v}</span><span class={['min-w-0 truncate font-body text-[0.95em]', menu.sel === i ? '' : 'text-term-mute']}>{it.d}</span>
            </button>
          {/each}
          {#if !menu.items.length}<p class="m-0 px-2 font-body text-term-mute">{menu.find ? 'Nada en el historial con ese texto.' : `Aquí va ${menu.hint}: lo pones tú.`}</p>{:else if menu.hint}<p class="m-0 border-t border-term-line px-2 pt-1 font-body text-[0.95em] text-term-mute">También puede ir {menu.hint}, y lo pones tú.</p>{/if}
        </div>
      {/if}
    </div>
  </div>

  <div class="hidden gap-1 border-t border-line bg-paper-2 px-2 py-1.5 pointer-coarse:flex" role="group" aria-label="Teclas">
    {#each KEYS as [t, d, f]}<button class="min-h-9 flex-1 cursor-pointer rounded-md border border-line-2 bg-sheet px-2 text-[13px] text-ink {t.length > 1 ? 'font-mono' : 'font-[system-ui] font-bold'}" onpointerdown={hold} onclick={f} aria-label={d}>{t}</button>{/each}
  </div>
  {#if suggest.length}
    <div class="sug flex flex-wrap gap-1.5 border-t-[1.5px] border-ink bg-sheet-2 px-3 py-2.5" aria-label="Órdenes sugeridas">
      {#each suggest as s}
        <button class="cursor-pointer rounded-md border border-line-2 bg-sheet px-2 py-1 text-[12.5px] text-ink enabled:hover:border-acc enabled:hover:text-acc-d disabled:cursor-not-allowed disabled:border-dashed disabled:text-mute" disabled={busy} onclick={() => run(s)} data-cmd={s}><code class="bg-transparent p-0 text-inherit">{s}</code></button>
      {/each}
    </div>
  {/if}
</div>

<style>
  /* las puntas de flecha del indicador, como en powerlevel10k pero sin pedir una fuente especial */
  .seg { clip-path: polygon(0 0, calc(100% - 0.55em) 0, 100% 50%, calc(100% - 0.55em) 100%, 0 100%); }
  .seg2 { clip-path: polygon(0 0, calc(100% - 0.55em) 0, 100% 50%, calc(100% - 0.55em) 100%, 0 100%, 0.55em 50%); }
  .screen { font-variant-ligatures: none; }
  .caret.on { background: var(--term-ink); opacity: 0.6; animation: caret 1.1s steps(1) infinite; }
  .caret.off { outline: 1px solid var(--term-mute); outline-offset: -1px; }
  @keyframes caret { 50% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .caret.on { animation: none; } }
</style>
