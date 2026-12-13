// Módulo 4 · Ethernet, MAC y switch — fichas. Cuatro vienen de Aprende VLAN (lan, mac, bcast, mactab).
import type { ConceptSet, Concept } from '../types';
import { G, INK, MUTE, FONT, OK, ACC, ACC_D, ACC_T, ACC_S, LAYER, GREY, WARN } from '../../kit/diagram';
import { CX, DG as VDG } from '../vlan/legacy-concepts';

const legacy = (id: string, sec: number, les: number | undefined, extra: Partial<Concept> = {}): Concept => {
  const c = (CX as any[]).find((x) => x.id === id);
  return { ...c, sec, les, dg: (VDG as any)[id], ...extra };
};
const ORA = '#e08a12';

const DG = {
  hubswitch: () => {
    const pan = (ox: number, title: string, hub: boolean) => {
      const xs = [ox + 50, ox + 120, ox + 190, ox + 260];
      return G.panel(ox, 8, 300, 236) + G.title(ox + 150, 32, title) +
        `<rect x="${ox + 30}" y="128" width="250" height="34" rx="${hub ? 17 : 7}" fill="${hub ? '#4d5464' : '#262c38'}"/>` +
        xs.map((x, i) => {
          const hot = hub ? i !== 0 : i === 2;
          const c = i === 0 ? ACC : hot ? ORA : '#d8cfbb';
          return G.w([[x, 78], [x, 128]], c, { sw: hot || i === 0 ? 3.5 : 2.5 }) + G.mini(x, 64, i === 0 ? ACC : i === 2 ? OK : GREY, ['PC-A', 'PC-B', 'PC-C', 'PC-D'][i]) +
            (i === 0 ? G.env(x, 104, INK) : hot ? G.env(x, 104, i === 2 ? INK : '#b7ae99') : '');
        }).join('') +
        G.t(ox + 150, 145 + 5, hub ? 'HUB' : 'SWITCH', { f: FONT.m, s: 10, c: '#e9e4d6', w: 600, ls: '.14em' }) +
        G.t(ox + 150, 196, hub ? 'repite a todos: PC-B, PC-C y PC-D' : 'solo sale por el puerto de PC-C', { s: 12.5, c: INK, w: 700 }) +
        G.t(ox + 150, 216, hub ? 'la oyen tres, solo uno la quiere' : 'los demás ni se enteran', { s: 12, c: MUTE });
    };
    return G.svg(252, 'Hub contra switch: PC-A envía una trama a PC-C', pan(10, 'CON HUB', true) + pan(330, 'CON SWITCH', false));
  },
  tipos: () => {
    const row = (y: number, name: string, dst: string, n: number[], note: string) =>
      G.t(20, y + 6, name, { a: 'start', f: FONT.d, s: 16, w: 800, c: INK }) + G.t(20, y + 24, dst, { a: 'start', f: FONT.m, s: 10.5, c: MUTE }) +
      G.mini(290, y + 4, ACC) + [0, 1, 2, 3].map((i) => G.w([[312, y + 4], [380 + i * 66, y + 4]], n.includes(i) ? ORA : '#e3dac6', { sw: n.includes(i) ? 3 : 2 }) + G.mini(392 + i * 66, y + 4, n.includes(i) ? OK : GREY)).join('') +
      G.t(620, y + 34, note, { a: 'end', s: 11.5, c: MUTE });
    return G.svg(238, 'Unicast, multicast y broadcast',
      row(28, 'Unicast', 'una MAC concreta', [1], 'a un solo equipo') + row(104, 'Multicast', '01:00:5E:…', [0, 2], 'a un grupo que se apuntó') + row(180, 'Broadcast', 'FF:FF:FF:FF:FF:FF', [0, 1, 2, 3], 'a todos los de la red'));
  },
  aging: () =>
    G.svg(230, 'Las entradas de la tabla MAC caducan',
      `<rect x="20" y="30" width="600" height="10" rx="5" fill="${ACC_T}"/>` +
      `<rect x="20" y="30" width="420" height="10" rx="5" fill="${ACC}"/>` +
      G.t(20, 22, '0 s: PC-B envía algo', { a: 'start', s: 12, c: INK, w: 700 }) + G.t(620, 22, '300 s', { a: 'end', f: FONT.m, s: 12, c: INK }) +
      G.t(440, 60, 'sin noticias de PC-B…', { s: 12, c: MUTE }) +
      `<rect x="20" y="86" width="270" height="96" rx="10" fill="#fffdf8" stroke="${ACC_S}"/>` + G.t(34, 108, 'ANTES', { a: 'start', f: FONT.m, s: 10, c: ACC_D, w: 600, ls: '.1em' }) +
      G.t(34, 134, '…:0A   puerto 1', { a: 'start', f: FONT.m, s: 12, c: INK }) + G.t(34, 160, '…:0B   puerto 2', { a: 'start', f: FONT.m, s: 12, c: INK }) +
      G.w([[300, 134], [340, 134]], MUTE, { sw: 2, m: true }) +
      `<rect x="350" y="86" width="270" height="96" rx="10" fill="#fffdf8" stroke="${ACC_S}"/>` + G.t(364, 108, 'A LOS 300 s', { a: 'start', f: FONT.m, s: 10, c: ACC_D, w: 600, ls: '.1em' }) +
      G.t(364, 134, '…:0A   puerto 1', { a: 'start', f: FONT.m, s: 12, c: INK }) + `<path d="M364 156h140" stroke="${LAYER[8]}" stroke-width="2"/>` + G.t(364, 160, '…:0B   puerto 2', { a: 'start', f: FONT.m, s: 12, c: '#b9b2a2' }) +
      G.hand(500, 210, 'la próxima vez, inunda', ACC_D)),
  dominios: () => {
    const pan = (ox: number, title: string, hub: boolean) =>
      G.panel(ox, 8, 300, 220) + G.title(ox + 150, 32, title) +
      (hub ? `<ellipse cx="${ox + 150}" cy="120" rx="130" ry="62" fill="${WARN}" opacity=".12" stroke="${WARN}" stroke-dasharray="5 4"/>`
        : [0, 1, 2, 3].map((i) => `<ellipse cx="${ox + 45 + i * 70}" cy="${i % 2 ? 150 : 90}" rx="30" ry="24" fill="${OK}" opacity=".12" stroke="${OK}" stroke-dasharray="4 3"/>`).join('')) +
      `<rect x="${ox + 115}" y="110" width="70" height="22" rx="${hub ? 11 : 5}" fill="${hub ? '#4d5464' : '#262c38'}"/>` +
      [0, 1, 2, 3].map((i) => { const x = ox + 45 + i * 70, y = i % 2 ? 150 : 90; return G.w([[x, y], [ox + 150, 121]], ORA, { sw: 2.2 }) + G.mini(x, y, INK); }).join('') +
      G.t(ox + 150, 206, hub ? 'un solo dominio de colisión' : 'un dominio de colisión por puerto', { s: 12, c: INK, w: 700 });
    return G.svg(236, 'Dominios de colisión con hub y con switch', pan(10, 'HUB', true) + pan(330, 'SWITCH', false));
  },
};

