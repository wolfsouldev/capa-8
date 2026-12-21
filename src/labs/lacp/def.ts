import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS, stopWatch } from './store.svelte';
import { cancel } from './run.svelte';
import LaStage from './LaStage.svelte';
import LaSwView from './LaSwView.svelte';
import LaTermView from './LaTermView.svelte';
import LaFicha from './LaFicha.svelte';
import LaConsole from './LaConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="5" rx="1.5"/><rect x="5" y="17" width="14" height="5" rx="1.5"/><path d="M8 7v10M11 7v10M14 7v10M17 7v10"/><ellipse cx="12.5" cy="12" rx="6.5" ry="2"/></svg>';
const SWI = '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 11h2M10 11h2M14 11h2M18 11h0.5"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function laLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: LaStage },
      { id: 'switch', label: 'Panel', icon: SWI, comp: LaSwView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: LaTermView },
    ],
    Ficha: LaFicha,
    fichaLabel: 'Ficha',
    Console: LaConsole,
    valid: validS,
    load(s: any) {
      cancel();
      stopWatch();
      G.S = JSON.parse(JSON.stringify(s));
      G.clock = 0;
      G.sel = null;
      G.port = null;
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.hist = [];
      G.tab = 'nucleo';
      G.cli = { m: 'user', ifs: [], po: 0 };
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
