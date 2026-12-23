<script lang="ts">
  // Elegir origen o destino de una regla: cualquiera, la red o la IP de una interfaz, el propio firewall,
  // un alias o una IP o red escrita a mano; con «no» delante para decir «todo menos esto».
  import { G } from './store.svelte';
  import { IFS, ADDR_NAME } from '../../engine/fw';

  let { value = $bindable(), label, name }: { value: string; label: string; name: string } = $props();
  const opts = $derived(['any', ...IFS.flatMap((f) => [`net:${f.id}`, `addr:${f.id}`]), 'fw', ...G.S.cfg.aliases.filter((a) => a.type !== 'port').map((a) => a.name)]);
  const neg = $derived(value.startsWith('!'));
  const base = $derived(value.replace(/^!/, ''));
  let custom = $state(false);
  const sel = $derived(!custom && opts.includes(base) ? base : '__otra');
  function pick(v: string) {
    custom = v === '__otra';
    value = (neg ? '!' : '') + (custom ? '' : v);
  }
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-[10.5em]';
</script>

<div class="grid gap-0.5 text-[13px] text-mute">
  <span>{label}</span>
  <div class="flex gap-1.5 items-center flex-wrap">
    <label class="inline-flex gap-1 items-center text-[13.5px] text-ink cursor-pointer" title="Todo menos esto"><input type="checkbox" checked={neg} onchange={(e) => (value = (e.currentTarget.checked ? '!' : '') + base)} data-r-not={name} /> no</label>
    <select class="appearance-auto text-[14px] text-ink" value={sel} onchange={(e) => pick(e.currentTarget.value)} data-r-sel={name}>
      {#each opts as o (o)}<option value={o}>{ADDR_NAME(o)}</option>{/each}
      <option value="__otra">otra (IP o red)…</option>
    </select>
    {#if sel === '__otra'}
      <input class={IN} value={base} placeholder="10.34.0.0/16" oninput={(e) => (value = (neg ? '!' : '') + e.currentTarget.value.trim())} data-r-txt={name} />
    {/if}
  </div>
</div>
