import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import OspfStage from './OspfStage.svelte';
import OspfPanel from './OspfPanel.svelte';
import OspfDb from './OspfDb.svelte';
import OspfSpf from './OspfSpf.svelte';
import OspfTermView from './OspfTermView.svelte';
import OspfFicha from './OspfFicha.svelte';
import OspfConsole from './OspfConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7.5 6h9M6.3 8.2l4.5 7.6M17.7 8.2l-4.5 7.6"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="9" rx="2"/><path d="M7 12.5h.5M11 12.5h.5M15 12.5h3M8 8V4M16 8V4"/></svg>';
const DB = '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>';
const TREE = '<svg viewBox="0 0 24 24"><circle cx="12" cy="4.5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M12 7v5M12 12l-5 4.8M12 12l5 4.8"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function ospfLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: OspfStage },
      { id: 'panel', label: 'Routers', icon: GEAR, comp: OspfPanel },
      { id: 'db', label: 'LSDB', icon: DB, comp: OspfDb },
      { id: 'spf', label: 'Dijkstra', icon: TREE, comp: OspfSpf },
      { id: 'term', label: 'Terminal', icon: TERM, comp: OspfTermView },
    ],
    Ficha: OspfFicha,
    fichaLabel: 'Ficha',
    Console: OspfConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.cap = '';
      G.capN = 'i';
      G.mark = {};
      G.hist = [];
      G.last = null;
      G.r = G.S.term.startsWith('r') ? G.S.term : 'r1';
      G.db = { r: 'r1', area: 0, cmp: 'r2', lsa: '' };
      G.spf = { root: 'r2', area: 0, order: ['r2'], bad: '' };
      G.cmds = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
