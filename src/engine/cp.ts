// Proyecto final (módulo 30): la red de un campus. Plan, equipos, rutas, permisos, auditoría y documento.
// Puro: todo se calcula a partir del estado.

export type SId = 'a' | 'b' | 'c' | 's';
export type GId = 'alu' | 'per' | 'inv' | 'voz' | 'ges' | 'srv';
export type LId = 'a1' | 'a2' | 'b1' | 'b2' | 'c1' | 'c2' | 's1' | 's2' | 'cc' | 'f1' | 'f2';
export type Med = 'cu' | 'mm' | 'sm';
export type Dst = 'web' | 'dat' | 'cen' | 'per' | 'alu' | 'ges' | 'net';
export type Src = Exclude<GId, 'srv'> | 'net';
export type Dev = 'core1' | 'core2' | 'fw1' | 'fw2' | 'isp1' | 'isp2';
export interface Row { vlan: number; net: string }
export interface Site { block: string; rows: Partial<Record<GId, Row>>; n: number; poe: number; relay: boolean; ospf: boolean; sum: boolean; tpl: boolean }
export interface Wire { on: boolean; med: Med; gb: 1 | 10 }
export interface Svc { ntp: boolean; log: boolean; snmp: boolean; bak: boolean; ssh: boolean; eap: boolean; iso: boolean }
export interface Cp {
  v: 1; site: Record<SId, Site>; need: Record<SId, Partial<Record<GId, number>>>; w: Record<LId, Wire>;
  core2: boolean; fw2: boolean; isp2: boolean; area: boolean; pas: boolean; nat: boolean; pub: boolean;
  pol: Record<Src, Dst[]>; svc: Svc;
  /** lo que está roto ahora mismo: enlaces o equipos */
  cut: string[];
  money: number; term: string; mode: string;
}

export const SIDS: SId[] = ['a', 'b', 'c', 's'];
export const SN: Record<SId, string> = { a: 'Aulas', b: 'Biblioteca', c: 'Rectorado', s: 'Centro de datos' };
/** con su artículo, para las frases */
export const SA: Record<SId, string> = { a: 'Aulas', b: 'la Biblioteca', c: 'el Rectorado', s: 'el Centro de datos' };
export const ofS = (s: SId) => `de ${SA[s]}`.replace('de el ', 'del ');
export const GN: Record<GId, string> = { alu: 'Alumnos', per: 'Personal', inv: 'Invitados', voz: 'Teléfonos', ges: 'Gestión', srv: 'Servidores' };
export const VNAME: Record<GId, string> = { alu: 'ALUMNOS', per: 'PERSONAL', inv: 'INVITADOS', voz: 'VOZ', ges: 'GESTION', srv: 'SERVIDORES' };
export const DN: Record<Dst, string> = { web: 'Web de notas', dat: 'Base de datos', cen: 'Central de teléfonos', per: 'PC del personal', alu: 'PC de alumnos', ges: 'Gestión de equipos', net: 'Internet' };
export const DIDS = Object.keys(DN) as Dst[];
export const SRCS: Src[] = ['alu', 'per', 'inv', 'voz', 'ges', 'net'];
export const srcN = (s: Src) => (s === 'net' ? 'Internet' : GN[s]);
export const METERS: Record<SId, number> = { a: 420, b: 140, c: 650, s: 15 };
export const LIDS: LId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2', 's1', 's2', 'cc', 'f1', 'f2'];
export const siteOf = (l: LId): SId | null => (/^[abcs]\d$/.test(l) ? (l[0] as SId) : null);
export const metersOf = (l: LId) => { const s = siteOf(l); return s ? METERS[s] : 5; };
export const ENDS: Record<LId, [string, string]> = { a1: ['a', 'core1'], a2: ['a', 'core2'], b1: ['b', 'core1'], b2: ['b', 'core2'], c1: ['c', 'core1'], c2: ['c', 'core2'], s1: ['s', 'core1'], s2: ['s', 'core2'], cc: ['core1', 'core2'], f1: ['core1', 'fw1'], f2: ['core2', 'fw2'] };
export const NN: Record<string, string> = { ...SN, core1: 'Núcleo 1', core2: 'Núcleo 2', fw1: 'Cortafuegos 1', fw2: 'Cortafuegos 2', isp1: 'Operador 1', isp2: 'Operador 2' };
export const linkN = (l: LId) => `${NN[ENDS[l][0]]} con ${NN[ENDS[l][1]]}`;
export const MEDN: Record<Med, string> = { cu: 'cobre', mm: 'fibra multimodo', sm: 'fibra monomodo' };
/** hasta cuántos metros llega cada medio */
export const LIMIT = (m: Med, gb: number) => (m === 'cu' ? 100 : m === 'mm' ? (gb === 10 ? 300 : 550) : 10000);
export const NEED0: Cp['need'] = { a: { alu: 380, per: 40, inv: 300, voz: 20, ges: 14 }, b: { alu: 110, per: 12, inv: 200, voz: 6, ges: 8 }, c: { per: 95, voz: 80, inv: 40, ges: 8 }, s: { srv: 40, ges: 6 } };
export const groupsOf = (S: Cp, s: SId) => Object.keys(S.need[s]) as GId[];
export const OCT: Record<SId, number> = { a: 1, b: 2, c: 3, s: 4 };
const TEN: Record<GId, number> = { alu: 10, per: 20, inv: 30, voz: 40, ges: 50, srv: 60 };
export const vlanFor = (s: SId, g: GId) => OCT[s] * 100 + TEN[g];
export const areaOf = (S: Cp, s: SId) => (S.area ? OCT[s] * 10 : 0);

