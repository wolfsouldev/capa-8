<script lang="ts">
  import { G, gev, node, clients, nameOf, clock, dur } from './store.svelte';
  import { ask, renew, release, advance, nextIn } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import type { DMsg } from '../../engine/dhcp';

  const who = $derived(node(G.cli));
  const list = $derived(clients().filter((h) => h.id !== 'wifi'));
  $effect(() => {
    if (!list.some((h) => h.id === G.cli) && list[0]) G.cli = list[0].id;
  });
  function pickCli(id: string) {
    G.cli = id;
    gev.add('cli-' + id);
  }
  function show(m: DMsg) {
    G.msg = m;
    G.msel = m.n;
    gev.add('msg-' + m.t);
    gev.add('msg-n-' + m.n);
    if (m.leg === 'relay') gev.add('msg-relay');
    if (m.giaddr !== '0.0.0.0') gev.add('msg-giaddr');
  }
  const nxt = $derived(nextIn());

  const CTL = 'flex flex-wrap gap-2 items-end py-2 px-3 border-b border-line';
  const LBL = 'grid gap-0.5 text-[13px] text-mute';
  // .send: LabShell la busca para enseñar la animación al enviar en el teléfono
  const SEND = 'send border-none bg-acc text-on-color font-display font-extrabold text-[16px] py-2 px-4 rounded-full cursor-pointer shadow-[0_2px_0_var(--acc-d)] whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-mute disabled:shadow-none';
  const ACT = 'send border-[1.5px] border-ink bg-sheet text-ink font-display font-bold text-[14.5px] py-1.5 px-3 rounded-full cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed';
  const TIME = 'border-[1.5px] border-line-2 bg-sheet text-ink-2 font-semibold text-[13.5px] py-1 px-2.5 rounded-lg cursor-pointer whitespace-nowrap hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed';
  const LOG = 'flex-1 overflow-auto pt-3 px-4 pb-4 text-[15px]';
  const P = 'm-0 mb-2';
  const LI = 'grid gap-0.5 py-2 px-3 rounded-lg bg-sheet-2 border-l-4 text-[14.5px]';
  const KC: Record<string, string> = { DISCOVER: 'text-acc-d', REQUEST: 'text-acc-d', OFFER: 'text-l2', ACK: 'text-ok-ink', NAK: 'text-bad-ink', DECLINE: 'text-warn-ink', RELEASE: 'text-mute' };
  const ACTN: Record<string, string> = { ask: 'pidió IP', renew: 'renovó', release: 'liberó', tick: 'reloj', term: 'terminal' };
</script>

