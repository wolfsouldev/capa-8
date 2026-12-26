// Módulo 26: redes en Proxmox. Fichas de concepto con diagramas.
import type { ConceptSet } from '../types';
import { G, INK, SOFT, FONT, BAD, OK, ACC, ACC_D, ACC_T, LINE, SHEET, DARK, WARN, MUTE } from '../../kit/diagram';

const nb = (t: string) => t.replace(/ /g, '\u00a0');
const code = (x: number, y: number, t: string, o: { c?: string; s?: number; a?: string; w?: number } = {}) => G.t(x, y, nb(t), { f: FONT.m, s: o.s ?? 12, c: o.c ?? INK, a: o.a ?? 'start', w: o.w ?? 400 });
const cell = (x: number, y: number, w: number, t: string, o: { fill?: string; c?: string; st?: string; h?: number; s?: number } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${o.h ?? 30}" fill="${o.fill ?? SHEET}" stroke="${o.st ?? LINE}" stroke-width="1.3"/>` + G.t(x + w / 2, y + (o.h ?? 30) / 2 + 4.5, nb(t), { f: FONT.m, s: o.s ?? 11.5, w: 700, c: o.c ?? INK });
const darkCode = (x: number, y: number, w: number, lines: [string, string?][], s = 11) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${lines.length * (s + 6) + 18}" rx="10" fill="${DARK}"/>` + lines.map(([t, c], i) => code(x + 14, y + 22 + i * (s + 6), t, { s, c: c || '#e6e1d6' })).join('');
const tbl = (x: number, y: number, ws: number[], rows: string[][], o: { hi?: number[]; bad?: number[]; good?: number[]; h?: number; s?: number } = {}) =>
  rows
    .map((r, i) =>
      r
        .map((t, j) => {
          const x0 = x + ws.slice(0, j).reduce((a, b) => a + b, 0);
          const head = i === 0;
          const hi = o.hi?.includes(i);
          const bad = o.bad?.includes(i);
          const good = o.good?.includes(i);
          return cell(x0, y + i * (o.h ?? 28), ws[j], t, { h: o.h ?? 28, s: o.s, fill: head ? DARK : hi ? ACC_T : bad ? '#fbeaea' : good ? '#e7f4ea' : SHEET, st: hi ? ACC : bad ? BAD : good ? OK : LINE, c: head ? '#fff' : hi ? ACC_D : bad ? BAD : good ? OK : INK });
        })
        .join(''),
    )
    .join('');
const note = (y: number, t: string, c = INK) => G.t(320, y, t, { s: 12.5, w: 700, c });
const sub = (y: number, t: string) => G.t(320, y, t, { s: 12, c: SOFT });
const box = (x: number, y: number, w: number, t: string, s?: string, st = LINE) => G.box(x, y, w, s ? 44 : 34, s ? [t, s] : t, { s: 12, mono2: true, st });
const dark = (x: number, y: number, w: number, t: string, s = '', h = 44) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${DARK}"/>` + G.t(x + w / 2, y + (s ? h / 2 - 2 : h / 2 + 5), t, { f: FONT.d, s: 13.5, w: 700, c: '#fff' }) + (s ? G.t(x + w / 2, y + h / 2 + 13, nb(s), { f: FONT.m, s: 9.5, c: '#b9bfca' }) : '');
const arrow = (x1: number, y1: number, x2: number, y2: number, c = ACC, t = '', o: { dy?: number } = {}) => G.w([[x1, y1], [x2, y2]], c, { sw: 2.2, m: true }) + (t ? G.t((x1 + x2) / 2, (y1 + y2) / 2 - (o.dy ?? 7), nb(t), { f: FONT.m, s: 11, w: 700, c }) : '');
/** el contorno de un servidor */
const srv = (x: number, y: number, w: number, hh: number, t: string) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="12" fill="${SHEET}" stroke="${LINE}" stroke-width="2"/>` + G.t(x + 12, y + 20, t, { s: 13, w: 700, c: INK, a: 'start' });
/** una barra: un bridge */
const bar = (x: number, y: number, w: number, t: string, c = ACC, f = ACC_T) => `<rect x="${x}" y="${y}" width="${w}" height="26" rx="6" fill="${f}" stroke="${c}" stroke-width="1.8"/>` + code(x + w / 2, y + 18, t, { a: 'middle', s: 12, w: 700 });
const ln = (d: string, c = INK, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.6"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const OKT = '#e7f4ea';

const DG: Record<string, () => string> = {
  dentro: () =>
    G.svg(272, 'Un servidor con tres máquinas virtuales enchufadas a un bridge',
      srv(110, 14, 420, 158, 'pve1') + box(130, 50, 110, 'web') + box(265, 50, 110, 'bd') + box(400, 50, 110, 'lab1') + ln('M185 84V104M320 84V104M455 84V104M320 130V146') + bar(130, 104, 380, 'vmbr0') + cell(270, 146, 100, 'eno1', { h: 24 }) + ln('M320 170V186', ACC) + G.t(332, 184, 'el cable de verdad', { s: 12, a: 'start', c: SOFT }) +
      note(216, 'Cada máquina tiene su tarjeta y su cable. Todo de mentira, menos uno.') + sub(240, 'El servidor las conecta con un switch hecho con software: el bridge.')),
  bridge: () =>
    G.svg(262, 'Comparación de un switch de verdad con un bridge',
      tbl(20, 14, [200, 200, 200], [['', 'switch de la sala', 'vmbr0'], ['aprende direcciones MAC', 'sí', 'sí'], ['puertos', 'los que trae', 'los que hagan falta'], ['velocidad entre los suyos', 'la del puerto', 'la de la memoria'], ['spanning tree', 'encendido', 'apagado']], { h: 30, hi: [1], s: 11 }) +
      note(200, 'Es un switch como los del módulo 03, sin caja.') + sub(224, 'Con spanning tree apagado, un bucle no lo para él: tiene que pararlo tu switch.')),
  tap: () =>
    G.svg(244, 'Nombres de las piezas entre la máquina y el cable',
      box(20, 40, 120, 'máquina 100', 'eth0') + cell(200, 44, 110, 'tap100i0', { fill: ACC_T, st: ACC }) + bar(360, 45, 110, 'vmbr0') + cell(520, 44, 100, 'eno1') + arrow(144, 58, 196, 58) + arrow(312, 58, 356, 58) + arrow(472, 58, 516, 58) + G.t(255, 94, 'máquina 100, tarjeta 0', { s: 12, c: SOFT }) +
      note(134, 'tap100i0 es la punta del cable que está en el servidor.') + sub(158, 'Con el cortafuegos puesto hay dos piezas más por el medio: fwbr100i0 y fwln100i0.') + sub(182, 'Escucha ahí con «tcpdump -i tap100i0» y verás solo lo de esa máquina.') + sub(206, 'Los contenedores usan veth en vez de tap. Por lo demás, igual.')),
  etiqueta: () =>
    G.svg(262, 'La máquina manda sin etiqueta y el bridge la pone al salir por el cable',
      box(20, 36, 130, 'lab1', 'no sabe nada') + bar(230, 40, 150, 'vmbr0') + cell(460, 38, 160, 'eno1', { h: 30 }) + arrow(154, 53, 226, 53, MUTE) + arrow(384, 53, 456, 53, OK) + G.t(190, 34, 'limpia', { s: 12, w: 700, c: MUTE }) + G.t(420, 34, 'VLAN 40', { s: 12, w: 700, c: OK }) + darkCode(130, 92, 380, [['net0: virtio=BC:24:…,bridge=vmbr0,tag=40', '#9fe0b5']], 12) +
      note(166, 'Es un puerto de acceso, pero escrito en la ficha de la máquina.') + sub(190, 'Sin etiqueta, la máquina va en la VLAN nativa: la misma del servidor. Mala idea.') + sub(214, 'Cambiarla no obliga a apagar nada.')),
  aware: () =>
    G.svg(268, 'Con VLAN aware hay un bridge; sin ella, uno por cada etiqueta',
      G.t(160, 22, 'VLAN aware', { s: 13, w: 700, c: OK }) + G.t(480, 22, 'sin VLAN aware', { s: 13, w: 700, c: INK }) + bar(50, 60, 220, 'vmbr0: 30, 40, 99', OK, OKT) + ln('M160 86V112') + cell(110, 112, 100, 'eno1', { h: 24 }) + bar(350, 40, 120, 'vmbr0v30') + bar(490, 40, 120, 'vmbr0v40') + ln('M410 66V84M550 66V84M480 108V112') + cell(360, 84, 100, 'eno1.30', { h: 24 }) + cell(500, 84, 100, 'eno1.40', { h: 24 }) + cell(430, 120, 100, 'eno1', { h: 24 }) + ln('M410 108V114H480V120M550 108V114H480') +
      note(176, 'Los dos funcionan. El primero es más claro, y es el que pide casi todo.') + sub(200, 'Un cortafuegos virtual que reciba todas las VLAN por una tarjeta necesita el primero.') + sub(224, 'En la segunda forma, los bridges de cada VLAN los crea Proxmox sin preguntar.')),
  interno: () =>
    G.svg(262, 'web tiene una tarjeta hacia fuera y otra hacia una red interna donde está bd',
      bar(40, 34, 240, 'vmbr0') + bar(360, 34, 240, 'vmbr1, sin puertos', MUTE, '#f1eee6') + ln('M90 60V92', INK) + ln('M400 60V76H290V92', INK) + ln('M540 60V92', INK) + box(200, 92, 120, 'web', 'dos tarjetas') + ln('M230 60V92', ACC) + cell(40, 92, 100, 'eno1', { h: 26 }) + box(480, 92, 120, 'bd') +
      note(166, 'bd solo existe para quien esté en vmbr1.') + sub(190, 'No sale a Internet, ni nadie entra. web hace de portero.') + sub(214, 'Y vale solo dentro de este servidor: en otro, vmbr1 es otro switch.')),
  trunk: () =>
    G.svg(256, 'Configuración del puerto del switch para un Proxmox',
      darkCode(20, 14, 600, [['interface GigabitEthernet1/0/1', '#9fc3ff'], [' switchport mode trunk'], [' switchport trunk native vlan 1'], [' switchport trunk allowed vlan 30,40,99', '#9fe0b5'], [' spanning-tree portfast trunk']], 12) +
      note(154, 'Al servidor le llegan todas las VLAN de sus máquinas, etiquetadas.') + sub(178, 'Una VLAN nueva se añade en todos los nodos: la máquina puede mudarse.') + sub(202, 'portfast trunk: el puerto funciona nada más encender, sin esperar medio minuto.') + sub(226, 'Lo que no esté en la lista se tira, y nadie avisa.')),
  nodoip: () =>
    G.svg(256, 'La dirección del nodo sin etiqueta o en su VLAN',
      tbl(20, 14, [150, 220, 230], [['la dirección está en', 'por el cable va', 'depende de'], ['vmbr0', 'sin etiqueta', 'la nativa del switch'], ['vmbr0.99', 'con la etiqueta 99', 'que la 99 esté permitida'], ['eno3, aparte', 'por su propio cable', 'nada más']], { h: 32, s: 11, hi: [2] }) +
      note(176, 'vmbr0.99 significa: la VLAN 99, encima de vmbr0.') + sub(200, 'Si el servidor la espera etiquetada y el switch la manda sin etiqueta, no se ven.') + sub(224, 'Con tarjetas de sobra, una solo para gestión es lo más tranquilo.')),
  pendiente: () =>
    G.svg(244, 'Los cambios se escriben en un archivo aparte y se aplican después',
      box(20, 36, 170, 'interfaces.new', 'lo que has escrito', WARN) + box(260, 36, 150, 'interfaces', 'lo que hay', OK) + box(480, 36, 140, 'la red', 'en marcha') + arrow(194, 53, 256, 53, WARN, '') + arrow(414, 53, 476, 53, OK) + G.t(330, 98, '«Aplicar configuración» hace las dos cosas: ifreload -a', { s: 12.5, w: 700, c: ACC }) +
      note(134, 'Mientras no apliques, no ha pasado nada.') + sub(158, 'Ni se apaga ninguna máquina ni hay que reiniciar el servidor.') + sub(182, 'Y no se deshace solo: si te equivocas, te has quedado fuera.') + sub(206, 'Copia antes el archivo: «cp interfaces interfaces.bak».')),
  bucle: () =>
    G.svg(250, 'Dos tarjetas en el mismo bridge hacen un bucle con el switch',
      dark(250, 20, 140, 'switch', '', 34) + bar(220, 112, 200, 'vmbr0', WARN, '#fbf0d8') + ln('M280 54V112', INK) + ln('M360 54V112', BAD, '6 5') + G.bad(360, 82, 10) + G.t(268, 88, 'eno1', { s: 12, a: 'end', c: SOFT }) + G.t(378, 88, 'eno2, bloqueada', { s: 12, a: 'start', c: BAD, w: 700 }) +
      note(172, 'El switch ve volver sus propios avisos y corta un cable.') + sub(196, 'Sin spanning tree en el switch, una tormenta tira la red entera.') + sub(220, 'Con BPDU guard, peor: te apaga el puerto.')),
  backup: () =>
    G.svg(248, 'Bond active-backup: un cable trabaja y otro espera',
      dark(60, 24, 130, 'switch A', '', 34) + dark(450, 24, 130, 'switch B', '', 34) + bar(220, 112, 200, 'bond0', INK, '#f1eee6') + ln('M125 58V90H270V112', OK) + ln('M515 58V90H370V112', MUTE, '6 5') + G.t(190, 82, 'trabaja', { s: 12, w: 700, c: OK }) + G.t(450, 82, 'espera', { s: 12, w: 700, c: MUTE }) +
      note(170, 'Los dos cables pueden ir a switches distintos.') + sub(194, 'Si muere un switch entero, el servidor sigue. Con LACP normal, no.') + sub(218, 'Al switch no hay que decirle nada.')),
  lacp: () =>
    G.svg(262, 'Qué pasa según hable LACP el servidor, el switch o los dos',
      tbl(20, 14, [170, 170, 260], [['el servidor', 'el switch', 'resultado'], ['LACP', 'LACP', 'los dos cables, a la vez'], ['LACP', 'nada', 'funciona con uno'], ['active-backup', 'LACP', 'puertos suspendidos: sin red'], ['nada', 'nada', 'dos cables sueltos: bucle']], { h: 30, s: 11, good: [1], bad: [3, 4] }) +
      note(196, 'Por eso se empieza por el servidor.') + sub(220, 'Una conversación va siempre por el mismo cable. No la verás doblar la velocidad.') + sub(242, 'En Proxmox: modo LACP (802.3ad) y reparto layer2+3 o layer3+4.')),
  archivo: () =>
    G.svg(330, 'El archivo de red de un nodo con bond, bridge y dirección en su VLAN',
      darkCode(20, 14, 600, [['auto bond0', '#9fc3ff'], ['iface bond0 inet manual', '#9fc3ff'], ['    bond-slaves eno1 eno2'], ['    bond-mode 802.3ad'], ['auto vmbr0', '#9fc3ff'], ['iface vmbr0 inet manual', '#9fc3ff'], ['    bridge-ports bond0'], ['    bridge-vlan-aware yes'], ['auto vmbr0.99', '#9fc3ff'], ['iface vmbr0.99 inet static', '#9fc3ff'], ['    address 10.34.99.11/24', '#9fe0b5'], ['    gateway 10.34.99.1', '#9fe0b5']], 12) +
      note(278, 'Se lee como una pila: tarjetas, bond, bridge y dirección.') + sub(302, 'Está en /etc/network/interfaces. Lo que haces en la web acaba aquí.')),
  cluster: () =>
    G.svg(250, 'Un clúster de tres nodos sigue si cae uno',
      box(40, 40, 140, 'pve1', 'vota', OK) + box(250, 40, 140, 'pve2', 'vota', OK) + box(460, 40, 140, 'pve3', 'caído', BAD) + ln('M180 58H250', OK) + ln('M390 58H460', BAD, '6 5') + G.t(320, 104, '2 votos de 3: hay mayoría', { s: 13, w: 700, c: OK }) +
      note(144, 'Para cambiar algo hace falta más de la mitad de los votos.') + sub(168, 'Con dos nodos, si cae uno, el otro se queda en solo lectura: 1 de 2 no es mayoría.') + sub(192, 'Se arregla con un tercero, aunque sea un aparato pequeño que solo vote (QDevice).') + sub(216, 'Las máquinas encendidas siguen encendidas.')),
  migrar: () =>
    G.svg(262, 'Pasos de una migración en caliente',
      ['copia la memoria', 'copia lo que cambió', 'para un instante', 'sigue en el otro'].map((t, k) => cell(20 + k * 152, 24, 146, `${k + 1}. ${t}`, { fill: k === 3 ? OKT : ACC_T, st: k === 3 ? OK : ACC, s: 10 })).join('') + arrow(20, 74, 620, 74, MUTE) + G.t(320, 94, 'el corte se mide en milésimas', { s: 12, c: SOFT }) +
      note(130, 'Al llegar, la máquina grita su MAC para que el switch aprenda el puerto nuevo.') + sub(154, 'Proxmox comprueba que exista el mismo bridge en el destino. Nada más.') + sub(178, 'La VLAN en el trunk de ese nodo la tienes que haber puesto tú.') + sub(202, 'Con discos en red es rápido. Con discos locales también se puede, y tarda.')),
  separadas: () =>
    G.svg(250, 'Tipos de tráfico de un clúster y qué necesita cada uno',
      tbl(20, 14, [170, 220, 210], [['tráfico', 'qué necesita', 'si comparte cable'], ['clúster (corosync)', 'poca espera', 'reinicios sin motivo'], ['discos en red', 'mucha velocidad', 'ahoga a los demás'], ['máquinas', 'sus VLAN', 'lo normal'], ['gestión', 'que solo entres tú', 'en su VLAN']], { h: 30, s: 11, bad: [1, 2] }) +
      note(196, 'Al clúster no le importa la velocidad: le importa no esperar.') + sub(220, 'Si puedes, dale un cable propio, y otro de reserva por otra red.')),
  sdn: () =>
    G.svg(258, 'Una zona contiene VNet y cada VNet aparece en todos los nodos',
      `<rect x="20" y="14" width="600" height="130" rx="12" fill="none" stroke="${OK}" stroke-width="2" stroke-dasharray="6 5"/>` + G.t(34, 34, 'zona campus: cómo viaja', { s: 13, w: 700, c: OK, a: 'start' }) + srv(50, 46, 250, 88, 'pve1') + srv(340, 46, 250, 88, 'pve2') + bar(66, 72, 218, 'srv', OK, OKT) + bar(66, 102, 218, 'lab', OK, OKT) + bar(356, 72, 218, 'srv', OK, OKT) + bar(356, 102, 218, 'lab', OK, OKT) +
      note(176, 'Se escribe una vez y sale en todos los nodos.') + sub(200, 'Zona: el transporte. VNet: la red. Subred: sus direcciones, si las necesita.') + sub(224, 'Los nombres, cortos: ocho letras o números como mucho.')),
  zvlan: () =>
    G.svg(240, 'Zona VLAN: la VNet lab sale por vmbr0 con la etiqueta 40',
      bar(30, 40, 150, 'lab', OK, OKT) + bar(250, 40, 150, 'vmbr0') + cell(470, 41, 150, 'eno1', { h: 24 }) + arrow(184, 53, 246, 53, OK, '40') + arrow(404, 53, 466, 53, OK, '40') +
      note(106, 'Es lo mismo que poner la etiqueta a mano, pero con nombre.') + sub(130, 'Nadie se equivoca de número al crear una máquina.') + sub(154, 'Se pueden dar permisos por VNet: el becario solo ve «lab».') + sub(178, 'El trunk del switch sigue siendo cosa tuya.')),
  vxlan: () =>
    G.svg(262, 'Una trama metida dentro de un paquete UDP entre nodos',
      `<rect x="40" y="26" width="560" height="56" rx="8" fill="${ACC_T}" stroke="${ACC}" stroke-width="2"/>` + G.t(54, 46, 'de 10.34.99.11 a 10.34.99.12', { s: 12, w: 700, c: ACC_D, a: 'start' }) + G.t(54, 68, 'UDP 4789, número 5001', { s: 12, c: ACC_D, a: 'start' }) + `<rect x="280" y="34" width="306" height="40" rx="6" fill="${OKT}" stroke="${OK}" stroke-width="2"/>` + G.t(433, 59, 'la trama de lab1 para lab2', { s: 12.5, w: 700, c: OK }) +
      note(122, 'Fuera, dos servidores hablando. Dentro, una red que el switch no conoce.') + sub(146, 'Caben 16 millones de redes, en vez de 4094.') + sub(170, 'Une nodos aunque estén en redes distintas: basta con que se hagan ping.') + sub(194, 'No cifra. Y ninguna máquina sale de ella si no le pones un router.')),
  mtu: () =>
    G.svg(250, 'Los 50 bytes de VXLAN no caben si la máquina manda 1500',
      cell(20, 24, 60, '50', { fill: ACC_T, st: ACC }) + cell(84, 24, 460, 'paquete de 1500', { fill: '#fbe9e7', st: BAD }) + G.bad(566, 38, 10) + cell(20, 66, 60, '50', { fill: ACC_T, st: ACC }) + cell(84, 66, 420, 'paquete de 1450', { fill: OKT, st: OK }) + G.ok(526, 80, 10) + `<path d="M514 16V104" stroke="${INK}" stroke-width="2" stroke-dasharray="4 4"/>` + G.t(514, 118, 'aquí acaba el cable: 1500', { s: 12, c: SOFT }) +
      note(152, 'El ping pasa, y las webs se quedan a medias.') + sub(176, 'Dos arreglos: 1450 en las máquinas, o tramas grandes (9000) en el switch.') + sub(200, 'Pruébalo con «ping -M do -s 1472 destino»: si no pasa, no cabe.')),
  simple: () =>
    G.svg(250, 'Zona Simple: el nodo hace de puerta de enlace y de NAT',
      box(20, 40, 130, 'lab1', '10.50.0.102') + dark(250, 38, 140, 'pve1', '10.50.0.1', 46) + box(500, 40, 120, 'Internet') + arrow(154, 58, 246, 58, OK) + arrow(394, 58, 496, 58, OK) + G.t(446, 46, 'como 10.34.99.11', { s: 11, w: 700, c: OK }) +
      note(126, 'Sale todo con la dirección del nodo.') + sub(150, 'Sin SNAT, el paquete sale con 10.50.0.102, y nadie sabe devolverlo.') + sub(174, 'Cada nodo tiene la suya: dos máquinas en nodos distintos no se ven.') + sub(198, 'Puede repartir direcciones por DHCP, si se instala dnsmasq en los nodos.')),
  evpn: () =>
    G.svg(262, 'Los cinco tipos de zona',
      tbl(20, 14, [110, 230, 260], [['zona', 'cómo viaja', 'cuándo'], ['Simple', 'no sale del nodo', 'pruebas con NAT'], ['VLAN', 'una etiqueta', 'el switch es tuyo'], ['QinQ', 'dos etiquetas', 'muchos clientes en un trunk'], ['VXLAN', 'dentro de UDP', 'el switch no es tuyo'], ['EVPN', 'VXLAN con rutas (BGP)', 'muchos nodos, y enrutar entre redes']], { h: 29, s: 11, hi: [2, 4] }) +
      note(214, 'Empieza por la más sencilla que te sirva.') + sub(238, 'EVPN pone la puerta de enlace en todos los nodos a la vez.')),
  llaves: () =>
    G.svg(250, 'Los tres interruptores del cortafuegos en serie',
      ['centro de datos', 'la máquina', 'su tarjeta'].map((t, k) => box(20 + k * 160, 40, 130, t, undefined, k === 2 ? BAD : OK) + (k < 2 ? arrow(152 + k * 160, 57, 176 + k * 160, 57, OK) : '')).join('') + arrow(472, 57, 506, 57, BAD) + box(510, 40, 110, 'filtra', undefined, MUTE) + G.t(385, 98, 'apagada: no filtra nada', { s: 12.5, w: 700, c: BAD }) +
      note(134, 'Tienen que estar los tres. Con dos, las reglas son decoración.') + sub(158, 'Al encender el del centro de datos, los nodos también se cierran.') + sub(182, 'Tu red de gestión queda permitida. Compruébalo antes si entras desde otra.')),
  reglas: () =>
    G.svg(262, 'Reglas de una máquina con base de datos',
      tbl(20, 14, [110, 110, 220, 160], [['sentido', 'acción', 'desde', 'a'], ['entra', 'ACCEPT', '10.34.30.100', 'MySQL (3306)'], ['entra', 'ACCEPT', '+gestion', 'SSH (22)'], ['entra', 'DROP', 'lo demás', 'todo']], { h: 30, s: 11, good: [1, 2], bad: [3] }) +
      note(168, 'Se leen de arriba abajo, y manda la primera que cuadre.') + sub(192, '«+gestion» es un IPSet: una lista de direcciones con nombre.') + sub(216, 'Un grupo de seguridad son varias reglas juntas para muchas máquinas.') + sub(238, 'Recuerda las conexiones: la respuesta entra sola.')),
  suplantar: () =>
    G.svg(238, 'Una máquina intenta usar la dirección de otra y el cortafuegos lo impide',
      box(20, 40, 150, 'lab1', 'dice ser web', BAD) + dark(250, 38, 150, 'cortafuegos', 'su MAC no es esa', 46) + bar(480, 46, 140, 'vmbr0') + arrow(174, 58, 246, 58, BAD) + arrow(404, 58, 452, 58, BAD) + G.bad(464, 59, 9) +
      note(128, 'Quien manda en su máquina puede cambiarse la MAC y la dirección.') + sub(152, 'El filtro de MAC viene puesto. El de IP se activa con un IPSet «ipfilter-net0».') + sub(176, 'Importa si das máquinas a estudiantes o a clientes.') + sub(200, 'De esto va el módulo 28.')),
  router: () =>
    G.svg(262, 'Un cortafuegos virtual con una tarjeta que recibe todas las VLAN',
      srv(60, 14, 520, 132, 'pve1') + box(90, 46, 150, 'OPNsense', 'tarjeta sin etiqueta', ACC) + box(300, 46, 110, 'web') + box(440, 46, 110, 'lab1') + ln('M165 84V106', INK) + ln('M355 80V106', ACC) + ln('M495 80V106', OK) + bar(90, 106, 460, 'vmbr0, VLAN aware') + G.t(174, 100, 'todas', { s: 11, w: 700, c: INK, a: 'start' }) + G.t(364, 100, '30', { s: 11, w: 700, c: ACC, a: 'start' }) + G.t(504, 100, '40', { s: 11, w: 700, c: OK, a: 'start' }) +
      note(180, 'Tarjeta sin etiqueta en un bridge VLAN aware: recibe el trunk entero.') + sub(204, 'Dentro se crea una interfaz por VLAN, como en el módulo de inter-VLAN.') + sub(228, 'Si se apaga esa máquina, se queda sin red todo lo demás. Piénsalo.')),
  averias: () =>
    G.svg(290, 'Tabla de averías de red en Proxmox',
      tbl(20, 14, [290, 310], [['lo que pasa', 'dónde mirar'], ['no abre la web del nodo', 'consola física, vmbr0.99, nativa'], ['una máquina no llega a su puerta', 'su etiqueta, y el trunk'], ['falla desde que se movió', 'el trunk del otro nodo'], ['no migra', 'el bridge no existe allí'], ['ping sí, web no', 'la MTU de un VXLAN'], ['las reglas no filtran', 'las tres llaves']], { h: 30, s: 11 }) +
      note(254, 'De dentro afuera: máquina, tarjeta, bridge, cable, switch.') + sub(276, 'Y «tcpdump -eni eno1» para saber de qué lado está.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Dentro del servidor', 'Los cables', 'El clúster', 'SDN', 'Seguridad y averías'],
  items: [
    {
      id: 'dentro', sec: 0, t: 'Una red dentro de una caja', s: 'Muchas máquinas y un solo cable.',
      cap: 'El servidor hace de sala de redes.',
      b: `<p><b>Proxmox VE</b> es un Linux preparado para tener máquinas virtuales. Cada una tiene su tarjeta de red, su MAC y su dirección, como si fuera un aparato.</p>
      <p>Lo que las une es un <b>bridge</b>, y uno de sus puertos es la tarjeta de verdad. Todo lo que sabes de switches vale aquí.</p>`,
      k: ['Cada máquina, su MAC.', 'Un bridge las une.', 'Una tarjeta sale fuera.'],
      rel: ['bridge', 'etiqueta'], les: 0, dg: DG.dentro,
    },
    {
      id: 'bridge', sec: 0, t: 'vmbr0, el switch de mentira', s: 'Aprende MAC y reparte tramas.',
      cap: 'Un bridge de Linux.',
      b: `<p><code>vmbr0</code> lo crea el instalador, y mete en él la primera tarjeta. Puedes tener más: <code>vmbr1</code>, <code>vmbr2</code>.</p>
      <p>Dos máquinas del mismo bridge y la misma VLAN se hablan <b>sin salir</b> del servidor. El switch de la sala ni las ve.</p>`,
      k: ['Se llama vmbrN.', 'Aprende como un switch.', 'Lo de dentro no sale.'],
      rel: ['dentro', 'aware'], les: 0, dg: DG.bridge,
    },
    {
      id: 'tap', sec: 0, t: 'tap100i0 y compañía', s: 'Los nombres que salen en la terminal.',
      cap: 'El cable virtual.',
      b: `<p>Al encender la máquina 100 aparece <code>tap100i0</code>: la punta de su cable en el servidor. El número es el de la máquina, y el último, el de la tarjeta.</p>
      <p>Sirve para escuchar solo a esa máquina, con <code>tcpdump -i tap100i0</code>.</p>`,
      k: ['tap: máquina.', 'veth: contenedor.', 'Se escucha con tcpdump.'],
      rel: ['bridge', 'averias'], dg: DG.tap,
    },
    {
      id: 'etiqueta', sec: 0, t: 'La etiqueta de cada máquina', s: 'Un número en su tarjeta.',
      cap: 'Como un puerto de acceso.',
      b: `<p>En la tarjeta de la máquina hay un campo <b>VLAN Tag</b>. La máquina manda tramas normales, y el bridge les pone el número al salir por el cable.</p>
      <p>Si lo dejas vacío, va en la VLAN <b>nativa</b>, que suele ser la de gestión de los servidores. No lo dejes vacío.</p>`,
      k: ['La pone el bridge.', 'La máquina no lo sabe.', 'Vacío: la nativa.'],
      rel: ['aware', 'trunk'], les: 1, dg: DG.etiqueta,
    },
    {
      id: 'aware', sec: 0, t: 'VLAN aware', s: 'Un bridge que entiende etiquetas.',
      cap: 'Una casilla.',
      b: `<p>Marcada, un solo <code>vmbr0</code> lleva todas las VLAN y cada máquina elige la suya. Sin marcar, Proxmox crea a escondidas <code>vmbr0v30</code>, <code>vmbr0v40</code>, y también funciona.</p>
      <p>Márcala: es más fácil de leer, y hace falta para dar <b>varias VLAN</b> a una misma tarjeta.</p>`,
      k: ['Un bridge para todas.', 'Sin ella, uno por VLAN.', 'Necesaria para trunks.'],
      rel: ['etiqueta', 'router'], les: 1, dg: DG.aware,
    },
    {
      id: 'interno', sec: 0, t: 'Un bridge sin puertos', s: 'Una red que no sale del servidor.',
      cap: 'Para lo que no debe verse.',
      b: `<p>Si a un bridge no le pones ninguna tarjeta, las máquinas que cuelguen de él se ven <b>solo entre ellas</b>. Es una forma rápida y segura de esconder una base de datos.</p>
      <p>A cambio, esas máquinas no salen a Internet, y no pueden vivir en nodos distintos.</p>`,
      k: ['bridge-ports none.', 'Solo entre ellas.', 'Solo en ese nodo.'],
      rel: ['simple', 'migrar'], les: 5, dg: DG.interno,
    },
    {
      id: 'trunk', sec: 1, t: 'El puerto del switch', s: 'Un trunk con las VLAN de las máquinas.',
      cap: 'Igual en todos los nodos.',
      b: `<p>Del servidor salen tramas con varias etiquetas, así que su puerto es un <b>trunk</b>. Cada VLAN que uses en una máquina tiene que estar <b>permitida</b>.</p>
      <p>Ponlos <b>todos iguales</b>. Si no, una máquina irá en un nodo y dejará de ir en otro.</p>`,
      k: ['Trunk.', 'VLAN permitidas.', 'Igual en cada nodo.'],
      rel: ['etiqueta', 'migrar'], les: 1, dg: DG.trunk,
    },
    {
      id: 'nodoip', sec: 1, t: 'La dirección del nodo', s: 'Por donde entras a administrarlo.',
      cap: 'Mejor en su VLAN.',
      b: `<p>El instalador la pone en <code>vmbr0</code>, sin etiqueta. Es más claro pasarla a <code>vmbr0.99</code>, con la etiqueta de gestión.</p>
      <p>Cuidado con la <b>nativa</b>: si el switch manda la 99 sin etiqueta, <code>vmbr0.99</code> no la recibe. Los dos lados, igual.</p>`,
      k: ['Puerto 8006.', 'vmbr0.99: etiquetada.', 'Ojo con la nativa.'],
      rel: ['pendiente', 'separadas'], les: 2, dg: DG.nodoip,
    },
    {
      id: 'pendiente', sec: 1, t: 'Escribir y aplicar', s: 'Dos pasos, para que pienses.',
      cap: 'No se deshace solo.',
      b: `<p>Lo que cambias en la web se guarda en <code>interfaces.new</code> y se enseña en rojo y verde. No pasa nada hasta pulsar <b>Aplicar configuración</b>.</p>
      <p>Si te equivocas con la dirección del nodo, pierdes la web en ese momento. Ten a mano la <b>consola física</b>: iDRAC, iLO, o alguien delante.</p>`,
      k: ['Pendiente: nada.', 'Aplicar: ya.', 'Ten otra entrada.'],
      rel: ['nodoip', 'archivo'], les: 2, dg: DG.pendiente,
    },
    {
      id: 'bucle', sec: 1, t: 'Dos tarjetas en un bridge', s: 'Parece buena idea. Es un bucle.',
      cap: 'Para eso está el bond.',
      b: `<p>El bridge pasa por <code>eno2</code> lo que entra por <code>eno1</code>, y el switch se lo devuelve. Con spanning tree, el switch <b>bloquea</b> uno de los puertos. Sin él, la red se cae.</p>
      <p>Junta las tarjetas en un <b>bond</b>, y mete el bond en el bridge.</p>`,
      k: ['Lo que entra, sale.', 'El switch bloquea uno.', 'Usa un bond.'],
      rel: ['backup', 'lacp'], les: 3, dg: DG.bucle,
    },
    {
      id: 'backup', sec: 1, t: 'Bond active-backup', s: 'Uno trabaja, el otro espera.',
      cap: 'Sin tocar el switch.',
      b: `<p>Dos tarjetas que se comportan como una. Si se rompe el cable, en menos de un segundo sigue por el otro.</p>
      <p>No suma velocidad, pero permite algo que LACP normal no: un cable a cada <b>switch</b>.</p>`,
      k: ['Sin configurar el switch.', 'No suma.', 'Vale con dos switches.'],
      rel: ['lacp', 'bucle'], les: 3, dg: DG.backup,
    },
    {
      id: 'lacp', sec: 1, t: 'Bond con LACP', s: 'Los dos cables a la vez.',
      cap: 'Los dos lados de acuerdo.',
      b: `<p>El servidor y el switch se avisan de que esos cables van juntos. Se usan los dos, y si cae uno queda el otro.</p>
      <p>Configura <b>primero el servidor</b>. Un switch que espera LACP y no lo oye deja los puertos <b>suspendidos</b>.</p>`,
      k: ['802.3ad.', 'Primero el servidor.', 'Cada flujo, por un cable.'],
      rel: ['backup', 'archivo'], les: 4, dg: DG.lacp,
    },
    {
      id: 'archivo', sec: 2, t: '/etc/network/interfaces', s: 'Todo lo de la vista Red, en texto.',
      cap: 'Una pila que se lee de abajo arriba.',
      b: `<p>La web escribe en este archivo. Merece la pena saber leerlo: cuando la web no abre, es <b>lo único</b> que tienes.</p>
      <p>El orden es siempre el mismo: tarjetas, <b>bond</b>, <b>bridge</b>, y encima la dirección.</p>`,
      k: ['Tarjeta, bond, bridge.', 'ifreload -a lo aplica.', 'Guarda una copia.'],
      rel: ['pendiente', 'averias'], les: 11, dg: DG.archivo,
    },
    {
      id: 'cluster', sec: 2, t: 'Clúster y quórum', s: 'Varios nodos que se comportan como uno.',
      cap: 'Se vota.',
      b: `<p>Los nodos comparten la configuración. Para que no haya dos verdades, solo puede cambiarla un grupo con <b>más de la mitad</b> de los votos: eso es el quórum.</p>
      <p>Con dos nodos, perder uno deja al otro en <b>solo lectura</b>. Tres es el mínimo cómodo.</p>`,
      k: ['Más de la mitad.', 'Dos nodos: frágil.', 'Lo encendido sigue.'],
      rel: ['separadas', 'migrar'], les: 6, dg: DG.cluster,
    },
    {
      id: 'migrar', sec: 2, t: 'Migrar en caliente', s: 'Cambiar de servidor sin apagarse.',
      cap: 'Misma dirección, misma MAC.',
      b: `<p>Se copia la memoria mientras la máquina sigue trabajando, y al final hay una pausa de milésimas. Las conexiones abiertas <b>no se cortan</b>.</p>
      <p>Hace falta el <b>mismo bridge</b> al otro lado. Que la VLAN pase por aquel puerto del switch no lo comprueba nadie.</p>`,
      k: ['Sin apagar.', 'Mismo nombre de bridge.', 'Mira el otro trunk.'],
      rel: ['trunk', 'sdn'], les: 6, dg: DG.migrar,
    },
    {
      id: 'separadas', sec: 2, t: 'Un cable para cada cosa', s: 'Clúster, discos, máquinas y gestión.',
      cap: 'Que no se estorben.',
      b: `<p>Un clúster habla de cuatro cosas distintas por la red. La más delicada es la del propio clúster: si los avisos <b>se retrasan</b>, los nodos creen que los demás han muerto.</p>
      <p>Una copia de seguridad por el mismo cable basta para provocarlo. Sepáralas en cables o, al menos, en VLAN.</p>`,
      k: ['Corosync: poca espera.', 'Discos: mucho caudal.', 'Gestión: cerrada.'],
      rel: ['cluster', 'nodoip'], dg: DG.separadas,
    },
    {
      id: 'sdn', sec: 3, t: 'SDN: zonas y VNet', s: 'Definir la red una vez para todos.',
      cap: 'Centro de datos, SDN.',
      b: `<p>Una <b>zona</b> es la forma de transporte. Una <b>VNet</b> es una red de esa zona, y aparece como un bridge más en todos los nodos.</p>
      <p>Al crear una máquina eliges <code>lab</code> en una lista. Los cambios también se quedan <b>pendientes</b> hasta aplicar.</p>`,
      k: ['Zona: cómo.', 'VNet: cuál.', 'Aplicar en todos.'],
      rel: ['zvlan', 'vxlan'], les: 7, dg: DG.sdn,
    },
    {
      id: 'zvlan', sec: 3, t: 'Zona VLAN', s: 'Etiquetas con nombre.',
      cap: 'La más usada.',
      b: `<p>Cada VNet tiene un número de VLAN, y sale por un bridge que ya existe. Por el cable va exactamente <b>lo mismo</b> que si la hubieras puesto a mano.</p>
      <p>Ganas orden y permisos. El switch hay que configurarlo igual.</p>`,
      k: ['Sale por vmbr0.', 'Con su etiqueta.', 'El trunk, tuyo.'],
      rel: ['sdn', 'trunk'], les: 7, dg: DG.zvlan,
    },
    {
      id: 'vxlan', sec: 3, t: 'Zona VXLAN', s: 'Una red encima de otra.',
      cap: 'El switch no participa.',
      b: `<p>Cada nodo mete las tramas de sus máquinas en un <b>UDP</b>, puerto 4789, para el otro nodo. Así dos máquinas en servidores distintos están en la misma red sin pedir ninguna VLAN.</p>
      <p>Es <b>una red aislada</b>: para salir de ella hace falta una máquina que haga de router.</p>`,
      k: ['UDP 4789.', 'Solo entre nodos.', 'No cifra.'],
      rel: ['mtu', 'evpn'], les: 8, dg: DG.vxlan,
    },
    {
      id: 'mtu', sec: 3, t: 'Los 50 bytes de VXLAN', s: 'El ping va y la web no.',
      cap: '1450.',
      b: `<p>El envoltorio ocupa 50 bytes. En un cable de 1500 quedan <b>1450</b> para la máquina. Si manda 1500, el paquete se pierde sin avisar.</p>
      <p>Las versiones nuevas de Proxmox pasan la MTU buena a las tarjetas VirtIO que la tengan vacía. En las demás, se pone a mano.</p>`,
      k: ['1500 menos 50.', 'Lo pequeño pasa.', 'Mira la MTU.'],
      rel: ['vxlan', 'averias'], les: 8, dg: DG.mtu,
    },
    {
      id: 'simple', sec: 3, t: 'Zona Simple y SNAT', s: 'Máquinas con Internet, escondidas.',
      cap: 'El nodo hace de router.',
      b: `<p>La VNet se queda en cada nodo, y el nodo es la <b>puerta de enlace</b>. Con <b>SNAT</b>, lo que sale lleva la dirección del nodo.</p>
      <p>Va muy bien para pruebas. Para dar un servicio, no: desde fuera no se llega.</p>`,
      k: ['El nodo es la puerta.', 'SNAT para volver.', 'No une nodos.'],
      rel: ['interno', 'evpn'], les: 9, dg: DG.simple,
    },
    {
      id: 'evpn', sec: 3, t: '¿Qué zona elijo?', s: 'Simple, VLAN, QinQ, VXLAN o EVPN.',
      cap: 'La más sencilla que sirva.',
      b: `<p>Si mandas en el switch, <b>VLAN</b>. Si no, <b>VXLAN</b>. Si solo quieres probar algo, <b>Simple</b>.</p>
      <p><b>QinQ</b> mete etiquetas dentro de una etiqueta. <b>EVPN</b> es VXLAN con BGP, para muchos nodos y para enrutar entre redes sin pasar por un router central.</p>`,
      k: ['VLAN: lo normal.', 'VXLAN: sin switch.', 'EVPN: a lo grande.'],
      rel: ['zvlan', 'vxlan'], dg: DG.evpn,
    },
    {
      id: 'llaves', sec: 4, t: 'Las tres llaves del cortafuegos', s: 'Centro de datos, máquina y tarjeta.',
      cap: 'O están las tres, o nada.',
      b: `<p>Las reglas de una máquina solo filtran si el cortafuegos está encendido en el <b>centro de datos</b>, en la <b>máquina</b> y en la casilla de su <b>tarjeta</b>.</p>
      <p>Viene apagado. Al encenderlo, los propios nodos se cierran, menos para su red local.</p>`,
      k: ['Centro de datos.', 'Máquina.', 'Tarjeta.'],
      rel: ['reglas', 'suplantar'], les: 10, dg: DG.llaves,
    },
    {
      id: 'reglas', sec: 4, t: 'Reglas, grupos y listas', s: 'Lo justo, y con nombre.',
      cap: 'Lo demás se tira.',
      b: `<p>Por defecto, lo que entra se <b>tira</b>, así que solo escribes lo que permites. Hay atajos (macros) para lo típico: Web, SSH, MySQL.</p>
      <p>Un <b>grupo de seguridad</b> se escribe una vez y se pone en veinte máquinas. Un <b>IPSet</b> es una lista de direcciones.</p>`,
      k: ['Manda la primera.', 'Grupos para repetir.', 'IPSet: listas.'],
      rel: ['llaves', 'suplantar'], les: 10, dg: DG.reglas,
    },
    {
      id: 'suplantar', sec: 4, t: 'Que nadie se haga pasar por otro', s: 'Filtro de MAC y de dirección.',
      cap: 'Si das máquinas a otros.',
      b: `<p>Quien es administrador de su máquina puede ponerse la dirección de otra. El cortafuegos de Proxmox descarta tramas con una <b>MAC</b> que no es la suya.</p>
      <p>Para vigilar también la <b>IP</b> hay que decirle cuál le toca a cada tarjeta.</p>`,
      k: ['MAC: ya filtrada.', 'IP: hay que activarlo.', 'Clases y clientes.'],
      rel: ['reglas', 'llaves'], dg: DG.suplantar,
    },
    {
      id: 'router', sec: 4, t: 'Un cortafuegos virtual', s: 'OPNsense o pfSense en una máquina.',
      cap: 'Todas las VLAN por una tarjeta.',
      b: `<p>Una tarjeta <b>sin etiqueta</b> en un bridge VLAN aware recibe el trunk completo. Dentro, el cortafuegos crea una interfaz por VLAN y enruta.</p>
      <p>Ahorra una caja, pero ahora tu red depende de una máquina virtual. Ten claro cómo entras si no arranca.</p>`,
      k: ['Tarjeta sin etiqueta.', 'Bridge VLAN aware.', 'Piensa en el arranque.'],
      rel: ['aware', 'averias'], dg: DG.router,
    },
    {
      id: 'averias', sec: 4, t: '«La máquina no tiene red»', s: 'De dentro afuera.',
      cap: 'Una pieza cada vez.',
      b: `<p>Mira la máquina, su tarjeta en Proxmox, el bridge, el cable y el switch. <b>En ese orden</b>.</p>
      <p><code>tcpdump -eni eno1</code> parte el problema en dos: si la trama sale con su etiqueta, Proxmox ha cumplido y toca mirar el switch.</p>`,
      k: ['Dentro afuera.', 'tcpdump con -e.', 'Compara con otro nodo.'],
      rel: ['tap', 'trunk'], les: 11, dg: DG.averias,
    },
  ],
};
