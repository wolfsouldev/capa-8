<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, NICX, NX, plug, pos, railY, vlanCls } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { active, bare, cluster, epsOf, helpers, link, loops, nicSeg, NICS, NODES, portOf, suspended, vnetOf, web, zoneOf, type Ifc, type NodeId } from '../../engine/pve';
  const S = $derived(G.S);
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  function key(e: KeyboardEvent, f: () => void) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      f();
    }
  }
  const FILL: Record<string, string> = { acc: 'fill-acc', ok: 'fill-ok', l7: 'fill-l7', warn: 'fill-warn', mute: 'fill-mute' };
  const STR: Record<string, string> = { acc: 'stroke-acc', ok: 'stroke-ok', l7: 'stroke-l7', warn: 'stroke-warn', mute: 'stroke-mute' };
  const TXT: Record<string, string> = { acc: 'fill-on-color', ok: 'fill-on-color', l7: 'fill-on-color', warn: 'fill-ink', mute: 'fill-on-color' };
  type Rail = { id: string; n: string; y: number; sub: string; vnet: boolean; devs: string[]; warn: boolean };
  const rails = $derived(
    Object.fromEntries(
      NODES.map((n) => {
        const lp = loops(S, n);
        const own = S.nodes[n].cur.filter((i) => i.k === 'bridge').map((i): Rail => { const h = helpers(S, n, i.n); return { id: `${n}/${i.n}`, n: i.n, y: railY(S, n, i.n), sub: lp.includes(i.n) ? 'dos cables sin bond' : i.aware ? (i.ports.length ? 'VLAN aware' : 'VLAN aware, sin puertos') : !i.ports.length ? 'sin puertos: red interna' : h.length ? `sin VLAN aware: ${h.map((t) => `${i.n}v${t}`).join(', ')}` : 'sin VLAN aware', vnet: false, devs: i.ports, warn: lp.includes(i.n) }; });
        const vn = S.sdn.vnets.map((v): Rail => { const z = zoneOf(S, v.zone); return { id: `${n}/${v.id}`, n: v.id, y: railY(S, n, v.id), sub: z?.k === 'vlan' ? `VNet, VLAN ${v.tag}` : z?.k === 'vxlan' ? `VNet, VXLAN ${v.tag}` : `VNet, solo en ${n}${v.snat ? ', con SNAT' : ''}`, vnet: true, devs: z?.k === 'vlan' ? [z.bridge] : [], warn: false }; });
        return [n, [...own, ...vn]];
      }),
    ) as Record<NodeId, Rail[]>,
  );
  const up = $derived({ pve1: web(S, 'pve1'), pve2: web(S, 'pve2') });
  const clu = $derived(cluster(S));
  const vx = $derived(S.sdn.vnets.filter((v) => zoneOf(S, v.zone)?.k === 'vxlan'));
  /** a qué bridge va la dirección del nodo */
  const hostTo = (n: NodeId, i: Ifc) => (i.k === 'bridge' ? i.n : i.n.split('.')[0]);
  const nicSt = (n: NodeId, x: string) => {
    if (!link(S, n, x)) return 'off';
    if (suspended(S, portOf(n, x))) return 'bad';
    const b = S.nodes[n].cur.find((i) => i.k === 'bond' && i.ports.includes(x));
    if (b) return active(S, n, b.n).includes(x) ? 'ok' : 'idle';
    const r = S.nodes[n].cur.find((i) => i.k === 'bridge' && i.ports.includes(x));
    if (r && loops(S, n).includes(r.n) && r.ports.findIndex((d) => active(S, n, d).length) !== r.ports.indexOf(x)) return 'block';
    return r || S.nodes[n].cur.some((i) => i.n.startsWith(x + '.')) ? 'ok' : 'idle';
  };
  const NST: Record<string, string> = { ok: 'en uso', off: 'sin enlace', bad: 'suspendida', idle: 'de reserva', block: 'bloqueada' };
  const CAB: Record<string, string> = { ok: 'stroke-ok', off: 'stroke-line-2', bad: 'stroke-bad', idle: 'stroke-mute', block: 'stroke-warn' };
  const LED: Record<string, string> = { ok: 'fill-ok', off: 'fill-line-2', bad: 'fill-bad', idle: 'fill-mute', block: 'fill-warn' };
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const TONE = { ok: 'bg-ok-t border-ok text-ok-ink', bad: 'bg-bad-t border-bad text-bad-ink' };
  const ring = (id: string, base: string) => { const m = G.mark[id]; return m === 'ok' ? 'stroke-ok stroke-[4]' : m ? 'stroke-bad stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : `${base} group-hover:stroke-acc group-focus-visible:stroke-acc`; };
  const TOP: [string, string, string, number][] = [['pc', 'Tu PC', '10.34.99.50', 66], ['r1', 'R1', 'router', 46], ['inet', 'Internet', '', 48]];
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-2 items-center" data-legend>
  {#each NODES as n (n)}<span class={[pill, up[n] ? TONE.ok : TONE.bad]} data-web={`${n}-${up[n] ? 1 : 0}`}>{n}: {up[n] ? 'su web abre' : 'su web no abre'}</span>{/each}
  <span class={[pill, clu ? TONE.ok : TONE.bad]} data-cluster={clu ? 1 : 0}>{clu ? 'clúster unido' : 'clúster roto'}</span>
  {#if G.last}<span class={[pill, G.last.ok ? TONE.ok : TONE.bad]} data-lastres>{G.last.t}</span>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-pve > *|.coach'}>
  <svg viewBox="0 0 1200 616" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/616]" role="group" aria-label="Dos servidores Proxmox, pve1 y pve2, conectados con dos cables cada uno al switch SW1. Dentro de cada uno, sus tarjetas, sus bridges y sus máquinas virtuales">
    <defs>
      <filter id="pvsh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#3c2d14" flood-opacity=".18" /></filter>
    </defs>
    <path d="M186 60H300M900 60H954M1046 60H1077" class="fill-none stroke-ink-2" stroke-width="3" />
    {#each NODES as n (n)}
      <rect x={NX[n]} y="134" width="570" height="474" rx="16" class="fill-sheet-2 stroke-line-2 stroke-[1.6]" />
    {/each}

    <!-- cables del switch a las tarjetas -->
    {#each NODES as n (n)}{#each NICS as x (x)}
      {@const st = nicSt(n, x)}
      {@const cx = NICX[`${n}/${x}`]}
      {@const p = portOf(n, x)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`Cable de ${x} de ${n}: ${S.cab[p] ? 'enchufado' : 'suelto'}. Pulsa para ${S.cab[p] ? 'quitarlo' : 'ponerlo'}`} onclick={() => !G.busy && plug(p)} onkeydown={(e) => key(e, () => !G.busy && plug(p))} data-cable={`${n}/${x}`} data-cab={S.cab[p] ? 1 : 0}>
        <rect x={cx - 20} y="86" width="40" height="74" class="fill-transparent" />
        {#if S.cab[p]}<path d={`M${cx} 84V162`} class={['fill-none stroke-[4] group-hover:stroke-ink group-focus-visible:stroke-ink', CAB[st]]} />
        {:else}<path d={`M${cx} 84V102M${cx} 144V162`} class="fill-none stroke-line-2 stroke-[4] group-hover:stroke-ink group-focus-visible:stroke-ink" /><text x={cx} y="128" text-anchor="middle" class="font-display font-bold text-[12px] fill-mute">suelto</text>{/if}
      </g>
    {/each}{/each}

    <!-- lo que cuelga por dentro -->
    <g class="pointer-events-none">
      {#each NODES as n (n)}
        {#each rails[n] as r (r.id)}
          {#each r.devs as d (d)}
            {@const q = pos(`${n}/${d}`)}
            {@const from = NICS.includes(d) ? 195 : /^bond/.test(d) ? 254 : q.y + 16}
            {@const x0 = r.vnet ? NX[n] + 285 : q.x}
            <path d={`M${x0} ${from}V${r.y - 16}`} class={['fill-none stroke-[3.500]', r.warn ? 'stroke-warn' : 'stroke-ink-2']} />
          {/each}
        {/each}
        {#each S.nodes[n].cur.filter((i) => i.k === 'bond') as b (b.n)}{#each b.ports as x (x)}
          {@const cx = NICX[`${n}/${x}`]}
          {@const on = active(S, n, b.n).includes(x)}
          <path d={`M${cx} 195V${226}`} class={['fill-none stroke-[3.500]', on ? 'stroke-ok' : 'stroke-line-2']} stroke-dasharray={on ? undefined : '5 5'} />
        {/each}{/each}
        {#each S.nodes[n].cur.filter((i) => i.ip) as i (i.n)}
          {@const h = pos(`${n}/host`)}
          {@const to = hostTo(n, i)}
          {@const rl = rails[n].find((r) => r.n === to)}
          {#if rl}<path d={`M${h.x} 222V${rl.y - 16}`} class="fill-none stroke-l7 stroke-[3]" />
          {:else}<path d={`M${h.x} 222V240H${pos(`${n}/${to}`).x}`} class="fill-none stroke-l7 stroke-[3]" />{/if}
          <rect x={h.x - 48} y="238" width="96" height="21" rx="10.500" class="fill-l7" /><text x={h.x} y="253" text-anchor="middle" class="font-mono font-bold text-[11.5px] fill-on-color">{i.k === 'vlan' ? i.n : 'sin etiqueta'}</text>
        {/each}
      {/each}
      {#each S.vms as m (m.id)}
        {#if G.ghost?.id !== String(m.id)}
          {@const q = pos(`vm:${m.id}`)}
          {#each m.nics as x, i (i)}
            {@const rl = rails[m.node].find((r) => r.n === x.br)}
            {@const cx = q.x + (m.nics.length > 1 ? (i ? 34 : -34) : 0)}
            {@const g = nicSeg(S, m, i)}
            {@const vt = vnetOf(S, x.br)}
            {@const t = vt && zoneOf(S, vt.zone)?.k === 'vlan' ? vt.tag : x.tag}
            {@const c = m.on ? vlanCls(t) : 'mute'}
            <path d={`M${cx} 516V${rl ? rl.y + 16 : 492}`} class={['fill-none stroke-[3]', g.err === 'nobr' || g.err === 'nophys' ? 'stroke-bad' : STR[c]]} stroke-dasharray={g.seg ? undefined : '5 5'} />
            {#if rl}<circle {cx} cy={rl.y + 16} r="4.5" class={FILL[c]} />{/if}
            {#if g.err === 'nobr'}<text x={cx} y="486" text-anchor="middle" class="font-display font-bold text-[12px] fill-bad-ink">falta {x.br}</text>
            {:else if t}<rect x={cx - 31} y="487" width="62" height="20" rx="10" class={FILL[c]} /><text x={cx} y="501" text-anchor="middle" class={['font-mono font-bold text-[11.5px]', TXT[c]]}>VLAN {t}</text>{/if}
          {/each}
        {/if}
      {/each}
    </g>

    {#each vx as v, i (v.id)}
      <path d={`M573 ${railY(S, 'pve1', v.id)}H627`} class={['fill-none stroke-[5]', clu ? 'stroke-ok' : 'stroke-bad']} stroke-dasharray="7 5" />
      {#if !i}<text x="600" y={railY(S, 'pve1', v.id) - 12} text-anchor="middle" class="font-mono font-bold text-[11px] fill-ink stroke-paper stroke-4 [paint-order:stroke]">VXLAN</text>{/if}
    {/each}

    <!-- switch y vecinos -->
    <g class="group cursor-pointer" role="button" tabindex="0" aria-label="SW1, el switch" onclick={() => pick('sw')} onkeydown={(e) => key(e, () => pick('sw'))} data-node="sw">
      <rect x="300" y="34" width="600" height="50" rx="10" class={['fill-hw-body', ring('sw', 'stroke-transparent stroke-3')]} />
      <text x="600" y="56" text-anchor="middle" class="font-display font-bold text-[14px] fill-code-ink">SW1</text>
      {#each NODES as n (n)}{#each NICS as x (x)}
        {@const p = portOf(n, x)}
        <rect x={NICX[`${n}/${x}`] - 9} y="70" width="18" height="12" rx="2" class="fill-hw-port stroke-hw-port-line stroke-1" />
        <text x={NICX[`${n}/${x}`]} y="62" text-anchor="middle" class="font-mono text-[11px] fill-code-ink">1/0/{p[1]}{S.sw[p].ch ? ` Po${S.sw[p].ch}` : ''}</text>
      {/each}{/each}
    </g>
    {#each TOP as [id, t, s, hw] (id)}
      {@const p = pos(id)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={t} onclick={() => pick(id)} onkeydown={(e) => key(e, () => pick(id))} data-node={id}>
        <rect x={p.x - hw} y="34" width={hw * 2} height="50" rx="10" class={['fill-sheet', ring(id, 'stroke-line-2 stroke-[1.5]')]} filter="url(#pvsh)" />
        <text x={p.x} y={s ? 56 : 64} text-anchor="middle" class="font-display font-bold text-[14px] fill-ink">{t}</text>
        {#if s}<text x={p.x} y="73" text-anchor="middle" class="font-mono text-[11px] fill-ink-2">{s}</text>{/if}
      </g>
    {/each}

    {#each NODES as n (n)}
      {@const h = pos(`${n}/host`)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`El propio nodo ${n}`} onclick={() => { G.node = n; pick(n); }} onkeydown={(e) => key(e, () => { G.node = n; pick(n); })} data-node={n}>
        <rect x={h.x - 84} y="158" width="168" height="64" rx="10" class={['fill-ink', ring(`${n}/host`, G.sel === n ? 'stroke-acc stroke-3' : 'stroke-transparent stroke-3')]} />
        <text x={h.x} y="184" text-anchor="middle" class="font-display font-bold text-[17px] fill-paper">{n}</text>
        <text x={h.x} y="206" text-anchor="middle" class="font-mono text-[12px] fill-paper">{epsOf(S, n)[0]?.ip ?? 'sin dirección'}</text>
      </g>
      {#each NICS as x (x)}
        {@const id = `${n}/${x}`}
        {@const st = nicSt(n, x)}
        <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`Tarjeta ${x} de ${n}: ${NST[st]}`} onclick={() => pick(id)} onkeydown={(e) => key(e, () => pick(id))} data-node={id} data-nicst={st}>
          <rect x={NICX[id] - 48} y="161" width="96" height="35" rx="8" class={['fill-sheet', ring(id, 'stroke-line-2 stroke-[1.5]')]} />
          <circle cx={NICX[id] - 35} cy="173" r="4.5" class={LED[st]} />
          <text x={NICX[id] - 25} y="177" class="font-mono font-bold text-[12px] fill-ink">{x}</text>
          <text x={NICX[id]} y="191" text-anchor="middle" class="font-body text-[11px] fill-ink-2">{NST[st]}</text>
        </g>
      {/each}
      {#each S.nodes[n].cur.filter((i) => i.k === 'bond') as b (b.n)}
        {@const p = pos(`${n}/${b.n}`)}
        <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${b.n} de ${n}`} onclick={() => pick(`${n}/${b.n}`)} onkeydown={(e) => key(e, () => pick(`${n}/${b.n}`))} data-node={`${n}/${b.n}`}>
          <rect x={p.x - 108} y="226" width="216" height="28" rx="8" class={['fill-key-t', ring(`${n}/${b.n}`, 'stroke-ink-2 stroke-[1.5]')]} />
          <text x={p.x} y="245" text-anchor="middle" class="font-mono text-[12px] fill-ink"><tspan class="font-bold">{b.n}</tspan> {b.mode}</text>
        </g>
      {/each}
      {#each rails[n] as r (r.id)}
        <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`${r.n} de ${n}, ${r.sub}`} onclick={() => pick(r.id)} onkeydown={(e) => key(e, () => pick(r.id))} data-node={r.id}>
          <rect x={NX[n] + 14} y={r.y - 16} width="542" height="32" rx="8" class={[r.vnet ? 'fill-ok-t' : r.warn ? 'fill-warn-t' : 'fill-acc-t', ring(r.id, r.vnet ? 'stroke-ok stroke-[1.8]' : r.warn ? 'stroke-warn stroke-[1.8]' : 'stroke-acc stroke-[1.8]')]} />
          <text x={NX[n] + 285} y={r.y + 5} text-anchor="middle" class="font-mono text-[12.5px] fill-ink"><tspan class="font-bold text-[14px]">{r.n}</tspan><tspan dx="10" class="font-body fill-ink-2">{r.sub}</tspan></text>
        </g>
      {/each}
    {/each}

    {#each S.vms as m (m.id)}
      {@const p = pos(`vm:${m.id}`)}
      <g class="group cursor-pointer" role="button" tabindex="0" aria-label={`Máquina ${m.id} ${m.name}, en ${m.node}, ${m.on ? 'encendida' : 'apagada'}`} onclick={() => pick(`vm:${m.id}`)} onkeydown={(e) => key(e, () => pick(`vm:${m.id}`))} data-node={`vm:${m.id}`} data-at={m.node}>
        <rect x={p.x - 64} y={p.y - 32} width="128" height="64" rx="11" class={[m.on ? 'fill-sheet' : 'fill-paper-3', ring(`vm:${m.id}`, 'stroke-line-2 stroke-[1.5]')]} filter="url(#pvsh)" />
        <g class="gl">{@html glyph('server', p.x - 45, p.y - 9)}</g>
        <text x={p.x - 24} y={p.y - 10} class="font-display font-bold text-[14px] fill-ink">{m.name}</text>
        <text x={p.x - 24} y={p.y + 5} class="font-mono text-[11px] fill-ink-2">{m.on ? m.id : 'apagada'}</text>
        <text x={p.x} y={p.y + 23} text-anchor="middle" class="font-mono text-[11.5px] fill-ink">{bare(m.nics[0]?.ip ?? '') || 'sin dirección'}</text>
        {#if S.fw.dc && S.fw.vms[m.id]?.on && m.nics.some((x) => x.fw)}<g class="gl" data-shield={m.id}><path d={`M${p.x + 50} ${p.y - 25}l8 3v6c0 5-3 8-8 10c-5-2-8-5-8-10v-6z`} style="fill: var(--ok-t); stroke: var(--ok)" /></g>{/if}
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.3 + 22}
      <g class="pointer-events-none"><rect x={d.x - w2 / 2} y={d.y - 60} width={w2} height="26" rx="13" class={s.k === 'bad' ? 'fill-bad' : 'fill-ok'} /><text x={d.x} y={d.y - 42} text-anchor="middle" class="font-mono font-bold text-[12.5px] fill-on-color">{s.t}</text></g>
    {/each}
    <g id="pk-pve" class="pointer-events-none"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2 min-w-0 [overflow-wrap:anywhere]">{@html G.cap || 'Las barras son <b>bridges</b>: switches dentro del servidor. Pulsa un <b>cable</b> para quitarlo o ponerlo, y cualquier cosa para ver su ficha.'}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  :global(#pk-pve .pkt .bd) { fill: var(--acc); }
  :global(#pk-pve .pkt path) { stroke: var(--paper); }
  :global(#pk-pve .pkt.enc .bd) { fill: var(--l7); }
  :global(#pk-pve .pkt.ans .bd) { fill: var(--ok); }
  :global(#pk-pve .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-pve .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-pve .pkt.ans .lb rect) { fill: var(--ok-ink); }
  :global(#pk-pve .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-pve .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
