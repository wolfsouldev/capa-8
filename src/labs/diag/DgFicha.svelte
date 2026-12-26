<script lang="ts">
  import { G, set } from './store.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { fine, GW, IP, LN, ms, NN, type Cfg, type LId, type NId, type RId } from '../../engine/dg';
  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const LBL = 'grid gap-0.5 text-[13px] text-mute min-w-0';
  const SEL = 'appearance-auto text-[14.5px] text-ink w-full min-w-0';
  const INP = 'w-full min-w-0 rounded-lg border-[1.5px] border-ink-2 bg-sheet py-1 px-2.5 font-mono text-[14px] text-ink';
  const CHK = 'flex gap-2 items-start text-[14.5px]';
  const NOTE = 'm-0 rounded-lg border-l-4 py-1.5 px-3 text-[14px] [overflow-wrap:anywhere]';
  const S = $derived(G.S);
  const c = $derived(S.c);
  const id = $derived(G.sel ?? '');
  const l = $derived(id.startsWith('l:') ? (id.slice(2) as LId) : undefined);
  const r = $derived(id === 'r1' || id === 'r2' || id === 'r3' ? (id as RId) : undefined);
  const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;
  const on = (e: Event) => (e.currentTarget as HTMLInputElement).checked;
  function num(e: Event, a: number, z: number, f: (c: Cfg, n: number) => void, was: number) {
    const el = e.currentTarget as HTMLInputElement, n = Math.round(Number(el.value));
    if (el.value.trim() === '' || !(n >= a && n <= z)) { el.value = String(was); return toast(`Tiene que ser de ${a} a ${z}.`, 'e'); }
    set((x) => f(x, n));
  }
  const WHO: Record<string, string> = { ana: 'El PC de Ana, en el aula. Es quien se queja.', luis: 'El PC de al lado. Sirve para comparar: si a Luis le va, el problema es de Ana.', r1: 'La puerta de enlace del aula.', r2: 'El router del núcleo, por donde pasa casi todo.', r3: 'El router del edificio de servidores.', srv: `El servidor web de notas, en la ${IP.srv}. Escucha en el 443 (https) y en el 80.`, dns: `Traduce notas.umcc.lab. Está en la ${IP.dns}.` };
  const all = $derived(!S.blind && fine(c));
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if !id}
    <h3 class={H3}>La red</h3>
    <p class="m-0 text-ink-2">Pulsa un equipo o un enlace del mapa para verlo y cambiarlo.</p>
    {#if S.blind}<p class={[NOTE, 'border-l-warn bg-warn-t text-warn-ink']}>Es un caso. Primero di qué pasa, en <b>Capas</b>. Luego se abre todo.</p>
    {:else}<p class={[NOTE, all ? 'border-l-ok bg-ok-t text-ok-ink' : 'border-l-bad bg-bad-t text-bad-ink']} data-fine={all ? 1 : 0}>{all ? 'La página abre bien para Ana y para Luis.' : 'Ahora mismo, a alguien no le abre bien la página.'}</p>{/if}
  {:else}
    <h3 class={H3}>{l ? LN[l][0].toUpperCase() + LN[l].slice(1) : NN[id as NId]}</h3>
    <p class="m-0 text-ink-2">{l ? (l === 'l5' ? 'Un enlace más lento que une R1 con R3 sin pasar por el núcleo. De normal no se usa.' : l === 'l3' ? 'Va de R2 a R3. Unas veces es fibra, y otras un túnel por Internet, que deja menos sitio.' : 'Une el aula con el núcleo.') : WHO[id]}</p>
    {#if S.blind}
      <p class={[NOTE, 'border-l-warn bg-warn-t text-warn-ink']} data-locked>Aquí no se ve lo que falla: hay que averiguarlo. Cuando digas qué es, en <b>Capas</b>, podrás cambiarlo.</p>
      <div><button class="btn sm whitespace-nowrap" onclick={() => (UI.view = 'lay')} data-to-lay>Ir a Capas</button></div>
    {:else if id === 'ana'}
      <label class={LBL}>Puerta de enlace <select class={SEL} value={c.gw} onchange={(e) => { const v = val(e); set((x) => { x.gw = v; }); }} data-gw><option value={GW}>{GW}</option><option value="10.34.10.254">10.34.10.254</option></select></label>
      <label class={LBL}>Velocidad del cable <select class={SEL} value={c.la.half ? '1' : ''} onchange={(e) => { const v = !!val(e); set((x) => { x.la.half = v; }); }} data-half><option value="">automática (1000, full)</option><option value="1">fija a 100, half</option></select></label>
      {#if c.la.half}<p class={[NOTE, 'border-l-bad bg-bad-t text-bad-ink']}>Un lado en automático y el otro fijo: acaban en half duplex, y chocan.</p>{/if}
    {:else if l}
      <div class="grid grid-cols-2 gap-2.5">
        <label class={LBL}>MTU <input class={INP} type="number" value={c[l].mtu} onchange={(e) => num(e, 576, 1500, (x, n) => { x[l].mtu = n; }, c[l].mtu)} data-mtu-in /></label>
        <label class={LBL}>Tarda (ms) <input class={INP} type="number" value={c[l].ms} step="any" onchange={(e) => num(e, 1, 900, (x, n) => { x[l].ms = n; }, c[l].ms)} data-ms-in /></label>
        <label class={LBL}>Pierde (%) <input class={INP} type="number" value={c[l].loss} onchange={(e) => num(e, 0, 60, (x, n) => { x[l].loss = n; }, c[l].loss)} data-loss-in /></label>
        {#if l === 'l3'}<label class={LBL}>Ajustar MSS a <input class={INP} type="number" value={c.mss} onchange={(e) => num(e, 0, 1460, (x, n) => { x.mss = n; }, c.mss)} data-mss-in /></label>{/if}
      </div>
      {#if l === 'l3'}<p class="m-0 text-[13.5px] text-mute">El MSS es lo que cabe de datos: la MTU menos 40. Un 0 es no tocarlo.</p>{/if}
      {#if c[l].loss || c[l].ms > 60}<div><button class="btn sm whitespace-nowrap" onclick={() => set((x) => { x[l].loss = 0; if (x[l].ms > 60) x[l].ms = 4; }, 'relink')} data-relink>{c[l].loss ? 'Cambiar la fibra' : 'Quitar la copia que lo satura'}</button></div>{/if}
    {:else if r}
      <label class={LBL}>{r === 'r3' ? 'Hacia el aula (10.34.10.0/24)' : 'Hacia los servidores (10.34.30.0/24)'}
        <select class={SEL} value={c[r]} onchange={(e) => { const v = val(e); set((x) => { (x as unknown as Record<string, string>)[r] = v; }); }} data-route><option value="">sin ruta</option>{#each r === 'r1' ? ['r2', 'r3'] : r === 'r2' ? ['r3', 'r1'] : ['r2', 'r1'] as n (n)}<option value={n}>por {NN[n as RId]}{(r === 'r1' && n === 'r3') || (r === 'r3' && n === 'r1') ? ' (reserva)' : ''}</option>{/each}</select></label>
      <label class={CHK}><input type="checkbox" class="mt-1" checked={c.ptb[r]} onchange={(e) => { const v = on(e); set((x) => { x.ptb[r] = v; }); }} data-ptb />Avisa cuando algo no cabe o no hay ruta</label>
      <label class={CHK}><input type="checkbox" class="mt-1" checked={c.ttl[r]} onchange={(e) => { const v = on(e); set((x) => { x.ttl[r] = v; }); }} data-ttl />Contesta a traceroute</label>
      {#if r === 'r2'}
        <label class={CHK}><input type="checkbox" class="mt-1" checked={c.lim} onchange={(e) => { const v = on(e); set((x) => { x.lim = v; }); }} data-lim />Contesta a pocos ICMP por segundo</label>
        <label class={CHK}><input type="checkbox" class="mt-1" checked={c.state} onchange={(e) => { const v = on(e); set((x) => { x.state = v; }); }} data-state />Cortafuegos con estado: tira lo que no ha visto empezar</label>
      {:else if r === 'r3'}
        <label class={CHK}><input type="checkbox" class="mt-1" checked={!c.fw} onchange={(e) => { const v = on(e); set((x) => { x.fw = !v; }); }} data-fw />Deja pasar el puerto 443</label>
        <label class={CHK}><input type="checkbox" class="mt-1" checked={c.echo} onchange={(e) => { const v = on(e); set((x) => { x.echo = v; }); }} data-echo />Deja pasar el ping hacia los servidores</label>
      {/if}
    {:else if id === 'srv'}
      <label class={LBL}>El servicio web <select class={SEL} value={c.web} onchange={(e) => { const v = val(e) as Cfg['web']; set((x) => { x.web = v; }); }} data-web><option value="ok">funciona</option><option value="stop">parado</option><option value="slow">tarda 3 segundos en pensar</option><option value="e500">da error 500</option></select></label>
    {:else if id === 'dns'}
      <label class={LBL}>El DNS <select class={SEL} value={c.dns} onchange={(e) => { const v = val(e) as Cfg['dns']; set((x) => { x.dns = v; }); }} data-dns><option value="ok">da la {IP.srv}</option><option value="bad">da la {IP.x99} (la vieja)</option><option value="slow">contesta en {ms(2500)}</option><option value="stop">parado</option></select></label>
    {/if}
    {#if !S.blind}<p class="m-0"><button class="btn sm ghost whitespace-nowrap" onclick={() => (G.sel = null)}>Ver el estado de la red</button></p>{/if}
  {/if}
</div>
