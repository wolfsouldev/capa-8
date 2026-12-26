import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import DgStage from './DgStage.svelte';
import DgCap from './DgCap.svelte';
import DgPath from './DgPath.svelte';
import DgLay from './DgLay.svelte';
import DgTermView from './DgTermView.svelte';
import DgFicha from './DgFicha.svelte';
import DgConsole from './DgConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><circle cx="5" cy="7" r="2.500"/><circle cx="12" cy="12" r="2.500"/><circle cx="19" cy="17" r="2.500"/><path d="M7 8.500l3 2M14 13.500l3 2"/></svg>';
const CAP = '<svg viewBox="0 0 24 24"><path d="M3 6h18M3 10.500h18M3 15h9M3 19h7"/><circle cx="17" cy="17" r="3"/><path d="M19.500 19.500L22 22"/></svg>';
const PATH = '<svg viewBox="0 0 24 24"><path d="M4 20V14M9.500 20V10M15 20V12M20.500 20V5"/></svg>';
const LAY = '<svg viewBox="0 0 24 24"><path d="M12 4l9 4.500-9 4.500-9-4.500z"/><path d="M3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function diagLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: DgStage },
      { id: 'cap', label: 'Captura', icon: CAP, comp: DgCap },
      { id: 'cam', label: 'Camino', icon: PATH, comp: DgPath },
      { id: 'lay', label: 'Capas', icon: LAY, comp: DgLay },
      { id: 'term', label: 'Terminal', icon: TERM, comp: DgTermView },
    ],
    Ficha: DgFicha,
    fichaLabel: 'Ficha',
    Console: DgConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      Object.assign(G, { sel: null, cap: '', capN: 'i', mark: {}, hist: [], last: null, pk: [], what: '', flow: null, filt: '', row: null, tr: null, sizes: [], lay: {}, tests: 0, guess: '', miss: 0 });
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
