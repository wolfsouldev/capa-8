import type { LabDef } from '../shell/ui.svelte';
import { G, ALL, gev, ev, blank } from './store.svelte';
import { cancel } from './run.svelte';
import TcpStage from './TcpStage.svelte';
import TcpSrvView from './TcpSrvView.svelte';
import TcpTermView from './TcpTermView.svelte';
import TcpFicha from './TcpFicha.svelte';
import TcpConsole from './TcpConsole.svelte';

const LADDER = '<svg viewBox="0 0 24 24"><path d="M5 3v18M19 3v18M5 6l14 4M19 12 5 16"/></svg>';
const SRV = '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="5" rx="1.5"/><rect x="4" y="10" width="16" height="5" rx="1.5"/><path d="M7 5.5h1M7 12.5h1M12 15v3M6 20h12M9 18h6"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function tcpLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Conexión', icon: LADDER, comp: TcpStage },
      { id: 'srv', label: 'Servidor', icon: SRV, comp: TcpSrvView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: TcpTermView },
    ],
    Ficha: TcpFicha,
    fichaLabel: 'Ficha',
    Console: TcpConsole,
    valid: (s: any) => !!s && s.v === 1 && !!s.sc && Array.isArray(s.sc.hosts) && Array.isArray(s.sc.conns) && typeof s.sc.now === 'number',
    load(s: any) {
      cancel();
      G.S = { ...blank(), ...s };
      G.sel = null;
      G.cli = G.S.sc.hosts.some((h) => h.id === G.S.term && h.id !== 'srv') ? G.S.term : 'pc-a';
      G.dst = 'srv';
      G.proto = 'tcp';
      G.port = 80;
      G.lose = 'none';
      G.cid = G.S.sc.conns.at(-1)?.id ?? null;
      G.shown = ALL;
      G.seg = null;
      G.cap = '';
      G.capN = 'i';
      G.hist = [];
      G.last = null;
      G.tab = 'svcs';
      G.evlog = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => ev(e),
    cancel,
    idle: () => 'Elige cliente, destino y puerto abajo, y pulsa Conectar para ver el saludo en tres pasos.',
  };
}
