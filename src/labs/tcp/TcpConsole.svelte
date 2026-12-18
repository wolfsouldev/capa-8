<script lang="ts">
  import { G, ev, host, conn, nameOf, resTxt, svcName, clock, QUICK } from './store.svelte';
  import { go, sendA, bigA, closeA, resetA, advance, pickConn } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import type { Conn, Lose } from '../../engine/tcp';

  const hosts = $derived(G.S.sc.hosts);
  const c = $derived(conn(G.cid));
  const live = $derived(!!c && c.proto === 'tcp' && c.cs === 'ESTABLISHED' && c.ss === 'ESTABLISHED');
  const web = $derived(!!c && (c.app === 'http' || c.app === 'notas'));
  function quick(k: string) {
    const q = QUICK.find((x) => x.k === k)!;
    G.proto = q.proto;
    G.port = q.port;
    G.dst = 'srv';
    ev('quick-' + k);
  }
  function setPort(v: string) {
    const n = Number(v);
    if (Number.isInteger(n)) G.port = n;
  }
  const okPort = $derived(Number.isInteger(G.port) && G.port >= 1 && G.port <= 65535);
  const LOSE: [Lose, string][] = [
    ['none', 'nada'],
    ['ida', 'lo primero que manda el cliente'],
    ['vuelta', 'la respuesta'],
    ['ack', 'el último ACK'],
  ];
  const ST: Record<string, string> = { ESTABLISHED: 'ESTAB', 'TIME-WAIT': 'TIME-WAIT', CLOSED: 'CLOSED', 'CLOSE-WAIT': 'CLOSE-WAIT', 'SYN-SENT': 'SYN-SENT', 'SYN-RECEIVED': 'SYN-RECV', 'FIN-WAIT-2': 'FIN-WAIT-2', 'LAST-ACK': 'LAST-ACK', LISTEN: 'LISTEN' };
  const stK = (s: string) => (s === 'ESTABLISHED' ? 'bg-ok-t text-ok-ink' : s === 'CLOSED' ? 'bg-paper-2 text-mute' : 'bg-warn-t text-warn-ink');
  const sumOf = (x: Conn) => {
    if (x.proto === 'udp') return x.res === 'ok' ? 'datagramas, sin conexión' : resTxt(x.res);
    if (x.res === 'refused' || x.res === 'timeout' || x.res === 'unreach' || x.res === 'down') return resTxt(x.res);
    return '';
  };
  const list = $derived([...G.S.sc.conns].reverse());

  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  // .send: LabShell la busca para enseñar la animación al enviar en el teléfono
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[16px] py-2 px-4 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const BTN = 'border-[1.5px] border-line-2 bg-sheet text-ink-2 font-semibold text-[13.5px] py-1 px-2.5 rounded-lg cursor-pointer whitespace-nowrap hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed';
  const CHIP = 'border-[1.5px] border-line bg-sheet-2 text-ink-2 text-[12.5px] py-0.5 px-2 rounded-full cursor-pointer whitespace-nowrap hover:border-ink aria-pressed:border-acc aria-pressed:bg-acc-t aria-pressed:text-acc-d disabled:opacity-45 disabled:cursor-not-allowed';
  const INP = 'w-[92px] h-9 border-[1.5px] border-line-2 rounded-lg bg-sheet px-2 font-mono text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-acc';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const P = 'm-0 mb-2';
</script>

