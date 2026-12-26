import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import SeStage from './SeStage.svelte';
import SeAtk from './SeAtk.svelte';
import SeSwitch from './SeSwitch.svelte';
import SeTables from './SeTables.svelte';
import SeTermView from './SeTermView.svelte';
import SeFicha from './SeFicha.svelte';
import SeConsole from './SeConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M12 7v4M3 11h18M6 11v4M12 11v4M18 11v4"/><rect x="3.500" y="15" width="5" height="5" rx="1"/><rect x="9.500" y="15" width="5" height="5" rx="1"/><rect x="15.500" y="15" width="5" height="5" rx="1"/></svg>';
const ATK = '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/></svg>';
const SW = '<svg viewBox="0 0 24 24"><rect x="2.500" y="8" width="19" height="8" rx="1.500"/><path d="M6 12h.5M9.500 12h.5M13 12h.5M16.500 12h1"/></svg>';
const TAB = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="1.500"/><path d="M3 9h18M3 14.500h18M10 9v11"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function secLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: SeStage },
      { id: 'atk', label: 'Ataques', icon: ATK, comp: SeAtk },
      { id: 'sw', label: 'Switch', icon: SW, comp: SeSwitch },
      { id: 'tab', label: 'Tablas', icon: TAB, comp: SeTables },
      { id: 'term', label: 'Terminal', icon: TERM, comp: SeTermView },
    ],
    Ficha: SeFicha,
    fichaLabel: 'Ficha',
    Console: SeConsole,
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
      G.res = {};
      G.port = 'p4';
      G.multi = false;
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