// ---------- direcciones
export interface Net { a: number; p: number }
const toN = (ip: string) => ip.split('.').reduce((x, y) => x * 256 + Number(y), 0);
export const ipS = (n: number) => [24, 16, 8, 0].map((b) => Math.floor(n / 2 ** b) % 256).join('.');
export const sizeOf = (p: number) => 2 ** (32 - p);
export const usable = (p: number) => Math.max(0, sizeOf(p) - 2);
export const fmt = (n: Net) => `${ipS(n.a)}/${n.p}`;
export const maskS = (p: number) => ipS(2 ** 32 - sizeOf(p));
export const wildS = (p: number) => ipS(sizeOf(p) - 1);
/** lee una red; dice qué está mal si no lo es */
export function parse(s: string): { ok: true; n: Net } | { ok: false; e: string } {
  const m = s.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!m || m.slice(1, 5).some((x) => +x > 255) || +m[5] > 30 || +m[5] < 8) return { ok: false, e: 'Se escribe así: 10.34.8.0/22.' };
  const p = +m[5], a = toN(m.slice(1, 5).join('.')), base = Math.floor(a / sizeOf(p)) * sizeOf(p);
  if (base !== a) return { ok: false, e: `${ipS(a)} no es el principio de una /${p}. La más cercana es la ${ipS(base)}/${p}.` };
  if (!inside({ a, p }, CAMPUS)) return { ok: false, e: 'Tiene que estar dentro de 10.34.0.0/16, que es lo del campus.' };
  return { ok: true, n: { a, p } };
}
export const net = (s: string): Net | null => { const r = s ? parse(s) : null; return r && r.ok ? r.n : null; };
export const inside = (x: Net, y: Net) => x.p >= y.p && x.a >= y.a && x.a < y.a + sizeOf(y.p);
export const clash = (x: Net, y: Net) => x.a < y.a + sizeOf(y.p) && y.a < x.a + sizeOf(x.p);
export const CAMPUS: Net = { a: 10 * 2 ** 24 + 34 * 2 ** 16, p: 16 };
/** direcciones que hacen falta: hoy, un 20 % más, y la del router */
export const want = (n: number) => Math.ceil((n * 120) / 100) + 1;
export const prefFor = (n: number) => { let p = 30; while (usable(p) < want(n)) p--; return p; };
/** el bloque más pequeño donde cabe todo el edificio */
export function blockFor(S: Cp, s: SId): number {
  const t = groupsOf(S, s).reduce((x, g) => x + sizeOf(prefFor(S.need[s][g]!)), 0);
  let p = 30; while (sizeOf(p) < t) p--;
  return p;
}
/** reparte el bloque de un edificio, de mayor a menor. null si no cabe */
export function auto(S: Cp, s: SId): Site['rows'] | null {
  const b = net(S.site[s].block);
  if (!b) return null;
  let at = b.a;
  const r: Site['rows'] = {};
  for (const g of groupsOf(S, s).sort((x, y) => prefFor(S.need[s][x]!) - prefFor(S.need[s][y]!))) {
    const p = prefFor(S.need[s][g]!);
    if (at + sizeOf(p) > b.a + sizeOf(b.p)) return null;
    r[g] = { vlan: S.site[s].rows[g]?.vlan || vlanFor(s, g), net: fmt({ a: at, p }) };
    at += sizeOf(p);
  }
  return r;
}
export interface PRow { s: SId; g: GId; vlan: number; txt: string; n: Net | null; need: number; e: string }
/** todas las subredes, con lo que tengan mal */
export function plan(S: Cp): PRow[] {
  const l: PRow[] = SIDS.flatMap((s) => groupsOf(S, s).map((g) => { const r = S.site[s].rows[g]; return { s, g, vlan: r?.vlan ?? 0, txt: r?.net ?? '', n: net(r?.net ?? ''), need: want(S.need[s][g]!), e: '' }; }));
  for (const r of l) {
    const b = net(S.site[r.s].block), o = r.n && l.find((x) => x !== r && x.n && clash(x.n, r.n!));
    const v = r.vlan && l.find((x) => x !== r && x.vlan === r.vlan);
    r.e = !r.n ? 'falta' : o ? `pisa a ${GN[o.g]} ${ofS(o.s)}` : usable(r.n.p) < r.need ? `no cabe: hay ${usable(r.n.p)} y hacen falta ${r.need}` : b && !inside(r.n, b) ? 'fuera del bloque del edificio' : !r.vlan ? 'sin VLAN' : r.vlan === 1 || r.vlan > 4094 ? 'esa VLAN no vale' : v ? `VLAN repetida en ${SA[v.s]}` : '';
  }
  return l;
}
export const gwOf = (r: Row | undefined) => { const n = net(r?.net ?? ''); return n ? ipS(n.a + 1) : ''; };
export const hostIp = (S: Cp, s: SId, g: GId, k = 20) => { const n = net(S.site[s].rows[g]?.net ?? ''); return n ? ipS(n.a + Math.min(k, usable(n.p))) : ''; };
export const SRVK: Record<string, number> = { web: 10, dat: 11, cen: 12, dhcp: 5 };
export const srvIp = (S: Cp, k: string) => hostIp(S, 's', 'srv', SRVK[k]);

