<script lang="ts">
  import { V, ev, ids, isU, isM, fmt, parse, pn, range, diag, AFT, N, type Aft } from '../../modules/vlan/engine.svelte';
  import { VS, changed } from './state.svelte';
  import { toast } from '../shell/ui.svelte';

  const S = $derived(V.S);
  let q = $state('');
  const list = $derived(ids().filter((v) => !q.trim() || String(v).includes(q.trim()) || S.vlans[v].name.toLowerCase().includes(q.trim().toLowerCase())));
  const issues = $derived(diag());
  let vchk = $state<Record<number, boolean>>({});
  let pchk = $state<Record<number, boolean>>({});
  let epvid = $state('');
  let eing = $state('');
  let eaft = $state('');
  const npsel = $derived(Object.values(pchk).filter(Boolean).length);

  function setTab(t: 'vc' | 'pc') {
    VS.tab = t;
    ev.add('tab-' + t);
  }
  // ---------- modal de VLAN ----------
  let M = $state<{ edit: boolean; vid: number | null; id: string; name: string; u: number[]; t: number[]; fu: string; ft: string; err: string } | null>(null);
  $effect(() => {
    const m = VS.modal;
    if (m && m.k === 'vlan' && !M) {
      const x = m.vid != null ? S.vlans[m.vid] : null;
      M = { edit: m.vid != null, vid: m.vid, id: '', name: x ? x.name : '', u: x ? [...x.u] : [], t: x ? [...x.t] : [], fu: x ? fmt(x.u) : '', ft: x ? fmt(x.t) : '', err: '' };
      if (m.vid == null) ev.add('open-add');
      requestAnimationFrame(() => (document.getElementById('mid') || document.getElementById('mname'))?.focus());
    }
    if (!m || m.k !== 'vlan') M = null;
  });
  function openV(v: number | null) {
    M = null;
    VS.modal = { k: 'vlan', vid: v };
  }
  function close() {
    VS.modal = null;
  }
  function toggle(k: 'u' | 't', p: number) {
    if (!M) return;
    const o = k === 'u' ? 't' : 'u';
    M[k] = M[k].includes(p) ? M[k].filter((x) => x !== p) : [...M[k], p];
    M[o] = M[o].filter((x) => x !== p);
    M.fu = fmt(M.u);
    M.ft = fmt(M.t);
  }
  function typed(k: 'u' | 't') {
    if (!M) return;
    const r = parse(k === 'u' ? M.fu : M.ft);
    if (!r.ok) return (M.err = r.err);
    M.err = '';
    M[k] = r.ports;
    const o = k === 'u' ? 't' : 'u';
    M[o] = M[o].filter((p) => !r.ports.includes(p));
    M.fu = fmt(M.u);
    M.ft = fmt(M.t);
  }
  function saveV() {
    if (!M) return;
    const er = (t: string) => (M!.err = t);
    let v = M.vid!;
    if (!M.edit) {
      v = Number(M.id.trim());
      if (!Number.isInteger(v) || v < 2 || v > 4094) return er('El VLAN ID debe ser un número entre 2 y 4094.');
      if (S.vlans[v]) return er(`La VLAN ${v} ya existe. Edítala desde la lista.`);
    }
    const name = M.name.trim();
    if (!name) return er('Ponle un nombre a la VLAN (1-16 caracteres).');
    for (const k of ['u', 't'] as const) {
      const r = parse(k === 'u' ? M.fu : M.ft);
      if (!r.ok) return er(r.err);
      M[k] = r.ports;
    }
    const both = M.u.filter((p) => M!.t.includes(p));
    if (both.length) return er(`${fmt(both)} no puede ser Untagged y Tagged a la vez en la misma VLAN.`);
    const u = [...M.u].sort((a, b) => a - b),
      t = [...M.t].sort((a, b) => a - b),
      edit = M.edit;
    const moved = v !== 1 ? u.filter((p) => isU(1, p)) : [];
    const lostPv = S.vlans[v] ? range(1, N).filter((p) => S.ports[p]!.pvid === v && !u.includes(p) && !t.includes(p)) : [];
    S.vlans[v] = { name, u, t };
    if (v !== 1) S.vlans[1].u = S.vlans[1].u.filter((p) => !u.includes(p));
    close();
    changed();
    toast(`VLAN ${v} ${edit ? 'guardada' : 'creada'}.` + (moved.length ? ` ${fmt(moved)} sale de la VLAN 1 al ser Untagged en la ${v}.` : ''));
    if (lostPv.length) toast(`Ojo: ${fmt(lostPv)} tiene PVID ${v} pero ya no es miembro de esa VLAN.`, 'e');
  }
  function delV(vs: number[]) {
    if (!vs.length) return toast('Marca primero la casilla de una o más VLAN.', 'e');
    const blocked = vs.filter((v) => range(1, N).some((p) => S.ports[p]!.pvid === v));
    if (blocked.length) return toast(`No se puede borrar la VLAN ${blocked.join(', ')}: algún puerto la usa como PVID. Cambia antes ese PVID en Port Config.`, 'e');
    VS.modal = {
      k: 'ask', title: 'Borrar VLAN', text: `¿Borrar la VLAN ${vs.join(', ')}? Los puertos dejarán de llevar ese tráfico.`,
      ok: () => {
        vs.forEach((v) => delete S.vlans[v]);
        vchk = {};
        changed();
        toast('VLAN borrada.');
      },
    };
  }
  // ---------- Port Config ----------
  function applyPorts() {
    const ps = Object.keys(pchk).map(Number).filter((p) => pchk[p]).sort((a, b) => a - b);
    if (!ps.length) return toast('Marca primero la casilla de uno o más puertos.', 'e');
    const pvs = epvid.trim();
    if (!pvs && !eing && !eaft) return toast('Escribe un PVID o elige una opción en la fila de edición.', 'e');
    if (pvs) {
      const v = Number(pvs);
      if (!Number.isInteger(v) || !S.vlans[v]) return toast(`La VLAN ${pvs} no existe. Créala antes de usarla como PVID.`, 'e');
    }
    ps.forEach((p) => {
      const P = S.ports[p]!;
      if (pvs) P.pvid = Number(pvs);
      if (eing) P.ing = eing === '1';
      if (eaft) P.aft = eaft as Aft;
    });
    epvid = '';
    eing = '';
    eaft = '';
    pchk = {};
    changed();
    toast(`Aplicado a ${fmt(ps)}.`);
  }
  function allP(e: Event) {
    const on = (e.target as HTMLInputElement).checked;
    pchk = on ? Object.fromEntries(range(1, N).map((p) => [p, true])) : {};
  }
  function rmPort(v: number, p: number) {
    const X = S.vlans[v];
    X.u = X.u.filter((x) => x !== p);
    X.t = X.t.filter((x) => x !== p);
    changed();
    toast(`${pn(p)} quitado de la VLAN ${v}.`);
  }
  function save() {
    if (!S.dirty) return toast('No hay cambios pendientes de guardar.');
    S.dirty = false;
    toast('Configuración guardada (Save Config). Sobrevivirá a un reinicio.', 'g');
  }
  const odd = range(1, 24).filter((p) => p % 2),
    even = range(1, 24).filter((p) => !(p % 2));
  const nope = () => toast('Esa sección no está en el simulador: aquí solo se practica 802.1Q VLAN.');
  // ---------- clases que se repiten (la web del switch usa Arial; los controles no heredan la letra) ----------
  const ar13 = '[font:13px_Arial,sans-serif]';
  const navb = 'px-3 py-0 border-0 border-b-[3px] [font:700_11.5px_Arial,sans-serif] tracking-[0.03em] whitespace-nowrap cursor-pointer';
  const sub = 'py-2 pr-4 pl-6';
  const ic = 'px-2 py-1 rounded-sm border-0 bg-transparent text-tp-teal-2 cursor-pointer enabled:hover:bg-tp-hover disabled:opacity-35 disabled:cursor-not-allowed disabled:text-tp-mute';
  const lnk = 'flex items-center gap-2 p-2 border-0 bg-transparent text-tp-ink-2 cursor-pointer ' + ar13;
  const pl = 'grid size-5.5 place-items-center rounded-full text-on-color font-bold';
  const tb = 'max-h-110 overflow-auto border border-tp-line';
  const tf = 'flex items-center justify-between min-h-[34px] pl-2 border border-t-0 border-tp-line bg-tp-head text-[12px]';
  const notes = 'mt-4 text-[12px] text-tp-mute';
  const nb = 'font-normal text-tp-ink-2';
  const box = 'lab-modal max-h-[90vh] overflow-auto rounded-lg shadow-[0_30px_60px_-20px_var(--shade-strong)]';
  const tpBox = box + ' w-[min(760px,100%)] bg-tp-white';
  const mh = 'px-7 py-4 bg-tp-teal text-on-color [font:19px_Arial,sans-serif]';
  const mb = 'px-7 py-2 text-tp-ink [font:13px/1.5_Arial,Helvetica,sans-serif]';
  const mf = 'sticky bottom-0 flex justify-end gap-2 px-7 pt-4 pb-5 bg-inherit';
  const help = 'mt-2 mb-0 text-[12.5px] text-tp-mute';
  const fr = 'grid grid-cols-[120px_minmax(0,220px)_auto] items-center gap-2 my-2';
  const frIn = 'p-2 rounded-sm border border-tp-line ' + ar13;
  const hint = 'text-[12px] text-tp-mute';
  const bt = 'px-6 py-2 rounded-[5px] cursor-pointer [font:16px_Arial,sans-serif]';
  const bp = bt + ' border-0 bg-tp-teal text-on-color hover:bg-tp-teal-2';
  const bo = bt + ' border border-tp-teal bg-tp-white text-tp-teal';
