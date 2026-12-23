<script lang="ts">
  import { G, gev } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { host, gwOf, ifc, IFS, FW_SVC, WAN_IP } from '../../engine/fw';

  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  const h = $derived(G.sel && G.sel !== 'fw' ? host(G.sel) : null);
  const ABOUT: Record<string, string> = {
    'pc-aula': 'Uno de tantos PC de las aulas. Navega, imprime y entra en Moodle. Comparte carpetas (SMB, 445) en la red, como hacen los Windows.',
    'pc-it': 'El PC del departamento de informática: desde aquí se administra el firewall y los servidores.',
    notas: 'La base de datos con las notas de los estudiantes. Solo Moodle necesita hablar con ella, y solo por el 5432.',
    web: 'Moodle, el campus virtual. Tiene que verse desde Internet (80 y 443), y por eso vive en la DMZ: si alguien lo rompe, no está en la misma red que los PC.',
    mail: 'El servidor de correo. Recibe correo de Internet por el 25.',
    movil: 'Alguien de visita conectado a la Wi-Fi de invitados. Tiene que poder navegar y nada más.',
    sitio: 'Una web cualquiera de Internet.',
    dns8: 'Un DNS público de Internet.',
    casa: 'Un estudiante desde su casa. Quiere entrar en Moodle. Para él, el campus entero es una IP: la pública del firewall.',
    atacante: 'Alguien que prueba puertos y contraseñas en todas las IP de Internet. La del campus también.',
  };
  function test() {
    gev.add('ficha-test');
    UI.view = 'lab';
  }
  function rules(id: 'wan' | 'lan' | 'dmz' | 'wifi') {
    G.ptab = id;
    UI.view = 'panel';
    gev.add('open-rules');
  }
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if h}
    <h3 class={H3}>{h.name}</h3>
    <p class="m-0 text-ink-2">{ABOUT[h.id]}</p>
    <dl class={DL}>
      <dt class="text-mute">IP</dt><dd class="m-0 font-mono">{h.ip}</dd>
      <dt class="text-mute">Zona</dt><dd class="m-0">{h.zone === 'inet' ? 'Internet' : ifc(h.zone).name}</dd>
      <dt class="text-mute">Puerta de enlace</dt><dd class="m-0 font-mono">{h.zone === 'inet' ? 'su proveedor' : gwOf(h)}</dd>
      <dt class="text-mute">Escucha en</dt><dd class="m-0 font-mono">{h.svc.length ? h.svc.map((s) => `${s.port}/${s.p} (${s.name})`).join(', ') : 'nada'}</dd>
    </dl>
    {#if h.zone !== 'inet'}
      <p class="m-0 text-[14px] text-ink-2">Lo que sale de este equipo entra en el firewall por <b>{ifc(h.zone).name}</b>: lo deciden las reglas de esa pestaña.</p>
      <div><button class="btn sm whitespace-nowrap" onclick={() => rules(h.zone as 'lan')}>Ver las reglas de {ifc(h.zone).name}</button></div>
    {:else}
      <p class="m-0 text-[14px] text-ink-2">Lo que manda entra por la <b>WAN</b> y va a <code>{WAN_IP}</code>: no puede llegar a ninguna IP 10.34.x.x.</p>
      <div><button class="btn sm whitespace-nowrap" onclick={() => rules('wan')}>Ver las reglas de WAN</button></div>
    {/if}
    <div><button class="btn sm ghost" onclick={test}>Probar una conexión</button></div>
  {:else if G.sel === 'fw'}
    <h3 class={H3}>El firewall (OPNsense)</h3>
    <p class="m-0 text-ink-2">Un PC con cuatro tarjetas de red, una por zona. Todo lo que pasa de una zona a otra entra por una tarjeta y sale por otra, y en la entrada se miran las reglas de esa interfaz.</p>
    <dl class={DL}>
      {#each IFS as f (f.id)}<dt class="text-mute">{f.name} ({f.dev})</dt><dd class="m-0 font-mono">{f.ip}/{f.prefix}</dd>{/each}
      <dt class="text-mute">Escucha en</dt><dd class="m-0 font-mono">{FW_SVC.map((s) => `${s.port}/${s.p}`).join(', ')}</dd>
    </dl>
    <p class="m-0 text-[14px] text-mute">Lo que sale del propio firewall siempre puede salir; lo que entra, solo si una regla lo deja.</p>
  {:else}
    <p class="m-0 text-ink-2">Pulsa un equipo o el firewall en el mapa para ver su ficha.</p>
  {/if}
</div>
