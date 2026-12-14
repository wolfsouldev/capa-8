<script lang="ts">
  import { LY } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { frame, LAYER_NAME, PIECES, type Hdr } from '../../engine/layers';

  const hdrs = $derived(LY.stage?.n === 1 ? frame(LY.S.msg, LY.stage.dev === 'pc' || LY.stage.dev === 'sw' ? 'lan' : 'srv') : (LY.stage?.hdrs ?? frame(LY.S.msg, 'lan')));
  const lan = $derived(frame(LY.S.msg, 'lan'));
  const HD: Record<number, string> = { 7: 'border-l7', 4: 'border-l4', 3: 'border-l3', 2: 'border-l2' };
  const ORDER: Record<number, string> = { 7: 'bg-l7 text-on-color', 4: 'bg-l4 text-on-color', 3: 'bg-l3 text-on-color', 2: 'bg-l2 text-ink' };
  const cell = 'border-b border-line px-2 py-1 text-left align-top';
  const changed = (h: Hdr, k: string) => {
    const o = lan.find((x) => x.id === h.id)?.fields.find((f) => f[0] === k)?.[1];
    const v = h.fields.find((f) => f[0] === k)?.[1];
    return o !== undefined && o !== v;
  };
</script>

{#if UI.view === 'diag'}
  <h2 class="ft">De abajo arriba</h2>
  <p>Cuando «no funciona», no se adivina: se prueba <b>capa por capa empezando por abajo</b>. La primera que falla es la avería. Todo lo que está encima fallará también, así que no te fíes del síntoma.</p>
  <table class="ch">
    <thead><tr><th>Capa</th><th>Pregunta</th><th>Orden</th></tr></thead>
    <tbody>
      <tr><td>1 Física</td><td>¿Hay enlace?</td><td><code>ip link</code>: <code>LOWER_UP</code> o <code>NO-CARRIER</code></td></tr>
      <tr><td>2 Enlace</td><td>¿Conozco la MAC del gateway?</td><td><code>ip neigh</code>: <code>REACHABLE</code> o <code>FAILED</code></td></tr>
      <tr><td>3 Red</td><td>¿IP correcta? ¿Llego por IP?</td><td><code>ip a</code>, <code>ip route</code>, <code>ping</code></td></tr>
      <tr><td>4 Transporte</td><td>¿El puerto está abierto?</td><td><code>nc -zv host puerto</code></td></tr>
      <tr><td>7 Aplicación</td><td>¿Nombre y servicio?</td><td><code>nslookup</code>, <code>curl -I</code></td></tr>
    </tbody>
  </table>
  <p class="mut">Pista: si <code>ping</code> a una IP funciona pero por nombre no, la red está bien y falla el DNS.</p>
{:else if UI.view === 'build'}
  <h2 class="ft">El orden de la trama</h2>
  <p>Al bajar por la pila, cada capa pone su cabecera <b>delante</b> de lo que recibe. Por eso por el cable sale primero la de la capa más baja:</p>
  <div class="order">
    {#each ['eth', 'ip', 'tcp', 'http', 'fcs'] as id}<span class={'l' + PIECES[id as 'eth'].layer}>{PIECES[id as 'eth'].name}</span>{/each}
  </div>
  <p>La <b>FCS</b> es la excepción: va al final porque se calcula sobre toda la trama, para detectar bits cambiados.</p>
  <p class="mut">Un ping no lleva TCP ni UDP: el mensaje ICMP va directamente dentro de IP.</p>
{:else}
  <h2 class="ft">Qué lleva {LY.stage ? `el ${LY.stage.pdu === 'datos' ? 'mensaje' : LY.stage.pdu}` : 'la trama'}</h2>
  <p class="mut">{LY.stage ? `En ${LY.stage.dev === 'pc' ? 'tu PC' : LY.stage.dev === 'sw' ? 'el switch' : LY.stage.dev === 'rt' ? 'el router' : 'el servidor'}, capa ${LY.stage.n} (${LAYER_NAME[LY.stage.n]}).` : 'La trama completa tal como sale de tu PC. Envía algo para verla cambiar.'}</p>
  {#each hdrs as h (h.id)}
    <div class={'hd l' + h.layer} data-ficha-hdr={h.id}>
      <b>{h.name}</b><span class="lc">capa {h.layer}</span>
      <dl>
        {#each h.fields as [k, v]}<dt>{k}</dt><dd class:chg={changed(h, k)}>{v}</dd>{/each}
      </dl>
    </div>
  {/each}
  <p class="mut">En amarillo, lo que ha cambiado el router: las MAC y el TTL. Las IP no cambian.</p>
{/if}

<style>
  .ft { font-size: 22px; margin: 0 0 8px; }
  .mut { color: var(--mute); font-size: 14.5px; }
  .hd { border-left: 6px solid var(--line-2); background: var(--sheet-2); border-radius: 8px; padding: 8px 12px; margin-bottom: 8px; }
  .hd.l7 { border-color: var(--l7); }
  .hd.l4 { border-color: var(--l4); }
  .hd.l3 { border-color: var(--l3); }
  .hd.l2 { border-color: var(--l2); }
  .hd b { font-family: var(--fd); font-size: 15.5px; }
  .lc { margin-left: 8px; font-size: 12.5px; color: var(--mute); }
  dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 2px 12px; margin: 4px 0 0; font-size: 14px; }
  dt { color: var(--mute); }
  dd { margin: 0; font-family: var(--fm); font-size: 13px; overflow-wrap: anywhere; }
  dd.chg { background: var(--hl); border-radius: 4px; padding: 0 4px; }
  .ch { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  .ch th, .ch td { text-align: left; padding: 4px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
  .ch th { color: var(--mute); font-weight: 400; }
  .order { display: flex; flex-wrap: wrap; gap: 2px; margin: 8px 0; }
  .order span { padding: 4px 8px; border-radius: 6px; font-size: 13px; font-weight: 700; color: var(--on-color); }
  .order .l7 { background: var(--l7); }
  .order .l4 { background: var(--l4); }
  .order .l3 { background: var(--l3); }
  .order .l2 { background: var(--l2); color: var(--ink); }
</style>
