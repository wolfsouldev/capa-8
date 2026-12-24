<script lang="ts">
  import { G, gev } from './store.svelte';
  import { UI } from '../shell/ui.svelte';
  import { host, gwOf, ifc, IFS } from '../../engine/acl';

  const H3 = 'm-0 mb-1 font-display text-[18px]';
  const DL = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0 text-[14.5px]';
  const h = $derived(G.sel && G.sel !== 'r1' ? host(G.sel) : null);
  const S = $derived(G.S);
  const ABOUT: Record<string, string> = {
    aula1: 'Un PC de un aula. Navega, entra en Moodle y usa el DNS del campus. Comparte carpetas (445), como hacen los Windows.',
    lab: 'Un PC del laboratorio, en la misma red que las aulas pero en la segunda mitad (de .128 a .255). A veces hay que tratarlo distinto, por ejemplo en los exámenes.',
    profe: 'El portátil de un profesor. Pone notas en la web del servidor de notas.',
    jefa: 'La jefa de departamento: además de poner notas, administra ese servidor por SSH.',
    notas: 'El servidor con las notas: una web (443) para ponerlas y SSH (22) para administrarlo. Lo que más hay que proteger.',
    moodle: 'El campus virtual. Lo usa todo el mundo.',
    dns: 'El DNS del campus: todos le preguntan los nombres (53/udp).',
    admin: 'El PC del departamento de informática, en la red de gestión. Desde aquí se administra el router.',
    sitio: 'Una web cualquiera de Internet. Para llegar, se pasa por R1 y luego por el firewall del módulo 20.',
    dns8: 'Un DNS público de Internet.',
  };
  function test() {
    gev.add('ficha-test');
    UI.view = 'lab';
  }
  function acls() {
    UI.view = 'panel';
    gev.add('open-acl');
  }
</script>

<div class="p-4 grid gap-3 text-[15px]">
  {#if h}
    <h3 class={H3}>{h.name}</h3>
    <p class="m-0 text-ink-2">{ABOUT[h.id]}</p>
    <dl class={DL}>
      <dt class="text-mute">IP</dt><dd class="m-0 font-mono">{h.ip}</dd>
      <dt class="text-mute">Red</dt><dd class="m-0">{h.zone === 'g4' ? 'Internet' : ifc(h.zone).label.toLowerCase()}</dd>
      <dt class="text-mute">Puerta de enlace</dt><dd class="m-0 font-mono">{h.zone === 'g4' ? 'la suya' : gwOf(h)}</dd>
      <dt class="text-mute">Escucha en</dt><dd class="m-0 font-mono">{h.svc.length ? h.svc.map((s) => `${s.port}/${s.p}`).join(', ') : 'nada'}</dd>
    </dl>
    <p class="m-0 text-[14px] text-ink-2">Lo que manda entra en R1 por <b>{ifc(h.zone).name}</b> (ahí se mira la ACL <b>in</b>); lo que le llega sale por esa misma interfaz (la ACL <b>out</b>).</p>
    <p class="m-0 text-[14px] font-mono text-ink-2">{ifc(h.zone).name}: in {S.cfg.bind[h.zone].in ?? '-'}, out {S.cfg.bind[h.zone].out ?? '-'}</p>
    <div class="flex flex-wrap gap-2"><button class="btn sm whitespace-nowrap" onclick={acls}>Ver las ACL</button><button class="btn sm ghost whitespace-nowrap" onclick={test}>Probar una conexión</button></div>
  {:else if G.sel === 'r1'}
    <h3 class={H3}>R1, el router del núcleo</h3>
    <p class="m-0 text-ink-2">Un Cisco con una interfaz para cada red del campus. Todo lo que va de una red a otra entra por una interfaz y sale por otra: en cada una se puede poner una ACL de entrada y otra de salida.</p>
    <dl class={DL}>
      {#each IFS as f (f.id)}<dt class="text-mute font-mono">{f.name}</dt><dd class="m-0"><span class="font-mono">{f.ip}/{f.prefix}</span> {f.label.toLowerCase()}</dd>{/each}
      <dt class="text-mute">Consola</dt><dd class="m-0 font-mono">{S.cfg.vty.tin.join(', ') || 'nada'}{S.cfg.vty.acl ? `, access-class ${S.cfg.vty.acl}` : ''}</dd>
    </dl>
    <p class="m-0 text-[14px] text-mute">Lo que genera el propio router (sus respuestas, sus avisos ICMP) no pasa por las ACL de salida.</p>
  {:else}
    <p class="m-0 text-ink-2">Pulsa un equipo o el router en el mapa para ver su ficha.</p>
  {/if}
</div>
