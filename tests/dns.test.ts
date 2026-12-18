import { describe, it, expect } from 'vitest';
import { lookup, traceFlow, tick, authAnswer, checkRR, bump, zoneText, fqdnIn, relOf, revName, ipFromRev, clock, dur, type DScene, type RR } from '../src/engine/dns';
import { school, setRR, delRR, zoneById, node, SRV_IP, WEB_IP } from '../src/labs/dns/scene';

const n = (sc: DScene, id: string) => node(sc, id);
const kinds = (f: { msgs: { kind: string }[] }) => f.msgs.map((m) => m.kind);
const srvCache = (sc: DScene) => n(sc, 'srv').srv!.cache;

describe('la escuela resuelve sus nombres', () => {
  it('PC-A pregunta por intranet.escuela.lab: el servidor contesta con autoridad', () => {
    const f = lookup(school(), 'pc-a', 'intranet.escuela.lab');
    expect(f.res).toBe('ok');
    expect(f.ip).toBe(WEB_IP);
    expect(f.src).toBe('auth');
    expect(kinds(f)).toEqual(['query', 'answer']);
    const [q, a] = f.msgs;
    expect([q.sip, q.dip, q.dport]).toEqual(['192.168.10.101', SRV_IP, 53]);
    expect(q.flags).toEqual(['rd']);
    expect(a.flags).toEqual(['qr', 'aa', 'rd', 'ra']);
    expect(a.id).toBe(q.id);
    expect(f.sc.log.at(-1)).toContain('query: intranet.escuela.lab IN A +');
  });
  it('un nombre corto se completa con el dominio de búsqueda', () => {
    const f = lookup(school(), 'pc-a', 'intranet');
    expect(f.res).toBe('ok');
    expect(f.qname).toBe('intranet.escuela.lab');
    expect(f.tried).toEqual(['intranet.escuela.lab']);
    const g = lookup(school({ a: { search: undefined } }), 'pc-a', 'intranet');
    expect(g.res).toBe('nx');
  });
  it('un nombre mal escrito da NXDOMAIN con el SOA de la zona', () => {
    const f = lookup(school(), 'pc-a', 'intarnet.escuela.lab');
    expect(f.res).toBe('nx');
    expect(f.ns[0].type).toBe('SOA');
    expect(f.tried).toEqual(['intarnet.escuela.lab', 'intarnet.escuela.lab.escuela.lab']);
  });
  it('un CNAME de la zona se sigue hasta la IP', () => {
    const f = lookup(school(), 'pc-a', 'www.escuela.lab');
    expect(f.an.map((r) => r.type)).toEqual(['CNAME', 'A']);
    expect(f.ip).toBe(WEB_IP);
  });
  it('MX, AAAA y NODATA', () => {
    expect(lookup(school(), 'pc-a', 'escuela.lab', 'MX', 'dig').an[0]).toMatchObject({ type: 'MX', value: 'correo.escuela.lab', pri: 10 });
    expect(lookup(school(), 'pc-a', 'intranet.escuela.lab', 'AAAA', 'dig').an[0].value).toBe('fd00:10::20');
    const f = lookup(school(), 'pc-a', 'pc-a.escuela.lab', 'MX', 'dig');
    expect(f.res).toBe('nodata');
  });
  it('la resolución inversa usa la zona in-addr.arpa', () => {
    const f = lookup(school(), 'pc-a', '192.168.10.20', 'PTR', 'dig');
    expect(f.qname).toBe('20.10.168.192.in-addr.arpa');
    expect(f.an[0]).toMatchObject({ type: 'PTR', value: 'intranet.escuela.lab' });
    expect(lookup(school(), 'pc-a', '192.168.10.30', 'PTR', 'dig').res).toBe('nx');
  });
});

