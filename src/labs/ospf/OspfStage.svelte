<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, K, gev, pos, ENDS, RS, cableName, nameOf } from './store.svelte';
  import { edge, half, PAIRS, RES } from './run.svelte';
  import { UI } from '../shell/ui.svelte';
  import { HOSTS, INNER, reach, linkState, costOf, areaOf, roleOf, isPassive, rt, type LinkSt } from '../../engine/ospf';

  const S = $derived(G.S);
  const k = $derived(K());
  function pick(id: string) {
    G.sel = id;
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (f: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f());
  const ZONES = [
    { t: 'Edificio de profesores', x: 8, y: 14, w: 424, h: 160, c: 'fill-zone-d', line: 'stroke-zone-d-line', ink: 'fill-zone-d-ink' },
    { t: 'Aulas', x: 8, y: 388, w: 424, h: 222, c: 'fill-zone-a', line: 'stroke-zone-a-line', ink: 'fill-zone-a-ink' },
    { t: 'Sala de servidores', x: 446, y: 14, w: 512, h: 596, c: 'fill-zone-b', line: 'stroke-zone-b-line', ink: 'fill-zone-b-ink' },
    { t: 'Internet', x: 972, y: 14, w: 220, h: 160, c: 'fill-zone-c', line: 'stroke-zone-c-line', ink: 'fill-zone-c-ink' },
    { t: 'Sede', x: 972, y: 248, w: 220, h: 362, c: 'fill-zone-e', line: 'stroke-zone-e-line', ink: 'fill-zone-e-ink' },
  ];
  const LINE: Record<LinkSt['st'], string> = { full: 'stroke-ok', '2way': 'stroke-acc', exstart: 'stroke-warn', none: 'stroke-mute', down: 'stroke-bad' };
  const TXT: Record<LinkSt['st'], string> = { full: 'FULL', '2way': '2-WAY', exstart: 'EXSTART', none: 'sin vecino', down: 'cortado' };
  const SEGOF: Record<string, string> = { a: 'a', b: 'b', c: 'c', d: 'd', 't:r1': 't', 't:r4': 't', 't:r5': 't', isp: 'isp' };
  /** el estado de cada cable; el de una pata de la troncal, el mejor que consigue ese router */
  const cables = $derived(
    Object.entries(ENDS).map(([id, [a, b]]) => {
      const seg = SEGOF[id];
      let st: LinkSt['st'] = 'none';
      if (id === 'isp') st = S.cuts.includes('isp') || rt(k.N, 'r4').ifs[1].shut ? 'down' : 'none';
      else if (seg === 't') {
        const o = PAIRS.filter((p) => p[2] === 't' && p.includes(a)).map((p) => linkState(k.N, p[0], p[1], 't').st);
        st = S.cuts.includes(id) || rt(k.N, a).ifs.find((i) => i.seg === 't')!.shut ? 'down' : o.includes('full') ? 'full' : o.includes('exstart') ? 'exstart' : 'none';
      } else st = linkState(k.N, a, b, seg).st;
      const p = edge(a, pos(b)),
        q = edge(b, pos(a));
      const ends = [[a, p, q], [b, q, p]].flatMap(([x, from, to]) => {
        const r = k.N.R.find((n) => n.id === x);
        const i = r?.ifs.find((n) => n.seg === seg);
        if (!r || !i || id === 'isp' || areaOf(r, i) === null) return [];
        const f = from as { x: number; y: number },
          t = to as { x: number; y: number };
        const d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
        const n = seg === 't' ? 0.44 : Math.min(0.3, 34 / d);
        const role = seg === 't' && st !== 'down' && !isPassive(r, i) ? roleOf(k.N, r, i) : '';
        return [{ x: f.x + (t.x - f.x) * n, y: f.y + (t.y - f.y) * n, t: `${costOf(r, i)}${role === 'DR' || role === 'BDR' ? ' ' + role : ''}`, dr: role === 'DR' }];
      });
      const ar = [a, b].map((x) => k.N.R.find((n) => n.id === x)).map((r) => (r ? areaOf(r, r.ifs.find((n) => n.seg === seg)!) : null));
      return { id, a, b, seg, st, p, q, m: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, ends, ar };
    }),
  );
  const lans = $derived([...HOSTS.filter((h) => h.id !== 'web').map((h) => ({ h: h.id, r: S.R.find((r) => r.id !== 'r7' && r.ifs.some((i) => i.seg === h.seg))!.id })), ...(S.R.some((r) => r.id === 'r7') ? [{ h: 'r7', r: 'r3' }] : [])]);
  const full = $derived(PAIRS.filter(([a, b, s]) => linkState(k.N, a, b, s).st === 'full').length);
  const pairs = $derived(INNER.flatMap((a) => INNER.filter((b) => b !== a).map((b) => reach(k, a, b))));
  const seen = $derived(pairs.filter(Boolean).length);
  const inet = $derived(INNER.filter((a) => reach(k, a, 'web')).length);
  const pill = 'whitespace-nowrap rounded-lg border-[1.5px] py-0.5 px-2 text-[13px] font-bold';
  const tone = (n: number, m: number) => (n === m ? 'bg-ok-t border-ok text-ok-ink' : n ? 'bg-warn-t border-warn text-warn-ink' : 'bg-paper-2 border-line-2 text-ink-2');
  const box = (id: string) => half(id);
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-3 gap-y-1.5 items-center" data-legend>
  <span class={[pill, tone(full, 7)]} data-full={full}>Vecinos en FULL: {full} de 7</span>
  <span class={[pill, tone(seen, 20)]} data-seen={seen}>Parejas que se ven: {seen} de 20</span>
  <span class={[pill, tone(inet, 5)]} data-inet={inet}>Con Internet: {inet} de 5</span>
  {#if G.last}<span class={[pill, G.last.t.ok ? 'bg-ok-t border-ok text-ok-ink' : 'bg-bad-t border-bad text-bad-ink']} data-lastres={G.last.t.res}>Último ping: {RES[G.last.t.res]}</span>{/if}
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-ospf > *|.coach'}>
  <svg viewBox="0 0 1200 620" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/620]" role="group" aria-label="Los seis routers del campus: R1 en el centro, R2 con los profesores, R3 con las aulas, R4 hacia Internet, R5 y R6 en la sede">
    <defs>
      <filter id="osh" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>
    {#each ZONES as z (z.t)}
      <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="18" class={[z.c, z.line, 'stroke-[1.5]']} stroke-dasharray="7 6" />
      <text x={z.x + 16} y={z.y + 24} class={['font-display font-bold text-[14px]', z.ink]}>{z.t}</text>
    {/each}

    {#each lans as l (l.h)}
      {@const p = edge(l.h, pos(l.r))}
      {@const q = edge(l.r, pos(l.h))}
      <path d={`M${p.x} ${p.y}L${q.x} ${q.y}`} class={['fill-none', l.h === 'r7' ? 'stroke-bad' : 'stroke-ink-2']} stroke-width="3" stroke-linecap="round" />
    {/each}

    {#each cables as c (c.id)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`Cable de ${cableName(c.id)}: ${c.id === 'isp' ? (c.st === 'down' ? 'cortado' : 'conectado') : TXT[c.st]}`} onclick={() => pick('l-' + c.id)} onkeydown={key(() => pick('l-' + c.id))} data-cable={c.id} data-st={c.st}>
        <path d={`M${c.p.x} ${c.p.y}L${c.q.x} ${c.q.y}`} class={['fill-none stroke-transparent group-hover:stroke-acc-t group-focus-visible:stroke-acc-t', G.sel === 'l-' + c.id && 'stroke-acc-t']} stroke-width="22" stroke-linecap="round" />
        <path d={`M${c.p.x} ${c.p.y}L${c.q.x} ${c.q.y}`} class={['fill-none', c.id === 'isp' && c.st !== 'down' ? 'stroke-ink-2' : LINE[c.st]]} stroke-width={c.seg === 'c' || c.seg === 'd' ? 3.5 : 6} stroke-linecap="round" stroke-dasharray={c.st === 'down' ? '4 11' : c.st === 'none' && c.id !== 'isp' ? '12 9' : undefined} />
      </g>
      {#if c.st === 'down'}
        <g class="pointer-events-none"><circle cx={c.m.x} cy={c.m.y} r="12" class="fill-bad" /><path d={`M${c.m.x - 5} ${c.m.y - 5}l10 10m0 -10l-10 10`} class="fill-none stroke-on-color" stroke-width="2.6" stroke-linecap="round" /></g>
      {:else if c.id !== 'isp' && c.seg !== 't' && (c.ar[0] !== null || c.ar[1] !== null)}
        {@const same = c.ar[0] === c.ar[1]}
        {@const t = same ? `área ${c.ar[0]}` : `área ${c.ar[0] ?? '?'} y ${c.ar[1] ?? '?'}`}
        {@const w = t.length * 6.8 + 14}
        <g class="pointer-events-none"><rect x={c.m.x - w / 2} y={c.m.y - 10} width={w} height="20" rx="10" class={!same ? 'fill-bad' : c.ar[0] === 0 ? 'fill-acc' : 'fill-warn'} /><text x={c.m.x} y={c.m.y + 4} text-anchor="middle" class={['font-mono font-bold text-[11px]', same && c.ar[0] !== 0 ? 'fill-ink' : 'fill-on-color']}>{t.replace(/ /g, '\u00a0')}</text></g>
      {/if}
      {#each c.ends as e, n (n)}
        {@const w = e.t.length * 7 + 12}
        <g class="pointer-events-none"><rect x={e.x - w / 2} y={e.y - 9} width={w} height="18" rx="5" class={e.dr ? 'fill-ink' : 'fill-sheet stroke-line-2'} /><text x={e.x} y={e.y + 4} text-anchor="middle" class={['font-mono font-bold text-[11px]', e.dr ? 'fill-paper' : 'fill-ink-2']}>{e.t.replace(/ /g, '\u00a0')}</text></g>
      {/each}
    {/each}

    {#each ['sw'] as id (id)}
      {@const p = pos(id)}
      <g class="pointer-events-none">
        <rect x={p.x - 30} y={p.y - 15} width="60" height="30" rx="6" class="fill-hw-body" />
        {#each [0, 1, 2, 3] as n (n)}<rect x={p.x - 20 + n * 11} y={p.y - 4} width="7" height="7" rx="1" class="fill-zone-a" />{/each}
        <text x={p.x + 40} y={p.y - 2} class="font-display font-bold text-[13px] fill-ink">La troncal</text>
        <text x={p.x + 40} y={p.y + 14} class="font-mono text-[11px] fill-ink-2">10.34.254.0/28</text>
      </g>
    {/each}

    {#each [...RS, ...(S.R.some((r) => r.id === 'r7') ? ['r7'] : [])] as id (id)}
      {@const p = pos(id)}
      {@const r = S.R.find((x) => x.id === id)!}
      {@const mk = G.mark[id]}
      {@const [hw, hh] = box(id)}
      {@const tag = k.abr[id] ? 'ABR' : k.asbr[id] ? 'ASBR' : ''}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${r.name}, ${r.label}`} onclick={() => pick(id)} onkeydown={key(() => pick(id))} data-node={id}>
        <rect x={p.x - hw} y={p.y - hh} width={hw * 2} height={hh * 2} rx="13" class={['[transition:stroke_0.2s]', id === 'r7' ? 'fill-bad-ink' : 'fill-hw-body', mk === 'ok' ? 'stroke-ok stroke-[4]' : mk === 'bad' ? 'stroke-bad stroke-[4]' : mk === 'warn' ? 'stroke-warn stroke-[4]' : G.sel === id ? 'stroke-acc stroke-3' : 'stroke-transparent stroke-3 group-hover:stroke-acc group-focus-visible:stroke-acc']} filter="url(#osh)" />
        <g class="gl gld">{@html glyph(id === 'r7' ? 'laptop' : 'router', p.x - hw + 24, p.y - 4)}</g>
        <text x={p.x - hw + 46} y={p.y - 10} class="font-display font-bold text-[15px] fill-code-ink">{r.name}</text>
        {#if tag}<text x={p.x + hw - 10} y={p.y - 10} text-anchor="end" class="font-mono font-bold text-[11px] fill-warn">{tag}</text>{/if}
        <text x={p.x - hw + 46} y={p.y + 7} class="text-[12px] fill-code-ink">{id === 'r7' ? 'se cree Moodle' : r.label}</text>
        <text x={p.x - hw + 46} y={p.y + 23} class="font-mono text-[11px] fill-code-ink" data-rid-of={id}>{r.p ? r.p.ridNow : 'sin OSPF'}</text>
      </g>
    {/each}

    {#each HOSTS as h (h.id)}
      {@const p = pos(h.id)}
      {@const mk = G.mark[h.id]}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${h.name}, ${h.ip}`} onclick={() => pick(h.id)} onkeydown={key(() => pick(h.id))} data-node={h.id}>
        <rect x={p.x - 92} y={p.y - 28} width="184" height="56" rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', mk === 'ok' ? 'fill-ok-t stroke-ok stroke-3' : mk === 'bad' ? 'fill-bad-t stroke-bad stroke-[4]' : G.sel === h.id ? 'fill-sheet stroke-acc stroke-3' : 'fill-sheet stroke-line-2 stroke-[1.4] group-hover:stroke-ink-2 group-focus-visible:stroke-acc']} filter="url(#osh)" />
        <g class="gl">{@html glyph(h.kind as 'pc', p.x - 70, p.y)}</g>
        <text x={p.x - 48} y={p.y - 3} class="font-display font-bold text-[12.5px] fill-ink">{h.name}</text>
        <text x={p.x - 48} y={p.y + 14} class="font-mono text-[11px] fill-ink-2">{h.ip}</text>
      </g>
    {/each}

    {#each Object.entries(G.say) as [id, s] (id)}
      {@const d = pos(id)}
      {@const w2 = s.t.length * 7.3 + 22}
      {@const top = id.startsWith('l-') ? d.y - 42 : d.y - (half(id)[1] + 32)}
      {@const x0 = Math.min(1190 - w2, Math.max(10, d.x - w2 / 2))}
      <g class="pointer-events-none" data-say={id}>
        <rect x={x0} y={top} width={w2} height="26" rx="13" class={s.k === 'bad' ? 'fill-bad' : s.k === 'warn' ? 'fill-warn' : s.k === 'ok' ? 'fill-ok' : 'fill-acc'} />
        <text x={x0 + w2 / 2} y={top + 18} text-anchor="middle" class={['font-mono font-bold text-[12.5px]', s.k === 'warn' ? 'fill-ink' : 'fill-on-color']}>{s.t.replace(/ /g, '\u00a0')}</text>
      </g>
    {/each}
    <g id="pk-ospf"></g>
  </svg>
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || `El número junto a cada router es el <b>coste</b> de salir por ese cable. Verde, vecinos en FULL; a rayas grises, conectados pero sin hablarse. Pulsa un cable o ${nameOf('r1')} para ver su ficha.`}</p>
</div>

<style>
  g[role='button']:focus { outline: none; }
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gld :global(*) { stroke: var(--code-ink); }
  :global(#pk-ospf .pkt .bd) { fill: var(--acc); }
  :global(#pk-ospf .pkt path) { stroke: var(--paper); }
  :global(#pk-ospf .pkt.ok .bd) { fill: var(--ok); }
  :global(#pk-ospf .pkt.bad .bd) { fill: var(--bad); }
  :global(#pk-ospf .pkt.lost .bd) { fill: var(--mute); }
  :global(#pk-ospf .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-ospf .pkt.ok .lb rect) { fill: var(--ok-ink); }
  :global(#pk-ospf .pkt.bad .lb rect) { fill: var(--bad-ink); }
  :global(#pk-ospf .pkt.lost .lb rect) { fill: var(--mute); }
  :global(#pk-ospf .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
</style>
