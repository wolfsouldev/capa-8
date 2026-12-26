// Módulo 26: redes en Proxmox. Lecciones, retos y escenarios.
import type { Lesson, Challenge, Preset } from '../types';
import { G, gev } from '../../labs/pve/store.svelte';
import { active, cluster, go, ifc, NODES, portOf, vm, vnetOf, web, zoneOf, type NodeId, type PortId, type Pve, type Svc } from '../../engine/pve';
import { access, bonded, br, DB, good, L1, L2, LACP, MG, mkVm, net, nic, plain, rule, trunk, TWO, vlanIf, WEB, type Opt } from '../../labs/pve/scene';

const S = (o: Opt = {}) => () => net(o);
const N = () => G.S;
const ok = (a: string, b: string, s: Svc = 'ping') => go(N(), a, b, s).ok;
const code = (a: string, b: string, s: Svc = 'ping') => go(N(), a, b, s).code;
const card = (id: number, i = 0) => vm(N(), id)?.nics[i];
const pass = (p: PortId, v: number) => N().sw[p].mode === 'trunk' && N().sw[p].allowed.includes(v);
const onNet = (id: number, k: string) => { const v = vnetOf(N(), card(id)?.br ?? ''); return !!v && zoneOf(N(), v.zone)?.k === k; };
const hasNet = (k: string) => N().sdn.vnets.some((v) => zoneOf(N(), v.zone)?.k === k);
const BR1 = br('vmbr1', [], { aware: false });
const LAN = (o = {}) => ({ br: 'vmbr0', tag: 0, gw: '', ...o });
/** ¿aguanta si se corta cualquiera de los dos cables de un nodo? */
const holds = (n: NodeId) => ['eno1', 'eno2'].every((x) => {
  const c = JSON.parse(JSON.stringify(N())) as Pve;
  c.cab[portOf(n, x)] = false;
  return web(c, n) && c.vms.filter((v) => v.node === n && v.on).every((v) => go(c, String(v.id), v.nics[0].gw).ok);
});
const INNER = [mkVm(100, 'web', 'pve1', nic('vmbr0', 30, '10.34.30.100/24'), nic('vmbr1', 0, '10.10.10.100/24', { gw: '' })), mkVm(101, 'bd', 'pve1', nic('vmbr1', 0, '10.10.10.101/24', { gw: '' }))];
const FT = '#pvfrom,#pvto,#pvgo';