<!-- los select llevan una clase (inocua) para no recibir el estilo global de select:not([class]) -->
<div class="con-body">
  {#if UI.view === 'term'}
    <div class={LOG}>
      <p class={P}>En <b>Linux</b>:</p>
      <ul class="m-0 mb-3 pl-5 grid gap-1 text-[14.5px]">
        <li><code>sudo dhclient -v</code>: pide IP y enseña el DORA mensaje a mensaje.</li>
        <li><code>sudo dhclient -r -v</code>: la devuelve (RELEASE).</li>
        <li><code>ip a</code>: la IP; pone <code>dynamic</code> y lo que le queda (<code>valid_lft</code>) si vino del DHCP.</li>
        <li><code>ip route</code>: el gateway, con <code>proto dhcp</code>.</li>
        <li><code>cat /etc/resolv.conf</code>: el DNS que le dieron.</li>
        <li><code>cat /var/lib/dhcp/dhclient.leases</code>: la concesión entera.</li>
      </ul>
      <p class={P}>En <b>Windows</b>: <code>ipconfig</code>, <code>ipconfig /all</code>, <code>ipconfig /release</code> y <code>ipconfig /renew</code>.</p>
      <p class="{P} text-mute text-[14px]">Y en el <b>Servidor</b>: <code>sudo journalctl -u isc-dhcp-server</code> enseña lo que ha pasado, y <code>dhcp-lease-list</code> las concesiones.</p>
    </div>
  {:else if UI.view === 'srv'}
    <div class={LOG}>
      <p class={P}>Así está organizado un servidor DHCP:</p>
      <ul class="m-0 mb-3 pl-5 grid gap-1.5 text-[14.5px]">
        <li>Un <b>ámbito</b> por cada red que atiende: qué rango de IP reparte y con qué datos (máscara, gateway, DNS, duración).</li>
        <li><b>Exclusiones</b>: IP del rango que no da nunca, porque las usa alguien con IP fija.</li>
        <li><b>Reservas</b>: para una MAC concreta, siempre la misma IP (impresoras, servidores…).</li>
        <li><b>Concesiones</b>: a quién ha dado cada IP y hasta cuándo.</li>
      </ul>
      <p class="{P} text-mute text-[14px]">Los cambios de un ámbito no llegan a los clientes al momento: los recogen cuando piden o renuevan la IP.</p>
    </div>
  {:else}
    <div class={CTL}>
      <label class={LBL}>Equipo
        <select class="appearance-auto" id="dhcli" value={G.cli} onchange={(e) => pickCli((e.currentTarget as HTMLSelectElement).value)} disabled={G.busy}>
          {#each list as h (h.id)}<option value={h.id}>{h.name}{h.mode === 'static' ? ' (IP fija)' : ''}</option>{/each}
        </select>
      </label>
      <button class={SEND} id="dhask" onclick={() => ask(G.cli)} disabled={G.busy || !who}>Pedir IP</button>
      <button class={ACT} id="dhrenew" onclick={() => renew(G.cli)} disabled={G.busy || !who?.lease} title="REQUEST unicast al servidor, como a mitad de la concesión">Renovar</button>
      <button class={ACT} id="dhrel" onclick={() => release(G.cli)} disabled={G.busy || !who?.lease}>Liberar</button>
      <label class={LBL}>Velocidad
        <select class="appearance-auto" bind:value={UI.speed}>
          <option value={0.5}>lenta</option><option value={1}>normal</option><option value={2}>rápida</option>
        </select>
      </label>
    </div>
    <div class="flex flex-wrap gap-1.5 items-center py-2 px-3 border-b border-line" data-time-row>
      <span class="text-[13.5px] text-mute mr-1">Reloj <code class="text-ink font-bold">{clock(G.S.sc.now)}</code></span>
      <button class={TIME} onclick={() => advance(1800)} disabled={G.busy} data-time="30m">+30 min</button>
      <button class={TIME} onclick={() => advance(3600)} disabled={G.busy} data-time="1h">+1 h</button>
      <button class={TIME} onclick={() => advance(nxt)} disabled={G.busy || !nxt} data-time="next" title="Hasta la próxima renovación, rebind o caducidad">{nxt ? `Siguiente aviso (+${dur(nxt)})` : 'Nada pendiente'}</button>
      <button class={TIME} onclick={() => advance(86400)} disabled={G.busy} data-time="1d">+1 día</button>
    </div>

    <div class={LOG} aria-live="polite">
      {#if G.msgs.length && !G.busy}
        <p class="m-0 mb-1.5 text-[14px] font-bold">Mensajes del último intercambio <span class="font-normal text-mute">(pulsa uno para ver sus campos)</span></p>
        <ol class="list-none m-0 mb-3 p-0 grid gap-1" data-msgs>
          {#each G.msgs as m (m.n)}
            <li>
              <button class={['w-full text-left grid gap-0.5 py-1.5 px-2.5 rounded-lg border-[1.5px] cursor-pointer text-[13.5px]', G.msel === m.n ? 'border-acc bg-acc-t' : 'border-line bg-sheet']} onclick={() => show(m)} data-msgi={m.n}>
                <span><b class={KC[m.t]}>{m.n}. DHCP{m.t}</b>: {nameOf(m.from)} → {m.to === '*' ? 'todos (broadcast)' : nameOf(m.to)}{m.drop ? ' (lo tira el switch)' : ''}</span>
                <span class="text-[12.5px] text-ink-2">IP <code class="text-[12px]">{m.sip}:{m.sport}</code> a <code class="text-[12px]">{m.dip}:{m.dport}</code>{m.yiaddr !== '0.0.0.0' ? `; ofrece ${m.yiaddr}` : ''}{m.giaddr !== '0.0.0.0' ? `; giaddr ${m.giaddr}` : ''}</span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}
      {#if !G.hist.length}
        <p class={P}>Elige un equipo y pulsa <b>Pedir IP</b>. Luego mueve el <b>reloj</b> para ver cómo renueva su concesión. Si apagas el servidor (en su ficha), verás qué pasa cuando nadie renueva.</p>
      {:else}
        <ul class="list-none m-0 p-0 grid gap-1" data-hist>
          {#each [...G.hist].reverse() as p (p.id)}
            <li class={[LI, p.ok ? 'border-l-ok' : 'border-l-bad']}>
              <b>{p.who ? `${nameOf(p.who)} ${ACTN[p.act]}` : 'Reloj'} <span class="font-normal text-mute text-[13px]">{clock(p.at)}</span></b>
              <span class="text-ink-2">{p.txt}.</span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
