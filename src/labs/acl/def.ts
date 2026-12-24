import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import AclStage from './AclStage.svelte';
import AclPanel from './AclPanel.svelte';
import AclMatrix from './AclMatrix.svelte';
import AclWild from './AclWild.svelte';
import AclTermView from './AclTermView.svelte';
import AclFicha from './AclFicha.svelte';
import AclConsole from './AclConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="8" y="5" width="8" height="14" rx="1.5"/><path d="M2 8h6M2 16h6M16 9h6M16 15h6"/></svg>';
const LIST = '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h1M4 12h1M4 18h1"/></svg>';
const GRID = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>';
const BITS = '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="4" height="10" rx="1"/><rect x="10" y="7" width="4" height="10" rx="1"/><rect x="17" y="7" width="4" height="10" rx="1"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function aclLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: AclStage },
      { id: 'panel', label: 'ACL', icon: LIST, comp: AclPanel },
      { id: 'dash', label: 'Matriz', icon: GRID, comp: AclMatrix },
      { id: 'wild', label: 'Wildcards', icon: BITS, comp: AclWild },
      { id: 'term', label: 'Terminal', icon: TERM, comp: AclTermView },
    ],
    Ficha: AclFicha,
    fichaLabel: 'Ficha',
    Console: AclConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.edit = null;
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.hot = [];
      G.hist = [];
      G.last = null;
      G.cell = null;
      G.wc = { ip: '10.34.10.0', wc: '0.0.0.255' };
      G.cmds = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
