// Animaciones del laboratorio de NTP, SNMP y syslog: las preguntas de la hora (UDP 123), los registros que
// viajan al NOC (UDP o TCP 514), el sondeo SNMP (161) y los traps (162).
import { move, wait, UI } from '../shell/ui.svelte';
import { G, gev, log, pos, nameOf, noteFire, D, clockTxt } from './store.svelte';
import { fire, pollAll, ntpSrc, devByIp, pri, SEV, fmtOff, NOC_IP, POOL_IP, type EvId, EVENTS } from '../../engine/mon';
import { OTHERS, IDS } from './scene';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-mon') as SVGGElement | null;

export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  G.hot = [];
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-12 -8 L0 2 L12 -8" fill="none" stroke-width="1.8"/>${label ? `<g class="lb"><rect x="${-w / 2}" y="-36" width="${w}" height="20" rx="10"/><text y="-22" text-anchor="middle">${esc(label)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
export const BOX: Record<string, [number, number]> = { inet: [70, 40], pc: [82, 28] };
const half = (id: string): [number, number] => BOX[id] ?? [98, 38];
function edge(id: string, to: { x: number; y: number }) {
  const p = pos(id);
  const [hw, hh] = half(id);
  const dx = to.x - p.x,
    dy = to.y - p.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
export function path(ids: string[]) {
  const pts = ids.map((id) => pos(id));
  return [edge(ids[0], pts[1]), ...pts.slice(1, -1), edge(ids.at(-1)!, pts.at(-2)!)];
}
/** el camino hasta el switch central */
const toCore = (x: string) => (x === 'sw-core' ? ['sw-core'] : x === 'r-borde' ? ['r-borde', 'sw-core'] : x === 'inet' ? ['inet', 'r-borde', 'sw-core'] : x === 'pool' ? ['pool', 'inet', 'r-borde', 'sw-core'] : [x, 'sw-core']);
export function route(a: string, b: string) {
  const ids = [...toCore(a), ...toCore(b).reverse().slice(1)];
  for (let i = 0; i + 2 < ids.length; ) if (ids[i] === ids[i + 2]) ids.splice(i + 1, 2);
    else i++;
  return ids;
}
export const seg = (a: string, b: string) => [a, b].sort().join('|');
const segs = (ids: string[]) => ids.slice(1).map((x, i) => seg(ids[i], x));

async function go(ids: string[], k: string, label: string, alive: () => boolean, back = false) {
  G.hot = segs(ids);
  const g = env(k, label);
  const pts = path(ids);
  await move(g, back ? pts.reverse() : pts, 330 * (ids.length - 1), alive);
  g.remove();
}
const code = (s: string) => `<code>${esc(s)}</code>`;
async function run(f: (alive: () => boolean) => Promise<void>) {
  if (G.busy) return;
  cancel();
  const my = tok;
  const alive = () => my === tok;
  G.mark = {};
  if (UI.view !== 'lab') return f(() => false);
  G.busy = true;
  await f(alive);
  if (!alive()) return;
  G.hot = [];
  G.say = {};
  G.busy = false;
}

/** NTP: cada equipo pregunta la hora a su servidor */
export function syncNow() {
  const S = G.S;
  gev.add('ntp-run');
  const order = ['noc', ...OTHERS].filter((id) => D(id).ntp);
  const res = order.map((id) => ({ id, r: ntpSrc(S, D(id)) }));
  log('run', order.length ? `NTP: ${res.filter((x) => x.r.ok).length} de ${order.length} equipos con servidor reciben la hora` : 'NTP: ningún equipo tiene servidor NTP', res.every((x) => x.r.ok) && order.length > 0);
  for (const x of res) if (!x.r.ok) gev.add('ntp-fail-' + x.id);
  return run(async (alive) => {
    let n = 0;
    if (!order.length) {
      beat('✕', 'Ningún equipo tiene configurado un <b>servidor NTP</b>: cada uno va con su reloj. Configúralo en la pestaña <b>Equipos</b>.');
      return;
    }
    for (const { id, r } of res) {
      if (!alive()) return;
      const d = D(id);
      const to = d.ntp === POOL_IP ? 'pool' : (devByIp(S, d.ntp)?.id ?? null);
      const where = to === 'pool' ? 'pool.ntp.org' : d.ntp;
      beat(++n, `<b>${nameOf(id)}</b> pregunta la hora a ${code(where)} (NTP, UDP 123). Manda su propia hora; el servidor contesta con la suya y calcula cuánto tarda el viaje.`);
      if (!to || (to !== 'pool' && to !== 'noc')) {
        await go([id, 'sw-core'], 'bad', `NTP → ${where}`, alive);
        G.mark = { [id]: 'bad' };
        G.say = { [id]: { k: 'bad', t: 'nadie contesta' } };
        beat('✕', `${nameOf(id)}: ${r.ok ? '' : r.why}.`);
        await wait(1200);
        G.say = {};
        continue;
      }
      const ids = route(id, to);
      if (to === 'pool' && id !== 'r-borde' && !S.fw.ntpOut) {
        await go(route(id, 'r-borde'), 'ntp', 'NTP ¿hora?', alive);
        G.mark = { 'r-borde': 'bad' };
        G.say = { 'r-borde': { k: 'bad', t: 'UDP 123: bloqueado' } };
        beat('✕', `El <b>firewall</b> del router de borde no deja salir NTP (UDP 123) hacia Internet. ${nameOf(id)} se queda sin hora.`);
        await wait(1500);
        G.say = {};
        G.mark = {};
        continue;
      }
      await go(ids, 'ntp', 'NTP ¿hora?', alive);
      if (!r.ok) {
        G.mark = { [to]: 'bad' };
        G.say = { [to]: { k: 'bad', t: /allow/.test(r.why) ? 'no atiende (sin allow)' : 'stratum 16: no sé la hora' } };
        beat('✕', `${nameOf(id)}: ${r.why}.`);
        await wait(1500);
        G.say = {};
        G.mark = {};
        continue;
      }
      await go(ids, 'pong', `hora, stratum ${r.st - 1}`, alive, true);
      const c = clockTxt(d);
      G.say = { [id]: { k: 'ok', t: `${c.t} (stratum ${r.st})` } };
      beat(n, `${nameOf(id)} ya está en hora: <b>stratum ${r.st}</b> (uno más que su servidor). ${id === 'noc' ? 'Ahora puede darle la hora al resto del campus.' : ''}`);
      await wait(900);
      G.say = {};
    }
    const bad = res.filter((x) => !x.r.ok);
    beat(bad.length ? '✕' : '✓', bad.length ? `Sin hora: ${bad.map((x) => `<b>${nameOf(x.id)}</b> (${x.r.ok ? '' : x.r.why})`).join('; ')}.` : 'Todos los que tienen servidor NTP están en hora. chrony vuelve a preguntar cada pocos minutos y va corrigiendo poco a poco.');
  });
}

/** pasa algo en un equipo: sus registros (y quizá un trap) viajan al NOC */
export function fireEv(ev: EvId) {
  const r = fire(G.S, ev);
  noteFire(ev, r);
  const info = EVENTS.find((e) => e.id === ev)!;
  const ok = r.out.filter((o) => o.fate === 'ok').length;
  log('run', `${info.label}: ${r.out.length} registro${r.out.length === 1 ? '' : 's'}, ${ok} llega${ok === 1 ? '' : 'n'} al NOC${r.traps.length ? `; trap ${r.traps.every((t) => t.ok) ? 'recibido' : 'perdido'}` : ''}`, ok > 0);
  return run(async (alive) => {
    let n = 0;
    const byDev = [...new Set(r.out.map((o) => o.dev))];
    for (const id of byDev) {
      if (!alive()) return;
      const mine = r.out.filter((o) => o.dev === id);
      const first = mine.find((o) => o.fate === 'ok' || o.fate === 'lost') ?? mine[0];
      const d = D(id);
      const sent = mine.filter((o) => o.fate === 'ok' || o.fate === 'lost');
      const filt = mine.filter((o) => o.fate === 'filtered');
      beat(++n, `<b>${nameOf(id)}</b> escribe ${mine.length} registro${mine.length === 1 ? '' : 's'} con <b>su</b> hora (${code(clockTxt(d).t)}). ${filt.length ? `${filt.length} se ${filt.length === 1 ? 'queda' : 'quedan'} en el equipo: ${filt[0].why}. ` : ''}${!sent.length && mine[0].fate === 'local' ? 'No los manda a ningún sitio: solo él los tiene.' : ''}`);
      if (!sent.length) {
        G.say = { [id]: { k: 'warn', t: mine[0].fate === 'local' ? 'se queda en el equipo' : 'filtrado por gravedad' } };
        await wait(1500);
        G.say = {};
        continue;
      }
      const L = first.line;
      const lab = `<${pri(L.fac, L.sev)}> ${SEV[L.sev]}`;
      if (first.fate === 'lost') {
        const tgt = devByIp(G.S, d.log.host)?.id;
        await go(tgt ? route(id, tgt) : [id, 'sw-core'], 'bad', lab, alive);
        G.mark = { [tgt ?? id]: 'bad' };
        beat('✕', `Se pierde: ${first.why}. Por UDP nadie avisa: el equipo cree que lo ha mandado.`);
        await wait(1400);
        G.mark = {};
        continue;
      }
      await go(route(id, 'noc'), 'syslog', lab, alive);
      G.say = { noc: { k: 'ok', t: `${sent.length} línea${sent.length === 1 ? '' : 's'} de ${d.sysName}` } };
      beat(n, `Llega${sent.length > 1 ? 'n' : ''} al NOC por ${d.log.tcp ? 'TCP' : 'UDP'} 514. El número entre ${code('< >')} es la <b>prioridad</b>: facility × 8 + gravedad (${L.fac} × 8 + ${L.sev} = ${pri(L.fac, L.sev)}).`);
      await wait(900);
      G.say = {};
    }
    for (const t of r.traps) {
      if (!alive()) return;
      beat(++n, `Además, el agente SNMP de <b>${nameOf(t.dev)}</b> manda un <b>trap</b> (UDP 162): ${code(t.text)}. No espera a que le pregunten.`);
      await go(route(t.dev, t.ok ? 'noc' : 'sw-core'), t.ok ? 'trap' : 'bad', 'trap ' + t.text.split(' ')[0], alive);
      if (t.ok) G.say = { noc: { k: 'bad', t: '¡alerta!' } };
      await wait(1000);
      G.say = {};
    }
    if (r.steps?.length) beat('✓', `El AP arrancó creyendo que era el <b>1 de enero de 2000</b> (no tiene pila en el reloj). NTP lo corrigió de golpe: ${fmtOff(r.steps.find((s) => s.id === 'ap')?.by ?? 0)}.`);
    else if (ok) beat('✓', `${ok} registro${ok === 1 ? '' : 's'} en el NOC. Míralo${ok === 1 ? '' : 's'} en la pestaña <b>Registros</b>.`);
    else beat('✕', 'Ningún registro ha llegado al NOC.');
  });
}

/** el NOC pregunta a todos por SNMP */
export function pollNow() {
  const res = pollAll(G.S, true);
  gev.add('poll');
  for (const x of res) gev.add(`poll-${x.p.ok ? 'ok' : 'fail'}-${x.id}`);
  if (res.every((x) => x.p.ok)) gev.add('poll-all-ok');
  log('run', `SNMP: contestan ${res.filter((x) => x.p.ok).length} de ${res.length}${res.some((x) => !x.p.ok) ? ` (${res.filter((x) => !x.p.ok).map((x) => nameOf(x.id)).join(', ')}: no)` : ''}`, res.every((x) => x.p.ok));
  return run(async (alive) => {
    let n = 0;
    for (const { id, p } of res) {
      if (!alive()) return;
      const c = G.S.srv.cred[id];
      beat(++n, `El NOC pregunta a <b>${nameOf(id)}</b> (SNMP, UDP 161): ${code('sysUpTime, ifTable, ifHCInOctets')}, ${c.ver === 'v2c' ? `con la community ${code(c.comm)} (viaja en claro)` : `como ${code(c.user)} con SNMPv3 (cifrado)`}.`);
      await go(route('noc', id), 'snmp', 'GetRequest', alive);
      if (!p.ok) {
        G.mark = { [id]: 'bad' };
        G.say = { [id]: { k: 'bad', t: 'Timeout' } };
        beat('✕', `${nameOf(id)} no contesta: ${p.why}.`);
        await wait(1300);
        G.say = {};
        G.mark = {};
        continue;
      }
      await go(route('noc', id), 'pong', 'Response', alive, true);
    }
    const bad = res.filter((x) => !x.p.ok);
    beat(bad.length ? '✕' : '✓', bad.length ? `No contestan: ${bad.map((x) => nameOf(x.id)).join(', ')}. Con SNMPv2c, una community mal escrita no da error: solo silencio.` : 'Todos contestan. Los datos están en la pestaña <b>Monitoreo</b>.');
  });
}
export { IDS, NOC_IP };
