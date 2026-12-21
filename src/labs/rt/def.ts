import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import RtStage from './RtStage.svelte';
import RtTable from './RtTable.svelte';
import RtTermView from './RtTermView.svelte';
import RtFicha from './RtFicha.svelte';
import RtConsole from './RtConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><circle cx="5" cy="6" r="3"/><circle cx="19" cy="6" r="3"/><circle cx="12" cy="18" r="3"/><path d="M8 6h8M6.5 8.5l4 7M17.5 8.5l-4 7"/></svg>';
const TAB = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 9v11"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function rtLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: RtStage },
      { id: 'table', label: 'Tablas de rutas', icon: TAB, comp: RtTable },
      { id: 'term', label: 'Terminal', icon: TERM, comp: RtTermView },
    ],
    Ficha: RtFicha,
    fichaLabel: 'Ficha',
    Console: RtConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.port = null;
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.dec = null;
      G.hot = [];
      G.hist = [];
      G.tab = 'nucleo';
      G.cli = { m: 'user', ifc: '' };
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