export const LESSONS: Lesson[] = [
  {
    id: 'p1', title: 'Un switch dentro del servidor', th: 'vm', view: 'lab', setup: S({ vms: [WEB(), DB(), L2()] }),
    intro: `<p><b>Proxmox</b> es un sistema para tener muchas máquinas virtuales en un servidor. Cada máquina cree que tiene su tarjeta de red y su cable, pero el cable es de mentira: acaba en un <b>bridge</b>, que es un switch hecho con software.</p><p>El bridge se llama <code>vmbr0</code>, y uno de sus puertos es la tarjeta de verdad del servidor, <code>eno1</code>. Por ahí se sale al mundo.</p>`,
    points: [['switch', 'vmbr0 es un switch.'], ['vm', 'Las máquinas, enchufadas a él.'], ['cable', 'eno1 es la salida.']],
    steps: [
      { t: 'Manda un ping de <b>web</b> a <b>bd</b>. Mira por dónde va.', ok: () => gev.has('ok-100-101'), where: 'lab', focus: FT },
      { t: 'Pulsa el cable de <code>eno1</code> de <b>pve1</b> para <b>quitarlo</b>.', ok: () => gev.has('unplug-p1'), where: 'lab', focus: '[data-cable="pve1/eno1"]' },
      { t: 'Repite el ping de <b>web</b> a <b>bd</b>: sigue yendo.', ok: () => gev.has('inside-cut'), where: 'lab', focus: FT },
      { t: 'Ahora prueba de <b>tu PC</b> a <b>web</b>. No llega.', ok: () => gev.has('t-pc-100-noarp'), where: 'lab', focus: FT },
      { t: 'Pon el cable otra vez y vuelve a probar desde tu PC.', ok: () => N().cab.p1 && gev.has('ok-pc-100'), where: 'lab', focus: `[data-cable="pve1/eno1"],${FT}` },
    ],
    quiz: [
      { q: 'Dos máquinas virtuales del mismo servidor y la misma red se mandan un fichero. ¿Pasa por el switch de la sala?', opts: ['Sí, siempre', 'No: lo resuelve el bridge, dentro del servidor'], a: 1, why: 'Por eso puede ir a muchos gigabits, y por eso el switch de la sala no lo ve.' },
      { q: '¿Qué es <code>vmbr0</code>?', opts: ['Una tarjeta de red', 'Un switch hecho con software', 'Una máquina virtual'], a: 1, why: 'Es un bridge de Linux, el mismo que verías en cualquier servidor.' },
    ],
    outro: 'De momento todas están en la misma red. Vamos a separarlas.',
  },
  {
    id: 'p2', title: 'Cada máquina, en su VLAN', th: 'vlan', view: 'lab', setup: S({ pve1: plain('pve1', false), sw: trunk([99]), vms: [WEB('pve1', { tag: 0 }), DB('pve1', { tag: 0 }), L1('pve1', { tag: 0 })] }),
    intro: `<p>Por el cable de un Proxmox van varias VLAN, así que su puerto en el switch es un <b>trunk</b>. La etiqueta la pone el servidor: en la tarjeta de cada máquina escribes su <b>número de VLAN</b>, y ella ni se entera.</p><p>La casilla <b>VLAN aware</b> hace que un solo bridge entienda todas las etiquetas. Sin ella también va, pero Proxmox tiene que fabricar un bridge escondido por cada VLAN.</p>`,
    points: [['trunk', 'Al servidor, un trunk.'], ['pvid', 'La etiqueta, en la máquina.'], ['mix', 'VLAN aware: un bridge para todas.']],
    steps: [
      { t: 'En <b>Nodo</b>, marca <b>VLAN aware</b> en <code>vmbr0</code> de pve1 y pulsa <b>Aplicar</b>.', ok: () => !!ifc(N(), 'pve1', 'vmbr0')?.aware, where: 'host', focus: '[data-if-aware="vmbr0"],[data-apply]' },
      { t: 'En el mapa, pulsa <b>web</b> y ponle la etiqueta <b>30</b>.', ok: () => card(100)?.tag === 30, where: 'lab', focus: '[data-node="vm:100"],[data-n-tag="0"]' },
      { t: 'Prueba de <b>tu PC</b> a <b>web</b>: SW1 no deja pasar la 30.', ok: () => gev.has('t-pc-100'), where: 'lab', focus: FT },
      { t: 'En <b>Switch</b>, deja pasar la <b>30</b> y la <b>40</b> por Gi1/0/1.', ok: () => pass('p1', 30) && pass('p1', 40), where: 'sw', focus: '[data-sw-al="p1-30"],[data-sw-al="p1-40"]' },
      { t: 'Vuelve a probar de <b>tu PC</b> a <b>web</b>.', ok: () => gev.has('ok-pc-100'), where: 'lab', focus: FT },
      { t: 'Pon <b>lab1</b> en la <b>40</b> y manda un ping de <b>lab1</b> a <b>web</b>. Pasa por R1.', ok: () => card(102)?.tag === 40 && gev.has('ok-102-100'), where: 'lab', focus: `[data-node="vm:102"],[data-n-tag="0"],${FT}` },
    ],
    quiz: [
      { q: 'La máquina tiene la etiqueta 40 en Proxmox. ¿Hay que configurar la VLAN 40 dentro de su sistema?', opts: ['Sí', 'No: ella manda sin etiqueta, y se la pone el bridge'], a: 1, why: 'Es como un puerto de acceso: el aparato no sabe en qué VLAN está.' },
      { q: 'Dos máquinas del mismo servidor, una en la 30 y otra en la 40. ¿Cómo se hablan?', opts: ['Directamente, por el bridge', 'Salen hasta el router y vuelven a entrar'], a: 1, why: 'Son redes distintas. Estar en la misma caja no cambia nada.' },
    ],
    outro: 'Las máquinas ya están ordenadas. Falta el propio servidor, que también tiene una dirección.',
  },
  {
    id: 'p3', title: 'Quedarse fuera, y volver', th: 'lock', view: 'host', setup: S({ vms: [WEB()] }),
    intro: `<p>La web de Proxmox se abre en la dirección del nodo, el puerto 8006. Ahora esa dirección está <b>encima de vmbr0</b>, sin etiqueta: depende de cuál sea la VLAN nativa del switch.</p><p>Es más claro ponerla en <code>vmbr0.99</code>: la VLAN 99, con su etiqueta. Pero si te equivocas, la web deja de contestar y <b>te quedas fuera</b>. Te va a pasar algún día, así que vamos a hacerlo a propósito.</p>`,
    points: [['build', 'Primero, pendiente.'], ['warn', 'Aplicar puede echarte.'], ['web', 'vmbr0.99: con etiqueta.']],
    steps: [
      { t: 'En <b>pve1</b>, borra la dirección y la puerta de enlace de <code>vmbr0</code>. Queda <b>pendiente</b>.', ok: () => gev.has('if-ip') && gev.has('if-gw'), where: 'host', focus: '[data-if-ip="vmbr0"],[data-if-gw="vmbr0"]' },
      { t: 'Lee las líneas en rojo y, aun así, <b>aplica</b>.', ok: () => gev.has('lockout-pve1'), where: 'host', focus: '[data-apply]' },
      { t: 'La web ya no contesta. Ve a la <b>consola física</b>.', ok: () => gev.has('phys-pve1'), where: 'host', focus: '[data-phys]' },
      { t: 'Añade una <b>VLAN</b> con el nombre <code>vmbr0.99</code>, dirección <code>10.34.99.11/24</code> y puerta <code>10.34.99.1</code>. Aplica.', ok: () => ifc(N(), 'pve1', 'vmbr0.99')?.ip === MG.pve1, where: 'host', focus: '[data-add-if="vlan"],[data-if="vmbr0.99"],[data-apply]' },
      { t: 'Aún no va: SW1 manda la 99 <b>sin etiqueta</b>, porque es su nativa. En <b>Switch</b>, pon la nativa de Gi1/0/1 en la <b>1</b>.', ok: () => web(N(), 'pve1') && !!ifc(N(), 'pve1', 'vmbr0.99'), where: 'sw', focus: '[data-sw-nat="p1"]' },
    ],
    quiz: [
      { q: 'Aplicas un cambio y la web de Proxmox deja de abrirse. ¿Qué ha pasado con las máquinas virtuales?', opts: ['Se han apagado', 'Siguen encendidas. Lo que has perdido es la dirección del nodo'], a: 1, why: 'Si solo has tocado la dirección del nodo, las máquinas ni lo notan.' },
      { q: '¿Qué conviene tener a mano antes de cambiar la red de un servidor lejano?', opts: ['Una forma de entrar que no dependa de esa red (iDRAC, iLO, alguien allí)', 'Otra pestaña del navegador'], a: 0, why: 'La pestaña usa la misma red que estás a punto de romper.' },
    ],
    outro: 'Los dos lados de un cable tienen que estar de acuerdo en cuál va sin etiqueta. Es la causa de casi todos estos sustos.',
  },
  {
    id: 'p4', title: 'Dos cables, uno de reserva', th: 'mute', view: 'host', setup: S({ cab: TWO, vms: [WEB(), DB(), L2()] }),
    intro: `<p>Con un cable, si se rompe, se caen todas las máquinas a la vez. Has puesto un segundo cable en <code>eno2</code>, y ahora hay que usarlo.</p><p>Lo primero que se le ocurre a cualquiera es meter las dos tarjetas en <code>vmbr0</code>. Eso hace un <b>bucle</b>. Lo correcto es un <b>bond</b>: dos tarjetas que se comportan como una.</p>`,
    points: [['loop', 'Dos sueltas: un bucle.'], ['bond', 'Un bond: una sola.'], ['cable', 'Se rompe uno, sigue el otro.']],
    steps: [
      { t: 'Haz la prueba mala: en <code>vmbr0</code> de <b>pve1</b>, pon los puertos <code>eno1 eno2</code> y aplica.', ok: () => gev.has('loop'), where: 'host', focus: '[data-if-ports="vmbr0"],[data-apply]' },
      { t: 'En el mapa, pulsa la tarjeta <b>eno2</b> de pve1: SW1 la ha <b>bloqueado</b>.', ok: () => gev.has('sel-pve1/eno2'), where: 'lab', focus: '[data-node="pve1/eno2"]' },
      { t: 'Ahora bien. Añade un <b>Bond</b> con las tarjetas <code>eno1 eno2</code>, en <b>active-backup</b>, y pon <code>bond0</code> como único puerto de <code>vmbr0</code>. Aplica.', ok: () => { const b = ifc(N(), 'pve1', 'bond0'); return b?.ports.length === 2 && ifc(N(), 'pve1', 'vmbr0')?.ports.join() === 'bond0'; }, where: 'host', focus: '[data-add-if="bond"],[data-if-ports="bond0"],[data-if-ports="vmbr0"],[data-apply]' },
      { t: 'Quita el cable de <code>eno1</code>.', ok: () => gev.has('unplug-p1'), where: 'lab', focus: '[data-cable="pve1/eno1"]' },
      { t: 'Prueba de <b>tu PC</b> a <b>web</b>: entra por eno2.', ok: () => gev.has('via-pve1/eno2') && gev.has('ok-pc-100'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'Metes dos tarjetas en el mismo bridge, sin bond, y los dos cables van al mismo switch. ¿Qué es eso?', opts: ['El doble de velocidad', 'Un bucle'], a: 1, why: 'Lo que entra por una sale por la otra. Si el switch no tiene spanning tree, la red se cae entera.' },
      { q: '¿Qué hay que configurar en el switch para un bond <code>active-backup</code>?', opts: ['Un canal LACP', 'Nada, salvo que los dos puertos lleven las mismas VLAN'], a: 1, why: 'Para el switch es un aparato que a veces está en un puerto y a veces en otro.' },
    ],
    outro: 'Esto no suma velocidad: la segunda espera. Para usar las dos a la vez hay que hablar con el switch.',
  },
  {
    id: 'p5', title: 'LACP: los dos a la vez', th: 'bond', view: 'host', setup: S({ cab: TWO, pve1: bonded('pve1', 'active-backup', false), vms: [WEB(), DB(), L2()] }),
    intro: `<p>Con <b>LACP</b> el servidor y el switch se ponen de acuerdo para tratar los dos cables como uno. Hay que configurarlo <b>en los dos lados</b>.</p><p>El orden importa. Si empiezas por el servidor, usa un cable mientras el switch no conteste. Si empiezas por el switch, <b>suspende</b> los puertos hasta que alguien le hable LACP, y te quedas fuera.</p>`,
    points: [['shake', 'Los dos lados.'], ['bond', 'Primero, el servidor.'], ['hash', 'Cada conversación, por un cable.']],
    steps: [
      { t: 'En <b>pve1</b>, cambia el modo de <code>bond0</code> a <b>LACP</b> y aplica.', ok: () => ifc(N(), 'pve1', 'bond0')?.mode === '802.3ad', where: 'host', focus: '[data-if-mode="bond0"],[data-apply]' },
      { t: 'En la terminal de pve1, mira <code>cat /proc/net/bonding/bond0</code>. El otro lado es todo ceros.', ok: () => gev.has('cat-bond'), where: 'term', focus: '[aria-label="Orden"]' },
      { t: 'En <b>Switch</b>, mete Gi1/0/1 y Gi1/0/2 en el canal <b>Po1</b>.', ok: () => N().sw.p1.ch > 0 && N().sw.p1.ch === N().sw.p2.ch, where: 'sw', focus: '[data-sw-ch="p1"],[data-sw-ch="p2"]' },
      { t: 'En el mapa, las dos tarjetas están <b>en uso</b>. Quita uno de los cables.', ok: () => gev.has('unplug-p1') || gev.has('unplug-p2'), where: 'lab', focus: '[data-cable="pve1/eno1"]' },
      { t: 'Prueba de <b>tu PC</b> a <b>web</b>.', ok: () => gev.has('ok-pc-100'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'Dos cables de 1 Gb/s en LACP. Copias un solo fichero enorme entre dos máquinas. ¿A cuánto va?', opts: ['A 2 Gb/s', 'A 1 Gb/s como mucho'], a: 1, why: 'Una conversación va entera por un cable. La ganancia se nota con muchas a la vez.' },
      { q: 'Has puesto el canal en el switch y el servidor sigue en active-backup. ¿Qué ves?', opts: ['Todo va, pero más lento', 'Puertos suspendidos y el servidor sin red'], a: 1, why: 'El switch espera LACP y no lo oye. Empieza siempre por el servidor.' },
    ],
    outro: 'Con esto el servidor está bien enchufado. Ahora, lo que se puede hacer por dentro.',
  },
  {
    id: 'p6', title: 'Una red que no sale', th: 'guard', view: 'host', setup: S({ vms: [WEB(), DB(), L2()] }),
    intro: `<p>La base de datos solo la usa la web. ¿Por qué tiene que estar en una red a la que llega todo el mundo?</p><p>Un bridge <b>sin puertos</b> es un switch cerrado: quien esté en él habla con los demás de ese bridge, y con nadie más. La máquina <b>web</b> tendrá dos tarjetas: una hacia fuera y otra hacia dentro.</p>`,
    points: [['guard', 'Sin puertos: cerrado.'], ['two', 'web, con dos tarjetas.'], ['hub', 'Solo dentro de este nodo.']],
    steps: [
      { t: 'En <b>pve1</b>, añade un <b>Bridge</b> sin puertos (<code>vmbr1</code>) y aplica.', ok: () => ifc(N(), 'pve1', 'vmbr1')?.ports.length === 0, where: 'host', focus: '[data-add-if="bridge"],[data-apply]' },
      { t: 'Pulsa <b>web</b> y ponle <b>otra tarjeta</b>, en <code>vmbr1</code>, con <code>10.10.10.100/24</code> y sin puerta.', ok: () => card(100, 1)?.br === 'vmbr1' && card(100, 1)?.ip === '10.10.10.100/24', where: 'lab', focus: '[data-node="vm:100"],[data-nic-add],[data-n-br="1"],[data-n-ip="1"]' },
      { t: 'Pulsa <b>bd</b>: pásala a <code>vmbr1</code>, sin etiqueta, con <code>10.10.10.101/24</code> y sin puerta.', ok: () => { const c = card(101); return c?.br === 'vmbr1' && !c.tag && c.ip === '10.10.10.101/24' && !c.gw; }, where: 'lab', focus: '[data-node="vm:101"],[data-n-br="0"],[data-n-tag="0"],[data-n-ip="0"],[data-n-gw="0"]' },
      { t: 'Prueba <b>base de datos</b> de <b>web</b> a <b>bd</b>.', ok: () => gev.has('ok-100-101-sql'), where: 'lab', focus: '#pvfrom,#pvto,#pvsvc,#pvgo' },
      { t: 'Y ahora de <b>tu PC</b> a <b>bd</b>. Nadie sabe ir hasta ahí.', ok: () => gev.has('t-pc-101-noroute'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'bd está en un bridge sin puertos. ¿Cómo se actualiza su sistema?', opts: ['Igual que siempre', 'No puede salir a Internet: hace falta un intermediario, o una salida con NAT'], a: 1, why: 'Lo cerrado, cerrado está, también para salir. Más adelante verás la zona Simple.' },
      { q: 'Mueves bd a otro nodo que también tiene un <code>vmbr1</code> sin puertos. ¿Sigue viendo a web?', opts: ['Sí', 'No: cada vmbr1 es un switch distinto, dentro de su servidor'], a: 1, why: 'Se llaman igual, pero no hay ningún cable entre ellos.' },
    ],
    outro: 'Y de mover máquinas va la siguiente.',
  },
  {
    id: 'p7', title: 'Mudarse sin apagarse', th: 'migrate', view: 'lab', setup: S({ pve1: [...plain('pve1'), BR1], sw: { p3: trunk([40, 99]) }, vms: [WEB(), DB('pve1', { br: 'vmbr1', tag: 0, ip: '10.10.10.101/24', gw: '' }), L2()] }),
    intro: `<p>Con dos nodos en un <b>clúster</b>, una máquina encendida puede pasar de uno a otro. Se copia su memoria por la red, y al final sigue donde estaba, con la misma dirección y la misma MAC. Nadie se entera.</p><p>Para eso, el otro nodo tiene que ofrecerle <b>la misma red</b>: un bridge con el mismo nombre, y su VLAN en el puerto del switch.</p>`,
    points: [['migrate', 'Encendida, de un nodo a otro.'], ['twin', 'El mismo bridge en los dos.'], ['trunk', 'Y la misma VLAN en su puerto.']],
    steps: [
      { t: 'Prueba de <b>tu PC</b> a <b>web</b>.', ok: () => gev.has('ok-pc-100'), where: 'lab', focus: FT },
      { t: 'Pulsa <b>web</b> y <b>mígrala a pve2</b>.', ok: () => gev.has('mig-100-pve2'), where: 'lab', focus: '[data-node="vm:100"],[data-migrate]' },
      { t: 'Prueba otra vez desde <b>tu PC</b>: está encendida, y no llega.', ok: () => gev.has('t-pc-100-noarp'), where: 'lab', focus: FT },
      { t: 'En <b>Switch</b>, deja pasar la <b>30</b> por Gi1/0/3, el puerto de pve2.', ok: () => pass('p3', 30), where: 'sw', focus: '[data-sw-al="p3-30"]' },
      { t: 'Ahora migra <b>bd</b>. Proxmox se niega.', ok: () => gev.has('mig-101-nobridge'), where: 'lab', focus: '[data-node="vm:101"],[data-migrate]' },
      { t: 'En <b>Nodo</b>, crea <code>vmbr1</code> también en <b>pve2</b>, aplica, y migra bd.', ok: () => gev.has('mig-101-pve2'), where: 'host', focus: '[data-pick-node="pve2"],[data-add-if="bridge"],[data-apply]' },
    ],
    quiz: [
      { q: 'Tras migrar, una máquina encendida no contesta. ¿Dónde miras primero?', opts: ['Dentro de la máquina', 'En el trunk del nodo de destino'], a: 1, why: 'La máquina no ha cambiado. Ha cambiado el cable por el que sale.' },
      { q: '¿Qué avisa Proxmox si falta la VLAN en el puerto del switch?', opts: ['No migra y da un error', 'Nada: él no sabe lo que hay en el switch'], a: 1, why: 'Solo comprueba que exista el bridge. Lo demás es cosa tuya.' },
    ],
    outro: 'Crear lo mismo a mano en cada nodo es fácil con dos. Con diez, se olvida alguno. Para eso está SDN.',
  },
  {
    id: 'p8', title: 'SDN: una red para todo el clúster', th: 'sdn', view: 'dc', setup: S({ vms: [WEB(), L1(), L2()] }),
    intro: `<p>Hasta ahora escribías la etiqueta 40 en cada máquina, a mano. Con <b>SDN</b> (redes definidas por software) defines la red <b>una vez</b>, en el centro de datos, y aparece en todos los nodos.</p><p>Primero una <b>zona</b>, que dice cómo viajan los datos. Dentro, las <b>VNet</b>: cada una es un bridge con nombre. En vez de recordar «vmbr0, etiqueta 40», eliges <code>lab</code>.</p>`,
    points: [['sdn', 'Se define una vez.'], ['zone', 'Zona: cómo viaja.'], ['pvid', 'VNet: una red con nombre.']],
    steps: [
      { t: 'En <b>Centro de datos</b>, crea una <b>zona</b> de tipo <b>VLAN</b> sobre <code>vmbr0</code>. Llámala <code>campus</code>.', ok: () => (N().sdnNu ?? N().sdn).zones.some((z) => z.k === 'vlan' && z.bridge === 'vmbr0'), where: 'dc', focus: '[data-zone-add],[data-z-id="0"]' },
      { t: 'Crea una <b>VNet</b> llamada <code>lab</code>, en esa zona, con la etiqueta <b>40</b>.', ok: () => (N().sdnNu ?? N().sdn).vnets.some((v) => v.tag === 40), where: 'dc', focus: '[data-vnet-add],[data-v-id="0"],[data-v-tag="0"]' },
      { t: '<b>Aplica</b>. Mira el mapa: ha salido en los dos nodos.', ok: () => gev.has('sdn-vlan') && hasNet('vlan'), where: 'dc', focus: '[data-sdn-apply]' },
      { t: 'Pasa <b>lab1</b> y <b>lab2</b> a la VNet nueva.', ok: () => onNet(102, 'vlan') && onNet(103, 'vlan'), where: 'lab', focus: '[data-node="vm:102"],[data-node="vm:103"],[data-n-br="0"]' },
      { t: 'Ping de <b>lab1</b> a <b>lab2</b>.', ok: () => gev.has('ok-102-103'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'Has creado una VNet y las máquinas no la ven en la lista. ¿Qué falta?', opts: ['Reiniciar el servidor', 'Aplicar SDN'], a: 1, why: 'Igual que en el nodo: hasta que no se aplica, está solo escrito.' },
      { q: 'En una zona VLAN, ¿hay que tocar el switch?', opts: ['Sí: la etiqueta sigue yendo por el cable, y el trunk tiene que dejarla pasar', 'No, SDN lo hace por ti'], a: 0, why: 'SDN configura los Proxmox, no tu switch.' },
    ],
    outro: '¿Y si el switch no es tuyo y no te lo quieren tocar? Hay otra zona para eso.',
  },
  {
    id: 'p9', title: 'VXLAN: sin tocar el switch', th: 'tunnel', view: 'dc', setup: S({ sw: trunk([30, 99]), vms: [WEB(), L1('pve1', LAN({ ip: '10.50.0.102/24' })), L2('pve2', LAN({ ip: '10.50.0.103/24' }))] }),
    intro: `<p>Quieres una red de prácticas entre los dos nodos, y el del switch está de vacaciones. Con una zona <b>VXLAN</b> cada nodo mete las tramas de sus máquinas <b>dentro de un paquete UDP</b> y se lo manda al otro. El switch solo ve a dos servidores hablando.</p><p>Ese envoltorio ocupa <b>50 bytes</b>. Si el cable admite 1500, dentro caben 1450. Olvidarlo da una avería muy rara: el ping va, y las webs no.</p>`,
    points: [['tunnel', 'Una trama dentro de un UDP.'], ['switch', 'El switch no se entera.'], ['bits', 'Caben 1450, no 1500.']],
    steps: [
      { t: 'Crea una <b>zona VXLAN</b> y, dentro, una <b>VNet</b> con el número <b>5001</b>. Aplica.', ok: () => hasNet('vxlan'), where: 'dc', focus: '[data-zone-add],[data-z-k="0"],[data-vnet-add],[data-v-tag="0"],[data-sdn-apply]' },
      { t: 'Pasa <b>lab1</b> y <b>lab2</b> a esa VNet.', ok: () => onNet(102, 'vxlan') && onNet(103, 'vxlan'), where: 'lab', focus: '[data-node="vm:102"],[data-node="vm:103"],[data-n-br="0"]' },
      { t: 'Ping de <b>lab1</b> a <b>lab2</b>.', ok: () => gev.has('vx-ok'), where: 'lab', focus: FT },
      { t: 'En la terminal de <b>pve1</b>, <code>tcpdump -eni eno1</code>: solo se ve a los nodos.', ok: () => gev.has('tcpdump-vx'), where: 'term', focus: '[aria-label="Orden"]' },
      { t: 'Prueba ahora <b>web</b> de <b>lab1</b> a <b>lab2</b>. No va.', ok: () => gev.has('code-mtu'), where: 'lab', focus: '#pvsvc,#pvgo' },
      { t: 'Pon la <b>MTU</b> de las dos en <b>1450</b> y repite.', ok: () => gev.has('ok-102-103-http'), where: 'lab', focus: '[data-n-mtu="0"],#pvgo' },
    ],
    quiz: [
      { q: 'El ping entre dos máquinas va perfecto, y la web se queda cargando para siempre. ¿Qué sospechas?', opts: ['Del DNS', 'De la MTU: los paquetes grandes no caben'], a: 1, why: 'Lo pequeño pasa y lo grande no. Es la firma de un túnel con la MTU mal puesta.' },
      { q: '¿Va cifrado lo que pasa por VXLAN?', opts: ['Sí, es un túnel', 'No: solo va envuelto'], a: 1, why: 'Quien mire ese cable lo lee todo. Para cifrar hace falta WireGuard o IPsec, del módulo de VPN.' },
    ],
    outro: 'Es lo mismo que usan las nubes grandes para darle a cada cliente su red privada.',
  },
  {
    id: 'p10', title: 'Zona Simple: salir con NAT', th: 'nat', view: 'dc', setup: S({ vms: [WEB(), L1('pve1', LAN({ ip: '10.50.0.102/24' })), L2('pve2', LAN({ ip: '10.50.0.103/24' }))] }),
    intro: `<p>La zona <b>Simple</b> es un bridge sin puertos con algo más: el propio nodo le hace de <b>puerta de enlace</b>. Las máquinas salen a Internet, y desde fuera no se llega a ellas.</p><p>Para que la respuesta vuelva, el nodo tiene que poner <b>su dirección</b> en lo que sale. Es el NAT de siempre, y aquí se llama <b>SNAT</b>.</p>`,
    points: [['gw', 'El nodo hace de router.'], ['nat', 'SNAT, para que vuelva.'], ['guard', 'De fuera no se entra.']],
    steps: [
      { t: 'Crea una zona <b>Simple</b> y una VNet con la subred <code>10.50.0.0/24</code> y la puerta <code>10.50.0.1</code>. <b>Sin SNAT</b> por ahora. Aplica.', ok: () => hasNet('simple') && gev.has('sdn-simple'), where: 'dc', focus: '[data-zone-add],[data-z-k="0"],[data-vnet-add],[data-v-cidr="0"],[data-v-gw="0"],[data-sdn-apply]' },
      { t: 'Pasa <b>lab1</b> a esa VNet y ponle la puerta <code>10.50.0.1</code>.', ok: () => onNet(102, 'simple') && card(102)?.gw === '10.50.0.1', where: 'lab', focus: '[data-node="vm:102"],[data-n-br="0"],[data-n-gw="0"]' },
      { t: 'Ping de <b>lab1</b> a <b>Internet</b>. Sale y no vuelve.', ok: () => gev.has('t-102-inet-nosnat'), where: 'lab', focus: FT },
      { t: 'Marca <b>SNAT</b> en la VNet, aplica y repite.', ok: () => gev.has('nat-ok'), where: 'dc', focus: '[data-v-snat="0"],[data-sdn-apply]' },
      { t: 'De <b>tu PC</b> a <b>lab1</b>: no hay camino.', ok: () => gev.has('t-pc-102-noroute'), where: 'lab', focus: FT },
    ],
    quiz: [
      { q: 'lab1 está en pve1 y lab2 en pve2, las dos en la misma VNet de una zona Simple. ¿Se ven?', opts: ['Sí, tienen la misma red', 'No: cada nodo tiene la suya'], a: 1, why: 'La Simple no une nodos. Para eso están VLAN y VXLAN.' },
      { q: 'Internet ve llegar los paquetes de lab1. ¿Con qué dirección?', opts: ['10.50.0.102', 'Con la del nodo, y después con la pública del campus'], a: 1, why: 'Se traduce dos veces: en el nodo y en la salida del campus.' },
    ],
    outro: 'Muy cómoda para pruebas: máquinas con Internet sin pedirle direcciones a nadie.',
  },
  {
    id: 'p11', title: 'El cortafuegos de tres llaves', th: 'filter', view: 'dc', setup: S({ vms: [WEB(), DB('pve2'), L1()] }),
    intro: `<p>Proxmox trae un cortafuegos que se pone <b>delante de cada máquina</b>. Filtra incluso entre dos máquinas de la misma red, que es algo que un router no puede hacer.</p><p>Tiene una trampa: hay <b>tres interruptores</b>, el del centro de datos, el de la máquina y el de su tarjeta. Con uno solo apagado, las reglas están escritas y <b>no filtran nada</b>.</p>`,
    points: [['filter', 'Delante de cada máquina.'], ['lock', 'Tres llaves, las tres.'], ['spy', 'Compruébalo siempre.']],
    steps: [
      { t: 'Prueba <b>base de datos</b> de <b>tu PC</b> a <b>bd</b>. Entra cualquiera.', ok: () => gev.has('ok-pc-101-sql'), where: 'lab', focus: '#pvfrom,#pvto,#pvsvc,#pvgo' },
      { t: 'En <b>Centro de datos</b>, en <b>bd</b>: marca «En la máquina» y añade una <b>regla</b> que acepte <b>base de datos</b> desde <code>10.34.30.100</code>.', ok: () => { const f = N().fw.vms[101]; return !!f?.on && f.rules.some((r) => r.svc === 'sql' && /^10\.34\.30\.100(\/32)?$/.test(r.src)); }, where: 'dc', focus: '[data-fw-on="101"],[data-rule-add="101"],[data-r-src="101-0"],[data-r-svc="101-0"]' },
      { t: 'Repite la prueba desde <b>tu PC</b>. Sigue entrando.', ok: () => gev.has('fw-open-101'), where: 'lab', focus: '#pvgo' },
      { t: 'Marca las otras dos: <b>centro de datos</b> y <b>tarjeta</b> de bd.', ok: () => N().fw.dc && !!card(101)?.fw, where: 'dc', focus: '[data-fw-dc],[data-fw-nic="101"]' },
      { t: 'Otra vez desde <b>tu PC</b>: ahora no.', ok: () => gev.has('t-pc-101-fw'), where: 'lab', focus: '#pvgo' },
      { t: 'Y de <b>web</b> a <b>bd</b>, sí.', ok: () => gev.has('ok-100-101-sql'), where: 'lab', focus: '#pvfrom,#pvgo' },
    ],
    quiz: [
      { q: 'Has escrito las reglas de una máquina y todo sigue entrando. ¿Qué compruebas?', opts: ['Que las reglas estén en orden alfabético', 'El centro de datos, la máquina y la casilla de su tarjeta'], a: 1, why: 'Es el despiste más repetido de Proxmox.' },
      { q: 'web y bd están en la misma VLAN. ¿Puede R1 impedir que se hablen?', opts: ['Sí', 'No, ni lo ve pasar. El cortafuegos de Proxmox sí puede'], a: 1, why: 'Está pegado a la tarjeta de cada máquina.' },
    ],
    outro: 'Una regla que no se ha probado es una suposición.',
  },
  {
    id: 'p12', title: '«La máquina no tiene red»', th: 'spy', view: 'term', setup: S({ sw: { p1: trunk([40, 99]) }, vms: [WEB('pve1', { tag: 3 }), DB('pve2'), L1()], term: 'web' }),
    intro: `<p>Alguien ha creado una máquina nueva y dice que no tiene red. Se busca <b>de dentro afuera</b>: la máquina, su tarjeta en Proxmox, el cable del servidor y el switch.</p><p>La orden que más dudas quita es <code>tcpdump -e</code>: enseña lo que sale de verdad por la tarjeta, con su etiqueta.</p>`,
    points: [['vm', 'Primero, la máquina.'], ['spy', 'Luego, el cable.'], ['switch', 'Al final, el switch.']],
    steps: [
      { t: 'Dentro de <b>web</b>, <code>ping 10.34.30.1</code>, su puerta de enlace.', ok: () => gev.has('t-100-10.34.30.1'), where: 'term', focus: '[aria-label="Orden"]' },
      { t: 'En <b>pve1</b>, <code>qm config 100</code>. ¿Qué etiqueta tiene?', ok: () => gev.has('qm-config-100'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Le falta un cero. Corrígelo: <code>qm set 100 --net0 virtio,bridge=vmbr0,tag=30</code>', ok: () => card(100)?.tag === 30, where: 'term', focus: '[aria-label="Orden"]' },
      { t: 'Haz otra vez el ping desde web, y en pve1 mira <code>tcpdump -eni eno1</code>. Sale con la 30: Proxmox está bien.', ok: () => gev.has('tcpdump-tag') && N().cap.some((c) => c.tag === 30), where: 'term', focus: '[data-term-pick]' },
      { t: 'En <b>SW1</b>, <code>show interfaces trunk</code>.', ok: () => gev.has('show-trunk'), where: 'term', focus: '[data-term-pick]' },
      { t: 'Arréglalo: <code>conf t</code>, <code>interface g1/0/1</code>, <code>switchport trunk allowed vlan add 30</code>.', ok: () => ok('100', '10.34.30.1'), where: 'term', focus: '[aria-label="Orden"]' },
    ],
    quiz: [
      { q: 'En <code>tcpdump -e</code> ves salir la petición con la etiqueta buena, y nunca ves la respuesta. ¿Dónde está el fallo?', opts: ['En la máquina', 'Después de la tarjeta: el switch o lo que haya detrás'], a: 1, why: 'Ya has demostrado que tu lado hace lo suyo.' },
      { q: 'En <code>tcpdump</code> no sale nada al hacer ping. ¿Dónde miras?', opts: ['En el switch', 'Dentro del servidor: bridge, etiqueta o cortafuegos'], a: 1, why: 'Si no llega a la tarjeta, el switch no tiene nada que ver.' },
    ],
    outro: 'Con esto puedes montar la red de un clúster y, sobre todo, arreglarla.',
  },
];

const same = (p: PortId) => { const s = N().sw[p]; return s.mode === 'trunk' && s.allowed.join() === '30,99' && s.native === 99; };
export const CHALLENGES: Challenge[] = [
  {
    id: 'c1', lvl: 'BÁSICO', title: 'Recién instalados', th: 'vm', view: 'lab', setup: S({ sw: access(99), vms: [WEB('pve1', { tag: 0 }), DB('pve2', { tag: 0 }), L1('pve1', { tag: 0 }), L2('pve2', { tag: 0 })] }),
    brief: 'Dos Proxmox nuevos, enchufados a puertos de acceso. Los servidores (web y bd) van en la <b>VLAN 30</b> y los laboratorios en la <b>40</b>. No pierdas la web de los nodos por el camino.',
    hints: ['Un puerto de acceso no acepta etiquetas. ¿Qué tiene que ser?', 'La dirección de los nodos va sin etiqueta: la nativa del trunk tiene que ser la 99.', 'La etiqueta se pone en la ficha de cada máquina.'],
    checks: [
      ['La web de los dos nodos abre', () => NODES.every((n) => web(N(), n))],
      ['Tu PC llega a web y a bd', () => ok('pc', '100') && ok('pc', '101')],
      ['lab1 y lab2 se hablan sin pasar por R1', () => { const r = go(N(), '102', '103'); return r.ok && !r.st.some((s) => s.p === 'r1'); }],
      ['Cada una en su VLAN', () => [100, 101].every((i) => card(i)?.tag === 30) && [102, 103].every((i) => card(i)?.tag === 40)],
    ],
  },
  {
    id: 'c2', lvl: 'BÁSICO', title: 'Que no dependa de un cable', th: 'cable', view: 'host', setup: S({ cab: TWO }),
    brief: 'Cada servidor tiene dos cables y usa uno. Haz que aguante si se rompe <b>cualquiera</b> de los dos. El switch <b>no es tuyo</b>: no lo toques.',
    hints: ['Sin tocar el switch, no hay LACP.', 'Un bond en active-backup, y el bond dentro de vmbr0.', 'Quita eno1 de vmbr0: una tarjeta no puede estar en dos sitios.'],
    checks: [
      ['pve1 aguanta sin cualquiera de sus cables', () => holds('pve1')],
      ['pve2 también', () => holds('pve2')],
      ['Con un bond en cada nodo', () => NODES.every((n) => N().nodes[n].cur.some((i) => i.k === 'bond' && i.ports.length === 2))],
      ['El switch, como estaba', () => Object.values(N().sw).every((s) => !s.ch && s.mode === 'trunk' && s.native === 99 && s.on)],
    ],
  },
  {
    id: 'c3', lvl: 'INTERMEDIO', title: 'No abre la web de pve1', th: 'lock', view: 'host', setup: S({ pve1: [br('vmbr0', ['eno1']), vlanIf('vmbr0.9', '10.34.99.11/24', '10.34.9.1')], pve2: [br('vmbr0', ['eno1']), vlanIf('vmbr0.99', MG.pve2)], sw: trunk([30, 40, 99], 1), vms: [WEB(), DB(), L2()] }),
    brief: 'Un compañero cambió la red de <b>pve1</b> un viernes por la tarde. Sus máquinas funcionan, pero la web no abre y el clúster está roto. El switch está <b>bien</b>. pve2 también: puedes comparar.',
    hints: ['Por la web no se puede. Queda la consola física.', 'Compara las interfaces de pve1 con las de pve2, letra a letra.', 'Hay dos erratas: una en el nombre y otra en la puerta.'],
    checks: [
      ['La web de pve1 abre', () => web(N(), 'pve1')],
      ['pve1 sale a Internet para actualizarse', () => ok('pve1', 'inet')],
      ['El clúster está unido', () => cluster(N())],
      ['El switch no se ha tocado', () => Object.values(N().sw).every((s) => s.native === 1 && s.allowed.join() === '30,40,99')],
      ['Y las máquinas siguen yendo', () => ok('pc', '100') && ok('pc', '101')],
    ],
  },
  {
    id: 'c4', lvl: 'INTERMEDIO', title: 'Los cuatro cables', th: 'bond', view: 'sw', setup: S({ cab: TWO, pve1: bonded('pve1', 'active-backup', false), pve2: bonded('pve2', '802.3ad', false), sw: { p1: trunk(undefined, 99, 1), p2: trunk(undefined, 99, 1), p4: trunk([30, 99], 99, 0) } }),
    brief: 'Se quedó a medias: pve1 está <b>sin red</b> y pve2 usa <b>un cable de dos</b>. Deja los dos nodos con <b>LACP</b> y los cuatro cables en uso.',
    hints: ['En pve1, el switch habla LACP y el servidor no.', 'Para llegar a pve1 tienes la consola física.', 'En un canal, los dos puertos tienen que llevar las mismas VLAN. Y cada servidor, su propio canal.'],
    checks: [
      ['pve1 usa las dos tarjetas', () => active(N(), 'pve1', 'bond0').length === 2],
      ['pve2 usa las dos tarjetas', () => active(N(), 'pve2', 'bond0').length === 2],
      ['Las webs abren', () => NODES.every((n) => web(N(), n))],
      ['Aguantan si se corta un cable', () => NODES.every(holds)],
      ['Todas las máquinas llegan a su puerta', () => N().vms.every((v) => ok(String(v.id), v.nics[0].gw))],
    ],
  },
  {
    id: 'c5', lvl: 'INTERMEDIO', title: 'Vaciar pve1', th: 'migrate', view: 'lab', setup: S({ pve1: [...plain('pve1'), BR1], sw: { p3: trunk([40, 99]) }, vms: [...INNER, L1(), L2()] }),
    brief: 'Mañana le cambian la memoria a <b>pve1</b>. Pasa todas sus máquinas a <b>pve2</b>, <b>sin apagar ninguna</b> y sin que nadie se quede sin servicio.',
    hints: ['Antes de mover, prepara pve2: ¿tiene los mismos bridges?', 'Mira qué VLAN deja pasar Gi1/0/3.', 'web y bd hablan por una red interna: tienen que acabar en el mismo nodo.'],
    checks: [
      ['pve1 está vacío', () => N().vms.every((v) => v.node === 'pve2')],
      ['Ninguna se ha apagado', () => !gev.has('vm-power') && N().vms.every((v) => v.on)],
      ['Desde tu PC se abre la web', () => ok('pc', '100', 'http')],
      ['web llega a su base de datos', () => ok('100', '101', 'sql')],
      ['bd sigue sin verse desde fuera', () => !ok('pc', '101', 'sql')],
    ],
  },
  {
    id: 'c6', lvl: 'AVANZADO', title: 'Prácticas sin pedir permiso', th: 'sdn', view: 'dc', setup: S({ sw: trunk([30, 99]), vms: [WEB(), DB('pve2'), L1('pve1', LAN({ ip: '' })), L2('pve2', LAN({ ip: '' }))] }),
    brief: 'El profesor necesita que <b>lab1</b> y <b>lab2</b> compartan la red <code>10.50.0.0/24</code>, cada una en un nodo, y que se abran <b>páginas web</b> entre ellas. El switch no se toca, y no pueden ver los servidores.',
    hints: ['¿Qué tipo de zona une nodos sin que el switch lo sepa?', 'Pon direcciones de esa red en las dos, y sin puerta de enlace.', 'El ping va y la web no: acuérdate de los 50 bytes.'],
    checks: [
      ['lab1 y lab2 están en 10.50.0.0/24', () => [102, 103].every((i) => /^10\.50\.0\.\d+\/24$/.test(card(i)?.ip ?? ''))],
      ['Se hacen ping', () => ok('102', '103')],
      ['Y abren webs entre ellas', () => ok('102', '103', 'http')],
      ['No llegan a los servidores', () => !!card(102)?.ip && !ok('102', '100') && !ok('103', '101')],
      ['El switch, como estaba', () => (['p1', 'p2', 'p3', 'p4'] as PortId[]).every(same)],
    ],
  },
  {
    id: 'c7', lvl: 'AVANZADO', title: 'Lunes por la mañana', th: 'warn', view: 'lab',
    setup: S({ cab: TWO, pve1: bonded('pve1', 'active-backup'), pve2: bonded('pve2'), sw: { ...LACP, p3: trunk([30, 40], 1, 2), p4: trunk([30, 40], 1, 2) }, vms: [WEB('pve1', { fw: true }), DB('pve2', { fw: true, gw: '10.34.30.254' }), L1(), L2()], fw: { dc: true, vms: { 100: { on: true, rules: [rule('', 'http'), rule('', 'ping')] }, 101: { on: true, rules: [rule('10.34.40.0/24', 'sql'), rule('', 'ping')] } } } }),
    brief: 'Ha habido «mantenimiento» el fin de semana. No abre ninguna web, la aplicación no llega a su base de datos y bd no se actualiza. Déjalo <b>todo</b> bien, sin apagar el cortafuegos.',
    hints: ['Empieza por recuperar los nodos: uno falla en el servidor y otro en el switch.', 'En pve1, el bond y el switch no hablan lo mismo.', 'A pve2 le falta una VLAN en el trunk.', 'La regla de bd acepta a quien no debe. Y mira su puerta de enlace.'],
    checks: [
      ['Los dos nodos abren y el clúster está unido', () => NODES.every((n) => web(N(), n)) && cluster(N())],
      ['Los cuatro cables, en uso', () => NODES.every((n) => active(N(), n, 'bond0').length === 2)],
      ['La web se abre desde tu PC', () => ok('pc', '100', 'http')],
      ['web llega a su base de datos', () => ok('100', '101', 'sql')],
      ['El laboratorio y tu PC, no: los para el cortafuegos', () => code('102', '101', 'sql') === 'fw' && code('pc', '101', 'sql') === 'fw'],
      ['bd sale a Internet', () => ok('101', 'inet')],
    ],
  },
];

export const PRESETS: Preset[] = [
  { id: 'bien', title: 'El clúster terminado', th: 'vm', view: 'lab', desc: 'LACP, gestión en su VLAN, un laboratorio en VXLAN y el cortafuegos puesto.', make: () => good() },
  { id: 'caja', title: 'Recién instalado', th: 'build', view: 'host', desc: 'Lo que deja el instalador: un cable, un bridge y nada más. Móntalo como quieras.', make: S({ sw: access(99), vms: [WEB('pve1', { tag: 0 }), DB('pve1', { tag: 0 }), L1('pve1', { tag: 0 }), L2('pve2', { tag: 0 })] }) },
  { id: 'bucle', title: 'Dos cables sin bond', th: 'loop', view: 'lab', desc: 'Las dos tarjetas en vmbr0. SW1 bloquea una. Compara con pve2.', make: S({ cab: TWO, pve1: plain('pve1', true, ['eno1', 'eno2']), pve2: bonded('pve2', 'active-backup', false) }) },
  { id: 'vlan', title: 'SDN con una zona VLAN', th: 'sdn', view: 'lab', desc: 'Dos VNet con nombre, las mismas en los dos nodos.', make: S({ vms: [WEB('pve1', { br: 'srv', tag: 0 }), DB('pve2', { br: 'srv', tag: 0 }), L1('pve1', { br: 'lab', tag: 0 }), L2('pve2', { br: 'lab', tag: 0 })], sdn: { zones: [{ id: 'campus', k: 'vlan', bridge: 'vmbr0', peers: '' }], vnets: [{ id: 'srv', zone: 'campus', tag: 30, cidr: '', gw: '', snat: false }, { id: 'lab', zone: 'campus', tag: 40, cidr: '', gw: '', snat: false }] } }) },
  { id: 'nat', title: 'Máquinas detrás del nodo', th: 'nat', view: 'lab', desc: 'Una zona Simple con SNAT: salen a Internet y no se llega a ellas.', make: S({ vms: [WEB(), L1('pve1', { br: 'casa', tag: 0, ip: '10.50.0.102/24', gw: '10.50.0.1' }), L2('pve2', { br: 'casa', tag: 0, ip: '10.50.0.103/24', gw: '10.50.0.1' })], sdn: { zones: [{ id: 'nat', k: 'simple', bridge: '', peers: '' }], vnets: [{ id: 'casa', zone: 'nat', tag: 0, cidr: '10.50.0.0/24', gw: '10.50.0.1', snat: true }] } }) },
  { id: 'viejo', title: 'Sin VLAN aware', th: 'overlap', view: 'lab', desc: 'Funciona, con un bridge escondido por cada etiqueta. Mira «ip -br a» en la terminal.', make: S({ pve1: plain('pve1', false), pve2: plain('pve2', false) }) },
];
