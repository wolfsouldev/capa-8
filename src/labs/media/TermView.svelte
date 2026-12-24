<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { MS, nego, termNet, termPre, termRan, cableTest } from './store.svelte';

  const n = $derived(nego());
  const led = $derived(!n.up ? 'off' : n.speed >= 1000 ? 'g' : 'a');
  const cable = $derived(MS.S.crimp ? cableTest() : null);
  const sw = 'inline-block h-2 w-4 rounded-xs border border-hw-dim align-[1px]';
</script>

<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-3">
  <svg viewBox="0 0 760 120" class="max-h-35 w-full flex-none" role="img" aria-label={`Puesto pc-taller conectado al puerto 5 del switch. LED ${led === 'off' ? 'apagado' : led === 'g' ? 'verde' : 'ámbar'}`}>
    <g transform="translate(90 60)">
      <rect x="-70" y="-30" width="140" height="60" rx="10" class="fill-sheet stroke-line-2 stroke-[1.4]" />
      <rect x="-60" y="-20" width="36" height="36" rx="8" class="fill-paper-2" />
      <g transform="translate(-42 -2)" class="fill-none stroke-ink stroke-[1.7]" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="-10" y="-9" width="20" height="14" rx="1.5" /><path d="M-5 10h10M0 5v5" /></g>
      <text x="-16" y="-4" class="fill-ink font-display text-[14px] font-bold">pc-taller</text>
      <text x="-16" y="13" class="fill-mute font-mono text-[11px]">eth0</text>
    </g>
    <path d="M160 60 C 280 60, 300 92, 420 92 S 520 60, 560 60" class={['fill-none stroke-5', n.up ? 'stroke-copper' : 'stroke-cable']} stroke-linecap="round" stroke-dasharray={n.up ? undefined : '8 6'} />
    <text x="360" y="44" class="fill-acc-d font-hand text-[19px]" text-anchor="middle">{MS.S.crimp ? 'el cable que hiciste en el taller' : 'latiguillo de fábrica, Cat6'}</text>
    {#if cable && cable.kind !== 'directo' && cable.kind !== 'cruzado'}<text x="360" y="116" class="fill-bad-ink font-hand text-[19px]" text-anchor="middle">el tester dio: {cable.kind.replace('-', ' ')}</text>{/if}
    <g transform="translate(560 30)">
      <!-- w-4 h-2: el CSS anterior le daba este tamaño (compartía clase con la leyenda) -->
      <rect width="190" height="60" rx="8" class="h-2 w-4 fill-hw-body" />
      {#each [0, 1, 2, 3, 4, 5, 6, 7] as i}
        <rect x={14 + i * 21} y="14" width="16" height="14" rx="2" class={['fill-hw-port', i === 4 ? 'stroke-l2 stroke-2' : 'stroke-hw-port-line']} />
      {/each}
      <circle cx={14 + 4 * 21 + 8} cy="40" r="5" class={['stroke-hw-dim', led === 'g' ? 'fill-led' : led === 'a' ? 'fill-l2' : 'fill-hw-port']} />
      <text x="14" y="54" class="fill-hw-text-2 font-mono text-[9px] tracking-[0.03em]">SWITCH, PUERTO 5</text>
    </g>
  </svg>
  <div class="flex min-w-0 flex-[1_0_auto] flex-col">
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={['ip link show eth0', 'ethtool eth0', 'ping -c 4 192.168.10.1']} rows={13} label="Terminal de pc-taller" hello="Este es el terminal de pc-taller. Escribe help o pulsa una de las órdenes de abajo." />
  </div>
  <p class="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-mute">LED del switch: <span class="{sw} bg-led" aria-hidden="true"></span> verde, 1 Gbps <span class="{sw} bg-l2" aria-hidden="true"></span> ámbar, 10 o 100 Mbps <span class="{sw} bg-hw-port" aria-hidden="true"></span> apagado, sin enlace</p>
</div>