// ---------- equipos y cables
export const aps = (S: Cp, s: SId) => Math.ceil((S.need[s].inv ?? 0) / 40);
/** tomas que hacen falta, con un 10 % libre: el teléfono comparte toma con el PC */
export const portsFor = (S: Cp, s: SId) => { const n = S.need[s]; return Math.ceil((Math.max((n.per ?? 0) + (n.alu ?? 0), n.voz ?? 0) + (n.srv ?? 0) + aps(S, s)) * 1.1); };
export const poeFor = (S: Cp, s: SId) => (S.need[s].voz ?? 0) + aps(S, s);
export const swFor = (S: Cp, s: SId) => Math.ceil(portsFor(S, s) / 48);
/** Gb/s que mueve un edificio a la hora punta, a 4 Mb/s por equipo */
export const gbFor = (S: Cp, s: SId) => (s === 's' ? (['a', 'b', 'c'] as SId[]).reduce((x, k) => x + gbFor(S, k), 0) : (Object.values(S.need[s]).reduce((x, y) => x + y, 0) * 4) / 1000);
export const reaches = (S: Cp, l: LId) => metersOf(l) <= LIMIT(S.w[l].med, S.w[l].gb);
export const exists = (S: Cp, d: string) => (d === 'core2' ? S.core2 : d === 'fw2' ? S.fw2 : d === 'isp2' ? S.isp2 : true);
export const alive = (S: Cp, d: string) => exists(S, d) && !S.cut.includes(d);
export const present = (S: Cp, l: LId) => S.w[l].on && ENDS[l].every((d) => exists(S, d));
export const linkUp = (S: Cp, l: LId) => present(S, l) && reaches(S, l) && !S.cut.includes(l) && ENDS[l].every((d) => alive(S, d));
/** el camino más corto por los cables que funcionan */
export function road(S: Cp, from: string, to: string): string[] | null {
  const adj = (d: string): string[] => [...LIDS.filter((l) => linkUp(S, l) && ENDS[l].includes(d)).map((l) => (ENDS[l][0] === d ? ENDS[l][1] : ENDS[l][0])), ...(d === 'fw1' || d === 'fw2' ? ['isp1', 'isp2'].filter((x) => alive(S, x)) : d === 'isp1' || d === 'isp2' ? ['fw1', 'fw2'].filter((x) => alive(S, x)) : [])];
  if (!alive(S, from)) return null;
  const q: string[][] = [[from]], seen = new Set([from]);
  while (q.length) {
    const p = q.shift()!, d = p.at(-1)!;
    if (d === to || (to === 'net' && d.startsWith('isp'))) return p;
    // un edificio no hace de paso para otro, y un operador tampoco
    if (p.length > 1 && (d in SN || d.startsWith('isp'))) continue;
    for (const x of adj(d)) if (!seen.has(x)) { seen.add(x); q.push([...p, x]); }
  }
  return null;
}
export const PRICE = { sw: 2, poe: 1, dist: 5, core: 12, fw: 10, isp: 6, cu: 1, mm: 3, sm: 4, ten: 2 };
export function cost(S: Cp): { t: string; v: number }[] {
  const n = SIDS.reduce((x, s) => x + S.site[s].n, 0), p = SIDS.reduce((x, s) => x + S.site[s].poe, 0);
  const w = LIDS.filter((l) => present(S, l)).reduce((x, l) => x + PRICE[S.w[l].med] + (S.w[l].gb === 10 ? PRICE.ten : 0), 0);
  return [{ t: `${n} switches de acceso`, v: n * PRICE.sw }, { t: `PoE en ${p}`, v: p * PRICE.poe }, { t: '4 de distribución', v: 4 * PRICE.dist }, { t: S.core2 ? '2 de núcleo' : '1 de núcleo', v: PRICE.core * (S.core2 ? 2 : 1) }, { t: S.fw2 ? '2 cortafuegos' : '1 cortafuegos', v: PRICE.fw * (S.fw2 ? 2 : 1) }, { t: S.isp2 ? '2 operadores' : '1 operador', v: PRICE.isp * (S.isp2 ? 2 : 1) }, { t: 'Cables y fibra', v: w }];
}
export const total = (S: Cp) => cost(S).reduce((x, c) => x + c.v, 0);
/** todo lo que se puede romper */
export const parts = (S: Cp): string[] => [...LIDS.filter((l) => present(S, l)), ...['core1', 'core2', 'fw1', 'fw2', 'isp1', 'isp2'].filter((d) => exists(S, d))];
/** qué cosas, si se rompen ellas solas, dejan a alguien sin red */
export function spofs(S: Cp): { id: string; hit: SId[]; net: boolean }[] {
  const T: Cp = { ...S, cut: [] };
  const look = (X: Cp) => (['a', 'b', 'c'] as SId[]).map((s) => ({ s, srv: !!road(X, s, 's'), net: !!road(X, s, 'net') }));
  const was = look(T);
  return parts(T).flatMap((id) => { const now = look({ ...T, cut: [id] }); const bad = now.filter((x, i) => (was[i].srv && !x.srv) || (was[i].net && !x.net)); return bad.length ? [{ id, hit: bad.map((x) => x.s), net: now.every((x, i) => x.srv === was[i].srv) }] : []; });
}
export const partN = (id: string) => (LIDS.includes(id as LId) ? linkN(id as LId) : NN[id]);

