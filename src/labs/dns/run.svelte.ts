// Animación del DNS: las preguntas y respuestas que van por la red, de la escuela a la raíz y vuelta, y el paso del tiempo.
import { move, wait } from '../shell/ui.svelte';
import { G, ev, node, pos, noteFlow, histOf, logClock } from './store.svelte';
import { lookup, tick, clock, dur, type DBeat, type DMove, type LFlow, type QMsg } from '../../engine/dns';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-dns') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function env(m: DMove) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + m.k);
  const w = Math.min(230, m.label.length * 6.9 + 18);
  const lab = m.label.length > 32 ? m.label.slice(0, 31) + '…' : m.label;
  // una pregunta es un sobre con «?»; una respuesta, un sobre con una marca
  const mark = m.k === 'q' ? '<text class="mk" y="5" text-anchor="middle">?</text>' : m.k === 'icmp' ? '<path d="M-6 -6 L6 6 M6 -6 L-6 6" stroke-width="2.2"/>' : '<path d="M-13 -9 L0 2 L13 -9" fill="none" stroke-width="1.8"/>';
  g.innerHTML = `<rect class="bd" x="-15" y="-11" width="30" height="22" rx="4"/>${mark}${lab ? `<g class="lb"><rect x="${-w / 2}" y="14" width="${w}" height="19" rx="9.5"/><text y="27.5" text-anchor="middle">${esc(lab)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}

async function play(beats: DBeat[], alive: () => boolean, fast = false) {
  let n = 0;
  for (const b of beats) {
    G.capN = String(++n);
    G.cap = b.t;
    if (b.msg) {
      G.msg = b.msg;
      G.msel = b.msg.n;
    }
    if (b.moves?.length) {
      for (const m of b.moves) {
        const g = env(m);
        await move(g, m.path.map(pos), (fast ? 360 : 480) * (m.path.length - 1), alive);
        g.remove();
        if (!alive()) return false;
      }
    }
    if (b.say) G.say = { ...G.say, ...b.say };
    if (b.mark) G.mark = { ...G.mark, ...b.mark };
    await wait(fast ? (b.moves?.length ? 450 : 800) : b.moves?.length ? 800 : 1600);
    if (!alive()) return false;
  }
  return true;
}

/** un equipo de la escuela resuelve un nombre, como lo haría el navegador o ping */
export async function ask(cid = G.cli, name = G.qname, type = G.qtype) {
  if (G.busy || !node(cid) || !name.trim()) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.busy = true;
  G.mark = {};
  G.say = {};
  G.msg = null;
  G.msel = null;
  G.cli = cid;
  const f: LFlow = lookup(G.S.sc, cid, name, type, 'sys');
  G.msgs = f.msgs;
  const fast = f.beats.length > 9;
  if (!(await play(f.beats, alive, fast))) return;
  G.S.sc = f.sc;
  G.capN = f.res === 'ok' ? '✓' : '✕';
  noteFlow(cid, f, 'ask');
  histOf(cid, f);
  ev('anim-ask');
  G.busy = false;
}

/** al pinchar un mensaje de la lista */
export function pick(m: QMsg) {
  G.msel = m.n;
  G.msg = m;
  ev('msg-' + m.kind);
  ev('msg-pick');
  if (m.kind === 'referral') {
    ev(`msg-ref-${m.from}`);
    ev(`msg-ref-${m.from}-${m.ns[0]?.name ?? ''}`);
  }
  if (m.flags.includes('aa')) {
    ev('msg-aa');
    ev('msg-aa-' + m.from);
  }
  if (m.qr && m.to !== 'srv' && node(m.to)?.net === 'lan') ev('msg-final');
}

/** avanza el reloj: lo que caduca en las cachés */
export async function advance(secs: number) {
  if (G.busy || secs <= 0) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.busy = true;
  G.mark = {};
  const from = G.S.sc.now;
  const { sc, exp } = tick(G.S.sc, secs);
  ev('tick');
  ev('tick-' + secs);
  for (const e of exp) {
    ev(`exp-${e.who}-${e.name}`);
    ev(`exp-${e.who}`);
  }
  G.S.sc = sc;
  const srvExp = exp.filter((e) => e.who === 'srv');
  const cliExp = exp.filter((e) => e.who !== 'srv');
  const name = (e: { name: string; type: string }) => `${e.name || '.'} ${e.type}`;
  const parts: string[] = [];
  if (srvExp.length) parts.push(`en la caché del servidor caducan ${srvExp.length === 1 ? `<b>${name(srvExp[0])}</b>` : `${srvExp.length} entradas (${srvExp.slice(0, 3).map((e) => `<b>${name(e)}</b>`).join(', ')}${srvExp.length > 3 ? '…' : ''})`}`);
  if (cliExp.length) parts.push(`en la caché de ${node(cliExp[0].who)?.name ?? cliExp[0].who} caduca${cliExp.length > 1 ? 'n' : ''} ${cliExp.map((e) => `<b>${name(e)}</b>`).join(', ')}`);
  G.capN = '⏱';
  G.cap = `Pasan ${dur(secs)}: de ${clock(from)} a <b>${clock(sc.now)}</b>. ${parts.length ? parts.join('; ') + '. La próxima vez habrá que volver a preguntar.' : 'No caduca nada: lo que hay en las cachés sigue valiendo.'}`;
  for (const e of exp) G.mark = { ...G.mark, [e.who]: 'warn' };
  logClock(`${clock(from)} → ${clock(sc.now)}: ${exp.length ? `caducan ${exp.length} entrada${exp.length > 1 ? 's' : ''}` : 'no caduca nada'}`, true);
  await wait(400);
  if (!alive()) return;
  G.busy = false;
}
