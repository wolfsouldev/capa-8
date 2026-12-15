// Módulo 6 · ARP y ping: fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, glyph, INK, MUTE, SOFT, FONT, BAD, OK, WARN, ACC, ACC_D, LAYER, LINE, SHEET } from '../../kit/diagram';

const L2 = LAYER[2],
  L3 = LAYER[3];
/** router pequeño con su nombre encima */
const rt = (x: number, y: number, lab: string, c = INK) =>
  `<circle cx="${x}" cy="${y}" r="17" fill="${SHEET}" stroke="${c}" stroke-width="2.2"/><g fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${glyph('router', x, y)}</g>` + G.t(x, y - 25, lab, { f: FONT.d, s: 12, w: 600, c: INK });
const pill = (x: number, y: number, t: string, c: string, w = 92) => `<rect x="${x}" y="${y - 12}" width="${w}" height="20" rx="10" fill="${c}"/>` + G.t(x + w / 2, y + 2, t, { f: FONT.m, s: 10.5, w: 700, c: '#fff' });
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, t, { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
/** una trama dibujada como cajas: [texto, ancho, color de borde] */
const frame = (x: number, y: number, parts: [string, number, string, string?][]) => {
  let cx = x;
  return parts
    .map(([t, w, st, fill]) => {
      const s = `<rect x="${cx}" y="${y}" width="${w - 4}" height="40" rx="6" fill="${fill ?? SHEET}" stroke="${st}" stroke-width="1.8"/>` + G.t(cx + (w - 4) / 2, y + 25, t, { f: FONT.m, s: 11.5, w: 600, c: INK });
      cx += w;
      return s;
    })
    .join('');
};

const DG: Record<string, () => string> = {
  porQue: () =>
    G.svg(250, 'Para mandar una trama hace falta la MAC de destino, y PC-A solo sabe la IP',
      G.dev(110, 60, 'pc', 'PC-A', '192.168.10.23') +
      G.box(230, 34, 380, 52, ['PC-A quiere hablar con 192.168.10.50', 'sabe la IP… pero no la MAC'], { st: L3 }) +
      G.t(320, 130, 'La trama que tiene que montar:', { s: 12.5, c: MUTE }) +
      frame(40, 144, [['MAC destino: ???', 170, BAD, '#fdecec'], ['MAC origen', 120, L2], ['Tipo', 70, LINE], ['IP origen → IP destino', 220, L3]]) +
      G.hand(320, 225, 'sin la MAC de destino, el switch no sabe a quién entregarla', ACC_D)),
  request: () =>
    G.svg(270, 'La petición ARP va en broadcast: el switch la manda por todos los puertos',
      G.dev(100, 135, 'pc', 'PC-A', '.23') + G.sw(250, 112, 120, 'SWITCH') +
      G.w([[166, 135], [250, 135]], '#d98a12', { sw: 3, m: true }) +
      [['PC-B', '.50', 45, true], ['Servidor', '.10', 135, false], ['Impresora', '.200', 225, false]].map(([n, ip, y, me]) =>
        G.w([[370, 135], [470, y as number]], '#d98a12', { sw: 2.5, m: true }) + G.dev(540, y as number, 'pc', n as string, ip as string, me ? OK : undefined) +
        G.t(540, (y as number) + 40, me ? '¡Es mía!' : 'no es mía', { f: FONT.h, s: 17, w: 600, c: me ? OK : MUTE })).join('') +
      G.env(208, 110, WARN, '¿Quién tiene .50?', { pf: '#8a5a0b' }) +
      G.t(230, 250, 'destino ff:ff:ff:ff:ff:ff · opcode 1 (request)', { f: FONT.m, s: 12, c: SOFT })),
  reply: () =>
    G.svg(230, 'La respuesta ARP va solo a quien preguntó',
      G.dev(100, 100, 'pc', 'PC-A', '.23', ACC) + G.sw(250, 77, 120, 'SWITCH') + G.dev(540, 100, 'pc', 'PC-B', '.50', OK) +
      G.w([[474, 100], [370, 100]], L2, { sw: 3, m: true }) + G.w([[250, 100], [166, 100]], L2, { sw: 3, m: true }) +
      G.env(420, 76, L2, '.50 está en 3c:52:82:2b:4d:30', { pf: '#8a5a0b' }) +
      G.t(320, 165, 'destino: la MAC de PC-A (unicast) · opcode 2 (reply)', { f: FONT.m, s: 12, c: SOFT }) +
      G.hand(320, 205, 'PC-B ya sabía la MAC de PC-A: venía en la pregunta', ACC_D)),
  cache: () =>
    G.svg(250, 'La caché ARP guarda cada IP con su MAC y un estado',
      G.panel(40, 20, 560, 168) + G.t(60, 46, 'alumno@pc-a:~$ ip neigh', { f: FONT.m, s: 13, c: ACC_D, a: 'start', w: 700 }) +
      [['192.168.10.1', 'c4:ad:34:1a:30:07', 'REACHABLE', OK], ['192.168.10.50', '3c:52:82:2b:4d:30', 'STALE', WARN], ['192.168.10.99', '', 'FAILED', BAD], ['192.168.10.10', 'b8:27:eb:3c:6a:59', 'PERMANENT', ACC]]
        .map(([ip, mac, st, c], i) => code(60, 80 + i * 28, ip, { w: 700 }) + code(190, 80 + i * 28, mac ? 'lladdr ' + mac : '', { c: SOFT }) + pill(470, 76 + i * 28, st, c, 104)).join('') +
      G.t(320, 220, 'REACHABLE confirmada · STALE antigua · FAILED nadie contestó · PERMANENT puesta a mano', { s: 12, c: MUTE })),
  gateway: () =>
    G.svg(240, 'Para llegar fuera de la red, PC-A pregunta por la MAC del router, no por la del destino',
      G.dev(100, 120, 'pc', 'PC-A', '.23') + G.sw(220, 97, 90, 'SW') + G.dev(400, 120, 'router', 'Router', '.1 (gateway)', OK) + G.dev(560, 120, 'cloud', '8.8.8.8', 'Internet') +
      G.w([[166, 120], [220, 120]], LINE, { sw: 3 }) + G.w([[310, 120], [334, 120]], LINE, { sw: 3 }) + G.w([[466, 120], [494, 120]], LINE, { sw: 3, d: true }) +
      G.box(60, 16, 280, 48, ['ARP: ¿quién tiene 192.168.10.1?', 'no pregunta por 8.8.8.8'], { st: WARN }) +
      G.t(320, 190, 'trama: MAC destino = la del router · IP destino = 8.8.8.8', { f: FONT.m, s: 12, c: SOFT }) +
      G.hand(320, 225, 'ARP nunca sale de tu red: no pasa del router', ACC_D)),
  gratuito: () =>
    G.svg(220, 'Un ARP gratuito anuncia una IP a toda la red; arping -D comprueba si ya la usa otro',
      G.dev(110, 90, 'pc', 'PC nuevo', '.23') + G.sw(250, 67, 120, 'SWITCH') + G.w([[176, 90], [250, 90]], WARN, { sw: 3, m: true }) +
      G.w([[370, 90], [470, 50]], WARN, { sw: 2.5, m: true }) + G.w([[370, 90], [470, 130]], WARN, { sw: 2.5, m: true }) +
      G.box(470, 28, 140, 44, ['PC-B', 'apunta .23'], { s: 12 }) + G.box(470, 108, 140, 44, ['Router', 'apunta .23'], { s: 12 }) +
      G.env(212, 66, WARN, 'soy .23, en 3c:52:…', { pf: '#8a5a0b' }) +
      G.t(320, 190, 'sudo arping -D -c 2 192.168.10.23 → «Received 1 response(s)»: ya está en uso', { f: FONT.m, s: 11.5, c: SOFT })),
  icmp: () =>
    G.svg(250, 'Los tipos de mensaje ICMP más habituales',
      [['8', 'Echo request', 'el ping que sale', ACC], ['0', 'Echo reply', 'la respuesta', OK], ['3', 'Destination unreachable', 'no se puede llegar', BAD], ['11', 'Time exceeded', 'el TTL llegó a 0', WARN]]
        .map(([n, t, d, c], i) => `<rect x="70" y="${22 + i * 52}" width="500" height="42" rx="10" fill="${SHEET}" stroke="${c}" stroke-width="1.8"/>` +
          `<rect x="70" y="${22 + i * 52}" width="62" height="42" rx="10" fill="${c}"/>` + G.t(101, 49 + i * 52, 'tipo ' + n, { f: FONT.m, s: 12, w: 700, c: '#fff' }) +
          G.t(150, 48 + i * 52, t, { f: FONT.d, s: 14, w: 700, c: INK, a: 'start' }) + G.t(550, 48 + i * 52, d, { s: 12.5, c: MUTE, a: 'end' })).join('')),
  salida: () =>
    G.svg(230, 'Cómo leer la salida de ping',
      G.panel(20, 16, 600, 96) +
      code(36, 44, 'PING 192.168.10.50 (192.168.10.50) 56(84) bytes of data.', { s: 11.5 }) +
      code(36, 70, '64 bytes from 192.168.10.50: icmp_seq=1 ttl=128 time=0.52 ms', { s: 11.5 }) +
      code(36, 96, '64 bytes from 192.168.10.50: icmp_seq=2 ttl=128 time=0.47 ms', { s: 11.5 }) +
      G.w([[271, 104], [271, 150]], ACC_D, { sw: 1.5, m: true }) + G.w([[339, 104], [339, 178]], ACC_D, { sw: 1.5, m: true }) + G.w([[407, 104], [407, 150]], ACC_D, { sw: 1.5, m: true }) +
      G.hand(240, 170, 'número de ping', ACC_D, { s: 16 }) + G.hand(339, 198, 'pista del sistema', ACC_D, { s: 16 }) + G.hand(440, 170, 'ida y vuelta', ACC_D, { s: 16 })),
  ttl: () =>
    G.svg(210, 'Cada router resta 1 al TTL',
      G.dev(70, 100, 'pc', 'Tu PC', 'Linux') +
      [0, 1, 2].map((i) => G.dev(230 + i * 150, 100, 'router', 'R' + (i + 1))).join('') +
      [136, 296, 446].map((x) => G.w([[x, 100], [x + 28, 100]], ACC, { sw: 3, m: true })).join('') +
      ['64', '63', '62', '61'].map((t, i) => pill((i ? 230 + (i - 1) * 150 : 70) - 35, 54, 'TTL ' + t, i ? ACC : INK, 70)).join('') +
      G.t(320, 152, 'el valor con el que sale de cada equipo', { s: 12.5, c: MUTE }) +
      G.hand(320, 188, 'si llega a 0, el router lo tira y avisa (ICMP 11)', ACC_D)),
  traceroute: () =>
    G.svg(260, 'traceroute manda paquetes con TTL 1, 2, 3… y cada router que lo mata se delata',
      G.dev(80, 40, 'pc', 'Tu PC', '') + [0, 1].map((i) => rt(250 + i * 140, 44, 'R' + (i + 1))).join('') + G.mini(530, 44, OK, 'destino') +
      [1, 2, 3].map((t, i) => {
        const y = 100 + i * 50;
        const end = 250 + i * 140;
        return pill(30, y, `TTL ${t}`, i === 2 ? OK : WARN, 66) + G.w([[110, y], [end - 20, y]], i === 2 ? OK : WARN, { sw: 2.5, m: true }) +
          (i < 2 ? G.bad(end, y, 9) + G.t(end + 16, y + 4, `«Time exceeded» desde R${t}`, { s: 12, c: SOFT, a: 'start' }) : G.ok(end, y, 9) + G.t(end - 16, y - 12, 'llega: echo reply', { s: 12, c: SOFT, a: 'end' }));
      }).join('')),
  falla: () =>
    G.svg(270, 'Tres formas de fallar un ping y lo que significan',
      [['Network is unreachable', 'otra red y sin gateway: ni siquiera sale', 'no sale', '—', BAD], ['Destination Host Unreachable', 'nadie contestó al ARP: apagado, sin cable o IP libre', '✕ sin respuesta', 'FAILED', BAD], ['sin respuesta (timeout)', 'contestó al ARP pero no al ping: firewall', '✓ con MAC', 'REACHABLE', WARN]]
        .map(([t, d, arp, st, c], i) => `<rect x="20" y="${16 + i * 80}" width="600" height="68" rx="10" fill="${SHEET}" stroke="${c}" stroke-width="1.6"/>` +
          G.t(36, 42 + i * 80, t, { f: FONT.m, s: 13, w: 700, c: INK, a: 'start' }) + G.t(36, 64 + i * 80, d, { s: 12.5, c: SOFT, a: 'start' }) +
          G.t(600, 42 + i * 80, 'ARP: ' + arp, { s: 12, c: MUTE, a: 'end' }) + G.t(600, 64 + i * 80, 'ip neigh: ' + st, { f: FONT.m, s: 11.5, c: MUTE, a: 'end' })).join('')),
  dup: () =>
    G.svg(240, 'Con una IP duplicada contestan dos equipos y gana el último',
      G.dev(100, 110, 'pc', 'PC-A', '¿.50?', ACC) + G.sw(240, 87, 100, 'SW') +
      G.dev(520, 50, 'pc', 'PC-B', '.50 · 3c:…:30', OK) + G.dev(520, 170, 'pc', 'PC-C', '.50 · 3c:…:9f', BAD) +
      G.w([[454, 50], [340, 102]], OK, { sw: 2.5, m: true }) + G.w([[454, 170], [340, 118]], BAD, { sw: 2.5, m: true }) +
      G.t(390, 56, '1.ª respuesta', { s: 11.5, c: OK }) + G.t(405, 192, '2.ª respuesta: gana', { s: 11.5, c: BAD }) +
      G.hand(170, 210, 'unas veces llegas a uno y otras al otro', ACC_D)),
  spoof: () =>
    G.svg(260, 'En un envenenamiento ARP, el atacante dice ser el router y todo pasa por él',
      G.dev(90, 70, 'pc', 'PC-A', '.23') + G.dev(540, 70, 'router', 'Router', '.1 · c4:ad:…') + G.dev(315, 190, 'pc', 'Invitado', '.66 · 08:00:27:…', BAD) +
      G.w([[130, 96], [270, 164]], BAD, { sw: 3, m: true }) + G.w([[360, 164], [500, 96]], BAD, { sw: 3, m: true }) + G.w([[156, 70], [474, 70]], LINE, { sw: 2, d: true }) +
      G.t(315, 60, 'el camino de verdad', { s: 12, c: MUTE }) +
      G.box(420, 170, 200, 40, ['caché de PC-A: .1 → 08:00:27:…'], { st: BAD, s: 12 }) +
      G.hand(315, 250, 'nadie nota nada… salvo un TTL de menos', ACC_D)),
};

export const CONCEPTS: ConceptSet = {
  sections: ['ARP', 'Ping e ICMP', 'Cuando algo falla'],
  items: [
    {
      id: 'por-que-arp', sec: 0, t: '¿Por qué hace falta ARP?', s: 'Las tramas Ethernet van de MAC a MAC. Para hablar con una IP de tu red, primero hay que saber su MAC.',
      cap: 'PC-A sabe la IP del destino, pero la trama necesita su MAC.',
      b: `<p>En el módulo 4 viste que el switch entrega las <b>tramas</b> mirando la <b>MAC</b> de destino. En el módulo 5, que los equipos se identifican en la red por su <b>IP</b>. Falta unir las dos cosas.</p>
      <p>Cuando haces <code>ping 192.168.10.50</code>, tu PC monta un paquete IP con esa dirección. Pero ese paquete viaja <b>dentro de una trama</b>, y la trama necesita la MAC del destino. ¿De dónde la saca?</p>
      <p>De <b>ARP</b> (Address Resolution Protocol): un protocolo muy simple que traduce IP → MAC dentro de la red local. Pregunta a todos y el dueño de la IP contesta.</p>`,
      k: ['La IP dice a quién; la MAC, por dónde entregar en tu red.', 'ARP traduce IP → MAC.', 'Solo funciona dentro de la red local.'],
      net: 'Cada vez que tu PC del aula habla con el router por primera vez, antes de nada hace una pregunta ARP.',
      rel: ['request', 'cache'], les: 0, dg: DG.porQue,
    },
    {
      id: 'request', sec: 0, t: 'La petición ARP', s: '«¿Quién tiene la 192.168.10.50? Que conteste a 192.168.10.23». Va en broadcast: la oyen todos.',
      cap: 'El switch reenvía el broadcast por todos sus puertos; solo contesta el dueño de la IP.',
      b: `<p>Como no sabe a quién preguntar, el equipo pregunta a <b>todos</b>: manda la petición a la MAC de broadcast, <code>ff:ff:ff:ff:ff:ff</code>. El switch la reenvía por todos sus puertos.</p>
      <p>Dentro van cuatro datos: su MAC y su IP (para que le puedan contestar), la IP buscada y la MAC buscada, que va a <b>ceros</b> porque es justo lo que no sabe. El campo <b>opcode</b> vale <b>1</b>: petición.</p>
      <p>Todos la reciben y miran la IP buscada. Si no es la suya, la ignoran.</p>`,
      k: ['Destino ff:ff:ff:ff:ff:ff (broadcast).', 'Opcode 1 = request.', 'La MAC buscada va a ceros.'],
      err: 'Pensar que la petición ARP sale a Internet. El broadcast no pasa del router: ARP solo existe dentro de tu red.',
      rel: ['reply', 'por-que-arp'], les: 1, dg: DG.request,
    },
    {
      id: 'reply', sec: 0, t: 'La respuesta ARP', s: 'El dueño de la IP contesta solo a quien preguntó: «la 192.168.10.50 está en 3c:52:82:2b:4d:30».',
      cap: 'La respuesta es unicast y opcode 2.',
      b: `<p>El equipo que tiene la IP contesta con una <b>respuesta ARP</b> (opcode <b>2</b>). Va en <b>unicast</b>, directa a quien preguntó: su MAC venía en la petición.</p>
      <p>De paso, el que contesta <b>apunta la MAC de quien preguntó</b>. Lo normal es que enseguida tenga que devolverle algo (el echo reply de un ping, por ejemplo), y así no tiene que preguntar él.</p>
      <p>ARP no tiene ninguna seguridad: quien pregunta se cree lo que le contesten. Eso es la base del envenenamiento ARP que verás al final.</p>`,
      k: ['Opcode 2 = reply.', 'Unicast: va solo a quien preguntó.', 'Los dos lados aprenden la MAC del otro.'],
      rel: ['request', 'cache', 'spoofing'], les: 1, dg: DG.reply,
    },
    {
      id: 'cache', sec: 0, t: 'La caché ARP', s: 'Cada equipo guarda lo aprendido para no preguntar antes de cada paquete. Se ve con ip neigh.',
      cap: 'Cuatro estados que vas a ver en ip neigh.',
      b: `<p>Preguntar antes de cada paquete sería lentísimo, así que cada equipo guarda las respuestas en su <b>caché ARP</b>. En Linux se ve con <code>ip neigh</code> (o la orden antigua <code>arp -n</code>; en Windows, <code>arp -a</code>).</p>
      <ul><li><b>REACHABLE</b>: confirmada hace poco.</li><li><b>STALE</b>: antigua. Se sigue usando, pero Linux la comprobará.</li><li><b>FAILED</b>: preguntó y nadie contestó.</li><li><b>PERMANENT</b>: puesta a mano; no caduca ni la cambia ninguna respuesta.</li></ul>
      <p>Las entradas caducan solas en unos minutos. Para vaciarla a mano: <code>sudo ip neigh flush all</code>.</p>`,
      k: ['ip neigh o arp -n: ver la caché.', 'STALE no es un error: solo es antigua.', 'sudo ip neigh flush all: vaciarla.'],
      net: 'Si cambias la tarjeta de red de un servidor, los demás tardan un poco en enterarse hasta que caduca su entrada, salvo que el servidor lo anuncie con un ARP gratuito.',
      rel: ['request', 'gratuito'], les: 2, dg: DG.cache,
    },
    {
      id: 'gateway', sec: 0, t: 'ARP fuera de tu red', s: 'Si el destino está en otra red, no se pregunta por su MAC sino por la del gateway.',
      cap: 'Para hacer ping a 8.8.8.8, la trama va a la MAC del router.',
      b: `<p>ARP no sale de tu red. Entonces, ¿qué pasa con <code>ping 8.8.8.8</code>? Tu PC hace la cuenta del módulo 5: con su máscara, <code>8.8.8.8</code> no está en su red. Así que no pregunta por esa IP: pregunta por la MAC de su <b>gateway</b>, el router.</p>
      <p>La trama sale con la <b>MAC del router</b> como destino, pero el paquete de dentro sigue diciendo <b>IP destino 8.8.8.8</b>. El router lo recibe, mira la IP y lo saca hacia fuera en otra trama nueva.</p>
      <p>Por eso, en la caché de cualquier PC, casi siempre está la entrada del router.</p>`,
      k: ['Otra red: ARP por el gateway.', 'MAC del router, IP del destino final.', 'Las MAC cambian en cada salto; las IP no.'],
      rel: ['por-que-arp', 'ttl'], dg: DG.gateway,
    },
    {
      id: 'gratuito', sec: 0, t: 'ARP gratuito y arping', s: 'Un equipo puede anunciar su IP sin que nadie pregunte. Y con arping puedes preguntar por ARP a mano.',
      cap: 'Un ARP gratuito actualiza las cachés de todos de golpe.',
      b: `<p>Un <b>ARP gratuito</b> es un anuncio que nadie ha pedido: «la 192.168.10.23 soy yo, en esta MAC». Se manda al arrancar o al cambiar de tarjeta, para que los demás actualicen su caché.</p>
      <p>La orden <code>arping</code> manda peticiones ARP a mano, sin hacer ping. Sirve para dos cosas:</p>
      <ul><li><code>sudo arping -c 3 192.168.10.50</code>: ¿quién tiene esa IP y con qué MAC? Si contestan dos MAC distintas, hay una IP duplicada.</li><li><code>sudo arping -D -c 2 192.168.10.50</code>: pregunta sin decir quién es (IP 0.0.0.0). Si alguien contesta, esa IP ya está en uso.</li></ul>`,
      k: ['ARP gratuito: anunciar la propia IP.', 'arping: ARP a mano (necesita sudo).', 'arping -D detecta IP en uso.'],
      rel: ['dup', 'cache'], les: 7, dg: DG.gratuito,
    },
    {
      id: 'icmp', sec: 1, t: 'ICMP', s: 'El protocolo de los mensajes de control: el ping y los avisos de error de la red.',
      cap: 'Los cuatro tipos que más vas a ver.',
      b: `<p><b>ICMP</b> (Internet Control Message Protocol) viaja dentro de paquetes IP y sirve para que la red <b>avise</b> de cosas. No lleva datos de aplicaciones: lleva mensajes de control.</p>
      <p>Cada mensaje tiene un <b>tipo</b>. ping usa dos: el <b>8</b> (echo request) y el <b>0</b> (echo reply). Los routers usan otros para avisar de problemas, como el <b>3</b> (destino inalcanzable) o el <b>11</b> (TTL agotado).</p>
      <p>Muchos firewalls bloquean el ping por costumbre. Bloquear <b>todo</b> ICMP es mala idea: los avisos de error también son ICMP.</p>`,
      k: ['Tipo 8: echo request. Tipo 0: echo reply.', 'Tipo 3: inalcanzable. Tipo 11: TTL agotado.', 'Va dentro de IP (protocolo 1).'],
      rel: ['salida', 'ttl'], les: 3, dg: DG.icmp,
    },
    {
      id: 'salida', sec: 1, t: 'Leer la salida de ping', s: 'icmp_seq numera cada intento, ttl da pistas del destino y time es lo que tarda la ida y vuelta.',
      cap: 'Cada línea es un echo reply que volvió.',
      b: `<p>Cada línea que empieza por <code>64 bytes from</code> es una respuesta que volvió. En ella:</p>
      <ul><li><code>icmp_seq</code>: el número de ping. Si falta alguno, ese se perdió.</li><li><code>ttl</code>: con qué TTL llegó la respuesta. Da pistas del sistema y de la distancia.</li><li><code>time</code>: lo que tardó la ida y vuelta (RTT). En tu red, menos de 1 ms; en Internet, decenas.</li></ul>
      <p>Al final, el resumen: enviados, recibidos y el <b>% de pérdida</b>. En Linux, ping no para solo: usa <code>-c 4</code> para mandar 4, o Ctrl+C para cortar.</p>`,
      k: ['Falta un icmp_seq: paquete perdido.', 'time: ida y vuelta en ms.', 'ping -c 4: solo cuatro.'],
      err: 'Pensar que un ping con 25 % de pérdida «funciona». Perder paquetes en una red local es señal de un cable, un dúplex mal negociado o una saturación.',
      rel: ['icmp', 'ttl'], les: 4, dg: DG.salida,
    },
    {
      id: 'ttl', sec: 1, t: 'El TTL', s: 'Un contador que cada router resta en 1. Evita bucles infinitos y, de paso, delata al sistema que contesta.',
      cap: 'El paquete sale con 64 y cada router le quita uno.',
      b: `<p>El <b>TTL</b> (Time To Live) es un campo de la cabecera IP. Quien manda el paquete le pone un valor inicial y <b>cada router le resta 1</b>. Si llega a 0, el router tira el paquete y avisa con un ICMP tipo 11. Así un paquete atrapado en un bucle no da vueltas para siempre.</p>
      <p>Cada sistema empieza con un valor típico: <b>64</b> Linux, Android y macOS; <b>128</b> Windows; <b>255</b> muchos routers y equipos de red. Por eso el <code>ttl=</code> de una respuesta da dos pistas:</p>
      <ul><li>En tu red llega intacto: <code>ttl=128</code> es casi seguro un Windows.</li><li>De Internet llega con algo menos: <code>ttl=55</code> es un Linux a 9 saltos.</li></ul>`,
      k: ['Cada router: TTL − 1.', '64 Linux, 128 Windows, 255 red.', 'TTL 0: el router avisa (ICMP 11).'],
      net: 'Los valores iniciales se pueden cambiar, así que el TTL es una pista, no una prueba.',
      rel: ['traceroute', 'salida'], les: 4, dg: DG.ttl,
    },
    {
      id: 'traceroute', sec: 1, t: 'TTL y traceroute', s: 'Mandando paquetes con TTL 1, 2, 3… cada router que lo mata se delata. Así se dibuja el camino.',
      cap: 'Cada TTL muere un router más lejos.',
      b: `<p>Con <code>ping -t 1</code> el paquete muere en el primer router, que te avisa con un <b>Time to live exceeded</b>. En el aviso va <b>su IP</b>: ya sabes quién es el primer salto.</p>
      <p>Con <code>-t 2</code> muere en el segundo, con <code>-t 3</code> en el tercero… Repite hasta que el destino conteste y tendrás el camino entero. Eso es lo que hace <code>traceroute</code> automáticamente (en Windows, <code>tracert</code>).</p>
      <p>Si un router sale como <code>* * *</code>, no es que esté roto: simplemente no manda esos avisos.</p>`,
      k: ['ping -t n: muere en el router n.', 'traceroute repite con TTL creciente.', '* * *: ese router no avisa.'],
      rel: ['ttl', 'icmp'], les: 5, dg: DG.traceroute,
    },
    {
      id: 'falla', sec: 2, t: 'Por qué falla un ping', s: 'La forma de fallar dice mucho: no hay ruta, nadie contestó al ARP o el equipo está vivo pero no contesta.',
      cap: 'Mira el mensaje y la caché ARP antes de sacar conclusiones.',
      b: `<p>«No hace ping» no es un diagnóstico. Fíjate en <b>cómo</b> falla:</p>
      <ul><li><code>Network is unreachable</code>: el destino es de otra red y no tienes gateway. Ni siquiera sale.</li><li><code>Destination Host Unreachable</code> desde tu propia IP: preguntaste por ARP y nadie contestó. Apagado, sin cable, en otra VLAN o una IP que no existe.</li><li><b>Sin respuesta</b>, solo el resumen con 100 % de pérdida: el ARP funcionó, así que está vivo, pero no devuelve el ping. Normalmente, un firewall.</li></ul>
      <p>La prueba definitiva es <code>ip neigh</code>: si tiene su MAC, el equipo está encendido y conectado.</p>`,
      k: ['Unreachable desde tu IP: falló el ARP.', 'Timeout con MAC en caché: firewall.', 'Un equipo que no hace ping puede estar vivo.'],
      err: 'Dar por muerto un servidor porque no contesta al ping. Windows trae el firewall cerrado al ping por defecto.',
      rel: ['cache', 'icmp'], les: 6, dg: DG.falla,
    },
    {
      id: 'dup', sec: 2, t: 'IP duplicada', s: 'Si dos equipos tienen la misma IP, los dos contestan al ARP y gana el último. A veces funciona y a veces no.',
      cap: 'Dos respuestas ARP con MAC distinta para la misma IP.',
      b: `<p>Cuando dos equipos tienen la misma IP, los dos contestan a la petición ARP, cada uno con su MAC. La caché se queda con <b>la última respuesta</b>, así que llegas a uno o al otro según quién conteste más tarde.</p>
      <p>El síntoma típico es un servicio <b>intermitente</b>: funciona, deja de funcionar, vuelve… Windows suele avisar con «conflicto de direcciones IP».</p>
      <p>Para confirmarlo: <code>sudo arping -c 3 &lt;ip&gt;</code>. Si contestan dos MAC distintas, ya está. Después cambia la IP de uno y <b>vacía la caché</b> de los demás, o espera a que caduque.</p>`,
      k: ['Dos MAC contestan por la misma IP.', 'Síntoma: fallos intermitentes.', 'arping lo confirma.'],
      net: 'Pasa mucho cuando alguien pone una IP fija dentro del rango que reparte el DHCP.',
      rel: ['gratuito', 'spoofing'], les: 7, dg: DG.dup,
    },
    {
      id: 'spoofing', sec: 2, t: 'Envenenamiento ARP', s: 'Un atacante contesta ARP diciendo ser el router. Todo el tráfico pasa por él y nadie nota nada.',
      cap: 'PC-A cree que la MAC del router es la del atacante.',
      b: `<p>ARP se cree cualquier respuesta. Un atacante de tu misma red puede mandar respuestas falsas: «la 192.168.10.1 está en <i>mi</i> MAC». Desde entonces, la víctima le manda a él todo lo que iba al router, y él lo reenvía para que nadie note nada. Está <b>en medio</b> (man in the middle): lo ve todo.</p>
      <p>Pistas para detectarlo:</p>
      <ul><li>En <code>ip neigh</code>, <b>dos IP con la misma MAC</b> (la del router y la del atacante).</li><li><code>arping</code> al gateway devuelve dos MAC distintas.</li><li>El TTL de las respuestas del router baja en 1: hay un equipo más en medio.</li></ul>
      <p>Defensas: una <b>entrada fija</b> para el gateway (<code>sudo ip neigh replace … nud permanent</code>), y en los switch gestionables, <b>Dynamic ARP Inspection</b>.</p>`,
      k: ['ARP no tiene autenticación.', 'Dos IP con una misma MAC: sospecha.', 'Entrada PERMANENT para el gateway.'],
      err: 'Pensar que el cifrado lo arregla todo. HTTPS protege el contenido, pero el atacante sigue viendo con quién hablas y puede cortar la conexión.',
      rel: ['reply', 'cache'], dg: DG.spoof,
    },
  ],
};
