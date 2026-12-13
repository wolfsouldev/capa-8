import type { LabDef } from '../shell/ui.svelte';
import { V, ev, validS } from '../../modules/vlan/engine.svelte';
import { resetUi, cancel } from './state.svelte';
import VlanStage from './VlanStage.svelte';
import VlanPanel from './VlanPanel.svelte';
import VlanFicha from './VlanFicha.svelte';
import VlanConsole from './VlanConsole.svelte';

const I_LAB = '<svg viewBox="0 0 24 24"><rect x="2" y="9" width="20" height="7" rx="1.5"/><path d="M6 12.5h2M10 12.5h2M14 12.5h2"/><path d="M7 9V5M17 9V5M7 16v3M17 16v3"/></svg>';
const I_PAN = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11"/></svg>';

export function vlanLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Laboratorio', icon: I_LAB, comp: VlanStage },
      { id: 'panel', label: 'Panel del switch', icon: I_PAN, comp: VlanPanel },
    ],
    Ficha: VlanFicha,
    fichaLabel: 'Puerto',
    Console: VlanConsole,
    valid: validS,
    load(s: any) {
      V.S = s;
      V.hist = [];
      ev.clear();
      resetUi();
    },
    snap: () => JSON.parse(JSON.stringify(V.S)),
    note: (e: string) => ev.add(e),
    cancel,
  };
}
