// Módulo 21: Listas de control de acceso. Fichas de concepto con diagramas.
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
const lanes = (xs: [number, string][], y0: number, y1: number) => xs.map(([x, t]) => G.t(x, y0, t, { s: 12.5, w: 700, c: INK }) + `<path d="M${x} ${y0 + 10}V${y1}" stroke="${LINE}" stroke-width="2" stroke-dasharray="4 4" fill="none"/>`).join('');
const arrow = (x1: number, y1: number, x2: number, y2: number, c = ACC, t = '', o: { dy?: number } = {}) => G.w([[x1, y1], [x2, y2]], c, { sw: 2.2, m: true }) + (t ? G.t((x1 + x2) / 2, (y1 + y2) / 2 - (o.dy ?? 7), nb(t), { f: FONT.m, s: 11, w: 700, c }) : '');
const pill = (x: number, y: number, t: string, c: string, w = 92) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="12" fill="${c}"/>` + G.t(x + w / 2, y + 16.5, nb(t), { f: FONT.m, s: 11, w: 700, c: '#fff' });
/** 32 casillas de bits: oscuras las que importan (wildcard 0), claras las que dan igual */
const bitRow = (x: number, y: number, ip: string, wc: string, lab: string) => {
  const b = (s: string) => s.split('.').flatMap((o) => (+o).toString(2).padStart(8, '0').split(''));
  const a = b(ip),
    w = b(wc);
  return (
    G.t(x - 16, y + 15, lab, { s: 11.5, w: 700, c: SOFT, a: 'end' }) +
    a
      .map((v, i) => {
        const cx = x + i * 15 + Math.floor(i / 8) * 10;
        const care = w[i] === '0';
        return `<rect x="${cx}" y="${y}" width="13" height="20" rx="2.5" fill="${care ? DARK : '#ece6da'}"/>` + G.t(cx + 6.5, y + 14.5, v, { f: FONT.m, s: 10.5, w: 700, c: care ? '#fff' : MUTE });
      })
      .join('')
  );
};

const DG: Record<string, () => string> = {
  acl: () =>
    G.svg(262, 'Una ACL es una lista de líneas permit y deny colgada de una interfaz del router, en un sentido: aquí, lo que entra por la interfaz de las aulas',
      box(20, 30, 130, 'aulas', '10.34.10.0/24', OK) + arrow(152, 52, 228, 52) +
      dark(230, 18, 180, 'R1', 'Gi0/0 in: AULAS-IN', 70) + arrow(412, 52, 488, 52) + box(490, 30, 130, 'servidores', '10.34.30.0/24', WARN) +
      darkCode(110, 104, 420, [['ip access-list extended AULAS-IN', '#9fc3ff'], [' 10 deny   ip 10.34.10.0 0.0.0.255 host 10.34.30.10', '#ffb4a8'], [' 20 permit ip 10.34.10.0 0.0.0.255 any', '#9fe0b5']], 11) +
      note(208, 'Cada paquete se compara línea a línea: la primera que coincide decide.') +
      sub(232, 'Se cuelga de una interfaz, para lo que entra (in) o lo que sale (out).')),
  usos: () =>
    G.svg(252, 'Para qué se usan las ACL en un router: filtrar en interfaces, limitar la consola, y también elegir tráfico para NAT, QoS o VPN',
      tbl(20, 14, [250, 350], [['dónde', 'para qué'], ['ip access-group', 'filtrar lo que cruza una interfaz'], ['access-class (line vty)', 'quién puede abrir la consola'], ['ip nat inside source list', 'qué direcciones se traducen'], ['class-map / crypto map', 'qué tráfico va por QoS o por la VPN']], { h: 30, hi: [1] }) +
      note(196, 'Una ACL es una forma de decir «estos paquetes». Filtrar es solo un uso.') +
      sub(220, 'En NAT o en una VPN, permit es «este sí entra en el grupo», no «pasa».')),
  'acl-fw': () =>
    G.svg(262, 'Diferencias entre una ACL de router y un firewall: la ACL no recuerda conexiones, el firewall sí',
      tbl(20, 14, [200, 200, 200], [['', 'ACL del router', 'firewall'], ['¿recuerda?', 'no: paquete a paquete', 'sí: tabla de estados'], ['la vuelta', 'hay que permitirla', 'pasa sola'], ['mira', 'IP, protocolo, puerto', 'eso y más'], ['dónde', 'en el router, gratis', 'un equipo aparte']], { h: 30 }) +
      note(194, 'Se complementan: ACL dentro del campus, firewall en la frontera.') +
      sub(218, 'Las ACL son rápidas y van en el router que ya tienes. Para Internet, firewall.') +
      sub(242, 'Hay ACL «reflexivas» que imitan el estado, pero ya casi no se usan.')),
  tipos: () =>
    G.svg(252, 'ACL estándar y extendida: la estándar va del 1 al 99 y solo mira el origen; la extendida, del 100 al 199, mira origen, destino, protocolo y puertos',
      tbl(20, 14, [140, 230, 230], [['', 'estándar', 'extendida'], ['números', '1-99 (y 1300-1999)', '100-199 (y 2000-2699)'], ['con nombre', 'ip access-list standard', 'ip access-list extended'], ['mira', 'solo el origen', 'origen, destino, proto, puerto'], ['se pone', 'cerca del destino', 'cerca del origen']], { h: 30 }) +
      darkCode(20, 172, 600, [['access-list 10 deny 10.34.10.0 0.0.0.255'], ['access-list 110 deny tcp 10.34.10.0 0.0.0.255 host 10.34.30.10 eq 22']], 11.5)),
  wildcard: () =>
    G.svg(250, 'Una wildcard dice qué bits importan: con 10.34.10.0 0.0.0.255 los tres primeros octetos tienen que coincidir y el último da igual',
      bitRow(110, 24, '10.34.10.0', '0.0.0.255', 'regla') + bitRow(110, 54, '10.34.10.140', '0.0.0.255', 'paquete') + bitRow(110, 84, '0.0.0.255', '0.0.0.255', 'wildcard') +
      `<rect x="104" y="18" width="${8 * 15 * 3 + 20 + 4}" height="64" rx="6" fill="none" stroke="${OK}" stroke-width="2"/>` +
      G.t(110 + (8 * 15 * 3 + 20) / 2, 128, 'coinciden: dentro', { s: 12, w: 700, c: OK }) + G.t(110 + 8 * 15 * 3 + 30 + 60, 128, 'da igual', { s: 12, w: 700, c: MUTE }) +
      note(176, 'Un 0 en la wildcard: ese bit tiene que coincidir. Un 1: da igual.') +
      sub(200, 'Es la máscara al revés, y no sirve para lo mismo: no corta la red, elige direcciones.') +
      sub(224, 'Las casillas oscuras son las que se comparan.')),
  'mascara-wc': () =>
    G.svg(268, 'De máscara a wildcard: 255 menos cada número; tabla con /24, /25, /26, /16 y /30',
      tbl(20, 14, [90, 170, 170, 170], [['prefijo', 'máscara', 'wildcard', 'direcciones'], ['/24', '255.255.255.0', '0.0.0.255', '256'], ['/25', '255.255.255.128', '0.0.0.127', '128'], ['/26', '255.255.255.192', '0.0.0.63', '64'], ['/30', '255.255.255.252', '0.0.0.3', '4'], ['/16', '255.255.0.0', '0.0.255.255', '65 536']], { h: 30, hi: [1] }) +
      note(224, 'Wildcard = 255.255.255.255 − máscara.') +
      sub(248, 'Error típico: escribir la máscara (255.255.255.0) donde va la wildcard.')),
  'host-any': () =>
    G.svg(240, 'Dos atajos: host 10.34.30.10 es lo mismo que 10.34.30.10 0.0.0.0, y any es lo mismo que 0.0.0.0 255.255.255.255',
      tbl(20, 18, [210, 250, 140], [['se escribe', 'es lo mismo que', 'abarca'], ['host 10.34.30.10', '10.34.30.10 0.0.0.0', '1 equipo'], ['any', '0.0.0.0 255.255.255.255', 'todo']], { h: 34, hi: [1, 2] }) +
      note(150, 'host: todos los bits importan. any: ninguno.') +
      sub(174, 'En una estándar se puede poner la IP sola: access-list 5 permit 10.34.99.10.') +
      sub(198, 'En una extendida no: hace falta host delante.')),
  'wc-raras': () =>
    G.svg(268, 'Wildcards menos habituales: la mitad de una red, varias redes a la vez o los unos salteados',
      tbl(20, 14, [250, 200, 150], [['wildcard', 'abarca', 'para'], ['10.34.10.128 0.0.0.127', '.128 a .255', 'media red'], ['10.34.0.0 0.0.255.255', '10.34.0.0 a 10.34.255.255', 'todo el campus'], ['10.34.10.0 0.0.1.255', '10.34.10.0 y 10.34.11.0', 'dos /24 seguidas'], ['10.34.0.5 0.0.255.0', 'la .5 de cada red', 'raro, pero vale']], { h: 30, hi: [1] }) +
      note(186, 'Con una línea se dice «media red» o «todo el campus».') +
      sub(210, 'Los unos salteados son válidos, pero confunden: casi nadie los usa.') +
      sub(234, 'IOS guarda la dirección con los bits «da igual» a 0.')),
  orden: () =>
    G.svg(262, 'Las líneas se leen de arriba abajo y gana la primera que coincide: el deny debajo de un permit any no hace nada',
      tbl(20, 14, [60, 380, 160], [['nº', 'línea', ''], ['10', 'permit ip 10.34.20.0 0.0.0.255 any', '← coincide'], ['20', 'deny tcp 10.34.20.0 0.0.0.255 host 10.34.30.10 eq 22', 'ni se mira']], { h: 32, hi: [1], s: 11 }) +
      code(30, 136, 'paquete: 10.34.20.15 → 10.34.30.10:22', { s: 12.5, w: 700 }) +
      note(184, 'Lo concreto arriba, lo general abajo.') +
      sub(208, 'Para subirlo: 5 deny tcp ... con un número menor que 10.') +
      sub(232, 'Si la línea tiene 0 aciertos en show access-lists, sospecha.')),
  implicito: () =>
    G.svg(250, 'Toda ACL termina con un deny any invisible: una ACL con solo un deny lo tira todo',
      tbl(20, 14, [60, 380, 160], [['nº', 'línea', ''], ['10', 'deny host 10.34.10.140', 'el laboratorio'], ['', 'deny any  (no se ve)', 'todos los demás']], { h: 32, bad: [2] }) +
      note(140, 'Lo que no coincide con ninguna línea, se tira.') +
      sub(164, 'Para «todo menos esto», la última línea tiene que ser un permit any.') +
      sub(188, 'Si lo quieres contar, escríbelo tú: deny ip any any log.') +
      sub(212, 'Pero cuidado: una ACL vacía, o que no existe, deja pasar todo.')),
  partes: () =>
    G.svg(240, 'Las partes de una línea extendida: acción, protocolo, origen y su wildcard, destino, puerto y opciones',
      tbl(20, 22, [64, 50, 150, 150, 64, 122], [['acción', 'proto', 'origen', 'destino', 'puerto', 'opciones'], ['deny', 'tcp', '10.34.10.0 0.0.0.255', 'host 10.34.30.10', 'eq 22', 'log']], { h: 34, s: 10.5 }) +
      note(126, 'Origen y destino: any, host IP, o IP y wildcard.') +
      sub(150, 'El puerto va justo detrás de su dirección: detrás del origen, el de origen.') +
      sub(174, 'Opciones: established, log, y el tipo de ICMP (echo, echo-reply).') +
      sub(198, 'Con ip (todo) o icmp no hay puertos.')),
  puertos: () =>
    G.svg(246, 'Cómo se dicen los puertos: eq, neq, gt, lt y range; algunos tienen nombre, como www o domain',
      tbl(20, 14, [180, 220, 200], [['se escribe', 'significa', 'ejemplo'], ['eq 443', 'igual a', 'https'], ['range 8000 8080', 'entre los dos', 'una aplicación'], ['gt 1023', 'mayor que', 'puertos altos'], ['eq www, eq domain', '80 y 53', 'con nombre']], { h: 30 }) +
      note(196, 'Lo normal: eq y el puerto de destino.') +
      sub(220, 'IOS cambia algunos números por nombres al enseñarlos: 80 sale como www.')),
  secuencia: () =>
    G.svg(268, 'Números de línea: con 10, 20 y 30, una línea nueva con el 15 entra en medio; no 20 borra solo esa; no access-list borra la lista entera',
      darkCode(20, 14, 600, [['R1(config)# ip access-list extended PROFES-IN', '#9fc3ff'], ['R1(config-ext-nacl)# 15 deny tcp any host 10.34.30.10 eq 22', '#9fe0b5'], ['R1(config-ext-nacl)# no 20', '#ffb4a8']], 11.5) +
      tbl(20, 100, [260, 340], [['orden', 'qué hace'], ['15 deny …', 'mete la línea entre la 10 y la 20'], ['no 20', 'borra la línea 20'], ['no access-list 110', 'borra la ACL 110 ENTERA']], { h: 30, bad: [3] }) +
      note(246, 'En IOS no hay flechas: cada línea tiene su número.')),
  nombradas: () =>
    G.svg(250, 'ACL con nombre: ip access-list extended AULAS-IN, con remark para explicar cada parte',
      darkCode(20, 14, 600, [['ip access-list extended AULAS-IN', '#9fc3ff'], [' remark Las aulas no tocan el servidor de notas', '#b9bfca'], [' deny   ip 10.34.10.0 0.0.0.255 host 10.34.30.10'], [' permit ip 10.34.10.0 0.0.0.255 any']], 11.5) +
      note(140, 'Un nombre dice para qué es; un número, no.') +
      sub(164, 'remark: un comentario dentro de la lista, que se queda en la configuración.') +
      sub(188, 'Con nombre se editan línea a línea (también las numeradas, entrando así).')),
  'in-out': () =>
    G.svg(272, 'In y out se miran desde el router: un paquete de las aulas a los servidores entra por Gi0/0 y sale por Gi0/2',
      box(20, 98, 120, 'aulas') + arrow(142, 115, 218, 115, ACC) +
      `<rect x="220" y="40" width="200" height="150" rx="14" fill="${DARK}"/>` + G.t(320, 66, 'R1', { f: FONT.d, s: 15, w: 700, c: '#fff' }) +
      pill(200, 103, 'Gi0/0 in', OK, 100) + pill(340, 103, 'Gi0/2 out', OK, 100) + `<path d="M300 115H338" stroke="#fff" stroke-width="2" stroke-dasharray="4 4" fill="none"/>` +
      arrow(442, 115, 518, 115, ACC) + box(520, 98, 100, 'servidores') +
      G.hand(320, 218, ['Gi0/0 out y Gi0/2 in: lo mira la vuelta'], ACC_D) +
      note(254, 'in: lo que entra en el router por ahí. out: lo que sale.')),
  'una-por-sentido': () =>
    G.svg(240, 'Cada interfaz tiene como mucho una ACL de entrada y una de salida; poner otra sustituye a la anterior',
      darkCode(20, 14, 600, [['interface GigabitEthernet0/0'], [' ip access-group AULAS-IN in', '#9fe0b5'], [' ip access-group OTRA in        ← sustituye a AULAS-IN', '#ffb4a8']], 11.5) +
      note(118, 'Una por interfaz, por sentido (y por protocolo: IPv4 e IPv6 aparte).') +
      sub(142, 'Si necesitas más cosas, van todas en la misma lista.') +
      sub(166, 'show ip interface g0/0 dice cuál tiene puesta en cada sentido.')),
  colocacion: () =>
    G.svg(268, 'Dónde poner cada una: la extendida cerca del origen, porque sabe exactamente qué cortar; la estándar cerca del destino, porque solo sabe de dónde viene',
      box(20, 40, 110, 'aulas') + arrow(132, 62, 208, 62, ACC) + dark(210, 30, 200, 'R1') + arrow(412, 62, 488, 62, ACC) + box(490, 40, 130, 'servidores') +
      pill(190, 92, 'extendida aquí', OK, 120) + pill(390, 92, 'estándar aquí', WARN, 120) +
      G.t(250, 146, 'Gi0/0 in', { f: FONT.m, s: 11.5, w: 700, c: OK }) + G.t(450, 146, 'Gi0/2 out', { f: FONT.m, s: 11.5, w: 700, c: WARN }) +
      note(196, 'Extendida cerca del origen: lo prohibido no viaja.') +
      sub(220, 'Estándar cerca del destino: si no, cortaría todo lo que mandan esos equipos.') +
      sub(244, 'Es una regla general, no una ley: piensa qué tráfico afecta.')),
  vty: () =>
    G.svg(252, 'La consola del router se protege en line vty: access-class con una ACL estándar para decir quién entra, y transport input ssh para quitar telnet',
      darkCode(20, 14, 600, [['access-list 5 permit host 10.34.99.10', '#9fe0b5'], ['line vty 0 4', '#9fc3ff'], [' access-class 5 in'], [' transport input ssh'], [' login local']], 11.5) +
      note(146, 'access-class: quién puede abrir la consola. Con una estándar.') +
      sub(170, 'transport input ssh: sin telnet, que manda la contraseña en claro.') +
      sub(194, 'Al que no está en la lista, el router le corta la conexión.') +
      sub(218, 'Haz las dos cosas antes de conectar el router a nada.')),
  'no-existe': () =>
    G.svg(250, 'Casos que dejan pasar todo: una ACL aplicada que no existe, una ACL vacía, y el tráfico que genera el propio router en las ACL de salida',
      tbl(20, 14, [300, 300], [['situación', 'qué pasa'], ['ip access-group 51 in, sin ACL 51', 'deja pasar todo'], ['ACL creada, sin líneas', 'deja pasar todo'], ['lo que genera el router', 'no pasa por las ACL out'], ['no access-list 110 (y sigue puesta)', 'deja pasar todo']], { h: 30, bad: [1, 2, 4] }) +
      note(192, 'Un error de número o un borrado deja la puerta abierta, sin avisar.') +
      sub(216, 'Después de tocar una ACL: show ip interface y show access-lists.')),
  'sin-estado': () =>
    G.svg(286, 'Una ACL no recuerda nada: la respuesta del servidor es otro paquete y pasa por las ACL al revés; si una la tira, la conexión no funciona',
      lanes([[100, 'PC del aula'], [320, 'R1'], [540, 'Moodle']], 22, 216) +
      arrow(102, 58, 538, 58, OK) + code(210, 50, 'SYN :443', { s: 11, w: 700, c: OK, a: 'middle' }) + code(430, 50, 'Gi0/0 in ✓', { s: 11, w: 700, c: OK, a: 'middle' }) +
      arrow(538, 120, 102, 120, BAD) + code(430, 112, 'SYN-ACK', { s: 11, w: 700, c: BAD, a: 'middle' }) + code(210, 112, 'Gi0/0 out ✕', { s: 11, w: 700, c: BAD, a: 'middle' }) + G.bad(320, 120, 9) +
      G.t(110, 158, '… el PC espera y se rinde', { f: FONT.m, s: 11, c: SOFT, a: 'start' }) +
      note(246, 'La vuelta pasa por Gi0/2 in y Gi0/0 out: también hay que dejarla.') +
      sub(270, 'Un firewall con estado (módulo 20) no tiene este problema.')),
  established: () =>
    G.svg(262, 'established coincide con los paquetes TCP que llevan ACK o RST, que son todos menos el primero de una conexión; UDP no tiene nada parecido',
      tbl(20, 14, [160, 160, 280], [['paquete', 'flags', '¿established?'], ['abre (SYN)', 'SYN', 'no: es nueva'], ['respuesta', 'SYN, ACK', 'sí'], ['el resto', 'ACK', 'sí'], ['UDP (DNS)', 'no tiene', 'no existe: usa eq 53 de origen']], { h: 30, bad: [1], good: [2, 3] }) +
      note(192, 'permit tcp any 10.34.10.0 0.0.0.255 established: solo respuestas.') +
      sub(216, 'No recuerda nada: mira un bit. Un atacante puede mandar ACK sueltos.') +
      sub(240, 'Para las respuestas de UDP o de ping hay que dejarlas por puerto o tipo.')),
  contadores: () =>
    G.svg(262, 'show access-lists enseña cada línea con sus aciertos; con log, cada acierto queda en el registro del router',
      darkCode(20, 14, 600, [['R1# show access-lists', '#9fc3ff'], ['Extended IP access list AULAS-IN'], ['    10 remark Las aulas no tocan el servidor de notas', '#b9bfca'], ['    20 deny ip 10.34.10.0 0.0.0.255 host 10.34.30.10 log (12 matches)', '#ffb4a8'], ['    30 permit ip 10.34.10.0 0.0.0.255 any (3480 matches)', '#9fe0b5']], 11) +
      note(156, 'Aciertos por línea: se ve qué trabaja y qué sobra.') +
      sub(180, 'show logging: %SEC-6-IPACCESSLOGP: list AULAS-IN denied tcp 10.34.10.21 …') +
      sub(204, 'clear access-list counters los pone a cero para medir desde ahora.') +
      sub(228, 'log en todo carga el router: solo donde haga falta.')),
};

export const CONCEPTS: ConceptSet = {
  sections: ['Qué es una ACL', 'Wildcards', 'Escribirlas', 'Dónde ponerlas', 'Sin estado'],
  items: [
    {
      id: 'acl', sec: 0, t: 'Qué es una ACL', s: 'Una lista de líneas permit y deny que se cuelga de una interfaz.',
      cap: 'Lista de control de acceso.',
      b: `<p>Una <b>ACL</b> (lista de control de acceso) es una lista de líneas <code>permit</code> y <code>deny</code>. Cuando un paquete pasa por una interfaz que tiene una ACL puesta, el router lo compara con las líneas, de arriba abajo, y la primera que coincide decide si pasa o se tira.</p>
      <p>Se cuelga de una interfaz y en un sentido: lo que entra en el router por ahí (<b>in</b>) o lo que sale (<b>out</b>).</p>`,
      k: ['Líneas permit y deny.', 'De arriba abajo.', 'En una interfaz y un sentido.'],
      rel: ['tipos', 'in-out'], les: 0, dg: DG.acl,
    },
    {
      id: 'usos', sec: 0, t: 'No solo para filtrar', s: 'Una ACL es una forma de decir «estos paquetes».',
      cap: 'Elegir tráfico.',
      b: `<p>Además de filtrar en interfaces (<code>ip access-group</code>), las ACL se usan para decir quién abre la consola del router (<code>access-class</code>), qué direcciones se traducen en el NAT, qué tráfico va por una VPN o qué tiene prioridad (QoS).</p>
      <p>En esos casos <code>permit</code> significa «este entra en el grupo», no «pasa».</p>`,
      k: ['Filtrar.', 'La consola.', 'NAT, VPN, QoS.'],
      rel: ['acl', 'vty'], dg: DG.usos,
    },
    {
      id: 'acl-fw', sec: 0, t: 'ACL y firewall', s: 'La ACL mira paquete a paquete; el firewall recuerda las conexiones.',
      cap: 'Se complementan.',
      b: `<p>Una ACL de router <b>no tiene estado</b>: no sabe si un paquete es la respuesta de algo que salió. Un firewall (módulo 20) sí: apunta las conexiones y deja volver las respuestas solas.</p>
      <p>Por eso se combinan: ACL en el router del núcleo para separar las redes internas (rápido, y ya lo tienes), y un firewall en la frontera con Internet.</p>`,
      k: ['ACL: sin memoria.', 'Firewall: con estado.', 'Se combinan.'],
      rel: ['sin-estado'], dg: DG['acl-fw'],
    },
    {
      id: 'tipos', sec: 0, t: 'Estándar y extendida', s: 'La estándar solo mira el origen; la extendida, todo.',
      cap: 'Dos tipos.',
      b: `<p>La <b>estándar</b> (1-99) solo mira la IP de <b>origen</b>. La <b>extendida</b> (100-199) mira el protocolo, el origen, el destino y los puertos.</p>
      <p>Las dos pueden llevar nombre en vez de número (<code>ip access-list standard</code> o <code>extended</code>), que se lee mucho mejor.</p>`,
      k: ['1-99: origen.', '100-199: todo.', 'O con nombre.'],
      rel: ['colocacion', 'partes'], les: 2, dg: DG.tipos,
    },
    {
      id: 'wildcard', sec: 1, t: 'La wildcard', s: 'Un 0: ese bit tiene que coincidir. Un 1: da igual.',
      cap: 'Qué direcciones.',
      b: `<p>Las ACL eligen direcciones con una IP y una <b>wildcard</b>: <code>10.34.10.0 0.0.0.255</code>. Cada bit de la wildcard dice si ese bit de la IP <b>importa</b> (0) o <b>da igual</b> (1).</p>
      <p>Con 0.0.0.255, los tres primeros números tienen que ser 10.34.10 y el último puede ser cualquiera: toda la red de las aulas.</p>`,
      k: ['0: tiene que coincidir.', '1: da igual.', 'IP y wildcard.'],
      rel: ['mascara-wc', 'host-any'], les: 1, dg: DG.wildcard,
    },
    {
      id: 'mascara-wc', sec: 1, t: 'De máscara a wildcard', s: '255 menos cada número de la máscara.',
      cap: 'La máscara al revés.',
      b: `<p>Para una red normal, la wildcard es la máscara al revés: se resta cada número de 255. 255.255.255.0 da 0.0.0.255; 255.255.255.192 da 0.0.0.63.</p>
      <p>El error clásico es escribir la máscara donde va la wildcard: <code>10.34.10.0 255.255.255.0</code> no es «la red de las aulas», es casi cualquier cosa.</p>`,
      k: ['255 − máscara.', '/24 → 0.0.0.255.', 'No la máscara.'],
      rel: ['wildcard'], les: 1, dg: DG['mascara-wc'],
    },
    {
      id: 'host-any', sec: 1, t: 'host y any', s: 'Un solo equipo, o todo.',
      cap: 'Los atajos.',
      b: `<p><code>host 10.34.30.10</code> es lo mismo que <code>10.34.30.10 0.0.0.0</code>: todos los bits importan, un solo equipo. <code>any</code> es lo mismo que <code>0.0.0.0 255.255.255.255</code>: ninguno importa, todo.</p>
      <p>En una estándar se puede escribir la IP sola. En una extendida hace falta <code>host</code> delante.</p>`,
      k: ['host: uno.', 'any: todo.', 'Más fácil de leer.'],
      rel: ['wildcard'], les: 1, dg: DG['host-any'],
    },
    {
      id: 'wc-raras', sec: 1, t: 'Medias redes y otras', s: 'Una wildcard puede abarcar media red o varias redes.',
      cap: 'Más allá del /24.',
      b: `<p>Con la wildcard se dice cualquier bloque: <code>10.34.10.128 0.0.0.127</code> es la segunda mitad de las aulas; <code>10.34.0.0 0.0.255.255</code>, todo el campus.</p>
      <p>A diferencia de las máscaras, los unos de una wildcard pueden ir salteados (<code>0.0.255.0</code>: la misma última cifra en todas las redes). Es válido, pero raro y confuso.</p>`,
      k: ['Media red.', 'Todo el campus.', 'Salteadas: raras.'],
      rel: ['wildcard'], les: 1, dg: DG['wc-raras'],
    },
    {
      id: 'orden', sec: 2, t: 'La primera que coincide', s: 'De arriba abajo; las de debajo ni se miran.',
      cap: 'El orden importa.',
      b: `<p>El router compara el paquete con las líneas <b>en orden</b> y se queda con la <b>primera</b> que coincide. Un <code>deny</code> debajo de un <code>permit ... any</code> no hace nada nunca.</p>
      <p>Por eso lo concreto (las excepciones) va arriba, y lo general abajo.</p>`,
      k: ['De arriba abajo.', 'Gana la primera.', 'Lo concreto, arriba.'],
      rel: ['secuencia', 'implicito'], les: 5, dg: DG.orden,
    },
    {
      id: 'implicito', sec: 2, t: 'El deny del final', s: 'Toda ACL termina en un deny any que no se ve.',
      cap: 'Deny implícito.',
      b: `<p>Detrás de la última línea siempre hay una más, invisible: <b>deny any</b>. Lo que no coincide con nada, se tira. Una ACL con un solo <code>deny</code> lo tira <b>todo</b>.</p>
      <p>Si quieres «todo menos esto», la última línea es <code>permit any</code> (o <code>permit ip any any</code>). Y si quieres ver cuánto tira el final, escríbelo tú con <code>log</code>.</p>`,
      k: ['Al final: deny any.', 'No se ve.', 'Termina en permit.'],
      rel: ['orden', 'no-existe'], les: 3, dg: DG.implicito,
    },
    {
      id: 'partes', sec: 2, t: 'Una línea extendida', s: 'Acción, protocolo, origen, destino, puerto y opciones.',
      cap: 'Anatomía.',
      b: `<p><code>deny tcp 10.34.10.0 0.0.0.255 host 10.34.30.10 eq 22 log</code>: acción, protocolo (<code>ip</code> es todo), origen con su wildcard, destino, puerto de destino y opciones.</p>
      <p>Cada puerto va detrás de su dirección: un <code>eq 53</code> detrás del origen es el puerto de <b>origen</b>, que sirve para las respuestas de UDP.</p>`,
      k: ['Origen, luego destino.', 'Puerto detrás de su IP.', 'ip = todo.'],
      rel: ['puertos', 'tipos'], les: 4, dg: DG.partes,
    },
    {
      id: 'puertos', sec: 2, t: 'Puertos', s: 'eq, neq, gt, lt y range.',
      cap: 'Qué servicio.',
      b: `<p>Los puertos se comparan con <code>eq</code> (igual), <code>neq</code> (distinto), <code>gt</code> y <code>lt</code> (mayor, menor) y <code>range</code> (entre dos). Solo en tcp y udp.</p>
      <p>Algunos tienen nombre: <code>www</code> es 80, <code>domain</code> 53, <code>telnet</code> 23. IOS los enseña así aunque escribas el número.</p>`,
      k: ['eq lo normal.', 'range para rangos.', 'Solo tcp y udp.'],
      rel: ['partes'], dg: DG.puertos,
    },
    {
      id: 'secuencia', sec: 2, t: 'Números de línea', s: 'Para meter una línea en medio, un número en medio.',
      cap: 'Editar sin rehacer.',
      b: `<p>Cada línea tiene un número (10, 20, 30…). Dentro de <code>ip access-list extended NOMBRE</code>, <code>15 deny ...</code> mete una línea entre la 10 y la 20, y <code>no 20</code> borra solo esa.</p>
      <p>Cuidado con <code>no access-list 110</code>: borra la lista <b>entera</b>, y la interfaz se queda apuntando a algo que no existe (que deja pasar todo).</p>`,
      k: ['15 entre 10 y 20.', 'no 20: una línea.', 'no access-list: toda.'],
      rel: ['orden', 'nombradas'], les: 5, dg: DG.secuencia,
    },
    {
      id: 'nombradas', sec: 2, t: 'Con nombre y remark', s: 'AULAS-IN dice más que 110.',
      cap: 'Que se entienda.',
      b: `<p><code>ip access-list extended AULAS-IN</code> crea (o abre) una ACL con nombre. Dentro se escriben las líneas sin repetir el número de lista, y <code>remark</code> deja un comentario.</p>
      <p>Dentro de un año, «AULAS-IN» con un remark se entiende; «access-list 117» no.</p>`,
      k: ['Un nombre que diga algo.', 'remark: el porqué.', 'Línea a línea.'],
      rel: ['secuencia'], les: 4, dg: DG.nombradas,
    },
    {
      id: 'in-out', sec: 3, t: 'in y out', s: 'Se miran desde el router.',
      cap: 'El sentido.',
      b: `<p><b>in</b> filtra lo que <b>entra en el router</b> por esa interfaz; <b>out</b>, lo que <b>sale</b> por ella. Un paquete de las aulas a los servidores entra por Gi0/0 y sale por Gi0/2: lo pueden mirar Gi0/0 in y Gi0/2 out.</p>
      <p>Su respuesta hace el camino al revés: Gi0/2 in y Gi0/0 out.</p>`,
      k: ['in: entra en el router.', 'out: sale.', 'La vuelta, al revés.'],
      rel: ['colocacion', 'sin-estado'], les: 6, dg: DG['in-out'],
    },
    {
      id: 'una-por-sentido', sec: 3, t: 'Una por sentido', s: 'Cada interfaz: una ACL de entrada y una de salida.',
      cap: 'Sin acumular.',
      b: `<p>Una interfaz tiene como mucho una ACL <b>in</b> y una <b>out</b> (por protocolo: IPv4 e IPv6 van aparte). Poner otra <b>sustituye</b> a la anterior, sin avisar.</p>
      <p>Si hacen falta más reglas, van todas en la misma lista.</p>`,
      k: ['Una in, una out.', 'Otra la sustituye.', 'Todo en una lista.'],
      rel: ['in-out'], les: 6, dg: DG['una-por-sentido'],
    },
    {
      id: 'colocacion', sec: 3, t: 'Dónde ponerla', s: 'Extendida cerca del origen; estándar cerca del destino.',
      cap: 'Colocación.',
      b: `<p>La <b>extendida</b> sabe exactamente qué cortar: se pone cerca del <b>origen</b>, para que lo prohibido no viaje por la red. La <b>estándar</b> solo sabe de dónde viene: cerca del origen cortaría todo lo que mandan esos equipos, así que va cerca del <b>destino</b>.</p>`,
      k: ['Extendida: origen.', 'Estándar: destino.', 'Piensa a quién afecta.'],
      rel: ['tipos', 'in-out'], les: 2, dg: DG.colocacion,
    },
    {
      id: 'vty', sec: 3, t: 'La consola del router', s: 'access-class y transport input ssh.',
      cap: 'line vty.',
      b: `<p>Las conexiones a la consola del propio router (SSH, telnet) llegan a las <b>líneas VTY</b>. En <code>line vty 0 4</code>, <code>access-class 5 in</code> usa la ACL estándar 5 para decir quién puede entrar, y <code>transport input ssh</code> quita telnet, que manda la contraseña sin cifrar.</p>`,
      k: ['access-class: quién.', 'Con una estándar.', 'Solo SSH.'],
      rel: ['usos'], les: 8, dg: DG.vty,
    },
    {
      id: 'no-existe', sec: 3, t: 'Cuando no filtra nada', s: 'ACL inexistente o vacía: pasa todo.',
      cap: 'Agujeros silenciosos.',
      b: `<p>Si en una interfaz pones <code>ip access-group 51 in</code> y la 51 no existe (o está vacía), el router deja pasar todo, sin avisar. Lo mismo después de un <code>no access-list</code>.</p>
      <p>Y lo que genera el propio router (sus respuestas, sus avisos ICMP) no pasa por las ACL de salida. Después de tocar algo: <code>show ip interface</code> y <code>show access-lists</code>.</p>`,
      k: ['No existe: pasa todo.', 'Vacía: pasa todo.', 'Comprueba.'],
      rel: ['implicito', 'secuencia'], dg: DG['no-existe'],
    },
    {
      id: 'sin-estado', sec: 4, t: 'La vuelta también', s: 'La respuesta es otro paquete, y se mira igual.',
      cap: 'Sin estado.',
      b: `<p>Una ACL no recuerda conexiones. La respuesta de Moodle a un PC del aula es un paquete más, de Moodle al PC, y pasa por Gi0/2 in y Gi0/0 out. Si alguna de esas ACL no lo permite, la conexión no funciona: el PC espera y se rinde.</p>
      <p>Si la ida pasa y aun así no hay respuesta, mira las ACL del camino de vuelta.</p>`,
      k: ['La vuelta es otro paquete.', 'Pasa por otras ACL.', 'Síntoma: timeout.'],
      rel: ['established', 'acl-fw'], les: 7, dg: DG['sin-estado'],
    },
    {
      id: 'established', sec: 4, t: 'established', s: 'Solo los TCP que no abren conexión.',
      cap: 'Respuestas TCP.',
      b: `<p><code>established</code> coincide con los paquetes TCP que llevan <b>ACK</b> o <b>RST</b>: todos menos el primero de una conexión. Así se dejan pasar las respuestas sin dejar que nadie abra conexiones nuevas.</p>
      <p>No recuerda nada, solo mira un bit. UDP y el ping no lo tienen: sus respuestas se dejan por puerto de origen (<code>udp any eq 53</code>) o por tipo (<code>icmp ... echo-reply</code>).</p>`,
      k: ['ACK o RST.', 'Sin memoria.', 'UDP: por puerto.'],
      rel: ['sin-estado'], les: 7, dg: DG.established,
    },
    {
      id: 'contadores', sec: 4, t: 'Contadores y log', s: 'Cuántas veces ha decidido cada línea, y quién.',
      cap: 'Ver qué pasa.',
      b: `<p><code>show access-lists</code> enseña cada línea con sus <b>aciertos</b> (matches). Una línea a 0 sobra, o está tapada por otra. <code>clear access-list counters</code> los pone a cero.</p>
      <p>Con <code>log</code> al final de una línea, cada acierto queda en el registro del router (<code>show logging</code>), que puede ir a un servidor syslog (módulo 19). Solo donde haga falta: carga el router.</p>`,
      k: ['show access-lists.', 'log: apuntarlo.', 'A cero para medir.'],
      rel: ['orden'], les: 9, dg: DG.contadores,
    },
  ],
};
