<script lang="ts">
  import { G, gev, nameOf } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { certOf, fecha, hstsActive } from '../../engine/web';

  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  function open() {
    UI.view = 'panel';
    gev.add('open-panel');
  }
  const b = $derived(G.S.back.find((x) => x.id === G.sel));
  const hsts = $derived(Object.keys(G.S.hstsOn).filter((h) => hstsActive(G.S, h)));
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if G.sel === 'proxy'}
    <h3 class={H3}>Proxy nginx</h3>
    <p class="m-0 text-ink-2">La única máquina del campus que se ve desde Internet, en <code>198.51.100.2</code>. Recibe todas las peticiones, pone el certificado (termina TLS) y las reparte entre los servidores de dentro según el nombre.</p>
    <dl class={DL}>
      {#each G.S.proxy.sites as s (s.name)}<dt class="font-mono font-bold">{s.name}</dt><dd class="m-0"><code>{s.up}</code> {certOf(G.S, s.cert) ? 'con certificado' : 'sin certificado'}</dd>{/each}
    </dl>
    <button class="btn whitespace-nowrap" onclick={open} data-open-panel>Configurar el proxy</button>
  {:else if G.sel === 'alumno'}
    <h3 class={H3}>Portátil de Ana</h3>
    <p class="m-0 text-ink-2">En el Wi-Fi abierto de un café. Sale a Internet como <code>192.0.2.50</code> (el NAT del café).</p>
    <dl class={DL}>
      <dt class="text-mute">Cookies</dt><dd class="m-0">{Object.keys(G.S.jar).length ? Object.entries(G.S.jar).map(([h, c]) => `${h}${c.secure ? ' (Secure)' : ''}`).join(', ') : 'ninguna'}</dd>
      <dt class="text-mute">HSTS</dt><dd class="m-0">{hsts.length ? hsts.join(', ') : 'ningún sitio'}</dd>
      <dt class="text-mute">CA de la UMCC</dt><dd class="m-0">{G.S.trust ? 'instalada' : 'no instalada'}</dd>
    </dl>
  {:else if G.sel === 'espia'}
    <h3 class={H3}>Espía</h3>
    <p class="m-0 text-ink-2">Otro cliente del mismo Wi-Fi abierto. Con la tarjeta en modo monitor ve pasar todo lo que mandan los demás. Lo que va por http lo lee entero; de https solo ve a qué IP va, el nombre del SNI, el tamaño y la hora.</p>
    <p class="m-0 text-[14px]">Ha capturado {G.S.spy.length} paquete{G.S.spy.length === 1 ? '' : 's'}, {G.S.spy.filter((s) => s.k === 'secret').length} con contraseñas o cookies.</p>
  {:else if G.sel === 'ap'}
    <h3 class={H3}>Wi-Fi del café</h3>
    <p class="m-0 text-ink-2">Una red sin contraseña: nada va cifrado en el aire. Aunque tuviera contraseña (WPA2), quien la sepa puede descifrar lo de los demás. La protección de verdad la da TLS, de punta a punta.</p>
  {:else if G.sel === 'dns'}
    <h3 class={H3}>DNS</h3>
    <p class="m-0 text-ink-2">Traduce <code>moodle.umcc.cu</code> a <code>198.51.100.2</code>. Las consultas clásicas van por UDP 53 sin cifrar: el espía sabe qué nombres buscas (DNS sobre HTTPS lo evita).</p>
  {:else if G.sel === 'le'}
    <h3 class={H3}>Let’s Encrypt</h3>
    <p class="m-0 text-ink-2">Una CA gratuita y automática. Antes de firmar, comprueba que controlas el nombre: te da un fichero que tiene que poder leer en <code>http://nombre/.well-known/acme-challenge/</code> (puerto 80). Sus certificados duran 90 días, para que la renovación sea automática.</p>
  {:else if b}
    <h3 class={H3}>{b.name}</h3>
    <dl class={DL}>
      <dt class="text-mute">IP</dt><dd class="m-0 font-mono">{b.ip}:{b.port}</dd>
      <dt class="text-mute">Estado</dt><dd class={['m-0 font-semibold', b.up ? 'text-ok-ink' : 'text-bad-ink']}>{b.up ? 'funcionando' : 'parado'}</dd>
    </dl>
    <p class="m-0 text-[14px] text-ink-2">Habla HTTP normal, sin TLS, y solo dentro del campus. Desde fuera nadie lo ve: todo pasa por el proxy, que le añade <code>X-Forwarded-For</code> con la IP real del cliente.</p>
  {:else}
    <p class="m-0 text-ink-2">Pulsa un equipo del mapa para ver su ficha. Hoy es {fecha(G.S.now)}.</p>
  {/if}
  {#if G.sel && !b && G.sel !== 'proxy' && G.sel !== 'alumno' && G.sel !== 'espia' && G.sel !== 'ap' && G.sel !== 'dns' && G.sel !== 'le'}<p class="m-0">{nameOf(G.sel)}</p>{/if}
</div>