export const CONCEPTS: ConceptSet = {
  sections: ['La trama', 'El switch por dentro', 'Dominios'],
  items: [
    legacy('mac', 0, 1),
    {
      id: 'tipos-trama', sec: 0, t: 'Unicast, multicast y broadcast', s: 'Según la MAC de destino, una trama va a un equipo, a un grupo o a todos.',
      cap: 'Tres formas de enviar: a uno, a varios que lo pidieron, a todos.',
      b: `<p>La <b>MAC de destino</b> decide a quién va la trama:</p><ul><li><b>Unicast</b>: la MAC de un equipo concreto. Es lo más normal: tu PC hablando con el servidor.</li><li><b>Broadcast</b>: <code>FF:FF:FF:FF:FF:FF</code>. Llega a <b>todos</b> los equipos de la red. Lo usan ARP («¿quién tiene esta IP?») y DHCP («¿hay algún servidor?»).</li><li><b>Multicast</b>: direcciones que empiezan por <code>01:00:5E</code> (en IPv4). Llega a los equipos que se apuntaron a un grupo, por ejemplo un vídeo en directo.</li></ul><p>Un switch sencillo trata el multicast como un broadcast; los gestionables pueden afinarlo con IGMP snooping.</p>`,
      k: ['Unicast: a uno.', 'Broadcast: a todos (FF:FF:FF:FF:FF:FF).', 'Multicast: a un grupo.'],
      err: 'Pensar que un broadcast «sale a Internet». Se queda dentro de la red local (y de su VLAN): los routers no lo reenvían.',
      rel: ['mac', 'bcast'], les: 3, dg: DG.tipos,
    },
    {
      id: 'hubswitch', sec: 1, t: 'Hub contra switch', s: 'El hub repite a todos; el switch entrega cada trama solo a su destino.',
      cap: 'PC-A envía a PC-C. Con hub la oyen todos; con switch (cuando ya aprendió) solo PC-C.',
      b: `<p>Un <b>hub</b> trabaja en la capa física: recibe una señal por un puerto y la repite por todos los demás. No sabe nada de direcciones. Consecuencias:</p><ul><li>Todos oyen todo: cualquiera puede capturar el tráfico ajeno.</li><li>Solo puede hablar uno a la vez: si dos envían a la vez, las señales <b>colisionan</b>.</li><li>El ancho de banda se reparte entre todos.</li></ul><p>Un <b>switch</b> trabaja en la capa de enlace: lee la MAC de destino y envía la trama solo por el puerto donde está ese equipo. Cada puerto es independiente, puede enviar y recibir a la vez (<b>full-duplex</b>) y no hay colisiones.</p>`,
      k: ['Hub: capa 1, repite a todos.', 'Switch: capa 2, entrega por MAC.', 'Hoy los hubs ya no se usan.'],
      net: 'Todos los equipos de la universidad están conectados a switches. Si alguna vez encuentras un hub viejo, cámbialo: es un riesgo de seguridad y de rendimiento.',
      rel: ['mactab', 'dominios'], les: 0, dg: DG.hubswitch,
    },
    legacy('lan', 1, 2, { rel: ['hubswitch', 'mactab', 'mac'] }),
    legacy('mactab', 1, 2, { rel: ['aging', 'hubswitch', 'bcast'] }),
    {
      id: 'aging', sec: 1, t: 'Envejecimiento de la tabla', s: 'Las entradas que no se usan caducan, normalmente a los 300 segundos.',
      cap: 'Si un equipo no envía nada en 300 s, el switch lo olvida.',
      b: `<p>Cada entrada de la tabla MAC guarda cuándo se vio por última vez. Si pasa el <b>aging time</b> sin tráfico de esa MAC (por defecto <b>300 s</b> en casi todos los switches), la entrada se borra.</p><p>Así la tabla se adapta sola cuando un portátil cambia de sitio o un equipo se apaga. El precio es pequeño: la próxima trama hacia ese equipo se inundará una vez, hasta que responda y el switch lo vuelva a aprender.</p><p>Además, si una MAC aparece de pronto en otro puerto, el switch actualiza la entrada en el momento.</p>`,
      k: ['Aging time típico: 300 s.', 'Cada trama del equipo renueva su entrada.', 'Tabla sin entrada → se inunda.'],
      err: 'Interpretar como avería que «al principio el switch manda tráfico a todos». Es normal: está aprendiendo.',
      rel: ['mactab', 'hubswitch'], les: 4, dg: DG.aging,
    },
    legacy('bcast', 2, 3, { rel: ['tipos-trama', 'dominios', 'mactab'] }),
    {
      id: 'dominios', sec: 2, t: 'Dominio de colisión y de broadcast', s: 'Un switch separa colisiones en cada puerto, pero todos siguen en el mismo dominio de broadcast.',
      cap: 'Con hub todo es un dominio de colisión. Con switch, cada puerto es el suyo.',
      b: `<p>Un <b>dominio de colisión</b> es el grupo de equipos que, si transmiten a la vez, se pisan la señal. Con un hub, todos los equipos conectados son un único dominio de colisión. Con un switch, <b>cada puerto</b> es un dominio separado, y en full-duplex las colisiones desaparecen.</p><p>Un <b>dominio de broadcast</b> es el grupo de equipos a los que llega un broadcast. El switch <b>no lo parte</b>: un broadcast llega a todos sus puertos y a los switches conectados. Para partirlo hace falta un <b>router</b> o crear <b>VLAN</b>.</p>`,
      k: ['Switch: un dominio de colisión por puerto.', 'Switch: un solo dominio de broadcast.', 'Para partir el broadcast: VLAN o router.'],
      rel: ['bcast', 'hubswitch'], les: 3, dg: DG.dominios,
    },
  ],
};
void ACC;
