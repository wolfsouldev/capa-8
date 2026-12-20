// Módulo 13 · Enrutamiento entre VLAN: lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev, sviLive, ifLive } from '../../labs/ivr/store.svelte';
import { reaches, taggedOn, judge, portOf, rulesOf, vexists, type IRule, type IvNet } from '../../engine/ivr';
import { campus, passAll, GW, type IvS, type CampusOpt } from '../../labs/ivr/scene';

const IP = { admin: '10.34.10.20', secre: '10.34.10.21', eco: '10.34.16.30', imp: '10.34.16.50', aula: '10.34.120.40', pve: '10.34.9.50', inet: '203.0.113.10' };
const OFFICE = ['pc-admin', 'pc-secre', 'pc-eco', 'impresora'];
const ok = (a: string, ip: string, f?: { proto: 'icmp' | 'tcp'; port?: number }) => reaches(G.S, a, ip, f);
const tcp = (port: number) => ({ proto: 'tcp' as const, port });
const rif = (name: string) => G.S.r?.ifs.find((i) => i.name === name);
const hasIf = (name: string, ip: string, p: number) => {
  const i = rif(name);
  return !!i && i.ip === ip && i.prefix === p;
};
const gwOk = (id: string) => {
  const h = G.S.hosts.find((x) => x.id === id);
  return !!h && !!h.gw && ok(id, h.gw);
};
const allGw = () => G.S.hosts.filter((h) => h.kind !== 'printer').every((h) => gwOk(h.id));
const R = (id: number, ifc: string, act: 'pass' | 'block', src: string, dst: string, desc: string, o: Partial<IRule> = {}): IRule => ({ id, ifc, act, src, dst, proto: 'any', desc, ...o });
const with_ = (o: CampusOpt, s: Partial<IvS> = {}): IvS => ({ ...campus(o), ...s });
const judgeIs = (N: IvNet, ifc: string, sip: string, dip: string, act: 'pass' | 'block', f: { proto: 'icmp' | 'tcp'; port?: number } = { proto: 'icmp' }) => judge(N, ifc, { sip, dip, ...f }).act === act;

