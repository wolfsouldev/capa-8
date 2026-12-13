import type { LabDef } from '../shell/ui.svelte';
import { IP, iev, blank } from './store.svelte';
import { cancel } from './run.svelte';
import IpStage from './IpStage.svelte';
import BitsView from './BitsView.svelte';
import IpTermView from './IpTermView.svelte';
import IpFicha from './IpFicha.svelte';
import IpConsole from './IpConsole.svelte';

const BITS = '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="4" height="10" rx="1"/><rect x="10" y="7" width="4" height="10" rx="1"/><path d="M19 7v10"/></svg>';
const NET = '<svg viewBox="0 0 24 24"><rect x="8" y="10" width="8" height="4" rx="1"/><rect x="2" y="3" width="6" height="4" rx="1"/><rect x="16" y="3" width="6" height="4" rx="1"/><rect x="9" y="18" width="6" height="4" rx="1"/><path d="M5 7l5 3M19 7l-5 3M12 14v4"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function ipLab(): LabDef {
  return {
    views: [
      { id: 'bits', label: 'Bits y máscara', icon: BITS, comp: BitsView },
      { id: 'lab', label: 'Red del aula', icon: NET, comp: IpStage },
      { id: 'term', label: 'Terminal', icon: TERM, comp: IpTermView },
    ],
    Ficha: IpFicha,
    fichaLabel: 'Ficha',
    Console: IpConsole,
    valid: (s: any) => !!s && s.v === 1 && Array.isArray(s.hosts) && !!s.calc && typeof s.calc.ip === 'string',
    load(s: any) {
      cancel();
      IP.S = { ...blank(), ...s };
      IP.sel = null;
      IP.andAt = -1;
      IP.row = 'red';
      IP.calcs = [];
      IP.hist = [];
      IP.look = null;
      IP.cap = '';
      IP.capN = 'i';
      IP.mark = {};
      IP.binAt = 0;
      IP.byte = 0;
      IP.binDone = [];
      IP.clsRes = null;
      IP.sameRes = null;
      iev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(IP.S)),
    note: (e: string) => iev.add(e),
    cancel,
  };
}
