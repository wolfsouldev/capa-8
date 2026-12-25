// Animaciones del laboratorio de IPv6: las preguntas de NDP, los RA, y los paquetes de punta a punta.
import { move, wait, UI } from '../shell/ui.svelte';
import { G, gev, log, pos, nameOf, edit } from './store.svelte';
import { trip, browse, connect, ndpFor, dstOf, host, hv, HOSTS, ISP, lookup, rasOn, sh, TUN, type Browse, type Frame, type Res, type Trip, type V6, type What } from '../../engine/v6';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-v6') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const code = (s: string) => `<code>${esc(s)}</code>`;
type P = { x: number; y: number };
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-13" y="-9" width="26" height="18" rx="4"/><path d="M-11 -7 L0 2 L11 -7" fill="none" stroke-width="1.8"/>${label ? `<g class="lb"><rect x="${-w / 2}" y="-32" width="${w}" height="20" rx="10"/><text y="-18" text-anchor="middle">${esc(label)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
/** apuntar el resultado cuando la animación llega al final, y no antes */
let fin: (() => void) | null = null;
const beat = (n: number | string, t: string) => {
  if (typeof n === 'string') fin?.(), (fin = null);
  G.capN = String(n);
  G.cap = t;
};
export const half = (id: string): [number, number] => (id === 'r1' ? [72, 38] : id === 'isp' ? [68, 30] : id === 'sw1' ? [42, 20] : [146, 38]);
export function edge(id: string, to: P): P {
  const p = pos(id);
  const [hw, hh] = half(id);
  const dx = to.x - p.x,
    dy = to.y - p.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
const inSw = (id: string) => id === 'intruso' || host(id)?.seg === 'g0';
export function leg(a: string, b: string): P[] {
  if ((inSw(a) && (b === 'r1' || inSw(b))) || (a === 'r1' && inSw(b))) return [edge(a, pos('sw1')), pos('sw1'), edge(b, pos('sw1'))];
  return [edge(a, pos(b)), edge(b, pos(a))];
}
async function go(a: string, b: string, k: string, label: string, ok: () => boolean, ms = 640) {
  const g = env(k, label);
  await move(g, leg(a, b), ms, ok);
  g.remove();
}
async function drop(id: string, ok: () => boolean) {
  const p = pos(id);
  const g = env('lost', 'tirado');
  await move(g, [{ x: p.x, y: p.y + 24 }, { x: p.x, y: p.y + 80 }], 700, ok);
  g.remove();
}
async function run(f: (ok: () => boolean) => Promise<void>) {
  cancel();
  const my = tok;
  const ok = () => my === tok;
  G.mark = {};
  if (UI.view !== 'lab') return;
  G.busy = true;
  await f(ok);
  if (!ok()) return;
  G.say = {};
  G.busy = false;
}
export const RES: Record<Res, string> = { ok: 'llega y vuelve', noaddr: 'sin dirección', nogw: 'sin puerta de enlace', nohost: 'no contesta nadie', norouting: 'R1 no reenvía IPv6', noroute: 'R1 no tiene ruta', badnh: 'siguiente salto malo', noback: 'sin camino de vuelta', acl: 'lo tira el filtro', nd: 'el filtro tira a NDP', ptb: 'se queda a medias', refused: 'puerto cerrado', mitm: 'pasa por el intruso' };
export const WHAT: Record<What, string> = { ping: 'ping', web: 'https', ssh: 'ssh' };

/** una prueba por dirección */
export function test(from: string, to: string, what: What): Trip | null {
  const dst = dstOf(G.S, to);
  if (from === to) return null;
  if (!dst) {
    const n = nameOf(to);
    const why = `${n} no tiene todavía dirección IPv6 a la que llamar. ${host(to) ? (hv(G.S, to).why[0] ?? '') : 'Ponle una a R1.'}`;
    gev.add('test-nodst');
    log('run', `${nameOf(from)} → ${n}: sin dirección de destino.`, false);
    beat('!', why);
    return trip(G.S, from, '2001:db8:34::dead', what);
  }
  const { t, fr } = edit((N) => {
    const t = trip(N, from, dst, what, true);
    return { t, fr: ndpFor(N, t) };
  });
  const key = t.to ?? to;
  for (const e of ['test', `t-${from}-${key}-${what}`, `t-${from}-${key}-${what}-${t.res}`, `res-${t.res}`]) gev.add(e);
  if (t.ok) gev.add(`ok-${from}-${key}`), gev.add(`ok-${from}-${key}-${what}`);
  if (t.ok && t.dst.startsWith('fe80')) gev.add('ll-ok');
  G.last = null;
  fin = () => {
    G.last = { t };
    log('run', `${nameOf(from)} → ${nameOf(key)} (${WHAT[what]}): ${RES[t.res]}.`, t.ok);
  };
  void run((ok) => anim(t, fr, ok));
  return t;
}
/** lo que se dice en el cable, trama a trama */
async function frames(fr: Frame[], ok: () => boolean, n0 = 1) {
  let n = n0;
  for (const f of fr) {
    if (!ok()) return n;
    const all = HOSTS.filter((h) => h.seg === f.seg).map((h) => h.id);
    const own = [...all, 'r1'].find((id) => id !== f.by && f.f.some(([k, v]) => k === 'Pregunta por' && (id === 'r1' ? G.S.I.some((i) => i.id === f.seg && (i.addrs.some((a) => a.ip === v) || i.ll === v)) : hv(G.S, id).ll === v || hv(G.S, id).addrs.some((a) => a.ip === v))));
    const to = f.type === 'RA' ? all : f.type === 'RS' ? ['r1'] : f.type === 'DAD' ? [...all.filter((x) => x !== f.by), 'r1'] : f.type === 'NS' ? [own ?? 'r1'] : [fr.find((x) => x.type === 'NS' && x.f[1][1] === f.src)?.by ?? 'r1'];
    beat(n++, f.type === 'DAD' ? `${nameOf(f.by)} se ha hecho la dirección ${code(f.f[1][1])}. Antes de usarla pregunta si <b>ya la tiene alguien</b> (DAD). Silencio: se la queda.` : f.type === 'RS' ? `${nameOf(f.by)} llama a todos los routers (${code('ff02::2')}): <b>¿hay alguien que reparta prefijo?</b> Es un Router Solicitation.` : f.type === 'RA' ? `${nameOf(f.by)} contesta a todos (${code('ff02::1')}) con un <b>Router Advertisement</b>: «${esc(f.say)}».` : f.type === 'NS' ? `${nameOf(f.by)} busca una MAC. Pregunta <b>solo al grupo</b> ${code(f.dst)}, no a todo el cable: «${esc(f.say)}»` : `${nameOf(f.by)} contesta directamente: «${esc(f.say)}».`);
    await Promise.all(to.map((x) => go(f.by, x, f.type === 'RA' || f.type === 'NA' ? 'ok' : 'req', f.type === 'DAD' ? 'NS' : f.type, ok, 900)));
    await wait(450);
  }
  return n;
}
async function anim(t: Trip, fr: Frame[], ok: () => boolean) {
  const lab = WHAT[t.what];
  if (t.go.path.length < 2) {
    G.mark = { [t.from]: 'bad' };
    beat('!', t.why);
    return wait(1700);
  }
  let n = await frames(fr, ok);
  const p = t.go.path;
  for (let k = 0; k < p.length - 1 && ok(); k++) {
    await go(p[k], p[k + 1], 'req', lab, ok);
    if (!ok()) return;
    if (p[k + 1] === 'r1' && k + 1 < p.length - 1) {
      const r = lookup(G.S, t.dst);
      if (r) {
        G.say = { r1: { t: `${r.code} ${r.dst}/${r.len}`, k: 'ok' } };
        beat(n++, `R1 busca ${code(t.dst)}: la ruta más concreta es ${code(`${r.dst}/${r.len}`)}, por ${sh(r.dev)}. Lo reenvía <b>sin tocar las direcciones</b>.`);
        await wait(700);
        G.say = {};
      }
    }
  }
  if (!ok()) return;
  const end = p.at(-1)!;
  if (!t.back) {
    G.mark = { [t.from]: 'bad', [end]: 'bad' };
    beat('!', t.why);
    await drop(end, ok);
    return wait(1500);
  }
  G.mark = { [end]: 'ok' };
  const b = t.back.path;
  for (let k = 0; k < b.length - 1 && ok(); k++) await go(b[k], b[k + 1], 'ok', t.what === 'ping' ? 'respuesta' : t.res === 'refused' ? 'cerrado' : 'SYN-ACK', ok, 460);
  if (!ok()) return;
  if (t.big && t.ptb) {
    beat(n++, `Conecta. Ahora ${nameOf(end)} manda la página en paquetes de 1500, y el proveedor tiene un tramo de ${TUN}. En IPv6 los routers <b>no trocean</b>: avisan al que envía.`);
    await go(end, 'r1', 'req', '1500 bytes', ok, 520);
    await go('r1', 'isp', 'req', '1500 bytes', ok, 520);
    if (!ok()) return;
    G.say = { isp: { t: `no cabe: ${TUN}`, k: 'bad' } };
    await wait(700);
    const q = t.ptb.path;
    for (let k = 0; k < q.length - 1 && ok(); k++) await go(q[k], q[k + 1], 'bad', 'Packet Too Big', ok, 760);
    if (!ok()) return;
    if (t.ok) {
      for (const [x, y] of [[end, 'r1'], ['r1', 'isp'], ['isp', 'casa']]) await go(x, y, 'ok', `${TUN} bytes`, ok, 460);
    } else await drop('r1', ok);
  } else if (!t.ok && t.res !== 'refused') await drop(b.at(-1)!, ok);
  if (!ok()) return;
  G.say = {};
  G.mark = { [end]: t.ok ? 'ok' : 'warn', [t.from]: t.ok ? 'ok' : 'bad' };
  beat(t.ok ? '✓' : '!', t.why);
  await wait(1200);
}

/** abrir una web por su nombre, como un navegador */
export function open(from: string, name: string): Browse {
  const { b, fr } = edit((N) => {
    const b = browse(N, from, name, true);
    return { b, fr: b.t6 ? ndpFor(N, b.t6) : [] };
  });
  for (const e of ['open', `open-${name}-${b.via ?? 'no'}`, `open-${from}-${name}-${b.via ?? 'no'}`, ...(b.slow ? ['open-slow'] : []), ...(b.evil ? ['open-evil'] : [])]) gev.add(e);
  G.last = null;
  fin = null;
  const end = () => {
    G.last = { b };
    log('run', `${nameOf(from)} abre ${name}: ${b.ok ? `entra por IP${b.via}${b.slow ? ', después de fallar por IPv6' : ''}` : 'no entra'}.`, b.ok);
  };
  void run(async (ok) => {
    beat(1, b.dns ? `${nameOf(from)} pregunta por ${code(name)}. El DNS contesta por IP${b.dns}${name === 'viejo.example' ? ': tiene A, pero no AAAA.' : ': tiene A (IPv4) y AAAA (IPv6).'}` : b.why);
    if (!b.dns) {
      G.mark = { [from]: 'bad' };
      end();
      return wait(1800);
    }
    await wait(1000);
    if (!ok()) return;
    if (b.t6) await anim(b.t6, fr, ok);
    if (!ok()) return;
    G.say = {};
    if (b.via === 'v4') {
      const to = name === 'moodle.umcc.cu' ? 'moodle' : 'web';
      G.mark = {};
      const p = [from, 'r1', ...(to === 'moodle' ? [] : ['isp']), to];
      for (let k = 0; k < p.length - 1 && ok(); k++) await go(p[k], p[k + 1], 'v4', 'IPv4', ok, 420);
      if (!ok()) return;
      G.mark = { [from]: 'ok', [to]: 'ok' };
    } else if (!b.ok) G.mark = { [from]: 'bad' };
    end();
    beat(b.ok ? '✓' : '!', b.why);
    await wait(1200);
  });
  return b;
}
/** desenchufar y volver a enchufar un equipo */
export function plug(id: string) {
  const { fr, ip, why } = edit((N) => {
    const fr = connect(N, id);
    const v = hv(N, id);
    return { fr, ip: v.addrs.map((a) => a.ip), why: v.why[0] };
  });
  gev.add('plug');
  gev.add('plug-' + id);
  gev.add(`plug-${id}-${ip.length ? 'ok' : 'no'}`);
  G.last = null;
  fin = () => log('run', `${nameOf(id)}, recién enchufado: ${ip.length ? ip[0] : 'solo consigue su fe80::'}.`, ip.length > 0);
  void run(async (ok) => {
    await frames(fr, ok);
    if (!ok()) return;
    const v = hv(G.S, id);
    const evil = v.gw?.by === 'intruso';
    G.mark = { [id]: ip.length && !evil ? 'ok' : 'bad' };
    beat(ip.length && !evil ? '✓' : '!', evil ? `${nameOf(id)} ha oído a <b>dos routers</b> y ha hecho caso al que se anuncia con más preferencia: su puerta de enlace es ${code(v.gw!.ip)}, la del portátil de la toma libre. Todo lo que mande <b>pasará por él</b>.` : ip.length ? `${nameOf(id)} ya tiene ${ip.length > 1 ? `${ip.length} direcciones globales` : code(ip[0])} y puerta de enlace, ${code(v.gw?.ip ?? '-')}. Nadie ha llevado la cuenta: <b>se la ha hecho ${v.addrs[0].src === 'dhcp' ? 'con DHCPv6' : 'él solo'}</b>.` : `Solo se queda con su dirección de enlace local, ${code(v.ll)}. ${why ?? ''}`);
    await wait(1500);
  });
}
export const rogueOn = (N: V6) => rasOn(N, 'g0').some((r) => r.by === 'intruso');
export { ISP };
