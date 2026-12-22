<script lang="ts">
  import { G, APPS, insideHosts, outsideHosts, wait, host } from './store.svelte';
  import { send } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { isIp } from '../../engine/ipv4';

  const srcs = $derived([...insideHosts(), ...outsideHosts().filter((h) => h.id === 'casa')]);
  let src = $state('pc1');
  let app = $state('https');
  let dst = $state('203.0.113.80');
  let dport = $state('443');
  let sport = $state('');
  const isOut = $derived(host(src)?.seg === 'casa');
  const apps = $derived(APPS.filter((a) => (isOut ? a.out : !a.out) || (!isOut && a.id === 'moodle')));
  $effect(() => {
    if (!apps.some((a) => a.id === app)) app = apps[0].id;
  });
  let last = '';
  $effect(() => {
    const a = APPS.find((x) => x.id === app)!;
    const k = app + src;
    if (k === last) return;
    last = k;
    dst = a.id === 'moodle' && !isOut ? '10.34.1.10' : a.dst;
    dport = a.dport ? String(a.dport) : '';
  });
  const A = $derived(APPS.find((x) => x.id === app)!);
  const okT = $derived(isIp(dst.trim()) && (A.proto === 'icmp' || +dport > 0));
  function go() {
    send(src, dst.trim(), A.proto, A.proto === 'icmp' ? undefined : +dport, { sport: sport.trim() ? +sport : undefined, open: A.open });
  }
  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  const IN = 'font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink';
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[15px] py-1.5 px-3.5 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
</script>

<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class="m-0 mb-2">Arriba eliges el equipo. En <b>R-Borde</b>, la CLI de Cisco; en los PC, Moodle y la casa, Linux.</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li>En un PC: <code>curl ifconfig.me</code>. ¿Con qué IP te ve Internet?</li>
        <li>En R-Borde: <code>show ip nat translations</code> y <code>show ip nat statistics</code>.</li>
        <li><code>debug ip nat</code>, manda tráfico y vuelve: verás cada traducción.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">Desde la casa: <code>curl https://198.51.100.2</code> o <code>ssh -p 2222 root@198.51.100.2</code>.</p>
    </div>
  {:else if UI.view === 'panel'}
    <div class={LOG}>
      <p class="m-0 mb-2">El NAT de un Cisco tiene cuatro piezas: qué interfaces son <b>dentro</b> y <b>fuera</b>, <b>quién</b> se traduce (la ACL), <b>con qué</b> IP (un pool o la de la interfaz) y los <b>estáticos</b>.</p>
      <p class="m-0 mb-2">Con <b>overload</b> (PAT) muchos equipos comparten una IP: los distingue el <b>puerto</b>.</p>
      <p class="m-0 text-mute text-[14px]">Un estático es lo único que deja entrar algo que nadie de dentro pidió.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Desde
        <select class="appearance-auto" id="nsrc" bind:value={src} disabled={G.busy}>{#each srcs as h (h.id)}<option value={h.id}>{h.name}</option>{/each}</select>
      </label>
      <label class={LBL}>Qué
        <select class="appearance-auto" id="napp" bind:value={app} disabled={G.busy}>{#each apps as a (a.id)}<option value={a.id}>{a.label}</option>{/each}</select>
      </label>
      <label class={LBL}>A
        <input class={[IN, 'w-[9.5em]']} id="ndst" bind:value={dst} disabled={G.busy} />
      </label>
      {#if A.proto !== 'icmp'}
        <label class={LBL}>Puerto
          <input class={[IN, 'w-[4.6em]']} id="ndport" bind:value={dport} disabled={G.busy} />
        </label>
      {/if}
      <label class={LBL}>Puerto de origen
        <input class={[IN, 'w-[6em]']} id="nsport" bind:value={sport} placeholder="auto" disabled={G.busy} />
      </label>
      <button class={SEND} id="nsend" onclick={go} disabled={G.busy || !okT}>Enviar</button>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>
    <div class={LOG} aria-live="polite">
      <div class="flex flex-wrap gap-2 items-center mb-3">
        <span class="text-[14px] font-bold">El reloj:</span>
        <button class="btn sm ghost" onclick={() => wait(60)} data-wait="60">Esperar 1 min</button>
        <button class="btn sm ghost" onclick={() => wait(300)} data-wait="300">Esperar 5 min</button>
        <span class="text-[13px] text-mute">{G.S.xl.length} traducción{G.S.xl.length === 1 ? '' : 'es'} dinámica{G.S.xl.length === 1 ? '' : 's'} en la tabla</span>
      </div>
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : p.k === 'send' ? 'border-l-bad' : 'border-l-line-2']}>{p.t}</li>
          {/each}
        </ul>
      {:else}
        <p class="m-0 text-[14px] text-mute">Elige quién, qué y a dónde, y pulsa <b>Enviar</b>. El <b>puerto de origen</b> lo pone el equipo solo; escríbelo si quieres forzar que dos coincidan.</p>
      {/if}
    </div>
  {/if}
</div>
