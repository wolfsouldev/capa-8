<script lang="ts">
  import LabShell from '../../labs/shell/LabShell.svelte';
  import { diagLab } from '../../labs/diag/def';
  import { LESSONS, CHALLENGES, PRESETS } from './lab';
  let { mod, mode }: { mod: { id: string; title: string; n: number; level: string }; mode: 'aprender' | 'retos' | 'libre' } = $props();
  const lab = diagLab();
</script>

<LabShell {mod} {mode} lessons={LESSONS} challenges={CHALLENGES} presets={PRESETS} {lab} />
