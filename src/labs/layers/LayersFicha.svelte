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
  <h2 class="m-0 mb-2 text-[22px]">De abajo arriba</h2>
  <p>Cuando «no funciona», no se adivina: se prueba <b>capa por capa empezando por abajo</b>. La primera que falla es la avería. Todo lo que está encima fallará también, así que no te fíes del síntoma.</p>
  <table class="w-full border-collapse text-[13.5px]">
    <thead><tr><th class="{cell} font-normal text-mute">Capa</th><th class="{cell} font-normal text-mute">Pregunta</th><th class="{cell} font-normal text-mute">Orden</th></tr></thead>
    <tbody>
      <tr><td class={cell}>1 Física</td><td class={cell}>¿Hay enlace?</td><td class={cell}><code>ip link</code>: <code>LOWER_UP</code> o <code>NO-CARRIER</code></td></tr>
      <tr><td class={cell}>2 Enlace</td><td class={cell}>¿Conozco la MAC del gateway?</td><td class={cell}><code>ip neigh</code>: <code>REACHABLE</code> o <code>FAILED</code></td></tr>
      <tr><td class={cell}>3 Red</td><td class={cell}>¿IP correcta? ¿Llego por IP?</td><td class={cell}><code>ip a</code>, <code>ip route</code>, <code>ping</code></td></tr>
      <tr><td class={cell}>4 Transporte</td><td class={cell}>¿El puerto está abierto?</td><td class={cell}><code>nc -zv host puerto</code></td></tr>
      <tr><td class={cell}>7 Aplicación</td><td class={cell}>¿Nombre y servicio?</td><td class={cell}><code>nslookup</code>, <code>curl -I</code></td></tr>
    </tbody>
  </table>
  <p class="text-[14.5px] text-mute">Pista: si <code>ping</code> a una IP funciona pero por nombre no, la red está bien y falla el DNS.</p>
{:else if UI.view === 'build'}
  <h2 class="m-0 mb-2 text-[22px]">El orden de la trama</h2>
  <p>Al bajar por la pila, cada capa pone su cabecera <b>delante</b> de lo que recibe. Por eso por el cable sale primero la de la capa más baja:</p>
  <div class="my-2 flex flex-wrap gap-0.5">
    {#each ['eth', 'ip', 'tcp', 'http', 'fcs'] as id}<span class="rounded-md px-2 py-1 text-[13px] font-bold {ORDER[PIECES[id as 'eth'].layer]}">{PIECES[id as 'eth'].name}</span>{/each}
  </div>
  <p>La <b>FCS</b> es la excepción: va al final porque se calcula sobre toda la trama, para detectar bits cambiados.</p>
  <p class="text-[14.5px] text-mute">Un ping no lleva TCP ni UDP: el mensaje ICMP va directamente dentro de IP.</p>
{:else}
  <h2 class="m-0 mb-2 text-[22px]">Qué lleva {LY.stage ? `el ${LY.stage.pdu === 'datos' ? 'mensaje' : LY.stage.pdu}` : 'la trama'}</h2>
  <p class="text-[14.5px] text-mute">{LY.stage ? `En ${LY.stage.dev === 'pc' ? 'tu PC' : LY.stage.dev === 'sw' ? 'el switch' : LY.stage.dev === 'rt' ? 'el router' : 'el servidor'}, capa ${LY.stage.n} (${LAYER_NAME[LY.stage.n]}).` : 'La trama completa tal como sale de tu PC. Envía algo para verla cambiar.'}</p>
  {#each hdrs as h (h.id)}
    <div class="mb-2 rounded-lg border-l-6 bg-sheet-2 px-3 py-2 {HD[h.layer] ?? 'border-line-2'}" data-ficha-hdr={h.id}>
      <b class="font-display text-[15.5px]">{h.name}</b><span class="ml-2 text-[12.5px] text-mute">capa {h.layer}</span>
      <dl class="mx-0 mt-1 mb-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[14px]">
        {#each h.fields as [k, v]}<dt class="text-mute">{k}</dt><dd class={['m-0 font-mono text-[13px] wrap-anywhere', changed(h, k) && 'rounded-sm bg-hl px-1']}>{v}</dd>{/each}
      </dl>
    </div>
  {/each}
  <p class="text-[14.5px] text-mute">En amarillo, lo que ha cambiado el router: las MAC y el TTL. Las IP no cambian.</p>
{/if}
