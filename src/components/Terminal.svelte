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
