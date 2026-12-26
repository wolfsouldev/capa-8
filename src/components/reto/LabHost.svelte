<script lang="ts">
  import { setContext, untrack, type Component } from 'svelte';
  import { EXAM, type ExamHost } from './exam';
  let { Lab, mod, host }: { Lab: Component<any>; mod: { id: string; title: string; n: number; level: string }; host: ExamHost } = $props();
  setContext(EXAM, untrack(() => host));
</script>

<Lab {mod} mode="retos" />