export const LESSONS: Lesson[] = [
  {
    id: 'v1', title: 'Cada VLAN, una isla', th: 'vlan', view: 'lab', setup: () => campus({ stage: 'islas', vlans: [10, 16], hosts: OFFICE }),
    intro: `<p>En el módulo 12 partiste el switch en VLAN. Aquí está el switch de una planta con dos: la <b>10</b> (Admin, <code>10.34.10.0/24</code>) y la <b>16</b> (Economía, <code>10.34.16.0/24</code>).</p><p>Una VLAN es como un switch aparte metido en la misma caja: los broadcast, y por tanto el ARP, no salen de ella. Y cada VLAN es <b>su propia red IP</b>. Para pasar de una a otra hace falta lo mismo que entre dos redes cualesquiera: un <b>router</b>. Aquí todavía no hay.</p>`,
    points: [['vlan', 'Una VLAN, una red IP.'], ['bcast', 'El ARP no cruza de VLAN.'], ['gw', 'Entre VLAN: un router.']],
    steps: [
      { t: 'Haz ping de <b>PC-Admin</b> a <b>PC-Secre</b>, los dos en la VLAN 10.', ok: () => gev.has('ping-pc-admin-to-pc-secre-ok'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
      { t: 'Ahora de <b>PC-Admin</b> a <b>PC-Eco</b>, en la VLAN 16. Mira a quién llega el ARP que pregunta por el gateway.', ok: () => gev.has('ping-pc-admin-to-pc-eco-fail'), where: 'lab', focus: '#ivdst,#ivsend' },
      { t: 'Pulsa el <b>puerto 4</b> del switch, el de PC-Eco. Su ficha dice en qué VLAN está.', ok: () => gev.has('port-sel-4'), where: 'lab', focus: '[data-port="4"]' },
    ],
    quiz: [
      { q: 'PC-Admin hace ping a <code>10.34.16.30</code>. ¿A quién le pregunta por ARP?', opts: ['A 10.34.16.30', 'A su gateway, 10.34.10.1', 'A todo el edificio'], a: 1, why: 'El destino no es de su red: pregunta por la MAC de su gateway. Y ese ARP solo lo oyen los de la VLAN 10.' },
      { q: '¿Por qué no basta con poner a los dos PC en la misma red IP y dejarlos en VLAN distintas?', opts: ['Sí basta', 'Porque el ARP de uno nunca llega al otro: la VLAN corta el broadcast', 'Porque el switch cambia las IP'], a: 1, why: 'Con la misma red, cada uno buscaría al otro por ARP… y la VLAN no deja pasar ese broadcast. Por eso cada VLAN lleva su propia subred.' },
    ],
    outro: 'Hace falta un router. La forma más directa: un cable del router a cada VLAN.',
  },
  {
    id: 'v2', title: 'Un cable por VLAN', th: 'two', view: 'lab', setup: () => campus({ stage: 'cables', vlans: [10, 16], hosts: OFFICE }),
    intro: `<p>La solución de siempre: el router tiene <b>una interfaz física por VLAN</b>. <code>eth0</code> va al puerto 11 (acceso, VLAN 10) con <code>10.34.10.1</code>, y <code>eth1</code> al puerto 12 (acceso, VLAN 16) con <code>10.34.16.1</code>.</p><p>Funciona exactamente como en el módulo 7: dos redes y un router con una pata en cada una. Las tramas nunca llevan etiqueta.</p>`,
    points: [['port', 'Una VLAN, un cable, un puerto.'], ['gw', 'Cada interfaz: el gateway de su VLAN.'], ['warn', 'No escala.']],
    steps: [
      { t: 'Haz ping de <b>PC-Admin</b> a <b>PC-Eco</b>.', ok: () => gev.has('ping-pc-admin-to-pc-eco-ok'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
      { t: 'En la consola, pulsa el <b>tramo 2</b> (de OPNsense a PC-Eco). En la tira de abajo, la casilla 802.1Q dice «sin etiqueta».', ok: () => gev.has('leg-2'), where: 'lab', focus: '[data-leg="2"]' },
      { t: 'Pulsa <b>OPNsense</b> en el mapa: su ficha cuenta los cables que usa.', ok: () => gev.has('sel-fw'), where: 'lab', focus: '[data-node="fw"]' },
    ],
    quiz: [
      { q: 'En la universidad hay 20 VLAN. ¿Cuántos cables entre router y switch con este método?', opts: ['1', '2', '20'], a: 2, why: 'Uno por VLAN: 20 cables, 20 puertos del switch y 20 interfaces en el router. Por eso casi nadie lo hace así.' },
      { q: '¿Cómo es el puerto del switch donde va <code>eth1</code>?', opts: ['Troncal', 'De acceso, en la VLAN 16', 'No importa'], a: 1, why: 'Para el router, cada cable es una red normal: el puerto es de acceso, sin etiqueta, como el de un PC.' },
    ],
    outro: 'Con un troncal, un solo cable puede llevar todas las VLAN. Vamos a montar el router en un palo.',
  },
  {
    id: 'v3', title: 'El router en un palo', th: 'stick', view: 'router',
    setup: () => campus({ vlans: [10, 16], hosts: OFFICE, subs: [10], ports: { 12: { allowed: [10] } } }),
    intro: `<p>El <b>router en un palo</b> (<i>router on a stick</i>) usa <b>un solo cable</b>: el puerto 12 es <b>troncal</b> y lleva todas las VLAN con su etiqueta 802.1Q.</p><p>En el router, esa tarjeta (<code>eth0</code>) se parte en <b>subinterfaces</b>: <code>eth0.10</code> recibe las tramas con etiqueta 10, <code>eth0.16</code> las de la 16. Cada una tiene la IP del gateway de su VLAN.</p><p>Ya está hecha la de la VLAN 10. Te toca la 16.</p>`,
    points: [['trunk', 'Un cable troncal con etiquetas.'], ['build', 'Una subinterfaz por VLAN.'], ['gw', 'Su IP: el gateway de la VLAN.']],
    steps: [
      { t: 'En <b>Panel del router</b>, crea la subinterfaz con <b>etiqueta 16</b> e IP <code>10.34.16.1/24</code>.', ok: () => hasIf('eth0.16', '10.34.16.1', 24), where: 'router', focus: '[data-sub-new]' },
      { t: 'Sale como <b>aislada</b>: el troncal todavía no lleva la 16. En <b>Panel del switch</b>, marca la <b>16</b> en el puerto 12.', ok: () => taggedOn(G.S, 12, 16), where: 'switch', focus: '[data-allow="12-16"]' },
      { t: 'Haz ping de <b>PC-Admin</b> a <b>PC-Eco</b>.', ok: () => gev.has('ping-pc-admin-to-pc-eco-ok'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
      { t: 'Ahora al revés: de <b>PC-Eco</b> a <b>PC-Admin</b>. No pasa: OPNsense bloquea todo lo que entra por una interfaz <b>sin reglas</b>. En <b>Panel del router</b>, <b>Reglas</b>, elige <code>eth0.16</code> y pulsa <b>Permitir todo desde esta red</b>.', ok: () => gev.has('ping-pc-eco-to-pc-admin-fail') && rulesOf(G.S, 'eth0.16').some((r) => r.act === 'pass'), where: 'router', focus: '[data-rtab="rules"],[data-rule-quick]' },
      { t: 'Repite el ping de <b>PC-Eco</b> a <b>PC-Admin</b>.', ok: () => gev.has('ping-pc-eco-to-pc-admin-ok'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
    ],
    quiz: [
      { q: 'Una trama llega al router con la etiqueta 16. ¿Qué interfaz la recibe?', opts: ['eth0', 'eth0.16', 'La que tenga menos tráfico'], a: 1, why: 'La etiqueta decide la subinterfaz. Para el sistema, eth0.16 es una interfaz más, con su IP y su red.' },
      { q: 'PC-Admin llega a PC-Eco, pero PC-Eco no llega a PC-Admin. ¿Por qué?', opts: ['El switch está roto', 'Las reglas se miran en la interfaz por la que entra: eth0.16 no tenía ninguna', 'PC-Eco no tiene IP'], a: 1, why: 'La ida Admin→Eco la permite la regla de eth0.10, y la respuesta vuelve sola. Lo que empieza en Economía entra por eth0.16, que sin reglas lo bloquea todo.' },
    ],
    outro: 'Ya funciona con un solo cable. Vamos a seguir una trama para ver qué hace la etiqueta en cada tramo.',
  },
  {
    id: 'v4', title: 'Sube con 10, baja con 16', th: 'mix', view: 'lab', setup: () => campus({ vlans: [10, 16], hosts: OFFICE }),
    intro: `<p>Un ping de PC-Admin a PC-Eco cruza el troncal <b>dos veces</b>:</p><ol><li>Sale de PC-Admin <b>sin etiqueta</b>. El switch la mete en la VLAN 10 por el puerto en que entra, y la sube por el troncal con la <b>etiqueta 10</b>.</li><li>El router la recibe en <code>eth0.10</code>, resta 1 al TTL y la manda por <code>eth0.16</code>: baja por el <b>mismo cable</b> con la <b>etiqueta 16</b>. El switch quita la etiqueta y la entrega a PC-Eco.</li></ol>`,
    points: [['trunk', 'Sube con una etiqueta, baja con otra.'], ['mac', 'Las subinterfaces comparten MAC.'], ['ttl', 'TTL − 1: hay router.']],
    steps: [
      { t: 'Haz ping de <b>PC-Admin</b> a <b>PC-Eco</b> y mira la etiqueta del sobre al pasar por el cable del router.', ok: () => gev.has('ping-pc-admin-to-pc-eco-ok') && gev.has('anim-icmp'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
      { t: 'En la consola, pulsa el <b>tramo 1</b>: por el troncal va con VID 10.', ok: () => gev.has('leg-tag-10'), where: 'lab', focus: '[data-leg="1"]' },
      { t: 'Pulsa el <b>tramo 2</b>: mismo cable, VID 16. Fíjate también en la MAC de origen.', ok: () => gev.has('leg-tag-16'), where: 'lab', focus: '[data-leg="2"]' },
      { t: 'Y ahora de <b>PC-Admin</b> a <b>PC-Secre</b>, en su misma VLAN: ¿sube al router?', ok: () => gev.has('ping-pc-admin-to-pc-secre-ok'), where: 'lab', focus: '#ivdst,#ivsend' },
    ],
    quiz: [
      { q: 'PC-Eco recibe la respuesta de PC-Admin con <code>ttl=63</code>. ¿Qué te dice?', opts: ['Que hay 63 equipos', 'Que pasó por un router (64 − 1)', 'Que se perdió un paquete'], a: 1, why: 'Linux empieza en 64. Cada router resta 1. Entre VLAN siempre hay al menos un salto.' },
      { q: '¿Qué MAC de origen lleva la trama que baja con la etiqueta 16?', opts: ['La de PC-Admin', 'La de eth0 del router: las subinterfaces la comparten', 'La del switch'], a: 1, why: 'Las subinterfaces no tienen tarjeta propia: usan la MAC de su padre. Lo que las distingue es la etiqueta.' },
      { q: 'Si toda la planta habla con los servidores, ¿qué cable se llena antes?', opts: ['El de cada PC', 'El troncal del router: cada paquete entre VLAN lo cruza dos veces', 'Ninguno'], a: 1, why: 'Es el punto débil del router en un palo: todo lo que va entre VLAN sube y baja por el mismo cable.' },
    ],
    outro: 'Cuando algo falla aquí, casi siempre es el troncal. Vamos a romperlo a propósito.',
  },
  {
    id: 'v5', title: 'Averías del troncal', th: 'warn', view: 'lab',
    setup: () => campus({ vlans: [10, 16, 120], hosts: ['pc-admin', 'pc-secre', 'pc-eco', 'pc-aula'], ports: { 12: { allowed: [10, 120], native: 10 } } }),
    intro: `<p>Dos fallos clásicos del troncal:</p><ul><li><b>La VLAN no está permitida</b>: la subinterfaz existe, pero el switch no le manda esa VLAN. El router pregunta por ARP y nadie contesta: <b>Destination Host Unreachable</b>.</li><li><b>La nativa es una VLAN con subinterfaz</b>: la nativa viaja <b>sin etiqueta</b>, y <code>eth0.10</code> solo recibe tramas con etiqueta 10. Esa VLAN se queda sin gateway.</li></ul><p>Este troncal tiene los dos. Las fichas te dirán qué pasa.</p>`,
    points: [['trunk', 'Permitidas: con etiqueta.'], ['warn', 'Nativa: sin etiqueta.'], ['check', 'La nativa, en una VLAN sin uso.']],
    steps: [
      { t: 'Haz ping de <b>PC-Admin</b> a <b>PC-Eco</b>. No llega ni al gateway: pulsa <b>OPNsense</b> y lee por qué.', ok: () => gev.has('ping-pc-admin-to-pc-eco-fail') && gev.has('sel-fw'), where: 'lab', focus: '#ivsend,[data-node="fw"]' },
      { t: 'En <b>Panel del switch</b>, pon la <b>nativa</b> del puerto 12 en la <b>1</b>.', ok: () => portOf(G.S, 12)?.native === 1, where: 'switch', focus: '[data-native="12"]' },
      { t: 'Ahora falta la 16: márcala en el puerto 12.', ok: () => taggedOn(G.S, 12, 16), where: 'switch', focus: '[data-allow="12-16"]' },
      { t: 'Prueba otra vez de <b>PC-Admin</b> a <b>PC-Eco</b>.', ok: () => gev.has('ping-pc-admin-to-pc-eco-ok') && portOf(G.S, 12)?.native === 1, where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
    ],
    quiz: [
      { q: 'El router dice <code>Destination Host Unreachable</code> desde <code>10.34.10.1</code> al buscar a PC-Eco. ¿Qué miras primero?', opts: ['El cable de PC-Admin', 'Que el troncal deje pasar la VLAN 16', 'El DNS'], a: 1, why: 'El router llegó hasta eth0.16 y preguntó por ARP en la VLAN 16. Si nadie contesta y PC-Eco está bien, la 16 no está llegando al router.' },
      { q: '¿Qué VLAN conviene dejar como nativa del troncal del router?', opts: ['La más usada', 'Una que no uses para nada (la 1, por ejemplo)', 'La de los servidores'], a: 1, why: 'Así todas las VLAN de verdad viajan etiquetadas y llegan a su subinterfaz. Además se evitan trucos de seguridad con la nativa.' },
    ],
    outro: 'En el panel es fácil. Vamos a hacer lo mismo a mano, en un router Linux.',
  },
  {
    id: 'v6', title: 'Subinterfaces en Linux', th: 'build', view: 'term',
    setup: () => with_({ stage: 'linux', vlans: [10, 16], hosts: OFFICE, subs: [10] }, { term: 'fw' }),
    intro: `<p>En Linux, una subinterfaz es un enlace de tipo <code>vlan</code> colgado de la tarjeta física:</p><pre>ip link add link eth0 name eth0.16 type vlan id 16
ip addr add 10.34.16.1/24 dev eth0.16
ip link set eth0.16 up</pre><p>Es lo mismo que hace OPNsense desde su web, y lo que verás en Proxmox cuando una máquina virtual va en una VLAN.</p>`,
    points: [['build', 'ip link add … type vlan id N.'], ['ipnet', 'ip addr add: el gateway.'], ['check', 'Nace apagada: ip link set up.']],
    steps: [
      { t: 'Mira las subinterfaces que hay: <code>cat /proc/net/vlan/config</code>.', ok: () => gev.has('vlan-show'), where: 'term', focus: '.sug button' },
      { t: 'Crea la de la VLAN 16: <code>ip link add link eth0 name eth0.16 type vlan id 16</code>.', ok: () => gev.has('sub-add-16'), where: 'term', focus: '[data-term-input]' },
      { t: 'Ponle su IP: <code>ip addr add 10.34.16.1/24 dev eth0.16</code>.', ok: () => hasIf('eth0.16', '10.34.16.1', 24), where: 'term', focus: '[data-term-input]' },
      { t: 'Enciéndela: <code>ip link set eth0.16 up</code>. Compruébalo con <code>ip -br a</code>.', ok: () => !!rif('eth0.16')?.up && gev.has('ip-a'), where: 'term', focus: '[data-term-input]' },
      { t: 'Desde el router, <code>ping -c 2 10.34.16.30</code> (PC-Eco).', ok: () => gev.has('ping-fw-to-pc-eco-ok'), where: 'term', focus: '[data-term-input]' },
    ],
    quiz: [
      { q: 'Acabas de hacer <code>ip link add … type vlan id 16</code>. ¿Por qué todavía no contesta?', opts: ['Falta reiniciar', 'Le falta la IP y está apagada (DOWN)', 'Linux no sabe VLAN'], a: 1, why: 'La interfaz nueva nace sin IP y en DOWN. Faltan ip addr add e ip link set up.' },
      { q: 'En <code>ip -d link show eth0.16</code>, ¿qué línea confirma la etiqueta?', opts: ['link/ether …', 'vlan protocol 802.1Q id 16', 'mtu 1500'], a: 1, why: 'El detalle (-d) enseña el tipo de enlace: VLAN 802.1Q con id 16.' },
    ],
    outro: 'El router ya tiene sus patas. Pero en Linux hay un interruptor más: el reenvío.',
  },
  {
    id: 'v7', title: 'El interruptor ip_forward', th: 'route', view: 'lab',
    setup: () => with_({ stage: 'linux', vlans: [10, 16], hosts: OFFICE, r: { fwd: false } }, { term: 'fw' }),
    intro: `<p>Un Linux con dos interfaces <b>no es un router</b> hasta que se lo dices: por defecto no reenvía paquetes que no son para él. El interruptor es <code>net.ipv4.ip_forward</code>.</p><p>Con <code>0</code>, cada PC llega a su gateway (es una IP del router), pero nada pasa de una VLAN a otra.</p>`,
    points: [['route', 'ip_forward = 1: reenvía.'], ['gw', 'Con 0, solo contesta él.'], ['check', 'OPNsense ya viene con él.']],
    steps: [
      { t: 'Haz ping de <b>PC-Admin</b> a <b>PC-Eco</b>. Llega al router… y ahí se queda.', ok: () => gev.has('why-not-router'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
      { t: 'En el <b>Terminal</b> del router: <code>sysctl net.ipv4.ip_forward</code>.', ok: () => gev.has('sysctl-show'), where: 'term', focus: '.sug button' },
      { t: 'Actívalo: <code>sysctl -w net.ipv4.ip_forward=1</code>.', ok: () => !!G.S.r?.fwd, where: 'term', focus: '[data-term-input]' },
      { t: 'Vuelve al <b>Mapa</b> y repite el ping.', ok: () => gev.has('ping-pc-admin-to-pc-eco-ok'), where: 'lab', focus: '#ivsend' },
    ],
    quiz: [
      { q: 'Con <code>ip_forward = 0</code>, PC-Admin hace ping a <code>10.34.16.1</code> (eth0.16 del router). ¿Contesta?', opts: ['Sí: es una IP del propio router', 'No: es de otra VLAN', 'Solo si hay reglas'], a: 0, why: 'El paquete va al router, y es para él: no tiene que reenviar nada. Por eso «llego al gateway de la otra VLAN» no prueba que el router enrute.' },
    ],
    outro: 'Hay otra forma de enrutar entre VLAN sin sacar las tramas del switch: un switch de capa 3.',
  },
  {
    id: 'v8', title: 'El switch de capa 3', th: 'svi', view: 'term',
    setup: () => with_({ stage: 'l3-vacio', vlans: [10, 16], hosts: OFFICE }, { term: 'sw' }),
    intro: `<p>Un <b>switch de capa 3</b> enruta él mismo. En vez de subinterfaces tiene <b>SVI</b> (interfaces de VLAN): <code>interface vlan 10</code> es su pata en la VLAN 10, con la IP del gateway.</p><p>El paquete entra por un puerto, se enruta <b>dentro</b> del switch y sale por el puerto del destino. No hay troncal que subir y bajar: es más rápido, y es lo normal en el núcleo de una red grande.</p>`,
    points: [['switch', 'SVI: interface vlan N.'], ['route', 'ip routing: enruta.'], ['ttl', 'Sin troncal: más rápido.']],
    steps: [
      { t: 'Entra en configuración: <code>enable</code> y luego <code>configure terminal</code>.', ok: () => gev.has('cli-conf'), where: 'term', focus: '.sug button' },
      { t: 'La SVI de la VLAN 10: <code>interface vlan 10</code>, <code>ip address 10.34.10.1 255.255.255.0</code>, <code>no shutdown</code> y <code>exit</code>.', ok: () => sviLive(10) && G.S.sw.svis.find((s) => s.vlan === 10)?.ip === GW[10], where: 'term', focus: '[data-term-input]' },
      { t: 'Igual para la 16, con <code>10.34.16.1</code>.', ok: () => sviLive(16) && G.S.sw.svis.find((s) => s.vlan === 16)?.ip === GW[16], where: 'term', focus: '[data-term-input]' },
      { t: 'Que enrute: <code>ip routing</code>. Luego <code>end</code> y <code>show ip interface brief</code>.', ok: () => G.S.sw.routing && gev.has('show-ip-int'), where: 'term', focus: '[data-term-input]' },
      { t: 'En el <b>Mapa</b>, ping de <b>PC-Admin</b> a <b>PC-Eco</b>: mira por dónde va.', ok: () => gev.has('ping-pc-admin-to-pc-eco-ok') && gev.has('via-sw'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
    ],
    quiz: [
      { q: 'En la CLI, ¿qué máscara pones para un /24?', opts: ['/24', '255.255.255.0', '0.0.0.255'], a: 1, why: 'La CLI estilo IOS pide la máscara en decimal con puntos: ip address 10.34.10.1 255.255.255.0.' },
      { q: 'La SVI tiene IP y está encendida, pero PC-Admin no llega a PC-Eco. ¿Qué falta?', opts: ['ip routing', 'Un troncal', 'Más VLAN'], a: 0, why: 'Sin ip routing el switch contesta en sus SVI, pero no pasa paquetes de una a otra. Es su ip_forward.' },
      { q: '¿Qué ventaja tiene frente al router en un palo?', opts: ['Ninguna', 'El tráfico entre VLAN no sube y baja por un cable: se enruta dentro del switch', 'Que no necesita IP'], a: 1, why: 'El router en un palo es barato y sencillo; el de capa 3 aguanta mucho más tráfico. Las reglas finas suelen seguir en el firewall.' },
    ],
    outro: 'Ya sabes unir VLAN de tres formas. Ahora lo importante: decidir quién puede pasar.',
  },
  {
    id: 'v9', title: 'Reglas entre VLAN', th: 'fw', view: 'lab', setup: () => campus({ vlans: [10, 16, 120], hosts: ['pc-admin', 'pc-eco', 'pc-aula'] }),
    intro: `<p>Separar en VLAN y luego enrutarlo todo no sirve de mucho. Lo que se quiere es: <b>Aulas</b> sale a Internet, pero no entra en <b>Admin</b>.</p><p>En OPNsense las reglas van en la interfaz por la que <b>entra</b> el tráfico, se leen de arriba abajo y <b>gana la primera</b> que coincide. La respuesta de una conexión permitida vuelve sola: el firewall la recuerda (es <b>stateful</b>).</p>`,
    points: [['fw', 'Reglas en la interfaz de entrada.'], ['seq', 'Gana la primera que coincide.'], ['check', 'Las respuestas vuelven solas.']],
    steps: [
      { t: 'Ahora mismo todo está permitido. Haz ping de <b>PC-Aula</b> a <b>PC-Admin</b>.', ok: () => gev.has('ping-pc-aula-to-pc-admin-ok'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
      { t: 'En <b>Panel del router</b>, <b>Reglas</b>, interfaz <code>eth0.120</code>: añade <b>al principio</b> una regla que <b>bloquee todo</b> de la red de Aulas a la red de Admin.', ok: () => judgeIs(G.S, 'eth0.120', IP.aula, IP.admin, 'block') && judgeIs(G.S, 'eth0.120', IP.aula, IP.inet, 'pass'), where: 'router', focus: '[data-rtab="rules"],[data-rule-new]' },
      { t: 'Repite el ping de <b>PC-Aula</b> a <b>PC-Admin</b>.', ok: () => gev.has('ping-pc-aula-to-pc-admin-fail') && gev.has('why-rule'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
      { t: 'Y al revés, de <b>PC-Admin</b> a <b>PC-Aula</b>. ¿Pasa? ¿Y la respuesta?', ok: () => gev.has('ping-pc-admin-to-pc-aula-ok'), where: 'lab', focus: '#ivsrc,#ivdst,#ivsend' },
    ],
    quiz: [
      { q: 'Quieres que Aulas no entre en Admin. ¿En qué interfaz va la regla?', opts: ['En eth0.10 (Admin)', 'En eth0.120 (Aulas), por donde entra el tráfico', 'En la wan'], a: 1, why: 'Las reglas filtran lo que entra por cada interfaz. El tráfico de Aulas entra por eth0.120.' },
      { q: 'Admin hace ping a Aulas y funciona, aunque hay una regla que bloquea Aulas → Admin. ¿Por qué vuelve la respuesta?', opts: ['Por error', 'El firewall recuerda la conexión y deja volver la respuesta', 'Porque ping no cuenta'], a: 1, why: 'La conexión la empezó Admin, y eth0.10 la permite. La respuesta es parte de esa conexión: pasa sin mirar las reglas de eth0.120.' },
    ],
    outro: 'Bloquear redes enteras es fácil. Lo fino es abrir solo un puerto, y que el orden de las reglas no te traicione.',
  },
  {
    id: 'v10', title: 'Orden y puertos', th: 'port', view: 'lab',
    setup: () =>
      campus({
        vlans: [8, 10, 120],
        hosts: ['pc-admin', 'pc-aula', 'pve50'],
        rules: [R(1, 'eth0.120', 'pass', 'net:eth0.120', 'any', 'Aulas: todo permitido'), R(2, 'eth0.120', 'block', 'net:eth0.120', 'net:eth0.8', 'Aulas no entra en Servidores'), passAll('eth0.10', 3), passAll('eth0.8', 4)],
      }),
    intro: `<p>Alguien añadió «Aulas no entra en Servidores»… <b>debajo</b> de «Aulas: todo permitido». Como gana la primera que coincide, la de bloquear no se usa nunca.</p><p>Además, las reglas pueden ir por <b>puerto</b>: la web de Proxmox (pve50) escucha en el <b>TCP 8006</b>. Admin tiene que llegar; Aulas, no.</p>`,
    points: [['seq', 'El orden importa.'], ['port', 'Reglas por puerto TCP.'], ['clock', 'Bloqueado: timeout, no refused.']],
    steps: [
      { t: 'En <b>Pruébalo tú</b>, elige <b>Conexión TCP</b>, puerto <b>8006</b>, de <b>PC-Aula</b> a <b>pve50</b>. Entra, y no debería.', ok: () => gev.has('tcp-pc-aula-to-pve50-8006-open'), where: 'lab', focus: '#ivproto,#ivport,#ivsend' },
      { t: 'En <b>Panel del router</b>, <b>Reglas</b> de <code>eth0.120</code>: <b>sube</b> la regla de bloquear por encima de la de permitir.', ok: () => judgeIs(G.S, 'eth0.120', IP.aula, IP.pve, 'block', tcp(8006)), where: 'router', focus: '[data-rtab="rules"],[data-rule-list]' },
      { t: 'Repite la conexión de <b>PC-Aula</b> a <b>pve50</b>, TCP 8006. Mira cómo falla: no es un «refused».', ok: () => gev.has('tcp-pc-aula-to-pve50-8006-timeout'), where: 'lab', focus: '#ivsrc,#ivsend' },
      { t: 'Y desde <b>PC-Admin</b> a <b>pve50</b>, TCP 8006.', ok: () => gev.has('tcp-pc-admin-to-pve50-8006-open'), where: 'lab', focus: '#ivsrc,#ivsend' },
    ],
    quiz: [
      { q: 'Reglas de eth0.120: 1) permitir todo, 2) bloquear a Servidores. ¿Qué pasa con Aulas → pve50?', opts: ['Se bloquea', 'Pasa: gana la regla 1 y la 2 no se mira', 'Depende del puerto'], a: 1, why: 'Primera coincidencia, y se acabó. Lo concreto (bloquear algo) va arriba; lo general (permitir el resto), abajo.' },
      { q: 'Un puerto bloqueado por el firewall, ¿qué le parece al que se conecta?', opts: ['Connection refused', 'Timed out: no contesta nada', 'Conecta y se cierra'], a: 1, why: 'El firewall tira el paquete sin avisar. Refused es otra cosa: llegaste al equipo y nadie escucha en ese puerto.' },
    ],
    outro: 'Ya sabes unir VLAN y decidir quién pasa. Ponlo a prueba en los retos.',
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Une Admin y Economía', th: 'trunk', view: 'router',
    brief: '<p>El router OPNsense está recién instalado: su <code>eth0</code> va al puerto 12, pero no tiene subinterfaces y el troncal no lleva nada.</p><p>Haz que <b>Admin</b> (VLAN 10) y <b>Economía</b> (VLAN 16) se hablen en los dos sentidos, con el gateway en la <code>.1</code> de cada red.</p>',
    hints: ['Una subinterfaz por VLAN: etiqueta 10 con 10.34.10.1/24 y etiqueta 16 con 10.34.16.1/24.', 'El puerto 12 ya es troncal, pero tiene que llevar la 10 y la 16 con etiqueta.', 'En OPNsense una interfaz sin reglas lo bloquea todo: añade «Permitir todo desde esta red» en las dos.'],
    setup: () => campus({ stage: 'palo-vacio', vlans: [10, 16], hosts: OFFICE }),
    checks: [
      ['eth0.10 con 10.34.10.1/24', () => hasIf('eth0.10', '10.34.10.1', 24) && ifLive(rif('eth0.10')!)],
      ['eth0.16 con 10.34.16.1/24', () => hasIf('eth0.16', '10.34.16.1', 24) && ifLive(rif('eth0.16')!)],
      ['El troncal lleva la 10 y la 16 con etiqueta', () => taggedOn(G.S, 12, 10) && taggedOn(G.S, 12, 16)],
      ['PC-Admin llega a PC-Eco', () => ok('pc-admin', IP.eco)],
      ['PC-Eco llega a PC-Secre', () => ok('pc-eco', IP.secre)],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'El troncal a medias', th: 'warn', view: 'lab',
    brief: '<p>Las subinterfaces del router están bien. Pero desde el cambio del viernes, solo Admin y Economía tienen red fuera de su VLAN: <b>Aulas</b> y los <b>Servidores</b> no llegan ni a su gateway.</p><p>Arregla el troncal del puerto 12 sin tocar el router.</p>',
    hints: ['Pulsa OPNsense en el mapa: su ficha dice qué subinterfaces están aisladas y por qué.', 'Mira qué VLAN lleva el troncal con etiqueta, y cuál es la nativa.', 'La nativa viaja sin etiqueta: déjala en la 1, y marca la 8 y la 120.'],
    setup: () => campus({ ports: { 12: { allowed: [10, 16], native: 120 } } }),
    checks: [
      ['Todos llegan a su gateway', allGw],
      ['La nativa del troncal no es ninguna VLAN en uso', () => ![8, 10, 16, 120].includes(portOf(G.S, 12)?.native ?? 0)],
      ['PC-Aula llega a PC-Eco', () => ok('pc-aula', IP.eco)],
      ['PC-Admin entra en la web de pve50 (TCP 8006)', () => ok('pc-admin', IP.pve, tcp(8006))],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'Gateways cruzados', th: 'gw', view: 'router',
    brief: '<p>Quien configuró el router se lio: las IP de <code>eth0.10</code> y <code>eth0.16</code> están cambiadas, la de Aulas está apagada y a <b>PC-Secre</b> le pusieron un gateway que no existe.</p><p>Deja cada VLAN con su gateway en la <code>.1</code> y que todos se hablen.</p>',
    hints: ['Si pones 10.34.10.1 en eth0.10 mientras la tiene eth0.16, el panel no te deja: quítala antes de la otra (déjala vacía).', 'eth0.120 está apagada: enciéndela en su fila.', 'El gateway de PC-Secre se cambia en su ficha (pulsa el equipo en el mapa).'],
    setup: () => campus({ vlans: [10, 16, 120], hosts: ['pc-admin', 'pc-secre', 'pc-eco', 'impresora', 'pc-aula'], sub: { 'eth0.10': { ip: '10.34.16.1' }, 'eth0.16': { ip: '10.34.10.1' }, 'eth0.120': { up: false } }, h: { 'pc-secre': { gw: '10.34.10.254' } } }),
    checks: [
      ['eth0.10 es 10.34.10.1 y eth0.16 es 10.34.16.1', () => hasIf('eth0.10', '10.34.10.1', 24) && hasIf('eth0.16', '10.34.16.1', 24)],
      ['eth0.120 está encendida', () => !!rif('eth0.120')?.up],
      ['Todos llegan a su gateway', allGw],
      ['PC-Secre llega a PC-Eco', () => ok('pc-secre', IP.eco)],
      ['PC-Aula llega a PC-Admin', () => ok('pc-aula', IP.admin)],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Nueva VLAN: Aulas', th: 'build', view: 'switch',
    brief: '<p>Se estrena la planta de aulas. <b>PC-Aula</b> ya está enchufado al puerto 7 con <code>10.34.120.40/24</code> y gateway <code>10.34.120.1</code>, pero la <b>VLAN 120</b> no existe en ningún sitio.</p><p>Móntala de punta a punta: switch, troncal, router y reglas. Aulas tiene que salir a Internet, y Admin tiene que poder llegar a Aulas.</p>',
    hints: ['En el Panel del switch, crea la VLAN 120 (Aulas). El puerto 7 ya apunta a ella.', 'Marca la 120 en el troncal del puerto 12.', 'En el router: subinterfaz con etiqueta 120 y 10.34.120.1/24. Y una regla en eth0.120 para que su tráfico salga.'],
    setup: () => campus({ vlans: [8, 10, 16], hosts: ['pc-admin', 'pc-eco', 'pc-aula', 'pve50'] }),
    checks: [
      ['Existe la VLAN 120', () => vexists(G.S, 120)],
      ['El troncal lleva la 120', () => taggedOn(G.S, 12, 120)],
      ['eth0.120 con 10.34.120.1/24', () => hasIf('eth0.120', '10.34.120.1', 24) && ifLive(rif('eth0.120')!)],
      ['PC-Aula llega a su gateway', () => gwOk('pc-aula')],
      ['PC-Aula sale a Internet', () => ok('pc-aula', IP.inet)],
      ['PC-Admin llega a PC-Aula', () => ok('pc-admin', IP.aula)],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Aulas: Internet e impresora', th: 'fw', view: 'router',
    brief: '<p>Ahora todo está abierto. La dirección pide:</p><ul><li><b>Aulas</b> sale a Internet y puede imprimir (TCP 9100 en la impresora, <code>10.34.16.50</code>), pero no entra en nada más: ni en Admin, ni en Economía, ni en los servidores.</li><li><b>Admin</b> sigue llegando a todo, Aulas incluido, y a la web de pve50.</li></ul>',
    hints: ['Todo se hace en las reglas de eth0.120: Admin no hay que tocarlo.', 'Orden: primero la excepción (permitir TCP 9100 a 10.34.16.50), luego bloquear la red interna (10.34.0.0/16), y al final permitir el resto.', 'Otra forma de «solo Internet»: destino «Internet (todo menos 10.34.0.0/16)».'],
    setup: () => campus(),
    checks: [
      ['PC-Aula sale a Internet', () => ok('pc-aula', IP.inet)],
      ['PC-Aula imprime (TCP 9100)', () => ok('pc-aula', IP.imp, tcp(9100))],
      ['PC-Aula no llega a PC-Admin ni a PC-Eco', () => !ok('pc-aula', IP.admin) && !ok('pc-aula', IP.eco)],
      ['PC-Aula no entra en la web de pve50', () => !ok('pc-aula', IP.pve, tcp(8006))],
      ['PC-Aula no entra en la web de la impresora (TCP 80)', () => !ok('pc-aula', IP.imp, tcp(80))],
      ['PC-Admin llega a PC-Aula y a la web de pve50', () => ok('pc-admin', IP.aula) && ok('pc-admin', IP.pve, tcp(8006))],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Pasa a capa 3', th: 'svi', view: 'term',
    brief: '<p>Han cambiado el switch de planta por uno de <b>capa 3</b>. Sin router: el switch tiene que ser el gateway de las cuatro VLAN, con las mismas IP de antes (la <code>.1</code> de cada red).</p><p>Usa la CLI (Terminal) o el Panel del switch. Ojo con los Servidores: su red es un <code>/23</code>.</p>',
    hints: ['enable, configure terminal, y para cada VLAN: interface vlan N, ip address, no shutdown, exit.', 'El /23 en máscara es 255.255.254.0: ip address 10.34.8.1 255.255.254.0.', 'No olvides ip routing.'],
    setup: () => with_({ stage: 'l3-vacio' }, { term: 'sw' }),
    checks: [
      ['Una SVI activa por VLAN con la .1', () => [8, 10, 16, 120].every((v) => sviLive(v) && G.S.sw.svis.find((s) => s.vlan === v)?.ip === GW[v])],
      ['La Vlan8 es /23', () => G.S.sw.svis.find((s) => s.vlan === 8)?.prefix === 23],
      ['El switch enruta (ip routing)', () => G.S.sw.routing],
      ['Todos llegan a su gateway', allGw],
      ['PC-Admin llega a PC-Eco y PC-Aula a pve50', () => ok('pc-admin', IP.eco) && ok('pc-aula', IP.pve)],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'La avería del lunes', th: 'broken', view: 'lab',
    brief: '<p>Lunes, 8:00. Nadie trabaja: «no hay red». Hay <b>cuatro</b> fallos repartidos entre el switch y el router.</p><p>Usa el mapa, las fichas, los paneles y el terminal para encontrarlos. Cuando acabes: todos llegan a su gateway, Economía imprime, Aulas sale a Internet y Admin entra en la web de pve50.</p>',
    hints: ['Empieza por las fichas: cada PC dice si su gateway contesta en su VLAN, y OPNsense dice qué subinterfaces están aisladas.', 'Revisa el puerto de PC-Eco y la nativa del troncal.', 'Mira también si alguna subinterfaz está apagada y el orden de las reglas de eth0.16.'],
    setup: () =>
      campus({
        ports: { 12: { native: 120 }, 4: { vlan: 10 } },
        sub: { 'eth0.8': { up: false } },
        rules: [passAll('eth0.8', 1), passAll('eth0.10', 2), R(3, 'eth0.16', 'block', 'any', 'any', 'Pruebas del viernes: cortar Economía'), passAll('eth0.16', 4), passAll('eth0.120', 5)],
      }),
    checks: [
      ['Todos llegan a su gateway', allGw],
      ['PC-Eco imprime (TCP 9100)', () => ok('pc-eco', IP.imp, tcp(9100))],
      ['PC-Eco llega a PC-Admin', () => ok('pc-eco', IP.admin)],
      ['PC-Aula sale a Internet', () => ok('pc-aula', IP.inet)],
      ['PC-Admin entra en la web de pve50', () => ok('pc-admin', IP.pve, tcp(8006))],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'palo', title: 'El router en un palo', th: 'stick', desc: 'La planta entera: cuatro VLAN, un troncal al puerto 12 y OPNsense con una subinterfaz por VLAN. Todo abierto.', make: () => campus() },
  { id: 'islas', title: 'Sin router', th: 'vlan', desc: 'Las cuatro VLAN, cada una aislada: comprueba que nada cruza de una a otra.', make: () => campus({ stage: 'islas' }) },
  { id: 'cables', title: 'Un cable por VLAN', th: 'two', desc: 'El método clásico: una interfaz física del router por VLAN, en puertos de acceso.', make: () => campus({ stage: 'cables', vlans: [10, 16], hosts: OFFICE }) },
  { id: 'linux', title: 'Router Linux', th: 'build', view: 'term', desc: 'El router es un Linux: monta y desmonta subinterfaces con ip link desde su terminal.', make: () => with_({ stage: 'linux' }, { term: 'fw' }) },
  { id: 'l3', title: 'Switch de capa 3', th: 'svi', desc: 'El switch enruta con sus SVI: compara el camino con el del router en un palo.', make: () => with_({ stage: 'l3' }, { term: 'sw' }) },
  { id: 'vacio', title: 'Router sin configurar', th: 'build', view: 'router', desc: 'OPNsense recién instalado, sin subinterfaces ni reglas: móntalo desde cero.', make: () => campus({ stage: 'palo-vacio' }) },
  {
    id: 'reglas', title: 'Con reglas', th: 'fw', view: 'router', desc: 'Aulas solo sale a Internet e imprime; Admin entra en todo. Mira las reglas de eth0.120 y pruébalas.',
    make: () =>
      campus({
        rules: [
          passAll('eth0.8', 1),
          passAll('eth0.10', 2),
          passAll('eth0.16', 3),
          R(4, 'eth0.120', 'pass', 'net:eth0.120', '10.34.16.50', 'Imprimir', { proto: 'tcp', port: 9100 }),
          R(5, 'eth0.120', 'block', 'net:eth0.120', '10.34.0.0/16', 'Nada de la red interna'),
          R(6, 'eth0.120', 'pass', 'net:eth0.120', 'any', 'Internet'),
        ],
      }),
  },
];
