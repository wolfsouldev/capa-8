import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import DkStage from './DkStage.svelte';
import DkHost from './DkHost.svelte';
import DkYml from './DkYml.svelte';
import DkFw from './DkFw.svelte';
import DkTermView from './DkTermView.svelte';
import DkFicha from './DkFicha.svelte';
import DkConsole from './DkConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M12 7v4M3 11h18M6 11v4M12 11v4M18 11v4"/><rect x="3.500" y="15" width="5" height="5" rx="1"/><rect x="9.500" y="15" width="5" height="5" rx="1"/><rect x="15.500" y="15" width="5" height="5" rx="1"/></svg>';
const BOX = '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="11" rx="1.500"/><path d="M7 10v5M10.300 10v5M13.700 10v5M17 10v5"/></svg>';
const YML = '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M9 11h2M11 14h4M11 17h4"/></svg>';
const FW = '<svg viewBox="0 0 24 24"><path d="M12 3l7 2.500v5.500c0 5-3 8-7 10c-4-2-7-5-7-10V5.500z"/><path d="M9 12l2 2 4-4"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function dockerLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: DkStage },
      { id: 'host', label: 'Docker', icon: BOX, comp: DkHost },
      { id: 'yml', label: 'Compose', icon: YML, comp: DkYml },
      { id: 'fw', label: 'Cortafuegos', icon: FW, comp: DkFw },
      { id: 'term', label: 'Terminal', icon: TERM, comp: DkTermView },
    ],
    Ficha: DkFicha,
    fichaLabel: 'Ficha',
    Console: DkConsole,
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
      G.cmds = [];
      G.out = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
