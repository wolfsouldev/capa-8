// Modelo por capas (módulo 3): encapsulación, PDU, clasificación y averías por capa. TS puro.
import { demoSpec, type NetSpec } from './term/net';

export type Layer = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Model = 'tcpip' | 'osi';
export type Msg = 'web' | 'dns' | 'ping';
export type HdrId = 'eth' | 'ip' | 'tcp' | 'udp' | 'icmp' | 'http' | 'dns' | 'fcs';

export interface Hdr {
  id: HdrId;
  layer: Layer;
  name: string;
  short: string;
  fields: [string, string][];
}
export interface Row {
  n: Layer;
  name: string;
  y: number;
  h: number;
}

export const LAYER_NAME: Record<Layer, string> = { 1: 'Física', 2: 'Enlace', 3: 'Red', 4: 'Transporte', 5: 'Sesión', 6: 'Presentación', 7: 'Aplicación' };
export const PDU_NAME: Record<number, string> = { 7: 'datos', 6: 'datos', 5: 'datos', 4: 'segmento', 3: 'paquete', 2: 'trama', 1: 'bits' };

/** filas de la pila según el modelo, entre y0 y y0 + alto */
export function rows(model: Model, y0 = 130, total = 300): Row[] {
  const ns: Layer[] = model === 'osi' ? [7, 6, 5, 4, 3, 2, 1] : [7, 4, 3, 2, 1];
  const h = total / ns.length;
  return ns.map((n, i) => ({ n, name: model === 'tcpip' && n === 3 ? 'Internet' : LAYER_NAME[n], y: y0 + i * h, h }));
}
export const rowY = (model: Model, n: Layer, y0 = 130, total = 300) => {
  const r = rows(model, y0, total).find((x) => x.n === n);
  return r ? r.y + r.h / 2 : y0 + total;
};

// direcciones del escenario de encapsulación
export const ADDR = {
  pc: { ip: '192.168.10.23', mac: '52:54:00:3a:1c:07' },
  rtIn: { ip: '192.168.10.1', mac: 'c4:ad:34:10:00:01' },
  rtOut: { ip: '10.0.20.1', mac: 'c4:ad:34:20:00:01' },
  srv: { ip: '10.0.20.80', mac: '52:54:00:aa:20:80' },
};

const H = {
  http: (): Hdr => ({ id: 'http', layer: 7, name: 'Datos HTTP', short: 'HTTP', fields: [['Petición', 'GET / HTTP/1.1'], ['Host', 'intranet.campus.lab']] }),
  dns: (): Hdr => ({ id: 'dns', layer: 7, name: 'Consulta DNS', short: 'DNS', fields: [['Pregunta', 'intranet.campus.lab'], ['Tipo', 'A (dirección IPv4)']] }),
  tcp: (): Hdr => ({ id: 'tcp', layer: 4, name: 'Cabecera TCP', short: 'TCP', fields: [['Puerto origen', '51514'], ['Puerto destino', '80 (http)'], ['Nº de secuencia', '1']] }),
  udp: (): Hdr => ({ id: 'udp', layer: 4, name: 'Cabecera UDP', short: 'UDP', fields: [['Puerto origen', '40112'], ['Puerto destino', '53 (dns)']] }),
  icmp: (): Hdr => ({ id: 'icmp', layer: 3, name: 'Mensaje ICMP', short: 'ICMP', fields: [['Tipo', '8 (echo request)'], ['Secuencia', '1']] }),
  ip: (proto: string, ttl: number): Hdr => ({ id: 'ip', layer: 3, name: 'Cabecera IP', short: 'IP', fields: [['IP origen', ADDR.pc.ip], ['IP destino', ADDR.srv.ip], ['TTL', String(ttl)], ['Protocolo', proto]] }),
  eth: (src: string, dst: string): Hdr => ({ id: 'eth', layer: 2, name: 'Cabecera Ethernet', short: 'ETH', fields: [['MAC destino', dst], ['MAC origen', src], ['Tipo', '0x0800 (IPv4)']] }),
  fcs: (): Hdr => ({ id: 'fcs', layer: 2, name: 'Cola FCS', short: 'FCS', fields: [['CRC-32', '0x3fa1c29e']] }),
};

