<script lang="ts">
  import LabShell from '../../labs/shell/LabShell.svelte';
  import { vlanLab } from '../../labs/vlan/def';
  import { LS as LESSONS, CH as CHALLENGES, PRESETS } from './legacy-lab';
  let { mod, mode }: { mod: { id: string; title: string; n: number; level: string }; mode: 'aprender' | 'retos' | 'libre' } = $props();
  const lab = vlanLab();
</script>

<LabShell {mod} {mode} lessons={LESSONS} challenges={CHALLENGES} presets={PRESETS} {lab} />
