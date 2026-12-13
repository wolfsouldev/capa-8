<script lang="ts">
  import { IP, iev, host, sceneOf } from './store.svelte';
  import { UI, toast } from '../shell/ui.svelte';
  import { info, isIp, kindOf, KIND_NAME, maskIp, problems, hostIpProblem, MASK_OCT, PLACE } from '../../engine/ipv4';

  const h = $derived(IP.sel ? host(IP.sel) : undefined);
  let fIp = $state('');
  let fP = $state(24);
  let fGw = $state('');
  // al elegir otro equipo, o si cambia desde el terminal, el formulario se rellena con lo que tiene
  $effect(() => {
    if (!h) return;
    fIp = h.ip;
    fP = h.prefix;
    fGw = h.gw;
  });
  const can = $derived(IP.S.edit !== 'none');
  function save() {
    if (!h) return;
    const ip = fIp.trim();
    const gw = fGw.trim();
    if (ip && !isIp(ip)) return toast('Esa IP no vale: son cuatro números de 0 a 255 separados por puntos.', 'e');
    if (gw && !isIp(gw)) return toast('El gateway tiene que ser una IP, por ejemplo 192.168.10.1.', 'e');
    h.ip = ip;
    h.prefix = +fP;
    if (IP.S.edit === 'all') h.gw = gw;
    iev.add('save');
    iev.add('save-' + h.id);
    toast(`Configuración de ${h.name} guardada.`, 'g');
  }
  const I = $derived(h && isIp(h.ip) ? info(h.ip, h.prefix) : null);
  const warn = $derived(h ? problems(sceneOf(), h) : []);
  const PFX = Array.from({ length: 23 }, (_, k) => k + 8);
  const ROWS: [number, string][] = [[8, '16.777.214'], [16, '65.534'], [24, '254'], [25, '126'], [26, '62'], [27, '30'], [28, '14'], [29, '6'], [30, '2']];
</script>

