<script lang="ts">
  import { pan } from '../../kit/pan';
  import { glyph } from '../../kit/diagram';
  import { G, gev, nameOf, whoMac, tone, liveVlan, vlanOfHost, gwAlive, ifLive, trouble, physIfs, lanIfs, sviLive, pos, hostX, PX, fwAt, SWX0, SWX1, SWY, PORTY, BUSY, FWP, FWW, FWH, INET, HY, L3P, WAN, FW, SW, portOf, vlanOf, sviName } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { vexists, type IvHdr, type Tone } from '../../engine/ivr';

  const S = $derived(G.S);
  const CW = 174,
    CH = 84;
  const ZC: Record<Tone, { fill: string; line: string; ink: string; sink: string; bg: string; txt: string; bd: string }> = {
    a: { fill: 'fill-zone-a', line: 'stroke-zone-a-line', ink: 'fill-zone-a-ink', sink: 'stroke-zone-a-ink', bg: 'bg-zone-a', txt: 'text-zone-a-ink', bd: 'border-zone-a-line' },
    b: { fill: 'fill-zone-b', line: 'stroke-zone-b-line', ink: 'fill-zone-b-ink', sink: 'stroke-zone-b-ink', bg: 'bg-zone-b', txt: 'text-zone-b-ink', bd: 'border-zone-b-line' },
    c: { fill: 'fill-zone-c', line: 'stroke-zone-c-line', ink: 'fill-zone-c-ink', sink: 'stroke-zone-c-ink', bg: 'bg-zone-c', txt: 'text-zone-c-ink', bd: 'border-zone-c-line' },
    d: { fill: 'fill-zone-d', line: 'stroke-zone-d-line', ink: 'fill-zone-d-ink', sink: 'stroke-zone-d-ink', bg: 'bg-zone-d', txt: 'text-zone-d-ink', bd: 'border-zone-d-line' },
    e: { fill: 'fill-zone-e', line: 'stroke-zone-e-line', ink: 'fill-zone-e-ink', sink: 'stroke-zone-e-ink', bg: 'bg-zone-e', txt: 'text-zone-e-ink', bd: 'border-zone-e-line' },
    f: { fill: 'fill-zone-f', line: 'stroke-zone-f-line', ink: 'fill-zone-f-ink', sink: 'stroke-zone-f-ink', bg: 'bg-zone-f', txt: 'text-zone-f-ink', bd: 'border-zone-f-line' },
  };
  const zc = (v: number | null | undefined) => {
    const t = tone(v);
    return t ? ZC[t] : null;
  };
  const MK: Record<string, string> = {
    in: 'stroke-acc stroke-3 fill-acc-t',
    ok: 'stroke-ok stroke-3 fill-ok-t',
    warn: 'stroke-warn stroke-3 fill-warn-t',
    bad: 'stroke-bad stroke-3 fill-bad-t',
  };
  const box = (mk: string | undefined, sel: boolean) =>
    (mk && MK[mk]) || (sel ? 'stroke-acc stroke-3 fill-sheet' : 'fill-sheet stroke-line-2 stroke-[1.4] group-focus-visible:stroke-acc group-focus-visible:stroke-3 group-hover:stroke-ink-2');
  const SAY: Record<string, [string, string]> = {
    ok: ['fill-ok', 'fill-on-color'],
    no: ['fill-paper-3', 'fill-mute'],
    ask: ['fill-acc', 'fill-on-color'],
    warn: ['fill-warn', 'fill-ink'],
    bad: ['fill-bad', 'fill-on-color'],
  };

  function pick(id: string, port?: number) {
    G.sel = id;
    if (port != null) {
      G.port = port;
      gev.add('port-sel-' + port);
    }
    gev.add('sel-' + id);
    UI.side = 'ficha';
  }
  const key = (id: string, port?: number) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick(id, port));

  // ---------- leyenda y troncal ----------
  const trunks = $derived(S.sw.ports.filter((p) => p.mode === 'trunk'));
  /** VLAN que viajan etiquetadas por un puerto troncal */
  const tagged = (n: number) => {
    const p = portOf(S, n);
    return p && p.mode === 'trunk' ? p.allowed.filter((v) => v !== p.native && vexists(S, v)) : [];
  };
  const curve = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`;

  // ---------- el router ----------
  const pills = $derived(lanIfs().filter((i) => i.parent || i.ip));
  const shown = $derived(pills.slice(0, pills.length > 4 ? 3 : 4));
  const pillR = $derived(Math.min(...physIfs().filter((i) => i.port != null).map((i) => fwAt(i.port!)), FWP.x) - 16);

  // ---------- la trama ----------
  const CELLS: [keyof IvHdr, string][] = [
    ['smac', 'MAC origen'],
    ['dmac', 'MAC destino'],
    ['tag', '802.1Q'],
    ['sip', 'IP origen'],
    ['dip', 'IP destino'],
    ['ttl', 'TTL'],
  ];
  const changed = (k: keyof IvHdr) => !!G.hdr && !!G.phdr && G.hdr[k] !== G.phdr[k];
  const val = (k: keyof IvHdr, h: IvHdr) => (k === 'tag' ? (h.trunk ? (h.tag != null ? `VID ${h.tag}` : 'nativa') : 'sin etiqueta') : String(h[k]));
  const sub = (k: keyof IvHdr, h: IvHdr) => (k === 'smac' || k === 'dmac' ? whoMac(String(h[k]), h.rif) : k === 'tag' ? (h.trunk ? 'en el troncal' : 'solo acceso') : '');
  const vlanTxt = (v: number | null) => (v == null ? '' : `VLAN ${v}${vlanOf(S, v) ? ' ' + vlanOf(S, v)!.name : ''}`);
</script>

<div class="py-2 px-3 border-b border-line bg-sheet-2 min-h-14 flex flex-wrap gap-x-4 gap-y-1.5 items-center" data-legend>
  <div class="flex flex-wrap gap-1.5">
    {#each S.vlans as v (v.id)}
      {@const z = ZC[v.tone]}
      <span class={['inline-flex gap-1.5 items-baseline rounded-lg border-[1.5px] py-0.5 px-2 text-[13px]', z.bg, z.bd]} data-vlan-chip={v.id}>
        <b class={z.txt}>VLAN {v.id}</b><span class="text-ink-2">{v.name}</span>{#if v.net}<code class="text-[12px] bg-transparent p-0 text-ink-2">{v.net}/{v.prefix}</code>{/if}
      </span>
    {/each}
    {#if !S.vlans.length}<span class="text-[13.5px] text-mute">El switch solo tiene la VLAN 1.</span>{/if}
  </div>
  <p class="m-0 text-[13px] text-ink-2" data-trunk-sum>
    {#if trunks.length}
      {#each trunks as t (t.n)}<span class="mr-3">Troncal <b>puerto {t.n}</b>: con etiqueta <b class="font-mono">{tagged(t.n).join(', ') || 'ninguna'}</b>, nativa <b class="font-mono">{t.native}</b></span>{/each}
    {:else}<span class="text-mute">Sin troncales: cada puerto lleva una sola VLAN.</span>{/if}
  </p>
</div>

<div class="pan flex-1 min-h-0 flex flex-col max-sm:flex-none max-sm:overflow-x-auto max-sm:overscroll-x-contain" use:pan={'#pk-iv > *|.coach'}>
  <svg viewBox="0 0 1200 560" class="flex-1 min-h-0 w-full block select-none max-sm:flex-none max-sm:min-w-[900px] max-sm:h-auto max-sm:aspect-[1200/560]" role="group" aria-label="El switch de planta con sus VLAN y el router">
    <defs>
      <filter id="ish" x="-20%" y="-20%" width="140%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#3c2d14" flood-opacity=".16" /></filter>
    </defs>

    <!-- Internet -->
    {#if S.r && S.internet}
      <path d="M{FWP.x - FWW / 2} {FWP.y}L{INET.x + 64} {INET.y + 4}" class="fill-none stroke-cable-2 stroke-[3.5]" stroke-dasharray="8 6" />
      <g data-inet>
        <path d="M{INET.x - 70} {INET.y + 26}h128a30 30 0 0 0 0-60 42 42 0 0 0-78-14 32 32 0 0 0-50 74z" class={G.mark.inet === 'ok' ? 'stroke-ok stroke-3 fill-ok-t' : G.mark.inet === 'bad' ? 'stroke-bad stroke-3 fill-bad-t' : 'fill-sheet stroke-line-2 stroke-[1.5]'} />
        <text x={INET.x - 6} y={INET.y + 3} class="font-display font-bold text-[17px] fill-ink" text-anchor="middle">Internet</text>
        <text x={INET.x - 130} y={INET.y + 2} text-anchor="end" class="font-mono text-[12.5px] fill-ink-2">{WAN[0].name}</text>
      </g>
    {/if}

    <!-- cables de los equipos -->
    {#each S.hosts as h (h.id)}
      {@const v = liveVlan(h)}
      {@const z = zc(v)}
      <path d={curve(hostX(h.id), HY - CH / 2, PX(h.port), PORTY + 10)} class={['fill-none stroke-[4]', !h.on ? 'stroke-bad' : z ? z.sink : 'stroke-mute']} stroke-linecap="round" stroke-dasharray={!h.on || v == null ? '6 7' : undefined} />
    {/each}

    <!-- cables del router -->
    {#if S.r}
      {#each physIfs().filter((i) => i.port != null) as i (i.name)}
        {@const p = portOf(S, i.port!)}
        {@const x1 = fwAt(i.port!)}
        {@const x2 = PX(i.port!)}
        {@const tg = tagged(i.port!)}
        {#if p?.mode === 'trunk'}
          <path d="M{x1} {FWP.y + FWH / 2}L{x2} {PORTY - 10}" class="fill-none stroke-ink stroke-[13]" stroke-linecap="round" data-trunk-cable={i.port} />
          {#each tg as v, k (v)}
            {@const z = zc(v)}
            {@const off = (k - (tg.length - 1) / 2) * 3}
            <path d="M{x1 + off} {FWP.y + FWH / 2 + 4}L{x2 + off} {PORTY - 14}" class={['fill-none stroke-[2.2]', z ? z.sink : 'stroke-paper']} />
          {/each}
        {:else}
          {@const z = zc(p ? p.vlan : null)}
          <path d="M{x1} {FWP.y + FWH / 2}L{x2} {PORTY - 10}" class={['fill-none stroke-[4]', !i.up || !S.r.on ? 'stroke-bad' : z ? z.sink : 'stroke-mute']} stroke-linecap="round" stroke-dasharray={i.up && S.r.on ? undefined : '6 7'} />
        {/if}
      {/each}
    {/if}

    <!-- el switch -->
    <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`${S.sw.name}, switch de ${S.sw.l3 ? 'capa 3' : 'capa 2'}`} onclick={() => pick(SW)} onkeydown={key(SW)} data-node="sw">
      <rect x={SWX0} y={SWY - 52} width={SWX1 - SWX0} height="104" rx="12" class={['fill-hw-body [transition:stroke_0.2s]', G.sel === SW ? 'stroke-acc stroke-3' : G.mark[SW] ? MK[G.mark[SW]] : 'stroke-transparent group-focus-visible:stroke-acc group-focus-visible:stroke-3']} filter="url(#ish)" />
      <text x={SWX0 + 14} y={SWY - 30} class="font-display font-bold text-[15px] fill-code-ink">{S.sw.name}</text>
      <text x={SWX0 + 14} y={SWY - 13} class="font-body text-[12px] fill-code-ink">{S.sw.l3 ? 'capa 3' : 'capa 2'}</text>
      <path d="M{PX(1) - 20} {BUSY}H{PX(S.sw.ports.length) + 20}" class="stroke-hw-dim stroke-[1.5]" stroke-dasharray="3 5" />
    </g>
    {#each S.sw.ports as p (p.n)}
      {@const z = p.mode === 'access' ? zc(p.vlan) : null}
      {@const dead = p.mode === 'access' && !vexists(S, p.vlan)}
      <g class="group cursor-pointer focus-visible:outline-none" role="button" tabindex="0" aria-label={`Puerto ${p.n}: ${p.mode === 'access' ? `acceso, VLAN ${p.vlan}` : `troncal, etiquetadas ${tagged(p.n).join(', ') || 'ninguna'}, nativa ${p.native}`}`} onclick={() => pick(SW, p.n)} onkeydown={key(SW, p.n)} data-port={p.n}>
        <rect x={PX(p.n) - 17} y={PORTY - 13} width="34" height="26" rx="4" class={[p.mode === 'trunk' ? 'fill-ink stroke-paper' : z ? `${z.fill} ${z.line}` : 'fill-hw-port stroke-hw-dim', G.sel === SW && G.port === p.n ? 'stroke-acc stroke-3' : 'stroke-[1.5] group-hover:stroke-paper group-focus-visible:stroke-acc group-focus-visible:stroke-3']} stroke-dasharray={dead ? '3 3' : undefined} />
        {#if p.mode === 'trunk'}
          {#each tagged(p.n).slice(0, 5) as v, k (v)}{@const zz = zc(v)}<rect x={PX(p.n) - 13 + k * 6} y={PORTY - 8} width="4" height="16" rx="1" class={zz ? zz.ink : 'fill-paper'} />{/each}
        {/if}
        <text x={PX(p.n)} y={PORTY + 30} text-anchor="middle" class="font-mono text-[12px] font-semibold fill-code-ink">{p.n}</text>
        <text x={PX(p.n)} y={PORTY + 44} text-anchor="middle" class="font-mono text-[10.5px] fill-code-ink">{p.mode === 'trunk' ? 'troncal' : p.vlan === 1 ? '' : 'v' + p.vlan}</text>
      </g>
    {/each}

    <!-- switch de capa 3: sus SVI -->
    {#if S.sw.l3}
      {@const sv = S.sw.svis}
      <g aria-hidden="true">
        <rect x={L3P.x - 62} y={L3P.y - 11} width="124" height="22" rx="11" class={S.sw.routing ? 'fill-acc' : 'fill-paper-3'} />
        <text x={L3P.x} y={L3P.y + 4.5} text-anchor="middle" class={['font-body font-bold text-[12px]', S.sw.routing ? 'fill-on-color' : 'fill-mute']}>{S.sw.routing ? 'ip routing' : 'sin ip routing'}</text>
      </g>
      {#each sv as s, k (s.vlan)}
        {@const z = zc(s.vlan)}
        {@const live = sviLive(s.vlan)}
        {@const lab = `${sviName(s.vlan)} ${s.ip ? s.ip + '/' + s.prefix : 'sin IP'}`}
        {@const w = lab.length * 7.3 + 26}
        {@const x = 600 + (k - (sv.length - 1) / 2) * 212}
        <g data-svi={s.vlan}>
          <path d="M{x} {SWY - 64}L{L3P.x} {SWY - 52}" class={['fill-none stroke-[2]', z ? z.sink : 'stroke-mute']} stroke-dasharray={live ? undefined : '4 4'} />
          <rect x={x - w / 2} y={SWY - 88} width={w} height="24" rx="12" class={[live ? 'fill-sheet' : 'fill-bad-t', live && z ? z.sink : 'stroke-bad', 'stroke-[2]']} stroke-dasharray={live ? undefined : '4 3'} />
          <circle cx={x - w / 2 + 12} cy={SWY - 76} r="5" class={z ? z.ink : 'fill-mute'} />
          <text x={x + 7} y={SWY - 71.5} text-anchor="middle" class="font-mono text-[12.5px] font-semibold fill-ink">{lab}</text>
        </g>
      {/each}
    {/if}

    <!-- el router -->
    {#if S.r}
      {@const r = S.r}
      {@const mk = G.mark[FW]}
      <g class="group cursor-pointer focus-visible:outline-none" data-node="fw" role="button" tabindex="0" aria-label={`${r.name}, ${pills.map((i) => `${i.name} ${i.ip || 'sin IP'}`).join(', ')}`} onclick={() => pick(FW)} onkeydown={key(FW)}>
        <g opacity={r.on ? 1 : 0.5}>
          <rect x={FWP.x - FWW / 2} y={FWP.y - FWH / 2} width={FWW} height={FWH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(mk, G.sel === FW)]} filter="url(#ish)" />
          <rect x={FWP.x - FWW / 2 + 11} y={FWP.y - 19} width="38" height="38" rx="8" class="fill-ink" />
          <g class="gl gl-r">{@html glyph(r.os === 'opnsense' ? 'fw' : 'router', FWP.x - FWW / 2 + 30, FWP.y)}</g>
          <text x={FWP.x - FWW / 2 + 58} y={FWP.y - 4} class="font-display font-bold text-[18px] fill-ink">{r.name}</text>
          <text x={FWP.x - FWW / 2 + 58} y={FWP.y + 16} class={['font-body text-[13px]', r.fwd ? 'fill-mute' : 'fill-bad-ink font-bold']}>{!r.on ? 'apagado' : !r.fwd ? 'NO reenvía' : r.filter ? 'reenvía con reglas' : 'reenvía (Linux)'}</text>
        </g>
        {#if G.say[FW]}
          {@const s = G.say[FW]}
          {@const sw = s.t.length * 7.4 + 22}
          <g class="pointer-events-none" data-say={s.k}>
            <rect x={FWP.x - sw / 2} y={FWP.y - FWH / 2 - 32} width={sw} height="26" rx="13" class={SAY[s.k][0]} />
            <text x={FWP.x} y={FWP.y - FWH / 2 - 14} text-anchor="middle" class={['font-body font-bold text-[13px]', SAY[s.k][1]]}>{s.t}</text>
          </g>
        {/if}
      </g>
      {#each shown as i, k (i.name)}
        {@const z = zc(i.tag ?? (i.port != null ? portOf(S, i.port)?.vlan : null))}
        {@const live = ifLive(i)}
        {@const lab = `${i.name} ${i.ip ? i.ip + '/' + i.prefix : 'sin IP'}`}
        {@const w = lab.length * 7.3 + 30}
        {@const y = FWP.y + FWH / 2 + 22 + k * 26}
        <g data-if={i.name} data-live={live || undefined}>
          <title>{live ? `${i.name}: en la VLAN ${i.tag ?? ''}` : `${i.name}: ${trouble(i)}`}</title>
          <path d="M{pillR} {y}H{pillR + 14}" class={['stroke-[2]', z ? z.sink : 'stroke-mute']} />
          <rect x={pillR - w} y={y - 11} width={w} height="22" rx="11" class={[live ? 'fill-sheet' : 'fill-bad-t', live && z ? z.sink : 'stroke-bad', 'stroke-[2]']} stroke-dasharray={live ? undefined : '4 3'} />
          <circle cx={pillR - w + 12} cy={y} r="5" class={z ? z.ink : 'fill-mute'} />
          <text x={pillR - w / 2 + 6} y={y + 4.5} text-anchor="middle" class={['font-mono text-[12.5px] font-semibold', live ? 'fill-ink' : 'fill-bad-ink']}>{lab}</text>
        </g>
      {/each}
      {#if pills.length > shown.length}
        <text x={pillR} y={FWP.y + FWH / 2 + 22 + shown.length * 26 + 4} text-anchor="end" class="font-body text-[12.5px] fill-ink-2">y {pills.length - shown.length} más (Panel del router)</text>
      {/if}
    {/if}

    <!-- equipos -->
    {#each S.hosts as h (h.id)}
      {@const x = hostX(h.id)}
      {@const v = liveVlan(h)}
      {@const want = vlanOfHost(h)}
      {@const z = zc(v)}
      {@const mk = G.mark[h.id]}
      {@const gwOk = h.gw ? gwAlive(h) : false}
      <g class="group cursor-pointer focus-visible:outline-none" data-node={h.id} role="button" tabindex="0" aria-label={`${h.name}, ${h.ip}, ${v != null ? 'VLAN ' + v : 'sin VLAN'}`} onclick={() => pick(h.id)} onkeydown={key(h.id)}>
        <g opacity={h.on ? 1 : 0.5}>
          <rect x={x - CW / 2} y={HY - CH / 2} width={CW} height={CH} rx="11" class={['[transition:stroke_0.2s,fill_0.2s]', box(mk, G.sel === h.id)]} filter="url(#ish)" />
          <rect x={x - CW / 2} y={HY - CH / 2} width="7" height={CH} rx="3" class={z ? z.ink : 'fill-bad'} />
          <g class="gl">{@html glyph(h.kind, x - CW / 2 + 28, HY - 14)}</g>
          <text x={x - CW / 2 + 48} y={HY - 16} class="font-display font-bold text-[16.5px] fill-ink">{h.name}</text>
          <text x={x - CW / 2 + 16} y={HY + 10} class="font-mono text-[13px] font-semibold fill-ink">{h.ip}/{h.prefix}</text>
          <text x={x - CW / 2 + 16} y={HY + 28} class={['font-mono text-[12px]', h.gw && !gwOk ? 'fill-bad-ink font-bold' : 'fill-ink-2']}>{h.gw ? `gw ${h.gw}${gwOk ? '' : ' ✕'}` : 'sin gateway'}</text>
        </g>
        <g aria-hidden="true">
          {#if v != null}
            {@const t = vlanTxt(v)}
            {@const tw = t.length * 6.6 + 16}
            <rect x={x - tw / 2} y={HY + CH / 2 + 6} width={tw} height="20" rx="10" class={z ? z.fill + ' ' + z.line : 'fill-paper-2'} />
            <text x={x} y={HY + CH / 2 + 20} text-anchor="middle" class={['font-body font-bold text-[12px]', z ? z.ink : 'fill-ink']}>{t}</text>
          {:else}
            <text x={x} y={HY + CH / 2 + 20} text-anchor="middle" class="font-body font-bold text-[12px] fill-bad-ink">{!h.on ? 'apagado' : `VLAN ${want} no existe`}</text>
          {/if}
        </g>
        {#if G.say[h.id]}
          {@const s = G.say[h.id]}
          {@const sw = s.t.length * 7.4 + 22}
          <g class="pointer-events-none">
            <rect x={x - sw / 2} y={HY - CH / 2 - 32} width={sw} height="26" rx="13" class={SAY[s.k][0]} />
            <text x={x} y={HY - CH / 2 - 14} text-anchor="middle" class={['font-body font-bold text-[13px]', SAY[s.k][1]]}>{s.t}</text>
          </g>
        {/if}
      </g>
    {/each}
    <g id="pk-iv"></g>
  </svg>
</div>

<div class="py-1.5 px-3 border-t border-line bg-sheet min-h-[58px] grid grid-cols-[7.5em_1fr] max-md:grid-cols-1 gap-x-3 gap-y-1 items-center" aria-live="polite" data-hdr>
  <p class="m-0 text-[13px] leading-tight text-ink-2"><b class="text-ink">La trama</b><span class="max-md:hidden"><br /></span><span class="md:hidden"> </span>{G.hdr ? (G.phdr ? 'amarillo: lo que cambió' : 'de este tramo') : 'de cada tramo'}</p>
  {#if G.hdr}
    {@const h = G.hdr}
    <div class="grid grid-cols-[1fr_1fr_auto_1fr_1fr_auto] max-lg:grid-cols-3 gap-1.5">
      {#each CELLS as [k, lab] (k)}
        <div class={['rounded-lg border-[1.5px] py-0.5 px-2 min-w-0 [transition:background-color_0.3s,border-color_0.3s]', changed(k) ? 'bg-warn-t border-warn' : k === 'tag' && h.trunk && h.tag != null ? 'bg-acc-t border-acc' : 'bg-sheet-2 border-line']} data-cell={k} data-changed={changed(k) || undefined}>
          <span class="flex gap-1.5 items-baseline min-w-0"><span class={['text-[11.5px] font-bold whitespace-nowrap', k === 'smac' || k === 'dmac' || k === 'tag' ? 'text-l2' : 'text-l3']}>{lab}</span>{#if sub(k, h)}<span class="text-[11.5px] text-ink-2 font-semibold truncate">{sub(k, h)}</span>{/if}</span>
          <code class="block text-[13.5px] max-sm:text-[12.5px] font-bold truncate bg-transparent p-0">{val(k, h)}</code>
        </div>
      {/each}
    </div>
  {:else}
    <p class="m-0 text-[13.5px] text-mute">Al enviar verás aquí las <b class="text-ink-2">MAC</b>, la <b class="text-ink-2">etiqueta 802.1Q</b> que lleva por el troncal, las <b class="text-ink-2">IP</b> y el <b class="text-ink-2">TTL</b> de cada tramo.</p>
  {/if}
</div>

<div class="flex gap-3 items-start py-2 px-4 border-t border-line bg-sheet-2 min-h-[62px]" aria-live="polite">
  <span class="flex-none w-7 h-7 rounded-full bg-ink text-paper grid place-items-center font-display font-extrabold text-[14px]">{G.capN}</span>
  <p class="m-0 text-[15.5px] leading-[1.45] text-ink-2">{@html G.cap || 'Usa <b>Pruébalo tú</b> para mandar un ping o abrir una conexión. Mira el color de la trama (su VLAN) y la etiqueta que lleva por el troncal. Pulsa un equipo, un puerto o el router para ver su ficha.'}</p>
</div>

<style>
  .gl :global(*) { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .gl-r :global(*) { stroke: var(--paper); }
  :global(#pk-iv .pkt .bd) { fill: var(--ink); }
  :global(#pk-iv .pkt path) { stroke: var(--paper); }
  :global(#pk-iv .pkt.arp .bd) { fill: var(--warn); }
  :global(#pk-iv .pkt.arp path) { stroke: var(--ink); }
  :global(#pk-iv .pkt.rep .bd) { fill: var(--l2); }
  :global(#pk-iv .pkt.rep path) { stroke: var(--ink); }
  :global(#pk-iv .pkt.echo .bd), :global(#pk-iv .pkt.syn .bd) { fill: var(--acc); }
  :global(#pk-iv .pkt.pong .bd) { fill: var(--ok); }
  :global(#pk-iv .pkt.rst .bd), :global(#pk-iv .pkt.err .bd) { fill: var(--bad); }
  :global(#pk-iv .pkt .lb rect) { fill: var(--ink); }
  :global(#pk-iv .pkt.arp .lb rect) { fill: var(--warn-ink); }
  :global(#pk-iv .pkt.pong .lb rect) { fill: var(--ok-ink); }
  :global(#pk-iv .pkt.err .lb rect), :global(#pk-iv .pkt.rst .lb rect) { fill: var(--bad-ink); }
  :global(#pk-iv .pkt text) { font-family: var(--fm); font-size: 11px; fill: var(--paper); }
  :global(#pk-iv .pkt .tg text) { font-size: 12px; font-weight: 700; }
</style>
