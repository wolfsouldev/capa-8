<script lang="ts">
  import { compose, edit, G, gev } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { parse, PROJ } from '../../engine/dkyml';
  const r = $derived(parse(G.S.yml));
  const n = $derived(G.S.yml.split('\n').length);
  function go(on: boolean) {
    const x = compose(on);
    if (!on) toast('Contenedores y redes del proyecto, quitados.', 'g');
    else if (x.ok) toast('Todo en marcha. Míralo en el mapa.', 'g');
    else toast('why' in x && x.why ? x.why : 'Hay un error en el archivo.', 'e');
  }
  /** el tabulador mete dos espacios: YAML no admite tabuladores */
  function tab(e: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey) return;
    e.preventDefault();
    e.currentTarget.setRangeText('  ', e.currentTarget.selectionStart, e.currentTarget.selectionEnd, 'end');
    write(e.currentTarget.value);
  }
  const write = (v: string) => { edit((S) => void (S.yml = v)); gev.add('yml'); };
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <div class="flex flex-wrap gap-2 items-center justify-between">
    <h3 class="m-0 font-mono text-[15px]">~/{PROJ}/compose.yaml</h3>
    <div class="flex flex-wrap gap-2"><button class="btn sm whitespace-nowrap" onclick={() => go(true)} disabled={!r.doc || G.busy} data-up>docker compose up -d</button><button class="btn sm ghost whitespace-nowrap" onclick={() => go(false)} disabled={G.busy} data-down>down</button></div>
  </div>
  <textarea class="w-full min-w-0 rounded-xl border-2 border-line-2 bg-code-bg text-code-ink font-mono text-[14px] leading-[1.55] p-3 resize-y whitespace-pre overflow-x-auto" rows={Math.min(30, Math.max(12, n + 1))} value={G.S.yml} oninput={(e) => write(e.currentTarget.value)} onkeydown={tab} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="compose.yaml. El tabulador escribe dos espacios; usa Mayúsculas y tabulador para salir" data-yml></textarea>
  {#if r.err}<p class="m-0 rounded-lg border-l-4 border-l-bad bg-bad-t text-bad-ink py-1.5 px-3 text-[14px]" data-yml-err>{r.err}</p>
  {:else if r.doc}<p class="m-0 rounded-lg border-l-4 border-l-ok bg-ok-t text-ok-ink py-1.5 px-3 text-[14px]" data-yml-ok>Se entiende: {r.doc.svcs.map((s) => s.id).join(', ')}. {r.doc.nets.length ? `Redes: ${r.doc.nets.map((x) => x.id).join(', ')}.` : ''} Lo que cambies no pasa hasta que hagas «up».</p>{/if}
  {#if G.out.length}<pre class="m-0 rounded-lg bg-code-bg text-code-ink p-3 text-[13px] leading-[1.6] whitespace-pre-wrap [overflow-wrap:anywhere]" data-out>{#each G.out as [t, k], i (i)}<span class={['block', k === 'err' ? 'text-bad-line' : 'text-led']}>{t}</span>{/each}</pre>{/if}
</div>
