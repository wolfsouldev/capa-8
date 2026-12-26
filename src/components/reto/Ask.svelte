<script lang="ts">
  // Una pregunta sin corregir: se puede cambiar la respuesta hasta que termine el reto.
  import type { QuizQ } from '../../modules/types';
  import type { Ans, Tip } from '../../engine/reto';
  let { q, ans, start, tip = null, onans }: { q: QuizQ; ans: Ans; start: number[]; tip?: Tip | null; onans: (a: Ans) => void } = $props();

  const order = $derived((ans as number[] | null) ?? start);
  const isOn = (j: number) => (q.kind === 'many' ? !!(ans as number[] | null)?.includes(j) : ans === j);
  function choose(j: number) {
    if (q.kind !== 'many') return onans(j);
    const a = (ans as number[] | null) ?? [];
    const b = a.includes(j) ? a.filter((x) => x !== j) : [...a, j];
    onans(b.length ? b : null);
  }
  /** elegir con el teclado: la opción número j, si existe y no está descartada */
  export function pick(j: number) {
    if (q.kind === 'order' || j >= q.opts.length || tip?.off.includes(j)) return false;
    choose(j);
    return true;
  }
  function shift(pos: number, d: number) {
    const a = order.slice();
    [a[pos], a[pos + d]] = [a[pos + d], a[pos]];
    onans(a);
  }
  const arrow = 'grid size-10 cursor-pointer place-items-center rounded-lg border border-line-2 bg-sheet font-bold enabled:hover:border-ink disabled:cursor-default disabled:opacity-40';
</script>

<h2 class="mt-0 mb-4 text-[clamp(22px,2.4vw,28px)] leading-[1.3] outline-none" tabindex="-1" data-q-title>{@html q.q}</h2>
{#if q.fig}<div class="mb-4">{@html q.fig}</div>{/if}
{#if q.kind === 'order'}
  <p class="-mt-2 text-[15px] text-mute">Ordena de arriba abajo con las flechas.</p>
  <ol class="m-0 grid list-none gap-2 p-0">
    {#each order as o, pos (o)}
      <li class="flex items-center gap-3 rounded-[10px] border-[1.5px] border-line-2 bg-sheet px-3 py-2 text-[17px]">
        <span class="grid size-7 flex-none place-items-center rounded-full bg-paper-2 font-display text-[14px] font-extrabold">{pos + 1}</span>
        <span class="flex-1">{q.opts[o]}</span>
        <button class={arrow} aria-label="Subir: {q.opts[o]}" onclick={() => shift(pos, -1)} disabled={pos === 0}>↑</button>
        <button class={arrow} aria-label="Bajar: {q.opts[o]}" onclick={() => shift(pos, 1)} disabled={pos === order.length - 1}>↓</button>
      </li>
    {/each}
  </ol>
{:else}
  {#if q.kind === 'many'}<p class="-mt-2 text-[15px] text-mute">Marca todas las correctas.</p>{/if}
  <div class="grid gap-2">
    {#each q.opts as o, j}
      {@const on = isOn(j)}
      {@const off = !!tip?.off.includes(j)}
      <button
        class={['flex cursor-pointer items-center gap-3 rounded-[10px] border-[1.5px] px-4 py-3 text-left text-[17px] text-ink disabled:cursor-default', off ? 'border-dashed border-line-2 bg-transparent text-mute line-through' : on ? 'border-ink bg-key-t shadow-[0_2px_0_var(--ink)]' : 'border-line-2 bg-sheet hover:border-ink']}
        aria-pressed={on}
        disabled={off}
        onclick={() => choose(j)}
        data-opt={j}
      >
        <span class={['grid size-7 flex-none place-items-center font-display text-[14px] font-extrabold', q.kind === 'many' ? 'rounded-md border-[1.5px] border-ink-2' : 'rounded-full', on ? 'bg-ink text-paper' : q.kind === 'many' ? 'bg-sheet' : 'bg-paper-2']}>{q.kind === 'many' ? (on ? '✓' : '') : String.fromCharCode(65 + j)}</span>
        <span>{o}</span>
      </button>
    {/each}
  </div>
{/if}
