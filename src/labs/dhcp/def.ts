import type { LabDef } from '../shell/ui.svelte';
import { G, gev, blank } from './store.svelte';
import { cancel } from './run.svelte';
import DhcpStage from './DhcpStage.svelte';
import SrvView from './SrvView.svelte';
import DhcpTermView from './DhcpTermView.svelte';
import DhcpFicha from './DhcpFicha.svelte';
import DhcpConsole from './DhcpConsole.svelte';

const NET = '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="8" height="18" rx="2"/><rect x="14" y="3" width="8" height="18" rx="2"/><circle cx="12" cy="8" r="2.4"/><path d="M10 8h-0.5M14.5 8H14"/></svg>';
const SRV = '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="5" rx="1.5"/><rect x="4" y="10" width="16" height="5" rx="1.5"/><rect x="4" y="17" width="16" height="4" rx="1.5"/><path d="M7 5.5h1M7 12.5h1"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function dhcpLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: NET, comp: DhcpStage },
      { id: 'srv', label: 'Servidor DHCP', icon: SRV, comp: SrvView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: DhcpTermView },
    ],
    Ficha: DhcpFicha,
    fichaLabel: 'Ficha',
    Console: DhcpConsole,
    valid: (s: any) => !!s && s.v === 1 && !!s.sc && Array.isArray(s.sc.hosts) && typeof s.sc.now === 'number',
    load(s: any) {
      cancel();
      G.S = { ...blank(), ...s };
      G.sel = null;
      G.cli = G.S.term && G.S.sc.hosts.some((h) => h.id === G.S.term && !h.srv) ? G.S.term : 'pc-a';
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.msg = null;
      G.msgs = [];
      G.msel = null;
      G.hist = [];
      G.tab = 'aula';
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
