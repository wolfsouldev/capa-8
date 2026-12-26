// Animaciones del laboratorio de Wi-Fi: entrar en la red, mandar algo, medir y pasear.
import { move, wait, UI } from '../shell/ui.svelte';
import { G, gev, log, pos, nameOf, edit } from './store.svelte';
import { ap, crowd, rad, APNAME, CLI, SECN, WALK, bandName, cli, kick, link, reach, recData, record, speed, ssid, vname, walk, type CliId, type Code, type Dst, type Frame, type Link, type Reach } from '../../engine/wlan';
import { qual, roomOf, type P } from '../../engine/rf';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-wifi') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  G.ghost = null;
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const code = (s: string | number) => `<code>${esc(String(s))}</code>`;
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-14" y="-10" width="28" height="20" rx="4"/>${k === 'enc' ? '<rect class="lk" x="-5" y="-2" width="10" height="8" rx="1.5"/><path class="lk" d="M-3 -2v-2a3 3 0 0 1 6 0v2" fill="none" stroke-width="1.8"/>' : '<path d="M-12 -8 L0 2 L12 -8" fill="none" stroke-width="1.8"/>'}${label ? `<g class="lb"><rect x="${-w / 2}" y="-34" width="${w}" height="20" rx="10"/><text y="-20" text-anchor="middle">${esc(label)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
async function hop(ids: string[], k: string, label: string, ok: () => boolean, ms = 480) {
  for (let i = 1; i < ids.length; i++) {
    if (!ok()) return;
    const g = env(k, label);
    await move(g, [pos(ids[i - 1]), pos(ids[i])] as P[], ms, ok);
    g.remove();
  }
}
async function drop(id: string, ok: () => boolean) {
  const p = pos(id);
  const g = env('lost', 'tirado');
  await move(g, [{ x: p.x, y: p.y - 6 }, { x: p.x, y: p.y + 44 }], 700, ok);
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
const plain = (s: string) => s.replace(/<[^>]+>/g, '');
export const RES: Record<Code, string> = { ok: 'conectado', none: 'sin red', nossid: 'esa red no existe', far: 'sin señal', up: 'el AP no le oye', band: 'no tiene esa banda', sec: 'demasiado antiguo', key: 'clave incorrecta', mgmt: 'el AP no llega a RADIUS', radmute: 'RADIUS no contesta', reject: 'RADIUS dice que no', evil: 'en manos del intruso', dhcp: 'sin dirección IP' };
export const TONE_OF = (l: Link): 'ok' | 'bad' | 'off' | 'warn' => (l.code === 'ok' ? (l.near!.down < -75 ? 'warn' : 'ok') : l.code === 'none' ? 'off' : 'bad');

export function connect(id: CliId): Link {
  const l = edit((N) => record(N, id));
  for (const e of ['con', `con-${id}`, `con-${id}-${l.code}`, `res-${l.code}`, ...(l.sub ? [`sub-${l.sub}`] : []), ...(l.dodged ? ['dodged'] : [])]) gev.add(e);
  G.last = null;
  const fin = () => {
    G.last = { t: `${CLI[id].short}: ${RES[l.code]}`, ok: l.code === 'ok' };
    log('run', `${CLI[id].short} entra en ${cli(G.S, id).ssid || 'ninguna red'}: ${RES[l.code]}.`, l.code === 'ok');
  };
  if (UI.view !== 'lab') fin();
  void run((ok) => animJoin(id, l, fin, ok));
  return l;
}
async function animJoin(id: CliId, l: Link, fin: () => void, ok: () => boolean) {
  const me = cli(G.S, id);
  const nm = CLI[id].short;
  const end = async (at?: string) => {
    if (!ok()) return;
    G.mark = { [id]: l.code === 'ok' ? 'ok' : 'bad', ...(at && at !== id ? { [at]: l.code === 'ok' ? 'ok' : 'bad' } : {}) };
    fin();
    beat(l.code === 'ok' ? '✓' : '!', l.why + (l.dodged ? ' Y ha <b>rechazado al intruso</b>: su certificado no era el bueno.' : ''));
    if (at && l.code !== 'ok' && at !== id) await drop(at, ok);
    await wait(1200);
  };
  const A = l.code === 'evil' ? 'evil' : l.near?.ap;
  if (!A) return end();
  let n = 1;
  beat(n++, `${APNAME[A]} anuncia ${code(me.ssid)} varias veces por segundo. ${nm} lo oye a <b>${l.code === 'evil' ? 'buena señal' : `${l.near!.down} dBm`}</b> y pide entrar.`);
  await hop([A, id], 'mg', me.ssid, ok, 520);
  await hop([id, A], 'mg', '¿puedo?', ok, 520);
  if (l.code === 'up' || l.code === 'sec') return end(A);
  const sec = l.s?.sec ?? 'open';
  if (l.code === 'evil') {
    if (sec === 'ent') {
      beat(n++, 'El intruso enseña un certificado falso. El aparato no lo comprueba y manda usuario y contraseña.');
      await hop([id, A], 'gre', 'mi contraseña', ok, 620);
    }
    return end(A);
  }
  if (sec === 'ent') {
    beat(n++, `${APNAME[A]} no decide. Le pasa la pregunta a <b>RADIUS</b>: ¿vale ${code(me.user || '(vacío)')}?`);
    await hop([id, A, 'sw1'], 'enc', me.user, ok, 460);
    if (l.code === 'mgmt') return end('sw1');
    await hop(['sw1', 'radius'], 'enc', me.user, ok, 460);
    if (l.code === 'radmute') return end('radius');
    if (!ok()) return;
    G.say = { radius: l.code === 'reject' ? { t: 'no', k: 'bad' } : { t: `sí, VLAN ${l.vlan}`, k: 'ok' } };
    await wait(700);
    await hop(['radius', 'sw1', A], l.code === 'reject' ? 'gre' : 'enc', l.code === 'reject' ? 'no' : `sí, VLAN ${l.vlan}`, ok, 420);
    G.say = {};
    if (l.code === 'reject') return end(id);
  } else if (sec !== 'open') {
    beat(n++, `${nm} demuestra que sabe la clave, <b>sin decirla</b>, y los dos sacan de ahí una clave nueva solo para esta conexión.`);
    await hop([A, id], 'mg', 'número al azar', ok, 420);
    await hop([id, A], 'mg', 'prueba', ok, 420);
    if (l.code === 'key') return end(A);
  }
  if (!ok()) return;
  beat(n++, `Ya está dentro. Ahora pide una dirección IP. ${APNAME[A]} mete lo suyo en la <b>VLAN ${l.vlan}</b> y lo manda por el cable.`);
  await hop([id, A], sec === 'open' ? 'req' : 'enc', 'DHCP', ok, 420);
  await hop([A, 'sw1'], 'req', `VLAN ${l.vlan}`, ok, 520);
  if (l.code === 'dhcp') return end('sw1');
  await hop(['sw1', A, id], 'ans', l.ip!, ok, 420);
  return end(A);
}
export function test(id: CliId, dst: Dst, what: 'ping' | 'http'): Reach | null {
  if (id === dst) return null;
  const r = edit((N) => recData(N, id, what, dst));
  for (const e of ['test', `t-${id}-${dst}-${what}`, `t-${id}-${dst}-${r.code}`, ...(r.ok ? [`ok-${id}-${dst}`, `ok-${id}-${dst}-${what}`] : [])]) gev.add(e);
  G.last = null;
  const good = r.ok && r.code !== 'evil';
  const RC = { ok: 'llega', nolink: 'no está conectado', fw: 'lo para el cortafuegos', iso: 'aislados', nodst: 'el otro no está', evil: 'pasa por el intruso' };
  const fin = () => {
    G.last = { t: RC[r.code], ok: good };
    log('run', `${CLI[id].short} → ${dst in CLI ? CLI[dst as CliId].short : nameOf(dst)} (${what === 'http' ? 'web' : 'ping'}): ${RC[r.code]}.`, good);
  };
  if (UI.view !== 'lab') fin();
  void run(async (ok) => {
    const A = r.code === 'evil' ? 'evil' : r.l.near?.ap;
    const sec = r.l.s?.sec;
    const end = async (at: string) => {
      if (!ok()) return;
      G.mark = { [id]: good ? 'ok' : 'bad', ...(at !== id ? { [at]: good ? 'ok' : 'bad' } : {}) };
      fin();
      beat(good ? '✓' : '!', r.why);
      if (!r.ok && at !== id) await drop(at, ok);
      await wait(1100);
    };
    if (r.code === 'nolink' || r.code === 'nodst' || !A) return end(id);
    const lab = what === 'http' ? 'web' : 'ping';
    beat(1, r.code === 'evil' ? 'Todo sale por el AP del intruso, que lo reenvía para que no se note.' : sec === 'open' ? 'Por el aire va <b>sin cifrar</b>: lo oye cualquiera que esté cerca.' : `Por el aire va cifrado. En el AP se descifra y sigue por el cable, en la <b>VLAN ${r.l.vlan}</b>.`);
    await hop([id, A], sec === 'open' || r.code === 'evil' ? 'gre' : 'enc', lab, ok, 560);
    if (r.code === 'evil') return end('evil');
    if (r.code === 'iso') return end(A);
    await hop([A, 'sw1'], 'req', `VLAN ${r.l.vlan}`, ok, 520);
    const same = dst in CLI && link(G.S, dst).vlan === r.l.vlan;
    if (!same) await hop(['sw1', 'r1'], 'req', lab, ok, 440);
    if (!r.ok) return end('r1');
    const to = dst === 'web' ? 'r1' : dst === 'gest' ? 'ap1' : dst;
    if (dst in CLI) await hop([...(same ? [] : ['r1']), 'sw1', link(G.S, dst).near!.ap, dst], 'req', lab, ok, 400);
    else if (dst !== 'web') await hop(['r1', 'sw1', to], 'req', lab, ok, 400);
    if (!ok()) return;
    G.mark = { [to]: 'ok' };
    await hop([...(dst === 'web' ? ['r1'] : [to]), 'sw1', A, id], 'ans', 'respuesta', ok, 340);
    return end(to);
  });
  return r;
}
export function measure(id: CliId) {
  const l = link(G.S, id);
  const s = speed(G.S, id);
  gev.add('spd');
  gev.add('spd-' + id);
  if (s) gev.add('spd-ok-' + id);
  if (l.code !== 'ok') gev.add(`spd-${id}-${l.code}`);
  if (l.near) {
    const rm = roomOf(cli(G.S, id))?.id;
    const r = rad(ap(G.S, l.near.ap), l.near.band);
    const cw = crowd(G.S, l.near.ap, l.near.band);
    for (const e of [`spd-${id}-${rm}`, `spd-${id}-${rm}-${l.near.ap}`, `spd-${id}-${l.near.band}`]) gev.add(e);
    if (r.tx >= 23) gev.add('spd-loud');
    if (s && !cw.same.length && !cw.over.length) gev.add('spd-clean-' + id);
  }
  const why = !s ? l.why : `<b>${s.mbps} Mbps</b> de verdad. ${APNAME[l.near!.ap]} le llega con señal ${qual(l.near!.down)} (${l.near!.down} dBm, ${bandName(l.near!.band)})${s.turn < 1 ? `, pero comparte el canal y solo habla <b>1 de cada ${Math.round(1 / s.turn)}</b> turnos` : ''}${s.peers ? `${s.turn < 1 ? ', y' : ', y'} se reparte ese AP con ${s.peers} ${s.peers === 1 ? 'aparato' : 'aparatos'} más` : ''}.`;
  const fin = () => {
    G.last = { t: s ? `${s.mbps} Mbps` : RES[l.code], ok: !!s && s.mbps >= 50 };
    log('run', `Velocidad de ${CLI[id].short}: ${s ? `${s.mbps} Mbps (${APNAME[l.near!.ap]}, ${bandName(l.near!.band)})` : plain(RES[l.code])}.`, !!s && s.mbps >= 50);
  };
  G.last = null;
  if (UI.view !== 'lab') fin();
  void run(async (ok) => {
    if (s) {
      beat(1, 'Descarga un fichero de Moodle para medir.');
      const slow = Math.min(900, Math.max(150, 26000 / s.mbps));
      for (let i = 0; i < 4 && ok(); i++) await hop([l.near!.ap, id], 'ans', i ? '' : 'datos', ok, slow);
    }
    if (!ok()) return;
    G.mark = { [id]: s && s.mbps >= 50 ? 'ok' : s ? 'warn' : 'bad' };
    fin();
    beat(s ? (s.mbps >= 50 ? '✓' : '!') : '!', why);
    await wait(700);
  });
}
/** el paseo por el pasillo con una llamada en marcha */
export function stroll(id: CliId) {
  const w = walk(G.S, id);
  const fine = w.lost + w.bad === 0 && w.steps[0].near !== null;
  const up = link(G.S, id).code;
  G.last = null;
  const why = up !== 'ok' && up !== 'far' && up !== 'up' ? link(G.S, id).why : fine ? `Llamada sin cortes. Ha cambiado de AP ${w.roams} ${w.roams === 1 ? 'vez' : 'veces'}, y cada cambio ha durado <b>${w.gap} ms</b>${w.gap > 150 ? ': se ha oído un hueco' : ': no se nota'}.` : `La llamada se corta: ${w.lost ? `ha estado <b>${w.lost} de ${w.steps.length}</b> tramos sin red` : `${w.bad} tramos con mala señal`}.`;
  const fin = () => {
    const good = fine && w.gap <= 150 && up === 'ok';
    for (const e of ['walk', 'walk-' + id, good ? 'walk-ok' : fine ? 'walk-gap' : 'walk-cut']) gev.add(e);
    G.last = { t: good ? 'Paseo sin cortes' : fine ? 'Paseo con huecos' : 'la llamada se corta', ok: good };
    log('run', `Paseo de ${CLI[id].short}: ${good ? 'sin cortes' : fine ? `huecos de ${w.gap} ms` : 'se corta'}.`, good);
  };
  if (UI.view !== 'lab') fin();
  void run(async (ok) => {
    beat(1, `${CLI[id].short} va de la biblioteca a secretaría hablando por teléfono. Mira a qué AP se agarra.`);
    let was = '';
    for (const [i, s] of w.steps.entries()) {
      if (!ok()) return;
      G.ghost = { id, x: s.x, y: s.y, near: s.near, lost: !!s.lost };
      const now = s.lost || !s.near ? 'x' : s.near.ap;
      if (now !== was) {
        const rm = roomOf(s)?.t.toLowerCase() ?? '';
        G.say = { [id]: now === 'x' ? { t: 'sin red', k: 'bad' } : { t: `${APNAME[now]}${s.roam ? `, ${s.roam} ms` : ''}`, k: s.roam && s.roam > 150 ? 'warn' : 'ok' } };
        if (i) beat(now === 'x' ? '!' : 2, now === 'x' ? `En ${rm}, sin red. Aquí no llega nadie con fuerza.` : s.roam ? `Salta a <b>${APNAME[now]}</b>: ${s.roam} ms sin hablar.` : `Otra vez con ${APNAME[now]}.`);
        was = now;
        await wait(i ? 520 : 200);
      }
      await wait(78);
    }
    if (!ok()) return;
    G.ghost = null;
    G.say = {};
    G.mark = { [id]: fine ? (w.gap > 150 ? 'warn' : 'ok') : 'bad' };
    fin();
    beat(fine && w.gap <= 150 ? '✓' : '!', why);
    await wait(900);
  });
}
export function boot(id: CliId) {
  const r = edit((N) => {
    const x = kick(N, id);
    if (x.ok) record(N, id);
    return x;
  });
  gev.add('kick');
  gev.add(r.ok ? 'kick-ok' : 'kick-no');
  log('run', `Desconexión falsa a ${CLI[id].short}: ${r.ok ? 'ha colado' : 'no cuela'}.`, !r.ok);
  return r;
}
export const kindFr = (f: Frame) => (f.ap === 'evil' && f.k !== 'mgmt' ? 'evil' : f.k);
export { reach, vname, WALK, SECN, ssid };