export const PROTO: Record<Msg, string> = { web: '6 (TCP)', dns: '17 (UDP)', ping: '1 (ICMP)' };
export const SRV_NAME: Record<Msg, string> = { web: 'Servidor web', dns: 'Servidor DNS', ping: 'Servidor' };
export const MSG_NAME: Record<Msg, string> = { web: 'Página web (HTTP)', dns: 'Consulta DNS', ping: 'Ping (ICMP)' };

/** cabeceras completas de la trama en un tramo: 'lan' (PC a router) o 'srv' (router a servidor) */
export function frame(msg: Msg, leg: 'lan' | 'srv'): Hdr[] {
  const ttl = leg === 'lan' ? 64 : 63;
  const eth = leg === 'lan' ? H.eth(ADDR.pc.mac, ADDR.rtIn.mac) : H.eth(ADDR.rtOut.mac, ADDR.srv.mac);
  const app = msg === 'web' ? [H.tcp(), H.http()] : msg === 'dns' ? [H.udp(), H.dns()] : [H.icmp()];
  return [eth, H.ip(PROTO[msg], ttl), ...app, H.fcs()];
}
/** las cabeceras que existen a partir de una capa hacia arriba (lo que se ve en esa fila) */
export function above(f: Hdr[], n: Layer): Hdr[] {
  if (n === 1) return f;
  const r = f.filter((h) => h.layer >= n);
  // ping no tiene capas de aplicación ni transporte propias: lo que viaja es el mensaje ICMP
  return r.length ? r : f.filter((h) => h.id === 'icmp');
}

export type Dev = 'pc' | 'sw' | 'rt' | 'srv';
export interface Stage {
  dev: Dev;
  n: Layer;
  hdrs: Hdr[];
  pdu: string;
  cap: string;
  /** el token viaja por el cable hasta este equipo */
  travel?: boolean;
}

