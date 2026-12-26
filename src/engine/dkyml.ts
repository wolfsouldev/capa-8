// Un trozo de YAML, el justo para leer un compose.yaml, y lo que hace docker compose con él.
import { IMGS, ct, imgOf, mkNet, net, parsePub, rm, run, type Ct, type Dk, type ImgId, type Pub } from './dk';

type Y = string | Y[] | { [k: string]: Y } | null;
interface Ln { i: number; t: string; n: number }
class YErr extends Error {}
const bad = (n: number, t: string): never => { throw new YErr(`línea ${n}: ${t}`); };
const scalar = (s: string, n: number): Y => {
  const t = s.trim();
  if (t === '' || t === '~' || t === 'null') return null;
  if (t.startsWith('[')) return t.endsWith(']') ? t.slice(1, -1).split(',').map((x) => scalar(x, n)).filter((x) => x !== null) : bad(n, 'falta cerrar el corchete');
  if (t === '{}') return {};
  if (/^["']/.test(t)) return t.length > 1 && t.endsWith(t[0]) ? t.slice(1, -1) : bad(n, 'faltan unas comillas');
  return t;
};
export function yaml(src: string): Y {
  const L: Ln[] = src.split('\n').flatMap((l, n) => {
    if (/^\s*\t/.test(l)) bad(n + 1, 'YAML no admite tabuladores: usa espacios');
    const t = l.replace(/(^|\s)#.*$/, '').trimEnd();
    return t.trim() && t.trim() !== '---' ? [{ i: t.length - t.trimStart().length, t: t.trim(), n: n + 1 }] : [];
  });
  let p = 0;
  const KEY = /^("[^"]+"|'[^']+'|[^\s:'"[\]-][^:]*?):(?:\s+(.*))?$/;
  function block(ind: number): Y {
    if (L[p].t === '-' || L[p].t.startsWith('- ')) {
      const o: Y[] = [];
      while (p < L.length && L[p].i === ind && (L[p].t === '-' || L[p].t.startsWith('- '))) {
        const l = L[p];
        const rest = l.t.slice(1).trimStart();
        if (KEY.test(rest) && !/^["']/.test(rest)) { L[p] = { i: ind + (l.t.length - rest.length), t: rest, n: l.n }; o.push(block(L[p].i)); }
        else { p++; o.push(scalar(rest, l.n)); }
      }
      if (p < L.length && L[p].i > ind) bad(L[p].n, 'esta línea tiene espacios de más');
      return o;
    }
    const o: { [k: string]: Y } = {};
    while (p < L.length && L[p].i === ind) {
      const l = L[p];
      const m = KEY.exec(l.t);
      if (!m) return bad(l.n, l.t.startsWith('-') ? 'este guion no va aquí' : 'esperaba «clave: valor». ¿Falta un espacio después de los dos puntos?');
      const key = m[1].replace(/^["']|["']$/g, '');
      if (key in o) bad(l.n, `«${key}» está repetido`);
      p++;
      if (m[2]) o[key] = scalar(m[2], l.n);
      else if (p < L.length && (L[p].i > ind || (L[p].i === ind && L[p].t.startsWith('-')))) o[key] = block(L[p].i);
      else o[key] = null;
    }
    if (p < L.length && L[p].i > ind) bad(L[p].n, 'esta línea tiene espacios de más');
    return o;
  }
  if (!L.length) return null;
  const r = block(L[0].i);
  if (p < L.length) bad(L[p].n, 'los espacios del principio no cuadran con lo de arriba');
  return r;
}

export interface Svc { id: string; img: ImgId; mode: Ct['mode']; nets: string[]; pub: Pub[]; env: string; lo: boolean }
export interface CNet { key: string; id: string; internal: boolean; sub: string; ext: boolean; drv: 'bridge' | 'macvlan' }
export interface Doc { svcs: Svc[]; nets: CNet[] }
const isMap = (y: Y | undefined): y is { [k: string]: Y } => !!y && typeof y === 'object' && !Array.isArray(y);
export const PROJ = 'tienda';
export function parse(src: string): { doc?: Doc; err?: string } {
  try {
    const y = yaml(src);
    if (!isMap(y)) return { err: 'el archivo está vacío' };
    for (const x of Object.keys(y)) if (!['services', 'networks', 'volumes', 'version', 'name'].includes(x)) return { err: `«${x}» no va en el primer nivel. ¿Le faltan espacios delante?` };
    if (!isMap(y.services)) return { err: 'falta «services:», con un servicio dentro' };
    const nets: CNet[] = [];
    for (const [key, v] of Object.entries(isMap(y.networks) ? y.networks : {})) {
      const o = isMap(v) ? v : {};
      const cfg = isMap(o.ipam) && Array.isArray(o.ipam.config) ? o.ipam.config[0] : null;
      const ext = o.external === 'true';
      nets.push({ key, id: typeof o.name === 'string' ? o.name : ext ? key : `${PROJ}_${key}`, internal: o.internal === 'true', sub: isMap(cfg) && typeof cfg.subnet === 'string' ? cfg.subnet : '', ext, drv: o.driver === 'macvlan' ? 'macvlan' : 'bridge' });
    }
    const svcs: Svc[] = [];
    for (const [id, v] of Object.entries(y.services)) {
      if (!isMap(v)) return { err: `el servicio «${id}» está vacío: necesita al menos «image:»` };
      for (const x of Object.keys(v)) if (!['image', 'ports', 'networks', 'environment', 'network_mode', 'depends_on', 'restart', 'volumes', 'expose', 'command', 'container_name'].includes(x)) return { err: `«${x}», en ${id}, no lo entiende este laboratorio` };
      const img = typeof v.image === 'string' ? imgOf(v.image) : undefined;
      if (!img) return { err: `${id}: falta «image:» o no es una de las que hay aquí (${Object.keys(IMGS).join(', ')})` };
      if (v.ports && !Array.isArray(v.ports)) return { err: `${id}: «ports» es una lista, cada puerto con su guion` };
      const pub: Pub[] = [];
      for (const q of (v.ports as Y[]) ?? []) { const x = parsePub(String(q)); if (!x) return { err: `${id}: el puerto «${q}» no está bien. Se escribe "8080:80"` }; pub.push(x); }
      const keys = Array.isArray(v.networks) ? v.networks.map(String) : isMap(v.networks) ? Object.keys(v.networks) : [];
      const nm = typeof v.network_mode === 'string' ? v.network_mode : '';
      if (nm && keys.length) return { err: `${id}: «network_mode» y «networks» no pueden ir juntos` };
      if (nm && nm !== 'host' && nm !== 'none') return { err: `${id}: network_mode puede ser host o none` };
      for (const q of keys) if (q !== 'default' && !nets.some((n) => n.key === q)) return { err: `service "${id}" refers to undefined network ${q}. Hay que declararla también abajo, en «networks:»` };
      const env: Record<string, string> = Array.isArray(v.environment) ? Object.fromEntries(v.environment.map((x) => { const s = String(x), i = s.indexOf('='); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; })) : isMap(v.environment) ? Object.fromEntries(Object.entries(v.environment).map(([a, c]) => [a, String(c ?? '')])) : {};
      const ks = nm ? [] : keys.length ? keys : ['default'];
      if (ks.includes('default') && !nets.some((n) => n.key === 'default')) nets.unshift({ key: 'default', id: `${PROJ}_default`, internal: false, sub: '', ext: false, drv: 'bridge' });
      svcs.push({ id, img, mode: (nm || 'net') as Ct['mode'], nets: ks.map((q) => nets.find((n) => n.key === q)!.id), pub, env: env[IMGS[img].env] ?? '', lo: env.HOST === '127.0.0.1' });
    }
    return { doc: { svcs, nets: nets.filter((n) => svcs.some((s) => s.nets.includes(n.id))) } };
  } catch (e) {
    if (e instanceof YErr) return { err: e.message };
    throw e;
  }
}
export interface Up { ok: boolean; out: [string, 'ok' | 'err'][]; why?: string }
export function down(S: Dk): string[] {
  const o = [...S.cts.filter((c) => c.proj === PROJ).map((c) => `Container ${PROJ}-${c.id}-1  Removed`), ...S.nets.filter((n) => n.proj === PROJ && !S.cts.some((c) => c.proj !== PROJ && c.nets.some((a) => a.net === n.id))).map((n) => `Network ${n.id}  Removed`)];
  for (const c of S.cts.filter((x) => x.proj === PROJ)) rm(S, c.id);
  S.nets = S.nets.filter((n) => n.proj !== PROJ || S.cts.some((c) => c.nets.some((a) => a.net === n.id)));
  return o;
}
export function up(S: Dk): Up {
  const { doc, err } = parse(S.yml);
  if (!doc) return { ok: false, out: [[err!, 'err']], why: err };
  const clash = doc.svcs.find((s) => ct(S, s.id) && ct(S, s.id)!.proj !== PROJ);
  if (clash) return { ok: false, out: [[`ya hay un contenedor suelto que se llama ${clash.id}. Bórralo antes`, 'err']], why: `Ya hay un contenedor suelto que se llama ${clash.id}. Bórralo antes.` };
  down(S);
  const out: Up['out'] = [];
  const fail = (e: [string, string]): Up => (out.push([e[0], 'err']), { ok: false, out, why: e[1] });
  for (const n of doc.nets) {
    if (n.ext) { if (!net(S, n.id)) return fail([`network ${n.id} declared as external, but could not be found`, `La red ${n.id} está marcada como external y no existe: créala antes.`]); continue; }
    if (net(S, n.id)) continue;
    const e = mkNet(S, { id: n.id, drv: n.drv, sub: n.sub, internal: n.internal, proj: PROJ });
    if (e) return fail(e);
    out.push([`Network ${n.id}  Created`, 'ok']);
  }
  let bad: [string, string] | null = null;
  for (const s of doc.svcs) {
    const e = run(S, { ...s, proj: PROJ });
    if (e) { bad ??= e; out.push([`Container ${PROJ}-${s.id}-1  Error: ${e[0]}`, 'err']); } else out.push([`Container ${PROJ}-${s.id}-1  Started`, 'ok']);
  }
  return { ok: !bad, out, why: bad?.[1] };
}
