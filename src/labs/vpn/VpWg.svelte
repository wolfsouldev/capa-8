<script lang="ts">
  import { G, gev, addPeer, edit, newKeys, pubKey, setConf, setUp } from './store.svelte';
  import { cliSt } from './run.svelte';
  import { toast } from '../shell/ui.svelte';
  import { parseWg } from '../../engine/wg';
  import type { WId } from '../../engine/vpn';
  import VpEdge from './VpEdge.svelte';
  const S = $derived(G.S);
  const id = $derived(G.wg);
  const w = $derived(S.wg[id]);
  const P = $derived(parseWg(w.conf));
  const SEC = 'rounded-xl border border-line-2 bg-sheet p-3 grid gap-2.5 min-w-0';
  const H3 = 'm-0 font-display text-[16px]';
  const IDS: WId[] = ['casa', 'movil', 'vpn'];
  const NM: Record<WId, string> = { casa: 'Portátil', movil: 'Móvil', vpn: 'Servidor' };
  const OTHERS: Record<WId, WId[]> = { casa: ['vpn'], movil: ['vpn'], vpn: ['casa', 'movil'] };
  function tab(x: WId) {
    G.wg = x;
    gev.add('wgtab-' + x);
  }
  function up() {
    const e = setUp(id, !w.up);
    if (e) toast(e, 'e');
  }
  function peer(o: WId) {
    const e = addPeer(id, o);
    if (e) toast(e, 'e');
    else toast('Bloque añadido: rellena lo que está en blanco.', 'g');
  }
  async function copy(k: string) {
    try {
      await navigator.clipboard.writeText(k);
      toast('Clave pública copiada.', 'g');
    } catch {
      toast('Tu navegador no deja copiar: selecciónala a mano.', 'e');
    }
    gev.add('copy');
  }
  const rows = $derived(Math.max(9, w.conf.split('\n').length + 1));
  const st = $derived(id === 'vpn' ? null : cliSt(S, id));
</script>

<div class="flex-1 min-h-0 overflow-auto py-3 px-4 grid gap-3 content-start text-[15px]">
  <section class={SEC}>
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="De quién es el fichero">
      {#each IDS as x (x)}<button class={['cursor-pointer rounded-full border-[1.5px] py-1 px-3 text-[14px] whitespace-nowrap font-semibold', id === x ? 'bg-ink border-ink text-paper' : 'bg-sheet border-line-2 text-ink-2 hover:border-ink']} aria-pressed={id === x} onclick={() => tab(x)} data-wg-tab={x}>{NM[x]}</button>{/each}
    </div>
    <div class="flex flex-wrap gap-2 items-center">
      <button class="btn sm whitespace-nowrap" onclick={() => { newKeys(id); toast('Claves nuevas: la privada, en el fichero; la pública, abajo.', 'g'); }} data-gen>Generar claves</button>
      {#each OTHERS[id] as o (o)}<button class="btn sm ghost whitespace-nowrap" onclick={() => peer(o)} data-peer={o}>Añadir [Peer]: {NM[o].toLowerCase()}</button>{/each}
    </div>
    <label class="grid gap-1 text-[13px] text-mute min-w-0">/etc/wireguard/wg0.conf en {id === 'vpn' ? 'el servidor' : id === 'casa' ? 'el portátil' : 'el móvil'}
      <textarea class="w-full min-w-0 rounded-lg border-0 bg-term-bg text-term-ink font-mono text-[13px] leading-[1.6] p-3 resize-y" {rows} value={w.conf} oninput={(e) => setConf(id, (e.currentTarget as HTMLTextAreaElement).value)} spellcheck="false" autocapitalize="off" autocomplete="off" data-conf={id}></textarea>
    </label>
    {#if P.errs.length}
      <ul class="m-0 pl-0 list-none grid gap-1" data-conf-errs={P.errs.length}>{#each P.errs.slice(0, 4) as e (e.line + e.t)}<li class="rounded-lg border-l-4 border-l-warn bg-warn-t py-1 px-3 text-[14px] text-warn-ink"><b>Línea {e.line}.</b> {e.t}</li>{/each}</ul>
    {/if}
    <div class="flex flex-wrap gap-x-3 gap-y-2 items-center">
      <button class={['btn sm whitespace-nowrap', !w.up && 'pri']} onclick={up} data-wg-up={id}>{w.up ? 'Apagar wg0' : 'Levantar wg0'}</button>
      <span class={['text-[14px] font-semibold', !w.up || P.errs.length ? 'text-mute' : st === 'bad' ? 'text-bad-ink' : 'text-ok-ink']} data-wg-st>{!w.up ? 'Apagada' : P.errs.length ? 'Parada: el fichero tiene errores' : st === null ? 'Escuchando' : st === 'ok' ? 'Conectada: el servidor contesta' : 'Levantada, pero nadie contesta'}</span>
    </div>
    <p class="m-0 text-[13.5px] text-mute">Se guarda solo. Con wg0 levantada, los cambios valen al momento.</p>
  </section>

  <section class={SEC} data-pubs>
    <h3 class={H3}>Claves públicas</h3>
    <div class="grid gap-1.5">
      {#each IDS as x (x)}
        {@const k = pubKey(S, x)}
        <div class="flex flex-wrap gap-x-3 gap-y-1 items-center"><b class="w-[5.2em]">{NM[x]}</b>{#if k}<code class="text-[12.5px] [overflow-wrap:anywhere] min-w-0" data-pub={x}>{k}</code><button class="btn sm ghost" onclick={() => copy(k)}>Copiar</button>{:else}<span class="text-mute text-[14px]">todavía no tiene</span>{/if}</div>
      {/each}
    </div>
    <p class="m-0 text-[13.5px] text-mute">Estas se pueden mandar por correo sin miedo. Las privadas no salen nunca de su equipo.</p>
  </section>

  <section class={SEC}>
    <h3 class={H3}>En el campus</h3>
    <label class="flex gap-2 items-start text-[14.5px]"><input class="mt-1" type="checkbox" checked={S.fwd} onchange={(e) => { const v = (e.currentTarget as HTMLInputElement).checked; edit((N) => (N.fwd = v)); G.last = null; gev.add(v ? 'fwd-on' : 'fwd-off'); }} data-fwd /> <span>El servidor VPN <b>reenvía</b> paquetes de otros (<code>net.ipv4.ip_forward=1</code>)</span></label>
    <VpEdge r="r1" acls={['wg']} pf net0="10.34.99.0/24" />
  </section>
</div>
