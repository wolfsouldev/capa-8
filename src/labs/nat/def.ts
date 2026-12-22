import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import NatStage from './NatStage.svelte';
import NatPanel from './NatPanel.svelte';
import NatTermView from './NatTermView.svelte';
import NatFicha from './NatFicha.svelte';
import NatConsole from './NatConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="8" height="14" rx="2"/><rect x="14" y="5" width="8" height="14" rx="2"/><path d="M10 9h4M12 7l2 2-2 2M14 15h-4M12 13l-2 2 2 2"/></svg>';
const CFG = '<svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function natLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: NatStage },
      { id: 'panel', label: 'NAT del router', icon: CFG, comp: NatPanel },
      { id: 'term', label: 'Terminal', icon: TERM, comp: NatTermView },
    ],
    Ficha: NatFicha,
    fichaLabel: 'Ficha',
    Console: NatConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.rw = null;
      G.hot = [];
      G.flash = '';
      G.hist = [];
      G.cli = { m: 'user', ifc: '' };
      G.debug = false;
      G.dbg = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
