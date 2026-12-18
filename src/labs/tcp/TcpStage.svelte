<script lang="ts">
  // El diagrama de escalera: cliente a la izquierda, servidor a la derecha y el tiempo hacia abajo. Cada segmento
  // es una flecha con sus flags y sus números; al pulsarla se ven todos sus campos en la tira de abajo.
  import { G, ALL, ev, host, conn, nameOf, segKind, svcName, ms, clock, sockets } from './store.svelte';
  import { pickSeg } from './run.svelte';
  import { layout, ends, W, XC, XS, DROP, GAP } from './ladder';
  import { UI } from '../shell/ui.svelte';
  import type { TSeg, TState } from '../../engine/tcp';

  const S = $derived(G.S.sc);
  const c = $derived(conn(G.cid));
  const L = $derived(c ? layout(c.segs) : { y: [], h: 300 });
  const vis = $derived(c ? c.segs.slice(0, Math.min(G.shown, c.segs.length)) : []);
  const seg = $derived(c?.segs.find((s) => s.n === G.seg) ?? null);
  const server = $derived(host('srv'));
  const listening = $derived(server ? server.svcs.filter((s) => s.on).length : 0);
  let box = $state<HTMLDivElement>();

  function pickHost(id: string) {
    G.sel = id;
    ev('sel-' + id);
    UI.side = 'ficha';
  }
  // al aparecer un segmento nuevo, que se vea
  $effect(() => {
    const n = G.shown;
    if (!box || !c || n >= ALL) return;
    const y = L.y[Math.min(n, c.segs.length - 1)];
    if (y == null) return;
    const svg = box.querySelector('svg');
    if (!svg) return;
    const k = svg.clientWidth / W;
    const want = (y + 80) * k - box.clientHeight;
    if (box.scrollTop < want) box.scrollTo({ top: want, behavior: 'smooth' });
  });

  // ---------- colores ----------
  const KC: Record<string, string> = { syn: 'acc', synack: 'acc', ack: 'acc', 'data-c': 'ok', 'data-s': 'ok', fin: 'warn', rst: 'bad', udp: 'l4', icmp: 'bad', lost: 'mute' };
  const STROKE: Record<string, string> = { acc: 'stroke-acc', ok: 'stroke-ok', warn: 'stroke-warn', bad: 'stroke-bad', l4: 'stroke-l4', mute: 'stroke-mute' };
  const PILL: Record<string, string> = { acc: 'fill-acc', ok: 'fill-ok', warn: 'fill-warn', bad: 'fill-bad', l4: 'fill-l4', mute: 'fill-paper-3' };
  const PTXT: Record<string, string> = { acc: 'fill-on-color', ok: 'fill-on-color', warn: 'fill-ink', bad: 'fill-on-color', l4: 'fill-ink', mute: 'fill-ink' };
  const kOf = (s: TSeg) => (s.lost ? 'lost' : segKind(s));
  const label = (s: TSeg) => {
    if (s.proto === 'icmp') return 'ICMP puerto inalcanzable';
    if (s.proto === 'udp') return `UDP ${s.len} bytes`;
    return `${s.flags.join(', ')}  seq ${s.seq}${s.flags.includes('ACK') ? `  ack ${s.ack}` : ''}${s.len ? `  len ${s.len}` : ''}`;
  };
  const pw = (t: string) => t.length * 7.3 + 22;

  /** dónde cambia el estado de cada lado */
  const stChanges = $derived.by(() => {
    if (!c || c.proto !== 'tcp') return [] as { side: 'c' | 's'; y: number; st: TState }[];
    const out: { side: 'c' | 's'; y: number; st: TState }[] = [];
    let pc: TState = 'CLOSED',
      ps: TState = initS;
    vis.forEach((s, k) => {
      const y = L.y[k] + (s.lost ? 0 : DROP);
      if (s.st[0] !== pc) out.push({ side: 'c', y: s.dir === 'cs' ? L.y[k] : y, st: s.st[0] });
      if (s.st[1] !== ps) out.push({ side: 's', y: s.dir === 'sc' ? L.y[k] : y, st: s.st[1] });
      pc = s.st[0];
      ps = s.st[1];
    });
    return out;
  });
  const first = $derived(c?.segs[0]);
  const initS = $derived<TState>(first?.st[1] === 'LISTEN' ? 'LISTEN' : 'CLOSED');
  const ST_K: Record<string, string> = { ESTABLISHED: 'fill-ok-t stroke-ok', LISTEN: 'fill-sheet-2 stroke-line-2', CLOSED: 'fill-paper-2 stroke-line-2', 'TIME-WAIT': 'fill-warn-t stroke-warn', 'SYN-SENT': 'fill-acc-t stroke-acc', 'SYN-RECEIVED': 'fill-acc-t stroke-acc' };
  const stCls = (st: string) => ST_K[st] ?? 'fill-warn-t stroke-warn';

  const cliH = $derived(c ? host(c.cli) : undefined);
  const srvH = $derived(c ? host(c.srv) : undefined);
  const svcOfC = $derived(c?.svc ? srvH?.svcs.find((s) => s.id === c.svc) : undefined);
  const loop = $derived(!!c && c.cli === c.srv);

  // ---------- la tira de campos ----------
  const FL = ['URG', 'ACK', 'PSH', 'RST', 'SYN', 'FIN'];
  const realSeq = (s: TSeg) => (c ? ((s.dir === 'cs' ? c.isn[0] : c.isn[1]) + s.seq) % 4294967296 : 0);
  const realAck = (s: TSeg) => (c ? ((s.dir === 'cs' ? c.isn[1] : c.isn[0]) + s.ack) % 4294967296 : 0);
  const csum = (s: TSeg) => '0x' + ((s.sport * 31 + s.dport * 17 + s.len * 7 + s.n * 131) % 65536).toString(16).padStart(4, '0');
  const KN: Record<string, [string, string]> = {
    syn: ['SYN', 'bg-acc text-on-color'],
    synack: ['SYN-ACK', 'bg-acc text-on-color'],
    ack: ['ACK', 'bg-acc-t text-acc-d'],
    'data-c': ['Datos', 'bg-ok text-on-color'],
    'data-s': ['Datos', 'bg-ok text-on-color'],
    fin: ['FIN', 'bg-warn text-ink'],
    rst: ['RST', 'bg-bad text-on-color'],
    udp: ['UDP', 'bg-l4 text-ink'],
    icmp: ['ICMP', 'bg-bad text-on-color'],
  };
  const CELL = 'rounded-lg border-[1.5px] py-px px-2 min-w-0 flex gap-x-2 items-baseline bg-sheet-2 border-line';
  const CK = 'text-[11.5px] font-bold whitespace-nowrap';
  const CV = 'text-[13px] max-sm:text-[12px] font-bold bg-transparent p-0 ml-auto';
  const fwState = $derived(server ? (server.fw.on ? `activo, ${server.fw.def === 'drop' ? 'descarta' : 'deja pasar'} lo demás` : 'inactivo') : '');
  const myRole = (id: string) => (c ? (c.cli === id && c.srv === id ? 'cliente y servidor' : c.cli === id ? 'cliente' : c.srv === id ? 'servidor' : '') : '');
  const NODE = 'flex gap-2 items-center py-1.5 px-3 rounded-xl border-[1.5px] bg-sheet text-left cursor-pointer hover:border-ink min-w-0';
  /** la hora de cada segmento, como la columna Time de Wireshark: pasado el segundo, con cuatro decimales */
  const at = (t: number) => (t >= 1000 && t % 1000 ? `${(t / 1000).toFixed(4).replace('.', ',')} s` : ms(t));
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-4 gap-y-1 items-center" aria-live="polite" data-tcp-bar>
  <span class="flex gap-1.5 items-baseline"><span class="text-[13px] text-mute">Reloj</span><code class="text-[14.5px] font-bold" data-clock>{clock(S.now)}</code></span>
  {#if server}
    <span class="text-[13.5px] text-ink-2">Servidor: <b class={server.on ? 'text-ok-ink' : 'text-bad-ink'}>{server.on ? `${listening} servicios en marcha` : 'apagado'}</b></span>
    <span class="text-[13.5px] text-ink-2">Cortafuegos: <b class={server.fw.on ? 'text-warn-ink' : 'text-ink-2'}>{fwState}</b>{#if server.fw.on && server.fw.rules.length}, {server.fw.rules.length} regla{server.fw.rules.length > 1 ? 's' : ''}{/if}</span>
  {/if}
  {#if G.last}
    <span class={['rounded-md border py-0.5 px-2 text-[13.5px] min-w-0', G.last.ok ? 'border-ok bg-ok-t' : 'border-bad bg-bad-t']} data-last={G.last.ok ? 'ok' : 'fail'}>
      <b>{G.last.ok ? '✓' : '✕'} {nameOf(G.last.who)}:</b> <span class="text-[13px] break-words">{G.last.txt}</span>
    </span>
  {/if}
</div>

<div class="flex flex-wrap gap-2 py-2 px-3 border-b border-line" data-hosts>
  {#each S.hosts as h (h.id)}
    {@const role = myRole(h.id)}
    <button class={[NODE, G.sel === h.id ? 'border-acc' : role ? 'border-ink-2' : 'border-line', !h.on && 'opacity-60']} onclick={() => pickHost(h.id)} data-node={h.id}>
      <span class={['flex-none size-2.5 rounded-full', h.on ? 'bg-ok' : 'bg-bad']} aria-hidden="true"></span>
      <span class="grid leading-tight min-w-0">
        <b class="text-[15px]">{h.name} <span class="font-normal text-[12px] text-mute">{h.os === 'windows' ? 'Windows' : h.id === 'srv' ? 'Debian' : 'Linux'}</span></b>
        <code class="text-[13px]">{h.ip}</code>
      </span>
      {#if role}<span class="ml-1 rounded-md bg-paper-2 py-px px-1.5 text-[12px] font-semibold text-ink-2">{role}</span>{/if}
      <span class="text-[12px] text-mute whitespace-nowrap">{sockets(S, h.id).filter((s) => s.st === 'LISTEN' || s.st === 'UNCONN').length} en escucha</span>
    </button>
  {/each}
</div>

<div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden max-sm:overflow-x-auto" bind:this={box} data-ladder>
  <svg viewBox="0 0 {W} {L.h}" class="w-full block select-none max-sm:min-w-[720px]" role="group" aria-label="Diagrama de los segmentos entre cliente y servidor">
    {#if !c}
      <text x={W / 2} y="120" text-anchor="middle" class="font-display font-bold text-[22px] fill-ink">Cliente a la izquierda, servidor a la derecha</text>
      <text x={W / 2} y="152" text-anchor="middle" class="font-body text-[16px] fill-mute">Elige quién se conecta y a qué puerto en Pruébalo tú, y pulsa Conectar.</text>
      <text x={W / 2} y="178" text-anchor="middle" class="font-body text-[16px] fill-mute">Cada segmento bajará como una flecha: el tiempo corre hacia abajo.</text>
    {:else}
      <!-- cabeceras: quién es cada lado y su socket -->
      {#each [{ x: XC, h: cliH, ip: c.cip, port: c.cport, who: c.prog, k: 'cliente' }, { x: XS, h: srvH, ip: c.sip, port: c.sport, who: svcOfC?.proc ?? (c.res === 'refused' || c.res === 'icmp' ? 'nadie escucha' : '¿?'), k: 'servidor' }] as e (e.k)}
        <g class="cursor-pointer" role="button" tabindex="-1" onclick={() => e.h && pickHost(e.h.id)} onkeydown={() => {}} data-end={e.k}>
          <rect x={e.x - 130} y="10" width="260" height="68" rx="12" class="fill-sheet stroke-line-2 stroke-[1.4]" />
          <text x={e.x} y="33" text-anchor="middle" class="font-display font-bold text-[17px] fill-ink">{e.h?.name ?? e.ip}{loop ? (e.k === 'cliente' ? ' (cliente)' : ' (servidor)') : ''}</text>
          <text x={e.x} y="54" text-anchor="middle" class="font-mono text-[15px] font-bold fill-ink">{e.ip}:<tspan class={e.k === 'cliente' ? 'fill-acc-d' : 'fill-ok-ink'}>{e.port}</tspan></text>
          <text x={e.x} y="71" text-anchor="middle" class={['font-body text-[12.5px]', e.who === 'nadie escucha' ? 'fill-bad-ink font-bold' : 'fill-mute']}>{e.k === 'servidor' ? (svcName(c.sport, c.proto) ? `${c.sport}/${c.proto} (${svcName(c.sport, c.proto)}): ` : '') : 'programa: '}{e.who}</text>
        </g>
      {/each}
      <!-- las dos líneas de tiempo -->
      <line x1={XC} y1="80" x2={XC} y2={L.h - 6} class="stroke-line-2 stroke-2" />
      <line x1={XS} y1="80" x2={XS} y2={L.h - 6} class="stroke-line-2 stroke-2" />
      {#if c.proto === 'tcp'}
        {#each [{ x: XC - 12, a: 'end', st: 'CLOSED' }, { x: XS + 12, a: 'start', st: initS }] as e (e.a)}
          {@const w = pw(e.st) - 8}
          <rect x={e.a === 'end' ? e.x - w : e.x} y="88" width={w} height="20" rx="6" class={[stCls(e.st), 'stroke-[1.2]']} />
          <text x={e.a === 'end' ? e.x - w / 2 : e.x + w / 2} y="102" text-anchor="middle" class="font-mono text-[11.5px] font-bold fill-ink">{e.st}</text>
        {/each}
      {:else}
        <text x={W / 2} y="102" text-anchor="middle" class="font-body text-[13px] fill-mute">UDP: sin conexión ni estados. Cada datagrama va por su cuenta.</text>
      {/if}

      {#each vis as s, k (s.n)}
        {@const y0 = L.y[k]}
        {@const e = ends(s, y0)}
        {@const kk = KC[kOf(s)]}
        {@const t = label(s)}
        {@const w = pw(t) + (s.lost ? 64 : 0) + (s.retx ? 70 : s.dup ? 76 : 0)}
        {@const mx = (e.x1 + e.x2) / 2}
        {@const my = (e.y1 + e.y2) / 2}
        {@const sel = G.seg === s.n}
        {#if s.gap}
          <line x1={XC} y1={y0 - GAP / 2 - 4} x2={XS} y2={y0 - GAP / 2 - 4} class="stroke-line-2 stroke-[1.4] [stroke-dasharray:5_5]" />
          <rect x={W / 2 - pw(s.gap) / 2 - 16} y={y0 - GAP / 2 - 15} width={pw(s.gap) + 34} height="22" rx="11" class="fill-paper-2 stroke-line-2" />
          <g transform="translate({W / 2 - pw(s.gap) / 2 - 4} {y0 - GAP / 2 - 4})" class="fill-none stroke-ink-2 stroke-[1.6]" aria-hidden="true"><circle r="6" /><path d="M0 -3.2V0l2.4 1.6" stroke-linecap="round" /></g>
          <text x={W / 2 + 9} y={y0 - GAP / 2} text-anchor="middle" class="font-body font-semibold text-[13px] fill-ink-2">{s.gap}</text>
        {/if}
        <g class="cursor-pointer outline-none group" role="button" tabindex="0" aria-label={`Segmento ${s.n}: ${t}${s.lost ? ', perdido' : ''}`} onclick={() => pickSeg(s.n)} onkeydown={(ev2) => (ev2.key === 'Enter' || ev2.key === ' ') && pickSeg(s.n)} data-seg={s.n} data-kind={segKind(s)} data-lost={s.lost ? 1 : undefined}>
          <text x="14" y={y0 + 6} class="font-mono text-[12px] fill-mute">{at(s.t)}</text>
          <line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} class="stroke-transparent stroke-[18]" />
          <line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} class={[STROKE[kk], sel ? 'stroke-[3.6]' : 'stroke-[2.2]', s.lost && '[stroke-dasharray:7_5]']} />
          {#if s.lost}
            <path d="M{e.x2 - 8} {e.y2 - 8} L{e.x2 + 8} {e.y2 + 8} M{e.x2 + 8} {e.y2 - 8} L{e.x2 - 8} {e.y2 + 8}" class="stroke-bad stroke-[3.2]" />
            {#if s.fw}<text x={e.x2} y={e.y2 + 24} text-anchor="middle" class="font-body text-[12px] font-bold fill-bad-ink">cortafuegos</text>{/if}
          {:else}
            {@const dx = s.dir === 'cs' ? -1 : 1}
            <path d="M{e.x2} {e.y2} l{dx * 11} -7 l0 9z" class={[PILL[kk]]} />
          {/if}
          <rect x={mx - w / 2} y={my - 11} width={w} height="22" rx="11" class={[PILL[kk], sel ? 'stroke-ink stroke-2' : 'stroke-transparent', 'group-hover:stroke-ink-2 group-focus-visible:stroke-ink']} />
          <text x={mx} y={my + 4.5} text-anchor="middle" class={['font-mono text-[12.5px] font-bold', PTXT[kk]]}>{s.lost ? '✕ perdido  ' : ''}{t}{s.retx ? '  (repetido)' : s.dup ? '  (duplicado)' : ''}</text>
          {#if s.data}
            <text x={mx} y={my + 26} text-anchor="middle" class="font-mono text-[12px] fill-ink-2">«{s.data.length > 46 ? s.data.slice(0, 45) + '…' : s.data}»</text>
          {/if}
        </g>
      {/each}
      {#each stChanges as x, k (k)}
        {@const w = pw(x.st) - 8}
        {@const left = x.side === 'c'}
        <g class="pointer-events-none" data-state={`${x.side}-${x.st}`}>
          <rect x={left ? XC - 12 - w : XS + 12} y={x.y - 10} width={w} height="20" rx="6" class={[stCls(x.st), 'stroke-[1.2]']} />
          <text x={left ? XC - 12 - w / 2 : XS + 12 + w / 2} y={x.y + 4} text-anchor="middle" class="font-mono text-[11.5px] font-bold fill-ink">{x.st}</text>
        </g>
      {/each}
    {/if}
    <g id="pk-tcp"></g>
  </svg>
</div>

<div class="py-1.5 px-3 border-t border-line bg-sheet min-h-[58px] grid gap-1" aria-live="polite" data-seg-strip>
  {#if seg && c}
    {@const k = segKind(seg)}
    {@const kn = KN[k]}
    <div class="flex flex-wrap gap-x-3 gap-y-0.5 items-baseline">
      <span class={['rounded-md py-0.5 px-2 font-mono text-[13.5px] font-bold', seg.lost ? 'bg-paper-3 text-ink' : kn[1]]}>{seg.lost ? 'Perdido: ' : ''}{kn[0]}</span>
      <span class="text-[12.5px] text-ink-2">{seg.n}.º segmento, de {nameOf(seg.dir === 'cs' ? c.cli : c.srv)} a {nameOf(seg.dir === 'cs' ? c.srv : c.cli)}, a los {ms(seg.t)}</span>
      <span class="text-[12.5px] text-mute">IP {seg.sip} → {seg.dip}, protocolo {seg.proto === 'tcp' ? '6 (TCP)' : seg.proto === 'udp' ? '17 (UDP)' : '1 (ICMP)'}</span>
    </div>
    {#if seg.proto === 'tcp'}
      <div class="grid grid-cols-[repeat(4,minmax(0,1fr))] max-md:grid-cols-2 gap-1" data-fields="tcp">
        <div class={CELL} data-cell="sport"><span class="{CK} text-l4">Puerto origen</span><code class={CV}>{seg.sport}</code></div>
        <div class={CELL} data-cell="dport"><span class="{CK} text-l4">Puerto destino</span><code class={CV}>{seg.dport}{svcName(seg.dport, 'tcp') ? ` ${svcName(seg.dport, 'tcp')}` : ''}</code></div>
        <div class={CELL} data-cell="seq" title={`Número real: ${realSeq(seg)}`}><span class="{CK} text-acc-d">N.º de secuencia</span><code class={CV}>{seg.seq}</code></div>
        <div class={CELL} data-cell="ack" title={seg.flags.includes('ACK') ? `Número real: ${realAck(seg)}` : ''}><span class="{CK} text-acc-d">N.º de ACK</span><code class={CV}>{seg.flags.includes('ACK') ? seg.ack : 'no va'}</code></div>
        <div class="{CELL} col-span-2 max-md:col-span-2" data-cell="flags">
          <span class="{CK} text-ink-2">Flags</span>
          <span class="ml-auto flex gap-1">
            {#each FL as f (f)}<span class={['rounded py-px px-1 font-mono text-[11.5px] font-bold border', seg.flags.includes(f) ? 'bg-ink text-paper border-ink' : 'text-mute border-line']} data-flag={f} data-on={seg.flags.includes(f) ? 1 : 0}>{f}</span>{/each}
          </span>
        </div>
        <div class={CELL} data-cell="win"><span class="{CK} text-ink-2">Ventana</span><code class={CV}>{seg.win}</code></div>
        <div class={[CELL, seg.len ? 'bg-ok-t border-ok' : '']} data-cell="data"><span class="{CK} text-ok-ink">Datos</span><code class="{CV} truncate min-w-0" title={seg.data}>{seg.len ? `${seg.len} bytes` : 'ninguno'}</code></div>
      </div>
    {:else if seg.proto === 'udp'}
      <div class="grid grid-cols-[repeat(5,minmax(0,1fr))] max-md:grid-cols-2 gap-1" data-fields="udp">
        <div class={CELL} data-cell="sport"><span class="{CK} text-l4">Puerto origen</span><code class={CV}>{seg.sport}</code></div>
        <div class={CELL} data-cell="dport"><span class="{CK} text-l4">Puerto destino</span><code class={CV}>{seg.dport}{svcName(seg.dport, 'udp') ? ` ${svcName(seg.dport, 'udp')}` : ''}</code></div>
        <div class={CELL} data-cell="ulen"><span class="{CK} text-ink-2">Longitud</span><code class={CV}>{8 + seg.len}</code></div>
        <div class={CELL} data-cell="csum"><span class="{CK} text-ink-2">Checksum</span><code class={CV}>{csum(seg)}</code></div>
        <div class="{CELL} bg-ok-t border-ok" data-cell="data"><span class="{CK} text-ok-ink">Datos</span><code class={CV}>{seg.len} bytes</code></div>
      </div>
    {:else}
      <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] max-md:grid-cols-1 gap-1" data-fields="icmp">
        <div class="{CELL} bg-bad-t border-bad" data-cell="icmp"><span class="{CK} text-bad-ink">ICMP</span><code class={CV}>{seg.icmp}</code></div>
        <div class={CELL} data-cell="inner"><span class="{CK} text-ink-2">Lleva dentro</span><span class="text-[12.5px] ml-auto text-ink-2 truncate">{seg.data}</span></div>
      </div>
    {/if}
    <div class="flex flex-wrap gap-1.5 items-center text-[12.5px]">
      {#if seg.opts}<span class="rounded-md border border-line bg-sheet-2 py-px px-1.5"><span class="text-mute">opciones:</span> <b>{seg.opts}</b></span>{/if}
      {#if seg.data}<span class="rounded-md border border-line bg-sheet-2 py-px px-1.5 min-w-0 break-words"><span class="text-mute">contenido:</span> <b class="font-mono">{seg.data}</b></span>{/if}
      <span class="text-ink-2">{@html seg.note}</span>
    </div>
  {:else}
    <p class="m-0 text-[13.5px] text-mute">Pulsa una flecha para ver los campos de ese segmento: los <b class="text-ink-2">puertos</b> de origen y destino, el <b class="text-ink-2">número de secuencia</b> (qué bytes lleva), el <b class="text-ink-2">ACK</b> (hasta dónde ha recibido), las <b class="text-ink-2">flags</b> (SYN, ACK, FIN, RST…) y los <b class="text-ink-2">datos</b>. En UDP, solo puertos, longitud y checksum.</p>
  {/if}
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none min-w-7 h-7 px-1 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{#if G.capN === 'reloj'}<svg viewBox="0 0 16 16" class="size-4 fill-none stroke-current stroke-[1.8]" aria-label="esperando"><circle cx="8" cy="8" r="6" /><path d="M8 4.6V8l2.6 1.7" stroke-linecap="round" /></svg>{:else}{G.capN}{/if}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Elige un cliente y un puerto en <b>Pruébalo tú</b> y pulsa <b>Conectar</b>: verás el saludo en tres pasos de TCP, o un datagrama UDP. Después manda datos, pierde algún segmento a propósito y cierra la conexión.'}</p>
</div>

<style>
  :global(#pk-tcp .pkt .bd) { fill: var(--ink); }
  :global(#pk-tcp .pkt path) { stroke: var(--paper); }
  :global(#pk-tcp .pkt.syn .bd), :global(#pk-tcp .pkt.synack .bd), :global(#pk-tcp .pkt.ack .bd) { fill: var(--acc); }
  :global(#pk-tcp .pkt.data-c .bd), :global(#pk-tcp .pkt.data-s .bd) { fill: var(--ok); }
  :global(#pk-tcp .pkt.fin .bd) { fill: var(--warn); }
  :global(#pk-tcp .pkt.fin path) { stroke: var(--ink); }
  :global(#pk-tcp .pkt.rst .bd), :global(#pk-tcp .pkt.icmp .bd) { fill: var(--bad); }
  :global(#pk-tcp .pkt.udp .bd) { fill: var(--l4); }
  :global(#pk-tcp .pkt.udp path) { stroke: var(--ink); }
  :global(#pk-tcp .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-tcp .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-tcp .pkt .lb text) { font-family: var(--fm); font-size: 11.5px; fill: var(--paper); }
</style>
