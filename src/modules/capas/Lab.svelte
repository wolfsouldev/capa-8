<script lang="ts">
  import LabShell from '../../labs/shell/LabShell.svelte';
  import { layersLab } from '../../labs/layers/def';
  import { LESSONS, CHALLENGES, PRESETS } from './lab';
  let { mod, mode }: { mod: { id: string; title: string; n: number; level: string }; mode: 'aprender' | 'retos' | 'libre' } = $props();
  const lab = layersLab();
</script>

<LabShell {mod} {mode} lessons={LESSONS} challenges={CHALLENGES} presets={PRESETS} {lab} />
