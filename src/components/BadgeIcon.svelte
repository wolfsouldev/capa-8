<script lang="ts">
  // Iconos de las insignias, dibujados a trazo (sin emojis).
  let { id, size = 28 }: { id: string; size?: number } = $props();
  const P: Record<string, string> = {
    'primer-paso': '<path d="M8 4c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM7 16h3v3a1.5 1.5 0 0 1-3 0z"/><path d="M16 7c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM15 19h3v1a1.5 1.5 0 0 1-3 0z"/>',
    lector: '<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6v14"/>',
    'primer-reto': '<path d="M4 9h4a2 2 0 1 1 4 0h4v4a2 2 0 1 0 0 4v4H4v-4a2 2 0 1 0 0-4z"/>',
    'sin-pistas': '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    'test-perfecto': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    'modulo-1': '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 12.5l3 3 6-7"/>',
    'racha-3': '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 0-5 0-8z"/>',
    'racha-7': '<path d="M12 2c3 3 5 7 5 11l-2 4H9l-2-4c0-4 2-8 5-11z"/><circle cx="12" cy="10" r="2"/><path d="M9 17l-2 4M15 17l2 4"/>',
    'a-prueba': '<circle cx="12" cy="14" r="7"/><path d="M12 10v4l2.5 2M10 3h4M12 3v4M18 7l1.5-1.5"/>',
    'diez-retos': '<path d="M5 21V4M5 5h13l-3 4 3 4H5"/>',
    ubicado: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    'nivel-basico': '<circle cx="12" cy="14" r="6"/><path d="M9 3l3 5 3-5"/><text x="12" y="17" text-anchor="middle" font-size="7" stroke="none" fill="currentColor">1</text>',
    'nivel-intermedio': '<circle cx="12" cy="14" r="6"/><path d="M9 3l3 5 3-5"/><text x="12" y="17" text-anchor="middle" font-size="7" stroke="none" fill="currentColor">2</text>',
    'nivel-avanzado': '<circle cx="12" cy="14" r="6"/><path d="M9 3l3 5 3-5"/><text x="12" y="17" text-anchor="middle" font-size="7" stroke="none" fill="currentColor">3</text>',
  };
</script>

<svg class="flex-none fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{@html P[id] ?? P['modulo-1']}</svg>
