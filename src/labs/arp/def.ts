import type { LabDef } from '../shell/ui.svelte';
import { A, aev, blank } from './store.svelte';
import { cancel } from './run.svelte';
import ArpStage from './ArpStage.svelte';
import CaptureView from './CaptureView.svelte';
import ArpTermView from './ArpTermView.svelte';
import ArpFicha from './ArpFicha.svelte';
import ArpConsole from './ArpConsole.svelte';

const NET = '<svg viewBox="0 0 24 24"><rect x="8" y="10" width="8" height="4" rx="1"/><rect x="2" y="3" width="6" height="4" rx="1"/><rect x="16" y="3" width="6" height="4" rx="1"/><rect x="9" y="18" width="6" height="4" rx="1"/><path d="M5 7l5 3M19 7l-5 3M12 14v4"/></svg>';
const CAP = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 13h7M7 16h10"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function arpLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Red del aula', icon: NET, comp: ArpStage },
      { id: 'cap', label: 'Captura', icon: CAP, comp: CaptureView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: ArpTermView },
    ],
    Ficha: ArpFicha,
    fichaLabel: 'Ficha',
    Console: ArpConsole,
    valid: (s: any) => !!s && s.v === 1 && Array.isArray(s.hosts) && !!s.cache && typeof s.cache === 'object',
    load(s: any) {
      cancel();
      A.S = { ...blank(), ...s };
      A.sel = null;
      A.src = '';
      A.cap = '';
      A.capN = 'i';
      A.say = {};
      A.mark = {};
      A.fresh = '';
      A.hist = [];
      A.frames = [];
      A.fsel = null;
      A.fld = null;
      A.filter = 'all';
      A.drillRes = null;
      A.now = Date.now();
      aev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(A.S)),
    note: (e: string) => aev.add(e),
    cancel,
  };
}
