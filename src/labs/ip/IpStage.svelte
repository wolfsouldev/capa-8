<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { IP, iev, host, router, netColors, netKey, SW, INET, WAN } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { maskIp, isIp } from '../../engine/ipv4';

  const S = $derived(IP.S);
  const R = $derived(router());
  const cols = $derived(netColors());
  const groups = $derived(Object.entries(cols).map(([k, c]) => ({ k, c, names: S.hosts.filter((h) => netKey(h) === k).map((h) => h.name) })));
  const CW = 224,
    CH = 74;

  function pick(id: string) {
    IP.sel = id;
    iev.add('sel-' + id);
    UI.side = 'ficha';
  }
  /** octetos de una IP marcando cuáles son de red con ese prefijo */
  const parts = (ip: string, p: number) => ip.split('.').map((t, q) => ({ t, k: p >= (q + 1) * 8 ? 'n' : p > q * 8 ? 'np' : '' }));
  const lk = $derived(IP.look);
  const who = $derived(lk ? host(lk.who)?.name : '');
</script>

<div class="top" aria-live="polite">
  {#if lk}
    <div class="look" class:same={lk.same} data-look={lk.same ? 'same' : 'other'}>
      <p class="lt"><b>{who}</b> compara con su máscara: <code>/{lk.prefix}</code> = <code>{maskIp(lk.prefix)}</code></p>
      <div class="rows">
        <span class="rl">su IP</span>
        <code class="ipx">{#each parts(lk.ip, lk.prefix) as o, q}<span class={o.k}>{o.t}</span>{q < 3 ? '.' : ''}{/each}</code>
        <span class="rn">red <code>{lk.myNet}</code></span>
        <span class="rl">destino</span>
        <code class="ipx">{#each parts(lk.dst, lk.prefix) as o, q}<span class={o.k}>{o.t}</span>{q < 3 ? '.' : ''}{/each}</code>
        <span class="rn">red <code>{lk.dstNet}</code></span>
      </div>
      <p class="vd">{lk.same ? 'Las dos redes coinciden: misma red.' : 'Las redes no coinciden: es otra red.'}</p>
    </div>
  {:else if groups.length}
    <div class="nets">
      <span class="nl">Redes según cada equipo</span>
      {#each groups as g (g.k)}<span class="ng {g.c}" data-net={g.k}><i aria-hidden="true"></i><code>{g.k}</code> {g.names.join(', ')}</span>{/each}
    </div>
  {:else}
    <p class="nets nl">Ningún equipo tiene IP todavía.</p>
  {/if}
</div>

<div class="pan" use:pan={'#pk-ip > *|.coach'}>
  <svg viewBox="0 0 1000 560" class="ipmap" role="group" aria-label="Red del aula: equipos conectados a un switch">
    <defs>
      <filter id="ish" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#if R && S.internet}
      <path d="M{R.x} {R.y}L{INET.x} {INET.y}" class="cb wan" />
    {/if}
    {#each S.hosts as h (h.id)}<path d="M{h.x} {h.y}L{SW.x} {SW.y}" class="cb" />{/each}

    {#if S.internet}
      <g class="inet" class:in={IP.mark.inet === 'in'} class:ok={IP.mark.inet === 'ok'} class:bad={IP.mark.inet === 'bad'} data-inet>
        <path d="M{INET.x - 70} {INET.y + 26}h128a30 30 0 0 0 0-60 42 42 0 0 0-78-14 32 32 0 0 0-50 74z" class="cl" />
        <text x={INET.x - 6} y={INET.y + 2} class="cn">Internet</text>
        <text x={INET.x - 6} y={INET.y + 46} class="cs">{WAN[0].name}, {WAN[0].ip}</text>
      </g>
    {/if}

    <g class="sw" aria-hidden="true">
      <rect x={SW.x - 90} y={SW.y - 24} width="180" height="48" rx="9" class="swb" filter="url(#ish)" />
      {#each Array(8) as _, i}<rect x={SW.x - 76 + i * 19} y={SW.y - 4} width="13" height="9" rx="2" class="led" class:on={i < S.hosts.length} />{/each}
      <text x={SW.x - 76} y={SW.y - 10} class="swn">SWITCH DEL AULA</text>
    </g>

    {#each S.hosts as h (h.id)}
      {@const k = netKey(h)}
      {@const mk = IP.mark[h.id]}
      <g
        class="dv {cols[k] ?? 'none'}"
        class:sel={IP.sel === h.id}
        class:ok={mk === 'ok'}
        class:bad={mk === 'bad'}
        class:warn={mk === 'warn'}
        class:in={mk === 'in'}
        data-host={h.id}
        role="button"
        tabindex="0"
        aria-label={`${h.name}, ${h.ip ? h.ip + '/' + h.prefix : 'sin IP'}`}
        onclick={() => pick(h.id)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(h.id)}
      >
        <rect x={h.x - CW / 2} y={h.y - CH / 2} width={CW} height={CH} rx="11" class="bx" filter="url(#ish)" />
        <rect x={h.x - CW / 2} y={h.y - CH / 2} width="9" height={CH} rx="4" class="nb" />
        <rect x={h.x - CW / 2 + 18} y={h.y - 18} width="36" height="36" rx="8" class="tile" />
        <g class="gl">{@html glyph(h.kind === 'pc' ? 'pc' : h.kind === 'printer' ? 'printer' : h.kind === 'router' ? 'router' : 'server', h.x - CW / 2 + 36, h.y)}</g>
        <text x={h.x - CW / 2 + 64} y={h.y - 13} class="dn">{h.name}</text>
        <text x={h.x - CW / 2 + 64} y={h.y + 6} class="di" class:no={!isIp(h.ip)}>{h.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</text>
        <text x={h.x - CW / 2 + 64} y={h.y + 23} class="dg">{h.kind === 'router' ? 'gateway del aula' : h.gw ? `gateway ${h.gw}` : 'sin gateway'}</text>
      </g>
    {/each}
    <g id="pk-ip"></g>
  </svg>
</div>

<div class="cap" aria-live="polite">
  <span class="n">{IP.capN}</span>
  <p>{@html IP.cap || 'Usa <b>Pruébalo tú</b> para hacer un ping. Pulsa un equipo para ver su configuración.'}</p>
</div>
