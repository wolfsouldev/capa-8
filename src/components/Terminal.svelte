<script lang="ts">
  // Terminal Linux simulado: historial con ↑ ↓, Tab para completar, Ctrl+L limpia, Ctrl+C corta.
  import { tick } from 'svelte';
  import { exec, complete, type Line, type RunResult } from '../engine/term/shell';
  import type { SimNet } from '../engine/term/net';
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
    rows?: number;
    label?: string;
    /** indicador de Windows (C:\Users\alumno>) en vez del de Linux */
    win?: boolean;
    /** indicador propio (p. ej. la CLI de un switch: «SW#»); se lee en cada orden */
    prompt?: () => string;
  }
  let { net, suggest = [], pre, onrun, hello = 'Escribe help para ver las órdenes. Pulsa una sugerencia para probarla.', rows = 16, label = 'Terminal', win = false, prompt }: Props = $props();

  type Out = { id: number; line: Line; cmd?: boolean };
  let out = $state<Out[]>([]);
  let input = $state('');
  let busy = $state(false);
  let hist = $state<string[]>([]);
  let hi = -1;
  let seq = 0;
  let stop = false;
  let box: HTMLDivElement | undefined = $state();
  let field: HTMLInputElement | undefined = $state();

  const host = $derived.by(() => {
    try {
      const n = net();
      return { user: n.s.user, name: n.s.hostname };
    } catch {
      return { user: 'alumno', name: 'pc' };
    }
  });

  function push(line: Line, cmd = false) {
    out.push({ id: ++seq, line, cmd });
    if (out.length > 400) out.splice(0, out.length - 400);
  }
  async function scroll() {
    await tick();
    box?.scrollTo({ top: box.scrollHeight });
  }
  const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, RM ? 0 : ms));

  export async function run(line: string) {
    if (busy) return;
    const n = net();
    push(prompt ? [[prompt() + ' ', 'prompt'], [line]] : win ? [[`C:\\Users\\${host.user}>`, 'prompt'], [line]] : [[`${host.user}@${host.name}`, 'prompt'], [':~$ ', 'mute'], [line]], true);
    if (line.trim()) {
      hist.push(line.trim());
      if (hist.length > 60) hist.shift();
    }
    hi = -1;
    input = '';
    const r = pre?.(line, n) ?? exec(line, n, hist);
    if (r.clear) {
      out = [];
      onrun?.(r, line);
      return;
    }
    busy = true;
    stop = false;
    for (const c of r.chunks) {
      if (c.wait) await pause(c.wait);
      if (stop) {
        push([['^C', 'mute']]);
        break;
      }
      for (const l of c.lines) push(l);
      await scroll();
    }
    busy = false;
    onrun?.(r, line);
    await scroll();
    field?.focus({ preventScroll: true });
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      run(input);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!hist.length) return;
      hi = hi < 0 ? hist.length - 1 : Math.max(0, hi - 1);
      input = hist[hi];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hi < 0) return;
      hi = hi + 1;
      if (hi >= hist.length) {
        hi = -1;
        input = '';
      } else input = hist[hi];
    } else if (e.key === 'Tab') {
      e.preventDefault();
      input = complete(input);
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      out = [];
    } else if (e.key === 'c' && e.ctrlKey && busy) {
      e.preventDefault();
      stop = true;
    }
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
  };
  function focusField(e: MouseEvent) {
    if (getSelection()?.toString()) return;
    if ((e.target as HTMLElement).closest('button')) return;
    field?.focus({ preventScroll: true });
  }
</script>

<div class="flex min-w-0 flex-col overflow-hidden rounded-xl border border-hw-side bg-term-bg text-term-ink shadow-sheet selection:bg-term-sel" data-term>
  <!-- «bar» también es la barra de progreso global (8px de alto, redondeada, overflow oculto): la cabecera siempre se ha visto así de estrecha -->
  <div class="bar flex items-center gap-3 bg-term-bar px-3 py-2 font-body text-[13px]">
    <span class="font-bold text-term-ink">{label}</span>
    <span class="min-w-0 flex-1 truncate font-mono text-[12px] text-term-mute">{host.user}@{host.name}</span>
    <button class="cursor-pointer rounded-md border border-hw-edge bg-transparent px-2 py-0.5 text-[12px] text-term-mute hover:border-term-mute hover:text-term-ink" onclick={() => (out = [])} title="Limpiar la pantalla (Ctrl+L)">Limpiar</button>
  </div>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="h-[calc(var(--rows)*1.55em+28px)] flex-1 cursor-text overflow-auto overscroll-contain px-4 pt-3 pb-4 font-mono text-[13px] leading-[1.55]" bind:this={box} style:--rows={rows} onclick={focusField} role="log" aria-live="polite" aria-label="Salida del terminal">
    {#if !out.length}<p class="mb-2 font-body text-[13.5px] text-term-mute">{hello}</p>{/if}
    {#each out as o (o.id)}
      <div class={['min-h-[1.55em] whitespace-pre-wrap wrap-anywhere [tab-size:8]', o.cmd && 'mt-1']}>{#each o.line as [t, c]}<span class={c ? TONE[c] : undefined}>{t}</span>{/each}</div>
    {/each}
    <label class="group flex items-baseline gap-2">
      <span class="whitespace-nowrap group-focus-within:underline group-focus-within:decoration-term-hl group-focus-within:underline-offset-4">{#if prompt}<span class={TONE.prompt}>{prompt()}</span>{:else if win}<span class={TONE.prompt}>{`C:\\Users\\${host.user}>`}</span>{:else}<span class={TONE.prompt}>{host.user}@{host.name}</span><span class={TONE.mute}>:~$</span>{/if}</span>
      <input
        class="min-w-0 flex-1 border-0 bg-transparent p-0 text-term-ink caret-term-hl outline-none [font:inherit] disabled:text-term-mute"
        bind:this={field} bind:value={input} onkeydown={key} disabled={busy} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Orden" data-term-input />
    </label>
  </div>
  {#if suggest.length}
    <div class="sug flex flex-wrap gap-2 border-t border-term-bar px-3 pt-2 pb-3" aria-label="Órdenes sugeridas">
      {#each suggest as s}
        <button class="cursor-pointer rounded-md border border-hw-edge bg-term-bar px-2 py-1 text-[12.5px] text-term-ink enabled:hover:border-term-key enabled:hover:text-term-key disabled:cursor-not-allowed disabled:border-dashed disabled:text-term-mute" disabled={busy} onclick={() => run(s)} data-cmd={s}><code class="bg-transparent p-0 text-inherit">{s}</code></button>
      {/each}
    </div>
  {/if}
</div>

