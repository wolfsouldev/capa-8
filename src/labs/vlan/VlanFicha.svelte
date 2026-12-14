<script lang="ts">
  import { V, uOf, tOf, diag, pn, AFT, type DevType } from '../../modules/vlan/engine.svelte';
  import { VS, color } from './state.svelte';
  import { toast } from '../shell/ui.svelte';

  const S = $derived(V.S);
  const p = $derived(VS.sel);
  const P = $derived(S.ports[p]);
  const d = $derived(S.dev[p]);
  const warn = $derived(diag().filter((x) => x.startsWith(pn(p) + ' ')));

  let type = $state<DevType | ''>('');
  let name = $state('');
  let tags = $state('');
  let nat = $state('');
  let lastKey = '';
  $effect(() => {
    const key = p + '|' + (d ? d.type + d.name : '');
    if (key === lastKey) return;
    lastKey = key;
    type = d ? d.type : '';
    fill(type);
  });
  function fill(t: DevType | '') {
    const same = d && d.type === t;
    const def: Record<DevType, string> = { pc: 'PC-' + p, server: 'pve50', firewall: 'OPNsense', switch: 'SW-' + p };
    name = t ? (same ? d!.name : def[t]) : '';
    tags = same ? d!.tags.join(',') : '';
    nat = same ? (d!.nat != null ? String(d!.nat) : '') : t === 'server' ? '8' : '';
  }
  function saveDev() {
    if (!type) {
      delete S.dev[p];
      return;
    }
    const nm = name.trim() || type;
    let tg: number[] = [],
      nt: number | null = null;
    if (type !== 'pc') {
      const raw = tags.trim();
      if (raw)
        for (const x of raw.split(',')) {
          const n = Number(x.trim());
          if (!Number.isInteger(n) || n < 1 || n > 4094) return toast(`"${x.trim()}" no es una VLAN válida.`, 'e');
          tg.push(n);
        }
      if (nat.trim()) {
        nt = Number(nat.trim());
        if (!Number.isInteger(nt) || nt < 1 || nt > 4094) return toast('La VLAN sin etiqueta no es válida.', 'e');
      }
      if (!tg.length && nt == null) return toast('Este equipo necesita al menos una VLAN etiquetada o una red sin etiqueta.', 'e');
    }
    S.dev[p] = { type, name: nm, tags: [...new Set(tg)], nat: nt };
    if (VS.src == null) VS.src = p;
    toast(`${nm} conectado a ${pn(p)}.`);
  }
  const fld = 'grid gap-1 mb-2 text-[14px] text-mute';
  const inp = 'p-2 rounded-lg border-[1.5px] border-field bg-sheet text-ink font-body text-[15px] leading-[inherit]';
  const dd = 'm-0 flex flex-wrap gap-1';

  function rm() {
    delete S.dev[p];
    if (VS.src === p) VS.src = null;
    toast(`Equipo desconectado de ${pn(p)}.`);
  }
</script>

{#snippet chips(list: number[])}
  {#each list as v}<span class="vt"><i style="background:{color(v)}"></i>{v}</span>{:else}ninguna{/each}
{/snippet}

{#if P}
  <h2 class="ttl">Puerto {pn(p)}</h2>
  <dl class="kv">
    <dt>PVID</dt><dd>{@render chips([P.pvid])}</dd>
    <dt>Untagged en</dt><dd>{@render chips(uOf(p))}</dd>
    <dt>Tagged en</dt><dd>{@render chips(tOf(p))}</dd>
    <dt>Entrada</dt><dd>{P.ing ? 'Ingress Checking' : 'Sin Ingress Checking'} · {AFT[P.aft]}</dd>
  </dl>
  {#each warn as w}<p class="pw">{w}</p>{/each}
  <h3 class="sh">Equipo conectado</h3>
  <label class="fld">Tipo
    <select bind:value={type} onchange={() => fill(type)}>
      <option value="">Sin equipo</option><option value="pc">PC / AP / impresora</option><option value="server">Servidor Proxmox</option><option value="firewall">Firewall</option><option value="switch">Switch</option>
    </select>
  </label>
  {#if !type}
    <p class="mut">Elige un tipo para conectar un equipo a este puerto.</p>
  {:else}
    <label class="fld">Nombre<input bind:value={name} maxlength="14" /></label>
    {#if type === 'pc'}
      <p class="mut">Un PC no entiende etiquetas: solo envía y recibe tramas sin etiqueta.</p>
    {:else}
      <label class="fld">VLAN etiquetadas que entiende<input bind:value={tags} placeholder="8,172" /></label>
      <label class="fld">{type === 'server' ? 'Red sin etiqueta (IP de gestión), VLAN' : 'VLAN nativa sin etiqueta (opcional)'}<input bind:value={nat} inputmode="numeric" placeholder={type === 'server' ? '8' : 'vacío = no acepta sin etiqueta'} /></label>
      <p class="mut">{type === 'server' ? 'Como vmbr0 con VLAN aware: la IP del servidor va sin etiqueta y cada VM usa su VLAN Tag.' : 'Normalmente un troncal solo usa tramas etiquetadas.'}</p>
    {/if}
  {/if}
  <div class="row">
    <button class="btn pri sm" onclick={saveDev}>{d ? 'Guardar equipo' : 'Conectar equipo'}</button>
    {#if d}<button class="btn sm" onclick={rm}>Desconectar</button>{/if}
  </div>
  <p class="mut small">Pulsa cualquier puerto o tarjeta del laboratorio para ver su ficha. Los equipos son el «otro lado del cable»: decide si entienden etiquetas.</p>
{/if}

<style>
  .kick { font-family: var(--fb); font-size: 11.5px; color: var(--mute); }
  .ttl { font-size: 24px; margin: 4px 0 8px; font-family: var(--fm); }
  .kv { display: grid; grid-template-columns: 110px 1fr; gap: 8px 8px; margin: 0 0 12px; font-size: 15px; align-items: center; }
  .kv dt { color: var(--mute); }
  .kv dd { margin: 0; display: flex; flex-wrap: wrap; gap: 4px; }
  .vt { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border-radius: 999px; background: var(--sheet-2); border: 1px solid var(--line); font-family: var(--fm); font-size: 12.5px; }
  .vt i { width: 9px; height: 9px; border-radius: 50%; }
  .pw { font-size: 14px; background: var(--warn-t); border-left: 3px solid var(--warn); padding: 8px 8px; border-radius: 0 8px 8px 0; color: var(--warn-ink); }
  .sh { font-size: 17px; margin: 16px 0 8px; padding-bottom: 4px; border-bottom: 1.5px dashed var(--line-2); }
  .fld { display: grid; gap: 4px; font-size: 14px; color: var(--mute); margin-bottom: 8px; }
  .fld input, .fld select { font: inherit; font-size: 15px; padding: 8px 8px; border-radius: 8px; border: 1.5px solid var(--field); background: var(--sheet); color: var(--ink); }
  .row { display: flex; gap: 8px; margin: 8px 0; }
  .mut { color: var(--mute); font-size: 14.5px; }
  .small { font-size: 13.5px; }
</style>
