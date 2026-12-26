<script lang="ts">
  import { edit, G, gev } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { duText, go, HIP, IMGS, natText, okCidr, okIp, pubNet, type Rule } from '../../engine/dk';
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0 content-start';
  const H3 = 'm-0 font-display text-[16px]';
  const LB = 'grid gap-0.5 text-[13px] text-mute min-w-0 content-start';
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0 w-full';
  const SEL = 'appearance-auto text-[14px] text-ink min-w-0 w-full';
  const PRE = 'm-0 rounded-lg bg-code-bg text-code-ink p-3 text-[13px] leading-[1.6] whitespace-pre-wrap [overflow-wrap:anywhere]';
  const S = $derived(G.S);
  const seen = $derived(
    [22, ...new Set(S.cts.filter((c) => c.on).flatMap((c) => (c.mode === 'host' && IMGS[c.img].port ? [IMGS[c.img].port] : c.mode === 'net' && pubNet(S, c) ? c.pub.map((p) => p.h) : [])))].sort((a, b) => a - b).map((h) => {
      const own = S.cts.find((c) => c.on && ((c.mode === 'host' && IMGS[c.img].port === h) || (c.mode === 'net' && c.pub.some((p) => p.h === h))));
      const y = (f: string) => { const r = go(S, f, `h:${h}`); return r.ok || r.code === 'app'; };
      return { h, who: own?.id ?? 'ssh', pc: y('pc'), bib: y('bib') };
    }),
  );
  const set = (f: (X: typeof G.S) => void, ev: string, cmd: string) => { edit((X) => void f(X as typeof G.S)); G.last = null; gev.add(ev); G.cmds = [...G.cmds, cmd].slice(-14); };
  function allow(v: string) {
    const l = v.split(/[,\s]+/).filter(Boolean).map(Number);
    if (l.some((x) => !(x > 0 && x < 65536))) return toast('Escribe números de puerto separados por comas.', 'e');
    set((X) => (X.ufw.allow = [...new Set(l)]), 'ufw-allow', l.map((x) => `ufw allow ${x}/tcp`).join(' && ') || 'ufw reset');
  }
  function up(i: number, o: Partial<Rule>) {
    if (o.src && !(okIp(o.src) || okCidr(o.src))) return toast('Una dirección o una red: 10.34.10.0/24.', 'e');
    edit((X) => void Object.assign(X.du[i], o));
    G.last = null;
    gev.add('du-edit');
  }
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <h3 class={H3}>Lo que se ve desde fuera de {HIP}</h3>
    <table class="w-full text-[14.5px] border-collapse [&_td]:py-1 [&_th]:py-1 [&_td]:pr-3 [&_th]:pr-3 text-left">
      <thead class="text-[13px] text-mute"><tr><th class="font-normal">Puerto</th><th class="font-normal">Quién contesta</th><th class="font-normal">Tu PC</th><th class="font-normal">Biblioteca</th></tr></thead>
      <tbody>{#each seen as x (x.h)}<tr class="border-t border-line" data-seen={x.h}><td class="font-mono font-bold">{x.h}</td><td>{x.who}</td>{#each [x.pc, x.bib] as y, i (i)}<td class={y ? 'text-ok-ink font-semibold' : 'text-mute'}>{y ? 'entra' : 'no entra'}</td>{/each}</tr>{/each}</tbody>
    </table>
  </section>
  <section class={SEC}>
    <h3 class={H3}>ufw: lo que va para el servidor</h3>
    <label class="flex gap-2 items-center text-[14.5px]"><input type="checkbox" checked={S.ufw.on} onchange={(e) => set((X) => (X.ufw.on = !X.ufw.on), e.currentTarget.checked ? 'ufw-on' : 'ufw-off', e.currentTarget.checked ? 'ufw enable' : 'ufw disable')} data-ufw-on /> Encendido</label>
    <label class={[LB, 'max-w-72']}>Puertos abiertos <input class={IN} value={S.ufw.allow.join(', ')} onchange={(e) => allow(e.currentTarget.value)} autocomplete="off" data-ufw-allow /></label>
    <p class="m-0 text-[14px] text-mute">Vigila el SSH y lo que esté en modo host. Los puertos publicados con <code>-p</code> no pasan por aquí.</p>
  </section>
  <section class={SEC}>
    <div class="flex flex-wrap gap-2 items-center justify-between"><h3 class={H3}>DOCKER-USER: lo que va para los contenedores</h3><button class="btn sm ghost whitespace-nowrap" onclick={() => { edit((X) => void X.du.push({ src: '', port: 0, act: 'DROP' })); G.last = null; gev.add('du-add'); }} data-du-add>+ Regla</button></div>
    {#each S.du as r, i (i)}
      <div class="grid grid-cols-[1fr_6rem_7rem_auto] max-sm:grid-cols-2 gap-2 items-end">
        <label class={LB}>Desde <input class={IN} value={r.src} placeholder="cualquiera" onchange={(e) => up(i, { src: e.currentTarget.value.trim() })} spellcheck="false" autocomplete="off" data-du-src={i} /></label>
        <label class={LB}>Puerto <input class={IN} value={r.port || ''} placeholder="todos" inputmode="numeric" onchange={(e) => up(i, { port: Math.min(65535, Math.max(0, +e.currentTarget.value || 0)) })} autocomplete="off" data-du-port={i} /></label>
        <label class={LB}>Qué hacer <select class={SEL} value={r.act} onchange={(e) => up(i, { act: e.currentTarget.value as Rule['act'] })} data-du-act={i}><option value="RETURN">dejar pasar</option><option value="DROP">tirar</option></select></label>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => { edit((X) => void X.du.splice(i, 1)); G.last = null; }} aria-label={`Quitar la regla ${i + 1}`} data-du-del={i}>Quitar</button>
      </div>
    {:else}<p class="m-0 text-[14px] text-mute">Vacía: todo lo publicado se ve desde cualquier sitio.</p>{/each}
    {#if S.du.length}<pre class={PRE}>{duText(S).join('\n')}</pre><p class="m-0 text-[14px] text-mute">Manda la primera que cuadre. La línea de las conexiones ya abiertas la pone el laboratorio: sin ella, los contenedores se quedarían sin Internet.</p>{/if}
  </section>
  <section class={SEC}>
    <h3 class={H3}>Lo que escribe Docker solo</h3>
    <pre class={PRE} data-nat>{natText(S).join('\n')}</pre>
  </section>
</div>
