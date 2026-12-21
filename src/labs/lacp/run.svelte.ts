// Animaciones del laboratorio de agregación: ping por el cable que elige el hash, el porqué de cada reparto
// y las LACPDU que se cruzan los dos extremos.
import { move, wait } from '../shell/ui.svelte';
import { G, gev, ana, nameOf, log, notePing, linkPts, host, sw } from './store.svelte';
import { trace, swHash, bondHash, egressMembers, isSw, ifName, near, far, speaks, physUp, hostMac, type LLink, type Pkt } from '../../engine/lacp';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-la') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 16;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -8 L0 2 L12 -8" fill="none" stroke-width="1.8"/>${label ? `<g class="lb"><rect x="${-w / 2}" y="13" width="${w}" height="18" rx="9"/><text y="26" text-anchor="middle">${label}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
/** un sobre por un cable concreto, saliendo de `from`; si el cable está mudo se queda a medias */
async function hop(l: LLink, from: string, k: string, label: string, ms: number, alive: () => boolean) {
  const g = env(k, label);
  const [p, q] = linkPts(l);
  const [a, b] = near(l, from) === l.a ? [p, q] : [q, p];
  if (l.mute != null) {
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    await move(g, [a, m], ms / 2, alive);
    g.setAttribute('class', 'pkt lost');
    await wait(500);
    g.remove();
    return false;
  }
  await move(g, [a, b], ms, alive);
  g.remove();
  return true;
}
function begin() {
  cancel();
  const my = tok;
  G.busy = true;
  G.say = {};
  G.mark = {};
  return () => my === tok;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
const via = (l: LLink, dev: string) => (isSw(G.S, dev) ? ifName(near(l, dev).port) : host(dev)!.nics[near(l, dev).port].name);

// ---------- ping ----------
export async function ping(a: string, b: string) {
  if (G.busy || a === b) return;
  const alive = begin();
  const A = ana();
  for (const [x, y, k, lab] of [[a, b, 'echo', 'echo'], [b, a, 'pong', 'reply']] as const) {
    const tr = trace(G.S, A, { src: x, dst: y, sport: 0, dport: 0 });
    if (!tr) {
      beat('✕', `<b>${nameOf(x)}</b> no llega a <b>${nameOf(y)}</b>: no hay camino. Mira si hay cables cortados, puertos en err-disabled o canales que no suben.`);
      G.mark = { [x]: 'bad' };
      notePing(a, b, false);
      log('ping', `${nameOf(a)} → ${nameOf(b)}: sin camino.`, false);
      G.busy = false;
      return;
    }
    beat(k === 'echo' ? 1 : 2, `${k === 'echo' ? `<b>${nameOf(a)}</b> manda el ping` : `<b>${nameOf(b)}</b> contesta`}. En cada canal, el que envía elige el cable con su <b>hash</b>: ${tr.hops.filter((h) => h.step.edge.links.length > 1).map((h) => `${nameOf(h.step.from)} por ${via(h.links[0], h.step.from)}`).join(', ') || 'aquí no hay que elegir'}.`);
    for (const h of tr.hops) {
      if (!alive()) return;
      const ok = await hop(h.links[0], h.step.from, k, h === tr.hops[0] ? lab : '', 560, alive);
      if (!alive()) return;
      if (!ok) {
        const l = h.links[0];
        beat('✕', `El paquete entra en <b>${via(l, h.step.from)}</b> y se pierde: ese cable tiene luz pero <b>no pasa nada</b>. ${nameOf(h.step.from)} lo sigue usando porque ${speaks(G.S, near(l, h.step.from)).kind === 'lacp' ? `aún no ha visto que faltan las LACPDU (lo verá a los ${portFast(l, h.step.from) ? 3 : 90} s)` : 'sin LACP nadie comprueba que el otro lado responde'}.`);
        G.mark = { [a]: 'bad' };
        notePing(a, b, false);
        log('ping', `${nameOf(a)} → ${nameOf(b)}: perdido en un cable mudo.`, false);
        G.busy = false;
        return;
      }
    }
  }
  beat('✓', `Contesta. Cada sentido eligió su cable por su cuenta: el hash lo calcula el que envía.`);
  G.mark = { [a]: 'ok', [b]: 'ok' };
  notePing(a, b, true);
  log('ping', `${nameOf(a)} → ${nameOf(b)}: contesta.`, true);
  G.busy = false;
}
const portFast = (l: LLink, dev: string) => {
  const e = near(l, dev);
  const p = sw(e.dev)?.ports.find((x) => x.n === e.port);
  return p ? !!p.fast : !!host(dev)?.bond?.fast;
};

// ---------- el porqué del reparto ----------
const hx = (m: string) => m.split(':').pop()!;
export async function explain(flowId: string) {
  if (G.busy) return;
  const f = G.S.flows.find((x) => x.id === flowId);
  if (!f) return;
  const alive = begin();
  const A = ana();
  const p: Pkt = { src: f.src, dst: f.dst, sport: f.sport, dport: f.dport };
  const tr = trace(G.S, A, p);
  if (!tr) {
    beat('✕', `<b>${f.name}</b>: no hay camino de ${nameOf(f.src)} a ${nameOf(f.dst)}.`);
    G.busy = false;
    return;
  }
  const s = host(f.src)!,
    d = host(f.dst)!;
  beat(1, `<b>${f.name}</b>: de <code>${s.ip}:${f.sport}</code> a <code>${d.ip}:${f.dport}</code>. MAC de origen <code>…${hx(hostMac(s))}</code>, de destino <code>…${hx(hostMac(d))}</code>. Con estos datos, cada equipo que tiene varios cables por delante calcula su hash.`);
  await wait(1600);
  let k = 1;
  for (const h of tr.hops) {
    if (!alive()) return;
    const ms = egressMembers(G.S, A, h.step.edge, h.step.from);
    const from = h.step.from;
    if (ms.length > 1) {
      k++;
      const x = sw(from);
      const txt = x
        ? h.step.edge.po[from] != null
          ? `<b>${x.name}</b> tiene ${ms.length} cables en el canal y reparte por <code>${x.lb}</code>: le sale el cubo <b>${swHash(G.S, x.lb, p)}</b> de 8, que es <b>${via(h.links[0], from)}</b>.${ms.length === 3 ? ' Con 3 cables, dos se llevan 3 cubos y uno 2: el reparto no es parejo.' : ''}`
          : `<b>${x.name}</b> tiene varios cables, pero no en un canal: STP deja uno y la MAC se aprende por ahí.`
        : host(from)!.bond?.mode === 'balance-rr'
          ? `<b>${nameOf(from)}</b> está en <code>balance-rr</code>: manda un paquete por cada tarjeta, por turnos. Los paquetes pueden llegar <b>desordenados</b>.`
          : `<b>${nameOf(from)}</b> reparte con <code>${host(from)!.bond?.hash}</code>: le sale <b>${bondHash(G.S, host(from)!.bond!.hash, p)}</b>, entre ${ms.length} tarjetas toca <b>${via(h.links[0], from)}</b>.`;
      beat(k, txt);
      if (x && h.step.edge.po[from] != null) gev.add('explain-members-' + ms.length);
      G.say = { [from]: { k: 'ask', t: via(h.links[0], from) } };
    }
    await hop(h.links[0], from, 'flow', k === 1 && h === tr.hops[0] ? f.name : '', 700, alive);
    if (ms.length > 1) await wait(900);
  }
  if (!alive()) return;
  beat('✓', `Todos los paquetes de <b>${f.name}</b> darán el mismo resultado, así que irán siempre por el mismo cable. Por eso <b>un solo flujo nunca pasa de lo que da un cable</b>.`);
  gev.add('explain');
  gev.add('explain-' + flowId);
  G.say = {};
  G.busy = false;
}

// ---------- LACPDU ----------
export async function lacpdu() {
  if (G.busy) return;
  const alive = begin();
  const ls = G.S.links.filter((l) => physUp(G.S, l));
  const talk = ls.flatMap((l) => [l.a, l.b].filter((e) => speaks(G.S, e).kind === 'lacp').map((e) => ({ l, e })));
  if (!talk.length) {
    beat('✕', 'Nadie habla LACP: no hay ningún puerto en <b>active</b> ni <b>passive</b>, ni ningún bond <code>802.3ad</code>. Un canal <b>on</b> no manda LACPDU: se agrega sin preguntar.');
    G.busy = false;
    gev.add('lacpdu');
    return;
  }
  beat(1, 'Los puertos en <b>active</b> (y los bonds <code>802.3ad</code>) mandan una <b>LACPDU</b> por cada cable: «soy tal switch, este es mi puerto y mi clave, ¿agregamos?». Los <b>passive</b> solo contestan si les hablan.');
  const first = talk.filter(({ e }) => speaks(G.S, e).active);
  await Promise.all(first.map(({ l, e }) => hop(l, e.dev, 'lacp', '', 800, alive)));
  if (!alive()) return;
  const reply = talk.filter(({ l, e }) => !speaks(G.S, e).active && speaks(G.S, far(l, e.dev, e.port)).active);
  if (reply.length) await Promise.all(reply.map(({ l, e }) => hop(l, e.dev, 'lacp', '', 800, alive)));
  if (!alive()) return;
  const silentPassive = talk.filter(({ l, e }) => !speaks(G.S, e).active && !speaks(G.S, far(l, e.dev, e.port)).active);
  const A = ana();
  const ups = A.groups.filter((g) => g.up && g.mode !== 'on');
  beat('✓', `${ups.length ? ups.map((g) => `<b>${nameOf(g.dev)}</b> agrega ${g.bundled.map(ifName).join(', ')} en <b>Po${g.ch}</b>`).join('; ') + '.' : 'Ningún canal LACP ha subido.'}${silentPassive.length ? ' Donde los dos están en <b>passive</b>, nadie empieza y no se forma nada.' : ''} Mientras el canal viva se seguirán mandando cada ${A.groups.some((g) => g.up) ? '30 s (o cada segundo con <code>lacp rate fast</code>)' : '30 s'}.`);
  gev.add('lacpdu');
  G.busy = false;
}
