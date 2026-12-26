// Módulo 27: redes en Docker. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev } from '../../labs/docker/store.svelte';
import { BIB, ct, eats, go, net, okIp, published, type Svc } from '../../engine/dk';
import { parse, PROJ } from '../../engine/dkyml';
import { API, BOX, DB, GOOD, host, p, rule, WEB, type Opt } from '../../labs/docker/scene';

const S = (o: Opt = {}) => () => host(o);
const N = () => G.S;
const ok = (a: string, b: string, s: Svc = 'tcp') => go(N(), a, b, s).ok;
const code = (a: string, b: string, s: Svc = 'tcp') => go(N(), a, b, s).code;
const inn = (c: string, n: string) => !!ct(N(), c)?.nets.some((a) => a.net === n);
const only = (c: string, ...n: string[]) => { const l = ct(N(), c)?.nets.map((a) => a.net) ?? []; return l.length === n.length && n.every((x) => l.includes(x)); };
const on = (c: string) => !!ct(N(), c)?.on;
const pub = (c: string, h: number, i: number) => !!ct(N(), c)?.on && ct(N(), c)!.pub.some((x) => x.h === h && x.c === i);
/** los puertos que se ven desde fuera */
const open = () => [...new Set(N().cts.flatMap((c) => (c.on && c.mode === 'net' ? c.pub.filter((x) => x.ip !== '127.0.0.1').map((x) => x.h) : [])))].filter((h) => published(N(), h).length);
const FT = '#dkfrom,#dkto,#dkport,#dkgo';
const C = (id: string) => `[data-node="c:${id}"]`;
const T = { nets: ['tienda'] };
const TI = [{ id: 'tienda' }];
/** con números que no chocan con la biblioteca */
const TI10 = [{ id: 'tienda', sub: '10.200.0.0/24' }];

