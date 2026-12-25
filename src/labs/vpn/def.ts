import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import VpStage from './VpStage.svelte';
import VpWg from './VpWg.svelte';
import VpIpsec from './VpIpsec.svelte';
import VpSpy from './VpSpy.svelte';
import VpTermView from './VpTermView.svelte';
import VpFicha from './VpFicha.svelte';
import VpConsole from './VpConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7.5 6h9M6.3 8.2l4.5 7.6M17.7 8.2l-4.5 7.6"/></svg>';
const KEY = '<svg viewBox="0 0 24 24"><circle cx="7.5" cy="12" r="4"/><path d="M11.5 12H21M17 12v4M20.5 12v3"/></svg>';
const LINK = '<svg viewBox="0 0 24 24"><rect x="2.5" y="8" width="6" height="8" rx="1.5"/><rect x="15.5" y="8" width="6" height="8" rx="1.5"/><path d="M8.5 10.5h7M8.5 13.5h7"/></svg>';
const EYE = '<svg viewBox="0 0 24 24"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function vpnLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: VpStage },
      { id: 'wg', label: 'WireGuard', icon: KEY, comp: VpWg },
      { id: 'ipsec', label: 'IPsec', icon: LINK, comp: VpIpsec },
      { id: 'spy', label: 'Espía', icon: EYE, comp: VpSpy },
      { id: 'term', label: 'Terminal', icon: TERM, comp: VpTermView },
    ],
    Ficha: VpFicha,
    fichaLabel: 'Ficha',
    Console: VpConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.cap = '';
      G.capN = 'i';
      G.mark = {};
      G.hist = [];
      G.last = null;
      G.wg = 'casa';
      G.spy = { tap: 'cafe', n: 0 };
      G.cmds = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