// ---------- ¿llega?
export type Code = 'ok' | 'noplan' | 'overlap' | 'noacc' | 'nopoe' | 'nolink' | 'noroute' | 'nodhcp' | 'policy' | 'nonat' | 'nopub' | 'self';
export interface Res { ok: boolean; code: Code; why: string; st: string[] }
export const CN: Record<Code, string> = { ok: 'llega', noplan: 'sin subred', overlap: 'direcciones pisadas', noacc: 'sin switch', nopoe: 'sin PoE', nolink: 'sin cable', noroute: 'sin ruta', nodhcp: 'sin dirección', policy: 'no permitido', nonat: 'sin NAT', nopub: 'sin publicar', self: 'es el mismo' };
export const HOME: Record<Dst, [SId, GId] | null> = { web: ['s', 'srv'], dat: ['s', 'srv'], cen: ['s', 'srv'], per: ['c', 'per'], alu: ['a', 'alu'], ges: ['s', 'ges'], net: null };
export function flow(S: Cp, from: { s: SId; g: GId } | 'net', to: Dst): Res {
  const no = (code: Code, why: string, st: string[]): Res => ({ ok: false, code, why, st });
  const home = HOME[to];
  if (from === 'net') {
    if (!home) return no('self', 'Eso ya es Internet.', ['isp1']);
    const p = road(S, 's', 'net');
    const st = p ? [...p].reverse() : [S.cut.includes('isp1') && S.isp2 ? 'isp2' : 'isp1'];
    if (!p) return no('nolink', 'No hay camino desde Internet hasta el centro de datos.', st);
    if (!S.pub || to !== 'web') return !S.pub && to === 'web' ? no('nopub', 'El cortafuegos no publica la web: desde fuera no hay nada que abrir.', st.slice(0, 2)) : no(S.pol.net.includes(to) ? 'nopub' : 'policy', S.pol.net.includes(to) ? 'Está permitido, pero no publicado: de momento no se llega.' : 'El cortafuegos lo tira. Desde Internet solo se entra a lo publicado.', st.slice(0, 2));
    if (!S.pol.net.includes('web')) return no('policy', 'Está publicada, pero ningún permiso la deja pasar.', st.slice(0, 2));
    return { ok: true, code: 'ok', why: 'Entra por el cortafuegos hasta la web, y solo hasta ahí.', st };
  }
  const { s, g } = from, me = [s];
  const row = (x: SId, y: GId) => plan(S).find((r) => r.s === x && r.g === y);
  const r = row(s, g);
  const flat = s !== 's';
  if (!S.site[s].n) return no('noacc', `En ${SA[s]} no hay ni un switch de acceso donde enchufarse.`, me);
  if (!r?.n) return no('noplan', `${GN[g]} ${ofS(s)} no tiene subred en el plan.`, me);
  if (r.e.startsWith('pisa')) return no('overlap', `Su subred ${r.e}: las respuestas se van a otro sitio.`, me);
  if ((g === 'inv' || g === 'voz') && !S.site[s].poe) return no('nopoe', `${g === 'inv' ? 'Los puntos de acceso' : 'Los teléfonos'} se alimentan por el cable de red, y en ${SA[s]} no hay ningún switch con PoE.`, me);
  const srv = road(S, s, 's');
  if (flat && g !== 'ges') {
    if (!srv) return no('nolink', `Desde ${SA[s]} no hay ningún cable que funcione hasta el núcleo, así que ni siquiera se consigue dirección.`, me);
    if (!S.site[s].ospf || !S.site.s.ospf) return no('noroute', `Pide dirección, y el router ${ofS(S.site[s].ospf ? 's' : s)} no participa en OSPF: la petición no llega al servidor.`, srv.slice(0, 2));
    if (!S.site[s].relay) return no('nodhcp', `Nadie lleva su petición de DHCP al servidor, que está en otro edificio. Falta el relay en ${SA[s]}.`, me);
    if (!row('s', 'srv')?.n) return no('nodhcp', 'El servidor de DHCP no tiene dirección: falta la subred de Servidores.', srv);
  }
  const src = g as Src;
  if (to === 'net') {
    const p = road(S, s, 'net');
    if (!p) return no('nolink', 'No hay ningún camino hasta el operador.', me);
    if (!S.site[s].ospf) return no('noroute', `El router ${ofS(s)} no participa en OSPF: no conoce la salida.`, me);
    if (g !== 'srv' && !S.pol[src].includes('net')) return no('policy', `Los permisos no dejan a ${GN[g]} salir a Internet.`, p.slice(0, -1));
    if (!S.nat) return no('nonat', 'Sale con una dirección 10.34, que en Internet no existe. Falta el NAT.', p);
    return { ok: true, code: 'ok', why: `Sale por ${NN[p.at(-2)!]} con la dirección pública.`, st: p };
  }
  const [hs, hg] = home!;
  if (hs === s && hg === g) return { ok: true, code: 'ok', why: 'Están en la misma subred: se hablan sin pasar por ningún router.', st: me };
  if (!row(hs, hg)?.n) return no('noplan', `${GN[hg]} ${ofS(hs)} no tiene subred en el plan.`, me);
  const p = hs === s ? [s] : road(S, s, hs);
  if (!p) return no('nolink', `No hay cable que lleve ${ofS(s)} a ${SA[hs]}.`, me);
  if (hs !== s && (!S.site[s].ospf || !S.site[hs].ospf)) return no('noroute', `El router ${ofS(S.site[s].ospf ? hs : s)} no participa en OSPF: los demás no saben que existe.`, S.site[s].ospf ? p.slice(0, -1) : me);
  if (g !== 'srv' && !S.pol[src].includes(to)) return no('policy', `Los permisos no dejan que ${GN[g]} llegue a ${DN[to]}.`, me);
  return { ok: true, code: 'ok', why: hs === s ? 'Lo encamina el router del propio edificio.' : `Va por ${p.slice(1, -1).map((x) => NN[x]).join(' y ')}.`, st: p };
}
export const WANT: Record<Src, Dst[]> = { alu: ['web', 'net'], per: ['web', 'net'], inv: ['net'], voz: ['cen'], ges: ['web', 'dat', 'cen', 'per', 'alu', 'ges', 'net'], net: ['web'] };
/** lo que cada grupo necesita para trabajar */
export const JOB: Record<GId, Dst[]> = { alu: ['web', 'net'], per: ['web', 'net'], inv: ['net'], voz: ['cen'], ges: ['web'], srv: [] };
export function works(S: Cp, s: SId, g: GId): Res { for (const d of JOB[g]) { const r = flow(S, { s, g }, d); if (!r.ok) return r; } const r = plan(S).find((x) => x.s === s && x.g === g)!; return !r.n || !S.site[s].n ? { ok: false, code: r.n ? 'noacc' : 'noplan', why: '', st: [s] } : { ok: true, code: 'ok', why: '', st: [s] }; }

