import type { LabDef } from '../shell/ui.svelte';
import { G, gev, ev, blank } from './store.svelte';
import { cancel } from './run.svelte';
import DnsStage from './DnsStage.svelte';
import DnsSrvView from './DnsSrvView.svelte';
import DnsTermView from './DnsTermView.svelte';
import DnsFicha from './DnsFicha.svelte';
import DnsConsole from './DnsConsole.svelte';

const NET = '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.4"/><circle cx="5" cy="18" r="2.4"/><circle cx="19" cy="18" r="2.4"/><path d="M11 7 6.2 15.8M13 7l4.8 8.8"/></svg>';
const SRV = '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="5" rx="1.5"/><rect x="4" y="10" width="16" height="5" rx="1.5"/><path d="M7 5.5h1M7 12.5h1M12 15v3M6 20h12M9 18h6"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function dnsLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: NET, comp: DnsStage },
      { id: 'srv', label: 'Servidor DNS', icon: SRV, comp: DnsSrvView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: DnsTermView },
    ],
    Ficha: DnsFicha,
    fichaLabel: 'Ficha',
    Console: DnsConsole,
    valid: (s: any) => !!s && s.v === 1 && !!s.sc && Array.isArray(s.sc.nodes) && !!s.sc.router && typeof s.sc.now === 'number',
    load(s: any) {
      cancel();
      G.S = { ...blank(), ...s };
      G.sel = null;
      G.cli = G.S.sc.nodes.some((n) => n.id === G.S.term && n.net === 'lan' && !n.srv) ? G.S.term : 'pc-a';
      G.qname = 'intranet.escuela.lab';
      G.qtype = 'A';
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.msg = null;
      G.msgs = [];
      G.msel = null;
      G.hist = [];
      G.last = null;
      G.tab = 'z:fwd';
      G.evlog = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => ev(e),
    cancel,
    idle: () => 'Elige un equipo y un nombre abajo, y pulsa Resolver para ver el viaje de la pregunta.',
  };
}
