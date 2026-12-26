import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import CpStage from './CpStage.svelte';
import CpPlan from './CpPlan.svelte';
import CpGear from './CpGear.svelte';
import CpPol from './CpPol.svelte';
import CpAudit from './CpAudit.svelte';
import CpTermView from './CpTermView.svelte';
import CpFicha from './CpFicha.svelte';
import CpConsole from './CpConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2.500" y="16" width="6" height="5" rx="1"/><rect x="15.500" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5.500 16v-4h13v4"/></svg>';
const PLAN = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M12 12h9M16.500 12v7"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="6" rx="1.500"/><rect x="3" y="14" width="18" height="6" rx="1.500"/><path d="M7 7h.01M11 7h.01M7 17h.01M11 17h.01"/></svg>';
const POL = '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/></svg>';
const AUD = '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12l2 2 4-4M9 18h7"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function campusLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: CpStage },
      { id: 'plan', label: 'Plan', icon: PLAN, comp: CpPlan },
      { id: 'eq', label: 'Equipos', icon: GEAR, comp: CpGear },
      { id: 'pol', label: 'Permisos', icon: POL, comp: CpPol },
      { id: 'aud', label: 'Entrega', icon: AUD, comp: CpAudit },
      { id: 'term', label: 'Terminal', icon: TERM, comp: CpTermView },
    ],
    Ficha: CpFicha,
    fichaLabel: 'Ficha',
    Console: CpConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      Object.assign(G, { sel: null, cap: '', capN: 'i', mark: {}, hist: [], last: null, path: [], from: 'a:alu', to: 'web' });
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