describe('la jerarquía de Internet', () => {
  it('www.umcc.cu: raíz, TLD .cu y autoritativo, y luego a la caché', () => {
    const f = lookup(school(), 'pc-a', 'www.umcc.cu');
    expect(f.res).toBe('ok');
    expect(f.ip).toBe('203.0.113.80');
    expect(f.src).toBe('recursion');
    expect(f.contacted).toEqual(['root', 'tld-cu', 'umcc']);
    expect(kinds(f)).toEqual(['query', 'query', 'referral', 'query', 'referral', 'query', 'answer', 'answer']);
    const ref = f.msgs[2];
    expect(ref.ns[0]).toMatchObject({ name: 'cu', type: 'NS', value: 'ns.nic.cu' });
    expect(ref.ar[0]).toMatchObject({ name: 'ns.nic.cu', value: '203.0.113.2' });
    expect(f.msgs[6].flags).toContain('aa');
    expect(f.msgs[7].flags).not.toContain('aa');
    expect(f.ms).toBeGreaterThan(100);
    const c = srvCache(f.sc);
    expect(c.find((e) => e.name === 'www.umcc.cu' && e.type === 'A')?.ttl).toBe(300);
    expect(c.find((e) => e.name === 'cu' && e.type === 'NS')).toBeTruthy();
    expect(c.find((e) => e.name === 'umcc.cu' && e.type === 'NS')?.glue?.[0].value).toBe('203.0.113.10');
    // la segunda vez sale de la caché, con el TTL que le queda
    const g = lookup(tick(f.sc, 60).sc, 'pc-b', 'www.umcc.cu');
    expect(g.src).toBe('cache');
    expect(g.contacted).toEqual([]);
    expect(g.an[0].ttl).toBe(240);
  });
  it('con la delegación en caché se salta la raíz y el TLD', () => {
    const f = lookup(school(), 'pc-a', 'www.umcc.cu');
    const g = lookup(f.sc, 'pc-a', 'moodle.umcc.cu');
    expect(g.contacted).toEqual(['umcc']);
    expect(g.start).toBe('umcc.cu');
    expect(g.ip).toBe('203.0.113.81');
  });
  it('cuando caduca el TTL vuelve a preguntar', () => {
    const f = lookup(school(), 'pc-a', 'www.umcc.cu');
    const t = tick(f.sc, 301);
    expect(t.exp.some((e) => e.who === 'srv' && e.name === 'www.umcc.cu')).toBe(true);
    const g = lookup(t.sc, 'pc-a', 'www.umcc.cu');
    expect(g.src).toBe('recursion');
    expect(g.contacted).toEqual(['umcc']);
  });
  it('un CNAME que cruza de zona: www.example.com → example.com', () => {
    const f = lookup(school(), 'pc-a', 'www.example.com');
    expect(f.an.map((r) => `${r.name} ${r.type}`)).toEqual(['www.example.com CNAME', 'example.com A']);
    expect(f.contacted).toEqual(['root', 'tld-com', 'example']);
  });
  it('un dominio que no existe: lo dice el TLD, y se guarda la respuesta negativa', () => {
    const f = lookup(school(), 'pc-a', 'umc.cu');
    expect(f.res).toBe('nx');
    expect(f.contacted).toEqual(['root', 'tld-cu']);
    expect(srvCache(f.sc).find((e) => e.name === 'umc.cu')?.rcode).toBe('NXDOMAIN');
  });
  it('dig +trace: el propio equipo pregunta de la raíz hacia abajo', () => {
    const f = traceFlow(school(), 'pc-a', 'www.umcc.cu');
    expect(f.res).toBe('ok');
    expect(f.msgs.filter((m) => m.qr && m.from !== 'srv').map((m) => m.from)).toEqual(['root', 'tld-cu', 'umcc']);
    expect(srvCache(f.sc)).toEqual([]);
  });
});