// ---------- la auditoría
export type Area = 'Plan' | 'Equipos' | 'Aguante' | 'Rutas' | 'Permisos' | 'Cuidados';
export const AREAS: Area[] = ['Plan', 'Equipos', 'Aguante', 'Rutas', 'Permisos', 'Cuidados'];
export interface Chk { id: string; area: Area; t: string; ok: boolean; why: string; view: string }
const list = (l: string[]) => (l.length > 3 ? `${l.slice(0, 3).join(', ')} y ${l.length - 3} más` : l.join(l.length === 2 ? ' y ' : ', '));
export function audit(S: Cp): Chk[] {
  const P = plan(S), B = SIDS.map((s) => ({ s, n: net(S.site[s].block) })), all = (f: (s: SId) => boolean) => SIDS.filter((s) => !f(s));
  const o: Chk[] = [];
  const add = (id: string, area: Area, view: string, t: string, bad: string[], why: string) => o.push({ id, area, view, t, ok: !bad.length, why: bad.length ? `${why}: ${list(bad)}.` : '' });
  const nm = (l: SId[]) => l.map((s) => SN[s]);
  const row = (f: (r: PRow) => boolean) => P.filter(f).map((r) => `${GN[r.g]} ${ofS(r.s)}`);
  add('blocks', 'Plan', 'plan', 'Cada edificio tiene su bloque, y ninguno pisa a otro', B.filter((x) => !x.n || B.some((y) => y !== x && y.n && clash(x.n!, y.n))).map((x) => SN[x.s]), 'Falta o se pisa');
  add('nets', 'Plan', 'plan', 'Todas las subredes existen, dentro de su bloque y sin pisarse', row((r) => !r.n || r.e.startsWith('pisa') || r.e.startsWith('fuera')), 'Mira');
  add('fit', 'Plan', 'plan', 'Caben los de hoy y un 20 % más', row((r) => !r.n || usable(r.n.p) < r.need), 'Se quedan cortas');
  add('waste', 'Plan', 'plan', 'Ninguna subred es más del doble de lo necesario', row((r) => !r.n || r.n.p < prefFor(S.need[r.s][r.g]!) - 1), 'Sobra mucho, o falta');
  add('vlan', 'Plan', 'plan', 'Cada VLAN con su número, sin repetir y sin usar la 1', row((r) => r.vlan < 2 || r.vlan > 4094 || P.some((x) => x !== r && x.vlan === r.vlan)), 'Mira');
  add('ports', 'Equipos', 'eq', 'Hay tomas para todos y un 10 % libre', nm(all((s) => S.site[s].n * 48 >= portsFor(S, s))), 'Faltan switches en');
  add('poe', 'Equipos', 'eq', 'Teléfonos y puntos de acceso tienen PoE', nm(all((s) => S.site[s].poe * 48 >= poeFor(S, s))), 'Falta PoE en');
  add('reach', 'Equipos', 'eq', 'Cada cable llega a la distancia que tiene que cubrir', LIDS.filter((l) => present(S, l) && !reaches(S, l)).map(linkN), 'No llega');
  add('speed', 'Equipos', 'eq', 'Con un solo cable se aguanta la hora punta', SIDS.filter((s) => { const l = ([s + '1', s + '2'] as LId[]).filter((x) => present(S, x)); return !l.length || l.some((x) => S.w[x].gb < gbFor(S, s)); }).map((s) => SN[s]), 'Va justo');
  add('money', 'Equipos', 'eq', `No se pasa del presupuesto (${S.money})`, total(S) > S.money ? [`cuesta ${total(S)}`] : [], 'Se pasa');
  const sp = spofs(S), con = (['a', 'b', 'c'] as SId[]).filter((s) => !road({ ...S, cut: [] }, s, 's') || !road({ ...S, cut: [] }, s, 'net'));
  add('conn', 'Aguante', 'lab', 'Todos los edificios están conectados', nm(con), 'Sin camino');
  add('spin', 'Aguante', 'lab', 'Nada, al romperse solo, deja a un edificio aislado', con.length ? ['faltan conexiones'] : sp.filter((x) => !x.net).map((x) => partN(x.id)), 'Si se rompe');
  add('spnet', 'Aguante', 'lab', 'Nada, al romperse solo, deja al campus sin Internet', con.length ? ['faltan conexiones'] : sp.filter((x) => x.net).map((x) => partN(x.id)), 'Si se rompe');
  add('now', 'Aguante', 'lab', 'Ahora mismo no hay nada roto', S.cut.map(partN), 'Está cortado');
  add('ospf', 'Rutas', 'eq', 'Los cuatro edificios hablan OSPF', nm(all((s) => S.site[s].ospf)), 'Falta');
  add('sum', 'Rutas', 'eq', 'Cada edificio es un área y anuncia una sola ruta', !S.area ? ['todo está en el área 0'] : nm(all((s) => S.site[s].ospf && S.site[s].sum && !!net(S.site[s].block))), 'Sin resumir');
  add('pas', 'Rutas', 'eq', 'Hacia los usuarios no se habla OSPF', S.pas ? [] : ['cualquiera podría hacerse pasar por un router'], 'Falta passive-interface');
  add('dhcp', 'Rutas', 'eq', 'El DHCP llega a todos los edificios', nm((['a', 'b', 'c'] as SId[]).filter((s) => !S.site[s].relay)), 'Sin relay');
  const more = SRCS.flatMap((s) => S.pol[s].filter((d) => !WANT[s].includes(d)).map((d) => `${srcN(s)} a ${DN[d]}`)), less = SRCS.flatMap((s) => WANT[s].filter((d) => !S.pol[s].includes(d)).map((d) => `${srcN(s)} a ${DN[d]}`));
  add('more', 'Permisos', 'pol', 'Nadie llega a donde no debe', more, 'Sobra');
  add('less', 'Permisos', 'pol', 'Todos llegan a lo que necesitan', less, 'Falta');
  add('nat', 'Permisos', 'pol', 'Se sale a Internet con NAT, y la web está publicada', [...(S.nat ? [] : ['NAT']), ...(S.pub ? [] : ['publicar la web'])], 'Falta');
  add('tpl', 'Cuidados', 'eq', 'La plantilla de seguridad está en todos los switches de acceso', nm(all((s) => S.site[s].tpl)), 'Sin ella');
  add('wifi', 'Cuidados', 'eq', 'El personal entra al Wi-Fi con su usuario, y los invitados no se ven entre ellos', [...(S.svc.eap ? [] : ['802.1X']), ...(S.svc.iso ? [] : ['aislar invitados'])], 'Falta');
  add('ssh', 'Cuidados', 'eq', 'Los equipos solo se administran por SSH, desde Gestión', S.svc.ssh ? [] : ['telnet abierto'], 'Ahora mismo');
  add('watch', 'Cuidados', 'eq', 'Misma hora, registros en un sitio y avisos', [...(S.svc.ntp ? [] : ['NTP']), ...(S.svc.log ? [] : ['syslog']), ...(S.svc.snmp ? [] : ['SNMPv3'])], 'Falta');
  add('bak', 'Cuidados', 'eq', 'Copia de las configuraciones cada noche', S.svc.bak ? [] : ['copias'], 'Falta');
  return o;
}
export const score = (S: Cp) => { const l = audit(S); return Math.round((100 * l.filter((c) => c.ok).length) / l.length); };

