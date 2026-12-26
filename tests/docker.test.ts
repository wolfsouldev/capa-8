import { describe, expect, it } from 'vitest';
import { alloc, connect, ct, disconnect, duText, go, mkNet, natText, net, parsePub, pick, recreate, record, resolve, rmNet, run, runText, start, stop, type Dk } from '../src/engine/dk';
import { down, parse, up, yaml } from '../src/engine/dkyml';
import { API, BOX, DB, GOOD, host, p, rule, WEB } from '../src/labs/docker/scene';

const code = (S: Dk, a: string, b: string, s: 'ping' | 'tcp' = 'tcp') => go(S, a, b, s).code;
const ps = (S: Dk, a: string, b: string, s: 'ping' | 'tcp' = 'tcp') => go(S, a, b, s).st.map((x) => x.p);

describe('la red bridge de siempre', () => {
  const S = host({ cts: [WEB(), BOX()] });
  it('por dirección sí, por nombre no, y desde fuera nada', () => {
    expect([ct(S, 'web')!.nets[0].ip, ct(S, 'caja')!.nets[0].ip]).toEqual(['172.17.0.2', '172.17.0.3']);
    expect(ps(S, 'caja', 'i:web', 'ping')).toEqual(['n:bridge', 'c:web']);
    expect(code(S, 'caja', 'n:web')).toBe('name');
    expect(code(S, 'pc', 'i:web')).toBe('noroute');
    expect(code(S, 'pc', 'h:80')).toBe('noport');
    expect(code(S, 'srv', 'i:web')).toBe('ok');
  });
  it('sale a Internet con la dirección del servidor', () => {
    const r = go(S, 'caja', 'inet');
    expect(r.nat).toBe('masq');
    expect(r.st.map((x) => x.p)).toEqual(['n:bridge', 'du', 'nat', 'ens', 'r1', 'inet']);
    expect(r.st.find((x) => x.p === 'ens')!.l).toBe('de 10.34.30.20');
  });
});
describe('redes propias', () => {
  it('dan nombre, y el nombre sigue aunque cambie la dirección', () => {
    const S = host({ nets: [{ id: 'tienda' }], cts: [WEB({ nets: ['tienda'] }), BOX({ nets: ['tienda'] })] });
    expect(net(S, 'tienda')!.sub).toBe('172.18.0.0/16');
    expect(code(S, 'caja', 'n:web')).toBe('ok');
    stop(S, 'web');
    expect(code(S, 'caja', 'n:web')).toBe('name');
    run(S, DB({ nets: ['tienda'] }));
    expect(ct(S, 'bd')!.nets[0].ip).toBe('172.18.0.2');
    start(S, 'web');
    expect(resolve(S, 'caja', 'web').ip).toBe('172.18.0.4');
    expect(code(S, 'caja', 'n:web')).toBe('ok');
  });
  it('están separadas entre sí, y un contenedor puede estar en dos', () => {
    const S = host({ nets: [{ id: 'a' }, { id: 'b', internal: true }], cts: [WEB({ nets: ['a'] }), DB({ nets: ['b'] }), API({ nets: ['a'] })] });
    expect(code(S, 'web', 'i:bd')).toBe('iso');
    expect(code(S, 'web', 'n:bd')).toBe('name');
    expect(connect(S, 'b', 'api')).toBeNull();
    expect(code(S, 'api', 'n:bd')).toBe('ok');
    expect(code(S, 'bd', 'inet')).toBe('internal');
    expect(code(S, 'api', 'inet')).toBe('ok');
    expect(rmNet(S, 'b')![0]).toContain('active endpoints');
    disconnect(S, 'b', 'api');
    expect(code(S, 'api', 'n:bd')).toBe('name');
  });
  it('no se pisan, y el reparto se puede cambiar', () => {
    const S = host();
    expect(mkNet(S, { id: 'x', sub: '172.17.5.0/24' })![0]).toContain('overlaps');
    expect(mkNet(S, { id: 'x', sub: '10.1.1.5/24' })).not.toBeNull();
    S.pool = '10.200.0.0/16';
    expect(pick(S)).toBe('10.200.0.0/24');
    mkNet(S, { id: 'x' });
    expect(net(S, 'x')!.gw).toBe('10.200.0.1');
    expect(pick(S)).toBe('10.200.1.0/24');
  });
});
describe('publicar puertos', () => {
  it('hace DNAT, y cada puerto del servidor es de uno solo', () => {
    const S = host({ cts: [WEB({ pub: [p(8080, 80)] })] });
    const r = go(S, 'pc', 'h:8080');
    expect(r.ok).toBe(true);
    expect(r.st.map((x) => x.p)).toEqual(['r1', 'ens', 'nat', 'du', 'n:bridge', 'c:web']);
    expect(go(S, 'web', 'inet').st.map((x) => x.p)).toEqual(['n:bridge', 'du', 'nat', 'ens', 'r1', 'inet']);
    expect(r.st.at(-1)!.d).toBe('172.17.0.2:80');
    expect(natText(S).at(-1)).toBe('-A DOCKER ! -i docker0 -p tcp --dport 8080 -j DNAT --to-destination 172.17.0.2:80');
    expect(run(S, { id: 'otra', img: 'nginx', pub: [p(8080, 80)] })![0]).toContain('already allocated');
    expect(ct(S, 'otra')!.on).toBe(false);
  });
  it('los dos fallos típicos: el puerto de dentro y escuchar solo en localhost', () => {
    const S = host({ cts: [API({ pub: [p(3000, 80)], lo: true })] });
    expect(code(S, 'pc', 'h:3000')).toBe('wrongport');
    recreate(S, 'api', { pub: [p(3000, 3000)] });
    expect(code(S, 'pc', 'h:3000')).toBe('bind');
    recreate(S, 'api', { lo: false });
    expect(code(S, 'pc', 'h:3000')).toBe('ok');
  });
  it('en 127.0.0.1 solo entra el servidor', () => {
    const S = host({ cts: [DB({ pub: [p(5432, 5432, '127.0.0.1')] })] });
    expect(code(S, 'pc', 'h:5432')).toBe('pub127');
    expect(code(S, 'srv', 'l:5432')).toBe('ok');
    expect(code(S, 'pc', 'l:5432')).toBe('lo');
    expect(parsePub('127.0.0.1:5432:5432')).toEqual(p(5432, 5432, '127.0.0.1'));
    expect(parsePub('80')).toBeNull();
  });
  it('localhost, dentro de un contenedor, es él mismo', () => {
    const S = host({ nets: [{ id: 't' }], cts: [DB({ nets: ['t'] }), API({ nets: ['t'], env: 'localhost', pub: [p(3000, 3000)] })] });
    const r = go(S, 'pc', 'h:3000');
    expect([r.code, r.sub!.r.code]).toEqual(['app', 'lo']);
    recreate(S, 'api', { env: 'bd' });
    expect(go(S, 'pc', 'h:3000').ok).toBe(true);
  });
});
describe('cortafuegos', () => {
  it('ufw no ve lo publicado; DOCKER-USER sí', () => {
    const S = host({ ufw: [22], cts: [DB({ pub: [p(5432, 5432)] })] });
    expect(go(S, 'pc', 'h:5432').why).toContain('ni se ha enterado');
    expect(code(S, 'pc', 'h:9000')).toBe('ufw');
    S.du = [rule('RETURN', '10.34.10.0/24'), rule('DROP')];
    expect(code(S, 'pc', 'h:5432')).toBe('ok');
    expect(code(S, 'bib', 'h:5432')).toBe('du');
    expect(duText(S)[0]).toContain('ESTABLISHED');
  });
  it('en modo host sí manda ufw', () => {
    const S = host({ ufw: [22], cts: [WEB({ mode: 'host' })] });
    expect(code(S, 'pc', 'h:80')).toBe('ufw');
    S.ufw.allow.push(80);
    expect(ps(S, 'pc', 'h:80')).toEqual(['r1', 'ens', 'ufw', 'host', 'c:web']);
    expect(connect(S, 'bridge', 'web')![0]).toContain('namespace');
    expect(run(S, WEB({ id: 'w2', mode: 'host' }))![0]).toContain('in use');
  });
});
describe('macvlan, none y choques', () => {
  it('macvlan: con dirección propia, y sin hablarse con su servidor', () => {
    const S = host({ nets: [{ id: 'lan', drv: 'macvlan', range: '10.34.30.200/29' }], cts: [WEB({ nets: ['lan'] })] });
    expect(ct(S, 'web')!.nets[0].ip).toBe('10.34.30.200');
    expect(code(S, 'pc', 'i:web')).toBe('ok');
    expect(code(S, 'srv', 'i:web')).toBe('mac');
    expect(code(S, 'web', 'h:22')).toBe('mac');
    expect(code(S, 'web', 'inet')).toBe('ok');
    expect(alloc(S, net(S, 'lan')!)).toBe('10.34.30.201');
  });
  it('none: solo él', () => {
    const S = host({ cts: [BOX({ mode: 'none' })] });
    expect(code(S, 'caja', 'inet')).toBe('none');
    expect(code(S, 'srv', 'i:caja', 'ping')).toBe('none');
  });
  it('una red de Docker encima de una red de verdad deja fuera a esa gente', () => {
    const S = host({ nets: [{ id: 'proy' }], cts: [WEB({ nets: ['proy'], pub: [p(80, 80)] })] });
    expect(code(S, 'pc', 'h:80')).toBe('ok');
    expect(code(S, 'bib', 'h:80')).toBe('clash');
    expect(code(S, 'bib', 'h:22')).toBe('clash');
    expect(code(S, 'web', 'bib', 'ping')).toBe('clash');
    stop(S, 'web');
    rmNet(S, 'proy');
    expect(code(S, 'bib', 'h:22')).toBe('ok');
  });
});
describe('compose', () => {
  it('lee el archivo y lo levanta', () => {
    const S = host({ yml: GOOD });
    expect(up(S).ok).toBe(true);
    expect(S.nets.map((n) => n.id)).toEqual(['bridge', 'tienda_frente', 'tienda_datos']);
    const r = go(S, 'pc', 'h:80');
    expect([r.ok, r.sub!.from, r.sub!.r.sub!.from]).toEqual([true, 'web', 'api']);
    expect(code(S, 'web', 'n:bd')).toBe('name');
    expect(up(S).ok).toBe(true);
    record(S, r);
    expect(S.cap.some((c) => c.i === 'ens18')).toBe(true);
    down(S);
    expect([S.cts.length, S.nets.length]).toEqual([0, 1]);
  });
  it('avisa de los fallos de siempre', () => {
    expect(parse('services:\n  web:\n    image: nginx\n    ports: 80:80\n').err).toContain('lista');
    expect(parse('services:\n  web:\n    image: nginx\n    networks: [x]\n').err).toContain('undefined network');
    expect(parse('services:\n\tweb:\n').err).toContain('tabuladores');
    expect(parse('services:\n  web:\n    image: nginx\n      ports:\n').err).toContain('línea 4');
    expect(parse('services:\n  web:\n    image:nginx\n').err).toContain('espacio');
    expect(parse('').err).toBeTruthy();
    expect(yaml('a:\n- 1\n- b: 2\n  c: 3\n')).toEqual({ a: ['1', { b: '2', c: '3' }] });
    const S = host({ yml: 'services:\n  a:\n    image: nginx\n    ports: ["80:80"]\n  b:\n    image: nginx\n    ports: ["80:80"]\n' });
    expect(up(S).out.at(-1)![1]).toBe('err');
    expect(S.cts.map((c) => c.on)).toEqual([true, false]);
  });
  it('la orden equivalente', () => {
    expect(runText(ct(host({ cts: [WEB({ pub: [p(8080, 80)], env: 'api:3000' })] }), 'web')!)).toBe('docker run -d --name web -p 8080:80 -e BACKEND=api:3000 nginx:1.29');
  });
});