{#if UI.view === 'bits'}
  <h2 class="ft">Chuleta</h2>
  <h3 class="sh">Valor de cada bit</h3>
  <div class="pv">{#each PLACE as v}<span><b>{v}</b><small>2<sup>{Math.log2(v)}</sup></small></span>{/each}</div>
  <p class="mut">Con los 8 encendidos: 128 + 64 + 32 + 16 + 8 + 4 + 2 + 1 = <b>255</b>. Por eso un octeto va de 0 a 255.</p>
  <h3 class="sh">Máscaras que más vas a ver</h3>
  <table class="t">
    <thead><tr><th>Prefijo</th><th>Máscara</th><th>Equipos</th></tr></thead>
    <tbody>{#each ROWS as [p, n]}<tr><td><code>/{p}</code></td><td><code>{maskIp(p)}</code></td><td>{n}</td></tr>{/each}</tbody>
  </table>
  <p class="mut">Un octeto de máscara solo puede valer {MASK_OCT.join(', ')}.</p>
  <h3 class="sh">Rangos privados</h3>
  <ul class="pr">
    <li><code>10.0.0.0/8</code> de 10.0.0.0 a 10.255.255.255</li>
    <li><code>172.16.0.0/12</code> de 172.16.0.0 a 172.31.255.255</li>
    <li><code>192.168.0.0/16</code> de 192.168.0.0 a 192.168.255.255</li>
  </ul>
{:else if UI.view === 'term'}
  <h2 class="ft">Órdenes de este módulo</h2>
  <table class="t">
    <tbody>
      <tr><td><code>ip a</code></td><td>tus IP y su prefijo</td></tr>
      <tr><td><code>ip route</code></td><td>tu red y tu gateway</td></tr>
      <tr><td><code>ipcalc 192.168.10.23/24</code></td><td>red, broadcast y rango en decimal y en bits</td></tr>
      <tr><td><code>sudo ip addr add IP/P dev eth0</code></td><td>pone una IP</td></tr>
      <tr><td><code>sudo ip addr del IP/P dev eth0</code></td><td>la quita</td></tr>
      <tr><td><code>sudo ip route add default via IP</code></td><td>pone el gateway</td></tr>
      <tr><td><code>ping -c 2 IP</code></td><td>¿contesta?</td></tr>
    </tbody>
  </table>
  <p class="note">Estos cambios duran hasta que reinicias. Para que se queden, se guardan en la configuración de red del sistema (NetworkManager o netplan).</p>
  <p class="mut">En Windows: <code>ipconfig</code> para verla y el panel de adaptadores de red para cambiarla.</p>
{:else if h}
  <h2 class="ttl">{h.name}</h2>
  <p class="kick">{h.kind === 'router' ? 'Router: el gateway del aula' : h.kind === 'server' ? 'Servidor' : h.kind === 'printer' ? 'Impresora' : 'PC'}, MAC <code>{h.mac}</code></p>
  {#if can}
    <form class="frm" onsubmit={(e) => { e.preventDefault(); save(); }}>
      <label class="fld">Dirección IP<input bind:value={fIp} inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="192.168.10.23" data-f="ip" /></label>
      <label class="fld">Prefijo (máscara)
        <select bind:value={fP} data-f="prefix">
          {#if !PFX.includes(fP)}<option value={fP}>/{fP} ({maskIp(fP)})</option>{/if}
          {#each PFX as p}<option value={p}>/{p} ({maskIp(p)})</option>{/each}
        </select>
      </label>
      {#if h.kind !== 'router'}
        <label class="fld">Gateway<input bind:value={fGw} inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="192.168.10.1" disabled={IP.S.edit !== 'all'} data-f="gw" /></label>
      {/if}
      <button class="btn pri sm" type="submit" data-save={h.id}>Guardar</button>
    </form>
  {:else}
    <dl class="kv">
      <dt>IP</dt><dd><code>{h.ip ? `${h.ip}/${h.prefix}` : 'sin IP'}</code></dd>
      <dt>Máscara</dt><dd><code>{maskIp(h.prefix)}</code></dd>
      {#if h.kind !== 'router'}<dt>Gateway</dt><dd><code>{h.gw || 'ninguno'}</code></dd>{/if}
    </dl>
    <p class="mut">En este escenario la configuración no se puede cambiar.</p>
  {/if}
  {#if warn.length}
    <ul class="warn" data-warn>{#each warn as w}<li>{@html w}</li>{/each}</ul>
  {/if}
  {#if I && !hostIpProblem(h.ip, h.prefix)}
    <h3 class="sh">Su red</h3>
    <dl class="kv">
      <dt>Red</dt><dd><code>{I.net}/{h.prefix}</code></dd>
      <dt>Broadcast</dt><dd><code>{I.bcast}</code></dd>
      <dt>Equipos</dt><dd><code>{I.first}</code> a <code>{I.last}</code> ({I.usable.toLocaleString('es')})</dd>
      <dt>Tipo</dt><dd>{KIND_NAME[kindOf(h.ip)]}</dd>
    </dl>
  {/if}
{:else}
  <h2 class="ft">Equipos del aula</h2>
  <table class="t">
    <thead><tr><th>Equipo</th><th>IP</th><th>Gateway</th></tr></thead>
    <tbody>
      {#each IP.S.hosts as x (x.id)}
        {@const n = problems(sceneOf(), x).length}
        <tr class:bad={n > 0}>
          <td><button class="lk" onclick={() => (IP.sel = x.id)}>{x.name}</button></td>
          <td><code>{x.ip ? `${x.ip}/${x.prefix}` : 'sin IP'}</code></td>
          <td><code>{x.kind === 'router' ? '' : x.gw || 'ninguno'}</code></td>
        </tr>
      {/each}
    </tbody>
  </table>
  <p class="mut">Pulsa un equipo del mapa o de la tabla para ver su configuración{IP.S.edit !== 'none' ? ' y cambiarla' : ''}.</p>
{/if}

<style>
  .ft { font-size: 22px; margin: 0 0 8px; }
  .ttl { font-size: 24px; margin: 4px 0 4px; }
  .kick { font-size: 13.5px; color: var(--mute); margin: 0 0 12px; }
  .kick code { font-size: 12.5px; }
  .mut { color: var(--mute); font-size: 14.5px; }
  .sh { font-size: 17px; margin: 16px 0 8px; padding-bottom: 4px; border-bottom: 1.5px dashed var(--line-2); }
  .frm { display: grid; gap: 4px; }
  .frm .btn { justify-self: start; margin-top: 4px; }
  .fld { display: grid; gap: 4px; font-size: 14px; color: var(--mute); margin-bottom: 8px; }
  .fld input, .fld select { font: inherit; font-family: var(--fm); font-size: 15px; padding: 8px 8px; border-radius: 8px; border: 1.5px solid var(--field); background: var(--sheet); color: var(--ink); }
  .fld input:disabled { background: var(--paper-2); color: var(--mute); }
  .kv { display: grid; grid-template-columns: 90px 1fr; gap: 8px; margin: 0 0 12px; font-size: 15px; }
  .kv dt { color: var(--mute); }
  .kv dd { margin: 0; }
  .warn { list-style: none; margin: 12px 0; padding: 0; display: grid; gap: 4px; }
  .warn li { background: var(--bad-t); color: var(--bad-ink); border-left: 3px solid var(--bad); border-radius: 0 8px 8px 0; padding: 8px 12px; font-size: 14.5px; }
  .note { font-size: 14.5px; color: var(--ink-2); background: var(--sheet-2); border-left: 3px solid var(--l3); padding: 8px 12px; border-radius: 0 8px 8px 0; }
  .t { width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 8px; }
  .t th { text-align: left; font-size: 12.5px; color: var(--mute); font-weight: 400; padding: 4px 8px; border-bottom: 1px solid var(--line); }
  .t td { padding: 4px 8px; border-bottom: 1px solid var(--paper-2); vertical-align: top; }
  .t code { font-size: 13px; }
  .t tr.bad td { background: var(--bad-t); }
  .lk { border: none; background: none; color: var(--acc); cursor: pointer; text-decoration: underline; font: inherit; padding: 0; }
  .pv { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 2px; }
  .pv span { display: grid; text-align: center; background: var(--sheet-2); border-radius: 6px; padding: 4px 0; }
  .pv b { font-family: var(--fm); font-size: 14px; }
  .pv small { font-size: 12px; color: var(--mute); }
  .pr { margin: 0; padding-left: 20px; font-size: 14.5px; display: grid; gap: 4px; }
</style>
