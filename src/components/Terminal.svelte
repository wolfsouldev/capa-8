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
  }
  let { net, suggest = [], pre, onrun, hello = 'Escribe help para ver las órdenes. Pulsa una sugerencia para probarla.', rows = 16, label = 'Terminal' }: Props = $props();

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
    push([[`${host.user}@${host.name}`, 'prompt'], [':~$ ', 'mute'], [line]], true);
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

<div class="term" data-term>
  <div class="bar">
    <span class="tt">{label}</span>
    <span class="who">{host.user}@{host.name}</span>
    <button class="clr" onclick={() => (out = [])} title="Limpiar la pantalla (Ctrl+L)">Limpiar</button>
  </div>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scr" bind:this={box} style:--rows={rows} onclick={focusField} role="log" aria-live="polite" aria-label="Salida del terminal">
    {#if !out.length}<p class="hello">{hello}</p>{/if}
    {#each out as o (o.id)}
      <div class="ln" class:cmd={o.cmd}>{#each o.line as [t, c]}<span class={c ? 'c-' + c : ''}>{t}</span>{/each}</div>
    {/each}
    <label class="in">
      <span class="ps"><span class="c-prompt">{host.user}@{host.name}</span><span class="c-mute">:~$</span></span>
      <input bind:this={field} bind:value={input} onkeydown={key} disabled={busy} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Orden" data-term-input />
    </label>
  </div>
  {#if suggest.length}
    <div class="sug" aria-label="Órdenes sugeridas">
      {#each suggest as s}
        <button disabled={busy} onclick={() => run(s)} data-cmd={s}><code>{s}</code></button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .term { background: var(--term-bg); color: var(--term-ink); border-radius: 12px; overflow: hidden; border: 1px solid var(--hw-side); box-shadow: var(--shadow); min-width: 0; display: flex; flex-direction: column; }
  .bar { display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: var(--term-bar); font-family: var(--fb); font-size: 13px; }
  .tt { font-weight: 700; color: var(--term-ink); }
  .who { font-family: var(--fm); color: var(--term-mute); font-size: 12px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .clr { background: none; border: 1px solid var(--hw-edge); color: var(--term-mute); border-radius: 6px; padding: 2px 8px; font: inherit; font-size: 12px; cursor: pointer; }
  .clr:hover { color: var(--term-ink); border-color: var(--term-mute); }
  .scr { font-family: var(--fm); font-size: 13px; line-height: 1.55; padding: 12px 16px 16px; height: calc(var(--rows) * 1.55em + 28px); overflow: auto; cursor: text; overscroll-behavior: contain; flex: 1; }
  .hello { color: var(--term-mute); margin: 0 0 8px; font-family: var(--fb); font-size: 13.5px; }
  .ln { white-space: pre-wrap; overflow-wrap: anywhere; min-height: 1.55em; tab-size: 8; }
  .ln.cmd { margin-top: 4px; }
  .in { display: flex; gap: 8px; align-items: baseline; }
  .ps { white-space: nowrap; }
  input { flex: 1; min-width: 0; background: none; border: 0; color: var(--term-ink); font: inherit; padding: 0; caret-color: var(--term-hl); outline: none; }
  input:disabled { color: var(--term-mute); }
  .in:focus-within .ps { text-decoration: underline; text-decoration-color: var(--term-hl); text-underline-offset: 4px; }
  .c-key { color: var(--term-key); }
  .c-val { color: var(--term-val); }
  .c-hl { color: var(--term-hl); font-weight: 600; }
  .c-ok { color: var(--term-ok); }
  .c-err { color: var(--term-err); }
  .c-warn { color: var(--term-warn); }
  .c-mute { color: var(--term-mute); }
  .c-prompt { color: var(--term-prompt); }
  .sug { display: flex; flex-wrap: wrap; gap: 8px; padding: 8px 12px 12px; border-top: 1px solid var(--term-bar); }
  .sug button { background: var(--term-bar); border: 1px solid var(--hw-edge); color: var(--term-ink); border-radius: 6px; padding: 4px 8px; cursor: pointer; font-size: 12.5px; }
  .sug button:hover:not(:disabled) { border-color: var(--term-key); color: var(--term-key); }
  .sug button:disabled { cursor: not-allowed; color: var(--term-mute); border-style: dashed; }
  .sug code { font-family: var(--fm); background: none; padding: 0; color: inherit; }
  ::selection { background: var(--term-sel); }
</style>
