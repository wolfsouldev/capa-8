<script lang="ts">
  import { G, passDays } from './store.svelte';
  import { nav } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { parseUrl, fecha, LOGIN_BODY, visit, urlStr } from '../../engine/web';

  let url = $state('http://moodle.umcc.cu/');
  const u = $derived(parseUrl(url, 'https'));
  const QUICK = ['http://moodle.umcc.cu/', 'https://moodle.umcc.cu/', 'https://notas.umcc.cu/', 'http://moodle.umcc.cu/nada'];
  function login() {
    if (!u) return;
    // como un formulario de verdad: primero se carga la página de entrar (con sus redirecciones) y se manda allí
    const at = `${u.scheme}://${u.host}${u.port === (u.scheme === 'https' ? 443 : 80) ? '' : ':' + u.port}/login`;
    const f = visit(G.S, at).hops.at(-1)?.u;
    nav(f ? urlStr({ ...f, path: '/login' }) : at, { method: 'POST', body: LOGIN_BODY });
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
      <p class="m-0 mb-2">Arriba eliges el equipo: el portátil de Ana, el espía, el proxy o los servidores de dentro.</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li>En el portátil: <code>curl -v http://moodle.umcc.cu</code>. Las líneas con <code>&gt;</code> son la petición; con <code>&lt;</code>, la respuesta.</li>
        <li><code>openssl s_client -connect moodle.umcc.cu:443</code>: el certificado y su cadena.</li>
        <li>En el espía: <code>tcpdump -A</code>. En el proxy: <code>nginx -T</code>, <code>certbot</code> y los registros.</li>
      </ol>
      <p class="m-0 text-mute text-[14px]">Escribe <code>help</code> en cualquiera para ver sus órdenes.</p>
    </div>
  {:else if UI.view === 'browser'}
    <div class={LOG}>
      <p class="m-0 mb-2">El navegador de Ana. Escribe una dirección o usa los marcadores, y entra en Moodle con el formulario.</p>
      <p class="m-0 mb-2">El <b>candado</b> abre el certificado. Abajo, en <b>Red</b>, cada petición con su estado y sus cabeceras: igual que las herramientas de desarrollo (F12) de un navegador de verdad.</p>
      <p class="m-0 text-mute text-[14px]">Una redirección son dos peticiones: la primera contesta 301 o 303 con <code>Location</code>, y el navegador pide la nueva.</p>
    </div>
  {:else if UI.view === 'panel'}
    <div class={LOG}>
      <p class="m-0 mb-2">nginx hace de <b>proxy inverso</b>: recibe todo en <code>198.51.100.2</code>, elige el sitio por el nombre (<code>Host</code> y SNI), pone el certificado y pasa la petición al servidor de dentro.</p>
      <p class="m-0 mb-2">Para https hace falta un <b>certificado</b> firmado por alguien en quien confíe el navegador, válido hoy y con el nombre exacto.</p>
      <p class="m-0 text-mute text-[14px]">Abajo del todo, la configuración de nginx que sale de lo que eliges.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Dirección
        <input class={[IN, 'w-[15em]']} id="wurl" bind:value={url} disabled={G.busy} onkeydown={(e) => e.key === 'Enter' && u && nav(url)} />
      </label>
      <button class={SEND} id="wgo" onclick={() => nav(url)} disabled={G.busy || !u}>Abrir</button>
      <button class="btn sm" id="wlogin" onclick={login} disabled={G.busy || !u}>Entrar con usuario</button>
      <label class={LBL}>Animación
        <select class="appearance-auto" bind:value={UI.speed}><option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option></select>
      </label>
    </div>
    <div class="flex flex-wrap gap-1.5 py-1.5 px-3 border-b border-line">
      {#each QUICK as q (q)}<button class="btn sm ghost font-mono whitespace-nowrap" onclick={() => (url = q)} disabled={G.busy} data-quick={q}>{q.replace(/\/$/, '')}</button>{/each}
    </div>
    <div class={LOG} aria-live="polite">
      <div class="flex flex-wrap gap-2 items-center mb-3">
        <span class="text-[14px]">Hoy: <b>{fecha(G.S.now)}</b></span>
        <button class="btn sm ghost" onclick={() => passDays(30)} data-days="30">Pasar 1 mes</button>
        <button class="btn sm ghost" onclick={() => passDays(90)} data-days="90">Pasar 3 meses</button>
      </div>
      {#if G.hist.length}
        <ul class="list-none m-0 p-0 grid gap-1">
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : p.k === 'nav' ? 'border-l-bad' : 'border-l-line-2']}>{p.t}</li>
          {/each}
        </ul>
      {:else}
        <p class="m-0 text-[14px] text-mute"><b>Abrir</b> carga la página; <b>Entrar con usuario</b> manda el formulario de Moodle (usuario y contraseña) a esa dirección. Mira qué le llega al espía en cada caso.</p>
      {/if}
    </div>
  {/if}
</div>