describe('cuando falla', () => {
  it('con named parado: puerto cerrado; con una IP sin servidor: tiempo agotado', () => {
    const f = lookup(school({ srvOn: false }), 'pc-a', 'intranet.escuela.lab');
    expect(f.res).toBe('refused');
    const g = lookup(school({ a: { ns: ['192.168.10.50'] } }), 'pc-a', 'intranet.escuela.lab');
    expect(g.res).toBe('timeout');
    expect(g.ms).toBeGreaterThanOrEqual(5000);
    expect(lookup(school({ a: { ns: [] } }), 'pc-a', 'intranet').res).toBe('noserver');
  });
  it('si el primer servidor no contesta, prueba el segundo', () => {
    const f = lookup(school({ a: { ns: ['192.168.10.50', SRV_IP] } }), 'pc-a', 'intranet.escuela.lab');
    expect(f.res).toBe('ok');
    expect(f.server).toBe(SRV_IP);
  });
  it('sin Internet: lo de la escuela funciona y lo de fuera da SERVFAIL', () => {
    const sc = school({ wan: false });
    expect(lookup(sc, 'pc-a', 'intranet.escuela.lab').res).toBe('ok');
    const f = lookup(sc, 'pc-a', 'www.umcc.cu');
    expect(f.res).toBe('servfail');
    expect(f.sc.log.some((l) => l.includes('SERVFAIL'))).toBe(true);
  });
  it('un autoritativo caído también es SERVFAIL', () => {
    expect(lookup(school({ down: ['umcc'] }), 'pc-a', 'www.umcc.cu').res).toBe('servfail');
    expect(lookup(school({ down: ['umcc'] }), 'pc-a', 'www.example.com').res).toBe('ok');
  });
  it('sin recursión: la zona propia sí, lo de fuera REFUSED', () => {
    const sc = school({ recursion: false });
    expect(lookup(sc, 'pc-a', 'intranet.escuela.lab').res).toBe('ok');
    const f = lookup(sc, 'pc-a', 'www.umcc.cu', 'A', 'dig');
    expect(f.res).toBe('refused');
    expect(f.noRa).toBe(true);
    expect(f.sc.log.at(-1)).toContain('denied');
  });
});

describe('hosts y la caché de Windows', () => {
  it('el archivo hosts va antes que el DNS, pero dig no lo mira', () => {
    const sc = school({ a: { hosts: [['intranet.escuela.lab', '192.168.10.99']] } });
    const f = lookup(sc, 'pc-a', 'intranet.escuela.lab');
    expect(f.src).toBe('hosts');
    expect(f.ip).toBe('192.168.10.99');
    expect(f.msgs).toEqual([]);
    expect(lookup(sc, 'pc-a', 'intranet.escuela.lab', 'A', 'dig').ip).toBe(WEB_IP);
  });
  it('Windows guarda la respuesta y la usa aunque el registro cambie', () => {
    const f = lookup(school(), 'pc-b', 'intranet.escuela.lab');
    expect(n(f.sc, 'pc-b').cache[0]).toMatchObject({ name: 'intranet.escuela.lab', type: 'A' });
    const sc = f.sc;
    setRR(sc, 'fwd', 'intranet.escuela.lab', 'A', '192.168.10.21');
    const g = lookup(sc, 'pc-b', 'intranet.escuela.lab');
    expect(g.src).toBe('client-cache');
    expect(g.ip).toBe(WEB_IP);
    // nslookup no usa la caché del sistema
    expect(lookup(sc, 'pc-b', 'intranet.escuela.lab', 'A', 'nslookup').ip).toBe('192.168.10.21');
    // al caducar, la respuesta nueva
    expect(lookup(tick(sc, 3601).sc, 'pc-b', 'intranet.escuela.lab').ip).toBe('192.168.10.21');
  });
  it('Windows también guarda los «no existe»', () => {
    const f = lookup(school(), 'pc-b', 'intarnet.escuela.lab');
    const g = lookup(f.sc, 'pc-b', 'intarnet.escuela.lab');
    expect(g.src).toBe('client-cache');
    expect(g.res).toBe('nx');
  });
  it('preparar escenarios con preguntas previas', () => {
    const sc = school({ warm: [['pc-b', 'intranet.escuela.lab']] });
    expect(n(sc, 'pc-b').cache.length).toBeGreaterThan(0);
    expect(sc.seq).toBe(0);
  });
});

