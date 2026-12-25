import type { LabDef } from '../shell/ui.svelte';
import { G, gev, validS } from './store.svelte';
import { cancel } from './run.svelte';
import V6Stage from './V6Stage.svelte';
import V6Addr from './V6Addr.svelte';
import V6Panel from './V6Panel.svelte';
import V6Nd from './V6Nd.svelte';
import V6TermView from './V6TermView.svelte';
import V6Ficha from './V6Ficha.svelte';
import V6Console from './V6Console.svelte';

const MAP = '<svg viewBox="0 0 24 24"><circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7.5 6h9M6.3 8.2l4.5 7.6M17.7 8.2l-4.5 7.6"/></svg>';
const DIR = '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="2"/><path d="M9 7v10M15 7v10M5.5 12h1M11.5 12h1M17.5 12h1"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="9" rx="2"/><path d="M7 12.5h.5M11 12.5h.5M15 12.5h3M8 8V4M16 8V4"/></svg>';
const ND = '<svg viewBox="0 0 24 24"><path d="M4 5h11v7H8l-4 3zM20 10v9l-4-3h-5"/></svg>';
const TERM = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>';

export function ipv6Lab(): LabDef {
  return {
    views: [
      { id: 'lab', label: 'Mapa', icon: MAP, comp: V6Stage },
      { id: 'dir', label: 'Dirección', icon: DIR, comp: V6Addr },
      { id: 'panel', label: 'Router', icon: GEAR, comp: V6Panel },
      { id: 'nd', label: 'Vecinos', icon: ND, comp: V6Nd },
      { id: 'term', label: 'Terminal', icon: TERM, comp: V6TermView },
    ],
    Ficha: V6Ficha,
    fichaLabel: 'Ficha',
    Console: V6Console,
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
      G.if = 'g0';
      G.nd = { n: 0, who: 'aula' };
      G.dir = { ip: '2001:0db8:0034:0010:0000:0000:0000:0001', mac: '52:54:00:12:34:10' };
      G.ex = { k: 'corta', q: '', i: 0, racha: 0, ok: 0, msg: '', good: false, done: false };
      G.cmds = [];
      gev.clear();
    },
    snap: () => JSON.parse(JSON.stringify(G.S)),
    note: (e: string) => gev.add(e),
    cancel,
  };
}
