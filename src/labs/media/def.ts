import type { LabDef } from '../shell/ui.svelte';
import { MS, mev, blank } from './store.svelte';
import { cancel } from './run.svelte';
import MediaStage from './MediaStage.svelte';
import CrimpView from './CrimpView.svelte';
import TermView from './TermView.svelte';
import MediaFicha from './MediaFicha.svelte';
import MediaConsole from './MediaConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>';
const PLUG = '<svg viewBox="0 0 24 24"><rect x="6" y="9" width="12" height="11" rx="1.5"/><path d="M9 9V5h6v4M9 13v3M12 13v3M15 13v3"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function mediaLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Campus', icon: MAP, comp: MediaStage },
      { id: 'taller', label: 'Taller de cables', icon: PLUG, comp: CrimpView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: TermView },
    ],
    Ficha: MediaFicha,
    fichaLabel: 'Ficha',
    Console: MediaConsole,
    valid: (s: any) => !!s && s.v === 1 && Array.isArray(s.links) && Array.isArray(s.a) && Array.isArray(s.b) && !!s.nic && !!s.sw,
    load(s: any) {
      cancel();
      MS.S = { ...blank(), ...s };
      MS.hist = [];
      MS.last = {};
      MS.sel = null;
      MS.tested = null;
      MS.end = 0;
      MS.norm = 'B';
      MS.pend = '';
      MS.cap = '';
      mev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(MS.S)),
    note: (e: string) => mev.add(e),
    cancel,
  };
}