</script>

<div class="flex flex-1 flex-col min-h-0 m-3 overflow-hidden rounded-[10px] border border-line-2 bg-tp-white shadow-[0_18px_40px_-28px_var(--shade-warm)]">
  <div class="flex flex-none items-center gap-2 h-8 px-3 border-b border-line bg-paper-2">
    <i class="size-[11px] rounded-full bg-l8"></i><i class="size-[11px] rounded-full bg-line-2"></i><i class="size-[11px] rounded-full bg-line-2"></i>
    <span class="flex-1 max-w-105 ml-3 px-2 py-0.5 rounded-[7px] border border-line bg-sheet-2 font-mono font-medium text-[11.5px] leading-[normal] text-mute truncate">http://192.168.0.1/#vlan · Capa8 SG-28</span>
  </div>
  <div class="@container flex-1 overflow-auto bg-tp-bg text-tp-ink [font:13px/1.5_Arial,Helvetica,sans-serif]">
    <div class="flex items-center gap-1 h-11.5 px-2 bg-tp-nav text-tp-nav-ink">
      <div class="flex items-center gap-2 mr-2 whitespace-nowrap text-on-color [font:700_15px_Arial,sans-serif]">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 26 26"><rect x="1" y="7" width="24" height="12" rx="3" fill="none" stroke="#4acbd6" stroke-width="2" /><g fill="#4acbd6"><rect x="5" y="11" width="3" height="4" /><rect x="10" y="11" width="3" height="4" /><rect x="15" y="11" width="3" height="4" /></g><circle cx="21" cy="13" r="1.6" fill="#34d399" /></svg>
        Capa8 SG-28
      </div>
      <nav class="flex h-full overflow-x-auto scrollbar-none">
        {#each ['SYSTEM', 'L2 FEATURES', 'L3 FEATURES', 'QoS', 'SECURITY', 'MAINTENANCE'] as s}
          {#if s === 'L2 FEATURES'}<button class="{navb} border-tp-teal bg-tp-nav-d text-on-color">{s}</button>{:else}<button class="{navb} border-transparent bg-transparent text-tp-nav-mute hover:text-on-color" onclick={nope}>{s}</button>{/if}
        {/each}
      </nav>
      <div class="flex gap-0.5 ml-auto">
        <button id="hsave" class="tp-save relative flex items-center gap-2 p-2 rounded-md border-0 bg-transparent text-tp-nav-ink cursor-pointer hover:bg-tp-nav-d hover:text-on-color [font:12.5px_Arial,sans-serif]" class:dirty={S.dirty} title="Guardar la configuración (Save Config)" onclick={save}>
          <svg class="size-[17px]" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /><path d="M8 3v5h7V3M8 21v-7h8v7" /></svg>Save<i class="absolute top-1 left-5 hidden size-2 rounded-full bg-tp-dot"></i>
        </button>
      </div>
    </div>
    <div class="grid grid-cols-[186px_minmax(0,1fr)] min-h-[calc(100%-46px)] @max-[680px]:grid-cols-[1fr]">
      <aside class="pt-2 border-r border-tp-side-line bg-tp-side @max-[680px]:hidden">
        <div class="px-4 py-2 text-tp-ink-2">Switching ›</div>
        <div class="px-4 py-2 bg-tp-teal-d text-on-color">VLAN ⌄</div>
        <div class="bg-tp-teal-l"><div class="{sub} bg-tp-teal text-on-color">802.1Q VLAN</div><div class="{sub} text-tp-mute">MAC VLAN</div><div class="{sub} text-tp-mute">Protocol VLAN</div><div class="{sub} text-tp-mute">GVRP</div><div class="{sub} text-tp-mute">Private VLAN</div></div>
        <div class="px-4 py-2 text-tp-ink-2">Multicast ›</div>
        <div class="px-4 py-2 text-tp-ink-2">Spanning Tree ›</div>
        <div class="px-4 py-2 text-tp-ink-2">LLDP ›</div>
      </aside>
      <section class="ml-2 p-[16px_clamp(12px,2.4vw,28px)_24px] bg-tp-white @max-[680px]:ml-0">
        <div class="flex flex-wrap gap-2 mb-4">
          {#each [['vc', 'VLAN Config'], ['pc', 'Port Config']] as [t, label]}
            <button
              data-tab={t}
              class={['px-4 py-2 rounded-md border bg-tp-white cursor-pointer', ar13, VS.tab === t ? 'border-tp-teal-d text-tp-teal-d shadow-[inset_0_0_0_1px_var(--tp-teal-d)]' : 'border-tp-line-2 text-tp-ink-2']}
              onclick={() => setTab(t as 'vc' | 'pc')}>{label}</button
            >
          {/each}
        </div>
        <h2 class="mt-0 mb-4 pb-2 border-b border-tp-rule text-tp-ink tracking-[0] [font:17px_Arial,sans-serif]">{VS.tab === 'vc' ? 'VLAN Config' : 'Port Config'}</h2>
        {#if VS.tab === 'vc'}
          <div class="bar flex flex-wrap items-center gap-2 mb-2">
            <input class="w-[210px] p-2 rounded-sm border border-tp-line-2 {ar13}" bind:value={q} placeholder="Buscar VLAN ID o nombre" />
            <span class="flex-1"></span>
            <button class={lnk} id="vadd" onclick={() => openV(null)}><span class="{pl} bg-tp-teal">+</span>Add</button>
            <button class={lnk} onclick={() => delV(Object.keys(vchk).map(Number).filter((v) => vchk[v]))}><span class="{pl} bg-tp-line-2">−</span>Delete</button>
          </div>
          <div class={tb}>
            <table class="t">
              <thead><tr><th style="width:44px"></th><th>VLAN ID</th><th>VLAN Name</th><th>Members</th><th style="width:110px">Operation</th></tr></thead>
              <tbody>
                {#each list as v (v)}
                  {@const x = S.vlans[v]}
                  <tr>
                    <td><input type="checkbox" bind:checked={vchk[v]} disabled={v === 1} aria-label="Seleccionar VLAN {v}" /></td>
                    <td>{v}</td>
                    <td>{x.name}</td>
                    <td>{fmt(x.u.concat(x.t)) || '—'}<small class="block text-[11px] text-tp-mute">{x.u.length ? 'U: ' + fmt(x.u) : ''}{x.u.length && x.t.length ? ' · ' : ''}{x.t.length ? 'T: ' + fmt(x.t) : ''}</small></td>
                    <td>
                      <button class={ic} data-ed={v} title="Editar" aria-label="Editar VLAN {v}" onclick={() => openV(v)}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M14 6l4 4" /></svg></button>
                      <button class={ic} title="Borrar" aria-label="Borrar VLAN {v}" disabled={v === 1} onclick={() => delV([v])}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg></button>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <div class={tf}><span>Total: {list.length}</span></div>
        {:else}
          <div class={tb}>
            <table class="t">
              <thead>
                <tr><th style="width:44px"><input type="checkbox" onchange={allP} aria-label="Seleccionar todos" /></th><th>Port</th><th>PVID</th><th>Ingress Checking</th><th>Acceptable Frame Types</th><th>LAG</th><th>Details</th></tr>
                <tr class="edit">
                  <th></th><th></th>
                  <th><input id="epvid" bind:value={epvid} inputmode="numeric" aria-label="Nuevo PVID" /></th>
                  <th><select bind:value={eing} aria-label="Ingress Checking"><option value=""></option><option value="1">Enable</option><option value="0">Disable</option></select></th>
                  <th><select bind:value={eaft} aria-label="Acceptable Frame Types"><option value=""></option><option value="all">Admit All</option><option value="tagged">Tagged Only</option><option value="untagged">Untagged Only</option></select></th>
                  <th></th><th></th>
                </tr>
              </thead>
              <tbody>
                {#each range(1, N) as p (p)}
                  {@const P = S.ports[p]!}
                  <tr class:sel={pchk[p]}>
                    <td><input type="checkbox" class="pchk" bind:checked={pchk[p]} aria-label="Seleccionar {pn(p)}" /></td>
                    <td>{pn(p)}</td><td>{P.pvid}</td><td>{P.ing ? 'Enabled' : 'Disabled'}</td><td>{AFT[P.aft]}</td><td>---</td>
                    <td><button class="p-0 border-0 bg-transparent text-tp-teal-2 underline cursor-pointer {ar13}" data-pd={p} onclick={() => (VS.modal = { k: 'details', port: p })}>Details</button></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <div class={tf}>
            <span>Total: 28</span><span>{npsel ? `${npsel} entr${npsel === 1 ? 'y' : 'ies'} selected.` : ''}</span>
            <span class="flex"><button class="px-6 py-2 border-0 border-l border-tp-line bg-tp-white text-tp-ink cursor-pointer [font:15px_Arial,sans-serif]" onclick={() => (pchk = {})}>Cancel</button><button class="px-6 py-2 border-0 bg-tp-teal text-on-color cursor-pointer [font:15px_Arial,sans-serif]" id="papply" onclick={applyPorts}>Apply</button></span>
          </div>
        {/if}
        <div class="mt-4 px-4 py-2 border border-l-4 border-warn-line border-l-l2 bg-key-t font-body text-[14px]">
          <h4 class="mt-0 mb-2 font-display font-bold text-[14px] leading-[normal] text-ink">Diagnóstico del simulador</h4>
          <ul class="m-0 pl-4">
            {#each issues as x}<li class="my-1 text-warn-ink">{x}</li>{:else}<li class="my-1 text-ok-ink">No veo errores típicos de VLAN en esta configuración.</li>{/each}
          </ul>
          <p class={notes}>El switch real no tiene este recuadro: es una ayuda para aprender.</p>
        </div>
        {#if VS.tab === 'vc'}
          <p class={notes}><b class={nb}>Cómo leer Members:</b> la línea gris separa los puertos Untagged (U, sin etiqueta) de los Tagged (T, con etiqueta). En el switch real solo verías la lista junta.</p>
        {:else}
          <p class={notes}><b class={nb}>PVID:</b> la VLAN en la que el switch mete lo que entra <b class={nb}>sin etiqueta</b> por ese puerto. <b class={nb}>Ingress Checking:</b> si está activado, descarta lo que llegue de una VLAN de la que el puerto no es miembro. <b class={nb}>Acceptable Frame Types:</b> qué tramas acepta el puerto.</p>
        {/if}
      </section>
    </div>
  </div>
</div>

{#if VS.modal}
  <div class="ov" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
    {#if VS.modal.k === 'vlan' && M}
      <div class="box tp lab-modal" role="dialog" aria-modal="true" aria-label="VLAN Config">
        <div class="mh">VLAN Config</div>
        <div class="mb">
          <div class="fr"><label for="mid"><abbr title="Identificador de VLAN">VLAN ID</abbr>:</label>{#if M.edit}<span>{M.vid}</span>{:else}<input id="mid" bind:value={M.id} inputmode="numeric" />{/if}<span class="hint">{M.edit ? '' : '(2-4094)'}</span></div>
          <div class="fr"><label for="mname">VLAN Name:</label><input id="mname" bind:value={M.name} maxlength="16" /><span class="hint">(1-16 characters)</span></div>
          {#each [['u', 'Untagged Ports', 'Sin etiqueta: para equipos normales (PC, impresora, AP). Un puerto solo debería ser Untagged en una VLAN, y su PVID debe ser esa misma VLAN.'], ['t', 'Tagged Ports', 'Con etiqueta 802.1Q: para cables que llevan varias VLAN a la vez (firewall, otro switch, servidor con VLAN aware).']] as [k, title, help]}
            {@const key = k as 'u' | 't'}
            <h4>{title}</h4>
            <p class="help">{help}</p>
            <div class="fr">
              <label for="f{k}">Port:</label>
              {#if key === 'u'}<input id="fu" bind:value={M.fu} onchange={() => typed('u')} />{:else}<input id="ft" bind:value={M.ft} onchange={() => typed('t')} />{/if}
              <span class="hint">(Format: 1/0/1, input or choose below)</span>
            </div>
            <div class="pgrid" id="g{k}">
              {#each [odd.concat([25, 27]), even.concat([26, 28])] as row}
                <div class="prow">
                  {#each row as p}
                    {#if p === 25 || p === 26}<span class="gap"></span>{/if}
                    <button type="button" class="pt" class:on={M[key].includes(p)} title="{pn(p)}{S.dev[p] ? ' · ' + S.dev[p].name : ''}" onclick={() => toggle(key, p)}><i class:lk={!!S.dev[p]}></i>{p}</button>
                  {/each}
                </div>
              {/each}
            </div>
          {/each}
          <p class="err">{M.err}</p>
        </div>
        <div class="mf"><button class="bo" onclick={close}>Cancel</button><button class="bp" id="mok" onclick={saveV}>{M.edit ? 'Save' : 'Create'}</button></div>
      </div>
    {:else if VS.modal.k === 'details'}
      {@const p = VS.modal.port}
      {@const rows = ids().filter((v) => isM(v, p))}
      <div class="box tp lab-modal" role="dialog" aria-modal="true" aria-label="VLAN del puerto">
        <div class="mh">VLAN of port {pn(p)}</div>
        <div class="mb">
          <table class="t" style="border:1px solid var(--tp-line)">
            <thead><tr><th>VLAN ID</th><th>VLAN Name</th><th>Modo</th><th>Operation</th></tr></thead>
            <tbody>
              {#each rows as v}
                <tr><td>{v}</td><td>{S.vlans[v].name}</td><td>{isU(v, p) ? 'Untagged' : 'Tagged'}</td><td><button class="ic" title="Quitar el puerto de esta VLAN" aria-label="Quitar {pn(p)} de la VLAN {v}" onclick={() => rmPort(v, p)}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg></button></td></tr>
              {:else}
                <tr><td colspan="4">El puerto no es miembro de ninguna VLAN.</td></tr>
              {/each}
            </tbody>
          </table>
          <p class="help">La papelera quita el puerto de esa VLAN, no borra la VLAN.</p>
        </div>
        <div class="mf"><button class="bp" onclick={close}>Close</button></div>
      </div>
    {:else if VS.modal.k === 'ask'}
      {@const a = VS.modal}
      <div class="box lt lab-modal" role="dialog" aria-modal="true" aria-label={a.title}>
        <div class="mh lt">{a.title}</div>
        <div class="mb"><p>{a.text}</p></div>
        <div class="mf"><button class="btn sm" onclick={close}>Cancelar</button><button class="btn pri sm" onclick={() => { close(); a.ok(); }}>Seguir</button></div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .browser { flex: 1; min-height: 0; margin: 12px; display: flex; flex-direction: column; background: var(--tp-white); border: 1px solid var(--line-2); border-radius: 10px; overflow: hidden; box-shadow: 0 18px 40px -28px var(--shade-warm); }
  .bbar { flex: none; height: 32px; display: flex; align-items: center; gap: 8px; padding: 0 12px; background: var(--paper-2); border-bottom: 1px solid var(--line); }
  .bbar i { width: 11px; height: 11px; border-radius: 50%; background: var(--line-2); }
  .bbar i:first-child { background: var(--l8); }
  .url { margin-left: 12px; flex: 1; max-width: 420px; background: var(--sheet-2); border: 1px solid var(--line); border-radius: 7px; padding: 2px 8px; font: 500 11.5px var(--fm); color: var(--mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .swui { flex: 1; overflow: auto; font: 13px/1.5 Arial, Helvetica, sans-serif; color: var(--tp-ink); background: var(--tp-bg); container-type: inline-size; }
  .tp-top { display: flex; align-items: center; height: 46px; background: var(--tp-nav); color: var(--tp-nav-ink); padding: 0 8px; gap: 4px; }
  .tp-brand { color: var(--on-color); font: 700 15px Arial, sans-serif; display: flex; gap: 8px; align-items: center; margin-right: 8px; white-space: nowrap; }
  .tp-nav { display: flex; height: 100%; overflow-x: auto; scrollbar-width: none; }
  .tp-nav button { background: none; border: 0; border-bottom: 3px solid transparent; color: var(--tp-nav-mute); padding: 0 12px; font: 700 11.5px Arial, sans-serif; letter-spacing: 0.03em; white-space: nowrap; cursor: pointer; }
  .tp-nav button:hover { color: var(--on-color); }
  .tp-nav button.on { color: var(--on-color); background: var(--tp-nav-d); border-bottom-color: var(--tp-teal); }
  .tp-r { margin-left: auto; display: flex; gap: 2px; }
  .tp-r button { background: none; border: 0; color: var(--tp-nav-ink); display: flex; align-items: center; gap: 8px; padding: 8px 8px; border-radius: 6px; position: relative; font: 12.5px Arial, sans-serif; cursor: pointer; }
  .tp-r button:hover { background: var(--tp-nav-d); color: var(--on-color); }
  .tp-r button svg { width: 17px; height: 17px; stroke: currentColor; fill: none; stroke-width: 2; }
  .tp-save i { position: absolute; top: 4px; left: 20px; width: 8px; height: 8px; border-radius: 50%; background: var(--tp-dot); display: none; }
  .tp-save.dirty i { display: block; animation: blink 1.2s infinite; }
  @keyframes blink { 50% { opacity: 0.2; } }
  .adm { display: grid; grid-template-columns: 186px minmax(0, 1fr); min-height: calc(100% - 46px); }
  .sb { background: var(--tp-side); border-right: 1px solid var(--tp-side-line); padding-top: 8px; }
  .sb .g { padding: 8px 16px; color: var(--tp-ink-2); }
  .sb .g.open { background: var(--tp-teal-d); color: var(--on-color); }
  .sb .sub { background: var(--tp-teal-l); }
  .sb .sub div { padding: 8px 16px 8px 24px; color: var(--tp-ink-2); }
  .sb .sub div.on { background: var(--tp-teal); color: var(--on-color); }
  .sb .sub div.off { color: var(--tp-mute); }
  .mn { padding: 16px clamp(12px, 2.4vw, 28px) 24px; background: var(--tp-white); margin: 0 0 0 8px; }
  .tabs { display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
  .tabs button { background: var(--tp-white); border: 1px solid var(--tp-line-2); color: var(--tp-ink-2); border-radius: 6px; padding: 8px 16px; font: 13px Arial, sans-serif; cursor: pointer; }
  .tabs button.on { border-color: var(--tp-teal-d); color: var(--tp-teal-d); box-shadow: inset 0 0 0 1px var(--tp-teal-d); }
  .h2 { font: 17px Arial, sans-serif; margin: 0 0 16px; padding-bottom: 8px; border-bottom: 1px solid var(--tp-rule); color: var(--tp-ink); letter-spacing: 0; }
  .bar { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
  .bar input { border: 1px solid var(--tp-line-2); border-radius: 4px; padding: 8px 8px; width: 210px; font: 13px Arial, sans-serif; }
  .bar .sp { flex: 1; }
  .lnk { background: none; border: 0; color: var(--tp-ink-2); display: flex; align-items: center; gap: 8px; padding: 8px; font: 13px Arial, sans-serif; cursor: pointer; }
  .lnk .pl { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--tp-teal); color: var(--on-color); font-weight: 700; }
  .lnk .mi { background: var(--tp-line-2); }
  .tb { border: 1px solid var(--tp-line); overflow: auto; max-height: 440px; }
  table.t { width: 100%; border-collapse: collapse; font-size: 13px; text-align: center; }
  .t th { background: var(--tp-head); font-weight: 400; color: var(--tp-ink); padding: 8px 8px; border-bottom: 1px solid var(--tp-line); position: sticky; top: 0; z-index: 1; }
  .t td { padding: 8px 8px; border-bottom: 1px solid var(--tp-row); }
  .t tr:hover td { background: var(--tp-hover); }
  .t tr.sel td { background: var(--tp-sel); }
  .t .mem small { display: block; color: var(--tp-mute); font-size: 11px; }
  .t .edit th { background: var(--tp-edit); padding: 4px 8px; top: 38px; }
  .t .edit input, .t .edit select { width: 100%; border: 1px solid var(--tp-line-2); border-radius: 3px; padding: 4px 8px; background: var(--tp-white); font: 13px Arial, sans-serif; }
  .ic { background: none; border: 0; color: var(--tp-teal-2); padding: 4px 8px; border-radius: 4px; cursor: pointer; }
  .ic:hover { background: var(--tp-hover); }
  .ic[disabled] { opacity: 0.35; cursor: not-allowed; color: var(--tp-mute); background: none; }
  .tf { display: flex; align-items: center; justify-content: space-between; border: 1px solid var(--tp-line); border-top: 0; background: var(--tp-head); font-size: 12px; padding-left: 8px; min-height: 34px; }
  .tf .bs { display: flex; }
  .tf .bs button { border: 0; padding: 8px 24px; font: 15px Arial, sans-serif; cursor: pointer; }
  .tf .cn { background: var(--tp-white); color: var(--tp-ink); border-left: 1px solid var(--tp-line) !important; }
  .tf .ap { background: var(--tp-teal); color: var(--on-color); }
  .bp { background: var(--tp-teal); color: var(--on-color); border: 0; border-radius: 5px; padding: 8px 24px; font: 16px Arial, sans-serif; cursor: pointer; }
  .bp:hover { background: var(--tp-teal-2); }
  .bo { background: var(--tp-white); color: var(--tp-teal); border: 1px solid var(--tp-teal); border-radius: 5px; padding: 8px 24px; font: 16px Arial, sans-serif; cursor: pointer; }
  .link { background: none; border: 0; color: var(--tp-teal-2); padding: 0; font: 13px Arial, sans-serif; cursor: pointer; text-decoration: underline; }
  .diag { margin-top: 16px; border: 1px solid var(--warn-line); border-left: 4px solid var(--l2); padding: 8px 16px; background: var(--key-t); font-family: var(--fb); font-size: 14px; }
  .diag h4 { margin: 0 0 8px; font: 700 14px var(--fd); color: var(--ink); }
  .diag ul { margin: 0; padding-left: 16px; }
  .diag li { margin: 4px 0; }
  .diag .w { color: var(--warn-ink); }
  .diag .g { color: var(--ok-ink); }
  .notes { color: var(--tp-mute); font-size: 12px; margin-top: 16px; }
  .notes b { color: var(--tp-ink-2); font-weight: 400; }
  @container (max-width: 680px) { .adm { grid-template-columns: 1fr; } .sb { display: none; } .mn { margin: 0; } }

  .ov { position: fixed; inset: 0; background: var(--scrim); display: grid; place-items: center; z-index: 60; padding: 20px; }
  .box { background: var(--tp-white); border-radius: 8px; width: min(760px, 100%); max-height: 90vh; overflow: auto; box-shadow: 0 30px 60px -20px var(--shade-strong); }
  .box.lt { width: min(440px, 100%); background: var(--sheet); }
  .mh { background: var(--tp-teal); color: var(--on-color); font: 19px Arial, sans-serif; padding: 16px 28px; }
  .mh.lt { background: var(--ink); font-family: var(--fd); font-weight: 700; }
  .mb { padding: 8px 28px; font: 13px/1.5 Arial, Helvetica, sans-serif; color: var(--tp-ink); }
  .box.lt .mb { font-family: var(--fb); font-size: 16px; }
  .mf { display: flex; justify-content: flex-end; gap: 8px; padding: 16px 28px 20px; position: sticky; bottom: 0; background: inherit; }
  .box.tp h4 { font: 16px Arial, sans-serif; margin: 20px 0 4px; padding-bottom: 8px; border-bottom: 1px solid var(--tp-rule); }
  .box.tp .help { color: var(--tp-mute); font-size: 12.5px; margin: 8px 0 0; }
  .fr { display: grid; grid-template-columns: 120px minmax(0, 220px) auto; align-items: center; gap: 8px; margin: 8px 0; }
  .fr input { border: 1px solid var(--tp-line); border-radius: 4px; padding: 8px 8px; font: 13px Arial, sans-serif; }
  .fr .hint { color: var(--tp-mute); font-size: 12px; }
  .pgrid { padding: 8px 4px 8px; overflow-x: auto; }
  .prow { display: flex; gap: 8px; margin: 8px 0; width: max-content; }
  .prow .gap { width: 30px; }
  .pt { position: relative; width: 32px; height: 30px; border: 1px solid var(--tp-port-line); background: var(--tp-white); border-radius: 2px; font-size: 12px; color: var(--tp-ink); padding: 8px 0 0; cursor: pointer; }
  .pt::before { content: ''; position: absolute; left: 9px; top: -1px; width: 12px; height: 6px; border: 1px solid var(--tp-port-line); border-top: 0; background: var(--tp-white); }
  .pt.on { background: var(--tp-port-on); border-color: var(--tp-port-on-line); }
  .pt.on::before { background: var(--tp-port-on); border-color: var(--tp-port-on-line); }
  .pt i { position: absolute; right: 2px; top: 2px; width: 5px; height: 5px; border-radius: 50%; background: var(--tp-line-2); }
  .pt i.lk { background: var(--tp-teal); }
  .err { color: var(--bad-ink); min-height: 20px; margin: 8px 0 0; font-size: 13px; }
</style>
