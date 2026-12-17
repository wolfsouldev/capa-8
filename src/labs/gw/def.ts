import type { LabDef } from '../shell/ui.svelte';
import { G, gev, blank } from './store.svelte';
import { cancel } from './run.svelte';
import GwStage from './GwStage.svelte';
import RouteView from './RouteView.svelte';
import GwTermView from './GwTermView.svelte';
import GwFicha from './GwFicha.svelte';
import GwConsole from './GwConsole.svelte';

const NET = '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="8" height="18" rx="2"/><rect x="14" y="3" width="8" height="18" rx="2"/><circle cx="12" cy="8" r="2.4"/><path d="M10 8h-0.5M14.5 8H14"/></svg>';
const RT = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M10 9v11"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function gwLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: NET, comp: GwStage },
      { id: 'rutas', label: 'Tabla de rutas', icon: RT, comp: RouteView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: GwTermView },
    ],
    Ficha: GwFicha,
    fichaLabel: 'Ficha',
    Console: GwConsole,
    valid: (s: any) => !!s && s.v === 1 && Array.isArray(s.nodes) && !!s.cache && typeof s.cache === 'object',
    load(s: any) {
      cancel();
      G.S = { ...blank(), ...s };
      G.sel = null;
      G.src = '';
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.hdr = null;
      G.phdr = null;
      G.dec = null;
      G.hist = [];
      G.legs = [];
      G.lsel = null;
      G.rq = '';
      G.rqWho = '';
      G.fmt = 'linux';
      G.drillRes = null;
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
