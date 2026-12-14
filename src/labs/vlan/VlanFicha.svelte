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
  {#each list as v}<span class="inline-flex items-center gap-1 px-2 py-px rounded-full border border-line bg-sheet-2 font-mono text-[12.5px]"><i class="size-[9px] rounded-full" style="background:{color(v)}"></i>{v}</span>{:else}ninguna{/each}
{/snippet}

{#if P}
  <h2 class="mt-1 mb-2 font-mono text-[24px]">Puerto {pn(p)}</h2>
  <dl class="grid grid-cols-[110px_1fr] items-center gap-2 mt-0 mb-3 text-[15px]">
    <dt class="text-mute">PVID</dt><dd class={dd}>{@render chips([P.pvid])}</dd>
    <dt class="text-mute">Untagged en</dt><dd class={dd}>{@render chips(uOf(p))}</dd>
    <dt class="text-mute">Tagged en</dt><dd class={dd}>{@render chips(tOf(p))}</dd>
    <dt class="text-mute">Entrada</dt><dd class={dd}>{P.ing ? 'Ingress Checking' : 'Sin Ingress Checking'} · {AFT[P.aft]}</dd>
  </dl>
  {#each warn as w}<p class="p-2 rounded-r-lg border-l-[3px] border-warn bg-warn-t text-[14px] text-warn-ink">{w}</p>{/each}
  <h3 class="mt-4 mb-2 pb-1 border-b-[1.5px] border-dashed border-line-2 text-[17px]">Equipo conectado</h3>
  <label class={fld}>Tipo
    <select class={inp} bind:value={type} onchange={() => fill(type)}>
      <option value="">Sin equipo</option><option value="pc">PC / AP / impresora</option><option value="server">Servidor Proxmox</option><option value="firewall">Firewall</option><option value="switch">Switch</option>
    </select>
  </label>
  {#if !type}
    <p class="mut text-[14.5px]">Elige un tipo para conectar un equipo a este puerto.</p>
  {:else}
    <label class={fld}>Nombre<input class={inp} bind:value={name} maxlength="14" /></label>
    {#if type === 'pc'}
      <p class="mut text-[14.5px]">Un PC no entiende etiquetas: solo envía y recibe tramas sin etiqueta.</p>
    {:else}
      <label class={fld}>VLAN etiquetadas que entiende<input class={inp} bind:value={tags} placeholder="8,172" /></label>
      <label class={fld}>{type === 'server' ? 'Red sin etiqueta (IP de gestión), VLAN' : 'VLAN nativa sin etiqueta (opcional)'}<input class={inp} bind:value={nat} inputmode="numeric" placeholder={type === 'server' ? '8' : 'vacío = no acepta sin etiqueta'} /></label>
      <p class="mut text-[14.5px]">{type === 'server' ? 'Como vmbr0 con VLAN aware: la IP del servidor va sin etiqueta y cada VM usa su VLAN Tag.' : 'Normalmente un troncal solo usa tramas etiquetadas.'}</p>
    {/if}
  {/if}
  <div class="flex gap-2 my-2">
    <button class="btn pri sm" onclick={saveDev}>{d ? 'Guardar equipo' : 'Conectar equipo'}</button>
    {#if d}<button class="btn sm" onclick={rm}>Desconectar</button>{/if}
  </div>
  <p class="mut text-[13.5px]">Pulsa cualquier puerto o tarjeta del laboratorio para ver su ficha. Los equipos son el «otro lado del cable»: decide si entienden etiquetas.</p>
{/if}
