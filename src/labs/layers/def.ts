import type { LabDef } from '../shell/ui.svelte';
import { LY, lev, blank } from './store.svelte';
import { cancel } from './run.svelte';
import EncapStage from './EncapStage.svelte';
import BuildView from './BuildView.svelte';
import DiagView from './DiagView.svelte';
import LayersFicha from './LayersFicha.svelte';
import LayersConsole from './LayersConsole.svelte';

const STACK = '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="4" rx="1"/><rect x="4" y="10" width="16" height="4" rx="1"/><rect x="4" y="17" width="16" height="4" rx="1"/></svg>';
const PUZZLE = '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="5" height="8" rx="1"/><rect x="9.5" y="8" width="5" height="8" rx="1"/><rect x="16" y="8" width="5" height="8" rx="1"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function layersLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Encapsulación', icon: STACK, comp: EncapStage },
      { id: 'build', label: 'Arma y clasifica', icon: PUZZLE, comp: BuildView },
      { id: 'diag', label: 'Diagnóstico', icon: TERM, comp: DiagView },
    ],
    Ficha: LayersFicha,
    fichaLabel: 'Ficha',
    Console: LayersConsole,
    valid: (s: any) => !!s && s.v === 1 && !!s.pz && Array.isArray(s.pz.slots) && typeof s.fault === 'string',
    load(s: any) {
      cancel();
      LY.S = { ...blank(), ...s };
      LY.stage = null;
      LY.log = [];
      LY.cap = '';
      LY.pzRes = null;
      LY.clsRes = null;
      LY.verdict = null;
      lev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(LY.S)),
    note: (e: string) => lev.add(e),
    cancel,
  };
}