<!-- los select llevan una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class={P}>En <b>Linux</b> (PC-A y el Servidor):</p>
      <ul class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>ss -tln</code>: qué puertos TCP escuchan (<code>-u</code> para UDP, <code>-p</code> para ver el programa, <code>-a</code> para todo).</li>
        <li><code>ss -tan</code>: las conexiones con su estado: ESTAB, TIME-WAIT…</li>
        <li><code>nc -zv 192.168.10.20 22</code>: ¿está abierto? Y <code>echo hola | nc …</code> para mandar algo.</li>
        <li><code>curl -v http://srv</code>, <code>telnet srv 22</code>, <code>ssh srv</code>.</li>
        <li><code>nmap 192.168.10.20</code>: abierto, cerrado o filtrado, puerto a puerto.</li>
        <li><code>dig @192.168.10.20 escuela.lab</code> (UDP) y con <code>+tcp</code>.</li>
      </ul>
      <p class={P}>En <b>Windows</b> (PC-B): <code>netstat -ano</code>, <code>curl -v</code> y <code>ping</code>.</p>
      <p class="{P} text-mute text-[14px]">En el <b>Servidor</b>: <code>sudo systemctl stop nginx</code>, <code>sudo ufw status numbered</code>, <code>sudo ufw allow 8080/tcp</code>, <code>sudo tail /var/log/ufw.log</code>.</p>
      <p class="{P} text-mute text-[14px]">Lo que hagas aquí también queda dibujado: vuelve a <b>Conexión</b> para ver los segmentos de la última orden.</p>
    </div>
  {:else if UI.view === 'srv'}
    <div class={LOG}>
      <p class={P}>Para que alguien llegue a un servicio de este servidor hacen falta tres cosas:</p>
      <ol class="m-0 mb-3 pl-5 grid gap-1.5 text-[14.5px]">
        <li>Que el <b>programa esté en marcha</b> (Servicios).</li>
        <li>Que <b>escuche en el puerto</b> que toca y en la dirección buena: <code>0.0.0.0</code> es «en todas»; <code>127.0.0.1</code>, «solo para este equipo».</li>
        <li>Que el <b>cortafuegos lo deje pasar</b>.</li>
      </ol>
      <p class={P}>Si falla la 1 o la 2, llega un <b>RST</b> al momento: <i>conexión rechazada</i>. Si el cortafuegos <b>descarta</b>, no llega nada y el cliente espera hasta el <i>tiempo agotado</i>.</p>
      <p class="{P} text-mute text-[14px]">En <b>Conexiones</b> están los sockets como los enseña <code>ss</code>: los que escuchan y los que ya hablan con alguien.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Cliente
        <select class="appearance-auto" id="tcpcli" bind:value={G.cli} disabled={G.busy} onchange={() => ev('cli-' + G.cli)}>
          {#each hosts as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
        </select>
      </label>
      <label class={LBL}>Destino
        <select class="appearance-auto" id="tcpdst" bind:value={G.dst} disabled={G.busy}>
          {#each hosts as h (h.id)}<option value={h.id}>{h.name} ({h.ip})</option>{/each}
        </select>
      </label>
      <label class={LBL}>Protocolo
        <select class="appearance-auto" id="tcpproto" bind:value={G.proto} disabled={G.busy}>
          <option value="tcp">TCP</option><option value="udp">UDP</option>
        </select>
      </label>
      <label class={LBL}>Puerto
        <input class={INP} id="tcpport" value={G.port} oninput={(e) => setPort((e.currentTarget as HTMLInputElement).value)} inputmode="numeric" autocomplete="off" onkeydown={(e) => e.key === 'Enter' && okPort && go()} disabled={G.busy} />
      </label>
      <button class={SEND} id="tcpgo" onclick={() => go()} disabled={G.busy || !okPort}>{G.proto === 'tcp' ? 'Conectar' : 'Enviar'}</button>
      <label class={LBL}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class="flex flex-wrap gap-1.5 items-center py-2 px-3 border-b border-line" data-quick>
      <span class="text-[13px] text-mute mr-0.5">Prueba con</span>
      {#each QUICK as q (q.k)}
        <button class={CHIP} aria-pressed={G.port === q.port && G.proto === q.proto} onclick={() => quick(q.k)} disabled={G.busy} data-svc={q.k}>{q.label} <span class="font-mono">{q.port}/{q.proto}</span></button>
      {/each}
    </div>
    <div class="flex flex-wrap gap-2 items-center py-2 px-3 border-b border-line">
      <label class="flex gap-2 items-center text-[13.5px] text-ink-2">Perder en lo próximo
        <select class="appearance-auto" id="tcplose" bind:value={G.lose} disabled={G.busy} onchange={() => ev('lose-' + G.lose)}>
          {#each LOSE as [v, t] (v)}<option value={v}>{t}</option>{/each}
        </select>
      </label>
      {#if G.lose !== 'none'}<span class="text-[12.5px] text-warn-ink font-semibold">Se perderá en la próxima operación, solo una vez.</span>{/if}
    </div>
    {#if c && c.proto === 'tcp'}
      <div class="flex flex-wrap gap-1.5 items-center py-2 px-3 border-b border-line" data-acts>
        <span class="text-[13px] text-mute mr-0.5">Conexión {c.id}</span>
        <button class={BTN} onclick={() => sendA()} disabled={G.busy || !live} data-act="send">{c.app === 'http' || c.app === 'notas' ? 'Pedir la página' : 'Enviar datos'}</button>
        {#if web}<button class={BTN} onclick={() => bigA()} disabled={G.busy || !live} data-act="big">Descargar un archivo</button>{/if}
        <button class={BTN} onclick={() => closeA('c')} disabled={G.busy || !live} data-act="fin">Cerrar (FIN)</button>
        <button class={BTN} onclick={() => closeA('s')} disabled={G.busy || !live} data-act="fin-s">Cierra el servidor</button>
        <button class={BTN} onclick={() => resetA('c')} disabled={G.busy || !live} data-act="rst">Cortar (RST)</button>
      </div>
    {/if}
    <div class="flex flex-wrap gap-1.5 items-center py-2 px-3 border-b border-line" data-time-row>
      <span class="text-[13.5px] text-mute mr-1">Reloj <code class="text-ink font-bold">{clock(G.S.sc.now)}</code></span>
      <button class={BTN} onclick={() => advance(10)} disabled={G.busy} data-time="10s">+10 s</button>
      <button class={BTN} onclick={() => advance(60)} disabled={G.busy} data-time="1m">+1 min</button>
    </div>

    <div class={LOG} aria-live="polite">
      {#if !list.length}
        <p class={P}>Empieza con <b>Web 80/tcp</b> y <b>Conectar</b>: tres segmentos y la conexión queda abierta. Luego <b>Pedir la página</b>, <b>Cerrar</b>… Prueba también un puerto donde no escuche nadie (el 8080) y uno UDP (DNS, 53).</p>
      {:else}
        <p class="m-0 mb-1.5 text-[14px] font-bold">Conexiones <span class="font-normal text-mute">(pulsa una para dibujarla)</span></p>
        <ol class="list-none m-0 p-0 grid gap-1" data-conns>
          {#each list as x (x.id)}
            {@const s = sumOf(x)}
            <li>
              <button class={['w-full text-left grid gap-0.5 py-1.5 px-2.5 rounded-lg border-[1.5px] cursor-pointer text-[13.5px]', G.cid === x.id ? 'border-acc bg-acc-t' : 'border-line bg-sheet']} onclick={() => pickConn(x.id)} data-conn={x.id} data-res={x.res}>
                <span class="flex flex-wrap gap-x-2 items-baseline">
                  <b>{x.id}.</b>
                  <span class="font-mono text-[12.5px] font-bold">{x.proto.toUpperCase()}</span>
                  <span>{nameOf(x.cli)} <code class="text-[12.5px]">:{x.cport}</code> → {nameOf(x.srv) || x.sip} <code class="text-[12.5px]">:{x.sport}</code>{svcName(x.sport, x.proto) ? ` (${svcName(x.sport, x.proto)})` : ''}</span>
                </span>
                <span class="flex flex-wrap gap-1.5 items-center text-[12.5px]">
                  {#if x.proto === 'tcp' && !s}
                    <span class={['rounded py-px px-1.5 font-mono font-bold', stK(x.cs)]}>{ST[x.cs] ?? x.cs}</span>
                    <span class="text-mute">cliente,</span>
                    <span class={['rounded py-px px-1.5 font-mono font-bold', stK(x.ss)]}>{ST[x.ss] ?? x.ss}</span>
                    <span class="text-mute">servidor</span>
                  {:else}
                    <span class={x.res === 'ok' ? 'text-ok-ink font-semibold' : 'text-bad-ink font-semibold'}>{s}</span>
                  {/if}
                  <span class="text-mute">{x.segs.length} segmentos</span>
                </span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}
    </div>
  {/if}
</div>