/** secuencia completa de la animación de encapsulación y desencapsulación */
export function stages(msg: Msg, model: Model): Stage[] {
  const lan = frame(msg, 'lan');
  const srv = frame(msg, 'srv');
  const osi = model === 'osi';
  const out: Stage[] = [];
  const st = (dev: Dev, n: Layer, f: Hdr[], cap: string, travel = false) => out.push({ dev, n, hdrs: above(f, n), pdu: n === 3 && msg === 'ping' ? 'paquete' : PDU_NAME[n], cap, travel });
  const appCap = msg === 'web' ? 'El navegador crea los <b>datos</b>: la petición <code>GET /</code>.' : msg === 'dns' ? 'El sistema necesita la IP de un nombre y crea una <b>consulta DNS</b>.' : 'La orden <code>ping</code> prepara un <b>eco ICMP</b>.';
  // bajada en el PC
  st('pc', 7, lan, appCap);
  if (osi) {
    st('pc', 6, lan, msg === 'web' ? '<b>Presentación</b>: formato de los datos; si fuera HTTPS, aquí se cifrarían con TLS.' : '<b>Presentación</b>: los datos se codifican en el formato acordado.');
    st('pc', 5, lan, '<b>Sesión</b>: mantiene el diálogo entre las dos aplicaciones. En TCP/IP estas tres capas son una sola: Aplicación.');
  }
  if (msg === 'ping') st('pc', 4, lan, '<b>ping no usa transporte</b>: no hay puertos. El mensaje ICMP va directamente dentro de IP.');
  else st('pc', 4, lan, msg === 'web' ? '<b>Transporte</b> añade la cabecera <b>TCP</b>: puerto origen 51514 y destino <b>80</b>. Ya es un <b>segmento</b>.' : '<b>Transporte</b> añade la cabecera <b>UDP</b>: puerto destino <b>53</b>. Ya es un <b>datagrama</b>.');
  st('pc', 3, lan, `<b>Red</b> añade la cabecera <b>IP</b>: origen ${ADDR.pc.ip}, destino ${ADDR.srv.ip}, TTL 64. Ya es un <b>paquete</b>.`);
  st('pc', 2, lan, `<b>Enlace</b> añade la cabecera <b>Ethernet</b> y la cola FCS. El destino está en otra red, así que la MAC destino es la del <b>router</b> (${ADDR.rtIn.mac}). Ya es una <b>trama</b>.`);
  st('pc', 1, lan, '<b>Física</b>: la trama se convierte en <b>bits</b> y sale por el cable como señal.');
  // switch
  st('sw', 1, lan, 'Los bits llegan al <b>switch</b>.', true);
  st('sw', 2, lan, 'El switch solo sube hasta <b>enlace</b>: lee la <b>MAC destino</b>, mira su tabla y la saca por el puerto del router. No abre el paquete IP.');
  st('sw', 1, lan, 'Vuelve a convertir la trama en bits por el puerto de salida.');
  // router
  st('rt', 1, lan, 'Los bits llegan al <b>router</b>.', true);
  st('rt', 2, lan, 'La MAC destino es la suya: el router <b>quita la cabecera Ethernet</b>.');
  st('rt', 3, srv, `El router sube hasta <b>red</b>: lee la IP destino ${ADDR.srv.ip}, decide por qué interfaz sale y <b>resta 1 al TTL</b> (63).`);
  st('rt', 2, srv, `Pone una <b>cabecera Ethernet nueva</b>: MAC origen la suya (${ADDR.rtOut.mac}) y destino la del servidor. <b>Las IP no cambian; las MAC sí</b>, en cada salto.`);
  st('rt', 1, srv, 'Y otra vez a bits por el cable.');
  // subida en el servidor
  const name = SRV_NAME[msg].toLowerCase();
  st('srv', 1, srv, `Los bits llegan al <b>${name}</b>.`, true);
  st('srv', 2, srv, 'La MAC destino es la suya: quita Ethernet y comprueba el FCS.');
  st('srv', 3, srv, 'La IP destino es la suya: quita la cabecera IP y mira el protocolo de dentro.');
  if (msg === 'ping') st('srv', 3, srv, 'Es ICMP: el propio sistema contesta con un <b>echo reply</b>. Por eso un ping puede responder aunque no haya ningún servicio.');
  else st('srv', 4, srv, msg === 'web' ? 'Puerto destino 80: se lo entrega al programa que <b>escucha</b> en ese puerto, el servidor web.' : 'Puerto 53: se lo entrega al servidor DNS.');
  if (osi && msg !== 'ping') {
    st('srv', 5, srv, '<b>Sesión</b>: el diálogo sigue abierto para la respuesta.');
    st('srv', 6, srv, '<b>Presentación</b>: los datos vuelven a su formato.');
  }
  if (msg !== 'ping') st('srv', 7, srv, msg === 'web' ? 'El servidor web lee <code>GET /</code> y prepara la página. <b>Desencapsulación completa.</b>' : 'El servidor DNS busca el nombre y prepara la respuesta. <b>Desencapsulación completa.</b>');
  return out;
}

// ---------- puzzle de la trama ----------
export const PIECES: Record<HdrId, { name: string; layer: Layer }> = {
  eth: { name: 'Cabecera Ethernet', layer: 2 },
  ip: { name: 'Cabecera IP', layer: 3 },
  tcp: { name: 'Cabecera TCP', layer: 4 },
  udp: { name: 'Cabecera UDP', layer: 4 },
  icmp: { name: 'Mensaje ICMP', layer: 3 },
  http: { name: 'Datos HTTP', layer: 7 },
  dns: { name: 'Datos DNS', layer: 7 },
  fcs: { name: 'Cola FCS', layer: 2 },
};
export const want = (msg: Msg): HdrId[] => frame(msg, 'lan').map((h) => h.id);
export function trayFor(msg: Msg, decoys = false): HdrId[] {
  const w = want(msg);
  const extra: HdrId[] = decoys ? (['tcp', 'udp', 'http', 'dns'] as HdrId[]).filter((x) => !w.includes(x)) : [];
  const all = [...w, ...extra];
  // orden mezclado pero fijo
  return all.map((x, i) => [x, (i * 7 + 3) % all.length] as const).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
}
export const puzzleOk = (msg: Msg, slots: (HdrId | null)[]) => {
  const w = want(msg);
  return slots.length === w.length && slots.every((s, i) => s === w[i]);
};

