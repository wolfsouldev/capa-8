<script lang="ts">
  import { G, setRole, aclAdd, aclDel, poolSet, poolDel, ruleSet, staticAdd, staticDel, wait, clearTable } from './store.svelte';
  import { toast } from '../shell/ui.svelte';
  import { aclCmd, poolCmd, ruleCmd, staticCmd, ep, longIf, wildOf, type Role, type Static } from '../../engine/nat';
  import { isIp } from '../../engine/ipv4';

  const S = $derived(G.S);
  const IN = 'leading-[inherit] font-mono text-[14px] py-1 px-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink min-w-0';
  const LB = 'grid gap-0.5 text-[13px] text-mute';
  const H3 = 'm-0 font-display text-[17px]';
  const SEC = 'grid gap-2 rounded-xl border-[1.5px] border-line bg-sheet p-3';
  const TH = 'text-left text-[12.5px] text-mute font-normal py-1 px-2 border-b border-line whitespace-nowrap';
  const TD = 'py-1.5 px-2 border-b border-paper-2 align-middle font-mono text-[13px] whitespace-nowrap';

  // ACL
  let aNet = $state('10.34.0.0');
  let aPre = $state(16);
  function addA() {
    if (!isIp(aNet.trim())) return toast('Escribe una red, por ejemplo 10.34.0.0', 'e');
    aclAdd({ net: aNet.trim(), wild: wildOf(+aPre) });
  }
  // pool
  let pName = $state('PUBLICAS');
  let pA = $state('198.51.100.4');
  let pB = $state('198.51.100.6');
  function savePool() {
    const e = poolSet({ name: pName.trim() || 'PUBLICAS', start: pA.trim(), end: pB.trim(), prefix: 29 });
    if (e) toast(e, 'e');
  }
  // regla dinámica
  let kind = $state<'none' | 'pool' | 'iface'>('none');
  let ov = $state(true);
  $effect(() => {
    kind = S.rule ? (S.rule.iface ? 'iface' : 'pool') : 'none';
    ov = S.rule?.overload ?? true;
  });
  function applyRule() {
    if (kind === 'none') return ruleSet(null);
    if (kind === 'iface') return ruleSet({ iface: 'G0/2', overload: true });
    const p = S.pools[0];
    if (!p) return toast('Primero crea un pool', 'e');
    ruleSet({ pool: p.name, overload: ov });
  }
  // estáticos
  let sKind = $state<'1to1' | 'tcp' | 'udp'>('tcp');
  let sL = $state('10.34.1.10');
  let sLp = $state('443');
  let sG = $state('198.51.100.2');
  let sGp = $state('443');
  function addS() {
    const s: Static = sKind === '1to1' ? { local: sL.trim(), global: sG.trim() } : { proto: sKind, local: sL.trim(), lport: +sLp, global: sG.trim(), gport: +sGp };
    const e = staticAdd(s);
    if (e) toast(e, 'e');
  }
  const cfg = $derived([
    ...S.ifs.filter((i) => i.role).map((i) => `interface ${longIf(i.name)}\n ip nat ${i.role}`),
    ...S.acl.map(aclCmd),
    ...S.pools.map(poolCmd),
    ...(S.rule ? [ruleCmd(S.rule)] : []),
    ...S.statics.map(staticCmd),
  ]);
  const fmt = (s: number) => (s >= 3600 ? `${Math.round(s / 3600)} h` : s >= 60 ? `${Math.floor(s / 60)} min ${s % 60 ? (s % 60) + ' s' : ''}` : `${s} s`);
</script>

