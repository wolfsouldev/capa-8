import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import WebStage from './WebStage.svelte';
import WebBrowser from './WebBrowser.svelte';
import WebPanel from './WebPanel.svelte';
import WebTermView from './WebTermView.svelte';
import WebFicha from './WebFicha.svelte';
import WebConsole from './WebConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="8" height="14" rx="2"/><rect x="14" y="5" width="8" height="14" rx="2"/><path d="M10 9h4M12 7l2 2-2 2M14 15h-4M12 13l-2 2 2 2"/></svg>';
const WEB = '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 6.5h.01M9 6.5h.01"/></svg>';
const CFG = '<svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function webLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: WebStage },
      { id: 'browser', label: 'Navegador', icon: WEB, comp: WebBrowser },
      { id: 'panel', label: 'Proxy', icon: CFG, comp: WebPanel },
      { id: 'term', label: 'Terminal', icon: TERM, comp: WebTermView },
    ],
    Ficha: WebFicha,
    fichaLabel: 'Ficha',
    Console: WebConsole,
    valid: validS,
    load(s: any) {
      cancel();
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.hot = [];
      G.hist = [];
      G.br = { trace: null, input: 'http://moodle.umcc.cu/', sel: 0, tab: 'red', pop: false };
      G.spyFrom = 0;
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