// ---------- la tabla de rutas
export interface Rt { c: 'C' | 'O' | 'O IA' | 'O*E2'; net: string; via: { ip: string; dev: string }[] }
const linkOf = (S: Cp, x: string, y: string) => LIDS.find((l) => linkUp(S, l) && ENDS[l].includes(x) && ENDS[l].includes(y));
/** lo que sabe un equipo de distribución o de núcleo */
export function routes(S: Cp, d: string): Rt[] {
  const o: Rt[] = [], me = d in SN ? (d as SId) : null, talk = !me || S.site[me].ospf;
  if (me) for (const g of groupsOf(S, me)) { const n = net(S.site[me].rows[g]?.net ?? ''); if (n) o.push({ c: 'C', net: fmt(n), via: [{ ip: '', dev: `Vlan${S.site[me].rows[g]!.vlan}` }] }); }
  const near = LIDS.filter((l) => linkUp(S, l) && ENDS[l].includes(d));
  for (const l of near) o.push({ c: 'C', net: p2pNet(l), via: [{ ip: '', dev: ifOf(d, l) }] });
  if (!talk) return o;
  const hop = (to: string) => {
    const c = near.map((l) => ENDS[l][ENDS[l][0] === d ? 1 : 0]).filter((x) => x === to || !(x in SN)).map((x) => ({ x, p: x === to ? [x] : road(S, x, to) })).filter((r): r is { x: string; p: string[] } => !!r.p && !r.p.includes(d));
    const m = Math.min(...c.map((r) => r.p.length));
    return c.filter((r) => r.p.length === m).map((r) => { const l = linkOf(S, d, r.x)!; return { ip: p2p(l, ENDS[l][0] === r.x ? 0 : 1), dev: ifOf(d, l) }; });
  };
  for (const s of SIDS) {
    if (s === me || !S.site[s].ospf) continue;
    const via = hop(s), b = net(S.site[s].block);
    if (!via.length) continue;
    const one = S.area && S.site[s].sum && b;
    for (const n of one ? [fmt(b)] : groupsOf(S, s).map((g) => S.site[s].rows[g]?.net ?? '').filter(Boolean)) o.push({ c: S.area ? 'O IA' : 'O', net: n, via });
  }
  const out = hop('net');
  if (out.length) o.push({ c: 'O*E2', net: '0.0.0.0/0', via: out });
  return o;
}

