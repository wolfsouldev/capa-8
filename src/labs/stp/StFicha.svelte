<script lang="ts">
  import { G, gev, topo, eff, sw, host, linkOf, nameOf, ends, between, toggleLink, setSpeed, peerOf, stName, ROLE, STATE } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { bidTxt, ifName, macDots, linkLive, COST, SPEED_TXT, fwdLinks, type Speed } from '../../engine/stp';

  const T = $derived(topo());
  const st = $derived(eff());
  const lid = $derived(G.sel?.startsWith('link:') ? G.sel.slice(5) : null);
  const L = $derived(lid ? linkOf(lid) : null);
  const S = $derived(G.sel && !lid ? sw(G.sel) : undefined);
  const Hh = $derived(G.sel && !lid ? host(G.sel) : undefined);
  function openSw(id: string) {
    G.swTab = id;
    UI.view = 'switch';
    gev.add('open-switch');
  }
  function showBpdu(k: string) {
    const pi = T.ports[k];
    const b = pi?.recv ?? pi?.send;
    if (b) {
      G.bpdu = { ...b, at: `${nameOf(pi.dev)} ${ifName(pi.n)}` };
      gev.add('bpdu-see-' + k);
    }
  }
  const SP: Speed[] = [10, 100, 1000, 10000];
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  const RC: Record<string, string> = { root: 'text-ok-ink', desig: 'text-acc-d', alt: 'text-warn-ink', backup: 'text-warn-ink' };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if L}
    {@const live = linkLive(G.S, L)}
    {@const on = fwdLinks(G.S, st).some((x) => x.id === L.id)}
    <h3 class={H3}>Cable</h3>
    <p class="m-0">{ends(L)}</p>
    <dl class={DL}>
      <dt class="text-mute">Velocidad</dt>
      <dd class="m-0">
        <select class="appearance-auto" value={L.speed} onchange={(e) => setSpeed(L.id, +(e.target as HTMLSelectElement).value as Speed)} data-speed={L.id}>
          {#each SP as v (v)}<option value={v}>{SPEED_TXT[v]} (coste {COST[v]})</option>{/each}
        </select>
      </dd>
      <dt class="text-mute">Ahora</dt>
      <dd class={['m-0 font-semibold', !live ? 'text-bad-ink' : on ? 'text-ok-ink' : 'text-warn-ink']}>{!live ? 'cortado' : on ? 'pasa tráfico' : 'bloqueado por STP (de reserva)'}</dd>
    </dl>
    {#if between(L) && G.S.mode !== 'off'}
      <ul class="m-0 pl-5 text-[14px] grid gap-0.5">
        {#each [L.a, L.b] as e (e.dev)}
          {@const k = `${e.dev}:${e.port}`}
          {@const pi = T.ports[k]}
          <li>{nameOf(e.dev)} {ifName(e.port)}: <b class={RC[pi?.role] ?? ''}>{ROLE[pi?.role ?? 'off'][1]}</b>, {STATE[st[k] ?? 'dis'][1]}</li>
        {/each}
      </ul>
    {/if}
    <button class={['btn', L.down ? 'acc' : '']} onclick={() => toggleLink(L.id)} data-cut={L.id}>{L.down ? 'Enchufar el cable' : 'Cortar el cable'}</button>
    <p class="m-0 text-[13.5px] text-mute">Con <b class="text-ink-2">Ping continuo</b> en marcha verás cuántos segundos tarda en volver a funcionar.</p>
  {:else if S && S.kind === 'mini'}
    <h3 class={H3}>{S.name}</h3>
    <p class="m-0">Un switch doméstico, de los de 15 dólares. <b>No habla STP</b>: ni manda BPDU ni bloquea nada. Pero deja pasar las BPDU de los demás como cualquier otra trama.</p>
    <p class="m-0 text-ink-2 text-[14px]">Si alguien lo enchufa con <b>dos cables</b> al mismo switch, cierra un bucle. Con STP, el switch de verdad lo nota (oye su propia BPDU por el otro puerto) y bloquea uno. Sin STP, tormenta.</p>
  {:else if S}
    {@const b = T.br[S.id]}
    <h3 class={H3}>{S.name}</h3>
    <dl class={DL}>
      <dt class="text-mute">Bridge ID</dt><dd class="m-0 font-mono font-bold">{bidTxt(S)}</dd>
      <dt class="text-mute">Prioridad</dt><dd class="m-0 font-mono">{S.prio}</dd>
      <dt class="text-mute">MAC</dt><dd class="m-0 font-mono">{macDots(S.mac)}</dd>
      {#if G.S.mode !== 'off' && b}
        <dt class="text-mute">Raíz</dt><dd class="m-0">{b.isRoot ? 'es él' : sw(b.rootId)?.name}</dd>
        {#if !b.isRoot}<dt class="text-mute">Coste a la raíz</dt><dd class="m-0 font-mono">{b.cost}</dd><dt class="text-mute">Puerto raíz</dt><dd class="m-0 font-mono">{b.rp ? ifName(b.rp) : 'ninguno'}</dd>{/if}
      {/if}
    </dl>
    <ul class="list-none m-0 p-0 grid gap-1" data-ficha-ports>
      {#each S.ports.filter((p) => T.ports[`${S.id}:${p.n}`]?.link) as p (p.n)}
        {@const k = `${S.id}:${p.n}`}
        {@const pi = T.ports[k]}
        {@const peer = peerOf(S.id, p.n)}
        <li class={['grid gap-0.5 py-1.5 px-2.5 rounded-lg border-[1.5px] text-[13.5px]', G.port === k ? 'border-acc bg-acc-t' : 'border-line bg-sheet']}>
          <span><b class="font-mono">{ifName(p.n)}</b> a {peer?.name ?? '?'}{p.edge ? ' (PortFast)' : ''}{p.guard ? ' (BPDU Guard)' : ''}</span>
          <span class="text-ink-2">
            {#if p.err}<b class="text-bad-ink">err-disabled</b>: lo apagó el BPDU Guard. Quita lo que no debe estar y haz shutdown y no shutdown.
            {:else if G.S.mode === 'off'}sin STP: reenvía siempre
            {:else}<b class={RC[pi.role] ?? ''}>{ROLE[pi.role][1]}</b>, {stName(st[k] ?? pi.state)}, coste {pi.cost}{/if}
          </span>
          {#if (pi.recv || pi.send) && G.S.mode !== 'off'}<button class="btn sm ghost justify-self-start" onclick={() => showBpdu(k)} data-show-bpdu={k}>Ver su BPDU</button>{/if}
        </li>
      {/each}
    </ul>
    <button class="btn" onclick={() => openSw(S.id)} data-open-switch>Abrir el panel del switch</button>
  {:else if Hh}
    {@const l = G.S.links.find((x) => x.a.dev === Hh.id || x.b.dev === Hh.id)}
    <h3 class={H3}>{Hh.name}</h3>
    <dl class={DL}>
      <dt class="text-mute">IP</dt><dd class="m-0 font-mono">{Hh.ip}/24</dd>
      <dt class="text-mute">MAC</dt><dd class="m-0 font-mono">{Hh.mac}</dd>
      {#if l}<dt class="text-mute">Cable</dt><dd class="m-0">{ends(l)}{l.down ? ' (desenchufado)' : ''}</dd>{/if}
    </dl>
    {#if l}<button class={['btn', l.down ? 'acc' : '']} onclick={() => toggleLink(l.id)} data-cut={l.id}>{l.down ? 'Enchufar el cable' : 'Desenchufar'}</button>{/if}
    <p class="m-0 text-[14px] text-ink-2">Los PC no saben nada de STP: ni mandan ni entienden BPDU. Solo notan que, al enchufarlos, el puerto tarda 30 s en dejar pasar tráfico… salvo que tenga <b>PortFast</b>.</p>
  {:else}
    <p class="m-0 text-ink-2">Pulsa un switch, un puerto (las letras junto a los cables) o un cable para ver su ficha.</p>
  {/if}
</div>
