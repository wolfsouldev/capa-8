import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import PvStage from './PvStage.svelte';
import PvHost from './PvHost.svelte';
import PvDc from './PvDc.svelte';
import PvSwitch from './PvSwitch.svelte';
import PvTermView from './PvTermView.svelte';
import PvFicha from './PvFicha.svelte';
import PvConsole from './PvConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="8" y="3" width="8" height="4" rx="1"/><rect x="3" y="12" width="7.5" height="9" rx="1.5"/><rect x="13.5" y="12" width="7.500" height="9" rx="1.5"/><path d="M10 7v5M14 7v5"/></svg>';
const HOST = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01M11 7.500h6M11 16.5h6"/></svg>';
const DC = '<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="2.500"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.500"/><path d="M8.500 6h7M7 8.300l3.800 7.500M17 8.300l-3.800 7.500"/></svg>';
const SW = '<svg viewBox="0 0 24 24"><rect x="2.5" y="8" width="19" height="8.500" rx="1.500"/><path d="M6 12v1.500M10 12v1.500M14 12v1.500M18 12v1.500"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function pveLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: PvStage },
      { id: 'host', label: 'Nodo', icon: HOST, comp: PvHost },
      { id: 'dc', label: 'Centro de datos', icon: DC, comp: PvDc },
      { id: 'sw', label: 'Switch', icon: SW, comp: PvSwitch },
      { id: 'term', label: 'Terminal', icon: TERM, comp: PvTermView },
    ],
    Ficha: PvFicha,
    fichaLabel: 'Ficha',
    Console: PvConsole,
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
      G.node = 'pve1';
      G.phys = { pve1: false, pve2: false };
      G.cmds = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