// ---------- clasificar por capas ----------
export const CLASSIFY: Record<string, { layer: 1 | 2 | 3 | 4 | 7; why: string }> = {
  HTTP: { layer: 7, why: 'Protocolo de la web: lo hablan el navegador y el servidor.' },
  DNS: { layer: 7, why: 'Traduce nombres a IP: es un servicio de aplicación.' },
  TCP: { layer: 4, why: 'Transporte fiable, con puertos y confirmaciones.' },
  UDP: { layer: 4, why: 'Transporte rápido sin confirmaciones, también con puertos.' },
  'Puerto 443': { layer: 4, why: 'Los puertos identifican el servicio dentro del equipo: transporte.' },
  IP: { layer: 3, why: 'Direcciona y encamina paquetes entre redes.' },
  'Dirección IP': { layer: 3, why: 'La dirección lógica que usa el router.' },
  'ICMP (ping)': { layer: 3, why: 'Mensajes de control de IP: viaja dentro de IP, sin puertos.' },
  Router: { layer: 3, why: 'Une redes distintas mirando la IP destino.' },
  'Dirección MAC': { layer: 2, why: 'La dirección física de la tarjeta, usada dentro de la red local.' },
  Switch: { layer: 2, why: 'Reenvía tramas mirando la MAC destino.' },
  Trama: { layer: 2, why: 'La PDU de la capa de enlace.' },
  Hub: { layer: 1, why: 'Repite la señal eléctrica a todos los puertos, sin entender nada.' },
  'Cable UTP': { layer: 1, why: 'El medio físico por el que viajan los bits.' },
  'Fibra óptica': { layer: 1, why: 'Otro medio físico: luz.' },
};
export const CLASS_LAYERS: (1 | 2 | 3 | 4 | 7)[] = [7, 4, 3, 2, 1];

// ---------- averías para diagnosticar de abajo arriba ----------
export type Fault = 'none' | 'cable' | 'vlan' | 'ip' | 'port' | 'dns' | 'http';
export const FAULT_LAYER: Record<Exclude<Fault, 'none'>, 1 | 2 | 3 | 4 | 7> = { cable: 1, vlan: 2, ip: 3, port: 4, dns: 7, http: 7 };
export const FAULT_FIX: Record<Exclude<Fault, 'none'>, string> = {
  cable: 'El cable estaba suelto en la roseta. Encajado: vuelve LOWER_UP.',
  vlan: 'El puerto del switch estaba en la VLAN 30. Puesto en la VLAN del aula: ya hay ARP con el gateway.',
  ip: 'La IP estaba puesta a mano en otra red (192.168.1.23). Vuelta a DHCP: 192.168.10.23/24 con gateway .1.',
  port: 'El firewall del servidor bloqueaba el puerto 80. Abierta la regla: el puerto responde.',
  dns: 'El servidor DNS del router estaba caído. Reiniciado: los nombres se resuelven otra vez.',
  http: 'La aplicación web daba error 500. Reiniciado el servicio: responde 200 OK.',
};

/** red que ve el PC del aula con una avería */
export function faultSpec(f: Fault): NetSpec {
  const s = demoSpec({ hostname: 'pc-aula' });
  s.zone = { ...s.zone, 'intranet.campus.lab': '192.168.10.10' };
  const web = s.lan.find((p) => p.name === 'web')!;
  web.name = 'intranet';
  switch (f) {
    case 'cable':
      s.iface = { ...s.iface, carrier: false };
      break;
    case 'vlan':
      s.lan = s.lan.map((p) => ({ ...p, up: false }));
      break;
    case 'ip':
      s.iface = { ...s.iface, ip: '192.168.1.23', dhcp: false };
      break;
    case 'port':
      web.filtered = [80];
      break;
    case 'dns':
      s.dnsBroken = true;
      break;
    case 'http':
      web.ports = { ...web.ports, 80: { svc: 'http', http: { status: 500, reason: 'Internal Server Error', server: 'nginx' } } };
      break;
  }
  return s;
}
