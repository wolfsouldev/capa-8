import type { LabDef } from '../shell/ui.svelte';
import { G, ev, blank, resetLive } from './store.svelte';
import { cancel } from './run.svelte';
import PlanStage from './PlanStage.svelte';
import CalcView from './CalcView.svelte';
import NetStage from './NetStage.svelte';
import RtrView from './RtrView.svelte';
import SnTermView from './SnTermView.svelte';
import SnFicha from './SnFicha.svelte';
import SnConsole from './SnConsole.svelte';

const PLAN = '<svg viewBox="0 0 24 24"><rect x="3" y="14" width="18" height="6" rx="1"/><path d="M12 14v6M7.5 14v6M3 9h18M12 9v5M5 4h14"/></svg>';
const BITS = '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="4" height="10" rx="1"/><rect x="10" y="7" width="4" height="10" rx="1"/><rect x="17" y="7" width="4" height="10" rx="1"/></svg>';
const NET = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/></svg>';
const RTR = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 13h4M7 16h7"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function snLab(): LabDef {
  return {
    views: [
      { id: 'plan', label: 'Plano', icon: PLAN, comp: PlanStage },
      { id: 'bits', label: 'Calculadora', icon: BITS, comp: CalcView },
      { id: 'red', label: 'Mapa', icon: NET, comp: NetStage },
      { id: 'rtr', label: 'Routers', icon: RTR, comp: RtrView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: SnTermView },
    ],
    Ficha: SnFicha,
    fichaLabel: 'Ficha',
    Console: SnConsole,
    valid: (s: any) => !!s && s.v === 1 && Array.isArray(s.leaves) && Array.isArray(s.needs) && !!s.net && Array.isArray(s.net.routers) && !!s.calc,
    load(s: any) {
      cancel();
      G.S = { ...blank(), ...s };
      resetLive();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => ev(e),
    cancel,
    idle: () => 'Parte el bloque, reparte los trozos y llévalos a los routers.',
  };
}