<div class="flex-1 min-h-0 overflow-auto p-4 grid gap-4 auto-rows-max">
  <section class={SEC}>
    <h3 class={H3}>1. Dentro y fuera <span class="font-body font-normal text-[13.5px] text-mute">(ip nat inside / outside)</span></h3>
    <div class="flex flex-wrap gap-3">
      {#each S.ifs as i (i.name)}
        <label class="flex gap-2 items-center py-1.5 px-2.5 rounded-lg bg-sheet-2 text-[14px]">
          <b class="font-mono">{i.name}</b> <code class="bg-transparent p-0 text-[13px]">{i.ip}/{i.prefix}</code>
          <select class="appearance-auto text-[14px]" value={i.role ?? ''} onchange={(e) => setRole(i.name, ((e.currentTarget as HTMLSelectElement).value || null) as Role)} data-role={i.name}>
            <option value="">sin marcar</option><option value="inside">inside</option><option value="outside">outside</option>
          </select>
        </label>
      {/each}
    </div>
    <p class="m-0 text-[13px] text-mute">El router solo traduce lo que pasa de una interfaz <b>inside</b> a una <b>outside</b> (y al revés).</p>
  </section>

  <section class={SEC}>
    <h3 class={H3}>2. Quién se traduce <span class="font-body font-normal text-[13.5px] text-mute">(access-list 1)</span></h3>
    {#if S.acl.length}
      <ul class="list-none m-0 p-0 grid gap-1" data-acl>
        {#each S.acl as a (a.net + a.wild)}
          <li class="flex gap-3 items-center justify-between py-1 px-2.5 rounded-lg bg-sheet-2 text-[14px]"><code class="bg-transparent p-0">{aclCmd(a)}</code><button class="btn sm ghost" onclick={() => aclDel(a)}>Borrar</button></li>
        {/each}
      </ul>
    {:else}<p class="m-0 text-[14px] text-mute">Vacía: el NAT dinámico no traduce a nadie.</p>{/if}
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LB}>Red <input class={[IN, 'w-[9em]']} bind:value={aNet} data-acl-net /></label>
      <label class={LB}>Prefijo <select class="appearance-auto font-mono text-[14px]" bind:value={aPre} data-acl-pre>{#each [8, 16, 23, 24, 32] as p (p)}<option value={p}>/{p} (wildcard {wildOf(p)})</option>{/each}</select></label>
      <button class="btn" onclick={addA} data-acl-add>Permitir</button>
      <span class="text-[13px] text-mute flex flex-wrap gap-1.5 items-center">Atajos:
        <button class="btn sm ghost whitespace-nowrap" onclick={() => ((aNet = '10.34.10.0'), (aPre = 24))}>aulas</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => ((aNet = '10.34.1.0'), (aPre = 24))}>servidores</button>
        <button class="btn sm ghost whitespace-nowrap" onclick={() => ((aNet = '10.34.0.0'), (aPre = 16))}>todo el campus</button>
      </span>
    </div>
  </section>

  <section class={SEC}>
    <h3 class={H3}>3. NAT dinámico</h3>
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LB}>Pool <input class={[IN, 'w-[8em]']} bind:value={pName} data-pool-name /></label>
      <label class={LB}>Desde <input class={[IN, 'w-[9.5em]']} bind:value={pA} data-pool-a /></label>
      <label class={LB}>Hasta <input class={[IN, 'w-[9.5em]']} bind:value={pB} data-pool-b /></label>
      <button class="btn sm" onclick={savePool} data-pool-save>Guardar pool</button>
      {#each S.pools as p (p.name)}<span class="text-[13px] flex gap-1.5 items-center"><code>{poolCmd(p)}</code><button class="btn sm ghost" onclick={() => poolDel(p.name)}>Borrar</button></span>{/each}
    </div>
    <div class="flex flex-wrap gap-3 items-end">
      <label class={LB}>Traducir la ACL 1 con
        <select class="appearance-auto text-[14px]" bind:value={kind} data-rule-kind>
          <option value="none">nada (sin regla dinámica)</option>
          <option value="pool">el pool</option>
          <option value="iface">la IP de G0/2 (PAT)</option>
        </select>
      </label>
      {#if kind === 'pool'}<label class="flex gap-1.5 items-center text-[14px]"><input type="checkbox" bind:checked={ov} data-rule-ov /> overload (compartir con puertos)</label>{/if}
      <button class="btn" onclick={applyRule} data-rule-apply>Aplicar</button>
    </div>
    <p class="m-0 text-[13px] text-mute">{S.rule ? ruleCmd(S.rule) : 'Sin regla: solo funcionan los estáticos.'}</p>
  </section>

  <section class={SEC}>
    <h3 class={H3}>4. Estáticos y redirecciones</h3>
    {#if S.statics.length}
      <ul class="list-none m-0 p-0 grid gap-1" data-statics>
        {#each S.statics as s, k (k)}
          <li class="flex flex-wrap gap-3 items-center justify-between py-1 px-2.5 rounded-lg bg-sheet-2 text-[14px]">
            <span><code class="bg-transparent p-0 font-bold">{ep(s.global, s.gport)}</code> → <code class="bg-transparent p-0">{ep(s.local, s.lport)}</code> <span class="text-mute text-[13px]">({s.proto ?? '1:1, todos los puertos'})</span></span>
            <button class="btn sm ghost" onclick={() => staticDel(s)} data-sdel={k}>Borrar</button>
          </li>
        {/each}
      </ul>
    {:else}<p class="m-0 text-[14px] text-mute">Ninguno: desde fuera no se llega a nada de dentro.</p>{/if}
    <div class="flex flex-wrap gap-2 items-end">
      <label class={LB}>Tipo
        <select class="appearance-auto text-[14px]" bind:value={sKind} data-s-kind><option value="tcp">redirigir un puerto TCP</option><option value="udp">redirigir un puerto UDP</option><option value="1to1">1:1 (toda la IP)</option></select>
      </label>
      <label class={LB}>IP pública <input class={[IN, 'w-[9.5em]']} bind:value={sG} data-s-g /></label>
      {#if sKind !== '1to1'}<label class={LB}>Puerto público <input class={[IN, 'w-[5em]']} bind:value={sGp} data-s-gp /></label>{/if}
      <span class="pb-1.5 text-mute">→</span>
      <label class={LB}>IP de dentro <input class={[IN, 'w-[9.5em]']} bind:value={sL} data-s-l /></label>
      {#if sKind !== '1to1'}<label class={LB}>Puerto <input class={[IN, 'w-[5em]']} bind:value={sLp} data-s-lp /></label>{/if}
      <button class="btn" onclick={addS} data-s-add>Añadir</button>
    </div>
    <p class="m-0 text-[13px] text-mute">IP públicas del campus: <code>198.51.100.2</code> (la del router) hasta <code>198.51.100.6</code>. La <code>.1</code> es del ISP.</p>
  </section>

  <section class="grid gap-1.5">
    <div class="flex flex-wrap gap-2 items-center justify-between">
      <h3 class={H3}>La tabla de traducciones</h3>
      <span class="flex gap-1.5">
        <button class="btn sm ghost" onclick={() => wait(60)} data-wait="60">Esperar 1 min</button>
        <button class="btn sm ghost" onclick={() => wait(300)} data-wait="300">Esperar 5 min</button>
        <button class="btn sm ghost" onclick={clearTable} data-clear>Vaciar</button>
      </span>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-[14px]" data-xl>
        <thead><tr><th class={TH}>Pro</th><th class={TH}>Dentro (inside local)</th><th class={TH}>Público (inside global)</th><th class={TH}>Al otro lado</th><th class={TH}>Caduca en</th></tr></thead>
        <tbody>
          {#each S.statics as s, k (k)}
            <tr class="bg-zone-a"><td class={TD}>{s.proto ?? '---'}</td><td class={TD}>{ep(s.local, s.lport)}</td><td class={[TD, 'font-bold']}>{ep(s.global, s.gport)}</td><td class={TD}>cualquiera</td><td class={[TD, 'font-body']}>nunca (estático)</td></tr>
          {/each}
          {#each S.xl as x, k (k)}
            <tr><td class={TD}>{x.proto}</td><td class={TD}>{ep(x.il, x.ilp)}</td><td class={[TD, 'font-bold']}>{ep(x.ig, x.igp)}</td><td class={TD}>{ep(x.ol, x.olp)}</td><td class={[TD, 'font-body']}>{fmt(x.ttl)}{x.open ? ' (abierta)' : ''}</td></tr>
          {/each}
          {#if !S.statics.length && !S.xl.length}<tr><td class={[TD, 'font-body text-mute']} colspan="5">Vacía. Se llena cuando algo de dentro sale (o hay estáticos).</td></tr>{/if}
        </tbody>
      </table>
    </div>
    <p class="m-0 text-[13px] text-mute">Un ping caduca al minuto, una consulta DNS (UDP) a los 5, una conexión TCP cerrada al minuto y una abierta (SSH) a las 24 h.</p>
  </section>

  <section class="grid gap-1.5">
    <h3 class={H3}>Lo que queda en la configuración</h3>
    <pre class="m-0 p-3 rounded-xl bg-term-bg text-term-ink font-mono text-[13px] leading-[1.5] overflow-x-auto" data-cfg>{cfg.length ? cfg.join('\n') : '! (nada de NAT)'}</pre>
  </section>
</div>
