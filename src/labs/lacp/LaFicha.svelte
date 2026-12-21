<script lang="ts">
  import { G, gev, ana, shareNow, sw, host, linkOf, nameOf, ends, between, toggleLink, toggleMute, setSpeed, FLAG, BOND_TXT, MODE_TXT } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { ifName, macDots, physUp, linkAt, far, endName, stpRole, linkUse, type Speed } from '../../engine/lacp';

  const A = $derived(ana());
  const SH = $derived(shareNow(A));
  const lid = $derived(G.sel?.startsWith('link:') ? G.sel.slice(5) : null);
  const L = $derived(lid ? linkOf(lid) : null);
  const S = $derived(G.sel && !lid ? sw(G.sel) : undefined);
  const Hh = $derived(G.sel && !lid ? host(G.sel) : undefined);
  function open(id: string) {
    G.tab = id;
    UI.view = 'switch';
    gev.add('open-panel');
  }
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  const FCL: Record<string, string> = { P: 'text-ok-ink', I: 'text-warn-ink', s: 'text-warn-ink', E: 'text-bad-ink', D: 'text-mute', '-': 'text-ink-2' };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if L}
    {@const live = physUp(G.S, L)}
    {@const e = A.edges.find((x) => x.links.includes(L))}
    {@const blk = !!e && A.blocked.includes(e)}
    <h3 class={H3}>Cable</h3>
    <p class="m-0">{ends(L)}</p>
    <dl class={DL}>
      <dt class="text-mute">Velocidad</dt>
      <dd class="m-0">
        <select class="appearance-auto" value={L.speed} onchange={(ev) => setSpeed(L.id, +(ev.target as HTMLSelectElement).value as Speed)} data-speed={L.id}><option value={1000}>1 Gb/s</option><option value={100}>100 Mb/s</option></select>
      </dd>
      <dt class="text-mute">Ahora</dt>
      <dd class={['m-0 font-semibold', !live ? 'text-bad-ink' : L.mute != null ? 'text-warn-ink' : blk || !e ? 'text-warn-ink' : 'text-ok-ink']}>{!live ? 'cortado' : L.mute != null ? `muda desde hace ${Math.floor(G.clock - L.mute)} s` : blk ? 'bloqueado por STP' : !e ? 'fuera del canal, sin usar' : 'pasa tráfico'}</dd>
      <dt class="text-mute">Carga</dt><dd class="m-0 font-mono">{Math.round(linkUse(SH, L))} Mb/s</dd>
    </dl>
    {#if between(L)}
      <ul class="m-0 pl-5 text-[14px] grid gap-0.5">
        {#each [L.a, L.b] as en (en.dev)}
          {@const pi = A.ports[`${en.dev}:${en.port}`]}
          <li>{nameOf(en.dev)} {ifName(en.port)}: <b class={FCL[pi.flag]}>{pi.flag === '-' ? (e && stpRole(A, e, en.dev) === 'alt' ? 'bloqueado por STP' : 'sin canal') : FLAG[pi.flag][1]}</b>{pi.why && pi.flag !== 'P' ? `, ${pi.why}` : ''}</li>
        {/each}
      </ul>
    {/if}
    <div class="flex flex-wrap gap-2">
      <button class={['btn', L.down ? 'acc' : '']} onclick={() => toggleLink(L.id)} data-cut={L.id}>{L.down ? 'Enchufar el cable' : 'Cortar el cable'}</button>
      <button class="btn ghost" onclick={() => toggleMute(L.id)} disabled={!!L.down} data-mute={L.id}>{L.mute != null ? 'Reparar la avería' : 'Avería silenciosa'}</button>
    </div>
    <p class="m-0 text-[13.5px] text-mute">Un <b class="text-ink-2">corte</b> apaga la luz: los dos lados lo notan al momento. Una <b class="text-ink-2">avería silenciosa</b> (un transceptor que solo transmite en un sentido) deja la luz encendida: solo LACP lo descubre, cuando dejan de llegarle sus LACPDU.</p>
  {:else if S}
    <h3 class={H3}>{S.name}</h3>
    <dl class={DL}>
      <dt class="text-mute">MAC</dt><dd class="m-0 font-mono">{macDots(S.mac)}</dd>
      <dt class="text-mute">Reparto</dt><dd class="m-0 font-mono">{S.lb}</dd>
      <dt class="text-mute">STP</dt><dd class="m-0">{A.root === S.id ? 'es la raíz' : 'no es la raíz'}</dd>
    </dl>
    {#each A.groups.filter((g) => g.dev === S.id) as g (g.ch)}
      <p class="m-0 text-[14px]"><b class={g.err ? 'text-bad-ink' : g.up ? 'text-ok-ink' : 'text-warn-ink'}>Po{g.ch}</b> ({g.mode === 'mezcla' ? 'modos mezclados' : MODE_TXT[g.mode]}): {g.err ? 'err-disabled' : g.up ? `${g.bundled.length} cables dentro` : 'no sube'}{g.peer ? `, hacia ${nameOf(g.peer)}` : ''}</p>
    {/each}
    <ul class="list-none m-0 p-0 grid gap-1" data-ficha-ports>
      {#each S.ports.filter((p) => linkAt(G.S, S.id, p.n)) as p (p.n)}
        {@const k = `${S.id}:${p.n}`}
        {@const pi = A.ports[k]}
        {@const l = linkAt(G.S, S.id, p.n)!}
        <li class={['grid gap-0.5 py-1.5 px-2.5 rounded-lg border-[1.5px] text-[13.5px]', G.port === k ? 'border-acc bg-acc-t' : 'border-line bg-sheet']}>
          <span><b class="font-mono">{ifName(p.n)}</b> a {endName(G.S, far(l, S.id, p.n))}{p.ch ? ` (Po${p.ch}, ${p.mode}${p.fast ? ', rápido' : ''})` : ''}</span>
          <span class={FCL[pi.flag]}>{#if p.err}<b>err-disabled</b>: lo apagó el guard de EtherChannel. Arregla el otro lado y haz shutdown y no shutdown.{:else}{pi.flag === '-' ? (physUp(G.S, l) ? 'suelto, sin canal' : 'sin enlace') : FLAG[pi.flag][1]}{pi.why && pi.flag !== 'P' && pi.flag !== '-' ? `: ${pi.why}` : ''}{/if}</span>
        </li>
      {/each}
    </ul>
    <button class="btn" onclick={() => open(S.id)} data-open-panel>Abrir el panel del switch</button>
  {:else if Hh}
    {@const hi = A.hosts[Hh.id]}
    <h3 class={H3}>{Hh.name}</h3>
    <dl class={DL}>
      <dt class="text-mute">IP</dt><dd class="m-0 font-mono">{Hh.ip}/24</dd>
      {#each Hh.nics as n, i (n.name)}
        {@const l = linkAt(G.S, Hh.id, i)}
        <dt class="text-mute font-mono">{n.name}</dt><dd class="m-0">{l ? endName(G.S, far(l, Hh.id, i)) : 'sin cable'}{hi?.active.includes(i) ? '' : Hh.bond ? ' (de reserva)' : ''}</dd>
      {/each}
      {#if Hh.bond}<dt class="text-mute">bond0</dt><dd class="m-0">{BOND_TXT[Hh.bond.mode]}</dd>{/if}
    </dl>
    {#if Hh.bond}
      <p class={['m-0 text-[14px] font-semibold', hi.flap ? 'text-bad-ink' : hi.agg ? 'text-ok-ink' : 'text-ink-2']}>{hi.why}</p>
      <button class="btn" onclick={() => open(Hh.id)} data-open-panel>Configurar el bond</button>
    {:else}
      <p class="m-0 text-[14px] text-ink-2">Un PC con una sola tarjeta de 1 Gb/s. Descarga del servidor PVE.</p>
      {@const l = linkAt(G.S, Hh.id, 0)}
      {#if l}<button class={['btn', l.down ? 'acc' : '']} onclick={() => toggleLink(l.id)} data-cut={l.id}>{l.down ? 'Enchufar' : 'Desenchufar'}</button>{/if}
    {/if}
  {:else}
    <p class="m-0 text-ink-2">Pulsa un switch, un puerto (los círculos con letra) o un cable para ver su ficha.</p>
  {/if}
</div>
