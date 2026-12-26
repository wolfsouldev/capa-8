<script lang="ts">
  import { G, gev, edit } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { boot, kindFr } from './run.svelte';
  import { APNAME, CLI, link, reads, type CliId, type Frame } from '../../engine/wlan';
  const S = $derived(G.S);
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0';
  const H3 = 'm-0 font-display text-[16px]';
  const TH = 'text-left font-semibold text-[13px] text-mute py-1 px-2 border-b border-line-2';
  const TD = 'py-1.5 px-2 border-b border-line';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const list = $derived(S.cap.slice(-16).reverse());
  const f = $derived(S.cap.find((x) => x.n === G.fr));
  const R = $derived(f ? reads(S, f) : null);
  let who = $state<CliId>('alu');
  const ends = (x: Frame) => (x.up ? [CLI[x.who].short, APNAME[x.ap]] : [APNAME[x.ap], CLI[x.who].short]);
  function open(x: Frame) {
    G.fr = x.n;
    const r = reads(S, x).ok ? 1 : 0;
    for (const e of ['air', `air-${kindFr(x)}`, `air-${kindFr(x)}-${r}`]) gev.add(e);
  }
  const seen = (x: Frame) => (reads(S, x).ok ? (x.txt ?? x.t) : 'cifrado');
  const secret = (x: Frame) => reads(S, x).ok && !!x.txt && /clave|\/ /.test(x.txt);
  const noise = (n: number) => Array.from({ length: 34 }, (_, i) => (((n * 7919 + i * i * 104729 + i * 31) >>> 3) & 255).toString(16).padStart(2, '0')).join(' ');
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <h3 class={H3}>Lo que oye alguien sentado en el vestíbulo</h3>
    {#if list.length}
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead><tr><th class={TH}>De</th><th class={TH}>Para</th><th class={[TH, 'max-sm:hidden']}>Qué es</th><th class={TH}>Lo que lee</th></tr></thead>
          <tbody>
            {#each list as x (x.n)}
              {@const [a, b] = ends(x)}
              <tr class={['cursor-pointer hover:bg-sheet-2', G.fr === x.n && 'bg-acc-t']} onclick={() => open(x)} data-fr={kindFr(x)} data-fr-t={x.t}>
                <td class={[TD, 'text-[14px]']}>{a}</td>
                <td class={[TD, 'text-[14px]']}>{b}</td>
                <td class={[TD, 'text-[14px] max-sm:hidden']}>{x.t}</td>
                <td class={TD}><button class={['cursor-pointer border-0 bg-transparent p-0 text-left text-[14px] [overflow-wrap:anywhere]', !reads(S, x).ok ? 'text-ok-ink' : secret(x) ? 'text-bad-ink font-semibold' : 'text-ink']} aria-label={`Abrir la trama ${x.n}: ${x.t}`}>{seen(x)}</button></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <div><button class="btn sm ghost whitespace-nowrap" onclick={() => { edit((N) => (N.cap = [])); G.fr = 0; }}>Vaciar</button></div>
    {:else}<p class="m-0 text-ink-2">Silencio. Conecta un aparato o manda algo desde el Plano, y vuelve.</p>{/if}
  </section>

  {#if f && R}
    <section class={SEC} data-frame={kindFr(f)}>
      <h3 class={H3}>{f.t}</h3>
      <div class={['rounded-xl border-2 p-2.5 grid gap-2 min-w-0', R.ok ? (secret(f) ? 'border-bad bg-bad-t' : 'border-line-2 bg-sheet-2') : 'border-ok bg-ok-t']}>
        <div class="flex flex-wrap gap-x-4 gap-y-0.5"><b>Cabecera Wi-Fi</b><span class="text-[14px]">{ends(f).join(' → ')}, red «{f.ssid}»</span></div>
        {#if R.ok}<div class={['font-mono text-[13.5px] [overflow-wrap:anywhere]', secret(f) && 'text-bad-ink font-bold']} data-plain>{f.txt ?? f.t}</div>
        {:else}<div class="rounded-lg bg-ink text-paper p-2.5 font-mono text-[12.5px] [overflow-wrap:anywhere]" data-noise>{noise(f.n)}…</div>{/if}
      </div>
      <p class="m-0 text-ink-2" data-why>{@html R.why}</p>
    </section>
  {/if}

  <div class="grid gap-3 grid-cols-2 max-lg:grid-cols-1">
    <section class={SEC}>
      <h3 class={H3}>Lo que intenta el intruso</h3>
      <label class={LB}>Clave de la Wi-Fi que ha oído por ahí <input class="leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0" value={S.spyKey} oninput={(e) => { const v = e.currentTarget.value; edit((N) => (N.spyKey = v)); gev.add('spykey'); }} placeholder="ninguna" spellcheck="false" autocomplete="off" data-spykey /></label>
      <div class="flex flex-wrap gap-2 items-end">
        <label class={LB}>Echar a <select class="appearance-auto text-[14px] text-ink" bind:value={who} data-kick-who>{#each Object.entries(CLI) as [id, c] (id)}<option value={id}>{c.short}</option>{/each}</select></label>
        <button class="btn sm whitespace-nowrap" onclick={() => { if (link(S, who).code !== 'ok') return toast('Ese aparato no está conectado.', 'e'); const r = boot(who); toast(r.why.replace(/<[^>]+>/g, ''), r.ok ? 'e' : 'g'); }} data-kick>Desconexión falsa</button>
      </div>
    </section>
    <section class={SEC}>
      <h3 class={H3}>Un AP gemelo</h3>
      <label class="flex gap-2 items-center"><input type="checkbox" checked={S.evil.on} onchange={(e) => { const on = e.currentTarget.checked; edit((N) => (N.evil.on = on)); G.last = null; gev.add(on ? 'evil-on' : 'evil-off'); }} data-evil /> Poner uno con el mismo nombre</label>
      <label class={LB}>Nombre que copia <select class="appearance-auto text-[14px] text-ink" value={S.evil.ssid} onchange={(e) => { const v = e.currentTarget.value; edit((N) => (N.evil.ssid = v)); }} data-evil-ssid>{#each [...new Set([S.evil.ssid, ...S.ssids.map((s) => s.name)])] as n (n)}<option value={n}>{n}</option>{/each}</select></label>
      {#if S.got.length}<div class="rounded-lg border-l-4 border-l-bad bg-bad-t text-bad-ink py-1.5 px-3 text-[14px]" data-got>Se ha llevado: {#each S.got as g (g)}<code>{g}</code> {/each}</div>{:else}<p class="m-0 text-[14px] text-mute">No ha conseguido ninguna contraseña.</p>{/if}
    </section>
  </div>
</div>
