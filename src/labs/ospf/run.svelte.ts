// Animaciones del laboratorio de OSPF: el paquete salta de router en router según la tabla de cada uno,
// los hello van y vienen, y al cortar un cable las LSA inundan la red y cada router recalcula.
import { move, wait, UI } from '../shell/ui.svelte';
import { G, K, gev, log, pos, nameOf, edit, cableName, ENDS, mid } from './store.svelte';
import { trip, host, HOSTS, lookup, cutLeg, linkState, nbrs, rt, solve, longIf, type Trip, type ONet } from '../../engine/ospf';

let tok = 0;
const NS = 'http://www.w3.org/2000/svg';
const layer = () => document.getElementById('pk-ospf') as SVGGElement | null;
export function cancel() {
  tok++;
  G.busy = false;
  G.say = {};
  const l = layer();
  if (l) l.innerHTML = '';
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const code = (s: string) => `<code>${esc(s)}</code>`;
function env(k: string, label: string) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt ' + k);
  const w = label.length * 6.6 + 18;
  g.innerHTML = `<rect class="bd" x="-13" y="-9" width="26" height="18" rx="4"/><path d="M-11 -7 L0 2 L11 -7" fill="none" stroke-width="1.8"/>${label ? `<g class="lb"><rect x="${-w / 2}" y="-32" width="${w}" height="20" rx="10"/><text y="-18" text-anchor="middle">${esc(label)}</text></g>` : ''}`;
  layer()?.appendChild(g);
  return g;
}
const beat = (n: number | string, t: string) => {
  G.capN = String(n);
  G.cap = t;
};
type P = { x: number; y: number };
export const half = (id: string): [number, number] => (id === 'sw' ? [30, 15] : id.startsWith('r') ? [78, 36] : [92, 28]);
export function edge(id: string, to: P): P {
  const p = pos(id);
  const [hw, hh] = half(id);
  const dx = to.x - p.x,
    dy = to.y - p.y;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
const T = ['r1', 'r4', 'r5'];
/** el dibujo del camino entre dos nodos: entre los de la troncal se pasa por el switch */
export function leg(a: string, b: string): P[] {
  if (T.includes(a) && T.includes(b)) return [edge(a, pos('sw')), pos('sw'), edge(b, pos('sw'))];
  return [edge(a, pos(b)), edge(b, pos(a))];
}
async function go(a: string, b: string, k: string, label: string, ok: () => boolean, ms = 620) {
  const g = env(k, label);
  await move(g, leg(a, b), ms, ok);
  g.remove();
}
async function drop(id: string, ok: () => boolean) {
  const p = pos(id);
  const g = env('lost', 'tirado');
  await move(g, [{ x: p.x, y: p.y + 20 }, { x: p.x, y: p.y + 72 }], 700, ok);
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
export const RES: Record<Trip['res'], string> = { ok: 'llega y vuelve', noroute: 'sin ruta', nohost: 'no contesta nadie', null: 'tirado (Null0)', loop: 'un bucle', hijack: '¡contesta el intruso!', down: 'su puerta de enlace está caída', back: 'llega, pero no vuelve' };

/** un ping desde un equipo o un router */
export function test(from: string, to: string): Trip | null {
  const ip = host(to)?.ip ?? to;
  if (host(from)?.ip === ip) return null;
  const t = trip(K(), from, ip);
  const key = HOSTS.find((h) => h.ip === ip)?.id ?? ip;
  for (const e of ['test', `test-${from}-${key}`, `test-${from}-${key}-${t.res}`, `res-${t.res}`]) gev.add(e);
  if (t.ok) gev.add(`reach-${from}-${key}`), gev.add(`path-${from}-${key}-${t.go.path.join('-')}`);
  G.last = { t, to: key };
  log('run', `${nameOf(from)} → ${nameOf(key)}: ${RES[t.res] + (RES[t.res].endsWith('!') ? '' : '.')}${t.go.path.length ? ` ${t.go.path.slice(0, 6).map(nameOf).join(' → ')}${t.go.path.length > 6 ? ' …' : ''}.` : ''}`, t.ok);
  void run((ok) => anim(t, from, key, ok));
  return t;
}
async function anim(t: Trip, from: string, to: string, ok: () => boolean) {
  const inn = !!host(from);
  const k = K();
  beat(1, `${nameOf(from)} manda un ping a ${code(t.dst)}. En cada router, manda su propia <b>tabla de rutas</b>.`);
  if (!t.go.path.length) {
    G.mark = { [from]: 'bad' };
    beat(2, t.why);
    return wait(1600);
  }
  if (inn) await go(from, t.go.path[0], 'req', 'ping', ok);
  const list = t.go.path.slice(0, 7);
  for (let n = 0; n < list.length; n++) {
    if (!ok()) return;
    const id = list[n];
    const e = lookup(k, id, t.dst);
    const h = e?.nh[0];
    const last = n === t.go.path.length - 1;
    const local = last && (t.go.end === 'hijack' || (t.go.end === 'ok' && !HOSTS.some((x) => x.ip === t.dst)));
    G.say = { [id]: local ? { t: 'es mía', k: t.go.end === 'hijack' ? 'bad' : 'ok' } : e ? { t: `${e.code} ${e.dst}/${e.prefix}${e.code.startsWith('O') ? `, coste ${e.metric}` : ''}`, k: h?.dev === 'Null0' ? 'bad' : 'ok' } : { t: 'sin ruta', k: 'bad' } };
    if (e && !local) beat(n + 2, `${nameOf(id)}: la ruta más concreta para ${code(t.dst)} es ${code(`${e.dst}/${e.prefix}`)}${e.code === 'C' ? ', conectada' : `, ${e.code[0] === 'O' ? 'aprendida por OSPF' : 'estática'}, por ${longIf(h!.dev) || h!.via}`}.${e.nh.length > 1 ? ' Hay dos caminos iguales: se reparten.' : ''}`);
    await wait(650);
    if (!ok()) return;
    if (n < list.length - 1) await go(id, list[n + 1], 'req', 'ping', ok);
  }
  if (!ok()) return;
  const end = t.go.at;
  if (t.res === 'hijack' || !['ok', 'back'].includes(t.res)) {
    G.mark = { [from]: 'bad', [end]: 'bad' };
    beat('!', t.why);
    if (t.res !== 'hijack') await drop(end, ok);
    return wait(1500);
  }
  const th = host(to);
  if (th) await go(end, to, 'req', 'ping', ok);
  if (!ok()) return;
  G.say = {};
  G.mark = { [th ? to : end]: 'ok' };
  if (th) await go(to, end, t.ok ? 'ok' : 'bad', 'respuesta', ok);
  const back = (t.back?.path ?? []).slice(0, 7);
  for (let n = 0; n < back.length - 1 && ok(); n++) await go(back[n], back[n + 1], 'ok', 'respuesta', ok, 420);
  if (!ok()) return;
  if (!t.ok) {
    G.mark = { [from]: 'bad' };
    beat('!', t.why);
    await drop(t.back!.at, ok);
    return wait(1200);
  }
  if (inn) await go(back.at(-1)!, from, 'ok', 'respuesta', ok, 420);
  if (!ok()) return;
  G.mark = { ...G.mark, [from]: 'ok' };
  beat('✓', t.why);
  await wait(1100);
}

/** parejas de routers con cable entre ellos */
export const PAIRS: [string, string, string][] = [['r1', 'r2', 'a'], ['r1', 'r3', 'b'], ['r2', 'r3', 'c'], ['r5', 'r6', 'd'], ['r1', 'r4', 't'], ['r1', 'r5', 't'], ['r4', 'r5', 't']];
export function hellos() {
  gev.add('see-hello');
  const N = K().N;
  const st = PAIRS.map(([a, b, s]) => ({ a, b, s, ...linkState(N, a, b, s) }));
  void run(async (ok) => {
    const live = st.filter((l) => l.st !== 'down');
    const can = (id: string) => !!rt(N, id).p;
    beat(1, `Cada router con OSPF manda un <b>hello</b> por sus interfaces, a la dirección ${code('224.0.0.5')}: «soy tal, en el área tal, y saludo cada tantos segundos».`);
    await Promise.all(live.flatMap((l) => [...(can(l.a) ? [go(l.a, l.b, 'req', '', ok, 1100)] : []), ...(can(l.b) ? [go(l.b, l.a, 'req', '', ok, 1100)] : [])]));
    if (!ok()) return;
    const good = live.filter((l) => l.st !== 'none');
    const no = live.filter((l) => l.st === 'none');
    beat(2, good.length ? 'Si cada uno ve su propio router-id en el hello del otro, ya se conocen: <b>2-WAY</b>. En la troncal se elige un <b>DR</b> y un <b>BDR</b>.' : 'Nadie encaja con nadie: no hay ni un vecino.');
    G.mark = Object.fromEntries(good.flatMap((l) => [[l.a, 'ok'], [l.b, 'ok']]));
    await wait(1400);
    if (!ok()) return;
    if (good.length) {
      beat(3, 'Se cuentan qué LSA tiene cada uno y se piden las que faltan (<b>EXSTART, EXCHANGE, LOADING</b>). Con el mismo mapa en los dos lados: <b>FULL</b>.');
      await Promise.all(good.filter((l) => l.st === 'full').flatMap((l) => [go(l.a, l.b, 'ok', 'LSA', ok, 1000), go(l.b, l.a, 'ok', 'LSA', ok, 1000)]));
    }
    if (!ok()) return;
    const bad = [...no, ...live.filter((l) => l.st === 'exstart')];
    if (bad.length) {
      G.say = Object.fromEntries(bad.filter((l) => l.s !== 't').map((l) => ['l-' + l.s, { t: l.st === 'exstart' ? 'EXSTART' : 'sin vecino', k: 'bad' as const }]));
      beat('!', `Sin vecindad completa: ${bad.slice(0, 2).map((l) => `<b>${nameOf(l.a)} y ${nameOf(l.b)}</b>, ${esc(l.why[0] ?? '')}`).join('; ')}${bad.length > 2 ? `; y ${bad.length - 2} más` : ''}.`);
      await wait(2600);
    } else {
      beat('✓', 'Todos los enlaces en <b>FULL</b>. Desde ahora, un hello cada 10 segundos para saber que el otro sigue vivo.');
      await wait(1300);
    }
  });
}

/** corta o repara un cable y enseña cómo se entera la red */
export function toggle(cable: string) {
  const down = !G.S.cuts.includes(cable);
  const prev = K();
  const sec = edit((N) => cutLeg(N, cable, down));
  gev.add(down ? `cut-${cable}` : `fix-${cable}`);
  if (down) gev.add('cut'), gev.add(`conv-${sec}`);
  G.last = null;
  log('net', `${down ? 'Cortado' : 'Reparado'}: ${cableName(cable)}. ${down ? (sec > 1 ? `Los vecinos tardan ${sec} s en enterarse.` : 'Se nota al momento.') : ''}`, !down);
  void run(async (ok) => {
    const [a, b] = ENDS[cable];
    const lan = cable.startsWith('t:');
    beat(1, down ? `Se corta el cable de ${cableName(cable)}.` : `Vuelve el cable de ${cableName(cable)}: los hello pasan otra vez.`);
    G.say = { ['l-' + cable]: { t: down ? 'cable cortado' : 'cable reparado', k: down ? 'bad' : 'ok' } };
    await wait(900);
    if (!ok()) return;
    const now = K();
    // quién nota el cambio de primera mano
    const ch = (id: string) => sig(prev.N, id) !== sig(now.N, id);
    const start = Object.keys(now.nb).filter(ch);
    if (down && lan && sec > 1) {
      const who = cable.split(':')[1];
      const see = start.filter((x) => x !== who);
      beat(2, `Los demás siguen conectados al switch: su interfaz no se cae. Solo notan que ${nameOf(who)} ya no saluda, y esperan el <b>dead interval</b>: ${sec} segundos.`);
      for (const s of [Math.round(sec / 4), Math.round(sec / 2), sec]) {
        G.say = Object.fromEntries(see.map((x) => [x, { t: `${s} s sin hello`, k: s === sec ? ('bad' as const) : ('warn' as const) }]));
        await wait(800);
        if (!ok()) return;
      }
    }
    if (!start.length) {
      beat('✓', 'Por ese cable no había vecinos de OSPF: el mapa no cambia.');
      return wait(1300);
    }
    beat(3, `${start.map(nameOf).join(' y ')} ${start.length > 1 ? 'hacen' : 'hace'} una <b>LSA nueva</b>, con un número de secuencia más alto, y la red se inunda: cada router la guarda y la pasa a sus vecinos.`);
    G.say = {};
    const seen = new Set(start);
    G.mark = Object.fromEntries(start.map((x) => [x, 'warn' as const]));
    for (let wave = [...start]; wave.length && ok(); ) {
      const jobs: Promise<void>[] = [];
      const next: string[] = [];
      for (const x of wave)
        for (const n of now.nb[x] ?? [])
          if (n.state === 'FULL' && !seen.has(n.o.id)) {
            seen.add(n.o.id);
            next.push(n.o.id);
            jobs.push(go(x, n.o.id, 'req', 'LSA', ok, 700));
          }
      await Promise.all(jobs);
      G.mark = { ...G.mark, ...Object.fromEntries(next.map((x) => [x, 'warn' as const])) };
      wave = next;
    }
    if (!ok()) return;
    beat(4, 'Con el mapa nuevo, cada router vuelve a calcular su árbol (<b>SPF</b>) y cambia su tabla. A eso se le llama <b>converger</b>.');
    G.say = Object.fromEntries([...seen].map((x) => [x, { t: 'SPF', k: 'ok' as const }]));
    G.mark = Object.fromEntries([...seen].map((x) => [x, 'ok' as const]));
    await wait(1500);
    if (ok()) beat('✓', down ? `Convergió. ${a === 'r4' && b === 'web' ? 'Sin Internet, R4 deja de repartir la ruta por defecto.' : 'Prueba ahora un ping: el camino ha cambiado.'}` : 'Convergió: vuelven los caminos de antes.');
  });
}
const sig = (N: ONet, id: string) => JSON.stringify([nbrs(N, rt(N, id)).map((n) => n.o.id + n.i.name + n.state), solve(N).asbr[id]]);
export { mid };
