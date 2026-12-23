import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import { resetMode } from './term.svelte';
import MonStage from './MonStage.svelte';
import MonPanel from './MonPanel.svelte';
import MonDash from './MonDash.svelte';
import MonLogs from './MonLogs.svelte';
import MonTermView from './MonTermView.svelte';
import MonFicha from './MonFicha.svelte';
import MonConsole from './MonConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const CFG = '<svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';
const DASH = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M6 16l4-5 3 3 5-6"/></svg>';
const LOGS = '<svg viewBox="0 0 24 24"><path d="M5 5h14M5 9.5h14M5 14h10M5 18.5h8"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function monLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: MonStage },
      { id: 'panel', label: 'Equipos', icon: CFG, comp: MonPanel },
      { id: 'dash', label: 'Monitoreo', icon: DASH, comp: MonDash },
      { id: 'logs', label: 'Registros', icon: LOGS, comp: MonLogs },
      { id: 'term', label: 'Terminal', icon: TERM, comp: MonTermView },
    ],
    Ficha: MonFicha,
    fichaLabel: 'Ficha',
    Console: MonConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.pdev = 'noc';
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.hot = [];
      G.hist = [];
      G.lf = { host: '', sev: 7, q: '', by: 'dt' };
      resetMode();
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
