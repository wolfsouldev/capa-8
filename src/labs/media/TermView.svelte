<script lang="ts">
  import Terminal from '../../components/Terminal.svelte';
  import { MS, nego, termNet, termPre, termRan, cableTest } from './store.svelte';

  const n = $derived(nego());
  const led = $derived(!n.up ? 'off' : n.speed >= 1000 ? 'g' : 'a');
  const cable = $derived(MS.S.crimp ? cableTest() : null);
</script>

<div class="tv">
  <svg viewBox="0 0 760 120" class="desk" role="img" aria-label={`Puesto pc-taller conectado al puerto 5 del switch. LED ${led === 'off' ? 'apagado' : led === 'g' ? 'verde' : 'ámbar'}`}>
    <g transform="translate(90 60)">
      <rect x="-70" y="-30" width="140" height="60" rx="10" class="card" />
      <rect x="-60" y="-20" width="36" height="36" rx="8" class="tile" />
      <g transform="translate(-42 -2)" class="ic" aria-hidden="true"><rect x="-10" y="-9" width="20" height="14" rx="1.5" /><path d="M-5 10h10M0 5v5" /></g>
      <text x="-16" y="-4" class="sn">pc-taller</text>
      <text x="-16" y="13" class="sk">eth0</text>
    </g>
    <path d="M160 60 C 280 60, 300 92, 420 92 S 520 60, 560 60" class="cab" class:none={!n.up} />
    <text x="360" y="44" class="cl">{MS.S.crimp ? 'el cable que hiciste en el taller' : 'latiguillo de fábrica, Cat6'}</text>
    {#if cable && cable.kind !== 'directo' && cable.kind !== 'cruzado'}<text x="360" y="116" class="cl bad">el tester dio: {cable.kind.replace('-', ' ')}</text>{/if}
    <g transform="translate(560 30)">
      <rect width="190" height="60" rx="8" class="sw" />
      {#each [0, 1, 2, 3, 4, 5, 6, 7] as i}
        <rect x={14 + i * 21} y="14" width="16" height="14" rx="2" class="pt" class:me={i === 4} />
      {/each}
      <circle cx={14 + 4 * 21 + 8} cy="40" r="5" class="led {led}" />
      <text x="14" y="54" class="swl">SWITCH, PUERTO 5</text>
    </g>
  </svg>
  <div class="tw">
    <Terminal net={termNet} pre={(l) => termPre(l)} onrun={(r) => termRan(r)} suggest={['ip link show eth0', 'ethtool eth0', 'ping -c 4 192.168.10.1']} rows={13} label="Terminal de pc-taller" hello="Este es el terminal de pc-taller. Escribe help o pulsa una de las órdenes de abajo." />
  </div>
  <p class="legend">LED del switch: <span class="sw g" aria-hidden="true"></span> verde, 1 Gbps <span class="sw a" aria-hidden="true"></span> ámbar, 10 o 100 Mbps <span class="sw n" aria-hidden="true"></span> apagado, sin enlace</p>
</div>

<style>
  .tv { flex: 1; min-height: 0; overflow: auto; padding: 12px 16px; display: grid; gap: 8px; align-content: start; }
  .desk { width: 100%; max-height: 140px; }
  .card { fill: var(--sheet); stroke: var(--line-2); stroke-width: 1.4; }
  .tile { fill: var(--paper-2); }
  .ic * { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .sn { font-family: var(--fd); font-weight: 700; font-size: 14px; fill: var(--ink); }
  .sk { font-family: var(--fm); font-size: 11px; fill: var(--mute); }
  .cab { fill: none; stroke: var(--copper); stroke-width: 5; stroke-linecap: round; }
  .cab.none { stroke: var(--cable); stroke-dasharray: 8 6; }
  .cl { font-family: var(--fh); font-size: 19px; fill: var(--acc-d); text-anchor: middle; }
  .cl.bad { fill: var(--bad-ink); }
  .sw { fill: var(--hw-body); }
  .pt { fill: var(--hw-port); stroke: var(--hw-port-line); }
  .pt.me { stroke: var(--l2); stroke-width: 2; }
  .led { fill: var(--hw-port); stroke: var(--hw-dim); }
  .led.g { fill: var(--led); }
  .led.a { fill: var(--l2); }
  .swl { font-family: var(--fm); font-size: 9px; fill: var(--hw-text-2); letter-spacing: 0.03em; }
  .tw { min-width: 0; }
  .legend { margin: 0; font-size: 13.5px; color: var(--mute); display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; }
  .sw { display: inline-block; width: 16px; height: 8px; border-radius: 2px; border: 1px solid var(--hw-dim); vertical-align: 1px; }
  .sw.g { background: var(--led); }
  .sw.a { background: var(--l2); }
  .sw.n { background: var(--hw-port); }
</style>
