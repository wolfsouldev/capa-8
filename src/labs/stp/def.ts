import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS, stopWatch } from './store.svelte';
import { cancel } from './run.svelte';
import StStage from './StStage.svelte';
import StSwView from './StSwView.svelte';
import StTermView from './StTermView.svelte';
import StFicha from './StFicha.svelte';
import StConsole from './StConsole.svelte';

const MAP = '<svg viewBox="0 0 24 24"><rect x="8" y="2" width="8" height="5" rx="1.5"/><rect x="2" y="16" width="8" height="5" rx="1.5"/><rect x="14" y="16" width="8" height="5" rx="1.5"/><path d="M10 7l-3 9M14 7l3 9M10 18.5h4"/></svg>';
const SWI = '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 11h2M10 11h2M14 11h2M18 11h0.5"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function stLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: StStage },
      { id: 'switch', label: 'Panel del switch', icon: SWI, comp: StSwView },
      { id: 'term', label: 'Terminal', icon: TERM, comp: StTermView },
    ],
    Ficha: StFicha,
    fichaLabel: 'Ficha',
    Console: StConsole,
    valid: validS,
    load(s: any) {
      cancel();
      stopWatch();
      G.run = null;
      G.S = JSON.parse(JSON.stringify(s));
      G.sel = null;
      G.port = null;
      G.cap = '';
      G.capN = 'i';
      G.say = {};
      G.mark = {};
      G.bpdu = null;
      G.hot = [];
      G.got = {};
      G.frames = 0;
      G.hist = [];
      G.swTab = G.S.sw.find((x) => x.kind === 'sw')?.id ?? '';
      G.cli = { m: 'user', ifs: [] };
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
