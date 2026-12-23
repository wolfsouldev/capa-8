import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import FwStage from './FwStage.svelte';
import FwPanel from './FwPanel.svelte';
import FwMatrix from './FwMatrix.svelte';
import FwLogs from './FwLogs.svelte';
import FwTermView from './FwTermView.svelte';
import FwFicha from './FwFicha.svelte';
import FwConsole from './FwConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="9" y="4" width="6" height="16" rx="1.5"/><path d="M3 12h6M15 7h6M15 12h6M15 17h6"/></svg>';
const RULES = '<svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18h3"/></svg>';
const GRID = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>';
const LOGS = '<svg viewBox="0 0 24 24"><path d="M5 5h14M5 9.5h14M5 14h10M5 18.5h8"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function fwLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: FwStage },
      { id: 'panel', label: 'Reglas', icon: RULES, comp: FwPanel },
      { id: 'dash', label: 'Matriz', icon: GRID, comp: FwMatrix },
      { id: 'logs', label: 'Registro', icon: LOGS, comp: FwLogs },
      { id: 'term', label: 'Terminal', icon: TERM, comp: FwTermView },
    ],
    Ficha: FwFicha,
    fichaLabel: 'Ficha',
    Console: FwConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.ptab = 'lan';
      G.edit = null;
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.hot = [];
      G.hist = [];
      G.last = null;
      G.cell = null;
      G.lf = { iface: '', act: '' };
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