describe('editar una zona', () => {
  const z = () => zoneById(school(), 'fwd')!;
  const rr = (name: string, type: RR['type'], value: string, pri?: number): RR => ({ name, type, value, ttl: 3600, ...(pri != null ? { pri } : {}) });
  it('nombres relativos y con punto', () => {
    expect(fqdnIn(z(), '@')).toBe('escuela.lab');
    expect(fqdnIn(z(), 'biblioteca')).toBe('biblioteca.escuela.lab');
    expect(fqdnIn(z(), 'www.umcc.cu.')).toBe('www.umcc.cu');
    expect(relOf(z(), 'intranet.escuela.lab')).toBe('intranet');
    expect(relOf(z(), 'escuela.lab')).toBe('@');
    const rev = zoneById(school(), 'rev')!;
    expect(fqdnIn(rev, '30')).toBe('30.10.168.192.in-addr.arpa');
  });
  it('rechaza lo que no vale', () => {
    expect(checkRR(z(), rr('biblioteca.escuela.lab', 'A', '192.168.10.30'))).toBe('');
    expect(checkRR(z(), rr('biblioteca.escuela.lab', 'A', '192.168.10.300'))).toMatch(/IPv4/);
    expect(checkRR(z(), rr('escuela.lab', 'MX', '192.168.10.5', 10))).toMatch(/no a una IP/);
    expect(checkRR(z(), rr('intranet.escuela.lab', 'CNAME', 'pc-a.escuela.lab'))).toMatch(/tiene que estar solo/);
    expect(checkRR(z(), rr('www.escuela.lab', 'A', '192.168.10.9'))).toMatch(/alias/);
    expect(checkRR(z(), rr('escuela.lab', 'CNAME', 'intranet.escuela.lab'))).toMatch(/@/);
    expect(checkRR(z(), rr('otra.cosa', 'A', '1.2.3.4'))).toMatch(/no es de la zona/);
    expect(checkRR(z(), rr('x.escuela.lab', 'PTR', 'pc-a.escuela.lab'))).toMatch(/inversa/);
    expect(checkRR(z(), rr('escuela.lab', 'MX', 'www.escuela.lab', 10))).toMatch(/alias/);
    expect(checkRR(z(), rr('intranet.escuela.lab', 'A', WEB_IP))).toMatch(/ya existe/);
  });
  it('la serie sube con la fecha y el archivo de zona se escribe como en BIND', () => {
    const zz = z();
    expect(bump(zz, 0)).toBe(2026121402);
    expect(bump(zz, 86400)).toBe(2026121501);
    const txt = zoneText(zz).join('\n');
    expect(txt).toContain('$ORIGIN escuela.lab.');
    expect(txt).toMatch(/@\s+IN {2}MX\s+10 correo\.escuela\.lab\./);
    expect(txt).toMatch(/www\s+IN {2}CNAME {2}intranet\.escuela\.lab\./);
    expect(txt).toContain('2026121501 ; serie');
  });
  it('un registro nuevo se resuelve al momento (el servidor es autoritativo)', () => {
    const sc = school({ edit: (s) => setRR(s, 'fwd', 'biblioteca.escuela.lab', 'A', '192.168.10.30') });
    expect(lookup(sc, 'pc-a', 'biblioteca').ip).toBe('192.168.10.30');
    const s2 = school({ edit: (s) => delRR(s, 'fwd', 'intranet.escuela.lab') });
    expect(lookup(s2, 'pc-a', 'intranet.escuela.lab').res).toBe('nx');
    expect(lookup(s2, 'pc-a', 'www.escuela.lab').res).toBe('nx');
  });
  it('authAnswer: referencia con glue desde la raíz', () => {
    const root = n(school(), 'root').srv!.zones[0];
    const a = authAnswer(root, 'www.umcc.cu', 'A');
    expect(a.ref).toBe(true);
    expect(a.ns[0].value).toBe('ns.nic.cu');
    expect(a.ar[0].value).toBe('203.0.113.2');
    expect(authAnswer(root, 'escuela.lab', 'A').rcode).toBe('NXDOMAIN');
  });
});

describe('utilidades', () => {
  it('nombres inversos, reloj y duraciones', () => {
    expect(revName('192.168.10.20')).toBe('20.10.168.192.in-addr.arpa');
    expect(ipFromRev('20.10.168.192.in-addr.arpa')).toBe('192.168.10.20');
    expect(clock(0)).toBe('lun 08:00');
    expect(clock(305, true)).toBe('lun 08:05:05');
    expect(dur(260)).toBe('4 min 20 s');
    expect(dur(86400)).toBe('1 d');
  });
  it('no cambia la escena de entrada', () => {
    const sc = school();
    const before = JSON.stringify(sc);
    lookup(sc, 'pc-a', 'www.umcc.cu');
    tick(sc, 100);
    expect(JSON.stringify(sc)).toBe(before);
  });
});