// ---------- lo que se escribe en cada equipo
export const DEVS = ['a', 'b', 'c', 's', 'core1', 'core2', 'fw'] as const;
export const HOSTN: Record<string, string> = { a: 'DIS-AULAS', b: 'DIS-BIBLIO', c: 'DIS-RECTOR', s: 'DIS-CPD', core1: 'NUCLEO-1', core2: 'NUCLEO-2', fw: 'cortafuegos' };
const P2P = (l: LId, side: 0 | 1) => ipS(toN('10.34.255.0') + LIDS.indexOf(l) * 4 + 1 + side);
export const p2p = P2P;
export const p2pNet = (l: LId) => `${ipS(toN('10.34.255.0') + LIDS.indexOf(l) * 4)}/30`;
const IFN: Record<string, string> = { '1': 'Te1/1/1', '2': 'Te1/1/2' };
export const ifOf = (d: string, l: LId) => (d in SN ? IFN[l[1]] : l === 'cc' ? 'Te1/0/24' : l[0] === 'f' ? 'Gi1/0/1' : `Te1/0/${OCT[l[0] as SId]}`);
export function conf(S: Cp, d: string): string[] {
  const o = [`hostname ${HOSTN[d]}`];
  const links = LIDS.filter((l) => ENDS[l].includes(d) && present(S, l));
  const wire = (l: LId) => ['!', `interface ${ifOf(d, l)}`, ` description hacia ${NN[ENDS[l][ENDS[l][0] === d ? 1 : 0]]}`, ' no switchport', ` ip address ${P2P(l, ENDS[l][0] === d ? 0 : 1)} 255.255.255.252`, ' ip ospf network point-to-point', ...(S.w[l].gb === 1 ? [' speed 1000'] : [])];
  const care = [...(S.svc.ssh ? ['ip ssh version 2', 'line vty 0 15', ' transport input ssh', ' access-class SOLO-GESTION in'] : ['line vty 0 15', ' transport input telnet ssh']), ...(S.svc.ntp ? [`ntp server ${srvIp(S, 'dhcp') || '10.34.x.x'}`] : []), ...(S.svc.log ? [`logging host ${srvIp(S, 'dhcp') || '10.34.x.x'}`] : []), ...(S.svc.snmp ? ['snmp-server group CAMPUS v3 priv'] : [])];
  if (d in SN) {
    const s = d as SId, T = S.site[s], gs = groupsOf(S, s).filter((g) => T.rows[g]?.vlan);
    for (const g of gs) o.push('!', `vlan ${T.rows[g]!.vlan}`, ` name ${VNAME[g]}`);
    for (const g of gs) { const n = net(T.rows[g]!.net); if (n) o.push('!', `interface Vlan${T.rows[g]!.vlan}`, ` description ${GN[g]}`, ` ip address ${ipS(n.a + 1)} ${maskS(n.p)}`, ...(T.relay && g !== 'ges' && g !== 'srv' && srvIp(S, 'dhcp') ? [` ip helper-address ${srvIp(S, 'dhcp')}`] : [])); }
    for (const l of links) o.push(...wire(l));
    if (T.ospf) { const b = net(T.block); o.push('!', 'router ospf 1', ` router-id ${OCT[s]}.${OCT[s]}.${OCT[s]}.${OCT[s]}`, ...(S.pas ? [' passive-interface default', ...links.map((l) => ` no passive-interface ${ifOf(d, l)}`)] : []), ' network 10.34.255.0 0.0.0.255 area 0', ...(b ? [` network ${ipS(b.a)} ${wildS(b.p)} area ${areaOf(S, s)}`, ...(S.area && T.sum ? [` area ${areaOf(S, s)} range ${ipS(b.a)} ${maskS(b.p)}`] : [])] : [])); }
  } else if (d === 'fw') return fwConf(S);
  else { for (const l of links) o.push(...wire(l)); o.push('!', 'router ospf 1', ` router-id 10.10.10.${d === 'core1' ? 1 : 2}`, ' network 10.34.255.0 0.0.0.255 area 0'); }
  return [...o, '!', ...care];
}
export const tplConf = () => ['interface range Gi1/0/1-48', ' switchport mode access', ' switchport nonegotiate', ' switchport port-security maximum 3', ' switchport port-security violation restrict', ' switchport port-security', ' spanning-tree portfast', ' spanning-tree bpduguard enable', ' ip dhcp snooping limit rate 15', ' ip verify source', ' no shutdown'];
const PORT: Record<Dst, string> = { web: 'tcp dport 443', dat: 'tcp dport 5432', cen: 'udp dport 5060', per: '', alu: '', ges: 'tcp dport 22', net: '' };
export function fwConf(S: Cp): string[] {
  const nets = (g: GId) => SIDS.map((s) => S.site[s].rows[g]?.net).filter(Boolean).join(', ');
  const o = ['table inet campus {'];
  for (const g of ['alu', 'per', 'inv', 'voz', 'ges'] as GId[]) if (nets(g)) o.push(`  set ${VNAME[g]} { type ipv4_addr; flags interval; elements = { ${nets(g)} } }`);
  o.push('  chain forward {', '    type filter hook forward priority 0; policy drop;', '    ct state established,related accept');
  for (const s of SRCS) for (const d of DIDS) if (S.pol[s].includes(d) && !(s === 'net' && d === 'net')) o.push(`    ${s === 'net' ? 'iifname "wan"' : `ip saddr @${VNAME[s as GId]}`} ${d === 'net' ? 'oifname "wan"' : HOME[d]![1] === 'srv' ? `ip daddr ${srvIp(S, d) || '?'} ${PORT[d]}` : `ip daddr @${VNAME[HOME[d]![1]]}${PORT[d] ? ' ' + PORT[d] : ''}`} accept`);
  o.push('  }');
  if (S.pub) o.push('  chain entrada {', '    type nat hook prerouting priority dstnat;', `    iifname "wan" tcp dport 443 dnat ip to ${srvIp(S, 'web') || '?'}`, '  }');
  if (S.nat) o.push('  chain salida {', '    type nat hook postrouting priority srcnat;', '    oifname "wan" masquerade', '  }');
  return [...o, '}'];
}
/** el documento que se entrega */
export function doc(S: Cp): string {
  const P = plan(S), A = audit(S), sp = spofs(S);
  const T = (h: string[], r: (string | number)[][]) => [`| ${h.join(' | ')} |`, `|${h.map(() => '---').join('|')}|`, ...r.map((x) => `| ${x.join(' | ')} |`)].join('\n');
  return [
    '# La red del campus', `Auditoría: ${score(S)} %. Coste: ${total(S)} de ${S.money}.`,
    '## 1. Bloques por edificio', T(['Edificio', 'Bloque', 'Área OSPF', 'Metros al núcleo'], SIDS.map((s) => [SN[s], S.site[s].block || 'sin asignar', areaOf(S, s), METERS[s]])),
    '## 2. VLAN y subredes', T(['Edificio', 'Grupo', 'VLAN', 'Subred', 'Puerta de enlace', 'Equipos hoy', 'Sitio'], P.map((r) => [SN[r.s], GN[r.g], r.vlan || '', r.txt || 'falta', r.n ? ipS(r.n.a + 1) : '', S.need[r.s][r.g]!, r.n ? usable(r.n.p) : ''])),
    '## 3. Equipos', T(['Edificio', 'Switches de 48', 'Con PoE', 'Tomas necesarias'], SIDS.map((s) => [SN[s], S.site[s].n, S.site[s].poe, portsFor(S, s)])),
    '## 4. Enlaces', T(['Enlace', 'Red', 'Medio', 'Velocidad', 'Metros'], LIDS.filter((l) => present(S, l)).map((l) => [linkN(l), p2pNet(l), MEDN[S.w[l].med], `${S.w[l].gb} Gb/s`, metersOf(l)])),
    '## 5. Quién puede llegar a qué', T(['Desde', ...DIDS.map((d) => DN[d])], SRCS.map((s) => [srcN(s), ...DIDS.map((d) => (s === 'net' && d === 'net' ? '' : S.pol[s].includes(d) ? 'sí' : 'no'))])),
    '## 6. Si algo se rompe', sp.length ? sp.map((x) => `- ${partN(x.id)}: ${x.net ? 'el campus se queda sin Internet' : `se queda aislado ${x.hit.map((s) => SN[s]).join(', ')}`}.`).join('\n') : 'Ningún fallo suelto de un enlace, un núcleo, un cortafuegos o un operador deja a nadie sin red. El switch de distribución de cada edificio es único: hay que tener uno de repuesto.',
    '## 7. Pendiente', A.some((c) => !c.ok) ? A.filter((c) => !c.ok).map((c) => `- ${c.t}. ${c.why}`).join('\n') : 'Nada.',
    '## 8. Configuraciones', ...DEVS.filter((d) => d !== 'core2' || S.core2).map((d) => `### ${HOSTN[d]}\n\n\`\`\`\n${conf(S, d).join('\n')}\n\`\`\``),
    ...(SIDS.some((s) => S.site[s].tpl) ? [`### Plantilla de los puertos de usuario\n\n\`\`\`\n${tplConf().join('\n')}\n\`\`\``] : []),
  ].join('\n\n') + '\n';
}
