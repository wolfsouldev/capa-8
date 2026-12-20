import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import IvStage from './IvStage.svelte';
import SwView from './SwView.svelte';
import RtrView from './RtrView.svelte';
import IvTermView from './IvTermView.svelte';
import IvFicha from './IvFicha.svelte';
import IvConsole from './IvConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="2" y="10" width="20" height="5" rx="1.5"/><path d="M6 15v4M12 15v4M18 15v4M12 10V5"/><rect x="9" y="2" width="6" height="3" rx="1"/></svg>';
const SWI = '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 11h2M10 11h2M14 11h2M18 11h0.5"/></svg>';
const RT = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 13h8M8 16h5"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function ivLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: IvStage },
      { id: 'switch', label: 'Panel del switch', icon: SWI, comp: SwView },
      { id: 'router', label: 'Panel del router', icon: RT, comp: RtrView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: IvTermView },
    ],
    Ficha: IvFicha,
    fichaLabel: 'Ficha',
    Console: IvConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.src = '';
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.hdr = null;
      G.phdr = null;
      G.dec = null;
      G.verdict = null;
      G.hist = [];
      G.legs = [];
      G.lsel = null;
      G.rtab = 'ifs';
      G.rIf = '';
      G.port = null;
      G.cli = { m: 'user', ifc: '' };
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
