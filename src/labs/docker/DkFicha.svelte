<script lang="ts">
  import { G, delNet, kill, plug, power, remake } from './store.svelte';
  import { toast, UI } from '../shell/ui.svelte';
  import { brName, cid, ct, duText, eats, HIP, IMGS, isDef, natText, net, parsePub, pubNet, pubText, runText, BIB, PCIP, type Ct } from '../../engine/dk';
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px] [overflow-wrap:anywhere]';
  const MO = 'm-0 font-mono text-[13.5px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0 content-start';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0 w-full';
  const DT = 'text-mute';
  const PRE = 'm-0 rounded-lg bg-code-bg text-code-ink p-2.5 text-[12.5px] leading-[1.5] overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]';
  const S = $derived(G.S);
  const id = $derived(G.sel ?? '');
  const c = $derived(id.startsWith('c:') ? ct(S, id.slice(2)) : undefined);
  const n = $derived(id.startsWith('n:') ? net(S, id.slice(2)) : undefined);
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  function ports(x: Ct, v: string) {
    const l = v.split(/[,\s]+/).filter(Boolean).map(parsePub);
    if (l.some((p) => !p)) return toast('Se escribe 8080:80. Varios, separados por comas.', 'e');
    remake(x.id, { pub: l.map((p) => p!) });
  }
  const ABOUT: Record<string, [string, string]> = {
    pc: ['Tu PC', `En un aula, con la dirección ${PCIP}. No sabe nada de Docker: solo conoce la dirección del servidor.`],
    bib: ['Biblioteca', `Un ordenador de la biblioteca, con la dirección ${BIB}. Es una red de verdad del campus, y usa el mismo tipo de números que Docker.`],
    r1: ['R1', 'El router del campus. Sabe llegar al servidor, pero no a las redes de dentro: Docker no se las cuenta a nadie.'],
    inet: ['Internet', 'Lo de fuera.'],
    ens: ['ens18', `La tarjeta de red del servidor, con la ${HIP}. Es la única que se ve desde fuera.`],
  };
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if c}
    {@const I = IMGS[c.img]}
    <h3 class={H3}>{c.id} <span class="font-mono font-normal text-[14px] text-mute">{I.img}</span></h3>
    <p class="m-0 text-ink-2">Un contenedor: {I.what}. {I.port ? `Dentro escucha en el ${I.port}.` : 'No escucha en ningún puerto.'}</p>
    <fieldset class="m-0 p-0 border-0 grid gap-2.5 min-w-0" disabled={G.busy}>
      <label class={LB}>Modo de red <select class={SEL} value={c.mode} onchange={(e) => remake(c.id, { mode: val(e) as Ct['mode'] })} data-c-mode><option value="net">bridge: con sus redes</option><option value="host">host: la red del servidor</option><option value="none">none: sin red</option></select></label>
      {#if c.mode === 'net'}
        <div class="grid gap-1"><span class="text-[13px] text-mute">Redes</span>
          {#each S.nets as x (x.id)}<label class="flex gap-2 items-center text-[14.5px] min-w-0"><input type="checkbox" checked={c.nets.some((a) => a.net === x.id)} onchange={(e) => plug(x.id, c.id, e.currentTarget.checked)} data-c-net={x.id} /> <span class="font-mono text-[13.5px]">{x.id}</span> <span class="font-mono text-[12.5px] text-mute">{c.nets.find((a) => a.net === x.id)?.ip ?? ''}</span></label>{/each}
        </div>
        <label class={LB}>Puertos publicados (fuera:dentro) <input class={IN} value={c.pub.map(pubText).join(', ')} placeholder="ninguno. Por ejemplo 8080:80" onchange={(e) => ports(c, val(e))} spellcheck="false" autocomplete="off" data-c-pub /></label>
        {#if c.pub.length && !pubNet(S, c)}<p class="m-0 rounded-lg border-l-4 border-l-warn bg-warn-t text-warn-ink py-1.5 px-3 text-[14px]">Ninguna de sus redes tiene salida: el puerto no se publica.</p>{/if}
      {/if}
      {#if I.env}<label class={LB}>{I.env}: a quién llama <input class={IN} value={c.env} placeholder="a nadie" onchange={(e) => remake(c.id, { env: val(e).trim() })} spellcheck="false" autocomplete="off" data-c-env /></label>{/if}
      {#if I.port}<label class={LB}>Su programa escucha en <select class={SEL} value={c.lo ? '1' : '0'} onchange={(e) => remake(c.id, { lo: val(e) === '1' })} data-c-lo><option value="0">0.0.0.0, para todos</option><option value="1">127.0.0.1, solo para él</option></select></label>{/if}
      <div class="flex flex-wrap gap-2">
        <button class="btn sm whitespace-nowrap" onclick={() => power(c.id, !c.on)} data-c-pow>{c.on ? 'Parar' : 'Arrancar'}</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => { kill(c.id); G.sel = null; }} data-c-rm>Borrar</button>
      </div>
    </fieldset>
    <pre class={PRE}>{runText(c)}</pre>
    <p class="m-0 text-[13.5px] text-mute">Cambiar puertos, variables o modo <b>crea el contenedor otra vez</b>. Las redes sí se ponen y se quitan en marcha. Su número: <code>{cid(c)}</code>.</p>
  {:else if n}
    <h3 class={H3}>{n.id}</h3>
    <p class="m-0 text-ink-2">{n.drv === 'macvlan' ? 'Los contenedores salen a la red de verdad con su propia MAC y su propia dirección.' : isDef(n.id) ? 'La red que viene con Docker. Aquí caen los contenedores a los que no les dices nada. No tiene DNS entre ellos.' : n.internal ? 'Una red cerrada: los de dentro se hablan por su nombre, y no salen ni se publican.' : 'Una red creada por ti. Los de dentro se encuentran por su nombre.'}</p>
    <dl class={DL}><dt class={DT}>Subred</dt><dd class={MO}>{n.sub}</dd><dt class={DT}>Puerta</dt><dd class={MO}>{n.gw}</dd><dt class={DT}>En el servidor</dt><dd class={MO}>{brName(n)}</dd><dt class={DT}>Dentro</dt><dd class={MO}>{S.cts.filter((x) => x.nets.some((a) => a.net === n.id)).map((x) => x.id).join(', ') || 'nadie'}</dd></dl>
    {#if eats({ ...S, nets: [n] }, BIB)}<p class="m-0 rounded-lg border-l-4 border-l-bad bg-bad-t text-bad-ink py-1.5 px-3 text-[14px]">La dirección de la biblioteca, {BIB}, cae dentro de esta subred.</p>{/if}
    {#if !isDef(n.id)}<div><button class="btn sm ghost whitespace-nowrap" onclick={() => { if (!delNet(n.id)) G.sel = null; }} data-n-rm>Borrar la red</button></div>{/if}
  {:else if id === 'nat'}
    <h3 class={H3}>NAT de Docker</h3>
    <p class="m-0 text-ink-2">Dos trabajos. Al salir, cambia la dirección del contenedor por la del servidor (<b>MASQUERADE</b>). Al entrar por un puerto publicado, cambia el destino (<b>DNAT</b>).</p>
    <pre class={PRE}>{natText(S).join('\n')}</pre>
  {:else if id === 'ufw' || id === 'du'}
    <h3 class={H3}>{id === 'ufw' ? 'ufw' : 'DOCKER-USER'}</h3>
    <p class="m-0 text-ink-2">{id === 'ufw' ? 'El cortafuegos del servidor. Mira lo que va para el propio servidor. Lo que va para un contenedor publicado coge el otro camino y no pasa por aquí.' : 'Una cadena vacía que Docker mira antes que las suyas. Es el sitio para filtrar lo que llega a los contenedores.'}</p>
    {#if id === 'du' && S.du.length}<pre class={PRE}>{duText(S).join('\n')}</pre>{/if}
    <div><button class="btn sm whitespace-nowrap" onclick={() => (UI.view = 'fw')} data-go-fw>Cambiar las reglas</button></div>
  {:else if id === 'srv'}
    <h3 class={H3}>El servidor</h3>
    <p class="m-0 text-ink-2">Un Linux con Docker, en la <code>{HIP}</code>. Tiene una pata en cada red bridge: la dirección que acaba en .1.</p>
    <div><button class="btn sm whitespace-nowrap" onclick={() => { G.S.term = 'srv'; UI.view = 'term'; }}>Abrir su terminal</button></div>
  {:else if ABOUT[id]}
    <h3 class={H3}>{ABOUT[id][0]}</h3>
    <p class="m-0 text-ink-2">{ABOUT[id][1]}</p>
  {:else}
    <p class="m-0 text-ink-2">Pulsa un contenedor, una red o el cortafuegos del mapa para ver su ficha.</p>
  {/if}
</div>
