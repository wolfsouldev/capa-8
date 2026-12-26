<script lang="ts">
  import { G, raise, runText } from './store.svelte';
  import { ask } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { arpGw, at, check, globalCmds, health, HN, hostOf, MAC, PN, SRV, vlanOf, WORK, type HId, type PId } from '../../engine/sec';
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px] [overflow-wrap:anywhere]';
  const MO = 'm-0 font-mono text-[13.5px]';
  const DT = 'text-mute';
  const PRE = 'm-0 rounded-lg bg-code-bg text-code-ink p-2.5 text-[12.5px] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere]';
  const NOTE = 'm-0 rounded-lg border-l-4 py-1.5 px-3 text-[14px] [overflow-wrap:anywhere]';
  const S = $derived(G.S);
  const id = $derived(G.sel ?? '');
  const h = $derived(id.startsWith('h:') && id !== 'h:toma' ? hostOf(S, id.slice(2) as HId) : undefined);
  const p = $derived(id.startsWith('p:') ? (id.slice(2) as PId) : undefined);
  const c = $derived(h && h.id !== 'x' ? check(S, h) : undefined);
  const WHO: Record<HId, string> = { ana: 'Un PC del aula. Es a quien ataca el intruso.', luis: 'Otro PC del aula.', imp: 'Una impresora con la dirección puesta a mano. No usa DHCP y no sabe escribir un usuario.', x: 'Un portátil que nadie conoce, enchufado en una toma del aula.', tel: 'Un teléfono de sobremesa. Lleva un switch pequeño dentro, y de él cuelga el PC de Eva.', eva: 'Un PC enchufado al teléfono: los dos entran por el mismo puerto.' };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if h}
    <h3 class={H3}>{HN[h.id]}</h3>
    <p class="m-0 text-ink-2">{WHO[h.id]}</p>
    <dl class={DL}><dt class={DT}>Puerto</dt><dd class={MO}>{h.at ? PN[h.at] : 'ninguno'}</dd><dt class={DT}>VLAN</dt><dd class={MO}>{vlanOf(S, h) || ''}</dd><dt class={DT}>MAC</dt><dd class={MO}>{h.mac}</dd><dt class={DT}>Dirección</dt><dd class={MO}>{h.ip || 'ninguna (169.254...)'}{h.fix ? ', a mano' : ''}</dd>{#if h.id !== 'x' && h.ip}<dt class={DT}>MAC del router</dt><dd class={[MO, arpGw(S, h.id) === MAC.x && 'text-bad-ink font-bold']}>{arpGw(S, h.id)}</dd>{/if}</dl>
    {#if c && c.code !== 'ok'}<p class={[NOTE, 'border-l-bad bg-bad-t text-bad-ink']}>{@html c.why}</p>{/if}
    <div class="flex flex-wrap gap-2">
      {#if !h.fix && h.id !== 'x'}<button class="btn sm whitespace-nowrap" onclick={() => ask(h.id)} disabled={G.busy} data-h-ask>Pedir dirección</button>{/if}
      {#if h.id === 'x'}<button class="btn sm whitespace-nowrap" onclick={() => (UI.view = 'atk')} data-h-atk>Ver sus ataques</button>{/if}
      {#if h.at}<button class="btn sm ghost whitespace-nowrap" onclick={() => { G.port = h.at as PId; UI.view = 'sw'; }} data-h-port>Abrir su puerto</button>{/if}
    </div>
  {:else if p}
    <h3 class={H3}>{PN[p]}</h3>
    <p class="m-0 text-ink-2">{p === 'up' ? 'El trunk hacia SW2. Por él llegan el router y el servidor.' : at(S, p).length ? `Aquí está: ${at(S, p).map((x) => HN[x.id]).join(' y ')}.` : 'Una toma sin nadie.'}</p>
    {#if S.ports[p].err}<p class={[NOTE, 'border-l-bad bg-bad-t text-bad-ink']}>En <b>err-disabled</b> por <code>{S.ports[p].err}</code>. Quita la causa y levántalo.</p>{/if}
    <div class="flex flex-wrap gap-2"><button class="btn sm whitespace-nowrap" onclick={() => { G.port = p; UI.view = 'sw'; }} data-p-open>Configurarlo</button>{#if S.ports[p].err}<button class="btn sm ghost whitespace-nowrap" onclick={() => raise(p)} data-p-raise>Apagar y encender</button>{/if}</div>
    <pre class={PRE}>{runText(S, p).join('\n')}</pre>
  {:else if id === 'h:toma'}
    <h3 class={H3}>Una toma vacía</h3>
    <p class="m-0 text-ink-2">Está en la pared del pasillo y llega hasta {PN.p6}. Nadie la usa, y nadie la mira.</p>
    <div><button class="btn sm whitespace-nowrap" onclick={() => { G.port = 'p6'; UI.view = 'sw'; }} data-p-open>Configurar su puerto</button></div>
  {:else if id === 'sw1'}
    <h3 class={H3}>SW1</h3>
    <p class="m-0 text-ink-2">El switch del aula. Es el único que ve a cada equipo por separado, y por eso estas defensas van aquí y no en el router.</p>
    <pre class={PRE}>{globalCmds(S).join('\n') || '(sin defensas para todo el switch)'}</pre>
    <div><button class="btn sm whitespace-nowrap" onclick={() => (UI.view = 'sw')}>Configurarlo</button></div>
  {:else if id === 'sw2'}
    <h3 class={H3}>SW2</h3>
    <p class="m-0 text-ink-2">El switch del edificio. Lo lleva una compañera: cuando cambias la VLAN nativa del trunk, ella pone la misma.</p>
  {:else if id === 'r1'}
    <h3 class={H3}>El router</h3>
    <p class="m-0 text-ink-2">La puerta de enlace de cada VLAN: la dirección que acaba en .1. Su MAC es <code>{MAC.r1}</code>. Es la que tiene que salir en las tablas ARP.</p>
  {:else if id === 'srv'}
    <h3 class={H3}>El servidor</h3>
    <p class="m-0 text-ink-2">En la VLAN 30, con la <code>{SRV}</code>. Reparte direcciones a todos, y guarda las notas y las nóminas.</p>
  {:else}
    <h3 class={H3}>Quién trabaja</h3>
    <ul class="list-none m-0 p-0 grid gap-1">{#each WORK as w (w)}{@const x = health(S, w)}<li class={[NOTE, x.ok ? 'border-l-ok bg-ok-t text-ok-ink' : 'border-l-bad bg-bad-t text-bad-ink']}><b>{HN[w]}</b>: {x.t}</li>{/each}</ul>
    <p class="m-0 text-mute text-[14px]">Pulsa un equipo o un puerto del mapa.</p>
  {/if}
</div>
