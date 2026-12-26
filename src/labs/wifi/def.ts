import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import WfStage from './WfStage.svelte';
import WfRadio from './WfRadio.svelte';
import WfNets from './WfNets.svelte';
import WfAir from './WfAir.svelte';
import WfTermView from './WfTermView.svelte';
import WfFicha from './WfFicha.svelte';
import WfConsole from './WfConsole.svelte';

const PLAN = '<svg viewBox="0 0 24 24"><path d="M3.5 4.5h17v15h-17zM10.5 4.5v6M10.5 14v5.5M10.5 12h10"/></svg>';
const WAVE = '<svg viewBox="0 0 24 24"><path d="M3 19h18M4 19c1-9 2.5-12 4-12s3 3 4 12M12 19c1-6 2.500-9 4-9s3 3 4 9"/></svg>';
const NETS = '<svg viewBox="0 0 24 24"><path d="M5 10a10 10 0 0 1 14 0M8 13.500a5.500 5.500 0 0 1 8 0"/><circle cx="12" cy="17.500" r="1.500"/></svg>';
const EYE = '<svg viewBox="0 0 24 24"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function wifiLab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Plano', icon: PLAN, comp: WfStage },
      { id: 'radio', label: 'Canales', icon: WAVE, comp: WfRadio },
      { id: 'nets', label: 'Redes', icon: NETS, comp: WfNets },
      { id: 'air', label: 'Aire', icon: EYE, comp: WfAir },
      { id: 'term', label: 'Terminal', icon: TERM, comp: WfTermView },
    ],
    Ficha: WfFicha,
    fichaLabel: 'Ficha',
    Console: WfConsole,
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
      G.heat = '5';
      G.band = '2';
      G.fr = 0;
      G.cmds = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
