<script lang="ts">
  import { G, ev, node, askers, nameOf, clock, rrText, RTYPES } from './store.svelte';
  import { ask, advance, pick } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import type { QMsg, RType } from '../../engine/dns';

  const who = $derived(node(G.cli));
  const list = $derived(askers());
  $effect(() => {
    if (!list.some((h) => h.id === G.cli) && list[0]) G.cli = list[0].id;
  });
  function pickCli(id: string) {
    G.cli = id;
    ev('cli-' + id);
  }
  function quick(n: string, t: RType = 'A') {
    G.qname = n;
    G.qtype = t;
    ev('quick-' + n);
  }
  const QUICK: [string, RType][] = [
    ['intranet.escuela.lab', 'A'],
    ['www.umcc.cu', 'A'],
    ['moodle.umcc.cu', 'A'],
    ['www.example.com', 'A'],
    ['umcc.cu', 'MX'],
  ];

  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  // .send: LabShell la busca para enseñar la animación al enviar en el teléfono
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[16px] py-2 px-4 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const TIME = 'border-[1.5px] border-line-2 bg-sheet text-ink-2 font-semibold text-[13.5px] py-1 px-2.5 rounded-lg cursor-pointer whitespace-nowrap hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed';
  const CHIP = 'border-[1.5px] border-line bg-sheet-2 text-ink-2 font-mono text-[12.5px] py-0.5 px-2 rounded-full cursor-pointer whitespace-nowrap hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed';
  const INP = 'w-full min-w-0 h-9 border-[1.5px] border-line-2 rounded-lg bg-sheet px-2 font-mono text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-acc';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const P = 'm-0 mb-2';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
  const KC: Record<string, [string, string]> = {
    query: ['pregunta', 'text-acc-d'],
    answer: ['respuesta', 'text-ok-ink'],
    referral: ['referencia', 'text-l2'],
    nx: ['NXDOMAIN', 'text-warn-ink'],
    nodata: ['sin datos', 'text-warn-ink'],
    servfail: ['SERVFAIL', 'text-bad-ink'],
    refused: ['REFUSED', 'text-bad-ink'],
    lost: ['perdida', 'text-mute'],
  };
  const sum = (m: QMsg) => {
    if (!m.qr) return `¿${m.q.name || '.'} ${m.q.type}?${m.flags.includes('rd') ? ' con rd' : ''}`;
    if (m.kind === 'referral') return `pregunta a ${m.ns.map((r) => r.value).join(', ')}`;
    if (m.an.length) return m.an.map((r) => `${r.type} ${rrText(r)}`).join(', ') + (m.flags.includes('aa') ? ' (aa)' : '');
    return m.kind === 'nx' ? 'no existe' : m.kind === 'nodata' ? 'sin registros de ese tipo' : m.rcode ?? '';
  };
  const dest = (m: QMsg) => nameOf(m.to) || m.dip;
</script>

