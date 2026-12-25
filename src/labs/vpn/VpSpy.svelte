<script lang="ts">
  import { G, gev, edit } from './store.svelte';
  import { payload, portOf, type Frame, type Tap } from '../../engine/vpn';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0';
  const H3 = 'm-0 font-display text-[16px]';
  const TH = 'text-left font-semibold text-[13px] text-mute py-1 px-2 border-b border-line-2';
  const TD = 'py-1.5 px-2 border-b border-line';
  const TAPS: { id: Tap; t: string; say: string }[] = [
    { id: 'cafe', t: 'En la Wi-Fi de la cafetería', say: 'Alguien sentado en la mesa de al lado, con un programa de captura.' },
    { id: 'net', t: 'En Internet', say: 'Un proveedor, o cualquiera por donde pase el paquete.' },
    { id: 'campus', t: 'En los servidores del campus', say: 'Dentro del campus, en la red del servidor VPN y de Moodle.' },
  ];
  const list = $derived(G.S.cap.filter((x) => x.tap === G.spy.tap).slice(-14).reverse());
  const f = $derived(G.S.cap.find((x) => x.n === G.spy.n && x.tap === G.spy.tap));
  const kind = (x: Frame) => (x.wrap ? x.wrap.k : 'plano');
  const proto = (x: Frame) => (!x.wrap ? portOf(x.what) : x.wrap.k === 'wg' ? 'UDP 51820' : x.wrap.k === 'esp' ? 'ESP' : 'GRE');
  function open(x: Frame) {
    G.spy.n = x.n;
    for (const e of ['spy', `spy-${x.tap}`, `spy-${x.tap}-${kind(x)}`, `spy-${x.tap}-${kind(x)}-${x.what}`, ...(x.hs ? ['spy-hs'] : [])]) gev.add(e);
  }
  const reads = (x: Frame) => (x.wrap?.enc ? (x.hs ? 'un saludo de WireGuard' : 'nada: va cifrado') : payload(x));
  /** letras sin sentido, siempre las mismas para cada trama */
  const noise = (n: number) => Array.from({ length: 34 }, (_, i) => (((n * 7919 + i * i * 104729 + i * 31) >>> 3) & 255).toString(16).padStart(2, '0')).join(' ');
  const danger = (x: Frame) => !x.wrap?.enc && x.what === 'http' && x.tap !== 'campus';
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <h3 class={H3}>Dónde escucha el espía</h3>
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Dónde escucha el espía">
      {#each TAPS as x (x.id)}<button class={['cursor-pointer rounded-full border-[1.5px] py-1 px-3 text-[14px] whitespace-nowrap font-semibold', G.spy.tap === x.id ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink-2 hover:border-ink']} aria-pressed={G.spy.tap === x.id} onclick={() => { G.spy.tap = x.id; gev.add('tap-' + x.id); }} data-tap={x.id}>{x.t}</button>{/each}
    </div>
    <p class="m-0 text-[14px] text-mute">{TAPS.find((x) => x.id === G.spy.tap)!.say}</p>
    {#if list.length}
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead><tr><th class={TH}>De</th><th class={TH}>Para</th><th class={[TH, 'max-sm:hidden']}>Protocolo</th><th class={TH}>Lo que lee</th></tr></thead>
          <tbody>
            {#each list as x (x.n)}
              <tr class={['cursor-pointer hover:bg-sheet-2', G.spy.n === x.n && 'bg-acc-t']} onclick={() => open(x)} data-fr={kind(x)} data-fr-what={x.hs ? 'hs' : x.what} data-fr-reply={x.reply ? 1 : 0}>
                <td class={[TD, 'font-mono text-[12.5px]']}>{x.wrap?.src ?? x.src}</td>
                <td class={[TD, 'font-mono text-[12.5px]']}>{x.wrap?.dst ?? x.dst}</td>
                <td class={[TD, 'font-mono text-[12.5px] max-sm:hidden']}>{proto(x)}</td>
                <td class={TD}><button class={['cursor-pointer border-0 bg-transparent p-0 text-left text-[14px] [overflow-wrap:anywhere]', x.wrap?.enc ? 'text-ok-ink' : danger(x) ? 'text-bad-ink font-semibold' : 'text-ink']} aria-label={`Abrir la trama ${x.n}`}>{reads(x)}</button></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <div><button class="btn sm ghost whitespace-nowrap" onclick={() => { edit((N) => (N.cap = [])); G.spy.n = 0; }} data-cap-clear>Vaciar</button></div>
    {:else}<p class="m-0 text-ink-2">Por aquí no ha pasado nada todavía. Haz una prueba en el Mapa y vuelve.</p>{/if}
  </section>

  {#if f}
    <section class={SEC} data-frame-detail={kind(f)}>
      <h3 class={H3}>La trama por dentro</h3>
      {#if f.wrap}
        <div class={['rounded-xl border-2 p-2.5 grid gap-2 min-w-0', f.wrap.enc ? 'border-ok bg-ok-t' : 'border-warn bg-warn-t']}>
          <div class="flex flex-wrap gap-x-4 gap-y-0.5"><b>IP de fuera</b><span class="font-mono text-[13.5px] [overflow-wrap:anywhere]">{f.wrap.src} → {f.wrap.dst}</span></div>
          <div class="font-mono text-[13.5px]">{f.wrap.k === 'wg' ? 'UDP 51820, WireGuard' : f.wrap.k === 'esp' ? 'ESP (protocolo 50), número de sesión y de orden' : 'GRE (protocolo 47)'}</div>
          {#if f.wrap.enc}
            <div class="rounded-lg bg-ink text-paper p-2.5 grid gap-1 min-w-0" data-noise><b>{f.hs ? 'Saludo, con las claves' : 'Cifrado'}</b><span class="font-mono text-[12.5px] [overflow-wrap:anywhere]">{noise(f.n)}…</span></div>
          {:else}{@render inner(f)}{/if}
        </div>
      {:else}{@render inner(f)}{/if}
      <p class="m-0 text-ink-2" data-verdict>{#if f.wrap?.enc}Se sabe <b>quién habla con quién por fuera</b>, cuándo y cuánto. No se sabe con qué equipo de dentro, ni qué se dicen.{:else if f.wrap}Hay túnel, pero se lee todo: las IP de dentro y el contenido. <b>Envolver no es cifrar.</b>{:else if danger(f)}Se lee todo: a quién se llama, el usuario y la <b>contraseña</b>.{:else if f.tap === 'campus'}Aquí ya ha salido del túnel: el último tramo, dentro del campus, va como siempre.{:else}Se ve quién llama a quién y qué se dicen.{/if}</p>
    </section>
  {/if}
</div>

{#snippet inner(x: Frame)}
  <div class={['rounded-xl border-2 bg-sheet p-2.5 grid gap-1.5 min-w-0', danger(x) || x.wrap ? 'border-bad' : 'border-line-2']}>
    <div class="flex flex-wrap gap-x-4 gap-y-0.5"><b>IP{x.wrap ? ' de dentro' : ''}</b><span class="font-mono text-[13.5px] [overflow-wrap:anywhere]">{x.src} → {x.dst}</span></div>
    <div class="font-mono text-[13.5px]">{portOf(x.what)}</div>
    <div class={['rounded-lg p-2 font-mono text-[13px] [overflow-wrap:anywhere]', danger(x) || (x.wrap && x.what === 'http') ? 'bg-bad-t text-bad-ink font-bold' : 'bg-paper-2 text-ink']} data-plain>{payload(x)}</div>
  </div>
{/snippet}