export const LESSONS: Lesson[] = [
  {
    id: 'd1', title: 'Una red dentro del servidor', th: 'cont', view: 'lab', setup: S({ cts: [WEB(), BOX()] }),
    intro: `<p>Un <b>contenedor</b> es un programa que corre en el servidor, pero con su propia red: su tarjeta, su dirección y sus rutas. No ve las del servidor.</p><p>Docker lo enchufa con un cable virtual (<b>veth</b>) a un switch hecho con software, <code>docker0</code>. Esa red usa la <code>172.17.0.0/16</code>, y solo existe ahí dentro.</p>`,
    points: [['cont', 'Cada uno, con su red.'], ['switch', 'docker0 es un switch.'], ['nat', 'Para salir, NAT.']],
    steps: [
      { t: 'De <b>caja</b> a <b>web, por dirección</b>, puerto 80. Va directo por el bridge.', ok: () => gev.has('ok-caja-i:web'), where: 'lab', focus: FT },
      { t: 'Ahora de <b>tu PC</b> a <b>web, por dirección</b>. R1 no conoce esa red.', ok: () => gev.has('t-pc-i:web-noroute'), where: 'lab', focus: FT },
      { t: 'De <b>caja</b> a <b>Internet</b>. Fíjate en la dirección cuando pasa por el NAT.', ok: () => gev.has('ok-caja-inet'), where: 'lab', focus: FT },
      { t: 'Pulsa <b>NAT de Docker</b> en el mapa y busca la línea <code>MASQUERADE</code>.', ok: () => gev.has('sel-nat'), where: 'lab', focus: '[data-node="nat"]' },
      { t: 'En la <b>terminal del servidor</b>, escribe <code>ip -br a</code>. Ahí están <code>docker0</code> y los dos <code>veth</code>.', ok: () => gev.has('ip-a'), where: 'term', focus: 'input[aria-label="Orden"]' },
    ],
    quiz: [
      { q: 'Un contenedor con la 172.17.0.2 abre una web de Internet. ¿Qué dirección ve la web?', opts: ['172.17.0.2', 'La del servidor, y luego la que ponga el router de la empresa', 'La de docker0'], a: 1, why: 'El servidor hace NAT a sus contenedores, igual que tu router hace con tu casa.' },
      { q: '¿Por qué tu PC no puede abrir la 172.17.0.2?', opts: ['Porque hay un cortafuegos', 'Porque esa red solo existe dentro del servidor: el router no la conoce'], a: 1, why: 'Docker no le cuenta sus redes a nadie. Para entrar hay que publicar un puerto.' },
    ],
    outro: 'Has usado direcciones a mano. Con Docker eso no se hace, y ahora verás por qué.',
  },
  {
    id: 'd2', title: 'Llamarse por el nombre', th: 'dns', view: 'lab', setup: S({ cts: [WEB(), BOX()] }),
    intro: `<p>La dirección de un contenedor <b>cambia</b>: al parar la suelta, y al arrancar coge la primera libre. Lo que no cambia es su <b>nombre</b>.</p><p>Docker tiene un DNS para eso, pero <b>no funciona en la red bridge de siempre</b>. Hay que crear una red propia, que es una línea.</p>`,
    points: [['ipnet', 'La dirección cambia.'], ['dns', 'El nombre se queda.'], ['build', 'Hace falta una red tuya.']],
    steps: [
      { t: 'De <b>caja</b> a <b>web, por nombre</b>. No la conoce.', ok: () => gev.has('t-caja-n:web-name'), where: 'lab', focus: FT },
      { t: 'En <b>Docker</b>, crea una red que se llame <code>tienda</code>.', ok: () => !!net(N(), 'tienda'), where: 'host', focus: '[data-net-id],[data-net-go]' },
      { t: 'En el mapa, pulsa <b>web</b> y marca <code>tienda</code>. Después, lo mismo con <b>caja</b>.', ok: () => inn('web', 'tienda') && inn('caja', 'tienda'), where: 'lab', focus: `${C('web')},${C('caja')},[data-c-net="tienda"]` },
      { t: 'Repite: de <b>caja</b> a <b>web, por nombre</b>.', ok: () => gev.has('ok-caja-n:web'), where: 'lab', focus: FT },
      { t: 'Abre la terminal de <b>dentro de caja</b> y mira a quién pregunta: <code>cat /etc/resolv.conf</code>.', ok: () => gev.has('resolv'), where: 'term', focus: '[data-term-pick],input[aria-label="Orden"]' },
    ],
    quiz: [
      { q: 'Dos contenedores en la red <code>bridge</code> de siempre. ¿Se encuentran por el nombre?', opts: ['Sí', 'No: solo por la dirección'], a: 1, why: 'El DNS entre contenedores solo está en las redes que creas tú.' },
      { q: '¿Qué es <code>127.0.0.11</code> dentro de un contenedor?', opts: ['Su propia dirección', 'El DNS de Docker', 'El servidor'], a: 1, why: 'Contesta los nombres de sus redes, y lo demás lo pregunta fuera.' },
    ],
    outro: 'Entre ellos ya se hablan. Falta que alguien de fuera pueda entrar.',
  },
  {
    id: 'd3', title: 'Publicar un puerto', th: 'gw', view: 'lab', setup: S({ nets: TI, cts: [WEB(T)] }),
    intro: `<p>Para que se entre desde fuera, el servidor presta uno de sus puertos. Con <code>-p 8080:80</code>, lo que llegue al <b>8080 del servidor</b> va al <b>80 del contenedor</b>. Primero el de fuera, luego el de dentro.</p><p>Por debajo es un <b>DNAT</b>, lo mismo que abrir puertos en el router de casa.</p>`,
    points: [['gw', 'Fuera : dentro.'], ['nat', 'Es un DNAT.'], ['lock', 'Un puerto, un dueño.']],
    steps: [
      { t: 'De <b>tu PC</b> al <b>servidor</b>, puerto <code>8080</code>. No hay nadie.', ok: () => gev.has('t-pc-h:8080-noport'), where: 'lab', focus: FT },
      { t: 'Pulsa <b>web</b> y publica <code>8080:80</code>.', ok: () => pub('web', 8080, 80), where: 'lab', focus: `${C('web')},[data-c-pub]` },
      { t: 'Prueba otra vez y mira cómo cambia el destino en el NAT.', ok: () => gev.has('ok-pc-h:8080'), where: 'lab', focus: FT },
      { t: 'En <b>Docker</b>, crea otro nginx, <code>web2</code>, en la red <code>tienda</code> y con el mismo <code>8080:80</code>. No le deja.', ok: () => gev.has('port-taken'), where: 'host', focus: '[data-new-id],[data-new-net],[data-new-pub],[data-new-go]' },
      { t: 'Abre la ficha de <b>web2</b>, dale el <code>8081:80</code> y pruébalo desde tu PC.', ok: () => pub('web2', 8081, 80) && gev.has('ok-pc-h:8081'), where: 'lab', focus: `${C('web2')},[data-c-pub],${FT}` },
    ],
    quiz: [
      { q: 'Quieres ver en el puerto 9000 del servidor un programa que dentro escucha en el 3000. ¿Qué escribes?', opts: ['-p 3000:9000', '-p 9000:3000'], a: 1, why: 'Fuera primero, dentro después.' },
      { q: 'Dos contenedores que escuchan en el 80. ¿Pueden estar a la vez?', opts: ['Sí: cada uno tiene su red. Lo que no se puede repetir es el puerto del servidor', 'No'], a: 0, why: 'Dentro no se estorban. Fuera, cada puerto es de uno.' },
    ],
    outro: 'Funciona a la primera porque los números estaban bien. No siempre pasa.',
  },
  {
    id: 'd4', title: 'Publicado, y no va', th: 'broken', view: 'lab', setup: S({ nets: TI, cts: [API({ ...T, pub: [p(3000, 80)], lo: true })] }),
    intro: `<p>El contenedor está en marcha, el puerto publicado, y la web no abre. Casi siempre es una de estas dos cosas.</p><p>Una: el número <b>de dentro</b> no es el que usa el programa. Otra: el programa solo escucha en <code>127.0.0.1</code>, que dentro de un contenedor es <b>él mismo</b>. Aquí están las dos.</p>`,
    points: [['port', 'El de dentro, el del programa.'], ['listen', 'Escuchar en 0.0.0.0.'], ['syslog', 'docker logs lo dice.']],
    steps: [
      { t: 'De <b>tu PC</b> al <b>servidor</b>, puerto <code>3000</code>. Llega al contenedor y rebota.', ok: () => gev.has('t-pc-h:3000-wrongport'), where: 'lab', focus: FT },
      { t: 'La aplicación escucha en el 3000. Pulsa <b>api</b> y corrige el puerto: <code>3000:3000</code>.', ok: () => pub('api', 3000, 3000), where: 'lab', focus: `${C('api')},[data-c-pub]` },
      { t: 'Prueba otra vez. Sigue sin ir, por otro motivo.', ok: () => gev.has('t-pc-h:3000-bind'), where: 'lab', focus: FT },
      { t: 'En la terminal del servidor, <code>docker logs api</code>. Mira dónde escucha.', ok: () => gev.has('logs-api'), where: 'term', focus: 'input[aria-label="Orden"]' },
      { t: 'En la ficha de <b>api</b>, haz que escuche en <code>0.0.0.0</code>.', ok: () => ct(N(), 'api')?.lo === false, where: 'lab', focus: `${C('api')},[data-c-lo]` },
      { t: 'Y ahora sí, desde tu PC.', ok: () => gev.has('ok-pc-h:3000'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'En tu portátil la aplicación iba, y en el contenedor no contesta. En el registro pone «listening on 127.0.0.1:5173». ¿Qué pasa?', opts: ['El puerto está ocupado', 'Solo acepta conexiones de sí misma', 'Falta Internet'], a: 1, why: 'Muchos servidores de desarrollo hacen eso. Se arranca con --host 0.0.0.0.' },
      { q: '«Connection refused» y «timed out» no son lo mismo. ¿Cuál dice que has llegado, pero no hay nadie en ese puerto?', opts: ['Connection refused', 'Timed out'], a: 0, why: 'Rechazar es contestar. Si se agota el tiempo, el paquete se ha perdido o alguien lo tira.' },
    ],
    outro: 'La misma trampa de localhost vuelve cuando un contenedor llama a otro.',
  },
  {
    id: 'd5', title: 'localhost es él mismo', th: 'loop', view: 'lab', setup: S({ nets: TI, cts: [API({ ...T, env: 'localhost', pub: [p(3000, 3000)] }), DB(T)] }),
    intro: `<p>En tu portátil, la aplicación busca la base de datos en <code>localhost</code> y la encuentra. La metes en un contenedor y deja de ir.</p><p>Cada contenedor tiene <b>su propio localhost</b>. La base de datos está en otro, así que hay que llamarla por su nombre: <code>bd</code>.</p>`,
    points: [['loop', 'localhost: yo mismo.'], ['dns', 'A los demás, por su nombre.'], ['port', 'Con su puerto de dentro.']],
    steps: [
      { t: 'De <b>tu PC</b> al <b>servidor</b>, puerto <code>3000</code>. Contesta, pero con un error 500.', ok: () => gev.has('t-pc-h:3000-app'), where: 'lab', focus: FT },
      { t: 'Compruébalo desde dentro: de <b>api</b> a <b>localhost</b>, puerto <code>5432</code>.', ok: () => gev.has('t-api-l:5432-lo'), where: 'lab', focus: FT },
      { t: 'Y de <b>api</b> a <b>bd, por nombre</b>.', ok: () => gev.has('ok-api-n:bd'), where: 'lab', focus: FT },
      { t: 'En la ficha de <b>api</b>, cambia <code>DB_HOST</code> a <code>bd</code>.', ok: () => /^bd(:5432)?$/.test(ct(N(), 'api')?.env ?? ''), where: 'lab', focus: `${C('api')},[data-c-env]` },
      { t: 'Abre la aplicación desde tu PC.', ok: () => gev.has('ok-pc-h:3000'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'bd está publicada con <code>-p 15432:5432</code>. Otro contenedor de su red quiere usarla. ¿A dónde llama?', opts: ['bd:15432', 'bd:5432', 'localhost:15432'], a: 1, why: 'Entre contenedores no se usa el puerto publicado, sino el de dentro.' },
      { q: '¿Hay que publicar la base de datos para que la use la aplicación?', opts: ['Sí', 'No: están en la misma red'], a: 1, why: 'Publicar es para los de fuera. Lo que no publicas, no lo ve nadie más.' },
    ],
    outro: 'Tres contenedores en una red se ven todos con todos. ¿Hace falta?',
  },
  {
    id: 'd6', title: 'Que la web no vea la base de datos', th: 'split', view: 'lab', setup: S({ nets: TI, cts: [WEB({ ...T, env: 'api', pub: [p(80, 80)] }), API({ ...T, env: 'bd' }), DB(T)] }),
    intro: `<p>La web está de cara a Internet. Si alguien consigue entrar en ella, desde ahí ve <b>todo lo que haya en su red</b>.</p><p>Dos redes lo arreglan: una para web y api, y otra para api y bd. La segunda, <b>internal</b>: sin salida a ninguna parte.</p>`,
    points: [['split', 'Dos redes.'], ['two', 'api, en las dos.'], ['lock', 'internal: sin salida.']],
    steps: [
      { t: 'De <b>web</b> a <b>bd, por nombre</b>. Llega, y no debería.', ok: () => gev.has('ok-web-n:bd'), where: 'lab', focus: FT },
      { t: 'En <b>Docker</b>, crea la red <code>datos</code> con <b>internal</b> marcado.', ok: () => !!net(N(), 'datos')?.internal, where: 'host', focus: '[data-net-id],[data-net-int],[data-net-go]' },
      { t: 'Mete <b>api</b> y <b>bd</b> en <code>datos</code>, y saca <b>bd</b> de <code>tienda</code>.', ok: () => only('bd', 'datos') && only('api', 'tienda', 'datos'), where: 'lab', focus: `${C('api')},${C('bd')},[data-c-net="datos"],[data-c-net="tienda"]` },
      { t: 'Repite: de <b>web</b> a <b>bd, por nombre</b>.', ok: () => gev.has('t-web-n:bd-name'), where: 'lab', focus: FT },
      { t: 'De <b>bd</b> a <b>Internet</b>. No sale.', ok: () => gev.has('t-bd-inet-internal'), where: 'lab', focus: FT },
      { t: 'Y la tienda sigue abierta: de <b>tu PC</b> al servidor, puerto <code>80</code>.', ok: () => gev.has('ok-pc-h:80'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'Dos contenedores en redes distintas del mismo servidor. ¿Se ven por la dirección?', opts: ['Sí: el servidor enruta', 'No: Docker corta el paso entre sus redes'], a: 1, why: 'Hay reglas para eso. La única forma es que uno esté en las dos.' },
      { q: '¿Qué se pierde al poner la base de datos en una red internal?', opts: ['Que se conecte la aplicación', 'Que salga a Internet, por ejemplo a actualizarse', 'Los datos'], a: 1, why: 'Las imágenes se actualizan desde el servidor, así que no suele importar.' },
    ],
    outro: 'Son muchas órdenes para tres contenedores. Por eso existe Compose.',
  },
  {
    id: 'd7', title: 'Todo en un archivo', th: 'yml', view: 'yml',
    setup: S({ yml: `services:\n  web:\n    image: nginx:1.29\n    ports:\n      - "8080:80"\n    environment:\n      BACKEND: api\n\n  api:\n    image: campus/api:2\n    environment:\n      DB_HOST: bd\n` }),
    intro: `<p>Con <b>Compose</b> escribes lo que quieres en un archivo, y una orden lo monta. Se guarda con el código, y en otro servidor sale igual.</p><p>Crea <b>una red para el proyecto</b> sin que se la pidas, y en ella cada servicio se llama como en el archivo. Aquí falta uno: la base de datos.</p>`,
    points: [['yml', 'Un archivo.'], ['dns', 'El servicio es el nombre.'], ['build', 'up: lo monta.']],
    steps: [
      { t: 'Pulsa <code>docker compose up -d</code>.', ok: () => gev.has('up-ok'), where: 'yml', focus: '[data-up]' },
      { t: 'Desde <b>tu PC</b>, el puerto <code>8080</code>. La cadena se rompe al final.', ok: () => gev.has('t-pc-h:8080-app'), where: 'lab', focus: FT },
      { t: 'Añade el servicio <code>bd</code> con <code>image: postgres:18</code>, con los mismos espacios que <code>api</code>.', ok: () => !!parse(N().yml).doc?.svcs.some((s) => s.id === 'bd' && s.img === 'postgres'), where: 'yml', focus: '[data-yml]' },
      { t: 'Haz <b>up</b> otra vez.', ok: () => on('bd') && ct(N(), 'bd')!.proj === PROJ, where: 'yml', focus: '[data-up]' },
      { t: 'Vuelve a abrir la web desde tu PC.', ok: () => gev.has('ok-pc-h:8080'), where: 'lab', focus: FT },
      { t: 'En la terminal del servidor, <code>docker network ls</code>. Ahí está <code>tienda_default</code>.', ok: () => gev.has('net-ls'), where: 'term', focus: 'input[aria-label="Orden"]' },
    ],
    quiz: [
      { q: 'En el archivo no pone nada de redes. ¿En cuál acaban los contenedores?', opts: ['En la bridge de siempre', 'En una red propia del proyecto', 'En ninguna'], a: 1, why: 'Se llama como la carpeta, con _default detrás. Por eso los nombres funcionan.' },
      { q: 'Dos proyectos de Compose en el mismo servidor. ¿Se ven entre ellos?', opts: ['Sí', 'No, salvo que compartan una red declarada como external'], a: 1, why: 'Cada proyecto tiene su red.' },
    ],
    outro: 'Fácil de montar, y fácil de dejar abierto sin querer.',
  },
  {
    id: 'd8', title: 'Docker se salta el cortafuegos', th: 'fw', view: 'fw', setup: S({ nets: TI10, ufw: [22], cts: [WEB({ ...T, pub: [p(80, 80)] }), DB({ ...T, pub: [p(5432, 5432)] })] }),
    intro: `<p>El servidor tiene <b>ufw</b> encendido, con solo el 22 abierto. Alguien publicó la base de datos «un momento, para probar». ¿Estará protegida?</p><p>ufw mira lo que va <b>para el servidor</b>. Lo publicado cambia de destino antes, en el NAT, y coge el camino de los contenedores. Pasa por al lado.</p>`,
    points: [['fw', 'ufw mira al servidor.'], ['nat', 'Lo publicado va por otro lado.'], ['filter', 'DOCKER-USER: ahí se filtra.']],
    steps: [
      { t: 'De <b>tu PC</b> al servidor, puerto <code>5432</code>. Entra, con ufw encendido.', ok: () => gev.has('ok-pc-h:5432'), where: 'lab', focus: FT },
      { t: 'Prueba el <code>9000</code>, que no es de nadie. Ese sí lo para ufw.', ok: () => gev.has('t-pc-h:9000-ufw'), where: 'lab', focus: FT },
      { t: 'Publica <b>bd</b> solo para el servidor: <code>127.0.0.1:5432:5432</code>.', ok: () => ct(N(), 'bd')?.pub.length === 1 && ct(N(), 'bd')!.pub[0].ip === '127.0.0.1', where: 'lab', focus: `${C('bd')},[data-c-pub]` },
      { t: 'Vuelve a probar el <code>5432</code> desde tu PC.', ok: () => gev.has('t-pc-h:5432-ufw') || gev.has('t-pc-h:5432-pub127'), where: 'lab', focus: FT },
      { t: 'La web, solo para las aulas. En <b>Cortafuegos</b>, dos reglas en DOCKER-USER: dejar pasar <code>10.34.10.0/24</code>, y después tirar lo demás.', ok: () => ok('pc', 'h:80') && code('bib', 'h:80') === 'du', where: 'fw', focus: '[data-du-add],[data-du-src],[data-du-act]' },
      { t: 'Compruébalo desde la <b>Biblioteca</b>, puerto <code>80</code>.', ok: () => gev.has('t-bib-h:80-du'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'ufw dice que el 5432 está cerrado. ¿Te fías?', opts: ['Sí', 'No: si lo ha publicado Docker, se entra igual. Pruébalo desde otra máquina'], a: 1, why: 'Es una de las formas más comunes de dejar una base de datos en Internet.' },
      { q: 'Solo la aplicación usa la base de datos. ¿Cuál es la mejor defensa?', opts: ['Una regla en DOCKER-USER', 'No publicar el puerto'], a: 1, why: 'Lo que no se publica no hay que protegerlo.' },
    ],
    outro: 'Hay una forma de que ufw vuelva a mandar: no usar la red de Docker.',
  },
  {
    id: 'd9', title: 'host y none', th: 'mix', view: 'lab', setup: S({ ufw: [22], cts: [WEB(), BOX()] }),
    intro: `<p>No todos los contenedores quieren su red aparte. En modo <b>host</b> usan <b>la del servidor</b>: ni NAT, ni puertos publicados, ni nombre. Va algo más rápido, y vale para programas con miles de puertos.</p><p>En modo <b>none</b> no tienen red. Es lo más seguro para algo que solo hace cuentas con un archivo.</p>`,
    points: [['mix', 'host: la misma red.'], ['fw', 'ufw vuelve a mandar.'], ['mute', 'none: nada.']],
    steps: [
      { t: 'En la ficha de <b>web</b>, cambia el modo a <b>host</b>.', ok: () => ct(N(), 'web')?.mode === 'host', where: 'lab', focus: `${C('web')},[data-c-mode]` },
      { t: 'De <b>tu PC</b> al servidor, puerto <code>80</code>. Lo para <b>ufw</b>.', ok: () => gev.has('t-pc-h:80-ufw'), where: 'lab', focus: FT },
      { t: 'En <b>Cortafuegos</b>, abre el <code>80</code> en ufw: <code>22, 80</code>.', ok: () => N().ufw.on && N().ufw.allow.includes(80), where: 'fw', focus: '[data-ufw-allow]' },
      { t: 'Prueba otra vez. Mira el camino: no pasa por el NAT.', ok: () => gev.has('ok-pc-h:80'), where: 'lab', focus: FT },
      { t: 'Pon <b>caja</b> en modo <b>none</b> e intenta salir a <b>Internet</b> desde ella.', ok: () => ct(N(), 'caja')?.mode === 'none' && gev.has('t-caja-inet-none'), where: 'lab', focus: `${C('caja')},[data-c-mode],${FT}` },
    ],
    quiz: [
      { q: 'Dos nginx en modo host en el mismo servidor. ¿Qué pasa?', opts: ['Nada, van los dos', 'El segundo no arranca: el 80 está ocupado'], a: 1, why: 'Comparten los puertos del servidor.' },
      { q: 'Usas <code>--network host -p 8080:80</code>. ¿En qué puerto está la web?', opts: ['En el 8080', 'En el 80: en modo host, -p no hace nada'], a: 1, why: 'Docker avisa con un WARNING y lo ignora.' },
    ],
    outro: 'Queda la opción contraria: que el contenedor parezca una máquina más de la sala.',
  },
  {
    id: 'd10', title: 'Con dirección propia en la red', th: 'star', view: 'lab', setup: S({ cts: [WEB(), BOX()] }),
    intro: `<p>Con <b>macvlan</b>, el contenedor sale a la red de verdad con <b>su MAC y su dirección</b>. Para los demás es otro aparato. Sirve para programas que necesitan estar en la red: domótica, un DHCP, algo que se busca por broadcast.</p><p>Tiene una rareza: <b>no puede hablar con su propio servidor</b>.</p>`,
    points: [['mac', 'Con su propia MAC.'], ['star', 'Un aparato más.'], ['mute', 'Con su servidor, no.']],
    steps: [
      { t: 'En <b>Docker</b>, crea la red <code>lan</code> de tipo <b>macvlan</b>. Mira el rango que va a repartir.', ok: () => net(N(), 'lan')?.drv === 'macvlan', where: 'host', focus: '[data-net-id],[data-net-drv],[data-net-go]' },
      { t: 'En la ficha de <b>web</b>, marca <code>lan</code> y desmarca <code>bridge</code>.', ok: () => only('web', 'lan'), where: 'lab', focus: `${C('web')},[data-c-net="lan"],[data-c-net="bridge"]` },
      { t: 'De <b>tu PC</b> a <b>web, por dirección</b>. Sin publicar nada.', ok: () => gev.has('ok-pc-i:web'), where: 'lab', focus: FT },
      { t: 'De <b>el servidor</b> a <b>web, por dirección</b>. No puede.', ok: () => gev.has('t-srv-i:web-mac'), where: 'lab', focus: FT },
      { t: 'En la terminal, <code>docker network inspect lan</code>.', ok: () => gev.has('net-inspect-lan'), where: 'term', focus: 'input[aria-label="Orden"]' },
    ],
    quiz: [
      { q: 'No pones rango en una macvlan y Docker empieza por la .2. ¿Qué puede pasar?', opts: ['Nada', 'Que le dé una dirección que ya usa otro aparato'], a: 1, why: 'Docker no pregunta al DHCP. Hay que reservarle un trozo.' },
      { q: 'La misma macvlan en una máquina virtual, y no va. ¿Qué miras?', opts: ['Que la plataforma deje salir varias MAC por esa tarjeta', 'El DNS'], a: 0, why: 'VMware y los routers Wi-Fi suelen tirar las MAC que no conocen. ipvlan evita el problema.' },
    ],
    outro: 'Con esto ya conoces los modos. Vamos con las averías, y la primera es muy de campus.',
  },
  {
    id: 'd11', title: 'La red que choca con la tuya', th: 'overlap', view: 'lab', setup: S({ nets: [{ id: 'proyecto' }], cts: [WEB({ nets: ['proyecto'], pub: [p(80, 80)] })] }),
    intro: `<p>Docker reparte subredes sin preguntar: 172.17, 172.18, 172.19… La <b>biblioteca</b> usa la <code>172.18.5.0/24</code>, y es una red de verdad.</p><p>En cuanto existe una red de Docker con esos números, el servidor cree que la biblioteca está <b>dentro de su bridge</b>. Las peticiones llegan, y las respuestas no salen.</p>`,
    points: [['overlap', 'Los mismos números.'], ['route', 'La respuesta se queda dentro.'], ['vlsm', 'Dale otra bolsa.']],
    steps: [
      { t: 'De <b>tu PC</b> al servidor, puerto <code>80</code>. Bien.', ok: () => gev.has('ok-pc-h:80'), where: 'lab', focus: FT },
      { t: 'Lo mismo desde la <b>Biblioteca</b>.', ok: () => gev.has('t-bib-h:80-clash'), where: 'lab', focus: FT },
      { t: 'Prueba también el <code>22</code> desde la Biblioteca: ni siquiera el SSH.', ok: () => gev.has('t-bib-h:22-clash'), where: 'lab', focus: FT },
      { t: 'En <b>Docker</b>, abajo, dale otra bolsa: <code>10.200.0.0/16</code>.', ok: () => /^10\.2\d\d\./.test(N().pool), where: 'host', focus: '[data-pool]' },
      { t: 'Crea una red <code>nueva</code>, pasa <b>web</b> a ella y <b>borra</b> <code>proyecto</code>.', ok: () => !eats(N(), BIB) && on('web') && ok('pc', 'h:80'), where: 'host', focus: `[data-net-id],[data-net-go],[data-net-rm="proyecto"],[data-ct-open="web"],[data-c-net]` },
      { t: 'Vuelve a la <b>Biblioteca</b>, puerto <code>80</code>.', ok: () => gev.has('ok-bib-h:80'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'Un día, sin tocar la red, un edificio deja de llegar a un servidor. Los demás sí. ¿Qué miras?', opts: ['Si alguien ha levantado un proyecto de Docker nuevo', 'El cable'], a: 0, why: 'Cada proyecto de Compose crea una red, y alguna puede tocarle a ese edificio.' },
      { q: 'Has cambiado la bolsa en daemon.json. ¿Y las redes que ya había?', opts: ['Se cambian solas', 'Siguen igual: hay que borrarlas y crearlas otra vez'], a: 1, why: 'Solo vale para las nuevas.' },
    ],
    outro: 'Última lección: una avería sin pistas, solo con la terminal.',
  },
  {
    id: 'd12', title: '«El contenedor no va»', th: 'scan', view: 'term', setup: S({ nets: [{ id: 'tienda', sub: '10.200.1.0/24' }, { id: 'otra', sub: '10.200.2.0/24' }], cts: [WEB({ ...T, env: 'api', pub: [p(8080, 80)] }), API({ nets: ['otra'], env: 'bd' }), DB({ nets: ['otra'] })], off: ['bd'] }),
    intro: `<p>La web da un error 502. En vez de reiniciarlo todo, se busca <b>por orden</b>: qué está en marcha, qué dice cada uno, y si se ven.</p><p>Todo se puede hacer desde la terminal del servidor. <code>docker logs</code> resuelve la mitad de los casos.</p>`,
    points: [['scan', 'Qué está en marcha.'], ['syslog', 'Qué dice.'], ['two', 'Si se ven.']],
    steps: [
      { t: 'En el servidor: <code>curl http://localhost:8080</code>.', ok: () => gev.has('t-srv-l:8080-app'), where: 'term', focus: 'input[aria-label="Orden"]' },
      { t: '<code>docker ps -a</code>. Hay uno parado.', ok: () => gev.has('docker-ps'), where: 'term', focus: 'input[aria-label="Orden"]' },
      { t: 'Arráncalo: <code>docker start bd</code>.', ok: () => on('bd'), where: 'term', focus: 'input[aria-label="Orden"]' },
      { t: 'Pregunta a la web: <code>docker logs web</code>. No encuentra a <b>api</b>.', ok: () => gev.has('logs-web'), where: 'term', focus: 'input[aria-label="Orden"]' },
      { t: 'No comparten red. <code>docker network connect tienda api</code>.', ok: () => inn('api', 'tienda') && inn('web', 'tienda'), where: 'term', focus: 'input[aria-label="Orden"]' },
      { t: 'Repite el <code>curl</code>.', ok: () => gev.has('ok-srv-l:8080'), where: 'term', focus: 'input[aria-label="Orden"]' },
    ],
    quiz: [
      { q: 'En el registro sale <code>getaddrinfo ENOTFOUND api</code>. ¿Qué es?', opts: ['El puerto está mal', 'El nombre no se conoce: otra red, o está parado', 'El cortafuegos'], a: 1, why: 'Ni ha llegado a intentarlo: no sabe a qué dirección ir.' },
      { q: '¿Y <code>ECONNREFUSED 10.200.1.3:3000</code>?', opts: ['El nombre va, pero en ese puerto no escucha nadie', 'No hay red'], a: 0, why: 'Ya tiene la dirección y ha llegado. Mira el puerto y si escucha en 0.0.0.0.' },
    ],
    outro: 'Ya sabes montar, separar, proteger y arreglar redes de contenedores. A los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Nadie ve la web', th: 'gw', view: 'lab', setup: S({ nets: TI, cts: [WEB(T)] }),
    brief: 'La web está en marcha y desde el servidor se abre. Desde las aulas, no. Haz que entre todo el mundo por el puerto <b>80</b>, sin sacarla de su red.',
    hints: ['Los de fuera solo conocen la dirección del servidor.', 'Fuera y dentro, el mismo número.'],
    checks: [
      ['Se abre desde tu PC, en el puerto 80', () => ok('pc', 'h:80')],
      ['web sigue en la red tienda', () => inn('web', 'tienda')],
      ['Y no en modo host', () => ct(N(), 'web')?.mode === 'net'],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'No se encuentran', th: 'dns', view: 'lab', setup: S({ cts: [API({ env: 'bd', pub: [p(3000, 3000)] }), DB()] }),
    brief: 'La aplicación busca a <b>bd</b> por su nombre y da error 500. Arréglalo <b>sin escribir ninguna dirección</b> y sin publicar la base de datos.',
    hints: ['Están los dos en la red de siempre.', '¿En qué redes funciona el DNS de Docker?'],
    checks: [
      ['La aplicación abre desde tu PC', () => ok('pc', 'h:3000')],
      ['api busca a bd por su nombre', () => /^bd/.test(ct(N(), 'api')?.env ?? '')],
      ['bd no está publicada', () => on('bd') && !ct(N(), 'bd')!.pub.length],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'La base de datos, a la vista', th: 'lock', view: 'fw', setup: S({ nets: TI, ufw: [22, 80], cts: [WEB({ ...T, env: 'api', pub: [p(80, 80)] }), API({ ...T, env: 'bd', pub: [p(3000, 3000)] }), DB({ ...T, pub: [p(5432, 5432)] }), { id: 'gestor', img: 'adminer', nets: ['tienda'], env: 'bd', pub: [p(8080, 8080)] }] }),
    brief: 'Un aviso de seguridad: desde cualquier aula se llega a la base de datos. Desde fuera solo puede verse el <b>80</b>. El <b>gestor</b> se tiene que poder abrir en el 8080, pero únicamente <b>desde el propio servidor</b>.',
    hints: ['ufw ya está bien, y no sirve para esto.', '¿Quién necesita de verdad el 3000 y el 5432?', 'A un puerto publicado se le puede poner delante la dirección en la que escucha.'],
    checks: [
      ['La web sigue abierta desde tu PC', () => ok('pc', 'h:80')],
      ['El 5432, el 3000 y el 8080 no se ven desde fuera', () => [5432, 3000, 8080].every((h) => ['pc', 'bib'].every((x) => { const c = code(x, `h:${h}`); return c !== 'ok' && c !== 'app' && c !== 'clash'; }))],
      ['El gestor se abre desde el servidor', () => ok('srv', 'l:8080')],
      ['ufw sigue encendido', () => N().ufw.on],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: '502 Bad Gateway', th: 'chain', view: 'lab', setup: S({ nets: [{ id: 'frente', sub: '10.200.1.0/24' }, { id: 'datos', sub: '10.200.2.0/24', internal: true }], cts: [WEB({ nets: ['frente'], env: 'api:8080', pub: [p(80, 80)] }), API({ nets: ['frente'], env: '10.200.2.9', lo: true }), DB({ nets: ['datos'] })] }),
    brief: 'La tienda da error. La web llama a la aplicación, y la aplicación a la base de datos: hay <b>cuatro fallos</b> por el camino. Al terminar, nadie puede depender de una dirección escrita a mano.',
    hints: ['¿En qué puerto escucha api?', '¿Y para quién escucha?', 'api y bd tienen que compartir una red.', 'DB_HOST tiene una dirección que ya no es de nadie.'],
    checks: [
      ['La tienda se abre desde tu PC', () => ok('pc', 'h:80')],
      ['web llega a api', () => { const c = code('web', 'n:api'); return c === 'ok' || c === 'app'; }],
      ['api llega a bd', () => ok('api', 'n:bd')],
      ['Todos se llaman por su nombre', () => ['web', 'api'].every((x) => { const e = ct(N(), x)?.env ?? ''; return !!e && !okIp(e.split(':')[0]); })],
      ['web sigue sin ver a bd', () => !ok('web', 'n:bd') && !ok('web', 'i:bd')],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'La biblioteca se queda fuera', th: 'overlap', view: 'lab', setup: S({ nets: [{ id: 'tienda' }, { id: 'notas' }], cts: [WEB({ ...T, env: 'api', pub: [p(80, 80)] }), API({ ...T, env: 'bd' }), DB(T), { id: 'notas', img: 'nginx', nets: ['notas'], pub: [p(8081, 80)] }] }),
    brief: 'Desde que se montó la tienda, la <b>biblioteca</b> no llega al servidor. Ni a la tienda, ni a las notas, ni por SSH. Todo tiene que volver a funcionar, y los tres de la tienda seguir juntos.',
    hints: ['Compara la dirección de la biblioteca con las subredes de Docker.', 'Crea una red con otros números, mueve los contenedores y borra la vieja.', 'Una red con contenedores encendidos no se puede borrar.'],
    checks: [
      ['La biblioteca abre la tienda', () => ok('bib', 'h:80')],
      ['Y las notas', () => ok('bib', 'h:8081')],
      ['Y entra por SSH', () => ok('bib', 'h:22')],
      ['La tienda también se abre desde tu PC', () => ok('pc', 'h:80')],
      ['Las dos páginas no comparten red', () => { const a = ct(N(), 'web')?.nets.map((x) => x.net) ?? []; return a.length > 0 && !a.some((x) => inn('notas', x)); }],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Escribe el compose', th: 'yml', view: 'yml', setup: S({ yml: 'services:\n  web:\n    image: nginx:1.29\n' }),
    brief: 'Escribe el archivo de la tienda: <b>web</b> (nginx) llama a <b>api</b> (campus/api:2), y api a <b>bd</b> (postgres:18). Se entra por el <b>80</b>. La base de datos, en una red <b>sin salida</b> a la que no llegue la web.',
    hints: ['BACKEND en web y DB_HOST en api dicen a quién llaman.', 'Dos redes. api va en las dos.', 'Las redes se declaran abajo, y una lleva internal: true.', 'No te olvides de hacer up después de cada cambio.'],
    checks: [
      ['Los tres están en marcha, y salen del archivo', () => ['web', 'api', 'bd'].every((x) => on(x) && ct(N(), x)!.proj === PROJ)],
      ['La tienda entera funciona desde tu PC', () => { const r = go(N(), 'pc', 'h:80'); return r.ok && !!r.sub?.r.sub?.r.ok; }],
      ['web no llega a bd', () => on('bd') && !ok('web', 'n:bd') && !ok('web', 'i:bd')],
      ['bd no tiene salida', () => on('bd') && code('bd', 'inet') === 'internal'],
      ['Solo está publicado el 80', () => open().join() === '80'],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'Viernes, seis de la tarde', th: 'warn', view: 'lab',
    setup: S({ nets: [{ id: 'frente', sub: '10.200.1.0/24' }, { id: 'datos', sub: '10.200.2.0/24', internal: true }], ufw: [22], du: [rule('DROP'), rule('RETURN', '10.34.10.0/24')], cts: [{ id: 'vieja', img: 'nginx', pub: [p(80, 80)] }, WEB({ nets: ['frente'], env: 'api', pub: [p(80, 80)] }), API({ nets: ['frente'], env: 'localhost' }), DB({ nets: ['frente', 'datos'], pub: [p(5432, 5432)] })] }),
    brief: 'Alguien ha «actualizado la tienda» y se ha ido. La tienda nueva es <b>web</b>, y tiene que abrirse en el 80 <b>desde las aulas</b> (10.34.10.0/24) y desde ningún otro sitio. La base de datos, solo en <code>datos</code> y sin publicar. No apagues ufw.',
    hints: ['web no arranca: mira quién tiene el 80.', 'En DOCKER-USER manda la primera regla que cuadre.', 'api necesita una pata en datos, y llamar a bd por su nombre.', 'bd sobra en una red.'],
    checks: [
      ['web tiene el puerto 80', () => pub('web', 80, 80)],
      ['La tienda entera funciona desde tu PC', () => { const r = go(N(), 'pc', 'h:80'); return r.ok && r.st.at(-1)?.p === 'c:web' && !!r.sub?.r.sub?.r.ok; }],
      ['Desde la biblioteca, lo para DOCKER-USER', () => code('bib', 'h:80') === 'du'],
      ['bd está solo en datos', () => only('bd', 'datos')],
      ['Solo está publicado el 80', () => open().join() === '80' && !ct(N(), 'bd')?.pub.length],
      ['ufw encendido', () => N().ufw.on],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'bien', title: 'La tienda terminada', th: 'cont', view: 'lab', desc: 'Tres contenedores, dos redes y un solo puerto publicado. Sale de su compose.yaml.', make: S({ yml: GOOD, up: true, ufw: [22], pool: '10.200.0.0/16' }) },
  { id: 'vacio', title: 'Docker recién instalado', th: 'build', view: 'host', desc: 'Solo está la red bridge. Móntalo como quieras.', make: S() },
  { id: 'siempre', title: 'Todo en la red de siempre', th: 'bcast', view: 'lab', desc: 'Se ven todos por la dirección, y ninguno por el nombre.', make: S({ cts: [WEB({ env: 'api', pub: [p(80, 80)] }), API({ env: 'bd' }), DB(), BOX()] }) },
  { id: 'abierto', title: 'Todo publicado', th: 'spy', view: 'fw', desc: 'ufw está encendido con solo el 22 abierto. Mira lo que se ve desde fuera.', make: S({ nets: TI10, ufw: [22], cts: [WEB({ ...T, env: 'api', pub: [p(80, 80)] }), API({ ...T, env: 'bd', pub: [p(3000, 3000)] }), DB({ ...T, pub: [p(5432, 5432)] }), { id: 'memoria', img: 'redis', nets: ['tienda'], pub: [p(6379, 6379)] }] }) },
  { id: 'modos', title: 'Un contenedor de cada modo', th: 'mix', view: 'lab', desc: 'bridge, red propia, macvlan, host y none, uno al lado de otro.', make: S({ nets: [{ id: 'tienda' }, { id: 'lan', drv: 'macvlan', range: '10.34.30.200/29' }], cts: [WEB({ id: 'normal', pub: [p(8080, 80)] }), WEB({ id: 'propia', ...T }), WEB({ id: 'en-la-lan', nets: ['lan'] }), WEB({ id: 'como-host', mode: 'host' }), BOX({ id: 'aislada', mode: 'none' })] }) },
  { id: 'choque', title: 'Choca con la biblioteca', th: 'overlap', view: 'lab', desc: 'Una red de Docker usa los mismos números que un edificio.', make: S({ nets: [{ id: 'proyecto' }], cts: [WEB({ nets: ['proyecto'], pub: [p(80, 80)] }), BOX({ nets: ['proyecto'] })] }) },
];