<!-- los select llevan una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class={P}>En <b>Linux</b> (PC-A):</p>
      <ul class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>dig www.umcc.cu</code>: la respuesta entera, con sus secciones, el TTL y el servidor que contestó.</li>
        <li><code>dig umcc.cu MX</code>, <code>dig +short …</code>, <code>dig -x 192.168.10.20</code>.</li>
        <li><code>dig +trace www.umcc.cu</code>: de la raíz hacia abajo, cada salto.</li>
        <li><code>nslookup</code> y <code>host</code>: lo mismo, más corto.</li>
        <li><code>getent hosts</code> y <code>ping</code>: como lo resuelve el sistema, con <code>/etc/hosts</code> primero.</li>
        <li><code>cat /etc/resolv.conf</code> y <code>cat /etc/hosts</code>.</li>
      </ul>
      <p class={P}>En <b>Windows</b> (PC-B): <code>nslookup</code>, <code>ping</code>, <code>ipconfig /displaydns</code> y <code>ipconfig /flushdns</code>.</p>
      <p class="{P} text-mute text-[14px]">En el <b>Servidor DNS</b>: <code>sudo journalctl -u named</code>, <code>sudo rndc flush</code>, <code>cat /etc/bind/db.escuela.lab</code> y <code>named-checkzone</code>.</p>
    </div>
  {:else if UI.view === 'srv'}
    <div class={LOG}>
      <p class={P}>Así está organizado un servidor DNS:</p>
      <ul class="m-0 mb-3 pl-5 grid gap-1.5 text-[14.5px]">
        <li>Las <b>zonas</b> de las que es dueño (autoritativo): la directa (nombre → IP) y la inversa (IP → nombre).</li>
        <li>Cada zona tiene un <b>SOA</b> con su número de serie, que sube con cada cambio, y sus <b>registros</b>: A, AAAA, CNAME, MX, TXT, NS y PTR.</li>
        <li>La <b>caché</b>: lo que ha averiguado preguntando por Internet, con el TTL que le queda.</li>
        <li>El <b>registro de consultas</b>: quién pregunta qué.</li>
        <li>Las <b>opciones</b>: si hace recursión (buscar nombres de fuera) y para quién.</li>
      </ul>
      <p class="{P} text-mute text-[14px]">Un cambio en una zona propia se nota al momento en el servidor; los equipos que guardaron la respuesta vieja la siguen usando hasta que caduca su TTL.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Equipo
        <select class="appearance-auto" id="dnscli" value={G.cli} onchange={(e) => pickCli((e.currentTarget as HTMLSelectElement).value)} disabled={G.busy}>
          {#each list as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
        </select>
      </label>
      <label class="{LBL} flex-1 min-w-[180px] max-sm:basis-full">Nombre
        <input class={INP} id="dnsname" bind:value={G.qname} autocomplete="off" spellcheck="false" onkeydown={(e) => e.key === 'Enter' && ask()} disabled={G.busy} />
      </label>
      <label class={LBL}>Tipo
        <select class="appearance-auto" id="dnstype" bind:value={G.qtype} disabled={G.busy}>
          {#each RTYPES as t (t)}<option value={t}>{t}</option>{/each}
        </select>
      </label>
      <button class={SEND} id="dnsask" onclick={() => ask()} disabled={G.busy || !who || !G.qname.trim()}>Resolver</button>
      <label class={LBL}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class="flex flex-wrap gap-1.5 items-center py-2 px-3 border-b border-line" data-quick>
      <span class="text-[13px] text-mute mr-0.5">Prueba con</span>
      {#each QUICK as [n, t] (n + t)}
        <button class={CHIP} onclick={() => quick(n, t)} disabled={G.busy} data-qn={n}>{n}{t !== 'A' ? ` ${t}` : ''}</button>
      {/each}
    </div>
    <div class="flex flex-wrap gap-1.5 items-center py-2 px-3 border-b border-line" data-time-row>
      <span class="text-[13.5px] text-mute mr-1">Reloj <code class="text-ink font-bold">{clock(G.S.sc.now)}</code></span>
      <button class={TIME} onclick={() => advance(60)} disabled={G.busy} data-time="1m">+1 min</button>
      <button class={TIME} onclick={() => advance(300)} disabled={G.busy} data-time="5m">+5 min</button>
      <button class={TIME} onclick={() => advance(3600)} disabled={G.busy} data-time="1h">+1 h</button>
      <button class={TIME} onclick={() => advance(86400)} disabled={G.busy} data-time="1d">+1 día</button>
    </div>

    <div class={LOG} aria-live="polite">
      {#if G.msgs.length && !G.busy}
        <p class="m-0 mb-1.5 text-[14px] font-bold">Mensajes de la última búsqueda <span class="font-normal text-mute">(pulsa uno para ver sus campos)</span></p>
        <ol class="list-none m-0 mb-3 p-0 grid gap-1" data-msgs>
          {#each G.msgs as m (m.n)}
            <li>
              <button class={['w-full text-left grid gap-0.5 py-1.5 px-2.5 rounded-lg border-[1.5px] cursor-pointer text-[13.5px]', G.msel === m.n ? 'border-acc bg-acc-t' : 'border-line bg-sheet']} onclick={() => pick(m)} data-msgi={m.n} data-kind={m.kind} data-from={m.from}>
                <span><b class={KC[m.kind][1]}>{m.n}. {KC[m.kind][0]}</b>: {nameOf(m.from)} → {dest(m)}</span>
                <span class="text-[12.5px] text-ink-2 break-words">{sum(m)}</span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}
      {#if !G.hist.length}
        <p class={P}>Elige un equipo, escribe un nombre y pulsa <b>Resolver</b>. Prueba primero uno de la escuela (<code>intranet.escuela.lab</code>) y luego uno de fuera (<code>www.umcc.cu</code>): verás la diferencia. Después mueve el <b>reloj</b> para que caduquen las cachés.</p>
      {:else}
        <ul class="list-none m-0 p-0 grid gap-1" data-hist>
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : 'border-l-bad']}>
              <b>{p.who ? nameOf(p.who) : 'Reloj'} <span class="font-normal text-mute text-[13px]">{clock(p.at)}</span></b>
              <span class="text-ink-2 break-words">{p.txt}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
